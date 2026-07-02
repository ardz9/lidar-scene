import type { FrameData, FrameLoader } from '@/types/pandaset';

export type OnReady = (index: number, frameData: FrameData) => void;

export type FrameState = 'resident' | 'loading' | 'evicted' | 'absent';

export interface CacheStatus {
    desired: number;
    residentCount: number;
    inFlightCount: number;
    currentBytes: number; // resident heap, the metric the cap governs
    wireBytes: number; // resident wire size, HUD only, not capped
    capBytes: number; // Infinity = uncapped
    evictedCount: number;
    nearCap: boolean; // crossed NEAR_CAP_FRACTION of capBytes
    residency: FrameState[]; // per-frame state, index-aligned, empty when frameCount is unbounded
}

const NEAR_CAP_FRACTION = 0.85;

const raf: (cb: FrameRequestCallback) => number =
    typeof requestAnimationFrame === 'function'
        ? requestAnimationFrame
        : (cb) => { setTimeout(() => cb(0), 0); return 0; };

export class FrameCache {
    private readonly loader: FrameLoader;
    private readonly back: number;
    private readonly forward: number;
    private readonly frameCount: number;
    private readonly capBytes: number;
    private readonly emit: ((status: CacheStatus) => void) | undefined;

    private readonly map = new Map<number, FrameData>();
    private readonly inFlight = new Map<number, AbortController>();
    private readonly readyCallbacks = new Set<OnReady>();
    private readonly lastAccess = new Map<number, number>(); // index -> view tick, LRU recency
    private readonly evicted = new Set<number>();
    private desired = -1;
    private reconcileScheduled = false;
    private accessTick = 0;
    private currentBytes = 0;
    private currentWireBytes = 0;
    private nearCap = false;

    constructor(opts: {
        loader: FrameLoader;
        back?: number;
        forward?: number;
        frameCount?: number;
        capBytes?: number;
        emit?: (status: CacheStatus) => void;
    }) {
        this.loader = opts.loader;
        this.back = opts.back ?? 2;
        this.forward = opts.forward ?? 6;
        this.frameCount = opts.frameCount ?? Number.POSITIVE_INFINITY;
        this.capBytes = opts.capBytes ?? Number.POSITIVE_INFINITY;
        this.emit = opts.emit;
    }

    onReady(callback: OnReady): () => void {
        this.readyCallbacks.add(callback);

        return () => {
            this.readyCallbacks.delete(callback);
        };
    }

    private emitReady(index: number, frameData: FrameData): void {
        for (const callback of this.readyCallbacks) {
            callback(index, frameData);
        }
    }

    getFrame(index: number): FrameData | null {
        return this.map.get(index) ?? null;
    }

    status(): CacheStatus {
        return {
            desired: this.desired,
            residentCount: this.map.size,
            inFlightCount: this.inFlight.size,
            currentBytes: this.currentBytes,
            wireBytes: this.currentWireBytes,
            capBytes: this.capBytes,
            evictedCount: this.evicted.size,
            nearCap: this.nearCap,
            residency: this.residencySnapshot(),
        };
    }

    stateOf(index: number): FrameState {
        if (this.map.has(index)) return 'resident';
        if (this.inFlight.has(index)) return 'loading';
        if (this.evicted.has(index)) return 'evicted';

        return 'absent';
    }

    residentCount(): number {
        return this.map.size;
    }

    loadFrame(index: number): void {
        this.desired = index;
        this.loader.setDesired?.(index);
        this.lastAccess.set(index, ++this.accessTick);

        const cached = this.map.get(index);
        if (cached) this.emitReady(index, cached);

        this.request(index);
        this.scheduleReconcile();
        this.notify();
    }

    clear(): void {
        this.map.clear();
        for (const controller of this.inFlight.values()) controller.abort();
        this.inFlight.clear();
        this.readyCallbacks.clear();
        this.lastAccess.clear();
        this.evicted.clear();
        this.desired = -1;
        this.reconcileScheduled = false;
        this.accessTick = 0;
        this.currentBytes = 0;
        this.currentWireBytes = 0;
        this.nearCap = false;
        this.notify();
    }

    private notify(): void {
        this.updateNearCap();
        this.emit?.(this.status());
    }

    private updateNearCap(): void {
        const crossed = this.currentBytes >= this.capBytes * NEAR_CAP_FRACTION;
        if (crossed && !this.nearCap) {
            console.warn(`FrameCache: resident bytes near cap (${this.currentBytes} / ${this.capBytes})`);
        }

        this.nearCap = crossed;
    }

    private residencySnapshot(): FrameState[] {
        if (!Number.isFinite(this.frameCount)) return [];

        const residency: FrameState[] = [];
        for (let i = 0; i < this.frameCount; i++) residency.push(this.stateOf(i));

        return residency;
    }

    // Superseded loads keep running to warm the cache; `desired` gates what actually gets applied.
    private request(index: number): void {
        if (this.map.has(index) || this.inFlight.has(index)) return;

        this.evicted.delete(index);
        const controller = new AbortController();
        this.inFlight.set(index, controller);

        const settle = () => {
            if (this.inFlight.get(index) === controller) this.inFlight.delete(index);
        };

        this.loader
            .loadFrame(index, controller.signal)
            .then((frameData) => {
                this.map.set(index, frameData);
                this.currentBytes += frameData.byteSize;
                this.currentWireBytes += frameData.wireBytes;
                settle();

                this.evictToFit();
                if (this.desired === index && this.map.has(index)) this.emitReady(index, frameData);
                this.notify();
            })
            .catch((error: unknown) => {
                settle();
                if (error instanceof DOMException && error.name === 'AbortError') return;

                console.error(`Failed to load frame ${index}:`, error);
            });
    }

    // Evicts least-recently-viewed unpinned frames until under cap. Pinned (the window ∪ visible)
    // always wins, if only pinned frames remain, exceed the cap rather than drop a needed frame.
    private evictToFit(): void {
        if (this.currentBytes <= this.capBytes) return;

        const pinned = new Set(this.windowFor(this.desired));

        while (this.currentBytes > this.capBytes) {
            let victim = -1;
            let oldest = Infinity;

            for (const i of this.map.keys()) {
                if (pinned.has(i)) continue;

                const accessed = this.lastAccess.get(i) ?? 0; // never viewed, evicted first
                if (accessed < oldest) {
                    oldest = accessed;
                    victim = i;
                }
            }

            if (victim === -1) break; // pinned-always-wins

            const frame = this.map.get(victim)!;
            this.map.delete(victim);
            this.currentBytes -= frame.byteSize;
            this.currentWireBytes -= frame.wireBytes;
            this.lastAccess.delete(victim);
            this.evicted.add(victim);
        }
    }

    private scheduleReconcile(): void {
        if (this.reconcileScheduled) return;
        this.reconcileScheduled = true;

        raf(() => {
            this.reconcileScheduled = false;
            this.reconcile();
        });
    }

    private reconcile(): void {
        const window = this.windowFor(this.desired);
        const inWindow = new Set(window);

        for (const [i, controller] of this.inFlight) {
            if (!inWindow.has(i)) {
                controller.abort();
                this.inFlight.delete(i);
            }
        }

        for (const i of window) this.request(i);
        this.notify();
    }

    // [center - back, center + forward] clamped to [0, frameCount), nearest-first, forward-biased.
    private windowFor(center: number): number[] {
        if (center < 0) return [];

        const result: number[] = [];
        const reach = Math.max(this.back, this.forward);

        for (let d = 0; d <= reach; d++) {
            const forward = center + d;
            if (d <= this.forward && forward >= 0 && forward < this.frameCount) result.push(forward);

            if (d > 0) {
                const back = center - d;
                if (d <= this.back && back >= 0 && back < this.frameCount) result.push(back);
            }
        }

        return result;
    }
}

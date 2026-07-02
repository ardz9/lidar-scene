import type { FrameData, FrameLoader } from '@/types/pandaset';

export type OnReady = (index: number, frameData: FrameData) => void;

export type FrameState = 'resident' | 'loading' | 'absent';

export interface CacheStatus {
    desired: number;
    residentCount: number;
    inFlightCount: number;
    currentBytes: number;
    wireBytes: number;
}

const reqAnimationFrame: (cb: FrameRequestCallback) => number = 
    typeof requestAnimationFrame === 'function' 
        ? requestAnimationFrame 
        : (cb) => { 
            setTimeout(() => cb(0), 0); 
            return 0;
        }

export class FrameCache {
    private readonly loader: FrameLoader;
    // prefetch window parameters
    private readonly back: number;
    private readonly forward: number;
    private readonly frameCount: number;
    private readonly emit: ((status: CacheStatus) => void) | undefined;

    private readonly map = new Map<number, FrameData>();
    private readonly inFlight = new Map<number, AbortController>();
    private readonly readyCallbacks = new Set<OnReady>();
    private desired = -1;
    private reconcileScheduled = false;
    private currentBytes = 0;
    private currentWireBytes = 0;

    constructor(opts: { 
        loader: FrameLoader; 
        back?: number; 
        forward?: number; 
        frameCount?: number;  
        emit?: (status: CacheStatus) => void;
    }) {
        this.loader = opts.loader;
        this.back = opts.back ?? 2;
        this.forward = opts.forward ?? 6;
        this.frameCount = opts.frameCount ?? Number.POSITIVE_INFINITY;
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
            wireBytes: this.currentWireBytes
        };
    }

    stateOf(index: number): FrameState {
        if (this.map.has(index)) return 'resident';

        if (this.inFlight.has(index)) return 'loading';

        return 'absent';
    }

    loadFrame(index: number): void {
        this.desired = index;
        this.loader.setDesired?.(index);

        const cached = this.map.get(index);
        if(cached) {
            this.emitReady(index, cached); // Synchronously emit if already cached
        }

        this.request(index);
        this.scheduleReconcile();
        this.notify();
    }

    residentCount(): number {
        return this.map.size;
    }

    clear(): void {
        this.map.clear();
        for (const controller of this.inFlight.values()) controller.abort();
        this.inFlight.clear();
        this.readyCallbacks.clear();
        this.desired = -1;
        this.currentBytes = 0;
        this.currentWireBytes = 0;
    }

    private notify(): void {
        this.emit?.(this.status());
    }

    private request(index: number): void {
        if (this.map.has(index) || this.inFlight.has(index)) return;

        const abortController = new AbortController();
        this.inFlight.set(index, abortController);

        const settle = () => {
            if (this.inFlight.get(index) === abortController) this.inFlight.delete(index);
        };

        this.loader
            .loadFrame(index, abortController.signal)
            .then((frameData) => {
                this.map.set(index, frameData);
                this.currentBytes += frameData.byteSize;
                this.currentWireBytes += frameData.wireBytes;
                settle();
                
                if (this.desired === index) {
                    this.emitReady(index, frameData);
                }

                this.notify();
            })
            .catch((error: unknown) => {
                settle();

                if(error instanceof DOMException && error.name === 'AbortError') return;

                console.error(`Failed to load frame ${index}:`, error);
            });
    }

    private scheduleReconcile(): void {
        if (this.reconcileScheduled) return;
        this.reconcileScheduled = true;

        reqAnimationFrame(() => {
            this.reconcileScheduled = false;
            this.reconcile();
        })
    }

    // abort on window-exit and refreshes window prefetch
    private reconcile(): void {
        const fwindow = this.windowFor(this.desired);
        const inWindow = new Set(fwindow);

        for (const [i, controller] of this.inFlight) {
            if (!inWindow.has(i)) {
                controller.abort();
                this.inFlight.delete(i);
            }
        }

        for (const i of fwindow) this.request(i);
        this.notify();
    }

    private windowFor (center: number): number[] {
        if (center < 0) return [];
        
        const result: number[] = [];
        const maxReach = Math.max(this.back, this.forward);

        for (let distance = 0; distance <= maxReach; distance++) {
            const forward = center + distance;
            if (distance <= this.forward && forward >= 0 && forward < this.frameCount) {
                result.push(forward);
            }

            if (distance>0) {
                const back = center - distance;

                if (distance <= this.back && back >= 0 && back < this.frameCount) {
                    result.push(back);
                }
            }
        }

        return result;
    }
}


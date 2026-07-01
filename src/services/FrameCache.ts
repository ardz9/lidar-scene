import type { FrameData, FrameLoader } from '@/types/pandaset';

export type OnReady = (index: number, frameData: FrameData) => void;

export class FrameCache {
    private readonly loader: FrameLoader;
    private readonly map = new Map<number, FrameData>();
    private readonly inFlight = new Map<number, AbortController>();
    private readonly readyCallbacks = new Set<OnReady>();
    private desired = -1;

    constructor(opts: { loader: FrameLoader }) {
        this.loader = opts.loader;
    }

    onReady(callback: OnReady): () => void {
        this.readyCallbacks.add(callback);
        return () => {
            this.readyCallbacks.delete(callback);
        };
    }

    emitReady(index: number, frameData: FrameData): void {
        for (const callback of this.readyCallbacks) {
            callback(index, frameData);
        }
    }

    getFrame(index: number): FrameData | null {
        return this.map.get(index) ?? null;
    }

    loadFrame(index: number): void {
        this.desired = index;

        const cached = this.map.get(index);
        if(cached) {
            this.emitReady(index, cached); // Synchronously emit if already cached
            return;
        }

        if (this.inFlight.has(index)) {
            return; // Already loading; the desired guard below applies it when it resolves
        }

        // Superseded loads are deliberately NOT cancelled: they keep running so their
        // result lands in the cache and a revisit is instant. We "prioritize" the current
        // frame only in what we apply — the desired guard below emits just the live frame.
        const controller = new AbortController();
        this.inFlight.set(index, controller);

        // Clear the in-flight slot only if it still belongs to this request (guards the
        // clear() race, where the slot may already be gone).
        const settle = () => {
            if (this.inFlight.get(index) === controller) this.inFlight.delete(index);
        };

        this.loader
            .loadFrame(index, controller.signal)
            .then((frameData) => {
                this.map.set(index, frameData); // Cache every completed frame, desired or not
                settle();

                if (this.desired === index) { // Only apply the frame the user is actually on
                    this.emitReady(index, frameData);
                }
            })
            .catch((error: unknown) => {
                settle();
                if (error instanceof DOMException && error.name === 'AbortError') return; // Only from clear()
                console.error(`Failed to load frame ${index}:`, error);
            });
    }

    cachedCount(): number {
        return this.map.size;
    }

    clear(): void {
        this.map.clear();
        for (const controller of this.inFlight.values()) controller.abort();
        this.inFlight.clear();
        this.readyCallbacks.clear();
        this.desired = -1;
    }
}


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

        // Abort any in-flight loads that are no longer the desired frame, and drop
        // them immediately so a quick return to the same index re-triggers the load.
        for (const [pending, controller] of this.inFlight) {
            if (pending !== index) {
                controller.abort();
                this.inFlight.delete(pending);
            }
        }

        const cached = this.map.get(index);
        if(cached) {
            this.emitReady(index, cached); // Syncronously emit ready if already cached
            return;
        }

        if (this.inFlight.has(index)) {
            return; // Already loading
        }

        const controller = new AbortController();
        this.inFlight.set(index, controller);

        // Only clear the in-flight slot if it still belongs to this request; a superseded
        // request that lost the slot (or was replaced by a newer one) must not evict it.
        const settle = () => {
            if (this.inFlight.get(index) === controller) this.inFlight.delete(index);
        };

        this.loader
            .loadFrame(index, controller.signal)
            .then((frameData) => {
                this.map.set(index, frameData); // Cache always
                settle();

                if (this.desired === index) { // Only emit ready if still desired
                    this.emitReady(index, frameData);
                }
            })
            .catch((error: unknown) => {
                settle();
                if (error instanceof DOMException && error.name === 'AbortError') return; // Superseded, expected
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


import { describe, it, expect, vi, afterEach } from 'vitest';
import { FrameCache } from '@/services/FrameCache';
import type { FrameData, FrameLoader } from '@/types/pandaset';

function makeFrame(count: number): FrameData {
    return {
        positions: new Float32Array(count * 3),
        count,
        cuboids: [],
    };
}

interface Deferred {
    promise: Promise<FrameData>;
    resolve: (frame: FrameData) => void;
}

/**
 * FrameLoader whose loads resolve only when the test says so, and that rejects with
 * an AbortError DOMException the moment its signal aborts — mirroring how fetch behaves.
 */
class FakeLoader implements FrameLoader {
    readonly calls: { index: number; signal: AbortSignal | undefined }[] = [];
    private readonly pending = new Map<number, Deferred>();

    loadFrame(index: number, signal?: AbortSignal): Promise<FrameData> {
        this.calls.push({ index, signal });

        let resolve!: (frame: FrameData) => void;
        let reject!: (reason?: unknown) => void;
        const promise = new Promise<FrameData>((res, rej) => {
            resolve = res;
            reject = rej;
        });

        signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
        });

        this.pending.set(index, { promise, resolve });
        return promise;
    }

    /** Resolve a still-pending load. No-op once the load has settled (e.g. aborted). */
    resolve(index: number, frame: FrameData): void {
        this.pending.get(index)?.resolve(frame);
    }

    callsFor(index: number): number {
        return this.calls.filter((call) => call.index === index).length;
    }

    signalFor(index: number): AbortSignal | undefined {
        return this.calls.find((call) => call.index === index)?.signal;
    }
}

/** Let queued microtasks (the loader promise .then/.catch chain) run to completion. */
const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

afterEach(() => {
    vi.restoreAllMocks();
});

describe('FrameCache', () => {
    it('loads a frame and emits its payload to ready subscribers', async () => {
        const loader = new FakeLoader();
        const cache = new FrameCache({ loader });
        const onReady = vi.fn();
        cache.onReady(onReady);

        const frame = makeFrame(3);
        cache.loadFrame(0);

        expect(onReady).not.toHaveBeenCalled(); // async load: nothing yet
        expect(loader.callsFor(0)).toBe(1);

        loader.resolve(0, frame);
        await flush();

        expect(onReady).toHaveBeenCalledTimes(1);
        expect(onReady).toHaveBeenCalledWith(0, frame);
        expect(cache.getFrame(0)).toBe(frame);
        expect(cache.cachedCount()).toBe(1);
    });

    it('aborts superseded loads and applies only the latest when stepped rapidly', async () => {
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        const loader = new FakeLoader();
        const cache = new FrameCache({ loader });
        const ready: number[] = [];
        cache.onReady((index) => ready.push(index));

        // Step 0 -> 1 -> 2 before any load resolves.
        cache.loadFrame(0);
        cache.loadFrame(1);
        cache.loadFrame(2);

        // Each superseded request was aborted; only the latest is still live.
        expect(loader.signalFor(0)?.aborted).toBe(true);
        expect(loader.signalFor(1)?.aborted).toBe(true);
        expect(loader.signalFor(2)?.aborted).toBe(false);

        // A late resolve of a superseded frame must not leak through.
        loader.resolve(0, makeFrame(1));
        loader.resolve(2, makeFrame(2));
        await flush();

        expect(ready).toEqual([2]);
        expect(cache.getFrame(2)).not.toBeNull();
        expect(cache.getFrame(1)).toBeNull();
        // Aborts are expected — they must never be logged as failures.
        expect(errorSpy).not.toHaveBeenCalled();
    });

    it('emits synchronously from cache without re-fetching', async () => {
        const loader = new FakeLoader();
        const cache = new FrameCache({ loader });

        const frame = makeFrame(2);
        cache.loadFrame(0);
        loader.resolve(0, frame);
        await flush();

        const onReady = vi.fn();
        cache.onReady(onReady);

        cache.loadFrame(0);

        // Cached: emitted during the loadFrame call itself, before any await.
        expect(onReady).toHaveBeenCalledTimes(1);
        expect(onReady).toHaveBeenCalledWith(0, frame);
        expect(loader.callsFor(0)).toBe(1); // no second fetch
    });
});

import { describe, it, expect, vi, afterEach } from 'vitest';
import { FrameCache } from '@/services/FrameCache';
import type { FrameData, FrameLoader } from '@/types/pandaset';

function makeFrame(count: number): FrameData {
    const positions = new Float32Array(count * 3);
    return {
        positions,
        count,
        cuboids: [],
        byteSize: positions.byteLength,
        wireBytes: 0
    };
}

interface Deferred {
    promise: Promise<FrameData>;
    resolve: (frame: FrameData) => void;
}

/**
 * FrameLoader whose loads resolve only when the test says so, and that rejects with
 * an AbortError DOMException the moment its signal aborts - mirroring how fetch behaves.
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
        expect(cache.residentCount()).toBe(1);
    });

    it('keeps superseded loads running to warm the cache, applying only the current frame', async () => {
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        const loader = new FakeLoader();
        const cache = new FrameCache({ loader });
        const ready: number[] = [];
        cache.onReady((index) => ready.push(index));

        // Step 0 -> 1 -> 2 before any load resolves.
        cache.loadFrame(0);
        cache.loadFrame(1);
        cache.loadFrame(2);

        // Superseded loads are NOT cancelled - they stay in flight to populate the cache.
        expect(loader.signalFor(0)?.aborted).toBe(false);
        expect(loader.signalFor(1)?.aborted).toBe(false);
        expect(loader.signalFor(2)?.aborted).toBe(false);

        // All three complete (in any order); every result is cached...
        const f0 = makeFrame(1);
        const f1 = makeFrame(2);
        const f2 = makeFrame(3);
        loader.resolve(0, f0);
        loader.resolve(1, f1);
        loader.resolve(2, f2);
        await flush();

        // ...but only the current frame (2) is applied to subscribers.
        expect(ready).toEqual([2]);
        expect(cache.getFrame(0)).toBe(f0);
        expect(cache.getFrame(1)).toBe(f1);
        expect(cache.getFrame(2)).toBe(f2);
        expect(cache.residentCount()).toBe(3);
        expect(errorSpy).not.toHaveBeenCalled();
    });

    it('serves a backgrounded frame from cache on revisit without re-fetching', async () => {
        const loader = new FakeLoader();
        const cache = new FrameCache({ loader });
        const ready: number[] = [];
        cache.onReady((index) => ready.push(index));

        // Ask for 0, then jump to 1 before 0 finishes.
        cache.loadFrame(0);
        cache.loadFrame(1);

        // 0 finishes in the background: cached, but not applied because 1 is current.
        const f0 = makeFrame(1);
        loader.resolve(0, f0);
        await flush();
        expect(ready).toEqual([]);
        expect(cache.getFrame(0)).toBe(f0);

        // Step back to 0: served synchronously from cache, with no second fetch.
        cache.loadFrame(0);
        expect(ready).toEqual([0]);
        expect(loader.callsFor(0)).toBe(1);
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

    it('prefetches a forward-leaning window around current frame, without overflow', async () => {
        const loader = new FakeLoader();
        const cache = new FrameCache({ loader, frameCount: 50 });

        cache.loadFrame(0);
        await flush();

        const expectedWindow = [0,1,2,3,4,5,6];
        for (const i of expectedWindow) expect(loader.callsFor(i)).toBe(1);
        expect(loader.callsFor(-1)).toBe(0);
        expect(loader.callsFor(7)).toBe(0);
    });

    it('aborts in-flight loads when their frame leaves the prefetch window', async () => {
        const loader = new FakeLoader();
        const cache = new FrameCache({ loader, frameCount: 50 });

        const abortedWindow = [0,1,2,3,4,5,6];
        const newWindow = [38,39,40,41,42,43,44,45,46];

        cache.loadFrame(0);
        await flush();
        for (const i of abortedWindow) expect(loader.signalFor(i)?.aborted).toBe(false);

        cache.loadFrame(40);
        await flush();

        for (const i of abortedWindow) expect(loader.signalFor(i)?.aborted).toBe(true);
        for (const i of newWindow) expect(loader.callsFor(i)).toBe(1);
    });

    it('tracks resident bytes and reports per-frame state', async () => {
        const loader = new FakeLoader();
        const cache = new FrameCache({ loader, frameCount: 50 });

        expect(cache.status().currentBytes).toBe(0);
        expect(cache.stateOf(0)).toBe('absent');

        const f0 = makeFrame(10);
        cache.loadFrame(0);
        expect(cache.stateOf(0)).toBe('loading');

        loader.resolve(0, f0);
        await flush();

        expect(cache.status().residentCount).toBe(1);
        expect(cache.status().currentBytes).toBe(f0.byteSize);
        expect(cache.stateOf(0)).toBe('resident');
        expect(cache.stateOf(1)).toBe('loading');
        expect(cache.stateOf(20)).toBe('absent');
    })

    it('requests the window nearest-first with a forward bias', async () => {
        const loader = new FakeLoader();
        const cache = new FrameCache({ loader, frameCount: 50 });
        cache.loadFrame(25);
        await flush();

        // current frame first (synchronous), then forward-before-back at each distance
        expect(loader.calls.map((call) => call.index)).toEqual([25, 26, 24, 27, 23, 28, 29, 30, 31]);
    });

    it('clamps the window at the last frame', async () => {
        const loader = new FakeLoader();
        const cache = new FrameCache({ loader, frameCount: 50 });
        cache.loadFrame(49);
        await flush();

        // window [47..55] clamps to [47, 48, 49] - nothing past the end
        expect(new Set(loader.calls.map((call) => call.index))).toEqual(new Set([47, 48, 49]));
        expect(loader.callsFor(50)).toBe(0);
    });

    it('does not re-request a frame that is already in flight', async () => {
        const loader = new FakeLoader();
        const cache = new FrameCache({ loader, frameCount: 50 });
        cache.loadFrame(5);
        cache.loadFrame(5); // same frame again before it resolves
        expect(loader.callsFor(5)).toBe(1);
    });

    it('sums resident bytes and resets to zero on clear', async () => {
        const loader = new FakeLoader();
        const cache = new FrameCache({ loader, frameCount: 50 });

        const f0 = makeFrame(10); // 120 bytes
        const f1 = makeFrame(20); // 240 bytes
        cache.loadFrame(0);
        cache.loadFrame(1);
        loader.resolve(0, f0);
        loader.resolve(1, f1);
        await flush();

        expect(cache.status().currentBytes).toBe(f0.byteSize + f1.byteSize);
        expect(cache.residentCount()).toBe(2);

        cache.clear();
        expect(cache.status().currentBytes).toBe(0);
        expect(cache.residentCount()).toBe(0);
    });

    it('does not evict when everything fits under the cap', async () => {
        const loader = new FakeLoader();
        const cache = new FrameCache({ loader, frameCount: 50, back: 0, forward: 0, capBytes: 100_000 });
        for (const i of [0, 1, 2, 3, 4]) {
            cache.loadFrame(i);
            loader.resolve(i, makeFrame(10));
            await flush();
        }
        expect(cache.residentCount()).toBe(5);
        expect(cache.status().currentBytes).toBe(5 * 120);
        expect(cache.status().evictedCount).toBe(0);
        expect(cache.status().currentBytes).toBeLessThanOrEqual(cache.status().capBytes);
    });

    it('evicts the least-recently-viewed unpinned frame under a tight cap', async () => {
        const loader = new FakeLoader();
        // No window (back/forward 0) => only the current frame is pinned, nothing auto-prefetched.
        const cache = new FrameCache({ loader, frameCount: 50, back: 0, forward: 0, capBytes: 360 }); // 3 frames of 120

        for (const i of [0, 1, 2]) {
            cache.loadFrame(i);
            loader.resolve(i, makeFrame(10));
            await flush();
        }
        expect(cache.residentCount()).toBe(3);
        expect(cache.status().currentBytes).toBe(360);

        cache.loadFrame(3); // becomes the pinned current frame; forces eviction of the oldest unpinned (0)
        loader.resolve(3, makeFrame(10));
        await flush();

        expect(cache.stateOf(0)).toBe('evicted'); // least recently viewed
        expect(cache.getFrame(1)).not.toBeNull();
        expect(cache.getFrame(2)).not.toBeNull();
        expect(cache.getFrame(3)).not.toBeNull(); // pinned (current)
        expect(cache.status().currentBytes).toBe(360);
    });

    it('never evicts a frame inside the current window', async () => {
        const loader = new FakeLoader();
        const cache = new FrameCache({ loader, frameCount: 50, capBytes: 360 }); // default window 2/6

        cache.loadFrame(0);
        loader.resolve(0, makeFrame(10));
        await flush();

        cache.loadFrame(30); // window [28..36]; frame 0 now unpinned
        loader.resolve(30, makeFrame(10));
        await flush();
        loader.resolve(31, makeFrame(10)); // in-window prefetch, now resident
        await flush();
        loader.resolve(32, makeFrame(10)); // in-window prefetch -> forces eviction of the only unpinned frame (0)
        await flush();

        expect(cache.getFrame(30)).not.toBeNull(); // in window - protected
        expect(cache.getFrame(31)).not.toBeNull();
        expect(cache.getFrame(32)).not.toBeNull();
        expect(cache.stateOf(0)).toBe('evicted');
        expect(cache.status().currentBytes).toBeLessThanOrEqual(360);
    });

    it('marks evicted frames and clears the mark when they reload', async () => {
        const loader = new FakeLoader();
        const cache = new FrameCache({ loader, frameCount: 50, back: 0, forward: 0, capBytes: 240 }); // 2 frames

        for (const i of [0, 1, 2]) {
            cache.loadFrame(i);
            loader.resolve(i, makeFrame(10));
            await flush();
        }
        expect(cache.stateOf(0)).toBe('evicted');
        expect(cache.status().evictedCount).toBe(1);

        cache.loadFrame(0); // revisit an evicted frame -> re-requested
        expect(cache.stateOf(0)).toBe('loading');
        expect(cache.status().evictedCount).toBe(0);
    });

    it('holds the cap invariant after every insert', async () => {
        const loader = new FakeLoader();
        const cache = new FrameCache({ loader, frameCount: 50, back: 2, forward: 6, capBytes: 600 }); // 5 frames

        const assertInvariant = () => {
            const s = cache.status();
            if (s.currentBytes > s.capBytes) {
                const pinned = new Set<number>();
                for (let d = -2; d <= 6; d++) {
                    const i = s.desired + d;
                    if (i >= 0 && i < 50) pinned.add(i);
                }
                for (let i = 0; i < 50; i++) {
                    if (cache.stateOf(i) === 'resident') expect(pinned.has(i)).toBe(true);
                }
            }
        };

        for (const target of [0, 10, 20, 30, 5, 25, 45, 15]) {
            cache.loadFrame(target);
            loader.resolve(target, makeFrame(10));
            await flush();
            assertInvariant();
        }
    });

    it('warns once when resident bytes cross the near-cap threshold, then stays quiet while it holds', async () => {
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const loader = new FakeLoader();
        const cache = new FrameCache({ loader, frameCount: 50, back: 0, forward: 0, capBytes: 500 }); // 85% = 425

        for (const i of [0, 1, 2]) {
            cache.loadFrame(i);
            loader.resolve(i, makeFrame(10));
            await flush();
        }
        expect(cache.status().currentBytes).toBe(360); // 72%, below threshold
        expect(cache.status().nearCap).toBe(false);
        expect(warnSpy).not.toHaveBeenCalled();

        cache.loadFrame(3); // 480 bytes, 96%, crosses the threshold
        loader.resolve(3, makeFrame(10));
        await flush();
        expect(cache.status().nearCap).toBe(true);
        expect(warnSpy).toHaveBeenCalledTimes(1);

        cache.loadFrame(4); // forces eviction, but stays above 425 -> no second warning
        loader.resolve(4, makeFrame(10));
        await flush();
        expect(cache.status().nearCap).toBe(true);
        expect(warnSpy).toHaveBeenCalledTimes(1);
    });

    it('resets the near-cap flag on clear, so a fresh crossing warns again', async () => {
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const loader = new FakeLoader();
        const cache = new FrameCache({ loader, frameCount: 50, back: 0, forward: 0, capBytes: 500 });

        for (const i of [0, 1, 2, 3]) {
            cache.loadFrame(i);
            loader.resolve(i, makeFrame(10));
            await flush();
        }
        expect(cache.status().nearCap).toBe(true);
        expect(warnSpy).toHaveBeenCalledTimes(1);

        cache.clear();
        expect(cache.status().nearCap).toBe(false);

        for (const i of [10, 11, 12, 13]) {
            cache.loadFrame(i);
            loader.resolve(i, makeFrame(10));
            await flush();
        }
        expect(cache.status().nearCap).toBe(true);
        expect(warnSpy).toHaveBeenCalledTimes(2);
    });

    it('exposes per-frame residency in status(), matching stateOf for every frame', async () => {
        const loader = new FakeLoader();
        const cache = new FrameCache({ loader, frameCount: 5, back: 0, forward: 0 });

        cache.loadFrame(0);
        loader.resolve(0, makeFrame(10));
        await flush();
        cache.loadFrame(1); // left in flight, unresolved

        const residency = cache.status().residency;
        expect(residency).toHaveLength(5);
        for (let i = 0; i < 5; i++) expect(residency[i]).toBe(cache.stateOf(i));
        expect(residency[0]).toBe('resident');
        expect(residency[1]).toBe('loading');
        expect(residency[2]).toBe('absent');
    });

    it('reports an empty residency array when frameCount is unbounded', () => {
        const loader = new FakeLoader();
        const cache = new FrameCache({ loader });

        expect(cache.status().residency).toEqual([]);
    });
});

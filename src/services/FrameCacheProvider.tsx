import { createContext, useContext, useEffect, useMemo } from 'react';
import { useSearchParam } from 'react-use';
import { FrameCache } from '@/services/FrameCache';
import { PandaSetLoader } from './PandaSetLoader';
import { useViewerStore } from '@/store/useViewerStore';
import { FRAME_COUNT } from '@/data/frameSource';

const CacheContext = createContext<FrameCache | null>(null);

export function useFrameCache(): FrameCache {
    const cache = useContext(CacheContext);
    if (!cache) throw new Error('useFrameCache must be used within a FrameCacheProvider');
    return cache;
}

const DEFAULT_CAP_MB = 512;
const MIN_CAP_MB = 16;
const MAX_CAP_MB = 4096;

function capBytesFromParam(raw: string | null): number {
    const parsed = raw === null ? Number.NaN : Number.parseInt(raw, 10);
    const mb = Number.isFinite(parsed) ? Math.min(Math.max(parsed, MIN_CAP_MB), MAX_CAP_MB) : DEFAULT_CAP_MB;

    return mb * 1024 * 1024;
}

export function FrameCacheProvider({ children }: { children: React.ReactNode }) {
    const rawCap = useSearchParam('MAX_FRAME_CACHE_MB');

    // Read once at construction: rebuilding on a later URL change would discard everything resident.
    const cache = useMemo(
        () =>
            new FrameCache({
                loader: new PandaSetLoader(),
                frameCount: FRAME_COUNT,
                capBytes: capBytesFromParam(rawCap),
                emit: (status) => useViewerStore.getState().setCacheStatus(status),
            }),
        [],
    );

    useEffect(() => {
        cache.loadFrame(useViewerStore.getState().frameIndex);

        const unsubscribe = useViewerStore.subscribe((state, prevState) => {
            if (state.frameIndex !== prevState.frameIndex) cache.loadFrame(state.frameIndex);
        });

        return () => {
            unsubscribe();
            cache.clear();
        };
    }, [cache]);

    return <CacheContext.Provider value={cache}>{children}</CacheContext.Provider>;
}

import { createContext, useContext, useEffect, useMemo } from 'react';
import { FrameCache } from '@/services/FrameCache';
import { PandaSetLoader } from './PandaSetLoader';
import { useViewerStore } from '@/store/useViewerStore';

const CaceheContext = createContext<FrameCache | null>(null);

export function useFrameCache(): FrameCache {
    const cache = useContext(CaceheContext);
    if (!cache) throw new Error('useFrameCache must be used within a FrameCacheProvider');
    return cache;
}

export function FrameCacheProvider({ children }: { children: React.ReactNode }) {
    const cache = useMemo(() => new FrameCache({ loader: new PandaSetLoader() }), []);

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

    return <CaceheContext.Provider value={cache}>{children}</CaceheContext.Provider>;
}
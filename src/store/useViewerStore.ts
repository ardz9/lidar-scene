import { create } from 'zustand';
import type { Cuboid } from '@/types/pandaset';
import type { CacheStatus } from '@/services/FrameCache';

interface ViewerState {
    frameIndex: number; // desired frame
    currentCuboids: Cuboid[];
    cacheStatus: CacheStatus | null;
    setFrameIndex: (index: number) => void;
    setCurrentCuboids: (cuboids: Cuboid[]) => void;
    setCacheStatus: (status: CacheStatus) => void;
}

export const useViewerStore = create<ViewerState>((set) => ({
    frameIndex: 0,
    currentCuboids: [],
    cacheStatus: null,
    setFrameIndex: (index: number) => set({ frameIndex: index }),
    setCurrentCuboids: (cuboids: Cuboid[]) => set({ currentCuboids: cuboids }),
    setCacheStatus: (status: CacheStatus) => set({ cacheStatus: status }),
}));
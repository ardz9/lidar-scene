import { create } from 'zustand';
import type { Cuboid } from '@/types/pandaset';
import type { CacheStatus } from '@/services/FrameCache';

interface ViewerState {
    frameIndex: number; // desired frame
    displayedFrame: number; // frame actually on screen, set when PointCloud renders it
    currentCuboids: Cuboid[];
    cacheStatus: CacheStatus | null;
    playing: boolean;
    selectedId: string | null; // pinned cuboid uuid
    setFrameIndex: (index: number) => void;
    setDisplayedFrame: (index: number) => void;
    setCurrentCuboids: (cuboids: Cuboid[]) => void;
    setCacheStatus: (status: CacheStatus) => void;
    setPlaying: (playing: boolean) => void;
    togglePlaying: () => void;
    setSelectedId: (id: string | null) => void;
}

export const useViewerStore = create<ViewerState>((set) => ({
    frameIndex: 0,
    displayedFrame: -1,
    currentCuboids: [],
    cacheStatus: null,
    playing: false,
    selectedId: null,
    setFrameIndex: (index: number) => set({ frameIndex: index }),
    setDisplayedFrame: (index: number) => set({ displayedFrame: index }),
    setCurrentCuboids: (cuboids: Cuboid[]) => set({ currentCuboids: cuboids }),
    setCacheStatus: (status: CacheStatus) => set({ cacheStatus: status }),
    setPlaying: (playing: boolean) => set({ playing }),
    togglePlaying: () => set((state) => ({ playing: !state.playing })),
    setSelectedId: (id: string | null) => set({ selectedId: id }),
}));
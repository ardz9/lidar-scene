import { create } from 'zustand';
import type { Cuboid } from '@/types/pandaset';

interface ViewerState {
    frameIndex: number; // desired frame
    currentCuboids: Cuboid[]; 
    setFrameIndex: (index: number) => void;
    setCurrentCuboids: (cuboids: Cuboid[]) => void;
}

export const useViewerStore = create<ViewerState>((set) => ({
    frameIndex: 0,
    currentCuboids: [],
    setFrameIndex: (index: number) => set({ frameIndex: index }),
    setCurrentCuboids: (cuboids: Cuboid[]) => set({ currentCuboids: cuboids }),
}));
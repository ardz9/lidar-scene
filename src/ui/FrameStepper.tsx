import { FRAME_COUNT } from "@/data/frameSource";
import { useViewerStore } from "@/store/useViewerStore";
import type { CSSProperties } from "react";

const btn: CSSProperties = {
    background: 'rgba(0,0,0,0.9)',
    color: 'white',
    border: '1px solid #38bdf8',
    borderRadius: 6,
    padding: '6px 10px',
    cursor: 'pointer',
};

export function FrameStepper() {
    const frameIndex = useViewerStore((state) => state.frameIndex);
    const setFrameIndex = useViewerStore((state) => state.setFrameIndex);

    const go = (delta: number) => {
        setFrameIndex(Math.min(FRAME_COUNT - 1, Math.max(0, frameIndex + delta)));
    }

    return (
        <div style={{ 
            position: 'fixed', 
            bottom: 20, 
            left: 20, 
            display: 'flex', 
            gap: 8, 
            zIndex: 10, 
            alignItems: 'center', 
            fontSize: 13,
            lineHeight: 1, 
            color: 'white'}}
        >
            <button style={btn} onClick={() => go(-1)} disabled={frameIndex === 0}>Prev</button>
            <span>{frameIndex + 1} / {FRAME_COUNT}</span>
            <button style={btn} onClick={() => go(1)} disabled={frameIndex === FRAME_COUNT - 1}>Next</button>
        </div>
    )
}
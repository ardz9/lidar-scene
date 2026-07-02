import { useEffect, useRef } from 'react';
import { FRAME_COUNT } from '@/data/frameSource';
import { useViewerStore } from '@/store/useViewerStore';
import type { FrameState } from '@/services/FrameCache';

const TINT: Record<FrameState, string> = {
    resident: '#3fb950',
    loading: '#d29922',
    evicted: '#f85149',
    absent: 'rgba(255, 255, 255, 0.16)',
};

function isEditable(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;

    return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable;
}

export function Timeline() {
    const frameIndex = useViewerStore((state) => state.frameIndex);
    const setFrameIndex = useViewerStore((state) => state.setFrameIndex);
    const residency = useViewerStore((state) => state.cacheStatus?.residency);
    const trackRef = useRef<HTMLDivElement>(null);
    const dragging = useRef(false);

    const step = (delta: number) => {
        const current = useViewerStore.getState().frameIndex;
        setFrameIndex(Math.min(FRAME_COUNT - 1, Math.max(0, current + delta)));
    };

    // Arrows are reserved for the camera rig, so only comma/period step frames here.
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (isEditable(event.target)) return;

            if (event.key === ',') step(-1);
            else if (event.key === '.') step(1);
        };

        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    const seekFromClientX = (clientX: number) => {
        const track = trackRef.current;
        if (!track) return;

        const rect = track.getBoundingClientRect();
        const ratio = rect.width > 0 ? (clientX - rect.left) / rect.width : 0;
        const index = Math.round(ratio * (FRAME_COUNT - 1));
        setFrameIndex(Math.min(FRAME_COUNT - 1, Math.max(0, index)));
    };

    return (
        <div
            style={{
                position: 'fixed',
                bottom: 20,
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 10,
                width: 'min(680px, 90vw)',
                padding: '10px 12px',
                borderRadius: 10,
                background: 'rgba(12, 14, 18, 0.72)',
                backdropFilter: 'blur(6px)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                color: '#e6e8ec',
                font: '12px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace',
                userSelect: 'none',
            }}
        >
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span>frame {frameIndex + 1} / {FRAME_COUNT}</span>
                <span style={{ opacity: 0.5 }}>, / . step · drag to seek</span>
            </div>

            <div
                ref={trackRef}
                onPointerDown={(event) => {
                    dragging.current = true;
                    event.currentTarget.setPointerCapture(event.pointerId);
                    seekFromClientX(event.clientX);
                }}
                onPointerMove={(event) => {
                    if (dragging.current) seekFromClientX(event.clientX);
                }}
                onPointerUp={(event) => {
                    dragging.current = false;
                    event.currentTarget.releasePointerCapture(event.pointerId);
                }}
                style={{ display: 'flex', gap: 1, height: 22, cursor: 'pointer' }}
            >
                {Array.from({ length: FRAME_COUNT }, (_, index) => {
                    const state: FrameState = residency?.[index] ?? 'absent';
                    const current = index === frameIndex;

                    return (
                        <div
                            key={index}
                            title={`frame ${index + 1}: ${state}`}
                            style={{
                                flex: 1,
                                borderRadius: 1,
                                background: TINT[state],
                                outline: current ? '2px solid #ffffff' : 'none',
                                boxShadow: current ? '0 0 6px rgba(255, 255, 255, 0.5)' : 'none',
                            }}
                        />
                    );
                })}
            </div>
        </div>
    );
}

import { useEffect, useRef } from 'react';
import { FRAME_COUNT } from '@/data/frameSource';
import { useViewerStore } from '@/store/useViewerStore';
import type { FrameState } from '@/services/FrameCache';
import { Kbd } from './Kbd';

const TINT: Record<FrameState, string> = {
    resident: '#3fb950',
    loading: '#d29922',
    evicted: '#f85149',
    absent: 'rgba(255, 255, 255, 0.16)',
};

const HOLD_MS = 100; // minimum on-screen time per frame while playing, roughly 10 Hz

function isEditable(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;

    return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable;
}

export function Timeline() {
    const frameIndex = useViewerStore((state) => state.frameIndex);
    const playing = useViewerStore((state) => state.playing);
    const residency = useViewerStore((state) => state.cacheStatus?.residency);
    const trackRef = useRef<HTMLDivElement>(null);
    const dragging = useRef(false);

    const seek = (index: number) => {
        useViewerStore.getState().setPlaying(false);
        useViewerStore.getState().setFrameIndex(Math.min(FRAME_COUNT - 1, Math.max(0, index)));
    };
    const step = (delta: number) => seek(useViewerStore.getState().frameIndex + delta);

    // Space toggles play/pause; comma/period step frames. Arrows belong to the camera rig.
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (isEditable(event.target)) return;

            if (event.code === 'Space') {
                if (event.target instanceof HTMLButtonElement) return; // the focused button handles its own Space

                event.preventDefault();
                useViewerStore.getState().togglePlaying();
            } else if (event.key === ',') step(-1);
            else if (event.key === '.') step(1);
        };

        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    // Advances roughly 10 Hz, only once the desired frame is actually displayed, looping 49 -> 0.
    useEffect(() => {
        if (!playing) return;

        let raf = 0;
        let cancelled = false;
        let shownAt: number | null = null;

        const loop = () => {
            if (cancelled) return;

            const { frameIndex: current, displayedFrame } = useViewerStore.getState();
            const now = performance.now();

            if (displayedFrame === current) {
                if (shownAt === null) shownAt = now;
                if (now - shownAt >= HOLD_MS) {
                    useViewerStore.getState().setFrameIndex(current >= FRAME_COUNT - 1 ? 0 : current + 1);
                    shownAt = null;
                }
            } else {
                shownAt = null; // still loading the current frame, hold here
            }

            raf = requestAnimationFrame(loop);
        };

        raf = requestAnimationFrame(loop);
        return () => {
            cancelled = true;
            cancelAnimationFrame(raf);
        };
    }, [playing]);

    const seekFromClientX = (clientX: number) => {
        const track = trackRef.current;
        if (!track) return;

        const rect = track.getBoundingClientRect();
        const ratio = rect.width > 0 ? (clientX - rect.left) / rect.width : 0;
        seek(Math.round(ratio * (FRAME_COUNT - 1)));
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
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <button
                    onClick={() => useViewerStore.getState().togglePlaying()}
                    aria-label={playing ? 'Pause' : 'Play'}
                    style={{
                        width: 28,
                        height: 24,
                        borderRadius: 6,
                        cursor: 'pointer',
                        background: 'rgba(255, 255, 255, 0.08)',
                        color: '#e6e8ec',
                        border: '1px solid rgba(255, 255, 255, 0.18)',
                        font: '12px monospace',
                        lineHeight: 1,
                    }}
                >
                    {playing ? '⏸' : '▶'}
                </button>
                <span>frame {frameIndex + 1} / {FRAME_COUNT}</span>
                <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 12, opacity: 0.7 }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <Kbd>Space</Kbd> play
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Kbd>,</Kbd> <Kbd>.</Kbd> step
                    </span>
                    <span>drag to seek</span>
                </div>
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

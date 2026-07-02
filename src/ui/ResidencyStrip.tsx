import type { CSSProperties } from 'react';
import { useViewerStore } from '@/store/useViewerStore';
import type { FrameState } from '@/services/FrameCache';

const wrap: CSSProperties = {
    position: 'fixed',
    top: 20,
    left: 20,
    zIndex: 10,
    display: 'flex',
    gap: 2,
    background: 'rgba(0, 0, 0, 0.9)',
    border: '1px solid #38bdf8',
    borderRadius: 6,
    padding: '8px 10px',
};

const tickColor: Record<FrameState, string> = {
    resident: '#4ade80',
    loading: '#facc15',
    evicted: '#f87171',
    absent: '#333333',
};

export function ResidencyStrip() {
    const status = useViewerStore((state) => state.cacheStatus);
    if (!status || status.residency.length === 0) return null;

    return (
        <div style={wrap}>
            {status.residency.map((state, index) => (
                <div
                    key={index}
                    title={`frame ${index}: ${state}`}
                    style={{
                        width: 4,
                        height: 16,
                        background: tickColor[state],
                        outline: index === status.desired ? '1px solid white' : 'none',
                    }}
                />
            ))}
        </div>
    );
}

import type { CSSProperties } from 'react';
import { useViewerStore } from '@/store/useViewerStore';

const panel: CSSProperties = {
    position: 'fixed',
    top: 20,
    right: 20,
    zIndex: 10,
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    background: 'rgba(0, 0, 0, 0.9)',
    color: 'white',
    border: '1px solid #38bdf8',
    borderRadius: 6,
    padding: '8px 12px',
    fontSize: 12,
    lineHeight: 1.5,
    minWidth: 180,
};

function formatMb(bytes: number): string {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function CacheHud() {
    const status = useViewerStore((state) => state.cacheStatus);
    if (!status) return null;

    return (
        <div style={status.nearCap ? { ...panel, border: '1px solid #f87171' } : panel}>
            <div style={{ fontWeight: 'bold' }}>Frame cache</div>
            <div>{formatMb(status.currentBytes)} / {formatMb(status.capBytes)}</div>
            <div>resident {status.residentCount}, loading {status.inFlightCount}, evicted {status.evictedCount}</div>
            <div style={{ opacity: 0.7 }}>wire {formatMb(status.wireBytes)}</div>
            {status.nearCap && <div style={{ color: '#f87171', fontWeight: 'bold' }}>near cap</div>}
        </div>
    );
}

import type { CSSProperties } from 'react';
import { useViewerStore } from '@/store/useViewerStore';

const row: CSSProperties = { display: 'flex', justifyContent: 'space-between', gap: 16 };

export function InfoPanel() {
    const selectedId = useViewerStore((state) => state.selectedId);
    const cuboids = useViewerStore((state) => state.currentCuboids);
    const setSelectedId = useViewerStore((state) => state.setSelectedId);

    const cuboid = selectedId ? (cuboids.find((c) => c.uuid === selectedId) ?? null) : null;
    if (!cuboid) return null;

    const [cx, cy, cz] = cuboid.center;
    const [dx, dy, dz] = cuboid.dimensions;
    const rows: Array<[string, string]> = [
        ['state', cuboid.stationary ? 'stationary' : 'moving'],
        ['position x', `${cx.toFixed(2)} m`],
        ['position y', `${cy.toFixed(2)} m`],
        ['position z', `${cz.toFixed(2)} m`],
        ['length', `${dx.toFixed(2)} m`],
        ['width', `${dy.toFixed(2)} m`],
        ['height', `${dz.toFixed(2)} m`],
        ['yaw', `${cuboid.yaw.toFixed(3)} rad`],
        ['heading', `${((cuboid.yaw * 180) / Math.PI).toFixed(1)}°`],
        ['footprint', `${(dx * dy).toFixed(2)} m²`],
        ['volume', `${(dx * dy * dz).toFixed(2)} m³`],
    ];

    return (
        <div
            style={{
                position: 'fixed',
                top: 12,
                left: 12,
                zIndex: 11,
                width: 230,
                padding: '10px 12px',
                borderRadius: 8,
                background: 'rgba(12, 14, 18, 0.82)',
                backdropFilter: 'blur(6px)',
                border: '1px solid rgba(251, 191, 36, 0.55)',
                color: '#e6e8ec',
                font: '12px/1.55 ui-monospace, SFMono-Regular, Menlo, monospace',
            }}
        >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontWeight: 700, color: '#fbbf24' }}>{cuboid.label}</span>
                <button
                    onClick={() => setSelectedId(null)}
                    aria-label="Deselect"
                    style={{
                        cursor: 'pointer',
                        width: 20,
                        height: 20,
                        borderRadius: 4,
                        border: '1px solid rgba(255, 255, 255, 0.2)',
                        background: 'rgba(255, 255, 255, 0.06)',
                        color: '#e6e8ec',
                        font: '12px monospace',
                        lineHeight: 1,
                    }}
                >
                    ×
                </button>
            </div>
            <div style={{ opacity: 0.5, fontSize: 10, margin: '2px 0 8px', wordBreak: 'break-all' }}>{cuboid.uuid}</div>
            {rows.map(([key, value]) => (
                <div key={key} style={row}>
                    <span style={{ opacity: 0.6 }}>{key}</span>
                    <span>{value}</span>
                </div>
            ))}
        </div>
    );
}

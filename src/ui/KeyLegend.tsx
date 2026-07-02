import { useState, type CSSProperties } from 'react';
import { Kbd } from './Kbd';

const wrap: CSSProperties = {
    position: 'fixed',
    bottom: 20,
    right: 20,
    zIndex: 30,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: 8,
};

const panel: CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: 5,
    background: 'rgba(12, 14, 18, 0.72)',
    backdropFilter: 'blur(6px)',
    border: '1px solid rgba(255, 255, 255, 0.12)',
    borderRadius: 10,
    padding: '8px 12px',
    color: '#e6e8ec',
    font: '11px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace',
};

const trigger: CSSProperties = {
    width: 28,
    height: 28,
    borderRadius: '50%',
    cursor: 'pointer',
    background: 'rgba(12, 14, 18, 0.72)',
    backdropFilter: 'blur(6px)',
    border: '1px solid rgba(255, 255, 255, 0.18)',
    color: '#e6e8ec',
    font: '13px ui-monospace, SFMono-Regular, Menlo, monospace',
    fontWeight: 700,
};

const row: CSSProperties = { display: 'flex', alignItems: 'center', gap: 8 };
const keys: CSSProperties = { display: 'flex', gap: 3, minWidth: 96 };

const BINDINGS: Array<{ keys: string[]; label: string }> = [
    { keys: ['W', 'A', 'S', 'D'], label: 'pan' },
    { keys: ['Q', 'E'], label: 'rise / descend' },
    { keys: ['↑', '↓', '←', '→'], label: 'orbit' },
    { keys: ['Shift'], label: 'sprint' },
    { keys: ['Space'], label: 'play / pause' },
    { keys: [',', '.'], label: 'step frame' },
    { keys: ['click'], label: 'pin cuboid' },
];

export function KeyLegend() {
    const [open, setOpen] = useState(false);

    return (
        <div style={wrap}>
            {open && (
                <div style={panel}>
                    {BINDINGS.map(({ keys: combo, label }) => (
                        <div key={label} style={row}>
                            <div style={keys}>
                                {combo.map((key) => (
                                    <Kbd key={key}>{key}</Kbd>
                                ))}
                            </div>
                            <span style={{ opacity: 0.6 }}>{label}</span>
                        </div>
                    ))}
                </div>
            )}
            <button onClick={() => setOpen((value) => !value)} aria-label="Keyboard shortcuts" style={trigger}>
                ?
            </button>
        </div>
    );
}

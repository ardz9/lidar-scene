import type { CSSProperties, ReactNode } from 'react';

const kbd: CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 18,
    height: 18,
    padding: '0 5px',
    borderRadius: 4,
    background: 'rgba(255, 255, 255, 0.08)',
    border: '1px solid rgba(255, 255, 255, 0.18)',
    color: '#e6e8ec',
    font: '10px/1 ui-monospace, SFMono-Regular, Menlo, monospace',
    fontWeight: 600,
};

export function Kbd({ children }: { children: ReactNode }) {
    return <kbd style={kbd}>{children}</kbd>;
}

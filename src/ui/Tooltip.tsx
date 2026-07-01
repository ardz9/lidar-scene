import { useEffect, useRef } from 'react';
import type { CuboidHover } from '@/types/pandaset';

export function Tooltip({ hoveredCuboid }: { hoveredCuboid: CuboidHover | null }) {
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const move = (event: MouseEvent) => {
            const el = ref.current;
            if (!el) return;

            el.style.transform = `translate(${event.clientX + 14}px, ${event.clientY + 14}px)`;
        }

        window.addEventListener('mousemove', move);

        return () => {
            window.removeEventListener('mousemove', move);
        }
    }, []);

    const [x, y, z] = hoveredCuboid?.dimensions || [0, 0, 0];

    return (
        <div
            ref={ref}
            style={{
                position: 'fixed',
                top: 0,
                left: 0,
                pointerEvents: 'none',
                opacity: hoveredCuboid ? 1 : 0,
                transition: 'opacity 80ms ease',
                background: 'rgba(0, 0, 0, 0.92)',
                color: 'white',
                border: '1px solid #38bdf8',
                borderRadius: 6,
                padding: '6px 10px',
                fontSize: 12,
                lineHeight: 1.4,
                whiteSpace: 'nowrap',
                zIndex: 10,
            }}
        >
            {hoveredCuboid && (
                <>
                    <div style={{ fontWeight: 'bold' }}>{hoveredCuboid.label}</div>
                    <div style={{ opacity: 0.8 }}>
                        {x.toFixed(2)} * {y.toFixed(2)} * {z.toFixed(2)} m
                        {hoveredCuboid.stationary ? ' (stationary)' : ' (moving)'}
                    </div>
                </>
            )}
        </div>
    );
}
import { useState } from 'react';
import type { CuboidHover } from '@/types/pandaset';
import { Edges, useCursor } from '@react-three/drei';
import { DoubleSide } from 'three';
import { useViewerStore } from '@/store/useViewerStore';

const FACE = '#38bdf8';
const EDGE = '#7dd3fc';
const EDGE_HOVER = '#e0f2fe';

export function Cuboids({
    onHover,
}: {
    onHover: (cuboidHover: CuboidHover | null) => void;
}) {
    const cuboids = useViewerStore((state) => state.currentCuboids);
    const [hoveredUuid, setHoveredUuid] = useState<string | null>(null);
    useCursor(hoveredUuid !== null);

    return (
        <group>
            {cuboids.map((cuboid) => {
                const isHovered = hoveredUuid === cuboid.uuid;

                return (
                    <mesh 
                        key={cuboid.uuid}
                        position={cuboid.center}
                        rotation={[0, 0, cuboid.yaw]}
                        scale={cuboid.dimensions}
                        onPointerOver={(event) => {
                            event.stopPropagation();
                            setHoveredUuid(cuboid.uuid);
                            onHover({
                                label: cuboid.label,
                                dimensions: cuboid.dimensions,
                                stationary: cuboid.stationary,
                            });
                        }}
                        onPointerOut={(event) => {
                            event.stopPropagation();
                            setHoveredUuid((prev) => (prev === cuboid.uuid ? null : prev));
                            onHover(null);
                        }}
                    >
                        <boxGeometry args={[1, 1, 1]} />
                        <meshBasicMaterial
                            color={FACE}
                            transparent
                            opacity={isHovered ? 0.3 : 0.14}
                            depthWrite={false}
                            side={DoubleSide}
                        />
                        <Edges threshold={15} color={isHovered ? EDGE_HOVER : EDGE} /> 
                    </mesh>
                )
            })}
        </group>
    );
}
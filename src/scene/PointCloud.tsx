import { useEffect, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { loadFrameZero, type ParsedFrame } from '@/data/loadFrame';
import { HeightColorMaterial } from '@/scene/HeightColorMaterial';

export function PointCloud({ positions }: { positions: Float32Array }) {
    const dpr = useThree((state) => state.gl.getPixelRatio());

    return (
        <points frustumCulled={false}>
            <bufferGeometry>
                <bufferAttribute
                    attach="attributes-position"
                    args={[positions, 3]}
                />
            </bufferGeometry>
            <heightColorMaterial
                key={HeightColorMaterial.key}
                uMin={-3}
                uMax={8}
                uSize={1.5}
                uPixelRatio={dpr}
            />
        </points>
    )
}
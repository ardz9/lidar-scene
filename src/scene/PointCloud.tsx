import { useEffect, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { loadFrameZero, type ParsedFrame } from '@/data/loadFrame';
import { HeightColorMaterial } from '@/scene/HeightColorMaterial';

export function PointCloud() {
    const [frame, setFrame] = useState<ParsedFrame | null>(null);
    const dpr = useThree((state) => state.gl.getPixelRatio());

    useEffect(() => {
        const abortController = new AbortController();

        loadFrameZero(abortController.signal)
            .then((frame) => {
                console.log(`frame 0: ${frame.count} points, offset: ${frame.offset}`);
                setFrame(frame);
            })
            .catch((error: unknown) => {
                if (error instanceof Error && error.name === 'AbortError') return;
                console.error('Failed to load frame 0:', error);
            });

        return () => abortController.abort();
    }, []);

    if (!frame) return null;

    return (
        <points frustumCulled={false}>
            <bufferGeometry>
                <bufferAttribute
                    attach="attributes-position"
                    args={[frame.positions, 3]}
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
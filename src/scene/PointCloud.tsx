import { useEffect, useState } from 'react';
import { loadFrameZero, type ParsedFrame } from '@/data/loadFrame';

export function PointCloud() {
    const [frame, setFrame] = useState<ParsedFrame | null>(null);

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
            <pointsMaterial size={1.5} sizeAttenuation={false} color="white" />
        </points>
    )
}
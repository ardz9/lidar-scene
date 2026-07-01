import { useEffect, useState } from 'react';
import { loadFrameZero, type ParsedFrame } from '@/data/loadFrame';
import { PointCloud } from './PointCloud';
import type { CuboidHover } from '@/types/pandaset';
import { Cuboids } from './Cuboids';

export function SceneContent({ onHover }: { onHover: (cuboidHover: CuboidHover | null) => void }) {
    const [frame, setFrame] = useState<ParsedFrame | null>(null);

    useEffect(() => {
            const abortController = new AbortController();
    
            loadFrameZero(abortController.signal)
                .then((frame) => {
                    console.log(`frame 0: ${frame.count} points, ${frame.cuboids.length} cuboids, offset: ${frame.offset}`);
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
        <>
            <PointCloud positions={frame.positions} />
            <Cuboids cuboids={frame.cuboids} onHover={onHover} />
        </>
    )
}
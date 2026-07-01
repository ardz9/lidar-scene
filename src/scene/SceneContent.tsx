import { PointCloud } from './PointCloud';
import type { CuboidHover } from '@/types/pandaset';
import { Cuboids } from './Cuboids';

export function SceneContent({ onHover }: { onHover: (cuboidHover: CuboidHover | null) => void }) {
    return (
        <>
            <PointCloud />
            <Cuboids onHover={onHover} />
        </>
    )
}
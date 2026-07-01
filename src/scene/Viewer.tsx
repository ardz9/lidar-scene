import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { PointCloud } from '@/scene/PointCloud';
import { SceneRoot } from '@/scene/SceneRoot';
import { SceneContent } from './SceneContent';
import type { CuboidHover } from '@/types/pandaset';

export function Viewer({ onHover }: { onHover: (hoveredCuboid: CuboidHover | null) => void }) {
    return (
        <Canvas camera={{ position: [0, 40, 70], fov: 50, near: 0.1, far: 2000 }}>
            <color attach="background" args={['#0a0a0f']} />
            <gridHelper args={[450, 40, '#444444', '#222222']} />
            <OrbitControls makeDefault enableDamping dampingFactor={0.08} />
            <SceneRoot>
                <SceneContent onHover={onHover} />
            </SceneRoot>
        </Canvas>
    );
}  
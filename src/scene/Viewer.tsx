import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { PointCloud } from '@/scene/PointCloud';
import { SceneRoot } from '@/scene/SceneRoot';

export function Viewer() {
    return (
        <Canvas camera={{ position: [0, 40, 70], fov: 50, near: 0.1, far: 2000 }}>
            <color attach="background" args={['#0a0a0f']} />
            <gridHelper args={[200, 40, '#444444', '#222222']} />
            <OrbitControls makeDefault enableDamping dampingFactor={0.08} />
            <SceneRoot>
                <PointCloud />
            </SceneRoot>
        </Canvas>
    );
}  
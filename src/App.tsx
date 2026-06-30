import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';

export function App() {
  return (
    <Canvas camera={{ position: [12, 12, 12], fov: 50 }}>
      <color attach="background" args={['#0a0a0f']} />
      <gridHelper args={[40, 40, '#444444', '#222222']} />
      <OrbitControls makeDefault />
    </Canvas>
  );
}
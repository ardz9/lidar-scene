import { useThree } from '@react-three/fiber';
import { HeightColorMaterial } from '@/scene/HeightColorMaterial';
import { useFrameCache } from '@/services/FrameCacheProvider';
import { useEffect, useRef } from 'react';
import { useViewerStore } from '@/store/useViewerStore';

const MAX_POINTS = 250_000; // Hard ceiling for buffer

export function PointCloud() {
    const dpr = useThree((state) => state.gl.getPixelRatio());
    const cache = useFrameCache();
    const attributeRef = useRef<THREE.BufferAttribute>(null);
    const geometryRef = useRef<THREE.BufferGeometry>(null);
    const bufferRef = useRef<Float32Array>(new Float32Array(MAX_POINTS * 3));

    useEffect(() => {
        geometryRef.current?.setDrawRange(0, 0); // Draw nothing until first frame is loaded

        const unsubscribe = cache.onReady((index, frameData) => {
            if (index !== useViewerStore.getState().frameIndex) return; // Only update if this is the current frame

            const attribute = attributeRef.current;
            const geometry = geometryRef.current;
            if (!attribute || !geometry) return;

            (attribute.array as Float32Array).set(frameData.positions.subarray(0, frameData.count * 3));
            attribute.needsUpdate = true;
            geometry.setDrawRange(0, frameData.count);
            useViewerStore.getState().setCurrentCuboids(frameData.cuboids);
        });

        console.log('PointCloud mounted, subscribing to frame cache', cache);

        return unsubscribe;
    }, [cache]);

    return (
        <points frustumCulled={false}>
            <bufferGeometry ref={geometryRef}>
                <bufferAttribute
                    ref={attributeRef}
                    attach="attributes-position"
                    args={[bufferRef.current, 3]}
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
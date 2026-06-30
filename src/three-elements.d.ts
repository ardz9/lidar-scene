import type { Object3DNode } from '@react-three/fiber';
import type * as THREE from 'three';

declare global {
    namespace JSX {
        interface IntrinsicElements {
            heightColorMaterial: Object3DNode<THREE.ShaderMaterial, typeof THREE.ShaderMaterial> & {
                uMin?: number;
                uMax?: number;
                uSize?: number;
                uPixelRatio?: number;
            }
        }
    }
}   
import { shaderMaterial } from '@react-three/drei';
import { extend } from '@react-three/fiber';
import { heightVertexShader } from '@/shaders/height.vert';
import { heightFragmentShader } from '@/shaders/height.frag';

export const HeightColorMaterial = shaderMaterial(
    {
        uMin: -3,
        uMax: 8,
        uSize: 1.5,
        uPixelRatio: 1,
    },
    heightVertexShader,
    heightFragmentShader,
);

extend({ HeightColorMaterial });
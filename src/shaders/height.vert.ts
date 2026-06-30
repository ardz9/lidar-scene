export const heightVertexShader = /* glsl */ `
uniform float uMin;
uniform float uMax;
uniform float uSize;
uniform float uPizelRatio;
varying float vT;

void main() {
    vT = clamp((position.z - uMin) / (uMax - uMin), 0.0, 1.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = uSize * uPizelRatio;
}
`;
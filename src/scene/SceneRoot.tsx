/**
 * Panda set is z-up, but three.js is y-up. This component rotates the scene to match three.js's coordinate system.
 */
export function SceneRoot({ children}: { children: React.ReactNode }) {
    return <group rotation={[-Math.PI / 2, 0, 0]}>{children}</group>;
}
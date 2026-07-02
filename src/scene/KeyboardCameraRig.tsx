import { useThree, useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Vector3, Spherical, MathUtils } from 'three';

const PAN_FACTOR = 0.8; // pan speed per second, proportional to camera-target distance
const MIN_PAN = 2; // floor so panning still moves when zoomed in close
const ROT = 1.5; // orbit speed, rad/s
const SPRINT = 4; // Shift multiplier, translation only
const PHI_EPS = 0.02; // keep the polar angle just off the poles

const UP = new Vector3(0, 1, 0); // world up, the scene is Y-up (SceneRoot rotates the Z-up data)

type ControlsLike = { target: Vector3; update: () => void };

const CAMERA_KEYS = new Set(['w', 'a', 's', 'd', 'q', 'e', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift']);

function isEditable(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;

    return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable;
}

export function KeyboardCameraRig() {
    const camera = useThree((state) => state.camera);
    const controls = useThree((state) => state.controls) as unknown as ControlsLike | null;
    const held = useRef(new Set<string>());
    const tmp = useMemo(
        () => ({
            forward: new Vector3(),
            right: new Vector3(),
            move: new Vector3(),
            offset: new Vector3(),
            spherical: new Spherical(),
        }),
        [],
    );

    useEffect(() => {
        const down = (event: KeyboardEvent) => {
            const key = event.key.toLowerCase();
            if (!CAMERA_KEYS.has(key)) return;
            if (isEditable(event.target)) return;

            if (key.startsWith('arrow')) event.preventDefault(); // stop the page from scrolling
            held.current.add(key);
        };
        const up = (event: KeyboardEvent) => {
            held.current.delete(event.key.toLowerCase());
        };
        const clear = () => held.current.clear(); // losing focus clears keys, so movement never sticks

        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);
        window.addEventListener('blur', clear);

        return () => {
            window.removeEventListener('keydown', down);
            window.removeEventListener('keyup', up);
            window.removeEventListener('blur', clear);
        };
    }, []);

    useFrame((_, rawDt) => {
        const keys = held.current;
        if (keys.size === 0 || !controls) return; // idle: let OrbitControls damping run untouched

        const dt = Math.min(rawDt, 0.1); // clamp long frames (tab refocus) so nothing lurches
        const target = controls.target;
        const sprint = keys.has('shift') ? SPRINT : 1;

        const distance = camera.position.distanceTo(target);
        const pan = Math.max(distance * PAN_FACTOR, MIN_PAN) * sprint * dt;

        camera.getWorldDirection(tmp.forward);
        tmp.forward.y = 0;
        const hasGround = tmp.forward.lengthSq() > 1e-6;

        tmp.move.set(0, 0, 0);
        if (hasGround) {
            tmp.forward.normalize();
            tmp.right.crossVectors(tmp.forward, UP).normalize();
            if (keys.has('w')) tmp.move.add(tmp.forward);
            if (keys.has('s')) tmp.move.addScaledVector(tmp.forward, -1);
            if (keys.has('d')) tmp.move.add(tmp.right);
            if (keys.has('a')) tmp.move.addScaledVector(tmp.right, -1);
        }
        if (keys.has('e')) tmp.move.y += 1;
        if (keys.has('q')) tmp.move.y -= 1;

        // WASD pans the ground plane, Q/E pan world-vertical; camera and target move
        // together by the same delta, so the view direction is preserved.
        if (tmp.move.lengthSq() > 0) {
            tmp.move.normalize().multiplyScalar(pan);
            camera.position.add(tmp.move);
            target.add(tmp.move);
        }

        let dTheta = 0;
        let dPhi = 0;
        if (keys.has('arrowleft')) dTheta += ROT * dt;
        if (keys.has('arrowright')) dTheta -= ROT * dt;
        if (keys.has('arrowup')) dPhi -= ROT * dt;
        if (keys.has('arrowdown')) dPhi += ROT * dt;

        // Arrows orbit the camera around the target via the spherical offset, phi clamped off the poles.
        if (dTheta !== 0 || dPhi !== 0) {
            tmp.offset.copy(camera.position).sub(target);
            tmp.spherical.setFromVector3(tmp.offset);
            tmp.spherical.theta += dTheta;
            tmp.spherical.phi = MathUtils.clamp(tmp.spherical.phi + dPhi, PHI_EPS, Math.PI - PHI_EPS);
            tmp.offset.setFromSpherical(tmp.spherical);
            camera.position.copy(target).add(tmp.offset);
        }

        controls.update(); // reconcile OrbitControls' internal state with our direct edits
    });

    return null;
}

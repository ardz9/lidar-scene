import type { RawFrame, Vec3, RawCuboid, Cuboid } from '@/types/pandaset';

const URL_BASE = 'https://static.scale.com/uploads/pandaset-challenge';
export const FRAME_COUNT = 50;

export function frameUrl(i: number): string {
    return `${URL_BASE}/frame_${i.toString().padStart(2, '0')}.json`;
}

export interface ParsedFrame {
    // flattened array of point positions, in the order [x1, y1, z1, x2, y2, z2, ...]
    positions: Float32Array;
    offset: Vec3;
    count: number;
    cuboids: Cuboid[];
}

/**
 * Frame 0 only, loaded in main thread. Recenters XY by frame-0 centroid. Leaves z raw.
 */
export async function loadFrameZero(signal?: AbortSignal): Promise<ParsedFrame> {
    const response = await fetch(frameUrl(0), { signal: signal ?? null });

    if (!response.ok) throw new Error(`Failed to load frame 0: ${response.status} ${response.statusText}`);

    const rawFrame = (await response.json()) as RawFrame;

    const points = rawFrame.points;
    const count = points.length;

    let centroidX = 0;
    let centroidY = 0;
    let valid = 0;

    for (const [x, y, z] of points) {
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
            console.warn(`Invalid point: [${x}, ${y}, ${z}]`);
            continue;
        }

        centroidX += x;
        centroidY += y;
        valid++;
    }
    
    centroidX /= valid;
    centroidY /= valid;
    const offset: Vec3 = [centroidX, centroidY, 0];
    
    const positions = new Float32Array(count * 3);
    let validIndex = 0;

    for (let i = 0; i < count; i++) {
        const point = points[i];
        if (!point) throw new Error(`Missing point at index ${i}`);

        const [x, y, z] = point;
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;

        positions[validIndex++] = x - centroidX;
        positions[validIndex++] = y - centroidY;
        positions[validIndex++] = z; // true height for color shader
    }

    const cuboids: Cuboid[] = [];
    for (const rawCuboid of rawFrame.cuboids) {
        cuboids.push({
            uuid: rawCuboid.uuid,
            label: rawCuboid.label,
            stationary: rawCuboid.stationary,
            center: [
                rawCuboid['position.x'] - centroidX,
                rawCuboid['position.y'] - centroidY,
                rawCuboid['position.z'],
            ],
            dimensions: [
                rawCuboid['dimensions.x'],
                rawCuboid['dimensions.y'],
                rawCuboid['dimensions.z'],
            ],
            yaw: rawCuboid.yaw,
        });
    }

    return { positions, offset, count, cuboids };
}

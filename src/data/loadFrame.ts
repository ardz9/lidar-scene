import type { RawFrame, Vec3 } from '@/types/pandaset';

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

    for (const [x, y] of points) {
        centroidX += x;
        centroidY += y;
    }
    
    centroidX /= count;
    centroidY /= count;
    const offset: Vec3 = [centroidX, centroidY, 0];
    
    const positions = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
        const point = points[i];
        if (!point) throw new Error(`Missing point at index ${i}`);
        const [x, y, z] = point;
        positions[i * 3] = x - centroidX;
        positions[i * 3 + 1] = y - centroidY;
        positions[i * 3 + 2] = z;
    }

    return { positions, offset, count };
}

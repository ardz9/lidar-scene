import { frameUrl } from '@/data/frameSource';
import type { RawFrame, FrameData, Vec3, Cuboid, FrameLoader } from '@/types/pandaset';

async function fetchRaw(index: number, signal?: AbortSignal): Promise<RawFrame> {
    const response = await fetch(frameUrl(index), { signal: signal ?? null });

    if (!response.ok) throw new Error(`Failed to load frame ${index}: ${response.status} ${response.statusText}`);

    return (await response.json()) as RawFrame;
}

function centroidXY(rawFrame: RawFrame): [number, number] {
    let centroidX = 0;
    let centroidY = 0;
    let valid = 0;

    for (const [x, y] of rawFrame.points) {
        if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
        
        centroidX += x;
        centroidY += y;
        valid++;
    }

    return valid > 0 ? [centroidX / valid, centroidY / valid] : [0, 0];
}

function buildFrameData(rawFrame: RawFrame, offset: Vec3): FrameData {
    const [offsetX, offsetY] = offset;
    const points = rawFrame.points;
    const flatPositions = new Float32Array(points.length * 3);
    let validIndex = 0;

    for (const [x, y, z] of points) {
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;

        flatPositions[validIndex++] = x - offsetX;
        flatPositions[validIndex++] = y - offsetY;
        flatPositions[validIndex++] = z; // true height for color shader
    }

    const validPositions = flatPositions.slice(0, validIndex);
    const count = validIndex / 3;

    const cuboids: Cuboid[] = [];

    for (const cuboid of rawFrame.cuboids) {
        cuboids.push({
            uuid: cuboid.uuid,
            label: cuboid.label,
            stationary: cuboid.stationary,
            center: [
                cuboid['position.x'] - offsetX,
                cuboid['position.y'] - offsetY,
                cuboid['position.z'],
            ],
            dimensions: [
                cuboid['dimensions.x'],
                cuboid['dimensions.y'],
                cuboid['dimensions.z'],
            ],
            yaw: cuboid.yaw,
        });
    }

    return {
        positions: validPositions,
        count,
        cuboids,
    }
}

export class PandaSetLoader implements FrameLoader {
    // Constant frame-0 offset for recentering all frames to the same origin
    private frame0: Promise<{data: FrameData, offset: Vec3}> | undefined;

    private ensureFrame0(): Promise<{data: FrameData, offset: Vec3}> {
        if (!this.frame0) {
            this.frame0 = (async () => {
                const rawFrame = await fetchRaw(0);
                const [centroidX, centroidY] = centroidXY(rawFrame);
                const offset: Vec3 = [centroidX, centroidY, 0];
                
                return {
                    data: buildFrameData(rawFrame, offset),
                    offset,
                };
            })().catch((err) => {
                this.frame0 = undefined;
                throw err;
            });
        }

        return this.frame0;
    }

    async loadFrame(index: number, signal?: AbortSignal): Promise<FrameData> {
        const { data: frame0Data, offset } = await this.ensureFrame0();

        if (index === 0) {
            return frame0Data;
        }

        const rawFrame = await fetchRaw(index, signal);
        return buildFrameData(rawFrame, offset);
    }
}

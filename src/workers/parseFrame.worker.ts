import { Buffer } from 'buffer';
import type { RawFrame, Cuboid, Vec3, ParseRequest, ParseResponse, FrameData } from '@/types/pandaset';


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

function buildFrameData(rawFrame: RawFrame, offset: Vec3): Pick<FrameData, 'positions' | 'count' | 'cuboids'> {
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

const ctx = self as unknown as {
    onmessage: ((event: MessageEvent<ParseRequest>) => void) | null;
    postMessage: (message: ParseResponse, transfer?: Transferable[]) => void;
}

ctx.onmessage = (event) => {
    const { id, index, buffer, offset } = event.data;
    const wireBytes = buffer.byteLength; // HUD metric - raw JSON size before decode

    try {
        const json = Buffer.from(buffer).toString('utf8');
        const rawFrame = JSON.parse(json) as RawFrame;

        const resolvedOffset: Vec3 = offset ?? (() => {
            const [centroidX, centroidY] = centroidXY(rawFrame);
            return [centroidX, centroidY, 0];
        })();

        const { positions, count, cuboids } = buildFrameData(rawFrame, resolvedOffset);
        const byteSize = positions.byteLength; // frame's heap cost, used for cap

        const response: ParseResponse = {
            id,
            ok: true,
            index,
            positions,
            count,
            cuboids,
            offset: resolvedOffset,
            byteSize,
            wireBytes
        }

        ctx.postMessage(response, [positions.buffer as ArrayBuffer]);
    } catch (error) {
        const response: ParseResponse = {
            id,
            ok: false,
            index,
            error: (error instanceof Error) ? error.message : String(error),
        }

        ctx.postMessage(response);
    }
}
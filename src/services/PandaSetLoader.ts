import { frameUrl } from '@/data/frameSource';
import type { RawFrame, FrameData, Vec3, Cuboid, FrameLoader, ParseResponse, ParseRequest } from '@/types/pandaset';

async function fetchBytes(index: number, signal?: AbortSignal): Promise<ArrayBuffer> {
    const response = await fetch(frameUrl(index), { signal: signal ?? null });

    if (!response.ok) throw new Error(`Failed to load frame ${index}: ${response.status} ${response.statusText}`);

    return response.arrayBuffer();
}

type FrameResult = { data: FrameData; offset: Vec3 };


export class PandaSetLoader implements FrameLoader {
    // Constant frame-0 offset for recentering all frames to the same origin
    private frame0: Promise<FrameResult> | undefined;

    private readonly worker: Worker;
    private nextId = 0;
    private readonly pending = new Map<number, { resolve: (value: FrameResult) => void; reject: (reason: unknown) => void; }>();

    constructor() {
        this.worker = new Worker(new URL('../workers/parseFrame.worker.ts', import.meta.url), { type: 'module' });

        this.worker.onmessage = (event: MessageEvent<ParseResponse>) => {
            const response = event.data;
            const entry = this.pending.get(response.id);

            if (!entry) return; // Already timed out or cancelled

            this.pending.delete(response.id);

            if (response.ok) {
                entry.resolve({
                    data: {
                        positions: response.positions,
                        count: response.count,
                        cuboids: response.cuboids,
                    },
                    offset: response.offset,
                });
            } else {
                entry.reject(new Error(response.error));
            }
        }
    }

    // Fetch in main thread to preserve AbortSignal access. Hand to worker for decode, parsing and Float32Array conversion. Centroid is also calculated in worker for frame 0, and returned to main thread for recentering all frames to same origin.
    private parseInWorker(index: number, buffer: ArrayBuffer, offset: Vec3 | null): Promise<FrameResult> {
        const id = this.nextId++;

        const request: ParseRequest = {
            id,
            index,
            buffer,
            offset,
        };

        return new Promise((resolve, reject) => {
            this.pending.set(id, { resolve, reject });
            this.worker.postMessage(request, [buffer]); // Raw bytes transfer prevents copy overhead
        });
    }

    private ensureFrame0(): Promise<{data: FrameData, offset: Vec3}> {
        if (!this.frame0) {
            this.frame0 = (async () => {
                const buffer = await fetchBytes(0);

                return this.parseInWorker(0, buffer, null);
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

        const buffer = await fetchBytes(index);
        const { data } = await this.parseInWorker(index, buffer, offset);

        return data;
    }
}

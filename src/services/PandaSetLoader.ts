import { frameUrl } from "@/data/frameSource";
import type { FrameData, FrameLoader, ParseRequest, ParseResponse, Vec3 } from "@/types/pandaset";

async function fetchBytes(index: number, signal?: AbortSignal): Promise<ArrayBuffer> {
    const response = await fetch(frameUrl(index), { signal: signal ?? null });

    if (!response.ok) throw new Error(`Failed to fetch frame ${index}: ${response.status} ${response.statusText}`);

    return response.arrayBuffer();
}

type FrameResult = { data: FrameData; offset: Vec3; };

interface Task {
    id: number;
    index: number;
    buffer: ArrayBuffer;
    offset: Vec3 | null;
    resolve: (value: FrameResult) => void;
    reject: (reason: unknown) => void;
}

export class PandaSetLoader implements FrameLoader {
    // Constant frame-0 offset for recentering all frames to the same origin
    private frame0: Promise<FrameResult> | undefined;

    private nextId = 0;
    private desired = 0; // neares-first dispatch reference

    private readonly idleWorkers: Worker[] = [];
    private readonly queue: Task[] = [];
    private readonly busy = new Map<Worker, Task>();

    constructor() {
        const cores = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 4;
        const poolSize = Math.min(Math.max(cores - 1, 2), 4);

        for (let i = 0; i < poolSize; i++) {
            const worker = new Worker(new URL('../workers/parseFrame.worker.ts', import.meta.url), { type: 'module' });
            worker.onmessage = (event: MessageEvent<ParseResponse>) => this.onMessage(event.data, worker);
            worker.onerror = (event: ErrorEvent) => this.onError(event, worker);
            this.idleWorkers.push(worker);
        }
    }

    setDesired(index: number) {
        this.desired = index;
    }

    private onMessage(response: ParseResponse, worker: Worker) {
        const task = this.busy.get(worker);
        this.busy.delete(worker);

        if (!task) {
            console.warn(`Received message from worker with no matching task: ${response}`);
            return;
        }

        if (response.ok) {
            task.resolve({ 
                data: { 
                    positions: response.positions, 
                    count: response.count, 
                    cuboids: response.cuboids,
                    wireBytes: response.wireBytes,
                    byteSize: response.wireBytes
                }, 
                offset: response.offset 
            });
        } else {
            task.reject(new Error(response.error));
        }

        this.idleWorkers.push(worker);
        this.dispatchQueue();
    }

    private onError(event: ErrorEvent, worker: Worker) {
        const task = this.busy.get(worker);
        this.busy.delete(worker);

        task?.reject(new Error(`Worker error: ${event.message}`));

        this.idleWorkers.push(worker);
        this.dispatchQueue();
    }

    // After execution queue or idle set must be empty. nearest-first dispatch strategy: find the closest index to desired in queue.
    private dispatchQueue() {
        while (this.idleWorkers.length > 0 && this.queue.length > 0) {
            let best = 0;

            for (let i = 1; i < this.queue.length; i++) {
                if (Math.abs(this.queue[i]!.index - this.desired) < Math.abs(this.queue[best]!.index - this.desired)) {
                    best = i;
                }
            }

            const task = this.queue.splice(best, 1)[0]!;
            const worker = this.idleWorkers.pop()!;
            this.busy.set(worker, task);

            const request: ParseRequest = {
                id: task.id,
                index: task.index,
                buffer: task.buffer,
                offset: task.offset,
            };
            worker.postMessage(request, [task.buffer]); // Raw bytes transfer prevents copy overhead
        }
    }

    // Fetch in main thread to preserve AbortSignal access. Hand to worker for decode, parsing and Float32Array conversion. Centroid is also calculated in worker for frame 0, and returned to main thread for recentering all frames to same origin.
    private parseInWorker(index: number, buffer: ArrayBuffer, offset: Vec3 | null): Promise<FrameResult> {
        return new Promise((resolve, reject) => {
            this.queue.push({
                id: this.nextId++,
                index,
                buffer,
                offset,
                resolve,
                reject
            });
            this.dispatchQueue();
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

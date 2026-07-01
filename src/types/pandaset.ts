export type Vec3 = [number, number, number];

export interface RawCuboid {
    uuid: string;
    label: string;
    yaw: number;
    stationary: boolean;
    'position.x': number;
    'position.y': number;
    'position.z': number;
    'dimensions.x': number;
    'dimensions.y': number;
    'dimensions.z': number;
    'cuboids.sibling_id': string | null;
    'cuboids.sensor_id': number;
}

export interface RawFrame {
    frame_id: number;
    points: Vec3[];
    cuboids: RawCuboid[];
}

export interface FrameData {
    positions: Float32Array; // flat, recentered XYZ
    count: number;
    cuboids: Cuboid[];
}

export interface Cuboid {
    uuid: string;
    label:string;
    stationary: boolean;
    // center of cuboid in frame coordinates
    center: Vec3;
    dimensions: Vec3;
    yaw: number;
}

// Minimal payload for hover tooltip
export interface CuboidHover {
    label: string;
    dimensions: Vec3;
    stationary: boolean;
}

export interface FrameLoader {
    loadFrame(index: number, signal?: AbortSignal): Promise<FrameData>;
}
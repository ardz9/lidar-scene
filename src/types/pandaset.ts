export type Vec3 = [number, number, number];

export interface RawFrame {
    frame_id: number;
    points: Vec3[];
    cuboids: unknown[];
}
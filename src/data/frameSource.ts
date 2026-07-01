
const URL_BASE = 'https://static.scale.com/uploads/pandaset-challenge';
export const FRAME_COUNT = 50;

export function frameUrl(i: number): string {
    return `${URL_BASE}/frame_${i.toString().padStart(2, '0')}.json`;
}
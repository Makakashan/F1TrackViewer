/** A height in a baked file that stands for "on the ground past the block's rim", in decimetres: only the viewer knows how high that lies. */
export const PAST_RIM = -30_000;

export type GroundAt = (x: number, z: number) => number;

/** Stands what the file has past the rim on the ground there. Its records are `stride` numbers long, and begin with x, y, z. */
export function standPastRim<T extends Int16Array | number[]>(records: T, stride: number, groundAt: GroundAt | null): T {
  return records.map((value, i) => (i % stride === 1 && value === PAST_RIM ? Math.round((groundAt?.(records[i - 1] / 10, records[i + 1] / 10) ?? 0) * 10) : value)) as T;
}

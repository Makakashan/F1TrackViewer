/** Which side a lap is seen from when its page opens, in degrees from north: from the water, and clear of the towers. The rest are seen from the south-east. */
const SEEN_FROM: Record<string, number> = {
  "cn-2004": 215,
  "mc-1929": 130,
  "sa-2021": 265,
  "us-2023": 290,
};

export const seenFrom = (circuitId: string) => SEEN_FROM[circuitId] ?? 135;

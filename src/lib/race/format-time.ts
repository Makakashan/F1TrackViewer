/** Gaps the way the broadcast writes them: thousandths under a minute, and minutes over it. */
export function formatGap(seconds: number): string {
  const gap = Math.max(0, Math.round(seconds * 1000) / 1000);
  if (gap < 60) return `+${gap.toFixed(3)}`;
  const minutes = Math.floor(gap / 60);
  return `+${minutes}:${(gap - minutes * 60).toFixed(1).padStart(4, "0")}`;
}

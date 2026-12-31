/** Gaps the way the broadcast writes them: thousandths under a minute, minutes over it, and nothing where there is no time yet. */
export function formatGap(seconds: number | null): string {
  if (seconds === null) return "";
  const gap = Math.max(0, Math.round(seconds * 1000) / 1000);
  if (gap < 60) return `+${gap.toFixed(3)}`;
  const minutes = Math.floor(gap / 60);
  return `+${minutes}:${(gap - minutes * 60).toFixed(1).padStart(4, "0")}`;
}

/** m:ss.mmm, and h:mm:ss.mmm past the hour: a lap's time, or a race's. */
export function formatTime(seconds: number): string {
  const thousandths = Math.round(seconds * 1000);
  const [hours, minutes] = [Math.floor(thousandths / 3_600_000), Math.floor(thousandths / 60_000) % 60];
  const rest = ((thousandths % 60_000) / 1000).toFixed(3).padStart(6, "0");
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`;
}

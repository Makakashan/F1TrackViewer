/** Pixels drawn to a CSS pixel, sharpest first. */
export const PIXEL_RATIOS = [1.5, 1.25, 1];

/** Slower than 55 frames a second, a picture under a finger gains more from frames than from sharpness. */
const SLOW_MS = 18;
/** Frames a verdict is given on, by their median: a belt of the city landing is one long frame, not a slow phone. */
const WINDOW = 60;
/** The frames after a change resize the buffers and say nothing about the picture. */
const SETTLE = 15;
/** A longer gap is a pause, in a tab that was away. */
const PAUSE_MS = 250;
/** A step that wins less than this bought nothing: the phone is held to its rate by something else. */
const WORTH = 0.95;

/**
 * Watches frame times and says when to draw at another pixel ratio. It only ever steps down, and
 * takes a step back once and for all if that did not help, so the picture never swings.
 */
export function watchPixelRatio() {
  const frames: number[] = [];
  let step = 0;
  let toSettle = 0;
  let before: number | null = null;
  let isDone = false;

  /** The ratio to change to, or null to leave it. */
  return (frameMs: number): number | null => {
    if (isDone) return null;
    if (frameMs > PAUSE_MS) {
      frames.length = 0;
      return null;
    }
    if (toSettle > 0) {
      toSettle--;
      return null;
    }
    frames.push(frameMs);
    if (frames.length < WINDOW) return null;
    const median = frames.sort((a, b) => a - b)[WINDOW / 2];
    frames.length = 0;

    if (before !== null && median > before * WORTH) {
      isDone = true;
      return PIXEL_RATIOS[--step];
    }
    before = null;
    if (median <= SLOW_MS) return null;
    if (step === PIXEL_RATIOS.length - 1) {
      isDone = true;
      return null;
    }
    before = median;
    toSettle = SETTLE;
    return PIXEL_RATIOS[++step];
  };
}

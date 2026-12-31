/** The broadcast's tower is this wide, and takes this much of the picture's height. */
const TOWER_W = 246;
const HEIGHT_SHARE = 0.917;
/** On a narrow screen the width decides: the race has to be seen beside the tower. */
const WIDTH_SHARE = 0.36;
/** The lowest a row may stand before the list scrolls instead. */
const MIN_ROW_PX = 20;
/** Half the control bar at the bottom, and the height the tower leaves it where the two would meet. */
const CONTROLS_HALF_PX = 260;
const CONTROLS_PX = 76;

/** The scale that fits a tower of `naturalPx` with rows of `rowPx` into the space over the scene. */
export function towerFit(space: { width: number; height: number }, naturalPx: number, rowPx: number): number {
  if (!space.height || !naturalPx) return 1;
  const byHeight = (heightPx: number) => heightPx / naturalPx;
  const full = byHeight(space.height * HEIGHT_SHARE);
  const reach = 60 + TOWER_W * full;
  // The tower hangs from the middle, so what it leaves below it leaves above too.
  const clear = reach > space.width / 2 - CONTROLS_HALF_PX ? Math.min(full, byHeight(space.height - 2 * CONTROLS_PX)) : full;
  return Math.max(MIN_ROW_PX / rowPx, Math.min(clear, (space.width * WIDTH_SHARE) / TOWER_W));
}

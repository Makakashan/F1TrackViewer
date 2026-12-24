/**
 * A touch the browser has already cancelled has no pointer to let go of, and letting go of it throws
 * out of three's OrbitControls. Nothing is lost by not asking.
 */
export function forgiveDeadPointers() {
  const release = Element.prototype.releasePointerCapture;
  Element.prototype.releasePointerCapture = function (pointerId) {
    if (this.hasPointerCapture(pointerId)) release.call(this, pointerId);
  };
}

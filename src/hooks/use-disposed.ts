import { useEffect } from "react";

/** Frees what the GPU holds for a geometry, texture or material once another takes its place. */
export function useDisposed(resource: { dispose: () => void } | null | undefined) {
  useEffect(() => () => resource?.dispose(), [resource]);
}

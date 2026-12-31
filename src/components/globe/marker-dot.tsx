import { cn } from "@/lib/utils";

/** A marker as the globe draws it: red where the circuit was rebuilt, hollow where it was not. */
export function MarkerDot({ isRebuilt }: { isRebuilt: boolean }) {
  return <span aria-hidden className={cn("inline-block shrink-0 rounded-full border-2 border-white", isRebuilt ? "size-3.5 bg-[#ff2a17]" : "size-3 bg-[#0c0c0f]")} />;
}

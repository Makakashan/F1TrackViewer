"use client";

import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { MotionConfig, motion } from "motion/react";
import { cn } from "@/lib/utils";

const GROW = { type: "spring", bounce: 0.12, duration: 0.42 } as const;

/**
 * The one place a scene is controlled from: a capsule of buttons that grows upwards
 * when one of them has more to show. Dark in both themes, since what is behind it is the scene.
 */
export function ControlBar({
  panel,
  view = "",
  isWide = false,
  onClosePanel,
  className,
  children,
}: {
  panel?: ReactNode;
  /** Changes whenever the capsule changes size, which is when it has to glide. */
  view?: string;
  /** Room for a whole catalogue instead of a column. */
  isWide?: boolean;
  onClosePanel?: () => void;
  className?: string;
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const isOpen = !!panel;

  // A press on the scene or Escape folds it, before either means anything to the page.
  useEffect(() => {
    if (!isOpen || !onClosePanel) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) onClosePanel();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      onClosePanel();
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [isOpen, onClosePanel]);

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        ref={root}
        layout
        layoutDependency={view}
        transition={GROW}
        style={{ borderRadius: 30 }}
        className={cn(
          "dark pointer-events-auto max-w-[calc(100vw-1.5rem)] overflow-hidden bg-[#111113] text-foreground shadow-[0_18px_60px_-12px_rgb(0_0_0/0.7)]",
          !isOpen ? "w-max" : isWide ? "w-[940px]" : "w-[430px]",
          className,
        )}
      >
        {isOpen && (
          <motion.div
            layout="position"
            layoutDependency={view}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={GROW}
            className={cn(
              isWide ? "max-h-[min(46rem,calc(100dvh-7.5rem))]" : "max-h-[min(34rem,calc(100dvh-8rem))]",
              "overflow-y-auto overscroll-contain px-5 pt-5 [scrollbar-color:rgb(255_255_255/0.22)_transparent] [scrollbar-width:thin]",
            )}
          >
            {panel}
          </motion.div>
        )}
        <motion.div layout="position" layoutDependency={view} transition={GROW} className="flex items-center justify-center gap-1 p-2">
          {children}
        </motion.div>
      </motion.div>
    </MotionConfig>
  );
}

/** A button of the capsule: an icon with a name for whoever cannot see it, or the one white button that matters most. */
export function BarButton({
  label,
  icon,
  text,
  primary = false,
  active = false,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  icon?: ReactNode;
  /** Words or figures beside the icon. */
  text?: ReactNode;
  primary?: boolean;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "flex h-12 min-w-12 shrink-0 items-center justify-center gap-2 rounded-full text-[15px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/80 [&_svg]:size-5",
        primary ? "bg-white font-semibold text-black hover:bg-white/85" : "hover:bg-white/12",
        !primary && active && "bg-white/15",
        text != null && (primary ? "px-5" : "px-3.5"),
        className,
      )}
      {...props}
    >
      {icon}
      {text}
    </button>
  );
}

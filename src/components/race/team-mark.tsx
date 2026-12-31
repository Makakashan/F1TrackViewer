import type { ReactNode } from "react";

/** Our own sign for each team, where the broadcast has the team's logo: those are not ours to ship. */
const MARKS: Record<string, ReactNode> = {
  ferrari: (
    <>
      <path d="M9 1h14v10c0 5-4 7-7 8.5-3-1.5-7-3.5-7-8.5z" fill="#ffd800" />
      <path d="M13.5 14 16.5 5h3l-3 9z" fill="#151515" />
    </>
  ),
  mclaren: <path d="M2 14 15 4h15L19 16l-3-5z" fill="#ff8000" />,
  "red-bull": (
    <>
      <path d="M1 5l11 5-11 5 3-5zM31 5l-11 5 11 5-3-5z" fill="#e8273a" />
      <circle cx="16" cy="10" r="4.5" fill="#ffc906" />
    </>
  ),
  mercedes: (
    <>
      <circle cx="16" cy="10" r="8.3" fill="none" stroke="#c9d1d6" strokeWidth="1.7" />
      <path d="M16 5l4.6 8h-9.2z" fill="#00d7b6" />
    </>
  ),
  "aston-martin": (
    <>
      <path d="M1 6l15 4 15-4-5 5-10 3-10-3z" fill="#2fb38a" />
      <path d="M12 9l4 1 4-1-4 3z" fill="#dff26a" />
    </>
  ),
  alpine: (
    <>
      <path d="M3 17 15 3h4l-9 14z" fill="#00a1e8" />
      <path d="M19 3l9 14h-7l-5-8z" fill="#ff87bc" />
    </>
  ),
  williams: <path d="M3 3h6l3 8 3-8h2l3 8 3-8h6l-7 14h-3.5L16 10.5 13.5 17H10z" fill="#4d94ff" />,
  "racing-bulls": (
    <>
      <path d="M4 3c0 8 5 11 12 11s12-3 12-11c-2.5 5-6 6-12 6S6.5 8 4 3z" fill="#f1f4fb" />
      <path d="M12 15.5h8L16 19z" fill="#6c98ff" />
    </>
  ),
  "kick-sauber": (
    <>
      <rect x="8" y="2" width="16" height="16" rx="3" fill="#16e02b" />
      <path d="M11 16 18 4h3.5l-7 12z" fill="#0b140c" />
    </>
  ),
  haas: (
    <>
      <circle cx="16" cy="10" r="8" fill="none" stroke="#f0323c" strokeWidth="2.2" />
      <path d="M10 12.5l12-7v3l-12 7z" fill="#f4f5f7" />
    </>
  ),
};

export function TeamMark({ teamId, className }: { teamId: string; className?: string }) {
  return (
    <svg viewBox="0 0 32 20" className={className} aria-hidden>
      {MARKS[teamId]}
    </svg>
  );
}

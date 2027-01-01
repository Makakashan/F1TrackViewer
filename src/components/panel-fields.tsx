"use client";

import { ChevronRight } from "lucide-react";
import { useId, type ReactNode } from "react";
import { useAppPref } from "@/components/app-pref-provider";
import { Switch } from "@/components/ui/switch";
import { LANGS, THEMES } from "@/lib/i18n";
import type { QualityMode } from "@/lib/url-state";
import { cn } from "@/lib/utils";

/** One of a few answers, all of them in sight. Marked at once, with no fade: what it sets may hold the page for a moment. */
export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  /** None is marked where the choice is an action rather than a state. */
  value: T | null;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2">
      <span className="text-[15px] text-muted-foreground">{label}</span>
      <span className="flex rounded-full bg-secondary p-1">
        {options.map(([option, name]) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === value}
            onClick={() => onChange(option)}
            className={cn(
              "h-9 rounded-full px-3.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
              option === value ? "bg-foreground font-medium text-background" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {name}
          </button>
        ))}
      </span>
    </div>
  );
}

export function Toggle({
  label,
  hint,
  checked,
  disabled = false,
  onChange,
}: {
  label: string;
  /** Why it is off, or what it does, where its name does not say. */
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex min-h-[52px] items-center justify-between gap-4 py-1">
      <label htmlFor={id} className="flex-1 text-[15px] text-muted-foreground">
        {label}
        {hint && <span className="mt-0.5 block text-[13px] leading-snug opacity-80">{hint}</span>}
      </label>
      <Switch id={id} checked={checked} disabled={disabled} onCheckedChange={onChange} />
    </div>
  );
}

/** A row that leads somewhere or does something. */
export function MenuRow({ icon, label, leads = false, onClick }: { icon?: ReactNode; label: string; leads?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="-mx-3 flex h-12 w-[calc(100%+1.5rem)] items-center gap-3 rounded-full px-3 text-left text-[15px] font-medium outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-5 [&_svg]:shrink-0"
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {leads && <ChevronRight className="text-muted-foreground" />}
    </button>
  );
}

export function QualityChoice({ value, onChange }: { value: QualityMode; onChange: (value: QualityMode) => void }) {
  const { t } = useAppPref();
  return (
    <Choice
      label={t.quality}
      value={value}
      onChange={onChange}
      options={[
        ["auto", t.qualityAuto],
        ["performance", t.qualityPerformance],
        ["quality", t.qualityHigh],
      ]}
    />
  );
}

/** Language and theme, which are the same wherever they are asked. */
export function PreferenceFields() {
  const { lang, setLang, theme, setTheme, t } = useAppPref();
  return (
    <>
      <Choice label={t.language} value={lang} onChange={setLang} options={LANGS.map(({ code, label }) => [code, label] as const)} />
      <Choice label={t.theme} value={theme} onChange={setTheme} options={THEMES.map(({ code, labelKey }) => [code, t[labelKey]] as const)} />
    </>
  );
}

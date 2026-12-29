import { useEffect, useRef, useState } from "react";
import { RotateCcw, Sparkles } from "lucide-react";
import { useI18n } from "../lib/i18n";

interface GlassControlsProps {
  enabled: boolean;
  opacity: number;
  blur: number;
  onChange: (patch: { glassEnabled?: boolean; glassOpacity?: number; glassBlur?: number }) => void;
  variant?: "popover" | "card";
}

export function GlassControls({
  enabled,
  opacity,
  blur,
  onChange,
  variant = "popover",
}: GlassControlsProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (variant !== "popover" || !open) return;

    const onPointerDown = (ev: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, variant]);

  const controlsBody = (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#E4E6EB]">{t.glassToggleLabel}</span>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          onClick={() => onChange({ glassEnabled: !enabled })}
          className={`relative h-5 w-9 shrink-0 rounded-full border transition-colors cursor-pointer ${
            enabled
              ? "border-[#F2B705] bg-[#F2B705]"
              : "border-[#343844] bg-[#111214]"
          }`}
        >
          <span
            className={`block h-3.5 w-3.5 rounded-full bg-[#111214] transition-transform ${
              enabled ? "translate-x-[17px]" : "translate-x-[2px] bg-[#9499A3]"
            }`}
          />
        </button>
      </div>

      <div className={`flex flex-col gap-2.5 ${enabled ? "" : "opacity-55"}`}>
        <label className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#9499A3]">{t.glassOpacityLabel}</span>
            <span className="font-mono text-[#F2B705] tabular-nums">{opacity}%</span>
          </div>
          <input
            type="range"
            min={35}
            max={95}
            step={1}
            value={opacity}
            onChange={(e) => onChange({ glassEnabled: true, glassOpacity: Number(e.target.value) })}
            className="darkroom-range w-full"
          />
        </label>

        <label className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#9499A3]">{t.glassBlurLabel}</span>
            <span className="font-mono text-[#F2B705] tabular-nums">{blur}px</span>
          </div>
          <input
            type="range"
            min={0}
            max={32}
            step={1}
            value={blur}
            onChange={(e) => onChange({ glassEnabled: true, glassBlur: Number(e.target.value) })}
            className="darkroom-range w-full"
          />
        </label>
      </div>

      <div className="flex items-center justify-between border-t border-[#262930] pt-2">
        <span className="text-[10px] leading-snug text-[#7D828D] pr-2">{t.glassEnableHint}</span>
        <button
          type="button"
          onClick={() => onChange({ glassOpacity: 72, glassBlur: 16 })}
          className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[#C5C9D1] hover:text-[#F2B705] cursor-pointer"
        >
          <RotateCcw className="h-3 w-3" />
          <span>{t.glassReset}</span>
        </button>
      </div>
    </div>
  );

  if (variant === "card") {
    return (
      <section className="flex flex-col gap-3 rounded-xl border border-[#262930] bg-[#181A1F] p-5">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#F2B705]" />
          <h2 className="font-display text-sm font-semibold text-[#F2F3F5]">{t.glassTitle}</h2>
        </div>
        {controlsBody}
      </section>
    );
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
          enabled || open
            ? "border-[#F2B705]/60 bg-[#252831] text-[#F2B705]"
            : "border-[#262930] bg-[#111214] text-[#9499A3] hover:text-[#F2F3F5]"
        }`}
      >
        <Sparkles className="h-3 w-3" />
        <span>{t.glassButton}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t.glassTitle}
          className="absolute bottom-full left-0 z-50 mb-2 w-64 rounded-xl border border-[#2E323D] bg-[#181A1F] p-3.5 shadow-2xl"
        >
          <div className="mb-2.5 text-xs font-semibold text-[#F2F3F5]">{t.glassTitle}</div>
          {controlsBody}
        </div>
      )}
    </div>
  );
}

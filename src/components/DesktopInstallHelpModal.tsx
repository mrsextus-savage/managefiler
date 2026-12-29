import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  HardDrive,
  Laptop,
  Monitor,
  X,
} from "lucide-react";
import { useI18n } from "../lib/i18n";

type DesktopOS = "windows" | "macos";
type BrowserId = "chrome" | "edge" | "safari";

interface DesktopInstallHelpModalProps {
  open: boolean;
  onClose: () => void;
  isInstallable?: boolean;
  onInstall?: () => Promise<boolean>;
}

function detectInitialEnvironment(): { os: DesktopOS; browser: BrowserId } {
  if (typeof navigator === "undefined") {
    return { os: "windows", browser: "chrome" };
  }
  const ua = navigator.userAgent.toLowerCase();
  const isMac = ua.includes("mac os") || ua.includes("macintosh");
  const os: DesktopOS = isMac ? "macos" : "windows";
  let browser: BrowserId = "chrome";
  if (ua.includes("edg/")) {
    browser = "edge";
  } else if (isMac && ua.includes("safari") && !ua.includes("chrome") && !ua.includes("crios")) {
    browser = "safari";
  }
  return { os, browser };
}

function detectInIframe(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function DesktopInstallHelpModal({
  open,
  onClose,
  isInstallable = false,
  onInstall,
}: DesktopInstallHelpModalProps) {
  const { t } = useI18n();
  const initialEnv = useMemo(() => detectInitialEnvironment(), []);
  const inIframe = useMemo(() => detectInIframe(), []);
  const [os, setOs] = useState<DesktopOS>(initialEnv.os);
  const [browser, setBrowser] = useState<BrowserId>(initialEnv.browser);
  const [copied, setCopied] = useState(false);

  const availableBrowsers: BrowserId[] = os === "macos" ? ["chrome", "edge", "safari"] : ["chrome", "edge"];
  const activeBrowser: BrowserId = availableBrowsers.includes(browser) ? browser : "chrome";

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  if (!open) return null;

  const browserLabels: Record<BrowserId, string> = {
    chrome: "Chrome",
    edge: "Edge",
    safari: "Safari",
  };

  let steps: string[];
  let hint: string;
  if (os === "windows") {
    if (activeBrowser === "edge") {
      steps = t.pwaWinEdgeSteps;
      hint = t.pwaWinEdgeHint;
    } else {
      steps = t.pwaWinChromeSteps;
      hint = t.pwaWinChromeHint;
    }
  } else {
    if (activeBrowser === "safari") {
      steps = t.pwaMacSafariSteps;
      hint = t.pwaMacSafariHint;
    } else if (activeBrowser === "edge") {
      steps = t.pwaMacEdgeSteps;
      hint = t.pwaMacEdgeHint;
    } else {
      steps = t.pwaMacChromeSteps;
      hint = t.pwaMacChromeHint;
    }
  }

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const handleOsChange = (nextOs: DesktopOS) => {
    setOs(nextOs);
    if (nextOs === "windows" && browser === "safari") {
      setBrowser("chrome");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="desktop-pwa-help-title"
      onClick={onClose}
    >
      <div
        className="folio-section-enter flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-[#2F333E] bg-[#181A1F] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#262930] px-5 py-4">
          <div className="flex items-start gap-3 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="Folio"
              referrerPolicy="no-referrer"
              className="mt-0.5 h-9 w-9 shrink-0 rounded-lg border border-[#262930] object-cover"
            />
            <div className="min-w-0">
              <h3
                id="desktop-pwa-help-title"
                className="font-display text-base font-semibold text-[#F2F3F5]"
              >
                {t.pwaDesktopModalTitle}
              </h3>
              <p className="mt-0.5 text-xs text-[#9499A3]">
                {t.pwaDesktopModalSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.pwaCloseButton}
            className="shrink-0 rounded-lg p-1.5 text-[#9499A3] transition-colors hover:bg-[#22252C] hover:text-[#F2F3F5] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Embedded preview callout */}
          {inIframe && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#F2B705]/30 bg-[#F2B705]/10 px-3.5 py-2.5">
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F2B705]" />
                <p className="text-xs leading-relaxed text-[#E5E7EB]">
                  {t.pwaDesktopIframeTip}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[#F2B705]/40 bg-[#111214]/70 px-2.5 py-1.5 text-[11px] font-medium text-[#F2B705] transition-colors hover:bg-[#111214] cursor-pointer whitespace-nowrap"
              >
                {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                <span>{copied ? t.pwaDesktopCopied : t.pwaDesktopCopyUrl}</span>
              </button>
            </div>
          )}

          {/* OS & Browser switchers */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div
              className="inline-flex rounded-lg border border-[#262930] bg-[#111214] p-0.5"
              role="tablist"
              aria-label="Operating system"
            >
              <button
                type="button"
                role="tab"
                aria-selected={os === "windows"}
                onClick={() => handleOsChange("windows")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  os === "windows"
                    ? "bg-[#262930] text-[#F2F3F5]"
                    : "text-[#9499A3] hover:text-[#F2F3F5]"
                }`}
              >
                <Monitor className="h-3.5 w-3.5" />
                <span>{t.pwaDesktopOsWindows}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={os === "macos"}
                onClick={() => handleOsChange("macos")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  os === "macos"
                    ? "bg-[#262930] text-[#F2F3F5]"
                    : "text-[#9499A3] hover:text-[#F2F3F5]"
                }`}
              >
                <Laptop className="h-3.5 w-3.5" />
                <span>{t.pwaDesktopOsMac}</span>
              </button>
            </div>

            <div className="flex items-center gap-1 border-b border-[#262930]" role="tablist" aria-label="Browser">
              {availableBrowsers.map((id) => {
                const selected = activeBrowser === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setBrowser(id)}
                    className={`relative px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      selected
                        ? "text-[#F2B705]"
                        : "text-[#9499A3] hover:text-[#F2F3F5]"
                    }`}
                  >
                    {browserLabels[id]}
                    {selected && (
                      <span className="absolute inset-x-1 -bottom-px h-0.5 rounded-full bg-[#F2B705]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Steps card */}
          <div className="rounded-lg border border-[#262930] bg-[#14161A] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#262930] pb-2.5">
              <span className="font-display text-xs font-semibold text-[#F2F3F5]">
                {os === "windows" ? t.pwaDesktopOsWindows : t.pwaDesktopOsMac} · {browserLabels[activeBrowser]}
              </span>
              <span className="font-mono text-[11px] text-[#9499A3]">
                {hint}
              </span>
            </div>

            <ol className="space-y-3">
              {steps.map((step, index) => (
                <li key={`${os}-${activeBrowser}-${index}`} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border border-[#2F333E] bg-[#181A1F] font-mono text-[11px] font-medium text-[#F2B705] tabular-nums">
                    {index + 1}
                  </span>
                  <p className="text-xs leading-relaxed text-[#D1D5DB]">{step}</p>
                </li>
              ))}
            </ol>

            {os === "macos" && activeBrowser === "safari" && (
              <p className="mt-3 border-t border-[#262930] pt-2.5 text-[11px] leading-relaxed text-[#9499A3]">
                {t.pwaMacSafariNote}
              </p>
            )}
          </div>

          {/* Local storage note */}
          <div className="flex items-start gap-2.5 rounded-lg border border-[#262930] bg-[#111214]/70 px-3.5 py-3">
            <HardDrive className="mt-0.5 h-4 w-4 shrink-0 text-[#9499A3]" />
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#F2F3F5]">{t.pwaDesktopNoteTitle}</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-[#9499A3]">
                {t.pwaDesktopNoteBody}
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#262930] px-5 py-3.5">
          <div>
            {isInstallable && onInstall && (
              <button
                type="button"
                onClick={async () => {
                  const accepted = await onInstall();
                  if (accepted) onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#F2B705] px-4 py-2 text-xs font-semibold text-[#111214] transition-colors hover:bg-[#F5C533] cursor-pointer whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{t.pwaInstallButton}</span>
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#2F333E] bg-[#22252C] px-4 py-2 text-xs font-medium text-[#F2F3F5] transition-colors hover:bg-[#2A2E37] cursor-pointer"
          >
            {t.pwaCloseButton}
          </button>
        </div>
      </div>
    </div>
  );
}

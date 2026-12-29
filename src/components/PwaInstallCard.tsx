import { useState } from "react";
import { CheckCircle2, Download, HelpCircle, Share, Smartphone, WifiOff, X } from "lucide-react";
import { useOnlineStatus, usePWAInstall } from "../hooks/usePWAInstall";
import { useI18n } from "../lib/i18n";
import { DesktopInstallHelpModal } from "./DesktopInstallHelpModal";

export function PwaInstallCard() {
  const { t } = useI18n();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showDesktopGuide, setShowDesktopGuide] = useState(false);

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-[#262930] bg-[#181A1F] p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0 max-w-xl">
          <img
            src="/pwa-192x192.png"
            alt="Folio"
            referrerPolicy="no-referrer"
            className="h-10 w-10 shrink-0 rounded-lg border border-[#262930] object-cover"
          />
          <div className="min-w-0">
            <h2 className="font-display text-sm font-semibold text-[#F2F3F5]">
              {t.pwaCardTitle}
            </h2>
            <p className="mt-0.5 text-xs text-[#9499A3]">
              {isInstalled
                ? t.pwaInstalledDesc
                : isInstallable
                  ? t.pwaReadyDesc
                  : isIOS
                    ? t.pwaIosDesc
                    : t.pwaBrowserHintDesc}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowDesktopGuide(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2F333E] bg-[#22252C] px-3 py-2 text-xs font-medium text-[#E5E7EB] transition-colors hover:border-[#3F4452] hover:bg-[#2A2E37] hover:text-[#F2F3F5] cursor-pointer whitespace-nowrap"
          >
            <HelpCircle className="h-3.5 w-3.5 text-[#9499A3]" />
            <span>{t.pwaDesktopHelpButton}</span>
          </button>

          {isInstalled ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#22C55E]">
              <CheckCircle2 className="h-4 w-4" />
              <span>{t.pwaInstalledLabel}</span>
            </span>
          ) : isInstallable ? (
            <button
              type="button"
              onClick={() => void install()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#F2B705] px-4 py-2 text-xs font-semibold text-[#111214] transition-colors hover:bg-[#F5C533] cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t.pwaInstallButton}</span>
            </button>
          ) : isIOS ? (
            <button
              type="button"
              onClick={() => setShowIOSGuide(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#F2B705]/45 bg-[#F2B705]/10 px-3.5 py-2 text-xs font-medium text-[#F2B705] transition-colors hover:bg-[#F2B705]/20 cursor-pointer whitespace-nowrap"
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>{t.pwaIosButton}</span>
            </button>
          ) : null}
        </div>
      </div>

      {!isOnline && (
        <div className="flex items-center gap-2 border-t border-[#262930] pt-3 text-xs text-[#F2B705]">
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>{t.pwaOfflineNotice}</span>
        </div>
      )}

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-[#2F333E] bg-[#181A1F] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-[#F2F3F5]">
                {t.pwaIosModalTitle}
              </h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label={t.dismiss}
                className="rounded p-1 text-[#9499A3] hover:text-[#F2F3F5] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ol className="mt-3 space-y-2 text-xs leading-relaxed text-[#C5C9D1]">
              <li className="flex items-start gap-2">
                <span className="font-mono text-[#F2B705] tabular-nums">1.</span>
                <span className="inline-flex flex-wrap items-center gap-1">
                  {t.pwaIosStep1} <Share className="inline h-3.5 w-3.5 text-[#F2B705]" />
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-mono text-[#F2B705] tabular-nums">2.</span>
                <span>{t.pwaIosStep2}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-mono text-[#F2B705] tabular-nums">3.</span>
                <span>{t.pwaIosStep3}</span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 w-full rounded-lg bg-[#F2B705] py-2 text-xs font-semibold text-[#111214] hover:bg-[#F5C533] cursor-pointer"
            >
              {t.done}
            </button>
          </div>
        </div>
      )}
      <DesktopInstallHelpModal
        open={showDesktopGuide}
        onClose={() => setShowDesktopGuide(false)}
        isInstallable={isInstallable}
        onInstall={install}
      />
    </section>
  );
}

import { Menu, Plus } from "lucide-react";
import { useI18n } from "../lib/i18n";
import type { ViewMode } from "../types/media";

interface TopBarProps {
  activeView: ViewMode;
  onSelectView: (view: ViewMode) => void;
  onAddMediaClick: () => void;
  onToggleMobileSidebar: () => void;
}

export function TopBar({
  activeView,
  onSelectView,
  onAddMediaClick,
  onToggleMobileSidebar,
}: TopBarProps) {
  const { t } = useI18n();

  const navItems: Array<{ id: ViewMode; label: string }> = [
    { id: "preview3d", label: t.navPreview3d },
    { id: "library", label: t.navLibrary },
    { id: "triage", label: t.navTriage },
    { id: "duplicates", label: t.navDuplicates },
    { id: "editor", label: t.navEditor },
    { id: "import", label: t.navImport },
    { id: "transfer", label: t.navTransfer },
  ];

  return (
    <header
      className={`sticky top-0 z-30 flex h-14 items-center justify-between gap-6 border-b border-[#262930] px-4 md:px-6 ${
        activeView === "preview3d" ? "bg-[#111214]" : "bg-[#111214]/95 backdrop-blur-sm"
      }`}
    >
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onToggleMobileSidebar}
          aria-label={t.toggleSidebar}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-[#9499A3] transition-colors hover:bg-[#1F2229] hover:text-[#F2F3F5] lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => onSelectView("preview3d")}
          className="font-display text-lg font-semibold tracking-tight text-[#F2F3F5] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Folio
        </button>
      </div>

      <nav aria-label="Workspace views" className="hidden sm:flex items-center gap-5">
        {navItems.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive ? "text-[#F2F3F5]" : "text-[#9499A3] hover:text-[#F2F3F5]"
              }`}
            >
              {item.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#F2B705]"
                />
              )}
            </button>
          );
        })}
      </nav>

      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onAddMediaClick}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#F2B705] px-3.5 py-2 text-xs font-semibold text-[#111214] transition-colors hover:bg-[#F5C533] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
          <span>{t.addMedia}</span>
        </button>
      </div>
    </header>
  );
}

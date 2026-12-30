import { useMemo, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileKey2,
  FolderPlus,
  KeyRound,
  Loader2,
  Lock,
  Send,
  Share2,
  ShieldCheck,
  Terminal,
  Unlock,
  Upload,
} from "lucide-react";
import { useI18n } from "../lib/i18n";
import { formatBytes, safeSrc } from "../lib/mediaProcessing";
import {
  buildEncryptedVault,
  evaluatePasswordStrength,
  generateRandomKeyfile,
  parseVaultHeader,
  unlockEncryptedVault,
  type BuiltVaultPackage,
  type UnlockedVaultFile,
  type UnlockedVaultResult,
  type VaultHeader,
} from "../lib/vault";
import type { Album, MediaItem } from "../types/media";

interface TransferViewProps {
  items: MediaItem[];
  albums: Album[];
  thumbnailUrls: Map<string, string>;
  initialSelectedIds: string[];
  loadSourceBlob: (item: MediaItem) => Promise<Blob | null>;
  onImportUnlockedFiles: (files: UnlockedVaultFile[]) => Promise<void>;
}

function escapeShellSingleQuote(value: string): string {
  return `'${value.replace(/'/g, "'\\''")}'`;
}

function validateEndpointUrl(raw: string): { valid: boolean; isHttp: boolean; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: false, isHttp: false };
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { valid: false, isHttp: false, error: "URL must use https:// or http://." };
    }
    return { valid: true, isHttp: parsed.protocol === "http:" };
  } catch {
    return { valid: false, isHttp: false, error: "Enter a valid destination URL." };
  }
}

export function TransferView({
  items,
  albums,
  thumbnailUrls,
  initialSelectedIds,
  loadSourceBlob,
  onImportUnlockedFiles,
}: TransferViewProps) {
  const { t, locale } = useI18n();
  const [tab, setTab] = useState<"wrap" | "unlock">("wrap");

  // Wrap state
  const [albumFilterId, setAlbumFilterId] = useState<string>("all");
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    initialSelectedIds.filter((id) => items.some((item) => item.id === id))
  );
  const [packageName, setPackageName] = useState(
    () => `folio-vault-${new Date().toISOString().slice(0, 10)}`
  );
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [includeHint, setIncludeHint] = useState(false);
  const [hint, setHint] = useState("");

  const [stripExif, setStripExif] = useState(true);
  const [includeChecksums, setIncludeChecksums] = useState(true);
  const [useExpiry, setUseExpiry] = useState(false);
  const [expiryInput, setExpiryInput] = useState(() => {
    const d = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 16);
  });
  const [useKeyfile, setUseKeyfile] = useState(false);
  const [keyfileBytes, setKeyfileBytes] = useState<Uint8Array | null>(null);
  const [keyfileName, setKeyfileName] = useState<string | null>(null);

  const [building, setBuilding] = useState(false);
  const [buildError, setBuildError] = useState<string | null>(null);
  const [builtPackage, setBuiltPackage] = useState<BuiltVaultPackage | null>(null);

  // Delivery route states (kept strictly in memory)
  const [endpointUrl, setEndpointUrl] = useState("");
  const [endpointMethod, setEndpointMethod] = useState<"PUT" | "POST">("PUT");
  const [endpointToken, setEndpointToken] = useState("");
  const [pushing, setPushing] = useState(false);
  const [pushFeedback, setPushFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(
    null
  );
  const [copiedCurl, setCopiedCurl] = useState(false);
  const [copiedFp, setCopiedFp] = useState(false);

  // Unlock state
  const [unlockDropActive, setUnlockDropActive] = useState(false);
  const [unlockBuffer, setUnlockBuffer] = useState<ArrayBuffer | null>(null);
  const [unlockFileName, setUnlockFileName] = useState<string | null>(null);
  const [unlockHeader, setUnlockHeader] = useState<VaultHeader | null>(null);
  const [unlockPassword, setUnlockPassword] = useState("");
  const [unlockKeyfileBytes, setUnlockKeyfileBytes] = useState<Uint8Array | null>(null);
  const [unlockKeyfileName, setUnlockKeyfileName] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [unlockedResult, setUnlockedResult] = useState<UnlockedVaultResult | null>(null);
  const [importingUnlocked, setImportingUnlocked] = useState(false);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);

  const keyfileInputRef = useRef<HTMLInputElement | null>(null);
  const vaultFileInputRef = useRef<HTMLInputElement | null>(null);
  const unlockKeyfileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredItems = useMemo(() => {
    const active = items.filter((item) => item.status !== "archive");
    if (albumFilterId === "all") return active;
    if (albumFilterId === "picks") return active.filter((i) => i.status === "pick");
    if (albumFilterId === "favorites") return active.filter((i) => i.favorite);
    return active.filter((i) => i.albumIds.includes(albumFilterId));
  }, [items, albumFilterId]);

  const selectedItems = useMemo(() => {
    const set = new Set(selectedIds);
    return items.filter((item) => set.has(item.id));
  }, [items, selectedIds]);

  const selectedBytes = useMemo(
    () => selectedItems.reduce((sum, item) => sum + item.sizeBytes, 0),
    [selectedItems]
  );

  const passwordStrength = useMemo(() => evaluatePasswordStrength(password), [password]);
  const passwordsMatch = !passwordConfirm || password === passwordConfirm;

  const canShareFiles = useMemo(() => {
    if (!builtPackage || typeof navigator === "undefined" || typeof navigator.canShare !== "function") {
      return false;
    }
    try {
      const f = new File([builtPackage.blob], builtPackage.fileName, {
        type: "application/octet-stream",
      });
      return navigator.canShare({ files: [f] });
    } catch {
      return false;
    }
  }, [builtPackage]);

  const endpointCheck = useMemo(() => validateEndpointUrl(endpointUrl), [endpointUrl]);

  const curlSnippet = useMemo(() => {
    if (!builtPackage) return "";
    const target = endpointUrl.trim() || "https://cloud.example.com/upload/" + builtPackage.fileName;
    const tokenPart = endpointToken.trim() ? ` -H "Authorization: Bearer <TOKEN>"` : "";
    if (endpointMethod === "PUT") {
      return `curl -fSL -X PUT${tokenPart} -T ${escapeShellSingleQuote(builtPackage.fileName)} ${escapeShellSingleQuote(target)}`;
    }
    return `curl -fSL -X POST${tokenPart} -F ${escapeShellSingleQuote(`file=@${builtPackage.fileName}`)} ${escapeShellSingleQuote(target)}`;
  }, [builtPackage, endpointMethod, endpointToken, endpointUrl]);

  const toggleItem = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    setBuiltPackage(null);
  };

  const handleGenerateKeyfile = () => {
    const bytes = generateRandomKeyfile();
    const safeName = `${packageName.trim().replace(/[^a-zA-Z0-9_-]/g, "-") || "folio"}.fkey`;
    setKeyfileBytes(bytes);
    setKeyfileName(safeName);
    setBuiltPackage(null);
  };

  const handleDownloadKeyfile = () => {
    if (!keyfileBytes) return;
    const copy = new Uint8Array(keyfileBytes.byteLength);
    copy.set(keyfileBytes);
    const blob = new Blob([copy.buffer], { type: "application/octet-stream" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = keyfileName || "folio-key.fkey";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleKeyfileUpload = async (
    event: ChangeEvent<HTMLInputElement>,
    target: "wrap" | "unlock"
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (target === "wrap") {
      setKeyfileBytes(bytes);
      setKeyfileName(file.name);
      setBuiltPackage(null);
    } else {
      setUnlockKeyfileBytes(bytes);
      setUnlockKeyfileName(file.name);
    }
  };

  const handleBuildVault = async () => {
    setBuildError(null);
    setPushFeedback(null);

    if (selectedItems.length === 0) {
      setBuildError(t.noMediaToWrap);
      return;
    }
    if (!password) {
      setBuildError(t.passwordPlaceholder);
      return;
    }
    if (password !== passwordConfirm) {
      setBuildError(t.passwordMismatch);
      return;
    }
    if (useKeyfile && (!keyfileBytes || keyfileBytes.length === 0)) {
      setBuildError(t.keyfileRequiredError);
      return;
    }

    let expiresAtIso: string | undefined;
    if (useExpiry && expiryInput) {
      const parsed = new Date(expiryInput);
      if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now()) {
        setBuildError(locale === "cs" ? "Datum vypršení musí být v budoucnosti." : "Expiration date must be in the future.");
        return;
      }
      expiresAtIso = parsed.toISOString();
    }

    setBuilding(true);
    try {
      const result = await buildEncryptedVault(selectedItems, loadSourceBlob, {
        packageName: packageName.trim() || `folio-vault-${new Date().toISOString().slice(0, 10)}`,
        password,
        hint: includeHint ? hint : undefined,
        stripExif,
        includeChecksums,
        expiresAtIso,
        keyfileBytes: useKeyfile ? keyfileBytes : null,
      });
      setBuiltPackage(result);
    } catch (err) {
      setBuildError(err instanceof Error ? err.message : "Could not build encrypted vault.");
    } finally {
      setBuilding(false);
    }
  };

  const handleDownloadPackage = () => {
    if (!builtPackage) return;
    const url = URL.createObjectURL(builtPackage.blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = builtPackage.fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleSharePackage = async () => {
    if (!builtPackage || !canShareFiles) return;
    try {
      const file = new File([builtPackage.blob], builtPackage.fileName, {
        type: "application/octet-stream",
      });
      await navigator.share({
        title: builtPackage.fileName,
        files: [file],
      });
    } catch {
      // User dismissed share sheet
    }
  };

  const handlePushToEndpoint = async () => {
    if (!builtPackage || !endpointCheck.valid) return;
    setPushing(true);
    setPushFeedback(null);
    try {
      const headers: Record<string, string> = {};
      if (endpointToken.trim()) {
        headers.Authorization = `Bearer ${endpointToken.trim()}`;
      }

      let body: BodyInit;
      if (endpointMethod === "PUT") {
        headers["Content-Type"] = "application/octet-stream";
        body = builtPackage.blob;
      } else {
        const form = new FormData();
        form.append("file", builtPackage.blob, builtPackage.fileName);
        body = form;
      }

      const res = await fetch(endpointUrl.trim(), {
        method: endpointMethod,
        headers,
        body,
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }
      setPushFeedback({ kind: "ok", text: t.endpointPushSuccess(res.status) });
    } catch (err) {
      setPushFeedback({
        kind: "error",
        text:
          err instanceof Error
            ? `${err.message} (CORS or network policy may block browser uploads; use Download or curl command.)`
            : "Upload failed.",
      });
    } finally {
      setPushing(false);
    }
  };

  const loadVaultFileForUnlock = async (file: File) => {
    setUnlockError(null);
    setUnlockedResult(null);
    setImportSuccess(null);
    try {
      const buffer = await file.arrayBuffer();
      const { header } = parseVaultHeader(buffer);
      setUnlockBuffer(buffer);
      setUnlockFileName(file.name);
      setUnlockHeader(header);
      setUnlockKeyfileBytes(null);
      setUnlockKeyfileName(null);
    } catch (err) {
      setUnlockBuffer(null);
      setUnlockHeader(null);
      setUnlockFileName(null);
      setUnlockError(err instanceof Error ? err.message : t.invalidVaultFile);
    }
  };

  const handleUnlockDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setUnlockDropActive(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void loadVaultFileForUnlock(file);
  };

  const handleUnlockSubmit = async () => {
    if (!unlockBuffer) return;
    setUnlocking(true);
    setUnlockError(null);
    setImportSuccess(null);
    try {
      const result = await unlockEncryptedVault(
        unlockBuffer,
        unlockPassword,
        unlockHeader?.requiresKeyfile ? unlockKeyfileBytes : null
      );
      setUnlockedResult(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not unlock vault.";
      if (msg.startsWith("EXPIRED:")) {
        const rawIso = msg.slice("EXPIRED:".length);
        const formatted = new Intl.DateTimeFormat(t.dateLocale, {
          dateStyle: "medium",
          timeStyle: "short",
        }).format(new Date(rawIso));
        setUnlockError(t.unlockExpiredError(formatted));
      } else {
        setUnlockError(msg);
      }
    } finally {
      setUnlocking(false);
    }
  };

  const handleDownloadSingleUnlocked = (file: UnlockedVaultFile) => {
    const url = URL.createObjectURL(file.blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.entry.fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleImportAllUnlocked = async () => {
    if (!unlockedResult || unlockedResult.files.length === 0) return;
    setImportingUnlocked(true);
    try {
      await onImportUnlockedFiles(unlockedResult.files);
      setImportSuccess(t.importedToLibrary(unlockedResult.files.length));
    } finally {
      setImportingUnlocked(false);
    }
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-y-auto bg-[#111214] px-4 py-6 md:px-8">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        {/* Header & Mode Switch */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#262930] pb-5">
          <div className="max-w-2xl">
            <h1 className="font-display text-xl font-semibold text-[#F2F3F5]">{t.transferTitle}</h1>
            <p className="mt-1 text-sm text-[#9499A3]">{t.transferSubtitle}</p>
          </div>

          <div className="inline-flex items-center rounded-lg border border-[#262930] bg-[#181A1F] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setTab("wrap")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 font-medium transition-colors cursor-pointer whitespace-nowrap ${
                tab === "wrap" ? "bg-[#252831] text-[#F2F3F5]" : "text-[#9499A3] hover:text-[#F2F3F5]"
              }`}
            >
              <Lock className="h-3.5 w-3.5 text-[#F2B705]" />
              <span>{t.tabWrap}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("unlock")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 font-medium transition-colors cursor-pointer whitespace-nowrap ${
                tab === "unlock" ? "bg-[#252831] text-[#F2F3F5]" : "text-[#9499A3] hover:text-[#F2F3F5]"
              }`}
            >
              <Unlock className="h-3.5 w-3.5 text-[#F2B705]" />
              <span>{t.tabUnlock}</span>
            </button>
          </div>
        </div>

        {tab === "wrap" ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Step 1: Select files */}
            <section className="flex flex-col gap-3 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-sm font-semibold text-[#F2F3F5]">
                  {t.stepSelectFiles}
                </h2>
                <span className="font-mono text-xs text-[#F2B705] tabular-nums">
                  {t.selectionSummary(selectedItems.length, formatBytes(selectedBytes))}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <select
                  value={albumFilterId}
                  onChange={(e) => setAlbumFilterId(e.target.value)}
                  className="rounded-lg border border-[#262930] bg-[#181A1F] px-2.5 py-1.5 text-xs text-[#F2F3F5] focus:border-[#F2B705] focus:outline-none cursor-pointer"
                >
                  <option value="all">{t.filterAllAlbums}</option>
                  <option value="picks">{t.picks}</option>
                  <option value="favorites">{t.favorites}</option>
                  {albums.map((album) => (
                    <option key={album.id} value={album.id}>
                      {album.name}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedIds((prev) =>
                        Array.from(new Set([...prev, ...filteredItems.map((i) => i.id)]))
                      );
                      setBuiltPackage(null);
                    }}
                    className="font-medium text-[#C5C9D1] hover:text-[#F2F3F5] cursor-pointer"
                  >
                    {t.selectAll}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedIds([]);
                      setBuiltPackage(null);
                    }}
                    className="text-[#9499A3] hover:text-[#F2F3F5] cursor-pointer"
                  >
                    {t.clear}
                  </button>
                </div>
              </div>

              {filteredItems.length > 0 ? (
                <div className="grid max-h-[460px] grid-cols-2 gap-2.5 overflow-y-auto rounded-xl border border-[#262930] bg-[#141518] p-3 sm:grid-cols-3">
                  {filteredItems.map((item) => {
                    const checked = selectedIds.includes(item.id);
                    const thumb = thumbnailUrls.get(item.id) ?? item.sampleUrl ?? null;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleItem(item.id)}
                        className={`group relative flex flex-col overflow-hidden rounded-lg border text-left transition-colors cursor-pointer ${
                          checked
                            ? "border-[#F2B705] bg-[#1F2229]"
                            : "border-[#262930] bg-[#181A1F] hover:border-[#3A3F4B]"
                        }`}
                      >
                        <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#111214]">
                          {thumb ? (
                            <img
                              src={safeSrc(thumb)}
                              alt={item.title}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="h-full w-full bg-[#1C1F26]" />
                          )}
                          <span
                            className={`absolute left-2 top-2 flex h-5 w-5 items-center justify-center rounded border ${
                              checked
                                ? "border-[#F2B705] bg-[#F2B705] text-[#111214]"
                                : "border-white/40 bg-black/55 text-transparent"
                            }`}
                          >
                            <Check className="h-3 w-3 stroke-[3]" />
                          </span>
                        </div>
                        <div className="px-2 py-1.5">
                          <p className="truncate text-[11px] font-medium text-[#F2F3F5]">
                            {item.title}
                          </p>
                          <p className="font-mono text-[10px] text-[#9499A3] tabular-nums">
                            {formatBytes(item.sizeBytes)}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[#2C303A] bg-[#141518] px-4 py-10 text-center text-xs text-[#9499A3]">
                  {t.noMediaToWrap}
                </div>
              )}
            </section>

            {/* Step 2: Protection Options */}
            <section className="flex flex-col gap-4 rounded-2xl border border-[#262930] bg-[#181A1F] p-5 lg:col-span-5">
              <h2 className="font-display text-sm font-semibold text-[#F2F3F5]">
                {t.stepProtection}
              </h2>

              <label className="block">
                <span className="mb-1 block text-xs text-[#9499A3]">{t.vaultNameLabel}</span>
                <div className="flex items-center rounded-lg border border-[#2A2D36] bg-[#111214] focus-within:border-[#F2B705]">
                  <input
                    type="text"
                    value={packageName}
                    onChange={(e) => {
                      setPackageName(e.target.value);
                      setBuiltPackage(null);
                    }}
                    className="min-w-0 flex-1 bg-transparent px-3 py-2 text-xs text-[#F2F3F5] focus:outline-none"
                  />
                  <span className="pr-3 font-mono text-[11px] text-[#7D828D]">.fvault</span>
                </div>
              </label>

              <div className="space-y-2.5">
                <label className="block">
                  <span className="mb-1 block text-xs text-[#9499A3]">{t.passwordLabel}</span>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setBuiltPackage(null);
                      }}
                      placeholder={t.passwordPlaceholder}
                      className="w-full rounded-lg border border-[#2A2D36] bg-[#111214] py-2 pl-3 pr-9 text-xs text-[#F2F3F5] placeholder:text-[#6B707B] focus:border-[#F2B705] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label="Toggle password visibility"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[#9499A3] hover:text-[#F2F3F5] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </label>

                {password && (
                  <div className="flex items-center gap-2 text-[11px]">
                    <div className="h-1 flex-1 overflow-hidden rounded-full bg-[#262930]">
                      <div
                        className={`h-full transition-all ${
                          passwordStrength === "strong"
                            ? "w-full bg-[#22C55E]"
                            : passwordStrength === "fair"
                              ? "w-2/3 bg-[#F2B705]"
                              : "w-1/3 bg-[#EF4444]"
                        }`}
                      />
                    </div>
                    <span
                      className={
                        passwordStrength === "strong"
                          ? "text-[#22C55E]"
                          : passwordStrength === "fair"
                            ? "text-[#F2B705]"
                            : "text-[#EF4444]"
                      }
                    >
                      {passwordStrength === "strong"
                        ? t.passwordStrong
                        : passwordStrength === "fair"
                          ? t.passwordFair
                          : t.passwordWeak}
                    </span>
                  </div>
                )}

                <label className="block">
                  <span className="mb-1 block text-xs text-[#9499A3]">{t.passwordConfirmLabel}</span>
                  <input
                    type={showPassword ? "text" : "password"}
                    value={passwordConfirm}
                    onChange={(e) => setPasswordConfirm(e.target.value)}
                    placeholder={t.passwordPlaceholder}
                    className={`w-full rounded-lg border bg-[#111214] px-3 py-2 text-xs text-[#F2F3F5] placeholder:text-[#6B707B] focus:outline-none ${
                      passwordsMatch ? "border-[#2A2D36] focus:border-[#F2B705]" : "border-[#EF4444]"
                    }`}
                  />
                  {!passwordsMatch && (
                    <span className="mt-1 block text-[11px] text-[#EF4444]">
                      {t.passwordMismatch}
                    </span>
                  )}
                </label>

                <label className="flex items-center gap-2 text-xs text-[#C5C9D1] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeHint}
                    onChange={(e) => setIncludeHint(e.target.checked)}
                    className="accent-[#F2B705]"
                  />
                  <span>{t.includeHintToggle}</span>
                </label>
                {includeHint && (
                  <input
                    type="text"
                    value={hint}
                    onChange={(e) => setHint(e.target.value)}
                    placeholder={t.hintPlaceholder}
                    className="w-full rounded-lg border border-[#2A2D36] bg-[#111214] px-3 py-1.5 text-xs text-[#F2F3F5] placeholder:text-[#6B707B] focus:border-[#F2B705] focus:outline-none"
                  />
                )}
              </div>

              {/* Extra selectable protection toggles */}
              <div className="space-y-3 border-t border-[#262930] pt-4 text-xs">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={stripExif}
                    onChange={(e) => {
                      setStripExif(e.target.checked);
                      setBuiltPackage(null);
                    }}
                    className="mt-0.5 accent-[#F2B705]"
                  />
                  <span>
                    <span className="block font-medium text-[#F2F3F5]">{t.optStripExif}</span>
                    <span className="block text-[11px] text-[#9499A3]">{t.optStripExifDesc}</span>
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeChecksums}
                    onChange={(e) => {
                      setIncludeChecksums(e.target.checked);
                      setBuiltPackage(null);
                    }}
                    className="mt-0.5 accent-[#F2B705]"
                  />
                  <span>
                    <span className="block font-medium text-[#F2F3F5]">{t.optChecksums}</span>
                    <span className="block text-[11px] text-[#9499A3]">{t.optChecksumsDesc}</span>
                  </span>
                </label>

                <div className="space-y-2">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useExpiry}
                      onChange={(e) => {
                        setUseExpiry(e.target.checked);
                        setBuiltPackage(null);
                      }}
                      className="mt-0.5 accent-[#F2B705]"
                    />
                    <span>
                      <span className="block font-medium text-[#F2F3F5]">{t.optExpiry}</span>
                      <span className="block text-[11px] text-[#9499A3]">{t.optExpiryDesc}</span>
                    </span>
                  </label>
                  {useExpiry && (
                    <input
                      type="datetime-local"
                      value={expiryInput}
                      onChange={(e) => {
                        setExpiryInput(e.target.value);
                        setBuiltPackage(null);
                      }}
                      className="w-full rounded-lg border border-[#2A2D36] bg-[#111214] px-3 py-1.5 font-mono text-xs text-[#F2F3F5] focus:border-[#F2B705] focus:outline-none"
                    />
                  )}
                </div>

                <div className="space-y-2">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useKeyfile}
                      onChange={(e) => {
                        setUseKeyfile(e.target.checked);
                        setBuiltPackage(null);
                      }}
                      className="mt-0.5 accent-[#F2B705]"
                    />
                    <span>
                      <span className="block font-medium text-[#F2F3F5]">{t.optKeyfile}</span>
                      <span className="block text-[11px] text-[#9499A3]">{t.optKeyfileDesc}</span>
                    </span>
                  </label>
                  {useKeyfile && (
                    <div className="flex flex-wrap items-center gap-2 pl-6">
                      <button
                        type="button"
                        onClick={handleGenerateKeyfile}
                        className="inline-flex items-center gap-1 rounded-md border border-[#2F333E] bg-[#1F2229] px-2.5 py-1.5 text-[11px] font-medium text-[#F2F3F5] hover:bg-[#252831] cursor-pointer"
                      >
                        <FileKey2 className="h-3 w-3 text-[#F2B705]" />
                        <span>{t.generateKeyfile}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => keyfileInputRef.current?.click()}
                        className="inline-flex items-center gap-1 rounded-md border border-[#2F333E] bg-[#1F2229] px-2.5 py-1.5 text-[11px] font-medium text-[#C5C9D1] hover:bg-[#252831] cursor-pointer"
                      >
                        <Upload className="h-3 w-3" />
                        <span>{t.uploadKeyfile}</span>
                      </button>
                      <input
                        ref={keyfileInputRef}
                        type="file"
                        accept=".fkey,application/octet-stream"
                        className="hidden"
                        onChange={(e) => void handleKeyfileUpload(e, "wrap")}
                      />
                      {keyfileBytes && (
                        <div className="flex w-full items-center justify-between gap-2 text-[11px] text-[#22C55E]">
                          <span className="truncate">{t.keyfileReady(keyfileName ?? "key.fkey")}</span>
                          <button
                            type="button"
                            onClick={handleDownloadKeyfile}
                            className="shrink-0 font-medium text-[#F2B705] hover:underline cursor-pointer"
                          >
                            {t.downloadKeyfile}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {buildError && (
                <div className="flex items-center gap-2 rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#FCA5A5]">
                  <AlertCircle className="h-4 w-4 shrink-0 text-[#EF4444]" />
                  <span>{buildError}</span>
                </div>
              )}

              <button
                type="button"
                disabled={building || selectedItems.length === 0}
                onClick={() => void handleBuildVault()}
                className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#F2B705] px-4 py-2.5 text-xs font-semibold text-[#111214] transition-colors hover:bg-[#F5C533] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                {building ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{t.buildingVault}</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" />
                    <span>{t.buildVaultButton}</span>
                  </>
                )}
              </button>
            </section>

            {/* Step 3: Delivery Routes once built */}
            {builtPackage && (
              <section className="flex flex-col gap-5 rounded-2xl border border-[#22C55E]/35 bg-[#181A1F] p-5 lg:col-span-12">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#262930] pb-4">
                  <div>
                    <div className="flex items-center gap-2 text-[#22C55E]">
                      <ShieldCheck className="h-4 w-4" />
                      <h2 className="font-display text-sm font-semibold text-[#F2F3F5]">
                        {t.vaultReadyTitle}
                      </h2>
                    </div>
                    <p className="mt-1 font-mono text-xs text-[#C5C9D1] tabular-nums">
                      {builtPackage.fileName} · {formatBytes(builtPackage.sizeBytes)} · {t.itemCount(builtPackage.itemCount)}
                    </p>
                    <p className="mt-1 text-[11px] text-[#9499A3]">
                      {t.vaultProtectedWith}: AES-256-GCM
                      {builtPackage.header.stripExif ? ` · ${t.optStripExif}` : ""}
                      {builtPackage.header.includeChecksums ? ` · SHA-256` : ""}
                      {builtPackage.header.hasExpiry ? ` · ${t.optExpiry}` : ""}
                      {builtPackage.header.requiresKeyfile ? ` · .fkey` : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="text-[#9499A3]">{t.vaultFingerprint}:</span>
                    <span className="font-mono text-[#F2F3F5] tabular-nums">
                      {builtPackage.fingerprintHex.slice(0, 16)}…
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(builtPackage.fingerprintHex);
                          setCopiedFp(true);
                          window.setTimeout(() => setCopiedFp(false), 1800);
                        } catch {
                          // ignore
                        }
                      }}
                      aria-label="Copy SHA-256 fingerprint"
                      className="text-[#F2B705] hover:underline cursor-pointer"
                    >
                      {copiedFp ? <Check className="h-3.5 w-3.5 text-[#22C55E]" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <h3 className="mb-3 font-display text-xs font-semibold text-[#C5C9D1]">
                    {t.routesTitle}
                  </h3>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {/* Route 1: Download .fvault */}
                    <div className="flex flex-col gap-3 rounded-xl border border-[#262930] bg-[#111214] p-4">
                      <div className="flex items-center gap-2">
                        <Download className="h-4 w-4 text-[#F2B705]" />
                        <h4 className="text-xs font-semibold text-[#F2F3F5]">{t.routeDownloadTitle}</h4>
                      </div>
                      <p className="text-xs text-[#9499A3]">{t.routeDownloadDesc}</p>
                      <button
                        type="button"
                        onClick={handleDownloadPackage}
                        className="mt-auto inline-flex w-fit items-center gap-1.5 rounded-lg bg-[#F2B705] px-4 py-2 text-xs font-semibold text-[#111214] hover:bg-[#F5C533] cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{t.routeDownloadBtn}</span>
                      </button>
                    </div>

                    {/* Route 2: Device Share Sheet */}
                    <div className="flex flex-col gap-3 rounded-xl border border-[#262930] bg-[#111214] p-4">
                      <div className="flex items-center gap-2">
                        <Share2 className="h-4 w-4 text-[#F2B705]" />
                        <h4 className="text-xs font-semibold text-[#F2F3F5]">{t.routeShareTitle}</h4>
                      </div>
                      <p className="text-xs text-[#9499A3]">
                        {canShareFiles ? t.routeShareDesc : t.routeShareUnsupported}
                      </p>
                      <button
                        type="button"
                        disabled={!canShareFiles}
                        onClick={() => void handleSharePackage()}
                        className="mt-auto inline-flex w-fit items-center gap-1.5 rounded-lg border border-[#2F333E] bg-[#1F2229] px-4 py-2 text-xs font-medium text-[#F2F3F5] hover:bg-[#252831] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                        <span>{t.routeShareBtn}</span>
                      </button>
                    </div>

                    {/* Route 3: Direct HTTPS Endpoint Push */}
                    <div className="flex flex-col gap-3 rounded-xl border border-[#262930] bg-[#111214] p-4 md:col-span-2">
                      <div className="flex items-center gap-2">
                        <Send className="h-4 w-4 text-[#F2B705]" />
                        <h4 className="text-xs font-semibold text-[#F2F3F5]">{t.routeEndpointTitle}</h4>
                      </div>
                      <p className="text-xs text-[#9499A3]">{t.routeEndpointDesc}</p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                        <select
                          aria-label={t.endpointMethodLabel}
                          value={endpointMethod}
                          onChange={(e) => setEndpointMethod(e.target.value as "PUT" | "POST")}
                          className="rounded-lg border border-[#2A2D36] bg-[#181A1F] px-2.5 py-2 font-mono text-xs text-[#F2F3F5] focus:border-[#F2B705] focus:outline-none sm:col-span-2"
                        >
                          <option value="PUT">PUT</option>
                          <option value="POST">POST</option>
                        </select>
                        <input
                          type="url"
                          value={endpointUrl}
                          onChange={(e) => {
                            setEndpointUrl(e.target.value);
                            setPushFeedback(null);
                          }}
                          placeholder={t.endpointUrlPlaceholder}
                          className="rounded-lg border border-[#2A2D36] bg-[#181A1F] px-3 py-2 text-xs text-[#F2F3F5] placeholder:text-[#6B707B] focus:border-[#F2B705] focus:outline-none sm:col-span-6"
                        />
                        <input
                          type="password"
                          value={endpointToken}
                          onChange={(e) => setEndpointToken(e.target.value)}
                          placeholder={t.endpointTokenPlaceholder}
                          className="rounded-lg border border-[#2A2D36] bg-[#181A1F] px-3 py-2 text-xs text-[#F2F3F5] placeholder:text-[#6B707B] focus:border-[#F2B705] focus:outline-none sm:col-span-4"
                        />
                      </div>

                      {endpointCheck.isHttp && (
                        <p className="text-[11px] text-[#F2B705]">{t.endpointHttpWarning}</p>
                      )}
                      {endpointCheck.error && (
                        <p className="text-[11px] text-[#EF4444]">{endpointCheck.error}</p>
                      )}

                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          disabled={pushing || !endpointCheck.valid}
                          onClick={() => void handlePushToEndpoint()}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#2F333E] bg-[#1F2229] px-4 py-2 text-xs font-medium text-[#F2F3F5] hover:bg-[#252831] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                        >
                          {pushing ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F2B705]" />
                          ) : (
                            <Send className="h-3.5 w-3.5" />
                          )}
                          <span>{pushing ? t.endpointPushing : t.endpointPushBtn}</span>
                        </button>
                        {pushFeedback && (
                          <span
                            className={`text-xs ${
                              pushFeedback.kind === "ok" ? "text-[#22C55E]" : "text-[#FCA5A5]"
                            }`}
                          >
                            {pushFeedback.text}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Route 4: Copy curl command */}
                    <div className="flex flex-col gap-2.5 rounded-xl border border-[#262930] bg-[#111214] p-4 md:col-span-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Terminal className="h-4 w-4 text-[#F2B705]" />
                          <h4 className="text-xs font-semibold text-[#F2F3F5]">{t.routeCurlTitle}</h4>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(curlSnippet);
                              setCopiedCurl(true);
                              window.setTimeout(() => setCopiedCurl(false), 1800);
                            } catch {
                              // ignore
                            }
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#F2B705] hover:underline cursor-pointer"
                        >
                          {copiedCurl ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-[#22C55E]" />
                              <span className="text-[#22C55E]">{t.copiedButton}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>{t.copyCommandBtn}</span>
                            </>
                          )}
                        </button>
                      </div>
                      <p className="text-xs text-[#9499A3]">{t.routeCurlDesc}</p>
                      <code className="overflow-x-auto rounded-lg border border-[#262930] bg-[#181A1F] px-3 py-2 font-mono text-[11px] text-[#E4E6EB]">
                        {curlSnippet}
                      </code>
                    </div>
                  </div>
                </div>
              </section>
            )}
          </div>
        ) : (
          /* Unlock & Unpack Tab */
          <div className="flex flex-col gap-6">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setUnlockDropActive(true);
              }}
              onDragLeave={() => setUnlockDropActive(false)}
              onDrop={handleUnlockDrop}
              onClick={() => vaultFileInputRef.current?.click()}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-12 text-center transition-colors ${
                unlockDropActive
                  ? "border-[#F2B705] bg-[#F2B705]/10"
                  : "border-[#303440] bg-[#181A1F] hover:border-[#464C5C]"
              }`}
            >
              <KeyRound className={`mb-3 h-8 w-8 ${unlockDropActive ? "text-[#F2B705]" : "text-[#9499A3]"}`} />
              <p className="text-sm font-medium text-[#F2F3F5]">
                {unlockFileName ? unlockFileName : t.unlockDropTitle}
              </p>
              <p className="mt-1 text-xs text-[#9499A3]">{t.unlockDropSub}</p>
              <input
                ref={vaultFileInputRef}
                type="file"
                accept=".fvault,application/octet-stream"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void loadVaultFileForUnlock(file);
                }}
              />
            </div>

            {unlockHeader && !unlockedResult && (
              <section className="flex flex-col gap-4 rounded-2xl border border-[#262930] bg-[#181A1F] p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#262930] pb-3">
                  <h2 className="font-display text-sm font-semibold text-[#F2F3F5]">
                    {t.unlockHeaderTitle}
                  </h2>
                  <span className="font-mono text-[11px] text-[#9499A3] tabular-nums">
                    {unlockHeader.cipher} · {unlockHeader.kdf} ({unlockHeader.iterations.toLocaleString()})
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#C5C9D1]">
                  {unlockHeader.requiresKeyfile && (
                    <span className="text-[#F2B705]">{t.unlockRequiresKeyfile}</span>
                  )}
                  {unlockHeader.hasExpiry && <span>{t.unlockHasExpiry}</span>}
                  {unlockHeader.stripExif && <span>{t.optStripExif}</span>}
                  {unlockHeader.hint && (
                    <span>
                      {t.unlockHintLabel}: <strong className="text-[#F2F3F5]">{unlockHeader.hint}</strong>
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-xs text-[#9499A3]">{t.unlockPasswordLabel}</span>
                    <input
                      type="password"
                      value={unlockPassword}
                      onChange={(e) => setUnlockPassword(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") void handleUnlockSubmit();
                      }}
                      placeholder={t.passwordPlaceholder}
                      className="w-full rounded-lg border border-[#2A2D36] bg-[#111214] px-3 py-2 text-xs text-[#F2F3F5] placeholder:text-[#6B707B] focus:border-[#F2B705] focus:outline-none"
                    />
                  </label>

                  {unlockHeader.requiresKeyfile && (
                    <div>
                      <span className="mb-1 block text-xs text-[#9499A3]">{t.unlockKeyfileLabel}</span>
                      <button
                        type="button"
                        onClick={() => unlockKeyfileInputRef.current?.click()}
                        className="flex w-full items-center gap-2 rounded-lg border border-[#2A2D36] bg-[#111214] px-3 py-2 text-xs text-[#F2F3F5] hover:border-[#F2B705] cursor-pointer"
                      >
                        <FileKey2 className="h-3.5 w-3.5 text-[#F2B705]" />
                        <span className="truncate">
                          {unlockKeyfileName || t.uploadKeyfile}
                        </span>
                      </button>
                      <input
                        ref={unlockKeyfileInputRef}
                        type="file"
                        accept=".fkey,application/octet-stream"
                        className="hidden"
                        onChange={(e) => void handleKeyfileUpload(e, "unlock")}
                      />
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={unlocking || !unlockPassword}
                  onClick={() => void handleUnlockSubmit()}
                  className="inline-flex w-fit items-center gap-2 rounded-lg bg-[#F2B705] px-4 py-2 text-xs font-semibold text-[#111214] hover:bg-[#F5C533] disabled:opacity-45 cursor-pointer"
                >
                  {unlocking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Unlock className="h-3.5 w-3.5" />}
                  <span>{unlocking ? t.unlockingBtn : t.unlockBtn}</span>
                </button>
              </section>
            )}

            {unlockError && (
              <div className="flex items-center gap-2 rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/10 px-3.5 py-2.5 text-xs text-[#FCA5A5]">
                <AlertCircle className="h-4 w-4 shrink-0 text-[#EF4444]" />
                <span>{unlockError}</span>
              </div>
            )}

            {unlockedResult && (
              <section className="flex flex-col gap-4 rounded-2xl border border-[#22C55E]/35 bg-[#181A1F] p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262930] pb-3">
                  <h2 className="font-display text-sm font-semibold text-[#F2F3F5]">
                    {t.unlockFilesTitle(unlockedResult.files.length)}
                  </h2>
                  <button
                    type="button"
                    disabled={importingUnlocked}
                    onClick={() => void handleImportAllUnlocked()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#F2B705] px-3.5 py-1.5 text-xs font-semibold text-[#111214] hover:bg-[#F5C533] disabled:opacity-50 cursor-pointer"
                  >
                    {importingUnlocked ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <FolderPlus className="h-3.5 w-3.5" />
                    )}
                    <span>{t.importToLibrary}</span>
                  </button>
                </div>

                {importSuccess && (
                  <div className="flex items-center gap-2 text-xs text-[#22C55E]">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{importSuccess}</span>
                  </div>
                )}

                <div className="divide-y divide-[#22252C]">
                  {unlockedResult.files.map((file) => (
                    <div
                      key={file.entry.id + file.entry.fileName}
                      className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[#F2F3F5]">{file.entry.title}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-[#9499A3] tabular-nums">
                          {file.entry.fileName} · {file.entry.width}×{file.entry.height} ·{" "}
                          {formatBytes(file.blob.size)}
                        </p>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        {file.integrityStatus === "verified" && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-[#22C55E]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>{t.integrityVerified}</span>
                          </span>
                        )}
                        {file.integrityStatus === "failed" && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-[#EF4444]">
                            <AlertCircle className="h-3.5 w-3.5" />
                            <span>{t.integrityFailed}</span>
                          </span>
                        )}
                        {file.integrityStatus === "skipped" && (
                          <span className="text-[11px] text-[#7D828D]">{t.integritySkipped}</span>
                        )}

                        <button
                          type="button"
                          onClick={() => handleDownloadSingleUnlocked(file)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#2F333E] bg-[#1F2229] px-2.5 py-1 text-xs font-medium text-[#F2F3F5] hover:bg-[#252831] cursor-pointer"
                        >
                          <Download className="h-3 w-3" />
                          <span>{t.downloadFile}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

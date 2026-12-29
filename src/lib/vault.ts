import type { MediaItem } from "../types/media";

const VAULT_MAGIC = new TextEncoder().encode("FVLT1");
const PBKDF2_ITERATIONS = 310_000;

export interface VaultHeader {
  version: 1;
  cipher: "AES-256-GCM";
  kdf: "PBKDF2-SHA256";
  iterations: number;
  saltB64: string;
  ivB64: string;
  requiresKeyfile: boolean;
  hasExpiry: boolean;
  stripExif: boolean;
  includeChecksums: boolean;
  createdAt: string;
  hint?: string;
}

export interface VaultManifestEntry {
  id: string;
  fileName: string;
  title: string;
  mediaType: "image" | "video";
  mimeType: string;
  width: number;
  height: number;
  durationSec: number | null;
  tags: string[];
  note: string;
  offset: number;
  byteLength: number;
  sha256?: string;
}

export interface VaultManifest {
  version: 1;
  createdAt: string;
  expiresAt?: string;
  items: VaultManifestEntry[];
}

export interface VaultProtectionOptions {
  packageName: string;
  password: string;
  hint?: string;
  stripExif: boolean;
  includeChecksums: boolean;
  expiresAtIso?: string;
  keyfileBytes?: Uint8Array | null;
}

export interface BuiltVaultPackage {
  blob: Blob;
  fileName: string;
  sizeBytes: number;
  fingerprintHex: string;
  header: VaultHeader;
  itemCount: number;
}

export interface UnlockedVaultFile {
  entry: VaultManifestEntry;
  blob: Blob;
  integrityStatus: "verified" | "failed" | "skipped";
}

export interface UnlockedVaultResult {
  header: VaultHeader;
  manifest: VaultManifest;
  files: UnlockedVaultFile[];
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function sanitizeVaultFileName(raw: string, fallback = "file.bin"): string {
  const leaf = raw.split(/[\\/]+/).pop() ?? "";
  const cleaned = leaf
    .replace(/\.\./g, "")
    .replace(/[\x00-\x1f<>:"|?*]/g, "_")
    .trim();
  return cleaned || fallback;
}

export function evaluatePasswordStrength(password: string): "weak" | "fair" | "strong" {
  if (password.length < 8) return "weak";
  let classes = 0;
  if (/[a-z]/.test(password)) classes += 1;
  if (/[A-Z]/.test(password)) classes += 1;
  if (/\d/.test(password)) classes += 1;
  if (/[^a-zA-Z0-9]/.test(password)) classes += 1;
  if (password.length >= 12 && classes >= 3) return "strong";
  if (password.length >= 10 && classes >= 2) return "fair";
  return "weak";
}

export function generateRandomKeyfile(): Uint8Array {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return bytes;
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", toArrayBuffer(bytes));
  return bytesToHex(new Uint8Array(digest));
}

async function deriveAesKey(
  password: string,
  salt: Uint8Array,
  iterations: number,
  keyfileBytes?: Uint8Array | null
): Promise<CryptoKey> {
  const passwordBytes = new TextEncoder().encode(password);
  let combinedSecret: Uint8Array = passwordBytes;

  if (keyfileBytes && keyfileBytes.length > 0) {
    const merged = new Uint8Array(passwordBytes.length + 1 + keyfileBytes.length);
    merged.set(passwordBytes, 0);
    merged[passwordBytes.length] = 0x00;
    merged.set(keyfileBytes, passwordBytes.length + 1);
    const mixedDigest = await crypto.subtle.digest("SHA-256", toArrayBuffer(merged));
    combinedSecret = new Uint8Array(mixedDigest);
  }

  const baseKey = await crypto.subtle.importKey(
    "raw",
    toArrayBuffer(combinedSecret),
    { name: "PBKDF2" },
    false,
    ["deriveKey"]
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: toArrayBuffer(salt),
      iterations,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

async function stripImageMetadata(blob: Blob): Promise<{ blob: Blob; mimeType: string }> {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image for metadata stripping."));
      el.src = url;
    });

    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth || 1;
    canvas.height = img.naturalHeight || 1;
    const ctx = canvas.getContext("2d");
    if (!ctx) return { blob, mimeType: blob.type || "image/jpeg" };
    ctx.drawImage(img, 0, 0);

    const outMime =
      blob.type === "image/png" || blob.type === "image/webp" ? blob.type : "image/jpeg";
    const quality = outMime === "image/png" ? undefined : 0.92;

    const cleanBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => (result ? resolve(result) : reject(new Error("Canvas re-encode failed."))),
        outMime,
        quality
      );
    });
    return { blob: cleanBlob, mimeType: outMime };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function buildEncryptedVault(
  selectedItems: MediaItem[],
  loadSourceBlob: (item: MediaItem) => Promise<Blob | null>,
  options: VaultProtectionOptions
): Promise<BuiltVaultPackage> {
  if (selectedItems.length === 0) {
    throw new Error("Select at least one file to wrap.");
  }
  if (!options.password) {
    throw new Error("Password is required.");
  }

  const manifestEntries: VaultManifestEntry[] = [];
  const fileBuffers: Uint8Array[] = [];
  let runningOffset = 0;

  for (const item of selectedItems) {
    const rawBlob = await loadSourceBlob(item);
    if (!rawBlob) continue;

    let finalBlob = rawBlob;
    let finalMime = item.mimeType || rawBlob.type || "application/octet-stream";

    if (options.stripExif && item.mediaType === "image") {
      try {
        const stripped = await stripImageMetadata(rawBlob);
        finalBlob = stripped.blob;
        finalMime = stripped.mimeType;
      } catch {
        finalBlob = rawBlob;
      }
    }

    const bytes = new Uint8Array(await finalBlob.arrayBuffer());
    const digest = options.includeChecksums ? await sha256Hex(bytes) : undefined;

    manifestEntries.push({
      id: item.id,
      fileName: sanitizeVaultFileName(item.fileName, `${item.id}.bin`),
      title: item.title,
      mediaType: item.mediaType,
      mimeType: finalMime,
      width: item.width,
      height: item.height,
      durationSec: item.durationSec,
      tags: [...item.tags],
      note: item.note,
      offset: runningOffset,
      byteLength: bytes.byteLength,
      sha256: digest,
    });

    fileBuffers.push(bytes);
    runningOffset += bytes.byteLength;
  }

  if (manifestEntries.length === 0) {
    throw new Error("None of the selected files could be loaded from local storage.");
  }

  const createdAt = new Date().toISOString();
  const manifest: VaultManifest = {
    version: 1,
    createdAt,
    expiresAt: options.expiresAtIso || undefined,
    items: manifestEntries,
  };

  const manifestBytes = new TextEncoder().encode(JSON.stringify(manifest));
  const plaintext = new Uint8Array(4 + manifestBytes.byteLength + runningOffset);
  const plainView = new DataView(plaintext.buffer);
  plainView.setUint32(0, manifestBytes.byteLength, false);
  plaintext.set(manifestBytes, 4);

  let writePos = 4 + manifestBytes.byteLength;
  for (const buf of fileBuffers) {
    plaintext.set(buf, writePos);
    writePos += buf.byteLength;
  }

  const salt = new Uint8Array(16);
  const iv = new Uint8Array(12);
  crypto.getRandomValues(salt);
  crypto.getRandomValues(iv);

  const key = await deriveAesKey(options.password, salt, PBKDF2_ITERATIONS, options.keyfileBytes);
  const cipherBuffer = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(plaintext)
  );
  const cipherBytes = new Uint8Array(cipherBuffer);

  const header: VaultHeader = {
    version: 1,
    cipher: "AES-256-GCM",
    kdf: "PBKDF2-SHA256",
    iterations: PBKDF2_ITERATIONS,
    saltB64: bytesToBase64(salt),
    ivB64: bytesToBase64(iv),
    requiresKeyfile: Boolean(options.keyfileBytes && options.keyfileBytes.length > 0),
    hasExpiry: Boolean(options.expiresAtIso),
    stripExif: options.stripExif,
    includeChecksums: options.includeChecksums,
    createdAt,
    hint: options.hint?.trim() || undefined,
  };

  const headerBytes = new TextEncoder().encode(JSON.stringify(header));
  const envelope = new Uint8Array(VAULT_MAGIC.byteLength + 4 + headerBytes.byteLength + cipherBytes.byteLength);
  envelope.set(VAULT_MAGIC, 0);
  const envView = new DataView(envelope.buffer);
  envView.setUint32(VAULT_MAGIC.byteLength, headerBytes.byteLength, false);
  envelope.set(headerBytes, VAULT_MAGIC.byteLength + 4);
  envelope.set(cipherBytes, VAULT_MAGIC.byteLength + 4 + headerBytes.byteLength);

  const fingerprintHex = await sha256Hex(envelope);
  const safeBase = sanitizeVaultFileName(
    options.packageName.replace(/\.fvault$/i, "").replace(/\s+/g, "-"),
    `folio-vault-${createdAt.slice(0, 10)}`
  );
  const fileName = `${safeBase}.fvault`;
  const blob = new Blob([toArrayBuffer(envelope)], { type: "application/octet-stream" });

  return {
    blob,
    fileName,
    sizeBytes: blob.size,
    fingerprintHex,
    header,
    itemCount: manifestEntries.length,
  };
}

export function parseVaultHeader(buffer: ArrayBuffer): { header: VaultHeader; cipherOffset: number } {
  const bytes = new Uint8Array(buffer);
  if (bytes.byteLength < VAULT_MAGIC.byteLength + 4) {
    throw new Error("Invalid vault file: too short.");
  }
  for (let i = 0; i < VAULT_MAGIC.byteLength; i += 1) {
    if (bytes[i] !== VAULT_MAGIC[i]) {
      throw new Error("Invalid vault file: missing FVLT1 signature.");
    }
  }
  const view = new DataView(buffer);
  const headerLen = view.getUint32(VAULT_MAGIC.byteLength, false);
  const headerStart = VAULT_MAGIC.byteLength + 4;
  if (headerLen === 0 || headerStart + headerLen > bytes.byteLength) {
    throw new Error("Invalid vault file: corrupted header length.");
  }
  const headerText = new TextDecoder().decode(bytes.subarray(headerStart, headerStart + headerLen));
  const header = JSON.parse(headerText) as VaultHeader;
  if (header.version !== 1 || header.cipher !== "AES-256-GCM" || !header.saltB64 || !header.ivB64) {
    throw new Error("Unsupported vault format or header fields.");
  }
  return { header, cipherOffset: headerStart + headerLen };
}

export async function unlockEncryptedVault(
  buffer: ArrayBuffer,
  password: string,
  keyfileBytes?: Uint8Array | null
): Promise<UnlockedVaultResult> {
  const { header, cipherOffset } = parseVaultHeader(buffer);
  if (header.requiresKeyfile && (!keyfileBytes || keyfileBytes.length === 0)) {
    throw new Error("This vault requires its matching .fkey keyfile.");
  }

  const salt = base64ToBytes(header.saltB64);
  const iv = base64ToBytes(header.ivB64);
  const cipherBytes = new Uint8Array(buffer, cipherOffset);
  const key = await deriveAesKey(password, salt, header.iterations || PBKDF2_ITERATIONS, keyfileBytes);

  let decryptedBuffer: ArrayBuffer;
  try {
    decryptedBuffer = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: toArrayBuffer(iv) },
      key,
      toArrayBuffer(cipherBytes)
    );
  } catch {
    throw new Error("Decryption failed: incorrect password, wrong keyfile, or modified vault.");
  }

  const plainBytes = new Uint8Array(decryptedBuffer);
  if (plainBytes.byteLength < 4) {
    throw new Error("Corrupted vault payload.");
  }
  const plainView = new DataView(decryptedBuffer);
  const manifestLen = plainView.getUint32(0, false);
  const payloadStart = 4 + manifestLen;
  if (manifestLen === 0 || payloadStart > plainBytes.byteLength) {
    throw new Error("Corrupted vault manifest.");
  }

  const manifestJson = new TextDecoder().decode(plainBytes.subarray(4, payloadStart));
  const manifest = JSON.parse(manifestJson) as VaultManifest;

  if (manifest.expiresAt) {
    const expiryMs = Date.parse(manifest.expiresAt);
    if (Number.isFinite(expiryMs) && Date.now() > expiryMs) {
      const err = new Error(`EXPIRED:${manifest.expiresAt}`);
      throw err;
    }
  }

  const files: UnlockedVaultFile[] = [];
  for (const entry of manifest.items) {
    const start = payloadStart + entry.offset;
    const end = start + entry.byteLength;
    if (start < payloadStart || end > plainBytes.byteLength) {
      throw new Error("Vault payload entry out of bounds.");
    }
    const slice = plainBytes.subarray(start, end);
    let integrityStatus: "verified" | "failed" | "skipped" = "skipped";
    if (entry.sha256) {
      const actual = await sha256Hex(slice);
      integrityStatus = actual === entry.sha256 ? "verified" : "failed";
    }
    files.push({
      entry: { ...entry, fileName: sanitizeVaultFileName(entry.fileName, "file.bin") },
      blob: new Blob([toArrayBuffer(slice)], { type: entry.mimeType || "application/octet-stream" }),
      integrityStatus,
    });
  }

  return { header, manifest, files };
}

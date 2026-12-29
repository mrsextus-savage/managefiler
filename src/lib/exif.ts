import type { ExifFilterSummary } from "../types/media";

export interface ExifMetadata {
  make?: string;
  model?: string;
  lensMake?: string;
  lensModel?: string;
  software?: string;
  orientation?: string;
  dateTimeOriginal?: string;
  captureTimestamp?: number;
  exposureTime?: string;
  aperture?: string;
  apertureValue?: number;
  iso?: string;
  isoValue?: number;
  focalLength?: string;
  focalLength35mm?: string;
  exposureBias?: string;
  exposureProgram?: string;
  meteringMode?: string;
  whiteBalance?: string;
  flash?: string;
  colorSpace?: string;
  gpsLabel?: string;
  rawTagsCount: number;
}

export interface ExifParseResult {
  hasExif: boolean;
  data: ExifMetadata;
}

const ORIENTATION_MAP: Record<number, string> = {
  1: "Normal (0°)",
  2: "Flipped horizontally",
  3: "Rotated 180°",
  4: "Flipped vertically",
  5: "Mirrored & rotated 90° CCW",
  6: "Rotated 90° CW",
  7: "Mirrored & rotated 90° CW",
  8: "Rotated 90° CCW",
};

const EXPOSURE_PROGRAM_MAP: Record<number, string> = {
  0: "Undefined",
  1: "Manual",
  2: "Program AE",
  3: "Aperture Priority",
  4: "Shutter Priority",
  5: "Creative (Slow speed)",
  6: "Action (High speed)",
  7: "Portrait",
  8: "Landscape",
};

const METERING_MODE_MAP: Record<number, string> = {
  0: "Unknown",
  1: "Average",
  2: "Center-weighted",
  3: "Spot",
  4: "Multi-spot",
  5: "Multi-segment / Pattern",
  6: "Partial",
  255: "Other",
};

const WHITE_BALANCE_MAP: Record<number, string> = {
  0: "Auto",
  1: "Manual",
};

const COLOR_SPACE_MAP: Record<number, string> = {
  1: "sRGB",
  2: "Adobe RGB",
  65535: "Uncalibrated",
};

const TYPE_SIZES: Record<number, number> = {
  1: 1, // BYTE
  2: 1, // ASCII
  3: 2, // SHORT
  4: 4, // LONG
  5: 8, // RATIONAL
  6: 1, // SBYTE
  7: 1, // UNDEFINED
  8: 2, // SSHORT
  9: 4, // SLONG
  10: 8, // SRATIONAL
  11: 4, // FLOAT
  12: 8, // DOUBLE
};

function readAscii(view: DataView, offset: number, length: number): string {
  const end = Math.min(offset + length, view.byteLength);
  let out = "";
  for (let i = offset; i < end; i += 1) {
    const code = view.getUint8(i);
    if (code === 0) break;
    if (code >= 32 && code <= 126) {
      out += String.fromCharCode(code);
    }
  }
  return out.trim();
}

function readRational(view: DataView, offset: number, le: boolean, signed: boolean): number | null {
  if (offset < 0 || offset + 8 > view.byteLength) return null;
  const num = signed ? view.getInt32(offset, le) : view.getUint32(offset, le);
  const den = signed ? view.getInt32(offset + 4, le) : view.getUint32(offset + 4, le);
  if (den === 0) return null;
  return num / den;
}

function readIfdEntries(
  view: DataView,
  tiffStart: number,
  ifdOffset: number,
  le: boolean
): Map<number, { type: number; count: number; valueOffset: number; rawValue: Uint8Array }> {
  const entries = new Map<
    number,
    { type: number; count: number; valueOffset: number; rawValue: Uint8Array }
  >();
  const start = tiffStart + ifdOffset;
  if (start < 0 || start + 2 > view.byteLength) return entries;

  const numEntries = view.getUint16(start, le);
  for (let i = 0; i < numEntries; i += 1) {
    const entryOffset = start + 2 + i * 12;
    if (entryOffset + 12 > view.byteLength) break;

    const tag = view.getUint16(entryOffset, le);
    const type = view.getUint16(entryOffset + 2, le);
    const count = view.getUint32(entryOffset + 4, le);
    const unitSize = TYPE_SIZES[type] ?? 0;
    const totalBytes = unitSize * count;
    const rawValue = new Uint8Array(view.buffer, view.byteOffset + entryOffset + 8, 4);

    let valueOffset = entryOffset + 8;
    if (totalBytes > 4) {
      const relOffset = view.getUint32(entryOffset + 8, le);
      valueOffset = tiffStart + relOffset;
    }

    if (valueOffset >= 0 && valueOffset <= view.byteLength) {
      entries.set(tag, { type, count, valueOffset, rawValue });
    }
  }
  return entries;
}

function getEntryString(
  view: DataView,
  entry?: { type: number; count: number; valueOffset: number }
): string | undefined {
  if (!entry || entry.count === 0) return undefined;
  const val = readAscii(view, entry.valueOffset, entry.count);
  return val || undefined;
}

function getEntryUint(
  view: DataView,
  le: boolean,
  entry?: { type: number; count: number; valueOffset: number }
): number | undefined {
  if (!entry) return undefined;
  if (entry.type === 3 && entry.valueOffset + 2 <= view.byteLength) {
    return view.getUint16(entry.valueOffset, le);
  }
  if (entry.type === 4 && entry.valueOffset + 4 <= view.byteLength) {
    return view.getUint32(entry.valueOffset, le);
  }
  if ((entry.type === 1 || entry.type === 7) && entry.valueOffset + 1 <= view.byteLength) {
    return view.getUint8(entry.valueOffset);
  }
  return undefined;
}

function getEntryRational(
  view: DataView,
  le: boolean,
  entry?: { type: number; count: number; valueOffset: number }
): number | undefined {
  if (!entry) return undefined;
  if (entry.type === 5) {
    return readRational(view, entry.valueOffset, le, false) ?? undefined;
  }
  if (entry.type === 10) {
    return readRational(view, entry.valueOffset, le, true) ?? undefined;
  }
  return getEntryUint(view, le, entry);
}

function formatShutterSpeed(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "—";
  if (seconds >= 1) {
    const rounded = seconds % 1 === 0 ? seconds.toFixed(0) : seconds.toFixed(1);
    return `${rounded} s`;
  }
  const denom = Math.round(1 / seconds);
  return denom > 0 ? `1/${denom} s` : `${seconds.toFixed(3)} s`;
}

function formatAperture(fNumber: number): string {
  if (!Number.isFinite(fNumber) || fNumber <= 0) return "—";
  const rounded = fNumber >= 10 ? fNumber.toFixed(0) : Number(fNumber.toFixed(1)).toString();
  return `f/${rounded}`;
}

function formatExposureBias(ev: number): string {
  if (!Number.isFinite(ev)) return "—";
  if (Math.abs(ev) < 0.05) return "0 EV";
  const sign = ev > 0 ? "+" : "";
  return `${sign}${ev.toFixed(1)} EV`;
}

function formatFlash(value: number): string {
  const fired = (value & 0x01) === 0x01;
  return fired ? "Fired" : "Did not fire";
}

function parseExifDate(raw: string): { display: string; timestamp?: number } {
  const match = raw.match(/^(\d{4}):(\d{2}):(\d{2})\s+(\d{2}):(\d{2}):(\d{2})/);
  if (!match) return { display: raw };
  const [, y, m, d, hh, mm, ss] = match;
  const dt = new Date(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), Number(ss));
  if (Number.isNaN(dt.getTime())) return { display: raw };
  const display = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(dt);
  return { display, timestamp: dt.getTime() };
}

function parseGpsCoordinate(
  view: DataView,
  le: boolean,
  entry?: { type: number; count: number; valueOffset: number },
  ref?: string
): number | null {
  if (!entry || entry.type !== 5 || entry.count < 3) return null;
  const deg = readRational(view, entry.valueOffset, le, false);
  const min = readRational(view, entry.valueOffset + 8, le, false);
  const sec = readRational(view, entry.valueOffset + 16, le, false);
  if (deg === null || min === null || sec === null) return null;
  let decimal = deg + min / 60 + sec / 3600;
  if (ref === "S" || ref === "W") decimal = -decimal;
  return Number.isFinite(decimal) ? decimal : null;
}

function locateTiffOffset(buffer: ArrayBuffer): number | null {
  const view = new DataView(buffer);
  const len = view.byteLength;
  if (len < 12) return null;

  // JPEG: SOI 0xFFD8
  if (view.getUint16(0, false) === 0xffd8) {
    let offset = 2;
    while (offset + 4 <= len) {
      if (view.getUint8(offset) !== 0xff) break;
      const marker = view.getUint8(offset + 1);
      // Start of Scan / End of Image — stop scanning headers
      if (marker === 0xda || marker === 0xd9) break;
      const segLen = view.getUint16(offset + 2, false);
      if (segLen < 2) break;

      if (marker === 0xe1 && offset + 10 <= len) {
        const header = readAscii(view, offset + 4, 6);
        if (header === "Exif") {
          return offset + 10;
        }
      }
      offset += 2 + segLen;
    }
    return null;
  }

  // WebP: RIFF....WEBP -> EXIF chunk
  const riff = readAscii(view, 0, 4);
  const webp = readAscii(view, 8, 4);
  if (riff === "RIFF" && webp === "WEBP") {
    let offset = 12;
    while (offset + 8 <= len) {
      const chunkId = readAscii(view, offset, 4);
      const chunkSize = view.getUint32(offset + 4, true);
      if (chunkId === "EXIF") {
        const payloadStart = offset + 8;
        if (payloadStart + 6 <= len && readAscii(view, payloadStart, 6) === "Exif") {
          return payloadStart + 6;
        }
        return payloadStart;
      }
      offset += 8 + chunkSize + (chunkSize % 2);
    }
    return null;
  }

  // PNG: 8-byte signature -> eXIf chunk
  if (
    view.getUint32(0, false) === 0x89504e47 &&
    view.getUint32(4, false) === 0x0d0a1a0a
  ) {
    let offset = 8;
    while (offset + 8 <= len) {
      const chunkLen = view.getUint32(offset, false);
      const chunkType = readAscii(view, offset + 4, 4);
      if (chunkType === "eXIf") {
        return offset + 8;
      }
      if (chunkType === "IEND") break;
      offset += 12 + chunkLen;
    }
    return null;
  }

  return null;
}

export function parseExifFromBuffer(buffer: ArrayBuffer): ExifParseResult {
  const empty: ExifParseResult = {
    hasExif: false,
    data: { rawTagsCount: 0 },
  };

  const tiffStart = locateTiffOffset(buffer);
  if (tiffStart === null || tiffStart + 8 > buffer.byteLength) return empty;

  const view = new DataView(buffer);
  const endian = view.getUint16(tiffStart, false);
  const le = endian === 0x4949;
  if (!le && endian !== 0x4d4d) return empty;

  if (view.getUint16(tiffStart + 2, le) !== 42) return empty;
  const ifd0Offset = view.getUint32(tiffStart + 4, le);
  const ifd0 = readIfdEntries(view, tiffStart, ifd0Offset, le);

  const exifPtr = getEntryUint(view, le, ifd0.get(0x8769));
  const exifIfd = exifPtr
    ? readIfdEntries(view, tiffStart, exifPtr, le)
    : new Map();

  const gpsPtr = getEntryUint(view, le, ifd0.get(0x8825));
  const gpsIfd = gpsPtr
    ? readIfdEntries(view, tiffStart, gpsPtr, le)
    : new Map();

  const meta: ExifMetadata = {
    rawTagsCount: ifd0.size + exifIfd.size + gpsIfd.size,
  };

  meta.make = getEntryString(view, ifd0.get(0x010f));
  meta.model = getEntryString(view, ifd0.get(0x0110));
  meta.software = getEntryString(view, ifd0.get(0x0131));

  const orientVal = getEntryUint(view, le, ifd0.get(0x0112));
  if (orientVal !== undefined) {
    meta.orientation = ORIENTATION_MAP[orientVal] ?? `Code ${orientVal}`;
  }

  const rawDate =
    getEntryString(view, exifIfd.get(0x9003)) ??
    getEntryString(view, exifIfd.get(0x9004)) ??
    getEntryString(view, ifd0.get(0x0132));
  if (rawDate) {
    const parsedDate = parseExifDate(rawDate);
    meta.dateTimeOriginal = parsedDate.display;
    meta.captureTimestamp = parsedDate.timestamp;
  }

  const expTimeVal = getEntryRational(view, le, exifIfd.get(0x829a));
  if (expTimeVal !== undefined) {
    meta.exposureTime = formatShutterSpeed(expTimeVal);
  }

  const fNumVal = getEntryRational(view, le, exifIfd.get(0x829d));
  if (fNumVal !== undefined && Number.isFinite(fNumVal) && fNumVal > 0) {
    meta.apertureValue = Number(fNumVal.toFixed(1));
    meta.aperture = formatAperture(fNumVal);
  }

  const isoVal =
    getEntryUint(view, le, exifIfd.get(0x8827)) ??
    getEntryUint(view, le, exifIfd.get(0x8832));
  if (isoVal !== undefined && isoVal > 0) {
    meta.isoValue = isoVal;
    meta.iso = `ISO ${isoVal}`;
  }

  const focalVal = getEntryRational(view, le, exifIfd.get(0x920a));
  if (focalVal !== undefined && focalVal > 0) {
    meta.focalLength = `${Number(focalVal.toFixed(1))} mm`;
  }

  const focal35Val = getEntryUint(view, le, exifIfd.get(0xa405));
  if (focal35Val !== undefined && focal35Val > 0) {
    meta.focalLength35mm = `${focal35Val} mm`;
  }

  const expBiasVal = getEntryRational(view, le, exifIfd.get(0x9204));
  if (expBiasVal !== undefined) {
    meta.exposureBias = formatExposureBias(expBiasVal);
  }

  const progVal = getEntryUint(view, le, exifIfd.get(0x8822));
  if (progVal !== undefined && EXPOSURE_PROGRAM_MAP[progVal]) {
    meta.exposureProgram = EXPOSURE_PROGRAM_MAP[progVal];
  }

  const meterVal = getEntryUint(view, le, exifIfd.get(0x9207));
  if (meterVal !== undefined && METERING_MODE_MAP[meterVal]) {
    meta.meteringMode = METERING_MODE_MAP[meterVal];
  }

  const wbVal = getEntryUint(view, le, exifIfd.get(0xa403));
  if (wbVal !== undefined && WHITE_BALANCE_MAP[wbVal]) {
    meta.whiteBalance = WHITE_BALANCE_MAP[wbVal];
  }

  const flashVal = getEntryUint(view, le, exifIfd.get(0x9209));
  if (flashVal !== undefined) {
    meta.flash = formatFlash(flashVal);
  }

  const csVal = getEntryUint(view, le, exifIfd.get(0xa001));
  if (csVal !== undefined && COLOR_SPACE_MAP[csVal]) {
    meta.colorSpace = COLOR_SPACE_MAP[csVal];
  }

  meta.lensMake = getEntryString(view, exifIfd.get(0xa433));
  meta.lensModel = getEntryString(view, exifIfd.get(0xa434));

  const latRef = getEntryString(view, gpsIfd.get(0x0001));
  const lonRef = getEntryString(view, gpsIfd.get(0x0003));
  const lat = parseGpsCoordinate(view, le, gpsIfd.get(0x0002), latRef);
  const lon = parseGpsCoordinate(view, le, gpsIfd.get(0x0004), lonRef);
  if (lat !== null && lon !== null) {
    const latLabel = `${Math.abs(lat).toFixed(5)}° ${lat >= 0 ? "N" : "S"}`;
    const lonLabel = `${Math.abs(lon).toFixed(5)}° ${lon >= 0 ? "E" : "W"}`;
    meta.gpsLabel = `${latLabel}, ${lonLabel}`;
  }

  const hasCameraSettings = Boolean(
    meta.make ||
      meta.model ||
      meta.lensModel ||
      meta.exposureTime ||
      meta.aperture ||
      meta.iso ||
      meta.focalLength ||
      meta.dateTimeOriginal ||
      meta.gpsLabel
  );

  return {
    hasExif: hasCameraSettings,
    data: meta,
  };
}

export async function readExifFromBlob(blob: Blob): Promise<ExifParseResult> {
  // Only scan up to the first 512 KB for EXIF headers to keep inspection instant
  const slice = blob.size > 512 * 1024 ? blob.slice(0, 512 * 1024) : blob;
  const buffer = await slice.arrayBuffer();
  return parseExifFromBuffer(buffer);
}

export function normalizeCameraMake(raw?: string): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.trim().replace(/\s+/g, " ");
  if (!cleaned) return undefined;
  const lower = cleaned.toLowerCase();
  if (lower.includes("canon")) return "Canon";
  if (lower.includes("nikon")) return "Nikon";
  if (lower.includes("sony")) return "Sony";
  if (lower.includes("fujifilm") || lower.includes("fuji")) return "Fujifilm";
  if (lower.includes("apple")) return "Apple";
  if (lower.includes("panasonic") || lower.includes("lumix")) return "Panasonic";
  if (lower.includes("olympus")) return "Olympus";
  if (lower.includes("om digital") || lower.includes("om system")) return "OM System";
  if (lower.includes("leica")) return "Leica";
  if (lower.includes("pentax") || lower.includes("ricoh")) return "Ricoh / Pentax";
  if (lower.includes("samsung")) return "Samsung";
  if (lower.includes("google")) return "Google";
  if (lower.includes("hasselblad")) return "Hasselblad";
  if (lower.includes("sigma")) return "Sigma";
  if (lower.includes("dji")) return "DJI";
  if (lower.includes("gopro")) return "GoPro";
  return cleaned;
}

export async function readExifSummaryFromBlob(blob: Blob): Promise<ExifFilterSummary> {
  try {
    const result = await readExifFromBlob(blob);
    const make = normalizeCameraMake(result.data.make);
    const aperture = result.data.apertureValue;
    const iso = result.data.isoValue;
    const shutterSpeed = result.data.exposureTime;
    const captureTimestamp = result.data.captureTimestamp;
    return {
      ...(make ? { make } : {}),
      ...(aperture !== undefined ? { aperture } : {}),
      ...(iso !== undefined ? { iso } : {}),
      ...(shutterSpeed ? { shutterSpeed } : {}),
      ...(captureTimestamp !== undefined ? { captureTimestamp } : {}),
      scanned: true,
    };
  } catch {
    return { scanned: true };
  }
}

export function formatAspectRatio(width: number, height: number): string {
  if (!width || !height) return "—";
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const divisor = gcd(Math.round(width), Math.round(height));
  const rw = Math.round(width) / divisor;
  const rh = Math.round(height) / divisor;
  if (rw <= 25 && rh <= 25) return `${rw}:${rh}`;
  return `${(width / height).toFixed(2)}:1`;
}

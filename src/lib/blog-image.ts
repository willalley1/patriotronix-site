/**
 * Image inspection, EXIF stripping and thumbnail generation for blog uploads.
 * JPEG APP1/APP13 segments are dropped. PNG eXIf/tEXt/iTXt/zTXt chunks are
 * dropped. WebP EXIF/XMP chunks are dropped. GIF has no EXIF payload we keep.
 */

export type ImageKind = "jpeg" | "png" | "gif" | "webp";

export function sniffImage(bytes: Uint8Array): ImageKind | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "jpeg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "png";
  }
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    return "gif";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "webp";
  }
  return null;
}

export function mimeForImage(kind: ImageKind): { mime: string; ext: string } {
  if (kind === "jpeg") {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  if (kind === "png") {
    return { mime: "image/png", ext: "png" };
  }
  if (kind === "gif") {
    return { mime: "image/gif", ext: "gif" };
  }
  return { mime: "image/webp", ext: "webp" };
}

function readU16(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] ?? 0) << 8) | (bytes[offset + 1] ?? 0);
}

function readU32(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] ?? 0) << 24) |
    ((bytes[offset + 1] ?? 0) << 16) |
    ((bytes[offset + 2] ?? 0) << 8) |
    (bytes[offset + 3] ?? 0)
  ) >>> 0;
}

export function jpegSize(bytes: Uint8Array): { width: number; height: number } | null {
  let offset = 2;
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      return null;
    }
    const marker = bytes[offset + 1] ?? 0;
    if (marker === 0xd8 || marker === 0xd9) {
      offset += 2;
      continue;
    }
    const size = readU16(bytes, offset + 2);
    if (size < 2) {
      return null;
    }
    if (marker >= 0xc0 && marker <= 0xc3) {
      return { height: readU16(bytes, offset + 5), width: readU16(bytes, offset + 7) };
    }
    offset += 2 + size;
  }
  return null;
}

export function pngSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 24) {
    return null;
  }
  return { width: readU32(bytes, 16), height: readU32(bytes, 20) };
}

export function gifSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 10) {
    return null;
  }
  return {
    width: (bytes[6] ?? 0) | ((bytes[7] ?? 0) << 8),
    height: (bytes[8] ?? 0) | ((bytes[9] ?? 0) << 8),
  };
}

export function stripJpegExif(bytes: Uint8Array): Uint8Array {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return bytes;
  }
  const out: number[] = [0xff, 0xd8];
  let offset = 2;
  while (offset + 3 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      out.push(...bytes.slice(offset));
      break;
    }
    const marker = bytes[offset + 1] ?? 0;
    if (marker === 0xda) {
      out.push(...bytes.slice(offset));
      break;
    }
    if (marker === 0xd9) {
      out.push(0xff, 0xd9);
      break;
    }
    const size = readU16(bytes, offset + 2);
    if (size < 2 || offset + 2 + size > bytes.length) {
      out.push(...bytes.slice(offset));
      break;
    }
    const drop = marker === 0xe1 || marker === 0xed || marker === 0xfe;
    if (!drop) {
      out.push(...bytes.slice(offset, offset + 2 + size));
    }
    offset += 2 + size;
  }
  return Uint8Array.from(out);
}

function pngChunkType(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(
    bytes[offset + 4] ?? 0,
    bytes[offset + 5] ?? 0,
    bytes[offset + 6] ?? 0,
    bytes[offset + 7] ?? 0,
  );
}

export function stripPngExif(bytes: Uint8Array): Uint8Array {
  if (bytes.length < 8) {
    return bytes;
  }
  const drop = new Set(["eXIf", "tEXt", "zTXt", "iTXt", "tIME"]);
  const parts: Uint8Array[] = [bytes.slice(0, 8)];
  let offset = 8;
  while (offset + 12 <= bytes.length) {
    const length = readU32(bytes, offset);
    const end = offset + 12 + length;
    if (end > bytes.length) {
      parts.push(bytes.slice(offset));
      break;
    }
    const type = pngChunkType(bytes, offset);
    if (!drop.has(type)) {
      parts.push(bytes.slice(offset, end));
    }
    offset = end;
    if (type === "IEND") {
      break;
    }
  }
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let cursor = 0;
  for (const part of parts) {
    out.set(part, cursor);
    cursor += part.length;
  }
  return out;
}

export function stripWebpExif(bytes: Uint8Array): Uint8Array {
  if (bytes.length < 12) {
    return bytes;
  }
  const parts: Uint8Array[] = [bytes.slice(0, 12)];
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const type = String.fromCharCode(
      bytes[offset] ?? 0,
      bytes[offset + 1] ?? 0,
      bytes[offset + 2] ?? 0,
      bytes[offset + 3] ?? 0,
    );
    const size =
      (bytes[offset + 4] ?? 0) |
      ((bytes[offset + 5] ?? 0) << 8) |
      ((bytes[offset + 6] ?? 0) << 16) |
      ((bytes[offset + 7] ?? 0) << 24);
    const padded = size + (size % 2);
    const end = offset + 8 + padded;
    if (end > bytes.length) {
      parts.push(bytes.slice(offset));
      break;
    }
    if (type !== "EXIF" && type !== "XMP ") {
      parts.push(bytes.slice(offset, end));
    }
    offset = end;
  }
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let cursor = 0;
  for (const part of parts) {
    out.set(part, cursor);
    cursor += part.length;
  }
  // RIFF size is file size minus 8.
  const riffSize = out.length - 8;
  out[4] = riffSize & 0xff;
  out[5] = (riffSize >> 8) & 0xff;
  out[6] = (riffSize >> 16) & 0xff;
  out[7] = (riffSize >> 24) & 0xff;
  return out;
}

export function stripImageExif(bytes: Uint8Array, kind: ImageKind): Uint8Array {
  if (kind === "jpeg") {
    return stripJpegExif(bytes);
  }
  if (kind === "png") {
    return stripPngExif(bytes);
  }
  if (kind === "webp") {
    return stripWebpExif(bytes);
  }
  return bytes;
}

export function imageDimensions(
  bytes: Uint8Array,
  kind: ImageKind,
): { width: number | null; height: number | null } {
  const size = kind === "jpeg" ? jpegSize(bytes) : kind === "png" ? pngSize(bytes) : kind === "gif" ? gifSize(bytes) : null;
  return { width: size?.width ?? null, height: size?.height ?? null };
}

function asBlobPart(data: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(data.byteLength);
  copy.set(data);
  return copy.buffer;
}

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([asBlobPart(data)]).stream().pipeThrough(new DecompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function deflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([asBlobPart(data)]).stream().pipeThrough(new CompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) {
    return a;
  }
  if (pb <= pc) {
    return b;
  }
  return c;
}

type PngRaster = { width: number; height: number; rgba: Uint8Array };

async function decodePng(bytes: Uint8Array): Promise<PngRaster | null> {
  if (!pngSize(bytes)) {
    return null;
  }
  const width = readU32(bytes, 16);
  const height = readU32(bytes, 20);
  const bitDepth = bytes[24] ?? 0;
  const colorType = bytes[25] ?? 0;
  const interlace = bytes[28] ?? 0;
  if (bitDepth !== 8 || interlace !== 0 || width <= 0 || height <= 0 || width > 8000 || height > 8000) {
    return null;
  }
  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 0 ? 1 : 0;
  if (!channels) {
    return null;
  }
  const idat: Uint8Array[] = [];
  let offset = 8;
  while (offset + 12 <= bytes.length) {
    const length = readU32(bytes, offset);
    const type = pngChunkType(bytes, offset);
    const start = offset + 8;
    const end = start + length;
    if (end + 4 > bytes.length) {
      return null;
    }
    if (type === "IDAT") {
      idat.push(bytes.slice(start, end));
    }
    offset = end + 4;
    if (type === "IEND") {
      break;
    }
  }
  const joined = new Uint8Array(idat.reduce((sum, part) => sum + part.length, 0));
  let cursor = 0;
  for (const part of idat) {
    joined.set(part, cursor);
    cursor += part.length;
  }
  let inflated: Uint8Array;
  try {
    inflated = await inflate(joined);
  } catch {
    return null;
  }
  const stride = width * channels;
  const expected = (stride + 1) * height;
  if (inflated.length < expected) {
    return null;
  }
  const recon = new Uint8Array(stride * height);
  for (let y = 0; y < height; y += 1) {
    const filter = inflated[y * (stride + 1)] ?? 0;
    const src = y * (stride + 1) + 1;
    const dst = y * stride;
    for (let x = 0; x < stride; x += 1) {
      const raw = inflated[src + x] ?? 0;
      const left = x >= channels ? (recon[dst + x - channels] ?? 0) : 0;
      const up = y > 0 ? (recon[dst - stride + x] ?? 0) : 0;
      const upLeft = y > 0 && x >= channels ? (recon[dst - stride + x - channels] ?? 0) : 0;
      let value = raw;
      if (filter === 1) {
        value = (raw + left) & 0xff;
      } else if (filter === 2) {
        value = (raw + up) & 0xff;
      } else if (filter === 3) {
        value = (raw + Math.floor((left + up) / 2)) & 0xff;
      } else if (filter === 4) {
        value = (raw + paeth(left, up, upLeft)) & 0xff;
      } else if (filter !== 0) {
        return null;
      }
      recon[dst + x] = value;
    }
  }
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0, p = 0; i < width * height; i += 1) {
    if (channels === 4) {
      rgba[p] = recon[i * 4] ?? 0;
      rgba[p + 1] = recon[i * 4 + 1] ?? 0;
      rgba[p + 2] = recon[i * 4 + 2] ?? 0;
      rgba[p + 3] = recon[i * 4 + 3] ?? 0;
    } else if (channels === 3) {
      rgba[p] = recon[i * 3] ?? 0;
      rgba[p + 1] = recon[i * 3 + 1] ?? 0;
      rgba[p + 2] = recon[i * 3 + 2] ?? 0;
      rgba[p + 3] = 255;
    } else {
      const gray = recon[i] ?? 0;
      rgba[p] = gray;
      rgba[p + 1] = gray;
      rgba[p + 2] = gray;
      rgba[p + 3] = 255;
    }
    p += 4;
  }
  return { width, height, rgba };
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i = 0; i < 8; i += 1) {
      const mask = -(crc & 1);
      crc = (crc >>> 1) ^ (0xedb88320 & mask);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  out[0] = (data.length >>> 24) & 0xff;
  out[1] = (data.length >>> 16) & 0xff;
  out[2] = (data.length >>> 8) & 0xff;
  out[3] = data.length & 0xff;
  out[4] = type.charCodeAt(0);
  out[5] = type.charCodeAt(1);
  out[6] = type.charCodeAt(2);
  out[7] = type.charCodeAt(3);
  out.set(data, 8);
  const crc = crc32(out.slice(4, 8 + data.length));
  out[8 + data.length] = (crc >>> 24) & 0xff;
  out[9 + data.length] = (crc >>> 16) & 0xff;
  out[10 + data.length] = (crc >>> 8) & 0xff;
  out[11 + data.length] = crc & 0xff;
  return out;
}

async function encodePng(raster: PngRaster): Promise<Uint8Array> {
  const stride = raster.width * 4;
  const raw = new Uint8Array((stride + 1) * raster.height);
  for (let y = 0; y < raster.height; y += 1) {
    raw[y * (stride + 1)] = 0;
    raw.set(raster.rgba.slice(y * stride, y * stride + stride), y * (stride + 1) + 1);
  }
  const compressed = await deflate(raw);
  const ihdr = new Uint8Array(13);
  ihdr[0] = (raster.width >>> 24) & 0xff;
  ihdr[1] = (raster.width >>> 16) & 0xff;
  ihdr[2] = (raster.width >>> 8) & 0xff;
  ihdr[3] = raster.width & 0xff;
  ihdr[4] = (raster.height >>> 24) & 0xff;
  ihdr[5] = (raster.height >>> 16) & 0xff;
  ihdr[6] = (raster.height >>> 8) & 0xff;
  ihdr[7] = raster.height & 0xff;
  ihdr[8] = 8;
  ihdr[9] = 6;
  const signature = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const parts = [signature, pngChunk("IHDR", ihdr), pngChunk("IDAT", compressed), pngChunk("IEND", new Uint8Array())];
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let cursor = 0;
  for (const part of parts) {
    out.set(part, cursor);
    cursor += part.length;
  }
  return out;
}

function resizeRgba(src: PngRaster, maxWidth: number): PngRaster {
  if (src.width <= maxWidth) {
    return src;
  }
  const width = maxWidth;
  const height = Math.max(1, Math.round((src.height * maxWidth) / src.width));
  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    const srcY = Math.min(src.height - 1, Math.floor((y * src.height) / height));
    for (let x = 0; x < width; x += 1) {
      const srcX = Math.min(src.width - 1, Math.floor((x * src.width) / width));
      const si = (srcY * src.width + srcX) * 4;
      const di = (y * width + x) * 4;
      rgba[di] = src.rgba[si] ?? 0;
      rgba[di + 1] = src.rgba[si + 1] ?? 0;
      rgba[di + 2] = src.rgba[si + 2] ?? 0;
      rgba[di + 3] = src.rgba[si + 3] ?? 0;
    }
  }
  return { width, height, rgba };
}

export const RESPONSIVE_WIDTHS = [400, 800, 1600] as const;

export async function pngVariants(
  bytes: Uint8Array,
): Promise<{ name: string; bytes: Uint8Array; mime: string }[]> {
  const raster = await decodePng(bytes);
  if (!raster) {
    return [];
  }
  const out: { name: string; bytes: Uint8Array; mime: string }[] = [];
  for (const width of RESPONSIVE_WIDTHS) {
    const resized = resizeRgba(raster, width);
    out.push({ name: `w${width}.png`, bytes: await encodePng(resized), mime: "image/png" });
  }
  const thumb = resizeRgba(raster, 400);
  out.push({ name: "thumb.png", bytes: await encodePng(thumb), mime: "image/png" });
  return out;
}

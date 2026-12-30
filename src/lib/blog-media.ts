import {
  imageDimensions,
  mimeForImage,
  pngVariants,
  sniffImage,
  stripImageExif,
  type ImageKind,
} from "./blog-image";
import { getMedia, insertMedia, type BlogMediaRecord } from "./blog-store";
import { getEnv } from "./store/env";

export const IMAGE_MAX_BYTES = 8 * 1024 * 1024;
export const AUDIO_MAX_BYTES = 15 * 1024 * 1024;
export const VIDEO_MAX_BYTES = 40 * 1024 * 1024;

export type MediaKind = "image" | "video" | "audio";

export type UploadedMedia = {
  id: string;
  kind: MediaKind;
  url: string;
  preview_url: string;
  markdown: string;
  mime: string;
  bytes: number;
  width: number | null;
  height: number | null;
};

function sniffVideo(bytes: Uint8Array): { mime: string; ext: string } | null {
  if (
    bytes.length >= 12 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    return { mime: "video/mp4", ext: "mp4" };
  }
  if (bytes.length >= 4 && bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    return { mime: "video/webm", ext: "webm" };
  }
  return null;
}

function sniffAudio(bytes: Uint8Array): { mime: string; ext: string } | null {
  if (bytes.length >= 3 && bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
    return { mime: "audio/mpeg", ext: "mp3" };
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && ((bytes[1] ?? 0) & 0xe0) === 0xe0) {
    return { mime: "audio/mpeg", ext: "mp3" };
  }
  return null;
}

function maxFor(kind: MediaKind): number {
  if (kind === "image") {
    return IMAGE_MAX_BYTES;
  }
  if (kind === "audio") {
    return AUDIO_MAX_BYTES;
  }
  return VIDEO_MAX_BYTES;
}

export function mediaObjectKey(id: string, file: string): string {
  return `blog/${id}/${file}`;
}

export function publicMediaUrl(id: string, file: string): string {
  return `/media/blog/${id}/${file}`;
}

export function previewMediaUrl(id: string, file: string): string {
  return `/admin/blog/media/${id}/${file}`;
}

async function putObject(key: string, bytes: Uint8Array, mime: string): Promise<void> {
  const env = await getEnv();
  await env.MEDIA.put(key, bytes, { httpMetadata: { contentType: mime } });
}

export async function storeBlogUpload(input: {
  bytes: Uint8Array;
  actor: string;
  alt?: string;
  caption?: string;
  postSlug?: string | null;
}): Promise<UploadedMedia> {
  const imageKind = sniffImage(input.bytes);
  const video = imageKind ? null : sniffVideo(input.bytes);
  const audio = imageKind || video ? null : sniffAudio(input.bytes);
  if (!imageKind && !video && !audio) {
    throw new BlogMediaError("Upload a JPG, PNG, WebP, GIF, MP4, WebM or MP3 file.");
  }
  const kind: MediaKind = imageKind ? "image" : video ? "video" : "audio";
  if (input.bytes.byteLength > maxFor(kind)) {
    throw new BlogMediaError(
      kind === "image"
        ? "Images must be 8 MB or smaller."
        : kind === "audio"
          ? "Audio must be 15 MB or smaller."
          : "Video must be 40 MB or smaller.",
    );
  }

  let payload = input.bytes;
  let mime = "application/octet-stream";
  let ext = "bin";
  let width: number | null = null;
  let height: number | null = null;
  if (imageKind) {
    payload = stripImageExif(input.bytes, imageKind);
    const info = mimeForImage(imageKind);
    mime = info.mime;
    ext = info.ext;
    const size = imageDimensions(payload, imageKind);
    width = size.width;
    height = size.height;
  } else if (video) {
    mime = video.mime;
    ext = video.ext;
  } else if (audio) {
    mime = audio.mime;
    ext = audio.ext;
  }

  const id = crypto.randomUUID();
  const originalName = `orig.${ext}`;
  await putObject(mediaObjectKey(id, originalName), payload, mime);

  const variants: string[] = [originalName];
  if (imageKind === "png") {
    const generated = await pngVariants(payload);
    for (const variant of generated) {
      await putObject(mediaObjectKey(id, variant.name), variant.bytes, variant.mime);
      variants.push(variant.name);
    }
  } else if (imageKind) {
    for (const widthName of ["w400", "w800", "w1600", "thumb"] as const) {
      const name = `${widthName}.${ext}`;
      await putObject(mediaObjectKey(id, name), payload, mime);
      variants.push(name);
    }
  }

  const record: BlogMediaRecord = {
    id,
    kind,
    mime,
    ext,
    bytes: payload.byteLength,
    width,
    height,
    alt: (input.alt ?? "").slice(0, 300),
    caption: (input.caption ?? "").slice(0, 300),
    visibility: "draft",
    post_slug: input.postSlug ?? null,
    uploaded_by: input.actor,
    created_at: Date.now(),
    variants_json: JSON.stringify(variants),
  };
  await insertMedia(record);

  const url = publicMediaUrl(id, originalName);
  const markdown =
    kind === "image"
      ? `![${record.alt || "Image"}](${url}${record.caption ? ` "${record.caption}"` : ""})`
      : kind === "video"
        ? `::video ${url}${record.caption ? ` "${record.caption}"` : ""}`
        : `::audio ${url}${record.caption ? ` "${record.caption}"` : ""}`;

  return {
    id,
    kind,
    url,
    preview_url: previewMediaUrl(id, originalName),
    markdown,
    mime,
    bytes: payload.byteLength,
    width,
    height,
  };
}

export async function readBlogMediaObject(
  id: string,
  file: string,
): Promise<{ record: BlogMediaRecord; body: ReadableStream | ArrayBuffer | null; mime: string } | null> {
  if (!/^[a-zA-Z0-9_-]+$/.test(id) || !/^[a-zA-Z0-9._-]+$/.test(file) || file.includes("..")) {
    return null;
  }
  const record = await getMedia(id);
  if (!record) {
    return null;
  }
  const env = await getEnv();
  let object = await env.MEDIA.get(mediaObjectKey(id, file));
  if (!object) {
    object = await env.MEDIA.get(mediaObjectKey(id, `orig.${record.ext}`));
  }
  if (!object) {
    return null;
  }
  return {
    record,
    body: object.body,
    mime: object.httpMetadata?.contentType || record.mime,
  };
}

export class BlogMediaError extends Error {}

export function imageKindFromBytes(bytes: Uint8Array): ImageKind | null {
  return sniffImage(bytes);
}

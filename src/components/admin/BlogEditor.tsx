"use client";

import { useMemo, useRef, useState } from "react";

import { renderMarkdown, slugFromTitle } from "@/lib/blog-markdown";

import styles from "./admin.module.css";
import blogStyles from "./blog-editor.module.css";

export type BlogEditorValue = {
  title: string;
  slug: string;
  description: string;
  date: string;
  author: string;
  tags: string;
  cover: string;
  body: string;
  status: "draft" | "published";
};

type UploadResult = {
  url: string;
  preview_url: string;
  markdown: string;
  error?: string;
};

export default function BlogEditor({ initial }: { initial: BlogEditorValue }) {
  const [value, setValue] = useState(initial);
  const [slugLocked, setSlugLocked] = useState(initial.slug.length > 0);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const preview = useMemo(
    () => renderMarkdown(value.body).replaceAll("/media/blog/", "/admin/blog/media/"),
    [value.body],
  );

  function update<K extends keyof BlogEditorValue>(key: K, next: BlogEditorValue[K]) {
    setValue((current) => ({ ...current, [key]: next }));
  }

  function insertAtCursor(snippet: string) {
    const field = bodyRef.current;
    if (!field) {
      update("body", `${value.body}\n\n${snippet}\n`);
      return;
    }
    const start = field.selectionStart;
    const end = field.selectionEnd;
    const next = `${value.body.slice(0, start)}${snippet}${value.body.slice(end)}`;
    update("body", next);
    requestAnimationFrame(() => {
      field.focus();
      const cursor = start + snippet.length;
      field.setSelectionRange(cursor, cursor);
    });
  }

  async function uploadFile(file: File, asCover: boolean) {
    setUploading(true);
    setError("");
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("alt", file.name.replace(/\.[^.]+$/, ""));
      form.set("post_slug", value.slug);
      const response = await fetch("/admin/blog/upload", { method: "POST", body: form });
      const payload = (await response.json()) as UploadResult;
      if (!response.ok) {
        throw new Error(payload.error || "Upload failed.");
      }
      if (asCover) {
        update("cover", payload.url);
      } else {
        insertAtCursor(`\n\n${payload.markdown}\n\n`);
      }
      setStatusMessage(`Uploaded ${file.name}.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function onDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    const file = event.dataTransfer.files[0];
    if (file) {
      await uploadFile(file, false);
    }
  }

  return (
    <div className={blogStyles.editor}>
      <div className={blogStyles.fields}>
        <label className={styles.label}>
          Title
          <input
            className={styles.input}
            name="title"
            value={value.title}
            onChange={(event) => {
              const title = event.target.value;
              setValue((current) => ({
                ...current,
                title,
                slug: slugLocked ? current.slug : slugFromTitle(title),
              }));
            }}
            required
          />
        </label>
        <label className={styles.label}>
          Slug
          <input
            className={styles.input}
            name="slug"
            value={value.slug}
            onChange={(event) => {
              setSlugLocked(true);
              update("slug", event.target.value);
            }}
            required
          />
        </label>
        <label className={styles.label}>
          Description
          <input
            className={styles.input}
            name="description"
            value={value.description}
            onChange={(event) => update("description", event.target.value)}
            required
          />
        </label>
        <div className={blogStyles.row}>
          <label className={styles.label}>
            Date
            <input
              className={styles.input}
              type="date"
              name="date"
              value={value.date}
              onChange={(event) => update("date", event.target.value)}
              required
            />
          </label>
          <label className={styles.label}>
            Author
            <input
              className={styles.input}
              name="author"
              value={value.author}
              onChange={(event) => update("author", event.target.value)}
            />
          </label>
        </div>
        <label className={styles.label}>
          Tags
          <input
            className={styles.input}
            name="tags"
            value={value.tags}
            onChange={(event) => update("tags", event.target.value)}
            placeholder="comma, separated"
          />
        </label>
        <label className={styles.label}>
          Cover image URL
          <input
            className={styles.input}
            name="cover"
            value={value.cover}
            onChange={(event) => update("cover", event.target.value)}
          />
        </label>
        <label className={styles.label}>
          Cover upload
          <input
            className={styles.input}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                void uploadFile(file, true);
              }
            }}
          />
        </label>
      </div>

      <div
        className={blogStyles.drop}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => void onDrop(event)}
      >
        <p>
          Drop an image (JPG/PNG/WebP/GIF), video (MP4/WebM) or audio (MP3) here, or{" "}
          <label className={blogStyles.filePick}>
            choose a file
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,audio/mpeg"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) {
                  void uploadFile(file, false);
                }
              }}
            />
          </label>
          . Limits: images 8 MB, audio 15 MB, video 40 MB.
        </p>
        <p className={blogStyles.hint}>
          Embed YouTube or Vimeo with <code>::embed https://www.youtube.com/watch?v=…</code>
        </p>
      </div>

      <div className={blogStyles.split}>
        <label className={styles.label}>
          Markdown
          <textarea
            ref={bodyRef}
            className={blogStyles.markdown}
            name="body"
            value={value.body}
            onChange={(event) => update("body", event.target.value)}
            rows={22}
          />
        </label>
        <div>
          <p className={styles.label}>Live preview</p>
          <div
            className={blogStyles.preview}
            dangerouslySetInnerHTML={{ __html: preview }}
          />
        </div>
      </div>

      {error ? (
        <p role="alert" className={styles.errorBox}>
          {error}
        </p>
      ) : null}
      {statusMessage ? (
        <p role="status" className={styles.okBox}>
          {statusMessage}
        </p>
      ) : null}
      {uploading ? <p role="status">Uploading…</p> : null}

      <div className={blogStyles.actions}>
        <button className="btn" type="submit" name="intent" value="save">
          Save draft
        </button>
        <button className="btn btnPrimary" type="submit" name="intent" value="publish">
          Publish
        </button>
        {value.status === "published" ? (
          <button className="btn" type="submit" name="intent" value="unpublish">
            Unpublish
          </button>
        ) : null}
      </div>
    </div>
  );
}

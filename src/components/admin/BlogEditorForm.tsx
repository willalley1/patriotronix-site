"use client";

import { useActionState } from "react";

import {
  publishBlogPost,
  saveBlogPost,
  unpublishBlogPost,
  type BlogActionState,
} from "@/app/admin/blog/actions";

import BlogEditor, { type BlogEditorValue } from "./BlogEditor";
import styles from "./admin.module.css";

export default function BlogEditorForm({ initial }: { initial: BlogEditorValue }) {
  const [state, formAction, pending] = useActionState<BlogActionState, FormData>(
    async (_prev, formData) => {
      const intent = String(formData.get("intent") ?? "save");
      const saved = await saveBlogPost(formData);
      if (saved.error) {
        return saved;
      }
      if (intent === "publish") {
        return publishBlogPost(formData);
      }
      if (intent === "unpublish") {
        return unpublishBlogPost(formData);
      }
      return saved;
    },
    {},
  );

  return (
    <form action={formAction} aria-busy={pending}>
      {state.error ? (
        <p role="alert" className={styles.errorBox}>
          {state.error}
        </p>
      ) : null}
      {state.ok ? (
        <p role="status" className={styles.okBox}>
          {state.ok}
        </p>
      ) : null}
      <BlogEditor initial={initial} />
    </form>
  );
}

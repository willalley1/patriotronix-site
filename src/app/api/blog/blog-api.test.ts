import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTestD1 } from "@/lib/test-utils/fake-d1";

type StoredObject = { bytes: Uint8Array; mime: string };

const mocks = vi.hoisted(() => ({
  db: null as D1Database | null,
  identity: null as { email: string; via: "access" | "dev" } | null,
  token: "muse-test-token-value",
  musePublish: "off",
  objects: new Map<string, StoredObject>(),
}));

vi.mock("@/lib/store/admin-auth", () => ({
  AdminAuthError: class AdminAuthError extends Error {},
  getAdminIdentity: async () => mocks.identity,
  requireAdmin: async () => {
    if (!mocks.identity) {
      throw new Error("Cloudflare Access sign-in is required.");
    }
    return mocks.identity;
  },
}));

vi.mock("@/lib/store/db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/store/db")>();
  return {
    ...actual,
    getDb: async () => {
      if (!mocks.db) {
        throw new Error("Test database not initialised.");
      }
      return mocks.db;
    },
  };
});

vi.mock("@/lib/store/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/store/env")>();
  return {
    ...actual,
    getEnv: async () => ({
      DB: mocks.db,
      BLOG_API_TOKEN: mocks.token,
      BLOG_MUSE_PUBLISH: mocks.musePublish,
      MEDIA: {
        put: async (key: string, value: ArrayBuffer | Uint8Array, options?: { httpMetadata?: { contentType?: string } }) => {
          const bytes = value instanceof Uint8Array ? value : new Uint8Array(value);
          mocks.objects.set(key, {
            bytes,
            mime: options?.httpMetadata?.contentType ?? "application/octet-stream",
          });
        },
        get: async (key: string) => {
          const stored = mocks.objects.get(key);
          if (!stored) {
            return null;
          }
          return {
            body: stored.bytes,
            httpMetadata: { contentType: stored.mime },
          };
        },
      },
    }),
  };
});

import { GET as listOrCreateGet, POST as createPost } from "./posts/route";
import { PUT as updatePost } from "./posts/[slug]/route";
import { POST as publishPost } from "./posts/[slug]/publish/route";
import { POST as uploadMedia } from "./media/route";
import { GET as readPublicMedia } from "@/app/media/[...key]/route";
import { GET as readDraftMedia } from "@/app/admin/blog/media/[id]/[file]/route";
import { listPublishedPosts } from "@/lib/blog";

let closeDb: (() => void) | null = null;

beforeEach(() => {
  const test = createTestD1();
  mocks.db = test.db;
  closeDb = test.close;
  mocks.identity = null;
  mocks.token = "muse-test-token-value";
  mocks.musePublish = "off";
  mocks.objects = new Map();
});

afterEach(() => {
  closeDb?.();
  closeDb = null;
  mocks.db = null;
});

function museHeaders(): HeadersInit {
  return { authorization: `Bearer ${mocks.token}`, "content-type": "application/json" };
}

const draft = {
  title: "Bench note",
  slug: "bench-note",
  description: "A short draft from Muse.",
  date: "2026-12-29",
  author: "Will Alley",
  tags: ["shop"],
  body: "Draft body.",
};

describe("blog API auth", () => {
  it("rejects unauthenticated list, write, publish and upload", async () => {
    expect((await listOrCreateGet(new Request("https://patriotronix.com/api/blog/posts"))).status).toBe(401);
    expect(
      (
        await createPost(
          new Request("https://patriotronix.com/api/blog/posts", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(draft),
          }),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await publishPost(new Request("https://patriotronix.com/api/blog/posts/bench-note/publish", { method: "POST" }), {
          params: Promise.resolve({ slug: "bench-note" }),
        })
      ).status,
    ).toBe(401);
    expect(
      (await uploadMedia(new Request("https://patriotronix.com/api/blog/media", { method: "POST" }))).status,
    ).toBe(401);
  });

  it("rejects a wrong bearer token", async () => {
    const response = await listOrCreateGet(
      new Request("https://patriotronix.com/api/blog/posts", {
        headers: { authorization: "Bearer wrong-token" },
      }),
    );
    expect(response.status).toBe(401);
  });
});

describe("blog API drafts and publish", () => {
  it("lets Muse create a draft that stays off the public list", async () => {
    const created = await createPost(
      new Request("https://patriotronix.com/api/blog/posts", {
        method: "POST",
        headers: museHeaders(),
        body: JSON.stringify(draft),
      }),
    );
    expect(created.status).toBe(201);
    const listed = await listOrCreateGet(
      new Request("https://patriotronix.com/api/blog/posts", { headers: museHeaders() }),
    );
    const payload = (await listed.json()) as { posts: { slug: string; status: string }[] };
    expect(payload.posts.some((post) => post.slug === "bench-note" && post.status === "draft")).toBe(true);
    const published = await listPublishedPosts();
    expect(published.some((post) => post.slug === "bench-note")).toBe(false);
  });

  it("refuses Muse publish by default and allows Access publish", async () => {
    await createPost(
      new Request("https://patriotronix.com/api/blog/posts", {
        method: "POST",
        headers: museHeaders(),
        body: JSON.stringify(draft),
      }),
    );
    const musePublish = await publishPost(
      new Request("https://patriotronix.com/api/blog/posts/bench-note/publish", {
        method: "POST",
        headers: museHeaders(),
      }),
      { params: Promise.resolve({ slug: "bench-note" }) },
    );
    expect(musePublish.status).toBe(403);

    mocks.identity = { email: "founder@patriotronix.com", via: "access" };
    const ownerPublish = await publishPost(
      new Request("https://patriotronix.com/api/blog/posts/bench-note/publish", { method: "POST" }),
      { params: Promise.resolve({ slug: "bench-note" }) },
    );
    expect(ownerPublish.status).toBe(200);
    const published = await listPublishedPosts();
    expect(published.some((post) => post.slug === "bench-note")).toBe(true);
  });

  it("updates a draft", async () => {
    await createPost(
      new Request("https://patriotronix.com/api/blog/posts", {
        method: "POST",
        headers: museHeaders(),
        body: JSON.stringify(draft),
      }),
    );
    const updated = await updatePost(
      new Request("https://patriotronix.com/api/blog/posts/bench-note", {
        method: "PUT",
        headers: museHeaders(),
        body: JSON.stringify({ ...draft, title: "Bench note revised" }),
      }),
      { params: Promise.resolve({ slug: "bench-note" }) },
    );
    expect(updated.status).toBe(200);
    const payload = (await updated.json()) as { post: { title: string } };
    expect(payload.post.title).toBe("Bench note revised");
  });
});

describe("blog media upload", () => {
  const png = Uint8Array.from(
    atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="),
    (char) => char.charCodeAt(0),
  );

  it("uploads a PNG, hides the draft file, then serves it after publish", async () => {
    const form = new FormData();
    form.set("file", new File([png], "dot.png", { type: "image/png" }));
    form.set("alt", "Dot");
    const uploaded = await uploadMedia(
      new Request("https://patriotronix.com/api/blog/media", {
        method: "POST",
        headers: { authorization: `Bearer ${mocks.token}` },
        body: form,
      }),
    );
    expect(uploaded.status).toBe(201);
    const media = (await uploaded.json()) as { id: string; url: string; markdown: string };
    expect(media.url).toMatch(/^\/media\/blog\//);
    expect(media.markdown).toContain("![Dot]");

    const hidden = await readPublicMedia(new Request(`https://patriotronix.com${media.url}`), {
      params: Promise.resolve({ key: media.url.replace("/media/", "").split("/") }),
    });
    expect(hidden.status).toBe(404);

    const deniedPreview = await readDraftMedia(new Request(`https://patriotronix.com/admin/blog/media/${media.id}/orig.png`), {
      params: Promise.resolve({ id: media.id, file: "orig.png" }),
    });
    expect(deniedPreview.status).toBe(404);

    mocks.identity = { email: "founder@patriotronix.com", via: "access" };
    const preview = await readDraftMedia(new Request(`https://patriotronix.com/admin/blog/media/${media.id}/orig.png`), {
      params: Promise.resolve({ id: media.id, file: "orig.png" }),
    });
    expect(preview.status).toBe(200);

    await createPost(
      new Request("https://patriotronix.com/api/blog/posts", {
        method: "POST",
        headers: museHeaders(),
        body: JSON.stringify({ ...draft, body: media.markdown, cover: media.url }),
      }),
    );
    const published = await publishPost(
      new Request("https://patriotronix.com/api/blog/posts/bench-note/publish", { method: "POST" }),
      { params: Promise.resolve({ slug: "bench-note" }) },
    );
    expect(published.status).toBe(200);

    mocks.identity = null;
    const live = await readPublicMedia(new Request(`https://patriotronix.com${media.url}`), {
      params: Promise.resolve({ key: media.url.replace("/media/", "").split("/") }),
    });
    expect(live.status).toBe(200);
  });

  it("rejects a non-media upload", async () => {
    const form = new FormData();
    form.set("file", new File([Uint8Array.from([1, 2, 3, 4])], "notes.txt", { type: "text/plain" }));
    const response = await uploadMedia(
      new Request("https://patriotronix.com/api/blog/media", {
        method: "POST",
        headers: { authorization: `Bearer ${mocks.token}` },
        body: form,
      }),
    );
    expect(response.status).toBe(400);
  });
});

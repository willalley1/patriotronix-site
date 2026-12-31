import { z } from "zod";

import { isBlogSlug, isIsoDate, slugFromTitle } from "./blog-markdown";

const slugSchema = z
  .string()
  .trim()
  .refine(isBlogSlug, "Slug must be lowercase letters, numbers and hyphens.");

export const blogPostInputSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required.").max(180),
    slug: z.string().trim().optional(),
    description: z.string().trim().min(1, "Description is required.").max(400),
    date: z.string().trim().refine(isIsoDate, "Date must be yyyy-mm-dd."),
    author: z.string().trim().min(1).max(80).default("Will Alley"),
    tags: z.union([z.array(z.string()), z.string()]).optional(),
    cover: z.string().trim().max(400).optional(),
    body: z.string().max(200_000).default(""),
    status: z.enum(["draft", "published"]).optional(),
  })
  .transform((value) => {
    const slug = (value.slug && value.slug.length > 0 ? value.slug : slugFromTitle(value.title)).trim();
    const tags = Array.isArray(value.tags)
      ? value.tags.map((tag) => tag.trim()).filter(Boolean)
      : (value.tags ?? "")
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean);
    return {
      title: value.title,
      slug,
      description: value.description,
      date: value.date,
      author: value.author || "Will Alley",
      tags,
      cover: value.cover ?? "",
      body: value.body,
      status: value.status ?? "draft",
    };
  })
  .refine((value) => isBlogSlug(value.slug), { message: "Slug must be lowercase letters, numbers and hyphens.", path: ["slug"] });

export type BlogPostInputParsed = z.infer<typeof blogPostInputSchema>;

export { slugSchema };

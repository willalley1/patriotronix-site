# Publishing a blog entry

Seed posts stay in `content/blog/<slug>.md` with frontmatter (`title`, `description`, `date`, `author`, `tags`, optional `cover`). The public renderer still reads those files.

Day-to-day drafts and publishes go through `/admin/blog` (Cloudflare Access) or the Muse API (`/api/blog/*`, Bearer token). Those writes land in D1 and R2. A published D1 row replaces a seed file of the same slug on `/blog`, RSS and the sitemap. Muse can create drafts; Will publishes unless `BLOG_MUSE_PUBLISH=on`.

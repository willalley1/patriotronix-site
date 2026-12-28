import { type MailboxName, site } from "@/lib/site";

/** Link to one of the company mailboxes. The addresses live in `src/lib/site.ts`. */
export function MailLink({ to, className }: { to: MailboxName; className?: string }) {
  const address = site.mailboxes[to];
  return (
    <a href={`mailto:${address}`} className={className}>
      {address}
    </a>
  );
}

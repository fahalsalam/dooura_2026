import { safeHtml } from "@/lib/safeHtml";

/** Formatted text entered by a user. */
export function RichText({ html }: { html: string }) {
  return (
    <div
      className="break-words text-sm leading-6 [&_a]:text-brand-ink [&_a]:underline [&_li]:mb-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-2 [&_p:last-child]:mb-0 [&_ul]:list-disc [&_ul]:pl-5"
      dangerouslySetInnerHTML={{ __html: safeHtml(html) }}
    />
  );
}

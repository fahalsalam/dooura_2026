const ALLOWED = new Set(["A", "B", "BLOCKQUOTE", "BR", "CODE", "DIV", "EM", "H1", "H2", "H3", "I", "LI", "OL", "P", "PRE", "S", "SPAN", "STRONG", "U", "UL"]);
/** Removed together with their content; other unknown tags keep their text. */
const DROPPED = new Set(["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED", "TEMPLATE", "NOSCRIPT", "SVG", "MATH", "TITLE"]);

/** Formatting tags alone are not text. */
export const isBlankHtml = (value: string) => !/\S/.test(value.replace(/<[^>]*>|&nbsp;/g, ""));

/**
 * Text written by other people, made safe to show as HTML: only basic formatting tags survive
 * and every attribute is removed, except web and mail addresses on links.
 */
export function safeHtml(value: string): string {
  const body = new DOMParser().parseFromString(value, "text/html").body;
  for (const element of Array.from(body.querySelectorAll("*"))) {
    const tag = element.tagName.toUpperCase();
    if (DROPPED.has(tag)) {
      element.remove();
      continue;
    }
    if (!ALLOWED.has(tag)) {
      element.replaceWith(...Array.from(element.childNodes));
      continue;
    }
    const href = tag === "A" ? element.getAttribute("href")?.trim() : undefined;
    for (const name of element.getAttributeNames()) element.removeAttribute(name);
    if (href && /^(https?:|mailto:)/i.test(href)) {
      element.setAttribute("href", href);
      element.setAttribute("target", "_blank");
      element.setAttribute("rel", "noopener noreferrer");
    }
  }
  return body.innerHTML;
}

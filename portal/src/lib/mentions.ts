/**
 * @mention detection for comments.
 *
 * Given the plain text of a comment and the list of known users, returns the
 * users who were mentioned via "@name" (matching either the full display name
 * or the first name token, case-insensitive, at a word boundary).
 *
 * Kept deliberately simple: the comment composer is a rich-text editor, so we
 * detect mentions from the resulting text rather than maintaining an inline
 * typeahead. The result feeds `PostTaskCommentPayload.mentions`, which the
 * backend stores in `MentionsJson` and a DB trigger turns into notifications.
 */
export interface MentionCandidate {
  id: number | string;
  name: string;
}

export interface ResolvedMention {
  userId: number;
  name: string;
}

export function extractMentions(
  text: string,
  users: MentionCandidate[]
): ResolvedMention[] {
  if (!text || !Array.isArray(users) || users.length === 0) return [];
  const lower = text.toLowerCase();
  const found = new Map<number, ResolvedMention>();

  for (const user of users) {
    const id = Number(user.id);
    const name = (user.name ?? "").trim();
    if (!Number.isFinite(id) || id <= 0 || !name) continue;

    // Match either the full name ("@John Doe") or the first token ("@John").
    const candidates = Array.from(new Set([name, name.split(/\s+/)[0]])).filter(Boolean);

    for (const candidate of candidates) {
      const needle = `@${candidate.toLowerCase()}`;
      let from = 0;
      while (true) {
        const idx = lower.indexOf(needle, from);
        if (idx < 0) break;
        const before = idx === 0 ? " " : lower[idx - 1];
        const after = lower[idx + needle.length];
        const boundaryBefore = /[\s(>]/.test(before) || idx === 0;
        const boundaryAfter = after === undefined || /[^a-z0-9_]/i.test(after);
        if (boundaryBefore && boundaryAfter) {
          found.set(id, { userId: id, name });
          break;
        }
        from = idx + needle.length;
      }
      if (found.has(id)) break;
    }
  }

  return Array.from(found.values());
}

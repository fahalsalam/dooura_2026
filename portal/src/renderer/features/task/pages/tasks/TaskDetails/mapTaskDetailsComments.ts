import type { TaskCommentItem } from "@/services/task-details-service";

export type PanelComment = {
  id: string;
  author: string;
  content: string;
  createdAt: Date;
};

export function mapTaskCommentItemToPanel(item: TaskCommentItem): PanelComment {
  return mapTaskCommentItemsToPanel([item])[0]!;
}

export function mapTaskCommentItemsToPanel(items: TaskCommentItem[]): PanelComment[] {
  return items.map((c) => {
    const text = c.contentText?.trim();
    const content =
      text && text.length > 0
        ? text
        : String(c.contentHtml ?? "")
            .replace(/<[^>]*>/g, " ")
            .replace(/\s+/g, " ")
            .trim();
    const createdAt =
      c.timestamp instanceof Date ? c.timestamp : new Date(c.timestamp);
    return {
      id: c.id,
      author: c.author,
      content,
      createdAt: Number.isNaN(createdAt.getTime()) ? new Date() : createdAt,
    };
  });
}

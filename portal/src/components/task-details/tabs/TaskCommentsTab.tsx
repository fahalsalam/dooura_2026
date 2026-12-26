import { FileText } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RichText } from "@/components/page/RichText";
import { RichTextEditor } from "@/components/shared/RichTextEditor";
import type { CommentAttachment, TaskComment } from "../taskDetailsTypes";
import { formatDate, getPlainTextFromHtml } from "../taskDetailsUtils";

interface TaskCommentsTabProps {
  comments: TaskComment[];
  commentsLoading: boolean;
  newComment: string;
  onNewCommentChange: (value: string) => void;
  pendingCommentAttachments: CommentAttachment[];
  onAttachFiles: (files: FileList) => void;
  onRemoveAttachment: (id: string) => void;
  onAddComment: () => void;
}

export function TaskCommentsTab({
  comments,
  commentsLoading,
  newComment,
  onNewCommentChange,
  pendingCommentAttachments,
  onAttachFiles,
  onRemoveAttachment,
  onAddComment,
}: TaskCommentsTabProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <RichTextEditor
          value={newComment}
          onChange={onNewCommentChange}
          onAttachFiles={onAttachFiles}
          attachments={pendingCommentAttachments}
          onRemoveAttachment={onRemoveAttachment}
          attachmentLabel="Attachments"
          placeholder="Write a comment"
        />
        <div className="flex justify-end">
          <Button onClick={onAddComment} disabled={!getPlainTextFromHtml(newComment) && pendingCommentAttachments.length === 0}>
            Add comment
          </Button>
        </div>
      </div>

      {commentsLoading ? (
        <Skeleton className="h-32 w-full rounded-lg" />
      ) : comments.length === 0 ? (
        <p className="text-sm text-muted-foreground">No comments yet.</p>
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {comments.map((comment) => (
            <li key={comment.id} className="flex gap-3 px-[18px] py-3.5">
              <Avatar className="h-7 w-7">
                <AvatarImage src={comment.authorAvatar} alt="" />
                <AvatarFallback className="text-xs">{comment.author.charAt(0).toUpperCase()}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="mb-1 text-sm">
                  <span className="font-medium">{comment.author}</span>
                  <span className="ml-2 text-muted-foreground">{formatDate(comment.timestamp)}</span>
                </p>
                <RichText html={comment.content} />
                {!!comment.attachments?.length && (
                  <ul className="mt-2.5 grid gap-2 sm:grid-cols-2">
                    {comment.attachments.map((attachment) => (
                      <li key={attachment.id} className="flex items-center gap-2.5 rounded-md border p-2 text-sm">
                        {attachment.isImage ? (
                          <img src={attachment.url} alt="" className="h-9 w-9 rounded object-cover" />
                        ) : (
                          <FileText aria-hidden className="mx-2 h-5 w-5 shrink-0 text-muted-foreground" />
                        )}
                        <span className="min-w-0 flex-1 truncate" title={attachment.name}>{attachment.name}</span>
                        <a href={attachment.url} download={attachment.name} className="text-brand-ink hover:underline">Download</a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

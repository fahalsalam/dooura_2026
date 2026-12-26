import { useEffect, useRef, type ClipboardEvent, type ReactNode } from "react";
import { Bold, Italic, List, ListOrdered, Paperclip, Underline } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ControlProps } from "@/components/form/Field";
import { RemoveButton } from "@/components/form/ListInput";
import { safeHtml } from "@/lib/safeHtml";
import { cn } from "@/lib/utils";

export interface RichTextAttachment {
  id: string;
  name: string;
  type: string;
  url: string;
  isImage: boolean;
}

const COMMANDS: Array<{ label: string; command: string; icon: ReactNode }> = [
  { label: "Bold", command: "bold", icon: <Bold /> },
  { label: "Italic", command: "italic", icon: <Italic /> },
  { label: "Underline", command: "underline", icon: <Underline /> },
  { label: "Bulleted list", command: "insertUnorderedList", icon: <List /> },
  { label: "Numbered list", command: "insertOrderedList", icon: <ListOrdered /> },
];

/** Text with basic formatting, as HTML. The attach button shows only when files can be attached. */
export function RichTextEditor({
  value,
  onChange,
  placeholder = "Write something",
  className,
  onAttachFiles,
  attachments = [],
  onRemoveAttachment,
  attachmentLabel = "Attachments",
  ...control
}: Partial<ControlProps> & {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  onAttachFiles?: (files: FileList) => void;
  attachments?: RichTextAttachment[];
  onRemoveAttachment?: (attachmentId: string) => void;
  attachmentLabel?: string;
}) {
  const editor = useRef<HTMLDivElement>(null);
  const files = useRef<HTMLInputElement>(null);
  /** What the editor reported last; anything else came from outside and has to be shown. */
  const reported = useRef<string | null>(null);

  useEffect(() => {
    if (!editor.current || value === reported.current) return;
    reported.current = value;
    // Other people wrote this: scripts in it must not run here.
    editor.current.innerHTML = safeHtml(value || "");
  }, [value]);

  const report = () => {
    const html = editor.current?.innerHTML ?? "";
    // An emptied editor keeps a line break, which would hide the placeholder.
    reported.current = html === "<br>" ? "" : html;
    if (html === "<br>" && editor.current) editor.current.innerHTML = "";
    onChange(reported.current);
  };
  const run = (command: string, argument?: string) => {
    editor.current?.focus({ preventScroll: true });
    document.execCommand(command, false, argument);
    report();
  };
  const paste = (event: ClipboardEvent) => {
    const html = event.clipboardData.getData("text/html");
    if (!html) return;
    event.preventDefault();
    // Word and web pages bring colours, fonts and scripts along.
    run("insertHTML", safeHtml(html));
  };

  return (
    <div className={cn("overflow-hidden rounded-md border border-input bg-card focus-within:ring-1 focus-within:ring-ring", control["aria-invalid"] && "border-destructive", className)}>
      <div className="flex items-center gap-0.5 border-b px-1.5 py-1" role="toolbar" aria-label="Formatting">
        {COMMANDS.map(({ label, command, icon }) => (
          // Not on click: the selection in the text would be lost first.
          <Button key={command} type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" aria-label={label} title={label} onMouseDown={(event) => event.preventDefault()} onClick={() => run(command)}>
            {icon}
          </Button>
        ))}
        {onAttachFiles && (
          <>
            <Button type="button" variant="ghost" size="icon" className="ml-auto h-8 w-8 text-muted-foreground" aria-label="Attach files" title="Attach files" onClick={() => files.current?.click()}>
              <Paperclip />
            </Button>
            <input
              ref={files}
              type="file"
              multiple
              hidden
              onChange={(event) => {
                if (event.target.files?.length) onAttachFiles(event.target.files);
                event.target.value = "";
              }}
            />
          </>
        )}
      </div>
      <div
        {...control}
        ref={editor}
        role="textbox"
        aria-multiline="true"
        aria-label={control.id ? undefined : placeholder}
        tabIndex={0}
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder}
        onInput={report}
        onPaste={paste}
        className="rte-input max-h-80 min-h-[120px] overflow-y-auto break-words px-3 py-2 text-sm leading-6 outline-none [&_a]:text-brand-ink [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
      />
      {attachments.length > 0 && (
        <div className="border-t px-3 py-2 text-sm">
          <p className="text-muted-foreground">{attachmentLabel}</p>
          <ul>
            {attachments.map((file) => (
              <li key={file.id} className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate">{file.name}</span>
                {onRemoveAttachment && <RemoveButton label={file.name} onClick={() => onRemoveAttachment(file.id)} />}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

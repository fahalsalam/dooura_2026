import { useRef, useState, type FocusEvent, type KeyboardEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import type { ControlProps } from "./Field";

/** Text box with an Add button. Enter adds as well, without sending the form around it. */
export function AddRow({
  onAdd,
  placeholder,
  children,
  autoFocus,
  ...control
}: Partial<ControlProps> & { onAdd: (text: string) => void; placeholder: string; children?: ReactNode; autoFocus?: boolean }) {
  const [text, setText] = useState("");
  const add = () => {
    if (!text.trim()) return;
    onAdd(text.trim());
    setText("");
  };
  const latest = useRef(add);
  latest.current = add;
  /**
   * What is still in the box counts, so leaving it adds it. A new row would move the button
   * that is being pressed, so that waits, except for the save button: it stays in place.
   */
  const onBlur = ({ relatedTarget: next }: FocusEvent) => {
    if (next instanceof HTMLElement && next.getAttribute("type") !== "submit") window.setTimeout(() => latest.current(), 200);
    else add();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    event.preventDefault();
    add();
  };
  return (
    <div className="flex gap-2">
      <Input {...control} autoFocus={autoFocus} aria-label={control.id ? undefined : placeholder} placeholder={placeholder} value={text} onChange={(event) => setText(event.target.value)} onKeyDown={onKeyDown} onBlur={onBlur} className="shadow-none" />
      <Button type="button" variant="outline" className="shadow-none" disabled={!text.trim()} onClick={add}>{children ?? "Add"}</Button>
    </div>
  );
}

export function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-muted-foreground" aria-label={`Remove ${label}`} onClick={onClick}>
      <X />
    </Button>
  );
}

export function TagsInput({ value, onChange, ...control }: ControlProps & { value: string[]; onChange: (value: string[]) => void }) {
  const add = (text: string) => {
    const next = [...value];
    for (const tag of text.split(",").map((part) => part.trim()).filter(Boolean)) {
      if (!next.some((known) => known.toLowerCase() === tag.toLowerCase())) next.push(tag);
    }
    if (next.length > value.length) onChange(next);
  };
  return (
    <div className="flex flex-col gap-2">
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-x-3 gap-y-1">
          {value.map((tag) => (
            <li key={tag} className="flex min-w-0 items-center text-sm">
              <span className="min-w-0 break-words">{tag}</span>
              <RemoveButton label={tag} onClick={() => onChange(value.filter((other) => other !== tag))} />
            </li>
          ))}
        </ul>
      )}
      <AddRow {...control} placeholder="Add a tag" onAdd={add} />
    </div>
  );
}

export interface ChecklistItem {
  id: string;
  title: string;
  completed: boolean;
}

export const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Items that can be ticked, renamed and removed. */
export function ChecklistInput({
  value,
  onChange,
  placeholder,
  tickable = true,
  ...control
}: Partial<ControlProps> & { value: ChecklistItem[]; onChange: (value: ChecklistItem[]) => void; placeholder: string; tickable?: boolean }) {
  const change = (id: string, part: Partial<ChecklistItem>) => onChange(value.map((item) => (item.id === id ? { ...item, ...part } : item)));
  return (
    <div className="flex flex-col gap-2">
      {value.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {value.map((item) => (
            <li key={item.id} className="flex items-center gap-2">
              {tickable && <Checkbox checked={item.completed} aria-label={`${item.title} is done`} onCheckedChange={(checked) => change(item.id, { completed: checked === true })} />}
              <Input
                aria-label="Name"
                value={item.title}
                onChange={(event) => change(item.id, { title: event.target.value })}
                onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
                className="shadow-none"
              />
              <RemoveButton label={item.title || "item"} onClick={() => onChange(value.filter((other) => other.id !== item.id))} />
            </li>
          ))}
        </ul>
      )}
      <AddRow {...control} placeholder={placeholder} onAdd={(title) => onChange([...value, { id: newId("item"), title, completed: false }])} />
    </div>
  );
}

import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { ControlProps } from "./Field";

export interface PickerOption {
  value: string;
  label: string;
  /** Second line: tells apart two people with the same name. */
  hint?: string;
}

/** Searchable list for one choice or several; the choices are written out on the button. */
export function Picker({
  options,
  value,
  onChange,
  multiple,
  clearable,
  placeholder,
  searchLabel,
  emptyText,
  loading,
  onCreate,
  ...control
}: ControlProps & {
  options: PickerOption[];
  value: string[];
  onChange: (value: string[]) => void;
  multiple?: boolean;
  /** Offers to remove the choice, or all of them. */
  clearable?: boolean;
  placeholder: string;
  searchLabel: string;
  emptyText: string;
  loading?: boolean;
  /** Adds what was typed when nothing has that name. */
  onCreate?: (name: string) => Promise<void> | void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const names = value.map((key) => options.find((option) => option.value === key)?.label ?? key);
  const typed = search.trim();
  const canCreate = !!onCreate && !!typed && !options.some((option) => option.label.toLowerCase() === typed.toLowerCase());

  const show = (next: boolean) => {
    setOpen(next);
    if (!next) setSearch("");
  };
  const toggle = (key: string) => {
    if (multiple) return onChange(value.includes(key) ? value.filter((entry) => entry !== key) : [...value, key]);
    onChange([key]);
    show(false);
  };
  const create = async () => {
    setCreating(true);
    try {
      await onCreate?.(typed);
      if (multiple) setSearch("");
      else show(false);
    } finally {
      setCreating(false);
    }
  };

  return (
    // Modal, so the list scrolls inside a dialog.
    <Popover open={open} onOpenChange={show} modal>
      <PopoverTrigger asChild>
        <Button
          {...control}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn(
            "h-auto min-h-9 w-full justify-between whitespace-normal px-3 py-1.5 text-left font-normal shadow-none aria-[invalid]:border-destructive",
            names.length === 0 && "text-muted-foreground"
          )}
        >
          <span className="min-w-0 break-words">{names.join(", ") || placeholder}</span>
          <ChevronDown className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[max(var(--radix-popover-trigger-width),16rem)] p-0" align="start">
        <Command>
          <CommandInput autoFocus placeholder={searchLabel} value={search} onValueChange={setSearch} />
          <CommandList className="max-h-64">
            {!canCreate && <CommandEmpty>{loading ? "Loading…" : options.length ? "Nothing has that name." : emptyText}</CommandEmpty>}
            {options.map((option) => (
              // The value is part of the search text, so equal names stay separate rows.
              <CommandItem key={option.value} value={`${option.label} ${option.hint ?? ""} ${option.value}`} onSelect={() => toggle(option.value)}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{option.label}</span>
                  {option.hint && <span className="block truncate text-muted-foreground">{option.hint}</span>}
                </span>
                {value.includes(option.value) && <Check className="ml-2 h-4 w-4 shrink-0" aria-label="Chosen" />}
              </CommandItem>
            ))}
            {canCreate && (
              <CommandItem forceMount value={`add ${typed}`} disabled={creating} onSelect={() => void create()}>
                {creating ? "Adding…" : `Add "${typed}"`}
              </CommandItem>
            )}
          </CommandList>
        </Command>
        {clearable && value.length > 0 && (
          <div className="border-t p-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                onChange([]);
                show(false);
              }}
            >
              {multiple ? "Remove all" : "Remove"}
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

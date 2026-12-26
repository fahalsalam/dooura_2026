import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { RowMenu } from "@/components/page/RowMenu";
import { FIELD_TYPES, type FilledField } from "@/lib/customFields";
import { CustomFieldInput } from "./CustomFieldInput";
import { Field } from "./Field";
import { FieldDialog } from "./FieldDialog";

/** Extra fields: filling them in, and adding, changing, ordering and removing them. */
export function CustomFieldsEditor({
  fields,
  onChange,
  errors,
  layoutOnly,
}: {
  fields: FilledField[];
  onChange: (fields: FilledField[]) => void;
  errors?: Record<string, string>;
  /** For templates: which fields there are, without filling them in. */
  layoutOnly?: boolean;
}) {
  const [editing, setEditing] = useState<FilledField | "new" | null>(null);

  const move = (index: number, by: number) => {
    const next = [...fields];
    next.splice(index + by, 0, ...next.splice(index, 1));
    onChange(next);
  };
  const save = (field: FilledField) => {
    onChange(editing === "new" ? [...fields, field] : fields.map((other) => (other.id === field.id ? field : other)));
    setEditing(null);
  };

  return (
    <div className="flex flex-col items-start gap-4">
      {fields.map((field, index) => (
        <div key={field.id} className="flex w-full items-start gap-2">
          {layoutOnly ? (
            <p className="min-w-0 flex-1 break-words py-1.5 text-sm">
              {field.name}
              <span className="block text-muted-foreground">
                {FIELD_TYPES.find((kind) => kind.value === field.type)?.label}
                {field.options?.length ? `: ${field.options.join(", ")}` : ""}
                {field.required ? ". Must be filled in." : ""}
              </span>
            </p>
          ) : (
            <Field label={field.name} required={field.required} error={errors?.[field.id]} className="flex-1">
              {(control) => <CustomFieldInput {...control} field={field} onChange={(value) => onChange(fields.map((other) => (other.id === field.id ? { ...other, value } : other)))} />}
            </Field>
          )}
          <div className={layoutOnly ? "" : "pt-[22px]"}>
            <RowMenu label={field.name}>
              <DropdownMenuItem onSelect={() => setEditing(field)}>Edit field</DropdownMenuItem>
              <DropdownMenuItem disabled={index === 0} onSelect={() => move(index, -1)}>Move up</DropdownMenuItem>
              <DropdownMenuItem disabled={index === fields.length - 1} onSelect={() => move(index, 1)}>Move down</DropdownMenuItem>
              <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => onChange(fields.filter((other) => other.id !== field.id))}>Remove field</DropdownMenuItem>
            </RowMenu>
          </div>
        </div>
      ))}
      <Button type="button" variant="outline" className="shadow-none" onClick={() => setEditing("new")}>Add field</Button>
      {editing && <FieldDialog field={editing === "new" ? undefined : editing} onSave={save} onClose={() => setEditing(null)} />}
    </div>
  );
}

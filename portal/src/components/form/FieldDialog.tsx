import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FIELD_TYPES, hasOptions, isNumeric, type CustomFieldType, type FilledField } from "@/lib/customFields";
import { Field } from "./Field";
import { AddRow, RemoveButton, newId } from "./ListInput";

/** Defines an extra field: its name, kind and choices. Mount it only while it is open. */
export function FieldDialog({ field, onSave, onClose }: { field?: FilledField; onSave: (field: FilledField) => void; onClose: () => void }) {
  const [name, setName] = useState(field?.name ?? "");
  const [type, setType] = useState<CustomFieldType>(field?.type ?? "text");
  const [options, setOptions] = useState(field?.options ?? []);
  const [required, setRequired] = useState(field?.required ?? false);
  const [min, setMin] = useState(field?.min?.toString() ?? "");
  const [max, setMax] = useState(field?.max?.toString() ?? "");
  const [errors, setErrors] = useState<{ name?: string; options?: string; max?: string }>({});

  const save = (event: FormEvent) => {
    event.preventDefault();
    // The form behind this dialog must not be sent along.
    event.stopPropagation();
    const problems = {
      ...(name.trim() ? {} : { name: "Give the field a name." }),
      ...(hasOptions(type) && options.length === 0 ? { options: "Add at least one choice." } : {}),
      ...(isNumeric(type) && min && max && Number(max) < Number(min) ? { max: "This is lower than the minimum." } : {}),
    };
    setErrors(problems);
    if (Object.keys(problems).length) return;
    const sameKind = field && field.type === type;
    onSave({
      id: field?.id ?? newId("field"),
      name: name.trim(),
      type,
      ...(required ? { required } : {}),
      ...(hasOptions(type) ? { options } : {}),
      ...(isNumeric(type) && min ? { min: Number(min) } : {}),
      ...(isNumeric(type) && max ? { max: Number(max) } : {}),
      ...(sameKind && field.placeholder ? { placeholder: field.placeholder } : {}),
      ...(sameKind && field.step !== undefined ? { step: field.step } : {}),
      // A value of another kind would not fit.
      value: sameKind ? field.value : "",
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <form noValidate onSubmit={save} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{field ? "Edit field" : "Add a field"}</DialogTitle>
            <DialogDescription className="sr-only">The name and kind of the field.</DialogDescription>
          </DialogHeader>
          <Field label="Name" error={errors.name}>
            {(control) => <Input {...control} autoFocus value={name} onChange={(event) => setName(event.target.value)} className="shadow-none" />}
          </Field>
          <Field label="Kind">
            {(control) => (
              <Select value={type} onValueChange={(next) => setType(next as CustomFieldType)}>
                <SelectTrigger {...control} className="shadow-none"><SelectValue /></SelectTrigger>
                <SelectContent>{FIELD_TYPES.map((kind) => <SelectItem key={kind.value} value={kind.value}>{kind.label}</SelectItem>)}</SelectContent>
              </Select>
            )}
          </Field>
          {hasOptions(type) && (
            <Field label="Choices" error={errors.options}>
              {(control) => (
                <div className="flex flex-col gap-1">
                  {options.map((option) => (
                    <div key={option} className="flex items-center justify-between gap-2 text-sm">
                      <span className="min-w-0 break-words">{option}</span>
                      <RemoveButton label={option} onClick={() => setOptions(options.filter((other) => other !== option))} />
                    </div>
                  ))}
                  <AddRow {...control} placeholder="Add a choice" onAdd={(option) => !options.includes(option) && setOptions([...options, option])} />
                </div>
              )}
            </Field>
          )}
          {isNumeric(type) && (
            <div className="grid grid-cols-2 gap-4">
              <Field label="Minimum">{(control) => <Input {...control} type="number" step="any" value={min} onChange={(event) => setMin(event.target.value)} className="shadow-none" />}</Field>
              <Field label="Maximum" error={errors.max}>{(control) => <Input {...control} type="number" step="any" value={max} onChange={(event) => setMax(event.target.value)} className="shadow-none" />}</Field>
            </div>
          )}
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={required} onCheckedChange={(checked) => setRequired(checked === true)} />
            Must be filled in
          </label>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit">{field ? "Save field" : "Add field"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

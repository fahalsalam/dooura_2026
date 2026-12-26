import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { chosenOptions, isNumeric, type FilledField } from "@/lib/customFields";
import { DatePicker } from "./DatePicker";
import type { ControlProps } from "./Field";

const INPUT_TYPE: Partial<Record<FilledField["type"], string>> = { email: "email", url: "url", phone: "tel", time: "time" };

/** The control that fits the kind of field. */
export function CustomFieldInput({ field, onChange, ...control }: ControlProps & { field: FilledField; onChange: (value: string) => void }) {
  const { type, value, options = [] } = field;
  if (type === "description") {
    return <Textarea {...control} value={value} placeholder={field.placeholder} onChange={(event) => onChange(event.target.value)} className="min-h-20 shadow-none" />;
  }
  if (type === "date") return <DatePicker {...control} clearable value={value.slice(0, 10) || null} onChange={(day) => onChange(day ?? "")} />;
  if (type === "checkbox") {
    return (
      <span className="flex h-9 items-center gap-2 text-sm">
        <Checkbox {...control} checked={value === "true"} onCheckedChange={(checked) => onChange(checked === true ? "true" : "false")} />
        Yes
      </span>
    );
  }
  if (type === "dropdown") {
    return (
      // "" would not clear the menu; a missing value does.
      <Select value={value || undefined} onValueChange={onChange}>
        <SelectTrigger {...control} className="shadow-none"><SelectValue placeholder="Choose one" /></SelectTrigger>
        <SelectContent>{options.map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}</SelectContent>
      </Select>
    );
  }
  if (type === "radio") {
    return (
      <div {...control} role="radiogroup" aria-label={field.name} tabIndex={-1} className="flex flex-col gap-2 outline-none">
        {options.map((option) => (
          <label key={option} className="flex items-center gap-2 text-sm">
            <input type="radio" name={control.id} checked={value === option} onChange={() => onChange(option)} className="h-4 w-4 accent-[hsl(var(--primary))]" />
            {option}
          </label>
        ))}
      </div>
    );
  }
  if (type === "multi_select") {
    const chosen = chosenOptions(value);
    return (
      <div {...control} role="group" aria-label={field.name} tabIndex={-1} className="flex flex-col gap-2 outline-none">
        {options.map((option) => (
          <label key={option} className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={chosen.includes(option)}
              onCheckedChange={(checked) => onChange(JSON.stringify(checked === true ? [...chosen, option] : chosen.filter((other) => other !== option)))}
            />
            {option}
          </label>
        ))}
      </div>
    );
  }
  return (
    <Input
      {...control}
      type={isNumeric(type) ? "number" : (INPUT_TYPE[type] ?? "text")}
      {...(isNumeric(type) ? { min: field.min, max: field.max, step: field.step ?? "any" } : {})}
      placeholder={field.placeholder}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="shadow-none"
    />
  );
}

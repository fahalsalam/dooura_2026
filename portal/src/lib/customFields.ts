/** Extra fields a company adds to its project and task forms. */
export type CustomFieldType =
  | "text"
  | "description"
  | "number"
  | "currency"
  | "email"
  | "url"
  | "phone"
  | "date"
  | "time"
  | "checkbox"
  | "dropdown"
  | "multi_select"
  | "radio";

export interface CustomField {
  id: string;
  name: string;
  type: CustomFieldType;
  options?: string[];
  required?: boolean;
  placeholder?: string;
  min?: number;
  max?: number;
  step?: number;
}

/** A field together with what was filled in. Several choices are stored as a JSON list. */
export type FilledField = CustomField & { value: string };

export const FIELD_TYPES: Array<{ value: CustomFieldType; label: string }> = [
  { value: "text", label: "Short text" },
  { value: "description", label: "Long text" },
  { value: "number", label: "Number" },
  { value: "currency", label: "Amount of money" },
  { value: "email", label: "Email address" },
  { value: "url", label: "Web address" },
  { value: "phone", label: "Phone number" },
  { value: "date", label: "Date" },
  { value: "time", label: "Time" },
  { value: "checkbox", label: "Yes or no" },
  { value: "dropdown", label: "One choice, from a menu" },
  { value: "radio", label: "One choice, all visible" },
  { value: "multi_select", label: "Several choices" },
];

export const hasOptions = (type: CustomFieldType) => type === "dropdown" || type === "radio" || type === "multi_select";
export const isNumeric = (type: CustomFieldType) => type === "number" || type === "currency";

type Row = Record<string, unknown>;
export const isRow = (value: unknown): value is Row => !!value && typeof value === "object" && !Array.isArray(value);

const text = (value: unknown) => (value == null ? "" : typeof value === "object" ? JSON.stringify(value) : String(value));
const number = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : undefined);

/**
 * Reads stored fields. Older records hold only names, or keep the values apart under the
 * field's id or name.
 */
export function parseFields(raw: unknown, values?: unknown): FilledField[] {
  if (!Array.isArray(raw)) return [];
  const apart = isRow(values) ? values : {};
  return raw.flatMap((entry, index): FilledField[] => {
    const row: Row = isRow(entry) ? entry : { name: entry };
    const name = text(row.name).trim();
    if (!name) return [];
    const id = text(row.id).trim() || `field-${index}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    const known = FIELD_TYPES.find(({ value }) => value === row.type);
    return [
      {
        id,
        name,
        type: known?.value ?? "text",
        ...(row.required ? { required: true } : {}),
        ...(Array.isArray(row.options) && row.options.length ? { options: row.options.map(text) } : {}),
        ...(row.placeholder ? { placeholder: text(row.placeholder) } : {}),
        ...(number(row.min) !== undefined ? { min: number(row.min) } : {}),
        ...(number(row.max) !== undefined ? { max: number(row.max) } : {}),
        ...(number(row.step) !== undefined ? { step: number(row.step) } : {}),
        value: text(row.value) || text(apart[id]) || text(apart[name]),
      },
    ];
  });
}

export function chosenOptions(value: string): string[] {
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

/** What is wrong with the value, if anything. */
export function fieldError(field: FilledField): string | undefined {
  const value = field.value.trim();
  const empty = field.type === "checkbox" ? value !== "true" : field.type === "multi_select" ? chosenOptions(value).length === 0 : !value;
  if (empty) return field.required ? (field.type === "checkbox" ? `Tick "${field.name}" to continue.` : `Fill in "${field.name}".`) : undefined;
  if (isNumeric(field.type)) {
    const amount = Number(value);
    if (!Number.isFinite(amount)) return "Enter a number.";
    if (field.min !== undefined && amount < field.min) return `Enter ${field.min} or more.`;
    if (field.max !== undefined && amount > field.max) return `Enter ${field.max} or less.`;
  }
  if (field.type === "email" && !/^\S+@\S+\.\S+$/.test(value)) return "Enter an email address, like name@company.com.";
  return undefined;
}

/** For reading: null when nothing was filled in. */
export function fieldText(field: FilledField): string | null {
  if (field.type === "checkbox") return field.value === "true" ? "Yes" : "No";
  if (field.type === "multi_select") return chosenOptions(field.value).join(", ") || null;
  if (field.type === "date" && /^\d{4}-\d{2}-\d{2}/.test(field.value)) {
    const [year, month, day] = field.value.slice(0, 10).split("-").map(Number);
    return new Date(year, month - 1, day).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }
  return field.value.trim() || null;
}

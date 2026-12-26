import { useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CustomFieldsEditor } from "@/components/form/CustomFieldsEditor";
import { DatePicker } from "@/components/form/DatePicker";
import { Field, focusFirstError, type ControlProps } from "@/components/form/Field";
import { ChecklistInput, RemoveButton, TagsInput, newId } from "@/components/form/ListInput";
import { Picker } from "@/components/form/Picker";
import { Page, PageHeader, Panel, errorText } from "@/components/page/Page";
import { RichTextEditor } from "@/components/shared/RichTextEditor";
import { useCreateProjectCategory } from "@/hooks/useCreateProjectCategory";
import { useCreateSite } from "@/hooks/useCreateSite";
import { useProjectCategories } from "@/hooks/useProjectCategories";
import { useSites } from "@/hooks/useSites";
import { useCurrency } from "@/lib/currency";
import type { ProjectSiteDto } from "@/types/site";
import { useCreateProjectUsersTeamsQuery } from "../../api/hooks";
import { ModulesInput } from "./ModulesInput";
import { PRIORITY_OPTIONS, STATUS_OPTIONS, validateProject, type FormErrors, type ProjectForm } from "./projectForm";
import { useLeaveGuard } from "./useLeaveGuard";

const BODY = "flex flex-col gap-4 px-[18px] pb-5 pt-1.5";

function Choice({ value, onChange, options, ...control }: ControlProps & { value: string; onChange: (value: string) => void; options: Array<{ value: string; label: string }> }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger {...control} className="shadow-none"><SelectValue /></SelectTrigger>
      <SelectContent>{options.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent>
    </Select>
  );
}

export interface ProjectFormViewProps {
  title: string;
  description?: string;
  back: { label: string; go: () => void };
  /** Where Cancel leads. */
  onCancel: () => void;
  initial: ProjectForm;
  saveLabel: string;
  /** Saves and leaves the page. What it throws is shown. */
  onSave: (form: ProjectForm) => Promise<void>;
  /** Set when an existing project is edited. */
  stored?: ProjectForm;
  /** Sites already linked, and whether they could be loaded. */
  linkedSites?: ProjectSiteDto[];
  sitesFailed?: boolean;
  /** Edits the form itself: what is in it and what it starts with. */
  template?: boolean;
}

export function ProjectFormView({ title, description, back, onCancel, initial, saveLabel, onSave, stored, linkedSites = [], sitesFailed, template }: ProjectFormViewProps) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const root = useRef<HTMLFormElement>(null);
  const { code: currency } = useCurrency();
  const { leave, release } = useLeaveGuard(!saving && JSON.stringify(form) !== JSON.stringify(initial));

  const set = (part: Partial<ProjectForm>) => {
    setForm((current) => ({ ...current, ...part }));
    // A message goes away once its field changes.
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !(key in part))));
  };

  const people = useCreateProjectUsersTeamsQuery(!template);
  const categories = useProjectCategories(true);
  const createCategory = useCreateProjectCategory();
  const sites = useSites(true);
  const createSite = useCreateSite();

  const userOptions = useMemo(() => {
    const known = (people.data?.users ?? []).map((user) => ({ value: user.id, label: user.name }));
    // Someone who left stays on the project until removed here.
    const gone = initial.assigneeIds.filter((id) => people.data && !known.some((option) => option.value === id));
    return [...known, ...gone.map((id) => ({ value: id, label: `Former employee ${id}` }))];
  }, [people.data, initial.assigneeIds]);
  const teamOptions = useMemo(
    () => (people.data?.teams ?? []).filter((team) => team.isActive || initial.teamIds.includes(String(team.teamId))).map((team) => ({ value: String(team.teamId), label: team.name })),
    [people.data, initial.teamIds]
  );
  const categoryNames = [...new Set([...(categories.data ?? []).map((category) => category.categoryName), ...(form.category ? [form.category] : [])])];
  const siteOptions = [...(sites.data ?? []), ...linkedSites.filter((site) => !sites.data?.some((other) => other.siteId === site.siteId))].map((site) => ({ value: String(site.siteId), label: site.siteName }));

  const addCategory = async (name: string) => {
    try {
      await createCategory.mutateAsync({ categoryName: name, categoryDetailsJson: "{}", isActive: true });
      set({ category: name });
    } catch (error) {
      toast.error("The category could not be added", { description: errorText(error) });
    }
  };
  const addSite = async (name: string) => {
    try {
      const result = (await createSite.mutateAsync({ siteName: name })) as { data?: { siteId?: unknown } | Array<{ siteId?: unknown }> };
      await sites.refetch();
      const id = Number((Array.isArray(result.data) ? result.data[0] : result.data)?.siteId);
      if (id > 0) setForm((current) => ({ ...current, siteIds: [...current.siteIds, id] }));
    } catch (error) {
      toast.error("The site could not be added", { description: errorText(error) });
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    const problems = validateProject(form, stored);
    // A template only asks; the answers come later.
    const shown = template ? Object.fromEntries(Object.entries(problems).filter(([key]) => !fieldIds(form).includes(key))) : problems;
    setErrors(shown);
    if (Object.keys(shown).length) return focusFirstError(root.current);
    setSaving(true);
    release();
    try {
      await onSave(form);
    } catch (error) {
      toast.error(template ? "The template could not be saved" : "The project could not be saved", { description: errorText(error) });
      setSaving(false);
    }
  };

  const peopleProblem = people.error ? <>People could not be loaded. <Retry onClick={() => void people.refetch()} /></> : undefined;
  const number = (key: "estimatedCost" | "estimatedHours", label: string) => (
    <Field label={label} error={errors[key]}>
      {(control) => <Input {...control} type="number" inputMode="decimal" min={0} step="any" value={form[key]} onChange={(event) => set({ [key]: event.target.value })} className="shadow-none" />}
    </Field>
  );

  return (
    <Page>
      <form ref={root} noValidate onSubmit={submit} className="relative flex w-full max-w-[880px] flex-col gap-4">
        <div>
          <Button type="button" variant="link" className="h-auto p-0 text-sm font-normal text-muted-foreground" onClick={() => leave(back.go)}>{back.label}</Button>
          <PageHeader title={title} description={description} />
        </div>

        <Panel title={template ? "Template" : "Project"}>
          <div className={BODY}>
            <Field label={template ? "Template name" : "Name"} required error={errors.name}>
              {(control) => <Input {...control} autoFocus={!stored} maxLength={300} value={form.name} onChange={(event) => set({ name: event.target.value })} className="shadow-none" />}
            </Field>
            <Field label={template ? "Starting description" : "Description"} error={errors.description}>
              {(control) => <RichTextEditor {...control} value={form.description} onChange={(html) => set({ description: html })} placeholder={template ? "" : "What is this project about?"} />}
            </Field>
          </div>
        </Panel>

        <Panel title={template ? "Starting values" : "Details"}>
          <div className={`${BODY} sm:grid sm:grid-cols-2`}>
            <Field label="Status">{(control) => <Choice {...control} value={form.status} onChange={(status) => set({ status })} options={STATUS_OPTIONS} />}</Field>
            <Field label="Priority">{(control) => <Choice {...control} value={form.priority} onChange={(priority) => set({ priority })} options={PRIORITY_OPTIONS} />}</Field>
            {!template && (
              <>
                <Field label="Start date" error={errors.start}>{(control) => <DatePicker {...control} clearable={!stored?.start} value={form.start} onChange={(start) => set({ start })} />}</Field>
                <Field label="Due date" error={errors.due}>{(control) => <DatePicker {...control} clearable={!stored?.due} min={form.start} value={form.due} onChange={(due) => set({ due })} />}</Field>
              </>
            )}
            <Field label="Client">{(control) => <Input {...control} value={form.clientName} onChange={(event) => set({ clientName: event.target.value })} className="shadow-none" />}</Field>
            <Field label="Category">
              {(control) => (
                <Picker {...control} clearable options={categoryNames.map((name) => ({ value: name, label: name }))} value={form.category ? [form.category] : []} onChange={([category = ""]) => set({ category })} placeholder="No category" searchLabel="Find or add a category" emptyText="Type a name to add a category." loading={categories.isLoading} onCreate={addCategory} />
              )}
            </Field>
            {number("estimatedCost", currency ? `Cost estimate (${currency})` : "Cost estimate")}
            {number("estimatedHours", "Estimated hours")}
            {!template && (
              <>
                <Field label="Sites" hint={sitesFailed ? "The project's sites could not be loaded, so they stay as they are." : undefined}>
                  {(control) =>
                    sitesFailed ? (
                      <Button {...control} type="button" variant="outline" disabled className="justify-start font-normal shadow-none">Not loaded</Button>
                    ) : (
                      <Picker {...control} multiple clearable options={siteOptions} value={form.siteIds.map(String)} onChange={(ids) => set({ siteIds: ids.map(Number) })} placeholder="No sites" searchLabel="Find or add a site" emptyText="Type a name to add a site." loading={sites.isLoading} onCreate={addSite} />
                    )
                  }
                </Field>
                <Field label="Tags">{(control) => <TagsInput {...control} value={form.tags} onChange={(tags) => set({ tags })} />}</Field>
              </>
            )}
          </div>
        </Panel>

        {!template && (
          <Panel title="People">
            <div className={`${BODY} sm:grid sm:grid-cols-2`}>
              <Field label="Employees" hint={peopleProblem}>
                {(control) => <Picker {...control} multiple clearable options={userOptions} value={people.data ? form.assigneeIds : []} onChange={(assigneeIds) => set({ assigneeIds })} placeholder={people.isLoading ? "Loading…" : "Nobody yet"} searchLabel="Find an employee" emptyText="There are no employees." loading={people.isLoading} />}
              </Field>
              <Field label="Teams" hint={peopleProblem}>
                {(control) => <Picker {...control} multiple clearable options={teamOptions} value={people.data ? form.teamIds : []} onChange={(teamIds) => set({ teamIds })} placeholder={people.isLoading ? "Loading…" : "No teams"} searchLabel="Find a team" emptyText="There are no teams." loading={people.isLoading} />}
              </Field>
            </div>
          </Panel>
        )}

        <Panel title="Extra fields">
          <div className={BODY}>
            <Note show={form.fields.length === 0}>For what your company also records, such as an order number.</Note>
            <CustomFieldsEditor fields={form.fields} onChange={(fields) => set({ fields })} errors={errors} layoutOnly={template} />
          </div>
        </Panel>

        {form.sections.map((section) => {
          const change = (part: Partial<typeof section>) => {
            set({ sections: form.sections.map((other) => (other.id === section.id ? { ...other, ...part } : other)) });
            setErrors(({ [section.id]: _name, ...rest }) => rest);
          };
          return (
            <Panel key={section.id} title={section.label || "New section"} aside={<RemoveButton label={`section ${section.label}`} onClick={() => set({ sections: form.sections.filter((other) => other.id !== section.id) })} />}>
              <div className={BODY}>
                <Field label="Section name" error={errors[section.id]}>
                  {(control) => <Input {...control} value={section.label} onChange={(event) => change({ label: event.target.value })} className="shadow-none" />}
                </Field>
                <CustomFieldsEditor fields={section.fields} onChange={(fields) => change({ fields })} errors={errors} layoutOnly={template} />
              </div>
            </Panel>
          );
        })}
        <Button type="button" variant="outline" className="self-start shadow-none" onClick={() => set({ sections: [...form.sections, { id: newId("section"), label: "", fields: [] }] })}>Add a section of fields</Button>

        <Panel title="Modules">
          <div className={BODY}>
            <Note show={form.modules.length === 0}>The larger parts of the work, each with its own smaller parts.</Note>
            <ModulesInput value={form.modules} onChange={(modules) => set({ modules })} />
          </div>
        </Panel>

        <Panel title="Checklist">
          <div className={BODY}>
            <Note show={form.checklist.length === 0}>Small things to tick off. Work for a person is better as a task.</Note>
            <ChecklistInput tickable={!template} value={form.checklist} onChange={(checklist) => set({ checklist })} placeholder="Add an item" />
          </div>
        </Panel>

        <div className="sticky bottom-0 z-10 -mx-4 -mb-8 flex justify-end gap-2 border-t bg-background px-4 py-3 md:mx-0 md:px-0">
          <Button type="button" variant="outline" disabled={saving} onClick={() => leave(onCancel)}>Cancel</Button>
          <Button type="submit" disabled={saving}>{saving ? "Saving…" : saveLabel}</Button>
        </div>
      </form>
    </Page>
  );
}

const fieldIds = (form: ProjectForm) => [...form.fields, ...form.sections.flatMap((section) => section.fields)].map((field) => field.id);

function Note({ show, children }: { show: boolean; children: ReactNode }) {
  return show ? <p className="text-sm text-muted-foreground">{children}</p> : null;
}

function Retry({ onClick }: { onClick: () => void }) {
  return <Button type="button" variant="link" className="h-auto p-0 text-sm" onClick={onClick}>Try again</Button>;
}

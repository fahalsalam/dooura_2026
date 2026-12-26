import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { AppWindow, Check, Globe, Pencil, Plus, Search, Tags, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dot, Message, Panel, errorText } from "@/components/page/Page";
import { formatDuration } from "@/lib/formatDuration";
import { cn } from "@/lib/utils";
import { IconChip } from "@/pages/AdminDashboard/components/CompanyDashboardPanels";
import {
  deleteCategory,
  deleteRule,
  getAppsList,
  getProductivityRules,
  getSitesList,
  saveCategory,
  saveRule,
  type LocalRange,
  type Productivity,
  type ProductivityCategory,
  type ProductivityRule,
  type Rating,
  type RuleKind,
} from "@/services/employeeActivity";
import { RATING } from "./EmployeeActivityPage";

const COLORS = ["#10b981", "#3b82f6", "#06b6d4", "#6366f1", "#8b5cf6", "#ec4899", "#f43f5e", "#ef4444", "#f97316", "#f59e0b", "#0ea5e9", "#64748b"];
const RATINGS: Rating[] = [2, 1, 0];
const UNRATED_SHOWN = 8;
/** Everything a rule change can alter on the other monitoring screens. */
const AFFECTED = ["agent-productivity", "agent-rules", "agent-apps", "agent-sites", "monitoring-overview", "employee-activity"];

type Confirm = { category: ProductivityCategory } | { rule: ProductivityRule } | null;

export function RulesView({ data, range }: { data: Productivity; range: LocalRange }) {
  const client = useQueryClient();
  const rules = useQuery(["agent-rules"], getProductivityRules, { staleTime: 60 * 1000 });
  const [selected, setSelected] = useState<number | "all">("all");
  const [kind, setKind] = useState<RuleKind | "all">("all");
  const [text, setText] = useState("");
  const [categoryForm, setCategoryForm] = useState<{ category?: ProductivityCategory } | null>(null);
  const [ruleForm, setRuleForm] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);

  const done = (message: string) => () => {
    toast.success(message);
    return Promise.all(AFFECTED.map((key) => client.invalidateQueries(key)));
  };
  const failed = (error: unknown) => void toast.error(errorText(error));
  const assign = useMutation(saveRule, { onSuccess: done("Rule saved"), onError: failed });
  const removeRule = useMutation(deleteRule, { onSuccess: done("Rule removed"), onError: failed, onSettled: () => setConfirm(null) });
  const removeCategory = useMutation(deleteCategory, {
    onSuccess: done("Category removed"),
    onError: failed,
    onSettled: () => { setConfirm(null); setSelected("all"); },
  });

  const categories = data.categories;
  const current = selected === "all" ? undefined : categories.find((category) => category.id === selected);
  const needle = text.trim().toLowerCase();
  const shown = (rules.data ?? []).filter(
    (rule) => (!current || rule.categoryId === current.id) && (kind === "all" || rule.kind === kind) && (!needle || rule.pattern.includes(needle))
  );

  return (
    <>
      <Unrated range={range} categories={categories} busy={assign.isLoading} onAssign={(entry, categoryId) => assign.mutate({ ...entry, categoryId })} />

      <div className="grid items-start gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
        <Panel
          title="Categories"
          icon={<IconChip icon={Tags} tone="violet" />}
          aside={<Button variant="outline" size="sm" className="h-8 gap-1.5 shadow-none" onClick={() => setCategoryForm({})}><Plus className="h-4 w-4" aria-hidden />Add</Button>}
        >
          <ul className="px-2 pb-2">
            <li>
              <button type="button" onClick={() => setSelected("all")} aria-pressed={selected === "all"} className={cn(categoryRow, selected === "all" && "bg-selected")}>
                <span className="flex-1 font-medium">All categories</span>
                <span className="tabular-nums text-muted-foreground">{rules.data?.length ?? "–"} rules</span>
              </button>
            </li>
            {categories.map((category) => (
              <li key={category.id} className="group relative">
                <button type="button" onClick={() => setSelected(category.id)} aria-pressed={selected === category.id} className={cn(categoryRow, "pr-[76px]", selected === category.id && "bg-selected")}>
                  <span aria-hidden className="h-3 w-3 shrink-0 rounded-[3px]" style={{ background: category.color }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{category.name}</span>
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Dot className={RATING[category.rating].bar} />
                      {RATING[category.rating].label}, {category.appRules + category.siteRules} {category.appRules + category.siteRules === 1 ? "rule" : "rules"}
                      {category.activeSeconds > 0 && `, ${formatDuration(category.activeSeconds)}`}
                    </span>
                  </span>
                </button>
                <span className="absolute right-1.5 top-1/2 flex -translate-y-1/2">
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" aria-label={`Change ${category.name}`} onClick={() => setCategoryForm({ category })}><Pencil className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" aria-label={`Remove ${category.name}`} onClick={() => setConfirm({ category })}><Trash2 className="h-4 w-4" /></Button>
                </span>
              </li>
            ))}
          </ul>
          {categories.length === 0 && <p className="px-[18px] pb-5 text-sm text-muted-foreground">No categories yet. Add one to start rating programs and websites.</p>}
        </Panel>

        <Panel
          title={current ? `Rules in ${current.name}` : "Rules"}
          aside={
            <div className="flex flex-wrap items-center gap-2">
              <Tabs value={kind} onValueChange={(value) => setKind(value as RuleKind | "all")}>
                <TabsList className="h-9">
                  <TabsTrigger value="all">All</TabsTrigger>
                  <TabsTrigger value="app" className="gap-1.5"><AppWindow className="h-4 w-4" aria-hidden />Programs</TabsTrigger>
                  <TabsTrigger value="site" className="gap-1.5"><Globe className="h-4 w-4" aria-hidden />Websites</TabsTrigger>
                </TabsList>
              </Tabs>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input value={text} onChange={(event) => setText(event.target.value)} placeholder="Find a rule" aria-label="Find a rule" className="h-9 w-44 pl-8 shadow-none" />
              </div>
              <Button size="sm" className="h-9 gap-1.5" disabled={categories.length === 0} onClick={() => setRuleForm(true)}><Plus className="h-4 w-4" aria-hidden />Add rule</Button>
            </div>
          }
        >
          {rules.error ? (
            <Message title="The rules could not be loaded" description={errorText(rules.error)} action={{ label: "Try again", onClick: () => void rules.refetch() }} />
          ) : !rules.data ? (
            <div className="space-y-3 px-[18px] pb-4">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-9 w-full" />)}</div>
          ) : shown.length === 0 ? (
            <p className="px-[18px] pb-5 pt-2 text-sm text-muted-foreground">
              {rules.data.length === 0 ? "No rules yet. Add one, or rate a program from the list above." : current && !needle && kind === "all" ? `Nothing is in ${current.name} yet.` : "No rules match."}
            </p>
          ) : (
            <Table className="min-w-[560px]">
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-[18px]">Program or website</TableHead>
                  <TableHead className="w-56">Category</TableHead>
                  <TableHead className="w-14 pr-[18px]"><span className="sr-only">Remove</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((rule) => (
                  <TableRow key={rule.id}>
                    <TableCell className="pl-[18px]">
                      <span className="flex min-w-0 items-center gap-2.5">
                        <KindIcon kind={rule.kind} />
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{rule.pattern}</span>
                          <span className="block text-xs text-muted-foreground">{rule.kind === "app" ? "Program" : "Website, with its subdomains"}</span>
                        </span>
                      </span>
                    </TableCell>
                    <TableCell>
                      <CategorySelect
                        categories={categories}
                        value={rule.categoryId}
                        disabled={assign.isLoading}
                        label={`Category for ${rule.pattern}`}
                        onChange={(categoryId) => categoryId !== rule.categoryId && assign.mutate({ kind: rule.kind, pattern: rule.pattern, categoryId })}
                      />
                    </TableCell>
                    <TableCell className="pr-[18px] text-right">
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" aria-label={`Remove the rule for ${rule.pattern}`} onClick={() => setConfirm({ rule })}><Trash2 className="h-4 w-4" /></Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>
      </div>

      {categoryForm && (
        <CategoryDialog
          category={categoryForm.category}
          onClose={() => setCategoryForm(null)}
          onSaved={() => { setCategoryForm(null); void done(categoryForm.category ? "Category saved" : "Category added")(); }}
        />
      )}
      {ruleForm && (
        <RuleDialog
          categories={categories}
          initialCategory={current?.id}
          onClose={() => setRuleForm(false)}
          onSaved={() => { setRuleForm(false); void done("Rule saved")(); }}
        />
      )}
      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(open) => !open && setConfirm(null)}
        destructive
        loading={removeRule.isLoading || removeCategory.isLoading}
        confirmLabel="Remove"
        title={confirm && "category" in confirm ? `Remove the category ${confirm.category.name}?` : confirm ? `Remove the rule for ${confirm.rule.pattern}?` : ""}
        description={
          confirm && "category" in confirm
            ? `Its ${confirm.category.appRules + confirm.category.siteRules} rules are removed with it. The programs and websites they covered go back to "No rule yet" and count as neutral.`
            : "It goes back to \"No rule yet\" and counts as neutral."
        }
        onConfirm={() => {
          if (!confirm) return;
          if ("category" in confirm) removeCategory.mutate(confirm.category.id);
          else removeRule.mutate(confirm.rule.id);
        }}
      />
    </>
  );
}

const categoryRow = "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const KindIcon = ({ kind }: { kind: RuleKind }) =>
  kind === "app" ? (
    <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-violet-500/15 text-violet-600 dark:text-violet-400"><AppWindow className="h-4 w-4" /></span>
  ) : (
    <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-cyan-500/15 text-cyan-600 dark:text-cyan-400"><Globe className="h-4 w-4" /></span>
  );

function CategorySelect({ categories, value, onChange, disabled, label, placeholder = "Choose a category", id }: {
  categories: ProductivityCategory[];
  value?: number;
  onChange: (categoryId: number) => void;
  disabled?: boolean;
  label?: string;
  placeholder?: string;
  id?: string;
}) {
  return (
    <Select value={value != null ? String(value) : ""} onValueChange={(next) => onChange(Number(next))} disabled={disabled}>
      <SelectTrigger id={id} className="h-9 w-full shadow-none" aria-label={label}><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent>
        {categories.map((category) => (
          <SelectItem key={category.id} value={String(category.id)}>
            <span className="flex items-center gap-2">
              <Dot className={RATING[category.rating].bar} />
              {category.name}
              <span className="text-xs text-muted-foreground">{RATING[category.rating].label}</span>
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/* ---------- Programs and websites nobody has rated ---------- */

interface UnratedEntry {
  kind: RuleKind;
  pattern: string;
  name: string;
  icon: string | null;
  amount: string;
}

function Unrated({ range, categories, busy, onAssign }: {
  range: LocalRange;
  categories: ProductivityCategory[];
  busy: boolean;
  onAssign: (entry: { kind: RuleKind; pattern: string }, categoryId: number) => void;
}) {
  const apps = useQuery(["agent-apps", range.from, range.to], () => getAppsList(range), { keepPreviousData: true, staleTime: 60 * 1000 });
  const sites = useQuery(["agent-sites", range.from, range.to], () => getSitesList(range), { keepPreviousData: true, staleTime: 60 * 1000 });
  const [all, setAll] = useState(false);
  const entries: UnratedEntry[] = useMemo(
    () => [
      ...(apps.data ?? []).filter((app) => !app.hasRule && app.executable).map((app) => ({
        kind: "app" as const, pattern: app.executable.toLowerCase(), name: app.name, icon: app.icon, amount: formatDuration(app.activeSeconds),
      })),
      ...(sites.data ?? []).filter((site) => !site.hasRule && site.domain.includes(".")).map((site) => ({
        kind: "site" as const, pattern: site.domain, name: site.domain, icon: null, amount: `${site.visits} ${site.visits === 1 ? "visit" : "visits"}`,
      })),
    ],
    [apps.data, sites.data]
  );
  const loading = !apps.data || !sites.data;
  const shown = all ? entries : entries.slice(0, UNRATED_SHOWN);

  return (
    <Panel
      title="Used in this period, with no rule yet"
      icon={<IconChip icon={Tags} tone="orange" />}
      aside={!loading && entries.length > 0 ? <span className="text-sm text-muted-foreground">{entries.length} to rate, most used first</span> : undefined}
    >
      {apps.error || sites.error ? (
        <Message title="This list could not be loaded" description={errorText(apps.error ?? sites.error)} action={{ label: "Try again", onClick: () => { void apps.refetch(); void sites.refetch(); } }} />
      ) : loading ? (
        <div className="grid gap-3 px-[18px] pb-4 md:grid-cols-2">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-11 w-full" />)}</div>
      ) : entries.length === 0 ? (
        <p className="flex items-center gap-2 px-[18px] pb-5 pt-1 text-sm text-muted-foreground"><Check className="h-4 w-4 text-success" aria-hidden />Every program and website used in this period has a rule.</p>
      ) : categories.length === 0 ? (
        <p className="px-[18px] pb-5 pt-1 text-sm text-muted-foreground">Add a category below, then rate these {entries.length} programs and websites.</p>
      ) : (
        <>
          <ul className="grid gap-x-6 px-[18px] pb-2 md:grid-cols-2">
            {shown.map((entry) => (
              <li key={`${entry.kind}:${entry.pattern}`} className="flex items-center gap-3 border-b py-2">
                {entry.icon ? <img src={entry.icon} alt="" className="h-7 w-7 shrink-0 object-contain" /> : <KindIcon kind={entry.kind} />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{entry.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{entry.kind === "app" ? `${entry.pattern}, ` : ""}{entry.amount}</span>
                </span>
                <span className="w-44 shrink-0">
                  <CategorySelect categories={categories} disabled={busy} label={`Category for ${entry.name}`} onChange={(categoryId) => onAssign(entry, categoryId)} />
                </span>
              </li>
            ))}
          </ul>
          {entries.length > UNRATED_SHOWN && (
            <div className="px-[18px] pb-3">
              <Button variant="ghost" size="sm" className="h-8 px-2 text-sm text-brand-ink" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${entries.length}`}</Button>
            </div>
          )}
        </>
      )}
    </Panel>
  );
}

/* ---------- Dialogs ---------- */

function CategoryDialog({ category, onClose, onSaved }: { category?: ProductivityCategory; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(category?.name ?? "");
  const [rating, setRating] = useState<Rating>(category?.rating ?? 2);
  const [color, setColor] = useState(category?.color ?? COLORS[0]);
  const save = useMutation(saveCategory, { onSuccess: onSaved });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (name.trim()) save.mutate({ id: category?.id, name: name.trim(), rating, color });
  };
  return (
    <Dialog open onOpenChange={(open) => !open && !save.isLoading && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{category ? "Change category" : "Add category"}</DialogTitle>
            <DialogDescription>The rating applies to every program and website in the category.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor="category-name">Name</Label>
            <Input id="category-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={100} autoFocus required />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="category-rating">Rating</Label>
            <Select value={String(rating)} onValueChange={(value) => setRating(Number(value) as Rating)}>
              <SelectTrigger id="category-rating" className="shadow-none"><SelectValue /></SelectTrigger>
              <SelectContent>
                {RATINGS.map((value) => (
                  <SelectItem key={value} value={String(value)}><span className="flex items-center gap-2"><Dot className={RATING[value].bar} />{RATING[value].label}</span></SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <fieldset className="grid gap-1.5">
            <legend className="mb-1.5 text-sm font-medium leading-none">Colour</legend>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setColor(value)}
                  aria-label={`Colour ${value}`}
                  aria-pressed={color.toLowerCase() === value}
                  className={cn("flex h-7 w-7 items-center justify-center rounded-md text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2", color.toLowerCase() === value && "ring-2 ring-foreground ring-offset-2 ring-offset-background")}
                  style={{ background: value }}
                >
                  {color.toLowerCase() === value && <Check className="h-4 w-4" aria-hidden />}
                </button>
              ))}
            </div>
          </fieldset>
          {save.error != null && <p role="alert" className="text-sm text-destructive">{errorText(save.error)}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={save.isLoading}>Cancel</Button>
            <Button type="submit" disabled={save.isLoading || !name.trim()}>{category ? "Save category" : "Add category"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RuleDialog({ categories, initialCategory, onClose, onSaved }: { categories: ProductivityCategory[]; initialCategory?: number; onClose: () => void; onSaved: () => void }) {
  const [kind, setKind] = useState<RuleKind>("app");
  const [pattern, setPattern] = useState("");
  const [categoryId, setCategoryId] = useState<number | undefined>(initialCategory);
  const save = useMutation(saveRule, { onSuccess: onSaved });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (pattern.trim() && categoryId != null) save.mutate({ kind, pattern: pattern.trim(), categoryId });
  };
  return (
    <Dialog open onOpenChange={(open) => !open && !save.isLoading && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Add rule</DialogTitle>
            <DialogDescription>Put a program or website in a category. If it already has a rule, it moves to this category.</DialogDescription>
          </DialogHeader>
          <Tabs value={kind} onValueChange={(value) => setKind(value as RuleKind)}>
            <TabsList className="grid h-9 w-full grid-cols-2">
              <TabsTrigger value="app" className="gap-1.5"><AppWindow className="h-4 w-4" aria-hidden />Program</TabsTrigger>
              <TabsTrigger value="site" className="gap-1.5"><Globe className="h-4 w-4" aria-hidden />Website</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="grid gap-1.5">
            <Label htmlFor="rule-pattern">{kind === "app" ? "Program file name" : "Website domain"}</Label>
            <Input id="rule-pattern" value={pattern} onChange={(event) => setPattern(event.target.value)} placeholder={kind === "app" ? "excel.exe" : "example.com"} maxLength={255} autoFocus required />
            <p className="text-xs text-muted-foreground">
              {kind === "app" ? "The file name as the agent reports it, shown under each program's name." : "Covers the domain and its subdomains. A pasted address is cut down to its domain."}
            </p>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="rule-category">Category</Label>
            <CategorySelect id="rule-category" categories={categories} value={categoryId} onChange={setCategoryId} />
          </div>
          {save.error != null && <p role="alert" className="text-sm text-destructive">{errorText(save.error)}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={save.isLoading}>Cancel</Button>
            <Button type="submit" disabled={save.isLoading || !pattern.trim() || categoryId == null}>Add rule</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

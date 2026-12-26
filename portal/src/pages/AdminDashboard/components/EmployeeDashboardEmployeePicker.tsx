import { useMemo, useState } from "react";
import { Search, Check, ChevronsUpDown, UserRound } from "lucide-react";

import { useEmployeesQuery } from "@/renderer/features/employee/api/hooks";
import type { Employee } from "@/renderer/features/employee/pages/employee-management/types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

type Props = {
  value: number | null;
  onChange: (userId: number | null) => void;
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function EmployeeAvatar({
  employee,
  className,
}: {
  employee?: Employee;
  className?: string;
}) {
  if (!employee) {
    return (
      <span
        className={`flex items-center justify-center rounded-full bg-primary/10 text-primary ${className ?? ""}`}
      >
        <UserRound className="h-3.5 w-3.5" />
      </span>
    );
  }
  return (
    <Avatar className={className}>
      {employee.avatar && <AvatarImage src={employee.avatar} alt={employee.name} />}
      <AvatarFallback className="bg-primary/10 text-primary text-[10px] font-semibold">
        {initials(employee.name)}
      </AvatarFallback>
    </Avatar>
  );
}

export function EmployeeDashboardEmployeePicker({ value, onChange }: Props) {
  const employeesQuery = useEmployeesQuery();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const employees = useMemo(() => {
    const list = employeesQuery.data ?? [];
    return [...list].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
    );
  }, [employeesQuery.data]);

  const selected = value == null ? undefined : employees.find((e) => e.id === value);

  const q = query.trim().toLowerCase();
  const filtered = q
    ? employees.filter(
        (e) =>
          e.name.toLowerCase().includes(q) ||
          e.email?.toLowerCase().includes(q) ||
          e.position?.toLowerCase().includes(q) ||
          e.department?.toLowerCase().includes(q)
      )
    : employees;

  const pick = (id: number | null) => {
    onChange(id);
    setOpen(false);
    setQuery("");
  };

  const triggerLabel = selected ? selected.name : "My account";

  return (
    <div className="flex items-center gap-2 shrink-0">
      <span className="text-xs font-medium text-muted-foreground whitespace-nowrap">
        Employee
      </span>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            disabled={employeesQuery.isLoading}
            className="flex h-9 w-[min(100vw-9rem,240px)] items-center gap-2 rounded-lg border border-border bg-background px-2 text-left text-xs transition-colors hover:bg-accent disabled:opacity-60 sm:w-60"
          >
            <EmployeeAvatar employee={selected} className="h-6 w-6" />
            <span className="min-w-0 flex-1 truncate font-medium text-foreground">
              {employeesQuery.isLoading ? (
                <span className="skeleton-shimmer inline-block h-3 w-24 rounded-full align-middle" />
              ) : (
                triggerLabel
              )}
            </span>
            <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          </button>
        </PopoverTrigger>

        <PopoverContent
          align="end"
          className="w-[min(100vw-2rem,20rem)] p-0"
          sideOffset={6}
        >
          {/* Search */}
          <div className="border-b border-border p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search employee…"
                className="search-field h-8 w-full rounded-md border border-input bg-background pl-8 pr-2 text-xs outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>

          {/* List */}
          <div className="max-h-72 overflow-y-auto p-1">
            {/* My account (self) */}
            {!q && (
              <button
                type="button"
                onClick={() => pick(null)}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-accent"
              >
                <EmployeeAvatar className="h-6 w-6" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-foreground">
                    My account
                  </span>
                  <span className="block truncate text-[10px] text-muted-foreground">
                    Your own dashboard
                  </span>
                </span>
                {value == null && (
                  <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                )}
              </button>
            )}

            {!q && employees.length > 0 && (
              <div className="my-1 border-t border-border" />
            )}

            {filtered.map((e) => {
              const active = value === e.id;
              const sub = [e.position, e.department].filter(Boolean).join(" · ");
              return (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => pick(e.id)}
                  className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors ${
                    active ? "bg-accent" : "hover:bg-accent"
                  }`}
                >
                  <EmployeeAvatar employee={e} className="h-6 w-6" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-foreground">
                      {e.name}
                    </span>
                    {sub && (
                      <span className="block truncate text-[10px] text-muted-foreground">
                        {sub}
                      </span>
                    )}
                  </span>
                  {e.status && (
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        e.status === "active"
                          ? "bg-emerald-500"
                          : e.status === "on-leave"
                            ? "bg-amber-500"
                            : "bg-muted-foreground/40"
                      }`}
                      title={e.status}
                    />
                  )}
                  {active && (
                    <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                  )}
                </button>
              );
            })}

            {filtered.length === 0 && (
              <p className="px-2 py-6 text-center text-xs text-muted-foreground">
                No employee matches “{query}”.
              </p>
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}

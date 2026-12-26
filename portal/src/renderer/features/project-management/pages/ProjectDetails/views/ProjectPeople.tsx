import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { DataTable } from "@/components/page/DataTable";
import { Message, errorText } from "@/components/page/Page";
import { RowMenu } from "@/components/page/RowMenu";
import { isClosedStatus, normalizeTaskStatus } from "@/lib/taskStatus";
import { useCreateProjectUsersTeamsQuery, useProjectCollaboratorsQuery, useProjectPeopleMutation } from "../../../api/hooks";
import { useProject } from "../../ProjectDetails";
import type { TeamMember } from "../types";

export default function ProjectPeople() {
  const { project, board, canEditProject } = useProject();
  const query = useProjectCollaboratorsQuery(project.id);
  const change = useProjectPeopleMutation(project.id);
  const [adding, setAdding] = useState(false);
  const people = useMemo(() => query.data ?? [], [query.data]);

  const work = useMemo(() => {
    const counts = new Map<string, { open: number; overdue: number }>();
    for (const task of board.tasks) {
      if (isClosedStatus(normalizeTaskStatus(task.rawStatus))) continue;
      for (const person of task.people) {
        const count = counts.get(person.id) ?? { open: 0, overdue: 0 };
        count.open += 1;
        if (task.overdue) count.overdue += 1;
        counts.set(person.id, count);
      }
    }
    return counts;
  }, [board.tasks]);

  const save = async (name: string, request: { add?: number; remove?: number }) => {
    try {
      await change.mutateAsync(request);
      toast.success(request.add ? `${name} added` : `${name} removed from the project`);
      setAdding(false);
    } catch (error) {
      toast.error(`${name} could not be ${request.add ? "added" : "removed"}`, { description: errorText(error) });
    }
  };

  const columns = useMemo<ColumnDef<TeamMember>[]>(
    () => [
      { id: "name", accessorFn: (person) => person.name.toLowerCase(), header: "Name", meta: { className: "max-w-0 w-[28%] truncate font-medium" }, cell: ({ row }) => row.original.name },
      { id: "email", accessorFn: (person) => person.email, sortUndefined: "last", header: "Email", meta: { className: "max-w-0 w-[32%] truncate" }, cell: ({ row }) => row.original.email ?? "–" },
      {
        id: "team",
        accessorFn: (person) => person.team ?? "",
        header: "Added",
        cell: ({ row }) => (row.original.team ? `With ${row.original.team}` : "Individually"),
      },
      {
        id: "tasks",
        accessorFn: (person) => work.get(person.id)?.open ?? 0,
        header: "Open tasks",
        meta: { className: "whitespace-nowrap tabular-nums" },
        cell: ({ row }) => {
          const count = work.get(row.original.id);
          return (
            <>
              {count?.open ?? 0}
              {!!count?.overdue && <span className="text-destructive">, {count.overdue} overdue</span>}
            </>
          );
        },
      },
      {
        id: "actions",
        enableSorting: false,
        header: () => <span className="sr-only">Actions</span>,
        meta: { className: "w-12" },
        cell: ({ row: { original: person } }) =>
          canEditProject && !person.team && (
            <RowMenu label={person.name}>
              <DropdownMenuItem onSelect={() => void save(person.name, { remove: Number(person.id) })}>Remove from project</DropdownMenuItem>
            </RowMenu>
          ),
      },
    ],
    // save only wraps a mutation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [work, canEditProject]
  );

  if (query.isLoading) return <Skeleton className="h-72 w-full rounded-lg" />;
  return (
    <>
      {query.error || people.length === 0 ? (
        <div className="rounded-lg border bg-card">
          {query.error ? (
            <Message title="People could not be loaded" description={errorText(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} />
          ) : (
            <Message
              title="Nobody is on this project yet"
              description="People you add are invited to its meetings."
              action={canEditProject ? { label: "Add person", onClick: () => setAdding(true) } : undefined}
            />
          )}
        </div>
      ) : (
        <>
          <div className="flex min-h-9 items-center gap-2">
            <span className="text-sm text-muted-foreground">{people.length} {people.length === 1 ? "person" : "people"}</span>
            {canEditProject && <Button variant="outline" className="ml-auto shadow-none" onClick={() => setAdding(true)}>Add person</Button>}
          </div>
          <DataTable label="People on this project" columns={columns} data={people} getRowId={(person) => person.id} initialSorting={[{ id: "name", desc: false }]} minWidth={760} />
        </>
      )}
      {adding && (
        <AddPerson
          taken={people.filter((person) => !person.team).map((person) => person.id)}
          saving={change.isLoading}
          onAdd={(id, name) => void save(name, { add: id })}
          onClose={() => setAdding(false)}
        />
      )}
    </>
  );
}

function AddPerson({ taken, saving, onAdd, onClose }: { taken: string[]; saving: boolean; onAdd: (id: number, name: string) => void; onClose: () => void }) {
  const query = useCreateProjectUsersTeamsQuery();
  const others = (query.data?.users ?? []).filter((user) => user.id && !taken.includes(user.id)).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add person</DialogTitle>
          <DialogDescription>Choose someone from the company.</DialogDescription>
        </DialogHeader>
        {query.isLoading ? (
          <Skeleton className="h-48 w-full" />
        ) : query.error ? (
          <Message title="People could not be loaded" action={{ label: "Try again", onClick: () => void query.refetch() }} />
        ) : (
          <Command className="rounded-md border">
            <CommandInput autoFocus placeholder="Search by name" />
            <CommandList>
              <CommandEmpty>{others.length === 0 ? "Everyone is already on this project." : "Nobody has that name."}</CommandEmpty>
              {others.map((user) => (
                <CommandItem key={user.id} value={`${user.name} ${user.id}`} disabled={saving} onSelect={() => onAdd(Number(user.id), user.name)}>{user.name}</CommandItem>
              ))}
            </CommandList>
          </Command>
        )}
      </DialogContent>
    </Dialog>
  );
}

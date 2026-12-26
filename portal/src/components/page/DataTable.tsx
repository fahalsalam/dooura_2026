import { useEffect, useState } from "react";
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type RowData,
  type RowSelectionState,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    /** Applied to the header and the cells: width, alignment. */
    className?: string;
  }
}

const DENSITY_KEY = "dooura:table-density";

/** Compact or comfortable rows; one choice for all tables, remembered on this computer. */
export function useTableDensity() {
  const [compact, setCompact] = useState(() => localStorage.getItem(DENSITY_KEY) === "compact");
  const toggle = () =>
    setCompact((value) => {
      localStorage.setItem(DENSITY_KEY, value ? "comfortable" : "compact");
      return !value;
    });
  return { compact, toggle, label: compact ? "Comfortable rows" : "Compact rows" };
}

interface DataTableProps<T> {
  label: string;
  columns: ColumnDef<T>[];
  data: T[];
  getRowId: (row: T) => string;
  initialSorting?: SortingState;
  /** Pass both to show checkboxes. */
  selection?: RowSelectionState;
  onSelectionChange?: (selection: RowSelectionState) => void;
  canSelect?: (row: T) => boolean;
  rowLabel?: (row: T) => string;
  onRowClick?: (row: T) => void;
  activeId?: string | null;
  compact?: boolean;
  pageSize?: number;
  minWidth?: number;
}

/** shadcn Table driven by TanStack: sorting, selection and paging for every list screen. */
export function DataTable<T>({
  label,
  columns,
  data,
  getRowId,
  initialSorting = [],
  selection,
  onSelectionChange,
  canSelect,
  rowLabel,
  onRowClick,
  activeId,
  compact,
  pageSize = 50,
  minWidth = 820,
}: DataTableProps<T>) {
  const [sorting, setSorting] = useState<SortingState>(initialSorting);
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize });
  const selectable = !!selection && !!onSelectionChange;

  const table = useReactTable({
    data,
    columns,
    getRowId,
    state: { sorting, pagination, rowSelection: selection ?? {} },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    autoResetPageIndex: false,
    enableRowSelection: (row) => selectable && (canSelect?.(row.original) ?? true),
    onRowSelectionChange: (updater) =>
      onSelectionChange?.(typeof updater === "function" ? updater(selection ?? {}) : updater),
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  // Filtering can leave the current page past the end.
  const pageCount = table.getPageCount();
  useEffect(() => {
    if (pagination.pageIndex > 0 && pagination.pageIndex >= pageCount) {
      setPagination((value) => ({ ...value, pageIndex: Math.max(0, pageCount - 1) }));
    }
  }, [pageCount, pagination.pageIndex]);

  const rows = table.getRowModel().rows;
  const first = pagination.pageIndex * pageSize + 1;

  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      <Table aria-label={label} style={{ minWidth }}>
        <TableHeader>
          {table.getHeaderGroups().map((group) => (
            <TableRow key={group.id}>
              {selectable && (
                <TableHead className="w-10 pl-4">
                  <Checkbox
                    className="block"
                    aria-label="Select all on this page"
                    checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && "indeterminate")}
                    onCheckedChange={(value) => table.toggleAllPageRowsSelected(value === true)}
                  />
                </TableHead>
              )}
              {group.headers.map((header) => {
                const sorted = header.column.getIsSorted();
                const content = flexRender(header.column.columnDef.header, header.getContext());
                return (
                  <TableHead
                    key={header.id}
                    className={cn(header.column.columnDef.meta?.className)}
                    aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined}
                  >
                    {header.column.getCanSort() ? (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className="inline-flex items-center gap-1 rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {content}
                        {sorted === "asc" && <ArrowUp className="h-3.5 w-3.5" />}
                        {sorted === "desc" && <ArrowDown className="h-3.5 w-3.5" />}
                      </button>
                    ) : (
                      content
                    )}
                  </TableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow
              key={row.id}
              data-state={row.getIsSelected() || row.id === activeId ? "selected" : undefined}
              className={cn(onRowClick && "cursor-pointer")}
              onClick={onRowClick ? () => onRowClick(row.original) : undefined}
            >
              {selectable && (
                <TableCell className={cn("w-10 py-0 pl-4", compact ? "h-[34px]" : "h-[46px]")} onClick={(event) => event.stopPropagation()}>
                  <Checkbox
                    className="block"
                    aria-label={`Select ${rowLabel?.(row.original) ?? "row"}`}
                    disabled={!row.getCanSelect()}
                    checked={row.getIsSelected()}
                    onCheckedChange={(value) => row.toggleSelected(value === true)}
                  />
                </TableCell>
              )}
              {row.getVisibleCells().map((cell) => (
                <TableCell key={cell.id} className={cn("py-0", compact ? "h-[34px]" : "h-[46px]", cell.column.columnDef.meta?.className)}>
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {pageCount > 1 && (
        <div className="flex items-center justify-between gap-3 border-t px-4 py-2 text-sm text-muted-foreground">
          <span>
            {first} to {first + rows.length - 1} of {data.length}
          </span>
          <span className="flex gap-2">
            <Button variant="outline" size="sm" className="text-sm" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}>
              Previous
            </Button>
            <Button variant="outline" size="sm" className="text-sm" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}>
              Next
            </Button>
          </span>
        </div>
      )}
    </div>
  );
}

/** The cell that opens a row: a real button, so it works from the keyboard. */
export function RowLink({ children, note, onClick }: { children: string; note?: string; onClick: () => void }) {
  return (
    <span className="flex min-w-0 items-baseline gap-2">
      <button
        type="button"
        title={children}
        onClick={(event) => {
          event.stopPropagation();
          onClick();
        }}
        className="truncate rounded-sm text-left font-medium hover:text-brand-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {children}
      </button>
      {note && <span className="shrink-0 text-[13px] text-muted-foreground">{note}</span>}
    </span>
  );
}

import { Button } from "@/components/ui/button";
import { useCurrency } from "@/lib/currency";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Eye,
  Edit,
  Trash2,
  Mail,
  Building2,
  Briefcase,
  Calendar,
  Settings,
  Users2,
  MoreVertical,
  Wallet,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Employee } from "../types";
import { getStatusConfig, formatDate } from "../utils";
import { EmployeePositionLabel } from "./EmployeePositionLabel";

/** Column ids for visibility control. Actions is always shown. */
export const EMPLOYEE_TABLE_COLUMNS = [
  { id: "employee", label: "Employee" },
  { id: "department", label: "Department" },
  { id: "team", label: "Team" },
  { id: "position", label: "Position" },
  { id: "status", label: "Status" },
  { id: "hireDate", label: "Hire Date" },
  { id: "activeTasks", label: "Active Tasks" },
  { id: "rate", label: "Hourly Rate" },
] as const;

export const DEFAULT_VISIBLE_COLUMNS: Record<string, boolean> =
  EMPLOYEE_TABLE_COLUMNS.reduce((acc, col) => {
    acc[col.id] = true;
    return acc;
  }, {} as Record<string, boolean>);

export interface VisibleColumns {
  employee?: boolean;
  department?: boolean;
  team?: boolean;
  position?: boolean;
  status?: boolean;
  hireDate?: boolean;
  activeTasks?: boolean;
  rate?: boolean;
}

interface EmployeeTableProps {
  employees: Employee[];
  onEdit: (employee: Employee) => void;
  onDelete: (employee: Employee) => void;
  onViewReport?: (employee: Employee) => void;
  onSettings?: (employee: Employee) => void;
  visibleColumns?: VisibleColumns;
  /** When set, clicking the row (not the actions menu) opens e.g. details page */
  onRowClick?: (employee: Employee) => void;
}

export function EmployeeTable({
  employees,
  onEdit,
  onDelete,
  onViewReport,
  onSettings,
  visibleColumns: visibleColumnsProp,
  onRowClick,
}: EmployeeTableProps) {
  // Tenant currency from the shared company profile (was hardcoded USD).
  const { format: formatMoney } = useCurrency();
  const formatRate = (value: number | undefined) =>
    value == null ? "—" : formatMoney(value, { decimals: 0 });

  const visible = { ...DEFAULT_VISIBLE_COLUMNS, ...visibleColumnsProp };
  const show = (id: string) => visible[id] !== false;
  const colCount =
    1 + EMPLOYEE_TABLE_COLUMNS.filter((c) => show(c.id)).length;

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div className="h-full flex flex-col min-h-0 overflow-auto">
      <Table className="table-fixed w-full min-w-[800px] border-collapse">
        <TableHeader className="sticky top-0 z-40 bg-muted/80 backdrop-blur border-b">
          <TableRow className="border-b border-border bg-muted/50 hover:bg-muted/50">
            {show("employee") && (
              <TableHead className="w-[200px] min-w-[180px] font-medium whitespace-nowrap text-foreground text-xs px-4 py-3">
                Employee
              </TableHead>
            )}
            {show("department") && (
              <TableHead className="w-[120px] min-w-[100px] font-medium whitespace-nowrap text-foreground text-xs px-4 py-3">
                Department
              </TableHead>
            )}
            {show("team") && (
              <TableHead className="w-[130px] min-w-[100px] font-medium whitespace-nowrap text-foreground text-xs px-4 py-3">
                Team
              </TableHead>
            )}
            {show("position") && (
              <TableHead className="w-[140px] min-w-[100px] font-medium whitespace-nowrap text-foreground text-xs px-4 py-3">
                Position
              </TableHead>
            )}
            {show("status") && (
              <TableHead className="w-[100px] min-w-[80px] font-medium whitespace-nowrap text-foreground text-xs px-4 py-3">
                Status
              </TableHead>
            )}
            {show("hireDate") && (
              <TableHead className="w-[110px] min-w-[90px] font-medium whitespace-nowrap text-foreground text-xs px-4 py-3">
                Hire Date
              </TableHead>
            )}
            {show("activeTasks") && (
              <TableHead className="w-[90px] min-w-[70px] font-medium whitespace-nowrap text-foreground text-xs px-4 py-3">
                Active Tasks
              </TableHead>
            )}
            {show("rate") && (
              <TableHead className="w-[100px] min-w-[80px] font-medium whitespace-nowrap text-foreground text-xs px-4 py-3">
                Hourly Rate
              </TableHead>
            )}
            <TableHead className="w-[60px] min-w-[48px] text-right font-medium whitespace-nowrap text-foreground text-xs px-4 py-3">
              Actions
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {employees.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={colCount}
                className="text-center py-12 text-muted-foreground"
              >
                No employees found
              </TableCell>
            </TableRow>
          ) : (
            employees.map((employee) => {
              const statusConfig = getStatusConfig(employee.status);
              return (
                <TableRow
                  key={employee.id}
                  className={`border-b border-border hover:bg-muted/30 transition-colors ${onRowClick ? "cursor-pointer" : ""}`}
                  onClick={onRowClick ? () => onRowClick(employee) : undefined}
                >
                  {show("employee") && (
                    <TableCell className="px-4 py-3 align-middle">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar className="h-9 w-9 shrink-0">
                          <AvatarImage src={employee.avatar} />
                          <AvatarFallback className="text-xs">
                            {getInitials(employee.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="font-medium text-[13px] truncate">
                            {employee.name}
                          </div>
                          <div className="text-xs mt-0.5 text-muted-foreground truncate flex items-center gap-1">
                            <Mail className="h-3 w-3 shrink-0" />
                            <span className="truncate">{employee.email}</span>
                          </div>
                        </div>
                      </div>
                    </TableCell>
                  )}
                  {show("department") && (
                    <TableCell className="px-4 py-3 align-middle text-[13px]">
                      <div className="flex items-center gap-1.5">
                        <Building2 className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        <span className="truncate">{employee.department}</span>
                      </div>
                    </TableCell>
                  )}
                  {show("team") && (
                    <TableCell className="px-4 py-3 align-middle text-[13px]">
                      <div className="flex items-center gap-1.5">
                        <Users2 className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        <span className="truncate">{employee.team || "—"}</span>
                      </div>
                    </TableCell>
                  )}
                  {show("position") && (
                    <TableCell className="px-4 py-3 align-middle text-[13px]">
                      <div className="flex items-center gap-1.5">
                        <Briefcase className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        <EmployeePositionLabel
                          position={employee.position}
                          roleName={employee.roleName}
                          className="truncate"
                        />
                      </div>
                    </TableCell>
                  )}
                  {show("status") && (
                    <TableCell className="px-4 py-3 align-middle">
                      <Badge variant="secondary" className={statusConfig.bg}>
                        <span
                          className={`h-2 w-2 rounded-full ${statusConfig.dot} mr-2`}
                        />
                        {statusConfig.label}
                      </Badge>
                    </TableCell>
                  )}
                  {show("hireDate") && (
                    <TableCell className="px-4 py-3 align-middle text-xs text-muted-foreground">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 shrink-0" />
                        {formatDate(new Date(employee.hireDate))}
                      </div>
                    </TableCell>
                  )}
                  {show("activeTasks") && (
                    <TableCell className="px-4 py-3 align-middle text-sm font-medium">
                      {employee.activeTasks ?? 0}
                    </TableCell>
                  )}
                  {show("rate") && (
                    <TableCell className="px-4 py-3 align-middle text-[13px]">
                      <div className="flex items-center gap-1.5">
                        <Wallet className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        {formatRate(employee.hourlyRate)}
                      </div>
                    </TableCell>
                  )}
                  <TableCell className="px-4 py-3 text-right align-middle" onClick={(e) => e.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <MoreVertical className="h-4 w-4 text-muted-foreground" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {onViewReport && (
                          <DropdownMenuItem
                            onClick={() => onViewReport(employee)}
                          >
                            <Eye className="h-4 w-4 mr-2" />
                            View Report
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem onClick={() => onEdit(employee)}>
                          <Edit className="h-4 w-4 mr-2" />
                          Edit
                        </DropdownMenuItem>
                        {onSettings && (
                          <DropdownMenuItem
                            onClick={() => onSettings(employee)}
                          >
                            <Settings className="h-4 w-4 mr-2" />
                            Settings
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={() => onDelete(employee)}
                          className="text-destructive focus:text-destructive"
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </div>
  );
}

export default EmployeeTable;

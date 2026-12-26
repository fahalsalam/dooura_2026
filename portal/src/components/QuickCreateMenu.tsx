import { useEffect, useState } from "react";
import { CalendarPlus, ListTodo, Plus, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAppSelector } from "@/store/hooks";
import { selectIsAdmin } from "@/store/authSlice";
import { useQuickCreate, type QuickCreateKind } from "@/store/quickCreateStore";
import { TaskDialog } from "@/renderer/features/task/pages/task-form/TaskDialog";
import { CreateEmployeeDialog } from "@/renderer/features/employee/pages/employee-management/components/CreateEmployeeDialog";
import { useCreateEmployeeMutation, useEmployeesQuery, useTeamsQuery } from "@/renderer/features/employee/api/hooks";
import { useAdminDepartments } from "@/hooks/useAdminDepartments";
import { buildErrorMessage } from "@/renderer/features/employee/pages/employee-management/utils";
import type { Employee } from "@/renderer/features/employee/pages/employee-management/types";
import { CreateMeetingDialog } from "@/components/CreateMeetingDialog";

const ACTIONS: { kind: QuickCreateKind; label: string; icon: typeof ListTodo; adminOnly?: boolean }[] = [
  { kind: "task", label: "Task", icon: ListTodo },
  { kind: "meeting", label: "Meeting", icon: CalendarPlus },
  { kind: "user", label: "Employee", icon: UserPlus, adminOnly: true },
];

/** "New" menu in the top bar. Also hosts the create dialogs other screens open through useQuickCreate. */
export function QuickCreateMenu() {
  const isAdmin = useAppSelector(selectIsAdmin);
  const { kind, open, close } = useQuickCreate();
  // The employee form loads teams and departments; mount it only once it is needed.
  const [userReady, setUserReady] = useState(false);

  useEffect(() => {
    if (kind === "user") setUserReady(true);
  }, [kind]);

  const onOpenChange = (value: boolean) => {
    if (!value) close();
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="shrink-0 px-2.5 shadow-none sm:px-3" aria-label="Create new">
            <Plus />
            <span className="hidden sm:inline">New</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          {ACTIONS.filter((action) => !action.adminOnly || isAdmin).map(({ kind: value, label, icon: Icon }) => (
            <DropdownMenuItem key={value} onSelect={() => open(value)}>
              <Icon className="mr-2 h-4 w-4 text-muted-foreground" />
              {label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <TaskDialog open={kind === "task"} onOpenChange={onOpenChange} />
      <CreateMeetingDialog open={kind === "meeting"} onOpenChange={onOpenChange} />
      {isAdmin && userReady ? <CreateUserSheet open={kind === "user"} onOpenChange={onOpenChange} /> : null}
    </>
  );
}

function CreateUserSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const createEmployee = useCreateEmployeeMutation();
  const employeesQuery = useEmployeesQuery();
  const teamsQuery = useTeamsQuery();
  const { data: departments = [] } = useAdminDepartments();

  const handleCreateUser = async (
    employee: Omit<Employee, "id">,
    portalUserEmail: string,
    portalPassword: string
  ) => {
    try {
      const result = await createEmployee.mutateAsync({
        employee,
        portalUserEmail,
        portalPassword,
      });
      if (result?.vrilixLogin === false) {
        toast.warning("User created, but they cannot sign in yet", {
          description: result.vrilixMessage ?? "The central login could not be created for this user.",
          duration: 12000,
        });
      } else {
        toast.success("User created");
      }
      onOpenChange(false);
    } catch (error) {
      toast.error(buildErrorMessage(error));
    }
  };

  return (
    <CreateEmployeeDialog
      open={open}
      onOpenChange={onOpenChange}
      onSave={(employee, portalUserEmail, portalPassword) => {
        void handleCreateUser(employee, portalUserEmail, portalPassword);
      }}
      teamOptions={(teamsQuery.data ?? []).map((team) => team.name)}
      departmentOptions={departments.map((dept) => ({
        departmentId: dept.departmentId,
        departmentName: dept.departmentName,
      }))}
      managerOptions={(employeesQuery.data ?? []).map((employee) => ({
        id: employee.id,
        name: employee.name,
      }))}
    />
  );
}

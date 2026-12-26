import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { MoreVertical, Mail, Briefcase, Calendar, Building2, Users2, Edit, Trash2, Eye, Settings } from "lucide-react";
import { Employee } from "../types";
import { formatDate } from "../utils";
import { EmployeePositionLabel } from "./EmployeePositionLabel";

interface EmployeeCardProps {
  employee: Employee;
  onEdit?: (employee: Employee) => void;
  onDelete?: (employee: Employee) => void;
  onViewReport?: (employee: Employee) => void;
  onSettings?: (employee: Employee) => void;
  /** When set, clicking the card (not the menu) opens e.g. details page */
  onClick?: (employee: Employee) => void;
}

export default function EmployeeCard({
  employee,
  onEdit,
  onDelete,
  onViewReport,
  onSettings,
  onClick,
}: EmployeeCardProps) {
  const handleMenuClick = (e: React.MouseEvent) => {
    e.stopPropagation();
  };

  const handleCardClick = () => {
    onClick?.(employee);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active":
        return "bg-indigo-50 text-[11px] font-medium text-indigo-700 hover:bg-indigo-50/80 border-none";
      case "inactive":
        return "bg-muted text-[11px] font-medium text-foreground hover:bg-muted/80 border-none";
      case "on-leave":
        return "bg-yellow-50 text-[11px] font-medium text-yellow-700 hover:bg-yellow-50/80 border-none";
      default:
        return "bg-muted text-[11px] font-medium text-foreground hover:bg-muted/80 border-none";
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <Card
      className={`flex flex-col items-center h-full shadow-sm hover:shadow-md transition-shadow duration-200 ${onClick ? "cursor-pointer" : ""}`}
      onClick={onClick ? handleCardClick : undefined}
    >
      <CardHeader className="flex w-full flex-row items-start justify-between space-y-0 pb-1 pt-4 px-4">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <Avatar className="h-10 w-10">
            <AvatarImage src={employee.avatar} />
            <AvatarFallback className="text-xs bg-muted text-muted-foreground">
              {getInitials(employee.name)}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col gap-0.5 min-w-0 flex-1">
            <div
              className="font-medium text-sm truncate"
              title={employee.name}
            >
              {employee.name}
            </div>
            <div className="text-xs text-muted-foreground truncate">
              <EmployeePositionLabel
                position={employee.position}
                roleName={employee.roleName}
              />
            </div>
          </div>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 -mr-2"
              onClick={handleMenuClick}
            >
              <MoreVertical className="h-4 w-4 text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {onViewReport && (
              <DropdownMenuItem onClick={() => onViewReport(employee)}>
                <Eye className="h-4 w-4 mr-2" />
                View Report
              </DropdownMenuItem>
            )}
            {onEdit && (
              <DropdownMenuItem onClick={() => onEdit(employee)}>
                <Edit className="h-4 w-4 mr-2" />
                Edit
              </DropdownMenuItem>
            )}
            {onSettings && (
              <DropdownMenuItem onClick={() => onSettings(employee)}>
                <Settings className="h-4 w-4 mr-2" />
                Settings
              </DropdownMenuItem>
            )}
            {onDelete && (
              <>
                {(onEdit || onSettings || onViewReport) && <DropdownMenuSeparator />}
                <DropdownMenuItem
                  onClick={() => onDelete(employee)}
                  className="text-destructive"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </CardHeader>
      <hr className="w-[90%] mb-2" />
      <CardContent className="px-4 w-full py-2 flex-1 flex flex-col gap-4">
        {/* Meta Info Grid */}
        <div className="space-y-3 text-sm">
          <div className="flex items-center gap-2">
            <Mail className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs text-muted-foreground truncate">
              {employee.email}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">
              {employee.department}
            </span>
          </div>
          {employee.team && (
            <div className="flex items-center gap-2">
              <Users2 className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">
                {employee.team}
              </span>
            </div>
          )}
          <div className="flex items-center gap-2">
            <Briefcase className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">
              <EmployeePositionLabel
                position={employee.position}
                roleName={employee.roleName}
              />
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">
              {formatDate(new Date(employee.hireDate))}
            </span>
          </div>
        </div>

        {/* Stats */}
        {(employee.activeTasks !== undefined || employee.hoursThisWeek !== undefined) && (
          <div className="grid grid-cols-2 gap-3 pt-2 border-t">
            {employee.activeTasks !== undefined && (
              <div className="space-y-1">
                <div className="text-[11px] text-muted-foreground">
                  Active Tasks
                </div>
                <div className="text-sm font-medium">
                  {employee.activeTasks}
                </div>
              </div>
            )}
            {employee.hoursThisWeek !== undefined && (
              <div className="space-y-1">
                <div className="text-[11px] text-muted-foreground">
                  Hours/Week
                </div>
                <div className="text-sm font-medium">
                  {employee.hoursThisWeek}h
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
      <CardFooter className="px-4 w-full pb-4 pt-0 flex items-center gap-2 flex-wrap">
        <Badge className={getStatusColor(employee.status)} variant="secondary">
          {employee.status === "active" ? "Active" : employee.status === "inactive" ? "Inactive" : "On Leave"}
        </Badge>
      </CardFooter>
    </Card>
  );
}


import { Card, CardContent } from "@/components/ui/card";
import { Users, UserCheck, Calendar, Building } from "lucide-react";
import { Employee } from "../types";

interface EmployeeStatsProps {
    employees: Employee[];
    filteredCount: number;
    isVisible: boolean;
}

export function EmployeeStats({
    employees,
    filteredCount,
    isVisible,
}: EmployeeStatsProps) {
    // Calculate summary statistics
    const totalEmployees = employees.length;
    const activeEmployees = employees.filter(
        (emp) => emp.status === "active"
    ).length;
    const onLeaveEmployees = employees.filter(
        (emp) => emp.status === "on-leave"
    ).length;

    // Calculate department distribution
    const departments = Array.from(
        new Set(employees.map((emp) => emp.department))
    );
    const departmentStats = departments.reduce((acc, dept) => {
        acc[dept] = employees.filter((emp) => emp.department === dept).length;
        return acc;
    }, {} as Record<string, number>);

    const topDepartment = Object.entries(departmentStats).reduce(
        (a, b) => (departmentStats[a[0]] > departmentStats[b[0]] ? a : b),
        ["", 0] as [string, number]
    );

    return (
        <div
            className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 transition-all duration-700 ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
                }`}
        >
            <Card className="border shadow-sm hover:shadow-md hover:scale-105 transition-all duration-300 group cursor-pointer">
                <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm font-medium text-muted-foreground mb-1 group-hover:text-foreground transition-colors">
                                Total Employees
                            </p>
                            <p className="text-2xl font-bold text-foreground group-hover:text-primary transition-colors">
                                {totalEmployees}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1 group-hover:text-foreground transition-colors">
                                {filteredCount} shown
                            </p>
                        </div>
                        <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center shadow-sm group-hover:bg-primary group-hover:scale-110 transition-all duration-300">
                            <Users className="h-5 w-5 text-muted-foreground group-hover:text-primary-foreground transition-colors" />
                        </div>
                    </div>
                </CardContent>
            </Card>

            <Card className="border shadow-sm hover:shadow-md hover:scale-105 transition-all duration-300 group cursor-pointer">
                <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm font-medium text-muted-foreground mb-1 group-hover:text-foreground transition-colors">
                                Active
                            </p>
                            <p className="text-2xl font-bold text-foreground group-hover:text-primary transition-colors">
                                {activeEmployees}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1 group-hover:text-foreground transition-colors">
                                {totalEmployees > 0
                                    ? Math.round((activeEmployees / totalEmployees) * 100)
                                    : 0}
                                % of total
                            </p>
                        </div>
                        <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center shadow-sm group-hover:bg-primary group-hover:scale-110 transition-all duration-300">
                            <UserCheck className="h-5 w-5 text-muted-foreground group-hover:text-primary-foreground transition-colors" />
                        </div>
                    </div>
                </CardContent>
            </Card>

            <Card className="border shadow-sm hover:shadow-md hover:scale-105 transition-all duration-300 group cursor-pointer">
                <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm font-medium text-muted-foreground mb-1 group-hover:text-foreground transition-colors">
                                On Leave
                            </p>
                            <p className="text-2xl font-bold text-foreground group-hover:text-primary transition-colors">
                                {onLeaveEmployees}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1 group-hover:text-foreground transition-colors">
                                {totalEmployees > 0
                                    ? Math.round((onLeaveEmployees / totalEmployees) * 100)
                                    : 0}
                                % of total
                            </p>
                        </div>
                        <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center shadow-sm group-hover:bg-primary group-hover:scale-110 transition-all duration-300">
                            <Calendar className="h-5 w-5 text-muted-foreground group-hover:text-primary-foreground transition-colors" />
                        </div>
                    </div>
                </CardContent>
            </Card>

            <Card className="border shadow-sm hover:shadow-md hover:scale-105 transition-all duration-300 group cursor-pointer">
                <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm font-medium text-muted-foreground mb-1 group-hover:text-foreground transition-colors">
                                Top Department
                            </p>
                            <p className="text-lg font-bold text-foreground group-hover:text-primary transition-colors">
                                {topDepartment[0]}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1 group-hover:text-foreground transition-colors">
                                {topDepartment[1]} employees
                            </p>
                        </div>
                        <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center shadow-sm group-hover:bg-primary group-hover:scale-110 transition-all duration-300">
                            <Building className="h-5 w-5 text-muted-foreground group-hover:text-primary-foreground transition-colors" />
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}

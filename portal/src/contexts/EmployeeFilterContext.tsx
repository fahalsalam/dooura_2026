"use client"

import { createContext, useCallback, useContext, useState, ReactNode } from 'react'

type EmployeeViewMode = 'grid' | 'list'
type EmployeeActiveView = 'employees' | 'teams'

interface EmployeeFilterContextType {
  searchTerm: string
  setSearchTerm: (value: string) => void
  statusFilter: string
  setStatusFilter: (value: string) => void
  departmentFilter: string
  setDepartmentFilter: (value: string) => void
  // Lifted so the nav bar can host the view switcher / columns / Add Employee
  // while the Employees page still reads/renders them.
  viewMode: EmployeeViewMode
  setViewMode: (value: EmployeeViewMode) => void
  activeView: EmployeeActiveView
  setActiveView: (value: EmployeeActiveView) => void
  visibleColumns: Record<string, boolean>
  setVisibleColumns: React.Dispatch<React.SetStateAction<Record<string, boolean>>>
  addEmployeeSignal: number
  requestAddEmployee: () => void
  createTeamSignal: number
  requestCreateTeam: () => void
}

const EmployeeFilterContext = createContext<EmployeeFilterContextType | undefined>(undefined)

export function EmployeeFilterProvider({ children }: { children: ReactNode }) {
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [departmentFilter, setDepartmentFilter] = useState('all')
  const [viewMode, setViewMode] = useState<EmployeeViewMode>('list')
  const [activeView, setActiveView] = useState<EmployeeActiveView>('employees')
  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>({})
  const [addEmployeeSignal, setAddEmployeeSignal] = useState(0)
  const requestAddEmployee = useCallback(() => setAddEmployeeSignal((n) => n + 1), [])
  const [createTeamSignal, setCreateTeamSignal] = useState(0)
  const requestCreateTeam = useCallback(() => setCreateTeamSignal((n) => n + 1), [])

  return (
    <EmployeeFilterContext.Provider
      value={{
        searchTerm,
        setSearchTerm,
        statusFilter,
        setStatusFilter,
        departmentFilter,
        setDepartmentFilter,
        viewMode,
        setViewMode,
        activeView,
        setActiveView,
        visibleColumns,
        setVisibleColumns,
        addEmployeeSignal,
        requestAddEmployee,
        createTeamSignal,
        requestCreateTeam,
      }}
    >
      {children}
    </EmployeeFilterContext.Provider>
  )
}

export function useEmployeeFilters() {
  const context = useContext(EmployeeFilterContext)
  if (context === undefined) {
    throw new Error('useEmployeeFilters must be used within an EmployeeFilterProvider')
  }
  return context
}

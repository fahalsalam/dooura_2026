"use client"

import React, { createContext, useContext, useState, ReactNode } from 'react'

type ProjectViewMode = 'grid' | 'list'
type ProjectFilterStatus = 'active' | 'planning' | 'on-hold' | 'completed' | 'all' | 'archived' | 'pinned'

interface ProjectFilterContextType {
  searchTerm: string
  setSearchTerm: (value: string) => void
  filterStatus: ProjectFilterStatus
  setFilterStatus: (value: ProjectFilterStatus) => void
  // Lifted so the nav bar can host the view switcher while the Projects page still reads it.
  viewMode: ProjectViewMode
  setViewMode: (value: ProjectViewMode) => void
}

interface ProjectFilterProviderProps {
  children: ReactNode
}

const ProjectFilterContext = createContext<ProjectFilterContextType | undefined>(undefined)

export function ProjectFilterProvider({ children }: ProjectFilterProviderProps) {
  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState<ProjectFilterStatus>('all')
  const [viewMode, setViewMode] = useState<ProjectViewMode>('list')

  return (
    <ProjectFilterContext.Provider
      value={{
        searchTerm,
        setSearchTerm,
        filterStatus,
        setFilterStatus,
        viewMode,
        setViewMode,
      }}
    >
      {children}
    </ProjectFilterContext.Provider>
  )
}

export function useProjectFilters() {
  const context = useContext(ProjectFilterContext)
  if (context === undefined) {
    throw new Error('useProjectFilters must be used within a ProjectFilterProvider')
  }
  return context
}

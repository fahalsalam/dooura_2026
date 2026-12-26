import type { CustomField } from "@/lib/customFields";

export interface Assignee {
  id: string;
  name: string;
  avatar?: string;
}

export interface TeamOption {
  teamId: number;
  name: string;
  isActive: boolean;
}

export interface Submodule {
  id: string;
  title: string;
}

export interface Module {
  id: string;
  title: string;
  submodules: Submodule[];
}

/** A titled group of extra fields. */
export interface CustomTabConfig {
  id: string;
  label: string;
  fields: CustomField[];
}

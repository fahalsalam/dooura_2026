export type SupportType =
  | "onsite"
  | "remote"
  | "telephone"
  | "email"
  | "other";

export type TaskCategory =
  | "amc"
  | "callout"
  | "demo"
  | "client_meeting"
  | "installation"
  | "sw"
  | "hw"
  | "other";

export type ReportStatus = "open" | "in-progress" | "closed";
export type TaskStatus = "completed" | "partially_completed" | "to_be_invoiced" | "repeat_visit" | "other";
export type PaymentStatus = "pending" | "paid" | "partial";

export interface ActivityReport {
  id: number;
  customerName: string;
  customerAddress: string;
  supportTypes: SupportType[];
  taskTypes: TaskCategory[];
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  finishTime: string; // HH:mm
  reportedDate: string; // YYYY-MM-DD
  reportedTime: string; // HH:mm
  requester: string;
  location: string;
  summary: string;
  taskPerformed?: string;
  notesText?: string; // Simple notes field
  status?: ReportStatus;
  ticketId?: string;
  assigneeId?: string;
  assigneeName?: string;
  // Additional fields from the form
  activityDetailsRefNo?: string;
  taskStatus?: TaskStatus;
  invoiceAmount?: number;
  customerRemarks?: string;
  paymentAmount?: number;
  paymentRemarks?: string;
  paymentStatus?: PaymentStatus;
  engineerSignature?: string;
  customerSignature?: string;
  deptHeadSignature?: string;
  managerSignature?: string;
  // Timeline, Notes, Attachments, Emails
  timeline?: Array<{
    id: string;
    date: string;
    action: string;
    user: string;
    details?: string;
  }>;
  notes?: Array<{
    id: string;
    date: string;
    content: string;
    user: string;
  }>;
  attachments?: Array<{
    id: string;
    name: string;
    url: string;
    uploadedAt: string;
    uploadedBy: string;
  }>;
  emails?: Array<{
    id: string;
    subject: string;
    from: string;
    to: string;
    date: string;
    body: string;
  }>;
}



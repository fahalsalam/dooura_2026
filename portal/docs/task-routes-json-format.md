# Task Routes – JSON Format Reference

This document describes all **task-related routes** in `AppRouter.tsx` and the **JSON shapes** each section expects (for API requests/responses or internal state).

---

## Route Summary

| Route | Component | Purpose |
|-------|-----------|---------|
| `GET /app/tasks` | `Tasks` | Employee's own tasks – Kanban view (backlog → done) |
| `GET /app/tasks/:taskId` | `TaskDetailsPage` | Employee task detail (3-panel: project info, details, timer/meta) |
| `GET /app/task-management` | `TaskManagementModule` → `TaskManagementProjectList` | Admin view – list of projects to pick a task board from |
| `GET /app/task-management/project/:projectId` | `TaskManagementProjectKanban` | Admin Kanban board for a specific project |
| `GET /app/task-management/:taskId` | `TaskDetailsModule` → `TaskDetailsPage` | Admin task detail with timer controls, edit, and delete |

---

## 1. Employee Tasks Page (`/app/tasks`)

**Expected response:** An array of `Task` objects representing the logged-in employee's assigned tasks.

### Tasks List – Expected JSON

```json
[
  {
    "id": "task_001",
    "title": "Finalize interior design layout",
    "description": "Complete the phase-1 layout revisions per client feedback.",
    "status": "in-progress",
    "priority": "high",
    "assignee": {
      "id": "u_12",
      "name": "Omar Al-Farsi",
      "avatar": "https://cdn.example.com/avatars/omar.png",
      "email": "omar@example.com"
    },
    "createdDate": "2026-01-15T08:00:00.000Z",
    "dueDate": "2026-02-01T00:00:00.000Z",
    "totalTimeSpent": 7200000,
    "isTimerRunning": false,
    "tags": ["design", "phase-1"]
  }
]
```

**Field rules:**

| Field | Required | Type | Notes |
|-------|----------|------|-------|
| `id` | ✅ | `string` | Unique task identifier |
| `title` | ✅ | `string` | Task name |
| `description` | ✅ | `string` | Task description |
| `status` | ✅ | `string` | `"backlog"` \| `"in-progress"` \| `"review"` \| `"done"` |
| `priority` | ✅ | `string` | `"low"` \| `"medium"` \| `"high"` \| `"urgent"` |
| `assignee` | ✅ | `TaskAssignee` | `{ id, name, avatar?, email? }` |
| `createdDate` | ✅ | ISO string | When the task was created |
| `totalTimeSpent` | ✅ | `number` | Milliseconds of total time logged |
| `isTimerRunning` | ✅ | `boolean` | Whether timer is currently active |
| `dueDate` | ❌ | ISO string | Deadline |
| `currentTimerStart` | ❌ | ISO string | When current timer session started |
| `tags` | ❌ | `string[]` | Categorization labels |

### Kanban Columns (client-side grouping)

```json
[
  { "id": "backlog",     "title": "Backlog",      "color": "#94a3b8" },
  { "id": "in-progress", "title": "In Progress",  "color": "#3b82f6" },
  { "id": "review",      "title": "Review",       "color": "#f59e0b" },
  { "id": "done",        "title": "Done",         "color": "#22c55e" }
]
```

---

## 2. Employee Task Details (`/app/tasks/:taskId`)

**Route params:**

```json
{ "taskId": "task_001" }
```

**How the task is passed:** The full `Task` object is forwarded via React Router `location.state`. The calling page navigates with `{ state: { task } }`.

### Task Details – Full State Shape

```json
{
  "id": "task_001",
  "title": "Finalize interior design layout",
  "description": "Complete the phase-1 layout revisions per client feedback.",
  "status": "in-progress",
  "priority": "high",
  "assignee": {
    "id": "u_12",
    "name": "Omar Al-Farsi",
    "avatar": "https://cdn.example.com/avatars/omar.png",
    "email": "omar@example.com"
  },
  "createdDate": "2026-01-15T08:00:00.000Z",
  "dueDate": "2026-02-01T00:00:00.000Z",
  "totalTimeSpent": 7200000,
  "currentTimerStart": null,
  "isTimerRunning": false,
  "tags": ["design", "phase-1"]
}
```

### Task Comment – JSON shape

```json
{
  "id": "cmt_01",
  "taskId": "task_001",
  "author": {
    "id": "u_12",
    "name": "Omar Al-Farsi",
    "avatar": "https://cdn.example.com/avatars/omar.png"
  },
  "content": "Updated the layout based on latest client feedback.",
  "createdAt": "2026-01-20T09:30:00.000Z",
  "updatedAt": null
}
```

### Task Attachment – JSON shape

```json
{
  "id": "att_01",
  "taskId": "task_001",
  "fileName": "layout-v3.pdf",
  "fileSize": 2048000,
  "fileType": "application/pdf",
  "uploadedBy": {
    "id": "u_12",
    "name": "Omar Al-Farsi"
  },
  "uploadedAt": "2026-01-18T11:00:00.000Z",
  "downloadUrl": "https://files.example.com/layout-v3.pdf"
}
```

### Task History – JSON shape

```json
{
  "id": "hist_01",
  "taskId": "task_001",
  "action": "moved",
  "description": "Status changed from backlog to in-progress",
  "timestamp": "2026-01-16T10:00:00.000Z",
  "user": {
    "id": "u_12",
    "name": "Omar Al-Farsi"
  },
  "metadata": {
    "from": "backlog",
    "to": "in-progress"
  }
}
```

**`action` values:** `"created"` | `"moved"` | `"timer-started"` | `"timer-stopped"` | `"assigned"` | `"priority-changed"` | `"due-date-set"` | `"comment-added"` | `"attachment-added"` | `"completed"`

---

## 3. Task Management Project List (`/app/task-management`)

**Expected response:** An array of `ProjectSummary` objects. This is the same shape used by the Projects module — task management reuses it to let admins pick which project's Kanban board to open.

### Project List – Expected JSON (summarized)

```json
[
  {
    "id": "proj_101",
    "name": "Dubai Mall Retail Fit-out",
    "description": "Interior fit-out delivery for phase 1 stores.",
    "status": "active",
    "owner": "Omar Al-Farsi",
    "ownerId": 12,
    "teamSize": 8,
    "createdAt": "2025-01-02T09:00:00.000Z",
    "dueDate": "2025-06-30T00:00:00.000Z",
    "progress": 62,
    "totalTasks": 145,
    "completedTasks": 90,
    "priority": "High",
    "category": "Retail",
    "isPinned": false
  }
]
```

> For the full `ProjectSummary` field reference see `docs/project-routes-json-format.md` Section 1.

---

## 4. Task Management Project Kanban (`/app/task-management/project/:projectId`)

**Route params:**

```json
{ "projectId": "proj_101" }
```

**Expected response:** An array of `ProjectTask` objects for the given project, grouped client-side into Kanban columns.

### Kanban Columns (default)

```json
[
  { "id": "planned",     "title": "Planned" },
  { "id": "to-do",       "title": "To-do" },
  { "id": "in-progress", "title": "In-progress" },
  { "id": "completed",   "title": "Completed" }
]
```

> Columns are dynamic — admins can add custom columns at runtime.

### ProjectTask – Expected JSON (flat list, grouped client-side by `status`)

```json
[
  {
    "id": "task_11",
    "title": "Prepare project kickoff checklist",
    "description": "Draft the checklist and assign owners for each item.",
    "status": "planned",
    "priority": "medium",
    "assignee": {
      "id": "u_05",
      "name": "James Brown",
      "role": "Designer",
      "avatar": "https://cdn.example.com/avatars/james.png",
      "status": "online"
    },
    "dueDate": {
      "start": "2026-03-25T00:00:00.000Z",
      "end": "2026-03-27T00:00:00.000Z"
    },
    "progress": 15,
    "labels": ["Planning"],
    "projectId": "proj_101"
  },
  {
    "id": "task_12",
    "title": "Set up API integration tasks",
    "description": "Break down endpoints and testing flow.",
    "status": "to-do",
    "priority": "high",
    "assignee": [
      {
        "id": "u_06",
        "name": "Sophia Williams",
        "role": "Backend Engineer",
        "avatar": null,
        "status": "offline"
      },
      {
        "id": "u_07",
        "name": "Anita Das",
        "role": "QA Engineer",
        "avatar": null,
        "status": "online"
      }
    ],
    "dueDate": {
      "start": "2026-03-26T00:00:00.000Z",
      "end": "2026-03-30T00:00:00.000Z"
    },
    "progress": 0,
    "labels": ["Development"],
    "projectId": "proj_101"
  }
]
```

**ProjectTask field rules:**

| Field | Required | Type | Notes |
|-------|----------|------|-------|
| `id` | ✅ | `string` | Unique task ID |
| `title` | ✅ | `string` | Task title |
| `description` | ✅ | `string` | Task description |
| `status` | ✅ | `string` | `"planned"` \| `"to-do"` \| `"in-progress"` \| `"completed"` \| `"overdue"` |
| `priority` | ✅ | `string` | `"low"` \| `"medium"` \| `"high"` \| `"urgent"` |
| `assignee` | ✅ | `TeamMember \| TeamMember[]` | Single or multiple assignees |
| `dueDate` | ✅ | `{ start: ISO, end: ISO }` | Start and end date of the task |
| `progress` | ✅ | `number` | `0`–`100` percent complete |
| `projectId` | ❌ | `string` | Parent project ID |
| `labels` | ❌ | `string[]` | Tags/labels on the Kanban card |
| `subtasks` | ❌ | `ProjectTask[]` | Nested sub-tasks |

### Kanban Grouped Response (alternative server format)

```json
{
  "planned": [],
  "to-do": [
    {
      "id": "task_12",
      "title": "Set up API integration tasks",
      "status": "to-do",
      "priority": "high",
      "assignee": [],
      "dueDate": {
        "start": "2026-03-26T00:00:00.000Z",
        "end": "2026-03-30T00:00:00.000Z"
      },
      "progress": 0,
      "labels": ["Development"]
    }
  ],
  "in-progress": [],
  "completed": [],
  "overdue": []
}
```

### Create Task – Request Body (sent to API)

When the admin clicks **Add task** inside the Kanban board, the `CreateTaskDialog` collects the form and sends:

```json
{
  "tasktitle": "Review wireframes with team",
  "taskDescription": "Collect feedback from design and PM before approval.\n\nSubtasks:\n- [ ] Send wireframe PDF\n- [x] Schedule meeting",
  "taskstatus": "pending",
  "taskPriority": "urgent",
  "taskAssigneID": 12,
  "due_date": "2026-04-10T00:00:00.000Z",
  "estimated_hours": 8,
  "actual_hours": 0,
  "notes": "Client review scheduled for next Tuesday.",
  "created_by": 1,
  "projectId": "proj_101",
  "moduleId": "mod_02"
}
```

**Field rules:**

| Field | Required | Type | Notes |
|-------|----------|------|-------|
| `tasktitle` | ✅ | `string` | Task title (embedded tags auto-extracted to `notes`) |
| `taskDescription` | ✅ | `string` | Includes inline subtask checklist if subtasks exist |
| `taskstatus` | ✅ | `string` | Always `"pending"` on creation |
| `taskPriority` | ✅ | `string` | `"low"` \| `"medium"` \| `"high"` \| `"urgent"` |
| `taskAssigneID` | ✅ | `number` | User ID of the assignee (`0` if unassigned) |
| `due_date` | ✅ | ISO string \| `null` | Task deadline |
| `estimated_hours` | ✅ | `number` | Estimated hours (`0` if not set) |
| `actual_hours` | ✅ | `number` | Always `0` on creation |
| `notes` | ✅ | `string` | Additional notes (empty string if none) |
| `created_by` | ✅ | `number` | Admin user ID (from session) |
| `projectId` | ❌ | `string \| null` | ID of the selected project (`ProjectSummary.id`). `null` if no project chosen |
| `moduleId` | ❌ | `string \| null` | ID of the selected module within the project (`Module.id`). `null` if no module chosen. Only present when `projectId` is set |

### Create Task – Form Payload (full UI state before mapping to API)

```json
{
  "title": "Review wireframes with team",
  "description": "Collect feedback from design and PM before approval.",
  "priority": "urgent",
  "assigneeId": 12,
  "dueDate": "2026-04-10T00:00:00.000Z",
  "estimatedHours": 8,
  "tags": ["Design", "review"],
  "notes": "Client review scheduled for next Tuesday.",
  "status": "pending",
  "startDate": "2026-04-05T00:00:00.000Z",
  "projectId": "proj_101",
  "moduleId": "mod_02",
  "selectedAssigneeIds": [12, 27],
  "subtasks": [
    { "id": "st_1", "title": "Send wireframe PDF", "completed": false },
    { "id": "st_2", "title": "Schedule meeting", "completed": true }
  ],
  "uploadedFiles": ["wireframes-v2.fig", "feedback-notes.docx"],
  "customFields": [
    {
      "id": "cf_1",
      "name": "Sprint",
      "type": "dropdown",
      "required": false,
      "options": ["Sprint 1", "Sprint 2", "Sprint 3"],
      "value": "Sprint 2"
    },
    {
      "id": "cf_2",
      "name": "Story Points",
      "type": "text",
      "required": false,
      "value": "5"
    }
  ]
}
```

**Form payload field notes:**

| Field | Type | Notes |
|-------|------|-------|
| `projectId` | `string \| null` | ID of the selected project. `null` if not chosen |
| `moduleId` | `string \| null` | ID of the selected module within the project. `null` if not chosen. Only applicable when `projectId` is set |
| `selectedAssigneeIds` | `number[]` | Array of user IDs picked from the assignee selector. The first ID maps to `taskAssigneID` in the API request |
| `startDate` | ISO string \| `null` | Task start date (UI only, not in current API request) |
| `status` | `string` | UI-level status before creation. Always sent as `"pending"` to the API |
| `subtasks` | `Subtask[]` | `{ id, title, completed, description?, images?, notes? }` — appended to `taskDescription` before sending |

**Custom field `type` values:** `"text"` | `"description"` | `"date"` | `"dropdown"` | `"radio"`

### Create Task – Typical Success Response

```json
{
  "success": true,
  "message": "Task created successfully",
  "data": {
    "taskID": 204,
    "tasktitle": "Review wireframes with team",
    "taskDescription": "Collect feedback from design and PM before approval.",
    "taskstatus": "pending",
    "taskPriority": "urgent",
    "taskAssigneID": 12,
    "assigneeName": "Omar Al-Farsi",
    "due_date": "2026-04-10T00:00:00.000Z",
    "estimated_hours": 8,
    "actual_hours": 0,
    "notes": "Client review scheduled for next Tuesday.",
    "created_at": "2026-03-25T10:00:00.000Z",
    "created_by": 1,
    "isActive": true,
    "projectId": "proj_101",
    "moduleId": "mod_02"
  },
  "errors": null,
  "timestamp": "2026-03-25T10:00:01.000Z",
  "statusCode": 201,
  "traceId": "abc123xyz"
}
```

---

## 5. Admin Task Details (`/app/task-management/:taskId`)

**Route params:**

```json
{ "taskId": "204" }
```

**How the task is passed:** The full `AdminTask` object is forwarded via React Router `location.state`. The calling page navigates with:

```json
{
  "task": { "...AdminTask fields..." },
  "projectId": "proj_101",
  "fromDashboard": false
}
```

### AdminTask – Full Response / View JSON

```json
{
  "id": "204",
  "title": "Review wireframes with team",
  "description": "Collect feedback from design and PM before approval.",
  "status": "in-progress",
  "priority": "urgent",
  "assigneeId": 12,
  "assigneeName": "Omar Al-Farsi",
  "assigneeEmail": "omar@example.com",
  "createdBy": 1,
  "createdByName": "Admin User",
  "createdAt": "2026-03-25T10:00:00.000Z",
  "updatedAt": "2026-03-26T08:00:00.000Z",
  "dueDate": "2026-04-10T00:00:00.000Z",
  "estimatedHours": 8,
  "actualHours": 3.5,
  "tags": ["Design", "review"],
  "notes": "Client review scheduled for next Tuesday.",
  "attachments": [
    "https://files.example.com/wireframes-v2.fig",
    "https://files.example.com/feedback-notes.docx"
  ],
  "timeEntries": [
    {
      "id": "te_01",
      "taskId": "204",
      "userId": 12,
      "startTime": "2026-03-26T09:00:00.000Z",
      "endTime": "2026-03-26T11:30:00.000Z",
      "duration": 150,
      "description": "Initial wireframe review session",
      "createdAt": "2026-03-26T09:00:00.000Z"
    }
  ],
  "timeAnalytics": {
    "taskId": "204",
    "totalTimeSpent": 210,
    "estimatedTime": 480,
    "timeEfficiency": 43.75,
    "averageSessionDuration": 105,
    "totalSessions": 2,
    "timeThisWeek": 210,
    "timeToday": 60,
    "lastActivity": "2026-03-26T11:30:00.000Z",
    "isActive": false
  }
}
```

**AdminTask field rules:**

| Field | Required | Type | Notes |
|-------|----------|------|-------|
| `id` | ✅ | `string` | Task ID (stringified `taskID` from API) |
| `title` | ✅ | `string` | Task title |
| `description` | ✅ | `string` | Task description |
| `status` | ✅ | `string` | `"pending"` \| `"in-progress"` \| `"completed"` \| `"cancelled"` \| `"on-hold"` |
| `priority` | ✅ | `string` | `"low"` \| `"medium"` \| `"high"` \| `"urgent"` |
| `assigneeId` | ✅ | `number \| null` | Assigned user ID |
| `assigneeName` | ✅ | `string \| null` | Assigned user display name |
| `createdBy` | ✅ | `number` | Admin user ID who created the task |
| `createdAt` | ✅ | ISO string | Creation timestamp |
| `updatedAt` | ✅ | ISO string | Last update timestamp |
| `dueDate` | ✅ | ISO string \| `null` | Deadline |
| `estimatedHours` | ✅ | `number \| null` | Estimated work hours |
| `actualHours` | ✅ | `number \| null` | Actual hours logged |
| `tags` | ✅ | `string[]` | Labels (may be empty `[]`) |
| `notes` | ✅ | `string` | Free-text notes |
| `attachments` | ✅ | `string[]` | File paths or URLs |
| `timeEntries` | ✅ | `TimeEntry[]` | Individual timer sessions |
| `timeAnalytics` | ✅ | `TaskTimeAnalytics` | Computed analytics object |
| `assigneeEmail` | ❌ | `string \| null` | Assignee email (not always from API) |
| `createdByName` | ❌ | `string` | Creator name (not always from API) |

### TimeEntry – JSON shape

```json
{
  "id": "te_01",
  "taskId": "204",
  "userId": 12,
  "startTime": "2026-03-26T09:00:00.000Z",
  "endTime": "2026-03-26T11:30:00.000Z",
  "duration": 150,
  "description": "Initial wireframe review session",
  "createdAt": "2026-03-26T09:00:00.000Z"
}
```

> `endTime` is `null` if the timer is currently running. `duration` is in **minutes**.

### TaskTimeAnalytics – JSON shape

```json
{
  "taskId": "204",
  "totalTimeSpent": 210,
  "estimatedTime": 480,
  "timeEfficiency": 43.75,
  "averageSessionDuration": 105,
  "totalSessions": 2,
  "timeThisWeek": 210,
  "timeToday": 60,
  "lastActivity": "2026-03-26T11:30:00.000Z",
  "isActive": false
}
```

> All time values are in **minutes**. `timeEfficiency` is a percentage (`actualTime / estimatedTime * 100`). `isActive` is `true` if a timer is currently running for this task.

### Update Task – Request Body (sent to API)

```json
{
  "tasktitle": "Review wireframes with team",
  "taskDescription": "Collect feedback from design and PM — second round.",
  "taskstatus": "completed",
  "taskPriority": "high",
  "taskAssigneID": 12,
  "due_date": "2026-04-10T00:00:00.000Z",
  "estimated_hours": 8,
  "actual_hours": 7.5,
  "notes": "All feedback incorporated. Signed off by client."
}
```

### Task Stats – Expected JSON (dashboard counters)

```json
{
  "total": 48,
  "pending": 10,
  "inProgress": 18,
  "completed": 14,
  "overdue": 4,
  "highPriority": 9,
  "totalTimeSpent": 3840,
  "averageCompletionTime": 12.5,
  "timeEfficiency": 78.3,
  "activeTimeTracking": 3
}
```

> `totalTimeSpent` and `averageCompletionTime` are in **minutes**. `timeEfficiency` is a percentage.

### Task Filters – JSON shape (client-side filtering)

```json
{
  "status": "in-progress",
  "priority": "high",
  "assigneeId": 12,
  "search": "wireframe",
  "dueDateFrom": "2026-03-01T00:00:00.000Z",
  "dueDateTo": "2026-04-30T00:00:00.000Z"
}
```

**`status` values:** `"pending"` | `"in-progress"` | `"completed"` | `"cancelled"` | `"on-hold"` | `"all"`  
**`priority` values:** `"low"` | `"medium"` | `"high"` | `"urgent"` | `"all"`  
**`assigneeId`:** user ID number, `"all"`, or `"unassigned"`

---

## Quick Reference Table

| Section | Direction | JSON shape |
|---------|-----------|------------|
| Employee tasks list | Response | `Task[]` |
| Employee task details | State (router) | `{ task: Task }` |
| Task comments | Response | `TaskComment[]` |
| Task attachments | Response | `TaskAttachment[]` |
| Task history | Response | `TaskHistory[]` |
| Task management project list | Response | `ProjectSummary[]` |
| Project Kanban tasks | Response | `ProjectTask[]` (flat or grouped by status) |
| Create task (UI form) | Form state | `CreateAdminTaskRequest` + extras |
| Create task (API body) | Request | `CreateTaskRequest` |
| Create task (API response) | Response | `TaskApiResponse<ApiTask>` |
| Admin task details | State (router) | `{ task: AdminTask, projectId?, fromDashboard? }` |
| Update task (API body) | Request | `UpdateTaskRequest` |
| Task stats (counters) | Response | `AdminTaskStats` |
| Task filters | Client state | `AdminTaskFilters` |

---

*Generated from `src/app/routes/AppRouter.tsx`, `src/types/task.ts`, `src/types/adminTask.ts`, `src/services/task-management-api.ts`, and task management modules/pages.*

# Project Routes - JSON Format Reference

This document describes all **project-related routes** in `AppRouter.tsx` and the **JSON shapes** each section expects (for API requests/responses or internal state).

---

## Route Summary

| Route | Component | Purpose |
|-------|-----------|---------|
| `GET /app/projects` | `ProjectManagement` | Project list (cards/table), filters, status counts |
| `GET /app/projects/new` | `CreateProjectModule` | Create a new project |
| `GET /app/projects/:projectId` | `ProjectDetailsModule` | Single project shell; redirects to Overview tab |
| `GET /app/projects/:projectId/overview` | `ProjectOverview` | Project summary metrics and high-level details |
| `GET /app/projects/:projectId/list` | `ProjectList` | Task list view for the project |
| `GET /app/projects/:projectId/kanban` | `ProjectKanban` | Kanban board grouped by task status |
| `GET /app/projects/:projectId/timeline` | `ProjectTimeline` | Timeline/calendar-style events |
| `GET /app/projects/:projectId/files` | `ProjectFiles` | Project files and attachments |
| `GET /app/projects/:projectId/collaborators` | `ProjectCollaborators` | Team members/collaborators |
| `GET /app/projects/:projectId/settings` | `ProjectSettings` | Project settings/update payload |

---

## 1. Project List Page (`/app/projects`)

**Expected response:** An array of project objects compatible with `ProjectSummary`.

### List - Expected JSON (array of projects)

```json
[
  {
    "id": "proj_101",
    "name": "Dubai Mall Retail Fit-out",
    "description": "Interior fit-out delivery for phase 1 stores.",
    "status": "active",
    "owner": "Omar Al-Farsi",
    "ownerId": 12,
    "assignees": [
      { "id": 12, "name": "Omar Al-Farsi", "avatar": "https://..." },
      { "id": 27, "name": "Anita Das", "avatar": null }
    ],
    "teamSize": 8,
    "createdAt": "2025-01-02T09:00:00.000Z",
    "dueDate": "2025-06-30T00:00:00.000Z",
    "progress": 62,
    "totalTasks": 145,
    "completedTasks": 90,
    "priority": "High",
    "category": "Retail",
    "isPinned": true,
    "tags": ["fit-out", "mall"],
    "estimatedCost": 250000,
    "estimatedHours": 1800,
    "otherExpenses": [
      { "label": "Permits", "amount": 10000 },
      { "label": "Travel", "amount": 3500 }
    ]
  }
]
```

**Field rules:**

- **Required:** `id`, `name`, `description`, `status`, `owner`, `ownerId`, `teamSize`, `createdAt`, `progress`, `totalTasks`, `completedTasks`, `priority`, `category`, `isPinned`
- **status:** `"active"` | `"planning"` | `"on-hold"` | `"completed"` | `"archived"`
- **priority:** `"Low"` | `"Medium"` | `"High"`
- **dueDate:** ISO datetime string or `null`
- **progress:** number from `0` to `100`
- **Optional:** `assignees`, `tags`, `estimatedCost`, `estimatedHours`, `otherExpenses`

### Stats summary JSON (used by project counters/cards)

```json
{
  "total": 24,
  "pinned": 4,
  "active": 12,
  "planning": 5,
  "onHold": 2,
  "completed": 4,
  "archived": 1
}
```

---

## 2. Create Project (`/app/projects/new`)

**When:** User submits the Create New Project page form.  
**Payload:** New project body including core fields, assignees, tags, and any custom fields/tabs the user has configured.

### Create - JSON to send (request body)

```json
{
  "name": "City Center Office Upgrade",
  "description": "Workspace renovation and MEP coordination.",
  "status": "in-progress",
  "priority": "medium",
  "ownerId": 12,
  "assigneeIds": [12, 27, 30],
  "teamIds": ["Design Team"],
  "dueDateStart": "2025-09-01T00:00:00.000Z",
  "dueDateEnd": "2025-09-15T00:00:00.000Z",
  "category": "Office",
  "tags": ["renovation", "office"],
  "estimatedCost": 120000,
  "estimatedHours": 950,
  "otherExpenses": [
    { "label": "Material samples", "amount": 1800 }
  ],
  "subtasks": [
    { "title": "Moodboard inspiration", "completed": false },
    { "title": "Finalize animation flow", "completed": true }
  ],
  "modules": [
    {
      "title": "Design Phase",
      "submodules": [
        { "title": "Concept layouts" },
        { "title": "3D renders" }
      ]
    },
    {
      "title": "Construction Phase",
      "submodules": []
    }
  ],
  "customFields": [
    {
      "id": "cf_1",
      "name": "Budget Code",
      "type": "text",
      "required": true,
      "value": "BUDG-2025-CC"
    },
    {
      "id": "cf_2",
      "name": "Region",
      "type": "dropdown",
      "required": false,
      "options": ["North", "South", "East", "West"],
      "value": "North"
    },
    {
      "id": "cf_3",
      "name": "Kickoff Date",
      "type": "date",
      "required": false,
      "value": "2025-09-01"
    },
    {
      "id": "cf_4",
      "name": "Approval Status",
      "type": "radio",
      "required": true,
      "options": ["Pending", "Approved", "Rejected"],
      "value": "Approved"
    },
    {
      "id": "cf_5",
      "name": "Scope Notes",
      "type": "description",
      "required": false,
      "value": "Focus on MEP coordination and permit submission."
    }
  ],
  "customTabs": [
    {
      "id": "custom-tab-1",
      "label": "Requirements",
      "fields": [
        {
          "id": "ctf_1",
          "name": "Compliance Code",
          "type": "text",
          "required": true,
          "value": "ISO-9001"
        },
        {
          "id": "ctf_2",
          "name": "Review Stage",
          "type": "dropdown",
          "required": false,
          "options": ["Initial", "Mid", "Final"],
          "value": "Initial"
        }
      ]
    }
  ],
  "comments": [
    {
      "author": "You",
      "content": "Initial project scope confirmed with client.",
      "createdAt": "2025-03-23T10:00:00.000Z"
    }
  ]
}
```

**Field rules:**

| Field | Required | Type | Notes |
|-------|----------|------|-------|
| `name` | ✅ | `string` | Project title |
| `description` | ✅ | `string` | Project description |
| `status` | ✅ | `string` | `"pending"` \| `"in-progress"` \| `"completed"` |
| `priority` | ✅ | `string` | `"low"` \| `"medium"` \| `"high"` |
| `ownerId` | ✅ | `number` | ID of the project owner |
| `category` | ✅ | `string` | e.g. `"Office"`, `"Retail"` |
| `assigneeIds` | ❌ | `number[]` | User IDs of assignees |
| `teamIds` | ❌ | `string[]` | Team names selected |
| `dueDateStart` | ❌ | ISO string | Start of the due date range |
| `dueDateEnd` | ❌ | ISO string | End of the due date range |
| `tags` | ❌ | `string[]` | Free-form tag labels |
| `estimatedCost` | ❌ | `number` | Project budget |
| `estimatedHours` | ❌ | `number` | Estimated work hours |
| `otherExpenses` | ❌ | `{ label, amount }[]` | Miscellaneous costs |
| `subtasks` | ❌ | `{ title, completed }[]` | Subtask checklist items |
| `modules` | ❌ | `{ title, submodules[] }[]` | Modules with nested submodules |
| `customFields` | ❌ | `CustomField[]` | See custom field types below |
| `customTabs` | ❌ | `CustomTab[]` | Dynamic tabs with their own field arrays |
| `comments` | ❌ | `{ author, content, createdAt }[]` | Comments added during creation |

**Custom field `type` values:** `"text"` \| `"description"` \| `"date"` \| `"dropdown"` \| `"radio"`

### Create - Typical success response

```json
{
  "success": true,
  "message": "Project created successfully",
  "data": {
    "id": "proj_205",
    "name": "City Center Office Upgrade"
  }
}
```

---

## 3. Project Details Shell (`/app/projects/:projectId`)

This route renders `ProjectDetailsModule` and redirects to `overview` when tab is not specified.

### Route params

```json
{
  "projectId": "proj_101"
}
```

### Details header base JSON (same project shape)

Use one `ProjectSummary` object (same as Section 1 list item) to render header info, progress, assignees, and top metadata.

---

## 4. Overview Tab (`/app/projects/:projectId/overview`)

**Expected response:** One project summary plus optional overview aggregates.

### Overview - Expected JSON

```json
{
  "project": {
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
    "isPinned": true
  },
  "metrics": {
    "openTasks": 55,
    "overdueTasks": 7,
    "completedThisWeek": 14,
    "budgetUsed": 152300
  }
}
```

---

## 5. List Tab (`/app/projects/:projectId/list`)

**Expected response:** An array of project tasks.

### Project task - Expected JSON

```json
[
  {
    "id": "task_11",
    "title": "Finalize BOQ review",
    "description": "Review and finalize vendor BOQ revisions.",
    "status": "in-progress",
    "priority": "high",
    "assignee": {
      "id": "u_12",
      "name": "Omar Al-Farsi",
      "role": "Project Manager",
      "avatar": "https://...",
      "status": "online"
    },
    "dueDate": {
      "start": "2025-03-10T00:00:00.000Z",
      "end": "2025-03-14T00:00:00.000Z"
    },
    "progress": 70,
    "labels": ["boq", "finance"],
    "projectId": "proj_101"
  }
]
```

**Task field rules:**

- **status:** `"planned"` | `"to-do"` | `"in-progress"` | `"completed"` | `"overdue"`
- **priority:** `"low"` | `"medium"` | `"high"` | `"urgent"`
- **assignee:** one `TeamMember` object or an array of `TeamMember`
- **dueDate.start/end:** ISO datetime strings

---

## 6. Kanban Tab (`/app/projects/:projectId/kanban`)

**Expected response:** Task groups by status (or a flat task list to group client-side).

### Kanban - Grouped JSON response

```json
{
  "planned": [],
  "to-do": [
    {
      "id": "task_12",
      "title": "Collect authority approvals",
      "description": "Submit NOC package.",
      "status": "to-do",
      "priority": "medium",
      "assignee": [],
      "dueDate": {
        "start": "2025-03-15T00:00:00.000Z",
        "end": "2025-03-18T00:00:00.000Z"
      },
      "progress": 0
    }
  ],
  "in-progress": [],
  "completed": [],
  "overdue": []
}
```

---

## 7. Timeline Tab (`/app/projects/:projectId/timeline`)

**Expected response:** Timeline event entries compatible with `ProjectEvent`.

### Timeline - Expected JSON

```json
[
  {
    "id": "evt_1",
    "title": "Design workshop",
    "time": "2025-03-21T10:00:00.000Z",
    "type": "Design",
    "color": "#3B82F6",
    "bgColor": "#DBEAFE",
    "textColor": "#1E3A8A",
    "icon": "calendar"
  }
]
```

**type values:** `"Showreel"` | `"Development"` | `"Design"`

---

## 8. Files Tab (`/app/projects/:projectId/files`)

**Expected response:** An array of files attached to the project.

### Files - Expected JSON

```json
[
  {
    "id": "file_1",
    "name": "Permit-Set.pdf",
    "type": "pdf",
    "size": "2.4 MB",
    "addedAt": "2025-03-01T08:30:00.000Z",
    "url": "https://files.example.com/permit-set.pdf",
    "thumbnail": null
  }
]
```

**type values:** `"pdf"` | `"doc"` | `"video"` | `"image"` | `"other"`

---

## 9. Collaborators Tab (`/app/projects/:projectId/collaborators`)

**Expected response:** Team members assigned to the project.

### Collaborators - Expected JSON

```json
[
  {
    "id": "u_12",
    "name": "Omar Al-Farsi",
    "role": "Project Manager",
    "avatar": "https://...",
    "status": "online"
  },
  {
    "id": "u_27",
    "name": "Anita Das",
    "role": "Architect",
    "avatar": null,
    "status": "offline"
  }
]
```

**status values:** `"online"` | `"offline"`

---

## 10. Settings Tab (`/app/projects/:projectId/settings`)

**When:** User updates editable project metadata (status, due date, assignment, labels, budgeting, etc.).

### Settings update - JSON to send (request body)

```json
{
  "name": "Dubai Mall Retail Fit-out",
  "description": "Interior fit-out delivery for phase 1 stores.",
  "status": "active",
  "ownerId": 12,
  "assigneeIds": [12, 27, 30, 41],
  "dueDate": "2025-07-15T00:00:00.000Z",
  "priority": "High",
  "category": "Retail",
  "isPinned": true,
  "tags": ["fit-out", "mall", "phase-1"],
  "estimatedCost": 260000,
  "estimatedHours": 1920,
  "otherExpenses": [
    { "label": "Permits", "amount": 12000 },
    { "label": "Logistics", "amount": 5000 }
  ]
}
```

---

## Quick Reference Table

| Section | Direction | JSON usage |
|--------|------------|------------|
| Project list | Response | Array of `ProjectSummary` |
| Project stats | Response | `ProjectStats` object |
| Create project | Request | New project payload (no immutable/server-managed fields) |
| Project details shell | Params | `{ projectId }` |
| Overview tab | Response | `{ project, metrics }` |
| List/Kanban tabs | Response | `ProjectTask[]` (flat or grouped by status) |
| Timeline tab | Response | `ProjectEvent[]` |
| Files tab | Response | `ProjectFile[]` |
| Collaborators tab | Response | `TeamMember[]` |
| Settings tab | Request | Partial/full `ProjectSummary` update body |

---

*Generated from `src/app/routes/AppRouter.tsx` and project management modules/pages.*

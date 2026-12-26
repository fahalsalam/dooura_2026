# Employee Routes – JSON Format Reference

This document describes all **employee-related routes** in `AppRouter.tsx` and the **JSON shapes** each section expects (for API requests/responses or internal state).

---

## Route Summary

| Route | Component | Purpose |
|-------|-----------|---------|
| `GET /app/employees` | `EmployeesModule` → `EmployeesPage` | Employee list (grid/list), filters, teams |
| `GET /app/employees/:employeeId` | `EmployeeDetailsModule` → `EmployeeDetailsPage` | Single employee details, tabs (details, team, tasks, projects, performance, leave) |
| `GET /app/employees/:userId/report` | `UserReportModule` → `UserReportPage` | User report (screenshots + activity logs) |

---

## 1. Employee List Page (`/app/employees`)

**Expected response:** An array of employee objects. The list page currently uses the `Employee` type; if the API returns a different shape (e.g. `ApiUsersResponse`), map it to `Employee[]`.

### List – Expected JSON (array of employees)

```json
[
  {
    "id": 1,
    "name": "Omar Al-Farsi",
    "email": "omar.alfarsi@dallahfitout.com",
    "phone": "+971 4 123 4567",
    "position": "Project Manager",
    "department": "Project Management",
    "team": "Dubai Mall Retail Fit-out",
    "status": "active",
    "hireDate": "2022-03-15",
    "avatar": null,
    "address": null,
    "manager": null,
    "remuneration": 40,
    "otherOverheads": 8,
    "hourlyRate": 48,
    "activeTasks": 3,
    "hoursThisWeek": 40,
    "overtimeHoursThisWeek": null,
    "deviceName": "Sarah-MacBook"
  }
]
```

**Field rules:**

- **Required:** `id`, `name`, `email`, `position`, `department`, `status`, `hireDate`
- **status:** one of `"active"` | `"inactive"` | `"on-leave"`
- **Optional:** `phone`, `team`, `avatar`, `address`, `manager`, `remuneration`, `otherOverheads`, `hourlyRate`, `activeTasks`, `hoursThisWeek`, `overtimeHoursThisWeek`, `deviceName`
- **hireDate:** ISO date string (e.g. `"2022-03-15"`)

### Alternative API response (if backend uses this shape)

If the API returns a wrapper with `data` as an array of user objects:

```json
{
  "success": true,
  "message": "OK",
  "data": [
    {
      "userId": 1,
      "userName": "Omar Al-Farsi",
      "email": "omar.alfarsi@dallahfitout.com",
      "role": "Project Manager",
      "hourlyRate": 48,
      "skills": null,
      "isActive": true,
      "createdAt": "2022-03-15T00:00:00Z",
      "updatedAt": "2024-01-01T00:00:00Z",
      "activeTasks": 3,
      "hoursThisWeek": 40,
      "DeviceName": "Sarah-MacBook"
    }
  ]
}
```

Map `ApiUser` → `Employee` (e.g. `userId` → `id`, `userName` → `name`, `DeviceName` → `deviceName`, `role` → `position`, add `department`, `status`, `hireDate` as required).

---

## 1.1 Team Tab (within `/app/employees`)

The “Team” tab groups employees by `employee.team` and renders `TeamWithDetails` cards.

### Team tab – Expected JSON (team cards)

If your backend returns teams + their employee details, the UI expects:

```json
[
  {
    "name": "Retail Fit-out",
    "employees": [
      {
        "id": 1,
        "name": "Omar Al-Farsi",
        "email": "omar.alfarsi@dallahfitout.com",
        "phone": "+971 4 123 4567",
        "position": "Project Manager",
        "department": "Project Management",
        "team": "Retail Fit-out",
        "status": "active",
        "hireDate": "2022-03-15"
      }
    ],
    "activeCount": 1,
    "departments": ["Project Management"]
  }
]
```

> Note: in the current frontend implementation, `teamsWithDetails` is derived from the employees list (it does not call a separate teams API yet).

### Create team – JSON to send (request body)

The “Create team” dialog collects:
- `teamName`: string (required)
- `memberIds`: number[] (optional/empty allowed)

```json
{
  "teamName": "Site Alpha",
  "memberIds": [1, 2, 3]
}
```

Expected effect: assign those employees to this team (i.e., update each employee’s `team` field to `"Site Alpha"`).

### Edit team (rename + assign members) – JSON to send (request body)

The “Edit team” dialog collects:
- `oldName`: existing team name (required)
- `newName`: new team name (required)
- `memberIds`: number[] (members that should be in the team after save)

```json
{
  "oldName": "Site Alpha",
  "newName": "Site Alpha (Renamed)",
  "memberIds": [2, 5]
}
```

Expected effect:
- employees with ids in `memberIds` get `team = newName`
- employees that were previously in `oldName` but are not in `memberIds` get `team = null/undefined` (UI treats that as “Unassigned”)

---

## 2. Create New Employee

**When:** User submits "Add New Employee" from the list page.  
**Payload:** Body for create (no `id`); backend is expected to assign `id`.

### Create – JSON to send (request body)

```json
{
  "name": "Full name",
  "email": "email@company.com",
  "phone": "+1 (555) 123-4567",
  "position": "Project Manager",
  "department": "Project Management",
  "team": "Optional team name",
  "status": "active",
  "hireDate": "2024-01-15",
  "address": "Street address",
  "manager": "Manager name",
  "remuneration": 40,
  "otherOverheads": 8,
  "hourlyRate": 48
}
```

**Field rules:**

- **Required:** `name`, `email`, `position`, `department`
- **status:** `"active"` | `"inactive"` | `"on-leave"` (default `"active"`)
- **hireDate:** ISO date string; if omitted, frontend may send today’s date
- **Optional:** `phone`, `team`, `address`, `manager`, `remuneration`, `otherOverheads`, `hourlyRate`
- **hourlyRate:** Can be derived on frontend as `remuneration + otherOverheads` when both are set

---

## 3. Update Employee (Edit)

**When:** User edits from list page (Edit dialog) or from details page (Edit sheet).  
**Payload:** Full employee object including `id`.

### Update – JSON to send (request body)

Same shape as **Employee** (list item), including `id`:

```json
{
  "id": 1,
  "name": "Omar Al-Farsi",
  "email": "omar.alfarsi@dallahfitout.com",
  "phone": "+971 4 123 4567",
  "position": "Project Manager",
  "department": "Project Management",
  "team": "Dubai Mall Retail Fit-out",
  "status": "active",
  "hireDate": "2022-03-15",
  "avatar": null,
  "address": null,
  "manager": null,
  "remuneration": 40,
  "otherOverheads": 8,
  "hourlyRate": 48,
  "activeTasks": 3,
  "hoursThisWeek": 40,
  "overtimeHoursThisWeek": null,
  "deviceName": "Sarah-MacBook"
}
```

**Field rules:** Same as **Employee** in the list; `id` is required for update.

---

## 4. Employee Details Page (`/app/employees/:employeeId`)

**Expected:** One employee by `employeeId` (numeric), plus optional related data for tabs.

### Details – Single employee (expected JSON)

Same as one element of the **list** (full `Employee` object). The page uses this for the header and the "Details" tab.

### Details – Assigned tasks (for Tasks tab)

```json
[
  {
    "id": "t1",
    "title": "Retail site handover checklist",
    "projectName": "Retail Fit-out",
    "status": "In Progress",
    "dueDate": "2025-03-15",
    "priority": "high"
  }
]
```

**priority:** `"low"` | `"medium"` | `"high"`

### Details – Assigned projects (for Projects tab)

```json
[
  {
    "id": "p1",
    "name": "Retail Fit-out",
    "role": "Project Manager",
    "progress": 78,
    "status": "Active"
  }
]
```

### Details – Performance (for Performance tab)

```json
[
  {
    "week": "Week 1",
    "hours": 38,
    "tasksCompleted": 4,
    "productivity": 72
  },
  {
    "week": "Week 2",
    "hours": 40,
    "tasksCompleted": 5,
    "productivity": 85
  }
]
```

### Details – Leave records (for Leave Report tab)

```json
[
  {
    "id": "l1",
    "type": "Annual",
    "startDate": "2025-01-06",
    "endDate": "2025-01-10",
    "days": 5,
    "status": "Approved"
  }
]
```

---

## 5. User Report Page (`/app/employees/:userId/report`)

**Route params:** `userId` (number).  
**Navigation state (optional):** Passed when navigating from list "View Report":

```json
{
  "reportUser": {
    "id": 1,
    "name": "Omar Al-Farsi",
    "deviceName": "Sarah-MacBook"
  }
}
```

### Report – Screenshots API response (expected JSON)

```json
{
  "screenshots": [
    {
      "screenshotId": 101,
      "userId": 1,
      "sessionId": 5,
      "fileName": "screenshot_20240314_120000.png",
      "blobUrl": "https://...",
      "fileSize": 256000,
      "captureTime": "2024-03-14T12:00:00Z",
      "uploadTime": "2024-03-14T12:01:00Z",
      "createdAt": "2024-03-14T12:01:00Z"
    }
  ],
  "totalCount": 42,
  "pageNumber": 1,
  "pageSize": 12,
  "totalPages": 4
}
```

### Report – Activity logs API response (expected JSON)

```json
{
  "success": true,
  "message": "OK",
  "data": {
    "topApplications": [
      {
        "applicationName": "Chrome",
        "fileCategory": "Browser",
        "totalMinutesUsed": 120,
        "totalActivityCount": 45,
        "lastUsed": "2024-03-14T12:00:00Z",
        "projects": [
          {
            "project": "Retail Fit-out",
            "minutesUsed": 80,
            "activityCount": 30,
            "lastUsed": "2024-03-14T11:30:00Z"
          }
        ]
      }
    ],
    "systemIdleLogs": {
      "summary": {
        "totalIdlePeriods": 3,
        "totalIdleMinutes": 25,
        "averageIdleMinutes": 8.3,
        "longestIdleMinutes": 15,
        "shortestIdleMinutes": 5,
        "firstIdleStart": "2024-03-14T10:00:00Z",
        "lastIdleEnd": "2024-03-14T11:00:00Z"
      },
      "idlePeriods": [
        {
          "idleStart": "2024-03-14T10:00:00Z",
          "idleEnd": "2024-03-14T10:15:00Z",
          "idleDurationSeconds": 900
        }
      ]
    },
    "recentActivity": [],
    "sessionSummary": {}
  }
}
```

---

## Quick reference table

| Section | Direction | JSON usage |
|--------|------------|------------|
| Employee list | Response | Array of `Employee` (or `ApiUsersResponse.data` mapped to `Employee[]`) |
| Create employee | Request | `Omit<Employee, "id">` (no `id`) |
| Update employee | Request | Full `Employee` (with `id`) |
| Employee details | Response | One `Employee` + optional tasks, projects, performance weeks, leave records |
| User report – navigation | State | `{ reportUser: { id, name, deviceName? } }` |
| User report – screenshots | Response | `{ screenshots[], totalCount, pageNumber, pageSize, totalPages }` |
| User report – activity logs | Response | `{ success, message, data: { topApplications, systemIdleLogs, recentActivity, sessionSummary } }` |

---

*Generated from `src/app/routes/AppRouter.tsx` and employee modules/pages.*

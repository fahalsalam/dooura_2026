# Company Overview API Contract

**Page:** `/app/admin?view=company` (`CompanyOverviewDashboard`)  
**Audience:** Backend + Frontend  
**Base URL:** `/api/v1`  
**Auth:** `Authorization: Bearer <token>`  
**Tenant:** taken from the token. Do not send `companyId` or `clientId`.

The page is still on sample data. These endpoints replace that sample. The UI has **one filter**: the time range in the hero (`7 days`, `30 days`, `90 days`). There is no search box, department picker, status picker, or project picker on this page.

These are **GET** routes. There is **no request body**. Filters go on the query string.

---

## Shared response envelope

Every endpoint returns this wrapper. `data` is an object or an array, as specified per route.

```json
{
  "success": true,
  "message": "OK",
  "statusCode": 200,
  "data": {},
  "errors": null,
  "timestamp": "2026-10-08T10:30:00.000Z",
  "traceId": "optional"
}
```

| Field | Rules |
|-------|--------|
| `success` | `true` on 200 |
| `message` | Short status text |
| `statusCode` | HTTP status |
| `data` | Payload below. `null` or `[]` when there is nothing to show |
| `errors` | `null` on success |

**Dates:** UTC ISO-8601 with `Z` (`2026-10-24T00:00:00.000Z`). Never return a bare datetime with no offset.  
**Counts and percents:** numbers, not strings. The UI formats `+3` / `-12` from `delta`.  
**Empty company:** return zeros and empty arrays. Do not 404.

---

## Filter options (every route)

Send the same query string on every call so one range change can refresh the page.

| Query param | Required | Default | Allowed values | What it changes |
|-------------|----------|---------|----------------|-----------------|
| `range` | no | `7d` | `7d` \| `30d` \| `90d` | Task throughput buckets, KPI `delta`, and KPI `spark` |
| `projectLimit` | no | `5` | integer `1`–`20` | How many rows `GET /getCompanyOverviewProjects` returns. The card shows 5 and links “View all” to `/app/projects` |

Unknown `range` → `400` with `message: "range must be 7d, 30d, or 90d"`.

### What `range` means

| Value | Window | Previous window (for `delta`) | Throughput bucket |
|-------|--------|-------------------------------|-------------------|
| `7d` | Today and the previous 6 days, in the company timezone | The 7 days before that | One point per day. `label` is a short weekday (`Mon` … `Sun`), oldest first |
| `30d` | Today and the previous 29 days | The 30 days before that | One point per week. `label` is `W1` … `W4` (or `W5` when the window crosses 5 weeks) |
| `90d` | Today and the previous 89 days | The 90 days before that | One point per calendar month. `label` is a short month (`Jul`, `Aug`, `Sep`) |

`delta` = current window value minus previous window value.  
`trend` is `up` when `delta > 0`, `down` when `delta < 0`, `flat` when `delta` is `0`.  
`spark` is the same series as the throughput window, one number per bucket, oldest first. For `7d` that is 7 points.

### Widgets that ignore `range`

These are a **live snapshot** (right now), not a history:

- Hero checked-in chip
- Project health
- Projects list
- Needs attention
- Need to review
- Workforce right now
- Departments

Still accept `range` on those routes and ignore it, so the client can pass one query string everywhere.

---

## 1. `GET /getCompanyOverviewSummary?range=7d`

Hero line and the five KPI tiles.

### Query

`range` — see filter table. Default `7d`.

### Response `data`

```json
{
  "checkedInCount": 42,
  "peopleCount": 58,
  "overdueCount": 9,
  "reviewCount": 4,
  "kpis": {
    "people": {
      "value": 58,
      "hint": "42 checked in",
      "delta": 3,
      "trend": "up",
      "spark": [50, 52, 51, 54, 55, 55, 58]
    },
    "workingNow": {
      "value": 31,
      "hint": "74% of checked-in",
      "delta": 4,
      "trend": "up",
      "spark": [22, 27, 30, 26, 33, 29, 31]
    },
    "activeProjects": {
      "value": 12,
      "internalCount": 3,
      "hint": "3 internal",
      "delta": 1,
      "trend": "up",
      "spark": [9, 10, 10, 11, 11, 11, 12]
    },
    "openTasks": {
      "value": 186,
      "dueThisWeek": 41,
      "hint": "41 due this week",
      "delta": -12,
      "trend": "down",
      "spark": [214, 208, 205, 199, 196, 192, 186]
    },
    "overdue": {
      "value": 9,
      "newToday": 2,
      "hint": "2 new today",
      "delta": 2,
      "trend": "up",
      "spark": [5, 6, 6, 7, 7, 7, 9]
    }
  }
}
```

| Field | Meaning |
|-------|---------|
| `checkedInCount` | People with an open attendance session today. Hero chip: “42 of 58 checked in” |
| `peopleCount` | Active people in the company. Same number as `kpis.people.value` |
| `overdueCount` | Open tasks past due. Hero subtitle |
| `reviewCount` | Items waiting on the signed-in user. Same count as `GET /getCompanyReviewQueue` |
| `kpis.*.value` | Big number on the tile. Integer ≥ 0 |
| `kpis.*.hint` | Grey caption under the number. Server-built so the UI does not rephrase it |
| `kpis.*.delta` | Integer. UI renders `+3` or `-12`. Compared with the previous `range` window |
| `kpis.*.trend` | `up` \| `down` \| `flat` |
| `kpis.*.spark` | Non-empty array of numbers, one per bucket in `range` |
| `kpis.activeProjects.internalCount` | Active projects with no external client |
| `kpis.openTasks.dueThisWeek` | Open tasks due in the current calendar week |
| `kpis.overdue.newToday` | Tasks that became overdue today |

`hint` strings the UI shows today:

| Tile | `hint` |
|------|--------|
| People | `"{checkedInCount} checked in"` |
| Working now | `"{percent}% of checked-in"` where percent = `workingNow / checkedInCount` (0 when nobody is checked in) |
| Active projects | `"{internalCount} internal"` |
| Open tasks | `"{dueThisWeek} due this week"` |
| Overdue | `"{newToday} new today"` |

An overdue `delta` above 0 is bad news. The UI treats that tile as `changeGood: false`. Other tiles treat `up` as good.

---

## 2. `GET /getCompanyTaskThroughput?range=7d`

“Task throughput” chart: tasks created vs tasks completed.

### Query

`range` — required for correct buckets. Default `7d` if omitted.

### Response `data`

```json
{
  "range": "7d",
  "caption": "last 7 days",
  "points": [
    { "label": "Mon", "created": 24, "completed": 18 },
    { "label": "Tue", "created": 31, "completed": 26 },
    { "label": "Wed", "created": 22, "completed": 29 },
    { "label": "Thu", "created": 28, "completed": 33 },
    { "label": "Fri", "created": 19, "completed": 27 },
    { "label": "Sat", "created": 6, "completed": 9 },
    { "label": "Sun", "created": 4, "completed": 5 }
  ]
}
```

`30d` example:

```json
{
  "range": "30d",
  "caption": "last 30 days",
  "points": [
    { "label": "W1", "created": 112, "completed": 98 },
    { "label": "W2", "created": 124, "completed": 118 },
    { "label": "W3", "created": 109, "completed": 126 },
    { "label": "W4", "created": 131, "completed": 140 }
  ]
}
```

`90d` example:

```json
{
  "range": "90d",
  "caption": "last 90 days",
  "points": [
    { "label": "Jul", "created": 402, "completed": 361 },
    { "label": "Aug", "created": 438, "completed": 417 },
    { "label": "Sep", "created": 465, "completed": 471 }
  ]
}
```

| Field | Rules |
|-------|--------|
| `range` | Echo the resolved range |
| `caption` | `last 7 days` \| `last 30 days` \| `last 90 days` |
| `points[].label` | Bucket label from the table above |
| `points[].created` | Tasks created in that bucket. Integer ≥ 0 |
| `points[].completed` | Tasks completed in that bucket. Integer ≥ 0 |

Include a point for every bucket in the window, even when both counts are `0`. The UI sums `created` and `completed` itself.

---

## 3. `GET /getCompanyProjectHealth`

“Project health” donut. Counts of **active** projects only (not completed or archived).

### Query

None used. `range` is accepted and ignored.

### Response `data`

```json
{
  "total": 12,
  "slices": [
    { "key": "on-track", "name": "On track", "value": 6 },
    { "key": "in-review", "name": "In review", "value": 2 },
    { "key": "at-risk", "name": "At risk", "value": 3 },
    { "key": "delayed", "name": "Delayed", "value": 1 }
  ]
}
```

| `key` | `name` shown | Rule |
|-------|----------------|------|
| `on-track` | On track | Active, due date in the future, not waiting on review, not flagged at risk |
| `in-review` | In review | Active and status is review / waiting on sign-off |
| `at-risk` | At risk | Active, not yet past due, flagged at risk |
| `delayed` | Delayed | Active and past due date |

Always return all four slices, in this order, with `value: 0` when empty. `total` equals the sum of `value`. The UI picks the colours.

---

## 4. `GET /getCompanyOverviewProjects?projectLimit=5`

“Projects” list on the overview card.

### Query

| Param | Default | Allowed |
|-------|---------|---------|
| `projectLimit` | `5` | `1`–`20` |

Sort: most recently updated active project first. Skip completed and archived.

### Response `data` (array)

```json
[
  {
    "projectId": 101,
    "name": "Harbour Portal",
    "client": "Northwind",
    "progress": 72,
    "status": "in-progress",
    "dueDate": "2026-10-24T00:00:00.000Z",
    "owner": {
      "userId": 12,
      "name": "Amina Shah",
      "initials": "AS"
    }
  }
]
```

| Field | Rules |
|-------|--------|
| `projectId` | Integer. Row click goes to `/app/projects/{projectId}` |
| `name` | Project name |
| `client` | Client name, or `"Internal"` when there is no client |
| `progress` | Integer `0`–`100` |
| `status` | `in-progress` \| `review` \| `delayed` \| `on-hold` |
| `dueDate` | UTC date, or `null` when unset. UI formats it as `24 Oct` |
| `owner` | `null` when unassigned. `initials` is two letters |

---

## 5. `GET /getCompanyAttentionItems`

“Needs attention” card. Company-wide items worth a look today.

### Query

None used. `range` is accepted and ignored.

### Response `data` (array)

```json
[
  {
    "id": "project-overdue-44",
    "title": "Intranet Refresh is past its due date",
    "detail": "Delivery · 6 open tasks still in progress",
    "severity": "high",
    "actionLabel": "Open project",
    "actionPath": "/app/projects/44"
  },
  {
    "id": "tasks-overdue",
    "title": "9 tasks are overdue across 4 projects",
    "detail": "Most are in Engineering and Delivery",
    "severity": "medium",
    "actionLabel": "View tasks",
    "actionPath": "/app/tasks"
  },
  {
    "id": "attendance-idle",
    "title": "3 people are checked in with no task running",
    "detail": "Time is accruing without a task",
    "severity": "medium",
    "actionLabel": "See attendance",
    "actionPath": "/app/attendance"
  },
  {
    "id": "projects-unowned",
    "title": "2 projects have no owner assigned",
    "detail": "Atlas Billing and Vendor Onboarding",
    "severity": "low",
    "actionLabel": "Assign owners",
    "actionPath": "/app/projects"
  }
]
```

| Field | Rules |
|-------|--------|
| `id` | Stable string. Unique in the list |
| `title` | One sentence |
| `detail` | One line of context |
| `severity` | `high` \| `medium` \| `low` |
| `actionLabel` | Button text |
| `actionPath` | In-app path. Must start with `/app/` |

Return `[]` when nothing needs attention. Cap the list at 8 items, highest severity first.

Suggested item types (include one only when the count is greater than 0):

| `id` prefix | When to include | `severity` | `actionPath` |
|-------------|-----------------|------------|--------------|
| `project-overdue-{projectId}` | An active project is past `dueDate` | `high` | `/app/projects/{projectId}` |
| `tasks-overdue` | One or more open tasks are past due | `medium` | `/app/tasks` |
| `attendance-idle` | Checked-in people with no running task | `medium` | `/app/attendance` |
| `projects-unowned` | Active projects with no owner | `low` | `/app/projects` |

---

## 6. `GET /getCompanyReviewQueue`

“Need to review”. Tasks and projects waiting on the **signed-in user**.

### Query

None used. `range` is accepted and ignored.

### Response `data` (array)

```json
[
  {
    "kind": "Project",
    "id": 18,
    "title": "Field Service App",
    "detail": "Fabrikam · ready for sign-off",
    "owner": {
      "userId": 12,
      "name": "Amina Shah",
      "initials": "AS"
    },
    "actionPath": "/app/projects/18"
  },
  {
    "kind": "Task",
    "id": 640,
    "title": "Checkout flow QA",
    "detail": "Harbour Portal · submitted yesterday",
    "owner": {
      "userId": 27,
      "name": "Leo Martins",
      "initials": "LM"
    },
    "actionPath": "/app/tasks/640"
  }
]
```

| Field | Rules |
|-------|--------|
| `kind` | `Project` \| `Task` |
| `id` | Project id or task id |
| `title` | Name shown on the row |
| `detail` | One line, e.g. client and why it is waiting |
| `owner` | Person who submitted it. `initials` is two letters |
| `actionPath` | `/app/projects/{id}` or `/app/tasks/{id}` |

Oldest waiting item first. Cap at 20. `reviewCount` on the summary endpoint must equal this list’s length before the cap, or the capped length if you cap both the same way. Prefer returning the full queue up to 20 and setting `reviewCount` to that length.

---

## 7. `GET /getCompanyWorkforceNow`

“Workforce right now”. Live presence. Not historical.

### Query

None used. `range` is accepted and ignored.

### Response `data`

```json
{
  "total": 58,
  "buckets": [
    { "key": "working", "label": "Working", "value": 31 },
    { "key": "on-break", "label": "On break", "value": 7 },
    { "key": "idle", "label": "Idle", "value": 4 },
    { "key": "not-in", "label": "Not in", "value": 16 }
  ]
}
```

| `key` | Who counts |
|-------|------------|
| `working` | Checked in and a task timer is running |
| `on-break` | Checked in and on break or lunch |
| `idle` | Checked in, not on break, no task timer running |
| `not-in` | Active people who are not checked in today |

Always return all four buckets, in this order. `total` is the sum of `value` and should match `peopleCount` on the summary. The UI computes each percent as `value / total`.

---

## 8. `GET /getCompanyDepartmentLoad`

“Departments”. Headcount and open tasks. Bar length is `openTasks / max(openTasks)` and is computed in the UI.

### Query

None used. `range` is accepted and ignored.

### Response `data` (array)

```json
[
  { "departmentId": 1, "name": "Engineering", "people": 22, "openTasks": 64 },
  { "departmentId": 2, "name": "Design", "people": 8, "openTasks": 21 },
  { "departmentId": 3, "name": "Delivery", "people": 11, "openTasks": 38 },
  { "departmentId": 4, "name": "Operations", "people": 9, "openTasks": 17 },
  { "departmentId": 5, "name": "Finance", "people": 5, "openTasks": 9 },
  { "departmentId": 6, "name": "People", "people": 3, "openTasks": 6 }
]
```

| Field | Rules |
|-------|--------|
| `departmentId` | Integer |
| `name` | Department name |
| `people` | Active people in that department. Integer ≥ 0 |
| `openTasks` | Tasks not completed, assigned to people in that department. Integer ≥ 0 |

Sort by `openTasks` descending. Omit departments with `people = 0` and `openTasks = 0`.

---

## Calls the page makes

On load, and again when the range buttons change:

| Call | Uses `range` |
|------|----------------|
| `GET /getCompanyOverviewSummary?range=` | yes (KPI delta + spark) |
| `GET /getCompanyTaskThroughput?range=` | yes |
| `GET /getCompanyProjectHealth` | no |
| `GET /getCompanyOverviewProjects?projectLimit=5` | no |
| `GET /getCompanyAttentionItems` | no |
| `GET /getCompanyReviewQueue` | no |
| `GET /getCompanyWorkforceNow` | no |
| `GET /getCompanyDepartmentLoad` | no |

Default range on first paint is `7d`.

Hero date (“Thursday, 8 October”) is formatted in the browser. Do not send it.

Buttons that only navigate, and need no API:

| Button | Path |
|--------|------|
| View reports | `/app/reports` |
| All projects | `/app/projects` |
| Projects → View all | `/app/projects` |

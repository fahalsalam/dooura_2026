# Task Timer API Contract (Updated)

**Audience:** Backend + Frontend  
**Base URL:** `/api/v1`  
**Related swagger endpoints:**
- `POST /postTaskTimerAction`
- `GET /getTaskTimerLog`
- `GET /getRunningTask`
- `GET /getRunningTaskCount`

## Why this update is required

The portal timer must survive:

1. **Navigate away and back** (in-memory timer kept)
2. **Full page refresh** (must rebuild from API)

Today refresh often resets to `00:00:00` or jumps by **~5h 30m** (IST offset) because:

| Problem | Effect |
|--------|--------|
| Datetimes returned **without `Z` / offset** | Browser parses as local → live clock skewed by +05:30 |
| `getRunningTask` missing **`elapsedSeconds`** | Frontend cannot rebuild session after refresh |
| Pause rows reuse an old **`startTime`** | Pause/resume inflates totals |
| No typed response schemas in swagger for log / running task | Clients guess field names and units |

---

## Design rules (must follow)

1. **All datetimes = UTC ISO-8601 with `Z`**  
   Example: `2026-10-03T08:36:00.000Z`  
   Never return bare `2026-10-03T08:36:00` (no timezone).

2. **Durations = integer seconds** (preferred) or integer milliseconds  
   Always document the unit in the field name (`elapsedSeconds` / `elapsedMs`).

3. **Open session vs completed legs**
   - Open `start` row: `endTime = null`
   - `pause` / `stop` rows: both `startTime` and `endTime` set; duration = `endTime - startTime` for **that segment only**

4. **`startTime` on pause/stop** = the **current segment** open time (last `start` / resume), **not** the first start of the day/task.

5. **Server is source of truth after refresh.** Client may keep a local clock while the tab is open; on reload it must restore from API.

---

## 1. `POST /postTaskTimerAction`

### Request (already in swagger — keep; clarify semantics)

```json
{
  "taskId": 6,
  "projectId": 1,
  "action": "start",
  "note": "Working on implementation",
  "occurredAt": "2026-10-03T08:36:00.000Z",
  "startTime": "2026-10-03T08:36:00.000Z",
  "endTime": null,
  "subtaskId": null
}
```

| Field | Required | Rules |
|-------|----------|--------|
| `taskId` | yes | Task id used by `patchTaskStatus` / timer log |
| `projectId` | yes | Project id |
| `action` | yes | `start` \| `pause` \| `stop` (case-insensitive) |
| `note` | no | Free text |
| `occurredAt` | yes | When the action happened (**UTC `Z`**) |
| `startTime` | no* | Segment open time (**UTC `Z`**) |
| `endTime` | no* | Segment close time (**UTC `Z`**) or `null` |
| `subtaskId` | no | GUID when tracking a subtask |

\*Semantics by action:

| Action | `startTime` | `endTime` |
|--------|-------------|-----------|
| `start` (or resume) | = `occurredAt` (segment opens) | `null` |
| `pause` | = previous segment start | = `occurredAt` |
| `stop` | = previous segment start | = `occurredAt` |

### Response (add to swagger)

```json
{
  "success": true,
  "message": "Timer started",
  "statusCode": 200,
  "data": {
    "timerEntryId": 12345,
    "taskId": 6,
    "projectId": 1,
    "action": "start",
    "occurredAt": "2026-10-03T08:36:00.000Z",
    "startTime": "2026-10-03T08:36:00.000Z",
    "endTime": null,
    "isRunning": true,
    "elapsedSeconds": 0,
    "accumulatedSeconds": 0,
    "totalTimeSpentSeconds": 0
  }
}
```

| `data` field | Meaning |
|--------------|---------|
| `isRunning` | `true` after `start`; `false` after `pause`/`stop` |
| `elapsedSeconds` | Open segment length right now (0 just after start/resume) |
| `accumulatedSeconds` | Completed legs **in current open block** (since last `stop`) |
| `totalTimeSpentSeconds` | Lifetime completed time for the task (all finished legs) |

---

## 2. `GET /getTaskTimerLog?taskId=&projectId=`

### Response (add typed schema to swagger)

```json
{
  "success": true,
  "message": "OK",
  "statusCode": 200,
  "data": [
    {
      "timerEntryId": 101,
      "taskId": 6,
      "projectId": 1,
      "action": "start",
      "note": "",
      "occurredAt": "2026-10-03T08:00:00.000Z",
      "startTime": "2026-10-03T08:00:00.000Z",
      "endTime": null,
      "recordedAt": "2026-10-03T08:00:00.100Z",
      "actorUserId": 12,
      "userName": "DILSHAD",
      "subtaskId": null
    },
    {
      "timerEntryId": 102,
      "taskId": 6,
      "projectId": 1,
      "action": "pause",
      "note": "Break",
      "occurredAt": "2026-10-03T08:20:00.000Z",
      "startTime": "2026-10-03T08:00:00.000Z",
      "endTime": "2026-10-03T08:20:00.000Z",
      "recordedAt": "2026-10-03T08:20:00.100Z",
      "actorUserId": 12,
      "userName": "DILSHAD",
      "subtaskId": null
    },
    {
      "timerEntryId": 103,
      "taskId": 6,
      "projectId": 1,
      "action": "start",
      "note": "Resume",
      "occurredAt": "2026-10-03T08:36:00.000Z",
      "startTime": "2026-10-03T08:36:00.000Z",
      "endTime": null,
      "recordedAt": "2026-10-03T08:36:00.050Z",
      "actorUserId": 12,
      "userName": "DILSHAD",
      "subtaskId": null
    }
  ]
}
```

### How the portal rebuilds the clock from logs

```
block = rows after last action=stop
accumulatedSeconds = sum(endTime - startTime) for pause|stop in block
if latest action == start:
  isRunning = true
  elapsedSeconds = nowUtc - latest.startTime
  displayTotal = accumulatedSeconds + elapsedSeconds
else if latest action == pause:
  isRunning = false
  displayTotal = accumulatedSeconds
else:
  no active timer
```

**Critical:** For the resume row above, `startTime` must be `08:36Z`, **not** `08:00Z`.

---

## 3. `GET /getRunningTask?projectId=` (optional filter)

This is the **primary refresh API**. It must return enough to rebuild a live timer without guessing timezones.

### Response (add typed schema to swagger)

```json
{
  "success": true,
  "message": "OK",
  "statusCode": 200,
  "data": [
    {
      "taskId": 6,
      "taskAId": 6,
      "projectId": 1,
      "projectName": "Beach Mart",
      "title": "test 20",
      "status": "in-progress",
      "priority": "medium",
      "action": "start",
      "isRunning": true,
      "timerEntryId": 103,
      "startedAt": "2026-10-03T08:36:00.000Z",
      "elapsedSeconds": 742,
      "accumulatedSeconds": 1200,
      "totalTimeSpentSeconds": 1200,
      "serverNow": "2026-10-03T08:48:22.000Z"
    }
  ]
}
```

| Field | Required | Notes |
|-------|----------|--------|
| `taskId` | yes | Same id used by timer POST / patch status |
| `taskAId` | no | If UI id differs from timer id, return both |
| `projectId` | yes | |
| `title` | yes | |
| `isRunning` | yes | Boolean — do not infer only from status |
| `action` | yes | Last timer action: `start` \| `pause` \| `stop` |
| `startedAt` | yes if running | Open segment start, **UTC `Z`** |
| `elapsedSeconds` | yes if running | **Server-computed** `serverNow - startedAt` |
| `accumulatedSeconds` | yes | Completed legs in current block |
| `totalTimeSpentSeconds` | yes | Lifetime completed seconds |
| `serverNow` | strongly recommended | Lets client detect clock skew |

`data` may be a **single object** or an **array**; portal already accepts both.

### Refresh algorithm (portal)

```
row = getRunningTask match for this task
if row.isRunning:
  startedAtMs = Date.parse(row.startedAt)        // must include Z
  // Prefer server elapsed to avoid client clock drift:
  startedAtMs = Date.now() - row.elapsedSeconds * 1000
  accumulatedMs = row.accumulatedSeconds * 1000
  display = accumulatedMs + (now - startedAtMs)
else if latest log is pause:
  show accumulated only
else:
  no timer
```

---

## 4. `GET /getRunningTaskCount`

Keep as-is for badge counts. Prefer deriving count from `getRunningTask` rows where `isRunning === true` when the list is already loaded (avoids mismatch).

---

## 5. Task details time fields

On `GET /getTask/{id}` (and list payloads), expose:

```json
{
  "totalTimeSpentSeconds": 1200,
  "isTimerRunning": true,
  "currentSegmentStartedAt": "2026-10-03T08:36:00.000Z",
  "currentSegmentElapsedSeconds": 742
}
```

> Today swagger/UI often treat `totalTimeSpent` ambiguously (seconds vs minutes).  
> **New name with unit suffix is required** (`totalTimeSpentSeconds`).

---

## 6. Swagger schemas to add

Add these components and wire them into the path responses:

### `TaskTimerLogItem`

```json
{
  "type": "object",
  "properties": {
    "timerEntryId": { "type": "integer", "format": "int64" },
    "taskId": { "type": "integer", "format": "int32" },
    "projectId": { "type": "integer", "format": "int32" },
    "action": { "type": "string", "enum": ["start", "pause", "stop"] },
    "note": { "type": "string", "nullable": true },
    "occurredAt": { "type": "string", "format": "date-time" },
    "startTime": { "type": "string", "format": "date-time", "nullable": true },
    "endTime": { "type": "string", "format": "date-time", "nullable": true },
    "recordedAt": { "type": "string", "format": "date-time" },
    "actorUserId": { "type": "integer", "format": "int32" },
    "userName": { "type": "string" },
    "subtaskId": { "type": "string", "nullable": true }
  },
  "additionalProperties": false
}
```

### `RunningTaskItem`

```json
{
  "type": "object",
  "required": ["taskId", "projectId", "title", "isRunning", "action"],
  "properties": {
    "taskId": { "type": "integer", "format": "int32" },
    "taskAId": { "type": "integer", "format": "int32", "nullable": true },
    "projectId": { "type": "integer", "format": "int32" },
    "projectName": { "type": "string", "nullable": true },
    "title": { "type": "string" },
    "status": { "type": "string" },
    "priority": { "type": "string", "nullable": true },
    "action": { "type": "string", "enum": ["start", "pause", "stop"] },
    "isRunning": { "type": "boolean" },
    "timerEntryId": { "type": "integer", "format": "int64", "nullable": true },
    "startedAt": { "type": "string", "format": "date-time", "nullable": true },
    "elapsedSeconds": { "type": "integer", "format": "int32" },
    "accumulatedSeconds": { "type": "integer", "format": "int32" },
    "totalTimeSpentSeconds": { "type": "integer", "format": "int32" },
    "serverNow": { "type": "string", "format": "date-time" }
  },
  "additionalProperties": false
}
```

### `PostTaskTimerActionResult`

```json
{
  "type": "object",
  "properties": {
    "timerEntryId": { "type": "integer", "format": "int64" },
    "taskId": { "type": "integer", "format": "int32" },
    "projectId": { "type": "integer", "format": "int32" },
    "action": { "type": "string" },
    "occurredAt": { "type": "string", "format": "date-time" },
    "startTime": { "type": "string", "format": "date-time", "nullable": true },
    "endTime": { "type": "string", "format": "date-time", "nullable": true },
    "isRunning": { "type": "boolean" },
    "elapsedSeconds": { "type": "integer", "format": "int32" },
    "accumulatedSeconds": { "type": "integer", "format": "int32" },
    "totalTimeSpentSeconds": { "type": "integer", "format": "int32" }
  },
  "additionalProperties": false
}
```

---

## 7. Acceptance tests (backend)

1. **Start → wait 30s → refresh page**  
   UI shows ~30s (not `00:00`, not ~5h30m).

2. **Start → pause at 2m → resume → wait 1m → refresh**  
   Display ≈ `3m` (`accumulated 2m + live 1m`).

3. **Start → navigate to project → back (no refresh)**  
   Clock continues; no jump.

4. **Pause row `startTime`** equals the **last start/resume**, not the first start of the task.

5. Every datetime in JSON includes `Z` or an explicit offset.

---

## 8. Frontend alignment (portal)

Once the backend returns the fields above:

| Client behavior | Uses |
|-----------------|------|
| Live session while tab open | Local `startedAtMs` + `accumulatedMs` |
| Full refresh | `getRunningTask.elapsedSeconds` + `accumulatedSeconds` |
| Time Logs / analytics | `getTaskTimerLog` completed legs |
| Total spent header | `totalTimeSpentSeconds + elapsedSeconds` (if running) |

Until `elapsedSeconds` is present on `getRunningTask`, refresh restore remains best-effort from timer logs with UTC-normalized timestamps.

---

## 9. Minimal backend change set (priority order)

1. **P0** — Persist/return all timer datetimes as UTC with `Z`.
2. **P0** — Add `elapsedSeconds`, `accumulatedSeconds`, `isRunning`, `startedAt` on `getRunningTask`.
3. **P0** — Fix pause/stop `startTime` to current segment only.
4. **P1** — Return the same snapshot fields from `postTaskTimerAction`.
5. **P1** — Publish swagger schemas for log + running task responses.
6. **P2** — Add `totalTimeSpentSeconds` on task details (unit-clear).

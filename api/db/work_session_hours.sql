-- Correct work hours in the reports and dashboards.
-- trnntbl_WorkSessions keeps its totals in MILLISECONDS; the procedures below read them as seconds, so hours were
-- 1000 times too high, and people who had not checked out yet counted as 0.
-- The late report also compared UTC check-in times with a local shift start (@UtcOffsetMinutes is new).
--
-- Safe to run more than once. On the first run it stops, without changing anything, if a procedure on this server
-- is not the version these corrections were written for (spaces and line breaks are ignored).
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET NOEXEC OFF;
GO
IF OBJECT_ID(N'dbo.VW_WorkSessionSeconds') IS NULL
BEGIN
    DECLARE @Different NVARCHAR(MAX);
    SELECT @Different = STRING_AGG(v.ProcName, N', ')
    FROM (VALUES
        (N'SP_ReportAttendance', '68B46D70C8711537274E8E6F48BF6E01545BBA867B103F0105369CB329657525'),
        (N'SP_ReportIdleBreak', '5062C5EDFF6DE4D1D62CC2EED850AE5368B826CCDEAA3D6618D8FE61CF31981B'),
        (N'SP_ReportLateShort', '6852456C0B6E6456FC0E4F18C3615DB10D670D3CE79D9BE9B9DBB29A66CB84D1'),
        (N'SP_ReportSessionDetail', '3447F150917FC5C8C12D0C76B28C7C40E1A7F6B333C397A585B117F4DF2C98C1'),
        (N'SP_ReportUtilization', '02DF2CF324F9822BAFF5D84C0C2A3C275933E1FF74D58A5DD56EF1B5F08C703A'),
        (N'SP_ReportWorkBreak', 'AEDD92255351D6ACBED7D0C57960D276041678E729EB3D96EC983D17F315E13B'),
        (N'SP_EmployeeDashboard', '3987DFCEF57CE63984DF38E495FB4292777B6C7EF73CF88617739649217CAE7E'),
        (N'SP_ManagementDashboard', '14AC0172D8F6D62BE6E31DF0A3EDA1443346AE09574FCEA397CB702306E4AEFF'),
        (N'SP_TeamManagerDashboard', '34E0627CECB0E4FC166B3A0406A62087E89420262EA39DB8781B5E7B271C3F60')
    ) AS v(ProcName, Expected)
    WHERE ISNULL(CONVERT(VARCHAR(64),HASHBYTES('SHA2_256',REPLACE(REPLACE(REPLACE(REPLACE(OBJECT_DEFINITION(OBJECT_ID(N'dbo.' + v.ProcName)),CHAR(13),N''),CHAR(10),N''),CHAR(9),N''),N' ',N'')),2), '') <> v.Expected;

    IF @Different IS NOT NULL
    BEGIN
        RAISERROR(N'Nothing was changed. These procedures differ from the expected version: %s', 16, 1, @Different);
        SET NOEXEC ON;
    END
END
GO

-- Every work session with its time in seconds. A session that is still open counts up to now; one left open for
-- more than 16 hours is a forgotten check-out and counts as 0 until the server closes it at the next check-in.
CREATE OR ALTER VIEW dbo.VW_WorkSessionSeconds
AS
SELECT
    s.SessionId, s.ClientID, s.UserID, s.SessionDate, s.CheckInTime, s.CheckOutTime, s.[Status], s.CurrentActivity,
    r.IsRunning,
    CAST(CASE WHEN s.CheckOutTime IS NOT NULL THEN ISNULL(s.TotalWorkingTime, 0) / 1000
              WHEN r.IsRunning = 1 AND r.ElapsedMs > e.AllMs THEN (r.ElapsedMs - e.AllMs) / 1000
              ELSE 0 END AS BIGINT) AS WorkingSeconds,
    CAST(CASE WHEN s.CheckOutTime IS NOT NULL THEN ISNULL(s.TotalBreakTime, 0) / 1000
              WHEN r.IsRunning = 1 THEN e.BreakMs / 1000 ELSE 0 END AS BIGINT) AS BreakSeconds,
    CAST(CASE WHEN s.CheckOutTime IS NOT NULL THEN ISNULL(s.TotalLunchTime, 0) / 1000
              WHEN r.IsRunning = 1 THEN e.LunchMs / 1000 ELSE 0 END AS BIGINT) AS LunchSeconds
FROM dbo.trnntbl_WorkSessions AS s
CROSS APPLY (SELECT
        CASE WHEN s.CheckOutTime IS NULL AND s.CheckInTime > DATEADD(HOUR, -16, SYSUTCDATETIME()) THEN 1 ELSE 0 END AS IsRunning,
        DATEDIFF_BIG(MILLISECOND, s.CheckInTime, SYSUTCDATETIME()) AS ElapsedMs) AS r
CROSS APPLY (SELECT
        ISNULL(SUM(d.Ms), 0) AS AllMs,
        ISNULL(SUM(CASE WHEN d.EntryType = N'break' THEN d.Ms END), 0) AS BreakMs,
        ISNULL(SUM(CASE WHEN d.EntryType = N'lunch' THEN d.Ms END), 0) AS LunchMs
    FROM (SELECT t.EntryType, DATEDIFF_BIG(MILLISECOND, t.StartTime, ISNULL(t.EndTime, SYSUTCDATETIME())) AS Ms
          FROM dbo.trnntbl_TimeEntries AS t
          WHERE t.SessionId = s.SessionId AND s.CheckOutTime IS NULL) AS d) AS e;
GO

CREATE OR ALTER PROCEDURE [dbo].[SP_ReportAttendance]
    @ClientID  BIGINT,
    @FromDate  DATE,
    @ToDate    DATE,
    @UserID    INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF @ClientID IS NULL OR @FromDate IS NULL OR @ToDate IS NULL
    BEGIN
        RAISERROR('@ClientID, @FromDate and @ToDate are required.', 16, 1);
        RETURN;
    END

    SELECT
        ws.SessionId                                          AS sessionId,
        ws.UserID                                             AS userId,
        ISNULL(u.UserName, CONCAT(N'User ', ws.UserID))       AS userName,
        ws.SessionDate                                        AS sessionDate,
        ws.CheckInTime                                        AS checkInTime,
        ws.CheckOutTime                                       AS checkOutTime,
        ws.WorkingSeconds        AS workingSeconds,
        ws.BreakSeconds          AS breakSeconds,
        ws.LunchSeconds          AS lunchSeconds,
        ws.[Status]                                           AS status
    FROM dbo.VW_WorkSessionSeconds AS ws
    INNER JOIN dbo.mtbl_UsersMaster AS u
        ON u.UserId = ws.UserID
       AND u.ClientID = @ClientID
       AND ws.ClientID = u.ClientID
    WHERE ws.SessionDate BETWEEN @FromDate AND @ToDate
      AND (@UserID IS NULL OR ws.UserID = @UserID)
    ORDER BY ws.SessionDate DESC, ws.CheckInTime DESC;
END
GO

CREATE OR ALTER PROCEDURE [dbo].[SP_ReportIdleBreak]
    @ClientID BIGINT,
    @FromDate DATE,
    @ToDate   DATE
AS
BEGIN
    SET NOCOUNT ON;
    IF @ClientID IS NULL OR @FromDate IS NULL OR @ToDate IS NULL
    BEGIN RAISERROR('@ClientID, @FromDate and @ToDate are required.', 16, 1); RETURN; END

    SELECT
        s.UserID                                              AS userId,
        u.UserName                                            AS userName,
        COUNT(*)                                              AS sessions,
        SUM(s.WorkingSeconds)    AS workingSeconds,
        SUM(s.BreakSeconds)      AS breakSeconds,
        SUM(s.LunchSeconds)      AS lunchSeconds
    FROM dbo.VW_WorkSessionSeconds AS s
    INNER JOIN dbo.mtbl_UsersMaster AS u ON u.UserId = s.UserID AND u.ClientID = @ClientID AND s.ClientID = u.ClientID
    WHERE s.SessionDate BETWEEN @FromDate AND @ToDate
    GROUP BY s.UserID, u.UserName
    ORDER BY SUM(s.BreakSeconds + s.LunchSeconds) DESC;
END
GO

CREATE OR ALTER PROCEDURE [dbo].[SP_ReportLateShort]
    @ClientID      BIGINT,
    @FromDate      DATE,
    @ToDate        DATE,
    @ShiftStart    TIME          = NULL,   -- defaults to 09:00
    @StandardHours DECIMAL(4, 1) = 8,
    @UtcOffsetMinutes INT        = 0       -- check-ins are stored in UTC; the shift start is local time
AS
BEGIN
    SET NOCOUNT ON;
    IF @ClientID IS NULL OR @FromDate IS NULL OR @ToDate IS NULL
    BEGIN RAISERROR('@ClientID, @FromDate and @ToDate are required.', 16, 1); RETURN; END

    DECLARE @Shift TIME = ISNULL(@ShiftStart, CAST('09:00:00' AS TIME));
    DECLARE @StdSecs BIGINT = CAST(ISNULL(@StandardHours, 8) * 3600 AS BIGINT);

    SELECT TOP (500)
        s.SessionId                                           AS sessionId,
        s.UserID                                              AS userId,
        u.UserName                                            AS userName,
        s.SessionDate                                         AS sessionDate,
        s.CheckInTime                                         AS checkInTime,
        s.WorkingSeconds         AS workingSeconds,
        CASE WHEN s.CheckInTime IS NOT NULL AND CAST(DATEADD(MINUTE, @UtcOffsetMinutes, s.CheckInTime) AS TIME) > @Shift
             THEN 1 ELSE 0 END                                AS isLate,
        CASE WHEN s.CheckInTime IS NOT NULL AND CAST(DATEADD(MINUTE, @UtcOffsetMinutes, s.CheckInTime) AS TIME) > @Shift
             THEN DATEDIFF(MINUTE, @Shift, CAST(DATEADD(MINUTE, @UtcOffsetMinutes, s.CheckInTime) AS TIME)) ELSE 0 END AS lateMinutes,
        CASE WHEN s.IsRunning = 0 AND s.WorkingSeconds < @StdSecs THEN 1 ELSE 0 END       AS isShort
    FROM dbo.VW_WorkSessionSeconds AS s
    INNER JOIN dbo.mtbl_UsersMaster AS u ON u.UserId = s.UserID AND u.ClientID = @ClientID AND s.ClientID = u.ClientID
    WHERE s.SessionDate BETWEEN @FromDate AND @ToDate
    ORDER BY s.SessionDate DESC, s.CheckInTime DESC;
END
GO

CREATE OR ALTER PROCEDURE [dbo].[SP_ReportSessionDetail]
    @ClientID  BIGINT,
    @SessionId BIGINT
AS
BEGIN
    SET NOCOUNT ON;
    IF @ClientID IS NULL OR @SessionId IS NULL
    BEGIN RAISERROR('@ClientID and @SessionId are required.', 16, 1); RETURN; END

    SELECT
        ws.SessionId                                          AS sessionId,
        ws.UserID                                             AS userId,
        ISNULL(u.UserName, CONCAT(N'User ', ws.UserID))       AS userName,
        ws.SessionDate                                        AS sessionDate,
        ws.CheckInTime                                        AS checkInTime,
        ws.CheckOutTime                                       AS checkOutTime,
        ws.WorkingSeconds        AS workingSeconds,
        ws.BreakSeconds          AS breakSeconds,
        ws.LunchSeconds          AS lunchSeconds,
        ws.[Status]                                           AS status,
        ws.CurrentActivity                                    AS currentActivity
    FROM dbo.VW_WorkSessionSeconds AS ws
    INNER JOIN dbo.mtbl_UsersMaster AS u ON u.UserId = ws.UserID AND u.ClientID = @ClientID AND ws.ClientID = u.ClientID
    WHERE ws.SessionId = @SessionId;
END
GO

CREATE OR ALTER PROCEDURE [dbo].[SP_ReportUtilization]
    @ClientID BIGINT,
    @FromDate DATE,
    @ToDate   DATE
AS
BEGIN
    SET NOCOUNT ON;
    IF @ClientID IS NULL OR @FromDate IS NULL OR @ToDate IS NULL
    BEGIN RAISERROR('@ClientID, @FromDate and @ToDate are required.', 16, 1); RETURN; END

    DECLARE @Now DATETIME2(3) = SYSUTCDATETIME();

    ;WITH ws AS (
        SELECT s.UserID,
               COUNT(*)                              AS Sessions,
               SUM(s.WorkingSeconds)    AS WorkingSecs
        FROM dbo.VW_WorkSessionSeconds AS s
        INNER JOIN dbo.mtbl_UsersMaster AS u ON u.UserId = s.UserID AND u.ClientID = @ClientID AND s.ClientID = u.ClientID
        WHERE s.SessionDate BETWEEN @FromDate AND @ToDate
        GROUP BY s.UserID
    ),
    seq AS (
        SELECT l.ActorUserId, l.Action, l.OccurredAt,
            LEAD(l.OccurredAt) OVER (PARTITION BY l.ClientID, l.TaskID, l.ActorUserId ORDER BY l.OccurredAt) AS NextAt,
            LEAD(l.Action)     OVER (PARTITION BY l.ClientID, l.TaskID, l.ActorUserId ORDER BY l.OccurredAt) AS NextAction
        FROM dbo.trntbl_TaskTimerLog AS l WHERE l.ClientID = @ClientID
    ),
    logged AS (
        SELECT ActorUserId, SUM(DATEDIFF(SECOND, OccurredAt, ISNULL(NextAt, @Now))) AS Secs
        FROM seq
        WHERE Action = N'start'
          AND (NextAction IN (N'pause', N'stop') OR (NextAt IS NULL AND OccurredAt > DATEADD(HOUR, -16, @Now)))
          AND DATEDIFF(SECOND, OccurredAt, ISNULL(NextAt, @Now)) BETWEEN 0 AND 86400
          AND CONVERT(DATE, OccurredAt) BETWEEN @FromDate AND @ToDate
        GROUP BY ActorUserId
    )
    SELECT
        u.UserId                                     AS userId,
        u.UserName                                   AS userName,
        ISNULL(w.Sessions, 0)                        AS sessions,
        CAST(ISNULL(w.WorkingSecs, 0) AS BIGINT)     AS workingSeconds,
        CAST(ISNULL(lg.Secs, 0) AS BIGINT)           AS loggedSeconds
    FROM dbo.mtbl_UsersMaster AS u
    LEFT JOIN ws AS w ON w.UserID = u.UserId
    LEFT JOIN logged AS lg ON lg.ActorUserId = u.UserId
    WHERE u.ClientID = @ClientID
      AND (ISNULL(w.WorkingSecs, 0) > 0 OR ISNULL(lg.Secs, 0) > 0)
    ORDER BY loggedSeconds DESC;
END
GO

CREATE OR ALTER PROCEDURE [dbo].[SP_ReportWorkBreak]
    @ClientID BIGINT,
    @FromDate DATE,
    @ToDate   DATE
AS
BEGIN
    SET NOCOUNT ON;
    IF @ClientID IS NULL OR @FromDate IS NULL OR @ToDate IS NULL
    BEGIN RAISERROR('@ClientID, @FromDate and @ToDate are required.', 16, 1); RETURN; END

    SELECT
        ws.UserID                                             AS userId,
        u.UserName                                            AS userName,
        COUNT(*)                                              AS sessions,
        SUM(ws.WorkingSeconds)   AS workingSeconds,
        SUM(ws.BreakSeconds)     AS breakSeconds,
        SUM(ws.LunchSeconds)     AS lunchSeconds
    FROM dbo.VW_WorkSessionSeconds AS ws
    INNER JOIN dbo.mtbl_UsersMaster AS u ON u.UserId = ws.UserID AND u.ClientID = @ClientID AND ws.ClientID = u.ClientID
    WHERE ws.SessionDate BETWEEN @FromDate AND @ToDate
    GROUP BY ws.UserID, u.UserName
    ORDER BY workingSeconds DESC;
END
GO

CREATE OR ALTER PROCEDURE [dbo].[SP_EmployeeDashboard]
    @Flag      INT,
    @ClientID  BIGINT = NULL,
    @UserID    INT = NULL,
    @TaskID    INT = NULL,
    @ProjectID INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    BEGIN TRY
        IF @Flag = 800
        BEGIN
            IF @ClientID IS NULL OR @UserID IS NULL
            BEGIN
                RAISERROR('@ClientID and @UserID are required for cards.', 16, 1);
                RETURN;
            END

            DECLARE @Today DATE = CAST(SYSUTCDATETIME() AS DATE);
            DECLARE @WeekStart DATE = DATEADD(DAY, 1 - DATEPART(WEEKDAY, @Today), @Today);
            DECLARE @WeekEnd DATE = DATEADD(DAY, 6, @WeekStart);

            ;WITH AssignedTasks AS (
                SELECT DISTINCT
                    ta.ClientID,
                    ta.TaskID,
                    ta.ProjectID
                FROM dbo.trntbl_TaskAssignees AS ta
                WHERE ta.ClientID = @ClientID
                  AND ta.UserID = @UserID
            ),
            TaskAgg AS (
                SELECT
                    totalTasks = COUNT_BIG(1),
                    completedTasks = SUM(CASE WHEN LOWER(ISNULL(t.[Status], '')) IN ('completed', 'complete', 'done', 'closed') THEN 1 ELSE 0 END),
                    activeTasks = SUM(CASE WHEN LOWER(ISNULL(t.[Status], '')) IN ('in-progress', 'in progress', 'todo', 'pending', 'review', 'paused') THEN 1 ELSE 0 END)
                FROM AssignedTasks AS at
                INNER JOIN dbo.trntbl_TaskManagement AS t
                    ON t.ClientID = at.ClientID
                   AND t.TaskID = at.TaskID
                   AND t.ProjectID = at.ProjectID
            ),
            WorkAgg AS (
                SELECT
                    todaySeconds = SUM(
                        CASE
                            WHEN ws.SessionDate = @Today THEN ws.WorkingSeconds
                            ELSE 0
                        END
                    ),
                    weekSeconds = SUM(
                        CASE
                            WHEN ws.SessionDate BETWEEN @WeekStart AND @WeekEnd THEN ws.WorkingSeconds
                            ELSE 0
                        END
                    )
                FROM dbo.VW_WorkSessionSeconds AS ws
                WHERE ws.UserID = @UserID
                  AND ws.ClientID = @ClientID
            )
            SELECT
                CAST(ISNULL(w.todaySeconds, 0) / 3600.0 AS DECIMAL(18, 2)) AS todayHours,
                CAST(ISNULL(w.weekSeconds, 0) / 3600.0 AS DECIMAL(18, 2)) AS weekHours,
                ISNULL(t.activeTasks, 0) AS activeTasks,
                completionRate = CAST(CASE WHEN ISNULL(t.totalTasks, 0) = 0 THEN 0
                                           ELSE (ISNULL(t.completedTasks, 0) * 100.0) / NULLIF(t.totalTasks, 0)
                                      END AS DECIMAL(6, 2))
            FROM TaskAgg AS t
            CROSS JOIN WorkAgg AS w;
        END

        ELSE IF @Flag = 801
        BEGIN
            IF @ClientID IS NULL OR @UserID IS NULL
            BEGIN
                RAISERROR('@ClientID and @UserID are required for my tasks.', 16, 1);
                RETURN;
            END

            ;WITH AssignedTasks AS (
                SELECT DISTINCT
                    ta.ClientID,
                    ta.TaskID,
                    ta.ProjectID
                FROM dbo.trntbl_TaskAssignees AS ta
                WHERE ta.ClientID = @ClientID
                  AND ta.UserID = @UserID
            )
            SELECT
                t.TaskAID AS taskAId,
                t.ClientID AS clientId,
                t.TaskID AS taskId,
                t.ProjectID AS projectId,
                p.ProjectName AS projectName,
                t.Title AS title,
                t.[Status] AS [status],
                t.[Priority] AS priority,
                t.DueDate AS dueDate,
                t.CreatedAt AS createdAt,
                progress = CAST(CASE WHEN LOWER(ISNULL(t.[Status], '')) IN ('completed', 'complete', 'done', 'closed') THEN 100
                                     WHEN LOWER(ISNULL(t.[Status], '')) IN ('in-progress', 'in progress', 'progress') THEN 50
                                     WHEN LOWER(ISNULL(t.[Status], '')) IN ('review') THEN 80
                                     ELSE 0
                                END AS INT)
            FROM AssignedTasks AS ta
            INNER JOIN dbo.trntbl_TaskManagement AS t
                ON t.ClientID = ta.ClientID
               AND t.TaskID = ta.TaskID
               AND t.ProjectID = ta.ProjectID
            LEFT JOIN dbo.mtbl_ProjectMaster AS p
                ON p.ClientID = t.ClientID
               AND p.ProjectID = t.ProjectID
            ORDER BY CASE WHEN t.DueDate IS NULL THEN 1 ELSE 0 END,
                     t.DueDate ASC,
                     t.CreatedAt DESC;
        END

        ELSE IF @Flag = 802
        BEGIN
            IF @ClientID IS NULL OR @UserID IS NULL
            BEGIN
                RAISERROR('@ClientID and @UserID are required for assigned projects.', 16, 1);
                RETURN;
            END

            ;WITH ProjectTaskStats AS (
                SELECT
                    t.ClientID,
                    t.ProjectID,
                    totalTasks = COUNT_BIG(1),
                    completedTasks = SUM(CASE WHEN LOWER(ISNULL(t.[Status], '')) IN ('completed', 'complete', 'done', 'closed') THEN 1 ELSE 0 END)
                FROM dbo.trntbl_TaskAssignees AS ta
                INNER JOIN dbo.trntbl_TaskManagement AS t
                    ON t.ClientID = ta.ClientID
                   AND t.TaskID = ta.TaskID
                   AND t.ProjectID = ta.ProjectID
                WHERE ta.ClientID = @ClientID
                  AND ta.UserID = @UserID
                GROUP BY t.ClientID, t.ProjectID
            )
            SELECT
                p.ProjectAID AS projectAId,
                p.ClientID AS clientId,
                p.ProjectID AS projectId,
                p.ProjectName AS projectName,
                p.[Statu] AS [status],
                p.[Priority] AS priority,
                p.EndDate AS dueDateEnd,
                assignedTaskCount = CAST(ps.totalTasks AS BIGINT),
                completedTaskCount = CAST(ps.completedTasks AS BIGINT),
                progress = CAST(CASE WHEN ps.totalTasks = 0 THEN 0
                                     ELSE (ps.completedTasks * 100.0) / NULLIF(ps.totalTasks, 0)
                                END AS DECIMAL(6, 2))
            FROM ProjectTaskStats AS ps
            INNER JOIN dbo.mtbl_ProjectMaster AS p
                ON p.ClientID = ps.ClientID
               AND p.ProjectID = ps.ProjectID
            ORDER BY p.EndDate ASC, p.ProjectID DESC;
        END

        ELSE IF @Flag = 803
        BEGIN
            IF @ClientID IS NULL OR @UserID IS NULL
            BEGIN
                RAISERROR('@ClientID and @UserID are required for activity stream.', 16, 1);
                RETURN;
            END

            SELECT TOP (100)
                h.HistoryId AS historyId,
                h.ClientID AS clientId,
                h.ProjectID AS projectId,
                h.TaskID AS taskId,
                t.Title AS taskTitle,
                h.EventType AS eventType,
                h.Title AS [title],
                h.Summary AS summary,
                h.OccurredAt AS occurredAt,
                h.ActorUserId AS actorUserId,
                u.UserName AS actorUserName
            FROM dbo.trntbl_TaskHistory AS h
            LEFT JOIN dbo.trntbl_TaskManagement AS t
                ON t.ClientID = h.ClientID
               AND t.TaskID = h.TaskID
            LEFT JOIN dbo.mtbl_UsersMaster AS u
                ON u.ClientID = h.ClientID
               AND u.UserId = h.ActorUserId
            WHERE h.ClientID = @ClientID
              AND (
                    h.ActorUserId = @UserID
                    OR h.RelatedUserId = @UserID
                    OR EXISTS (
                        SELECT 1
                        FROM dbo.trntbl_TaskAssignees AS ta
                        WHERE ta.ClientID = h.ClientID
                          AND ta.TaskID = h.TaskID
                          AND ta.ProjectID = h.ProjectID
                          AND ta.UserID = @UserID
                    )
                  )
            ORDER BY h.OccurredAt DESC, h.HistoryId DESC;
        END

        ELSE IF @Flag = 804
        BEGIN
            IF @ClientID IS NULL OR @TaskID IS NULL
            BEGIN
                RAISERROR('@ClientID and @TaskID are required for task detail.', 16, 1);
                RETURN;
            END

            IF NOT EXISTS (
                SELECT 1
                FROM dbo.trntbl_TaskManagement AS t
                WHERE t.ClientID = @ClientID
                  AND t.TaskID = @TaskID
                  AND (@ProjectID IS NULL OR t.ProjectID = @ProjectID)
            )
            BEGIN
                SELECT N'Task not found' AS [message], @TaskID AS taskId;
                RETURN;
            END

            SELECT
                t.TaskAID AS taskAId,
                t.ClientID AS clientId,
                t.TaskID AS taskId,
                t.ProjectID AS projectId,
                p.ProjectName AS projectName,
                t.Title AS title,
                t.[Description] AS [description],
                t.Notes AS notes,
                t.AssigneeID AS createdByUserId,
                createdByUserName = uc.UserName,
                t.[Status] AS [status],
                t.[Priority] AS priority,
                t.StartDate AS startDate,
                t.DueDate AS dueDate,
                t.EstimatedHours AS estimatedHours,
                t.DetailsJson AS detailsJson,
                t.CreatedAt AS createdAt,
                t.UpdatedAt AS updatedAt,
                assigneesJson = (
                    SELECT
                        ta.UserID AS userId,
                        uu.UserName AS userName
                    FROM dbo.trntbl_TaskAssignees AS ta
                    LEFT JOIN dbo.mtbl_UsersMaster AS uu
                        ON uu.ClientID = ta.ClientID
                       AND uu.UserId = ta.UserID
                    WHERE ta.ClientID = t.ClientID
                      AND ta.TaskID = t.TaskID
                      AND ta.ProjectID = t.ProjectID
                    FOR JSON PATH
                )
            FROM dbo.trntbl_TaskManagement AS t
            LEFT JOIN dbo.mtbl_ProjectMaster AS p
                ON p.ClientID = t.ClientID
               AND p.ProjectID = t.ProjectID
            LEFT JOIN dbo.mtbl_UsersMaster AS uc
                ON uc.ClientID = t.ClientID
               AND uc.UserId = t.AssigneeID
            WHERE t.ClientID = @ClientID
              AND t.TaskID = @TaskID
              AND (@ProjectID IS NULL OR t.ProjectID = @ProjectID);
        END
        ELSE IF @Flag = 805
        BEGIN
            IF @ClientID IS NULL OR @UserID IS NULL
            BEGIN
                RAISERROR('@ClientID and @UserID are required for notifications.', 16, 1);
                RETURN;
            END

            IF OBJECT_ID(N'dbo.trntbl_UserNotifications', N'U') IS NULL
            BEGIN
                RAISERROR('Table dbo.trntbl_UserNotifications does not exist. Run the trntbl_UserNotifications CREATE TABLE script.', 16, 1);
                RETURN;
            END

            SELECT TOP (100)
                n.NotificationId AS notificationId,
                n.ClientID AS clientId,
                n.UserID AS userId,
                n.Title AS title,
                n.Message AS message,
                n.[Type] AS [type],
                n.IsRead AS isRead,
                n.CreatedAt AS createdAt,
                n.ReadAt AS readAt
            FROM dbo.trntbl_UserNotifications AS n
            WHERE n.ClientID = @ClientID
              AND n.UserID = @UserID
            ORDER BY n.CreatedAt DESC, n.NotificationId DESC;
        END
        ELSE IF @Flag = 806
        BEGIN
            IF @ClientID IS NULL OR @UserID IS NULL
            BEGIN
                RAISERROR('@ClientID and @UserID are required for review tasks.', 16, 1);
                RETURN;
            END

            ;WITH AssignedTasks AS (
                SELECT DISTINCT
                    ta.ClientID,
                    ta.TaskID,
                    ta.ProjectID
                FROM dbo.trntbl_TaskAssignees AS ta
                WHERE ta.ClientID = @ClientID
                  AND ta.UserID = @UserID
            )
            SELECT
                t.TaskAID AS taskAId,
                t.ClientID AS clientId,
                t.TaskID AS taskId,
                t.ProjectID AS projectId,
                p.ProjectName AS projectName,
                t.Title AS title,
                t.[Status] AS [status],
                t.[Priority] AS priority,
                t.DueDate AS dueDate,
                t.CreatedAt AS createdAt,
                progress = CAST(CASE WHEN LOWER(ISNULL(t.[Status], '')) IN ('completed', 'complete', 'done', 'closed') THEN 100
                                     WHEN LOWER(ISNULL(t.[Status], '')) IN ('rework', 'in progress', 'progress') THEN 50
                                     WHEN LOWER(ISNULL(t.[Status], '')) IN ('review') THEN 80
                                     ELSE 0
                                END AS INT)
            FROM AssignedTasks AS ta
            INNER JOIN dbo.trntbl_TaskManagement AS t
                ON t.ClientID = ta.ClientID
               AND t.TaskID = ta.TaskID
               AND t.ProjectID = ta.ProjectID
            LEFT JOIN dbo.mtbl_ProjectMaster AS p
                ON p.ClientID = t.ClientID
               AND p.ProjectID = t.ProjectID
            WHERE LOWER(ISNULL(t.[Status], '')) = 'review'
            ORDER BY CASE WHEN t.DueDate IS NULL THEN 1 ELSE 0 END,
                     t.DueDate ASC,
                     t.CreatedAt DESC;
        END
        ELSE IF @Flag = 807
        BEGIN
            IF @ClientID IS NULL OR @UserID IS NULL
            BEGIN
                RAISERROR('@ClientID and @UserID are required for rework tasks.', 16, 1);
                RETURN;
            END

            ;WITH AssignedTasks AS (
                SELECT DISTINCT
                    ta.ClientID,
                    ta.TaskID,
                    ta.ProjectID
                FROM dbo.trntbl_TaskAssignees AS ta
                WHERE ta.ClientID = @ClientID
                  AND ta.UserID = @UserID
            )
            SELECT
                t.TaskAID AS taskAId,
                t.ClientID AS clientId,
                t.TaskID AS taskId,
                t.ProjectID AS projectId,
                p.ProjectName AS projectName,
                t.Title AS title,
                t.[Status] AS [status],
                t.[Priority] AS priority,
                t.DueDate AS dueDate,
                t.CreatedAt AS createdAt,
                progress = CAST(CASE WHEN LOWER(ISNULL(t.[Status], '')) IN ('completed', 'complete', 'done', 'closed') THEN 100
                                     WHEN LOWER(ISNULL(t.[Status], '')) IN ('rework', 'in progress', 'progress') THEN 50
                                     WHEN LOWER(ISNULL(t.[Status], '')) IN ('review') THEN 80
                                     ELSE 0
                                END AS INT)
            FROM AssignedTasks AS ta
            INNER JOIN dbo.trntbl_TaskManagement AS t
                ON t.ClientID = ta.ClientID
               AND t.TaskID = ta.TaskID
               AND t.ProjectID = ta.ProjectID
            LEFT JOIN dbo.mtbl_ProjectMaster AS p
                ON p.ClientID = t.ClientID
               AND p.ProjectID = t.ProjectID
            WHERE LOWER(ISNULL(t.[Status], '')) = 'rework'
            ORDER BY CASE WHEN t.DueDate IS NULL THEN 1 ELSE 0 END,
                     t.DueDate ASC,
                     t.CreatedAt DESC;
        END


        ELSE
        BEGIN
            RAISERROR('Invalid @Flag. Use 800=Cards, 801=MyTasks, 802=AssignedProjects, 803=ActivityStream, 804=TaskDetail, 805=Notifications, 806=TasksOnReview, 807=TasksOnRework.', 16, 1);
        END
    END TRY
    BEGIN CATCH
        DECLARE @ErrMsg NVARCHAR(4000) = ERROR_MESSAGE();
        DECLARE @ErrSev INT = ERROR_SEVERITY();
        DECLARE @ErrState INT = ERROR_STATE();
        RAISERROR(@ErrMsg, @ErrSev, @ErrState);
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE [dbo].[SP_ManagementDashboard]
    @Flag      INT,
    @ClientID  BIGINT,
    @ProjectID INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    BEGIN TRY
        IF @ClientID IS NULL
        BEGIN
            RAISERROR('@ClientID is required.', 16, 1);
            RETURN;
        END;

        DECLARE @Today DATE = CAST(GETDATE() AS DATE);
        DECLARE @MonthStart DATE = DATEFROMPARTS(YEAR(@Today), MONTH(@Today), 1);

        IF @Flag = 1100
        BEGIN
            ;WITH ProjectBase AS (
                SELECT
                    p.ClientID,
                    p.ProjectID,
                    Revenue = CAST(ISNULL(p.EstimatedCost, 0) AS DECIMAL(18, 2)),
                    LabourBudget = CAST(COALESCE(
                        CASE WHEN ISJSON(p.DetailsJson) = 1
                            THEN TRY_CAST(JSON_VALUE(p.DetailsJson, N'$.labourBudget') AS DECIMAL(18, 2))
                            ELSE NULL END,
                        ISNULL(p.EstimatedCost, 0)
                    ) AS DECIMAL(18, 2)),
                    EndDate = p.EndDate
                FROM dbo.mtbl_ProjectMaster AS p
                WHERE p.ClientID = @ClientID
                  AND (@ProjectID IS NULL OR p.ProjectID = @ProjectID)
            ),
            LatestTasks AS (
                SELECT
                    t.ClientID,
                    t.ProjectID,
                    t.TaskID,
                    t.[Status],
                    t.DueDate,
                    rn = ROW_NUMBER() OVER (
                        PARTITION BY t.ClientID, t.ProjectID, t.TaskID
                        ORDER BY t.TaskAID DESC
                    )
                FROM dbo.trntbl_TaskManagement AS t
                WHERE t.ClientID = @ClientID
                  AND (@ProjectID IS NULL OR t.ProjectID = @ProjectID)
            ),
            TaskAgg AS (
                SELECT
                    lt.ProjectID,
                    TotalTasks = COUNT_BIG(1),
                    CompletedTasks = SUM(CASE WHEN LOWER(ISNULL(lt.[Status], '')) IN ('completed', 'complete', 'done', 'closed') THEN 1 ELSE 0 END),
                    DelayedTasks = SUM(CASE WHEN lt.DueDate IS NOT NULL
                                              AND CAST(lt.DueDate AS DATE) < @Today
                                              AND LOWER(ISNULL(lt.[Status], '')) NOT IN ('completed', 'complete', 'done', 'closed')
                                            THEN 1 ELSE 0 END)
                FROM LatestTasks AS lt
                WHERE lt.rn = 1
                GROUP BY lt.ProjectID
            ),
            LabourByProject AS (
                SELECT
                    tl.ProjectID,
                    LabourCost = SUM(
                        CASE
                            WHEN tl.StartTime IS NOT NULL
                             AND tl.EndTime IS NOT NULL
                             AND tl.EndTime >= tl.StartTime
                            THEN (DATEDIFF(SECOND, tl.StartTime, tl.EndTime) / 3600.0) * ISNULL(u.HourlyRate, 0)
                            ELSE 0
                        END
                    )
                FROM dbo.trntbl_TaskTimerLog AS tl
                LEFT JOIN dbo.mtbl_UsersMaster AS u
                    ON u.ClientID = tl.ClientID
                   AND u.UserId = tl.ActorUserId
                WHERE tl.ClientID = @ClientID
                  AND (@ProjectID IS NULL OR tl.ProjectID = @ProjectID)
                GROUP BY tl.ProjectID
            ),
            ProjectRisk AS (
                SELECT
                    p.ProjectID,
                    RiskLevel = CASE
                        WHEN p.EndDate IS NOT NULL
                         AND p.EndDate < @Today
                         AND (
                             ISNULL(ta.TotalTasks, 0) = 0
                             OR (ISNULL(ta.CompletedTasks, 0) * 100.0) / NULLIF(ta.TotalTasks, 0) < 100
                         ) THEN N'CRITICAL'
                        WHEN ISNULL(ta.DelayedTasks, 0) > 0
                             OR (
                                ISNULL(ta.TotalTasks, 0) > 0
                                AND (ISNULL(ta.CompletedTasks, 0) * 100.0) / NULLIF(ta.TotalTasks, 0) BETWEEN 40 AND 79.99
                             ) THEN N'MEDIUM'
                        ELSE N'LOW'
                    END
                FROM ProjectBase AS p
                LEFT JOIN TaskAgg AS ta ON ta.ProjectID = p.ProjectID
            ),
            Util AS (
                SELECT
                    AvgUtilization = AVG(CAST(
                        CASE
                            WHEN ISNULL(h.MonthHours, 0) <= 0 THEN 0
                            WHEN h.MonthHours >= 160 THEN 100
                            ELSE (h.MonthHours / 160.0) * 100.0
                        END AS DECIMAL(9, 2)
                    ))
                FROM dbo.mtbl_UsersMaster AS u
                OUTER APPLY (
                    SELECT
                        MonthHours = SUM(
                            CASE
                                WHEN ws.SessionDate >= @MonthStart
                                 AND ws.SessionDate <= @Today
                                THEN ws.WorkingSeconds / 3600.0
                                ELSE 0
                            END
                        )
                    FROM dbo.VW_WorkSessionSeconds AS ws
                    WHERE ws.UserID = u.UserId
                      AND ws.ClientID = u.ClientID
                ) AS h
                WHERE u.ClientID = @ClientID
                  AND u.IsActive = 1
            )
            SELECT
                totalProjects = CAST(COUNT_BIG(1) AS BIGINT),
                revenuePipeline = CAST(ISNULL(SUM(p.Revenue), 0) AS DECIMAL(18, 2)),
                labourCost = CAST(ISNULL(SUM(ISNULL(lb.LabourCost, 0)), 0) AS DECIMAL(18, 2)),
                netMarginPct = CAST(
                    CASE WHEN ISNULL(SUM(p.Revenue), 0) <= 0 THEN 0
                         ELSE ((SUM(p.Revenue) - SUM(ISNULL(lb.LabourCost, 0))) * 100.0) / NULLIF(SUM(p.Revenue), 0)
                    END AS DECIMAL(9, 2)
                ),
                delayedOrAtRisk = CAST(SUM(CASE WHEN pr.RiskLevel IN (N'MEDIUM', N'CRITICAL') THEN 1 ELSE 0 END) AS BIGINT),
                avgUtilizationPct = CAST(ISNULL(MAX(u.AvgUtilization), 0) AS DECIMAL(9, 2))
            FROM ProjectBase AS p
            LEFT JOIN LabourByProject AS lb ON lb.ProjectID = p.ProjectID
            LEFT JOIN ProjectRisk AS pr ON pr.ProjectID = p.ProjectID
            CROSS JOIN Util AS u;

            RETURN;
        END;

        IF @Flag = 1101
        BEGIN
            ;WITH ProjectBase AS (
                SELECT
                    p.ProjectID,
                    p.ProjectName,
                    Department = ISNULL(NULLIF(LTRIM(RTRIM(p.Category)), ''), N'General'),
                    [Status] = p.Statu,
                    p.EndDate,
                    Revenue = CAST(ISNULL(p.EstimatedCost, 0) AS DECIMAL(18, 2)),
                    LabourBudget = CAST(COALESCE(
                        CASE WHEN ISJSON(p.DetailsJson) = 1
                            THEN TRY_CAST(JSON_VALUE(p.DetailsJson, N'$.labourBudget') AS DECIMAL(18, 2))
                            ELSE NULL END,
                        ISNULL(p.EstimatedCost, 0)
                    ) AS DECIMAL(18, 2)),
                    ProjectCode = COALESCE(
                        NULLIF(LTRIM(RTRIM(CASE WHEN ISJSON(p.DetailsJson) = 1 THEN JSON_VALUE(p.DetailsJson, N'$.projectCode') END)), N''),
                        N'PRJ-' + RIGHT(N'000' + CAST(p.ProjectID AS NVARCHAR(10)), 3)
                    )
                FROM dbo.mtbl_ProjectMaster AS p
                WHERE p.ClientID = @ClientID
                  AND (@ProjectID IS NULL OR p.ProjectID = @ProjectID)
            ),
            LatestTasks AS (
                SELECT
                    t.ProjectID,
                    t.TaskID,
                    t.[Status],
                    t.DueDate,
                    rn = ROW_NUMBER() OVER (PARTITION BY t.ProjectID, t.TaskID ORDER BY t.TaskAID DESC)
                FROM dbo.trntbl_TaskManagement AS t
                WHERE t.ClientID = @ClientID
                  AND (@ProjectID IS NULL OR t.ProjectID = @ProjectID)
            ),
            TaskAgg AS (
                SELECT
                    lt.ProjectID,
                    TotalTasks = COUNT_BIG(1),
                    CompletedTasks = SUM(CASE WHEN LOWER(ISNULL(lt.[Status], '')) IN ('completed', 'complete', 'done', 'closed') THEN 1 ELSE 0 END),
                    DelayedTasks = SUM(CASE WHEN lt.DueDate IS NOT NULL
                                              AND CAST(lt.DueDate AS DATE) < @Today
                                              AND LOWER(ISNULL(lt.[Status], '')) NOT IN ('completed', 'complete', 'done', 'closed')
                                            THEN 1 ELSE 0 END)
                FROM LatestTasks AS lt
                WHERE lt.rn = 1
                GROUP BY lt.ProjectID
            ),
            LabourAgg AS (
                SELECT
                    tl.ProjectID,
                    LabourCost = SUM(
                        CASE
                            WHEN tl.StartTime IS NOT NULL
                             AND tl.EndTime IS NOT NULL
                             AND tl.EndTime >= tl.StartTime
                            THEN (DATEDIFF(SECOND, tl.StartTime, tl.EndTime) / 3600.0) * ISNULL(u.HourlyRate, 0)
                            ELSE 0
                        END
                    )
                FROM dbo.trntbl_TaskTimerLog AS tl
                LEFT JOIN dbo.mtbl_UsersMaster AS u
                    ON u.ClientID = tl.ClientID
                   AND u.UserId = tl.ActorUserId
                WHERE tl.ClientID = @ClientID
                  AND (@ProjectID IS NULL OR tl.ProjectID = @ProjectID)
                GROUP BY tl.ProjectID
            )
            SELECT
                projectCode = p.ProjectCode,
                projectName = p.ProjectName,
                department = p.Department,
                [status] = p.[Status],
                progressPct = CAST(CASE WHEN ISNULL(t.TotalTasks, 0) = 0 THEN 0
                                        ELSE (ISNULL(t.CompletedTasks, 0) * 100.0) / NULLIF(t.TotalTasks, 0)
                                   END AS DECIMAL(9, 2)),
                labourVsActualPct = CAST(CASE WHEN ISNULL(p.LabourBudget, 0) <= 0 THEN 0
                                              ELSE (ISNULL(l.LabourCost, 0) * 100.0) / NULLIF(p.LabourBudget, 0)
                                         END AS DECIMAL(9, 2)),
                risk = CASE
                    WHEN p.EndDate IS NOT NULL
                     AND p.EndDate < @Today
                     AND (ISNULL(t.TotalTasks, 0) = 0 OR (ISNULL(t.CompletedTasks, 0) * 100.0) / NULLIF(t.TotalTasks, 0) < 100)
                        THEN N'CRITICAL'
                    WHEN ISNULL(t.DelayedTasks, 0) > 0
                         OR (ISNULL(t.TotalTasks, 0) > 0 AND (ISNULL(t.CompletedTasks, 0) * 100.0) / NULLIF(t.TotalTasks, 0) BETWEEN 40 AND 79.99)
                        THEN N'MEDIUM'
                    ELSE N'LOW'
                END
            FROM ProjectBase AS p
            LEFT JOIN TaskAgg AS t ON t.ProjectID = p.ProjectID
            LEFT JOIN LabourAgg AS l ON l.ProjectID = p.ProjectID
            ORDER BY CASE WHEN p.EndDate IS NULL THEN 1 ELSE 0 END, p.EndDate ASC, p.ProjectID DESC;

            RETURN;
        END;

        IF @Flag = 1102
        BEGIN
            ;WITH Hrs AS (
                SELECT
                    tl.ActorUserId AS UserId,
                    HrsMo = SUM(
                        CASE
                            WHEN tl.StartTime IS NOT NULL
                             AND tl.EndTime IS NOT NULL
                             AND tl.EndTime >= tl.StartTime
                             AND CAST(tl.EndTime AS DATE) >= @MonthStart
                             AND CAST(tl.EndTime AS DATE) <= @Today
                            THEN DATEDIFF(MINUTE, tl.StartTime, tl.EndTime) / 60.0
                            ELSE 0
                        END
                    )
                FROM dbo.trntbl_TaskTimerLog AS tl
                WHERE tl.ClientID = @ClientID
                  AND (@ProjectID IS NULL OR tl.ProjectID = @ProjectID)
                GROUP BY tl.ActorUserId
            )
            SELECT
                employeeName = u.UserName,
                utilizationPct = CAST(
                    CASE WHEN ISNULL(h.HrsMo, 0) <= 0 THEN 0
                         WHEN h.HrsMo >= 160 THEN 100
                         ELSE (h.HrsMo / 160.0) * 100.0
                    END AS DECIMAL(9, 2)
                ),
                hoursThisMonth = CAST(ISNULL(h.HrsMo, 0) AS DECIMAL(18, 2)),
                levelTag = CASE
                    WHEN ISNULL(h.HrsMo, 0) >= 150 THEN N'HIGH'
                    WHEN ISNULL(h.HrsMo, 0) >= 110 THEN N'MEDIUM'
                    ELSE N'LOW'
                END
            FROM dbo.mtbl_UsersMaster AS u
            LEFT JOIN Hrs AS h ON h.UserId = u.UserId
            WHERE u.ClientID = @ClientID
              AND u.IsActive = 1
            ORDER BY utilizationPct DESC, u.UserName ASC;

            RETURN;
        END;

        IF @Flag = 1103
        BEGIN
            ;WITH ProjectBase AS (
                SELECT
                    p.ProjectID,
                    Department = ISNULL(NULLIF(LTRIM(RTRIM(p.Category)), ''), N'General'),
                    LabourBudget = CAST(COALESCE(
                        CASE WHEN ISJSON(p.DetailsJson) = 1
                            THEN TRY_CAST(JSON_VALUE(p.DetailsJson, N'$.labourBudget') AS DECIMAL(18, 2))
                            ELSE NULL END,
                        ISNULL(p.EstimatedCost, 0)
                    ) AS DECIMAL(18, 2))
                FROM dbo.mtbl_ProjectMaster AS p
                WHERE p.ClientID = @ClientID
                  AND (@ProjectID IS NULL OR p.ProjectID = @ProjectID)
            ),
            LatestTasks AS (
                SELECT
                    t.ProjectID,
                    t.TaskID,
                    t.[Status],
                    rn = ROW_NUMBER() OVER (PARTITION BY t.ProjectID, t.TaskID ORDER BY t.TaskAID DESC)
                FROM dbo.trntbl_TaskManagement AS t
                WHERE t.ClientID = @ClientID
                  AND (@ProjectID IS NULL OR t.ProjectID = @ProjectID)
            ),
            ProgressByProject AS (
                SELECT
                    lt.ProjectID,
                    ProgressPct = CAST(CASE WHEN COUNT_BIG(1) = 0 THEN 0
                                            ELSE (SUM(CASE WHEN LOWER(ISNULL(lt.[Status], '')) IN ('completed', 'complete', 'done', 'closed') THEN 1 ELSE 0 END) * 100.0)
                                                 / NULLIF(COUNT_BIG(1), 0)
                                       END AS DECIMAL(9, 2))
                FROM LatestTasks AS lt
                WHERE lt.rn = 1
                GROUP BY lt.ProjectID
            ),
            LabourByProject AS (
                SELECT
                    tl.ProjectID,
                    LabourCost = SUM(
                        CASE
                            WHEN tl.StartTime IS NOT NULL
                             AND tl.EndTime IS NOT NULL
                             AND tl.EndTime >= tl.StartTime
                            THEN (DATEDIFF(SECOND, tl.StartTime, tl.EndTime) / 3600.0) * ISNULL(u.HourlyRate, 0)
                            ELSE 0
                        END
                    )
                FROM dbo.trntbl_TaskTimerLog AS tl
                LEFT JOIN dbo.mtbl_UsersMaster AS u
                    ON u.ClientID = tl.ClientID
                   AND u.UserId = tl.ActorUserId
                WHERE tl.ClientID = @ClientID
                  AND (@ProjectID IS NULL OR tl.ProjectID = @ProjectID)
                GROUP BY tl.ProjectID
            )
            SELECT
                department = pb.Department,
                score = CAST(
                    (ISNULL(AVG(ISNULL(pp.ProgressPct, 0)), 0) * 0.70)
                    + ((100 - ISNULL(
                            CASE WHEN SUM(ISNULL(pb.LabourBudget, 0)) <= 0 THEN 0
                                 ELSE (SUM(ISNULL(lb.LabourCost, 0)) * 100.0) / NULLIF(SUM(ISNULL(pb.LabourBudget, 0)), 0)
                            END,
                            0
                       )) * 0.30)
                AS DECIMAL(9, 2)),
                projectCount = CAST(COUNT_BIG(1) AS BIGINT),
                avgProgressPct = CAST(ISNULL(AVG(ISNULL(pp.ProgressPct, 0)), 0) AS DECIMAL(9, 2)),
                labourUsedPct = CAST(
                    CASE WHEN SUM(ISNULL(pb.LabourBudget, 0)) <= 0 THEN 0
                         ELSE (SUM(ISNULL(lb.LabourCost, 0)) * 100.0) / NULLIF(SUM(ISNULL(pb.LabourBudget, 0)), 0)
                    END AS DECIMAL(9, 2)
                )
            FROM ProjectBase AS pb
            LEFT JOIN ProgressByProject AS pp ON pp.ProjectID = pb.ProjectID
            LEFT JOIN LabourByProject AS lb ON lb.ProjectID = pb.ProjectID
            GROUP BY pb.Department
            ORDER BY score DESC, department ASC;

            RETURN;
        END;

        IF @Flag = 1104
        BEGIN
            ;WITH ProjectBase AS (
                SELECT
                    p.ProjectID,
                    p.ProjectName,
                    p.EndDate,
                    LabourBudget = CAST(COALESCE(
                        CASE WHEN ISJSON(p.DetailsJson) = 1
                            THEN TRY_CAST(JSON_VALUE(p.DetailsJson, N'$.labourBudget') AS DECIMAL(18, 2))
                            ELSE NULL END,
                        ISNULL(p.EstimatedCost, 0)
                    ) AS DECIMAL(18, 2))
                FROM dbo.mtbl_ProjectMaster AS p
                WHERE p.ClientID = @ClientID
                  AND (@ProjectID IS NULL OR p.ProjectID = @ProjectID)
            ),
            LatestTasks AS (
                SELECT
                    t.ProjectID,
                    t.TaskID,
                    t.[Status],
                    t.DueDate,
                    rn = ROW_NUMBER() OVER (PARTITION BY t.ProjectID, t.TaskID ORDER BY t.TaskAID DESC)
                FROM dbo.trntbl_TaskManagement AS t
                WHERE t.ClientID = @ClientID
                  AND (@ProjectID IS NULL OR t.ProjectID = @ProjectID)
            ),
            TaskAgg AS (
                SELECT
                    lt.ProjectID,
                    TotalTasks = COUNT_BIG(1),
                    CompletedTasks = SUM(CASE WHEN LOWER(ISNULL(lt.[Status], '')) IN ('completed', 'complete', 'done', 'closed') THEN 1 ELSE 0 END),
                    DelayedTasks = SUM(CASE WHEN lt.DueDate IS NOT NULL
                                              AND CAST(lt.DueDate AS DATE) < @Today
                                              AND LOWER(ISNULL(lt.[Status], '')) NOT IN ('completed', 'complete', 'done', 'closed')
                                            THEN 1 ELSE 0 END)
                FROM LatestTasks AS lt
                WHERE lt.rn = 1
                GROUP BY lt.ProjectID
            ),
            LabourAgg AS (
                SELECT
                    tl.ProjectID,
                    LabourCost = SUM(
                        CASE
                            WHEN tl.StartTime IS NOT NULL
                             AND tl.EndTime IS NOT NULL
                             AND tl.EndTime >= tl.StartTime
                            THEN (DATEDIFF(SECOND, tl.StartTime, tl.EndTime) / 3600.0) * ISNULL(u.HourlyRate, 0)
                            ELSE 0
                        END
                    )
                FROM dbo.trntbl_TaskTimerLog AS tl
                LEFT JOIN dbo.mtbl_UsersMaster AS u
                    ON u.ClientID = tl.ClientID
                   AND u.UserId = tl.ActorUserId
                WHERE tl.ClientID = @ClientID
                  AND (@ProjectID IS NULL OR tl.ProjectID = @ProjectID)
                GROUP BY tl.ProjectID
            )
            SELECT TOP (20)
                projectName = p.ProjectName,
                risk = CASE
                    WHEN p.EndDate IS NOT NULL
                     AND p.EndDate < @Today
                     AND (ISNULL(t.TotalTasks, 0) = 0 OR (ISNULL(t.CompletedTasks, 0) * 100.0) / NULLIF(t.TotalTasks, 0) < 100)
                        THEN N'CRITICAL'
                    WHEN ISNULL(t.DelayedTasks, 0) > 0
                         OR (ISNULL(t.TotalTasks, 0) > 0 AND (ISNULL(t.CompletedTasks, 0) * 100.0) / NULLIF(t.TotalTasks, 0) BETWEEN 40 AND 79.99)
                        THEN N'MEDIUM'
                    ELSE N'LOW'
                END,
                actionItem = N'Progress: '
                    + CAST(CAST(CASE WHEN ISNULL(t.TotalTasks, 0) = 0 THEN 0 ELSE (ISNULL(t.CompletedTasks, 0) * 100.0) / NULLIF(t.TotalTasks, 0) END AS DECIMAL(9, 0)) AS NVARCHAR(10))
                    + N'%, Labour: '
                    + CAST(CAST(CASE WHEN ISNULL(p.LabourBudget, 0) <= 0 THEN 0 ELSE (ISNULL(l.LabourCost, 0) * 100.0) / NULLIF(p.LabourBudget, 0) END AS DECIMAL(9, 0)) AS NVARCHAR(10))
                    + N'% used'
            FROM ProjectBase AS p
            LEFT JOIN TaskAgg AS t ON t.ProjectID = p.ProjectID
            LEFT JOIN LabourAgg AS l ON l.ProjectID = p.ProjectID
            WHERE (
                p.EndDate IS NOT NULL
                AND p.EndDate < @Today
                AND (ISNULL(t.TotalTasks, 0) = 0 OR (ISNULL(t.CompletedTasks, 0) * 100.0) / NULLIF(t.TotalTasks, 0) < 100)
            )
            OR ISNULL(t.DelayedTasks, 0) > 0
            OR (ISNULL(t.TotalTasks, 0) > 0 AND (ISNULL(t.CompletedTasks, 0) * 100.0) / NULLIF(t.TotalTasks, 0) BETWEEN 40 AND 79.99)
            ORDER BY CASE
                        WHEN p.EndDate IS NOT NULL
                         AND p.EndDate < @Today
                         AND (ISNULL(t.TotalTasks, 0) = 0 OR (ISNULL(t.CompletedTasks, 0) * 100.0) / NULLIF(t.TotalTasks, 0) < 100)
                            THEN 1
                        WHEN ISNULL(t.DelayedTasks, 0) > 0 THEN 2
                        ELSE 3
                     END,
                     p.ProjectID DESC;

            RETURN;
        END;

        IF @Flag = 1105
        BEGIN
            ;WITH ProjectBase AS (
                SELECT
                    p.ProjectID,
                    ProjectCode = COALESCE(
                        NULLIF(LTRIM(RTRIM(CASE WHEN ISJSON(p.DetailsJson) = 1 THEN JSON_VALUE(p.DetailsJson, N'$.projectCode') END)), N''),
                        N'PRJ-' + RIGHT(N'000' + CAST(p.ProjectID AS NVARCHAR(10)), 3)
                    ),
                    LabourBudget = CAST(COALESCE(
                        CASE WHEN ISJSON(p.DetailsJson) = 1
                            THEN TRY_CAST(JSON_VALUE(p.DetailsJson, N'$.labourBudget') AS DECIMAL(18, 2))
                            ELSE NULL END,
                        ISNULL(p.EstimatedCost, 0)
                    ) AS DECIMAL(18, 2))
                FROM dbo.mtbl_ProjectMaster AS p
                WHERE p.ClientID = @ClientID
                  AND (@ProjectID IS NULL OR p.ProjectID = @ProjectID)
            ),
            LabourAgg AS (
                SELECT
                    tl.ProjectID,
                    LabourCost = SUM(
                        CASE
                            WHEN tl.StartTime IS NOT NULL
                             AND tl.EndTime IS NOT NULL
                             AND tl.EndTime >= tl.StartTime
                            THEN (DATEDIFF(SECOND, tl.StartTime, tl.EndTime) / 3600.0) * ISNULL(u.HourlyRate, 0)
                            ELSE 0
                        END
                    )
                FROM dbo.trntbl_TaskTimerLog AS tl
                LEFT JOIN dbo.mtbl_UsersMaster AS u
                    ON u.ClientID = tl.ClientID
                   AND u.UserId = tl.ActorUserId
                WHERE tl.ClientID = @ClientID
                  AND (@ProjectID IS NULL OR tl.ProjectID = @ProjectID)
                GROUP BY tl.ProjectID
            )
            SELECT
                projectCode = p.ProjectCode,
                labourUsedPct = CAST(CASE WHEN ISNULL(p.LabourBudget, 0) <= 0 THEN 0
                                          ELSE (ISNULL(l.LabourCost, 0) * 100.0) / NULLIF(p.LabourBudget, 0)
                                     END AS DECIMAL(9, 2)),
                status = CASE
                    WHEN ISNULL(p.LabourBudget, 0) <= 0 THEN N'LOW'
                    WHEN (ISNULL(l.LabourCost, 0) * 100.0) / NULLIF(p.LabourBudget, 0) >= 100 THEN N'CRITICAL'
                    WHEN (ISNULL(l.LabourCost, 0) * 100.0) / NULLIF(p.LabourBudget, 0) >= 85 THEN N'MEDIUM'
                    ELSE N'LOW'
                END
            FROM ProjectBase AS p
            LEFT JOIN LabourAgg AS l ON l.ProjectID = p.ProjectID
            ORDER BY labourUsedPct DESC, p.ProjectID DESC;

            RETURN;
        END;

        IF @Flag = 1106
        BEGIN
            ;WITH ProjectRevenue AS (
                SELECT
                    Revenue = SUM(CAST(ISNULL(p.EstimatedCost, 0) AS DECIMAL(18, 2))),
                    OtherExpenses = SUM(CAST(
                        CASE WHEN ISJSON(p.DetailsJson) = 1
                            THEN COALESCE(TRY_CAST(JSON_VALUE(p.DetailsJson, N'$.otherExpensesActual') AS DECIMAL(18, 2)), 0)
                            ELSE 0
                        END AS DECIMAL(18, 2)
                    ))
                FROM dbo.mtbl_ProjectMaster AS p
                WHERE p.ClientID = @ClientID
                  AND (@ProjectID IS NULL OR p.ProjectID = @ProjectID)
            ),
            LabourCost AS (
                SELECT
                    Labour = SUM(
                        CASE
                            WHEN tl.StartTime IS NOT NULL
                             AND tl.EndTime IS NOT NULL
                             AND tl.EndTime >= tl.StartTime
                            THEN (DATEDIFF(SECOND, tl.StartTime, tl.EndTime) / 3600.0) * ISNULL(u.HourlyRate, 0)
                            ELSE 0
                        END
                    )
                FROM dbo.trntbl_TaskTimerLog AS tl
                LEFT JOIN dbo.mtbl_UsersMaster AS u
                    ON u.ClientID = tl.ClientID
                   AND u.UserId = tl.ActorUserId
                WHERE tl.ClientID = @ClientID
                  AND (@ProjectID IS NULL OR tl.ProjectID = @ProjectID)
            ),
            QuarterRevenue AS (
                SELECT
                    QNo = DATEPART(QUARTER, COALESCE(p.StartDate, CAST(p.CreatedAt AS DATE), @Today)),
                    Rev = SUM(CAST(ISNULL(p.EstimatedCost, 0) AS DECIMAL(18, 2)))
                FROM dbo.mtbl_ProjectMaster AS p
                WHERE p.ClientID = @ClientID
                  AND YEAR(COALESCE(p.StartDate, CAST(p.CreatedAt AS DATE), @Today)) = YEAR(@Today)
                  AND (@ProjectID IS NULL OR p.ProjectID = @ProjectID)
                GROUP BY DATEPART(QUARTER, COALESCE(p.StartDate, CAST(p.CreatedAt AS DATE), @Today))
            ),
            CurPrev AS (
                SELECT
                    CurRev = ISNULL((SELECT Rev FROM QuarterRevenue WHERE QNo = DATEPART(QUARTER, @Today)), 0),
                    PrevRev = ISNULL((SELECT Rev FROM QuarterRevenue WHERE QNo = CASE WHEN DATEPART(QUARTER, @Today) = 1 THEN 4 ELSE DATEPART(QUARTER, @Today) - 1 END), 0)
            )
            SELECT
                totalRevenuePipeline = CAST(ISNULL(r.Revenue, 0) AS DECIMAL(18, 2)),
                labourCostActual = CAST(ISNULL(l.Labour, 0) AS DECIMAL(18, 2)),
                otherExpenses = CAST(ISNULL(r.OtherExpenses, 0) AS DECIMAL(18, 2)),
                totalCost = CAST(ISNULL(l.Labour, 0) + ISNULL(r.OtherExpenses, 0) AS DECIMAL(18, 2)),
                grossMargin = CAST(ISNULL(r.Revenue, 0) - (ISNULL(l.Labour, 0) + ISNULL(r.OtherExpenses, 0)) AS DECIMAL(18, 2)),
                grossMarginPct = CAST(CASE WHEN ISNULL(r.Revenue, 0) <= 0 THEN 0
                                           ELSE ((ISNULL(r.Revenue, 0) - (ISNULL(l.Labour, 0) + ISNULL(r.OtherExpenses, 0))) * 100.0) / NULLIF(r.Revenue, 0)
                                      END AS DECIMAL(9, 2)),
                revenueGrowthPct = CAST(CASE WHEN ISNULL(c.PrevRev, 0) <= 0 THEN 0
                                             ELSE ((c.CurRev - c.PrevRev) * 100.0) / NULLIF(c.PrevRev, 0)
                                        END AS DECIMAL(9, 2))
            FROM ProjectRevenue AS r
            CROSS JOIN LabourCost AS l
            CROSS JOIN CurPrev AS c;

            RETURN;
        END;

        IF @Flag = 1107
        BEGIN
            ;WITH QuarterSeed AS (
                SELECT 1 AS QuarterNo
                UNION ALL SELECT 2
                UNION ALL SELECT 3
                UNION ALL SELECT 4
            ),
            QuarterRevenue AS (
                SELECT
                    QuarterNo = DATEPART(QUARTER, COALESCE(p.StartDate, CAST(p.CreatedAt AS DATE), @Today)),
                    Revenue = SUM(CAST(ISNULL(p.EstimatedCost, 0) AS DECIMAL(18, 2)))
                FROM dbo.mtbl_ProjectMaster AS p
                WHERE p.ClientID = @ClientID
                  AND YEAR(COALESCE(p.StartDate, CAST(p.CreatedAt AS DATE), @Today)) = YEAR(@Today)
                  AND (@ProjectID IS NULL OR p.ProjectID = @ProjectID)
                GROUP BY DATEPART(QUARTER, COALESCE(p.StartDate, CAST(p.CreatedAt AS DATE), @Today))
            )
            SELECT
                quarterLabel = N'Q' + CAST(s.QuarterNo AS NVARCHAR(10)) + N'/' + RIGHT(CAST(YEAR(@Today) AS NVARCHAR(4)), 2),
                quarterNo = s.QuarterNo,
                revenue = CAST(ISNULL(q.Revenue, 0) AS DECIMAL(18, 2))
            FROM QuarterSeed AS s
            LEFT JOIN QuarterRevenue AS q ON q.QuarterNo = s.QuarterNo
            ORDER BY s.QuarterNo;

            RETURN;
        END;

        RAISERROR('Invalid @Flag. Use 1100=Cards, 1101=ProjectPortfolio, 1102=EmployeeUtilization, 1103=DepartmentScorecard, 1104=RiskAndActionItems, 1105=LabourBudgetStatus, 1106=FinancialSummary, 1107=RevenueByQuarter.', 16, 1);
    END TRY
    BEGIN CATCH
        DECLARE @ErrMsg NVARCHAR(4000) = ERROR_MESSAGE();
        DECLARE @ErrSev INT = ERROR_SEVERITY();
        DECLARE @ErrState INT = ERROR_STATE();
        RAISERROR(@ErrMsg, @ErrSev, @ErrState);
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE [dbo].[SP_TeamManagerDashboard]
    @Flag          INT,
    @TaskID        INT = NULL,
    @TeamID INT = NULL,
    @ClientID      BIGINT,
    @ManagerUserID INT,
    @ProjectID     INT = NULL,
    @JsonData      NVARCHAR(MAX) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    BEGIN TRY
    IF @ClientID IS NULL
    BEGIN
        RAISERROR('@ClientID is required.', 16, 1);
        RETURN;
    END;

    IF @Flag IN (911, 912)
    BEGIN
        IF @TeamID IS NULL AND @ManagerUserID IS NULL
        BEGIN
            RAISERROR(
                '@TeamID or @ManagerUserID is required.',
                16,
                1
            );
            RETURN;
        END;
    END;

        DECLARE @Today DATE = CAST(GETDATE() AS DATE);
        DECLARE @WeekStart DATE = DATEADD(DAY, 1 - DATEPART(WEEKDAY, @Today), @Today);
        DECLARE @WeekEnd DATE = DATEADD(DAY, 6, @WeekStart);

        IF @Flag = 900
        BEGIN
            ;WITH ManagerTasks AS (
                SELECT DISTINCT t.ClientID, t.TaskID, t.ProjectID
                FROM dbo.trntbl_TaskManagement t
                INNER JOIN dbo.trntbl_TaskAssignees ta
                    ON ta.ClientID = t.ClientID AND ta.TaskID = t.TaskID AND ta.ProjectID = t.ProjectID
                WHERE t.ClientID = @ClientID
                  AND ta.UserID = @ManagerUserID
                  AND (@ProjectID IS NULL OR t.ProjectID = @ProjectID)
            ),
            TeamMembers AS (
                SELECT DISTINCT ta.ClientID, ta.UserID
                FROM dbo.trntbl_TaskAssignees ta
                INNER JOIN ManagerTasks mt
                    ON mt.ClientID = ta.ClientID AND mt.TaskID = ta.TaskID AND mt.ProjectID = ta.ProjectID
            ),
            DistinctTeamTasks AS (
                SELECT DISTINCT
                    t.ClientID, t.TaskID, t.ProjectID, t.[Status], t.DueDate, t.EstimatedHours
                FROM dbo.trntbl_TaskManagement t
                INNER JOIN dbo.trntbl_TaskAssignees ta
                    ON ta.ClientID = t.ClientID AND ta.TaskID = t.TaskID AND ta.ProjectID = t.ProjectID
                INNER JOIN TeamMembers tm
                    ON tm.ClientID = ta.ClientID AND tm.UserID = ta.UserID
                WHERE t.ClientID = @ClientID
                  AND (@ProjectID IS NULL OR t.ProjectID = @ProjectID)
            ),
            TeamTaskRows AS (
                SELECT
                    t.ClientID, t.TaskID, t.ProjectID, t.EstimatedHours,
                    ProgressPct = CAST(CASE
                        WHEN LOWER(ISNULL(t.[Status], '')) IN ('completed', 'complete', 'done', 'closed') THEN 100
                        WHEN LOWER(ISNULL(t.[Status], '')) IN ('review') THEN 80
                        WHEN LOWER(ISNULL(t.[Status], '')) IN ('rework', 'in progress', 'progress') THEN 65
                        WHEN LOWER(ISNULL(t.[Status], '')) IN ('paused') THEN 40
                        ELSE 0 END AS INT)
                FROM dbo.trntbl_TaskManagement t
                INNER JOIN dbo.trntbl_TaskAssignees ta
                    ON ta.ClientID = t.ClientID AND ta.TaskID = t.TaskID AND ta.ProjectID = t.ProjectID
                INNER JOIN TeamMembers tm
                    ON tm.ClientID = ta.ClientID AND tm.UserID = ta.UserID
                WHERE t.ClientID = @ClientID
                  AND (@ProjectID IS NULL OR t.ProjectID = @ProjectID)
            ),
            TaskAgg AS (
                SELECT
                    TeamMembers = (SELECT COUNT_BIG(1) FROM TeamMembers),
                    ActiveTasks = SUM(CASE WHEN LOWER(ISNULL([Status], '')) IN ('rework', 'in progress', 'review', 'paused') THEN 1 ELSE 0 END),
                    DelayedTasks = SUM(CASE WHEN DueDate IS NOT NULL
                                              AND CAST(DueDate AS DATE) < @Today
                                              AND LOWER(ISNULL([Status], '')) NOT IN ('completed', 'complete', 'done', 'closed')
                                            THEN 1 ELSE 0 END)
                FROM DistinctTeamTasks
            ),
            TeamHoursAgg AS (
                SELECT
                    TeamHours = SUM(
                        ws.WorkingSeconds)
                FROM dbo.VW_WorkSessionSeconds ws
                INNER JOIN TeamMembers tm ON tm.ClientID = ws.ClientID AND tm.UserID = ws.UserID
                WHERE ws.SessionDate BETWEEN @WeekStart AND @WeekEnd
            ),
            UtilAgg AS (
                SELECT
                    AvgUtilization = AVG(CAST(CASE
                        WHEN tr.EstimatedHours IS NULL OR tr.EstimatedHours = 0 THEN 0
                        WHEN tr.ProgressPct > 100 THEN 100
                        ELSE tr.ProgressPct END AS DECIMAL(6,2)))
                FROM TeamTaskRows tr
            )
            SELECT
                TeamMembers = CAST(ISNULL(a.TeamMembers, 0) AS BIGINT),
                ActiveTasks = CAST(ISNULL(a.ActiveTasks, 0) AS BIGINT),
                DelayedTasks = CAST(ISNULL(a.DelayedTasks, 0) AS BIGINT),
                TeamHours = CAST(ISNULL(h.TeamHours, 0) / 3600.0 AS DECIMAL(18,2)),
                AvgUtilization = CAST(ISNULL(u.AvgUtilization, 0) AS DECIMAL(6,2))
            FROM TaskAgg a
            CROSS JOIN TeamHoursAgg h
            CROSS JOIN UtilAgg u;

            RETURN;
        END;

        IF @Flag = 901
        BEGIN
            ;WITH ManagerTasks AS (
                SELECT DISTINCT t.ClientID, t.TaskID, t.ProjectID
                FROM dbo.trntbl_TaskManagement t
                INNER JOIN dbo.trntbl_TaskAssignees ta
                    ON ta.ClientID = t.ClientID AND ta.TaskID = t.TaskID AND ta.ProjectID = t.ProjectID
                WHERE t.ClientID = @ClientID
                  AND ta.UserID = @ManagerUserID
                  AND (@ProjectID IS NULL OR t.ProjectID = @ProjectID)
            ),
            TeamMembers AS (
                SELECT DISTINCT ta.ClientID, ta.UserID
                FROM dbo.trntbl_TaskAssignees ta
                INNER JOIN ManagerTasks mt
                    ON mt.ClientID = ta.ClientID AND mt.TaskID = ta.TaskID AND mt.ProjectID = ta.ProjectID
            ),
            TeamTaskRows AS (
                SELECT
                    t.ClientID, t.TaskID, t.ProjectID, t.Title, t.[Status], t.[Priority], t.StartDate, t.DueDate, t.CreatedAt,
                    ta.UserID,
                    u.UserName
                FROM dbo.trntbl_TaskManagement t
                INNER JOIN dbo.trntbl_TaskAssignees ta
                    ON ta.ClientID = t.ClientID AND ta.TaskID = t.TaskID AND ta.ProjectID = t.ProjectID
                INNER JOIN TeamMembers tm
                    ON tm.ClientID = ta.ClientID AND tm.UserID = ta.UserID
                LEFT JOIN dbo.mtbl_UsersMaster u
                    ON u.ClientID = ta.ClientID AND u.UserId = ta.UserID
                WHERE t.ClientID = @ClientID
                  AND (@ProjectID IS NULL OR t.ProjectID = @ProjectID)
            ),
            DistinctTeamTasks AS (
                SELECT DISTINCT ClientID, TaskID, ProjectID, Title, [Status], [Priority], StartDate, DueDate, CreatedAt
                FROM TeamTaskRows
            )
            SELECT
                TaskID = t.TaskID,
                ProjectID = t.ProjectID,
                Title = t.Title,
                [Status] = t.[Status],
                [Priority] = t.[Priority],
                ProgressPct = CAST(CASE
                    WHEN LOWER(ISNULL(t.[Status], '')) IN ('completed', 'complete', 'done', 'closed') THEN 100
                    WHEN LOWER(ISNULL(t.[Status], '')) IN ('review') THEN 80
                    WHEN LOWER(ISNULL(t.[Status], '')) IN ('rework', 'in progress', 'progress') THEN 65
                    WHEN LOWER(ISNULL(t.[Status], '')) IN ('paused') THEN 40
                    ELSE 0 END AS INT),
                StartDate = t.StartDate,
                DueDate = t.DueDate,
                AssigneesJson = (
                    SELECT tr.UserID AS userId, tr.UserName AS userName
                    FROM TeamTaskRows tr
                    WHERE tr.ClientID = t.ClientID AND tr.TaskID = t.TaskID AND tr.ProjectID = t.ProjectID
                    FOR JSON PATH
                )
            FROM DistinctTeamTasks t
            ORDER BY t.CreatedAt DESC, t.TaskID DESC;

            RETURN;
        END;

        IF @Flag = 902
        BEGIN
            ;WITH ManagerTasks AS (
                SELECT DISTINCT t.ClientID, t.TaskID, t.ProjectID
                FROM dbo.trntbl_TaskManagement t
                INNER JOIN dbo.trntbl_TaskAssignees ta
                    ON ta.ClientID = t.ClientID AND ta.TaskID = t.TaskID AND ta.ProjectID = t.ProjectID
                WHERE t.ClientID = @ClientID
                  AND ta.UserID = @ManagerUserID
                  AND (@ProjectID IS NULL OR t.ProjectID = @ProjectID)
            ),
            TeamMembers AS (
                SELECT DISTINCT ta.ClientID, ta.UserID
                FROM dbo.trntbl_TaskAssignees ta
                INNER JOIN ManagerTasks mt
                    ON mt.ClientID = ta.ClientID AND mt.TaskID = ta.TaskID AND mt.ProjectID = ta.ProjectID
            ),
            TeamTaskRows AS (
                SELECT
                    t.ClientID, t.TaskID, t.ProjectID, t.Title, t.[Status], t.DueDate,
                    ta.UserID,
                    u.UserName,
                    ProgressPct = CAST(CASE
                        WHEN LOWER(ISNULL(t.[Status], '')) IN ('completed', 'complete', 'done', 'closed') THEN 100
                        WHEN LOWER(ISNULL(t.[Status], '')) IN ('review') THEN 80
                        WHEN LOWER(ISNULL(t.[Status], '')) IN ('rework', 'in progress', 'progress') THEN 65
                        WHEN LOWER(ISNULL(t.[Status], '')) IN ('paused') THEN 40
                        ELSE 0 END AS INT)
                FROM dbo.trntbl_TaskManagement t
                INNER JOIN dbo.trntbl_TaskAssignees ta
                    ON ta.ClientID = t.ClientID AND ta.TaskID = t.TaskID AND ta.ProjectID = t.ProjectID
                INNER JOIN TeamMembers tm
                    ON tm.ClientID = ta.ClientID AND tm.UserID = ta.UserID
                LEFT JOIN dbo.mtbl_UsersMaster u
                    ON u.ClientID = ta.ClientID AND u.UserId = ta.UserID
                WHERE t.ClientID = @ClientID
                  AND (@ProjectID IS NULL OR t.ProjectID = @ProjectID)
            )
            SELECT
                TaskID,
                ProjectID,
                Title,
                Assignee = UserName,
                [Status],
                ProgressPct,
                DueDate,
                DueInDays = CASE WHEN DueDate IS NULL THEN NULL ELSE DATEDIFF(DAY, @Today, CAST(DueDate AS DATE)) END
            FROM TeamTaskRows
            ORDER BY CASE WHEN DueDate IS NULL THEN 1 ELSE 0 END, DueDate ASC, TaskID DESC;

            RETURN;
        END;

        IF @Flag = 903
        BEGIN
            ;WITH ManagerTasks AS (
                SELECT DISTINCT t.ClientID, t.TaskID, t.ProjectID
                FROM dbo.trntbl_TaskManagement t
                INNER JOIN dbo.trntbl_TaskAssignees ta
                    ON ta.ClientID = t.ClientID AND ta.TaskID = t.TaskID AND ta.ProjectID = t.ProjectID
                WHERE t.ClientID = @ClientID
                  AND ta.UserID = @ManagerUserID
                  AND (@ProjectID IS NULL OR t.ProjectID = @ProjectID)
            ),
            TeamMembers AS (
                SELECT DISTINCT ta.ClientID, ta.UserID
                FROM dbo.trntbl_TaskAssignees ta
                INNER JOIN ManagerTasks mt
                    ON mt.ClientID = ta.ClientID AND mt.TaskID = ta.TaskID AND mt.ProjectID = ta.ProjectID
            ),
            DistinctTeamTasks AS (
                SELECT DISTINCT
                    t.ClientID, t.TaskID, t.ProjectID, t.Title, t.[Status], t.StartDate, t.DueDate, t.CreatedAt
                FROM dbo.trntbl_TaskManagement t
                INNER JOIN dbo.trntbl_TaskAssignees ta
                    ON ta.ClientID = t.ClientID AND ta.TaskID = t.TaskID AND ta.ProjectID = t.ProjectID
                INNER JOIN TeamMembers tm
                    ON tm.ClientID = ta.ClientID AND tm.UserID = ta.UserID
                WHERE t.ClientID = @ClientID
                  AND (@ProjectID IS NULL OR t.ProjectID = @ProjectID)
            )
            SELECT
                TaskID,
                ProjectID,
                Title,
                StartDate,
                EndDate = DueDate,
                ProgressPct = CAST(CASE
                    WHEN LOWER(ISNULL([Status], '')) IN ('completed', 'complete', 'done', 'closed') THEN 100
                    WHEN LOWER(ISNULL([Status], '')) IN ('review') THEN 80
                    WHEN LOWER(ISNULL([Status], '')) IN ('rework', 'in progress', 'progress') THEN 65
                    WHEN LOWER(ISNULL([Status], '')) IN ('paused') THEN 40
                    ELSE 0 END AS INT),
                IsDelayed = CAST(CASE WHEN DueDate IS NOT NULL
                                       AND CAST(DueDate AS DATE) < @Today
                                       AND LOWER(ISNULL([Status], '')) NOT IN ('completed', 'complete', 'done', 'closed')
                                     THEN 1 ELSE 0 END AS BIT),
                [Status]
            FROM DistinctTeamTasks
            ORDER BY ISNULL(StartDate, CreatedAt), DueDate, TaskID;

            RETURN;
        END;

        IF @Flag = 904
        BEGIN
            ;WITH ManagerTasks AS (
                SELECT DISTINCT t.ClientID, t.TaskID, t.ProjectID
                FROM dbo.trntbl_TaskManagement t
                INNER JOIN dbo.trntbl_TaskAssignees ta
                    ON ta.ClientID = t.ClientID AND ta.TaskID = t.TaskID AND ta.ProjectID = t.ProjectID
                WHERE t.ClientID = @ClientID
                  AND ta.UserID = @ManagerUserID
                  AND (@ProjectID IS NULL OR t.ProjectID = @ProjectID)
            ),
            TeamMembers AS (
                SELECT DISTINCT ta.ClientID, ta.UserID
                FROM dbo.trntbl_TaskAssignees ta
                INNER JOIN ManagerTasks mt
                    ON mt.ClientID = ta.ClientID AND mt.TaskID = ta.TaskID AND mt.ProjectID = ta.ProjectID
            ),
            Days AS (
                SELECT d = @WeekStart
                UNION ALL SELECT DATEADD(DAY, 1, @WeekStart)
                UNION ALL SELECT DATEADD(DAY, 2, @WeekStart)
                UNION ALL SELECT DATEADD(DAY, 3, @WeekStart)
                UNION ALL SELECT DATEADD(DAY, 4, @WeekStart)
                UNION ALL SELECT DATEADD(DAY, 5, @WeekStart)
                UNION ALL SELECT DATEADD(DAY, 6, @WeekStart)
            ),
            TaskCountByUserDay AS (
                SELECT
                    tl.ActorUserId AS UserID,
                    CAST(tl.OccurredAt AS DATE) AS ActivityDate,
                    TaskCount = COUNT(DISTINCT CONCAT(CAST(tl.ProjectID AS NVARCHAR(20)), ':', CAST(tl.TaskID AS NVARCHAR(20))))
                FROM dbo.trntbl_TaskTimerLog tl
                INNER JOIN TeamMembers tm ON tm.UserID = tl.ActorUserId
                WHERE tl.ClientID = @ClientID
                  AND CAST(tl.OccurredAt AS DATE) BETWEEN @WeekStart AND @WeekEnd
                  AND (@ProjectID IS NULL OR tl.ProjectID = @ProjectID)
                GROUP BY tl.ActorUserId, CAST(tl.OccurredAt AS DATE)
            )
            SELECT
                UserID = tm.UserID,
                UserName = ISNULL(u.UserName, CONCAT('User ', tm.UserID)),
                [Date] = d.d,
                TaskCount = ISNULL(tc.TaskCount, 0)
            FROM TeamMembers tm
            CROSS JOIN Days d
            LEFT JOIN TaskCountByUserDay tc ON tc.UserID = tm.UserID AND tc.ActivityDate = d.d
            LEFT JOIN dbo.mtbl_UsersMaster u ON u.ClientID = @ClientID AND u.UserId = tm.UserID
            ORDER BY u.UserName, tm.UserID, d.d;

            RETURN;
        END;

        IF @Flag = 905
        BEGIN
            ;WITH ManagerTasks AS (
                SELECT DISTINCT t.ClientID, t.TaskID, t.ProjectID
                FROM dbo.trntbl_TaskManagement t
                INNER JOIN dbo.trntbl_TaskAssignees ta
                    ON ta.ClientID = t.ClientID AND ta.TaskID = t.TaskID AND ta.ProjectID = t.ProjectID
                WHERE t.ClientID = @ClientID
                  AND ta.UserID = @ManagerUserID
                  AND (@ProjectID IS NULL OR t.ProjectID = @ProjectID)
            ),
            TeamMembers AS (
                SELECT DISTINCT ta.ClientID, ta.UserID
                FROM dbo.trntbl_TaskAssignees ta
                INNER JOIN ManagerTasks mt
                    ON mt.ClientID = ta.ClientID AND mt.TaskID = ta.TaskID AND mt.ProjectID = ta.ProjectID
            )
            SELECT TOP (50)
                AlertType = CASE
                    WHEN n.[Type] IN (N'TaskAssigned', N'TaskUnassigned') THEN N'Task'
                    WHEN n.[Type] LIKE N'%Approval%' THEN N'Approval'
                    ELSE N'General' END,
                n.Title,
                n.Message,
                n.CreatedAt,
                n.IsRead,
                n.UserID,
                UserName = u.UserName
            FROM dbo.trntbl_UserNotifications n
            LEFT JOIN dbo.mtbl_UsersMaster u
                ON u.ClientID = n.ClientID AND u.UserId = n.UserID
            WHERE n.ClientID = @ClientID
              AND (EXISTS (SELECT 1 FROM TeamMembers tm WHERE tm.UserID = n.UserID) OR n.UserID = @ManagerUserID)
              AND (n.[Type] IN (N'TaskAssigned', N'TaskUnassigned') OR n.[Type] LIKE N'%Alert%' OR n.[Type] LIKE N'%Blocked%')
            ORDER BY n.CreatedAt DESC, n.NotificationId DESC;

            RETURN;
        END;

        IF @Flag = 906
        BEGIN
            ;WITH ManagerTasks AS (
                SELECT DISTINCT t.ClientID, t.TaskID, t.ProjectID
                FROM dbo.trntbl_TaskManagement t
                INNER JOIN dbo.trntbl_TaskAssignees ta
                    ON ta.ClientID = t.ClientID AND ta.TaskID = t.TaskID AND ta.ProjectID = t.ProjectID
                WHERE t.ClientID = @ClientID
                  AND ta.UserID = @ManagerUserID
                  AND (@ProjectID IS NULL OR t.ProjectID = @ProjectID)
            ),
            TeamMembers AS (
                SELECT DISTINCT x.ClientID, x.UserID
                FROM (
                    SELECT tm.ClientID, TRY_CAST(j.[value] AS INT) AS UserID
                    FROM dbo.mtbl_TeamsMaster AS tm
                    CROSS APPLY OPENJSON(tm.TeamDetailsJson, '$.memberIds') AS j
                    WHERE @TeamID IS NOT NULL
                      AND tm.ClientID = @ClientID
                      AND tm.TeamId = @TeamID
                      AND tm.IsActive = 1
                      AND ISJSON(tm.TeamDetailsJson) = 1
                    UNION ALL
                    SELECT tm.ClientID, TRY_CAST(JSON_VALUE(tm.TeamDetailsJson, '$.managerId') AS INT)
                    FROM dbo.mtbl_TeamsMaster AS tm
                    WHERE @TeamID IS NOT NULL
                      AND tm.ClientID = @ClientID
                      AND tm.TeamId = @TeamID
                      AND tm.IsActive = 1
                      AND ISJSON(tm.TeamDetailsJson) = 1
                    UNION ALL
                    SELECT ta.ClientID, ta.UserID
                    FROM dbo.trntbl_TaskAssignees ta
                    INNER JOIN ManagerTasks mt
                        ON mt.ClientID = ta.ClientID AND mt.TaskID = ta.TaskID AND mt.ProjectID = ta.ProjectID
                    WHERE @TeamID IS NULL
                ) AS x
                WHERE x.UserID IS NOT NULL AND x.UserID > 0
            ),
            ReviewTasks AS (
                SELECT DISTINCT
                    t.ClientID,
                    t.TaskID,
                    t.ProjectID,
                    t.Title,
                    t.[Status],
                    t.[Priority],
                    t.StartDate,
                    t.DueDate,
                    t.CreatedAt,
                    t.UpdatedAt
                FROM dbo.trntbl_TaskManagement t
                INNER JOIN dbo.trntbl_TaskAssignees ta
                    ON ta.ClientID = t.ClientID AND ta.TaskID = t.TaskID AND ta.ProjectID = t.ProjectID
                INNER JOIN TeamMembers tm
                    ON tm.ClientID = ta.ClientID AND tm.UserID = ta.UserID
                WHERE t.ClientID = @ClientID
                  AND LOWER(LTRIM(RTRIM(ISNULL(t.[Status], '')))) IN ('review', 'on-review', 'on review', 'pending approval', 'pending-approval')
                  AND (@ProjectID IS NULL OR t.ProjectID = @ProjectID)
            )
            SELECT
                rt.ClientID,
                rt.ProjectID,
                rt.TaskID,
                rt.Title,
                rt.[Status],
                rt.[Priority],
                rt.StartDate,
                rt.DueDate,
                SubmittedAt = ISNULL(rt.UpdatedAt, rt.CreatedAt),
                ReviewerUserID = @ManagerUserID,
                ReviewerUserName = mu.UserName,
                CanApprove = CAST(1 AS bit),
                CanReject = CAST(1 AS bit),
                AssigneesJson = (
                    SELECT
                        ta.UserID AS userId,
                        u.UserName AS userName
                    FROM dbo.trntbl_TaskAssignees ta
                    LEFT JOIN dbo.mtbl_UsersMaster u
                        ON u.ClientID = ta.ClientID AND u.UserId = ta.UserID
                    WHERE ta.ClientID = rt.ClientID
                      AND ta.TaskID = rt.TaskID
                      AND ta.ProjectID = rt.ProjectID
                    FOR JSON PATH
                )
            FROM ReviewTasks rt
            LEFT JOIN dbo.mtbl_UsersMaster mu
                ON mu.ClientID = @ClientID AND mu.UserId = @ManagerUserID
            ORDER BY ISNULL(rt.UpdatedAt, rt.CreatedAt) DESC, rt.TaskID DESC;

            RETURN;
        END;

        IF @Flag = 907
        BEGIN
            ;WITH ManagerTasks AS (
                SELECT DISTINCT t.ClientID, t.TaskID, t.ProjectID
                FROM dbo.trntbl_TaskManagement t
                INNER JOIN dbo.trntbl_TaskAssignees ta
                    ON ta.ClientID = t.ClientID AND ta.TaskID = t.TaskID AND ta.ProjectID = t.ProjectID
                WHERE t.ClientID = @ClientID
                  AND ta.UserID = @ManagerUserID
                  AND (@ProjectID IS NULL OR t.ProjectID = @ProjectID)
            ),
            TeamMembers AS (
                SELECT DISTINCT x.ClientID, x.UserID
                FROM (
                    SELECT tm.ClientID, TRY_CAST(j.[value] AS INT) AS UserID
                    FROM dbo.mtbl_TeamsMaster AS tm
                    CROSS APPLY OPENJSON(tm.TeamDetailsJson, '$.memberIds') AS j
                    WHERE @TeamID IS NOT NULL
                      AND tm.ClientID = @ClientID
                      AND tm.TeamId = @TeamID
                      AND tm.IsActive = 1
                      AND ISJSON(tm.TeamDetailsJson) = 1
                    UNION ALL
                    SELECT tm.ClientID, TRY_CAST(JSON_VALUE(tm.TeamDetailsJson, '$.managerId') AS INT)
                    FROM dbo.mtbl_TeamsMaster AS tm
                    WHERE @TeamID IS NOT NULL
                      AND tm.ClientID = @ClientID
                      AND tm.TeamId = @TeamID
                      AND tm.IsActive = 1
                      AND ISJSON(tm.TeamDetailsJson) = 1
                    UNION ALL
                    SELECT ta.ClientID, ta.UserID
                    FROM dbo.trntbl_TaskAssignees ta
                    INNER JOIN ManagerTasks mt
                        ON mt.ClientID = ta.ClientID AND mt.TaskID = ta.TaskID AND mt.ProjectID = ta.ProjectID
                    WHERE @TeamID IS NULL
                ) AS x
                WHERE x.UserID IS NOT NULL AND x.UserID > 0
            ),
            DistinctTeamTasks AS (
                SELECT DISTINCT t.ClientID, t.TaskID, t.ProjectID, t.[Status], t.DueDate
                FROM dbo.trntbl_TaskManagement t
                INNER JOIN dbo.trntbl_TaskAssignees ta
                    ON ta.ClientID = t.ClientID AND ta.TaskID = t.TaskID AND ta.ProjectID = t.ProjectID
                INNER JOIN TeamMembers tm
                    ON tm.ClientID = ta.ClientID AND tm.UserID = ta.UserID
                WHERE t.ClientID = @ClientID
                  AND (@ProjectID IS NULL OR t.ProjectID = @ProjectID)
            ),
            Agg AS (
                SELECT
                    TotalTasks = COUNT_BIG(1),
                    CompletedTasks = SUM(CASE WHEN LOWER(ISNULL([Status], '')) IN ('completed', 'complete', 'done', 'closed') THEN 1 ELSE 0 END),
                    InProgressTasks = SUM(CASE WHEN LOWER(ISNULL([Status], '')) IN ('rework', 'in progress') THEN 1 ELSE 0 END),
                    PausedTasks = SUM(CASE WHEN LOWER(ISNULL([Status], '')) IN ('paused') THEN 1 ELSE 0 END),
                    ReviewTasks = SUM(CASE WHEN LOWER(LTRIM(RTRIM(ISNULL([Status], '')))) IN ('review', 'on-review', 'on review', 'pending approval', 'pending-approval') THEN 1 ELSE 0 END)
                FROM DistinctTeamTasks
            )
            SELECT
                OverallCompletionPct = CAST(CASE WHEN ISNULL(a.TotalTasks, 0) = 0 THEN 0
                                                 ELSE (ISNULL(a.CompletedTasks, 0) * 100.0) / NULLIF(a.TotalTasks, 0)
                                            END AS DECIMAL(6,2)),
                InProgressTasks = CAST(ISNULL(a.InProgressTasks, 0) AS BIGINT),
                PausedTasks = CAST(ISNULL(a.PausedTasks, 0) AS BIGINT),
                ReviewTasks = CAST(ISNULL(a.ReviewTasks, 0) AS BIGINT),
                CompletedTasks = CAST(ISNULL(a.CompletedTasks, 0) AS BIGINT),
                TotalTasks = CAST(ISNULL(a.TotalTasks, 0) AS BIGINT)
            FROM Agg a;

            RETURN;
        END;
        IF @Flag = 908
        BEGIN
            IF @TaskID IS NULL OR @ProjectID IS NULL
            BEGIN
                RAISERROR('@TaskID and @ProjectID are required for ApproveReview (908).', 16, 1);
                RETURN;
            END
            DECLARE @Status908 NVARCHAR(64), @Proj908 INT;
            SELECT @Status908 = t.[Status], @Proj908 = t.ProjectID
            FROM dbo.trntbl_TaskManagement AS t
            WHERE t.ClientID = @ClientID AND t.TaskID = @TaskID;
            IF @Proj908 IS NULL
            BEGIN
                SELECT N'Task not found' AS [message], @TaskID AS taskId;
                RETURN;
            END
            IF @Proj908 <> @ProjectID
            BEGIN
                RAISERROR('ProjectId does not match this task.', 16, 1);
                RETURN;
            END
            IF LOWER(LTRIM(RTRIM(ISNULL(@Status908, N'')))) <> N'review'
            BEGIN
                RAISERROR('Task is not in Review status; cannot approve.', 16, 1);
                RETURN;
            END
            UPDATE dbo.trntbl_TaskManagement
            SET [Status] = N'completed', UpdatedAt = GETDATE()
            WHERE ClientID = @ClientID AND TaskID = @TaskID AND ProjectID = @ProjectID;
            IF OBJECT_ID(N'dbo.trntbl_TaskHistory', N'U') IS NOT NULL
            BEGIN
                INSERT INTO dbo.trntbl_TaskHistory (
                    ClientID, TaskID, ProjectID, EventType, ActorUserId,
                    Title, Summary, FieldName, OldValue, NewValue
                )
                VALUES (
                    @ClientID, @TaskID, @ProjectID, N'ReviewApproved', @ManagerUserID,
                    N'Review approved',
                    N'Manager approved review; status set to completed.',
                    N'status',
                    @Status908,
                    N'completed'
                );
            END
            SELECT N'Review approved' AS [message], @TaskID AS taskId, N'completed' AS [status];
            RETURN;
        END;

        IF @Flag = 909
        BEGIN
            IF @TaskID IS NULL OR @ProjectID IS NULL
            BEGIN
                RAISERROR('@TaskID and @ProjectID are required for RejectReview (909).', 16, 1);
                RETURN;
            END
            IF @JsonData IS NULL OR ISJSON(@JsonData) = 0
            BEGIN
                RAISERROR('Valid @JsonData with commentText is required for RejectReview (909).', 16, 1);
                RETURN;
            END
            DECLARE @RejectNote909 NVARCHAR(MAX) = JSON_VALUE(@JsonData, '$.commentText');
            IF @RejectNote909 IS NULL OR LEN(LTRIM(RTRIM(@RejectNote909))) = 0
            BEGIN
                RAISERROR('commentText (rejection reason) is required in @JsonData for 909.', 16, 1);
                RETURN;
            END
            DECLARE @Status909 NVARCHAR(64), @Proj909 INT;
            SELECT @Status909 = t.[Status], @Proj909 = t.ProjectID
            FROM dbo.trntbl_TaskManagement AS t
            WHERE t.ClientID = @ClientID AND t.TaskID = @TaskID;
            IF @Proj909 IS NULL
            BEGIN
                SELECT N'Task not found' AS [message], @TaskID AS taskId;
                RETURN;
            END
            IF @Proj909 <> @ProjectID
            BEGIN
                RAISERROR('ProjectId does not match this task.', 16, 1);
                RETURN;
            END
            IF LOWER(LTRIM(RTRIM(ISNULL(@Status909, N'')))) <> N'review'
            BEGIN
                RAISERROR('Task is not in Review status; cannot reject.', 16, 1);
                RETURN;
            END
            UPDATE dbo.trntbl_TaskManagement
            SET [Status] = N'rework', UpdatedAt = GETDATE()
            WHERE ClientID = @ClientID AND TaskID = @TaskID AND ProjectID = @ProjectID;
            IF OBJECT_ID(N'dbo.trntbl_TaskHistory', N'U') IS NOT NULL
            BEGIN
                INSERT INTO dbo.trntbl_TaskHistory (
                    ClientID, TaskID, ProjectID, EventType, ActorUserId,
                    Title, Summary, FieldName, OldValue, NewValue
                )
                VALUES (
                    @ClientID, @TaskID, @ProjectID, N'ReviewRejected', @ManagerUserID,
                    N'Review rejected',
                    N'Manager sent task back to rework.',
                    N'status',
                    @Status909,
                    N'rework'
                );
                INSERT INTO dbo.trntbl_TaskHistory (
                    ClientID, TaskID, ProjectID, EventType, ActorUserId,
                    Title, Summary, CommentText
                )
                VALUES (
                    @ClientID, @TaskID, @ProjectID, N'Comment Added', @ManagerUserID,
                    N'Rejection note',
                    N'Manager rejection reason',
                    @RejectNote909
                );
            END
            SELECT N'Review rejected' AS [message], @TaskID AS taskId, N'rework' AS [status];
            RETURN;
        END;
       IF @Flag = 910
        BEGIN
            ;WITH ManagerTeams AS
            (
                SELECT
                    t.ClientID,
                    t.TeamId,
                    t.TeamName,
                    ManagerUserID = TRY_CONVERT(INT, JSON_VALUE(t.TeamDetailsJson, '$.managerId')),
                    t.TeamDetailsJson
                FROM dbo.mtbl_TeamsMaster t
                WHERE t.ClientID = @ClientID
                  AND t.IsActive = 1
                  AND TRY_CONVERT(INT, JSON_VALUE(t.TeamDetailsJson, '$.managerId')) = @ManagerUserID
            ),
            TeamMembers AS
            (
                SELECT DISTINCT
                    mt.ClientID,
                    mt.TeamId,
                    mt.TeamName,
                    UserID = TRY_CONVERT(INT, j.[value])
                FROM ManagerTeams mt
                CROSS APPLY OPENJSON(mt.TeamDetailsJson, '$.memberIds') j
                WHERE TRY_CONVERT(INT, j.[value]) IS NOT NULL
                  AND TRY_CONVERT(INT, j.[value]) > 0
                  AND TRY_CONVERT(INT, j.[value]) <> @ManagerUserID
            )
            SELECT
                TeamId = tm.TeamId,
                TeamName = tm.TeamName,
                UserID = tm.UserID,
                UserName = ISNULL(u.UserName, CONCAT('User ', tm.UserID)),
                RoleID = u.RoleId,
                Email = u.Email
            FROM TeamMembers tm
            LEFT JOIN dbo.mtbl_UsersMaster u
                ON u.ClientID = tm.ClientID
                AND u.UserId = tm.UserID
            ORDER BY
                tm.TeamId,
                u.UserName,
                tm.UserID;

            RETURN;
        END;
       /* ============================================================
   FLAG 911 — Team Summary
   ============================================================ */
/* ============================================================
   FLAG 911 — Team Summary
   ============================================================ */
ELSE IF @Flag = 911
BEGIN
    IF @ClientID IS NULL
    BEGIN
        RAISERROR('@ClientID is required.', 16, 1);
        RETURN;
    END;

    IF @TeamID IS NULL AND @ManagerUserID IS NULL
    BEGIN
        RAISERROR(
            '@TeamID or @ManagerUserID is required.',
            16,
            1
        );
        RETURN;
    END;

    ;WITH ManagerTeam AS
    (
        SELECT TOP 1
            TeamID,
            TeamName,
            TeamDetailsJson
        FROM dbo.mtbl_TeamsMaster
        WHERE ClientID = @ClientID
          AND
          (
              -- teamId supplied
              (
                  @TeamID IS NOT NULL
                  AND TeamID = @TeamID
              )

              OR

              -- teamId not supplied
              -- use JWT UserId as manager
              (
                  @TeamID IS NULL
                  AND @ManagerUserID IS NOT NULL
                  AND TRY_CONVERT(
                      INT,
                      JSON_VALUE(TeamDetailsJson, '$.managerId')
                  ) = @ManagerUserID
              )
          )
    ),
    TeamMembers AS
    (
        SELECT DISTINCT
            TRY_CONVERT(INT, value) AS UserID
        FROM ManagerTeam
        CROSS APPLY OPENJSON(
            JSON_QUERY(TeamDetailsJson, '$.memberIds')
        )
        WHERE TRY_CONVERT(INT, value) IS NOT NULL
    ),
    TeamTasks AS
    (
        SELECT DISTINCT
            TA.TaskID,
            TA.UserID
        FROM dbo.trntbl_TaskAssignees TA
        INNER JOIN TeamMembers TM
            ON TM.UserID = TA.UserID
        WHERE TA.ClientID = @ClientID
    ),
    TaskSummary AS
    (
        SELECT
            COUNT(DISTINCT TT.TaskID) AS TotalTaskCount,

            COUNT(DISTINCT CASE
                WHEN T.Status NOT IN ('Completed', 'Cancelled')
                THEN TT.TaskID
            END) AS ActiveTaskCount,

            COUNT(DISTINCT CASE
                WHEN T.DueDate IS NOT NULL
                 AND T.DueDate < GETDATE()
                 AND T.Status NOT IN ('Completed', 'Cancelled')
                THEN TT.TaskID
            END) AS DelayedTaskCount

        FROM TeamTasks TT
        INNER JOIN dbo.trntbl_TaskManagement T
            ON T.ClientID = @ClientID
           AND T.TaskID = TT.TaskID
    ),
    TeamHours AS
    (
        SELECT
            ISNULL(
                SUM(
                    CASE
                        WHEN TL.StartTime IS NOT NULL
                        THEN DATEDIFF(
                            MINUTE,
                            TL.StartTime,
                            ISNULL(TL.EndTime, GETDATE())
                        )
                        ELSE 0
                    END
                ) / 60.0,
                0
            ) AS TeamHours
        FROM dbo.trntbl_TaskTimerLog TL
        INNER JOIN TeamMembers TM
            ON TM.UserID = TL.ActorUserId
        WHERE TL.ClientID = @ClientID
    )
    SELECT
        MT.TeamID AS teamId,
        MT.TeamName AS teamName,

        (
            SELECT COUNT(*)
            FROM TeamMembers
        ) AS teamMembersCount,

        TS.TotalTaskCount AS totalTaskCount,
        TS.ActiveTaskCount AS activeTaskCount,
        TS.DelayedTaskCount AS delayedTaskCount,
        TH.TeamHours AS teamHours

    FROM ManagerTeam MT
    CROSS JOIN TaskSummary TS
    CROSS JOIN TeamHours TH;

    RETURN;
END
/* ============================================================
   FLAG 912 — Team Member Assigned Tasks
   ============================================================ */
/* ============================================================
   FLAG 912 — Team Member Assigned Tasks
   ============================================================ */
ELSE IF @Flag = 912
BEGIN
    IF @ClientID IS NULL
    BEGIN
        RAISERROR('@ClientID is required.', 16, 1);
        RETURN;
    END;

    IF @TeamID IS NULL AND @ManagerUserID IS NULL
    BEGIN
        RAISERROR(
            '@TeamID or @ManagerUserID is required.',
            16,
            1
        );
        RETURN;
    END;

    ;WITH ManagerTeam AS
    (
        SELECT TOP 1
            TeamID,
            TeamName,
            TeamDetailsJson
        FROM dbo.mtbl_TeamsMaster
        WHERE ClientID = @ClientID
          AND
          (
              -- teamId supplied
              (
                  @TeamID IS NOT NULL
                  AND TeamID = @TeamID
              )

              OR

              -- teamId not supplied
              -- use JWT UserId as manager
              (
                  @TeamID IS NULL
                  AND @ManagerUserID IS NOT NULL
                  AND TRY_CONVERT(
                      INT,
                      JSON_VALUE(TeamDetailsJson, '$.managerId')
                  ) = @ManagerUserID
              )
          )
    ),
    TeamMembers AS
    (
        SELECT DISTINCT
            TRY_CONVERT(INT, value) AS UserID
        FROM ManagerTeam
        CROSS APPLY OPENJSON(
            JSON_QUERY(TeamDetailsJson, '$.memberIds')
        )
        WHERE TRY_CONVERT(INT, value) IS NOT NULL
    )
    SELECT
        TA.TaskID AS taskId,
        T.ProjectID AS projectId,
        TA.UserID AS userId,
        U.UserName AS userName,
        T.Title AS title,
        T.Description AS description,
        T.Status AS status,
        T.Priority AS priority,
        T.StartDate AS startDate,
        T.DueDate AS dueDate,
        T.EstimatedHours AS estimatedHours,

        CASE
            WHEN T.DueDate IS NOT NULL
             AND T.DueDate < GETDATE()
             AND T.Status NOT IN ('Completed', 'Cancelled')
            THEN CAST(1 AS BIT)
            ELSE CAST(0 AS BIT)
        END AS isDelayed

    FROM dbo.trntbl_TaskAssignees TA

    INNER JOIN TeamMembers TM
        ON TM.UserID = TA.UserID

    INNER JOIN dbo.trntbl_TaskManagement T
        ON T.ClientID = TA.ClientID
       AND T.TaskID = TA.TaskID

    LEFT JOIN dbo.mtbl_UsersMaster U
        ON U.ClientID = TA.ClientID
       AND U.UserId = TA.UserID

    WHERE TA.ClientID = @ClientID

    ORDER BY
        TA.UserID,
        TA.TaskID;

    RETURN;
END
RAISERROR('Invalid @Flag. Use 900..912.', 16, 1);    END TRY
    BEGIN CATCH
        DECLARE @ErrMsg NVARCHAR(4000) = ERROR_MESSAGE();
        DECLARE @ErrSev INT = ERROR_SEVERITY();
        DECLARE @ErrState INT = ERROR_STATE();
        RAISERROR(@ErrMsg, @ErrSev, @ErrState);
    END CATCH
END
GO
SET NOEXEC OFF;
GO

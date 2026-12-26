USE [db_Dooura];
GO
/* ============================================================================
   Company workspace: read models for the admin dashboard and company task list.
     • SP_CompanyTasks      every task of the tenant with project and assignees
     • SP_Agent_TeamDay     each person's day as work blocks, from agent activity
   Times from the agent are UTC; range is [fromUtc, toUtc). Safe to re-run.
   Run after agent_task_report.sql (uses its indexes).
   ============================================================================ */
CREATE OR ALTER PROCEDURE dbo.SP_CompanyTasks
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);

    SELECT TOP (5000)
           t.TaskAID AS TaskAid, t.TaskID AS TaskId, t.Title, t.ProjectID AS ProjectId, p.ProjectName,
           t.[Status], t.[Priority], t.DueDate, t.EstimatedHours, t.CreatedAt, t.UpdatedAt,
           COALESCE(a.Names, owner.UserName) AS Assignees,
           COALESCE(a.Ids, CAST(owner.UserId AS NVARCHAR(20))) AS AssigneeIds
    FROM dbo.trntbl_TaskManagement t
    LEFT JOIN dbo.mtbl_ProjectMaster p ON p.ClientID=t.ClientID AND p.ProjectID=t.ProjectID
    LEFT JOIN dbo.mtbl_UsersMaster owner ON owner.ClientID=t.ClientID AND owner.UserId=t.AssigneeID
    OUTER APPLY (
        SELECT STRING_AGG(CAST(x.UserName AS NVARCHAR(MAX)), N', ') WITHIN GROUP (ORDER BY x.UserName) AS Names,
               STRING_AGG(CAST(x.UserId AS NVARCHAR(MAX)), N',') AS Ids
        FROM (SELECT DISTINCT u.UserId, u.UserName
              FROM dbo.trntbl_TaskAssignees ta
              JOIN dbo.mtbl_UsersMaster u ON u.ClientID=ta.ClientID AND u.UserId=ta.UserID
              WHERE ta.ClientID=t.ClientID AND ta.TaskID=t.TaskID) x
    ) a
    WHERE t.ClientID=@ClientId
    ORDER BY COALESCE(t.UpdatedAt, t.CreatedAt) DESC, t.TaskID DESC;
END
GO

/* Activity on the same task with gaps up to 5 minutes becomes one block.
   Active employees without activity come back once with NULL times. */
CREATE OR ALTER PROCEDURE dbo.SP_Agent_TeamDay
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT   = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));

    ;WITH s AS (
        SELECT ActivityId, UserId, CASE WHEN UserId IS NULL THEN ISNULL(WindowsLogin,'') ELSE '' END AS LoginKey,
               ISNULL(TaskId,'') AS TaskKey, TaskName, StartTime,
               CASE WHEN EndTime>StartTime THEN EndTime ELSE StartTime END AS EndTime, ISNULL(UsageSeconds,0) AS Sec
        FROM dbo.trntbl_AgentActivity
        WHERE ClientID=@ClientId AND StartTime>=@From AND StartTime<@To AND ISNULL(UsageSeconds,0)>0
    ), l AS (
        SELECT *, LAG(TaskKey) OVER (PARTITION BY UserId, LoginKey ORDER BY StartTime, ActivityId) AS PrevTask,
               MAX(EndTime) OVER (PARTITION BY UserId, LoginKey ORDER BY StartTime, ActivityId
                                  ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS PrevEnd
        FROM s
    ), i AS (
        SELECT *, SUM(CASE WHEN PrevTask=TaskKey AND DATEDIFF_BIG(SECOND, PrevEnd, StartTime)<=300 THEN 0 ELSE 1 END)
                  OVER (PARTITION BY UserId, LoginKey ORDER BY StartTime, ActivityId ROWS UNBOUNDED PRECEDING) AS Grp
        FROM l
    ), b AS (
        SELECT UserId, LoginKey, TaskKey, MAX(TaskName) AS TaskName,
               MIN(StartTime) AS StartAt, MAX(EndTime) AS EndAt, SUM(Sec) AS ActiveSeconds
        FROM i GROUP BY UserId, LoginKey, TaskKey, Grp
    )
    SELECT COALESCE(b.UserId, u.UserId) AS UserId, u.UserName, NULLIF(b.LoginKey,'') AS WindowsLogin,
           NULLIF(b.TaskKey,'') AS TaskId, COALESCE(t.Title, b.TaskName) AS TaskName,
           b.StartAt, b.EndAt, ISNULL(b.ActiveSeconds,0) AS ActiveSeconds
    FROM b
    FULL OUTER JOIN (SELECT UserId, UserName, IsActive FROM dbo.mtbl_UsersMaster WHERE ClientID=@ClientId) u ON u.UserId=b.UserId
    OUTER APPLY (SELECT TOP 1 tm.Title FROM dbo.trntbl_TaskManagement tm
                 WHERE tm.ClientID=@ClientId AND tm.TaskID=TRY_CAST(b.TaskKey AS INT)) t
    WHERE b.StartAt IS NOT NULL OR u.IsActive=1
    ORDER BY u.UserName, b.LoginKey, b.StartAt;
END
GO
PRINT 'company_workspace.sql applied.';
GO

-- Deletes one task with everything recorded against it. SP_TaskManagement flag 610 is not used:
-- it removes comments and time logs by task and project number without checking the company.
CREATE OR ALTER PROCEDURE dbo.SP_DeleteTask
    @ClientID BIGINT,
    @TaskID INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @ProjectID INT, @Found BIT = 0;
    SELECT @ProjectID = ProjectID, @Found = 1
    FROM dbo.trntbl_TaskManagement
    WHERE ClientID = @ClientID AND TaskID = @TaskID;

    IF @Found = 0
    BEGIN
        SELECT N'Task not found' AS [message], @TaskID AS taskId;
        RETURN;
    END

    BEGIN TRANSACTION;
    DELETE FROM dbo.trntbl_TaskTimerLog WHERE ClientID = @ClientID AND ProjectID = @ProjectID AND TaskID = @TaskID;
    DELETE FROM dbo.trntbl_TaskComments WHERE ClientID = @ClientID AND ProjectID = @ProjectID AND TaskID = @TaskID;
    DELETE FROM dbo.trntbl_TaskHistory WHERE ClientID = @ClientID AND TaskID = @TaskID;
    DELETE FROM dbo.trntbl_TaskAssignees WHERE ClientID = @ClientID AND TaskID = @TaskID;
    DELETE FROM dbo.trntbl_TaskManagement WHERE ClientID = @ClientID AND TaskID = @TaskID;
    COMMIT TRANSACTION;

    SELECT N'Task deleted successfully' AS [message], @TaskID AS taskId;
END
GO

-- Project notes. Everyone in the company can read and add them; only the author or an admin can change them.
IF OBJECT_ID(N'dbo.trntbl_ProjectNotes', N'U') IS NULL
    CREATE TABLE dbo.trntbl_ProjectNotes (
        NoteId    BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_trntbl_ProjectNotes PRIMARY KEY,
        ClientID  BIGINT NOT NULL,
        ProjectID INT NOT NULL,
        [Text]    NVARCHAR(4000) NOT NULL,
        CreatedBy INT NOT NULL,
        CreatedAt DATETIME2(3) NOT NULL CONSTRAINT DF_trntbl_ProjectNotes_CreatedAt DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIME2(3) NULL,
        INDEX IX_trntbl_ProjectNotes_Project (ClientID, ProjectID, CreatedAt DESC)
    );
GO

CREATE OR ALTER PROCEDURE dbo.SP_ProjectNotes
    @Action    VARCHAR(10), -- list, add, update, delete
    @ClientID  BIGINT,
    @ProjectID INT,
    @UserID    INT = NULL,
    @IsAdmin   BIT = 0,
    @NoteId    BIGINT = NULL,
    @Text      NVARCHAR(4000) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    IF @Action = 'list'
    BEGIN
        SELECT n.NoteId AS noteId, n.[Text] AS [text], n.CreatedBy AS createdBy, u.UserName AS createdByName,
               CONVERT(VARCHAR(23), n.CreatedAt, 126) + 'Z' AS createdAt
        FROM dbo.trntbl_ProjectNotes n
        LEFT JOIN dbo.mtbl_UsersMaster u ON u.ClientID = n.ClientID AND u.UserId = n.CreatedBy
        WHERE n.ClientID = @ClientID AND n.ProjectID = @ProjectID
        ORDER BY n.CreatedAt DESC, n.NoteId DESC;
        RETURN;
    END

    DECLARE @Changed INT = 0;
    IF @Action = 'add'
    BEGIN
        INSERT dbo.trntbl_ProjectNotes (ClientID, ProjectID, [Text], CreatedBy)
        SELECT @ClientID, @ProjectID, @Text, @UserID
        WHERE EXISTS (SELECT 1 FROM dbo.mtbl_ProjectMaster WHERE ClientID = @ClientID AND ProjectID = @ProjectID);
        SET @Changed = @@ROWCOUNT;
    END
    ELSE IF @Action = 'update'
    BEGIN
        UPDATE dbo.trntbl_ProjectNotes SET [Text] = @Text, UpdatedAt = SYSUTCDATETIME()
        WHERE ClientID = @ClientID AND ProjectID = @ProjectID AND NoteId = @NoteId AND (@IsAdmin = 1 OR CreatedBy = @UserID);
        SET @Changed = @@ROWCOUNT;
    END
    ELSE IF @Action = 'delete'
    BEGIN
        DELETE FROM dbo.trntbl_ProjectNotes
        WHERE ClientID = @ClientID AND ProjectID = @ProjectID AND NoteId = @NoteId AND (@IsAdmin = 1 OR CreatedBy = @UserID);
        SET @Changed = @@ROWCOUNT;
    END
    SELECT @Changed AS changed;
END
GO

-- The employee's open work session with its breaks, one row per break. No rows = not checked in.
-- "Started in the last 16 hours" keeps a night shift open past midnight without picking up a check-in forgotten yesterday.
CREATE OR ALTER PROCEDURE dbo.SP_MyWorkSession
    @ClientID BIGINT,
    @UserID   BIGINT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT s.SessionId AS sessionId,
           CONVERT(VARCHAR(23), s.CheckInTime, 126) + 'Z' AS checkInTime,
           e.EntryType AS entryType,
           CONVERT(VARCHAR(23), e.StartTime, 126) + 'Z' AS startTime,
           CONVERT(VARCHAR(23), e.EndTime, 126) + 'Z' AS endTime
    FROM (SELECT TOP (1) SessionId, CheckInTime
          FROM dbo.trnntbl_WorkSessions
          WHERE ClientID = @ClientID AND UserID = @UserID AND [Status] = 'active' AND CheckOutTime IS NULL
            AND CheckInTime > DATEADD(HOUR, -16, SYSUTCDATETIME())
          ORDER BY CheckInTime DESC) s
    LEFT JOIN dbo.trnntbl_TimeEntries e ON e.SessionId = s.SessionId
    ORDER BY e.StartTime;
END
GO

-- One employee's hours per day. Work sessions are stored in milliseconds; this returned them as seconds before.
-- Today's open session and running timer count up to now.
CREATE OR ALTER PROCEDURE dbo.SP_EmployeeWeeklyPerformance
    @ClientID BIGINT,
    @UserId   BIGINT,
    @FromDate DATE,
    @ToDate   DATE
AS
BEGIN
    SET NOCOUNT ON;
    IF @ClientID IS NULL OR @UserId IS NULL OR @FromDate IS NULL OR @ToDate IS NULL
    BEGIN RAISERROR('@ClientID, @UserId, @FromDate and @ToDate are required.', 16, 1); RETURN; END

    DECLARE @Now DATETIME2(3) = SYSUTCDATETIME();

    ;WITH dates AS (
        SELECT @FromDate AS d
        UNION ALL
        SELECT DATEADD(DAY, 1, d) FROM dates WHERE d < @ToDate
    ),
    seq AS (
        SELECT l.Action, l.OccurredAt,
            LEAD(l.OccurredAt) OVER (PARTITION BY l.ClientID, l.TaskID, l.ActorUserId ORDER BY l.OccurredAt) AS NextAt,
            LEAD(l.Action)     OVER (PARTITION BY l.ClientID, l.TaskID, l.ActorUserId ORDER BY l.OccurredAt) AS NextAction
        FROM dbo.trntbl_TaskTimerLog AS l
        WHERE l.ClientID = @ClientID AND l.ActorUserId = @UserId
    ),
    logged AS (
        SELECT CONVERT(DATE, OccurredAt) AS d, SUM(DATEDIFF(SECOND, OccurredAt, ISNULL(NextAt, @Now))) AS secs
        FROM seq
        WHERE Action = N'start'
          AND (NextAction IN (N'pause', N'stop') OR (NextAt IS NULL AND OccurredAt > DATEADD(HOUR, -16, @Now)))
          AND DATEDIFF(SECOND, OccurredAt, ISNULL(NextAt, @Now)) BETWEEN 0 AND 86400
          AND CONVERT(DATE, OccurredAt) BETWEEN @FromDate AND @ToDate
        GROUP BY CONVERT(DATE, OccurredAt)
    ),
    ws AS (
        SELECT s.SessionDate AS d,
            SUM(CASE
                WHEN s.CheckOutTime IS NOT NULL THEN ISNULL(s.TotalWorkingTime, 0)
                WHEN s.CheckInTime > DATEADD(HOUR, -16, @Now)
                    THEN DATEDIFF_BIG(MILLISECOND, s.CheckInTime, @Now) - ISNULL(b.ms, 0)
                ELSE 0 END) / 1000 AS secs
        FROM dbo.trnntbl_WorkSessions AS s
        OUTER APPLY (SELECT SUM(DATEDIFF_BIG(MILLISECOND, e.StartTime, ISNULL(e.EndTime, @Now))) AS ms
                     FROM dbo.trnntbl_TimeEntries AS e WHERE e.SessionId = s.SessionId) AS b
        WHERE s.UserID = @UserId AND s.ClientID = @ClientID AND s.SessionDate BETWEEN @FromDate AND @ToDate
        GROUP BY s.SessionDate
    ),
    comp AS (
        SELECT CONVERT(DATE, h.OccurredAt) AS d, COUNT(*) AS cnt
        FROM dbo.trntbl_TaskHistory AS h
        WHERE h.ClientID = @ClientID AND h.ActorUserId = @UserId
          AND h.EventType = N'Moved'
          AND LOWER(LTRIM(RTRIM(ISNULL(h.NewValue, N'')))) IN (N'completed', N'done')
          AND CONVERT(DATE, h.OccurredAt) BETWEEN @FromDate AND @ToDate
        GROUP BY CONVERT(DATE, h.OccurredAt)
    )
    SELECT
        d.d                                                        AS day,
        CAST(ISNULL(lg.secs, 0) AS BIGINT)                         AS loggedSeconds,
        CAST(CASE WHEN w.secs > 0 THEN w.secs ELSE 0 END AS BIGINT) AS workingSeconds,
        ISNULL(c.cnt, 0)                                           AS completedTasks
    FROM dates AS d
    LEFT JOIN logged AS lg ON lg.d = d.d
    LEFT JOIN ws AS w ON w.d = d.d
    LEFT JOIN comp AS c ON c.d = d.d
    ORDER BY d.d
    OPTION (MAXRECURSION 366);
END
GO

-- The employee's own recent task activity; taskId lets the dashboard link to the task.
CREATE OR ALTER PROCEDURE dbo.SP_EmployeeActivityFeed
    @ClientID BIGINT,
    @UserId   BIGINT,
    @Top      INT = 15
AS
BEGIN
    SET NOCOUNT ON;
    IF @ClientID IS NULL OR @UserId IS NULL
    BEGIN RAISERROR('@ClientID and @UserId are required.', 16, 1); RETURN; END

    SELECT TOP (@Top)
        h.HistoryId AS historyId, h.EventType AS eventType, h.Title AS title, h.Summary AS summary,
        h.OccurredAt AS occurredAt, t.TaskID AS taskId, t.Title AS taskTitle, p.ProjectName AS projectName
    FROM dbo.trntbl_TaskHistory AS h
    LEFT JOIN dbo.trntbl_TaskManagement AS t
        ON t.ClientID = h.ClientID AND t.ProjectID = h.ProjectID AND t.TaskID = h.TaskID
    LEFT JOIN dbo.mtbl_ProjectMaster AS p
        ON p.ClientID = h.ClientID AND p.ProjectID = h.ProjectID
    WHERE h.ClientID = @ClientID AND h.ActorUserId = @UserId
    ORDER BY h.OccurredAt DESC, h.HistoryId DESC;
END
GO

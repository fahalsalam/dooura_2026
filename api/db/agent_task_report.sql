USE [db_Dooura];
GO
/* ============================================================================
   Task Activity report — reads what the monitoring agent recorded per task.
     • SP_Agent_TaskReport            one row per task + person
     • SP_Agent_TaskReportApps        time per application for one row
     • SP_Agent_TaskReportTimeline    merged work blocks for one row
     • SP_Agent_TaskReportScreenshots screenshots for one row (paged)
     • SP_Agent_ScreenshotReference   private file behind one screenshot

   Times are UTC. Range is [fromUtc, toUtc). UsageSeconds already excludes idle.
   Person = UserId when the login is mapped, otherwise the raw Windows login.
   Safe to re-run.
   ============================================================================ */
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='IX_AgentAct_Client_Start' AND object_id=OBJECT_ID('dbo.trntbl_AgentActivity'))
    CREATE INDEX IX_AgentAct_Client_Start ON dbo.trntbl_AgentActivity(ClientID, StartTime)
    INCLUDE (UserId, TaskId, UsageSeconds, EndTime);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='IX_AgentShot_Client_Event' AND object_id=OBJECT_ID('dbo.trntbl_AgentScreenshots'))
    CREATE INDEX IX_AgentShot_Client_Event ON dbo.trntbl_AgentScreenshots(ClientID, EventTime)
    INCLUDE (UserId, TaskId);
GO

CREATE OR ALTER PROCEDURE dbo.SP_Agent_TaskReport
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT    = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7)  = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7)  = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));
    DECLARE @UserId INT         = TRY_CAST(JSON_VALUE(@JsonData,'$.userId')  AS INT);

    ;WITH act AS (
        SELECT NULLIF(TaskId,'') AS TaskId, UserId,
               CASE WHEN UserId IS NULL THEN ISNULL(WindowsLogin,'') ELSE '' END AS LoginKey,
               MAX(TaskName) AS TaskName, SUM(ISNULL(UsageSeconds,0)) AS ActiveSeconds,
               COUNT(DISTINCT ApplicationName) AS AppCount,
               MIN(StartTime) AS FirstAt, MAX(EndTime) AS LastAt
        FROM dbo.trntbl_AgentActivity
        WHERE ClientID=@ClientId AND StartTime>=@From AND StartTime<@To
          AND (@UserId IS NULL OR UserId=@UserId)
        GROUP BY NULLIF(TaskId,''), UserId, CASE WHEN UserId IS NULL THEN ISNULL(WindowsLogin,'') ELSE '' END
    ), shot AS (
        SELECT NULLIF(TaskId,'') AS TaskId, UserId,
               CASE WHEN UserId IS NULL THEN ISNULL(WindowsLogin,'') ELSE '' END AS LoginKey,
               MAX(TaskName) AS TaskName, COUNT(*) AS Shots,
               MIN(EventTime) AS FirstAt, MAX(EventTime) AS LastAt
        FROM dbo.trntbl_AgentScreenshots
        WHERE ClientID=@ClientId AND EventTime>=@From AND EventTime<@To
          AND (@UserId IS NULL OR UserId=@UserId)
        GROUP BY NULLIF(TaskId,''), UserId, CASE WHEN UserId IS NULL THEN ISNULL(WindowsLogin,'') ELSE '' END
    ), allrows AS (
        SELECT TaskId, UserId, LoginKey, TaskName, ActiveSeconds, AppCount, 0 AS Shots, FirstAt, LastAt FROM act
        UNION ALL
        SELECT TaskId, UserId, LoginKey, TaskName, 0, 0, Shots, FirstAt, LastAt FROM shot
    ), g AS (
        SELECT TaskId, UserId, LoginKey, MAX(TaskName) AS TaskName,
               SUM(ActiveSeconds) AS ActiveSeconds, MAX(AppCount) AS AppCount, SUM(Shots) AS ScreenshotCount,
               MIN(FirstAt) AS FirstAt, MAX(LastAt) AS LastAt
        FROM allrows GROUP BY TaskId, UserId, LoginKey
    )
    SELECT g.TaskId, COALESCE(t.Title, g.TaskName) AS TaskName,
           g.UserId, u.UserName, NULLIF(g.LoginKey,'') AS WindowsLogin,
           g.ActiveSeconds, g.AppCount, g.ScreenshotCount, g.FirstAt, g.LastAt
    FROM g
    LEFT JOIN dbo.mtbl_UsersMaster u ON u.ClientID=@ClientId AND u.UserId=g.UserId
    OUTER APPLY (SELECT TOP 1 tm.Title FROM dbo.trntbl_TaskManagement tm
                 WHERE tm.ClientID=@ClientId AND tm.TaskID=TRY_CAST(g.TaskId AS INT)) t
    ORDER BY CASE WHEN g.TaskId IS NULL THEN 1 ELSE 0 END, g.ActiveSeconds DESC;
END
GO

CREATE OR ALTER PROCEDURE dbo.SP_Agent_TaskReportApps
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT     = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7)   = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7)   = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));
    DECLARE @TaskId NVARCHAR(64) = JSON_VALUE(@JsonData,'$.taskId');
    DECLARE @UserId INT          = TRY_CAST(JSON_VALUE(@JsonData,'$.userId')  AS INT);
    DECLARE @Login NVARCHAR(256) = JSON_VALUE(@JsonData,'$.windowsLogin');

    SELECT ISNULL(NULLIF(ApplicationName,''),'(unknown)') AS ApplicationName,
           SUM(ISNULL(UsageSeconds,0)) AS ActiveSeconds
    FROM dbo.trntbl_AgentActivity
    WHERE ClientID=@ClientId AND StartTime>=@From AND StartTime<@To
      AND ISNULL(TaskId,'')=ISNULL(@TaskId,'')
      AND ((@UserId IS NOT NULL AND UserId=@UserId)
        OR (@UserId IS NULL AND UserId IS NULL AND ISNULL(WindowsLogin,'')=ISNULL(@Login,'')))
    GROUP BY ISNULL(NULLIF(ApplicationName,''),'(unknown)')
    ORDER BY ActiveSeconds DESC;
END
GO

/* Consecutive segments in the same application (gap up to 60s) become one block. */
CREATE OR ALTER PROCEDURE dbo.SP_Agent_TaskReportTimeline
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT     = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7)   = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7)   = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));
    DECLARE @TaskId NVARCHAR(64) = JSON_VALUE(@JsonData,'$.taskId');
    DECLARE @UserId INT          = TRY_CAST(JSON_VALUE(@JsonData,'$.userId')  AS INT);
    DECLARE @Login NVARCHAR(256) = JSON_VALUE(@JsonData,'$.windowsLogin');

    ;WITH s AS (
        SELECT ActivityId, MachineId, ISNULL(NULLIF(ApplicationName,''),'(unknown)') AS App,
               WindowTitle, StartTime, ISNULL(EndTime,StartTime) AS EndTime, ISNULL(UsageSeconds,0) AS Sec
        FROM dbo.trntbl_AgentActivity
        WHERE ClientID=@ClientId AND StartTime>=@From AND StartTime<@To
          AND ISNULL(TaskId,'')=ISNULL(@TaskId,'')
          AND ((@UserId IS NOT NULL AND UserId=@UserId)
            OR (@UserId IS NULL AND UserId IS NULL AND ISNULL(WindowsLogin,'')=ISNULL(@Login,'')))
    ), f AS (
        SELECT *, CASE WHEN LAG(App) OVER (PARTITION BY MachineId ORDER BY StartTime, ActivityId)=App
                        AND DATEDIFF_BIG(SECOND, LAG(EndTime) OVER (PARTITION BY MachineId ORDER BY StartTime, ActivityId), StartTime) <= 60
                       THEN 0 ELSE 1 END AS IsNew
        FROM s
    ), i AS (
        SELECT *, SUM(IsNew) OVER (PARTITION BY MachineId ORDER BY StartTime, ActivityId ROWS UNBOUNDED PRECEDING) AS Grp
        FROM f
    )
    SELECT TOP (500) App AS ApplicationName, MAX(WindowTitle) AS WindowTitle,
           MIN(StartTime) AS StartAt, MAX(EndTime) AS EndAt, SUM(Sec) AS ActiveSeconds
    FROM i
    GROUP BY MachineId, Grp, App
    ORDER BY StartAt DESC;
END
GO

CREATE OR ALTER PROCEDURE dbo.SP_Agent_TaskReportScreenshots
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT     = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7)   = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7)   = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));
    DECLARE @TaskId NVARCHAR(64) = JSON_VALUE(@JsonData,'$.taskId');
    DECLARE @UserId INT          = TRY_CAST(JSON_VALUE(@JsonData,'$.userId')  AS INT);
    DECLARE @Login NVARCHAR(256) = JSON_VALUE(@JsonData,'$.windowsLogin');
    DECLARE @Page INT            = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.page') AS INT),1);
    DECLARE @Size INT            = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.pageSize') AS INT),24);
    IF @Page<1 SET @Page=1;
    IF @Size<1 OR @Size>100 SET @Size=24;

    SELECT ScreenshotId, EventTime AS TakenAt, WindowCaption,
           /* BlobUrl is an internal reference (or, before upload, a path on the employee's PC): never expose it */
           CAST(CASE WHEN BlobUrl LIKE 'private:%' THEN 1 ELSE 0 END AS BIT) AS HasImage
    FROM dbo.trntbl_AgentScreenshots
    WHERE ClientID=@ClientId AND EventTime>=@From AND EventTime<@To
      AND ISNULL(TaskId,'')=ISNULL(@TaskId,'')
      AND ((@UserId IS NOT NULL AND UserId=@UserId)
        OR (@UserId IS NULL AND UserId IS NULL AND ISNULL(WindowsLogin,'')=ISNULL(@Login,'')))
    ORDER BY EventTime DESC, ScreenshotId DESC
    OFFSET (@Page-1)*@Size ROWS FETCH NEXT @Size ROWS ONLY;
END
GO
/* Private file reference for one screenshot, tenant-scoped. Internal to the API. */
CREATE OR ALTER PROCEDURE dbo.SP_Agent_ScreenshotReference
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT BlobUrl AS Reference
    FROM dbo.trntbl_AgentScreenshots
    WHERE ClientID=TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT)
      AND ScreenshotId=TRY_CAST(JSON_VALUE(@JsonData,'$.screenshotId') AS BIGINT)
      AND BlobUrl LIKE 'private:%';
END
GO
PRINT 'agent_task_report.sql applied.';
GO

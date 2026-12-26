USE [db_Dooura];
GO
/* ============================================================================
   Employee activity screen: one person's monitored work over a period.
     • SP_Agent_EmployeeSummary      totals, productivity split, first and last activity
     • SP_Agent_EmployeeDays         the same split per local day
     • SP_Agent_EmployeeTimeline     work, idle and away blocks (meant for a single day)
     • SP_Agent_EmployeeApps         programs with category, rating and icon
     • SP_Agent_EmployeeSites        websites by domain
     • SP_Agent_EmployeeTitles       windows and documents worked in
     • SP_Agent_EmployeeScreenshots  screenshots, newest first, paged
   All take @JsonData = { clientId, fromUtc, toUtc, userId | windowsLogin, tzOffsetMinutes, top }.
   Times are UTC; range is [fromUtc, toUtc). Idle = no keyboard or mouse; away = locked,
   disconnected or screen off. Both are counted only between a day's first and last activity:
   the agent also logs the hours a PC sits unused overnight, which say nothing about the working day. Safe to re-run. Run after agent_monitoring.sql and company_dashboard.sql.
   ============================================================================ */
CREATE OR ALTER PROCEDURE dbo.SP_Agent_EmployeeSummary
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT     = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7)   = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7)   = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));
    DECLARE @UserId INT          = TRY_CAST(JSON_VALUE(@JsonData,'$.userId')  AS INT);
    DECLARE @Login NVARCHAR(256) = JSON_VALUE(@JsonData,'$.windowsLogin');
    DECLARE @Tz INT              = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.tzOffsetMinutes') AS INT), 0);
    DECLARE @Top INT             = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.top') AS INT), 12);
    -- Every Windows login that belongs to this person.
    DECLARE @Logins TABLE (WindowsLogin NVARCHAR(256) PRIMARY KEY);
    INSERT @Logins
    SELECT WindowsLogin FROM dbo.mtbl_AgentUserMap WHERE ClientID=@ClientId AND @UserId IS NOT NULL AND UserId=@UserId
    UNION
    SELECT @Login WHERE @UserId IS NULL AND ISNULL(@Login,N'')<>N'';

    SELECT
        @UserId AS UserId,
        COALESCE((SELECT UserName FROM dbo.mtbl_UsersMaster WHERE ClientID=@ClientId AND UserId=@UserId), @Login) AS [Name],
        (SELECT STRING_AGG(CAST(WindowsLogin AS NVARCHAR(MAX)), N', ') FROM @Logins) AS Logins,
        ISNULL(x.ActiveSeconds,0) AS ActiveSeconds, ISNULL(x.TaskSeconds,0) AS TaskSeconds,
        ISNULL(x.ProductiveSeconds,0) AS ProductiveSeconds, ISNULL(x.NeutralSeconds,0) AS NeutralSeconds,
        ISNULL(x.UnproductiveSeconds,0) AS UnproductiveSeconds,
        ISNULL(i.IdleSeconds,0) AS IdleSeconds, ISNULL(i.AwaySeconds,0) AS AwaySeconds,
        x.FirstAt, x.LastAt, ISNULL(x.Apps,0) AS Apps,
        (SELECT COUNT(*) FROM dbo.trntbl_AgentScreenshots s
         WHERE s.ClientID=@ClientId AND s.EventTime>=@From AND s.EventTime<@To
           AND ((@UserId IS NOT NULL AND s.UserId=@UserId) OR s.WindowsLogin IN (SELECT WindowsLogin FROM @Logins))) AS Screenshots,
        (SELECT STRING_AGG(CAST(h.Hostname AS NVARCHAR(MAX)), N', ')
         FROM (SELECT DISTINCT ISNULL(d.Hostname, a.MachineId) AS Hostname
               FROM dbo.trntbl_AgentActivity a
               LEFT JOIN dbo.mtbl_AgentDevices d ON d.ClientID=a.ClientID AND d.MachineId=a.MachineId
               WHERE a.ClientID=@ClientId AND a.StartTime>=@From AND a.StartTime<@To AND ISNULL(a.UsageSeconds,0)>0 AND ((@UserId IS NOT NULL AND a.UserId=@UserId) OR a.WindowsLogin IN (SELECT WindowsLogin FROM @Logins))) h) AS Devices
    FROM (SELECT 1 AS one) o
    OUTER APPLY (
        SELECT SUM(a.UsageSeconds) AS ActiveSeconds,
               SUM(CASE WHEN NULLIF(a.TaskId,'') IS NOT NULL THEN a.UsageSeconds ELSE 0 END) AS TaskSeconds,
               SUM(CASE WHEN a.Rating=2 THEN a.UsageSeconds ELSE 0 END) AS ProductiveSeconds,
               SUM(CASE WHEN a.Rating=1 THEN a.UsageSeconds ELSE 0 END) AS NeutralSeconds,
               SUM(CASE WHEN a.Rating=0 THEN a.UsageSeconds ELSE 0 END) AS UnproductiveSeconds,
               MIN(a.StartTime) AS FirstAt, MAX(CASE WHEN a.EndTime>a.StartTime THEN a.EndTime ELSE a.StartTime END) AS LastAt,
               COUNT(DISTINCT a.ApplicationName) AS Apps
        FROM dbo.VW_AgentActivityRated a WHERE a.ClientID=@ClientId AND a.StartTime>=@From AND a.StartTime<@To AND ISNULL(a.UsageSeconds,0)>0 AND ((@UserId IS NOT NULL AND a.UserId=@UserId) OR a.WindowsLogin IN (SELECT WindowsLogin FROM @Logins))) x
    OUTER APPLY (
        SELECT SUM(CASE WHEN i.IdleType=N'UserInactive' THEN i.IdleSeconds ELSE 0 END) AS IdleSeconds,
               SUM(CASE WHEN i.IdleType<>N'UserInactive' THEN i.IdleSeconds ELSE 0 END) AS AwaySeconds
        FROM dbo.trntbl_AgentIdle i
        JOIN (SELECT CAST(DATEADD(MINUTE,@Tz,a.StartTime) AS DATE) AS D, MIN(a.StartTime) AS FirstAt, MAX(a.StartTime) AS LastAt
              FROM dbo.trntbl_AgentActivity a WHERE a.ClientID=@ClientId AND a.StartTime>=@From AND a.StartTime<@To AND ISNULL(a.UsageSeconds,0)>0 AND ((@UserId IS NOT NULL AND a.UserId=@UserId) OR a.WindowsLogin IN (SELECT WindowsLogin FROM @Logins))
              GROUP BY CAST(DATEADD(MINUTE,@Tz,a.StartTime) AS DATE)) w
          ON i.IdleStart>=w.FirstAt AND i.IdleStart<w.LastAt
        WHERE i.ClientID=@ClientId AND i.IdleStart>=@From AND i.IdleStart<@To
          AND i.WindowsLogin IN (SELECT WindowsLogin FROM @Logins)) i;
END
GO

CREATE OR ALTER PROCEDURE dbo.SP_Agent_EmployeeDays
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT     = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7)   = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7)   = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));
    DECLARE @UserId INT          = TRY_CAST(JSON_VALUE(@JsonData,'$.userId')  AS INT);
    DECLARE @Login NVARCHAR(256) = JSON_VALUE(@JsonData,'$.windowsLogin');
    DECLARE @Tz INT              = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.tzOffsetMinutes') AS INT), 0);
    DECLARE @Top INT             = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.top') AS INT), 12);
    -- Every Windows login that belongs to this person.
    DECLARE @Logins TABLE (WindowsLogin NVARCHAR(256) PRIMARY KEY);
    INSERT @Logins
    SELECT WindowsLogin FROM dbo.mtbl_AgentUserMap WHERE ClientID=@ClientId AND @UserId IS NOT NULL AND UserId=@UserId
    UNION
    SELECT @Login WHERE @UserId IS NULL AND ISNULL(@Login,N'')<>N'';

    ;WITH act AS (
        SELECT CAST(DATEADD(MINUTE,@Tz,a.StartTime) AS DATE) AS D,
               SUM(CASE WHEN a.Rating=2 THEN a.UsageSeconds ELSE 0 END) AS ProductiveSeconds,
               SUM(CASE WHEN a.Rating=1 THEN a.UsageSeconds ELSE 0 END) AS NeutralSeconds,
               SUM(CASE WHEN a.Rating=0 THEN a.UsageSeconds ELSE 0 END) AS UnproductiveSeconds,
               MIN(a.StartTime) AS FirstAt, MAX(a.StartTime) AS LastAt
        FROM dbo.VW_AgentActivityRated a WHERE a.ClientID=@ClientId AND a.StartTime>=@From AND a.StartTime<@To AND ISNULL(a.UsageSeconds,0)>0 AND ((@UserId IS NOT NULL AND a.UserId=@UserId) OR a.WindowsLogin IN (SELECT WindowsLogin FROM @Logins))
        GROUP BY CAST(DATEADD(MINUTE,@Tz,a.StartTime) AS DATE)
    ), idle AS (
        SELECT w.D, SUM(i.IdleSeconds) AS IdleSeconds
        FROM dbo.trntbl_AgentIdle i
        JOIN act w ON i.IdleStart>=w.FirstAt AND i.IdleStart<w.LastAt
        WHERE i.ClientID=@ClientId AND i.IdleStart>=@From AND i.IdleStart<@To AND i.IdleType=N'UserInactive'
          AND i.WindowsLogin IN (SELECT WindowsLogin FROM @Logins)
        GROUP BY w.D
    )
    SELECT CAST(COALESCE(act.D, idle.D) AS DATETIME2(0)) AS [Day],
           ISNULL(act.ProductiveSeconds,0) AS ProductiveSeconds, ISNULL(act.NeutralSeconds,0) AS NeutralSeconds,
           ISNULL(act.UnproductiveSeconds,0) AS UnproductiveSeconds, ISNULL(idle.IdleSeconds,0) AS IdleSeconds
    FROM act LEFT JOIN idle ON idle.D=act.D
    ORDER BY 1;
END
GO

CREATE OR ALTER PROCEDURE dbo.SP_Agent_EmployeeTimeline
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT     = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7)   = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7)   = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));
    DECLARE @UserId INT          = TRY_CAST(JSON_VALUE(@JsonData,'$.userId')  AS INT);
    DECLARE @Login NVARCHAR(256) = JSON_VALUE(@JsonData,'$.windowsLogin');
    DECLARE @Tz INT              = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.tzOffsetMinutes') AS INT), 0);
    DECLARE @Top INT             = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.top') AS INT), 12);
    -- Every Windows login that belongs to this person.
    DECLARE @Logins TABLE (WindowsLogin NVARCHAR(256) PRIMARY KEY);
    INSERT @Logins
    SELECT WindowsLogin FROM dbo.mtbl_AgentUserMap WHERE ClientID=@ClientId AND @UserId IS NOT NULL AND UserId=@UserId
    UNION
    SELECT @Login WHERE @UserId IS NULL AND ISNULL(@Login,N'')<>N'';

    DECLARE @First DATETIME2(7), @Last DATETIME2(7);
    SELECT @First=MIN(a.StartTime), @Last=MAX(a.StartTime) FROM dbo.trntbl_AgentActivity a WHERE a.ClientID=@ClientId AND a.StartTime>=@From AND a.StartTime<@To AND ISNULL(a.UsageSeconds,0)>0 AND ((@UserId IS NOT NULL AND a.UserId=@UserId) OR a.WindowsLogin IN (SELECT WindowsLogin FROM @Logins));

    -- Same block rule as the team day: activity on one task with gaps up to 5 minutes is one block.
    ;WITH s AS (
        SELECT a.ActivityId, ISNULL(a.TaskId,'') AS TaskKey, a.TaskName, a.StartTime,
               CASE WHEN a.EndTime>a.StartTime THEN a.EndTime ELSE a.StartTime END AS EndTime, a.UsageSeconds AS Sec
        FROM dbo.trntbl_AgentActivity a WHERE a.ClientID=@ClientId AND a.StartTime>=@From AND a.StartTime<@To AND ISNULL(a.UsageSeconds,0)>0 AND ((@UserId IS NOT NULL AND a.UserId=@UserId) OR a.WindowsLogin IN (SELECT WindowsLogin FROM @Logins))
    ), l AS (
        SELECT *, LAG(TaskKey) OVER (ORDER BY StartTime, ActivityId) AS PrevTask,
               MAX(EndTime) OVER (ORDER BY StartTime, ActivityId ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS PrevEnd
        FROM s
    ), g AS (
        SELECT *, SUM(CASE WHEN PrevTask=TaskKey AND DATEDIFF_BIG(SECOND, PrevEnd, StartTime)<=300 THEN 0 ELSE 1 END)
                  OVER (ORDER BY StartTime, ActivityId ROWS UNBOUNDED PRECEDING) AS Grp
        FROM l
    )
    SELECT CASE WHEN TaskKey='' THEN 'notask' ELSE 'task' END AS Kind, MIN(StartTime) AS StartAt, MAX(EndTime) AS EndAt,
           COALESCE((SELECT TOP 1 tm.Title FROM dbo.trntbl_TaskManagement tm WHERE tm.ClientID=@ClientId AND tm.TaskID=TRY_CAST(g.TaskKey AS INT)), MAX(TaskName)) AS Label,
           SUM(Sec) AS Seconds
    FROM g GROUP BY TaskKey, Grp
    UNION ALL
    SELECT CASE WHEN i.IdleType=N'UserInactive' THEN 'idle' ELSE 'away' END, i.IdleStart,
           ISNULL(i.IdleEnd, DATEADD(SECOND, CAST(i.IdleSeconds AS INT), i.IdleStart)), i.IdleType, i.IdleSeconds
    FROM dbo.trntbl_AgentIdle i
    WHERE i.ClientID=@ClientId AND i.IdleStart>=@First AND i.IdleStart<@Last AND i.IdleSeconds>=60
      AND i.WindowsLogin IN (SELECT WindowsLogin FROM @Logins)
    ORDER BY StartAt;
END
GO

CREATE OR ALTER PROCEDURE dbo.SP_Agent_EmployeeApps
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT     = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7)   = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7)   = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));
    DECLARE @UserId INT          = TRY_CAST(JSON_VALUE(@JsonData,'$.userId')  AS INT);
    DECLARE @Login NVARCHAR(256) = JSON_VALUE(@JsonData,'$.windowsLogin');
    DECLARE @Tz INT              = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.tzOffsetMinutes') AS INT), 0);
    DECLARE @Top INT             = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.top') AS INT), 12);
    -- Every Windows login that belongs to this person.
    DECLARE @Logins TABLE (WindowsLogin NVARCHAR(256) PRIMARY KEY);
    INSERT @Logins
    SELECT WindowsLogin FROM dbo.mtbl_AgentUserMap WHERE ClientID=@ClientId AND @UserId IS NOT NULL AND UserId=@UserId
    UNION
    SELECT @Login WHERE @UserId IS NULL AND ISNULL(@Login,N'')<>N'';

    ;WITH x AS (
        SELECT TOP (@Top)
               COALESCE(NULLIF(LTRIM(RTRIM(a.ApplicationName)),''), NULLIF(LTRIM(RTRIM(a.ExecutableName)),''), N'Unknown') AS ApplicationName,
               MAX(LOWER(LTRIM(RTRIM(a.ExecutableName)))) AS ExeKey,
               SUM(a.UsageSeconds) AS ActiveSeconds, MAX(a.CategoryName) AS CategoryName,
               MAX(a.Rating) AS Rating, MAX(a.CategoryColor) AS CategoryColor
        FROM dbo.VW_AgentActivityRated a WHERE a.ClientID=@ClientId AND a.StartTime>=@From AND a.StartTime<@To AND ISNULL(a.UsageSeconds,0)>0 AND ((@UserId IS NOT NULL AND a.UserId=@UserId) OR a.WindowsLogin IN (SELECT WindowsLogin FROM @Logins))
        GROUP BY COALESCE(NULLIF(LTRIM(RTRIM(a.ApplicationName)),''), NULLIF(LTRIM(RTRIM(a.ExecutableName)),''), N'Unknown')
        ORDER BY SUM(a.UsageSeconds) DESC
    )
    SELECT x.ApplicationName, x.ActiveSeconds, x.CategoryName, CAST(x.Rating AS INT) AS Rating, x.CategoryColor, i.IconBase64
    FROM x LEFT JOIN dbo.mtbl_AgentAppIcons i ON i.ClientID=@ClientId AND i.ExeKey=x.ExeKey
    ORDER BY x.ActiveSeconds DESC;
END
GO

CREATE OR ALTER PROCEDURE dbo.SP_Agent_EmployeeSites
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT     = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7)   = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7)   = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));
    DECLARE @UserId INT          = TRY_CAST(JSON_VALUE(@JsonData,'$.userId')  AS INT);
    DECLARE @Login NVARCHAR(256) = JSON_VALUE(@JsonData,'$.windowsLogin');
    DECLARE @Tz INT              = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.tzOffsetMinutes') AS INT), 0);
    DECLARE @Top INT             = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.top') AS INT), 12);
    -- Every Windows login that belongs to this person.
    DECLARE @Logins TABLE (WindowsLogin NVARCHAR(256) PRIMARY KEY);
    INSERT @Logins
    SELECT WindowsLogin FROM dbo.mtbl_AgentUserMap WHERE ClientID=@ClientId AND @UserId IS NOT NULL AND UserId=@UserId
    UNION
    SELECT @Login WHERE @UserId IS NULL AND ISNULL(@Login,N'')<>N'';

    ;WITH w AS (
        SELECT TOP (@Top) ISNULL(NULLIF(h.Domain,N''), N'(unknown)') AS Domain, SUM(h.VisitCount) AS Visits,
               COUNT(DISTINCT h.Url) AS Pages, MAX(h.VisitedAt) AS LastVisitAt
        FROM dbo.trntbl_AgentWebHistory h
        WHERE h.ClientID=@ClientId AND h.VisitedAt>=@From AND h.VisitedAt<@To
          AND h.WindowsLogin IN (SELECT WindowsLogin FROM @Logins)
        GROUP BY ISNULL(NULLIF(h.Domain,N''), N'(unknown)')
        ORDER BY SUM(h.VisitCount) DESC
    )
    SELECT w.Domain, w.Visits, w.Pages, w.LastVisitAt,
           ISNULL(c.Name, N'Uncategorized') AS CategoryName, CAST(ISNULL(c.Rating,1) AS INT) AS Rating, ISNULL(c.Color,'#9ca3af') AS CategoryColor
    FROM w
    -- A rule for example.com also covers www.example.com; the longest matching rule wins.
    OUTER APPLY (SELECT TOP 1 r.CategoryId FROM dbo.mtbl_AgentAppRules r
                 WHERE r.ClientID=@ClientId AND r.MatchType=1 AND (w.Domain=r.Pattern OR w.Domain LIKE N'%.' + r.Pattern)
                 ORDER BY LEN(r.Pattern) DESC) m
    LEFT JOIN dbo.mtbl_AgentAppCategories c ON c.CategoryId=m.CategoryId
    ORDER BY w.Visits DESC;
END
GO

CREATE OR ALTER PROCEDURE dbo.SP_Agent_EmployeeTitles
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT     = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7)   = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7)   = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));
    DECLARE @UserId INT          = TRY_CAST(JSON_VALUE(@JsonData,'$.userId')  AS INT);
    DECLARE @Login NVARCHAR(256) = JSON_VALUE(@JsonData,'$.windowsLogin');
    DECLARE @Tz INT              = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.tzOffsetMinutes') AS INT), 0);
    DECLARE @Top INT             = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.top') AS INT), 12);
    -- Every Windows login that belongs to this person.
    DECLARE @Logins TABLE (WindowsLogin NVARCHAR(256) PRIMARY KEY);
    INSERT @Logins
    SELECT WindowsLogin FROM dbo.mtbl_AgentUserMap WHERE ClientID=@ClientId AND @UserId IS NOT NULL AND UserId=@UserId
    UNION
    SELECT @Login WHERE @UserId IS NULL AND ISNULL(@Login,N'')<>N'';

    SELECT TOP (@Top)
           COALESCE(NULLIF(LTRIM(RTRIM(a.ApplicationName)),''), N'Unknown') AS ApplicationName,
           LTRIM(RTRIM(a.WindowTitle)) AS WindowTitle, SUM(a.UsageSeconds) AS ActiveSeconds
    FROM dbo.trntbl_AgentActivity a
    WHERE a.ClientID=@ClientId AND a.StartTime>=@From AND a.StartTime<@To AND ISNULL(a.UsageSeconds,0)>0 AND ((@UserId IS NOT NULL AND a.UserId=@UserId) OR a.WindowsLogin IN (SELECT WindowsLogin FROM @Logins)) AND NULLIF(LTRIM(RTRIM(a.WindowTitle)),'') IS NOT NULL
    GROUP BY COALESCE(NULLIF(LTRIM(RTRIM(a.ApplicationName)),''), N'Unknown'), LTRIM(RTRIM(a.WindowTitle))
    ORDER BY SUM(a.UsageSeconds) DESC;
END
GO

CREATE OR ALTER PROCEDURE dbo.SP_Agent_EmployeeScreenshots
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT     = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7)   = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7)   = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));
    DECLARE @UserId INT          = TRY_CAST(JSON_VALUE(@JsonData,'$.userId')  AS INT);
    DECLARE @Login NVARCHAR(256) = JSON_VALUE(@JsonData,'$.windowsLogin');
    DECLARE @Tz INT              = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.tzOffsetMinutes') AS INT), 0);
    DECLARE @Top INT             = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.top') AS INT), 12);
    -- Every Windows login that belongs to this person.
    DECLARE @Logins TABLE (WindowsLogin NVARCHAR(256) PRIMARY KEY);
    INSERT @Logins
    SELECT WindowsLogin FROM dbo.mtbl_AgentUserMap WHERE ClientID=@ClientId AND @UserId IS NOT NULL AND UserId=@UserId
    UNION
    SELECT @Login WHERE @UserId IS NULL AND ISNULL(@Login,N'')<>N'';

    DECLARE @Page INT = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.page') AS INT),1);
    DECLARE @Size INT = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.pageSize') AS INT),12);
    IF @Page<1 SET @Page=1;
    IF @Size<1 OR @Size>100 SET @Size=12;

    SELECT s.ScreenshotId, s.EventTime AS TakenAt, s.WindowCaption,
           /* BlobUrl is an internal reference: never expose it */
           CAST(CASE WHEN s.BlobUrl LIKE 'private:%' THEN 1 ELSE 0 END AS BIT) AS HasImage
    FROM dbo.trntbl_AgentScreenshots s
    WHERE s.ClientID=@ClientId AND s.EventTime>=@From AND s.EventTime<@To
      AND ((@UserId IS NOT NULL AND s.UserId=@UserId) OR s.WindowsLogin IN (SELECT WindowsLogin FROM @Logins))
    ORDER BY s.EventTime DESC, s.ScreenshotId DESC
    OFFSET (@Page-1)*@Size ROWS FETCH NEXT @Size ROWS ONLY;
END
GO

PRINT 'agent_employee.sql applied.';
GO

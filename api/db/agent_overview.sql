USE [db_Dooura];
GO
/* ============================================================================
   Monitoring overview: the whole company's monitored work over a period.
     • SP_Agent_OverviewSummary   totals, productivity split, people, devices
     • SP_Agent_OverviewDays      the split per local day
     • SP_Agent_OverviewPeople    one line per person; active employees with no activity included
     • SP_Agent_OverviewApps      programs with category, rating and icon
     • SP_Agent_OverviewSites     websites by domain
   All take @JsonData = { clientId, fromUtc, toUtc, tzOffsetMinutes, top }.
   Times are UTC; range is [fromUtc, toUtc). Idle is counted only between a person's first and
   last activity of a day (see agent_employee.sql). Safe to re-run. Run after agent_employee.sql.
   ============================================================================ */
CREATE OR ALTER PROCEDURE dbo.SP_Agent_OverviewSummary
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT   = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));
    DECLARE @Tz INT            = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.tzOffsetMinutes') AS INT), 0);
    DECLARE @Top INT           = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.top') AS INT), 10);

    SELECT ISNULL(x.ActiveSeconds,0) AS ActiveSeconds, ISNULL(x.TaskSeconds,0) AS TaskSeconds,
           ISNULL(x.ProductiveSeconds,0) AS ProductiveSeconds, ISNULL(x.NeutralSeconds,0) AS NeutralSeconds,
           ISNULL(x.UnproductiveSeconds,0) AS UnproductiveSeconds, ISNULL(x.UncategorizedSeconds,0) AS UncategorizedSeconds,
           ISNULL((SELECT SUM(IdleSeconds) FROM (SELECT i.WindowsLogin, w.D, SUM(i.IdleSeconds) AS IdleSeconds
        FROM dbo.trntbl_AgentIdle i
        JOIN (SELECT a.WindowsLogin, CAST(DATEADD(MINUTE,@Tz,a.StartTime) AS DATE) AS D, MIN(a.StartTime) AS FirstAt, MAX(a.StartTime) AS LastAt
              FROM dbo.trntbl_AgentActivity a WHERE a.ClientID=@ClientId AND a.StartTime>=@From AND a.StartTime<@To AND ISNULL(a.UsageSeconds,0)>0
              GROUP BY a.WindowsLogin, CAST(DATEADD(MINUTE,@Tz,a.StartTime) AS DATE)) w
          ON w.WindowsLogin=i.WindowsLogin AND i.IdleStart>=w.FirstAt AND i.IdleStart<w.LastAt
        WHERE i.ClientID=@ClientId AND i.IdleStart>=@From AND i.IdleStart<@To AND i.IdleType=N'UserInactive'
        GROUP BY i.WindowsLogin, w.D) q),0) AS IdleSeconds,
           ISNULL(x.People,0) AS People,
           (SELECT COUNT(*) FROM dbo.mtbl_UsersMaster u WHERE u.ClientID=@ClientId AND u.IsActive=1) AS Employees,
           -- Someone is online when their PC reported activity in the last 10 minutes.
           (SELECT COUNT(DISTINCT COALESCE(CAST(a.UserId AS NVARCHAR(20)), N'l:' + ISNULL(a.WindowsLogin,N'')))
            FROM dbo.trntbl_AgentActivity a
            WHERE a.ClientID=@ClientId AND a.StartTime>=DATEADD(MINUTE,-10,SYSUTCDATETIME())) AS OnlineNow,
           (SELECT COUNT(*) FROM dbo.trntbl_AgentScreenshots s WHERE s.ClientID=@ClientId AND s.EventTime>=@From AND s.EventTime<@To) AS Screenshots,
           (SELECT COUNT(*) FROM dbo.mtbl_AgentDevices d WHERE d.ClientID=@ClientId) AS Devices,
           (SELECT COUNT(*) FROM dbo.mtbl_AgentDevices d WHERE d.ClientID=@ClientId AND d.LastSeen>=DATEADD(HOUR,-24,SYSUTCDATETIME())) AS DevicesReporting,
           (SELECT COUNT(*) FROM dbo.mtbl_AgentUserMap m WHERE m.ClientID=@ClientId AND m.UserId IS NULL) AS UnlinkedLogins
    FROM (SELECT 1 AS one) o
    OUTER APPLY (
        SELECT SUM(a.UsageSeconds) AS ActiveSeconds,
               SUM(CASE WHEN NULLIF(a.TaskId,'') IS NOT NULL THEN a.UsageSeconds ELSE 0 END) AS TaskSeconds,
               SUM(CASE WHEN a.Rating=2 THEN a.UsageSeconds ELSE 0 END) AS ProductiveSeconds,
               SUM(CASE WHEN a.Rating=1 THEN a.UsageSeconds ELSE 0 END) AS NeutralSeconds,
               SUM(CASE WHEN a.Rating=0 THEN a.UsageSeconds ELSE 0 END) AS UnproductiveSeconds,
               SUM(CASE WHEN a.CategoryId IS NULL THEN a.UsageSeconds ELSE 0 END) AS UncategorizedSeconds,
               COUNT(DISTINCT COALESCE(CAST(a.UserId AS NVARCHAR(20)), N'l:' + ISNULL(a.WindowsLogin,N''))) AS People
        FROM dbo.VW_AgentActivityRated a WHERE a.ClientID=@ClientId AND a.StartTime>=@From AND a.StartTime<@To AND ISNULL(a.UsageSeconds,0)>0) x;
END
GO

CREATE OR ALTER PROCEDURE dbo.SP_Agent_OverviewDays
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT   = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));
    DECLARE @Tz INT            = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.tzOffsetMinutes') AS INT), 0);
    DECLARE @Top INT           = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.top') AS INT), 10);

    SELECT CAST(CAST(DATEADD(MINUTE,@Tz,a.StartTime) AS DATE) AS DATETIME2(0)) AS [Day],
           SUM(CASE WHEN a.Rating=2 THEN a.UsageSeconds ELSE 0 END) AS ProductiveSeconds,
           SUM(CASE WHEN a.Rating=1 THEN a.UsageSeconds ELSE 0 END) AS NeutralSeconds,
           SUM(CASE WHEN a.Rating=0 THEN a.UsageSeconds ELSE 0 END) AS UnproductiveSeconds,
           CAST(0 AS FLOAT) AS IdleSeconds
    FROM dbo.VW_AgentActivityRated a WHERE a.ClientID=@ClientId AND a.StartTime>=@From AND a.StartTime<@To AND ISNULL(a.UsageSeconds,0)>0
    GROUP BY CAST(DATEADD(MINUTE,@Tz,a.StartTime) AS DATE)
    ORDER BY 1;
END
GO

CREATE OR ALTER PROCEDURE dbo.SP_Agent_OverviewPeople
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT   = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));
    DECLARE @Tz INT            = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.tzOffsetMinutes') AS INT), 0);
    DECLARE @Top INT           = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.top') AS INT), 10);

    -- A login linked to an employee after its rows arrived still counts for that employee.
    ;WITH act AS (
        SELECT COALESCE(a.UserId, m.UserId) AS UserId,
               CASE WHEN COALESCE(a.UserId, m.UserId) IS NULL THEN ISNULL(a.WindowsLogin,N'') ELSE N'' END AS LoginKey,
               SUM(a.UsageSeconds) AS ActiveSeconds,
               SUM(CASE WHEN NULLIF(a.TaskId,'') IS NOT NULL THEN a.UsageSeconds ELSE 0 END) AS TaskSeconds,
               SUM(CASE WHEN a.Rating=2 THEN a.UsageSeconds ELSE 0 END) AS ProductiveSeconds,
               SUM(CASE WHEN a.Rating=0 THEN a.UsageSeconds ELSE 0 END) AS UnproductiveSeconds,
               MAX(CASE WHEN a.EndTime>a.StartTime THEN a.EndTime ELSE a.StartTime END) AS LastAt
        FROM dbo.VW_AgentActivityRated a
        LEFT JOIN dbo.mtbl_AgentUserMap m ON m.ClientID=a.ClientID AND m.WindowsLogin=a.WindowsLogin
        WHERE a.ClientID=@ClientId AND a.StartTime>=@From AND a.StartTime<@To AND ISNULL(a.UsageSeconds,0)>0
        GROUP BY COALESCE(a.UserId, m.UserId), CASE WHEN COALESCE(a.UserId, m.UserId) IS NULL THEN ISNULL(a.WindowsLogin,N'') ELSE N'' END
    ), idle AS (
        SELECT m.UserId, CASE WHEN m.UserId IS NULL THEN q.WindowsLogin ELSE N'' END AS LoginKey, SUM(q.IdleSeconds) AS IdleSeconds
        FROM (SELECT i.WindowsLogin, w.D, SUM(i.IdleSeconds) AS IdleSeconds
        FROM dbo.trntbl_AgentIdle i
        JOIN (SELECT a.WindowsLogin, CAST(DATEADD(MINUTE,@Tz,a.StartTime) AS DATE) AS D, MIN(a.StartTime) AS FirstAt, MAX(a.StartTime) AS LastAt
              FROM dbo.trntbl_AgentActivity a WHERE a.ClientID=@ClientId AND a.StartTime>=@From AND a.StartTime<@To AND ISNULL(a.UsageSeconds,0)>0
              GROUP BY a.WindowsLogin, CAST(DATEADD(MINUTE,@Tz,a.StartTime) AS DATE)) w
          ON w.WindowsLogin=i.WindowsLogin AND i.IdleStart>=w.FirstAt AND i.IdleStart<w.LastAt
        WHERE i.ClientID=@ClientId AND i.IdleStart>=@From AND i.IdleStart<@To AND i.IdleType=N'UserInactive'
        GROUP BY i.WindowsLogin, w.D) q
        LEFT JOIN dbo.mtbl_AgentUserMap m ON m.ClientID=@ClientId AND m.WindowsLogin=q.WindowsLogin
        GROUP BY m.UserId, CASE WHEN m.UserId IS NULL THEN q.WindowsLogin ELSE N'' END
    ), shots AS (
        SELECT COALESCE(s.UserId, m.UserId) AS UserId,
               CASE WHEN COALESCE(s.UserId, m.UserId) IS NULL THEN ISNULL(s.WindowsLogin,N'') ELSE N'' END AS LoginKey, COUNT(*) AS Screenshots
        FROM dbo.trntbl_AgentScreenshots s
        LEFT JOIN dbo.mtbl_AgentUserMap m ON m.ClientID=s.ClientID AND m.WindowsLogin=s.WindowsLogin
        WHERE s.ClientID=@ClientId AND s.EventTime>=@From AND s.EventTime<@To
        GROUP BY COALESCE(s.UserId, m.UserId), CASE WHEN COALESCE(s.UserId, m.UserId) IS NULL THEN ISNULL(s.WindowsLogin,N'') ELSE N'' END
    )
    SELECT COALESCE(act.UserId, u.UserId) AS UserId, u.UserName, NULLIF(act.LoginKey,N'') AS WindowsLogin,
           ISNULL(act.ActiveSeconds,0) AS ActiveSeconds, ISNULL(act.TaskSeconds,0) AS TaskSeconds,
           ISNULL(act.ProductiveSeconds,0) AS ProductiveSeconds, ISNULL(act.UnproductiveSeconds,0) AS UnproductiveSeconds,
           ISNULL(idle.IdleSeconds,0) AS IdleSeconds, ISNULL(shots.Screenshots,0) AS Screenshots, act.LastAt
    FROM act
    FULL OUTER JOIN (SELECT UserId, UserName FROM dbo.mtbl_UsersMaster WHERE ClientID=@ClientId AND IsActive=1) u ON u.UserId=act.UserId
    LEFT JOIN idle ON ISNULL(idle.UserId,-1)=ISNULL(COALESCE(act.UserId, u.UserId),-1) AND idle.LoginKey=ISNULL(act.LoginKey,N'')
    LEFT JOIN shots ON ISNULL(shots.UserId,-1)=ISNULL(COALESCE(act.UserId, u.UserId),-1) AND shots.LoginKey=ISNULL(act.LoginKey,N'')
    ORDER BY ISNULL(act.ActiveSeconds,0) DESC, u.UserName;
END
GO

CREATE OR ALTER PROCEDURE dbo.SP_Agent_OverviewApps
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT   = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));
    DECLARE @Tz INT            = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.tzOffsetMinutes') AS INT), 0);
    DECLARE @Top INT           = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.top') AS INT), 10);

    ;WITH x AS (
        SELECT TOP (@Top)
               COALESCE(NULLIF(LTRIM(RTRIM(a.ApplicationName)),''), NULLIF(LTRIM(RTRIM(a.ExecutableName)),''), N'Unknown') AS ApplicationName,
               MAX(LOWER(LTRIM(RTRIM(a.ExecutableName)))) AS ExeKey,
               SUM(a.UsageSeconds) AS ActiveSeconds, MAX(a.CategoryName) AS CategoryName,
               MAX(a.Rating) AS Rating, MAX(a.CategoryColor) AS CategoryColor
        FROM dbo.VW_AgentActivityRated a WHERE a.ClientID=@ClientId AND a.StartTime>=@From AND a.StartTime<@To AND ISNULL(a.UsageSeconds,0)>0
        GROUP BY COALESCE(NULLIF(LTRIM(RTRIM(a.ApplicationName)),''), NULLIF(LTRIM(RTRIM(a.ExecutableName)),''), N'Unknown')
        ORDER BY SUM(a.UsageSeconds) DESC
    )
    SELECT x.ApplicationName, x.ActiveSeconds, x.CategoryName, CAST(x.Rating AS INT) AS Rating, x.CategoryColor, i.IconBase64
    FROM x LEFT JOIN dbo.mtbl_AgentAppIcons i ON i.ClientID=@ClientId AND i.ExeKey=x.ExeKey
    ORDER BY x.ActiveSeconds DESC;
END
GO

CREATE OR ALTER PROCEDURE dbo.SP_Agent_OverviewSites
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT   = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));
    DECLARE @Tz INT            = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.tzOffsetMinutes') AS INT), 0);
    DECLARE @Top INT           = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.top') AS INT), 10);

    ;WITH w AS (
        SELECT TOP (@Top) ISNULL(NULLIF(h.Domain,N''), N'(unknown)') AS Domain, SUM(h.VisitCount) AS Visits,
               COUNT(DISTINCT h.Url) AS Pages, MAX(h.VisitedAt) AS LastVisitAt
        FROM dbo.trntbl_AgentWebHistory h
        WHERE h.ClientID=@ClientId AND h.VisitedAt>=@From AND h.VisitedAt<@To
        GROUP BY ISNULL(NULLIF(h.Domain,N''), N'(unknown)')
        ORDER BY SUM(h.VisitCount) DESC
    )
    SELECT w.Domain, w.Visits, w.Pages, w.LastVisitAt,
           ISNULL(c.Name, N'Uncategorized') AS CategoryName, CAST(ISNULL(c.Rating,1) AS INT) AS Rating, ISNULL(c.Color,'#9ca3af') AS CategoryColor
    FROM w
    OUTER APPLY (SELECT TOP 1 r.CategoryId FROM dbo.mtbl_AgentAppRules r
                 WHERE r.ClientID=@ClientId AND r.MatchType=1 AND (w.Domain=r.Pattern OR w.Domain LIKE N'%.' + r.Pattern)
                 ORDER BY LEN(r.Pattern) DESC) m
    LEFT JOIN dbo.mtbl_AgentAppCategories c ON c.CategoryId=m.CategoryId
    ORDER BY w.Visits DESC;
END
GO

PRINT 'agent_overview.sql applied.';
GO

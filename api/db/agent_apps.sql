USE [db_Dooura];
GO
/* ============================================================================
   Applications and websites screen: everything the company used in a period.
     • SP_Agent_AppsList     every program: time, people, category, rating, icon
     • SP_Agent_AppDetail    one program: who used it, and in which windows
     • SP_Agent_SitesList    every website domain: visits, pages, people, category
     • SP_Agent_SiteDetail   one domain: who visited it, and which pages (titles only)
   All take @JsonData = { clientId, fromUtc, toUtc } plus applicationName or domain for the details.
   The detail procedures return rows of two kinds in one result: Kind 'person' and Kind 'item'.
   Times are UTC; range is [fromUtc, toUtc). Safe to re-run. Run after agent_overview.sql.
   ============================================================================ */
CREATE OR ALTER PROCEDURE dbo.SP_Agent_AppsList
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT   = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));

    ;WITH x AS (
        SELECT TOP (500) COALESCE(NULLIF(LTRIM(RTRIM(a.ApplicationName)),''), NULLIF(LTRIM(RTRIM(a.ExecutableName)),''), N'Unknown') AS ApplicationName,
               MAX(LOWER(LTRIM(RTRIM(a.ExecutableName)))) AS ExeKey,
               SUM(a.UsageSeconds) AS ActiveSeconds,
               COUNT(DISTINCT COALESCE(CAST(COALESCE(a.UserId, m.UserId) AS NVARCHAR(20)), N'l:' + ISNULL(a.WindowsLogin,N''))) AS People,
               MAX(a.CategoryName) AS CategoryName, MAX(a.Rating) AS Rating, MAX(a.CategoryColor) AS CategoryColor,
               MAX(CASE WHEN a.CategoryId IS NULL THEN 0 ELSE 1 END) AS HasRule,
               MAX(a.StartTime) AS LastUsedAt
        FROM dbo.VW_AgentActivityRated a
        LEFT JOIN dbo.mtbl_AgentUserMap m ON m.ClientID=a.ClientID AND m.WindowsLogin=a.WindowsLogin
        WHERE a.ClientID=@ClientId AND a.StartTime>=@From AND a.StartTime<@To AND ISNULL(a.UsageSeconds,0)>0
        GROUP BY COALESCE(NULLIF(LTRIM(RTRIM(a.ApplicationName)),''), NULLIF(LTRIM(RTRIM(a.ExecutableName)),''), N'Unknown')
        ORDER BY SUM(a.UsageSeconds) DESC
    )
    SELECT x.ApplicationName, x.ExeKey AS ExecutableName, x.ActiveSeconds, x.People, x.CategoryName, CAST(x.Rating AS INT) AS Rating,
           x.CategoryColor, CAST(x.HasRule AS BIT) AS HasRule, x.LastUsedAt, i.IconBase64
    FROM x LEFT JOIN dbo.mtbl_AgentAppIcons i ON i.ClientID=@ClientId AND i.ExeKey=x.ExeKey
    ORDER BY x.ActiveSeconds DESC;
END
GO

CREATE OR ALTER PROCEDURE dbo.SP_Agent_AppDetail
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT   = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));

    DECLARE @App NVARCHAR(400) = JSON_VALUE(@JsonData,'$.applicationName');

    SELECT 'person' AS Kind, CAST(p.UserId AS INT) AS UserId, COALESCE(u.UserName, p.LoginKey) AS [Name],
           NULLIF(p.LoginKey,N'') AS WindowsLogin, p.ActiveSeconds AS Amount, p.LastAt
    FROM (SELECT COALESCE(a.UserId, m.UserId) AS UserId,
                 CASE WHEN COALESCE(a.UserId, m.UserId) IS NULL THEN ISNULL(a.WindowsLogin,N'') ELSE N'' END AS LoginKey,
                 SUM(a.UsageSeconds) AS ActiveSeconds, MAX(a.StartTime) AS LastAt
          FROM dbo.trntbl_AgentActivity a
          LEFT JOIN dbo.mtbl_AgentUserMap m ON m.ClientID=a.ClientID AND m.WindowsLogin=a.WindowsLogin
          WHERE a.ClientID=@ClientId AND a.StartTime>=@From AND a.StartTime<@To AND ISNULL(a.UsageSeconds,0)>0 AND COALESCE(NULLIF(LTRIM(RTRIM(a.ApplicationName)),''), NULLIF(LTRIM(RTRIM(a.ExecutableName)),''), N'Unknown')=@App
          GROUP BY COALESCE(a.UserId, m.UserId), CASE WHEN COALESCE(a.UserId, m.UserId) IS NULL THEN ISNULL(a.WindowsLogin,N'') ELSE N'' END) p
    LEFT JOIN dbo.mtbl_UsersMaster u ON u.ClientID=@ClientId AND u.UserId=p.UserId
    UNION ALL
    SELECT 'item', NULL, t.WindowTitle, NULL, t.ActiveSeconds, t.LastAt
    FROM (SELECT TOP (15) LTRIM(RTRIM(a.WindowTitle)) AS WindowTitle, SUM(a.UsageSeconds) AS ActiveSeconds, MAX(a.StartTime) AS LastAt
          FROM dbo.trntbl_AgentActivity a
          WHERE a.ClientID=@ClientId AND a.StartTime>=@From AND a.StartTime<@To AND ISNULL(a.UsageSeconds,0)>0 AND COALESCE(NULLIF(LTRIM(RTRIM(a.ApplicationName)),''), NULLIF(LTRIM(RTRIM(a.ExecutableName)),''), N'Unknown')=@App AND NULLIF(LTRIM(RTRIM(a.WindowTitle)),'') IS NOT NULL
          GROUP BY LTRIM(RTRIM(a.WindowTitle))
          ORDER BY SUM(a.UsageSeconds) DESC) t
    ORDER BY Kind DESC, Amount DESC;
END
GO

CREATE OR ALTER PROCEDURE dbo.SP_Agent_SitesList
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT   = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));

    ;WITH w AS (
        SELECT TOP (500) ISNULL(NULLIF(h.Domain,N''), N'(unknown)') AS Domain, SUM(h.VisitCount) AS Visits,
               COUNT(DISTINCT h.Url) AS Pages,
               COUNT(DISTINCT COALESCE(CAST(m.UserId AS NVARCHAR(20)), N'l:' + ISNULL(h.WindowsLogin,N''))) AS People,
               MAX(h.VisitedAt) AS LastVisitAt
        FROM dbo.trntbl_AgentWebHistory h
        LEFT JOIN dbo.mtbl_AgentUserMap m ON m.ClientID=h.ClientID AND m.WindowsLogin=h.WindowsLogin
        WHERE h.ClientID=@ClientId AND h.VisitedAt>=@From AND h.VisitedAt<@To
        GROUP BY ISNULL(NULLIF(h.Domain,N''), N'(unknown)')
        ORDER BY SUM(h.VisitCount) DESC
    )
    SELECT w.Domain, w.Visits, w.Pages, w.People, w.LastVisitAt,
           ISNULL(c.Name, N'Uncategorized') AS CategoryName, CAST(ISNULL(c.Rating,1) AS INT) AS Rating, ISNULL(c.Color,'#9ca3af') AS CategoryColor,
           CAST(CASE WHEN c.CategoryId IS NULL THEN 0 ELSE 1 END AS BIT) AS HasRule
    FROM w
    OUTER APPLY (SELECT TOP 1 r.CategoryId FROM dbo.mtbl_AgentAppRules r
                 WHERE r.ClientID=@ClientId AND r.MatchType=1 AND (w.Domain=r.Pattern OR w.Domain LIKE N'%.' + r.Pattern)
                 ORDER BY LEN(r.Pattern) DESC) rm
    LEFT JOIN dbo.mtbl_AgentAppCategories c ON c.CategoryId=rm.CategoryId
    ORDER BY w.Visits DESC;
END
GO

CREATE OR ALTER PROCEDURE dbo.SP_Agent_SiteDetail
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT   = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));

    DECLARE @Domain NVARCHAR(255) = LOWER(JSON_VALUE(@JsonData,'$.domain'));

    SELECT 'person' AS Kind, CAST(p.UserId AS INT) AS UserId, COALESCE(u.UserName, p.LoginKey) AS [Name],
           NULLIF(p.LoginKey,N'') AS WindowsLogin, CAST(p.Visits AS FLOAT) AS Amount, p.LastAt
    FROM (SELECT m.UserId, CASE WHEN m.UserId IS NULL THEN ISNULL(h.WindowsLogin,N'') ELSE N'' END AS LoginKey,
                 SUM(h.VisitCount) AS Visits, MAX(h.VisitedAt) AS LastAt
          FROM dbo.trntbl_AgentWebHistory h
          LEFT JOIN dbo.mtbl_AgentUserMap m ON m.ClientID=h.ClientID AND m.WindowsLogin=h.WindowsLogin
          WHERE h.ClientID=@ClientId AND h.VisitedAt>=@From AND h.VisitedAt<@To AND ISNULL(NULLIF(h.Domain,N''), N'(unknown)')=@Domain
          GROUP BY m.UserId, CASE WHEN m.UserId IS NULL THEN ISNULL(h.WindowsLogin,N'') ELSE N'' END) p
    LEFT JOIN dbo.mtbl_UsersMaster u ON u.ClientID=@ClientId AND u.UserId=p.UserId
    UNION ALL
    -- Page titles only: full addresses can carry private details and stay on the employee screen.
    SELECT 'item', NULL, t.Title, NULL, CAST(t.Visits AS FLOAT), t.LastAt
    FROM (SELECT TOP (15) ISNULL(NULLIF(LTRIM(RTRIM(h.Title)),N''), N'(no title)') AS Title, SUM(h.VisitCount) AS Visits, MAX(h.VisitedAt) AS LastAt
          FROM dbo.trntbl_AgentWebHistory h
          WHERE h.ClientID=@ClientId AND h.VisitedAt>=@From AND h.VisitedAt<@To AND ISNULL(NULLIF(h.Domain,N''), N'(unknown)')=@Domain
          GROUP BY ISNULL(NULLIF(LTRIM(RTRIM(h.Title)),N''), N'(no title)')
          ORDER BY SUM(h.VisitCount) DESC) t
    ORDER BY Kind DESC, Amount DESC;
END
GO

PRINT 'agent_apps.sql applied.';
GO

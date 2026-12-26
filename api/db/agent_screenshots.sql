USE [db_Dooura];
GO
/* ============================================================================
   Screenshots gallery: every screenshot the company's agents took in a period.
     • SP_Agent_ScreenshotsPeople  who was captured, how often, and how many on a task
     • SP_Agent_ScreenshotsList    the screenshots, newest first, paged
   @JsonData = { clientId, fromUtc, toUtc } plus, for the list,
               { userId | windowsLogin, search, page, pageSize }.
   Times are UTC; range is [fromUtc, toUtc). The image itself is only ever served by
   the API (BlobUrl is an internal reference and is never returned). Safe to re-run.
   Run after agent_employee.sql.
   ============================================================================ */
CREATE OR ALTER PROCEDURE dbo.SP_Agent_ScreenshotsPeople
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT   = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));

    -- A login linked to an employee after its screenshots arrived still counts for that employee.
    ;WITH x AS (
        SELECT COALESCE(s.UserId, m.UserId) AS UserId,
               CASE WHEN COALESCE(s.UserId, m.UserId) IS NULL THEN ISNULL(s.WindowsLogin,N'') ELSE N'' END AS LoginKey,
               COUNT(*) AS Screenshots,
               SUM(CASE WHEN NULLIF(s.TaskId,'') IS NOT NULL THEN 1 ELSE 0 END) AS TaskScreenshots,
               COUNT(DISTINCT s.MachineId) AS Devices,
               MAX(s.EventTime) AS LastAt
        FROM dbo.trntbl_AgentScreenshots s
        LEFT JOIN dbo.mtbl_AgentUserMap m ON m.ClientID=s.ClientID AND m.WindowsLogin=s.WindowsLogin
        WHERE s.ClientID=@ClientId AND s.EventTime>=@From AND s.EventTime<@To
        GROUP BY COALESCE(s.UserId, m.UserId), CASE WHEN COALESCE(s.UserId, m.UserId) IS NULL THEN ISNULL(s.WindowsLogin,N'') ELSE N'' END
    )
    SELECT x.UserId, u.UserName, NULLIF(x.LoginKey,N'') AS WindowsLogin, x.Screenshots, x.TaskScreenshots, x.Devices, x.LastAt
    FROM x LEFT JOIN dbo.mtbl_UsersMaster u ON u.ClientID=@ClientId AND u.UserId=x.UserId
    ORDER BY x.Screenshots DESC;
END
GO

CREATE OR ALTER PROCEDURE dbo.SP_Agent_ScreenshotsList
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT     = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7)   = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7)   = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));
    DECLARE @UserId INT          = TRY_CAST(JSON_VALUE(@JsonData,'$.userId')  AS INT);
    DECLARE @Login NVARCHAR(256) = NULLIF(JSON_VALUE(@JsonData,'$.windowsLogin'),N'');
    DECLARE @Search NVARCHAR(200) = NULLIF(LTRIM(RTRIM(JSON_VALUE(@JsonData,'$.search'))),N'');
    DECLARE @Page INT = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.page') AS INT),1);
    DECLARE @Size INT = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.pageSize') AS INT),24);
    IF @Page<1 SET @Page=1;
    IF @Size<1 OR @Size>100 SET @Size=24;
    -- The search is plain text: %, _ and [ mean themselves.
    DECLARE @Like NVARCHAR(420) = CASE WHEN @Search IS NULL THEN NULL
        ELSE N'%' + REPLACE(REPLACE(REPLACE(REPLACE(@Search,N'\',N'\\'),N'%',N'\%'),N'_',N'\_'),N'[',N'\[') + N'%' END;

    ;WITH s AS (
        SELECT s.ScreenshotId, s.EventTime, s.WindowCaption, s.BlobUrl, s.MachineId, s.TaskName,
               COALESCE(s.UserId, m.UserId) AS UserId, s.WindowsLogin
        FROM dbo.trntbl_AgentScreenshots s
        LEFT JOIN dbo.mtbl_AgentUserMap m ON m.ClientID=s.ClientID AND m.WindowsLogin=s.WindowsLogin
        WHERE s.ClientID=@ClientId AND s.EventTime>=@From AND s.EventTime<@To
          AND (@UserId IS NULL OR COALESCE(s.UserId, m.UserId)=@UserId)
          AND (@Login IS NULL OR (COALESCE(s.UserId, m.UserId) IS NULL AND s.WindowsLogin=@Login))
          AND (@Like IS NULL OR s.WindowCaption LIKE @Like ESCAPE N'\' OR s.TaskName LIKE @Like ESCAPE N'\')
        ORDER BY s.EventTime DESC, s.ScreenshotId DESC
        OFFSET (@Page-1)*@Size ROWS FETCH NEXT @Size ROWS ONLY
    )
    SELECT s.ScreenshotId, s.EventTime AS TakenAt, s.WindowCaption,
           CAST(CASE WHEN s.BlobUrl LIKE 'private:%' THEN 1 ELSE 0 END AS BIT) AS HasImage,
           s.UserId, u.UserName, CASE WHEN s.UserId IS NULL THEN s.WindowsLogin END AS WindowsLogin,
           NULLIF(s.TaskName,N'') AS TaskName, ISNULL(d.Hostname, s.MachineId) AS Device
    FROM s
    LEFT JOIN dbo.mtbl_UsersMaster u ON u.ClientID=@ClientId AND u.UserId=s.UserId
    LEFT JOIN dbo.mtbl_AgentDevices d ON d.ClientID=@ClientId AND d.MachineId=s.MachineId
    ORDER BY s.EventTime DESC, s.ScreenshotId DESC;
END
GO

PRINT 'agent_screenshots.sql applied.';
GO

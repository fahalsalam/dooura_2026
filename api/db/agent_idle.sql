USE [db_Dooura];
GO
/* ============================================================================
   Idle time: when people were at their PC but not using it, or away from it.
     • SP_Agent_IdlePeople    one line per person: active, idle, away, pauses, longest pause
     • SP_Agent_IdleDays      the same three totals per local day
     • SP_Agent_IdlePeriods   the pauses themselves, newest first, paged
   @JsonData = { clientId, fromUtc, toUtc, tzOffsetMinutes, minSeconds } and, for the periods,
               { userId | windowsLogin, page, pageSize }.
   Idle = no keyboard or mouse (UserInactive). Away = locked, disconnected or screen off.
   A pause shorter than minSeconds is ignored everywhere. Pauses are counted only between a
   person's first and last activity of a local day: the agent also logs the hours a PC sits
   unused overnight, which say nothing about the working day.
   Times are UTC; range is [fromUtc, toUtc). Safe to re-run. Run after agent_monitoring.sql.
   ============================================================================ */
CREATE OR ALTER PROCEDURE dbo.SP_Agent_IdlePeople
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT   = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));
    DECLARE @Tz INT            = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.tzOffsetMinutes') AS INT), 0);
    DECLARE @Min INT           = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.minSeconds') AS INT), 0);

    ;WITH act AS (
        SELECT a.WindowsLogin, CAST(DATEADD(MINUTE,@Tz,a.StartTime) AS DATE) AS D,
               MIN(a.StartTime) AS FirstAt, MAX(a.StartTime) AS LastAt, SUM(a.UsageSeconds) AS ActiveSeconds
        FROM dbo.trntbl_AgentActivity a
        WHERE a.ClientID=@ClientId AND a.StartTime>=@From AND a.StartTime<@To AND ISNULL(a.UsageSeconds,0)>0
        GROUP BY a.WindowsLogin, CAST(DATEADD(MINUTE,@Tz,a.StartTime) AS DATE)
    ), idle AS (
        SELECT w.WindowsLogin,
               SUM(CASE WHEN i.IdleType=N'UserInactive' THEN i.IdleSeconds ELSE 0 END) AS IdleSeconds,
               SUM(CASE WHEN i.IdleType<>N'UserInactive' THEN i.IdleSeconds ELSE 0 END) AS AwaySeconds,
               COUNT(*) AS Periods, MAX(i.IdleSeconds) AS LongestSeconds, MAX(i.IdleStart) AS LastIdleAt
        FROM dbo.trntbl_AgentIdle i
        JOIN act w ON w.WindowsLogin=i.WindowsLogin AND i.IdleStart>=w.FirstAt AND i.IdleStart<w.LastAt
        WHERE i.ClientID=@ClientId AND i.IdleStart>=@From AND i.IdleStart<@To AND i.IdleSeconds>=@Min
        GROUP BY w.WindowsLogin
    ), perLogin AS (
        SELECT a.WindowsLogin, SUM(a.ActiveSeconds) AS ActiveSeconds, MIN(a.FirstAt) AS FirstAt, MAX(a.LastAt) AS LastAt
        FROM act a GROUP BY a.WindowsLogin
    ), x AS (
        -- A login linked to an employee counts for that employee; several logins of one person add up.
        SELECT m.UserId, CASE WHEN m.UserId IS NULL THEN ISNULL(p.WindowsLogin,N'') ELSE N'' END AS LoginKey,
               SUM(p.ActiveSeconds) AS ActiveSeconds, SUM(ISNULL(i.IdleSeconds,0)) AS IdleSeconds, SUM(ISNULL(i.AwaySeconds,0)) AS AwaySeconds,
               SUM(ISNULL(i.Periods,0)) AS Periods, MAX(ISNULL(i.LongestSeconds,0)) AS LongestSeconds, MAX(i.LastIdleAt) AS LastIdleAt
        FROM perLogin p
        LEFT JOIN idle i ON i.WindowsLogin=p.WindowsLogin
        LEFT JOIN dbo.mtbl_AgentUserMap m ON m.ClientID=@ClientId AND m.WindowsLogin=p.WindowsLogin
        GROUP BY m.UserId, CASE WHEN m.UserId IS NULL THEN ISNULL(p.WindowsLogin,N'') ELSE N'' END
    )
    SELECT x.UserId, u.UserName, NULLIF(x.LoginKey,N'') AS WindowsLogin,
           x.ActiveSeconds, x.IdleSeconds, x.AwaySeconds, x.Periods, x.LongestSeconds, x.LastIdleAt
    FROM x LEFT JOIN dbo.mtbl_UsersMaster u ON u.ClientID=@ClientId AND u.UserId=x.UserId
    ORDER BY x.IdleSeconds DESC, x.ActiveSeconds DESC;
END
GO

CREATE OR ALTER PROCEDURE dbo.SP_Agent_IdleDays
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT   = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));
    DECLARE @Tz INT            = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.tzOffsetMinutes') AS INT), 0);
    DECLARE @Min INT           = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.minSeconds') AS INT), 0);

    ;WITH act AS (
        SELECT a.WindowsLogin, CAST(DATEADD(MINUTE,@Tz,a.StartTime) AS DATE) AS D,
               MIN(a.StartTime) AS FirstAt, MAX(a.StartTime) AS LastAt, SUM(a.UsageSeconds) AS ActiveSeconds
        FROM dbo.trntbl_AgentActivity a
        WHERE a.ClientID=@ClientId AND a.StartTime>=@From AND a.StartTime<@To AND ISNULL(a.UsageSeconds,0)>0
        GROUP BY a.WindowsLogin, CAST(DATEADD(MINUTE,@Tz,a.StartTime) AS DATE)
    ), idle AS (
        SELECT w.D,
               SUM(CASE WHEN i.IdleType=N'UserInactive' THEN i.IdleSeconds ELSE 0 END) AS IdleSeconds,
               SUM(CASE WHEN i.IdleType<>N'UserInactive' THEN i.IdleSeconds ELSE 0 END) AS AwaySeconds
        FROM dbo.trntbl_AgentIdle i
        JOIN act w ON w.WindowsLogin=i.WindowsLogin AND i.IdleStart>=w.FirstAt AND i.IdleStart<w.LastAt
        WHERE i.ClientID=@ClientId AND i.IdleStart>=@From AND i.IdleStart<@To AND i.IdleSeconds>=@Min
        GROUP BY w.D
    )
    SELECT CAST(d.D AS DATETIME2(0)) AS [Day], d.ActiveSeconds, ISNULL(i.IdleSeconds,0) AS IdleSeconds, ISNULL(i.AwaySeconds,0) AS AwaySeconds
    FROM (SELECT D, SUM(ActiveSeconds) AS ActiveSeconds FROM act GROUP BY D) d
    LEFT JOIN idle i ON i.D=d.D
    ORDER BY d.D;
END
GO

CREATE OR ALTER PROCEDURE dbo.SP_Agent_IdlePeriods
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT     = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7)   = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7)   = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));
    DECLARE @Tz INT              = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.tzOffsetMinutes') AS INT), 0);
    DECLARE @Min INT             = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.minSeconds') AS INT), 0);
    DECLARE @UserId INT          = TRY_CAST(JSON_VALUE(@JsonData,'$.userId') AS INT);
    DECLARE @Login NVARCHAR(256) = NULLIF(JSON_VALUE(@JsonData,'$.windowsLogin'),N'');
    DECLARE @Page INT = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.page') AS INT),1);
    DECLARE @Size INT = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.pageSize') AS INT),50);
    IF @Page<1 SET @Page=1;
    IF @Size<1 OR @Size>200 SET @Size=50;

    ;WITH act AS (
        SELECT a.WindowsLogin, CAST(DATEADD(MINUTE,@Tz,a.StartTime) AS DATE) AS D, MIN(a.StartTime) AS FirstAt, MAX(a.StartTime) AS LastAt
        FROM dbo.trntbl_AgentActivity a
        WHERE a.ClientID=@ClientId AND a.StartTime>=@From AND a.StartTime<@To AND ISNULL(a.UsageSeconds,0)>0
        GROUP BY a.WindowsLogin, CAST(DATEADD(MINUTE,@Tz,a.StartTime) AS DATE)
    )
    SELECT i.IdleId, i.IdleStart AS StartAt, i.IdleEnd AS EndAt, i.IdleSeconds AS Seconds,
           CASE WHEN i.IdleType=N'UserInactive' THEN 'idle' ELSE 'away' END AS Kind, i.IdleType,
           m.UserId, u.UserName, CASE WHEN m.UserId IS NULL THEN i.WindowsLogin END AS WindowsLogin,
           ISNULL(d.Hostname, i.MachineId) AS Device
    FROM dbo.trntbl_AgentIdle i
    JOIN act w ON w.WindowsLogin=i.WindowsLogin AND i.IdleStart>=w.FirstAt AND i.IdleStart<w.LastAt
    LEFT JOIN dbo.mtbl_AgentUserMap m ON m.ClientID=@ClientId AND m.WindowsLogin=i.WindowsLogin
    LEFT JOIN dbo.mtbl_UsersMaster u ON u.ClientID=@ClientId AND u.UserId=m.UserId
    LEFT JOIN dbo.mtbl_AgentDevices d ON d.ClientID=@ClientId AND d.MachineId=i.MachineId
    WHERE i.ClientID=@ClientId AND i.IdleStart>=@From AND i.IdleStart<@To AND i.IdleSeconds>=@Min
      AND (@UserId IS NULL OR m.UserId=@UserId)
      AND (@Login IS NULL OR (m.UserId IS NULL AND i.WindowsLogin=@Login))
    ORDER BY i.IdleStart DESC, i.IdleId DESC
    OFFSET (@Page-1)*@Size ROWS FETCH NEXT @Size ROWS ONLY;
END
GO

PRINT 'agent_idle.sql applied.';
GO

USE [db_Dooura];
GO
/* ============================================================================
   Devices and agent health: every PC that runs the agent, and whether it is working.
     • SP_Agent_DeviceHealth   one line per PC: last contact, last data of each kind,
                               the last day's volume, who uses it, what is pending
     • SP_Agent_DeviceDetail   one PC: its users (Kind 'user') and its last 14 local days (Kind 'day')
   @JsonData = { clientId } and, for the detail, { machineId, tzOffsetMinutes }.
   Times are UTC. Safe to re-run. Run after agent_commands.sql and agent_monitoring.sql.
   ============================================================================ */
CREATE OR ALTER PROCEDURE dbo.SP_Agent_DeviceHealth
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @Now DATETIME2(7) = SYSUTCDATETIME();
    DECLARE @DayAgo DATETIME2(7) = DATEADD(HOUR,-24,@Now);

    SELECT d.DeviceId, d.MachineId, d.Hostname, d.FirstSeen, d.LastSeen,
           -- Measured on the server, so a wrong clock on the viewer's PC cannot change a status.
           DATEDIFF(SECOND, d.LastSeen, @Now) AS SecondsSinceSeen,
           d.AppliedScreenshotSeconds, d.PendingScreenshotSeconds,
           a.LastActivityAt, ISNULL(a.ActiveSeconds24h,0) AS ActiveSeconds24h, ISNULL(a.Logins,0) AS Logins,
           s.LastScreenshotAt, ISNULL(s.Screenshots24h,0) AS Screenshots24h, ISNULL(s.NotUploaded,0) AS ScreenshotsNotUploaded,
           (SELECT MAX(i.IdleStart) FROM dbo.trntbl_AgentIdle i WHERE i.ClientID=@ClientId AND i.MachineId=d.MachineId) AS LastIdleAt,
           l.WindowsLogin AS LastLogin, l.UserId AS LastUserId, l.UserName AS LastUserName,
           (SELECT COUNT(DISTINCT x.WindowsLogin) FROM dbo.trntbl_AgentActivity x
            LEFT JOIN dbo.mtbl_AgentUserMap m ON m.ClientID=x.ClientID AND m.WindowsLogin=x.WindowsLogin
            WHERE x.ClientID=@ClientId AND x.MachineId=d.MachineId AND x.UserId IS NULL AND m.UserId IS NULL) AS UnlinkedLogins
    FROM dbo.mtbl_AgentDevices d
    OUTER APPLY (SELECT MAX(CASE WHEN x.EndTime>x.StartTime THEN x.EndTime ELSE x.StartTime END) AS LastActivityAt,
                        SUM(CASE WHEN x.StartTime>=@DayAgo THEN ISNULL(x.UsageSeconds,0) ELSE 0 END) AS ActiveSeconds24h,
                        COUNT(DISTINCT x.WindowsLogin) AS Logins
                 FROM dbo.trntbl_AgentActivity x WHERE x.ClientID=@ClientId AND x.MachineId=d.MachineId) a
    OUTER APPLY (SELECT MAX(x.EventTime) AS LastScreenshotAt,
                        SUM(CASE WHEN x.EventTime>=@DayAgo THEN 1 ELSE 0 END) AS Screenshots24h,
                        -- Recorded more than an hour ago and the image still has not arrived.
                        SUM(CASE WHEN ISNULL(x.BlobUrl,N'') NOT LIKE 'private:%' AND x.EventTime<DATEADD(HOUR,-1,@Now) THEN 1 ELSE 0 END) AS NotUploaded
                 FROM dbo.trntbl_AgentScreenshots x WHERE x.ClientID=@ClientId AND x.MachineId=d.MachineId) s
    OUTER APPLY (SELECT TOP 1 x.WindowsLogin, COALESCE(x.UserId, m.UserId) AS UserId, u.UserName
                 FROM dbo.trntbl_AgentActivity x
                 LEFT JOIN dbo.mtbl_AgentUserMap m ON m.ClientID=x.ClientID AND m.WindowsLogin=x.WindowsLogin
                 LEFT JOIN dbo.mtbl_UsersMaster u ON u.ClientID=x.ClientID AND u.UserId=COALESCE(x.UserId, m.UserId)
                 WHERE x.ClientID=@ClientId AND x.MachineId=d.MachineId
                 ORDER BY x.StartTime DESC) l
    WHERE d.ClientID=@ClientId
    ORDER BY d.LastSeen DESC, d.DeviceId;
END
GO

CREATE OR ALTER PROCEDURE dbo.SP_Agent_DeviceDetail
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @MachineId NVARCHAR(64) = JSON_VALUE(@JsonData,'$.machineId');
    DECLARE @Tz INT = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.tzOffsetMinutes') AS INT), 0);
    -- The viewer's last 14 local days, today included.
    DECLARE @From DATETIME2(7) = DATEADD(MINUTE,-@Tz, CAST(DATEADD(DAY,-13,CAST(DATEADD(MINUTE,@Tz,SYSUTCDATETIME()) AS DATE)) AS DATETIME2(7)));

    SELECT 'user' AS Kind, COALESCE(x.UserId, m.UserId) AS UserId, MAX(u.UserName) AS [Name], x.WindowsLogin,
           CAST(NULL AS DATETIME2(0)) AS [Day],
           SUM(CASE WHEN x.StartTime>=@From THEN ISNULL(x.UsageSeconds,0) ELSE 0 END) AS ActiveSeconds,
           0 AS Screenshots, MAX(x.StartTime) AS LastAt
    FROM dbo.trntbl_AgentActivity x
    LEFT JOIN dbo.mtbl_AgentUserMap m ON m.ClientID=x.ClientID AND m.WindowsLogin=x.WindowsLogin
    LEFT JOIN dbo.mtbl_UsersMaster u ON u.ClientID=x.ClientID AND u.UserId=COALESCE(x.UserId, m.UserId)
    WHERE x.ClientID=@ClientId AND x.MachineId=@MachineId
    GROUP BY COALESCE(x.UserId, m.UserId), x.WindowsLogin

    UNION ALL

    SELECT 'day', NULL, NULL, NULL, CAST(q.D AS DATETIME2(0)), SUM(q.ActiveSeconds), SUM(q.Screenshots), NULL
    FROM (SELECT CAST(DATEADD(MINUTE,@Tz,x.StartTime) AS DATE) AS D, ISNULL(x.UsageSeconds,0) AS ActiveSeconds, 0 AS Screenshots
          FROM dbo.trntbl_AgentActivity x WHERE x.ClientID=@ClientId AND x.MachineId=@MachineId AND x.StartTime>=@From
          UNION ALL
          SELECT CAST(DATEADD(MINUTE,@Tz,x.EventTime) AS DATE), 0, 1
          FROM dbo.trntbl_AgentScreenshots x WHERE x.ClientID=@ClientId AND x.MachineId=@MachineId AND x.EventTime>=@From) q
    GROUP BY q.D
    ORDER BY Kind DESC, LastAt DESC, [Day];
END
GO

PRINT 'agent_devices.sql applied.';
GO

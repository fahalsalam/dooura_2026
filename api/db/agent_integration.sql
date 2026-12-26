/* ============================================================================
   Dooura — Agent ↔ Portal integration (Option A: dedicated agent tables)
   Idempotent. Run against db_Dooura.

   Adds:
     • mtbl_AgentEnrollment   one Bearer "agent key" per tenant  → resolves ClientID
     • mtbl_AgentDevices      one row per monitored PC (MachineId = agent SystemID)
     • mtbl_AgentUserMap      Windows login (DOMAIN\user) → portal UserId
     • trntbl_AgentActivity   structured app-usage segments (from ProductivitySummary)
     • trntbl_AgentScreenshots structured screenshot metadata (from ScreenshotLog)
     • trntbl_AgentRawSync    anything else the agent pushes, kept as JSON (lossless)
   Procedures:
     • SP_Agent_ResolveKey    key → clientId (hot path, auth filter)
     • SP_Agent_Sync          ingest a {table, rows[]} batch for a tenant
     • SP_Agent_ActiveTask    the user's currently-running task timer
     • SP_Agent_MapUser       map/clear a Windows login → UserId (admin)
     • SP_GetDeviceRealtimeActivity   analytics feed (was missing)
   ============================================================================ */
USE [db_Dooura];
GO
SET ANSI_NULLS ON; SET QUOTED_IDENTIFIER ON;
GO

/* ---- Tables --------------------------------------------------------------- */
IF OBJECT_ID('dbo.mtbl_AgentEnrollment','U') IS NULL
CREATE TABLE dbo.mtbl_AgentEnrollment(
    EnrollmentId BIGINT IDENTITY(1,1) PRIMARY KEY,
    ClientID     BIGINT        NOT NULL,
    AgentKey     NVARCHAR(128) NOT NULL,
    IsActive     BIT           NOT NULL CONSTRAINT DF_AgentEnroll_Active DEFAULT(1),
    CreatedAt    DATETIME2(7)  NOT NULL CONSTRAINT DF_AgentEnroll_Created DEFAULT(SYSUTCDATETIME()),
    CONSTRAINT UQ_AgentEnroll_Key UNIQUE(AgentKey)
);
GO
IF OBJECT_ID('dbo.mtbl_AgentDevices','U') IS NULL
CREATE TABLE dbo.mtbl_AgentDevices(
    DeviceId   BIGINT IDENTITY(1,1) PRIMARY KEY,
    ClientID   BIGINT       NOT NULL,
    MachineId  NVARCHAR(64) NOT NULL,
    Hostname   NVARCHAR(255) NULL,
    FirstSeen  DATETIME2(7) NOT NULL CONSTRAINT DF_AgentDev_First DEFAULT(SYSUTCDATETIME()),
    LastSeen   DATETIME2(7) NOT NULL CONSTRAINT DF_AgentDev_Last  DEFAULT(SYSUTCDATETIME()),
    CONSTRAINT UQ_AgentDev UNIQUE(ClientID, MachineId)
);
GO
IF OBJECT_ID('dbo.mtbl_AgentUserMap','U') IS NULL
CREATE TABLE dbo.mtbl_AgentUserMap(
    MapId        BIGINT IDENTITY(1,1) PRIMARY KEY,
    ClientID     BIGINT        NOT NULL,
    WindowsLogin NVARCHAR(256) NOT NULL,
    UserId       INT           NULL,      -- NULL = seen but not yet mapped (pending admin)
    CreatedAt    DATETIME2(7)  NOT NULL CONSTRAINT DF_AgentMap_Created DEFAULT(SYSUTCDATETIME()),
    UpdatedAt    DATETIME2(7)  NULL,
    CONSTRAINT UQ_AgentMap UNIQUE(ClientID, WindowsLogin)
);
GO
IF OBJECT_ID('dbo.trntbl_AgentActivity','U') IS NULL
CREATE TABLE dbo.trntbl_AgentActivity(
    ActivityId    BIGINT IDENTITY(1,1) PRIMARY KEY,
    ClientID      BIGINT        NOT NULL,
    MachineId     NVARCHAR(64)  NOT NULL,
    WindowsLogin  NVARCHAR(256) NULL,
    UserId        INT           NULL,
    ApplicationName NVARCHAR(400) NULL,
    ExecutableName  NVARCHAR(260) NULL,
    Project       NVARCHAR(400) NULL,
    [File]        NVARCHAR(1000) NULL,
    FileCategory  NVARCHAR(128) NULL,
    WindowTitle   NVARCHAR(1000) NULL,
    UsageSeconds  FLOAT         NULL,
    IdleSeconds   FLOAT         NULL,
    TaskId        NVARCHAR(64)  NULL,
    TaskName      NVARCHAR(256) NULL,
    StartTime     DATETIME2(7)  NULL,
    EndTime       DATETIME2(7)  NULL,
    SourceRowId   BIGINT        NOT NULL,
    CreatedAt     DATETIME2(7)  NOT NULL CONSTRAINT DF_AgentAct_Created DEFAULT(SYSUTCDATETIME()),
    CONSTRAINT UQ_AgentAct UNIQUE(ClientID, MachineId, SourceRowId)
);
GO
IF OBJECT_ID('dbo.trntbl_AgentScreenshots','U') IS NULL
CREATE TABLE dbo.trntbl_AgentScreenshots(
    ScreenshotId  BIGINT IDENTITY(1,1) PRIMARY KEY,
    ClientID      BIGINT        NOT NULL,
    MachineId     NVARCHAR(64)  NOT NULL,
    WindowsLogin  NVARCHAR(256) NULL,
    UserId        INT           NULL,
    Width         INT           NULL,
    Height        INT           NULL,
    ImageFormat   NVARCHAR(16)  NULL,
    BlobUrl       NVARCHAR(2000) NULL,   -- private file reference once bytes are uploaded; agent-local path until then
    ImageSizeBytes BIGINT       NULL,
    WindowCaption NVARCHAR(1000) NULL,
    CaptureContext NVARCHAR(32) NULL,
    TaskId        NVARCHAR(64)  NULL,
    TaskName      NVARCHAR(256) NULL,
    EventTime     DATETIME2(7)  NULL,
    SourceRowId   BIGINT        NOT NULL,
    CreatedAt     DATETIME2(7)  NOT NULL CONSTRAINT DF_AgentShot_Created DEFAULT(SYSUTCDATETIME()),
    CONSTRAINT UQ_AgentShot UNIQUE(ClientID, MachineId, SourceRowId)
);
GO
IF OBJECT_ID('dbo.trntbl_AgentRawSync','U') IS NULL
CREATE TABLE dbo.trntbl_AgentRawSync(
    RawId       BIGINT IDENTITY(1,1) PRIMARY KEY,
    ClientID    BIGINT        NOT NULL,
    MachineId   NVARCHAR(64)  NOT NULL,
    TableName   NVARCHAR(128) NOT NULL,
    SourceRowId BIGINT        NOT NULL,
    PayloadJson NVARCHAR(MAX) NULL,
    CreatedAt   DATETIME2(7)  NOT NULL CONSTRAINT DF_AgentRaw_Created DEFAULT(SYSUTCDATETIME()),
    CONSTRAINT UQ_AgentRaw UNIQUE(ClientID, MachineId, TableName, SourceRowId)
);
GO

/* ---- SP_Agent_ResolveKey -------------------------------------------------- */
CREATE OR ALTER PROCEDURE dbo.SP_Agent_ResolveKey
    @AgentKey NVARCHAR(128)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT TOP 1 ClientID AS clientId, IsActive AS isActive
    FROM dbo.mtbl_AgentEnrollment
    WHERE AgentKey = @AgentKey AND IsActive = 1;
END
GO

/* ---- SP_Agent_Sync --------------------------------------------------------
   @JsonData = { "clientId": <bigint>, "table": "<name>", "rows": [ {..}, .. ] }
   Each row carries the agent's own columns (SELECT * shape), incl. Id (SourceRowId),
   SystemID (MachineId), SystemName (hostname), UserName (DOMAIN\user).
   --------------------------------------------------------------------------- */
CREATE OR ALTER PROCEDURE dbo.SP_Agent_Sync
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;

    DECLARE @ClientId BIGINT = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @Table    NVARCHAR(128) = JSON_VALUE(@JsonData,'$.table');
    DECLARE @Rows     NVARCHAR(MAX) = JSON_QUERY(@JsonData,'$.rows');

    IF @ClientId IS NULL OR @Table IS NULL
    BEGIN
        SELECT 0 AS inserted, 0 AS received, 'clientId and table are required' AS [message];
        RETURN;
    END
    IF @Rows IS NULL SET @Rows = N'[]';

    DECLARE @received INT = (SELECT COUNT(*) FROM OPENJSON(@Rows));
    DECLARE @inserted INT = 0;

    BEGIN TRY
        BEGIN TRAN;

        /* device heartbeat — derive distinct machines from the batch */
        MERGE dbo.mtbl_AgentDevices AS d
        USING (
            SELECT DISTINCT
                   JSON_VALUE(value,'$.SystemID')   AS MachineId,
                   JSON_VALUE(value,'$.SystemName') AS Hostname
            FROM OPENJSON(@Rows)
            WHERE JSON_VALUE(value,'$.SystemID') IS NOT NULL
        ) AS s
        ON d.ClientID = @ClientId AND d.MachineId = s.MachineId
        WHEN MATCHED THEN UPDATE SET d.LastSeen = SYSUTCDATETIME(),
                                     d.Hostname = COALESCE(s.Hostname, d.Hostname)
        WHEN NOT MATCHED THEN INSERT (ClientID, MachineId, Hostname)
                              VALUES (@ClientId, s.MachineId, s.Hostname);

        /* auto-register any new Windows logins as pending (UserId NULL) */
        INSERT INTO dbo.mtbl_AgentUserMap (ClientID, WindowsLogin, UserId)
        SELECT DISTINCT @ClientId, u.WindowsLogin, NULL
        FROM (SELECT JSON_VALUE(value,'$.UserName') AS WindowsLogin FROM OPENJSON(@Rows)) u
        WHERE u.WindowsLogin IS NOT NULL AND u.WindowsLogin <> ''
          AND NOT EXISTS (SELECT 1 FROM dbo.mtbl_AgentUserMap m
                          WHERE m.ClientID = @ClientId AND m.WindowsLogin = u.WindowsLogin);

        IF @Table = 'ProductivitySummary'
        BEGIN
            INSERT INTO dbo.trntbl_AgentActivity
                (ClientID, MachineId, WindowsLogin, UserId, ApplicationName, ExecutableName,
                 Project, [File], FileCategory, WindowTitle, UsageSeconds, IdleSeconds,
                 TaskId, TaskName, StartTime, EndTime, SourceRowId)
            SELECT @ClientId, r.SystemID, r.UserName, m.UserId, r.ApplicationName, r.ExecutableName,
                   r.Project, r.[File], r.FileCategory, r.WindowTitle, r.UsageTimeSeconds, r.SystemIdleTimeSeconds,
                   r.TaskId, r.TaskName, r.StartTime, r.EndTime, r.Id
            FROM OPENJSON(@Rows) WITH (
                    Id BIGINT '$.Id', SystemID NVARCHAR(64) '$.SystemID', UserName NVARCHAR(256) '$.UserName',
                    ApplicationName NVARCHAR(400) '$.ApplicationName', ExecutableName NVARCHAR(260) '$.ExecutableName',
                    Project NVARCHAR(400) '$.Project', [File] NVARCHAR(1000) '$.File', FileCategory NVARCHAR(128) '$.FileCategory',
                    WindowTitle NVARCHAR(1000) '$.WindowTitle', UsageTimeSeconds FLOAT '$.UsageTimeSeconds',
                    SystemIdleTimeSeconds FLOAT '$.SystemIdleTimeSeconds', TaskId NVARCHAR(64) '$.TaskId',
                    TaskName NVARCHAR(256) '$.TaskName', StartTime DATETIME2(7) '$.StartTime', EndTime DATETIME2(7) '$.EndTime'
                 ) r
            LEFT JOIN dbo.mtbl_AgentUserMap m ON m.ClientID = @ClientId AND m.WindowsLogin = r.UserName
            WHERE r.Id IS NOT NULL
              AND NOT EXISTS (SELECT 1 FROM dbo.trntbl_AgentActivity a
                              WHERE a.ClientID=@ClientId AND a.MachineId=r.SystemID AND a.SourceRowId=r.Id);
            SET @inserted = @@ROWCOUNT;
        END
        ELSE IF @Table = 'ScreenshotLog'
        BEGIN
            INSERT INTO dbo.trntbl_AgentScreenshots
                (ClientID, MachineId, WindowsLogin, UserId, Width, Height, ImageFormat, BlobUrl,
                 ImageSizeBytes, WindowCaption, CaptureContext, TaskId, TaskName, EventTime, SourceRowId)
            SELECT @ClientId, r.SystemID, r.UserName, m.UserId, r.Width, r.Height, r.ImageFormat, r.BlobUrl,
                   r.ImageSizeBytes, r.WindowCaption, r.CaptureContext, r.TaskId, r.TaskName, r.EventTimestamp, r.Id
            FROM OPENJSON(@Rows) WITH (
                    Id BIGINT '$.Id', SystemID NVARCHAR(64) '$.SystemID', UserName NVARCHAR(256) '$.UserName',
                    Width INT '$.Width', Height INT '$.Height', ImageFormat NVARCHAR(16) '$.ImageFormat',
                    BlobUrl NVARCHAR(2000) '$.BlobUrl', ImageSizeBytes BIGINT '$.ImageSizeBytes',
                    WindowCaption NVARCHAR(1000) '$.WindowCaption', CaptureContext NVARCHAR(32) '$.CaptureContext',
                    TaskId NVARCHAR(64) '$.TaskId', TaskName NVARCHAR(256) '$.TaskName',
                    EventTimestamp DATETIME2(7) '$.EventTimestamp'
                 ) r
            LEFT JOIN dbo.mtbl_AgentUserMap m ON m.ClientID = @ClientId AND m.WindowsLogin = r.UserName
            WHERE r.Id IS NOT NULL
              AND NOT EXISTS (SELECT 1 FROM dbo.trntbl_AgentScreenshots a
                              WHERE a.ClientID=@ClientId AND a.MachineId=r.SystemID AND a.SourceRowId=r.Id);
            SET @inserted = @@ROWCOUNT;
        END
        ELSE
        BEGIN
            INSERT INTO dbo.trntbl_AgentRawSync (ClientID, MachineId, TableName, SourceRowId, PayloadJson)
            SELECT @ClientId, JSON_VALUE(value,'$.SystemID'), @Table,
                   TRY_CAST(JSON_VALUE(value,'$.Id') AS BIGINT), value
            FROM OPENJSON(@Rows) j
            WHERE TRY_CAST(JSON_VALUE(value,'$.Id') AS BIGINT) IS NOT NULL
              AND NOT EXISTS (SELECT 1 FROM dbo.trntbl_AgentRawSync a
                              WHERE a.ClientID=@ClientId AND a.MachineId=JSON_VALUE(j.value,'$.SystemID')
                                AND a.TableName=@Table AND a.SourceRowId=TRY_CAST(JSON_VALUE(j.value,'$.Id') AS BIGINT));
            SET @inserted = @@ROWCOUNT;
        END

        COMMIT;
        SELECT @inserted AS inserted, @received AS received, 'ok' AS [message];
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        SELECT 0 AS inserted, @received AS received, ERROR_MESSAGE() AS [message];
    END CATCH
END
GO

/* ---- SP_Agent_ActiveTask --------------------------------------------------
   @JsonData = { "clientId": <bigint>, "windowsLogin": "DOMAIN\\user" }
   Returns 0 or 1 row: the task whose timer is currently running for that user.
   --------------------------------------------------------------------------- */
CREATE OR ALTER PROCEDURE dbo.SP_Agent_ActiveTask
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @Login NVARCHAR(256) = JSON_VALUE(@JsonData,'$.windowsLogin');
    DECLARE @UserId INT = (SELECT UserId FROM dbo.mtbl_AgentUserMap
                           WHERE ClientID=@ClientId AND WindowsLogin=@Login);
    IF @UserId IS NULL RETURN;   -- unmapped user → no task

    ;WITH latest AS (
        SELECT TOP 1 TaskID, Action
        FROM dbo.trntbl_TaskTimerLog
        WHERE ClientID=@ClientId AND ActorUserId=@UserId
        ORDER BY OccurredAt DESC, TimerEntryId DESC
    )
    SELECT CAST(l.TaskID AS NVARCHAR(64)) AS taskId,
           (SELECT TOP 1 Title FROM dbo.trntbl_TaskManagement t
            WHERE t.ClientID=@ClientId AND t.TaskID=l.TaskID) AS taskName
    FROM latest l
    WHERE LOWER(l.Action) IN ('start','resume','running','play','begin');
END
GO

/* ---- SP_Agent_MapUser ----------------------------------------------------- */
CREATE OR ALTER PROCEDURE dbo.SP_Agent_MapUser
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @ClientId BIGINT = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @Login NVARCHAR(256) = JSON_VALUE(@JsonData,'$.windowsLogin');
    DECLARE @UserId INT = TRY_CAST(JSON_VALUE(@JsonData,'$.userId') AS INT);

    IF @ClientId IS NULL OR @Login IS NULL
    BEGIN SELECT 'ERROR' AS status, 'clientId and windowsLogin are required' AS [message]; RETURN; END

    MERGE dbo.mtbl_AgentUserMap AS m
    USING (SELECT @ClientId AS ClientID, @Login AS WindowsLogin) AS s
    ON m.ClientID=s.ClientID AND m.WindowsLogin=s.WindowsLogin
    WHEN MATCHED THEN UPDATE SET UserId=@UserId, UpdatedAt=SYSUTCDATETIME()
    WHEN NOT MATCHED THEN INSERT (ClientID, WindowsLogin, UserId) VALUES (@ClientId, @Login, @UserId);

    SELECT 'OK' AS status, 'mapped' AS [message], @ClientId AS clientId, @Login AS windowsLogin, @UserId AS userId;
END
GO

/* ---- SP_GetDeviceRealtimeActivity (was referenced by AnalyticsService) -----
   Minimal implementation over the agent tables: most-recent activity per device,
   optionally filtered to one MachineId via @JsonData.$.machineId.
   --------------------------------------------------------------------------- */
CREATE OR ALTER PROCEDURE dbo.sp_GetDeviceRealtimeActivity
    @JsonData NVARCHAR(MAX) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId  BIGINT = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @MachineId NVARCHAR(64) = JSON_VALUE(@JsonData,'$.machineId');

    SELECT TOP 100
           a.ClientID, a.MachineId, a.WindowsLogin, a.UserId,
           a.ApplicationName, a.WindowTitle, a.TaskId, a.TaskName,
           a.UsageSeconds, a.IdleSeconds, a.StartTime, a.EndTime, a.CreatedAt,
           d.Hostname, d.LastSeen
    FROM dbo.trntbl_AgentActivity a
    LEFT JOIN dbo.mtbl_AgentDevices d ON d.ClientID=a.ClientID AND d.MachineId=a.MachineId
    WHERE (@ClientId  IS NULL OR a.ClientID  = @ClientId)
      AND (@MachineId IS NULL OR a.MachineId = @MachineId)
    ORDER BY a.CreatedAt DESC;
END
GO
PRINT 'agent_integration.sql applied.';
GO

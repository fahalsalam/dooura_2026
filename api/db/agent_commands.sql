/* ============================================================================
   Dooura — Agent command down-channel for the screenshot interval (step B)
   Idempotent. Run against db_Dooura AFTER db/agent_integration.sql.

   Lets the portal push the company's configured screenshot interval
   (companyProfile.screenshotMinute) down to each monitored PC, reusing the
   agent's existing /api/agent-self/commands/pending + /ack contract. The agent
   turns the command into an AgentConfig update; the service then applies it
   (see the desktop agent's step-A change).

   Adds:
     • mtbl_AgentDevices.AppliedScreenshotSeconds  what the PC has confirmed
     • mtbl_AgentDevices.PendingScreenshotSeconds  what we last told it to use
     • mtbl_AgentDevices.PendingCommandId          id of the outstanding command
     • dbo.seq_AgentCommandId                       unique command ids
   Procedures:
     • SP_Agent_PendingCommands  machine → 0/1 update_config command
     • SP_Agent_AckCommand       agent confirms it applied a command
   ============================================================================ */
USE [db_Dooura];
GO
SET ANSI_NULLS ON; SET QUOTED_IDENTIFIER ON;
GO

IF COL_LENGTH('dbo.mtbl_AgentDevices','AppliedScreenshotSeconds') IS NULL
    ALTER TABLE dbo.mtbl_AgentDevices ADD AppliedScreenshotSeconds INT NULL;
GO
IF COL_LENGTH('dbo.mtbl_AgentDevices','PendingScreenshotSeconds') IS NULL
    ALTER TABLE dbo.mtbl_AgentDevices ADD PendingScreenshotSeconds INT NULL;
GO
IF COL_LENGTH('dbo.mtbl_AgentDevices','PendingCommandId') IS NULL
    ALTER TABLE dbo.mtbl_AgentDevices ADD PendingCommandId BIGINT NULL;
GO
IF OBJECT_ID('dbo.seq_AgentCommandId','SO') IS NULL
    CREATE SEQUENCE dbo.seq_AgentCommandId AS BIGINT START WITH 1 INCREMENT BY 1;
GO

/* ---- SP_Agent_PendingCommands ---------------------------------------------
   @JsonData = { "clientId": <bigint>, "machineId": "<guid>", "hostname": "<opt>" }

   Returns 0 or 1 row: { Id, Command, ScreenCaptureIntervalSeconds }.
   Emits an update_config command only while the device's applied interval
   differs from the company's configured one. If the company has not set an
   interval, nothing is pushed (the agent keeps its own setting).
   --------------------------------------------------------------------------- */
CREATE OR ALTER PROCEDURE dbo.SP_Agent_PendingCommands
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;

    DECLARE @ClientId  BIGINT       = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @MachineId NVARCHAR(64) = JSON_VALUE(@JsonData,'$.machineId');
    DECLARE @Hostname  NVARCHAR(255)= JSON_VALUE(@JsonData,'$.hostname');

    IF @ClientId IS NULL OR @MachineId IS NULL OR @MachineId = N''
        RETURN;   -- nothing identifiable → no commands

    /* Company's configured cadence, minutes → seconds. Null/invalid = don't push. */
    DECLARE @Minutes INT =
        TRY_CAST(JSON_VALUE(
            (SELECT Settings FROM dbo.mtbl_Tenants WHERE ClientID = @ClientId),
            '$.companyProfile.screenshotMinute') AS INT);
    IF @Minutes IS NULL OR @Minutes < 1
        RETURN;
    IF @Minutes > 60 SET @Minutes = 60;         -- mirror the portal UI's ceiling
    DECLARE @DesiredSec INT = @Minutes * 60;

    /* Make sure the device row exists so we can track applied/pending state,
       even before its first data sync. */
    MERGE dbo.mtbl_AgentDevices AS d
    USING (SELECT @ClientId AS ClientID, @MachineId AS MachineId) AS s
    ON d.ClientID = s.ClientID AND d.MachineId = s.MachineId
    WHEN MATCHED THEN UPDATE SET LastSeen = SYSUTCDATETIME(),
                                 Hostname = COALESCE(@Hostname, d.Hostname)
    WHEN NOT MATCHED THEN INSERT (ClientID, MachineId, Hostname)
                          VALUES (@ClientId, @MachineId, @Hostname);

    DECLARE @Applied INT, @Pending INT, @PendingId BIGINT;
    SELECT @Applied = AppliedScreenshotSeconds,
           @Pending = PendingScreenshotSeconds,
           @PendingId = PendingCommandId
    FROM dbo.mtbl_AgentDevices
    WHERE ClientID = @ClientId AND MachineId = @MachineId;

    IF @Applied = @DesiredSec
        RETURN;   -- already in sync → no command

    /* Need a command. Reuse the outstanding one while it still targets the
       desired value; otherwise mint a fresh id for the new target. */
    IF @PendingId IS NULL OR @Pending IS NULL OR @Pending <> @DesiredSec
    BEGIN
        SET @PendingId = NEXT VALUE FOR dbo.seq_AgentCommandId;
        UPDATE dbo.mtbl_AgentDevices
        SET PendingCommandId = @PendingId, PendingScreenshotSeconds = @DesiredSec
        WHERE ClientID = @ClientId AND MachineId = @MachineId;
    END

    SELECT @PendingId AS Id,
           N'update_config' AS Command,
           @DesiredSec AS ScreenCaptureIntervalSeconds;
END
GO

/* ---- SP_Agent_AckCommand --------------------------------------------------
   @JsonData = { "clientId": <bigint>, "commandId": <bigint>, "success": true|false }

   On success, records the pending interval as applied and clears the pending
   slot. On failure, leaves the pending slot so the next poll re-issues it.
   --------------------------------------------------------------------------- */
CREATE OR ALTER PROCEDURE dbo.SP_Agent_AckCommand
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;

    DECLARE @ClientId  BIGINT = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @CommandId BIGINT = TRY_CAST(JSON_VALUE(@JsonData,'$.commandId') AS BIGINT);
    DECLARE @Success   BIT    = CASE WHEN LOWER(COALESCE(JSON_VALUE(@JsonData,'$.success'),'true')) IN ('true','1')
                                     THEN 1 ELSE 0 END;

    IF @ClientId IS NULL OR @CommandId IS NULL
        RETURN;

    IF @Success = 1
        UPDATE dbo.mtbl_AgentDevices
        SET AppliedScreenshotSeconds = PendingScreenshotSeconds,
            PendingCommandId = NULL,
            PendingScreenshotSeconds = NULL,
            LastSeen = SYSUTCDATETIME()
        WHERE ClientID = @ClientId AND PendingCommandId = @CommandId;
END
GO

PRINT 'agent_commands.sql applied.';
GO

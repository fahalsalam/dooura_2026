USE [db_Dooura];
GO
/* List Windows-login → employee mappings for a tenant (optionally only the
   unmapped/pending ones), with the resolved user's name/email for the UI. */
CREATE OR ALTER PROCEDURE dbo.SP_Agent_Mappings
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @OnlyUnmapped BIT = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.onlyUnmapped') AS BIT), 0);

    SELECT m.MapId, m.WindowsLogin, m.UserId,
           u.UserName, u.Email,
           m.CreatedAt, m.UpdatedAt
    FROM dbo.mtbl_AgentUserMap m
    LEFT JOIN dbo.mtbl_UsersMaster u ON u.ClientID = m.ClientID AND u.UserId = m.UserId
    WHERE m.ClientID = @ClientId
      AND (@OnlyUnmapped = 0 OR m.UserId IS NULL)
    ORDER BY CASE WHEN m.UserId IS NULL THEN 0 ELSE 1 END, m.WindowsLogin;
END
GO

/* Devices (PCs) that have reported for a tenant. */
CREATE OR ALTER PROCEDURE dbo.SP_Agent_Devices
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    SELECT DeviceId, MachineId, Hostname, FirstSeen, LastSeen
    FROM dbo.mtbl_AgentDevices
    WHERE ClientID = @ClientId
    ORDER BY LastSeen DESC;
END
GO
PRINT 'agent_admin.sql applied.';
GO

USE [db_Dooura];
GO
/* ============================================================================
   Agent download: the key a company's agents enrol with.
     • SP_Agent_EnrollmentKey   returns the company's active key, creating one the first time
   @JsonData = { clientId }. The portal puts this key in the installer's file name
   (DoouraAgentSetup-v1.0.16__<key>.exe); the installer reads it from there, so the
   key is made of letters and digits only. Safe to re-run. Run after agent_integration.sql.
   ============================================================================ */
CREATE OR ALTER PROCEDURE dbo.SP_Agent_EnrollmentKey
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @ClientId BIGINT = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @Key NVARCHAR(128);
    IF @ClientId IS NULL BEGIN SELECT CAST(NULL AS NVARCHAR(128)) AS AgentKey WHERE 1=0; RETURN; END

    BEGIN TRAN;
    SELECT TOP 1 @Key = AgentKey FROM dbo.mtbl_AgentEnrollment WITH (UPDLOCK, HOLDLOCK)
    WHERE ClientID=@ClientId AND IsActive=1 ORDER BY EnrollmentId;
    IF @Key IS NULL
    BEGIN
        -- 160 random bits as 40 hex characters.
        SET @Key = N'DK' + CONVERT(NVARCHAR(40), CRYPT_GEN_RANDOM(20), 2);
        INSERT dbo.mtbl_AgentEnrollment (ClientID, AgentKey, IsActive) VALUES (@ClientId, @Key, 1);
    END
    COMMIT;
    SELECT @Key AS AgentKey;
END
GO
PRINT 'agent_download.sql applied.';
GO

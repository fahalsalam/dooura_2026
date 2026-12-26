USE [db_Dooura];
GO
/* Attach a stored image URL to an agent screenshot row (upsert by machine+source row).
   Called after the portal stores the uploaded bytes via IFileService. */
CREATE OR ALTER PROCEDURE dbo.SP_Agent_ScreenshotBlob
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;

    DECLARE @ClientId   BIGINT        = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @MachineId  NVARCHAR(64)  = JSON_VALUE(@JsonData,'$.machineId');
    DECLARE @SourceRow  BIGINT        = TRY_CAST(JSON_VALUE(@JsonData,'$.sourceRowId') AS BIGINT);
    DECLARE @BlobUrl    NVARCHAR(2000)= JSON_VALUE(@JsonData,'$.blobUrl');
    DECLARE @Login      NVARCHAR(256) = JSON_VALUE(@JsonData,'$.userName');
    DECLARE @Width      INT           = TRY_CAST(JSON_VALUE(@JsonData,'$.width') AS INT);
    DECLARE @Height     INT           = TRY_CAST(JSON_VALUE(@JsonData,'$.height') AS INT);
    DECLARE @Format     NVARCHAR(16)  = JSON_VALUE(@JsonData,'$.imageFormat');
    DECLARE @Size       BIGINT        = TRY_CAST(JSON_VALUE(@JsonData,'$.imageSizeBytes') AS BIGINT);
    DECLARE @Caption    NVARCHAR(1000)= JSON_VALUE(@JsonData,'$.windowCaption');
    DECLARE @Context    NVARCHAR(32)  = JSON_VALUE(@JsonData,'$.captureContext');
    DECLARE @TaskId     NVARCHAR(64)  = JSON_VALUE(@JsonData,'$.taskId');
    DECLARE @TaskName   NVARCHAR(256) = JSON_VALUE(@JsonData,'$.taskName');
    DECLARE @EventTime  DATETIME2(7)  = TRY_CAST(JSON_VALUE(@JsonData,'$.eventTime') AS DATETIME2(7));

    IF @ClientId IS NULL OR @MachineId IS NULL OR @SourceRow IS NULL
    BEGIN SELECT 'ERROR' AS status, 'clientId, machineId, sourceRowId required' AS [message]; RETURN; END

    DECLARE @UserId INT = (SELECT UserId FROM dbo.mtbl_AgentUserMap
                           WHERE ClientID=@ClientId AND WindowsLogin=@Login);

    MERGE dbo.trntbl_AgentScreenshots AS t
    USING (SELECT @ClientId AS ClientID, @MachineId AS MachineId, @SourceRow AS SourceRowId) AS s
    ON t.ClientID=s.ClientID AND t.MachineId=s.MachineId AND t.SourceRowId=s.SourceRowId
    WHEN MATCHED THEN UPDATE SET
        BlobUrl=@BlobUrl,
        ImageSizeBytes=COALESCE(@Size, t.ImageSizeBytes),
        Width=COALESCE(@Width, t.Width), Height=COALESCE(@Height, t.Height),
        ImageFormat=COALESCE(@Format, t.ImageFormat),
        WindowCaption=COALESCE(@Caption, t.WindowCaption),
        CaptureContext=COALESCE(@Context, t.CaptureContext),
        TaskId=COALESCE(@TaskId, t.TaskId), TaskName=COALESCE(@TaskName, t.TaskName),
        EventTime=COALESCE(@EventTime, t.EventTime),
        UserId=COALESCE(t.UserId, @UserId), WindowsLogin=COALESCE(t.WindowsLogin, @Login)
    WHEN NOT MATCHED THEN INSERT
        (ClientID, MachineId, WindowsLogin, UserId, Width, Height, ImageFormat, BlobUrl,
         ImageSizeBytes, WindowCaption, CaptureContext, TaskId, TaskName, EventTime, SourceRowId)
        VALUES
        (@ClientId, @MachineId, @Login, @UserId, @Width, @Height, @Format, @BlobUrl,
         @Size, @Caption, @Context, @TaskId, @TaskName, @EventTime, @SourceRow);

    SELECT 'OK' AS status, 'stored' AS [message], @BlobUrl AS blobUrl;
END
GO
PRINT 'agent_screenshot_blob.sql applied.';
GO

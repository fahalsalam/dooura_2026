USE [db_Dooura];
GO
/* ============================================================================
   Company dashboard: read models over the monitoring agent's activity.
     • SP_Agent_DailyActivity   active time per local day, split by task timer
     • SP_Agent_TopApps         applications by active time, with their icon
     • mtbl_AgentAppIcons       one icon per program, uploaded by the agent
     • SP_Agent_AppIconKeys     programs the tenant already has an icon for
     • SP_Agent_AppIconSave     store (or replace) one program's icon
   Times from the agent are UTC; range is [fromUtc, toUtc). Safe to re-run.
   Run after agent_task_report.sql (uses its indexes).
   ============================================================================ */

/* A program's icon as the agent read it from the .exe: a small PNG kept as base64 text.
   ExeKey is the executable file name in lower case, the same value activity rows carry. */
IF OBJECT_ID(N'dbo.mtbl_AgentAppIcons', N'U') IS NULL
    CREATE TABLE dbo.mtbl_AgentAppIcons (
        ClientID   BIGINT        NOT NULL,
        ExeKey     NVARCHAR(260) NOT NULL,
        IconBase64 VARCHAR(MAX)  NOT NULL,
        UpdatedAt  DATETIME2(3)  NOT NULL CONSTRAINT DF_mtbl_AgentAppIcons_UpdatedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_mtbl_AgentAppIcons PRIMARY KEY (ClientID, ExeKey)
    );
GO

CREATE OR ALTER PROCEDURE dbo.SP_Agent_AppIconKeys
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    SELECT ExeKey FROM dbo.mtbl_AgentAppIcons WHERE ClientID=@ClientId ORDER BY ExeKey;
END
GO

CREATE OR ALTER PROCEDURE dbo.SP_Agent_AppIconSave
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT      = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @ExeKey NVARCHAR(260) = LOWER(LTRIM(RTRIM(JSON_VALUE(@JsonData,'$.exeKey'))));
    -- JSON_VALUE stops at 4000 characters; OPENJSON reads the whole image.
    DECLARE @Icon VARCHAR(MAX)    = (SELECT iconBase64 FROM OPENJSON(@JsonData) WITH (iconBase64 VARCHAR(MAX) '$.iconBase64'));
    IF @ClientId IS NULL OR ISNULL(@ExeKey,N'')=N'' OR ISNULL(@Icon,'')='' RETURN;

    UPDATE dbo.mtbl_AgentAppIcons SET IconBase64=@Icon, UpdatedAt=SYSUTCDATETIME()
    WHERE ClientID=@ClientId AND ExeKey=@ExeKey;
    IF @@ROWCOUNT=0
        INSERT dbo.mtbl_AgentAppIcons (ClientID, ExeKey, IconBase64) VALUES (@ClientId, @ExeKey, @Icon);
END
GO

/* tzOffsetMinutes is the caller's offset from UTC (India = 330), so days match what the user sees. */
CREATE OR ALTER PROCEDURE dbo.SP_Agent_DailyActivity
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT   = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));
    DECLARE @Tz   INT          = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.tzOffsetMinutes') AS INT), 0);

    SELECT CAST(CAST(DATEADD(MINUTE, @Tz, StartTime) AS DATE) AS DATETIME2(0)) AS [Day],
           SUM(CASE WHEN NULLIF(TaskId,'') IS NOT NULL THEN UsageSeconds ELSE 0 END) AS TaskSeconds,
           SUM(CASE WHEN NULLIF(TaskId,'') IS NULL     THEN UsageSeconds ELSE 0 END) AS NoTaskSeconds,
           COUNT(DISTINCT COALESCE(CAST(UserId AS NVARCHAR(20)), N'l:' + ISNULL(WindowsLogin, N''))) AS People
    FROM dbo.trntbl_AgentActivity
    WHERE ClientID=@ClientId AND StartTime>=@From AND StartTime<@To AND ISNULL(UsageSeconds,0)>0
    GROUP BY CAST(DATEADD(MINUTE, @Tz, StartTime) AS DATE)
    ORDER BY [Day];
END
GO

CREATE OR ALTER PROCEDURE dbo.SP_Agent_TopApps
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT   = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));
    DECLARE @Top  INT          = ISNULL(TRY_CAST(JSON_VALUE(@JsonData,'$.top') AS INT), 6);

    ;WITH a AS (
        SELECT TOP (@Top)
               COALESCE(NULLIF(LTRIM(RTRIM(ApplicationName)),''), NULLIF(LTRIM(RTRIM(ExecutableName)),''), N'Unknown') AS ApplicationName,
               MAX(LOWER(LTRIM(RTRIM(ExecutableName)))) AS ExeKey,
               SUM(UsageSeconds) AS ActiveSeconds,
               COUNT(DISTINCT COALESCE(CAST(UserId AS NVARCHAR(20)), N'l:' + ISNULL(WindowsLogin, N''))) AS People
        FROM dbo.trntbl_AgentActivity
        WHERE ClientID=@ClientId AND StartTime>=@From AND StartTime<@To AND ISNULL(UsageSeconds,0)>0
        GROUP BY COALESCE(NULLIF(LTRIM(RTRIM(ApplicationName)),''), NULLIF(LTRIM(RTRIM(ExecutableName)),''), N'Unknown')
        ORDER BY SUM(UsageSeconds) DESC
    )
    SELECT a.ApplicationName, a.ActiveSeconds, a.People, i.IconBase64
    FROM a
    LEFT JOIN dbo.mtbl_AgentAppIcons i ON i.ClientID=@ClientId AND i.ExeKey=a.ExeKey
    ORDER BY a.ActiveSeconds DESC;
END
GO
PRINT 'company_dashboard.sql applied.';
GO

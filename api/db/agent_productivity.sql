USE [db_Dooura];
GO
/* ============================================================================
   Productivity: how the company's active time is rated, and the rules that rate it.
     • SP_Agent_ProductivityPeople      one line per person with their department and teams
     • SP_Agent_ProductivityCategories  every category with its rule counts and time in the period
     • SP_Agent_ProductivityTasks       rated time per task, with the task's project; one line for time with no task
     • SP_Agent_RulesList               every rule of the company
     • SP_Agent_CategorySave / Delete   add, change or remove a category
     • SP_Agent_RuleSave / Delete       put a program or website in a category, or take it out
   Reports take @JsonData = { clientId, fromUtc, toUtc }; range is [fromUtc, toUtc), times UTC.
   Save and delete procedures return one row: Ok, Message, Id. Safe to re-run.
   Run after agent_apps.sql.
   ============================================================================ */
CREATE OR ALTER PROCEDURE dbo.SP_Agent_ProductivityPeople
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT   = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));

    -- A login linked to an employee after its rows arrived still counts for that employee.
    ;WITH act AS (
        SELECT COALESCE(a.UserId, m.UserId) AS UserId,
               CASE WHEN COALESCE(a.UserId, m.UserId) IS NULL THEN ISNULL(a.WindowsLogin,N'') ELSE N'' END AS LoginKey,
               SUM(a.UsageSeconds) AS ActiveSeconds,
               SUM(CASE WHEN a.Rating=2 THEN a.UsageSeconds ELSE 0 END) AS ProductiveSeconds,
               SUM(CASE WHEN a.Rating=1 THEN a.UsageSeconds ELSE 0 END) AS NeutralSeconds,
               SUM(CASE WHEN a.Rating=0 THEN a.UsageSeconds ELSE 0 END) AS UnproductiveSeconds,
               SUM(CASE WHEN a.CategoryId IS NULL THEN a.UsageSeconds ELSE 0 END) AS UncategorizedSeconds
        FROM dbo.VW_AgentActivityRated a
        LEFT JOIN dbo.mtbl_AgentUserMap m ON m.ClientID=a.ClientID AND m.WindowsLogin=a.WindowsLogin
        WHERE a.ClientID=@ClientId AND a.StartTime>=@From AND a.StartTime<@To AND ISNULL(a.UsageSeconds,0)>0
        GROUP BY COALESCE(a.UserId, m.UserId), CASE WHEN COALESCE(a.UserId, m.UserId) IS NULL THEN ISNULL(a.WindowsLogin,N'') ELSE N'' END
    )
    SELECT act.UserId, u.UserName, NULLIF(act.LoginKey,N'') AS WindowsLogin,
           NULLIF(LTRIM(RTRIM(JSON_VALUE(CASE WHEN ISJSON(u.UserDetailsJson)=1 THEN u.UserDetailsJson END, N'$.department'))),N'') AS Department,
           -- Team names joined with "|"; a person can be in several.
           (SELECT STRING_AGG(CAST(t.TeamName AS NVARCHAR(MAX)), N'|')
            FROM dbo.mtbl_TeamsMaster t
            WHERE t.ClientID=@ClientId AND t.IsActive=1 AND act.UserId IS NOT NULL
              AND EXISTS (SELECT 1 FROM OPENJSON(CASE WHEN ISJSON(t.TeamDetailsJson)=1 THEN t.TeamDetailsJson ELSE N'{}' END, '$.memberIds') j
                          WHERE TRY_CAST(j.[value] AS INT)=act.UserId)) AS Teams,
           act.ActiveSeconds, act.ProductiveSeconds, act.NeutralSeconds, act.UnproductiveSeconds, act.UncategorizedSeconds
    FROM act
    LEFT JOIN dbo.mtbl_UsersMaster u ON u.ClientID=@ClientId AND u.UserId=act.UserId
    ORDER BY act.ActiveSeconds DESC;
END
GO

CREATE OR ALTER PROCEDURE dbo.SP_Agent_ProductivityCategories
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT   = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));

    SELECT c.CategoryId, c.Name, CAST(c.Rating AS INT) AS Rating, c.Color, c.IsSystem,
           (SELECT COUNT(*) FROM dbo.mtbl_AgentAppRules r WHERE r.CategoryId=c.CategoryId AND r.MatchType=0) AS AppRules,
           (SELECT COUNT(*) FROM dbo.mtbl_AgentAppRules r WHERE r.CategoryId=c.CategoryId AND r.MatchType=1) AS SiteRules,
           ISNULL(x.ActiveSeconds,0) AS ActiveSeconds, ISNULL(x.Apps,0) AS Apps
    FROM dbo.mtbl_AgentAppCategories c
    LEFT JOIN (SELECT a.CategoryId, SUM(a.UsageSeconds) AS ActiveSeconds, COUNT(DISTINCT LOWER(LTRIM(RTRIM(a.ExecutableName)))) AS Apps
               FROM dbo.VW_AgentActivityRated a
               WHERE a.ClientID=@ClientId AND a.StartTime>=@From AND a.StartTime<@To AND ISNULL(a.UsageSeconds,0)>0 AND a.CategoryId IS NOT NULL
               GROUP BY a.CategoryId) x ON x.CategoryId=c.CategoryId
    WHERE c.ClientID=@ClientId
    ORDER BY c.Rating DESC, c.Name;
END
GO

CREATE OR ALTER PROCEDURE dbo.SP_Agent_RulesList
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    SELECT r.RuleId, r.CategoryId, CAST(r.MatchType AS INT) AS MatchType, r.Pattern, r.IsSystem
    FROM dbo.mtbl_AgentAppRules r
    WHERE r.ClientID=@ClientId
    ORDER BY r.MatchType, r.Pattern;
END
GO

/* @JsonData = { clientId, categoryId (omit to add), name, rating, color } */
CREATE OR ALTER PROCEDURE dbo.SP_Agent_CategorySave
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @Id INT          = TRY_CAST(JSON_VALUE(@JsonData,'$.categoryId') AS INT);
    DECLARE @Name NVARCHAR(100) = LEFT(LTRIM(RTRIM(ISNULL(JSON_VALUE(@JsonData,'$.name'),N''))),100);
    DECLARE @Rating INT      = TRY_CAST(JSON_VALUE(@JsonData,'$.rating') AS INT);
    DECLARE @Color VARCHAR(9) = LEFT(ISNULL(JSON_VALUE(@JsonData,'$.color'),'#9ca3af'),9);

    IF @ClientId IS NULL OR @Name=N'' OR @Rating IS NULL OR @Rating NOT IN (0,1,2)
    BEGIN SELECT CAST(0 AS BIT) AS Ok, N'A name and a rating are required.' AS [Message], @Id AS Id; RETURN; END
    IF EXISTS (SELECT 1 FROM dbo.mtbl_AgentAppCategories WHERE ClientID=@ClientId AND Name=@Name AND (@Id IS NULL OR CategoryId<>@Id))
    BEGIN SELECT CAST(0 AS BIT) AS Ok, N'A category with this name already exists.' AS [Message], @Id AS Id; RETURN; END

    IF @Id IS NULL
    BEGIN
        INSERT dbo.mtbl_AgentAppCategories (ClientID, Name, Rating, Color, Icon, IsSystem) VALUES (@ClientId, @Name, @Rating, @Color, 'tag', 0);
        SET @Id = SCOPE_IDENTITY();
    END
    ELSE
    BEGIN
        UPDATE dbo.mtbl_AgentAppCategories SET Name=@Name, Rating=@Rating, Color=@Color WHERE CategoryId=@Id AND ClientID=@ClientId;
        IF @@ROWCOUNT=0
        BEGIN SELECT CAST(0 AS BIT) AS Ok, N'This category no longer exists.' AS [Message], @Id AS Id; RETURN; END
    END
    SELECT CAST(1 AS BIT) AS Ok, CAST(NULL AS NVARCHAR(200)) AS [Message], @Id AS Id;
END
GO

/* Removes a category and its rules; what they covered goes back to "no rule yet". @JsonData = { clientId, categoryId } */
CREATE OR ALTER PROCEDURE dbo.SP_Agent_CategoryDelete
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @ClientId BIGINT = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @Id INT          = TRY_CAST(JSON_VALUE(@JsonData,'$.categoryId') AS INT);
    IF NOT EXISTS (SELECT 1 FROM dbo.mtbl_AgentAppCategories WHERE CategoryId=@Id AND ClientID=@ClientId)
    BEGIN SELECT CAST(0 AS BIT) AS Ok, N'This category no longer exists.' AS [Message], @Id AS Id; RETURN; END
    BEGIN TRAN;
    DELETE dbo.mtbl_AgentAppRules WHERE CategoryId=@Id AND ClientID=@ClientId;
    DELETE dbo.mtbl_AgentAppCategories WHERE CategoryId=@Id AND ClientID=@ClientId;
    COMMIT;
    SELECT CAST(1 AS BIT) AS Ok, CAST(NULL AS NVARCHAR(200)) AS [Message], @Id AS Id;
END
GO

/* Puts a program (matchType 0, executable file name) or website (matchType 1, domain) in a category.
   One rule per program or website: saving it again moves it. @JsonData = { clientId, matchType, pattern, categoryId } */
CREATE OR ALTER PROCEDURE dbo.SP_Agent_RuleSave
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @ClientId BIGINT = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @MatchType INT   = TRY_CAST(JSON_VALUE(@JsonData,'$.matchType') AS INT);
    DECLARE @Pattern NVARCHAR(260) = LOWER(LEFT(LTRIM(RTRIM(ISNULL(JSON_VALUE(@JsonData,'$.pattern'),N''))),260));
    DECLARE @CategoryId INT  = TRY_CAST(JSON_VALUE(@JsonData,'$.categoryId') AS INT);
    DECLARE @Id INT;

    IF @ClientId IS NULL OR @Pattern=N'' OR @MatchType IS NULL OR @MatchType NOT IN (0,1)
    BEGIN SELECT CAST(0 AS BIT) AS Ok, N'A program or website name is required.' AS [Message], @Id AS Id; RETURN; END
    IF NOT EXISTS (SELECT 1 FROM dbo.mtbl_AgentAppCategories WHERE CategoryId=@CategoryId AND ClientID=@ClientId)
    BEGIN SELECT CAST(0 AS BIT) AS Ok, N'This category no longer exists.' AS [Message], @Id AS Id; RETURN; END

    BEGIN TRAN;
    UPDATE dbo.mtbl_AgentAppRules WITH (UPDLOCK, HOLDLOCK) SET CategoryId=@CategoryId, IsSystem=0, @Id=RuleId
    WHERE ClientID=@ClientId AND MatchType=@MatchType AND Pattern=@Pattern;
    IF @Id IS NULL
    BEGIN
        INSERT dbo.mtbl_AgentAppRules (ClientID, CategoryId, MatchType, Pattern, IsSystem) VALUES (@ClientId, @CategoryId, @MatchType, @Pattern, 0);
        SET @Id = SCOPE_IDENTITY();
    END
    COMMIT;
    SELECT CAST(1 AS BIT) AS Ok, CAST(NULL AS NVARCHAR(200)) AS [Message], @Id AS Id;
END
GO

/* @JsonData = { clientId, ruleId } */
CREATE OR ALTER PROCEDURE dbo.SP_Agent_RuleDelete
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @Id INT          = TRY_CAST(JSON_VALUE(@JsonData,'$.ruleId') AS INT);
    DELETE dbo.mtbl_AgentAppRules WHERE RuleId=@Id AND ClientID=@ClientId;
    SELECT CAST(1 AS BIT) AS Ok, CAST(NULL AS NVARCHAR(200)) AS [Message], @Id AS Id;
END
GO

/* Rated time per task. The agent stamps each activity record with the task whose timer was running;
   TaskId NULL is the time with no task running. */
CREATE OR ALTER PROCEDURE dbo.SP_Agent_ProductivityTasks
    @JsonData NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ClientId BIGINT   = TRY_CAST(JSON_VALUE(@JsonData,'$.clientId') AS BIGINT);
    DECLARE @From DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.fromUtc') AS DATETIME2(7));
    DECLARE @To   DATETIME2(7) = TRY_CAST(JSON_VALUE(@JsonData,'$.toUtc')   AS DATETIME2(7));

    ;WITH x AS (
        SELECT NULLIF(a.TaskId,'') AS TaskId, MAX(a.TaskName) AS TaskName,
               COUNT(DISTINCT COALESCE(CAST(COALESCE(a.UserId, m.UserId) AS NVARCHAR(20)), N'l:' + ISNULL(a.WindowsLogin,N''))) AS People,
               SUM(a.UsageSeconds) AS ActiveSeconds,
               SUM(CASE WHEN a.Rating=2 THEN a.UsageSeconds ELSE 0 END) AS ProductiveSeconds,
               SUM(CASE WHEN a.Rating=1 THEN a.UsageSeconds ELSE 0 END) AS NeutralSeconds,
               SUM(CASE WHEN a.Rating=0 THEN a.UsageSeconds ELSE 0 END) AS UnproductiveSeconds,
               SUM(CASE WHEN a.CategoryId IS NULL THEN a.UsageSeconds ELSE 0 END) AS UncategorizedSeconds
        FROM dbo.VW_AgentActivityRated a
        LEFT JOIN dbo.mtbl_AgentUserMap m ON m.ClientID=a.ClientID AND m.WindowsLogin=a.WindowsLogin
        WHERE a.ClientID=@ClientId AND a.StartTime>=@From AND a.StartTime<@To AND ISNULL(a.UsageSeconds,0)>0
        GROUP BY NULLIF(a.TaskId,'')
    )
    SELECT x.TaskId, COALESCE(t.Title, x.TaskName) AS TaskName, t.ProjectID AS ProjectId, p.ProjectName, x.People,
           x.ActiveSeconds, x.ProductiveSeconds, x.NeutralSeconds, x.UnproductiveSeconds, x.UncategorizedSeconds
    FROM x
    OUTER APPLY (SELECT TOP 1 tm.Title, tm.ProjectID FROM dbo.trntbl_TaskManagement tm
                 WHERE tm.ClientID=@ClientId AND tm.TaskID=TRY_CAST(x.TaskId AS INT)) t
    LEFT JOIN dbo.mtbl_ProjectMaster p ON p.ClientID=@ClientId AND p.ProjectID=t.ProjectID
    ORDER BY CASE WHEN x.TaskId IS NULL THEN 1 ELSE 0 END, x.ActiveSeconds DESC;
END
GO

PRINT 'agent_productivity.sql applied.';
GO

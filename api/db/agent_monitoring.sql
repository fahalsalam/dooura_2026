USE [db_Dooura];
GO
/* ============================================================================
   Agent monitoring: proper tables for what the agent sends besides app activity,
   and the productivity rules that rate it.
     • trntbl_AgentIdle          idle and away periods per PC
     • trntbl_AgentWebHistory    pages visited (browser history)
     • trntbl_AgentWebEvents     page views with time spent (browser extension)
     • trntbl_AgentSearches      search-engine queries
     • SP_Agent_ImportRaw        moves new rows from trntbl_AgentRawSync into them
     • mtbl_AgentAppCategories   productivity categories per company
     • mtbl_AgentAppRules        which program or website belongs to which category
     • SP_Agent_SeedProductivity gives a company the default categories and rules
     • VW_AgentActivityRated     app activity with its category and rating
   The agent keeps posting these tables to /api/sync as before; SP_Agent_Sync stores
   them raw and the API then runs SP_Agent_ImportRaw. Times are UTC. Safe to re-run.
   Run after agent_integration.sql.
   ============================================================================ */

IF OBJECT_ID(N'dbo.trntbl_AgentIdle', N'U') IS NULL
    CREATE TABLE dbo.trntbl_AgentIdle (
        IdleId       BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_trntbl_AgentIdle PRIMARY KEY,
        ClientID     BIGINT        NOT NULL,
        MachineId    NVARCHAR(64)  NOT NULL,
        SourceRowId  BIGINT        NOT NULL,
        WindowsLogin NVARCHAR(256) NULL,
        IdleStart    DATETIME2(3)  NOT NULL,
        IdleEnd      DATETIME2(3)  NULL,
        IdleSeconds  FLOAT         NOT NULL,
        -- UserInactive = no keyboard or mouse; SessionDisconnected / MonitorOff = away from the PC.
        IdleType     NVARCHAR(32)  NOT NULL,
        CONSTRAINT UQ_trntbl_AgentIdle UNIQUE (ClientID, MachineId, SourceRowId),
        INDEX IX_trntbl_AgentIdle_Start (ClientID, IdleStart)
    );
IF OBJECT_ID(N'dbo.trntbl_AgentWebHistory', N'U') IS NULL
    CREATE TABLE dbo.trntbl_AgentWebHistory (
        WebId        BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_trntbl_AgentWebHistory PRIMARY KEY,
        ClientID     BIGINT         NOT NULL,
        MachineId    NVARCHAR(64)   NOT NULL,
        SourceRowId  BIGINT         NOT NULL,
        WindowsLogin NVARCHAR(256)  NULL,
        Browser      NVARCHAR(64)   NULL,
        Url          NVARCHAR(2000) NULL,
        Title        NVARCHAR(1000) NULL,
        Domain       NVARCHAR(255)  NULL,
        VisitCount   INT            NOT NULL,
        VisitedAt    DATETIME2(3)   NOT NULL,
        CONSTRAINT UQ_trntbl_AgentWebHistory UNIQUE (ClientID, MachineId, SourceRowId),
        INDEX IX_trntbl_AgentWebHistory_At (ClientID, VisitedAt)
    );
IF OBJECT_ID(N'dbo.trntbl_AgentWebEvents', N'U') IS NULL
    CREATE TABLE dbo.trntbl_AgentWebEvents (
        EventId      BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_trntbl_AgentWebEvents PRIMARY KEY,
        ClientID     BIGINT         NOT NULL,
        MachineId    NVARCHAR(64)   NOT NULL,
        SourceRowId  BIGINT         NOT NULL,
        WindowsLogin NVARCHAR(256)  NULL,
        EventType    NVARCHAR(64)   NULL,
        Browser      NVARCHAR(64)   NULL,
        Url          NVARCHAR(2000) NULL,
        Domain       NVARCHAR(255)  NULL,
        PageTitle    NVARCHAR(1000) NULL,
        DurationMs   BIGINT         NULL,
        IdleState    NVARCHAR(32)   NULL,
        EventAt      DATETIME2(3)   NOT NULL,
        CONSTRAINT UQ_trntbl_AgentWebEvents UNIQUE (ClientID, MachineId, SourceRowId),
        INDEX IX_trntbl_AgentWebEvents_At (ClientID, EventAt)
    );
IF OBJECT_ID(N'dbo.trntbl_AgentSearches', N'U') IS NULL
    CREATE TABLE dbo.trntbl_AgentSearches (
        SearchId     BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_trntbl_AgentSearches PRIMARY KEY,
        ClientID     BIGINT         NOT NULL,
        MachineId    NVARCHAR(64)   NOT NULL,
        SourceRowId  BIGINT         NOT NULL,
        WindowsLogin NVARCHAR(256)  NULL,
        SearchEngine NVARCHAR(64)   NULL,
        Query        NVARCHAR(1000) NULL,
        Browser      NVARCHAR(64)   NULL,
        Url          NVARCHAR(2000) NULL,
        SearchedAt   DATETIME2(3)   NOT NULL,
        CONSTRAINT UQ_trntbl_AgentSearches UNIQUE (ClientID, MachineId, SourceRowId),
        INDEX IX_trntbl_AgentSearches_At (ClientID, SearchedAt)
    );
-- How far each company's raw rows have been imported, per source table.
IF OBJECT_ID(N'dbo.mtbl_AgentImportState', N'U') IS NULL
    CREATE TABLE dbo.mtbl_AgentImportState (
        ClientID  BIGINT        NOT NULL,
        TableName NVARCHAR(128) NOT NULL,
        LastRawId BIGINT        NOT NULL,
        CONSTRAINT PK_mtbl_AgentImportState PRIMARY KEY (ClientID, TableName)
    );
IF OBJECT_ID(N'dbo.mtbl_AgentAppCategories', N'U') IS NULL
    CREATE TABLE dbo.mtbl_AgentAppCategories (
        CategoryId INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_mtbl_AgentAppCategories PRIMARY KEY,
        ClientID   BIGINT        NOT NULL,
        Name       NVARCHAR(100) NOT NULL,
        Rating     TINYINT       NOT NULL, -- 0 unproductive, 1 neutral, 2 productive
        Color      VARCHAR(9)    NOT NULL,
        Icon       VARCHAR(40)   NOT NULL,
        IsSystem   BIT           NOT NULL CONSTRAINT DF_mtbl_AgentAppCategories_IsSystem DEFAULT 0,
        CONSTRAINT UQ_mtbl_AgentAppCategories UNIQUE (ClientID, Name),
        CONSTRAINT CK_mtbl_AgentAppCategories_Rating CHECK (Rating IN (0,1,2))
    );
IF OBJECT_ID(N'dbo.mtbl_AgentAppRules', N'U') IS NULL
    CREATE TABLE dbo.mtbl_AgentAppRules (
        RuleId     INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_mtbl_AgentAppRules PRIMARY KEY,
        ClientID   BIGINT        NOT NULL,
        CategoryId INT           NOT NULL CONSTRAINT FK_mtbl_AgentAppRules_Category REFERENCES dbo.mtbl_AgentAppCategories (CategoryId),
        MatchType  TINYINT       NOT NULL, -- 0 executable file name, 1 website domain
        Pattern    NVARCHAR(260) NOT NULL, -- lower case
        IsSystem   BIT           NOT NULL CONSTRAINT DF_mtbl_AgentAppRules_IsSystem DEFAULT 0,
        CONSTRAINT UQ_mtbl_AgentAppRules UNIQUE (ClientID, MatchType, Pattern),
        CONSTRAINT CK_mtbl_AgentAppRules_MatchType CHECK (MatchType IN (0,1))
    );
GO

/* The same defaults the agent's own dashboard ships with. Does nothing once a company has categories,
   so its own edits are never overwritten. */
CREATE OR ALTER PROCEDURE dbo.SP_Agent_SeedProductivity
    @ClientID BIGINT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF @ClientID IS NULL OR EXISTS (SELECT 1 FROM dbo.mtbl_AgentAppCategories WHERE ClientID=@ClientID) RETURN;

    BEGIN TRAN;
    INSERT dbo.mtbl_AgentAppCategories (ClientID, Name, Rating, Color, Icon, IsSystem)
    SELECT @ClientID, v.Name, v.Rating, v.Color, v.Icon, 1
    FROM (VALUES
            (N'Productivity', 2, '#10b981', 'briefcase'),
            (N'Development', 2, '#3b82f6', 'code'),
            (N'Communication', 2, '#06b6d4', 'message-circle'),
            (N'Business Tools', 2, '#6366f1', 'building-2'),
            (N'Design', 2, '#8b5cf6', 'palette'),
            (N'Social Media', 0, '#f43f5e', 'users'),
            (N'Streaming', 0, '#ec4899', 'monitor-play'),
            (N'Gaming', 0, '#ef4444', 'gamepad-2'),
            (N'Entertainment', 0, '#f59e0b', 'play-circle'),
            (N'News', 1, '#64748b', 'newspaper'),
            (N'Shopping', 1, '#f97316', 'shopping-cart'),
            (N'Utility', 1, '#94a3b8', 'wrench'),
            (N'Browsers', 1, '#0ea5e9', 'globe'),
            (N'Uncategorized', 1, '#9ca3af', 'help-circle')
         ) v (Name, Rating, Color, Icon);

    INSERT dbo.mtbl_AgentAppRules (ClientID, CategoryId, MatchType, Pattern, IsSystem)
    SELECT @ClientID, c.CategoryId, v.MatchType, v.Pattern, 1
    FROM (VALUES
            (N'Productivity', 0, N'winword.exe'), (N'Productivity', 0, N'excel.exe'), (N'Productivity', 0, N'powerpnt.exe'), (N'Productivity', 0, N'onenote.exe'),
            (N'Productivity', 0, N'outlook.exe'), (N'Productivity', 0, N'msaccess.exe'), (N'Productivity', 0, N'wps.exe'), (N'Productivity', 0, N'acrord32.exe'),
            (N'Productivity', 0, N'acrobat.exe'), (N'Productivity', 1, N'docs.google.com'), (N'Productivity', 1, N'sheets.google.com'), (N'Productivity', 1, N'slides.google.com'),
            (N'Productivity', 1, N'notion.so'), (N'Productivity', 1, N'evernote.com'), (N'Productivity', 1, N'office.com'), (N'Productivity', 1, N'onedrive.live.com'),
            (N'Development', 0, N'code.exe'), (N'Development', 0, N'devenv.exe'), (N'Development', 0, N'idea64.exe'), (N'Development', 0, N'pycharm64.exe'),
            (N'Development', 0, N'rider64.exe'), (N'Development', 0, N'webstorm64.exe'), (N'Development', 0, N'goland64.exe'), (N'Development', 0, N'clion64.exe'),
            (N'Development', 0, N'sublime_text.exe'), (N'Development', 0, N'notepad++.exe'), (N'Development', 0, N'windowsterminal.exe'), (N'Development', 0, N'powershell.exe'),
            (N'Development', 0, N'pwsh.exe'), (N'Development', 0, N'cmd.exe'), (N'Development', 0, N'wsl.exe'), (N'Development', 0, N'postman.exe'),
            (N'Development', 0, N'insomnia.exe'), (N'Development', 1, N'github.com'), (N'Development', 1, N'gitlab.com'), (N'Development', 1, N'bitbucket.org'),
            (N'Development', 1, N'stackoverflow.com'), (N'Development', 1, N'stackexchange.com'), (N'Development', 1, N'developer.mozilla.org'), (N'Development', 1, N'npmjs.com'),
            (N'Development', 1, N'pypi.org'), (N'Development', 1, N'docker.com'), (N'Development', 1, N'kubernetes.io'), (N'Communication', 0, N'teams.exe'),
            (N'Communication', 0, N'ms-teams.exe'), (N'Communication', 0, N'slack.exe'), (N'Communication', 0, N'zoom.exe'), (N'Communication', 0, N'webexmta.exe'),
            (N'Communication', 0, N'gotomeeting.exe'), (N'Communication', 0, N'skype.exe'), (N'Communication', 1, N'meet.google.com'), (N'Communication', 1, N'teams.microsoft.com'),
            (N'Communication', 1, N'slack.com'), (N'Communication', 1, N'zoom.us'), (N'Communication', 1, N'mail.google.com'), (N'Communication', 1, N'outlook.live.com'),
            (N'Communication', 1, N'outlook.office.com'), (N'Business Tools', 1, N'salesforce.com'), (N'Business Tools', 1, N'hubspot.com'), (N'Business Tools', 1, N'atlassian.net'),
            (N'Business Tools', 1, N'jira.com'), (N'Business Tools', 1, N'asana.com'), (N'Business Tools', 1, N'trello.com'), (N'Business Tools', 1, N'monday.com'),
            (N'Business Tools', 1, N'clickup.com'), (N'Business Tools', 1, N'zoho.com'), (N'Business Tools', 1, N'dooura.com'), (N'Design', 0, N'photoshop.exe'),
            (N'Design', 0, N'illustrator.exe'), (N'Design', 0, N'figma.exe'), (N'Design', 0, N'adobexd.exe'), (N'Design', 0, N'blender.exe'),
            (N'Design', 1, N'figma.com'), (N'Design', 1, N'canva.com'), (N'Design', 1, N'sketch.com'), (N'Social Media', 0, N'discord.exe'),
            (N'Social Media', 1, N'facebook.com'), (N'Social Media', 1, N'instagram.com'), (N'Social Media', 1, N'twitter.com'), (N'Social Media', 1, N'x.com'),
            (N'Social Media', 1, N'linkedin.com'), (N'Social Media', 1, N'reddit.com'), (N'Social Media', 1, N'tiktok.com'), (N'Social Media', 1, N'pinterest.com'),
            (N'Social Media', 1, N'snapchat.com'), (N'Social Media', 1, N'tumblr.com'), (N'Social Media', 1, N'quora.com'), (N'Streaming', 0, N'spotify.exe'),
            (N'Streaming', 1, N'youtube.com'), (N'Streaming', 1, N'netflix.com'), (N'Streaming', 1, N'hulu.com'), (N'Streaming', 1, N'disneyplus.com'),
            (N'Streaming', 1, N'primevideo.com'), (N'Streaming', 1, N'twitch.tv'), (N'Streaming', 1, N'spotify.com'), (N'Streaming', 1, N'soundcloud.com'),
            (N'Gaming', 0, N'steam.exe'), (N'Gaming', 0, N'epicgameslauncher.exe'), (N'Gaming', 0, N'battle.net.exe'), (N'Gaming', 0, N'origin.exe'),
            (N'Gaming', 1, N'store.steampowered.com'), (N'Gaming', 1, N'epicgames.com'), (N'News', 1, N'cnn.com'), (N'News', 1, N'bbc.com'),
            (N'News', 1, N'nytimes.com'), (N'News', 1, N'theguardian.com'), (N'News', 1, N'reuters.com'), (N'News', 1, N'bloomberg.com'),
            (N'News', 1, N'news.google.com'), (N'News', 1, N'news.ycombinator.com'), (N'Shopping', 1, N'amazon.com'), (N'Shopping', 1, N'ebay.com'),
            (N'Shopping', 1, N'flipkart.com'), (N'Shopping', 1, N'walmart.com'), (N'Shopping', 1, N'aliexpress.com'), (N'Utility', 0, N'explorer.exe'),
            (N'Utility', 0, N'notepad.exe'), (N'Utility', 0, N'calc.exe'), (N'Utility', 0, N'snippingtool.exe'), (N'Utility', 0, N'mspaint.exe'),
            (N'Utility', 0, N'taskmgr.exe'), (N'Utility', 0, N'control.exe'), (N'Browsers', 0, N'chrome.exe'), (N'Browsers', 0, N'msedge.exe'),
            (N'Browsers', 0, N'firefox.exe'), (N'Browsers', 0, N'brave.exe'), (N'Browsers', 0, N'opera.exe'), (N'Browsers', 0, N'vivaldi.exe')
         ) v (Category, MatchType, Pattern)
    JOIN dbo.mtbl_AgentAppCategories c ON c.ClientID=@ClientID AND c.Name=v.Category;
    COMMIT;
END
GO

/* Moves raw rows that arrived since the last run into the typed tables. @ClientId NULL = every company.
   Idempotent: a row already imported is skipped, so it is safe to call after every sync and to re-run. */
CREATE OR ALTER PROCEDURE dbo.SP_Agent_ImportRaw
    @ClientId BIGINT = NULL
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @Max BIGINT = (SELECT MAX(RawId) FROM dbo.trntbl_AgentRawSync);
    DECLARE @Imported INT = 0;
    -- A company's first import also gives it the default productivity rules.
    IF @ClientId IS NOT NULL EXEC dbo.SP_Agent_SeedProductivity @ClientID = @ClientId;
    IF @Max IS NULL BEGIN SELECT 0 AS imported; RETURN; END

    BEGIN TRAN;

    INSERT INTO dbo.trntbl_AgentIdle (ClientID, MachineId, SourceRowId, WindowsLogin, IdleStart, IdleEnd, IdleSeconds, IdleType)
    SELECT r.ClientID, r.MachineId, r.SourceRowId, COALESCE(u.WindowsLogin, u2.WindowsLogin), p.IdleStart, p.IdleEnd, ISNULL(p.IdleDurationSeconds,0), ISNULL(NULLIF(p.IdleType,N''),N'UserInactive')
    FROM dbo.trntbl_AgentRawSync r
    LEFT JOIN dbo.mtbl_AgentImportState s ON s.ClientID=r.ClientID AND s.TableName=r.TableName
    CROSS APPLY OPENJSON(r.PayloadJson) WITH (IdleStart DATETIME2(3) '$.IdleStart', IdleEnd DATETIME2(3) '$.IdleEnd', IdleDurationSeconds FLOAT '$.IdleDurationSeconds', IdleType NVARCHAR(32) '$.IdleType') p
    -- These rows carry no login: take whoever was active on that PC at the time, else its latest user.
    OUTER APPLY (SELECT TOP 1 a.WindowsLogin FROM dbo.trntbl_AgentActivity a
                 WHERE a.ClientID=r.ClientID AND a.MachineId=r.MachineId AND a.StartTime<=DATEADD(MINUTE,5,p.IdleStart)
                 ORDER BY a.StartTime DESC) u
    OUTER APPLY (SELECT TOP 1 a.WindowsLogin FROM dbo.trntbl_AgentActivity a
                 WHERE u.WindowsLogin IS NULL AND a.ClientID=r.ClientID AND a.MachineId=r.MachineId
                 ORDER BY a.StartTime) u2
    WHERE r.TableName=N'SystemIdleLog' AND r.RawId>ISNULL(s.LastRawId,0) AND r.RawId<=@Max
      AND (@ClientId IS NULL OR r.ClientID=@ClientId) AND p.IdleStart IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM dbo.trntbl_AgentIdle t WHERE t.ClientID=r.ClientID AND t.MachineId=r.MachineId AND t.SourceRowId=r.SourceRowId);
    SET @Imported += @@ROWCOUNT;


    INSERT INTO dbo.trntbl_AgentWebHistory (ClientID, MachineId, SourceRowId, WindowsLogin, Browser, Url, Title, Domain, VisitCount, VisitedAt)
    SELECT r.ClientID, r.MachineId, r.SourceRowId, COALESCE(u.WindowsLogin, u2.WindowsLogin), p.Browser, p.Url, p.Title, LOWER(p.Domain), ISNULL(p.VisitCount,1), p.LastVisit
    FROM dbo.trntbl_AgentRawSync r
    LEFT JOIN dbo.mtbl_AgentImportState s ON s.ClientID=r.ClientID AND s.TableName=r.TableName
    CROSS APPLY OPENJSON(r.PayloadJson) WITH (Browser NVARCHAR(64) '$.Browser', Url NVARCHAR(2000) '$.Url', Title NVARCHAR(1000) '$.Title', Domain NVARCHAR(255) '$.Domain', VisitCount INT '$.VisitCount', LastVisit DATETIME2(3) '$.LastVisit') p
    -- These rows carry no login: take whoever was active on that PC at the time, else its latest user.
    OUTER APPLY (SELECT TOP 1 a.WindowsLogin FROM dbo.trntbl_AgentActivity a
                 WHERE a.ClientID=r.ClientID AND a.MachineId=r.MachineId AND a.StartTime<=DATEADD(MINUTE,5,p.LastVisit)
                 ORDER BY a.StartTime DESC) u
    OUTER APPLY (SELECT TOP 1 a.WindowsLogin FROM dbo.trntbl_AgentActivity a
                 WHERE u.WindowsLogin IS NULL AND a.ClientID=r.ClientID AND a.MachineId=r.MachineId
                 ORDER BY a.StartTime) u2
    WHERE r.TableName=N'BrowserHistory' AND r.RawId>ISNULL(s.LastRawId,0) AND r.RawId<=@Max
      AND (@ClientId IS NULL OR r.ClientID=@ClientId) AND p.LastVisit IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM dbo.trntbl_AgentWebHistory t WHERE t.ClientID=r.ClientID AND t.MachineId=r.MachineId AND t.SourceRowId=r.SourceRowId);
    SET @Imported += @@ROWCOUNT;


    INSERT INTO dbo.trntbl_AgentWebEvents (ClientID, MachineId, SourceRowId, WindowsLogin, EventType, Browser, Url, Domain, PageTitle, DurationMs, IdleState, EventAt)
    SELECT r.ClientID, r.MachineId, r.SourceRowId, COALESCE(u.WindowsLogin, u2.WindowsLogin), p.EventType, p.BrowserName, p.Url, LOWER(p.Domain), p.PageTitle, p.DurationMs, p.IdleState, p.EventTimestamp
    FROM dbo.trntbl_AgentRawSync r
    LEFT JOIN dbo.mtbl_AgentImportState s ON s.ClientID=r.ClientID AND s.TableName=r.TableName
    CROSS APPLY OPENJSON(r.PayloadJson) WITH (EventType NVARCHAR(64) '$.EventType', BrowserName NVARCHAR(64) '$.BrowserName', Url NVARCHAR(2000) '$.Url', Domain NVARCHAR(255) '$.Domain', PageTitle NVARCHAR(1000) '$.PageTitle', DurationMs BIGINT '$.DurationMs', IdleState NVARCHAR(32) '$.IdleState', EventTimestamp DATETIME2(3) '$.EventTimestamp') p
    -- These rows carry no login: take whoever was active on that PC at the time, else its latest user.
    OUTER APPLY (SELECT TOP 1 a.WindowsLogin FROM dbo.trntbl_AgentActivity a
                 WHERE a.ClientID=r.ClientID AND a.MachineId=r.MachineId AND a.StartTime<=DATEADD(MINUTE,5,p.EventTimestamp)
                 ORDER BY a.StartTime DESC) u
    OUTER APPLY (SELECT TOP 1 a.WindowsLogin FROM dbo.trntbl_AgentActivity a
                 WHERE u.WindowsLogin IS NULL AND a.ClientID=r.ClientID AND a.MachineId=r.MachineId
                 ORDER BY a.StartTime) u2
    WHERE r.TableName=N'BrowserEvents' AND r.RawId>ISNULL(s.LastRawId,0) AND r.RawId<=@Max
      AND (@ClientId IS NULL OR r.ClientID=@ClientId) AND p.EventTimestamp IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM dbo.trntbl_AgentWebEvents t WHERE t.ClientID=r.ClientID AND t.MachineId=r.MachineId AND t.SourceRowId=r.SourceRowId);
    SET @Imported += @@ROWCOUNT;


    INSERT INTO dbo.trntbl_AgentSearches (ClientID, MachineId, SourceRowId, WindowsLogin, SearchEngine, Query, Browser, Url, SearchedAt)
    SELECT r.ClientID, r.MachineId, r.SourceRowId, COALESCE(u.WindowsLogin, u2.WindowsLogin), p.SearchEngine, p.Query, p.Browser, p.Url, p.SearchTimestamp
    FROM dbo.trntbl_AgentRawSync r
    LEFT JOIN dbo.mtbl_AgentImportState s ON s.ClientID=r.ClientID AND s.TableName=r.TableName
    CROSS APPLY OPENJSON(r.PayloadJson) WITH (SearchEngine NVARCHAR(64) '$.SearchEngine', Query NVARCHAR(1000) '$.Query', Browser NVARCHAR(64) '$.Browser', Url NVARCHAR(2000) '$.Url', SearchTimestamp DATETIME2(3) '$.SearchTimestamp') p
    -- These rows carry no login: take whoever was active on that PC at the time, else its latest user.
    OUTER APPLY (SELECT TOP 1 a.WindowsLogin FROM dbo.trntbl_AgentActivity a
                 WHERE a.ClientID=r.ClientID AND a.MachineId=r.MachineId AND a.StartTime<=DATEADD(MINUTE,5,p.SearchTimestamp)
                 ORDER BY a.StartTime DESC) u
    OUTER APPLY (SELECT TOP 1 a.WindowsLogin FROM dbo.trntbl_AgentActivity a
                 WHERE u.WindowsLogin IS NULL AND a.ClientID=r.ClientID AND a.MachineId=r.MachineId
                 ORDER BY a.StartTime) u2
    WHERE r.TableName=N'SearchHistory' AND r.RawId>ISNULL(s.LastRawId,0) AND r.RawId<=@Max
      AND (@ClientId IS NULL OR r.ClientID=@ClientId) AND p.SearchTimestamp IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM dbo.trntbl_AgentSearches t WHERE t.ClientID=r.ClientID AND t.MachineId=r.MachineId AND t.SourceRowId=r.SourceRowId);
    SET @Imported += @@ROWCOUNT;

    MERGE dbo.mtbl_AgentImportState AS s
    USING (SELECT ClientID, TableName, MAX(RawId) AS LastRawId
           FROM dbo.trntbl_AgentRawSync
           WHERE RawId<=@Max AND (@ClientId IS NULL OR ClientID=@ClientId)
             AND TableName IN (N'SystemIdleLog', N'BrowserHistory', N'BrowserEvents', N'SearchHistory')
           GROUP BY ClientID, TableName) AS n
    ON s.ClientID=n.ClientID AND s.TableName=n.TableName
    WHEN MATCHED AND s.LastRawId<n.LastRawId THEN UPDATE SET LastRawId=n.LastRawId
    WHEN NOT MATCHED THEN INSERT (ClientID, TableName, LastRawId) VALUES (n.ClientID, n.TableName, n.LastRawId);
    COMMIT;

    SELECT @Imported AS imported;
END
GO

/* App activity with the company's category and rating. A program with no rule is Uncategorized and neutral. */
CREATE OR ALTER VIEW dbo.VW_AgentActivityRated
AS
SELECT a.ActivityId, a.ClientID, a.MachineId, a.WindowsLogin, a.UserId, a.ApplicationName, a.ExecutableName,
       a.WindowTitle, a.UsageSeconds, a.TaskId, a.TaskName, a.StartTime, a.EndTime,
       c.CategoryId, ISNULL(c.Name, N'Uncategorized') AS CategoryName,
       ISNULL(c.Rating, 1) AS Rating, ISNULL(c.Color, '#9ca3af') AS CategoryColor
FROM dbo.trntbl_AgentActivity a
LEFT JOIN dbo.mtbl_AgentAppRules r ON r.ClientID=a.ClientID AND r.MatchType=0 AND r.Pattern=LOWER(LTRIM(RTRIM(a.ExecutableName)))
LEFT JOIN dbo.mtbl_AgentAppCategories c ON c.CategoryId=r.CategoryId;
GO

-- Existing companies get the defaults now; what has already arrived raw is imported once.
DECLARE @c BIGINT;
DECLARE companies CURSOR LOCAL FAST_FORWARD FOR
    SELECT ClientID FROM dbo.mtbl_AgentDevices UNION SELECT ClientID FROM dbo.mtbl_AgentEnrollment;
OPEN companies;
FETCH NEXT FROM companies INTO @c;
WHILE @@FETCH_STATUS = 0
BEGIN
    EXEC dbo.SP_Agent_SeedProductivity @ClientID = @c;
    FETCH NEXT FROM companies INTO @c;
END
CLOSE companies; DEALLOCATE companies;
EXEC dbo.SP_Agent_ImportRaw;
GO
PRINT 'agent_monitoring.sql applied.';
GO

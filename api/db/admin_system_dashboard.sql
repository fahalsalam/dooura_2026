/*
  System dashboard: stop sending invented figures.

  SP_AdminSystemDashboard flag 900 (admin cards) returned "systemUptimePct" 99.90,
  "storageUsedGb" 0 and "storageCapGb" 200 whenever nothing was configured. Nothing
  in the product measures uptime or storage, so those were never real. This script
  removes the three columns from flag 900 and leaves every other flag untouched.

  Safe to run more than once. It edits the procedure's current text in place and
  stops without changing anything if that text is not the expected version.
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @def NVARCHAR(MAX) = OBJECT_DEFINITION(OBJECT_ID(N'dbo.SP_AdminSystemDashboard'));

IF @def IS NULL
BEGIN
    RAISERROR('dbo.SP_AdminSystemDashboard was not found. Nothing changed.', 16, 1);
    RETURN;
END

IF CHARINDEX(N'systemUptimePct = ', @def) = 0
BEGIN
    PRINT 'SP_AdminSystemDashboard already has no uptime/storage columns. Nothing to do.';
    RETURN;
END

-- Normalise line endings so the match does not depend on how the procedure was saved.
SET @def = REPLACE(@def, NCHAR(13) + NCHAR(10), NCHAR(10));

DECLARE @startMark NVARCHAR(200) = N'                ) AS INT),' + NCHAR(10) + N'                systemUptimePct = CAST(ISNULL(';
DECLARE @endMark   NVARCHAR(200) = N'                    CAST(200 AS DECIMAL(18, 2))' + NCHAR(10) + N'                ) AS DECIMAL(18, 2));';

DECLARE @s INT = CHARINDEX(@startMark, @def);
DECLARE @e INT = CHARINDEX(@endMark, @def);

IF @s = 0 OR @e = 0 OR @e < @s
   OR CHARINDEX(@startMark, @def, @s + 1) > 0
BEGIN
    RAISERROR('SP_AdminSystemDashboard is not the expected version (uptime/storage block not found as written). Nothing changed.', 16, 1);
    RETURN;
END

-- Keep everything up to "departments = ... AS INT)" and close the SELECT there.
SET @def = LEFT(@def, @s - 1)
         + N'                ) AS INT);'
         + SUBSTRING(@def, @e + LEN(@endMark), LEN(@def));

-- Header comment: no longer lists the removed columns.
SET @def = REPLACE(@def, N'departments, systemUptimePct, storageUsedGb, storageCapGb', N'departments');

DECLARE @p INT = CHARINDEX(N'CREATE PROCEDURE', @def);
IF @p = 0
BEGIN
    RAISERROR('Could not find CREATE PROCEDURE in the definition. Nothing changed.', 16, 1);
    RETURN;
END
SET @def = STUFF(@def, @p, LEN(N'CREATE PROCEDURE'), N'ALTER PROCEDURE');

EXEC sys.sp_executesql @def;
PRINT 'SP_AdminSystemDashboard updated: flag 900 no longer returns uptime or storage.';

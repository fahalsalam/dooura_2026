# Dooura

Employee time tracking and monitoring portal.

| Folder | What it is |
| --- | --- |
| `api/` | The portal API: .NET 9, SQL Server (`db_Dooura`). Solution file: `api/Dooura.API.sln`. |
| `api/db/` | Database scripts (stored procedures, tables). Each is safe to re-run. |
| `portal/` | The web portal: React 18, TypeScript, Vite, Tailwind, shadcn/ui. |

## Running the API

1. Copy `api/Dooura.API/appsettings.Example.json` to `api/Dooura.API/appsettings.json`.
2. Fill in the database connection, the JWT secret, the onboarding key and, if you use Cloudflare R2, the storage keys.
3. From `api/Dooura.API`, run `dotnet run`.

Real settings files are ignored by git on purpose. Never commit them.

## Running the portal

From `portal/`:

```
npm install
npm run dev
```

## Database scripts for the monitoring screens

Run in this order after the base scripts:
`company_dashboard.sql`, `agent_monitoring.sql`, `agent_employee.sql`, `agent_overview.sql`,
`agent_apps.sql`, `agent_productivity.sql`, `agent_screenshots.sql`, `agent_devices.sql`.

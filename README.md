# Public Institution Digital Asset Tracking System

A full-stack asset-management application with a React/Vite client and an ASP.NET Core 8 Web API backed by SQL Server.

## Features

- JWT sign-in with Administrator, AssetManager, DepartmentHead, and Auditor roles.
- Administrator account and department management.
- Asset register with search, editing, assignment, condition/status, QR labels, and camera-based QR scanning.
- Auditable asset transfers and maintenance history; assets with history cannot be hard-deleted.
- Dashboard analytics, warranty and maintenance notifications, PDF summaries, and Excel exports.
- SQL Server persistence with unique asset tags, unique department names, and unique user emails.

## Requirements

- .NET 8 SDK
- Node.js 18 or newer
- Microsoft SQL Server (LocalDB or a SQL Server instance)

## Configure and run the API

Set the SQL Server connection string, a unique secret of at least 32 bytes, and initial administrator credentials. The bootstrap password is hashed before it is stored.

PowerShell example:

```powershell
$env:ASSETTRACKER_SQL = "Server=(localdb)\MSSQLLocalDB;Database=InstitutionAssetTracker;Trusted_Connection=True;TrustServerCertificate=True"
$env:ASSETTRACKER_JWT_KEY = "replace-this-with-a-long-random-secret-value"
$env:ASSETTRACKER_ADMIN_EMAIL = "admin@institution.gov"
$env:ASSETTRACKER_ADMIN_PASSWORD = "replace-with-a-unique-12-character-password"
dotnet run --project .\backend\AssetTracker.Api\AssetTracker.Api.csproj
```

The API listens on `http://localhost:5000`; in Development, Swagger is available at `/swagger`. The first run creates the database schema and bootstraps the administrator if that email is not already present. Keep the signing key and bootstrap password out of source control. For deployment, use managed secrets and HTTPS.

## Configure and run the client

```powershell
cd .\frontend
npm install
npm run dev
```

Open the Vite URL (normally `http://localhost:5173`). Set `VITE_API_URL` if the API is hosted at a different origin; the default is `http://localhost:5000/api`. Camera scanning requires a secure browser context (localhost or HTTPS) and camera permission.

For Vercel, set the project Root Directory to `frontend` and configure `VITE_API_URL` as the public API base URL, including `/api`. The API is an ASP.NET Core service and must be hosted separately; `localhost` only works for local development. Set its database connection, JWT signing key, and bootstrap administrator credentials as server-side environment variables. The Vercel rewrite in `frontend/vercel.json` serves the React app for direct visits to client routes such as `/login`.

## Deploy the API to Azure App Service

The API is separate from the Vercel frontend. Create an Azure App Service for .NET 8 and an Azure SQL database, then configure these App Service application settings:

- `ASSETTRACKER_SQL`: the Azure SQL connection string.
- `ASSETTRACKER_JWT_KEY`: a unique secret of at least 32 bytes.
- `ASSETTRACKER_ADMIN_EMAIL` and `ASSETTRACKER_ADMIN_PASSWORD`: initial administrator credentials. Use a unique password of at least 12 characters.
- `Frontend__Origin`: `https://insitutionmanagement.vercel.app`

In the GitHub repository settings, add the App Service name as the `AZURE_WEBAPP_NAME` Actions variable, and add the App Service publish profile as the `AZURE_WEBAPP_PUBLISH_PROFILE` Actions secret. Never commit the publish profile or application secrets. Run the **Deploy ASP.NET API to Azure** workflow from the Actions tab to publish the API.

The API base URL will be `https://<app-service-name>.azurewebsites.net/api`. Set that full URL as `VITE_API_URL` in the Vercel project’s Production environment, then redeploy the frontend. Creating Azure App Service and Azure SQL resources may incur charges. The bootstrap administrator settings only create a user when that email does not already exist; they do not reset an existing account's password.

## API outline

- `POST /api/auth/login`
- `GET|POST|PUT|DELETE /api/assets`
- `GET|POST /api/departments`
- `POST|GET /api/assets/{id}/transfers`
- `GET /api/maintenance`, `POST /api/assets/{id}/maintenance`, `PATCH /api/maintenance/{id}/complete`
- `GET /api/reports/summary`, `GET /api/notifications`
- Administrator-only `GET|POST /api/users`, `PATCH /api/users/{id}/active`, and `PATCH /api/users/{id}/role`

All API routes other than sign-in require a valid bearer token. Mutations are restricted by role. As the project evolves, use EF Core migrations for schema changes rather than relying on first-run schema creation.

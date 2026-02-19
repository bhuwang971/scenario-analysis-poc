# Scenario Analysis POC (Copilot + Modal Dialog)

This project is a Microsoft 365 Copilot declarative agent POC using:

- Azure Container App backend
- API plugin (OpenAPI)
- Adaptive Card `Action.OpenUrlDialog` modal
- Scenario grid input (multi-row), Run, Raw JSON, Output JSON

## What This POC Does

1. User asks for `Scenario analysis`
2. Copilot returns a card with **Open Scenario Analysis**
3. Button opens modal dialog page
4. User enters rows and clicks **Run**
5. Modal shows:
   - Raw JSON
   - Output JSON (adds `totalStringLength` per row)
6. Results are stored in memory and can be shown in chat via `Show scenario results`

## Important Notes

- `Action.OpenUrlDialog` modal size set to `large` x `large` in `appPackage/adaptiveCards/scenarioStartCard.json`.
- `large` is host-controlled; there is no fixed guaranteed pixel dimension across clients.
- You can try px values, but host may clamp to viewport limits.

---

## 1) Prerequisites

Install these on Windows:

1. Git
   - https://git-scm.com/download/win
2. Node.js (20+)
   - https://nodejs.org/
3. Visual Studio Code
   - https://code.visualstudio.com/
4. Docker Desktop
   - https://www.docker.com/products/docker-desktop/
5. Azure CLI
   - https://learn.microsoft.com/cli/azure/install-azure-cli-windows
6. Azure Functions Core Tools v4 (for local Functions host)
   - https://learn.microsoft.com/azure/azure-functions/functions-run-local
7. Microsoft 365 Agents Toolkit extension (VS Code)
   - https://marketplace.visualstudio.com/items?itemName=TeamsDevApp.ms-teams-vscode-extension

### Verify Installation

Run:

```powershell
git --version
node -v
npm -v
docker --version
docker info
az --version
func --version
```

---

## 2) Clone and Install

```powershell
git clone <your-repo-url>
cd copilot-pro-dev-samples\samples\da-adaptive-card-dialog
npm install
```

---

## 3) Local Run (No Azure Needed)

Start local backend:

```powershell
npm run dev
```

Open local launcher page (chat-style button + popup simulation):

- `http://localhost:7071/api/scenario/localTest`

Also useful:

- `http://localhost:7071/api/scenario/start`
- `http://localhost:7071/api/scenarioBuilder?runId=test`
- `http://localhost:7071/api/scenario/results`

If port 7071 is busy:

```powershell
netstat -ano | findstr :7071
taskkill /PID <PID> /F
```

---

## 4) Azure Deployment (Container App)

Use these values (example from this setup):

- Subscription: `1367aba5-16bd-4981-a06b-6c748108f95b`
- Resource Group: `rg-swire`
- ACR: `pptagentregistryinternal`
- Container App Environment: `pptagent-aca-env`
- Container App Name: `da-adaptive-card-dialog-api`

### 4.1 Login and subscription

```powershell
az login
az account set --subscription 1367aba5-16bd-4981-a06b-6c748108f95b
az account show --query "{name:name,id:id}" -o table
```

### 4.2 Build and push image

```powershell
az acr login --name pptagentregistryinternal
docker build -t pptagentregistryinternal.azurecr.io/da-adaptive-card-dialog:v1 .
docker push pptagentregistryinternal.azurecr.io/da-adaptive-card-dialog:v1
```

### 4.3 Create or update Container App

If creating first time:

```powershell
$acrUser = az acr credential show -n pptagentregistryinternal --query username -o tsv
$acrPass = az acr credential show -n pptagentregistryinternal --query passwords[0].value -o tsv

az containerapp create `
  --name da-adaptive-card-dialog-api `
  --resource-group rg-swire `
  --environment pptagent-aca-env `
  --image pptagentregistryinternal.azurecr.io/da-adaptive-card-dialog:v1 `
  --ingress external `
  --target-port 80 `
  --registry-server pptagentregistryinternal.azurecr.io `
  --registry-username $acrUser `
  --registry-password $acrPass
```

If app already exists:

```powershell
az containerapp update `
  --name da-adaptive-card-dialog-api `
  --resource-group rg-swire `
  --image pptagentregistryinternal.azurecr.io/da-adaptive-card-dialog:v1
```

Get public FQDN:

```powershell
az containerapp show `
  --name da-adaptive-card-dialog-api `
  --resource-group rg-swire `
  --query properties.configuration.ingress.fqdn -o tsv
```

---

## 5) Configure Environment File

Edit `env/.env.dev`:

```env
OPENAPI_SERVER_URL=https://<your-container-app-fqdn>
BOT_DOMAIN=<your-container-app-fqdn>
```

Rules:

- `OPENAPI_SERVER_URL` must include `https://`
- `BOT_DOMAIN` must be domain only (no protocol)

Do not commit `env/.env.*.user` (already ignored by `.gitignore`).

---

## 6) Provision and Publish (Agents Toolkit)

In VS Code -> Microsoft 365 Agents Toolkit:

1. `Provision`
2. `Publish to Organization`

Zip output path:

- `appPackage/build/appPackage.dev.zip`

If you need manual upload:

- Teams Admin Center -> Teams apps -> Manage apps -> Upload -> use `appPackage/build/appPackage.dev.zip`

---

## 7) Copilot/Teams Access Requirements

Even when publish succeeds, runtime may still fail unless tenant settings allow it.

Required:

1. User has Copilot access/license
2. Tenant allows custom/declarative agents
3. Published app is allowed by app permission/setup policy

If blocked, ask tenant admin to enable agent policies for your user/group.

---

## 8) GitHub Push Steps

### 8.1 Create branch

```powershell
git checkout -b feature/scenario-analysis-poc
```

### 8.2 Review pending changes

```powershell
git status
```

### 8.3 Stage all changes

```powershell
git add .
```

### 8.4 Commit

```powershell
git commit -m "Scenario analysis POC: modal dialog, scenario endpoints, container app deployment flow"
```

### 8.5 Push branch

```powershell
git push -u origin feature/scenario-analysis-poc
```

### 8.6 Create PR

Open your Git hosting UI and create PR from:

- `feature/scenario-analysis-poc` -> target branch (for example `main`)

---

## 9) Teammate Onboarding (Run Exactly Like You)

Your teammate should:

1. Clone repo and checkout your branch
2. Install prerequisites from section 1
3. Run local:
   - `npm install`
   - `npm run dev`
   - open `http://localhost:7071/api/scenario/localTest`
4. For Azure deployment with their own credentials:
   - `az login`
   - set their subscription
   - build/push image to their ACR
   - update/create their Container App
   - set `OPENAPI_SERVER_URL` and `BOT_DOMAIN` in `env/.env.dev`
   - run `Provision` + `Publish to Organization`

---

## 10) Troubleshooting

### `az` not found

Install Azure CLI and restart terminal.

### `Port 7071 is unavailable`

Kill process on port 7071 or run host on another port.

### Provision fails on tenant policy

Publish may succeed but Copilot runtime needs tenant policy/license enablement.

### Modal does not open in Copilot

Check:

1. `BOT_DOMAIN` is correct
2. Re-run Provision/Publish so manifest/app package gets updated
3. Tenant allows declarative agents for your account


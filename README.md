# Scenario Analysis POC

This project is a Microsoft 365 Copilot declarative agent POC with a modal Scenario Analysis UI.

Core flow:

1. User asks for `Scenario analysis`
2. Copilot returns a button card
3. Button opens modal via `Action.OpenUrlDialog`
4. User enters rows and clicks `Run`
5. Raw and Output JSON are shown in modal
6. `Show scenario results` returns stored result JSON in chat

---

## 1) Prerequisites (Windows)

Install:

1. Git: https://git-scm.com/download/win
2. Node.js 20+: https://nodejs.org/
3. VS Code: https://code.visualstudio.com/
4. Docker Desktop: https://www.docker.com/products/docker-desktop/
5. Azure CLI: https://learn.microsoft.com/cli/azure/install-azure-cli-windows
6. Azure Functions Core Tools v4: https://learn.microsoft.com/azure/azure-functions/functions-run-local
7. VS Code extension: Microsoft 365 Agents Toolkit  
   https://marketplace.visualstudio.com/items?itemName=TeamsDevApp.ms-teams-vscode-extension

Verify:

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

## 2) Local Run (No Azure Needed)

```powershell
npm install
npm run dev
```

Open:

- `http://localhost:7071/api/scenario/localTest` (button + popup local simulation)
- `http://localhost:7071/api/scenarioBuilder?runId=test`
- `http://localhost:7071/api/scenario/results`

If port 7071 is busy:

```powershell
netstat -ano | findstr :7071
taskkill /PID <PID> /F
```

---

## 3) Exact Shared Setup Values (Current Working Setup)

These are the values currently used in this POC:

- Subscription: `1367aba5-16bd-4981-a06b-6c748108f95b`
- Resource Group: `rg-swire`
- Resource Suffix: `garima01`
- ACR: `pptagentregistryinternal`
- Container App Environment: `pptagent-aca-env`
- Container App Name: `da-adaptive-card-dialog-api`
- Container App FQDN: `da-adaptive-card-dialog-api.salmonbush-d5bb9b4c.eastus.azurecontainerapps.io`
- OPENAPI URL: `https://da-adaptive-card-dialog-api.salmonbush-d5bb9b4c.eastus.azurecontainerapps.io`
- BOT Domain: `da-adaptive-card-dialog-api.salmonbush-d5bb9b4c.eastus.azurecontainerapps.io`

---

## 4) Dummy Env File for Teammates

Template file provided:

- `env/.env.dev.example`

Teammate should copy it to:

- `env/.env.dev`

PowerShell:

```powershell
Copy-Item env\.env.dev.example env\.env.dev
```

Then edit values in `env/.env.dev` with either:

1. The exact shared values above (if using same credentials/tenant/resources), or
2. Their own subscription/resource values.

Important:

- `OPENAPI_SERVER_URL` must include `https://`
- `BOT_DOMAIN` must be domain only (no protocol)
- `env/.env.dev.user` is machine/user specific; do not share it

---

## 5) Azure Deployment (Container App)

Login and set subscription:

```powershell
az login
az account set --subscription 1367aba5-16bd-4981-a06b-6c748108f95b
az account show --query "{name:name,id:id}" -o table
```

Build and push:

```powershell
az acr login --name pptagentregistryinternal
docker build -t pptagentregistryinternal.azurecr.io/da-adaptive-card-dialog:v1 .
docker push pptagentregistryinternal.azurecr.io/da-adaptive-card-dialog:v1
```

Create (first time) or update Container App:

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

Get FQDN:

```powershell
az containerapp show `
  --name da-adaptive-card-dialog-api `
  --resource-group rg-swire `
  --query properties.configuration.ingress.fqdn -o tsv
```

---

## 6) Provision and Publish in Agents Toolkit

In VS Code -> Microsoft 365 Agents Toolkit:

1. `Provision`
2. `Publish to Organization`

Zip package path:

- `appPackage/build/appPackage.dev.zip`

Manual upload (if needed):

- Teams Admin Center -> Teams apps -> Manage apps -> Upload -> `appPackage/build/appPackage.dev.zip`

---

## 7) Push This Project to Your GitHub Repo

Target repo:

- `https://github.com/bhuwang971/scenario-analysis-poc`

### If this code is still inside the PnP monorepo

From monorepo root (`C:\Users\bhuwa\copilot-pro-dev-samples`), push only this folder using subtree:

```powershell
git subtree split --prefix samples/da-adaptive-card-dialog -b scenario-analysis-export
git push https://github.com/bhuwang971/scenario-analysis-poc.git scenario-analysis-export:main
```

### If this folder is already a standalone repo

```powershell
git checkout -b feature/scenario-analysis-poc
git add .
git commit -m "Scenario analysis POC updates"
git remote remove origin
git remote add origin https://github.com/bhuwang971/scenario-analysis-poc.git
git push -u origin feature/scenario-analysis-poc
```

---

## 8) Teammate Setup Steps (Exact Same Experience)

Share these instructions with teammate:

1. Clone repo:
   - `git clone https://github.com/bhuwang971/scenario-analysis-poc.git`
2. Open project in VS Code.
3. Install prerequisites (Section 1).
4. Copy env template:
   - `Copy-Item env\.env.dev.example env\.env.dev`
5. Edit `env/.env.dev` with shared values you provide.
6. Run local:
   - `npm install`
   - `npm run dev`
   - Open `http://localhost:7071/api/scenario/localTest`
7. If deploying to Azure:
   - `az login`
   - set subscription
   - build/push image
   - create/update container app
8. Run Agents Toolkit:
   - `Provision`
   - `Publish to Organization`

---

## 9) Copilot Access Requirements

App publish can succeed and still not run in Copilot unless tenant allows it.

Required:

1. User has Copilot access/license
2. Tenant allows custom/declarative agents
3. App is allowed by Teams app permission/setup policy

---

## 10) Troubleshooting

`az` not found:

- Install Azure CLI and restart terminal.

Port 7071 in use:

- Kill process on that port or run host on another port.

Modal not opening in Copilot:

1. Verify `BOT_DOMAIN`
2. Re-run Provision + Publish
3. Confirm tenant policy/licensing is enabled


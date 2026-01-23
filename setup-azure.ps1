# Azure Setup Script for Twilight-FleetZen
# Fully PowerShell-compatible version for Node 22

# Configuration
$RESOURCE_GROUP_NAME = "TwilightFleetZenRG"
$LOCATION = "Central India"
$APP_SERVICE_PLAN_NAME = "TwilightFleetZenPlan"
$WEB_APP_NAME = "twilight-fleetzen-app"
$SKU = "B1" # Basic tier

# Output formatting
function Write-Status { param([string]$Message) Write-Host "[INFO] $Message" -ForegroundColor Blue }
function Write-Success { param([string]$Message) Write-Host "[SUCCESS] $Message" -ForegroundColor Green }
function Write-Warning { param([string]$Message) Write-Host "[WARNING] $Message" -ForegroundColor Yellow }
function Write-Error { param([string]$Message) Write-Host "[ERROR] $Message" -ForegroundColor Red }

# Header
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "🚀 Azure Setup for Twilight-FleetZen" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan

# Check Azure CLI
Write-Status "Checking Azure CLI installation..."
try {
    $azVersion = az version --output json | ConvertFrom-Json
    Write-Success "Azure CLI version $($azVersion.'azure-cli') is installed"
} catch {
    Write-Error "Azure CLI is not installed. Install from https://docs.microsoft.com/en-us/cli/azure/install-azure-cli"
    exit 1
}

# Check login
Write-Status "Checking Azure login status..."
$account = az account show --output json 2>$null | ConvertFrom-Json
if (-not $account) {
    Write-Status "Please log in to Azure..."
    az login
    if ($LASTEXITCODE -ne 0) { Write-Error "Azure login failed"; exit 1 }
} else { Write-Success "Logged in as: $($account.user.name)" }

# Step 1: Create Resource Group
Write-Status "Step 1: Creating Resource Group..."
az group create --name $RESOURCE_GROUP_NAME --location $LOCATION
if ($LASTEXITCODE -eq 0) { Write-Success "Resource Group '$RESOURCE_GROUP_NAME' created" } else { Write-Error "Failed to create Resource Group"; exit 1 }

# Step 2: Create App Service Plan
Write-Status "Step 2: Creating App Service Plan..."
az appservice plan create --name $APP_SERVICE_PLAN_NAME --resource-group $RESOURCE_GROUP_NAME --sku $SKU --is-linux
if ($LASTEXITCODE -eq 0) { Write-Success "App Service Plan '$APP_SERVICE_PLAN_NAME' created" } else { Write-Error "Failed to create App Service Plan"; exit 1 }

# Step 3: Create Web App (Node 22 LTS)
Write-Status "Step 3: Creating Web App..."
# Use colon instead of pipe for Node 22 runtime to avoid PowerShell parsing issues
az webapp create --name $WEB_APP_NAME --resource-group $RESOURCE_GROUP_NAME --plan $APP_SERVICE_PLAN_NAME --runtime "NODE:22-lts"
if ($LASTEXITCODE -eq 0) { Write-Success "Web App '$WEB_APP_NAME' created" } else { Write-Error "Failed to create Web App"; exit 1 }

# Step 4: Configure environment variables
Write-Status "Step 4: Configuring environment variables..."
az webapp config appsettings set --name $WEB_APP_NAME --resource-group $RESOURCE_GROUP_NAME --settings NODE_ENV=production
if ($LASTEXITCODE -eq 0) { Write-Success "Environment variables configured" } else { Write-Warning "Failed to configure environment variables" }

# Step 5: Get web app URL
Write-Status "Step 5: Getting web app URL..."
$webAppUrl = az webapp show --name $WEB_APP_NAME --resource-group $RESOURCE_GROUP_NAME --query "defaultHostName" --output tsv
if ($webAppUrl) { Write-Success "Your web app is available at: https://$webAppUrl" } else { Write-Warning "Could not retrieve web app URL" }

# Step 6: Retrieve deployment credentials
Write-Status "Step 6: Retrieving deployment credentials..."
$deploymentUser = az webapp deployment list-publishing-credentials --name $WEB_APP_NAME --resource-group $RESOURCE_GROUP_NAME --query "publishingUserName" --output tsv
$deploymentPassword = az webapp deployment list-publishing-credentials --name $WEB_APP_NAME --resource-group $RESOURCE_GROUP_NAME --query "publishingPassword" --output tsv
if ($deploymentUser -and $deploymentPassword) {
    Write-Success "Deployment credentials created"
    Write-Host "Username: $deploymentUser" -ForegroundColor White
    Write-Host "Password: $deploymentPassword" -ForegroundColor White
} else { Write-Warning "Could not retrieve deployment credentials" }

# Final message
Write-Host ""
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "🎉 Azure Setup Completed!" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan
Write-Success "Next steps:"
Write-Host "1. Push your code to GitHub repository" -ForegroundColor White
Write-Host "2. Go to Azure Portal > App Service > $WEB_APP_NAME" -ForegroundColor White
Write-Host "3. Navigate to Deployment Center" -ForegroundColor White
Write-Host "4. Connect your GitHub repository" -ForegroundColor White
Write-Host "5. Azure will automatically create the GitHub Actions workflow" -ForegroundColor White
Write-Host ""
Write-Host "Your app is available at: https://$webAppUrl" -ForegroundColor Green
Write-Host ""
Write-Status "Setup completed at: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"

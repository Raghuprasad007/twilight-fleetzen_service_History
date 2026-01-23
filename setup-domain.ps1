# Domain Setup Script for Twilight-FleetZen
# This script helps configure custom domains and SSL certificates

# Configuration
$RESOURCE_GROUP_NAME = "TwilightFleetZenRG"
$WEB_APP_NAME = "twilight-fleetzen-app"

# Colors for output
function Write-Status {
    param([string]$Message)
    Write-Host "[INFO] $Message" -ForegroundColor Blue
}

function Write-Success {
    param([string]$Message)
    Write-Host "[SUCCESS] $Message" -ForegroundColor Green
}

function Write-Warning {
    param([string]$Message)
    Write-Host "[WARNING] $Message" -ForegroundColor Yellow
}

function Write-Error {
    param([string]$Message)
    Write-Host "[ERROR] $Message" -ForegroundColor Red
}

# Start setup
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "🌐 Domain Setup for Twilight-FleetZen" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan

# Get current web app URL
Write-Status "Getting current web app URL..."
$webAppUrl = az webapp show --name $WEB_APP_NAME --resource-group $RESOURCE_GROUP_NAME --query "defaultHostName" --output tsv

if (-not $webAppUrl) {
    Write-Error "Could not retrieve web app URL. Please check if the web app exists."
    exit 1
}

Write-Success "Current web app URL: https://$webAppUrl"

# Get custom domains
Write-Status "Checking current custom domains..."
$customDomains = az webapp config hostname list --webapp-name $WEB_APP_NAME --resource-group $RESOURCE_GROUP_NAME --output json | ConvertFrom-Json

Write-Host ""
Write-Host "Current custom domains:" -ForegroundColor Yellow
if ($customDomains) {
    foreach ($domain in $customDomains) {
        Write-Host "  - $($domain.hostName)" -ForegroundColor White
    }
} else {
    Write-Host "  No custom domains configured" -ForegroundColor Gray
}

Write-Host ""
Write-Status "Domain Setup Instructions:"
Write-Host ""
Write-Host "1. Purchase a domain from a registrar (GoDaddy, Namecheap, etc.)" -ForegroundColor White
Write-Host ""
Write-Host "2. Add the domain to Azure:" -ForegroundColor White
Write-Host "   - Go to Azure Portal > App Service > $WEB_APP_NAME" -ForegroundColor Gray
Write-Host "   - Navigate to Settings > Custom domains" -ForegroundColor Gray
Write-Host "   - Click 'Add custom domain'" -ForegroundColor Gray
Write-Host "   - Enter your domain (e.g., www.yourdomain.com)" -ForegroundColor Gray
Write-Host "   - Click 'Validate'" -ForegroundColor Gray
Write-Host ""
Write-Host "3. Configure DNS records at your registrar:" -ForegroundColor White
Write-Host "   CNAME Record:" -ForegroundColor Yellow
Write-Host "   - Type: CNAME" -ForegroundColor Gray
Write-Host "   - Host/Name: www" -ForegroundColor Gray
Write-Host "   - Value/Points to: $webAppUrl" -ForegroundColor Gray
Write-Host ""
Write-Host "   TXT Record (for verification):" -ForegroundColor Yellow
Write-Host "   - Type: TXT" -ForegroundColor Gray
Write-Host "   - Host/Name: asuid.www" -ForegroundColor Gray
Write-Host "   - Value: [Verification string from Azure]" -ForegroundColor Gray
Write-Host ""
Write-Host "4. Verify domain in Azure Portal" -ForegroundColor White
Write-Host "   - Wait a few minutes for DNS propagation" -ForegroundColor Gray
Write-Host "   - Go back to Azure Portal and click 'Validate' again" -ForegroundColor Gray
Write-Host "   - Click 'Add custom domain' to finalize" -ForegroundColor Gray
Write-Host ""
Write-Host "5. Create SSL certificate:" -ForegroundColor White
Write-Host "   - Go to Settings > TLS/SSL settings" -ForegroundColor Gray
Write-Host "   - Go to Private Key Certificates (.pfx) tab" -ForegroundColor Gray
Write-Host "   - Click 'Create App Service Managed Certificate'" -ForegroundColor Gray
Write-Host "   - Select your custom domain" -ForegroundColor Gray
Write-Host "   - Click 'Create'" -ForegroundColor Gray
Write-Host ""
Write-Host "6. Add SSL binding:" -ForegroundColor White
Write-Host "   - Go back to Custom domains" -ForegroundColor Gray
Write-Host "   - Click the 'Binding' link next to your domain" -ForegroundColor Gray
Write-Host "   - Add a binding for your new certificate" -ForegroundColor Gray
Write-Host "   - Select 'HTTPS Only' for security" -ForegroundColor Gray
Write-Host ""

Write-Success "Domain setup instructions completed!"
Write-Host ""
Write-Status "Useful commands:"
Write-Host "  - View custom domains: az webapp config hostname list --webapp-name $WEB_APP_NAME --resource-group $RESOURCE_GROUP_NAME" -ForegroundColor White
Write-Host "  - View SSL bindings: az webapp config ssl list --resource-group $RESOURCE_GROUP_NAME" -ForegroundColor White
Write-Host ""
Write-Status "Setup completed at: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"

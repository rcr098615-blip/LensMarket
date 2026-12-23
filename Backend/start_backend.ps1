
[CmdletBinding()]
param(
    [string]$AwsProfile = "lensmarket-dev",
    [string]$ExpectedAwsAccountId = "872769122038",
    [string]$S3Bucket = "lensmarket-media-872769122038-ap-southeast-2-an",
    [string]$S3ObjectKey = "intro-images/lensmarket-intro-camera.png",
    [string]$BindAddress = "127.0.0.1",
    [ValidateRange(1, 65535)]
    [int]$Port = 8000
)

$ErrorActionPreference = "Stop"


# Execute AWS CLI commands without allowing native stderr
# to interrupt PowerShell 5.1 before we inspect the exit code.
function Invoke-AwsCli {
    param(
        [Parameter(Mandatory)]
        [string]$Executable,

        [Parameter(Mandatory)]
        [string[]]$Arguments
    )

    $previousPreference = $ErrorActionPreference

    try {
        $ErrorActionPreference = "Continue"

        $commandOutput = @(& $Executable @Arguments)

        # Capture immediately, before another command runs.
        $commandExitCode = $LASTEXITCODE
    }
    finally {
        $ErrorActionPreference = $previousPreference
    }

    $outputText = (
        $commandOutput | ForEach-Object { "$_" }
    ) -join [Environment]::NewLine

    [PSCustomObject]@{
        ExitCode = $commandExitCode
        Output   = $outputText.Trim()
    }
}


Push-Location -LiteralPath $PSScriptRoot

try {
    Write-Host "`n=== LensMarket Development Launcher ===" -ForegroundColor Cyan

    # 1. Check required programs.
    $awsCommand = Get-Command aws -ErrorAction SilentlyContinue

    if (-not $awsCommand) {
        throw "AWS CLI was not found. Install AWS CLI before continuing."
    }

    # Prefer the project's virtual-environment Python.
    $venvPython = Join-Path $PSScriptRoot "LensMarket\Scripts\python.exe"

    if (Test-Path $venvPython) {
        $pythonExe = $venvPython
    }
    else {
        $pythonCommand = Get-Command python -ErrorAction SilentlyContinue

        if (-not $pythonCommand) {
            throw "Python was not found. Activate or create the project virtual environment."
        }

        $pythonExe = $pythonCommand.Source
    }

    Write-Host "[OK] AWS CLI found." -ForegroundColor Green
    Write-Host "[OK] Python: $pythonExe" -ForegroundColor Green

# 2. Check whether AWS credentials are valid.
Write-Host "`nChecking AWS authentication..." -ForegroundColor Cyan

$identityResult = Invoke-AwsCli `
    -Executable $awsCommand.Source `
    -Arguments @(
        "sts",
        "get-caller-identity",
        "--profile", $AwsProfile,
        "--query", "Account",
        "--output", "text"
    )

# If the credentials are invalid, initiate a fresh login.
if ($identityResult.ExitCode -ne 0) {

    Write-Warning "AWS credentials are unavailable or expired."

    if ($identityResult.Output) {
        Write-Host $identityResult.Output -ForegroundColor DarkYellow
    }

    Write-Host "Opening AWS login..." -ForegroundColor Yellow

    $previousPreference = $ErrorActionPreference

    try {
        $ErrorActionPreference = "Continue"

        & $awsCommand.Source login --profile $AwsProfile

        $loginExitCode = $LASTEXITCODE
    }
    finally {
        $ErrorActionPreference = $previousPreference
    }

    if ($loginExitCode -ne 0) {
        throw "AWS login failed. Backend startup cancelled."
    }

    # Verify the newly obtained credentials.
    $identityResult = Invoke-AwsCli `
        -Executable $awsCommand.Source `
        -Arguments @(
            "sts",
            "get-caller-identity",
            "--profile", $AwsProfile,
            "--query", "Account",
            "--output", "text"
        )

    if ($identityResult.ExitCode -ne 0) {
        throw "AWS authentication could not be verified. $($identityResult.Output)"
    }
}

$accountId = $identityResult.Output.Trim()

# Never silently use a different AWS account.
if ($accountId -ne $ExpectedAwsAccountId) {
    throw "Wrong AWS account. Expected LensMarket's configured AWS account."
}

Write-Host "[OK] AWS authenticated with expected account." -ForegroundColor Green

# 3. Verify actual access to the LensMarket S3 bucket.
Write-Host "`nChecking LensMarket S3 access..." -ForegroundColor Cyan

$s3Result = Invoke-AwsCli `
    -Executable $awsCommand.Source `
    -Arguments @(
        "s3api",
        "head-object",
        "--bucket", $S3Bucket,
        "--key", $S3ObjectKey,
        "--profile", $AwsProfile,
        "--query", "ContentLength",
        "--output", "text"
    )

if ($s3Result.ExitCode -ne 0) {
    throw "S3 access failed. Check bucket permissions and object availability. Details: $($s3Result.Output)"
}

$objectSize = $s3Result.Output

Write-Host "[OK] S3 access verified. Object size: $objectSize bytes." -ForegroundColor Green


    # 4. Verify Django configuration before starting the server.
    Write-Host "`nRunning Django system check..." -ForegroundColor Cyan

    & $pythonExe manage.py check

    if ($LASTEXITCODE -ne 0) {
        throw "Django system check failed. Server startup cancelled."
    }

    Write-Host "[OK] Django system check passed." -ForegroundColor Green

    # 5. Start Django.
    $serverAddress = "{0}:{1}" -f $BindAddress, $Port

    Write-Host "`nStarting LensMarket backend..." -ForegroundColor Cyan
    Write-Host "Address: http://$serverAddress" -ForegroundColor Green
    Write-Host "Press Ctrl+C to stop the server.`n" -ForegroundColor Yellow

    & $pythonExe manage.py runserver $serverAddress

}
catch {
    $failure = $_

    Write-Host "`n[LENS MARKET STARTUP FAILED]" -ForegroundColor Red

    Write-Host "Error type: $($failure.GetType().FullName)" -ForegroundColor Yellow
    Write-Host "Message: $($failure.Exception.Message)" -ForegroundColor Red
    Write-Host "Error ID: $($failure.FullyQualifiedErrorId)" -ForegroundColor Yellow

    Write-Host "`nError details:" -ForegroundColor Yellow
    Write-Host ($failure | Format-List * -Force | Out-String)

    Write-Host "Django was not started." -ForegroundColor Yellow

    $global:LASTEXITCODE = 1
    return
}
finally {
    Pop-Location
}

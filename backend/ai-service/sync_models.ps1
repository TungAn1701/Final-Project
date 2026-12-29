<#
.SYNOPSIS
    Đồng bộ bộ mô hình .joblib và sensor_config_1311_right.json mới nhất
    từ dự án huấn luyện (D:\Đồ án tốt nghiệp) sang backend/ai-service.
#>
param(
    [string]$SourceDir = "D:\Đồ án tốt nghiệp\Strategy_1_3_1_1_Triangle_Right41_43"
)

$ErrorActionPreference = "Stop"
$TargetDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$TargetModels = Join-Path $TargetDir "models"

if (-not (Test-Path -LiteralPath $SourceDir)) {
    throw "Không tìm thấy thư mục nguồn: $SourceDir"
}

New-Item -ItemType Directory -Force -Path $TargetModels | Out-Null

$cfgSrc = Join-Path $SourceDir "sensor_config_1311_right.json"
Copy-Item -LiteralPath $cfgSrc -Destination (Join-Path $TargetDir "sensor_config_1311_right.json") -Force
Write-Host "Copied sensor_config_1311_right.json"

Get-ChildItem -LiteralPath (Join-Path $SourceDir "models") -Filter "*.joblib" | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $TargetModels $_.Name) -Force
    Write-Host "Copied models/$($_.Name)"
}

Write-Host "Sync completed successfully."

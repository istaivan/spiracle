param([switch]$SkipGenerate,[switch]$WebOnly,[string]$Engine="5.8")
$ErrorActionPreference='Stop'
function Say($m,$c='Gray'){ Write-Host $m -ForegroundColor $c }
$Root=Split-Path -Parent $PSScriptRoot
$Ubt=Join-Path $PSScriptRoot 'ubt_build.ps1'
$Pkg=Join-Path $PSScriptRoot 'package_spiracle_zips.py'
$Ue=Join-Path $Root 'ue5'
Say "==================== SPIRACLE SHIP ====================" Cyan
if (-not $WebOnly) {
  $argList=@('-ExecutionPolicy','Bypass','-File',$Ubt,'-ProjectRoot',$Ue,'-Module','Spiracle','-Engine',$Engine)
  if ($SkipGenerate){ $argList += '-SkipGenerate' }
  & powershell @argList
  if ($LASTEXITCODE -ne 0){ Say "FATAL: UBT failed" Red; exit 1 }
}
$py=Get-Command python -ErrorAction SilentlyContinue
if (-not $py){ $py=Get-Command py }
$pyArgs=@($Pkg)
& $py.Source @pyArgs
if ($LASTEXITCODE -ne 0){ Say "FATAL: package failed" Red; exit 2 }
Say "ship complete" Green

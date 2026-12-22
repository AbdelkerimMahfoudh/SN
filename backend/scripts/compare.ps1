# From this PC: sends exercise files to SN's comparison tool and saves the report in backend\comparaisons\.
#   .\scripts\compare.ps1 "Corrigez l'exercice 1." C:\chemin\page1.jpg [C:\chemin\page2.jpg]
# Needs the server key loaded in the Windows SSH agent (ssh-add).
param(
  [Parameter(Mandatory)][string]$Consigne,
  [Parameter(Mandatory, ValueFromRemainingArguments)][string[]]$Fichiers
)
$ErrorActionPreference = 'Stop'
$ssh = 'C:\Windows\System32\OpenSSH\ssh.exe'
$scp = 'C:\Windows\System32\OpenSSH\scp.exe'
$dir = "/tmp/sn-compare-$(Get-Date -Format yyyyMMddHHmmss)"
& $ssh tsxmr-app-01 "mkdir -m 700 $dir"
$remote = @()
$i = 0
foreach ($f in $Fichiers) {
  # Uploaded under neutral names, so no file name needs quoting on the server.
  $name = "page$i$([IO.Path]::GetExtension($f).ToLower())"
  & $scp $f "tsxmr-app-01:$dir/$name"
  $remote += "$dir/$name"
  $i++
}
$quoted = "'" + ($Consigne -replace "'", "'\''") + "'"
# Afterwards only the uploaded copies and their temporary folder are removed.
$cleanup = ($remote | ForEach-Object { "rm -f $_" }) -join '; '
$report = & $ssh tsxmr-app-01 "/srv/sn/bin/compare.sh $quoted $($remote -join ' '); $cleanup; rmdir $dir"
$out = Join-Path $PSScriptRoot "..\comparaisons\comparaison-$(Get-Date -Format yyyyMMdd-HHmmss).md"
New-Item -ItemType Directory -Force (Split-Path $out) | Out-Null
$report | Out-File -Encoding utf8 $out
Write-Host "Rapport : $out"

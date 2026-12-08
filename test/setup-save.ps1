$ErrorActionPreference = 'Stop'
# Exercise the actual setup function without opening the GUI.
$scriptPath = Join-Path (Split-Path $PSScriptRoot -Parent) 'Setup-PoEHub.ps1'
$tokens = $null
$errors = $null
$ast = [System.Management.Automation.Language.Parser]::ParseFile($scriptPath,[ref]$tokens,[ref]$errors)
if($errors.Count -gt 0){throw ($errors | Out-String)}
$fn = $ast.Find({param($n) $n -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $n.Name -eq 'Write-PoEHubConfig'},$true)
if(!$fn){throw 'Save function not found'}
. ([scriptblock]::Create($fn.Extent.Text))
$dir = Join-Path ([IO.Path]::GetTempPath()) ('PoEHub save test ' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir | Out-Null
try {
    $path = Join-Path $dir 'config.json'
    $config = @{activeCharacter='Hero';characters=@{Hero=@{level=12;guidance=$false};Alt=@{level=30;guidance=$true;buildFile='C:\My Builds\Alt.build'}}}
    Write-PoEHubConfig -Path $path -Config $config
    $one = Get-Content -LiteralPath $path -Raw | ConvertFrom-Json
    if($one.activeCharacter -ne 'Hero' -or $one.characters.Alt.level -ne 30){throw 'Initial save failed'}
    $config.activeCharacter='Alt'
    Write-PoEHubConfig -Path $path -Config $config
    $two = Get-Content -LiteralPath $path -Raw | ConvertFrom-Json
    $backup = Get-Content -LiteralPath ($path+'.bak') -Raw | ConvertFrom-Json
    if($two.activeCharacter -ne 'Alt' -or $backup.activeCharacter -ne 'Hero'){throw 'Replacement or backup failed'}
    $config.characters.Alt.level=31
    Write-PoEHubConfig -Path $path -Config $config
    $three=Get-Content -LiteralPath $path -Raw | ConvertFrom-Json
    $backup=Get-Content -LiteralPath ($path+'.bak') -Raw | ConvertFrom-Json
    if($three.characters.Alt.level -ne 31 -or $backup.characters.Alt.level -ne 30 -or $three.characters.Hero.level -ne 12){throw 'Repeated replacement lost data'}
    if(@(Get-ChildItem -LiteralPath $dir -Filter '*.tmp').Count -ne 0){throw 'Temporary file leaked'}
    Write-Host 'PASS: first save, repeated replacement, profile preservation, backup and temp cleanup'
} finally {Remove-Item -LiteralPath $dir -Recurse -Force}

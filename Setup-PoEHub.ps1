$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()
$homePath = Join-Path $env:LOCALAPPDATA 'PoEHub'
New-Item -ItemType Directory -Force -Path $homePath | Out-Null
$configPath = Join-Path $homePath 'config.json'
function Discover-Log {
    $roots = @()
    if ($env:ProgramFiles) { $roots += (Join-Path $env:ProgramFiles 'Grinding Gear Games\Path of Exile 2\logs\Client.txt') }
    $pf86 = [Environment]::GetEnvironmentVariable('ProgramFiles(x86)')
    if ($pf86) { $roots += (Join-Path $pf86 'Steam\steamapps\common\Path of Exile 2\logs\Client.txt') }
    $steam = (Get-ItemProperty -Path 'HKCU:\Software\Valve\Steam' -ErrorAction SilentlyContinue).SteamPath
    if ($steam) {
        $roots += (Join-Path $steam 'steamapps\common\Path of Exile 2\logs\Client.txt')
        $vdf = Join-Path $steam 'steamapps\libraryfolders.vdf'
        if (Test-Path -LiteralPath $vdf) {
            foreach ($match in [regex]::Matches([IO.File]::ReadAllText($vdf), '"path"\s+"([^"]+)"')) {
                $library = $match.Groups[1].Value.Replace('\\','\')
                $roots += (Join-Path $library 'steamapps\common\Path of Exile 2\logs\Client.txt')
            }
        }
    }
    return ($roots | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | Select-Object -First 1)
}
$profiles = [ordered]@{}
$active = ''
$autoDetect = $true
$logPath = Discover-Log
if (Test-Path -LiteralPath $configPath) {
    $old = Get-Content -LiteralPath $configPath -Raw | ConvertFrom-Json
    $active = [string]$old.activeCharacter
    if ($null -ne $old.autoDetect) { $autoDetect = [bool]$old.autoDetect }
    if ($old.logPath) { $logPath = [string]$old.logPath }
    if ($old.characters) {
        foreach ($p in $old.characters.PSObject.Properties) {
            $profiles[$p.Name] = @{level=$p.Value.level;guidance=($p.Value.guidance -eq $true);buildFile=[string]$p.Value.buildFile}
        }
    }
}
$form = New-Object System.Windows.Forms.Form
$form.Text = 'PoEHub - Character Setup'
$form.ClientSize = New-Object System.Drawing.Size(700,435)
$form.StartPosition = 'CenterScreen'
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false
function Label($text,$x,$y,$w=650) {
    $c = New-Object System.Windows.Forms.Label
    $c.Text=$text; $c.SetBounds($x,$y,$w,24); $form.Controls.Add($c)
}
function Field($x,$y,$w) {
    $c=New-Object System.Windows.Forms.TextBox
    $c.SetBounds($x,$y,$w,25);$form.Controls.Add($c);return $c
}
function Button($text,$x,$y,$w) {
    $c=New-Object System.Windows.Forms.Button
    $c.Text=$text;$c.SetBounds($x,$y,$w,30);$form.Controls.Add($c);return $c
}
function Alert($text) { [void][System.Windows.Forms.MessageBox]::Show($text,'PoEHub') }
function Browse($filter) {
    $dialog=New-Object System.Windows.Forms.OpenFileDialog
    $dialog.Filter=$filter
    try { if($dialog.ShowDialog() -eq 'OK'){return $dialog.FileName} } finally {$dialog.Dispose()}
}
Label 'Path of Exile 2 log (Client.txt)' 16 12
$log=Field 16 38 546
$log.Text=[string]$logPath
$find=Button 'Browse...' 575 35 109
$find.Add_Click({$p=Browse 'Client log (Client.txt)|Client.txt|Text files (*.txt)|*.txt';if($p){$log.Text=$p}})
Label 'Saved character (select, or enter a new exact character name)' 16 80
$combo=New-Object System.Windows.Forms.ComboBox
$combo.DropDownStyle='DropDown'
$combo.SetBounds(16,106,546,26);$form.Controls.Add($combo)
foreach($name in $profiles.Keys){[void]$combo.Items.Add($name)}
$combo.Text=$active
$new=Button 'New' 575 104 109
Label 'Starting level (blank = unknown; previously captured levels take precedence)' 16 149
$level=Field 16 175 100
$guidance=New-Object System.Windows.Forms.CheckBox
$guidance.Text='Enable build guidance for this character'
$guidance.SetBounds(16,215,650,28);$form.Controls.Add($guidance)
Label 'Mobalytics exported .build file (optional)' 16 252
$build=Field 16 278 546
$pick=Button 'Browse...' 575 275 109
$pick.Add_Click({$p=Browse 'PoE2 build export (*.build)|*.build|JSON (*.json)|*.json';if($p){$build.Text=$p;$guidance.Checked=$true}})
$auto = New-Object System.Windows.Forms.CheckBox
$auto.Text='Automatically follow registered characters on named level-up'
$auto.Checked=$autoDetect
$auto.SetBounds(16,308,660,25);$form.Controls.Add($auto)
Label 'Save confirms this character live. Restart only if the log path changes.' 16 336
$save=Button 'Save' 16 364 110
$start=Button 'Save && Start' 137 364 150
$close=Button 'Close' 575 364 109
$tools=Button 'Tools && Notes' 302 364 150
$tools.Add_Click({Start-Process -FilePath (Join-Path $PSScriptRoot 'Tools-PoEHub.cmd') -WorkingDirectory $PSScriptRoot})
function Load-Profile {
    $p=$profiles[$combo.Text]
    $level.Text=if($p){[string]$p.level}else{''}
    $guidance.Checked=if($p){[bool]$p.guidance}else{$false}
    $build.Text=if($p){[string]$p.buildFile}else{''}
}
$combo.Add_SelectedIndexChanged({Load-Profile})
$new.Add_Click({$combo.SelectedIndex=-1;$combo.Text='';Load-Profile;$combo.Focus()})
Load-Profile
function Write-PoEHubConfig {
    param([Parameter(Mandatory=$true)][string]$Path,[Parameter(Mandatory=$true)]$Config)
    $fullPath = [IO.Path]::GetFullPath($Path)
    $tmp = $fullPath + '.' + [Guid]::NewGuid().ToString('N') + '.tmp'
    $backup = $fullPath + '.bak'
    try {
        $json = $Config | ConvertTo-Json -Depth 12
        [IO.File]::WriteAllText($tmp,$json,(New-Object System.Text.UTF8Encoding($false)))
        if ([IO.File]::Exists($fullPath)) {
            [IO.File]::Replace($tmp,$fullPath,$backup)
        } else {
            [IO.File]::Move($tmp,$fullPath)
        }
    } finally {
        if ([IO.File]::Exists($tmp)) { [IO.File]::Delete($tmp) }
    }
}

function Save-Profile {
    $name=$combo.Text.Trim()
    if(!$name){Alert 'Enter the exact character name.';return $false}
    if(!(Test-Path -LiteralPath $log.Text -PathType Leaf)){Alert 'Select an existing Client.txt file.';return $false}
    $n=$null
    if($level.Text.Trim()){
        $parsed=0
        if(![int]::TryParse($level.Text.Trim(),[ref]$parsed) -or $parsed -lt 1 -or $parsed -gt 100){Alert 'Level must be between 1 and 100, or blank.';return $false}
        $n=$parsed
    }
    if($guidance.Checked){
        if(!(Test-Path -LiteralPath $build.Text -PathType Leaf)){Alert 'Select a build export, or disable build guidance.';return $false}
        try {
            $b=Get-Content -LiteralPath $build.Text -Raw | ConvertFrom-Json
            if(!$b.name){throw 'Missing build name'}
        } catch {Alert 'This is not a recognized named JSON build export.';return $false}
    }
    $profiles[$name]=@{level=$n;guidance=$guidance.Checked;buildFile=$build.Text.Trim()}
    $config=@{logPath=$log.Text.Trim();activeCharacter=$name;characters=$profiles;autoDetect=$auto.Checked;confirmedUtc=[DateTime]::UtcNow.ToString('o')}
    Write-PoEHubConfig -Path $configPath -Config $config
    if(!$combo.Items.Contains($name)){[void]$combo.Items.Add($name)}
    return $true
}
$save.Add_Click({try {if(Save-Profile){Alert 'Configuration saved.'}} catch {Alert $_.Exception.Message}})
$start.Add_Click({try {
    if(!(Get-Command node -ErrorAction SilentlyContinue)){Alert 'Install Node.js 22 or newer first.';return}
    if(Save-Profile){
        $answer = [System.Windows.Forms.MessageBox]::Show('Start a collector only if one is not already running. If it is running, choose No; your saved selection will apply live.','PoEHub','YesNo')
        if($answer -eq 'Yes'){Start-Process -FilePath (Join-Path $PSScriptRoot 'Start-PoEHub.cmd') -WorkingDirectory $PSScriptRoot}
        $form.Close()
    }
} catch {Alert $_.Exception.Message}})
$close.Add_Click({$form.Close()})
[void]$form.ShowDialog()

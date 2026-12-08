$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()
$root=Join-Path $env:LOCALAPPDATA 'PoEHub'
$configPath=Join-Path $root 'config.json'
if(!(Test-Path $configPath)){[void][Windows.Forms.MessageBox]::Show('Run Setup-PoEHub.cmd first.');exit}
$cfg=Get-Content -LiteralPath $configPath -Raw|ConvertFrom-Json
$notesPath=Join-Path $root 'notes.json'
$notes=[ordered]@{}
if(Test-Path $notesPath){$obj=Get-Content -LiteralPath $notesPath -Raw|ConvertFrom-Json;foreach($p in $obj.PSObject.Properties){$notes[$p.Name]=$p.Value}}
$form=New-Object Windows.Forms.Form
$form.Text='PoEHub - Tools and character notes'
$form.ClientSize=New-Object Drawing.Size(780,620)
$form.StartPosition='CenterScreen'
function Label($t,$x,$y,$w=740){$a=New-Object Windows.Forms.Label;$a.Text=$t;$a.SetBounds($x,$y,$w,22);$form.Controls.Add($a)}
function TextField($x,$y,$w,$h,$multi=$false){$a=New-Object Windows.Forms.TextBox;$a.Multiline=$multi;if($multi){$a.ScrollBars='Vertical'};$a.SetBounds($x,$y,$w,$h);$form.Controls.Add($a);return $a}
function Button($t,$x,$y,$w){$a=New-Object Windows.Forms.Button;$a.Text=$t;$a.SetBounds($x,$y,$w,32);$form.Controls.Add($a);return $a}
Label 'Character' 16 12
$char=New-Object Windows.Forms.ComboBox
$char.DropDownStyle='DropDownList';$char.SetBounds(16,34,740,28);$form.Controls.Add($char)
foreach($p in $cfg.characters.PSObject.Properties){[void]$char.Items.Add($p.Name)}
$char.SelectedItem=$cfg.activeCharacter
if($char.SelectedIndex -lt 0 -and $char.Items.Count){$char.SelectedIndex=0}
Label 'Build guide URL (reference only; use Setup to import the .build export)' 16 72
$url=TextField 16 95 600 26
$open=Button 'Open guide' 630 92 126
Label 'Gear notes / current equipment (manual; paste item text or your own notes)' 16 133
$gear=TextField 16 156 740 98 $true
Label 'Campaign and endgame objectives (manual checklist; one line per objective)' 16 266
$goals=TextField 16 289 740 98 $true
$save=Button 'Save notes' 16 399 135
$tree=Button 'Refresh passive names' 16 448 220
$hist=Button 'Scan log history' 248 448 170
$diag=Button 'Diagnostics' 430 448 135
$out=TextField 16 490 740 110 $true
$out.ReadOnly=$true
function LoadNotes{$n=$notes[[string]$char.SelectedItem];$url.Text=[string]$n.url;$gear.Text=[string]$n.gear;$goals.Text=[string]$n.goals}
$char.Add_SelectedIndexChanged({LoadNotes});LoadNotes
$open.Add_Click({try{$u=[uri]$url.Text;if(!$u.IsAbsoluteUri -or $u.Scheme -ne 'https'){throw 'Enter an HTTPS guide URL.'};Start-Process $u.AbsoluteUri}catch{$out.Text=$_.Exception.Message}})
$save.Add_Click({try{
 if(!$char.SelectedItem){throw 'Select a character.'}
 $notes[[string]$char.SelectedItem]=@{url=$url.Text.Trim();gear=$gear.Text;goals=$goals.Text}
 $tmp=$notesPath+'.'+[Guid]::NewGuid().ToString('N')+'.tmp'
 [IO.File]::WriteAllText($tmp,($notes|ConvertTo-Json -Depth 8),(New-Object Text.UTF8Encoding($false)))
 if([IO.File]::Exists($notesPath)){[IO.File]::Replace($tmp,$notesPath,$notesPath+'.bak')}else{[IO.File]::Move($tmp,$notesPath)}
 $out.Text='Saved. The running companion will pick up changes.'
}catch{$out.Text=$_.Exception.Message}})
function RunTool($cmd){try{$out.Text=(& node (Join-Path $PSScriptRoot 'tools.mjs') $cmd 2>&1|Out-String)}catch{$out.Text=$_.Exception.Message}}
$tree.Add_Click({RunTool 'tree'});$hist.Add_Click({RunTool 'history'});$diag.Add_Click({RunTool 'diagnostics'})
[void]$form.ShowDialog()

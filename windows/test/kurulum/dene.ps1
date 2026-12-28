[Console]::OutputEncoding = [Text.Encoding]::UTF8
$null = New-Item C:\dosely -ItemType Directory -Force; Copy-Item *.exe, *.ps1 C:\dosely; icacls C:\dosely /grant 'Everyone:(OI)(CI)F' | Out-Null
$s = [Guid]::NewGuid().ToString() + 'aA1!'; $g = ConvertTo-SecureString $s -AsPlainText -Force
New-LocalUser deneme -Password $g | Out-Null; Add-LocalGroupMember Users deneme
$p = Start-Process powershell '-NoProfile -ExecutionPolicy Bypass -File C:\dosely\normal.ps1' -Credential (New-Object PSCredential "$env:COMPUTERNAME\deneme", $g) -LoadUserProfile -WorkingDirectory C:\dosely -PassThru -RedirectStandardOutput C:\dosely\n.txt -RedirectStandardError C:\dosely\nh.txt
if (-not $p.WaitForExit(90000)) { 'zaman asimi' }
Get-Content C:\dosely\n.txt, C:\dosely\nh.txt

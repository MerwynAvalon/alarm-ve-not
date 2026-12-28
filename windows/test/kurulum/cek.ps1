# Ekran goruntusu. Kullanim: cek.ps1 <ad>
param($ad)
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$e = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
$b = New-Object System.Drawing.Bitmap $e.Width, $e.Height
$g = [System.Drawing.Graphics]::FromImage($b); $g.CopyFromScreen(0, 0, 0, 0, $b.Size); $b.Save("$PWD\sonuc\$ad.png"); $g.Dispose(); $b.Dispose()

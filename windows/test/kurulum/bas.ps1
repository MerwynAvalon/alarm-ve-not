# Ekrandaki bildirimin bir dugmesine basar. Kullanim: bas.ps1 <dugme adi>
param($ad)
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
$kosul = New-Object System.Windows.Automation.AndCondition (New-Object System.Windows.Automation.PropertyCondition ([System.Windows.Automation.AutomationElement]::NameProperty, $ad)), (New-Object System.Windows.Automation.PropertyCondition ([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Button))
$kok = [System.Windows.Automation.AutomationElement]::RootElement
$d = $null
foreach ($i in 1..10) {
  foreach ($p in $kok.FindAll('Children', [System.Windows.Automation.Condition]::TrueCondition)) {
    if ($p.Current.ClassName -ne 'Windows.UI.Core.CoreWindow') { continue }
    $d = $p.FindFirst('Descendants', $kosul); if ($d) { break }
  }
  if ($d) { break }; Start-Sleep -Milliseconds 500
}
if (-not $d) { "dugme yok: $ad"; $kok.FindAll('Children', [System.Windows.Automation.Condition]::TrueCondition) | ForEach-Object { "$($_.Current.ClassName) | $($_.Current.Name)" }; exit 1 }
$d.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke(); "basildi: $ad"

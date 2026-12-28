# Fareyle tiklar; bildirimin dugmeleri ekranda hep ayni yerdedir (1024x768, tek bildirim). Kullanim: bas.ps1 <x> <y>
param([int]$x, [int]$y)
Add-Type 'using System.Runtime.InteropServices; public static class Fare { [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y); [DllImport("user32.dll")] static extern void mouse_event(uint b, int x, int y, uint d, System.UIntPtr e); public static void Tikla(int x, int y) { SetCursorPos(x - 3, y); System.Threading.Thread.Sleep(200); SetCursorPos(x, y); System.Threading.Thread.Sleep(300); mouse_event(2, 0, 0, 0, System.UIntPtr.Zero); System.Threading.Thread.Sleep(80); mouse_event(4, 0, 0, 0, System.UIntPtr.Zero); } }'
[Fare]::Tikla($x, $y)

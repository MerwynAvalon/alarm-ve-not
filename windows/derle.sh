#!/bin/bash
# Kullanım: derle.sh <sürüm, örn. 1.0>  — build/Dosely-Kurulum-<sürüm>.exe üretir. Linux'ta çalışır; node ve dotnet SDK 8 ister.
set -euo pipefail
cd "$(dirname "$0")"
surum="$1"
export DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1
rm -rf build
[ -d node_modules ] || npm ci
npm run -s test > /dev/null
npm run -s web
dotnet build kabuk -c Release -p:Surum="$surum" -o build/program -v quiet
rm -f build/program/*.xml build/program/*.pdb build/program/*Wpf.dll
rm -rf build/program/runtimes/win-x86
cp -r build/web build/program/web
(cd build/program && zip -qr ../paket.zip .)
dotnet build kurulum -c Release -p:Surum="$surum" -p:Paket="$PWD/build/paket.zip" -o build/kurulum -v quiet
cp build/kurulum/Dosely-Kurulum.exe "build/Dosely-Kurulum-$surum.exe"
ls -l "build/Dosely-Kurulum-$surum.exe"

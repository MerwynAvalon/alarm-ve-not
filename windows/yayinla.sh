#!/bin/bash
# Kullanım: yayinla.sh <klasör> <sürüm> "<yenilikler>"  — derle.sh çıktısını, zip'ini ve windows.json'u klasöre koyar (commit/push ayrıca).
# Depo köküne konup main'e itilince hem uygulama içi güncelleme hem indir/ sayfası yeni sürümü görür.
set -euo pipefail
exe="$(cd "$(dirname "$0")" && pwd)/build/Dosely-Kurulum-$2.exe"
if strings -el "$(dirname "$exe")/program/Dosely.exe" | grep -q remote-debugging; then echo "Bu deneme sürümü, yayınlanmaz" >&2; exit 1; fi
cp "$exe" "$1/"
rm -f "$1/Dosely-Kurulum-$2.zip"
(cd "$1" && zip -qX "Dosely-Kurulum-$2.zip" "Dosely-Kurulum-$2.exe")
python3 - "$1" "$2" "$3" "$(sha256sum "$exe" | cut -d' ' -f1)" <<'P'
import json,sys
k,s,n,h=sys.argv[1:]
json.dump({"surum":s,"notlar":n,"dosya":f"Dosely-Kurulum-{s}.exe","zip":f"Dosely-Kurulum-{s}.zip","sha256":h},open(k+"/windows.json","w"),ensure_ascii=False,indent=2)
P

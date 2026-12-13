#!/bin/bash
# Uso: release-download.sh <zip> <versão>
# Publica o programa no branch "download" do GitHub: a página de convite e a atualização automática baixam daqui.
set -e
ZIP=$1; VER=$2
rm -rf /tmp/dl && mkdir /tmp/dl && cd /tmp/dl
split -b 49M -d -a 1 "$ZIP" Vubby-Windows.zip.part
N=$(ls Vubby-Windows.zip.part* | wc -l)
SHA=$(sha256sum "$ZIP" | cut -c1-64)
echo "{\"version\":\"$VER\",\"size\":$(stat -c%s "$ZIP"),\"parts\":$N,\"sha256\":\"$SHA\"}" > info.json
git init -q -b download && git add -A && git -c user.name="Giem Tech" -c user.email="giemtechdigital@gmail.com" commit -qm "Vubby $VER para baixar"
git remote add origin https://github.com/giemtech/giem-talk && git -c push.negotiate=true push -q -f origin download 2>/dev/null
echo "SIZE=$(stat -c%s "$ZIP") PARTS=$N"

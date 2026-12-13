#!/bin/bash
# Uso: release-download.sh <zip> <versão>  → publica o programa na página de convite (branch "download" do GitHub)
set -e
ZIP=$1; VER=$2
rm -rf /tmp/dl && mkdir /tmp/dl && cd /tmp/dl
split -b 49M -d -a 1 "$ZIP" Vubby-Windows.zip.part
N=$(ls Vubby-Windows.zip.part* | wc -l)
echo "{\"version\":\"$VER\",\"size\":$(stat -c%s "$ZIP")}" > info.json
git init -q -b download && git add -A && git -c user.name="Giem Tech" -c user.email="giemtechdigital@gmail.com" commit -qm "Vubby $VER para baixar"
git remote add origin https://github.com/giemtech/giem-talk && git -c push.negotiate=true push -q -f origin download
echo "SIZE=$(stat -c%s "$ZIP") PARTS=$N"

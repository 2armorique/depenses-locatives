#!/bin/sh
# Écrit l'heure de publication (heure de Paris) dans version.js et version.json
T=$(TZ=Europe/Paris date +%Y-%m-%dT%H:%M:%S%:z)
echo "window.BUILD='$T';" > version.js
echo "{\"build\":\"$T\"}" > version.json

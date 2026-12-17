#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail

# A lancer depuis la racine du dépôt DASH FLASH déjà cloné.
ROOT="$(git rev-parse --show-toplevel 2>/dev/null)" || { echo "Lance ce script depuis le dépôt Git DASH FLASH."; exit 1; }
cd "$ROOT"

pkg update -y
pkg install -y git nodejs-lts postgresql unzip

if [ ! -f package.json ]; then echo "package.json introuvable."; exit 1; fi
if [ -f .env.local ]; then echo ".env.local déjà présent : conservé."; else
  cp .env.example .env.local
  echo "Fichier .env.local créé. Ajoute les valeurs localement sans les committer."
fi

npm ci
npm run lint
npm run build

echo "Installation et contrôles locaux terminés. Aucun push ni déploiement automatique n'a été lancé."

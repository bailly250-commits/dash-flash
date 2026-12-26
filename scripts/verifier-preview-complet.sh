#!/usr/bin/env bash
# Full regression in an isolated local checkout, never live Supabase, Stripe or production.
set -euo pipefail
cd "$(dirname "$0")/.."
# Prevent accidental inherited deployment / test credentials from pointing a local test elsewhere.
unset VERCEL VERCEL_ENV NEXT_PUBLIC_SUPABASE_URL NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY SUPABASE_SERVICE_ROLE_KEY
unset DASH_FLASH_TEST_PUBLISHABLE_KEY DASH_FLASH_TEST_SERVICE_ROLE_KEY STRIPE_SECRET_KEY STRIPE_WEBHOOK_SECRET STRIPE_PRICE_ID
unset TEST_LIVE_ADDRESS PLAYWRIGHT_MODULE TEST_ADMIN TEST_TVA_BROWSER TEST_TEAM_BROWSER TEAM_DEMO_SCRIPT
unset DASH_FLASH_HELP_AI_ENABLED OPENAI_API_KEY OPENAI_HELP_MODEL DASH_FLASH_LEGAL_APPROVED
export NEXT_TELEMETRY_DISABLED=1
: "${PGLITE_MODULE:?Set an absolute local path to @electric-sql/pglite/dist/index.js}"
: "${CHROMIUM_PATH:?Set the local Chromium executable path}"
test -f "$PGLITE_MODULE";test -x "$CHROMIUM_PATH"
python -c 'import playwright'
echo '=== DASH FLASH : CONTROLES AUTOMATIQUES LOCAUX ==='
date -Iseconds
run(){ printf '\n=== %s ===\n' "$1";shift;"$@"; }
run 'Lint' npm run lint
run 'TypeScript' node_modules/.bin/tsc --noEmit
run 'Compilation production Next.js (locale)' npm run build
run 'Tests unitaires' node --test tests/*.test.mjs
for name in tenant-security subscription-rls professional-siret document-issuance flash-equipe-rls; do
 run "PostgreSQL isole : $name" node "tests/$name.mjs"
done
run 'Routes HTTP, clients, facturation et administration (API simulee)' env TEST_ADMIN=1 node tests/http-preview-smoke.mjs
run 'Controle TVA et interface documents dans Chromium' env TEST_TVA_BROWSER=1 node tests/http-preview-smoke.mjs
run 'Vitrine et SEO' node tests/seo-preview.mjs
run 'Flash Equipe, photos, droits et navigateur 5 tailles' env TEST_TEAM_BROWSER=1 node tests/flash-equipe-http.mjs
echo '=== TOUS LES CONTROLES LOCAUX PASSES ==='
echo 'Le veritable environnement Supabase/Vercel Preview reste a valider apres application.'

# DASH FLASH — lancement depuis Android / Termux

1. Télécharger et extraire ce ZIP dans un nouveau dossier (ne pas écraser le dépôt original).
2. Ouvrir Termux et accéder au dossier du dépôt Git.
3. Lancer `bash scripts/backup-supabase-termux.sh` avant toute migration.
4. Dans Supabase SQL Editor, exécuter `supabase/migrations/20261216120000_finalization.sql`.
5. Ajouter les variables listées dans `.env.example` dans Vercel. Secrets uniquement côté serveur.
6. Configurer Stripe en mode test et le webhook `/api/stripe/webhook`.
7. Lancer `bash scripts/setup-termux.sh`.
8. Après succès, vérifier `git status`, puis `git add`/`git commit`/`git push` manuellement. Vercel déploiera selon le branchement Git existant.

Aucun paiement live, aucune modification de compte externe et aucun déploiement n'est déclenché par ces scripts.


**Important migrations :** pour cette base déjà initialisée manuellement, exécuter uniquement la migration groupée indiquée dans cette notice via SQL Editor. Ne lance pas `supabase db push` tant que l historique local des migrations n a pas été aligné avec la table `supabase_migrations.schema_migrations` du projet; sinon Supabase CLI pourrait tenter de rejouer les migrations initiales.

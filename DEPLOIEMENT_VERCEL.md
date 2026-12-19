# DASH FLASH — guide de mise à jour et de déploiement

## 1. Préparer Supabase sans perdre les données

1. Ouvrir le projet Supabase utilisé par Dash Flash.
2. Dans **SQL Editor**, vérifier quelles migrations ont déjà été exécutées.
3. N'exécuter qu'une seule fois chaque migration manquante, dans cet ordre :
   - `supabase/migrations/20261214190000_initial_schema.sql`
   - `supabase/migrations/20261215110000_agenda_appointments.sql`
   - `supabase/migrations/20261215120000_company_business_details.sql`
   - `supabase/migrations/20261215130000_document_lines.sql`
   - `supabase/migrations/20261215224000_chantiers.sql`
   - `supabase/migrations/20261216090000_billing_subscriptions.sql`
4. La dernière migration est additive : elle crée les tables d'abonnement, le réglage de durée d'essai et les abonnements d'essai manquants. Elle ne supprime pas les clients, devis, factures, règlements ou rendez-vous existants.
5. Pour changer la durée d'essai des nouveaux comptes (exemple : 21 jours) :

```sql
update public.billing_settings
set trial_days = 21, updated_at = now()
where singleton = true;
```

La valeur autorisée est comprise entre 0 et 365 jours. Cette modification ne change pas la durée d'essai déjà attribuée aux entreprises existantes.

## 2. Variables d'environnement

Copier les noms ci-dessous dans les paramètres Vercel. Ne jamais coller les valeurs secrètes dans GitHub, dans ce ZIP ou dans le code source.

| Variable | Obligatoire | Usage |
|---|---:|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Oui | URL du projet Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Oui | Clé publique publishable Supabase (ou ancienne clé anon compatible) |
| `APP_URL` | Oui en production | URL canonique HTTPS, sans slash final |
| `STRIPE_SECRET_KEY` | Pour les paiements | Clé secrète Stripe, côté serveur uniquement |
| `STRIPE_WEBHOOK_SECRET` | Pour les paiements | Secret de signature du webhook Stripe |
| `STRIPE_PRICE_ID` | Pour les paiements | Identifiant du tarif récurrent mensuel créé dans Stripe |
| `SUPABASE_SERVICE_ROLE_KEY` | Pour les paiements | Clé d'administration Supabase utilisée uniquement par le webhook côté serveur |

Le fichier `.env.example` contient les noms sans valeur. Pour le développement local, créer `.env.local` et le garder hors de Git.

## 3. Préparer Stripe

1. Créer un produit Dash Flash et un prix récurrent mensuel dans Stripe.
2. Copier l'identifiant du prix dans `STRIPE_PRICE_ID`.
3. Activer le portail client dans Stripe, puis autoriser les fonctions voulues : consultation des factures, mise à jour du moyen de paiement, changement d'offre et résiliation.
4. Créer un endpoint webhook : `https://VOTRE-DOMAINE/api/stripe/webhook`.
5. Sélectionner les événements :
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.payment_succeeded`
   - `invoice.payment_failed`
6. Copier le secret de signature fourni par Stripe dans `STRIPE_WEBHOOK_SECRET`.
7. Commencer en mode test Stripe. Ne passer en mode live qu'après les tests de paiement, webhook, renouvellement, échec de paiement et résiliation.

Le code ne valide pas à lui seul un paiement : le statut est synchronisé à partir des événements Stripe signés. La configuration du portail client et le test réel des parcours restent à effectuer.

## 4. Mettre à jour GitHub

Depuis le dossier du projet décompressé :

```bash
git status
git add .
git commit -m "Finalisation Dash Flash : chantiers, abonnements et Stripe"
git push origin main
```

Si la branche principale du dépôt porte un autre nom, remplacer `main` par son nom. Vérifier avant le push que `.env.local` n'apparaît pas dans `git status`.

## 5. Déployer sur Vercel

1. Ouvrir le projet Vercel relié au dépôt GitHub.
2. Dans **Settings → Environment Variables**, ajouter les variables nécessaires ci-dessus pour Production et, si souhaité, Preview.
3. Vérifier que `APP_URL` correspond au domaine utilisé pour l'environnement concerné.
4. Lancer un déploiement depuis la branche principale.
5. Vérifier les logs de build et ouvrir l'application sur ordinateur et téléphone.
6. Dans Supabase → Authentication → URL Configuration, définir le domaine public comme Site URL et autoriser `https://VOTRE-DOMAINE/auth/callback`.
7. Vérifier les paramètres CORS / URL autorisées du projet Supabase si votre configuration l'exige.

## 6. Contrôles fonctionnels après déploiement

- Créer un compte professionnel de test, confirmer son e-mail, se connecter et se déconnecter.
- Créer deux comptes d'entreprise distincts et vérifier que chacun ne voit aucune donnée de l'autre.
- Tester création / modification / suppression d'un client sans historique associé.
- Créer un devis avec plusieurs lignes, le modifier, changer son statut, afficher puis imprimer le PDF.
- Créer une facture, enregistrer un règlement partiel puis complet, vérifier le restant dû et le PDF.
- Créer, modifier et annuler un rendez-vous; vérifier l'agenda et Flash Pilote.
- Créer un chantier, ajouter des tâches, faire évoluer leur statut et l'avancement du chantier.
- Vérifier les montants, dates et coordonnées sur téléphone, tablette et ordinateur.
- Tester Stripe en mode test : checkout, notification webhook, renouvellement, paiement échoué, portail client et résiliation.

## 7. Limites connues de cette livraison

- Les identifiants Supabase, Stripe et Vercel appartiennent au propriétaire du projet et doivent être renseignés dans ses comptes.
- La compilation Next.js et ESLint n'ont pas pu être exécutées dans l'environnement de préparation car les dépendances npm n'étaient pas installées et l'accès au registre npm a expiré. Le contrôle syntaxique TypeScript/TSX a été réalisé séparément.
- Aucune connexion réelle à votre base Supabase ni aucun paiement Stripe réel n'a été exécuté depuis cet environnement.
- Le verrouillage des fonctionnalités après expiration de l'essai n'est pas activé dans cette livraison. Il doit être validé avec votre politique commerciale avant d'être activé, pour ne pas risquer de bloquer les comptes ou données existants.
- Les PDF existants sont des documents imprimables; ils ne constituent pas une certification de conformité à la facturation électronique réglementaire.
\n\n## Livraison finale assistée Termux (à faire en mode test)\n\n### Fichiers ajoutés\n- `supabase/migrations/20261216120000_finalization.sql` : migration groupée chantiers, facturation et journal webhook. Elle est transactionnelle et additive.\n- `scripts/backup-supabase-termux.sh` : sauvegarde PostgreSQL format custom et checksum SHA-256.\n- `scripts/setup-termux.sh` : dépendances Android/Termux, `npm ci`, lint et build.\n\n### Sauvegarde avant migration\nDans Termux, depuis le dépôt : `bash scripts/backup-supabase-termux.sh`. Installer `postgresql` si nécessaire. Le script demande l'URL de connexion sans l'afficher et écrit le dump sous `$HOME/dash-flash-backups`. Garder une copie hors du téléphone. Ne pas restaurer sur la production avec `pg_restore --clean`.\n\n### Supabase\nDans SQL Editor, exécuter `supabase/migrations/20261216120000_finalization.sql` après la sauvegarde. Ce fichier remplace l'exécution séparée des deux migrations chantiers/facturation pour une base où les quatre tables ciblées sont absentes. Ne pas exécuter en plus les anciennes migrations de chantiers/facturation. Les migrations initiales antérieures doivent déjà être appliquées.\n\n### Stripe en TEST\nCréer un produit et un tarif récurrent dans Stripe en mode test, puis renseigner `STRIPE_PRICE_ID`. Créer le webhook vers `https://DOMAINE/api/stripe/webhook` avec les événements `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_succeeded`, `invoice.payment_failed`. Renseigner le secret de signature `STRIPE_WEBHOOK_SECRET`. Le portail client doit être activé/configuré dans Stripe Dashboard. Aucun paiement ne doit être testé en mode live avant validation.\n\n### Vercel\nAjouter les variables de `.env.example` dans Project → Settings → Environment Variables. `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `APP_URL` sont requises pour l'app; les quatre variables Stripe/Supabase service-role sont requises pour le paiement et le webhook. Ne jamais mettre `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY` ou `STRIPE_WEBHOOK_SECRET` dans Git, une variable `NEXT_PUBLIC_`, un ticket ou une capture. Redéployer après modification des variables.\n\n### Termux\nAprès avoir copié ce projet dans le dossier du dépôt existant, exécuter `bash scripts/setup-termux.sh`. Ce script ne pousse pas vers GitHub et ne déploie pas sur Vercel. Vérifier `git status`, puis committer/pousser manuellement après contrôle de `.env.local` et de l'absence de secrets.\n\n### Limites restant à valider\nLa migration et les fichiers ont été préparés à partir du ZIP fourni, mais aucune connexion directe à vos comptes Supabase, Stripe, GitHub ou Vercel n'a été effectuée. La durée d'essai et le déclenchement automatique sont configurés côté base; l'app affiche l'état mais le verrouillage fonctionnel après expiration n'est volontairement pas activé. Les tests de parcours doivent être faits avec des comptes de test et Stripe test.\n
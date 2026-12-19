# Dash Flash

Dash Flash est une application mobile-first pour les indépendants, TPE, PME et autres entreprises. Il met en avant l’essentiel : les actions du jour, les devis à relancer, les factures à encaisser et les coordonnées clients. Les données sont séparées par entreprise avec Supabase Row Level Security (RLS).

## Fonctions du MVP

- **Flash Pilote** : les trois actions les plus prioritaires, classées selon une règle explicable (factures les plus anciennes en retard, devis à relancer, puis rendez-vous à venir). Les relances sont préparées pour validation par l’utilisateur; aucun message n’est envoyé automatiquement.
- **Radar Devis** : création, modification, envoi, acceptation, refus, dates de relance et lignes détaillées avec calcul automatique des montants.
- **Radar Argent** : factures, lignes détaillées, échéances, règlements partiels ou complets et restant dû calculé à partir des paiements.
- **Agenda Flash** : calendrier mensuel, rendez-vous associés aux clients, modification et annulation; rendez-vous du jour affichés dans Flash.
- **Chantier Flash** : création et suivi des chantiers, client, dates, adresse, budget estimé, progression et tâches planifiées.
- **Clients** : coordonnées, devis, factures et totaux facturés, encaissés et dus.
- **Mon entreprise** : coordonnées professionnelles et informations légales enregistrées par entreprise, réutilisées dans les aperçus PDF.
- **Aperçu PDF** : impression ou enregistrement au format PDF des fiches de devis et de factures.
- **Authentification** : inscription, confirmation d’adresse e-mail, connexion et déconnexion.
- **Abonnements** : période d’essai configurable, checkout Stripe et portail client pour gérer le renouvellement et la résiliation (après configuration Stripe).
- **Sécurité** : isolation multi-entreprise par RLS. La clé Supabase d’administration est utilisée uniquement côté serveur par le webhook Stripe pour synchroniser les abonnements; elle n’est jamais exposée au navigateur.

Les prestations, quantités, prix unitaires HT et taux de TVA sont saisis par l’utilisateur. Dash Flash calcule les totaux HT, TVA et TTC à partir de ces lignes et n’invente aucune prestation, aucun prix, aucune dette, échéance ou transaction. Les anciens devis et factures restent inchangés et conservent leurs montants; ils peuvent être détaillés lors d’une modification.

Les PDF sont des aperçus imprimables créés avec les données enregistrées. Les coordonnées professionnelles sont propres à chaque entreprise et modifiables depuis « Mon entreprise ». Les informations manquantes ou à vérifier sont signalées, et les documents ne sont donc pas présentés comme définitifs ou juridiquement conformes. L’impression ou l’enregistrement PDF ne constitue pas une facturation électronique réglementaire.

## Installation locale

Prérequis : Node.js 20.9 ou supérieur et npm.

```bash
npm install
cp .env.example .env.local
```

Renseignez dans `.env.local` les valeurs du projet Supabase indiqué ci-dessous. `.env.local` est ignoré par Git. Ne copiez aucune clé réelle dans le dépôt.

## Créer et configurer le projet Supabase

1. Créez un projet Supabase de test ou de production.
2. Dans **Project Settings → API**, récupérez l’URL du projet et la clé publishable. Renseignez uniquement ces deux valeurs dans `.env.local` :

   ```dotenv
   NEXT_PUBLIC_SUPABASE_URL=
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
   ```

3. Dans le **SQL Editor**, appliquez les migrations du dossier `supabase/migrations` dans l’ordre chronologique des noms : `20261214190000_initial_schema.sql`, `20261215110000_agenda_appointments.sql`, `20261215120000_company_business_details.sql`, `20261215130000_document_lines.sql`, `20261215224000_chantiers.sql`, puis `20261216090000_billing_subscriptions.sql`. Si une migration a déjà été appliquée, ne la rejouez pas : appliquez uniquement les migrations manquantes.
4. Dans **Authentication → Providers**, activez l’authentification par e-mail. Configurez la confirmation des e-mails selon votre environnement.
5. Dans **Authentication → URL Configuration**, définissez la Site URL locale (`http://localhost:3000`) et autorisez `http://localhost:3000/auth/callback` ainsi que `https://<votre-domaine>/auth/callback`.
6. Au premier compte, le déclencheur SQL crée l’entreprise et le profil depuis le nom d’entreprise fourni à l’inscription. L’application ne reçoit jamais le droit de choisir un autre `company_id`.

### Données de démonstration

`supabase/seed.sql` ne contient que des valeurs explicitement fictives. Pour l’utiliser en sécurité, créez un compte de test dont le nom d’entreprise est exactement **Atelier Démo fictif**, puis exécutez le seed dans le SQL Editor de votre projet de test. Le script s’arrête s’il ne trouve pas exactement un espace portant ce nom. Ne l’exécutez pas dans une entreprise contenant des données réelles.

## Contrôle RLS

Les migrations activent RLS sur les tables de l’application. Les policies utilisent le `company_id` du profil lié à `auth.uid()`; le rôle `authenticated` ne peut pas insérer ni modifier son profil ou son rattachement d’entreprise. Les clés étrangères composées imposent également que devis, factures, paiements, alertes et rendez-vous référencent des lignes de la même entreprise.

Pour contrôler l’isolation, créez deux comptes de test avec des entreprises distinctes, ajoutez des données dans chaque espace et vérifiez que chaque compte ne voit que ses propres enregistrements. Les routes privées refusent l’accès si la configuration Supabase est absente ou invalide.

Ne commitez jamais de clé `service_role`, mot de passe, token ou fichier `.env` dans ce projet. La clé `SUPABASE_SERVICE_ROLE_KEY` est strictement réservée au webhook Stripe côté serveur, uniquement si vous activez la facturation. La clé publishable n’est pas un remplacement des policies RLS.

## Lancement et vérifications

```bash
npm run dev
npm run lint
npm run build
```

Ouvrez [http://localhost:3000](http://localhost:3000).

## Déploiement Vercel

1. Importez `bailly250-commits/dash-flash` dans Vercel.
2. Ajoutez `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` aux environnements Production et Preview du projet Vercel.
3. Appliquez la migration SQL avant la première inscription.
4. Ajoutez l’URL de production et le callback `/auth/callback` à la configuration des URL autorisées Supabase.
5. Déployez. Aucune valeur réelle n’est requise dans GitHub.


## Abonnements et Stripe

La migration `20261216090000_billing_subscriptions.sql` ajoute les tables d'abonnement sans supprimer ni modifier les données métier. Elle crée un essai gratuit de 14 jours par défaut, y compris pour les entreprises existantes qui n'ont pas encore de ligne d'abonnement. Pour modifier la durée par défaut, exécutez dans le SQL Editor Supabase :

```sql
update public.billing_settings
set trial_days = 21, updated_at = now()
where singleton = true;
```

La valeur est exprimée en jours (0 à 365) et s'applique aux nouvelles entreprises créées après la modification. Les essais déjà attribués ne sont pas recalculés.

Pour Stripe, créez un produit et un tarif récurrent mensuel dans le Dashboard Stripe, puis configurez les variables serveur listées dans `.env.example`. Activez également le portail client dans Stripe (Billing → Customer portal) et définissez les options de mise à jour de moyen de paiement, de consultation des factures et de résiliation que vous souhaitez proposer. Créez un webhook Stripe pointant vers `https://<votre-domaine>/api/stripe/webhook` et abonnez-le au minimum aux événements `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_succeeded` et `invoice.payment_failed`. La clé `SUPABASE_SERVICE_ROLE_KEY` est strictement serveur et ne doit jamais être préfixée par `NEXT_PUBLIC_` ni ajoutée à Git.

Le code de paiement est une intégration préparatoire : il ne peut pas être considéré comme validé avant configuration d'un compte Stripe, tests en mode test, vérification des événements webhook et test d'un renouvellement et d'une résiliation. La page abonnement ne bloque pas encore l'accès aux fonctions métier en cas d'essai expiré ; l'activation d'un verrou commercial doit être décidée et testée séparément afin d'éviter de bloquer des comptes existants.

### Variables Vercel à ajouter

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `STRIPE_SECRET_KEY` (secret)
- `STRIPE_WEBHOOK_SECRET` (secret)
- `STRIPE_PRICE_ID`
- `SUPABASE_SERVICE_ROLE_KEY` (secret, serveur uniquement)
- `APP_URL` (URL HTTPS de production)

Configurez les secrets dans les paramètres Vercel, jamais dans le dépôt GitHub. Les variables doivent être définies pour Production et Preview selon les environnements de test utilisés.

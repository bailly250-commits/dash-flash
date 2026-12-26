import {LegalCheckboxes} from "@/components/legal-checkboxes";
import { startCheckoutAction, openBillingPortalAction } from "@/app/actions/billing";
import { PageHeader, StatusBadge, Surface } from "@/components/ui";
import { hasCurrentSubscriptionAccess } from "@/lib/subscription-access";
import { formatDate } from "@/lib/format";
import { getBillingWorkspace } from "@/lib/supabase/workspace";
import { getCurrentCheckoutTrialDecision } from "@/lib/checkout-trial";

const labels: Record<string, string> = {
  trialing: "Essai gratuit",
  active: "Abonnement actif",
  past_due: "Paiement à régulariser",
  canceled: "Résilié",
  incomplete: "À configurer",
  unpaid: "Paiement impayé",
  paused: "En pause",
};

const tones: Record<string, "neutral" | "blue" | "orange" | "red" | "green"> = {
  trialing: "blue",
  active: "green",
  past_due: "orange",
  canceled: "red",
  incomplete: "neutral",
  unpaid: "red",
  paused: "neutral",
};

export default async function AbonnementPage({
  searchParams,
}: {
  searchParams: Promise<{ erreur?: string; paiement?: string }>;
}) {
  const params = await searchParams;
  const workspace = await getBillingWorkspace();

  if (workspace.status !== "ready") return null;

  const [{ data: subscription }, { data: settings }] = await Promise.all([
    workspace.supabase
      .from("billing_subscriptions")
      .select("status,trial_started_at,trial_ends_at,current_period_end,cancel_at_period_end,canceled_at,stripe_customer_id,stripe_subscription_id")
      .eq("company_id", workspace.companyId)
      .maybeSingle(),

    workspace.supabase
      .from("billing_settings")
      .select("trial_days")
      .eq("singleton", true)
      .maybeSingle(),
  ]);

  const errors: Record<string, string> = {
  conditions:"Acceptez les conditions et vérifiez que les informations juridiques sont validées.",
    acces: "Votre accès aux outils est suspendu. Activez ou régularisez votre abonnement pour continuer.",
    existant: "Un abonnement Stripe existe déjà. Gérez-le dans le portail client pour éviter une double souscription.",
    configuration: "Le paiement n’est pas encore configuré. Les variables Stripe et l’URL publique doivent être ajoutées à Vercel.",
    profil: "Les informations d’abonnement ne sont pas encore disponibles. Appliquez la migration SQL de facturation.",
    stripe: "Stripe n’a pas pu créer la session de paiement. Vérifiez la clé secrète et l’identifiant du tarif.",
    professionnel: "Confirmez que vous souscrivez pour votre activité professionnelle.",
    portail: "Le portail client Stripe n’est pas disponible pour cet espace.",
    "essai-fin": "Votre essai est bientôt terminé. Pour conserver tous vos jours gratuits sans paiement anticipé, vous pourrez souscrire dès la fin de votre essai.",
  };

  const status = subscription?.status || "incomplete";

  const canAccess = hasCurrentSubscriptionAccess(subscription);
  const trialExpired = status === "trialing" && !canAccess;
  const activeExpired = status === "active" && !canAccess;
  const canManageExisting = Boolean(
    subscription?.stripe_customer_id &&
    subscription?.stripe_subscription_id &&
    ["trialing", "active", "past_due", "unpaid", "paused", "incomplete"].includes(status)
  );
  const waitingForTrialEnd = subscription && !canManageExisting &&
    getCurrentCheckoutTrialDecision(subscription).kind === "wait";
  const scheduledCancellation = canAccess && Boolean(subscription?.cancel_at_period_end);
  const displayedStatus = trialExpired ? "Essai terminé"
    : activeExpired ? "Échéance à vérifier"
    : scheduledCancellation ? "Résiliation programmée"
    : (labels[status] ?? status);

  return (
    <div>
      <PageHeader
        title="Mon abonnement"
        description="Suivez votre période d’essai et gérez votre formule Dash Flash."
      />

      {params.erreur && errors[params.erreur] ? (
        <p role="alert" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          {errors[params.erreur]}
        </p>
      ) : null}

      {params.paiement === "retour" ? (
        <p role="status" className="mb-4 rounded-xl bg-blue-50 p-4 text-sm text-blue-900">
          Retour de Stripe reçu. La confirmation définitive dépend de la notification sécurisée Stripe (webhook).
        </p>
      ) : null}

      {params.paiement === "annule" ? (
        <p className="mb-4 rounded-xl bg-slate-100 p-4 text-sm text-slate-700">
          Le paiement a été annulé. Votre espace n’a pas été modifié.
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[1fr_0.8fr]">
        <Surface>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold">État de votre compte</h2>

            <StatusBadge tone={trialExpired || activeExpired || scheduledCancellation ? "orange" : (tones[status] ?? "neutral")}>
              {displayedStatus}
            </StatusBadge>
          </div>

          {subscription?.trial_ends_at ? (
            <p className="mt-4 text-sm text-slate-600">
              Fin de l’essai :{" "}
              <strong className="text-slate-900">
                {formatDate(subscription.trial_ends_at.slice(0, 10))}
              </strong>
            </p>
          ) : null}

          {status === "canceled" ? (
            <p className="mt-2 text-sm text-slate-600">
              Abonnement résilié{subscription?.canceled_at ? ` le ${formatDate(subscription.canceled_at.slice(0, 10))}` : ""}. Aucun prochain renouvellement.
            </p>
          ) : subscription?.current_period_end ? (
            <p className="mt-2 text-sm text-slate-600">
              {scheduledCancellation ? "Fin d’accès prévue : " : "Prochaine échéance / fin de période : "}
              <strong className="text-slate-900">
                {formatDate(subscription.current_period_end.slice(0, 10))}
              </strong>
            </p>
          ) : null}

          {status !== "canceled" && subscription?.cancel_at_period_end ? (
            <p className="mt-3 text-sm text-amber-800">
              La résiliation est programmée à la fin de la période en cours. Aucun renouvellement prévu après cette date.
            </p>
          ) : null}

          {trialExpired ? (
            <p className="mt-3 text-sm font-semibold text-amber-800">
              Votre essai est arrivé à échéance. Activez votre abonnement pour retrouver vos outils.
            </p>
          ) : null}

          {!canAccess && !trialExpired ? (
            <p className="mt-3 text-sm font-semibold text-amber-800">
              Vos outils sont suspendus. Vos données sont conservées. Gérez ou renouvelez votre abonnement pour reprendre votre activité.
            </p>
          ) : null}

          {!subscription ? (
            <p className="mt-3 text-sm text-amber-800">
              Aucun enregistrement d’abonnement trouvé. Vérifiez que la migration de facturation a été appliquée.
            </p>
          ) : null}
        </Surface>

        <Surface>
          <h2 className="text-lg font-bold">Formule DASH FLASH Pro</h2>

          <p className="mt-2 text-sm leading-6 text-slate-600">
            Réservée aux usages professionnels. 19,90 € par mois. Le montant, les éventuelles taxes et la date du premier paiement sont affichés sur la page de paiement sécurisée Stripe avant toute souscription.
          </p>

          {canManageExisting ? (
            <form action={openBillingPortalAction} className="mt-5">
              <button className="min-h-12 w-full rounded-xl bg-blue-800 px-4 font-semibold text-white">
                Gérer ou résilier mon abonnement
              </button>
            </form>
          ) : waitingForTrialEnd ? (
            <p className="mt-5 rounded-xl bg-blue-50 p-4 text-sm leading-6 text-blue-900">
              Votre essai est bientôt terminé. Profitez de vos derniers jours gratuits :
              la souscription sera disponible dès la fin de votre essai.
            </p>
          ) : (
            <form action={startCheckoutAction} className="mt-5 space-y-4">
              <label className="flex items-start gap-3 text-sm leading-6 text-slate-700">
                <input required type="checkbox" name="professional_use" value="yes" className="mt-1 h-5 w-5 shrink-0 accent-blue-800" />
                <span>Je souscris dans le cadre de mon activité professionnelle.</span>
              </label>
              <LegalCheckboxes checkout/>
              <button className="min-h-12 w-full rounded-xl bg-blue-800 px-4 font-semibold text-white">
                {subscription?.stripe_customer_id
                  ? "Activer / renouveler mon abonnement"
                  : "Choisir mon abonnement"}
              </button>
            </form>
          )}

          <p className="mt-4 text-xs leading-5 text-slate-500">
            Essai configuré actuellement : {settings?.trial_days ?? 14} jour(s).
            Si vous souscrivez, le renouvellement et la résiliation sont gérés dans le portail client Stripe.
          </p>
        </Surface>
      </div>

      <p className="mt-5 text-xs leading-5 text-slate-500">
        Important : cette interface ne confirme aucun paiement par elle-même.
        L’état est mis à jour uniquement après réception et validation de l’événement Stripe signé.
        Effectuez les tests en mode test avant toute activation commerciale.
      </p>
    </div>
  );
}

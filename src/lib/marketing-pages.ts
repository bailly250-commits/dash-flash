export const SITE_URL = "https://dashflash.fr";

export type MarketingPage = {
  path: string;
  navTitle: string;
  title: string;
  description: string;
  eyebrow: string;
  heading: string;
  intro: string;
  workflowTitle: string;
  workflow: { title: string; text: string }[];
  exampleTitle: string;
  example: string;
  tips: string[];
  questions: { question: string; answer: string }[];
};

export const electricianPage: MarketingPage = {
  path: "/logiciel-devis-facture-electricien",
  navTitle: "Électriciens",
  title: "Logiciel de devis et factures pour électriciens",
  description: "Préparez vos devis d’électricité, suivez vos factures et vos interventions sur téléphone avec DASH FLASH. 14 jours d’essai gratuit.",
  eyebrow: "Électriciens et installateurs",
  heading: "Vos devis d’électricité, du dépannage au chantier.",
  intro: "Entre les rendez-vous, les achats de matériel et les interventions, il est facile de reporter l’administratif au soir. DASH FLASH vous permet de regrouper vos clients, vos devis, vos factures et votre planning dans un seul espace accessible depuis votre téléphone.",
  workflowTitle: "Organisez une intervention électrique en quatre étapes",
  workflow: [
    { title: "Préparez le dossier client", text: "Enregistrez les coordonnées utiles et le lieu d’intervention. Réutilisez la fiche client lorsque vous préparez un devis ou planifiez un rendez-vous." },
    { title: "Détaillez le matériel et la main-d’œuvre", text: "Créez des lignes distinctes pour le matériel, la pose, le diagnostic ou un déplacement. Saisissez les quantités, les prix unitaires et le taux de TVA applicable à votre situation ; les totaux se calculent automatiquement." },
    { title: "Suivez le devis et le chantier", text: "Conservez le devis en brouillon pendant vos vérifications, puis suivez son statut et ses relances. Pour une installation sur plusieurs jours, utilisez Chantiers pour noter les tâches et l’avancement." },
    { title: "Gardez une trace du règlement", text: "Dans Argent, créez votre facture et renseignez son échéance. Enregistrez les paiements reçus pour suivre le restant à récupérer." },
  ],
  exampleTitle: "Exemple d’un devis d’intervention",
  example: "Pour un exemple fictif, quatre prises à 45 € HT l’unité représentent 180 € HT. Ajoutez une ligne de diagnostic et mise en service à 150 € HT : le total est de 330 € HT, avant application éventuelle de la TVA. Ces montants illustrent le calcul du logiciel ; ils ne constituent pas des tarifs conseillés.",
  tips: ["Séparez les fournitures et la main-d’œuvre lorsque cela facilite la lecture du devis.", "Relisez les quantités et la désignation avant de finaliser le document.", "Associez votre rendez-vous et votre chantier au bon client pour retrouver les informations au retour."],
  questions: [
    { question: "Puis-je préparer un devis depuis un téléphone Android ?", answer: "Oui. DASH FLASH est une application web : ouvrez-la dans votre navigateur avec une connexion Internet, sur téléphone ou ordinateur." },
    { question: "Le logiciel impose-t-il un prix pour les prestations électriques ?", answer: "Non. Vous renseignez vos propres désignations, quantités, prix unitaires et taux de TVA." },
    { question: "Puis-je retrouver les devis à relancer ?", answer: "Oui. Le Radar Devis permet de suivre le statut de vos devis et les relances prévues." },
  ],
};

export const plumberPage: MarketingPage = {
  path: "/logiciel-devis-facture-plombier",
  navTitle: "Plombiers et chauffagistes",
  title: "Logiciel de devis et factures pour plombiers",
  description: "Organisez vos dépannages, devis de plomberie, factures et rendez-vous avec DASH FLASH, sur téléphone et ordinateur. Essayez 14 jours gratuitement.",
  eyebrow: "Plombiers et chauffagistes",
  heading: "De la fuite au règlement : retrouvez chaque intervention.",
  intro: "Un dépannage urgent, un remplacement de robinetterie et un chantier de rénovation ne s’organisent pas de la même façon. DASH FLASH centralise les informations de chaque client, vos devis et factures, vos rendez-vous et les tâches de chantier.",
  workflowTitle: "Un suivi clair pour vos interventions de plomberie",
  workflow: [
    { title: "Planifiez vos déplacements", text: "Créez un rendez-vous avec le client, le jour, l’heure et l’adresse d’intervention. Retrouvez les prochaines interventions dans votre agenda." },
    { title: "Décrivez le travail et les pièces", text: "Pour un remplacement de robinet, distinguez les fournitures, la dépose, la pose et les essais selon votre offre. Ajoutez les quantités, prix et taux de TVA pertinents." },
    { title: "Gardez une trace des travaux prévus", text: "Pour une salle de bains ou un chantier sur plusieurs jours, créez un chantier associé au client et suivez les tâches : dépose, pose, vérification, fin de travaux." },
    { title: "Retrouvez les paiements à suivre", text: "Créez votre facture dans Argent, renseignez son échéance et notez les encaissements constatés. Vous pouvez retrouver les sommes à récupérer dans le tableau de bord." },
  ],
  exampleTitle: "Exemple d’organisation : remplacement d’un mitigeur",
  example: "Avant le déplacement, créez le rendez-vous et vérifiez les coordonnées du client. Au moment du devis, saisissez séparément le mitigeur, la dépose de l’ancien équipement et la pose du nouveau. Après les travaux, établissez la facture et enregistrez le règlement si le client a payé. Les références et les montants restent ceux de votre intervention réelle.",
  tips: ["Distinguez un simple dépannage d’une rénovation suivie comme un chantier.", "Utilisez des désignations compréhensibles par le client pour les pièces et prestations.", "Planifiez une relance plutôt que de perdre de vue un devis envoyé."],
  questions: [
    { question: "Puis-je gérer plusieurs dépannages dans la même journée ?", answer: "Oui, l’agenda permet de créer et retrouver plusieurs rendez-vous, chacun avec son client et son adresse." },
    { question: "Le logiciel remplace-t-il mon catalogue de fournitures ?", answer: "Il permet de saisir les lignes de prestations et de fournitures de vos devis avec vos prix. Il ne faut pas le considérer comme un catalogue fournisseur." },
    { question: "Est-ce adapté à une rénovation sur plusieurs jours ?", answer: "La rubrique Chantiers permet d’associer un projet à un client et de suivre ses dates, tâches et avancement." },
  ],
};

export const chantierPage: MarketingPage = {
  path: "/gestion-chantier-artisan",
  navTitle: "Gestion des chantiers",
  title: "Gestion de chantier et suivi d’activité pour artisans",
  description: "Retrouvez vos chantiers, tâches, rendez-vous, devis à relancer et factures à suivre avec DASH FLASH. Un espace de gestion pour artisans.",
  eyebrow: "Artisans du bâtiment et indépendants",
  heading: "Un chantier, des tâches, des échéances : gardez le fil.",
  intro: "Lorsque plusieurs interventions se chevauchent, la priorité n’est pas d’ajouter des tableaux : c’est de savoir ce qui reste à faire. DASH FLASH rassemble les chantiers, clients, rendez-vous, devis et factures dans le même espace de gestion.",
  workflowTitle: "De la préparation au suivi du chantier",
  workflow: [
    { title: "Créez votre chantier", text: "Associez le projet à un client, donnez-lui un nom et renseignez les dates utiles. Retrouvez-le parmi vos autres chantiers." },
    { title: "Identifiez les tâches à effectuer", text: "Notez les étapes de préparation, de réalisation et de contrôle. Mettez à jour le statut et l’avancement en fonction de ce que vous avez réellement terminé." },
    { title: "Organisez les rendez-vous", text: "Planifiez les visites techniques et interventions dans Agenda. Gardez les adresses et les dates accessibles pour organiser vos journées." },
    { title: "Suivez la gestion administrative", text: "Le Radar Devis, le suivi des factures et Flash Pilote vous aident à retrouver les relances prévues et les montants restant à récupérer." },
  ],
  exampleTitle: "Exemple : un chantier en trois visites",
  example: "Prenez un chantier fictif de rénovation : première visite pour relever les besoins, deuxième pour réaliser les travaux, troisième pour les finitions et vérifications. Créez les rendez-vous dans l’agenda et les tâches correspondantes dans Chantiers. Mettez à jour l’avancement après chaque visite ; gérez le devis et la facture dans leurs rubriques respectives.",
  tips: ["Mettez à jour les tâches au fil du chantier, pas uniquement à sa clôture.", "Renseignez les échéances de devis et factures de manière réaliste.", "Utilisez Flash Pilote en début de journée pour repérer les actions prioritaires."],
  questions: [
    { question: "Puis-je utiliser DASH FLASH sans logiciel complexe de planification ?", answer: "DASH FLASH propose un suivi simple des chantiers, tâches, rendez-vous et documents. Il ne prétend pas remplacer un outil spécialisé de planification complexe." },
    { question: "Puis-je retrouver les rendez-vous liés à un client ?", answer: "Vous pouvez associer les rendez-vous à vos clients et consulter votre planning dans Agenda." },
    { question: "Combien de temps puis-je essayer l’application ?", answer: "L’essai gratuit dure 14 jours, sans carte bancaire à l’inscription. La formule professionnelle est proposée à 19,90 € par mois ; le montant et les éventuelles taxes sont affichés avant souscription." },
  ],
};

export const marketingPages = [electricianPage, plumberPage, chantierPage];

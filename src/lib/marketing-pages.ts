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
  heading: "Logiciel de devis et factures pour électriciens",
  intro: "Entre les rendez-vous, les achats de matériel et les interventions, il est facile de reporter l’administratif au soir. DASH FLASH vous permet de regrouper vos clients, vos devis, vos factures et votre planning dans un seul espace accessible depuis votre téléphone.",
  workflowTitle: "Organisez une intervention électrique en quatre étapes",
  workflow: [
    { title: "Préparez le dossier client", text: "Enregistrez les coordonnées utiles et le lieu d’intervention. Réutilisez la fiche client lorsque vous préparez un devis ou planifiez un rendez-vous." },
    { title: "Détaillez le matériel et la main-d’œuvre", text: "Créez des lignes distinctes pour le matériel, la pose, le diagnostic ou un déplacement. Saisissez les quantités, les prix unitaires et le taux de TVA applicable à votre situation ; les totaux se calculent automatiquement." },
    { title: "Suivez le devis et le chantier", text: "Conservez le devis en brouillon pendant vos vérifications, puis suivez son statut et ses relances. Pour une installation sur plusieurs jours, utilisez Chantiers pour noter les tâches et l’avancement." },
    { title: "Gardez une trace du règlement", text: "Dans Argent, créez votre facture et renseignez son échéance. Enregistrez les paiements reçus pour suivre le restant à récupérer." },
  ],
  exampleTitle: "Exemple de devis d’électricité : ajout de prises",
  example: "Pour un exemple fictif, quatre prises à 45 € HT l’unité représentent 180 € HT. Ajoutez une ligne de diagnostic et mise en service à 150 € HT : le total est de 330 € HT, avant application éventuelle de la TVA. Pour préparer votre propre devis, précisez aussi le matériel fourni, les travaux inclus et, s’il y a lieu, les finitions exclues. Exportez le PDF après avoir contrôlé les lignes. Ces montants illustrent le calcul du logiciel ; ils ne constituent pas des tarifs conseillés.",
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
  heading: "Logiciel de devis et factures pour plombiers et chauffagistes",
  intro: "Un dépannage urgent, un remplacement de robinetterie et un chantier de rénovation ne s’organisent pas de la même façon. DASH FLASH centralise les informations de chaque client, vos devis et factures, vos rendez-vous et les tâches de chantier.",
  workflowTitle: "Un suivi clair pour vos interventions de plomberie",
  workflow: [
    { title: "Planifiez vos déplacements", text: "Créez un rendez-vous avec le client, le jour, l’heure et l’adresse d’intervention. Retrouvez les prochaines interventions dans votre agenda." },
    { title: "Décrivez le travail et les pièces", text: "Pour un remplacement de robinet, distinguez les fournitures, la dépose, la pose et les essais selon votre offre. Ajoutez les quantités, prix et taux de TVA pertinents." },
    { title: "Gardez une trace des travaux prévus", text: "Pour une salle de bains ou un chantier sur plusieurs jours, créez un chantier associé au client et suivez les tâches : dépose, pose, vérification, fin de travaux." },
    { title: "Retrouvez les paiements à suivre", text: "Créez votre facture dans Argent, renseignez son échéance et notez les encaissements constatés. Vous pouvez retrouver les sommes à récupérer dans le tableau de bord." },
  ],
  exampleTitle: "Exemple d’organisation : remplacement d’un mitigeur",
  example: "Avant le déplacement, créez le rendez-vous et vérifiez les coordonnées du client. Au moment du devis, saisissez séparément le mitigeur, la dépose de l’ancien équipement et la pose du nouveau. Après les travaux, établissez la facture et enregistrez le règlement si le client a payé. Pour une intervention plus complexe, indiquez ce qui est compris dans la réparation et ce qui nécessitera un devis complémentaire. Les références et les montants restent ceux de votre intervention réelle.",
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
  title: "Logiciel de gestion de chantier pour artisans",
  description: "Retrouvez vos chantiers, tâches, rendez-vous, devis à relancer et factures à suivre avec DASH FLASH. Un espace de gestion pour artisans.",
  eyebrow: "Artisans du bâtiment et indépendants",
  heading: "Application de gestion de chantier pour artisans du bâtiment",
  intro: "Lorsque plusieurs interventions se chevauchent, la priorité n’est pas d’ajouter des tableaux : c’est de savoir ce qui reste à faire. DASH FLASH rassemble les chantiers, clients, rendez-vous, devis et factures dans le même espace de gestion.",
  workflowTitle: "De la préparation au suivi du chantier",
  workflow: [
    { title: "Créez votre chantier", text: "Associez le projet à un client, donnez-lui un nom et renseignez les dates utiles. Retrouvez-le parmi vos autres chantiers." },
    { title: "Identifiez les tâches à effectuer", text: "Notez les étapes de préparation, de réalisation et de contrôle. Mettez à jour le statut et l’avancement en fonction de ce que vous avez réellement terminé." },
    { title: "Organisez les rendez-vous", text: "Planifiez les visites techniques et interventions dans Agenda. Gardez les adresses et les dates accessibles pour organiser vos journées." },
    { title: "Suivez la gestion administrative", text: "Le Radar Devis, le suivi des factures et Flash Pilote vous aident à retrouver les relances prévues et les montants restant à récupérer." },
  ],
  exampleTitle: "Exemple : un chantier en trois visites",
  example: "Prenez un chantier fictif de rénovation : première visite pour relever les besoins, deuxième pour réaliser les travaux, troisième pour les finitions et vérifications. Créez les rendez-vous dans l’agenda et les tâches correspondantes dans Chantiers. Mettez à jour l’avancement après chaque visite ; gérez le devis et la facture dans leurs rubriques respectives. Avant de clôturer, comparez les tâches terminées avec celles qui étaient prévues et vérifiez les rendez-vous restants. Vous pouvez ainsi distinguer la fin des travaux du suivi des paiements.",
  tips: ["Mettez à jour les tâches au fil du chantier, pas uniquement à sa clôture.", "Renseignez les échéances de devis et factures de manière réaliste.", "Utilisez Flash Pilote en début de journée pour repérer les actions prioritaires."],
  questions: [
    { question: "Puis-je utiliser DASH FLASH sans logiciel complexe de planification ?", answer: "DASH FLASH propose un suivi simple des chantiers, tâches, rendez-vous et documents. Il ne prétend pas remplacer un outil spécialisé de planification complexe." },
    { question: "Puis-je retrouver les rendez-vous liés à un client ?", answer: "Vous pouvez associer les rendez-vous à vos clients et consulter votre planning dans Agenda." },
    { question: "Combien de temps puis-je essayer l’application ?", answer: "L’essai gratuit dure 14 jours, sans carte bancaire à l’inscription. La formule professionnelle est proposée à 19,90 € par mois ; le montant et les éventuelles taxes sont affichés avant souscription." },
  ],
};

export const microEntrepreneurPage: MarketingPage = {
  "path": "/logiciel-devis-facture-auto-entrepreneur",
  "navTitle": "Auto-entrepreneurs",
  "title": "Logiciel de devis et factures pour auto-entrepreneurs",
  "description": "Créez vos devis et factures PDF, retrouvez vos clients et suivez les règlements depuis votre téléphone. DASH FLASH : 14 jours d’essai gratuit.",
  "eyebrow": "Micro-entreprises et indépendants en France",
  "heading": "Logiciel de devis et factures pour auto-entrepreneurs",
  "intro": "Quand on travaille à son compte, une heure passée à reconstituer ses documents est une heure de moins pour ses clients. DASH FLASH rassemble la préparation des devis, les factures, les échéances et les rendez-vous dans une application web. Utilisez-la depuis votre téléphone ou votre ordinateur, sans avoir à refaire un tableau pour chaque client.",
  "workflowTitle": "De votre première demande à votre prochain règlement",
  "workflow": [
    {
      "title": "Enregistrez le client",
      "text": "Préparez une fiche client avec ses coordonnées. Retrouvez-la lorsque vous créez une proposition ou planifiez une prestation."
    },
    {
      "title": "Chiffrez votre offre",
      "text": "Décrivez précisément chaque prestation, sa quantité et son prix. Contrôlez les totaux et renseignez le taux de TVA applicable à votre activité."
    },
    {
      "title": "Préparez le devis PDF",
      "text": "Vérifiez votre proposition, exportez le document et suivez son statut dans le Radar Devis. Organisez votre relance si le client n’a pas répondu."
    },
    {
      "title": "Suivez vos factures",
      "text": "Dans Argent, établissez la facture, indiquez son échéance et enregistrez les règlements reçus. Repérez les sommes restant à récupérer."
    }
  ],
  "exampleTitle": "Exemple : une intervention indépendante facturée au forfait",
  "example": "Une prestation fictive de configuration informatique à 180 € HT et une séance d’accompagnement à 70 € HT donnent un total de 250 € HT. Vous pouvez distinguer ces deux lignes pour expliquer votre offre au client. Pour suivre cette prestation, conservez la fiche client, exportez le devis PDF, puis retrouvez la date de règlement dans le suivi des factures. Ce montant est un exemple de calcul, pas un tarif conseillé.",
  "tips": [
    "Préparez une fiche client dès la première demande pour éviter de ressaisir ses coordonnées.",
    "Précisez le périmètre et les limites de chaque prestation avant d’envoyer un devis.",
    "Contrôlez chaque échéance et les paiements réellement reçus ; le suivi DASH FLASH ne remplace pas vos obligations déclaratives."
  ],
  "questions": [
    {
      "question": "DASH FLASH est-il réservé aux artisans du bâtiment ?",
      "answer": "Non. Les fonctionnalités de devis, factures, clients et agenda peuvent également être utilisées par des indépendants et prestataires de services professionnels en France, avec un SIRET actif."
    },
    {
      "question": "Puis-je essayer avant de payer ?",
      "answer": "Oui. L’essai dure 14 jours, sans carte bancaire à l’inscription. La formule professionnelle est proposée à 19,90 € par mois ; le montant et les éventuelles taxes sont affichés avant souscription."
    },
    {
      "question": "Est-ce un logiciel de comptabilité ou de déclaration fiscale ?",
      "answer": "Non. DASH FLASH organise votre activité et vos documents commerciaux. Il ne remplace ni votre comptabilité ni vos déclarations."
    }
  ]
};

export const servicePage: MarketingPage = {
  "path": "/logiciel-devis-facture-prestataire-service",
  "navTitle": "Prestataires de services",
  "title": "Logiciel de devis et factures pour prestataires de services",
  "description": "Suivez vos missions, devis PDF, rendez-vous et règlements avec DASH FLASH, sur téléphone et ordinateur. Pour les prestataires professionnels.",
  "eyebrow": "Prestataires de services, consultants et techniciens indépendants",
  "heading": "Logiciel de devis et factures pour prestataires de services",
  "intro": "Une mission peut commencer par un rendez-vous de cadrage, se poursuivre par plusieurs journées de travail puis se terminer par une facture. Pour les prestataires de services qui jonglent entre plusieurs clients, DASH FLASH réunit les coordonnées, le planning et les documents commerciaux dans le même espace. Vous restez libre de fixer vos prix au forfait, à l’heure ou à la journée.",
  "workflowTitle": "Organisez une mission de service en quatre étapes",
  "workflow": [
    {
      "title": "Identifiez la demande",
      "text": "Créez le client et notez les éléments utiles. Planifiez un rendez-vous de cadrage dans l’agenda."
    },
    {
      "title": "Chiffrez le périmètre de la mission",
      "text": "Distinguez le travail principal, les déplacements ou les options convenues. Saisissez les quantités et prix correspondant à l’offre réellement proposée."
    },
    {
      "title": "Pilotez les étapes",
      "text": "Suivez le statut du devis et, pour une mission en plusieurs étapes, utilisez les tâches de la rubrique Chantiers pour noter l’avancement."
    },
    {
      "title": "Clôturez la mission",
      "text": "Établissez votre facture avec les éléments facturés, indiquez l’échéance et enregistrez les règlements constatés."
    }
  ],
  "exampleTitle": "Exemple de devis pour une mission de conseil",
  "example": "Une mission fictive comprend une journée d’analyse à 450 € HT, une demi-journée de restitution à 225 € HT et un déplacement forfaitaire de 40 € HT. Le total est de 715 € HT. Précisez la durée de la mission, le résultat attendu et le nombre de journées prévues dans vos désignations. Le devis décrit ce que vous proposez ; le planning sert à organiser le travail. Ces montants illustrent la présentation d’un devis, sans constituer des recommandations tarifaires.",
  "tips": [
    "Indiquez les livrables attendus et les prestations exclues pour limiter les malentendus.",
    "Ne confondez pas échéance de paiement et date de fin de mission.",
    "Retrouvez les devis qui attendent une réponse plutôt que de perdre le contact avec vos prospects."
  ],
  "questions": [
    {
      "question": "Puis-je facturer une mission au forfait ou à l’heure ?",
      "answer": "Oui. Vous choisissez les désignations, quantités et prix unitaires de vos lignes de devis et de factures."
    },
    {
      "question": "Puis-je organiser des rendez-vous chez différents clients ?",
      "answer": "Oui. Vous pouvez enregistrer plusieurs rendez-vous, chacun avec son client, sa date et son adresse."
    },
    {
      "question": "Puis-je utiliser DASH FLASH sur plusieurs types de missions ?",
      "answer": "Oui. Les fonctions clients, devis, factures et planning s’adaptent à des prestations différentes. Il ne s’agit pas d’un logiciel spécialisé de gestion de projet complexe."
    }
  ]
};

export const cleaningPage: MarketingPage = {
  "path": "/logiciel-devis-facture-entreprise-nettoyage",
  "navTitle": "Entreprises de nettoyage",
  "title": "Logiciel de devis et factures pour entreprises de nettoyage",
  "description": "Préparez vos devis de nettoyage, suivez vos interventions, vos clients et vos factures dans DASH FLASH. Essai gratuit de 14 jours.",
  "eyebrow": "Professionnels du nettoyage et de l’entretien",
  "heading": "Logiciel de devis et factures pour entreprises de nettoyage",
  "intro": "Entre un nettoyage de fin de chantier, l’entretien de bureaux et une intervention ponctuelle dans un commerce, les prestations ne se chiffrent pas de la même façon. DASH FLASH vous aide à préparer des devis détaillés, à retrouver les lieux d’intervention, à planifier les passages et à suivre les factures correspondantes.",
  "workflowTitle": "Préparez et suivez vos prestations de nettoyage",
  "workflow": [
    {
      "title": "Recensez les besoins du client",
      "text": "Enregistrez le client et organisez une visite des lieux. Déterminez les surfaces, la fréquence et les prestations demandées avant de chiffrer."
    },
    {
      "title": "Détaillez le devis",
      "text": "Séparez par exemple nettoyage des sols, vitres, sanitaires et remise en état. Chiffrez selon vos propres unités, prix et quantités."
    },
    {
      "title": "Planifiez vos passages",
      "text": "Créez les rendez-vous dans l’agenda avec les adresses et heures convenues. Pour les interventions longues, utilisez le suivi des tâches."
    },
    {
      "title": "Suivez les factures et paiements",
      "text": "Établissez vos factures dans Argent selon les prestations réalisées, puis renseignez les échéances et les règlements reçus."
    }
  ],
  "exampleTitle": "Exemple de chiffrage d’une remise en état",
  "example": "Pour un exemple fictif, 4 heures de remise en état à 35 € HT donnent 140 € HT. Ajoutez un forfait de vitrerie à 80 € HT et de produits à 25 € HT : total 245 € HT. Pour un contrat d’entretien régulier, décrivez également la fréquence de passage et les zones concernées. Planifiez les interventions convenues dans l’agenda et vérifiez que les prestations facturées correspondent au travail réalisé. Les chiffres servent uniquement à illustrer les calculs.",
  "tips": [
    "Précisez les zones à entretenir, la fréquence des passages et les éventuelles fournitures incluses.",
    "Distinguez les travaux ponctuels de l’entretien régulier dans les désignations.",
    "Actualisez votre agenda si un passage est décalé."
  ],
  "questions": [
    {
      "question": "Puis-je préparer un devis de nettoyage de bureaux ?",
      "answer": "Oui. Les lignes du devis peuvent décrire les différentes zones, prestations, quantités et prix que vous définissez."
    },
    {
      "question": "Le logiciel génère-t-il automatiquement les factures récurrentes ?",
      "answer": "Cette page présente le suivi des devis, factures, rendez-vous et règlements ; elle ne promet pas d’automatisation de la facturation récurrente."
    },
    {
      "question": "Puis-je préparer mes documents depuis un smartphone ?",
      "answer": "Oui. DASH FLASH est accessible depuis un navigateur web sur téléphone et ordinateur, avec une connexion Internet."
    }
  ]
};

export const marketingPages = [electricianPage, plumberPage, chantierPage, microEntrepreneurPage, servicePage, cleaningPage];

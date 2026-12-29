# Mettre le site en ligne gratuitement

Compte 45 minutes à 1 heure, une seule fois (plus 20 minutes si tu installes le paiement automatique, et 15 minutes pour le forfait Lite). L'hébergement est gratuit : GitHub Pages pour le site, Firebase (Google) pour les comptes et la base de données, Stripe pour encaisser (pas de frais fixes : une commission sur chaque paiement).

À la fin, tu as :
- une adresse du type `https://ton-pseudo.github.io/prepa-performance/` à mettre dans ta bio Instagram ;
- un site qui marche sur téléphone et sur ordinateur, installable comme une application ;
- des clients qui choisissent leur programme, leur profil et leur durée, paient en ligne (ou s'abonnent au forfait Lite) ou utilisent ton code d'essai, et n'ont accès aux séances que pendant la période achetée ;
- ton espace coach, protégé par ton adresse e-mail.

Avant d'ouvrir les ventes, lis aussi [CONFORMITE.md](CONFORMITE.md) : ce qu'il te reste à faire côté légal (carte professionnelle, assurance, médiateur…).

---

## Étape 1 · Créer le projet Firebase (10 min)

1. Va sur **console.firebase.google.com** et connecte-toi avec un compte Google.
2. **Créer un projet** › nom : `prepa-performance` › désactive Google Analytics (inutile ici) › **Créer le projet**.
3. Reste sur l'offre **Spark (sans frais)**. N'ajoute pas de carte bancaire.

### Comptes (Authentication)
4. Menu **Créer › Authentication › Commencer**.
5. Onglet **Mode de connexion** :
   - **Adresse e-mail/Mot de passe** › active le premier interrupteur seulement › Enregistrer ;
   - **Google** › Activer › choisis ton e-mail d'assistance › Enregistrer (facultatif mais pratique pour tes clients).
6. Onglet **Paramètres › Domaines autorisés** › **Ajouter un domaine** › `ton-pseudo.github.io` (ton pseudo GitHub de l'étape 2, en minuscules).

### Base de données (Firestore)
7. Menu **Créer › Firestore Database › Créer une base de données**.
8. Emplacement : **europe-west9 (Paris)** (ou `eur3`). Ce choix est définitif : prends bien un emplacement en Europe.
9. Démarrer en **mode production** › Créer.
10. Onglet **Règles** : efface tout, colle le contenu du fichier `firestore.rules` de ce dossier, puis remplace `ton-email@exemple.fr` par **ton adresse de coach, en minuscules**. Laisse `RELAIS_UID` tel quel pour l'instant (étape 6). Clique sur **Publier**.

### Les clés du site
11. Roue dentée › **Paramètres du projet** › en bas, **Vos applications** › icône **`</>`** (Web).
12. Surnom : `site` › ne coche pas Firebase Hosting › **Enregistrer l'application**.
13. Garde la page ouverte : elle affiche un bloc `firebaseConfig` avec `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`. Tu en as besoin à l'étape 3.

> Ces clés ne sont pas secrètes : elles servent juste à trouver ton projet. La protection vient des règles de l'étape 10 : un client ne voit que ses données et ne peut pas s'ouvrir un accès sans paiement ni code valide.

---

## Étape 2 · Publier le site sur GitHub (10 min)

1. Crée un compte sur **github.com** (gratuit). Ton pseudo fera partie de l'adresse du site.
2. En haut à droite **+ › New repository** :
   - nom : `prepa-performance` ;
   - **Public** (obligatoire pour GitHub Pages gratuit) ;
   - ne coche rien d'autre › **Create repository**.
3. Sur la page du dépôt vide, clique sur **uploading an existing file**.
4. Décompresse le fichier zip reçu, ouvre le dossier `prepa-performance`, sélectionne **tout son contenu** (`docs`, `app`, `relais`, `outils`, `firestore.rules`, les fichiers `.md`…) et glisse-le dans la page. Attends la fin de l'envoi › **Commit changes**. (Le robot qui tient à jour les valeurs nutritionnelles s'ajoute à part, à l'étape 11.)
5. **Settings › Pages** :
   - Source : **Deploy from a branch** ;
   - Branch : **main**, dossier **/docs** › **Save**.
6. Après 1 à 2 minutes, l'adresse du site s'affiche en haut de cette page. En l'ouvrant, tu vois « Le site n'est pas encore relié à Firebase » : c'est normal.

---

## Étape 3 · Relier le site à Firebase (5 min)

1. Sur GitHub, ouvre `docs/config.js` › icône crayon (**Edit**).
2. Remplace chaque `A_REMPLIR` par la valeur correspondante de l'étape 1.13.
3. Dans `coachEmails`, remplace `ton-email@exemple.fr` par **la même adresse** que dans les règles.
4. **Commit changes**. Une minute plus tard, recharge le site : la page d'accueil apparaît.

Exemple :
```js
firebase: {
  apiKey: "AIzaSy...",
  authDomain: "prepa-performance.firebaseapp.com",
  projectId: "prepa-performance",
  storageBucket: "prepa-performance.firebasestorage.app",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abc123"
},
coachEmails: ["antoine@exemple.fr"],
```

> L'adresse de `coachEmails` est visible par qui lit le code du site. Tu peux utiliser une adresse dédiée à ton activité.

---

## Étape 4 · Créer ton compte coach et remplir tes réglages (10 min)

Fais-le tout de suite, avant de partager l'adresse.

1. Sur le site : **Créer mon compte** › ton adresse de coach + un mot de passe.
2. Tu reçois un e-mail de confirmation : ouvre le lien.
3. Reviens sur le site › **J'ai confirmé mon adresse**. Ton espace coach s'ouvre.
4. **Offres & réglages** :
   - tes coordonnées et tes prix : ton téléphone et ton e-mail restent privés (ils servent aux mentions légales) ; tes clients t'écrivent dans la messagerie de l'application, et le bouton **Me contacter** de la page d'accueil invite les visiteurs à créer leur compte gratuit pour t'écrire (ton Instagram, si tu le remplis, y est proposé aussi) ;
   - **Informations légales** : SIRET, adresse, carte professionnelle, assurance, médiateur. Tant qu'il en manque, un rappel s'affiche sur ton tableau de bord ;
   - **Enregistrer**. Tout apparaît sur la page d'accueil, dans les conditions de vente et dans les mentions légales.

---

## Étape 5 · Encaisser avec Stripe (15 min)

Sans Stripe, tes clients passent commande et tu confirmes toi-même chaque paiement (virement, espèces…). Avec Stripe, ils paient par carte sur une page sécurisée.

1. Crée un compte sur **stripe.com** et complète la vérification de ton activité (SIRET, IBAN).
2. **Paramètres › Informations publiques** : nom de l'activité, e-mail d'assistance, et les liens `https://ton-pseudo.github.io/prepa-performance/#cgv` (conditions) et `…/#confidentialite` (confidentialité).
3. **Paramètres › E-mails clients** : active les reçus de paiement réussi.
4. **Liens de paiement › Nouveau** : un lien par formule et par durée, au prix de ta grille (exemple : « Suivi — 1 mois », 89 €, paiement unique). Coche **Autoriser les codes promotionnels** dans chaque lien (pour le code pionniers, plus bas).
   - **Après le paiement** › **Ne pas afficher de page de confirmation, rediriger les clients vers votre site** :
     `https://ton-pseudo.github.io/prepa-performance/?paiement=ok&session_id={CHECKOUT_SESSION_ID}`
5. Copie chaque lien (`https://buy.stripe.com/…`) dans ton espace coach : **Offres & réglages › Prix et paiement › Paiement en ligne**, case de la formule et de la durée › **Enregistrer**.
   - Grille du 17 novembre 2026, complétée le 7 décembre 2026 par la Nutrition seule, 20 liens (1, 3, 6 et 12 mois, paiement unique) :

     | Formule | 1 mois | 3 mois | 6 mois | 12 mois |
     |---|---|---|---|---|
     | Nutrition seule (sans séance ni coach IA) | 5,90 € | 15 € | 27 € | 49 € |
     | Autonomie (programme + nutrition, sans coach IA) | 12,90 € | 33 € | 59 € | 109 € |
     | Autonomie + coach IA | 19 € | 49 € | 89 € | 159 € |
     | Suivi | 89 € | 239 € | 449 € | 849 € |
     | Sur mesure (places limitées) | 199 € | 539 € | 999 € | 1 899 € |

   - **Désactive les anciens liens** (Liens de paiement › … › Désactiver) : Coach IA à 29 €, Essentiel, Suivi à 119 € et ses durées, tous les liens « 2 mois », la formule Hybride et les liens Lite de **nouvelle souscription** (garde seulement ce qui sert aux abonnements Lite en cours). Un paiement à un ancien prix arrive quand même, mais en « montant à vérifier » : tu l'actives à la main.
   - **Code pionniers** (−20 % sur une première commande, 20 utilisations, jusqu'au 31 janvier 2027) : crée-le d'abord dans l'application (**Codes & essais › Lancement › Mettre le code pionniers en ligne**), puis dans Stripe : **Catalogue de produits › Coupons › Nouveau** (−20 %, durée « une fois ») › **Ajouter un code promotionnel** `PIONNIERS` (première commande seulement, 20 utilisations, date d'expiration 31 janvier 2027). Le client saisit le code dans l'application (prix réduit dans le récapitulatif) puis sur la page Stripe. Un paiement réduit arrive en « montant à vérifier » : compare-le au montant affiché dans « À traiter », puis **Paiement reçu · activer** (l'utilisation du code se compte à ce moment-là).
   - 6 et 12 mois : le client paie une fois ; ses programmes de 12 semaines s'enchaînent jusqu'à la date de fin. En cas de blessure ou de contre-indication médicale avec certificat, il peut demander la pause (tu repousses la date de fin dans sa fiche › Plan) ou le remboursement au prorata (article 7 ter des conditions de vente).
   - Sur mesure : nombre de places dans **Offres & réglages › Prix et paiement › Prix des formules** ; passe la formule en « Complète » quand toutes les places sont prises.

> Factures : l'application les établit et les envoie au client toute seule (onglet **Finances** de ton espace coach, une fois ton SIRET et ton adresse remplis). Dans Stripe, n'active pas l'option de facture après paiement : elle est payante (Stripe Invoicing) et ferait doublon.

Dès qu'un client paie, sa commande apparaît dans « À traiter » : vérifie le paiement dans Stripe et clique sur **Paiement reçu · activer**. Pour que ce soit automatique, passe à l'étape 6.

> Si tu changes un prix dans l'application, change aussi le lien Stripe correspondant.

### Forfait Lite (abonnés en cours seulement)

> Le Lite n'est plus vendu depuis le 17 novembre 2026 : la formule Autonomie le remplace. Ne crée plus de nouveaux liens Lite ; ce qui suit sert seulement si tu as encore des abonnés Lite (portail client, relances, résiliation).


1. **Catalogue de produits › Ajouter un produit** « Lite » avec **quatre prix** :
   - 9,90 € **récurrent, mensuel** ;
   - 89 € **récurrent, annuel** ;
   - 9,90 € **paiement unique** (un mois d'avance) ;
   - 89 € **paiement unique** (un an d'avance).
   Puis un second produit « Lite + Nutrition » avec les mêmes quatre prix à **14,90 €** et **129 €**.
2. **Liens de paiement › Nouveau** : un lien par prix (8 liens), avec la même redirection qu'au point 4 ci-dessus.
3. Colle les liens dans **Offres & réglages › Prix et paiement › Forfait Lite** : colonne « Lite » et colonne « Lite + Nutrition » (Mensuel · abonnement, Annuel · abonnement, Mensuel · paiement d'avance, Annuel · paiement d'avance). Tu y changes aussi les prix et tu peux masquer le forfait. Le Lite simple n'a plus la nutrition ; les clients Lite d'avant le 28 octobre 2026 la gardent.
4. **Paramètres › Billing › Portail client** : active le lien de connexion, autorise l'annulation **à la fin de la période de facturation** et la mise à jour du moyen de paiement. Copie le lien (`https://billing.stripe.com/p/login/…`) dans **Forfait Lite › Portail client** : le client y gère sa carte et télécharge ses factures.
5. **Paramètres › Billing › Abonnements et e-mails** : active les relances automatiques des paiements refusés et, à la fin des relances, l'annulation de l'abonnement.

Ce qui se passe ensuite :
- chaque prélèvement repousse la date de fin d'accès du client (tout seul avec le relais de l'étape 6 ; sinon, prolonge toi-même : fiche › Plan › « Prolonger d'un mois ») ;
- pour un abonnement **annuel**, une alerte « Reconduction annuelle » apparaît 90 jours avant l'échéance : clique sur **Préparer l'e-mail** (le message dédié avec la date limite dans un encadré est prêt), envoie-le, puis **E-mail envoyé**. C'est une obligation légale (voir [CONFORMITE.md](CONFORMITE.md)) ;
- un client résilie en 3 clics dans **Mes commandes**, ou sans se connecter par le lien **Résilier votre contrat** en bas de la page d'accueil. Si le relais n'a pas de clé Stripe, une alerte te demande d'annuler l'abonnement dans Stripe (Abonnements › ⋯ › Annuler › à la fin de la période) ; elle disparaît dès que Stripe confirme.

> Commission Stripe en France : 1,5 % + 0,25 € par paiement par carte européenne, plus 0,7 % sur les abonnements (Stripe Billing). Sur 9,90 €, compte environ 0,47 € par mois.

---

## Étape 6 · Activation automatique après paiement (facultatif, 20 min)

Un petit relais gratuit (Cloudflare Workers : 100 000 requêtes par jour sans frais) reçoit la confirmation de Stripe, vérifie la signature et le montant, puis enregistre le paiement : l'accès du client s'ouvre en quelques secondes.

1. **Compte du relais** : Firebase › Authentication › Utilisateurs › **Ajouter un utilisateur** : une adresse (par exemple `relais@ton-domaine.fr`, elle n'a pas besoin d'exister) et un long mot de passe. Copie l'**UID** affiché dans la liste.
2. **Règles** : Firestore › Règles › remplace `RELAIS_UID` par cet UID › **Publier**.
   **À chaque fois que tu recolles les règles en entier, cet UID est effacé** : remets-le avant de publier, sinon les paiements Stripe n'ouvrent plus l'accès tout seuls.
3. **Cloudflare** : crée un compte gratuit sur **dash.cloudflare.com** › **Workers & Pages › Créer › Worker** › nom `relais-paiement` › **Déployer**, puis **Modifier le code** › remplace tout par le contenu du fichier `relais/worker.js` › **Déployer**. Note l'adresse du relais (`https://relais-paiement.….workers.dev`).
4. **Stripe** › Développeurs › **Webhooks** › **Ajouter une destination** : l'adresse du relais, événements `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `invoice.paid`, `customer.subscription.updated` et `customer.subscription.deleted` (les trois derniers servent au forfait Lite). Copie le **secret de signature** (`whsec_…`).
5. **Cloudflare** › ton relais › **Settings › Variables and Secrets** › ajoute, en type **Secret** :
   `STRIPE_WEBHOOK_SECRET` (le `whsec_…`), `FIREBASE_API_KEY` et `FIREBASE_PROJECT_ID` (ceux de `config.js`), `RELAIS_EMAIL` et `RELAIS_PASSWORD` (le compte du point 1) › **Déployer**.
6. Espace coach › **Offres & réglages › Prix et paiement › Paiement en ligne** › **Automatique (relais installé)**, et colle l'adresse du relais dans **Adresse du relais** › Enregistrer.
7. **Résiliation automatique (facultatif, recommandé pour le forfait Lite)** : Stripe › Développeurs › Clés API › **Créer une clé restreinte** › autorisation **Subscriptions : Écriture** uniquement. Dans Cloudflare, ajoute le secret `STRIPE_SECRET_KEY` (cette clé `rk_…`) et la variable `SITE_ORIGIN` (`https://ton-pseudo.github.io`) › Déployer. Quand un client résilie dans l'application, ses prélèvements s'arrêtent aussitôt.
8. **Teste en mode test Stripe** avant d'ouvrir : crée un lien de test, colle-le dans la grille, paie avec la carte `4242 4242 4242 4242` (date future, n'importe quel code) et vérifie que l'accès s'ouvre. Pour un abonnement de test, Stripe › Abonnements › l'abonnement › **Simulation** permet d'avancer le temps et de vérifier le renouvellement. Remets ensuite tes vrais liens.

Si un montant ne correspond pas à ta grille (code promo Stripe, prix modifié d'un seul côté), le paiement n'ouvre pas l'accès : il apparaît dans « À traiter » pour que tu le confirmes.

---

## Étape 7 · Codes d'essai et accès offerts

Espace coach › **Codes & essais** › carte **Lancement** : un clic met en ligne l'**essai gratuit de 7 jours** (Autonomie + coach IA, code `ESSAI7`, une fois par personne, sans paiement : un bouton « Essayer 7 jours gratuitement » apparaît sur la page d'accueil tant que le code est actif) ; un autre crée le **code pionniers** `PIONNIERS` (voir l'étape 5).

Pour un code sur mesure : choisis le type (essai, offert, ou réduction en pourcentage sur une première commande payante), la formule, la durée (1 semaine à 3 mois), le programme (imposé ou au choix du client), le nombre d'utilisations (1 pour une personne, 30 pour un groupe ou un club) et une date limite. Partage le **lien** (le code est appliqué tout seul après l'inscription) ou le **code**. Un code ne sert qu'une fois par personne et ne se transforme jamais en paiement.

### Offre club (vendue au club, sur devis)

Les prix (saison, cycle, accès joueurs) se règlent dans **Offres & réglages › Clubs › Offre club** ; les demandes de devis arrivent sur ton **tableau de bord**.

1. Espace coach › **Équipe** › **Importer un classeur** : choisis ton classeur de saison (`.xlsx`, une feuille par séance, nommée comme « Jeudi 03 Juillet 2025 »). Il est lu dans ton navigateur ; seules les séances sont gardées, dans ta base, lues par toi seul. Il s'affiche découpé en cycles de 6 semaines : c'est ce que les clubs achètent.
2. **Coche les prénoms de tes joueurs** parmi les mots proposés (ajoute ceux qui manquent dans « Autres prénoms ») : ils restent dans ton modèle mais n'apparaîtront chez aucun autre club. Les adversaires, dans le titre des séances, sont retirés d'office.
3. Devis accepté : **Nouveau club**. Tu choisis ce qu'il achète (la saison complète, éventuellement à partir d'un cycle s'il démarre en cours de saison, ou un seul cycle), le nombre d'accès joueurs, ses jours d'entraînement, son heure, son jour de match et sa date de début. L'aperçu dit combien de séances il recevra. Les semaines achetées sont posées l'une après l'autre à partir de sa date de début, et chaque jour d'entraînement reçoit ta séance qui était à la même distance du match.
4. Les codes sont créés : **entraîneur** (3 places) et **joueurs** (autant de places que d'accès achetés). Envoie-les au club avec le lien (« Copier le lien »). Chaque code ouvre l'Autonomie (sans coach IA) pour la durée achetée et rattache au club : le joueur voit sa séance d'équipe du jour et toute la saison de son club, l'entraîneur toute la saison avec le minuteur.
5. Le club te paie par virement, pas par les liens Stripe des clients : facture-le comme tes autres prestations et note l'encaissement dans ton classeur de pilotage (mentions et facture électronique : CONFORMITE.md, point 15).

Sans les règles Firestore du 17 novembre 2026 (étape 1), l'onglet Équipe ne peut rien enregistrer : recolle `firestore.rules` si ce n'est pas fait.

---

## Étape 7 bis · App Check : empêcher les envois en masse (facultatif, gratuit, 10 min)

Deux envois de ton site se font **sans connexion** : la résiliation en 3 clics (la loi l'impose) et la
demande de devis d'un club. Personne ne peut rien **lire** — les règles l'interdisent — mais n'importe
qui pourrait en **créer des milliers** avec un script : ta boîte se remplit et ton quota gratuit se
consomme. App Check vérifie que la demande vient bien de ton site.

1. Console Firebase › **App Check** › onglet **Applications** › ton application Web › **Enregistrer**.
2. Choisis **reCAPTCHA Enterprise** (recommandé) et suis l'assistant : il crée la clé pour toi.
3. Copie la **clé de site** (elle commence par `6L…`).
4. Dans `docs/config.js`, colle-la : `appCheck: "6L…"`. Si tu as choisi reCAPTCHA **v3** au lieu
   d'Enterprise, mets aussi `appCheckType: "v3"`. Enregistre, publie : c'est tout côté site.

Tant que `appCheck` reste vide, **rien ne change** : le site fonctionne exactement comme avant.

### ⚠️ Ne passe PAS tout de suite en « application forcée »

Dans la console, App Check a deux modes. Laisse-le en **surveillance** (le mode par défaut) : Firebase
te montre alors, dans ses statistiques, quelle part des demandes porte un jeton valide.

**Le mode « forcé » couperait ton relais de paiement.** Le relais lit tes prix dans la base sans jeton
App Check (c'est un serveur, pas un navigateur) : en mode forcé, Firebase refuserait ses demandes et
**les paiements ne seraient plus confirmés automatiquement**. Pour passer en forcé un jour, il faudra
d'abord donner au relais un compte de service Firebase — c'est noté comme chantier dans
`agence/securite/` de ton QG privé.

En surveillance, tu as déjà le bénéfice principal : tu vois le trafic anormal, et tu peux décider
ensuite en connaissance de cause.

## Étape 8 · L'installer comme une application

- **iPhone** : ouvre le site dans Safari › bouton **Partager** › **Sur l'écran d'accueil**.
- **Android** : Chrome affiche **Installer l'application** (ou menu ⋮ › Installer).
- **Ordinateur** : Chrome ou Edge › icône d'installation dans la barre d'adresse.

L'application s'ouvre en plein écran, avec ton logo. Ouverte avec du réseau, elle reste utilisable si le réseau coupe en cours de séance (salle en sous-sol) : ce qui est noté part au retour du réseau. Sur Android et sur ordinateur (hors Safari), les séances déjà vues s'ouvrent même sans réseau. Sur iPhone et avec Safari, ce cache est désactivé, car la base locale de Safari se coupe après une mise en veille et bloquait alors les enregistrements.

**Santé au quotidien** : sans relais, le client note ses pas et ses calories actives à la main (20 secondes) ou, sur iPhone, un Raccourci ouvre ton site avec ses valeurs du jour (il doit s'être connecté une fois au site dans Safari). Avec le relais, l'envoi devient automatique depuis l'iPhone et Android, montres comprises : voir l'étape 10. Garmin, Polar, Suunto, Strava : import d'un fichier GPX/TCX pour les séances.

Teste enfin le parcours complet avec une autre adresse e-mail : inscription, profil, code d'essai, séance, bilan. Supprime ensuite ce client de test (fiche › Notes › Supprimer).

---

## Étape 9 · Coach IA et photo des repas sur le site (facultatif, gratuit, 10 min)

Sur le site, le coach IA (questions des clients, photo et description des repas, lecture d'étiquette, analyse des vidéos et des bilans, recettes sur mesure) passe par ton relais Cloudflare et son IA gratuite, **Workers AI** : un modèle ouvert (Gemma 4 de Google, licence Apache 2.0) exécuté par Cloudflare. Le relais vérifie à chaque demande que la personne est connectée, qu'elle a une formule en cours (Coach IA, Essentiel ou Suivi, pas Lite) ou que c'est toi, et qu'elle n'a pas dépassé la limite du jour de sa formule.

**Coût : 0 €.** L'offre gratuite de Cloudflare (Workers Free) donne 10 000 « neurones » par jour, soit environ 70 à 180 messages au coach IA ou plusieurs centaines de photos de repas par jour, partagés entre tous tes clients. Au-delà, le coach IA répond « limite gratuite atteinte pour aujourd'hui » jusqu'au lendemain : **rien ne peut être facturé** tant que tu n'ajoutes pas de moyen de paiement chez Cloudflare (n'en ajoute pas). Cloudflare n'utilise pas ces données pour entraîner des modèles et ne les garde pas après la réponse.

1. **Relais** : si tu ne l'as pas encore, crée-le comme à l'étape 6 point 3 (dash.cloudflare.com › Workers & Pages › Créer › Worker › colle le contenu de `relais/worker.js` › Déployer). Si tu l'as déjà, remplace son code par le nouveau `relais/worker.js` › **Déployer**.
2. **IA gratuite** : ton relais › Settings › **Bindings › Add › Workers AI**, nom de variable **`AI`** › Déployer.
3. **Secrets du relais** (si ce n'est pas déjà fait) : Settings › Variables and Secrets › `FIREBASE_API_KEY` et `FIREBASE_PROJECT_ID` (ceux de `config.js`), et la variable `SITE_ORIGIN` (`https://ton-pseudo.github.io`) › Déployer. Pour le coach IA seul, les secrets Stripe ne sont pas nécessaires.
4. **Stockage du relais (recommandé ; obligatoire pour l'envoi automatique des montres, étape 10)** : Cloudflare › **Storage & Databases › KV › Create** (nom `quota`), puis ton relais › Settings › **Bindings › Add › KV namespace**, nom de variable **`QUOTA`**, espace `quota` › Déployer. Chaque client a alors au plus le nombre de questions et de photos par jour de sa formule : par défaut 10 questions et 3 photos (Coach IA, Essentiel), 20 et 5 (Suivi). Tu les changes dans **Offres & réglages › Suivi et IA › Coach IA › Limites par jour et par client** ; l'analyse automatique du bilan de la semaine ne compte pas. Les variables `IA_PAR_JOUR` et `IA_PHOTOS_PAR_JOUR` du relais fixent seulement un plafond général (1 000 par défaut).
5. Espace coach › **Offres & réglages** › colle l'adresse du relais dans **Adresse du relais** › Enregistrer, puis carte **Coach IA › Revérifier** : « Actif sur le site ».

Le coach IA reste désactivable à tout moment (Offres & réglages › Suivi et IA › Coach IA › Désactivé) : le relais refuse alors toute demande. Sans relais, le site fonctionne comme avant, sans coach IA.

Les valeurs nutritionnelles des aliments (saisie, photo des repas, recettes, réponses du coach IA) viennent de la **table Ciqual de l'ANSES** : le coach IA estime les quantités, l'application lit les calories et les macros dans la table officielle.

---

## Étape 10 · Montres et téléphones : pas et calories envoyés tout seuls (facultatif, gratuit)

Le téléphone du client envoie lui-même ses **pas, calories actives, FC au repos, VFC et poids** : depuis l'app **Santé** de l'iPhone (Apple Watch, Garmin, Polar, Suunto, Coros, Withings, Oura… y écrivent) ou depuis **Health Connect** sur Android (Samsung Health, Google Fit, Fitbit, Garmin, Polar…). Les valeurs passent par ton relais et arrivent dans son dossier : sa **dépense énergétique journalière** se calcule avec, et sa cible calorique augmente les jours où il bouge nettement plus que prévu. Tu les vois dans sa fiche (onglets Santé et Nutrition).

Un site internet ne peut pas lire directement l'app Santé ni Health Connect : c'est le téléphone qui envoie, vers un **lien personnel secret** que chaque client crée dans l'application (Ma santé du jour › Connecter ma montre ou mon téléphone). Le lien sert seulement à déposer des valeurs ; le client l'arrête quand il veut, et ses valeurs en attente sont effacées.

1. **Relais à jour avec son stockage** : nouveau `relais/worker.js` collé dans Cloudflare › Déployer, et liaison KV **`QUOTA`** (étape 9.4). Vérifie dans **Offres & réglages › Suivi et IA › Montres et téléphones** : « Envoi automatique prêt ».
2. **Raccourci iPhone tout prêt (recommandé, 15 min, une seule fois)** : tes clients l'installeront en un geste au lieu de le construire. Sur ton iPhone, app **Raccourcis** › **+** :
   - nomme-le exactement **« Santé Antoine »** (le bouton « Envoyer depuis mon iPhone » de l'application le lance par ce nom) ;
   - ajoute **Rechercher des échantillons de santé** (tape « échantillons » dans la recherche d'actions) : type **Pas**, date de début **aujourd'hui**, grouper **par jour** ; puis la même action pour **Énergie active** ;
   - facultatif, même action pour **Fréquence cardiaque au repos**, **Variabilité de la fréquence cardiaque** et **Poids** : triée par date, la plus récente d'abord, limite 1 ;
   - ajoute **Obtenir le contenu de l'URL** : URL `https://a-remplacer` (provisoire), méthode **POST**, corps de la requête **JSON**, avec les champs `pas`, `kcal` (et `fcr`, `vfc`, `poids`) remplis par les résultats des actions précédentes ;
   - réglages du raccourci (ⓘ) › **Questions à l'importation** (ou « Configuration ») › ajoute une question sur l'**URL** de l'action Obtenir le contenu de l'URL, par exemple « Colle ton lien personnel (application › Ma santé du jour) » ;
   - teste-le avec le lien d'un compte client de test, puis **Partager › Copier le lien iCloud** et colle ce lien dans **Offres & réglages › Suivi et IA › Montres et téléphones › Raccourci iPhone tout prêt** › Enregistrer.
3. **Ce que fait le client sur iPhone** (l'application le lui explique) : il installe le raccourci, colle son lien, puis crée une automatisation **App › Horloge (ou une app qu'il ouvre chaque soir) › Est ouverte › Exécuter immédiatement**. L'iPhone bloque l'accès à Santé quand il est verrouillé : une automatisation à heure fixe échouerait souvent, d'où le déclenchement à l'ouverture d'une app, et le bouton **Envoyer depuis mon iPhone** de l'application (écran Santé et carte « Ma dépense du jour »).
4. **Ce que fait le client sur Android** : il installe **Health Connect Webhook** (Google Play, achat unique d'environ 15 € ; ou version bêta gratuite depuis github.com/mcnaveen/health-connect-webhook avec Obtainium), autorise les données, colle son lien comme webhook et programme l'envoi à 8 h et 21 h. Sans cette application, il note ses pas à la main.

**Coût : 0 €.** Le stockage gratuit de Cloudflare accepte 1 000 écritures par jour pour tout ton compte (coach IA compris) : chaque envoi d'un téléphone en compte une, au plus une tous les quarts d'heure par client iPhone et 36 par client et par jour. Les valeurs attendent au plus 14 jours au relais, le temps que l'application du client les récupère, et sont effacées quand il arrête l'envoi ou quand tu supprimes sa fiche.

---

## Étape 11 · Valeurs nutritionnelles de l'ANSES toujours à jour (3 min)

Le fichier `docs/ciqual.json` contient la **table Ciqual 2025 de l'ANSES** (3 484 aliments : énergie, protéines, glucides, lipides, sucres, fibres, sel ; données ouvertes de l'ANSES, réutilisables en citant la source, ce que fait l'application). Un robot gratuit de GitHub vérifie chaque mois si l'ANSES a publié une nouvelle version et, si oui, remplace ce fichier : le site l'utilise aussitôt.

1. Sur ton dépôt GitHub : **Add file › Create new file**.
2. Nom du fichier : tape exactement `.github/workflows/ciqual.yml` (les `/` créent les dossiers).
3. Colle tout le contenu du fichier `outils/robot-ciqual.yml` du zip › **Commit changes**.
4. Onglet **Actions** : si GitHub le demande, clique sur **I understand my workflows, go ahead and enable them**. Ouvre **Table Ciqual (ANSES)** › **Run workflow** pour l'essayer : il affiche « Déjà à jour ».

C'est gratuit (GitHub Actions est inclus pour les dépôts publics) et ne demande aucune clé. Si un jour l'ANSES publie sa table ailleurs, **Run workflow** accepte l'adresse d'un fichier CSV Ciqual.

---

## Étape 12 · Mises à jour automatiques chaque semaine (5 min)

Chaque **mardi vers 12 h 45**, juste après le renouvellement de ton quota Claude de la semaine, une session de Claude se lance toute seule : elle relit le site, tes idées et le journal des mises à jour, corrige ce qui ne va pas, ajoute du contenu utile (programmes, séances, recettes, nutrition, toujours avec ses études), vérifie que les règles françaises et européennes n'ont pas changé, lance toute la batterie de tests, puis te **propose** la mise à jour. Rien ne change sans ton accord, et **l'adresse du site reste la même**.

1. **Relie GitHub à Claude** : claude.ai › Paramètres › Connecteurs › **GitHub** › autorise l'accès au dépôt `prepa-performance` (et à `prepa-idees`, point 2).
2. **Ton carnet privé** (le dépôt du site est public : n'y écris pas tes méthodes) : GitHub › **+ › New repository** › nom `prepa-idees` › **Private** › coche **Add a README file** › Create. Puis **Add file › Create new file** › nom `IDEES.md` › colle le modèle `outils/IDEES_modele.md` › Commit. Pour une idée rapide depuis ton téléphone : application GitHub › `prepa-idees` › **Issues › New issue** (une idée, une méthode, un retour d'un client sans son nom).
3. **Valider une mise à jour** : tu reçois une notification de Claude et de GitHub. Ouvre la pull request, lis le résumé (ce qui change pour tes clients, les sources), puis appuie sur **Merge pull request** › **Confirm merge** (ça marche dans l'application GitHub du téléphone). Le site se met à jour en 1 à 2 minutes. Si tu n'en veux pas : **Close pull request**. Si le résumé demande une action en gras (règles Firestore ou relais à recoller), fais-la juste après.
4. **Mettre en pause** : dans tes tâches programmées de Claude, désactive « Mise à jour hebdo du site ». Les règles que suit chaque passage sont dans `CLAUDE.md` (aucun secret, rien de payant, rien de cassé, jamais de changement d'un programme qu'un client suit en ce moment) ; l'historique est dans `JOURNAL.md`.

---

## Ce que tu peux faire ensuite

- **Changer les prix, les liens, les codes, tes programmes et exercices** : directement dans ton espace coach, sans toucher au code.
- **Faire évoluer le site avec Claude** : relie GitHub à Claude (claude.ai › Paramètres › Connecteurs › GitHub) et demande la modification. Claude met à jour le dossier `app/`, reconstruit `docs/` et l'envoie sur GitHub. Sans connexion, Claude te renvoie un zip à déposer de la même façon qu'à l'étape 2.
- **Nom de domaine perso** (ex. `antoineprepa.fr`, ~10 € par an) : Settings › Pages › Custom domain, puis ajoute ce domaine dans Firebase (étape 1.6) et dans la redirection Stripe (étape 5.4).

## Limites de l'offre gratuite

- Firebase Spark : 50 000 lectures et 20 000 écritures par jour. Un client qui ouvre l'application lit son dossier complet, soit environ 100 à 150 lectures : de quoi suivre environ 100 clients actifs. Au-delà, il faudra passer à l'offre Blaze (paiement à l'usage) ; tu le verras venir dans Firebase › Firestore › Utilisation.
- Stripe : pas de frais fixes, une commission sur chaque paiement, plus 0,7 % sur les abonnements Lite (voir stripe.com/fr/pricing).
- Stockage du relais (Cloudflare KV, gratuit) : 1 000 écritures par jour pour tout le compte, partagées entre le quota du coach IA et l'envoi automatique des montres (étape 10) : assez pour plusieurs dizaines de clients. Au-delà, les envois du jour sont refusés et repartent le lendemain (Android renvoie tout seul ; sur iPhone, l'envoi suivant porte les totaux du jour).
- Coach IA sur le site : seulement avec le relais et son IA gratuite (étape 9), dans la limite de l'allocation gratuite du jour (10 000 « neurones », environ 70 à 180 questions par jour pour tous tes clients) et de la limite par jour de chaque formule.
- **Un coach IA « illimité »** : ton abonnement Claude ne sert pas au site (il sert à tes conversations avec Claude et à la version Claude de l'application, où chaque client utilise son propre compte Claude) ; le prendre plus cher n'ajouterait rien pour tes clients. Pour aller au-delà de l'allocation gratuite, il faudrait passer ton compte Cloudflare à **Workers Paid** : 5 $ par mois minimum, puis 0,011 $ pour 1 000 neurones au-delà des 10 000 gratuits par jour (environ 1 $ pour 1 000 questions, les photos coûtent plus). Cloudflare ne propose **pas de plafond de dépense** : ce sont les limites par formule (étape 9) qui bornent la facture. À ne faire que si les clients Coach IA te le rapportent largement. Sans relais, la nutrition fonctionne avec le scan de code-barres (base Open Food Facts), une liste d'aliments courants, la saisie manuelle et le livre de recettes, et la correction vidéo sans l'analyse par l'IA. La version Claude de l'application garde son propre coach IA ; les deux versions ont des bases de données séparées.
- Messagerie : tes clients voient tes réponses en ouvrant l'application ; il n'y a pas de notification sur leur téléphone (le nombre de messages non lus s'affiche sur l'icône de l'application installée quand elle est ouverte).
- Le contenu des programmes est dans le code de la page : un client ne voit ses séances qu'après paiement ou code, mais une personne qui s'y connaît peut lire ce contenu en fouillant le code.

## Mettre le site à jour (nouvelle version)

Une fois l'étape 12 faite, les nouvelles versions arrivent en pull request : tu n'as plus de zip à déposer. Sinon, quand une nouvelle version du zip t'est envoyée :

1. Décompresse le zip sur ton ordinateur.
2. Sur ton dépôt GitHub, ouvre le dossier **`docs`**, puis **Add file › Upload files**.
3. Glisse les fichiers du dossier `docs` du zip **sauf `config.js`** (le tien contient tes clés : ne le remplace jamais). En général, seuls `index.html`, `sw.js` et les traductions `i18n_en.json` et `i18n_es.json` changent. `ciqual.json` (valeurs de l'ANSES) s'ajoute la première fois ; ensuite, le robot de l'étape 11 le tient à jour : ne le remplace que si on te le dit. Clique sur **Commit changes**.
4. Facultatif : fais de même pour le dossier `app` (le code source, utile pour les modifications futures, pas pour le fonctionnement du site).
5. Attends 1 à 2 minutes, ouvre ton site et recharge-le deux fois.
6. Si on t'indique que les règles Firestore ont changé : recopie `firestore.rules` dans Firebase › Firestore › Règles (avec ton adresse de coach) › **Publier**.
7. Si le relais a changé : Cloudflare › ton relais › **Modifier le code** › remplace tout par le nouveau `relais/worker.js` › **Déployer** (tes secrets et liaisons restent en place).

## En cas de souci

| Ce que tu vois | Solution |
|---|---|
| « Le site n'est pas encore relié à Firebase » | Vérifie `docs/config.js` (étape 3), puis recharge la page. |
| « Ce site n'est pas encore autorisé dans Firebase » | Ajoute ton domaine `ton-pseudo.github.io` (étape 1.6). |
| Espace coach qui ne s'ouvre pas | L'adresse doit être identique, en minuscules, dans `config.js` **et** dans les règles Firestore, et confirmée par e-mail. |
| « Lecture de ton espace impossible » | Les règles Firestore ne sont pas publiées (étape 1.10). |
| Encadré rouge « Ta base refuse ton accès coach » (réglages, codes et plans refusés) | Les règles Firestore ne contiennent pas ton adresse de coach ou n'ont pas été publiées : clique sur **Copier les règles prêtes**, puis **Ouvrir les règles dans Firebase**, sélectionne tout le texte, colle, **remets l'UID de ton relais à la place de `RELAIS_UID`** si tu as fait l'étape 6 (Authentication › Utilisateurs, ligne du compte du relais), **Publier**, et reviens cliquer sur **Revérifier**. |
| « Enregistrement impossible » ou « Création impossible » | Le message dit maintenant pourquoi. Pour vérifier en un clic : Offres & réglages › Compte › **Connexion à la base › Tester**. |
| « La connexion à la base s'est interrompue » | Arrive surtout avec Safari après une mise en veille, ou avec plusieurs onglets du site ouverts : ferme les autres onglets du site et recharge la page. Rien n'est perdu. |
| Le client a payé mais rien ne s'ouvre | Mode manuel : confirme dans « À traiter ». Mode automatique : Stripe › Webhooks › événements en échec ; vérifie les 5 secrets et `RELAIS_UID` dans les règles. |
| « Activation refusée : ce code n'est plus valable » | Code expiré, désactivé ou déjà utilisé : crée un nouveau code. |
| Le site affiche une ancienne version | Recharge la page une seconde fois : la nouvelle version s'installe en arrière-plan. |
| Un client se rétracte | Alerte dans « À traiter » avec le montant au prorata : rembourse dans Stripe (Paiements › ⋯ › Rembourser, montant partiel), puis **Remboursement effectué · clôturer l'accès**. |
| Un client Lite résilie | Alerte « Résiliation : arrêter l'abonnement dans Stripe » : Stripe › Abonnements › le client › Annuler (à la fin de la période, sauf mention « immédiat ») ; l'alerte disparaît quand Stripe confirme, sinon clique sur **Abonnement arrêté dans Stripe**. S'il y a un remboursement indiqué, fais-le puis **Remboursement effectué**. |
| « Résiliation reçue depuis le site » | Demande envoyée sans connexion : ouvre la fiche, annule l'abonnement dans Stripe, confirme par e-mail la date de fin au client, puis **Traitée**. |
| Le prélèvement Lite est passé mais l'accès n'avance pas | Vérifie que les événements `invoice.paid` et `customer.subscription.*` sont cochés dans le webhook (étape 6.4). Sans relais : fiche › Plan › **Prolonger d'un mois** (ou d'un an). |
| Les valeurs du Raccourci iPhone n'arrivent pas | Avec le relais (étape 10) : le raccourci doit s'appeler « Santé Antoine » et contenir le lien personnel du client ; « Les données de santé sont protégées » veut dire que l'iPhone était verrouillé (automatisation à l'ouverture d'une app, pas à heure fixe). Sans relais : le client doit être connecté au site dans Safari et l'adresse du raccourci doit commencer par l'adresse exacte du site et contenir `?sante=1`. |
| « Le relais de ton coach n'a pas encore le stockage » | Ajoute la liaison KV `QUOTA` au relais (étape 9.4) et colle la dernière version de `relais/worker.js` › Déployer. |
| Android : rien n'arrive de Health Connect Webhook | Dans l'application : autorisations Health Connect accordées, lien collé en entier comme webhook, **Sync Now** ; puis dans le site, **Synchroniser maintenant**. |
| Robot « Table Ciqual (ANSES) » en rouge dans l'onglet Actions | Ouvre l'exécution pour lire le message : le site garde la table précédente, rien n'est cassé. Relance-le plus tard avec **Run workflow**. |
| Carte Coach IA : « Relais trouvé, IA pas encore liée » | Ajoute la liaison Workers AI nommée `AI` au relais (étape 9.2), Déployer, puis Revérifier. |
| Le coach IA répond « limite gratuite pour aujourd'hui » | L'allocation gratuite du jour est épuisée : elle revient le lendemain. Ajoute la liaison `QUOTA` (étape 9.4) pour la partager entre tes clients. |
| Supprimer définitivement le compte d'un client | Fiche du client › Notes › Supprimer, puis Firebase › Authentication › Utilisateurs › supprimer l'adresse. |

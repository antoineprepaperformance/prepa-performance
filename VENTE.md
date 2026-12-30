# Préparer la vente : la grille, les liens Stripe, et ce qui reste à faire

Document **généré depuis le contenu de l'application** (`app/content_programs.py`) : les prix ci-dessous
sont exactement ceux que le code applique. À regénérer par `python3 app/tools/doc_vente.py`.

## 1. La grille en vigueur

| Formule | 1 mois | 3 mois | 6 mois | 12 mois |
|---|---|---|---|---|
| **Nutrition seule** (`nut`) | 5,90 € | 15 € | 27 € | 49 € |
| **Autonomie** (`auto`) | 12,90 € | 33 € | 59 € | 109 € |
| **Autonomie + coach IA** (`ia`) | 19 € | 49 € | 89 € | 159 € |
| **Suivi** (`suivi2`) | 89 € | 239 € | 449 € | 849 € |
| **Sur mesure** (`surmesure`) | 199 € | 539 € | 999 € | 1 899 € |

Paiement unique, sans abonnement ni reconduction. Plus vendues, gardées pour les clients en cours : Essentiel,
Suivi (grille d'octobre), Hybride, forfait Lite et Lite + Nutrition. Elles ne sont proposées nulle part — ni sur
le site, ni dans tes réglages, ni dans les codes — et ne reparaissent dans l'espace coach que sur la fiche d'un
client qui en a une en cours.

## 2. Les 23 liens Stripe à créer

Dans Stripe › **Catalogue de produits**, un lien de paiement par ligne. Puis colle chaque lien dans
l'espace coach › **Offres & réglages** › *Prix et paiement*, dans le champ indiqué.

| À créer dans Stripe | Montant | Champ où coller le lien |
|---|---|---|
| Nutrition seule — 1 mois | 5,90 € | `nut_4` |
| Nutrition seule — 3 mois | 15 € | `nut_12` |
| Nutrition seule — 6 mois | 27 € | `nut_26` |
| Nutrition seule — 12 mois | 49 € | `nut_52` |
| Autonomie — 1 mois | 12,90 € | `auto_4` |
| Autonomie — 3 mois | 33 € | `auto_12` |
| Autonomie — 6 mois | 59 € | `auto_26` |
| Autonomie — 12 mois | 109 € | `auto_52` |
| Autonomie + coach IA — 1 mois | 19 € | `ia_4` |
| Autonomie + coach IA — 3 mois | 49 € | `ia_12` |
| Autonomie + coach IA — 6 mois | 89 € | `ia_26` |
| Autonomie + coach IA — 12 mois | 159 € | `ia_52` |
| Suivi — 1 mois | 89 € | `suivi2_4` |
| Suivi — 3 mois | 239 € | `suivi2_12` |
| Suivi — 6 mois | 449 € | `suivi2_26` |
| Suivi — 12 mois | 849 € | `suivi2_52` |
| Sur mesure — 1 mois | 199 € | `surmesure_4` |
| Sur mesure — 3 mois | 539 € | `surmesure_12` |
| Sur mesure — 6 mois | 999 € | `surmesure_26` |
| Sur mesure — 12 mois | 1 899 € | `surmesure_52` |

Et trois liens pour l'**offre club**, à coller dans *Clubs* › « Paiement des clubs » :

| À créer dans Stripe | Montant | Champ où coller le lien |
|---|---|---|
| Offre club — la saison complète | 590 € | `club_saison` |
| Offre club — un cycle de 6 semaines | 149 € | `club_cycle` |
| Offre club — accès joueurs, par joueur | 25 € | `club_joueur` |

Pour l'accès joueurs, coche dans Stripe **« Les clients peuvent ajuster la quantité »** : une unité = un
joueur pour la saison, et le club saisit son effectif. Un club qui prend la saison *et* les accès joueurs
paie en deux fois (un lien Stripe ne porte qu'un seul montant), dans l'ordre affiché sur sa page de
confirmation.

**Un lien manquant n'est pas une panne** : le client lit « Antoine te contacte pour le paiement » et
tu actives son accès à la main. C'est le trou **partiel** qui trompe — certaines durées payables en ligne,
d'autres non, sans que rien ne le signale. L'espace coach te le dit maintenant à deux endroits : dans
« À traiter » sur le tableau de bord, et dans Offres & réglages.

## 3. Le piège des prix enregistrés

Les prix enregistrés dans Offres & réglages **l'emportent sur la grille du code**. C'est voulu : tu dois
pouvoir changer un prix sans développeur. Mais l'effet de bord est traître — **une grille mise à jour dans**
**l'application reste invisible si un ancien prix dort dans tes réglages**. C'est l'explication la plus
probable d'un site qui « n'a pas l'air à jour ».

Offres & réglages affiche désormais l'écart ligne par ligne, avec un bouton « Remettre la grille de
référence » : il remplit le tableau, et rien n'est enregistré avant ton clic sur **Enregistrer**.

## 4. Codes et offres particulières

- **ESSAI7** : essai gratuit de 7 jours, bouton sur la page d'accueil.
- **PIONNIERS** : −20 % sur une première commande, 20 premiers clients, jusqu'au 31 janvier 2027.
- **Offre club** (vente entre professionnels) : 590 € la saison, 149 € le cycle de 6 semaines, 25 € par joueur et
  par saison à partir de 15 joueurs. Le club remplit toujours le formulaire — son nom et son contact sont
  nécessaires à la facture — puis il **paie par carte tout de suite** (liens `club_*` ci-dessus) ou attend ton
  devis et paie par virement. Dans les deux cas : tu vérifies l'encaissement, tu émets la facture au nom du club,
  puis tu ouvres sa saison dans l'onglet Équipe. Rien ne s'ouvre tout seul — la date de début se règle avec lui.
- **Partenariat NutriPure** : −10 % sur la première commande avec le code `LIMOUSI`. Réglable dans Offres & réglages ; la mention de partenariat est obligatoire, et le partenariat ne s'affiche pas sans elle.

## 5. Quand un prix change

1. Change-le dans **Offres & réglages** et enregistre : c'est ce que voient tes clients dès la seconde suivante.
2. Préviens Claude pour qu'il aligne la grille du code (`app/content_programs.py`), `agence/commercial/offres.md`
   et l'article 2 des CGV — sinon l'écart réapparaîtra au prochain contrôle.
3. Les clients déjà engagés gardent leur prix : le paiement est unique, sans reconduction.

_Document généré le 28/12/2026._

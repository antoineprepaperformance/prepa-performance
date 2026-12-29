# -*- coding: utf-8 -*-
"""Genere VENTE.md : la grille, les liens Stripe a creer, et les pieges des reglages.

Les prix ne sont jamais retapes a la main : ils sont lus dans content_programs.py, donc le document
ne peut pas deriver de ce que l'application applique vraiment.

A lancer depuis app/ : python3 tools/doc_vente.py
"""
import datetime, importlib.util, io, pathlib

DURS = [(4, "1 mois"), (12, "3 mois"), (26, "6 mois"), (52, "12 mois")]


def charge(nom):
    spec = importlib.util.spec_from_file_location(nom, nom + ".py")
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def eur(x):
    """12.9 -> « 12,90 € » ; 1899 -> « 1 899 € » (espace insecable etroite avant l'euro)"""
    x = float(x)
    ent = int(x)
    dec = round((x - ent) * 100)
    mille = f"{ent:,}".replace(",", " ")
    return (mille + (f",{dec:02d}" if dec else "")) + " €"


def main():
    m, m2 = charge("content_programs"), charge("content_extras")
    V = [o for o in m.OFFERS if not o.get("retired")]
    R = [o for o in m.OFFERS if o.get("retired")]
    L = ["# Préparer la vente : la grille, les liens Stripe, et ce qui reste à faire", ""]
    L += ["Document **généré depuis le contenu de l'application** (`app/content_programs.py`) : les prix ci-dessous",
          "sont exactement ceux que le code applique. À regénérer par `python3 app/tools/doc_vente.py`.", ""]
    L += ["## 1. La grille en vigueur", ""]
    L += ["| Formule | " + " | ".join(n for _, n in DURS) + " |", "|---|" + "---|" * len(DURS)]
    for o in V:
        L.append("| **" + o["n"] + "** (`" + o["id"] + "`) | " + " | ".join(eur(p) for p in o["prix"]) + " |")
    L += ["", "Paiement unique, sans abonnement ni reconduction. Plus vendues, gardées pour les clients en cours : "
          + ", ".join(o["n"] for o in R) + ".", ""]
    L += ["## 2. Les " + str(len(V) * len(DURS)) + " liens Stripe à créer", ""]
    L += ["Dans Stripe › **Catalogue de produits**, un lien de paiement par ligne. Puis colle chaque lien dans",
          "l'espace coach › **Offres & réglages** › *Prix et paiement*, dans le champ indiqué.", ""]
    L += ["| À créer dans Stripe | Montant | Champ où coller le lien |", "|---|---|---|"]
    for o in V:
        for (w, n), p in zip(DURS, o["prix"]):
            L.append("| " + o["n"] + " — " + n + " | " + eur(p) + " | `" + o["id"] + "_" + str(w) + "` |")
    L += ["", "**Un lien manquant n'est pas une panne** : le client lit « Antoine te contacte pour le paiement » et",
          "tu actives son accès à la main. C'est le trou **partiel** qui trompe — certaines durées payables en ligne,",
          "d'autres non, sans que rien ne le signale. L'espace coach te le dit maintenant à deux endroits : dans",
          "« À traiter » sur le tableau de bord, et dans Offres & réglages.", ""]
    L += ["## 3. Le piège des prix enregistrés", ""]
    L += ["Les prix enregistrés dans Offres & réglages **l'emportent sur la grille du code**. C'est voulu : tu dois",
          "pouvoir changer un prix sans développeur. Mais l'effet de bord est traître — **une grille mise à jour dans**",
          "**l'application reste invisible si un ancien prix dort dans tes réglages**. C'est l'explication la plus",
          "probable d'un site qui « n'a pas l'air à jour ».", "",
          "Offres & réglages affiche désormais l'écart ligne par ligne, avec un bouton « Remettre la grille de",
          "référence » : il remplit le tableau, et rien n'est enregistré avant ton clic sur **Enregistrer**.", ""]
    L += ["## 4. Codes et offres particulières", ""]
    L += ["- **ESSAI7** : essai gratuit de 7 jours, bouton sur la page d'accueil.",
          "- **PIONNIERS** : −20 % sur une première commande, 20 premiers clients, jusqu'au 31 janvier 2027."]
    c = getattr(m, "CLUB", None)
    if c:
        pr = c.get("prix", {})
        L.append("- **Offre club** (vente entre professionnels, sur devis) : " + eur(pr.get("saison", 0)) + " la saison, "
                 + eur(pr.get("cycle", 0)) + " le cycle de " + str(c.get("semCycle", 6)) + " semaines, "
                 + eur(pr.get("joueur", 0)) + " par joueur et par saison à partir de " + str(c.get("minJ", 15)) + " joueurs.")
    pa = m2.EXTRAS_CONTENT.get("PARTENAIRE", {})
    if pa:
        L.append("- **Partenariat " + pa.get("nom", "") + "** : −" + str(pa.get("remise", 0)) + " % sur la première commande avec le code `"
                 + pa.get("code", "") + "`. Réglable dans Offres & réglages ; la mention de partenariat est obligatoire, "
                 "et le partenariat ne s'affiche pas sans elle.")
    L += ["", "## 5. Quand un prix change", ""]
    L += ["1. Change-le dans **Offres & réglages** et enregistre : c'est ce que voient tes clients dès la seconde suivante.",
          "2. Préviens Claude pour qu'il aligne la grille du code (`app/content_programs.py`), `agence/commercial/offres.md`",
          "   et l'article 2 des CGV — sinon l'écart réapparaîtra au prochain contrôle.",
          "3. Les clients déjà engagés gardent leur prix : le paiement est unique, sans reconduction.", ""]
    L += ["_Document généré le " + datetime.date.today().strftime("%d/%m/%Y") + "._"]
    out = pathlib.Path("..") / "VENTE.md"
    out.write_text("\n".join(L) + "\n", encoding="utf-8")
    print("VENTE.md écrit :", len(L), "lignes")


if __name__ == "__main__":
    main()

# -*- coding: utf-8 -*-
"""Aucun commentaire a la mode JSX dans un gabarit.

Ce projet n'utilise pas JSX mais `htm` : un « {/* ... */} » n'y est pas un commentaire, c'est du TEXTE.
Il s'affiche donc en clair a l'ecran. C'est arrive le 8 decembre 2026 : un commentaire explicatif place
dans le gabarit de l'espace coach est parti en ligne et s'affichait au-dessus du tableau de bord.

Regle : les commentaires se mettent dans le corps de la fonction, pas dans le gabarit.
A lancer depuis app/ : python3 tools/verif_gabarits.py
"""
import pathlib, re, sys

# « {/* » colle, sans espace : c'est la forme JSX. En JavaScript ordinaire le projet ecrit
# « { /* ... */ } » avec une espace (par exemple « catch (e) { /* ... */ } »), qui est legitime.
MOTIF = re.compile(r"\{/\*")


def main():
    src = pathlib.Path("src")
    fichiers = sorted(src.glob("*.js")) + sorted((src / "site").glob("*.js"))
    soucis = []
    for f in fichiers:
        for i, ligne in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
            # « ${/* ... */ ... } » est valide (c'est une expression) ; « {/* ... */} » ne l'est pas
            for m in MOTIF.finditer(ligne):
                if m.start() > 0 and ligne[m.start() - 1] == "$":
                    continue
                soucis.append((f.name, i, ligne.strip()[:70]))
    if not soucis:
        print("gabarits : aucun commentaire JSX dans un gabarit (%d fichiers)" % len(fichiers))
        return 0
    print("COMMENTAIRE JSX DANS UN GABARIT — il s'affichera en clair a l'ecran :")
    for nom, i, txt in soucis:
        print("  %s ligne %d -> %s" % (nom, i, txt))
    print("Mets le commentaire dans le corps de la fonction, pas dans le gabarit.")
    return 1


if __name__ == "__main__":
    sys.exit(main())

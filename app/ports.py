# -*- coding: utf-8 -*-
"""Les ports des serveurs de test, pour que deux batteries puissent tourner en meme temps.

Pourquoi : tests.sh servait toujours le site de test sur le port 8123 et l'emulateur d'authentification
sur le 9099, et reutilisait ce qui s'y trouvait deja. Deux passages lances en parallele (deux worktree,
donc deux codes differents) se partageaient donc les memes serveurs : les suites du site testaient
l'application de l'autre passage, et les deux s'effacaient mutuellement les comptes de l'emulateur.
Diagnostique le 8 decembre 2026 (huit suites du site tombees pour rien), encore le 29 decembre.

- libre(defaut) : le port habituel s'il est libre, sinon un autre port libre choisi par le systeme.
  Les suites qui demarrent elles-memes leur petit serveur s'en servent : elles sont seules a l'utiliser,
  donc aucun reglage a prevoir. Quand tests.sh a pose PREPA_PORT_BASE, le port habituel est decale dans
  le bloc du passage : deux batteries ne visent alors meme plus les memes ports.
- port_site() / port_emu(), site() / emu() : le site de test et l'emulateur, demarres par tests.sh.
  Ils suivent PREPA_PORT_SITE et PREPA_PORT_EMU, avec les anciens ports par defaut : une suite lancee
  a la main « comme avant » (voir README.md) marche toujours sans rien configurer.

En ligne de commande, pour tests.sh :
    python3 ports.py 8123 9099   -> ecrit deux ports libres (les memes s'ils le sont)
    python3 ports.py --bloc      -> ecrit le debut d'un bloc de 2000 ports libres, ou 0
"""
import os, random, socket, sys

BLOC = 2000          # largeur du bloc de ports reserve a un passage
PREMIER = 8000       # les suites choisissent leurs ports habituels a partir de la


def _prenable(adresse, p):
    """Vrai si on peut ecouter sur cette adresse (meme reglage que python3 -m http.server)."""
    s = socket.socket()
    s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    try:
        s.bind((adresse, p))
        return True
    except OSError:
        return False
    finally:
        s.close()


def _libre(p):
    """Vrai si personne n'ecoute sur ce port.

    Les deux adresses comptent : python3 -m http.server ecoute par defaut sur toutes les interfaces
    (0.0.0.0) alors que l'emulateur Firebase, lui, n'ecoute que sur 127.0.0.1. Tester 127.0.0.1 seul
    laissait passer un port deja pris en 0.0.0.0 par une autre batterie — c'est ce qui a fait tomber
    une suite lors de la verification du 29 decembre 2026.
    """
    return _prenable("", p) and _prenable("127.0.0.1", p)


def _quelconque(gardes):
    """Un port libre choisi par le systeme, retenu tant que son verrou n'est pas relache."""
    s = socket.socket()
    s.bind(("", 0))
    gardes.append(s)
    return s.getsockname()[1]


def libre(defaut=0):
    """Le port habituel (decale dans le bloc du passage) s'il est libre, sinon un port libre quelconque."""
    base = os.environ.get("PREPA_PORT_BASE")
    if defaut and base and base != "0":
        defaut = int(base) + defaut - PREMIER
    if defaut and _libre(defaut):
        return defaut
    gardes = []
    p = _quelconque(gardes)
    for s in gardes:
        s.close()
    return p


def libres(*defauts):
    """Plusieurs ports d'un coup, tous differents (les ports de secours sont retenus le temps du choix)."""
    pris, gardes = [], []
    for d in defauts or (0,):
        if d and d not in pris and _libre(d):
            pris.append(d)
        else:
            pris.append(_quelconque(gardes))
    for s in gardes:
        s.close()
    return pris


def bloc():
    """Le debut d'un bloc de 2000 ports ou personne n'ecoute, ou 0 si on n'en trouve pas.

    Un passage y place tous les petits serveurs que ses suites demarrent elles-memes : deux batteries
    en parallele avancent au meme rythme et viseraient sinon le meme port au meme instant.
    """
    for _ in range(40):
        b = random.randrange(20000, 56000, BLOC)
        if all(_libre(b + k) for k in (0, 124, 500, 765, 900, 1200, BLOC - 1)):
            return b
    return 0


def port_site():
    return int(os.environ.get("PREPA_PORT_SITE") or 8123)


def port_emu():
    return int(os.environ.get("PREPA_PORT_EMU") or 9099)


def site():
    """Adresse de la page du site de test servi par tests.sh."""
    return "http://127.0.0.1:%d/index.html" % port_site()


def emu():
    """Adresse de l'emulateur d'authentification Firebase demarre par tests.sh."""
    return "http://127.0.0.1:%d" % port_emu()


if __name__ == "__main__":
    if "--bloc" in sys.argv:
        print(bloc())
    else:
        print(" ".join(str(p) for p in libres(*[int(a) for a in sys.argv[1:]])))

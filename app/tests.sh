#!/usr/bin/env bash
# Toute la batterie de tests (version Claude, site, relais), en une commande : bash app/tests.sh
# Démarre SES PROPRES serveurs (site de test et émulateur d'authentification Firebase) sur des ports
# choisis libres, reconstruit les trois versions, puis lance chaque suite.
# Deux batteries peuvent donc tourner en même temps depuis deux worktree : elles ne partagent rien.
# Code de sortie 0 seulement si tout passe.
set -u
cd "$(dirname "$0")"
EMU_PID=""; SRV_PID=""; SITE=1; SAUTE=""; SITE_A_MOI=""; EMU_A_MOI=""
PASSAGE=$$
# un journal par passage : deux batteries en parallele ne doivent pas s'ecraser leurs traces
TMP="${TMPDIR:-/tmp}"; LOG="${TMP%/}/tests_prepa/$(basename "$(cd .. && pwd)")-$PASSAGE"; mkdir -p "$LOG"
up() { curl -s -o /dev/null -m 3 "$1"; }
# On ne tue que ce qu'on a demarre soi-meme : une autre batterie qui tourne en meme temps ne doit
# jamais etre coupee par celle-ci. D'ou les temoins SITE_A_MOI / EMU_A_MOI, poses plus bas seulement
# une fois verifie que le port est bien tenu par NOTRE serveur.
menage() {
  [ -n "$SRV_PID" ] && kill "$SRV_PID" 2> /dev/null
  [ -n "$EMU_PID" ] && kill "$EMU_PID" 2> /dev/null
  # npx laisse parfois l'emulateur derriere lui : on acheve ce qui tient encore nos propres ports
  for p in ${SITE_A_MOI:+$PORT_SITE} ${EMU_A_MOI:+$PORT_EMU}; do
    q=$(lsof -nP -iTCP:"$p" -sTCP:LISTEN -t 2> /dev/null | tr '\n' ' ')
    [ -n "$q" ] && kill $q 2> /dev/null
  done
  return 0
}
trap menage EXIT
trap 'exit 130' INT TERM

# ---------- un port par passage ----------
# Avant, le site de test etait toujours servi sur 8123 et l'emulateur sur 9099, et tests.sh reutilisait
# ce qui s'y trouvait deja. Deux passages en parallele (deux worktree, donc deux codes) se partageaient
# alors les memes serveurs : les suites du site testaient l'application de l'autre passage, et les deux
# s'effacaient mutuellement les comptes de l'emulateur. Huit suites tombees pour rien le 8 decembre 2026,
# une autre le 29. Desormais chaque passage prend ses ports (les habituels s'ils sont libres), les
# annonce, verifie qu'il sert bien SON dossier, et ne range que ses propres serveurs. Les suites lisent
# ces ports dans PREPA_PORT_SITE et PREPA_PORT_EMU (defauts : 8123 et 9099 — voir ports.py), donc une
# suite lancee a la main marche toujours sans rien configurer.
read -r PORT_SITE PORT_EMU <<< "$(python3 ports.py "${PREPA_PORT_SITE:-8123}" "${PREPA_PORT_EMU:-9099}")"
export PREPA_PORT_SITE="$PORT_SITE" PREPA_PORT_EMU="$PORT_EMU"
[ -n "$PORT_SITE" ] && [ -n "$PORT_EMU" ] || { echo "ÉCHEC : aucun port libre (python3 ports.py)"; exit 1; }
# Chaque suite demarre aussi son propre petit serveur, sur un port habituel a elle (dans les 8000).
# Deux batteries avancent au meme rythme : elles viseraient le meme port au meme instant, et celle
# qui perd se retrouve sans serveur. On reserve donc a chaque passage un bloc de 2000 ports ou ces
# ports habituels sont decales (voir ports.py). Sans PREPA_PORT_BASE — une suite lancee a la main —
# les ports habituels sont gardes tels quels.
export PREPA_PORT_BASE="$(python3 ports.py --bloc)"
# pgrep -f attrape aussi le shell qui a lance ce script (« bash -c "bash app/tests.sh" ») : on ecarte
# ses propres ancetres, sinon tests.sh s'annoncerait lui-meme comme une autre batterie.
MOI=" $PASSAGE "; a=$(ps -o ppid= -p "$PASSAGE" | tr -d ' ')
while [ -n "$a" ] && [ "$a" -gt 1 ] 2> /dev/null; do MOI="$MOI$a "; a=$(ps -o ppid= -p "$a" | tr -d ' '); done
VOISIN=""
for q in $(pgrep -f 'tests\.sh'); do
  [ "${MOI#* $q }" = "$MOI" ] && VOISIN="$VOISIN$q "
done
OCCUPE=""
for p in 8123 9099; do
  q=$(lsof -nP -iTCP:"$p" -sTCP:LISTEN -t 2> /dev/null | tr '\n' ' ')
  [ -n "$q" ] && OCCUPE="$OCCUPE      - port $p (le port habituel) tenu par le PID ${q% }$(lsof -a -p "${q%% *}" -d cwd -Fn 2> /dev/null | sed -n 's/^n/, qui sert /p' | head -1)
"
done
if [ -n "$VOISIN" ] || [ -n "$OCCUPE" ]; then
  echo "ATTENTION une autre batterie tourne déjà sur cette machine :"
  [ -n "$VOISIN" ] && echo "      - autre(s) tests.sh en cours : PID ${VOISIN% }"
  [ -n "$OCCUPE" ] && printf '%s' "$OCCUPE"
  echo "      Ce passage ne réutilise rien : il démarre les siens. Les deux batteries peuvent tourner ensemble."
fi
echo "== passage $PASSAGE | site 127.0.0.1:$PORT_SITE | émulateur 127.0.0.1:$PORT_EMU"
echo "   ports des suites : ${PREPA_PORT_BASE}+ | journal $LOG"

# ---------- serveur du site de test (demarre tout de suite : c'est lui qui reserve le port) ----------
mkdir -p site_test
servir_site() {
  python3 -m http.server "$PORT_SITE" --bind 127.0.0.1 --directory site_test > "$LOG/site.log" 2>&1 &
  SRV_PID=$!
  sleep 1
}
servir_site

# ---------- emulateur d'authentification Firebase ----------
# « timeout » est un outil GNU, absent de macOS : sans ce garde-fou, chaque suite sortait en code 127 et
# tests.sh declarait tout en echec sans avoir rien lance. De meme, faute de node, l'emulateur ne demarre
# pas : on saute alors les suites du site en le disant, au lieu d'arreter toute la batterie.
TO=""; for c in timeout gtimeout; do command -v "$c" > /dev/null && { TO="$c 900"; break; }; done
if command -v firebase > /dev/null; then FB="firebase"
elif command -v npx > /dev/null; then FB="npx --yes firebase-tools@15"
else FB=""; fi
# Le temoin « emu.fini » dit a coup sur si NOTRE emulateur s'est arrete (kill -0 se laisse tromper par
# un processus pas encore recupere par le shell) : s'il est mort alors que le port repond, c'est que le
# port appartient a une autre batterie — et il ne faut surtout pas s'en servir, puisque chaque suite y
# efface tous les comptes en demarrant.
demarrer_emu() {
  printf '{ "emulators": { "auth": { "port": %s }, "ui": { "enabled": false }, "singleProjectMode": true } }\n' "$PORT_EMU" > "$LOG/emu/firebase.json"
  rm -f "$LOG/emu.fini"
  (cd "$LOG/emu" && $FB emulators:start --only auth --project demo-prepa > "$LOG/emu.log" 2>&1; echo "$?" > "$LOG/emu.fini") &
  EMU_PID=$!
}
emu_vivant() { [ -n "$EMU_PID" ] && [ ! -f "$LOG/emu.fini" ]; }
if [ -z "$FB" ]; then
  SITE=0; SAUTE="$SAUTE
      - les suites du site (émulateur d'authentification : ni firebase ni npx/node sur cette machine)"
  echo "saut  suites du site : ni firebase ni npx (node) sur cette machine"
else
  mkdir -p "$LOG/emu"
  demarrer_emu
fi
EMU_CONSTRUIT="$PORT_EMU"

# ---------- construction (pendant que l'emulateur demarre) ----------
echo "== construction"
python3 build.py > "$LOG/build.txt" 2>&1 && python3 build_site.py >> "$LOG/build.txt" 2>&1 && python3 build_site.py --test >> "$LOG/build.txt" 2>&1 \
  || { cat "$LOG/build.txt"; echo "ÉCHEC : construction impossible"; exit 1; }
tail -3 "$LOG/build.txt"

# ---------- est-ce bien MON site_test qui est servi ? ----------
# Le piege du 8 decembre : le port etait tenu par un autre passage, qui servait son propre site_test,
# et les suites du site ont teste l'application du voisin. Un jeton depose dans le dossier et relu par
# le serveur le dit en une seconde.
JETON="$PASSAGE $(pwd)"
for essai in 1 2 3; do
  echo "$JETON" > site_test/_passage.txt
  [ "$(curl -s -m 3 "http://127.0.0.1:$PORT_SITE/_passage.txt")" = "$JETON" ] && { SITE_A_MOI=1; break; }
  echo "      le port $PORT_SITE ne sert pas MON site_test (autre batterie) : j'en prends un autre"
  kill "$SRV_PID" 2> /dev/null; SRV_PID=""
  PORT_SITE=$(python3 ports.py); export PREPA_PORT_SITE="$PORT_SITE"
  echo "      site 127.0.0.1:$PORT_SITE"
  servir_site
done
if [ -z "$SITE_A_MOI" ]; then
  SITE=0; SAUTE="$SAUTE
      - les suites du site (impossible de servir site_test : voir $LOG/site.log)"
  echo "saut  suites du site : impossible de servir site_test"
fi

# ---------- attente de l'emulateur, et verification qu'il est bien le mien ----------
if [ "$SITE" = 1 ] && [ -n "$EMU_PID" ]; then
  for essai in 1 2; do
    for i in $(seq 1 120); do
      up "http://127.0.0.1:$PORT_EMU/" && break
      emu_vivant || break
      sleep 2
    done
    if emu_vivant && up "http://127.0.0.1:$PORT_EMU/"; then EMU_A_MOI=1; break; fi
    kill "$EMU_PID" 2> /dev/null; EMU_PID=""
    [ "$essai" = 2 ] && break
    PORT_EMU=$(python3 ports.py); export PREPA_PORT_EMU="$PORT_EMU"
    echo "      l'émulateur n'a pas pu prendre son port : nouvel essai sur 127.0.0.1:$PORT_EMU"
    demarrer_emu
  done
  if [ -z "$EMU_A_MOI" ]; then
    tail -20 "$LOG/emu.log"; SITE=0
    SAUTE="$SAUTE
      - les suites du site (émulateur d'authentification injoignable : voir $LOG/emu.log)"
    echo "saut  suites du site : émulateur d'authentification injoignable"
  elif [ "$PORT_EMU" != "$EMU_CONSTRUIT" ]; then
    # le site de test porte l'adresse de l'emulateur dans son config.js : il faut le reconstruire
    echo "      site de test reconstruit pour l'émulateur 127.0.0.1:$PORT_EMU"
    python3 build_site.py --test >> "$LOG/build.txt" 2>&1 || { SITE=0; echo "saut  suites du site : reconstruction impossible"; }
    echo "$JETON" > site_test/_passage.txt
  fi
fi
# Un emulateur lance a la main et reutilise (PREPA_PORT_EMU fixe) garde les comptes des executions
# precedentes : les suites qui s'inscrivent avec une adresse fixe echoueraient en « adresse deja
# utilisee ». On part donc toujours d'un emulateur vide.
if [ "$SITE" = 1 ] && up "http://127.0.0.1:$PORT_EMU/"; then
  curl -s -o /dev/null -X DELETE "http://127.0.0.1:$PORT_EMU/emulator/v1/projects/demo-prepa/accounts" || true
fi
FAIL=0
# traductions : chaque texte visible doit exister en anglais et en espagnol (voir CLAUDE.md, « Langues »)
# les trois cibles doivent porter le code actuel : une correction non reconstruite est deja arrivee deux fois
if python3 tools/verif_cibles.py > "$LOG/cibles.txt" 2>&1; then echo "ok    cibles construites a jour"; else FAIL=1; echo "ÉCHEC cibles en retard :"; cat "$LOG/cibles.txt"; fi
# un commentaire a la mode JSX dans un gabarit htm s'affiche en clair a l'ecran : deja arrive,
# et parti en ligne. Ce controle ne demande pas node : il tourne partout.
if python3 tools/verif_gabarits.py > "$LOG/gabarits.txt" 2>&1; then echo "ok    $(cat "$LOG/gabarits.txt")"; else FAIL=1; echo "ÉCHEC commentaire JSX dans un gabarit :"; head -8 "$LOG/gabarits.txt"; fi
if command -v node > /dev/null; then
  [ -d tools/node_modules/acorn ] || npm install --prefix tools --silent > "$LOG/npm.txt" 2>&1
  # un hook declare apres un retour anticipe fait tomber toute l'application (erreur React #300)
  if node tools/verif_hooks.mjs > "$LOG/hooks.txt" 2>&1; then echo "ok    $(cat "$LOG/hooks.txt")"; else FAIL=1; echo "ÉCHEC hooks apres un retour anticipe :"; head -12 "$LOG/hooks.txt"; fi
  if node tools/i18n_extract.mjs --manque > "$LOG/i18n.txt" 2>&1; then echo "ok    traductions (anglais, espagnol) complètes"; else FAIL=1; echo "ÉCHEC traductions manquantes :"; head -20 "$LOG/i18n.txt"; fi
else
  SAUTE="$SAUTE
      - le contrôle de complétude des traductions (node absent)"
  echo "saut  contrôle des traductions : node n'est pas installé"
fi
LOCALES="unit_niveau.py unit_instagram.py smoke.py e2e.py e2e_claude_acces.py e2e_nutri.py e2e_features.py
  e2e_lite_claude.py e2e_terrain.py e2e_messages.py e2e_profil.py e2e_formules.py e2e_grille.py e2e_langues.py
  e2e_hydra.py e2e_plats.py e2e_perso.py e2e_contenu.py e2e_materiel.py e2e_pdf_carte.py e2e_vivacite.py
  e2e_cycle.py e2e_objectifs.py e2e_autoreg.py e2e_demarrage.py e2e_nutriadapt.py e2e_energie.py e2e_equipe.py
  e2e_club.py e2e_gestion.py e2e_semaine.py e2e_echelle.py e2e_simple.py e2e_partenaire.py e2e_repas.py e2e_atraiter.py
  e2e_confort.py"
DUSITE="e2e_site.py e2e_site2.py e2e_pay.py e2e_pwa.py e2e_features_site.py e2e_lite.py e2e_terrain_site.py
  e2e_rules_site.py e2e_messages_site.py e2e_sante_site.py e2e_club_site.py e2e_tarifs.py e2e_factures.py e2e_nut.py"
suite() {
  for t in $1; do
    $TO python3 "$t" > "$LOG/$t.txt" 2>&1; c=$?
    r=$(grep -E "[0-9]+ OK, [0-9]+ échecs|^[0-9]+ / [0-9]+$" "$LOG/$t.txt" | tail -1)
    if [ $c -ne 0 ]; then FAIL=1; echo "ÉCHEC $t (code $c) ${r}"; grep -E "FAIL|Traceback|Error|ERREUR" "$LOG/$t.txt" | head -8; else echo "ok    $t ${r}"; fi
  done
}
suite "$LOCALES"
[ "$SITE" = 1 ] && suite "$DUSITE"
if command -v node > /dev/null; then
  for t in test_worker.mjs test_ia.mjs test_sante.mjs; do
    (cd relay && node "$t" > "$LOG/$t.txt" 2>&1); c=$?
    if [ $c -ne 0 ]; then FAIL=1; echo "ÉCHEC relay/$t"; grep FAIL "$LOG/$t.txt" | head -8; else echo "ok    relay/$t $(tail -1 "$LOG/$t.txt")"; fi
  done
else
  SAUTE="$SAUTE
      - les tests du relais (node absent)"
  echo "saut  tests du relais : node n'est pas installé"
fi
if [ -n "$SAUTE" ]; then echo "PAS TOUT VÉRIFIÉ — sauté sur cette machine :$SAUTE"
  echo "      (pour tout lancer : installer node, puis « npm install --prefix tools »)"; fi
if [ $FAIL -ne 0 ]; then echo "AU MOINS UN ÉCHEC : voir $LOG"
elif [ -n "$SAUTE" ]; then echo "VERT sur tout ce qui a pu tourner ici"
else echo "TOUT EST VERT"; fi
exit $FAIL

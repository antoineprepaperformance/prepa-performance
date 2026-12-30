# -*- coding: utf-8 -*-
"""Construit la version site internet (GitHub Pages + Firebase).

    python3 build_site.py            -> ../repo/docs/  (site à publier)
    python3 build_site.py --test     -> site_test/     (tests : émulateur Auth + base simulée)

Le dossier docs/ est autonome : il contient la page, les bibliothèques, les polices,
les icônes, le manifeste et le service worker (mode hors ligne / installation).
"""
import hashlib, json, pathlib, shutil, sys

ROOT = pathlib.Path(__file__).parent
SRC = ROOT / "src"
TEST = "--test" in sys.argv
REPO = ROOT.parent if (ROOT.parent / "MISE_EN_LIGNE.md").exists() else ROOT.parent / "repo"   # dépôt GitHub : app/ (sources) et docs/ (site)
OUT = (ROOT / "site_test") if TEST else (REPO / "docs")
sys.path.insert(0, str(ROOT))
import ports
from content_exercises import LIB
from content_programs import PROGRAMS, T, TESTS, CHECKIN, SCREENING, OFFERS, CLUB
from content_niveaux import NIVEAU_CONTENT
from content_extras import EXTRAS_CONTENT
from content_recettes import RECETTES_CONTENT
from content_nutri import NUTRI_CONTENT, CIQ   # valeurs de la table Ciqual (ANSES) : aliments courants et ingrédients des recettes
from content_sports import SPORTS_CONTENT, EX_SPORT, TESTS_SPORT
from content_materiel import MATERIEL_CONTENT
from content_cartes import CARTES_CONTENT
from content_articles import ARTICLES_CONTENT
# saisons d'équipe : plus dans le code public depuis le 17 novembre 2026 (importées dans l'espace coach, rangées dans la base)
LIB = LIB + EX_SPORT
TESTS = {**TESTS, **TESTS_SPORT}

content = {"version": 1, "T": T, "E": LIB, "P": PROGRAMS, "TESTS": TESTS, "CHECKIN": CHECKIN, "SCREENING": SCREENING, "OFFERS": OFFERS, "CLUB": CLUB, **NIVEAU_CONTENT, **EXTRAS_CONTENT, **RECETTES_CONTENT, **SPORTS_CONTENT, **NUTRI_CONTENT, **MATERIEL_CONTENT, **CARTES_CONTENT, **ARTICLES_CONTENT}
cjson = json.dumps(content, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
ORDER = ["00_i18n.js", "site/00_platform.js", "site/01_ia.js", "01_core.js", "02_data.js", "03_ui.js", "04_client.js", "05_coach.js", "06_library.js",
         "08_ai.js", "09_nutrition.js", "10_card.js", "12_niveau.js", "13_acces.js", "14_motion.js", "15_moves.js", "16_video.js", "17_extras.js", "18_sante.js", "19_recettes.js", "20_terrain.js", "21_messages.js", "22_ciqual.js", "23_profil.js", "24_finances.js", "25_perso.js", "26_saisons.js", "27_materiel.js", "28_pdf.js", "29_planning.js", "30_article.js", "31_pdfimport.js", "32_cycle.js", "33_objectifs.js", "34_autoreg.js", "35_demarrage.js", "36_nutriadapt.js", "37_energie.js", "38_equipe.js", "39_seance_pptx.js", "40_atraiter.js", "41_confort.js", "site/11_site.js", "07_main.js"]
js = "\n".join((SRC / f).read_text() for f in ORDER)
assert "</script" not in js
css = (SRC / "styles.css").read_text()

# ---------- bibliothèques (copiées depuis vendor/ si présent, sinon conservées dans docs/vendor) ----------
V = ROOT / "vendor"
VENDOR = {
    "react.production.min.js": V / "react-18.3.1/package/umd/react.production.min.js",
    "react-dom.production.min.js": V / "react-dom-18.3.1/package/umd/react-dom.production.min.js",
    "htm.umd.js": V / "htm-3.1.1/package/dist/htm.umd.js",
    "firebase-app-compat.js": V / "firebase-12.19.0/package/firebase-app-compat.js",
    "firebase-auth-compat.js": V / "firebase-12.19.0/package/firebase-auth-compat.js",
    "firebase-app-check-compat.js": V / "firebase-12.19.0/package/firebase-app-check-compat.js",
    "firebase-firestore-compat.js": V / "firebase-12.19.0/package/firebase-firestore-compat.js",
    "zxing.min.js": V / "zxing-0.21.3/package/umd/index.min.js",
}
FONTS = {
    "barlow-400.woff2": V / "fs-barlow/package/files/barlow-latin-400-normal.woff2",
    "barlow-500.woff2": V / "fs-barlow/package/files/barlow-latin-500-normal.woff2",
    "barlow-600.woff2": V / "fs-barlow/package/files/barlow-latin-600-normal.woff2",
    "barlow-700.woff2": V / "fs-barlow/package/files/barlow-latin-700-normal.woff2",
    "barlow-condensed-600.woff2": V / "fs-barlow-condensed/package/files/barlow-condensed-latin-600-normal.woff2",
    "barlow-condensed-700.woff2": V / "fs-barlow-condensed/package/files/barlow-condensed-latin-700-normal.woff2",
}
OUT.mkdir(parents=True, exist_ok=True)
for sub in ["vendor", "fonts", "icons"]:
    (OUT / sub).mkdir(exist_ok=True)
PUB = REPO / "docs"   # copie publiée : sert de réserve quand app/vendor/ est vide
for sub, table in [("vendor", VENDOR), ("fonts", FONTS)]:
    for name, src in table.items():
        if not src.exists():
            src = PUB / sub / name
        if src.exists() and src.resolve() != (OUT / sub / name).resolve():
            shutil.copy(src, OUT / sub / name)
        assert (OUT / sub / name).exists(), name
lic = V / "fs-barlow/package/LICENSE"
if lic.exists() and not TEST:
    shutil.copy(lic, OUT / "fonts" / "LICENSE-OFL.txt")

FONT_CSS = "".join(
    "@font-face{font-family:\"%s\";font-style:normal;font-weight:%s;font-display:swap;src:url(fonts/%s) format(\"woff2\")}\n" % (fam, w, f)
    for fam, w, f in [("Barlow", 400, "barlow-400.woff2"), ("Barlow", 500, "barlow-500.woff2"), ("Barlow", 600, "barlow-600.woff2"),
                      ("Barlow", 700, "barlow-700.woff2"), ("Barlow Condensed", 600, "barlow-condensed-600.woff2"), ("Barlow Condensed", 700, "barlow-condensed-700.woff2")])
BASE_CSS = ":root{padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}body{margin:0;min-height:100vh}img{max-width:100%}[hidden]{display:none!important}\n"

# ---------- icônes ----------
LOGO = ('<rect x="4" y="9.5" width="40" height="3" rx="1.5"/><rect x="7" y="4" width="4.5" height="14" rx="1.2"/><rect x="12.5" y="6" width="3" height="10" rx="1"/>'
        '<rect x="36.5" y="4" width="4.5" height="14" rx="1.2"/><rect x="32.5" y="6" width="3" height="10" rx="1"/>'
        '<polyline points="11,33 24,23 37,33" fill="none" stroke="#d4ad3f" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>'
        '<polyline points="11,43 24,33 37,43" fill="none" stroke="#d4ad3f" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.55"/>')
def icon_svg(scale, radius):
    off = (48 - 48 * scale) / 2
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="%s" fill="#0d0d0c"/>'
            '<g transform="translate(%.2f %.2f) scale(%.3f)" fill="#d4ad3f">%s</g></svg>') % (radius, off, off, scale, LOGO)
(OUT / "icons" / "favicon.svg").write_text(icon_svg(0.8, 10))
def render_pngs():
    targets = [("icon-192.png", 192, 0.72, 0), ("icon-512.png", 512, 0.72, 0), ("icon-maskable-512.png", 512, 0.56, 0), ("apple-touch-icon.png", 180, 0.68, 0)]
    deja = all((OUT / "icons" / t[0]).exists() for t in targets)
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        assert deja, "icônes absentes et Playwright indisponible"
        return
    try:
        with sync_playwright() as p:
            b = p.chromium.launch()
            for name, size, scale, rad in targets:
                pg = b.new_page(viewport={"width": size, "height": size})
                pg.set_content('<html><body style="margin:0;background:#0d0d0c">' + icon_svg(scale, rad).replace("<svg ", '<svg width="%d" height="%d" ' % (size, size)) + "</body></html>")
                pg.screenshot(path=str(OUT / "icons" / name), omit_background=False)
                pg.close()
            b.close()
    except Exception as e:
        # le navigateur de Playwright peut manquer (mise à jour, machine neuve) : les icônes déjà présentes
        # restent valables — le logo ne change pas — et la construction du site ne doit pas s'arrêter pour ça.
        assert deja, "icônes absentes et navigateur indisponible : lance « python3 -m playwright install chromium »"
        print("icônes conservées (navigateur indisponible :", str(e).splitlines()[0][:80] + ")")
render_pngs()

# ---------- configuration (jamais écrasée si elle existe déjà) ----------
CONFIG_TEMPLATE = """/* Configuration du site : à remplir une seule fois (voir MISE_EN_LIGNE.md, étape 3).
   Ces valeurs ne sont pas secrètes : la sécurité vient des règles Firestore. */
window.SITE_CONFIG = {
  firebase: {
    apiKey: "A_REMPLIR",
    authDomain: "A_REMPLIR.firebaseapp.com",
    projectId: "A_REMPLIR",
    storageBucket: "A_REMPLIR.firebasestorage.app",
    messagingSenderId: "A_REMPLIR",
    appId: "A_REMPLIR"
  },
  /* adresse(s) e-mail qui ouvrent l'espace coach : la même que dans les règles Firestore */
  coachEmails: ["ton-email@exemple.fr"],
  /* mentions légales affichées en bas de la page d'accueil */
  legal: {
    editeur: "Antoine Limousi",
    marque: "Antoine Prépa Performance",
    statut: "Entrepreneur individuel (micro-entreprise)"
  }
  /* SIRET, adresse, carte professionnelle, médiateur… : à remplir dans l'espace coach (Offres & réglages › Informations légales) */
};
"""
TEST_CONFIG = """window.SITE_CONFIG = {
  firebase: { apiKey: "demo-key", authDomain: "localhost", projectId: "demo-prepa", appId: "demo-app" },
  coachEmails: ["coach@test.fr"],
  emulators: { auth: "__EMU__" },
  authPersistence: "session",
  offline: false,
  legal: { editeur: "Antoine Limousi", siret: "123 456 789 00012", adresse: "Bordeaux", email: "contact@test.fr" }
};
"""
cfg = OUT / "config.js"
if TEST:
    # l'emulateur d'authentification suit PREPA_PORT_EMU (voir ports.py) : deux batteries en parallele
    # ont chacune le leur, et le site de test doit parler au sien, pas a celui du voisin.
    cfg.write_text(TEST_CONFIG.replace("__EMU__", ports.emu()))
elif not cfg.exists():
    cfg.write_text(CONFIG_TEMPLATE)

# ---------- règles Firestore (à coller dans la console Firebase) ----------
RULES = """rules_version = '2';
// Règles de sécurité Firestore — Antoine Prépa Performance
// 1. Remplace ton-email@exemple.fr par ton adresse de coach (en minuscules), comme dans docs/config.js.
// 2. Si tu installes le relais de paiement automatique, remplace RELAIS_UID par l'UID du compte du relais (voir MISE_EN_LIGNE.md).
service cloud.firestore {
  match /databases/{database}/documents {
    function signedIn() { return request.auth != null; }
    function isCoach() {
      return signedIn() && request.auth.token.email_verified == true
        && request.auth.token.email.lower() in ['ton-email@exemple.fr'];
    }
    function isSelf(cid) { return signedIn() && request.auth.uid == cid; }
    function isRelay() { return signedIn() && request.auth.uid == 'RELAIS_UID'; }
    function planAfter() { return getAfter(/databases/$(database)/documents/plans/$(request.auth.uid)); }

    // ---- accès au programme : créé par le coach, ou par le client avec un code ou un paiement valide ----
    function planKeysOk(p) {
      return p.keys().hasOnly(['programId', 'offer', 'weeks', 'start', 'equipment', 'status', 'niveau', 'medicalHold', 'compDate', 'message', 'extra',
          'validatedAt', 'cycle', 'source', 'grantWeeks', 'updatedAt', 'reviewedAt', 'aiNote', 'startMs', 'untilMs', 'until', 'lite', 'customCycle', 'customAt'])
        && p.status == 'active' && p.programId is string && p.offer in ['nut', 'auto', 'ia', 'suivi2', 'essentiel', 'suivi', 'surmesure', 'hybride', 'lite']
        && p.weeks is int && p.weeks >= 1 && p.weeks <= 12 && p.grantWeeks is int
        && p.start is string && p.start.matches('^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
        && p.niveau in ['reprise', 'sportif', 'perf', 'elite'] && p.cycle is int;
    }
    function weeksOk(p, g) {
      return (resource == null && p.weeks == g && p.cycle == 1)
        || (resource != null && p.weeks == g && p.cycle == resource.data.get('cycle', 1) + 1)
        || (resource != null && p.weeks == resource.data.weeks + g && p.cycle == resource.data.get('cycle', 1)
            && p.programId == resource.data.programId && p.start >= resource.data.start);
    }
    function codeGrant(code, cid, p) {
      let before = get(/databases/$(database)/documents/codes/$(code)).data;
      let after = getAfter(/databases/$(database)/documents/codes/$(code)).data;
      return !(cid in before.usedBy) && (cid in after.usedBy)
        && p.offer == before.offer && p.grantWeeks == before.weeks
        && (before.programId == null || p.programId == before.programId) && weeksOk(p, before.weeks);
    }
    function payGrant(pid, cid, p) {
      let before = get(/databases/$(database)/documents/payments/$(pid)).data;
      let after = getAfter(/databases/$(database)/documents/payments/$(pid)).data;
      return before.uid == cid && before.ok == true && before.used == false && after.used == true
        && p.offer == before.offer && p.grantWeeks == before.weeks && weeksOk(p, before.weeks);
    }
    // ---- forfait Lite : accès daté (startMs → untilMs), mensuel ou annuel, abonnement ou paiement d'avance ----
    function dayMs() { return 86400000; }
    function nowMs() { return request.time.toMillis(); }
    function perMax(per) { return per == 'an' ? 367 * 86400000 : 32 * 86400000; }
    function liteShapeOk(p) {
      return p.offer == 'lite' && p.lite is map && p.startMs is int && p.untilMs is int && p.until is string
        && p.grantWeeks == 0 && p.weeks == 12 && p.untilMs > p.startMs;
    }
    // nouvel accès Lite : daté d'aujourd'hui (la nutrition reste incluse pour les accès Lite d'avant le 28 octobre 2026, 0 h à Paris)
    function liteNewOk(p, maxMs) {
      return p.untilMs - p.startMs <= maxMs && p.startMs >= nowMs() - 2 * dayMs() && p.startMs <= nowMs() + 61 * dayMs()
        && p.get('validatedAt', '') is string && p.get('validatedAt', '') >= '2026-10-27T23:00'
        && ((resource == null && p.cycle == 1) || (resource != null && p.cycle == resource.data.get('cycle', 1) + 1));
    }
    function liteExtOk(p, maxMs) {
      let d = resource.data;
      return d.get('offer', '') == 'lite' && d.untilMs > nowMs() && p.programId == d.programId && p.startMs == d.startMs && p.start == d.start
        && p.untilMs > d.untilMs && p.untilMs - d.untilMs <= maxMs && p.cycle == d.get('cycle', 1)
        && p.get('validatedAt', '') == d.get('validatedAt', '') && (p.lite.get('nutri', false) == true) == (d.lite.get('nutri', false) == true);
    }
    function litePayGrant(pid, cid, p) {
      let before = get(/databases/$(database)/documents/payments/$(pid)).data;
      let after = getAfter(/databases/$(database)/documents/payments/$(pid)).data;
      return before.uid == cid && before.ok == true && before.used == false && after.used == true
        && before.offer == 'lite' && before.get('renewal', false) == false && liteShapeOk(p)
        && p.lite.period == before.period && p.lite.mode == before.mode && (before.mode != 'abo' || p.lite.sub == before.sub)
        && (p.lite.get('nutri', false) == true) == (before.get('nutri', false) == true)
        && (liteNewOk(p, perMax(before.period)) || (resource != null && liteExtOk(p, perMax(before.period))));
    }
    // renouvellement d'abonnement confirmé par le relais : seule la date de fin avance, à la date payée
    function liteRenew(pid, cid, p) {
      let before = get(/databases/$(database)/documents/payments/$(pid)).data;
      let after = getAfter(/databases/$(database)/documents/payments/$(pid)).data;
      return resource != null && before.uid == cid && before.ok == true && before.used == false && after.used == true
        && before.offer == 'lite' && before.renewal == true && resource.data.get('offer', '') == 'lite' && resource.data.lite.sub == before.sub
        && p.diff(resource.data).affectedKeys().hasOnly(['untilMs', 'until', 'source', 'updatedAt'])
        && p.untilMs == before.untilMs && p.untilMs > resource.data.untilMs;
    }
    function liteCodeGrant(code, cid, p) {
      let before = get(/databases/$(database)/documents/codes/$(code)).data;
      let after = getAfter(/databases/$(database)/documents/codes/$(code)).data;
      return !(cid in before.usedBy) && (cid in after.usedBy) && before.offer == 'lite' && liteShapeOk(p) && p.lite.mode == 'code'
        && (p.lite.get('nutri', false) == true) == (before.get('nutri', false) == true)
        && (before.programId == null || p.programId == before.programId)
        && (liteNewOk(p, before.weeks * 7 * dayMs() + 2 * 3600000) || (resource != null && liteExtOk(p, before.weeks * 7 * dayMs() + 2 * 3600000)));
    }
    // ---- formules de 6 et 12 mois, et prolongations d'un accès daté : début (startMs) → fin (untilMs), comme le Lite ----
    function moMax(g) { return (g == 4 ? 32 : g == 12 ? 93 : g == 26 ? 186 : 367) * dayMs(); }
    function datedShapeOk(p, g) {
      return p.offer in ['nut', 'auto', 'ia', 'suivi2', 'essentiel', 'suivi', 'surmesure'] && !('lite' in p) && g in [4, 12, 26, 52] && p.grantWeeks == g
        && p.startMs is int && p.untilMs is int && p.until is string && p.untilMs > p.startMs;
    }
    function datedNewOk(p, g) {
      return g >= 26 && p.untilMs - p.startMs <= moMax(g) && p.startMs >= nowMs() - 2 * dayMs() && p.startMs <= nowMs() + 61 * dayMs()
        && ((resource == null && p.cycle == 1) || (resource != null && p.cycle == resource.data.get('cycle', 1) + 1));
    }
    // fin d'un accompagnement de 1 ou 3 mois (début + semaines)
    function shortEndMs(d) {
      let x = d.start.split('-');
      return timestamp.date(int(x[0]), int(x[1]), int(x[2])).toMillis() + d.weeks * 7 * dayMs();
    }
    // 1 ou 3 mois en cours, même programme, passage à 6 ou 12 mois : le programme continue, l'accès daté part de sa fin
    function datedConvOk(p, g) {
      let d = resource.data;
      return g >= 26 && !('untilMs' in d) && d.get('offer', '') != 'lite' && d.status == 'active' && p.programId == d.programId && p.start == d.start
        && p.cycle == d.get('cycle', 1) && shortEndMs(d) > nowMs() - dayMs()
        && p.startMs >= nowMs() - 2 * dayMs() && p.startMs <= nowMs() + dayMs()
        && p.untilMs - (shortEndMs(d) > nowMs() ? shortEndMs(d) : nowMs()) <= moMax(g);
    }
    // accès daté en cours, même formule et même programme : seule la date de fin avance, du nombre de mois payés
    function datedExtOk(p, g) {
      let d = resource.data;
      return d.get('offer', '') == p.offer && d.get('untilMs', 0) > nowMs() && d.status == 'active' && p.programId == d.programId
        && p.startMs == d.startMs && p.start == d.start && p.untilMs > d.untilMs && p.untilMs - d.untilMs <= moMax(g) && p.cycle == d.get('cycle', 1);
    }
    function datedPayGrant(pid, cid, p) {
      let before = get(/databases/$(database)/documents/payments/$(pid)).data;
      let after = getAfter(/databases/$(database)/documents/payments/$(pid)).data;
      return before.uid == cid && before.ok == true && before.used == false && after.used == true
        && p.offer == before.offer && datedShapeOk(p, before.weeks)
        && (datedNewOk(p, before.weeks) || (resource != null && (datedConvOk(p, before.weeks) || datedExtOk(p, before.weeks))));
    }
    function datedCodeGrant(code, cid, p) {
      let before = get(/databases/$(database)/documents/codes/$(code)).data;
      let after = getAfter(/databases/$(database)/documents/codes/$(code)).data;
      return !(cid in before.usedBy) && (cid in after.usedBy) && p.offer == before.offer && datedShapeOk(p, before.weeks)
        && (before.programId == null || p.programId == before.programId)
        && (datedNewOk(p, before.weeks) || (resource != null && (datedConvOk(p, before.weeks) || datedExtOk(p, before.weeks))));
    }
    // programme suivant choisi par le client pendant son accès Lite ou daté (accès, paiement et avis médical inchangés ; Sur mesure : écrit par le coach)
    function liteCycle() {
      let p = request.resource.data;
      let d = resource.data;
      return d.get('offer', '') != 'surmesure' && d.status == 'active' && d.get('untilMs', 0) > nowMs()
        && p.diff(d).affectedKeys().hasOnly(['programId', 'weeks', 'start', 'niveau', 'equipment', 'compDate', 'extra', 'message', 'cycle', 'updatedAt'])
        && p.cycle == d.get('cycle', 1) + 1 && p.weeks == 12;
    }
    function grantOk(cid) {
      let p = request.resource.data;
      return planKeysOk(p) && (
        (p.offer != 'lite' && !('untilMs' in p) && ((p.source.kind == 'code' && codeGrant(p.source.id, cid, p)) || (p.source.kind == 'paiement' && payGrant(p.source.id, cid, p))))
        || (p.offer != 'lite' && ('untilMs' in p) && ((p.source.kind == 'code' && datedCodeGrant(p.source.id, cid, p)) || (p.source.kind == 'paiement' && datedPayGrant(p.source.id, cid, p))))
        || (p.offer == 'lite' && ((p.source.kind == 'code' && liteCodeGrant(p.source.id, cid, p))
          || (p.source.kind == 'paiement' && (litePayGrant(p.source.id, cid, p) || liteRenew(p.source.id, cid, p)))))
        || (resource != null && liteCycle()));
    }
    // ---- utilisation d'un code : +1 utilisation, une seule fois par personne, dans la même écriture que l'accès ----
    function redeemOk(code) {
      let d = resource.data;
      let n = request.resource.data;
      let uid = request.auth.uid;
      return n.diff(d).affectedKeys().hasOnly(['uses', 'usedBy'])
        && d.active == true && (d.expiresMs == null || request.time.toMillis() < d.expiresMs)
        && !(uid in d.usedBy) && n.uses == d.uses + 1 && n.uses <= d.max
        && n.usedBy.diff(d.usedBy).affectedKeys().hasOnly([uid]) && (uid in n.usedBy)
        && planAfter().data.source.id == code;
    }
    // ---- offre Club : le membre d'un club a utilisé l'un de ses codes (joueurs ou entraîneur) ----
    function clubCodeOk(club) {
      let p = get(/databases/$(database)/documents/clients/$(request.auth.uid)).data;
      let code = p.get('clubCode', '');
      return code is string && code.size() > 0
        && get(/databases/$(database)/documents/codes/$(code)).data.get('club', '') == club
        && request.auth.uid in get(/databases/$(database)/documents/codes/$(code)).data.usedBy;
    }
    // ---- paiement confirmé par le relais : utilisable une fois, par le client concerné ----
    function payUseOk(pid) {
      return resource.data.uid == request.auth.uid && resource.data.used == false && resource.data.ok == true
        && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['used', 'usedAt'])
        && request.resource.data.used == true && planAfter().data.source.id == pid;
    }

    // prix, coordonnées, informations légales : lus par la page d'accueil publique
    match /settings/{doc} {
      allow read: if true;
      allow write: if isCoach();
    }
    // programmes et exercices perso du coach
    match /library/{doc} {
      allow read: if signedIn();
      allow write: if isCoach();
    }
    match /exercises/{doc} {
      allow read: if signedIn();
      allow write: if isCoach();
    }
    // produits scannés (code-barres) partagés entre clients : ajout libre, modification par le coach
    match /products/{ean} {
      allow read: if signedIn();
      allow create: if signedIn() && ean.matches('^[0-9]{8,14}$') && request.resource.data.size() <= 20;
      allow update, delete: if isCoach();
    }
    // codes d'essai et codes offerts : connaître le code permet de le lire, seul le coach les liste et les crée
    match /codes/{code} {
      allow get: if signedIn();
      allow list, create, delete: if isCoach();
      allow update: if isCoach() || (signedIn() && redeemOk(code));
    }
    // abonnements Stripe (forfait Lite) : correspondance abonnement → client, tenue par le relais
    match /subs/{sid} {
      allow read: if isCoach() || isRelay() || (signedIn() && resource.data.uid == request.auth.uid);
      allow create, update: if isRelay() && request.resource.data.uid is string;
      allow delete: if isCoach();
    }
    // résiliation sans connexion (article L215-1-1) : envoi libre et limité, lecture et suivi par le coach
    match /resiliations/{rid} {
      allow create: if rid.matches('^r[a-z0-9]{6,20}$')
        && request.resource.data.keys().hasOnly(['at', 'name', 'email', 'ref', 'msg', 'done'])
        && request.resource.data.name is string && request.resource.data.name.size() >= 2 && request.resource.data.name.size() <= 100
        && request.resource.data.email is string && request.resource.data.email.size() <= 200 && request.resource.data.email.matches('^[^@ ]+@[^@ ]+[.][^@ ]+$')
        && request.resource.data.ref is string && request.resource.data.ref.size() <= 60
        && request.resource.data.msg is string && request.resource.data.msg.size() <= 500
        && request.resource.data.at is string && request.resource.data.at.size() <= 40 && request.resource.data.done == false;
      allow read, update, delete: if isCoach();
    }
    // demande de devis de l'offre club (formulaire public du site) : envoi libre et limite, suivi par le coach.
    // Aucune donnee de joueur ici : seulement le club, son sport, son effectif et la personne a contacter.
    match /demandes_club/{cid} {
      allow create: if cid.matches('^c[a-z0-9]{6,20}$')
        && request.resource.data.keys().hasOnly(['at', 'club', 'sport', 'joueurs', 'name', 'email', 'tel', 'offre', 'msg', 'pay', 'done'])
        && request.resource.data.club is string && request.resource.data.club.size() >= 2 && request.resource.data.club.size() <= 100
        && request.resource.data.sport is string && request.resource.data.sport.size() <= 40
        && request.resource.data.joueurs is int && request.resource.data.joueurs >= 0 && request.resource.data.joueurs <= 200
        && request.resource.data.name is string && request.resource.data.name.size() >= 2 && request.resource.data.name.size() <= 100
        && request.resource.data.email is string && request.resource.data.email.size() <= 200 && request.resource.data.email.matches('^[^@ ]+@[^@ ]+[.][^@ ]+$')
        && request.resource.data.tel is string && request.resource.data.tel.size() <= 30
        && request.resource.data.offre in ['saison', 'cycle', 'joueurs']
        && (!('pay' in request.resource.data) || request.resource.data.pay in ['carte', 'devis'])
        && request.resource.data.msg is string && request.resource.data.msg.size() <= 800
        && request.resource.data.at is string && request.resource.data.at.size() <= 40 && request.resource.data.done == false;
      allow read, update, delete: if isCoach();
    }
    // paiements confirmés par le relais Stripe
    match /payments/{pid} {
      allow read: if isCoach() || (signedIn() && resource.data.uid == request.auth.uid);
      allow create: if isRelay() && request.resource.data.used == false && request.resource.data.uid is string;
      allow update: if isCoach() || (signedIn() && payUseOk(pid));
      allow delete: if isCoach();
    }
    // offre Club : modèles de saison (le classeur d'Antoine), lus par lui seul ; saison d'un club, lue par Antoine et par les membres du club
    match /modeles/{id} {
      allow read, write: if isCoach();
    }
    match /clubs/{club} {
      allow get: if isCoach() || (signedIn() && (request.auth.uid in resource.data.get('membres', {}) || clubCodeOk(club)));
      allow list, write: if isCoach();
    }
    // dossier du client (profil, séances, bilans, tests, repas, commandes) : lui seul et le coach
    match /clients/{cid} {
      allow read, write: if isCoach() || isSelf(cid);
      match /{sub}/{doc} {
        allow read, write: if isCoach() || isSelf(cid);
      }
    }
    // plan : écrit par le coach, ou par le client avec un code ou un paiement valide (jamais supprimé par le client)
    match /plans/{cid} {
      allow read: if isCoach() || isSelf(cid);
      allow write: if isCoach();
      allow create, update: if isSelf(cid) && grantOk(cid);
    }
    // réponses aux bilans : écrites par le coach, lues par le client concerné
    match /replies/{cid} {
      allow read: if isCoach() || isSelf(cid);
      allow write: if isCoach();
    }
    // notes privées du coach
    match /coachnotes/{cid} {
      allow read, write: if isCoach();
    }
    // registre des factures et avoirs : numérotation continue, jamais modifié ni supprimé ; compteur et paramètres de gestion
    match /factures/{id} {
      allow read, create: if isCoach();
      allow update: if isCoach() && id in ['compteur', 'parametres'];
    }
  }
}
"""

# ---------- page ----------
libs = ["vendor/react.production.min.js", "vendor/react-dom.production.min.js", "vendor/htm.umd.js",
        "vendor/firebase-app-compat.js", "vendor/firebase-auth-compat.js"]
# App Check : prouve a Firebase que l'appel vient du site et pas d'un script. Charge seulement sur le
# vrai site (la version de test n'a pas de Firebase), et inerte tant que la cle n'est pas renseignee.
libs += ["fakefs.js"] if TEST else ["vendor/firebase-app-check-compat.js", "vendor/firebase-firestore-compat.js"]
libs += ["config.js"]
# lecture du texte d'un PDF (import de programme, 31_pdfimport.js) : seule cette fonction a besoin du réseau,
# le reste de l'application marche hors ligne ; volontairement non vendue ni mise en cache par le service worker
libs += ["https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.min.js"]
DESC = "Programmes de préparation physique en ligne par Antoine Limousi, préparateur physique à Bordeaux : perte de poids, muscle, force, vitesse, sports collectifs, course, retour de blessure. Séances guidées, bilans et suivi chaque semaine."
build_id = hashlib.sha1((js + css + cjson).encode()).hexdigest()[:10]
page = """<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Antoine Prépa Performance · Préparation physique en ligne</title>
<meta name="description" content="%(desc)s">
<meta name="theme-color" content="#0d0d0c">
<meta name="color-scheme" content="dark light">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icons/favicon.svg" type="image/svg+xml">
<link rel="icon" href="icons/icon-192.png" sizes="192x192" type="image/png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Prépa Perf">
<meta property="og:type" content="website">
<meta property="og:title" content="Antoine Prépa Performance">
<meta property="og:description" content="%(desc)s">
<meta name="app-build" content="%(build)s">
<link rel="preload" href="fonts/barlow-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="fonts/barlow-condensed-700.woff2" as="font" type="font/woff2" crossorigin>
<style>
%(fonts)s%(base)s%(css)s
</style>
</head>
<body>
<div id="root"><noscript><p style="padding:24px;font-family:sans-serif">Active JavaScript pour utiliser l'application.</p></noscript></div>
<script id="app-content" type="application/json">%(content)s</script>
<script id="fs-rules" type="text/plain">%(rules)s</script>
%(libs)s<script>
%(js)s
</script>
</body>
</html>
""" % {"desc": DESC, "build": build_id, "fonts": FONT_CSS, "base": BASE_CSS, "css": css, "content": cjson,
       "libs": "".join('<script src="%s"></script>\n' % u for u in libs), "js": js, "rules": RULES.replace("</", "<\\/").replace("<!--", "<\\!--")}
(OUT / "index.html").write_text(page)

# ---------- manifeste (installation sur l'écran d'accueil) ----------
manifest = {
    "name": "Antoine Prépa Performance", "short_name": "Prépa Perf", "lang": "fr", "dir": "ltr",
    "description": "Ton programme, tes séances et tes progrès au même endroit.",
    "start_url": "./", "scope": "./", "display": "standalone", "orientation": "portrait",
    "background_color": "#0d0d0c", "theme_color": "#0d0d0c", "categories": ["health", "fitness", "sports"],
    "icons": [{"src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
              {"src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
              {"src": "icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}],
}
(OUT / "manifest.webmanifest").write_text(json.dumps(manifest, ensure_ascii=False, indent=2))

# ---------- service worker : page toujours à jour en ligne, utilisable hors ligne ----------
core = ["./", "index.html", "config.js", "manifest.webmanifest", "icons/favicon.svg", "icons/icon-192.png", "icons/apple-touch-icon.png"]
core += ["vendor/" + n for n in VENDOR if n != "zxing.min.js"] + ["fonts/" + n for n in FONTS]
SW = """/* service worker — version %(build)s */
const V = "prepa-%(build)s";
const CORE = %(core)s;
self.addEventListener("install", (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin !== self.location.origin) return; /* Firebase, Open Food Facts : toujours le réseau */
  const fresh = r.mode === "navigate" || /\\/(index\\.html|config\\.js|ciqual\\.json|i18n_[a-z]+\\.json)?$/.test(u.pathname);
  if (fresh) {
    e.respondWith(fetch(r).then((res) => { if (res.ok) { const cp = res.clone(); caches.open(V).then((c) => c.put(r, cp)); } return res; })
      .catch(() => caches.match(r).then((m) => m || caches.match("index.html"))));
    return;
  }
  e.respondWith(caches.match(r).then((m) => m || fetch(r).then((res) => { if (res.ok) { const cp = res.clone(); caches.open(V).then((c) => c.put(r, cp)); } return res; })));
});
""" % {"build": build_id, "core": json.dumps(core)}
(OUT / "sw.js").write_text(SW)
# table Ciqual de l'ANSES : fichier à part, remis à jour chaque mois par le robot GitHub (.github/workflows/ciqual.yml)
# (une version plus récente déjà déposée par le robot n'est jamais remplacée par une plus ancienne)
_cq = OUT / "ciqual.json"
try:
    _old = json.loads(_cq.read_text(encoding="utf-8")) if _cq.exists() else {}
except Exception:
    _old = {}
if (str(_old.get("date") or ""), str(_old.get("v") or "")) > (str(CIQ.get("date") or ""), str(CIQ.get("v") or "")) and len(_old.get("f") or []) > 2000:
    print("ciqual.json : version plus récente du robot gardée (" + str(_old.get("v")) + " du " + str(_old.get("date")) + ")")
else:
    _cq.write_text(json.dumps(CIQ, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
# traductions anglaise et espagnole : fichiers chargés seulement quand la langue est choisie
from i18n_build import dictionaries
for _l, _d in dictionaries().items():
    (OUT / ("i18n_" + _l + ".json")).write_text(json.dumps(_d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
(OUT / ".nojekyll").write_text("")
(OUT / "404.html").write_text("""<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Antoine Prépa Performance</title>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0d0d0c;color:#f2eee6;font-family:sans-serif;text-align:center">
<p>Page introuvable.<br><a id="home" href="/" style="color:#d4ad3f">Retour à l'accueil</a></p>
<script>(function () { var s = location.pathname.split("/")[1]; var home = /github\\.io$/.test(location.hostname) && s ? "/" + s + "/" : "/";
document.getElementById("home").href = home; if (location.pathname !== home) location.replace(home); })();</script></body></html>""")

if not TEST:
    import re
    emails = re.findall(r'["\']([^"\'\s]+@[^"\'\s]+)["\']', (re.search(r"coachEmails\s*:\s*\[([^\]]*)\]", cfg.read_text()) or [None, ""])[1])
    emails = [e.lower() for e in emails] or ["ton-email@exemple.fr"]
    (OUT.parent / "firestore.rules").write_text(RULES.replace("['ton-email@exemple.fr']", "[" + ", ".join("'%s'" % e for e in emails) + "]"))
else:
    shutil.copy(ROOT / "test" / "fakefs.js", OUT / "fakefs.js")
    for f in ["photo_barcode.jpg", "photo_repas.jpg", "photo_etiquette.jpg"]:
        shutil.copy(ROOT / "test" / f, OUT / f)
size = len(page.encode()) // 1024
print(("TEST " if TEST else "") + "site ->", OUT, "| index.html", size, "Ko | build", build_id)

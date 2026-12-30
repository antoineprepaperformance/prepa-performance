"""Contenu de la méthode d'Antoine (version Claude, mock) : fiches « Technique » rugby (format de ses fiches terrain,
contact et sécurité, jamais dans la séance de la semaine), exercices de salle animés, recettes de saison et recettes
des fêtes et des grandes compétitions."""
import pathlib
HERE = str(pathlib.Path(__file__).resolve().parent)
import asyncio, subprocess, sys, time, os, json, datetime
from playwright.async_api import async_playwright
import ports
PORT = ports.libre(8772)
OUT = HERE + "/shots/contenu"; os.makedirs(OUT, exist_ok=True)
URL = f"http://localhost:{PORT}/index.html"
TODAY = datetime.date.today()
errs, res = [], {"ok": 0, "ko": 0}
def hook(page, tag):
    page.on("console", lambda m: errs.append(f"[{tag}] {m.type}: {m.text}") if m.type in ("error", "warning") and "Failed to load resource" not in m.text else None)
    page.on("pageerror", lambda e: errs.append(f"[{tag}] pageerror: {e}"))
def ok(cond, msg, extra=""):
    res["ok" if cond else "ko"] += 1
    print(("  OK  " if cond else "  FAIL ") + msg + ("" if cond else "  " + json.dumps(extra, ensure_ascii=False, default=str)[:400]))
async def btn(page, text, exact=False):
    await page.get_by_role("button", name=text, exact=exact).first.click(); await page.wait_for_timeout(250)
async def mdb_set(page, path, patch):
    await page.evaluate("([p, x]) => { const db = JSON.parse(localStorage.getItem('__mockdb') || '{}'); db[p] = { ...(db[p] || {}), ...x }; localStorage.setItem('__mockdb', JSON.stringify(db)); }", [path, patch])

NEW_SK_RUGBY = ["sk_pied_place", "sk_offload", "sk_passe_sol"]
NEW_SK_RUGBY2 = ["sk_pied_pression", "sk_touche_lancer", "sk_melee_placement"]
NEW_SK_FOOT = ["sk_foot_controle", "sk_foot_frappe", "sk_foot_une_deux"]
NEW_SK_FOOT2 = ["sk_foot_protection", "sk_foot_defense_1v1", "sk_foot_centre_reprise", "sk_foot_passe_longue", "sk_foot_interception", "sk_foot_remise_pression"]
NEW_SK_HAND = ["sk_hand_tir", "sk_hand_reception"]
NEW_SK_HAND2 = ["sk_hand_tir_appui", "sk_hand_duel", "sk_hand_repli", "sk_hand_passe_course", "sk_hand_feinte_passe", "sk_hand_genou"]
NEW_ARTICLES = ["rugby-echauffement-commotion", "hand-epaule-echauffement", "fetes-balance", "reprise-apres-fetes"]
NEW_SK_BASKET = ["sk_basket_tir", "sk_basket_closeout", "sk_basket_crossover"]
NEW_SK_RUGBY3 = ["sk_attaque_ligne", "sk_ligne_defense", "sk_reception_haute"]
NEW_SK_BASKET2 = ["sk_basket_rebond", "sk_basket_arret", "sk_basket_transition"]
NEW_REC_1229 = ["soupe_lentilles_poireaux", "pates_brocoli_poulet", "porridge_poire"]
NEW_EX = ["sdt_sumo", "trap_bar", "trap_bar_dyn", "good_morning", "floor_press", "dc_incline_barre", "rowing_pendlay", "rowing_tbar", "tractions_neutre",
          "tractions_serviette", "pompes_plio", "box_jump_assis", "mb_arriere", "mb_melee"]

async def run():
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)], cwd=HERE + "/test", stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(0.8)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            A = await b.new_context(viewport={"width": 1280, "height": 860}, color_scheme="dark")
            co = await A.new_page(); hook(co, "coach")
            await co.goto(URL + "?as=owner"); await co.evaluate("localStorage.clear()"); await co.reload(); await co.wait_for_timeout(800)

            # ---------- fiches technique (fonctions pures) ----------
            r = await co.evaluate("""() => {
              const sk = DRILLS.filter((d) => d.skill), rug = SPB.rugby;
              const weeks = []; for (const sp of ["rugby", "rugby7", "foot", "hand", "basket"]) for (let w = 1; w <= 60; w++) { const x = terrainOfWeek({ profile: { sportId: sp } }, w, (w - 1) % 4 + 1); weeks.push(x && x.d.id); }
              return { n: sk.length, ids: sk.map((d) => d.id), inRug: skillsFor(rug).length, nRug: sk.filter((d) => d.sports.includes("rugby")).length, nR7: sk.filter((d) => d.sports.includes("rugby7")).length,
                foot: skillsFor(SPB.foot).map((d) => d.id), hand: skillsFor(SPB.hand).map((d) => d.id), basket: skillsFor(SPB.basket).map((d) => d.id), inWeek: weeks.filter((id) => sk.some((d) => d.id === id)).length,
                noRef: sk.filter((d) => !d.refs.length || d.refs.some((r) => !SREFS[r])).map((d) => d.id),
                hardNoWarn: sk.filter((d) => contactHard(d) && !d.warn).map((d) => d.id), fiche: sk.filter((d) => !(d.obj && d.org && d.var && d.sc && d.steps.length >= 3 && d.cues.length >= 2)).map((d) => d.id),
                rugby7: skillsFor(SPB.rugby7).length, hard: sk.filter(contactHard).length }; }""")
            ok(r["nRug"] >= 16 and r["inRug"] == r["nRug"] and r["rugby7"] == r["nR7"] and r["nR7"] >= 15, "fiches technique rugby (XV et 7) : 13 + 3 du 3 novembre 2026", r)
            ok(set(NEW_SK_FOOT) <= set(r["foot"]) and set(NEW_SK_HAND) <= set(r["hand"]), "fiches technique football et handball (3 novembre 2026)", [r["foot"], r["hand"]])
            ok(set(NEW_SK_BASKET) <= set(r["basket"]), "fiches technique basket : tir en suspension, close-out, crossover (17 novembre 2026)", r["basket"])
            ok(set(NEW_SK_FOOT2) <= set(r["foot"]), "fiches technique football : protection, défense 1 contre 1, centre-volée, passe longue, interception, pressing (30 novembre 2026)", r["foot"])
            ok(set(NEW_SK_HAND2) <= set(r["hand"]), "lot n° 4 (7 décembre 2026) : 6 fiches handball (tir en appui, duel, repli, réception en course, feinte de passe, genou)", r["hand"])
            ok(all(i in r["ids"] for i in NEW_SK_RUGBY), "nouvelles fiches rugby : coup de pied placé, passe après contact, passe du sol", r["ids"])
            ok(all(i in r["ids"] for i in NEW_SK_RUGBY2), "lot n° 3 (30 novembre 2026) : jeu au pied de pression, lancer en touche, placement en mêlée", r["ids"])
            ok(set(NEW_SK_RUGBY3) <= set(r["ids"]) and all(i in r["ids"] for i in NEW_SK_RUGBY3), "lot du 29 décembre 2026 : 3 fiches rugby (attaquer la ligne, ligne défensive à trois, ballon haut)", r["ids"])
            ok(set(NEW_SK_BASKET2) <= set(r["basket"]), "lot du 29 décembre 2026 : 3 fiches basket (rebond, arrêt et pivot, contre-attaque)", r["basket"])
            r7 = await co.evaluate("""(ids) => ids.map((i) => { const d = DRILLS.find((x) => x.id === i) || {};
              return [i, d.contact, (d.refs || []).map((k) => (SREFS[k] || "").split(" ")[0]), !!(d.sc && d.sc.p && d.sc.p.length), (d.sports || []).includes("rugby7")]; })""", NEW_SK_RUGBY3 + NEW_SK_BASKET2)
            R7 = {x[0]: x for x in r7}
            ok(R7["sk_attaque_ligne"][2] == ["Wheeler", "den"] and R7["sk_ligne_defense"][2] == ["den", "Ortega"] and R7["sk_reception_haute"][2] == ["Ortega", "Olsen"]
               and R7["sk_basket_rebond"][2] == ["Gómez", "Stojanović"] and R7["sk_basket_arret"][2] == ["Emery", "Dos'Santos"] and R7["sk_basket_transition"][2] == ["Stojanović", "Struzik"],
               "lot du 29 décembre 2026 : chaque fiche cite ses études", r7)
            ok(all(x[3] for x in r7) and all(R7[i][4] for i in NEW_SK_RUGBY3), "lot du 29 décembre 2026 : un schéma par fiche, fiches rugby aussi au rugby à 7", r7)
            ok([R7[i][1] for i in NEW_SK_RUGBY3 + NEW_SK_BASKET2] == ["toucher", "toucher", "aucun", "toucher", "aucun", "aucun"], "lot du 29 décembre 2026 : niveaux de contact (toucher au plus)", r7)
            ok(not r["noRef"], "chaque fiche technique cite au moins une étude", r["noRef"])
            ok(r["inWeek"] == 0, "jamais de fiche technique tirée au sort pour la séance terrain de la semaine (rugby, football, handball, basket, 60 semaines)", r["inWeek"])
            ok(not r["hardNoWarn"] and r["hard"] >= 6, "chaque fiche avec contact porte son avertissement de sécurité", r)
            ok(not r["fiche"], "format des fiches d'Antoine : objectifs, organisation, consignes, points clés, variantes, schéma", r["fiche"])

            # ---------- exercices de salle animés ----------
            r = await co.evaluate("(ids) => ids.map((i) => [i, !!EXB[i], hasMotion(i, EXB[i]) && !!motionFor(i, EXB[i])])", NEW_EX)
            ok(all(x[1] and x[2] for x in r), "14 exercices de la méthode d'Antoine, chacun avec son animation", [x for x in r if not (x[1] and x[2])])

            # ---------- recettes de saison et des événements ----------
            r = await co.evaluate("""() => { const R = Object.fromEntries(RECETTES.map((x) => [x.id, x]));
              const ed = (d) => { const e = saisonActive(d); return e ? { ...e, date: d } : null; };
              const veg = { profile: {}, recettes: { prefs: { regime: "vegetarien" } } };
              return { veloute: [recSeason(R.veloute_potiron, "A"), recSeason(R.veloute_potiron, "P")], agneau: [recSeason(R.agneau_printemps, "A"), recSeason(R.agneau_printemps, "P")],
                fraises: [recSeason(R.fraises_skyr, "H"), recSeason(R.fraises_skyr, "E")], pates: recSeason(R.pates_match, "A"),
                hal: weekRecipeEd({ profile: {} }, null, "c1", ed("2026-10-25")).r.id, noel: weekRecipeEd({ profile: {} }, null, "c1", ed("2026-12-10")).r.id,
                paques: weekRecipeEd({ profile: {} }, null, "c1", ed("2027-03-20")).r.id, cdm_debut: weekRecipeEd({ profile: {} }, null, "c1", ed("2027-10-15")).th,
                cdm_fin: weekRecipeEd({ profile: {} }, null, "c1", ed("2027-11-10")).r.id, noel_veg: weekRecipeEd(veg, null, "c1", ed("2026-12-10")).r.id,
                nov: weekRecipeEd({ profile: {} }, null, "c1", null).th, saisons: Object.keys(CONTENT.RECSAISON).length }; }""")
            ok(r["veloute"] == [True, False] and r["agneau"] == [False, True] and r["fraises"] == [False, True] and r["pates"] is None, "saison des recettes (calendrier Manger Bouger)", r)
            r2 = await co.evaluate("""() => { const R = Object.fromEntries(RECETTES.map((x) => [x.id, x]));
              const ids = ["endives_jambon", "poulet_panais", "kiwis_noisettes"];
              return { ok: ids.map((i) => [i, !!R[i], R[i] ? recSeason(R[i], "A") : null, R[i] ? recSeason(R[i], "E") : null]),
                ciq: ["endive", "panais", "kiwi", "noisettes", "potiron", "poireau", "agneau", "clementine"].map((k) => [k, CONTENT.ING[k] && CONTENT.ING[k][7]]) }; }""")
            ok(all(x[1] and x[2] is True and x[3] is False for x in r2["ok"]), "3 recettes de novembre : de saison en automne, pas en été", r2["ok"])
            ok(all(isinstance(x[1], int) for x in r2["ciq"]), "ingrédients des recettes de saison reliés à la table Ciqual (code)", r2["ciq"])
            r3 = await co.evaluate("""() => { const R = Object.fromEntries(RECETTES.map((x) => [x.id, x]));
              const ids = ["salade_endives_poulet", "veloute_panais_noisettes"];
              return ids.map((i) => [i, !!R[i], R[i] ? recSeason(R[i], "A") : null, R[i] ? recSeason(R[i], "H") : null, R[i] ? recSeason(R[i], "E") : null]); }""")
            ok(all(x[1] and x[2] is True and x[3] is True and x[4] is False for x in r3), "2 recettes du 30 novembre 2026 : de saison en automne et en hiver, pas en été", r3)
            # Le cabillaud-poireaux reste de saison toute l'année (le poireau l'est, Manger Bouger) ; le chili au
            # potiron ne l'est qu'en été-automne-hiver, pas au printemps : c'est lui qui vérifie le calendrier.
            r4 = await co.evaluate("""() => { const R = Object.fromEntries(RECETTES.map((x) => [x.id, x]));
              const ids = ["cabillaud_poireaux", "chili_potiron"];
              return ids.map((i) => [i, !!R[i], R[i] ? recSeason(R[i], "H") : null, R[i] ? recSeason(R[i], "P") : null]); }""")
            ok(all(x[1] and x[2] is True for x in r4) and dict((x[0], x[3]) for x in r4)["chili_potiron"] is False,
               "2 recettes du 7 décembre 2026 : de saison en hiver, et le chili au potiron pas au printemps", r4)
            # Lot du 29 décembre 2026 : de saison en hiver ; le brocoli et la poire ne le sont pas au printemps.
            r8 = await co.evaluate("""(ids) => { const R = Object.fromEntries(RECETTES.map((x) => [x.id, x]));
              return ids.map((i) => [i, !!R[i], R[i] ? recSeason(R[i], "H") : null, R[i] ? recSeason(R[i], "P") : null, R[i] ? R[i].ing.every(([k]) => !!CONTENT.ING[k]) : false]); }""", NEW_REC_1229)
            R8 = {x[0]: x for x in r8}
            ok(all(x[1] and x[2] is True and x[4] for x in r8) and R8["pates_brocoli_poulet"][3] is False and R8["porridge_poire"][3] is False,
               "3 recettes du 29 décembre 2026 : de saison en hiver, brocoli et poire pas au printemps", r8)
            # ---------- article de la semaine ----------
            r5 = await co.evaluate("""(ids) => { const A = Object.fromEntries(ARTICLES.map((a) => [a.id, a]));
              return { all: ids.map((i) => [i, !!A[i], A[i] ? !!(A[i].refs || []).length : false]),
                sem: ["2026-12-06", "2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28", "2027-02-01"].map((d) => [d, (articleOfWeek(d) || {}).id]) }; }""", NEW_ARTICLES)
            ok(all(x[1] and x[2] for x in r5["all"]), "4 articles de décembre 2026, chacun avec sa source", r5["all"])
            ok([x[1] for x in r5["sem"]] == ["foot-muscu", "rugby-echauffement-commotion", "hand-epaule-echauffement", "fetes-balance", "reprise-apres-fetes", "reprise-apres-fetes"],
               "article de la semaine : le plus récent déjà commencé, jamais de trou", r5["sem"])
            # L'article des fêtes citait Helander/Wansink (N Engl J Med 2016) : Wansink a une faute scientifique
            # établie et 17 articles rétractés. Celui-ci ne l'est pas, mais la source a été remplacée par
            # Yanovski 2000 (NIH), dont les chiffres sont ceux écrits dans le texte. Test pour que ça le reste.
            r6 = await co.evaluate("""() => { const a = ARTICLES.find((x) => x.id === "fetes-balance") || {};
              return { refs: (a.refs || []).join(" "), texte: a.texte || "" }; }""")
            ok("Yanovski" in r6["refs"] and "2000;342(12):861-867" in r6["refs"]
               and "Wansink" not in r6["refs"],
               "article des fêtes : source Yanovski 2000, et plus aucune source rétractable", r6["refs"])
            ok("370 g" in r6["texte"] and "480 g" in r6["texte"] and "2,3 kg" in r6["texte"],
               "article des fêtes : les chiffres du texte sont ceux de l'étude citée", r6["texte"][:120])
            ok(r["hal"] == "veloute_potiron" and r["noel"] == "dinde_chataignes" and r["paques"] == "agneau_printemps", "recette du moment : Halloween, Noël, Pâques", r)
            ok(r["cdm_debut"] is False and r["cdm_fin"] == "pates_match", "grande compétition : pâtes de veille de match seulement la dernière semaine", r)
            ok(r["noel_veg"] != "dinde_chataignes" and r["nov"] is False, "client végétarien : pas de dinde à Noël ; hors événement, recette de saison", r)

            # ---------- bibliothèque du coach ----------
            await btn(co, "Programmes", exact=True); await co.wait_for_timeout(400)
            await co.select_option("#tl-sport", "rugby"); await co.wait_for_timeout(300)
            t = await co.inner_text("body")
            ok("fiches technique" in t and "jamais proposées d'office" in t, "coach : bibliothèque avec les fiches technique")

            # ---------- client rugby ----------
            await btn(co, "Codes & essais", exact=True)
            await co.get_by_role("radio", name="Offert").click(); await co.get_by_role("radio", name="Suivi", exact=True).click(); await co.get_by_role("radio", name="1 mois").click()
            await co.fill("#cd-code", "SKILL-TEST234"); await btn(co, "Créer le code"); await co.wait_for_timeout(300)
            c = await A.new_page(); hook(c, "client"); await c.set_viewport_size({"width": 390, "height": 844})
            await c.goto(URL + "?as=p1"); await c.wait_for_timeout(700)
            await btn(c, "Commencer mon inscription"); await c.fill("#ob-name", "Hugo Flanker"); await c.get_by_role("radio", name="Rugby à XV").click()
            await c.fill("#ob-by", "1998"); await c.fill("#ob-h", "184"); await c.fill("#ob-w", "95"); await btn(c, "Continuer")
            await c.get_by_role("radio", name="Régional", exact=True).click(); await c.get_by_role("radio", name="Plus de 2 ans", exact=True).click(); await btn(c, "Continuer")
            await c.locator("button.pcard").first.click(); await btn(c, "Continuer")
            for i in range(await c.locator(".yn").count()): await c.locator(".yn").nth(i).get_by_role("radio", name="Non").click()
            await btn(c, "Continuer"); await c.check("#ob-consent"); await btn(c, "Continuer vers mon accès"); await c.wait_for_timeout(600)
            await c.fill("#pu-code", "SKILL-TEST234"); await btn(c, "Appliquer", exact=True)
            await c.fill("#pu-start", TODAY.isoformat()); await c.check("#pu-cgv"); await btn(c, "Envoyer mon code à Antoine"); await c.wait_for_timeout(500)
            await co.bring_to_front(); await co.reload(); await co.wait_for_timeout(1000)
            await c.bring_to_front(); await c.goto(URL + "?as=p1&saison=2026-10-25"); await c.wait_for_timeout(1300)
            await c.locator(".tweek").get_by_role("button", name="Toutes les séances", exact=True).click(); await c.wait_for_timeout(500)
            tech = c.get_by_role("radio", name="Technique")
            ok(await tech.count() == 1, "écran terrain : onglet « Technique »")
            await tech.click(); await c.wait_for_timeout(300)
            n = await c.locator("button.tcard").count()
            ok(n >= 16, "écran terrain : les fiches technique du rugby", n)
            await c.locator("button.tcard", has_text="Plaquage de face").click(); await c.wait_for_timeout(600)
            t = await c.inner_text("body")
            ok("Contact au bouclier" in t and "Sécurité" in t and "Jamais seul" in t, "fiche : niveau de contact et consignes de sécurité", t[:300])
            ok(all(x in t for x in ("Objectifs", "Physique :", "Organisation", "Consignes", "Points clés", "Variantes et progression")), "fiche : objectifs, organisation, consignes, points clés, variantes")
            await c.screenshot(path=f"{OUT}/01_fiche_plaquage.png", full_page=True)
            # joueur mineur : uniquement avec son club
            await mdb_set(c, "clients/u_p1", {"birthYear": TODAY.year - 15})
            await c.goto(URL + "?as=p1"); await c.wait_for_timeout(1300)
            await c.locator(".tweek").get_by_role("button", name="Toutes les séances", exact=True).click(); await c.wait_for_timeout(500)
            await c.get_by_role("radio", name="Technique").click(); await c.wait_for_timeout(300)
            await c.locator("button.tcard", has_text="Déblayage").click(); await c.wait_for_timeout(600)
            t = await c.inner_text("body")
            ok("Seulement avec ton club" in t and "moins de 18 ans" in t, "joueur mineur : contact seulement à l'entraînement de son club")
            await c.get_by_role("button", name="Retour").first.click(); await c.wait_for_timeout(300)
            await c.locator("button.tcard", has_text="Passe vissée").click(); await c.wait_for_timeout(500)
            t = await c.inner_text("body")
            ok("Sans contact" in t and "Seulement avec ton club" not in t, "fiche sans contact : pas d'avertissement")
            await c.get_by_role("button", name="Retour").first.click(); await c.wait_for_timeout(300)
            await c.locator("button.tcard", has_text="Placement et engagement en mêlée").click(); await c.wait_for_timeout(600)
            t = await c.inner_text("body")
            ok("Preatoni" in t and "Seulement avec ton club" in t, "fiche mêlée (lot n° 3) : étude citée, mineur réservé au club", t[:300])
            await mdb_set(c, "clients/u_p1", {"birthYear": 1998})
            await c.goto(URL + "?as=p1"); await c.wait_for_timeout(1300)
            await c.locator(".tweek").get_by_role("button", name="Toutes les séances", exact=True).click(); await c.wait_for_timeout(500)
            await c.get_by_role("radio", name="Technique").click(); await c.wait_for_timeout(300)
            await c.locator("button.tcard", has_text="Lancer en touche").click(); await c.wait_for_timeout(600)
            t = await c.inner_text("body")
            ok("Sayers" in t and "Sans contact" in t, "fiche lancer en touche (lot n° 3) : étude citée, sans contact", t[:300])
            await c.get_by_role("button", name="Retour").first.click(); await c.wait_for_timeout(300)
            await c.locator("button.tcard", has_text="Jeu au pied de pression").click(); await c.wait_for_timeout(600)
            t = await c.inner_text("body")
            ok("Lazarczuk" in t and "Sans contact" in t, "fiche jeu au pied de pression (lot n° 3) : étude citée, sans contact", t[:300])
            # nouvelle fiche rugby (coup de pied placé), puis un client footballeur : ses fiches technique
            await c.goto(URL + "?as=p1"); await c.wait_for_timeout(1300)
            await c.locator(".tweek").get_by_role("button", name="Toutes les séances", exact=True).click(); await c.wait_for_timeout(500)
            await c.get_by_role("radio", name="Technique").click(); await c.wait_for_timeout(300)
            await c.locator("button.tcard", has_text="Coup de pied placé").click(); await c.wait_for_timeout(600)
            t = await c.inner_text("body")
            ok("Bezodis" in t and "Routine" in t and "Sans contact" in t, "fiche coup de pied placé : étude citée, schéma, sans contact")
            await c.screenshot(path=f"{OUT}/03_fiche_pied_place.png", full_page=True)
            await mdb_set(c, "clients/u_p1", {"sportId": "foot", "sport": "Football"})
            await c.goto(URL + "?as=p1"); await c.wait_for_timeout(1300)
            await c.locator(".tweek").get_by_role("button", name="Toutes les séances", exact=True).click(); await c.wait_for_timeout(500)
            await c.get_by_role("radio", name="Technique").click(); await c.wait_for_timeout(300)
            n = await c.locator("button.tcard").count()
            ok(n >= 9, "client footballeur : ses fiches technique (dont les 6 du 30 novembre 2026)", n)
            await c.locator("button.tcard", has_text="Contrôle orienté").click(); await c.wait_for_timeout(600)
            t = await c.inner_text("body")
            ok("McGuckian" in t and "Points clés" in t, "fiche contrôle orienté : étude citée et points clés")
            await c.screenshot(path=f"{OUT}/04_fiche_controle.png", full_page=True)
            await c.get_by_role("button", name="Retour").first.click(); await c.wait_for_timeout(300)
            await c.locator("button.tcard", has_text="Position défensive et pas chassés").click(); await c.wait_for_timeout(600)
            t = await c.inner_text("body")
            ok("Dos'Santos" in t and "Toucher" in t, "fiche défense 1 contre 1 : étude citée, contact « toucher »", t[:300])
            await c.get_by_role("button", name="Retour").first.click(); await c.wait_for_timeout(300)
            await c.locator("button.tcard", has_text="Presser immédiatement").click(); await c.wait_for_timeout(600)
            t = await c.inner_text("body")
            ok("Stølen" in t and "Sans contact" in t, "fiche pressing : étude citée, sans contact", t[:300])
            # client basketteur : ses fiches technique (17 novembre 2026)
            await mdb_set(c, "clients/u_p1", {"sportId": "basket", "sport": "Basket-ball"})
            await c.goto(URL + "?as=p1"); await c.wait_for_timeout(1300)
            await c.locator(".tweek").get_by_role("button", name="Toutes les séances", exact=True).click(); await c.wait_for_timeout(500)
            await c.get_by_role("radio", name="Technique").click(); await c.wait_for_timeout(300)
            n = await c.locator("button.tcard").count()
            ok(n >= 3, "client basketteur : ses fiches technique", n)
            await c.locator("button.tcard", has_text="Tir en suspension").click(); await c.wait_for_timeout(600)
            t = await c.inner_text("body")
            ok("Struzik" in t and "Points clés" in t, "fiche tir en suspension : étude citée et points clés")
            await c.screenshot(path=f"{OUT}/05_fiche_tir_basket.png", full_page=True)
            await c.get_by_role("button", name="Retour").first.click(); await c.wait_for_timeout(300)
            await c.locator("button.tcard", has_text="Changement de direction en dribble").click(); await c.wait_for_timeout(600)
            t = await c.inner_text("body")
            ok("Dos'Santos" in t and "Sans contact" in t, "fiche crossover : étude citée, sans contact")
            await c.get_by_role("button", name="Retour").first.click(); await c.wait_for_timeout(300)
            await c.locator("button.tcard", has_text="Rebond défensif").click(); await c.wait_for_timeout(600)
            t = await c.inner_text("body")
            ok("Gómez" in t and "Toucher" in t and "Points clés" in t, "fiche rebond défensif (29 décembre 2026) : étude citée, contact « toucher »", t[:300])
            await c.screenshot(path=f"{OUT}/06_fiche_rebond.png", full_page=True)
            await mdb_set(c, "clients/u_p1", {"sportId": "rugby", "sport": "Rugby à XV"})
            await c.goto(URL + "?as=p1"); await c.wait_for_timeout(1300)
            await c.locator(".tweek").get_by_role("button", name="Toutes les séances", exact=True).click(); await c.wait_for_timeout(500)
            await c.get_by_role("radio", name="Technique").click(); await c.wait_for_timeout(300)
            await c.locator("button.tcard", has_text="Réception du ballon haut").click(); await c.wait_for_timeout(600)
            t = await c.inner_text("body")
            ok("Ortega" in t and "Sans contact" in t, "fiche ballon haut (29 décembre 2026) : étude citée, sans contact", t[:300])

            # ---------- recettes de saison côté client ----------
            await c.goto(URL + "?as=p1&saison=2026-10-25"); await c.wait_for_timeout(1300)
            await c.locator("nav.tabbar button", has_text="Nutrition").click(); await c.wait_for_timeout(400)
            await c.get_by_role("radio", name="Recettes").first.click(); await c.wait_for_timeout(400)
            wk = c.locator(".rcard.week")
            wt = " ".join((await wk.inner_text()).split()) if await wk.count() else ""
            ok("halloween" in wt.lower() and "Velouté de potiron" in wt, "recette du moment pendant Halloween", wt)
            await c.locator("button.chipbtn", has_text="De saison").click(); await c.wait_for_timeout(300)
            names = await c.locator(".rgrid .rcard b").all_inner_texts()
            ok(any("Velouté de potiron" in x for x in names) and not any("Fraises" in x for x in names) and "Manger Bouger" in await c.inner_text("body"), "filtre « De saison » en automne (sans les fraises)", names[:12])
            await c.screenshot(path=f"{OUT}/02_recettes_saison.png")
            await c.goto(URL + "?as=p1&saison=2027-06-20"); await c.wait_for_timeout(1300)
            await c.locator("nav.tabbar button", has_text="Nutrition").click(); await c.wait_for_timeout(400)
            await c.get_by_role("radio", name="Recettes").first.click(); await c.wait_for_timeout(400)
            await c.locator("button.chipbtn", has_text="De saison").click(); await c.wait_for_timeout(300)
            names = await c.locator(".rgrid .rcard b").all_inner_texts()
            ok(any("Fraises" in x for x in names) and not any("Clémentines" in x for x in names), "filtre « De saison » en été (fraises, pas de clémentines)", names[:12])
            await b.close()
    finally:
        srv.terminate()
    bad = [e for e in errs if "pageerror" in e or "error:" in e]
    ok(not bad, "aucune erreur dans la console", bad[:5])
    print(f"{res['ok']} OK, {res['ko']} échecs")
    sys.exit(1 if res["ko"] else 0)

asyncio.run(run())

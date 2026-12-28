"""Site : formule Nutrition seule (7 décembre 2026) — grille et lien Stripe dans l'espace coach, carte Autonomie à trois niveaux
sur la page d'accueil (« Dès 5,90 € la nutrition seule, 12,90 € avec le programme »), commande (objectif au lieu du programme, 5,90 €), paiement par
le relais accepté par les règles, puis l'application en suivi « nutrition seulement » : pas d'onglet Programme ni de séance,
modules non modifiables, pas de coach IA ni de messagerie ; CGV à jour."""
import pathlib
HERE = str(pathlib.Path(__file__).resolve().parent)
import asyncio, datetime, json, os, urllib.parse, urllib.request
from playwright.async_api import async_playwright

URL = "http://127.0.0.1:8123/index.html"
EMU = "http://127.0.0.1:9099"
OUT = HERE + "/shots/nut"
os.makedirs(OUT, exist_ok=True)
for f in os.listdir(OUT): os.remove(os.path.join(OUT, f))
errs, fails, oks = [], [], []
n = [0]
PW = "motdepasse123"
TODAY = datetime.date.today()

def hook(page, tag):
    page.on("console", lambda m: errs.append(f"[{tag}] {m.type}: {m.text[:300]}") if m.type in ("error", "warning") and "Failed to load resource" not in m.text and "Activation du paiement" not in m.text else None)
    page.on("pageerror", lambda e: errs.append(f"[{tag}] pageerror: {e}"))
def ok(c, label, info=None):
    (oks if c else fails).append(label); print(("  OK  " if c else "  FAIL ") + label + ("" if c or info is None else "  " + json.dumps(info, ensure_ascii=False, default=str)[:700]))
async def shot(page, name, full=True):
    n[0] += 1; await page.wait_for_timeout(300); await page.screenshot(path=f"{OUT}/{n[0]:02d}_{name}.png", full_page=full)
async def btn(page, text, exact=False, nth=0):
    await page.get_by_role("button", name=text, exact=exact).nth(nth).click(); await page.wait_for_timeout(250)
async def has(page, text, timeout=4000):
    try: await page.get_by_text(text).first.wait_for(timeout=timeout); return True
    except Exception: return False
def emu(path, method="GET"):
    req = urllib.request.Request(EMU + path, method=method, headers={"Authorization": "Bearer owner"})
    with urllib.request.urlopen(req) as r:
        b = r.read(); return json.loads(b) if b else {}
async def ev(page, js): return await page.evaluate(js)
async def db(page, path): return await page.evaluate(f"window.__fakefs.load()[{json.dumps(path)}]")
async def signup(page, email):
    await page.goto(URL)
    await btn(page, "Créer mon compte", exact=True)
    await page.fill("#au-e", email); await page.fill("#au-p", PW)
    await page.locator(".modal").get_by_role("button", name="Créer mon compte").click()
    await page.wait_for_timeout(1200)
async def onboard(page, name, sport, compet, xp, prog, by="1994"):
    await btn(page, "Commencer mon inscription")
    await page.fill("#ob-name", name); await page.fill("#ob-h", "168"); await page.fill("#ob-w", "70"); await page.fill("#ob-sport", sport); await page.fill("#ob-by", by)
    await btn(page, "Continuer")
    await page.get_by_role("radio", name=compet, exact=True).click(); await page.get_by_role("radio", name=xp, exact=True).click()
    await btn(page, "Continuer")
    await page.locator("button.pcard", has_text=prog).click(); await btn(page, "Continuer")
    for i in range(await page.locator(".yn").count()):
        await page.locator(".yn").nth(i).get_by_role("radio", name="Non").click()
    await btn(page, "Continuer")
    await page.check("#ob-consent")
    await btn(page, "Continuer vers mon accès"); await page.wait_for_timeout(800)
async def uid_of(page): return await page.evaluate("firebase.auth().currentUser.uid")
def now_iso(): return datetime.datetime.now(datetime.timezone.utc).isoformat().replace("+00:00", "Z")

async def run():
    emu("/emulator/v1/projects/demo-prepa/accounts", "DELETE")
    async with async_playwright() as p:
        b = await p.chromium.launch()
        A = await b.new_context(viewport={"width": 1280, "height": 860}, color_scheme="dark")
        stripe_urls = []
        async def stripe_route(route):
            stripe_urls.append(route.request.url)
            await route.fulfill(status=200, content_type="text/html", body="<html><body><h1>Stripe (simulé)</h1></body></html>")
        await A.route("https://buy.stripe.com/**", stripe_route)
        await A.add_init_script("window.__RELAY_UID = 'relais-test';")
        relay_pay = lambda pg, pid, d: ev(pg, f"window.__fakefs.relayCreate('payments/{pid}', {json.dumps(d)})")

        # ---------- coach : prix et lien Stripe de la Nutrition seule ----------
        co = await A.new_page(); hook(co, "coach")
        await co.goto(URL); await co.evaluate("window.__fakefs.reset()")
        await signup(co, "coach@test.fr")
        link = [c for c in emu("/emulator/v1/projects/demo-prepa/oobCodes")["oobCodes"] if c["email"] == "coach@test.fr"][-1]["oobLink"]
        urllib.request.urlopen(link).read()
        await btn(co, "J'ai confirmé mon adresse")
        ok(await has(co, "Bonjour", 8000), "coach connecté")
        await btn(co, "Offres & réglages", exact=True); await co.locator("#reg-sec button", has_text="Tout").click()
        grid = {k: await co.input_value("#pr-" + k) for k in ["nut0", "nut1", "nut2", "nut3", "auto0"]}
        ok(grid == {"nut0": "5.9", "nut1": "15", "nut2": "27", "nut3": "49", "auto0": "12.9"}, "grille : Nutrition seule 5,90 / 15 / 27 / 49 €, Autonomie inchangée", grid)
        ok(await co.locator("#pl-nut4").count() == 1 and await co.locator("#pl-nut52").count() == 1, "liens Stripe : une ligne Nutrition seule (1 à 12 mois)")
        ok(await co.locator("#aq-nut-q").count() == 0 and not await has(co, "Nutrition seule : 0 question", 800), "coach IA : pas de limite à régler pour la Nutrition seule (sans coach IA)")
        await co.get_by_role("radio", name="Automatique (relais installé)").click()
        await co.fill("#pl-nut4", "https://buy.stripe.com/test_nut4")
        for k, v in [("siret", "123 456 789 00012"), ("adresse", "12 rue du Stade, 33270 Floirac"), ("email", "contact@antoine-prepa.fr"), ("telephone", "06 12 34 56 78"),
                     ("cartePro", "03312ED0123"), ("assurance", "Assureur Test, contrat 123"), ("mediateur", "Médiateur Test, 1 rue de Paris")]:
            await co.fill("#lg-" + k, v)
        await co.get_by_role("button", name="Enregistrer", exact=True).first.click(); await co.wait_for_timeout(600)
        st = await db(co, "settings/app")
        ok(st and st["tarifs"]["nut"]["4"] == 5.9 and st["tarifs"]["nut"]["52"] == 49 and st["pay"]["links"]["nut_4"].endswith("test_nut4"), "réglages : prix et lien de la Nutrition seule enregistrés", st and [st.get("tarifs"), st.get("pay")])

        # ---------- page d'accueil ----------
        V = await b.new_context(viewport={"width": 390, "height": 844}); await V.add_init_script("window.__RELAY_UID = 'relais-test';")
        vis = await V.new_page(); hook(vis, "visiteur")
        await vis.goto(URL); await vis.wait_for_timeout(800)
        await ev(vis, "(d => { const s = window.__fakefs.load(); s['settings/app'] = d; window.__fakefs.save(s); })(" + json.dumps(st) + ")")
        await vis.reload(); await vis.wait_for_timeout(1500)
        card = vis.locator(".l-auto")
        subs = await card.locator(".l-sub > b").all_inner_texts()
        ok(subs == ["Programme + nutrition", "Avec le coach IA", "Nutrition seule"], "accueil : carte Autonomie à trois niveaux, la Nutrition seule en dernier", subs)
        ok(await card.get_by_text("5,90 €").count() > 0 and await card.get_by_text("soit 4,08 €/mois").count() > 0, "accueil : Nutrition seule à 5,90 €, 49 € les 12 mois (soit 4,08 €/mois)")
        hero = await vis.locator(".l-hero").inner_text()
        hero = hero.replace("\xa0", " ")
        ok("Dès 5,90 € la nutrition seule, 12,90 € avec le programme" in hero, "accueil : le prix le plus bas d'abord, avec ce qu'il achète, et le prix d'un programme à côté", hero[-240:])
        await card.scroll_into_view_if_needed(); await shot(vis, "accueil_autonomie")
        await vis.goto(URL + "?v=2#cgv"); await vis.wait_for_timeout(1500)
        ok(await has(vis, "Nutrition seule (la partie nutrition d'Autonomie") and await has(vis, "pas un suivi diététique ni un avis médical") and await has(vis, "Version du 7 déc. 2026"), "CGV : Nutrition seule décrite, repères généraux, nouvelle version")

        # ---------- client N : Nutrition seule 1 mois ----------
        cn = await A.new_page(); hook(cn, "N"); await cn.set_viewport_size({"width": 390, "height": 844})
        await signup(cn, "nina@test.fr"); await onboard(cn, "Nina Nutri", "Rugby", "Régional", "6 mois à 2 ans", "Perte de poids")
        uN = await uid_of(cn)
        await cn.get_by_role("radio", name="Nutrition seule", exact=True).click(); await cn.get_by_role("radio", name="1 mois").click(); await cn.wait_for_timeout(200)
        ok(await has(cn, "Ton objectif") and await has(cn, "Nutrition seule : pas de séance d'entraînement. Ton objectif sert à régler tes repères de nutrition."), "commande : le programme devient l'objectif, sans vérification d'entraînement")
        ok(await cn.locator("#pu-comp").count() == 0, "commande : pas de date de compétition à donner")
        await cn.fill("#pu-start", TODAY.isoformat())
        await cn.check("#pu-cgv")
        if await cn.locator("#pu-early").count(): await cn.check("#pu-early")
        ok(await has(cn, "Commander avec obligation de paiement · 5,90 €"), "commande : 5,90 €, au centime")
        await shot(cn, "commande_nutrition_seule")
        async with cn.expect_navigation(url="**buy.stripe.com**", timeout=8000):
            await cn.get_by_role("button", name="Commander avec obligation de paiement").first.click()
        ref = urllib.parse.parse_qs(urllib.parse.urlparse(stripe_urls[-1]).query).get("client_reference_id", [""])[0].split("__")
        ok(ref[0] == uN and ref[1] == "nut" and ref[2] == "4" and "test_nut4" in stripe_urls[-1], "Stripe : lien Nutrition seule 1 mois", ref)
        await relay_pay(co, "cs_N1", {"uid": uN, "offer": "nut", "weeks": 4, "orderId": ref[3], "amount": 590, "expected": 590, "currency": "eur", "ok": True, "used": False, "at": now_iso()})
        await cn.goto(URL + "?paiement=ok&session_id=cs_N1")
        ok(await has(cn, "ton suivi nutrition de la semaine", 10000), "paiement : accès activé, page du jour en suivi nutrition")
        pN = await db(cn, f"plans/{uN}")
        ok(pN and pN["offer"] == "nut" and pN["status"] == "active", "plan Nutrition seule enregistré (règles d'accès)", pN)
        ok(await has(cn, "Formule Nutrition seule : tes repères, tes repas et tes bilans sont ici."), "page du jour : la formule est nommée, avec le passage à Autonomie")
        ok(not await has(cn, "prochaine séance", 800), "page du jour : aucune séance d'entraînement")
        nav = await cn.locator("nav").last.inner_text()
        ok("Programme" not in nav and "Nutrition" in nav, "onglets : Nutrition, pas de Programme", nav)
        await shot(cn, "jour_nutrition_seule")
        await cn.get_by_role("button", name="Nutrition").first.click(); await cn.wait_for_timeout(500)
        ok(not await has(cn, "La nutrition est incluse dans le Lite + Nutrition", 800), "nutrition ouverte")
        await shot(cn, "nutrition")
        await btn(cn, "Mon profil"); await cn.wait_for_timeout(500)
        ok(await has(cn, "Nutrition seulement") and await has(cn, "Formule Nutrition seule : pour ajouter des séances, passe à la formule Autonomie."), "profil : suivi nutrition seulement, changement par la formule")
        ok(await cn.locator("#rg-programme").get_by_role("button", name="Modifier").count() == 0, "profil : les modules ne se modifient pas en Nutrition seule")
        await shot(cn, "profil_nutrition_seule")
        js = await ev(cn, "[noAI({ offer: 'nut' }), offerAuto('nut'), offerNut({ offer: 'nut' }), offerNut({ offer: 'auto' }), aiQuota({}, 'nut').q, msgOpen({}, { offer: 'nut' }), trainOn(modsOf(profPlan({ modules: { muscu: true, cardio: true, nutrition: true } }, { offer: 'nut' })))]")
        ok(js == [True, True, True, False, 0, False, False], "Nutrition seule : sans coach IA, sans messagerie, sans séance même si le profil en demande", js)
        fraud = await ev(cn, """(async () => { const db = firebase.firestore(); const me = firebase.auth().currentUser.uid; try { await db.doc('plans/' + me).update({ offer: 'auto' }); return 'ok'; } catch (e) { return e.code; } })()""")
        ok(fraud == "permission-denied", "règles : le client ne passe pas seul de la Nutrition seule à Autonomie", fraud)

        st2 = [await ev(pg, "window.__fsStats.errors") for pg in [co, cn]]
        ok(not any(st2), "aucune erreur de base de données", st2)
        await b.close()
    print("\n%d OK, %d échecs" % (len(oks), len(fails)))
    for f in fails: print("ÉCHEC :", f)
    print("\n".join(errs[:60]) or "aucune erreur console")
    raise SystemExit(1 if fails or errs else 0)
asyncio.run(run())

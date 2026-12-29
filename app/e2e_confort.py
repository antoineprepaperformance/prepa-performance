"""Confort (28 decembre 2026, src/41_confort.js) : une seance commencee n'est jamais perdue, les series se cochent
et lancent la recuperation prescrite, la page du jour met la seance en premier ; cote coach, la navigation au
telephone et les reglages en onglets.

Verifie surtout ce qui ne doit PAS arriver : une saisie perdue, une coche qui partirait dans la base, un reglage
qui aurait disparu dans le decoupage en onglets, ou des reglages quittes sans avertissement."""
import pathlib
HERE = str(pathlib.Path(__file__).resolve().parent)
import asyncio, datetime, json, os, subprocess, sys, time
from playwright.async_api import async_playwright
import ports
PORT = ports.libre(8931)
URL = f"http://localhost:{PORT}/index.html"
OUT = HERE + "/shots/confort"; os.makedirs(OUT, exist_ok=True)
for f in os.listdir(OUT): os.remove(os.path.join(OUT, f))
errs = []; res = {"ok": 0, "ko": 0}
TODAY = datetime.date.today()
LUNDI = (TODAY - datetime.timedelta(days=TODAY.weekday())).isoformat()


def hook(page, tag):
    page.on("console", lambda m: errs.append(f"[{tag}] {m.type}: {m.text[:300]}") if m.type in ("error", "warning") and "Failed to load resource" not in m.text else None)
    page.on("pageerror", lambda e: errs.append(f"[{tag}] pageerror: {e}"))


def ok(cond, msg, extra=""):
    res["ok" if cond else "ko"] += 1
    print(("  OK  " if cond else "  FAIL ") + msg + ("" if cond else "  " + json.dumps(extra, ensure_ascii=False, default=str)[:400]))


BASE = """(l) => {
  const db = {};
  for (const u of ['p1', 'p2']) {
    db['clients/u_' + u] = { name: 'Client ' + u, sex: 'H', height: 180, weight: 80, birthYear: 1995 };
    db['plans/u_' + u] = { programId: 'force', offer: 'suivi2', weeks: 12, start: l, equipment: 'salle', status: 'active', niveau: 'sportif', extra: [], message: 'Bienvenue.', cycle: 1, validatedAt: '2026-11-01T00:00:00.000Z', reviewedAt: '2026-11-01T00:00:00.000Z' };
  }
  localStorage.setItem('__mockdb', JSON.stringify(db)); localStorage.setItem('today_tout', '1');
}"""
LOGS = "() => Object.entries(JSON.parse(localStorage.getItem('__mockdb'))).filter(([k]) => k.startsWith('clients/u_p1/logs/')).map(([k, v]) => v)"
BR = "() => Object.keys(JSON.parse(localStorage.getItem('brouillons_v1') || '{}'))"


async def run():
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)], cwd=HERE + "/test", stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(0.8)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            A = await b.new_context(viewport={"width": 390, "height": 844}, color_scheme="dark")
            c = await A.new_page(); hook(c, "client")
            await c.goto(URL + "?as=p1"); await c.evaluate("localStorage.clear()"); await c.evaluate(BASE, LUNDI)
            await c.reload(); await c.wait_for_timeout(1500)

            # ---------- durees de recuperation : jamais un minuteur invente ----------
            r = await c.evaluate("""() => ['3 min', '2-3 min', '75 à 90 s', '2 à 3 min, récupération complète', '1 min 30', '1,5 min', '60 s', 'retour en marchant', "20 m d'élan + 10 m lancés", '2 × 20 m de chaque', '', null].map(restSecs)""")
            ok(r == [180, 180, 90, 180, 90, 90, 60, None, None, None, None, None], "récupération lue dans la prescription : borne haute, et rien quand ce n'est pas une durée", r)

            # ---------- page du jour : la seance d'abord ----------
            y = await c.evaluate("""() => { const t = (s) => { const e = document.querySelector(s); return e ? e.getBoundingClientRect().top + scrollY : null; };
              return { seance: t('button.next'), saison: t('section.saison'), avant: !!(document.querySelector('[data-block=week]').compareDocumentPosition(document.querySelector('[data-block=article]')) & 4), bas: document.querySelector('.next-go').getBoundingClientRect().bottom }; }""")
            ok(y["bas"] < 844 - 62, "« Commencer » est visible sans défiler, au-dessus de la barre du bas", y)
            ok(y["saison"] is None or y["seance"] < y["saison"], "la séance passe avant le thème de saison", y)
            ok(y["avant"], "la semaine passe avant l'article", y)
            ok(await c.locator(".next-go").inner_text() == "COMMENCER" or (await c.locator(".next-go").inner_text()).lower() == "commencer", "rien de commencé : « Commencer »")

            # ---------- ouvrir pour lire ne cree pas de reprise ----------
            await c.locator("button.next").click(); await c.wait_for_timeout(500)
            await c.locator("button.back").click(); await c.wait_for_timeout(400)
            ok(await c.evaluate(BR) == [] and (await c.locator(".next-go").inner_text()).lower() == "commencer", "séance seulement lue : rien n'est gardé")

            # ---------- saisie, retour, rechargement : rien n'est perdu ----------
            await c.locator("button.next").click(); await c.wait_for_timeout(500)
            i = await c.evaluate("() => [...document.querySelectorAll('.exlist > li')].findIndex((x) => x.querySelector('.sets'))")
            await c.fill(f"#kg-{i}-0", "77,5"); await c.fill(f"#kg-{i}-1", "80")
            ex = c.locator(".exlist > li").nth(i)
            await ex.locator(".set-ok").nth(0).click(); await c.wait_for_timeout(700)
            bar = await c.locator(".sbar").inner_text()
            ok("Récupération" in bar and ":" in bar, "série cochée : la récupération prescrite démarre", bar)
            t1 = await c.locator(".sbar-t b").inner_text(); await c.wait_for_timeout(1300); t2 = await c.locator(".sbar-t b").inner_text()
            ok(t1 != t2, "le décompte avance", [t1, t2])
            await c.screenshot(path=f"{OUT}/01_recup.png")
            await c.locator(".sbar-b button", has_text="+30 s").click(); await c.wait_for_timeout(300)
            sec = lambda s: int(s.split(":")[0]) * 60 + int(s.split(":")[1])
            t3 = await c.locator(".sbar-t b").inner_text()
            ok(sec(t3) > sec(t2) + 25, "+30 s rallonge la récupération", [t2, t3])
            await c.locator(".sbar-b button", has_text="Passer").click(); await c.wait_for_timeout(300)
            ok("exercices faits" in await c.locator(".sbar").inner_text(), "« Passer » rend la main à l'avancement")
            await c.locator("#rpe button", has_text="7").first.click()
            await c.fill("#comment", "Bonne séance")
            await c.locator("button.back").click(); await c.wait_for_timeout(500)
            ok((await c.locator(".next-go").inner_text()).lower() == "reprendre", "retour en arrière : le bouton propose de reprendre", await c.locator(".next-go").inner_text())
            ok("gardée sur cet appareil" in await c.inner_text("body"), "et le client est prévenu que sa saisie est gardée")
            await c.reload(); await c.wait_for_timeout(1500)
            await c.locator("button.next").click(); await c.wait_for_timeout(500)
            v = [await c.input_value(f"#kg-{i}-0"), await c.input_value(f"#kg-{i}-1"), await c.input_value("#comment"), await c.locator(".set-ok[aria-pressed=true]").count(), await c.locator("#rpe button.on").inner_text()]
            ok(v == ["77,5", "80", "Bonne séance", 1, "7"], "page rechargée (onglet fermé par le téléphone) : charges, coche, effort et commentaire sont là", v)
            ok("Séance reprise" in await c.inner_text(".player"), "la séance dit qu'elle est reprise")

            # ---------- un autre compte sur le meme telephone ne voit rien ----------
            d = await A.new_page(); hook(d, "client2")
            await d.goto(URL + "?as=p2"); await d.wait_for_timeout(1500)
            ok((await d.locator(".next-go").inner_text()).lower() == "commencer", "autre compte sur le même appareil : la saisie du premier ne lui est pas proposée")
            await d.close()

            # ---------- toutes les series cochees, puis enregistrement ----------
            n = await c.locator(".set-ok").count()
            for k in range(n):
                s = c.locator(".set-ok").nth(k)
                if await s.get_attribute("aria-pressed") != "true": await s.click()
            for k in range(await c.locator("button.donebtn").count()):
                x = c.locator("button.donebtn").nth(k)
                if await x.get_attribute("aria-pressed") != "true": await x.click()
            await c.wait_for_timeout(300)
            if await c.locator(".sbar.on").count(): await c.locator(".sbar-b button", has_text="Passer").click()
            await c.wait_for_timeout(200)
            bar = await c.locator(".sbar").inner_text(); tot = await c.locator(".exlist > li").count()
            ok(f"{tot} / {tot}" in bar and "Terminer" in bar, "tout est coché : la barre propose de terminer", bar)
            await c.get_by_role("button", name="Enregistrer la séance").click(); await c.wait_for_timeout(800)
            logs = await c.evaluate(LOGS)
            ok(len(logs) == 1 and logs[0]["items"][i]["sets"][0] == {"kg": 77.5, "reps": logs[0]["items"][i]["sets"][0]["reps"]}, "séance enregistrée, sous la même forme qu'avant (aucune coche dans la base)", logs[0]["items"][i] if logs else None)
            ok(await c.evaluate(BR) == [], "la saisie gardée sur l'appareil est effacée")
            # relire une seance enregistree : pas de barre ni de coches
            await c.locator(".srow.done").first.click(); await c.wait_for_timeout(500)
            ok(await c.locator(".sbar").count() == 0 and await c.locator(".set-ok").count() == 0, "séance déjà enregistrée : écran de relecture, sans coches ni minuteur")
            await c.locator("button.back").click(); await c.wait_for_timeout(300)

            # ---------- une saisie trop vieille s'efface ----------
            await c.evaluate("localStorage.setItem('brouillons_v1', JSON.stringify({ vieux: { at: Date.now() - 37 * 3600000 } }))")
            await c.reload(); await c.wait_for_timeout(1300)
            ok(await c.evaluate("localStorage.getItem('brouillons_v1')") is None, "au-delà de 36 heures, la saisie abandonnée est effacée")

            # ---------- bilan : changer d'onglet n'efface plus ----------
            await c.locator("nav.tabbar button", has_text="Bilan").click(); await c.wait_for_timeout(300)
            await c.locator("#ck-sommeil button", has_text="4").first.click(); await c.locator("textarea[id^=ck-]").first.fill("Squat propre")
            await c.locator("nav.tabbar button", has_text="Nutrition").click(); await c.wait_for_timeout(300)
            await c.locator("nav.tabbar button", has_text="Bilan").click(); await c.wait_for_timeout(300)
            ok(await c.locator("textarea[id^=ck-]").first.input_value() == "Squat propre" and await c.locator("#ck-sommeil button.on").inner_text() == "4", "bilan commencé : retrouvé après un changement d'onglet")
            await c.get_by_role("button", name="Envoyer mon bilan").click(); await c.wait_for_timeout(600)
            ok(await c.evaluate(BR) == [], "bilan envoyé : plus rien sur l'appareil")

            # ---------- profil : la liste des reglages ----------
            await c.get_by_role("button", name="Mon profil").click(); await c.wait_for_timeout(400)
            h = await c.evaluate("() => Math.max(...[...document.querySelectorAll('.rg-l > li')].map((x) => x.getBoundingClientRect().height))")
            ok(h < 100, "profil : une ligne par réglage, la flèche sur la même ligne", h)
            await c.get_by_role("button", name="Mes réglages").click(); await c.wait_for_timeout(1200)
            top = await c.evaluate("() => document.getElementById('rg-liste').getBoundingClientRect().top")
            ok(-5 < top < 300, "profil : « Mes réglages » y mène directement", top)
            await c.close(); await A.close()

            # ================= coach =================
            B = await b.new_context(viewport={"width": 390, "height": 844}, color_scheme="dark")
            o = await B.new_page(); hook(o, "coach")
            await o.goto(URL + "?as=owner"); await o.wait_for_timeout(1300)
            r = await o.evaluate("""() => { const a = document.querySelector('.side .brand-n').getBoundingClientRect(), b = document.querySelector('.side-f .btn').getBoundingClientRect();
              return { croise: a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom, larg: document.documentElement.scrollWidth - innerWidth }; }""")
            ok(not r["croise"] and r["larg"] <= 0, "téléphone : « Aperçu côté client » ne recouvre plus le nom, rien ne dépasse", r)
            ok(await o.locator(".c-tabs button:visible").count() == 5 and await o.locator(".side-nav button:visible").count() == 0, "téléphone : cinq onglets sous le pouce")
            await o.locator(".c-tabs button", has_text="Plus").click(); await o.wait_for_timeout(200)
            reste = [x.split("\n")[0] for x in await o.locator(".plus-l > button").all_inner_texts()]
            ok(all(x in reste for x in ("Programmes", "Exercices", "Codes & essais", "Finances", "Offres & réglages", "Aperçu côté client")), "« Plus » contient tous les autres écrans", reste)
            await o.keyboard.press("Escape"); await o.wait_for_timeout(200)
            t = await o.evaluate("() => { const y = (s) => document.querySelector(s).getBoundingClientRect().top; return [y('.d-af'), y('.stats4')]; }")
            ok(t[0] < t[1], "téléphone : « À traiter » passe avant les chiffres", t)
            d = await o.evaluate("() => { const t = document.querySelector('.ctable'); return [t.scrollWidth, t.parentElement.clientWidth]; }")
            ok(d[0] <= d[1] + 1, "téléphone : le tableau des clients ne se coupe plus à droite", d)
            await o.screenshot(path=f"{OUT}/02_coach_tel.png", full_page=True)

            # ---------- reglages en onglets : aucun reglage perdu ----------
            await o.locator(".c-tabs button", has_text="Plus").click(); await o.locator(".plus-l button", has_text="Offres & réglages").click(); await o.wait_for_timeout(500)
            parts = await o.evaluate("() => [...document.querySelectorAll('.reg-s')].map((x) => [x.dataset.reg, x.querySelectorAll('.card').length, x.hidden])")
            ok([x[0] for x in parts if not x[2]] == ["paiement"], "un seul onglet affiché à l'ouverture : prix et paiement", parts)
            hors = await o.evaluate("() => [...document.querySelectorAll('.c-content .card')].filter((x) => !x.closest('.reg-s')).length")
            ok(hors == 0 and sum(x[1] for x in parts) >= 13, "chaque carte de réglages est rangée dans un onglet", [hors, parts])
            await o.locator("#reg-sec button", has_text="Tout").click(); await o.wait_for_timeout(200)
            ok(await o.locator(".reg-s:visible").count() == 6, "« Tout » les affiche tous, comme avant")
            await o.locator("#reg-sec button", has_text="Prix et paiement").click(); await o.wait_for_timeout(200)
            m = await o.evaluate("() => [...document.querySelectorAll('input[id^=\"pr-\"]')].filter((x) => x.scrollWidth > x.clientWidth).map((x) => x.id)")
            ok(m == [], "téléphone : aucun prix coupé dans sa case", m)
            pr = [x.replace("\u202f", "").replace("\xa0", " ") for x in await o.locator('.linktable td:has(input[id^="pl-auto"]) small').all_inner_texts()]
            ok(pr == ["12,90 €", "33 €", "59 €", "109 €"], "le prix exact à mettre dans Stripe est sous chaque case", pr)
            ok("0 lien collé sur 20" in await o.locator("#liens-n").inner_text(), "compteur de liens", await o.locator("#liens-n").inner_text())
            await o.evaluate("scrollTo(0, 1500)"); await o.wait_for_timeout(200)
            vb = await o.evaluate("() => { const r = [...document.querySelectorAll('.reg-top .btn')].find((x) => /Enregistrer/i.test(x.textContent)).getBoundingClientRect(); return r.top >= 0 && r.bottom < innerHeight; }")
            ok(vb, "« Enregistrer » reste à l'écran pendant qu'on défile")
            await o.screenshot(path=f"{OUT}/03_reglages_tel.png")

            # ---------- quitter sans enregistrer : on demande ----------
            ok(await o.get_by_text("Modifications non enregistrées").count() == 0, "rien de modifié : pas d'avertissement")
            await o.fill("#pl-auto4", "https://buy.stripe.com/test_a1"); await o.wait_for_timeout(200)
            ok(await o.get_by_text("Modifications non enregistrées").count() == 1 and "1 lien collé sur 20" in await o.locator("#liens-n").inner_text(), "lien collé : compté, et signalé comme non enregistré")
            await o.locator("#reg-sec button", has_text="Infos légales").click(); await o.wait_for_timeout(200)
            await o.locator("#reg-sec button", has_text="Prix et paiement").click(); await o.wait_for_timeout(200)
            ok(await o.input_value("#pl-auto4") == "https://buy.stripe.com/test_a1", "changer d'onglet garde la saisie")
            await o.locator(".c-tabs button", has_text="Accueil").click(); await o.wait_for_timeout(300)
            ok(await o.locator(".modal", has_text="Réglages non enregistrés").count() == 1, "quitter la page : l'application demande quoi faire")
            await o.get_by_role("button", name="Enregistrer et continuer").click(); await o.wait_for_timeout(900)
            enr = await o.evaluate("() => { const x = JSON.parse(localStorage.getItem('__mockdb') || '{}')['settings/app']; return x && x.pay && x.pay.links; }")
            ok(enr == {"auto_4": "https://buy.stripe.com/test_a1"} and await o.get_by_role("heading", name="Bonjour Antoine").count() == 1, "« Enregistrer et continuer » enregistre, puis va où on allait", enr)
            await o.locator(".c-tabs button", has_text="Plus").click(); await o.locator(".plus-l button", has_text="Offres & réglages").click(); await o.wait_for_timeout(500)
            ok(await o.get_by_text("Modifications non enregistrées").count() == 0, "rien à signaler une fois enregistré")
            await o.locator(".c-tabs button", has_text="Clients").click(); await o.wait_for_timeout(300)
            ok(await o.locator(".modal").count() == 0, "et on quitte la page sans question")
            await o.locator(".c-tabs button", has_text="Accueil").click(); await o.wait_for_timeout(300)
            await o.locator(".alert", has_text="Informations légales").get_by_role("button", name="Compléter").click(); await o.wait_for_timeout(400)
            ok(await o.locator("#lg-siret").is_visible(), "« Compléter » ouvre directement les informations légales")

            # ---------- bilans deja repondus replies ----------
            await o.locator(".c-tabs button", has_text="Clients").click(); await o.wait_for_timeout(300)
            await o.locator(".ctable tbody tr", has_text="Lucas").first.click(); await o.wait_for_timeout(500)
            await o.locator(".tabs-scroll .seg button", has_text="Bilans").click(); await o.wait_for_timeout(300)
            nr, nv = await o.locator("textarea[id^=rep-]").count(), await o.get_by_role("button", name="Voir le bilan ou modifier ma réponse").count()
            ok(nr == 1 and nv == 4, "fiche client : seul le bilan qui attend une réponse est ouvert", [nr, nv])
            await o.get_by_role("button", name="Voir le bilan ou modifier ma réponse").first.click(); await o.wait_for_timeout(200)
            ok(await o.locator("textarea[id^=rep-]").count() == 2, "les autres s'ouvrent en un bouton")

            # ---------- bibliotheque d'exercices ----------
            await o.locator(".c-tabs button", has_text="Plus").click(); await o.locator(".plus-l button", has_text="Exercices").click(); await o.wait_for_timeout(600)
            n1 = await o.locator("button.exitem").count(); await o.get_by_role("button", name="Afficher la suite").click(); await o.wait_for_timeout(300)
            ok(n1 == 60 and await o.locator("button.exitem").count() == 120, "exercices : 60 d'abord, la suite à la demande", n1)
            await o.fill("#q-ex", "nordic"); await o.wait_for_timeout(300)
            ok(await o.locator("button.exitem", has_text="ordic").count() >= 1, "la recherche porte sur toute la bibliothèque")
            await o.close(); await B.close()
            await b.close()
    finally:
        srv.terminate()
    print("\n%d OK, %d échecs" % (res["ok"], res["ko"]))
    print("\n".join(errs[:30]) or "aucune erreur console")
    if res["ko"] or errs: sys.exit(1)
asyncio.run(run())

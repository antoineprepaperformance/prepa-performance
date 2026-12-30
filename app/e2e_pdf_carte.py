"""Séances en PDF (le coach dépose, le client ouvre depuis son programme) et carte athlète notée face aux records du monde
(version Claude, base simulée)."""
import pathlib
HERE = str(pathlib.Path(__file__).resolve().parent)
import asyncio, subprocess, sys, time, os, json, datetime
from playwright.async_api import async_playwright
import ports
PORT = ports.libre(8782)
OUT = HERE + "/shots/pdf_carte"; os.makedirs(OUT, exist_ok=True)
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
# petit PDF valide (une page) + remplissage pour dépasser un morceau de 800 000 caractères
PDF = (b"%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj "
       b"3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n") + b"%" + b"x" * 700000 + b"\n"
PDF_PATH = OUT + "/seance_test.pdf"

async def run():
    pathlib.Path(PDF_PATH).write_bytes(PDF)
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)], cwd=HERE + "/test", stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(0.8)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            A = await b.new_context(viewport={"width": 1280, "height": 860}, color_scheme="dark")
            co = await A.new_page(); hook(co, "coach")
            await co.goto(URL + "?as=owner"); await co.evaluate("localStorage.clear()"); await co.reload(); await co.wait_for_timeout(800)

            # ---------- notes face aux records du monde (fonctions pures) ----------
            r = await co.evaluate("""() => {
              const out = {
                s30: [refScore("sprint30", 3.63, "H").v, refScore("sprint30", 4.05, "H").v, refScore("sprint30", 5.2, "H").v, refScore("sprint30", 7, "H").v, refScore("sprint30", 3.5, "H").v],
                pct: refScore("sprint30", 4.2, "H").pct, f30: refScore("sprint30", 4.5, "F").v,
                squat83: refScore("e1rm_squat", 302.5, "H", 83).v, squat100: [refScore("e1rm_squat", 200, "H", 100).v, refScore("e1rm_squat", 200, "H", 70).v],
                nobw: refScore("e1rm_squat", 150, "H", null), t5: refScore("t5km", 12.589, "H").v, cmj: refScore("cmj", 50, "H"),
                abs: cardAbs({ profile: { weight: 90 }, tests: { a: { at: "2026-10-01", values: { sprint30: 4.4, e1rm_squat: { kg: 140, reps: 3 } } }, b: { at: "2026-10-29", values: { sprint30: 4.2 } } } }),
                squatGen: refScore("e1rm_squat", 200, "H", 80).v, squatSp: refScore("e1rm_squat", 200, "H", 80, "rugby", "avant").v,
                dcGen: refScore("e1rm_dc", 112, "H", 80).v, dcSp: refScore("e1rm_dc", 112, "H", 80, "rugby", "avant", 31).v,
                dcSansAge: refScore("e1rm_dc", 112, "H", 80, "rugby", "avant").v,
                dcJeune: refScore("e1rm_dc", 112, "H", 80, "rugby", "avant", 16).spSrc,
                sprintGen: refScore("sprint10", 1.85, "H").v, sprintSp: refScore("sprint10", 1.85, "H", null, "rugby", "avant").v,
                noPoste: refScore("e1rm_squat", 200, "H", 80, "rugby", null).v, autreSport: refScore("e1rm_squat", 200, "H", 80, "foot", "attaquant").v,
                nobwSp: refScore("e1rm_squat", 200, "H", null, "rugby", "avant"),
                rugbyCarte: cardAbs({ profile: { sportId: "rugby", poste: "avant", weight: 80, birthYear: 1995 }, tests: { a: { at: "2026-10-01", values: { e1rm_dc: { kg: 102, reps: 3 } } } } }),
              };
              // note générale : un test déjà noté face au record du monde ne doit pas être plombé par régularité/engagement
              // sans historique (profil tout juste inscrit, plan pas encore commencé : pl = 0, aucun bilan).
              try {
                const plan = { start: addDays(todayISO(), 14), weeks: 12 };
                const prog = PB.prepa;
                const noTest = cardStats({ profile: { weight: 90, level: "Confirmé" } }, plan, prog, {});
                const avecVit = cardStats({ profile: { weight: 90, level: "Confirmé" }, tests: { a: { at: todayISO(), values: { sprint30: 3.70 } } } }, plan, prog, {});
                out.noteSansRien = noTest.overall; out.tierSansRien = noTest.tier.k;
                out.noteAvecVitElite = avecVit.overall; out.tierAvecVitElite = avecVit.tier.k;
                out.regEngSansDonnee = noTest.attrs.filter((a) => (a.k === "reg" || a.k === "eng") && a.live).length;
              } catch (e) { out.noteErr = String(e); }
              return out;
            }""")
            ok(r["s30"][0] == 99 and r["s30"][1] == 90 and r["s30"][2] == 40 and r["s30"][3] >= 25 and r["s30"][4] == 99, "sprint 30 m : record du monde 99, haut niveau 90, débutant 40", r["s30"])
            ok(r["pct"] == 86 and r["f30"] == 90, "pourcentage du record ; repères féminins", [r["pct"], r["f30"]])
            ok(r["squat83"] == 99 and r["squat100"][1] > r["squat100"][0] and r["nobw"] is None, "charges ramenées au poids de corps (plus léger = meilleure note à charge égale)", r)
            ok(r["t5"] == 99 and r["cmj"] is None, "5 km : record du monde ; test sans record (CMJ) non noté", r)
            sc = {x["tid"]: x for x in r["abs"]["scores"]}
            ok(sc.get("sprint30", {}).get("val") == 4.2 and "e1rm_squat" in sc and r["abs"]["byAttr"].get("vit") and r["abs"]["sex"] == "H" and not r["abs"]["sexKnown"],
               "dernier résultat de chaque test, attributs vitesse et force", r["abs"])
            ok(r["dcSp"] == 90 and r["dcSp"] > r["dcGen"], "développé couché : atteindre le niveau des académies françaises à son poste (111 kg pour 80 kg) vaut 90", r)
            ok(r["dcSansAge"] == r["dcGen"], "sans âge connu, aucun palier de catégorie n'est appliqué : c'est le repère générique", r)
            ok(r["dcJeune"] and "U16" in r["dcJeune"], "à 16 ans, c'est le repère U16 qui est appliqué, pas celui des U20", r["dcJeune"])
            ok(r["squatSp"] == r["squatGen"], "squat : repère du poste plus exigeant que le repère générique ici, donc sans effet — jamais de note plus basse", r)
            ok(r["sprintSp"] == r["sprintGen"], "sprint : plus aucun repère de poste (les études chronomètrent au portique, pas comme le test du client)", r)
            ok(r["noPoste"] == r["squatGen"] and r["autreSport"] == r["squatGen"], "sans poste connu, ou sport sans repère dédié : repère générique", r)
            ok(r["nobwSp"] is None, "sans poids de corps, une charge n'est pas notée, même avec un repère de poste", r)
            ok("noteErr" not in r, "note générale : cardStats s'exécute sans erreur avec un plan pas encore commencé", r.get("noteErr"))
            ok(r.get("regEngSansDonnee") == 0, "avant le début du plan, régularité et engagement n'ont encore aucune donnée", r)
            ok(r.get("noteSansRien") == 65 and r.get("tierSansRien") == "argent", "sans aucune donnée, note neutre (profil Confirmé) et palier Argent", r)
            ok(r.get("noteAvecVitElite") == 78 and r.get("tierAvecVitElite") == "or",
               "un seul test déjà au niveau du record du monde (65 → 78) fait passer directement au palier Or, sans attendre un historique de régularité/engagement", r)
            ok(r["rugbyCarte"]["scores"][0]["spSrc"] is not None and "Peeters" in r["rugbyCarte"]["scores"][0]["spSrc"],
               "carte d'un avant de rugby : la source du repère de son poste et de sa catégorie est bien remontée", r["rugbyCarte"])

            # ---------- client Sur mesure ----------
            await btn(co, "Codes & essais", exact=True)
            await co.get_by_role("radio", name="Offert").click(); await co.get_by_role("radio", name="Sur mesure", exact=True).click(); await co.get_by_role("radio", name="1 mois").click()
            await co.fill("#cd-code", "PDF-TEST2345"); await btn(co, "Créer le code"); await co.wait_for_timeout(300)
            c = await A.new_page(); hook(c, "client"); await c.set_viewport_size({"width": 390, "height": 844})
            await c.goto(URL + "?as=p1"); await c.wait_for_timeout(700)
            await btn(c, "Commencer mon inscription"); await c.fill("#ob-name", "Paul Pdf"); await c.get_by_role("radio", name="Rugby à XV").click()
            await c.fill("#ob-by", "1999"); await c.fill("#ob-h", "182"); await c.fill("#ob-w", "90"); await btn(c, "Continuer")
            await c.get_by_role("radio", name="Régional", exact=True).click(); await c.get_by_role("radio", name="Plus de 2 ans", exact=True).click(); await btn(c, "Continuer")
            await c.locator("button.pcard").first.click(); await btn(c, "Continuer")
            for i in range(await c.locator(".yn").count()): await c.locator(".yn").nth(i).get_by_role("radio", name="Non").click()
            await btn(c, "Continuer"); await c.check("#ob-consent"); await btn(c, "Continuer vers mon accès"); await c.wait_for_timeout(600)
            await c.fill("#pu-code", "PDF-TEST2345"); await btn(c, "Appliquer", exact=True)
            await c.fill("#pu-start", TODAY.isoformat()); await c.check("#pu-cgv"); await btn(c, "Envoyer mon code à Antoine"); await c.wait_for_timeout(500)

            # ---------- coach : dépôt du PDF ----------
            await co.bring_to_front(); await co.reload(); await co.wait_for_timeout(1000)
            await co.locator(".side-nav button:visible, .c-tabs button:visible", has_text="Clients").first.click(); await co.wait_for_timeout(500)
            await co.locator(".ctable tbody tr", has_text="Paul Pdf").first.click(); await co.wait_for_timeout(900)
            await co.get_by_role("radio", name="Fichiers PDF").click(); await co.wait_for_timeout(300)
            await co.set_input_files("#pdf-file", PDF_PATH); await co.wait_for_timeout(200)
            ok(await co.input_value("#pdf-n") == "seance_test", "titre proposé d'après le nom du fichier")
            await co.fill("#pdf-n", "Bloc 1 · semaine type"); await co.select_option("#pdf-w", "1")
            await btn(co, "Envoyer au client"); await co.wait_for_timeout(1200)
            t = await co.inner_text("body")
            ok("Bloc 1 · semaine type" in t and "PDF de ce client" in t and "1 fichier" in t, "coach : PDF envoyé et listé", t[-500:])
            parts = await co.evaluate("() => Object.keys(JSON.parse(localStorage.getItem('__mockdb') || '{}')).filter((k) => k.includes('/pdfparts/')).length")
            ok(parts == 2, "fichier rangé en 2 morceaux (moins de 1 Mo chacun)", parts)
            await co.screenshot(path=f"{OUT}/01_coach_pdf.png")

            # ---------- client : ouverture depuis le programme ----------
            await c.bring_to_front(); await c.goto(URL + "?as=p1"); await c.wait_for_timeout(1300)
            await c.locator("nav.tabbar button", has_text="Programme").click(); await c.wait_for_timeout(500)
            card = c.locator(".card", has_text="Mes séances écrites par Antoine")
            ok(await card.count() == 1 and "Bloc 1 · semaine type" in await card.inner_text(), "client : carte des PDF dans le programme")
            await card.get_by_role("button", name="Ouvrir").click(); await c.wait_for_timeout(800)
            href = await card.get_by_role("link", name="Afficher").get_attribute("href")
            size = await c.evaluate("async (u) => { const r = await fetch(u); const b = await r.blob(); const t = await b.slice(0, 5).text(); return [b.size, b.type, t]; }", href)
            ok(size[0] == len(PDF) and size[1] == "application/pdf" and size[2] == "%PDF-", "le PDF rouvert est identique au fichier déposé", size)
            ok(await card.get_by_role("link", name="Télécharger").get_attribute("download") is not None, "bouton Télécharger")
            await c.screenshot(path=f"{OUT}/02_client_pdf.png")

            # ---------- coach : transformer le PDF en programme (import par l'IA, 31_pdfimport.js) ----------
            await co.bring_to_front()
            await btn(co, "Transformer en programme")
            await co.wait_for_timeout(2000)
            ok(await co.input_value("#pe-n") == "Stage test", "import PDF : brouillon de programme ouvert avec le nom trouvé dans le document")
            ok("importé d'un pdf" in (await co.inner_text("body")).lower(), "import PDF : signalé comme à vérifier avant d'enregistrer")
            ok(await co.locator(".sess-ed").count() == 3, "import PDF : une séance par entrée du document, dont deux le même jour")
            ok(await co.locator(".sess-ed summary", has_text="Poussée du matin").count() == 1 and await co.locator(".sess-ed summary", has_text="Musculation du soir").count() == 1,
               "import PDF : titres des séances repris du document")
            ok(await co.input_value("#sd-0-0") == "0" and await co.input_value("#sm-0-0") == "matin", "import PDF : première séance calée lundi matin")
            await co.locator(".sess-ed summary", has_text="Musculation du soir").click(); await co.wait_for_timeout(150)
            ok(await co.input_value("#sd-0-1") == "0" and await co.input_value("#sm-0-1") == "soir", "import PDF : séance bi-quotidienne calée le même jour (après-midi/soir)")
            await co.screenshot(path=f"{OUT}/03_import_pdf.png", full_page=True)
            new_pid = await co.evaluate("() => JSON.parse(localStorage.getItem('__mockdb') || '{}')['plans/u_p1'].programId")
            ok(bool(new_pid) and new_pid.startswith("c_"), "import PDF : programme du client déjà remplacé, avant même d'enregistrer dans l'éditeur (l'athlète n'a jamais deux programmes)", new_pid)
            await btn(co, "Enregistrer le programme"); await co.wait_for_timeout(500)

            # ---------- planning bi-quotidien côté coach et côté client, programme déjà assigné ----------
            await co.locator(".side-nav button:visible, .c-tabs button:visible", has_text="Clients").first.click(); await co.wait_for_timeout(500)
            await co.locator(".ctable tbody tr", has_text="Paul Pdf").first.click(); await co.wait_for_timeout(900)
            ok(await co.locator("header.page-h .eyebrow", has_text="Stage test").count() == 1, "fiche client : le nouveau programme apparaît tout de suite en en-tête")
            await co.get_by_role("radio", name="Séances", exact=True).click(); await co.wait_for_timeout(500)
            cell = co.locator(".wplan .wp-d").filter(has=co.locator(".wp-e")).first
            entries = await cell.locator(".wp-e").all_inner_texts()
            ok(len(entries) == 2 and "matin" in entries[0] and "soir" in entries[1], "planning (coach) : deux séances le même jour, matin et soir", entries)
            await c.bring_to_front(); await c.goto(URL + "?as=p1"); await c.wait_for_timeout(1300)
            week_card = c.locator(".card", has_text="Semaine 1")
            srows = await week_card.locator(".srow").all_inner_texts()
            ok(len(srows) == 3 and any("Poussée du matin" in r for r in srows) and any("Musculation du soir" in r for r in srows) and any("Repos actif" in r for r in srows),
               "programme (client) : les 3 séances importées sont là, à cocher comme un programme normal", srows)
            await c.screenshot(path=f"{OUT}/04_client_programme_importe.png", full_page=True)

            # ---------- coach : transformer un 2e PDF, structure "semaine type qui se répète" (périodisation classique) ----------
            await co.bring_to_front(); await co.get_by_role("radio", name="Fichiers PDF").click(); await co.wait_for_timeout(400)
            await co.set_input_files("#pdf-file", PDF_PATH); await co.wait_for_timeout(200)
            await co.fill("#pdf-n", "Semaine type test")
            await btn(co, "Envoyer au client"); await co.wait_for_timeout(1000)
            n_before = await co.evaluate("() => (window.__prompts || []).length")
            await co.evaluate("() => { window.__fakePdfText = 'MARQUEUR-REPETE : semaine type qui se répète sur plusieurs semaines avec une charge qui monte.'; }")
            await co.locator("li", has_text="Semaine type test").get_by_role("button", name="Transformer en programme").click()
            await co.wait_for_timeout(1500)
            n_after = await co.evaluate("() => (window.__prompts || []).length")
            ok(n_after - n_before == 3, "import PDF (semaine type) : une réponse de structure puis une petite réponse par séance-type (2 ici), jamais une par semaine répétée", n_after - n_before)
            ok(await co.input_value("#pe-n") == "Semaine type test", "import PDF (semaine type) : brouillon ouvert avec le bon nom")
            # 8 semaines dans le document = 2 blocs de 4 dans l'application, les mêmes 2 séances-types dans chacun
            ok(await co.locator(".sess-ed").count() == 4, "import PDF (semaine type) : les 2 séances-types dans chacun des 2 blocs (jamais répétées semaine par semaine)", await co.locator(".sess-ed").count())
            b1 = co.locator(".card").filter(has=co.locator(".card-h", has_text="Bloc 1 · semaines 1 à 4")).first
            b2 = co.locator(".card").filter(has=co.locator(".card-h", has_text="Bloc 2 · semaines 5 à 8")).first
            ok(await b1.count() == 1 and await b2.count() == 1, "import PDF (semaine type) : un programme de 8 semaines remplit 2 blocs, qui couvrent les semaines 1 à 8")
            squat1 = b1.locator(".sess-ed").filter(has=co.locator("summary", has_text="Séance squat"))
            await squat1.locator("summary").click(); await co.wait_for_timeout(150)
            doses = [await squat1.get_by_placeholder("S" + str(k)).input_value() for k in (1, 2, 3, 4)]
            ok("75" in doses[0] and "80" in doses[1] and "85" in doses[2], "import PDF (semaine type) : progression des semaines 1 à 4 reprise telle qu'écrite (75 % → 80 % → 85 %), sans gabarit interne", doses)
            squat2 = b2.locator(".sess-ed").filter(has=co.locator("summary", has_text="Séance squat"))
            await squat2.locator("summary").click(); await co.wait_for_timeout(150)
            doses2 = [await squat2.get_by_placeholder("S" + str(k)).input_value() for k in (1, 2, 3, 4)]
            ok("82" in doses2[0] and "87" in doses2[1] and "92" in doses2[2], "import PDF (semaine type) : la suite du document (semaines 5 à 8) n'est plus perdue", doses2)
            pw = await co.evaluate("() => JSON.parse(localStorage.getItem('__mockdb') || '{}')['plans/u_p1'].weeks")
            ok(pw == 8, "import PDF (semaine type) : le plan du client dure les 8 semaines du document, pas 4", pw)
            await co.screenshot(path=f"{OUT}/05_import_semaine_type.png", full_page=True)
            await btn(co, "Enregistrer le programme"); await co.wait_for_timeout(500)

            # ---------- client : la suite du programme existe, et le PDF reste sous la main dans la séance ----------
            await c.bring_to_front(); await c.goto(URL + "?as=p1"); await c.wait_for_timeout(1300)
            await c.locator("nav.tabbar button", has_text="Programme").click(); await c.wait_for_timeout(600)
            ok(await c.locator(".weeks .wk").count() == 8, "client : les 8 semaines du PDF sont là (plus de blocage à la semaine 4)", await c.locator(".weeks .wk").count())
            await c.locator(".weeks .wk", has_text="S5").first.click(); await c.wait_for_timeout(400)
            s5 = await c.locator(".card", has_text="Bloc 2").first.inner_text()
            ok("Squat" in s5 and "Sprint" in s5, "client : la semaine 5 a bien ses séances (continuité du cycle)", s5[:300])
            await c.locator(".card", has_text="Bloc 2").first.locator(".srow").first.click(); await c.wait_for_timeout(600)
            ok("82" in await c.locator(".player .exlist").inner_text(), "client : la séance de la semaine 5 affiche la dose écrite par Antoine pour cette semaine-là")
            pdfbox = c.locator(".player .wu", has_text="Le document écrit par Antoine")
            ok(await pdfbox.count() == 1 and "Semaine type test" in await pdfbox.inner_text(),
               "client : le PDF d'Antoine est ouvrable depuis la séance elle-même, en plus du programme dans l'application",
               await pdfbox.inner_text() if await pdfbox.count() else "absent")
            await pdfbox.get_by_role("button", name="Ouvrir").click(); await c.wait_for_timeout(800)
            ok(await pdfbox.get_by_role("link", name="Afficher").count() == 1, "client : le PDF s'ouvre depuis la séance")
            await c.screenshot(path=f"{OUT}/07_seance_avec_pdf.png", full_page=True)
            await c.locator(".player .back").click(); await c.wait_for_timeout(400)

            # ---------- coach : retransformer le MÊME PDF (document corrigé, ou suite ajoutée) ne renvoie pas l'athlète en semaine 1 ----------
            depart = (TODAY - datetime.timedelta(days=28)).isoformat()
            await co.bring_to_front()
            await mdb_set(co, "plans/u_p1", {"start": depart})
            await co.reload(); await co.wait_for_timeout(1200)
            await co.locator(".side-nav button", has_text="Clients").first.click(); await co.wait_for_timeout(500)
            await co.locator(".ctable tbody tr", has_text="Paul Pdf").first.click(); await co.wait_for_timeout(900)
            await co.get_by_role("radio", name="Fichiers PDF").click(); await co.wait_for_timeout(400)
            await co.evaluate("() => { window.__fakePdfText = 'MARQUEUR-REPETE : semaine type qui se répète sur plusieurs semaines avec une charge qui monte.'; }")
            await co.locator("li", has_text="Semaine type test").get_by_role("button", name="Transformer en programme").click()
            await co.wait_for_timeout(2000)
            pl = await co.evaluate("() => JSON.parse(localStorage.getItem('__mockdb') || '{}')['plans/u_p1']")
            ok(pl["start"] == depart and pl["weeks"] == 8,
               "retransformer le même PDF : l'athlète garde sa date de départ et continue son cycle, il ne repart pas en semaine 1", pl)
            await btn(co, "Enregistrer le programme"); await co.wait_for_timeout(500)

            # ---------- coach : réponse de l'IA illisible (JSON cassé) : message d'erreur avec un extrait à copier, pas de plantage ----------
            await co.locator(".side-nav button:visible, .c-tabs button:visible", has_text="Clients").first.click(); await co.wait_for_timeout(500)
            await co.locator(".ctable tbody tr", has_text="Paul Pdf").first.click(); await co.wait_for_timeout(900)
            await co.get_by_role("radio", name="Fichiers PDF").click(); await co.wait_for_timeout(400)
            await co.set_input_files("#pdf-file", PDF_PATH); await co.wait_for_timeout(200)
            await co.fill("#pdf-n", "Reponse cassee test")
            await btn(co, "Envoyer au client"); await co.wait_for_timeout(1000)
            await co.evaluate("() => { window.__fakePdfText = 'MARQUEUR-CASSE : provoque une reponse JSON invalide pour ce test.'; }")
            await co.locator("li", has_text="Reponse cassee test").get_by_role("button", name="Transformer en programme").click()
            await co.wait_for_timeout(1500)
            err = co.locator("li", has_text="Reponse cassee test").locator(".warn-t")
            ok(await err.count() == 1 and "Réponse illisible" in await err.inner_text() and "Programme cassé" in await err.inner_text(),
               "réponse illisible : message d'erreur avec un extrait de la réponse à copier (pas une page blanche)", await err.inner_text() if await err.count() else "")
            ok(await co.locator(".ctable, .side-nav").count() > 0, "réponse illisible : l'appli reste utilisable, pas de plantage")
            await co.screenshot(path=f"{OUT}/06_reponse_illisible.png", full_page=True)

            # ---------- coach : retrait (3 PDF déposés dans ce test) ----------
            for _ in range(3):
                await co.get_by_role("button", name="Retirer").first.click(); await co.wait_for_timeout(200)
                await co.get_by_role("button", name="Confirmer le retrait").first.click(); await co.wait_for_timeout(800)
            parts = await co.evaluate("() => Object.keys(JSON.parse(localStorage.getItem('__mockdb') || '{}')).filter((k) => k.includes('/pdfparts/') || k.includes('/pdfs/')).length")
            ok(parts == 0 and "Aucun pour l'instant" in await co.inner_text("body"), "retrait en deux clics : liste et morceaux effacés (les deux PDF du test)", parts)

            # ---------- carte athlète côté client ----------
            await c.bring_to_front()
            await mdb_set(c, "clients/u_p1/tests/w1", {"w": 1, "at": TODAY.isoformat(), "values": {"sprint30": 4.3, "e1rm_squat": {"kg": 150, "reps": 3}, "vma": 1700}})
            await c.goto(URL + "?as=p1"); await c.wait_for_timeout(1300)
            await c.get_by_role("button", name="Mon profil").first.click(); await c.wait_for_timeout(600)
            t = await c.inner_text("body")
            ok("tests face aux records du monde" in t.lower() and "du record" in t, "carte athlète : tests comparés aux records du monde", t[t.find("Encore"):t.find("Encore") + 600])
            ok("records masculins par défaut" in t, "sexe inconnu : comparaison masculine annoncée")
            await c.locator(".card", has_text="Ma carte athlète").first.screenshot(path=f"{OUT}/03_carte_records.png")
            await b.close()
    finally:
        srv.terminate()
    bad = [e for e in errs if "pageerror" in e or "error:" in e]
    ok(not bad, "aucune erreur dans la console", bad[:5])
    print(f"{res['ok']} OK, {res['ko']} échecs")
    sys.exit(1 if res["ko"] else 0)

asyncio.run(run())

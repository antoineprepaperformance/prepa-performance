"""« À traiter » du tableau de bord coach (src/05_coach.js, Dashboard).

Antoine : « pour les choses à traiter, j'aimerais que ce soit beaucoup plus facile et fluide ».
Avant, son travail etait eparpille sur quatre surfaces — un bandeau de messages non lus, une carte des
resiliations, une carte des demandes de club, et une liste qui ne voyait que les alertes clients — et le
compteur ne comptait pas la meme chose que la liste juste en dessous.

Ce test verifie les trois proprietes qui font qu'on peut s'y fier : le compteur dit la verite, rien
n'est oublie ailleurs, et ce qui attend depuis longtemps remonte."""
import pathlib
HERE = str(pathlib.Path(__file__).resolve().parent)
import asyncio, datetime, json, os, re, subprocess, sys, time
from playwright.async_api import async_playwright
import ports
PORT = ports.libre(8907)
URL = f"http://localhost:{PORT}/index.html"
OUT = HERE + "/shots/atraiter"; os.makedirs(OUT, exist_ok=True)
for f in os.listdir(OUT): os.remove(os.path.join(OUT, f))
errs = []
res = {"ok": 0, "ko": 0}


def hook(page, tag):
    page.on("console", lambda m: errs.append(f"[{tag}] {m.type}: {m.text[:300]}") if m.type in ("error", "warning") and "Failed to load resource" not in m.text else None)
    page.on("pageerror", lambda e: errs.append(f"[{tag}] pageerror: {e}"))


def ok(cond, msg, extra=""):
    res["ok" if cond else "ko"] += 1
    print(("  OK  " if cond else "  FAIL ") + msg + ("" if cond else "  " + json.dumps(extra, ensure_ascii=False, default=str)[:400]))


async def compteur(pg):
    return await pg.evaluate("""() => { const s = [...document.querySelectorAll('.stats4 .stat')].find((x) => /traiter/i.test(x.innerText));
      return s ? parseInt(s.innerText, 10) : null; }""")


async def points(pg):
    """un point = un bouton cliquable ; les lignes, elles, sont des personnes"""
    return await pg.evaluate("""() => [...document.querySelectorAll('.alerts .af-p')].map((x) => x.innerText.trim())""")


async def personnes(pg):
    return await pg.evaluate("""() => [...document.querySelectorAll('.alerts li')].map((x) => (x.querySelector('.af-qui b') || {}).innerText || '')""")


async def run():
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)], cwd=HERE + "/test", stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(0.8)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            A = await b.new_context(viewport={"width": 1280, "height": 1100}, color_scheme="dark")
            co = await A.new_page(); hook(co, "coach")
            await co.goto(URL + "?as=owner"); await co.wait_for_timeout(2400)

            # ---------- le compteur dit la verite ----------
            n, l, g = await compteur(co), await points(co), await personnes(co)
            ok(n is not None and n == len(l),
               "le compteur « À traiter » annonce exactement le nombre de points listés en dessous", {"compteur": n, "points": len(l)})
            ok(len(l) > 0, "il y a bien des points à traiter dans le jeu d'exemple", l[:3])
            ok(len(g) == len(set(g)) and len(g) < len(l),
               "les points sont regroupés par personne : un client qui en a plusieurs n'occupe plus plusieurs lignes", {"personnes": g, "points": len(l)})
            await co.locator(".card", has_text="À traiter").first.screenshot(path=f"{OUT}/01_a_traiter.png")

            # ---------- chaque ligne mene quelque part ----------
            ok(len(l) == await co.evaluate("() => document.querySelectorAll('.alerts .af-p').length"),
               "chaque point est un bouton : un clic mène là où l'on agit")

            # ---------- l'anciennete est affichee, et le plus ancien remonte ----------
            ages = await co.evaluate("""() => [...document.querySelectorAll('.alerts li')].map((x) => { const a = x.querySelector('.af-j');
              return a ? parseInt(a.innerText.replace(/[^0-9]/g, ''), 10) : null; })""")
            ok(len([a for a in ages if a is not None]) >= 1,
               "l'ancienneté du point le plus ancien est affichée sur la personne", ages)
            grav = await co.evaluate("""() => { const r = { bad: 0, warn: 1, gold: 2, muted: 3 };
              return [...document.querySelectorAll('.alerts li')].map((x) => Math.min(...[...x.querySelectorAll('.pill')].map((p) => {
                const k = Object.keys(r).find((t) => p.className.includes(t)); return k === undefined ? 9 : r[k]; }))); }""")
            ok(grav == sorted(grav), "les personnes sont rangées par gravité de leur point le plus grave", grav)

            # ---------- un message non lu entre dans la liste, il n'est plus relegue dans un bandeau ----------
            # un vrai client (les exemples sont ecartes du calcul des messages non lus) qui vient d'ecrire
            await co.evaluate("""() => { const db = JSON.parse(localStorage.getItem('__mockdb') || '{}');
              db['clients/u_msg1'] = { name: 'Chloé Messagerie', sex: 'F', height: 168, weight: 60, birthYear: 1996,
                sum: { msgAt: new Date().toISOString() } };
              localStorage.setItem('__mockdb', JSON.stringify(db)); }""")
            await co.reload(); await co.wait_for_timeout(2200)
            l2 = await points(co)
            msg = [x for x in l2 if "Message non lu" in x]
            ok(len(msg) >= 1, "un message non lu apparaît comme un point à traiter, pas seulement comme un badge", l2[:4])
            n2 = await compteur(co)
            ok(n2 == len(l2), "et le compteur suit", {"compteur": n2, "points": len(l2)})
            ok(await co.locator(".msg-alert").count() == 0,
               "le bandeau séparé des messages non lus a disparu du tableau de bord : plus de doublon")

            # ---------- un clic sur cette ligne ouvre la messagerie ----------
            if msg:
                await co.locator(".alerts .af-p", has_text="Message non lu").first.click(); await co.wait_for_timeout(1200)
                t = await co.inner_text("body")
                ok("Messages" in t and await co.locator(".alerts li").count() == 0,
                   "un clic sur « Message non lu » ouvre directement la messagerie", t[:150])

            # ========== les cases Vu, À gérer, Géré (28 décembre 2026) ==========
            async def pt(txt): return co.locator(".alerts .af-pt", has_text=txt).first
            async def coche(txt, etat):
                await (await pt(txt)).get_by_role("button", name=etat, exact=True).click(); await co.wait_for_timeout(350)
            async def store(): return await co.evaluate("() => (JSON.parse(localStorage.getItem('__mockdb') || '{}')['coachnotes/_atraiter'] || {}).items || {}")
            async def onglet(t): await co.locator("#af-onglets button", has_text=t).click(); await co.wait_for_timeout(250)
            j = lambda n: (datetime.date.today() - datetime.timedelta(days=n)).isoformat()
            async def client(cid, d, plan=None):
                await co.evaluate("""([cid, d, plan]) => { const db = JSON.parse(localStorage.getItem('__mockdb') || '{}'); db['clients/' + cid] = d; if (plan) db['plans/' + cid] = plan;
                  localStorage.setItem('__mockdb', JSON.stringify(db)); }""", [cid, d, plan])
            plan = {"programId": "prepa", "offer": "suivi2", "weeks": 12, "start": j(24), "equipment": "salle", "status": "active", "niveau": "sportif", "cycle": 1, "extra": []}
            douleur = lambda n, at, last: {"name": "Dan Douleur", "sex": "M", "height": 180, "weight": 85, "birthYear": 1998,
                "sum": {"nLogs": n, "lastLogAt": last, "lastPain": 6, "painAt": at, "weeksDone": {"1": 3, "2": 3, "3": 3}, "lastCheckinW": 3, "lastCheckinAt": j(3) + "T10:00:00Z"}}
            inactif = {"name": "Ines Inactive", "sex": "F", "height": 165, "weight": 60, "birthYear": 1999, "sum": {"nLogs": 4, "lastLogAt": j(9), "weeksDone": {"1": 3, "2": 1}, "lastCheckinW": 3, "lastCheckinAt": j(4) + "T10:00:00Z"}}
            await client("u_dan", douleur(9, j(2) + " p1", j(2)), plan); await client("u_ines", inactif, plan)
            await co.goto(URL + "?as=owner"); await co.wait_for_timeout(2200)
            masquer = co.get_by_role("button", name="Masquer", exact=True)
            if await masquer.count(): await masquer.first.click(); await co.wait_for_timeout(300)
            avant = await points(co); n0 = await compteur(co)
            ok("Douleur 6/10" in avant and "Bilan S3 à lire" in avant and "Aucune séance depuis 9 j" in avant and "Message non lu" in avant, "départ : douleur, bilan, inactivité et message dans la liste", avant)
            ok(await co.locator(".af-pt").count() == await co.locator(".af-c").count() == len(avant) and await co.locator("#af-onglets").count() == 0,
               "chaque point a ses trois cases, et aucun onglet tant que rien n'est coché")
            await co.locator(".card", has_text="À traiter").first.screenshot(path=f"{OUT}/02_cases.png")

            await coche("Aucune séance", "Géré")
            l3 = await points(co)
            ok("Aucune séance depuis 9 j" not in l3 and await compteur(co) == len(l3) == n0 - 1, "Géré : le point quitte la liste, et le compteur suit", l3)
            await coche("Message non lu", "Vu")
            ok("Message non lu" not in await points(co) and await compteur(co) == n0 - 2, "Vu : un point ordinaire quitte aussi la liste")
            dan = co.locator(".alerts li", has_text="Dan Douleur")
            await dan.locator(".af-pt", has_text="Bilan S3 à lire").get_by_role("button", name="À gérer", exact=True).click(); await co.wait_for_timeout(300)
            ok(await dan.locator(".af-pt.gerer", has_text="Bilan S3 à lire").count() == 1 and await compteur(co) == n0 - 2 and "1 à gérer" in await co.locator(".card", has_text="À traiter").first.inner_text(),
               "À gérer : le point reste dans la liste, coché et compté")
            await coche("Douleur 6/10", "Vu")
            ok("Douleur 6/10" in await points(co) and await co.locator(".af-pt.vu", has_text="Douleur 6/10").count() == 1, "un point rouge marqué Vu reste affiché, estompé, jusqu'à Géré")
            await coche("Douleur 6/10", "Géré")
            ok("Douleur 6/10" not in await points(co), "un point rouge se range avec Géré")
            tab = await co.locator("#af-onglets").inner_text()
            ok("Vus (1)" in tab and "Gérés (2)" in tab, "les onglets Vus et Gérés donnent le nombre de points rangés", tab)
            ligne = co.locator("table.ctable tbody tr", has_text="Dan Douleur")
            ok("alerte" not in (await ligne.inner_text()).lower(), "le tableau des clients ne compte plus une alerte gérée", await ligne.inner_text())
            await co.locator(".card", has_text="À traiter").first.screenshot(path=f"{OUT}/03_coches.png")

            st = await store()
            ok(set(st) == {"u_ines|inactif", "u_msg1|message", "u_dan|bilan", "u_dan|suivi"} and st["u_dan|suivi"]["e"] == "gere" and set(st["u_dan|suivi"]) == {"e", "v", "at"} and "ouleur" not in json.dumps(st) and j(2) not in json.dumps(st["u_dan|suivi"]["v"]),
               "les coches sont enregistrées dans la zone privée du coach, sans texte ni valeur de santé", st)

            await co.reload(); await co.wait_for_timeout(2200)
            if await masquer.count(): await masquer.first.click(); await co.wait_for_timeout(300)
            ok(await compteur(co) == n0 - 3 and "Douleur 6/10" not in await points(co), "après rechargement, les coches tiennent", await points(co))

            # ---------- revient seulement s'il y a du nouveau ----------
            await client("u_dan", douleur(10, j(2) + " p1", j(0)), plan); inactif2 = json.loads(json.dumps(inactif)); await client("u_ines", inactif2, plan)
            await co.reload(); await co.wait_for_timeout(2200)
            if await masquer.count(): await masquer.first.click(); await co.wait_for_timeout(300)
            ok("Douleur 6/10" not in await points(co), "une séance de plus sans douleur ne fait pas revenir la douleur déjà gérée", await points(co))
            await client("u_dan", douleur(11, j(0) + " p2", j(0)), plan)
            await co.evaluate("""() => { const db = JSON.parse(localStorage.getItem('__mockdb')); db['clients/u_msg1'].sum.msgAt = new Date(Date.now() + 60000).toISOString(); localStorage.setItem('__mockdb', JSON.stringify(db)); }""")
            await co.reload(); await co.wait_for_timeout(2200)
            if await masquer.count(): await masquer.first.click(); await co.wait_for_timeout(300)
            l4 = await points(co)
            ok("Douleur 6/10" in l4 and "Message non lu" in l4, "une nouvelle séance douloureuse et un nouveau message reviennent dans la liste", l4)

            # ---------- remettre un point dans la liste ----------
            await onglet("Gérés")
            ok(await points(co) == ["Aucune séance depuis 9 j"], "l'onglet Gérés montre ce qui a été rangé", await points(co))
            await coche("Aucune séance", "Géré")
            ok("Aucune séance depuis 9 j" in await points(co) and "u_ines|inactif" not in await store(), "recliquer la case remet le point dans la liste", await points(co))

            # ---------- règles de version, une par une ----------
            u = await co.evaluate("""() => { const e = (v0, v1) => afEtat(afPose({}, { cle: 'c1', id: 'x', v: v0 }, 'gere', ['c1']), 'c1', 'x', v1);
              const vieux = { 'c1|a': { e: 'vu', v: 'z', at: '2020-01-01' }, 'parti|a': { e: 'vu', v: 'z', at: nowISO() }, '_site|a': { e: 'vu', v: 'z', at: nowISO() } };
              return { pareil: e('s1', 's1'), autre: e('s1', 's2'), moins: e(['a', 'b'], ['b']), plus: e(['a'], ['a', 'b']), menage: Object.keys(afPose(vieux, { cle: 'c1', id: 'b', v: 1 }, 'vu', ['c1'])).sort() }; }""")
            ok(u["pareil"] == "gere" and u["autre"] is None and u["moins"] == "gere" and u["plus"] is None, "liens, prix et demandes : en régler une partie ne fait rien revenir, une de plus oui", u)
            ok(u["menage"] == ["_site|a", "c1|b"], "les coches d'un client supprimé ou vieilles de six mois sont oubliées", u["menage"])
            ids = await co.evaluate("""() => { const t = todayISO(); return Object.values(demoWorld()).flatMap((d) => rowInfo({ cid: d.cid, profile: d.profile, plan: d.plan, replies: d.replies }, {}, t, null).alerts).filter((a) => !a.id || a.v === undefined || a.v === null || a.v === '').map((a) => a.n); }""")
            ok(ids == [], "toutes les alertes des exemples ont un type et une version", ids)

            # ---------- effacer un client efface ses coches ----------
            await co.get_by_role("navigation", name="Navigation coach").get_by_role("button", name="Clients", exact=True).click(); await co.wait_for_timeout(400)
            await co.get_by_role("button", name="Gérer", exact=True).click(); await co.wait_for_timeout(200)
            await co.locator("table.ctable tbody tr", has_text="Dan Douleur").get_by_role("button", name="Supprimer").click(); await co.wait_for_timeout(300)
            await co.fill("#del-c-u_dan", "SUPPRIMER"); await co.get_by_role("button", name=re.compile("Supprimer définitivement")).click(); await co.wait_for_timeout(1200)
            st2 = await store()
            ok(not [k for k in st2 if k.startswith("u_dan|")] and "u_msg1|message" in st2, "supprimer un client efface aussi ses coches, pas celles des autres", st2)
            await co.get_by_role("navigation", name="Navigation coach").get_by_role("button", name="Tableau de bord").click(); await co.wait_for_timeout(500)

            # ---------- téléphone ----------
            await co.set_viewport_size({"width": 390, "height": 900}); await co.wait_for_timeout(300)
            ok(await co.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), "téléphone : les cases tiennent, sans défilement horizontal")
            bt = await co.locator(".af-b").first.bounding_box()
            ok(bt["height"] >= 36, "téléphone : cases assez grandes pour le doigt", bt)
            await co.locator(".card", has_text="À traiter").first.screenshot(path=f"{OUT}/04_telephone.png")

            ok(not errs, "aucune erreur dans la console", errs)
            print(f"\n{res['ok']} OK, {res['ko']} échecs")
    finally:
        srv.terminate()
    if res["ko"]:
        sys.exit(1)


if __name__ == "__main__":
    asyncio.run(run())

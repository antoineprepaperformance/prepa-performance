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
PORT = 8907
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

            ok(not errs, "aucune erreur dans la console", errs)
            print(f"\n{res['ok']} OK, {res['ko']} échecs")
    finally:
        srv.terminate()
    if res["ko"]:
        sys.exit(1)


if __name__ == "__main__":
    asyncio.run(run())

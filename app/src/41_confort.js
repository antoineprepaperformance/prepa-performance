/* ===== Confort de séance : saisie gardée, séries cochées, récupération minutée =====
   Une séance dure une heure, téléphone verrouillé entre les séries : le navigateur peut fermer l'onglet, et un
   retour en arrière malheureux effaçait tout. Ce qui est saisi est donc gardé SUR L'APPAREIL jusqu'à
   l'enregistrement, puis effacé. Rien ne part en ligne avant « Enregistrer la séance », et ce qui est
   enregistré n'a pas changé de forme (les coches ne servent qu'à l'écran). */
const BR_LS = "brouillons_v1", BR_MS = 36 * 3600 * 1000;
function brAll() {
  const o = lsGet(BR_LS), out = {}, now = Date.now();
  if (!o || typeof o !== "object") return out;
  let vieux = false;
  Object.entries(o).forEach(([k, v]) => { if (v && now - (Number(v.at) || 0) < BR_MS) out[k] = v; else vieux = true; });
  if (vieux) { if (Object.keys(out).length) lsSet(BR_LS, out); else lsDel(BR_LS); }
  return out;
}
/* une clé par personne, par cycle et par séance (ou par bilan) : deux comptes sur un même téléphone ne se mélangent pas */
function brKey(kind, src, plan, id) { return [kind, (src && src.cid) || "local", (plan && plan.start) || "", (plan && plan.cycle) || 1, id].join("|"); }
function brGet(k) { return brAll()[k] || null; }
function brSet(k, v) { const o = brAll(); o[k] = { ...v, at: Date.now() }; lsSet(BR_LS, o); }
function brDel(k) { const o = brAll(); if (!o[k]) return; delete o[k]; if (Object.keys(o).length) lsSet(BR_LS, o); else lsDel(BR_LS); }

/* « 3 min », « 2-3 min », « 75 à 90 s », « 1 min 30 » : durée de récupération prescrite, borne haute.
   Ce qui n'est pas une durée (« retour en marchant ») rend null : pas de minuteur, plutôt qu'un minuteur faux. */
function restSecs(t) {
  const m = /(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|à)\s*(\d+(?:[.,]\d+)?))?\s*(min|s)(?![a-zà-ÿ])(?:\s*(\d{1,2})(?!\s*[\d×x%a-zà-ÿ]))?/i.exec(String(t || ""));
  if (!m) return null;
  const v = Number(String(m[2] || m[1]).replace(",", "."));
  const s = Math.round(m[3].toLowerCase() === "min" ? v * 60 + (m[4] ? Number(m[4]) : 0) : v);
  return s >= 10 && s <= 900 ? s : null;
}

/* barre du bas pendant la séance : où j'en suis, puis le décompte de la récupération.
   Le décompte part d'une heure de fin, pas d'un compteur : il reste juste quand le téléphone se verrouille. */
function SeanceBar({ fait, total, rest, setRest, suivant }) {
  const [now, setNow] = useState(() => Date.now());
  const wake = useRef(null), sonne = useRef(null);
  const end = rest ? rest.end : 0;
  useEffect(() => {
    if (!end) return undefined;
    setNow(Date.now());
    try { navigator.wakeLock && navigator.wakeLock.request("screen").then((w) => { wake.current = w; }, () => {}); } catch (e) {}
    const t = setInterval(() => {
      const n = Date.now(); setNow(n);
      if (n >= end && sonne.current !== end) {
        sonne.current = end;
        /* revenu longtemps après (téléphone verrouillé) : on ne sonne pas pour une récupération déjà oubliée */
        if (n - end < 4000) { beep(1200, 0.4); try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {} }
      }
      if (n - end > 120000) setRest(null);
    }, 250);
    return () => { clearInterval(t); try { wake.current && wake.current.release(); } catch (e) {} wake.current = null; };
  }, [end]);
  const left = rest ? Math.max(0, (rest.end - now) / 1000) : 0;
  const plus = (s) => setRest({ end: Math.max(Date.now(), rest.end) + s * 1000, total: rest.total + s });
  return html`<div className=${"sbar" + (rest ? " on" : "")} role="region" aria-label="Ma séance en cours">
    <div className="sbar-p"><span style=${{ width: (rest ? clamp((100 * left) / (rest.total || 1), 0, 100) : total ? (100 * fait) / total : 0) + "%" }}></span></div>
    ${rest ? html`<div className="sbar-r"><div className="sbar-t"><b role="timer">${left > 0 ? fmtClock(left) : "0:00"}</b><span>${left > 0 ? "Récupération" : "C'est reparti !"}</span></div>
        <div className="sbar-b">${left > 0 ? html`<button type="button" onClick=${() => plus(30)}>+30 s</button>` : null}<button type="button" onClick=${() => setRest(null)}>${left > 0 ? "Passer" : "Fermer"}</button></div></div>`
      : html`<div className="sbar-r"><div className="sbar-t"><b>${fait + " / " + total}</b><span>exercices faits</span></div>
        <div className="sbar-b"><button type="button" onClick=${suivant}>${fait >= total ? "Terminer" : "Exercice suivant"}</button></div></div>`}
  </div>`;
}

/* espaces insécables d'un titre français : « : », « ? » et « % » ne passent jamais seuls à la ligne */
function nbTxt(s) { return s === null || s === undefined ? s : String(s).replace(/ ([:;?!%€»])/g, "\u00a0$1").replace(/« /g, "«\u00a0"); }
/* iPhone : le son n'est permis qu'à partir d'un geste. On le prépare quand le client coche sa série. */
function bipPret() { try { _ac = _ac || new (window.AudioContext || window.webkitAudioContext)(); if (_ac.state === "suspended") _ac.resume(); } catch (e) {} }

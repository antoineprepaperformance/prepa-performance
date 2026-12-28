/* ===== « À traiter » : Vu, À gérer, Géré (espace coach) =====
   Demande d'Antoine (28 décembre 2026) : cocher chaque point, parce qu'ils restaient affichés tant que leur cause durait.
   - Vu : lu, rien à faire ; le point quitte la liste. Un point rouge (douleur, alerte, remboursement, résiliation) reste
     affiché, estompé, jusqu'à « Géré » : ceux-là ne se rangent pas d'un simple coup d'œil.
   - À gérer : noté, il reste dans la liste.
   - Géré : rangé dans l'onglet « Gérés », d'où il peut revenir.
   Un point rangé revient seulement s'il y a du nouveau. Chaque point porte donc un type (id) et une version (v) : la séance,
   le message, la commande ou la semaine en cause. Même version : il reste rangé ; autre version : c'est un nouveau point.
   La version ne contient jamais un nombre qui change tout seul chaque jour (« depuis 9 j »), sinon tout reviendrait le lendemain.
   Rangement : coachnotes/_atraiter, lu et écrit par le coach seul (règles Firestore inchangées). Rien de lisible n'y est
   écrit sur un client : un type et une empreinte, jamais une valeur de douleur ni un texte. */
const AF_ETATS = [{ v: "vu", n: "Vu" }, { v: "gerer", n: "À gérer" }, { v: "gere", n: "Géré" }];
const AF_GARDE_J = 180;
const AF_VIDE = {}; // toujours le même objet : sans coche, la liste des clients ne doit pas se recalculer à chaque affichage
function afHash(v) { const s = String(v ?? ""); let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + "." + s.length; }
function afKey(cid, id) { return String(cid) + "|" + id; }
/* une version peut être une liste (demandes du site, prix, liens) : en régler une partie n'est pas du nouveau, en recevoir une de plus si */
function afVersion(v) { return Array.isArray(v) ? v.map(afHash) : afHash(v); }
function afEtat(etats, cid, id, v) {
  const x = etats && etats[afKey(cid, id)];
  if (!x) return null;
  const now = afVersion(v);
  return (Array.isArray(now) ? Array.isArray(x.v) && now.every((h) => x.v.includes(h)) : x.v === now) ? x.e : null;
}
function afRange(etat, tone) { return etat === "gere" || (etat === "vu" && tone !== "bad"); }
/* lundi de la semaine : version de repli d'un signal qui n'a pas de date propre (il revient la semaine suivante s'il dure) */
function afSemaine(iso) { const d = parseISO(iso); return addDays(iso, -((d.getDay() + 6) % 7)); }
/* nouvel état ; au passage, on oublie les clients disparus et les coches de plus de six mois */
function afPose(etats, x, e, cids) {
  const lim = addDays(todayISO(), -AF_GARDE_J), out = {};
  Object.entries(etats || {}).forEach(([k, s]) => {
    const cid = k.split("|")[0];
    if (s && String(s.at || "") >= lim && (cid.startsWith("_") || !cids || cids.includes(cid))) out[k] = s;
  });
  const k = afKey(x.cle, x.id);
  if (e) out[k] = { e, v: afVersion(x.v), at: nowISO() }; else delete out[k];
  return out;
}
/* les coches, en direct ; sans base (aperçu), elles vivent le temps de la page */
function useAfEtats(db, doc, cids) {
  const toast = useToast();
  const [loc, setLoc] = useState(AF_VIDE);
  const etats = (db ? doc && doc.items : loc) || AF_VIDE;
  const cur = useRef(etats); // dernière version connue, pour deux coches d'affilée avant le retour de la base
  useEffect(() => { cur.current = etats; }, [doc, loc]);
  const marquer = async (x, e) => {
    const prev = cur.current, next = afPose(prev, x, e, cids);
    cur.current = next;
    if (!db) setLoc(next);
    else {
      try { await dbSet(db, "coachnotes/_atraiter", { items: next, at: nowISO() }); }
      catch (err) { cur.current = prev; toast("Enregistrement impossible" + errWhy(err, true), "bad"); return; }
    }
    if (!e) toast("Remis dans la liste.", "ok");
    else if (e === "gerer") toast("Noté « à gérer » : il reste dans ta liste.", "ok");
    else if (e === "vu") toast(x.tone === "bad" ? "Vu. Un point rouge reste affiché jusqu'à « Géré »." : "Rangé dans « Vus ».", "ok");
    else toast("Rangé dans « Gérés »." + (x.fait ? " " + x.fait : ""), x.fait ? "warn" : "ok");
  };
  return [etats, marquer];
}
/* un point : la pastille mène là où l'on agit, les trois cases disent où tu en es (recliquer une case l'enlève) */
function AfPoint({ x, marquer }) {
  return html`<div className=${"af-pt" + (x.etat ? " " + x.etat : "")}>
    <button type="button" className="af-p" onClick=${x.go}><${Pill} tone=${x.tone}>${x.n}</${Pill}></button>
    <div className="af-c" role="group" aria-label=${"Où en est : " + x.n}>${AF_ETATS.map((s) => html`<button key=${s.v} type="button" className=${"af-b" + (x.etat === s.v ? " on" : "")}
      aria-pressed=${x.etat === s.v} onClick=${() => marquer(x, x.etat === s.v ? null : s.v)}><span className="af-x" aria-hidden="true"></span>${s.n}</button>`)}</div></div>`;
}

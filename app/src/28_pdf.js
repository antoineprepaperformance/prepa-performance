/* ===== Séances en PDF : le coach dépose un PDF (programme Sur mesure, séance écrite à part), le client l'ouvre depuis son programme =====
   Gratuit : le fichier est rangé dans la base (Firestore, offre Spark) en morceaux de 800 000 caractères, dans le dossier du client
   (clients/{id}/pdfs pour la liste, clients/{id}/pdfparts pour le contenu, lu seulement à l'ouverture). 3 Mo au plus par fichier. */
const PDF_MAX = 3 * 1024 * 1024, PDF_CHUNK = 800000;
function pdfList(data) { return Object.entries((data && data.pdfs) || {}).filter(([, m]) => m && m.n).map(([id, m]) => ({ id, ...m })).sort((a, b) => (Number(a.w) || 99) - (Number(b.w) || 99) || String(b.at).localeCompare(String(a.at))); }
function pdfBlob(b64) {
  const bin = atob(b64), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new Blob([u], { type: "application/pdf" });
}
function fileB64(file) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).replace(/^data:[^,]*,/, "")); r.onerror = () => rej(r.error); r.readAsDataURL(file); });
}
function pdfWhen(m) { return (m.w ? WK + m.w : "Tout le cycle") + " · " + fmtD(m.at); }

/* côté client : ouverture en deux temps (le fichier est chargé, puis un vrai lien s'ouvre : les téléphones bloquent les fenêtres ouvertes après un délai) */
function pdfFileName(m) { return String(m.n).replace(/[^\p{L}\p{N} _-]+/gu, "").trim().replace(/\s+/g, "-").slice(0, 60) + ".pdf"; }
function usePdfOpen(src) {
  const toast = useToast();
  const [open, setOpen] = useState({});
  const [busy, setBusy] = useState(null);
  /* les adresses déjà ouvertes passent par une référence : au démontage, la fonction de nettoyage doit voir
     les dernières, pas l'objet vide du premier rendu */
  const urls = useRef({});
  useEffect(() => () => Object.values(urls.current).forEach((u) => { try { URL.revokeObjectURL(u); } catch (e) {} }), []);
  const load = async (m) => {
    setBusy(m.id);
    try {
      const b64 = await src.loadPdf(m.id, m.parts || 1);
      if (!b64) throw new Error("vide");
      const u = URL.createObjectURL(pdfBlob(b64));
      urls.current[m.id] = u;
      setOpen((o) => ({ ...o, [m.id]: u }));
    } catch (e) { toast("Ouverture impossible : vérifie ta connexion et réessaie.", "warn"); }
    setBusy(null);
  };
  return { open, busy, load };
}
/* when=false : dans une séance, la ligne « Semaine 3 · 12 mars » n'apprend rien (le client y est déjà) ; sa
   note, elle, est une consigne d'Antoine et reste affichée */
function PdfRows({ list, src, when }) {
  const { open, busy, load } = usePdfOpen(src);
  const sous = (m) => (when === false ? m.note || "" : pdfWhen(m) + (m.note ? " · " + m.note : ""));
  return html`<ul className="rlist">${list.map((m) => html`<li key=${m.id}><span className="stack-s"><b>${m.n}</b>${sous(m) ? html`<span className="small muted">${sous(m)}</span>` : null}</span>
    ${open[m.id] ? html`<span className="btnrow"><a className="btn primary sm" href=${open[m.id]} target="_blank" rel="noopener">Afficher</a><a className="btn ghost sm" href=${open[m.id]} download=${pdfFileName(m)}>Télécharger</a></span>`
      : html`<${Btn} small onClick=${() => load(m)} disabled=${busy === m.id}>${busy === m.id ? "Chargement…" : "Ouvrir"}</${Btn}>`}</li>`)}</ul>`;
}
function ClientPdfs({ data, src }) {
  const list = pdfList(data);
  if (!list.length || !src || !src.loadPdf) return null;
  return html`<${Card} title="Mes séances écrites par Antoine" sub="Les PDF qu'il a préparés pour toi : ouvre-les ici, ou télécharge-les pour la salle">
    <${PdfRows} list=${list} src=${src} />
  </${Card}>`;
}
/* le même PDF, à portée de main pendant la séance : l'athlète avance dans l'application (il coche ses séries,
   son programme progresse) et garde le document d'Antoine sous les yeux quand une consigne n'est pas claire.
   On ne montre que ce qui concerne cette séance : le PDF d'où vient le programme (prog.pdfSrc, posé par
   l'import) et celui rattaché à cette semaine-là. */
function sessionPdfs(data, prog, w) {
  return pdfList(data).filter((m) => (prog && prog.pdfSrc && m.id === prog.pdfSrc) || (m.w && Number(m.w) === Number(w)));
}
function SessionPdf({ data, src, prog, w }) {
  const list = sessionPdfs(data, prog, w);
  if (!list.length || !src || !src.loadPdf) return null;
  return html`<div className="wu"><b>Le document écrit par Antoine</b>
    <p className="muted small">Si une consigne n'est pas claire, ouvre son PDF : c'est la même séance, en détail.</p>
    <${PdfRows} list=${list} src=${src} when=${false} /></div>`;
}

/* côté coach : déposer, nommer, rattacher à une semaine, retirer, ou transformer en programme (31_pdfimport.js) */
function CoachPdfs({ data, src, plan, prog, exo, edit, db }) {
  const toast = useToast();
  const ai = useAI();
  const list = pdfList(data);
  const [f, setF] = useState({ file: null, n: "", w: "", note: "" });
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(null);
  const [fk, setFk] = useState(0);
  const [imp, setImp] = useState(null);
  const [impErr, setImpErr] = useState({});
  const doImport = async (m) => {
    if (!ai.sample) { toast("Coach IA indisponible ici : ouvre l'application depuis ton compte Claude.", "warn"); return; }
    setImpErr((o) => ({ ...o, [m.id]: "" }));
    setImp({ id: m.id, step: 0, total: 1 });
    try {
      const b64 = await src.loadPdf(m.id, m.parts || 1);
      if (!b64) throw new Error("vide");
      const text = await extractPdfText(pdfBlob(b64));
      if (!text || text.replace(/\s/g, "").length < 60) throw Object.assign(new Error("texte introuvable"), { code: "no_text" });
      const doc = await importProgramFromText(text, exo, ai.sample, (step, total) => setImp({ id: m.id, step, total }));
      if (!doc.n || doc.n === "Programme importé") doc.n = m.n;
      /* le PDF d'origine reste rattaché au programme : le client retrouve le document d'Antoine dans sa séance
         même, pas seulement dans la liste de son programme (ClientPdfs / SessionPdf) */
      doc.pdfSrc = m.id;
      /* enregistré tout de suite (pas seulement à l'ouverture de l'éditeur) et mis directement à la place du
         programme de ce client : l'athlète ne doit jamais se retrouver avec deux programmes à la fois. Modifier
         ensuite dans l'éditeur (ouvert juste après pour relecture) met à jour ce même programme, déjà assigné. */
      if (db) {
        const out = { ...doc }; delete out.id; delete out.isNew; out.updatedAt = nowISO();
        await dbSet(db, "library/" + doc.id, out);
      }
      /* durée lue dans le document (31_pdfimport.js), pas le nombre de blocs × 4 : un programme de 8 ou 12
         semaines ne doit pas s'arrêter à la semaine 4 chez l'athlète */
      const nw = Number(doc.weeks) || doc.blocks.length * 4;
      /* retransformer LE MÊME PDF (document corrigé, ou suite ajoutée dedans) ne renvoie pas l'athlète en
         semaine 1 : il garde sa date de départ et continue son cycle là où il en est — c'est ainsi qu'un
         client bloqué récupère la suite de son programme. Un autre PDF démarre bien un nouveau cycle. */
      const suite = !!(plan && plan.start && prog && prog.pdfSrc === m.id);
      if (plan) await src.setPlan({ ...plan, programId: doc.id, start: suite ? plan.start : todayISO(), weeks: nw, updatedAt: nowISO() });
      edit(doc);
      const commence = !!(plan && plan.start && plan.start <= todayISO());
      toast((!plan ? "Brouillon créé sur " + plural(nw, "semaine") + " : ce client n'a pas encore de programme actif, assigne-le depuis l'onglet Plan une fois son programme activé."
        : "Programme de ce client remplacé par celui du PDF, sur " + plural(nw, "semaine") + "."
          + (suite ? " Il reprend là où il en est, pas en semaine 1." : commence ? " Nouveau cycle à partir d'aujourd'hui : pour qu'il reprenne où il en était, remets sa date de départ dans l'onglet Plan." : "")
          + " Relis chaque séance, corrige ce qu'il faut, puis enregistre.")
        + (doc.cut ? " Attention : le document en compte " + (nw + doc.cut) + " en tout, " + plural(doc.cut, "dernière semaine", "dernières semaines") + " à ajouter à la main." : ""), "ok");
    } catch (e) { setImpErr((o) => ({ ...o, [m.id]: importErrText(e) })); }
    setImp(null);
  };
  const weeks = plan ? plan.weeks : 12;
  const pick = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) { toast("Choisis un fichier PDF.", "warn"); e.target.value = ""; return; }
    if (file.size > PDF_MAX) { toast("Fichier trop lourd : 3 Mo au plus (exporte-le en « taille réduite »).", "warn"); e.target.value = ""; return; }
    setF((o) => ({ ...o, file, n: o.n || file.name.replace(/\.pdf$/i, "") }));
  };
  const send = async () => {
    if (!f.file || !f.n.trim()) { toast("Choisis un PDF et donne-lui un titre.", "warn"); return; }
    setBusy(true);
    try {
      const b64 = await fileB64(f.file);
      const parts = []; for (let i = 0; i < b64.length; i += PDF_CHUNK) parts.push(b64.slice(i, i + PDF_CHUNK));
      const id = "p" + Date.now().toString(36);
      await src.savePdf(id, { n: f.n.trim().slice(0, 80), w: num(f.w) || null, note: f.note.trim().slice(0, 140), at: nowISO(), size: f.file.size, by: "coach" }, parts);
      toast("PDF envoyé : ton client le trouve dans son programme.", "ok");
      setF({ file: null, n: "", w: "", note: "" }); setFk((k) => k + 1);
    } catch (e) { toast("Envoi impossible (connexion, ou fichier trop lourd pour cette version).", "bad"); }
    setBusy(false);
  };
  const del = async (m) => {
    if (sure !== m.id) { setSure(m.id); return; }
    setSure(null);
    try { await src.deletePdf(m.id, m.parts || 1); toast("PDF retiré.", "ok"); } catch (e) { toast("Suppression impossible.", "bad"); }
  };
  return html`<div className="stack">
    <${Card} title="Envoyer une séance en PDF" sub=${"Idéal pour le Sur mesure : ton client l'ouvre d'un clic dans son programme. 3 Mo au plus, gratuit." + (plan && plan.offer !== "surmesure" ? " (Ce client n'est pas en Sur mesure : il le verra quand même.)" : "")}>
      <div className="form">
        <${Field} label="Fichier PDF" id="pdf-file"><input key=${fk} id="pdf-file" type="file" accept="application/pdf,.pdf" onChange=${pick} /></${Field}>
        <${Field} label="Titre" id="pdf-n"><input id="pdf-n" value=${f.n} maxLength="80" placeholder="Bloc 2 · semaine type, séance terrain…" onChange=${(e) => setF({ ...f, n: e.target.value })} /></${Field}>
        <div className="row2"><${Field} label="Semaine" id="pdf-w"><select id="pdf-w" value=${f.w} onChange=${(e) => setF({ ...f, w: e.target.value })}>
            <option value="">Tout le cycle</option>${Array.from({ length: weeks }, (_, i) => html`<option key=${i} value=${i + 1}>Semaine ${i + 1}</option>`)}</select></${Field}>
          <${Field} label="Petit mot (facultatif)" id="pdf-note"><input id="pdf-note" value=${f.note} maxLength="140" onChange=${(e) => setF({ ...f, note: e.target.value })} /></${Field}></div>
        <div className="actions"><${Btn} onClick=${send} disabled=${busy || !f.file}>${busy ? "Envoi…" : "Envoyer au client"}</${Btn}></div>
      </div>
    </${Card}>
    <${Card} title="PDF de ce client" sub=${list.length ? list.length + " fichier" + (list.length > 1 ? "s" : "") : "Aucun pour l'instant"}>
      ${list.length ? html`<ul className="rlist">${list.map((m) => html`<li key=${m.id}><span className="stack-s"><b>${m.n}</b><span className="small muted">${pdfWhen(m)} · ${fmtN((m.size || 0) / 1048576, 1)} Mo${m.note ? " · " + m.note : ""}</span>
          ${impErr[m.id] ? html`<span className="small warn-t">${impErr[m.id]}</span>` : null}</span>
        <span className="btnrow"><${Btn} small kind="ghost" onClick=${() => doImport(m)} disabled=${!!imp}>${imp && imp.id === m.id ? "Transformation " + imp.step + "/" + imp.total + "…" : "Transformer en programme"}</${Btn}>
        <${Btn} small kind="quiet" onClick=${() => del(m)} disabled=${!!imp}>${sure === m.id ? "Confirmer le retrait" : "Retirer"}</${Btn}></span></li>`)}</ul>`
        : html`<p className="small muted">Les PDF envoyés apparaissent ici et dans l'onglet Programme du client.</p>`}
      ${list.length ? html`<p className="muted small">« Transformer en programme » lit le texte du PDF et en propose une version avec cases à cocher, comme un programme normal : elle remplace tout de suite le programme actuel de ce client (il ne peut pas en suivre deux à la fois), relis-la et corrige ce qu'il faut puis enregistre.${plan ? "" : " Ce client n'a pas encore de programme actif : le brouillon est créé dans Programmes, à assigner une fois son programme activé."}</p>` : null}
    </${Card}>
  </div>`;
}

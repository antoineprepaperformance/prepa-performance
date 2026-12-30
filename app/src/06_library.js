/* ===== Bibliothèque : programmes, séances, exercices, réglages ===== */
function Library({ lib, db, open, edit }) {
  const custom = Object.entries(lib || {}).filter(([, d]) => d.kind === "program");
  const sessions = Object.entries(lib || {}).filter(([, d]) => d.kind === "session");
  const newSession = () => edit({ id: rid("s_"), kind: "session", t: "Nouvelle séance", focus: "", lieu: "Salle", wu: WU_DEFAULT, items: [{ e: "squat_goblet", t: "H12" }], isNew: true });
  const newProgram = () => edit({ id: rid("c_"), kind: "program", n: "Nouveau programme", short: "", desc: "", lieu: "Salle", maison: false, tests: ["poids"], better: {}, habits: [], refs: [],
    blocks: [{ n: "Bloc 1", focus: "", sessions: ["A", "B", "C"].map((id) => ({ id, t: "Séance " + id, focus: "", lieu: "Salle", wu: WU_DEFAULT, items: [] })) }], isNew: true });
  return html`<div className="stack">
    <header className="page-h"><div><h1>Programmes</h1><p className="muted">8 programmes standard en 3 blocs de 4 semaines, plus tes créations.</p></div>
      <div className="btnrow"><${Btn} onClick=${newSession}>Créer une séance</${Btn}><${Btn} kind="ghost" onClick=${newProgram}>Créer un programme</${Btn}></div></header>
    <h2 className="sec">Programmes standard</h2>
    <div className="pgrid wide">${PROGS.map((p) => html`<button key=${p.id} type="button" className="pcard" onClick=${() => open(p)}>
      <b>${p.n}</b><span>${p.short}</span><small>${p.lieu} · ${p.blocks.map((b) => b.n).join(" › ")}</small></button>`)}</div>
    <h2 className="sec">Mes programmes</h2>
    ${custom.length ? html`<div className="pgrid wide">${custom.map(([id, d]) => html`<button key=${id} type="button" className="pcard mine" onClick=${() => open({ ...d, id })}>
      <b>${d.n}</b><span>${d.short || "Programme personnalisé"}</span><small>${plural(d.blocks.length, "bloc")} · ${d.blocks.reduce((s, b) => s + b.sessions.length, 0)} séances</small></button>`)}</div>`
      : html`<p className="muted small">Duplique un programme standard pour l'adapter, ou crée le tien.</p>`}
    <h2 className="sec">Mes séances</h2>
    ${sessions.length ? html`<div className="slist">${sessions.map(([id, s]) => html`<button key=${id} type="button" className="srow" onClick=${() => edit({ ...s, id })}>
      <span className="srow-id">+</span><span className="srow-t"><b>${s.t}</b><span className="muted small">${s.focus || ""} · ${plural((s.items || []).length, "exercice")}</span></span><span className="srow-s">›</span></button>`)}</div>`
      : html`<p className="muted small">Une séance perso peut être ajoutée au plan de n'importe quel client, sur la semaine de ton choix.</p>`}
    <h2 className="sec">Séances terrain par sport</h2>
    <${TerrainLibrary} />
  </div>`;
}
const WU_DEFAULT = "10 min : 5 min de cardio léger, mobilité des hanches et des chevilles, puis 2 séries progressives du premier exercice.";
/* jours de la semaine, lundi en premier (s.day : 0 = lundi … 6 = dimanche), pour caler une séance sur un jour précis
   d'un programme importé (séances bi-quotidiennes comprises, via s.moment) plutôt que de la répartir automatiquement */
const JOURS_LUN = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

function ProgramViewer({ prog, lib, exo, db, onBack, edit }) {
  const toast = useToast();
  const [b, setB] = useState(0);
  const [wib, setWib] = useState(1);
  const [confirm, setConfirm] = useState(false);
  const isCustom = !PB[prog.id];
  const block = prog.blocks[b];
  const dup = () => edit({ ...clone(prog), id: rid("c_"), kind: "program", n: prog.n + " (perso)", isNew: true, from: prog.id });
  const del = async () => { try { await dbDel(db, "library/" + prog.id); toast("Programme supprimé.", "ok"); onBack(); } catch (e) { toast("Suppression impossible" + errWhy(e, true), "bad"); } };
  return html`<div className="stack">
    <button type="button" className="linkbtn back-l" onClick=${onBack}>‹ Programmes</button>
    <header className="page-h"><div><div className="eyebrow">${prog.lieu}${prog.fromPdf ? " · importé d'un PDF, à vérifier" : isCustom ? " · personnalisé" : ""}</div><h1>${prog.n}</h1><p className="muted">${prog.desc}</p></div>
      <div className="btnrow">${isCustom ? html`<${Btn} onClick=${() => edit(prog)}>Modifier</${Btn}>` : null}<${Btn} kind="ghost" onClick=${dup}>Dupliquer pour personnaliser</${Btn}></div></header>
    <div className="row-wrap"><${Seg} options=${prog.blocks.map((x, i) => ({ v: i, n: "Bloc " + (i + 1) + " · " + x.n }))} value=${b} onChange=${setB} />
      <${Seg} options=${[1, 2, 3, 4].map((x) => ({ v: x, n: "Semaine " + (b * 4 + x) }))} value=${wib} onChange=${setWib} /></div>
    <p className="muted">${block.focus}${wib === 4 && !prog.fromPdf ? " · Semaine d'allègement et tests." : ""}</p>
    <div className="grid3">${(block.sessions.some((s) => s.wib) ? block.sessions.filter((s) => !s.wib || s.wib === wib) : block.sessions).map((s) => html`<${Card} key=${s.id} title=${s.id + " · " + s.t + (s.day !== undefined && s.day !== null ? " · " + JOURS_LUN[s.day] + (s.moment === "matin" ? " matin" : s.moment === "soir" ? " soir" : "") : "")} sub=${(s.focus || "") + (s.lieu ? " · " + s.lieu : "")}>
      <ol className="plist">${s.items.map((it, i) => { const ex = exOf(it.e, "salle", prog, exo); return html`<li key=${i}><b>${ex.n}</b><span>${doseOf(it, wib).text}</span>${it.n ? html`<small>${it.n}</small>` : null}</li>`; })}</ol>
    </${Card}>`)}</div>
    <${Card} title="Tests du programme"><div className="chips">${(prog.tests || []).map((t) => html`<${Pill} key=${t}>${TESTS[t] ? TESTS[t].n : t}</${Pill}>`)}</div></${Card}>
    ${prog.science ? html`<${Card} title="Base scientifique"><p className="small">${prog.science}</p><ol className="refs">${(prog.refs || []).map((r, i) => html`<li key=${i}>${r}</li>`)}</ol></${Card}>` : null}
    ${isCustom ? html`<div className="actions">${confirm ? html`<span className="small">Supprimer ce programme ? Les clients qui l'utilisent n'auront plus de séances.</span><${Btn} kind="danger" small onClick=${del}>Supprimer</${Btn}><${Btn} kind="quiet" small onClick=${() => setConfirm(false)}>Annuler</${Btn}>`
      : html`<button type="button" className="linkbtn" onClick=${() => setConfirm(true)}>Supprimer ce programme</button>`}</div>` : null}
  </div>`;
}

/* ---------- Éditeur de programme ou de séance ---------- */
function DocEditor({ doc, db, lib, exo, onDone }) {
  const toast = useToast();
  const [d, setD] = useState(() => { const c = clone(doc); delete c.isNew; return c; });
  const [confirm, setConfirm] = useState(false);
  const save = async () => {
    if (!db) { toast("Ouvre l'application depuis claude.ai pour enregistrer.", "warn"); return; }
    const out = clone(d); delete out.id;
    out.updatedAt = nowISO();
    try { await dbSet(db, "library/" + d.id, out); toast("Enregistré.", "ok"); onDone(); } catch (e) { toast("Enregistrement impossible" + errWhy(e, true), "bad"); }
  };
  const del = async () => { try { await dbDel(db, "library/" + d.id); toast("Supprimé.", "ok"); onDone(); } catch (e) { toast("Suppression impossible" + errWhy(e, true), "bad"); } };
  const exists = !!(lib && lib[d.id]);
  if (d.kind === "session") return html`<div className="stack">
    <button type="button" className="linkbtn back-l" onClick=${onDone}>‹ Programmes</button>
    <header className="page-h"><div><div className="eyebrow">Séance perso</div><h1>${d.t || "Séance"}</h1></div><div className="btnrow"><${Btn} onClick=${save}>Enregistrer</${Btn}></div></header>
    <${SessionEditor} s=${d} onChange=${(s) => setD({ ...d, ...s })} exo=${exo} />
    <div className="actions"><${Btn} onClick=${save}>Enregistrer</${Btn}>${exists ? (confirm ? html`<${Btn} kind="danger" small onClick=${del}>Confirmer la suppression</${Btn}>` : html`<button type="button" className="linkbtn" onClick=${() => setConfirm(true)}>Supprimer</button>`) : null}</div>
  </div>`;
  const setBlock = (i, b) => setD({ ...d, blocks: d.blocks.map((x, k) => (k === i ? b : x)) });
  return html`<div className="stack">
    <button type="button" className="linkbtn back-l" onClick=${onDone}>‹ Programmes</button>
    <header className="page-h"><div><div className="eyebrow">Programme perso${d.fromPdf ? " · importé d'un PDF, à vérifier avant d'enregistrer" : d.from && PB[d.from] ? " · basé sur " + PB[d.from].n : ""}</div><h1>${d.n || "Programme"}</h1></div><div className="btnrow"><${Btn} onClick=${save}>Enregistrer</${Btn}></div></header>
    <${Card} title="Informations"><div className="form">
      <${Field} label="Nom" id="pe-n"><input id="pe-n" value=${d.n} onChange=${(e) => setD({ ...d, n: e.target.value })} /></${Field}>
      <${Field} label="Accroche" id="pe-s"><input id="pe-s" value=${d.short || ""} onChange=${(e) => setD({ ...d, short: e.target.value })} /></${Field}>
      <${Field} label="Description" id="pe-d"><textarea id="pe-d" rows="3" value=${d.desc || ""} onChange=${(e) => setD({ ...d, desc: e.target.value })}></textarea></${Field}>
      <div className="row2"><${Field} label="Lieu" id="pe-l"><input id="pe-l" value=${d.lieu || ""} onChange=${(e) => setD({ ...d, lieu: e.target.value })} /></${Field}>
        <${Field} label="Version maison"><${Seg} options=${[{ v: true, n: "Oui" }, { v: false, n: "Non" }]} value=${!!d.maison} onChange=${(v) => setD({ ...d, maison: v })} /></${Field}></div>
      <${Field} label="Tests"><div className="chips">${Object.entries(TESTS).map(([k, t]) => html`<button key=${k} type="button" className=${"chipbtn" + ((d.tests || []).includes(k) ? " on" : "")} aria-pressed=${(d.tests || []).includes(k)}
        onClick=${() => setD({ ...d, tests: (d.tests || []).includes(k) ? d.tests.filter((x) => x !== k) : [...(d.tests || []), k] })}>${t.n}</button>`)}</div></${Field}>
      <${Field} label="Habitudes quotidiennes (une par ligne)" id="pe-h"><textarea id="pe-h" rows="3" value=${(d.habits || []).join("\n")} onChange=${(e) => setD({ ...d, habits: e.target.value.split("\n").map((x) => x.trim()).filter(Boolean) })}></textarea></${Field}>
    </div></${Card}>
    ${d.blocks.map((b, i) => html`<${Card} key=${i} title=${"Bloc " + (i + 1) + " · semaines " + (i * 4 + 1) + " à " + (i * 4 + 4)}
      action=${d.blocks.length > 1 ? html`<button type="button" className="linkbtn" onClick=${() => setD({ ...d, blocks: d.blocks.filter((_, k) => k !== i) })}>Retirer le bloc</button>` : null}>
      <div className="form"><div className="row2"><${Field} label="Nom du bloc" id=${"b-n-" + i}><input id=${"b-n-" + i} value=${b.n} onChange=${(e) => setBlock(i, { ...b, n: e.target.value })} /></${Field}>
        <${Field} label="Objectif du bloc" id=${"b-f-" + i}><input id=${"b-f-" + i} value=${b.focus || ""} onChange=${(e) => setBlock(i, { ...b, focus: e.target.value })} /></${Field}></div></div>
      ${b.sessions.map((s, k) => { const setS = (ns) => setBlock(i, { ...b, sessions: b.sessions.map((x, j) => (j === k ? { ...x, ...ns } : x)) });
        return html`<details key=${k} className="sess-ed" open=${k === 0 && i === 0}><summary><b>Séance ${s.id}</b> · ${s.t} <span className="muted small">${plural(s.items.length, "exercice")}</span></summary>
        <div className="row3"><${Field} label="Semaine du bloc" id=${"sw-" + i + "-" + k} hint="Pour un programme importé où chaque semaine a son propre contenu (pas de répétition).">
            <select id=${"sw-" + i + "-" + k} value=${s.wib || ""} onChange=${(e) => setS({ wib: e.target.value ? Number(e.target.value) : undefined })}>
              <option value="">Toutes les semaines du bloc</option>${[1, 2, 3, 4].map((x) => html`<option key=${x} value=${x}>Semaine ${x} du bloc seulement</option>`)}</select></${Field}>
          <${Field} label="Jour fixe" id=${"sd-" + i + "-" + k}><select id=${"sd-" + i + "-" + k} value=${s.day ?? ""} onChange=${(e) => setS({ day: e.target.value === "" ? undefined : Number(e.target.value), moment: e.target.value === "" ? undefined : s.moment })}>
              <option value="">Réparti automatiquement</option>${JOURS_LUN.map((n, x) => html`<option key=${x} value=${x}>${n}</option>`)}</select></${Field}>
          <${Field} label="Moment" id=${"sm-" + i + "-" + k}><select id=${"sm-" + i + "-" + k} value=${s.moment || ""} disabled=${s.day === undefined || s.day === null} onChange=${(e) => setS({ moment: e.target.value || undefined })}>
              <option value="">Journée</option><option value="matin">Matin</option><option value="soir">Après-midi / soir</option></select></${Field}></div>
        <${SessionEditor} s=${s} exo=${exo} onChange=${setS} />
        ${b.sessions.length > 1 ? html`<button type="button" className="linkbtn" onClick=${() => setBlock(i, { ...b, sessions: b.sessions.filter((_, j) => j !== k) })}>Retirer la séance ${s.id}</button>` : null}
      </details>`; })}
      ${b.sessions.length < 6 ? html`<${Btn} kind="ghost" small onClick=${() => setBlock(i, { ...b, sessions: [...b.sessions, { id: "ABCDEF"[b.sessions.length], t: "Séance " + "ABCDEF"[b.sessions.length], focus: "", lieu: "Salle", wu: WU_DEFAULT, items: [] }] })}>Ajouter une séance</${Btn}>` : null}
    </${Card}>`)}
    ${d.blocks.length < 3 ? html`<${Btn} kind="ghost" onClick=${() => setD({ ...d, blocks: [...d.blocks, clone(d.blocks[d.blocks.length - 1])].map((x, i) => (i === d.blocks.length ? { ...x, n: "Bloc " + (i + 1) } : x)) })}>Ajouter un bloc (copie du précédent)</${Btn}>` : null}
    <div className="actions"><${Btn} onClick=${save}>Enregistrer le programme</${Btn}>${exists ? (confirm ? html`<${Btn} kind="danger" small onClick=${del}>Confirmer la suppression</${Btn}>` : html`<button type="button" className="linkbtn" onClick=${() => setConfirm(true)}>Supprimer</button>`) : null}</div>
  </div>`;
}
function exerciseOptions(exo) {
  const custom = Object.values(exo || {}).filter((x) => x && x.custom);
  const all = [...EXLIB, ...custom];
  const cats = [...new Set(all.map((e) => e.c))];
  return cats.map((c) => ({ c, items: all.filter((e) => e.c === c).sort((a, b) => a.n.localeCompare(b.n)) }));
}
function SessionEditor({ s, onChange, exo }) {
  const opts = useMemo(() => exerciseOptions(exo), [exo]);
  const setItem = (i, it) => onChange({ items: s.items.map((x, k) => (k === i ? it : x)) });
  const move = (i, d) => { const a = s.items.slice(); const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; onChange({ items: a }); };
  const uid = useMemo(() => rid("se"), []);
  return html`<div className="form sess">
    <div className="row2"><${Field} label="Titre" id=${uid + "t"}><input id=${uid + "t"} value=${s.t || ""} onChange=${(e) => onChange({ t: e.target.value })} /></${Field}>
      <${Field} label="Lieu" id=${uid + "l"}><input id=${uid + "l"} value=${s.lieu || ""} onChange=${(e) => onChange({ lieu: e.target.value })} /></${Field}></div>
    <${Field} label="Objectif de la séance" id=${uid + "f"}><input id=${uid + "f"} value=${s.focus || ""} onChange=${(e) => onChange({ focus: e.target.value })} /></${Field}>
    <${Field} label="Échauffement" id=${uid + "w"}><textarea id=${uid + "w"} rows="2" value=${s.wu || ""} onChange=${(e) => onChange({ wu: e.target.value })}></textarea></${Field}>
    <div className="items">${s.items.map((it, i) => {
      const mode = it.free !== undefined ? "fixe" : it.w ? "libre" : (it.t || "H12");
      return html`<div className="item" key=${i}>
        <div className="item-h"><span className="exc-n">${i + 1}</span>
          <select id=${uid + "e" + i} aria-label="Exercice" value=${it.e} onChange=${(e) => setItem(i, { ...it, e: e.target.value })}>${opts.map((g) => html`<optgroup key=${g.c} label=${g.c}>${g.items.map((x) => html`<option key=${x.id} value=${x.id}>${x.n}</option>`)}</optgroup>`)}</select>
          <div className="item-btns"><button type="button" onClick=${() => move(i, -1)} aria-label="Monter">↑</button><button type="button" onClick=${() => move(i, 1)} aria-label="Descendre">↓</button>
            <button type="button" onClick=${() => onChange({ items: s.items.filter((_, k) => k !== i) })} aria-label="Retirer">×</button></div></div>
        <div className="row2"><select id=${uid + "m" + i} aria-label="Dose" value=${mode} onChange=${(e) => { const v = e.target.value; if (v === "libre") { const w = [1, 2, 3, 4].map((x) => doseOf(it, x).text); setItem(i, { e: it.e, w, n: it.n }); } else if (v === "fixe") { setItem(i, { e: it.e, free: it.free || it.r || "", n: it.n }); } else setItem(i, { e: it.e, t: v, r: it.r, n: it.n }); }}>
            ${Object.entries(T).map(([k, t]) => html`<option key=${k} value=${k}>${t.label} (${t.sets[0]}×${t.reps[0]} → ${t.sets[2]}×${t.reps[2]})</option>`)}<option value="libre">Dose libre semaine par semaine</option><option value="fixe">Dose fixe (texte libre, sans progression)</option></select>
          ${mode === "fixe" || it.w ? null : html`<input id=${uid + "r" + i} aria-label="Répétitions imposées" placeholder="Répétitions imposées (ex. 8/jambe)" value=${it.r || ""} onChange=${(e) => setItem(i, { ...it, r: e.target.value || undefined })} />`}</div>
        ${mode === "fixe" ? html`<input id=${uid + "fx" + i} aria-label="Dose fixe" placeholder="Ex. 3 x 2 reps · 80 % RM · récup 2'" value=${it.free || ""} onChange=${(e) => setItem(i, { ...it, free: e.target.value })} />`
          : it.w ? html`<div className="row4">${[0, 1, 2, 3].map((k) => html`<input key=${k} id=${uid + "w" + i + k} aria-label=${"Semaine " + (k + 1)} placeholder=${"S" + (k + 1)} value=${it.w[k] || ""} onChange=${(e) => setItem(i, { ...it, w: it.w.map((x, j) => (j === k ? e.target.value : x)) })} />`)}</div>`
          : html`<p className="muted small">Semaines 1 à 4 : ${[1, 2, 3, 4].map((x) => doseOf(it, x).text.split(" · ")[0]).join(" → ")}</p>`}
        <input id=${uid + "n" + i} aria-label="Note" placeholder="Note pour le client (facultatif)" value=${it.n || ""} onChange=${(e) => setItem(i, { ...it, n: e.target.value || undefined })} />
      </div>`;
    })}</div>
    <${Btn} kind="ghost" small onClick=${() => onChange({ items: [...s.items, { e: "squat_goblet", t: "H12" }] })}>Ajouter un exercice</${Btn}>
  </div>`;
}

/* ---------- Exercices ---------- */
function ExercisesView({ exo, db }) {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("Toutes");
  const [sel, setSel] = useState(null);
  const [newOpen, setNewOpen] = useState(false);
  const custom = Object.values(exo || {}).filter((x) => x && x.custom);
  const all = [...EXLIB, ...custom];
  const cats = ["Toutes", ...new Set(all.map((e) => e.c))];
  const list = all.filter((e) => (cat === "Toutes" || e.c === cat) && (!q || (e.n + " " + e.eq).toLowerCase().includes(q.toLowerCase())));
  /* les 194 fiches d'un coup faisaient plus de 80 écrans de téléphone : 60, puis à la demande */
  const [max, setMax] = useState(60);
  useEffect(() => { setMax(60); }, [q, cat]);
  const nVideo = all.filter((e) => exo && exo[e.id] && exo[e.id].video).length;
  return html`<div className="stack">
    <header className="page-h"><div><h1>Exercices</h1><p className="muted">${all.length} exercices · ${nVideo} avec ta vidéo. Ajoute tes liens de démonstration (YouTube, Instagram) : tes clients les voient dans leurs séances.</p></div>
      <div className="btnrow"><${Btn} onClick=${() => setNewOpen(true)}>Nouvel exercice</${Btn}></div></header>
    <div className="filters"><input id="q-ex" className="search" placeholder="Rechercher" value=${q} onChange=${(e) => setQ(e.target.value)} />
      <select id="cat-ex" value=${cat} onChange=${(e) => setCat(e.target.value)}>${cats.map((c) => html`<option key=${c} value=${c}>${c}</option>`)}</select></div>
    <div className="exgrid">${list.slice(0, max).map((e) => html`<button key=${e.id} type="button" className="exitem" onClick=${() => setSel(e)}>
      ${hasMotion(e.id, e) ? html`<span className="exi-anim"><${MoveAnim} id=${e.id} ex=${e} compact=${true} autoplay=${false} /></span>` : null}<b>${e.n}</b><span className="muted small">${e.c} · ${e.eq}</span>${exo && exo[e.id] && exo[e.id].video ? html`<${Pill} tone="gold">vidéo</${Pill}>` : null}${e.custom ? html`<${Pill}>perso</${Pill}>` : null}</button>`)}</div>
    ${list.length > max ? html`<div className="center"><${Btn} kind="ghost" onClick=${() => setMax(max + 60)}>${"Afficher la suite (" + (list.length - max) + ")"}</${Btn}></div>` : null}
    <${Modal} open=${!!sel} title=${sel ? sel.n : ""} onClose=${() => setSel(null)}>${sel ? html`<${ExerciseEdit} e=${sel} ov=${exo && exo[sel.id]} db=${db} onDone=${() => setSel(null)} />` : null}</${Modal}>
    <${Modal} open=${newOpen} title="Nouvel exercice" onClose=${() => setNewOpen(false)}>${newOpen ? html`<${ExerciseEdit} e=${{ id: rid("x_"), n: "", c: "Bas du corps", eq: "", cues: [], custom: true, isNew: true }} db=${db} onDone=${() => setNewOpen(false)} />` : null}</${Modal}>
  </div>`;
}
function ExerciseEdit({ e, ov, db, onDone }) {
  const toast = useToast();
  const isCustom = !!e.custom;
  const [f, setF] = useState({ n: e.n, c: e.c, eq: e.eq, cues: (e.cues || []).join("\n"), video: (ov && ov.video) || e.video || "", note: (ov && ov.note) || "", anim: e.anim || "" });
  const save = async () => {
    if (!db) { toast("Ouvre l'application depuis claude.ai pour enregistrer.", "warn"); return; }
    if (f.video && !/^https:\/\//.test(f.video.trim())) { toast("Le lien de la vidéo doit commencer par https://", "warn"); return; }
    const out = isCustom ? { custom: true, id: e.id, n: f.n.trim() || "Exercice", c: f.c, eq: f.eq, cues: f.cues.split("\n").map((x) => x.trim()).filter(Boolean), video: f.video.trim(), note: f.note.trim(), anim: f.anim || null }
      : { video: f.video.trim(), note: f.note.trim() };
    try { await dbSet(db, "exercises/" + e.id, out); toast("Exercice enregistré.", "ok"); onDone(); } catch (err) { toast("Enregistrement impossible" + errWhy(err, true), "bad"); }
  };
  return html`<div className="form">
    ${hasMotion(e.id, { ...e, anim: f.anim }) ? html`<${MoveAnim} key=${f.anim || e.id} id=${e.id} ex=${{ ...e, anim: f.anim || e.anim }} />` : null}
    ${isCustom ? html`<${Field} label="Animation" id="xe-an" hint="Le mouvement montré à tes clients pour cet exercice."><select id="xe-an" value=${f.anim} onChange=${(x) => setF({ ...f, anim: x.target.value })}>
      <option value="">Aucune</option>${Object.keys(MOVES).sort((a, b) => (MOVES[a].n || a).localeCompare(MOVES[b].n || b)).map((k) => html`<option key=${k} value=${k}>${MOVES[k].n || k}</option>`)}</select></${Field}>` : null}
    ${isCustom ? html`<${Field} label="Nom" id="xe-n"><input id="xe-n" value=${f.n} onChange=${(x) => setF({ ...f, n: x.target.value })} /></${Field}>
      <div className="row2"><${Field} label="Catégorie" id="xe-c"><select id="xe-c" value=${f.c} onChange=${(x) => setF({ ...f, c: x.target.value })}>${CATS.map((c) => html`<option key=${c} value=${c}>${c}</option>`)}</select></${Field}>
        <${Field} label="Matériel" id="xe-eq"><input id="xe-eq" value=${f.eq} onChange=${(x) => setF({ ...f, eq: x.target.value })} /></${Field}></div>
      <${Field} label="Consignes (une par ligne)" id="xe-cu"><textarea id="xe-cu" rows="4" value=${f.cues} onChange=${(x) => setF({ ...f, cues: x.target.value })}></textarea></${Field}>`
      : html`<p className="muted small">${e.c} · ${e.eq}</p><ul className="small">${(e.cues || []).map((c, i) => html`<li key=${i}>${c}</li>`)}</ul>
        ${e.reg || e.prog ? html`<p className="small muted">${e.reg ? "Plus facile : " + e.reg + ". " : ""}${e.prog ? "Plus difficile : " + e.prog + "." : ""}</p>` : null}
        ${e.alt && EXB[e.alt] ? html`<p className="small">Version maison : <b>${EXB[e.alt].n}</b></p>` : null}`}
    <${Field} label="Lien de ta vidéo de démonstration" id="xe-v" hint="YouTube, Instagram, Google Drive… Le lien s'ouvre dans un nouvel onglet."><input id="xe-v" type="url" value=${f.video} onChange=${(x) => setF({ ...f, video: x.target.value })} placeholder="https://" /></${Field}>
    <${Field} label="Ta note (visible par les clients)" id="xe-no"><input id="xe-no" value=${f.note} onChange=${(x) => setF({ ...f, note: x.target.value })} placeholder="Ex. garde les talons au sol" /></${Field}>
    <${Btn} onClick=${save}>Enregistrer</${Btn}>
  </div>`;
}

/* ---------- Réglages ---------- */
/* site : test d'écriture dans la base (droits du coach, connexion) */
function DbTestCard({ db }) {
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (!db) { setRes({ ok: false, t: "Base non disponible : reconnecte-toi." }); return; }
    setBusy(true);
    try { await dbSet(db, "coachnotes/_test", { text: "test", at: nowISO() }); await dbDel(db, "coachnotes/_test"); setRes({ ok: true, t: "La base accepte tes enregistrements : réglages, codes et plans peuvent être enregistrés." }); }
    catch (e) { setRes({ ok: false, t: "Échec du test" + errWhy(e, true) }); }
    finally { setBusy(false); }
  };
  return html`<div className="alert"><div><b>Connexion à la base</b><p>${res ? res.t : "Vérifie en un clic que tes enregistrements arrivent bien dans ta base Firebase."}</p></div>
    <div className="btnrow">${res ? html`<${Pill} tone=${res.ok ? "ok" : "bad"}>${res.ok ? "OK" : "Refusé"}</${Pill}>` : null}<${Btn} small kind="ghost" onClick=${run} disabled=${busy}>${busy ? "Test…" : "Tester"}</${Btn}></div></div>`;
}
/* site : le coach IA est-il branché (relais joignable et IA gratuite Workers AI liée) ? */
function SiteIaStatus({ relay }) {
  const [st, setSt] = useState(null);
  const check = () => { setSt(null); (window.__siteIaState ? window.__siteIaState(relay) : Promise.resolve({ state: "absent" })).then(setSt); };
  useEffect(check, [relay]);
  const T = {
    actif: ["ok", "Actif sur le site", "Gratuit : tes clients en cours (hors Lite) ont le coach IA, la photo des repas, la description d'un repas et la lecture d'étiquette, dans la limite de l'allocation gratuite du jour." + (st && st.quota === false ? " Ajoute la liaison KV « QUOTA » au relais pour la partager équitablement entre tes clients." : "")],
    absent: ["muted", "Pas encore installé sur le site", "Gratuit : il faut le relais Cloudflare (adresse à coller dans « Adresse du relais » ci-dessus) avec la liaison Workers AI : MISE_EN_LIGNE.md, étape 9 (10 minutes, sans carte bancaire)."],
    cle: ["warn", "Relais trouvé, IA pas encore liée", "Ajoute la liaison Workers AI nommée AI au relais dans Cloudflare (MISE_EN_LIGNE.md, étape 9), puis « Revérifier »."],
    injoignable: ["warn", "Relais injoignable", "Vérifie l'adresse du relais ci-dessus (https://…workers.dev) et la variable SITE_ORIGIN dans Cloudflare."],
    adresse: ["warn", "Adresse du relais invalide", "Elle doit commencer par https://."],
  };
  const x = st ? T[st.state] || T.absent : null;
  return html`<div className="alert"><div><b>État sur le site : ${x ? x[1] : "vérification…"}</b>${x ? html`<p>${x[2]}</p>` : null}</div>
    <div className="btnrow">${x ? html`<${Pill} tone=${x[0]}>${x[0] === "ok" ? "OK" : "À faire"}</${Pill}>` : null}<${Btn} small kind="ghost" onClick=${check}>Revérifier</${Btn}></div></div>`;
}
/* Offres & réglages en six onglets : la page d'un seul tenant faisait près de 15 000 px au téléphone, avec le
   bouton « Enregistrer » tout en haut. Un onglet masque, il ne démonte pas : une saisie en cours reste là
   quand on passe d'un onglet à l'autre, et « Enregistrer » enregistre toujours tout. */
const REG_SECS = [{ v: "paiement", n: "Prix et paiement" }, { v: "legal", n: "Infos légales" }, { v: "club", n: "Clubs" }, { v: "suivi", n: "Suivi et IA" },
  { v: "vitrine", n: "Partenaire et thèmes" }, { v: "compte", n: "Compte" }, { v: "tout", n: "Tout" }];
function SettingsView({ settings, db, dl, rows, onPreview, sec0, onSec, garde }) {
  const [sec, setSec] = useState(REG_SECS.some((x) => x.v === sec0) ? sec0 : "paiement");
  useEffect(() => { if (REG_SECS.some((x) => x.v === sec0)) setSec(sec0); }, [sec0]);
  const allerSec = (v) => { setSec(v); onSec && onSec(v); try { window.scrollTo(0, 0); } catch (e) {} };
  const cache = (id) => sec !== "tout" && sec !== id;
  const toast = useToast();
  const s0 = settings || {};
  const [coach, setCoach] = useState({ name: COACH_NAME_DEFAULT, phone: "", email: "", instagram: "", ...(s0.coach || {}) });
  /* prix par formule et par durée (en semaines) : réglage « tarifs » ; l'ancienne grille (« offers », 1-2-3 mois) n'est plus reprise */
  const tarInit = (s) => Object.fromEntries(OFFERS.map((o) => [o.id, Object.fromEntries(DURS.map((d) => [d.w, String(offerPrice(s, o.id, d.w) ?? "")]))]));
  const [offers, setOffers] = useState(() => tarInit(s0));
  const smInit = () => ({ on: true, places: 5, ...(s0.surmesure || {}) });
  const [smS, setSmS] = useState(smInit);
  const [busy, setBusy] = useState(false);
  const aiInit = () => { const c = aiConf(s0, null); return { on: c.on, rules: c.rules, allow: { ...c.allow }, quota: Object.fromEntries(OFFERS.map((o) => [o.id, aiQuota(s0, o.id)])) }; };
  const [aiS, setAiS] = useState(aiInit);
  const payInit = () => ({ mode: "manuel", info: "", links: {}, ...(s0.pay || {}) });
  const [pay, setPay] = useState(payInit);
  const legInit = () => ({ ...legalInfo({}), ...(s0.legal || {}) });
  const liteInit = () => ({ on: true, mois: LITE.prix.mois, an: LITE.prix.an, nmois: (LITE.prixN || {}).mois, nan: (LITE.prixN || {}).an, portail: "", ...(s0.lite || {}) });
  const [lite, setLite] = useState(liteInit);
  /* Forfait Lite : plus vendu depuis le 17 novembre 2026. Ses réglages n'ont plus qu'une raison d'être
     affichés — un abonné encore en cours, dont le prix et le portail doivent rester justes. Sans abonné,
     la carte n'a plus rien à régler et s'en va : une offre morte dans les réglages se relit comme une
     offre vivante, et c'est ainsi qu'on finit par coller un lien de paiement qui ne servira jamais. */
  const liteVendu = liteOn(settings);
  const liteEncours = (rows || []).some((r) => !r.demo && r.plan && r.plan.offer === "lite" && (r.info ? r.info.liteOk : r.plan.status === "active"));
  /* offre club : prix par saison, par cycle et par joueur ; vente entre professionnels, sur devis */
  const clubInit = () => ({ on: true, saison: clubPrice(null, "saison"), cycle: clubPrice(null, "cycle"), joueur: clubPrice(null, "joueur"), minJ: clubMinJ(null), pionnier: true, ...(s0.club || {}) });
  const [club, setClub] = useState(clubInit);
  /* partenariat commercial : Antoine peut le couper ou changer le code sans toucher au code */
  const partInit = () => ({ ...(PARTENAIRE || {}), ...(s0.partenaire || {}) });
  const [part, setPart] = useState(partInit);
  const [msgS, setMsgS] = useState(() => msgConf(s0));
  const sanInit = () => ({ raccourci: "", ...(s0.sante || {}) });
  const [sanS, setSanS] = useState(sanInit);
  const santeKv = useSanteRelay(window.IS_SITE ? relayOf(settings) : "");
  const [vid, setVid] = useState((s0.video && s0.video.coach) || "suivi");
  const [leg, setLeg] = useState(legInit);
  const [rev, setRev] = useState(0);
  const [base, setBase] = useState(null);
  useEffect(() => { if (settings) { setCoach({ name: COACH_NAME_DEFAULT, phone: "", email: "", instagram: "", ...(settings.coach || {}) }); setOffers(tarInit(settings)); setSmS(smInit()); setAiS(aiInit()); setPay(payInit()); setLeg(legInit()); setLite(liteInit()); setClub({ on: true, saison: clubPrice(null, "saison"), cycle: clubPrice(null, "cycle"), joueur: clubPrice(null, "joueur"), minJ: clubMinJ(null), pionnier: true, ...(settings.club || {}) }); setSanS(sanInit()); setPart(partInit()); setVid((settings.video && settings.video.coach) || "suivi"); setRev((x) => x + 1); } }, [settings && settings.updatedAt]);
  /* ce qui est à l'écran diffère-t-il de ce qui est enregistré ? (affiché à côté du bouton, et rappelé si on quitte la page) */
  const vu = JSON.stringify([coach, offers, smS, aiS, pay, lite, club, part, msgS, sanS, vid, leg]);
  useEffect(() => { setBase(vu); }, [rev]);
  const sale = base !== null && base !== vu;
  useEffect(() => { if (garde) garde.current = sale ? { save } : null; });
  useEffect(() => () => { if (garde) garde.current = null; }, []);
  const badLinks = Object.entries(pay.links || {}).filter(([, v]) => v && !/^https:\/\/(buy\.stripe\.com|checkout\.stripe\.com|[a-z0-9.-]+)\//.test(v.trim()));
  const badUrl = [pay.relay, lite.portail].some((v) => v && !/^https:\/\/[a-z0-9.-]+/i.test(String(v).trim()));
  const LITE_LINKS = [["mois_abo", "Mensuel · abonnement"], ["an_abo", "Annuel · abonnement"], ["mois_avance", "Mensuel · paiement d'avance"], ["an_avance", "Annuel · paiement d'avance"]];
  const LITEN_LINKS = LITE_LINKS.map(([k, n]) => [k + "_n", n]);
  const setLink = (k, v) => setPay({ ...pay, links: { ...(pay.links || {}), [k]: v } });
  const save = async () => {
    if (!db) { toast("Ouvre l'application depuis claude.ai pour enregistrer.", "warn"); return false; }
    if (badLinks.length) { toast("Lien de paiement invalide : il doit commencer par https://", "warn"); return false; }
    if (badUrl) { toast("Adresse invalide : elle doit commencer par https://", "warn"); return false; }
    if (String(sanS.raccourci || "").trim() && !santeRacc({ sante: { raccourci: sanS.raccourci } })) { toast("Lien du raccourci invalide : il commence par https://www.icloud.com/shortcuts/", "warn"); return false; }
    const links = Object.fromEntries(Object.entries(pay.links || {}).map(([k, v]) => [k, String(v || "").trim()]).filter(([, v]) => v));
    try { await dbSet(db, "settings/app", { ...(settings || {}), video: { coach: vid }, coach, tarifs: Object.fromEntries(Object.entries(offers).map(([k, v]) => [k, Object.fromEntries(DURS.map((d) => [d.w, num(v[d.w]) || offerPrice(null, k, d.w) || 0]))])), surmesure: { on: smS.on !== false, places: clamp(Math.round(num(smS.places) || 5), 1, 50) }, ai: { on: aiS.on, rules: aiS.rules.trim(), allow: aiS.allow, quota: Object.fromEntries(OFFERS.map((o) => { const x = aiS.quota[o.id] || {}; const n = (v) => clamp(Math.round(num(v) || 0), 0, AI_QUOTA_MAX); return [o.id, { q: n(x.q), ph: n(x.ph) }]; })) },
      msg: { on: msgS.on, lite: msgS.lite }, sante: { raccourci: String(sanS.raccourci || "").trim() }, partenaire: { on: part.on !== false, nom: String(part.nom || "").trim(), quoi: String(part.quoi || "").trim(), url: String(part.url || "").trim(), code: String(part.code || "").trim().toUpperCase(), remise: clamp(Math.round(num(part.remise) || 0), 0, 100), mention: String(part.mention || "").trim(), note: String(part.note || "").trim() }, pay: { mode: pay.mode, info: String(pay.info || "").trim(), links, relay: String(pay.relay || "").trim() }, lite: { ...((settings && settings.lite && settings.lite.vente === true) ? { vente: true } : {}), on: lite.on !== false, mois: num(lite.mois) || LITE.prix.mois, an: num(lite.an) || LITE.prix.an, nmois: num(lite.nmois) || LITE.prixN.mois, nan: num(lite.nan) || LITE.prixN.an, portail: String(lite.portail || "").trim() }, club: { on: club.on !== false, saison: num(club.saison) || clubPrice(null, "saison"), cycle: num(club.cycle) || clubPrice(null, "cycle"), joueur: num(club.joueur) || clubPrice(null, "joueur"), minJ: clamp(Math.round(num(club.minJ) || clubMinJ(null)), 1, 100), pionnier: club.pionnier !== false }, legal: Object.fromEntries(Object.entries(leg).map(([k, v]) => [k, String(v || "").trim()])), updatedAt: nowISO() }); toast("Réglages enregistrés.", "ok"); return true; }
    catch (e) { toast("Enregistrement impossible" + errWhy(e, true), "bad"); return false; }
  };
  const lf = (k, n, ph, hint) => html`<${Field} label=${n} id=${"lg-" + k} hint=${hint}><input id=${"lg-" + k} value=${leg[k] || ""} placeholder=${ph || ""} onChange=${(e) => setLeg({ ...leg, [k]: e.target.value })} /></${Field}>`;
  const siteBase = (() => { try { return location.origin + location.pathname.replace(/index\.html$/, ""); } catch (e) { return ""; } })();
  const exportAll = async () => {
    if (!db || !dl) { toast("La sauvegarde n'est pas disponible dans cette vue.", "warn"); return; }
    setBusy(true);
    try {
      const out = { exportedAt: nowISO(), clients: {} };
      for (const r of rows.filter((x) => !x.demo)) {
        const base = "clients/" + r.cid;
        const sub = {};
        for (const k of ["logs", "checkins", "tests", "habits", "food", "nutri", "ai", "chat", "media", "orders", "videos", "sante", "activites", "libres", "recettes", "messages"]) { const snap = await db.collection(base + "/" + k).get(); sub[k] = Object.fromEntries(snap.docs.map((d) => [d.id, d.data()])); }
        out.clients[r.cid] = { profile: r.profile, plan: r.plan, replies: r.replies, ...sub };
      }
      const lib = await db.collection("library").get(); out.library = Object.fromEntries(lib.docs.map((d) => [d.id, d.data()]));
      const ex = await db.collection("exercises").get(); out.exercises = Object.fromEntries(ex.docs.map((d) => [d.id, d.data()]));
      await dl.save({ filename: "sauvegarde-suivi-" + todayISO() + ".json", data: JSON.stringify(out, null, 2) });
    } catch (e) { toast("Sauvegarde annulée ou impossible.", "warn"); } finally { setBusy(false); }
  };
  return html`<div className="stack">
    <div className="reg-top"><header className="page-h"><div><h1>Offres & réglages</h1></div><div className="btnrow">${sale ? html`<span className="small warn-t" role="status">Modifications non enregistrées</span>` : null}<${Btn} onClick=${save}>Enregistrer</${Btn}></div></header>
      <div className="tabs-scroll"><${Seg} id="reg-sec" options=${REG_SECS} value=${sec} onChange=${allerSec} /></div></div>
    <div className="reg-s" data-reg="paiement" hidden=${cache("paiement")}>
    <${Card} title="Paiement en ligne" sub="Le client n'a accès au programme qu'après paiement, ou avec un code que tu lui donnes">
      <div className="form">
        ${(() => { const m = payLiensManquants(settings), orf = payLiensOrphelins(settings), x2 = payLiensDoublons(settings); return (m.length || orf.length || x2.length) ? html`<div className="alert warn"><div>
          ${x2.length ? html`<b>Même lien collé pour plusieurs formules</b>
            <p>Un lien Stripe n'a qu'un seul montant : l'une de ces formules se paierait au mauvais prix.</p>
            <ul className="small">${x2.map((g) => html`<li key=${g[0]}>${g.join(" et ")}</li>`)}</ul>` : null}
          ${m.length ? html`<b>${plural(m.length, "lien de paiement manquant", "liens de paiement manquants")}</b>
            <p>Ces formules n'ont pas de lien Stripe : le client qui les choisit lit « Antoine te contacte pour le paiement » au lieu de payer en ligne.</p>
            <details><summary className="small">Voir la liste</summary><ul className="small">${m.map((x) => html`<li key=${x.cle}>${x.n + " · " + x.dur + (x.prix ? " (" + eur2(x.prix) + ")" : "") + " — champ « " + x.cle + " »"}</li>`)}</ul></details>` : null}
          ${orf.length ? html`<p className="small">${plural(orf.length, "lien ne correspond", "liens ne correspondent") + " plus à rien de vendable (restes d'une grille précédente, ou du forfait Lite qui n'est plus proposé) : " + orf.join(", ")}.</p>
            <div className="btnrow"><${Btn} small kind="ghost" onClick=${() => setPay((o) => ({ ...o, links: Object.fromEntries(Object.entries(o.links || {}).filter(([k]) => !orf.includes(k))) }))}>${plural(orf.length, "Retirer ce lien", "Retirer ces liens")}</${Btn}></div>
            <p className="muted small">Le bouton vide seulement les cases : rien n'est enregistré tant que tu n'as pas cliqué sur Enregistrer. Les paiements déjà encaissés par ces liens ne bougent pas, et tes clients en cours gardent leur accès.</p>` : null}
        </div></div>` : null; })()}
        <${Field} label="Activation après paiement"><${Seg} options=${[{ v: "manuel", n: "Je confirme moi-même" }, ...(window.IS_SITE ? [{ v: "auto", n: "Automatique (relais installé)" }] : [])]} value=${pay.mode} onChange=${(v) => setPay({ ...pay, mode: v })} /></${Field}>
        <p className="muted small">${pay.mode === "auto" ? "Le relais de paiement confirme chaque paiement Stripe et le site active l'accès tout seul, en quelques secondes." : "Chaque commande apparaît dans « À traiter » : vérifie le paiement dans Stripe puis clique sur « Paiement reçu · activer »."}</p>
        <p className="small" id="liens-n"><b>${plural(OFFERS.reduce((n, o) => n + DURS.filter((d) => String((pay.links || {})[o.id + "_" + d.w] || "").trim()).length, 0), "lien collé", "liens collés") + " sur " + OFFERS.length * DURS.length}</b> <span className="muted">Sous chaque case, le prix exact à mettre dans Stripe.</span></p>
        <div className="tscroll"><table className="ptable linktable"><thead><tr><th>Lien Stripe</th>${DURS.map((d) => html`<th key=${d.w}>${d.n}</th>`)}</tr></thead>
          <tbody>${OFFERS.map((o) => html`<tr key=${o.id}><th>${o.n}</th>${DURS.map((d) => html`<td key=${d.w} data-l=${d.n}><input id=${"pl-" + o.id + d.w} aria-label=${"Lien " + o.n + " " + d.n} placeholder="https://buy.stripe.com/…" value=${(pay.links || {})[o.id + "_" + d.w] || ""} onChange=${(e) => setPay({ ...pay, links: { ...(pay.links || {}), [o.id + "_" + d.w]: e.target.value } })} /><small className=${(pay.links || {})[o.id + "_" + d.w] ? "ok-t" : ""}>${((pay.links || {})[o.id + "_" + d.w] ? "✓ " : "") + eur2(num((offers[o.id] || {})[d.w]) || offerPrice(settings, o.id, d.w))}</small></td>`)}</tr>`)}</tbody></table></div>
        ${badLinks.length ? html`<p className="small warn-t">Un lien doit commencer par https://</p>` : null}
        <p className="muted small">Dans Stripe, crée un lien de paiement par formule et par durée, au prix de la grille ci-dessous. Dans « Après le paiement », choisis « Rediriger vers votre site » : <span className="mono">${siteBase}?paiement=ok&session_id={CHECKOUT_SESSION_ID}</span>. Sans lien, le client commande et tu encaisses à ta façon.</p>
        ${window.IS_SITE ? html`<${Field} label="Adresse du relais (facultatif)" id="pay-relay" hint="Sert aussi au coach IA du site (carte Coach IA) et à l'envoi automatique des montres et téléphones. Avec la clé Stripe du relais, la résiliation d'un abonnement Lite arrête aussitôt les prélèvements (voir MISE_EN_LIGNE.md)."><input id="pay-relay" value=${pay.relay || ""} placeholder="https://relais-paiement.ton-compte.workers.dev" onChange=${(e) => setPay({ ...pay, relay: e.target.value })} /></${Field}>` : null}
        <${Field} label="Consignes de paiement sans lien Stripe (facultatif)" id="pay-info"><textarea id="pay-info" rows="2" value=${pay.info || ""} onChange=${(e) => setPay({ ...pay, info: e.target.value })} placeholder="Ex. Je t'envoie un lien de paiement ou un RIB par e-mail sous 24 h."></textarea></${Field}>
      </div></${Card}>
    <${Card} title="Prix des formules" sub="Affichés lors de l'inscription · paiement d'avance, sans reconduction · 3 mois ≈ −10 %, 6 mois ≈ −15 %, 12 mois ≈ −20 %">
      <div className="tscroll"><table className="ptable prixtable"><thead><tr><th>Formule</th>${DURS.map((d) => html`<th key=${d.w}>${d.n}</th>`)}</tr></thead>
        <tbody>${OFFERS.map((o) => html`<tr key=${o.id}><th>${o.n}<small>${o.desc}</small></th>${DURS.map((d, i) => html`<td key=${d.w} data-l=${d.n + " (€)"}><input id=${"pr-" + o.id + i} inputMode="numeric" aria-label=${o.n + " " + d.n} value=${(offers[o.id] || {})[d.w] ?? ""} onChange=${(e) => setOffers({ ...offers, [o.id]: { ...(offers[o.id] || {}), [d.w]: e.target.value } })} /></td>`)}</tr>`)}</tbody></table></div>
      ${(() => { const e = tarifEcarts(settings); return e.length ? html`<div className="alert warn"><div>
        <b>${plural(e.length, "prix enregistré", "prix enregistrés") + " différent de la grille de référence"}</b>
        <p>Tes prix enregistrés ici l'emportent sur la grille de l'application : tant qu'ils sont là, une mise à jour du code ne change rien à ce que voient tes clients.</p>
        <ul className="small">${e.map((x) => html`<li key=${x.offer + x.weeks}>${x.n + " · " + x.dur + " : " + eur2(x.enregistre) + " enregistré, " + eur2(x.reference) + " dans la grille de référence"}</li>`)}</ul>
        <div className="btnrow"><${Btn} small kind="ghost" onClick=${() => setOffers(tarInit(null))}>Remettre la grille de référence</${Btn}></div>
        <p className="muted small">Le bouton remplit seulement le tableau : rien n'est enregistré tant que tu n'as pas cliqué sur Enregistrer. Si un prix change, refais aussi son lien Stripe : un lien garde le montant avec lequel il a été créé.</p></div></div>` : null; })()}
      <div className="row2"><${Field} label="Formule Sur mesure"><${Seg} options=${[{ v: true, n: "Ouverte aux commandes" }, { v: false, n: "Complète" }]} value=${smS.on !== false} onChange=${(v) => setSmS({ ...smS, on: v })} /></${Field}>
        <${Field} label="Places Sur mesure" id="sm-places" hint="Affiché sur la page d'accueil ; passe en « Complète » quand toutes les places sont prises."><input id="sm-places" inputMode="numeric" value=${smS.places} onChange=${(e) => setSmS({ ...smS, places: e.target.value.replace(/[^\d]/g, "").slice(0, 2) })} /></${Field}></div></${Card}>
    ${liteVendu ? html`<${Card} title="Forfait Lite (remis en vente)" sub="Le réglage « lite.vente » a remis le forfait à l'inscription : ses prix et ses liens de paiement servent de nouveau. Pense aux conditions de vente (articles 3 et 7 bis) avant de le laisser ainsi.">
      <div className="form">
        <${Field} label="Proposé à l'inscription"><${Seg} options=${[{ v: true, n: "Oui" }, { v: false, n: "Non" }]} value=${lite.on !== false} onChange=${(v) => setLite({ ...lite, on: v })} /></${Field}>
        <div className="row2"><${Field} label="Prix mensuel (€)" id="lt-m"><input id="lt-m" inputMode="decimal" value=${lite.mois} onChange=${(e) => setLite({ ...lite, mois: e.target.value })} /></${Field}>
          <${Field} label="Prix annuel (€)" id="lt-a"><input id="lt-a" inputMode="decimal" value=${lite.an} onChange=${(e) => setLite({ ...lite, an: e.target.value })} /></${Field}></div>
        <div className="row2"><${Field} label="Lite + Nutrition, mensuel (€)" id="lt-nm"><input id="lt-nm" inputMode="decimal" value=${lite.nmois} onChange=${(e) => setLite({ ...lite, nmois: e.target.value })} /></${Field}>
          <${Field} label="Lite + Nutrition, annuel (€)" id="lt-na"><input id="lt-na" inputMode="decimal" value=${lite.nan} onChange=${(e) => setLite({ ...lite, nan: e.target.value })} /></${Field}></div>
        <div className="tscroll"><table className="ptable linktable"><thead><tr><th>Lien Stripe</th><th>Lite</th><th>Lite + Nutrition</th></tr></thead>
          <tbody>${LITE_LINKS.map(([k, n]) => html`<tr key=${k}><th>${n}</th><td data-l="Lite"><input id=${"pl-lite-" + k} aria-label=${"Lien Lite " + n} placeholder="https://buy.stripe.com/…" value=${(pay.links || {})["lite_" + k] || ""} onChange=${(e) => setLink("lite_" + k, e.target.value)} /></td>
            <td data-l="Lite + Nutrition"><input id=${"pl-liten-" + k} aria-label=${"Lien Lite + Nutrition " + n} placeholder="https://buy.stripe.com/…" value=${(pay.links || {})["lite_" + k + "_n"] || ""} onChange=${(e) => setLink("lite_" + k + "_n", e.target.value)} /></td></tr>`)}</tbody></table></div>
        <p className="muted small">Abonnement : dans Stripe, crée un produit « Lite » avec un prix récurrent (mensuel et annuel) puis un lien de paiement pour chacun. Paiement d'avance : un prix unique. Même redirection après paiement que ci-dessus.</p>
        <${Field} label="Portail client Stripe (facultatif)" id="lt-portail" hint="Lien de connexion du portail client Stripe : le client y gère sa carte et ses factures."><input id="lt-portail" value=${lite.portail || ""} placeholder="https://billing.stripe.com/p/login/…" onChange=${(e) => setLite({ ...lite, portail: e.target.value })} /></${Field}>
        ${badUrl ? html`<p className="small warn-t">Une adresse doit commencer par https://</p>` : null}
      </div></${Card}>` : liteEncours ? html`<${Card} title="Forfait Lite (plus en vente)" sub="Remplacé par la formule Autonomie le 17 novembre 2026. Il ne se vend plus et ne se propose plus nulle part : ces réglages ne servent qu'à tes abonnés en cours, pour que leur prix et leur portail restent justes jusqu'à la fin de leur accès. Cette carte disparaîtra avec ton dernier abonné.">
      <div className="form">
        <div className="row2"><${Field} label="Prix mensuel (€)" id="lt-m"><input id="lt-m" inputMode="decimal" value=${lite.mois} onChange=${(e) => setLite({ ...lite, mois: e.target.value })} /></${Field}>
          <${Field} label="Prix annuel (€)" id="lt-a"><input id="lt-a" inputMode="decimal" value=${lite.an} onChange=${(e) => setLite({ ...lite, an: e.target.value })} /></${Field}></div>
        <div className="row2"><${Field} label="Lite + Nutrition, mensuel (€)" id="lt-nm"><input id="lt-nm" inputMode="decimal" value=${lite.nmois} onChange=${(e) => setLite({ ...lite, nmois: e.target.value })} /></${Field}>
          <${Field} label="Lite + Nutrition, annuel (€)" id="lt-na"><input id="lt-na" inputMode="decimal" value=${lite.nan} onChange=${(e) => setLite({ ...lite, nan: e.target.value })} /></${Field}></div>
        <p className="muted small">Ces prix sont ceux des abonnements en cours : les changer change ce que tes abonnés Lite lisent dans « Mes commandes ». Laisse-les tels quels, sauf erreur manifeste.</p>
        <${Field} label="Portail client Stripe (facultatif)" id="lt-portail" hint="Lien de connexion du portail client Stripe : l'abonné y gère sa carte et ses factures."><input id="lt-portail" value=${lite.portail || ""} placeholder="https://billing.stripe.com/p/login/…" onChange=${(e) => setLite({ ...lite, portail: e.target.value })} /></${Field}>
        ${badUrl ? html`<p className="small warn-t">Une adresse doit commencer par https://</p>` : null}
      </div></${Card}>` : null}
    </div>
    <div className="reg-s" data-reg="legal" hidden=${cache("legal")}>
    <${Card} title="Tes coordonnées" sub="Ton téléphone et ton e-mail ne sont pas montrés en contact : tes clients t'écrivent dans la messagerie. Ils servent de coordonnées par défaut dans tes mentions légales (obligatoires). Ton Instagram s'affiche sur la page d'accueil."><div className="form">
      <div className="row2"><${Field} label="Prénom affiché" id="st-n"><input id="st-n" value=${coach.name} onChange=${(e) => setCoach({ ...coach, name: e.target.value })} /></${Field}>
        <${Field} label="Instagram" id="st-i"><input id="st-i" value=${coach.instagram} onChange=${(e) => setCoach({ ...coach, instagram: e.target.value })} placeholder="@antoine-prepa-performance" /></${Field}></div>
      <div className="row2"><${Field} label="Téléphone" id="st-p"><input id="st-p" value=${coach.phone} onChange=${(e) => setCoach({ ...coach, phone: e.target.value })} /></${Field}>
        <${Field} label="E-mail" id="st-e"><input id="st-e" value=${coach.email} onChange=${(e) => setCoach({ ...coach, email: e.target.value })} /></${Field}></div></div></${Card}>
    <${Card} title="Informations légales" sub="Obligatoires pour vendre en ligne : elles alimentent les conditions de vente, la confidentialité et les mentions légales">
      <div className="form">
        <div className="row2">${lf("editeur", "Nom de l'entrepreneur")}${lf("marque", "Nom commercial")}</div>
        <div className="row2">${lf("statut", "Statut", "Entrepreneur individuel (micro-entreprise)")}${lf("siret", "SIRET", "123 456 789 00012")}</div>
        ${lf("adresse", "Adresse professionnelle", "Rue, code postal, ville")}
        <div className="row2">${lf("email", "E-mail de contact")}${lf("telephone", "Téléphone")}</div>
        <div className="row2">${lf("diplome", "Diplôme d'éducateur sportif", "Ex. Licence STAPS Entraînement sportif")}${lf("cartePro", "N° de carte professionnelle", "", "Obligatoire pour encadrer contre rémunération, y compris en ligne (code du sport, art. L212-1 et L212-11)")}</div>
        ${lf("assurance", "Assurance responsabilité civile professionnelle", "Assureur, n° de contrat, couverture géographique")}
        <div className="row2">${lf("mediateur", "Médiateur de la consommation", "Nom et adresse du médiateur", "Obligatoire pour vendre à des particuliers (code de la consommation, art. L612-1)")}${lf("mediateurSite", "Site du médiateur", "https://…")}</div>
        <div className="row2"><${Field} label="TVA"><${Seg} options=${[{ v: "franchise", n: "Franchise (non applicable)" }, { v: "assujetti", n: "Assujetti" }]} value=${leg.tva || "franchise"} onChange=${(v) => setLeg({ ...leg, tva: v })} /></${Field}>
          ${leg.tva === "assujetti" ? lf("numTva", "N° de TVA intracommunautaire") : html`<span></span>`}</div>
        ${legalMissing({ legal: leg, coach }).length ? html`<p className="small warn-t">À compléter : ${legalMissing({ legal: leg, coach }).join(", ")}.</p>` : html`<p className="small ok-t">Informations légales complètes.</p>`}
      </div></${Card}>
    </div>
    <div className="reg-s" data-reg="club" hidden=${cache("club")}>
    <${Card} title="Offre club" sub="La programmation d'une saison d'équipe vendue à un club, par saison ou par cycle. Vente entre professionnels : devis, facture, sans abonnement, payée par carte ou par virement (article 2 bis de tes conditions de vente). Les demandes arrivent sur ton tableau de bord.">
      <div className="form">
        <${Field} label="Affichée sur la page d'accueil"><${Seg} options=${[{ v: true, n: "Oui" }, { v: false, n: "Non" }]} value=${club.on !== false} onChange=${(v) => setClub({ ...club, on: v })} /></${Field}>
        <div className="row2"><${Field} label="La saison complète (€)" id="cb-s"><input id="cb-s" inputMode="decimal" value=${club.saison} onChange=${(e) => setClub({ ...club, saison: e.target.value })} /></${Field}>
          <${Field} label=${"Un cycle de " + plural(CLUB.semCycle || 6, "semaine") + " (€)"} id="cb-c"><input id="cb-c" inputMode="decimal" value=${club.cycle} onChange=${(e) => setClub({ ...club, cycle: e.target.value })} /></${Field}></div>
        <div className="row2"><${Field} label="Accès joueurs, par joueur et par saison (€)" id="cb-j"><input id="cb-j" inputMode="decimal" value=${club.joueur} onChange=${(e) => setClub({ ...club, joueur: e.target.value })} /></${Field}>
          <${Field} label="Minimum de joueurs" id="cb-mj"><input id="cb-mj" inputMode="numeric" value=${club.minJ} onChange=${(e) => setClub({ ...club, minJ: e.target.value })} /></${Field}></div>
        <${Field} label="Offre « premier club »" hint=${(CLUB.pionnier || {}).titre || ""}><${Seg} options=${[{ v: true, n: "Affichée" }, { v: false, n: "Retirée" }]} value=${club.pionnier !== false} onChange=${(v) => setClub({ ...club, pionnier: v })} /></${Field}>
        <p className="muted small">Repères du marché (novembre 2026) : une saison de préparation physique vendue en PDF à un club amateur, 100 € ; une plateforme de suivi de charge pour club amateur, 79 €/mois sans programmation ; les plateformes par équipe à l'étranger, environ 28 € par athlète et par an ; une heure de préparateur physique indépendant, 60 à 150 €. Presque tout se fait sur devis dans ce marché : afficher ton prix est un avantage.</p>
      </div></${Card}>
    <${Card} title="Paiement des clubs" sub="Le club remplit toujours le formulaire — tu as besoin de son nom et de son contact pour la facture — puis il paie par carte tout de suite, ou attend ton devis et paie par virement. Sans lien collé ici, c'est le devis seul, comme avant.">
      <div className="form">
        ${(() => { const m = clubLiensManquants(settings); return m.length ? html`<div className="alert warn"><div><b>${plural(m.length, "ligne de l'offre club sans lien de paiement", "lignes de l'offre club sans lien de paiement")}</b>
          <p>${"Un club qui demande cette ligne ne peut pas payer par carte alors que les autres se paient tout de suite : " + m.map((x) => x.n).join(", ") + "."}</p></div></div>` : null; })()}
        <div className="tscroll"><table className="ptable linktable"><thead><tr><th>Lien Stripe</th><th>Lien de paiement</th></tr></thead>
          <tbody>${CLUB_LIGNES.map((x) => html`<tr key=${x.k}><th>${x.n}</th><td data-l="Lien de paiement"><input id=${"pl-club-" + x.k} aria-label=${"Lien " + x.n} placeholder="https://buy.stripe.com/…" value=${(pay.links || {})["club_" + x.k] || ""} onChange=${(e) => setLink("club_" + x.k, e.target.value)} /><small className=${(pay.links || {})["club_" + x.k] ? "ok-t" : ""}>${((pay.links || {})["club_" + x.k] ? "✓ " : "") + eur2(num(club[x.k]) || clubPrice(settings, x.k))}</small></td></tr>`)}</tbody></table></div>
        <p className="muted small">Dans Stripe, un lien de paiement par ligne, au prix de la grille ci-dessus. Pour l'accès joueurs, coche « Les clients peuvent ajuster la quantité » : une unité = un joueur pour la saison, et le club saisit son effectif. Dans « Après le paiement », la même redirection que pour les formules. Un club qui prend la saison + les accès joueurs paie en deux fois, dans l'ordre affiché sur sa page de confirmation.</p>
        <p className="muted small">Le paiement par carte n'ouvre rien tout seul : la demande reste dans « À traiter » avec la mention du paiement, tu vérifies l'encaissement dans Stripe, tu émets la facture au nom du club, puis tu ouvres sa saison dans l'onglet Équipe. C'est voulu — la date de début et le calendrier du club se règlent avec lui.</p>
      </div></${Card}>
    </div>
    <div className="reg-s" data-reg="suivi" hidden=${cache("suivi")}>
    <${Card} title="Messagerie avec tes clients" sub="Tes clients t'écrivent depuis l'application (bulle en haut à droite) et tu réponds dans Messages ou dans leur fiche. Pas de bouton d'appel ni d'e-mail : le contact passe par écrit. Les visiteurs du site sont invités à créer leur compte gratuit pour t'écrire.">
      <div className="form">
        <${Field} label="Messagerie"><${Seg} options=${[{ v: true, n: "Activée" }, { v: false, n: "Désactivée" }]} value=${msgS.on} onChange=${(v) => setMsgS({ ...msgS, on: v })} /></${Field}>
        <label className="chk"><input type="checkbox" id="msg-lite" checked=${msgS.lite} onChange=${(e) => setMsgS({ ...msgS, lite: e.target.checked })} /><span>Ouverte aussi aux clients en Autonomie (avec ou sans coach IA) et du forfait Lite</span></label>
        <span className="field-h">Par défaut, l'Autonomie (avec ou sans coach IA) et le forfait Lite n'ont pas la messagerie : leurs clients voient seulement tes coordonnées légales.</span>
      </div></${Card}>
    ${html`<${Card} title="Coach IA" sub=${window.IS_SITE ? "Répond seul aux questions de tes clients, estime les repas en photo, analyse chaque bilan et ajuste le programme dans des limites de sécurité. Sur le site, il passe par ton relais Cloudflare et son IA gratuite (Workers AI, modèle Gemma) : 0 €, dans la limite de l'allocation gratuite du jour, partagée entre tes clients." : "Répond seul aux questions de tes clients, analyse chaque bilan et ajuste le programme dans des limites de sécurité. L'IA tourne sur le compte Claude du client : rien à payer de ton côté."}>
      <div className="form">
        ${window.IS_SITE ? html`<${SiteIaStatus} relay=${pay.relay} />` : null}
        <${Field} label="État"><${Seg} options=${[{ v: true, n: "Activé" }, { v: false, n: "Désactivé" }]} value=${aiS.on} onChange=${(v) => setAiS({ ...aiS, on: v })} /></${Field}>
        <div className="field"><span className="field-l">Ce que le coach IA peut modifier seul</span>
          ${[["nutri", "Les cibles nutritionnelles (calories, macros, pas)"], ["subst", "Remplacer un exercice (douleur, matériel, spécificité du sport)"], ["charge", "Donner une consigne de charge ou un mot pour la semaine"]].map(([k, n]) => html`<label key=${k} className="chk"><input type="checkbox" id=${"ai-" + k} checked=${aiS.allow[k]} onChange=${(e) => setAiS({ ...aiS, allow: { ...aiS.allow, [k]: e.target.checked } })} /><span>${n}</span></label>`)}
          <span className="field-h">Sinon, il propose le changement et te le signale. Chaque ajustement apparaît dans « À traiter » ; tu peux l'annuler depuis la fiche du client.</span></div>
        <div className="field"><span className="field-l">Limites par jour et par client</span>
          <div className="tscroll"><table className="ptable"><thead><tr><th>Formule</th><th>Questions</th><th>Photos</th></tr></thead>
            <tbody>${OFFERS.filter((o) => !o.noAI).map((o) => { const x = aiS.quota[o.id] || {}; const setQ = (k, v) => setAiS({ ...aiS, quota: { ...aiS.quota, [o.id]: { ...x, [k]: v.replace(/[^\d]/g, "").slice(0, 3) } } });
              return html`<tr key=${o.id}><th>${o.n}</th><td><input id=${"aiq-" + o.id} inputMode="numeric" aria-label=${"Questions par jour " + o.n} value=${x.q ?? ""} onChange=${(e) => setQ("q", e.target.value)} /></td><td><input id=${"aiph-" + o.id} inputMode="numeric" aria-label=${"Photos par jour " + o.n} value=${x.ph ?? ""} onChange=${(e) => setQ("ph", e.target.value)} /></td></tr>`; })}</tbody></table></div>
          <span className="field-h">Une question = un message, un repas décrit, une étiquette, une vidéo ou une recette ; une photo = un repas ou une étiquette en photo. L'analyse du bilan de la semaine ne compte pas. Le Lite n'a pas le coach IA ; toi, tu n'as pas de limite. ${window.IS_SITE ? "Sur le site, l'allocation gratuite de Cloudflare (environ 70 à 180 questions par jour pour tous tes clients) reste la limite d'ensemble ; au-delà, voir MISE_EN_LIGNE.md, étape 9." : "Dans la version Claude, chaque client utilise son propre compte Claude."}</span></div>
        <${Field} label="Tes consignes (lues par l'IA à chaque réponse)" id="ai-rules" hint="Ta philosophie, tes règles, ce que tu ne veux jamais voir conseillé. Les règles de sécurité restent prioritaires."><textarea id="ai-rules" rows="7" value=${aiS.rules} onChange=${(e) => setAiS({ ...aiS, rules: e.target.value })}></textarea></${Field}>
        <div className="actions"><button type="button" className="linkbtn" onClick=${() => setAiS({ ...aiS, rules: DEFAULT_AI_RULES })}>Rétablir les consignes par défaut</button></div>
      </div></${Card}>`}
    <${Card} title="Correction vidéo" sub="Le client filme son mouvement, garde 3 images et te les envoie avec ses repères">
      <${Field} label="Envoi à toi possible pour"><${Seg} options=${[{ v: "suivi", n: "Sur mesure" }, { v: "toutes", n: "Suivi et Sur mesure" }]} value=${vid} onChange=${setVid} /></${Field}>
      <p className="muted small">Par semaine : deux vidéos en Sur mesure, une en Suivi si tu l'ouvres (les clients des formules d'octobre gardent celle de leur formule). L'Autonomie, avec ou sans coach IA, et le Lite gardent la fiche animée et l'autocontrôle vidéo, sans envoi au coach.</p></${Card}>
    ${window.IS_SITE ? html`<${Card} title="Montres et téléphones" sub="Tes clients envoient tout seuls leurs pas, calories actives, FC au repos, VFC et poids depuis l'app Santé de l'iPhone ou Health Connect sur Android, montres comprises. Leur dépense réelle s'ajoute à leur nutrition. Gratuit, par ton relais.">
      <div className="form">
        <p className=${"small " + (santeKv === "oui" ? "ok-t" : "warn-t")} id="sante-kv">${santeKv === "oui" ? "Envoi automatique prêt : ton relais a son stockage." : !relayOf(settings) ? "Renseigne d'abord l'adresse de ton relais (carte « Paiement en ligne »), puis enregistre." : santeKv === "?" ? "Vérification du relais…" : "Ton relais n'a pas encore le stockage : ajoute la liaison KV « QUOTA » et colle la dernière version du relais (MISE_EN_LIGNE.md, étape 9). En attendant, tes clients notent leurs pas à la main."}</p>
        <${Field} label="Raccourci iPhone tout prêt (facultatif)" id="sante-rac" hint="Crée-le une fois sur ton iPhone (MISE_EN_LIGNE.md, étape 10), puis Partager › Copier le lien iCloud et colle-le ici : tes clients l'installent en un geste au lieu de le construire."><input id="sante-rac" value=${sanS.raccourci || ""} placeholder="https://www.icloud.com/shortcuts/…" onChange=${(e) => setSanS({ ...sanS, raccourci: e.target.value })} /></${Field}>
      </div></${Card}>` : null}
    </div>
    <div className="reg-s" data-reg="vitrine" hidden=${cache("vitrine")}>
    <${Card} title="Partenariat commercial" sub="Affiché à tes clients sur l'écran Nutrition et sur la page d'accueil. Jamais montré à un client mineur.">
      <div className="form">
        <${Field} label="Partenariat"><${Seg} id="pt-on" options=${[{ v: true, n: "Affiché" }, { v: false, n: "Masqué" }]} value=${part.on !== false} onChange=${(v) => setPart({ ...part, on: v })} /></${Field}>
        <div className="row2">
          <${Field} label="Marque" id="pt-nom"><input id="pt-nom" value=${part.nom || ""} onChange=${(e) => setPart({ ...part, nom: e.target.value })} /></${Field}>
          <${Field} label="Code de réduction" id="pt-code"><input id="pt-code" value=${part.code || ""} onChange=${(e) => setPart({ ...part, code: e.target.value.toUpperCase() })} /></${Field}>
        </div>
        <${Field} label="Remise (%)" id="pt-remise" hint="Sur la première commande."><input id="pt-remise" inputMode="numeric" value=${part.remise ?? ""} onChange=${(e) => setPart({ ...part, remise: e.target.value.replace(/[^\d]/g, "").slice(0, 3) })} /></${Field}>
        <${Field} label="Lien d'affiliation" id="pt-url" hint="Le lien qui porte ton code."><input id="pt-url" value=${part.url || ""} placeholder="https://…" onChange=${(e) => setPart({ ...part, url: e.target.value })} /></${Field}>
        <${Field} label="Ce que vend la marque" id="pt-quoi"><input id="pt-quoi" value=${part.quoi || ""} onChange=${(e) => setPart({ ...part, quoi: e.target.value })} /></${Field}>
        <${Field} label="Mention obligatoire" id="pt-mention" hint="La loi du 9 juin 2023 et l'article L121-1 du code de la consommation imposent d'annoncer clairement un partenariat rémunéré, au même endroit que l'offre. Ne la vide pas : sans elle, le partenariat n'est pas affiché."><textarea id="pt-mention" rows="2" value=${part.mention || ""} onChange=${(e) => setPart({ ...part, mention: e.target.value })}></textarea></${Field}>
        <${Field} label="Réserve santé" id="pt-note" hint="Rappelle qu'un complément ne remplace pas l'alimentation."><textarea id="pt-note" rows="2" value=${part.note || ""} onChange=${(e) => setPart({ ...part, note: e.target.value })}></textarea></${Field}>
        ${part.on !== false && !String(part.mention || "").trim() ? html`<div className="alert warn"><div><b>Mention manquante</b><p>Sans la mention de partenariat, l'affichage est trompeur au sens de l'article L121-1. Remplis-la, ou masque le partenariat.</p></div></div>` : null}
      </div></${Card}>
    <${SaisonsCard} settings=${settings} db=${db} onPreview=${onPreview} />
    </div>
    <div className="reg-s" data-reg="compte" hidden=${cache("compte")}>
    ${window.IS_SITE ? html`<${DbTestCard} db=${db} />` : null}
    ${window.IS_SITE ? html`<${Card} title="Donner accès à tes clients"><${SiteAccessHowto} /></${Card}>` : html`<${Card} title="Donner accès à tes clients">
      <ol className="howto">
        <li><b>Avec synchronisation :</b> menu Partager de la page › inviter le client par e-mail avec le droit de modification. Il ouvre le lien, crée son compte Claude gratuit et s'inscrit. Ses données privées ne sont visibles que par lui et par toi.</li>
        <li><b>Sans compte :</b> « Ajouter un client » puis envoie-lui le lien de la page et son code d'accès (onglet Plan). Il t'envoie ses données sous forme de texte, que tu importes.</li>
        <li>Les deux modes ne se mélangent pas sur un même lien : si tu partages la page par lien public, les clients invités par e-mail passent eux aussi en mode « sans compte ».</li>
      </ol></${Card}>`}
    ${window.IS_SITE ? html`<${Card} title="Mon compte"><${SignOutLink} /></${Card}>` : null}
    <${Card} title="Sauvegarde" sub="Télécharge toutes les données (clients, séances, bilans, tests, programmes perso)">
      <${Btn} kind="ghost" onClick=${exportAll} disabled=${busy}>${busy ? "Préparation…" : "Télécharger une sauvegarde"}</${Btn}></${Card}>
    </div>
  </div>`;
}

/* ---------- thèmes de saison et défis (coach) ---------- */
function SaisonsCard({ settings, db, onPreview }) {
  const toast = useToast();
  const conf = saisonConf(settings);
  const [off, setOff] = useState(conf.off);
  const [msg, setMsg] = useState(conf.msg);
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState(false);
  /* une ligne par événement (sa prochaine édition) : l'interrupteur et le message valent pour toutes ses éditions */
  const list = saisonUpcoming(todayISO(), 13).filter((ed, i, a) => a.findIndex((x) => x.ev.id === ed.ev.id) === i);
  const cur = saisonActive(todayISO(), { saisons: { off, msg } });
  const save = async () => {
    setBusy(true);
    try { await dbSet(db, "settings/app", { ...(settings || {}), saisons: { off, msg } }); toast("Thèmes et défis enregistrés.", "ok"); }
    catch (e) { toast("Enregistrement impossible.", "bad"); } finally { setBusy(false); }
  };
  return html`<${Card} title="Thèmes et défis de saison" sub="L'application se met aux couleurs des fêtes et des grandes compétitions, avec un défi à chaque fois. Tout se fait seul aux bonnes dates : tu peux couper un événement ou changer son message.">
    ${cur ? html`<p className="small"><b>En ce moment :</b> ${cur.ev.n}, jusqu'au ${fmtD(cur.to)}.</p>` : html`<p className="small muted">Aucun événement en ce moment.</p>`}
    <ul className="saisons-l">${list.map((ed) => html`<li key=${ed.key} className=${off[ed.ev.id] ? "off" : ""}>
      <span className="saison-i" style=${{ width: "40px", height: "40px" }}><${SaisonIcon} k=${ed.ev.icon} size=${22} /></span>
      <span className="sl-t"><b>${ed.ev.n}</b><span className="muted small">${fmtD(ed.from)} → ${fmtD(ed.to)} · ${ed.ev.defi.n} (${ed.ev.defi.target} ${ed.ev.defi.type === "jours" ? "jours" : "séances"})</span>
        ${msg[ed.ev.id] ? html`<span className="small">Ton message : ${msg[ed.ev.id]}</span>` : null}</span>
      <span className="btnrow"><button type="button" className="linkbtn sm" onClick=${() => setEdit(ed)}>Message</button>
        ${onPreview ? html`<button type="button" className="linkbtn sm" onClick=${() => onPreview(addDays(ed.from, Math.min(5, diffDays(ed.from, ed.to))))}>Aperçu</button>` : null}</span>
      <button type="button" role="switch" aria-checked=${!off[ed.ev.id]} aria-label=${"Activer : " + ed.ev.n} className=${"tgl" + (!off[ed.ev.id] ? " on" : "")} onClick=${() => setOff({ ...off, [ed.ev.id]: !off[ed.ev.id] })}><span></span></button></li>`)}</ul>
    <p className="muted small">Les compétitions des années suivantes sont ajoutées par la mise à jour de chaque semaine, avec leurs dates officielles. Elles sont annoncées sans leur nom officiel, sans équipe, sans pays et sans logo : seulement « une grande compétition arrive » et ses dates.</p>
    <p className="muted small">Elles restent à l'intérieur de l'application, pour tes clients. La page d'accueil publique ne montre que les fêtes : une compétition utilisée pour vendre (publicité, publication, offre « spéciale Tournoi ») peut être attaquée par l'organisateur (code du sport, art. L333-1). Si tu écris ton propre message, garde la même règle ; sur Instagram, parle de ton défi sans le nom ni les images de la compétition.</p>
    <div className="btnrow"><${Btn} onClick=${save} disabled=${busy}>Enregistrer les thèmes</${Btn}></div>
    <${Modal} open=${!!edit} title=${edit ? "Message : " + edit.ev.n : ""} onClose=${() => setEdit(null)}>${edit ? html`<div className="stack">
      <p className="small muted">Texte par défaut : ${edit.ev.x}</p>
      <${Field} label="Ton message (facultatif)" id="sa-msg"><textarea id="sa-msg" rows="3" value=${msg[edit.ev.id] || ""} onChange=${(e) => setMsg({ ...msg, [edit.ev.id]: e.target.value.slice(0, 200) })}></textarea></${Field}>
      <p className="small muted">Écris en français : tes clients en anglais ou en espagnol voient le texte par défaut traduit tant que ton message est vide.</p>
      <div className="btnrow"><${Btn} onClick=${() => setEdit(null)}>OK</${Btn}><${Btn} kind="quiet" onClick=${() => { const m = { ...msg }; delete m[edit.ev.id]; setMsg(m); setEdit(null); }}>Revenir au texte par défaut</${Btn}></div></div>` : null}</${Modal}>
  </${Card}>`;
}

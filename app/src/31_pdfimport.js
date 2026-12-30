/* ===== Import PDF → programme structuré =====
   Le coach dépose un PDF (28_pdf.js) : ici, à la demande, son texte est lu dans le navigateur (pdf.js, chargé
   comme React, sans rien installer) puis mis en forme par l'IA du coach (même mécanisme gratuit que le Coach
   IA, sur son propre compte Claude, ou le relais du site) en un brouillon de « Programme perso » — avec cases
   à cocher, séances bi-quotidiennes comprises (jour + moment). Le coach relit et corrige dans l'éditeur
   habituel (06_library.js) avant d'enregistrer : l'IA peut se tromper sur un exercice ou une charge.

   Deux structures bien différentes selon les coachs (vérifié sur deux programmes réels d'Antoine) :
   - semaine type qui se répète plusieurs semaines avec une charge qui monte (périodisation classique, son
     style habituel) : chaque séance-type n'est demandée qu'une fois à l'IA, avec sa dose semaine par semaine ;
   - programme bespoke où chaque semaine (voire chaque jour) a un contenu vraiment différent : une réponse par
     semaine.
   Dans les deux cas, chaque réponse de l'IA reste petite : certains relais limitent la longueur d'une réponse
   (observé : 2000 jetons, largement dépassé en demandant toutes les semaines ou toutes les séances d'un coup).
   Le texte est numéroté par page ([page N]) : l'IA repère les pages utiles par leur numéro (fiable), jamais en
   recopiant un passage exact (fragile) — chaque section ne lit et ne reçoit que les pages qui la concernent. */
function pdfjsReady() { return typeof window !== "undefined" && !!window.pdfjsLib; }
if (pdfjsReady()) pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js";
/* PDFIMPORT_MAXWEEKS : programme bespoke, une réponse de l'IA par semaine (ce qui coûte à l'allocation
   gratuite) ; PDFIMPORT_MAXREPEAT : semaine type qui se répète, où les semaines en plus ne coûtent aucune
   réponse de plus (la dose de chaque occurrence est déjà dans la même réponse) — jusqu'à six mois. */
const PDFIMPORT_MAXCHARS = 60000, PDFIMPORT_MAXWEEKS = 16, PDFIMPORT_MAXREPEAT = 26, PDFIMPORT_MAXDAYS = 10;
async function extractPdfText(blob) {
  if (!pdfjsReady()) throw Object.assign(new Error("pdfjs"), { code: "pdfjs_absent" });
  const buf = await blob.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
  const pages = [];
  for (let i = 1; i <= Math.min(pdf.numPages, 60); i++) {
    const page = await pdf.getPage(i);
    const tc = await page.getTextContent();
    pages.push(tc.items.map((it) => it.str).join(" ").replace(/\s+/g, " ").trim());
  }
  const text = pages.map((t, i) => "[page " + (i + 1) + "]\n" + t).join("\n\n");
  return text.slice(0, PDFIMPORT_MAXCHARS);
}
function pagesOf(text) { return String(text || "").split(/\[page (\d+)\]\n/).slice(1).reduce((a, x, i) => (i % 2 ? (a[a.length - 1][1] = x.trim(), a) : (a.push([Number(x), ""]), a)), []); }
function pagesText(allPages, nums) {
  const byNum = new Map(allPages);
  const list = (Array.isArray(nums) ? nums : []).map((n) => Number(n)).filter((n) => byNum.has(n));
  return list.map((n) => "[page " + n + "]\n" + byNum.get(n)).join("\n\n");
}
/* une réponse de l'IA trop longue pour le relais arrive tronquée (JSON invalide) : on découpe alors plus finement
   plutôt que d'abandonner. Les autres échecs (quota, IA refusée…) ne se résolvent pas en réessayant plus petit. */
function importSplittable(e) { return !!e && (e.code === "invalid_json" || e.code === "prompt_too_large"); }
/* e.text (texte brut, partiel ou non, renvoyé par l'IA quand elle n'a pas produit de JSON valide) : affiché en
   partie pour qu'Antoine puisse le copier-coller si le souci se reproduit, plutôt que de deviner sans rien voir. */
function importErrText(e) {
  if (e && e.code === "pdfjs_absent") return "La lecture de PDF n'a pas pu se charger (vérifie ta connexion) : réessaie dans un instant.";
  if (e && e.code === "no_text") return "Ce PDF ne contient pas de texte lisible (probablement des pages scannées en image) : transformation impossible, saisis le programme à la main.";
  if (e && typeof e.text === "string" && e.text.trim()) {
    return "Transformation impossible : " + aiErr(e) + " Ce que l'IA a répondu (à copier si le souci se reproduit) : " + e.text.trim().slice(0, 500);
  }
  return "Transformation impossible : " + aiErr(e);
}
function exerciseListForAI(exo) {
  const custom = Object.values(exo || {}).filter((x) => x && x.custom).map((e) => [e.id, e.n, e.c]);
  return [...EXLIB.map((e) => [e.id, e.n, e.c]), ...custom];
}
const IMPORT_META_PROMPT = `Tâche : import_programme_meta. Tu reçois le texte extrait d'un programme d'entraînement en PDF, écrit par un préparateur physique. Le texte est numéroté par page (repères [page N]) : tu t'en sers pour indiquer où se trouve chaque chose, jamais en recopiant un passage.

Deux structures possibles, à bien distinguer avant de répondre :
1. Semaine type qui se répète (périodisation classique) : les mêmes jours et les mêmes séances reviennent sur plusieurs semaines, avec une charge qui monte puis redescend (ex. « Semaine type · 4 semaines », un tableau hebdomadaire, une progression en % par semaine). Décris alors chaque séance-type UNE SEULE FOIS dans "days", avec le numéro de page de CHACUNE de ses occurrences (une par semaine de progression, dans l'ordre).
2. Programme bespoke : chaque semaine (voire chaque jour) a un contenu vraiment différent, sans répétition. Décris alors chaque semaine dans "weeks", avec les numéros de page qui la concernent.

Réponds uniquement avec un objet JSON (sans texte autour, sans balises de code), de cette forme exacte :
{"n":"nom du programme","short":"accroche courte (une phrase)","desc":"description courte (une à deux phrases)",
 "lieu":"Salle, Extérieur, ou autre lieu principal selon le document",
 "repeating": true si cas 1 ci-dessus, false si cas 2,
 "nWeeks": nombre total de semaines que dure le programme entier (cas 1 : nombre de fois que la semaine type se répète, c'est-à-dire le nombre d'occurrences ; cas 2 : nombre d'entrées de "weeks"),
 "blockName":"nom de la semaine type (cas 1, ex. 'Semaine type')","blockFocus":"objectif général (cas 1)",
 "days":[{"t":"titre de cette séance-type","day":0,"lieu":"lieu si précisé, sinon vide","pages":[3,9,15,21]}] (cas 1 seulement ; tableau vide si cas 2),
 "weeks":[{"n":"nom de cette semaine (intitulé trouvé dans le document)","focus":"objectif de cette semaine en une phrase","pages":[2,3,4,5,6,7,8]}] (cas 2 seulement ; tableau vide si cas 1),
 "refsPages":[26] (numéros de page de la section de références scientifiques si le document en a une, sinon tableau vide),
 "refs":["au plus 6 références scientifiques complètes trouvées dans le document, chacune en 200 caractères au plus (sinon tableau vide)"],
 "science":"un paragraphe de 400 caractères au plus résumant la logique scientifique si le document l'explique, sinon chaîne vide"}
"day" (cas 1) : jour de la semaine de cette séance-type, 0 = lundi … 6 = dimanche, déduit des jours mentionnés ; omets ce champ si non déterminable. Une entrée de "weeks" par semaine réelle du document (cas 2), dans l'ordre ; une seule semaine suffit s'il n'y en a qu'une.
"nWeeks" compte toute la durée du programme, pas la longueur d'un bloc : un document qui annonce « 12 semaines » ou dont la semaine type revient 8 fois vaut 12 ou 8, jamais 4.

Texte du document :
`;
async function importMeta(text, sample) { return sample.json(IMPORT_META_PROMPT + text, { cache: false }); }
const IMPORT_DOSE_HELP = `Pour la dose de chaque exercice, choisis l'une de ces deux formes selon ce que dit le document (jamais les deux, jamais de gabarit interne) :
- "free" : texte EXACT de la prescription telle qu'écrite (ex. "3 x 2 reps · 80 % RM squat · récup 20''") — la forme la plus courante pour une séance qui ne se répète pas.
- "w" : tableau de textes, un par occurrence fournie ci-dessous, dans le même ordre (ex. "4 x 5 · 75 %" puis "5 x 4 · 80 %"…) — pour une dose qui progresse d'une occurrence à l'autre.
Pour "e", choisis l'identifiant le plus proche dans la liste [id, nom, catégorie] fournie si un exercice correspond vraiment à ce que fait l'athlète ; sinon invente un identifiant court en minuscules avec des underscores, proche du nom français de l'exercice.`;
function importDayTypePrompt(d, occPages, exList) {
  return `Tâche : import_programme_jour_type. Tu structures UNE séance-type d'un programme qui se répète chaque semaine (périodisation classique), à partir de ses occurrences ci-dessous (une par semaine de progression, dans l'ordre). Décris les exercices UNE SEULE FOIS, fidèlement, sans rien inventer ni arrondir les chiffres.
Réponds uniquement avec un objet JSON (sans texte autour, sans balises de code), de cette forme exacte :
{"wu":"échauffement si décrit, sinon vide","items":[{"e":"identifiant d'exercice","free":"dose exacte telle qu'écrite","w":["dose occurrence 1","dose occurrence 2","…"],"n":"consigne courte si le document en donne une, sinon omets ce champ"}]}
` + IMPORT_DOSE_HELP + `

Séance-type : ` + (d.t || "") + `
Liste d'exercices existants [id, nom, catégorie] : ` + JSON.stringify(exList) + `

Occurrences, dans l'ordre des semaines :
` + occPages;
}
function importWeekPrompt(weekMeta, text, exList) {
  return `Tâche : import_programme_semaine. Tu structures UNE semaine (ou une partie d'une semaine) d'un programme d'entraînement pour l'application d'un préparateur physique. Transforme le texte ci-dessous en séances avec exercices, fidèlement, sans rien inventer ni arrondir les chiffres. Ignore les lignes qui ne décrivent pas une séance d'entraînement (repas, trajets, logistique) : garde-les tout au plus comme contexte bref dans "focus", jamais comme exercice.
Réponds uniquement avec un objet JSON (sans texte autour, sans balises de code), de cette forme exacte :
{"sessions":[{"id":"identifiant court et unique (ex. lun-am)","t":"titre de la séance","focus":"objectif court (vide si non précisé)","lieu":"lieu si précisé, sinon vide",
  "wu":"échauffement si décrit, sinon vide","day":0,"moment":"matin",
  "items":[{"e":"identifiant d'exercice","free":"dose exacte telle qu'écrite","n":"consigne courte si le document en donne une, sinon omets ce champ"}]}]}
"day" : jour de la semaine, 0 = lundi … 6 = dimanche, déduit des dates ou jours mentionnés ; omets ce champ si non déterminable.
"moment" : seulement quand DEUX séances d'entraînement distinctes ont lieu le même jour (ex. "matin" et "soir") ; omets-le sinon.
` + IMPORT_DOSE_HELP + `

Nom de cette semaine : ` + (weekMeta.n || "") + `
Liste d'exercices existants [id, nom, catégorie] : ` + JSON.stringify(exList) + `

Texte :
` + text;
}
/* une semaine entière d'un coup, et seulement si la réponse est trop longue pour le relais (JSON tronqué),
   une page (= un jour, en pratique) à la fois — jamais le choix inverse, pour rester rapide dans le cas courant */
async function importWeekSessions(weekMeta, text, allPages, exList, sample) {
  try {
    const r = await sample.json(importWeekPrompt(weekMeta, text, exList), { cache: false });
    return r && Array.isArray(r.sessions) ? r.sessions : [];
  } catch (e) {
    if (!importSplittable(e)) throw e;
    const nums = (Array.isArray(weekMeta.pages) ? weekMeta.pages : []).map(Number);
    if (nums.length <= 1) throw e;
    const out = [];
    for (const n of nums) {
      const p = pagesText(allPages, [n]);
      if (!p) continue;
      try { const r = await sample.json(importWeekPrompt(weekMeta, p, exList), { cache: false }); if (r && Array.isArray(r.sessions)) out.push(...r.sessions); }
      catch (e2) { /* une page illisible : les autres restent, plutôt que de tout perdre */ }
    }
    return out;
  }
}
function slugId(s) {
  /* retire les diacritiques combinants (plage Unicode U+0300-U+036F) par code, pour éviter tout risque
     de corruption des caractères accentués eux-mêmes dans le fichier source */
  const lo = String.fromCharCode(768), hi = String.fromCharCode(879);
  const noAccents = String(s || "").toLowerCase().normalize("NFD").replace(new RegExp("[" + lo + "-" + hi + "]", "g"), "");
  return noAccents.replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40) || "exercice";
}
/* "off" : rang de la première des quatre semaines de ce bloc dans la progression du document (0 pour les
   semaines 1 à 4, 4 pour les semaines 5 à 8…). Un bloc de l'application ne tient que quatre doses (doseOf) :
   un programme plus long en remplit autant de blocs qu'il faut, chacun avec sa tranche de doses, au lieu de
   perdre tout ce qui vient après la quatrième semaine. Au-delà de ce que le document décrit, la dernière dose
   connue est reprise plutôt que de laisser une case vide dans la séance du client. */
function sanitizeImportedItem(raw, idx, off) {
  const it = raw && typeof raw === "object" ? raw : {};
  const out = { e: typeof it.e === "string" && it.e.trim() ? slugId(it.e) : "exercice_" + (idx + 1) };
  const w = Array.isArray(it.w) ? it.w.map((x) => String(x || "").trim().slice(0, 100)) : null;
  if (w && w.some(Boolean)) {
    const o = Math.max(0, Math.round(Number(off)) || 0);
    const last = w.filter(Boolean).pop() || "";
    out.w = [0, 1, 2, 3].map((k) => (o + k < w.length ? w[o + k] : last));
  } else out.free = typeof it.free === "string" ? it.free.trim().slice(0, 140) : "";
  if (typeof it.n === "string" && it.n.trim()) out.n = it.n.trim().slice(0, 200);
  return out;
}
function sanitizeImportedSession(raw, fallbackId, off) {
  const s = raw && typeof raw === "object" ? raw : {};
  const out = {
    id: (typeof s.id === "string" && s.id.trim() ? slugId(s.id.trim()).slice(0, 24) : fallbackId) || fallbackId,
    t: typeof s.t === "string" && s.t.trim() ? s.t.trim().slice(0, 80) : "Séance",
    focus: typeof s.focus === "string" ? s.focus.trim().slice(0, 200) : "",
    lieu: typeof s.lieu === "string" ? s.lieu.trim().slice(0, 40) : "",
    wu: typeof s.wu === "string" ? s.wu.trim().slice(0, 400) : "",
    items: Array.isArray(s.items) ? s.items.slice(0, 20).map((x, i) => sanitizeImportedItem(x, i, off)) : [],
  };
  const day = Math.round(Number(s.day));
  if (Number.isInteger(day) && day >= 0 && day <= 6) { out.day = day; if (s.moment === "matin" || s.moment === "soir") out.moment = s.moment; }
  return out;
}
/* semaines distinctes (programme bespoke) regroupées par blocs de 4 (comme les programmes construits) : chaque
   séance d'un bloc de plusieurs semaines porte le numéro de sa semaine (wib), pour n'apparaître que la sienne */
function blocksFromWeeks(weeks) {
  const ws = (Array.isArray(weeks) ? weeks : []).slice(0, PDFIMPORT_MAXWEEKS);
  const blocks = [];
  for (let i = 0; i < ws.length; i += 4) {
    const grp = ws.slice(i, i + 4);
    const sessions = [];
    grp.forEach((wk, j) => {
      (wk.sessions || []).forEach((raw, k) => {
        const s = sanitizeImportedSession(raw, "s" + (i + j + 1) + "_" + (k + 1));
        if (grp.length > 1) { s.id += "-s" + (j + 1); s.wib = j + 1; }
        sessions.push(s);
      });
    });
    blocks.push({ n: grp.map((wk) => wk.n).filter(Boolean).join(" · ").slice(0, 120) || ("Bloc " + (blocks.length + 1)), focus: String(grp[0].focus || "").slice(0, 200), sessions });
  }
  return blocks;
}
/* séances-types (semaine qui se répète) : une seule fois chacune, jour fixe repris de l'IA ; deux séances-types
   sur le même jour (rare mais possible) deviennent automatiquement matin/soir plutôt que de se chevaucher */
function sessionsFromDayTypes(dayTypes, off) {
  const byDay = {};
  return dayTypes.map((d, i) => {
    const s = sanitizeImportedSession({ ...d.detail, id: d.t, t: d.t, lieu: d.lieu }, "j" + (i + 1), off);
    const day = Math.round(Number(d.day));
    if (Number.isInteger(day) && day >= 0 && day <= 6) {
      s.day = day;
      const n = (byDay[day] = (byDay[day] || 0) + 1);
      if (n === 2) s.moment = "soir"; else if (n === 1 && dayTypes.some((x, j) => j !== i && Math.round(Number(x.day)) === day)) s.moment = "matin";
    }
    return s;
  });
}
/* combien de semaines dure vraiment un programme à semaine type : ce que l'IA annonce (nWeeks), le nombre
   d'occurrences repérées dans le document (une page par semaine) et le nombre de doses écrites disent la même
   chose quand tout va bien ; on garde le plus grand des trois, pour ne jamais raccourcir le programme d'un
   athlète en cours de cycle. */
function repeatWeeks(meta, dayTypes) {
  const nums = [Math.round(Number(meta && meta.nWeeks)) || 0];
  (dayTypes || []).forEach((d) => {
    nums.push(Array.isArray(d.pages) ? d.pages.length : 0);
    (((d.detail || {}).items) || []).forEach((it) => nums.push(Array.isArray(it.w) ? it.w.filter((x) => String(x || "").trim()).length : 0));
  });
  return clamp(Math.max(...nums, 1), 1, PDFIMPORT_MAXREPEAT);
}
/* la semaine type répétée sur plus de quatre semaines remplit plusieurs blocs : mêmes séances, mêmes jours,
   mais la tranche de doses de ces quatre semaines-là. Sans cela l'athlète s'arrêtait à la semaine 4, quelle
   que soit la durée écrite dans le PDF. */
function blocksFromDayTypes(dayTypes, nWeeks, meta) {
  const n = Math.max(1, Math.ceil(nWeeks / 4));
  const name = String((meta && meta.blockName) || "Bloc 1").slice(0, 120);
  const focus = String((meta && meta.blockFocus) || "").slice(0, 200);
  return Array.from({ length: n }, (_, k) => ({ n: name, focus, sessions: sessionsFromDayTypes(dayTypes, k * 4) }));
}
function sanitizeImportedProgram(meta, blocks, weeks) {
  const m = meta && typeof meta === "object" ? meta : {};
  const refs = Array.isArray(m.refs) ? m.refs.filter((x) => typeof x === "string" && x.trim()).slice(0, 10).map((x) => x.trim().slice(0, 300)) : [];
  return {
    kind: "program", id: rid("c_"), isNew: true, fromPdf: true,
    /* durée réelle lue dans le document : c'est elle qui est posée sur le plan du client (28_pdf.js), et non
       le nombre de blocs × 4, qui ajouterait des semaines vides à la fin d'un programme de 6 semaines */
    weeks: clamp(Math.round(Number(weeks)) || (blocks && blocks.length ? blocks.length * 4 : 4), 1, PDFIMPORT_MAXREPEAT),
    n: (typeof m.n === "string" && m.n.trim() ? m.n.trim() : "Programme importé").slice(0, 80),
    short: typeof m.short === "string" ? m.short.trim().slice(0, 140) : "",
    desc: typeof m.desc === "string" ? m.desc.trim().slice(0, 400) : "",
    lieu: typeof m.lieu === "string" && m.lieu.trim() ? m.lieu.trim().slice(0, 40) : "Salle",
    maison: false, tests: [], better: {}, habits: [], refs,
    science: typeof m.science === "string" ? m.science.trim().slice(0, 1200) : "",
    blocks: blocks && blocks.length ? blocks : [{ n: "Bloc 1", focus: "", sessions: [] }],
  };
}
async function importProgramFromText(text, exo, sample, onProgress) {
  const allPages = pagesOf(text);
  const exList = exerciseListForAI(exo);
  onProgress && onProgress(1, 2);
  const meta = await importMeta(text, sample);
  if (meta && meta.repeating && Array.isArray(meta.days) && meta.days.length) {
    const days = meta.days.slice(0, PDFIMPORT_MAXDAYS).filter((d) => d && typeof d === "object");
    for (let i = 0; i < days.length; i++) {
      onProgress && onProgress(i + 2, days.length + 1);
      const d = days[i];
      const occ = pagesText(allPages, d.pages);
      try { d.detail = occ ? await sample.json(importDayTypePrompt(d, occ, exList), { cache: false }) : {}; }
      catch (e) { d.detail = {}; }
    }
    const nWeeks = repeatWeeks(meta, days);
    return sanitizeImportedProgram(meta, blocksFromDayTypes(days, nWeeks, meta), nWeeks);
  }
  const weeks0 = Array.isArray(meta.weeks) && meta.weeks.length ? meta.weeks : [{ n: "Semaine 1", focus: "", pages: allPages.map((p) => p[0]) }];
  const slices = weeks0.slice(0, PDFIMPORT_MAXWEEKS);
  const weeks = [];
  for (let i = 0; i < slices.length; i++) {
    onProgress && onProgress(i + 2, slices.length + 1);
    const weekText = pagesText(allPages, slices[i].pages) || text;
    const sessions = await importWeekSessions(slices[i], weekText, allPages, exList, sample);
    weeks.push({ n: slices[i].n, focus: slices[i].focus, sessions });
  }
  /* plusieurs semaines décrites : chacune a son contenu, la durée est leur nombre exact (6 semaines décrites
     = 6 semaines, pas 8 dont 2 vides). Une seule semaine décrite : elle se répète telle quelle, sur la durée
     annoncée par le document et au moins un bloc, comme avant. */
  const nWeeks = weeks.length > 1 ? weeks.length : Math.max(Math.round(Number(meta.nWeeks)) || 0, 4);
  const doc = sanitizeImportedProgram(meta, blocksFromWeeks(weeks), nWeeks);
  /* un document plus long que ce qu'une seule transformation peut lire (une réponse de l'IA par semaine) :
     on le dit au coach plutôt que de couper en silence (28_pdf.js l'affiche) */
  if (weeks0.length > slices.length) doc.cut = weeks0.length - slices.length;
  return doc;
}

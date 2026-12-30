/* ===== Espace coach ===== */
const COACH_NAV = [
  { id: "dash", n: "Tableau de bord" }, { id: "clients", n: "Clients" }, { id: "messages", n: "Messages" }, { id: "programmes", n: "Programmes" },
  { id: "equipe", n: "Clubs" }, { id: "exos", n: "Exercices" }, { id: "codes", n: "Codes & essais" }, { id: "finances", n: "Finances" }, { id: "reglages", n: "Offres & réglages" },
];
/* au téléphone : quatre écrans sous le pouce, les autres dans « Plus » (la rangée qui défilait cachait cinq onglets sur neuf) */
const COACH_TABS = [
  { id: "dash", n: "Accueil", i: "M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-6h4v6" }, { id: "clients", n: "Clients", i: "M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20c.8-3.6 3.2-5 6.5-5s5.7 1.4 6.5 5M16 4.5a3.5 3.5 0 010 6.3M18 15.2c2 .6 3.1 2.2 3.5 4.8" },
  { id: "messages", n: "Messages", i: "M4 5h16v11H9l-5 4z" }, { id: "equipe", n: "Clubs", i: "M12 3l8 3v6c0 4.5-3.3 7.7-8 9-4.7-1.3-8-4.5-8-9V6z" },
];

function rowInfo(row, lib, today, settings) {
  const p = row.profile || {}, plan = row.plan, sum = p.sum || {};
  const req = p.request || {};
  const pid = plan ? plan.programId : req.programId;
  const prog = progOf(pid, lib);
  const ps = plan && plan.status !== "pending" ? planState(plan, today) : null;
  const alerts = [];
  let status = { tone: "muted", n: "—" };
  if (!plan || plan.status === "pending") { status = { tone: "gold", n: p.access && p.access.lastOrder ? "Commande en cours" : "Sans accès" }; if ((req.programId || p.manual) && !(p.access && p.access.lastOrder) && !window.IS_SITE) alerts.push({ tone: "gold", n: "Nouvelle demande à valider", k: "plan", id: "demande", v: (req.programId || "") + "|" + (req.start || "") }); }
  else if (plan.status === "archived") status = { tone: "muted", n: "Archivé" };
  else if (ps && ps.phase === "avant") status = { tone: "muted", n: "Démarre le " + fmtD(plan.start) };
  else if (ps && ps.phase === "en_cours") status = { tone: "ok", n: "Semaine " + ps.week + "/" + ps.weeks };
  else if (ps && ps.phase === "fini") status = { tone: "muted", n: "Terminé" };
  const lite = plan && plan.offer === "lite" && plan.status === "active";
  /* Autonomie (avec ou sans coach IA) : personne ne répond aux bilans ; seules la sécurité et la vente restent à Antoine */
  const auto = !!(plan && offerAuto(plan.offer) && plan.status === "active");
  const lo0 = p.access && p.access.lastOrder;
  const liteOk = lite && Date.now() < liteEndMs(plan, lo0 && lo0.id ? { orders: { [lo0.id]: lo0 } } : null);
  if (lite) status = liteOk ? { tone: "ok", n: (ps && ps.phase === "en_cours" ? "S" + ps.week + "/" + ps.weeks + " · " : "") + "Lite jusqu'au " + fmtD(liteEnd(plan)) } : { tone: "muted", n: "Lite terminé" };
  /* formules de 6 et 12 mois : accès daté, les programmes s'enchaînent */
  const dated = !!(plan && plan.offer !== "lite" && plan.untilMs && plan.status === "active");
  const datedOk = dated && Date.now() < plan.untilMs;
  if (dated) status = datedOk ? { tone: "ok", n: (ps && ps.phase === "en_cours" ? "S" + ps.week + "/" + ps.weeks + " · " : "") + "jusqu'au " + fmtD(liteEnd(plan)) } : { tone: "muted", n: "Accès terminé" };
  if (datedOk && Math.ceil((plan.untilMs - Date.now()) / 86400000) <= 14) alerts.push({ tone: "gold", n: "Accès jusqu'au " + fmtD(liteEnd(plan)) + " : proposer la suite", k: "plan", id: "suite", v: plan.untilMs });
  if (plan && plan.offer === "surmesure" && plan.status === "active" && plan.customCycle !== cycOf(plan)) alerts.push({ tone: "gold", n: "Sur mesure : programme du cycle " + cycOf(plan) + " à écrire", k: "plan", id: "cycle", v: cycOf(plan) });
  if (p.screeningFlag && (!plan || plan.medicalHold !== false)) alerts.push({ tone: "warn", n: plan && plan.medicalHold ? "Avis médical à recevoir (séances en Reprise)" : "Questionnaire santé : avis médical", k: "plan", id: "avis", v: plan && plan.medicalHold ? "attente" : "questionnaire",
    fait: "Ses séances restent en mode Reprise tant que l'avis n'est pas enregistré dans sa fiche › Plan." });
  const lo = p.access && p.access.lastOrder;
  /* paiement automatique : on laisse 15 minutes au relais ; une commande avec code de réduction ne s'active jamais seule (montant inférieur à la grille), elle s'affiche tout de suite */
  const recentAuto = lo && lo.kind === "paiement" && !lo.promo && payMode(settings) === "auto" && Date.now() - new Date(lo.at).getTime() < 15 * 60 * 1000;
  if (lo && lo.status === "en_attente" && !recentAuto && !(plan && plan.source && plan.source.orderId === lo.id)) alerts.push({ at: lo.at || null, tone: "gold", n: lo.kind === "code" ? "Code " + (lo.code || "") + " à activer" : (lo.kind === "paiement" ? "Paiement Stripe à vérifier · " : "Commande à encaisser · ") + eur2(lo.price || 0) + (lo.promo ? " (code " + lo.promo.code + ", −" + lo.promo.pct + " %)" : ""), k: "plan", id: "commande", v: lo.id || lo.at,
    fait: "Son accès ne s'ouvre pas pour autant : active-le dans sa fiche › Plan." });
  if (lo && lo.withdrawal && !lo.withdrawal.refundedAt) alerts.push({ at: lo.at || null, tone: "bad", n: "Rétractation : rembourser " + eur2(lo.withdrawal.refund || 0), k: "plan", id: "retract", v: lo.id || lo.at, fait: "Note aussi le remboursement dans sa fiche › Plan : c'est ce qui établit l'avoir." });
  if (lo && lo.cancel && lo.cancel.stripe !== "ok" && !lo.cancel.doneAt) alerts.push({ at: lo.at || null, tone: "bad", n: "Résiliation : arrêter l'abonnement dans Stripe", k: "plan", id: "resil", v: lo.id || lo.at, fait: "Vérifie que l'abonnement est bien arrêté dans Stripe." });
  if (lo && lo.cancel && lo.cancel.refund > 0 && !lo.cancel.refundedAt) alerts.push({ at: lo.at || null, tone: "bad", n: "Résiliation : rembourser " + eur2(lo.cancel.refund), k: "plan", id: "resilremb", v: lo.id || lo.at, fait: "Note aussi le remboursement dans sa fiche › Plan : c'est ce qui établit l'avoir." });
  if (lite && liteNoticeDue(plan)) alerts.push({ tone: "warn", n: "Reconduction annuelle le " + fmtD(isoOf(new Date(plan.untilMs))) + " : envoyer l'information au client", k: "plan", id: "reconduction", v: plan.untilMs, fait: "L'information écrite est obligatoire : note l'envoi dans sa fiche › Plan." });
  if (plan && plan.source && ["code", "paiement"].includes(plan.source.kind) && !plan.reviewedAt && plan.status === "active" && !auto) alerts.push({ tone: "gold", n: "Nouvel accès (" + (plan.source.kind === "code" ? "code" : "paiement") + ") : vérifier le plan", k: "plan", id: "acces", v: plan.source.id || plan.validatedAt });
  if ((sum.lastPain || 0) >= 4) alerts.push({ tone: "bad", n: "Douleur " + sum.lastPain + "/10", k: "seances", id: "suivi", v: sum.painAt || (sum.nLogs || 0) + "|" + (sum.lastCheckinAt || "") });
  if (sum.aiAlert) alerts.push({ tone: "bad", n: "Alerte du coach IA", k: "ia", id: "alerte", v: sum.aiAlertAt || afSemaine(today) });
  if ((sum.videoPending || 0) > 0) alerts.push({ tone: "gold", n: plural(sum.videoPending, "vidéo", "vidéos") + " à corriger", k: "videos", id: "video", v: sum.videoAt || sum.videoPending + "|" + afSemaine(today) });
  if ((sum.aiPending || 0) > 0 && !sum.aiAlert) alerts.push({ tone: "gold", n: plural(sum.aiPending, "ajustement IA", "ajustements IA") + " à vérifier", k: "ia", id: "ajust", v: sum.aiAt || sum.aiPending + "|" + afSemaine(today) });
  else if ((sum.aiPending || 0) > 1 && sum.aiAlert) alerts.push({ tone: "gold", n: plural(sum.aiPending - 1, "autre point IA", "autres points IA") + " à vérifier", k: "ia", id: "ajust", v: sum.aiAt || sum.aiPending + "|" + afSemaine(today) });
  /* apports durablement insuffisants pour la charge (37_energie.js) : drapeau publié par le client, sans
     jamais la raison intime — le détail est dans sa fiche, onglet Nutrition */
  if (sum.energieBasse) alerts.push({ tone: "bad", n: "Apports bas pour la charge (" + fmtN(sum.energieBasse.manquePct, 0) + " % sous la référence)", k: "nutrition", id: "apports", v: afSemaine(today) });
  let adherence = null, weekDone = 0, weekPlanned = 0;
  if (ps && prog && plan.status !== "archived") {
    if (ps.phase === "en_cours") {
      const sinceStart = diffDays(plan.start, today);
      const last = sum.lastLogAt ? diffDays(sum.lastLogAt, today) : sinceStart;
      /* client qui n'a JAMAIS rien fait : prévenu dès le 3e jour, pas au 7e — à ce stade il n'a pas décroché,
         il n'a pas commencé, et ça se rattrape (35_demarrage.js). Remplace l'alerte d'inactivité, qui garde
         son rôle pour les clients déjà lancés. */
      const dem = demarrageAlerte(plan, sum.nLogs || 0, today);
      if (dem) alerts.push({ ...dem, id: "demarrer", v: plan.start + "|" + dem.tone });
      else if (last >= 7) alerts.push({ tone: "warn", n: "Aucune séance depuis " + last + " j", k: "seances", id: "inactif", v: sum.lastLogAt || plan.start });
      const left = diffDays(today, ps.end);
      if (left <= 7 && !lite && !dated) alerts.push({ tone: "gold", n: "Fin dans " + Math.max(0, left) + " j : proposer la suite", k: "plan", id: "fin", v: ps.end });
      weekPlanned = plannedCount(prog, plan, ps.week, lib);
      weekDone = (sum.weeksDone && sum.weeksDone[ps.week]) || 0;
      if (ps.week > 1) {
        let pl = 0, dn = 0;
        for (let w = 1; w < ps.week; w++) { const n = plannedCount(prog, plan, w, lib); pl += n; dn += Math.min(n, (sum.weeksDone && sum.weeksDone[w]) || 0); }
        adherence = pl ? dn / pl : null;
        if (adherence !== null && adherence < 0.6) alerts.push({ tone: "warn", n: "Régularité faible (" + Math.round(adherence * 100) + " %)", k: "vue", id: "regul", v: cycOf(plan) + "|" + Math.ceil(ps.week / 4) });
        if ((sum.lastCheckinW || 0) < ps.week - 1 && ps.day >= 2 && !lite && !auto) alerts.push({ tone: "muted", n: "Bilan S" + (ps.week - 1) + " non reçu : relancer", k: "bilans", id: "bilanabs", v: cycOf(plan) + "|" + (ps.week - 1) });
      }
    }
    if (ps.phase === "fini" && !lite && !datedOk) alerts.push({ tone: "muted", n: "Programme terminé : renouveler ou archiver", k: "plan", id: "termine", v: ps.end });
    if (ps.phase === "fini" && datedOk && plan.offer !== "surmesure") alerts.push({ tone: "gold", n: "Programme terminé : le client choisit le suivant (ou propose-le)", k: "plan", id: "termine", v: ps.end });
  }
  if (sum.lastCheckinW && !lite && !auto && !(row.replies && row.replies["w" + sum.lastCheckinW])) alerts.push({ at: sum.lastCheckinAt || null, tone: plan && plan.offer === "surmesure" ? "warn" : "gold", n: "Bilan S" + sum.lastCheckinW + " à lire" + (sum.lastQuestion ? " · question" : "") + (plan && plan.offer === "surmesure" ? " · Sur mesure, prioritaire" : ""), k: "bilans", id: "bilan", v: cycOf(plan) + "|" + sum.lastCheckinW + "|" + (sum.lastCheckinAt || "") });
  const price = plan && plan.status === "active" ? (lite ? litePrice(settings, (plan.lite && plan.lite.period) || "mois", !!(plan.lite && plan.lite.nutri)) : offerPrice(settings, plan.offer, dated ? plan.grantWeeks : plan.weeks)) : null;
  /* revenu mensuel moyen : prix ramené à 4 semaines (Lite annuel : prix / 12 ; 6 et 12 mois : prix / nombre de mois ; accès offert : 0) */
  const mrr = !price ? 0 : lite ? (plan.lite && plan.lite.mode === "code" ? 0 : liteOk ? (plan.lite && plan.lite.period === "an" ? price / 12 : price) : 0)
    : dated ? (datedOk && !(plan.source && plan.source.kind === "code") ? price / monthsOfW(plan.grantWeeks) : 0) : price / (plan.weeks / 4);
  return { p, plan, prog, ps, sum, alerts, status, adherence, weekDone, weekPlanned, price, mrr, lite, liteOk, dated, datedOk };
}

function CoachApp({ db, settings, lib, exo, dl, versAthlete, monUid }) {
  const [view, setView] = useState("dash");
  const [sel, setSel] = useState(null);
  const [progSel, setProgSel] = useState(null);
  const [editDoc, setEditDoc] = useState(null);
  const [preview, setPreview] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [rev, setRev] = useState(0);
  const clients = useCol(db, "clients", rev);
  const plans = useCol(db, "plans", rev);
  const replies = useCol(db, "replies", rev);
  const notes = useCol(db, "coachnotes", rev);
  const codes = useCol(db, "codes", rev);
  const today = todayISO();
  /* son propre dossier d'athlète n'est pas un client : il ne compte ni dans la liste ni dans les chiffres */
  const realIds = Object.keys(clients.items).filter((cid) => !monUid || cid !== monUid);
  const [showDemo, setShowDemo] = useState(null);
  const demo = useMemo(() => demoWorld(), []);
  const demoOn = showDemo === null ? realIds.length === 0 : showDemo;
  const [etats, marquer] = useAfEtats(db, notes.items._atraiter, [...realIds, ...Object.values(demo).map((d) => d.cid)]);
  const rows = useMemo(() => {
    const r = realIds.map((cid) => ({ cid, profile: clients.items[cid], plan: plans.items[cid] || null, replies: replies.items[cid] || {}, demo: false }));
    if (demoOn) Object.values(demo).forEach((d) => r.push({ cid: d.cid, profile: d.profile, plan: d.plan, replies: d.replies, demo: true }));
    return r.map((x) => { const info = rowInfo(x, lib, today, settings); return { ...x, info: { ...info, alerts: info.alerts.map((a) => ({ ...a, etat: afEtat(etats, x.cid, a.id, a.v) })) } }; });
  }, [clients.items, plans.items, replies.items, demoOn, lib, today, settings, etats]);
  const inbox = notes.items._inbox || {};
  const msgSeen = inbox.seen || {};
  /* Plus de bandeau des messages non lus : il faisait doublon avec « À traiter » sur le tableau de
     bord, et le poser sur les autres écrans n'aurait fait qu'ajouter du bruit. Le compte reste visible
     en permanence sur l'onglet Messages du menu (.nav-n).
     Leçon : dans un gabarit htm, un commentaire à la mode JSX s'affiche en clair à l'écran. Les
     commentaires se mettent donc ICI, dans le corps de la fonction, jamais dans le gabarit. */
  const msgUnread = rows.filter((r) => !r.demo && msgUnreadCoach(r.profile, msgSeen[r.cid]));
  useAppBadge(msgUnread.length);
  useAutoActivate(db, rows, codes);
  useLaunchSync(db, codes.items, settings);
  useLiteSync(db, rows);
  const fin = useAutoInvoices(db, rows, settings);
  /* réglages modifiés mais pas enregistrés : on le demande avant de quitter la page, au lieu de les perdre en silence */
  const garde = useRef(null);
  const [quitte, setQuitte] = useState(null);
  const [regSec, setRegSec] = useState("paiement");
  const [plus, setPlus] = useState(false);
  const partir = (f) => { setPlus(false); if (view === "reglages" && garde.current) setQuitte({ f }); else f(); };
  const go = (v, s) => partir(() => { if (v === "reglages" && s) setRegSec(s); setView(v); setSel(null); setProgSel(null); setEditDoc(null); try { window.scrollTo(0, 0); } catch (e) {} });
  const openClient = (cid, tab) => partir(() => { setSel({ cid, tab: tab || "vue" }); setView("client"); try { window.scrollTo(0, 0); } catch (e) {} });
  const actif = (id) => view === id || (view === "client" && id === "clients") || (["prog", "edit"].includes(view) && id === "programmes");

  const previewSrc = useMemo(() => (preview ? memSource(demo[preview === true ? "demo_lucas" : preview], "demo") : null), [preview]);
  if (preview && previewSrc) {
    return html`<${ClientApp} key=${String(preview)} src=${previewSrc} settings=${settings} lib=${lib} exo=${exo} db=${null} demo=${true} onExit=${() => { try { sessionStorage.removeItem("saison_preview"); } catch (e) {} setPreview(false); }}
      onSwitch=${() => setPreview(preview === "demo_sophie" ? "demo_lucas" : "demo_sophie")} />`;
  }
  const selRow = sel && rows.find((r) => r.cid === sel.cid);
  return html`<div className="coach">
    <aside className="side">
      <${Brand} sub="Espace coach" />
      <nav className="side-nav" aria-label="Navigation coach">${COACH_NAV.map((n) => html`<button key=${n.id} type="button" className=${actif(n.id) ? "on" : ""} onClick=${() => go(n.id)}>${n.n}${n.id === "messages" && msgUnread.length ? html`<span className="nav-n">${msgUnread.length}</span>` : null}</button>`)}</nav>
      <div className="side-f"><${Btn} kind="ghost" small onClick=${() => setPreview(true)}>Aperçu côté client</${Btn}>${window.IS_SITE ? html`<div className="side-out"><${SignOutLink} /></div>` : null}</div>
    </aside>
    <main className="c-content">
      <${CoachRulesAlert} errs=${[clients.err, plans.err, replies.err, notes.err, codes.err]} onRetry=${() => setRev((x) => x + 1)} />
      ${!db ? html`<div className="alert warn"><div><b>Enregistrement indisponible ici</b><p>Ouvre l'application depuis claude.ai pour enregistrer tes clients et tes programmes. Les exemples restent consultables.</p></div></div>` : null}
      ${view === "messages" ? html`<${CoachInbox} rows=${rows} seen=${msgSeen} openClient=${openClient} />` : null}
      ${view === "dash" ? html`<${Dashboard} rows=${rows} demoOn=${demoOn} realCount=${realIds.length} setShowDemo=${setShowDemo} openClient=${openClient}
          onAdd=${() => setAddOpen(true)} onImport=${() => setImportOpen(true)} onPreview=${() => setPreview(true)} settings=${settings} db=${db} versAthlete=${versAthlete}
          msgUnread=${msgUnread} goMessages=${() => go("messages")} goReglages=${(s) => go("reglages", s)} fin=${fin} go=${go} etats=${etats} marquer=${marquer} />` : null}
      ${view === "equipe" ? html`<${EquipeScreen} db=${db} rows=${rows} openClient=${openClient} />` : null}
      ${view === "clients" ? html`<${ClientsList} rows=${rows} openClient=${openClient} onAdd=${() => setAddOpen(true)} onImport=${() => setImportOpen(true)} db=${db} settings=${settings} />` : null}
      ${view === "client" && selRow ? html`<${ClientDetail} key=${selRow.cid} row=${selRow} demoData=${selRow.demo ? demo[selRow.cid] : null} db=${db} lib=${lib} exo=${exo}
          settings=${settings} note=${notes.items[selRow.cid]} msgSeen=${msgSeen[selRow.cid]} tab0=${sel.tab} onBack=${() => go(sel.tab === "messages" ? "messages" : "clients")}
          edit=${(d) => { setEditDoc(d); setView("edit"); }} />` : null}
      ${view === "client" && !selRow ? html`<${Empty} title="Client introuvable"><${Btn} onClick=${() => go("clients")}>Retour aux clients</${Btn}></${Empty}>` : null}
      ${view === "programmes" ? html`<${Library} lib=${lib} db=${db} open=${(p) => { setProgSel(p); setView("prog"); }} edit=${(d) => { setEditDoc(d); setView("edit"); }} />` : null}
      ${view === "prog" && progSel ? html`<${ProgramViewer} prog=${progSel} lib=${lib} exo=${exo} db=${db} onBack=${() => go("programmes")} edit=${(d) => { setEditDoc(d); setView("edit"); }} />` : null}
      ${view === "edit" && editDoc ? html`<${DocEditor} doc=${editDoc} db=${db} lib=${lib} exo=${exo} onDone=${() => go("programmes")} />` : null}
      ${view === "exos" ? html`<${ExercisesView} exo=${exo} db=${db} />` : null}
      ${view === "codes" ? html`<${CodesView} db=${db} codes=${codes.items} rows=${rows} lib=${lib} settings=${settings} />` : null}
      ${view === "finances" ? html`<${FinancesView} db=${db} fin=${fin} settings=${settings} rows=${rows} />` : null}
      ${view === "reglages" ? html`<${SettingsView} settings=${settings} db=${db} dl=${dl} rows=${rows} sec0=${regSec} onSec=${setRegSec} garde=${garde} onPreview=${(d) => { try { sessionStorage.setItem("saison_preview", d); } catch (e) {} setPreview(true); }} />` : null}
    </main>
    <nav className="c-tabs" aria-label="Navigation du téléphone">
      ${COACH_TABS.map((t) => html`<button key=${t.id} type="button" className=${actif(t.id) ? "on" : ""} aria-current=${actif(t.id) ? "page" : undefined} onClick=${() => go(t.id)}><${Icon} d=${t.i} /><span>${t.n}</span>${t.id === "messages" && msgUnread.length ? html`<span className="nav-n">${msgUnread.length}</span>` : null}</button>`)}
      <button type="button" className=${COACH_TABS.some((t) => actif(t.id)) ? "" : "on"} aria-expanded=${plus} onClick=${() => setPlus(true)}><${Icon} d="M4 7h16M4 12h16M4 17h16" /><span>Plus</span></button></nav>
    <${Modal} open=${plus} title="Plus" onClose=${() => setPlus(false)}><div className="plus-l">
      ${COACH_NAV.filter((n) => !COACH_TABS.some((t) => t.id === n.id)).map((n) => html`<button key=${n.id} type="button" className=${actif(n.id) ? "on" : ""} onClick=${() => go(n.id)}><span>${n.n}</span><span aria-hidden="true">›</span></button>`)}
      <button type="button" onClick=${() => { setPlus(false); setPreview(true); }}><span>Aperçu côté client</span><span aria-hidden="true">›</span></button>
      ${window.IS_SITE ? html`<${SignOutLink} />` : null}</div></${Modal}>
    <${Modal} open=${!!quitte} title="Réglages non enregistrés" onClose=${() => setQuitte(null)}>${quitte ? html`<div className="stack-s"><p>Tu as modifié tes réglages sans les enregistrer.</p>
      <div className="btnrow"><${Btn} onClick=${async () => { const f = quitte.f; const ok = garde.current ? await garde.current.save() : true; setQuitte(null); if (ok) f(); }}>Enregistrer et continuer</${Btn}>
        <${Btn} kind="quiet" onClick=${() => { const f = quitte.f; garde.current = null; setQuitte(null); f(); }}>Quitter sans enregistrer</${Btn}></div></div>` : null}</${Modal}>
    <${Modal} open=${addOpen} title="Ajouter un client" onClose=${() => setAddOpen(false)}>${addOpen ? html`<${AddClient} db=${db} lib=${lib} settings=${settings} onDone=${(cid) => { setAddOpen(false); if (cid) openClient(cid, "plan"); }} />` : null}</${Modal}>
    <${Modal} open=${importOpen} title="Importer un envoi client" onClose=${() => setImportOpen(false)}>${importOpen ? html`<${ImportBox} db=${db} onDone=${(cid) => { setImportOpen(false); if (cid) openClient(cid, "vue"); }} />` : null}</${Modal}>
  </div>`;
}

/* site : les règles Firestore doivent reconnaître le coach, sinon rien ne s'enregistre (réglages, codes, plans) */
function rulesForCoach(email) {
  const el = document.getElementById("fs-rules");
  const t = el ? el.textContent : "";
  return t ? t.replace("['ton-email@exemple.fr']", "['" + String(email || "").trim().toLowerCase() + "']") : "";
}
function CoachRulesAlert({ errs, onRetry }) {
  const toast = useToast();
  const denied = window.IS_SITE && errs.some((e) => /permission-denied/.test(String(e || "")));
  const [st, setSt] = useState({ retried: false, show: false, info: null, busy: false });
  const u = window.SITE && window.SITE.auth && window.SITE.auth.currentUser;
  const check = async (force) => {
    let r = null;
    try { r = u ? await u.getIdTokenResult(!!force) : null; } catch (e) {}
    return { email: (u && u.email) || "", verified: !!(r && r.claims && r.claims.email_verified) };
  };
  useEffect(() => {
    if (!denied) { if (st.show || st.retried) setSt((x) => ({ ...x, show: false })); return; }
    let alive = true, t = null;
    if (!st.retried) {
      /* premier refus : nouveau jeton (adresse fraîchement confirmée), puis nouvel essai */
      (async () => { const info = await check(true); if (!alive) return; setSt((x) => ({ ...x, retried: true, info })); onRetry(); })();
    } else t = setTimeout(() => { if (alive) setSt((x) => ({ ...x, show: true })); }, 1500);
    return () => { alive = false; clearTimeout(t); };
  }, [denied, st.retried]);
  if (!denied || !st.show || !st.info) return null;
  const C = (window.SITE && window.SITE.config) || {};
  const pid = (C.firebase || {}).projectId || "";
  const email = st.info.email.toLowerCase();
  const inConfig = typeof window.SITE.isCoachEmail === "function" ? window.SITE.isCoachEmail(u) : true;
  const copy = () => {
    const txt = rulesForCoach(email);
    if (!txt) { toast("Règles introuvables dans cette page : recopie le fichier firestore.rules du zip.", "warn"); return; }
    try { navigator.clipboard.writeText(txt).then(() => toast("Règles copiées avec ton adresse : colle-les dans Firebase.", "ok"), () => toast("Copie refusée par le navigateur.", "warn")); } catch (e) { toast("Copie refusée par le navigateur.", "warn"); }
  };
  const retry = async () => { setSt((x) => ({ ...x, busy: true })); const info = await check(true); setSt((x) => ({ ...x, info, busy: false, show: false })); onRetry(); };
  const url = "https://console.firebase.google.com/project/" + encodeURIComponent(pid) + "/firestore/databases/-default-/rules";
  return html`<div className="alert bad rules-alert" role="alert"><div className="stack">
    <b>Ta base refuse ton accès coach : rien ne s'enregistre</b>
    ${!st.info.verified ? html`<p>Ton adresse ${email} n'est pas encore confirmée pour la base. Ouvre le lien de confirmation reçu par e-mail (regarde dans les spams), puis clique sur « Revérifier ».</p>`
      : html`<p>Les règles de sécurité Firestore ne reconnaissent pas <b>${email}</b> comme coach. Réglages, codes et plans sont refusés tant qu'elles ne sont pas corrigées. Le plus souvent, l'adresse écrite dans les règles (ligne <code>request.auth.token.email</code>) est encore <code>ton-email@exemple.fr</code> ou différente, ou les dernières règles n'ont pas été publiées.</p>
      <ol className="small"><li>Clique sur « Copier les règles prêtes » (elles contiennent déjà ton adresse).</li><li>Ouvre les règles dans Firebase, clique dans le texte, sélectionne tout (Cmd + A ou Ctrl + A) et colle (Cmd + V ou Ctrl + V).</li><li>Clique sur « Publier », attends le message de confirmation, puis reviens ici et clique sur « Revérifier ».</li></ol>`}
    ${!inConfig ? html`<p className="small">Attention : ${email} n'est pas non plus dans <code>docs/config.js</code> (coachEmails).</p>` : null}
    <p className="small muted">Compte connecté : ${email} · adresse confirmée : ${st.info.verified ? "oui" : "non"} · projet Firebase : ${pid || "?"}</p>
    <div className="btnrow">${st.info.verified ? html`<${Btn} small onClick=${copy}>Copier les règles prêtes</${Btn}><a className="btn ghost sm" href=${url} target="_blank" rel="noopener">Ouvrir les règles dans Firebase</a>` : null}
      <${Btn} small kind="ghost" onClick=${retry} disabled=${st.busy}>Revérifier</${Btn}></div></div></div>`;
}

/* résiliations envoyées depuis le formulaire public du site */
function PublicCancels({ db, rows, openClient, onListe }) {
  const toast = useToast();
  const [list, setList] = useState([]);
  useEffect(() => {
    let u = null;
    try { u = db.collection("resiliations").onSnapshot((s) => setList(s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((x) => !x.done).sort((a, b) => String(a.at).localeCompare(String(b.at)))), () => {}); } catch (e) {}
    return () => { try { u && u(); } catch (e) {} };
  }, [db]);
  /* la liste remonte au tableau de bord (ses identifiants), pour que « À traiter » compte tout au même endroit et
     reconnaisse une nouvelle demande d'une demande déjà cochée.
     Ce hook est AVANT le retour anticipé : après, il ne s'exécuterait pas quand la liste est vide. */
  const ids = list.map((x) => x.id).sort().join(",");
  useEffect(() => { if (onListe) onListe(ids ? ids.split(",") : []); }, [ids]);
  if (!list.length) return null;
  const byMail = (m) => rows.find((r) => !r.demo && String((r.profile && r.profile.email) || "").toLowerCase() === m);
  const done = async (x) => { try { await db.doc("resiliations/" + x.id).update({ done: true, doneAt: nowISO() }); toast("Résiliation traitée.", "ok"); } catch (e) { toast("Enregistrement impossible" + errWhy(e, true), "bad"); } };
  return html`<div className="alert bad" id="a-resiliations"><div><b>${plural(list.length, "résiliation reçue", "résiliations reçues")} depuis le site</b>
    ${list.map((x) => { const r = byMail(x.email); return html`<p key=${x.id}>${new Date(x.at).toLocaleString("fr-FR")} · ${x.name} · ${x.email}${x.ref ? " · commande " + x.ref : ""}${x.msg ? " · « " + x.msg + " »" : ""}
      ${r ? html` · <button type="button" className="linkbtn" onClick=${() => openClient(r.cid)}>Ouvrir la fiche</button>` : " · compte introuvable"} · <button type="button" className="linkbtn" onClick=${() => done(x)}>Traitée</button></p>`; })}
    <p className="small">À faire : arrêter l'abonnement dans Stripe (fin de période), puis confirmer par e-mail au client la date de fin et l'arrêt des prélèvements.</p></div></div>`;
}
/* demandes de devis de l'offre club, envoyées depuis la page d'accueil du site */
const CLUB_OFFRES_N = { saison: "la saison", cycle: "un cycle", joueurs: "saison + accès joueurs" };
function ClubDemandes({ db, settings, onListe }) {
  const toast = useToast();
  const [list, setList] = useState([]);
  useEffect(() => {
    let u = null;
    try { u = db.collection("demandes_club").onSnapshot((s) => setList(s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((x) => !x.done).sort((a, b) => String(b.at).localeCompare(String(a.at)))), () => {}); } catch (e) {}
    return () => { try { u && u(); } catch (e) {} };
  }, [db]);
  /* la liste remonte au tableau de bord (ses identifiants), pour que « À traiter » compte tout au même endroit et
     reconnaisse une nouvelle demande d'une demande déjà cochée.
     Ce hook est AVANT le retour anticipé : après, il ne s'exécuterait pas quand la liste est vide. */
  const ids = list.map((x) => x.id).sort().join(",");
  useEffect(() => { if (onListe) onListe(ids ? ids.split(",") : []); }, [ids]);
  if (!list.length) return null;
  const done = async (x) => { try { await db.doc("demandes_club/" + x.id).update({ done: true, doneAt: nowISO() }); toast("Demande traitée.", "ok"); } catch (e) { toast("Enregistrement impossible" + errWhy(e, true), "bad"); } };
  /* le prix de la demande telle qu'elle est faite : ce qu'il reste à écrire dans le devis */
  const chiffre = (x) => {
    const base = x.offre === "cycle" ? clubPrice(settings, "cycle") : clubPrice(settings, "saison");
    const nj = Math.max(Number(x.joueurs) || 0, clubMinJ(settings));
    const j = x.offre === "joueurs" ? nj * (clubPrice(settings, "joueur") || 0) : 0;
    return eur((base || 0) + j) + (j ? " (" + eur(base) + " + " + plural(nj, "joueur") + ")" : "");
  };
  /* un club qui a choisi la carte a déjà le lien de paiement sous les yeux : ce n'est pas la même suite
     pour Antoine (vérifier l'encaissement dans Stripe) que pour un devis à écrire. */
  const carte = list.some((x) => x.pay === "carte");
  return html`<div className="alert gold" id="a-devis"><div><b>${plural(list.length, "demande de club", "demandes de club")}</b>
    ${list.map((x) => html`<p key=${x.id}>${new Date(x.at).toLocaleString("fr-FR")} · <b>${x.club}</b>${x.sport ? " · " + x.sport : ""}${x.joueurs ? " · " + plural(x.joueurs, "joueur") : ""} · ${CLUB_OFFRES_N[x.offre] || x.offre} → ${chiffre(x)} · ${x.pay === "carte" ? "paiement par carte" : "sur devis"}
      <br /><span className="muted small">${x.name} · ${x.email}${x.tel ? " · " + x.tel : ""}${x.msg ? " · « " + x.msg + " »" : ""}</span>
      · <button type="button" className="linkbtn" onClick=${() => done(x)}>Traitée</button></p>`)}
    <p className="small">${carte ? "À faire : vérifier l'encaissement dans Stripe (la référence de la demande y est portée), émettre la facture au nom du club, puis ouvrir la saison ou le cycle et créer les accès joueurs. Une demande « sur devis » : envoyer le devis d'abord." : "À faire : envoyer le devis, puis à l'accord ouvrir la saison ou le cycle au club et créer les accès joueurs."}</p></div></div>`;
}
/* ---------- Tableau de bord ---------- */
/* « À traiter » : UNE liste, et un compteur qui dit la vérité.
   Avant, le travail d'Antoine était éparpillé sur quatre surfaces — un bandeau de messages non lus, une
   carte des résiliations, une carte des demandes de club, et une liste qui ne voyait que les alertes
   clients. Le compteur, lui, ne comptait pas la même chose que la liste juste en dessous. On réunit
   tout : chaque ligne dit qui, quoi, depuis quand, et un clic mène là où l'on agit. */
function Dashboard({ rows, demoOn, realCount, setShowDemo, openClient, onAdd, onImport, onPreview, settings, db, versAthlete, msgUnread, goMessages, goReglages, etats, marquer, fin, go }) {
  const [cancels, setCancels] = useState([]);
  const [devis, setDevis] = useState([]);
  const nCancel = cancels.length, nDevis = devis.length;
  const [vue, setVue] = useState("ouverts");
  const [tout, setTout] = useState(false);
  const active = rows.filter((r) => r.info.plan && r.info.plan.status === "active" && (r.info.lite ? r.info.liteOk : r.info.dated ? r.info.datedOk : r.info.ps && r.info.ps.phase !== "fini"));
  const alerts = rows.flatMap((r) => r.info.alerts.map((a) => ({ ...a, r })));
  const order = { bad: 0, warn: 1, gold: 2, muted: 3 };
  const ecarts = tarifEcarts(settings), liensKo = payLiensManquants(settings), liensX2 = payLiensDoublons(settings), clubKo = clubLiensManquants(settings);
  const saute = (id) => { try { const e = document.getElementById(id); if (e) e.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (x) {} };
  const reg = { qui: "Offres & réglages", cle: "_reglages", sous: "", at: null, go: () => goReglages("paiement") }, site = { qui: "Depuis le site", cle: "_site", sous: "", at: null };
  const tous = [
    ...alerts.map((a) => ({ tone: a.tone, n: a.n, qui: (a.r.profile && a.r.profile.name) || "Client", cle: a.r.cid, cid: a.r.cid, id: a.id, v: a.v, fait: a.fait,
      sous: a.r.info.prog ? a.r.info.prog.n : "", at: a.at || null,
      go: () => openClient(a.r.cid, ["plan", "bilans", "seances", "ia", "videos", "sante", "nutrition"].includes(a.k) ? a.k : "vue") })),
    ...(msgUnread || []).map((r) => ({ tone: "gold", n: "Message non lu", qui: (r.profile && r.profile.name) || "Client", cle: r.cid, cid: r.cid, id: "message", v: r.profile.sum.msgAt, sous: "", at: null, go: goMessages })),
    ...(nCancel ? [{ ...site, tone: "bad", id: "resiliations", v: cancels, n: plural(nCancel, "résiliation à traiter", "résiliations à traiter"), go: () => saute("a-resiliations"), fait: "Clique aussi sur « Traitée » dans l'encadré rouge une fois l'abonnement arrêté." }] : []),
    ...(nDevis ? [{ ...site, tone: "gold", id: "devis", v: devis, n: plural(nDevis, "demande de devis club", "demandes de devis club"), go: () => saute("a-devis") }] : []),
    /* deux pieges silencieux des reglages de vente : un ancien prix enregistre qui l'emporte sur la
       grille, et un lien de paiement absent qui bascule le client en « Antoine te contacte ». */
    ...(ecarts.length ? [{ ...reg, tone: "warn", id: "prix", v: ecarts.map((e) => e.offer + e.weeks + ":" + e.enregistre + "/" + e.reference), n: plural(ecarts.length, "prix différent de la grille", "prix différents de la grille") }] : []),
    ...(liensKo.length ? [{ ...reg, tone: "warn", id: "liens", v: liensKo.map((x) => x.cle), n: plural(liensKo.length, "lien de paiement manquant", "liens de paiement manquants") }] : []),
    ...(liensX2.length ? [{ ...reg, tone: "bad", id: "liensx2", v: liensX2.map((g) => g.join(" ")), n: "Même lien de paiement pour deux formules" }] : []),
    ...(clubKo.length ? [{ ...reg, tone: "warn", id: "liensclub", v: clubKo.map((x) => x.cle), n: plural(clubKo.length, "ligne de l'offre club sans paiement en ligne", "lignes de l'offre club sans paiement en ligne"), go: () => goReglages("club") }] : []),
  ].map((x) => ({ ...x, etat: afEtat(etats, x.cle, x.id, x.v) }));
  /* trois listes : ce qui attend, ce que tu as vu, ce que tu as géré (40_atraiter.js) */
  const aFaire = tous.filter((x) => !afRange(x.etat, x.tone)), listeVus = tous.filter((x) => x.etat === "vu" && afRange(x.etat, x.tone)), listeGeres = tous.filter((x) => x.etat === "gere");
  const nAGerer = aFaire.filter((x) => x.etat === "gerer").length;
  const onglet = vue === "vus" && listeVus.length ? "vus" : vue === "geres" && listeGeres.length ? "geres" : "ouverts";
  const liste = onglet === "vus" ? listeVus : onglet === "geres" ? listeGeres : aFaire;
  const jours = (at) => { try { return at ? diffDays(String(at).slice(0, 10), todayISO()) : null; } catch (e) { return null; } };
  /* du plus grave au moins grave, puis du plus ancien au plus récent : ce qui attend depuis longtemps
     remonte, au lieu de se faire enterrer par ce qui vient d'arriver. */
  liste.sort((a, b) => (order[a.tone] - order[b.tone]) || ((jours(b.at) || 0) - (jours(a.at) || 0)));
  /* le compteur compte TOUT ce que la liste affiche, points mineurs compris : un chiffre qui exclut
     des lignes visibles n'est pas un chiffre auquel on peut se fier. */
  const nFaire = aFaire.length;
  /* regroupé par personne : un client qui a quatre points n'occupe plus quatre lignes. L'ordre des
     groupes vient de l'ordre déjà trié (gravité, puis ancienneté) : le premier point d'un client
     décide de sa place, donc le plus urgent et le plus ancien remontent.
     Cliquer le NOM mène au point le plus urgent de cette personne — pas à une fiche générique :
     depuis le tableau de bord, un clic doit mener là où l'on agit. Chaque pastille, elle, mène à
     son point précis. */
  const groupes = [];
  const parQui = new Map();
  liste.forEach((x) => {
    let g = parQui.get(x.cle);
    if (!g) { g = { cle: x.cle, qui: x.qui, cid: x.cid || null, sous: x.sous, vieux: null, items: [] }; parQui.set(x.cle, g); groupes.push(g); }
    if (!g.sous && x.sous) g.sous = x.sous;
    const j = jours(x.at);
    if (j !== null && (g.vieux === null || j > g.vieux)) g.vieux = j;
    g.items.push(x);
  });
  const vus = tout ? groupes : groupes.slice(0, 8);
  const wkDone = active.reduce((s, r) => s + Math.min(r.info.weekDone, r.info.weekPlanned), 0), wkPl = active.reduce((s, r) => s + r.info.weekPlanned, 0);
  const mrr = active.reduce((s, r) => s + (r.info.mrr || 0), 0);
  const now = new Date();
  const name = (settings && settings.coach && settings.coach.name) || COACH_NAME_DEFAULT;
  /* échéance URSSAF : en haut dans les dix derniers jours, en bas de page le reste du mois */
  const urg = db && fin ? diffDays(todayISO(), declDue(fin.params).avant) <= 10 : false;
  const finA = db ? html`<${FinAlert} fin=${fin} go=${go} />` : null;
  return html`<div className="stack dash">
    <header className="page-h"><div><div className="eyebrow">${JOURS[now.getDay()]} ${fmtD(todayISO())}</div><h1>Bonjour ${name}</h1></div>
      <div className="btnrow"><${Btn} onClick=${onAdd}>Ajouter un client</${Btn}>${window.IS_SITE ? null : html`<${Btn} kind="ghost" onClick=${onImport}>Importer un envoi</${Btn}>`}
        ${versAthlete ? html`<${Btn} kind="quiet" onClick=${versAthlete}>Mon espace athlète</${Btn}>` : null}</div></header>
    ${window.IS_SITE && db ? html`<${PublicCancels} db=${db} rows=${rows} openClient=${openClient} onListe=${setCancels} /><${ClubDemandes} db=${db} settings=${settings} onListe=${setDevis} />` : null}
    ${urg ? finA : null}
    ${legalMissing(settings).length ? html`<div className="alert warn"><div><b>Informations légales à compléter</b><p>${legalMissing(settings).join(", ")} : elles s'affichent dans tes conditions de vente et tes mentions légales.</p></div><${Btn} small kind="ghost" onClick=${() => goReglages("legal")}>Compléter</${Btn}></div>` : null}
    ${demoOn ? html`<div className="alert gold"><div><b>${realCount ? "Exemples affichés" : "Exemples affichés en attendant tes premiers clients"}</b><p>Les clients marqués EXEMPLE ne sont pas enregistrés : ils montrent ce que tu verras.</p></div><${Btn} small kind="ghost" onClick=${() => setShowDemo(false)}>Masquer</${Btn}></div>`
      : html`<div className="right"><button type="button" className="linkbtn" onClick=${() => setShowDemo(true)}>Afficher les exemples</button></div>`}
    <div className="stats4">
      <${Stat} n=${active.length} label="Clients actifs" />
      <${Stat} n=${nFaire} label="À traiter" tone=${aFaire.some((a) => a.tone === "bad") ? "bad" : ""} />
      <${Stat} n=${wkPl ? wkDone + "/" + wkPl : "—"} label="Séances cette semaine" sub=${wkPl ? Math.round((wkDone / wkPl) * 100) + " % réalisées" : null} />
      <${Stat} n=${eur(mrr)} label="Revenu mensuel estimé" sub="formules actives" />
    </div>
    <${Card} className="d-af" title="À traiter" sub=${aFaire.length ? plural(aFaire.length, "point") + " · " + plural(new Set(aFaire.map((x) => x.cle)).size, "personne") + (nAGerer ? " · " + nAGerer + " à gérer" : "") : "Rien d'urgent"}>
      ${listeVus.length || listeGeres.length ? html`<${Seg} id="af-onglets" options=${[{ v: "ouverts", n: "À traiter (" + aFaire.length + ")" }, ...(listeVus.length ? [{ v: "vus", n: "Vus (" + listeVus.length + ")" }] : []), ...(listeGeres.length ? [{ v: "geres", n: "Gérés (" + listeGeres.length + ")" }] : [])]} value=${onglet} onChange=${(v) => { setVue(v); setTout(false); }} />` : null}
      ${liste.length ? html`<ul className="alerts">${vus.map((g) => html`<li key=${g.cle}>
        <div className="af-qui">${g.items[0] && g.items[0].go ? html`<button type="button" className="af-n" onClick=${g.items[0].go}><b>${g.qui}</b></button>` : html`<b>${g.qui}</b>`}${g.sous ? html`<span className="muted small">${g.sous}</span>` : null}
          ${g.vieux !== null && g.vieux > 0 ? html`<span className="af-j">${"depuis " + g.vieux + " j"}</span>` : null}</div>
        <div className="af-l">${g.items.map((a) => html`<${AfPoint} key=${a.id} x=${a} marquer=${marquer} />`)}</div></li>`)}</ul>
        ${groupes.length > vus.length ? html`<div className="center"><button type="button" className="linkbtn" onClick=${() => setTout(true)}>${"Voir les " + (groupes.length - vus.length) + " autres"}</button></div>` : null}
        <p className="muted small">${onglet === "ouverts" ? "Vu : rien à faire, le point se range. À gérer : il reste ici. Géré : il se range. Un point rangé revient seulement s'il y a du nouveau." : "Reclique sur la case cochée pour remettre un point dans la liste."}</p>`
        : html`<p className="muted small">${tous.length ? "Tout est vu ou géré." : "Tous les bilans ont une réponse et aucun client n'a d'alerte."}</p>`}
    </${Card}>
    <${Card} title="Clients" action=${html`<span className="muted small">${plural(rows.length, "client")}</span>`}><${ClientTable} rows=${rows} openClient=${openClient} /></${Card}>
    ${realCount === 0 && window.IS_SITE ? html`<${Card} title="Démarrer avec tes clients" sub="Ton site est prêt à recevoir des inscriptions"><${SiteAccessHowto} onPreview=${onPreview} /></${Card}>` : null}
    ${realCount === 0 && !window.IS_SITE ? html`<${Card} title="Démarrer avec tes clients" sub="Deux façons de donner accès à l'application">
      <ol className="howto">
        <li><b>Synchronisation automatique (conseillée).</b> Dans le menu Partager de cette page, invite le client par e-mail avec le droit de modification. Il crée un compte Claude gratuit, s'inscrit dans l'application et ses séances arrivent ici en direct.</li>
        <li><b>Sans compte.</b> Crée le client avec « Ajouter un client », copie son code d'accès et envoie-le-lui avec le lien de la page. Ses données restent sur son téléphone : il t'envoie ses données (un texte à copier) et tu les importes avec « Importer un envoi ».</li>
        <li>Pour voir l'expérience du client, ouvre l'<button type="button" className="linkbtn" onClick=${onPreview}>aperçu côté client</button>.</li>
      </ol></${Card}>` : null}
    ${urg ? null : finA}
  </div>`;
}
function ClientTable({ rows, openClient, gestion, clubs, onSupprimer }) {
  if (!rows.length) return html`<p className="muted small">Aucun client pour l'instant.</p>`;
  /* une alerte rangée dans « À traiter » (vue ou gérée) ne compte plus ici non plus */
  const ouv = (r) => r.info.alerts.filter((a) => !afRange(a.etat, a.tone)), graves = (r) => ouv(r).filter((a) => a.tone === "bad" || a.tone === "warn").length;
  const sorted = rows.slice().sort((a, b) => (ouv(b).length - ouv(a).length) || String(a.profile.name).localeCompare(String(b.profile.name)));
  const clubName = (r) => { const c = r.profile && r.profile.club && clubs && clubs[r.profile.club]; return c ? c.n + (r.profile.clubRole === "entraineur" ? " · entraîneur" : "") : null; };
  return html`<div className="tscroll"><table className="ctable">
    <thead><tr><th>Client</th><th>Programme</th><th>Avancement</th><th>Régularité</th><th>Dernière séance</th><th>Statut</th>${gestion ? html`<th>Gérer</th>` : null}</tr></thead>
    <tbody>${sorted.map((r) => {
      const i = r.info;
      return html`<tr key=${r.cid} onClick=${() => openClient(r.cid)} tabIndex="0" onKeyDown=${(e) => e.key === "Enter" && openClient(r.cid)}>
        <th><span className="who"><${Avatar} profile=${r.profile} size=${30} /><span><b>${r.profile.name || "Client"}</b><span className="chips">${clubName(r) ? html`<${Pill} tone="gold">${clubName(r)}</${Pill}>` : null}${r.demo ? html`<${Pill}>EXEMPLE</${Pill}>` : null}${r.profile.local ? html`<${Pill}>sans compte</${Pill}>` : null}</span><small>${sportLabel(r.profile) || r.profile.sport || ""}</small></span></span></th>
        <td data-l="Programme">${i.prog ? i.prog.n : "—"}<small>${i.plan ? offerName(i.plan.offer) + " · " + planDur(i.plan) : (i.p.request ? "demandé : " + (i.p.request.offer === "lite" ? "Lite" : durName(i.p.request.weeks)) : "")}</small></td>
        <td data-l="Avancement">${i.ps && i.ps.phase === "en_cours" ? html`<div className="mini"><${Bar} value=${i.ps.week / i.ps.weeks} /><small>S${i.ps.week}/${i.ps.weeks} · ${i.weekDone}/${i.weekPlanned} cette semaine</small></div>` : "—"}</td>
        <td data-l="Régularité">${i.adherence === null ? "—" : html`<span className=${i.adherence >= 0.8 ? "ok-t" : i.adherence >= 0.6 ? "warn-t" : "bad-t"}>${Math.round(i.adherence * 100)} %</span>`}</td>
        <td data-l="Dernière séance">${i.sum.lastLogAt ? fmtD(i.sum.lastLogAt) : "—"}</td>
        <td className="ct-s"><${Pill} tone=${i.status.tone}>${i.status.n}</${Pill}>${graves(r) ? html` <${Pill} tone="bad">${plural(graves(r), "alerte")}</${Pill}>` : null}</td>
      ${gestion ? html`<td>${r.demo ? html`<span className="muted small">exemple</span>` : html`<button type="button" className="linkbtn bad-t" onClick=${(e) => { e.stopPropagation(); onSupprimer(r); }}>Supprimer</button>`}</td>` : null}
      </tr>`;
    })}</tbody></table></div>`;
}
function ClientsList({ rows, openClient, onAdd, onImport, db, settings }) {
  const [f, setF] = useState("tous");
  const [q, setQ] = useState("");
  const [gestion, setGestion] = useState(false);
  const [sup, setSup] = useState(null);          /* client en cours de suppression */
  const clubs = useCol(db, "clubs");
  const filt = rows.filter((r) => {
    const i = r.info;
    if (q && !String(r.profile.name || "").toLowerCase().includes(q.toLowerCase())) return false;
    if (f === "actifs") return i.plan && i.plan.status === "active" && i.ps && i.ps.phase !== "fini";
    if (f === "attente") return !i.plan || i.plan.status === "pending";
    if (f === "termines") return i.plan && (i.plan.status === "archived" || (i.ps && i.ps.phase === "fini"));
    return true;
  });
  return html`<div className="stack">
    <header className="page-h"><div><h1>Clients</h1><p className="muted small">${plural(rows.filter((r) => !r.demo).length, "client")}${rows.some((r) => r.demo) ? " · " + plural(rows.filter((r) => r.demo).length, "exemple affiché", "exemples affichés") : ""}${gestion ? " · mode Gérer : la colonne de droite permet de supprimer un client" : ""}</p></div>
      <div className="btnrow"><${Btn} onClick=${onAdd}>Ajouter un client</${Btn}>${window.IS_SITE ? null : html`<${Btn} kind="ghost" onClick=${onImport}>Importer un envoi</${Btn}>`}
        <${Btn} kind=${gestion ? undefined : "quiet"} onClick=${() => setGestion(!gestion)}>${gestion ? "Terminer" : "Gérer"}</${Btn}></div></header>
    <div className="filters"><${Seg} options=${[{ v: "tous", n: "Tous" }, { v: "actifs", n: "Actifs" }, { v: "attente", n: "À valider" }, { v: "termines", n: "Terminés" }]} value=${f} onChange=${setF} />
      <input id="q-clients" className="search" placeholder="Rechercher un client" value=${q} onChange=${(e) => setQ(e.target.value)} /></div>
    <${Card}><${ClientTable} rows=${filt} openClient=${openClient} gestion=${gestion} clubs=${clubs.items} onSupprimer=${(r) => setSup(r)} /></${Card}>
    <${Modal} open=${!!sup} title=${"Supprimer " + ((sup && sup.profile && sup.profile.name) || "ce client")} onClose=${() => setSup(null)}>
      ${sup ? html`<${ClientSupprimer} db=${db} cid=${sup.cid} name=${(sup.profile || {}).name} demo=${sup.demo} relay=${relayOf(settings)} onDone=${() => setSup(null)} />` : null}</${Modal}>
  </div>`;
}

/* ---------- Fiche client ---------- */
function ClientDetail({ row, demoData, db, lib, exo, settings, note, msgSeen, tab0, onBack, edit }) {
  const src = useMemo(() => (demoData ? memSource(demoData, "demo") : db ? dbSource(db, row.cid) : null), [row.cid]);
  useEffect(() => () => { src && src.close && src.close(); }, [src]);
  const data = useSource(src);
  const [tab, setTab] = useState(tab0 || "vue");
  const today = todayISO();
  const plan = data.plan && data.plan.status !== "pending" ? data.plan : null;
  const profV = profPlan(data.profile, plan);
  const prog = persoProg(sportProg(progOf(plan ? plan.programId : (data.profile && data.profile.request && data.profile.request.programId), lib), profV), profV);
  const stats = useMemo(() => computeStats(data, plan, prog, lib, today), [data, plan, prog, lib, today]);
  const p = data.profile || row.profile || {};
  const pmods = modsOf(profPlan(p, plan));
  const info = rowInfo({ profile: p, plan: data.plan, replies: data.replies }, lib, today, settings);
  const msgNew = !row.demo && msgUnreadCoach(p, msgSeen);
  const tabs = [{ v: "vue", n: "Vue d'ensemble" }, { v: "messages", n: "Messages" + (msgNew ? " (nouveau)" : "") }, { v: "bilans", n: "Bilans" }, { v: "seances", n: "Séances" }, { v: "terrain", n: "Sport & terrain" }, { v: "tests", n: "Tests" }, { v: "videos", n: "Vidéos" + ((info.sum.videoPending || 0) ? " (" + info.sum.videoPending + ")" : "") }, { v: "pdf", n: "Fichiers PDF" + (Object.keys(data.pdfs || {}).length ? " (" + Object.keys(data.pdfs || {}).length + ")" : "") }, { v: "nutrition", n: "Nutrition" }, { v: "sante", n: "Santé" }, { v: "ia", n: "Coach IA" + ((info.sum.aiPending || 0) ? " (" + info.sum.aiPending + ")" : "") }, { v: "plan", n: "Plan" }, { v: "notes", n: "Notes" }]
    .filter((t) => !(t.v === "ia" && window.IS_SITE && !row.demo && !Object.values(data.ai || {}).some((a) => a && a.by !== "coach")));
  if (!src) return html`<${Empty} title="Données indisponibles" text="Ouvre l'application depuis claude.ai." />`;
  return html`<div className="stack">
    <button type="button" className="linkbtn back-l" onClick=${onBack}>‹ Tous les clients</button>
    <header className="page-h"><div><div className="eyebrow">${prog ? prog.n : "Sans programme"}${plan ? " · " + offerName(plan.offer) + " · " + planDur(plan) : ""}</div>
      <h1 className="who"><${Avatar} profile=${p} photo=${data.media && data.media.photo && data.media.photo.data} size=${48} /><span>${p.name || "Client"}</span>${row.demo ? html`<${Pill}>EXEMPLE</${Pill}>` : null}</h1>
      <div className="chips"><${Pill} tone=${info.status.tone}>${info.status.n}</${Pill}>${p.lang && p.lang !== "fr" ? html`<${Pill} tone="gold">Langue : ${langFr(p.lang)}</${Pill}>` : null}${pmods && !modsAll(pmods) ? html`<${Pill} tone="gold">${modsLabel(pmods)}</${Pill}>` : null}${info.alerts.map((a, i) => html`<${Pill} key=${i} tone=${a.tone}>${a.n}</${Pill}>`)}</div></div>
      <div className="contactcol">${p.email ? html`<div className="contact"><span>${p.email}</span><${CopyBtn} text=${p.email} /></div>` : null}${p.phone ? html`<div className="contact"><span>${p.phone}</span><${CopyBtn} text=${p.phone} /></div>` : null}</div></header>
    <div className="tabs-scroll"><${Seg} options=${tabs} value=${tab} onChange=${setTab} /></div>
    ${!data.ready ? html`<p className="muted">Chargement…</p>` : null}
    ${tab === "vue" ? html`<${ClientOverview} data=${data} plan=${plan} prog=${prog} stats=${stats} info=${info} lib=${lib} />` : null}
    ${tab === "messages" ? html`<${CoachMessages} data=${data} src=${src} cid=${row.cid} seenAt=${msgSeen} db=${db} demo=${!!row.demo} name=${p.name} />` : null}
    ${tab === "bilans" ? html`<${CoachBilans} data=${data} src=${src} plan=${plan} prog=${prog} lib=${lib} settings=${settings} />` : null}
    ${tab === "nutrition" ? html`<${CoachNutrition} data=${data} src=${src} />` : null}
    ${tab === "ia" ? html`<${CoachAI} data=${data} src=${src} plan=${data.plan} settings=${settings} lib=${lib} />` : null}
    ${tab === "terrain" ? html`<${EqClientCard} data=${data} src=${src} db=${row.demo ? null : db} cid=${row.cid} /><${PersoCard} data=${data} src=${src} plan=${plan} lib=${lib} coachView=${true} /><${CoachTerrain} data=${data} src=${src} plan=${plan} prog=${prog} />` : null}
    ${tab === "seances" ? html`${plan && prog ? html`<${WeekPlanning} prog=${prog} plan=${plan} w=${stats.ps.phase === "en_cours" ? stats.ps.week : stats.ps.phase === "fini" ? plan.weeks : 1} lib=${lib} logs=${data.logs} coachView=${true} />` : null}${plan ? html`<${AutoregSettings} data=${data} src=${src} plan=${plan} />` : null}<${CoachLogs} data=${data} src=${src} plan=${plan} prog=${prog} exo=${exo} />` : null}
    ${tab === "tests" ? html`<${CoachTests} data=${data} src=${src} plan=${plan} prog=${prog} />` : null}
    ${tab === "videos" ? html`<${CoachVideos} data=${data} src=${src} />` : null}
    ${tab === "pdf" ? html`<${CoachPdfs} data=${data} src=${src} plan=${plan} prog=${prog} exo=${exo} edit=${edit} db=${db} />` : null}
    ${tab === "sante" ? html`<${CoachSante} data=${data} />` : null}
    ${tab === "plan" ? html`<${PlanEditor} data=${data} src=${src} lib=${lib} settings=${settings} cid=${row.cid} exo=${exo} demo=${row.demo} />` : null}
    ${tab === "notes" ? html`<${CoachNotes} db=${db} cid=${row.cid} note=${note} demo=${row.demo} name=${p.name} onDeleted=${onBack} relay=${p.santeSync ? relayOf(settings) : ""} />` : null}
  </div>`;
}
function ClientOverview({ data, plan, prog, stats, info, lib }) {
  if (!plan || !prog) return html`<${Card} title="Pas encore de programme actif"><p className="small">Valide la demande dans l'onglet Plan pour activer le programme.</p>
    ${data.profile && data.profile.request ? html`<dl className="dl"><dt>Demande</dt><dd>${progOf(data.profile.request.programId, {}) ? progOf(data.profile.request.programId, {}).n : "—"}</dd><dt>Formule</dt><dd>${offerName(data.profile.request.offer)} · ${durOf({ offer: data.profile.request.offer, weeks: data.profile.request.weeks, period: data.profile.request.period, mode: data.profile.request.lmode })}</dd><dt>Départ souhaité</dt><dd>${fmtDY(data.profile.request.start)}</dd>
      <dt>Questionnaire santé</dt><dd>${data.profile.screeningFlag ? "Au moins un « oui » : avis médical à demander" : "Rien à signaler"}</dd></dl>` : null}
    ${data.profile && data.profile.screeningFlag ? html`<ul className="small rec-list">${screeningLines(data.profile).map((l, i) => html`<li key=${i}>${l}</li>`)}</ul>` : null}
    ${data.profile ? html`<${ProfileFacts} p=${data.profile} />` : null}</${Card}>`;
  const ps = stats.ps;
  const upto = ps.phase === "fini" ? plan.weeks : Math.max(1, ps.week);
  const adh = Array.from({ length: upto }, (_, i) => ({ x: "S" + (i + 1), y: stats.doneByWeek[i + 1] || 0, note: "prévu " + (stats.plannedByWeek[i + 1] || 0), muted: i + 1 === ps.week && ps.phase === "en_cours" }));
  const load = Array.from({ length: upto }, (_, i) => ({ x: "S" + (i + 1), y: stats.loadByWeek[i + 1] || 0, muted: i + 1 === ps.week && ps.phase === "en_cours" }));
  const lastC = stats.checkins[stats.checkins.length - 1];
  return html`<div className="stack">
    <div className="stats4">
      <${Stat} n=${stats.adherence === null ? "—" : Math.round(stats.adherence * 100) + " %"} label="Régularité" sub="semaines terminées" tone=${stats.adherence !== null && stats.adherence < 0.6 ? "bad" : ""} />
      <${Stat} n=${stats.logs.filter((l) => l.kind !== "presentiel").length} label="Séances réalisées" sub=${ps.phase === "en_cours" ? stats.doneThisWeek + "/" + stats.plannedThisWeek + " cette semaine" : null} />
      <${Stat} n=${ps.phase === "en_cours" ? fmtN(stats.loadByWeek[ps.week] || 0, 0) : "—"} label="Charge cette semaine" sub="effort × minutes" />
      <${Stat} n=${lastC ? "S" + lastC.w : "—"} label="Dernier bilan" sub=${lastC ? fmtD(lastC.at) : null} />
    </div>
    <${CoachObjectifs} data=${data} plan=${plan} stats=${stats} lib=${lib} />
    <div className="grid2"><${Card} title="Carte athlète" sub="Ce que voit le client"><${CardEvo} data=${data} plan=${plan} prog=${prog} lib=${lib} /></${Card}>
      <${Badges} data=${data} plan=${plan} prog=${prog} lib=${lib} /></div>
    <div className="grid2">
      <${Card} title="Séances par semaine"><${BarChart} data=${adh} unit="séances" /></${Card}>
      <${Card} title="Charge d'entraînement" sub="Une hausse brutale d'une semaine à l'autre augmente le risque de blessure"><${BarChart} data=${load} unit="UA" /></${Card}>
      ${stats.weights.length ? html`<${Card} title="Poids"><${LineChart} points=${stats.weights} unit="kg" /></${Card}>` : null}
      ${stats.waists.length ? html`<${Card} title="Tour de taille"><${LineChart} points=${stats.waists} unit="cm" /></${Card}>` : null}
      ${stats.liftSeries.map((s) => html`<${Card} key=${s.e} title=${(EXB[s.e] ? EXB[s.e].n : s.e) + " — max. estimé"}><${LineChart} points=${s.points} unit="kg" /></${Card}>`)}
    </div>
    <${Card} title="Profil sportif" sub="Déclaré par le client (inscription ou « Mon profil sportif »)"><${ProfileFacts} p=${data.profile || {}} /></${Card}>
    <${Card} title="Tests"><${TestsTable} prog=${prog} plan=${plan} data=${data} /></${Card}>
    ${lastC ? html`<${Card} title=${"Dernier bilan — semaine " + lastC.w}><${CheckinView} c=${lastC} /></${Card}>` : null}
  </div>`;
}
function CheckinView({ c }) {
  const sc = (k, n, inv) => c[k] !== undefined && c[k] !== null ? html`<div className="kv"><span>${n}</span><b className=${inv ? (c[k] >= 4 ? "bad-t" : "") : (c[k] <= 2 ? "warn-t" : "")}>${c[k]}/5</b></div>` : null;
  return html`<div className="ckv">
    <div className="kvs">${num(c.poids) !== null ? html`<div className="kv"><span>Poids</span><b>${fmtN(num(c.poids))} kg</b></div>` : null}
      ${num(c.taille) !== null ? html`<div className="kv"><span>Taille</span><b>${fmtN(num(c.taille))} cm</b></div>` : null}
      ${sc("sommeil", "Sommeil")}${sc("energie", "Énergie")}${sc("stress", "Stress", true)}${sc("courbatures", "Courbatures", true)}${sc("nutrition", "Nutrition")}
      ${c.douleur !== undefined && c.douleur !== null ? html`<div className="kv"><span>Douleur</span><b className=${c.douleur >= 4 ? "bad-t" : c.douleur >= 2 ? "warn-t" : ""}>${c.douleur}/10${c.zone ? " · " + c.zone : ""}</b></div>` : null}
      ${num(c.pas) !== null ? html`<div className="kv"><span>Pas / jour</span><b>${fmtN(num(c.pas), 0)}</b></div>` : null}</div>
    ${c.victoire ? html`<p><b>Réussite :</b> ${c.victoire}</p>` : null}${c.difficulte ? html`<p><b>Difficulté :</b> ${c.difficulte}</p>` : null}${c.question ? html`<p className="q"><b>Question :</b> ${c.question}</p>` : null}
  </div>`;
}
function CoachBilans({ data, src, plan, prog, lib, settings }) {
  const list = Object.values(data.checkins || {}).filter(Boolean).sort((a, b) => b.w - a.w);
  if (!list.length) return html`<${Empty} title="Aucun bilan reçu" text="Les bilans hebdomadaires du client apparaîtront ici." />`;
  return html`<div className="stack">${list.map((c) => html`<${BilanReply} key=${c.w} c=${c} reply=${data.replies["w" + c.w]} src=${src} data=${data} plan=${plan} prog=${prog} lib=${lib} settings=${settings} />`)}</div>`;
}
function BilanReply({ c, reply, src, data, plan, prog, lib, settings }) {
  const toast = useToast();
  const ai = useAI();
  const [t, setT] = useState(reply ? reply.text : "");
  /* un bilan auquel tu as déjà répondu s'ouvre replié : seuls ceux qui attendent prennent de la place */
  const [plie, setPlie] = useState(!!reply);
  const [busy, setBusy] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const iaRev = data ? chatMsgs(data).filter((m) => m.kind === "bilan" && m.w === c.w).slice(-1)[0] : null;
  const draft = async () => {
    setDrafting(true);
    try { const x = await draftReply({ ai, data, plan, prog, lib, c, settings }); setT(x); }
    catch (e) { const m = aiErr(e); if (m) toast(m, "warn"); } finally { setDrafting(false); }
  };
  useEffect(() => { setT(reply ? reply.text : ""); }, [reply && reply.text]);
  const send = async () => { setBusy(true); try { await src.setReply(c.w, t.trim()); toast("Réponse envoyée.", "ok"); } catch (e) { toast("Envoi impossible" + errWhy(e, true), "bad"); } finally { setBusy(false); } };
  return html`<${Card} title=${"Semaine " + c.w} sub=${"Reçu le " + fmtD(c.at)} action=${reply ? html`<${Pill} tone="ok">Répondu</${Pill}>` : html`<${Pill} tone="gold">À lire</${Pill}>`}>
    ${plie ? html`<p className="small"><b>Ta réponse :</b> ${t}</p><div><button type="button" className="linkbtn" onClick=${() => setPlie(false)}>Voir le bilan ou modifier ma réponse</button></div>` : html`<${React.Fragment}>
    <${CheckinView} c=${c} />
    ${data && data.profile && data.profile.lang && data.profile.lang !== "fr" ? html`<${TrLink} text=${[c.victoire && "Réussite : " + c.victoire, c.difficulte && "Difficulté : " + c.difficulte, c.question && "Question : " + c.question].filter(Boolean).join("\n")} />` : null}
    ${iaRev ? html`<details><summary>Analyse déjà envoyée au client par le coach IA</summary><p className="small">${iaRev.t}</p>${iaRev.ev && iaRev.ev.length ? html`<div className="evs">${iaRev.ev.map((x, k) => html`<span key=${k} className="ev">✓ ${x}</span>`)}</div>` : null}</details>` : null}
    <${Field} label="Ta réponse" id=${"rep-" + c.w}><textarea id=${"rep-" + c.w} rows="3" value=${t} onChange=${(e) => setT(e.target.value)} placeholder="Félicite, ajuste, réponds à la question…"></textarea></${Field}>
    ${data && data.profile ? html`<${TrSend} text=${t} setText=${setT} to=${data.profile.lang} id=${"rep-trad-" + c.w} />` : null}
    <div className="btnrow">${["Très bonne semaine, on continue comme ça.", "Allège les charges de 10 % cette semaine et surveille la douleur.", "Bravo pour ta régularité !"].map((q) => html`<button key=${q} type="button" className="chipbtn" onClick=${() => setT(t ? t + " " + q : q)}>${q}</button>`)}</div>
    <div className="actions"><${Btn} onClick=${send} disabled=${busy || !t.trim()}>${reply ? "Mettre à jour la réponse" : "Envoyer la réponse"}</${Btn}>
      ${ai.sample && data ? html`<${Btn} kind="ghost" onClick=${draft} disabled=${drafting}>${drafting ? "Rédaction…" : "✦ Rédiger avec l'IA"}</${Btn}>` : null}</div></${React.Fragment}>`}
  </${Card}>`;
}
function CoachLogs({ data, src, plan, prog, exo }) {
  const toast = useToast();
  const logs = Object.values(data.logs || {}).filter(Boolean).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ date: todayISO(), title: "Séance en présentiel", rpe: 6, duree: 60, comment: "" });
  const add = async () => {
    const w = plan ? clamp(Math.floor(diffDays(plan.start, f.date) / 7) + 1, 1, plan.weeks) : 0;
    const key = "p_" + rid();
    try { await src.saveLog(key, { key, kind: "presentiel", w, date: f.date, title: f.title, rpe: f.rpe, duree: num(f.duree) || 0, load: f.rpe * (num(f.duree) || 0), comment: f.comment, items: [], douleur: 0 });
      toast("Séance ajoutée.", "ok"); setOpen(false); } catch (e) { toast("Ajout impossible" + errWhy(e, true), "bad"); }
  };
  return html`<div className="stack">
    <div className="right"><${Btn} kind="ghost" small onClick=${() => setOpen(!open)}>${open ? "Fermer" : "Ajouter une séance en présentiel"}</${Btn}></div>
    ${open ? html`<${Card} title="Séance en présentiel"><div className="form">
      <div className="row2"><${Field} label="Date" id="pl-date"><input id="pl-date" type="date" value=${f.date} onChange=${(e) => setF({ ...f, date: e.target.value })} /></${Field}>
        <${Field} label="Durée (min)" id="pl-dur"><input id="pl-dur" inputMode="numeric" value=${f.duree} onChange=${(e) => setF({ ...f, duree: e.target.value })} /></${Field}></div>
      <${Field} label="Intitulé" id="pl-t"><input id="pl-t" value=${f.title} onChange=${(e) => setF({ ...f, title: e.target.value })} /></${Field}>
      <${Field} label="Effort ressenti"><${Scale} id="pl-rpe" min=${0} max=${10} value=${f.rpe} onChange=${(v) => setF({ ...f, rpe: v })} /></${Field}>
      <${Field} label="Notes" id="pl-c"><textarea id="pl-c" rows="2" value=${f.comment} onChange=${(e) => setF({ ...f, comment: e.target.value })}></textarea></${Field}>
      <${Btn} onClick=${add}>Ajouter</${Btn}></div></${Card}>` : null}
    ${(() => { const xs = [...Object.values(data.libres || {}), ...Object.values(data.activites || {}).map((a) => ({ ...a, n: a.n || "Activité importée", act: true }))].filter(Boolean).sort((a, b) => String(b.d).localeCompare(String(a.d)));
      return xs.length ? html`<${Card} title="Séances en plus et activités" sub="Flash, récup, montre ou fichier importé : comptées dans la charge de la semaine">${xs.slice(0, 12).map((x) => html`<div key=${x.id} className="hist"><div className="hist-h"><b>${x.n}</b><span className="muted small">${fmtD(x.d)}</span></div>
        <span className="muted small">${x.act ? (x.type || "activité") + (x.dist ? " · " + fmtN(x.dist, 1) + " km" : "") + (x.fcMoy ? " · FC moy. " + x.fcMoy : "") + " · " : (x.kind === "flash" ? "flash · " : x.kind === "terrain" ? "terrain · " : "récup · ")}${x.duree || 0} min${x.rpe !== undefined && x.rpe !== null ? " · effort " + x.rpe + "/10" : ""}${x.load ? " · " + fmtN(x.load, 0) + " UA" : ""}</span></div>`)}</${Card}>` : null; })()}
    ${logs.length ? logs.map((l) => html`<${Card} key=${l.key} title=${l.title || "Séance"} sub=${fmtDY(l.date) + " · semaine " + l.w + (l.kind === "presentiel" ? " · en présentiel" : "")}
      action=${html`<div className="chips">${l.rpe !== undefined ? html`<${Pill}>Effort ${l.rpe}/10</${Pill}>` : null}${l.duree ? html`<${Pill}>${l.duree} min</${Pill}>` : null}${l.douleur ? html`<${Pill} tone=${l.douleur >= 4 ? "bad" : "warn"}>Douleur ${l.douleur}/10${l.zone ? " · " + l.zone : ""}</${Pill}>` : null}</div>`}>
      ${(l.items || []).length ? html`<details><summary>${plural(l.items.length, "exercice")}</summary><ul className="loglist">${l.items.map((it, i) => {
        const ex = exOf(it.e, plan && plan.equipment, prog, exo);
        return html`<li key=${i}><b>${ex.n}</b> ${it.sets ? it.sets.map((s) => (s.kg ?? "—") + " kg × " + (s.reps ?? "—")).join(" · ") : it.done ? "fait" : "non fait"}</li>`;
      })}</ul></details>` : null}
      ${l.comment ? html`<p className="small"><b>Commentaire :</b> ${l.comment}</p>` : null}
    </${Card}>`) : html`<${Empty} title="Aucune séance enregistrée" />`}
  </div>`;
}
function CoachTests({ data, src, plan, prog }) {
  const [open, setOpen] = useState(false);
  if (!prog) return html`<${Empty} title="Pas de programme" text="Les tests dépendent du programme choisi." />`;
  return html`<div className="stack">
    <${Card} title="Résultats des tests" action=${html`<${Btn} small kind="ghost" onClick=${() => setOpen(true)}>Saisir des tests</${Btn}>`}><${TestsTable} prog=${prog} plan=${plan || { weeks: 12 }} data=${data} /></${Card}>
    ${prog.tests.map((tid) => {
      const t = TESTS[tid]; if (!t || t.type === "pair") return null;
      const pts = testPoints(plan || { weeks: 12 }).filter((p) => data.tests["t" + p] && testValue(tid, data.tests["t" + p].values[tid]) !== null)
        .map((p) => ({ x: p === 0 ? "Départ" : "S" + p, y: testValue(tid, data.tests["t" + p].values[tid]) }));
      return pts.length >= 2 ? html`<${Card} key=${tid} title=${t.n}><${LineChart} points=${pts} unit=${t.u} digits=${2} /></${Card}>` : null;
    })}
    <${Modal} open=${open} title="Saisir des tests" onClose=${() => setOpen(false)}>${open ? html`<${TestsForm} prog=${prog} plan=${plan || { weeks: 12 }} data=${data} src=${src} point=${0} onDone=${() => setOpen(false)} />` : null}</${Modal}>
  </div>`;
}
/* Suppression d'un client : un seul chemin d'effacement, utilisé par la fiche du client (onglet Notes) et
   par la liste des clients (mode « Gérer »). Le mot à taper évite le clic malheureux, et le compte de
   connexion lui-même n'est pas supprimable depuis ici : seule la personne ou la console Firebase peut le
   faire (dit à l'écran, plutôt que laissé à la surprise). */
function ClientSupprimer({ db, cid, name, demo, relay, onDone }) {
  const toast = useToast();
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const erase = async () => {
    if (demo || !db) { toast("Les exemples ne sont pas enregistrés.", "warn"); return; }
    setBusy(true);
    try {
      /* valeurs de sa montre encore en attente au relais : effacées aussi */
      if (window.IS_SITE && relay) { try { await relayCall(relay, "/sante/effacer", "POST", { uid: cid }); } catch (e) {} }
      await deleteClient(db, cid); toast("Données du client supprimées.", "ok"); onDone && onDone();
    }
    catch (e) { toast("Suppression incomplète : réessaie.", "bad"); } finally { setBusy(false); }
  };
  return html`<div className="stack-s">
    <p className="small">Seront effacés : profil, séances, bilans, tests, repas, santé, plan, commandes, réponses et notes privées${name ? " de " + String(name).replace(/\.$/, "") : ""}. <b>Action définitive.</b></p>
    <p className="muted small">Son compte de connexion (e-mail et mot de passe) n'est pas supprimé d'ici : il ne donne plus accès à rien, et se supprime dans Firebase › Authentication si tu le souhaites.</p>
    <${Field} label="Pour confirmer, tape SUPPRIMER" id=${"del-c-" + cid}><input id=${"del-c-" + cid} value=${confirm} onChange=${(e) => setConfirm(e.target.value)} autoComplete="off" /></${Field}>
    <div className="actions"><${Btn} kind="danger" onClick=${erase} disabled=${busy || confirm.trim().toUpperCase() !== "SUPPRIMER"}>${busy ? "Suppression…" : "Supprimer définitivement" + (name ? " " + name : "")}</${Btn}></div>
  </div>`;
}
function CoachNotes({ db, cid, note, demo, name, onDeleted, relay }) {
  const toast = useToast();
  const [t, setT] = useState(note ? note.text : "");
  useEffect(() => { setT(note ? note.text : ""); }, [note && note.text]);
  const save = async () => { if (demo || !db) { toast("Les exemples ne sont pas enregistrés.", "warn"); return; } try { await dbSet(db, "coachnotes/" + cid, { text: t, at: nowISO() }); toast("Notes enregistrées.", "ok"); } catch (e) { toast("Enregistrement impossible" + errWhy(e, true), "bad"); } };
  return html`<${Card} title="Notes privées" sub="Visibles uniquement par toi">
    <textarea id="notes" rows="10" value=${t} onChange=${(e) => setT(e.target.value)} placeholder="Antécédents, objectifs, réglages de charges, paiements…"></textarea>
    <div className="actions"><${Btn} onClick=${save}>Enregistrer</${Btn}>${note ? html`<span className="muted small">Modifié le ${fmtD(note.at)}</span>` : null}</div></${Card}>
    <${Card} title="Supprimer ce client" sub="Droit à l'effacement (RGPD, article 17). Tu peux aussi le faire depuis la liste des clients, bouton « Gérer ».">
      <${ClientSupprimer} db=${db} cid=${cid} name=${name} demo=${demo} relay=${relay} onDone=${onDeleted} /></${Card}>`;
}

/* ---------- Plan d'un client ---------- */
function programOptions(lib) {
  const custom = Object.entries(lib || {}).filter(([, d]) => d.kind === "program").map(([id, d]) => ({ v: id, n: d.n + " (perso)" }));
  return [...PROGS.map((p) => ({ v: p.id, n: p.n })), ...custom];
}
function PlanEditor({ data, src, lib, settings, cid, exo, demo }) {
  const toast = useToast();
  const p = data.profile || {};
  const req = p.request || {};
  const init = () => {
    if (data.plan) return clone(data.plan);
    const x = { programId: req.programId || "vitesse", offer: req.offer || "suivi2", weeks: req.weeks || 12, start: req.start || nextMonday(), equipment: req.equipment || "salle", status: "pending", message: "", extra: [] };
    if (x.offer === "lite" || !isLongW(x.weeks)) return x;
    /* demande de 6 ou 12 mois : accès daté à partir du début demandé */
    const startMs = msOfISO(x.start), untilMs = addPeriodMs(startMs, "mois", monthsOfW(x.weeks));
    return { ...x, grantWeeks: Number(x.weeks), weeks: 12, startMs, untilMs, until: isoOf(new Date(untilMs - 1)) };
  };
  const [f, setF] = useState(init);
  useEffect(() => { setF(init()); }, [data.ready, data.plan && JSON.stringify(data.plan), JSON.stringify(req)]);
  const [addX, setAddX] = useState({ sid: "", w: 1 });
  const set = (k, v) => setF((o) => ({ ...o, [k]: v }));
  const prog = progOf(f.programId, lib);
  const sessions = Object.entries(lib || {}).filter(([, d]) => d.kind === "session");
  const maxWeeks = prog ? prog.blocks.length * 4 : 12;
  const isLite = f.offer === "lite";
  /* formules de 6 et 12 mois : accès daté (début → fin), le programme s'enchaîne */
  const isDated = !isLite && !!f.untilMs;
  const untilISO = isLite || isDated ? (f.untilMs ? isoOf(new Date(f.untilMs - 1)) : isoOf(new Date(addPeriodMs(msOfISO(f.start || todayISO()), "mois") - 1))) : null;
  const setDur = (w) => setF((o) => {
    if (!isLongW(w)) { const x = { ...o, weeks: w, grantWeeks: w }; delete x.startMs; delete x.untilMs; delete x.until; return x; }
    const startMs = msOfISO(o.start || todayISO()), u = addPeriodMs(startMs, "mois", monthsOfW(w));
    return { ...o, weeks: maxWeeks, grantWeeks: w, startMs, untilMs: u, until: isoOf(new Date(u - 1)) };
  });
  const setUntil = (iso) => setF((o) => ({ ...o, untilMs: msOfISO(iso) + 86400000, until: iso }));
  const extendLite = (per) => setF((o) => { const base = o.untilMs && o.untilMs > Date.now() ? o.untilMs : msOfISO(todayISO()); const u = addPeriodMs(base, per); return { ...o, untilMs: u, until: isoOf(new Date(u - 1)) }; });
  const save = async (status) => {
    let out = { ...f, weeks: Math.min(Number(f.weeks), maxWeeks), status: status || f.status, updatedAt: nowISO(), reviewedAt: nowISO(), niveau: f.niveau || "sportif", cycle: cycOf(f) };
    if (isLite) {
      const startMs = f.startMs || msOfISO(f.start || todayISO());
      const untilMs = f.untilMs || addPeriodMs(startMs, "mois");
      out = { ...out, weeks: maxWeeks, grantWeeks: 0, startMs, untilMs, until: isoOf(new Date(untilMs - 1)), lite: { mode: "manuel", period: "mois", sub: null, ...(f.lite || {}) } };
    } else if (isDated) {
      delete out.lite;
      out = { ...out, weeks: Math.min(12, maxWeeks), startMs: f.startMs || msOfISO(f.start || todayISO()), until: isoOf(new Date(f.untilMs - 1)) };
    } else { delete out.lite; delete out.startMs; delete out.untilMs; delete out.until; }
    if (status === "active" && !f.validatedAt) out.validatedAt = nowISO();
    try { await src.setPlan(out); toast(status === "active" ? "Programme activé." : "Plan enregistré.", "ok"); } catch (e) { toast("Enregistrement impossible" + errWhy(e, true), "bad"); }
  };
  const coach = settings && settings.coach || null;
  const code = accessCode({ cid, profile: p, plan: { ...f, status: f.status === "pending" ? "active" : f.status }, lib, exo, coach, replies: data.replies, ai: settings && settings.ai, aiData: data.ai });
  const isLocal = p.local || p.manual;
  return html`<div className="stack">
    ${p.screeningFlag ? html`<div className="alert warn"><div><b>Questionnaire santé : au moins un « oui »</b>${screeningLines(p).map((l, i) => html`<p key=${i}>${l}</p>`)}</div></div>` : null}
    ${!data.plan || data.plan.status === "pending" || !data.plan.status || (data.plan.source && !data.plan.reviewedAt) ? html`<${Card} title="Profil sportif" sub="Déclaré par le client : âge, taille, poids et records"><${ProfileFacts} p=${p} /></${Card}>` : null}
    <${Card} title=${data.plan && data.plan.status !== "pending" ? "Plan du client" : "Valider la demande"} sub=${req.programId ? "Demande : " + (progOf(req.programId, lib) || {}).n + " · " + offerName(req.offer) + " · " + durName(req.weeks) : null}>
      <div className="form">
        <${Field} label="Programme" id="pe-prog"><select id="pe-prog" value=${f.programId} onChange=${(e) => set("programId", e.target.value)}>${programOptions(lib).map((o) => html`<option key=${o.v} value=${o.v}>${o.n}</option>`)}</select></${Field}>
        <div className="row2"><${Field} label="Formule"><${Seg} options=${offerOptions(f.offer, true)} value=${f.offer} onChange=${(v) => set("offer", v)} /></${Field}>
          ${isLite ? html`<${Field} label="Accès Lite jusqu'au (inclus)" id="pe-until"><input id="pe-until" type="date" value=${untilISO} onChange=${(e) => e.target.value && setUntil(e.target.value)} /></${Field}>`
            : html`<${Field} label="Durée"><${Seg} options=${DURS.filter((d) => d.w <= maxWeeks || isLongW(d.w)).map((d) => ({ v: d.w, n: d.n }))} value=${isDated ? (isLongW(f.grantWeeks) ? Number(f.grantWeeks) : null) : Number(f.weeks)} onChange=${setDur} /></${Field}>`}</div>
        ${isDated ? html`<div className="row2"><${Field} label="Accès jusqu'au (inclus)" id="pe-until"><input id="pe-until" type="date" value=${untilISO} onChange=${(e) => e.target.value && setUntil(e.target.value)} /></${Field}>
          <div className="btnrow"><${Btn} small kind="ghost" onClick=${() => extendLite("mois")}>Prolonger d'un mois</${Btn}><${Btn} small kind="ghost" onClick=${() => extendLite("an")}>Prolonger d'un an</${Btn}></div></div>
          <p className="muted small">Programme de ${Math.min(12, maxWeeks)} semaines ; ${f.offer === "surmesure" ? "tu écris le suivant à chaque cycle (bouton « Nouveau cycle »)" : "le client choisit lui-même le suivant tant que son accès court, et tu peux le changer ici"}. Blessure ou contre-indication médicale certifiée : mets le plan en pause et repousse la date de fin d'autant, ou rembourse au prorata (article 7 ter des conditions de vente).</p>` : null}
        ${f.offer === "surmesure" ? html`<label className="chk"><input type="checkbox" id="pe-custom" checked=${f.customCycle === cycOf(f)} onChange=${(e) => setF((o) => ({ ...o, customCycle: e.target.checked ? cycOf(o) : null, customAt: e.target.checked ? nowISO() : null }))} /><span>Sur mesure : programme du cycle ${cycOf(f)} écrit pour ce client (crée-le dans Programmes › Mes programmes, puis choisis-le ci-dessus).</span></label>` : null}
        ${isLite ? html`<div className="btnrow"><${Btn} small kind="ghost" onClick=${() => extendLite("mois")}>Prolonger d'un mois</${Btn}><${Btn} small kind="ghost" onClick=${() => extendLite("an")}>Prolonger d'un an</${Btn}></div>
          <label className="chk"><input type="checkbox" id="pe-nutri" checked=${nutriOk({ ...f, offer: "lite", validatedAt: f.validatedAt || nowISO() })} onChange=${(e) => setF((o) => ({ ...o, lite: { mode: "manuel", period: "mois", sub: null, ...(o.lite || {}), nutri: e.target.checked } }))} /><span>Option nutrition (Lite + Nutrition)${f.validatedAt && String(f.validatedAt) < LITE_NUTRI_FROM ? " · incluse : client Lite d'avant le 28 octobre 2026" : ""}</span></label>
          <p className="muted small">${f.lite && f.lite.mode === "abo" ? "Abonnement Stripe : la date de fin avance toute seule à chaque prélèvement." : "Paiement encaissé à ta façon : prolonge l'accès à chaque paiement, puis enregistre."} Programme de ${maxWeeks} semaines ; le client choisit lui-même le suivant tant que son accès court.</p>
          ${data.plan && liteNoticeDue(data.plan) ? html`<${LiteNotice} plan=${data.plan} data=${data} settings=${settings} src=${src} demo=${demo} />` : null}` : null}
        <div className="row2"><${Field} label="Début (de préférence un lundi)" id="pe-start"><input id="pe-start" type="date" value=${f.start} onChange=${(e) => { const v = e.target.value; if (isDated && f.status === "pending" && isLongW(f.grantWeeks) && v) { const startMs = msOfISO(v), u = addPeriodMs(startMs, "mois", monthsOfW(f.grantWeeks)); setF((o) => ({ ...o, start: v, startMs, untilMs: u, until: isoOf(new Date(u - 1)) })); } else set("start", v); }} /></${Field}>
          <${Field} label="Lieu"><${Seg} options=${[{ v: "salle", n: "Salle" }, { v: "maison", n: "Maison" }]} value=${f.equipment} onChange=${(v) => set("equipment", v)} /></${Field}></div>
        ${prog && !prog.maison && f.equipment === "maison" ? html`<p className="small warn-t">Ce programme n'a pas de version maison : les exercices resteront ceux de la salle.</p>` : null}
        <div className="row2"><${Field} label="Profil" id="pe-niv"><select id="pe-niv" value=${f.niveau || "sportif"} onChange=${(e) => set("niveau", e.target.value)}>${NIV.map((n) => html`<option key=${n.id} value=${n.id}>${n.n}</option>`)}</select></${Field}>
          <${Field} label="Compétition (affûtage)" id="pe-comp"><input id="pe-comp" type="date" value=${f.compDate || ""} onChange=${(e) => set("compDate", e.target.value || null)} /></${Field}></div>
        ${p.screeningFlag || f.medicalHold ? html`<label className="chk"><input type="checkbox" id="pe-med" checked=${f.medicalHold === false} onChange=${(e) => set("medicalHold", !e.target.checked)} /><span>Avis médical reçu : le client peut suivre son profil ${nivName(f.niveau || "sportif")} (sinon séances en mode Reprise).</span></label>` : null}
        ${req.answers ? html`<p className="muted small">Réponses du client : ${[["compet", "pratique"], ["xp", "musculation"], ["freq", "séances"]].map(([k, n]) => { const o = (NIVQ[k] && NIVQ[k].o || []).find((x) => x[0] === req.answers[k]); return n + " « " + (o ? o[1] : "—") + " »"; }).join(" · ")}. Profil conseillé : ${nivName(recommendNiveau(req.answers, ageOf(p), p.screeningFlag).id)}.</p>` : null}
        <${Field} label="Message affiché au client" id="pe-msg"><textarea id="pe-msg" rows="3" value=${f.message || ""} onChange=${(e) => set("message", e.target.value)} placeholder="Consigne de la semaine, encouragement…"></textarea></${Field}>
        <${TrSend} text=${f.message || ""} setText=${(v) => set("message", v)} to=${p.lang} id="pe-msg-trad" />
        <${Field} label="Statut"><${Seg} options=${[{ v: "pending", n: "En attente" }, { v: "active", n: "Actif" }, { v: "paused", n: "En pause" }, { v: "archived", n: "Archivé" }]} value=${f.status} onChange=${(v) => set("status", v)} /></${Field}>
        <p className="muted small">${isDated ? "Prix : " + eur(offerPrice(settings, f.offer, isLongW(f.grantWeeks) ? f.grantWeeks : 52)) + " · accès jusqu'au " + fmtDY(untilISO) + " · programme en cours jusqu'au " + fmtDY(addDays(f.start, Math.min(12, maxWeeks) * 7 - 1))
          : isLite ? "Prix : " + litePriceTxt(settings, (f.lite && f.lite.period) || "mois", f.lite && f.lite.mode === "abo" ? "abo" : "avance", !!(f.lite && f.lite.nutri)) + " · accès jusqu'au " + fmtDY(untilISO) + " · programme en cours jusqu'au " + fmtDY(addDays(f.start, maxWeeks * 7 - 1)) : "Prix : " + eur2(offerPrice(settings, f.offer, f.weeks)) + " · fin le " + fmtDY(addDays(f.start, Number(f.weeks) * 7 - 1))}</p>
      </div>
      <div className="actions">${f.status === "pending" ? html`<${Btn} onClick=${() => save("active")}>Valider et activer</${Btn}>` : null}<${Btn} kind=${f.status === "pending" ? "ghost" : "primary"} onClick=${() => save()}>Enregistrer</${Btn}></div>
    </${Card}>
    <${Card} title="Séances supplémentaires" sub="Tes séances perso ajoutées à une semaine précise">
      ${(f.extra || []).length ? html`<ul className="xlist">${f.extra.map((x, i) => html`<li key=${i}><span>Semaine ${x.w} · ${(lib[x.sid] && lib[x.sid].t) || "séance supprimée"}</span><button type="button" className="linkbtn" onClick=${() => set("extra", f.extra.filter((_, k) => k !== i))}>Retirer</button></li>`)}</ul>` : html`<p className="muted small">Aucune séance supplémentaire.</p>`}
      ${sessions.length ? html`<div className="row2"><select id="pe-xs" value=${addX.sid} onChange=${(e) => setAddX({ ...addX, sid: e.target.value })}><option value="">Choisir une séance perso</option>${sessions.map(([id, s]) => html`<option key=${id} value=${id}>${s.t}</option>`)}</select>
        <select id="pe-xw" value=${addX.w} onChange=${(e) => setAddX({ ...addX, w: Number(e.target.value) })}>${Array.from({ length: Number(f.weeks) }, (_, i) => html`<option key=${i} value=${i + 1}>Semaine ${i + 1}</option>`)}</select></div>
        <div className="actions"><${Btn} kind="ghost" small disabled=${!addX.sid} onClick=${() => { set("extra", [...(f.extra || []), { sid: addX.sid, w: addX.w }]); setAddX({ sid: "", w: addX.w }); }}>Ajouter puis enregistrer le plan</${Btn}></div>`
        : html`<p className="muted small">Crée d'abord une séance dans Programmes › Mes séances.</p>`}
    </${Card}>
    <${CoachOrders} data=${data} src=${src} cid=${cid} demo=${demo} settings=${settings} />
    ${data.plan ? html`<${Card} title="Nouveau cycle" sub="Pour enchaîner un nouveau programme : il repart à la semaine 1, l'historique du cycle actuel reste consultable."><${Btn} kind="ghost" small onClick=${() => set("cycle", cycOf(f) + 1)}>${cycOf(f) > cycOf(data.plan) ? "Cycle " + cycOf(f) + " prêt : choisis le programme et la date puis enregistre" : "Préparer le cycle " + (cycOf(data.plan) + 1)}</${Btn}></${Card}>` : null}
    ${!window.IS_SITE && (isLocal || demo) ? html`<${Card} title="Code d'accès du client" sub="Pour un client sans compte : envoie-lui ce code avec le lien de l'application. Renvoie-le après chaque modification du plan ou réponse aux bilans.">
      <${CopyBox} id="acc" text=${code} label="Copier le code d'accès" /></${Card}>` : null}
  </div>`;
}

function siteUrl() { try { return location.origin + location.pathname.replace(/index\.html$/, ""); } catch (e) { return ""; } }
function SiteAccessHowto({ onPreview }) {
  return html`<div className="stack-s"><ol className="howto">
    <li><b>Partage l'adresse de ton site</b> (bio Instagram, SMS, WhatsApp, carte de visite).</li>
    <li><b>Le client crée son compte</b> avec son e-mail ou Google, répond aux questions de niveau, choisit son programme, sa formule et sa durée.</li>
    <li><b>Il paie en ligne ou saisit ton code d'essai</b> : son accès s'ouvre pour la période choisie, sur téléphone comme sur ordinateur. Sans lien de paiement, tu confirmes toi-même la commande.</li>
    <li><b>Tu vérifies son plan</b> depuis « À traiter » (profil, avis médical, date de compétition).</li>
    <li>Ses séances, bilans, tests et repas arrivent ici en direct. Ses données ne sont visibles que par lui et par toi.</li>
    ${onPreview ? html`<li>Pour voir l'expérience du client, ouvre l'<button type="button" className="linkbtn" onClick=${onPreview}>aperçu côté client</button>.</li>` : null}
  </ol><${CopyBox} id="site-url" text=${siteUrl()} label="Copier l'adresse du site" /></div>`;
}

/* ---------- commandes d'un client (côté coach) ---------- */
function CoachOrders({ data, src, cid, demo, settings }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [pm, setPm] = useState({});
  const orders = Object.values(data.orders || {}).filter(Boolean).sort((a, b) => String(b.at).localeCompare(String(a.at)));
  if (!orders.length) return null;
  const p = data.profile || {};
  const pmOf = (o) => pm[o.id] || (o.kind === "paiement" ? "Carte bancaire (Stripe)" : "Virement");
  const activate = async (o) => {
    if (demo) { toast("Exemple : rien n'est enregistré.", "warn"); return; }
    /* version Claude : un code de réduction arrive comme un code à vérifier ; il n'ouvre pas d'accès offert */
    if (o.kind === "code" && o.code && src.codeDoc) { const c = await src.codeDoc(normCode(o.code)).catch(() => null); if (c && c.kind === "promo") { toast("Le code " + normCode(o.code) + " est un code de réduction (−" + c.pct + " %) : encaisse la commande au prix réduit, il n'ouvre pas d'accès offert.", "warn"); return; } }
    setBusy(true);
    try {
      const next = planFromOrder(data.plan, o, p, { kind: "coach", id: o.kind });
      await src.setPlan({ ...next, reviewedAt: nowISO() });
      const now = nowISO();
      const done = { ...o, status: "active", activatedAt: now, activatedBy: "coach", ...(o.kind === "code" ? {} : { payMethod: pmOf(o), paidAt: now, paidAmount: Number(o.paidAmount ?? o.price) || 0 }) };
      await src.saveOrder(o.id, done);
      await src.setProfile({ ...p, access: accessSummary(done) });
      if (o.promo && o.promo.code && src.promoUse) await src.promoUse(o.promo.code).catch(() => {});
      toast("Accès activé.", "ok");
    } catch (e) { toast("Activation impossible" + errWhy(e, true), "bad"); } finally { setBusy(false); }
  };
  const patch = async (o, cancel, msg) => {
    if (demo) { toast("Exemple : rien n'est enregistré.", "warn"); return; }
    setBusy(true);
    try { const done = { ...o, cancel: { ...o.cancel, ...cancel } }; await src.saveOrder(o.id, done); await src.setProfile({ ...p, access: accessSummary(done) }); toast(msg, "ok"); }
    catch (e) { toast("Enregistrement impossible" + errWhy(e, true), "bad"); } finally { setBusy(false); }
  };
  const refunded = async (o) => {
    setBusy(true);
    try {
      const done = { ...o, withdrawal: { ...o.withdrawal, refundedAt: nowISO() } };
      await src.saveOrder(o.id, done);
      if (data.plan && data.plan.source && data.plan.source.orderId === o.id) await src.setPlan({ ...data.plan, status: "archived", updatedAt: nowISO() });
      await src.setProfile({ ...p, access: accessSummary(done) });
      toast("Remboursement noté, accès clôturé.", "ok");
    } catch (e) { toast("Enregistrement impossible" + errWhy(e, true), "bad"); } finally { setBusy(false); }
  };
  return html`<${Card} title="Commandes" sub="Paiements, codes et rétractations du client">
    ${orders.map((o) => html`<div key=${o.id} className="order">
      <div className="meal-h"><b>${o.kind === "renouvellement" ? "Renouvellement · " + durOf(o) + " · jusqu'au " + fmtD(isoOf(new Date(o.untilMs - 1))) : (PB[o.programId] ? PB[o.programId].n : "Programme") + " · " + (o.offer === "lite" ? durOf(o) : offerName(o.offer) + " · " + durName(o.weeks)) + (o.ext ? " (prolongation)" : "")}</b><${Pill} tone=${(ORDER_ST[o.status] || ORDER_ST.en_attente)[0]}>${(ORDER_ST[o.status] || ORDER_ST.en_attente)[1]}</${Pill}></div>
      <p className="muted small">${fmtDY(String(o.at).slice(0, 10))} · ${o.kind === "code" ? "code " + (o.code || "") : o.kind === "paiement" ? "Stripe · " + eur2(Number(o.paidAmount ?? o.price) || 0) + (o.paymentId ? " · " + o.paymentId.slice(0, 14) + "…" : "") : "hors ligne · " + eur2(Number(o.price) || 0)} · profil ${nivName(o.niveau)} · CGV ${o.cgv ? o.cgv.v : "—"}${o.early ? " · début anticipé demandé" : ""}${o.parent ? " · commande parent : " + (o.parent.name || "oui") : ""}</p>
      ${o.cancel ? html`<p className="small warn-t">Résiliation le ${new Date(o.cancel.at).toLocaleString("fr-FR")} par ${o.cancel.name} · effet ${o.cancel.immediate ? "immédiat" : "le " + fmtD(isoOf(new Date(o.cancel.effectMs - 1)))} · Stripe : ${o.cancel.stripe === "ok" ? "abonnement arrêté automatiquement" : o.cancel.doneAt ? "arrêté le " + fmtD(o.cancel.doneAt) : "à arrêter dans Stripe (Abonnements › Annuler" + (o.cancel.immediate ? " immédiatement" : " à la fin de la période") + ")"}${o.cancel.refund > 0 ? " · à rembourser : " + eur2(o.cancel.refund) + (o.cancel.refundedAt ? " (remboursé le " + fmtD(o.cancel.refundedAt) + ")" : "") : ""}</p>` : null}
      ${o.withdrawal ? html`<p className="small warn-t">Rétractation le ${new Date(o.withdrawal.at).toLocaleString("fr-FR")} par ${o.withdrawal.name} · à rembourser : ${eur2(o.withdrawal.refund || 0)} (prorata)${o.withdrawal.refundedAt ? " · remboursé le " + fmtD(o.withdrawal.refundedAt) : ""}</p>` : null}
      <div className="btnrow">
        ${o.status === "en_attente" && !o.withdrawal && o.kind !== "code" ? html`<select aria-label="Moyen de paiement reçu" value=${pmOf(o)} onChange=${(e) => setPm({ ...pm, [o.id]: e.target.value })}>${["Carte bancaire (Stripe)", "Virement", "Espèces", "Chèque", "Carte bancaire (terminal)", "Autre"].map((x) => html`<option key=${x} value=${x}>${x}</option>`)}</select>` : null}
        ${o.status === "en_attente" && !o.withdrawal ? html`<${Btn} small onClick=${() => activate(o)} disabled=${busy}>${o.kind === "code" ? "Activer le code" : "Paiement reçu · activer"}</${Btn}>` : null}
        ${o.facture ? html`<button type="button" className="linkbtn" onClick=${() => saveFacture(o.facture)}>Facture ${o.facture.num}</button>` : null}${o.avoir ? html`<button type="button" className="linkbtn" onClick=${() => saveFacture(o.avoir)}>Avoir ${o.avoir.num}</button>` : null}
        ${o.withdrawal && !o.withdrawal.refundedAt ? html`<${Btn} small kind="danger" onClick=${() => refunded(o)} disabled=${busy}>Remboursement effectué · clôturer l'accès</${Btn}>` : null}
        ${o.cancel && o.cancel.stripe !== "ok" && !o.cancel.doneAt ? html`<${Btn} small kind="danger" onClick=${() => patch(o, { doneAt: todayISO() }, "Arrêt de l'abonnement noté.")} disabled=${busy}>Abonnement arrêté dans Stripe</${Btn}>` : null}
        ${o.cancel && o.cancel.refund > 0 && !o.cancel.refundedAt ? html`<${Btn} small kind="ghost" onClick=${() => patch(o, { refundedAt: todayISO() }, "Remboursement noté.")} disabled=${busy}>Remboursement effectué</${Btn}>` : null}
      </div></div>`)}
    <p className="muted small">Stripe : rembourse depuis le tableau de bord Stripe (Paiements › Rembourser), au montant indiqué. Les codes sont vérifiés et activés automatiquement à l'ouverture de ton espace.</p>
  </${Card}>`;
}
/* activation automatique des codes envoyés par les clients (version Claude, ou si l'activation par le client a échoué) */
function useAutoActivate(db, rows, codes) {
  const doneRef = useRef({});
  useEffect(() => {
    if (!db || !codes.ready) return;
    rows.forEach(async (r) => {
      if (r.demo) return;
      const o = r.profile && r.profile.access && r.profile.access.lastOrder;
      if (!o || o.kind !== "code" || o.status !== "en_attente" || !o.code || doneRef.current[o.id]) return;
      if (r.plan && r.plan.source && r.plan.source.orderId === o.id) return;
      doneRef.current[o.id] = 1;
      const c = codes.items[normCode(o.code)];
      const st = codeState(c, r.cid);
      /* un code de réduction n'ouvre jamais d'accès offert : il s'applique à une commande payante */
      if (!st.ok || c.kind === "promo") return;
      const order = { ...o, offer: c.offer, weeks: Number(c.weeks), programId: c.programId || o.programId };
      try {
        const now = nowISO();
        await dbSet(db, "codes/" + normCode(o.code), { ...c, uses: (Number(c.uses) || 0) + 1, usedBy: { ...(c.usedBy || {}), [r.cid]: now } });
        const next = planFromOrder(r.plan, order, r.profile, { kind: "code", id: normCode(o.code) });
        await dbSet(db, "plans/" + r.cid, next);
        const done = { ...order, status: "active", activatedAt: now, activatedBy: "coach-auto" };
        await dbSet(db, "clients/" + r.cid + "/orders/" + o.id, done);
        const clubF = c.club ? { club: c.club, clubCode: normCode(o.code), clubRole: c.role === "entraineur" ? "entraineur" : "joueur" } : {};
        await qwrite("clients/" + r.cid, () => db.doc("clients/" + r.cid).update({ access: clone(accessSummary(done)), ...clubF }));
        /* version Claude : le coach rattache aussi le joueur dans la fiche du club */
        if (c.club) { const cs = await db.doc("clubs/" + c.club).get().catch(() => null); if (cs && cs.exists) { const cd = cs.data(); await dbSet(db, "clubs/" + c.club, { ...cd, membres: { ...(cd.membres || {}), [r.cid]: clubF.clubRole } }); } }
      } catch (e) { doneRef.current[o.id] = 0; }
    });
  }, [db, rows, codes.ready, codes.items]);
}
/* forfait Lite côté coach : programme suivant choisi par le client (version sans règles client) et renouvellements Stripe pas encore appliqués */
function useLiteSync(db, rows) {
  const doneRef = useRef({});
  useEffect(() => {
    if (!db) return;
    rows.forEach(async (r) => {
      if (r.demo || !r.plan || !r.plan.untilMs) return;
      const nc = r.profile && r.profile.nextCycle;
      if (!nc || nc.cycle !== cycOf(r.plan) + 1 || doneRef.current["nc" + r.cid + nc.cycle]) return;
      doneRef.current["nc" + r.cid + nc.cycle] = 1;
      try {
        await dbSet(db, "plans/" + r.cid, liteNextCycle(r.plan, nc));
        await qwrite("clients/" + r.cid, () => db.doc("clients/" + r.cid).update({ nextCycle: null }));
      } catch (e) { doneRef.current["nc" + r.cid + nc.cycle] = 0; }
    });
  }, [db, rows]);
  useEffect(() => {
    if (!window.IS_SITE || !db) return undefined;
    let u = null;
    try {
      u = db.collection("payments").where("renewal", "==", true).onSnapshot((snap) => {
        snap.docs.forEach(async (d) => {
          const pay = d.data();
          if (!pay || pay.used || !pay.ok || doneRef.current["p" + d.id]) return;
          const r = rows.find((x) => x.cid === pay.uid);
          if (!r || !r.plan || r.plan.offer !== "lite" || !r.plan.lite || r.plan.lite.sub !== pay.sub || !(pay.untilMs > (r.plan.untilMs || 0))) return;
          doneRef.current["p" + d.id] = 1;
          try { await redeemPayment(db, r.cid, d.id, pay, { plan: r.plan, profile: r.profile, orders: {} }); } catch (e) { doneRef.current["p" + d.id] = 0; }
        });
      }, () => {});
    } catch (e) {}
    return () => { try { u && u(); } catch (e) {} };
  }, [db, rows]);
  /* abonnement arrêté dans Stripe (relais) : l'alerte « arrêter l'abonnement » disparaît d'elle-même */
  useEffect(() => {
    if (!window.IS_SITE || !db) return undefined;
    let u = null;
    try {
      u = db.collection("subs").onSnapshot((snap) => {
        const subs = Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]));
        rows.forEach(async (r) => {
          const lo = r.profile && r.profile.access && r.profile.access.lastOrder;
          const sub = r.plan && r.plan.lite && r.plan.lite.sub;
          const sd = sub && subs[sub];
          if (!lo || !lo.cancel || lo.cancel.stripe === "ok" || lo.cancel.doneAt || !sd || !(sd.cancelAt > 0 || sd.status === "canceled") || doneRef.current["s" + lo.id]) return;
          doneRef.current["s" + lo.id] = 1;
          try {
            const done = { ...lo, cancel: { ...lo.cancel, stripe: "ok", stripeAt: nowISO() } };
            await dbSet(db, "clients/" + r.cid + "/orders/" + lo.id, done);
            await qwrite("clients/" + r.cid, () => db.doc("clients/" + r.cid).update({ access: clone(accessSummary(done)) }));
          } catch (e) { doneRef.current["s" + lo.id] = 0; }
        });
      }, () => {});
    } catch (e) {}
    return () => { try { u && u(); } catch (e) {} };
  }, [db, rows]);
}
/* La page d'accueil annonce le code pionniers seulement s'il est utilisable. Elle ne lit que les réglages publics
   (settings/app), jamais la collection « codes » : l'espace coach y recopie l'état du code à chaque ouverture et à chaque
   changement (décision du 14 décembre 2026, QG). */
function useLaunchSync(db, codes, settings) {
  const c = (codes || {})[PIONNIERS.code] || null;
  const want = c ? { on: c.kind === "promo" && codeState(c, null).ok, code: c.code, pct: Number(c.pct) || 0, max: Number(c.max) || 0, untilMs: c.expiresMs || null } : null;
  const have = (settings && settings.pionniers) || null;
  const key = want ? JSON.stringify(want) : "";
  const same = !!(have && want) && JSON.stringify({ on: !!have.on, code: have.code, pct: Number(have.pct) || 0, max: Number(have.max) || 0, untilMs: have.untilMs || null }) === key;
  useEffect(() => {
    if (!db || !settings || !want || same) return;
    dbSet(db, "settings/app", { ...settings, pionniers: want }).catch(() => {});
  }, [db, key, same, !!settings]);
}
/* ---------- codes d'essai et codes offerts ---------- */
/* lancement : l'essai gratuit de 7 jours (code public, proposé sur la page d'accueil) et le code pionniers (réduction sur une première commande) */
const ESSAI_CODE = "ESSAI7", PIONNIERS = { code: "PIONNIERS", pct: 20, max: 20, until: "2027-01-31" };
function CodesView({ db, codes, rows, lib, settings }) {
  const toast = useToast();
  const blank = () => ({ kind: "essai", offer: "suivi2", weeks: 2, programId: "", max: 1, pct: 20, expires: "", note: "", code: genCode("ESSAI") });
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((o) => ({ ...o, [k]: v }));
  const names = Object.fromEntries(rows.map((r) => [r.cid, r.profile && r.profile.name || "Client"]));
  const list = Object.values(codes || {}).filter(Boolean).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const create = async () => {
    if (!db) { toast("Enregistrement indisponible ici.", "warn"); return; }
    const code = normCode(f.code);
    if (code.length < 4) { toast("Code trop court (4 caractères minimum).", "warn"); return; }
    if (codes[code]) { toast("Ce code existe déjà.", "warn"); return; }
    setBusy(true);
    try {
      if (f.kind === "promo") await dbSet(db, "codes/" + code, { code, kind: "promo", pct: Math.max(5, Math.min(50, Math.round(Number(f.pct) || 20))), max: Math.max(1, Math.min(500, Number(f.max) || 1)), uses: 0, usedBy: {}, active: true,
        expiresMs: f.expires ? parseISO(f.expires).setHours(23, 59, 59, 999) : null, note: f.note.trim(), createdAt: nowISO() });
      else await dbSet(db, "codes/" + code, { code, kind: f.kind, offer: f.offer, ...(f.offer === "lite" && f.nutri ? { nutri: true } : {}), weeks: Number(f.weeks), programId: f.programId || null, max: Math.max(1, Math.min(500, Number(f.max) || 1)), uses: 0, usedBy: {}, active: true,
        expiresMs: f.expires ? parseISO(f.expires).setHours(23, 59, 59, 999) : null, note: f.note.trim(), createdAt: nowISO() });
      toast("Code " + code + " créé.", "ok");
      setF({ ...blank(), kind: f.kind, code: genCode(f.kind === "essai" ? "ESSAI" : f.kind === "promo" ? "REDUC" : "OFFERT") });
    } catch (e) { toast("Création impossible" + errWhy(e, true), "bad"); } finally { setBusy(false); }
  };
  /* l'essai de la page d'accueil suit l'état de son code */
  const essaiSet = async (code, on) => { await dbSet(db, "settings/app", { ...(settings || {}), essai: { on: !!on, code } }); };
  const isEssai = (c) => !!(settings && settings.essai && settings.essai.code === c.code);
  const toggle = async (c) => { try { await dbSet(db, "codes/" + c.code, { ...c, active: c.active === false }); if (isEssai(c)) await essaiSet(c.code, c.active === false); } catch (e) { toast("Modification impossible" + errWhy(e, true), "bad"); } };
  const remove = async (c) => { try { await dbDel(db, "codes/" + c.code); if (isEssai(c)) await essaiSet(c.code, false); if (c.code === PIONNIERS.code && settings && settings.pionniers) await dbSet(db, "settings/app", { ...settings, pionniers: { ...settings.pionniers, on: false } }); toast("Code supprimé.", "ok"); } catch (e) { toast("Suppression impossible" + errWhy(e, true), "bad"); } };
  const preset = async (kind) => {
    if (!db) { toast("Enregistrement indisponible ici.", "warn"); return; }
    const code = kind === "essai" ? ESSAI_CODE : PIONNIERS.code;
    if (codes[code] && !(kind === "essai" && !isEssai(codes[code]))) { toast("Le code " + code + " existe déjà.", "warn"); return; }
    setBusy(true);
    try {
      if (!codes[code]) await dbSet(db, "codes/" + code, kind === "essai"
        ? { code, kind: "essai", offer: "ia", weeks: 1, programId: null, max: 100000, uses: 0, usedBy: {}, active: true, expiresMs: null, note: "Essai gratuit de 7 jours (page d'accueil)", createdAt: nowISO() }
        : { code, kind: "promo", pct: PIONNIERS.pct, max: PIONNIERS.max, uses: 0, usedBy: {}, active: true, expiresMs: parseISO(PIONNIERS.until).setHours(23, 59, 59, 999), note: "Code pionniers : les premiers clients", createdAt: nowISO() });
      if (kind === "essai") await essaiSet(code, true);
      toast(kind === "essai" ? "Essai gratuit de 7 jours en ligne : le bouton apparaît sur la page d'accueil." : "Code " + code + " créé : −" + PIONNIERS.pct + " % pour les " + PIONNIERS.max + " premiers clients, jusqu'au " + fmtDY(PIONNIERS.until) + ".", "ok");
    } catch (e) { toast("Création impossible" + errWhy(e, true), "bad"); } finally { setBusy(false); }
  };
  const copy = (txt) => { try { navigator.clipboard.writeText(txt).then(() => toast("Copié.", "ok"), () => toast(txt, "ok")); } catch (e) { toast(txt, "ok"); } };
  return html`<div className="stack">
    <header className="page-h"><div><h1>Codes & essais</h1><p className="muted small">Offre un programme sans paiement : essai d'une semaine, joueurs d'un club, partenariat… Le client saisit le code (ou ouvre ton lien) à la dernière étape.</p></div></header>
    <${Card} title="Lancement" sub="En un clic : l'essai gratuit de la page d'accueil et le code des premiers clients"><div className="stack">
      <div className="row-end"><p className="small">${"Essai gratuit de 7 jours : Autonomie + coach IA, une fois par personne, sans paiement. Un bouton « Essayer 7 jours gratuitement » s'affiche sur la page d'accueil tant que le code " + ESSAI_CODE + " est actif."}</p>
        ${settings && settings.essai && settings.essai.on ? html`<${Pill} tone="ok">En ligne</${Pill}>` : html`<${Btn} small onClick=${() => preset("essai")} disabled=${busy}>Mettre l'essai en ligne</${Btn}>`}</div>
      <div className="row-end"><p className="small">${"Code pionniers " + PIONNIERS.code + " : −" + PIONNIERS.pct + " % sur une première commande payante, pour les " + PIONNIERS.max + " premiers clients, jusqu'au " + fmtDY(PIONNIERS.until) + ". Chaque utilisation se compte quand tu actives la commande. Avec Stripe, crée aussi ce code promotionnel dans Stripe (voir le guide de mise en ligne)."}</p>
        ${codes[PIONNIERS.code] ? html`<${Pill} tone="ok">Créé</${Pill}>` : html`<${Btn} small onClick=${() => preset("promo")} disabled=${busy}>Mettre le code pionniers en ligne</${Btn}>`}</div>
    </div></${Card}>
    <${Card} title="Créer un code"><div className="form">
      <div className="row2"><${Field} label="Type"><${Seg} options=${[{ v: "essai", n: "Essai" }, { v: "offert", n: "Offert" }, { v: "promo", n: "Réduction" }]} value=${f.kind} onChange=${(v) => { set("kind", v); set("code", genCode(v === "essai" ? "ESSAI" : v === "promo" ? "REDUC" : "OFFERT")); }} /></${Field}>
        ${f.kind === "promo" ? html`<${Field} label="Réduction (%)" id="cd-pct" hint="Sur le prix affiché d'une première commande payante, toutes formules"><input id="cd-pct" inputMode="numeric" value=${f.pct} onChange=${(e) => set("pct", e.target.value.replace(/\D/g, ""))} /></${Field}>`
          : html`<${Field} label="Formule"><${Seg} options=${offerOptions(f.offer, f.offer === "lite" || liteOn(settings))} value=${f.offer} onChange=${(v) => set("offer", v)} /></${Field}>`}</div>
      ${f.offer === "lite" ? html`<${Field} label="Contenu du Lite"><${Seg} options=${[{ v: false, n: "Lite" }, { v: true, n: "Lite + Nutrition" }]} value=${!!f.nutri} onChange=${(v) => set("nutri", v)} /></${Field}>` : null}
      ${f.kind !== "promo" ? html`<${Field} label=${f.offer === "lite" ? "Durée d'accès Lite offerte" : "Durée offerte"}><${Seg} options=${[...TRIAL_DURS, ...DURS].map((d) => ({ v: d.w, n: d.n }))} value=${Number(f.weeks)} onChange=${(v) => set("weeks", v)} /></${Field}>` : null}
      <div className="row2">${f.kind !== "promo" ? html`<${Field} label="Programme" id="cd-prog"><select id="cd-prog" value=${f.programId} onChange=${(e) => set("programId", e.target.value)}><option value="">Au choix du client</option>${PROGS.map((x) => html`<option key=${x.id} value=${x.id}>${x.n}</option>`)}</select></${Field}>` : null}
        <${Field} label="Nombre d'utilisations" id="cd-max" hint="1 pour une personne, plus pour un groupe ou un club"><input id="cd-max" inputMode="numeric" value=${f.max} onChange=${(e) => set("max", e.target.value.replace(/\D/g, ""))} /></${Field}></div>
      <div className="row2"><${Field} label="Valable jusqu'au (facultatif)" id="cd-exp"><input id="cd-exp" type="date" min=${todayISO()} value=${f.expires} onChange=${(e) => set("expires", e.target.value)} /></${Field}>
        <${Field} label="Code" id="cd-code" hint="Garde la partie aléatoire : un code trop simple se devine."><input id="cd-code" value=${f.code} onChange=${(e) => set("code", normCode(e.target.value))} /></${Field}></div>
      <${Field} label="Note pour toi (facultatif)" id="cd-note"><input id="cd-note" value=${f.note} onChange=${(e) => set("note", e.target.value)} placeholder="Ex. essai joueurs FRDR" /></${Field}>
      <${Btn} onClick=${create} disabled=${busy}>Créer le code</${Btn}></div></${Card}>
    <${Card} title="Mes codes" sub=${plural(list.length, "code")}>
      ${list.length ? html`<div className="codes">${list.map((c) => {
        const st = codeState(c, null);
        const used = Object.keys(c.usedBy || {});
        return html`<div key=${c.code} className="codeitem">
          <div className="meal-h"><b className="mono">${c.code}</b><${Pill} tone=${st.ok ? "ok" : "muted"}>${st.ok ? "Actif" : c.active === false ? "Désactivé" : c.expiresMs && Date.now() > c.expiresMs ? "Expiré" : "Épuisé"}</${Pill}></div>
          <p className="small">${codeSummary(c)} · ${c.uses || 0}/${c.max || 1} utilisation${(c.max || 1) > 1 ? "s" : ""}${c.expiresMs ? " · jusqu'au " + fmtD(isoOf(new Date(c.expiresMs))) : ""}${c.note ? " · " + c.note : ""}</p>
          ${used.length ? html`<p className="muted small">Utilisé par : ${used.map((u) => names[u] || "client supprimé").join(", ")}</p>` : null}
          <div className="btnrow">${window.IS_SITE ? html`<${Btn} small onClick=${() => copy(codeLink(c.code))}>Copier le lien</${Btn}>` : null}<${Btn} small kind="ghost" onClick=${() => copy(c.code)}>Copier le code</${Btn}>
            <${Btn} small kind="quiet" onClick=${() => toggle(c)}>${c.active === false ? "Réactiver" : "Désactiver"}</${Btn}>${!(c.uses > 0) ? html`<${Btn} small kind="quiet" onClick=${() => remove(c)}>Supprimer</${Btn}>` : null}</div>
        </div>`;
      })}</div>` : html`<p className="muted small">Aucun code pour l'instant.</p>`}
      ${!window.IS_SITE ? html`<p className="muted small">Ici, le client saisit le code à la dernière étape de son inscription ; il s'active dès que tu ouvres ton espace coach.</p>` : null}
    </${Card}>
  </div>`;
}

/* ---------- Ajout manuel & import ---------- */
function AddClient({ db, lib, settings, onDone }) {
  const toast = useToast();
  const [f, setF] = useState({ name: "", email: "", phone: "", sport: "", programId: "vitesse", offer: "suivi2", weeks: 12, start: nextMonday(), equipment: "salle" });
  const set = (k, v) => setF((o) => ({ ...o, [k]: v }));
  const create = async () => {
    if (!db) { toast("Ouvre l'application depuis claude.ai pour créer un client.", "warn"); return; }
    const cid = rid("m_");
    try {
      await dbSet(db, "clients/" + cid, { name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim(), sport: f.sport.trim(), sportId: sportIdOf(f.sport) || null, manual: true, local: true, createdAt: nowISO(), consent: null, sum: summarize({}) });
      const g = Number(f.weeks), startMs = msOfISO(f.start), untilMs = isLongW(g) ? addPeriodMs(startMs, "mois", monthsOfW(g)) : 0;
      await dbSet(db, "plans/" + cid, { programId: f.programId, offer: f.offer, weeks: untilMs ? 12 : g, grantWeeks: g, start: f.start, ...(untilMs ? { startMs, untilMs, until: isoOf(new Date(untilMs - 1)) } : {}), equipment: f.equipment, status: "active", message: "", extra: [], validatedAt: nowISO() });
      toast(window.IS_SITE ? "Fiche client créée." : "Client créé. Copie son code d'accès dans l'onglet Plan.", "ok");
      onDone(cid);
    } catch (e) { toast("Création impossible" + errWhy(e, true), "bad"); }
  };
  return html`<div className="form">
    <${Field} label="Prénom et nom" id="ac-n"><input id="ac-n" value=${f.name} onChange=${(e) => set("name", e.target.value)} /></${Field}>
    <div className="row2"><${Field} label="E-mail" id="ac-e"><input id="ac-e" value=${f.email} onChange=${(e) => set("email", e.target.value)} /></${Field}><${Field} label="Téléphone" id="ac-p"><input id="ac-p" value=${f.phone} onChange=${(e) => set("phone", e.target.value)} /></${Field}></div>
    <${Field} label="Sport" id="ac-s"><input id="ac-s" value=${f.sport} onChange=${(e) => set("sport", e.target.value)} /></${Field}>
    <${Field} label="Programme" id="ac-prog"><select id="ac-prog" value=${f.programId} onChange=${(e) => set("programId", e.target.value)}>${programOptions(lib).map((o) => html`<option key=${o.v} value=${o.v}>${o.n}</option>`)}</select></${Field}>
    <${Field} label="Formule"><${Seg} options=${offerOptions(f.offer, false)} value=${f.offer} onChange=${(v) => set("offer", v)} /></${Field}>
    <div className="row2"><${Field} label="Durée"><${Seg} options=${DURS.map((d) => ({ v: d.w, n: d.n }))} value=${Number(f.weeks)} onChange=${(v) => set("weeks", v)} /></${Field}>
      <${Field} label="Début" id="ac-d"><input id="ac-d" type="date" value=${f.start} onChange=${(e) => set("start", e.target.value)} /></${Field}></div>
    <${Field} label="Lieu"><${Seg} options=${[{ v: "salle", n: "Salle" }, { v: "maison", n: "Maison" }]} value=${f.equipment} onChange=${(v) => set("equipment", v)} /></${Field}>
    <p className="muted small">${window.IS_SITE ? "Fiche pour un client que tu suis sans compte (en présentiel par exemple) : tu y gardes son plan et tes notes. Un client qui crée son compte sur le site apparaît tout seul dans « À traiter »." : "Pour un client qui s'inscrit lui-même avec un compte, inutile de le créer ici : sa demande apparaîtra dans « À traiter »."}</p>
    <${Btn} onClick=${create} disabled=${f.name.trim().length < 2}>Créer le client</${Btn}>
  </div>`;
}
function ImportBox({ db, onDone }) {
  const toast = useToast();
  const [t, setT] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async () => {
    if (!db) { toast("Ouvre l'application depuis claude.ai pour importer.", "warn"); return; }
    setBusy(true);
    try { const r = await importPackage(db, t); toast("Importé : " + r.name + " (" + plural(r.counts.logs, "séance") + ", " + plural(r.counts.checkins, "bilan") + ").", "ok"); onDone(r.cid); }
    catch (e) { toast(e.message || "Import impossible.", "bad"); } finally { setBusy(false); }
  };
  return html`<div className="form"><p className="small">Colle ici le texte envoyé par un client sans compte (il commence par « APP1. »). Ses séances, bilans et tests sont ajoutés à sa fiche ; une nouvelle demande crée sa fiche.</p>
    <textarea id="imp" rows="7" className="code" value=${t} onChange=${(e) => setT(e.target.value)} placeholder="APP1…"></textarea>
    <${Btn} onClick=${go} disabled=${busy || !t.trim()}>Importer</${Btn}></div>`;
}

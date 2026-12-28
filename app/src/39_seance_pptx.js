/* ===== Séances d'un club en PowerPoint, au format d'Antoine : bandeau, tableau horaire, deux équipes, puis le détail =====
   Le fichier est fabriqué dans le navigateur de la personne (archive ZIP de fichiers XML, comme un .xlsx) : gratuit, rien n'est envoyé.
   Couleurs et logo du club : réglés par Antoine dans la fiche du club (clubs/{id}.visuel), ou par l'entraîneur, sur son appareil seulement.
   Les cases des équipes restent vides : aucun nom de joueur ne passe par l'application. */
const PX_NIV = { 1: "accent4", 2: "accent5", 3: "accent6" };
const PX_RESS = [["TECHNIQUE", "FF5CB0"], ["TACTIQUE", "73FDEA"], ["STRATÉGIQUE", "C7A6FF"], ["PHYSIQUE", "FFA64D"]];
const PX_GRIS = "D9D9D9";
const PX_DEFAUT = { logo: "", c1: "#0d0d0c", c2: "#d4ad3f", e1: "", e2: "" };

/* ---------- couleurs ---------- */
function pxRvb(h) { const x = String(h || "").replace("#", ""); return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16) || 0); }
function pxHex(c) { return c.map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0")).join("").toUpperCase(); }
function pxLum(h) { const f = pxRvb(h).map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; }
function pxContraste(a, b) { const [x, y] = [pxLum(a), pxLum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); }
function pxMelange(a, b, k) { const x = pxRvb(a), y = pxRvb(b); return pxHex(x.map((v, i) => v * (1 - k) + y[i] * k)); }
/* texte lisible sur les couleurs du club, quelles qu'elles soient */
function pxPalette(c1, c2) {
  const pause = pxMelange(c1, "FFFFFF", pxLum(c1) < 0.5 ? 0.5 : 0.3);
  const clair = (h) => (pxContraste(h, "FFFFFF") >= pxContraste(h, "000000") ? "bg1" : "tx1");
  return { c1: pxHex(pxRvb(c1)), c2: pxHex(pxRvb(c2)), pause, sur1: pxContraste(c1, c2) >= 4.5 ? "accent2" : clair(c1), eq1: clair(c1), eq2: clair(c2), surp: pxContraste(pause, "FFFFFF") >= 3 ? "bg1" : "tx1" };
}
/* les deux couleurs dominantes d'une image, sans le blanc, le transparent ni les gris (px : octets RVBA) */
function pxCouleurs(px) {
  const n = {};
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 200) continue;
    const r = px[i], g = px[i + 1], b = px[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (!mx || d / mx < 0.25 || mx < 38) continue;
    const h = ((mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 4);
    const t = Math.round(h) % 24, k = t + (mx > 140 ? "c" : "f"), q = n[k] || (n[k] = { t, n: 0, s: [0, 0, 0] });
    q.n += 1; q.s[0] += r; q.s[1] += g; q.s[2] += b;
  }
  const l = Object.values(n).sort((a, b) => b.n - a.n);
  if (!l.length) return null;
  const a = l[0], ec = (x) => Math.min(Math.abs(x.t - a.t), 24 - Math.abs(x.t - a.t)), b = l.slice(1).find((x) => ec(x) >= 2 && x.n >= 0.06 * a.n);
  const hx = (x) => "#" + pxHex(x.s.map((v) => v / x.n)).toLowerCase();
  return [hx(a), b ? hx(b) : "#ffffff"];
}
/* logo choisi dans les fichiers : réduit, gardé en PNG, couleurs lues au passage */
function pxLogo(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth || 400, h = img.naturalHeight || 400;
        const dessin = (max) => { const k = Math.min(1, max / Math.max(w, h)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); return c; };
        let c = dessin(420), logo = c.toDataURL("image/png");
        for (const m of [300, 200, 130]) { if (logo.length <= 180000) break; c = dessin(m); logo = c.toDataURL("image/png"); }
        const p = dessin(160), cs = pxCouleurs(p.getContext("2d").getImageData(0, 0, p.width, p.height).data);
        res({ logo, ...(cs ? { c1: cs[0], c2: cs[1] } : {}) });
      } catch (e) { rej(e); } finally { URL.revokeObjectURL(url); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("image illisible")); };
    img.src = url;
  });
}

/* ---------- lecture d'une séance ---------- */
function pxGenre(a) {
  const t = String(a.n || "").toLowerCase(), tout = (a.l || []).map((l) => (l.d || "") + " " + (l.note || "")).join(" ").toLowerCase();
  const niv = /réel contrôlé/.test(tout) ? 3 : /bouclier|plaquage sur sac|contact : sac/.test(tout) ? 2 : 1;
  if (/^rugby/.test(t)) return { g: "rugby", disp: "COLLECTIF" };
  if (/^(échauffement|echauffement|activation)/.test(t)) return { g: "echauf", niv: 1, disp: "GROUPE" };
  if (/trêve/.test(t)) return { g: "maison", niv: 1, disp: "MAISON" };
  if (/retour au calme/.test(t)) return { g: "fin", niv: 1, disp: "GROUPE" };
  if (/force/.test(t)) return { g: "force", niv: 1, disp: "PAR DEUX" };
  return { g: "physique", niv, disp: /\d+ contre \d+|équipes?/.test(tout) ? "ÉQUIPES" : "VAGUES" };
}
/* soir de la séance dans le modèle : 1 = le plus loin du match, 3 = au milieu, 4 = le dernier */
function pxSoir(s) { const j = eqJourSem(s.modele || s.d); return j <= 2 ? 1 : j === 3 ? 3 : 4; }
/* semaine légère : la première séance de la semaine y est « Modéré » ; pas de contact prévu non plus dans les 4 premières semaines de présaison */
function pxSansContact(s, sai) {
  const q = eqSem(s);
  if (q.ph === "pre" && q.sem >= 1 && q.sem <= 4) return true;
  return ((sai && sai.seances) || []).some((x) => eqCleSem(x) === eqCleSem(s) && pxSoir(x) === 1 && x.theme === "modere");
}
/* créneaux ronds de 5 minutes, une minute de boisson entre deux blocs ; le bloc de rugby absorbe la différence */
function pxHoraire(s, sai) {
  const acts = s.acts || [], m = String(s.debut || "").match(/(\d{1,2})\s*[hH:]\s*(\d{2})?/), deb = m ? Number(m[1]) * 60 + Number(m[2] || 0) : 19 * 60;
  const slots = acts.map((a) => Math.max(5, Math.ceil((Number(a.min) || 5) / 5) * 5)), ir = acts.findIndex((a) => /^rugby/i.test(a.n || ""));
  const total = Math.ceil((acts.reduce((t, a) => t + (Number(a.min) || 5), 0) + acts.length - 1) / 5) * 5;
  if (ir >= 0) slots[ir] = Math.max(20, total - slots.reduce((t, x, i) => t + (i === ir ? 0 : x), 0));
  let t = deb;
  const soir = pxSoir(s), L = acts.map((a, i) => {
    const q = pxGenre(a), x = { t, k: slots[i], ...q, titre: String(a.n || "").toUpperCase(), sous: "" };
    if (q.g === "rugby") {
      const d = String(((a.l || [])[0] || {}).d || ""), th = d.includes(":") ? d.slice(d.indexOf(":") + 1).trim() : soir === 1 ? "collectif ou travail par lignes" : soir === 3 ? "technique, conquête, lancements" : "mise en place du match";
      Object.assign(x, { titre: "RUGBY : " + th.toUpperCase(), theme: th.toUpperCase(), sous: "ENTRAÎNEURS", niv: soir === 4 || pxSansContact(s, sai) ? 1 : 2 });
    }
    t += slots[i];
    return x;
  });
  return { L, fin: t, total: t - deb, soir };
}
function pxTheme(L, soir) {
  const corps = L.filter((l) => !["echauf", "fin"].includes(l.g)), rug = corps.find((l) => l.g === "rugby");
  if (!rug) return corps.slice(0, 3).map((l) => l.titre).join(" - ");
  if (soir === 3) return "FORCE À DEUX - TECHNIQUE - VITESSE COURTE";
  if (soir === 4) return "VITESSE - MISE EN PLACE DU MATCH";
  const ph = corps.filter((l) => l.g === "physique").pop();
  return [ph && ph.titre, rug.theme].filter(Boolean).join(" - ");
}
function pxDate(iso) { const d = parseISO(iso), M = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"]; return EQ_JOURS[eqJourSem(iso)] + " " + (d.getDate() === 1 ? "1er" : d.getDate()) + " " + M[d.getMonth()]; }
function pxHm(t) { return Math.floor(t / 60) + "H" + String(t % 60).padStart(2, "0"); }

/* ---------- XML des diapositives ---------- */
function pxE(t) { return String(t ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
function pxEmu(p) { return Math.round(p * 914400); }
function pxFond(c) { return "<a:solidFill>" + (/^[0-9A-F]{6}$/i.test(c) ? '<a:srgbClr val="' + c + '"/>' : '<a:schemeClr val="' + c + '"/>') + "</a:solidFill>"; }
let pxCtx = null;
/* nombre de lignes d'un texte dans une largeur (pouces) */
function pxLignes(txt, pt, larg, gras) {
  if (!pxCtx) pxCtx = document.createElement("canvas").getContext("2d");
  pxCtx.font = (gras ? "bold " : "") + "100px Arial, 'Liberation Sans', Helvetica, sans-serif";
  const m = ((larg - 0.14) * 72 / pt) * 100;
  let n = 1, x = 0;
  for (const mot of String(txt || "").split(" ")) { const w = pxCtx.measureText(mot + " ").width; if (x && x + w > m) { n += 1; x = 0; } x += w; }
  return n;
}
/* une case : { t, f: fond, c: texte, pt, b, i, al, sous: [texte, couleur, taille], ep, cs, rs, hm, vm } */
function pxCase(o) {
  const rp = (tag, pt, c, extra) => "<a:" + tag + ' lang="fr-FR" sz="' + Math.round(pt * 100) + '" b="' + (o.b === false ? 0 : 1) + '" i="' + (o.i ? 1 : 0) + '">' + pxFond(c) + "</a:" + tag + ">" + (extra || "");
  const c = o.c || "000000", pt = o.pt || 11, al = '<a:pPr algn="' + (o.al || "ctr") + '"/>';
  const par = (t, col, p) => "<a:p>" + al + (t !== "" && t !== undefined && t !== null ? "<a:r>" + rp("rPr", p, col) + "<a:t>" + pxE(t) + "</a:t></a:r>" : rp("endParaRPr", p, col)) + "</a:p>";
  const ln = ["L", "R", "T", "B"].map((x) => "<a:ln" + x + ' w="' + Math.round((o.ep || 1) * 12700) + '" cap="flat" cmpd="sng" algn="ctr"><a:solidFill><a:srgbClr val="000000"/></a:solidFill><a:prstDash val="solid"/></a:ln' + x + ">").join("");
  const at = (o.rs ? ' rowSpan="' + o.rs + '"' : "") + (o.cs ? ' gridSpan="' + o.cs + '"' : "") + (o.hm ? ' hMerge="1"' : "") + (o.vm ? ' vMerge="1"' : "");
  return "<a:tc" + at + "><a:txBody><a:bodyPr/><a:lstStyle/>" + par(o.t, c, pt) + (o.sous ? par(o.sous[0], o.sous[1], o.sous[2] || pt - 1) : "") + '</a:txBody><a:tcPr marL="54864" marR="54864" marT="18288" marB="18288" anchor="ctr">' + ln + pxFond(o.f || "FFFFFF") + "</a:tcPr></a:tc>";
}
function pxTable(id, nom, x, y, cols, rows) {
  const h = rows.reduce((t, r) => t + r.h, 0);
  return '<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="' + id + '" name="' + pxE(nom) + '"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="' + pxEmu(x) + '" y="' + pxEmu(y) + '"/><a:ext cx="' + pxEmu(cols.reduce((a, b) => a + b, 0)) + '" cy="' + pxEmu(h) + '"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr><a:tableStyleId>{2D5ABB26-0587-4C30-8999-92F81FD0307C}</a:tableStyleId></a:tblPr><a:tblGrid>'
    + cols.map((w) => '<a:gridCol w="' + pxEmu(w) + '"/>').join("") + "</a:tblGrid>" + rows.map((r) => '<a:tr h="' + pxEmu(r.h) + '">' + r.c.map(pxCase).join("") + "</a:tr>").join("") + "</a:tbl></a:graphicData></a:graphic></p:graphicFrame>";
}
function pxTitre(x, y, w, h, l) {
  return '<p:sp><p:nvSpPr><p:cNvPr id="2" name="Titre"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="' + pxEmu(x) + '" y="' + pxEmu(y) + '"/><a:ext cx="' + pxEmu(w) + '" cy="' + pxEmu(h) + '"/></a:xfrm></p:spPr><p:txBody><a:bodyPr wrap="square" lIns="0" rIns="0" anchor="ctr"><a:normAutofit/></a:bodyPr><a:lstStyle/>'
    + l.map(([t, pt, b]) => '<a:p><a:pPr algn="l"/><a:r><a:rPr lang="fr-FR" sz="' + pt * 100 + '" b="' + (b ? 1 : 0) + '">' + pxFond("tx1") + "</a:rPr><a:t>" + pxE(t) + "</a:t></a:r></a:p>").join("") + "</p:txBody></p:sp>";
}
function pxImage(g, nom, x, y, w, h) {
  if (!g) return "";
  const k = Math.min(w / g.w, h / g.h), a = g.w * k, b = g.h * k;
  return '<p:pic><p:nvPicPr><p:cNvPr id="3" name="Logo du club" descr="' + pxE("Logo " + nom) + '"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="' + pxEmu(x + w - a) + '" y="' + pxEmu(y + (h - b) / 2) + '"/><a:ext cx="' + pxEmu(a) + '" cy="' + pxEmu(b) + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>';
}

/* page 1 : la feuille à afficher */
function pxFeuille(s, sai, v, P, g) {
  const { L, fin, total, soir } = pxHoraire(s, sai), th = pxTheme(L, soir), niv = Math.max(1, ...L.map((l) => l.niv || 1)), A = "accent1", S = P.sur1;
  const act = ["PHYSIQUE", soir === 1 ? "TACTIQUE" : soir === 3 ? "TECHNIQUE" : "STRATÉGIQUE"], q = eqSem(s), tt = (t, o) => ({ t, f: A, c: S, ...o, ep: 1.5 });
  const res = (i) => ({ t: PX_RESS[i][0], f: act.includes(PX_RESS[i][0]) ? PX_RESS[i][1] : PX_GRIS, pt: 8.5, ep: 1.5 });
  const band = pxTable(4, "Bandeau", 0.35, 0.35, [1, 2, 1.9, 1, 1], [
    { h: 0.5, c: [tt("Durée", { pt: 9, sous: [pxHm(total), S, 12] }), tt(pxDate(s.d), { pt: 16, cs: 4 }), tt("", { hm: 1 }), tt("", { hm: 1 }), tt("", { hm: 1 })] },
    { h: 0.3, c: [tt("CONTACT", { pt: 11.5, rs: 2 }), { t: niv, f: PX_NIV[niv], pt: 13, rs: 2, ep: 1.5 }, tt("RESSOURCES", { pt: 12, rs: 2 }), res(0), res(1)] },
    { h: 0.3, c: [tt("", { vm: 1 }), { t: "", f: PX_NIV[niv], vm: 1, ep: 1.5 }, tt("", { vm: 1 }), res(2), res(3)] },
    { h: 0.4, c: [tt("THÈME", { pt: 12 }), { t: th, f: PX_GRIS, pt: pxLignes(th, 11, 5.9, true) === 1 ? 11 : 9, cs: 4, ep: 1.5 }, { t: "", f: PX_GRIS, hm: 1, ep: 1.5 }, { t: "", f: PX_GRIS, hm: 1, ep: 1.5 }, { t: "", f: PX_GRIS, hm: 1, ep: 1.5 }] }]);
  const n = L.length, boire = n <= 6, hb = Math.min(0.75, (4.15 - (boire ? 0.27 * (n - 1) : 0)) / Math.max(1, n));
  const rows = [{ h: 0.4, c: ["HEURE", "DURÉE", "COMBAT", "FORMAT / CONTENUS", "DISPOSITIF"].map((t) => ({ t, f: A, c: S, pt: 11 })) }];
  L.forEach((l, i) => {
    rows.push({ h: hb, c: [{ t: pxHm(l.t), f: PX_GRIS, pt: 12 }, { t: l.k + "'", pt: 12 }, { t: l.niv || 1, f: PX_NIV[l.niv || 1], pt: 12 }, { t: l.titre, pt: pxLignes(l.titre, 11.5, 4.2, true) === 1 ? 11.5 : 10, sous: l.sous ? [l.sous, "C00000", 10] : null }, { t: l.disp, pt: 10.5 }] });
    const p = { f: "accent3", c: P.surp, pt: 10, i: true };
    if (boire && i < n - 1) rows.push({ h: 0.27, c: [{ ...p, t: "" }, { ...p, t: "1'" }, { ...p, t: "BOISSONS + CONSIGNES", cs: 3 }, { ...p, t: "", hm: 1 }, { ...p, t: "", hm: 1 }] });
  });
  rows.push({ h: 0.4, c: [{ t: pxHm(fin), f: PX_GRIS, pt: 12 }, { t: "FIN", f: "accent3", c: P.surp === "bg1" && pxContraste(P.pause, "000000") < 4.5 ? "bg1" : "tx1", pt: 12, cs: 4 }, ...[0, 0, 0].map(() => ({ t: "", f: "accent3", hm: 1 }))] });
  const H = rows.reduce((t, r) => t + r.h, 0) / 16, G = "BFBFBF", num = (t) => ({ t, f: "7A7A7A", c: "FFFFFF", pt: 10 });
  const eq = [{ h: H, c: [{ t: "", pt: 9 }, { t: (v.e1 || "Équipe 1").toUpperCase(), f: G, pt: 9, cs: 2 }, { t: "", f: G, hm: 1 }, { t: "", f: G, pt: 9 }, { t: (v.e2 || "Équipe 2").toUpperCase(), f: G, pt: 9, cs: 2 }, { t: "", f: G, hm: 1 }] }];
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 11, 14, 15].forEach((x) => { const a = { t: "", f: A, c: P.eq1, pt: 9, al: "l" }, b = { t: "", f: "accent2", c: P.eq2, pt: 9, al: "l" }; eq.push({ h: H, c: [num(x), a, a, num(x), b, b] }); });
  const sem = q.ph ? eqPhaseNom(q.ph) + " · Semaine " + q.sem : "";
  return pxTitre(8.6, 0.35, 2.95, 1.5, [[sai.n || "", (sai.n || "").length < 22 ? 18 : 14, true], [s.cycle ? "Cycle " + s.cycle : "", 12], [sem, 12]].filter((l) => l[0]))
    + pxImage(g, sai.n, 11.65, 0.35, 1.33, 1.5) + band + pxTable(5, "Déroulé", 0.35, 2.1, [0.95, 0.75, 0.85, 4.2, 1.15], rows) + pxTable(6, "Équipes", 8.6, 2.1, [0.36, 1, 0.82, 0.36, 1, 0.84], eq);
}
/* page 2 (et suivantes si besoin) : les exercices, leurs doses et leurs consignes */
function pxDetail(s, sai, P, g, seule) {
  const cols = [1.75, 5, 1.75, 0.8, 3.33], pt = 10.5, { L, soir } = pxHoraire(s, sai), pages = [];
  let h = 9;
  (s.acts || []).filter((a) => !/^rugby/i.test(a.n || "")).forEach((a) => {
    let l = (a.l || []).length ? a.l : [{ d: "" }];
    let r = l.map((x) => ({ x, h: Math.max(0.27, 0.07 + 0.17 * Math.max(pxLignes(x.d, pt, cols[1]), pxLignes(x.x, pt, cols[2], true), pxLignes(x.note, pt, cols[4]))) }));
    const mini = 0.1 + 0.17 * (pxLignes(a.n, pt, cols[0], true) + 1), som = r.reduce((t, x) => t + x.h, 0);
    if (som < mini) r = r.map((x) => ({ ...x, h: x.h + (mini - som) / r.length }));
    const tot = Math.max(som, mini);
    if (h + tot > 5.5 || !pages.length) { pages.push([]); h = 0; }
    pages[pages.length - 1].push({ a, r }); h += tot;
  });
  return pages.map((pg, i) => {
    const rows = [{ h: 0.34, c: ["BLOC", "EXERCICE", "DOSE", "TEMPS", "CONSIGNES"].map((t) => ({ t, f: "accent1", c: P.sur1, pt: 11 })) }];
    pg.forEach(({ a, r }) => r.forEach(({ x, h: hh }, k) => {
      const rec = /^récup/i.test(x.d || ""), o = { f: rec ? "accent3" : "FFFFFF", c: rec ? P.surp : "000000", pt };
      rows.push({ h: hh, c: [k ? { t: "", f: PX_GRIS, vm: 1 } : { t: a.n, f: PX_GRIS, pt, rs: r.length > 1 ? r.length : 0, sous: a.min ? [a.min + " min", "000000", 9.5] : null },
        { ...o, t: x.d || "", b: rec, i: rec, al: "l" }, { ...o, t: x.x || "" }, { ...o, t: x.t || "" }, { ...o, t: x.note || "", b: false, al: "l" }] });
    }));
    return pxTitre(0.35, 0.3, 11.2, 0.8, [[pxDate(s.d) + " · détail des exercices" + (pages.length > 1 ? " (" + (i + 1) + "/" + pages.length + ")" : ""), 18, true], [seule ? "SÉANCE DE TRÊVE, CHACUN CHEZ SOI" : pxTheme(L, soir), 12]])
      + pxImage(g, sai.n, 11.98, 0.3, 1, 0.8) + pxTable(4, "Détail", 0.35, 1.25, cols, rows);
  });
}

/* ---------- archive .pptx ---------- */
const PX_NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const PX_X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const PX_VIDE = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
const PX_PH = '<p:sp><p:nvSpPr><p:cNvPr id="2" name="Titre"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="320040" y="274320"/><a:ext cx="10241280" cy="731520"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr anchor="ctr"/><a:lstStyle/><a:p><a:r><a:rPr lang="fr-FR"/><a:t>Titre</a:t></a:r></a:p></p:txBody></p:sp>';
function pxParts(slides, sai, P, logo) {
  const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/", O = "application/vnd.openxmlformats-officedocument.", rels = (l) => PX_X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + l.map(([id, t, c]) => '<Relationship Id="' + id + '" Type="' + (t.includes("/") ? t : R + t) + '" Target="' + c + '"/>').join("") + "</Relationships>";
  const col = { dk1: "000000", lt1: "FFFFFF", dk2: P.c1, lt2: P.pause, accent1: P.c1, accent2: P.c2, accent3: P.pause, accent4: "61D836", accent5: "FFD932", accent6: "FF5A4F", hlink: P.c1, folHlink: P.c1 };
  const f3 = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>'.repeat(3), l3 = '<a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>'.repeat(3), fo = (t) => "<a:" + t + '><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:' + t + ">";
  const n = slides.length, at = new Date().toISOString().slice(0, 19) + "Z", F = {
    "[Content_Types].xml": PX_X + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>'
      + [["/ppt/presentation.xml", O + "presentationml.presentation.main+xml"], ["/ppt/slideMasters/slideMaster1.xml", O + "presentationml.slideMaster+xml"], ["/ppt/slideLayouts/slideLayout1.xml", O + "presentationml.slideLayout+xml"], ["/ppt/theme/theme1.xml", O + "theme+xml"], ["/ppt/tableStyles.xml", O + "presentationml.tableStyles+xml"], ["/docProps/core.xml", "application/vnd.openxmlformats-package.core-properties+xml"], ["/docProps/app.xml", O + "extended-properties+xml"], ...slides.map((_, i) => ["/ppt/slides/slide" + (i + 1) + ".xml", O + "presentationml.slide+xml"])].map(([p, t]) => '<Override PartName="' + p + '" ContentType="' + t + '"/>').join("") + "</Types>",
    "_rels/.rels": rels([["rId1", "officeDocument", "ppt/presentation.xml"], ["rId2", "http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties", "docProps/core.xml"], ["rId3", "extended-properties", "docProps/app.xml"]]),
    "docProps/core.xml": PX_X + '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>' + pxE("Séances " + (sai.n || "")) + '</dc:title><dc:creator>Antoine Prépa Performance</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">' + at + "</dcterms:created></cp:coreProperties>",
    "docProps/app.xml": PX_X + '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Antoine Prépa Performance</Application><Slides>' + n + "</Slides></Properties>",
    "ppt/presentation.xml": PX_X + "<p:presentation " + PX_NS + '><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>' + slides.map((_, i) => '<p:sldId id="' + (256 + i) + '" r:id="rId' + (i + 10) + '"/>').join("") + '</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>',
    "ppt/_rels/presentation.xml.rels": rels([["rId1", "slideMaster", "slideMasters/slideMaster1.xml"], ["rId2", "theme", "theme/theme1.xml"], ["rId3", "tableStyles", "tableStyles.xml"], ...slides.map((_, i) => ["rId" + (i + 10), "slide", "slides/slide" + (i + 1) + ".xml"])]),
    "ppt/tableStyles.xml": PX_X + '<a:tblStyleLst xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" def="{2D5ABB26-0587-4C30-8999-92F81FD0307C}"/>',
    "ppt/theme/theme1.xml": PX_X + '<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Club"><a:themeElements><a:clrScheme name="Couleurs du club">' + Object.entries(col).map(([k, v]) => "<a:" + k + '><a:srgbClr val="' + v + '"/></a:' + k + ">").join("") + '</a:clrScheme><a:fontScheme name="Club">' + fo("majorFont") + fo("minorFont") + '</a:fontScheme><a:fmtScheme name="Club"><a:fillStyleLst>' + f3 + "</a:fillStyleLst><a:lnStyleLst>" + l3 + "</a:lnStyleLst><a:effectStyleLst>" + "<a:effectStyle><a:effectLst/></a:effectStyle>".repeat(3) + "</a:effectStyleLst><a:bgFillStyleLst>" + f3 + "</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>",
    "ppt/slideMasters/slideMaster1.xml": PX_X + "<p:sldMaster " + PX_NS + '><p:cSld><p:bg><p:bgPr><a:solidFill><a:schemeClr val="bg1"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>' + PX_VIDE + PX_PH + '</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle><a:lvl1pPr algn="l"><a:defRPr sz="1800" b="1"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+mj-lt"/></a:defRPr></a:lvl1pPr></p:titleStyle><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>',
    "ppt/slideMasters/_rels/slideMaster1.xml.rels": rels([["rId1", "slideLayout", "../slideLayouts/slideLayout1.xml"], ["rId2", "theme", "../theme/theme1.xml"]]),
    "ppt/slideLayouts/slideLayout1.xml": PX_X + "<p:sldLayout " + PX_NS + ' type="titleOnly" preserve="1"><p:cSld name="Séance"><p:spTree>' + PX_VIDE + PX_PH + "</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>",
    "ppt/slideLayouts/_rels/slideLayout1.xml.rels": rels([["rId1", "slideMaster", "../slideMasters/slideMaster1.xml"]]),
  };
  if (logo) F["ppt/media/logo.png"] = logo;
  slides.forEach((x, i) => {
    F["ppt/slides/slide" + (i + 1) + ".xml"] = PX_X + "<p:sld " + PX_NS + "><p:cSld><p:spTree>" + PX_VIDE + x + "</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>";
    F["ppt/slides/_rels/slide" + (i + 1) + ".xml.rels"] = rels([["rId1", "slideLayout", "../slideLayouts/slideLayout1.xml"], ...(logo ? [["rId2", "image", "../media/logo.png"]] : [])]);
  });
  return F;
}
let pxCrcT = null;
function pxCrc(u) {
  if (!pxCrcT) { pxCrcT = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; pxCrcT[i] = c >>> 0; } }
  let c = 0xffffffff;
  for (let i = 0; i < u.length; i++) c = pxCrcT[(c ^ u[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
async function pxZip(files) {
  const enc = new TextEncoder(), out = [], dir = [];
  let off = 0;
  for (const [nom, x] of Object.entries(files)) {
    const u = typeof x === "string" ? enc.encode(x) : x, nm = enc.encode(nom);
    let d = u, meth = 0;
    /* compressé si le navigateur sait le faire ; sinon rangé tel quel, PowerPoint lit les deux */
    try { if (typeof CompressionStream !== "undefined" && u.length > 400) { const z = new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer()); if (z.length < u.length) { d = z; meth = 8; } } } catch (e) { d = u; meth = 0; }
    const crc = pxCrc(u), e = (sig, extra) => { const b = new DataView(new ArrayBuffer(extra ? 46 : 30)); let p = 0; const s = (v) => { b.setUint16(p, v, true); p += 2; }, l = (v) => { b.setUint32(p, v, true); p += 4; }; l(sig); if (extra) s(20); s(20); s(0x0800); s(meth); s(0); s(0x5b21); l(crc); l(d.length); l(u.length); s(nm.length); s(0); if (extra) { s(0); s(0); s(0); l(0); l(off); } return new Uint8Array(b.buffer); };
    const h = e(0x04034b50, false); dir.push(e(0x02014b50, true), nm); out.push(h, nm, d); off += h.length + nm.length + d.length;
  }
  const n = Object.keys(files).length, td = dir.reduce((t, x) => t + x.length, 0), b = new DataView(new ArrayBuffer(22));
  b.setUint32(0, 0x06054b50, true); b.setUint16(8, n, true); b.setUint16(10, n, true); b.setUint32(12, td, true); b.setUint32(16, off, true);
  return new Blob([...out, ...dir, new Uint8Array(b.buffer)], { type: "application/vnd.openxmlformats-officedocument.presentationml.presentation" });
}
function pxTaille(url) { return new Promise((res) => { if (!url) { res(null); return; } const i = new Image(); i.onload = () => res({ w: i.naturalWidth || 1, h: i.naturalHeight || 1 }); i.onerror = () => res(null); i.src = url; }); }
/* le fichier PowerPoint d'une liste de séances du club */
async function pxFichier(sai, liste, v) {
  const P = pxPalette(v.c1, v.c2), g = await pxTaille(v.logo), slides = [];
  liste.forEach((s) => { const treve = (s.acts || []).some((a) => /trêve/i.test(a.n || "")); if (!treve) slides.push(pxFeuille(s, sai, v, P, g)); slides.push(...pxDetail(s, sai, P, g, treve)); });
  const b64 = g && v.logo.split(",")[1], bin = b64 ? Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)) : null;
  return { blob: await pxZip(pxParts(slides, sai, P, bin)), pages: slides.length };
}
async function pxEnregistrer(nom, blob) {
  try { const dl = window.claude && typeof window.claude.use === "function" ? await window.claude.use("downloads") : null; if (dl) { await dl.save({ filename: nom, data: blob }); return true; } } catch (e) {}
  try { const u = URL.createObjectURL(blob), a = document.createElement("a"); a.href = u; a.download = nom; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 3000); return true; } catch (e) { return false; }
}

/* ---------- la carte : logo, couleurs, choix des séances, téléchargement ---------- */
function EqPptx({ sai, db, coachView, onBack }) {
  const toast = useToast();
  const cle = "club_visuel_" + sai.id;
  const [loc, setLoc] = useState(() => (coachView ? null : lsGet(cle)));
  const v = { ...PX_DEFAUT, ...(sai.visuel || {}), ...(loc || {}) };
  const today = todayISO(), proch = eqSeanceAt(sai, today) || eqProchaine(sai, today), cy = eqCycles(sai), enCours = cy.find((c) => proch && c.seances.some((s) => s.d === proch.d)) || cy[0];
  const [quoi, setQuoi] = useState(() => (enCours ? "c" + enCours.n : "p"));
  const [busy, setBusy] = useState(false);
  const change = (x) => { const n = { ...(loc || {}), ...x }; setLoc(n); if (!coachView && !lsSet(cle, n)) toast("Réglage gardé pour cette fois seulement : le stockage de ton appareil est plein ou bloqué.", "warn"); };
  const choisir = async (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    try { change(await pxLogo(f)); } catch (err) { toast("Logo illisible : choisis une image (PNG ou JPG).", "bad"); }
  };
  const liste = quoi === "p" ? (proch ? [proch] : []) : (cy.find((c) => "c" + c.n === quoi) || { seances: [] }).seances;
  const telecharger = async () => {
    setBusy(true);
    try {
      const r = await pxFichier(sai, liste, v), net = (t) => String(t).replace(/[^\p{L}\p{N} _-]+/gu, " ").replace(/\s+/g, " ").trim();
      const nom = net(sai.n || "Club") + " - " + (quoi === "p" ? net(pxDate(liste[0].d)) : "Cycle " + quoi.slice(1)) + ".pptx";
      toast((await pxEnregistrer(nom, r.blob)) ? "PowerPoint prêt." : "Téléchargement impossible sur cet appareil.", "ok");
    } catch (e) { toast("PowerPoint impossible à fabriquer ici. Réessaie depuis un ordinateur.", "bad"); } finally { setBusy(false); }
  };
  const garder = async () => {
    setBusy(true);
    try { await dbSet(db, "clubs/" + sai.id, { ...sai, visuel: { logo: v.logo, c1: v.c1, c2: v.c2, e1: v.e1.trim(), e2: v.e2.trim() }, updatedAt: nowISO() }); setLoc(null); toast("Logo et couleurs enregistrés pour le club.", "ok"); }
    catch (e) { toast("Enregistrement impossible" + errWhy(e, true), "bad"); } finally { setBusy(false); }
  };
  return html`<${Card} title="Séances en PowerPoint" sub="Aux couleurs et avec le logo du club : une feuille à afficher par séance, puis le détail des exercices"
    action=${onBack ? html`<${Btn} small kind="ghost" onClick=${onBack}>Fermer</${Btn}>` : null}><div className=${busy ? "form dim" : "form"}>
    <div className="row2"><${Field} label="Logo du club" id="px-logo" hint="PNG ou JPG. Les couleurs sont lues dans le logo."><input id="px-logo" type="file" accept="image/*" onChange=${choisir} disabled=${busy} /></${Field}>
      ${v.logo ? html`<div className="px-logo"><img src=${v.logo} alt="Logo du club" /></div>` : null}</div>
    <div className="row2"><${Field} label="Couleur principale" id="px-c1"><input id="px-c1" type="color" value=${v.c1} onChange=${(e) => change({ c1: e.target.value })} /></${Field}>
      <${Field} label="Deuxième couleur" id="px-c2"><input id="px-c2" type="color" value=${v.c2} onChange=${(e) => change({ c2: e.target.value })} /></${Field}></div>
    <div className="row2"><${Field} label="Nom de la première équipe" id="px-e1"><input id="px-e1" maxLength="24" value=${v.e1} placeholder="Équipe 1" onChange=${(e) => change({ e1: e.target.value })} /></${Field}>
      <${Field} label="Nom de la deuxième équipe" id="px-e2"><input id="px-e2" maxLength="24" value=${v.e2} placeholder="Équipe 2" onChange=${(e) => change({ e2: e.target.value })} /></${Field}></div>
    <${Field} label="Séances à télécharger" id="px-quoi"><select id="px-quoi" value=${quoi} onChange=${(e) => setQuoi(e.target.value)}>
      ${proch ? html`<option value="p">${"Prochaine séance · " + fmtD(proch.d)}</option>` : null}
      ${cy.map((c) => html`<option key=${c.n} value=${"c" + c.n}>${c.titre + " · " + plural(c.seances.length, "séance")}</option>`)}</select></${Field}>
    <div className="btnrow"><${Btn} onClick=${telecharger} disabled=${busy || !liste.length}>${busy ? "Préparation…" : "Télécharger en PowerPoint"}</${Btn}>
      ${coachView && db ? html`<${Btn} kind="ghost" onClick=${garder} disabled=${busy}>Enregistrer pour le club</${Btn}>` : null}
      ${!coachView && loc ? html`<${Btn} kind="quiet" onClick=${() => { lsDel(cle); setLoc(null); }} disabled=${busy}>Revenir au réglage du club</${Btn}>` : null}</div>
    <p className="muted small">${coachView ? "Une fois enregistrés, le logo et les couleurs sont repris pour tous les entraîneurs de ce club." : "Tout se modifie ensuite dans PowerPoint, y compris les noms de tes joueurs. Le logo et les couleurs que tu choisis restent sur cet appareil."}</p>
  </div></${Card}>`;
}

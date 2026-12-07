/* Histoires Bizarres — moteur de shorts animés 9:16 (three.js r128 + Web Audio + WebCodecs). Version 1.0.0.
   Le bloc <script id="histoire" type="application/json"> de la page décrit la vidéo ; ce fichier ne change pas d'une vidéo à l'autre. */
"use strict";
/* Histoires Bizarres — moteur de shorts animés 9:16 dans le navigateur (three.js r128 + Web Audio).
   Ne pas modifier : seul le bloc HISTOIRE change d'une vidéo à l'autre. */
/* interface : injectée par le moteur si la page ne la contient pas */
(function () {
  if (!document.querySelector('link[href*="Nunito"]')) { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Nunito:wght@900&display=swap"; document.head.appendChild(l); }
  if (!document.querySelector('meta[name=viewport]')) { const m = document.createElement("meta"); m.name = "viewport"; m.content = "width=device-width, initial-scale=1, maximum-scale=1"; document.head.appendChild(m); }
  const st = document.createElement("style"); st.textContent = '  html, body { margin: 0; height: 100%; background: #111; color: #fff; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; overflow: hidden; }\n  #wrap { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; }\n  #out { height: 100%; max-width: 100%; aspect-ratio: 9 / 16; background: #000; display: block; }\n  #ui { position: absolute; left: 0; right: 0; top: 0; padding: 10px; display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; background: linear-gradient(#000c, #0000); z-index: 5; }\n  #ui button, #ui label, #ui select { font: 700 14px system-ui, sans-serif; background: #ffd23f; color: #111; border: 0; border-radius: 999px; padding: 9px 14px; cursor: pointer; }\n  #ui button.alt, #ui select { background: #fff; }\n  #ui button:disabled { opacity: .45; }\n  #ui input[type=file] { display: none; }\n  #etat { position: absolute; left: 0; right: 0; bottom: 0; padding: 8px 12px 12px; font: 600 13px system-ui, sans-serif; text-align: center; background: linear-gradient(#0000, #000c); z-index: 5; white-space: pre-line; }\n  #etat a { color: #ffd23f; font-weight: 800; }\n  #barre { position: absolute; left: 0; bottom: 0; height: 4px; background: #ffd23f; width: 0; z-index: 6; }\n  body.cache #ui, body.cache #etat { display: none; }\n';
  document.head.appendChild(st);
  if (!document.getElementById("out")) { const d = document.createElement("div"); d.innerHTML = '<div id="wrap"><canvas id="out" width="1080" height="1920"></canvas></div>\n<div id="ui">\n  <label id="lblVoix">🎙 Charger la voix<input id="voix" type="file" accept="audio/*,video/*"></label>\n  <button id="lire" class="alt">▶ Aperçu</button>\n  <button id="rec" disabled>⏺ Enregistrer la vidéo</button>\n  <select id="qual"><option value="1080">1080p</option><option value="720">720p</option></select>\n  <button id="plein" class="alt">⛶ Plein écran</button>\n</div>\n<div id="etat">Chargement…</div>\n<div id="barre"></div>'; while (d.firstChild) document.body.appendChild(d.firstChild); }
})();
(function () {
const $ = (id) => document.getElementById(id);
const etat = (s) => { $("etat").innerHTML = s; };
const AVERT = [];
const avert = (s) => { if (!AVERT.includes(s)) AVERT.push(s); };
if (typeof THREE === "undefined") { etat("three.js n'a pas pu se charger (connexion internet nécessaire)."); return; }
let H;
try { H = JSON.parse($("histoire").textContent); } catch (e) { etat("Erreur dans le bloc HISTOIRE (JSON invalide) : " + e.message); return; }

/* ------------------------------------------------------------------ outils */
function rng(seed) { let a = (seed >>> 0) || 1; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const R = rng(H.graine || 1);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, u) => a + (b - a) * u;
const ease = (u) => u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
const easeOut = (u) => 1 - Math.pow(1 - u, 3);
const fold = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/’/g, "'").replace(/œ/g, "oe").replace(/æ/g, "ae").toLowerCase().replace(/[^a-z0-9']/g, "").replace(/^'+|'+$/g, "");
const NB = " ";

/* ------------------------------------------------------------------ texte français */
function prepText(t) {
  t = t.replace(/ /g, " ");
  t = t.replace(/(\d)[  ](?=\d{3}\b)/g, "$1" + NB);
  t = t.replace(/(\d)[  ]*(%|€|\$)/g, "$1" + NB + "$2");
  t = t.replace(/[  ]+([!?;:»…])/g, NB + "$1");
  t = t.replace(/[  ]+([,.])(?=\s|$)/g, "$1");
  t = t.replace(/«[  ]+/g, "«" + NB);
  t = t.replace(/[  ]+([—–])(?=\s)/g, "$1");
  return t;
}
function tokenize(t) { return prepText(t).split(/[ \t\r\n]+/).filter((w) => w && w.split(/[-–—\/]/).some((p) => fold(p))); }
const U = "zero un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize".split(" ");
const T10 = { 2: "vingt", 3: "trente", 4: "quarante", 5: "cinquante", 6: "soixante" };
function numWords(n) {
  if (n < 17) return [U[n]];
  if (n < 20) return ["dix", U[n - 10]];
  if (n < 70) { const t = Math.floor(n / 10), o = n % 10; return [T10[t]].concat(o === 1 ? ["et", "un"] : o ? [U[o]] : []); }
  if (n < 80) return ["soixante"].concat(n === 71 ? ["et", "onze"] : numWords(n - 60));
  if (n < 100) return ["quatre", "vingt"].concat(n > 80 ? numWords(n - 80) : []);
  if (n < 1000) { const h = Math.floor(n / 100), r = n % 100; return (h === 1 ? ["cent"] : [U[h], "cent"]).concat(r ? numWords(r) : []); }
  if (n < 1e6) { const th = Math.floor(n / 1000), r = n % 1000; return (th === 1 ? ["mille"] : numWords(th).concat(["mille"])).concat(r ? numWords(r) : []); }
  if (n < 1e9) { const m = Math.floor(n / 1e6), r = n % 1e6; return numWords(m).concat(["million"]).concat(r ? numWords(r) : []); }
  const b = Math.floor(n / 1e9), r = n % 1e9; return numWords(b).concat(["milliard"]).concat(r ? numWords(r) : []);
}
const V = "aeiouyàâäéèêëîïôöûüùœæ";
function syll(word) {
  let w = word.toLowerCase().replace(/’/g, "'").replace(new RegExp("[^a-z" + V + "']", "g"), "");
  if (w.includes("'")) { const p = w.split("'"); w = p[p.length - 1].length > 1 ? p[p.length - 1] : w.replace(/'/g, ""); }
  if (!w) return 1;
  if (w.length > 3) w = w.replace(/([^aeiouyàâäéèêëîïôöûüù])(e|es)$/, "$1");
  const g = w.match(new RegExp("[" + V + "]+", "g")) || [];
  let n = 0; for (const x of g) { n++; if (x.length > 1 && x[0] === "é" && "aoiuéè".includes(x[1])) n++; }
  return Math.max(1, n);
}
function syllTok(tok) {
  let n = 0;
  for (const part of tok.replace(/(\d)[  ](?=\d)/g, "$1").split(/[-–—\/]/)) {
    const m = part.match(/(\d+)/);
    if (m && /^\W*\d/.test(part)) n += numWords(parseInt(m[1], 10)).reduce((a, w) => a + syll(w), 0) + (/%/.test(part) ? 2 : 0);
    else if (fold(part)) n += syll(part);
  }
  return Math.max(1, n);
}
/* nombres en lettres -> chiffres pour les sous-titres */
const CANON = { vingts: "vingt", cents: "cent", millions: "million", milliards: "milliard", une: "un" };
const canon = (w) => CANON[w] || w;
const VAL = {}; U.forEach((w, i) => (VAL[w] = i)); Object.assign(VAL, { vingt: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60 });
const SCALE = { mille: 1e3, million: 1e6, milliard: 1e9 };
const NUMW = new Set(Object.keys(VAL).concat(["cent", "et"], Object.keys(SCALE)));
const UNITS = new Set("pour euro euros franc francs fcfa dollar dollars metre metres km kilometre kilometres centimetre centimetres kilo kilos kilogramme kilogrammes gramme grammes tonne tonnes litre litres an ans annee annees jour jours semaine semaines mois heure heures minute minutes seconde secondes degre degres fois siecle siecles personne personnes habitant habitants".split(" "));
function parts(tok) {
  const m = tok.match(/^(["'(\[« ]*)([^\W\d_]+(?:[-–][^\W\d_]+)*)([.,!?;:"')\]»… ]*)$/u);
  if (!m) return null;
  const ws = m[2].split(/[-–]/).map((w) => canon(fold(w)));
  if (!ws.every((w) => NUMW.has(w)) || ws[0] === "et" || ws[ws.length - 1] === "et") return null;
  return { ws, trail: m[3], lead: m[1] };
}
function value(ws) { let total = 0, cur = 0, prev = null; for (const w of ws) { if (w === "et") {} else if (w === "cent") cur = cur - (cur % 100) + ((cur % 100) || 1) * 100; else if (w === "vingt" && prev === "quatre") cur += 76; else if (SCALE[w]) { total += (cur || 1) * SCALE[w]; cur = 0; } else cur += VAL[w]; prev = w; } return total + cur; }
const valid = (ws) => numWords(value(ws)).filter((w) => w !== "et").join(" ") === ws.filter((w) => w !== "et").join(" ");
const fmt = (v, year) => year ? String(v) : String(v).replace(/\B(?=(\d{3})+(?!\d))/g, NB);
function toDigits(words) {
  const out = []; let i = 0; const n = words.length;
  while (i < n) {
    const p = parts(words[i].text);
    if (!p) { out.push(words[i]); i++; continue; }
    const run = [[i, p]]; let j = i;
    while (!run[run.length - 1][1].trail && j + 1 < n) {
      let q = parts(words[j + 1].text);
      if (!q && canon(fold(words[j + 1].text)) === "et" && j + 2 < n) { const q2 = parts(words[j + 2].text); if (q2 && (q2.ws[0] === "un" || q2.ws[0] === "onze")) { run.push([j + 1, { ws: ["et"], trail: "", lead: "" }]); run.push([j + 2, q2]); j += 2; continue; } }
      if (!q) break; run.push([j + 1, q]); j++;
    }
    const flat = () => run.reduce((a, r) => a.concat(r[1].ws), []);
    while (run.length > 1 && !valid(flat())) { run.pop(); while (run.length && run[run.length - 1][1].ws[0] === "et" && run[run.length - 1][1].ws.length === 1) run.pop(); }
    const ws = flat(); let last = run[run.length - 1][0]; const trail = run[run.length - 1][1].trail, lead = run[0][1].lead;
    if (!valid(ws)) { for (let k = i; k <= last; k++) out.push(words[k]); i = last + 1; continue; }
    const val = value(ws), nxt = last + 1 < n ? canon(fold(words[last + 1].text)) : "";
    if ((ws.length === 1 && ws[0] === "un") || !(val >= 10 || (UNITS.has(nxt) && !trail))) { for (let k = i; k <= last; k++) out.push(words[k]); i = last + 1; continue; }
    let group = words.slice(i, last + 1), text = null;
    if (!trail && nxt === "pour" && last + 2 < n && canon(fold(words[last + 2].text)) === "cent") { const pt = (words[last + 2].text.match(/[.,!?;:»… ]*$/) || [""])[0]; group = words.slice(i, last + 3); text = lead + fmt(val, false) + NB + "%" + pt; last += 2; }
    const lw = ws[ws.length - 1];
    if (!text && (lw === "million" || lw === "milliard") && val % SCALE[lw] === 0) { const word = words[run[run.length - 1][0]].text.split("-").pop().replace(/[^\p{L}]+$/u, ""); text = lead + fmt(val / SCALE[lw], false) + NB + word + trail; }
    if (!text) text = lead + fmt(val, val >= 1000 && val <= 2100 && !UNITS.has(nxt)) + trail;
    out.push({ text, start: group[0].start, end: group[group.length - 1].end, idx: group[0].idx });
    i = last + 1;
  }
  return out;
}

/* ------------------------------------------------------------------ mots du script */
const TOK = tokenize(H.script || "");
if (!TOK.length) { etat("Le bloc HISTOIRE n'a pas de script."); return; }
const FT = TOK.map((t) => fold(t.split(/[-–]/)[0]));
const FTall = TOK.map((t) => fold(t));
const WT = TOK.map((t) => 0.05 + 0.16 * syllTok(t));
const PUNCT = TOK.map((t) => /[.!?…»]["')\]» ]*$/.test(t) ? 2 : /[,;:—–]["')\]» ]*$/.test(t) ? 1 : 0);
let WORDS = []; // {text,start,end,idx}
function findWord(ref, from) {
  if (ref === undefined || ref === null || ref === "" || ref === "debut" || ref === 0) return from || 0;
  if (typeof ref === "number") return clamp(Math.round(ref), 0, TOK.length - 1);
  let s = String(ref), occ = 1; const m = s.match(/^(.*)#(\d+)$/); if (m) { s = m[1]; occ = parseInt(m[2], 10); }
  const f = fold(s.split(/[-–\s]/)[0]);
  if (!f) return from || 0;
  let c = 0;
  for (let k = from || 0; k < TOK.length; k++) if (FT[k] === f || FTall[k] === fold(s)) { c++; if (c === occ) return k; }
  for (let k = 0; k < TOK.length; k++) if (FT[k] === f) return k;
  avert("Mot introuvable dans le script : « " + ref + " »");
  return from || 0;
}
const tw = (k) => (WORDS[k] ? WORDS[k].start : 0);
const twEnd = (k) => (WORDS[k] ? WORDS[k].end : 0);

function estimateTimes() { let t = 0.1; WORDS = TOK.map((w, k) => { const d = WT[k] * 1.05; const o = { text: w, start: t, end: t + d, idx: k }; t += d + (PUNCT[k] === 2 ? 0.35 : PUNCT[k] === 1 ? 0.15 : 0.02); return o; }); return t + 0.3; }

/* ------------------------------------------------------------------ voix : silences + calage */
function analyse(buf) {
  const sr = buf.sampleRate, n = buf.length, ch = buf.numberOfChannels, mono = new Float32Array(n);
  for (let c = 0; c < ch; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) mono[i] += d[i] / ch; }
  const hop = Math.round(sr * 0.01), nf = Math.floor(n / hop), db = new Float32Array(nf);
  for (let f = 0; f < nf; f++) { let s = 0; for (let i = f * hop; i < f * hop + hop; i++) s += mono[i] * mono[i]; db[f] = 10 * Math.log10(s / hop + 1e-10); }
  const sorted = Array.from(db).sort((a, b) => a - b), floor = sorted[Math.floor(nf * 0.1)], peak = sorted[Math.floor(nf * 0.97)];
  const thr = Math.max(floor + 0.3 * (peak - floor), floor + 6);
  const sp = Array.from(db, (v) => v > thr);
  // remplir les trous < 0.12 s, enlever les bruits < 0.06 s
  let f = 0; const segs = [];
  while (f < nf) { if (!sp[f]) { f++; continue; } let e = f; while (e < nf && sp[e]) e++; segs.push([f, e]); f = e; }
  const merged = [];
  for (const s of segs) { if (merged.length && s[0] - merged[merged.length - 1][1] < 12) merged[merged.length - 1][1] = s[1]; else merged.push(s.slice()); }
  const out = merged.filter((s) => s[1] - s[0] >= 6).map((s) => [Math.max(0, s[0] * 0.01 - 0.03), Math.min(n / sr, s[1] * 0.01 + 0.04)]);
  return { mono, sr, segs: out };
}
function alignOn(segs) {
  // segs : îlots de parole séparés par des pauses. Programmation dynamique : chaque groupe d'îlots consécutifs
  // reçoit une suite de mots ; coût = écart de débit (log) + frontière sans ponctuation + pauses avalées.
  const cumW = [0]; for (const w of WT) cumW.push(cumW[cumW.length - 1] + w);
  const nS = segs.length, N = TOK.length, segDur = segs.map((x) => x[1] - x[0]);
  const cumD = [0]; for (const d of segDur) cumD.push(cumD[cumD.length - 1] + d);
  const rate = cumD[nS] / cumW[N];
  const gapLen = (i) => segs[i + 1][0] - segs[i][1]; // pause après l'îlot i
  const bcost = (k, glen) => { if (k >= N) return 0; const p = PUNCT[k - 1]; return p === 2 ? 0 : p === 1 ? 0.35 : glen > 0.3 ? 5 : 3; };
  const MAXM = 6, MAXT = 70;
  const D = Array.from({ length: nS + 1 }, () => new Float64Array(N + 1).fill(Infinity)), BK = Array.from({ length: nS + 1 }, () => new Int32Array(N + 1).fill(-1));
  D[0][0] = 0;
  for (let s1 = 1; s1 <= nS; s1++) for (let k1 = 1; k1 <= N; k1++) {
    const endB = s1 < nS ? bcost(k1, gapLen(s1 - 1)) : (k1 === N ? 0 : Infinity); if (endB === Infinity) continue;
    let best = Infinity, arg = -1;
    for (let s0 = s1 - 1, m = 0; s0 >= 0 && m < MAXM; s0--, m++) {
      const dur = cumD[s1] - cumD[s0]; let merged = 0; for (let i = s0; i < s1 - 1; i++) merged += 0.25 + Math.min(gapLen(i), 1.2) * 3;
      for (let k0 = k1 - 1; k0 >= 0 && k1 - k0 <= MAXT; k0--) {
        if (D[s0][k0] === Infinity) continue;
        const exp = (cumW[k1] - cumW[k0]) * rate, r = Math.log(dur / exp);
        const c = D[s0][k0] + r * r * 6 + merged + endB;
        if (c < best) { best = c; arg = s0 * (N + 1) + k0; }
      }
    }
    D[s1][k1] = best; BK[s1][k1] = arg;
  }
  const blocks = []; let s1 = nS, k1 = N;
  if (D[nS][N] === Infinity) { blocks.push({ k0: 0, k1: N, s0: 0, s1: nS }); }
  else while (s1 > 0) { const a = BK[s1][k1], s0 = Math.floor(a / (N + 1)), k0 = a % (N + 1); blocks.push({ k0, k1, s0, s1 }); s1 = s0; k1 = k0; }
  blocks.reverse();
  const anchors = blocks.slice(0, -1).map((b) => ({ k: b.k1, gi: b.s1 - 1 }));
  // blocs entre ancres
  const words = [];
  for (const b of blocks) {
    const bs = segs.slice(b.s0, b.s1); const bS = bs.reduce((a, s) => a + s[1] - s[0], 0) || 0.01;
    const bW = cumW[b.k1] - cumW[b.k0] || 1;
    const map = (x) => { let r = x * bS; for (const s of bs) { const d = s[1] - s[0]; if (r <= d + 1e-9) return s[0] + r; r -= d; } return bs.length ? bs[bs.length - 1][1] : 0; };
    for (let k = b.k0; k < b.k1; k++) words.push({ text: TOK[k], start: map((cumW[k] - cumW[b.k0]) / bW), end: map((cumW[k + 1] - cumW[b.k0]) / bW) - 0.02, idx: k });
  }
  return { words, anchors };
}
function trimAndAlign(buf, ctx) {
  const a = analyse(buf); if (!a.segs.length) throw new Error("aucune parole trouvée dans le fichier");
  const al = alignOn(a.segs);
  // garder jusqu'à 3 pauses dramatiques (fin de phrase, les plus longues), raccourcir les autres
  const sentenceGaps = al.anchors.filter((x) => PUNCT[x.k - 1] === 2).map((x) => ({ gi: x.gi, len: a.segs[x.gi + 1][0] - a.segs[x.gi][1] })).sort((p, q) => q.len - p.len).slice(0, 3).map((x) => x.gi);
  const pieces = []; let t = 0;
  for (let i = 0; i < a.segs.length; i++) {
    const s = a.segs[i]; pieces.push({ from: s[0], to: s[1], at: t }); t += s[1] - s[0];
    if (i < a.segs.length - 1) { const g = a.segs[i + 1][0] - s[1]; const keep = sentenceGaps.includes(i) ? Math.min(g, 0.75) : g > 0.26 ? 0.26 : g; pieces.push({ gap: keep, at: t }); t += keep; }
  }
  const total = t + 0.35, sr = a.sr, out = ctx.createBuffer(1, Math.ceil(total * sr), sr), od = out.getChannelData(0);
  // normalisation simple (crête à -1 dB) et petits fondus
  let pk = 1e-6; for (const p of pieces) if (!p.gap) for (let i = Math.floor(p.from * sr); i < p.to * sr; i++) pk = Math.max(pk, Math.abs(a.mono[i] || 0));
  const g = 0.89 / pk;
  for (const p of pieces) { if (p.gap) continue; const i0 = Math.floor(p.from * sr), i1 = Math.floor(p.to * sr), o0 = Math.floor(p.at * sr), fl = Math.floor(0.006 * sr); for (let i = i0; i < i1; i++) { const e = Math.min(1, (i - i0) / fl, (i1 - i) / fl); od[o0 + i - i0] = (a.mono[i] || 0) * g * e; } }
  const remap = (x) => { for (const p of pieces) if (!p.gap && x >= p.from - 1e-6 && x <= p.to + 1e-6) return p.at + (x - p.from); let best = 0; for (const p of pieces) if (!p.gap && p.from <= x) best = p.at + (p.to - p.from); return best; };
  window.__RC_RAW = al.words; window.__RC_DBG = { segs: a.segs, anchors: al.anchors };
  WORDS = al.words.map((w) => ({ text: w.text, start: remap(w.start), end: Math.max(remap(w.end), remap(w.start) + 0.06), idx: w.idx }));
  for (let k = 1; k < WORDS.length; k++) if (WORDS[k].start < WORDS[k - 1].start + 0.04) WORDS[k].start = WORDS[k - 1].start + 0.04;
  return { buffer: out, duration: total };
}

/* ------------------------------------------------------------------ couleurs */
const FAM = { teal: 178, blue: 212, indigo: 238, violet: 268, pink: 330, red: 4, orange: 24, amber: 40, olive: 66, green: 120, mint: 155,
  sarcelle: 178, bleu: 212, indigo_: 238, rose: 330, rouge: 4, ambre: 40, olive_: 66, vert: 120, menthe: 155 };
const hsl = (h, s, l) => new THREE.Color().setHSL(((h % 360) + 360) % 360 / 360, clamp(s, 0, 1), clamp(l, 0, 1));
function palette(fam, acc) {
  const h = FAM[fam] !== undefined ? FAM[fam] : (avert("Palette inconnue : " + fam), 178);
  const ha = FAM[acc] !== undefined ? FAM[acc] : (h + 160) % 360;
  return {
    h, wall: hsl(h, 0.32, 0.68), wall2: hsl(h + 12, 0.28, 0.58), wallDark: hsl(h, 0.3, 0.42), floor: hsl(h + 25, 0.22, 0.62), floor2: hsl(h + 25, 0.2, 0.52),
    trim: hsl(h, 0.15, 0.88), wood: hsl(28, 0.42, 0.45), woodL: hsl(32, 0.45, 0.6), metal: hsl(h, 0.08, 0.7), prop: hsl(h + 40, 0.45, 0.55), prop2: hsl(h - 40, 0.42, 0.6),
    dark: hsl(h, 0.35, 0.22), accent: hsl(ha, 0.82, 0.55), accentDark: hsl(ha, 0.7, 0.4), sky: hsl(h + 10, 0.55, 0.78), grass: hsl(105, 0.42, 0.5), leaf: hsl(118, 0.45, 0.4),
    paper: hsl(45, 0.4, 0.92), cloth: (i) => hsl(h + 70 * i, 0.55, 0.55),
  };
}
const col = (c, d) => (c === undefined || c === null ? d : c instanceof THREE.Color ? c : new THREE.Color(c));

/* ------------------------------------------------------------------ three.js : matériaux, encre */
const GRAD = (() => { const t = new THREE.DataTexture(new Uint8Array([95, 175, 255]), 3, 1, THREE.LuminanceFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const MATS = new Map();
function toon(c, opts) { const k = new THREE.Color(c).getHexString() + (opts ? JSON.stringify(opts) : ""); if (!MATS.has(k)) MATS.set(k, new THREE.MeshToonMaterial(Object.assign({ color: new THREE.Color(c), gradientMap: GRAD }, opts || {}))); return MATS.get(k); }
const basic = (c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c) });
const INK = 0x1a1420;
const inkMatPush = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { c: { value: new THREE.Color(INK) } },
  vertexShader: "void main(){vec4 p=modelViewMatrix*vec4(position,1.0);vec3 n=normalize(normalMatrix*normal);float d=-p.z;p.xyz+=n*clamp(d*0.0042,0.004,0.12);gl_Position=projectionMatrix*p;}",
  fragmentShader: "uniform vec3 c;void main(){gl_FragColor=vec4(c,1.0);}" });
const inkMatBox = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
function ink(mesh, k) {
  const g = mesh.geometry;
  if (g.type === "BoxGeometry" || g.type === "BoxBufferGeometry") {
    const p = g.parameters, t = 0.022 * (k || 1);
    const o = new THREE.Mesh(g, inkMatBox); o.scale.set(1 + 2 * t / Math.max(p.width, 0.01), 1 + 2 * t / Math.max(p.height, 0.01), 1 + 2 * t / Math.max(p.depth, 0.01)); mesh.add(o);
  } else if (g.type !== "PlaneGeometry" && g.type !== "PlaneBufferGeometry") mesh.add(new THREE.Mesh(g, inkMatPush));
  return mesh;
}
function M(geo, color, x, y, z, noInk) { const m = new THREE.Mesh(geo, typeof color === "object" && color.isMaterial ? color : toon(color)); m.position.set(x || 0, y || 0, z || 0); if (!noInk) ink(m); return m; }
const box = (w, h, d, c, x, y, z, ni) => M(new THREE.BoxGeometry(w, h, d), c, x, y, z, ni);
const cyl = (rt, rb, h, c, x, y, z, seg, ni) => M(new THREE.CylinderGeometry(rt, rb, h, seg || 20), c, x, y, z, ni);
const ball = (r, c, x, y, z, ni) => M(new THREE.SphereGeometry(r, 24, 16), c, x, y, z, ni);
function textTex(txt, o) {
  o = o || {}; const cv = document.createElement("canvas"); const W = o.w || 512, Hh = o.h || 192; cv.width = W; cv.height = Hh; const c = cv.getContext("2d");
  c.fillStyle = o.bg || "#f6efe0"; c.fillRect(0, 0, W, Hh);
  if (o.border !== false) { c.strokeStyle = o.ink || "#1a1420"; c.lineWidth = Hh * 0.06; c.strokeRect(Hh * 0.04, Hh * 0.04, W - Hh * 0.08, Hh - Hh * 0.08); }
  c.fillStyle = o.fg || "#1a1420"; c.textAlign = "center"; c.textBaseline = "middle";
  const lines = String(txt).split("\n"); let size = Hh * 0.62 / lines.length;
  const font = (s) => (o.font || "900 ") + s + "px Nunito, 'Arial Black', sans-serif";
  c.font = font(size); let mw = Math.max(...lines.map((l) => c.measureText(l).width)); if (mw > W * 0.86) { size *= W * 0.86 / mw; c.font = font(size); }
  lines.forEach((l, i) => c.fillText(l, W / 2, Hh * (i + 0.5) / lines.length + size * 0.04));
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t;
}
function sign(txt, w, h, o) { o = o || {}; const g = new THREE.Group(); const b = box(w, h, 0.05, o.frame || 0x4a3426, 0, 0, 0); g.add(b);
  const ar = w / h, tex = textTex(txt, { w: 512, h: Math.round(512 / ar), bg: o.bg, fg: o.fg });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.94, h * 0.9), new THREE.MeshBasicMaterial({ map: tex })); face.position.z = 0.027; g.add(face); return g; }
function canvasTex(w, h, draw) { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; draw(cv.getContext("2d"), w, h); const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t; }
function checkerTex(c1, c2, n) { return canvasTex(256, 256, (c, w) => { const s = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { c.fillStyle = (i + j) % 2 ? "#" + c1.getHexString() : "#" + c2.getHexString(); c.fillRect(i * s, j * s, s, s); } }); }
function plankTex(c1, n) { return canvasTex(256, 256, (c, w, h) => { c.fillStyle = "#" + c1.getHexString(); c.fillRect(0, 0, w, h); c.strokeStyle = "rgba(40,20,10,.55)"; c.lineWidth = 3; for (let i = 0; i <= n; i++) { c.beginPath(); c.moveTo(0, i * h / n); c.lineTo(w, i * h / n); c.stroke(); } for (let i = 0; i < n; i++) { const x = ((i * 97) % 200) + 20; c.beginPath(); c.moveTo(x, i * h / n); c.lineTo(x, (i + 1) * h / n); c.stroke(); } }); }
function brickTex(c1) { return canvasTex(256, 256, (c, w, h) => { c.fillStyle = "#" + c1.getHexString(); c.fillRect(0, 0, w, h); c.strokeStyle = "rgba(255,255,255,.35)"; c.lineWidth = 3; const r = 8; for (let i = 0; i <= r; i++) { c.beginPath(); c.moveTo(0, i * h / r); c.lineTo(w, i * h / r); c.stroke(); for (let j = 0; j < 4; j++) { const x = j * 64 + (i % 2) * 32; c.beginPath(); c.moveTo(x, i * h / r); c.lineTo(x, (i + 1) * h / r); c.stroke(); } } }); }
function texMat(tex, rx, ry) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(rx, ry); return new THREE.MeshToonMaterial({ map: tex, gradientMap: GRAD }); }
function blob(r, x, z) { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x || 0, 0.012, z || 0); return m; }

/* ------------------------------------------------------------------ objets */
const OBJ = {
  caisse: (o, p) => { const g = new THREE.Group(); const b = box(0.7, 0.6, 0.6, col(o.couleur, p.wood), 0, 0.3, 0); g.add(b); g.add(box(0.72, 0.08, 0.62, p.woodL || p.wood, 0, 0.12, 0, true)); g.add(box(0.72, 0.08, 0.62, p.woodL || p.wood, 0, 0.48, 0, true)); if (o.texte) { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.25), new THREE.MeshBasicMaterial({ map: textTex(o.texte, { bg: "#e9d9b8", w: 384, h: 160 }) })); s.position.set(0, 0.3, 0.305); g.add(s); } return g; },
  carton: (o, p) => { const g = new THREE.Group(); g.add(box(0.6, 0.45, 0.45, col(o.couleur, "#c79a5b"), 0, 0.225, 0)); g.add(box(0.6, 0.02, 0.1, "#d9b06d", 0, 0.46, 0, true)); return g; },
  tonneau: (o, p) => { const g = new THREE.Group(); g.add(cyl(0.3, 0.3, 0.8, col(o.couleur, p.wood), 0, 0.4, 0)); g.add(cyl(0.32, 0.32, 0.05, "#3d3a3a", 0, 0.15, 0, 20, true)); g.add(cyl(0.32, 0.32, 0.05, "#3d3a3a", 0, 0.65, 0, 20, true)); return g; },
  table: (o, p) => { const g = new THREE.Group(); const w = o.largeur || 1.6; g.add(box(w, 0.07, 0.9, col(o.couleur, p.wood), 0, 0.75, 0)); for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.07, 0.72, 0.07, p.wood, sx * (w / 2 - 0.08), 0.36, sz * 0.36)); return g; },
  chaise: (o, p) => { const g = new THREE.Group(); const c = col(o.couleur, p.prop); g.add(box(0.45, 0.06, 0.45, c, 0, 0.46, 0)); g.add(box(0.45, 0.5, 0.06, c, 0, 0.72, -0.2)); for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.05, 0.45, 0.05, p.dark, sx * 0.18, 0.22, sz * 0.18)); return g; },
  bureau: (o, p) => { const g = OBJ.table(Object.assign({ largeur: 1.5 }, o), p); g.add(box(0.45, 0.6, 0.8, col(o.couleur, p.wood), 0.5, 0.3, 0)); g.add(box(0.03, 0.04, 0.3, p.metal, 0.5, 0.45, 0.41, true)); return g; },
  ordinateur: (o, p) => { const g = new THREE.Group(); g.add(box(0.6, 0.4, 0.05, "#2b2d36", 0, 0.32, 0)); const s = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.34), new THREE.MeshBasicMaterial({ map: textTex(o.texte || "", { bg: "#3a7bd5", fg: "#fff", border: false, w: 384, h: 240 }) })); s.position.set(0, 0.32, 0.027); g.add(s); g.add(box(0.06, 0.15, 0.06, "#2b2d36", 0, 0.08, -0.02)); g.add(box(0.3, 0.02, 0.2, "#2b2d36", 0, 0.01, 0)); return g; },
  ecran: (o, p) => { const g = new THREE.Group(); const w = 1.6 * (o.taille || 1); g.add(box(w, w * 0.6, 0.06, "#22232b", 0, 1.6, 0)); const s = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.92, w * 0.52), new THREE.MeshBasicMaterial({ map: textTex(o.texte || "", { bg: o.fond || "#1e3d6b", fg: "#fff", border: false, w: 512, h: 290 }) })); s.position.set(0, 1.6, 0.032); g.add(s); return g; },
  etagere: (o, p) => { const g = new THREE.Group(); const c = col(o.couleur, p.wood); g.add(box(1.4, 2, 0.05, c, 0, 1, -0.17)); for (const sx of [-1, 1]) g.add(box(0.05, 2, 0.4, c, sx * 0.68, 1, 0)); for (let i = 0; i < 4; i++) { g.add(box(1.35, 0.04, 0.38, c, 0, 0.1 + i * 0.6, 0, true)); for (let j = 0; j < 5; j++) { const hh = 0.18 + R() * 0.2; g.add(box(0.12 + R() * 0.08, hh, 0.22, p.cloth(i + j), -0.5 + j * 0.25, 0.12 + i * 0.6 + hh / 2, 0)); } } return g; },
  livres: (o, p) => { const g = new THREE.Group(); for (let i = 0; i < 5; i++) g.add(box(0.32 - i * 0.02, 0.06, 0.24, p.cloth(i), (R() - 0.5) * 0.04, 0.03 + i * 0.065, 0)); return g; },
  plante: (o, p) => { const g = new THREE.Group(); g.add(cyl(0.2, 0.15, 0.35, col(o.couleur, p.accent), 0, 0.175, 0)); for (let i = 0; i < 6; i++) { const b = ball(0.18, p.leaf, Math.cos(i) * 0.13, 0.55 + (i % 3) * 0.12, Math.sin(i) * 0.13); b.scale.set(1, 1.3, 1); g.add(b); } return g; },
  lampe: (o, p) => { const g = new THREE.Group(); g.add(cyl(0.02, 0.02, 1.5, p.dark, 0, 0.75, 0, 8)); g.add(cyl(0.18, 0.04, 0.04, p.dark, 0, 0.02, 0)); g.add(cyl(0.12, 0.25, 0.3, "#ffe6a0", 0, 1.55, 0)); return g; },
  lampadaire: (o, p) => { const g = new THREE.Group(); g.add(cyl(0.06, 0.08, 3.6, "#2b2d36", 0, 1.8, 0, 10)); g.add(box(0.7, 0.06, 0.06, "#2b2d36", 0.3, 3.55, 0)); const l = cyl(0.12, 0.2, 0.22, "#2b2d36", 0.6, 3.45, 0); g.add(l); g.add(M(new THREE.SphereGeometry(0.1, 12, 8), basic("#fff2b0"), 0.6, 3.33, 0, true)); return g; },
  horloge: (o, p) => { const g = new THREE.Group(); const f = cyl(0.3, 0.3, 0.06, "#fffaf0", 0, 0, 0); f.rotation.x = Math.PI / 2; g.add(f); g.add(box(0.03, 0.2, 0.02, INK, 0, 0.08, 0.04, true)); const m = box(0.03, 0.26, 0.02, INK, 0.08, 0.06, 0.045, true); m.rotation.z = -1.1; g.add(m); g.position.y = o.y === undefined ? 2.2 : 0; return g; },
  panneau: (o, p) => { const g = new THREE.Group(); const w = 1.6 * (o.taille || 1); const s = sign(o.texte || "", w, w * 0.4, { bg: o.fond, fg: o.encre }); s.position.y = 1.7; g.add(s); for (const sx of [-1, 1]) g.add(box(0.07, 1.6, 0.07, p.wood, sx * w * 0.38, 0.8, -0.04)); return g; },
  affiche: (o, p) => { const s = sign(o.texte || "", 0.9 * (o.taille || 1), 1.2 * (o.taille || 1), { bg: o.fond || "#f3e6c8", frame: p.accentDark }); s.position.y = o.y === undefined ? 1.7 : 0; return s; },
  tableau: (o, p) => { const s = sign(o.texte || "", 2.4 * (o.taille || 1), 1.3 * (o.taille || 1), { bg: o.fond || "#2f5a45", fg: "#f4f4ec", frame: p.wood }); s.position.y = o.y === undefined ? 1.6 : 0; return s; },
  bouteille: (o, p) => { const g = new THREE.Group(); const c = col(o.couleur, "#3fae6a"); g.add(cyl(0.06, 0.06, 0.22, c, 0, 0.11, 0)); g.add(cyl(0.025, 0.05, 0.08, c, 0, 0.26, 0)); g.add(cyl(0.025, 0.025, 0.03, "#d33", 0, 0.31, 0, 10, true)); g.add(cyl(0.061, 0.061, 0.08, "#fff", 0, 0.11, 0, 20, true)); return g; },
  tasse: (o, p) => { const g = new THREE.Group(); g.add(cyl(0.06, 0.05, 0.1, col(o.couleur, p.accent), 0, 0.05, 0)); const a = M(new THREE.TorusGeometry(0.035, 0.012, 8, 16), col(o.couleur, p.accent), 0.065, 0.055, 0); g.add(a); return g; },
  verre: (o, p) => cyl(0.05, 0.04, 0.14, col(o.couleur, "#bfe6ff"), 0, 0.07, 0),
  bocal: (o, p) => { const g = new THREE.Group(); g.add(M(new THREE.CylinderGeometry(0.16, 0.16, 0.36, 20), new THREE.MeshToonMaterial({ color: col(o.couleur, "#bfe6ff"), gradientMap: GRAD, transparent: true, opacity: 0.6 }), 0, 0.18, 0)); g.add(cyl(0.17, 0.17, 0.05, "#c9a227", 0, 0.38, 0)); return g; },
  sac: (o, p) => { const g = new THREE.Group(); const b = ball(0.28, col(o.couleur, "#c9a66b"), 0, 0.28, 0); b.scale.set(1, 1.15, 0.85); g.add(b); g.add(cyl(0.08, 0.12, 0.12, col(o.couleur, "#c9a66b"), 0, 0.6, 0)); if (o.texte) { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.2), new THREE.MeshBasicMaterial({ map: textTex(o.texte, { bg: "#c9a66b", border: false, w: 256, h: 170 }) })); s.position.set(0, 0.3, 0.245); g.add(s); } return g; },
  billets: (o, p) => { const g = new THREE.Group(); const n = o.nombre || 6; for (let i = 0; i < n; i++) { const b = box(0.32, 0.03, 0.15, "#6dbb6a", (R() - 0.5) * 0.05, 0.015 + i * 0.032, (R() - 0.5) * 0.04); b.rotation.y = (R() - 0.5) * 0.3; g.add(b); } return g; },
  pieces: (o, p) => { const g = new THREE.Group(); const n = o.nombre || 8; for (let i = 0; i < n; i++) g.add(cyl(0.07, 0.07, 0.02, "#f2c230", (i % 3) * 0.05 - 0.05, 0.01 + Math.floor(i / 3) * 0.022, (i % 2) * 0.05, 18)); return g; },
  coffre: (o, p) => { const g = new THREE.Group(); g.add(box(1, 1.1, 0.8, col(o.couleur, "#59606e"), 0, 0.55, 0)); const d = cyl(0.18, 0.18, 0.05, "#c9a227", 0.15, 0.6, 0.41); d.rotation.x = Math.PI / 2; g.add(d); g.add(box(0.05, 0.3, 0.05, "#c9a227", -0.3, 0.6, 0.42, true)); return g; },
  voiture: (o, p) => { const g = new THREE.Group(); const c = col(o.couleur, p.accent); g.add(box(3.2, 0.7, 1.6, c, 0, 0.6, 0)); g.add(box(1.8, 0.6, 1.5, c, -0.2, 1.2, 0)); g.add(box(1.6, 0.5, 1.52, "#cfe8ff", -0.2, 1.22, 0, true)); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const w = cyl(0.34, 0.34, 0.25, "#222", sx * 1.05, 0.34, sz * 0.75); w.rotation.x = Math.PI / 2; g.add(w); } g.add(box(0.1, 0.18, 0.4, "#fff6c0", 1.6, 0.7, 0.5, true)); g.add(box(0.1, 0.18, 0.4, "#fff6c0", 1.6, 0.7, -0.5, true)); return g; },
  velo: (o, p) => { const g = new THREE.Group(); for (const sx of [-1, 1]) { const w = M(new THREE.TorusGeometry(0.33, 0.03, 8, 24), "#222", sx * 0.55, 0.36, 0); g.add(w); } const f = box(1.1, 0.05, 0.05, col(o.couleur, p.accent), 0, 0.6, 0); g.add(f); g.add(box(0.05, 0.5, 0.05, col(o.couleur, p.accent), -0.15, 0.62, 0)); g.add(box(0.25, 0.05, 0.12, "#222", -0.15, 0.88, 0)); return g; },
  arbre: (o, p) => { const g = new THREE.Group(); const s = o.taille || 1; g.add(cyl(0.15 * s, 0.22 * s, 2 * s, "#7a5232", 0, s, 0)); for (let i = 0; i < 4; i++) g.add(ball((0.8 - i * 0.08) * s, i % 2 ? p.leaf : p.grass, Math.cos(i * 2) * 0.4 * s, (2.2 + i * 0.35) * s, Math.sin(i * 2) * 0.3 * s)); return g; },
  sapin: (o, p) => { const g = new THREE.Group(); const s = o.taille || 1; g.add(cyl(0.12 * s, 0.15 * s, 0.8 * s, "#7a5232", 0, 0.4 * s, 0)); for (let i = 0; i < 3; i++) g.add(cyl(0, (1 - i * 0.25) * s, 1.2 * s, p.leaf, 0, (1.2 + i * 0.7) * s, 0)); return g; },
  palmier: (o, p) => { const g = new THREE.Group(); const s = o.taille || 1; for (let i = 0; i < 6; i++) { const seg = cyl(0.13 * s, 0.16 * s, 0.6 * s, "#9b7445", Math.sin(i * 0.3) * 0.15 * s, (0.3 + i * 0.58) * s, 0); g.add(seg); } for (let i = 0; i < 7; i++) { const l = box(1.8 * s, 0.05, 0.35 * s, "#3e9a48", 0, 3.6 * s, 0); l.geometry.translate(0.9 * s, 0, 0); l.rotation.y = i * 0.9; l.rotation.z = -0.45; g.add(l); } return g; },
  cactus: (o, p) => { const g = new THREE.Group(); const c = col(o.couleur, "#4f9a52"); g.add(cyl(0.22, 0.25, 2.2, c, 0, 1.1, 0)); g.add(ball(0.22, c, 0, 2.2, 0)); g.add(cyl(0.14, 0.14, 0.8, c, 0.45, 1.5, 0)); g.add(box(0.4, 0.2, 0.2, c, 0.25, 1.1, 0, true)); return g; },
  rocher: (o, p) => { const b = M(new THREE.DodecahedronGeometry(0.6 * (o.taille || 1)), col(o.couleur, "#8c8a85")); b.position.y = 0.3 * (o.taille || 1); b.scale.y = 0.7; return b; },
  barriere: (o, p) => { const g = new THREE.Group(); const L = o.longueur || 4; for (let i = 0; i <= L / 0.8; i++) g.add(box(0.08, 1, 0.08, col(o.couleur, "#f2efe6"), -L / 2 + i * 0.8, 0.5, 0)); g.add(box(L, 0.08, 0.05, col(o.couleur, "#f2efe6"), 0, 0.75, 0)); g.add(box(L, 0.08, 0.05, col(o.couleur, "#f2efe6"), 0, 0.4, 0)); return g; },
  bateau: (o, p) => { const g = new THREE.Group(); const s = o.taille || 1; const c = col(o.couleur, p.accent); const h = box(3 * s, 0.7 * s, 1.2 * s, c, 0, 0.35 * s, 0); g.add(h); g.add(box(2.8 * s, 0.08, 1.1 * s, p.wood, 0, 0.72 * s, 0, true)); g.add(cyl(0.05, 0.05, 2.6 * s, p.wood, 0, 2 * s, 0, 8)); const v = M(new THREE.PlaneGeometry(1.4 * s, 1.8 * s), new THREE.MeshToonMaterial({ color: 0xfafafa, side: THREE.DoubleSide, gradientMap: GRAD }), 0.75 * s, 2.1 * s, 0); g.add(v); return g; },
  avion: (o, p) => { const g = new THREE.Group(); const s = o.taille || 1; const c = col(o.couleur, "#f4f4f4"); const f = cyl(0.35 * s, 0.25 * s, 5 * s, c, 0, 1.2 * s, 0); f.rotation.z = Math.PI / 2; g.add(f); const n = ball(0.35 * s, c, 2.5 * s, 1.2 * s, 0); g.add(n); g.add(box(1.2 * s, 0.08 * s, 5 * s, c, 0, 1.15 * s, 0)); g.add(box(0.8 * s, 1 * s, 0.08 * s, col(o.accent, p.accent), -2.3 * s, 1.75 * s, 0)); g.add(box(0.6 * s, 0.06 * s, 1.8 * s, c, -2.3 * s, 1.3 * s, 0)); for (let i = 0; i < 5; i++) g.add(ball(0.07 * s, "#5aa0e0", 1.4 * s - i * 0.6 * s, 1.35 * s, 0.33 * s, true)); return g; },
  telephone: (o, p) => { const g = new THREE.Group(); g.add(box(0.09, 0.17, 0.015, "#222", 0, 0.085, 0)); const s = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.15), new THREE.MeshBasicMaterial({ map: textTex(o.texte || "", { bg: "#4aa3ff", fg: "#fff", border: false, w: 128, h: 240 }) })); s.position.set(0, 0.085, 0.009); g.add(s); return g; },
  boite: (o, p) => { const g = new THREE.Group(); const w = o.largeur || 0.6, h = o.hauteur || 0.5, d = o.profondeur || 0.5; g.add(box(w, h, d, col(o.couleur, p.prop), 0, h / 2, 0)); if (o.texte) { const s = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.9, Math.min(h * 0.7, w * 0.4)), new THREE.MeshBasicMaterial({ map: textTex(o.texte, { bg: "#" + col(o.fond, p.paper).getHexString(), w: 384, h: 170 }) })); s.position.set(0, h / 2, d / 2 + 0.003); g.add(s); } return g; },
  cloche: (o, p) => { const g = new THREE.Group(); const b = M(new THREE.CylinderGeometry(0.12, 0.38, 0.55, 24, 1, true), new THREE.MeshToonMaterial({ color: col(o.couleur, "#e2b53b"), gradientMap: GRAD, side: THREE.DoubleSide }), 0, 1.9, 0); g.add(b); g.add(ball(0.13, col(o.couleur, "#e2b53b"), 0, 2.17, 0)); g.add(ball(0.08, "#7a5c16", 0, 1.6, 0)); return g; },
  miroir: (o, p) => { const g = new THREE.Group(); g.add(box(0.9, 1.6, 0.06, p.wood, 0, 1.3, 0)); g.add(M(new THREE.PlaneGeometry(0.78, 1.46), basic("#cfe6f5"), 0, 1.3, 0.035, true)); g.add(M(new THREE.PlaneGeometry(0.1, 1.2), basic("#ffffff"), -0.2, 1.35, 0.037, true)); return g; },
  lit: (o, p) => { const g = new THREE.Group(); g.add(box(1.2, 0.4, 2.1, p.wood, 0, 0.2, 0)); g.add(box(1.15, 0.2, 2, "#fff", 0, 0.5, 0)); g.add(box(1.15, 0.12, 1.3, col(o.couleur, p.accent), 0, 0.62, 0.35)); g.add(box(0.7, 0.14, 0.35, "#fff", 0, 0.66, -0.75)); g.add(box(1.2, 0.9, 0.08, p.wood, 0, 0.45, -1.05)); return g; },
  canape: (o, p) => { const g = new THREE.Group(); const c = col(o.couleur, p.accent); g.add(box(2, 0.45, 0.9, c, 0, 0.3, 0)); g.add(box(2, 0.6, 0.25, c, 0, 0.75, -0.35)); for (const sx of [-1, 1]) g.add(box(0.22, 0.65, 0.9, c, sx * 0.95, 0.45, 0)); return g; },
  comptoir: (o, p) => { const g = new THREE.Group(); const w = o.largeur || 2.4; g.add(box(w, 1, 0.7, col(o.couleur, p.wood), 0, 0.5, 0)); g.add(box(w + 0.1, 0.06, 0.8, p.trim, 0, 1.03, 0)); if (o.texte) { const s = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.6, 0.35), new THREE.MeshBasicMaterial({ map: textTex(o.texte, { w: 512, h: 150 }) })); s.position.set(0, 0.55, 0.355); g.add(s); } return g; },
  caisse_enregistreuse: (o, p) => { const g = new THREE.Group(); g.add(box(0.45, 0.25, 0.4, "#59606e", 0, 0.125, 0)); const sc = box(0.3, 0.16, 0.04, "#2b2d36", 0, 0.35, -0.1); sc.rotation.x = -0.4; g.add(sc); return g; },
  frigo: (o, p) => { const g = new THREE.Group(); g.add(box(0.8, 1.9, 0.7, col(o.couleur, "#eef1f4"), 0, 0.95, 0)); g.add(box(0.04, 0.4, 0.05, p.metal, 0.3, 1.3, 0.37, true)); g.add(box(0.78, 0.02, 0.02, "#9aa", 0, 1.1, 0.355, true)); return g; },
  maison: (o, p) => { const g = new THREE.Group(); const w = o.largeur || 4, h = o.hauteur || 3.2; const c = col(o.couleur, p.wall); g.add(box(w, h, 3, c, 0, h / 2, 0)); const roof = M(new THREE.ConeGeometry(w * 0.78, 1.4, 4), col(o.toit, p.accentDark), 0, h + 0.7, 0); roof.rotation.y = Math.PI / 4; roof.scale.z = 3 / w; g.add(roof); g.add(box(0.9, 1.9, 0.08, p.wood, 0, 0.95, 1.52)); for (const sx of [-1, 1]) { g.add(box(0.8, 0.8, 0.06, "#bfe0ff", sx * w * 0.3, h * 0.62, 1.52)); g.add(box(0.95, 0.08, 0.1, p.trim, sx * w * 0.3, h * 0.62 - 0.45, 1.54, true)); } if (o.texte) { const s = sign(o.texte, w * 0.6, 0.55, { bg: "#" + p.paper.getHexString(), frame: p.dark }); s.position.set(0, h * 0.92, 1.56); g.add(s); } return g; },
  etal: (o, p) => { const g = new THREE.Group(); const c = col(o.couleur, p.accent); g.add(box(2, 0.9, 0.9, p.wood, 0, 0.45, 0)); for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.06, 2.3, 0.06, p.wood, sx * 0.95, 1.15, sz * 0.42)); const t = box(2.3, 0.08, 1.3, c, 0, 2.3, 0.05); t.rotation.x = 0.18; g.add(t); for (let i = 0; i < 6; i++) g.add(ball(0.1, [0xff8a2a, 0xf2d02b, 0xd8362b, 0x7bc043][i % 4], -0.7 + i * 0.28, 0.98, 0.1)); return g; },
  panier: (o, p) => { const g = new THREE.Group(); g.add(cyl(0.3, 0.22, 0.25, "#b8874a", 0, 0.125, 0)); for (let i = 0; i < 5; i++) g.add(ball(0.09, col(o.couleur, [0xff8a2a, 0xf2d02b, 0xd8362b][i % 3]), (i - 2) * 0.1, 0.28, (i % 2) * 0.08 - 0.04)); return g; },
  puits: (o, p) => { const g = new THREE.Group(); g.add(cyl(0.8, 0.8, 0.8, "#9a958c", 0, 0.4, 0)); for (const sx of [-1, 1]) g.add(box(0.1, 1.6, 0.1, p.wood, sx * 0.75, 1.2, 0)); const r = M(new THREE.ConeGeometry(1.1, 0.6, 4), p.accentDark, 0, 2.2, 0); r.rotation.y = Math.PI / 4; g.add(r); return g; },
  trophee: (o, p) => { const g = new THREE.Group(); g.add(box(0.3, 0.12, 0.3, "#5a3d2b", 0, 0.06, 0)); g.add(cyl(0.04, 0.04, 0.15, "#e2b53b", 0, 0.2, 0)); g.add(cyl(0.18, 0.06, 0.25, "#e2b53b", 0, 0.4, 0)); return g; },
  journal: (o, p) => { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.42 * (o.taille || 1), 0.56 * (o.taille || 1)), new THREE.MeshBasicMaterial({ map: textTex(o.texte || "JOURNAL", { bg: "#efe9da", w: 384, h: 512 }) })); s.position.y = 1.2; return s; },
  ticket: (o, p) => { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.5 * (o.taille || 1), 0.25 * (o.taille || 1)), new THREE.MeshBasicMaterial({ map: textTex(o.texte || "TICKET", { bg: "#ffd23f", w: 384, h: 192 }), side: THREE.DoubleSide })); s.position.y = 1.2; return s; },
  carte: (o, p) => { const g = new THREE.Group(); g.add(box(1.4, 1, 0.03, "#e8d9b0", 0, 1.5, 0)); g.add(box(0.5, 0.3, 0.032, "#8fbf6a", -0.2, 1.6, 0.002, true)); g.add(box(0.3, 0.4, 0.032, "#8fbf6a", 0.35, 1.4, 0.002, true)); g.add(ball(0.05, "#d33", 0.3, 1.5, 0.03, true)); return g; },
  drapeau: (o, p) => { const g = new THREE.Group(); g.add(cyl(0.04, 0.04, 3, "#ddd", 0, 1.5, 0, 8)); const cs = (o.couleurs || ["#2a5bd7", "#ffffff", "#e23b3b"]); const f = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: canvasTex(192, 128, (c, w, h) => cs.forEach((cc, i) => { c.fillStyle = cc; if (o.horizontal) c.fillRect(0, i * h / cs.length, w, h / cs.length); else c.fillRect(i * w / cs.length, 0, w / cs.length, h); })) })); f.position.set(0.62, 2.6, 0); g.add(f); return g; },
  fusee: (o, p) => { const g = new THREE.Group(); const s = o.taille || 1; g.add(cyl(0.4 * s, 0.4 * s, 2.4 * s, col(o.couleur, "#f4f4f4"), 0, 1.6 * s, 0)); g.add(M(new THREE.ConeGeometry(0.4 * s, 0.9 * s, 20), p.accent, 0, 3.25 * s, 0)); for (let i = 0; i < 3; i++) { const f = box(0.08, 0.7 * s, 0.6 * s, p.accent, Math.cos(i * 2.1) * 0.42 * s, 0.6 * s, Math.sin(i * 2.1) * 0.42 * s); f.rotation.y = -i * 2.1; g.add(f); } return g; },
  cage: (o, p) => { const g = new THREE.Group(); for (let i = 0; i < 9; i++) g.add(box(0.04, 2.4, 0.04, "#4a4d55", -1.6 + i * 0.4, 1.2, 0, true)); g.add(box(3.4, 0.1, 0.1, "#4a4d55", 0, 2.4, 0)); g.add(box(3.4, 0.1, 0.1, "#4a4d55", 0, 0.05, 0)); return g; },
  machine_a_sous: (o, p) => { const g = new THREE.Group(); g.add(box(0.8, 1.6, 0.6, col(o.couleur, "#d33a3a"), 0, 0.8, 0)); const s = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.35), new THREE.MeshBasicMaterial({ map: textTex(o.texte || "7 7 7", { bg: "#fff", w: 384, h: 220 }) })); s.position.set(0, 1.15, 0.305); g.add(s); g.add(cyl(0.03, 0.03, 0.5, "#aaa", 0.48, 1.2, 0, 8)); g.add(ball(0.07, "#d33", 0.48, 1.47, 0)); return g; },
  personne_fond: (o, p) => { const g = new THREE.Group(); g.add(cyl(0.18, 0.2, 0.6, col(o.couleur, p.cloth(Math.floor(R() * 5))), 0, 0.95, 0)); g.add(ball(0.2, "#f6f1e8", 0, 1.45, 0)); for (const sx of [-1, 1]) g.add(cyl(0.02, 0.02, 0.65, INK, sx * 0.07, 0.33, 0, 6, true)); return g; },
};
const OBJ_ALIAS = { voiture_rouge: "voiture", livre: "livres", argent: "billets", piece: "pieces", monnaie: "pieces", affichage: "affiche", pancarte: "panneau", enseigne: "panneau", tableau_noir: "tableau", ecran_tv: "ecran", television: "ecran", tv: "ecran", smartphone: "telephone", plante_verte: "plante", fleur: "plante", baril: "tonneau", bidon: "tonneau", camion: "voiture", taxi: "voiture", moto: "velo", coffre_fort: "coffre", bateau_peche: "bateau", pirogue: "bateau", jet: "avion", chaise_bureau: "chaise", banc: "table", poster: "affiche", lettre: "journal", document: "journal", contrat: "journal", billet_loterie: "ticket" };
function makeObj(o, p) {
  let t = String(o.type || "boite").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[\s-]+/g, "_");
  t = OBJ_ALIAS[t] || t;
  if (!OBJ[t]) { avert("Objet inconnu « " + o.type + " » : remplacé par une boîte"); t = "boite"; if (!o.texte) o = Object.assign({ texte: String(o.type || "").toUpperCase() }, o); }
  const g = OBJ[t](o, p);
  const wrap = new THREE.Group(); wrap.add(g);
  const s = o.taille && !["arbre", "sapin", "palmier", "bateau", "avion", "fusee", "rocher", "panneau", "affiche", "tableau", "ecran", "journal", "ticket"].includes(t) ? o.taille : 1;
  wrap.scale.setScalar(s); wrap.position.set(o.x || 0, o.y || 0, o.z || 0); wrap.rotation.y = (o.rot || 0) * Math.PI / 180;
  return wrap;
}

/* ------------------------------------------------------------------ décors */
const LIGHTS = {
  jour: { sky: null, hemi: [0xffffff, 0x8a8f9a, 0.75], sun: [0xfff3df, 0.6], fog: 0.012, sat: 1 },
  coucher: { sky: "#f6a66b", hemi: [0xffd9b0, 0x6a5a7a, 0.75], sun: [0xffb070, 0.7], fog: 0.016 },
  nuit: { sky: "#1c2348", hemi: [0xc8d2ff, 0x2a2a40, 0.85], sun: [0xbfcaff, 0.35], fog: 0.02 },
  interieur: { sky: null, hemi: [0xfff4e6, 0x7a7068, 0.8], sun: [0xfff0d8, 0.45], fog: 0.0 },
  orage: { sky: "#47506a", hemi: [0xb8c4e0, 0x3a3f55, 0.8], sun: [0xc8d4ff, 0.4], fog: 0.03 },
};
const LALIAS = { day: "jour", golden: "coucher", soir: "coucher", night: "nuit", interior: "interieur", storm: "orage", matin: "jour" };
function ground(g, w, d, mat) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; g.add(m); return m; }
function backdrop(g, color, r) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 60, 32, 1, true, Math.PI * 0.5, Math.PI), new THREE.MeshBasicMaterial({ color, side: THREE.BackSide })); m.position.y = 20; m.rotation.y = Math.PI; g.add(m); return m; }
function hills(g, p, r) { for (let i = 0; i < 9; i++) { const a = -Math.PI * 0.85 + i * 0.21 * Math.PI; const h = M(new THREE.SphereGeometry(6 + R() * 4, 18, 10), hsl(105 + (i % 3) * 12, 0.35, 0.45 + R() * 0.08), Math.sin(a) * r, -2.5, -Math.cos(a) * r, true); h.scale.y = 0.55; g.add(h); } }
function clouds(g, n) { for (let i = 0; i < n; i++) { const c = new THREE.Group(); for (let j = 0; j < 4; j++) c.add(M(new THREE.SphereGeometry(1 + R(), 12, 8), basic("#ffffff"), j * 1.3, R() * 0.4, 0, true)); c.position.set(-20 + R() * 40, 14 + R() * 5, -30 - R() * 8); g.add(c); } }
const DECORS = {
  rue(g, sc, p) {
    ground(g, 60, 40, texMat(checkerTex(p.floor, p.floor2, 8), 12, 8));
    const road = ground(g, 60, 5, toon(hsl(p.h, 0.06, 0.38))); road.position.set(0, 0.01, 4.5);
    for (let i = -6; i <= 6; i++) { const l = ground(g, 1.2, 0.18, basic("#f0eee6")); l.position.set(i * 3, 0.02, 4.5); }
    const names = sc.enseignes || [];
    for (let i = -3; i <= 3; i++) { const o = { largeur: 4.2, hauteur: 3 + ((i + 5) % 3) * 0.7, couleur: i % 2 ? p.wall : p.wall2, toit: i % 3 ? p.accentDark : p.dark, texte: undefined }; const h = OBJ.maison(o, p); h.position.set(i * 4.6, 0, -6); g.add(h); }
    if (names.length) { names.slice(0, 3).forEach((t, k) => { const h = g.children.find((c) => Math.abs(c.position.x - (k - 1) * 4.6) < 0.1 && c.position.z === -6); if (h) { const s = sign(t, 2.6, 0.55, { bg: "#" + p.paper.getHexString(), frame: p.dark }); s.position.set(0, 3.1, 1.56); h.add(s); } }); }
    for (const x of [-7, 7]) { const l = OBJ.lampadaire({}, p); l.position.set(x, 0, -3.5); g.add(l); }
    for (const x of [-10, 11]) { const t = OBJ.arbre({}, p); t.position.set(x, 0, -3); g.add(t); }
    backdrop(g, p.sky, 40); clouds(g, 5);
  },
  piece(g, sc, p) {
    const W = sc.largeur || 9, D = sc.profondeur || 7, Hh = 3.4;
    ground(g, W, D, texMat(sc.sol === "bois" ? plankTex(p.woodL, 8) : checkerTex(p.floor, p.floor2, 6), sc.sol === "bois" ? 2 : W / 1.5, sc.sol === "bois" ? 2 : D / 1.5)).position.z = 0;
    const wm = sc.mur === "brique" ? texMat(brickTex(p.wall), 3, 1.5) : toon(p.wall);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(W, Hh), wm); back.position.set(0, Hh / 2, -D / 2); g.add(back);
    for (const sx of [-1, 1]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(D, Hh), toon(p.wall2)); s.position.set(sx * W / 2, Hh / 2, 0); s.rotation.y = -sx * Math.PI / 2; g.add(s); }
    g.add(box(W, 0.14, 0.04, p.trim, 0, 0.07, -D / 2 + 0.02, true));
    const win = sign("", 1.6, 1.2, { bg: "#cfe8ff", frame: p.trim }); win.position.set(W * 0.22, 1.9, -D / 2 + 0.03); g.add(win);
    g.add(box(0.05, 1.2, 0.03, p.trim, W * 0.22, 1.9, -D / 2 + 0.07, true));
    const patch = ground(g, 1.8, 1.4, new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.35, depthWrite: false })); patch.position.set(W * 0.22, 0.015, -D / 2 + 1.6);
    g.add(box(1, 2.1, 0.06, p.wood, -W * 0.3, 1.05, -D / 2 + 0.03));
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), toon(p.trim)); ceil.rotation.x = Math.PI / 2; ceil.position.y = Hh; g.add(ceil);
    { const lp = M(new THREE.CircleGeometry(0.24, 20), basic("#fff3cc"), 0, Hh - 0.02, -0.5, true); lp.rotation.x = Math.PI / 2; g.add(lp); }
    const th = (sc.theme || "bureau").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    const put = (type, x, z, o) => { const m = makeObj(Object.assign({ type, x, z }, o || {}), p); g.add(m); return m; };
    const BW = -D / 2 + 0.35;
    const THEMES = {
      bureau: () => { put("bureau", -2.2, -1.6); put("ordinateur", -2.4, -1.6, { y: 0.79 }); put("chaise", -2.2, -0.9, { rot: 180 }); put("etagere", 2.8, BW + 0.1); put("plante", 3.8, -1.2); put("horloge", -1, BW - 0.3); put("affiche", 1.2, BW - 0.3, { texte: sc.affiche || "OBJECTIFS" }); },
      cuisine: () => { put("comptoir", -1.5, BW + 0.2, { largeur: 3 }); put("frigo", 2.2, BW + 0.2); put("table", 0.8, 0.2); put("tasse", 0.6, 0.2, { y: 0.79 }); put("chaise", 0.8, 0.9, { rot: 180 }); put("horloge", 0, BW - 0.3); },
      salon: () => { put("canape", -1.5, BW + 0.6); put("lampe", -3.2, BW + 0.4); put("tableau", 1.6, BW - 0.33, { texte: sc.affiche || "", taille: 0.6 }); put("plante", 3.4, -1.5); put("table", -1.5, -0.6, { largeur: 1.1 }); },
      classe: () => { put("tableau", 0, BW - 0.33, { texte: sc.affiche || "LEÇON DU JOUR" }); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { put("table", -2.5 + i * 2.5, -0.5 + j * 1.8, { largeur: 1.1 }); put("chaise", -2.5 + i * 2.5, 0.2 + j * 1.8, { rot: 180 }); } },
      labo: () => { put("comptoir", -1.6, BW + 0.2, { largeur: 3.2, couleur: "#dfe4ea" }); for (let i = 0; i < 4; i++) put("bocal", -2.8 + i * 0.6, BW + 0.2, { y: 1.06, couleur: ["#9be29b", "#9bd0ff", "#ffd29b", "#e29bd8"][i] }); put("tableau", 2.2, BW - 0.33, { texte: sc.affiche || "E = mc²", fond: "#f4f4ec", taille: 0.7 }); put("etagere", 3.6, -1); },
      magasin: () => { for (let i = 0; i < 3; i++) put("etagere", -3 + i * 1.6, BW + 0.1); put("comptoir", 2.4, -0.8, { largeur: 2, texte: sc.affiche || "CAISSE" }); put("caisse_enregistreuse", 2.4, -0.8, { y: 1.06 }); put("carton", 3.6, 0.6); },
      tribunal: () => { put("comptoir", 0, BW + 0.6, { largeur: 3.4, couleur: p.wood, texte: "TRIBUNAL" }); put("drapeau", -3, BW + 0.3); put("horloge", 2.5, BW - 0.3); put("table", -2, 1, { largeur: 1.4 }); put("table", 2, 1, { largeur: 1.4 }); },
      prison: () => { put("cage", 0, -0.5); put("lit", -2.8, -2); put("tonneau", 3, -2); },
      casino: () => { put("table", -1.5, -0.5, { couleur: "#1f7a4a", largeur: 2 }); put("machine_a_sous", 2.2, BW + 0.3); put("machine_a_sous", 3.2, BW + 0.3, { couleur: "#3a6fd3" }); put("pieces", -1.5, -0.5, { y: 0.79 }); },
      banque: () => { put("comptoir", -1, BW + 0.8, { largeur: 4, texte: sc.affiche || "BANQUE" }); put("coffre", 3.2, BW + 0.3); put("billets", -1, BW + 0.8, { y: 1.06 }); },
      chambre: () => { put("lit", -2, -1.5); put("lampe", -3.4, BW + 0.3); put("miroir", 2.5, BW + 0.04); },
      vide: () => {},
    };
    (THEMES[th] || (avert("Thème de pièce inconnu : " + sc.theme), THEMES.bureau))();
  },
  campagne(g, sc, p) { ground(g, 80, 60, toon(p.grass)); hills(g, p, 30); backdrop(g, p.sky, 42); clouds(g, 6); const f = OBJ.maison({ largeur: 4, couleur: p.wall, texte: sc.enseigne }, p); f.position.set(-5, 0, -8); g.add(f); const b = OBJ.barriere({ longueur: 10 }, p); b.position.set(3, 0, -4); g.add(b); for (let i = 0; i < 6; i++) { const t = OBJ.arbre({ taille: 0.8 + R() * 0.5 }, p); t.position.set(-14 + i * 5.5, 0, -12 - R() * 4); g.add(t); } },
  farwest(g, sc, p) { ground(g, 80, 60, toon(hsl(34, 0.5, 0.66))); backdrop(g, hsl(30, 0.6, 0.78), 42); for (let i = 0; i < 4; i++) { const m = box(6 + R() * 4, 4 + R() * 3, 5, hsl(18, 0.45, 0.5), -18 + i * 12, 2.5, -26, true); g.add(m); } const s = OBJ.maison({ largeur: 6, hauteur: 4, couleur: p.wood, texte: sc.enseigne || "SALOON" }, p); s.position.set(0, 0, -7); g.add(s); for (const x of [-6, 7]) { const c = OBJ.cactus({}, p); c.position.set(x, 0, -4); g.add(c); } const t = OBJ.tonneau({}, p); t.position.set(3.4, 0, -4.8); g.add(t); },
  port(g, sc, p) { const w = ground(g, 120, 60, toon(hsl(200, 0.55, 0.5))); w.position.set(0, -0.2, -32); ground(g, 30, 8, texMat(plankTex(p.woodL, 8), 4, 1)).position.set(0, 0, 1); for (let i = 0; i < 2; i++) { const b = OBJ.bateau({ taille: 1.4 }, p); b.position.set(-6 + i * 9, -0.25, -6 - i * 3); g.add(b); } const c = OBJ.caisse({}, p); c.position.set(-3, 0, -1.5); g.add(c); const c2 = OBJ.tonneau({}, p); c2.position.set(-2.2, 0, -1.8); g.add(c2); backdrop(g, p.sky, 42); clouds(g, 5); const ph = cyl(0.8, 1.1, 7, "#f2f2f2", 14, 3.5, -22); g.add(ph); g.add(cyl(0.9, 0.9, 1, "#d33", 14, 7.4, -22)); },
  marche(g, sc, p) { ground(g, 60, 40, toon(hsl(16, 0.45, 0.55))); backdrop(g, p.sky, 40); for (let i = 0; i < 5; i++) { const e = OBJ.etal({ couleur: [0xe8b23a, 0xd8432b, 0x2a9d8f, 0x7b4bc4, 0x3a7bd5][i] }, p); e.position.set(-8 + i * 4, 0, -4.5 - (i % 2) * 1.2); g.add(e); } for (let i = 0; i < 6; i++) { const pn = OBJ.panier({}, p); pn.position.set(-6 + i * 2.3, 0, -2.6); g.add(pn); } for (const x of [-12, 12]) { const t = OBJ.palmier({}, p); t.position.set(x, 0, -6); g.add(t); } for (let i = 0; i < 6; i++) { const f = OBJ.personne_fond({}, p); f.position.set(-9 + i * 3.4, 0, -7.5); g.add(f); } },
  plage(g, sc, p) { ground(g, 80, 30, toon(hsl(44, 0.6, 0.78))).position.z = 2; const w = ground(g, 120, 60, toon(hsl(192, 0.6, 0.55))); w.position.set(0, -0.05, -40); backdrop(g, hsl(200, 0.65, 0.8), 45); clouds(g, 4); for (const x of [-7, 8]) { const t = OBJ.palmier({}, p); t.position.set(x, 0, -4); g.add(t); } },
  studio(g, sc, p) { const m = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), toon(p.floor)); m.rotation.x = -Math.PI / 2; g.add(m); backdrop(g, p.wall, 14); const ring = M(new THREE.TorusGeometry(3.2, 0.12, 10, 48), basic("#" + p.accent.getHexString()), 0, 3.5, -10, true); g.add(ring); },
  espace(g, sc, p) { backdrop(g, "#0d1030", 40); const st = canvasTex(512, 512, (c, w, h) => { c.fillStyle = "#0d1030"; c.fillRect(0, 0, w, h); c.fillStyle = "#fff"; for (let i = 0; i < 200; i++) c.fillRect(R() * w, R() * h, 2, 2); }); g.children[g.children.length - 1].material = new THREE.MeshBasicMaterial({ map: st, side: THREE.BackSide }); ground(g, 60, 40, toon("#8a8a96")); g.add(M(new THREE.SphereGeometry(5, 32, 20), toon(p.accent), 10, 9, -30, true)); },
};
const DALIAS = { ville: "rue", interieur: "piece", bureau: "piece", maison: "piece", salle: "piece", campagne_africaine: "campagne", village: "campagne", ferme: "campagne", desert: "farwest", western: "farwest", mer: "port", quai: "port", marche_africain: "marche", ville_nuit: "rue", fond: "studio", vide: "studio", galaxie: "espace" };

/* ------------------------------------------------------------------ personnages */
const EXPR = {
  neutre: { b: 0, by: 0, e: 1, m: "line" }, content: { b: -0.1, by: 0.01, e: 1, m: "smile" }, sourire: { b: -0.15, by: 0.015, e: 1, m: "big" },
  rire: { b: -0.2, by: 0.02, e: 0.25, m: "big" }, surpris: { b: -0.05, by: 0.035, e: 1.35, m: "o" }, choque: { b: -0.1, by: 0.05, e: 1.6, m: "o" },
  inquiet: { b: -0.4, by: 0.02, e: 1.1, m: "frown" }, triste: { b: -0.45, by: 0, e: 0.85, m: "frown" }, colere: { b: 0.5, by: -0.012, e: 0.85, m: "teeth" },
  malin: { b: 0.28, by: 0, e: 0.6, m: "smirk" }, perplexe: { b: 0.2, by: 0.01, e: 1, m: "smirk", asym: true }, pense: { b: -0.15, by: 0.02, e: 0.8, m: "line" },
  determine: { b: 0.35, by: -0.006, e: 0.8, m: "line" }, endormi: { b: 0, by: -0.01, e: 0.12, m: "line" }, peur: { b: -0.5, by: 0.04, e: 1.5, m: "teeth" },
};
const EALIAS = { surprise: "surpris", choc: "choque", heureux: "content", joie: "sourire", fache: "colere", enerve: "colere", reflechit: "pense", reflexion: "pense", sceptique: "perplexe", confus: "perplexe", fier: "malin", ruse: "malin", effraye: "peur", panique: "peur", decide: "determine", fatigue: "endormi" };
// angles [rotation z bras droit (vers -x), rotation x (avant), idem bras gauche]
const POSE = {
  repos: [0.12, 0, 0.12, 0], salut: [2.6, 0, 0.12, 0], pointer: [1.45, -0.35, 0.12, 0], brasleves: [2.7, 0, 2.7, 0], haussement: [0.75, -0.5, 0.75, -0.5],
  hanches: [0.75, 0.25, 0.75, 0.25], penser: [0.35, -2.2, 0.12, 0], croises: [-0.55, -1.25, -0.55, -1.25], tendre: [0.3, -1.45, 0.12, 0], applaudir: [-0.3, -1.3, -0.3, -1.3],
  tenir: [0.2, -1.0, 0.12, 0], paume: [0.5, -0.3, 0.5, -0.3], deuxmains: [0.3, -1.4, 0.3, -1.4], desespoir: [0.4, -2.6, 0.4, -2.6],
};
const PALIAS = { idle: "repos", wave: "salut", point: "pointer", armsup: "brasleves", bras_leves: "brasleves", leve: "brasleves", shrug: "haussement", mains_hanches: "hanches", think: "penser", reflechir: "penser", bras_croises: "croises", clap: "applaudir", montrer: "pointer", presenter: "paume", facepalm: "desespoir" };
const SKIN = ["#f6f1e8", "#f3ece0", "#efe7da", "#f8f4ec"];
function buildChar(id, L) {
  const h = L.taille || (L.role === "enfant" ? 1.2 : L.role === "ancien" ? 1.6 : 1.7);
  const g = new THREE.Group(), u = h / 1.7;
  const legL = (L.role === "enfant" ? 0.5 : 0.62) * u, bodyH = 0.5 * u, bodyW = (L.corpulence || 1) * 0.17 * u, headR = (L.role === "enfant" ? 0.27 : 0.235) * u;
  const top = col(L.haut, hsl(R() * 360, 0.55, 0.52)), bot = col(L.bas, hsl(220, 0.25, 0.3)), skin = col(L.peau, SKIN[Math.floor(R() * SKIN.length)]);
  const body = new THREE.Group(); body.position.y = legL; g.add(body);
  const tenue = (L.tenue || "tshirt").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  // corps : gélule
  const torso = M(new THREE.CylinderGeometry(bodyW, bodyW * 1.08, bodyH, 20), top, 0, bodyH / 2 + 0.05 * u, 0); body.add(torso);
  body.add(M(new THREE.SphereGeometry(bodyW, 20, 12), top, 0, bodyH + 0.05 * u, 0, true));
  body.add(M(new THREE.CylinderGeometry(bodyW * 1.08, bodyW * 1.05, 0.14 * u, 20), bot, 0, 0.02 * u, 0));
  const front = bodyW * 1.02;
  if (tenue === "gilet" || tenue === "costume" || tenue === "veste") { const vc = col(L.accent, top.clone().multiplyScalar(0.62)); for (const sx of [-1, 1]) { const v = box(bodyW * 0.75, bodyH * 0.92, 0.03, vc, sx * bodyW * 0.45, bodyH * 0.5 + 0.05 * u, front * 0.92); v.rotation.y = sx * 0.35; body.add(v); } }
  if (tenue === "costume" || tenue === "cravate" || L.cravate) { body.add(box(0.05 * u, bodyH * 0.6, 0.02, col(L.couleur_cravate, "#c0392b"), 0, bodyH * 0.6, front + 0.01)); }
  if (tenue === "tablier") body.add(box(bodyW * 1.5, bodyH * 0.9, 0.02, "#f7f5ef", 0, bodyH * 0.45, front + 0.005));
  if (tenue === "blouse") { const b = M(new THREE.CylinderGeometry(bodyW * 1.12, bodyW * 1.35, bodyH * 1.2, 20), "#f7f7f2", 0, bodyH * 0.45, 0); body.add(b); }
  if (tenue === "robe") body.add(M(new THREE.ConeGeometry(bodyW * 2, bodyH * 0.9, 20), top, 0, 0.1 * u, 0));
  if (tenue === "uniforme") { body.add(box(bodyW * 2.1, 0.05 * u, bodyW * 2.1, "#2b2b2b", 0, 0.15 * u, 0, true)); for (let i = 0; i < 3; i++) body.add(ball(0.012 * u, "#e2b53b", 0, bodyH * (0.35 + i * 0.2), front + 0.005, true)); }
  if (tenue === "chemise") body.add(M(new THREE.ConeGeometry(0.06 * u, 0.08 * u, 3), "#ffffff", 0, bodyH + 0.0 * u, front * 0.8));
  if (tenue === "boubou" || tenue === "pagne") { body.add(M(new THREE.CylinderGeometry(bodyW * 1.15, bodyW * 1.6, bodyH * 1.3, 20), top, 0, bodyH * 0.38, 0)); for (let i = 0; i < 3; i++) body.add(box(bodyW * 2.3, 0.025 * u, 0.02, col(L.accent, "#f2c230"), 0, bodyH * (0.25 + i * 0.25), front * 1.15, true)); }
  if (L.noeud) { body.add(box(0.1 * u, 0.04 * u, 0.02, col(L.couleur_noeud, "#c0392b"), 0, bodyH + 0.02 * u, front * 0.85)); }
  if (L.echarpe) { const e = M(new THREE.TorusGeometry(bodyW * 0.95, 0.03 * u, 8, 20), col(L.echarpe === true ? "#d8432b" : L.echarpe, "#d8432b"), 0, bodyH + 0.04 * u, 0); e.rotation.x = Math.PI / 2; body.add(e); }
  g.add(blob(0.3 * u, 0, 0));
  // jambes
  const legs = [];
  for (const sx of [-1, 1]) { const piv = new THREE.Group(); piv.position.set(sx * bodyW * 0.45, legL + 0.02 * u, 0); const l = M(new THREE.CylinderGeometry(0.022 * u, 0.022 * u, legL, 8), basic(INK), 0, -legL / 2, 0, true); piv.add(l); const f = ball(0.045 * u, col(L.chaussures, INK), 0, -legL + 0.015 * u, 0.03 * u, true); f.scale.set(0.9, 0.5, 1.5); piv.add(f); g.add(piv); legs.push(piv); }
  // bras
  const arms = [], armL = 0.5 * u;
  for (const sx of [-1, 1]) { const piv = new THREE.Group(); piv.position.set(sx * bodyW * 0.95, bodyH * 0.92, 0); const a = M(new THREE.CylinderGeometry(0.019 * u, 0.019 * u, armL, 8), basic(INK), 0, -armL / 2, 0, true); piv.add(a); const hand = ball(0.042 * u, INK, 0, -armL, 0, true); piv.add(hand); body.add(piv); arms.push(piv); }
  // tête
  const head = new THREE.Group(); head.position.y = bodyH + headR * 0.95 + 0.06 * u; body.add(head);
  const skull = M(new THREE.SphereGeometry(headR, 32, 20), new THREE.MeshToonMaterial({ color: skin, gradientMap: GRAD, emissive: new THREE.Color(skin).multiplyScalar(0.32) }), 0, 0, 0); skull.scale.set(1.08, 0.97, 1); head.add(skull);
  const fz = headR * 0.98;
  const eyes = [], brows = [];
  for (const sx of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(sx * headR * 0.38, headR * 0.06, fz * 0.88); const pu = M(new THREE.SphereGeometry(headR * 0.2, 16, 12), basic(INK), 0, 0, 0, true); pu.scale.set(0.85, 1.05, 0.5); e.add(pu); const hl = M(new THREE.SphereGeometry(headR * 0.045, 8, 6), basic("#ffffff"), headR * 0.04, headR * 0.05, headR * 0.06, true); e.add(hl); head.add(e); eyes.push(e);
    const b = box(headR * 0.36, headR * 0.075, headR * 0.06, col(L.couleur_cheveux, INK), sx * headR * 0.38, headR * 0.36, fz * 0.88, true); head.add(b); brows.push(b);
  }
  const mouth = {};
  mouth.line = box(headR * 0.24, headR * 0.035, 0.01, INK, 0, -headR * 0.36, fz * 0.93, true);
  mouth.smile = M(new THREE.TorusGeometry(headR * 0.15, headR * 0.03, 6, 16, Math.PI), basic(INK), 0, -headR * 0.28, fz * 0.92, true); mouth.smile.rotation.z = Math.PI;
  mouth.big = M(new THREE.CircleGeometry(headR * 0.2, 20, Math.PI, Math.PI), basic("#7a1f2b"), 0, -headR * 0.27, fz * 0.97, true); mouth.big.add(M(new THREE.CircleGeometry(headR * 0.2, 20, Math.PI, Math.PI), new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }), 0, 0, -0.002, true));
  mouth.o = M(new THREE.SphereGeometry(headR * 0.1, 12, 10), basic("#5a1620"), 0, -headR * 0.38, fz * 0.9, true); mouth.o.scale.set(0.8, 1.1, 0.4);
  mouth.frown = M(new THREE.TorusGeometry(headR * 0.13, headR * 0.03, 6, 16, Math.PI), basic(INK), 0, -headR * 0.46, fz * 0.88, true);
  mouth.teeth = box(headR * 0.32, headR * 0.12, 0.012, "#ffffff", 0, -headR * 0.4, fz * 0.9);
  mouth.smirk = M(new THREE.TorusGeometry(headR * 0.12, headR * 0.03, 6, 16, Math.PI * 0.6), basic(INK), headR * 0.05, -headR * 0.32, fz * 0.92, true); mouth.smirk.rotation.z = Math.PI * 1.2;
  for (const k in mouth) { head.add(mouth[k]); mouth[k].visible = false; }
  if (L.joues !== false) for (const sx of [-1, 1]) { const c = M(new THREE.CircleGeometry(headR * 0.09, 14), new THREE.MeshBasicMaterial({ color: 0xff9aa8, transparent: true, opacity: 0.55 }), sx * headR * 0.6, -headR * 0.15, fz * 0.83, true); c.rotation.y = sx * 0.55; head.add(c); }
  // cheveux, chapeaux, accessoires
  const hc = col(L.couleur_cheveux, ["#2b1d14", "#5a3a22", "#1a1a1a", "#8a5a2b", "#c9c2b8"][Math.floor(R() * 5)]);
  const hs = (L.cheveux || "court").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  if (hs !== "chauve" && hs !== "aucun") { const cap = M(new THREE.SphereGeometry(headR * 1.03, 24, 12, 0, Math.PI * 2, 0, Math.PI * (hs === "long" ? 0.55 : 0.45)), hc, 0, headR * 0.02, -headR * 0.05); cap.scale.set(1.08, 1, 1); cap.rotation.x = -0.42; head.add(cap);
    if (hs === "long" || hs === "queue") { const b = M(new THREE.CylinderGeometry(headR * 0.9, headR * 1.0, headR * 1.3, 20, 1, false, Math.PI * 0.5, Math.PI), hc, 0, -headR * 0.3, -headR * 0.15); b.rotation.y = Math.PI; head.add(b); }
    if (hs === "chignon") head.add(ball(headR * 0.35, hc, 0, headR * 1.0, -headR * 0.3));
    if (hs === "afro" || hs === "boucle") { for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; head.add(ball(headR * 0.36, hc, Math.cos(a) * headR * 0.85, headR * 0.6 + Math.sin(i * 1.7) * headR * 0.12, -Math.abs(Math.sin(a)) * headR * 0.7 - headR * 0.05, true)); } }
    if (hs === "tresses") for (let i = 0; i < 6; i++) head.add(cyl(headR * 0.07, headR * 0.05, headR * 1.3, hc, -headR * 0.75 + i * headR * 0.3, -headR * 0.35, -headR * 0.75, 8)); }
  const hat = (L.chapeau || "aucun").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(), hcol = col(L.couleur_chapeau, top.clone().offsetHSL(0.5, 0, -0.1));
  const HAT = {
    casquette: () => { head.add(M(new THREE.SphereGeometry(headR * 1.06, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.32), hcol, 0, headR * 0.08, 0)); const v = box(headR * 0.9, headR * 0.06, headR * 0.6, hcol, 0, headR * 0.62, headR * 0.82); v.rotation.x = 0.15; head.add(v); },
    haut_de_forme: () => { head.add(cyl(headR * 0.75, headR * 0.75, headR * 1.1, hcol, 0, headR * 1.25, 0)); head.add(cyl(headR * 1.15, headR * 1.15, headR * 0.08, hcol, 0, headR * 0.72, 0)); head.add(cyl(headR * 0.77, headR * 0.77, headR * 0.18, col(L.accent, "#c0392b"), 0, headR * 0.85, 0, 20, true)); },
    melon: () => { head.add(M(new THREE.SphereGeometry(headR * 0.82, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), hcol, 0, headR * 0.7, 0)); head.add(cyl(headR * 1.1, headR * 1.1, headR * 0.06, hcol, 0, headR * 0.7, 0)); },
    paille: () => { head.add(cyl(headR * 1.6, headR * 1.6, headR * 0.06, col(L.couleur_chapeau, "#e8c872"), 0, headR * 0.7, 0)); head.add(cyl(headR * 0.75, headR * 0.82, headR * 0.45, col(L.couleur_chapeau, "#e8c872"), 0, headR * 0.92, 0)); head.add(cyl(headR * 0.83, headR * 0.83, headR * 0.1, "#c0392b", 0, 0.78 * headR, 0, 20, true)); },
    cowboy: () => { const b = cyl(headR * 1.7, headR * 1.7, headR * 0.06, col(L.couleur_chapeau, "#8a5a2b"), 0, headR * 0.72, 0); b.scale.z = 0.8; head.add(b); head.add(cyl(headR * 0.7, headR * 0.85, headR * 0.55, col(L.couleur_chapeau, "#8a5a2b"), 0, headR * 1.0, 0)); },
    chef: () => { head.add(cyl(headR * 0.85, headR * 0.85, headR * 0.4, "#ffffff", 0, headR * 0.9, 0)); head.add(ball(headR * 0.9, "#ffffff", 0, headR * 1.35, 0)); },
    couronne: () => { const c = M(new THREE.CylinderGeometry(headR * 0.75, headR * 0.75, headR * 0.4, 8, 1, true), new THREE.MeshToonMaterial({ color: 0xf2c230, gradientMap: GRAD, side: THREE.DoubleSide }), 0, headR * 0.95, 0); head.add(c); for (let i = 0; i < 8; i++) head.add(M(new THREE.ConeGeometry(headR * 0.12, headR * 0.3, 4), "#f2c230", Math.cos(i * 0.785) * headR * 0.72, headR * 1.28, Math.sin(i * 0.785) * headR * 0.72, true)); },
    casque: () => { head.add(M(new THREE.SphereGeometry(headR * 1.1, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), col(L.couleur_chapeau, "#f2c230"), 0, headR * 0.05, 0)); head.add(cyl(headR * 1.2, headR * 1.2, headR * 0.05, col(L.couleur_chapeau, "#f2c230"), 0, headR * 0.4, 0)); },
    beret: () => { const b = ball(headR * 0.85, hcol, -headR * 0.15, headR * 0.82, 0); b.scale.y = 0.35; head.add(b); },
    bonnet: () => { head.add(M(new THREE.SphereGeometry(headR * 1.07, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), hcol, 0, headR * 0.06, 0)); head.add(ball(headR * 0.2, "#ffffff", 0, headR * 1.12, 0)); },
    foulard: () => { head.add(M(new THREE.SphereGeometry(headR * 1.08, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), col(L.couleur_chapeau, "#e2563a"), 0, headR * 0.02, -headR * 0.02)); head.add(ball(headR * 0.35, col(L.couleur_chapeau, "#e2563a"), 0, headR * 0.95, -headR * 0.2)); },
    turban: () => { for (let i = 0; i < 3; i++) { const t = M(new THREE.TorusGeometry(headR * (0.95 - i * 0.18), headR * 0.22, 8, 20), col(L.couleur_chapeau, "#f2efe6"), 0, headR * (0.55 + i * 0.25), 0); t.rotation.x = Math.PI / 2; head.add(t); } },
    pirate: () => { const b = M(new THREE.ConeGeometry(headR * 1.4, headR * 0.7, 3), INK, 0, headR * 1.05, 0); b.scale.z = 0.5; head.add(b); },
    police: () => { head.add(cyl(headR * 0.95, headR * 0.85, headR * 0.35, col(L.couleur_chapeau, "#23315e"), 0, headR * 0.85, 0)); const v = box(headR * 0.9, headR * 0.05, headR * 0.5, INK, 0, headR * 0.68, headR * 0.8); head.add(v); head.add(ball(headR * 0.1, "#e2b53b", 0, headR * 0.9, headR * 0.95, true)); },
    diplome: () => { head.add(box(headR * 1.8, headR * 0.06, headR * 1.8, INK, 0, headR * 1.0, 0)); head.add(cyl(headR * 0.75, headR * 0.75, headR * 0.3, INK, 0, headR * 0.8, 0)); },
  };
  const HATAL = { cap: "casquette", tophat: "haut_de_forme", "haut-de-forme": "haut_de_forme", bowler: "melon", straw: "paille", chapeau_de_paille: "paille", hardhat: "casque", casque_chantier: "casque", toque: "chef", crown: "couronne", headwrap: "foulard", gele: "foulard", bandana: "foulard" };
  const hk = HATAL[hat] || hat; if (HAT[hk]) HAT[hk](); else if (hk !== "aucun" && hk !== "none") avert("Chapeau inconnu : " + L.chapeau);
  if (L.moustache) { for (const sx of [-1, 1]) { const m = ball(headR * 0.13, col(L.couleur_cheveux, hc), sx * headR * 0.13, -headR * 0.2, fz * 0.92); m.scale.set(1.4, 0.55, 0.6); m.rotation.z = sx * 0.25; head.add(m); } }
  if (L.barbe) { const b = M(new THREE.SphereGeometry(headR * 0.75, 20, 12, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45), hc, 0, -headR * 0.1, headR * 0.12); head.add(b); }
  if (L.lunettes) { for (const sx of [-1, 1]) { const r = M(new THREE.TorusGeometry(headR * 0.2, headR * 0.03, 6, 18), basic(INK), sx * headR * 0.36, headR * 0.08, fz * 0.98, true); head.add(r); } head.add(box(headR * 0.25, headR * 0.03, 0.01, INK, 0, headR * 0.12, fz * 1.0, true)); }
  if (L.bandeau_oeil) head.add(box(headR * 0.3, headR * 0.3, 0.02, INK, headR * 0.36, headR * 0.08, fz * 0.98, true));
  const C = { id, g, body, head, legs, arms, eyes, brows, mouth, h, u, legL, armL, headR, L, expr: "neutre", pose: "repos" };
  return C;
}

/* ------------------------------------------------------------------ construction du monde */
const W3 = { scene: new THREE.Scene(), scenes: [], chars: {} };
const SPACING = 220;
let SC = [];
function buildWorld() {
  const sc = H.scenes || []; if (!sc.length) avert("Aucune scène dans l'histoire");
  sc.forEach((s, i) => {
    const g = new THREE.Group(); g.position.x = i * SPACING; W3.scene.add(g);
    const p = palette(s.palette || "teal", s.accent);
    let dk = String(s.decor || "rue").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[\s-]+/g, "_"); dk = DALIAS[dk] || dk;
    if (!DECORS[dk]) { avert("Décor inconnu : " + s.decor); dk = "studio"; }
    DECORS[dk](g, s, p);
    const objs = (s.objets || []).map((o) => { const m = makeObj(o, p); g.add(m); if (!["arbre", "palmier", "maison"].includes(o.type)) g.add(blob(0.45 * (o.taille || 1), o.x || 0, o.z || 0)); return m; });
    let lk = String(s.lumiere || (dk === "piece" ? "interieur" : "jour")).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); lk = LALIAS[lk] || lk; if (!LIGHTS[lk]) { avert("Lumière inconnue : " + s.lumiere); lk = "jour"; }
    SC.push({ i, def: s, g, p, objs, light: lk, decor: dk, origin: new THREE.Vector3(i * SPACING, 0, 0) });
  });
  for (const id in (H.personnages || {})) { const c = buildChar(id, H.personnages[id]); W3.chars[id] = c; W3.scene.add(c.g); c.g.visible = false; }
  W3.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1); W3.scene.add(W3.hemi);
  W3.sun = new THREE.DirectionalLight(0xffffff, 0.7); W3.sun.position.set(-4, 8, 6); W3.scene.add(W3.sun); W3.scene.add(W3.sun.target);
  W3.fx = new THREE.Group(); W3.scene.add(W3.fx);
}

/* ------------------------------------------------------------------ chronologie */
let TL = null;
const resolveT = (ref, from) => tw(findWord(ref, from));
function buildTimeline(dur) {
  let prevK = -1, minNext = 0; const scenes = SC.map((s, i) => {
    // une scène commence après tous les mots utilisés par la scène précédente (évite « Un » trouvé trop tôt)
    const k = i === 0 ? findWord(s.def.debut, 0) : findWord(s.def.debut, Math.max(prevK + 1, minNext));
    const refs = [].concat(s.def.plans || [], s.def.actions || []).map((x) => x.a).filter((x) => x !== undefined && x !== s.def.debut);
    minNext = Math.max(k + 1, ...refs.map((r) => { const AV = AVERT.length; const j = findWord(r, k); AVERT.length = AV; return j + 1; }));
    prevK = Math.max(prevK, k); return { s, k }; });
  scenes.forEach((x, i) => { x.t0 = i === 0 ? 0 : tw(x.k) - 0.05; });
  scenes.forEach((x, i) => { x.t1 = i < scenes.length - 1 ? scenes[i + 1].t0 : dur + 1; });
  const shots = [], actions = {}, fx = [], sfx = [];
  for (const id in W3.chars) actions[id] = [];
  scenes.forEach((x, si) => {
    const d = x.s.def, k0 = x.k;
    const plans = (d.plans && d.plans.length ? d.plans : [{ a: d.debut, cadre: "large" }]).map((pl, j) => ({ pl, t: j === 0 ? x.t0 : Math.max(x.t0, resolveT(pl.a, k0) - 0.03), si }));
    plans.sort((a, b) => a.t - b.t); plans.forEach((p) => shots.push(p));
    for (const a of (d.actions || [])) { if (!actions[a.qui]) { avert("Personnage inconnu dans une action : " + a.qui); continue; } actions[a.qui].push(Object.assign({}, a, { t: Math.max(x.t0, resolveT(a.a, k0) - 0.07), si })); }
    for (const e of (d.effets || [])) fx.push(Object.assign({}, e, { t: resolveT(e.a, k0), si }));
    for (const s of (d.sons || [])) sfx.push(Object.assign({}, s, { t: resolveT(s.a, k0) }));
    for (const p of plans) if (p.pl.transition === "fouet" || p.pl.transition === "flash") sfx.push({ t: p.t - 0.08, type: "whoosh", auto: true });
    for (const e of (d.effets || [])) if (!(d.sons || []).some((s) => s.a === e.a)) sfx.push({ t: resolveT(e.a, k0), type: e.type === "argent" || e.type === "pieces" ? "caisse" : "pop", auto: true });
  });
  shots.forEach((s, i) => { s.t1 = i < shots.length - 1 ? shots[i + 1].t : dur + 1; });
  // présence des personnages par scène
  const presence = scenes.map((x) => { const m = {}; for (const pp of (x.s.def.persos || [])) { if (!W3.chars[pp.id]) { avert("Personnage inconnu dans une scène : " + pp.id); continue; } m[pp.id] = pp; } return m; });
  for (const id in actions) actions[id].sort((a, b) => a.t - b.t);
  const music = (Array.isArray(H.musique) ? H.musique : H.musique && H.musique.ambiances ? H.musique.ambiances : [{ a: 0, ambiance: "curieux" }]).map((m) => ({ t: resolveT(m.a, 0), mood: m.ambiance || "curieux", energie: m.energie }));
  TL = { scenes, shots, actions, fx, sfx, presence, music, dur };
}
const sceneAt = (t) => { let k = 0; for (let i = 0; i < TL.scenes.length; i++) if (t >= TL.scenes[i].t0) k = i; return k; };
const shotAt = (t) => { let k = 0; for (let i = 0; i < TL.shots.length; i++) if (t >= TL.shots[i].t) k = i; return k; };

/* état d'un personnage à l'instant t */
function charState(c, t, si) {
  const pres = TL.presence[si][c.id]; if (!pres) return null;
  const S = { x: pres.x || 0, z: pres.z || 0, expr: pres.visage || "neutre", pose: pres.bras || "repos", tExpr: -9, tPose: -9, prevExpr: "neutre", prevPose: "repos", walk: null, hop: null, face: pres.regard || "camera", talk: null, visible: true };
  for (const a of TL.actions[c.id]) {
    if (a.si !== si || a.t > t) continue;
    if (a.visage) { S.prevExpr = S.expr; S.expr = a.visage; S.tExpr = a.t; }
    if (a.bras) { S.prevPose = S.pose; S.pose = a.bras; S.tPose = a.t; }
    if (a.regard) S.face = a.regard;
    if (a.saut) S.hop = a.t;
    if (a.cache) S.visible = false; if (a.montre) S.visible = true;
    if (a.parle) S.talk = [a.t, a.t + (typeof a.parle === "number" ? a.parle : 1.5)];
    if (a.marche && a.marche.length) {
      const pts = [[S.x, S.z]].concat(a.marche); let L = 0; const seg = []; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); L += d; }
      const dur = a.duree || Math.max(0.4, L / 1.3), u = clamp((t - a.t) / dur, 0, 1); let r = ease(u) * L, i = 0; while (i < seg.length - 1 && r > seg[i]) { r -= seg[i]; i++; }
      const q = seg[i] ? r / seg[i] : 1, A = pts[i], B = pts[i + 1] || A; S.x = lerp(A[0], B[0], q); S.z = lerp(A[1], B[1], q);
      if (u < 1) S.walk = { phase: (t - a.t) * 9, dir: Math.atan2(B[0] - A[0], B[1] - A[1]) };
    }
    if (a.place) { S.x = a.place[0]; S.z = a.place[1]; }
  }
  return S;
}
function resolveE(n) { n = String(n || "neutre").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); n = EALIAS[n] || n; if (!EXPR[n]) { avert("Expression inconnue : " + n); n = "neutre"; } return n; }
function resolveP(n) { n = String(n || "repos").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[\s-]/g, "_"); n = PALIAS[n] || n.replace(/_/g, ""); if (!POSE[n]) { avert("Pose de bras inconnue : " + n); n = "repos"; } return n; }
function applyChar(c, t, si, camPos) {
  const S = charState(c, t, si); c.g.visible = !!(S && S.visible); if (!c.g.visible) return;
  const o = SC[si].origin; c.g.position.set(o.x + S.x, 0, o.z + S.z);
  // visage
  const ue = clamp((t - S.tExpr) / (4 / 30), 0, 1), E1 = EXPR[resolveE(S.expr)], E0 = EXPR[resolveE(S.prevExpr)];
  const blink = (t % 3.3) < 0.09 && E1.e > 0.3 ? 0.1 : 1;
  const ey = lerp(E0.e, E1.e, ue) * blink, ba = lerp(E0.b, E1.b, ue), by = lerp(E0.by, E1.by, ue);
  c.eyes.forEach((e) => e.scale.set(1, ey, 1));
  c.brows.forEach((b, i) => { const sx = i === 0 ? -1 : 1; b.rotation.z = sx * ba * (E1.asym && i === 0 ? -0.6 : 1); b.position.y = c.headR * 0.36 + by * c.u * 1.2 + (E1.asym && i === 1 ? 0.02 * c.u : 0); });
  const talking = S.talk && t >= S.talk[0] && t < S.talk[1];
  for (const k in c.mouth) c.mouth[k].visible = false;
  let mk = ue < 0.5 ? E0.m : E1.m; if (talking && Math.floor(t * 9) % 2) mk = mk === "o" ? "line" : "o";
  c.mouth[mk].visible = true;
  // bras
  const up = clamp((t - S.tPose) / (9 / 30), 0, 1), P1 = POSE[resolveP(S.pose)], P0 = POSE[resolveP(S.prevPose)], k = easeOut(up);
  const arm = (i) => lerp(P0[i], P1[i], k);
  let wave = 0; if (resolveP(S.pose) === "salut") wave = Math.sin(t * 12) * 0.35; let clap = 0; if (resolveP(S.pose) === "applaudir") clap = Math.sin(t * 16) * 0.25;
  c.arms[0].rotation.set(arm(1), 0, -(arm(0) + wave + clap)); c.arms[1].rotation.set(arm(3), 0, arm(2) + clap);
  // jambes, marche, saut, respiration
  let bob = Math.sin(t * 2.4 + c.h) * 0.006 * c.u;
  if (S.walk) { const s = Math.sin(S.walk.phase); c.legs[0].rotation.x = s * 0.55; c.legs[1].rotation.x = -s * 0.55; bob += Math.abs(Math.cos(S.walk.phase)) * 0.03 * c.u; if (resolveP(S.pose) === "repos") { c.arms[0].rotation.x = -s * 0.5; c.arms[1].rotation.x = s * 0.5; } }
  else { c.legs[0].rotation.x = 0; c.legs[1].rotation.x = 0; }
  let hy = 0; if (S.hop !== null && t - S.hop < 0.36 && t >= S.hop) { const q = (t - S.hop) / 0.36; hy = 4 * q * (1 - q) * 0.28 * c.u; }
  c.body.position.y = c.legL + bob + hy; c.legs.forEach((l) => (l.position.y = c.legL + 0.02 * c.u + hy));
  // orientation
  let yaw;
  if (S.walk) yaw = S.walk.dir;
  else {
    const toCam = Math.atan2(camPos.x - c.g.position.x, camPos.z - c.g.position.z);
    const f = String(S.face || "camera").toLowerCase();
    if (W3.chars[f] && W3.chars[f] !== c) { const o2 = charState(W3.chars[f], t, si); if (o2) { let df = Math.atan2(o2.x - S.x, o2.z - S.z) - toCam; while (df > Math.PI) df -= 2 * Math.PI; while (df < -Math.PI) df += 2 * Math.PI; yaw = toCam + clamp(df, -1.05, 1.05); } else yaw = toCam; }
    else if (f === "gauche") yaw = toCam - 0.9; else if (f === "droite") yaw = toCam + 0.9; else if (f === "dos") yaw = toCam + Math.PI; else yaw = toCam;
  }
  let d = yaw - c.g.rotation.y; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; c.g.rotation.y += d * (Math.abs(d) > 1.2 ? 1 : 0.35);
  c.head.rotation.x = Math.sin(t * 1.3 + c.h) * 0.03;
}

/* ------------------------------------------------------------------ caméra */
const CAM = new THREE.PerspectiveCamera(40, 9 / 16, 0.1, 400);
function targetOf(cible, si, t) {
  const o = SC[si].origin;
  if (cible === undefined || cible === null) { const ids = Object.keys(TL.presence[si]); if (ids.length) cible = ids[0]; else return { p: new THREE.Vector3(o.x, 1.2, o.z), size: 3 }; }
  if (Array.isArray(cible)) return { p: new THREE.Vector3(o.x + cible[0], cible[1], o.z + cible[2]), size: 1.5 };
  const s = String(cible);
  if (s.startsWith("objet:")) { const m = SC[si].objs[parseInt(s.slice(6), 10)]; if (!m) { avert("Cible inconnue : " + s); return { p: new THREE.Vector3(o.x, 1.2, o.z), size: 3 }; } const b = new THREE.Box3().setFromObject(m); const c = b.getCenter(new THREE.Vector3()); const sz = b.getSize(new THREE.Vector3()); return { p: c, size: Math.max(sz.x, sz.y, sz.z * 0.5, 0.3) }; }
  const c = W3.chars[s];
  if (c) { const st = charState(c, t, si); if (!st) { avert("« " + s + " » est ciblé mais absent de la scène " + (si + 1)); return { p: new THREE.Vector3(o.x, 1.2, o.z), size: 3 }; } const y = c.legL + 0.5 * c.u + c.headR * 1.0 + 0.06 * c.u; return { p: new THREE.Vector3(o.x + st.x, y, o.z + st.z), size: c.h, char: c }; }
  avert("Cible inconnue : " + s); return { p: new THREE.Vector3(o.x, 1.2, o.z), size: 3 };
}
const CADRE = { large: { d: 8.5, ly: -0.6, hy: 1.2 }, moyen: { d: 3.6, ly: -0.25, hy: 0.25 }, serre: { d: 1.8, ly: 0, hy: 0.05 }, tres_serre: { d: 1.15, ly: 0, hy: 0.02 }, objet: { d: 0, ly: 0, hy: 0.35 }, aerien: { d: 0 }, dessus: { d: 0 }, plongee: { d: 5, ly: -0.3, hy: 3.2 }, contreplongee: { d: 3, ly: 0.1, hy: -1.2 } };
const CALIAS = { wide: "large", medium: "moyen", close: "serre", gros_plan: "serre", tresserre: "tres_serre", "tres-serre": "tres_serre", tres_gros_plan: "tres_serre", insert: "objet", macro: "objet", aerial: "aerien", vue_aerienne: "aerien", top: "dessus", contre_plongee: "contreplongee" };
function camFor(shot, t) {
  const pl = shot.pl, si = shot.si; let ck = String(pl.cadre || "moyen").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[\s]/g, "_"); ck = CALIAS[ck] || ck; if (!CADRE[ck]) { avert("Cadre inconnu : " + pl.cadre); ck = "moyen"; }
  const tg = targetOf(pl.cible, si, t), C = CADRE[ck], yaw = (pl.angle || 0) * Math.PI / 180;
  const dur = Math.max(0.3, shot.t1 - shot.t), u = clamp((t - shot.t) / dur, 0, 1);
  const mv = String(pl.mouvement || (dur < 1 ? "fixe" : "avant")).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const pushK = mv === "avant" ? 1 - 0.16 * ease(u) : mv === "arriere" ? 1 + 0.22 * ease(u) : 1;
  let pos, look = tg.p.clone();
  if (ck === "aerien" || ck === "dessus") { const hh = (pl.hauteur || 9) * pushK; pos = tg.p.clone().add(new THREE.Vector3(Math.sin(yaw) * (ck === "dessus" ? 0.01 : hh * 0.35), hh, Math.cos(yaw) * (ck === "dessus" ? 0.01 : hh * 0.35))); look.y = 0; }
  else {
    let d = ck === "objet" ? 0.9 + tg.size * 1.6 : tg.char ? C.d * tg.char.h / 1.7 : Math.max(C.d * (ck === "large" ? 1 : 0.6), tg.size * (ck === "large" ? 2.4 : 1.5)); if (pl.distance) d = pl.distance;
    d *= pushK; look.y += (C.ly || 0) * (tg.char ? tg.char.h / 1.7 : 1);
    pos = new THREE.Vector3(look.x + Math.sin(yaw) * d, look.y + (C.hy || 0) + (pl.hauteur || 0), look.z + Math.cos(yaw) * d);
    if (mv === "panoramique" || mv === "travelling") { pos.x += lerp(-0.5, 0.5, ease(u)) * d * 0.3; }
  }
  return { pos, look, fov: pl.focale || 40 };
}
function camAt(t) {
  const k = shotAt(t), sh = TL.shots[k]; let c = camFor(sh, t);
  const tr = sh.pl.transition, prev = TL.shots[k - 1];
  if (tr === "glisse" && prev && t - sh.t < 0.8) { const q = ease((t - sh.t) / 0.8), c0 = camFor(prev, sh.t); c = { pos: c0.pos.clone().lerp(c.pos, q), look: c0.look.clone().lerp(c.look, q), fov: lerp(c0.fov, c.fov, q) }; }
  // secousses
  let sh2 = 0; for (const a of TL.kicks) if (t >= a && t - a < 0.25) sh2 += (1 - (t - a) / 0.25) * 0.05 * (Math.floor(t * 30) % 2 ? 1 : -1);
  c.pos.x += sh2; c.look.x += sh2 * 0.5; c.pos.y += sh2 * 0.5;
  return { cam: c, shot: sh, k };
}

/* ------------------------------------------------------------------ effets (particules) */
const SPR = {};
function sprTex(kind) {
  if (SPR[kind]) return SPR[kind];
  const t = canvasTex(128, 128, (c, w, h) => {
    c.lineJoin = "round"; c.lineWidth = 7; c.strokeStyle = "#1a1420";
    const star = (col) => { c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 22 : 54, a = i * Math.PI / 5 - Math.PI / 2; c.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } c.closePath(); c.fillStyle = col; c.fill(); c.stroke(); };
    const puff = (col, a) => { const gr = c.createRadialGradient(64, 64, 4, 64, 64, 60); gr.addColorStop(0, col); gr.addColorStop(1, "rgba(255,255,255,0)"); c.globalAlpha = a; c.fillStyle = gr; c.beginPath(); c.arc(64, 64, 60, 0, 7); c.fill(); };
    const txt = (s, col) => { c.font = "900 104px Nunito, Arial Black, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.lineWidth = 14; c.strokeText(s, 64, 70); c.fillStyle = col; c.fillText(s, 64, 70); };
    ({
      etoile: () => star("#ffd23f"), fumee: () => puff("rgba(120,120,128,1)", 0.8), vapeur: () => puff("rgba(255,255,255,1)", 0.85), poussiere: () => puff("rgba(200,170,120,1)", 0.8),
      flamme: () => { const gr = c.createRadialGradient(64, 78, 4, 64, 64, 58); gr.addColorStop(0, "#fff3a0"); gr.addColorStop(0.45, "#ffa21a"); gr.addColorStop(1, "rgba(230,60,20,0)"); c.fillStyle = gr; c.beginPath(); c.arc(64, 64, 60, 0, 7); c.fill(); },
      goutte: () => { c.beginPath(); c.moveTo(64, 10); c.quadraticCurveTo(110, 80, 64, 112); c.quadraticCurveTo(18, 80, 64, 10); c.fillStyle = "#6cc3ff"; c.fill(); c.stroke(); },
      billet: () => { c.fillStyle = "#79c36a"; c.fillRect(14, 36, 100, 56); c.strokeRect(14, 36, 100, 56); c.fillStyle = "#2f6b2a"; c.font = "900 40px sans-serif"; c.textAlign = "center"; c.fillText("€", 64, 78); },
      piece: () => { c.beginPath(); c.arc(64, 64, 44, 0, 7); c.fillStyle = "#f2c230"; c.fill(); c.stroke(); c.beginPath(); c.arc(64, 64, 28, 0, 7); c.stroke(); },
      coeur: () => { c.beginPath(); c.moveTo(64, 110); c.bezierCurveTo(-10, 60, 30, 0, 64, 40); c.bezierCurveTo(98, 0, 138, 60, 64, 110); c.fillStyle = "#ff4d6d"; c.fill(); c.stroke(); },
      question: () => txt("?", "#ffd23f"), exclamation: () => txt("!", "#ff4d4d"), zzz: () => txt("z", "#9fd0ff"), idee: () => { c.beginPath(); c.arc(64, 52, 36, 0, 7); c.fillStyle = "#fff07a"; c.fill(); c.stroke(); c.fillStyle = "#888"; c.fillRect(48, 86, 32, 22); c.strokeRect(48, 86, 32, 22); },
      confetti: () => { c.fillStyle = "#fff"; c.fillRect(34, 50, 60, 28); }, eclair: () => { c.beginPath(); c.moveTo(70, 6); c.lineTo(30, 70); c.lineTo(60, 70); c.lineTo(44, 122); c.lineTo(98, 50); c.lineTo(66, 50); c.closePath(); c.fillStyle = "#ffe14d"; c.fill(); c.stroke(); },
      anneau: () => { c.lineWidth = 12; c.strokeStyle = "#fff2a0"; c.beginPath(); c.arc(64, 64, 52, 0, 7); c.stroke(); }, sueur: () => { c.beginPath(); c.moveTo(64, 20); c.quadraticCurveTo(100, 80, 64, 104); c.quadraticCurveTo(28, 80, 64, 20); c.fillStyle = "#bfe6ff"; c.fill(); c.stroke(); },
    }[kind] || (() => star("#ffd23f")))();
  });
  SPR[kind] = t; return t;
}
const FXDEF = {
  etincelles: { tex: "etoile", n: 14, v: 2.2, g: -1.5, size: 0.28, life: 1.0, spread: 1.2 },
  fumee: { tex: "fumee", n: 16, v: 0.8, g: 0.4, size: 0.9, life: 2.2, spread: 0.5, grow: 1.5 },
  vapeur: { tex: "vapeur", n: 14, v: 0.9, g: 0.5, size: 0.6, life: 1.6, spread: 0.3, grow: 1.6 },
  poussiere: { tex: "poussiere", n: 12, v: 1.4, g: 0.1, size: 0.6, life: 1.0, spread: 0.8, grow: 1.4, flat: true },
  flammes: { tex: "flamme", n: 20, v: 1.3, g: 0.8, size: 0.6, life: 0.9, spread: 0.4 },
  eclaboussure: { tex: "goutte", n: 16, v: 3.2, g: -9, size: 0.18, life: 0.9, spread: 1.0 },
  argent: { tex: "billet", n: 16, v: 2.5, g: -2.2, size: 0.34, life: 1.8, spread: 1.4, spin: true },
  pieces: { tex: "piece", n: 16, v: 2.8, g: -6, size: 0.2, life: 1.3, spread: 1.0 },
  coeurs: { tex: "coeur", n: 8, v: 0.9, g: 0.4, size: 0.3, life: 1.6, spread: 0.6 },
  confettis: { tex: "confetti", n: 40, v: 3, g: -2.5, size: 0.16, life: 2, spread: 1.6, color: true, spin: true },
  question: { tex: "question", n: 1, v: 0, g: 0, size: 0.6, life: 1.2, pop: true }, exclamation: { tex: "exclamation", n: 1, v: 0, g: 0, size: 0.6, life: 1.0, pop: true },
  idee: { tex: "idee", n: 1, v: 0, g: 0, size: 0.55, life: 1.2, pop: true }, zzz: { tex: "zzz", n: 3, v: 0.5, g: 0.3, size: 0.35, life: 1.8, spread: 0.2 },
  eclair: { tex: "eclair", n: 1, v: 0, g: 0, size: 0.9, life: 0.5, pop: true }, anneau: { tex: "anneau", n: 1, v: 0, g: 0, size: 0.5, life: 0.8, ring: true },
  sueur: { tex: "sueur", n: 3, v: 0.6, g: -2, size: 0.15, life: 0.8, spread: 0.3 },
};
const FALIAS = { etincelle: "etincelles", sparkle: "etincelles", smoke: "fumee", steam: "vapeur", dust: "poussiere", flamme: "flammes", feu: "flammes", splash: "eclaboussure", eau: "eclaboussure", money: "argent", billets: "argent", piece: "pieces", coeur: "coeurs", confetti: "confettis", fete: "confettis", ampoule: "idee", sommeil: "zzz", foudre: "eclair", ring: "anneau", onde: "anneau", stress: "sueur", point_interrogation: "question", point_exclamation: "exclamation" };
function buildFx() {
  for (const e of TL.fx) {
    let k = String(e.type || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[\s-]/g, "_"); k = FALIAS[k] || k;
    if (!FXDEF[k]) { avert("Effet inconnu : " + e.type); continue; }
    const D = FXDEF[k], o = SC[e.si].origin; let at = e.ou;
    if (!at && e.sur && W3.chars[e.sur]) { const pr = TL.presence[e.si][e.sur]; at = pr ? [pr.x || 0, W3.chars[e.sur].h + 0.2, pr.z || 0] : [0, 2, 0]; }
    at = at || [0, 2, 0];
    const n = Math.round(D.n * (e.quantite || 1)), life = e.duree || D.life;
    for (let i = 0; i < n; i++) {
      const mat = new THREE.SpriteMaterial({ map: sprTex(D.tex), transparent: true, depthWrite: false });
      if (D.color) mat.color = hsl(R() * 360, 0.85, 0.6);
      const s = new THREE.Sprite(mat); s.visible = false; W3.fx.add(s);
      const a = R() * Math.PI * 2, el = D.flat ? R() * 0.3 : R() * 1.2 - 0.1, sp = D.v * (0.5 + R() * 0.7);
      s.userData = { t0: e.t + (D.n > 3 ? R() * Math.min(0.5, life * 0.3) : 0), life, p0: new THREE.Vector3(o.x + at[0] + (R() - 0.5) * (D.spread || 0) * 0.3, at[1], o.z + at[2] + (R() - 0.5) * (D.spread || 0) * 0.3), v: new THREE.Vector3(Math.cos(a) * Math.cos(el) * sp * (D.spread || 1), Math.sin(el) * sp + (D.g > 0 ? D.v * 0.5 : D.v * 0.8), Math.sin(a) * Math.cos(el) * sp * (D.spread || 1) * 0.5), g: D.g, size: D.size * (e.taille || 1) * (0.8 + R() * 0.4), D, rot: R() * 6 };
    }
  }
}
function applyFx(t) {
  for (const s of W3.fx.children) {
    const d = s.userData, dt = t - d.t0;
    if (dt < 0 || dt > d.life) { s.visible = false; continue; }
    s.visible = true; const q = dt / d.life;
    s.position.copy(d.p0).addScaledVector(d.v, dt); s.position.y += 0.5 * d.g * dt * dt;
    let sz = d.size * (d.D.grow ? 1 + q * d.D.grow : 1);
    if (d.D.pop) sz *= dt < 0.12 ? lerp(0.4, 1.15, dt / 0.12) : 1 + Math.sin(dt * 8) * 0.05;
    if (d.D.ring) sz = d.size * (1 + q * 5);
    s.scale.set(sz, sz, sz); s.material.opacity = q > 0.7 ? (1 - q) / 0.3 : 1; if (d.D.spin) s.material.rotation = d.rot + dt * 6;
  }
}

/* ------------------------------------------------------------------ son : musique et bruitages synthétisés */
const MOODS = {
  curieux: { bpm: 104, prog: [0, 5, 3, 4], scale: [0, 2, 4, 7, 9], minor: false, drums: 1, wave: "triangle" },
  joueur: { bpm: 116, prog: [0, 4, 5, 3], scale: [0, 2, 4, 5, 7, 9], minor: false, drums: 2, wave: "square" },
  tendu: { bpm: 92, prog: [0, 0, 6, 5], scale: [0, 3, 7, 8], minor: true, drums: 0, wave: "sawtooth" },
  emerveille: { bpm: 84, prog: [0, 3, 5, 4], scale: [0, 4, 7, 11, 14], minor: false, drums: 0, wave: "sine" },
  calme: { bpm: 80, prog: [0, 5, 3, 4], scale: [0, 4, 7, 9], minor: false, drums: 0, wave: "sine" },
  sombre: { bpm: 76, prog: [0, 6, 5, 6], scale: [0, 3, 7, 10], minor: true, drums: 0, wave: "sawtooth" },
  epique: { bpm: 100, prog: [0, 6, 3, 4], scale: [0, 3, 7, 10], minor: true, drums: 2, wave: "sawtooth" },
};
const MALIAS = { curious: "curieux", playful: "joueur", drole: "joueur", fun: "joueur", tense: "tendu", suspense: "tendu", wonder: "emerveille", magique: "emerveille", calm: "calme", triste: "calme", dark: "sombre", peur: "sombre", action: "epique" };
const DEG = [0, 2, 4, 5, 7, 9, 11], DEGm = [0, 2, 3, 5, 7, 8, 10];
function noiseBuf(ctx) { if (ctx._nb) return ctx._nb; const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0); const r = rng(9); for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1; ctx._nb = b; return b; }
function note(ctx, out, f, t, d, type, vol) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0008, t + d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.05); }
function noise(ctx, out, t, d, vol, f0, f1, q, type) { const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx); s.loop = true; const fl = ctx.createBiquadFilter(); fl.type = type || "bandpass"; fl.Q.value = q || 1; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + d); const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + d * 0.3); g.gain.exponentialRampToValueAtTime(0.0008, t + d); s.connect(fl); fl.connect(g); g.connect(out); s.start(t); s.stop(t + d + 0.05); }
function scheduleMusic(ctx, out, t0, dur) {
  const R = rng((H.graine || 1) * 7919 + 17);
  const secs = TL.music.length ? TL.music : [{ t: 0, mood: "curieux" }]; const end = dur - 0.2; const root = 196 * Math.pow(2, Math.floor(R() * 5) / 12);
  for (let i = 0; i < secs.length; i++) {
    let mk = String(secs[i].mood).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); mk = MALIAS[mk] || mk; if (!MOODS[mk]) { avert("Ambiance inconnue : " + secs[i].mood); mk = "curieux"; }
    const m = MOODS[mk], a = Math.max(0, secs[i].t), b = Math.min(end, i < secs.length - 1 ? secs[i + 1].t : end), beat = 60 / m.bpm, deg = m.minor ? DEGm : DEG;
    const en = secs[i].energie !== undefined ? secs[i].energie : 0.6;
    for (let bt = 0, t = a; t < b - 0.05; bt++, t = a + bt * beat) {
      const bar = Math.floor(bt / 4), ch = m.prog[bar % m.prog.length], rootF = root * Math.pow(2, deg[ch % 7] / 12);
      if (bt % 2 === 0) note(ctx, out, rootF / 2, t0 + t, beat * 1.6, "triangle", 0.22 * (0.6 + en * 0.4));
      for (let e = 0; e < 2; e++) { const tt = t + e * beat / 2; if (tt >= b) break; const sd = m.scale[Math.floor(R() * m.scale.length)]; if (R() < 0.75) note(ctx, out, rootF * Math.pow(2, sd / 12) * 2, t0 + tt, beat * 0.45, m.wave, (m.wave === "square" || m.wave === "sawtooth" ? 0.035 : 0.07) * (0.5 + en * 0.5)); }
      if (m.drums && en > 0.35) { if (bt % 2 === 0) { note(ctx, out, 110, t0 + t, 0.16, "sine", 0.35 * en); } noise(ctx, out, t0 + t + beat / 2, 0.05, 0.05 * en, 8000, 9000, 1, "highpass"); if (m.drums > 1 && bt % 4 === 2) noise(ctx, out, t0 + t, 0.12, 0.12 * en, 1800, 900, 0.8); }
      if (mk === "tendu" || mk === "sombre") if (bt % 4 === 0) note(ctx, out, rootF / 4, t0 + t, beat * 4, "sine", 0.18);
    }
  }
  note(ctx, out, root * 2, t0 + end - 0.05, 1.2, "sine", 0.12); note(ctx, out, root * 2 * 1.26, t0 + end - 0.05, 1.2, "sine", 0.08); note(ctx, out, root * 3, t0 + end - 0.05, 1.2, "sine", 0.07);
}
const SFX = {
  whoosh: (c, o, t) => noise(c, o, t, 0.35, 0.5, 400, 3200, 1.2), swish: (c, o, t) => noise(c, o, t, 0.2, 0.4, 2500, 700, 2),
  pop: (c, o, t) => { const os = c.createOscillator(), g = c.createGain(); os.frequency.setValueAtTime(900, t); os.frequency.exponentialRampToValueAtTime(240, t + 0.08); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12); os.connect(g); g.connect(o); os.start(t); os.stop(t + 0.15); },
  ding: (c, o, t) => { note(c, o, 1318, t, 1.2, "sine", 0.35); note(c, o, 2636, t, 0.6, "sine", 0.12); },
  carillon: (c, o, t) => [1047, 1319, 1568, 2093].forEach((f, i) => note(c, o, f, t + i * 0.09, 0.9, "sine", 0.2)),
  impact: (c, o, t) => { const os = c.createOscillator(), g = c.createGain(); os.frequency.setValueAtTime(140, t); os.frequency.exponentialRampToValueAtTime(40, t + 0.3); g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.4); os.connect(g); g.connect(o); os.start(t); os.stop(t + 0.45); noise(c, o, t, 0.25, 0.4, 1200, 200, 0.7); },
  boum: (c, o, t) => { SFX.impact(c, o, t); noise(c, o, t, 1.2, 0.6, 600, 60, 0.5, "lowpass"); },
  fracas: (c, o, t) => { for (let i = 0; i < 5; i++) noise(c, o, t + i * 0.05, 0.25, 0.35, 3000 + i * 500, 800, 3); SFX.impact(c, o, t); },
  clic: (c, o, t) => noise(c, o, t, 0.03, 0.5, 3000, 3000, 4), tic: (c, o, t) => note(c, o, 2200, t, 0.05, "square", 0.08),
  boing: (c, o, t) => { const os = c.createOscillator(), g = c.createGain(); os.type = "triangle"; os.frequency.setValueAtTime(180, t); os.frequency.exponentialRampToValueAtTime(520, t + 0.25); const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 18; lg.gain.value = 40; lfo.connect(lg); lg.connect(os.frequency); g.gain.setValueAtTime(0.4, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45); os.connect(g); g.connect(o); os.start(t); lfo.start(t); os.stop(t + 0.5); lfo.stop(t + 0.5); },
  scintille: (c, o, t) => { for (let i = 0; i < 6; i++) note(c, o, 2000 + R() * 2500, t + i * 0.05, 0.25, "sine", 0.1); },
  eclaboussure: (c, o, t) => { noise(c, o, t, 0.5, 0.6, 1500, 400, 0.6); noise(c, o, t + 0.05, 0.3, 0.3, 4000, 1500, 1); },
  caisse: (c, o, t) => { note(c, o, 1568, t, 0.5, "sine", 0.25); note(c, o, 2093, t + 0.08, 0.7, "sine", 0.25); noise(c, o, t, 0.1, 0.25, 5000, 3000, 2); },
  pas: (c, o, t) => noise(c, o, t, 0.08, 0.3, 500, 200, 1),
  monte: (c, o, t) => { const os = c.createOscillator(), g = c.createGain(); os.frequency.setValueAtTime(300, t); os.frequency.exponentialRampToValueAtTime(1400, t + 0.5); g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.55); os.connect(g); g.connect(o); os.start(t); os.stop(t + 0.6); },
  descend: (c, o, t) => { const os = c.createOscillator(), g = c.createGain(); os.frequency.setValueAtTime(1200, t); os.frequency.exponentialRampToValueAtTime(200, t + 0.6); g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.65); os.connect(g); g.connect(o); os.start(t); os.stop(t + 0.7); },
  vent: (c, o, t) => noise(c, o, t, 1.5, 0.25, 500, 900, 0.5), grondement: (c, o, t) => noise(c, o, t, 1.6, 0.6, 120, 60, 0.6, "lowpass"),
  bulle: (c, o, t) => { for (let i = 0; i < 4; i++) { const os = c.createOscillator(), g = c.createGain(); const tt = t + i * 0.08; os.frequency.setValueAtTime(400 + R() * 300, tt); os.frequency.exponentialRampToValueAtTime(1200, tt + 0.06); g.gain.setValueAtTime(0.15, tt); g.gain.exponentialRampToValueAtTime(0.001, tt + 0.08); os.connect(g); g.connect(o); os.start(tt); os.stop(tt + 0.1); } },
  zap: (c, o, t) => { const os = c.createOscillator(), g = c.createGain(); os.type = "sawtooth"; os.frequency.setValueAtTime(1800, t); os.frequency.exponentialRampToValueAtTime(100, t + 0.25); g.gain.setValueAtTime(0.15, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3); os.connect(g); g.connect(o); os.start(t); os.stop(t + 0.3); },
  tambour: (c, o, t) => { for (let i = 0; i < 8; i++) noise(c, o, t + i * 0.07, 0.1, 0.12 + i * 0.03, 1500, 800, 0.8); SFX.impact(c, o, t + 0.6); },
};
const SALIAS = { whoosh_: "whoosh", souffle: "whoosh", transition: "whoosh", coup: "impact", choc: "impact", thud: "impact", explosion: "boum", crash: "fracas", click: "clic", tick: "tic", horloge: "tic", sparkle: "scintille", magie: "scintille", splash: "eclaboussure", eau: "eclaboussure", argent: "caisse", cash: "caisse", cloche: "ding", chime: "carillon", step: "pas", riser: "monte", slide_up: "monte", slide_down: "descend", wind: "vent", rumble: "grondement", tonnerre: "grondement", roulement: "tambour" };
function scheduleSfx(ctx, out, t0) {
  for (const s of TL.sfx) { let k = String(s.type || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[\s-]/g, "_"); k = SALIAS[k] || k; if (!SFX[k]) { avert("Bruitage inconnu : " + s.type); continue; } const g = ctx.createGain(); g.gain.value = Math.pow(10, (s.volume_db || 0) / 20) * (s.auto ? 0.7 : 1); g.connect(out); SFX[k](ctx, g, t0 + Math.max(0, s.t)); }
}

/* ------------------------------------------------------------------ rendu */
const OUT = $("out"), O2 = OUT.getContext("2d");
let RW = 1080, RH = 1920, renderer = null;
const SNAP = document.createElement("canvas"), PREV = document.createElement("canvas"); let lastT = -9;
function setupRenderer(q) {
  RW = q === 720 ? 720 : 1080; RH = q === 720 ? 1280 : 1920; OUT.width = RW; OUT.height = RH; SNAP.width = PREV.width = RW; SNAP.height = PREV.height = RH;
  if (!renderer) renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(1); renderer.setSize(RW, RH, false);
}
let CAPS = [];
function buildCaptions() {
  const ws = toDigits(WORDS.map((w) => Object.assign({}, w)));
  CAPS = []; let i = 0;
  while (i < ws.length) { const a = ws[i], b = ws[i + 1]; const short = (w) => w.text.replace(/[^\p{L}\p{N}']/gu, "").length <= 4;
    if (b && short(a) && short(b) && !/[.,!?;:…]$/.test(a.text) && (b.start - a.start) < 0.24 && (a.text + " " + b.text).length <= 12) { CAPS.push({ text: a.text + " " + b.text, start: a.start, end: b.end }); i += 2; }
    else { CAPS.push({ text: a.text, start: a.start, end: a.end }); i++; } }
  CAPS.forEach((c, k) => { c.until = k < CAPS.length - 1 ? CAPS[k + 1].start : c.end + 0.5; });
}
function drawCaption(t) {
  if (H.sous_titres === false) return; let c = null; for (const x of CAPS) if (t >= x.start && t < x.until) c = x; if (!c) return;
  const f = Math.floor((t - c.start) * 30), sc = [0.8, 1.08, 1.03][f] || 1;
  const size = Math.round(RH * 0.0458), y = RH * 0.706;
  O2.save(); O2.translate(RW / 2, y); O2.scale(sc, sc);
  let fs = size; O2.font = "900 " + fs + "px Nunito, 'Arial Black', sans-serif"; const wdt = O2.measureText(c.text).width; if (wdt > RW * 0.86) { fs *= RW * 0.86 / wdt; O2.font = "900 " + fs + "px Nunito, 'Arial Black', sans-serif"; }
  O2.textAlign = "center"; O2.textBaseline = "middle"; O2.lineJoin = "round"; O2.miterLimit = 2;
  O2.lineWidth = RW * 0.0148; O2.strokeStyle = "#000"; O2.strokeText(c.text, 0, 0); O2.fillStyle = "#fff"; O2.fillText(c.text, 0, 0); O2.restore();
}
let lastShot = -1, snapT = -9, snapKind = null, lastLight = null;
function applyLight(si) {
  if (lastLight === si) return; lastLight = si; const s = SC[si], L = LIGHTS[s.light];
  W3.hemi.color.set(L.hemi[0]); W3.hemi.groundColor.set(L.hemi[1]); W3.hemi.intensity = L.hemi[2]; W3.sun.color.set(L.sun[0]); W3.sun.intensity = L.sun[1];
  W3.sun.position.set(s.origin.x - 6, 10, 8); W3.sun.target.position.set(s.origin.x, 0, 0);
  const bg = L.sky ? new THREE.Color(L.sky) : s.p.sky.clone(); W3.scene.background = bg; W3.scene.fog = L.fog ? new THREE.FogExp2(bg, L.fog) : null;
  for (const o of SC) o.g.visible = o === s;
}
function frame(t) {
  const si = sceneAt(t); applyLight(si);
  const { cam, shot, k } = camAt(t);
  CAM.position.copy(cam.pos); CAM.lookAt(cam.look); CAM.fov = cam.fov; CAM.updateProjectionMatrix();
  for (const id in W3.chars) applyChar(W3.chars[id], t, si, cam.pos);
  applyFx(t);
  if (k !== lastShot) { snapKind = null; if (lastShot >= 0 && t > lastT && t - lastT < 0.12 && (shot.pl.transition === "fondu" || shot.pl.transition === "fouet")) { SNAP.getContext("2d").drawImage(PREV, 0, 0); snapT = t; snapKind = shot.pl.transition; } lastShot = k; }
  if (shot.pl.transition === "fouet" && t - shot.t < 0.2) { const q = 1 - (t - shot.t) / 0.2; CAM.rotateY(q * 0.5 * (shot.pl.sens === "gauche" ? -1 : 1)); }
  renderer.render(W3.scene, CAM);
  O2.globalAlpha = 1; O2.drawImage(renderer.domElement, 0, 0, RW, RH); PREV.getContext("2d").drawImage(renderer.domElement, 0, 0, RW, RH); lastT = t;
  if (shot.pl.transition === "fouet" && t - shot.t < 0.2) { const q = 1 - (t - shot.t) / 0.2; O2.globalAlpha = 0.35 * q; for (let i = 1; i <= 4; i++) O2.drawImage(OUT, -i * 40 * q, 0); O2.globalAlpha = 1; }
  if (snapKind && t - snapT < (snapKind === "fondu" ? 0.3 : 0.15) && t >= snapT) { const q = 1 - (t - snapT) / (snapKind === "fondu" ? 0.3 : 0.15); O2.globalAlpha = snapKind === "fondu" ? q * 0.85 : q * 0.5; O2.drawImage(SNAP, snapKind === "fouet" ? (1 - q) * RW * 0.6 : 0, 0); O2.globalAlpha = 1; }
  if (shot.pl.transition === "flash" && t - shot.t < 0.22 && t >= shot.t) { O2.fillStyle = "rgba(255,255,255," + (1 - (t - shot.t) / 0.22) + ")"; O2.fillRect(0, 0, RW, RH); }
  // léger vignettage
  const vg = O2.createRadialGradient(RW / 2, RH / 2, RH * 0.35, RW / 2, RH / 2, RH * 0.75); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,0.22)"); O2.fillStyle = vg; O2.fillRect(0, 0, RW, RH);
  drawCaption(t);
}

/* ------------------------------------------------------------------ lecture, voix, enregistrement */
let ACTX = null, VOICE = null, DUR = estimateTimes(), playing = false, startAt = 0, rafId = 0, recorder = null, chunks = [];
function rebuild() { buildTimeline(DUR); TL.kicks = []; for (const id in TL.actions) for (const a of TL.actions[id]) if (a.secousse) TL.kicks.push(a.t); TL.shots.forEach((s) => { if (s.pl.secousse) TL.kicks.push(s.t); }); W3.fx.clear ? W3.fx.clear() : (W3.fx.children.length = 0); buildFx(); buildCaptions(); lastShot = -1; lastLight = null; }
function stop() { playing = false; cancelAnimationFrame(rafId); if (ACTX && ACTX._srcs) ACTX._srcs.forEach((s) => { try { s.stop(); } catch (e) {} }); }
function buildMix(ctx, dest, t0) {
  const master = ctx.createGain(); master.gain.value = 1.1; const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 4; master.connect(comp); comp.connect(dest);
  const srcs = [];
  if (VOICE) { const s = ctx.createBufferSource(); s.buffer = VOICE; s.connect(master); s.start(t0); srcs.push(s); }
  const mus = ctx.createGain(); mus.gain.value = VOICE ? 0.32 : 0.5; mus.connect(master); scheduleMusic(ctx, mus, t0, DUR);
  const fxg = ctx.createGain(); fxg.gain.value = 0.42; fxg.connect(master); scheduleSfx(ctx, fxg, t0);
  srcs.push({ stop: () => { mus.disconnect(); fxg.disconnect(); } });
  return { comp, srcs };
}
function loadScript(src) { return new Promise((ok, ko) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => ko(new Error("chargement impossible : " + src)); document.head.appendChild(s); }); }
let exporting = false;
async function exportMp4() {
  // rendu image par image (30 i/s exacts, indépendant de la vitesse de l'appareil) + encodage MP4 dans le navigateur
  if (!("VideoEncoder" in window) || !("AudioEncoder" in window)) throw new Error("WebCodecs indisponible");
  if (!window.Mp4Muxer) await loadScript("https://cdn.jsdelivr.net/npm/mp4-muxer@5.2.2/build/mp4-muxer.js");
  const fps = 30, n = Math.ceil(DUR * fps), sr = 48000;
  const vcands = ["avc1.640028", "avc1.4d0028", "avc1.42e028", "avc1.42001f"]; let vcfg = null;
  for (const c of vcands) { const cfg = { codec: c, width: RW, height: RH, bitrate: RW > 800 ? 10e6 : 5e6, framerate: fps }; try { if ((await VideoEncoder.isConfigSupported(cfg)).supported) { vcfg = cfg; break; } } catch (e) {} }
  if (!vcfg) throw new Error("encodeur H.264 indisponible");
  let acfg = null, acodec = null;
  for (const [c, m] of [["mp4a.40.2", "aac"], ["opus", "opus"]]) { const cfg = { codec: c, sampleRate: sr, numberOfChannels: 2, bitrate: 192000 }; try { if ((await AudioEncoder.isConfigSupported(cfg)).supported) { acfg = cfg; acodec = m; break; } } catch (e) {} }
  etat("Préparation du son…");
  const oac = new OfflineAudioContext(2, Math.ceil((DUR + 0.1) * sr), sr); buildMix(oac, oac.destination, 0); const mix = await oac.startRendering();
  const muxer = new Mp4Muxer.Muxer({ target: new Mp4Muxer.ArrayBufferTarget(), video: { codec: "avc", width: RW, height: RH, frameRate: fps }, audio: acfg ? { codec: acodec, numberOfChannels: 2, sampleRate: sr } : undefined, fastStart: "in-memory" });
  let err = null;
  const ve = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: (e) => (err = e) }); ve.configure(vcfg);
  lastShot = -1; lastT = -9;
  for (let i = 0; i < n; i++) {
    if (err) throw err;
    frame(i / fps);
    const vf = new VideoFrame(OUT, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) }); ve.encode(vf, { keyFrame: i % 60 === 0 }); vf.close();
    if (i % 6 === 0) { $("barre").style.width = (100 * i / n) + "%"; etat("Fabrication de la vidéo : " + Math.round(100 * i / n) + " %"); await new Promise((r) => setTimeout(r, 0)); }
    while (ve.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 5));
  }
  await ve.flush(); ve.close();
  if (acfg) {
    const ae = new AudioEncoder({ output: (c, m) => muxer.addAudioChunk(c, m), error: (e) => (err = e) }); ae.configure(acfg);
    const L = mix.getChannelData(0), Rr = mix.getChannelData(1), total = Math.min(mix.length, Math.ceil(DUR * sr)), B = 1024;
    for (let i = 0; i < total; i += B) { const nf = Math.min(B, total - i), d = new Float32Array(nf * 2); d.set(L.subarray(i, i + nf), 0); d.set(Rr.subarray(i, i + nf), nf); const ad = new AudioData({ format: "f32-planar", sampleRate: sr, numberOfFrames: nf, numberOfChannels: 2, timestamp: Math.round(i * 1e6 / sr), data: d }); ae.encode(ad); ad.close(); }
    await ae.flush(); ae.close();
  }
  if (err) throw err;
  muxer.finalize();
  return new Blob([muxer.target.buffer], { type: "video/mp4" });
}
function offerDownload(blob, ext, note) {
  const url = URL.createObjectURL(blob), name = (H.titre || "histoires-bizarres").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase() + "." + ext;
  const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); try { a.click(); } catch (e) {}
  etat("✅ Vidéo prête (" + (blob.size / 1048576).toFixed(1) + " Mo, " + ext.toUpperCase() + "). <a href=\"" + url + "\" download=\"" + name + "\">Télécharger</a> · <a href=\"" + url + "\" target=\"_blank\">Ouvrir</a>" + (note || "") + "\nSi le téléchargement ne démarre pas, ouvre la page en grand (bouton de partage ou d'agrandissement de Canvas) puis recommence.");
}
function play(recording) {
  stop(); if (!ACTX) ACTX = new (window.AudioContext || window.webkitAudioContext)(); ACTX.resume();
  const t0 = ACTX.currentTime + 0.25; const mx = buildMix(ACTX, ACTX.destination, t0); ACTX._srcs = mx.srcs;
  const dest = ACTX.createMediaStreamDestination(); mx.comp.connect(dest);
  startAt = t0; playing = true;
  if (recording) {
    const vs = OUT.captureStream(30); const st = new MediaStream([...vs.getVideoTracks(), ...dest.stream.getAudioTracks()]);
    const types = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
    const mime = types.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || "";
    try { recorder = new MediaRecorder(st, mime ? { mimeType: mime, videoBitsPerSecond: RW > 800 ? 12e6 : 6e6, audioBitsPerSecond: 192000 } : undefined); } catch (e) { etat("Ton navigateur ne peut pas enregistrer la vidéo ici. Utilise « Plein écran » et l'enregistrement d'écran de ton téléphone."); recorder = null; }
    if (recorder) { chunks = []; recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data); recorder.onstop = finishRec; setTimeout(() => recorder && recorder.state === "inactive" && recorder.start(250), Math.max(0, (t0 - ACTX.currentTime) * 1000 - 120)); }
  }
  const loop = () => {
    const t = ACTX.currentTime - startAt; frame(Math.max(0, t)); $("barre").style.width = (100 * clamp(t / DUR, 0, 1)) + "%";
    if (t >= DUR) { playing = false; if (recorder && recorder.state === "recording") recorder.stop(); document.body.classList.remove("cache"); if (!recorder) etat(statusText()); return; }
    rafId = requestAnimationFrame(loop);
  };
  loop();
}
function finishRec() {
  const type = recorder.mimeType || "video/webm"; const ext = type.includes("mp4") ? "mp4" : "webm"; const blob = new Blob(chunks, { type }); recorder = null;
  offerDownload(blob, ext, ext === "webm" ? "\nFichier WEBM : YouTube et TikTok l'acceptent." : "");
}
function statusText() {
  const w = AVERT.length ? "\n⚠ " + AVERT.slice(0, 4).join(" · ") + (AVERT.length > 4 ? " (+" + (AVERT.length - 4) + ")" : "") : "";
  return (VOICE ? "Voix calée : " + DUR.toFixed(1) + " s, " + TOK.length + " mots. Lance l'aperçu ou enregistre la vidéo." : "Aperçu sans voix (minutage estimé). Touche « Charger la voix » et choisis ton fichier audio.") + w;
}
$("lire").onclick = () => { if (playing) { stop(); $("lire").textContent = "▶ Aperçu"; etat(statusText()); return; } $("lire").textContent = "■ Stop"; play(false); };
$("rec").onclick = async () => {
  if (!VOICE || exporting) return; stop(); $("lire").textContent = "▶ Aperçu"; exporting = true; $("rec").disabled = true;
  try { const blob = await exportMp4(); offerDownload(blob, "mp4"); }
  catch (e) { console.warn("export image par image impossible :", e.message); document.body.classList.add("cache"); etat("Enregistrement en temps réel…"); play(true); }
  finally { exporting = false; $("rec").disabled = false; $("barre").style.width = "0"; frame(0); }
};
$("plein").onclick = () => { const el = document.documentElement; document.body.classList.toggle("cache"); if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(() => {}); };
document.addEventListener("keydown", (e) => { if (e.key === "Escape") document.body.classList.remove("cache"); });
OUT.addEventListener("click", () => { if (document.body.classList.contains("cache") && !recorder) document.body.classList.remove("cache"); });
$("qual").onchange = () => { setupRenderer(parseInt($("qual").value, 10)); frame(0); };
$("voix").onchange = async (e) => {
  const f = e.target.files[0]; if (!f) return; etat("Lecture de la voix…");
  try {
    if (!ACTX) ACTX = new (window.AudioContext || window.webkitAudioContext)();
    const buf = await ACTX.decodeAudioData(await f.arrayBuffer());
    const r = trimAndAlign(buf, ACTX); VOICE = r.buffer; DUR = r.duration; rebuild(); frame(0);
    $("rec").disabled = false; $("lblVoix").firstChild.textContent = "🎙 Changer la voix"; etat(statusText());
  } catch (err) { etat("Impossible de lire ce fichier audio (" + err.message + "). Essaie un MP3, M4A ou WAV."); }
};

/* ------------------------------------------------------------------ démarrage */
try {
  const mobile = matchMedia("(pointer: coarse)").matches || Math.min(screen.width, screen.height) < 700;
  $("qual").value = mobile ? "720" : "1080";
  setupRenderer(mobile ? 720 : 1080); buildWorld(); rebuild();
  const go = () => { frame(0); etat(statusText()); };
  if (document.fonts && document.fonts.load) document.fonts.load("900 40px Nunito").then(go, go); else go();
  window.HISTOIRES_BIZARRES = { frame, get WORDS() { return WORDS; }, get CAPS() { return CAPS; }, get TL() { return TL; }, AVERT, loadVoice: async (ab) => { if (!ACTX) ACTX = new AudioContext(); const buf = await ACTX.decodeAudioData(ab); const r = trimAndAlign(buf, ACTX); VOICE = r.buffer; DUR = r.duration; rebuild(); $("rec").disabled = false; return DUR; }, get DUR() { return DUR; } };
} catch (err) { etat("Erreur du moteur : " + err.message); console.error(err); }
})();

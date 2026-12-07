/* Gezinsplanner — jaarkalender voor het gezin
 * Gegevens staan in een privé GitHub-repo (data.json). De toegangssleutel staat
 * versleuteld in config.js en wordt alleen met het gezinswachtwoord ontgrendeld.
 */
{
'use strict';
addEventListener('error', e => {
  if (document.getElementById('crash')) return;
  const d = document.createElement('div'); d.id = 'crash';
  d.style.cssText = 'position:fixed;inset:auto 12px 12px 12px;z-index:99;background:#c0392b;color:#fff;padding:14px 16px;border-radius:14px;font:600 15px/1.4 system-ui,sans-serif';
  d.textContent = 'Er liep iets mis bij het laden. Vernieuw de pagina (op de computer Ctrl+Shift+R) of open ze in een privévenster. Blijft dit? Controleer of index.html, app.js en style.css allemaal de nieuwste versie zijn.';
  document.body.append(d);
});

/* ================= INSTELLINGEN (hier kan je namen en kleuren aanpassen) ================= */
const MEMBERS = [
  { id: 'mama', name: 'Silke', color: 'var(--m-mama)' },
  { id: 'papa', name: 'Kjell', color: 'var(--m-papa)' },
  { id: 'ila',  name: 'Ila',  color: 'var(--m-ila)', kid: true },
  { id: 'ell',  name: 'Ell',  color: 'var(--m-ell)', kid: true },
];
const COLORS = {
  feest: { name: 'Feestdag',             short: 'Feestdag', hex: '#F7E27A' },
  // only: bij welke gezinsleden de kleur mag (weglaten = bij iedereen)
  vak:   { name: 'Vakantie – geen opvang', short: 'Geen opvang', hex: '#F8CFDB', only: ['ila', 'ell'] },
  vakd:  { name: 'Vakantie – opvang (M&P / O&O / Thuis / Kamp)', short: 'Opvang', hex: '#E0709A', light: true, only: ['ila', 'ell'], labels: ['M&P', 'O&O', 'Thuis', 'Kamp'] },
  woe:   { name: 'Woensdagmiddag (M&P / O&O / Thuis)', short: 'Woensdagmiddag', hex: '#9CD3A6', only: ['ila', 'ell'], labels: ['M&P', 'O&O', 'Thuis'] },
  silke: { name: 'Verlof Silke',    short: 'Silke',    hex: '#F8B878', only: ['mama'] },
  kjell: { name: 'Verlof Kjell',    short: 'Kjell',    hex: '#8EC1EA', only: ['papa'] },
};
const LABELS = [...new Set(Object.values(COLORS).flatMap(c => c.labels || []))]; // alle afkortingen
const DATA_PATH = 'data.json';
const PBKDF2_ITER = 600000;

const MONTHS = ['Januari','Februari','Maart','April','Mei','Juni','Juli','Augustus','September','Oktober','November','December'];
const WD_SHORT = ['ma','di','wo','do','vr','za','zo'];
const WD_LONG = ['maandag','dinsdag','woensdag','donderdag','vrijdag','zaterdag','zondag'];

/* ================= KIJKMODUS (link met ?kijken) ================= */
// Voor de grootouders: alles zien, niets wijzigen. Wordt op het toestel onthouden; ?bewerken zet het terug uit.
const VIEW = (() => {
  const q = location.search, k = /[?&]kijken\b/.test(q);
  try {
    if (k) localStorage.setItem('gp.mode', 'view');
    if (/[?&]bewerken\b/.test(q)) localStorage.removeItem('gp.mode');
    return k || localStorage.getItem('gp.mode') === 'view';
  } catch { return k; }
})();
if (VIEW) {
  document.body.classList.add('viewonly');
  document.querySelector('link[rel=manifest]')?.setAttribute('href', 'manifest-kijken.webmanifest');
  document.querySelector('meta[name=apple-mobile-web-app-title]')?.setAttribute('content', 'Kalender');
}

// Welke rijen worden getoond: in de kijkmodus enkel de kinderen
const ROWS = VIEW ? MEMBERS.filter(m => m.kid) : MEMBERS;
const shownColors = () => Object.values(COLORS).filter(c => !c.only || c.only.some(id => ROWS.some(r => r.id === id)));

/* ================= HULPJES ================= */
const $ = s => document.querySelector(s);
const on = (sel, ev, fn, opt) => { const el = document.querySelector(sel); if (el) el.addEventListener(ev, fn, opt); }; // ontbrekend element = geen fout
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const toIso = dt => iso(dt.getFullYear(), dt.getMonth(), dt.getDate());
const addDays = (dt, n) => new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + n);
const dow = dt => (dt.getDay() + 6) % 7; // ma=0 … zo=6
const dim = (y, m) => new Date(y, m + 1, 0).getDate();
const todayIso = () => toIso(new Date());
const clone = o => JSON.parse(JSON.stringify(o));
const uid = () => Math.random().toString(36).slice(2, 10);
const fmtLong = s => { const d = parse(s); return `${WD_LONG[dow(d)]} ${d.getDate()} ${MONTHS[d.getMonth()].toLowerCase()} ${d.getFullYear()}`; };
const fmtShort = s => { const d = parse(s); return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`; };
const memberName = id => MEMBERS.find(m => m.id === id)?.name || id;
const isMobile = () => matchMedia('(max-width:760px)').matches;
const isKid = id => !!MEMBERS.find(m => m.id === id)?.kid;
const allowed = (c, m) => !c || !COLORS[c]?.only || COLORS[c].only.includes(m);
const onlyNames = c => MEMBERS.filter(m => allowed(c, m.id)).map(m => m.name).join(' en ');
const notAllowedMsg = c => `${COLORS[c].short} kan enkel bij ${onlyNames(c)}`;

function toast(msg, canUndo) {
  const t = $('#toast'); t.textContent = msg; t.classList.toggle('act', !!canUndo);
  if (canUndo) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Ongedaan'; b.onclick = () => { t.classList.remove('show'); undo(); }; t.append(b); }
  t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show', 'act'), canUndo ? 4500 : 2600);
}

/* ================= FEESTDAGEN & SCHOOLVAKANTIES ================= */
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4,
    f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30,
    i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
    mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, mo - 1, da);
}
const holCache = {}, vacCache = {};
function holidays(y) { // Belgische wettelijke feestdagen
  if (holCache[y]) return holCache[y];
  const e = easter(y), map = new Map();
  const add = (dt, n) => map.set(toIso(dt), n);
  add(new Date(y, 0, 1), 'Nieuwjaar');
  add(addDays(e, 1), 'Paasmaandag');
  add(new Date(y, 4, 1), 'Dag van de Arbeid');
  add(addDays(e, 39), 'O.L.H.-Hemelvaart');
  add(addDays(e, 50), 'Pinkstermaandag');
  add(new Date(y, 6, 21), 'Nationale feestdag');
  add(new Date(y, 7, 15), 'O.L.V.-Hemelvaart');
  add(new Date(y, 10, 1), 'Allerheiligen');
  add(new Date(y, 10, 11), 'Wapenstilstand');
  add(new Date(y, 11, 25), 'Kerstmis');
  return holCache[y] = map;
}
function schoolYear(Y, map) { // Vlaamse vakantieregeling, schooljaar sept Y – aug Y+1
  const range = (start, n, name) => { for (let i = 0; i < n; i++) map.set(toIso(addDays(start, i)), name); };
  const nov1 = new Date(Y, 10, 1), dn = dow(nov1);
  range(dn === 6 ? addDays(nov1, 1) : addDays(nov1, -dn), 7, 'Herfstvakantie');
  const x = new Date(Y, 11, 25), dx = dow(x);
  range(dx >= 5 ? addDays(x, 7 - dx) : addDays(x, -dx), 14, 'Kerstvakantie');
  const e = easter(Y + 1);
  range(addDays(e, 1 - 49), 7, 'Krokusvakantie');
  let ps;
  if (e.getMonth() === 2) ps = addDays(e, 1);
  else if (e.getMonth() === 3 && e.getDate() > 15) ps = addDays(e, -13);
  else { ps = new Date(Y + 1, 3, 1); while (dow(ps) !== 0) ps = addDays(ps, 1); }
  range(ps, 14, 'Paasvakantie');
  range(addDays(e, 39), 2, 'Hemelvaart (brugdag)');
  range(new Date(Y + 1, 6, 1), 62, 'Zomervakantie');
}
function vacations(y) {
  if (vacCache[y]) return vacCache[y];
  const map = new Map(); schoolYear(y - 1, map); schoolYear(y, map);
  return vacCache[y] = map;
}

/* ================= TOESTAND ================= */
const S = {
  cfg: null, data: null, base: null, sha: null,
  year: new Date().getFullYear(), month: new Date().getMonth(),
  tool: 'view', labels: {}, undo: [],
  dirty: false, saving: false, again: false, timer: 0,
};
const emptyData = () => ({ version: 1, cells: {}, notes: [], repeats: [], settings: { autoFeest: true, autoVak: true } });
function normalize(d) {
  const n = emptyData();
  if (d && typeof d === 'object') {
    if (d.cells && typeof d.cells === 'object') n.cells = d.cells;
    if (Array.isArray(d.notes)) n.notes = d.notes.filter(x => x && x.id && x.from && x.to);
    if (Array.isArray(d.repeats)) n.repeats = d.repeats.filter(x => x && x.id && COLORS[x.c]);
    if (d.settings) Object.assign(n.settings, d.settings);
  }
  return n;
}

/* ================= KLEUR VAN EEN VAKJE ================= */
function repeatHits(r, s) {
  if (s < r.from || s > r.to) return false;
  const d = parse(s); if (dow(d) !== +r.wd) return false;
  if ((+r.step || 1) === 1) return true;
  const a = addDays(parse(r.from), -dow(parse(r.from)));
  const weeks = Math.round((addDays(d, -dow(d)) - a) / 864e5 / 7);
  return weeks % (+r.step) === 0;
}
function resolveBase(s, m) { // zonder handmatige aanpassing; feestdag > herhaling > schoolvakantie
  const y = +s.slice(0, 4), st = S.data.settings, we = dow(parse(s)) >= 5; // automatische kleuren nooit in het weekend
  if (st.autoFeest && !we && holidays(y).has(s)) return { c: 'feest', l: '', src: 'auto', why: holidays(y).get(s) };
  for (let i = S.data.repeats.length - 1; i >= 0; i--) {
    const r = S.data.repeats[i];
    if (r.c === 'woe' && st.autoVak && !we && vacations(y).has(s)) continue; // geen woensdagmiddag in de schoolvakantie
    if (r.m === m && allowed(r.c, m) && repeatHits(r, s)) return { c: r.c, l: r.l || '', src: 'repeat' };
  }
  if (st.autoVak && !we && MEMBERS.find(x => x.id === m)?.kid && vacations(y).has(s)) return { c: 'vak', l: '', src: 'auto', why: vacations(y).get(s) };
  return null;
}
// Zijn Silke (oranje) of Kjell (blauw) vrij op deze dag?
const FREE_COLORS = ['silke', 'kjell'];
function parentFree(s) {
  return MEMBERS.filter(m => !m.kid).some(m => FREE_COLORS.includes(resolveOwn(s, m.id)?.c));
}
function resolveOwn(s, m) { // eigen kleur van het vakje, zonder de automatische "Wij"
  const v = S.data.cells[s + '|' + m];
  if (v !== undefined) return v.c && allowed(v.c, m) ? { c: v.c, l: v.l || '', src: 'hand', keep: !!v.keep } : null;
  return resolveBase(s, m);
}
const WIJ = 'Thuis'; // afkorting als Silke of Kjell vrij is
// Hernoemde afkortingen: oude waarden in data.json worden bij het laden één keer omgezet en bewaard.
const LABEL_RENAMES = { 'Wij': 'Thuis' };
function migrate(d) {
  let n = 0;
  for (const v of Object.values(d.cells)) if (v && LABEL_RENAMES[v.l]) { v.l = LABEL_RENAMES[v.l]; n++; }
  for (const r of d.repeats) if (LABEL_RENAMES[r.l]) { r.l = LABEL_RENAMES[r.l]; n++; }
  return n;
}
const labelsOf = c => COLORS[c]?.labels || [];
const curLabel = c => labelsOf(c).includes(S.labels[c]) ? S.labels[c] : (labelsOf(c)[0] || '');
function withWij(r, s, m) { // schoolvrije dag (lichtroze) + ouder vrij = opvang "Wij"
  if (r && r.c === 'vak' && !r.keep && isKid(m) && parentFree(s)) return { c: 'vakd', l: WIJ, src: 'wij' };
  return r;
}
function resolve(s, m) { return withWij(resolveOwn(s, m), s, m); }
function setCell(s, m, c, l) {
  if (!allowed(c, m)) return false;
  const k = s + '|' + m, auto = withWij(resolveBase(s, m), s, m);
  if (!c) { if (auto) S.data.cells[k] = { c: null }; else delete S.data.cells[k]; return true; }
  if (c === 'vak' && isKid(m) && parentFree(s)) { S.data.cells[k] = { c: 'vak', keep: 1 }; return true; } // bewust "geen opvang"
  if (auto && auto.c === c && (auto.l || '') === (l || '')) delete S.data.cells[k];
  else S.data.cells[k] = l ? { c, l } : { c };
  return true;
}

/* ================= VERSLEUTELING ================= */
const te = new TextEncoder(), td = new TextDecoder();
const b64 = buf => { let s = ''; new Uint8Array(buf).forEach(b => s += String.fromCharCode(b)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0));
async function deriveKey(pw, salt, iter) {
  const k = await crypto.subtle.importKey('raw', te.encode(pw), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function encryptCfg(obj, pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(pw, salt, PBKDF2_ITER);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(JSON.stringify(obj)));
  return { v: 1, i: PBKDF2_ITER, salt: b64(salt), iv: b64(iv), ct: b64(ct) };
}
async function decryptCfg(c, pw) {
  const key = await deriveKey(pw, unb64(c.salt), c.i || PBKDF2_ITER);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(c.iv) }, key, unb64(c.ct));
  return JSON.parse(td.decode(pt));
}

/* ================= GITHUB ================= */
class GhError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
async function gh(cfg, method, path, body) {
  let res;
  try {
    res = await fetch(`https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}${path}`, {
      method, cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${cfg.token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (e) { throw new GhError(0, 'Geen verbinding'); }
  if (!res.ok) { let m = ''; try { m = (await res.json()).message; } catch {} throw new GhError(res.status, m || res.statusText); }
  return res.status === 204 ? null : res.json();
}
async function ghLoad(cfg) {
  try {
    const r = await gh(cfg, 'GET', `/contents/${DATA_PATH}?t=${Date.now()}`);
    return { data: normalize(JSON.parse(td.decode(unb64(r.content)))), sha: r.sha };
  } catch (e) { if (e.status === 404) return { data: emptyData(), sha: null }; throw e; }
}
async function ghSave(cfg, data, sha, msg) {
  const body = { message: msg || 'Kalender bijgewerkt', content: b64(te.encode(JSON.stringify(data, null, 1))) };
  if (sha) body.sha = sha;
  const r = await gh(cfg, 'PUT', `/contents/${DATA_PATH}`, body);
  return r.content.sha;
}

/* ================= SYNCHRONISEREN ================= */
function setStatus(kind, text) { if (VIEW && kind === 'ok') text = 'Up-to-date'; const s = $('#status'); s.className = 'status ' + kind; s.querySelector('span').textContent = text; }
function diff(a, b) {
  const p = { cells: {}, notes: {}, repeats: {}, settings: null };
  for (const k of new Set([...Object.keys(a.cells), ...Object.keys(b.cells)]))
    if (JSON.stringify(a.cells[k]) !== JSON.stringify(b.cells[k])) p.cells[k] = b.cells[k] ?? null;
  for (const key of ['notes', 'repeats']) {
    const am = new Map(a[key].map(x => [x.id, x])), bm = new Map(b[key].map(x => [x.id, x]));
    for (const id of new Set([...am.keys(), ...bm.keys()]))
      if (JSON.stringify(am.get(id)) !== JSON.stringify(bm.get(id))) p[key][id] = bm.get(id) ?? null;
  }
  if (JSON.stringify(a.settings) !== JSON.stringify(b.settings)) p.settings = b.settings;
  return p;
}
const emptyPatch = p => !Object.keys(p.cells).length && !Object.keys(p.notes).length && !Object.keys(p.repeats).length && !p.settings;
function applyPatch(r, p) {
  const d = clone(r);
  for (const [k, v] of Object.entries(p.cells)) { if (v === null) delete d.cells[k]; else d.cells[k] = v; }
  for (const key of ['notes', 'repeats']) for (const [id, v] of Object.entries(p[key])) {
    const i = d[key].findIndex(x => x.id === id);
    if (v === null) { if (i >= 0) d[key].splice(i, 1); } else if (i >= 0) d[key][i] = v; else d[key].push(v);
  }
  if (p.settings) d.settings = p.settings;
  return d;
}
function changed() {
  if (VIEW) return;
  S.dirty = true; setStatus('busy', 'Opslaan…');
  clearTimeout(S.timer); S.timer = setTimeout(save, 1200);
}
async function save() {
  if (S.saving) { S.again = true; return; }
  S.saving = true;
  try {
    for (let tries = 0; tries < 5; tries++) {
      const snap = clone(S.data);
      if (emptyPatch(diff(S.base, snap))) { S.dirty = false; break; }
      try {
        S.sha = await ghSave(S.cfg, snap, S.sha);
        S.base = snap;
        if (emptyPatch(diff(S.base, S.data))) { S.dirty = false; break; }
      } catch (e) {
        if (e.status === 409 || e.status === 422) { // iemand anders heeft intussen bewaard: samenvoegen
          const p = diff(S.base, S.data), r = await ghLoad(S.cfg);
          S.base = r.data; S.sha = r.sha; S.data = applyPatch(r.data, p); migrate(S.data); render();
          continue;
        }
        throw e;
      }
    }
    setStatus(S.dirty ? 'busy' : 'ok', S.dirty ? 'Opslaan…' : 'Opgeslagen');
  } catch (e) {
    if (e.status === 401) setStatus('bad', 'Sleutel ongeldig of verlopen');
    else if (e.status === 403 || e.status === 404) setStatus('bad', 'Geen schrijfrechten op de repo');
    else setStatus('bad', 'Niet opgeslagen – opnieuw proberen');
    clearTimeout(S.timer); S.timer = setTimeout(save, 15000);
  } finally {
    S.saving = false;
    if (S.again) { S.again = false; save(); }
  }
}
async function poll() {
  if (!S.cfg || S.dirty || S.saving || document.hidden) return;
  try {
    const r = await ghLoad(S.cfg);
    if (S.dirty || S.saving) return;
    if (r.sha !== S.sha) { S.data = r.data; S.base = clone(r.data); S.sha = r.sha; S.undo = []; updUndo(); if (migrate(S.data)) changed(); render(); toast('Kalender bijgewerkt met wijzigingen van een ander toestel'); }
    setStatus('ok', 'Opgeslagen');
  } catch (e) { if (e.status === 401) setStatus('bad', 'Sleutel ongeldig of verlopen'); }
}
on('#status', 'click', () => { if ($('#status').classList.contains('bad')) save(); });
addEventListener('beforeunload', e => { if (S.dirty) { e.preventDefault(); e.returnValue = ''; } });

/* ================= ONGEDAAN MAKEN ================= */
function pushUndo() { if (VIEW) return;
   S.undo.push(JSON.stringify(S.data)); if (S.undo.length > 60) S.undo.shift(); updUndo(); }
function updUndo() { $('#undoBtn').disabled = !S.undo.length; }
function undo() { if (!S.undo.length) return; S.data = JSON.parse(S.undo.pop()); updUndo(); render(); changed(); toast('Ongedaan gemaakt'); }
on('#undoBtn', 'click', undo);
addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !$('#dlg').open && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) { e.preventDefault(); undo(); }
});

/* ================= GEREEDSCHAP ================= */
const ICON = {
  view: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  gom: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 20H8l-5-5 10-10 8 8-7 7"/><path d="M7 10l7 7"/></svg>',
  note: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>',
};
const TOOLS = [
  { id: 'view', name: 'Bekijken', sw: `<span class="sw" style="background:var(--wk)">${ICON.view}</span>` },
  ...Object.entries(COLORS).map(([id, c]) => ({ id, name: c.short, sw: `<span class="sw" style="background:${c.hex}"></span>` })),
  { id: 'gom', name: 'Gom', sw: `<span class="sw" style="background:var(--paper)">${ICON.gom}</span>` },
  { id: 'note', name: 'Notitie', sw: `<span class="sw" style="background:var(--paper)">${ICON.note}</span>` },
];
function renderTools() {
  if (VIEW) S.tool = 'view';
  $('#tools').innerHTML = TOOLS.map(t => `<button class="tool" role="radio" data-tool="${t.id}" aria-checked="${S.tool === t.id}" title="${esc(COLORS[t.id]?.name || t.name)}">${t.sw}<span class="tn">${esc(t.name)}</span></button>`).join('');
  const labs = labelsOf(S.tool), cl = curLabel(S.tool);
  $('#labelPick').hidden = !labs.length;
  $('#labelPick').style.setProperty('--segc', COLORS[S.tool]?.hex || '');
  $('#labelPick').style.setProperty('--segt', COLORS[S.tool]?.light ? '#fff' : '#2a2730');
  $('#labelPick').innerHTML = '<span class="muted small">Afkorting:</span>' + labs.map(l => `<button class="seg" data-label="${esc(l)}" aria-pressed="${l === cl}">${esc(l)}</button>`).join('');
  document.body.classList.toggle('painting', S.tool !== 'view');
  const off = COLORS[S.tool]?.only ? MEMBERS.filter(m => !allowed(S.tool, m.id)).map(m => `#gridWrap .d[data-m="${m.id}"]`) : [];
  if ($('#restrictCss')) $('#restrictCss').textContent = off.length ? `${off.join(',')}{cursor:not-allowed;opacity:.45}${off.map(x => x + '.sel').join(',')}{box-shadow:none;filter:none}` : '';
  const h = {
    view: 'Tik op een dag om de details te zien, het label te wijzigen of notities te bewerken.',
    gom: 'Sleep over dagen om de kleur weg te halen – ook automatische feestdagen en vakanties.',
    note: 'Sleep over de dagen (en gezinsleden) waarvoor je een notitie wil schrijven.',
  }[S.tool] || `Sleep over de dagen om ze “${COLORS[S.tool].name}” te kleuren${labelsOf(S.tool).length ? ` met afkorting ${curLabel(S.tool)}` : ''}. ${COLORS[S.tool].only ? ` Kan enkel bij ${onlyNames(S.tool)}.` : ''} Shift-klik duidt een hele reeks aan.`;
  $('#toolHint').textContent = h;
  if ($('#mHint')) $('#mHint').textContent = S.tool === 'view' ? 'Tik op een dag voor details · veeg opzij voor een andere maand'
    : S.tool === 'note' ? 'Houd een dag vast en sleep om een notitie te maken'
    : `Tik = 1 dag · vasthouden en slepen = meer dagen${COLORS[S.tool]?.only ? ' · ' + onlyNames(S.tool) : ''}`;
  if (isMobile()) requestAnimationFrame(setTb);
}
on('#tools', 'click', e => { const b = e.target.closest('.tool'); if (b) { S.tool = b.dataset.tool; renderTools(); } });
on('#labelPick', 'click', e => { const b = e.target.closest('.seg'); if (b) { S.labels[S.tool] = b.dataset.label; renderTools(); } });

function renderLegend() {
  $('#legend').innerHTML = shownColors().map(c => `<span><i style="background:${c.hex}"></i>${esc(c.name)}</span>`).join('') +
    '<span><i style="background:var(--wk)"></i>Weekend</span><span><i style="background:var(--none)"></i>Niet-bestaande dag</span>';
}

/* ================= KALENDER TEKENEN ================= */
let cellMap = new Map(), anchor = null;
function cellHtml(s, m, r, c, extra) {
  const v = resolve(s, m), d = parse(s), we = dow(d) >= 5;
  const cls = ['d', we && 'wk', v && 'c-' + v.c, s === todayIso() && 'today'].filter(Boolean).join(' ');
  const why = v?.why ? ` · ${v.why}` : '';
  const title = `${fmtLong(s)} · ${memberName(m)}${v ? ' · ' + COLORS[v.c].name + (v.l ? ' ' + v.l : '') + why : ''}`;
  return `<td class="${cls}" data-r="${r}" data-c="${c}" data-d="${s}" data-m="${m}" title="${esc(title)}">${v?.l ? `<span class="lb">${esc(v.l)}</span>` : ''}${extra || ''}</td>`;
}
function noteOverlays(y, m, transposed) { // geeft map "datum|lid" -> html voor de notitievakjes
  const out = {}, ms = iso(y, m, 1), me = iso(y, m, dim(y, m));
  for (const n of S.data.notes) {
    if (n.to < ms || n.from > me) continue;
    const a = n.from < ms ? ms : n.from, b = n.to > me ? me : n.to;
    const nd = parse(b).getDate() - parse(a).getDate() + 1;
    const idx = ROWS.map((x, i) => n.members.includes(x.id) ? i : -1).filter(i => i >= 0);
    const runs = []; for (const i of idx) { const r = runs[runs.length - 1]; if (r && r[1] === i - 1) r[1] = i; else runs.push([i, i]); }
    for (const [i0, i1] of runs) {
      const nm = i1 - i0 + 1, w = transposed ? nm : nd, h = transposed ? nd : nm;
      const key = a + '|' + ROWS[i0].id;
      out[key] = (out[key] || '') + `<div class="note" style="width:calc(${w * 100}% + ${w - 3}px);height:calc(${h * 100}% + ${h - 3}px)" title="${esc(n.text)}"><span>${esc(n.text)}</span></div>`;
    }
  }
  return out;
}
function renderYear(only) { // only = maandnummer voor de maandweergave op computer/tablet
  const y = S.year, one = only !== undefined, cols = one ? dim(y, only) : 31, t = todayIso();
  let h = `<table class="cal${one ? ' big' : ''}"><colgroup><col class="cm"><col class="cl">` + '<col>'.repeat(cols) + '</colgroup><thead><tr><th>Maand</th><th>Lid</th>';
  for (let d = 1; d <= cols; d++) {
    if (!one) { h += `<th>${d}</th>`; continue; }
    const s = iso(y, only, d), wd = dow(parse(s));
    h += `<th class="${wd >= 5 ? 'wkh' : ''} ${s === t ? 'today' : ''}"><small>${WD_SHORT[wd]}</small>${d}</th>`;
  }
  h += '</tr></thead><tbody>';
  for (const m of one ? [only] : [...Array(12).keys()]) {
    const n = dim(y, m), ov = noteOverlays(y, m, false);
    ROWS.forEach((mb, i) => {
      const r = m * ROWS.length + i;
      h += `<tr class="${i === ROWS.length - 1 ? 'last' : ''}">`;
      if (i === 0) h += `<th class="mon" rowspan="${ROWS.length}" data-month="${m}">${MONTHS[m]}</th>`;
      h += `<th class="lid">${esc(mb.name)}</th>`;
      for (let d = 1; d <= cols; d++) {
        if (d > n) { h += '<td class="d x"></td>'; continue; }
        const s = iso(y, m, d);
        h += cellHtml(s, mb.id, r, d, ov[s + '|' + mb.id]);
      }
      h += '</tr>';
    });
  }
  return h + '</tbody></table>';
}
function renderMonth() {
  const y = S.year, m = S.month, n = dim(y, m), ov = noteOverlays(y, m, true), t = todayIso();
  let h = '<table class="mcal"><colgroup><col class="cd">' + '<col>'.repeat(ROWS.length) + '</colgroup><thead><tr><th></th>' +
    ROWS.map(x => `<th>${esc(x.name)}</th>`).join('') + '</tr></thead><tbody>';
  for (let d = 1; d <= n; d++) {
    const s = iso(y, m, d), dd = parse(s);
    h += `<tr class="${dow(dd) >= 5 ? 'wkr' : ''} ${s === t ? 'today' : ''}"><th class="day">${d}<small>${WD_SHORT[dow(dd)]}</small></th>`;
    ROWS.forEach((mb, i) => { h += cellHtml(s, mb.id, d, i, ov[s + '|' + mb.id]); });
    h += '</tr>';
  }
  return h + '</tbody></table>';
}
function render() {
  if (!S.data) return;
  $('#yearTitle').textContent = S.year;
  $('#thisYear').textContent = S.year;
  $('#subTitle').innerHTML = 'Gezinsplanner – ' + ROWS.map(m => esc(m.name)).join(' – ');
  document.title = `Gezinsplanner ${S.year}`;
  const mob = isMobile();
  $('#monthTabs').innerHTML = MONTHS.map((n, i) => `<button role="tab" data-m="${i}" aria-selected="${i === S.month}">${n.slice(0, 3)}</button>`).join('');
  const monthMode = mob || S.view === 'month';
  document.body.classList.toggle('monthview', monthMode);
  document.querySelectorAll('#viewToggle [data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === (monthMode ? 'month' : 'year')));
  $('#gridWrap').innerHTML = mob ? renderMonth() : monthMode ? renderYear(S.month) : renderYear();
  cellMap = new Map();
  document.querySelectorAll('#gridWrap td.d[data-d]').forEach(td => cellMap.set(td.dataset.r + ',' + td.dataset.c, td));
  if (monthMode) { const b = $('#monthTabs [aria-selected=true]'), w = $('#monthTabs'); if (b) w.scrollLeft = b.offsetLeft - (w.clientWidth - b.offsetWidth) / 2; }
  setTb();
}
let lastMob = null;
try { S.view = localStorage.getItem('gp.view') === 'month' ? 'month' : 'year'; } catch { S.view = 'year'; }
on('#viewToggle', 'click', e => {
  const b = e.target.closest('[data-v]'); if (!b) return;
  S.view = b.dataset.v; try { localStorage.setItem('gp.view', S.view); } catch {}
  if (S.view === 'month' && S.year === new Date().getFullYear() && !render.picked) S.month = new Date().getMonth();
  render();
});
addEventListener('keydown', e => {
  if (S.view !== 'month' || isMobile() || $('#dlg').open || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
  if (e.key === 'ArrowLeft') shiftMonth(-1); else if (e.key === 'ArrowRight') shiftMonth(1);
});
const setTb = () => {
  const mob = isMobile(), st = document.documentElement.style;
  st.setProperty('--tb', (mob ? $('#monthTabs').offsetHeight : $('#toolbar').offsetHeight) + 'px');
  st.setProperty('--bb', (mob ? $('#toolbar').offsetHeight : 0) + 'px');
};
addEventListener('resize', () => { const m = isMobile(); if (m !== lastMob) { lastMob = m; render(); } setTb(); });
on('#monthTabs', 'click', e => { const b = e.target.closest('[data-m]'); if (b) { S.month = +b.dataset.m; render.picked = true; render(); } });
on('#prevYear', 'click', () => { S.year--; render(); });
on('#nextYear', 'click', () => { S.year++; render(); });
on('#thisYear', 'click', () => { S.year = new Date().getFullYear(); S.month = new Date().getMonth(); render(); scrollToToday(); });
on('#gridWrap', 'click', e => { const th = e.target.closest('th.mon'); if (th) { S.month = +th.dataset.month; render.picked = true; if (S.view === 'year') { S.view = 'month'; try { localStorage.setItem('gp.view', 'month'); } catch {} } render(); } });
function shiftMonth(n) {
  let m = S.month + n, y = S.year;
  if (m < 0) { m = 11; y--; } else if (m > 11) { m = 0; y++; }
  S.month = m; S.year = y; render();
}
function scrollToToday() {
  if (!isMobile()) return;
  const t = $('#gridWrap tr.today');
  if (t) { const top = t.getBoundingClientRect().top + scrollY - innerHeight / 3; scrollTo({ top: Math.max(0, top) }); }
}

/* ================= SELECTEREN: muis = slepen, vinger = tikken of vasthouden en slepen ================= */
let drag = null, press = null;
function markSel(a, b) {
  document.querySelectorAll('#gridWrap .d.sel').forEach(x => x.classList.remove('sel'));
  const out = [];
  const r1 = Math.min(a.r, b.r), r2 = Math.max(a.r, b.r), c1 = Math.min(a.c, b.c), c2 = Math.max(a.c, b.c);
  for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) {
    const td = cellMap.get(r + ',' + c); if (td) { td.classList.add('sel'); out.push({ d: td.dataset.d, m: td.dataset.m }); }
  }
  return out;
}
const rc = td => ({ r: +td.dataset.r, c: +td.dataset.c });
const cellAt = (x, y) => document.elementFromPoint(x, y)?.closest('#gridWrap td.d[data-d]');
function startDrag(td, useAnchor) {
  const start = useAnchor && anchor ? anchor : rc(td);
  drag = { a: start, b: rc(td), sel: [] };
  drag.sel = markSel(drag.a, drag.b);
  document.body.classList.add('dragging');
}
function moveDrag(x, y) {
  if (!drag) return;
  const el = cellAt(x, y);
  if (el) { const p = rc(el); if (p.r !== drag.b.r || p.c !== drag.b.c) { drag.b = p; drag.sel = markSel(drag.a, drag.b); } }
  const topEdge = isMobile() ? (parseInt(getComputedStyle(document.documentElement).getPropertyValue('--tb')) || 0) + 50 : 70;
  const botEdge = innerHeight - (isMobile() ? (parseInt(getComputedStyle(document.documentElement).getPropertyValue('--bb')) || 0) + 40 : 50);
  if (y < topEdge) scrollBy(0, -14); else if (y > botEdge) scrollBy(0, 14);
  const w = $('#gridWrap'), r = w.getBoundingClientRect();
  if (x < r.left + 40) w.scrollLeft -= 14; else if (x > r.right - 40) w.scrollLeft += 14;
}
function endDrag() {
  document.body.classList.remove('dragging');
  if (!drag) return;
  const sel = drag.sel; anchor = drag.a; drag = null;
  if (sel.length) applyTool(sel);
}
function cancelPress() { if (press) clearTimeout(press.timer); press = null; }
const G = $('#gridWrap');
G.addEventListener('pointerdown', e => {
  const td = e.target.closest('td.d[data-d]'); if (!td || e.button > 0) return;
  const touch = e.pointerType !== 'mouse';
  cancelPress();
  press = { x: e.clientX, y: e.clientY, td, touch, moved: false };
  if (!touch && S.tool !== 'view') { e.preventDefault(); startDrag(td, e.shiftKey); G.setPointerCapture(e.pointerId); press = null; return; }
  if (touch && S.tool !== 'view') press.timer = setTimeout(() => {
    if (!press || press.moved) return;
    startDrag(press.td, false); try { navigator.vibrate?.(12); } catch {}
  }, 380);
});
G.addEventListener('pointermove', e => {
  if (drag) return moveDrag(e.clientX, e.clientY);
  if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) { press.moved = true; clearTimeout(press.timer); }
});
G.addEventListener('pointerup', e => {
  if (drag) { cancelPress(); return endDrag(); }
  if (!press) return;
  const p = press; cancelPress();
  if (p.moved) return;
  const td = cellAt(e.clientX, e.clientY) || p.td;
  if (S.tool === 'view') dayDialog(td.dataset.d);
  else if (p.touch) { anchor = rc(td); applyTool([{ d: td.dataset.d, m: td.dataset.m }]); }
});
G.addEventListener('pointercancel', () => { cancelPress(); if (drag) { drag = null; document.body.classList.remove('dragging'); render(); } });
G.addEventListener('contextmenu', e => { if (e.target.closest('td.d')) e.preventDefault(); });
// Vinger: tijdens het slepen niet scrollen; opzij vegen = andere maand
let swipe = null;
G.addEventListener('touchstart', e => { const t = e.touches[0]; swipe = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, t: Date.now() } : null; }, { passive: true });
G.addEventListener('touchmove', e => {
  if (drag) { e.preventDefault(); const t = e.touches[0]; moveDrag(t.clientX, t.clientY); }
  else if (press && swipe) { const t = e.touches[0]; if (Math.hypot(t.clientX - swipe.x, t.clientY - swipe.y) > 10) { press.moved = true; clearTimeout(press.timer); } }
}, { passive: false });
G.addEventListener('touchend', e => {
  if (drag) { cancelPress(); endDrag(); return; }
  const t = e.changedTouches[0];
  if (swipe && isMobile() && Date.now() - swipe.t < 600) {
    const dx = t.clientX - swipe.x, dy = t.clientY - swipe.y;
    if (Math.abs(dx) > 70 && Math.abs(dy) < Math.abs(dx) * 0.5) { cancelPress(); shiftMonth(dx < 0 ? 1 : -1); }
  }
  swipe = null;
});

async function applyTool(sel) {
  if (S.tool === 'note') {
    const dates = sel.map(x => x.d).sort(), members = MEMBERS.map(m => m.id).filter(id => sel.some(x => x.m === id));
    const text = await askText('Notitie', `${fmtShort(dates[0])}${dates[0] !== dates[dates.length - 1] ? ' – ' + fmtShort(dates[dates.length - 1]) : ''} · ${members.map(memberName).join(', ')}`, '', 'bv. Reis oma & opa');
    if (text) { pushUndo(); S.data.notes.push({ id: uid(), from: dates[0], to: dates[dates.length - 1], members, text }); changed(); toast('Notitie toegevoegd', true); }
    render(); return;
  }
  const c = S.tool === 'gom' ? null : S.tool, l = curLabel(S.tool);
  const ok = sel.filter(x => allowed(c, x.m));
  if (!ok.length) { render(); return toast(notAllowedMsg(c)); }
  pushUndo();
  for (const x of ok) setCell(x.d, x.m, c, l);
  render(); changed();
  toast(c ? `${ok.length} ${ok.length === 1 ? 'vakje' : 'vakjes'} aangeduid${ok.length < sel.length ? ` (enkel ${onlyNames(c)})` : ''}` : `${ok.length} ${ok.length === 1 ? 'vakje' : 'vakjes'} gewist`, true);
}

/* ================= DIALOGEN ================= */
function openDlg(title, body, buttons, onOpen) {
  const dlg = $('#dlg');
  $('#dlgTitle').textContent = title;
  $('#dlgBody').innerHTML = body;
  $('#dlgFoot').innerHTML = buttons.map(b => `<button class="btn ${b.cls || ''} ${b.left ? 'left' : ''}" value="${b.id}" ${b.primary ? 'autofocus' : ''}>${esc(b.label)}</button>`).join('');
  dlg.returnValue = '';
  dlg.showModal();
  onOpen?.($('#dlgBody'));
  return new Promise(res => dlg.addEventListener('close', () => res(dlg.returnValue), { once: true }));
}
async function askText(title, sub, val, ph) {
  const r = await openDlg(title, `<p class="muted small">${esc(sub)}</p><label class="field"><span>Tekst</span><input id="dlgText" maxlength="80" value="${esc(val)}" placeholder="${esc(ph || '')}"></label>`,
    [{ id: '', label: 'Annuleren', cls: 'ghost' }, { id: 'ok', label: 'Bewaren', cls: 'primary' }], b => setTimeout(() => b.querySelector('input').focus(), 30));
  const v = $('#dlgText').value.trim();
  return r === 'ok' ? v : null;
}
const colorRadios = (name, sel, withGom) => '<div class="chips">' + Object.entries(COLORS).map(([id, c]) =>
  `<label class="chip"><input type="radio" name="${name}" value="${id}" ${sel === id ? 'checked' : ''}><i class="sw2" style="background:${c.hex}"></i>${esc(c.short)}</label>`).join('') +
  (withGom ? `<label class="chip"><input type="radio" name="${name}" value="" ${sel === '' ? 'checked' : ''}>Gom</label>` : '') + '</div>';
const labelRadios = (name, sel, c) => '<div class="chips">' + labelsOf(c).map(l => `<label class="chip"><input type="radio" name="${name}" value="${esc(l)}" ${sel === l ? 'checked' : ''}>${esc(l)}</label>`).join('') + '</div>';
const memberChecks = (sel) => '<div class="chips">' + MEMBERS.map(m => `<label class="chip"><input type="checkbox" name="mem" value="${m.id}" ${sel.includes(m.id) ? 'checked' : ''}>${esc(m.name)}</label>`).join('') + '</div>';
const radioVal = n => document.querySelector(`#dlgBody input[name="${n}"]:checked`)?.value;
function toggleLabelRow(b, colorName, rowId) {
  const upd = () => {
    const c = radioVal(colorName), row = b.querySelector('#' + rowId), name = row.dataset.name, prev = radioVal(name);
    row.hidden = !labelsOf(c).length;
    row.querySelector('.labs').innerHTML = labelRadios(name, labelsOf(c).includes(prev) ? prev : curLabel(c), c);
  };
  b.querySelectorAll(`input[name="${colorName}"]`).forEach(i => i.addEventListener('change', upd)); upd();
}

/* --- Periode --- */
on('#periodBtn', 'click', async () => {
  const t = todayIso(), def = S.tool in COLORS || S.tool === 'gom' ? (S.tool === 'gom' ? '' : S.tool) : 'vak';
  const r = await openDlg('Periode aanduiden', `
    <div class="two"><label class="field"><span>Van</span><input type="date" id="pFrom" value="${t}"></label>
    <label class="field"><span>Tot en met</span><input type="date" id="pTo" value="${t}"></label></div>
    <p class="small"><b>Voor wie?</b></p>${memberChecks(['ila', 'ell'])}
    <p class="small"><b>Kleur</b></p>${colorRadios('pc', def, true)}
    <div id="pLab" data-name="pl"><p class="small"><b>Afkorting</b></p><div class="labs"></div></div>
    <label class="check"><input type="checkbox" id="pWe"> Weekends overslaan</label>`,
    [{ id: '', label: 'Annuleren', cls: 'ghost' }, { id: 'ok', label: 'Aanduiden', cls: 'primary' }], b => {
      toggleLabelRow(b, 'pc', 'pLab');
      const upd = () => {
        const c = radioVal('pc') || null, ms = [...b.querySelectorAll('input[name=mem]')];
        ms.forEach(i => { const ok = allowed(c, i.value); i.disabled = !ok; if (!ok) i.checked = false; i.closest('label').style.opacity = ok ? 1 : .4; });
        if (!ms.some(i => i.checked)) ms.filter(i => !i.disabled).forEach(i => i.checked = true);
      };
      b.querySelectorAll('input[name=pc]').forEach(i => i.addEventListener('change', upd)); upd();
    });
  if (r !== 'ok') return;
  let a = $('#pFrom').value, z = $('#pTo').value; const mem = [...document.querySelectorAll('#dlgBody input[name=mem]:checked')].map(i => i.value);
  const c = radioVal('pc') || null, l = labelsOf(c).length ? radioVal('pl') : '', skip = $('#pWe').checked;
  if (!a || !z || !mem.length) return toast('Kies een begin, einde en minstens één gezinslid');
  if (z < a) [a, z] = [z, a];
  const memOk = mem.filter(m => allowed(c, m));
  if (!memOk.length) return toast(notAllowedMsg(c));
  pushUndo(); let n = 0;
  for (let d = parse(a); toIso(d) <= z; d = addDays(d, 1)) { if (skip && dow(d) >= 5) continue; for (const m of memOk) { setCell(toIso(d), m, c, l); n++; } }
  S.year = +a.slice(0, 4); render(); changed(); toast(`${n} vakjes aangepast`, true);
});

/* --- Herhaling --- */
on('#repeatBtn', 'click', repeatDialog);
function repeatText(r) {
  return `${memberName(r.m)} · ${COLORS[r.c].short}${r.l ? ' ' + r.l : ''} · ${+r.step === 2 ? 'om de week' : 'elke'} ${WD_LONG[r.wd]} · ${fmtShort(r.from)} – ${fmtShort(r.to)}`;
}
async function repeatDialog() {
  const list = S.data.repeats.length ? '<ul class="list" id="rList">' + S.data.repeats.map(r => `<li><i class="sw2" style="background:${COLORS[r.c].hex}"></i><span class="grow">${esc(repeatText(r))}</span><button type="button" data-del="${r.id}" aria-label="Verwijderen" title="Verwijderen">×</button></li>`).join('') + '</ul>' : '<p class="muted small">Nog geen herhalingen.</p>';
  const y = S.year;
  const r = await openDlg('Herhaling', `${list}
    <p class="small"><b>Nieuwe herhaling</b></p>
    <div class="two"><label class="field"><span>Gezinslid</span><select id="rM">${MEMBERS.map(m => `<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select></label>
    <label class="field"><span>Dag</span><select id="rW">${WD_LONG.map((w, i) => `<option value="${i}" ${i === 4 ? 'selected' : ''}>${w}</option>`).join('')}</select></label></div>
    ${colorRadios('rc', 'silke', false)}
    <div id="rLab" data-name="rl"><p class="small"><b>Afkorting</b></p><div class="labs"></div></div>
    <div class="two"><label class="field"><span>Van</span><input type="date" id="rF" value="${y}-01-01"></label><label class="field"><span>Tot en met</span><input type="date" id="rT" value="${y}-12-31"></label></div>
    <label class="field"><span>Hoe vaak</span><select id="rS"><option value="1">Elke week</option><option value="2">Om de week</option></select></label>
    <p class="muted small">Een herhaling kleurt automatisch. Wil je één dag anders? Kleur of gom die dag gewoon zelf.</p>`,
    [{ id: '', label: 'Sluiten', cls: 'ghost' }, { id: 'ok', label: 'Toevoegen', cls: 'primary' }],
    b => {
      toggleLabelRow(b, 'rc', 'rLab');
      const updKid = () => {
        const m = b.querySelector('#rM').value, rs = [...b.querySelectorAll('input[name=rc]')];
        rs.forEach(i => { i.closest('label').hidden = !allowed(i.value, m); });
        if (!rs.some(i => i.checked && allowed(i.value, m))) (rs.find(i => allowed(i.value, m) && i.value !== 'feest') || rs.find(i => allowed(i.value, m))).checked = true;
        b.querySelector('input[name=rc]:checked')?.dispatchEvent(new Event('change'));
      };
      b.querySelector('#rM').addEventListener('change', updKid); updKid();
      b.querySelector('#rList')?.addEventListener('click', e => {
        const id = e.target.closest('[data-del]')?.dataset.del; if (!id) return;
        pushUndo(); S.data.repeats = S.data.repeats.filter(x => x.id !== id); e.target.closest('li').remove(); render(); changed(); toast('Herhaling verwijderd', true);
      });
    });
  if (r !== 'ok') return;
  const rep = { id: uid(), m: $('#rM').value, wd: +$('#rW').value, c: radioVal('rc'), from: $('#rF').value, to: $('#rT').value, step: +$('#rS').value };
  if (labelsOf(rep.c).length) rep.l = radioVal('rl');
  if (!rep.from || !rep.to || rep.to < rep.from) return toast('Controleer de begin- en einddatum');
  if (!allowed(rep.c, rep.m)) return toast(notAllowedMsg(rep.c));
  pushUndo(); S.data.repeats.push(rep); render(); changed(); toast('Herhaling toegevoegd', true);
}

/* --- Dag bekijken --- */
async function dayDialog(s) {
  const y = +s.slice(0, 4), info = [holidays(y).get(s), vacations(y).get(s)].filter(Boolean);
  const rows = ROWS.map(m => {
    const v = resolve(s, m.id);
    const src = v ? { hand: '', repeat: ' (herhaling)', auto: ' (automatisch)', wij: ' (automatisch: Silke of Kjell vrij)' }[v.src] : '';
    return `<div class="dayrow"><b>${esc(m.name)}</b><span>${v ? `<i class="sw2" style="background:${COLORS[v.c].hex};vertical-align:-3px"></i> ${esc(COLORS[v.c].name)}${v.l ? ' · <b>' + esc(v.l) + '</b>' : ''}<span class="muted">${src}</span>` : '<span class="muted">–</span>'}</span></div>`;
  }).join('');
  const notes = S.data.notes.filter(n => n.from <= s && n.to >= s && n.members.some(id => ROWS.some(r => r.id === id)));
  const nl = notes.length ? '<ul class="list" id="nList">' + notes.map(n => `<li><span class="grow"><b>${esc(n.text)}</b><br><span class="muted small">${fmtShort(n.from)}${n.from !== n.to ? ' – ' + fmtShort(n.to) : ''} · ${n.members.map(memberName).join(', ')}</span></span><button type="button" data-edit="${n.id}" aria-label="Bewerken" title="Bewerken">✎</button><button type="button" data-del="${n.id}" aria-label="Verwijderen" title="Verwijderen">×</button></li>`).join('') + '</ul>' : '<p class="muted small">Geen notities.</p>';
  let act = null;
  await openDlg(fmtLong(s).replace(/^./, c => c.toUpperCase()), `${info.length ? `<p class="small"><b>${esc(info.join(' · '))}</b></p>` : ''}${rows}<p class="small" style="margin-top:14px"><b>Notities</b></p>${nl}`,
    VIEW ? [{ id: '', label: 'Sluiten', cls: 'primary' }] : [{ id: 'note', label: '+ Notitie', cls: 'left' }, { id: '', label: 'Sluiten', cls: 'primary' }],
    b => b.querySelector('#nList')?.addEventListener('click', e => {
      const ed = e.target.closest('[data-edit]')?.dataset.edit, del = e.target.closest('[data-del]')?.dataset.del;
      if (del) { pushUndo(); S.data.notes = S.data.notes.filter(n => n.id !== del); e.target.closest('li').remove(); render(); changed(); toast('Notitie verwijderd', true); }
      if (ed) { act = ed; $('#dlg').close('edit'); }
    }));
  const rv = $('#dlg').returnValue;
  if (rv === 'edit' && act) {
    const n = S.data.notes.find(x => x.id === act);
    const t = await askText('Notitie bewerken', `${fmtShort(n.from)} – ${fmtShort(n.to)}`, n.text);
    if (t) { pushUndo(); n.text = t; render(); changed(); }
  } else if (rv === 'note') {
    const t = await askText('Notitie', `${fmtShort(s)} · iedereen`, '', 'bv. Verjaardag oma');
    if (t) { pushUndo(); S.data.notes.push({ id: uid(), from: s, to: s, members: MEMBERS.map(m => m.id), text: t }); render(); changed(); }
  }
}

/* ================= MEER (gsm) ================= */
on('#moreBtn', 'click', async () => {
  const st = S.data.settings;
  const it = (v, ic, t, dis) => `<button class="menuitem" value="${v}" ${dis ? 'disabled' : ''}><span>${ic}</span>${t}</button>`;
  const r = await openDlg('Meer', `<div class="sheetlist">
    ${it('undo', '↶', 'Ongedaan maken', !S.undo.length)}
    ${it('period', '⇥', 'Periode aanduiden…')}
    ${it('repeat', '↻', 'Herhaling…')}
    <hr>
    ${it('pdfm', '▤', `PDF van ${MONTHS[S.month].toLowerCase()} ${S.year}`)}
    ${it('pdfy', '▦', `PDF van heel ${S.year}`)}
    <hr>
    <label class="check"><input type="checkbox" id="mFeest" ${st.autoFeest ? 'checked' : ''}> Feestdagen automatisch</label>
    <label class="check"><input type="checkbox" id="mVak" ${st.autoVak ? 'checked' : ''}> Schoolvakanties automatisch (geen opvang)</label>
    <hr>
    ${it('backup', '⤓', 'Back-up downloaden')}
    <label class="menuitem" for="restoreFile"><span>⤒</span>Back-up terugzetten…</label>
    ${it('logout', '⎋', 'Uitloggen op dit toestel')}
  </div>`, [{ id: '', label: 'Sluiten', cls: 'primary' }], b => {
    b.querySelector('#mFeest').addEventListener('change', e => { pushUndo(); S.data.settings.autoFeest = e.target.checked; render(); changed(); });
    b.querySelector('#mVak').addEventListener('change', e => { pushUndo(); S.data.settings.autoVak = e.target.checked; render(); changed(); });
  });
  const map = { undo: '#undoBtn', period: '#periodBtn', repeat: '#repeatBtn', pdfy: '#pdfYearBtn', backup: '#backupBtn', restore: '#restoreBtn', logout: '#logoutBtn' };
  if (r === 'pdfm') pdfMonth(S.month);
  else if (map[r]) $(map[r]).click();
});

/* ================= MENU ================= */
const menu = $('#menu');
on('#menuBtn', 'click', e => {
  e.stopPropagation();
  if (!menu.hidden) { menu.hidden = true; return; }
  $('#optFeest').checked = S.data.settings.autoFeest; $('#optVak').checked = S.data.settings.autoVak;
  menu.hidden = false;
  const r = $('#menuBtn').getBoundingClientRect(), w = menu.offsetWidth;
  menu.style.top = (r.bottom + 8 + menu.offsetHeight > innerHeight ? Math.max(8, r.top - menu.offsetHeight - 8) : r.bottom + 8) + 'px'; menu.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px';
});
document.addEventListener('click', e => { if (!menu.hidden && !menu.contains(e.target)) menu.hidden = true; });
on('#optFeest', 'change', e => { pushUndo(); S.data.settings.autoFeest = e.target.checked; render(); changed(); });
on('#optVak', 'change', e => { pushUndo(); S.data.settings.autoVak = e.target.checked; render(); changed(); });
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
on('#backupBtn', 'click', () => { menu.hidden = true; download(new Blob([JSON.stringify(S.data, null, 1)], { type: 'application/json' }), `gezinsplanner-backup-${todayIso()}.json`); });
on('#restoreBtn', 'click', () => { menu.hidden = true; $('#restoreFile').click(); });
on('#restoreFile', 'change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if ($('#dlg').open) { $('#dlg').close(); await new Promise(r => setTimeout(r, 60)); }
  let d; try { d = JSON.parse(await f.text()); if (!d.cells) throw 0; } catch { return toast('Dit is geen geldige back-up'); }
  const r = await openDlg('Back-up terugzetten?', '<p>De huidige kalender wordt vervangen door de back-up. Je kan dit ongedaan maken.</p>', [{ id: '', label: 'Annuleren', cls: 'ghost' }, { id: 'ok', label: 'Terugzetten', cls: 'primary' }]);
  if (r !== 'ok') return;
  pushUndo(); S.data = normalize(d); migrate(S.data); render(); changed(); toast('Back-up teruggezet', true);
});
on('#logoutBtn', 'click', () => { try { localStorage.removeItem('gp.session'); sessionStorage.removeItem('gp.session'); } catch {} location.reload(); });

/* ================= PDF ================= */
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const PDF = { wk: '#ECEAE6', none: '#B9B4BF', line: '#CFC9D6', line2: '#8F8898', ink: '#2A2730', muted: '#7B7682' };
function pdfDoc() {
  if (!window.jspdf) { toast('PDF-module nog niet geladen, probeer opnieuw'); return null; }
  return new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
}
async function savePdf(doc, name) { // gsm: via het deelmenu (bewaren in Bestanden, afdrukken, WhatsApp…)
  if (isMobile() || matchMedia('(pointer:coarse)').matches) {
    try {
      const file = new File([doc.output('blob')], name, { type: 'application/pdf' });
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; }
    } catch (e) { if (e.name === 'AbortError') return; }
  }
  doc.save(name);
}
function fit(doc, text, w) { if (doc.getTextWidth(text) <= w) return text; while (text.length > 1 && doc.getTextWidth(text + '…') > w) text = text.slice(0, -1); return text + '…'; }
function pdfHeader(doc, title) {
  doc.setFont('helvetica', 'bold'); doc.setFontSize(20); doc.setTextColor(...rgb(PDF.ink));
  doc.text(title, 105, 17, { align: 'center' });
  doc.setFontSize(8); doc.setTextColor(...rgb(PDF.muted));
  doc.text(('Gezinsplanner – ' + ROWS.map(m => m.name).join(' – ')).toUpperCase(), 105, 22.5, { align: 'center', charSpace: 0.3 });
}
function pdfLegend(doc, y) {
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7); let x = 10;
  const items = [...shownColors().map(c => [c.hex, c.name]), [PDF.wk, 'Weekend'], [PDF.none, 'Niet-bestaande dag']];
  for (const [hex, name] of items) {
    if (x + 6.3 + doc.getTextWidth(name) > 200) { x = 10; y += 4.6; } // volgende regel
    doc.setFillColor(...rgb(hex)); doc.setDrawColor(...rgb(PDF.line)); doc.roundedRect(x, y - 2.6, 5, 3.2, 0.6, 0.6, 'FD');
    doc.setTextColor(...rgb(PDF.muted)); doc.text(name, x + 6.3, y); x += 6.3 + doc.getTextWidth(name) + 5;
  }
}
function pdfCell(doc, s, m, x, y, w, h, fs) {
  const v = resolve(s, m), we = dow(parse(s)) >= 5;
  const fill = v ? COLORS[v.c].hex : we ? PDF.wk : null;
  if (fill) { doc.setFillColor(...rgb(fill)); doc.rect(x, y, w, h, 'F'); }
  if (v?.l) {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(fs); doc.setTextColor(...rgb(COLORS[v.c].light ? '#FFFFFF' : PDF.ink));
    doc.text(fit(doc, v.l, w - 0.4), x + w / 2, y + h / 2 + fs * 0.12, { align: 'center' });
  }
}
function pdfNoteBox(doc, x, y, w, h, text, fs) {
  doc.setLineDashPattern([0.8, 0.6], 0); doc.setDrawColor(...rgb(PDF.ink)); doc.setLineWidth(0.2);
  doc.roundedRect(x + 0.3, y + 0.3, w - 0.6, h - 0.6, 0.8, 0.8, 'S'); doc.setLineDashPattern([], 0);
  doc.setFont('helvetica', 'bolditalic'); doc.setFontSize(fs); doc.setTextColor(...rgb(PDF.ink));
  doc.text(fit(doc, text, w - 1.5), x + w / 2, y + h / 2 + fs * 0.12, { align: 'center' });
}
function pdfYear() {
  const doc = pdfDoc(); if (!doc) return;
  const y0 = S.year; pdfHeader(doc, `JAAROVERZICHT ${y0}`);
  const L = 10, top = 30, hh = 6, cm = 20, cl = 12, cw = (190 - cm - cl) / 31, nM = ROWS.length, rh = Math.min(9.5, 4.95 * 4 / nM), fsl = Math.min(4.4, rh * 0.85);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(6.5); doc.setTextColor(...rgb(PDF.ink));
  doc.text('MAAND', L + 1.5, top + 4); doc.text('LID', L + cm + 1.5, top + 4);
  for (let d = 1; d <= 31; d++) doc.text(String(d), L + cm + cl + (d - 0.5) * cw, top + 4, { align: 'center' });
  const notes = [];
  for (let m = 0; m < 12; m++) {
    const n = dim(y0, m), ms = iso(y0, m, 1), me = iso(y0, m, n);
    ROWS.forEach((mb, i) => {
      const y = top + hh + (m * nM + i) * rh;
      doc.setFont('helvetica', 'normal'); doc.setFontSize(6); doc.setTextColor(...rgb(PDF.ink));
      doc.text(mb.name, L + cm + 1.5, y + rh / 2 + 0.8);
      for (let d = 1; d <= 31; d++) {
        const x = L + cm + cl + (d - 1) * cw;
        if (d > n) { doc.setFillColor(...rgb(PDF.none)); doc.rect(x, y, cw, rh, 'F'); continue; }
        pdfCell(doc, iso(y0, m, d), mb.id, x, y, cw, rh, fsl);
      }
    });
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(...rgb(PDF.ink));
    doc.text(MONTHS[m], L + 1.5, top + hh + m * nM * rh + nM * rh / 2 + 1);
    for (const nt of S.data.notes) {
      if (nt.to < ms || nt.from > me) continue;
      const a = nt.from < ms ? ms : nt.from, b = nt.to > me ? me : nt.to;
      const idx = ROWS.map((x, i) => nt.members.includes(x.id) ? i : -1).filter(i => i >= 0);
      if (!idx.length) continue;
      const i0 = idx[0], i1 = idx[idx.length - 1];
      notes.push([L + cm + cl + (parse(a).getDate() - 1) * cw, top + hh + (m * nM + i0) * rh, (parse(b).getDate() - parse(a).getDate() + 1) * cw, (i1 - i0 + 1) * rh, nt.text]);
    }
  }
  // rasterlijnen
  const bottom = top + hh + 12 * nM * rh;
  doc.setDrawColor(...rgb(PDF.line)); doc.setLineWidth(0.1);
  for (let r = 0; r <= 12 * nM; r++) { if (r % nM) doc.line(L + cm, top + hh + r * rh, 200, top + hh + r * rh); }
  for (let d = 0; d <= 31; d++) doc.line(L + cm + cl + d * cw, top, L + cm + cl + d * cw, bottom);
  doc.setDrawColor(...rgb(PDF.line2)); doc.setLineWidth(0.3);
  for (let m = 0; m <= 12; m++) doc.line(L, top + hh + m * nM * rh, 200, top + hh + m * nM * rh);
  doc.line(L + cm, top, L + cm, bottom); doc.line(L + cm + cl, top, L + cm + cl, bottom);
  doc.rect(L, top, 190, bottom - top, 'S');
  for (const nb of notes) pdfNoteBox(doc, ...nb, Math.min(7, 5 * rh / 4.95));
  pdfLegend(doc, bottom + 7);
  savePdf(doc, `Jaaroverzicht-${y0}.pdf`);
}
function pdfMonth(m) {
  const doc = pdfDoc(); if (!doc) return;
  const y0 = S.year, n = dim(y0, m);
  pdfHeader(doc, `${MONTHS[m].toUpperCase()} ${y0}`);
  const L = 10, top = 30, hh = 8, cd = 20, nM = ROWS.length, cmw = nM >= 4 ? 26 : 104 / nM * 0.75, cn = 190 - cd - cmw * nM, rh = Math.min(7.6, 240 / n);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...rgb(PDF.ink));
  doc.text('DAG', L + 2, top + 5.2);
  ROWS.forEach((mb, i) => doc.text(mb.name.toUpperCase(), L + cd + (i + 0.5) * cmw, top + 5.2, { align: 'center' }));
  doc.text('NOTITIES', L + cd + nM * cmw + 2, top + 5.2);
  for (let d = 1; d <= n; d++) {
    const s = iso(y0, m, d), dd = parse(s), y = top + hh + (d - 1) * rh, we = dow(dd) >= 5;
    if (we) { doc.setFillColor(...rgb(PDF.wk)); doc.rect(L, y, cd, rh, 'F'); doc.rect(L + cd + nM * cmw, y, cn, rh, 'F'); }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...rgb(PDF.ink));
    doc.text(String(d), L + 2, y + rh / 2 + 1);
    doc.setFont('helvetica', 'normal'); doc.setTextColor(...rgb(PDF.muted)); doc.text(WD_SHORT[dow(dd)], L + 8, y + rh / 2 + 1);
    ROWS.forEach((mb, i) => pdfCell(doc, s, mb.id, L + cd + i * cmw, y, cmw, rh, 6.5));
    const info = [holidays(y0).get(s)].filter(Boolean);
    const nts = S.data.notes.filter(x => x.from <= s && x.to >= s && (x.from === s || d === 1) && x.members.some(id => ROWS.some(r => r.id === id)))
      .map(x => x.text + (x.members.length < nM ? ` (${x.members.map(memberName).join(', ')})` : '') + (x.to !== x.from ? ` t/m ${fmtShort(x.to)}` : ''));
    const line = [...info, ...nts].join(' · ');
    if (line) { doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(...rgb(PDF.ink)); doc.text(fit(doc, line, cn - 3), L + cd + nM * cmw + 2, y + rh / 2 + 0.9); }
  }
  const bottom = top + hh + n * rh;
  doc.setDrawColor(...rgb(PDF.line)); doc.setLineWidth(0.1);
  for (let d = 1; d < n; d++) doc.line(L, top + hh + d * rh, 200, top + hh + d * rh);
  doc.setDrawColor(...rgb(PDF.line2)); doc.setLineWidth(0.3);
  doc.line(L, top + hh, 200, top + hh);
  for (let i = 0; i <= nM; i++) doc.line(L + cd + i * cmw, top, L + cd + i * cmw, bottom);
  doc.rect(L, top, 190, bottom - top, 'S');
  pdfLegend(doc, bottom + 7);
  savePdf(doc, `${MONTHS[m]}-${y0}.pdf`);
}
on('#pdfYearBtn', 'click', pdfYear);
on('#pdfMonthBtn', 'click', async () => {
  if (isMobile() || S.view === 'month') return pdfMonth(S.month);
  const r = await openDlg('PDF van een maand', `<p class="muted small">${S.year}</p><div class="chips">${MONTHS.map((n, i) => `<label class="chip"><input type="radio" name="pm" value="${i}" ${i === S.month ? 'checked' : ''}>${n}</label>`).join('')}</div>`,
    [{ id: '', label: 'Annuleren', cls: 'ghost' }, { id: 'ok', label: 'PDF maken', cls: 'primary' }]);
  if (r === 'ok') { S.month = +radioVal('pm'); pdfMonth(S.month); }
});

/* ================= INSTELLEN ================= */
async function setupSubmit(e) {
  e.preventDefault();
  const err = $('#suErr'); err.textContent = ''; $('#suOut').hidden = true;
  const cfg = { owner: $('#suOwner').value.trim(), repo: $('#suRepo').value.trim(), token: $('#suToken').value.trim() };
  const pw = $('#suPw').value;
  if (pw !== $('#suPw2').value) return err.textContent = 'De twee wachtwoorden zijn niet gelijk.';
  if (pw.length < 10) return err.textContent = 'Kies een wachtwoord van minstens 10 tekens.';
  const btn = $('#suBtn'); btn.disabled = true; btn.textContent = 'Bezig…';
  try {
    let info;
    try { info = await gh(cfg, 'GET', ''); } catch (x) {
      throw new Error(x.status === 401 ? 'De toegangssleutel klopt niet of is verlopen.' : x.status === 404 ? 'Repo niet gevonden. Controleer gebruikersnaam, repo-naam en of de sleutel toegang heeft tot deze repo.' : x.status === 0 ? 'Geen verbinding met GitHub.' : 'GitHub: ' + x.message);
    }
    if (!info.private) throw new Error('Deze repo is publiek! Zet hem op Private, anders kan iedereen jullie kalender lezen.');
    const cur = await ghLoad(cfg);
    if (!cur.sha) {
      try { await ghSave(cfg, emptyData(), null, 'Kalender aangemaakt'); }
      catch (x) { throw new Error(x.status === 403 ? 'De sleutel mag niet schrijven. Geef hem “Contents: Read and write”.' : 'Kon data.json niet aanmaken: ' + x.message); }
    } else {
      try { await ghSave(cfg, cur.data, cur.sha, 'Verbinding getest'); }
      catch (x) { throw new Error(x.status === 403 ? 'De sleutel mag niet schrijven. Geef hem “Contents: Read and write”.' : 'Schrijftest mislukt: ' + x.message); }
    }
    const enc = await encryptCfg(cfg, pw);
    $('#suCode').value = `// Gezinsplanner – versleutelde instellingen (zonder wachtwoord onleesbaar)\nwindow.KALENDER_CONFIG = ${JSON.stringify(enc)};\n`;
    $('#suOut').hidden = false; $('#suToken').value = '';
  } catch (x) { err.textContent = x.message; }
  finally { btn.disabled = false; btn.textContent = 'Verbinding testen en config maken'; }
}
on('#setupForm', 'submit', setupSubmit);
on('#suCopy', 'click', async () => { try { await navigator.clipboard.writeText($('#suCode').value); toast('Gekopieerd'); } catch { $('#suCode').select(); toast('Selecteer en kopieer de tekst'); } });
on('#suDl', 'click', () => download(new Blob([$('#suCode').value], { type: 'text/javascript' }), 'config.js'));

/* ================= INLOGGEN & OPSTARTEN ================= */
const show = id => ['#lock', '#setup', '#app'].forEach(s => $(s).hidden = s !== id);
function storeSession(cfg, remember) {
  const v = JSON.stringify({ cfg, ct: window.KALENDER_CONFIG.ct });
  try { (remember ? localStorage : sessionStorage).setItem('gp.session', v); } catch {}
}
function readSession() {
  try {
    const v = JSON.parse(localStorage.getItem('gp.session') || sessionStorage.getItem('gp.session') || 'null');
    return v && v.ct === window.KALENDER_CONFIG?.ct ? v.cfg : null;
  } catch { return null; }
}
async function startApp(cfg) {
  S.cfg = cfg; show('#app'); renderTools(); renderLegend(); setTb(); setStatus('busy', 'Laden…');
  lastMob = isMobile();
  const r = await ghLoad(cfg);
  S.data = r.data; S.base = clone(r.data); S.sha = r.sha;
  setStatus('ok', 'Opgeslagen');
  if (migrate(S.data)) changed();
  render(); setTimeout(scrollToToday, 50);
  setInterval(poll, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
}
on('#lockForm', 'submit', async e => {
  e.preventDefault();
  const btn = $('#lockBtn'), err = $('#lockErr'); err.textContent = ''; btn.disabled = true; btn.textContent = 'Openen…';
  try {
    let cfg;
    try { cfg = await decryptCfg(window.KALENDER_CONFIG, $('#lockPw').value); } catch { throw new Error('Wachtwoord klopt niet.'); }
    try { await startApp(cfg); } catch (x) {
      show('#lock');
      throw new Error(x.status === 401 ? 'De toegangssleutel is verlopen. Maak een nieuwe aan (zie handleiding).' : x.status === 0 ? 'Geen verbinding met GitHub.' : 'Kon de kalender niet laden: ' + x.message);
    }
    storeSession(cfg, $('#lockRemember').checked);
  } catch (x) { err.textContent = x.message; $('#lockPw').select(); }
  finally { btn.disabled = false; btn.textContent = 'Openen'; }
});

(async function boot() {
  if (!window.isSecureContext || !crypto.subtle) { document.body.innerHTML = '<p style="padding:24px">Open de kalender via https.</p>'; return; }
  try { // altijd de nieuwste config.js ophalen (GitHub Pages bewaart bestanden tot 10 min in de browser)
    const txt = await (await fetch('config.js?t=' + Date.now(), { cache: 'no-store' })).text();
    const m = txt.match(/KALENDER_CONFIG\s*=\s*(\{[\s\S]*\})\s*;?/);
    if (m) window.KALENDER_CONFIG = JSON.parse(m[1]);
    else if (/KALENDER_CONFIG/.test(txt) && !/=\s*null/.test(txt)) $('#suErr').textContent = 'config.js is niet volledig geplakt. Kopieer de tekst opnieuw (stap 6–7).';
  } catch {}
  if (!window.KALENDER_CONFIG || /[?&]setup\b/.test(location.search)) { show('#setup'); return; }
  const cfg = readSession();
  if (cfg) {
    try { await startApp(cfg); return; }
    catch (x) { try { localStorage.removeItem('gp.session'); sessionStorage.removeItem('gp.session'); } catch {} if (x.status === 401) $('#lockErr').textContent = 'De toegangssleutel is verlopen. Maak een nieuwe aan (zie handleiding).'; }
  }
  show('#lock'); $('#lockPw').focus();
})();
}

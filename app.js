'use strict';
{
const DEMO = !!window.BR_DEMO;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const svg = (d, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

/* ---------- Stammdaten ---------- */
const STATUS = {
  interesse: { t: 'Interesse', d: '<path d="M7 11v9H4v-9zM7 11l4-8c2 0 3 1 2.500 3L13 9h5.500c1.500 0 2.300 1.200 2 2.500l-1.500 7c-.3 1-1 1.500-2 1.500H7"/>' },
  bestellt: { t: 'Bestellt', d: '<path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2M9.500 14l2 2 3.500-4"/>' },
  nichtda: { t: 'Nicht da', d: '<path d="M6 21V3h12v18M3 21h18M14 12h.01"/>' },
  spaeter: { t: 'Später nochmal', s: 'Später', d: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>' },
  kein: { t: 'Kein Interesse', d: '<circle cx="12" cy="12" r="9"/><path d="M8.500 8.500l7 7M15.500 8.500l-7 7"/>' }
};
const KEYS = Object.keys(STATUS);
const roll = (k, c = '') => `<svg class="roll ${c}" aria-hidden="true"><use href="#r-${k}"/></svg>`;
const icon = s => svg(STATUS[s].d, 'ic');
const tag = s => `<span class="tag" style="--c:var(--${s})">${icon(s)}${STATUS[s].t}</span>`;
const UI = {
  back: svg('<path d="M14.500 5l-7 7 7 7"/>', 'ui'), next: svg('<path d="M9.500 5l7 7-7 7"/>', 'ui'), search: svg('<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4 4"/>', 'ui'),
  edit: svg('<path d="M5 19l1-4L16 5l3 3L9 18z"/>', 'ui'), route: svg('<path d="M20 4L4 11l7 2 2 7z"/>', 'ui'), trash: svg('<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/>', 'ui'),
  bell: svg('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 21h4"/>', 'ui'), home: svg('<path d="M4 20V10l8-6 8 6v10z"/>', 'ui'), chart: svg('<path d="M5 20v-7M12 20V4M19 20v-11"/>', 'ui'), save: svg('<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', 'ui'), sheet: svg('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M4 10h16M10 4v16"/>', 'ui'), load: svg('<path d="M12 16V5M7 9l5-5 5 5M5 20h14"/>', 'ui'), check: svg('<path d="M5 12.500l4.500 4.500L19 7.500"/>', 'ui')
};
const QUICK = ['Flyer eingeworfen', 'Probetüte da', 'Geringverdiener', 'Nur am Wochenende', 'Hat schon Lieferdienst', 'Nicht mehr klingeln'];
const DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const DAYLONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const PAGES = {
  erfassen: ['Erfassen', '<path d="M12 21s7-6 7-12a7 7 0 0 0-14 0c0 6 7 12 7 12zM12 6v6M9 9h6"/>'],
  strassen: ['Straßen', '<path d="M4 21V10l8-6 8 6v11zM10 21v-6h4v6"/>'],
  offen: ['Offen', '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'],
  kalender: ['Kalender', '<rect x="4" y="5" width="16" height="16" rx="4"/><path d="M4 10.500h16M8.500 3v4M15.500 3v4"/>'],
  zahlen: ['Zahlen', '<path d="M5 20v-7M12 20V4M19 20v-11"/>']
};

/* ---------- Datum ---------- */
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const plus = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const local = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const fDay = s => local(s).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' });
const curMonth = () => month || plus(0).slice(0, 7);
const addMonth = (m, n) => { const d = local(m + '-01'); d.setMonth(d.getMonth() + n); return iso(d).slice(0, 7); };
const fMonth = (m, o = { month: 'long', year: 'numeric' }) => local(m + '-01').toLocaleDateString('de-DE', o);
const daysIn = m => { const [y, k] = m.split('-').map(Number); return Array.from({ length: new Date(y, k, 0).getDate() }, (_, i) => `${m}-${pad(i + 1)}`); };
const fTime = t => new Date(t).toLocaleString('de-DE', { day: 'numeric', month: 'numeric', year: '2-digit', hour: '2-digit', minute: '2-digit' });

/* ---------- Speicher: IndexedDB, ein Datensatz pro Haustür ---------- */
const data = new Map();
let idb = null;
const openDb = () => new Promise((ok, no) => {
  const r = indexedDB.open('broetchenrunde', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('tueren', { keyPath: 'id' });
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
const tx = fn => new Promise((ok, no) => {
  const t = idb.transaction('tueren', 'readwrite');
  fn(t.objectStore('tueren'));
  t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error);
});
const persist = async fn => {
  if (DEMO) return;
  if (!idb) throw new Error('kein Speicher');
  try { await tx(fn); } catch { idb = await openDb(); await tx(fn); } // iOS schließt die Verbindung manchmal im Hintergrund
};
const put = async r => { await persist(s => s.put(r)); data.set(r.id, r); };
const del = async id => { await persist(s => s.delete(id)); data.delete(id); };
const ls = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('br_' + k)) ?? d; } catch { return d; } },
  set: (k, v) => { if (!DEMO) try { localStorage.setItem('br_' + k, JSON.stringify(v)); } catch {} }
};

/* ---------- Adressen ---------- */
const norm = s => String(s || '').trim().toLowerCase().replace(/ß/g, 'ss').replace(/str(\.|asse)?(?=$|\s)/g, 'str').replace(/[\s.\-]+/g, '');
const skey = r => norm(r.street) + '|' + norm(r.city);
const hkey = r => skey(r) + '|' + norm(r.nr) + '|' + norm(r.unit);
const byNr = (a, b) => a.nr.localeCompare(b.nr, 'de', { numeric: true }) || (a.unit || '').localeCompare(b.unit || '', 'de', { numeric: true });
const all = () => [...data.values()];
const last = r => r.visits[r.visits.length - 1];
const find = f => { if (!f.street.trim() || !f.nr.trim()) return; const k = hkey(f); return all().find(r => hkey(r) === k); };
const streets = () => {
  const m = new Map();
  for (const r of all()) { const k = skey(r); (m.get(k) || m.set(k, { k, name: r.street, city: r.city, zip: r.zip, list: [] }).get(k)).list.push(r); }
  return [...m.values()].map(s => ({ ...s, t: Math.max(...s.list.map(r => last(r).t)) })).sort((a, b) => b.t - a.t);
};
const visits = () => all().flatMap(r => r.visits.map(v => ({ ...v, r, day: iso(new Date(v.t)) })));
const isOpen = r => r.status === 'nichtda' || r.status === 'spaeter';
const isDue = r => isOpen(r) && r.due && r.due <= plus(0);

/* ---------- Formular ---------- */
const blank = () => ({ street: '', zip: '', city: '', nr: '', unit: '', status: '', note: '', due: '', name: '', phone: '', qty: '', days: [], edit: '', step: 2 });
let form = { ...blank(), ...ls.get('draft', {}) };
let street = '', house = '', range = 'monat', month = '', day = '', pick = -1, tab = 'erfassen', query = '', confirmId = '', locMsg = '', locating = false;
const keep = () => ls.set('draft', form);
const shift = (nr, n) => { const m = /^\s*(\d+)/.exec(nr); return m ? String(Math.max(1, +m[1] + n)) : nr ? nr : '1'; };

/* ---------- Standort ---------- */
const measure = () => new Promise((ok, no) => {
  if (!navigator.geolocation) return no({ code: 2 });
  let best = null, err = null, id;
  const end = () => { clearTimeout(timer); navigator.geolocation.clearWatch(id); best ? ok(best) : no(err || { code: 3 }); };
  let timer = setTimeout(end, 15000);
  id = navigator.geolocation.watchPosition(p => {
    const first = !best;
    if (!best || p.coords.accuracy < best.accuracy) best = p.coords;
    if (best.accuracy <= 12) end();
    else if (first) { clearTimeout(timer); timer = setTimeout(end, 5000); } // noch kurz auf ein genaueres Signal warten
  }, e => { err = e; if (e.code === 1) end(); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 14000 });
});
const metres = (a, b, c, d) => { const r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return Math.hypot(x, y) * 6371000; };
const getJson = async url => {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 8000);
  try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(t); }
};
const SERVICE = {
  async nominatim(url, la, lo) {
    const j = await getJson(`${url}?format=jsonv2&addressdetails=1&zoom=18&layer=address&accept-language=de&lat=${la}&lon=${lo}`), a = j.address || {};
    return { street: a.road || a.pedestrian || a.footway || a.square || a.residential || '', nr: a.house_number, zip: a.postcode, city: a.city || a.town || a.village || a.municipality || '', la: +j.lat, lo: +j.lon };
  },
  async photon(url, la, lo) {
    const f = (await getJson(`${url}?lang=de&limit=1&lat=${la}&lon=${lo}`)).features?.[0], p = f?.properties || {};
    return { street: p.street || (p.type === 'street' ? p.name : '') || '', nr: p.housenumber, zip: p.postcode, city: p.city || '', la: f?.geometry.coordinates[1], lo: f?.geometry.coordinates[0] };
  }
};
const config = () => fetch('config.json', { cache: 'no-cache' }).then(r => r.json());
const seen = new Map();
let lastCall = 0;
const lookup = async (lat, lon) => {
  const la = lat.toFixed(5), lo = lon.toFixed(5), k = la + ',' + lo;
  if (seen.has(k)) return seen.get(k);
  // Die Dienste stehen in config.json, damit sie ohne neue App-Version getauscht oder abgeschaltet werden können.
  const cfg = await config();
  for (const s of cfg.adressdienste) {
    const wait = lastCall + 1100 - Date.now(); // höchstens eine Anfrage pro Sekunde
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    lastCall = Date.now();
    try { const a = await SERVICE[s.typ](s.url, la, lo); if (a.street) { seen.set(k, a); return a; } } catch {}
  }
  throw new Error('keine Adresse');
};
const locate = async () => {
  if (locating) return;
  locating = true; locMsg = 'Standort wird bestimmt …'; draw();
  try {
    if (DEMO) {
      await new Promise(r => setTimeout(r, 700));
      Object.assign(form, { street: 'Lindenweg', nr: '14', zip: '12345', city: 'Musterstadt' });
      locMsg = 'Beispieladresse. Den echten Standort gibt es erst in der fertigen App.';
    } else {
      const c = await measure();
      here = { la: c.latitude, lo: c.longitude, acc: c.accuracy, t: Date.now() }; $('maplink').href = mapLink();
      locMsg = 'Adresse wird gesucht …'; draw();
      const a = await lookup(c.latitude, c.longitude), acc = Math.round(c.accuracy);
      const near = a.nr && metres(c.latitude, c.longitude, a.la, a.lo) < 45 && acc <= 60;
      Object.assign(form, { street: a.street, zip: a.zip || '', city: a.city || '', nr: near ? String(a.nr).split(/[;,]/)[0].trim() : '', unit: '' });
      locMsg = !near ? `Straße erkannt (auf ${acc} m genau). Bitte die Hausnummer eintragen.` : `Auf ${acc} m genau. Bitte Hausnummer kurz prüfen.`;
    }
  } catch (e) {
    locMsg = e?.code === 1 ? 'Standort ist gesperrt. Auf dem iPhone: Einstellungen, Datenschutz & Sicherheit, Ortungsdienste, Safari-Websites auf „Beim Verwenden“ stellen.'
      : e?.code ? 'Kein Standort gefunden. Bitte Straße eintippen oder nochmal versuchen.'
      : navigator.onLine === false ? 'Kein Internet, deshalb keine Adresssuche. Straße bitte eintippen, Speichern klappt trotzdem.'
      : 'Adresse nicht gefunden. Bitte Straße eintippen.';
  }
  locating = false; keep();
  if (view() === 'erfassen') draw();
};

/* ---------- Karte: lädt erst, wenn man sie aufklappt ---------- */
let here = null;
const map = { open: false, box: null, dot: null, ring: null, watch: null, follow: true };
const mapLink = () => { // ohne Position zeigt Google Maps von selbst den eigenen Standort
  const f = !DEMO && here && Date.now() - here.t < 120000;
  return 'https://www.google.com/maps/@?api=1&map_action=map' + (f ? `&center=${here.la.toFixed(6)},${here.lo.toFixed(6)}&zoom=17` : '');
};
const mapNote = t => { $('mapnote').textContent = t; $('mapnote').hidden = !t; };
const buildMap = () => {
  $('map').innerHTML = `<button class="maphead" data-a="map" aria-expanded="false"><span class="dot">${svg('<path d="M9 4L3 6.500v13.500l6-2.500 6 2.500 6-2.500V4l-6 2.500zM9 4v13.500M15 6.500V20"/>')}</span><span><strong>Karte</strong><small>Wo bin ich im Wohngebiet?</small></span><span class="turn">${UI.next}</span></button>
  <div id="mapopen" hidden><div class="mapwrap"><div id="mapbox"></div><p id="mapnote" role="status" hidden></p><button id="follow" data-a="follow" aria-label="Zu meinem Standort" hidden>${UI.route}</button></div>
  <a class="btn wide" id="maplink" target="_blank" rel="noopener" href="${esc(mapLink())}">In Google Maps öffnen</a></div>`;
};
const loadLeaflet = () => window.L ? Promise.resolve() : new Promise((ok, no) => {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'leaflet/leaflet.css' }));
  document.head.append(Object.assign(document.createElement('script'), { src: 'leaflet/leaflet.js', onload: ok, onerror: e => { e.target.remove(); no(e); } }));
});
const showHere = zoom => {
  const p = [here.la, here.lo];
  if (!map.dot) {
    map.ring = L.circle(p, { radius: here.acc, stroke: false, fillColor: '#2f6df0', fillOpacity: .16, interactive: false }).addTo(map.box);
    map.dot = L.circleMarker(p, { radius: 9, color: '#fff', weight: 3, fillColor: '#2f6df0', fillOpacity: 1, interactive: false }).addTo(map.box);
  }
  map.ring.setLatLng(p).setRadius(here.acc); map.dot.setLatLng(p);
  if (map.follow) zoom ? map.box.setView(p, 18) : map.box.panTo(p);
  $('maplink').href = mapLink();
};
const stopWatch = () => { if (map.watch !== null) navigator.geolocation.clearWatch(map.watch); map.watch = null; };
const startWatch = () => { // nur solange die Karte sichtbar ist, das schont den Akku
  if (DEMO || !map.open || !map.box || map.watch !== null || document.hidden || view() !== 'erfassen') return;
  if (!navigator.geolocation) return mapNote('Dieses Gerät gibt keinen Standort her.');
  if (!map.dot) mapNote('Standort wird bestimmt …');
  map.watch = navigator.geolocation.watchPosition(({ coords: c }) => {
    const first = !map.dot;
    here = { la: c.latitude, lo: c.longitude, acc: c.accuracy, t: Date.now() }; mapNote(''); showHere(first);
  }, e => { if (e.code === 1) { stopWatch(); mapNote('Standort ist gesperrt. Bitte in den iPhone-Einstellungen für diese App erlauben.'); } else if (!map.dot) mapNote('Noch kein Signal. Draußen klappt es meist besser.'); }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
};
const openMap = async () => {
  if (DEMO) return mapNote('Die Karte gibt es nur in der richtigen App. In der Vorschau kann sie nicht laden.');
  if (!map.box) {
    mapNote('Karte wird geladen …');
    try {
      const c = (await config()).karte; await loadLeaflet();
      if (!map.box) {
        map.box = L.map('mapbox', { zoomControl: false, attributionControl: false }).setView(here ? [here.la, here.lo] : [51.2, 10.3], here ? 18 : 6);
        L.control.attribution({ prefix: false }).addTo(map.box);
        L.tileLayer(c.url, { maxZoom: c.maxZoom, attribution: c.hinweis }).addTo(map.box);
        map.box.on('dragstart', () => { map.follow = false; $('follow').hidden = false; });
      }
    } catch { return mapNote(navigator.onLine === false ? 'Kein Internet, deshalb keine Karte.' : 'Die Karte konnte nicht geladen werden. Bitte nochmal auf- und zuklappen.'); }
    mapNote('');
  }
  map.box.invalidateSize(); startWatch();
};

/* ---------- Speichern ---------- */
let undo = null, toastT;
const toast = (msg, fn, label = 'Rückgängig') => {
  undo = fn || null;
  $('toast').innerHTML = `${fn ? roll('schnitt') : ''}<span>${esc(msg)}</span>${fn ? '<button data-a="undo">${label}</button>' : ''}`;
  $('toast').classList.add('on'); clearTimeout(toastT);
  toastT = setTimeout(() => { $('toast').classList.remove('on'); undo = null; }, fn ? 7000 : 4500);
};
const fail = () => toast('Nicht gespeichert! Der Speicher des Handys ist nicht erreichbar.');
const save = async () => {
  const f = form;
  if (!f.street.trim()) { toast('Es fehlt noch die Straße.'); $('f-street')?.focus(); return; }
  if (!f.nr.trim()) { toast('Es fehlt noch die Hausnummer.'); $('f-nr')?.focus(); return; }
  if (!f.status) return toast('Bitte noch antippen, was an der Tür war.');
  const match = find(f), old = f.edit ? data.get(f.edit) : match;
  if (f.edit && match && match.id !== f.edit) return toast('Diese Adresse gibt es schon als eigenen Eintrag.');
  const before = old && structuredClone(old), formBefore = structuredClone(f);
  const r = old ? structuredClone(old) : { id: crypto.randomUUID?.() || Date.now() + '-' + Math.random(), visits: [] };
  const v = { t: Date.now(), status: f.status, note: f.note.trim() };
  if (f.edit) { v.t = last(r).t; r.visits[r.visits.length - 1] = v; } else r.visits.push(v);
  if (f.edit || !old) for (const k of ['street', 'zip', 'city', 'nr', 'unit']) r[k] = f[k].trim();
  for (const k of ['name', 'phone', 'qty']) if (f.edit || !old || f[k].trim()) r[k] = f[k].trim();
  if (f.edit || !old || f.days.length) r.days = [...f.days];
  r.status = f.status; r.due = f.status === 'spaeter' || f.status === 'nichtda' ? f.due : '';
  try { await put(r); } catch { return fail(); }
  const edited = f.edit;
  form = edited ? { ...blank(), step: f.step } : { ...blank(), step: f.step, street: f.street, zip: f.zip, city: f.city, nr: shift(f.nr, f.step) };
  locMsg = ''; keep();
  toast(`${r.street} ${r.nr} ${edited ? 'geändert' : 'gespeichert'}`, async () => {
    before ? await put(before) : await del(r.id);
    form = formBefore; keep(); go('erfassen');
  });
  if (edited) { house = r.id; go('haus'); } else { draw(); $('main').scrollTop = 0; }
};
const load = (r, edit) => {
  const v = last(r);
  form = { ...blank(), step: form.step, ...Object.fromEntries(['street', 'zip', 'city', 'nr', 'unit', 'name', 'phone', 'qty'].map(k => [k, r[k] || ''])), days: [...(r.days || [])] };
  if (edit) Object.assign(form, { edit: r.id, status: v.status, note: v.note, due: r.due || '' });
  locMsg = ''; keep(); go('erfassen');
};

/* ---------- Seiten ---------- */
const inp = (k, label, attr = '') => `<label for="f-${k}">${label}<input id="f-${k}" data-f="${k}" value="${esc(form[k])}" autocomplete="off" ${attr}></label>`;
const knownBox = () => {
  const r = !form.edit && find(form);
  return r ? `<div class="known"><strong>Hier warst du schon.</strong> ${tag(r.status)}<p class="mute">${fTime(last(r).t)}${last(r).note ? ': ' + esc(last(r).note) : ''}</p></div>` : '';
};
const when = () => {
  if (form.status !== 'spaeter' && form.status !== 'nichtda') return '';
  const toSat = (6 - new Date().getDay() + 7) % 7 || 7;
  const opts = [['Morgen', plus(1)], toSat === 1 ? ['Montag', plus(3)] : ['Samstag', plus(toSat)], ['1 Woche', plus(7)]];
  return `<div class="when"><p class="mute">Wann nochmal hin? (freiwillig)</p><div class="chips four">${opts.map(([t, d]) => `<button class="chip" data-a="due" data-v="${d}" aria-pressed="${form.due === d}">${t}</button>`).join('')}<label class="chip date" for="f-due" aria-pressed="${!!form.due && !opts.some(o => o[1] === form.due)}"><span>${form.due && !opts.some(o => o[1] === form.due) ? fDay(form.due) : 'Datum'}</span><input id="f-due" data-f="due" type="date" value="${esc(form.due)}" aria-label="Anderes Datum"></label></div></div>`;
};
const contact = () => form.status !== 'interesse' && form.status !== 'bestellt' ? '' : `<div class="card sect"><h2>Bestellung</h2>
    <div class="qty"><span>Brötchen pro Liefertag</span><button class="rnd" data-a="qty" data-v="-1" aria-label="Weniger Brötchen">−</button><input id="f-qty" data-f="qty" value="${esc(form.qty)}" placeholder="0" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="Brötchen pro Liefertag"><button class="rnd" data-a="qty" data-v="1" aria-label="Mehr Brötchen">+</button></div>
    <div class="week" role="group" aria-label="Liefertage">${DAYS.map((d, i) => `<button class="chip" data-a="day" data-v="${i}" aria-pressed="${form.days.includes(i)}" aria-label="${DAYLONG[i]}">${d}</button>`).join('')}</div>
    <div class="two even">${inp('name', 'Name')}${inp('phone', 'Telefon', 'type="tel" inputmode="tel"')}</div><p class="mute">Kontaktdaten nur mit Einverständnis notieren.</p></div>`;
const VIEW = {
  erfassen: () => {
    const target = svg('<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>'), small = !!form.street;
    const loc = `<button class="locate${locating ? ' busy' : ''}${small ? ' small' : ''}" data-a="locate" aria-label="Wo bin ich?" ${locating ? 'disabled' : ''}>${target}${small ? '' : locating ? 'Moment …' : 'Wo bin ich?'}</button>`;
    return [form.edit ? 'Eintrag ändern' : 'Erfassen', `<div class="pad"><div class="card place">
    ${small ? '' : loc}<div class="street"><input id="f-street" data-f="street" value="${esc(form.street)}" aria-label="Straße" placeholder="Straße eintippen" autocomplete="off" list="dl" autocapitalize="words" enterkeyhint="next">${small ? loc : ''}</div>
    <p class="locmsg" role="status">${esc(locMsg)}</p><datalist id="dl">${[...new Set(streets().map(s => s.name))].slice(0, 40).map(s => `<option value="${esc(s)}">`).join('')}</datalist>
    <div class="plate"><button class="rnd" data-a="nr" data-v="-1" aria-label="Hausnummer kleiner">−</button><div class="sign"><input id="f-nr" data-f="nr" value="${esc(form.nr)}" aria-label="Hausnummer" placeholder="Nr." autocomplete="off" maxlength="8" enterkeyhint="done"></div><button class="rnd" data-a="nr" data-v="1" aria-label="Hausnummer größer">+</button></div>
    <div class="steps seg"><button class="chip" data-a="step" data-v="2" aria-pressed="${form.step === 2}">Gleiche Seite, ±2</button><button class="chip" data-a="step" data-v="1" aria-pressed="${form.step === 1}">Jedes Haus, ±1</button></div>
    </div><div id="known">${knownBox()}</div>
    <div class="card door"><h2>Was war an der Tür?</h2><div class="stat" role="radiogroup" aria-label="Ergebnis">${KEYS.map(k => `<button role="radio" aria-checked="${form.status === k}" data-a="status" data-v="${k}" style="--c:var(--${k});--g:var(--g-${k})"><span class="dot">${icon(k)}</span>${STATUS[k].s || STATUS[k].t}</button>`).join('')}</div>${when()}</div>
    <div class="card sect note"><textarea id="f-note" data-f="note" rows="1" aria-label="Notiz" placeholder="Notiz …">${esc(form.note)}</textarea>
    <div class="hs">${QUICK.map(q => `<button class="chip" data-a="quick" data-v="${q}" aria-pressed="${form.note.split(', ').includes(q)}">${q}</button>`).join('')}</div></div>
    ${contact()}
    <details class="card" ${form.unit || form.edit ? 'open' : ''}><summary>Wohnung, PLZ und Ort</summary><div class="sect" style="margin-top:12px">${inp('unit', 'Wohnung oder Klingel (bei Mehrfamilienhäusern)')}<div class="two">${inp('zip', 'PLZ', 'inputmode="numeric" maxlength="5"')}${inp('city', 'Ort')}</div></div></details>
    ${form.edit ? '<button class="btn wide" data-a="cancel">Abbrechen</button>' : ''}
    <div class="save"><button class="btn go wide" data-a="save">${UI.check}${form.edit ? 'Änderung speichern' : 'Speichern und weiter'}</button></div></div>`];
  },

  strassen: () => ['Straßen', `<div class="pad"><label for="q" class="find">${UI.search}<input id="q" type="search" value="${esc(query)}" aria-label="Suchen" placeholder="Straße, Name oder Notiz" autocomplete="off"></label><div id="res">${results()}</div></div>`],

  strasse: () => {
    const s = streets().find(x => x.k === street); if (!s) return null;
    return [s.name, `<div class="pad"><div class="row"><a class="btn" href="#strassen">${UI.back}Alle</a><button class="btn go" data-a="here">${UI.bell}Weitermachen</button></div>${houses(s.list.sort(byNr))}</div>`];
  },

  haus: () => {
    const r = data.get(house); if (!r) return null;
    const addr = `${r.street} ${r.nr}, ${r.zip || ''} ${r.city || ''}`.trim().replace(/,$/, '');
    return [`${r.street} ${r.nr}`, `<div class="pad">
    <div class="card now" style="--c:var(--${r.status})">${tag(r.status)}${r.due ? `<p>Nochmal hin: ${fDay(r.due)}</p>` : ''}</div>
    <div class="row"><button class="btn go" data-a="again">${UI.bell}Neuer Besuch</button><button class="btn" data-a="edit">${UI.edit}Ändern</button></div>
    ${r.name || r.phone || r.qty || r.days?.length ? `<div class="card sect"><h2>Kontakt und Bestellung</h2>${r.name ? `<p>${esc(r.name)}</p>` : ''}${r.phone ? `<p><a href="tel:${esc(r.phone.replace(/[^\d+]/g, ''))}">${esc(r.phone)}</a></p>` : ''}${r.qty || r.days?.length ? `<p>${esc(r.qty || '?')} Brötchen${r.days?.length ? ' am ' + [...r.days].sort().map(d => DAYS[d]).join(', ') : ''}</p>` : ''}</div>` : ''}
    <div class="card sect"><h2>Besuche</h2><ul class="hist">${[...r.visits].reverse().map(v => `<li>${tag(v.status)}<div class="mute">${fTime(v.t)}</div>${v.note ? `<p>${esc(v.note)}</p>` : ''}</li>`).join('')}</ul></div>
    <div class="row"><a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(addr)}">${UI.route}Route</a><button class="btn red" data-a="delete">${UI.trash}${confirmId === r.id ? 'Wirklich löschen?' : 'Löschen'}</button></div>
    <div class="row"><button class="btn" data-a="back">${UI.back}Zurück</button><button class="btn" data-a="tostreet">${UI.home}Zur Straße</button></div></div>`];
  },

  offen: () => {
    const o = all().filter(isOpen), due = o.filter(isDue).sort((a, b) => a.due.localeCompare(b.due)), later = o.filter(r => r.due && !isDue(r)).sort((a, b) => a.due.localeCompare(b.due)), none = o.filter(r => !r.due).sort((a, b) => a.street.localeCompare(b.street, 'de') || byNr(a, b));
    const sec = (t, l) => l.length ? `<div class="sect"><h2>${t} (${l.length})</h2>${houses(l, true)}</div>` : '';
    return ['Offen', `<div class="pad">${o.length ? sec('Heute dran', due) + sec('Geplant', later) + sec('Ohne Termin', none) : '<div class="empty">' + roll('kaiser', 'xl') + '<h2>Nichts offen</h2><p>Türen mit „Nicht da“ oder „Später nochmal“ landen automatisch hier.</p></div>'}</div>`];
  },

  kalender: () => {
    const m = curMonth(), today = plus(0), sel = day.startsWith(m) ? day : today.startsWith(m) ? today : '';
    const v = visits(), by = {}, plan = {};
    for (const x of v) if (x.day.startsWith(m)) (by[x.day] ??= []).push(x);
    for (const r of all()) if (isOpen(r) && r.due) (plan[r.due] ??= []).push(r);
    const days = daysIn(m), lead = (local(days[0]).getDay() + 6) % 7, most = Math.max(1, ...days.map(d => by[d]?.length || 0));
    const cell = d => {
      const l = by[d] || [], b = l.filter(x => x.status === 'bestellt').length, p = plan[d]?.length || 0;
      const say = `${fDay(d)}: ${l.length} geklingelt, ${b} bestellt${p ? `, ${p} geplant` : ''}`;
      return `<button class="day l${l.length ? Math.ceil(l.length / most * 4) : 0}${d === today ? ' today' : ''}" data-a="day-pick" data-v="${d}" aria-pressed="${d === sel}" aria-label="${say}">${+d.slice(8)}<span>${b ? roll('schnitt') : ''}${p ? '<i></i>' : ''}</span></button>`;
    };
    const list = [...(by[sel] || [])].sort((x, y) => x.t - y.t), planned = plan[sel] || [];
    return ['Kalender', `<div class="pad"><div class="card">${monthNav()}<div class="cal" role="group" aria-label="${fMonth(m)}">${DAYS.map(d => `<b>${d}</b>`).join('')}${'<u></u>'.repeat(lead)}${days.map(cell).join('')}</div>
      <p class="mute key"><span><em></em>viel geklingelt</span><span>${roll('schnitt')}bestellt</span><span><i></i>geplant</span></p></div>
      <button class="btn wide" data-a="tomonth">${UI.chart}Auswertung für ${fMonth(m, { month: 'long' })}</button>
      ${sel ? `<h2>${local(sel).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
        ${list.length ? `<p>${list.length} geklingelt, ${list.filter(x => x.status !== 'nichtda').length} angetroffen, ${list.filter(x => x.status === 'bestellt').length} bestellt</p>
        <ul class="list card">${list.map(x => `<li><button class="item" data-a="house" data-v="${esc(x.r.id)}"><span class="mini" style="--c:var(--${x.status})">${esc(x.r.nr)}</span><span><strong>${esc(x.r.street)}</strong><small>${new Date(x.t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} · ${STATUS[x.status].t}${x.note ? ' · ' + esc(x.note) : ''}</small></span><span style="--c:var(--${x.status})">${icon(x.status)}</span></button></li>`).join('')}</ul>` : planned.length ? '' : '<p class="mute">An diesem Tag ist nichts eingetragen.</p>'}
        ${planned.length ? `<h2>Geplant</h2>${houses(planned.sort(byNr), true)}` : ''}` : '<p class="mute">Tippe auf einen Tag, um alle Besuche zu sehen.</p>'}</div>`];
  },

  zahlen: () => {
    const every = visits(), m = curMonth(), today = plus(0), week = plus(-6);
    const v = every.filter(x => range === 'heute' ? x.day === today : range === 'woche' ? x.day >= week && x.day <= today : range === 'monat' ? x.day.startsWith(m) : true), n = v.length, cnt = k => v.filter(x => x.status === k).length;
    const met = n - cnt('nichtda'), pos = cnt('interesse') + cnt('bestellt'), max = Math.max(1, ...KEYS.map(cnt)), pc = (a, b) => b ? Math.round(a / b * 100) + ' %' : '–';
    const count = (key, l) => ({ n: l.length, b: l.filter(x => x.status === 'bestellt').length, key });
    let cols = [];
    if (range === 'monat') cols = daysIn(m).map((d, i) => ({ ...count(d, v.filter(x => x.day === d)), t: i % 7 ? '' : i + 1 + '.', say: fDay(d) }));
    if (range === 'woche') cols = Array.from({ length: 7 }, (_, i) => plus(i - 6)).map(d => ({ ...count(d, v.filter(x => x.day === d)), t: DAYS[(local(d).getDay() + 6) % 7], say: fDay(d) }));
    if (range === 'alles') {
      const first = every.reduce((a, x) => x.day < a ? x.day : a, today).slice(0, 7);
      for (let k = today.slice(0, 7); k >= first && cols.length < 12; k = addMonth(k, -1)) cols.unshift({ ...count(k, v.filter(x => x.day.startsWith(k))), t: fMonth(k, { month: 'narrow' }), say: fMonth(k) });
    }
    if (range === 'alles' && cols.length < 7) cols.forEach(c => { c.t = fMonth(c.key, { month: 'short' }); });
    const prev = addMonth(m, -1), pv = every.filter(x => x.day.startsWith(prev));
    const slots = [[0, 10, 'vor 10 Uhr'], [10, 13, '10–13 Uhr'], [13, 16, '13–16 Uhr'], [16, 18, '16–18 Uhr'], [18, 24, 'ab 18 Uhr']].map(([a, b, t]) => { const l = v.filter(x => { const h = new Date(x.t).getHours(); return h >= a && h < b; }); return { t, n: l.length, m: l.filter(x => x.status !== 'nichtda').length }; });
    const ord = all().filter(r => r.status === 'bestellt'), per = DAYS.map((_, i) => ord.reduce((s, r) => s + (r.days?.includes(i) ? parseInt(r.qty, 10) || 0 : 0), 0)), pm = Math.max(1, ...per);
    return ['Zahlen', `<div class="pad"><div class="seg">${[['heute', 'Heute'], ['woche', '7 Tage'], ['monat', 'Monat'], ['alles', 'Gesamt']].map(([k, t]) => `<button class="chip" data-a="range" data-v="${k}" aria-pressed="${range === k}">${t}</button>`).join('')}</div>
    ${range === 'monat' ? monthNav() : ''}
    <div class="big"><div class="card hero"><b>${n}</b><span>${n === 1 ? 'Tür' : 'Türen'} geklingelt</span>${roll('kaiser')}</div><div class="card"><b>${pc(met, n)}</b><span>angetroffen</span></div><div class="card"><b>${cnt('bestellt')}</b><span>bestellt</span></div></div>
    ${cols.length && n ? chart(cols, range === 'alles' ? 'Monat für Monat' : 'Tag für Tag') : ''}
    ${range === 'monat' && pv.length ? `<div class="card sect"><h2>Vergleich mit ${fMonth(prev, { month: 'long' })}</h2>${compare([['Geklingelt', n, pv.length], ['Bestellt', cnt('bestellt'), pv.filter(x => x.status === 'bestellt').length]], fMonth(m, { month: 'short' }), fMonth(prev, { month: 'short' }))}${m === today.slice(0, 7) ? '<p class="mute">Der laufende Monat ist noch nicht vorbei.</p>' : ''}</div>` : ''}
    <div class="card sect"><h2>Ergebnisse</h2>${n ? `<p class="mute">Von den Angetroffenen hatten ${pc(pos, met)} Interesse oder haben bestellt.</p>` + KEYS.map(k => `<div class="bar" style="--c:var(--${k})">${`<span>${STATUS[k].t}</span>`}<i style="width:${cnt(k) / max * 100}%"></i><span>${cnt(k)}</span></div>`).join('') : '<p class="mute">In diesem Zeitraum noch nichts erfasst.</p>'}</div>
    ${n >= 10 ? `<div class="card sect"><h2>Wann sind Leute zu Hause?</h2><p class="mute">Anteil angetroffen, in Klammern die Zahl der Besuche</p>${slots.filter(s => s.n).map(s => `<div class="bar slot"><span>${s.t}</span><i style="width:${s.m / s.n * 100}%"></i><span>${pc(s.m, s.n)} (${s.n})</span></div>`).join('')}</div>` : ''}
    <div class="card sect"><h2>Brötchen pro Liefertag</h2>${per.some(Boolean) ? `<p class="mute">Aktueller Stand aus allen Bestellungen</p>` + per.map((x, i) => `<div class="bar slot rolls"><span>${DAYLONG[i]}</span><i style="width:${x / pm * 100}%">${x ? roll(['schnitt', 'kaiser', 'mohn'][i % 3]) : ''}</i><span>${x}</span></div>`).join('') : '<p class="mute">Sobald bei einer Bestellung Menge und Liefertage stehen, siehst du hier, wie viele Brötchen der Bäcker braucht.</p>'}</div></div>`];
  },

  mehr: () => ['Mehr', `<div class="pad"><div class="card sect"><h2>Daten sichern</h2><p>Deine Einträge liegen nur auf diesem Handy. Sichere sie regelmäßig, zum Beispiel in „Dateien“ oder per Mail an dich.</p><p class="mute">${data.size} Türen gespeichert. Letzte Sicherung: ${ls.get('backup', 0) ? fTime(ls.get('backup', 0)) : 'noch keine'}</p>
    <button class="btn go wide" data-a="backup">${UI.save}Sicherung erstellen</button><button class="btn wide" data-a="csv">${UI.sheet}Tabelle für Excel (CSV)</button>
    <label class="btn wide" for="imp">${UI.load}Sicherung einlesen<input id="imp" type="file" accept=".json,application/json" style="position:absolute;opacity:0;width:1px;min-height:1px;height:1px;padding:0"></label></div>
    <div class="card sect"><h2>Auf den Home-Bildschirm</h2><p>In Safari auf Teilen tippen, dann „Zum Home-Bildschirm“. Danach die App immer über das Symbol öffnen, denn Safari und Symbol haben getrennte Speicher.</p></div>
    <div class="card sect"><h2>Standort und Datenschutz</h2><p>Nur wenn du „Wo bin ich?“ antippst, geht deine Position an den Adressdienst von OpenStreetMap (Ersatz: Photon von Komoot). Klappst du die Karte auf, lädt sie den Kartenausschnitt um dich herum ebenfalls von OpenStreetMap. Notizen und Kontakte werden nie verschickt.</p><p class="mute">Karte und Adressdaten © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap-Mitwirkende</a>, ODbL. <a href="https://operations.osmfoundation.org/policies/nominatim/" target="_blank" rel="noopener">Nutzungsregeln</a></p></div>
    <div class="card sect"><h2>Alles löschen</h2><p>Entfernt alle Türen und Notizen von diesem Handy. Das lässt sich nur mit einer Sicherung zurückholen.</p><button class="btn red wide" data-a="wipe">${confirmId === 'wipe' ? 'Ja, alles endgültig löschen' : 'Alles löschen'}</button></div></div>`]
};
const monthNav = () => { const m = curMonth(); return `<div class="mnav"><button class="rnd" data-a="month" data-v="-1" aria-label="Monat zurück">${svg('<path d="M14.500 5l-7 7 7 7"/>')}</button><button class="mname" data-a="month" data-v="0" aria-label="${fMonth(m)}, zum aktuellen Monat">${fMonth(m)}${m !== plus(0).slice(0, 7) ? '<small>Zu heute</small>' : ''}</button><button class="rnd" data-a="month" data-v="1" aria-label="Monat vor">${svg('<path d="M9.500 5l7 7-7 7"/>')}</button></div>`; };
const chart = (cols, title) => {
  const max = Math.max(1, ...cols.map(c => c.n)), top = max <= 4 ? 4 : Math.ceil(max / 4) * 4, s = cols[pick];
  return `<div class="card sect"><h2>${title}</h2><p class="mute">${s ? `<strong>${s.say}:</strong> ${s.n} geklingelt, ${s.b} bestellt` : 'Balken antippen für Details'}</p>
  <div class="chart"><div class="axis" aria-hidden="true"><span>${top}</span><span>${top / 2}</span><span>0</span></div><div class="cols">${cols.map((c, i) => `<button data-a="col" data-v="${i}" aria-pressed="${pick === i}" aria-label="${c.say}: ${c.n} geklingelt, ${c.b} bestellt"><span style="height:${c.n / top * 100}%">${c.b ? `<i style="height:${c.b / c.n * 100}%"></i>` : ''}</span><em>${c.t}</em></button>`).join('')}</div></div>
  <p class="mute key"><span><em></em>geklingelt</span><span><em class="blue"></em>davon bestellt</span></p></div>`;
};
const compare = (rows, a, b) => rows.map(([t, x, y]) => { const m = Math.max(1, x, y); return `<div class="cmp"><strong>${t}</strong>${[[a, x, ''], [b, y, 'old']].map(([l, z, c]) => `<div class="bar rel ${c}"><span>${l}</span><i style="width:${z / m * 100}%"></i><span>${z}</span></div>`).join('')}</div>`; }).join('');
const houses = (l, withStreet) => `<ul class="list card">${l.map(r => `<li><button class="item" data-a="house" data-v="${esc(r.id)}"><span class="mini" style="--c:var(--${r.status})">${esc(r.nr)}</span><span><strong>${withStreet ? esc(r.street) : STATUS[r.status].t}${r.unit ? ' · ' + esc(r.unit) : ''}</strong><small>${esc([withStreet && r.due ? fDay(r.due) : '', r.name, last(r).note].filter(Boolean).join(' · ') || fTime(last(r).t))}</small></span><span style="--c:var(--${r.status})">${icon(r.status)}</span></button></li>`).join('')}</ul>`;
const results = () => {
  const ss = streets(), q = query.trim().toLowerCase();
  if (!ss.length) return '<div class="empty">' + roll('schnitt', 'xl') + '<h2>Noch keine Straße</h2><p>Sobald du die erste Tür speicherst, erscheint ihre Straße hier.</p><a class="btn go" href="#erfassen">Erste Tür erfassen</a></div>';
  const st = ss.filter(s => !q || s.name.toLowerCase().includes(q) || (s.city || '').toLowerCase().includes(q));
  const hs = q ? all().filter(r => [r.name, r.phone, ...r.visits.map(v => v.note)].some(x => (x || '').toLowerCase().includes(q))).sort(byNr).slice(0, 100) : [];
  if (!st.length && !hs.length) return '<p class="empty">Nichts gefunden.</p>';
  return `<ul class="list card">${st.map(s => `<li><button class="item st" data-a="street" data-v="${esc(s.k)}"><span><strong>${esc(s.name)}</strong><small>${esc(s.city || '')}${s.city ? ' · ' : ''}${s.list.length} ${s.list.length === 1 ? 'Tür' : 'Türen'}, ${s.list.filter(isOpen).length} offen</small><span class="strip">${KEYS.map(k => [k, s.list.filter(r => r.status === k).length]).filter(x => x[1]).map(([k, n]) => `<i style="--c:var(--${k});flex:${n}"></i>`).join('')}</span></span><span class="go-on">${UI.next}</span></button></li>`).join('')}</ul>${hs.length ? `<h2 style="margin-top:20px">Treffer in Notizen und Namen</h2>${houses(hs, true)}` : ''}`;
};

/* ---------- Anzeige ---------- */
const view = () => { const h = location.hash.slice(1); return VIEW[h] ? h : 'erfassen'; };
const sub = v => {
  const o = all().filter(isOpen), nT = n => `${n} ${n === 1 ? 'Tür' : 'Türen'}`, from = local(plus(0)).getTime(), day = all().flatMap(r => r.visits).filter(x => x.t >= from);
  if (v === 'strassen') { const n = streets().length; return `${n} ${n === 1 ? 'Straße' : 'Straßen'}, ${nT(data.size)}`; };
  if (v === 'offen') return `${nT(o.length)} noch offen`;
  if (v === 'kalender') return 'Dein Rückblick';
  if (v === 'zahlen') return 'So läuft dein Vertrieb';
  if (v === 'mehr') return 'Sicherung und Hilfe';
  const r = v === 'haus' ? data.get(house) : v === 'strasse' && streets().find(s => s.k === street);
  if (r) return [r.unit, r.zip, r.city].filter(Boolean).join(' ');
  return form.edit ? `${form.street} ${form.nr}` : day.length ? `Heute ${nT(day.length)}, ${day.filter(x => x.status === 'bestellt').length} bestellt` : 'Bereit für die erste Tür';
};
const go = v => { if (location.hash === '#' + v || (v === 'erfassen' && !location.hash)) draw(true); else location.hash = v; };
const draw = top => {
  let v = view(), out = VIEW[v]();
  if (!out) { v = 'strassen'; out = VIEW.strassen(); }
  const y = $('main').scrollTop, x = $('main').querySelector('.hs')?.scrollLeft || 0;
  $('title').textContent = out[0]; $('sub').textContent = sub(v); $('view').innerHTML = out[1];
  $('main').scrollTop = top === true ? 0 : y;
  const hs = $('main').querySelector('.hs'); if (hs && top !== true) hs.scrollLeft = x;
  $('view').className = ''; if (top) { void $('view').offsetWidth; $('view').className = top === true ? 'enter grow' : 'grow'; }
  if (PAGES[v]) tab = v;
  const cur = v === 'strasse' ? 'strassen' : v === 'haus' ? tab : v, due = all().filter(isDue).length;
  $('nav').innerHTML = Object.entries(PAGES).map(([k, [t, d]]) => `<a href="#${k}" ${cur === k ? 'aria-current="page"' : ''}><span>${svg(d)}</span>${t}${k === 'offen' && due ? `<b aria-label="${due} heute dran">${due}</b>` : ''}</a>`).join('');
  $('gear').hidden = v === 'mehr';
  $('map').hidden = v !== 'erfassen'; if (v === 'erfassen') startWatch(); else stopWatch();
};

/* ---------- Ausgabe ---------- */
const share = async (name, type, text) => {
  if (DEMO) { toast('In der Vorschau gibt es keinen Export.'); return false; }
  const file = new File([text], name, { type });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
};
const csv = () => {
  const c = x => { let s = String(x ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; }; // keine Formeln in Excel auslösen
  const rows = all().sort((a, b) => a.street.localeCompare(b.street, 'de') || byNr(a, b)).map(r => [r.street, r.nr, r.unit, r.zip, r.city, STATUS[r.status].t, fTime(last(r).t), r.visits.length, last(r).note, r.due, r.name, r.phone, r.qty, (r.days || []).map(d => DAYS[d]).join(' ')]);
  return '\ufeff' + [['Straße', 'Hausnummer', 'Wohnung', 'PLZ', 'Ort', 'Ergebnis', 'Letzter Besuch', 'Besuche', 'Notiz', 'Nochmal hin', 'Name', 'Telefon', 'Brötchen', 'Liefertage'], ...rows].map(r => r.map(c).join(';')).join('\r\n');
};
const S = x => typeof x === 'string' ? x : '';
const clean = r => { // eingelesene Datei prüfen, nur bekannte Felder übernehmen
  const visits = (Array.isArray(r?.visits) ? r.visits : []).filter(v => Object.hasOwn(STATUS, v?.status) && Number.isFinite(v.t)).map(v => ({ t: v.t, status: v.status, note: S(v.note) })).sort((a, b) => a.t - b.t);
  if (!visits.length || !S(r.id) || !S(r.street) || !S(r.nr)) return null;
  const o = { id: r.id, visits, status: visits[visits.length - 1].status, due: /^\d{4}-\d\d-\d\d$/.test(r.due) ? r.due : '', days: (Array.isArray(r.days) ? r.days : []).filter(d => Number.isInteger(d) && d >= 0 && d < 7) };
  for (const k of ['street', 'zip', 'city', 'nr', 'unit', 'name', 'phone', 'qty']) o[k] = S(r[k]);
  return o;
};
const restore = async file => {
  let list;
  try { list = JSON.parse(await file.text()).tueren.map(clean).filter(Boolean); } catch { return toast('Das ist keine Sicherung dieser App.'); }
  // Bei gleicher Tür gewinnt der Eintrag mit dem neueren Besuch.
  const mine = new Map(all().map(r => [hkey(r), r])), add = [], drop = [];
  for (const r of list) {
    const m = data.get(r.id) || mine.get(hkey(r));
    if (!m) add.push(r); else if (last(r).t > last(m).t) { add.push(r); if (m.id !== r.id) drop.push(m.id); }
  }
  try { await persist(s => { drop.forEach(i => s.delete(i)); add.forEach(r => s.put(r)); }); } catch { return fail(); }
  drop.forEach(i => data.delete(i)); add.forEach(r => data.set(r.id, r));
  draw(); toast(`${add.length} Türen übernommen, ${list.length - add.length} waren schon aktuell.`);
};

/* ---------- Bedienung ---------- */
const ACT = {
  locate, save,
  map: () => {
    map.open = !map.open; $('mapopen').hidden = !map.open; $('map').querySelector('.maphead').setAttribute('aria-expanded', map.open);
    if (!map.open) return stopWatch();
    $('map').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'end' }); openMap();
  },
  follow: () => { map.follow = true; $('follow').hidden = true; if (here) showHere(true); },
  nr: v => { form.nr = shift(form.nr, v * form.step); },
  step: v => { form.step = +v; },
  status: v => { form.status = v; if (v !== 'spaeter' && v !== 'nichtda') form.due = ''; },
  due: v => { form.due = form.due === v ? '' : v; },
  day: v => { v = +v; form.days = form.days.includes(v) ? form.days.filter(d => d !== v) : [...form.days, v]; },
  quick: v => { const l = form.note.split(', ').map(x => x.trim()).filter(Boolean); form.note = (l.includes(v) ? l.filter(x => x !== v) : [...l, v]).join(', '); },
  qty: v => { const n = Math.max(0, (parseInt(form.qty, 10) || 0) + +v); form.qty = n ? String(n) : ''; },
  cancel: () => { house = form.edit; form = { ...blank(), step: form.step }; keep(); go('haus'); },
  street: v => { street = v; go('strasse'); },
  house: v => { house = v; go('haus'); },
  tostreet: () => { street = skey(data.get(house)); go('strasse'); },
  here: () => { const s = streets().find(x => x.k === street), l = s.list.reduce((a, b) => last(a).t > last(b).t ? a : b); form = { ...blank(), step: form.step, street: s.name, zip: s.zip, city: s.city, nr: shift(l.nr, form.step) }; locMsg = ''; keep(); go('erfassen'); },
  again: () => load(data.get(house)),
  edit: () => load(data.get(house), true),
  range: v => { range = v; pick = -1; },
  month: v => { month = +v ? addMonth(curMonth(), +v) : ''; day = ''; pick = -1; },
  'day-pick': v => { day = v; },
  col: v => { pick = pick === +v ? -1 : +v; },
  tomonth: () => { range = 'monat'; pick = -1; go('zahlen'); },
  back: () => { history.length > 1 ? history.back() : go(tab); },
  delete: async () => {
    if (confirmId !== house) { confirmId = house; return; }
    const r = data.get(house); confirmId = '';
    try { await del(r.id); } catch { return fail(); }
    street = skey(r); toast('Eintrag gelöscht', async () => { await put(r); house = r.id; go('haus'); });
    go('strasse');
  },
  wipe: async () => {
    if (confirmId !== 'wipe') { confirmId = 'wipe'; return; }
    confirmId = '';
    try { await persist(s => s.clear()); } catch { return fail(); }
    data.clear(); form = blank(); keep(); toast('Alles gelöscht');
  },
  backup: async () => { if (await share(`broetchenrunde-${iso(new Date())}.json`, 'application/json', JSON.stringify({ version: 1, tueren: all() }))) ls.set('backup', Date.now()); },
  csv: () => { share(`broetchenrunde-${iso(new Date())}.csv`, 'text/csv', csv()); },
  undo: async () => { const f = undo; undo = null; $('toast').classList.remove('on'); try { await f?.(); } catch { fail(); } }
};
const REDRAW = new Set(['nr', 'step', 'status', 'due', 'day', 'quick', 'qty', 'range', 'month', 'day-pick', 'col', 'delete', 'wipe', 'backup', 'undo']);
const POP = new Set(['status', 'due', 'day', 'day-pick', 'quick']);
let busy = false;
document.addEventListener('pointerdown', e => { // Welle, die vom Finger ausgeht
  const b = e.target.closest('.btn,.locate,.chip,.rnd,.item,.day'); if (!b) return;
  const r = b.getBoundingClientRect(), s = document.createElement('span'), d = Math.max(r.width, r.height) * 2;
  s.className = 'wave'; s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
  b.append(s); setTimeout(() => s.remove(), 550);
});
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-a]'); if (!b || busy) return;
  const a = b.dataset.a, sel = `[data-a="${a}"]` + (b.dataset.v ? `[data-v="${CSS.escape(b.dataset.v)}"]` : '');
  if (a !== 'locate') busy = true; // Doppeltipp darf nicht zweimal speichern
  try { await ACT[a](b.dataset.v); } finally { busy = false; }
  if (REDRAW.has(a)) { keep(); draw(a === 'month' || a === 'range' ? 'grow' : undefined); const el = $('main').querySelector(sel); el?.focus({ preventScroll: true }); if (POP.has(a)) el?.classList.add('pop'); if (a === 'nr') $('f-nr').classList.add('pop'); }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.f) { form[t.dataset.f] = t.value; keep(); if (t.id === 'f-due') draw(); if ('street nr unit city'.includes(t.dataset.f)) $('known').innerHTML = knownBox(); }
  if (t.id === 'q') { query = t.value; $('res').innerHTML = results(); }
});
document.addEventListener('change', e => { if (e.target.id === 'imp' && e.target.files[0]) restore(e.target.files[0]); });
document.addEventListener('visibilitychange', () => { document.hidden ? stopWatch() : startWatch(); });
addEventListener('hashchange', () => { confirmId = ''; if (!['strassen', 'strasse', 'haus'].includes(view())) query = ''; draw(true); });

/* ---------- Start ---------- */
$('splash').addEventListener('pointerdown', () => $('splash').classList.add('skip'));
$('splash').addEventListener('animationend', e => { if (e.target === $('splash')) $('splash').hidden = true; });
(async () => {
  if (DEMO) {
    window.BR_DEMO.forEach(r => data.set(r.id, r));
    $('notice').textContent = 'Vorschau: Beispieldaten, nichts wird gespeichert'; $('notice').hidden = false;
  } else {
    try {
      idb = await openDb();
      await new Promise((ok, no) => { const r = idb.transaction('tueren').objectStore('tueren').getAll(); r.onsuccess = () => { r.result.forEach(x => data.set(x.id, x)); ok(); }; r.onerror = () => no(r.error); });
      navigator.storage?.persist?.().catch(() => {});
    } catch { $('notice').textContent = 'Achtung: Auf diesem Gerät kann nichts gespeichert werden. Bitte nicht im privaten Modus öffnen.'; $('notice').hidden = false; }
    const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    if (!app && idb && /iPhone|iPad|Android/.test(navigator.userAgent)) { $('notice').textContent = 'Zuerst über Teilen „Zum Home-Bildschirm“ hinzufügen, dann dort öffnen. Einträge aus dem Browser wandern nicht mit.'; $('notice').hidden = false; }
    const sw = navigator.serviceWorker;
    if (sw) {
      const had = !!sw.controller;
      sw.register('sw.js').then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); })).catch(() => {});
      sw.addEventListener('controllerchange', () => { if (had) toast('Neue Version ist da', () => location.reload(), 'Neu laden'); });
    }
  }
  if (form.edit && !data.has(form.edit)) form = blank();
  buildMap(); draw(true);
})();
}

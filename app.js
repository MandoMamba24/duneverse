(() => {
"use strict";
const D = window.DATA, $ = (s) => document.querySelector(s), main = $("#main");
const SECTIONS = [["journal", "Journal"], ["characters", "Characters"], ["web", "Web"], ["map", "Map"], ["journeys", "Journeys"], ["glossary", "Glossary"], ["timeline", "Timeline"]];
const store = { get(k) { try { return localStorage.getItem("sandmark." + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem("sandmark." + k, v); } catch {} } };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
let limit = -1, route = location.hash.slice(1);
{ const m = store.get("mark"); if (m === "all") limit = D.horizon; else if (m !== null) { const i = D.units.findIndex((u) => u.id === m); if (i >= 0) limit = i; } }

const { drawn, credit, face } = window.FACES(D, () => limit);
let clips = 0;

// Everything drawn on the page passes through these filters.
const upTo = (rows) => rows.filter((r) => r.h <= limit);
const people = () => upTo(D.characters).map((p) => ({ ...p, facts: upTo(p.facts) }));
const places = () => upTo(D.places).map((p) => ({ ...p, facts: upTo(p.facts) }));
const links = () => upTo(D.relations);
const trips = () => D.journeys.map((j) => ({ ...j, stops: upTo(j.stops) })).filter((j) => j.stops.length);
const notes = () => upTo(D.notes);

const split = (id) => { const [b, t] = id.split(":"); return [D.titles[b] || b, /^\d+$/.test(t) ? `chapter ${t}` : t]; };
const long = (id) => split(id).join(", ");
const cite = (id) => { const [b, t] = split(id); return `<span class="cite">${esc(b)} ${esc(t.replace("chapter ", ""))}</span>`; };
const initials = (n) => n.replace(/^(Lady|Duke|Dr\.|Count|Baron|Princess|Beast|Gaius Helen) /, "").split(/[\s-]/).map((x) => x[0]).slice(0, 2).join("");
const head = (title, text, trail) => `<header class="head${trail ? " trail" : ""}"><canvas aria-hidden="true"></canvas><div><h1>${esc(title)}</h1><p>${text}</p></div></header>`;
const factList = (fs) => `<ul class="facts">${fs.map((f) => `<li class="${f.basis}">${esc(f.text)} ${cite(f.at)}${f.basis === "said" ? ' <span class="small muted">someone’s claim</span>' : ""}</li>`).join("")}</ul>`;
const mentions = (p, text) => p.name.split(/\s/).filter((w) => !/^(Lady|Duke|Dr\.|Count|Baron|Princess|Beast|Helen|IV|Atreides|Harkonnen)$/.test(w)).some((w) => new RegExp(`(^|[^\\p{L}])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^\\p{L}]|$)`, "iu").test(text));
const noteHTML = (n) => `<article class="note"><div>${cite(n.about)}${n.looking_back ? '<span class="tag">Looking back</span>' : ""}${n.prediction ? '<span class="tag">Prediction</span>' : ""}</div><blockquote>${esc(n.text)}</blockquote><div class="small muted">${esc(n.date)}</div></article>`;
const soon = () => limit > D.filled ? `<p class="small muted">Filled in through ${esc(long(D.units[D.filled].id))} so far.</p>` : "";

// "Previously" opens by itself after a week away and stays that way for the rest of the visit.
const WEEK = 7 * 864e5, VISIT = 36e5;
let prevOpen = false;
function visit() {
  const now = Date.now(), seen = +store.get("seen"), back = +store.get("back");
  const returned = seen > 0 && now - seen >= WEEK;
  if (returned) store.set("back", now);
  if (returned || (back > 0 && now - back < VISIT)) prevOpen = true;
  store.set("seen", now);
  return returned;
}
// The last three finished chapters, oldest first, so it reads as a story.
function previously() {
  const rows = upTo(D.recaps).slice(-3), ps = people(); if (!rows.length) return "";
  return `<div class="wrap"><section class="prev"><details id="prev" ${prevOpen ? "open" : ""}><summary><h2>Previously</h2><span class="small muted">Last ${rows.length > 1 ? rows.length + " chapters" : "chapter"}<i aria-hidden="true"></i></span></summary><ol>${rows.map((x) => `<li><h3>${esc(long(x.at))}</h3><p>${esc(x.text)}</p><div class="cast">${x.who.map((w) => ps.find((p) => p.id === w)).filter(Boolean).map((p) => `<a href="#characters/${p.id}" aria-label="${esc(p.name)}" title="${esc(p.name)}">${face(p.id) || esc(initials(p.name))}</a>`).join("")}</div></li>`).join("")}</ol></details></section></div>`;
}

const NEWEST = 5;
function allNotes() {
  const ns = notes(), at = (id) => ns.filter((n) => n.about === id); if (!ns.length) return missing();
  return head("All notes", `${ns.length} ${ns.length > 1 ? "notes" : "note"}, in chapter order.`) + `<div class="wrap"><p><a class="btn" href="#journal">Back to the journal</a></p>${Object.keys(D.titles).map((b) => [b, D.units.filter((u) => u.id.startsWith(b + ":") && at(u.id).length)]).filter(([, us]) => us.length).map(([b, us]) => `<h2>${esc(D.titles[b])}</h2>${us.map((u) => { const t = split(u.id)[1]; return `<h3 class="chap">${esc(t[0].toUpperCase() + t.slice(1))}</h3>${at(u.id).map(noteHTML).join("")}`; }).join("")}`).join("")}</div>`;
}

function journal(id) {
  if (id === "notes") return allNotes();
  const ns = notes().slice().reverse(), seen = D.units.slice(0, limit + 1);
  const total = D.units.reduce((a, u) => a + u.words, 0), done = seen.reduce((a, u) => a + u.words, 0);
  const groups = Object.keys(D.titles).map((b) => [b, seen.filter((u) => u.id.startsWith(b + ":"))]).filter(([, us]) => us.length);
  const row = (u) => { const t = split(u.id)[1].replace("chapter ", ""), n = isNaN(t); return `<li><span class="num">${n ? "·" : t}</span><span>${n ? esc(t[0].toUpperCase() + t.slice(1)) : u.finder ? esc(u.finder) : '<span class="muted">Not described yet</span>'}</span><span class="small muted">${Math.max(1, Math.round(u.words / 250))} min</span></li>`; };
  return head("Notes in the sand", `Thoughts on the series, kept chapter by chapter. Showing everything through ${esc(long(D.units[limit].id))}.`, true) + previously() +
  `<div class="wrap split"><section><h2>Notes</h2>${ns.length ? ns.slice(0, NEWEST).map(noteHTML).join("") + (ns.length > NEWEST ? `<p><a class="btn" href="#journal/notes">Show all ${ns.length} notes</a></p>` : "") : '<div class="empty"><p>No notes yet.</p><p class="muted">Send Claude a message such as <code>bk1:3, here’s what I thought…</code> and it will appear here, word for word.</p></div>'}</section>
  <section><h2>Progress</h2><p>${limit + 1} of ${D.units.length} chapters, ${Math.round(done / total * 100)}% by length. Each one leaves a footprint in the sand above.</p>
  <h2>Find your chapter</h2>${groups.map(([b, us], i) => `<details ${i ? "" : "open"}><summary><span>${esc(D.titles[b])}</span><span class="small muted">${us.length} sections</span></summary><ul class="rows">${us.map(row).join("")}</ul></details>`).join("")}</section></div>`;
}

function characters(id) {
  const ps = people();
  if (!id) return head("Characters", "Everyone met so far, in order of appearance.") + `<div class="wrap">${soon()}<label class="find" for="find">Find someone</label><input id="find" type="search" autocomplete="off"><ul class="people">${ps.map((p) => `<li data-name="${esc(p.name.toLowerCase())}"><a href="#characters/${p.id}"><span class="seal" aria-hidden="true">${face(p.id) || esc(initials(p.name))}</span><span><h3>${esc(p.name)}</h3><span class="small muted">First seen in ${esc(long(p.first))}</span></span></a></li>`).join("")}</ul></div>`;
  const p = ps.find((x) => x.id === id); if (!p) return missing();
  const ls = links().filter((r) => r.a === id || r.b === id), ns = notes().filter((n) => mentions(p, n.text)), trip = trips().some((j) => j.who === id);
  return head(p.name, `First seen in ${esc(long(p.first))}.`) + `<div class="wrap split"><section>${drawn(id) ? `<figure class="who">${face(id)}<figcaption class="small muted">${esc(credit(id))}</figcaption></figure>` : ""}<h2>What we know</h2>${factList(p.facts)}<h2>Notes</h2>${ns.length ? ns.map(noteHTML).join("") : '<p class="muted">No notes mention this character yet.</p>'}</section>
  <section><h2>Connections</h2>${relList(id, ls, ps)}<div class="chips"><a class="btn" href="#web/${id}">See in the web</a>${trip ? `<a class="btn" href="#journeys/${id}">Follow the journey</a>` : ""}<a class="btn" href="#characters">All characters</a></div></section></div>`;
}
const relList = (id, ls, ps) => ls.length ? `<ul class="facts">${ls.map((r) => { const o = ps.find((x) => x.id === (r.a === id ? r.b : r.a)); return `<li class="${r.basis}"><a href="#characters/${o.id}">${esc(o.name)}</a><br>${esc(r.a === id ? r.b_is : r.a_is)} ${cite(r.at)}</li>`; }).join("")}</ul>` : '<p class="muted">No connections recorded yet.</p>';

const KINDS = { family: "Family", service: "Service", bond: "Teaching and friendship", rivalry: "Conflict" };
const ORDER = ["Atreides household", "Fremen", "Harkonnens", "Imperial court", "Bene Gesserit", "Guild and Tleilaxu", "Smugglers", "Others"];
const node = (p, x, y, r = 25, guest = false) => `<a href="#web/${p.id}" aria-label="${esc(p.name)}"><circle cx="${x}" cy="${y}" r="${r}" ${guest ? 'fill="var(--bg)" stroke="var(--soft)" stroke-width="2"' : 'fill="var(--dune2)" stroke="var(--bg)" stroke-width="4"'}/><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="15" font-weight="600">${drawn(p.id) ? "" : esc(initials(p.name))}</text>${drawn(p.id) ? `<svg x="${x - r + 2}" y="${y - r + 2}" width="${2 * r - 4}" height="${2 * r - 4}" class="mini"><defs><clipPath id="round-${p.id}-${++clips}" ><circle cx="${r - 2}" cy="${r - 2}" r="${r - 2}"/></clipPath></defs><g clip-path="url(#round-${p.id}-${clips})">${face(p.id).replace("<svg", `<svg width="${2 * r - 4}" height="${2 * r - 4}"`)}</g></svg>` : ""}<text x="${x}" y="${y + r + 17}" text-anchor="middle" font-size="14" stroke="var(--bg)" stroke-width="5" paint-order="stroke">${esc(p.short || p.name)}</text></a>`;
const line = (r, a, b) => `<line class="${r.type}" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke-width="2.5" ${r.basis === "said" ? 'stroke-dasharray="7 6"' : ""}/>`;

// Family links, read the same way whichever side they were written from.
const COUPLE = /^(Husband|Wife|Widow|Partner)/, ELDER = /^(Mother|Father|Uncle|Aunt)/;
function kin(ls) {
  const pairs = [], down = [];
  for (const r of ls) if (r.type === "family") {
    if (COUPLE.test(r.a_is)) pairs.push({ a: r.a, b: r.b, said: r.basis === "said", label: /in name/.test(r.a_is + r.b_is) ? "in name only" : /Widow/.test(r.a_is + r.b_is) ? "widowed" : r.a_is === "Partner" ? "partners" : "married" });
    else if (ELDER.test(r.a_is)) down.push({ up: r.a, kid: r.b, as: r.b_is, said: r.basis === "said" });
    else if (ELDER.test(r.b_is)) down.push({ up: r.b, kid: r.a, as: r.a_is, said: r.basis === "said" });
  }
  // An uncle is drawn above someone only when no parent of theirs is known.
  const own = (d) => /^(Son|Daughter)/.test(d.as);
  return { pairs, down: down.filter((d) => own(d) || !down.some((e) => e.kid === d.kid && own(e))) };
}

// One family: couples side by side, children hanging from the pair they belong to.
const ROW = 134, MATE = 130, SLOT = 48;
function tree(ids, pairs, down, who, home) {
  const pos = new Map(), kids = new Set(down.map((d) => d.kid));
  const matesOf = (id) => pairs.filter((p) => p.a === id || p.b === id).map((p) => (p.a === id ? p.b : p.a));
  const unit = (id, seen) => { // returns people with x relative to `id`, and the left/right edge of each row
    seen.add(id);
    const mates = matesOf(id).filter((m) => !seen.has(m)); mates.forEach((m) => seen.add(m));
    const at = [[id, 0, 0]], xs = new Map([[id, 0]]); let right = 0, left = 0;
    mates.forEach((m, i) => { const x = i % 2 ? (left -= MATE) : (right += MATE); at.push([m, x, 0]); xs.set(m, x); });
    const edge = [[left - SLOT, right + SLOT]], next = [...new Set(down.filter((d) => xs.has(d.up)).map((d) => d.kid))].filter((k) => !seen.has(k));
    if (next.length) {
      let row = [], rim = []; const heads = [];
      for (const k of next) {
        if (seen.has(k)) continue;
        const u = unit(k, seen), dx = rim.length ? Math.max(...u.edge.map((e, l) => (rim[l] ? rim[l][1] - e[0] : -1e9))) : 0;
        u.at.forEach((p) => row.push([p[0], p[1] + dx, p[2] + 1])); heads.push(dx);
        u.edge.forEach((e, l) => { rim[l] = rim[l] ? [Math.min(rim[l][0], e[0] + dx), Math.max(rim[l][1], e[1] + dx)] : [e[0] + dx, e[1] + dx]; });
      }
      const ups = [...new Set(down.filter((d) => next.includes(d.kid) && xs.has(d.up)).map((d) => xs.get(d.up)))];
      const move = (Math.min(...ups) + Math.max(...ups)) / 2 - (heads[0] + heads[heads.length - 1]) / 2;
      row.forEach((p) => at.push([p[0], p[1] + move, p[2]])); rim.forEach((e, l) => { edge[l + 1] = [e[0] + move, e[1] + move]; });
    }
    return { at, edge };
  };
  const seen = new Set(); let off = 0, W = 0, deep = 0;
  const tops = ids.filter((id) => !kids.has(id) && !matesOf(id).some((m) => kids.has(m))).sort((a, b) => matesOf(b).length - matesOf(a).length);
  for (const id of [...tops, ...ids]) {
    if (seen.has(id)) continue;
    const u = unit(id, seen), lo = Math.min(...u.edge.map((e) => e[0])), hi = Math.max(...u.edge.map((e) => e[1]));
    u.at.forEach(([p, x, y]) => { pos.set(p, [off + x - lo, 32 + y * ROW]); deep = Math.max(deep, y); }); off += hi - lo; W = off;
  }
  const dash = (d) => (d.some((x) => x.said) ? ' stroke-dasharray="7 6"' : "");
  let art = pairs.map((p) => { const a = pos.get(p.a), b = pos.get(p.b); return `<path class="family" d="M${a}L${b}"${dash([p])}/><text class="tie" x="${(a[0] + b[0]) / 2}" y="${a[1] - 9}" text-anchor="middle">${p.label}</text>`; }).join("");
  const sets = new Map();
  for (const k of kids) { const ds = down.filter((d) => d.kid === k), key = ds.map((d) => d.up).sort().join(); sets.set(key, [...(sets.get(key) || []), ds]); }
  let tags = "";
  for (const g of sets.values()) {
    const ups = g[0].map((d) => pos.get(d.up)), x = ups.reduce((t, p) => t + p[0], 0) / ups.length, y = ups[0][1], bar = y + 82, plain = g.every((ds) => /^(Son|Daughter)/.test(ds[0].as));
    for (const ds of g) { const [kx, ky] = pos.get(ds[0].kid); art += `<path class="family" d="M${x} ${ups.length > 1 ? y : y + 50}V${bar}H${kx}V${ky - 27}"${dash(ds)}/>`; if (!plain) tags += `<text class="tie" x="${kx}" y="${ky + 58}" text-anchor="middle">${esc(ds[0].as.toLowerCase())}</text>`; }
  }
  return `<svg viewBox="0 0 ${W} ${32 + deep * ROW + (tags ? 66 : 52)}" style="width:${W}px" role="group" aria-label="${esc(ids.map((id) => who.get(id).name).join(", "))}">${art}${ids.map((id) => node(who.get(id), ...pos.get(id), 25, !home(id))).join("")}${tags}</svg>`;
}
function groups(ps, ls) {
  const who = new Map(ps.map((p) => [p.id, p])), of = new Map(ps.map((p) => { const g = [...new Set(upTo(p.groups).map((x) => x.name))], real = g.filter((x) => x !== "Others"); return [p.id, real.length ? real : ["Others"]]; }));
  const { pairs, down } = kin(ls), share = (a, b) => of.get(a).some((g) => of.get(b).includes(g));
  return ORDER.filter((g) => ps.some((p) => of.get(p.id).includes(g))).map((g) => {
    const inn = (id) => of.get(id).includes(g), home = (id) => of.get(id)[0] === g;
    // Relatives from another group join only where nobody else would show the link.
    const pr = pairs.filter((p) => (inn(p.a) && inn(p.b)) || (!share(p.a, p.b) && (home(p.a) || home(p.b))));
    const wed = new Set(pr.flatMap((p) => [p.a, p.b]));
    const dn = down.filter((d) => ((inn(d.up) || wed.has(d.up)) && inn(d.kid)) || (home(d.up) && !down.some((e) => e.kid === d.kid && share(e.up, e.kid))));
    const ids = new Set(ps.filter((p) => inn(p.id)).map((p) => p.id)); pr.forEach((p) => ids.add(p.a).add(p.b)); dn.forEach((d) => ids.add(d.up).add(d.kid));
    const links = [...pr.map((p) => [p.a, p.b]), ...dn.map((d) => [d.up, d.kid])], left = new Set(ids), sets = [];
    while (left.size) { const set = [[...left][0]]; left.delete(set[0]); for (const p of set) for (const [a, b] of links) for (const q of a === p ? [b] : b === p ? [a] : []) if (left.delete(q)) set.push(q); sets.push(set); }
    sets.sort((a, b) => b.length - a.length);
    const fam = sets.filter((x) => x.length > 1), solo = sets.filter((x) => x.length === 1);
    const draw = (set) => tree(set, pr.filter((p) => set.includes(p.a)), dn.filter((d) => set.includes(d.up)), who, home);
    return `<section class="clan"><h2>${esc(g)}</h2>${fam.length ? `<div class="stage trees">${fam.map(draw).join("")}</div>` : ""}${solo.length ? `<div class="stage trees">${solo.map(draw).join("")}</div>` : ""}</section>`;
  }).join("");
}

let kind = "";
function web(id) {
  const ps = people(), ls = links(), focus = ps.find((p) => p.id === id);
  if (!ps.length || (id && !focus)) return missing();
  const top = head("Relationship web", "Who is tied to whom, as far as you’ve read.");
  if (!focus) return top + `<div class="wrap">${soon()}<p>Choose anyone to see all of their connections. Lines show family: couples side by side, children below. An outlined circle means that person’s main group is a different one.</p><div class="clans">${groups(ps, ls)}</div></div>`;
  const mine = ls.filter((r) => r.a === id || r.b === id), kinds = Object.keys(KINDS).filter((k) => mine.some((r) => r.type === k));
  if (!kinds.includes(kind)) kind = "";
  const rs = mine.filter((r) => !kind || r.type === kind).sort((a, b) => kinds.indexOf(a.type) - kinds.indexOf(b.type));
  const other = (r) => ps.find((p) => p.id === (r.a === id ? r.b : r.a)), near = [...new Set(rs.map(other))], n = near.length, crowd = n > 10, W = crowd ? 560 : 420, H = crowd ? 800 : 440, mid = [W / 2, H / 2 - 8];
  const pos = new Map(near.map((p, i) => { const a = i / n * Math.PI * 2 - Math.PI / 2, far = crowd && i % 2 ? .68 : 1; return [p.id, [mid[0] + Math.cos(a) * (W / 2 - 60) * far, mid[1] + Math.sin(a) * (H / 2 - 50) * far]]; })); pos.set(id, mid);
  return top + `<div class="wrap" id="focus"><div class="chips"><a class="btn" href="#web">Back to everyone</a></div><h2>${esc(focus.name)}</h2>
  ${kinds.length > 1 ? `<div class="chips" role="group" aria-label="Kind of connection"><button class="btn" data-kind="" aria-pressed="${!kind}">All</button>${kinds.map((k) => `<button class="btn" data-kind="${k}" aria-pressed="${kind === k}"><i class="${k}"></i>${KINDS[k]}</button>`).join("")}</div>` : ""}
  <div class="split"><div class="stage"><svg viewBox="0 0 ${W} ${H}" role="group" aria-label="Connections of ${esc(focus.name)}">${rs.map((r) => line(r, pos.get(r.a), pos.get(r.b))).join("")}${near.map((p) => node(p, ...pos.get(p.id))).join("")}${node(focus, ...mid, 34)}</svg><p class="small muted">A dashed line is something a character claims.</p></div><section>${relList(id, rs, ps)}<div class="chips"><a class="btn" href="#characters/${id}">Open full profile</a></div></section></div></div>`;
}

const LOOK = { sand: ["#d9a066", "#b87840"], water: ["#6f97a8", "#4b7384"], dark: ["#5b5360", "#3e3744"], stone: ["#a39282", "#7c6c5f"] };
function globe(p, r) {
  const [a, b] = LOOK[p.look] || LOOK.stone, y = (deg) => (-Math.sin(deg * Math.PI / 180) * r).toFixed(1), w = (deg) => (Math.cos(deg * Math.PI / 180) * r).toFixed(1);
  let g = `<circle r="${r}" fill="${a}"/><path d="M${r * .35} ${-r * .937}A${r} ${r} 0 0 1 ${r * .35} ${r * .937}A${r * 1.25} ${r * 1.25} 0 0 0 ${r * .35} ${-r * .937}Z" fill="${b}"/>`;
  if (p.bands && p.facts.some((f) => /north to/.test(f.text))) g += `<path d="M${-w(72)} ${y(72)}A${r} ${r} 0 0 1 ${w(72)} ${y(72)}Z M${-w(76)} ${y(-76)}A${r} ${r} 0 0 0 ${w(76)} ${y(-76)}Z" fill="#fff" stroke="#8a7a6c" stroke-width="1"/>` + p.bands.map((d) => `<line x1="${-w(d)}" x2="${w(d)}" y1="${y(d)}" y2="${y(d)}" stroke="#33231a" stroke-dasharray="4 4"/>`).join("");
  return g;
}
function chart(ls, world) {
  const p = ls.find((x) => x.world === world.id && x.from && D.units.findIndex((u) => u.id === x.from.at) <= limit), o = p && ls.find((x) => x.id === p.from.place);
  if (!o) return "";
  const a = p.from.bearing * Math.PI / 180, x = 90 + Math.sin(a) * 170, y = 175 - Math.cos(a) * 170, dot = (n, X, Y) => `<circle cx="${X}" cy="${Y}" r="8" fill="var(--accent)"/><text x="${X}" y="${Y + 26}" text-anchor="middle" font-size="15" font-weight="600">${esc(n)}</text>`;
  return `<svg viewBox="0 0 340 215" role="img" aria-label="${esc(p.name)} lies about ${p.from.km} km from ${esc(o.name)}"><line x1="90" y1="175" x2="${x}" y2="${y}" stroke="var(--ink)" stroke-width="2" stroke-dasharray="5 5"/><text x="${(90 + x) / 2 + 12}" y="${(175 + y) / 2 + 14}" font-size="14">about ${p.from.km} km</text>${dot(o.name, 90, 175)}${dot(p.name, x, y)}<path d="M30 62V22M23 32L30 20L37 32" fill="none" stroke="var(--ink)" stroke-width="2"/><text x="30" y="80" text-anchor="middle" font-size="13">N</text></svg>`;
}
function map(id) {
  const ls = places(), worlds = ls.filter((p) => p.kind === "world"), sel = ls.find((p) => p.id === id) || worlds[0];
  if (!sel) return missing();
  const world = sel.world ? ls.find((p) => p.id === sel.world) : sel, inside = ls.filter((p) => p.world === world.id);
  const banded = world.bands && world.facts.some((f) => /north to/.test(f.text));
  return head("Map", "Places appear here as you reach them.") + `<div class="wrap">${soon()}<div class="chips">${worlds.map((p) => `<a class="btn" href="#map/${p.id}" ${p === world ? 'aria-current="true"' : ""}>${esc(p.name)}</a>`).join("")}</div>
  <div class="split even"><div class="stage"><svg viewBox="-200 -170 400 340" role="img" aria-label="${esc(world.name)}">${globe(world, 135)}${banded ? '<text x="78" y="-122" font-size="13">60° north</text><text x="58" y="143" font-size="13">70° south</text>' : ""}</svg>
  <p class="small muted">${banded ? "The dashed lines and ice caps follow the text; the rest is illustrative." : "Illustrative. The text hasn’t described this world’s layout yet."} Distances between worlds aren’t given.</p>${chart(ls, world)}</div>
  <section><h2>${esc(sel.name)}</h2>${factList(sel.facts)}${sel !== world ? `<p><a href="#map/${world.id}">Back to ${esc(world.name)}</a></p>` : ""}${inside.length ? `<h2>On ${esc(world.name)}</h2><ul class="people">${inside.map((p) => `<li><a href="#map/${p.id}"><span><h3>${esc(p.name)}</h3><span class="small muted">${esc(p.kind)}${p.from && D.units.findIndex((u) => u.id === p.from.at) <= limit ? `, placed relative to ${esc(ls.find((x) => x.id === p.from.place).name)}` : ", exact position not given"}</span></span></a></li>`).join("")}</ul>` : ""}</section></div></div>`;
}

const STATUS = { there: "", planned: "About to travel", past: "Earlier in life" };
function journeys(id) {
  const ts = trips(), ps = people(), pl = places(), j = ts.find((t) => t.who === id) || ts[0];
  if (!j) return missing();
  const name = (w) => ps.find((p) => p.id === w).name;
  return head("Journeys", "Follow one person’s travels, chapter by chapter.") + `<div class="wrap">${soon()}<div class="chips">${ts.map((t) => `<a class="btn" href="#journeys/${t.who}" ${t === j ? 'aria-current="true"' : ""}>${esc(name(t.who))}</a>`).join("")}</div>
  <h2>${esc(name(j.who))}</h2><ol class="stops">${j.stops.map((s) => { const p = pl.find((x) => x.id === s.place); return `<li class="${s.status}"><h3><a href="#map/${p.id}">${esc(p.name)}</a></h3>${esc(s.text)} ${cite(s.at)}${STATUS[s.status] ? `<br><span class="small muted">${STATUS[s.status]}</span>` : ""}</li>`; }).join("")}</ol></div>`;
}
const terms = () => upTo(D.glossary).map((g) => ({ ...g, facts: upTo(g.facts) }));
function glossary() {
  const ts = terms(); if (!ts.length) return missing();
  return head("Glossary", "Plain meanings for the words met so far.") + `<div class="wrap">${soon()}<label class="find" for="find">Find a word</label><input id="find" type="search" autocomplete="off"><p class="muted" id="none" hidden>No match in what you’ve read so far.</p><dl class="terms">${ts.map((g) => `<div data-name="${esc(g.term.toLowerCase().replace(/’/g, "'"))}"><dt>${esc(g.term)}</dt>${g.facts.map((f) => `<dd>${esc(f.text)} ${cite(f.at)}</dd>`).join("")}</div>`).join("")}</dl></div>`;
}
function timeline() {
  const es = D.timeline.map((e) => ({ ...e, events: upTo(e.events) })).filter((e) => e.events.length); if (!es.length) return missing();
  return head("Timeline", "What happened when, in the order it took place rather than the order you read it.") + `<div class="wrap">${soon()}${es.map((e) => `<h2>${esc(e.name)}</h2><ol class="stops">${e.events.map((x) => `<li><h3>${esc(x.when)}</h3>${esc(x.text)} ${x.src ? `<span class="cite">${esc(D.titles.bk1)} glossary</span>` : cite(x.at)}</li>`).join("")}</ol>`).join("")}</div>`;
}
const missing = () => head("Nothing here yet", 'There’s nothing to show at your bookmark. <a href="#journal">Go to the journal</a>.');

const VIEWS = { journal, characters, web, map, journeys, glossary, timeline };
function draw(moved) {
  const [s, id] = route.split("/"), sec = VIEWS[s] ? s : "journal";
  // Phones show the first four; the rest sit under More. Wide screens show all of them.
  const tab = ([k, v]) => `<a href="#${k}" ${k === sec ? 'aria-current="page"' : ""}>${v}</a>`, late = SECTIONS.slice(4).some(([k]) => k === sec);
  $("#nav").innerHTML = SECTIONS.slice(0, 4).map(tab).join("") + `<button id="more" type="button" aria-expanded="false" aria-controls="rest" ${late ? 'class="here"' : ""}>${late ? SECTIONS.find(([k]) => k === sec)[1] : "More"}</button><div id="rest">${SECTIONS.slice(4).map(tab).join("")}</div>`;
  document.title = `${SECTIONS.find(([k]) => k === sec)[1]} | DuneVerse`;
  const mark = $("#mark"); mark.textContent = limit < 0 ? "Set bookmark" : split(D.units[limit].id).map((x, i) => i ? x.replace("chapter", "ch.") : x.replace(/^Dune /, "")).join(", ");
  mark.setAttribute("aria-label", "Change bookmark. " + mark.textContent);
  if (limit < 0) { main.innerHTML = head("How far have you read?", "Set your bookmark and this site will show nothing past it.", true); paint(); return ask(); }
  main.innerHTML = VIEWS[sec](id); paint();
  if (moved) { const f = $("#focus"); if (f) f.scrollIntoView(); else scrollTo(0, 0); main.focus({ preventScroll: true }); }
}
const paint = () => { const c = main.querySelector(".head canvas"); if (c) Scene.start(c, c.parentNode.classList.contains("trail") ? limit + 1 : null, D.units.length); };
function ask() {
  const d = $("#ask"), books = Object.keys(D.titles);
  d.innerHTML = `<form method="dialog"><h2 id="ask-title">How far have you read?</h2><p class="muted">You’ll see nothing past your bookmark. You can change it any time.</p><label for="pick">Last chapter you finished</label><select id="pick">${books.map((b) => `<optgroup label="${esc(D.titles[b])}">${D.units.map((u, i) => u.id.startsWith(b + ":") ? `<option value="${i}" ${i === Math.max(limit, 0) ? "selected" : ""}>${esc(long(u.id))}</option>` : "").join("")}</optgroup>`).join("")}</select><button class="btn main" value="set">Set my bookmark</button><button class="btn" value="all">Show everything on the site</button></form>`;
  d.returnValue = ""; if (!d.open) d.showModal();
  d.onclick = (e) => { // acts on the press itself, so it works even where form sending is blocked
    const b = e.target.closest("button"); if (!b) return;
    e.preventDefault();
    if (b.value === "all") { limit = D.horizon; store.set("mark", "all"); } else { limit = +$("#pick").value; store.set("mark", D.units[limit].id); }
    d.close(); draw();
  };
}
const dark = () => document.documentElement.dataset.theme === "dark";
const themeLabel = () => { $("#theme").textContent = dark() ? "Day" : "Night"; $("#theme").setAttribute("aria-label", dark() ? "Switch to day colors" : "Switch to night colors"); };
$("#theme").onclick = () => { const t = dark() ? "light" : "dark"; document.documentElement.dataset.theme = t; store.set("theme", t); themeLabel(); Scene.refresh(); };
$("#mark").onclick = ask;
main.addEventListener("click", (e) => { const b = e.target.closest("[data-kind]"); if (b) { kind = b.dataset.kind; const y = scrollY; draw(); scrollTo(0, y); main.querySelector(`[data-kind="${kind}"]`)?.focus({ preventScroll: true }); } });
main.addEventListener("input", (e) => { if (e.target.id !== "find") return; const q = e.target.value.trim().toLowerCase().replace(/’/g, "'"); let hits = 0; main.querySelectorAll("[data-name]").forEach((li) => { li.hidden = !li.dataset.name.includes(q); hits += !li.hidden; }); const none = $("#none"); if (none) none.hidden = hits > 0; });
const more = (open) => { const b = $("#more"); if (b) b.setAttribute("aria-expanded", open); };
document.addEventListener("click", (e) => more(!!e.target.closest("#more") && $("#more").getAttribute("aria-expanded") !== "true"));
addEventListener("keydown", (e) => { if (e.key === "Escape" && $("#more").getAttribute("aria-expanded") === "true") { more(false); $("#more").focus(); } });
// Move between pages ourselves, so links also work in viewers that block address changes.
function go(to) { route = to; draw(true); try { history.pushState(null, "", "#" + to); } catch {} }
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#"]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault(); const to = a.getAttribute("href").slice(1);
  if (to === "main") main.focus(); else go(to);
});
for (const ev of ["hashchange", "popstate"]) addEventListener(ev, () => { const to = location.hash.slice(1); if (to !== route) { route = to; draw(true); } });
addEventListener("keydown", (e) => { if (e.metaKey || e.ctrlKey || e.altKey || $("#ask").open || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; const s = SECTIONS[e.key - 1]; if (s) go(s[0]); });
main.addEventListener("toggle", (e) => { if (e.target.id === "prev") prevOpen = e.target.open; }, true);
// Phones keep a page alive for days, so coming back to it counts as a visit too.
document.addEventListener("visibilitychange", () => { if (document.hidden) store.set("seen", Date.now()); else if (visit() && limit >= 0 && !$("#ask").open && (route === "" || route === "journal")) draw(); });
visit(); themeLabel(); draw();
})();

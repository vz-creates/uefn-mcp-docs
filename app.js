/*
 * Copyright Velocity_Zero. All rights reserved.
 *
 * Reader for the MCP docs. Classic script (no modules) so it runs from file:// as well as from a web server.
 */
(function () {
  'use strict';

  var DD = window.DD, M = DD.M;
  var RELEASES = M.releases.map(function (r) { return r.id; }), REL = {};
  M.releases.forEach(function (r) { REL[r.id] = r; });
  var LATEST = RELEASES[0];
  var OLDEST = RELEASES.slice().reverse();   // history strings index releases oldest first
  function prevRelease(rel) { var i = RELEASES.indexOf(rel); return i >= 0 && i + 1 < RELEASES.length ? RELEASES[i + 1] : ''; }
  function hasHidden(rel) { var n = (REL[rel] || {}).n || {}; return !!(n.hiddenTools || n.hiddenToolsets); }

  /* ---------- helpers ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function encKey(k) { return k.split('/').map(encodeURIComponent).join('/'); }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function byName(a, b) { return a.n.localeCompare(b.n, 'en', { sensitivity: 'base' }) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0); }
  function loadCf() { var o = {}; try { (JSON.parse(store('md.cfilter') || '[]') || []).forEach(function (k) { o[k] = true; }); } catch (err) { /* ignore a damaged value */ } return o; }
  function saveCf() { store('md.cfilter', JSON.stringify(Object.keys(state.cf).filter(function (k) { return state.cf[k]; }))); }
  function relName(r) { return esc(String(r || '').slice(1)); }

  var ICON = {
    eye: '<svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8 12.1 12.5 8 12.5 1.5 8 1.5 8z"/><circle cx="8" cy="8" r="2" fill="currentColor" fill-opacity=".25"/><path d="M2.5 13.5l11-11"/></svg>',
    chev: '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M3 1.5 6.5 5 3 8.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    down: '<svg class="dd" viewBox="0 0 10 10" aria-hidden="true"><path d="M1.8 3.5 5 6.7l3.2-3.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    group: '<svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"><path d="M8 1.8 14 5v6l-6 3.2L2 11V5z"/><path d="M2 5l6 3.2L14 5M8 8.2v6"/></svg>',
    check: '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2.5 7.5 5.5 10.5 11.5 3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    plus: '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M5 1.5v7M1.5 5h7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    mod: '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5h6M2 6.5h6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    minus: '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1.8 5h6.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
  };
  var CHANGE = { added: ['Added', ICON.plus], modified: ['Modified', ICON.mod], removed: ['Removed', ICON.minus] };
  var CH_ORDER = ['added', 'modified', 'removed'];
  function coin(st) { return st ? '<span class="coin ' + st + '" role="img" aria-label="' + CHANGE[st][0] + '" title="' + CHANGE[st][0] + '">' + CHANGE[st][1] + '</span>' : ''; }
  /* Kind letters are fixed vector shapes, not text: outlines taken from Cascadia Mono (SIL Open Font License 1.1) and
     placed so each outline's true bounds are centered in a 16-unit box. */
  var KIND_PATHS = {
    T: 'M7.46 11.8L7.46 4.2L8.54 4.2L8.54 11.8L7.46 11.8ZM5.22 5.22L5.22 4.2L10.78 4.2L10.78 5.22L5.22 5.22Z',
    f: 'M6.97 8.65L6.97 5.83Q6.97 2.9 9.64 2.9Q10.25 2.9 10.81 3.01L10.69 3.99Q10.36 3.94 10.1 3.93Q9.85 3.91 9.61 3.91Q8.1 3.91 8.1 5.77L8.1 8.65L6.97 8.65ZM5.24 13.1L5.19 12.1L5.77 12.02Q6.39 11.93 6.68 11.51Q6.97 11.1 6.97 10.23L6.97 8.52L8.1 8.52L8.1 10.06Q8.1 11.07 7.84 11.69Q7.58 12.31 7.05 12.63Q6.51 12.95 5.66 13.05L5.24 13.1ZM5.19 7.56L5.19 6.64L10.41 6.64L10.41 7.56L5.19 7.56Z',
    S: 'M7.76 11.91Q7.12 11.91 6.55 11.8Q5.99 11.7 5.51 11.49L5.65 10.41Q6.23 10.66 6.78 10.79Q7.33 10.92 7.85 10.92Q8.6 10.92 8.96 10.66Q9.33 10.4 9.33 9.86Q9.33 9.18 8.63 8.87L7.31 8.27Q6.54 7.91 6.12 7.42Q5.71 6.92 5.71 6.18Q5.71 5.18 6.31 4.64Q6.91 4.09 8.01 4.09Q8.77 4.09 9.36 4.32Q9.95 4.54 10.49 5.05L9.74 5.81Q9.27 5.43 8.86 5.25Q8.45 5.08 8.01 5.08Q7.46 5.08 7.16 5.34Q6.85 5.61 6.85 6.13Q6.85 6.5 7.05 6.73Q7.25 6.96 7.64 7.14L8.75 7.67Q9.59 8.06 10.03 8.56Q10.47 9.06 10.47 9.84Q10.47 10.87 9.8 11.39Q9.13 11.91 7.76 11.91Z',
    M: 'M7.82 8.7L7.98 7.46L8.04 7.46L8.91 4.2L9.67 4.2L9.67 5.55L9.36 5.55L8.49 8.7L7.82 8.7ZM5.47 11.8L5.47 4.2L6.5 4.2L6.5 11.8L5.47 11.8ZM7.51 8.7L6.64 5.55L6.33 5.55L6.33 4.2L7.09 4.2L7.96 7.46L8 7.46L8.11 8.7L7.51 8.7ZM9.5 11.8L9.5 4.2L10.53 4.2L10.53 11.8L9.5 11.8Z'
  };
  var KINDS = {
    toolset: { label: 'Toolset', plural: 'Toolsets', g: 'T', kc: 'type', desc: 'A named set of tools the editor registers, such as the tools for one editor area.' },
    tool: { label: 'Tool', plural: 'Tools', g: 'f', kc: 'func', desc: 'One operation an MCP client can call, with a schema for its arguments and its result.' },
    meta: { label: 'Server Tool', plural: 'Server Tools', g: 'M', kc: 'method', desc: 'A tool of the MCP server itself, used to list, describe and call the toolset tools.' },
    skill: { label: 'Skill', plural: 'Skills', g: 'S', kc: 'attr', desc: 'Instructions the editor offers an AI assistant for one kind of task.' }
  };
  function kicon(k, size) {
    var info = KINDS[k], cls = 'kicon', inner;
    if (!info) { cls += ' mod kc-mod'; inner = ICON.group; info = { label: 'Group' }; }
    else { cls += ' kc-' + info.kc; inner = '<svg class="kg" viewBox="0 0 16 16" aria-hidden="true"><path d="' + KIND_PATHS[info.g] + '"/></svg>'; }
    return '<span class="' + cls + (size ? ' ' + size : '') + '" role="img" aria-label="' + esc(info.label) + '" title="' + esc(info.label) + '">' + inner + '</span>';
  }
  /* The navigator's top level. Toolsets are grouped by origin: Fortnite's own plugins, or Unreal Engine's. */
  var GROUPS = [
    ['server', 'MCP Server', 'The server\'s own tools: list the toolsets, describe their tools and call them.'],
    ['fortnite', 'Fortnite Toolsets', 'Toolsets from Fortnite\'s own editor plugins: islands, devices, Verse, Scene Graph and the UEFN project.'],
    ['engine', 'Unreal Engine Toolsets', 'Toolsets from Unreal Engine\'s editor plugins: assets, levels, materials, animation, effects and more.'],
    ['skills', 'Skills', 'Instructions the editor offers an AI assistant for one kind of task, often pointing at the tools to use.']
  ];
  var ACCESS = { read: ['Read', 'Reads editor state and changes nothing.'], write: ['Write', 'Changes the project, its assets or the editor.'], execute: ['Execute', 'Runs something: a command, a script, a build or a session.'] };

  /* ---------- state ---------- */
  var CH_SCOPES = { all: ['All', 'entries', 'entry'], toolsets: ['Toolsets', 'toolsets', 'toolset'], tools: ['Tools', 'tools', 'tool'], skills: ['Skills', 'skills', 'skill'] };
  var state = { cf: loadCf(), rel: LATEST, cmp: '', hidden: store('md.hidden') === '1', exact: store('md.exact') === '1', theme: store('md.theme') || 'auto',
    route: '/', filter: '', tags: {}, expanded: {}, fexp: {}, chFilter: '', chKinds: {}, chScope: CH_SCOPES[store('md.chscope')] ? store('md.chscope') : 'all' };
  function diffOn() { return !!state.cmp && RELEASES.indexOf(state.cmp) > RELEASES.indexOf(state.rel); }
  function query(o) {
    var s = Object.assign({ rel: state.rel, cmp: state.cmp, hidden: state.hidden }, o || {}), q = [];
    if (s.rel !== LATEST) q.push('rel=' + s.rel);
    if (s.cmp) q.push('changes=' + s.cmp);
    if (s.hidden) q.push('hidden=1');
    return q.length ? '?' + q.join('&') : '';
  }
  function href(route, o) { return '#' + route + query(o); }
  function docHref(key) { return href('/doc/' + encKey(key)); }
  /* A removed entry still has its page in the release it was removed from. */
  function goneHref(e) { return href('/doc/' + encKey(e.key), { rel: state.cmp, cmp: '' }); }

  /* ---------- data ---------- */
  var waiting = {};
  function partIds(rel) { var s = M.sets[rel]; return s ? s.ts.concat([s.sk, s.sv]) : null; }
  function loadParts(ids, done) {
    var left = ids.length, ok = true;
    if (!left) { done(true); return; }
    ids.forEach(function (id) {
      var first = !waiting[id];
      (waiting[id] = waiting[id] || []).push(function (good) { ok = ok && good; if (--left === 0) done(ok); });
      if (!first) return;
      var s = document.createElement('script');
      s.src = 'data/parts/' + id + '.js';
      s.onload = function () { var w = waiting[id]; delete waiting[id]; w.forEach(function (f) { f(!!DD.parts[id]); }); };
      s.onerror = function () { var w = waiting[id]; delete waiting[id]; w.forEach(function (f) { f(false); }); };
      document.head.appendChild(s);
    });
  }
  /* Native toolsets are named Plugin.Class and shown by their class; Python ones by their module path. */
  function toolsetLabel(name, py) { return py ? name : name.slice(name.lastIndexOf('.') + 1); }
  var WC = {};
  function world(rel) {
    var ck = rel + '|' + (state.hidden ? 1 : 0);
    if (WC[ck]) return WC[ck];
    var s = M.sets[rel], w = { rel: rel, list: [], byKey: {}, kids: {}, diffs: {} };
    function add(e) { w.list.push(e); w.byKey[e.key] = e; if (e.par) (w.kids[e.par] = w.kids[e.par] || []).push(e); }
    GROUPS.forEach(function (g) { add({ key: 'group/' + g[0], k: 'group', n: g[1], p: g[1], g: g[0], d: g[2], x: true }); });
    DD.parts[s.sv].meta.forEach(function (t) { add({ key: 'server/' + t.n, k: 'meta', n: t.n, p: 'server/' + t.n, par: 'group/server', r: t, x: true, sig: JSON.stringify(t) }); });
    var labels = {};
    s.ts.forEach(function (pid) { var ts = DD.parts[pid], l = toolsetLabel(ts.n, ts.py); labels[l] = (labels[l] || 0) + 1; });
    s.ts.forEach(function (pid) {
      var ts = DD.parts[pid];
      if (!ts.x && !state.hidden) return;
      var tools = ts.tools.filter(function (t) { return t.x || state.hidden; }), l = toolsetLabel(ts.n, ts.py);
      var te = { key: 'toolset/' + ts.n, k: 'toolset', n: labels[l] > 1 ? ts.n : l, full: ts.n, p: ts.n.replace(/\./g, '/'), par: 'group/' + ts.fam, r: ts, x: !!ts.x,
        sig: JSON.stringify([ts.d || '', ts.x || 0, tools.map(function (t) { return t.n; })]) };
      add(te);
      tools.forEach(function (t) { add({ key: 'tool/' + ts.n + '/' + t.n, k: 'tool', n: t.n, p: te.p + '/' + t.n, par: te.key, r: t, ts: ts, x: !!t.x, sig: JSON.stringify(t) }); });
    });
    DD.parts[s.sk].skills.forEach(function (sk) { add({ key: 'skill/' + sk.n, k: 'skill', n: sk.n, p: 'skills/' + sk.n, par: 'group/skills', r: sk, x: true, sig: JSON.stringify(sk) }); });
    WC[ck] = w;
    return w;
  }
  /* What changed between the release on screen and an older one. A toolset whose tools changed counts as modified. */
  function diffOf(w, cmp) {
    if (w.diffs[cmp]) return w.diffs[cmp];
    var o = world(cmp), d = { st: {}, old: {}, removed: [], removedBy: {} };
    w.list.forEach(function (e) {
      if (e.k === 'group') return;
      var b = o.byKey[e.key];
      if (!b) d.st[e.key] = 'added';
      else { d.old[e.key] = b; if (b.sig !== e.sig) d.st[e.key] = 'modified'; }
    });
    o.list.forEach(function (e) {
      if (e.k === 'group' || w.byKey[e.key]) return;
      d.removed.push(e);
      if (w.byKey[e.par]) (d.removedBy[e.par] = d.removedBy[e.par] || []).push(e);
    });
    w.list.forEach(function (e) { if (e.k === 'tool' && d.st[e.key] && !d.st[e.par]) d.st[e.par] = 'modified'; });
    Object.keys(d.removedBy).forEach(function (p) { if (w.byKey[p].k === 'toolset' && !d.st[p]) d.st[p] = 'modified'; });
    w.diffs[cmp] = d;
    return d;
  }
  var D = null;
  function W() { var w = world(state.rel); D = diffOn() ? diffOf(w, state.cmp) : null; return w; }
  function status(e) { return D ? D.st[e.key] || '' : ''; }
  function kidsOf(key) { return W().kids[key] || []; }
  function ancestorsOf(key) { var out = [], w = W(), e = w.byKey[key]; while (e && e.par) { out.unshift(e.par); e = w.byKey[e.par]; } return out; }
  function isPython(e) { return !!(e.k === 'toolset' ? e.r.py : e.k === 'tool' && e.ts.py); }
  /* Toolsets are C++ (native, Plugin.Class) or Python that ships with the editor (named by module path). */
  function langOf(e) { return e.k === 'toolset' || e.k === 'tool' ? (isPython(e) ? 'py' : 'cpp') : ''; }
  var LANG = { py: ['Python', 'Implemented in Python that ships with the editor'], cpp: ['C++', 'Implemented in C++ in an editor plugin'] };
  function langBadge(e) { var l = langOf(e); return l ? '<span class="badge lang lang-' + l + '" title="' + LANG[l][1] + '">' + LANG[l][0] + '</span>' : ''; }
  function kindLabel(e) { var l = langOf(e); return (l ? LANG[l][0] + ' ' : '') + KINDS[e.k].label; }

  /* ---------- history ---------- */
  /* Per entry, events over releases (oldest first): a added, c changed, r removed. Without hidden tools, an entry that was
     hidden first counts as added when the server began to offer it. */
  function histOf(key) {
    var h = (M.hist || {})[key];
    if (!h) return [];
    var s = !state.hidden && h.length > 1 ? h[1] : h[0], out = [], re = /([acr])(\d+)/g, m;
    while ((m = re.exec(s))) out.push({ t: m[1], rel: OLDEST[+m[2]], i: +m[2] });
    return out;
  }
  function histNotes(key) {
    var cur = OLDEST.indexOf(state.rel), ev = histOf(key), out = [], added = null, back = false, changed = [], removed = null;
    ev.forEach(function (x) {
      if (x.i <= cur) {
        if (x.t === 'a') { back = !!added; added = x; changed = []; }
        else if (x.t === 'c') changed.push(x.rel);
        else if (x.t === 'r') { added = null; changed = []; }
      } else if (x.t === 'r' && !removed) removed = x.rel;
    });
    if (added) out.push(added.i === 0 ? '<span class="it" title="' + relName(OLDEST[0]) + ' is the oldest release here">Since ' + relName(added.rel) + '</span>' : '<span class="it">' + (back ? 'Back in ' : 'Added in ') + relName(added.rel) + '</span>');
    if (changed.length) out.push('<span class="it">Changed in ' + changed.map(relName).join(', ') + '</span>');
    if (removed) out.push('<span class="it">Removed in ' + relName(removed) + '</span>');
    return out.join('');
  }

  /* ---------- filters ---------- */
  var CF = [['read', 'Hide read tools'], ['write', 'Hide write tools'], ['execute', 'Hide execute tools']];
  function cfOn(k) { return !!state.cf[k]; }
  function cfAny() { return CF.some(function (c) { return cfOn(c[0]); }); }
  function cfPass(e) { return e.k !== 'tool' || !e.r.am || !cfOn(e.r.am); }
  function contentKids(key) { return kidsOf(key).filter(cfPass); }

  /* ---------- text ---------- */
  /* A name in backticks links to the entry it names: a tool of the same toolset, a toolset, Toolset.Tool, a skill or a server tool. */
  function resolveName(name, ctx) {
    var w = W(), n = name.replace(/\(\)$/, '');
    if (!/^[A-Za-z_][\w.]*$/.test(n)) return null;
    var ts = ctx && (ctx.k === 'toolset' ? ctx : ctx.k === 'tool' ? w.byKey[ctx.par] : null);
    var tries = [];
    if (ts) tries.push('tool/' + ts.full + '/' + n);
    tries.push('toolset/' + n, 'server/' + n, 'skill/' + n);
    var dot = n.lastIndexOf('.');
    if (dot > 0) tries.push('tool/' + n.slice(0, dot) + '/' + n.slice(dot + 1));
    for (var i = 0; i < tries.length; i++) if (w.byKey[tries[i]] && w.byKey[tries[i]] !== ctx) return w.byKey[tries[i]];
    if (dot < 0) {
      var hit = null, count = 0;
      w.list.forEach(function (e) { if ((e.k === 'toolset' && e.n === n)) { hit = e; count++; } });
      if (count === 1) return hit;
    }
    return null;
  }
  function inline(text, ctx) {
    var out = esc(text);
    out = out.replace(/`([^`]+)`/g, function (_, code) {
      var raw = code.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
      var t = resolveName(raw, ctx);
      return t ? '<a href="' + docHref(t.key) + '"><code>' + code + '</code></a>' : '<code>' + code + '</code>';
    });
    out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/(^|[\s(])\*([^*\s][^*]*?)\*(?=[\s).,;:]|$)/g, '$1<em>$2</em>');
    return out;
  }
  /* Markdown as Epic's texts use it: headings, all-caps or "Args:"-style label lines, bold, inline code, fenced code,
     lists, pipe tables, rules, and paragraphs whose hard line breaks are joined back into flowing text. */
  function isLabelLine(line) {
    var t = line.trim();
    return (/^[A-Z][A-Z0-9 &\/,'()-]{3,}:?$/.test(t) && /[A-Z]{2}/.test(t) && t.length <= 60) || /^(Args|Arguments|Parameters|Returns|Return|Raises|Example|Examples|Note|Notes|Usage|Yields):$/.test(t);
  }
  function isTableRow(line) { return /^\s*\|.*\|\s*$/.test(line); }
  function isSeparatorRow(line) { return /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line) && line.indexOf('-') >= 0; }
  function bulletMatch(line) { return line.match(/^(\s*)[-*+\u2022]\s+(.*)$/); }
  function numberMatch(line) { return line.match(/^(\s*)(\d+)[.)]\s+(.*)$/); }
  function argMatch(line) { return line.match(/^(\s+)([A-Za-z_]\w*)(\s*\([^)]*\))?:\s+(.*)$/); }
  function splitRow(line) { return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(function (c) { return c.trim(); }); }
  function markdown(text, ctx) {
    var lines = String(text || '').replace(/\r\n?/g, '\n').split('\n'), html = [], para = [], i = 0;
    function flush() { if (para.length) html.push('<p>' + inline(para.join(' ').replace(/\s+/g, ' ').trim(), ctx) + '</p>'); para = []; }
    while (i < lines.length) {
      var line = lines[i], t = line.trim();
      if (!t) { flush(); i++; continue; }
      if (t.indexOf('```') === 0) {
        flush();
        var rest = t.slice(3).trim(), buf = [];
        i++;
        if (rest.length > 3 && rest.slice(-3) === '```') buf.push(rest.slice(0, -3).trim());
        else {
          if (rest && !/^[A-Za-z0-9_+.#-]+$/.test(rest)) buf.push(rest);
          while (i < lines.length) {
            var ct = lines[i].trim();
            if (ct === '```') { i++; break; }
            if (ct.slice(-3) === '```') { buf.push(lines[i].replace(/```\s*$/, '').replace(/\s+$/, '')); i++; break; }
            buf.push(lines[i]); i++;
          }
        }
        var min = Math.min.apply(null, buf.filter(function (l) { return l.trim(); }).map(function (l) { return l.match(/^\s*/)[0].length; }).concat([99]));
        html.push('<pre class="listing"><code>' + esc(buf.map(function (l) { return l.slice(Math.min(min, 99)); }).join('\n')) + '</code></pre>');
        continue;
      }
      if (/^(-{3,}|\*{3,}|_{3,})$/.test(t)) { flush(); html.push('<hr>'); i++; continue; }
      var h = t.match(/^(#{1,6})\s+(.*)$/);
      if (h) { flush(); html.push('<h' + Math.min(h[1].length + 2, 6) + ' class="doc-h">' + inline(h[2], ctx) + '</h' + Math.min(h[1].length + 2, 6) + '>'); i++; continue; }
      if (isLabelLine(t) && !para.length) { html.push('<p class="doc-label">' + inline(t.replace(/:$/, ''), ctx) + '</p>'); i++; continue; }
      if (isTableRow(line) && i + 1 < lines.length && isSeparatorRow(lines[i + 1])) {
        flush();
        var head = splitRow(line), rows = [];
        i += 2;
        while (i < lines.length && isTableRow(lines[i])) { rows.push(splitRow(lines[i])); i++; }
        html.push('<div class="tscroll"><table><thead><tr>' + head.map(function (c) { return '<th>' + inline(c, ctx) + '</th>'; }).join('') + '</tr></thead><tbody>' +
          rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + inline(c, ctx) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>');
        continue;
      }
      var b = bulletMatch(line), n = numberMatch(line), a = !para.length && argMatch(line);
      if (b || n || a) {
        flush();
        var ordered = !!n && !b, args = !!a && !b && !n, items = [];
        while (i < lines.length) {
          var m = args ? argMatch(lines[i]) : ordered ? numberMatch(lines[i]) : bulletMatch(lines[i]);
          if (!m) break;
          var indent = m[1].length, item = args ? m[4] : ordered ? m[3] : m[2], name = args ? m[2] : '';
          i++;
          while (i < lines.length && lines[i].trim() && !bulletMatch(lines[i]) && !numberMatch(lines[i]) && !(args && argMatch(lines[i]) && argMatch(lines[i])[1].length <= indent) && lines[i].match(/^\s*/)[0].length > indent) { item += ' ' + lines[i].trim(); i++; }
          items.push('<li>' + (name ? '<code>' + esc(name) + '</code>: ' : '') + inline(item, ctx) + '</li>');
        }
        html.push(ordered ? '<ol>' + items.join('') + '</ol>' : '<ul>' + items.join('') + '</ul>');
        continue;
      }
      para.push(t); i++;
    }
    flush();
    return html.join('');
  }
  /* The first paragraph of a description, as one line; the rest is the discussion. */
  function paragraphs(text) { return String(text || '').replace(/\r\n?/g, '\n').split(/\n\s*\n/).filter(function (p) { return p.trim(); }); }
  /* The abstract is the description's first paragraph. A long one (many descriptions are a single paragraph) keeps only
     its leading sentences, up to about 240 characters, and the rest opens the Overview. */
  function splitLead(p) {
    p = p.replace(/\s+/g, ' ').trim();
    if (p.length <= 280) return [p, ''];
    var re = /[.!?](?=\s+[A-Z`"(])/g, m, cut = -1;
    while ((m = re.exec(p))) {
      if (/\b(e\.g|i\.e|etc|vs)\.$/i.test(p.slice(Math.max(0, m.index - 4), m.index + 1))) continue;
      if (cut > 0 && m.index > 240) break;
      cut = m.index + 1;
      if (m.index > 240) break;
    }
    return cut > 0 && cut < p.length - 20 ? [p.slice(0, cut), p.slice(cut).trim()] : [p, ''];
  }
  function leadOf(e) {
    var d = e.r ? e.r.d : e.d, ps = paragraphs(d), p = ps[0] || '';
    if (/^\s*([-*+]|\d+[.)]|```|#|\|)/.test(p) || isLabelLine(p.split('\n')[0])) return { abs: '', rest: ps };
    var sp = splitLead(p);
    return { abs: sp[0], rest: (sp[1] ? [sp[1]] : []).concat(ps.slice(1)) };
  }
  function abstractOf(e) { return leadOf(e).abs; }
  function discussionOf(e) { return leadOf(e).rest.join('\n\n'); }
  function shortAbstract(e) {
    var a = abstractOf(e);
    if (a.length <= 240) return a;
    var cut = a.slice(0, 240), dot = cut.search(/[.!?]\s[^.!?]*$/);
    return (dot > 80 ? cut.slice(0, dot + 1) : cut.replace(/\s+\S*$/, '') + '\u2026');
  }

  /* ---------- schemas ---------- */
  function isRef(s) { return s && s.type === 'object' && s.properties && Object.keys(s.properties).length === 1 && s.properties.refPath; }
  function lastSeg(t) { return String(t).replace(/^.*[\/.]/, ''); }
  function typeText(s) {
    if (!s || typeof s !== 'object') return 'any';
    if (isRef(s)) return lastSeg(s.title || 'Object') + ' reference';
    var t = s.type;
    if (Array.isArray(t)) return t.map(function (x) { return x === 'array' ? 'array of ' + typeText(s.items) : x === 'object' && s.title ? lastSeg(s.title) : x; }).join(' or ');
    if (t === 'array') return 'array of ' + typeText(s.items);
    if (t === 'object') return s.title ? lastSeg(s.title) : 'object';
    if (s.enum && s.title) return lastSeg(s.title);
    if (t) return t;
    var alt = s.anyOf || s.oneOf;
    return alt ? alt.map(typeText).join(' or ') : 'any';
  }
  function jsonText(v) { return JSON.stringify(v); }
  /* The fields a schema object describes: its own properties, or those of the objects an array holds. */
  function fieldsOf(s) {
    if (!s || typeof s !== 'object' || isRef(s)) return null;
    if (s.properties && Object.keys(s.properties).length) return s;
    if (s.items && s.items.properties && !isRef(s.items) && Object.keys(s.items.properties).length) return s.items;
    return null;
  }
  function orderedProps(s) {
    var req = s.required || [], names = Object.keys(s.properties || {});
    return names.filter(function (n) { return req.indexOf(n) >= 0; }).concat(names.filter(function (n) { return req.indexOf(n) < 0; }));
  }
  /* Notes under a field: its default (parameters only; a result field's default says nothing to a reader), limits,
     a pattern and the allowed values. */
  function fieldNotes(p, isParam) {
    var bits = [], note = function (k, v) { bits.push('<span class="pnote"><span class="k">' + k + '</span> ' + v + '</span>'); };
    if (isParam && p.default !== undefined && p.default !== null) note('Default', '<code>' + esc(jsonText(p.default)) + '</code>');
    if (p.minimum !== undefined) note('Minimum', '<code>' + esc(p.minimum) + '</code>');
    if (p.maximum !== undefined) note('Maximum', '<code>' + esc(p.maximum) + '</code>');
    if (p.minLength !== undefined) note('At least', plural(p.minLength, 'character', 'characters'));
    if (p.minItems !== undefined) note('At least', plural(p.minItems, 'item', 'items'));
    if (p.pattern) note('Matches', '<code>' + esc(p.pattern) + '</code>');
    var en = p.enum || (p.items && p.items.enum);
    if (en) note(p.enum ? 'One of' : 'Each one of', en.map(function (v) { return '<code>' + esc(typeof v === 'string' ? v : jsonText(v)) + '</code>'; }).join(' '));
    return bits.join('');
  }
  /* Fields as a two-column table: name, Required and type on the left; description and notes on the right. Objects nest
     their own fields under the description, folded when there are many. */
  function schemaList(s, ctx, isParam, depth) {
    depth = depth || 0;
    var req = s.required || [];
    return '<div class="ptable' + (depth ? ' nested' : '') + '">' + orderedProps(s).map(function (name) {
      var p = s.properties[name] || {}, r = isParam && !depth && req.indexOf(name) >= 0, notes = fieldNotes(p, isParam), inner = fieldsOf(p), nested = '';
      if (inner && depth < 5) {
        var count = Object.keys(inner.properties).length, list = schemaList(inner, ctx, isParam, depth + 1);
        nested = count > 6 ? '<details class="sub-fields"><summary>' + plural(count, 'field', 'fields') + '</summary>' + list + '</details>' : list;
      }
      return '<div class="prow"><div class="pname"><code class="pn">' + esc(name) + '</code><span class="ptype">' + esc(typeText(p)) + '</span>' + (r ? '<span class="preq">Required</span>' : '') + '</div>' +
        '<div class="pdesc">' + (p.description ? markdown(p.description, ctx) : (notes || nested ? '' : '<p class="muted">No description.</p>')) + (notes ? '<div class="pnotes">' + notes + '</div>' : '') + nested + '</div></div>';
    }).join('') + '</div>';
  }
  /* A tool's result: most output schemas wrap it in a single returnValue field. */
  function resultSchema(out) {
    if (!out || !out.properties) return null;
    var keys = Object.keys(out.properties);
    return keys.length === 1 && keys[0] === 'returnValue' ? out.properties.returnValue : out;
  }
  function placeholder(p) {
    if (!p) return null;
    if (p.default !== undefined && p.default !== null) return p.default;
    if (p.enum && p.enum.length) return p.enum[0];
    var t = Array.isArray(p.type) ? p.type[0] : p.type;
    if (isRef(p)) return { refPath: '' };
    return { string: '', integer: 0, number: 0, boolean: false, array: [], object: {} }[t] !== undefined ? { string: '', integer: 0, number: 0, boolean: false, array: [], object: {} }[t] : null;
  }
  function requiredArgs(schema) {
    var args = {};
    ((schema && schema.required) || []).forEach(function (n) { args[n] = placeholder((schema.properties || {})[n]); });
    return args;
  }
  function jsonHtml(v) {
    return esc(JSON.stringify(v, null, 2)).replace(/(&quot;(?:[^&]|&(?!quot;))*?&quot;)(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g, function (m, str, colon, kw, num) {
      if (str) return colon ? '<span class="s-id">' + str + '</span>' + colon : '<span class="s-str">' + str + '</span>';
      if (kw) return '<span class="s-kw">' + kw + '</span>';
      return '<span class="s-num">' + num + '</span>';
    });
  }
  function codeBlock(html, label, cls) { return '<div class="decl' + (cls ? ' ' + cls : '') + '">' + (label ? '<span class="lbl">' + label + '</span>' : '') + '<pre>' + html + '</pre></div>'; }

  /* ---------- diffs ---------- */
  /* Text diffs. Descriptions are hard-wrapped, so wrapped lines are joined into paragraphs before comparing; a reworded
     sentence then counts as a change of words, not of every line break after it. */
  function reflow(text) {
    var out = [], code = false;
    String(text || '').replace(/\r\n?/g, '\n').split('\n').forEach(function (line) {
      var t = line.trim();
      if (t.indexOf('```') === 0) { code = !code; out.push(line); return; }
      var prev = out.length ? out[out.length - 1] : null;
      var joins = !code && t && prev !== null && prev.trim() && prev.trim().indexOf('```') !== 0 && !/^([-*+\u2022]|\d+[.)]|#|\|)/.test(t) && !/^\s*\|/.test(prev) && !isLabelLine(prev);
      if (joins) out[out.length - 1] = prev.replace(/\s+$/, '') + ' ' + t;
      else out.push(code ? line : t);
    });
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  function words(s) { return String(s || '').match(/\n+|[^\S\n]+|[A-Za-z0-9_]+|[^\sA-Za-z0-9_]/g) || []; }
  function lcs(a, b) {
    var n = a.length, m = b.length;
    if (n * m > 4000000) return null;
    var dp = [], i, j;
    for (i = 0; i <= n; i++) { dp.push(new Uint32Array(m + 1)); }
    for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    var out = []; i = 0; j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) { out.push(['=', a[i]]); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push(['-', a[i]]); i++; }
      else { out.push(['+', b[j]]); j++; }
    }
    while (i < n) out.push(['-', a[i++]]);
    while (j < m) out.push(['+', b[j++]]);
    return out;
  }
  /* Runs of [same, removed, added] text. An unchanged stretch caught between two changes and no longer than the smaller of
     them (a "the", a "to", a space) is folded into the change, so a rewrite reads as one old phrase and one new phrase
     instead of alternating word by word. Paragraph breaks are never folded. */
  function diffRuns(was, now) {
    var ops = lcs(words(was), words(now));
    if (!ops) return null;
    var runs = [];
    ops.forEach(function (o) {
      var last = runs[runs.length - 1];
      if (o[0] === '=') { if (last && last.eq) last.eq += o[1]; else runs.push({ eq: o[1] }); }
      else { if (!last || last.eq !== undefined) { last = { del: '', ins: '' }; runs.push(last); } if (o[0] === '-') last.del += o[1]; else last.ins += o[1]; }
    });
    var size = function (r) { return Math.max(r.del.replace(/\s/g, '').length, r.ins.replace(/\s/g, '').length); };
    var changed = true;
    while (changed) {
      changed = false;
      for (var k = 1; k + 1 < runs.length; k++) {
        var r = runs[k];
        if (r.eq === undefined || runs[k - 1].eq !== undefined || runs[k + 1].eq !== undefined || /\n/.test(r.eq)) continue;
        var len = r.eq.replace(/\s/g, '').length;
        if (len <= Math.min(size(runs[k - 1]), size(runs[k + 1])) || len <= 3) {
          var a = runs[k - 1], b = runs[k + 1];
          runs.splice(k - 1, 3, { del: a.del + r.eq + b.del, ins: a.ins + r.eq + b.ins });
          changed = true;
        }
      }
    }
    return runs;
  }
  function changedShare(runs) {
    var same = 0, diff = 0;
    /* Only replaced wording counts: a pure addition or removal reads fine inline, however long. */
    runs.forEach(function (r) {
      var d = r.del ? r.del.replace(/\s/g, '').length : 0, n = r.ins ? r.ins.replace(/\s/g, '').length : 0;
      if (r.eq !== undefined) same += r.eq.replace(/\s/g, '').length;
      else if (d && n) diff += Math.max(d, n);
      else same += d + n;
    });
    return same + diff ? diff / (same + diff) : 0;
  }
  function trimRun(s, cls) {
    var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
    return m[2] ? esc(m[1]) + '<span class="' + cls + '">' + esc(m[2]) + '</span>' + esc(m[3]) : esc(s);
  }
  /* Small edits show inline: the old phrase struck through, then the new one. A rewrite of most of the text shows the new
     and the old text as separate blocks, each with its changed phrases marked. */
  function textDiff(was, now) {
    was = reflow(was); now = reflow(now);
    var runs = diffRuns(was, now);
    if (!runs) return '<div class="tdiff"><div class="tside"><span class="lbl">Now</span>' + esc(now) + '</div><div class="tside was"><span class="lbl">Before</span>' + esc(was) + '</div></div>';
    if (changedShare(runs) > 0.45) {
      var side = function (field, cls) { return runs.map(function (r) { return r.eq !== undefined ? esc(r.eq) : trimRun(r[field], cls); }).join(''); };
      return '<div class="tdiff"><div class="tside add"><span class="lbl">Now</span>' + side('ins', 't-add') + '</div><div class="tside was del"><span class="lbl">Before</span>' + side('del', 't-del') + '</div></div>';
    }
    return '<div class="tdiff"><div class="tside">' + runs.map(function (r) {
      if (r.eq !== undefined) return esc(r.eq);
      var lead = /^\s*/.exec(r.del || r.ins)[0];
      return esc(lead) + (r.del.trim() ? '<span class="t-del">' + esc(r.del.trim()) + '</span>' : '') + (r.del.trim() && r.ins.trim() ? ' ' : '') + (r.ins.trim() ? '<span class="t-add">' + esc(r.ins.trim()) + '</span>' : '') + (/\s$/.test(r.del || r.ins) ? ' ' : '');
    }).join('') + '</div></div>';
  }
  /* Long texts (skill instructions) compare paragraph by paragraph; only the paragraphs that changed are shown, each with
     its word changes, plus one unchanged paragraph of context on either side. */
  function blockDiff(was, now) {
    var a = reflow(was).split(/\n\s*\n/), b = reflow(now).split(/\n\s*\n/), ops = lcs(a, b);
    if (!ops) return textDiff(was, now);
    var groups = [], cur = null;
    ops.forEach(function (o) {
      if (o[0] === '=') { cur = null; groups.push({ eq: o[1] }); return; }
      if (!cur) { cur = { del: [], ins: [] }; groups.push(cur); }
      (o[0] === '-' ? cur.del : cur.ins).push(o[1]);
    });
    /* Within a changed stretch, an old and a new paragraph pair up only when most of their wording is shared; the rest
       show as whole paragraphs removed or added. */
    var similar = function (d, s) { var r = diffRuns(d, s); return r && changedShare(r) <= 0.5 && r.some(function (x) { return x.eq !== undefined && x.eq.trim(); }); };
    var near = function (i) { return (groups[i - 1] && groups[i - 1].eq === undefined) || (groups[i + 1] && groups[i + 1].eq === undefined); };
    var html = '', gap = false, shown = 0, nAdd = 0, nDel = 0, nMod = 0;
    var whole = function (text, add) { return '<div class="tdiff"><div class="tside ' + (add ? 'add' : 'was del') + '"><span class="lbl">' + (add ? 'Added' : 'Removed') + '</span>' + esc(text) + '</div></div>'; };
    groups.forEach(function (g, i) {
      if (g.eq !== undefined) {
        if (!near(i)) { if (!gap && shown) html += '<div class="bgap">\u22ef</div>'; gap = true; return; }
        html += '<div class="bctx">' + esc(g.eq) + '</div>'; gap = false; shown++; return;
      }
      gap = false; shown++;
      var ins = g.ins.slice(), used = {};
      g.del.forEach(function (d) {
        var k = -1;
        for (var j = 0; j < ins.length; j++) if (!used[j] && similar(d, ins[j])) { k = j; break; }
        if (k < 0) { html += whole(d, false); nDel++; return; }
        for (var j2 = 0; j2 < k; j2++) if (!used[j2]) { html += whole(ins[j2], true); used[j2] = 1; nAdd++; }
        used[k] = 1; html += textDiff(d, ins[k]); nMod++;
      });
      ins.forEach(function (s, j) { if (!used[j]) { html += whole(s, true); nAdd++; } });
    });
    var bits = [];
    if (nMod) bits.push(plural(nMod, 'paragraph', 'paragraphs') + ' reworded'); if (nAdd) bits.push(nAdd + ' added'); if (nDel) bits.push(nDel + ' removed');
    var box = '<div class="bdiff">' + html + '</div>';
    return nMod + nAdd + nDel > 6 ? '<details class="bfold"><summary>' + bits.join(', ') + '. Show the comparison</summary>' + box + '</details>' : box;
  }
  /* Every field of a schema by its dotted path, with what a reader would notice changing. */
  function flatFields(s, prefix, out, isParam) {
    out = out || {};
    var f = fieldsOf(s);
    if (!f) return out;
    var req = f.required || [];
    Object.keys(f.properties).forEach(function (name) {
      var p = f.properties[name] || {}, path = prefix + name;
      out[path] = { type: typeText(p), req: isParam && !prefix ? req.indexOf(name) >= 0 : null, def: p.default === undefined ? undefined : jsonText(p.default), en: jsonText(p.enum || (p.items && p.items.enum) || null), d: p.description || '' };
      flatFields(p, path + '.', out, isParam);
    });
    return out;
  }
  function fieldChanges(was, now, noun, isParam) {
    var a = flatFields(was, '', {}, isParam), b = flatFields(now, '', {}, isParam), out = [];
    var top = function (p) { return p.indexOf('.') < 0; };
    Object.keys(b).forEach(function (p) {
      if (!a[p]) { if (top(p) || a[p.slice(0, p.lastIndexOf('.'))]) out.push(['added', 'Added ' + noun + ' <code>' + esc(p) + '</code> (' + esc(b[p].type) + (b[p].req ? ', required' : '') + ').']); return; }
      var x = a[p], y = b[p], bits = [];
      if (x.type !== y.type) bits.push('type is now <code>' + esc(y.type) + '</code><span class="was">Was <code>' + esc(x.type) + '</code>.</span>');
      if (x.req !== y.req && y.req !== null) bits.push(y.req ? 'now required' : 'now optional');
      if (x.def !== y.def) bits.push(y.def === undefined ? 'no longer has a default' : 'default is now <code>' + esc(y.def) + '</code>' + (x.def === undefined ? '' : '<span class="was">Was <code>' + esc(x.def) + '</code>.</span>'));
      if (x.en !== y.en) bits.push('allowed values changed');
      if (x.d !== y.d) bits.push('description changed');
      if (bits.length) out.push(['modified', cap(noun) + ' <code>' + esc(p) + '</code>: ' + bits.join('; ') + '.']);
    });
    Object.keys(a).forEach(function (p) { if (!b[p] && (top(p) || b[p.slice(0, p.lastIndexOf('.'))])) out.push(['removed', 'Removed ' + noun + ' <code>' + esc(p) + '</code>.']); });
    return out;
  }
  function changesFor(e) {
    if (!D) return [];
    var st = status(e);
    if (st === 'added') return [['added', 'Added in ' + relName(state.rel) + '.']];
    var old = D.old[e.key], out = [];
    if (!old) return out;
    var a = old.r || {}, b = e.r || {};
    if (e.k === 'toolset' || e.k === 'tool') {
      if (old.x !== e.x) out.push(['modified', e.x ? 'Now offered by the MCP server.' : 'No longer offered by the MCP server: hidden.']);
    }
    if ((a.d || '') !== (b.d || '')) out.push(['modified', 'Description changed.' + textDiff(a.d || '', b.d || '')]);
    if (e.k === 'tool' || e.k === 'meta') {
      if ((a.am || '') !== (b.am || '')) out.push(['modified', 'Access is now ' + esc(b.am || 'unstated') + '.<span class="was">Was ' + esc(a.am || 'unstated') + '.</span>']);
      if (jsonText(a.an || null) !== jsonText(b.an || null)) out.push(['modified', 'Annotations changed.<span class="was">Now <code>' + esc(jsonText(b.an || {})) + '</code>, was <code>' + esc(jsonText(a.an || {})) + '</code>.</span>']);
      out = out.concat(fieldChanges(a['in'], b['in'], 'parameter', true));
      var ra = resultSchema(a.out), rb = resultSchema(b.out);
      if (!ra && rb) out.push(['added', 'Now describes its result.']);
      else if (ra && !rb) out.push(['removed', 'No longer describes its result.']);
      else if (ra && rb) {
        if (typeText(ra) !== typeText(rb)) out.push(['modified', 'Result type is now <code>' + esc(typeText(rb)) + '</code>.<span class="was">Was <code>' + esc(typeText(ra)) + '</code>.</span>']);
        if ((ra.description || '') !== (rb.description || '')) out.push(['modified', 'Result description changed.']);
        out = out.concat(fieldChanges(ra, rb, 'result field', false));
      }
    }
    if (e.k === 'skill' && (a.i || '') !== (b.i || '')) out.push(['modified', 'Instructions changed.' + blockDiff(a.i, b.i)]);
    if (e.k === 'skill' && a.cp !== b.cp) out.push(['modified', 'Class path is now <code>' + esc(b.cp) + '</code>.']);
    if (e.k === 'toolset' || e.k === 'group') {
      var kids = kidsOf(e.key), add = 0, mod = 0, rem = (D.removedBy[e.key] || []).length;
      kids.forEach(function (k) { if (status(k) === 'added') add++; else if (status(k) === 'modified') mod++; });
      var bits = [];
      if (add) bits.push(add + ' added'); if (mod) bits.push(mod + ' modified'); if (rem) bits.push(rem + ' removed');
      if (bits.length) out.push(['modified', (e.k === 'toolset' ? 'Tools: ' : 'Contents: ') + bits.join(', ') + '. <a href="javascript:void(0)" data-jump="' + (e.k === 'toolset' ? 'tools' : 'topics') + '">See the list</a>']);
    }
    return out;
  }
  function changesBlock(e) {
    if (!D || !status(e)) return '';
    var list = changesFor(e), more = list.length > 40 ? list.length - 40 : 0;
    if (!list.length) return '';
    return '<div class="changes-list" aria-label="Changes since ' + relName(state.cmp) + '">' + list.slice(0, 40).map(function (c) { return '<div class="chg">' + coin(c[0]) + '<div>' + c[1] + '</div></div>'; }).join('') +
      (more ? '<div class="chg"><span class="coin"></span><div>And ' + plural(more, 'more change', 'more changes') + '.</div></div>' : '') + '</div>';
  }

  /* ---------- top bar and menus ---------- */
  function renderNav() {
    var rel = state.rel.slice(1);
    $('ctxBtn').innerHTML = '<span class="lbl">Release&nbsp;</span><b>' + rel + '</b>' + (state.hidden ? '<span class="ichip" role="img" title="Including hidden tools" aria-label="Including hidden tools">' + ICON.eye + '</span>' : '') + ICON.down;
    $('ctxBtn').setAttribute('aria-label', 'Release ' + rel + (state.hidden ? ', hidden tools included' : ''));
    $('chgBtn').innerHTML = '<span class="lbl">Changes:&nbsp;</span><b>' + (diffOn() ? state.cmp.slice(1) : 'None') + '</b>' + ICON.down;
    $('chgBtn').setAttribute('aria-label', 'Changes: ' + (diffOn() ? 'compared with ' + state.cmp.slice(1) : 'none'));
    var cfN = CF.filter(function (c) { return cfOn(c[0]); }).length, cfTip = 'Filter page content' + (cfN ? ' (' + cfN + ' on)' : '');
    $('cfBtn').classList.toggle('cf-on', cfN > 0);
    $('cfBtn').setAttribute('aria-label', cfTip); $('cfBtn').title = cfTip;
  }
  function relGrid(list, what, cur) {
    var rows = [], byMaj = {}, dim = false;
    list.forEach(function (r) { var maj = r.slice(1).split('.')[0]; if (!byMaj[maj]) { byMaj[maj] = []; rows.push(maj); } byMaj[maj].push(r); });
    var html = rows.map(function (maj) {
      return '<div class="relrow" data-maj="' + maj + '"><span class="maj">' + maj + '</span><span class="vs">' + byMaj[maj].map(function (r) {
        var none = state.hidden && !hasHidden(r), info = REL[r] || {};
        dim = dim || none;
        var tip = 'Fortnite ' + r.slice(1) + (info.version ? ', MCP server ' + info.version : '') + (none ? ', no hidden tools' : '');
        return '<button type="button" class="rchip' + (none ? ' pubonly' : '') + '" data-set="' + what + ':' + r + '" data-r="' + r.slice(1) + '" aria-pressed="' + (r === cur) + '" title="' + esc(tip) + '">' + r.slice(1) + '</button>';
      }).join('') + '</span></div>';
    }).join('');
    return '<div class="relfind"><input type="search" placeholder="Filter releases" data-relfind autocomplete="off" spellcheck="false" aria-label="Filter releases"></div><div class="relgrid">' + html + '</div>' +
      (dim ? '<div class="note">Dimmed releases have no hidden tools: the server offers every tool the editor registers.</div>' : '');
  }
  function renderPops() {
    $('ctxPop').innerHTML = '<h4>Release</h4>' + relGrid(RELEASES, 'rel', state.rel) +
      '<hr><label class="opt" style="cursor:pointer"><span class="chk mcb"><input type="checkbox" id="hiddenSw"' + (state.hidden ? ' checked' : '') + '><span class="box">' + ICON.check + '</span></span>Include hidden tools<span class="ichip sub">' + ICON.eye + '</span></label>' +
      '<div class="note">Adds the toolsets and tools the editor registers but the MCP server does not offer. Clients cannot call them through the server; they are listed for reference.' + (state.hidden && !hasHidden(state.rel) ? ' <b>' + relName(state.rel) + ' has no hidden tools.</b>' : '') + '</div>';
    var older = RELEASES.slice(RELEASES.indexOf(state.rel) + 1), all = diffOn() ? state.cmp : prevRelease(state.rel);
    $('chgPop').innerHTML = '<h4>Compare with</h4><button class="opt" data-set="cmp:"><span class="chk">' + (!diffOn() ? ICON.check : '') + '</span>None</button>' +
      (older.length ? relGrid(older, 'cmp', diffOn() ? state.cmp : '') : '<div class="note">' + relName(state.rel) + ' is the oldest release here.</div>') +
      '<hr><div class="legend">' + CH_ORDER.map(function (s) { return '<span>' + coin(s) + CHANGE[s][0] + '</span>'; }).join('') + '</div>' +
      (all ? '<a class="opt" href="' + href('/changes', { cmp: all }) + '"><span class="chk"></span>All changes in ' + relName(state.rel) + ' since ' + relName(all) + '</a>' : '');
  }
  function renderCfPop() {
    $('cfPop').innerHTML = '<h4>Filter page content</h4>' + CF.map(function (c) {
      return '<label class="opt" style="cursor:pointer"><span class="chk mcb"><input type="checkbox" data-cf="' + c[0] + '"' + (state.cf[c[0]] ? ' checked' : '') + '><span class="box">' + ICON.check + '</span></span>' + c[1] + '</label>';
    }).join('') +
      '<div class="note">Thins the tool lists and What\'s New by what a tool does: read, write or execute. The navigator has its own filter at its bottom.</div>' +
      (cfAny() ? '<hr><button class="opt" data-cf-clear><span class="chk"></span>Clear filters</button>' : '');
  }
  function openPop(id, btn) {
    closePops();
    var pop = $(id), r = btn.getBoundingClientRect();
    renderPops(); renderCfPop();
    pop.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); document.body.classList.add('pop-open');
    var w = pop.offsetWidth;
    pop.style.top = (r.bottom + 6) + 'px';
    pop.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.right - w)) + 'px';
  }
  function closePops() {
    ['ctxPop', 'chgPop', 'cfPop', 'treeMenu'].forEach(function (id) { $(id).classList.remove('open'); });
    $('treeMenuBtn').setAttribute('aria-expanded', 'false');
    ['ctxBtn', 'chgBtn', 'cfBtn'].forEach(function (id) { $(id).setAttribute('aria-expanded', 'false'); });
    document.body.classList.remove('pop-open');
  }
  /* Center capital letters in chips and the appearance control on whole device pixels. */
  function centerCaps() {
    try {
      var ctx = document.createElement('canvas').getContext('2d'), dpr = window.devicePixelRatio || 1, root = document.documentElement.style;
      var px = function (v) { return Math.round(v * dpr) / dpr + 'px'; };
      [['chip', '600 12px', 16, 18], ['seg', '400 12px', 16, 24]].forEach(function (s) {
        ctx.font = s[1] + ' ' + getComputedStyle(document.body).fontFamily;
        var m = ctx.measureText('H'), A = m.fontBoundingBoxAscent, Dd = m.fontBoundingBoxDescent, C = m.actualBoundingBoxAscent;
        if (!A || !C) return;
        var lh = s[2], baseline = (lh - A - Dd) / 2 + A, capTop = baseline - C, below = lh - baseline;
        var gap = Math.round((s[3] - C) / 2), top = gap - capTop, bottom = gap - below;
        if (top < 0 || bottom < 0) return;
        root.setProperty('--' + s[0] + '-pt', px(top));
        root.setProperty('--' + s[0] + '-pb', px(bottom));
      });
    } catch (err) { /* keep the stylesheet defaults */ }
  }
  function applyTheme() {
    var dark = state.theme === 'dark' || (state.theme === 'auto' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  }

  /* ---------- navigator ---------- */
  var TAGS = [['changed', 'Changed'], ['toolset', 'Toolsets'], ['tool', 'Tools'], ['skill', 'Skills'], ['read', 'Read'], ['write', 'Write'], ['execute', 'Execute'], ['cpp', 'C++'], ['python', 'Python'], ['hiddenonly', 'Hidden Only']];
  /* Hidden Only is always offered; turning it on also includes hidden tools (see the tag click handler). */
  function tagAvailable(t) { return !(t === 'changed' && !diffOn()); }
  function hiddenReleases() { return M.releases.filter(function (r) { return hasHidden(r.id); }).map(function (r) { return relName(r.id); }); }
  function tagMatch(e) {
    if (e.k === 'group') return false;
    if (state.tags.changed && tagAvailable('changed') && !status(e)) return false;
    if (state.tags.hiddenonly && (e.x || !state.hidden)) return false;
    if ((state.tags.python || state.tags.cpp) && !(state.tags.python && langOf(e) === 'py') && !(state.tags.cpp && langOf(e) === 'cpp')) return false;
    var am = ['read', 'write', 'execute'].filter(function (k) { return state.tags[k]; });
    if (am.length && !((e.k === 'tool' || e.k === 'meta') && am.indexOf(e.r.am) >= 0)) return false;
    var kinds = ['toolset', 'tool', 'skill'].filter(function (k) { return state.tags[k]; });
    return !kinds.length || kinds.some(function (k) { return k === e.k || (k === 'tool' && e.k === 'meta'); });
  }
  function renderTags() {
    var on = TAGS.filter(function (t) { return state.tags[t[0]] && tagAvailable(t[0]); });
    $('ftokens').innerHTML = on.map(function (t) { return '<button type="button" class="tag token" data-tag="' + t[0] + '" aria-label="Remove filter ' + t[1] + '">' + t[1] + '<span aria-hidden="true">&times;</span></button>'; }).join('');
    $('ftags').innerHTML = TAGS.filter(function (t) { return !state.tags[t[0]] && tagAvailable(t[0]); }).map(function (t) { return '<button type="button" class="tag" data-tag="' + t[0] + '">' + t[1] + '</button>'; }).join('');
  }
  function currentKey() { return state.route.indexOf('/doc/') === 0 ? decodeURIComponent(state.route.slice(5)) : ''; }
  function saveTags() { store('md.tags', JSON.stringify(TAGS.map(function (t) { return t[0]; }).filter(function (k) { return state.tags[k]; }))); }
  function loadTags() {
    try { (JSON.parse(store('md.tags') || '[]') || []).forEach(function (k) { if (TAGS.some(function (t) { return t[0] === k; })) state.tags[k] = true; }); } catch (err) { /* ignore a damaged value */ }
  }
  /* Expand all opens every group and toolset; Collapse all closes everything, the top level included. While filtering, Expand all
     goes back to opening the rows that lead to a match. Alt-click on a disclosure triangle opens or closes its whole branch. */
  function treeRoots() { return GROUPS.map(function (g) { return 'group/' + g[0]; }); }
  function setAllOpen(open) {
    if (filteringNow()) {
      state.fexp = {};
      if (!open) { treeRoots().concat(W().list.map(function (e) { return e.key; })).forEach(function (k) { state.fexp[k] = false; }); }
    } else {
      W().list.forEach(function (e) { if (!kidsOf(e.key).length) return; if (!open) delete state.expanded[e.key]; else if (true) state.expanded[e.key] = true; });
      treeRoots().forEach(function (r) { state.expanded[r] = open; });
    }
    renderTree();
  }
  /* The navigator menu, from the More button (opens above it) or a right-click on the navigator (opens at the pointer;
     on a row with children it also offers that branch). */
  function openTreeMenu(at, btn) {
    closePops();
    var row = at && at.target.closest ? at.target.closest('#tree a.row') : null, tw = row && row.querySelector('[data-tw]'), html = '';
    if (tw) {
      var key = tw.getAttribute('data-tw'), e = W().byKey[key], name = esc(e ? e.n : key.replace(/^\//, ''));
      var deep = kidsOf(key).some(function (k) { return kidsOf(k.key).length; }), mac = /Mac|iPhone|iPad/.test(navigator.platform || '');
      html += '<button type="button" class="mi" role="menuitem" data-treeall="open" data-branch="' + esc(key) + '"><span class="nm">Expand \u201c' + name + '\u201d' + (deep ? ' Fully' : '') + '</span><span class="k">' + (mac ? '\u2325 Click' : 'Alt+Click') + '</span></button>' +
        '<button type="button" class="mi" role="menuitem" data-treeall="close" data-branch="' + esc(key) + '"><span class="nm">Collapse \u201c' + name + '\u201d</span></button><hr>';
    }
    html += '<button type="button" class="mi" role="menuitem" data-treeall="open">Expand All</button><button type="button" class="mi" role="menuitem" data-treeall="close">Collapse All</button>';
    var m = $('treeMenu');
    m.innerHTML = html; m.classList.add('open'); document.body.classList.add('pop-open');
    var w = m.offsetWidth, hgt = m.offsetHeight, x, y;
    if (btn) { var r = btn.getBoundingClientRect(); x = r.left; y = r.top - hgt - 6; btn.setAttribute('aria-expanded', 'true'); }
    else { x = at.clientX; y = at.clientY; }
    m.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, x)) + 'px';
    m.style.top = Math.max(8, Math.min(window.innerHeight - hgt - 8, y)) + 'px';
    var first = m.querySelector('.mi'); if (first && !at) first.focus();
  }
  document.addEventListener('contextmenu', function (ev) {
    if (!ev.target.closest || !ev.target.closest('#tree') || narrow()) return;
    ev.preventDefault(); openTreeMenu(ev, null);
  });
  function setBranchOpen(key, open) {
    var target = filteringNow() ? state.fexp : state.expanded;
    (function walk(k) { target[k] = open; kidsOf(k).forEach(function (e) { if (kidsOf(e.key).length) walk(e.key); }); })(key);
    renderTree();
  }
  function filteringNow() { return !!state.filter.trim() || TAGS.some(function (t) { return state.tags[t[0]] && tagAvailable(t[0]); }); }
  function renderTree() {
    var w = W(), cur = currentKey(), q = state.filter.trim(), filtering = filteringNow(), keep = null, marks = {};
    if (filtering) {
      var scored = [];
      w.list.forEach(function (e) {
        if (!tagMatch(e)) return;
        if (q) { var m = fuzzy(q, e); if (!m) return; scored.push([m.s, e]); marks[e.key] = m.idx; } else scored.push([0, e]);
      });
      scored.sort(function (a, b) { return b[0] - a[0]; });
      var capN = q ? 300 : 3000, total = scored.length; scored = scored.slice(0, capN);
      keep = {};
      scored.forEach(function (s) { keep[s[1].key] = keep[s[1].key] || 1; ancestorsOf(s[1].key).forEach(function (a) { keep[a] = 2; }); });
      $('treeCount').textContent = total > capN ? capN + ' of ' + total : String(total);
    } else $('treeCount').textContent = '';
    var html = '';
    function rows(key, d) {
      var list = kidsOf(key).filter(function (e) { return !keep || keep[e.key]; }).sort(byName);
      list.forEach(function (e) {
        var n = kidsOf(e.key).filter(function (k) { return !keep || keep[k.key]; }).length, st = status(e), lead = filtering && keep[e.key] === 2;
        var open = filtering ? (state.fexp[e.key] != null ? state.fexp[e.key] : lead) : !!state.expanded[e.key];
        var hid = !e.x ? ' hid" title="Hidden: the MCP server does not offer it' : '';
        html += '<li role="treeitem" aria-expanded="' + (n ? open : 'false') + '"><a class="row" style="--d:' + d + '" href="' + docHref(e.key) + '"' + (e.key === cur ? ' aria-current="page"' : '') + ' title="' + esc(e.full || e.n) + '">' +
          (n ? '<button type="button" class="tw" data-tw="' + esc(e.key) + '" aria-label="' + (open ? 'Collapse ' : 'Expand ') + esc(e.n) + '" aria-expanded="' + open + '">' + ICON.chev + '</button>' : '<span class="tw"></span>') +
          kicon(e.k) + '<span class="nm' + hid + '">' + (marks[e.key] ? highlight(e.n, marks[e.key]) : esc(e.n)) + (!e.x ? '<span class="sr">, hidden</span>' : '') + '</span>' + (e.k === 'toolset' && e.r.py ? '<span class="lang-tag" title="Python toolset">Py</span>' : '') +
          (st ? '<span class="cdot" style="background:var(--chg-' + st + ')" title="' + CHANGE[st][0] + '"></span>' : '') + '</a>';
        if (n && open) { html += '<ul role="group">'; rows(e.key, d + 1); html += '</ul>'; }
        html += '</li>';
      });
    }
    html += '<ul>';
    GROUPS.forEach(function (g) {
      var r = 'group/' + g[0];
      if (keep && !keep[r]) return;
      if (!kidsOf(r).length) return;
      var open = filtering ? state.fexp[r] !== false : state.expanded[r] !== false;
      html += '<li role="treeitem" aria-expanded="' + open + '"><a class="row root" href="' + docHref(r) + '"' + (r === cur ? ' aria-current="page"' : '') + '><button type="button" class="tw" data-tw="' + r + '" aria-label="Toggle ' + esc(g[1]) + '" aria-expanded="' + open + '">' + ICON.chev + '</button>' + kicon('group') + '<span class="nm">' + esc(g[1]) + '</span></a>';
      if (open) { html += '<ul role="group">'; rows(r, 1); html += '</ul>'; }
      html += '</li>';
    });
    var hr = hiddenReleases(), noHidden = state.tags.hiddenonly && !hasHidden(state.rel);
    var empty = filtering && html === '<ul>' ? '<p class="tree-empty">' + (noHidden ? 'Nothing is hidden in ' + relName(state.rel) + ': the MCP server offers every toolset and tool the editor registers.' + (hr.length ? ' Hidden tools exist in ' + hr.join(', ') + '.' : '') : 'Nothing in ' + relName(state.rel) + ' matches.') + '</p>' : '';
    $('tree').innerHTML = html + '</ul>' + empty;
    var cr = $('tree').querySelector('[aria-current="page"]');
    if (cr && !filtering) { var a = cr.getBoundingClientRect(), b = $('tree').getBoundingClientRect(); if (a.top < b.top || a.bottom > b.bottom) cr.scrollIntoView({ block: 'center' }); }
  }

  /* ---------- fuzzy ---------- */
  function boundary(t, i) { if (i === 0) return true; var p = t[i - 1], c = t[i]; return p === '_' || p === '/' || p === '.' || p === ' ' || (p >= 'a' && p <= 'z' && c >= 'A' && c <= 'Z') || (/[0-9]/.test(p) !== /[0-9]/.test(c)); }
  function fuzzyOne(q, text, strict) {
    var lt = strict ? text : text.toLowerCase(), lq = strict ? q : q.toLowerCase();
    var sub = lt.indexOf(lq);
    if (sub >= 0) { var idx = []; for (var k = 0; k < lq.length; k++) idx.push(sub + k); return { s: 100 + lq.length * 12 + (sub === 0 ? 60 : 0) + (boundary(text, sub) ? 30 : 0) + (lt.length === lq.length ? 120 : 0) - lt.length * 0.3, idx: idx }; }
    if (strict) return null;
    var pos = 0, out = [], s = 0, prev = -2;
    for (var i = 0; i < lq.length; i++) {
      var ch = lq[i], f = -1, j;
      for (j = pos; j < lt.length; j++) if (lt[j] === ch && boundary(text, j)) { f = j; break; }
      if (f < 0 || (prev >= 0 && lt[prev + 1] === ch)) for (j = pos; j < lt.length; j++) if (lt[j] === ch) { f = j; break; }
      if (f < 0) return null;
      s += 10 + (f === prev + 1 ? 14 : 0) + (boundary(text, f) ? 18 : 0) - Math.min(f - pos, 8);
      out.push(f); prev = f; pos = f + 1;
    }
    var spread = out[out.length - 1] - out[0] + 1, starts = out.filter(function (x) { return boundary(text, x); }).length;
    if (spread > lq.length * 2 + 4 && starts < Math.ceil(lq.length * 0.6)) return null;
    return { s: s + (out[0] === 0 ? 20 : 0) - lt.length * 0.25, idx: out };
  }
  function queryTerms(q) {
    var out = [], re = /"([^"]*)"?|(\S+)/g, m;
    q = q.trim();
    while ((m = re.exec(q))) { if (m[1] !== undefined) { if (m[1].trim()) out.push({ t: m[1].trim(), whole: true }); } else out.push({ t: m[2], whole: false }); }
    return out;
  }
  function pathEnds(p, q) { return p === q || p.slice(-q.length - 1) === '/' + q; }
  function fuzzy(q, e) {
    var terms = queryTerms(q), total = 0, idx = [], strict = state.exact;
    if (!terms.length) return null;
    for (var i = 0; i < terms.length; i++) {
      var t = terms[i].t, isPath = /[\/.]/.test(t);
      if (terms[i].whole) {
        var a = strict ? (isPath ? e.p : e.n) : (isPath ? e.p : e.n).toLowerCase(), b = (strict ? t : t.toLowerCase()).replace(/\./g, '/');
        if (isPath ? !pathEnds(a, b) : a !== b) return null;
        total += 400;
        if (!isPath) for (var k = 0; k < e.n.length; k++) idx.push(k);
        continue;
      }
      if (isPath) { var r = fuzzyOne(t.replace(/\./g, '/'), e.p, strict); if (!r) return null; total += r.s * 0.8; continue; }
      var m = fuzzyOne(t, e.n, strict); if (!m) return null; total += m.s; idx = idx.concat(m.idx);
    }
    return { s: total, idx: idx };
  }
  /* Searching descriptions: every word must appear in the name or the description. */
  function textMatch(q, e) {
    var terms = queryTerms(q).map(function (t) { return state.exact ? t.t : t.t.toLowerCase(); });
    if (!terms.length) return null;
    var name = state.exact ? e.n : e.n.toLowerCase(), body = e.r ? (e.r.d || '') + ' ' + (e.r.i || '') : e.d || '';
    if (!state.exact) body = body.toLowerCase();
    var s = 0;
    for (var i = 0; i < terms.length; i++) {
      if (name.indexOf(terms[i]) >= 0) s += 50;
      else if (body.indexOf(terms[i]) >= 0) s += 10;
      else return null;
    }
    return { s: s, idx: [] };
  }
  function syncExact() { document.querySelectorAll('[data-exact]').forEach(function (b) { b.setAttribute('aria-pressed', String(state.exact)); }); }
  function setExact(on) {
    state.exact = !!on; store('md.exact', on ? '1' : '0'); syncExact();
    state.fexp = {}; renderTree();
    if ($('qsScrim').classList.contains('open')) runSearch();
  }
  function highlight(text, idx) {
    var set = {}; (idx || []).forEach(function (i) { set[i] = 1; });
    var out = '', open = false;
    for (var i = 0; i < text.length; i++) {
      if (set[i] && !open) { out += '<mark>'; open = true; }
      if (!set[i] && open) { out += '</mark>'; open = false; }
      out += esc(text[i]);
    }
    return out + (open ? '</mark>' : '');
  }

  /* ---------- page building blocks ---------- */
  var toc = [];
  function section(id, title, body) { if (!body) return ''; toc.push([id, title]); return '<section class="block" id="' + id + '"><h2>' + esc(title) + '</h2>' + body + '</section>'; }
  function accessBadge(am) { return am && ACCESS[am] ? '<span class="badge am am-' + am + '" title="' + esc(ACCESS[am][1]) + '">' + ACCESS[am][0] + '</span>' : ''; }
  function badges(e, nolang) {
    var out = nolang ? '' : langBadge(e);
    if (e.k === 'tool' || e.k === 'meta') out += accessBadge(e.r.am);
    if ((e.k === 'tool' || e.k === 'toolset') && !e.x) out += '<span class="badge int" title="Registered in the editor, but the MCP server does not offer it">Hidden</span>';
    return out;
  }
  function signature(e) {
    if (e.k !== 'tool' && e.k !== 'meta') return '';
    var s = e.r['in'] || {}, req = s.required || [], names = orderedProps(s), shown = names.slice(0, 6);
    return '(' + shown.map(function (n) { return n + (req.indexOf(n) >= 0 ? '' : '?'); }).join(', ') + (names.length > shown.length ? ', \u2026' : '') + ')';
  }
  function titleOf(e, opts) {
    var inner = '<span class="tid">' + esc(e.n) + '</span>' + esc(signature(e));
    if (opts && opts.gone) return '<a class="tt" href="' + goneHref(e) + '" title="Removed in ' + relName(state.rel) + '. Opens its ' + relName(state.cmp) + ' page.">' + inner + '</a>';
    return '<a class="tt" href="' + docHref(e.key) + '">' + inner + '</a>';
  }
  function item(e, o) {
    o = o || {};
    var st = o.gone ? 'removed' : status(e), abs = shortAbstract(e);
    return '<div class="item' + (st ? ' changed ' + st : '') + (o.gone ? ' gone' : '') + '">' +
      '<div>' + coin(st) + titleOf(e, o) + badges(e, o.nolang) + '</div>' +
      (abs ? '<div class="desc">' + inline(abs, e) + '</div>' : '') + (o.extra ? '<div class="desc" style="color:var(--text-2)">' + o.extra + '</div>' : '') + '</div>';
  }
  function group(title, list, o) {
    if (!list.length) return '';
    return '<div class="group"><h3>' + esc(title) + '</h3><div class="items">' + list.map(function (x) { return item(x, o); }).join('') + '</div></div>';
  }
  function paint(html) {
    var i = html.lastIndexOf('<footer class="foot"');
    $('content').innerHTML = i < 0 ? html : '<div class="page-body">' + html.slice(0, i) + '</div>' + html.slice(i);
    placeFoot();
  }
  var FOOT_BAR = window.matchMedia('(min-width: 1069px) and (min-height: 640px)');
  function placeFoot() {
    var col = $('footbar').firstElementChild, inPage = $('content').querySelector(':scope > .foot'), inBar = col.querySelector('.foot');
    if (FOOT_BAR.matches) { if (inPage) { col.innerHTML = ''; col.appendChild(inPage); } }
    else if (inBar) { if (!inPage) $('content').appendChild(inBar); col.innerHTML = ''; }
  }
  if (FOOT_BAR.addEventListener) FOOT_BAR.addEventListener('change', placeFoot);
  function footer() {
    return '<footer class="foot"><div class="foot-note"><p class="foot-lead">Unofficial and not affiliated with or endorsed by Epic Games.</p><p class="foot-fine">The descriptions and schemas are Epic\'s, as the editor reports them, reformatted for reading. Not a hosted website: files you open in your own browser.</p></div>' +
      '<span class="foot-end"><nav class="foot-links" aria-label="Site"><a href="' + href('/about') + '">About</a><a href="' + href('/kinds') + '">Icons and labels</a><button type="button" class="linkbtn" data-open-keys>Keyboard shortcuts</button></nav>' +
      '<span class="seg" role="group" aria-label="Appearance">' + ['light', 'dark', 'auto'].map(function (t) { return '<button type="button" data-theme-set="' + t + '" aria-pressed="' + (state.theme === t) + '">' + cap(t) + '</button>'; }).join('') + '</span></span></footer>';
  }
  function crumbs(e) {
    var chain = ancestorsOf(e.key);
    if (!chain.length) return '';
    return '<nav class="crumbs" aria-label="Breadcrumbs">' + chain.map(function (k) { return '<a href="' + docHref(k) + '">' + esc(W().byKey[k].n) + '</a>'; }).join('<span class="sl">/</span>') + '</nav>';
  }
  function hero(e, eyebrow, avail, asides) {
    var abs = abstractOf(e), b = badges(e), hist = e.k !== 'group' ? histNotes(e.key) : '';
    avail = (avail || []).concat(hist ? ['<span id="hadd" style="display:contents">' + hist + '</span>'] : []);
    return '<div class="hero">' + crumbs(e) + '<div class="eyebrow">' + eyebrow + '</div><h1>' + esc(e.n).replace(/([._])/g, '$1<wbr>') + '</h1>' +
      (abs ? '<p class="abstract">' + inline(abs, e) + '</p>' : '<p class="abstract muted">No description.</p>') +
      (avail.length || b ? '<div class="avail">' + avail.join('') + b + '</div>' : '') + (asides || '') + '</div>';
  }
  function hiddenAside(e) {
    return e.x ? '' : '<div class="aside"><span class="t">Hidden</span><p>The editor registers this ' + (e.k === 'tool' ? 'tool' : 'toolset') + ', but the MCP server in ' + relName(state.rel) + ' does not offer it, so a client cannot call it through the server. It is listed for reference.</p></div>';
  }
  function famLabel(fam) { return fam === 'fortnite' ? 'Fortnite' : 'Unreal Engine'; }

  /* ---------- pages ---------- */
  function pageDoc(key) {
    var e = W().byKey[key];
    if (!e) return pageMissing(key);
    if (e.k === 'group') return pageGroup(e);
    if (e.k === 'toolset') return pageToolset(e);
    if (e.k === 'skill') return pageSkill(e);
    return pageTool(e);
  }
  function pageMissing(key) {
    var ev = histOf(key), on = false, present = [];
    OLDEST.forEach(function (r, i) { ev.forEach(function (x) { if (x.i === i) on = x.t !== 'r'; }); if (on) present.push(r); });
    var alt = present.length ? present[present.length - 1] : '', name = key.slice(key.lastIndexOf('/') + 1);
    var h = (M.hist || {})[key], hiddenNote = !state.hidden && h && h[0] && (h.length < 2 || h[1] !== h[0]) && !present.length ? ' It is a hidden tool there: <a href="' + href(state.route, { hidden: true }) + '">include hidden tools</a>.' : '';
    return '<div class="hero"><h1>Not in ' + relName(state.rel) + '</h1><p class="abstract"><code>' + esc(name) + '</code> is not part of ' + relName(state.rel) + '.' + hiddenNote + (alt ? ' <a href="' + href(state.route, { rel: alt, cmp: '' }) + '">Show it in ' + relName(alt) + '</a>.' : '') + '</p></div>' + footer();
  }
  function pageGroup(e) {
    var kids = contentKids(e.key).slice().sort(byName), gone = D ? (D.removedBy[e.key] || []).filter(cfPass).sort(byName) : [];
    var noun = e.g === 'skills' ? ['skill', 'skills'] : e.g === 'server' ? ['tool', 'tools'] : ['toolset', 'toolsets'];
    var py = kids.filter(isPython).length, langs = noun[0] === 'toolset' ? '<span class="it">' + (kids.length - py) + ' C++</span>' + (py ? '<span class="it">' + py + ' Python</span>' : '') : '';
    var html = '<div class="hero"><div class="eyebrow">Fortnite ' + relName(state.rel) + '</div><h1>' + esc(e.n) + '</h1><p class="abstract">' + esc(e.d) + '</p><div class="avail"><span class="it">' + plural(kids.length, noun[0], noun[1]) + '</span>' + langs + '</div></div>' + changesBlock(e);
    var list = '<div class="items">' + kids.map(function (k) {
      var extra = k.k === 'toolset' ? plural(contentKids(k.key).length, 'tool', 'tools') + (k.r.py ? '' : ', <code>' + esc(k.full) + '</code>') : '';
      return item(k, { extra: extra });
    }).join('') + '</div>' + (gone.length ? group('Removed', gone, { gone: true }) : '');
    return html + section('topics', cap(noun[1]), list) + footer();
  }
  function pageToolset(e) {
    var avail = ['<span class="it"><code>' + esc(e.full) + '</code></span>', '<span class="it">' + famLabel(e.r.fam) + '</span>'];
    var html = hero(e, kindLabel(e), avail, hiddenAside(e)) + changesBlock(e);
    var disc = discussionOf(e);
    html += section('overview', 'Overview', disc ? '<div class="prose">' + markdown(disc, e) + '</div>' : '');
    var kids = contentKids(e.key), gone = D ? (D.removedBy[e.key] || []).filter(cfPass) : [], body = '';
    [['read', 'Read'], ['write', 'Write'], ['execute', 'Execute'], ['', 'Other']].forEach(function (g) {
      body += group(g[1], kids.filter(function (k) { return (k.r.am || '') === g[0] || (!g[0] && !ACCESS[k.r.am]); }).sort(byName), { nolang: true });
    });
    body += group('Removed', gone.sort(byName), { gone: true, nolang: true });
    if (!kids.length && cfAny() && kidsOf(e.key).length) body = '<p class="muted">The page filter hides every tool of this toolset.</p>';
    html += section('tools', 'Tools', body);
    return html + footer();
  }
  function callExample(e) {
    if (e.k === 'meta') return codeBlock(jsonHtml({ method: 'tools/call', params: { name: e.n, arguments: requiredArgs(e.r['in']) } }), 'JSON-RPC request');
    if (!e.x) return '';
    var callTool = W().byKey['server/call_tool'];
    if (!callTool) return '';
    return codeBlock(jsonHtml({ toolset_name: e.ts.n, tool_name: e.n, arguments: requiredArgs(e.r['in']) }), 'Arguments for <a href="' + docHref(callTool.key) + '"><code>call_tool</code></a>') +
      '<p class="note-line">Required arguments only, with placeholder values. The parameters below list the rest.</p>';
  }
  function pageTool(e) {
    var avail = e.k === 'tool' ? ['<span class="it"><a href="' + docHref(e.par) + '"><code>' + esc(e.ts.n) + '</code></a></span>'] : ['<span class="it">MCP server</span>'];
    var html = hero(e, kindLabel(e), avail, e.k === 'tool' ? hiddenAside(e) : '') + changesBlock(e);
    html += section('call', 'Call', callExample(e));
    var inp = e.r['in'];
    html += section('parameters', 'Parameters', inp && inp.properties && Object.keys(inp.properties).length ? schemaList(inp, e, true) : '<p class="muted">None.</p>');
    var res = resultSchema(e.r.out);
    if (res) {
      var inner = fieldsOf(res), top = res === e.r.out ? '' : '<p class="pret"><span class="k">Returns</span> <code class="ptype">' + esc(typeText(res)) + '</code></p>' + (res.description ? markdown(res.description, e) : '');
      html += section('result', 'Result', (top ? '<div class="prose">' + top + '</div>' : '') + (inner ? schemaList(inner, e, false) : ''));
    }
    var disc = discussionOf(e);
    html += section('discussion', 'Discussion', disc ? '<div class="prose">' + markdown(disc, e) + '</div>' : '');
    var raw = '';
    if (inp) raw += '<details class="raw"><summary>Input schema</summary>' + codeBlock(jsonHtml(inp)) + '</details>';
    if (e.r.out) raw += '<details class="raw"><summary>Output schema</summary>' + codeBlock(jsonHtml(e.r.out)) + '</details>';
    if (e.r.an) raw += '<details class="raw"><summary>Annotations</summary>' + codeBlock(jsonHtml(Object.assign({ accessMode: e.r.am }, e.r.an))) + '</details>';
    html += section('schema', 'Schema', raw);
    return html + footer();
  }
  function pageSkill(e) {
    var html = hero(e, 'Skill', ['<span class="it"><code>' + esc(e.r.cp.replace(/^.*\//, '')) + '</code></span>']) + changesBlock(e);
    var disc = discussionOf(e);
    html += section('overview', 'Overview', disc ? '<div class="prose">' + markdown(disc, e) + '</div>' : '');
    html += section('instructions', 'Instructions', e.r.i ? '<div class="prose">' + markdown(e.r.i, e) + '</div>' : '<p class="muted">None.</p>');
    html += section('source', 'Source', '<p class="mono" style="overflow-wrap:anywhere">' + esc(e.r.cp) + '</p>');
    return html + footer();
  }
  function inChScope(e) {
    if (state.chScope === 'toolsets') return e.k === 'toolset';
    if (state.chScope === 'tools') return e.k === 'tool' || e.k === 'meta';
    if (state.chScope === 'skills') return e.k === 'skill';
    return true;
  }
  function changeEntries() {
    var w = W(), list = [];
    w.list.forEach(function (e) { if (e.k !== 'group' && status(e) && cfPass(e) && inChScope(e)) list.push({ e: e, st: status(e) }); });
    D.removed.forEach(function (e) { if (cfPass(e) && inChScope(e)) list.push({ e: e, st: 'removed' }); });
    return list;
  }
  function counts(list) { var c = { added: 0, modified: 0, removed: 0 }; list.forEach(function (x) { c[x.st]++; }); return c; }
  function chUnit(n) { return CH_SCOPES[state.chScope][n === 1 ? 2 : 1]; }
  function chScopeSeg() { return '<div class="ch-scope"><span class="seg" role="group" aria-label="Count">' + Object.keys(CH_SCOPES).map(function (k) { return '<button type="button" data-chscope="' + k + '" aria-pressed="' + (state.chScope === k) + '">' + CH_SCOPES[k][0] + '</button>'; }).join('') + '</span></div>'; }
  function withCmp(cmp, f) { var save = state.cmp; state.cmp = cmp; W(); try { return f(); } finally { state.cmp = save; W(); } }
  function pageHome() {
    var prev = prevRelease(state.rel), info = REL[state.rel] || {};
    var cards = GROUPS.map(function (g) {
      var kids = kidsOf('group/' + g[0]), tools = 0, py = kids.filter(isPython).length;
      kids.forEach(function (k) { if (k.k === 'toolset') tools += kidsOf(k.key).length; });
      var n = g[0] === 'skills' ? plural(kids.length, 'skill', 'skills') : g[0] === 'server' ? plural(kids.length, 'tool', 'tools') : plural(kids.length, 'toolset', 'toolsets') + ' (' + (kids.length - py) + ' C++' + (py ? ', ' + py + ' Python' : '') + '), ' + plural(tools, 'tool', 'tools');
      return '<a class="card colored" href="' + docHref('group/' + g[0]) + '"><span class="t">' + kicon('group', 'lg') + esc(g[1]) + '</span><span class="d">' + esc(g[2]) + '</span><span class="n">' + n + '</span></a>';
    }).join('');
    var html = '<div class="hero"><div class="eyebrow">Fortnite ' + relName(state.rel) + (info.version ? ' &middot; MCP server ' + esc(info.version) : '') + '</div><h1>UEFN MCP Docs</h1><p class="abstract">The toolsets, tools and skills of the MCP server that ships with UEFN, as readable documentation. Pick a release, compare releases, and include the hidden tools when you need them.</p>' +
      '<button class="hero-search" data-open-search><svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="7.5" cy="7.5" r="5.5"/><path d="M11.6 11.6 16 16"/></svg>Search tools<kbd>S</kbd></button></div>' +
      '<section class="block" style="padding-top:12px"><h2>Browse</h2><div class="cards">' + cards + '</div></section>';
    if (prev) {
      var c = withCmp(prev, function () { return counts(changeEntries()); });
      html += '<section class="block"><h2>What\'s New in ' + relName(state.rel) + '</h2>' + chScopeSeg() + '<div class="tiles tiles3">' + CH_ORDER.map(function (s) { return '<a class="tile" href="' + href('/changes', { cmp: prev }) + '"><span class="l">' + coin(s) + CHANGE[s][0] + '</span><span class="n">' + c[s].toLocaleString('en-US') + '</span><span class="l">' + chUnit(c[s]) + ' since ' + relName(prev) + '</span></a>'; }).join('') + '</div></section>';
    }
    return html + footer();
  }
  function pageChanges() {
    var cmp = diffOn() ? state.cmp : prevRelease(state.rel);
    if (!cmp) return '<div class="hero"><h1>Changes</h1><p class="abstract">' + relName(state.rel) + ' is the oldest release here, so there is nothing to compare it with.</p></div>' + footer();
    return withCmp(cmp, function () {
      var all = changeEntries(), c = counts(all), q = state.chFilter.trim(), active = CH_ORDER.filter(function (k) { return state.chKinds[k]; });
      var entries = all.filter(function (x) { return (!active.length || active.indexOf(x.st) >= 0) && (!q || !!fuzzy(q, x.e)); });
      var by = {}, owners = [];
      entries.forEach(function (x) {
        var o = x.e.k === 'tool' ? 'toolset/' + x.e.ts.n : x.e.par;
        if (!by[o]) { by[o] = []; owners.push(o); }
        by[o].push(x);
      });
      var w = W(), old = world(cmp);
      var ownerName = function (o) { var t = w.byKey[o] || old.byKey[o]; return t ? (t.k === 'toolset' ? t.full : t.n) : o; };
      owners.sort(function (a, b) { var ga = a.indexOf('group/') === 0, gb = b.indexOf('group/') === 0; return ga !== gb ? (ga ? -1 : 1) : ownerName(a).localeCompare(ownerName(b)); });
      var html = '<div class="hero"><h1>What\'s New in ' + relName(state.rel) + '</h1><p class="abstract">Changed ' + CH_SCOPES[state.chScope][1] + ' since ' + relName(cmp) + '. Open one to read its changes in detail.</p><div class="avail"><span class="it">' + (state.hidden ? 'Hidden tools included' : 'Tools the MCP server offers') + '</span></div></div>' +
        '<section class="block" style="padding-top:8px">' + chScopeSeg() + '<div class="tiles tiles3">' + CH_ORDER.map(function (s) { return '<button type="button" class="tile" data-ckind="' + s + '" aria-pressed="' + !!state.chKinds[s] + '"><span class="l">' + coin(s) + CHANGE[s][0] + '</span><span class="n">' + c[s].toLocaleString('en-US') + '</span><span class="l">' + chUnit(c[s]) + '</span></button>'; }).join('') + '</div>' +
        '<div class="fbox inline-filter"><label class="fline"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M2 3.5h12M4.5 8h7M7 12.5h2"/></svg><span class="sr">Filter changes</span><input id="chFilter" type="search" placeholder="Filter" value="' + esc(state.chFilter) + '" autocomplete="off"><span class="count">' + entries.length + '</span></label></div>';
      owners.forEach(function (o, i) {
        var list = by[o].sort(function (a, b) { return CH_ORDER.indexOf(a.st) - CH_ORDER.indexOf(b.st) || byName(a.e, b.e); });
        var cnt = {}; list.forEach(function (x) { cnt[x.st] = (cnt[x.st] || 0) + 1; });
        html += '<details class="mod"' + (i < 12 || q || active.length ? ' open' : '') + '><summary><svg class="chev" viewBox="0 0 10 10" aria-hidden="true"><path d="M3 1.5 6.5 5 3 8.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg><span>' + esc(ownerName(o)).replace(/\./g, '.<wbr>') + '</span><span class="cnt">' +
          CH_ORDER.filter(function (s) { return cnt[s]; }).map(function (s) { return '<span>' + coin(s) + cnt[s] + '</span>'; }).join('') + '</span></summary><div class="items">' +
          list.map(function (x) {
            var gone = x.st === 'removed', why = gone ? [] : changesFor(x.e).filter(function (c2) { return x.st !== 'added'; }).slice(0, 2).map(function (c2) { return c2[1].replace(/<div class="[tb]diff">[\s\S]*$/g, '').replace(/<span class="was">.*?<\/span>/g, '').replace(/<a [^>]*data-jump[^>]*>.*?<\/a>/g, '').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'); });
            return item(x.e, { gone: gone, extra: esc(why.join(' ')) });
          }).join('') + '</div></details>';
      });
      if (!owners.length) html += '<p class="muted">No changes' + (q || active.length ? ' match.' : '.') + '</p>';
      return html + '</section>' + footer();
    });
  }
  function entry(term, code, text) { return '<dt class="txt">' + term + (code ? '<span class="code">' + code + '</span>' : '') + '</dt><dd>' + text + '</dd>'; }
  function pageKinds() {
    var c = {}; W().list.forEach(function (e) { c[e.k] = (c[e.k] || 0) + 1; });
    return '<div class="hero"><h1>Icons and Labels</h1><p class="abstract">Each kind of entry has its own icon. Icons are gray on pages and tinted in the navigator and search.</p></div>' +
      '<section class="block" style="padding-top:8px"><div class="kinds colored">' + Object.keys(KINDS).map(function (k) { return '<div class="kind-card">' + kicon(k, 'lg') + '<div><b>' + esc(KINDS[k].label) + '</b><span>' + esc(KINDS[k].desc) + '</span><br><span>' + (c[k] || 0) + ' in this release</span></div></div>'; }).join('') + '</div></section>' +
      '<section class="block"><h2>Access</h2><dl class="dl">' + Object.keys(ACCESS).map(function (k) { return entry(accessBadge(k), '', esc(ACCESS[k][1]) + ' The tool states this itself.'); }).join('') + '</dl></section>' +
      '<section class="block"><h2>Other Labels</h2><dl class="dl">' + entry('<span class="badge int">Hidden</span>', '', 'Registered in the editor, but the MCP server does not offer it. Shown only with <b>Include hidden tools</b> on, in the release menu.') + entry('<span class="badge lang lang-cpp">C++</span>', '', 'Implemented in C++ in an editor plugin. Named Plugin.Class.') + entry('<span class="badge lang lang-py">Python</span>', '', 'Implemented in Python that ships with the editor. Named by its module path, and tagged Py in the navigator.') + '</dl></section>' +
      '<section class="block"><h2>Change Markers</h2><div class="changes-list" style="margin-top:0">' + CH_ORDER.map(function (s) { return '<div class="chg">' + coin(s) + '<div><b>' + CHANGE[s][0] + '</b>: ' + { added: 'new since the compared release.', modified: 'its description, schemas or annotations changed; for a toolset, also its tools.', removed: 'in the compared release, gone now.' }[s] + '</div></div>'; }).join('') + '</div></section>' + footer();
  }
  function pageAbout() {
    return '<div class="hero"><h1>About</h1></div><div class="prose">' +
      '<p>An unofficial reader for the toolsets, tools and skills of the MCP server that ships with UEFN. It is not affiliated with, endorsed by or connected to Epic Games. Fortnite, UEFN and Unreal Engine are trademarks of their owners.</p>' +
      '<p>The names, descriptions and schemas are Epic\'s, as the editor reports them for each release, reformatted for reading and comparing. The labels and explanations around them are ours.</p>' +
      '<p>This is not offered as a website or a service. It is a set of files you open in your own browser. Nothing is collected and nothing is sent anywhere.</p>' +
      '<p>Provided as is, for study and comparison, without warranty. Check what your own UEFN install reports before relying on anything here.</p>' +
      '<p>The letters in the kind icons are drawn from the outlines of Cascadia Mono by Microsoft, used under the SIL Open Font License 1.1.</p>' +
      '<h3 class="doc-h">Releases</h3><ul>' + M.releases.map(function (r) { var n = r.n || {}; return '<li>' + relName(r.id) + ': ' + plural(n.toolsets || 0, 'toolset', 'toolsets') + ' with ' + plural(n.tools || 0, 'tool', 'tools') + ', ' + plural(n.skills || 0, 'skill', 'skills') + (n.hiddenTools ? ', ' + plural(n.hiddenTools, 'hidden tool', 'hidden tools') : '') + (r.version ? '; MCP server <code>' + esc(r.version) + '</code>' : '') + (r.build ? '; build <code>' + esc(r.build) + '</code>' : '') + '</li>'; }).join('') + '</ul></div>' + footer();
  }

  /* ---------- quick search ---------- */
  var qs = { scope: 'all', sel: 0, res: [] };
  function openSearch() { closePops(); $('qsScrim').classList.add('open'); renderScope(); runSearch(); setTimeout(function () { $('qsInput').focus(); $('qsInput').select(); }, 0); }
  function closeSearch() { $('qsScrim').classList.remove('open'); }
  function renderScope() {
    var s = [['all', 'All'], ['tool', 'Tools'], ['toolset', 'Toolsets'], ['skill', 'Skills'], ['text', 'Descriptions'], ['read', 'Read'], ['write', 'Write'], ['execute', 'Execute']];
    if (diffOn()) s.push(['changed', 'Changed']);
    $('qsScope').innerHTML = s.map(function (x) { return '<button type="button" class="tag" data-scope="' + x[0] + '" aria-pressed="' + (qs.scope === x[0]) + '"' + (x[0] === 'text' ? ' title="Find words in names and descriptions"' : '') + '>' + x[1] + '</button>'; }).join('');
  }
  function runSearch() {
    var q = $('qsInput').value, out = [], sc = qs.scope;
    if (!q.trim()) { $('qsList').innerHTML = '<div class="qs-empty">Type any part of a name. Letters can be spread out: <code>getlog</code>, <code>gle</code>. Add the toolset to narrow it down: <code>LogsToolset.get</code>. Choose <b>Descriptions</b> to find words in what tools do, such as <code>viewport capture</code>. Put a name in quotes for that exact name, or turn on <b>Exact</b> so words must match unbroken, case included.</div>'; $('qsCount').textContent = ''; qs.res = []; return; }
    W().list.forEach(function (e) {
      if (e.k === 'group') return;
      if ((sc === 'tool' && e.k !== 'tool' && e.k !== 'meta') || (sc === 'toolset' && e.k !== 'toolset') || (sc === 'skill' && e.k !== 'skill')) return;
      if (ACCESS[sc] && !((e.k === 'tool' || e.k === 'meta') && e.r.am === sc)) return;
      if (sc === 'changed' && !status(e)) return;
      var m = sc === 'text' ? textMatch(q, e) : fuzzy(q, e); if (!m) return;
      out.push({ e: e, s: m.s + (e.k === 'toolset' ? 6 : 0) - (e.x ? 0 : 10), idx: m.idx });
    });
    out.sort(function (a, b) { return b.s - a.s || a.e.p.length - b.e.p.length; });
    qs.res = out.slice(0, 80); qs.sel = 0;
    $('qsCount').textContent = out.length ? plural(out.length, 'result', 'results') : '';
    renderResults();
  }
  function renderResults() {
    if (!qs.res.length) { $('qsList').innerHTML = '<div class="qs-empty">No matches. Try fewer letters, choose <b>Descriptions</b>, or include the hidden tools in the release menu.</div>'; return; }
    $('qsList').innerHTML = qs.res.map(function (r, i) {
      var e = r.e, where = e.k === 'tool' ? e.ts.n : W().byKey[e.par].n;
      return '<a class="qs-item" role="option" id="qs-' + i + '" aria-selected="' + (i === qs.sel) + '" href="' + docHref(e.key) + '">' + kicon(e.k) + '<span class="txt"><span class="n">' + highlight(e.n, r.idx) + '</span><span class="p">' + esc(KINDS[e.k].label) + ' in ' + esc(where) + '</span></span>' + badges(e) + coin(status(e)) + '</a>';
    }).join('');
    var s = $('qs-' + qs.sel); if (s) s.scrollIntoView({ block: 'nearest' });
  }

  /* ---------- routing ---------- */
  function parseHash() {
    var h = location.hash.slice(1) || '/', qi = h.indexOf('?');
    var route = qi >= 0 ? h.slice(0, qi) : h, params = {};
    (qi >= 0 ? h.slice(qi + 1) : '').split('&').forEach(function (kv) { var p = kv.split('='); if (p[0]) params[p[0]] = decodeURIComponent(p[1] || ''); });
    state.rel = RELEASES.indexOf(params.rel) >= 0 ? params.rel : LATEST;
    state.cmp = RELEASES.indexOf(params.changes) > RELEASES.indexOf(state.rel) ? params.changes : '';
    state.hidden = params.hidden != null ? params.hidden === '1' : store('md.hidden') === '1';
    state.route = route || '/';
  }
  function requiredParts() {
    var ids = partIds(state.rel);
    var cmp = diffOn() ? state.cmp : (state.route === '/' || state.route === '/changes' ? prevRelease(state.rel) : '');
    return cmp ? ids.concat(partIds(cmp)) : ids;
  }
  function render() {
    parseHash(); applyTheme(); closePops();
    var need = requiredParts(), missing = need.filter(function (id) { return !DD.parts[id]; });
    if (missing.length) {
      renderNav();
      paint('<div class="hero"><p class="abstract muted">Loading ' + relName(state.rel) + '&hellip;</p></div>');
      var want = location.hash;
      loadParts(missing, function (ok) {
        if (location.hash !== want) return;
        if (ok) render();
        else paint('<div class="hero"><h1>Could not load the data</h1><p class="abstract">A data file is missing. Download a complete copy again.</p></div>');
      });
      return;
    }
    var key = currentKey();
    W();
    if (key) ancestorsOf(key).forEach(function (a) { state.expanded[a] = true; });
    renderNav(); renderTags(); renderTree();
    toc = [];
    var r = state.route, html;
    if (r.indexOf('/doc/') === 0) html = pageDoc(key);
    else if (r === '/changes') html = pageChanges();
    else if (r === '/kinds') html = pageKinds();
    else if (r === '/about') html = pageAbout();
    else html = pageHome();
    paint(html);
    $('toc').innerHTML = toc.length > 2 ? '<h4>On This Page</h4>' + toc.map(function (t) { return '<a href="javascript:void(0)" data-jump="' + t[0] + '">' + esc(t[1]) + '</a>'; }).join('') : '';
    var e = key && W().byKey[key];
    document.title = (e ? e.n + ' | ' : '') + 'UEFN MCP Docs';
    document.body.classList.remove('side-open');
  }
  var lastRoute = null;
  window.addEventListener('hashchange', function () { var b = lastRoute; render(); lastRoute = state.route; if (b !== state.route) { window.scrollTo(0, 0); document.querySelector('.main').scrollTop = 0; $('content').focus({ preventScroll: true }); } });

  /* ---------- events ---------- */
  function go(o) { location.hash = href(state.route, o).slice(1); }
  function isKey(ev, letter) { var k = ev.key || ''; return k.toLowerCase() === letter || (!/^[a-z]$/i.test(k) && ev.code === 'Key' + letter.toUpperCase()); }
  var MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');
  var MOD = MAC ? '\u2318' : 'Ctrl';
  var KEYS = [
    ['Search', [['S'], [MOD, 'K']]],
    ['Filter the navigator', [['F']]],
    ['Move through search results', [['\u2191'], ['\u2193']]],
    ['Open the selected result', [[MAC ? 'Return' : 'Enter']]],
    ['Close search, a menu or the filter', [['Esc']]],
    ['Show these shortcuts', [['H']]]
  ];
  function keysHtml() {
    return '<table class="keys-list"><tbody>' + KEYS.map(function (r) {
      return '<tr><th scope="row">' + esc(r[0]) + '</th><td>' + r[1].map(function (combo) { return combo.map(function (k) { return '<kbd>' + esc(k) + '</kbd>'; }).join(' '); }).join('<span class="keys-or">or</span>') + '</td></tr>';
    }).join('') + '</tbody></table>';
  }
  var keysReturn = null;
  function openKeys() { closePops(); closeSearch(); keysReturn = document.activeElement; $('keysBody').innerHTML = keysHtml(); $('keysScrim').classList.add('open'); setTimeout(function () { document.querySelector('#keysScrim .keys-x').focus(); }, 0); }
  function closeKeys() { $('keysScrim').classList.remove('open'); if (keysReturn && keysReturn.focus) keysReturn.focus(); keysReturn = null; }
  function narrow() { return window.matchMedia('(max-width: 860px)').matches; }
  function focusFilter() {
    closePops();
    if (narrow()) document.body.classList.add('side-open'); else document.body.classList.remove('side-hidden');
    setTimeout(function () { var f = $('filterInput'); f.focus(); f.select(); }, 0);
  }
  var lastPointer = 'mouse';
  function setFilterOpen(on) { $('fbox').classList.toggle('open', !!on); }
  document.addEventListener('pointerdown', function (ev) { lastPointer = ev.pointerType || 'mouse'; setFilterOpen(!!(ev.target.closest && ev.target.closest('#fbox'))); }, true);
  document.addEventListener('focusin', function (ev) { setFilterOpen(!!(ev.target.closest && ev.target.closest('#fbox'))); });
  document.addEventListener('click', function (ev) {
    var t = ev.target;
    var tw = t.closest('[data-tw]');
    var all = t.closest('[data-treeall]');
    if (all) { ev.preventDefault(); closePops(); var br = all.getAttribute('data-branch'); if (br) setBranchOpen(br, all.getAttribute('data-treeall') === 'open'); else setAllOpen(all.getAttribute('data-treeall') === 'open'); return; }
    if (t.closest('#treeMenuBtn')) { ev.preventDefault(); if ($('treeMenu').classList.contains('open')) closePops(); else openTreeMenu(null, $('treeMenuBtn')); return; }
    if (tw && ev.altKey) { ev.preventDefault(); ev.stopPropagation(); setBranchOpen(tw.getAttribute('data-tw'), tw.getAttribute('aria-expanded') !== 'true'); return; }
    if (tw) { ev.preventDefault(); ev.stopPropagation(); (filteringNow() ? state.fexp : state.expanded)[tw.getAttribute('data-tw')] = tw.getAttribute('aria-expanded') !== 'true'; renderTree(); return; }
    var set = t.closest('[data-set]');
    if (set) { var kv = set.getAttribute('data-set').split(':'), o = {}; o[kv[0]] = kv[1]; if (kv[0] === 'rel' && RELEASES.indexOf(state.cmp) <= RELEASES.indexOf(kv[1])) o.cmp = ''; closePops(); go(o); return; }
    var ex = t.closest('[data-exact]');
    if (ex) { ev.preventDefault(); setExact(!state.exact); if (ex.closest('.qs')) $('qsInput').focus(); return; }
    var tag = t.closest('[data-tag]');
    if (tag) { ev.preventDefault(); var k = tag.getAttribute('data-tag'); state.tags[k] = !state.tags[k]; saveTags();
      if (k === 'hiddenonly' && state.tags[k] && !state.hidden) { store('md.hidden', '1'); go({ hidden: true }); setFilterOpen(true); return; } state.fexp = {}; renderTags(); renderTree(); setFilterOpen(true); if (lastPointer === 'mouse') $('filterInput').focus(); return; }
    var sc = t.closest('[data-scope]');
    if (sc) { qs.scope = sc.getAttribute('data-scope'); renderScope(); runSearch(); $('qsInput').focus(); return; }
    var cs = t.closest('[data-chscope]');
    if (cs) { state.chScope = cs.getAttribute('data-chscope'); store('md.chscope', state.chScope); paint(state.route === '/changes' ? pageChanges() : pageHome()); return; }
    var ck = t.closest('[data-ckind]');
    if (ck) { var s = ck.getAttribute('data-ckind'); state.chKinds[s] = !state.chKinds[s]; paint(pageChanges()); return; }
    var th = t.closest('[data-theme-set]');
    if (th) { state.theme = th.getAttribute('data-theme-set'); store('md.theme', state.theme); applyTheme(); document.querySelectorAll('[data-theme-set]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-theme-set') === state.theme)); }); return; }
    var jump = t.closest('[data-jump]');
    if (jump) { ev.preventDefault(); var el = $(jump.getAttribute('data-jump')); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if (t.closest('#ctxBtn')) { $('ctxPop').classList.contains('open') ? closePops() : openPop('ctxPop', $('ctxBtn')); return; }
    if (t.closest('#chgBtn')) { $('chgPop').classList.contains('open') ? closePops() : openPop('chgPop', $('chgBtn')); return; }
    if (t.closest('#cfBtn')) { $('cfPop').classList.contains('open') ? closePops() : openPop('cfPop', $('cfBtn')); return; }
    if (t.closest('[data-cf-clear]')) { state.cf = {}; saveCf(); render(); openPop('cfPop', $('cfBtn')); return; }
    if (t.closest('#menuBtn')) { if (narrow()) document.body.classList.add('side-open'); else document.body.classList.toggle('side-hidden'); return; }
    if (t.closest('#sideClose') || t.closest('#scrim')) { document.body.classList.remove('side-open'); closePops(); return; }
    if (t.closest('#searchBtn') || t.closest('[data-open-search]')) { openSearch(); return; }
    if (t.closest('[data-open-keys]')) { ev.preventDefault(); openKeys(); return; }
    if (t.closest('[data-close-keys]') || t.id === 'keysScrim') { closeKeys(); return; }
    if (t.closest('#qsClose') || t === $('qsScrim')) { closeSearch(); return; }
    if (t.closest('.qs-item')) { closeSearch(); return; }
    if (!t.closest('.pop')) closePops();
    if (t.closest('.side a.row')) document.body.classList.remove('side-open');
  });
  document.addEventListener('change', function (ev) {
    var cf = ev.target.getAttribute && ev.target.getAttribute('data-cf');
    if (cf) { state.cf[cf] = ev.target.checked; saveCf(); render(); openPop('cfPop', $('cfBtn')); var box = $('cfPop').querySelector('[data-cf="' + cf + '"]'); if (box) box.focus(); }
    if (ev.target.id === 'hiddenSw') { store('md.hidden', ev.target.checked ? '1' : '0'); closePops(); go({ hidden: ev.target.checked }); }
  });
  var ft = null;
  document.addEventListener('input', function (ev) {
    var id = ev.target.id;
    if (id === 'filterInput') { clearTimeout(ft); var v = ev.target.value; ft = setTimeout(function () { if (v.trim() !== state.filter.trim()) state.fexp = {}; state.filter = v; renderTree(); }, 60); }
    if (id === 'qsInput') runSearch();
    if (ev.target.hasAttribute && ev.target.hasAttribute('data-relfind')) {
      var f = ev.target.value.trim(), grid = ev.target.closest('.pop').querySelector('.relgrid');
      grid.querySelectorAll('.relrow').forEach(function (row) {
        var any = false;
        row.querySelectorAll('.rchip').forEach(function (c) { var m = !f || c.getAttribute('data-r').indexOf(f) >= 0; c.hidden = !m; any = any || m; });
        row.hidden = !any;
      });
    }
    if (id === 'chFilter') { state.chFilter = ev.target.value; var pos = ev.target.selectionStart; paint(pageChanges()); var i = $('chFilter'); i.focus(); i.setSelectionRange(pos, pos); }
  });
  document.addEventListener('keydown', function (ev) {
    var inField = /INPUT|TEXTAREA|SELECT/.test((ev.target && ev.target.tagName) || '');
    if ($('keysScrim').classList.contains('open')) {
      if (ev.key === 'Escape' || ev.key === '?' || (isKey(ev, 'h') && !ev.ctrlKey && !ev.metaKey && !ev.altKey)) { ev.preventDefault(); closeKeys(); }
      else if (ev.key === 'Tab') ev.preventDefault();
      return;
    }
    if ($('qsScrim').classList.contains('open')) {
      if (ev.key === 'Escape') { closeSearch(); return; }
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); qs.sel = Math.max(0, Math.min(qs.res.length - 1, qs.sel + (ev.key === 'ArrowDown' ? 1 : -1))); renderResults(); return; }
      if (ev.key === 'Enter' && qs.res[qs.sel]) { ev.preventDefault(); location.hash = docHref(qs.res[qs.sel].e.key).slice(1); closeSearch(); }
      return;
    }
    if (ev.key === 'Escape') { closePops(); setFilterOpen(false); document.body.classList.remove('side-open'); if (ev.target && ev.target.id === 'filterInput') ev.target.blur(); return; }
    var plain = !inField && !ev.ctrlKey && !ev.metaKey && !ev.altKey;
    if (plain && isKey(ev, 'f')) { ev.preventDefault(); focusFilter(); return; }
    if (plain && (isKey(ev, 'h') || ev.key === '?')) { ev.preventDefault(); openKeys(); return; }
    if (plain && isKey(ev, 's')) { ev.preventDefault(); openSearch(); return; }
    if ((ev.key === '/' && !inField) || (isKey(ev, 'k') && (ev.ctrlKey || ev.metaKey) && !ev.altKey && !ev.shiftKey)) { ev.preventDefault(); openSearch(); }
  });
  /* Sidebar width, kept between visits. The default stays 300px; it can grow as long as the page keeps room for its
     content, and shrinks back on narrower windows without forgetting the chosen width. */
  (function () {
    var KEY = 'md.sidew', MIN = 220, DEF = 300, grip = $('sideGrip'), chosen = parseInt(store(KEY), 10) || 0;
    function maxW() { return Math.max(DEF, Math.min(640, window.innerWidth - 640)); }
    function apply(w, save) {
      w = Math.round(Math.max(MIN, Math.min(maxW(), w)));
      if (w === DEF) document.documentElement.style.removeProperty('--side-user'); else document.documentElement.style.setProperty('--side-user', w + 'px');
      grip.setAttribute('aria-valuenow', String(w));
      if (save) { chosen = w; store(KEY, String(w)); }
    }
    function done() { document.body.classList.remove('side-resizing'); window.dispatchEvent(new Event('resize')); }
    if (chosen) apply(chosen, false);
    grip.setAttribute('aria-valuemin', String(MIN));
    grip.addEventListener('pointerdown', function (ev) {
      if (ev.button !== 0) return;
      ev.preventDefault(); grip.setPointerCapture(ev.pointerId);
      var left = $('side').getBoundingClientRect().left;
      document.body.classList.add('side-resizing');
      function move(e) { apply(e.clientX - left, true); }
      function up() { grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up); done(); }
      grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
    });
    grip.addEventListener('dblclick', function () { apply(DEF, true); done(); });
    grip.addEventListener('keydown', function (ev) {
      var cur = $('side').getBoundingClientRect().width, step = ev.shiftKey ? 64 : 16;
      if (ev.key === 'ArrowLeft') apply(cur - step, true); else if (ev.key === 'ArrowRight') apply(cur + step, true); else if (ev.key === 'Home') apply(DEF, true); else return;
      ev.preventDefault(); done();
    });
    window.addEventListener('resize', function () { if (chosen && !document.body.classList.contains('side-resizing')) apply(chosen, false); grip.setAttribute('aria-valuemax', String(maxW())); });
    grip.setAttribute('aria-valuemax', String(maxW()));
  })();
  window.addEventListener('resize', function () { closePops(); });
  if (window.matchMedia) window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

  $('searchBtn').setAttribute('aria-label', 'Search (S or ' + MOD + ' K)'); $('searchBtn').title = 'Search (S or ' + MOD + ' K)';
  $('searchBtn').setAttribute('aria-keyshortcuts', 'S ' + (MAC ? 'Meta+K' : 'Control+K'));
  loadTags();
  syncExact();
  centerCaps();
  render(); lastRoute = state.route;
})();

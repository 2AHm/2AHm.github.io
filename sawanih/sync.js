/* ============================================================
   السوانح — مزامنة بين الأجهزة (طبقة منفصلة خلف flag)
   • مفيش أي طلب شبكة قبل ما الحساب يتسجل والمفتاح يتحط في firebase-config.js
   • التطبيق شغال محلي بالكامل لو مفيش حساب أو النت مقفول
   ============================================================ */
(function () {
  'use strict';

  var CFG = window.FIREBASE_CONFIG || {};
  var OPT = window.SAWANIH_SYNC || {};
  var K = {
    queue: 'sawanih.sync.queue',
    last: 'sawanih.sync.last',
    backup: 'sawanih.sync.backup',
    tomb: 'sawanih.sync.tomb',
    meta: 'sawanih.sync.meta',
    user: 'sawanih.sync.user',
    cloud: 'sawanih.sync.cloud',
    base: 'sawanih.sync.base',
    imgs: 'sawanih.sync.imgs',
    del: 'sawanih.sync.delImgs',
    fbase: 'sawanih.sync.fbase',
    pbase: 'sawanih.sync.pbase'
  };

  var st = { user: null, online: (typeof navigator === 'undefined') ? true : navigator.onLine !== false, busy: false };

  function rd(k, fb) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; } }
  function wr(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function nowMs() { return Date.now(); }
  var ARD = '٠١٢٣٤٥٦٧٨٩';
  function arNum(n) { return String(n == null ? 0 : n).replace(/[0-9]/g, function (d) { return ARD[+d]; }); }
  function configured() { return !!(CFG && CFG.apiKey && CFG.projectId); }
  function enabled() { return OPT.enabled !== false; }
  function app() { return window.SawanihApp || null; }
  function itemTs(x) { return +(x && (x.updatedAt || x.updated || x.created)) || 0; }

  /* ---------------- النقل: mock محلي + وصلة Firebase ---------------- */
  var mock = {
    name: 'mock',
    signIn: function () {
      return Promise.resolve({ uid: 'mock-uid', email: 'sawanihe@gmail.com', name: 'أحمد', picture: '' });
    },
    signOut: function () { return Promise.resolve(); },
    pull: function () { return Promise.resolve(rd(K.cloud, { notes: [], folders: [], tomb: {} })); },
    push: function (payload) { wr(K.cloud, payload); return Promise.resolve(); }
  };
  function transport() {
    if (OPT.mock) return mock;
    if (!configured()) return null;
    if (window.SawanihFirebase && typeof window.SawanihFirebase.pull === 'function') return window.SawanihFirebase;
    return null;
  }
  function why() {
    if (OPT.mock) return '';
    if (!configured()) return 'not-configured';
    if (!window.SawanihFirebase) return 'sdk-missing';
    return '';
  }

  /* ---------------- الدمج ---------------- */
  function itemTs(x) { return +(x && (x.updatedAt || x.updated || x.created)) || 0; }
  function bodyOf(x) { try { return JSON.stringify([x.title || '', x.plain || '', x.blocks || null, x.task || null, x.folderId || '', !!x.archived, !!x.trashed, !!x.pin, !!x.titleAuto, x.paperColor || '', x.page || '', x.font || '', +x.fs || 0]); } catch (e) { return ''; } }
  function hash32(str) {
    var h = 5381;
    for (var i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  }
  function sig(x) { try { return JSON.stringify(x); } catch (e) { return ''; } }
  function stable(o) {
    if (Array.isArray(o)) return o.map(stable);
    if (o && typeof o === 'object') {
      var out = {};
      Object.keys(o).sort().forEach(function (k) { out[k] = stable(o[k]); });
      return out;
    }
    return o;
  }
  /* المجلد مالوش وقت من التطبيق، فبنقارن شكله (اسم/لون/شكل) باللي شافه الجهاز آخر مرة */
  function folderSig(f) { return [f.name || '', f.color == null ? '' : f.color, f.shape || ''].join('|'); }
  /* حاجات خاصة بالجهاز نفسه ومش بتنفع تتزامن (صورة الخلفية من جهازك) */
  var DEV_SETTINGS = { bg: 1 };
  function cleanSettings(s) {
    var o = {};
    Object.keys(s || {}).forEach(function (k) { if (!DEV_SETTINGS[k]) o[k] = s[k]; });
    return o;
  }
  /* بصمة المحتوى اللي بنعرف بيها إن خاطرتين نفس الحاجة:
     العنوان + النص + صور الخاطرة. مش بنقارن الشكل الداخلي (blocks) عشان
     التنسيق بيتغيّر شكله من جهاز لجهاز من غير ما المحتوى يتغير. */
  function noteText(x) {
    var t = String((x && x.plain) || '');
    if (!t && x && x.blocks) {
      for (var i = 0; i < x.blocks.length; i++) {
        var b = x.blocks[i];
        if (b && b.t === 'text' && b.v) t += ' ' + String(b.v).replace(/<[^>]*>/g, ' ');
      }
    }
    return t.replace(/\s+/g, ' ').trim();
  }
  function contentSig(x) {
    var keys = imageKeys([x]).sort().join(',');
    return String((x && x.title) || '').trim() + '\u0001' + noteText(x) + '\u0001' + keys;
  }
  function isEmptyNote(x) { return !noteText(x) && !imageKeys([x]).length; }
  /* مين يفضل من النسختين: الأصل مش نسخة تعارض، وبعدين اللي عليه علامات/مجلد، وبعدين الأحدث */
  function keepScore(x) {
    var sc = 0;
    if (!/^cf/.test(String(x.id || ''))) sc += 100;
    if (x.folderId) sc += 20;
    if (x.archived) sc += 10;
    if (x.pin) sc += 10;
    if (x.trashed) sc += 5;
    if (x.task) sc += 3;
    return sc;
  }
  function mergeMeta(keep, drop) {
    if (drop.archived) keep.archived = true;
    if (drop.trashed) keep.trashed = true;
    if (drop.pin) keep.pin = true;
    if (!keep.folderId && drop.folderId) keep.folderId = drop.folderId;
    if (!keep.task && drop.task) keep.task = drop.task;
    if (!keep.paperColor && drop.paperColor) keep.paperColor = drop.paperColor;
    if (itemTs(drop) > itemTs(keep)) { keep.updated = itemTs(drop); keep.updatedAt = keep.updated; }
    return keep;
  }
  /* دمج الخواطر المتطابقة في واحدة. مش بنلمس أي خاطرة نصها مختلف. */
  function stripCopyLabel(n) {
    var t = String((n && n.title) || '');
    if (/\(نسخة تانية\)\s*$/.test(t)) {
      n.title = t.replace(/\s*\(نسخة تانية\)\s*$/, '').trim();
      if (n.conflictOf) delete n.conflictOf;
      return true;
    }
    if (n && n.conflictOf) { delete n.conflictOf; return true; }
    return false;
  }
  function dedupeNotes(list, tomb) {
    (list || []).forEach(function (n) { if (n && n.id) stripCopyLabel(n); });
    var groups = {}, order = [];
    (list || []).forEach(function (n) {
      if (!n || !n.id) return;
      var k = contentSig(n);
      if (!groups[k]) { groups[k] = []; order.push(k); }
      groups[k].push(n);
    });
    var out = [], removed = [], merged = 0;
    order.forEach(function (k) {
      var g = groups[k];
      if (g.length === 1) { out.push(g[0]); return; }
      /* اختار الأصل: أعلى سكور، ولو التعادل الأحدث */
      var keep = g[0];
      g.forEach(function (n) {
        if (keepScore(n) > keepScore(keep) || (keepScore(n) === keepScore(keep) && itemTs(n) > itemTs(keep))) keep = n;
      });
      g.forEach(function (n) {
        if (n === keep) return;
        mergeMeta(keep, n);
        if (!tomb[n.id] || tomb[n.id] < nowMs()) tomb[n.id] = nowMs();
        removed.push(n.id);
        merged++;
      });
      out.push(keep);
    });
    /* رجّع ترتيب القايمة الأصلي */
    var pos = {};
    (list || []).forEach(function (n, i) { if (n && n.id) pos[n.id] = i; });
    out.sort(function (a, b) { return (pos[a.id] || 0) - (pos[b.id] || 0); });
    return { items: out, removed: removed, merged: merged };
  }

  function mergeList(localArr, remoteArr, tomb, base) {
    base = base || {};
    var L = {}, R = {}, ids = [];
    (localArr || []).forEach(function (x) { if (x && x.id && !L[x.id]) { L[x.id] = x; ids.push(x.id); } });
    (remoteArr || []).forEach(function (x) { if (x && x.id && !R[x.id]) { R[x.id] = x; if (ids.indexOf(x.id) < 0) ids.push(x.id); } });
    var out = [], removed = [], conflicts = 0, copies = 0;
    ids.forEach(function (id) {
      var l = L[id], r = R[id], w = null;
      if (l && r) {
        var tl = itemTs(l), tr = itemTs(r);
        var hl = hash32(bodyOf(l)), hr = hash32(bodyOf(r));
        var b = base[id];
        var bh = (typeof b === 'string') ? b : (b && b.h);
        var bt = (b && typeof b === 'object') ? (+b.t || 0) : 0;
        if (hl === hr) { w = mergeMeta(l, r); } /* نفس المحتوى: بناخد علامات الاتنين */
        /* نفس النص بالظبط وعلامات مختلفة (أرشفة/تثبيت/مجلد): خاطرة واحدة بعلامات الاتنين */
        else if (contentSig(l) === contentSig(r)) { w = mergeMeta(l, r); }
        else if (typeof bh === 'string') {
          /* بصمة المحتوى هي اللي بتقول مين عدّل، مش الوقت — عشان ساعة الجهاز
             أو تحديث وقت التعديل من غير تعديل ما يخلّيش نسخة قديمة تكسب */
          var lc = hl !== bh, rc = hr !== bh;
          if (lc && !rc) w = l;
          /* السحابة رجّعت نسخة أقدم من اللي شفناها آخر مرة (جهاز تاني رفع نسخة قديمة)
             → منخليهاش تمسح اللي عندنا، ونرفع نسختنا تاني */
          else if (rc && !lc && bt && tr < bt) w = l;
          else if (rc && !lc) w = r;
          else if (lc && rc) {
            /* تعارض حقيقي: الأحدث بوقت التعديل بيكسب، والقديم بيتمسح.
               مفيش نسخ «(نسخة تانية)» خالص. */
            w = tr > tl ? r : l;
          } else w = l;
        } else {
          /* مفيش قاعدة معروفة (شكل قديم أو أول مزامنة): الأحدث بيكسب، ومفيش نسخ خالص */
          w = tr > tl ? r : l;
        }
      } else w = l || r;
      if (!w) return;
      /* الحذف الناعم: أي خاطرة عليها deleted بتتحول لتومبستون محلي وتختفي */
      if (w.deleted === true) {
        tomb[id] = Math.max(tomb[id] || 0, +(w.deletedAt || itemTs(w)) || nowMs());
        removed.push(id); return;
      }
      var t = +(tomb[id] || 0);
      if (t && t >= itemTs(w)) { removed.push(id); return; }
      out.push(w);
    });
    return { items: out, removed: removed, conflicts: conflicts, copies: copies };
  }

  function mergeAll(local, remote) {
    var tomb = {};
    var lt = rd(K.tomb, {}) || {}, rt = (remote && remote.tomb) || {};
    Object.keys(lt).forEach(function (id) { tomb[id] = Math.max(tomb[id] || 0, lt[id] || 0); });
    Object.keys(rt).forEach(function (id) { tomb[id] = Math.max(tomb[id] || 0, rt[id] || 0); });

    /* أي عنصر كان موجود قبل كده واختفى محليًا = محذوف (tombstone) */
    var prev = rd(K.meta + '.ids', null);
    if (prev && prev.notes) {
      var curIds = {};
      (local.entries || []).forEach(function (e) { curIds[e.id] = 1; });
      prev.notes.forEach(function (id) { if (!curIds[id]) tomb[id] = Math.max(tomb[id] || 0, nowMs()); });
    }
    if (prev && prev.folders && prev.folders.length && local.folders) {
      var curF = {};
      local.folders.forEach(function (f) { if (f && f.id) curF[f.id] = 1; });
      prev.folders.forEach(function (id) { if (!curF[id]) tomb[id] = Math.max(tomb[id] || 0, nowMs()); });
    }

    var base = rd(K.base, {}) || {};
    /* المجلدات: مالهاش updatedAt من التطبيق، فبنختمها لما الاسم يتغير */
    var fb = rd(K.fbase, {}) || {};
    var fat = rd('sawanih.sync.foldAt', {}) || {};
    var stamped = false;
    (local.folders || []).forEach(function (f) {
      if (!f || !f.id) return;
      if (!Object.prototype.hasOwnProperty.call(fb, f.id)) {
        /* مجلد جديد على الجهاز ده: وقته = دلوقتي */
        if (!fat[f.id]) { fat[f.id] = nowMs(); stamped = true; }
      } else if (fb[f.id] !== folderSig(f)) {
        fat[f.id] = nowMs(); stamped = true;
      }
      if (fat[f.id]) f.updatedAt = fat[f.id];
    });
    try { wr('sawanih.sync.foldAt', fat); } catch (e) {}
    var notes = mergeList(local.entries, remote.notes, tomb, base);
    var folders = mergeList(local.folders, remote.folders, tomb, base);
    /* بعد الدمج: أي خاطرتين محتواهم متطابق بالحرف بيتجمعوا في واحدة.
       أي نص مختلف بيفضل زي ما هو — مفيش نص بيضيع. */
    var preDedupe = notes.items.slice();
    var dd = dedupeNotes(preDedupe, tomb);
    var dedupePack = null;
    if (dd.removed.length) {
      notes = { items: dd.items, removed: notes.removed.concat(dd.removed), conflicts: notes.conflicts, copies: notes.copies };
      dedupePack = { at: nowMs(), kind: 'dedupe', entries: preDedupe, folders: folders.items, removed: dd.removed };
    }
    var fnext = {};
    folders.items.forEach(function (f) { fnext[f.id] = folderSig(f); });
    wr(K.fbase, fnext);
    /* الإعدادات والتفضيلات: تغيير الجهاز بيكسب، وإلا تغيير السحابة بينزل */
    var pb = rd(K.pbase, {}) || {};
    var baseS = (pb.settings && typeof pb.settings === 'object') ? pb.settings : null;
    var baseP = Array.isArray(pb.pins) ? pb.pins : null;
    var ls = cleanSettings(local.settings);
    var rs = remote.settings ? cleanSettings(remote.settings) : null;
    var lp = local.pins || [], rp = Array.isArray(remote.pins) ? remote.pins : null;
    /* الإعدادات: دمج ثلاثة اتجاهات — كل مفتاح بيتحسب لوحده عشان تغيير الثيم على جهاز
       ما يضيعش تغيير حجم الخط على جهاز تاني */
    var eff;
    if (!rs) eff = ls;
    else if (!baseS) eff = Object.assign({}, rs);   /* أول مرة على الجهاز: السحابة تكسب */
    else {
      eff = {};
      var keys = {};
      Object.keys(ls).forEach(function (k) { keys[k] = 1; });
      Object.keys(rs).forEach(function (k) { keys[k] = 1; });
      Object.keys(keys).forEach(function (k) {
        var l = sig(ls[k]), r = sig(rs[k]), b = sig(baseS[k]);
        var lc = l !== b, rc = r !== b;
        if (lc && !rc) eff[k] = ls[k];
        else if (rc && !lc) eff[k] = rs[k];
        else if (lc && rc) eff[k] = ls[k];   /* الاتنين اتغيروا: الجهاز اللي بيزامن دلوقتي */
        else eff[k] = rs[k];
      });
    }
    /* المفضلة (pins): مصفوفة كاملة، الأحدث بيكسب */
    var effP;
    if (!rp) effP = lp;
    else if (!baseP) effP = rp;
    else {
      var lEq = sig(lp) === sig(baseP), rEq = sig(rp) === sig(baseP);
      effP = (rEq && !lEq) ? lp : rp;
    }
    var prefs = { settings: eff, settingsAt: +(remote.settingsAt || 0), pins: effP, pinsAt: +(remote.pinsAt || 0) };
    if (sig(eff) !== sig(rs)) prefs.settingsAt = nowMs();
    if (sig(effP) !== sig(rp)) prefs.pinsAt = nowMs();
    /* null = طبّق اللي جاي من السحابة على التطبيق */
    var localPrefs = { settings: sig(eff) === sig(ls) ? ls : null, pins: sig(effP) === sig(lp) ? lp : null };
    wr(K.pbase, { settings: eff, pins: effP });
    var alive = {};
    notes.items.concat(folders.items).forEach(function (x) { if (!x.deleted) alive[x.id] = 1; });
    Object.keys(tomb).forEach(function (id) { if (alive[id]) delete tomb[id]; });
    var baseNext = {};
    notes.items.concat(folders.items).forEach(function (x) { baseNext[x.id] = { h: hash32(bodyOf(x)), t: itemTs(x) }; });
    return {
      notes: notes.items, folders: folders.items,
      removed: notes.removed.concat(folders.removed),
      conflicts: notes.conflicts + folders.conflicts,
      copies: notes.copies + folders.copies,
      tomb: tomb, base: baseNext,
      dedupeBackup: dedupePack, merged: dd.merged || 0,
      prefs: prefs, localPrefs: localPrefs, stamped: stamped
    };
  }

  /* ---------------- التطبيق على حالة التطبيق ---------------- */
  function applyMerged(m, atStart) {
    var a = app(); if (!a) return;
    st.applying = true;
    setTimeout(function () { st.applying = false; }, 600);
    var snap = a.snapshot();
    var gone = {};
    (m.removed || []).forEach(function (id) { gone[id] = 1; });
    var entries = m.notes.filter(function (n) { return !gone[n.id]; });
    var folders = m.folders.filter(function (f) { return !gone[f.id]; });
    /* أي خاطرة محلية مش داخلة في الدمج تفضل زي ما هي */
    var seen = {};
    entries.forEach(function (e) { seen[e.id] = 1; });
    (snap.entries || []).forEach(function (e) { if (!seen[e.id] && !gone[e.id]) entries.push(e); });
    /* نفس الحماية للمجلدات: أي مجلد اتعمل بعد ما المزامنة بدأت ما يضيعش */
    var seenF = {};
    folders.forEach(function (f) { seenF[f.id] = 1; });
    (snap.folders || []).forEach(function (f) { if (!seenF[f.id] && !gone[f.id]) folders.push(f); });
    /* أي تعديل محلي حصل والمزامنة شغالة (بعد ما خدنا الصورة) هو الأحدث — منضيّعوش */
    var cur = a.snapshot() || {};
    if (atStart) {
      var startE = {}, startF = {};
      (atStart.entries || []).forEach(function (e) { if (e && e.id) startE[e.id] = bodyOf(e); });
      (atStart.folders || []).forEach(function (f) { if (f && f.id) startF[f.id] = folderSig(f); });
      entries = entries.map(function (e) {
        var c = (cur.entries || []).filter(function (x) { return x && x.id === e.id; })[0];
        if (c && startE[e.id] !== undefined && bodyOf(c) !== startE[e.id]) { st.dirty = true; return c; }
        return e;
      });
      folders = folders.map(function (f) {
        var c = (cur.folders || []).filter(function (x) { return x && x.id === f.id; })[0];
        if (c && startF[f.id] !== undefined && folderSig(c) !== startF[f.id]) { st.dirty = true; return c; }
        return f;
      });
    }
    var patch = { entries: entries, folders: folders };
    if (m.localPrefs && m.localPrefs.settings === null && m.prefs && m.prefs.settings) patch.settings = m.prefs.settings;
    if (m.localPrefs && m.localPrefs.pins === null && m.prefs && m.prefs.pins) patch.pins = m.prefs.pins;
    a.apply(patch);
    st.applying = false;
    try { lastEntries = snapshotEntries(); } catch (e) {}
    wr(K.meta + '.ids', { notes: entries.map(function (e) { return e.id; }), folders: folders.map(function (f) { return f.id; }) });
  }

  /* ---------------- الطابور ---------------- */
  function enqueue(id) {
    id = id || '*';
    var q = rd(K.queue, []) || [];
    q = q.filter(function (x) { return x && x.id !== id; });
    q.push({ id: id, at: nowMs() });
    if (q.length > 500) q = q.slice(-500);
    wr(K.queue, q);
  }
  function queueLen() { return (rd(K.queue, []) || []).length; }
  function clearQueue() { wr(K.queue, []); }

  /* ---------------- النسخة الاحتياطية ---------------- */
  function backupNow(kind) {
    var a = app(); if (!a) return null;
    var snap = a.snapshot();
    var pack = { at: nowMs(), kind: kind || 'manual', version: (window.APP_VER || ''), entries: snap.entries, folders: snap.folders };
    var all = rd(K.backup, null);
    if (!all || !all.list) all = { list: [] };
    all.list.unshift(pack);
    all.list = all.list.slice(0, 3);
    wr(K.backup, all);
    return pack;
  }
  function pushBackupPack(pack) {
    if (!pack) return;
    var all = rd(K.backup, null);
    if (!all || !all.list) all = { list: [] };
    all.list.unshift(pack);
    all.list = all.list.slice(0, 3);
    wr(K.backup, all);
  }
  function restoreDedupe() {
    var all = rd(K.backup, null);
    var pack = all && all.list && all.list.filter(function (p) { return p && p.kind === 'dedupe'; })[0];
    if (!pack) return false;
    var A = app();
    if (!A || !A.apply) return false;
    A.apply({ entries: pack.entries, folders: pack.folders || [] });
    return true;
  }
  function backupJson() {
    var all = rd(K.backup, null);
    var pack = (all && all.list && all.list[0]) || backupNow('manual');
    return JSON.stringify(pack, null, 1);
  }
  function downloadBackup() {
    var txt = backupJson();
    var blob = new Blob([txt], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'sawanih-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 6000);
  }

  /* ---------------- المزامنة ---------------- */
  var syncT = null, lastSyncAt = 0, lastPushAt = 0, lastRemoteAt = 0;
  var NET_TIMEOUT = 12000;   /* سقف أي عملية شبكة: ١٢ ثانية وبعدها بنلغيها */
  function withTimeout(p, ms, tag) {
    return new Promise(function (res, rej) {
      var done = false;
      var t = setTimeout(function () {
        if (done) return; done = true;
        var e = new Error('timeout'); e.code = 'timeout'; e.tag = tag || '';
        rej(e);
      }, ms || NET_TIMEOUT);
      Promise.resolve(p).then(function (v) { if (done) return; done = true; clearTimeout(t); res(v); },
        function (e) { if (done) return; done = true; clearTimeout(t); rej(e); });
    });
  }
  function scheduleSync(ms) {
    if (!st.user && !OPT.mock) return;
    if (syncT) clearTimeout(syncT);
    syncT = setTimeout(function () { syncT = null; syncNow({}); }, Math.max(250, ms || 1200));
  }
  function remoteSig(remote) {
    return sig({
      n: ((remote && remote.notes) || []).filter(function (x) { return x && !x.deleted; }).map(function (x) { return x.id + ':' + hash32(bodyOf(x)); }).sort(),
      f: ((remote && remote.folders) || []).map(function (x) { return x.id + ':' + folderSig(x); }).sort(),
      t: Object.keys((remote && remote.tomb) || {}).sort(),
      s: stable(cleanSettings((remote && remote.settings) || {})),
      p: (remote && remote.pins) || null
    });
  }
  function mergedSig(m, pushTomb) {
    return sig({
      n: m.notes.map(function (x) { return x.id + ':' + hash32(bodyOf(x)); }).sort(),
      f: m.folders.map(function (x) { return x.id + ':' + folderSig(x); }).sort(),
      t: Object.keys(pushTomb || {}).sort(),
      s: stable(cleanSettings(m.prefs.settings || {})),
      p: m.prefs.pins || null
    });
  }
  var liveUid = '';
  function onRemoteAt(at) {
    at = +at || 0;
    if (!at) return;
    if (at === lastPushAt) return;      /* ده تغييرنا إحنا */
    if (at <= lastRemoteAt) return;     /* شفناه قبل كده */
    lastRemoteAt = at;
    if (nowMs() - lastSyncAt < 1000) return;
    scheduleSync(300);
  }
  /* متابعة حيّة للسحابة + شبكة أمان: قراءة مستند صغير كل ٥ ثواني
     عشان لو قناة المتابعة اتقطعت، التحديث يوصل برضه في ثواني */
  function startLive() {
    var tp = transport();
    if (!tp) return;
    var u = st.user || (window.SawanihFirebase && window.SawanihFirebase.currentUser && window.SawanihFirebase.currentUser());
    if (!u || !u.uid) return;
    if (liveUid === u.uid) return;
    liveUid = u.uid;
    if (tp.listen) {
      try { tp.listen(function (m) { if (m && m.at) onRemoteAt(m.at); }); } catch (e) {}
    }
    if (st.poll) clearInterval(st.poll);
    st.poll = setInterval(function () {
      /* حماية: مفيش مزامنة تفضل معلقة أكتر من السقف */
      if (st.busy && st.busySince && nowMs() > (st.deadline || (st.busySince + NET_TIMEOUT + 2000))) {
        st.gen = (st.gen || 0) + 1;      /* أي نتيجة جاية من المحاولة القديمة تتلغى */
        st.busy = false; st.busySince = 0; st.slow = true; st.pushError = 'timeout';
        clearQueue();
        paint();
        scheduleSync(4000);
        return;
      }
      if (document.visibilityState && document.visibilityState !== 'visible') return;
      if (!st.user && !OPT.mock) return;
      /* تعديل محلي لسه ما طلعش (اتأجل في وقت مزامنة) → اطلع بيه */
      if (st.dirty && !st.busy) { scheduleSync(200); return; }
      var t2 = transport();
      if (!t2 || !t2.metaAt) return;
      Promise.resolve(t2.metaAt()).then(function (at) { onRemoteAt(at); }).catch(function () {});
    }, 4000);
  }
  function syncNow(opts) {
    opts = opts || {};
    if (st.busy) { st.again = true; return Promise.resolve({ ok: false, reason: 'busy' }); }
    var tp = transport();
    if (!tp) return Promise.resolve({ ok: false, reason: why() || 'not-configured' });
    if (!st.online) return Promise.resolve({ ok: false, reason: 'offline' });
    if (!st.user && !OPT.mock) return Promise.resolve({ ok: false, reason: 'signed-out' });
    var a = app();
    if (!a) return Promise.resolve({ ok: false, reason: 'no-app' });
    var firstRun = !rd(K.last, 0);
    var tmo = firstRun ? 30000 : NET_TIMEOUT;
    st.deadline = nowMs() + tmo + 2000;
    st.busy = true; st.busySince = nowMs(); paint();
    var myGen = (st.gen = (st.gen || 0) + 1);
    st.attempts = (st.attempts || 0) + 1;
    var first = !rd(K.last, 0);
    if (first) backupNow('auto');
    var snap = a.snapshot();
    return withTimeout(tp.pull(), tmo, 'pull').then(function (remote) {
      if (myGen !== st.gen) return null;
      lastRemoteAt = Math.max(lastRemoteAt, +(remote && remote.at) || 0);
      var m = mergeAll(snap, remote);
      var pushTomb = {};
      Object.keys(m.tomb || {}).forEach(function (id) { if (!DEL[id]) pushTomb[id] = m.tomb[id]; });
      var payload = {
        notes: m.notes, folders: m.folders, tomb: pushTomb,
        settings: m.prefs.settings, settingsAt: m.prefs.settingsAt,
        pins: m.prefs.pins, pinsAt: m.prefs.pinsAt,
        by: (st.user && st.user.email) || '', at: nowMs()
      };
      /* لو السحابة فيها نفس اللي عندنا بالظبط، مش محتاجين نكتب حاجة —
         ده اللي بيمنع الجهازين يفضلوا يبعتوا لبعض في لفة مالهاش آخر */
      if (remoteSig(remote) === mergedSig(m, pushTomb) && (remote && remote.at)) { m.skippedPush = true; return m; }
      lastPushAt = payload.at;
      return withTimeout(tp.push(payload), Math.max(NET_TIMEOUT, tmo), 'push').then(function (stats) {
        if (stats && stats.failed) {
          st.pushError = (stats.codes || []).join(',') || 'error';
          st.pushFailed = stats.failed;
        } else { st.pushError = ''; st.pushFailed = 0; }
        return m;
      });
    }).then(function (m) {
      if (!m) return { ok: false, reason: 'stale' };
      if (m.dedupeBackup) { try { pushBackupPack(m.dedupeBackup); } catch (e) {} }
      try { applyMerged(m, snap); }
      catch (e) {
        /* لو حصل أي خطأ في التطبيق، نرجّع الحالة زي ما كانت قبل الدمج */
        try {
          var A0 = app();
          if (A0 && A0.apply && m.dedupeBackup) A0.apply({ entries: m.dedupeBackup.entries, folders: m.dedupeBackup.folders });
        } catch (x) {}
        st.busy = false; paint();
        return { ok: false, reason: 'apply-failed' };
      }
      wr(K.tomb, m.tomb || {});
      wr(K.base, m.base || {});
      wr(K.last, nowMs());
      var prevMeta = rd(K.meta, {}) || {};
      wr(K.meta, {
        at: nowMs(),
        counts: { notes: m.notes.length, folders: m.folders.length, removed: m.removed.length },
        conflicts: m.conflicts, copies: m.copies || 0, queue: 0,
        totalConflicts: (prevMeta.totalConflicts || 0) + (m.conflicts || 0),
        totalCopies: (prevMeta.totalCopies || 0) + (m.copies || 0),
        totalSyncs: (prevMeta.totalSyncs || 0) + 1
      });
      clearQueue();
      st.busy = false; st.busySince = 0; st.retry = 0; st.slow = false; st.dirty = false; lastSyncAt = nowMs(); st.quietUntil = nowMs() + 1500;
      if (!st.pushError) { st.pushFailed = 0; }
      paint();
      try { startLive(); } catch (e) {}
      if (st.again) { st.again = false; scheduleSync(400); }
      try {
        cleanupImages(tp, m.notes).catch(function () {});
        pullImages().then(function () { return syncImages(); }).catch(function () {});
      } catch (e) {}
      return { ok: true, notes: m.notes.length, folders: m.folders.length, removed: m.removed.length, conflicts: m.conflicts, copies: m.copies || 0 };
    }).catch(function (e) {
      st.busy = false; st.busySince = 0; clearQueue(); paint();
      var why2 = String((e && (e.code || e.message)) || e);
      if (why2 === 'timeout') { st.slow = true; st.pushError = 'timeout'; }
      else if (why2 !== 'busy' && why2 !== 'offline' && why2 !== 'signed-out') st.pushError = why2;
      st.lastError = why2 + ((e && e.tag) ? ' · ' + e.tag : '');
      st.lastErrorAt = nowMs();
      /* فشل مؤقت: بنعيد لوحدنا في الخلفية، ومفيش أي رسالة للمستخدم */
      if (why2 !== 'signed-out' && why2 !== 'not-configured') {
        st.retry = (st.retry || 0) + 1;
        scheduleSync(Math.min(60000, 3000 * Math.pow(2, st.retry - 1)));
      }
      return { ok: false, reason: why2 };
    });
  }

  /* ---------------- الحساب ---------------- */
  function adoptUser(u) {
    if (u && u.uid) {
      if (!st.user || st.user.uid !== u.uid) { st.user = u; wr(K.user, u); liveUid = ''; paint(); }
      else st.user = u;
      setTimeout(startLive, 300);
    } else if (st.user) {
      st.user = null; wr(K.user, null); paint();
    }
  }
  function signIn() {
    var tp = transport();
    if (!tp) return Promise.resolve({ ok: false, reason: why() || 'not-configured' });
    return Promise.resolve(tp.signIn()).then(function (u) {
      if (u && u.uid) { st.user = u; wr(K.user, u); paint(); }
      return syncNow({});
    }).then(function (r) { return { ok: true, sync: r }; })
      .catch(function (e) {
        paint();
        return { ok: false, reason: String((e && e.message) || e), code: (e && e.code) || '' };
      });
  }
  function signOut() {
    var tp = transport();
    return Promise.resolve(tp && tp.signOut ? tp.signOut() : null).then(function () {
      st.user = null; wr(K.user, null); paint();
      return { ok: true };
    });
  }
  function restoreUser() {
    var u = rd(K.user, null);
    if (u && u.uid) st.user = u;
  }

  /* ---------------- الواجهة ---------------- */
  function fmtWhen(ts) {
    if (!ts) return 'لسه ما زامنتش';
    try {
      var d = new Date(ts);
      var hh = d.getHours(), mm = d.getMinutes();
      var ap = hh < 12 ? 'ص' : 'م';
      var h12 = hh % 12; if (!h12) h12 = 12;
      return (d.getDate()) + '/' + (d.getMonth() + 1) + ' · ' + h12 + ':' + (mm < 10 ? '0' + mm : mm) + ' ' + ap;
    } catch (e) { return ''; }
  }
  function fmtAgo(ts) {
    if (!ts) return 'لسه ما اتزامنش';
    var d = nowMs() - ts;
    if (d < 0) return fmtWhen(ts);
    if (d < 45000) return 'دلوقتي';
    var mins = Math.round(d / 60000);
    if (mins < 60) return 'قبل ' + arNum(mins) + (mins === 1 ? ' دقيقة' : ' دقايق');
    var hrs = Math.round(mins / 60);
    if (hrs < 6) return 'قبل ' + arNum(hrs) + (hrs === 1 ? ' ساعة' : ' ساعات');
    return fmtWhen(ts);
  }
  function imgInfo() {
    var a = app(), n = 0, up = 0;
    try {
      var keys = imageKeys((a && a.snapshot ? a.snapshot().entries : []) || []);
      var done = rd(K.imgs, {}) || {};
      n = keys.length;
      up = keys.filter(function (k) { return !!done[k]; }).length;
    } catch (e) {}
    return { n: n, up: up };
  }
  var appBuild = '';
  function readBuild() {
    try {
      if (!window.caches || !caches.keys) return;
      caches.keys().then(function (ks) {
        var mine = (ks || []).filter(function (k) { return k.indexOf('sawanih-shell-') === 0; })[0];
        if (mine) { appBuild = mine.replace('sawanih-shell-', '').slice(0, 7); paint(); }
      }).catch(function () {});
    } catch (e) {}
  }
  function verLine() {
    var v = (window.APP_VER || '') || '';
    return (v ? 'الإصدار ' + v : 'الإصدار —') + (appBuild ? ' · ' + appBuild : '');
  }
  function stateText() {
    var q = queueLen(), pending = pendingDeleteIds().length, busy = q + pending;
    if (!st.user && !OPT.mock) return 'مفيش حساب';
    if (st.pushError === 'timeout') return 'الشبكة بطيئة — بنحاول تاني بهدوء';
    if (st.pushError) return 'السيرفر رفض — ' + st.pushError;
    if (!st.online) return 'مفيش نت — هتتزامن أول ما يرجع';
    if (st.busy) return 'بيحدّث…';
    if (busy) return 'فيه ' + arNum(busy) + ' لسه بترفع';
    if (st.dirty) return 'لسه بيترفع';
    return 'متزامن';
  }
  function imgRowText() {
    if (!imagesOn()) return 'مقفولة';
    var inf = imgInfo();
    if (IMG.busy) return 'بيترفع ' + arNum(inf.up) + ' من ' + arNum(inf.n);
    if (!inf.n) return 'مفيش صور';
    if (inf.up >= inf.n) return arNum(inf.n) + (inf.n === 1 ? ' صورة متزامنة' : ' صور متزامنة');
    return arNum(inf.n - inf.up) + ' من ' + arNum(inf.n) + ' لسه بترفع';
  }
  function paint() {
    try { paintVerify(); } catch (e) {}
    var box = document.getElementById('syncBox');
    if (!box) return;
    var last = rd(K.last, 0), meta = rd(K.meta, {}) || {};
    var q = queueLen();
    var sig = JSON.stringify([configured(), !!OPT.mock, st.user && st.user.uid, st.busy, last, meta.totalConflicts || 0, q, st.online, !!window.SawanihFirebase, IMG.busy, IMG.done, IMG.total, imagesOn()]);
    if (box.__sig === sig && box.childNodes.length) return;
    box.__sig = sig;
    var head = '';
    if (!OPT.mock && configured() && !window.SawanihFirebase) {
      head = '<div class="sync-note">مكتبة جوجل لسه ما اتحمّلتش. افتح التطبيق والنت شغال مرة واحدة.</div>';
    } else if (!OPT.mock && configured() && !st.user) {
      head = '<div class="sync-note">ادخل بحسابك (إيميل وباسورد) عشان خواطرك تتزامن بين أجهزتك. من غير حساب، كل حاجة بتفضل على الجهاز ده زي ما هي.</div>';
    }
    if (OPT.mock) {
      head = '<div class="sync-note">وضع تجربة محلي: المزامنة بتشتغل على الجهاز نفسه عشان نتأكد إن الدمج شغال. مفيش أي اتصال بجوجل.</div>';
    } else if (!configured()) {
      head = '<div class="sync-note">المزامنة لسه مش مفعّلة — محتاجة مفتاح Firebase في <b>firebase-config.js</b>. كل حاجة شغالة على الجهاز زي ما هي.</div>';
    }
    var acc;
    if (st.user) {
      acc = '<div class="sync-acc">' +
        '<div class="sync-av">' + (st.user.picture ? '<img src="' + st.user.picture + '" alt="">' : '<span>' + String(st.user.name || st.user.email || '؟').trim().slice(0, 1) + '</span>') + '</div>' +
        '<div class="sync-who"><b>' + (st.user.name || st.user.email || 'حساب') + '</b><i>' + (st.user.email || '') + '' + '</i></div>' +
        '</div>';
    } else {
      acc = '<button class="set-row sync-in" id="syncIn" type="button"><span class="sr-l">دخول أو حساب جديد</span><span class="sr-r">‹</span></button>';
    }
    box.innerHTML = head + acc +
      '<button class="set-row" id="syncNowRow" type="button"><span class="sr-l">آخر تحديث</span><span class="sr-r">' + (st.busy ? 'بيحدّث…' : fmtAgo(last)) + '</span></button>' +
      '<button class="set-row" id="syncStateRow" type="button"><span class="sr-l">المزامنة</span><span class="sr-r">' + stateText() + '</span></button>' +
      '<button class="set-row" id="syncImgRow" type="button"><span class="sr-l">الصور</span><span class="sr-r">' + imgRowText() + '</span></button>' +
      '<button class="set-row" id="syncBackupRow" type="button"><span class="sr-l">نسخة احتياطية</span><span class="sr-r">تنزيل JSON</span></button>' +
      (st.user ? '<button class="set-row" id="syncOut" type="button"><span class="sr-l">خروج من الحساب</span><span class="sr-r">‹</span></button>' : '') +
      '<div class="set-row sync-st"><span class="sr-l">الإصدار</span><span class="sr-r">' + verLine() + '</span></div>' +
      '<button class="set-row" id="syncCopyRow" type="button"><span class="sr-l">انسخ تفاصيل المزامنة</span><span class="sr-r">‹</span></button>';
    var b = document.getElementById('syncIn');
    if (b) b.onclick = function () { authSheet('in'); };
    var gBtn = document.getElementById('syncGoogle');
    if (gBtn) gBtn.onclick = function () { signIn(); };
    var n = document.getElementById('syncNowRow');
    if (n) n.onclick = function () { if (!st.user && !OPT.mock) { var A0 = app(); if (A0 && A0.toast) A0.toast('ادخل بحسابك الأول'); return; } syncNow({}); };
    var s = document.getElementById('syncStateRow');
    if (s) s.onclick = statusSheet;
    var ir = document.getElementById('syncImgRow');
    if (ir) ir.onclick = function () {
      if (!imagesOn()) { setImagesOn(true); syncImages(); return; }
      syncImages().then(function (r) {
        var A = app();
        if (A && A.toast) A.toast(IMG.msg ? IMG.msg : (r && r.uploaded ? ('اترفع ' + arNum(r.uploaded) + ' صورة') : 'كل الصور متزامنة'));
      });
    };
    var cp = document.getElementById('syncCopyRow');
    if (cp) cp.onclick = function () { copyDiag(); };
    var bk = document.getElementById('syncBackupRow');
    if (bk) bk.onclick = function () { downloadBackup(); };
    var o = document.getElementById('syncOut');
    if (o) o.onclick = function () { signOut(); };
    paintVerify();
  }
  function diagText() {
    var inf = imgInfo();
    var d = {
      app: (window.APP_VER || ''), build: appBuild,
      online: st.online, busy: st.busy, slow: !!st.slow,
      last: rd(K.last, 0) ? new Date(rd(K.last, 0)).toISOString() : '',
      attempts: st.attempts || 0, lastError: st.lastError || '', lastErrorAt: st.lastErrorAt || 0,
      retry: st.retry || 0, queue: queueLen(), pendingDel: pendingDeleteIds().length, dirty: !!st.dirty,
      notes: (rd(K.meta, {}) || {}).counts || null, images: inf, pushError: st.pushError || '', pushFailed: st.pushFailed || 0,
      user: st.user ? (st.user.email || '') : '', uid: st.user ? st.user.uid : ''
    };
    return JSON.stringify(d);
  }
  function copyDiag() {
    var txt = diagText();
    var done = function () { var A = app(); if (A && A.toast) A.toast('اتنسخت تفاصيل المزامنة'); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).then(done).catch(function () { fallback(); }); return; }
    } catch (e) {}
    fallback();
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        document.execCommand('copy'); ta.remove(); done();
      } catch (e) { var A = app(); if (A && A.toast) A.toast(txt.slice(0, 120)); }
    }
  }
  function statusSheet() {
    var last = rd(K.last, 0), q = queueLen(), pending = pendingDeleteIds().length;
    var busy = q + pending;
    var stateLine = stateText();
    if (!st.user && !OPT.mock) stateLine = 'مش داخل بحساب — كل حاجة على الجهاز ده بس';
    var rows = [
      ['آخر تحديث', fmtAgo(last)],
      ['الوضع', stateLine],
      ['الحساب', st.user ? (st.user.email || '') : 'مفيش حساب'],
      ['الإصدار', verLine()]
    ];
    var html = rows.map(function (r) {
      return '<div class="set-row sync-st"><span class="sr-l">' + r[0] + '</span><span class="sr-r">' + r[1] + '</span></div>';
    }).join('');
    var A = app();
    if (!A || !A.openSheet) return;
    A.openSheet(A.sheetHead('المزامنة', 'خواطرك محفوظة على جهازك، وبتتحدّث في الخلفية لوحدها.') + html +
      '<div class="sheet-actions"><button class="btn" id="syncStNow" type="button">حدّث دلوقتي</button>' +
      '<button class="btn ghost" id="syncStClose" type="button">تمام</button></div>',
      function (sh) {
        var b = sh.querySelector('#syncStClose'); if (b) b.onclick = function () { A.closeSheet(); };
        var g = sh.querySelector('#syncStNow'); if (g) g.onclick = function () { syncNow({}).then(function () { try { A.closeSheet(); } catch (e) {} }); };
      });
  }
  function mount(box) {
    if (!box) return;
    box.setAttribute('id', 'syncBox');
    paint();
  }

  /* ---------------- الحذف: تراجع قصير + تنظيف الصور ---------------- */
  var DEL = {};   /* id -> {entry, timer} */
  var lastEntries = null;
  function noteKeys(note) { return imageKeys([note]); }
  function snapshotEntries() {
    var a = app();
    if (!a) return null;
    try { return a.snapshot().entries || []; } catch (e) { return null; }
  }
  function trackRemovals() {
    if (st.applying) return;
    var cur = snapshotEntries();
    if (!cur) return;
    var curIds = {};
    cur.forEach(function (e) { curIds[e.id] = 1; });
    if (lastEntries) {
      lastEntries.forEach(function (e) {
        if (!curIds[e.id] && !DEL[e.id]) startPending(e);
      });
    }
    lastEntries = cur;
  }
  function startPending(entry) {
    if (!entry || !entry.id) return;
    var id = entry.id;
    /* علّم عليه كتم محلي على طول عشان أي مزامنة في النص ما ترجّعوش */
    var tomb = rd(K.tomb, {}) || {};
    tomb[id] = nowMs();
    wr(K.tomb, tomb);
    var keys = noteKeys(entry);
    var cand = rd(K.del, {}) || {};
    keys.forEach(function (k) { cand[k] = 1; });
    wr(K.del, cand);
    DEL[id] = { entry: entry, at: nowMs(), timer: setTimeout(function () { commitDelete(id); }, 7000) };
    var A = app();
    if (A && A.toastAction) {
      A.toastAction('اتمسحت خاطرة', 'تراجع', function () { undoDelete(id); });
    }
    paint();
  }
  function undoDelete(id) {
    var d = DEL[id];
    if (!d) return;
    clearTimeout(d.timer);
    delete DEL[id];
    var tomb = rd(K.tomb, {}) || {};
    delete tomb[id];
    wr(K.tomb, tomb);
    var cand = rd(K.del, {}) || {};
    noteKeys(d.entry).forEach(function (k) { delete cand[k]; });
    wr(K.del, cand);
    var a = app();
    if (a && a.apply) {
      var snap = a.snapshot();
      var entries = (snap.entries || []).slice();
      if (!entries.some(function (e) { return e.id === id; })) entries.push(d.entry);
      a.apply({ entries: entries });
    }
    lastEntries = snapshotEntries();
    var A = app();
    if (A && A.toast) A.toast('رجعت الخاطرة');
    paint();
  }
  function commitDelete(id) {
    var d = DEL[id];
    if (!d) return;
    clearTimeout(d.timer);
    delete DEL[id];
    var tomb = rd(K.tomb, {}) || {};
    tomb[id] = nowMs();
    wr(K.tomb, tomb);
    lastEntries = snapshotEntries();
    paint();
    if (st.user || OPT.mock) syncNow({});
  }
  function pendingDeleteIds() { return Object.keys(DEL); }

  /* تنظيف صور الخواطر الممسوحة اللي مفيش خاطرة تانية بتشاور عليها */
  function cleanupImages(tp, liveNotes) {
    var cand = rd(K.del, {}) || {};
    var keys = Object.keys(cand);
    if (!keys.length) return Promise.resolve(0);
    var live = {};
    imageKeys(liveNotes).forEach(function (k) { live[k] = 1; });
    var todo = keys.filter(function (k) { return !live[k]; });
    if (!todo.length) { wr(K.del, {}); return Promise.resolve(0); }
    var chain = Promise.resolve(), n = 0;
    todo.forEach(function (k) {
      chain = chain.then(function () {
        return Promise.resolve(tp.delImage ? tp.delImage(k) : null).then(function () {
          delete cand[k];
          var done = rd(K.imgs, {}) || {};
          delete done[k];
          wr(K.imgs, done);
          wr(K.del, cand);
          n++;
        }).catch(function () {});
      });
    });
    return chain.then(function () { return n; });
  }

  /* ---------------- الصور: ضغط ورفع تدريجي على Firestore ---------------- */
  var IMG = { total: 0, done: 0, failed: 0, busy: false, msg: '' };
  function imagesOn() {
    if (OPT.images === false) return false;
    try { return localStorage.getItem('sawanih.sync.imgOff') !== '1'; } catch (e) { return true; }
  }
  function setImagesOn(v) { try { localStorage.setItem('sawanih.sync.imgOff', v ? '0' : '1'); } catch (e) {} paint(); }
  function b64ToBlob(pack) {
    try {
      var bin = atob(pack.data || '');
      var u8 = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      return new Blob([u8], { type: pack.mime || 'image/jpeg' });
    } catch (e) { return null; }
  }
  function compressImage(blob, cb) {
    var url = URL.createObjectURL(blob);
    var im = new Image();
    im.onload = function () {
      var W = im.naturalWidth || 0, H = im.naturalHeight || 0;
      if (!W || !H) { URL.revokeObjectURL(url); cb(null); return; }
      var cv = document.createElement('canvas');
      var g = cv.getContext('2d');
      var start = Math.min(1, 1200 / Math.max(W, H));
      function step(scale, q) {
        cv.width = Math.max(1, Math.round(W * scale));
        cv.height = Math.max(1, Math.round(H * scale));
        g = cv.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
        g.drawImage(im, 0, 0, cv.width, cv.height);
        var data = '';
        try { data = cv.toDataURL('image/jpeg', q); } catch (e) { data = ''; }
        if (!data) { URL.revokeObjectURL(url); cb(null); return; }
        var bytes = Math.round((data.length - data.indexOf(',') - 1) * 3 / 4);
        if (bytes > 250 * 1024 && (q > 0.5 || scale > 0.45)) {
          if (q > 0.55) return step(scale, Math.max(0.5, q - 0.12));
          return step(scale * 0.82, 0.6);
        }
        URL.revokeObjectURL(url);
        cb({ data: data.slice(data.indexOf(',') + 1), mime: 'image/jpeg', w: cv.width, h: cv.height, size: bytes });
      }
      step(start, 0.72);
    };
    im.onerror = function () { URL.revokeObjectURL(url); cb(null); };
    im.src = url;
  }
  function imageKeys(notes) {
    var out = {};
    (notes || []).forEach(function (n) {
      var bl = (n && n.blocks) || [];
      var html = '';
      for (var i = 0; i < bl.length; i++) { if (bl[i] && bl[i].v) html += bl[i].v; }
      var re = /data-key="([^"]+)"/g, m;
      while ((m = re.exec(html))) out[m[1]] = 1;
    });
    return Object.keys(out);
  }
  function syncImages() {
    if (!imagesOn()) return Promise.resolve({ ok: false, reason: 'off' });
    var tp = transport(), a = app();
    if (!tp || !tp.putImage || !a || !a.getBlob) return Promise.resolve({ ok: false, reason: 'no-transport' });
    if (!st.user && !OPT.mock) return Promise.resolve({ ok: false, reason: 'signed-out' });
    if (!st.online) return Promise.resolve({ ok: false, reason: 'offline' });
    if (IMG.busy) return Promise.resolve({ ok: false, reason: 'busy' });
    var snap = a.snapshot();
    var keys = imageKeys(snap.entries);
    var done = rd(K.imgs, {}) || {};
    var todo = keys.filter(function (k) { return !done[k]; });
    IMG.total = keys.length; IMG.done = keys.length - todo.length; IMG.failed = 0;
    IMG.busy = true; IMG.msg = '';
    paint();
    var chain = Promise.resolve(), up = 0, fail = 0;
    todo.forEach(function (key) {
      chain = chain.then(function () {
        return Promise.resolve(a.getBlob(key)).then(function (blob) {
          if (!blob) { fail++; IMG.failed = fail; paint(); return; }
          return new Promise(function (res) {
            compressImage(blob, function (pack) {
              if (!pack) { fail++; IMG.failed = fail; paint(); res(); return; }
              Promise.resolve(tp.putImage(key, pack)).then(function () {
                done[key] = 1; wr(K.imgs, done); up++; IMG.done = IMG.total - todo.length + up; paint(); res();
              }).catch(function (e) {
                var c = (e && e.code) || '';
                fail++; IMG.failed = fail;
                IMG.msg = (c === 'resource-exhausted') ? 'الحصة اليومية للصور خلصت — هتترفع بعدين' : 'الرفع وقف — هنعيد المحاولة بعدين';
                paint(); res();
              });
            });
          });
        });
      }).catch(function () { fail++; IMG.failed = fail; paint(); });
    });
    return chain.then(function () {
      IMG.busy = false; paint();
      return { ok: true, total: IMG.total, uploaded: up, failed: fail, msg: IMG.msg };
    });
  }
  function pullImages() {
    if (!imagesOn()) return Promise.resolve({ ok: false, reason: 'off' });
    var tp = transport(), a = app();
    if (!tp || !tp.listImages || !a || !a.putBlob) return Promise.resolve({ ok: false, reason: 'no-transport' });
    if (!st.user && !OPT.mock) return Promise.resolve({ ok: false, reason: 'signed-out' });
    var done = rd(K.imgs, {}) || {};
    return Promise.resolve(tp.listImages()).then(function (ids) {
      var chain = Promise.resolve(), got = 0;
      (ids || []).forEach(function (id) {
        chain = chain.then(function () {
          return Promise.resolve(a.getBlob(id)).then(function (b) {
            if (b) { done[id] = 1; return; }
            return Promise.resolve(tp.getImage(id)).then(function (pack) {
              if (!pack) return;
              var blob = b64ToBlob(pack);
              if (!blob) return;
              return Promise.resolve(a.putBlob(id, blob)).then(function () { done[id] = 1; got++; });
            });
          }).catch(function () {});
        });
      });
      return chain.then(function () {
        wr(K.imgs, done);
        if (got) { try { if (a.hydrate) a.hydrate(); } catch (e) {} }
        return { ok: true, downloaded: got, remote: (ids || []).length };
      });
    }).catch(function (e) { return { ok: false, reason: String((e && e.message) || e) }; });
  }

  /* ---------------- الدخول بالإيميل والباسورد ---------------- */
  var AUTH_MSG = {
    'auth/email-already-in-use': 'الإيميل ده متسجل قبل كده — جرّب تدخل',
    'auth/invalid-email': 'الإيميل مش مكتوب صح',
    'auth/weak-password': 'الباسورد ضعيف — خليه ٦ حروف أو أكتر',
    'auth/wrong-password': 'الباسورد غلط',
    'auth/invalid-credential': 'الإيميل أو الباسورد غلط',
    'auth/invalid-login-credentials': 'الإيميل أو الباسورد غلط',
    'auth/user-not-found': 'مفيش حساب بالإيميل ده',
    'auth/too-many-requests': 'محاولات كتير — استنى شوية وجرّب تاني',
    'auth/network-request-failed': 'النت مش شغال — جرّب تاني',
    'auth/operation-not-allowed': 'الدخول بالإيميل لسه مش مفعّل في المشروع',
    'auth/missing-password': 'اكتب الباسورد',
    'auth/requires-recent-login': 'لازم تدخل تاني الأول'
  };
  function authMsg(e) {
    var c = (e && e.code) || '';
    return AUTH_MSG[c] || 'حصلت مشكلة — جرّب تاني';
  }
  function validEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '').trim()); }

  function authSheet(mode) {
    var A = app(); if (!A || !A.openSheet) return;
    mode = mode || 'in';
    var isUp = mode === 'up', isReset = mode === 'reset';
    var title = isReset ? 'نسيت الباسورد' : (isUp ? 'حساب جديد' : 'دخول');
    var sub = isReset ? 'اكتب إيميلك وهنبعتلك رابط تعمل بيه باسورد جديد.'
      : (isUp ? 'إيميل وباسورد بس — خواطرك تفضل معاك على كل أجهزتك.' : 'ادخل عشان خواطرك تتزامن بين أجهزتك.');
    var html = A.sheetHead(title, sub) +
      '<div class="auth-form">' +
      '<label class="auth-l" for="auEmail">الإيميل</label>' +
      '<input class="auth-in" id="auEmail" type="email" inputmode="email" dir="ltr" autocomplete="email" placeholder="name@example.com" spellcheck="false">' +
      '<div class="auth-err" id="auEmailErr"></div>' +
      (isReset ? '' :
        '<label class="auth-l" for="auPass">الباسورد</label>' +
        '<input class="auth-in" id="auPass" type="password" dir="ltr" autocomplete="' + (isUp ? 'new-password' : 'current-password') + '" placeholder="٦ حروف على الأقل">' +
        '<div class="auth-err" id="auPassErr"></div>') +
      (isUp ?
        '<label class="auth-l" for="auPass2">تأكيد الباسورد</label>' +
        '<input class="auth-in" id="auPass2" type="password" dir="ltr" autocomplete="new-password" placeholder="اكتبه تاني">' +
        '<div class="auth-err" id="auPass2Err"></div>' : '') +
      '<div class="auth-err" id="auAllErr"></div>' +
      '<button class="btn" id="auGo" type="button">' + (isReset ? 'ابعت رابط إعادة التعيين' : (isUp ? 'اعمل حساب' : 'دخول')) + '</button>' +
      '<div class="auth-links">' +
      (isReset
        ? '<button class="auth-link" id="auToIn" type="button">رجوع للدخول</button>'
        : (isUp
          ? '<button class="auth-link" id="auToIn" type="button">عندي حساب — دخول</button>'
          : '<button class="auth-link" id="auToUp" type="button">مفيش حساب؟ اعمل واحد</button><button class="auth-link" id="auForgot" type="button">نسيت الباسورد</button>')) +
      '</div>' +
      (isReset ? '' :
        '<button class="auth-link auth-more" id="auMore" type="button">طرق تانية للدخول</button>' +
        '<div id="auGoogle" hidden><button class="btn ghost" id="auGoogleBtn" type="button">الدخول بحساب جوجل</button>' +
        '<div class="auth-note">جوجل بيشتغل في المتصفح بس — جوه التطبيق استخدم الإيميل.</div></div>') +
      '</div>';

    A.openSheet(html, function (sh) {
      var em = sh.querySelector('#auEmail'), pw = sh.querySelector('#auPass'), pw2 = sh.querySelector('#auPass2');
      var eErr = sh.querySelector('#auEmailErr'), pErr = sh.querySelector('#auPassErr'),
        p2Err = sh.querySelector('#auPass2Err'), allErr = sh.querySelector('#auAllErr');
      var go = sh.querySelector('#auGo');
      function clearErr() { [eErr, pErr, p2Err, allErr].forEach(function (x) { if (x) x.textContent = ''; }); }
      function setErr(el, msg) { if (el) el.textContent = msg; }
      /* الكيبورد ما يغطّيش الحقل */
      [em, pw, pw2].forEach(function (inp) {
        if (!inp) return;
        inp.addEventListener('focus', function () {
          setTimeout(function () { try { inp.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {} }, 260);
        });
        inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); go.click(); } });
        inp.addEventListener('input', function () { clearErr(); });
      });
      var more = sh.querySelector('#auMore'), gwrap = sh.querySelector('#auGoogle');
      if (more) more.onclick = function () { gwrap.hidden = !gwrap.hidden; };
      var gb = sh.querySelector('#auGoogleBtn');
      if (gb) gb.onclick = function () { signIn(); };
      var toIn = sh.querySelector('#auToIn'); if (toIn) toIn.onclick = function () { authSheet('in'); };
      var toUp = sh.querySelector('#auToUp'); if (toUp) toUp.onclick = function () { authSheet('up'); };
      var fg = sh.querySelector('#auForgot'); if (fg) fg.onclick = function () { authSheet('reset'); };

      go.onclick = function () {
        clearErr();
        var email = (em.value || '').trim();
        var pass = pw ? pw.value || '' : '';
        var ok = true;
        if (!validEmail(email)) { setErr(eErr, 'اكتب إيميل صح، مثال: name@example.com'); ok = false; }
        if (!isReset) {
          if (pass.length < 6) { setErr(pErr, 'الباسورد ٦ حروف على الأقل'); ok = false; }
          if (isUp && pw2 && pw2.value !== pass) { setErr(p2Err, 'الباسورد مش زي بعضه'); ok = false; }
        }
        if (!ok) return;
        var tp = transport();
        if (!tp || !tp.emailSignIn) { setErr(allErr, 'المزامنة مش جاهزة على الجهاز ده'); return; }
        go.disabled = true;
        var label = go.textContent;
        go.textContent = isReset ? 'بيبعت…' : (isUp ? 'بيعمل الحساب…' : 'بيدخل…');
        var pr = isReset ? tp.resetPassword(email) : (isUp ? tp.emailSignUp(email, pass) : tp.emailSignIn(email, pass));
        Promise.resolve(pr).then(function (u) {
          go.disabled = false; go.textContent = label;
          if (isReset) {
            A.closeSheet();
            var A2 = app(); if (A2 && A2.toast) A2.toast('بعتنالك رابط على ' + email + ' — بص على الإيميل (والسبام)');
            return;
          }
          if (u && u.uid) { adoptUser(u); }
          A.closeSheet();
          var A3 = app();
          if (A3 && A3.toast) A3.toast(isUp ? 'اتعمل الحساب — بص على إيميلك تأكده' : 'أهلاً بيك');
          syncNow({});
        }).catch(function (e) {
          go.disabled = false; go.textContent = label;
          var c = (e && e.code) || '';
          var m = authMsg(e);
          if (c === 'auth/email-already-in-use' || c === 'auth/invalid-email' || c === 'auth/user-not-found') setErr(eErr, m);
          else if (c === 'auth/weak-password' || c === 'auth/wrong-password' || c === 'auth/invalid-credential' || c === 'auth/invalid-login-credentials' || c === 'auth/missing-password') setErr(pErr, m);
          else setErr(allErr, m);
        });
      };
      setTimeout(function () { try { em.focus(); } catch (e) {} }, 320);
    });
  }

  var verifySentAt = 0;
  function resendVerify() {
    var tp = transport();
    if (!tp || !tp.resendVerify) return Promise.resolve(false);
    /* ما نبعتش مرتين ورا بعض — جوجل بترفض الإرسال المتكرر */
    if (nowMs() - verifySentAt < 60000) return Promise.resolve(false);
    verifySentAt = nowMs();
    return Promise.resolve(tp.resendVerify()).then(function () {
      var A = app(); if (A && A.toast) A.toast('بعتنالك رابط على إيميلك');
      return true;
    }).catch(function () {
      verifySentAt = 0;
      return false;
    });
  }
  function ensureVerifyBar() {
    var scr = document.getElementById('s-write');
    if (!scr) return null;
    var b = document.getElementById('verifyBar');
    if (!b) {
      b = document.createElement('div');
      b.id = 'verifyBar';
      b.className = 'verify-bar';
      b.hidden = true;
      b.innerHTML = '<span>تحب نبعتلك رابط تأكيد الإيميل؟</span><button type="button" id="verifyResend">ابعت الرابط</button><button type="button" id="verifyLater">بعدين</button>';
      var top = scr.querySelector('.top');
      if (top && top.nextSibling) scr.insertBefore(b, top.nextSibling); else scr.insertBefore(b, scr.firstChild);
      var btn = b.querySelector('#verifyResend');
      if (btn) btn.onclick = function (e) { e.stopPropagation(); resendVerify(); };
      var ltr = b.querySelector('#verifyLater');
      if (ltr) ltr.onclick = function (e) {
        e.stopPropagation();
        try { wr('sawanih.verifyLater', (st.user && st.user.uid) || 'x'); } catch (x) {}
        b.hidden = true;
      };
    }
    return b;
  }
  function paintVerify() {
    var b = ensureVerifyBar();
    if (!b) return;
    var skipped = '';
    try { skipped = rd('sawanih.verifyLater', '') || ''; } catch (e) {}
    var need = !!(st.user && st.user.verified === false) && skipped !== ((st.user && st.user.uid) || 'x');
    b.hidden = !need;
  }

  /* ---------------- التهيئة ---------------- */
  function init() {
    if (!enabled()) return;
    restoreUser();
    setTimeout(startLive, 1200);
    if (typeof window.addEventListener === 'function') {
      window.addEventListener('online', function () { st.online = true; paint(); if (st.user) syncNow({}); });
      window.addEventListener('offline', function () { st.online = false; paint(); });
      document.addEventListener('sawanih:changed', function (ev) {
        if (st.applying) return;
        var id = (ev && ev.detail && ev.detail.id) || '*';
        enqueue(id);
        try { trackRemovals(); } catch (e) {}
        paint();
        /* أي تعديل بيطلع للسحابة على طول (بعد وقفة قصيرة عشان ما نبعتش مع كل حرف).
           بنسكت شوية بعد أي مزامنة عشان الحفظ اللي بيجي منها إحنا ما نعتبرهوش تعديل جديد. */
        st.dirty = true;
        var wait = nowMs() > (st.quietUntil || 0) ? 800 : ((st.quietUntil - nowMs()) + 400);
        scheduleSync(wait);
      });
      /* رجوع للتطبيق أو فتحه = اسحب الجديد فورًا */
      var wake = function () {
        if (document.visibilityState && document.visibilityState !== 'visible') return;
        if (!st.user && !OPT.mock) return;
        if (nowMs() - lastSyncAt < 1500) return;
        syncNow({});
      };
      document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') wake(); });
      window.addEventListener('focus', wake);
      window.addEventListener('pageshow', wake);
      /* شبكة أمان: كل دقيقة لو الشاشة مفتوحة */
      setInterval(function () { if (!document.visibilityState || document.visibilityState === 'visible') wake(); }, 60000);
      setInterval(function () { if (!document.visibilityState || document.visibilityState === 'visible') paint(); }, 30000);
      readBuild();
    }
    lastEntries = snapshotEntries();
    /* مزامنة تلقائية عند الفتح لو الحساب مسجل */
    if (OPT.auto !== false && st.user && st.online && transport()) setTimeout(function () { syncNow({}); }, 2500);
    paint();
  }

  window.SawanihSync = {
    init: init, mount: mount, paint: paint, signIn: signIn, signOut: signOut, adoptUser: adoptUser,
    syncNow: syncNow, statusSheet: statusSheet, backupNow: backupNow, downloadBackup: downloadBackup,
    enqueue: enqueue, queueLen: queueLen, authSheet: authSheet, resendVerify: resendVerify,
    syncImages: syncImages, pullImages: pullImages, setImagesOn: setImagesOn,
    undoDelete: undoDelete, diag: diagText, restoreDedupe: restoreDedupe, dedupe: function () { return dedupeNotes(snapshotEntries() || [], rd(K.tomb, {}) || {}); }, pendingDeletes: pendingDeleteIds, imageState: function () { return { on: imagesOn(), busy: IMG.busy, total: IMG.total, done: IMG.done, failed: IMG.failed, msg: IMG.msg }; },
    configured: configured, state: function () { return { user: st.user, online: st.online, busy: st.busy, busySince: st.busySince || 0, slow: !!st.slow, dirty: !!st.dirty, queue: queueLen(), last: rd(K.last, 0), meta: rd(K.meta, {}) }; },
    /* للاختبار */
    _merge: function (l, r) { return mergeAll(l, r); },
    _reset: function () { [K.queue, K.last, K.backup, K.tomb, K.meta, K.user, K.cloud, K.base, K.fbase, K.pbase, K.imgs, K.del].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} }); }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

(function(){
'use strict';

/* ================= أدوات صغيرة ================= */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
const APP_VER = '3.5';
try{window.APP_VER = APP_VER;}catch(e){}  /* رقم النسخة اللي التطبيق بيقولها — لازم يطابق الـ APK */
const AR = '٠١٢٣٤٥٦٧٨٩';
const ar = n => String(n).replace(/[0-9]/g, d => AR[+d]);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = n => (n < 10 ? '0' + n : '' + n);
const MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const WDAYS = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const dayKey = (d) => { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const startOfDay = (d) => { const x = new Date(d || Date.now()); x.setHours(0, 0, 0, 0); return x; };
const fmtDate = (ts) => { const d = new Date(ts); return ar(d.getDate()) + ' ' + MONTHS[d.getMonth()]; };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const el = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };

const KEY = 'konnasha.v1';
const FONTS = {
  amiri:   { name:'أميري',        css:"'Amiri', serif",                    size:18 },
  aref:    { name:'رقعة',         css:"'Aref Ruqaa', serif",               size:17 },
  reem:    { name:'ريم كوفي',     css:"'Reem Kufi', sans-serif",           size:17 },
  plex:    { name:'بلكس عربي',    css:"'IBM Plex Sans Arabic', sans-serif", size:16.5 },
  garamond:{ name:'لاتيني سيريف', css:"'Cormorant Garamond', Georgia, serif", size:19 },
  inter:   { name:'لاتيني سانس',  css:"'Inter', system-ui, sans-serif",    size:16.5 }
};
const PAGES = [
  { id:'notebook-old',    name:'نوتبوك قديم',  pv:'pv-lines-warm' },
  { id:'notebook-modern', name:'نوتبوك حديث',  pv:'pv-lines' },
  { id:'ruled',           name:'مسطّر',        pv:'pv-lines' },
  { id:'dotted',          name:'منقّط',        pv:'pv-dots' },
  { id:'scientific',      name:'علمي',         pv:'pv-grid' },
  { id:'literary',        name:'أدبي',         pv:'pv-lit' },
  { id:'artist',          name:'لوحة فنان',    pv:'pv-canvas' },
  { id:'plain',           name:'سادة',         pv:'' },
  { id:'custom',          name:'خلفيتي',       pv:'pv-custom' }
];
const COLORS = ['#7C8D6C','#6C7C86','#8A6A4A','#A9875C','#8C7B6B','#6E8C86','#8A8F6E'];

function seed(){return {v:1,settings:{theme:'day',entryFont:'amiri',pageStyle:'notebook-old'},entries:[],noteFolders:[],pins:[]};}
let S;
function load(){try{const o=JSON.parse(localStorage.getItem(KEY));return o && Array.isArray(o.entries) ? {...seed(),...o,settings:{...seed().settings,...o.settings}} : seed();}catch(e){return seed();}}
var saveT = null, saveFail = false, saveWarnT = null;

function saveWarn(err) {
  var bar = $('#saveWarn');
  if (!bar) return;
  var msg = (err && err.name === 'QuotaExceededError')
    ? 'مش قادر أحفظ على الجهاز — المساحة اتملّت، غالبًا من التسجيلات. اللي عملته من دلوقتي معرض يضيع.'
    : 'مش قادر أحفظ دلوقتي. اللي عملته من شوية معرض يضيع.';
  bar.querySelector('.sw-txt').textContent = msg;
  bar.classList.add('on');
  clearTimeout(saveWarnT);
}
var RAFIQ_IMPORTING = false;
function saveNow() {
  const secure = kvSave(); if (secure !== null) return secure;
  /* أثناء استيراد نسخة: مفيش أي حفظ من الحالة القديمة، وإلا بيمسح المستورد */
  if (RAFIQ_IMPORTING) return true;
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
    if (saveFail) { saveFail = false; var bar = $('#saveWarn'); if (bar) bar.classList.remove('on'); }
    try { document.dispatchEvent(new CustomEvent('sawanih:changed', { detail: { id: (ed.entry && ed.entry.id) || '' } })); } catch (e) {}
    return true;
  } catch (e) {
    saveFail = true;
    saveWarn(e);
    return false;
  }
}
function saveSoon() {
  if (saveT) clearTimeout(saveT);
  saveT = setTimeout(function () { saveT = null; saveNow(); }, 400);
}
function saveFlush() {
  if (saveT) { clearTimeout(saveT); saveT = null; }
  return saveNow();
}
function save() { return saveNow(); }

var undoStack = [], redoStack = [];
function undoPush(label) {
  try { undoStack.push({ label: label || '', snap: JSON.stringify(S) }); } catch (e) {}
  if (undoStack.length > 12) undoStack.shift();
  redoStack.length = 0;
  try { kUndoPaint(); } catch (e) {}
}
function redoNow() {
  var u = redoStack.pop();
  if (!u) { toast('مفيش حاجة أقدّمها'); return; }
  try { undoStack.push({ label: u.label, snap: JSON.stringify(S) }); } catch (e) {}
  var id = ed.id;
  S = JSON.parse(u.snap); saveNow(); closeSheet(); renderEntries();
  if (id && S.entries.some(function (x) { return x.id === id; })) openEditor(id);
  else if (ed.entry) { ed.entry = null; closeEditor(); }
  noteSaved('قدّمت ' + (u.label || 'اللي بعده'));
  try { kUndoPaint(); } catch (e) {}
}
function kUndoPaint() {
  var a = document.getElementById('edUndo'), b = document.getElementById('edRedo');
  if (a) { a.classList.toggle('off', !undoStack.length); a.setAttribute('aria-disabled', String(!undoStack.length)); }
  if (b) { b.classList.toggle('off', !redoStack.length); b.setAttribute('aria-disabled', String(!redoStack.length)); }
}
function undoNow(){
  const u=undoStack.pop();if(!u){toast('مفيش حاجة أرجّعها');return;}
  try{redoStack.push({label:u.label,snap:JSON.stringify(S)});if(redoStack.length>12)redoStack.shift();}catch(e){}
  const id=ed.id;S=JSON.parse(u.snap);saveNow();closeSheet();renderEntries();
  if(id&&S.entries.some(x=>x.id===id)) openEditor(id);
  else if(ed.entry){ed.entry=null;closeEditor();}
  noteSaved('رجعت '+(u.label||'اللي قبله'));
  try{kUndoPaint();}catch(e){}
}
/* --- تأكيد هادي إنه اتحفظ --- */
var noteT = null;
function noteSaved(msg, undoable) {
  var n = $('#autoNote');
  if (!n) return;
  n.innerHTML = '<span class="an-txt">' + esc(msg || 'اتحفظ') + '</span>';
  if (undoable) {
    var b = el('button', 'an-undo', 'تراجع');
    b.addEventListener('click', function (e) { e.stopPropagation(); n.classList.remove('on'); undoNow(); });
    n.appendChild(b);
  }
  n.classList.add('on');
  clearTimeout(noteT);
  noteT = setTimeout(function () { n.classList.remove('on'); }, 3200);
}
let toastT = null;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('on'), 2200);
}

function plainOf(html) {
  const d = document.createElement('div');
  d.innerHTML = html || '';
  return (d.textContent || '').replace(/\u00a0/g, ' ').trim();
}
function deriveTitle(entry) {
  let line = '';
  try {
    const bl = (typeof entryBlocks === 'function') ? entryBlocks(entry) : null;
    const first = bl ? bl.filter(function (b) { return b.t === 'text' && b.v; })[0] : null;
    if (first) {
      const d = document.createElement('div');
      d.innerHTML = first.v;
      const par = d.querySelector('p, div, li, h1, h2') || d;
      line = (par.textContent || '').replace(/\s+/g, ' ').trim();
    }
  } catch (e) {}
  if (!line) {
    const p = entry.plain || plainOf(entry.html) || '';
    line = (p.split('\n').map(function (x) { return x.trim(); }).filter(Boolean)[0] || '').trim();
  }
  if (!line) return '';
  return line.length > 64 ? line.slice(0, 64).trim() + '…' : line;
}
/* عنوان الخاطرة: مخزّن لو اتحدد، وإلا بيتشتق مرة واحدة من أول سطر ويثبت */
function entryTitle(entry) {
  if (!entry) return '';
  if (entry.title && entry.title.trim()) return entry.title.trim();
  const d = deriveTitle(entry);
  if (d && !entry.titleAuto) {
    entry.title = d;
    entry.titleAuto = true;
    try { save(); } catch (e) {}
  }
  return d || 'خاطرة بدون عنوان';
}
function titleOf(entry) { return entryTitle(entry); }
function snippetOf(entry) {
  const p = entry.plain || plainOf(entry.html);
  if (!p) return '';
  const lines = p.split('\n').map(x => x.trim()).filter(Boolean);
  let rest = lines.slice(1).join(' ');
  if (!rest) {
    /* خاطرة سطر واحد: نكمّل من بعد العنوان بدل ما الكارت يفضل فاضي */
    const t = String(titleOf(entry) || '').replace(/…$/, '').trim();
    const first = lines[0] || '';
    if (first.length > t.length + 4) rest = first.slice(t.length).trim();
  }
  rest = rest.replace(/\s+/g, ' ').trim();
  return rest.length > 190 ? rest.slice(0, 190).trim() + '…' : rest;
}

function kVisibleCount(){
  try{
    let list=S.entries.filter(e=>!e.trashed&&!e.archived);
    if(typeof kTag!=='undefined'&&kTag){
      if(kTag==='__task') list=list.filter(e=>e.task);
      else list=list.filter(e=>kTagsOf(e).indexOf(kTag)>=0);
    }
    const known=new Set((S.noteFolders||[]).map(f=>f.id));
    const active=typeof writeFolderId!=='undefined'?writeFolderId:'';
    return list.filter(e=>active?e.folderId===active:!known.has(e.folderId)).length;
  }catch(e){ return -1; }
}
function renderEntries() {
  const list = $('#entriesList');
  list.innerHTML = '';
  /* المثبّتة الأول */
  const _ns = (typeof kSetDefaults==='function' ? kSetDefaults().noteSort : 'created') || 'created';
  const entries = renderNoteFolders(S.entries.slice().sort((a, b) => {
    const p = (b.pin?1:0)-(a.pin?1:0);
    if (p) return p;
    if (_ns === 'title') return String(titleOf(a)).localeCompare(String(titleOf(b)), 'ar');
    if (_ns === 'created') return (b.created||0)-(a.created||0);
    return (b.updated||0)-(a.updated||0);
  }));
  if (!entries.length) {
    const hasOtherNotes = S.entries.some(en => !en.archived && !en.trashed);
    const e = el('div', 'empty journal-empty',
      '<svg class="journal-empty-mark" viewBox="0 0 48 48" fill="none" aria-hidden="true"><path d="M10 10h22a4 4 0 0 1 4 4v22H14a4 4 0 0 1-4-4zM15 36v-2a4 4 0 0 1 4-4h17M19 17h10m-10 6h7" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"/><path d="M39 6v8m-4-4h8" stroke="currentColor" stroke-width="1.55" stroke-linecap="round"/></svg>' +
      (writeFolderId
        ? '<span class="em-title">المجلد لسه فاضي</span>ممكن تبدأ بخاطرة هنا.'
        : hasOtherNotes
        ? '<span class="em-title">لسه مفيش خواطر هنا</span>الخواطر اللي من غير مجلد هتلاقيها هنا.'
        : '<span class="em-title">مكان للكلام اللي ييجي على بالك</span>سطر واحد يكفي.'));
    list.appendChild(e);
    return;
  }
  const total=entries.length, CHUNK=20;
  const seq=++renderSeq;
  let i=0;
  const frag=document.createDocumentFragment();
  function chunk(){
    if(seq!==renderSeq) return;           /* رسم أحدث لغى ده */
    const end=Math.min(i+CHUNK,total);
    for(;i<end;i++) frag.appendChild(entryCard(entries[i]));
    list.appendChild(frag);
    if(i<total) scheduleIdle(chunk);
  }
  chunk();
}
let renderSeq=0;
function scheduleIdle(fn){
  try{ if(window.requestIdleCallback) requestIdleCallback(fn,{timeout:140}); else setTimeout(fn,16); }
  catch(e){ setTimeout(fn,16); }
}
function entryCard(en){
  const card = el('div', 'lib-card ec-card');
  card.setAttribute('role', 'button');
  card.tabIndex = 0;
  card.dataset.id = en.id;
  const meta = [];
  const blocks = entryBlocks(en) || [];
  if (en.audio || blocks.some(b => b && b.t === 'voice')) meta.push('تسجيل صوتي');
  if (blocks.some(b => b && b.kind === 'video')) meta.push('فيديو');
  if (blocks.some(b => b && (b.kind === 'photo' || (b.t === 'text' && /<img[\s>]/i.test(b.v || ''))))) meta.push('صورة');
  if (en.hasInk) meta.push('بخطك');
  const preview = snippetOf(en);
  card.innerHTML =
    '<div class="lib-num">' + esc(fmtDate(en.created || en.updated)) + '</div>' +
    '<div class="lib-t" dir="auto">' + esc(titleOf(en)) + '</div>' +
    (preview ? '<div class="ec-snip" dir="auto">' + esc(preview) + '</div>' : '') +
    (meta.length ? '<div class="lib-meta">' + meta.map(m => '<span>' + esc(m) + '</span>').join('<i></i>') + '</div>' : '');
  card.addEventListener('click', () => openEditor(en.id));
  card.addEventListener('keydown', ev => { if (ev.target === card && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); openEditor(en.id); } });
  return card;
}

/* ================= IndexedDB للصور والتسجيلات ================= */
let _db = null;
function idb() {
  return new Promise((res, rej) => {
    if (_db) return res(_db);
    if (!window.indexedDB) return rej(new Error('no idb'));
    const r = indexedDB.open('konnasha', 1);
    r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('blobs')) d.createObjectStore('blobs'); };
    r.onsuccess = () => { _db = r.result; res(_db); };
    r.onerror = () => rej(r.error);
  });
}
/* مسح كامل: الكتب والصور والتسجيلات اللي في IndexedDB، مش الـ localStorage بس */
function idbWipe() {
  /* بنفضّي المخزن نفسه بدل ما نحذف قاعدة البيانات:
     الحذف بيتقفل لو فيه اتصال مفتوح، والتفريغ بينجح دايمًا */
  return idb().then(function (d) {
    return new Promise(function (res) {
      try {
        var t = d.transaction('blobs', 'readwrite');
        t.objectStore('blobs').clear();
        t.oncomplete = function () { res(true); };
        t.onerror = function () { res(false); };
        t.onabort = function () { res(false); };
      } catch (e) { res(false); }
    });
  }).catch(function () { return false; });
}
function putBlob(k, v) {
  return idb().then(d => new Promise((res, rej) => {
    const t = d.transaction('blobs', 'readwrite');
    t.objectStore('blobs').put(v, k);
    t.oncomplete = res; t.onerror = () => rej(t.error);
  }));
}
function getBlob(k) {
  return idb().then(d => new Promise((res, rej) => {
    const t = d.transaction('blobs', 'readonly');
    const q = t.objectStore('blobs').get(k);
    q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
  })).catch(() => null);
}

function delBlob(k) {
  return idb().then(d => new Promise((res, rej) => {
    const t = d.transaction('blobs', 'readwrite');
    t.objectStore('blobs').delete(k);
    t.oncomplete = res; t.onerror = () => rej(t.error);
  })).catch(() => null);
}

/* ================= المحرر ================= */
const ed = { id: null, entry: null, saveT: null };
let customBg = '';

/* ===== الخاطرة بقت كتل: نص، صفحة، نص، صوت ===== */
function entryBlocks(en) {
  if (!en) return null;
  if (Array.isArray(en.blocks) && en.blocks.length) return en.blocks;
  return null;
}
function migrateEntry(en) {
  if (!en) return false;
  if (Array.isArray(en.blocks)) return true;
  if (typeof en.html !== 'string' && typeof en.plain !== 'string') return false;
  const blocks = [{ t: 'text', v: typeof en.html === 'string' ? en.html : '' }];
  if (en.audio) blocks.push({ t: 'voice' });
  en.blocks = blocks;
  en.migratedAt = Date.now();
  save();
  return true;
}
function entryPlain(en) {
  const bl = entryBlocks(en) || [];
  return bl.filter(b => b.t === 'text').map(b => {
    const d = document.createElement('div');
    d.innerHTML = b.v || '';
    return (d.textContent || '').trim();
  }).filter(Boolean).join(' ');
}
function blankEntry() {
  const en = {
    id: uid(), html: '', plain: '', created: Date.now(), updated: Date.now(),
    font: S.settings.entryFont, page: S.settings.pageStyle, audio: false, hasInk: false,
    blocks: [{ t: 'text', v: '' }]
  };
  if (noteFolder(writeFolderId)) en.folderId = writeFolderId;
  return en;
}
function newEntry() {
  const en = blankEntry();
  S.entries.unshift(en);
  save();
  openEditor(en.id);
}

// A blank sheet is UI state, not a note. Register it once at the first real edit;
// the existing editor/media handler performs the corresponding save.
let quickDraft = null, quickOrigin = null, quickReturn = null, quickTitleFlush = null;
const quickMediaPending = new Map();
function openQuickEntry() {
  if (ed.entry) return;
  quickReturn = document.activeElement;
  quickDraft = quickOrigin = blankEntry();
  openEditor(quickDraft.id);
}
function registerQuickEntry(en = ed.entry) {
  if (!quickDraft || en !== quickDraft || ed.entry !== en) return;
  if (!noteFolder(en.folderId)) delete en.folderId;
  S.entries.unshift(en);
  quickDraft = null;
  $('#editor').classList.remove('is-blank-sheet');
}
function quickTextInput(e) {
  if (!quickDraft || e.isComposing) return;
  const host = e.target.closest('#edText, .eb-text');
  if (host && (host.textContent.replace(/[\s\u200b\ufeff]/g, '') || host.querySelector('img.eb-inline, .k-todo'))) registerQuickEntry();
}
/* ===== قوالب في الورقة الفاضية ===== */
const K_TPLS=[
  {id:'diary',name:'يوميات',html:'<h3>النهارده</h3><p><br></p><h3>اللي شغل بالي</h3><p><br></p><h3>شاكر له</h3><p><br></p>'},
  {id:'video',name:'أفكار فيديو',html:'<h3>الفكرة</h3><p><br></p><h3>مثال</h3><p><br></p><h3>سؤال</h3><p><br></p>'}
];
function kTplRender(){
  const host=document.getElementById('kTpl'); if(!host) return;
  const txt=$('#edText');
  const busy=txt && ((txt.textContent||'').replace(/[\s\u200b\ufeff]/g,'')||txt.querySelector('img.eb-inline, .k-todo'));
  if(busy||!ed.entry){host.hidden=true;host.replaceChildren();return;}
  host.hidden=false;
  host.innerHTML='<span class="k-tpl-l">ابدأ من قالب</span><div class="k-tpl-row">'+K_TPLS.map(t=>'<button class="chip" type="button" data-t="'+t.id+'">'+t.name+'</button>').join('')+'</div>';
  host.querySelectorAll('.chip').forEach(b=>{b.onclick=()=>kApplyTpl(b.getAttribute('data-t'));});
}
function kApplyTpl(id){
  const t=K_TPLS.filter(x=>x.id===id)[0]; if(!t) return;
  const txt=$('#edText'); if(!txt||!ed.entry) return;
  if((txt.textContent||'').replace(/[\s\u200b\ufeff]/g,'')||txt.querySelector('img.eb-inline, .k-todo')){toast('القالب بيتحط في ورقة فاضية بس');kTplRender();return;}
  txt.innerHTML=t.html;
  txt.dispatchEvent(new Event('input',{bubbles:true}));
  try{ if(quickDraft) registerQuickEntry(); }catch(e){}
  kTplRender();
  const first=txt.querySelector('p');
  if(first){const r=document.createRange();r.setStart(first,0);r.collapse(true);const sl=getSelection();sl.removeAllRanges();sl.addRange(r);txt.focus();}
  toast('القالب اتحط');
}
function quickMediaTarget() { return quickOrigin && quickOrigin === ed.entry ? quickOrigin : null; }
function holdQuickMedia(target) {
  if (!target) return () => {};
  quickMediaPending.set(target, (quickMediaPending.get(target) || 0) + 1);
  return () => {
    const remaining = (quickMediaPending.get(target) || 1) - 1;
    if (remaining) quickMediaPending.set(target, remaining);
    else quickMediaPending.delete(target);
  };
}
function quickVisibilityInput() {
  if (ed.entry !== quickOrigin) return;
  if (quickTitleFlush) quickTitleFlush();
  quickTextInput({target:$('#edText')});
}
function quickMediaAllowed(target, key) {
  if (!target || ed.entry === target) return true;
  if (key) delBlob(key);
  return false;
}

function openEditor(id) {
  const isDraft = !!quickDraft && quickDraft.id === id;
  const en = isDraft ? quickDraft : S.entries.filter(x => x.id === id)[0];
  if (!en) return;
  if (!migrateEntry(en)) {
    toast('مش قادر أفتح الخاطرة دي بأمان — سيبتها زي ما هي');
    return;
  }
  ed.id = en.id; ed.entry = en;
  $('#editor').classList.toggle('is-blank-sheet', isDraft);
  if (isDraft) $('#editor .ed-scroll').scrollTop = 0;
  const bl = entryBlocks(en);
  const txt = $('#edText');
  txt.innerHTML = (bl && bl[0] && bl[0].v) || '';
  hydrateInline(txt);
  applyEntryFs();
  renderFlow();
  applyEntryFs();
  $('#edDate').textContent = fmtDate(en.created) + ' · ' + WDAYS[new Date(en.created).getDay()];
  const ti = $('#edTitle');
  if (ti) {
    ti.value = (en.title && en.title.trim()) ? en.title.trim() : deriveTitle(en);
    if (!ti.__bound) {
      ti.__bound = 1;
      let tt = null;
      ti.addEventListener('input', function () {
        clearTimeout(tt);
        const source = ed.entry;
        const commit = function () {
          quickTitleFlush = null;
          if (!source || ed.entry !== source) return;
          const v = (ti.value || '').trim();
          if (source === quickDraft && !v) return;
          registerQuickEntry(source);
          source.title = v;
          source.titleAuto = false;
          saveNow();
        };
        if (source === quickOrigin) quickTitleFlush = function () { clearTimeout(tt); commit(); };
        tt = setTimeout(commit, 350);
      });
      ti.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') { ev.preventDefault(); ti.blur(); }
      });
    }
  }
  $('#edFont').value = en.font || S.settings.entryFont;
  applyEntryFont();
  if (en.fs) applyEntryFs();
  applyPage(en.page || S.settings.pageStyle);
  renderAudio(en);
  pen.on = false; syncPenUI();
  $('#editor').classList.add('on');
  $('#editor').setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  requestAnimationFrame(() => { flushInk(); clearInk(); sizeInk(true); loadInk(en.id); });
  try{ kTplRender(); }catch(e){}
  if (isDraft) txt.focus({preventScroll:true});
  else if (!en.plain) setTimeout(() => { if (ed.entry === en) txt.focus(); }, 260);
}

function closeEditor() {
  if (quickOrigin && rec && rec.__quickOwner === quickOrigin) {
    toast(rec.state === 'inactive' ? 'لحظة، التسجيل بيتحفظ' : 'أنهِ التسجيل واحفظه أو الغيه قبل ما ترجع');
    return;
  }
  if (quickMediaPending.has(quickOrigin)) { toast('لحظة، المرفق بيتحفظ'); return; }
  const returnTo = ed.entry === quickOrigin ? quickReturn : null;
  if (ed.entry === quickOrigin && quickTitleFlush) quickTitleFlush();
  if (quickDraft && ed.entry === quickDraft) {
    quickTextInput({target:$('#edText')});
    if (quickDraft) {
      clearTimeout(ed.saveT);
      ed.id = null;
      ed.entry = null;
      $('#edText').replaceChildren();
      $('#edFlow').replaceChildren();
    }
  }
  quickDraft = quickOrigin = quickReturn = quickTitleFlush = null;
  try { if (window.__kifCommitCap) window.__kifCommitCap(); } catch (e) {}
  flushSave();
  try { if (ed.entry) { ed.entry.plain = entryPlain(ed.entry) || ed.entry.plain; entryTitle(ed.entry); } } catch (e) {}
  try { if (typeof renderEntries === 'function') renderEntries(); } catch (e) {}
  try{ const _tp=document.getElementById('kTpl'); if(_tp){_tp.hidden=true;_tp.replaceChildren();} }catch(e){}
  $('#editor').classList.remove('on', 'is-blank-sheet');
  $('#editor').setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  pen.on = false; syncPenUI();
  ed.id = null; ed.entry = null;
  renderEntries();
  renderHome();
  if (returnTo && returnTo.isConnected) returnTo.focus({preventScroll:true});
  else if (returnTo) $('#newEntry').focus({preventScroll:true});
}

function scheduleSave() { clearTimeout(ed.saveT); ed.saveT = setTimeout(flushSave, 450); }
function flushSave() {
  if (!ed.entry) return;
  const txt = $('#edText');
  const bl = entryBlocks(ed.entry) || (ed.entry.blocks = [{ t: 'text', v: '' }]);
  const html = txt.innerHTML.replace(/\ssrc="blob:[^"]*"/g, '');
  if (!bl[0]) bl[0] = { t: 'text', v: '' };
  bl[0].v = html;
  const plain = entryPlain(ed.entry);
  if (html === ed.entry.html && plain === ed.entry.plain) return;
  ed.entry.html = html;
  ed.entry.plain = plain;
  ed.entry.updated = Date.now();
  save();
}

/* ===== رسم الكتل اللي بعد النص الأول ===== */
function renderFlow() {
  const host = $('#edFlow');
  if (!host || !ed.entry) return;
  host.innerHTML = '';
  const bl = entryBlocks(ed.entry) || [];
  const pw = $('#pageWrap');
  if (pw) pw.classList.toggle('has-flow', bl.length > 1);
  for (let i = 1; i < bl.length; i++) host.appendChild(blockNode(bl[i], i));

  const bar = el('div', 'eb-bar');
  const addPage = el('button', 'chip', '+ صفحة');
  addPage.addEventListener('click', () => pickPageBlock());
  const addVoice = el('button', 'chip', rec ? 'بتسجّل… اضغط للتوقف' : '+ تسجيل صوتي');
  addVoice.addEventListener('click', () => startRec());
  bar.appendChild(addPage);
  bar.appendChild(addVoice);
  host.appendChild(bar);
}

function blockNode(b, idx) {
  if (b.t === 'text') {
    const d = el('div', 'eb-text');
    d.contentEditable = 'true';
    d.spellcheck = false;
    d.innerHTML = b.v || '';
    hydrateInline(d);
    d.addEventListener('focus', () => { if (!d.__touched) { d.__touched = true; undoPush('كتابة'); } });
    d.addEventListener('input', () => { b.v = d.innerHTML; scheduleSave(); });
    return d;
  }
  if (b.t === 'voice') {
    const row = el('div', 'eb-voice');
    getBlob(recKey(ed.entry, b)).then(blob => {
      if (!blob) { row.appendChild(el('span', '', 'التسجيل مش موجود على الجهاز')); return; }
      const a = document.createElement('audio');
      a.controls = true; a.src = URL.createObjectURL(blob); a.preload = 'metadata';
      row.appendChild(a);
    });
    row.appendChild(removeBtn(idx, 'التسجيل', function () { delBlob(recKey(ed.entry, b)); renderAudio(ed.entry); }));
    return row;
  }
  // صفحة
  const card = el('div', 'eb-page');
  if (b.kind === 'photo' || b.kind === 'video') {
    card.classList.add('has-media');
    card.style.textAlign = b.al || 'center';
    if (b.kind === 'photo' && !/^video\//.test(b.mime || '')) {
      const tools = el('div', 'eb-tools pe-tools');
      const adjust = el('button', 'chip', 'تعديل الصورة'); adjust.type = 'button';
      adjust.onclick = e => { e.stopPropagation(); photoBlockSheet(b); };
      tools.append(adjust, moveBtn(idx, -1), moveBtn(idx, 1), removeBtn(idx, 'الصورة'));
      card.appendChild(tools);
      getBlob(b.key).then(blob => { if (!blob) throw new Error('missing'); return photoLoad(blob); }).then(im => {
        if (!card.isConnected) return;
        const c = el('canvas', 'pe-result'); c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'صورة الخاطرة');
        photoDraw(c, im, photoEditState(b.crop), 1280);
        c.style.width = (b.w || 78) + '%';
        c.style.marginLeft = b.al === 'left' ? '0' : 'auto'; c.style.marginRight = b.al === 'right' ? '0' : 'auto';
        c.style.objectPosition = b.al || 'center';
        card.prepend(c);
      }).catch(() => { if (card.isConnected) card.prepend(el('div', 'area-note', 'الصورة مش متاحة على الجهاز.')); });
      return card;
    }
    getBlob(b.key).then(blob => {
      if (!blob) {
        const msg = b.kind === 'video'
          ? (b.missing === 'video' ? 'الفيديو مش جوه النسخة المستوردة — النسخة دي اتصدّرت من غير فيديوهات.' : 'الفيديو مش موجود على الجهاز.')
          : 'المرفق مش متاح على الجهاز.';
        card.appendChild(el('div', 'area-note', msg));
        const t0 = el('div', 'eb-tools'); t0.appendChild(removeBtn(idx, b.kind === 'video' ? 'الفيديو' : 'المرفق'));
        card.appendChild(t0);
        return;
      }
      const url = URL.createObjectURL(blob);
      const isVid = (blob.type || '').indexOf('video') === 0;
      let media;
      if (isVid) { media = document.createElement('video'); media.controls = true; media.playsInline = true; media.preload = 'metadata'; media.src = url; media.setAttribute('playsinline', ''); }
      else { media = document.createElement('img'); media.src = url; media.alt = ''; }
      media.style.width = (b.w || 78) + '%';
      card.appendChild(media);
      /* فيديو: مدّته على البلوك زي التسجيل الصوتي */
      if (isVid && b.dur) { try { card.appendChild(el('span', 'eb-dur', vidDurLabel(b.dur))); } catch (e) {} }
      const tools = el('div', 'eb-tools');
      [['صغير', 55], ['وسط', 78], ['كبير', 100]].forEach(pair => {
        const btn = el('button', 'eb-sz' + ((b.w || 78) === pair[1] ? ' on' : ''), pair[0]);
        btn.type = 'button';
        btn.addEventListener('click', ev => {
          ev.stopPropagation();
          b.w = pair[1]; save();
          media.style.width = pair[1] + '%';
          Array.prototype.forEach.call(tools.querySelectorAll('.eb-sz:not(.eb-al)'), x => x.classList.remove('on'));
          btn.classList.add('on');
        });
        tools.appendChild(btn);
      });
      [['يمين', 'right'], ['وسط', 'center'], ['شمال', 'left']].forEach(pair => {
        const btn = el('button', 'eb-sz eb-al' + ((b.al || 'center') === pair[1] ? ' on' : ''), pair[0]);
        btn.type = 'button';
        btn.addEventListener('click', ev => {
          ev.stopPropagation();
          b.al = pair[1]; save();
          card.style.textAlign = pair[1];
          Array.prototype.forEach.call(tools.querySelectorAll('.eb-al'), x => x.classList.remove('on'));
          btn.classList.add('on');
        });
        tools.appendChild(btn);
      });
      tools.appendChild(moveBtn(idx, -1));
      tools.appendChild(moveBtn(idx, 1));
      tools.appendChild(removeBtn(idx, 'الصفحة'));
      card.appendChild(tools);
    });
    return card;
  } else {
    const row = el('div', 'eb-file', '<bdi>' + esc(b.name || 'ملف') + '</bdi><span class="det-size">' + (b.size ? sizeText(b.size) : '') + '</span>');
    row.addEventListener('click', () => {
      getBlob(b.key).then(blob => {
        if (!blob) { toast('الملف مش موجود'); return; }
        const u = URL.createObjectURL(blob);
        window.open(u, '_blank');
      });
    });
    card.appendChild(row);
  }
  const tools = el('div', 'eb-tools');
  tools.appendChild(removeBtn(idx, 'الصفحة'));
  card.appendChild(tools);
  return card;
}

function moveBtn(idx, dir) {
  const b = el('button', 'eb-sz eb-mv', dir < 0 ? '↑' : '↓');
  b.type = 'button';
  b.title = dir < 0 ? 'طلّع الصورة لفوق' : 'نزّل الصورة لتحت';
  b.addEventListener('click', ev => {
    ev.stopPropagation();
    const bl = entryBlocks(ed.entry);
    const j = idx + dir;
    if (j < 1 || j >= bl.length) { toast('مفيش مكان تاني في الاتجاه ده'); return; }
    const tmp = bl[j]; bl[j] = bl[idx]; bl[idx] = tmp;
    ed.entry.updated = Date.now();
    saveNow();
    renderFlow();
    toast(dir < 0 ? 'الصورة طلعت لفوق' : 'الصورة نزلت لتحت');
  });
  return b;
}

function removeBtn(idx, label, onDone) {
  const b = el('button', 'eb-x', 'حذف');
  let armed = false, t = null;
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!armed) {
      armed = true; b.textContent = 'متأكد؟'; b.classList.add('armed');
      t = setTimeout(() => { armed = false; b.textContent = 'حذف'; b.classList.remove('armed'); }, 4000);
      return;
    }
    clearTimeout(t);
    undoPush('حذف ' + label);
    const bl = entryBlocks(ed.entry);
    bl.splice(idx, 1);
    if (!bl.length) bl.push({ t: 'text', v: '' });
    ed.entry.updated = Date.now();
    saveNow();
    if (onDone) { try { onDone(); } catch (e) {} }
    renderFlow();
    noteSaved('اتشالت ' + label, true);
  });
  return b;
}

function pickPageBlock() {
  const target = quickMediaTarget();
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = 'image/*,application/pdf,.txt,.doc,.docx';
  inp.style.display = 'none';
  document.body.appendChild(inp);
  inp.addEventListener('change', async () => {
    const f = inp.files && inp.files[0];
    inp.remove();
    if (!f) return;
    const id = uid();
    const kind = /^image\//.test(f.type) ? 'photo' : 'file';
    const release = holdQuickMedia(target);
    try {
      await putBlob('emedia:' + id, new Blob([f], { type: f.type || 'application/octet-stream' }));
    } catch (err) {
      var bar = $('#saveWarn');
      if (bar) { bar.querySelector('.sw-txt').textContent = 'مش قادر أحفط الصفحة دي — المساحة على الجهاز اتملّت.'; bar.classList.add('on'); }
      toast('الصفحة ماتحفظتش');
      return;
    } finally { release(); }
    if (!quickMediaAllowed(target, 'emedia:' + id)) return;
    undoPush('إضافة صفحة');
    const bl = entryBlocks(ed.entry);
    bl.push({ t: 'page', key: 'emedia:' + id, kind: kind, name: f.name || '', mime: f.type || '', size: f.size });
    bl.push({ t: 'text', v: '' });
    registerQuickEntry();
    ed.entry.updated = Date.now();
    saveNow();
    renderFlow();
    const texts = $('#edFlow').querySelectorAll('.eb-text');
    if (texts.length) texts[texts.length - 1].focus();
    noteSaved('الصفحة اتضافت', true);
  });
  inp.click();
}

function applyEntryFont() {
  const f = FONTS[$('#edFont').value] || FONTS.amiri;
  const t = $('#edText');
  t.style.fontFamily = f.css;
  t.style.fontSize = f.size + 'px';
}

function applyPage(id) {
  const wrap = $('#pageWrap');
  wrap.className = 'page p-' + id;
  wrap.style.backgroundImage = (id === 'custom' && customBg) ? 'url("' + customBg + '")' : '';
  const en = ed.entry;
  if (en) { en.page = id; save(); }
  setTimeout(() => sizeInk(true), 30);
}

/* ================= القلم ================= */
const pen = { on: false, color: '#3B3833', w: 3, erase: false };
let cv, ctx, inkW = 0, inkH = 0, inkDpr = 1, drawing = false, lastP = null, inkT = null, inkData = '';

function initInk() {
  cv = $('#ink');
  ctx = cv.getContext('2d');
  cv.addEventListener('pointerdown', onDown);
  cv.addEventListener('pointermove', onMove);
  cv.addEventListener('pointerup', onUp);
  cv.addEventListener('pointercancel', onUp);
  cv.addEventListener('pointerleave', onUp);
  if (window.ResizeObserver) {
    new ResizeObserver(() => { if ($('#editor').classList.contains('on')) sizeInk(false); }).observe($('#pageWrap'));
  }
}

function sizeInk(force) {
  if (!cv) return;
  const page = $('#pageWrap');
  const w = Math.round(page.clientWidth);
  const h = Math.round(page.scrollHeight || page.clientHeight);
  if (!force && w === inkW && h === inkH) return;
  const prev = cv.width ? cv.toDataURL('image/png') : (inkData || '');
  inkW = w; inkH = h;
  inkDpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.round(w * inkDpr);
  cv.height = Math.round(h * inkDpr);
  cv.style.width = w + 'px';
  cv.style.height = h + 'px';
  ctx.setTransform(inkDpr, 0, 0, inkDpr, 0, 0);
  if (prev && prev.length > 3000) {
    const im = new Image();
    im.onload = () => { try { ctx.drawImage(im, 0, 0, w, h); } catch (e) {} };
    im.src = prev;
  }
}

function pos(e) {
  const r = cv.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
function strokeStyle() {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = pen.erase ? pen.w * 2.6 : pen.w;
  if (pen.erase) { ctx.globalCompositeOperation = 'destination-out'; ctx.strokeStyle = 'rgba(0,0,0,1)'; }
  else { ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = pen.color; }
}
function onDown(e) {
  if (!pen.on) return;
  e.preventDefault();
  drawing = true; lastP = pos(e);
  try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  strokeStyle();
  ctx.beginPath();
  ctx.arc(lastP.x, lastP.y, (pen.erase ? pen.w * 2.6 : pen.w) / 2, 0, Math.PI * 2);
  ctx.fillStyle = pen.erase ? 'rgba(0,0,0,1)' : pen.color;
  ctx.globalCompositeOperation = pen.erase ? 'destination-out' : 'source-over';
  ctx.fill();
}
function onMove(e) {
  if (!drawing || !pen.on) return;
  e.preventDefault();
  const p = pos(e);
  ctx.beginPath();
  ctx.moveTo(lastP.x, lastP.y);
  ctx.quadraticCurveTo(lastP.x, lastP.y, (lastP.x + p.x) / 2, (lastP.y + p.y) / 2);
  ctx.lineTo(p.x, p.y);
  ctx.stroke();
  lastP = p;
}
function onUp(e) {
  if (!drawing) return;
  drawing = false; lastP = null;
  ctx.globalCompositeOperation = 'source-over';
  clearTimeout(inkT);
  inkT = setTimeout(saveInk, 500);
}
function saveInk() {
  if (!cv || !ed.entry || !cv.width) return;
  const data = cv.toDataURL('image/png');
  const has = data.length > 3200;
  inkData = has ? data : '';
  if (ed.entry.hasInk !== has) { ed.entry.hasInk = has; save(); }
  if (has) putBlob('ink:' + ed.entry.id, data).catch(() => {});
  else putBlob('ink:' + ed.entry.id, '').catch(() => {});
}
function loadInk(id) {
  inkData = '';
  getBlob('ink:' + id).then(data => {
    if (!data || typeof data !== 'string' || !cv) return;
    inkData = data;
    const im = new Image();
    im.onload = () => { try { ctx.clearRect(0, 0, inkW, inkH); ctx.drawImage(im, 0, 0, inkW, inkH); } catch (e) {} };
    im.src = data;
  });
}
function syncPenUI() {
  $('#penBar').classList.toggle('on', pen.on);
  $('#penBtn').classList.toggle('on', pen.on);
  $('#eraserBtn').classList.toggle('on', pen.erase);
  $('#pageWrap').classList.toggle('drawing', pen.on);
  const t = $('#edText');
  t.contentEditable = pen.on ? 'false' : 'true';
  if (pen.on) t.blur();
}

/* ================= الصوت ================= */

/* رسالة واضحة لكل خطأ تسجيل، باسم الخطأ نفسه لما يكون مش معروف */
/* طلب الميكروفون مع سقف زمني: في WebView من غير onPermissionRequest الوعد
   ممكن ما يتردّش عليه خالص، فيقعد التطبيق ساكت من غير ما يقول حاجة. */
function recAskMic(constraints) {
  const md = navigator.mediaDevices;
  if (!md || !md.getUserMedia) return Promise.reject({ name: 'NoMediaDevices' });
  return new Promise(function (res, rej) {
    let done = false;
    const t = setTimeout(function () {
      if (done) return;
      done = true;
      rej({ name: 'NoResponse' });
    }, 9000);
    md.getUserMedia(constraints).then(function (st) {
      if (done) { try { st.getTracks().forEach(function (k) { k.stop(); }); } catch (e) {} return; }
      done = true; clearTimeout(t); res(st);
    }, function (e) {
      if (done) return;
      done = true; clearTimeout(t); rej(e || { name: 'UnknownError' });
    });
  });
}

function recErrMsg(err) {
  const n = (err && err.name) || '';
  if (n === 'NoMediaDevices') return 'التطبيق مش موصّل للميكروفون خالص: نسخة الـ APK دي مفيهاش إذن التسجيل.';
  if (n === 'NoResponse') return 'النظام مردّش على طلب الميكروفون. اقفل التطبيق من قائمة التطبيقات المفتوحة وافتحه تاني، ولو لسه، يبقى الإذن ناقص في نسخة الـ APK.';
  if (n === 'NotAllowedError') return 'الإذن مرفوض من النظام: الميكروفون مقفول للتطبيق. افتحه من إعدادات الموبايل وجرّب تاني.';
  if (n === 'NotFoundError' || n === 'OverconstrainedError') return 'مفيش ميكروفون متاح على الجهاز.';
  if (n === 'NotSupportedError') return 'الجهاز مش بيدعم التسجيل.';
  if (n === 'SecurityError') return 'المشكلة في صلاحية الموقع: المتصفح مانع الوصول للميكروفون.';
  const m = (err && err.message) ? ' — ' + String(err.message).slice(0, 70) : '';
  return 'التسجيل وقف: ' + (n || 'خطأ من غير اسم') + m;
}

/* ===== تسجيل صوتي: شيت تحكّم كامل ===== */
let rec = null, recStream = null, recChunks = [], recTick = null, recStart = 0, recPauseTotal = 0, recPauseAt = 0, recDiscard = false, recMode = 'idle';

function recSecs() {
  if (!recStart) return 0;
  let ms = Date.now() - recStart - recPauseTotal;
  if (recPauseAt) ms -= (Date.now() - recPauseAt);
  return Math.max(0, Math.floor(ms / 1000));
}
function recClockText() {
  const t = recSecs();
  return ar(pad(Math.floor(t / 60)) + ':' + pad(t % 60));
}
function recPaint() {
  const tm = $('#recTime'); if (tm) tm.textContent = recClockText();
  const st = $('#recState');
  if (st) st.textContent = recMode === 'rec' ? 'بيسجّل دلوقتي' : recMode === 'paused' ? 'واقف مؤقتًا — كمّل وقت ما تحب' : 'لسه مبدأتش';
  const go = $('#recGo'); if (go) go.hidden = recMode !== 'idle';
  const hint = $('#recHint2'); if (hint) hint.hidden = recMode !== 'idle';
  const pz = $('#recPause');
  if (pz) { pz.hidden = recMode === 'idle'; pz.textContent = recMode === 'paused' ? 'متابعة' : 'إيقاف مؤقت'; }
  const dn = $('#recDone'); if (dn) dn.hidden = recMode === 'idle';
}
function recCleanupStream() {
  if (recStream) { try { recStream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} recStream = null; }
}
function recBegin() {
  if (recMode !== 'idle') return;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    toast('مفيش وصول للميكروفون من التطبيق.' + (window.isSecureContext === false ? ' الصفحة مش على HTTPS.' : ''));
    return;
  }
  if (!window.MediaRecorder) { toast('التسجيل مش مدعوم على الجهاز ده.'); return; }
  const target = quickMediaTarget();
  recAskMic({ audio: true }).then(function (stream) {
    if (!quickMediaAllowed(target)) { stream.getTracks().forEach(t => t.stop()); return; }
    let mime = '';
    if (MediaRecorder.isTypeSupported('audio/webm')) mime = 'audio/webm';
    else if (MediaRecorder.isTypeSupported('audio/mp4')) mime = 'audio/mp4';
    recStream = stream;
    rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    if (target) rec.__quickOwner = target;
    recChunks = []; recDiscard = false;
    rec.ondataavailable = function (e) { if (e.data && e.data.size) recChunks.push(e.data); };
    rec.onstop = recFinish;
    rec.start();
    recStart = Date.now(); recPauseTotal = 0; recPauseAt = 0; recMode = 'rec';
    recTick = setInterval(recPaint, 500);
    recPaint();
  }).catch(function (err) { toast(recErrMsg(err)); });
}
function recTogglePause() {
  if (!rec) return;
  if (recMode === 'rec') {
    try { rec.pause(); } catch (e) {}
    recMode = 'paused'; recPauseAt = Date.now();
  } else if (recMode === 'paused') {
    try { rec.resume(); } catch (e) {}
    recMode = 'rec';
    if (recPauseAt) { recPauseTotal += Date.now() - recPauseAt; recPauseAt = 0; }
  }
  recPaint();
}
function recDoneTap() {
  if (!rec) return;
  recDiscard = false;
  rec.__dur = recSecs();
  try { rec.stop(); } catch (e) { recFinish(); }
}
function recCancelTap() {
  if (rec) { recDiscard = true; const r = rec; rec = null; try { r.stop(); } catch (e) {} }
  recMode = 'idle'; recStart = 0;
  closeSheet();
  toast('التسجيل اتلغى');
}
function recFinish() {
  if (recTick) { clearInterval(recTick); recTick = null; }
  recCleanupStream();
  const dur = (rec && rec.__dur) || recSecs();
  const mime = (rec && rec.mimeType) || 'audio/webm';
  const blob = new Blob(recChunks, { type: mime });
  const wasDiscard = recDiscard, target = (rec && rec.__quickOwner) || null;
  rec = null; recMode = 'idle'; recStart = 0; recPauseTotal = 0; recPauseAt = 0; recDiscard = false;
  recChunks = [];
  if (wasDiscard || !quickMediaAllowed(target)) return;
  if (!ed.entry) { toast('مفيش خاطرة مفتوحة'); return; }
  if (blob.size < 900) { toast('التسجيل قصير جدًا'); return; }
  const recId = uid();
  const key = 'audio:' + ed.entry.id + ':' + recId, release = holdQuickMedia(target);
  putBlob(key, blob).then(function () {
    if (!quickMediaAllowed(target, key)) return;
    undoPush('تسجيل صوتي');
    registerQuickEntry();
    ed.entry.audio = true;
    const bl = entryBlocks(ed.entry) || (ed.entry.blocks = [{ t: 'text', v: '' }]);
    bl.push({ t: 'voice', rec: recId, dur: dur });
    bl.push({ t: 'text', v: '' });
    ed.entry.updated = Date.now();
    saveNow();
    renderFlow();
    renderAudio(ed.entry);
    closeSheet();
    noteSaved('التسجيل بقى مع الخاطرة', true);
  }).catch(function () { toast('مش عارف أحفظ التسجيل'); }).finally(release);
}
function openRecSheet() {
  if (!ed.entry) return;
  recMode = 'idle'; recStart = 0; recPauseTotal = 0; recPauseAt = 0;
  openSheet(
    sheetHead('تسجيل صوتي', 'تقدر توقف وتكمّل، واللي مش عاجبك تلغيه') +
    '<div class="rec-wrap">' +
      '<div class="rec-clock" id="recTime">' + recClockText() + '</div>' +
      '<div class="rec-state" id="recState">لسه مبدأتش</div>' +
      '<button class="rec-go" id="recGo" aria-label="ابدأ التسجيل">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"></rect><path d="M5 11a7 7 0 0 0 14 0M12 18v3"></path></svg>' +
      '</button>' +
      '<div class="rec-hint" id="recHint2">اضغط عشان تبدأ</div>' +
    '</div>' +
    '<div class="rec-actions">' +
      '<button class="btn" id="recPause" hidden>إيقاف مؤقت</button>' +
      '<button class="btn" id="recDone" hidden>إنهاء وحفظ</button>' +
    '</div>' +
    '<button class="t-quiet" id="recCancel">إلغاء</button>',
    function (sh) {
      $('#recGo', sh).addEventListener('click', recBegin);
      $('#recPause', sh).addEventListener('click', recTogglePause);
      $('#recDone', sh).addEventListener('click', recDoneTap);
      $('#recCancel', sh).addEventListener('click', recCancelTap);
    }
  );
  sheetCloseHook = function () {
    if (rec) { recDiscard = true; const r = rec; rec = null; try { r.stop(); } catch (e) {} }
    recMode = 'idle';
    if (recTick) { clearInterval(recTick); recTick = null; }
    recCleanupStream();
  };
}
function toggleRec() { openRecSheet(); }

/* ===== قائمة الصوت في الخاطرة: سمّع أو احذف ===== */
function recKey(en, b) { return 'audio:' + en.id + (b && b.rec ? ':' + b.rec : ''); }
function renderAudio(en) {
  const box = $('#edAudio');
  if (!box) return;
  box.innerHTML = '';
  if (!en) return;
  const bl = entryBlocks(en) || [];
  const voices = [];
  bl.forEach(function (b, i) { if (b.t === 'voice') voices.push({ b: b, i: i }); });
  if (!voices.length) return;
  const head = el('div', 'au-head', 'الصوت في الخاطرة · ' + ar(voices.length));
  box.appendChild(head);
  voices.forEach(function (o) {
    const row = el('div', 'au-row');
    const key = recKey(en, o.b);
    getBlob(key).then(function (blob) {
      if (!blob) { row.appendChild(el('span', 'au-miss', 'التسجيل مش موجود على الجهاز')); return; }
      const a = document.createElement('audio');
      a.controls = true; a.src = URL.createObjectURL(blob); a.preload = 'metadata';
      row.insertBefore(a, row.firstChild);
    });
    if (o.b.dur) row.appendChild(el('span', 'au-dur', ar(pad(Math.floor(o.b.dur / 60))) + ':' + ar(pad(o.b.dur % 60))));
    const del = el('button', 'au-del', 'حذف');
    let armed = false, tt = null;
    del.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!armed) {
        armed = true; del.textContent = 'متأكد؟'; del.classList.add('armed');
        tt = setTimeout(function () { armed = false; del.textContent = 'حذف'; del.classList.remove('armed'); }, 4000);
        return;
      }
      clearTimeout(tt);
      undoPush('حذف التسجيل');
      const list = entryBlocks(ed.entry);
      list.splice(o.i, 1);
      if (!list.length) list.push({ t: 'text', v: '' });
      ed.entry.updated = Date.now();
      saveNow();
      delBlob(key);
      renderFlow();
      renderAudio(ed.entry);
      noteSaved('التسجيل اتشال', true);
    });
    row.appendChild(del);
    box.appendChild(row);
  });
}


/* ===== شريط أدوات واحد: الصف التاني يفتح عند الطلب ===== */
(function () {
  const tools = document.querySelector('.ed-tools');
  const more = $('#moreBtn');
  if (!tools || !more) return;
  const setMore = (on) => {
    tools.classList.toggle('more', on);
    more.classList.toggle('on', on);
    more.setAttribute('aria-expanded', on ? 'true' : 'false');
  };
  more.addEventListener('click', (e) => { e.stopPropagation(); setMore(!tools.classList.contains('more')); });
  document.addEventListener('click', (e) => {
    if (!tools.classList.contains('more')) return;
    if (tools.contains(e.target)) return;
    setMore(false);
  });
  window.__setMore = setMore;
})();

/* ===== أدوات الكتلة (حذف) تظهر باللمس وترجع تخفى لوحدها ===== */
document.addEventListener('click', (e) => {
  const card = e.target.closest('.eb-page, .eb-voice');
  document.querySelectorAll('.eb-page.tools-on, .eb-voice.tools-on').forEach((n) => {
    if (n !== card) { n.classList.remove('tools-on'); clearTimeout(n.__t); }
  });
  if (!card) return;
  if (e.target.closest('.eb-x')) return;
  card.classList.add('tools-on');
  clearTimeout(card.__t);
  card.__t = setTimeout(() => card.classList.remove('tools-on'), 6000);
});

/* ================= صورة جوّه الكلام ================= */
function hydrateInline(root) {
  if (!root || !root.querySelectorAll) return;
  root.querySelectorAll('img.eb-inline[data-key]').forEach(function (im) {
    if (im.__photoReady) return;
    im.__photoReady = true;
    im.removeAttribute('data-src');
    im.removeAttribute('src');
    try{ im.loading='lazy'; im.decoding='async'; }catch(e){}
    getBlob(im.getAttribute('data-key')).then(async function (blob) {
      if (!blob || !im.isConnected) return;
      const crop = im.getAttribute('data-crop');
      if (crop) {
        const cv = document.createElement('canvas');
        photoDraw(cv, await photoLoad(blob), photoEditState(crop), 1000);
        blob = await new Promise(resolve => cv.toBlob(resolve, 'image/png'));
      }
      if (!blob || !im.isConnected) return;
      const url = URL.createObjectURL(blob);
      im.onload = im.onerror = () => { URL.revokeObjectURL(url); im.onload = im.onerror = null; };
      im.src = url;
    }).catch(() => {});
  });
}
function inlineImgSheet(im) {
  const en = ed.entry, host = im.closest('.eb-text, #edText');
  if (!en || !host) return;
  photoEditSheet(im.getAttribute('data-key'), im.getAttribute('data-crop'), +(im.getAttribute('data-w') || 45), 'center', (crop, w) => {
    if (ed.entry !== en || !im.isConnected) return false;
    im.setAttribute('data-crop', JSON.stringify(crop));
    im.setAttribute('data-w', String(w)); im.style.width = w + '%';
    im.__photoReady = false; hydrateInline(host);
    host.dispatchEvent(new Event('input', { bubbles: true })); flushSave();
    return saveNow();
  }, function () {
    if (ed.entry !== en || !im.isConnected) return;
    im.remove(); host.dispatchEvent(new Event('input', { bubbles: true })); flushSave(); closeSheet();
  });
}

function insertInlineImage() {
  const target = quickMediaTarget();
  var host = document.activeElement;
  if (!host || !host.classList || !(host.classList.contains('eb-text') || host.id === 'edText')) {
    host = document.querySelector('#edText');
  }
  if (!host) return;
  var savedRange = null;
  try {
    var sel0 = window.getSelection();
    if (sel0 && sel0.rangeCount && host.contains(sel0.anchorNode)) savedRange = sel0.getRangeAt(0).cloneRange();
  } catch (e) {}
  var inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'image/*';
  inp.style.display = 'none';
  document.body.appendChild(inp);
  inp.addEventListener('change', function () {
    var f = inp.files && inp.files[0];
    inp.remove();
    if (!f) return;
    var key = 'emedia:' + uid();
    const release = holdQuickMedia(target);
    putBlob(key, new Blob([f], { type: f.type || 'image/jpeg' })).then(function () {
      if (!quickMediaAllowed(target, key)) return;
      var img = document.createElement('img');
      img.className = 'eb-inline';
      img.setAttribute('data-key', key);
      img.setAttribute('data-w', '45');
      img.style.width = '45%';
      img.alt = '';
      host.focus();
      var sel = window.getSelection();
      var placed = false;
      if (savedRange && host.contains(savedRange.startContainer)) {
        sel.removeAllRanges(); sel.addRange(savedRange);
        var r = sel.getRangeAt(0);
        r.deleteContents();
        r.insertNode(img);
        placed = true;
      }
      if (!placed) host.appendChild(img);
      img.src = URL.createObjectURL(new Blob([f], { type: f.type || 'image/jpeg' }));
      host.dispatchEvent(new Event('input', { bubbles: true }));
      try { sel.collapseToEnd(); } catch (e) {}
      toast('الصورة نزلت جوّه الكلام. دوس عليها تغيّر حجمها.');
    }).catch(function () {
      toast('مش عارف أحفظ الصورة — المساحة اتملّت');
    }).finally(release);
  });
  inp.click();
}

/* ================= حجم خط الخاطرة ================= */
function applyEntryFs() {
  const fs = (ed.entry && ed.entry.fs) || 16;
  const t = document.querySelector('#edText');
  if (t) t.style.fontSize = fs + 'px';
  document.querySelectorAll('#edFlow .eb-text').forEach(function (x) { x.style.fontSize = fs + 'px'; });
}
function bumpEntryFs(d) {
  if (!ed.entry) { toast('افتح خاطرة الأول'); return; }
  const cur = ed.entry.fs || 16;
  const next = Math.min(26, Math.max(13, cur + d));
  if (next === cur) { toast('دي آخر درجة'); return; }
  ed.entry.fs = next;
  saveNow();
  applyEntryFs();
  toast('حجم الخط ' + ar(next));
}

/* ================= تغيير عنوان الخاطرة من القائمة ================= */
function renameEntry(id) {
  const en = S.entries.filter(function (x) { return x.id === id; })[0];
  if (!en) return;
  openSheet(
    sheetHead('عنوان الخاطرة', 'الاسم اللي هتشوفها بيه في القائمة') +
    '<input class="sheet-ta" id="renIn" type="text" dir="auto" maxlength="80" value="' + esc(entryTitle(en)) + '" style="min-height:0;height:52px">' +
    '<div class="sheet-actions"><button class="btn ghost" id="renNo">إلغاء</button><button class="btn" id="renYes">احفظ</button></div>',
    function (sh) {
      const inp = $('#renIn', sh);
      try { inp.focus(); inp.setSelectionRange(0, inp.value.length); } catch (e) {}
      $('#renNo', sh).addEventListener('click', closeSheet);
      $('#renYes', sh).addEventListener('click', function () {
        const v = (inp.value || '').trim();
        en.title = v;
        en.titleAuto = false;
        save();
        renderEntries();
        if (ed.entry && ed.entry.id === en.id) { const t = $('#edTitle'); if (t) t.value = entryTitle(en); }
        closeSheet();
        toast(v ? 'العنوان اتغير' : 'العنوان رجع تلقائي');
      });
    }
  );
}
/* ================= المشاركة ================= */
function entryText(en) {
  const body = (en.plain || plainOf(en.html) || '').trim();
  return body || 'خاطرة جديدة من السوانح';
}
function shareMessage(en) {
  const full = entryText(en);
  const cut = 800;
  if (full.length <= cut) return full;
  return full.slice(0, cut).trim() + '…\n\n(الخاطرة كاملة في التطبيق)';
}
function telegramUrl(en) {
  return 'https://t.me/share/url?url=' + encodeURIComponent(shareMessage(en));
}
function copyText(t) {
  const done = () => toast('اتنسخ… الصقه في أي مكان');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(t).then(done).catch(() => fallbackCopy(t, done));
  } else fallbackCopy(t, done);
}
function fallbackCopy(t, done) {
  const ta = document.createElement('textarea');
  ta.value = t; ta.setAttribute('readonly', '');
  ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); done(); } catch (e) { toast('مش عارف ينسخ، جرّب تحدّد النص بإيدك'); }
  ta.remove();
}

/* --- تحويل الخاطرة لبلوكات نصية (عنوان، فقرة، اقتباس، قائمة) --- */
function runsOf(node) {
  const runs = [];
  (function walk(n, bold) {
    n.childNodes.forEach(c => {
      if (c.nodeType === 3) {
        const t = c.textContent.replace(/\u00a0/g, ' ');
        if (t) runs.push({ text: t, bold: bold });
      } else if (c.nodeType === 1) {
        const tag = c.tagName;
        if (tag === 'BR') runs.push({ text: '\n', bold: bold });
        else if (tag === 'B' || tag === 'STRONG') walk(c, true);
        else walk(c, bold);
      }
    });
  })(node, false);
  return runs;
}
function collectBlocks(en) {
  const d = document.createElement('div');
  d.innerHTML = en.html || '';
  const out = [];
  (function walk(parent) {
    parent.childNodes.forEach(n => {
      if (n.nodeType === 3) {
        const t = n.textContent.trim();
        if (t) out.push({ type: 'p', runs: [{ text: t, bold: false }] });
        return;
      }
      if (n.nodeType !== 1) return;
      const tag = n.tagName;
      if (tag === 'H2' || tag === 'H3') out.push({ type: 'h2', runs: runsOf(n) });
      else if (tag === 'BLOCKQUOTE') out.push({ type: 'quote', runs: runsOf(n) });
      else if (tag === 'UL' || tag === 'OL') {
        Array.prototype.forEach.call(n.querySelectorAll('li'), li => out.push({ type: 'li', runs: runsOf(li) }));
      } else if (tag === 'DIV' || tag === 'P') {
        if (n.querySelector('h2,h3,blockquote,ul,ol,p,div')) walk(n);
        else out.push({ type: 'p', runs: runsOf(n) });
      } else out.push({ type: 'p', runs: runsOf(n) });
    });
  })(d);
  if (!out.length) out.push({ type: 'p', runs: [{ text: entryText(en), bold: false }] });
  return out;
}

/* --- رسم الصفحة على canvas بنفس الخط والخلفية والرسم --- */
function renderEntryCanvas(en) {
  return getBlob('ink:' + en.id).catch(() => null).then(inkData => new Promise(resolve => {
    const W = 1000, PAD = 84;
    const f = FONTS[en.font || S.settings.entryFont] || FONTS.amiri;
    const family = f.css;
    const style = en.page || S.settings.pageStyle || 'ruled';
    const cs = getComputedStyle(document.documentElement);
    const paper = cs.getPropertyValue('--paper').trim() || '#FFFCF4';
    const rule = cs.getPropertyValue('--rule').trim() || '#E6D9C3';
    const inkCol = cs.getPropertyValue('--ink').trim() || '#3B3833';
    const ink2 = cs.getPropertyValue('--ink2').trim() || '#6E675E';
    const accent = cs.getPropertyValue('--accent').trim() || '#87977A';
    const muted = cs.getPropertyValue('--ink3').trim() || '#A29A90';
    const sizes = { p: 31, h2: 40, quote: 33, li: 31 };
    const lh = { p: 58, h2: 64, quote: 62, li: 54 };
    const meas = document.createElement('canvas').getContext('2d');
    const setFont = (c, bold, size) => { c.font = (bold ? '600 ' : '400 ') + size + 'px ' + family; };

    const lines = [];
    collectBlocks(en).forEach(b => {
      const size = sizes[b.type] || 31;
      const indent = (b.type === 'quote' ? 34 : 0) + (b.type === 'li' ? 26 : 0);
      const maxW = W - PAD * 2 - indent;
      const words = [];
      b.runs.forEach(r => {
        r.text.split(/(\s+)/).forEach(tok => {
          if (!tok) return;
          if (/^\s+$/.test(tok)) { if (words.length) words[words.length - 1].space = true; return; }
          if (tok === '\n') { words.push({ br: true }); return; }
          words.push({ t: tok, bold: r.bold });
        });
      });
      let cur = [], curW = 0;
      const flush = () => { if (cur.length) { lines.push({ type: b.type, size: size, words: cur }); cur = []; curW = 0; } };
      words.forEach(w => {
        if (w.br) { flush(); return; }
        setFont(meas, w.bold, size);
        const ww = meas.measureText(w.t).width;
        const sp = cur.length ? meas.measureText(' ').width : 0;
        if (cur.length && curW + sp + ww > maxW) flush();
        curW += (cur.length ? meas.measureText(' ').width : 0) + ww;
        cur.push(w);
      });
      flush();
      lines.push({ type: 'gap', size: b.type === 'h2' ? 20 : 16 });
    });

    let textH = 0;
    lines.forEach(l => { textH += (l.type === 'gap' ? l.size : (lh[l.type] || 56)); });

    const paint = (inkImage) => {
      let inkH = 0;
      if (inkImage && inkImage.width) inkH = Math.round(inkImage.height * (W / inkImage.width));
      const H = Math.max(PAD * 2 + 96 + textH + 74, inkH, 720);
      const canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
      const g = canvas.getContext('2d');

      g.fillStyle = paper; g.fillRect(0, 0, W, H);
      if (style === 'dotted') {
        g.fillStyle = rule;
        for (let yy = 40; yy < H; yy += 40) for (let xx = 40; xx < W; xx += 40) { g.beginPath(); g.arc(xx, yy, 1.6, 0, 6.3); g.fill(); }
      } else if (style === 'scientific') {
        g.strokeStyle = rule; g.lineWidth = 1;
        for (let yy = 40; yy < H; yy += 44) { g.beginPath(); g.moveTo(0, yy); g.lineTo(W, yy); g.stroke(); }
        for (let xx = 40; xx < W; xx += 44) { g.beginPath(); g.moveTo(xx, 0); g.lineTo(xx, H); g.stroke(); }
      } else if (style === 'literary') {
        g.strokeStyle = rule; g.lineWidth = 1.4; g.strokeRect(32, 32, W - 64, H - 64);
      } else if (style === 'artist') {
        g.globalAlpha = .05; g.strokeStyle = '#8A6A4A'; g.lineWidth = 2;
        for (let xx = -H; xx < W; xx += 7) { g.beginPath(); g.moveTo(xx, 0); g.lineTo(xx + H, H); g.stroke(); }
        g.globalAlpha = 1;
      }

      // مواضع الأسطر
      let y = PAD + 92;
      const pos = [];
      lines.forEach(l => {
        if (l.type === 'gap') { y += l.size; return; }
        pos.push({ y: y, l: l });
        y += lh[l.type] || 56;
      });

      const ruled = style === 'ruled' || style === 'notebook-old' || style === 'notebook-modern';
      if (ruled) {
        g.strokeStyle = rule; g.lineWidth = 1; g.globalAlpha = .85;
        pos.forEach(p => {
          const yy = Math.round(p.y + 16) + 0.5;
          g.beginPath(); g.moveTo(PAD - 16, yy); g.lineTo(W - PAD + 16, yy); g.stroke();
        });
        g.globalAlpha = 1;
      }
      if (style === 'notebook-old') {
        g.strokeStyle = '#E8C7AF'; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(W - 56, 0); g.lineTo(W - 56, H); g.stroke();
      }

      // التاريخ
      g.textAlign = 'right'; g.direction = 'rtl';
      g.fillStyle = muted; g.font = '400 22px ' + family;
      const dt = new Date(en.created || en.updated);
      g.fillText(fmtDate(dt) + ' · ' + WDAYS[dt.getDay()], W - PAD, 58);

      // النص
      pos.forEach(p => {
        const l = p.l, yy = p.y, size = l.size;
        if (l.type === 'quote') {
          g.strokeStyle = accent; g.lineWidth = 3; g.globalAlpha = .45;
          g.beginPath(); g.moveTo(W - 40, yy - size); g.lineTo(W - 40, yy + 14); g.stroke();
          g.globalAlpha = 1;
        }
        let x = W - PAD;
        g.textAlign = 'right';
        l.words.forEach((w, i) => {
          setFont(g, w.bold, size);
          if (i > 0) x -= meas.measureText(' ').width;
          if (l.type === 'li' && i === 0) { g.fillStyle = muted; g.fillText('•', W - PAD + 16, yy); }
          g.fillStyle = l.type === 'quote' ? ink2 : inkCol;
          g.fillText(w.t, x, yy);
          x -= meas.measureText(w.t).width;
        });
      });

      // الخط بالقلم فوق الصفحة
      if (inkImage && inkH) {
        try { g.drawImage(inkImage, 0, 0, W, inkH); } catch (e) {}
      }

      // التوقيع
      g.fillStyle = muted; g.font = '400 22px ' + family; g.textAlign = 'right';
      g.fillText('السوانح', W - PAD, H - 42);

      resolve(canvas);
    };

    if (typeof inkData === 'string' && inkData && inkData.length > 3000) {
      const im = new Image();
      im.onload = () => paint(im);
      im.onerror = () => paint(null);
      im.src = inkData;
    } else paint(null);
  }));
}

function imageSheet(url, en) {
  openSheet(
    '<h2>صورة الصفحة</h2><div class="sh-sub">بنفس خطها وخلفيتها. اضغط مطوّلاً على الصورة لحفظها، أو استخدم الزر تحت.</div>' +
    '<img class="sh-prev" alt="صورة الخاطرة" src="' + url + '">' +
    '<div class="sheet-actions"><a class="btn wide" download="konnasha-' + en.id + '.png" href="' + url + '">حفظ الصورة</a></div>',
    () => {}
  );
}

function shareEntryImage(en) {
  renderEntryCanvas(en).then(canvas => {
    const dataUrl = canvas.toDataURL('image/png');
    canvas.toBlob(blob => {
      if (!blob) { imageSheet(dataUrl, en); return; }
      const file = new File([blob], 'rafiq.png', { type: 'image/png' });
      if (navigator.canShare && navigator.share && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: titleOf(en) }).catch(err => {
          if (!err || err.name !== 'AbortError') imageSheet(dataUrl, en);
        });
      } else imageSheet(dataUrl, en);
    }, 'image/png');
  }).catch(() => toast('مش عارف يعمل الصورة دلوقتي'));
}

function printEntry(en) {
  renderEntryCanvas(en).then(canvas => {
    const area = $('#printArea');
    area.innerHTML = '';
    const img = document.createElement('img');
    img.src = canvas.toDataURL('image/png');
    img.alt = titleOf(en);
    area.appendChild(img);
    document.body.classList.add('printing');
    setTimeout(() => {
      window.print();
      setTimeout(() => { document.body.classList.remove('printing'); }, 6000);
    }, 300);
  });
}

function shareSheet(id) {
  const en = S.entries.filter(x => x.id === id)[0];
  if (!en) return;
  const hasMedia = !!(en.audio || en.hasInk);
  openSheet(
    '<h2>مشاركة الخاطرة</h2>' +
    '<div class="sh-sub">' + esc(titleOf(en)) + '</div>' +
    '<button class="sh-action" id="shImg">' +
      '<span class="sh-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"></rect><circle cx="8.5" cy="9.5" r="1.5"></circle><path d="M21 16l-5-5L6 20"></path></svg></span>' +
      '<span>صورة الصفحة<span class="sh-sub2">بنفس الخط والخلفية والرسم، وتتبعت من شير الموبايل</span></span>' +
    '</button>' +
    '<button class="sh-action" id="shPdf">' +
      '<span class="sh-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"></path><path d="M14 3v5h5"></path></svg></span>' +
      '<span>PDF للأرشيف<span class="sh-sub2">نزّل الخاطرة في ملف PDF</span></span>' +
    '</button>' +
    '<button class="sh-action" id="shCopy">' +
      '<span class="sh-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"></rect><path d="M5 15V5a2 2 0 0 1 2-2h8"></path></svg></span>' +
      '<span>نسخ النص<span class="sh-sub2">تحطه في أي مكان تحب</span></span>' +
    '</button>' +
    '<div class="sh-note">الـPDF والصورة نسخ ثابتة. الصوت والفيديو بيتشغّلوا جوّه الخاطرة.</div>',
    () => {
      $('#shImg').addEventListener('click', () => { closeSheet(); shareEntryImage(en); });
      $('#shPdf').addEventListener('click', () => { closeSheet(); setTimeout(() => printEntry(en), 260); });
      $('#shCopy').addEventListener('click', () => { copyText(entryText(en)); closeSheet(); });

    }
  );
}
/* ================= الشيت ================= */
function openSheet(html, setup) {
  const sh = $('#sheet');
  sh.innerHTML = '<div class="sheet-grab"></div>' + html;
  $('#sheetWrap').classList.add('on');
  document.body.classList.add('sh-open');
  document.body.style.overflow = 'hidden';
  if (setup) setup(sh);
}
/* لوحة المفاتيح: الشيت بيطلع فوقها بدل ما أزراره تستخبى تحتها.
   من غير ده، أي شيت فيه خانة كتابة بياخد focus وبتبقى أزراره تحت الكيبورد. */
(function () {
  if (!window.visualViewport) return;
  var vv = window.visualViewport;
  function lift() {
    var sh = document.getElementById('sheet');
    if (!sh) return;
    var covered = Math.round(window.innerHeight - vv.height - vv.offsetTop);
    if (covered > 40) sh.style.bottom = (covered + 8) + 'px';
    else sh.style.bottom = '';
  }
  vv.addEventListener('resize', lift);
  vv.addEventListener('scroll', lift);
  window.__sheetLift = lift;
})();
var sheetCloseHook = null;
function closeSheet() {
  $('#sheetWrap').classList.remove('on');
  var shEl = document.getElementById('sheet'); if (shEl) shEl.style.bottom = '';
  document.body.classList.remove('sh-open');
  if (!$('#editor').classList.contains('on')) document.body.style.overflow = '';
  var f = sheetCloseHook; sheetCloseHook = null;
  if (f) { try { f(); } catch (e) {} }
}

function pageSheet(onPick) {
  const cur = ed.entry ? ed.entry.page : S.settings.pageStyle;
  openSheet(
    '<h2>شكل الصفحة</h2><div class="sh-sub">كل ورقة ليها مزاج</div><div class="page-grid" id="pgGrid"></div>',
    sh => {
      const grid = $('#pgGrid', sh);
      PAGES.forEach(p => {
        const b = el('button', 'page-opt' + (cur === p.id ? ' on' : ''));
        b.innerHTML = '<span class="page-prev ' + p.pv + '"' + (p.id === 'custom' && customBg ? ' style="background-image:url(' + customBg + ')"' : '') + '></span><span class="nm">' + p.name + '</span>';
        b.addEventListener('click', () => {
          if (p.id === 'custom' && !customBg) { pickCustomBg(); closeSheet(); return; }
          onPick(p.id);
          closeSheet();
        });
        grid.appendChild(b);
      });
    }
  );
}

function pickCustomBg() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'image/*';
  inp.style.display = 'none';
  document.body.appendChild(inp);
  inp.addEventListener('change', () => {
    const f = inp.files && inp.files[0];
    if (!f) { inp.remove(); return; }
    const fr = new FileReader();
    fr.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 1400;
        const sc = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * sc);
        c.height = Math.round(img.height * sc);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        let data = '';
        try { data = c.toDataURL('image/jpeg', 0.72); } catch (e) { data = ''; }
        if (!data) { toast('الصورة مش مقروءة'); inp.remove(); return; }
        putBlob('custombg', data).then(() => {
          customBg = data;
          if (ed.entry) applyPage('custom');
          renderSettings();
          toast('خلفيتك بقت جاهزة');
        }).catch(() => toast('مش عارف يحفظ الصورة'));
        inp.remove();
      };
      img.onerror = () => { toast('الصورة مش مقروءة'); inp.remove(); };
      img.src = fr.result;
    };
    fr.readAsDataURL(f);
  });
  inp.click();
}

function confirmSheet(title, body, actionLabel, onYes) {
  openSheet(
    '<h2>' + esc(title) + '</h2><div class="sh-sub">' + esc(body) + '</div>' +
    '<div class="sheet-actions"><button class="btn ghost" id="cfNo">رجوع</button><button class="btn" id="cfYes">' + esc(actionLabel) + '</button></div>',
    () => {
      $('#cfNo').addEventListener('click', closeSheet);
      $('#cfYes').addEventListener('click', () => { closeSheet(); onYes(); });
    }
  );
}

function sheetHead(title, sub) {
  return '<h2>' + esc(title) + '</h2>' + (sub ? '<div class="sh-sub">' + esc(sub) + '</div>' : '');
}

function sizeText(n) {
  if (n < 1024) return ar(n) + ' بايت';
  if (n < 1024 * 1024) return ar(Math.round(n / 1024)) + ' ك.ب';
  return ar((n / (1024 * 1024)).toFixed(1)) + ' م.ب';
}

/* ============================================================
   تصدير الخاطرة PDF.
   الطباعة (window.print) مابتشتغلش جوّه WebView الأندرويد: الصفحة كانت
   بتبني ورقة الطباعة وتنده print، والـ WebView مابيعملهاش حاجة، فمفيش
   أي ملف بيتعمل. فبقينا بنعمل الـ PDF بنفسنا:
   ١) بنرسم الصفحات على canvas — المتصفح هو اللي بيشكّل العربي،
      فالحروف بتوصل صح من غير أي مكتبة تانية.
   ٢) بنلفّ كل صفحة (JPEG) في ملف PDF حقيقي.
   ٣) بننزّله كـ blob من لينك: في المتصفح بيتنزّل عادي، وجوّه التطبيق
      جسر أندرويد بيستلم الملف ويحفظه في التنزيلات.
   ============================================================ */

var PDF_PT_W = 595, PDF_PT_H = 842;   /* A4 بالنقط */
var PDF_SCALE = 2;                     /* دقة الرسم: ٢× عشان يطبع نضيف */

function pdfArNum(n) {
  var d = '\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669';
  return String(n).replace(/[0-9]/g, function (x) { return d.charAt(+x); });
}

/* قصّ سطر على المسافة، ولو كلمة واحدة أطول من السطر بنقصّها بالحرف */
function pdfWrap(ctx, text, maxW) {
  var words = String(text || '').split(/\s+/).filter(Boolean);
  var lines = [], cur = '';
  for (var i = 0; i < words.length; i++) {
    var w = words[i];
    var t = cur ? cur + ' ' + w : w;
    if (ctx.measureText(t).width <= maxW) { cur = t; continue; }
    if (cur) { lines.push(cur); cur = ''; }
    if (ctx.measureText(w).width <= maxW) { cur = w; continue; }
    var piece = '';
    for (var c = 0; c < w.length; c++) {
      var p2 = piece + w.charAt(c);
      if (ctx.measureText(p2).width > maxW && piece) { lines.push(piece); piece = w.charAt(c); }
      else piece = p2;
    }
    cur = piece;
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

/* الفقرات زي ما هو كاتبها: كل بلوك في سطر لوحده، من الورقة نفسها */
function pdfNoteParas(en) {
  var out = [];
  var hosts = ['edText', 'edFlow'];
  for (var h = 0; h < hosts.length; h++) {
    var host = document.getElementById(hosts[h]);
    if (!host) continue;
    var kids = host.children;
    if (kids && kids.length) {
      for (var i = 0; i < kids.length; i++) {
        var k = kids[i];
        var tag = (k.tagName || '').toLowerCase();
        if (tag === 'canvas' || tag === 'script' || tag === 'style') continue;
        var t = (k.innerText || '').replace(/\u00a0/g, ' ').trim();
        if (t) out.push(t);
      }
    } else {
      var it = (host.innerText || '').replace(/\u00a0/g, ' ').trim();
      if (it) it.split(/\n+/).forEach(function (x) { x = x.trim(); if (x) out.push(x); });
    }
  }
  if (!out.length) {
    var s = String((en && en.plain) || '').trim();
    if (s) s.split(/\n+/).forEach(function (x) { x = x.trim(); if (x) out.push(x); });
  }
  return out;
}

/* عناصر الورقة من الخاطرة نفسها (الكتل)، مش من الشاشة.
   السبب: الشاشة ممكن تكون مرسومة ناقصة أو الخاطرة قديمة ومهاجرة،
   فكان الـPDF يطلع بالعنوان بس. البيانات هي المصدر. */
function pdfDurLabel(sec) {
  sec = Math.max(0, Math.round(sec || 0));
  var m = Math.floor(sec / 60), s = sec % 60;
  return pdfArNum(m) + ':' + (s < 10 ? '٠' : '') + pdfArNum(s);
}
function pdfAddTextItems(out, html) {
  const d = document.createElement('template'); d.innerHTML = String(html || '');
  let str = '';
  function flush() {
    str.split(/\n+/).forEach(x => { x = x.replace(/\u00a0/g, ' ').trim(); if (x) out.push(x); });
    str = '';
  }
  function walk(n) {
    if (n.nodeType === 3) { str += n.nodeValue; return; }
    if (n.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(n.tagName)) return;
    if (n.matches('img.eb-inline[data-key]')) {
      flush(); out.push({ t:'img', key:n.getAttribute('data-key'), w:+n.getAttribute('data-w') || 45, al:'right', crop:n.getAttribute('data-crop') }); return;
    }
    if (n.tagName === 'BR') { str += '\n'; return; }
    Array.from(n.childNodes).forEach(walk);
    if (/^(DIV|P|LI|H[1-6])$/.test(n.tagName)) str += '\n';
  }
  Array.from(d.content.childNodes).forEach(walk); flush();
}
function pdfNoteItems(en) {
  var out = [];
  var bl = (en && Array.isArray(en.blocks) && en.blocks.length) ? en.blocks : null;
  if (bl) {
    for (var i = 0; i < bl.length; i++) {
      var b = bl[i];
      if (!b) continue;
      if (b.t === 'text') {
        pdfAddTextItems(out, b.v);
      } else if (b.t === 'page' && b.kind === 'photo') {
        out.push({ t: 'img', key: b.key, w: b.w || 78, al: b.al || 'center', crop: b.crop });
        if (b.cap) out.push(String(b.cap));
      } else if (b.t === 'page' && b.kind === 'video') {
        /* الـPDF مابيشيلش فيديو: بنطلع لقطة من أول المقطع ونكتب مدّته */
        out.push({ t: 'vid', key: b.key, w: b.w || 78, al: b.al || 'center', dur: b.dur || 0 });
        if (b.cap) out.push(String(b.cap));
      } else if (b.t === 'voice') {
        out.push('تسجيل صوتي' + (b.dur ? ' · ' + pdfDurLabel(b.dur) : ''));
      }
    }
  }
  if (!bl && en && en.html) pdfAddTextItems(out, en.html);
  if (!out.length) {
    /* احتياطي: الشاشة، وبعدها النص المسطّح */
    out = ed.entry === en ? pdfNoteParas(en) : [];
    if (!out.length) {
      var s2 = String((en && en.plain) || '').trim();
      if (s2) out = s2.split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean);
    }
  }
  return out;
}

/* لقطة من أول الفيديو: بنحمّله، بنستنى أول إطار، وبنرسمه على كانفس
   (الكانفس بيتصور في الـPDF زي أي صورة) */
function pdfVideoFrame(blob, cb) {
  var url = '', done = false;
  var finish = function (cv) {
    if (done) return;
    done = true;
    try { if (url) URL.revokeObjectURL(url); } catch (e) {}
    cb(cv || null);
  };
  try {
    url = URL.createObjectURL(blob);
    var v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.setAttribute('playsinline', '');
    var grab = function () {
      try {
        if (!v.videoWidth || !v.videoHeight) { finish(null); return; }
        var c = document.createElement('canvas');
        c.width = v.videoWidth;
        c.height = v.videoHeight;
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        finish(c);
      } catch (e) { finish(null); }
    };
    v.addEventListener('loadeddata', function () {
      try { v.currentTime = Math.min(0.25, (v.duration || 1) / 10); } catch (e) {}
      setTimeout(grab, 400);
    });
    v.addEventListener('seeked', grab);
    v.addEventListener('error', function () { finish(null); });
    v.src = url;
    setTimeout(function () { if (!done) grab(); }, 4500);
  } catch (e) { finish(null); }
}

/* الصور بتتحمّل قبل الرسم: الرسم نفسه متزامن، والكانفس مش بيستنى */
function pdfPreload(items, cb) {
  var pending = 0, done = false;
  function tick() { if (!done && --pending <= 0) { done = true; cb(); } }
  (items || []).forEach(function (it) {
    if (it && it.t === 'vid' && it.key) {
      pending++;
      try {
        getBlob(it.key).then(function (blob) {
          if (!blob) { tick(); return; }
          pdfVideoFrame(blob, function (cv) { if (cv) it.img = cv; tick(); });
        }).catch(function () { tick(); });
      } catch (e) { tick(); }
      return;
    }
    if (!it || it.t !== 'img' || !it.key) return;
    pending++;
    try {
      getBlob(it.key).then(function (blob) {
        if (!blob) { tick(); return; }
        return photoLoad(blob).then(function (im) {
          if (it.crop) {
            var cv = document.createElement('canvas');
            photoDraw(cv, im, photoEditState(it.crop), 1600);
            it.img = cv;
          } else it.img = im;
          tick();
        });
      }).catch(function () { tick(); });
    } catch (e) { tick(); }
  });
  if (!pending) { done = true; cb(); }
}

function pdfNoteFont() {
  var fam = 'Amiri, serif';
  try {
    var t = document.getElementById('edText');
    if (t) { var f = getComputedStyle(t).fontFamily; if (f) fam = f; }
  } catch (e) {}
  return fam;
}

/* الرسم: بترجّع مصفوفة صفحات، كل صفحة JPEG خام بمقاساتها */
function pdfRenderNote(title, paras, dateTxt, cb) {
  var fam = pdfNoteFont();
  var ML = 64, MR = 64, MT = 96, MB = 92;
  var bodyPt = 13.5, titlePt = 23, LH = bodyPt * 1.95;
  var maxW = PDF_PT_W - ML - MR;
  var cv = document.createElement('canvas');
  cv.width = Math.round(PDF_PT_W * PDF_SCALE);
  cv.height = Math.round(PDF_PT_H * PDF_SCALE);
  var ctx = cv.getContext('2d');
  var out = [], pageNo = 0, y = 0;

  function beginPage() {
    pageNo++;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(PDF_SCALE, PDF_SCALE);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, PDF_PT_W, PDF_PT_H);
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    y = MT;
  }

  function endPage() {
    /* توقيع صغير ورقم الصفحة، في سطر واحد هادي تحت */
    ctx.font = '8.5px ' + fam;
    ctx.fillStyle = '#9A9086';
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.fillText('السوانح', PDF_PT_W / 2, PDF_PT_H - 46);
    ctx.textAlign = 'left';
    ctx.direction = 'ltr';
    ctx.fillText(pdfArNum(pageNo), ML, PDF_PT_H - 46);
    var url = cv.toDataURL('image/jpeg', 0.92);
    var b64 = url.substring(url.indexOf(',') + 1);
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    out.push({ w: cv.width, h: cv.height, bytes: bytes });
  }

  function room() { return PDF_PT_H - MB; }

  function need(hgt) {
    if (y + hgt > room()) { endPage(); beginPage(); }
  }

  beginPage();

  if (title) {
    ctx.font = titlePt + 'px ' + fam;
    ctx.fillStyle = '#A9714A';
    var tl = pdfWrap(ctx, title, maxW);
    for (var i = 0; i < tl.length && i < 3; i++) {
      need(titlePt * 1.35);
      ctx.font = titlePt + 'px ' + fam;
      ctx.fillStyle = '#A9714A';
      ctx.fillText(tl[i], PDF_PT_W - MR, y + titlePt);
      y += titlePt * 1.35;
    }
    if (dateTxt) {
      ctx.font = '9.5px ' + fam;
      ctx.fillStyle = '#9A9086';
      need(20);
      ctx.fillText(dateTxt, PDF_PT_W - MR, y + 12);
      y += 22;
    }
    /* خط رفيع تحت العنوان */
    need(18);
    ctx.strokeStyle = '#E6DFD2';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(PDF_PT_W - MR, y + 8);
    ctx.lineTo(ML, y + 8);
    ctx.stroke();
    y += 22;
  }

  for (var p = 0; p < paras.length; p++) {
    var item = paras[p];
    if (item && (item.t === 'img' || item.t === 'vid')) {
      if (item.img) {
        var iw = item.img.naturalWidth || item.img.width || 0;
        var ih = item.img.naturalHeight || item.img.height || 0;
        if (iw && ih) {
          var tw = maxW * (Math.max(20, Math.min(100, +item.w || 78)) / 100);
          var th = tw * ih / iw;
          /* الصورة بتاخد اللي فاضل في الصفحة لو الفاضي معقول (٣٥٪ وأكتر)،
             وإلا بتنزل صفحة جديدة وتاخد ٦٢٪ منها. كده مايفضلش نص صفحة فاضي
             ورا صورة، ولا الكلام اللي بعدها يروح لصفحة لوحده. */
          var avail = room() - y - 16;
          var capH = PDF_PT_H * 0.62;
          var maxH = (avail >= PDF_PT_H * 0.35) ? Math.min(avail, capH) : Math.min(room() - MT - 24, capH);
          if (th > maxH) { th = maxH; tw = th * iw / ih; }
          if (tw > maxW) { tw = maxW; th = tw * ih / iw; }
          need(th + 16);
          var ix = (item.al === 'left') ? ML : (item.al === 'right' ? (PDF_PT_W - MR - tw) : (ML + (maxW - tw) / 2));
          try { ctx.drawImage(item.img, ix, y, tw, th); } catch (e) {}
          y += th;
          if (item.t === 'vid') {
            /* سطر صغير تحت اللقطة: ده فيديو، وطوله كام */
            var cap = 'فيديو' + (item.dur ? ' · ' + pdfDurLabel(item.dur) : '');
            ctx.font = '9px ' + fam;
            ctx.fillStyle = '#9A9086';
            ctx.direction = 'rtl';
            ctx.textAlign = 'center';
            need(18);
            ctx.fillText(cap, ix + tw / 2, y + 12);
            ctx.textAlign = 'right';
            y += 20;
          }
          y += 16;
        }
      }
      continue;
    }
    var para = String(item || '').trim();
    if (!para) continue;
    ctx.font = bodyPt + 'px ' + fam;
    var lines = pdfWrap(ctx, para, maxW);
    for (var l = 0; l < lines.length; l++) {
      need(LH);
      ctx.font = bodyPt + 'px ' + fam;
      ctx.fillStyle = '#2B2724';
      ctx.fillText(lines[l], PDF_PT_W - MR, y + bodyPt);
      y += LH;
    }
    y += LH * 0.6;
  }

  if (out.length === 0 || y > MT + 2) endPage();
  cb(out);
}

/* ملف PDF بسيط: صفحة لكل JPEG، من غير أي ضغط زيادة */
function pdfAssemble(pages) {
  var chunks = [], len = 0;
  function push(x) {
    var a;
    if (typeof x === 'string') {
      a = new Uint8Array(x.length);
      for (var i = 0; i < x.length; i++) a[i] = x.charCodeAt(i) & 0xff;
    } else a = x;
    chunks.push(a);
    len += a.length;
  }
  var n = pages.length;
  var total = 2 + n * 3;
  var offsets = new Array(total + 1);
  var pageIds = [], contIds = [], imgIds = [];
  for (var i = 0; i < n; i++) { pageIds.push(3 + i * 3); contIds.push(4 + i * 3); imgIds.push(5 + i * 3); }

  function obj(id, head, stream) {
    offsets[id] = len;
    push(id + ' 0 obj\n' + head);
    if (stream) { push('\nstream\n'); push(stream); push('\nendstream'); }
    push('\nendobj\n');
  }

  push('%PDF-1.4\n%\u00E2\u00E3\u00CF\u00D3\n');

  obj(1, '<< /Type /Catalog /Pages 2 0 R >>\n');
  var kids = pageIds.map(function (p) { return p + ' 0 R'; }).join(' ');
  obj(2, '<< /Type /Pages /Count ' + n + ' /Kids [' + kids + '] >>\n');

  for (var k = 0; k < n; k++) {
    var pg = pages[k];
    obj(pageIds[k], '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PDF_PT_W + ' ' + PDF_PT_H + ']' +
      ' /Resources << /XObject << /Im0 ' + imgIds[k] + ' 0 R >> /ProcSet [/PDF /ImageC] >>' +
      ' /Contents ' + contIds[k] + ' 0 R >>\n');
    var content = 'q ' + PDF_PT_W + ' 0 0 ' + PDF_PT_H + ' 0 0 cm /Im0 Do Q';
    obj(contIds[k], '<< /Length ' + content.length + ' >>\n', content);
    obj(imgIds[k], '<< /Type /XObject /Subtype /Image /Width ' + pg.w + ' /Height ' + pg.h +
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + pg.bytes.length + ' >>\n', pg.bytes);
  }

  var xref = len;
  var pad = function (v, n2) { var s = String(v); while (s.length < n2) s = '0' + s; return s; };
  push('xref\n0 ' + (total + 1) + '\n');
  push('0000000000 65535 f \n');
  for (var o = 1; o <= total; o++) push(pad(offsets[o] || 0, 10) + ' 00000 n \n');
  push('trailer\n<< /Size ' + (total + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');

  var all = new Uint8Array(len), at = 0;
  for (var c = 0; c < chunks.length; c++) { all.set(chunks[c], at); at += chunks[c].length; }
  return all;
}

/* الاسم من العنوان: من غير حروف تكسر اسم الملف */
function pdfFileName(title) {
  var base = String(title || '').replace(/[\\/:*?"<>|\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (base.length > 60) base = base.slice(0, 60).trim();
  if (!base) base = 'خاطرة';
  return base + '.pdf';
}

function pdfDownload(bytes, name) {
  var blob = new Blob([bytes], { type: 'application/pdf' });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.rel = 'noopener';
  a.style.position = 'fixed';
  a.style.left = '-9999px';
  document.body.appendChild(a);
  try { a.click(); } catch (e) {}
  setTimeout(function () {
    try { a.remove(); } catch (e) {}
    try { URL.revokeObjectURL(url); } catch (e) {}
  }, 20000);
}

/* الورقة القديمة: بقت احتياطي للمتصفح بس، لو الرسم فشل لأي سبب */
function pdfLegacyPrint(title, paras) {
  var old = document.getElementById('printPage');
  if (old) old.remove();
  var pg = document.createElement('div');
  pg.id = 'printPage';
  pg.dir = 'rtl';
  pg.innerHTML = (title ? '<h1>' + esc(title) + '</h1>' : '') +
    paras.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') +
    '<div class="pp-foot">السوانح</div>';
  document.body.appendChild(pg);
  document.body.classList.add('printing');
  setTimeout(function () {
    try { window.print(); } catch (e) {}
    setTimeout(function () {
      document.body.classList.remove('printing');
      var p2 = document.getElementById('printPage');
      if (p2) p2.remove();
    }, 800);
  }, 120);
}

function printEntry(entry) {
  if (!entry && ed.entry) flushSave();
  var id = (typeof ed !== 'undefined' && ed) ? ed.id : null;
  var en = entry || (S.entries || []).filter(function (x) { return x.id === id; })[0];
  if (!en) { toast('افتح الخاطرة الأول'); return; }
  var title = '';
  try { var ti = !entry && document.getElementById('edTitle'); title = (ti && ti.value || '').trim(); } catch (e) {}
  if (!title && typeof entryTitle === 'function') title = entryTitle(en) || '';
  var paras = pdfNoteItems(en);
  if (!paras.length) { toast('الخاطرة فاضية'); return; }
  var dateTxt = '';
  try {
    if (en.created && typeof fmtDate === 'function') dateTxt = fmtDate(en.created);
  } catch (e) {}

  var busy = (typeof corpusBusy === 'function');
  if (busy) { try { corpusBusy(true, 'بيجهّز الـ PDF…'); } catch (e) { busy = false; } }

  var finish = function () {
    if (busy) { try { corpusBusy(false); } catch (e) {} }
  };

  var go = function () {
    pdfPreload(paras, function () {
    try {
      pdfRenderNote(title, paras, dateTxt, function (pages) {
        if (!pages || !pages.length) { finish(); toast('مش عارف يعمل الـ PDF'); return; }
        var bytes;
        try { bytes = pdfAssemble(pages); } catch (e) { finish(); toast('مش عارف يعمل الـ PDF'); return; }
        pdfDownload(bytes, pdfFileName(title));
        finish();
        /* جوّه التطبيق أندرويد بيقول «اتحفظ»، في المتصفح التنزيل بيبان لوحده */
      });
    } catch (e) {
      finish();
      if (typeof RafiqNative === 'undefined') { pdfLegacyPrint(title, paras.map(function (x) { return (x && x.t) ? '' : x; }).filter(Boolean)); return; }
      toast('مش عارف يعمل الـ PDF');
    }
    });
  };

  /* الخط لازم يكون محمّل قبل الرسم، وإلا بيتكتب بخط تاني */
  try {
    if (document.fonts && document.fonts.ready) {
      var fam = pdfNoteFont();
      var ready = (document.fonts.load) ? document.fonts.load('20px ' + fam).catch(function () {}) : Promise.resolve();
      ready.then(function () { return document.fonts.ready; }).then(function () { setTimeout(go, 30); })
        .catch(function () { setTimeout(go, 30); });
      return;
    }
  } catch (e) {}
  setTimeout(go, 30);
}

(function () {
  function boot() {
    var row = document.getElementById('rowMore');
    if (!row || document.getElementById('printBtn')) return;
    var b = el('button', 'tb', '');
    b.id = 'printBtn';
    b.type = 'button';
    b.setAttribute('aria-label', 'تصدير الخاطرة PDF');
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9V3h12v6"></path><rect x="4" y="9" width="16" height="8" rx="2"></rect><path d="M8 17h8v4H8z"></path></svg><span class="lbl">PDF</span>';
    b.addEventListener('click', function (ev) { ev.stopPropagation(); printEntry(); });
    row.appendChild(b);
  }
  if (typeof openEditor === 'function') {
    var _o = openEditor;
    openEditor = function () {
      var r = _o.apply(this, arguments);
      setTimeout(function () { try { boot(); } catch (e) {} }, 60);
      return r;
    };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  window.addEventListener('load', boot);
})();
/* ============================================================
   اكتب: الصوت بلوك بيتسحب بين الفقرات، والتسجيل مربع صغير بيتوسّع
   - بلوك {t:'voice'} بقى ليه مقبض سحب على شماله، والسحب بيغيّر
     ترتيب الكتل في الخاطرة نفسها مش في الشاشة بس.
   - بلوك {t:'rec'}: مربع صغير فيه مايك، لما تدوس عليه يتوسّع
     جوه الخاطرة (ساعة + ابدأ/إيقاف/إنهاء)، ولما تخلص التسجيل
     بيتحول لمكانه في نفس البلوك اللي كنت بتسجل فيه.
   ============================================================ */
(function () {
  var MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"></rect><path d="M5 11a7 7 0 0 0 14 0M12 18v3"></path></svg>';
  var GRIP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6h.01M9 12h.01M9 18h.01M15 6h.01M15 12h.01M15 18h.01"></path></svg>';

  /* ===== ترتيب الكتل من الشاشة للخاطرة ===== */
  function commitOrder(node) {
    if (!ed.entry) return;
    var host = node.parentNode;
    if (!host) return;
    var bl = entryBlocks(ed.entry);
    if (!bl || !bl.length) return;
    var head = bl[0];
    var kids = Array.prototype.slice.call(host.children).filter(function (x) {
      return !x.classList.contains('eb-bar') && !x.classList.contains('eb-ins') && x.__blk;
    });
    var order = kids.map(function (k) { return k.__blk; });
    if (!order.length) return;
    bl.length = 0;
    bl.push(head);
    order.forEach(function (b) { bl.push(b); });
    try { saveNow(); } catch (e) { try { save(); } catch (e2) {} }
    renderFlow();
  }

  /* ===== مقبض السحب على بلوك الصوت ===== */
  /* مشغّل الصوت بتاع التطبيق، مش بتاع المتصفح */
  function appPlayer(node) {
    var native = node.querySelector('audio');
    if (!native || node.querySelector('.eb-aud')) return;
    native.style.display = 'none';
    native.removeAttribute('controls');
    var box = el('div', 'eb-aud');
    var play = el('button', 'eb-aud-play');
    play.type = 'button';
    play.setAttribute('aria-label', 'تشغيل');
    play.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"></path></svg>';
    var bar = el('div', 'eb-aud-bar');
    var fill = el('i', 'eb-aud-fill');
    bar.appendChild(fill);
    var time = el('span', 'eb-aud-time', '٠:٠٠');
    box.appendChild(play); box.appendChild(bar); box.appendChild(time);
    node.insertBefore(box, node.firstChild.nextSibling || null);
    function two(n) { n = Math.max(0, Math.floor(n || 0)); return ar(n); }
    function paint() {
      var d = native.duration, t = native.currentTime || 0;
      var pct = (d && isFinite(d)) ? Math.min(100, (t / d) * 100) : 0;
      fill.style.width = pct + '%';
      var mm = Math.floor(t / 60), ss = Math.floor(t % 60);
      time.textContent = ar(mm) + ':' + (ss < 10 ? '٠' : '') + ar(ss);
      var on = !native.paused && !native.ended;
      play.innerHTML = on
        ? '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="7" y="5" width="4" height="14" rx="1"></rect><rect x="13" y="5" width="4" height="14" rx="1"></rect></svg>'
        : '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"></path></svg>';
      play.setAttribute('aria-label', on ? 'إيقاف مؤقت' : 'تشغيل');
    }
    play.addEventListener('click', function (ev) {
      ev.stopPropagation();
      if (native.paused) { try { native.play(); } catch (e) {} } else { try { native.pause(); } catch (e) {} }
      paint();
    });
    bar.addEventListener('click', function (ev) {
      ev.stopPropagation();
      var r = bar.getBoundingClientRect();
      var d = native.duration;
      if (!d || !isFinite(d)) return;
      var frac = (ev.clientX - r.left) / r.width;
      if (document.dir === 'rtl' || getComputedStyle(box).direction === 'rtl') frac = 1 - frac;
      native.currentTime = Math.max(0, Math.min(d, d * frac));
      paint();
    });
    native.addEventListener('timeupdate', paint);
    native.addEventListener('loadedmetadata', paint);
    native.addEventListener('play', paint);
    native.addEventListener('pause', paint);
    native.addEventListener('ended', paint);
    paint();
  }

  function voiceHandle(node) {
    node.classList.add('eb-voice-row');
    try { appPlayer(node); } catch (e) {}
    if (!node.__audWatch) {
      node.__audWatch = 1;
      var mo = new MutationObserver(function () {
        if (node.querySelector('audio') && !node.querySelector('.eb-aud')) {
          try { appPlayer(node); } catch (e) {}
        }
      });
      mo.observe(node, { childList: true, subtree: true });
    }
    var h = el('button', 'eb-drag');
    h.type = 'button';
    h.setAttribute('aria-label', 'اسحب التسجيل لمكان تاني');
    h.innerHTML = GRIP;
    node.insertBefore(h, node.firstChild);
    var dragging = false;
    function move(ev) {
      if (!dragging) return;
      var host = node.parentNode;
      if (!host) return;
      var sibs = Array.prototype.slice.call(host.children).filter(function (x) {
        return x !== node && !x.classList.contains('eb-bar') && !x.classList.contains('eb-ins');
      });
      var before = host.querySelector('.eb-bar');
      var placed = false;
      for (var i = 0; i < sibs.length; i++) {
        var r = sibs[i].getBoundingClientRect();
        if (ev.clientY < r.top + r.height / 2) { host.insertBefore(node, sibs[i]); placed = true; break; }
      }
      if (!placed && before) host.insertBefore(node, before);
    }
    h.addEventListener('pointermove', move);
    function drop() {
      if (!dragging) return;
      dragging = false;
      node.classList.remove('eb-dragging');
      commitOrder(node);
    }
    /* السحب بيتم على مستوى النافذة، مش بقبضة على المقبض:
       القبضة بتضيع أول ما البلوك يتحرك في الشجرة، فالسحب كان بيقف
       بعد أول حركة (وده اللي خلاه ميت بماوس حقيقي) */
    h.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      dragging = true;
      node.classList.add('eb-dragging');
      window.addEventListener('pointermove', move, true);
      window.addEventListener('pointerup', stop, true);
      window.addEventListener('pointercancel', stop, true);
      window.addEventListener('blur', stop, true);
    });
    function stop() {
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', stop, true);
      window.removeEventListener('pointercancel', stop, true);
      window.removeEventListener('blur', stop, true);
      drop();
    }
    h.addEventListener('pointerup', drop);
    h.addEventListener('pointercancel', drop);
  }

  /* ===== بلوك التسجيل: مربع صغير بيتوسّع ===== */
  function recNode(b) {
    var wrap = el('div', 'eb-rec');
    wrap.__blk = b;
    var sq = el('button', 'eb-rec-sq');
    sq.type = 'button';
    sq.setAttribute('aria-label', 'تسجيل صوتي');
    sq.innerHTML = MIC;
    var panel = el('div', 'eb-rec-panel');
    panel.innerHTML =
      '<div class="rec-clock" id="recTime">٠:٠٠</div>' +
      '<div class="rec-state" id="recState">لسه مبدأتش</div>' +
      '<button class="rec-go" id="recGo" aria-label="ابدأ التسجيل">' + MIC + '</button>' +
      '<div class="rec-hint" id="recHint2">اضغط عشان تبدأ</div>' +
      '<div class="rec-actions">' +
        '<button class="btn" id="recPause" hidden>إيقاف مؤقت</button>' +
        '<button class="btn" id="recDone" hidden>إنهاء وحفظ</button>' +
      '</div>' +
      '<button class="t-quiet" id="recCancel">إلغاء</button>';
    wrap.appendChild(sq);
    wrap.appendChild(panel);

    sq.addEventListener('click', function (ev) {
      ev.stopPropagation();
      var open = wrap.classList.toggle('open');
      if (open) { recMode = 'idle'; recPaint(); }
    });
    $('#recGo', panel).addEventListener('click', function (ev) { ev.stopPropagation(); recBegin(); });
    $('#recPause', panel).addEventListener('click', function (ev) { ev.stopPropagation(); recTogglePause(); });
    $('#recDone', panel).addEventListener('click', function (ev) { ev.stopPropagation(); recDoneTap(); });
    $('#recCancel', panel).addEventListener('click', function (ev) {
      ev.stopPropagation();
      if (rec) { recDiscard = true; var r = rec; rec = null; try { r.stop(); } catch (e) {} }
      recMode = 'idle';
      if (recTick) { clearInterval(recTick); recTick = null; }
      recCleanupStream();
      dropRecBlock();
    });
    return wrap;
  }

  function dropRecBlock() {
    if (!ed.entry) return;
    var bl = entryBlocks(ed.entry);
    if (!bl) return;
    for (var i = bl.length - 1; i >= 0; i--) if (bl[i] && bl[i].t === 'rec') bl.splice(i, 1);
    try { saveNow(); } catch (e) {}
    renderFlow();
  }

  /* التسجيل بيحط الصوت مكان المربع نفسه، مش آخر الخاطرة */
  var _finish = recFinish;
  recFinish = function () {
    if (recTick) { clearInterval(recTick); recTick = null; }
    recCleanupStream();
    var dur = (rec && rec.__dur) || recSecs();
    var mime = (rec && rec.mimeType) || 'audio/webm';
    var blob = new Blob(recChunks, { type: mime });
    const wasDiscard = recDiscard, target = (rec && rec.__quickOwner) || null;
    rec = null; recMode = 'idle'; recStart = 0; recPauseTotal = 0; recPauseAt = 0; recDiscard = false;
    recChunks = [];
    if (wasDiscard || !quickMediaAllowed(target)) return;
    if (!ed.entry) { toast('مفيش خاطرة مفتوحة'); return; }
    if (blob.size < 900) { toast('التسجيل قصير جدًا'); return; }
    var recId = uid();
    const key = 'audio:' + ed.entry.id + ':' + recId, release = holdQuickMedia(target);
    putBlob(key, blob).then(function () {
      if (!quickMediaAllowed(target, key)) return;
      undoPush('تسجيل صوتي');
      registerQuickEntry();
      ed.entry.audio = true;
      var bl = entryBlocks(ed.entry) || (ed.entry.blocks = [{ t: 'text', v: '' }]);
      var at = -1;
      for (var i = 0; i < bl.length; i++) if (bl[i] && bl[i].t === 'rec') { at = i; break; }
      var voice = { t: 'voice', rec: recId, dur: dur };
      if (at >= 0) bl.splice(at, 1, voice, { t: 'text', v: '' });
      else bl.push(voice, { t: 'text', v: '' });
      ed.entry.updated = Date.now();
      saveNow();
      renderFlow();
      renderAudio(ed.entry);
      noteSaved('التسجيل بقى مع الخاطرة', true);
    }).catch(function () { toast('مش عارف أحفظ التسجيل'); }).finally(release);
  };

  /* زر المايك في شريط الأدوات: بيحط المربع الصغير جوه الخاطرة */
  function recSquareOpen() {
    if (!ed.entry) {
      try { newEntry(); } catch (e) { toast('افتح خاطرة الأول'); return; }
      setTimeout(function () { try { recSquareOpen(); } catch (e) {} }, 260);
      return;
    }
    var bl = entryBlocks(ed.entry) || (ed.entry.blocks = [{ t: 'text', v: '' }]);
    var has = false;
    for (var i = 0; i < bl.length; i++) if (bl[i] && bl[i].t === 'rec') has = true;
    if (!has) { bl.push({ t: 'rec' }); try { saveNow(); } catch (e) {} renderFlow(); }
    setTimeout(function () {
      var n = document.querySelector('.eb-rec');
      if (n && n.scrollIntoView) n.scrollIntoView({ block: 'center' });
    }, 80);
  }
  /* الزر مربوط بالدالة القديمة وقت التحميل، فبنعترض الضغطة قبلها */
  document.addEventListener('click', function (ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    if (t.closest('#recBtn')) {
      ev.preventDefault();
      ev.stopPropagation();
      recSquareOpen();
    }
  }, true);

  /* الساعة بأرقام عربية زي باقي التطبيق */
  var _paint = recPaint;
  recPaint = function () {
    _paint.apply(this, arguments);
    var t = document.getElementById('recTime');
    if (t) t.textContent = String(t.textContent || '').replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; });
  };

  /* ===== توصيل بلوك التسجيل برسم الكتل ===== */
  var _bn = blockNode;
  blockNode = function (b, idx) {
    if (b && b.t === 'rec') return recNode(b, idx);
    var node = _bn.apply(this, arguments);
    if (node) node.__blk = b;
    if (b && b.t === 'voice' && node) voiceHandle(node);
    return node;
  };

  /* شريحة «+ تسجيل صوتي» تحت الخاطرة تفتح المربع الصغير */
  window.addEventListener('load', function () {
    setTimeout(function () {
      var bar = document.querySelector('.eb-bar');
      if (!bar || bar.__recBound) return;
      bar.__recBound = 1;
      var chips = bar.querySelectorAll('.chip');
      if (chips[1]) chips[1].addEventListener('click', function () { toggleRec(); }, true);
    }, 600);
  });
})();
/* ============================================================
   اكتب: الإضافة بقت في مكانها.
   - تحت كل فقرة فيه «+» هادي: يفتح «صوت» و«صورة»، واللي تختاره
     بيتحط في المكان ده بالظبط، وبيتساب بعده سطر كتابة فاضي.
   - «+ صفحة» بقت «إضافة صورة» وبتاخد صورة بس.
   - الصوت اتشال من الصندوق اللي تحت (كان عرض تاني لنفس الحاجات)؛
     بقى في مكانه بس، ومعه مدّته.
   - تصدير الـPDF: الكنترولز مابتدخلش الورقة خالص.
   ============================================================ */
(function () {
  function bl() { return (typeof ed !== 'undefined' && ed && ed.entry) ? entryBlocks(ed.entry) : null; }

  function durLabel(sec) {
    sec = Math.max(0, Math.round(sec || 0));
    var m = Math.floor(sec / 60), s = sec % 60;
    var two = function (n) { return (n < 10 ? '٠' : '') + ar(n); };
    return ar(m) + ':' + two(s);
  }

  /* ===== إدراج في مكانه ===== */
  function insertRec(pos) {
    var list = bl();
    if (!list) { try { newEntry(); } catch (e) { toast('افتح خاطرة الأول'); } return; }
    var target = { t: 'rec' };
    list.splice(pos, 0, target);
    ed.entry.updated = Date.now();
    try { saveNow(); } catch (e) {}
    renderFlow();
    setTimeout(function () {
      var nodes = Array.prototype.slice.call(document.querySelectorAll('.eb-rec'));
      var n = nodes.filter(function (x) { return x.__blk === target; })[0] || nodes[nodes.length - 1];
      if (!n) return;
      var sq = n.querySelector('.eb-rec-sq');
      if (sq && !n.classList.contains('open')) sq.click();
      if (n.scrollIntoView) n.scrollIntoView({ block: 'center' });
    }, 90);
  }

  function insertImage(pos) {
    const target = quickMediaTarget();
    var list = bl();
    if (!list) { try { newEntry(); } catch (e) { toast('افتح خاطرة الأول'); } return; }
    var inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.style.display = 'none';
    document.body.appendChild(inp);
    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0];
      inp.remove();
      if (!f) return;
      if (!/^image\//.test(f.type || '')) { toast('ده مش ملف صورة'); return; }
      var id = uid();
      const release = holdQuickMedia(target);
      putBlob('emedia:' + id, new Blob([f], { type: f.type || 'image/jpeg' })).then(function () {
        if (!quickMediaAllowed(target, 'emedia:' + id)) return;
        undoPush('إضافة صورة');
        var l2 = bl();
        if (!l2) return;
        l2.splice(pos, 0,
          { t: 'page', key: 'emedia:' + id, kind: 'photo', name: f.name || '', mime: f.type || '', size: f.size },
          { t: 'text', v: '' });
        registerQuickEntry();
        ed.entry.updated = Date.now();
        saveNow();
        renderFlow();
        var texts = document.querySelectorAll('#edFlow .eb-text');
        var t = texts[pos - 1] || texts[texts.length - 1];
        if (t && t.focus) t.focus();
        noteSaved('الصورة اتضافت', true);
      }).catch(function () { toast('الصورة ماتحفظتش'); }).finally(release);
    });
    inp.click();
  }

  function insRow(pos) {
    var row = el('div', 'eb-ins');
    var plus = el('button', 'eb-ins-plus', '+');
    plus.type = 'button';
    plus.setAttribute('aria-label', 'ضيف صوت أو صورة أو فيديو هنا');
    var opts = el('div', 'eb-ins-opts');
    var v = el('button', 'chip', 'صوت');
    v.type = 'button';
    var i = el('button', 'chip', 'صورة');
    i.type = 'button';
    var vd = el('button', 'chip', 'فيديو');
    vd.type = 'button';
    v.addEventListener('click', function (e) { e.stopPropagation(); insertRec(pos); });
    i.addEventListener('click', function (e) { e.stopPropagation(); insertImage(pos); });
    vd.addEventListener('click', function (e) { e.stopPropagation(); insertVideo(pos); });
    opts.appendChild(v); opts.appendChild(i); opts.appendChild(vd);
    plus.addEventListener('click', function (e) { e.stopPropagation(); row.classList.toggle('open'); });
    row.appendChild(plus);
    row.appendChild(opts);
    return row;
  }

  /* ===== الرسم: صفوف الإضافة + الشريط اللي تحت ===== */
  var _rf = renderFlow;
  renderFlow = function () {
    _rf.apply(this, arguments);
    var host = document.getElementById('edFlow');
    if (!host || !ed || !ed.entry) return;
    var list = entryBlocks(ed.entry) || [];
    var bar = host.querySelector('.eb-bar');
    if (bar) {
      bar.innerHTML = '';
      var addImg = el('button', 'chip', 'إضافة صورة');
      addImg.type = 'button';
      addImg.addEventListener('click', function () { insertImage(bl() ? bl().length : 1); });
      var addVoice = el('button', 'chip', rec ? 'بتسجّل… اضغط للتوقف' : 'تسجيل صوتي');
      addVoice.type = 'button';
      addVoice.addEventListener('click', function () { insertRec(bl() ? bl().length : 1); });
      var addVid = el('button', 'chip', 'إضافة فيديو');
      addVid.type = 'button';
      addVid.addEventListener('click', function () { insertVideo(bl() ? bl().length : 1); });
      bar.appendChild(addImg);
      bar.appendChild(addVid);
      bar.appendChild(addVoice);
    }
    var nodes = Array.prototype.slice.call(host.children).filter(function (x) {
      return x !== bar && !x.classList.contains('eb-ins');
    });
    nodes.forEach(function (n) {
      var idx = (n.__blk && list.indexOf(n.__blk) >= 0) ? list.indexOf(n.__blk) : -1;
      var pos = idx > 0 ? idx : 1;
      host.insertBefore(insRow(pos), n);
    });
    if (bar) host.insertBefore(insRow(list.length), bar);
  };

  /* ===== الصوت في مكانه بس: مدّة على البلوك ===== */
  var _bn = blockNode;
  blockNode = function (b, idx) {
    var n = _bn.apply(this, arguments);
    try {
      if (b && b.t === 'voice' && n && b.dur && !n.querySelector('.eb-dur')) {
        n.appendChild(el('span', 'eb-dur', durLabel(b.dur)));
      }
    } catch (e) {}
    return n;
  };

  /* الصندوق اللي تحت (عرض تاني لنفس التسجيلات) بيتفضّى ويتشال من الشاشة */
  renderAudio = function () {
    var box = document.getElementById('edAudio');
    if (!box) return;
    box.innerHTML = '';
    box.style.display = 'none';
  };

  /* ===== الـPDF: الكنترولز ماتطلعش في الورقة ===== */
  var _pp = pdfNoteParas;
  pdfNoteParas = function (en) {
    var out = [];
    ['edText', 'edFlow'].forEach(function (id) {
      var host = document.getElementById(id);
      if (!host) return;
      Array.prototype.forEach.call(host.children, function (k) {
        var cls = String(k.className || '');
        if (/(^|\s)(eb-bar|eb-ins|eb-rec)(\s|$)/.test(cls)) return;
        if (/(^|\s)eb-voice(\s|$)/.test(cls)) {
          var vb = k.__blk;
          out.push('تسجيل صوتي' + (vb && vb.dur ? ' · ' + durLabel(vb.dur) : ''));
          return;
        }
        var tag = (k.tagName || '').toLowerCase();
        if (tag === 'canvas' || tag === 'script' || tag === 'style') return;
        var c = k.cloneNode(true);
        Array.prototype.forEach.call(c.querySelectorAll('.eb-tools,.eb-aud,.eb-drag,.eb-ins,.eb-bar,.eb-rec,.chip,.t-quiet'), function (x) { x.remove(); });
        var t = (c.innerText || c.textContent || '').replace(/\u00a0/g, ' ').trim();
        if (t) out.push(t);
      });
    });
    if (!out.length) {
      var s = String((en && en.plain) || '').trim();
      if (s) s.split(/\n+/).forEach(function (x) { x = x.trim(); if (x) out.push(x); });
    }
    return out;
  };
})();
/* ============================================================
   فيديو في الخاطرة
   بلوك عادي في وسط الكلام، بنفس تحكم الصورة والتسجيل الصوتي:
   صغير/وسط/كبير، يمين/وسط/شمال، فوق/تحت، وحذف.
   الملف نفسه بيتخزن في IndexedDB (مش في نص الخاطرة): الخاطرة في
   localStorage ومساحتها صغيرة، والفيديو بياخد مكانه لوحده على الجهاز.
   الـPDF مابيشيلش فيديو، فبيطلع منه لقطة من أوله ومكتوب جنبها مدّته.
   ============================================================ */
var VID_MAX_MB = 60;

function vidDurLabel(sec) {
  sec = Math.max(0, Math.round(sec || 0));
  var m = Math.floor(sec / 60), s = sec % 60;
  var two = function (n) { return (n < 10 ? '٠' : '') + ar(n); };
  return ar(m) + ':' + two(s);
}

/* مدّة المقطع: بنقراها من الملف نفسه قبل ما نحفظ البلوك */
function vidReadDur(blob, cb) {
  var url = '';
  var done = false;
  var finish = function (d) {
    if (done) return;
    done = true;
    try { if (url) URL.revokeObjectURL(url); } catch (e) {}
    cb(isFinite(d) && d > 0 ? d : 0);
  };
  try {
    url = URL.createObjectURL(blob);
    var v = document.createElement('video');
    v.preload = 'metadata';
    v.muted = true;
    v.playsInline = true;
    v.addEventListener('loadedmetadata', function () { finish(v.duration); });
    v.addEventListener('error', function () { finish(0); });
    v.src = url;
    setTimeout(function () { finish(0); }, 5000);
  } catch (e) { finish(0); }
}

function insertVideo(pos) {
  const target = quickMediaTarget();
  var list = (typeof ed !== 'undefined' && ed && ed.entry) ? entryBlocks(ed.entry) : null;
  if (!list) { try { newEntry(); } catch (e) { toast('افتح خاطرة الأول'); } return; }
  var inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = 'video/*';
  inp.style.display = 'none';
  document.body.appendChild(inp);
  inp.addEventListener('change', function () {
    var f = inp.files && inp.files[0];
    inp.remove();
    if (!f) return;
    if (!/^video\//.test(f.type || '')) { toast('ده مش ملف فيديو'); return; }
    if (f.size > VID_MAX_MB * 1024 * 1024) {
      toast('الفيديو أكبر من ' + ar(VID_MAX_MB) + ' ميجا — صوّر مقطع أقصر');
      return;
    }
    var id = uid();
    var key = 'emedia:' + id;
    var blob = new Blob([f], { type: f.type || 'video/mp4' });
    const release = holdQuickMedia(target);
    putBlob(key, blob).then(function () {
      vidReadDur(blob, function (dur) {
        release();
        if (!quickMediaAllowed(target, key)) return;
        var l2 = (typeof ed !== 'undefined' && ed && ed.entry) ? entryBlocks(ed.entry) : null;
        if (!l2) return;
        undoPush('إضافة فيديو');
        var blk = { t: 'page', key: key, kind: 'video', name: f.name || '', mime: f.type || 'video/mp4', size: f.size, w: 78, al: 'center' };
        if (dur) blk.dur = dur;
        l2.splice(pos, 0, blk, { t: 'text', v: '' });
        registerQuickEntry();
        ed.entry.updated = Date.now();
        saveNow();
        renderFlow();
        var texts = document.querySelectorAll('#edFlow .eb-text');
        var t = texts[pos - 1] || texts[texts.length - 1];
        if (t && t.focus) t.focus();
        noteSaved('الفيديو اتضاف', true);
      });
    }).catch(function () { release();
      var bar = document.getElementById('saveWarn');
      if (bar) {
        bar.querySelector('.sw-txt').textContent = 'مش قادر أحفظ الفيديو — المساحة على الجهاز اتملّت.';
        bar.classList.add('on');
      }
      toast('الفيديو ماتحفظش');
    });
  });
  inp.click();
}
/* تعديل الصورة بيحفظ الإطار فقط؛ ملف الصورة الأصلي ما بيتغيرش. */
const PHOTO_RATIOS = { free: 0, square: 1, wide: 4/3, tall: 3/4 };
function photoEditState(raw) {
  if (typeof raw === 'string') { try { raw = JSON.parse(raw); } catch (e) { raw = null; } }
  raw = raw || {};
  const clamp = (v, lo, hi, d) => Number.isFinite(+v) && v != null ? Math.max(lo, Math.min(hi, +v)) : d;
  return { r: Math.round(clamp(raw.r, 0, 3, 0)), a: Object.prototype.hasOwnProperty.call(PHOTO_RATIOS, raw.a) ? raw.a : 'free',
    z: clamp(raw.z, 1, 4, 1), x: clamp(raw.x, 0, 1, .5), y: clamp(raw.y, 0, 1, .5) };
}
function photoFrame(im, s) {
  const iw = im.naturalWidth, ih = im.naturalHeight;
  const w = s.r % 2 ? ih : iw, h = s.r % 2 ? iw : ih;
  const a = PHOTO_RATIOS[s.a] || w / h;
  const cw = Math.min(w, h * a) / s.z, ch = cw / a;
  const x = Math.max(0, Math.min(w - cw, w * s.x - cw / 2));
  const y = Math.max(0, Math.min(h - ch, h * s.y - ch / 2));
  return { iw, ih, w, h, cw, ch, x, y };
}
function photoDraw(c, im, s, limit) {
  const f = photoFrame(im, s), scale = Math.min(1, limit / Math.max(f.cw, f.ch));
  c.width = Math.max(1, Math.round(f.cw * scale));
  c.height = Math.max(1, Math.round(f.ch * scale));
  const g = c.getContext('2d');
  g.scale(c.width / f.cw, c.height / f.ch);
  g.translate(-f.x + [0, f.ih, f.iw, 0][s.r], -f.y + [0, 0, f.ih, f.iw][s.r]);
  g.rotate(s.r * Math.PI / 2);
  g.drawImage(im, 0, 0);
  return f;
}
function photoLoad(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob), im = new Image();
    im.onload = () => { URL.revokeObjectURL(url); resolve(im); };
    im.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image')); };
    im.src = url;
  });
}
function photoEditSheet(key, edit, w, al, apply, inline, cap) {
  let s = photoEditState(edit), im, frame, drag;
  const original = photoEditState();
  openSheet('<h2>تعديل الصورة</h2><div class="sh-sub">قصّ أو لفّ الصورة. الأصل محفوظ وتقدر ترجّعه.</div>' +
    '<div class="pe-preview"><canvas id="peCanvas" aria-label="معاينة القص" tabindex="0"></canvas><span id="peStatus" role="status">بنفتح الصورة…</span></div>' +
    '<div class="pe-hint">اسحب المعاينة عشان تحرّك الصورة جوّه الإطار.</div>' +
    '<div class="range-row pe-row" id="peRatios" aria-label="شكل الإطار"></div>' +
    (inline ? '' : '<label class="pe-capw" for="peCap"><span>عنوان تحت الصورة (اختياري)</span><input id="peCap" type="text" dir="auto" maxlength="120" autocomplete="off" placeholder="مثال: البندول البسيط"></label>') +
    '<label class="pe-zoom" for="peZoom">تقريب <input id="peZoom" type="range" min="100" max="400" step="1" dir="ltr"><output id="pePct"></output></label>' +
    '<div class="range-row pe-row"><button class="chip" type="button" id="peRotate">لفّ ٩٠°</button><button class="chip" type="button" id="peReset">رجّع الأصل</button></div>' +
    '<div class="nt-any"><div class="nt-any-h">الحجم في الخاطرة</div><div class="range-row pe-row" id="peSize"></div>' +
    (inline ? '' : '<div class="nt-any-h">مكان الصورة</div><div class="range-row pe-row" id="peAlign"></div>') + '</div>' +
    '<div class="sheet-actions"><button class="btn" type="button" id="peApply" disabled>احفظ التعديل</button><button class="btn ghost" type="button" id="peCancel">إلغاء</button>' +
    (inline ? '<button class="btn ghost" type="button" id="peDelete">حذف الصورة</button>' : '') + '</div>', sh => {
    const cv = $('#peCanvas', sh), status = $('#peStatus', sh), zoom = $('#peZoom', sh), ok = $('#peApply', sh), capIn = $('#peCap', sh);
    if (capIn) capIn.value = cap || '';
    function chips(host, pairs, value, change, paint) {
      if (!host) return;
      pairs.forEach(([v, label]) => {
        const b = el('button', 'chip', label); b.type = 'button';
        b.addEventListener('click', () => { change(v); if (paint) paint(); else select(); }); host.appendChild(b);
      });
      function select() { [...host.children].forEach((b,i) => { const on = value() === pairs[i][0]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); }
      select(); return select;
    }
    function paint() {
      if (im) frame = photoDraw(cv, im, s, 760);
      zoom.value = Math.round(s.z * 100);
      $('#pePct', sh).textContent = ar(zoom.value) + '٪';
      paintRatios();
      try { hint(); } catch (e) {}
    }
    const paintRatios = chips($('#peRatios', sh), [['free','الأصلي'],['square','مربّع'],['wide','عرضي'],['tall','طولي']], () => s.a, v => { s.a = v; }, paint);
    chips($('#peSize', sh), [[inline ? 30 : 55,'صغيرة'],[inline ? 55 : 78,'وسط'],[100,'كبيرة']], () => w, v => { w = v; });
    chips($('#peAlign', sh), [['right','يمين'],['center','وسط'],['left','شمال']], () => al, v => { al = v; });
    zoom.addEventListener('input', () => { s.z = +zoom.value / 100; paint(); });
    $('#peRotate', sh).onclick = () => { s = { ...s, r: (s.r + 1) % 4, x: 1 - s.y, y: s.x }; paint(); };
    $('#peReset', sh).onclick = () => { s = { ...original }; paint(); };
    $('#peCancel', sh).onclick = closeSheet;
    if (inline) $('#peDelete', sh).onclick = inline;
    ok.onclick = () => { if (apply(s, w, al, capIn ? capIn.value.trim() : undefined)) { closeSheet(); noteSaved('تعديل الصورة اتحفظ'); } };
    const ptrs = new Map();
    let base = null;
    function hint() {
      const h = $('.pe-hint', sh);
      if (!h || !frame) return;
      const room = (frame.cw < frame.w - 1) || (frame.ch < frame.h - 1);
      const txt = room
        ? 'اسحب الصورة عشان تحرّكها جوه الإطار، وبإصبعين تكبّر وتصغّر.'
        : 'الصورة مالية الإطار — كبّرها بإصبعين (أو اختار شكل تاني) وبعد كده اسحب.';
      if (h.textContent !== txt) h.textContent = txt;
    }
    function moveBy(dx, dy) {
      if (!frame) return;
      s.x = Math.max(frame.cw / 2, Math.min(frame.w - frame.cw / 2, frame.x + frame.cw / 2 - dx * frame.cw)) / frame.w;
      s.y = Math.max(frame.ch / 2, Math.min(frame.h - frame.ch / 2, frame.y + frame.ch / 2 - dy * frame.ch)) / frame.h;
      paint();
    }
    function zoomAt(mx, my, nz) {
      if (!frame || !im) return;
      const rect = cv.getBoundingClientRect();
      const rx = Math.max(0, Math.min(1, (mx - rect.left) / Math.max(1, rect.width)));
      const ry = Math.max(0, Math.min(1, (my - rect.top) / Math.max(1, rect.height)));
      const imgX = frame.x + rx * frame.cw, imgY = frame.y + ry * frame.ch;
      const z = Math.max(1, Math.min(4, nz));
      const f2 = photoFrame(im, { ...s, z });
      s.z = z;
      s.x = Math.max(0, Math.min(1, (imgX - rx * f2.cw + f2.cw / 2) / f2.w));
      s.y = Math.max(0, Math.min(1, (imgY - ry * f2.ch + f2.ch / 2) / f2.h));
      paint();
    }
    function midPt() {
      const a = [...ptrs.values()];
      let x = 0, y = 0;
      a.forEach(p => { x += p.x; y += p.y; });
      return { x: x / Math.max(1, a.length), y: y / Math.max(1, a.length) };
    }
    function spread() {
      const a = [...ptrs.values()];
      return a.length < 2 ? 1 : (Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1);
    }
    cv.addEventListener('pointerdown', e => {
      if (!frame) return;
      try { cv.setPointerCapture(e.pointerId); } catch (er) {}
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (e.cancelable) e.preventDefault();
      if (ptrs.size >= 2) { drag = null; base = { z: s.z, d: spread(), mid: midPt() }; }
      else { base = null; drag = [e.pointerId, e.clientX, e.clientY]; }
    });
    cv.addEventListener('pointermove', e => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (e.cancelable) e.preventDefault();
      const rect = cv.getBoundingClientRect();
      if (ptrs.size >= 2 && base) {
        const m = midPt();
        zoomAt(m.x, m.y, base.z * (spread() / base.d));
        const dx = (m.x - base.mid.x) / Math.max(1, rect.width), dy = (m.y - base.mid.y) / Math.max(1, rect.height);
        if (dx || dy) { moveBy(dx, dy); base.mid = m; }
      } else if (drag && drag[0] === e.pointerId) {
        moveBy((e.clientX - drag[1]) / Math.max(1, rect.width), (e.clientY - drag[2]) / Math.max(1, rect.height));
        drag = [e.pointerId, e.clientX, e.clientY];
      }
    });
    function endPtr(e) {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.delete(e.pointerId);
      if (drag && drag[0] === e.pointerId) drag = null;
      if (ptrs.size === 1) { const id = [...ptrs.keys()][0], p = ptrs.get(id); drag = [id, p.x, p.y]; base = null; }
      if (!ptrs.size) base = null;
    }
    cv.addEventListener('pointerup', endPtr);
    cv.addEventListener('pointercancel', endPtr);
    cv.onkeydown = e => {
      const d = { ArrowLeft:[-.05,0], ArrowRight:[.05,0], ArrowUp:[0,-.05], ArrowDown:[0,.05] }[e.key];
      if (d) { e.preventDefault(); moveBy(...d); }
    };
    paint();
    getBlob(key).then(b => { if (!b) throw new Error('missing'); return photoLoad(b); }).then(i => {
      if (!cv.isConnected) return;
      im = i; status.hidden = true; paint(); ok.disabled = false;
    }).catch(() => { status.textContent = 'الصورة مش متاحة على الجهاز.'; });
  });
}
function photoBlockSheet(b) {
  const en = ed.entry;
  photoEditSheet(b.key, b.crop, b.w || 78, b.al || 'center', (crop, w, al, cap) => {
    if (ed.entry !== en || !entryBlocks(en).includes(b)) return false;
    flushSave();
    const old = { crop: b.crop, w: b.w, al: b.al, cap: b.cap, updated: en.updated };
    Object.assign(b, { crop, w, al });
    if (cap !== undefined) { if (cap) b.cap = cap; else delete b.cap; }
    en.updated = Date.now();
    if (!saveNow()) { en.updated = old.updated; delete old.updated; Object.assign(b, old); return false; }
    renderFlow(); return true;
  }, false, b.cap || '');
}
/* مجلدات الخواطر: المكان بيتحفظ مع كل خاطرة، من غير نقل نصها أو ملفاتها. */
let writeFolderId = '';
const NOTE_FOLDER_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/></svg>';
function noteFolders() { return Array.isArray(S.noteFolders) ? S.noteFolders.filter(f => f && f.id && typeof f.name === 'string' && f.name.trim()) : []; }
function noteFolder(id) { return id ? noteFolders().find(f => f.id === id) || null : null; }
function noteCount(n) { return ar(n) + ' ' + (n === 1 ? 'خاطرة' : n === 2 ? 'خاطرة' : n >= 3 && n <= 10 ? 'خواطر' : 'خاطرة'); }
function switchNoteFolder(id) {
  writeFolderId = noteFolder(id) ? id : '';
  renderEntries();
  const sc = $('#s-write'); if (sc) sc.scrollTop = 0;
  window.scrollTo(0, 0);
}
const NF_COLOR_NAMES = ['زيتوني','أزرق هادي','بني','رملي','شوكولاتة','موف هادي','أخضر رمادي'];
const NF_STYLES = [
  ['tab','مجلد',NOTE_FOLDER_ICON],
  ['book','دفتر','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3" width="15" height="18" rx="2"/><path d="M9 3v18m3-12h5m-5 4h5"/></svg>'],
  ['stack','ورق','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3h8l4 4v11H7zM15 3v5h4M4 7v14h12M10 12h6m-6 3h6"/></svg>'],
  ['ring','حلقة','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="3" width="13" height="18" rx="2"/><path d="M3.4 7.5h2.2M3.4 12h2.2M3.4 16.5h2.2"/></svg>'],
  ['line','شريط','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M4 17.2h16"/></svg>'],
  ['round','دائري','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="7.5"/><path d="M8 12h8"/></svg>']
];
/* ألوان خلفية المجلد: بتمتزج مع ورقة الثيم عشان تفضل هادية في الليل والنهار */
const NF_BGS = [['#C9B79A','رملي'],['#A8B79A','زيتوني'],['#A9B6C4','أزرق'],['#C4A9B6','وردي'],['#B7AEC4','موف'],['#C9A98F','طيني']];
function nfLook(f, i) {
  return {color: Number.isInteger(f.color) && f.color >= 0 && f.color < COLORS.length ? f.color : Math.max(0,i) % COLORS.length,
    shape: NF_STYLES.some(x => x[0] === f.shape) ? f.shape : 'tab'};
}
function nfCardPaint(card, name, count, look, f) {
  card.dataset.shape = look.shape;
  card.style.setProperty('--folder-tab', COLORS[look.color]);
  const bg = f && Number.isInteger(f.bg) && NF_BGS[f.bg] ? NF_BGS[f.bg] : null;
  card.classList.toggle('has-bg', !!bg);
  if (bg) card.style.setProperty('--folder-bg', 'color-mix(in srgb, var(--card) 80%, ' + bg[0] + ')');
  else card.style.removeProperty('--folder-bg');
  const style = NF_STYLES.find(x => x[0] === look.shape);
  card.replaceChildren(el('span','nf-tab'), el('span','nf-icon',style[2]));
  const label = el('bdi','nf-name'); label.textContent = name;
  card.append(label, el('span','nf-count',noteCount(count)));
}
function noteFolderForm(current) {
  const look = nfLook(current || {}, current ? noteFolders().findIndex(f => f.id === current.id) : noteFolders().length);
  openSheet(sheetHead(current ? 'إعدادات المجلد' : 'مجلد جديد', current ? 'غيّر الاسم أو اللون أو الشكل.' : 'اختار اسم يسهّل عليك تلاقي الخواطر اللي جواه.') +
    '<form id="nfForm" novalidate><label class="nf-label" for="nfName">اسم المجلد</label>' +
    '<input class="sheet-ta" id="nfName" type="text" dir="auto" maxlength="60" autocomplete="off">' +
    (current ? '<div id="nfPreview" class="nf-card nf-preview" aria-label="معاينة المجلد"></div>' +
      '<fieldset class="nf-setting"><legend>اللون</legend><div id="nfColors" class="nf-swatches"></div><p id="nfColorName" class="nf-label"></p></fieldset>' +
      '<fieldset class="nf-setting"><legend>الشكل</legend><div id="nfShapes" class="range-row"></div></fieldset>' : '') +
    '<p class="sh-sub" id="nfError" role="alert" hidden></p>' +
    '<div class="sheet-actions"><button class="btn" type="submit">' + (current ? 'احفظ التعديلات' : 'أنشئ المجلد') + '</button>' +
    '<button class="btn ghost" type="button" id="nfCancel">إلغاء</button></div>' +
    (current ? '<button class="t-quiet" type="button" id="nfRemove">احذف المجلد</button>' : '') + '</form>', sh => {
      const inp = $('#nfName', sh), err = $('#nfError', sh);
      inp.value = current ? current.name : '';
      if (!current) inp.focus();
      if (current) {
        const count = S.entries.filter(e => e.folderId === current.id).length;
        const colors = $('#nfColors', sh), shapes = $('#nfShapes', sh);
        const paint = () => {
          nfCardPaint($('#nfPreview', sh), inp.value.trim() || current.name, count, look);
          Array.from(colors.children).forEach((b, i) => b.setAttribute('aria-pressed', String(look.color === i)));
          Array.from(shapes.children).forEach((b,i) => { const on = look.shape === NF_STYLES[i][0]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
          $('#nfColorName', sh).textContent = NF_COLOR_NAMES[look.color];
        };
        COLORS.forEach((color, i) => {
          const b = el('button','nf-swatch'); b.type = 'button'; b.style.setProperty('--swatch',color);
          b.setAttribute('aria-label',NF_COLOR_NAMES[i]); b.title = NF_COLOR_NAMES[i];
          b.onclick = () => { look.color = i; paint(); }; colors.append(b);
        });
        NF_STYLES.forEach(([id, title, icon]) => {
          const b = el('button','chip nf-shape',icon + '<span>' + title + '</span>'); b.type = 'button';
          b.onclick = () => { look.shape = id; paint(); }; shapes.append(b);
        });
        inp.addEventListener('input', paint);
        $('#nfRemove', sh).onclick = () => removeNoteFolder(current);
        paint();
      }
      $('#nfCancel', sh).onclick = closeSheet;
      $('#nfForm', sh).onsubmit = e => {
        e.preventDefault();
        const name = inp.value.trim().replace(/\s+/g, ' '), list = noteFolders(), old = S.noteFolders;
        function fail(msg) { err.textContent = msg; err.hidden = false; inp.focus(); }
        if (!name) { fail('اكتب اسم للمجلد الأول.'); return; }
        if (list.some(f => (!current || f.id !== current.id) && f.name.toLowerCase() === name.toLowerCase())) { fail('فيه مجلد بالاسم ده. اختار اسم تاني.'); return; }
        const id = current ? current.id : uid();
        S.noteFolders = current ? list.map(f => f.id === id ? { ...f, name, ...look } : f) : [...list, { id, name, ...look }];
        if (!saveNow()) { S.noteFolders = old; fail('التعديلات ما اتحفظتش.'); return; }
        closeSheet(); switchNoteFolder(id); toast(current ? 'التعديلات اتحفظت' : 'المجلد اتعمل');
      };
    });
}
function removeNoteFolder(f) {
  confirmSheet('تحذف المجلد؟', 'الخواطر اللي جواه هترجع للخواطر العامة من غير ما يتحذف منها حاجة.', 'احذف المجلد', () => {
    const old = S.noteFolders, moved = S.entries.filter(e => e.folderId === f.id);
    moved.forEach(e => { delete e.folderId; });
    S.noteFolders = noteFolders().filter(x => x.id !== f.id);
    if (!saveNow()) { moved.forEach(e => { e.folderId = f.id; }); S.noteFolders = old; return; }
    switchNoteFolder(''); toast('المجلد اتحذف والخواطر رجعت للعامة');
  });
}
function moveNoteSheet(en) {
  const list = noteFolders();
  const selected = noteFolder(en.folderId)?.id || '';
  openSheet(sheetHead('انقل الخاطرة', 'اختار مكانها. النص والمرفقات هيفضلوا زي ما هم.') +
    '<div id="nfMoveTargets"></div><div class="sheet-actions"><button class="btn ghost" id="nfCancel" type="button">إلغاء</button></div>', sh => {
      const box = $('#nfMoveTargets', sh);
      [{id:'', name:'الخواطر العامة'}, ...list].forEach(f => {
        const row = el('button', 'set-row nf-move-row'); row.type = 'button';
        const label = el('span','sr-l'); label.textContent = f.name; label.dir = 'auto'; row.append(label);
        if (f.id === selected) { row.append(el('span','sr-r','مكانها الحالي')); row.disabled = true; }
        row.onclick = () => {
          if (f.id && !noteFolder(f.id)) return;
          const old = en.folderId;
          if (f.id) en.folderId = f.id; else delete en.folderId;
          if (!saveNow()) { if (old === undefined) delete en.folderId; else en.folderId = old; return; }
          closeSheet(); renderEntries(); toast(f.id ? 'الخاطرة اتنقلت لـ' + f.name : 'الخاطرة رجعت للعامة');
        };
        box.append(row);
      });
      if (!list.length) box.append(el('div','area-note','اعمل مجلد جديد الأول لو عايز تنقل الخاطرة من العامة.'));
      $('#nfCancel', sh).onclick = closeSheet;
    });
}
function renderNoteFolders(all) {
  const srt = kSetDefaults();
  const lastIn = (fid) => S.entries.reduce((m,e) => (e.folderId===fid ? Math.max(m, e.updated||0) : m), 0);
  const folders = noteFolders().slice().sort((a,b) => {
    if(srt.folderSort==='modified') return lastIn(b.id)-lastIn(a.id);
    return String(a.name).localeCompare(String(b.name),'ar');
  });
  const active = folders.find(f => f.id === writeFolderId), folderMap = new Map(folders.map(f => [f.id,0]));
  window.__kFolderForm = noteFolderForm;
  all.forEach(e => { if (folderMap.has(e.folderId)) folderMap.set(e.folderId, folderMap.get(e.folderId) + 1); });
  if (!active) writeFolderId = '';
  $('#writeTitle').textContent = active ? active.name : 'خواطري';
  $('#writeSub').textContent = active ? noteCount(folderMap.get(active.id)) : (ar(folders.length) + ' مجلد · ' + noteCount(all.length));
  $('#nfBack').hidden = !active; $('#nfNew').hidden = !!active; $('#nfOptions').hidden = !active;
  $('#nfBack').onclick = () => switchNoteFolder(''); $('#nfNew').onclick = () => noteFolderForm();
  $('#nfOptions').onclick = () => { if (active) noteFolderForm(active); };
  $('#newEntry span').textContent = 'خاطرة جديدة';
  $('#nfGeneral').hidden = !!active;
  const grid = $('#nfGrid'); grid.hidden = !!active || !folders.length; grid.replaceChildren();
  if (!active) folders.forEach((f,i) => {
    const card = el('button', 'nf-card'); card.type = 'button'; card.dataset.folder = f.id;
    nfCardPaint(card, f.name, folderMap.get(f.id), nfLook(f, i), f);
    if (window.kFolderDecorate) { try { window.kFolderDecorate(card, f); } catch (e) {} }
    card.onclick = () => switchNoteFolder(f.id); grid.append(card);
  });
  return all.filter(e => active ? e.folderId === active.id : !folderMap.has(e.folderId));
}

function kBindEditor(){
  // اكتب
  $('#newEntry').addEventListener('click', openQuickEntry);
  $('#editor').addEventListener('input', quickTextInput, true);
  $('#editor').addEventListener('compositionend', e => {
    if (!quickDraft) return;
    quickTextInput(e);
    if (!quickDraft) scheduleSave();
  });
  $('#edBack').addEventListener('click', closeEditor);
  $('#edDelete').addEventListener('click', () => {
    if (!ed.entry) return;
    const id = ed.entry.id;
    confirmSheet('حذف الخاطرة؟', 'هتتشال من الجهاز، ومش هترجع تاني.', 'احذف', () => {
      S.entries = S.entries.filter(x => x.id !== id);
      save();
      closeEditor();
      purgeInk(id);
      toast('اتشالت');
    });
  });
  $('#edFont').addEventListener('change', () => {
    applyEntryFont();
    if (ed.entry) { ed.entry.font = $('#edFont').value; save(); }
  });
  $('#edPageBtn').addEventListener('click', () => pageSheet(id => applyPage(id)));
  $('#edText').addEventListener('input', () => { if (!quickDraft) scheduleSave(); if (cv && !pen.on) sizeInk(false); try{ kTplRender(); }catch(e){} });
  $('#edText').addEventListener('paste', e => {
    e.preventDefault();
    const txt = (e.clipboardData || window.clipboardData).getData('text/plain') || '';
    const html = txt.split(/\n{2,}/).map(p => '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>').join('');
    document.execCommand('insertHTML', false, html);
    if (!quickDraft) scheduleSave();
  });
  $$('[data-cmd]').forEach(b => b.addEventListener('click', () => {
    const cmd = b.dataset.cmd;
    const t = $('#edText');
    t.focus();
    if (cmd === 'bold') document.execCommand('bold');
    else if (cmd === 'ul') document.execCommand('insertUnorderedList');
    else if (cmd === 'h2') {
      const sel = window.getSelection();
      let node = sel && sel.anchorNode;
      while (node && node.nodeType === 3) node = node.parentNode;
      const inH = node && node.tagName === 'H2';
      document.execCommand('formatBlock', false, inH ? '<p>' : '<h2>');
    } else if (cmd === 'quote') {
      const sel = window.getSelection();
      let node = sel && sel.anchorNode;
      while (node && node.nodeType === 3) node = node.parentNode;
      const inQ = node && node.tagName === 'BLOCKQUOTE';
      document.execCommand('formatBlock', false, inQ ? '<p>' : '<blockquote>');
    }
    if (!quickDraft) scheduleSave();
  }));

  // القلم
  $('#penBtn').addEventListener('click', () => {
    pen.on = !pen.on;
    if (pen.on) { pen.erase = false; sizeInk(true); }
    syncPenUI();
    if (pen.on) toast('القلم شغّال — ارسم فوق الكلام');
  });
  $('#eraserBtn').addEventListener('click', () => {
    pen.on = true; pen.erase = !pen.erase;
    syncPenUI();
    if (!pen.erase) toast('القلم رجع');
  });
  $$('.wd').forEach(b => b.addEventListener('click', () => {
    pen.w = +b.dataset.w;
    $$('.wd').forEach(x => x.classList.toggle('on', x === b));
  }));
  $$('.sw').forEach(b => b.addEventListener('click', () => {
    pen.color = b.dataset.c; pen.erase = false;
    $$('.sw').forEach(x => x.classList.toggle('on', x === b));
    syncPenUI();
  }));
  $('#recBtn').addEventListener('click', toggleRec);

}
/* Local encryption for Konnasha, separate from Rafiq. The unwrapped key lives only in memory. */
const KV_HEADER='@konnasha:vault:v1', KV_STATE='@konnasha:state:v1';
const kv = { key:null, header:null, tail:Promise.resolve(), fail:null, hiddenAt:0, locking:false, mutating:false, last:Date.now() };
const kvEnc=new TextEncoder(), kvDec=new TextDecoder();
const kvRandom=n=>crypto.getRandomValues(new Uint8Array(n));
const kvRecord=v=>!!v&&v.kv===1;
function kvDirect(db, op){return new Promise((ok,fail)=>{const t=db.transaction('blobs','readwrite');op(t.objectStore('blobs'));t.oncomplete=()=>ok();t.onerror=t.onabort=()=>fail(t.error||Error('database'));});}
const kvWrite=putBlob;
async function kvRead(k){const d=await idb();return new Promise((ok,fail)=>{const r=d.transaction('blobs').objectStore('blobs').get(k);r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error);});}
async function kvAes(raw){return crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);}
async function kvDerive(secret,salt){
  const k=await crypto.subtle.importKey('raw',kvEnc.encode(secret),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function kvCrypt(key,raw,aad){const iv=kvRandom(12);return {kv:1,iv,data:await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:kvEnc.encode(aad)},key,raw)};}
async function kvOpen(key,v,aad){return crypto.subtle.decrypt({name:'AES-GCM',iv:v.iv,additionalData:kvEnc.encode(aad)},key,v.data);}
async function kvPack(key,name,value){const raw=value instanceof Blob?await value.arrayBuffer():kvEnc.encode(String(value));return {...await kvCrypt(key,raw,'blob:'+name),type:value instanceof Blob?'blob':'string',mime:value instanceof Blob?value.type:''};}
const kvReserved=k=>k===KV_STATE||k===KV_HEADER;
getBlob=async function(k){
  const v=await kvRead(k).catch(()=>null);if(!kvRecord(v))return kv.header ? null : v;
  if(!kv.key)return null;
  try{const raw=await kvOpen(kv.key,v,'blob:'+k);return v.type==='blob'?new Blob([raw],{type:v.mime}):kvDec.decode(raw);}catch(e){return null;}
};
putBlob=async function(k,v){
  if(kvReserved(k))throw Error('reserved');
  if(kv.mutating)throw Error('lock setup in progress');
  if(!kv.header)return kvWrite(k,v);
  if(!kv.key)throw Error('locked');
  return kvWrite(k,await kvPack(kv.key,k,v));
};
function kvSave(){
  if(!kv.header)return null;
  if(!kv.key||kv.mutating)return false;
  const snap=JSON.stringify(S);kv.tail=kv.tail.catch(()=>{}).then(async()=>{
    await kvWrite(KV_STATE,await kvCrypt(kv.key,kvEnc.encode(snap),'state'));
    kv.fail=null;
  }).catch(e=>{kv.fail=e;saveWarn(e);});return true;
}
async function kvKeys(){const d=await idb();return new Promise((ok,fail)=>{const r=d.transaction('blobs').objectStore('blobs').getAllKeys();r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error);});}
async function kvEnable(pass, kind){
  if(kv.header||kv.mutating)throw Error('already configured');
  if(!window.isSecureContext||!crypto.subtle)throw Error('secure context');
  if(!navigator.locks)throw Error('browser not supported');
  kv.mutating=true; const snap=JSON.stringify(S);
  let raw;
  try{
    const prior=await kvRead(KV_HEADER);if(prior)throw Error('another window');
    raw=kvRandom(32);const aes=await kvAes(raw), salt=kvRandom(16);
    const passKey=await kvDerive(pass,salt), wrap=await kvCrypt(passKey,raw,'passcode');
    const header={version:1,salt,wrap,passkey:null,kind:kind==='pin'?'pin':'pass'};
    const names=(await kvKeys()).filter(k=>!kvReserved(k)), patches=[];
    for(const name of names){const value=await kvRead(name);if(value!=null)patches.push([name,await kvPack(aes,name,value)]);}
    const state=await kvCrypt(aes,kvEnc.encode(snap),'state');
    await kvDirect(await idb(),os=>{for(const [k,v] of patches)os.put(v,k);os.put(state,KV_STATE);os.put(header,KV_HEADER);});
    kv.key=aes;kv.header=header;localStorage.removeItem(KEY);
    await kvClearNotifs();
  }finally{raw?.fill(0);kv.mutating=false;}
}
async function kvClearNotifs(){try{const r=await kReg();for(const n of await r.getNotifications()){if(n.tag.startsWith(KPIN))n.close();}}catch(e){}}
async function kvUnlock(raw){
  try{const key=await kvAes(raw);const state=JSON.parse(kvDec.decode(await kvOpen(key,await kvRead(KV_STATE),'state')));
    if(!Array.isArray(state.entries))throw Error('state');kv.key=key;S=state;kv.last=Date.now();
    document.documentElement.classList.remove('kv-closed');document.getElementById('kvGate')?.remove();kBoot(true);
  }finally{new Uint8Array(raw).fill(0);}
}
function kvReady(){return !!(window.PublicKeyCredential&&navigator.credentials&&window.isSecureContext);}
/* ---------- البصمة جوّه تطبيق أندرويد (APK) ----------
   الـWebView مفيهاش WebAuthn، فالتطبيق بيعرّف جسر بسيط:
   window.AndroidBiometric = { enroll(b64), unlock(id), forget() }
   وبيرد على الصفحة: window.KonnashaBiometricResult(id, ok, b64) */
const KV_APK_FLAG='konnasha.bio.apk';
function kvApk(){const a=window.AndroidBiometric;return (a&&typeof a.unlock==='function')?a:null;}
function kvApkOn(){try{return localStorage.getItem(KV_APK_FLAG)==='1';}catch(e){return false;}}
let kvApkWait=null;
function kvB64(buf){let s='';const b=new Uint8Array(buf);for(let i=0;i<b.length;i++)s+=String.fromCharCode(b[i]);return btoa(s);}
function kvUnb64(str){const s=atob(String(str||''));const out=new Uint8Array(s.length);for(let i=0;i<s.length;i++)out[i]=s.charCodeAt(i);return out;}
window.KonnashaBiometricResult=function(id,ok,key){
  const w=kvApkWait;if(!w||w.id!==id)return;kvApkWait=null;clearTimeout(w.t);
  if(!ok){w.fail(Error('biometric failed'));return;}
  try{w.ok(key?kvUnb64(key):null);}catch(e){w.fail(e);}
};
/* نداء واحد للجسر: بنبعت requestId وبنستنى KonnashaBiometricResult */
function kvApkCall(fn){
  const api=kvApk();if(!api)return Promise.reject(Error('no bridge'));
  const id='bio-'+Date.now().toString(36)+'-'+Math.floor(Math.random()*1e6).toString(36);
  return new Promise((ok,fail)=>{
    kvApkWait={id,ok,fail,t:setTimeout(()=>{const w=kvApkWait;if(w&&w.id===id){kvApkWait=null;w.fail(Error('timeout'));}},60000)};
    try{fn(id);}catch(e){clearTimeout(kvApkWait.t);kvApkWait=null;fail(e);}
  });
}
function kvApkUnlock(){
  const api=kvApk();if(!api)return Promise.reject(Error('no bridge'));
  return kvApkCall(id=>api.unlock(id)).then(raw=>{if(!raw)throw Error('no key');return raw;});
}
function kvBioOn(){return (kvReady()&&!!(kv.header&&kv.header.passkey))||(!!kvApk()&&kvApkOn());}
/* تفعيل البصمة: في المتصفح بWebAuthn، وفي الـAPK بجسر التطبيق. المفتاح نفسه هو اللي بيتلفّ. */
async function kvBioEnable(pass){
  if(!kv.header||!kv.key)throw Error('locked');
  const raw=await kvOpen(await kvDerive(pass,kv.header.salt),kv.header.wrap,'passcode');
  try{
    const api=kvApk();
    if(api&&typeof api.enroll==='function'){
      /* التطبيق بيفتح بصمة النظام، والمفتاح بيتخزن بعد ما المستخدم يعدّي —
         فبنستنى الرد قبل ما نقول إنها اتفعّلت */
      await kvApkCall(id=>api.enroll(id,kvB64(raw)));
      try{localStorage.setItem(KV_APK_FLAG,'1');}catch(e){}
      return 'apk';
    }
    await kvSetPrfRaw(raw);
    return 'web';
  } finally { new Uint8Array(raw).fill(0); }
}
async function kvBioDisable(){
  if(kv.header&&kv.header.passkey){const h={...kv.header,passkey:null};await kvWrite(KV_HEADER,h);kv.header=h;}
  try{localStorage.removeItem(KV_APK_FLAG);}catch(e){}
  const api=kvApk();if(api&&typeof api.forget==='function'){try{api.forget();}catch(e){}}
}
async function kvPrfGet(credential,salt){
  const c=await navigator.credentials.get({publicKey:{challenge:kvRandom(32),allowCredentials:[{id:credential,type:'public-key',transports:['internal']}],userVerification:'required',timeout:60000,extensions:{prf:{eval:{first:salt}}}}});
  const data=c?.response?.authenticatorData;
  if(!data||!(new Uint8Array(data)[32]&4))throw Error('verification failed');
  const value=c.getClientExtensionResults().prf?.results?.first;if(!value)throw Error('PRF unavailable');return kvAes(value);
}
async function kvSetPrf(pass){
  if(!kv.header||!kv.key||!kvReady())throw Error('not supported');
  const raw=await kvOpen(await kvDerive(pass,kv.header.salt),kv.header.wrap,'passcode');
  try{ await kvSetPrfRaw(raw); } finally { new Uint8Array(raw).fill(0); }
}
async function kvSetPrfRaw(raw){
  if(!kv.header||!kv.key||!kvReady())throw Error('not supported');
  {
    const salt=kvRandom(32), c=await navigator.credentials.create({publicKey:{challenge:kvRandom(32),rp:{name:'السوانح'},user:{id:kvRandom(32),name:'konnasha-local',displayName:'السوانح'},pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{authenticatorAttachment:'platform',residentKey:'discouraged',userVerification:'required'},timeout:60000,extensions:{prf:{eval:{first:salt}}}}});
    const result=c?.getClientExtensionResults().prf;
    if(!result?.enabled)throw Error('unsupported');
    const key=result.results?.first?await kvAes(result.results.first):await kvPrfGet(c.rawId,salt);
    const h={...kv.header,passkey:{id:c.rawId,salt,wrap:await kvCrypt(key,raw,'device')}};
    await kvWrite(KV_HEADER,h);kv.header=h;
  }
}
async function kvPurge(){
  try{const d=await idb();await kvDirect(d,os=>{os.clear();});}catch(e){}
  try{localStorage.removeItem('konnasha.v1');}catch(e){}
}
function kvForgotPanel(pane){
  const keep=pane.innerHTML;
  pane.innerHTML='<img src="icon-192.png" alt=""><h1>نسيت المفتاح؟</h1>'
   +'<p>الخواطر والمرفقات مشفّرة بمفتاحك، ومن غيره مفيش طريقة تفتحها — لا أنا ولا أي حد.</p>'
   +'<p>أقدر أمسح القفل وأرجّعك تدخل من غير كلمة، بس الخواطر والمرفقات القديمة هتتمسح معاه.</p>'
   +'<div class="kv-acts"><button class="btn" id="kvForgotBack" type="button">رجوع</button>'
   +'<button class="btn ghost" id="kvForgotWipe" type="button">امسح القفل وابدأ من جديد</button></div>'
   +'<p class="kv-msg" id="kvForgotMsg" role="status"></p>';
  const back=pane.querySelector('#kvForgotBack'),wipe=pane.querySelector('#kvForgotWipe'),msg=pane.querySelector('#kvForgotMsg');
  back.onclick=()=>{pane.innerHTML=keep;kvAuthFormBind(pane);};
  wipe.onclick=async()=>{
    if(wipe.dataset.sure!=='1'){wipe.dataset.sure='1';wipe.textContent='متأكد؟ المسح نهائي';msg.textContent='دوس تاني عشان يتمسح فعلًا.';return;}
    wipe.disabled=true;msg.textContent='بنمسح…';
    await kvPurge();
    location.reload();
  };
}
function kvAuthForm(){
  document.documentElement.classList.add('kv-closed');
  const kind=(kv.header&&kv.header.kind)==='pin'?'pin':'pass', pin=kind==='pin';
  const bio=kvBioOn();
  const pane=el('main','kv-gate','<img src="icon-192.png" alt=""><h1>السوانح مقفولة</h1><p>'+(bio?'افتح ببصمة الإصبع، أو بمفتاحك تحت.':'افتح دفترك بمفتاحك.')+'</p><div id="kvBioWrap"></div><form><label for="kvPin">'+(pin?'رمز PIN':'رمز السوانح')+'</label><input id="kvPin" type="password" autocomplete="'+(pin?'off':'current-password')+'" '+(pin?'inputmode="numeric" pattern="[0-9]*" maxlength="8" minlength="4"':'minlength="8"')+' required><button class="btn" type="submit">افتح السوانح</button></form><p class="kv-msg" role="status"></p>');
  pane.id='kvGate';
  const forgot=el('button','kv-forgot','نسيت المفتاح؟');forgot.type='button';
  pane.appendChild(forgot);
  document.body.append(pane);
  kvAuthFormBind(pane);
}
function kvAuthFormBind(pane){
  const kind=(kv.header&&kv.header.kind)==='pin'?'pin':'pass', pin=kind==='pin';
  const bio=kvBioOn();
  const fg=$('.kv-forgot',pane);if(fg)fg.onclick=()=>kvForgotPanel(pane);
  const form=$('form',pane), msg=$('.kv-msg',pane), inp=$('input',pane);let busy=false;
  const run=async fn=>{if(busy)return;busy=true;msg.textContent='';try{await fn();}catch(e){msg.textContent=pin?'مقدرتش أفتح الدفتر. جرّب رمز الـPIN.':'مقدرتش أفتح الدفتر. جرّب رمز السوانح.';inp.value='';}finally{busy=false;}};
  form.onsubmit=e=>{e.preventDefault();run(async()=>{await kvUnlock(await kvOpen(await kvDerive(inp.value,kv.header.salt),kv.header.wrap,'passcode'));});};
  if(bio){
    const wrap=$('#kvBioWrap',pane);
    const b=el('button','btn','افتح ببصمة الإصبع');b.type='button';
    b.onclick=()=>run(async()=>{
      if(kvApk()&&kvApkOn()) await kvUnlock(await kvApkUnlock());
      else { const p=kv.header.passkey; await kvUnlock(await kvOpen(await kvPrfGet(p.id,p.salt),p.wrap,'device')); }
    });
    wrap.appendChild(b);
    wrap.appendChild(el('p','kv-or','أو بمفتاحك تحت'));
  }
}
function kvSettings(){
  const locked=!!kv.header;
  const kind=(kv.header&&kv.header.kind)==='pin'?'pin':'pass';
  const bio=locked?kvBioOn():false;
  const bioPossible=kvReady()||!!(kvApk()&&typeof kvApk().enroll==='function');
  const methodRow='<div class="nf-label">'+(locked?'المفتاح الجديد':'طريقة القفل')+'</div><div class="wk-kinds" id="kvKind"><button type="button" class="chip'+(!locked?' on':'')+'" data-k="none">بدون حماية</button><button type="button" class="chip'+(locked&&kind==='pass'?' on':'')+'" data-k="pass">رمز</button><button type="button" class="chip'+(locked&&kind==='pin'?' on':'')+'" data-k="pin">PIN</button></div>';
  const secretBlock='<div id="kvSecret"><label class="nf-label" for="kvNew" id="kvNewLbl">اختار رمز من ٨ حروف أو أرقام على الأقل</label><input id="kvNew" class="sheet-ta k-find" type="password" minlength="8" required autocomplete="new-password"><label class="nf-label" for="kvAgain">اكتبه تاني</label><input id="kvAgain" class="sheet-ta k-find" type="password" minlength="8" required autocomplete="new-password"></div>';
  const bioRow=locked?('<button class="set-row" id="kvBio" type="button"><span class="sr-l">'+(bio?'فتح بالبصمة شغّال':'شغّل فتح بالبصمة')+'</span><span class="sr-r"><span>'+(bio?'اقفل':'فعّل')+'</span></span></button>'):'';
  openSheet(sheetHead('حماية السوانح',locked?'الخواطر والمرفقات متشفّرة على الجهاز.':'الحماية اختيارية. اختار مفتاحك، ولو حبيت شغّل البصمة كمان.')+
    (locked?'<button id="kvNow" class="set-row" type="button">اقفل السوانح دلوقتي</button><button id="kvChange" class="set-row" type="button">غيّر المفتاح</button><button id="kvOff" class="set-row" type="button">شيل القفل</button>':'')+
    methodRow+
    '<form id="kvForm">'+secretBlock+
    (locked&&!bio&&bioPossible?'<label class="nf-label" for="kvBioPass">مفتاحك الحالي (عشان تفعّل البصمة)</label><input id="kvBioPass" class="sheet-ta k-find" type="password" autocomplete="current-password">':'')+
    (locked?'':'<p class="area-note">لو نسيت المفتاح، مفيش استرجاع. النسخ اللي صدّرتها قبل التشفير مش هتتشفّر تلقائيًا.</p>')+
    '<p class="area-note" id="kvOut" role="status"></p><div class="sheet-actions"><button class="btn" type="submit">'+(locked?'غيّر المفتاح':'فعّل الحماية')+'</button><button class="btn ghost" id="kvBack" type="button">رجوع</button></div></form>'+
    bioRow,sh=>{
      const form=$('#kvForm',sh), out=$('#kvOut',sh), submit=$('button[type=submit]',form);
      let k=kind;
      $('#kvBack',sh).onclick=kSettings;
      if(locked){
        $('#kvNow',sh).onclick=kvLock;
        const off=$('#kvOff',sh);
        if(off)off.onclick=()=>{
          openSheet(sheetHead('شيل القفل','الخواطر والمرفقات هتفضل زي ما هي. القفل والبصمة بس هيتشالوا، والمفتاح هيتمسح من الجهاز.')
            +'<label class="nf-label" for="kvOffPass">مفتاحك الحالي</label><input id="kvOffPass" class="sheet-ta k-find" type="password" autocomplete="current-password">'
            +'<p class="area-note" id="kvOffOut" role="status"></p><div class="sheet-actions"><button class="btn" id="kvOffGo" type="button">شيل القفل</button><button class="btn ghost" id="kvOffBack" type="button">رجوع</button></div>',sh2=>{
              $('#kvOffBack',sh2).onclick=kvSettings;
              const go=$('#kvOffGo',sh2), msg=$('#kvOffOut',sh2), inp=$('#kvOffPass',sh2);
              go.onclick=async()=>{
                if(!inp.value){msg.textContent='اكتب مفتاحك الحالي الأول.';return;}
                go.disabled=true;msg.textContent='بنفك التشفير…';
                try{await kvDisable(inp.value);}
                catch(e){msg.textContent='مقدرتش أشيل القفل. اتأكد من المفتاح.';go.disabled=false;}
              };
            });
        };
        const ch=$('#kvChange',sh);if(ch)ch.onclick=()=>{const i=$('#kvBioPass',sh);if(i){i.focus();}out.textContent='اكتب مفتاحك الحالي والمفتاح الجديد تحت، وبعدين دوس «غيّر المفتاح».';};}
      sh.querySelectorAll('#kvKind .chip').forEach(x=>{x.onclick=()=>{
        k=x.dataset.k;
        sh.querySelectorAll('#kvKind .chip').forEach(y=>y.classList.toggle('on',y===x));
        const sec=$('#kvSecret',sh), sb=$('button[type=submit]',form);
        if(k==='none'){
          if(sec)sec.style.display='none';
          if(sb)sb.textContent=locked?'شيل القفل':'تمام';
          if(locked){const offBtn=$('#kvOff',sh);if(offBtn){offBtn.click();return;}}
          out.textContent='مفيش قفل شغّال دلوقتي. الخواطر على جهازك زي ما هي.';
          return;
        }
        if(sec)sec.style.display='';
        if(sb)sb.textContent=locked?'غيّر المفتاح':'فعّل الحماية';
        const l=$('#kvNewLbl',sh), inp=$('#kvNew',sh), ag=$('#kvAgain',sh);
        if(k==='pin'){l.textContent='اختار ٤ أرقام أو أكتر';inp.setAttribute('inputmode','numeric');inp.setAttribute('pattern','[0-9]*');inp.setAttribute('maxlength','8');inp.setAttribute('minlength','4');ag.setAttribute('maxlength','8');}
        else{l.textContent='اختار رمز من ٨ حروف أو أرقام على الأقل';inp.removeAttribute('inputmode');inp.removeAttribute('pattern');inp.removeAttribute('maxlength');inp.setAttribute('minlength','8');ag.removeAttribute('maxlength');}
      };});
      if(locked&&!bio&&bioPossible&&!$('#kvBio',sh)){}
      const bioBtn=$('#kvBio',sh);
      if(bioBtn)bioBtn.onclick=async()=>{
        if(bio){ await kvBioDisable(); closeSheet(); toast('فتح بالبصمة اتوقف. المفتاح شغال زي ما هو.'); return; }
        const pass=($('#kvBioPass',sh)?.value||'');
        if(!pass){out.textContent='اكتب مفتاحك الحالي الأول.';return;}
        bioBtn.disabled=true;out.textContent='بنجهّز البصمة…';
        try{const how=await kvBioEnable(pass);closeSheet();toast(how==='apk'?'فتح بالبصمة اتفعّل':'فتح بالبصمة اتفعّل');}
        catch(e){out.textContent='مقدرتش أفعّل البصمة. اتأكد من المفتاح ومن دعم الجهاز. المفتاح شغال.';}
        finally{bioBtn.disabled=false;}
      };
      if(!locked){
        const sec0=$('#kvSecret',sh);if(sec0)sec0.style.display='none';
        submit.textContent='تمام';
        out.textContent='مفيش قفل شغّال دلوقتي. اختار «رمز» أو «PIN» لو عايز تقفل الدفتر.';
        if(!navigator.locks){submit.disabled=true;out.textContent='الحماية مش مدعومة في المتصفح ده.';}
      }
      form.onsubmit=async e=>{e.preventDefault();
        if(k==='none'&&!locked){closeSheet();toast('مفيش قفل شغّال');return;}
        if(locked){ // غيّر المفتاح
          const cur=$('#kvBioPass',sh)?$('#kvBioPass',sh).value:''; if(!cur){out.textContent='اكتب مفتاحك الحالي.';return;}
          const np=$('#kvNew',sh), ag=$('#kvAgain',sh); if(np.value!==ag.value){out.textContent='المفتاحين مش زي بعض.';return;}
          const min=k==='pin'?4:8; if((np.value||'').length<min){out.textContent=k==='pin'?'الـPIN لازم ٤ أرقام أو أكتر.':'الرمز لازم ٨ حروف أو أكتر.';return;}
          submit.disabled=true;out.textContent='ثواني…';
          let raw;
          try{const h=kv.header;raw=await kvOpen(await kvDerive(cur,h.salt),h.wrap,'passcode');
            const salt=kvRandom(16),wrap=await kvCrypt(await kvDerive(np.value,salt),raw,'passcode');
            const nh={...h,salt,wrap,kind:k};await kvWrite(KV_HEADER,nh);kv.header=nh;closeSheet();toast('المفتاح اتغيّر');
          }catch(e){out.textContent='مقدرتش أغيّر المفتاح. اتأكد من الحالي.';}
          finally{if(raw)new Uint8Array(raw).fill(0);submit.disabled=false;}
          return;
        }
        const pass=$('#kvNew',sh).value;
        if(pass!==$('#kvAgain',sh).value){out.textContent='المفتاحين مش زي بعض.';return;}
        if(k==='pin'&&!/^[0-9]{4,8}$/.test(pass)){out.textContent='الـPIN أرقام بس، من ٤ لـ٨.';return;}
        if(k==='pass'&&pass.length<8){out.textContent='الرمز لازم ٨ حروف أو أكتر.';return;}
        submit.disabled=true;out.textContent='ثواني…';
        try{await kvEnable(pass,k);closeSheet();toast('الحماية اتفعّلت');}
        catch(e){out.textContent='الحماية ما اتفعّلتش. جرّب تقفل أي نسخة تانية مفتوحة وتتأكد من المساحة.';}
        finally{$('#kvNew',sh).value='';submit.disabled=false;}
      };
    });
}
/* شيل القفل: بنفك تشفير كل حاجة ونرجعها عادية، والخواطر ما بتتمسحش */
async function kvDisable(pass){
  if(!kv.header||!kv.key)throw Error('locked');
  kv.mutating=true;
  let raw=null;
  try{
    raw=await kvOpen(await kvDerive(pass,kv.header.salt),kv.header.wrap,'passcode');
    const aes=await kvAes(raw);
    const state=JSON.parse(kvDec.decode(await kvOpen(aes,await kvRead(KV_STATE),'state')));
    const names=(await kvKeys()).filter(k=>!kvReserved(k));
    const plain=[];
    for(const name of names){
      const v=await kvRead(name);
      if(!kvRecord(v)){plain.push([name,v]);continue;}
      const bytes=await kvOpen(aes,v,'blob:'+name);
      plain.push([name, v.type==='blob'?new Blob([bytes],{type:v.mime||''}):kvDec.decode(bytes)]);
    }
    await kvDirect(await idb(),os=>{for(const [k,v] of plain)os.put(v,k);os.delete(KV_STATE);os.delete(KV_HEADER);});
    localStorage.setItem(KEY,JSON.stringify(state));
    await kvBioDisable();
    kv.header=null;kv.key=null;
    try{await kvClearNotifs();}catch(e){}
  } finally { if(raw)new Uint8Array(raw).fill(0); kv.mutating=false; }
  location.reload();
}

async function kvLock(){
  if(!kv.header||kv.locking)return;
  kv.locking=true;document.documentElement.classList.add('kv-closed');
  flushSave();saveNow();await kv.tail;
  if(kv.fail){kv.locking=false; document.documentElement.classList.remove('kv-closed');toast('التعديلات ما اتحفظتش. السوانح لسه مفتوحة.');return;}
  location.reload();
}
async function kvStart(){
  document.documentElement.classList.add('kv-closed');
  try{await idb();kv.header=await kvRead(KV_HEADER);if(kv.header&&kv.header.version!==1)throw Error('unsupported vault');}
  catch(e){document.body.append(el('p','area-note','مقدرتش أفتح السوانح على الجهاز.'));return;}
  if(kv.header){localStorage.removeItem(KEY);kvAuthForm();}
  else {document.documentElement.classList.remove('kv-closed');kBoot(false);}
  document.addEventListener('pointerdown',()=>{kv.last=Date.now();},{passive:true});
  document.addEventListener('keydown',()=>{kv.last=Date.now();});
  document.addEventListener('visibilitychange',()=>{if(!kv.key)return;if(document.hidden)kv.hiddenAt=Date.now();else if(kv.hiddenAt&&Date.now()-kv.hiddenAt>60000)kvLock();});
  setInterval(()=>{if(kv.key&&Date.now()-kv.last>5*60000)kvLock();},15000);
}

function kvRun(){
  if(!navigator.locks){kvStart();return;}
  navigator.locks.request('konnasha-vault-session-v1',{ifAvailable:true}, lock=>{
    if(!lock){ document.body.append(el('p','kv-gate','السوانح مفتوحة في نافذة تانية. اقفلها هناك وبعدها حدّث الصفحة هنا.'));return; }
    return new Promise(resolve=>{window.addEventListener('pagehide',resolve,{once:true});kvStart();});
  }).catch(()=>{document.body.append(el('p','kv-gate','مقدرتش أفتح السوانح على الجهاز.'));});
}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
function kIntro(){
  const intro=$('#kIntro');if(!intro)return;
  let fadeTimer,endTimer,removed=false;
  const blocked=Array.from(document.body.children).filter(e=>e!==intro&&e.tagName!=='SCRIPT');
  blocked.forEach(e=>e.inert=true);document.documentElement.classList.add('ki-showing');
  const watching=new MutationObserver(list=>list.forEach(m=>m.addedNodes.forEach(e=>{
    if(e.nodeType===1&&e!==intro&&e.tagName!=='SCRIPT'){e.inert=true;blocked.push(e);}
  })));
  watching.observe(document.body,{childList:true});
  const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
  function finish(){
    if(removed)return;removed=true;clearTimeout(fadeTimer);clearTimeout(endTimer);watching.disconnect();
    intro.remove();document.documentElement.classList.remove('ki-showing');blocked.forEach(e=>e.inert=false);
  }
  intro.addEventListener('click',finish);
  intro.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();finish();}});
  // All three lines appear together. The final quarter-second fade is inside the seven seconds.
  requestAnimationFrame(()=>{
    if(removed)return;
    if(!reduced) fadeTimer=setTimeout(()=>intro.classList.add('ki-out'),6750);
    endTimer=setTimeout(finish,7000);
  });
}
/* Konnasha encrypted backup v1. Header contains only the wrapped key/salt and index framing.
   The index authenticates the state, file names, MIME types and record framing.
   File ciphertext is copied from IndexedDB; plaintext media never enters the export. */
const KB_MAGIC='KONNASHA-ENC-1\n';
const kbBytes=(a,n)=>{if(!Array.isArray(a)||a.length!==n||a.some(x=>!Number.isInteger(x)||x<0||x>255))throw Error('invalid framing');return Uint8Array.from(a);};
function kbDownload(blob,name){
  const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);
}
async function kbExport(withVideo=true){
  if(!kv.header||!kv.key)throw Error('locked');
  flushSave();await kv.tail;if(kv.fail)throw kv.fail;
  const key=kv.key, state=JSON.parse(JSON.stringify(S));
  const names=(await kvKeys()).filter(k=>!kvReserved(k));
  const entries=[], chunks=[]; let skipped=0;
  for(const name of names){
    const raw=await kvRead(name);
    if(!kvRecord(raw)||!(raw.data instanceof ArrayBuffer)||!(raw.iv instanceof Uint8Array)||raw.iv.byteLength!==12)throw Error('record is not protected');
    if(!withVideo && /^video\//i.test(String(raw.mime||''))){ skipped++; continue; }
    entries.push({name,iv:Array.from(raw.iv),len:raw.data.byteLength,type:raw.type,mime:raw.mime});chunks.push(raw.data);
  }
  const index=await kvCrypt(key,kvEnc.encode(JSON.stringify({state,entries})),'backup-index:v1');
  const h=kv.header, header=kvEnc.encode(JSON.stringify({salt:Array.from(h.salt),iv:Array.from(h.wrap.iv),wrap:Array.from(new Uint8Array(h.wrap.data)),indexIV:Array.from(index.iv),size:index.data.byteLength}));
  const size=new ArrayBuffer(4);new DataView(size).setUint32(0,header.length);
  kbDownload(new Blob([KB_MAGIC,size,header,index.data,...chunks],{type:'application/octet-stream'}),'konnasha-'+new Date().toISOString().slice(0,10)+(withVideo?'-video':'')+'.konnasha');
  return skipped;
}
async function kbReadHeader(file){
  const magic=await file.slice(0,KB_MAGIC.length).text();if(magic!==KB_MAGIC)return null;
  const len=new DataView(await file.slice(KB_MAGIC.length,KB_MAGIC.length+4).arrayBuffer()).getUint32(0);
  const start=KB_MAGIC.length+4, from=start+len;if(len<=0||len>4096||from>=file.size)throw Error('header size');
  const h=JSON.parse(await file.slice(start,from).text());
  const salt=kbBytes(h.salt,16), iv=kbBytes(h.iv,12), wrap=kbBytes(h.wrap,48), indexIV=kbBytes(h.indexIV,12);
  if(!Number.isSafeInteger(h.size)||h.size<16||h.size>24*1024*1024||from+h.size>file.size)throw Error('index size');
  return {salt,iv,wrap,indexIV,from,size:h.size};
}
async function kbUnlock(file,h,pass){
  const raw=await kvOpen(await kvDerive(pass,h.salt),{iv:h.iv,data:h.wrap},'passcode');
  let key;try{key=await kvAes(raw);}finally{new Uint8Array(raw).fill(0);}
  const index=JSON.parse(kvDec.decode(await kvOpen(key,{iv:h.indexIV,data:await file.slice(h.from,h.from+h.size).arrayBuffer()},'backup-index:v1')));
  if(!Array.isArray(index.state?.entries)||!Array.isArray(index.entries))throw Error('invalid schema');
  const records=Object.create(null);let offset=h.from+h.size;
  for(const r of index.entries){
    if(typeof r.name!=='string'||kvReserved(r.name)||Object.hasOwn(records,r.name)||!Number.isSafeInteger(r.len)||r.len<16||offset+r.len>file.size||!['string','blob'].includes(r.type))throw Error('invalid record');
    records[r.name]={...r,iv:kbBytes(r.iv,12),offset};offset+=r.len;
  }
  if(offset!==file.size)throw Error('file size');
  return {p:{state:index.state,blobs:records},read:async r=>{
    const data=await file.slice(r.offset,r.offset+r.len).arrayBuffer();
    const bytes=await kvOpen(key,{iv:r.iv,data},'blob:'+r.name);
    return r.type==='blob'?new Blob([bytes],{type:r.mime}):kvDec.decode(bytes);
  }};
}
function kbImportPrompt(file,h){
  openSheet(sheetHead('استورد نسخة مشفّرة', 'اكتب رمز السوانح وقت ما صدّرت النسخة. الخواطر هتتضاف من غير ما يتمسح الموجود.')+
    '<form id="kbUnlock"><label class="nf-label" for="kbPassword">رمز النسخة</label><input id="kbPassword" class="sheet-ta k-find" type="password" autocomplete="current-password" minlength="8" required>' +
    (kv.header?'':'<p class="area-note">بعد الاستيراد السوانح هتفضل محمية بنفس الرمز ده.</p>')+
    '<p class="area-note" id="kbError" role="status"></p><div class="sheet-actions"><button class="btn" type="submit">افتح واستورد</button><button class="btn ghost" id="kbCancel" type="button">إلغاء</button></div></form>',sh=>{
      const form=$('#kbUnlock',sh), btn=$('button[type=submit]',form), inp=$('#kbPassword',sh), err=$('#kbError',sh), cancel=$('#kbCancel',sh);
      cancel.onclick=closeSheet;
      form.onsubmit=async e=>{
        e.preventDefault();if(btn.disabled)return;
        btn.disabled=true;cancel.disabled=true;err.textContent='بنراجع النسخة…';let backup;
        try{backup=await kbUnlock(file,h,inp.value);}catch(e){err.textContent='الرمز مش صحيح أو ملف النسخة تالف. ما استوردناش حاجة.';inp.value='';btn.disabled=false;cancel.disabled=false;return;}
        try{
          if(!kv.header)await kvEnable(inp.value);
          await kImport(backup.p,backup.read,true);
          closeSheet();
        }catch(e){err.textContent='مقدرتش أستورد النسخة كاملة. الخواطر الموجودة ما اتمسحتش.';}
        finally{inp.value='';btn.disabled=false;cancel.disabled=false;}
      };
    });
}
function renderHome(){ renderEntries(); }
function renderSettings(){}
function corpusBusy(on){ document.body.classList.toggle('k-pdf-busy',on); }
/* ===== بحث: مطابقة متساهلة مع التشكيل وفروق الهمزات (للبحث بس) ===== */
const K_FOLD={'آ':'ا','أ':'ا','إ':'ا','ٱ':'ا','ى':'ي','ة':'ه','ؤ':'و','ئ':'ي'};
function kFoldChar(c){
  let d=c.normalize('NFD').replace(/[\u0640\u064b-\u065f\u0670\u06d6-\u06ed]/g,'');
  let o='';for(const ch of d){o+=K_FOLD[ch]||ch;}
  return o.toLowerCase();
}
function kFoldMap(str){
  const src=String(str||''); let t=''; const idx=[];
  for(let i=0;i<src.length;i++){const f=kFoldChar(src[i]);for(let j=0;j<f.length;j++){t+=f[j];idx.push(i);}}
  return {t,idx};
}
function kFold(str){ return kFoldMap(str).t; }
function kHasImage(e){
  try{ const bl=entryBlocks(e)||[]; return bl.some(b=>b.t==='text'&&/<img[^>]+(eb-inline|data-key=)/i.test(b.v||'')); }catch(x){ return false; }
}
function kHasVoice(e){
  try{ const bl=entryBlocks(e)||[]; return !!(e.audio||(bl||[]).some(b=>b.t==='voice')); }catch(x){ return !!e.audio; }
}
function kSnippet(text, q, before, after){
  const m=kFoldMap(text); const at=m.t.indexOf(q);
  if(at<0) return '';
  const s0=at, s1=at+q.length-1;
  const oStart=m.idx[s0], oEnd=m.idx[s1]+1;
  const from=Math.max(0,oStart-(before||26)), to=Math.min(text.length,oEnd+(after||52));
  const head=(from>0?'…':'')+esc(text.slice(from,oStart));
  const hit=esc(text.slice(oStart,oEnd));
  const tail=esc(text.slice(oEnd,to))+(to<text.length?'…':'');
  return head+'<mark>'+hit+'</mark>'+tail;
}
function kFind(){
  const F={folder:null, tag:'', img:false, voice:false, arch:false};
  openSheet(sheetHead('بحث في الخواطر','دوّر في العنوان أو الكلام أو اسم المجلد.')+
    '<input id="kQuery" class="sheet-ta k-find" type="search" dir="auto" placeholder="اكتب كلمة…" aria-label="بحث">'+
    '<div class="k-filters chips" id="kFilters"></div><div id="kFilterList"></div><div id="kResults"></div>',sh=>{
    const inp=$('#kQuery',sh), box=$('#kResults',sh), fbar=$('#kFilters',sh), flist=$('#kFilterList',sh);
    function tags(){const c={};S.entries.forEach(e=>kTagsOf(e).forEach(t=>{c[t]=(c[t]||0)+1;}));return Object.keys(c).sort((a,b)=>c[b]-c[a]);}
    function paintFilters(){
      const f=noteFolders().find(x=>x.id===F.folder);
      fbar.innerHTML=
        '<button class="chip'+(F.folder?' on':'')+'" data-f="folder" type="button">'+(f?esc(f.name):'المجلد')+'</button>'+
        '<button class="chip'+(F.tag?' on':'')+'" data-f="tag" type="button">'+(F.tag?'#'+esc(F.tag):'#الوسم')+'</button>'+
        '<button class="chip'+(F.img?' on':'')+'" data-f="img" type="button">فيها صورة</button>'+
        '<button class="chip'+(F.voice?' on':'')+'" data-f="voice" type="button">فيها تسجيل</button>'+
        '<button class="chip'+(F.arch?' on':'')+'" data-f="arch" type="button">الأرشيف</button>';
      fbar.querySelectorAll('.chip').forEach(b=>b.onclick=()=>{
        const k=b.dataset.f;
        if(k==='img'||k==='voice'||k==='arch'){F[k]=!F[k];flist.replaceChildren();paintFilters();paint();return;}
        if(k==='folder'){
          const rows=[{id:'',name:'كل المجلدات'},{id:'__none',name:'الخواطر العامة'}].concat(noteFolders().map(x=>({id:x.id,name:x.name})));
          flist.innerHTML='';rows.forEach(r=>{const b2=el('button','set-row');b2.type='button';const t=el('span','sr-l');t.textContent=r.name;b2.append(t);
            if((F.folder||'')===(r.id==='__none'?'':r.id)||(r.id==='__none'&&F.folder==='__none'))b2.append(el('span','sr-r','الحالي'));
            b2.onclick=()=>{F.folder=(r.id==='')?null:(r.id==='__none'?'__none':r.id);flist.replaceChildren();paintFilters();paint();};flist.append(b2);});
          return;
        }
        if(k==='tag'){
          const list=tags();flist.innerHTML='';
          if(!list.length){flist.append(el('div','area-note','مفيش وسوم (#) في الخواطر لسه.'));return;}
          const wrap=el('div','chips');
          const all=el('button','chip'+(F.tag?'':' on'));all.type='button';all.textContent='كل الوسوم';
          all.onclick=()=>{F.tag='';flist.replaceChildren();paintFilters();paint();};wrap.append(all);
          list.forEach(t=>{const b2=el('button','chip'+(F.tag===t?' on':''));b2.type='button';b2.textContent='#'+t;
            b2.onclick=()=>{F.tag=(F.tag===t)?'':t;flist.replaceChildren();paintFilters();paint();};wrap.append(b2);});
          flist.append(wrap);return;
        }
      });
    }
    function paint(){
      const q=kFold(inp.value).trim(); box.replaceChildren();
      let rows=S.entries.filter(e=>{
        if(!F.arch && e.archived) return false;
        if(F.arch && !e.archived) return false;
        if(e.trashed) return false;
        if(F.folder==='__none'){ if(e.folderId&&noteFolder(e.folderId)) return false; }
        else if(F.folder){ if(e.folderId!==F.folder) return false; }
        if(F.tag && kTagsOf(e).indexOf(F.tag)<0) return false;
        if(F.img && !kHasImage(e)) return false;
        if(F.voice && !kHasVoice(e)) return false;
        return true;
      });
      if(q){
        rows=rows.map(e=>{
          const body=entryBlocks(e)?entryPlain(e):(e.plain||plainOf(e.html));
          const t=kFold(titleOf(e)), fn=kFold(noteFolder(e.folderId)?.name||'');
          const bm=kFoldMap(body||'');
          let snip='';
          if(t.indexOf(q)>=0) snip=kSnippet(titleOf(e),q,18,44);
          else if(bm.t.indexOf(q)>=0) snip=kSnippet(body,q,26,52);
          else if(fn.indexOf(q)>=0) snip=esc('في مجلد: '+(noteFolder(e.folderId)?.name||''));
          else return null;
          return {e,snip};
        }).filter(Boolean);
      } else rows=rows.map(e=>({e,snip:''}));
      rows.sort((a,b)=>(b.e.updated||0)-(a.e.updated||0));
      rows.forEach(({e,snip})=>{
        const row=el('button','set-row nf-move-row');row.type='button';
        const wrap=el('span','sr-l');const b=el('bdi');b.textContent=titleOf(e);wrap.append(b);
        if(snip){const sm=el('span','k-snip');sm.innerHTML=snip;wrap.append(sm);}
        const l=el('span','sr-r');l.textContent=noteFolder(e.folderId)?.name||'الخواطر العامة';
        row.append(wrap,l);
        row.onclick=()=>{closeSheet();switchNoteFolder(e.folderId);openEditor(e.id);};
        box.append(row);
      });
      if(!rows.length)box.append(el('div','area-note',(q||F.folder||F.tag||F.img||F.voice||F.arch)?'مفيش خواطر مطابقة.':'اكتب كلمة…'));
    }
    paintFilters();paint();
    inp.oninput=paint;inp.focus();
  });
}
function kData(v){
  if(typeof v==='string') return Promise.resolve(v);
  return new Promise((ok,fail)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>fail(r.error);r.readAsDataURL(v);});
}
async function kExport(plain=false,withVideo=false){
  const btn=$('#kExport');if(btn)btn.disabled=true;
  try{
    if(kv.header&&plain!==true){const sk=await kbExport(withVideo);toast(sk?'النسخة المشفّرة نزلت — من غير '+ar(sk)+' فيديو':(withVideo?'النسخة المشفّرة نزلت — بالفيديوهات':'النسخة المشفّرة نزلت'));return;}
    const blobs={};let skipped=0;
    for(const key of (await kvKeys()).filter(k=>!kvReserved(k))){
      const data=await getBlob(key);if(!data)continue;
      if(!withVideo&&/^video\//i.test(data.type||'')){skipped++;continue;}
      blobs[key]=await kData(data);
    }
    const blob=new Blob([JSON.stringify({app:'konnasha',v:1,state:S,blobs})],{type:'application/json'});
    kbDownload(blob,'konnasha-'+new Date().toISOString().slice(0,10)+(withVideo?'-video':'')+'.json');
    toast(skipped?'النسخة نزلت — من غير '+ar(skipped)+' فيديو':(withVideo?'النسخة نزلت — بالفيديوهات':'النسخة نزلت'));
  }catch(e){toast('مقدرتش أصدّر النسخة كاملة.');}finally{if(btn)btn.disabled=false;}
}
async function kExportVideoStep(){
  await kExport(false,false);
  setTimeout(function(){
    openSheet(sheetHead('نزلت النسخة الخفيفة','النسخة اللي نزلت مش فيها الفيديوهات.')+
      '<div class="area-note k-settings-line">لو مسحت التطبيق أو نقلت لجهاز تاني، الفيديوهات مش هترجع معاها. الكلام والصور والصوت في النسخة اللي نزلت.</div>'+
      '<div class="sheet-actions"><button class="btn" id="kbFull2" type="button">نزّل نسخة بالفيديوهات كمان</button></div>'+
      '<div class="sheet-actions"><button class="btn ghost" id="kbDone2" type="button">كفاية كده</button></div>',function(sh){
        $('#kbFull2',sh).onclick=function(){closeSheet();setTimeout(function(){kExport(false,true);},120);};
        $('#kbDone2',sh).onclick=closeSheet;
      });
  },1200);
}
function kSafeHtml(html,keyFor){
  const src=document.createElement('template');src.innerHTML=String(html||''); const out=document.createElement('div');
  const allowed=new Set('DIV P BR H1 H2 H3 H4 H5 H6 B I U STRONG EM S BLOCKQUOTE UL OL LI SPAN BDI'.split(' '));
  function add(n,to){
    if(n.nodeType===3){to.append(document.createTextNode(n.nodeValue));return;}
    if(n.nodeType!==1||/^(SCRIPT|STYLE|TEMPLATE|IFRAME|OBJECT|SVG|MATH|LINK)$/.test(n.tagName))return;
    if(n.tagName==='IMG'){
      if(!n.matches('img.eb-inline[data-key]'))return;
      const key=keyFor(n.dataset.key); if(!key)return;
      const im=document.createElement('img'); im.className='eb-inline';im.dataset.key=key;
      const w=Math.min(100,Math.max(20,+n.dataset.w||45));im.dataset.w=w;im.style.width=w+'%';im.alt='';
      if(n.dataset.crop)im.dataset.crop=JSON.stringify(photoEditState(n.dataset.crop));to.append(im);return;
    }
    const d=allowed.has(n.tagName)?document.createElement(n.tagName):to;if(d!==to)to.append(d);
    Array.from(n.childNodes).forEach(x=>add(x,d));
  }
  Array.from(src.content.childNodes).forEach(x=>add(x,out));return out.innerHTML;
}
async function kImport(data,readEncrypted,strict=false){
  const st=data.state||data.store, blobs=data.blobs||{}, map=new Map(), jobs=new Map();
  let missing=0, noVidCount=0; const folders=[];const fm=new Map();
  for(const f of Array.isArray(st.noteFolders)?st.noteFolders:[]){
    if(!f||typeof f.id!=='string'||typeof f.name!=='string'||!f.name.trim()||fm.has(f.id))continue;
    const root=f.name.trim().slice(0,60);let name=root,num=2;
    while([...noteFolders(),...folders].some(x=>x.name.toLowerCase()===name.toLowerCase()))name=root.slice(0,50)+' · '+ar(num++);
    const id=uid();fm.set(f.id,id);folders.push({id,name,...nfLook(f,folders.length)});
  }
  function source(k){return typeof k==='string'&&Object.prototype.hasOwnProperty.call(blobs,k)?blobs[k]:null;}
  function queue(old,k,kind){const v=source(old);if(!v){missing++;return;}jobs.set(k,{v,kind});}
  function media(old){if(typeof old!=='string')return '';if(!map.has(old)){const k='emedia:'+uid();map.set(old,k);queue(old,k,'media');}return map.get(old);}
  const entries=st.entries.filter(e=>e&&typeof e.id==='string').map(e=>{
    const id=uid(), created=Number.isFinite(e.created)&&e.created>0?e.created:Date.now();
    const n={id,created,updated:Number.isFinite(e.updated)&&e.updated>0?e.updated:created,title:String(e.title||'').slice(0,80),titleAuto:!!e.titleAuto,
      page:PAGES.some(p=>p.id===e.page)?e.page:S.settings.pageStyle,font:Object.hasOwn(FONTS,e.font)?e.font:S.settings.entryFont,fs:Math.min(36,Math.max(12,+e.fs||16)),audio:false,hasInk:!!e.hasInk};
    if(n.hasInk)queue('ink:'+e.id,'ink:'+id,'ink');if(fm.has(e.folderId))n.folderId=fm.get(e.folderId);
    if(n.page==='custom' && !customBg && source('custombg') && !jobs.has('custombg'))queue('custombg','custombg','ink');
    let raw=Array.isArray(e.blocks)&&e.blocks.length?e.blocks:[{t:'text',v:e.html||e.plain||''},...(e.audio?[{t:'voice'}]:[])];
    n.blocks=raw.flatMap(b=>{
      if(!b)return [];
      if(b.t==='text')return [{t:'text',v:kSafeHtml(b.v,media)}];
      if(b.t==='voice'){
        const rec=uid();queue('audio:'+e.id+(b.rec?':'+b.rec:''),'audio:'+id+':'+rec,'media');n.audio=true;
        return [{t:'voice',rec,dur:Math.max(0,+b.dur||0)}];
      }
      if(b.t==='page' && typeof b.key==='string'){
        const kind=['photo','video','file'].includes(b.kind)?b.kind:'file';
        const noVid=kind==='video'&&!source(b.key);
        if(noVid)noVidCount++;
        return [{t:'page',kind,key:noVid?'emedia:'+uid():media(b.key),name:String(b.name||'').slice(0,140),mime:String(b.mime||''),size:Math.max(0,+b.size||0),w:Math.min(100,Math.max(20,+b.w||78)),al:['left','right'].includes(b.al)?b.al:'center',dur:Math.max(0,+b.dur||0),...(b.crop?{crop:photoEditState(b.crop)}:{}),...(noVid?{missing:'video'}:{})}];
      }
      return [];
    });
    if(n.blocks[0]?.t!=='text')n.blocks.unshift({t:'text',v:''});n.html=n.blocks[0].v;n.plain=entryPlain(n);return n;
  });
  const prevE=S.entries,prevF=S.noteFolders,prevBg=customBg,written=[];
  try{
    if(strict&&missing)throw Error('missing attachment');
    for(const [key,{v,kind}] of jobs){
      try{
        const input=readEncrypted?await readEncrypted(v):v;
        if(kind==='ink'){
          if(typeof input!=='string'||!/^data:image\/(?:png|jpeg|webp);base64,/i.test(input))throw Error('invalid image');
          await putBlob(key,input);written.push(key);if(key==='custombg')customBg=input;continue;
        }
        let bl=input;
        if(!(bl instanceof Blob)){
          const url=typeof input==='string'?input:typeof input.b64==='string'?'data:'+String(input.type||'application/octet-stream')+';base64,'+input.b64:'';
          if(!/^data:[\w.+/-]+(?:;[\w-]+=[\w.+,-]+)*;base64,/i.test(url))throw Error('invalid attachment');
          bl=await (await fetch(url)).blob();
        }
        await putBlob(key,bl);written.push(key);
      }catch(e){if(strict)throw e;missing++;}
    }
    S.entries=[...prevE,...entries];S.noteFolders=[...noteFolders(),...folders];
    if(!saveNow())throw Error('save');
    if(kv.header){await kv.tail;if(kv.fail)throw kv.fail;}
  }catch(e){S.entries=prevE;S.noteFolders=prevF;customBg=prevBg;await Promise.all(written.map(delBlob));throw e;}
  switchNoteFolder('');noteSaved('اتضاف '+noteCount(entries.length)+(missing?' · '+ar(missing)+' ملف ما رجعش':'')+(noVidCount?' · '+ar(noVidCount)+' فيديو مش في النسخة':''));
}
function kPickBackup(){
  const inp=document.createElement('input');inp.type='file';inp.accept='.konnasha,.json,application/json,application/octet-stream';inp.hidden=true;document.body.append(inp);
  inp.oncancel=()=>inp.remove();inp.onchange=async()=>{const f=inp.files?.[0];inp.remove();if(!f)return;
    try{const h=await kbReadHeader(f);if(h){kbImportPrompt(f,h);return;}const p=JSON.parse(await f.text());const st=p?.state||p?.store;
      if(!p||p.app!=='konnasha'||!Array.isArray(st?.entries))throw new Error('invalid');
      confirmSheet('تضيف الخواطر للدفتر؟',noteCount(st.entries.length)+' هتتضاف هنا. خواطرك الحالية هتفضل زي ما هي.', 'ضيف الخواطر',()=>{kImport(p).catch(()=>toast('مقدرتش أستورد النسخة.'));});
    }catch(e){toast('الملف مش نسخة مقروءة من السوانح.');}
  };inp.click();
}
function kSettings(){
  openSheet(sheetHead('إعدادات السوانح','خواطرك ومرفقاتك على جهازك.')+'<button class="set-row" id="kExport" type="button"><span class="sr-l">' + (kv.header?'صدّر نسخة مشفّرة':'صدّر نسخة') + '</span><span class="sr-r">من غير فيديوهات</span></button><div class="area-note k-settings-line" id="kNoVideoNote">النسخة دي مش فيها الفيديوهات. لو مسحت التطبيق أو نقلت لجهاز تاني، الفيديوهات مش هترجع معاها. النص والصور والصوت والرسم بينزلوا كلهم.</div><button class="set-row" id="kExportFull" type="button"><span class="sr-l">نسخة بالفيديوهات كمان</span></button><div class="area-note k-settings-line">بتشمل الفيديوهات، فالملف ممكن يبقى كبير جدًا وممكن التصدير يهنج لو الفيديوهات كتير.</div>' + (kv.header?'<button class="set-row" id="kExportPlain" type="button">صدّر نسخة من غير تشفير</button>':'') + '<button class="set-row" id="kImport" type="button">استورد نسخة خواطر</button><div class="area-note k-settings-line">استورد نسخة صدّرتها من السوانح. الاستيراد بيضيف الخواطر والمجلدات من غير ما يمسح الموجود.</div><div class="nf-label">السمة</div><div class="k-themes" id="kThemes"></div><button class="set-row" id="kBgRow" type="button">خلفية التطبيق</button><button class="set-row" id="kListRow" type="button">شكل القايمة</button><button class="set-row" id="kArchRow" type="button">الأرشيف</button><button class="set-row" id="kTrashRow" type="button">السلة</button><button class="set-row" id="kReminder" type="button">تذكير الكتابة</button><button class="set-row" id="kvSettings" type="button">حماية السوانح</button><button class="set-row" id="kAbout" type="button">حول السوانح</button>',sh=>{
    $('#kExport',sh).onclick=()=>kExport();$('#kExportFull',sh).onclick=()=>confirmSheet('هتنزل النسخة الخفيفة الأول؟','الأولى خفيفة من غير فيديوهات — دي اللي بتضمن إن الكلام والصور والصوت يرجعوا. بعدها نسألك لو عايز نسخة بالفيديوهات كمان، وممكن تبقى كبيرة جدًا أو التصدير يهنج.','نزّل النسخة الخفيفة',()=>kExportVideoStep());$('#kImport',sh).onclick=kPickBackup;
    if(kv.header)$('#kExportPlain',sh).onclick=()=>confirmSheet('تنزّل نسخة من غير تشفير؟','الملف هيبقى فيه النص والصور والصوت والرسم من غير رمز، والفيديوهات مش هتنزل فيه. خليه في مكان آمن.','نزّل نسخة من غير تشفير',()=>kExport(true));
    $('#kvSettings',sh).onclick=kvSettings;
    const rb=$('#kReminder',sh);if(rb)rb.onclick=kRemSheet;
    $('#kAbout',sh).onclick=()=>openSheet(sheetHead('حول السوانح','دفتر للخواطر')+'<section class="about-block"><div>اعداد وتطوير العبد الفقير إلى الله<br>غفر الله له ولوالديه ورحمهم ..</div></section><button class="chip" id="kAboutBack" type="button">رجوع</button>',a=>{$('#kAboutBack',a).onclick=kSettings;});
    try{kThemeGrid($('#kThemes',sh));}catch(e){}
    const bgRow=$('#kBgRow',sh);if(bgRow)bgRow.onclick=()=>{try{kBgSheet();}catch(e){}};
    const listRow=$('#kListRow',sh);if(listRow)listRow.onclick=()=>{try{kListSheet();}catch(e){}};
    const archRow=$('#kArchRow',sh);if(archRow)archRow.onclick=()=>{try{kArchiveSheet();}catch(e){}};
    const trashRow=$('#kTrashRow',sh);if(trashRow)trashRow.onclick=()=>{try{kTrashSheet();}catch(e){}};
  });
}

/* ================= تشخيص الإشعارات ================= */
function kNotifState(){
  const api=window.AndroidReminder||{};
  if(typeof api.notifPermissionState==='function'){try{const v=api.notifPermissionState();if(v!==null&&typeof v!=='undefined')return v;}catch(e){}}
  if('Notification' in window)return Notification.permission;
  return 'unknown';
}
function kNotifLabel(v){
  const s=String(v);
  if(v===true||s==='granted'||s==='allowed'||s==='1'||s==='true')return 'مسموح';
  if(v===false||s==='denied'||s==='blocked'||s==='0'||s==='false')return 'مرفوض';
  if(s==='default'||s==='notDetermined'||s==='prompt'||s==='unknown')return 'لسه ما اتسألش';
  return 'مش معروف';
}
function kNotifDiagHTML(){
  const api=window.AndroidReminder||{};
  const st=kNotifState(), lab=kNotifLabel(st), denied=kNotifLabel(st)==='مرفوض';
  const canOpen=typeof api.openNotificationSettings==='function';
  const hasPend=typeof api.pendingReminders==='function';
  const hasLast=typeof api.lastSetResult==='function';
  return '<div class="k-diag"><div class="nf-label">تشخيص الإشعارات</div>'
    +'<p class="area-note">حالة الإذن: <b id="kNotifState">'+lab+'</b></p>'
    +'<div class="sheet-actions">'
    +'<button class="btn" id="kNotifTest" type="button">جرّب إشعار دلوقتي</button>'
    +((denied&&canOpen)?'<button class="btn ghost" id="kNotifOpen" type="button">افتح إعدادات الإشعارات</button>':'')
    +'</div>'
    +((hasPend||hasLast)
        ?'<div class="sheet-actions">'
          +(hasPend?'<button class="btn ghost" id="kNotifPend" type="button">حالة التذكيرات</button>':'')
          +(hasLast?'<button class="btn ghost" id="kNotifLast" type="button">آخر محاولة جدولة</button>':'')
         +'</div>'
        :'<p class="area-note">التشخيص ده محتاج نسخة التطبيق الجديدة.</p>')
    +'<pre class="k-diag-out" id="kDiagText" hidden></pre>'
    +'<div class="sheet-actions" id="kDiagCopyRow" hidden><button class="btn ghost" id="kNotifCopy" type="button">انسخ التفاصيل</button></div>'
    +'<p class="area-note" id="kNotifOut" role="status"></p></div>';
}
function kDiagAt(ms){
  try{const d=new Date(Number(ms));if(isNaN(d.getTime()))return String(ms);
    return d.toLocaleString('ar-EG',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'});
  }catch(e){return String(ms);}
}
function kDiagShow(sh,text){
  const pre=$('#kDiagText',sh), row=$('#kDiagCopyRow',sh);
  if(pre){pre.hidden=false;pre.textContent=text;}
  if(row)row.hidden=false;
  sh.__diagText=text;
}
function kNotifDiagBind(sh){
  const btn=$('#kNotifTest',sh), out=$('#kNotifOut',sh), openBtn=$('#kNotifOpen',sh);
  if(openBtn)openBtn.onclick=()=>{try{window.AndroidReminder.openNotificationSettings();}catch(e){}};
  const pend=$('#kNotifPend',sh), last=$('#kNotifLast',sh), copy=$('#kNotifCopy',sh);
  if(pend)pend.onclick=()=>{
    const api=window.AndroidReminder||{};
    try{
      const raw=api.pendingReminders();
      let arr=[];try{arr=JSON.parse(raw||'[]');}catch(e){arr=[];}
      if(!Array.isArray(arr))arr=[];
      let t='التذكيرات المجدولة في النظام: '+kNum(arr.length)+'\n';
      arr.slice(0,3).forEach((r,i)=>{
        const when=kDiagAt(r&&r.triggerAt);
        const exact=(r&&r.canExact)?'دقيق':'مش دقيق (النظام مش سامح)';
        t+=(i+1)+') '+(r&&r.title?r.title+' — ':'')+when+' — '+exact+'\n';
      });
      if(!arr.length)t+='مفيش أي تذكير مجدول حاليًا.\n';
      kDiagShow(sh,t.trim());
    }catch(e){kDiagShow(sh,'مقدرتش أقرا التذكيرات المجدولة.');}
  };
  if(last)last.onclick=()=>{
    const api=window.AndroidReminder||{};
    try{
      const raw=api.lastSetResult();
      let o=null;try{o=JSON.parse(raw||'{}');}catch(e){o=null;}
      const L=o&&o.last;
      if(!L){kDiagShow(sh,'مفيش محاولة جدولة متسجلة.');return;}
      let t='آخر محاولة جدولة: '+(L.ok?'نجحت':'فشلت')+'\n';
      t+='الوقت: '+kDiagAt(L.at)+'\n';
      if(L.api)t+='الطريقة: '+L.api+'\n';
      t+='دقيق: '+(L.exact?'نعم':'لا')+'\n';
      if(L.t)t+='العنوان: '+L.t+'\n';
      if(L.error)t+='الخطأ: '+L.error+'\n';
      if(Array.isArray(o.attempts)&&o.attempts.length)t+='عدد المحاولات: '+kNum(o.attempts.length)+'\n';
      kDiagShow(sh,t.trim());
    }catch(e){kDiagShow(sh,'مقدرتش أقرا آخر محاولة.');}
  };
  if(copy)copy.onclick=async()=>{
    const txt=sh.__diagText||'';
    let ok=false;
    try{if(navigator.clipboard&&navigator.clipboard.writeText){await navigator.clipboard.writeText(txt);ok=true;}}catch(e){}
    if(!ok){try{const ta=document.createElement('textarea');ta.value=txt;document.body.appendChild(ta);ta.select();document.execCommand('copy');ta.remove();ok=true;}catch(e){ok=false;}}
    if(out)out.textContent=ok?'اتنسخت — تقدر تبعتھا زي ما هي.':'مقدرتش أنسخ.';
  };
  if(!btn)return;
  btn.onclick=async()=>{
    const api=window.AndroidReminder||{};
    btn.disabled=true;out.textContent='بنجرّب…';
    try{
      if(typeof api.testNotification==='function'){
        let ok=false;
        try{ok=api.testNotification()===true;}catch(e){ok=false;}
        out.textContent=ok?'نجح — المفروض وصلك إشعار دلوقتي.':'فشل — التطبيق رد إن الإشعار ما اتبعتش.';
        const st=$('#kNotifState',sh);if(st)st.textContent=kNotifLabel(kNotifState());
        return;
      }
      if(!('Notification' in window)){out.textContent='المتصفح ده مش بيدعم الإشعارات.';return;}
      const perm=Notification.permission==='default'?await Notification.requestPermission():Notification.permission;
      const st=$('#kNotifState',sh);if(st)st.textContent=kNotifLabel(perm);
      if(perm!=='granted'){out.textContent='الإذن مرفوض — فعّله من إعدادات المتصفح.';return;}
      let sent=false;
      try{const r=await kReg();await r.showNotification('السوانح',{body:'ده إشعار تجريبي — لو وصلك، التذكيرات هتشتغل.',tag:'sawanih-test',icon:'./icon-192.png'});sent=true;}catch(e){sent=false;}
      if(!sent){try{new Notification('السوانح',{body:'ده إشعار تجريبي.'});sent=true;}catch(e){sent=false;}}
      out.textContent=sent?'نجح — لو الإشعار مش ظاهر، بص في شريط الإشعارات أو إعدادات الجهاز.':'فشل — المتصفح رفض يبعت الإشعار.';
    }catch(e){out.textContent='فشل — حصل خطأ.';}
    finally{btn.disabled=false;}
  };
}
function kPermHelp(){
  openSheet(sheetHead('تفعيل الإشعارات','مرة واحدة من إعدادات المتصفح، وبعدها كل التذكيرات تشتغل.')+
    '<p class="area-note">في كروم: دوس على أيقونة القفل (أو «ضبط») جنب عنوان الموقع ← «الإشعارات» ← «اسمح». أو من إعدادات كروم: إعدادات المواقع ← الإشعارات ← اسمح للموقع.</p>'+
    '<p class="area-note">'+(kNativeOn()?'في التطبيق (APK) الإشعار مش محتاج إذن المتصفح أصلًا.':'لو مش عارف توصل، من إعدادات الموبايل: التطبيقات ← كروم ← الإشعارات ← اسمح.')+'</p>'+
    '<div class="sheet-actions"><button class="btn" id="kPermTry" type="button">جرّب تاني</button><button class="btn ghost" id="kPermBack" type="button">رجوع</button></div>',sh=>{
      $('#kPermBack',sh).onclick=closeSheet;
      $('#kPermTry',sh).onclick=async()=>{
        try{const p=Notification.permission==='default'?await Notification.requestPermission():Notification.permission;
          if(p==='granted'){closeSheet();toast('الإشعارات اتفعّلت — ظبّط التذكير تاني');}
          else{$('#kPermTry',sh).textContent='لسه مقفولة';}
        }catch(e){}
      };
    });
}
const KPIN='konnasha-note-';
/* جدولة التذكير على مستوى النظام (APK). الويب مبيضمنش إشعار والتطبيق مقفول. */
function kNativeOn(){const a=window.AndroidReminder;return !!(a&&(typeof a.setAt==='function'||typeof a.set==='function'));}
function kNativeSet(id,at,title,text){
  const a=window.AndroidReminder;if(!a)return false;
  try{
    if(typeof a.setAt==='function'){return a.setAt(String(id),Number(at),String(title||''),String(text||''),'note')===true;}
    if(typeof a.set==='function'){
      const d=new Date(at);
      return a.set(String(id),d.getHours(),d.getMinutes(),String(d.getDay()),String(title||''),String(text||''),'note')===true;
    }
  }catch(e){}
  return false;
}
function kNativeCancel(id){const a=window.AndroidReminder;if(!a||typeof a.cancel!=='function')return;try{a.cancel(String(id));}catch(e){}}let kTickBusy=false;
function kPinClock(t){return ar(new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}));}
function kScopePath(){return location.pathname.replace(/[^\/]*$/,'');}
async function kReg(){if(!('serviceWorker' in navigator))throw new Error('worker');const r=await navigator.serviceWorker.getRegistration(location.href);if(!r?.scope.endsWith(kScopePath())||!r.active||!r.showNotification)throw new Error('worker');return r;}
async function kTick(){
  if(kTickBusy||!window.Notification||Notification.permission!=='granted')return;kTickBusy=true;
  try{
    const r=await kReg(), live=await r.getNotifications(), active=new Map(live.map(n=>[n.tag,n]));
    for(const p of S.pins.slice()){
      const e=S.entries.find(x=>x.id===p.id), tag=KPIN+p.id, n=active.get(tag);
      if(!e||(p.until&&p.until<=Date.now())||(p.shown&&!n)){if(n)n.close();S.pins=S.pins.filter(x=>x!==p);saveNow();continue;}
      if(p.native){continue;}
      if(!p.shown&&p.at<=Date.now()){
        await r.showNotification(kv.header?'السوانح':titleOf(e).slice(0,80),{body:kv.header?'عندك خاطرة مثبّتة':entryText(e).slice(0,130),tag,icon:'./icon-192.png',requireInteraction:false,data:{id:e.id},actions:[{action:'unpin',title:'شيل التثبيت'}]});p.shown=true;saveNow();
      }
    }
  }catch(e){}finally{kTickBusy=false;}
}
async function kUnpin(id){
  kNativeCancel(id);
  if(!kNativeOn()){
    try{const r=await kReg();const list=await r.getNotifications({tag:KPIN+id});list.forEach(n=>n.close());}catch(e){}
  }
  S.pins=(S.pins||[]).filter(p=>p.id!==id);saveNow();
}
function kPinMenu(){
  openSheet(sheetHead('شريط الإشعارات','الإشعار قابل للمسح من الموبايل. التوقيت بيشتغل والسوانح مفتوحة؛ لو قفلتها ممكن يتأخر لحد ما تفتحها.')+'<div id="kPinList"></div>',sh=>{
    const box=$('#kPinList',sh);const paint=()=>{box.replaceChildren();S.entries.forEach(e=>{const p=S.pins.find(x=>x.id===e.id);const row=el('div','set-row');const title=el('bdi','sr-l');title.textContent=titleOf(e);const b=el('button','chip',p?(p.shown?'شيل التثبيت':'إلغاء · '+kPinClock(p.at)):'ثبّت');b.onclick=()=>p?kUnpin(e.id).then(paint).catch(()=>toast('مش قادر أشيل الإشعار.')):kPinWhen(e);row.append(title,b);box.append(row);});if(!S.entries.length)box.append(el('div','area-note','اكتب خاطرة الأول عشان تقدر تثبّتها.'));};
    kTick().catch(()=>{}).finally(paint);
  });
}
function kPinWhen(e){
  const webOnly=!kNativeOn();
  openSheet(sheetHead('ثبّت الخاطرة',titleOf(e))+'<label class="nf-label" for="kAt">تظهر إمتى؟ (سيبها فاضية لو دلوقتي)</label><input class="sheet-ta k-find" type="datetime-local" id="kAt"><label class="nf-label" for="kDur">تفضل قد إيه؟</label><select class="sel" id="kDur"><option value="0">لحد ما أشيلها</option><option value="1">ساعة</option><option value="3">٣ ساعات</option></select><p class="area-note">'+(webOnly?'في المتصفح الإشعار بيطلع والتطبيق مفتوح (أو في الخلفية شوية). التطبيق (APK) هو اللي يضمن التذكير والتطبيق مقفول.':'التذكير بيتجدول في التطبيق نفسه، وبيوصل حتى لو التطبيق مقفول أو الجهاز اتعمّل له إعادة تشغيل.')+' نص الخاطرة ممكن يظهر على شاشة القفل حسب إعدادات جهازك.</p>'+kNotifDiagHTML()+'<p class="area-note" id="kPinError" role="status"></p><div class="sheet-actions"><button class="btn" id="kPinSave">ثبّت</button><button class="btn ghost" id="kPinBack">رجوع</button></div>',sh=>{
    $('#kPinBack',sh).onclick=closeSheet;
    kNotifDiagBind(sh);
    $('#kPinSave',sh).onclick=async()=>{
      const b=$('#kPinSave',sh), err=$('#kPinError',sh);b.disabled=true;
      try{
        const raw=$('#kAt',sh).value;
        const isNow=!raw;
        /* «دلوقتي» معناها يفكّره دلوقتي: في الويب فورًا، وفي التطبيق فورًا لو الجسر بيدعم،
           وإلا أقرب جدولة ممكنة (دقيقة) لأن setAt بترفض الوقت اللي فاضل عليه أقل من ثانية */
        let at=isNow?Date.now():($('#kAt',sh).valueAsDate?.valueOf()||Date.parse(raw));
        const duration=+$('#kDur',sh).value;
        if(!isNow&&!(at>0)){err.textContent='الميعاد مش مفهوم. جرّب تاني.';return;}
        if(!isNow&&at<Date.now()-60000){err.textContent='اختار ميعاد لسه ما جاش.';return;}
        /* مسار التطبيق: جدولة على مستوى النظام، مش محتاج إذن متصفح ولا service worker */
        if(kNativeOn()){
          const api=window.AndroidReminder||{};
          const title=titleOf(e), body=entryText(e).slice(0,130);
          let ok=false, immediate=false;
          if(isNow&&typeof api.notifyNow==='function'){
            try{ok=api.notifyNow(String(title),String(body),'note')===true;immediate=ok;}catch(x){ok=false;}
          }
          if(!ok){
            const when=isNow?Date.now()+60000:at;
            ok=kNativeSet(e.id,when,title,body);
            if(ok&&isNow)at=when;
          }
          if(!ok){err.textContent='التطبيق مقدرش يجدول التذكير. جرّب وقت تاني أو من شاشة الإشعارات في الموبايل.';return;}
          if(!S.pins.some(p=>p.id===e.id))S.pins.push({id:e.id,at,until:duration?at+duration*3600000:0,shown:true,native:true});
          if(!saveNow()){err.textContent='مش قادر أحفظ التذكير.';return;}
          closeSheet();toast(immediate?'التذكير وصلك دلوقتي':(isNow?'التذكير هيوصلك خلال دقيقة':'التذكير اتجدول في التطبيق'));return;
        }
        /* مسار الويب */
        if(!window.Notification||!navigator.serviceWorker){err.textContent='الإشعارات مش مدعومة في المتصفح ده.';return;}
        const perm=Notification.permission==='default'?await Notification.requestPermission():Notification.permission;
        if(perm!=='granted'){
          err.textContent='الإشعارات مقفولة من المتصفح.';
          const sb=$('#kPinSave',sh);if(sb){sb.textContent='فعّل الإشعارات';sb.onclick=()=>kPermHelp();}
          return;
        }
        await kReg();
        const prev=S.pins.slice(); if(!S.pins.some(p=>p.id===e.id))S.pins.push({id:e.id,at,until:duration?at+duration*3600000:0,shown:false});
        try{if(!saveNow())throw new Error('save');await kTick();}catch(x){S.pins=prev;saveNow();throw x;}
        closeSheet();toast('التذكير اتظبط — هيوصل والتطبيق مفتوح أو في الخلفية');
      }catch(x){err.textContent='التذكير ما اتبعتش. جرّب تاني.';}finally{b.disabled=false;}
    };
  });
}
function kOpenNote(id){const n=S.entries.find(e=>e.id===id);if(n){if(ed.entry)closeEditor();closeSheet();switchNoteFolder(n.folderId);openEditor(n.id);}}

/* ================= تذكير الكتابة ================= */
const K_REM_TEXT='هل تريد أن تكتب شيئًا؟';
function kRem(){
  if(!S.reminder||typeof S.reminder!=='object')S.reminder={on:false,hh:21,mm:0,days:[0,1,2,3,4,5,6],text:K_REM_TEXT,fired:''};
  const r=S.reminder;
  if(typeof r.hh!=='number')r.hh=21;if(typeof r.mm!=='number')r.mm=0;
  if(!Array.isArray(r.days)||!r.days.length)r.days=[0,1,2,3,4,5,6];
  if(typeof r.text!=='string'||!r.text.trim())r.text=K_REM_TEXT;
  return r;
}
/* الجدولة الأصلية في الـAPK (لو الجسر موجود) */
function kRemApk(){const a=window.AndroidReminder;return (a&&typeof a.set==='function')?a:null;}
function kRemPush(){
  const api=kRemApk(),r=kRem();if(!api)return;
  try{
    if(r.on){
      /* العقد المفضّل: set(id, hour24, minute, daysCsv, title, text, openTarget) */
      if(api.set.length>=3)api.set('konnasha-remind',r.hh,r.mm,r.days.join(','),'السوانح',r.text,'new');
      else api.set(JSON.stringify({id:'konnasha-remind',hh:r.hh,mm:r.mm,days:r.days,title:'السوانح',text:r.text,open:'new'}));
    }else{
      if(typeof api.cancel==='function')api.cancel('konnasha-remind');
      if(typeof api.clear==='function')api.clear();
    }
  }catch(e){}
}
async function kRemNotify(text,key){
  if(kRemApk())return false;
  if(!('Notification' in window)||Notification.permission!=='granted')return false;
  const opts={tag:'konnasha-remind-'+key,body:text,icon:'icon-192.png',badge:'icon-192.png',data:{fresh:1}};
  try{
    const reg=await navigator.serviceWorker.getRegistration();
    if(reg&&reg.showNotification){await reg.showNotification('السوانح',opts);return true;}
  }catch(e){}
  try{new Notification('السوانح',opts);return true;}catch(e){return false;}
}
function kRemTick(){
  const r=kRem();if(!r.on)return;
  const d=new Date();
  if(r.days.indexOf(d.getDay())<0)return;
  if(d.getHours()!==r.hh||d.getMinutes()!==r.mm)return;
  const key=d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()+' '+r.hh+':'+r.mm;
  if(r.fired===key)return;
  r.fired=key;saveNow();
  kRemNotify(r.text,key).catch(()=>{});
}
function kRemSheet(){
  const r=kRem();
  const hrs=Array.from({length:24},(_,i)=>'<option value="'+i+'"'+(i===r.hh?' selected':'')+'>'+kNum(i<10?'0'+i:i)+'</option>').join('');
  const mns=[0,5,10,15,20,25,30,35,40,45,50,55].map(i=>'<option value="'+i+'"'+(i===r.mm?' selected':'')+'>'+kNum(i<10?'0'+i:i)+'</option>').join('');
  const dayNames=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
  const days=dayNames.map((n,i)=>'<button type="button" class="chip'+(r.days.indexOf(i)>=0?' on':'')+'" data-d="'+i+'">'+n+'</button>').join('');
  const perm=('Notification' in window)?Notification.permission:'unsupported';
  openSheet(sheetHead('تذكير الكتابة','إشعار في وقت تختاره، ويفتحلك خاطرة جديدة.')+
    '<button class="set-row" id="kRemOn" type="button"><span class="sr-l">التذكير</span><span class="sr-r"><span id="kRemState">'+(r.on?'شغّال':'مقفول')+'</span></span></button>'+
    '<div class="nf-label">الوقت</div><div class="wk-fromto"><label>الساعة <select id="kRemH">'+hrs+'</select></label><label>الدقيقة <select id="kRemM">'+mns+'</select></label></div>'+
    '<div class="nf-label">أيام التكرار</div><div class="k-rem-days" id="kRemDays">'+days+'</div>'+
    '<label class="nf-label" for="kRemText">نص الرسالة</label><input id="kRemText" class="sheet-ta k-find" type="text" maxlength="120">'+
    '<p class="area-note" id="kRemNote"></p><div class="sheet-actions"><button class="btn" id="kRemSave" type="button">احفظ</button><button class="btn ghost" id="kRemBack" type="button">رجوع</button></div>',sh=>{
      const txt=$('#kRemText',sh);txt.value=r.text;
      const note=$('#kRemNote',sh);
      const paint=()=>{
        $('#kRemState',sh).textContent=r.on?'شغّال':'مقفول';
        const apk=!!kRemApk();
        note.textContent=apk?'الإشعار بيوصل من التطبيق حتى وهو مقفول.'
          :(perm==='granted'?'في المتصفح: الإشعار بيوصل والتطبيق مفتوح (أو في الخلفية شوية). والتطبيق مقفول خالص مش مضمون من غير التطبيق (APK).':'لازم تسمح بالإشعارات الأول عشان يوصلك.')
          +' ودوسة على الإشعار بتفتح خاطرة جديدة.';
      };
      paint();
      if(!sh.querySelector('.k-diag')){const d=el('div','k-diag');d.innerHTML=kNotifDiagHTML();sh.querySelector('.sheet-actions')?.before(d);kNotifDiagBind(sh);}
      $('#kRemOn',sh).onclick=()=>{r.on=!r.on;paint();};
      $('#kRemBack',sh).onclick=kSettings;
      sh.querySelectorAll('#kRemDays .chip').forEach(c=>{c.onclick=()=>{const i=Number(c.dataset.d);const at=r.days.indexOf(i);if(at>=0)r.days.splice(at,1);else r.days.push(i);r.days.sort((a,b)=>a-b);c.classList.toggle('on',r.days.indexOf(i)>=0);};});
      $('#kRemSave',sh).onclick=async()=>{
        r.hh=Number($('#kRemH',sh).value);r.mm=Number($('#kRemM',sh).value);
        r.text=(txt.value||'').trim()||K_REM_TEXT;
        if(!r.days.length){note.textContent='اختار يوم واحد على الأقل.';return;}
        r.fired='';
        if(r.on&&'Notification' in window&&Notification.permission==='default'){try{await Notification.requestPermission();}catch(e){}}
        saveNow();kRemPush();closeSheet();toast(r.on?'التذكير اتفعّل':'التذكير اتقفل');
      };
    });
}
/* ---------- تثبيت خاطرة في أعلى القايمة ---------- */
function kPinToggle(id){
  const e=S.entries.find(x=>x.id===id);if(!e)return;
  e.pin=!e.pin;saveNow();renderEntries();
  toast(e.pin?'الخاطرة اتثبّتت فوق':'الخاطرة اتفكّ تثبيتها');
}
function kPinsPaint(){
  document.querySelectorAll('.lib-card[data-id]').forEach(card=>{
    const id=card.dataset.id, e=S.entries.find(x=>x.id===id);if(!e)return;
    card.classList.toggle('k-pinned',!!e.pin);
    let b=card.querySelector('.ec-pin');
    if(b)b.remove();
    let badge=card.querySelector('.k-pinbadge');
    if(e.pin&&!badge){badge=el('span','k-pinbadge','مثبّتة');card.insertBefore(badge,card.firstChild);}
    if(!e.pin&&badge)badge.remove();
  });
}

/* ---------- سطر التاريخ: ميلادي وهجري (أم القرى) ---------- */
const K_AR='٠١٢٣٤٥٦٧٨٩';
const kNum=n=>String(n).replace(/[0-9]/g,d=>K_AR[+d]);
function kHijri(d){
  try{
    const f=new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura',{day:'numeric',month:'long',year:'numeric'});
    if(f.formatToParts){let day='',mon='',yr='';f.formatToParts(d).forEach(p=>{if(p.type==='day')day=p.value;if(p.type==='month')mon=p.value;if(p.type==='year')yr=p.value;});
      if(day&&mon&&yr)return kNum(day)+' '+mon.replace(/هـ/g,'').trim()+' '+kNum(yr)+' هـ';}
    return f.format(d);
  }catch(e){return '';}
}
function kDateLine(){
  const host=document.getElementById('kDate');if(!host)return;
  const d=new Date();
  const wd=(typeof WDAYS!=='undefined'&&WDAYS[d.getDay()])||'';
  const mo=(typeof MONTHS!=='undefined'&&MONTHS[d.getMonth()])||'';
  const greg=(wd?wd+' · ':'')+kNum(d.getDate())+' '+mo+' '+kNum(d.getFullYear());
  const hij=kHijri(d);
  host.textContent='';
  host.appendChild(document.createTextNode(greg));
  if(hij){host.appendChild(document.createTextNode(' · '));const b=document.createElement('b');b.textContent=hij;host.appendChild(b);}
  host.dataset.day=String(d.getDate());
}
function kBoot(unlocked){
  if(!unlocked)S=load();document.documentElement.dataset.theme=S.settings.theme;Object.entries(FONTS).forEach(([id,f])=>{const o=el('option');o.value=id;o.textContent=f.name;$('#edFont').append(o);});
  initInk();kBindEditor();kDateLine();renderEntries();kPinsPaint();try{kRemPush();}catch(e){}getBlob('custombg').then(x=>{if(typeof x==='string')customBg=x;});
  $('[data-open-settings]').onclick=kSettings;$('#kSearch').onclick=kFind;{const _pb=$('#kPins');if(_pb)_pb.onclick=kPinMenu;}$('#scrim').onclick=closeSheet;$('#saveWarnExport').onclick=()=>kExport();
  if(!Array.isArray(S.pins))S.pins=[];
  document.addEventListener('click',e=>{const img=e.target.closest?.('img.eb-inline');if(img&&ed.entry){e.preventDefault();inlineImgSheet(img);}});
  $('#edFsDown').onclick=()=>bumpEntryFs(-1);$('#edFsUp').onclick=()=>bumpEntryFs(1);$('#edInlineImg').onclick=insertInlineImage;
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){if($('#sheetWrap').classList.contains('on'))closeSheet();else if(ed.entry)closeEditor();}});
  if(navigator.serviceWorker){(function(){
    var had=!!navigator.serviceWorker.controller,reloading=false;
    navigator.serviceWorker.addEventListener('controllerchange',function(){
      if(!had||reloading)return;reloading=true;
      try{sessionStorage.setItem('sawanih-updated','1');}catch(e){}
      setTimeout(function(){try{location.replace(location.pathname+'?r='+Date.now());}catch(e){location.reload();}},350);
    });
    navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(function(reg){
      var last=0;function chk(f){var n=Date.now();if(!f&&n-last<20000)return;last=n;try{reg.update();}catch(e){}}
      chk(true);
      document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible')chk(false);});
      window.addEventListener('focus',function(){chk(false);});
      window.addEventListener('pageshow',function(){chk(false);});
      return kTick();
    }).catch(function(){});
    try{if(sessionStorage.getItem('sawanih-updated')){sessionStorage.removeItem('sawanih-updated');setTimeout(function(){try{toast('تم التحديث');}catch(e){}},1500);}}catch(e){}
  })();navigator.serviceWorker.addEventListener('message',e=>{const d=e.data||{};if(d.type==='konnasha-open')kOpenNote(d.id);else if(d.type==='konnasha-new'){try{closeSheet();newEntry();}catch(x){}}});}
  document.addEventListener('visibilitychange',()=>{if(document.hidden){quickVisibilityInput();flushSave();saveNow();}else{kDateLine();kRemTick();kPinsPaint();kTick().catch(()=>{});}});
  setInterval(()=>{kDateLine();kRemTick();kTick().catch(()=>{});},12000);
  window.addEventListener('beforeunload',()=>{quickVisibilityInput();flushSave();});
  if(location.hash.indexOf('new=1')>=0){
    const qs=new URLSearchParams(location.hash.replace(/^#/,''));
    const shared=qs.get('shared')==='1', pre=qs.get('t')||'';
    history.replaceState(null,'',location.pathname);
    setTimeout(async()=>{
      try{
        closeSheet();newEntry();
        let txt=pre;
        if(shared){try{const r=await fetch('./__shared',{cache:'reload'});if(r&&r.ok)txt=(await r.text())||txt;}catch(e){}}
        if(txt)kFillNew(txt);
        if(shared||txt){try{const n=await kAttachSharedImages();if(n)toast('اتضافت '+kNum(n)+' صورة للخاطرة');}catch(e){}}
      }catch(e){}
    },500);
  }
  if(location.hash.startsWith('#note=')){try{kOpenNote(decodeURIComponent(location.hash.slice(6)));}catch(e){}}
}
function kFillNew(txt){
  try{
    const box=$('#edText');if(!box)return;
    box.innerHTML=String(txt).split(/\n+/).filter(x=>x.trim()).map(l=>'<p>'+esc(l)+'</p>').join('')||'<p></p>';
    box.dispatchEvent(new Event('input',{bubbles:true}));
    try{box.focus();}catch(e){}
    toast('وصلت خاطرة من برّه — راجعها واحفظها');
  }catch(e){}
}

/* كل رسم للقايمة بيرسم التثبيت كمان */
const _kRenderEntries=renderEntries;
renderEntries=function(){_kRenderEntries();try{kPinsPaint();}catch(e){}};

kIntro();
kvRun();

/* ================= وسوم (#) ================= */
let kTag='';
const _kTagCache=new Map();
function kTagsOf(e){
  const ck=(e&&e.id||'')+'|'+(e&&e.updated||0)+'|'+(e&&e.plain?e.plain.length:0);
  const hit=_kTagCache.get(ck); if(hit) return hit;
  let t='';try{t=(entryPlain(e)||'')+' '+(entryText(e)||'');}catch(x){}
  const out=[],re=/#([\p{L}\p{N}_]{1,24})/gu;let m;
  while((m=re.exec(t))){const g=m[1].trim();if(g&&out.indexOf(g)<0)out.push(g);}
  if(_kTagCache.size>1500)_kTagCache.clear();
  _kTagCache.set(ck,out);
  return out;
}
let _kTagPending=0;
function kTagBar(){
  if(_kTagPending) return;
  _kTagPending=1;
  const run=()=>{_kTagPending=0;try{kTagBarNow();}catch(e){}};
  try{ if(window.requestIdleCallback) requestIdleCallback(run,{timeout:200}); else setTimeout(run,40); }catch(e){ setTimeout(run,40); }
}
function kTagBarNow(){
  if(typeof S==='undefined'||!S||!Array.isArray(S.entries))return;
  const tools=document.querySelector('.k-tools');if(!tools)return;
  let host=document.getElementById('kTagBar');
  if(!host){host=el('div','k-tagbar');host.id='kTagBar';tools.parentNode.insertBefore(host,tools.nextSibling);}
  const counts={};S.entries.forEach(e=>kTagsOf(e).forEach(t=>{counts[t]=(counts[t]||0)+1;}));
  const keys=Object.keys(counts).sort((a,b)=>counts[b]-counts[a]);
  const tasks=S.entries.filter(e=>e.task).length;
  if(!keys.length&&!tasks){host.innerHTML='';host.style.display='none';return;}
  host.style.display='';
  host.innerHTML='<button class="chip'+(kTag?'':' on')+'" data-tag="">الكل</button>'+
    (tasks?'<button class="chip'+(kTag==='__task'?' on':'')+'" data-tag="__task">المهام ('+kNum(tasks)+')</button>':'')+
    keys.map(t=>'<button class="chip'+(kTag===t?' on':'')+'" data-tag="'+esc(t)+'">#'+esc(t)+'</button>').join('');
  host.querySelectorAll('.chip').forEach(b=>{b.onclick=()=>{const v=b.dataset.tag;kTag=(v===kTag)?'':v;renderEntries();};});
}

/* ================= مهمة عامة جوه السوانح ================= */
const K_TASK_ADD='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="4" stroke-dasharray="3 3"></rect><path d="M12 9v6M9 12h6"></path></svg>';
const K_TASK_ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="4"></rect><path d="M8 12.5l2.5 2.5L16 9.5"></path></svg>';
const K_CHECK_ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="4"></rect><path d="M8 12.5l2.5 2.5L16 9.5"></path></svg>';
function kTaskToggle(id){
  const e=S.entries.find(x=>x.id===id);if(!e)return;
  e.task=e.task?null:{done:false,doneAt:0};saveNow();renderEntries();
  toast(e.task?'اتحوّلت لمهمة':'شيلناها من المهام');
}
function kTaskDone(id){
  const e=S.entries.find(x=>x.id===id);if(!e||!e.task)return;
  e.task.done=!e.task.done;e.task.doneAt=e.task.done?Date.now():0;saveNow();renderEntries();
}
function kTaskTap(id){
  const e=S.entries.find(x=>x.id===id);if(!e)return;
  if(e.task)kTaskDone(id);else kTaskToggle(id);
}

/* ================= كارت مشاركة بتصميم السوانح — من نفس DOM الخاطرة ================= */
const KC_W = 1080, KC_PAD = 92, KC_NOTE_W = 340;
const KC_BODY_W = KC_W - KC_PAD * 2;
const KC_SCALE = KC_BODY_W / KC_NOTE_W;
const KC_FONT = 'KCF';

function kcVars() {
  const cs = getComputedStyle(document.documentElement);
  const g = (n, fb) => { const v = (cs.getPropertyValue(n) || '').trim(); return v || fb; };
  return {
    paper: g('--paper', '#FAF4E7'), ink: g('--ink', '#4A3B2C'), ink2: g('--ink2', '#5E4F3C'),
    ink3: g('--ink3', '#72634E'), rule: g('--rule', '#E4D7C0'), rule2: g('--rule2', '#DCC3A6'),
    accent: g('--accent', '#5A6A4E'), accentInk: g('--accent-ink', '#4C5A42'), line: g('--line', '#E4D7C0')
  };
}
function kcB64(u8) {
  let s = '';
  const CH = 0x8000;
  for (let i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
  return btoa(s);
}
async function kcFontCss(families) {
  const want = families.map(f => String(f).replace(/["']/g, '').trim().toLowerCase());
  const seen = new Set(), out = [];
  for (const sheet of Array.from(document.styleSheets)) {
    let rules = null;
    try { rules = sheet.cssRules; } catch (e) { continue; }
    if (!rules) continue;
    for (const r of Array.from(rules)) {
      if (!r || !r.style || typeof r.style.getPropertyValue !== 'function') continue;
      const fam = (r.style.getPropertyValue('font-family') || '').replace(/["']/g, '').trim().toLowerCase();
      if (!fam || want.indexOf(fam) < 0) continue;
      const src = r.style.getPropertyValue('src') || '';
      const m = src.match(/url\(([^)]+)\)/);
      if (!m) continue;
      const url = m[1].replace(/["']/g, '').trim();
      if (seen.has(url)) continue;
      seen.add(url);
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const buf = await res.arrayBuffer();
        const type = /\.woff2/.test(url) ? 'woff2' : (/\.ttf/.test(url) ? 'truetype' : 'woff');
        out.push('@font-face{font-family:\'' + KC_FONT + '\';font-style:' + (r.style.getPropertyValue('font-style') || 'normal') +
          ';font-weight:' + (r.style.getPropertyValue('font-weight') || '400') +
          ';font-display:block;src:url(data:font/' + type + ';base64,' + kcB64(new Uint8Array(buf)) + ') format(\'' + type + '\');unicode-range:' +
          (r.style.getPropertyValue('unicode-range') || 'U+0-10FFFF') + ';}');
      } catch (e) {}
    }
  }
  return out.join('\n');
}
function kcCardCss(t) {
  return [
    '.kc{width:' + KC_W + 'px;box-sizing:border-box;padding:' + KC_PAD + 'px;background:' + t.paper + ';color:' + t.ink + ';direction:rtl;font-family:\'' + KC_FONT + '\',serif;position:relative}',
    '.kc-title{font-weight:700;font-size:64px;line-height:1.28;margin:0 0 10px;color:' + t.ink + '}',
    '.kc-date{font-size:27px;line-height:1.4;color:' + t.ink3 + ';margin:0 0 30px}',
    '.kc-bodywrap{width:' + KC_BODY_W + 'px;position:relative}',
    '.kc-note{width:' + KC_NOTE_W + 'px;transform-origin:top right;transform:scale(' + KC_SCALE + ');font-size:18px;line-height:34px;color:' + t.ink + ';word-break:break-word;' +
      'background-image:repeating-linear-gradient(to bottom, transparent 0 30px, ' + t.rule + ' 30px 31px, transparent 31px 34px);' +
      'background-origin:content-box;background-repeat:repeat;padding:0}',
    '.kc-note p{margin:0 0 2px}',
    '.kc-note h2{font-size:21px;font-weight:700;line-height:1.7;margin:18px 0 6px}',
    '.kc-note h3{font-size:19px;font-weight:700;line-height:1.7;margin:14px 0 6px}',
    '.kc-note blockquote{margin:14px 0;padding:6px 16px 6px 0;border-right:2px solid ' + t.accent + ';color:' + t.ink2 + ';font-size:19px;line-height:1.9}',
    '.kc-note ul,.kc-note ol{margin:10px 0;padding-inline-start:24px}',
    '.kc-note li{margin:4px 0}',
    '.kc-note b,.kc-note strong{font-weight:700}',
    '.kc-note u{text-decoration:underline}',
    '.kc-note s,.kc-note strike{text-decoration:line-through}',
    '.kc-note img.eb-inline{max-width:100%}',
    '.kc-note .kif-box{display:block;max-width:100%;box-sizing:border-box}',
    '.kc-note .kif-box > img.eb-inline{display:block;width:100%!important;max-width:100%;margin:0}',
    '.kc-note .kif-box > .eb-cap{display:block;width:100%;margin:5px 0 0;padding:0;text-align:center;font-size:.78em;color:' + t.ink3 + ';line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-word}',
    '.kc-note .kif-box[data-al="right"]{float:right;margin:6px 0 10px 14px}',
    '.kc-note .kif-box[data-al="left"]{float:left;margin:6px 14px 10px 0}',
    '.kc-note .kif-box[data-al="center"]{float:none;margin:8px auto}',
    '.kc-note .eb-cap{display:block;text-align:center;font-size:.78em;color:' + t.ink3 + ';line-height:1.5;margin:4px 0 10px}',
    '.kc-note .k-todo{display:flex;align-items:flex-start;gap:9px;margin:6px 0}',
    '.kc-note .k-todo-box{flex:none;width:20px;height:20px;margin-top:3px;border:1.6px solid ' + t.line + ';border-radius:6px;background:' + t.paper + ';position:relative;box-sizing:border-box}',
    '.kc-note .k-todo[data-done="1"] .k-todo-box{background:' + t.accent + ';border-color:' + t.accent + '}',
    '.kc-note .k-todo[data-done="1"] .k-todo-box::after{content:\'\';position:absolute;left:6px;top:2px;width:5px;height:10px;border:solid ' + t.paper + ';border-width:0 2px 2px 0;transform:rotate(42deg)}',
    '.kc-note .k-todo-tx{flex:1;min-width:0;outline:none}',
    '.kc-note .k-todo[data-done="1"] .k-todo-tx{text-decoration:line-through;color:' + t.ink3 + ';opacity:.8}',
    '.kc-foot{border-top:1px solid ' + t.rule2 + ';margin-top:40px;padding-top:16px;font-size:22px;line-height:1.5;color:' + t.accent + ';text-align:right}'
  ].join('\n');
}
async function kcDataUrl(blob) {
  return await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
}
function kcShot(el, w, h) {
  const maxW = 900;
  const k = w > maxW ? maxW / w : 1;
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w * k));
  cv.height = Math.max(1, Math.round(h * k));
  cv.getContext('2d').drawImage(el, 0, 0, cv.width, cv.height);
  return cv.toDataURL('image/jpeg', 0.87);
}
async function kcBlobData(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const im = new Image();
    await new Promise((res, rej) => { im.onload = res; im.onerror = rej; im.src = url; });
    const w = im.naturalWidth || 0, h = im.naturalHeight || 0;
    if (!w || !h) return '';
    return kcShot(im, w, h);
  } catch (e) { return ''; } finally { setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 8000); }
}
async function kcFixImages(root) {
  const ims = Array.from(root.querySelectorAll('img'));
  for (const im of ims) {
    const src = im.getAttribute('src') || '';
    const key = im.getAttribute('data-key');
    try {
      if (/^data:/.test(src)) continue;
      if (key && typeof getBlob === 'function') {
        const b = await getBlob(key);
        if (b) { const d = await kcBlobData(b); if (d) { im.setAttribute('src', d); continue; } }
      }
      if (/^blob:/.test(src)) {
        try { await im.decode(); } catch (e) {}
        const w = im.naturalWidth || 0, h = im.naturalHeight || 0;
        if (w && h) { im.setAttribute('src', kcShot(im, w, h)); continue; }
      }
      im.removeAttribute('src');
    } catch (e) { im.removeAttribute('src'); }
  }
  Array.from(root.querySelectorAll('img')).forEach(im => { if (!im.getAttribute('src')) im.remove(); });
}
async function kcNoteHtml(en) {
  try { if (ed.entry && ed.entry.id === en.id) flushSave(); } catch (e) {}
  const host = document.getElementById('edText');
  let html = '';
  if (ed.entry && ed.entry.id === en.id && host) html = host.innerHTML;
  else { const bl = entryBlocks(en) || []; html = (bl[0] && bl[0].v) || ''; }
  return String(html).replace(/\ssrc="blob:[^"]*"/g, '');
}
async function kCardCanvas(en) {
  try { await document.fonts.ready; } catch (e) {}
  const t = kcVars();
  const fams = ['Amiri'];
  try {
    const host = document.getElementById('edText');
    const f = getComputedStyle(host || document.body).fontFamily || '';
    const first = f.split(',')[0].replace(/["']/g, '').trim();
    if (first) fams.push(first);
  } catch (e) {}
  const fontCss = await kcFontCss(fams);
  const card = el('div', 'kc');
  card.innerHTML = '<div class="kc-title"></div><div class="kc-date"></div><div class="kc-bodywrap"><div class="kc-note"></div></div><div class="kc-foot">خاطرة من السوانح</div>';
  const title = (en.title && String(en.title).trim()) || titleOf(en) || 'خاطرة';
  card.querySelector('.kc-title').textContent = title;
  card.querySelector('.kc-date').textContent = fmtDate(en.created) + ' · ' + WDAYS[new Date(en.created).getDay()];
  const note = card.querySelector('.kc-note');
  note.innerHTML = await kcNoteHtml(en);
  Array.from(note.querySelectorAll('.kif-sel')).forEach(x => x.classList.remove('kif-sel'));
  Array.from(note.querySelectorAll('.eb-cap-edit')).forEach(x => x.classList.remove('eb-cap-edit'));
  Array.from(note.querySelectorAll('[contenteditable]')).forEach(x => x.removeAttribute('contenteditable'));
  Array.from(note.querySelectorAll('.kif-ui,.kif-bar,.eb-caret')).forEach(x => x.remove());
  await kcFixImages(note);
  const clear = document.createElement('div');
  clear.setAttribute('style', 'clear:both;height:0;margin:0;padding:0');
  note.appendChild(clear);

  const stage = el('div', 'kc-stage');
  stage.setAttribute('style', 'position:fixed;left:-20000px;top:0;width:' + KC_W + 'px;background:' + t.paper + ';pointer-events:none;z-index:-1');
  const styleEl = document.createElement('style');
  styleEl.textContent = fontCss + '\n' + kcCardCss(t);
  stage.appendChild(styleEl);
  stage.appendChild(card);
  document.body.appendChild(stage);
  try {
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const h = note.offsetHeight;
    note.style.transform = 'scale(' + KC_SCALE + ')';
    card.querySelector('.kc-bodywrap').style.height = Math.ceil(h * KC_SCALE) + 'px';
    await new Promise(r => requestAnimationFrame(r));
    const H = Math.ceil(card.getBoundingClientRect().height);
    const xml = new XMLSerializer().serializeToString(card);
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + (KC_W * 2) + '" height="' + (H * 2) + '" viewBox="0 0 ' + KC_W + ' ' + H + '">' +
      '<foreignObject x="0" y="0" width="' + KC_W + '" height="' + H + '">' +
      '<div xmlns="http://www.w3.org/1999/xhtml"><style>' + fontCss + '\n' + kcCardCss(t) + '</style>' + xml + '</div>' +
      '</foreignObject></svg>';
    const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('svg')); img.src = url; });
    const cv = document.createElement('canvas');
    cv.width = KC_W * 2; cv.height = H * 2;
    const g = cv.getContext('2d');
    g.fillStyle = t.paper; g.fillRect(0, 0, cv.width, cv.height);
    g.drawImage(img, 0, 0, cv.width, cv.height);
    return cv;
  } finally {
    try { stage.remove(); } catch (e) {}
  }
}
try { window.__kCard = kCardCanvas; window.__kCardById = function (id) { var en = S.entries.find(function (x) { return x.id === id; }); return kCardCanvas(en); }; } catch (e) {}
async function kShareCard(id) {
  const en = S.entries.find(x => x.id === id); if (!en) return;
  toast('بنجهّز الكارت…');
  try {
    const c = await kCardCanvas(en);
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    if (!blob) throw new Error('no blob');
    const name = 'konnasha-' + String(en.id).slice(-6) + '.png';
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'كارت السوانح' }); return; } catch (x) { if (x && x.name === 'AbortError') return; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 6000);
    toast('الكارت اتنزّل');
  } catch (e) { toast('مش قادر أعمل الكارت'); }
}

/* ================= خواطر الأسبوع ================= */
function kWeekSheet(){
  const now=Date.now(),from=now-7*864e5;
  const list=S.entries.filter(e=>(e.created||e.updated)>=from).sort((a,b)=>(b.created||b.updated)-(a.created||a.updated));
  const rows=list.length?list.map(e=>{
    const d=new Date(e.created||e.updated);
    const when=fmtDate(e.created||e.updated)+' · '+WDAYS[d.getDay()];
    return '<button class="set-row k-wk-row" data-id="'+esc(e.id)+'" type="button"><bdi class="sr-l">'+esc(titleOf(e))+'</bdi><span class="sr-r">'+esc(when)+'</span></button>';
  }).join(''):'<div class="area-note">مفيش خواطر جديدة الأسبوع ده. أول ما تكتب، هتلاقيها هنا.</div>';
  openSheet(sheetHead('خواطر الأسبوع','اللي كتبته في آخر ٧ أيام.')+
    '<div class="k-wk-count">'+kNum(list.length)+' خاطرة</div>'+rows+
    '<div class="sheet-actions"><button class="btn ghost" id="kWkCopy" type="button">انسخ القايمة</button><button class="btn ghost" id="kWkBack" type="button">رجوع</button></div>',sh=>{
    sh.querySelectorAll('.k-wk-row').forEach(r=>{r.onclick=()=>{closeSheet();kOpenNote(r.dataset.id);};});
    $('#kWkBack',sh).onclick=closeSheet;
    $('#kWkCopy',sh).onclick=()=>{copyText(list.map(e=>'• '+titleOf(e)).join('\n'));closeSheet();toast('اتنسخت');};
  });
}

/* ================= رسم الزيادات على الكروت ================= */
function kExtraPaint(){
  document.querySelectorAll('.lib-card[data-id]').forEach(card=>{
    const id=card.dataset.id,e=S.entries.find(x=>x.id===id);if(!e)return;
    card.classList.toggle('k-done',!!(e.task&&e.task.done));
    let tb=card.querySelector('.k-taskbox');
    if(!tb){tb=el('button','k-taskbox','');tb.type='button';tb.addEventListener('click',ev=>{ev.stopPropagation();kTaskTap(id);});card.appendChild(tb);}
    tb.innerHTML=e.task?K_CHECK_ICON:K_TASK_ADD;
    tb.classList.toggle('on',!!e.task);tb.classList.toggle('done',!!(e.task&&e.task.done));
    tb.title=e.task?(e.task.done?'خلّصتها':'شيل علامة الإنجاز'):'حوّلها لمهمة';
    tb.setAttribute('aria-label',tb.title);
    let bb=card.querySelector('.k-bell');
    if(!bb){bb=el('button','k-bell','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"></path><path d="M10.3 21a2 2 0 0 0 3.4 0"></path></svg>');
      bb.type='button';bb.title='تذكير للخاطرة';bb.setAttribute('aria-label','تذكير للخاطرة');
      bb.addEventListener('click',ev=>{ev.stopPropagation();try{kPinWhen(e);}catch(x){toast('مش قادر أفتح التذكير');}});card.appendChild(bb);}
    const hasPin=(S.pins||[]).some(p=>p.id===id);
    bb.classList.toggle('on',hasPin);
    bb.title=hasPin?'في تذكير للخاطرة':'تذكير للخاطرة';
    let cb=card.querySelector('.k-cardbtn');
    if(!cb){cb=el('button','k-cardbtn','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"></rect><path d="M7 15l3-3 2 2 3-4 2 2"></path></svg>');
      cb.type='button';cb.title='كارت مشاركة';cb.setAttribute('aria-label','كارت مشاركة');
      cb.addEventListener('click',ev=>{ev.stopPropagation();kShareCard(id);});card.appendChild(cb);}
  });
}


/* ================= صور جاية من مشاركة الـAPK ================= */
function kSharedBridge(){const a=window.AndroidShare;return (a&&typeof a.getImage==='function')?a:null;}
function kB64Blob(b64,mime){
  const bin=atob(b64),n=bin.length,arr=new Uint8Array(n);
  for(let i=0;i<n;i++)arr[i]=bin.charCodeAt(i);
  return new Blob([arr],{type:mime||'image/jpeg'});
}
async function kAttachSharedImages(){
  const api=kSharedBridge();if(!api)return 0;
  const keys=[];
  for(let i=0;i<10;i++){
    let raw=null;
    try{raw=api.getImage(i);}catch(e){break;}
    if(!raw)break;
    let o=null;try{o=JSON.parse(raw);}catch(e){break;}
    if(!o||!o.data)break;
    try{
      const blob=kB64Blob(o.data,o.mimeType);
      const key='emedia:'+uid();
      await putBlob(key,blob);
      keys.push(key);
    }catch(e){break;}
  }
  if(!keys.length)return 0;
  const box=$('#edText');
  if(!box)return 0;
  keys.forEach(k=>{
    const img=document.createElement('img');
    img.className='eb-inline';img.setAttribute('data-key',k);img.setAttribute('data-w','45');
    img.style.width='45%';img.alt='';
    const p=document.createElement('p');p.appendChild(img);
    box.appendChild(p);
  });
  try{hydrateInline(box);}catch(e){}
  box.dispatchEvent(new Event('input',{bubbles:true}));
  return keys.length;
}

/* ================= صوت يتحوّل نص (مسوّدة قابلة للتعديل) ================= */
let kSR=null,kSRText='',kSRDead=false;
function kVoiceSR(){return window.SpeechRecognition||window.webkitSpeechRecognition||null;}
function kVoiceStart(){
  if(kSRDead)return;
  const SR=kVoiceSR();if(!SR)return;
  try{
    kSR=new SR();kSR.lang='ar-EG';kSR.continuous=true;kSR.interimResults=true;kSR.maxAlternatives=1;
    kSR.onresult=e=>{let t='';for(let i=0;i<e.results.length;i++)t+=e.results[i][0].transcript+' ';kSRText=t.trim();};
    kSR.onerror=()=>{};
    kSR.onend=()=>{};
    kSR.start();
  }catch(e){kSR=null;kSRDead=true;}
}
function kVoiceStop(){
  const txt=(kSRText||'').trim();
  try{if(kSR)kSR.stop();}catch(e){}
  kSR=null;kSRText='';
  return txt;
}
function kVoiceInsert(txt){
  const box=$('#edText');if(!box||!txt)return;
  const p=document.createElement('p');p.textContent=txt;
  box.appendChild(p);
  box.dispatchEvent(new Event('input',{bubbles:true}));
  toast('المسوّدة تحت التسجيل — راجعها وعدّلها');
}
(function kVoiceHook(){
  if(typeof recBegin!=='function'||typeof recDoneTap!=='function')return;
  const _b=recBegin;
  recBegin=function(){const r=_b.apply(this,arguments);setTimeout(kVoiceStart,400);return r;};
  const _d=recDoneTap;
  recDoneTap=function(){
    const t=kVoiceStop();
    const r=_d.apply(this,arguments);
    if(t)setTimeout(function(){kVoiceInsert(t);},400);
    return r;
  };
  const h=document.getElementById('recHint2');
  if(h&&kVoiceSR()&&h.textContent.indexOf('التفريغ')<0)h.textContent=h.textContent+' جرّب التفريغ: لو المتصفح ساند العربي، هيظهر نص تحت التسجيل كمسوّدة تراجعها.';
})();


/* ================= ودجت الـAPK: آخر خاطرة ================= */
let kWidgetLast='';
function kWidgetPush(id,title){
  const w=window.AndroidWidget;
  if(!w||typeof w.setLastNote!=='function')return;
  const t=String(title||'').trim();
  const sig=String(id||'')+'|'+t;
  if(sig===kWidgetLast)return;
  try{w.setLastNote(String(id||''),t);kWidgetLast=sig;}catch(e){}
}
function kWidgetLatest(){
  try{
    const list=S.entries.slice().sort((a,b)=>b.updated-a.updated);
    const e=list[0];if(e)kWidgetPush(e.id,titleOf(e));
  }catch(x){}
}
function kWidgetCurrent(){
  try{
    if (ed.entry && ed.entry === quickDraft) return;
    if(typeof ed!=='undefined'&&ed&&ed.entry)kWidgetPush(ed.entry.id,titleOf(ed.entry));
    else kWidgetLatest();
  }catch(x){}
}
(function kWidgetHook(){
  if(typeof saveNow==='function'){
    const _s=saveNow;
    saveNow=function(){const r=_s.apply(this,arguments);try{kWidgetCurrent();}catch(e){}return r;};
  }
  if(typeof closeEditor==='function'){
    const _c=closeEditor;
    closeEditor=function(){try{kWidgetCurrent();}catch(e){}return _c.apply(this,arguments);};
  }
  setTimeout(kWidgetLatest,900);
  setTimeout(kWidgetLatest,2400);
})();

const _kfRender=renderEntries;
renderEntries=function(){
  const all=S.entries;
  if(kTag==='__task')S.entries=all.filter(e=>e.task);
  else if(kTag)S.entries=all.filter(e=>kTagsOf(e).indexOf(kTag)>=0);
  try{_kfRender();}finally{S.entries=all;}
  try{kExtraPaint();kTagBar();}catch(x){}
};
/* الإقلاع بيحصل جوه app.js قبل الملف ده، فبنلفّه ونعيد الرسم مرة */
(function(){
  const _b=kBoot;
  kBoot=function(u){_b(u);try{kExtraPaint();kTagBar();}catch(x){}};
  function kBootRepaint(){
    try{
      const list=document.getElementById('entriesList'); if(!list) return;
      const shown=list.querySelectorAll('.lib-card').length;
      const want=kVisibleCount();
      if(shown>0 || want<=0) return;   /* القايمة اترسمت فعلاً أو مفيش حاجة تُرسم */
      renderEntries();
    }catch(x){}
  }
  setTimeout(kBootRepaint,700);
  setTimeout(kBootRepaint,1800);
})();
(function kFeaturesBoot(){
  const tools=document.querySelector('.k-tools');
  if(tools&&!document.getElementById('kWeekBtn')){
    const b=el('button','chip','خواطر الأسبوع');b.id='kWeekBtn';b.type='button';
    b.onclick=kWeekSheet;tools.appendChild(b);
  }
  try{kTagBar();}catch(x){}
})();

/* ================= سمات ومظهر وخيارات القايمة ================= */
const K_THEMES=[
  {id:'cream',name:'فاتح',   bg:'#F6F1E7',card:'#FFFCF6',ink:'#3B3833',ac:'#5A6A4E'},
  {id:'day',  name:'دافئ',   bg:'#F2EBDE',card:'#FAF4E7',ink:'#4A3B2C',ac:'#845432'},
  {id:'sand', name:'رملي',   bg:'#F2E7D5',card:'#FCF5E8',ink:'#3C362C',ac:'#765B39'},
  {id:'sage', name:'أخضر',   bg:'#ECEFE6',card:'#F9FBF3',ink:'#343830',ac:'#57684A'},
  {id:'olive',name:'زيتوني', bg:'#E9E6D8',card:'#F8F5EA',ink:'#38382C',ac:'#62623F'},
  {id:'dawn', name:'وردي',   bg:'#F4E9E4',card:'#FDF7F3',ink:'#43332E',ac:'#885140'},
  {id:'lilac',name:'بنفسجي', bg:'#EFEAF4',card:'#F9F6FD',ink:'#322C3A',ac:'#6B5B8A'},
  {id:'ink',  name:'رمادي',  bg:'#25231F',card:'#302D27',ink:'#E9E2D4',ac:'#C3CFB2'},
  {id:'night',name:'ليلي',   bg:'#15160F',card:'#1E2118',ink:'#E7E1CF',ac:'#A9BC94'}
];
const K_NOTE_COLORS=[['','بدون'],['#B0674F','طوبي'],['#B08A3E','عسلي'],['#5A7A56','أخضر'],['#4F6C86','أزرق'],['#7A5A86','بنفسجي'],['#8A7A5A','رملي']];
function kSet(id,val){S.settings[id]=val;saveNow();}
function kSetDefaults(){
  if(typeof S==='undefined'||!S||!S.settings)return {bg:{dim:74,blur:6,on:false},sort:'new',view:'list',fs:'m',words:true};
  const s=S.settings;
  if(!s.bg||typeof s.bg!=='object')s.bg={dim:74,blur:6,on:false};
  if(typeof s.sort!=='string')s.sort='new';
  if(typeof s.noteSortChosen!=='boolean')s.noteSortChosen=false;
  if(!s.noteSortChosen)s.noteSort='created';           /* افتراضي قديم مش اختيار → تاريخ الإنشاء */
  else if(typeof s.noteSort!=='string')s.noteSort='created';
  if(typeof s.folderSort!=='string')s.folderSort='name';
  if(typeof s.view!=='string')s.view='list';
  if(typeof s.fs!=='string')s.fs='m';
  if(typeof s.words!=='boolean')s.words=true;
  return s;
}
/* ---------- الخلفية ---------- */
let kBgUrl='';
function kApplyBg(){
  const s=kSetDefaults(),b=s.bg;if(!b)return;
  document.documentElement.style.setProperty('--bg-dim',(Math.max(0,Math.min(90,b.dim))/100).toString());
  document.documentElement.style.setProperty('--bg-blur',(Math.max(0,Math.min(24,b.blur))||0)+'px');
  const on=!!(b.on&&kBgUrl);
  document.body.classList.toggle('k-hasbg',on);
  if(on)document.body.style.setProperty('--bg-img','url("'+kBgUrl+'")');
}
async function kLoadBg(){
  try{const v=await getBlob('custombg');
    if(v instanceof Blob){kBgUrl=URL.createObjectURL(v);kApplyBg();}
  }catch(e){}
}
async function kPickBg(file){
  if(!file)return;
  try{
    await putBlob('custombg',new Blob([file],{type:file.type||'image/jpeg'}));
    if(kBgUrl)URL.revokeObjectURL(kBgUrl);
    kBgUrl=URL.createObjectURL(file);
    const s=kSetDefaults();s.bg.on=true;saveNow();kApplyBg();kBgSheet();
    toast('الخلفية اتحفظت');
  }catch(e){toast('مش قادر أحفظ الصورة');}
}
async function kClearBg(){
  try{await delBlob('custombg');}catch(e){}
  if(kBgUrl)URL.revokeObjectURL(kBgUrl);kBgUrl='';
  const s=kSetDefaults();s.bg.on=false;saveNow();kApplyBg();kBgSheet();
}
function kBgSheet(){
  const s=kSetDefaults(),b=s.bg;
  openSheet(sheetHead('خلفية التطبيق','صورة من جهازك تحت الخواطر، مع تعتيم وتمويه تحكّم فيهم.')+
   (kBgUrl?'<div class="k-bgprev"><img src="'+kBgUrl+'" alt=""></div>':'')+
   '<div class="sheet-actions"><button class="btn" id="kPickBg" type="button">'+(kBgUrl?'غيّر الصورة':'اختار صورة')+'</button>'+(kBgUrl?'<button class="btn ghost" id="kDelBg" type="button">شيل الصورة</button>':'')+'</div>'+
   '<label class="nf-label" for="kDim">التعتيم <b id="kDimV">'+kNum(b.dim)+'٪</b></label><input id="kDim" class="k-range" type="range" min="40" max="92" step="2" value="'+b.dim+'">'+
   '<label class="nf-label" for="kBlur">التمويه <b id="kBlurV">'+kNum(b.blur)+'</b></label><input id="kBlur" class="k-range" type="range" min="0" max="20" step="1" value="'+b.blur+'">'+
   '<p class="area-note">كل ما التعتيم يزيد، النص يبان أوضح على الصورة. الكروت نفسها بخلفية صلبة فالنص جواها مقروء دايمًا.</p>'+
   '<div class="sheet-actions"><button class="btn ghost" id="kBgBack" type="button">رجوع</button></div>',sh=>{
    $('#kBgBack',sh).onclick=kSettings;
    const f=document.createElement('input');f.type='file';f.accept='image/*';f.style.display='none';
    document.body.appendChild(f);
    f.addEventListener('change',()=>{const file=f.files&&f.files[0];f.remove();kPickBg(file);});
    $('#kPickBg',sh).onclick=()=>f.click();
    const del=$('#kDelBg',sh);if(del)del.onclick=kClearBg;
    const dim=$('#kDim',sh),blur=$('#kBlur',sh);
    dim.oninput=()=>{s.bg.dim=Number(dim.value);$('#kDimV',sh).textContent=kNum(s.bg.dim)+'٪';kApplyBg();};
    dim.onchange=()=>saveNow();
    blur.oninput=()=>{s.bg.blur=Number(blur.value);$('#kBlurV',sh).textContent=kNum(s.bg.blur);kApplyBg();};
    blur.onchange=()=>saveNow();
  });
}
/* ---------- اختيار السمة بمعاينة ---------- */
function kThemeGrid(host){
  host.innerHTML='';
  K_THEMES.forEach(t=>{
    const b=el('button','k-th'+(S.settings.theme===t.id?' on':''));
    b.type='button';
    b.style.background=t.bg;
    b.innerHTML='<span class="k-th-card" style="background:'+t.card+'"><i style="background:'+t.ink+'"></i><i style="background:'+t.ink+'"></i><i style="background:'+t.ac+'"></i></span><b style="color:'+t.ink+'">'+t.name+'</b>';
    b.onclick=()=>{S.settings.theme=t.id;document.documentElement.dataset.theme=t.id;saveNow();kThemeGrid(host);kApplyBg();};
    host.appendChild(b);
  });
}
/* ---------- القايمة: عرض/ترتيب/كلمات ---------- */
function kApplyView(){
  const s=kSetDefaults();if(!s.view)return;
  document.body.classList.toggle('k-grid',s.view==='grid');
  document.body.dataset.kfs=s.fs;
}
function kListSheet(){
  const s=kSetDefaults();
  const chip=(id,val,label)=>'<button type="button" class="chip'+(s[id]===val?' on':'')+'" data-k="'+id+'" data-v="'+val+'">'+label+'</button>';
  openSheet(sheetHead('شكل القايمة','خيارات بسيطة، وكلها بتتحفظ على جهازك.')+
   '<div class="nf-label">العرض</div><div class="wk-kinds" id="kViewRow">'+chip('view','list','قايمة')+chip('view','grid','شبكة')+'</div>'+
   '<div class="nf-label">الترتيب</div><button class="set-row" id="kSortRow" type="button"><span class="sr-l">ترتيب الخواطر والمجلدات</span><span class="sr-r">افتح</span></button>'+
   '<div class="nf-label">حجم الخط</div><div class="wk-kinds" id="kFsRow">'+chip('fs','s','صغير')+chip('fs','m','عادي')+chip('fs','l','كبير')+'</div>'+
   '<div class="nf-label">عدّاد الكلمات</div><div class="wk-kinds" id="kWordsRow"><button type="button" class="chip'+(s.words?' on':'')+'" data-k="words" data-v="1">بيظهر</button><button type="button" class="chip'+(!s.words?' on':'')+'" data-k="words" data-v="0">مخفي</button></div>'+
   '<div class="sheet-actions"><button class="btn ghost" id="kListBack" type="button">رجوع</button></div>',sh=>{
    $('#kListBack',sh).onclick=kSettings;
    const srtRow=$('#kSortRow',sh);if(srtRow)srtRow.onclick=()=>{try{kSortSheet();}catch(e){}};
    sh.querySelectorAll('.chip').forEach(c=>{c.onclick=()=>{
      const key=c.dataset.k,v=c.dataset.v;
      if(key==='words')S.settings.words=(v==='1');else S.settings[key]=v;
      saveNow();kApplyView();renderEntries();kListSheet();
    };});
  });
}
/* ---------- الأرشيف والسلة ---------- */
function kArchiveToggle(id){
  const e=S.entries.find(x=>x.id===id);if(!e)return;
  e.archived=!e.archived;if(e.archived)e.trashed=0;saveNow();renderEntries();
  toast(e.archived?'اتنقلت للأرشيف':'رجعت للقايمة');
}
function kTrash(id){
  const e=S.entries.find(x=>x.id===id);if(!e)return;
  e.trashed=Date.now();e.archived=false;
  try{if(S.pins&&S.pins.some(p=>p.id===id)){S.pins=S.pins.filter(p=>p.id!==id);if(typeof kNativeCancel==='function')kNativeCancel(id);}}catch(x){}
  saveNow();renderEntries();toast('اتنقلت للسلة');
}
function kRestore(id){
  const e=S.entries.find(x=>x.id===id);if(!e)return;
  e.trashed=0;e.archived=false;saveNow();renderEntries();toast('رجعت');
}
function kEmptyTrash(){
  const gone=S.entries.filter(e=>e.trashed);
  if(!gone.length){toast('السلة فاضية');return;}
  try{gone.forEach(e=>{if(typeof kNativeCancel==='function')kNativeCancel(e.id);});}catch(x){}
  S.entries=S.entries.filter(e=>!e.trashed);saveNow();gone.forEach(e=>{try{purgeInk(e.id);}catch(x){}});renderEntries();toast('السلة اتفضّت');
}
function kTrashSheet(){
  const list=S.entries.filter(e=>e.trashed).sort((a,b)=>b.trashed-a.trashed);
  const rows=list.length?list.map(e=>'<div class="set-row"><bdi class="sr-l">'+esc(titleOf(e))+'</bdi><span class="sr-r"><button class="chip" data-r="'+esc(e.id)+'" type="button">رجّع</button></span></div>').join(''):'<div class="area-note">السلة فاضية.</div>';
  openSheet(sheetHead('السلة','الخواطر اللي شيلتها. تقدر ترجّعها في أي وقت.')+rows+
   '<div class="sheet-actions">'+(list.length?'<button class="btn ghost" id="kTrashEmpty" type="button">فضّي السلة</button>':'')+'<button class="btn ghost" id="kTrashBack" type="button">رجوع</button></div>',sh=>{
    $('#kTrashBack',sh).onclick=kSettings;
    const em=$('#kTrashEmpty',sh);if(em)em.onclick=()=>{kEmptyTrash();kTrashSheet();};
    sh.querySelectorAll('[data-r]').forEach(b=>{b.onclick=()=>{kRestore(b.dataset.r);kTrashSheet();};});
  });
}
function kArchiveSheet(){
  const list=S.entries.filter(e=>e.archived).sort((a,b)=>b.updated-a.updated);
  const rows=list.length?list.map(e=>'<div class="set-row"><bdi class="sr-l">'+esc(titleOf(e))+'</bdi><span class="sr-r"><button class="chip" data-a="'+esc(e.id)+'" type="button">رجّع</button></span></div>').join(''):'<div class="area-note">مفيش خواطر في الأرشيف.</div>';
  openSheet(sheetHead('الأرشيف','خواطر شيلتها من القايمة وبتحتفظ بيها.')+rows+
   '<div class="sheet-actions"><button class="btn ghost" id="kArchBack" type="button">رجوع</button></div>',sh=>{
    $('#kArchBack',sh).onclick=kSettings;
    sh.querySelectorAll('[data-a]').forEach(b=>{b.onclick=()=>{kArchiveToggle(b.dataset.a);kArchiveSheet();};});
  });
}
/* ---------- لون الخاطرة ---------- */
function kColorSheet(id){
  const e=S.entries.find(x=>x.id===id);if(!e)return;
  const cur=e.color||'';
  openSheet(sheetHead('لون الخاطرة','لون خفيف على الكارت عشان تميّزها بسرعة.')+
   '<div class="k-colors">'+K_NOTE_COLORS.map(([v,n])=>'<button type="button" class="k-color'+(cur===v?' on':'')+'" data-c="'+v+'" title="'+n+'" style="background:'+(v||'transparent')+'"></button>').join('')+'</div>'+
   '<div class="sheet-actions"><button class="btn ghost" id="kColorBack" type="button">رجوع</button></div>',sh=>{
    $('#kColorBack',sh).onclick=closeSheet;
    sh.querySelectorAll('.k-color').forEach(b=>{b.onclick=()=>{e.color=b.dataset.c||'';saveNow();closeSheet();renderEntries();};});
  });
}
/* ---------- وضع القراءة بملء الشاشة ---------- */
function kFocusScroll(){return {win:(window.scrollY||0),flow:(document.querySelector('#edFlow')?.scrollTop||0),ed:(document.querySelector('#editor')?.scrollTop||0)};}
function kFocusPrevent(ev){try{ev.preventDefault();}catch(e){}}
function kFocusListeners(on){
  const m=on?'addEventListener':'removeEventListener';
  try{document[m]('selectstart',kFocusPrevent,true);document[m]('contextmenu',kFocusPrevent,true);document[m]('dragstart',kFocusPrevent,true);}catch(e){}
}
function kEditorOpen(){
  const ed=document.querySelector('#editor');
  return !!(ed&&ed.classList.contains('on'));
}
function kFocusButtons(){
  let top=document.getElementById('kExitRead');
  if(!top){
    top=el('button','k-exitread','✕ خروج من القراءة');
    top.id='kExitRead';top.type='button';top.setAttribute('aria-label','خروج من وضع القراءة');
    top.onclick=()=>kFocusExit(true);
    document.body.appendChild(top);
  }
  let bot=document.getElementById('kExitReadB');
  if(!bot){
    bot=el('button','k-exitread k-exitread-b','✕ خروج');
    bot.id='kExitReadB';bot.type='button';bot.setAttribute('aria-label','خروج من وضع القراءة');
    bot.onclick=()=>kFocusExit(true);
    document.body.appendChild(bot);
  }
  top.hidden=false;bot.hidden=false;
}
function kFocusExit(restore){
  if(!document.body.classList.contains('k-focus'))return;
  document.body.classList.remove('k-focus');
  ['kExitRead','kExitReadB'].forEach(id=>{const b=document.getElementById(id);if(b)b.hidden=true;});
  kFocusListeners(false);
  try{kSideApply();}catch(e){}
  if(restore){
    const pos=window.__kFocusPos||{win:0,flow:0,ed:0};
    try{window.scrollTo(0,pos.win);}catch(e){}
    try{const f=document.querySelector('#edFlow');if(f)f.scrollTop=pos.flow;}catch(e){}
    try{const d=document.querySelector('#editor');if(d)d.scrollTop=pos.ed;}catch(e){}
  }
}
/* أمان: وضع القراءة ما يفضلش شغال والمحرر مقفول (ده كان بيخفي الهيدر وزرار «خاطرة جديدة») */
function kFocusGuard(){if(!kEditorOpen())kFocusExit(false);}
function kFocusToggle(){
  if(document.body.classList.contains('k-focus')){kFocusExit(true);return;}
  if(!kEditorOpen())return;
  document.body.classList.add('k-focus');
  /* نلغي أي تحديد/فوكس قبل ما ندخل */
  try{const a=document.activeElement;if(a&&a.blur)a.blur();}catch(e){}
  try{const sel=window.getSelection();if(sel&&sel.removeAllRanges)sel.removeAllRanges();}catch(e){}
  window.__kFocusPos=kFocusScroll();
  kFocusButtons();
  kFocusListeners(true);
  try{kSideApply();}catch(e){}
}
/* ---------- رسم إضافي: لون، كلمات، أزرار ---------- */
function kWordCount(e){
  let t='';try{t=(entryPlain(e)||entryText(e)||'');}catch(x){}
  const w=String(t).trim().split(/\s+/).filter(Boolean).length;
  return w;
}
function kRichPaint(){
  document.querySelectorAll('.lib-card[data-id]').forEach(card=>{
    const id=card.dataset.id,e=S.entries.find(x=>x.id===id);if(!e)return;
    if(e.color){card.style.setProperty('--note-color',e.color);card.classList.add('k-colored');}
    else{card.style.removeProperty('--note-color');card.classList.remove('k-colored');}
    let mb=card.querySelector('.k-more');
    if(!mb){mb=el('button','k-more','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round"><circle cx="5" cy="12" r="1.4"></circle><circle cx="12" cy="12" r="1.4"></circle><circle cx="19" cy="12" r="1.4"></circle></svg>');
      mb.type='button';mb.title='اختيارات الخاطرة';mb.setAttribute('aria-label','اختيارات الخاطرة');
      mb.addEventListener('click',ev=>{ev.stopPropagation();kNoteMenu(id);});card.appendChild(mb);}
    const s=kSetDefaults();
    const num=card.querySelector('.lib-num');
    if(num){
      const base=num.dataset.kbase||num.textContent;
      if(!num.dataset.kbase)num.dataset.kbase=base;
      num.textContent=s.words?(base+' · '+kNum(kWordCount(e))+' كلمة'):base;
    }
  });
}
function kNoteMenu(id){
  const e=S.entries.find(x=>x.id===id);if(!e)return;
  const row=(label,fn,cls)=>'<button class="set-row'+(cls?' '+cls:'')+'" data-act="1" type="button">'+label+'</button>';
  openSheet(sheetHead(titleOf(e),'اختيارات سريعة للخاطرة.')+
    '<button class="set-row" id="kMShare" type="button">مشاركة الخاطرة</button>'+
    '<button class="set-row" id="kMCard" type="button">كارت مشاركة</button>'+
    '<button class="set-row" id="kMTask" type="button">'+(e.task?(e.task.done?'شيل علامة الإنجاز':'خلّصتها'):'حوّلها لمهمة')+'</button>'+
    '<button class="set-row" id="kMRen" type="button">تغيير العنوان</button>'+
    '<button class="set-row" id="kMMove" type="button">نقل لمجلد</button>'+
    ((typeof window.kHasMedia === 'function' && window.kHasMedia(e)) ? '<button class="set-row" id="kMCover" type="button">اختيار صورة الغلاف</button>' : '')+
    '<button class="set-row" id="kMColor" type="button">لون الخاطرة</button>'+
    '<button class="set-row" id="kMPin" type="button">'+(e.pin?'شيل التثبيت من فوق':'ثبّت في أعلى القايمة')+'</button>'+
    '<button class="set-row" id="kMRem" type="button">تذكير للخاطرة</button>'+
    '<button class="set-row" id="kMArch" type="button">'+(e.archived?'رجّعها من الأرشيف':'انقلها للأرشيف')+'</button>'+
    '<button class="set-row" id="kMTrash" type="button">انقلها للسلة</button>'+
    '<div class="sheet-actions"><button class="btn ghost" id="kMBack" type="button">رجوع</button></div>',sh=>{
    $('#kMBack',sh).onclick=closeSheet;
    $('#kMShare',sh).onclick=()=>{closeSheet();shareSheet(id);};
    $('#kMCard',sh).onclick=()=>{closeSheet();kShareCard(id);};
    $('#kMTask',sh).onclick=()=>{closeSheet();kTaskTap(id);};
    $('#kMRen',sh).onclick=()=>{closeSheet();renameEntry(id);};
    $('#kMMove',sh).onclick=()=>{closeSheet();moveNoteSheet(e);};
    const covBtn=$('#kMCover',sh); if(covBtn)covBtn.onclick=()=>{closeSheet();try{window.kCoverSheet(id);}catch(x){}};
    $('#kMColor',sh).onclick=()=>kColorSheet(id);
    $('#kMPin',sh).onclick=()=>{kPinToggle(id);closeSheet();};
    $('#kMRem',sh).onclick=()=>{closeSheet();try{kPinWhen(e);}catch(x){}};
    $('#kMArch',sh).onclick=()=>{kArchiveToggle(id);closeSheet();};
    $('#kMTrash',sh).onclick=()=>{kTrash(id);closeSheet();};
  });
}
const _kRichRender=renderEntries;
renderEntries=function(){
  const s=kSetDefaults();
  {
    const all=S.entries,keep=S.entries;
    let view=all.filter(e=>!e.archived&&!e.trashed);
    const ns=s.noteSort||'created';
    if(ns==='title')view=view.slice().sort((a,b)=>String(titleOf(a)).localeCompare(String(titleOf(b)),'ar'));
    else if(ns==='created')view=view.slice().sort((a,b)=>(b.created||0)-(a.created||0));
    else view=view.slice().sort((a,b)=>(b.updated||0)-(a.updated||0));
    try{S.entries=view;_kRichRender();}finally{S.entries=keep;}
  }
  try{kRichPaint();}catch(x){return;}
};


/* ================= تصوير مباشر: صورة وفيديو ================= */
function kB64ToBlob(b64,mime){
  const bin=atob(b64),n=bin.length,u=new Uint8Array(n);
  for(let i=0;i<n;i++)u[i]=bin.charCodeAt(i);
  return new Blob([u],{type:mime||'image/jpeg'});
}
function kPartsToBlob(parts,mime){
  const type=mime||'application/octet-stream';
  /* كل جزء ممكن ييجي مقصوص في نص الكوانتم، فبنكمّل الباقي مع اللي بعده */
  try{
    const bufs=[];let carry='';
    for(const part of parts){
      let str=carry+String(part||'');
      const rem=str.length%4;
      if(rem){carry=str.slice(str.length-rem);str=str.slice(0,str.length-rem);}else carry='';
      if(!str)continue;
      const bin=atob(str),n=bin.length,u=new Uint8Array(n);
      for(let i=0;i<n;i++)u[i]=bin.charCodeAt(i);
      bufs.push(u);
    }
    if(carry){const bin=atob(carry),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);bufs.push(u);}
    return new Blob(bufs,{type});
  }catch(e){
    /* احتياط: نجمع الكل ونفك مرة واحدة */
    return kB64ToBlob(parts.join(''),type);
  }
}
async function kInsertMediaTo(entryId,blob,kind,name){
  try{
    if(!blob||!blob.size){toast('الملف فاضي');return false;}
    const entry=(entryId&&S.entries.find(x=>x.id===entryId))||(ed&&ed.entry);
    if(!entry){toast('افتح خاطرة الأول');return false;}
    const target = entry === quickOrigin ? entry : null;
    const key='emedia:'+uid(), release=holdQuickMedia(target);
    try { await putBlob(key,blob); } finally { release(); }
    if (!quickMediaAllowed(target, key)) return false;
    const list=entryBlocks(entry);
    if(!list){toast('مش قادر أضيف للخاطرة دي');return false;}
    try{undoPush(kind==='photo'?'إضافة صورة':'إضافة فيديو');}catch(e){}
    const blk=kind==='photo'
      ? {t:'page',key,kind:'photo',name:name||'',mime:blob.type||'image/jpeg',size:blob.size}
      : {t:'page',key,kind:'video',name:name||'',mime:blob.type||'video/mp4',size:blob.size,w:78,al:'center'};
    list.push(blk,{t:'text',v:''});
    registerQuickEntry(entry);
    entry.updated=Date.now();
    saveNow();
    if(ed&&ed.entry&&ed.entry.id===entry.id){renderFlow();}
    else{try{renderEntries();}catch(e){}}
    toast(kind==='photo'?'الصورة اتضافت':'الفيديو اتضاف');
    return true;
  }catch(e){toast('مش قادر أضيف الملف');return false;}
}
function kInsertMedia(blob,kind,name){return kInsertMediaTo((ed&&ed.entry&&ed.entry.id)||'',blob,kind,name);}

/* ================= نص جانب الصورة (تنسيق المجلات) ================= */
function kSideSheet(b){
  if(!ed||!ed.entry||!b)return;
  let side=b.side==='left'?'left':'right';
  openSheet(sheetHead('نص جانب الصورة','اختار ناحية الصورة واكتب الكلام اللي جانبها. الكلام اللي بعد كده بيلتف حواليها ويكمّل تحتها.')
    +'<div class="k-side-pick" role="group" aria-label="ناحية الصورة">'
    +'<button class="chip" type="button" data-s="right">الصورة يمين</button>'
    +'<button class="chip" type="button" data-s="left">الصورة شمال</button>'
    +'</div>'
    +'<label class="nf-label" for="kSideCap">النص الجانبي</label>'
    +'<textarea class="sheet-ta" id="kSideCap" rows="4" dir="auto" placeholder="عنوان أو سطر جانب الصورة…"></textarea>'
    +'<div class="sheet-actions"><button class="btn" id="kSideSave" type="button">احفظ</button>'
    +'<button class="btn ghost" id="kSideOff" type="button">شيل النص الجانبي</button></div>'
    +'<div class="sheet-actions"><button class="btn ghost" id="kSideBack" type="button">رجوع</button></div>',sh=>{
      const ta=$('#kSideCap',sh);
      ta.value=b.cap?String(b.cap).replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,'').trim():'';
      const paint=()=>{sh.querySelectorAll('.k-side-pick .chip').forEach(x=>x.classList.toggle('on',x.dataset.s===side));};
      sh.querySelectorAll('.k-side-pick .chip').forEach(x=>{x.onclick=()=>{side=x.dataset.s;paint();};});
      paint();
      $('#kSideBack',sh).onclick=closeSheet;
      $('#kSideOff',sh).onclick=()=>{
        const oldSide=b.side,oldCap=b.cap;
        delete b.side;delete b.cap;
        if(!saveNow()){b.side=oldSide;b.cap=oldCap;toast('مش قادر أحفظ');return;}
        closeSheet();renderFlow();toast('اتشال النص الجانبي');
      };
      $('#kSideSave',sh).onclick=()=>{
        const oldSide=b.side,oldCap=b.cap;
        b.side=side;
        const txt=ta.value.trim();
        if(txt)b.cap=txt;else delete b.cap;
        if(ed&&ed.entry)ed.entry.updated=Date.now();
        if(!saveNow()){b.side=oldSide;if(oldCap===undefined)delete b.cap;else b.cap=oldCap;toast('مش قادر أحفظ');return;}
        closeSheet();renderFlow();toast('النص الجانبي اتحفظ');
      };
    });
}
function kSideApply(){
  const host=document.querySelector('#edFlow');
  if(!host||!ed||!ed.entry)return;
  const bl=entryBlocks(ed.entry)||[];
  const reading=document.body.classList.contains('k-focus');
  let idx=1;
  for(const node of [...host.children]){
    const cls=node.classList;
    if(!cls)continue;
    if(cls.contains('eb-bar'))break;
    /* عناصر مش كتل (زي زر الإضافة العايم) ما بتاخدش رقم كتلة */
    if(cls.contains('eb-ins')||!(cls.contains('eb-page')||cls.contains('eb-text')||cls.contains('eb-voice')))continue;
    const b=bl[idx];idx++;
    if(!b||b.t!=='page'||b.kind!=='photo')continue;
    const tools=node.querySelector('.eb-tools');
    if(tools&&!tools.querySelector('.k-sidebtn')){
      const btn=el('button','chip k-sidebtn',b.side?'نص جانبي ✓':'نص جانبي');
      btn.type='button';
      btn.addEventListener('click',ev=>{ev.stopPropagation();kSideSheet(b);});
      tools.appendChild(btn);
    }
    if(!b.side)continue;
    node.classList.add('k-side');
    if(!node.__kTap){
      node.__kTap=1;
      node.addEventListener('click',ev=>{
        if(ev.target&&ev.target.closest&&ev.target.closest('.k-sidecap'))return;
        node.classList.toggle('k-tools-on');
      });
    }
    node.dataset.side=b.side==='left'?'left':'right';
    node.style.float=b.side==='left'?'left':'right';
    const media=node.querySelector('canvas,video,img');
    if(media){media.style.width='100%';media.style.marginLeft='0';media.style.marginRight='0';media.style.objectPosition='center';}
    let cap=node.querySelector('.k-sidecap');
    if(!cap){
      cap=el('div','k-sidecap');
      cap.dir='auto';cap.spellcheck=false;
      cap.setAttribute('data-ph','نص جانب الصورة…');
      cap.addEventListener('input',()=>{b.cap=cap.innerHTML;scheduleSave();});
      cap.addEventListener('focus',()=>{if(!cap.__t){cap.__t=1;try{undoPush('نص جانبي');}catch(e){}}});
      node.appendChild(cap);
    }
    if(reading)cap.contentEditable='false';
    else{
      cap.contentEditable='true';
      if(cap.innerHTML!==String(b.cap||''))cap.innerHTML=b.cap||'';
    }
  }
}
try{
  const _kFlowBase=renderFlow;
  renderFlow=function(){_kFlowBase();try{kSideApply();}catch(e){}};
}catch(e){}

/* ================= شكل الخاطرة: ورق، لون، حبر، خط، صفحات ================= */
const K_PAPERS=[
  {id:'',     name:'افتراضي',     paper:'',        rule:'',        rule2:''},
  {id:'ivory',name:'عاجي',        paper:'#FFFCF4', rule:'#E6D9C3', rule2:'#E8C7AF'},
  {id:'cream',name:'كريمي',       paper:'#FBF2DF', rule:'#E7D3B4', rule2:'#DDBE97'},
  {id:'sand', name:'رملي',        paper:'#F7EEDD', rule:'#E6D2B2', rule2:'#D9BC95'},
  {id:'rose', name:'ورقي وردي',   paper:'#F3E6E0', rule:'#E4CEC5', rule2:'#D8B7AB'},
  {id:'blue', name:'أزرق ورقي',   paper:'#E9EEF0', rule:'#D3DEE2', rule2:'#BCCBD1'},
  {id:'sage', name:'أخضر مريمي',  paper:'#EDF0E3', rule:'#DAE1CB', rule2:'#C3CFB0'},
  {id:'stone',name:'رمادي حجري',  paper:'#ECE8DF', rule:'#DAD3C6', rule2:'#C6BCAB'}
];
const K_INKS=[
  {id:'',     name:'افتراضي',    c:''},
  {id:'ink',  name:'حبر أسود',   c:'#3B3833'},
  {id:'sepia',name:'بني داكن',   c:'#5A4433'},
  {id:'blue', name:'أزرق حبر',   c:'#2F4358'},
  {id:'olive',name:'أخضر زيتوني',c:'#3D5240'},
  {id:'wine', name:'عنابي',      c:'#6B3A3A'},
  {id:'gray', name:'رمادي',      c:'#57534B'}
];
const K_STYLES=[
  {id:'ruled',          name:'مسطّر'},
  {id:'wide',           name:'واسع'},
  {id:'margin',         name:'هوامش'},
  {id:'scientific',     name:'مربعات'},
  {id:'biggrid',        name:'كبيرة'},
  {id:'dotted',         name:'منقّط'},
  {id:'plain',          name:'سادة'},
  {id:'literary',       name:'أدبي'},
  {id:'artist',         name:'فنان'},
  {id:'custom',         name:'خلفيتي'}
];
function kLookOf(en){return {
  page:en.page||S.settings.pageStyle||'notebook-old',
  paper:en.paper||'', ink:en.ink||'', font:en.font||S.settings.entryFont, fs:en.fs||16, mode:en.mode||'endless'};}
function kPagesHeight(){
  const sc=document.querySelector('.ed-scroll');
  const h=sc?Math.max(320,Math.round(sc.clientHeight-24)):560;
  return h;
}
function kPagesUpdate(){
  const en=ed&&ed.entry; if(!en)return;
  const pg=document.querySelector('#pageWrap'); if(!pg)return;
  const pages=en.mode==='pages';
  pg.classList.toggle('k-pages',pages);
  pg.style.setProperty('--k-pageh',kPagesHeight()+'px');
  const chip=document.getElementById('kPageChip');
  if(chip){
    if(!pages){chip.hidden=true;}
    else{
      const sc=document.querySelector('.ed-scroll');
      const ph=kPagesHeight();
      const total=Math.max(1,Math.ceil((pg.scrollHeight||pg.offsetHeight)/ph));
      const cur=Math.min(total,Math.max(1,Math.floor(((sc?sc.scrollTop:0)+ph*0.5)/ph)+1));
      chip.hidden=false;
      chip.textContent=ar(cur)+' / '+ar(total);
      /* تفضل ظاهرة فوق وأنت بتنزل في الصفحات */
      chip.style.top=((sc?sc.scrollTop:0)+8)+'px';
    }
  }
}
function kLookApply(){
  const en=ed&&ed.entry; if(!en)return;
  const pg=document.querySelector('#pageWrap'); if(!pg)return;
  const look=kLookOf(en);
  const paper=K_PAPERS.find(p=>p.id===look.paper);
  if(paper&&paper.paper){
    pg.style.setProperty('--paper',paper.paper);
    pg.style.setProperty('--rule',paper.rule);
    pg.style.setProperty('--rule2',paper.rule2);
  }else{
    pg.style.removeProperty('--paper');pg.style.removeProperty('--rule');pg.style.removeProperty('--rule2');
  }
  const ink=K_INKS.find(i=>i.id===look.ink);
  if(ink&&ink.c)pg.style.setProperty('--ink',ink.c);else pg.style.removeProperty('--ink');
  if(document.getElementById('kPageChip')===null){
    const c=el('div','k-pagechip','');
    c.id='kPageChip';c.hidden=true;
    pg.appendChild(c);
  }
  kPagesUpdate();
}
function kPagesGo(dir){
  const sc=document.querySelector('.ed-scroll'); if(!sc)return;
  const ph=kPagesHeight();
  sc.scrollTo({top:Math.round((sc.scrollTop+ph*dir)/ph)*ph,behavior:'smooth'});
}
function kLookSheet(){
  const en=ed&&ed.entry;
  if(!en){toast('افتح خاطرة الأول');return;}
  const look=kLookOf(en);
  const styleBtns=K_STYLES.map(x=>'<button class="kpv-b'+(x.id===look.page?' on':'')+'" type="button" data-style="'+x.id+'"><span class="kpv kpv-'+x.id+'"></span><span class="nm">'+x.name+'</span></button>').join('');
  const paperBtns=K_PAPERS.map(x=>'<button class="ksw'+(x.id===look.paper?' on':'')+'" type="button" data-paper="'+x.id+'" aria-label="'+x.name+'" title="'+x.name+'" style="background:'+(x.paper||'var(--card)')+(x.id?'':';color:var(--ink3)')+'">'+(x.id?'':'—')+'</button>').join('');
  const inkBtns=K_INKS.map(x=>'<button class="ksw'+(x.id===look.ink?' on':'')+'" type="button" data-ink="'+x.id+'" aria-label="'+x.name+'" title="'+x.name+'" style="background:'+(x.c||'var(--card)')+';color:'+(x.c?'#FFFCF4':'var(--ink3)')+'">'+(x.c?'ا':'—')+'</button>').join('');
  const fontBtns=Object.keys(FONTS).map(k=>'<button class="kf'+(k===look.font?' on':'')+'" type="button" data-font="'+k+'" style="font-family:'+FONTS[k].css+'">'+FONTS[k].name+'</button>').join('');
  openSheet(sheetHead('شكل الخاطرة','بيتحفظ مع الخاطرة دي لوحدها — والخواطر القديمة زي ما هي.')
    +'<div class="kseg" role="group" aria-label="نوع الصفحة"><button type="button" data-mode="pages" class="'+(look.mode==='pages'?'on':'')+'">صفحات</button><button type="button" data-mode="endless" class="'+(look.mode!=='pages'?'on':'')+'">ما لا نهاية</button></div>'
    +'<p class="klbl"><span>الورق</span><span id="kLookPageName"></span></p>'
    +'<div class="kgrid">'+styleBtns+'</div>'
    +'<p class="klbl"><span>لون الورقة</span></p><div class="krow">'+paperBtns+'</div>'
    +'<p class="klbl"><span>لون الحبر</span></p><div class="krow">'+inkBtns+'</div>'
    +'<p class="klbl"><span>الخط والحجم</span><span id="kLookFs">'+ar(look.fs)+'</span></p>'
    +'<div class="kfonts">'+fontBtns+'</div>'
    +'<input class="krange" id="kLookFsRange" type="range" min="14" max="26" step="1" value="'+look.fs+'" aria-label="حجم الخط">'
    +'<div class="sheet-actions"><button class="btn" id="kLookDone" type="button">تم</button></div>',sh=>{
      const done=()=>{try{saveNow();}catch(e){}kLookApply();};
      const mark=(sel,attr,val)=>sh.querySelectorAll(sel).forEach(b=>b.classList.toggle('on',b.dataset[attr]===val));
      sh.querySelectorAll('.kseg button').forEach(b=>{b.onclick=()=>{en.mode=b.dataset.mode;mark('.kseg button','mode',en.mode);done();};});
      sh.querySelectorAll('[data-style]').forEach(b=>{b.onclick=()=>{applyPage(b.dataset.style);en.page=b.dataset.style;mark('[data-style]','style',b.dataset.style);
        const nm=sh.querySelector('#kLookPageName');if(nm)nm.textContent=(K_STYLES.find(x=>x.id===b.dataset.style)||{}).name||'';done();};});
      sh.querySelectorAll('[data-paper]').forEach(b=>{b.onclick=()=>{en.paper=b.dataset.paper;mark('[data-paper]','paper',en.paper);done();};});
      sh.querySelectorAll('[data-ink]').forEach(b=>{b.onclick=()=>{en.ink=b.dataset.ink;mark('[data-ink]','ink',en.ink);done();};});
      sh.querySelectorAll('[data-font]').forEach(b=>{b.onclick=()=>{en.font=b.dataset.font;mark('[data-font]','font',en.font);
        const sel=document.querySelector('#edFont');if(sel){sel.value=en.font;}try{applyEntryFont();}catch(e){}done();};});
      const rg=sh.querySelector('#kLookFsRange');
      if(rg)rg.oninput=()=>{en.fs=+rg.value;const l=sh.querySelector('#kLookFs');if(l)l.textContent=ar(en.fs);try{applyEntryFs();}catch(e){}done();};
      sh.querySelector('#kLookDone').onclick=()=>{closeSheet();kLookApply();toast('شكل الخاطرة اتحفظ');};
      const nm=sh.querySelector('#kLookPageName');
      if(nm)nm.textContent=(K_STYLES.find(x=>x.id===look.page)||{}).name||'';
    });
}
function kLookChip(){
  const host=document.querySelector('#kFocusBtn')&&document.querySelector('#kFocusBtn').parentElement;
  if(!host||document.getElementById('kLookBtn'))return;
  const b=el('button','chip','الشكل');
  b.id='kLookBtn';b.type='button';
  b.onclick=()=>{try{kLookSheet();}catch(e){toast('مش قادر أفتح الشكل')}};
  host.appendChild(b);
}
try{
  const _kApplyPage=applyPage;
  applyPage=function(id){_kApplyPage(id);try{kLookApply();}catch(e){}};
}catch(e){}

/* ---------- استقبال الملف على أجزاء من التطبيق ---------- */
const kMediaRx=new Map();
let kMediaKind='photo',kMediaTarget='',kMediaProgEl=null;
function kMediaProgress(text,pct){
  try{
    if(!kMediaProgEl){
      kMediaProgEl=el('div','k-mediaprog','<span class="k-mp-t"></span><i class="k-mp-bar"><b></b></i>');
      kMediaProgEl.id='kMediaProg';
      document.body.appendChild(kMediaProgEl);
    }
    kMediaProgEl.querySelector('.k-mp-t').textContent=text;
    const bar=kMediaProgEl.querySelector('.k-mp-bar b');
    if(pct==null)bar.style.width='35%';else bar.style.width=Math.max(0,Math.min(100,pct))+'%';
    kMediaProgEl.hidden=false;
  }catch(e){}
}
function kMediaProgressHide(){try{if(kMediaProgEl)kMediaProgEl.hidden=true;}catch(e){}}
function kMediaClear(rid){
  const st=kMediaRx.get(rid);
  if(!st)return;
  if(st.timer)clearTimeout(st.timer);
  kMediaRx.delete(rid);
  if(!kMediaRx.size)kMediaProgressHide();
}
function kMediaClearAll(){[...kMediaRx.keys()].forEach(kMediaClear);kMediaProgressHide();}
function kMediaLabel(kind){return kind==='video'?'الفيديو':'الصورة';}
window.KonnashaMediaChunk=function(rid,seq,b64,total){
  try{
    if(!rid)return false;
    let st=kMediaRx.get(rid);
    if(!st){st={kind:kMediaKind,chunks:Object.create(null),count:0,bytes:0,total:0,target:kMediaTarget,timer:null};kMediaRx.set(rid,st);}
    const n=Number(seq);
    if(Number.isFinite(n)&&!st.chunks[n]){
      st.chunks[n]=String(b64||'');
      st.count++;
      st.bytes+=Math.floor(st.chunks[n].length*3/4);
    }
    if(typeof total==='number'&&total>0)st.total=total;
    if(st.timer)clearTimeout(st.timer);
    st.timer=setTimeout(()=>{kMediaClear(rid);toast('انقطع النقل، جرّب تاني');},120000);
    const pct=st.total?Math.round(Math.min(1,st.bytes/st.total)*100):null;
    kMediaProgress('جاري تجهيز '+kMediaLabel(st.kind)+'… '+(pct!=null?pct+'٪':(st.bytes/1048576).toFixed(1)+' م.ب'),pct);
    return true;
  }catch(e){return false;}
};
window.KonnashaMediaDone=function(rid,metaJson){
  const st=kMediaRx.get(rid);
  let meta={};
  try{meta=typeof metaJson==='string'?JSON.parse(metaJson||'{}'):(metaJson||{});}catch(e){meta={};}
  if(!st){toast('وصل ملف من غير بداية، جرّب تاني');return false;}
  const mime=meta.mimeType||'';
  const metaKind=typeof meta.kind==='string'?meta.kind.toLowerCase():'';
  let kind=st.kind==='video'?'video':'photo';
  if(/^video\//i.test(mime)||metaKind==='video')kind='video';
  else if(/^image\//i.test(mime)||metaKind==='photo')kind='photo';
  const order=Object.keys(st.chunks).map(Number).sort((a,b)=>a-b);
  const expect=Number(meta.size)||0;
  /* عدد الأجزاء: التطبيق بيبعته باسم chunks، وبعض النسخ parts */
  const parts=Number(meta.chunks!=null?meta.chunks:meta.parts)||0;
  if(parts&&order.length!==parts){
    kMediaClear(rid);
    toast('الملف ناقص ('+order.length+' من '+parts+' جزء)، جرّب تاني');
    return false;
  }
  const parts64=order.map(k=>st.chunks[k]);
  const bytes=Math.floor(parts64.reduce((a,c)=>a+c.length,0)*3/4);
  if(expect&&bytes<expect*0.99){
    kMediaClear(rid);
    toast('الملف ناقص ('+Math.round(bytes/1024)+' من '+Math.round(expect/1024)+' ك.ب)، جرّب تاني');
    return false;
  }
  kMediaProgress('جاري حفظ '+kMediaLabel(kind)+'… ١٠٠٪',100);
  /* لو الصيغة غامضة، نستخدم صيغة النوع نفسه عشان المتصفح يشغّله */
  const useMime=/^(image|video)\//i.test(mime)?mime:(kind==='video'?'video/mp4':'image/jpeg');
  let blob;
  try{blob=kPartsToBlob(parts64,useMime);}
  catch(e){kMediaClear(rid);toast('مش قادر أجمّع الملف');return false;}
  const target=st.target;
  kMediaClear(rid);
  kInsertMediaTo(target,blob,kind,meta.name||'');
  return true;
};
window.KonnashaMediaError=function(rid,code,message){
  try{kMediaClear(rid);}catch(e){}
  toast(message||('الكاميرا ما رجعتش ملف ('+(code||'خطأ')+')'));
  return true;
};
function kBridgeCapture(kind){
  const api=window.AndroidMedia;
  if(!api)return false;
  const fn=kind==='photo'?api.takePhoto:api.takeVideo;
  if(typeof fn!=='function')return false;
  const id='media-'+Date.now().toString(36)+'-'+Math.floor(Math.random()*1e6).toString(36);
  let done=false;
  window.KonnashaMediaResult=function(rid,payload){
    if(rid!==id||done)return;done=true;
    try{
      let o=payload;
      if(typeof o==='string'){try{o=JSON.parse(o);}catch(e){o={data:payload};}}
      if(!o||!o.data){toast('مفيش ملف رجع من الكاميرا');return;}
      const mime=o.mimeType||(kind==='photo'?'image/jpeg':'video/mp4');
      kInsertMedia(kB64ToBlob(String(o.data).replace(/^data:[^,]+,/,''),mime),kind,o.name||'');
    }catch(e){toast('مش قادر أقرا اللي رجع من الكاميرا');}
  };
  try{
    const r=fn.call(api,id);
    if(typeof r==='string'&&r.indexOf('data:')===0){
      done=true;
      kInsertMedia(kB64ToBlob(r.replace(/^data:[^,]+,/,''),kind==='photo'?'image/jpeg':'video/mp4'),kind,'');
    }
    return true;
  }catch(e){return false;}
}
/* الجسر الحديث (AndroidMedia + KonnashaMediaResult)، والقديم (AndroidCamera) كمان */
function kBridgeInfo(){
  const m=window.AndroidMedia;
  if(m&&(typeof m.takePhoto==='function'||typeof m.takeVideo==='function'))return {api:m,modern:true};
  const c=window.AndroidCamera;
  if(c&&(typeof c.takePhoto==='function'||typeof c.takeVideo==='function'))return {api:c,modern:false};
  return null;
}
function kPickFile(kind){
  const inp=document.createElement('input');
  inp.type='file';
  inp.accept=kind==='photo'?'image/*':'video/*';
  inp.setAttribute('capture','environment');
  inp.style.display='none';
  document.body.appendChild(inp);
  inp.addEventListener('change',function(){
    const f=inp.files&&inp.files[0];
    inp.remove();
    if(!f)return;
    const want=kind==='photo'?/^image\//:/^video\//;
    if(!want.test(f.type||'')){toast(kind==='photo'?'ده مش ملف صورة':'ده مش ملف فيديو');return;}
    kInsertMedia(f,kind,f.name||'');
  });
  inp.click();
}
function kCameraHelp(kind,why){
  const label=kind==='photo'?'صورة':'فيديو';
  openSheet(sheetHead('الكاميرا جوه التطبيق','التصوير المباشر '+label+' شغال من تطبيق السوانح. لو فاتح نسخة المتصفح، الكاميرا مش هتفتح لوحدها.')
    +'<p class="sh-sub">'+(why||'نزّل نسخة التطبيق الجديدة، أو اختار ملف من الاستوديو.')+'</p>'
    +'<div class="sheet-actions"><a class="btn" id="kCamApk" href="https://2ahm.github.io/sawanih.apk" target="_blank" rel="noopener">نزّل التطبيق</a>'
    +'<button class="btn ghost" type="button" id="kCamPick">اختار من الاستوديو</button></div>'
    +'<div class="sheet-actions"><button class="btn ghost" type="button" id="kCamBack">رجوع</button></div>',sh=>{
      $('#kCamPick',sh).onclick=()=>{closeSheet();setTimeout(()=>kPickFile(kind),120);};
      $('#kCamBack',sh).onclick=closeSheet;
    });
}
function kCapture(kind){
  kMediaKind=kind==='video'?'video':'photo';
  kMediaTarget=(ed&&ed.entry&&ed.entry.id)||'';
  const br=kBridgeInfo();
  if(br){
    if(br.modern){
      if(kBridgeCapture(kind))return;
      kCameraHelp(kind,'الجسر موجود بس الكاميرا ما فتحتش. جرّب تاني، ولو ما فتحتش نزّل أحدث نسخة من التطبيق.');
      return;
    }
    try{
      const fn=kind==='photo'?br.api.takePhoto:br.api.takeVideo;
      if(typeof fn!=='function'){kCameraHelp(kind);return;}
      const r=fn.call(br.api);
      if(typeof r==='string'&&r.indexOf('data:')===0){
        kInsertMedia(kB64ToBlob(r.replace(/^data:[^,]+,/,''),kind==='photo'?'image/jpeg':'video/mp4'),kind,'');
        return;
      }
      toast(kind==='photo'?'الكاميرا ما رجعتش صورة':'الكاميرا ما رجعتش فيديو');
      return;
    }catch(e){kCameraHelp(kind);return;}
  }
  /* مفيش جسر: منفتحش الاستوديو بصمت — نقول للمستخدم الأول */
  kCameraHelp(kind);
}
(function kCaptureBoot(){
  const host=document.querySelector('#edInlineImg');
  if(!host||!host.parentElement||document.getElementById('kCamPhoto'))return;
  const mk=(id,label,kind,svg)=>{
    const b=el('button','tb k-cam',svg);
    b.id=id;b.type='button';b.title=label;b.setAttribute('aria-label',label);
    b.addEventListener('click',ev=>{ev.preventDefault();ev.stopPropagation();kCapture(kind);});
    return b;
  };
  const camSvg='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"></path><circle cx="12" cy="13" r="3.2"></circle></svg>';
  const vidSvg='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="12" height="10" rx="2"></rect><path d="M15 10.5l6-3v9l-6-3z"></path></svg>';
  const a=mk('kCamPhoto','صوّر صورة',"photo",camSvg);
  const b=mk('kCamVideo','صوّر فيديو','video',vidSvg);
  host.parentElement.insertBefore(b,host.nextSibling);
  host.parentElement.insertBefore(a,host.nextSibling);
})();

/* ================= تنبيه: نسخة المتصفح مش التطبيق ================= */
function kBrowserBanner(){
  try{
    const mm=window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches;
    const standalone=!!mm||navigator.standalone===true;
    if(!standalone)return;
    if(window.AndroidReminder)return;
    if(document.getElementById('kBrowserBar'))return;
    try{if(sessionStorage.getItem('sawanih.browserbar')==='1')return;}catch(e){}
    const bar=el('div','k-browserbar');
    bar.id='kBrowserBar';
    bar.innerHTML='<span>انت فاتح نسخة المتصفح — نزّل نسخة التطبيق عشان التذكير يشتغل والتطبيق مقفول.</span>'
      +'<a href="https://2ahm.github.io/sawanih.apk">نزّل التطبيق</a>'
      +'<button type="button" aria-label="إغلاق">×</button>';
    bar.querySelector('button').onclick=()=>{try{sessionStorage.setItem('sawanih.browserbar','1');}catch(e){}bar.remove();document.body.classList.remove('k-bb');};
    const host=document.querySelector('.app')||document.body;
    const top=host.querySelector('.screen.on .top')||host.querySelector('.screen.on')||host.firstElementChild;
    if(top&&top.parentElement)top.parentElement.insertBefore(bar,top);
    else host.prepend(bar);
    document.body.classList.add('k-bb');
  }catch(e){}
}
setTimeout(kBrowserBanner,700);
setTimeout(kBrowserBanner,2500);

(function kThemeBoot(){
  kSetDefaults();kApplyView();
  const st=document.createElement('style');
  st.textContent='';
  document.head.appendChild(st);
  kLoadBg();
  const tools=document.querySelector('.k-tools');
  if(tools&&!document.getElementById('kArchBtn')){
    const a=el('button','chip','الأرشيف');a.id='kArchBtn';a.type='button';a.onclick=kArchiveSheet;tools.appendChild(a);
  }
  const ed=document.querySelector('#edFsUp');
  if(ed&&ed.parentElement&&!document.getElementById('kFocusBtn')){
    const f=el('button','chip','قراءة');f.id='kFocusBtn';f.type='button';f.onclick=kFocusToggle;
    ed.parentElement.appendChild(f);
  }
  kLookChip();
  try{
    const sc=document.querySelector('.ed-scroll');
    if(sc)sc.addEventListener('scroll',()=>{if(document.body.classList.contains('k-pages')||(document.querySelector('#pageWrap')&&document.querySelector('#pageWrap').classList.contains('k-pages')))kPagesUpdate();},{passive:true});
    window.addEventListener('resize',()=>{try{kPagesUpdate();}catch(e){}});
  }catch(e){}
  /* أمان وضع القراءة: ما يفضلش شغال والمحرر مقفول */
  kFocusExit(false);
  try{
    const edEl=document.querySelector('#editor');
    if(edEl&&window.MutationObserver)new MutationObserver(()=>{kFocusGuard();if(!kEditorOpen())kMediaClearAll();}).observe(edEl,{attributes:true,attributeFilter:['class','style']});
    document.addEventListener('click',e=>{
      if(!document.body.classList.contains('k-focus'))return;
      const t=e.target;
      if(t&&t.closest&&t.closest('.tab,.back,#edBack'))setTimeout(kFocusGuard,0);
    },true);
    /* زر الرجوع: يخرج من وضع القراءة الأول قبل ما يقفل المحرر */
    window.addEventListener('popstate',function(e){
      if(!document.body.classList.contains('k-focus'))return;
      e.stopImmediatePropagation();
      kFocusExit(true);
      try{history.pushState({konnashaBack:1},'');}catch(x){}
    },true);
    /* غلاف الـAPK بينده RafiqBack.handle — نلفّه مهما كان ترتيب تحميل الملفات */
    (function(){
      function wrap(obj){
        if(!obj||typeof obj.handle!=='function'||obj.__kfocusWrapped)return obj;
        const h=obj.handle;
        obj.handle=function(){
          if(document.body.classList.contains('k-focus')){kFocusExit(true);return true;}
          return h.apply(this,arguments);
        };
        obj.__kfocusWrapped=true;
        return obj;
      }
      let cur=wrap(window.RafiqBack);
      try{
        Object.defineProperty(window,'RafiqBack',{configurable:true,get(){return cur;},set(v){cur=wrap(v);}});
      }catch(e){}
    })();
    setInterval(kFocusGuard,900);
  }catch(e){}
  /* مجلدات: منع الإنشاء المكرر بالدوسة العالقة أو إنتر متكرر */
  try{
    document.addEventListener('submit',e=>{
      const f=e.target;
      if(!f||f.id!=='nfForm')return;
      const b=f.querySelector('button[type="submit"]');
      if(!b)return;
      if(b.dataset.kbusy==='1'){e.preventDefault();e.stopImmediatePropagation();return;}
      b.dataset.kbusy='1';
      setTimeout(()=>{try{delete b.dataset.kbusy;}catch(x){}},300);
      f.addEventListener('input',()=>{try{delete b.dataset.kbusy;}catch(x){}},{once:true});
    },true);
    document.addEventListener('click',e=>{
      const t=e.target;
      if(!t||!t.closest||!t.closest('#nfNew'))return;
      setTimeout(()=>{
        const forms=document.querySelectorAll('#nfForm');
        for(let i=0;i<forms.length-1;i++){
          const sh=forms[i].closest('.sheet-wrap,.sheetwrap,.sheet,.k-sheet');
          if(sh)sh.remove();else forms[i].remove();
        }
      },40);
    },true);
  }catch(e){}
})();
/* ============================================================
   تصدير PDF بنص حقيقي (vector) مطابق لشكل الخاطرة:
   - الخط عربي مضمّن (Amiri TTF) كـCIDFontType2 + ToUnicode
   - التشكيل والتوصيل من HarfBuzz (wasm) — مش كتابة يدوية
   - السطور والورق مسارات vector، والصور JPEG بالبايتات الأصلية
   ============================================================ */
(function () {
  if (typeof printEntry !== 'function') return;

  var PW = 595, PH = 842;
  var HB = null, HBREADY = null, FONTFILE = null;

  /* ---------- تحميل HarfBuzz والخط مرة واحدة ---------- */
  function loadAll() {
    if (HBREADY) return HBREADY;
    HBREADY = (async function () {
      if (!window.createHarfBuzz) {
        await new Promise(function (res, rej) {
          var s = document.createElement('script');
          s.type = 'module'; s.src = './hb.js';
          s.onload = res; s.onerror = rej;
          document.head.appendChild(s);
        });
        for (var i = 0; i < 100 && !window.createHarfBuzz; i++) await new Promise(r => setTimeout(r, 50));
      }
      var wasmRes = await fetch('./harfbuzz.wasm');
      var wasm = await wasmRes.arrayBuffer();
      HB = await window.createHarfBuzz({ wasmBinary: wasm });
      var fontRes = await fetch('./fonts/Amiri-Regular.ttf');
      FONTFILE = new Uint8Array(await fontRes.arrayBuffer());
      return { HB: HB, font: FONTFILE };
    })();
    return HBREADY;
  }

  /* ---------- قراءة جداول الخط ---------- */
  function readFont(u8) {
    var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    var numTables = dv.getUint16(4);
    var tables = {};
    for (var i = 0; i < numTables; i++) {
      var off = 12 + 16 * i;
      var tag = String.fromCharCode(u8[off], u8[off + 1], u8[off + 2], u8[off + 3]);
      tables[tag] = { offset: dv.getUint32(off + 8), length: dv.getUint32(off + 12) };
    }
    var head = tables['head'], hhea = tables['hhea'], maxp = tables['maxp'], hmtx = tables['hmtx'], os2 = tables['OS/2'];
    var upem = dv.getUint16(head.offset + 18);
    var numGlyphs = dv.getUint16(maxp.offset + 4);
    var numH = dv.getUint16(hhea.offset + 34);
    var widths = new Uint16Array(numGlyphs);
    for (var g = 0; g < numGlyphs; g++) {
      var idx = Math.min(g, numH - 1);
      widths[g] = dv.getUint16(hmtx.offset + idx * 4);
    }
    return {
      u8: u8, upem: upem, numGlyphs: numGlyphs, widths: widths,
      bbox: [dv.getInt16(head.offset + 36), dv.getInt16(head.offset + 38), dv.getInt16(head.offset + 40), dv.getInt16(head.offset + 42)],
      ascent: dv.getInt16(hhea.offset + 4), descent: dv.getInt16(hhea.offset + 6),
      capHeight: os2 ? (dv.getInt16(os2.offset + 88) || dv.getInt16(hhea.offset + 4)) : dv.getInt16(hhea.offset + 4)
    };
  }

  /* ---------- HarfBuzz بمكالمات مباشرة ---------- */
  function makeShaper(HBm, fontBytes, upem) {
    var blobPtr = HBm._malloc(fontBytes.length);
    HBm.HEAPU8.set(fontBytes, blobPtr);
    var blob = HBm._hb_blob_create(blobPtr, fontBytes.length, 1, 0, 0);
    var face = HBm._hb_face_create(blob, 0);
    var font = HBm._hb_font_create(face);
    HBm._hb_font_set_scale(font, upem, upem);

    var shapeFn = function shape(text, dir) {
      var enc = new TextEncoder().encode(text);
      var p = HBm._malloc(enc.length);
      HBm.HEAPU8.set(enc, p);
      var buf = HBm._hb_buffer_create();
      HBm._hb_buffer_add_utf8(buf, p, enc.length, 0, enc.length);
      HBm._hb_buffer_guess_segment_properties(buf);
      HBm._hb_buffer_set_direction(buf, dir === 'rtl' ? 5 : 4);
      HBm._hb_shape(font, buf, 0, 0);
      var lenPtr = HBm._malloc(4);
      var infoPtr = HBm._hb_buffer_get_glyph_infos(buf, lenPtr);
      var posPtr = HBm._hb_buffer_get_glyph_positions(buf, lenPtr);
      var n = HBm.HEAPU32[lenPtr >> 2];
      var out = [];
      for (var i = 0; i < n; i++) {
        var io = infoPtr + i * 20, po = posPtr + i * 20;
        out.push({
          g: HBm.HEAPU32[(io >> 2)],
          cl: HBm.HEAPU32[(io + 8) >> 2],
          ax: HBm.HEAP32[(po >> 2)],
          ay: HBm.HEAP32[(po + 4) >> 2],
          ox: HBm.HEAP32[(po + 8) >> 2],
          oy: HBm.HEAP32[(po + 12) >> 2]
        });
      }
      HBm._free(lenPtr); HBm._free(p);
      HBm._hb_buffer_destroy(buf);
      return out;
    };
    return shapeFn;
  }

  /* ---------- تقسيم لمقاطع RTL / LTR ---------- */
  var RTL_RE = /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
  var LTR_RE = /[A-Za-z\u00C0-\u024F]/;
  var NUM_RE = /[0-9\u0660-\u0669\u06F0-\u06F9]/;
  function runs(text) {
    var out = [], cur = null;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i], d;
      if (RTL_RE.test(ch)) d = 'rtl';
      else if (LTR_RE.test(ch)) d = 'ltr';
      else if (NUM_RE.test(ch)) d = 'num';
      else d = cur ? cur.dir : 'rtl';
      if (!cur || (d !== cur.dir && !(d === 'num' && (cur.dir === 'ltr' || cur.dir === 'num')))) {
        if (cur) out.push(cur);
        cur = { dir: d === 'num' ? 'ltr' : d, text: ch };
      } else cur.text += ch;
    }
    if (cur) out.push(cur);
    return out;
  }

  /* ---------- كاتب PDF ---------- */
  function Pdf() { this.objs = []; this.next = 1; }
  Pdf.prototype.alloc = function () { var id = this.next++; this.objs.push({ id: id, body: null }); return id; };
  Pdf.prototype.set = function (id, body) { for (var i = 0; i < this.objs.length; i++) if (this.objs[i].id === id) { this.objs[i].body = body; return; } };
  Pdf.prototype.add = function (body) { var id = this.alloc(); this.set(id, body); return id; };
  Pdf.prototype.stream = function (dict, data) {
    var buf = (data instanceof Uint8Array) ? data : new TextEncoder().encode(String(data));
    var head = new TextEncoder().encode('<< ' + dict + ' /Length ' + buf.length + ' >>\nstream\n');
    var tail = new TextEncoder().encode('\nendstream');
    var out = new Uint8Array(head.length + buf.length + tail.length);
    out.set(head, 0); out.set(buf, head.length); out.set(tail, head.length + buf.length);
    return out;
  };
  Pdf.prototype.build = function (rootId) {
    var enc = new TextEncoder();
    var parts = [], offset = 0, offsets = {};
    function push(b) { var buf = (b instanceof Uint8Array) ? b : enc.encode(String(b)); parts.push(buf); offset += buf.length; }
    push('%PDF-1.7\n%\u00E2\u00E3\u00CF\u00D3\n');
    this.objs.sort(function (a, b) { return a.id - b.id; });
    for (var i = 0; i < this.objs.length; i++) {
      var o = this.objs[i];
      offsets[o.id] = offset;
      push(o.id + ' 0 obj\n');
      push(o.body || 'null');
      push('\nendobj\n');
    }
    var xrefPos = offset;
    var maxId = this.objs.length ? this.objs[this.objs.length - 1].id : 0;
    var xref = 'xref\n0 ' + (maxId + 1) + '\n0000000000 65535 f \n';
    for (var k = 1; k <= maxId; k++) xref += String(offsets[k] || 0).padStart(10, '0') + ' 00000 n \n';
    push(xref);
    push('trailer\n<< /Size ' + (maxId + 1) + ' /Root ' + rootId + ' 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF\n');
    var total = 0; for (var z = 0; z < parts.length; z++) total += parts[z].length;
    var out = new Uint8Array(total), at = 0;
    for (var q = 0; q < parts.length; q++) { out.set(parts[q], at); at += parts[q].length; }
    return out;
  };

  function rgb(hex) {
    var m = String(hex || '').match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    if (m) return [+m[1] / 255, +m[2] / 255, +m[3] / 255];
    var h = String(hex || '#000').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16) || 0;
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  function u16hex(s) {
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      out += c.toString(16).padStart(4, '0').toUpperCase();
    }
    return out;
  }

  /* ---------- الصور ---------- */
  function jpegInfo(bytes) {
    var i = 2;
    while (i < bytes.length) {
      if (bytes[i] !== 0xFF) { i++; continue; }
      var m = bytes[i + 1];
      if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {
        return { h: (bytes[i + 5] << 8) | bytes[i + 6], w: (bytes[i + 7] << 8) | bytes[i + 8], comps: bytes[i + 9] };
      }
      var len = (bytes[i + 2] << 8) | bytes[i + 3];
      i += 2 + len;
    }
    return null;
  }
  async function pngToRaw(blob) {
    var bmp = await createImageBitmap(blob);
    var cv = document.createElement('canvas');
    cv.width = bmp.width; cv.height = bmp.height;
    var ctx = cv.getContext('2d');
    ctx.drawImage(bmp, 0, 0);
    var data = ctx.getImageData(0, 0, cv.width, cv.height).data;
    var rgbBytes = new Uint8Array(cv.width * cv.height * 3);
    for (var i = 0, j = 0; i < data.length; i += 4) { rgbBytes[j++] = data[i]; rgbBytes[j++] = data[i + 1]; rgbBytes[j++] = data[i + 2]; }
    return { w: cv.width, h: cv.height, rgb: rgbBytes };
  }
  async function deflate(u8) {
    var cs = new CompressionStream('deflate');
    var stream = new Blob([u8]).stream().pipeThrough(cs);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  /* ---------- الصفحة ---------- */
  function Page(W, H) { this.W = W; this.H = H; this.ops = []; }
  Page.prototype.rect = function (x, y, w, h, col) {
    var c = rgb(col);
    this.ops.push(c[0].toFixed(3) + ' ' + c[1].toFixed(3) + ' ' + c[2].toFixed(3) + ' rg\n' + x.toFixed(2) + ' ' + y.toFixed(2) + ' ' + w.toFixed(2) + ' ' + h.toFixed(2) + ' re f\n');
  };
  Page.prototype.line = function (x1, y1, x2, y2, col, lw) {
    var c = rgb(col);
    this.ops.push(c[0].toFixed(3) + ' ' + c[1].toFixed(3) + ' ' + c[2].toFixed(3) + ' RG\n' + (lw || 1).toFixed(2) + ' w\n' + x1.toFixed(2) + ' ' + y1.toFixed(2) + ' m ' + x2.toFixed(2) + ' ' + y2.toFixed(2) + ' l S\n');
  };
  Page.prototype.place = function (list, size, col) {
    if (!list || !list.length) return;
    var c = rgb(col);
    var out = 'q\n' + c[0].toFixed(3) + ' ' + c[1].toFixed(3) + ' ' + c[2].toFixed(3) + ' rg\nBT /F1 ' + size.toFixed(2) + ' Tf\n';
    for (var i = 0; i < list.length; i++) {
      out += '1 0 0 1 ' + list[i].x.toFixed(2) + ' ' + list[i].y.toFixed(2) + ' Tm <' + list[i].cid.toString(16).padStart(4, '0').toUpperCase() + '> Tj\n';
    }
    out += 'ET\nQ\n';
    this.ops.push(out);
  };

  Page.prototype.path = function (pts, col, width) {
    if (!pts || !pts.length) return;
    var c = rgb(col), w = Math.max(0.4, width || 1);
    var out = 'q\n' + c[0].toFixed(3) + ' ' + c[1].toFixed(3) + ' ' + c[2].toFixed(3) + ' RG\n' + w.toFixed(2) + ' w\n1 J\n1 j\n';
    if (pts.length === 1) {
      var r = w / 2;
      out += c[0].toFixed(3) + ' ' + c[1].toFixed(3) + ' ' + c[2].toFixed(3) + ' rg\n' + pts[0][0].toFixed(2) + ' ' + (pts[0][1] - r).toFixed(2) + ' ' + r.toFixed(2) + ' 0 360 arc f\n';
    } else {
      out += pts[0][0].toFixed(2) + ' ' + pts[0][1].toFixed(2) + ' m\n';
      for (var i = 1; i < pts.length; i++) out += pts[i][0].toFixed(2) + ' ' + pts[i][1].toFixed(2) + ' l\n';
      out += 'S\n';
    }
    out += 'Q\n';
    this.ops.push(out);
  };

  function FontObj(pdf, fontFile) {
    this.pdf = pdf; this.file = fontFile;
    this.scale = 1000 / fontFile.upem;
    this.map = new Map(); this.list = [];
    this.fileId = pdf.add(pdf.stream('/Length1 ' + fontFile.u8.length, fontFile.u8));
    this.descId = pdf.add('<< /Type /FontDescriptor /FontName /Amiri /Flags 4 /FontBBox [' + fontFile.bbox.map(v => Math.round(v * this.scale)).join(' ') + '] /ItalicAngle 0 /Ascent ' + Math.round(fontFile.ascent * this.scale) + ' /Descent ' + Math.round(fontFile.descent * this.scale) + ' /CapHeight ' + Math.round(fontFile.capHeight * this.scale) + ' /StemV 80 /FontFile2 ' + this.fileId + ' 0 R >>');
    this.cidId = pdf.alloc();
    this.id = pdf.alloc();
  }
  FontObj.prototype.cidFor = function (gid, u) {
    var key = gid + '|' + (u || '');
    var cid = this.map.get(key);
    if (cid === undefined) {
      cid = this.list.length + 1;
      this.map.set(key, cid);
      this.list.push({ gid: gid, u: u || '', w: Math.round((this.file.widths[gid] || 0) * this.scale) });
    }
    return cid;
  };
  FontObj.prototype.finalize = function () {
    var pdf = this.pdf, list = this.list, self = this;
    var wParts = [];
    for (var i = 0; i < list.length; i++) wParts.push((i + 1) + ' [' + list[i].w + ']');
    var gidBuf = new Uint8Array((list.length + 1) * 2);
    for (var k = 0; k < list.length; k++) { gidBuf[(k + 1) * 2] = (list[k].gid >> 8) & 255; gidBuf[(k + 1) * 2 + 1] = list[k].gid & 255; }
    var gidId = pdf.add(pdf.stream('', gidBuf));
    var entries = [];
    for (var q = 0; q < list.length; q++) if (list[q].u) entries.push([q + 1, list[q].u]);
    var cmap = '/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n';
    for (var e = 0; e < entries.length; e += 100) {
      var chunk = entries.slice(e, e + 100);
      cmap += chunk.length + ' beginbfchar\n';
      for (var c2 = 0; c2 < chunk.length; c2++) cmap += '<' + chunk[c2][0].toString(16).padStart(4, '0').toUpperCase() + '> <' + u16hex(chunk[c2][1]) + '>\n';
      cmap += 'endbfchar\n';
    }
    cmap += 'endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend\n';
    var cmapId = pdf.add(pdf.stream('', cmap));
    pdf.set(this.cidId, '<< /Type /Font /Subtype /CIDFontType2 /BaseFont /Amiri /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ' + this.descId + ' 0 R /DW 0 /W [' + wParts.join(' ') + '] /CIDToGIDMap ' + gidId + ' 0 R >>');
    pdf.set(this.id, '<< /Type /Font /Subtype /Type0 /BaseFont /Amiri /Encoding /Identity-H /DescendantFonts [' + this.cidId + ' 0 R] /ToUnicode ' + cmapId + ' 0 R >>');
  };

  window.kPdfV2 = { loadAll: loadAll, readFont: readFont, makeShaper: makeShaper, runs: runs, Pdf: Pdf, Page: Page, FontObj: FontObj, jpegInfo: jpegInfo, pngToRaw: pngToRaw, deflate: deflate };
})();
/* ============================================================
   مصدّر الخاطرة PDF (vector) — التخطيط والتركيب
   ============================================================ */
(function () {
  var V = window.kPdfV2;
  if (!V) return;

  var PW = 595, PH = 842;
  var PERIOD = { 'ruled': 34, 'notebook-modern': 34, 'notebook-old': 34, 'margin': 34, 'wide': 44, 'scientific': 26, 'biggrid': 34, 'dotted': 22 };
  var HAS_VLINE = { 'margin': 1, 'notebook-old': 1 };
  var VLINE_FROM_RIGHT = 44, RULE_OFFSET = 8;

  function look() {
    var pg = document.getElementById('pageWrap');
    var tx = document.getElementById('edText') || pg;
    if (!pg) return null;
    var cs = getComputedStyle(pg), ct = getComputedStyle(tx);
    var en = (typeof ed !== 'undefined' && ed && ed.entry) ? ed.entry : {};
    var mcls = String(pg.className || '').match(/\bp-([a-z-]+)\b/);
    var style = mcls ? mcls[1] : (en.page || 'notebook-old');
    var bg = cs.backgroundColor || '';
    var v = function (n) { return (cs.getPropertyValue(n) || getComputedStyle(document.documentElement).getPropertyValue(n) || '').trim(); };
    var r = pg.getBoundingClientRect();
    var et = document.getElementById('edText');
    var ecs = et ? getComputedStyle(et) : ct;
    var padL = parseFloat(ecs.paddingLeft) || 0, padR = parseFloat(ecs.paddingRight) || 0, padT = parseFloat(ecs.paddingTop) || 34;
    return {
      style: style,
      paper: (bg && !/rgba\(0,\s*0,\s*0,\s*0\)/.test(bg)) ? bg : '#FFFDF7',
      ink: ct.color || '#2B2724',
      rule: v('--rule') || '#E6D9C3', rule2: v('--rule2') || '#E8C7AF',
      fs: parseFloat(ct.fontSize) || 16,
      lh: parseFloat(ct.lineHeight) || 26,
      pw: r.width || 362, padL: padL, padR: padR, padT: padT
    };
  }

  function items(en) {
    var out = [];
    var bl = (en && Array.isArray(en.blocks)) ? en.blocks : null;
    if (bl) {
      for (var i = 0; i < bl.length; i++) {
        var b = bl[i];
        if (!b) continue;
        if (b.t === 'text') V.runs; /* noop */
        if (b.t === 'text') { pushText(out, b.v); }
        else if (b.t === 'page' && b.kind === 'photo') out.push({ t: 'img', key: b.key, w: b.w || 78, al: b.al || 'center', side: b.side || '', cap: b.cap || '', crop: b.crop || '' });
        else if (b.t === 'page' && b.kind === 'video') out.push({ t: 'vid', key: b.key, w: b.w || 78, al: b.al || 'center', dur: b.dur || 0, side: b.side || '', cap: b.cap || '' });
        else if (b.t === 'voice') out.push({ t: 'voice', dur: b.dur || 0 });
      }
    }
    if (!bl && en && en.html) pushText(out, en.html);
    if (!out.length) {
      var s = String((en && en.plain) || '').trim();
      if (s) s.split(/\n+/).forEach(function (x) { x = x.trim(); if (x) out.push(x); });
    }
    return out;
  }
  function pushText(out, html) {
    var d = document.createElement('template');
    d.innerHTML = String(html || '');
    var str = '';
    function flush() {
      str.split(/\n+/).forEach(function (x) { x = x.replace(/\u00a0/g, ' ').trim(); if (x) out.push(x); });
      str = '';
    }
    function walk(n) {
      if (n.nodeType === 3) { str += n.nodeValue; return; }
      if (n.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(n.tagName)) return;
      if (n.matches && n.matches('img.eb-inline[data-key]')) {
        flush();
        out.push({ t: 'img', key: n.getAttribute('data-key'), w: +(n.getAttribute('data-w')) || 45, al: 'center', crop: n.getAttribute('data-crop') || '', inline: true });
        return;
      }
      if (n.tagName === 'BR') { str += '\n'; return; }
      for (var i = 0; i < n.childNodes.length; i++) walk(n.childNodes[i]);
      if (/^(DIV|P|LI|H[1-6])$/.test(n.tagName)) str += '\n';
    }
    for (var i = 0; i < d.content.childNodes.length; i++) walk(d.content.childNodes[i]);
    flush();
  }

  function durLabel(sec) {
    sec = Math.max(0, Math.round(sec || 0));
    var m = Math.floor(sec / 60), s = sec % 60;
    var ar = function (n) { return String(n).replace(/[0-9]/g, function (x) { return '\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669'.charAt(+x); }); };
    return ar(m) + ':' + (s < 10 ? '٠' : '') + ar(s);
  }

  /* تحميل الصور: JPEG بالبايتات الأصلية، غير كده raw RGB */
  async function loadMedia(list, bg) {
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      if (!it || !it.key) continue;
      try {
        var blob = await getBlob(it.key);
        if (!blob) continue;
        if (it.t === 'vid') {
          var cv = await videoFrame(blob);
          if (cv) {
            var ctx = cv.getContext('2d');
            var d = ctx.getImageData(0, 0, cv.width, cv.height).data;
            var raw = new Uint8Array(cv.width * cv.height * 3);
            for (var j = 0, k = 0; j < d.length; j += 4) { raw[k++] = d[j]; raw[k++] = d[j + 1]; raw[k++] = d[j + 2]; }
            it.img = { w: cv.width, h: cv.height, raw: raw };
          }
          continue;
        }
        var type = blob.type || '';
        var crop = it.crop ? (typeof photoEditState === 'function' ? photoEditState(it.crop) : null) : null;
        var edited = crop && (crop.r !== 0 || crop.a !== 'free' || crop.z !== 1 || crop.x !== 0.5 || crop.y !== 0.5);
        if (edited) {
          /* نفس القص واللف اللي في المحرر */
          var im = await photoLoad(blob);
          var cv2 = document.createElement('canvas');
          photoDraw(cv2, im, crop, 1600);
          paintBg(cv2, bg);
          var d2 = cv2.getContext('2d').getImageData(0, 0, cv2.width, cv2.height).data;
          var raw2 = new Uint8Array(cv2.width * cv2.height * 3);
          for (var q = 0, q2 = 0; q < d2.length; q += 4) { raw2[q2++] = d2[q]; raw2[q2++] = d2[q + 1]; raw2[q2++] = d2[q + 2]; }
          it.img = { w: cv2.width, h: cv2.height, raw: raw2 };
          continue;
        }
        if (/jpe?g/.test(type)) {
          var bytes = new Uint8Array(await blob.arrayBuffer());
          var info = V.jpegInfo(bytes);
          if (!info) { it.img = await shrinkToRaw(blob, bg); continue; }
          if (bytes.length > 1400000 || Math.max(info.w, info.h) > 2400) {
            var small = await shrinkToJpeg(blob, 1600, 0.82);
            if (small) { var si2 = V.jpegInfo(small); if (si2) { it.img = { w: si2.w, h: si2.h, jpeg: small, gray: si2.comps === 1 }; continue; } }
            it.img = await shrinkToRaw(blob, bg);
            continue;
          }
          it.img = { w: info.w, h: info.h, jpeg: bytes, gray: info.comps === 1 };
        } else {
          var r = await rawWithBg(blob, bg);
          if (!r) { var rp = await V.pngToRaw(blob); if (rp) r = { w: rp.w, h: rp.h, raw: rp.rgb }; }
          if (r) it.img = { w: r.w, h: r.h, raw: r.raw };
        }
      } catch (e) { }
    }
  }
  function paintBg(cv, bg) {
    var d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height);
    var c = String(bg || '#FFFFFF').replace('#', '');
    var br = parseInt(c.substr(0, 2), 16) || 255, bg2 = parseInt(c.substr(2, 2), 16) || 255, bb = parseInt(c.substr(4, 2), 16) || 255;
    for (var i = 0; i < d.data.length; i += 4) {
      var a = d.data[i + 3] / 255;
      if (a >= 1) continue;
      d.data[i] = Math.round(d.data[i] * a + br * (1 - a));
      d.data[i + 1] = Math.round(d.data[i + 1] * a + bg2 * (1 - a));
      d.data[i + 2] = Math.round(d.data[i + 2] * a + bb * (1 - a));
      d.data[i + 3] = 255;
    }
    cv.getContext('2d').putImageData(d, 0, 0);
  }
  async function rawWithBg(blob, bg) {
    try {
      var im = await photoLoad(blob);
      var w = im.naturalWidth || im.width, h = im.naturalHeight || im.height;
      var sc = Math.min(1, 1600 / Math.max(w, h));
      var cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(w * sc)); cv.height = Math.max(1, Math.round(h * sc));
      var g = cv.getContext('2d');
      g.fillStyle = String(bg || '#FFFFFF'); g.fillRect(0, 0, cv.width, cv.height);
      g.drawImage(im, 0, 0, cv.width, cv.height);
      return canvasRaw(cv);
    } catch (e) { return null; }
  }
  function canvasRaw(cv) {
    var d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    var raw = new Uint8Array(cv.width * cv.height * 3);
    for (var j = 0, k = 0; j < d.length; j += 4) { raw[k++] = d[j]; raw[k++] = d[j + 1]; raw[k++] = d[j + 2]; }
    return { w: cv.width, h: cv.height, raw: raw };
  }
  async function shrinkToJpeg(blob, maxSide, q) {
    try {
      var im = await photoLoad(blob);
      var w = im.naturalWidth || im.width, h = im.naturalHeight || im.height;
      var sc = Math.min(1, maxSide / Math.max(w, h));
      var cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(w * sc)); cv.height = Math.max(1, Math.round(h * sc));
      cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
      var out = await new Promise(function (res) { cv.toBlob(res, 'image/jpeg', q); });
      if (!out) return null;
      return new Uint8Array(await out.arrayBuffer());
    } catch (e) { return null; }
  }
  async function shrinkToRaw(blob, bg) { return rawWithBg(blob, bg); }
  function videoFrame(blob) {
    return new Promise(function (res) {
      var url = URL.createObjectURL(blob);
      var v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.src = url;
      var done = false;
      var grab = function () {
        if (done) return;
        done = true;
        var w = v.videoWidth || 640, h = v.videoHeight || 360;
        var cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        try { cv.getContext('2d').drawImage(v, 0, 0, w, h); res(cv); } catch (e) { res(null); }
        URL.revokeObjectURL(url);
      };
      v.addEventListener('loadeddata', function () { v.currentTime = 0.05; });
      v.addEventListener('seeked', grab);
      v.addEventListener('error', function () { done = true; URL.revokeObjectURL(url); res(null); });
      setTimeout(function () { if (!done) grab(); }, 4000);
    });
  }

  /* ---------- الرسم ---------- */
  function paintPaper(page, lk, k) {
    page.rect(0, 0, PW, PH, lk.paper);
    var st = lk.style || 'plain';
    var per = PERIOD[st] ? PERIOD[st] * k : 0;
    var lw = Math.max(0.5, 1 * k);
    var off = RULE_OFFSET * k;
    if (st === 'scientific' || st === 'biggrid') {
      for (var y = off; y < PH; y += per) page.line(0, PH - y, PW, PH - y, lk.rule, lw);
      for (var x = PW; x > 0; x -= per) page.line(x, 0, x, PH, lk.rule, lw);
      return;
    }
    if (st === 'dotted') {
      for (var yy = off; yy < PH; yy += per)
        for (var xx = PW - 2; xx > 0; xx -= per) {
          var r = Math.max(0.6, 1.1 * k);
          page.ops.push(c3(lk.rule) + ' rg\n' + xx.toFixed(2) + ' ' + (PH - yy).toFixed(2) + ' ' + r.toFixed(2) + ' 0 360 arc f\n');
        }
      return;
    }
    if (st === 'artist' || st === 'literary') {
      page.ops.push('q 0.06 w\n' + c3('#968469') + ' RG\n');
      for (var d = -PH; d < PW + PH; d += 5 * k) page.ops.push('0.8 w ' + d.toFixed(1) + ' 0 m ' + (d + PH).toFixed(1) + ' ' + PH + ' l S\n');
      page.ops.push('Q\n');
      return;
    }
    if (st === 'plain' || st === 'custom' || !per) return;
    for (var y2 = off; y2 < PH; y2 += per) page.line(0, PH - y2, PW, PH - y2, lk.rule, lw);
    if (HAS_VLINE[st]) {
      var vx = PW - (VLINE_FROM_RIGHT * k);
      page.line(vx, 0, vx, PH, lk.rule2, lw);
    }
  }
  function c3(hex) { var c = (function (h) {
      var m = String(h || '').match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
      if (m) return [+m[1] / 255, +m[2] / 255, +m[3] / 255];
      var s = String(h || '#000').replace('#', '');
      if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
      var n = parseInt(s, 16) || 0;
      return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    })(hex); return c[0].toFixed(3) + ' ' + c[1].toFixed(3) + ' ' + c[2].toFixed(3); }

  /* ---- تخطيط سطر: مقاطع + تشكيل + مواضع مطلقة بترتيب منطقي ---- */
  function byteMap(t) {
    var m = {}, b = 0;
    for (var i = 0; i < t.length; i++) {
      m[b] = i;
      var c = t.charCodeAt(i);
      if (c >= 0xD800 && c <= 0xDBFF) { b += 4; i++; if (i < t.length) m[b - 2] = i; }
      else b += c < 0x80 ? 1 : c < 0x800 ? 2 : 3;
    }
    m[b] = t.length;
    return m;
  }
  function isMark(ch) { return /[\u064B-\u065F\u0670\u06D6-\u06ED]/.test(ch); }
  var NUMRE = /[0-9\u0660-\u0669\u06F0-\u06F9]+/;
  function splitNums(text, dir) {
    if (dir === 'ltr') return [{ text: text, dir: 'ltr' }];
    var out = [], rest = text;
    while (rest.length) {
      var m = NUMRE.exec(rest);
      if (!m) { out.push({ text: rest, dir: 'rtl' }); break; }
      if (m.index > 0) out.push({ text: rest.slice(0, m.index), dir: 'rtl' });
      out.push({ text: m[0], dir: 'ltr' });
      rest = rest.slice(m.index + m[0].length);
    }
    return out;
  }
  function layoutRuns(text, shaper, size) {
    var rs = V.runs(text), runs = [], total = 0;
    for (var i = 0; i < rs.length; i++) {
      var dir = rs[i].dir === 'ltr' ? 'ltr' : 'rtl';
      var segs = splitNums(rs[i].text, dir);
      for (var j = 0; j < segs.length; j++) {
        var gs = shaper(segs[j].text, segs[j].dir);
        var adv = 0;
        for (var g = 0; g < gs.length; g++) adv += gs[g].ax;
        var w = adv * size / 1000;
        runs.push({ dir: segs[j].dir, text: segs[j].text, glyphs: gs, w: w });
        total += w;
      }
    }
    return { runs: runs, w: total };
  }
  /* يرجع قائمة {cid,x,y} بترتيب منطقي: كل مجموعة نصها، الأساس الأول ثم العلامات */
  function placeRun(run, xLeft, baseY, size, fo, PHv) {
    var sc = size / 1000, cx = xLeft, list = [];
    for (var i = 0; i < run.glyphs.length; i++) {
      var g = run.glyphs[i];
      list.push({ g: g, x: cx + (g.ox || 0) * sc, y: PHv - baseY - (g.oy || 0) * sc });
      cx += g.ax * sc;
    }
    var cls = [];
    for (var k = 0; k < list.length; k++) if (cls.indexOf(list[k].g.cl) < 0) cls.push(list[k].g.cl);
    cls.sort(function (a, b) { return a - b; });
    var out = [];
    for (var c = 0; c < cls.length; c++) {
      var bm = byteMap(run.text);
      var cur = bm[cls[c]] === undefined ? 0 : bm[cls[c]];
      var next = (c + 1 < cls.length && bm[cls[c + 1]] !== undefined) ? bm[cls[c + 1]] : run.text.length;
      var src = run.text.slice(cur, next);
      var cByte = cls[c];
      var grp = list.filter(function (q) { return q.g.cl === cByte; });
      if (!grp.length) continue;
      var base = grp[0];
      for (var b = 1; b < grp.length; b++) if (grp[b].g.ax > base.g.ax) base = grp[b];
      var chars = src.split(''), plain = '', marks = [];
      for (var z = 0; z < chars.length; z++) { if (isMark(chars[z])) marks.push(chars[z]); else plain += chars[z]; }
      var slots = grp.length - 1;
      if (marks.length > slots) { plain += marks.slice(slots).join(''); marks = marks.slice(0, slots); }
      out.push({ cid: fo.cidFor(base.g.g, plain || src), x: base.x, y: base.y, u: plain || src });
      var mi = 0;
      for (var w = 0; w < grp.length; w++) {
        if (grp[w] === base) continue;
        var mk = marks[mi] || '';
        mi++;
        out.push({ cid: fo.cidFor(grp[w].g.g, mk), x: grp[w].x, y: grp[w].y, u: mk });
      }
    }
    return out;
  }
  function emitLine(page, xRight, top, size, text, shaper, col, fo) {
    var L = layoutRuns(text, shaper, size);
    var baseY = top + size * 0.78, x = xRight;
    for (var r = 0; r < L.runs.length; r++) {
      var run = L.runs[r];
      var pls = placeRun(run, x - run.w, baseY, size, fo, page.H);
      if (run.dir === 'rtl') pls.reverse();
      page.place(pls, size, col);
      x -= run.w;
    }
    return L.w;
  }
  function drawLine(page, text, box, top, size, shaper, ink, fo) {
    return emitLine(page, box.x + box.w, top, size, text, shaper, ink, fo);
  }

  /* ---- الرسم: خطوط vector، أو صورة لو الرسمة قديمة ---- */
  function inkSource() {
    try { if (typeof inkStrokes !== 'undefined' && inkStrokes && inkStrokes.length) return { strokes: inkStrokes }; } catch (e) {}
    try {
      if (typeof cv !== 'undefined' && cv && cv.width && typeof inkLegacy !== 'undefined' && inkLegacy) return { legacy: inkLegacy };
      if (typeof cv !== 'undefined' && cv && cv.width && typeof inkLegacyImg !== 'undefined' && inkLegacyImg) return { legacy: cv.toDataURL('image/png') };
    } catch (e) {}
    return null;
  }
  async function legacyInkRaw(dataUrl, bg) {
    var blob = await (await fetch(dataUrl)).blob();
    var bmp = await createImageBitmap(blob);
    var c = document.createElement('canvas');
    c.width = bmp.width; c.height = bmp.height;
    var x = c.getContext('2d');
    x.fillStyle = bg || '#FDF7E9';
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(bmp, 0, 0);
    var d = x.getImageData(0, 0, c.width, c.height).data;
    var rgb = new Uint8Array(c.width * c.height * 3);
    for (var i = 0, j = 0; i < d.length; i += 4) { rgb[j++] = d[i]; rgb[j++] = d[i + 1]; rgb[j++] = d[i + 2]; }
    return { w: c.width, h: c.height, rgb: rgb };
  }

  async function build(en) {
    var lk = look();
    if (!lk) return null;
    var loaded = await V.loadAll();
    var ff = V.readFont(loaded.font);
    var shaper = V.makeShaper(loaded.HB, loaded.font, ff.upem);
    var list = items(en);
    await loadMedia(list, lk.paper);

    var k = PW / lk.pw;
    var fsPt = lk.fs * k, lhPt = lk.lh * k;
    var titlePt = fsPt * 1.32;
    var ML = lk.padL * k, MR = PW - lk.padR * k, cw = MR - ML;
    var TOP = Math.max(50, lk.padT * k), BOT = PH - 54;
    var perPt = PERIOD[lk.style] ? PERIOD[lk.style] * k : 0, offPt = RULE_OFFSET * k;
    var grid = perPt > 0 ? perPt : lhPt;
    function snap(v) { return perPt > 0 ? offPt + Math.ceil((v - offPt) / perPt - 1e-6) * perPt : v; }

    var pdf = new V.Pdf();
    var fo = new V.FontObj(pdf, ff);
    var images = [];
    var page = null, pages = [], y = 0, floatBox = null, drew = 0;

    function begin() {
      page = new V.Page(PW, PH);
      paintPaper(page, lk, k);
      y = snap(TOP); floatBox = null; drew = 0;
    }
    function finishPage() {
      page.__no = pages.length + 1;
      pages.push(page);
      page = null;
    }
    function drawFooters() {
      for (var fi = 0; fi < pages.length; fi++) {
        var fp = pages[fi];
        emitLine(fp, MR, PH - 40, fsPt * 0.46, 'خاطرة من السوانح', shaper, '#8A8078', fo);
        emitLine(fp, ML + 6, PH - 40, fsPt * 0.5, String(fp.__no || (fi + 1)).replace(/[0-9]/g, function (d) { return '\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669'.charAt(+d); }), shaper, '#8A8078', fo);
      }
    }
    function room() { return BOT - y; }
    function fresh(h) { if (y + h > BOT) { finishPage(); begin(); } }
    function lineBox() {
      if (floatBox && y < floatBox.bottom) {
        var w = cw - floatBox.w - 10 * k;
        return { x: floatBox.side === 'right' ? ML : ML + floatBox.w + 10 * k, w: Math.max(80, w) };
      }
      if (floatBox && y >= floatBox.bottom) floatBox = null;
      return { x: ML, w: cw };
    }

    /* ---- كل الإحداثيات هنا screen-down من أعلى الصفحة ---- */
    function putText(pg, xRight, top, size, text, col) { drew++; return emitLine(pg, xRight, top, size, text, shaper, col, fo); }
    function putImage(pg, xLeft, top, w, h, name) {
      drew++;
      pg.ops.push('q\n' + w.toFixed(2) + ' 0 0 ' + h.toFixed(2) + ' ' + xLeft.toFixed(2) + ' ' + (PH - top - h).toFixed(2) + ' cm\n/' + name + ' Do\nQ\n');
    }

    begin();

    var title = String((en && en.title) || '').trim();
    if (!title) { try { var ti = document.getElementById('edTitle'); title = (ti && ti.value || '').trim(); } catch (e) { } }
    if (title) {
      var tl = wrapText(title, shaper, titlePt, cw);
      for (var t = 0; t < tl.length && t < 3; t++) {
        y = snap(y);
        fresh(titlePt * 1.4);
        putText(page, MR, y, titlePt, tl[t], lk.ink);
        y += titlePt * 1.4;
      }
      var dateTxt = '';
      try { if (en && en.created && typeof fmtDate === 'function') dateTxt = fmtDate(en.created); } catch (e) { }
      if (dateTxt) { y = snap(y); fresh(fsPt * 1.2); putText(page, MR, y, fsPt * 0.66, dateTxt, lk.ink); y += fsPt * 1.2; }
      y += grid * 0.3;
    }

    for (var p = 0; p < list.length; p++) {
      var it = list[p];

      if (it && (it.t === 'img' || it.t === 'vid') && it.img) {
        var iw = it.img.w, ih = it.img.h;
        var isSide = !!it.side;
        var pct = isSide ? 46 : Math.max(20, Math.min(100, +it.w || 78));
        var tw = cw * (pct / 100), th = tw * ih / iw;
        var avail = BOT - y - 8, capMax = (BOT - TOP) * 0.62;
        var limit = (avail >= (BOT - TOP) * 0.35) ? Math.min(avail, capMax) : capMax;
        if (th > limit) { th = limit; tw = th * iw / ih; }
        if (tw > cw) { tw = cw; th = tw * ih / iw; }

        var name = 'Im' + images.length;
        images.push({ name: name, img: it.img });
        var capTxt = it.cap ? String(it.cap).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '';

        if (isSide) {
          fresh(th + grid);
          var fx = (it.side === 'left') ? ML : (MR - tw);
          putImage(page, fx, y, tw, th, name);
          var cl2 = capTxt ? wrapText(capTxt, shaper, fsPt * 0.82, tw) : [];
          for (var c2 = 0; c2 < cl2.length; c2++) putText(page, fx + tw, y + th + 6 + c2 * fsPt * 1.25, fsPt * 0.82, cl2[c2], lk.ink);
          floatBox = { side: it.side, w: tw, bottom: y + th + 6 + cl2.length * fsPt * 1.25 };
          continue;
        }

        fresh(th + grid);
        floatBox = null;
        var ix = (it.al === 'left') ? ML : (it.al === 'right' ? (MR - tw) : (ML + (cw - tw) / 2));
        putImage(page, ix, y, tw, th, name);
        y += th;
        if (it.t === 'vid') {
          putText(page, ix + tw / 2, y + 2, fsPt * 0.7, 'فيديو' + (it.dur ? ' · ' + durLabel(it.dur) : ''), '#8A8078');
          y += fsPt * 1.3;
        } else if (capTxt) {
          var cl3 = wrapText(capTxt, shaper, fsPt * 0.82, cw);
          for (var c3i = 0; c3i < cl3.length; c3i++) putText(page, MR, y + 2 + c3i * fsPt * 1.25, fsPt * 0.82, cl3[c3i], lk.ink);
          y += cl3.length * fsPt * 1.25;
        }
        y += grid * 0.5;
        continue;
      }

      if (it && it.t === 'voice') {
        fresh(grid);
        putText(page, MR, y, fsPt * 0.9, 'تسجيل صوتي' + (it.dur ? ' · ' + durLabel(it.dur) : ''), lk.ink);
        y += grid;
        continue;
      }

      var para = String(it || '').trim();
      if (!para) continue;

      var words = para.split(/\s+/).filter(Boolean);
      var cur = '';
      for (var w2 = 0; w2 < words.length; w2++) {
        var box = lineBox();
        var test = cur ? cur + ' ' + words[w2] : words[w2];
        if (measureText(test, shaper, fsPt) <= box.w) { cur = test; continue; }
        if (cur) {
          y = snap(y);
          fresh(grid);
          box = lineBox();
          drew++;
          drawLine(page, cur, box, y, fsPt, shaper, lk.ink, fo);
          y += grid;
          cur = words[w2];
          continue;
        }
        cur = words[w2];
      }
      if (cur) {
        y = snap(y);
        fresh(grid);
        var b2 = lineBox();
        drew++;
        drawLine(page, cur, b2, y, fsPt, shaper, lk.ink, fo);
        y += grid;
      }
      y += grid * 0.35;
    }

    if (!pages.length) finishPage();
    else if (page && drew > 0) finishPage();

    /* ---- طبقة الرسم فوق الورق والنص، بنفس موضعها في الورقة ---- */
    var ink = inkSource();
    if (ink && ink.strokes && pages.length) {
      var bandH = PH;
      for (var si = 0; si < ink.strokes.length; si++) {
        var st = ink.strokes[si];
        if (!st || !st.pts || !st.pts.length) continue;
        var col = st.color || '#3B3833', wpt = Math.max(0.4, (st.w || 3) * k);
        var seg = [], segPage = -1;
        var flushSeg = function (pg, pts) {
          if (pg < 0 || pg >= pages.length || !pts.length) return;
          pages[pg].ops.push('q\n0 0 ' + PW.toFixed(2) + ' ' + PH.toFixed(2) + ' re W n\n');
          pages[pg].path(pts, col, wpt);
          pages[pg].ops.push('Q\n');
        };
        for (var pi = 0; pi < st.pts.length; pi++) {
          var px = st.pts[pi].x * k, pys = st.pts[pi].y * k;
          var pg = Math.floor(pys / bandH);
          if (pg !== segPage) { if (seg.length) flushSeg(segPage, seg); seg = []; segPage = pg; }
          seg.push([px, PH - (pys - pg * bandH)]);
        }
        if (seg.length) flushSeg(segPage, seg);
      }
    } else if (ink && ink.legacy && pages.length) {
      try {
        var raw = await legacyInkRaw(ink.legacy, lk.paper);
        images.push({ name: 'Ink0', img: { w: raw.w, h: raw.h, raw: raw.rgb } });
        var ih = (inkH || 0) * k;
        var p0 = pages[0];
        p0.ops.push('q\n0 0 ' + PW.toFixed(2) + ' ' + PH.toFixed(2) + ' re W n\n' + PW.toFixed(2) + ' 0 0 ' + ih.toFixed(2) + ' 0 ' + (PH - ih).toFixed(2) + ' cm\n/Ink0 Do\nQ\n');
      } catch (e) { }
    }

    drawFooters();

    fo.finalize();
    var res = [];
    for (var i2 = 0; i2 < images.length; i2++) {
      var im = images[i2].img;
      if (im.jpeg) {
        res.push({ name: images[i2].name, dict: '/Type /XObject /Subtype /Image /Width ' + im.w + ' /Height ' + im.h + ' /ColorSpace ' + (im.gray ? '/DeviceGray' : '/DeviceRGB') + ' /BitsPerComponent 8 /Filter /DCTDecode', data: im.jpeg });
      } else {
        var comp = await V.deflate(im.raw);
        res.push({ name: images[i2].name, dict: '/Type /XObject /Subtype /Image /Width ' + im.w + ' /Height ' + im.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode', data: comp });
      }
    }
    var xobjs = [];
    for (var x = 0; x < res.length; x++) {
      var oid = pdf.add(pdf.stream(res[x].dict, res[x].data));
      xobjs.push('/' + res[x].name + ' ' + oid + ' 0 R');
    }
    var kids = [];
    for (var pg2 = 0; pg2 < pages.length; pg2++) {
      var contentId = pdf.add(pdf.stream('', pages[pg2].ops.join('')));
      var pid = pdf.add('<< /Type /Page /Parent 0 0 R /MediaBox [0 0 ' + PW + ' ' + PH + '] /Resources << /Font << /F1 ' + fo.id + ' 0 R >> /XObject << ' + xobjs.join(' ') + ' >> >> /Contents ' + contentId + ' 0 R >>');
      kids.push(pid);
    }
    var pagesId = pdf.add('<< /Type /Pages /Kids [' + kids.map(function (i3) { return i3 + ' 0 R'; }).join(' ') + '] /Count ' + kids.length + ' >>');
    var rootId = pdf.add('<< /Type /Catalog /Pages ' + pagesId + ' 0 R >>');
    for (var q2 = 0; q2 < kids.length; q2++) {
      var o = pdf.objs.filter(function (o2) { return o2.id === kids[q2]; })[0];
      o.body = String(o.body).replace('/Parent 0 0 R', '/Parent ' + pagesId + ' 0 R');
    }
    return pdf.build(rootId);
  }

  function measureText(t, shaper, size) {
    var rs = V.runs(t), w = 0;
    for (var i = 0; i < rs.length; i++) {
      var gs = shaper(rs[i].text, rs[i].dir === 'ltr' ? 'ltr' : 'rtl');
      for (var g = 0; g < gs.length; g++) w += gs[g].ax * size / 1000;
    }
    return w;
  }
  function wrapText(text, shaper, size, maxW) {
    var words = text.split(/\s+/).filter(Boolean);
    var lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var t = cur ? cur + ' ' + words[i] : words[i];
      if (measureText(t, shaper, size) <= maxW || !cur) { cur = t; continue; }
      lines.push(cur); cur = words[i];
    }
    if (cur) lines.push(cur);
    return lines;
  }

  /* ---------- التصدير ---------- */
  window.kPdfExport = async function (entry) {
    if (!entry && ed.entry) { try { flushSave(); } catch (e) { } }
    var id = (typeof ed !== 'undefined' && ed) ? ed.id : null;
    var en = entry || (S.entries || []).filter(function (x) { return x.id === id; })[0];
    if (!en) { toast('افتح الخاطرة الأول'); return; }
    var busy = (typeof corpusBusy === 'function');
    if (busy) { try { corpusBusy(true, 'بيجهّز الـ PDF…'); } catch (e) { busy = false; } }
    try {
      var bytes = await build(en);
      if (!bytes) { toast('مش عارف يعمل الـ PDF'); return; }
      var nm = 'note.pdf';
      try { nm = pdfFileName(String(en.title || 'خاطرة')); } catch (e) { }
      pdfDownload(bytes, nm);
    } catch (e) {
      toast('مش عارف يعمل الـ PDF');
    } finally { if (busy) { try { corpusBusy(false); } catch (e) { } } }
  };
  try { printEntry = window.kPdfExport; } catch (e) { }

  window.kPdfBytes2 = function (cb) {
    var en = (typeof ed !== 'undefined' && ed && ed.entry) ? ed.entry : null;
    if (!en) { cb(''); return; }
    build(en).then(function (bytes) {
      var s = '', CH = 0x8000;
      for (var i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
      cb(btoa(s));
    }).catch(function (e) { cb(''); });
  };
})();
/* ============================================================
   زرار الرجوع: بيمشي على شاشات السوانح بالترتيب قبل ما يخرج من التطبيق.
   العقد مع غلاف الـ APK: window.RafiqBack.handle() بترجع true لو قفلت حاجة،
   وfalse على أول شاشة (ساعتها الغلاف بيقفل التطبيق).
   الترتيب: المقدمة، الورقة المفتوحة، الخاطرة، جوه المجلد، وبعدها الرئيسية.
   ============================================================ */
(function () {
  const on = id => { const e = document.getElementById(id); return !!(e && e.classList.contains('on')); };
  const introOpen = () => !!document.getElementById('kIntro');
  const sheetOpen = () => on('sheetWrap');
  const editorOpen = () => on('editor');
  const folderOpen = () => { const b = document.getElementById('nfBack'); return !!(b && !b.hidden); };
  function closeTop() {
    if (introOpen()) { const i = document.getElementById('kIntro'); if (i) { i.click(); return true; } }
    if (sheetOpen()) { closeSheet(); return true; }
    if (editorOpen()) { closeEditor(); return true; }
    if (folderOpen()) { switchNoteFolder(''); return true; }
    return false;
  }
  function handle() { try { return closeTop(); } catch (e) { return false; } }
  window.RafiqBack = { handle: handle };

  /* نفس السلوك في المتصفح: علامة في الهيستوري لكل مستوى مفتوح */
  let guard = false, quiet = 0, want = false;
  const level = () => (sheetOpen() ? 1 : 0) + (editorOpen() ? 1 : 0) + (folderOpen() ? 1 : 0);
  /* بنحط علامة واحدة، وبنشيلها لما مفيش حاجة مفتوحة. لو الإزالة لسه ماشية
     مبنحطش علامة جديدة إلا بعد ما ترجع، عشان ما نضيّعش سجل الصفحة. */
  function arm() { if (guard) return; if (quiet > 0) { want = true; return; } guard = true; try { history.pushState({ konnashaBack: 1 }, ''); } catch (e) { guard = false; } }
  function disarm() { if (!guard) { want = false; return; } guard = false; quiet++; try { history.back(); } catch (e) { quiet = Math.max(0, quiet - 1); } }
  function sync() { if (level() > 0) arm(); else disarm(); }
  window.RafiqBack.sync = sync;
  window.addEventListener('popstate', function () {
    if (quiet > 0) { quiet--; if (want && level() > 0) { want = false; arm(); } return; }
    guard = false;
    try { handle(); } catch (e) {}
    sync();
  });

  /* بنتابع الفتح والقفل من غير ما نلمس كل نداء */
  const _openSheet = openSheet, _closeSheet = closeSheet, _openEditor = openEditor, _closeEditor = closeEditor, _switchFolder = switchNoteFolder;
  openSheet = function (html, setup) { _openSheet(html, setup); sync(); };
  closeSheet = function () { _closeSheet(); sync(); };
  openEditor = function (id) { _openEditor(id); sync(); };
  closeEditor = function () { _closeEditor(); sync(); };
  switchNoteFolder = function (id) { _switchFolder(id); sync(); };
  sync();
})();


/* ===== الرسم ملك الخاطرة + ممحاة على مستوى الخط + تراجع/إعادة ===== */
var inkOwner = null, inkStrokes = [], inkUndo = [], inkRedo = [], inkLegacy = '', inkLegacyImg = null, inkLegacyCv = null, inkLegacyDirty = false, inkCur = null;
function inkMargin(w) { return w * 0.5 + 8; }
function syncInkUI() {
  var u = $('#inkUndo'), r = $('#inkRedo');
  if (u) u.disabled = !inkUndo.length;
  if (r) r.disabled = !inkRedo.length;
}
function clearInk() {
  inkStrokes = []; inkUndo = []; inkRedo = []; inkCur = null;
  inkLegacy = ''; inkLegacyImg = null; inkLegacyCv = null; inkLegacyDirty = false; inkData = '';
  if (!cv || !ctx) return;
  try { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.restore(); } catch (e) {}
  syncInkUI();
}
function inkBB(s) {
  var x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
  for (var i = 0; i < s.pts.length; i++) {
    var p = s.pts[i];
    if (p.x < x1) x1 = p.x; if (p.x > x2) x2 = p.x;
    if (p.y < y1) y1 = p.y; if (p.y > y2) y2 = p.y;
  }
  s.bb = { x: x1, y: y1, x2: x2, y2: y2 };
  return s;
}
function drawStroke(s) {
  if (!ctx || !s || !s.pts || !s.pts.length) return;
  var p = s.pts;
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = s.color || '#3B3833';
  ctx.fillStyle = s.color || '#3B3833';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.lineWidth = s.w || 3;
  if (p.length === 1) { ctx.beginPath(); ctx.arc(p[0].x, p[0].y, (s.w || 3) / 2, 0, Math.PI * 2); ctx.fill(); return; }
  ctx.beginPath();
  ctx.moveTo(p[0].x, p[0].y);
  for (var i = 1; i < p.length; i++) {
    var a = p[i - 1], b = p[i];
    ctx.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
    ctx.lineTo(b.x, b.y);
  }
  ctx.stroke();
}
function renderInk() {
  if (!ctx) return;
  try { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.restore(); } catch (e) {}
  /* الرسم القديم (raster) دايمًا الطبقة الأولى تحت الخطوط الجديدة */
  if (inkLegacyCv) { try { ctx.drawImage(inkLegacyCv, 0, 0, inkW, inkH); } catch (e) {} }
  for (var i = 0; i < inkStrokes.length; i++) drawStroke(inkStrokes[i]);
}
function segDist(p, a, b) {
  var dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy;
  var t = L ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L)) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}
function hitStroke(p) {
  var best = -1, bd = 1e9;
  for (var i = 0; i < inkStrokes.length; i++) {
    var s = inkStrokes[i], r = inkMargin(s.w || 3), bb = s.bb || inkBB(s);
    if (p.x < bb.x - r || p.x > bb.x2 + r || p.y < bb.y - r || p.y > bb.y2 + r) continue;
    var d = 1e9;
    if (s.pts.length === 1) d = Math.hypot(p.x - s.pts[0].x, p.y - s.pts[0].y);
    for (var j = 1; j < s.pts.length; j++) { var dd = segDist(p, s.pts[j - 1], s.pts[j]); if (dd < d) d = dd; }
    if (d <= r && d < bd) { bd = d; best = i; }
  }
  return best;
}
function inkPush(op) {
  inkUndo.push(op);
  if (inkUndo.length > 80) inkUndo.shift();
  inkRedo.length = 0;
  syncInkUI();
}
function inkUndoStep() {
  var op = inkUndo.pop();
  if (!op) { toast('مفيش حاجة أرجّعها'); return; }
  if (op.t === 'add') { var k = inkStrokes.indexOf(op.s); if (k >= 0) inkStrokes.splice(k, 1); }
  else if (op.t === 'del') { inkStrokes.splice(Math.min(op.i, inkStrokes.length), 0, op.s); }
  else if (op.t === 'clear') { inkStrokes = op.all.slice(); }
  inkRedo.push(op);
  renderInk(); scheduleInk(); syncInkUI();
}
function inkRedoStep() {
  var op = inkRedo.pop();
  if (!op) { toast('مفيش حاجة أقدّمها'); return; }
  if (op.t === 'add') { inkStrokes.splice(Math.min(op.i, inkStrokes.length), 0, op.s); }
  else if (op.t === 'del') { var k = inkStrokes.indexOf(op.s); if (k >= 0) inkStrokes.splice(k, 1); }
  else if (op.t === 'clear') { inkStrokes = []; }
  inkUndo.push(op);
  renderInk(); scheduleInk(); syncInkUI();
}
function scheduleInk() {
  clearTimeout(inkT);
  var owner = inkOwner;
  inkT = setTimeout(function () { inkT = null; saveInk(owner); }, 400);
}
function setLegacyLayer(im) {
  if (!cv) return;
  var c = document.createElement('canvas');
  c.width = Math.max(1, cv.width); c.height = Math.max(1, cv.height);
  try { c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); } catch (e) { return; }
  inkLegacyCv = c; inkLegacyDirty = false;
}
function legacyBlank() {
  if (!inkLegacyCv) return true;
  try {
    var d = inkLegacyCv.getContext('2d').getImageData(0, 0, inkLegacyCv.width, inkLegacyCv.height).data;
    for (var i = 3; i < d.length; i += 4 * 17) if (d[i] > 8) return false;
    return true;
  } catch (e) { return false; }
}
function eraseLegacyDot(p) {
  if (!inkLegacyCv) return false;
  var g = inkLegacyCv.getContext('2d'), r = (pen.w * 2.6) / 2 * inkDpr;
  g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,1)';
  g.beginPath(); g.arc(p.x * inkDpr, p.y * inkDpr, r, 0, Math.PI * 2); g.fill(); g.restore();
  inkLegacyDirty = true; return true;
}
function eraseLegacySeg(a, b) {
  if (!inkLegacyCv || !a) return eraseLegacyDot(b);
  var g = inkLegacyCv.getContext('2d');
  g.save(); g.globalCompositeOperation = 'destination-out'; g.strokeStyle = 'rgba(0,0,0,1)';
  g.lineWidth = pen.w * 2.6 * inkDpr; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(a.x * inkDpr, a.y * inkDpr); g.lineTo(b.x * inkDpr, b.y * inkDpr); g.stroke(); g.restore();
  inkLegacyDirty = true; return true;
}
function saveInk(id) {
  var eid = id || inkOwner || (ed.entry && ed.entry.id);
  if (!eid) return;
  /* حماية: لو فيه رسم قديم ولسه مش محمّل، ممنوع الحفظ */
  if (inkLegacy && !inkLegacyCv) return;
  var has = inkStrokes.length > 0 || (!!inkLegacyCv && !legacyBlank());
  if (ed.entry && ed.entry.id === eid) {
    if (ed.entry.hasInk !== has) { ed.entry.hasInk = has; save(); }
  }
  /* الخطوط الأول في inkv، وبعدها — لو الرسم القديم اتعدّل — نكتبه في ink */
  var p1 = inkStrokes.length ? putBlob('inkv:' + eid, JSON.stringify(inkStrokes)) : delBlob('inkv:' + eid);
  Promise.resolve(p1).then(function () {
    if (inkLegacyCv && inkLegacyDirty) {
      var d = inkLegacyCv.toDataURL('image/png');
      inkLegacy = d; inkLegacyDirty = false;
      return putBlob('ink:' + eid, d);
    }
  }).catch(function () {});
}
function flushInk() {
  if (inkT) { clearTimeout(inkT); inkT = null; }
  if (inkOwner) saveInk(inkOwner);
}
function loadInk(id) {
  inkOwner = id; inkStrokes = []; inkUndo = []; inkRedo = []; inkCur = null; inkLegacy = ''; inkLegacyImg = null;
  syncInkUI();
  getBlob('inkv:' + id).then(function (v) {
    if (!ed.entry || ed.entry.id !== id) return;
    if (typeof v === 'string' && v.length > 4) { try { var a = JSON.parse(v); if (Array.isArray(a)) inkStrokes = a; } catch (e) { inkStrokes = []; } }
    for (var i = 0; i < inkStrokes.length; i++) inkBB(inkStrokes[i]);
    return getBlob('ink:' + id);
  }).then(function (data) {
    if (!ed.entry || ed.entry.id !== id) return;
    if (data && typeof data === 'string' && data.length > 3200) {
      inkLegacy = data;
      var im = new Image();
      im.onload = function () { if (!ed.entry || ed.entry.id !== id) return; inkLegacyImg = im; setLegacyLayer(im); renderInk(); };
      im.src = data;
      return;
    }
    renderInk();
  });
}
function initInk() {
  cv = $('#ink');
  if (!cv) return;
  ctx = cv.getContext('2d');
  cv.addEventListener('pointerdown', onDown);
  cv.addEventListener('pointermove', onMove);
  cv.addEventListener('pointerup', onUp);
  cv.addEventListener('pointercancel', onUp);
  cv.addEventListener('pointerleave', onUp);
  if (window.ResizeObserver) new ResizeObserver(function () { if ($('#editor').classList.contains('on')) sizeInk(false); }).observe($('#pageWrap'));
  var pb = $('#penBar');
  if (pb && !$('#inkUndo')) {
    var EXTRA = ['#7A2E3A', '#A32B2B', '#9C4E12', '#23557F', '#1F6F72', '#5B3A86', '#5A5A56'];
    for (var xi = 0; xi < EXTRA.length; xi++) {
      if (pb.querySelector('.sw[data-c="' + EXTRA[xi] + '"]')) continue;
      var sb = document.createElement('button');
      sb.className = 'sw'; sb.type = 'button'; sb.dataset.c = EXTRA[xi];
      sb.style.background = EXTRA[xi];
      pb.appendChild(sb);
    }
    var sep = document.createElement('span'); sep.className = 'tb-sep'; pb.appendChild(sep);
    var ub = document.createElement('button');
    ub.className = 'wd ink-act'; ub.id = 'inkUndo'; ub.type = 'button'; ub.title = 'تراجع'; ub.setAttribute('aria-label', 'تراجع');
    ub.textContent = '↶';
    var rb = document.createElement('button');
    rb.className = 'wd ink-act'; rb.id = 'inkRedo'; rb.type = 'button'; rb.title = 'إعادة'; rb.setAttribute('aria-label', 'إعادة');
    rb.textContent = '↷';
    pb.appendChild(ub); pb.appendChild(rb);
    ub.addEventListener('click', inkUndoStep);
    rb.addEventListener('click', inkRedoStep);
  }
  syncInkUI();
}
function sizeInk(force) {
  if (!cv) return;
  var page = $('#pageWrap');
  var w = Math.round(page.clientWidth);
  var h = Math.round(page.scrollHeight || page.clientHeight);
  if (!force && w === inkW && h === inkH) return;
  inkW = w; inkH = h;
  inkDpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.round(w * inkDpr);
  cv.height = Math.round(h * inkDpr);
  cv.style.width = w + 'px';
  cv.style.height = h + 'px';
  ctx.setTransform(inkDpr, 0, 0, inkDpr, 0, 0);
  if (inkLegacyCv) {
    var nc = document.createElement('canvas');
    nc.width = cv.width; nc.height = cv.height;
    try { nc.getContext('2d').drawImage(inkLegacyCv, 0, 0, nc.width, nc.height); inkLegacyCv = nc; } catch (e) {}
  }
  renderInk();
}
function onDown(e) {
  if (!pen.on) return;
  e.preventDefault();
  inkOwner = (ed.entry && ed.entry.id) || inkOwner;
  var p = pos(e);
  try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  if (pen.erase) {
    drawing = true; lastP = p;
    var i = hitStroke(p);
    if (i >= 0) { inkPush({ t: 'del', i: i, s: inkStrokes[i] }); inkStrokes.splice(i, 1); renderInk(); scheduleInk(); }
    else if (inkLegacyCv) { eraseLegacyDot(p); renderInk(); scheduleInk(); }
    return;
  }
  var s = inkBB({ pts: [p], color: pen.color, w: pen.w });
  inkStrokes.push(s);
  inkCur = s;
  drawing = true; lastP = p;
  drawStroke(s);
}
function onMove(e) {
  if (!drawing || !pen.on) return;
  e.preventDefault();
  var p = pos(e);
  if (pen.erase) {
    var i = hitStroke(p);
    if (i >= 0) { inkPush({ t: 'del', i: i, s: inkStrokes[i] }); inkStrokes.splice(i, 1); renderInk(); scheduleInk(); }
    else if (inkLegacyCv) { eraseLegacySeg(lastP, p); renderInk(); scheduleInk(); }
    lastP = p;
    return;
  }
  var s = inkStrokes[inkStrokes.length - 1];
  if (!s) return;
  var a = lastP || p;
  s.pts.push(p); inkBB(s);
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = s.color; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = s.w;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.quadraticCurveTo(a.x, a.y, (a.x + p.x) / 2, (a.y + p.y) / 2);
  ctx.lineTo(p.x, p.y);
  ctx.stroke();
  lastP = p;
}
function onUp(e) {
  if (!drawing) return;
  drawing = false; lastP = null;
  if (ctx) ctx.globalCompositeOperation = 'source-over';
  if (inkCur) { registerQuickEntry(); inkPush({ t: 'add', s: inkCur, i: Math.max(0, inkStrokes.indexOf(inkCur)) }); inkCur = null; }
  scheduleInk();
}
function syncPenUI() {
  var b = $('#penBar'); if (b) b.classList.toggle('on', pen.on);
  var pbtn = $('#penBtn'); if (pbtn) pbtn.classList.toggle('on', pen.on);
  var ebtn = $('#eraserBtn'); if (ebtn) ebtn.classList.toggle('on', pen.erase);
  var pw = $('#pageWrap'); if (pw) pw.classList.toggle('drawing', pen.on);
  var t = $('#edText');
  if (t) { t.contentEditable = pen.on ? 'false' : 'true'; if (pen.on) t.blur(); }
}
/* ===== ألوان الورق وألوان الحبر ===== */
var PAPER_COLORS = [
  { id: 'auto',  n: 'افتراضي' },
  { id: 'ivory', n: 'أوف وايت', bg: '#FBF8F1', rule: '#E7DCC6', rule2: '#E3C3A8', ink: '#3B3833' },
  { id: 'cream', n: 'كريمي', bg: '#FDF3DF', rule: '#EBD9B8', rule2: '#DFB98F', ink: '#3E3527' },
  { id: 'sand',  n: 'رملي', bg: '#F3E7D2', rule: '#DFCDAE', rule2: '#D2AC84', ink: '#40372A' },
  { id: 'sage',  n: 'مريمي', bg: '#EAF0E2', rule: '#CFDCC2', rule2: '#B7CBA6', ink: '#33402F' },
  { id: 'rose',  n: 'وردي فاتح', bg: '#FBECEC', rule: '#EFD3D3', rule2: '#E2B6B6', ink: '#432F2F' },
  { id: 'sky',   n: 'أزرق فاتح', bg: '#E9F1F8', rule: '#CBDDEB', rule2: '#A9C6DC', ink: '#2C3742' },
  { id: 'mint',  n: 'أخضر فاتح', bg: '#E8F3EC', rule: '#CBE3D3', rule2: '#A9CDB7', ink: '#2B3A31' },
  { id: 'lilac', n: 'بنفسجي فاتح', bg: '#F0EBF7', rule: '#D9CFEA', rule2: '#BFAEDC', ink: '#372F45' },
  { id: 'grey',  n: 'رمادي', bg: '#EDEDEA', rule: '#D3D3CE', rule2: '#B9B9B2', ink: '#33332F' },
  { id: 'lemon', n: 'ليموني', bg: '#FBF6DC', rule: '#E7DDB4', rule2: '#D6C98F', ink: '#3D3722' },
  { id: 'peach', n: 'خوخي', bg: '#FBEDE2', rule: '#F0D5C2', rule2: '#E0B79B', ink: '#432F26' },
  { id: 'night', n: 'ليلي', bg: '#20211F', rule: '#3A3C35', rule2: '#4A4D44', ink: '#EFE7D8', ink2: '#CFC8B8', ink3: '#A9A394', dark: true }
];
var INK_SET = [
  { n: 'أسود', d: '#2B2724', l: '#EFE7D8' },
  { n: 'زيتي', d: '#516549', l: '#BFD3A8' },
  { n: 'بني', d: '#77593B', l: '#D9B48A' },
  { n: 'رمادي مزرق', d: '#54626E', l: '#C0CBD6' },
  { n: 'عنابي', d: '#7A2E3A', l: '#E79AA6' },
  { n: 'أحمر', d: '#A32B2B', l: '#F09A93' },
  { n: 'برتقالي', d: '#9C4E12', l: '#F0B072' },
  { n: 'أزرق', d: '#23557F', l: '#9CC4EA' },
  { n: 'تركواز', d: '#1F6F72', l: '#8FD6D2' },
  { n: 'بنفسجي', d: '#5B3A86', l: '#C3B0E6' },
  { n: 'رمادي', d: '#5A5A56', l: '#C9C9C2' }
];
function paperById(id) {
  for (var i = 0; i < PAPER_COLORS.length; i++) if (PAPER_COLORS[i].id === id) return PAPER_COLORS[i];
  return PAPER_COLORS[0];
}
function inkListFor(dark) {
  var o = [];
  for (var i = 0; i < INK_SET.length; i++) o.push(dark ? INK_SET[i].l : INK_SET[i].d);
  return o;
}
function applyPaperColor(id) {
  var wrap = $('#pageWrap');
  if (!wrap) return;
  var c = paperById(id);
  if (c.id === 'auto') {
    ['--paper', '--rule', '--rule2', '--ink', '--ink2', '--ink3'].forEach(function (k) { wrap.style.removeProperty(k); });
  } else {
    wrap.style.setProperty('--paper', c.bg);
    wrap.style.setProperty('--rule', c.rule);
    wrap.style.setProperty('--rule2', c.rule2);
    wrap.style.setProperty('--ink', c.ink);
    if (c.ink2) wrap.style.setProperty('--ink2', c.ink2); else wrap.style.removeProperty('--ink2');
    if (c.ink3) wrap.style.setProperty('--ink3', c.ink3); else wrap.style.removeProperty('--ink3');
  }
  wrap.setAttribute('data-paper', c.id);
  var cols = inkListFor(!!c.dark), sws = $$('.sw');
  for (var i = 0; i < sws.length; i++) {
    var j = i % cols.length;
    sws[i].dataset.c = cols[j];
    sws[i].style.background = cols[j];
    sws[i].classList.toggle('on', cols[j] === pen.color);
  }
  if (cols.indexOf(pen.color) < 0) { pen.color = cols[0]; }
  for (var k = 0; k < sws.length; k++) sws[k].classList.toggle('on', sws[k].dataset.c === pen.color);
}
function applyPage(id) {
  var wrap = $('#pageWrap');
  wrap.className = 'page p-' + id;
  wrap.style.backgroundImage = (id === 'custom' && customBg) ? 'url("' + customBg + '")' : '';
  var en = ed.entry;
  if (en) { en.page = id; if (en !== quickDraft) save(); }
  applyPaperColor((en && en.paperColor) || (S.settings && S.settings.paperColor) || 'auto');
  setTimeout(function () { sizeInk(true); }, 30);
}
function pageSheet(onPick) {
  var cur = ed.entry ? ed.entry.page : S.settings.pageStyle;
  var curC = (ed.entry && ed.entry.paperColor) || (S.settings && S.settings.paperColor) || 'auto';
  openSheet(
    '<h2>شكل الصفحة</h2><div class="sh-sub">كل ورقة ليها مزاج</div><div class="page-grid" id="pgGrid"></div>' +
    '<div class="pgc-h">لون الورق</div><div class="pgc-row" id="pgcRow"></div>',
    function (sh) {
      var grid = $('#pgGrid', sh);
      PAGES.forEach(function (p) {
        var b = el('button', 'page-opt' + (cur === p.id ? ' on' : ''));
        b.innerHTML = '<span class="page-prev ' + p.pv + '"' + (p.id === 'custom' && customBg ? ' style="background-image:url(' + customBg + ')"' : '') + '></span><span class="nm">' + p.name + '</span>';
        b.addEventListener('click', function () {
          if (p.id === 'custom' && !customBg) { pickCustomBg(); closeSheet(); return; }
          onPick(p.id);
          closeSheet();
        });
        grid.appendChild(b);
      });
      var row = $('#pgcRow', sh);
      PAPER_COLORS.forEach(function (c) {
        var b = el('button', 'pgc' + (curC === c.id ? ' on' : ''));
        b.type = 'button';
        b.title = c.n;
        if (c.id === 'auto') { b.classList.add('pgc-auto'); }
        else { b.style.background = c.bg; b.style.borderColor = c.rule; b.innerHTML = '<i style="background:' + c.ink + '"></i>'; }
        b.addEventListener('click', function () {
          if (ed.entry) { ed.entry.paperColor = c.id; } else { S.settings.paperColor = c.id; save(); }
          applyPaperColor(c.id); save();
          Array.prototype.forEach.call(row.querySelectorAll('.pgc'), function (x) { x.classList.remove('on'); });
          b.classList.add('on');
        });
        row.appendChild(b);
      });
    }
  );
}

/* ===== تنظيف الرسم مع الخاطرة: مفيش بقايا على الجهاز ===== */
function inkEntryAlive(id) {
  if (!id || !S || !S.entries) return false;
  for (var i = 0; i < S.entries.length; i++) if (S.entries[i].id === id) return true;
  return false;
}
function delBlobPrefix(prefix) {
  return idb().then(function (d) {
    return new Promise(function (res) {
      var t = d.transaction('blobs', 'readwrite'), st = t.objectStore('blobs'), q = st.getAllKeys();
      q.onsuccess = function () {
        var ks = q.result || [];
        for (var i = 0; i < ks.length; i++) { if (String(ks[i]).indexOf(prefix) === 0) st.delete(ks[i]); }
      };
      t.oncomplete = res; t.onerror = res;
    });
  }).catch(function () {});
}
function purgeInk(id) {
  if (!id) return;
  delBlob('inkv:' + id);
  delBlob('ink:' + id);
  delBlobPrefix('audio:' + id);
}
var _kSaveInk = saveInk;
saveInk = function (id) {
  var eid = id || inkOwner || (ed.entry && ed.entry.id);
  if (!eid || !inkEntryAlive(eid)) return;
  return _kSaveInk(id);
};
var _kCloseEditor = closeEditor;
closeEditor = function () {
  var en = ed.entry;
  if (en && inkEntryAlive(en.id)) { try { flushInk(); } catch (e) {} }
  if (inkT) { clearTimeout(inkT); inkT = null; }
  inkOwner = null;
  return _kCloseEditor();
};
/* ================= ترتيب العناصر: قائمة واضحة وعلامة صح ================= */
(function(){
  const LABEL={modified:'ترتيب: آخر تعديل',created:'ترتيب: تاريخ الإنشاء',title:'ترتيب: الاسم'};
  function paint(){
    const st=kSetDefaults();const l=document.getElementById('kSortLbl');
    if(l)l.textContent=LABEL[st.noteSort]||LABEL.created;
  }
  window.kSortPaint=paint;
  window.kSortSheet=function(){
    const st=kSetDefaults();
    const row=(kind,val,label,cur)=>{
      const on=cur===val;
      return '<button class="set-row k-sort-opt" data-k="'+kind+'" data-v="'+val+'" type="button" aria-pressed="'+on+'">'
        +'<span class="sr-l">'+label+'</span><span class="sr-r k-sort-check">'+(on?'✓':'')+'</span></button>';
    };
    openSheet(sheetHead('ترتيب العناصر','الترتيب بيتحفظ، ويرجع زي ما اخترته.')+
      '<div class="nf-label k-sort-grp">الخواطر</div>'+
      row('note','modified','آخر تعديل',st.noteSort)+
      row('note','created','تاريخ الإنشاء',st.noteSort)+
      row('note','title','الاسم',st.noteSort)+
      '<div class="area-note k-settings-line">الافتراضي: تاريخ الإنشاء. اختيارك بيتحفظ ويرجع زي ما هو.</div>'+
      '<div class="nf-label k-sort-grp">المجلدات</div>'+
      row('folder','name','الاسم',st.folderSort)+
      row('folder','modified','آخر تعديل',st.folderSort)+
      '<div class="sheet-actions"><button class="btn ghost" id="kSortBack" type="button">رجوع</button></div>',
      function(sh){
        const back=$('#kSortBack',sh);if(back)back.onclick=closeSheet;
        sh.querySelectorAll('.k-sort-opt').forEach(function(b){
          b.onclick=function(){
            const s2=kSetDefaults();
            if(b.dataset.k==='note'){s2.noteSort=b.dataset.v;s2.noteSortChosen=true;}
            else s2.folderSort=b.dataset.v;
            saveNow();
            try{renderEntries();}catch(e){}
            paint();
            try{kSortSheet();}catch(e){}
          };
        });
      });
  };
  window.kMoreMenu=function(){
    openSheet(sheetHead('المزيد','كل حاجة بعيد عن الشاشة الرئيسية، هنا.')+
      '<button class="set-row" id="kMoreSearch" type="button">بحث في الخواطر</button>'+
      '<button class="set-row" id="kMoreWeek" type="button">خواطر الأسبوع</button>'+
      '<button class="set-row" id="kMoreArch" type="button">الأرشيف</button>'+
      '<button class="set-row" id="kMoreList" type="button">شكل القايمة</button>'+
      '<div class="sheet-actions"><button class="btn ghost" id="kMoreBack" type="button">رجوع</button></div>',
      function(sh){
        const b=$('#kMoreBack',sh);if(b)b.onclick=closeSheet;
        $('#kMoreSearch',sh).onclick=function(){closeSheet();kFind();};
        $('#kMoreWeek',sh).onclick=function(){closeSheet();kWeekSheet();};
        $('#kMoreArch',sh).onclick=function(){closeSheet();kArchiveSheet();};
        $('#kMoreList',sh).onclick=function(){closeSheet();kListSheet();};
      });
  };
  function wire(){
    const sb=document.getElementById('kSortBtn');
    if(sb&&!sb.__w){sb.__w=1;sb.onclick=function(){try{kSortSheet();}catch(e){}};}
    const mb=document.getElementById('kMoreBtn');
    if(mb&&!mb.__w){mb.__w=1;mb.onclick=function(){try{kMoreMenu();}catch(e){}};}
    paint();
  }
  const _r=renderEntries;
  renderEntries=function(){const out=_r.apply(this,arguments);try{paint();}catch(e){}return out;};
  wire();
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wire);
  window.addEventListener('load',wire);
})();

/* ============================================================
   تحكم يدوي في الصورة والفيديو جوه الخاطرة
   - إصبعين: تكبير وتصغير حوالين مركز الإصبعين بالظبط.
   - إصبع واحد: سحب، وبعده انزلاق خفيف بيقف لوحده.
   - مقابض الزوايا: بتغيّر حجم الصورة في الورقة (والارتفاع معاها).
   - دبل تاب: ملء الشاشة، والخروج بنفس الحركة.
   - الفيديو: زرار تشغيل/إيقاف صغير، والسحب ما بيوقفش التشغيل.
   - المحفوظ: b.w (العرض) و b.mf (نسبة، زووم، موضع) — جوّه الخاطرة نفسها.
   - التحكم شغال جوه حدود العنصر بس، وسكرول الخاطرة زي ما هو.
   ============================================================ */
(function () {
  var MAXS = 4, MINW = 22, MAXW = 100;
  var PLAY_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>';
  var PAUSE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="5.5" width="3.4" height="13" rx="1" fill="currentColor"/><rect x="13.6" y="5.5" width="3.4" height="13" rx="1" fill="currentColor"/></svg>';

  function mf(b) {
    if (!b.mf || typeof b.mf !== 'object') b.mf = {};
    var m = b.mf;
    m.asp = (+m.asp > 0.05 && +m.asp < 20) ? +m.asp : 4 / 3;
    m.s = Math.min(MAXS, Math.max(1, +m.s || 1));
    m.tx = +m.tx || 0;
    m.ty = +m.ty || 0;
    return m;
  }
  function clampTf(m) {
    m.s = Math.min(MAXS, Math.max(1, m.s));
    if (m.s < 1.005) { m.s = 1; m.tx = 0; m.ty = 0; return; }
    var mx = (m.s - 1) / 2;
    m.tx = Math.min(mx, Math.max(-mx, m.tx));
    m.ty = Math.min(mx, Math.max(-mx, m.ty));
  }
  function paint(fr, media, m) {
    if (!media) return;
    media.style.transform = 'translate(' + (m.tx * 100).toFixed(3) + '%,' + (m.ty * 100).toFixed(3) + '%) scale(' + m.s.toFixed(3) + ')';
    var z = m.s > 1.01;
    if (fr.__z !== z) { fr.__z = z; fr.classList.toggle('kmf-zoomed', z); }
  }
  function align(fr, b) {
    fr.style.marginLeft = b.al === 'left' ? '0' : 'auto';
    fr.style.marginRight = b.al === 'right' ? '0' : 'auto';
  }
  function fit(fr, b) {
    var m = mf(b);
    var pct = Math.min(MAXW, Math.max(MINW, +b.w || 78));
    fr.style.width = pct + '%';
    var host = fr.parentElement;
    var cw = host ? host.clientWidth : 0;
    if (!cw) return;
    var w = cw * pct / 100, maxH = (window.innerHeight || 800) * 0.66;
    if (w / m.asp > maxH) fr.style.width = Math.round(maxH * m.asp) + 'px';
  }

  /* ---------- ملء الشاشة ---------- */
  var fsBox = null, fsHost = null;
  function onKey(e) { if (e.key === 'Escape') closeFs(); }
  function closeFs(hard) {
    var box = fsBox;
    if (!box) return;
    fsBox = null;
    document.removeEventListener('keydown', onKey);
    document.body.classList.remove('kmf-fsopen');
    var fr = box.querySelector('.kmf-fs-frame');
    var host = fsHost; fsHost = null;
    function back() {
      if (fr && host && host.parent) {
        fr.classList.remove('kmf-fs-frame');
        fr.style.width = host.w || '';
        fr.style.height = '';
        try {
          var nxt = (host.next && host.next.parentNode === host.parent) ? host.next : null;
          host.parent.insertBefore(fr, nxt);
        } catch (e) { try { host.parent.appendChild(fr); } catch (e2) {} }
      }
      if (box.parentNode) box.parentNode.removeChild(box);
    }
    if (hard) { back(); return; }
    box.classList.remove('on');
    setTimeout(back, 200);
  }
  function openFs(fr, b) {
    if (fsBox) return;
    var m = mf(b);
    var box = el('div', 'kmf-fs');
    var stage = el('div', 'kmf-fs-stage');
    var x = el('button', 'kmf-fsx', '×');
    x.type = 'button'; x.setAttribute('aria-label', 'رجوع');
    box.appendChild(stage); box.appendChild(x);
    document.body.appendChild(box);
    fsHost = { parent: fr.parentNode, next: fr.nextSibling, w: fr.style.width, h: fr.style.height };
    fsBox = box;
    stage.appendChild(fr);
    fr.classList.add('kmf-fs-frame');
    var vw = Math.max(180, window.innerWidth * 0.94), vh = Math.max(180, window.innerHeight * 0.8);
    var w = Math.min(vw, vh * m.asp);
    fr.style.width = Math.round(w) + 'px';
    fr.style.height = Math.round(w / m.asp) + 'px';
    requestAnimationFrame(function () { box.classList.add('on'); });
    x.addEventListener('click', function (e) { e.stopPropagation(); closeFs(); });
    box.addEventListener('click', function (e) { if (e.target === box || e.target === stage) closeFs(); });
    document.addEventListener('keydown', onKey);
    document.body.classList.add('kmf-fsopen');
  }
  function toggleFs(fr, b) { if (fsBox) closeFs(); else openFs(fr, b); }

  /* ---------- الإيماءات ---------- */
  function bind(fr, media, b, card, isVid) {
    var m = mf(b), pts = new Map(), mode = '', st = null, endAt = 0, drag = null;
    var lastTap = 0, tapT = 0, moved = 0, raf = 0, vx = 0, vy = 0, lastMove = 0, saveT = 0, hid = 0;

    function rect() { return fr.getBoundingClientRect(); }
    function arr() { return Array.from(pts.values()); }
    function mid(a) { var x = 0, y = 0; a.forEach(function (q) { x += q.x; y += q.y; }); return { x: x / a.length, y: y / a.length }; }
    function dist(a) { return a.length < 2 ? 1 : (Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1); }
    function wake() {
      fr.classList.add('kmf-on');
      if (card) card.classList.add('kmf-on');
      clearTimeout(hid);
    }
    function hideTools() {
      fr.classList.remove('kmf-on');
      if (card) card.classList.remove('kmf-on');
      clearTimeout(hid);
    }
    function rest(ms) {
      clearTimeout(hid);
      hid = setTimeout(function () {
        fr.classList.remove('kmf-on');
        if (card) card.classList.remove('kmf-on');
      }, ms || 2600);
    }
    function later() {
      clearTimeout(saveT);
      saveT = setTimeout(function () {
        try { if (b && b.__persist) b.__persist(); else save(); } catch (e) {}
      }, 320);
    }
    function stopFly() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }

    function nudge() {
      if (!fr.isConnected || fr.querySelector('.kmf-nudge')) return;
      var n = el('span', 'kmf-nudge', 'كبّر بإصبعين وبعد كده اسحب');
      fr.appendChild(n);
      setTimeout(function () { if (n.parentNode) n.parentNode.removeChild(n); }, 1800);
    }

    function fly() {
      stopFly();
      var lx = performance.now();
      function step(t) {
        var dt = Math.min(34, Math.max(1, t - lx)); lx = t;
        var ox = m.tx, oy = m.ty;
        m.tx += vx * dt; m.ty += vy * dt;
        clampTf(m); paint(fr, media, m);
        if (Math.abs(m.tx - ox) < 1e-9) vx = 0;
        if (Math.abs(m.ty - oy) < 1e-9) vy = 0;
        var k = Math.pow(0.945, dt / 16.7);
        vx *= k; vy *= k;
        if (Math.hypot(vx, vy) < 2e-5) { raf = 0; later(); return; }
        raf = requestAnimationFrame(step);
      }
      raf = requestAnimationFrame(step);
    }

    fr.addEventListener('pointerdown', function (e) {
      if (e.target.closest && e.target.closest('.kmf-h, .kmf-play')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      stopFly();
      try { fr.setPointerCapture(e.pointerId); } catch (er) {}
      /* لو الإصبع الأساسي بدأ من جديد، ننضّف أي إصبع قديم عالق (لمسة اتلغت بره العنصر) */
      /* إصبعين مسجّلين قبل ما نضيف الجديد = بقايا إيماءة قديمة، نبدأ نضيف */
      if (pts.size >= 2) pts.clear();
      if (e.isPrimary || !pts.size) pts.clear();
      var nowT = Date.now();
      pts.forEach(function (v, k) { if (nowT - (v.t || 0) > 200) pts.delete(k); });
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY, t: nowT });
      hideTools();
      var a = arr(), r = rect();
      if (a.length === 1) {
        mode = 'pan'; moved = 0; tapT = Date.now(); lastMove = tapT; vx = vy = 0;
        drag = [e.pointerId, e.clientX, e.clientY];
        st = { x: e.clientX, y: e.clientY, tx: m.tx, ty: m.ty, W: Math.max(1, r.width), H: Math.max(1, r.height) };
      } else if (a.length === 2) {
        mode = 'pinch';
        drag = null;
        var mp = mid(a);
        st = {
          d0: dist(a), s0: m.s, W: Math.max(1, r.width), H: Math.max(1, r.height),
          cx: r.left + r.width / 2, cy: r.top + r.height / 2
        };
        st.ax = ((mp.x - st.cx) - m.tx * st.W) / m.s;
        st.ay = ((mp.y - st.cy) - m.ty * st.H) / m.s;
      }
      if (e.cancelable) e.preventDefault();
    }, { passive: false });

    fr.addEventListener('pointermove', function (e) {
      if (!pts.has(e.pointerId)) {
        /* لو الحركة وصلت من غير down (حصل في WebView)، نكمّل بالسحب الحالي */
        if (drag && drag[0] === e.pointerId) pts.set(e.pointerId, { x: drag[1], y: drag[2] });
        else return;
      }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      var a = arr();
      if (mode === 'pan' && a.length === 1) {
        var dx = a[0].x - st.x, dy = a[0].y - st.y;
        moved = Math.max(moved, Math.hypot(dx, dy));
        var now = performance.now(), dt = Math.max(8, now - lastMove); lastMove = now;
        var nx = st.tx + dx / st.W, ny = st.ty + dy / st.H;
        vx = (nx - m.tx) / dt; vy = (ny - m.ty) / dt;
        m.tx = nx; m.ty = ny;
        clampTf(m); paint(fr, media, m);
      } else if (mode === 'pinch' && a.length >= 2) {
        var s1 = Math.min(MAXS, Math.max(1, st.s0 * (dist(a) / st.d0)));
        var mp2 = mid(a);
        m.s = s1;
        m.tx = ((mp2.x - st.cx) - st.ax * s1) / st.W;
        m.ty = ((mp2.y - st.cy) - st.ay * s1) / st.H;
        clampTf(m); paint(fr, media, m);
        moved = 999;
      }
      if (e.cancelable) e.preventDefault();
    }, { passive: false });

    function end(e) {
      if (!pts.has(e.pointerId)) { if (e.isPrimary) pts.clear(); return; }
      pts.delete(e.pointerId);
      if (e.isPrimary) pts.clear();
      try { fr.releasePointerCapture(e.pointerId); } catch (er) {}
      var a = arr();
      if (a.length === 1) {
        var r = rect();
        mode = 'pan'; vx = vy = 0;
        st = { x: a[0].x, y: a[0].y, tx: m.tx, ty: m.ty, W: Math.max(1, r.width), H: Math.max(1, r.height) };
        return;
      }
      if (a.length) return;
      if (mode === 'pinch') { clampTf(m); paint(fr, media, m); later(); }
      else if (mode === 'pan') {
        if (m.s <= 1.01 && moved > 14) nudge();
        if (m.s > 1.01 && Math.hypot(vx, vy) > 0.00035 && moved < 400) fly();
        else later();
        var tap = moved < 9 && (Date.now() - tapT) < 300;
        if (tap) {
          var now2 = Date.now();
          if (now2 - lastTap < 340) { lastTap = 0; toggleFs(fr, b); }
          else { lastTap = now2; wake(); rest(); }
        }
      }
      mode = '';
      if (!pts.size) endAt = Date.now();
      /* نحفظ فورًا بعد ما الإصبع يترفع، عشان الزووم/الموضع ما يضيعوش */
      try { if (b && b.__persist) b.__persist(); } catch (er) {}
      rest();
    }
    fr.addEventListener('pointerup', end);
    fr.addEventListener('pointercancel', end);
    /* جوّه contenteditable المتصفح بيحاول يبدأ تحديد نص/سكرول ويلغي المؤشر،
       فبنمسك لمس الإطار نفسه ونمنع الافتراضي */
    fr.addEventListener('touchmove', function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false });
    window.addEventListener('pointerup', function (e) { if (pts.has(e.pointerId)) end(e); });
    window.addEventListener('pointercancel', function (e) { if (pts.has(e.pointerId)) end(e); });

    /* مقابض الزوايا: تحجيم الصورة نفسها */
    ['nw', 'ne', 'sw', 'se'].forEach(function (c) {
      var h = el('i', 'kmf-h kmf-' + c);
      h.setAttribute('aria-hidden', 'true');
      fr.appendChild(h);
      h.addEventListener('pointerdown', function (e) {
        e.stopPropagation();
        if (e.cancelable) e.preventDefault();
        if (fr.classList.contains('kmf-fs-frame')) return;
        stopFly(); wake();
        try { h.setPointerCapture(e.pointerId); } catch (er) {}
        var host = fr.parentElement;
        var start = { x: e.clientX, w: Math.min(MAXW, Math.max(MINW, +b.w || 78)), cw: Math.max(1, host ? host.clientWidth : fr.getBoundingClientRect().width) };
        var dir = (c === 'ne' || c === 'se') ? 1 : -1;
        function mv(ev) {
          var w = start.w + ((ev.clientX - start.x) * dir / start.cw) * 100;
          b.w = Math.round(Math.min(MAXW, Math.max(MINW, w)));
          fit(fr, b);
        }
        function up(ev) {
          h.removeEventListener('pointermove', mv);
          h.removeEventListener('pointerup', up);
          h.removeEventListener('pointercancel', up);
          try { h.releasePointerCapture(ev.pointerId); } catch (er) {}
          fit(fr, b); later(); rest();
        }
        h.addEventListener('pointermove', mv);
        h.addEventListener('pointerup', up);
        h.addEventListener('pointercancel', up);
      });
    });

    /* الفيديو: زرار تشغيل/إيقاف صغير */
    if (isVid) {
      var pb = el('button', 'kmf-play');
      pb.type = 'button';
      pb.innerHTML = PLAY_SVG;
      pb.setAttribute('aria-label', 'تشغيل');
      fr.appendChild(pb);
      var sync = function () {
        var playing = !media.paused && !media.ended;
        pb.innerHTML = playing ? PAUSE_SVG : PLAY_SVG;
        pb.classList.toggle('on', playing);
        pb.setAttribute('aria-label', playing ? 'إيقاف' : 'تشغيل');
      };
      pb.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      pb.addEventListener('click', function (e) {
        e.stopPropagation();
        if (media.paused) { var pr = media.play(); if (pr && pr.catch) pr.catch(function () {}); }
        else media.pause();
      });
      ['play', 'pause', 'ended'].forEach(function (k) { media.addEventListener(k, sync); });
      sync();
    }

    return { m: m, later: later };
  }

  /* ---------- كتلة الصورة/الفيديو ---------- */
  function mediaBlock(b, idx) {
    var card = el('div', 'eb-page has-media kmf-card');
    card.style.textAlign = b.al || 'center';
    card.__blk = b;
    var m = mf(b);
    var isVid = b.kind === 'video' || /^video\//.test(b.mime || '');
    var fr = el('div', 'kmf');
    fr.style.aspectRatio = String(m.asp);
    align(fr, b);
    card.appendChild(fr);

    var tools = el('div', 'eb-tools kmf-tools');
    /* compactTools: سطر واحد هادي بدل زحمة أزرار */
    var chips = [];
    function setW(v) {
      b.w = v;
      fit(fr, b);
      chips.forEach(function (c) { c.classList.toggle('on', +c.getAttribute('data-w') === v); });
      try { save(); } catch (e) {}
    }
    if (!isVid) {
      var adjust = el('button', 'chip', 'تعديل الصورة');
      adjust.type = 'button';
      adjust.addEventListener('click', function (e) { e.stopPropagation(); photoBlockSheet(b); });
      tools.appendChild(adjust);
    }
    /* مقاسات جاهزة للفيديو بس؛ الصورة بتتحجّم من مقابض الزوايا أو من شيت التعديل */
    (isVid ? [['صغير', 55], ['وسط', 78], ['كبير', 100]] : []).forEach(function (p) {
      var btn = el('button', 'eb-sz' + ((Math.min(MAXW, Math.max(MINW, +b.w || 78))) === p[1] ? ' on' : ''), p[0]);
      btn.type = 'button';
      btn.setAttribute('data-w', p[1]);
      btn.addEventListener('click', function (e) { e.stopPropagation(); setW(p[1]); });
      chips.push(btn);
      tools.appendChild(btn);
    });
    [].forEach(function (p) {
      var btn = el('button', 'eb-sz eb-al' + ((b.al || 'center') === p[1] ? ' on' : ''), p[0]);
      btn.type = 'button';
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        b.al = p[1];
        card.style.textAlign = p[1];
        align(fr, b);
        Array.prototype.forEach.call(tools.querySelectorAll('.eb-al'), function (x) { x.classList.remove('on'); });
        btn.classList.add('on');
        try { save(); } catch (er) {}
      });
      tools.appendChild(btn);
    });
    var capBtn = el('button', 'eb-sz', b.cap ? 'العنوان ✓' : 'عنوان');
    capBtn.type = 'button';
    capBtn.addEventListener('click', function (e) { e.stopPropagation(); openCapSheet(); });
    tools.appendChild(capBtn);
    tools.appendChild(moveBtn(idx, -1));
    tools.appendChild(moveBtn(idx, 1));
    tools.appendChild(removeBtn(idx, isVid ? 'الفيديو' : 'الصورة'));
    card.appendChild(tools);

    function paintCap() {
      var old = fr.querySelector('.kmf-cap');
      if (old) old.parentNode.removeChild(old);
      if (!b.cap) return;
      var cap = el('span', 'kmf-cap', esc(b.cap));
      cap.setAttribute('role', 'button');
      cap.setAttribute('aria-label', 'تعديل عنوان الصورة');
      fr.appendChild(cap);
    }
    function openCapSheet() {
      openSheet(sheetHead('عنوان تحت الصورة', 'بيظهر تحت الصورة في الخاطرة وعلى كارت الخاطرة.') +
        '<input class="sheet-ta" id="capTxt" type="text" dir="auto" maxlength="120" autocomplete="off" placeholder="اكتب عنوان قصير…">' +
        '<div class="sheet-actions"><button class="btn" id="capSave" type="button">احفظ</button>' +
        '<button class="btn ghost" id="capCancel" type="button">إلغاء</button></div>' +
        (b.cap ? '<button class="t-quiet" id="capDel" type="button">شيل العنوان</button>' : ''),
        function (sh) {
          var inp = $('#capTxt', sh);
          inp.value = b.cap || '';
          setTimeout(function () { try { inp.focus(); } catch (e) {} }, 140);
          $('#capCancel', sh).onclick = closeSheet;
          $('#capSave', sh).onclick = function () {
            var v = inp.value.trim();
            if (v) b.cap = v; else delete b.cap;
            try { save(); } catch (e) {}
            closeSheet(); renderFlow();
            try { renderEntries(); } catch (e) {}
          };
          var del = $('#capDel', sh);
          if (del) del.onclick = function () {
            delete b.cap;
            try { save(); } catch (e) {}
            closeSheet(); renderFlow();
            try { renderEntries(); } catch (e) {}
          };
        });
    }
    paintCap();

    getBlob(b.key).then(function (blob) {
      if (!blob) {
        var msg = isVid
          ? (b.missing === 'video' ? 'الفيديو مش جوه النسخة المستوردة — النسخة دي اتصدّرت من غير فيديوهات.' : 'الفيديو مش موجود على الجهاز.')
          : 'المرفق مش متاح على الجهاز.';
        if (fr.parentNode) fr.parentNode.removeChild(fr);
        card.insertBefore(el('div', 'area-note', msg), card.firstChild);
        var t0 = el('div', 'eb-tools');
        t0.appendChild(removeBtn(idx, isVid ? 'الفيديو' : 'الصورة'));
        card.appendChild(t0);
        return null;
      }
      if (isVid) return blob;
      return photoLoad(blob).then(function (im) {
        if (!card.isConnected) return null;
        var c = el('canvas', 'kmf-media');
        c.setAttribute('role', 'img');
        c.setAttribute('aria-label', 'صورة الخاطرة');
        photoDraw(c, im, photoEditState(b.crop), 1600);
        if (c.width && c.height) {
          var asp = c.width / c.height;
          if (Math.abs(asp - m.asp) > 0.01) { m.asp = asp; fr.style.aspectRatio = String(asp); }
        }
        return c;
      });
    }).then(function (media) {
      if (!media || !card.isConnected) return;
      var isVideoEl = /^video\//.test(media.type || '');
      var node;
      if (isVideoEl) {
        node = document.createElement('video');
        node.playsInline = true;
        node.setAttribute('playsinline', '');
        node.setAttribute('webkit-playsinline', '');
        node.preload = 'metadata';
        node.loop = false;
        node.src = URL.createObjectURL(media);
        node.addEventListener('loadedmetadata', function () {
          if (node.videoWidth && node.videoHeight) {
            var asp = node.videoWidth / node.videoHeight;
            m.asp = asp; fr.style.aspectRatio = String(asp);
            if (!b.dur && node.duration && isFinite(node.duration)) b.dur = Math.round(node.duration);
          }
          fit(fr, b);
        });
      } else {
        node = media;
      }
      node.classList.add('kmf-media');
      fr.appendChild(node);
      if (isVideoEl && b.dur) { try { card.insertBefore(el('span', 'eb-dur', vidDurLabel(b.dur)), tools); } catch (e) {} }
      fit(fr, b);
      paint(fr, node, m);
      bind(fr, node, b, card, isVideoEl);
    }).catch(function () {
      if (card.isConnected && !fr.firstChild) fr.appendChild(el('div', 'area-note', 'الصورة مش متاحة على الجهاز.'));
    });

    requestAnimationFrame(function () { if (card.isConnected) fit(fr, b); });
    return card;
  }

  /* ---------- التركيب على رسم الكتل ---------- */
  window.__kmfBind = bind;
  window.__kmfMf = mf;
  window.__kmfPaint = paint;

  /* صورة جوّه الكلام: نفس الإيماءات (زووم/سحب/مقابض) لكن في إطار داخل السطر */
  window.__kmfInlineWrap = function (im, host) {
    if (!im || im.__wrapped) return;
    im.__wrapped = true;
    var parent = im.parentNode;
    if (!parent) return;
    var fr = (parent.classList && parent.classList.contains('kif')) ? parent : null;
    if (!fr) {
      fr = el('span', 'kif');
      fr.setAttribute('contenteditable', 'false');
      try { parent.insertBefore(fr, im); } catch (e) { return; }
      fr.appendChild(im);
    }
    im.classList.add('kif-img');
    im.setAttribute('draggable', 'false');
    var w = +(fr.getAttribute('data-w') || im.getAttribute('data-w') || 45) || 45;
    var st0 = { asp: 4 / 3, s: 1, tx: 0, ty: 0 };
    try { var raw = fr.getAttribute('data-mf'); if (raw) st0 = JSON.parse(raw); } catch (e) {}
    var pseudo = {
      w: w, mf: st0,
      __persist: function () {
        fr.setAttribute('data-w', String(Math.round(pseudo.w)));
        fr.setAttribute('data-mf', JSON.stringify(pseudo.mf));
        im.setAttribute('data-w', String(Math.round(pseudo.w)));
        try { if (host && host.dispatchEvent) host.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
        try { flushSave(); } catch (e) {}
      }
    };
    fr.style.width = Math.round(w) + '%';
    fr.style.aspectRatio = String(st0.asp);
    if (im.complete && im.naturalWidth) {
      st0.asp = im.naturalWidth / im.naturalHeight;
      fr.style.aspectRatio = String(st0.asp);
    } else {
      im.addEventListener('load', function () {
        if (im.naturalWidth) { st0.asp = im.naturalWidth / im.naturalHeight; fr.style.aspectRatio = String(st0.asp); }
      });
    }
    paint(fr, im, mf(pseudo));
    bind(fr, im, pseudo, null, false);
  };

  var _bn = blockNode;
  blockNode = function (b, idx) {
    try {
      if (b && b.t === 'page' && (b.kind === 'photo' || b.kind === 'video')) return mediaBlock(b, idx);
    } catch (e) {}
    return _bn.apply(this, arguments);
  };

  var _rf = renderFlow;
  renderFlow = function () {
    if (fsBox) closeFs(true);
    return _rf.apply(this, arguments);
  };
  var _ce = closeEditor;
  closeEditor = function () {
    try { if (fsBox) closeFs(true); } catch (e) {}
    return _ce.apply(this, arguments);
  };

  window.addEventListener('resize', function () {
    Array.prototype.forEach.call(document.querySelectorAll('.kmf-card .kmf'), function (fr) {
      var card = fr.closest('.kmf-card');
      var b = card && card.__blk;
      if (b && !fr.classList.contains('kmf-fs-frame')) fit(fr, b);
    });
  });
})();
/* ============================================================
   غلاف الخاطرة في الكارت
   - الكارت بيوري شوية من نص الخاطرة (تحت العنوان).
   - لو فيها صورة: أول صورة تبقى الغلاف فوق النص، بنسبة ثابتة وقص نضيف.
   - لو فيها أكتر من صورة: اللي تختارها من «اختيار صورة الغلاف» هي اللي تظهر.
   - لو فيها فيديو بس: إطار من أول المقطع + علامة تشغيل واضحة.
   - مفيش صورة؟ الكارت نص بس زي ما كان.
   ============================================================ */
(function () {
  function inlinePhotos(en) {
    var out = [];
    try {
      var html = String(en.html || '');
      (entryBlocks(en) || []).forEach(function (b) { if (b && b.t === 'text' && b.v) html += b.v; });
      if (!html) return out;
      var d = document.createElement('template');
      d.innerHTML = html;
      Array.prototype.forEach.call(d.content.querySelectorAll('img.eb-inline[data-key]'), function (im) {
        out.push({ key: im.getAttribute('data-key'), kind: 'photo', mime: 'image/png', w: 100, al: 'center', crop: im.getAttribute('data-crop'), __inline: true });
      });
    } catch (e) {}
    return out;
  }
  function mediaBlocks(en) {
    try {
      return (entryBlocks(en) || []).filter(function (b) {
        return b && b.t === 'page' && (b.kind === 'photo' || b.kind === 'video');
      }).concat(inlinePhotos(en));
    } catch (e) { return []; }
  }
  function coverOf(en) {
    var ms = mediaBlocks(en);
    if (!ms.length) return null;
    if (en.cover) {
      for (var i = 0; i < ms.length; i++) if (ms[i].key === en.cover) return ms[i];
    }
    return ms[0];
  }
  function isVidBlock(b) { return !!b && (b.kind === 'video' || /^video\//.test(b.mime || '')); }
  function vidBadge() {
    var s = el('span', 'ec-vbadge');
    s.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6.5v11l9-5.5z" fill="currentColor"/></svg>';
    return s;
  }
  function frameOf(blob, b, maxW, cb) {
    /* صورة: بنرسمها بالقص اللي المستخدم عمله. فيديو: لقطة من أوله. */
    if (isVidBlock(b) || (blob && (blob.type || '').indexOf('video') === 0)) {
      try {
        pdfVideoFrame(blob, function (cv) { cb(cv || null); });
      } catch (e) { cb(null); }
      return;
    }
    photoLoad(blob).then(function (im) {
      var c = document.createElement('canvas');
      photoDraw(c, im, photoEditState(b.crop), maxW || 480);
      cb(c);
    }).catch(function () { cb(null); });
  }

  function paint() {
    var list = document.getElementById('entriesList');
    if (!list) return;
    var cards = list.querySelectorAll('.lib-card[data-id]');
    Array.prototype.forEach.call(cards, function (card) {
      var en = S.entries.find(function (x) { return x.id === card.dataset.id; });
      if (!en) return;
      var b = coverOf(en);
      var cov = card.querySelector('.ec-cover');
      if (!b) {
        if (cov) cov.parentNode.removeChild(cov);
        card.classList.remove('has-cover');
        card.__covKey = '';
        return;
      }
      if (card.__covKey === b.key && cov) return;
      card.__covKey = b.key;
      if (!cov) {
        cov = el('div', 'ec-cover');
        card.insertBefore(cov, card.firstChild);
        card.classList.add('has-cover');
      }
      cov.innerHTML = '';
      cov.classList.toggle('is-video', isVidBlock(b));
      if (b.cap) cov.appendChild(el('span', 'ec-cap', esc(b.cap)));
      var key = b.key;
      getBlob(key).then(function (blob) {
        if (!blob) return;
        frameOf(blob, b, 480, function (cv) {
          if (!cov.isConnected || card.__covKey !== key) return;
          if (cv) cov.appendChild(cv);
          else cov.classList.add('no-frame');
          if (isVidBlock(b)) cov.appendChild(vidBadge());
        });
      }).catch(function () {});
    });
  }

  /* شيت اختيار الغلاف */
  window.kHasMedia = function (en) { return mediaBlocks(en).length > 0; };
  window.kCoverSheet = function (id) {
    var en = S.entries.find(function (x) { return x.id === id; });
    if (!en) return;
    var ms = mediaBlocks(en);
    if (!ms.length) { toast('مفيش صور في الخاطرة'); return; }
    var cur = coverOf(en);
    openSheet(sheetHead('صورة الغلاف', 'اختار الصورة اللي تظهر على الكارت.') +
      '<div class="ec-coverpick" id="kCoverRow"></div>' +
      '<div class="sheet-actions"><button class="btn ghost" id="kCoverBack" type="button">رجوع</button></div>',
      function (sh) {
        var back = $('#kCoverBack', sh); if (back) back.onclick = closeSheet;
        var row = $('#kCoverRow', sh);
        ms.forEach(function (b) {
          var on = cur && b.key === cur.key;
          var btn = el('button', 'ec-cp' + (on ? ' on' : ''));
          btn.type = 'button';
          btn.setAttribute('aria-label', on ? 'الغلاف الحالي' : 'اختر الصورة دي غلاف');
          if (on) {
            var v = el('span', 'ec-cp-v', '✓');
            btn.appendChild(v);
          }
          row.appendChild(btn);
          var key = b.key;
          getBlob(key).then(function (blob) {
            if (!blob || !btn.isConnected) return;
            frameOf(blob, b, 260, function (cv) {
              if (!cv || !btn.isConnected) return;
              btn.insertBefore(cv, btn.firstChild);
              if (isVidBlock(b)) btn.appendChild(vidBadge());
            });
          }).catch(function () {});
          btn.onclick = function () {
            en.cover = key;
            if (!saveNow()) { toast('مش قادر يحفظ الاختيار'); return; }
            closeSheet();
            try { renderEntries(); } catch (e) {}
          };
        });
      });
  };

  var _re = renderEntries;
  renderEntries = function () {
    var out = _re.apply(this, arguments);
    try { paint(); } catch (e) {}
    return out;
  };
  if (document.readyState !== 'loading') { try { paint(); } catch (e) {} }
})();
/* ============================================================
   غلاف المجلد
   - من قائمة المجلد (⋯): «غلاف المجلد».
   - صورة من الجهاز، أو أول صورة من خاطرة جواه، أو من غير صورة (شكل المجلد زي ما هو).
   - الاختيار بيتحفظ مع المجلد، والغلاف بيبان على كارت المجلد بنفس نسبة كروت الخواطر.
   ============================================================ */
(function () {
  function mediaOf(en) {
    try {
      return (entryBlocks(en) || []).filter(function (b) {
        return b && b.t === 'page' && (b.kind === 'photo' || b.kind === 'video');
      });
    } catch (e) { return []; }
  }
  function firstInFolder(fid) {
    var list = (S.entries || []).filter(function (e) { return e.folderId === fid && !e.trashed; })
      .sort(function (a, b) { return (b.updated || 0) - (a.updated || 0); });
    for (var i = 0; i < list.length; i++) {
      var ms = mediaOf(list[i]);
      if (ms.length) return ms[0];
    }
    return null;
  }
  function coverKey(f) { return 'fcover:' + f.id; }

  function drawInto(host, blob, b, maxW, done) {
    if (!blob) { if (done) done(false); return; }
    var isVid = (blob.type || '').indexOf('video') === 0 || (b && b.kind === 'video');
    if (isVid) {
      try {
        pdfVideoFrame(blob, function (cv) {
          if (cv && host.isConnected) { host.appendChild(cv); if (done) done(true); }
          else if (done) done(false);
        });
      } catch (e) { if (done) done(false); }
      return;
    }
    photoLoad(blob).then(function (im) {
      if (!host.isConnected) return;
      var c = document.createElement('canvas');
      photoDraw(c, im, photoEditState(b && b.crop), maxW || 420);
      host.appendChild(c);
      if (done) done(true);
    }).catch(function () { if (done) done(false); });
  }

  function paintFolderCover(card, f) {
    var cov = card.querySelector('.nf-cover');
    var src = null;
    if (f.cover && f.cover.t === 'img') src = { key: coverKey(f), b: null };
    else if (f.cover && f.cover.t === 'note') {
      var b = firstInFolder(f.id);
      if (b) src = { key: b.key, b: b };
    }
    var sig = src ? src.key : '';
    if (card.__nfSig === sig) return;
    card.__nfSig = sig;
    if (!src) {
      if (cov) cov.parentNode.removeChild(cov);
      card.classList.remove('has-cover');
      return;
    }
    if (!cov) {
      cov = el('span', 'nf-cover');
      card.insertBefore(cov, card.firstChild);
      card.classList.add('has-cover');
    }
    cov.innerHTML = '';
    getBlob(src.key).then(function (blob) {
      if (!blob || !cov.isConnected || card.__nfSig !== sig) return;
      drawInto(cov, blob, src.b, 420, function (ok) { if (!ok) cov.classList.add('no-frame'); });
    }).catch(function () {});
  }

  function dots() {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true"><circle cx="5" cy="12" r="1.4"></circle><circle cx="12" cy="12" r="1.4"></circle><circle cx="19" cy="12" r="1.4"></circle></svg>';
  }

  window.kFolderDecorate = function (card, f) {
    try { paintFolderCover(card, f); } catch (e) {}
    if (card.querySelector('.nf-more')) return;
    var more = el('span', 'nf-more', dots());
    more.setAttribute('role', 'button');
    more.setAttribute('aria-label', 'خيارات المجلد');
    more.tabIndex = 0;
    function open(ev) {
      if (ev) { ev.preventDefault(); ev.stopPropagation(); }
      try { window.kFolderMenu(f); } catch (e) {}
    }
    more.addEventListener('click', open);
    more.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ') open(ev);
    });
    card.appendChild(more);
  };

  window.kFolderMenu = function (f) {
    var has = !!(f.cover && (f.cover.t === 'img' || f.cover.t === 'note'));
    openSheet(sheetHead(f.name, 'خيارات المجلد.') +
      '<button class="set-row" id="kFgCover" type="button">غلاف المجلد</button>' +
      '<button class="set-row" id="kFgStyle" type="button">الشكل واللون</button>' +
      '<button class="set-row" id="kFgEdit" type="button">تعديل الاسم واللون</button>' +
      '<div class="sheet-actions"><button class="btn ghost" id="kFgBack" type="button">رجوع</button></div>',
      function (sh) {
        $('#kFgBack', sh).onclick = closeSheet;
        $('#kFgCover', sh).onclick = function () { closeSheet(); try { window.kFolderCoverSheet(f.id); } catch (e) {} };
        const st = $('#kFgStyle', sh);
        if (st) st.onclick = function () { closeSheet(); try { window.kFolderStyleSheet(f.id); } catch (e) {} };
        $('#kFgEdit', sh).onclick = function () {
          closeSheet();
          if (typeof window.__kFolderForm === 'function') window.__kFolderForm(f);
        };
      });
  };

  window.kFolderCoverSheet = function (fid) {
    var f = noteFolders().find(function (x) { return x.id === fid; });
    if (!f) return;
    var cur = f.cover && (f.cover.t === 'img' || f.cover.t === 'note') ? f.cover.t : '';
    var row = function (kind, label, sub, on) {
      return '<button class="set-row k-fc-opt" data-k="' + kind + '" type="button" aria-pressed="' + !!on + '">' +
        '<span class="sr-l">' + label + (sub ? '<i class="k-fc-sub">' + sub + '</i>' : '') + '</span>' +
        '<span class="sr-r k-sort-check">' + (on ? '✓' : '') + '</span></button>';
    };
    openSheet(sheetHead('غلاف المجلد', 'الغلاف بيبان على كارت المجلد.') +
      row('img', 'صورة من الجهاز', '', cur === 'img') +
      row('note', 'أول صورة من خاطرة جواه', '', cur === 'note') +
      row('none', 'من غير صورة', 'شكل المجلد زي ما هو', !cur) +
      '<div class="sheet-actions"><button class="btn ghost" id="kFcBack" type="button">رجوع</button></div>',
      function (sh) {
        $('#kFcBack', sh).onclick = closeSheet;
        var inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = 'image/*';
        inp.style.display = 'none';
        document.body.appendChild(inp);
        inp.addEventListener('change', function () {
          var file = inp.files && inp.files[0];
          inp.remove();
          if (!file) return;
          var key = coverKey(f);
          putBlob(key, new Blob([file], { type: file.type || 'image/jpeg' })).then(function () {
            f.cover = { t: 'img' };
            if (!saveNow()) { toast('مش قادر يحفظ الغلاف'); return; }
            closeSheet();
            try { renderEntries(); } catch (e) {}
            toast('غلاف المجلد اتغير');
          }).catch(function () { toast('مش عارف يحفظ الصورة'); });
        });
        sh.querySelectorAll('.k-fc-opt').forEach(function (btn) {
          btn.onclick = function () {
            var k = btn.dataset.k;
            if (k === 'img') { inp.click(); return; }
            if (k === 'note') {
              var b = firstInFolder(f.id);
              if (!b) { toast('مفيش صور في خواطر المجلد ده'); return; }
              f.cover = { t: 'note' };
            } else {
              delete f.cover;
            }
            if (!saveNow()) { toast('مش قادر يحفظ الاختيار'); return; }
            closeSheet();
            try { renderEntries(); } catch (e) {}
          };
        });
      });
  };
})();
/* ============================================================
   شكل المجلد ولونه وخلفيته
   شيت واحد: الشكل، لون المجلد، لون الخلفية. كله بيتحفظ مع المجلد
   وبيبان على كارت المجلد في القائمة.
   ============================================================ */
(function () {
  function swatch(hex) { return hex; }
  window.kFolderStyleSheet = function (fid) {
    var f = noteFolders().find(function (x) { return x.id === fid; });
    if (!f) return;
    var look = nfLook(f, noteFolders().indexOf(f));
    var bgIdx = Number.isInteger(f.bg) && NF_BGS[f.bg] ? f.bg : -1;
    var shapes = NF_STYLES.map(function (st) {
      var on = look.shape === st[0];
      return '<button class="nf-shape' + (on ? ' on' : '') + '" data-shape="' + st[0] + '" type="button" aria-pressed="' + on + '">' +
        '<span class="nf-shape-ic">' + st[2] + '</span><span class="nf-shape-n">' + st[1] + '</span></button>';
    }).join('');
    var colors = COLORS.map(function (c, i) {
      var on = look.color === i;
      return '<button class="nf-swatch" data-color="' + i + '" type="button" aria-pressed="' + on + '" ' +
        'style="--swatch:' + swatch(c) + '" aria-label="' + NF_COLOR_NAMES[i] + '"></button>';
    }).join('');
    var bgs = '<button class="nf-swatch nf-swatch-bg" data-bg="-1" type="button" aria-pressed="' + (bgIdx < 0) + '" style="--swatch:var(--card)" aria-label="زي الصفحة"></button>' +
      NF_BGS.map(function (b, i) {
        var on = bgIdx === i;
        return '<button class="nf-swatch nf-swatch-bg" data-bg="' + i + '" type="button" aria-pressed="' + on + '" ' +
          'style="--swatch:' + b[0] + '" aria-label="' + b[1] + '"></button>';
      }).join('');
    openSheet(sheetHead('شكل المجلد', 'الشكل واللون والخلفية — وكلها بتتحفظ مع المجلد.') +
      '<div class="nf-prev-wrap"><div id="nfStylePrev" class="nf-card nf-preview" aria-hidden="true"></div></div>' +
      '<div class="nf-label">الشكل</div><div class="nf-shapes" id="nfShapesRow">' + shapes + '</div>' +
      '<div class="nf-label">لون المجلد</div><div class="nf-swatches" id="nfColorsRow">' + colors + '</div>' +
      '<div class="nf-label">لون الخلفية</div><div class="nf-swatches nf-swatches-bg" id="nfBgRow">' + bgs + '</div>' +
      '<div class="sheet-actions"><button class="btn ghost" id="nfStyleBack" type="button">رجوع</button></div>',
      function (sh) {
        var prev = $('#nfStylePrev', sh);
        function repaint() {
          var lk = nfLook(f, noteFolders().indexOf(f));
          if (prev) nfCardPaint(prev, f.name, (S.entries || []).filter(function (e) { return e.folderId === f.id; }).length, lk, f);
          sh.querySelectorAll('.nf-shape').forEach(function (b) {
            var on = b.getAttribute('data-shape') === lk.shape;
            b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
          });
          sh.querySelectorAll('#nfColorsRow .nf-swatch').forEach(function (b) {
            b.setAttribute('aria-pressed', String(+b.getAttribute('data-color') === lk.color));
          });
          var bi = Number.isInteger(f.bg) && NF_BGS[f.bg] ? f.bg : -1;
          sh.querySelectorAll('#nfBgRow .nf-swatch').forEach(function (b) {
            b.setAttribute('aria-pressed', String(+b.getAttribute('data-bg') === bi));
          });
        }
        repaint();
        $('#nfStyleBack', sh).onclick = closeSheet;
        sh.querySelectorAll('.nf-shape').forEach(function (b) {
          b.onclick = function () {
            f.shape = b.getAttribute('data-shape');
            if (!saveNow()) { toast('مش قادر يحفظ'); return; }
            repaint();
            try { renderEntries(); } catch (e) {}
          };
        });
        sh.querySelectorAll('#nfColorsRow .nf-swatch').forEach(function (b) {
          b.onclick = function () {
            f.color = +b.getAttribute('data-color');
            if (!saveNow()) { toast('مش قادر يحفظ'); return; }
            repaint();
            try { renderEntries(); } catch (e) {}
          };
        });
        sh.querySelectorAll('#nfBgRow .nf-swatch').forEach(function (b) {
          b.onclick = function () {
            var v = +b.getAttribute('data-bg');
            if (v < 0) delete f.bg; else f.bg = v;
            if (!saveNow()) { toast('مش قادر يحفظ'); return; }
            repaint();
            try { renderEntries(); } catch (e) {}
          };
        });
      });
  };
})();

/* ============================================================
   تراجع/تقدّم ظاهرين في شريط المحرر
   ============================================================ */
(function () {
  function wireUndo() {
    var u = document.getElementById('edUndo'), r = document.getElementById('edRedo');
    if (!u || !r || u.__w) return;
    u.__w = 1;
    u.addEventListener('click', function (e) { e.preventDefault(); try { undoNow(); } catch (x) {} });
    r.addEventListener('click', function (e) { e.preventDefault(); try { redoNow(); } catch (x) {} });
    try { kUndoPaint(); } catch (e) {}
  }
  wireUndo();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wireUndo);
  window.addEventListener('load', wireUndo);
  var _rf = renderFlow;
  renderFlow = function () { var o = _rf.apply(this, arguments); try { kUndoPaint(); } catch (e) {} return o; };
})();


/* ============================================================
   تحكّم يدوي في صورة الكلام: اسحب تنقّلها، إصبعين تكبّرها،
   ومقابض الأطراف للتعريض والتطويل. وشريط صغير للعنوان والحذف.
   من غير أي شاشة خارجة، وشكل الصورة نفسه ما بيتغيّرش.
   ============================================================ */
(function () {
  var sel = null;
  var layer = null, bar = null, hs = [];
  var ptrs = new Map();
  var mode = '', drag = null, pinch = null, rs = null, lpTimer = null;

  function edOn() {
    var e = document.getElementById('editor');
    if (!e || !e.classList.contains('on')) return false;
    if (document.body.classList.contains('k-focus')) return false;
    return true;
  }
  function sheetOpen() {
    var w = document.getElementById('sheetWrap');
    return !!(w && w.classList.contains('on'));
  }
  function hostOf(im) { return im.closest('#edText, .eb-text'); }
  function inBox(im) {
    var p = im && im.parentNode;
    return (p && p.classList && p.classList.contains('kif-box')) ? p : null;
  }
  function capNextTo(im) {
    var nx = im && im.nextElementSibling;
    return (nx && nx.classList && nx.classList.contains('eb-cap')) ? nx : null;
  }
  function ensureBox(im) {
    var box = inBox(im);
    if (box) return box;
    var p = im && im.parentNode;
    if (!p) return null;
    var cap0 = capNextTo(im);
    box = el('span', 'kif-box');
    var w = +(im.getAttribute('data-w') || 45) || 45;
    w = Math.round(w);
    box.setAttribute('data-w', String(w));
    box.style.width = w + '%';
    box.setAttribute('data-al', sideOf(im));
    p.insertBefore(box, im);
    box.appendChild(im);
    if (cap0 && cap0.parentNode === p) box.appendChild(cap0);
    return box;
  }
  function blockOf(im, host) {
    var b = im.closest('p,div,li,h2,blockquote') || im;
    while (b && b.parentElement !== host) b = b.parentElement;
    return (b && b.parentElement === host) ? b : null;
  }
  function save(host) {
    try { if (host && host.dispatchEvent) host.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
    try { flushSave(); } catch (e) {}
  }

  /* ---------- الرجوع/الخطوات: كوميت واحد لكل إيماءة ---------- */
  function pushSnap(label, snap) {
    if (!snap) return;
    try {
      undoStack.push({ label: label, snap: snap });
      if (undoStack.length > 12) undoStack.shift();
      redoStack.length = 0;
      kUndoPaint();
    } catch (e) {}
  }
  var gSnap = null, gLabel = '';
  function gestStart(label) {
    if (gSnap !== null) return;
    gLabel = label;
    try { gSnap = JSON.stringify(S); } catch (e) { gSnap = null; }
  }
  function gestCommit() {
    if (gSnap) pushSnap(gLabel, gSnap);
    gSnap = null; gLabel = '';
  }
  function gestAbort() { gSnap = null; gLabel = ''; }

  /* ---------- مكان الصورة: يمين / وسط / شمال ---------- */
  var SIDES = ['right', 'center', 'left', 'full'];
  var SIDE_LBL = { right: 'يمين', center: 'وسط', left: 'شمال', full: 'بعرض الصفحة' };
  var alBtn = null;
  function sideOf(im) {
    var box = inBox(im);
    var v = box ? box.getAttribute('data-al') : im.getAttribute('data-al');
    return SIDES.indexOf(v) >= 0 ? v : 'right';
  }
  function setSide(im, side) {
    if (SIDES.indexOf(side) < 0) side = 'right';
    var box = ensureBox(im);
    if (box) box.setAttribute('data-al', side);
    else im.setAttribute('data-al', side);
    paintSide();
  }
  function paintSide() {
    if (!alBtn) return;
    alBtn.textContent = sel ? SIDE_LBL[sideOf(sel)] : 'مكانها';
    alBtn.setAttribute('aria-label', 'مكان الصورة: ' + (sel ? SIDE_LBL[sideOf(sel)] : ''));
  }
  function cycleSide(im) {
    var cur = sideOf(im);
    var next = SIDES[(SIDES.indexOf(cur) + 1) % SIDES.length];
    try { undoPush('مكان الصورة'); } catch (e) {}
    setSide(im, next);
    try { alignCap(im); } catch (e) {}
    save(hostOf(im));
    track();
    toast('مكانها: ' + SIDE_LBL[next]);
  }
  /* ---------- شيت المحاذاة: يمين / وسط / شمال / بعرض الصفحة ---------- */
  function kifAlignSheet(im) {
    if (!im) return;
    var cur = sideOf(im);
    var rows = SIDES.map(function (k) {
      return '<button class="set-row" data-al="' + k + '" type="button"><bdi class="sr-l">' + SIDE_LBL[k] + '</bdi>' +
        (k === cur ? '<span class="sr-r">الحالي</span>' : '<span class="sr-r">›</span>') + '</button>';
    }).join('');
    openSheet(sheetHead('مكان الصورة', 'اختار مكانها في الصفحة.') + rows +
      '<div class="sheet-actions"><button class="btn ghost" type="button" id="kAlNo">إلغاء</button></div>', function (sh) {
      sh.querySelector('#kAlNo').onclick = closeSheet;
      Array.prototype.forEach.call(sh.querySelectorAll('[data-al]'), function (b) {
        b.onclick = function () {
          var k = b.getAttribute('data-al');
          if (k === sideOf(im)) { closeSheet(); return; }
          try { undoPush('مكان الصورة'); } catch (e) {}
          setSide(im, k);
          try { alignCap(im); } catch (e) {}
          save(hostOf(im));
          track();
          closeSheet();
          toast('مكانها: ' + SIDE_LBL[k]);
        };
      });
    });
  }

  /* ---------- عارض الحجم الكامل ---------- */
  function kifOpenFull(im) {
    if (!im) return;
    var ov = el('div', 'kif-fs');
    var stage = el('div', 'kif-fs-stage');
    var x = el('button', 'kif-fsx', '×');
    x.type = 'button';
    var big = document.createElement('img');
    big.className = 'kif-full-img';
    big.alt = '';
    stage.appendChild(big);
    (async function () {
      var key = im.getAttribute('data-key');
      var blob = key ? await getBlob(key) : null;
      if (!blob) { try { big.src = im.currentSrc || im.src || ''; } catch (e) {} return; }
      var crop = im.getAttribute('data-crop');
      if (crop) {
        try {
          var cv = document.createElement('canvas');
          photoDraw(cv, await photoLoad(blob), photoEditState(crop), 1400);
          blob = await new Promise(function (r) { cv.toBlob(r, 'image/png'); });
        } catch (e) {}
      }
      if (!blob || !big.isConnected) return;
      var u = URL.createObjectURL(blob);
      big.onload = function () { try { URL.revokeObjectURL(u); } catch (e) {} big.onload = null; };
      big.src = u;
    })();
    ov.appendChild(stage); ov.appendChild(x);
    document.body.appendChild(ov);
    document.body.classList.add('kif-fsopen');
    requestAnimationFrame(function () { ov.classList.add('on'); });
    var z = 1, tx = 0, ty = 0, pts = new Map(), base = null, startD = 0;
    function apply() { big.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + z + ')'; }
    function close() {
      ov.classList.remove('on');
      document.body.classList.remove('kif-fsopen');
      setTimeout(function () { try { ov.remove(); } catch (e) {} }, 200);
    }
    x.onclick = function (e) { e.stopPropagation(); close(); };
    ov.addEventListener('click', function (e) { if (e.target === ov || e.target === stage) close(); });
    stage.addEventListener('pointerdown', function (e) {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) {
        var a = Array.from(pts.values());
        startD = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1;
        base = { z: z };
      } else if (pts.size === 1) {
        base = { x: e.clientX, y: e.clientY, tx: tx, ty: ty };
      }
    });
    stage.addEventListener('pointermove', function (e) {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2 && base && base.z) {
        var a = Array.from(pts.values());
        var d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1;
        z = Math.max(1, Math.min(4, base.z * (d / startD)));
        apply();
      } else if (pts.size === 1 && base && base.x != null) {
        tx = base.tx + (e.clientX - base.x);
        ty = base.ty + (e.clientY - base.y);
        apply();
      }
    });
    function up(e) {
      pts.delete(e.pointerId);
      if (pts.size < 2) base = pts.size === 1 ? (function () { var p = Array.from(pts.values())[0]; return { x: p.x, y: p.y, tx: tx, ty: ty }; })() : null;
      if (z < 1.02) { z = 1; tx = 0; ty = 0; apply(); }
    }
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
  }

  /* ---------- قائمة الصورة: تكبير/تصغير/محاذاة/استبدال/حذف/حجم كامل ---------- */
  function kifImgMenu(im) {
    if (!im) return;
    select(im);
    openSheet(sheetHead('الصورة', 'تكبير وتصغير ومكان واستبدال.') +
      '<button class="set-row" id="kImBig" type="button"><bdi class="sr-l">تكبير</bdi><span class="sr-r">+١٠٪</span></button>' +
      '<button class="set-row" id="kImSmall" type="button"><bdi class="sr-l">تصغير</bdi><span class="sr-r">−١٠٪</span></button>' +
      '<button class="set-row" id="kImAl" type="button"><bdi class="sr-l">المحاذاة</bdi><span class="sr-r">' + SIDE_LBL[sideOf(im)] + '</span></button>' +
      '<button class="set-row" id="kImRep" type="button"><bdi class="sr-l">استبدال الصورة</bdi><span class="sr-r">›</span></button>' +
      '<button class="set-row" id="kImFull" type="button"><bdi class="sr-l">افتحها بالحجم الكامل</bdi><span class="sr-r">›</span></button>' +
      '<button class="set-row" id="kImDel" type="button"><bdi class="sr-l">حذف الصورة</bdi><span class="sr-r">›</span></button>' +
      '<div class="sheet-actions"><button class="btn ghost" type="button" id="kImNo">إلغاء</button></div>', function (sh) {
      sh.querySelector('#kImNo').onclick = closeSheet;
      sh.querySelector('#kImBig').onclick = function () { try { undoPush('مقاس الصورة'); } catch (e) {} setW(im, (+im.getAttribute('data-w') || 45) + 10); save(hostOf(im)); track(); closeSheet(); };
      sh.querySelector('#kImSmall').onclick = function () { try { undoPush('مقاس الصورة'); } catch (e) {} setW(im, (+im.getAttribute('data-w') || 45) - 10); save(hostOf(im)); track(); closeSheet(); };
      sh.querySelector('#kImAl').onclick = function () { closeSheet(); setTimeout(function () { kifAlignSheet(im); }, 120); };
      sh.querySelector('#kImFull').onclick = function () { closeSheet(); setTimeout(function () { kifOpenFull(im); }, 120); };
      sh.querySelector('#kImDel').onclick = function () { closeSheet(); removeImg(im); };
      sh.querySelector('#kImRep').onclick = function () {
        closeSheet();
        var inp = document.createElement('input');
        inp.type = 'file'; inp.accept = 'image/*'; inp.hidden = true;
        document.body.append(inp);
        inp.onchange = async function () {
          var f = inp.files && inp.files[0]; inp.remove();
          if (!f) return;
          try {
            var key = 'emedia:' + uid();
            await putBlob(key, f);
            try { undoPush('استبدال صورة'); } catch (e) {}
            im.setAttribute('data-key', key);
            im.removeAttribute('data-crop');
            im.removeAttribute('data-ar');
            im.removeAttribute('src');
            im.__photoReady = false;
            hydrateInline(hostOf(im) || document);
            save(hostOf(im));
            toast('الصورة اتبدلت');
          } catch (e) { toast('مقدرتش أستبدل الصورة'); }
        };
        inp.click();
      };
    });
  }

  /* ---------- مؤشر مكان الاستقرار أثناء سحب الصورة ---------- */
  var dropLine = null;
  function dropMark(y) {
    var host = sel ? hostOf(sel) : null;
    if (!host) return;
    if (!dropLine) { dropLine = el('div', 'kif-drop'); document.body.appendChild(dropLine); }
    var block = sel ? blockOf(sel, host) : null;
    var kids = Array.prototype.slice.call(host.children).filter(function (k) {
      return k !== block && k.nodeType === 1 && k.offsetHeight > 0;
    });
    var top = null, left = 0, width = 0;
    for (var i = 0; i < kids.length; i++) {
      var r = kids[i].getBoundingClientRect();
      if (y < r.top + r.height / 2) { top = r.top; left = r.left; width = r.width; break; }
    }
    if (top === null) {
      var hr = host.getBoundingClientRect();
      var last = kids[kids.length - 1];
      var lr = last ? last.getBoundingClientRect() : hr;
      top = last ? lr.bottom : hr.top; left = hr.left; width = hr.width;
    }
    dropLine.style.left = Math.round(left) + 'px';
    dropLine.style.width = Math.round(width) + 'px';
    dropLine.style.top = Math.round(top - 1.5) + 'px';
    dropLine.classList.add('on');
  }
  function dropClear() { if (dropLine) dropLine.classList.remove('on'); }

  function sideFor(im, x) {
    var host = hostOf(im);
    if (!host) return 'right';
    var r = host.getBoundingClientRect();
    var t = (x - r.left) / Math.max(1, r.width);
    return t < 0.34 ? 'left' : (t > 0.66 ? 'right' : 'center');
  }

  /* ---------- الواجهة العايمة ---------- */
  function ensureUI() {
    if (layer) return;
    layer = el('div', 'kif-ui');
    bar = el('div', 'kif-bar');
    ['‹', '›'].forEach(function (g, i) {
      var b = el('button', 'kif-b', g);
      b.type = 'button';
      b.setAttribute('aria-label', i ? 'حرّكها بعد' : 'حرّكها قبل');
      b.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        if (!sel) return;
        var ok = move(sel, i ? 1 : -1);
        toast(ok ? (i ? 'اتنقلت بعد' : 'اتنقلت قبل') : (i ? 'مفيش مكان بعد كده' : 'مفيش مكان قبل كده'));
        track();
      });
      bar.appendChild(b);
    });
    var cap = el('button', 'kif-b kif-cap-b', 'عنوان');
    cap.type = 'button';
    cap.setAttribute('aria-label', 'عنوان تحت الصورة');
    cap.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (sel) toggleCaption(sel); });
    bar.appendChild(cap);
    alBtn = el('button', 'kif-b kif-al', 'يمين');
    alBtn.type = 'button';
    alBtn.setAttribute('aria-label', 'مكان الصورة');
    alBtn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (sel) kifAlignSheet(sel); });
    bar.appendChild(alBtn);
    var rot = el('button', 'kif-b', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="16" height="16"><path d="M4 5v5h5"></path><path d="M20 19v-5h-5"></path><path d="M4 10a8 8 0 0 1 13.5-4.5L20 8"></path><path d="M20 14a8 8 0 0 1-13.5 4.5L4 16"></path></svg>');
    rot.type = 'button';
    rot.setAttribute('aria-label', 'لفّ الصورة ٩٠°');
    rot.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (sel) rotate(sel); });
    bar.appendChild(rot);
    var more = el('button', 'kif-b kif-more-b', '⋯');
    more.type = 'button';
    more.setAttribute('aria-label', 'خيارات الصورة');
    more.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (sel) kifImgMenu(sel); });
    bar.appendChild(more);
    var del = el('button', 'kif-b kif-del', '✕');
    del.type = 'button';
    del.setAttribute('aria-label', 'حذف الصورة');
    del.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (sel) removeImg(sel); });
    bar.appendChild(del);
    Array.prototype.forEach.call(bar.querySelectorAll('button'), function (b) {
      b.tabIndex = -1;
      b.addEventListener('mousedown', function (e) { e.preventDefault(); });
    });
    layer.appendChild(bar);
    ['nw', 'ne', 'sw', 'se'].forEach(function (k) {
      var h = el('div', 'kif-h kif-h-' + k);
      h.setAttribute('data-k', k);
      layer.appendChild(h);
      hs.push(h);
    });
    document.body.appendChild(layer);
    bar.addEventListener('pointerdown', function (e) { e.stopPropagation(); }, true);
    hs.forEach(function (h) { h.addEventListener('pointerdown', onHandleDown); });
  }
  function hideUI() {
    if (!layer) return;
    bar.style.display = 'none';
    hs.forEach(function (h) { h.style.display = 'none'; });
  }
  function select(im) {
    if (!edOn()) return;
    if (sel && sel !== im) sel.classList.remove('kif-sel');
    sel = im;
    try { im.classList.add('kif-sel'); } catch (e) {}
    ensureUI();
    paintSide();
    track();
  }
  function deselect() {
    try { commitCapUndo(); } catch (e) {}
    if (sel) { try { sel.classList.remove('kif-sel'); } catch (e) {} }
    sel = null;
    hideUI();
    paintSide();
  }
  /* الضغط على الصورة يختارها بدل ما يفتح شيتة قديمة */
  try { inlineImgSheet = function (im) { select(im); }; } catch (e) {}
  function track() {
    if (!sel || !sel.isConnected || !edOn() || sheetOpen()) { hideUI(); return; }
    var r = sel.getBoundingClientRect();
    var vw = window.innerWidth, vh = window.innerHeight;
    if (!r.width || !r.height || r.bottom < -40 || r.top > vh + 40) { hideUI(); return; }
    bar.style.display = 'flex';
    var bw = bar.offsetWidth || 190, bh = bar.offsetHeight || 32;
    var left = Math.round(Math.min(vw - bw - 6, Math.max(6, r.left + r.width / 2 - bw / 2)));
    var top = Math.round(r.top - bh - 8);
    if (top < 6) top = Math.round(Math.min(vh - bh - 6, r.bottom + 8));
    bar.style.left = left + 'px';
    bar.style.top = top + 'px';
    var boxes = { nw: [r.left, r.top], ne: [r.right, r.top], sw: [r.left, r.bottom], se: [r.right, r.bottom] };
    hs.forEach(function (h) {
      var k = h.getAttribute('data-k'), p = boxes[k];
      h.style.display = 'block';
      h.style.left = Math.round(p[0]) + 'px';
      h.style.top = Math.round(p[1]) + 'px';
    });
  }
  window.__kifTrack = track;

  /* ---------- النقل بين الأماكن ---------- */
  function move(im, dir) {
    var host = hostOf(im); if (!host) return false;
    var block = blockOf(im, host); if (!block) return false;
    var sib = dir < 0 ? block.previousElementSibling : block.nextElementSibling;
    if (!sib) return false;
    try { undoPush('تحريك صورة'); } catch (e) {}
    if (dir < 0) host.insertBefore(block, sib);
    else host.insertBefore(sib, block);
    save(host);
    return true;
  }
  function reorderTo(im, y) {
    var host = hostOf(im); if (!host) return;
    var block = blockOf(im, host); if (!block) return;
    var kids = Array.prototype.slice.call(host.children).filter(function (k) {
      return k !== block && k.nodeType === 1 && k.offsetHeight > 0;
    });
    var target = null;
    for (var i = 0; i < kids.length; i++) {
      var r = kids[i].getBoundingClientRect();
      if (y < r.top + r.height / 2) { target = kids[i]; break; }
    }
    if (target) { if (block.nextElementSibling !== target) host.insertBefore(block, target); }
    else if (host.lastElementChild !== block) host.appendChild(block);
  }

  /* ---------- العنوان الاختياري ---------- */
  function alignCap(im) {
    if (inBox(im)) return;
    var p = im && im.parentNode;
    if (!p || !p.querySelector) return;
    var cap = capNextTo(im);
    if (!cap) return;
    var ir = im.getBoundingClientRect(), pr = p.getBoundingClientRect();
    if (!ir.width) return;
    var cs = getComputedStyle(p);
    var padEnd = parseFloat(cs.paddingInlineEnd || cs.paddingRight) || 0;
    var al = im.getAttribute('data-al');
    var floated = (al === 'left' || al === 'right');
    cap.style.width = Math.round(ir.width) + 'px';
    cap.style.marginInlineStart = floated ? '0px' : Math.max(0, Math.round(pr.right - padEnd - ir.right)) + 'px';
  }
  var capEdit = null;
  function armCapUndo(cap, snapIn) {
    var snap = snapIn || null;
    if (!snap) { try { snap = JSON.stringify(S); } catch (e) {} }
    capEdit = { cap: cap, snap: snap };
  }
  function commitCapUndo() {
    if (!capEdit) return;
    var e = capEdit;
    capEdit = null;
    if (!e.cap || !e.cap.isConnected) return;
    try { e.cap.classList.remove('eb-cap-edit'); } catch (x) {}
    if (!(e.cap.textContent || '').trim()) {
      var p0 = e.cap.parentNode;
      try { e.cap.remove(); } catch (x) {}
      try { if (p0) save(p0); } catch (x) {}
      return;
    }
    if (!e.snap) return;
    var im = e.cap.parentNode && e.cap.parentNode.querySelector ? e.cap.parentNode.querySelector('img.eb-inline') : null;
    if (!im || !im.isConnected) return;
    try { flushSave(); } catch (x) {}
    var now = '';
    try { now = JSON.stringify(S); } catch (x) {}
    if (now && now !== e.snap) pushSnap('عنوان الصورة', e.snap);
  }
  try { window.__kifCommitCap = function () { try { commitCapUndo(); } catch (e) {} }; } catch (e) {}
  window.addEventListener('pagehide', function () { try { commitCapUndo(); } catch (e) {} });
  document.addEventListener('visibilitychange', function () { if (document.hidden) { try { commitCapUndo(); } catch (e) {} } });
  document.addEventListener('selectionchange', function () {
    if (!capEdit) return;
    var s = window.getSelection();
    var n = s && s.anchorNode;
    if (n && capEdit.cap.contains(n)) return;
    commitCapUndo();
  });
  function capPlace(cap) {
    try {
      var r = document.createRange();
      r.selectNodeContents(cap);
      r.collapse(false);
      var s = window.getSelection();
      s.removeAllRanges(); s.addRange(r);
    } catch (e) {}
  }
  function capFocusHost(cap) {
    var h = null;
    try { h = hostOf(cap); } catch (e) {}
    if (!h || !h.focus) return;
    try { h.focus({ preventScroll: true }); } catch (e) { try { h.focus(); } catch (x) {} }
  }
  function focusCap(cap, snapIn) {
    if (!cap.__undoArmed) { cap.__undoArmed = 1; }
    armCapUndo(cap, snapIn);
    try { cap.classList.add('eb-cap-edit'); } catch (e) {}
    capFocusHost(cap);
    capPlace(cap);
    setTimeout(function () {
      if (!cap || !cap.isConnected) return;
      try {
        var h = hostOf(cap);
        if (h && document.activeElement !== h) capFocusHost(cap);
        var s = window.getSelection();
        if (!s || !s.rangeCount || !cap.contains(s.anchorNode)) capPlace(cap);
      } catch (e) {}
    }, 90);
  }
  function toggleCaption(im) {
    var p = im.parentNode; if (!p) return;
    var box = ensureBox(im);
    var host = hostOf(im);
    var cap = box ? box.querySelector('.eb-cap') : capNextTo(im);
    if (cap) {
      if (!(cap.textContent || '').trim()) {
        cap.remove(); save(host); toast('اتشال العنوان');
        return;
      }
      focusCap(cap); return;
    }
    var snap0 = null;
    try { snap0 = JSON.stringify(S); } catch (e) {}
    cap = el('span', 'eb-cap eb-cap-edit');
    cap.setAttribute('data-cap', '1');
    cap.textContent = '';
    if (box) box.appendChild(cap); else p.insertBefore(cap, im.nextSibling);
    try { focusCap(cap, snap0); } catch (e) {}
    save(host);
    setTimeout(function () { try { if (cap.isConnected) { capFocusHost(cap); capPlace(cap); } } catch (e) {} }, 220);
    toast('اكتب عنوان الصورة');
  }

  /* ---------- لفّ الصورة ---------- */
  function rotate(im) {
    try { undoPush('لفّ الصورة'); } catch (e) {}
    var raw = im.getAttribute('data-crop');
    var s;
    try { s = raw ? JSON.parse(raw) : {}; } catch (e) { s = {}; }
    var r = ((+s.r || 0) + 1) % 4;
    var x = typeof s.x === 'number' ? s.x : .5, y = typeof s.y === 'number' ? s.y : .5;
    var nx = 1 - y, ny = x;
    var out = { r: r, a: s.a || 'free', z: s.z || 1, x: nx, y: ny };
    im.setAttribute('data-crop', JSON.stringify(out));
    var ar = +im.getAttribute('data-ar');
    if (ar > 0) { im.setAttribute('data-ar', String(Math.round((1 / ar) * 1000) / 1000)); paintAr(im); }
    im.__photoReady = false;
    try { hydrateInline(hostOf(im) || document); } catch (e) {}
    save(hostOf(im));
  }
  function removeImg(im) {
    var host = hostOf(im);
    var box = inBox(im);
    var p = im.parentNode;
    var cap = (box && box.querySelector('.eb-cap')) || capNextTo(im) || (p && p.querySelector ? p.querySelector('.eb-cap') : null);
    try { undoPush('حذف صورة'); } catch (e) {}
    if (capEdit && capEdit.cap && (!cap || capEdit.cap === cap || !capEdit.cap.isConnected)) capEdit = null;
    if (cap) cap.remove();
    if (box) box.remove(); else im.remove();
    deselect();
    save(host);
    toast('اتشالت الصورة');
  }

  /* ---------- المقاس: عرض بالنسبة الميّة + نسبة الطول ---------- */
  function paintAr(im) {
    var ar = +im.getAttribute('data-ar');
    if (ar > 0) {
      im.style.aspectRatio = String(ar);
      im.style.objectFit = 'cover';
    } else {
      im.style.aspectRatio = '';
      im.style.objectFit = '';
    }
  }
  function setW(im, w) {
    w = Math.max(20, Math.min(100, w));
    w = Math.round(w);
    im.setAttribute('data-w', String(w));
    var box = inBox(im);
    if (box) { box.style.width = w + '%'; box.setAttribute('data-w', String(w)); }
    else im.style.width = w + '%';
    return w;
  }
  function setAr(im, ar) {
    ar = Math.max(0.3, Math.min(3.2, ar));
    im.setAttribute('data-ar', String(Math.round(ar * 1000) / 1000));
    paintAr(im);
    return ar;
  }

  /* ---------- لمس الصورة: سحب للنقل + إصبعين للتكبير ---------- */
  function onDown(e) {
    if (!edOn() || sheetOpen()) return;
    var im = e.target && e.target.closest ? e.target.closest('img.eb-inline') : null;
    if (!im) { return; }
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    select(im);
    gestAbort();
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) {
      mode = 'drag';
      drag = { y0: e.clientY, x0: e.clientX, moved: 0, t: Date.now() };
      lpTimer = setTimeout(function () {
        lpTimer = null;
        if (mode !== 'drag' || !drag || drag.moved > 8) return;
        mode = ''; drag = null; ptrs.clear();
        try { kifImgMenu(im); } catch (x) {}
      }, 520);
    } else if (ptrs.size === 2) {
      mode = 'pinch';
      var a = Array.from(ptrs.values());
      pinch = { d0: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1, w0: +(im.getAttribute('data-w') || 45) };
      drag = null;
    }
    try { window.getSelection().removeAllRanges(); } catch (x) {}
  }
  function onMove(e) {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!sel) return;
    if (mode === 'drag' && ptrs.size === 1 && drag) {
      var dy = e.clientY - drag.y0;
      drag.moved = Math.max(drag.moved, Math.abs(dy), Math.abs(e.clientX - drag.x0));
      if (lpTimer && drag.moved > 8) { clearTimeout(lpTimer); lpTimer = null; }
      if (drag.moved > 10) {
        e.preventDefault();
        gestStart('تحريك صورة');
        reorderTo(sel, e.clientY);
        try { dropMark(e.clientY); } catch (x) {}
        var side = sideFor(sel, e.clientX);
        if (sideOf(sel) !== side) setSide(sel, side);
        track();
      }
    } else if (mode === 'pinch' && ptrs.size === 2 && pinch) {
      e.preventDefault();
      var a = Array.from(ptrs.values());
      var d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1;
      gestStart('تكبير الصورة');
      setW(sel, pinch.w0 * (d / pinch.d0));
      track();
    }
  }
  function onUp(e) {
    if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; }
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    try { dropClear(); } catch (x) {}
    if (ptrs.size === 0) {
      if (sel && (mode === 'drag' || mode === 'pinch')) { try { alignCap(sel); } catch (x) {} save(hostOf(sel)); gestCommit(); }
      else gestAbort();
      mode = ''; drag = null; pinch = null;
      track();
    } else if (ptrs.size === 1) {
      mode = 'drag';
      var a = Array.from(ptrs.values())[0];
      drag = { y0: a.y, moved: 99, t: Date.now() };
      pinch = null;
    }
  }

  /* ---------- مقابض الأطراف: تعريض وتطويل ---------- */
  function onHandleDown(e) {
    if (!sel) return;
    e.preventDefault(); e.stopPropagation();
    var h = e.currentTarget;
    var k = h.getAttribute('data-k');
    var r = sel.getBoundingClientRect();
    var host = hostOf(sel);
    var colW = host ? host.clientWidth : r.width;
    var anchor = {
      nw: { x: r.right, y: r.bottom }, ne: { x: r.left, y: r.bottom },
      sw: { x: r.right, y: r.top }, se: { x: r.left, y: r.top }
    }[k];
    rs = { id: e.pointerId, k: k, ax: anchor.x, ay: anchor.y, colW: colW || 1 };
    mode = 'resize';
    gestAbort();
    try { h.setPointerCapture(e.pointerId); } catch (x) {}
  }
  var hRaf = 0, hPend = 0;
  function onHandleMove(e) {
    if (!rs || !sel || e.pointerId !== rs.id) return;
    e.preventDefault();
    var dx = (rs.k === 'se' || rs.k === 'ne') ? (e.clientX - rs.ax) : (rs.ax - e.clientX);
    var wpx = Math.max(0, dx);
    gestStart('مقاس الصورة');
    hPend = Math.max(20, Math.min(100, (wpx / rs.colW) * 100));
    if (hRaf) return;
    hRaf = requestAnimationFrame(function () {
      hRaf = 0;
      if (!sel) return;
      setW(sel, hPend);
      track();
    });
  }
  function onHandleUp(e) {
    if (!rs || e.pointerId !== rs.id) return;
    rs = null; mode = '';
    if (sel) { try { alignCap(sel); } catch (x) {} save(hostOf(sel)); }
    gestCommit();
    track();
  }

  /* ---------- التركيب ---------- */
  document.addEventListener('pointerdown', onDown, true);
  window.addEventListener('pointermove', onMove, { passive: false });
  window.addEventListener('pointermove', onHandleMove, { passive: false });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointerup', onHandleUp);
  window.addEventListener('pointercancel', function (e) { onUp(e); onHandleUp(e); });
  document.addEventListener('click', function (e) {
    if (!edOn()) { deselect(); return; }
    var t = e.target;
    if (t && t.closest && (t.closest('img.eb-inline') || t.closest('.kif-ui'))) return;
    deselect();
  }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') deselect(); });

  var sc = null;
  function watchScroll() {
    sc = document.querySelector('.ed-scroll');
    if (sc) sc.addEventListener('scroll', function () { track(); }, { passive: true });
  }
  window.addEventListener('scroll', function () { track(); }, { passive: true });
  window.addEventListener('resize', function () { track(); });
  function sync() {
    if (!edOn() || sheetOpen()) { deselect(); return; }
    Array.prototype.forEach.call(document.querySelectorAll('#edText img.eb-inline'), function (im) {
      if (inBox(im)) return;
      var p = im.parentNode;
      var cap = capNextTo(im);
      if (im.getAttribute('data-al') || cap) { try { ensureBox(im); } catch (e) {} }
    });
    var ims = document.querySelectorAll('#edText img.eb-inline[data-ar]');
    Array.prototype.forEach.call(ims, paintAr);
    Array.prototype.forEach.call(document.querySelectorAll('#edText img.eb-inline'), alignCap);
    if (sel && !sel.isConnected) deselect();
    track();
  }
  function boot() {
    watchScroll();
    if (window.ResizeObserver) {
      try { new ResizeObserver(function () { track(); }).observe(document.getElementById('pageWrap')); } catch (e) {}
      try { new ResizeObserver(function () { track(); }).observe(document.querySelector('.ed-tools')); } catch (e) {}
    }
    var t = document.getElementById('edText');
    if (t && window.MutationObserver) {
      new MutationObserver(function () { setTimeout(sync, 60); }).observe(t, { childList: true, subtree: true });
    }
    var e = document.getElementById('editor');
    if (e && window.MutationObserver) new MutationObserver(function () { setTimeout(sync, 60); }).observe(e, { attributes: true, attributeFilter: ['class'] });
    if (document.body && window.MutationObserver) new MutationObserver(function () { setTimeout(sync, 60); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    var sw = document.getElementById('sheetWrap');
    if (sw && window.MutationObserver) new MutationObserver(function () { setTimeout(sync, 80); }).observe(sw, { attributes: true, attributeFilter: ['class'] });
    sync();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.addEventListener('load', function () { setTimeout(boot, 200); });

  try {
    var _un = undoNow;
    undoNow = function () { commitCapUndo(); return _un.apply(this, arguments); };
  } catch (e) {}
  try {
    var _rn = redoNow;
    redoNow = function () { commitCapUndo(); return _rn.apply(this, arguments); };
  } catch (e) {}
  try {
    var _ce = closeEditor;
    closeEditor = function () { commitCapUndo(); return _ce.apply(this, arguments); };
  } catch (e) {}

  /* ---------- إضافة صورة: كوميت واحد ---------- */
  function armInsertUndo(label) {
    var host = document.getElementById('edText');
    if (!host || !window.MutationObserver) return;
    var snap = null;
    try { snap = JSON.stringify(S); } catch (e) { return; }
    if (!snap) return;
    var mo = new MutationObserver(function (muts) {
      var added = false;
      muts.forEach(function (m) {
        Array.prototype.forEach.call(m.addedNodes || [], function (n) {
          if (n.nodeType !== 1) return;
          if ((n.matches && n.matches('img.eb-inline')) || (n.querySelector && n.querySelector('img.eb-inline'))) added = true;
        });
      });
      if (!added) return;
      try { mo.disconnect(); } catch (e) {}
      pushSnap(label, snap);
    });
    try { mo.observe(host, { childList: true, subtree: true }); } catch (e) { return; }
    setTimeout(function () { try { mo.disconnect(); } catch (e) {} }, 600000);
  }
  try {
    var _iis = insertInlineImage;
    insertInlineImage = function () { armInsertUndo('إضافة صورة'); return _iis.apply(this, arguments); };
  } catch (e) {}
  try {
    var _kasi = kAttachSharedImages;
    kAttachSharedImages = function () { armInsertUndo('إضافة صورة'); return _kasi.apply(this, arguments); };
  } catch (e) {}

  /* العنوان الجاي من نسخة قديمة: نطبّق النسبة عليه */
  var _hi = hydrateInline;
  hydrateInline = function (root) {
    var out = _hi.apply(this, arguments);
    try {
      (root || document).querySelectorAll('img.eb-inline[data-ar]').forEach(paintAr);
    } catch (e) {}
    return out;
  };
})();

/* ============================================================
   تحديد كذا خاطرة من القايمة والتحكّم فيهم مجتمعين
   (دوسة مطوّلة تدخل وضع التحديد، وبعدها الدوسة بتضيف وتشيل)
   ============================================================ */
(function () {
  var ids = new Set();
  var bar = null, timer = null, start = null, lpEnd = 0, lpFired = false, mode = false;

  function listScreen() {
    var s = document.getElementById('s-write');
    return s && s.classList.contains('on') ? s : null;
  }
  function edOpen() {
    var e = document.getElementById('editor');
    return !!(e && e.classList.contains('on'));
  }
  function cards() { return Array.prototype.slice.call(document.querySelectorAll('#entriesList .lib-card[data-id]')); }
  function selLabel(n) { return n ? (n === 1 ? 'خاطرة واحدة محددة' : ar(n) + ' محددين') : 'اختار خاطرة'; }
  function cardOf(id) { return document.querySelector('#entriesList .lib-card[data-id="' + id + '"]'); }
  function paint() {
    cards().forEach(function (c) {
      var on = ids.has(c.dataset.id);
      c.classList.toggle('k-on', on);
      var chk = c.querySelector('.k-sel-chk');
      if (on && !chk) {
        chk = el('span', 'k-sel-chk');
        chk.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg>';
        c.appendChild(chk);
      }
      if (!on && chk) chk.remove();
    });
    if (bar) {
      var n = ids.size;
      bar.querySelector('.k-sel-count').textContent = selLabel(n);
      bar.querySelector('.k-sel-all').textContent = (n && n === cards().length) ? 'ولا حاجة' : 'الكل';
      bar.querySelectorAll('.k-sel-acts button').forEach(function (b) { b.disabled = !n; });
    }
    var wt = document.getElementById('writeTitle');
    if (wt) {
      if (mode) { wt.dataset.selCount = '1'; wt.textContent = selLabel(n); }
      else if (wt.dataset.selCount) { delete wt.dataset.selCount; }
    }
    document.body.classList.toggle('k-selecting', mode);
  }
  function ensureBar() {
    if (bar && bar.isConnected) return bar;
    bar = el('div', 'k-selbar');
    bar.id = 'kSelBar';
    bar.innerHTML =
      '<div class="k-sel-top">' +
        '<button class="k-sel-cancel" type="button">إلغاء</button>' +
        '<span class="k-sel-count">اختار خاطرة</span>' +
        '<button class="k-sel-all" type="button">الكل</button>' +
      '</div>' +
      '<div class="k-sel-acts">' +
        '<button type="button" data-a="del"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13"></path></svg>حذف</button>' +
        '<button type="button" data-a="folder"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path></svg>مجلد</button>' +
        '<button type="button" data-a="fav"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4l2.4 5 5.6.7-4 3.9 1 5.4-5-2.7-5 2.7 1-5.4-4-3.9 5.6-.7z"></path></svg>تثبيت</button>' +
        '<button type="button" data-a="export"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v11M8 10l4 4 4-4"></path><path d="M5 19h14"></path></svg>تصدير</button>' +
      '</div>';
    document.body.appendChild(bar);
    bar.querySelector('.k-sel-cancel').addEventListener('click', function (e) { e.stopPropagation(); exit(); });
    bar.querySelector('.k-sel-all').addEventListener('click', function (e) {
      e.stopPropagation();
      var all = cards();
      if (ids.size && ids.size === all.length) { ids.clear(); }
      else { all.forEach(function (c) { ids.add(c.dataset.id); }); }
      paint();
    });
    bar.querySelectorAll('.k-sel-acts button').forEach(function (b) {
      b.addEventListener('click', function (e) { e.stopPropagation(); act(b.getAttribute('data-a')); });
    });
    bar.addEventListener('click', function (e) { e.stopPropagation(); });
    return bar;
  }
  function enter(id) {
    if (edOpen() || !listScreen()) return;
    mode = true;
    ensureBar();
    bar.hidden = false;
    if (id) ids.add(id);
    paint();
  }
  function exit() {
    mode = false;
    ids.clear();
    if (bar) bar.hidden = true;
    var wt = document.getElementById('writeTitle');
    if (wt && wt.dataset.selCount) { delete wt.dataset.selCount; try { renderEntries(); } catch (x) {} }
    paint();
  }
  window.__kSelExit = exit;

  function toggle(id) {
    if (ids.has(id)) ids.delete(id); else ids.add(id);
    if (!ids.size) { exit(); return; }
    paint();
  }

  function picked() {
    return S.entries.filter(function (e) { return ids.has(e.id); });
  }

  function act(a) {
    var list = picked();
    if (!list.length) return;
    if (a === 'del') return confirmDelete(list);
    if (a === 'folder') return moveSheet(list);
    if (a === 'fav') {
      list.forEach(function (e) { e.pin = true; });
      saveNow(); renderEntries(); paint();
      toast('اتثبّتت فوق');
      exit();
      return;
    }
    if (a === 'export') {
      var txt = list.map(function (e) {
        var t = titleOf(e) || 'خاطرة';
        var body = '';
        try { body = entryPlain(e) || ''; } catch (x) {}
        return t + '\n' + body;
      }).join('\n\n— — —\n\n');
      copyText(txt);
      exit();
    }
  }

  function confirmDelete(list) {
    var n = list.length;
    openSheet(sheetHead('حذف ' + ar(n) + (n === 1 ? ' خاطرة' : ' خواطر'), 'هيتنقلوا للسلة، وتقدر ترجّعهم من الإعدادات › السلة.') +
      '<div class="sheet-actions"><button class="btn" type="button" id="kSelDelYes">احذف</button>' +
      '<button class="btn ghost" type="button" id="kSelDelNo">إلغاء</button></div>', function (sh) {
      sh.querySelector('#kSelDelNo').onclick = function () { closeSheet(); };
      sh.querySelector('#kSelDelYes').onclick = function () {
        var now = Date.now();
        list.forEach(function (e) {
          e.trashed = now; e.archived = false;
          try { if (S.pins && S.pins.some(function (p) { return p.id === e.id; })) { S.pins = S.pins.filter(function (p) { return p.id !== e.id; }); if (typeof kNativeCancel === 'function') kNativeCancel(e.id); } } catch (x) {}
        });
        saveNow(); renderEntries(); closeSheet();
        toast('اتنقلوا للسلة');
        exit();
      };
    });
  }

  var toastAction = function (m, l, fn) { try { window.SawanihApp.toastAction(m, l, fn); } catch (e) { toast(m); } };
  function moveSheet(list) {
    var folders = noteFolders();
    if (!folders.length) {
      openSheet(sheetHead('مفيش مجلدات لسه', 'اعمل مجلد الأول وبعدين انقل الخواطر له.') +
        '<div class="sheet-actions"><button class="btn ghost" type="button" id="kMvNo">تمام</button></div>', function (sh) {
        sh.querySelector('#kMvNo').onclick = closeSheet;
      });
      return;
    }
    var rec = ((S.settings && S.settings.mvRecents) || []).filter(function (id) {
      return folders.some(function (f) { return f.id === id; });
    }).slice(0, 2);
    var rest = folders.filter(function (f) { return rec.indexOf(f.id) < 0; });
    function row(f, recent) {
      return '<button class="set-row k-mv" data-f="' + esc(f.id) + '" type="button"><bdi class="sr-l">' + esc(f.name) + '</bdi>' +
        (recent ? '<span class="sr-r k-mv-rec">آخر مجلد استخدمته</span>' : '<span class="sr-r">›</span>') + '</button>';
    }
    var recHtml = rec.map(function (id, i) { return row(folders.filter(function (f) { return f.id === id; })[0], i === 0); }).join('');
    var restHtml = rest.map(function (f) { return row(f, false); }).join('');
    openSheet(sheetHead('انقل ' + ar(list.length) + ' لمجلد', 'اختار المجلد اللي تنقلهم له.') +
      '<div class="k-mv-list">' + recHtml + (rec.length && rest.length ? '<div class="k-mv-sep"></div>' : '') + restHtml +
      '<button class="set-row k-mv" data-f="" type="button"><bdi class="sr-l">من غير مجلد</bdi><span class="sr-r">›</span></button></div>' +
      '<div class="sheet-actions"><button class="btn ghost" type="button" id="kMvNo">إلغاء</button></div>', function (sh) {
      sh.querySelector('#kMvNo').onclick = closeSheet;
      sh.querySelectorAll('.k-mv').forEach(function (b) {
        b.onclick = function () {
          var fid = b.getAttribute('data-f') || '';
          var fname = fid ? (noteFolders().filter(function (f) { return f.id === fid; })[0] || {}).name : 'من غير مجلد';
          var moving = list.filter(function (e) { return (e.folderId || '') !== fid; });
          if (!moving.length) { closeSheet(); try { exit(); } catch (x) {} toast('كلهم في المكان ده أصلاً'); return; }
          confirmSheet('تنقل ' + ar(moving.length) + ' خاطرة؟', 'هيتنقلوا لـ«' + (fname || 'من غير مجلد') + '». مش هيحصل نسخ للمرفقات، هي بس تتغيّر مكانها.', 'انقل', function () {
            var undo = moving.map(function (e) { return { e: e, old: e.folderId }; });
            moving.forEach(function (e) { if (fid) e.folderId = fid; else delete e.folderId; });
            if (!saveNow()) { undo.forEach(function (u) { if (u.old) u.e.folderId = u.old; else delete u.e.folderId; }); return; }
            if (fid) {
              var rs = ((S.settings.mvRecents) || []).filter(function (id) { return id !== fid; });
              S.settings.mvRecents = [fid].concat(rs).slice(0, 4); saveNow();
            }
            renderEntries(); closeSheet();
            try { exit(); } catch (x) {}
            toastAction('اتنقلوا ' + ar(moving.length) + ' لمجلد ' + (fid ? '«' + fname + '»' : 'من غير مجلد'), 'تراجع', function () {
              undo.forEach(function (u) { if (u.old) u.e.folderId = u.old; else delete u.e.folderId; });
              saveNow(); renderEntries(); toast('رجعت زي ما كانت');
            });
          });
        };
      });
    });
  }

  /* ---------- اللمس المطوّل ---------- */
  function onDown(e) {
    if (edOpen() || !listScreen()) return;
    if (e.target.closest && e.target.closest('#kSelBar')) return;
    var card = e.target.closest ? e.target.closest('.lib-card[data-id]') : null;
    if (!card) return;
    if (e.target.closest('.k-more,.k-taskbox,.k-bell,.k-cardbtn')) return;
    if (mode) return;
    start = { x: e.clientX, y: e.clientY, id: card.dataset.id };
    clearTimeout(timer);
    timer = setTimeout(function () {
      if (!start) return;
      enter(start.id);
      lpFired = true;
      try { if (navigator.vibrate) navigator.vibrate(14); } catch (x) {}
      start = null;
    }, 420);
  }
  function onMove(e) {
    if (!start) return;
    if (Math.abs(e.clientX - start.x) > 10 || Math.abs(e.clientY - start.y) > 10) {
      clearTimeout(timer); start = null;
    }
  }
  function onUp() {
    clearTimeout(timer);
    if (lpFired) { lpEnd = Date.now(); lpFired = false; }
    start = null;
  }

  document.addEventListener('pointerdown', onDown, true);
  document.addEventListener('pointermove', onMove, true);
  document.addEventListener('pointerup', onUp, true);
  document.addEventListener('pointercancel', onUp, true);
  document.addEventListener('click', function (e) {
    var card = e.target.closest ? e.target.closest('.lib-card[data-id]') : null;
    if (lpEnd && Date.now() - lpEnd < 400) {
      lpEnd = 0;
      if (card) { e.preventDefault(); e.stopPropagation(); return; }
    }
    if (!card) {
      var inUI = e.target.closest && (e.target.closest('#kSelBar') || e.target.closest('#sheetWrap') || e.target.closest('.sheet-wrap') || e.target.closest('.toast'));
      if (mode && !inUI) exit();
      return;
    }
    if (!mode) return;
    e.preventDefault(); e.stopPropagation();
    toggle(card.dataset.id);
  }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && mode) exit(); });

  var _re = renderEntries;
  renderEntries = function () {
    var out = _re.apply(this, arguments);
    try { if (mode) { if (bar) bar.hidden = false; paint(); } } catch (e) {}
    return out;
  };
})();

/* ============================================================
   بند مهام جوّه الخاطرة: مربع + نص، شطب بالدوسة،
   Enter يكمّل بند جديد، وBackspace في بند فاضي بيطلع منه.
   ============================================================ */
(function () {
  function edOn() {
    var e = document.getElementById('editor');
    if (!e || !e.classList.contains('on')) return false;
    if (document.body.classList.contains('k-focus')) return false;
    return true;
  }
  function host() { return document.getElementById('edText'); }
  function save() {
    var h = host();
    try { if (h) h.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
    try { flushSave(); } catch (e) {}
  }
  function placeCaret(node, atStart) {
    if (!node) return;
    try {
      var r = document.createRange();
      r.selectNodeContents(node);
      r.collapse(!!atStart);
      var s = window.getSelection();
      s.removeAllRanges(); s.addRange(r);
    } catch (e) {}
  }
  function mkTodo() {
    var t = el('div', 'k-todo');
    t.setAttribute('data-done', '0');
    var box = el('span', 'k-todo-box');
    box.setAttribute('contenteditable', 'false');
    var tx = el('span', 'k-todo-tx');
    tx.appendChild(document.createElement('br'));
    t.appendChild(box); t.appendChild(tx);
    return t;
  }
  function insertTodo() {
    if (!edOn()) { toast('افتح خاطرة الأول'); return; }
    var h = host(); if (!h) return;
    try { undoPush('بند مهام'); } catch (e) {}
    var t = mkTodo();
    var sel = window.getSelection();
    var node = sel && sel.anchorNode;
    var blk = node ? (node.nodeType === 1 ? node : node.parentNode) : null;
    blk = blk && blk.closest ? blk.closest('#edText > *') : null;
    if (blk && blk.parentNode === h) h.insertBefore(t, blk.nextSibling);
    else h.appendChild(t);
    save();
    placeCaret(t.querySelector('.k-todo-tx'));
    setTimeout(function () { try { placeCaret(t.querySelector('.k-todo-tx')); } catch (e) {} }, 30);
  }
  window.__kInsertTodo = insertTodo;

  function split(tx) {
    var todo = tx.closest('.k-todo');
    if (!todo) return;
    var sel = window.getSelection();
    if (!sel || !sel.rangeCount) return;
    var r = sel.getRangeAt(0);
    var after = document.createRange();
    try {
      after.setStart(r.endContainer, r.endOffset);
      after.setEnd(tx, tx.childNodes.length);
    } catch (e) { return; }
    var frag = after.extractContents();
    var nt = mkTodo();
    var ntx = nt.querySelector('.k-todo-tx');
    ntx.innerHTML = '';
    ntx.appendChild(frag);
    if (!ntx.textContent.trim() && !ntx.querySelector('br')) ntx.appendChild(document.createElement('br'));
    todo.parentNode.insertBefore(nt, todo.nextSibling);
    save();
    placeCaret(ntx);
  }

  function dropTodo(tx) {
    var todo = tx.closest('.k-todo');
    if (!todo) return;
    var h = host();
    var prev = todo.previousElementSibling;
    if ((tx.textContent || '').trim()) { try { undoPush('حذف بند'); } catch (e) {} }
    todo.remove();
    if (!h.querySelector('.k-todo')) {
      var p = document.createElement('p');
      p.appendChild(document.createElement('br'));
      h.appendChild(p);
      save();
      placeCaret(p);
      return;
    }
    save();
    if (prev && prev.classList && prev.classList.contains('k-todo')) placeCaret(prev.querySelector('.k-todo-tx'));
    else if (prev) placeCaret(prev);
    else placeCaret(h.firstElementChild || h);
  }

  function todoAtCaret() {
    try {
      var sel = window.getSelection();
      if (!sel || !sel.rangeCount) return null;
      var n = sel.anchorNode;
      var el = n ? (n.nodeType === 1 ? n : n.parentElement) : null;
      var tx = el && el.closest ? el.closest('.k-todo-tx') : null;
      if (!tx) return null;
      var h = host();
      return (h && h.contains(tx)) ? tx : null;
    } catch (x) { return null; }
  }
  document.addEventListener('keydown', function (e) {
    if (!edOn()) return;
    var tx = todoAtCaret();
    if (!tx && e.target && e.target.closest) tx = e.target.closest('.k-todo-tx');
    if (!tx) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      split(tx);
      return;
    }
    if (e.key === 'Backspace') {
      if ((tx.textContent || '').trim()) return;
      e.preventDefault();
      dropTodo(tx);
    }
  }, true);

  document.addEventListener('click', function (e) {
    var box = e.target && e.target.closest ? e.target.closest('.k-todo-box') : null;
    if (!box) return;
    if (!edOn()) return;
    e.preventDefault(); e.stopPropagation();
    var todo = box.closest('.k-todo');
    if (!todo) return;
    try { undoPush('شطب بند'); } catch (x) {}
    todo.setAttribute('data-done', todo.getAttribute('data-done') === '1' ? '0' : '1');
    save();
  }, true);

  function wire() {
    var b = document.getElementById('kTodoBtn');
    if (!b || b.__w) return;
    b.__w = 1;
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); insertTodo(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
  wire();
  window.addEventListener('load', wire);
})();


/* ================= جسر التطبيق (SawanihApp) ================= */
try {
  window.SawanihApp = {
    snapshot: function () {
      return {
        entries: JSON.parse(JSON.stringify(S.entries || [])),
        folders: JSON.parse(JSON.stringify(S.noteFolders || [])),
        settings: JSON.parse(JSON.stringify(S.settings || {})),
        pins: JSON.parse(JSON.stringify(S.pins || []))
      };
    },
    apply: function (d) {
      if (!d) return false;
      var before = JSON.stringify([S.entries, S.noteFolders, S.settings, S.pins]);
      if (d.entries) S.entries = d.entries;
      if (d.folders) S.noteFolders = d.folders;
      if (d.settings) S.settings = Object.assign({}, S.settings || {}, d.settings);
      if (d.pins) S.pins = d.pins;
      var after = JSON.stringify([S.entries, S.noteFolders, S.settings, S.pins]);
      if (before === after) return false;
      try { saveNow(); } catch (e) {}
      try {
        if (d.settings) {
          if (S.settings && S.settings.theme) document.documentElement.dataset.theme = S.settings.theme;
          try { applyEntryFont(); } catch (e) {}
          try { applyPage((ed.entry && ed.entry.page) || S.settings.pageStyle); } catch (e) {}
          try { if (typeof kApplyBg === 'function') kApplyBg(); } catch (e) {}
          try { if (typeof kApplyView === 'function') kApplyView(); } catch (e) {}
          try { if (typeof kThemeGrid === 'function' && document.getElementById('kThemes')) kThemeGrid(document.getElementById('kThemes')); } catch (e) {}
        }
      } catch (e) {}
      try { renderEntries(); } catch (e) {}
      return true;
    },
    getBlob: function (k) { try { return getBlob(k); } catch (e) { return Promise.resolve(null); } },
    putBlob: function (k, v) { try { return putBlob(k, v); } catch (e) { return Promise.resolve(); } },
    hydrate: function () { try { hydrateInline(document); renderEntries(); } catch (e) {} },
    toast: function (m) { try { toast(m); } catch (e) {} },
    toastAction: function (msg, label, fn) {
      try {
        var n = document.getElementById('autoNote');
        if (!n) { toast(msg); return; }
        n.innerHTML = '<span class="an-txt">' + esc(msg) + '</span>';
        var b = el('button', 'an-undo', label || 'تراجع');
        b.addEventListener('click', function (ev) {
          ev.stopPropagation();
          n.classList.remove('on');
          clearTimeout(noteT);
          try { fn(); } catch (x) {}
        });
        n.appendChild(b);
        n.classList.add('on');
        clearTimeout(noteT);
        noteT = setTimeout(function () { n.classList.remove('on'); }, 5000);
      } catch (e) { try { toast(msg); } catch (x) {} }
    },
    openSheet: function (html, fn) { try { openSheet(html, fn); } catch (e) {} },
    sheetHead: function (a, b) { try { return sheetHead(a, b); } catch (e) { return ''; } },
    closeSheet: function () { try { closeSheet(); } catch (e) {} }
  };
} catch (e) {}

})();

/* PHYSICIST AHMED · تطبيق الهوية — منطق التطبيق
   كل البيانات محلية في localStorage تحت المفتاح pa.v1. مفيش أي شبكة غير تحميل ملفات التطبيق. */
(function () {
  'use strict';

  var KEY = 'pa.v1';
  var VERSION = 2;

  /* ===== ثوابت من دليل الهوية ===== */
  var SERIES = [
    { id: 'asas',  name: 'أساسيات',          eps: 12, about: 'المفاهيم اللي كل حاجة مبنية عليها' },
    { id: 'mech',  name: 'ميكانيكا',          eps: 16, about: 'الحركة والقوى والطاقة' },
    { id: 'em',    name: 'كهربا ومغناطيسية', eps: 14, about: 'الدواير والمجال' },
    { id: 'waves', name: 'موجات وبصريات',    eps: 10, about: 'الصوت والضوء' }
  ];
  var STATUS = ['فكرة', 'بكتب', 'جاهز', 'اتنشر'];

  var STEPS = [
    { k: 'q',          name: 'السؤال',              time: '٤٥ ثانية',   hint: 'حاجة من الحياة بتفتح الفيديو. «ليه القمر مش بيقع؟»' },
    { k: 'intuition',  name: 'الحدس',               time: '٢ دقيقة',    hint: 'إجابة مبدئية غلط بصوت عالي، عشان المشاهد يشعر إنه مكانه.' },
    { k: 'board',      name: 'السبورة',             time: '٤–٦ دقايق',  hint: 'الرسم والخطوات، وإيدك بتكتب. ده قلب الفيديو.' },
    { k: 'experiment', name: 'التجربة أو المحاكاة', time: '١–٣ دقايق',  hint: 'حاجة بتتحرك قدامه، بتثبت اللي اتكتب.' },
    { k: 'equation',   name: 'المعادلة',            time: '١–٢ دقيقة',  hint: 'بتظهر من الرسم، مش من السماء. كل رمز بيتشرح.' },
    { k: 'problem',    name: 'المسألة والتثبيت',    time: '٢–٣ دقايق',  hint: 'مسألة واحدة كاملة، وبعدها خلاصة في تلات سطور.' }
  ];

  var CHECKS = [
    { k: 'intro',   t: 'الإنترو ٩ ثواني أو أقل',              sub: 'بيفتح على السبورة على طول، مش على شاشة لوجو' },
    { k: 'len',     t: 'مدة الحلقة بين ١٢ و٢٥ دقيقة',          sub: 'اكتب المدة النهائية تحت، والتطبيق بيتأكد لوحده' },
    { k: 'six',     t: 'الست خطوات بالترتيب',                  sub: 'سؤال · حدس · سبورة · تجربة · معادلة · مسألة' },
    { k: 'music',   t: 'مفيش موسيقى في أي جزء',                sub: 'حتى في الإنترو. الصوت طبيعي بس' },
    { k: 'women',   t: 'مفيش تصوير نساء',                      sub: 'قاعدة ثابتة في القناة' },
    { k: 'thumb',   t: 'الثامبنيل كلمة واحدة كبيرة',           sub: 'مش جملة. كلمة. ومقروءة في ٢٤٠ بكسل' },
    { k: 'logo',    t: 'اللوجو صغير وثابت في الركن',           sub: 'شمال تحت، ٦٪ من العرض، في كل فيديو' },
    { k: 'plate',   t: 'نيم بليت لكل قسم',                     sub: 'لوور ثيرد ٨ ثواني كل ٣–٤ دقايق' },
    { k: 'end',     t: 'إند كارد فيه اللي بعده والسلوجان',      sub: '«افهم الفيزياء مرة واحدة»' },
    { k: 'problem', t: 'مسألة أو سؤال في آخر الفيديو',          sub: 'ده الدليل على السلوجان' }
  ];

  var WEEKS = [
    { w: '١–٢',   work: 'الأصول: اللوجو، الغلاف، الصورة، القوالب', out: 'كل الملفات جاهزة' },
    { w: '٣–٤',   work: 'تصوير أول فيديوين + ٤ شورتس',            out: 'بنك محتوى ٣ أسابيع' },
    { w: '٥–٦',   work: 'النشر الثابت + قراءة أول أرقام',          out: 'معرفة نسبة النقر الحقيقية' },
    { w: '٧–٨',   work: 'تجربة قالب صورة مصغرة تاني',              out: 'مقارنة بين قالبين' },
    { w: '٩–١٠',  work: 'أول سلسلة بترتيب واضح',                   out: '٤ حلقات مترابطة' },
    { w: '١١–١٢', work: 'مراجعة ٩٠ يوم + قرار الاستمرار',          out: 'خطة الربع التاني' }
  ];

  var SEED = [
    'السرعة والعجلة', 'قوانين نيوتن التلاتة', 'الشغل والطاقة', 'كمية الحركة',
    'الجاذبية', 'الحركة الدائرية', 'الكهربا الساكنة', 'التيار',
    'المغناطيسية', 'الموجات', 'الضوء والانعكاس', 'العدسات'
  ];

  /* ===== أدوات ===== */
  var AR = '٠١٢٣٤٥٦٧٨٩';
  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function initial(t) {
    var x = String(t || '').trim().replace(/^(ال|و|ف)/, '');
    return x.charAt(0) || '؟';
  }
  function words(s) { s = (s || '').trim(); return s ? s.split(/\s+/).length : 0; }
  function seriesById(id) { for (var i = 0; i < SERIES.length; i++) if (SERIES[i].id === id) return SERIES[i]; return null; }
  function seriesName(id) { var s = seriesById(id); return s ? s.name : ''; }
  function timeLabel(d) {
    try {
      return new Intl.DateTimeFormat('ar-EG', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' }).format(d);
    } catch (e) { return ''; }
  }
  function dayLabel(d) {
    try {
      return new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Cairo' }).format(d);
    } catch (e) { return ''; }
  }
  function cairoTodayISO() {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    } catch (e) { return new Date().toISOString().slice(0, 10); }
  }
  function isoToNoon(iso) { return new Date(iso + 'T12:00:00Z'); }
  function daysBetween(aISO, bISO) { return Math.round((isoToNoon(bISO) - isoToNoon(aISO)) / 86400000); }

  /* ===== الحالة ===== */
  var state = load();

  function fresh() {
    return { version: VERSION, ideas: [], scripts: [], episodes: [], checks: {}, planStart: cairoTodayISO(), seeded: false };
  }
  function load() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { raw = null; }
    var s = null;
    if (raw) { try { s = JSON.parse(raw); } catch (e) { s = null; } }
    if (!s || (s.version !== VERSION && s.version !== 1)) s = fresh();
    if (s.version === 1) {
      Object.keys(s.checks || {}).forEach(function (k) {
        var c = s.checks[k];
        if (c && c.minutes !== undefined && c.dur === undefined) c.dur = c.minutes;
      });
    }
    s.version = VERSION;
    if (!Array.isArray(s.ideas)) s.ideas = [];
    if (!Array.isArray(s.scripts)) s.scripts = [];
    if (!Array.isArray(s.episodes)) s.episodes = [];
    if (!s.checks || typeof s.checks !== 'object') s.checks = {};
    if (!s.planStart) s.planStart = cairoTodayISO();
    if (!s.seeded) { seed(s); s.seeded = true; }
    return s;
  }
  function seed(s) {
    var now = new Date().toISOString();
    SEED.forEach(function (t, i) {
      s.ideas.push({
        id: uid() + i, title: t, note: '',
        series: '', status: 'فكرة', created: now, updated: now
      });
    });
  }
  var saveTimer = null, savedAt = null;
  function save(now) {
    clearTimeout(saveTimer);
    if (now) { persist(); return; }
    saveTimer = setTimeout(persist, 450);
  }
  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); savedAt = new Date(); }
    catch (e) { toast('مش قادر أحفظ — مساحة المتصفح ممكن تكون مليانة'); }
  }

  /* ===== واجهة عامة ===== */
  var app = $('#app');
  var toastTimer = null;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2600);
  }

  var sheetEl = $('#sheet'), sheetBody = $('#sheet-body'), sheetFoot = $('#sheet-foot'), sheetTitle = $('#sheet-title');
  var sheetActions = {};
  function openSheet(title, bodyHTML, actions) {
    sheetTitle.textContent = title;
    sheetBody.innerHTML = bodyHTML;
    sheetActions = {};
    sheetFoot.innerHTML = '';
    (actions || []).forEach(function (a, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn ' + (a.cls || 'ghost');
      b.textContent = a.label;
      b.dataset.act = String(i);
      sheetActions[i] = a.onClick;
      sheetFoot.appendChild(b);
    });
    sheetEl.hidden = false;
    var first = sheetBody.querySelector('input,textarea,select');
    if (first) setTimeout(function () { first.focus(); }, 60);
  }
  function closeSheet() { sheetEl.hidden = true; sheetBody.innerHTML = ''; sheetFoot.innerHTML = ''; sheetActions = {}; }

  sheetEl.addEventListener('click', function (e) {
    var c = e.target.closest('[data-close]');
    if (c) { closeSheet(); return; }
    var a = e.target.closest('[data-act]');
    if (a && sheetActions[a.dataset.act]) sheetActions[a.dataset.act]();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !sheetEl.hidden) closeSheet(); });

  /* ===== الراوتر ===== */
  var route = 'home';
  function parseHash() {
    var h = (location.hash || '#home').replace(/^#/, '');
    var parts = h.split('/');
    return { name: parts[0] || 'home', arg: parts[1] || '' };
  }
  function render() {
    var r = parseHash();
    route = r.name;
    $$('#tabbar a').forEach(function (a) {
      var t = a.dataset.tab;
      var on = t === route || (t === 'script' && route === 'script');
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    window.scrollTo(0, 0);
    if (route === 'ideas') renderIdeas();
    else if (route === 'script') { if (r.arg) renderEditor(r.arg); else renderScripts(); }
    else if (route === 'check') renderCheck();
    else if (route === 'calendar') renderPlan();
    else if (route === 'library') renderLibrary();
    else renderHome();
  }
  window.addEventListener('hashchange', render);

  /* ===== الرئيسية ===== */
  function renderHome() {
    var published = state.episodes.filter(function (e) { return e.status === 'منشور'; }).length;
    var slots = upcomingSlots(2).map(function (x) {
      var hit = epsOn(x.iso).filter(function (e) { return e.kind === x.kind; })[0];
      return { iso: x.iso, kind: x.kind, ep: hit };
    });
    var checksDone = Object.keys(state.checks).length;

    var swatches = [
      { n: 'الحبر', c: '#0B1B17', u: 'خلفيات الفيديو والنص الأساسي', core: 1 },
      { n: 'أخضر السبورة', c: '#1A4A38', u: 'اللون الأساسي، الخلفية، الأزرار', core: 1 },
      { n: 'الكريمي', c: '#F5F0E2', u: 'الورق، النص على الغامق', core: 1 },
      { n: 'الأمبر', c: '#E9B44C', u: 'التأكيد: رقم، كلمة، سهم. أقل من ١٠٪', core: 1 },
      { n: 'الغبار', c: '#C9C2AE', u: 'خطوط فاصلة ونص ثانوي', core: 0 },
      { n: 'النعناعي', c: '#7FD1B9', u: 'معلومات مساعدة، روابط', core: 0 },
      { n: 'الصدأ', c: '#C2543A', u: 'تحذير، ممنوع، غلط', core: 0 }
    ].map(function (s) {
      return '<div class="sw"><span class="box" style="background:' + s.c + '"></span><span>' +
        '<b>' + s.n + (s.core ? '<span class="core">أساسي</span>' : '') + '</b>' +
        '<code>' + s.c + '</code><span class="use">' + s.u + '</span></span></div>';
    }).join('');

    app.innerHTML =
      '<section class="screen">' +
        '<div class="brand-card">' +
          '<svg class="logo" aria-hidden="true"><use href="#i-orbit"/></svg>' +
          '<div class="name-en">PHYSICIST AHMED</div>' +
          '<div class="name-ar">أحمد حشمت</div>' +
          '<div class="slogan">افهم الفيزياء مرة واحدة</div>' +
          '<div class="tagline">الفيزياء على السبورة: شرح بلغة مصرية، مسألة مسألة، للطالب اللي عايز يفهم.</div>' +
          '<div class="handle">@PhysicistAhmed</div>' +
          '<div class="rule-note">الرقعة في التوقيع بس — مش لنص بيتقرا بسرعة</div>' +
        '</div>' +

        '<div class="card">' +
          '<div class="card-h"><h2>الجاي في الخطة</h2><a class="tag" href="#calendar">التخطيط ←</a></div>' +
          slots.map(function (s, i) {
            var inner =
              '<span class="day"><b>' + ar(isoDate(s.iso).getUTCDate()) + '</b><span>' + fmtD(s.iso, { month: 'short' }) + '</span></span>' +
              '<span class="what"><b>' + (s.iso === cairoTodayISO() ? 'النهاردة · ' : '') + fmtD(s.iso, { weekday: 'long' }) + ' · ' + kindLabel(s.kind) + '</b>' +
                '<span>' + (s.ep ? esc(s.ep.title || 'بدون عنوان') + (s.ep.dur ? ' · ' + durLabel(s.ep) : '') : 'مفيش حلقة متخططة — دوس تضيف') + '</span></span>' +
              (s.ep ? '<span class="pill ' + statusCls(s.ep.status) + '"><i></i>' + esc(s.ep.status) + '</span>' : '<span class="pill none">+ أضف</span>');
            return '<button class="slot' + (i === 0 ? ' next' : '') + '" ' +
              (s.ep ? 'data-ep="' + s.ep.id + '"' : 'data-add="' + s.iso + '" data-kind="' + s.kind + '"') + '>' + inner + '</button>';
          }).join('') +
          '<div class="tiny muted" style="margin-top:8px">طويل الخميس، شورت السبت. الثبات أهم من اليوم نفسه.</div>' +
        '</div>' +

        '<div class="stats" style="margin-bottom:14px">' +
          '<div class="stat"><b>' + ar(state.episodes.length) + '</b><span>حلقة متخططة</span></div>' +
          '<div class="stat"><b>' + ar(published) + '</b><span>منشورة</span></div>' +
          '<div class="stat"><b>' + ar(state.ideas.length) + '</b><span>فكرة في البنك</span></div>' +
        '</div>' +

        '<div class="card">' +
          '<div class="card-h"><h2>الألوان</h2><span class="tag">قسم ٠٦</span></div>' +
          '<div class="swgrid">' + swatches + '</div>' +
          '<div class="tiny muted" style="margin-top:10px">الأمبر تأكيد واحد لكل شاشة، مش أكتر من ١٠٪. لو كل حاجة أمبر، مفيش حاجة مهمة.</div>' +
        '</div>' +

        '<div class="card">' +
          '<div class="card-h"><h2>الخطوط</h2><span class="tag">قسم ٠٧</span></div>' +
          '<div class="frow s-ruqaa"><div class="top"><span class="fname">AREF RUQAA</span></div>' +
            '<div class="sample">افهم الفيزياء مرة واحدة</div>' +
            '<div class="note">التوقيع والإند كارد بس. مش لنص سريع القراية.</div></div>' +
          '<div class="frow s-alex"><div class="top"><span class="fname">ALEXANDRIA</span></div>' +
            '<div class="sample">ميكانيكا ٠٣</div>' +
            '<div class="note">العناوين الفرعية، الأرقام الكبيرة، أسماء السلاسل.</div></div>' +
          '<div class="frow s-plex"><div class="top"><span class="fname">IBM PLEX SANS ARABIC</span></div>' +
            '<div class="sample">مسألة واحدة بتتحل قدامك.</div>' +
            '<div class="note">النص الطويل، الوصف، التعليقات المثبتة.</div></div>' +
          '<div class="frow s-lat"><div class="top"><span class="fname">SORA</span></div>' +
            '<div class="sample">12–25 min · @PhysicistAhmed</div>' +
            '<div class="note">الأرقام والأسماء الإنجليزية والـhandle.</div></div>' +
        '</div>' +

        '<div class="card">' +
          '<div class="card-h"><h2>قواعد مش بتتغير</h2><a class="tag" href="#library">المكتبة ←</a></div>' +
          '<div class="small">' +
            '· إنترو ٩ ثواني، وبيفتح على السبورة مش على لوجو.<br>' +
            '· حلقة ١٢–٢٥ دقيقة في ست خطوات.<br>' +
            '· مفيش موسيقى، ومفيش تصوير نساء.<br>' +
            '· الثامبنيل كلمة واحدة كبيرة، واللوجو صغير ثابت في الركن.<br>' +
            '· نيم بليت لكل قسم، وإند كارد، ومسألة في الآخر.<br>' +
            '· فيديو طويل الخميس، شورت السبت.' +
          '</div>' +
        '</div>' +

        '<div class="card plain">' +
          '<div class="card-h"><h2>ابدأ من هنا</h2></div>' +
          '<div class="small muted" style="margin-bottom:12px">' +
            (checksDone ? 'عندك ' + ar(checksDone) + ' قائمة تحقق محفوظة.' : 'بنك الأفكار متعبّي بـ١٢ عنوان من الدليل — حوّل واحدة لحلقة وابدأ.') +
          '</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
            '<button class="btn primary" data-go="idea-new">+ فكرة</button>' +
            '<button class="btn" data-go="script-new">+ سكربت</button>' +
            '<a class="btn ghost" href="#calendar">التخطيط</a>' +
          '</div>' +
        '</div>' +
      '</section>';
  }

  /* ===== الأفكار ===== */
  var ideasFilter = { status: 'الكل', series: 'الكل', q: '' };

  function renderIdeas() {
    var list = state.ideas.slice().sort(function (a, b) { return (b.updated || '').localeCompare(a.updated || ''); });
    if (ideasFilter.status !== 'الكل') list = list.filter(function (i) { return i.status === ideasFilter.status; });
    if (ideasFilter.series !== 'الكل') list = list.filter(function (i) { return (i.series || '') === ideasFilter.series; });
    if (ideasFilter.q) {
      var q = ideasFilter.q.trim();
      list = list.filter(function (i) { return (i.title + ' ' + (i.note || '')).indexOf(q) > -1; });
    }

    var statusChips = ['الكل'].concat(STATUS).map(function (s) {
      return '<button class="chip" data-fstatus="' + esc(s) + '" aria-pressed="' + (ideasFilter.status === s) + '">' + s + '</button>';
    }).join('');
    var seriesChips = ['الكل'].concat(SERIES.map(function (s) { return s.name; })).map(function (s) {
      return '<button class="chip" data-fseries="' + esc(s) + '" aria-pressed="' + (ideasFilter.series === s) + '">' + s + '</button>';
    }).join('');

    var rows = list.map(function (i) {
      var si = STATUS.indexOf(i.status);
      return '<div class="row" data-idea="' + i.id + '">' +
        '<span class="thumb">' + esc(initial(i.title)) + '</span>' +
        '<span class="grow"><span class="t">' + esc(i.title) + '</span>' +
          '<span class="m">' + (i.note ? esc(i.note) : 'بدون ملاحظة') + '</span>' +
          '<span style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap">' +
            '<span class="pill s' + si + '"><i></i>' + esc(i.status) + '</span>' +
            (i.series ? '<span class="pill series">' + esc(seriesName(i.series)) + '</span>' : '<span class="pill none">بدون سلسلة</span>') +
          '</span>' +
        '</span>' +
        '<svg class="chev"><use href="#i-chev"/></svg>' +
      '</div>';
    }).join('');

    app.innerHTML =
      '<section class="screen">' +
        '<div class="screen-head"><div><h1>بنك الأفكار</h1>' +
          '<div class="sub">' + ar(state.ideas.length) + ' فكرة · ' + ar(state.ideas.filter(function (i) { return i.status === 'جاهز'; }).length) + ' جاهزة</div></div></div>' +
        (state.ideas.some(function (i) { return !i.series; }) ?
          '<div class="tiny muted" style="margin:-4px 0 10px">الـ١٢ عنوان دول من «أول ١٢ عنوان» في الدليل (قسم ٢٤). ظبّط لكل واحدة سلسلتها.</div>' : '') +
        '<div class="search"><svg><use href="#i-search"/></svg>' +
          '<input type="text" id="idea-search" placeholder="دوّر على فكرة" value="' + esc(ideasFilter.q) + '"></div>' +
        '<div class="chips">' + statusChips + '</div>' +
        '<div class="chips">' + seriesChips + '</div>' +
        (rows ? rows : '<div class="empty"><span class="big">مفيش أفكار هنا</span>غيّر الفلتر أو ضيف فكرة جديدة.</div>') +
        '<button class="fab" data-go="idea-new" aria-label="فكرة جديدة"><svg><use href="#i-plus"/></svg></button>' +
      '</section>';
  }

  function ideaSheet(id) {
    var idea = id ? state.ideas.filter(function (i) { return i.id === id; })[0] : null;
    var isNew = !idea;
    idea = idea || { id: '', title: '', note: '', series: '', status: 'فكرة' };
    var seriesOpts = '<option value="">بدون سلسلة</option>' + SERIES.map(function (s) {
      return '<option value="' + s.id + '"' + (idea.series === s.id ? ' selected' : '') + '>' + s.name + ' (' + ar(s.eps) + ' حلقة)</option>';
    }).join('');
    var statusOpts = STATUS.map(function (s) {
      return '<option' + (idea.status === s ? ' selected' : '') + '>' + s + '</option>';
    }).join('');

    openSheet(isNew ? 'فكرة جديدة' : 'تعديل الفكرة',
      '<label class="field"><span>العنوان</span><input type="text" id="f-title" value="' + esc(idea.title) + '" placeholder="مثال: ليه السماء زرقاء؟"></label>' +
      '<label class="field"><span>ملاحظة</span><textarea id="f-note" placeholder="الزاوية، المسألة، أي حاجة تحب تفتكرها">' + esc(idea.note) + '</textarea></label>' +
      '<label class="field"><span>السلسلة</span><select id="f-series">' + seriesOpts + '</select></label>' +
      '<label class="field"><span>الحالة</span><select id="f-status">' + statusOpts + '</select></label>' +
      (isNew ? '' :
        '<div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap">' +
          '<button class="btn sm" id="idea-to-episode">حوّلها لحلقة في الخطة</button>' +
          '<button class="btn sm ghost" id="idea-to-script">اعمل سكربت من الفكرة</button>' +
          '<button class="btn sm danger" data-del="' + idea.id + '">امسح الفكرة</button>' +
        '</div>'),
      [
        { label: isNew ? 'ضيف' : 'احفظ', cls: 'primary', onClick: function () {
            var title = $('#f-title').value.trim();
            if (!title) { toast('اكتب عنوان الفكرة الأول'); return; }
            var now = new Date().toISOString();
            if (isNew) {
              state.ideas.push({ id: uid(), title: title, note: $('#f-note').value.trim(), series: $('#f-series').value, status: $('#f-status').value, created: now, updated: now });
            } else {
              var t = state.ideas.filter(function (i) { return i.id === idea.id; })[0];
              t.title = title; t.note = $('#f-note').value.trim(); t.series = $('#f-series').value; t.status = $('#f-status').value; t.updated = now;
            }
            save(true); closeSheet(); render(); toast(isNew ? 'الفكرة اتضافت' : 'اتحفظ');
          } },
        { label: 'قفل', onClick: closeSheet }
      ]);

    var toEp = sheetBody.querySelector('#idea-to-episode');
    if (toEp) toEp.addEventListener('click', function () {
      var slot = nextFreeSlot('long');
      var now = new Date().toISOString();
      var ep = {
        id: uid(), title: $('#f-title').value.trim() || idea.title, series: $('#f-series').value,
        kind: 'long', date: slot.iso, status: 'فكرة', dur: '', scriptId: '', ideaId: idea.id, created: now, updated: now
      };
      state.episodes.push(ep);
      var src = state.ideas.filter(function (i) { return i.id === idea.id; })[0];
      if (src) { src.status = 'بكتب'; src.updated = now; }
      save(true); closeSheet(); pendingEp = ep.id; location.hash = '#calendar';
      if (location.hash === '#calendar') { var pid = pendingEp; pendingEp = ''; episodeSheet(pid); }
    });

    var toScript = sheetBody.querySelector('#idea-to-script');
    if (toScript) toScript.addEventListener('click', function () {
      var now = new Date().toISOString();
      var sc = { id: uid(), ideaId: idea.id, title: $('#f-title').value.trim() || idea.title,
                 series: $('#f-series').value, ep: '', q: '', intuition: '', board: '', experiment: '', equation: '', problem: '',
                 created: now, updated: now };
      state.scripts.push(sc);
      var src = state.ideas.filter(function (i) { return i.id === idea.id; })[0];
      if (src) { src.status = $('#f-status').value === 'فكرة' ? 'بكتب' : $('#f-status').value; src.updated = now; }
      save(true); closeSheet(); location.hash = '#script/' + sc.id;
    });

    var del = sheetBody.querySelector('[data-del]');
    if (del) del.addEventListener('click', function () {
      state.ideas = state.ideas.filter(function (i) { return i.id !== idea.id; });
      save(true); closeSheet(); render(); toast('الفكرة اتمسحت');
    });
  }

  /* ===== السكربت ===== */
  function scriptProgress(s) {
    var filled = STEPS.filter(function (st) { return (s[st.k] || '').trim().length > 0; }).length;
    var w = STEPS.reduce(function (n, st) { return n + words(s[st.k]); }, 0);
    return { filled: filled, words: w };
  }

  function renderScripts() {
    var list = state.scripts.slice().sort(function (a, b) { return (b.updated || '').localeCompare(a.updated || ''); });
    var rows = list.map(function (s) {
      var p = scriptProgress(s);
      var meta = [s.series ? seriesName(s.series) + (s.ep ? ' · حلقة ' + ar(s.ep) : '') : 'بدون سلسلة',
                  ar(p.filled) + '/٦ خطوات', ar(p.words) + ' كلمة'].join(' · ');
      return '<div class="row" data-script="' + s.id + '">' +
        '<span class="thumb">' + ar(p.filled) + '</span>' +
        '<span class="grow"><span class="t">' + esc(s.title || 'سكربت بدون عنوان') + '</span>' +
        '<span class="m">' + meta + '</span></span>' +
        '<svg class="chev"><use href="#i-chev"/></svg></div>';
    }).join('');

    app.innerHTML =
      '<section class="screen">' +
        '<div class="screen-head"><div><h1>السكربت</h1><div class="sub">قالب الست خطوات · بيتحفظ لوحده</div></div></div>' +
        '<div class="card plain">' +
          '<div class="small muted">القالب من قسم ١٢ في الدليل: سؤال ٤٥ ثانية، حدس دقيقتين، سبورة ٤–٦ دقايق، تجربة ١–٣، معادلة ١–٢، مسألة وتثبيت ٢–٣. المجموع ١٢–١٨ دقيقة تقريبًا، والخلاصة في تلات سطور جوه خطوة المسألة.</div>' +
        '</div>' +
        (rows || '<div class="empty"><span class="big">مفيش سكربتات لسه</span>ابدأ سكربت من فكرة موجودة أو من الصفر.</div>') +
        '<button class="fab" data-go="script-new" aria-label="سكربت جديد"><svg><use href="#i-plus"/></svg></button>' +
      '</section>';
  }

  function newScriptSheet() {
    var opts = '<option value="">بدون سلسلة</option>' + SERIES.map(function (s) {
      return '<option value="' + s.id + '">' + s.name + ' (' + ar(s.eps) + ' حلقة)</option>';
    }).join('');
    var ideaOpts = '<option value="">—</option>' + state.ideas.map(function (i) {
      return '<option value="' + i.id + '">' + esc(i.title) + '</option>';
    }).join('');

    openSheet('سكربت جديد',
      '<label class="field"><span>من فكرة موجودة؟ (اختياري)</span><select id="s-idea">' + ideaOpts + '</select></label>' +
      '<label class="field"><span>عنوان الحلقة</span><input type="text" id="s-title" placeholder="مثال: ليه القمر مش بيقع؟"></label>' +
      '<div class="step-meta">' +
        '<label class="field"><span>السلسلة</span><select id="s-series">' + opts + '</select></label>' +
        '<label class="field"><span>رقم الحلقة</span><input type="number" id="s-ep" min="1" max="99" inputmode="numeric" placeholder="٣"></label>' +
      '</div>',
      [{ label: 'ابدأ', cls: 'primary', onClick: function () {
          var ideaId = $('#s-idea').value;
          var title = $('#s-title').value.trim();
          if (!title && ideaId) {
            var idea = state.ideas.filter(function (i) { return i.id === ideaId; })[0];
            title = idea ? idea.title : '';
          }
          if (!title) { toast('اكتب عنوان الحلقة'); return; }
          var now = new Date().toISOString();
          var s = { id: uid(), ideaId: ideaId, title: title, series: $('#s-series').value, ep: $('#s-ep').value || '',
                    q: '', intuition: '', board: '', experiment: '', equation: '', problem: '', created: now, updated: now };
          state.scripts.push(s);
          if (ideaId) {
            var idea2 = state.ideas.filter(function (i) { return i.id === ideaId; })[0];
            if (idea2 && idea2.status === 'فكرة') idea2.status = 'بكتب';
          }
          save(true); closeSheet(); location.hash = '#script/' + s.id;
        } },
       { label: 'قفل', onClick: closeSheet }]);

    var sel = $('#s-idea');
    sel.addEventListener('change', function () {
      var idea = state.ideas.filter(function (i) { return i.id === sel.value; })[0];
      if (idea) {
        if (!$('#s-title').value) $('#s-title').value = idea.title;
        if (idea.series) $('#s-series').value = idea.series;
      }
    });
  }

  function renderEditor(id) {
    var s = state.scripts.filter(function (x) { return x.id === id; })[0];
    if (!s) { location.hash = '#script'; return; }
    var seriesOpts = '<option value="">بدون سلسلة</option>' + SERIES.map(function (x) {
      return '<option value="' + x.id + '"' + (s.series === x.id ? ' selected' : '') + '>' + x.name + '</option>';
    }).join('');

    var stepsHTML = STEPS.map(function (st, i) {
      return '<div class="step">' +
        '<div class="step-h"><span class="n">' + ar(i + 1) + '</span><span class="name">' + st.name + '</span>' +
        '<span class="time">' + st.time + '</span></div>' +
        '<div class="hint">' + st.hint + '</div>' +
        '<textarea data-step="' + st.k + '" placeholder="اكتب هنا…">' + esc(s[st.k] || '') + '</textarea>' +
      '</div>';
    }).join('');

    app.innerHTML =
      '<section class="screen">' +
        '<div class="screen-head"><div><h1>محرر السكربت</h1>' +
          '<div class="savebar" id="savebar"><span class="dot"></span><span id="saveText">كل حاجة محفوظة</span></div></div>' +
          '<a class="btn sm ghost" href="#script">كل السكربتات</a></div>' +

        '<div class="card">' +
          '<label class="field"><span>عنوان الحلقة</span><input type="text" data-meta="title" value="' + esc(s.title) + '"></label>' +
          '<div class="step-meta">' +
            '<label class="field"><span>السلسلة</span><select data-meta="series">' + seriesOpts + '</select></label>' +
            '<label class="field"><span>رقم الحلقة</span><input type="number" data-meta="ep" min="1" max="99" inputmode="numeric" value="' + esc(s.ep) + '"></label>' +
          '</div>' +
          '<div class="tiny muted" id="wordCount"></div>' +
        '</div>' +

        stepsHTML +

        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:14px 0 6px">' +
          '<a class="btn primary" href="#check" data-check-for="' + (s.episodeId || s.id) + '">قائمة التحقق قبل النشر</a>' +
          '<button class="btn ghost" data-go="del-script" data-id="' + s.id + '">امسح السكربت</button>' +
        '</div>' +
        '<div class="tiny muted">القالب من قسم ١٢، والقواعد من قسم ٢٤ في الدليل. قائمة التحقق من الأقسام ١١، ١٢، ٣٠.</div>' +
      '</section>';

    updateWords();
    var bar = $('#savebar'), txt = $('#saveText');
    var pending = false;

    function markSaving() {
      pending = true;
      bar.classList.add('saving');
      txt.textContent = 'بيتحفظ…';
    }
    function markSaved() {
      pending = false;
      bar.classList.remove('saving');
      txt.textContent = 'اتحفظ · ' + timeLabel(new Date());
    }

    var t = null;
    var screenEl = app.querySelector('.screen');
    screenEl.addEventListener('input', function onInput(e) {
      var step = e.target.dataset.step, meta = e.target.dataset.meta;
      if (!step && !meta) return;
      if (step) s[step] = e.target.value;
      if (meta === 'title') s.title = e.target.value;
      if (meta === 'series') s.series = e.target.value;
      if (meta === 'ep') s.ep = e.target.value;
      s.updated = new Date().toISOString();
      markSaving();
      updateWords();
      clearTimeout(t);
      t = setTimeout(function () { persist(); markSaved(); }, 600);
    });

    function updateWords() {
      var p = scriptProgress(s);
      $('#wordCount').textContent = ar(p.filled) + ' من ٦ خطوات متكتبة · ' + ar(p.words) + ' كلمة';
    }
  }

  /* ===== قبل النشر ===== */
  var checkFor = '';
  function renderCheck() {
    var eps = state.episodes.slice().sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
    var loose = state.scripts.filter(function (s) { return !s.episodeId; });
    var known = epById(checkFor) || state.scripts.filter(function (s) { return s.id === checkFor; })[0];
    if (!checkFor || (checkFor !== '__general' && !known)) {
      var today = cairoTodayISO();
      var upcoming = state.episodes.filter(function (e) { return (e.date || '') >= today; })
        .sort(function (a, b) { return (a.date || '').localeCompare(b.date || ''); })[0];
      checkFor = upcoming ? upcoming.id : (eps.length ? eps[0].id : (loose.length ? loose[0].id : '__general'));
    }
    var ep = epById(checkFor);
    var isShort = !!(ep && ep.kind === 'short');
    var c = state.checks[checkFor] || { done: {}, dur: '', notes: '' };
    var doneCount = CHECKS.filter(function (x) { return c.done[x.k]; }).length;
    var pct = Math.round(doneCount / CHECKS.length * 100);

    var epOpts = eps.map(function (e) {
      return '<option value="' + e.id + '"' + (checkFor === e.id ? ' selected' : '') + '>' +
        fmtD(e.date, { day: 'numeric', month: 'short' }) + ' · ' + esc(e.title || 'بدون عنوان') + '</option>';
    }).join('');
    var scOpts = loose.map(function (s) {
      return '<option value="' + s.id + '"' + (checkFor === s.id ? ' selected' : '') + '>' + esc(s.title || 'سكربت بدون عنوان') + '</option>';
    }).join('');
    var opts = (epOpts ? '<optgroup label="الحلقات">' + epOpts + '</optgroup>' : '') +
               (scOpts ? '<optgroup label="سكربتات من غير حلقة">' + scOpts + '</optgroup>' : '') +
               '<option value="__general"' + (checkFor === '__general' ? ' selected' : '') + '>قائمة عامة</option>';

    var items = CHECKS.map(function (x) {
      var on = !!c.done[x.k];
      var t = x.t, sub = x.sub;
      if (x.k === 'len') {
        t = isShort ? 'مدة الشورت بين ٣٠ و٦٠ ثانية' : 'مدة الحلقة بين ١٢ و٢٥ دقيقة';
        sub = 'اكتب المدة تحت، والتطبيق بيتأكد لوحده';
      }
      return '<div class="ck" role="checkbox" tabindex="0" aria-checked="' + on + '" data-ck="' + x.k + '">' +
        '<span class="box"><svg><use href="#i-check"/></svg></span>' +
        '<span class="txt">' + t + '<span class="sub">' + sub + '</span></span></div>';
    }).join('');

    var subline = ep ? (fmtD(ep.date, { weekday: 'long', day: 'numeric', month: 'long' }) + ' · ' + kindLabel(ep.kind) +
                        (ep.series ? ' · ' + seriesName(ep.series) : ''))
                     : '١٠ بنود من قواعد الدليل';

    app.innerHTML =
      '<section class="screen">' +
        '<div class="screen-head"><div><h1>قبل النشر</h1><div class="sub">' + esc(subline) + '</div></div></div>' +
        '<div class="card">' +
          '<label class="field" style="margin-bottom:8px"><span>القائمة دي على أنهي حلقة؟</span><select id="ck-for">' + opts + '</select></label>' +
          '<div style="display:flex;align-items:baseline;justify-content:space-between;margin-top:6px">' +
            '<span class="small muted" id="ck-count">' + ar(doneCount) + ' من ' + ar(CHECKS.length) + ' متظبط</span>' +
            '<span class="small" id="ck-pct" style="color:var(--amber);font-family:var(--lat)">' + ar(pct) + '%</span></div>' +
          '<div class="progress"><i style="width:' + pct + '%"></i></div>' +
        '</div>' +
        '<div class="card plain">' +
          '<label class="field"><span>' + (isShort ? 'مدة الشورت النهائية (ثانية)' : 'مدة الحلقة النهائية (دقيقة)') + '</span>' +
            '<input type="number" id="ck-dur" inputmode="numeric" min="1" max="200" value="' + esc(c.dur != null ? c.dur : '') + '" placeholder="' + (isShort ? 'مثال: ٤٥' : 'مثال: ١٦') + '"></label>' +
          '<div class="tiny" id="lenHint"></div>' +
        '</div>' +
        items +
        '<label class="field" style="margin-top:12px"><span>ملاحظات قبل الرفع</span>' +
          '<textarea id="ck-notes" placeholder="أي حاجة لسه ناقصة">' + esc(c.notes) + '</textarea></label>' +
        '<div class="tiny muted">القائمة بتتخزن مع الحلقة نفسها. الـ٢٤ نقطة الكاملة في المكتبة — قسم ٣٠.</div>' +
      '</section>';

    var dur = $('#ck-dur');
    function lenCheck() {
      var v = parseFloat(dur.value), hint = $('#lenHint');
      var lo = isShort ? 30 : 12, hi = isShort ? 60 : 25;
      var unit = isShort ? 'ثانية' : 'دقيقة';
      if (!dur.value) { hint.textContent = 'المدة المسموحة ' + ar(lo) + '–' + ar(hi) + ' ' + unit + '.'; hint.style.color = 'var(--dim)'; return; }
      if (v >= lo && v <= hi) {
        hint.textContent = 'تمام — ' + ar(Math.round(v)) + ' ' + unit + ' جوه المدى.';
        hint.style.color = 'var(--mint)';
        setCheck('len', true);
      } else {
        hint.textContent = v < lo ? 'أقل من ' + ar(lo) + ' ' + unit + '.' : 'أكتر من ' + ar(hi) + ' ' + unit + '.';
        hint.style.color = 'var(--rust)';
        setCheck('len', false);
      }
    }
    function setCheck(k, v) {
      var cc = state.checks[checkFor] || (state.checks[checkFor] = { done: {}, dur: '', notes: '' });
      cc.done[k] = v;
      cc.updated = new Date().toISOString();
      save();
      var el = app.querySelector('[data-ck="' + k + '"]');
      if (el) el.setAttribute('aria-checked', String(!!v));
      refreshProgress();
    }
    function refreshProgress() {
      var cc = state.checks[checkFor] || { done: {} };
      var n = CHECKS.filter(function (x) { return cc.done[x.k]; }).length;
      var p = Math.round(n / CHECKS.length * 100);
      var pEl = app.querySelector('.progress > i');
      if (pEl) pEl.style.width = p + '%';
      var label = $('#ck-count');
      if (label) label.textContent = ar(n) + ' من ' + ar(CHECKS.length) + ' متظبط';
      var pctEl = $('#ck-pct');
      if (pctEl) pctEl.textContent = ar(p) + '%';
    }

    dur.addEventListener('input', function () {
      var cc = state.checks[checkFor] || (state.checks[checkFor] = { done: {}, dur: '', notes: '' });
      cc.dur = dur.value; save();
      lenCheck();
    });
    lenCheck();

    $('#ck-notes').addEventListener('input', function (e) {
      var cc = state.checks[checkFor] || (state.checks[checkFor] = { done: {}, dur: '', notes: '' });
      cc.notes = e.target.value; save();
    });

    $('#ck-for').addEventListener('change', function (e) { checkFor = e.target.value; renderCheck(); });

    $$('.ck', app).forEach(function (el) {
      function toggle() {
        var k = el.dataset.ck;
        var cc = state.checks[checkFor] || (state.checks[checkFor] = { done: {}, dur: '', notes: '' });
        setCheck(k, !cc.done[k]);
      }
      el.addEventListener('click', toggle);
      el.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(); } });
    });
  }

  /* ===== التخطيط والتقويم ===== */
  var EP_STATUS = ['فكرة', 'سكربت', 'تصوير', 'مونتاج', 'منشور'];
  var planView = 'month';
  var monthCursor = null;
  var weekCursor = null;
  var pendingEp = '';

  function isoDate(iso) { return new Date(iso + 'T12:00:00Z'); }
  function addDays(iso, n) { return new Date(isoDate(iso).getTime() + n * 86400000).toISOString().slice(0, 10); }
  function weekStartISO(iso) {
    var wd = isoDate(iso).getUTCDay();
    return addDays(iso, -((wd - 6 + 7) % 7));
  }
  function fmtD(iso, opts) {
    try {
      return new Intl.DateTimeFormat('ar-EG', Object.assign({ timeZone: 'UTC' }, opts)).format(isoDate(iso));
    } catch (e) { return iso; }
  }
  function epById(id) {
    for (var i = 0; i < state.episodes.length; i++) if (state.episodes[i].id === id) return state.episodes[i];
    return null;
  }
  function epsOn(iso) {
    return state.episodes.filter(function (e) { return e.date === iso; })
      .sort(function (a, b) { return (a.kind === 'long' ? 0 : 1) - (b.kind === 'long' ? 0 : 1); });
  }
  function statusCls(s) { return 'e' + Math.max(0, EP_STATUS.indexOf(s)); }
  function durLabel(ep) {
    if (ep.dur === '' || ep.dur == null) return '';
    return ep.kind === 'short' ? ar(ep.dur) + ' ثانية' : ar(ep.dur) + ' دقيقة';
  }
  function kindLabel(k) { return k === 'short' ? 'شورت' : 'فيديو طويل'; }
  function upcomingSlots(n) {
    var out = [], base = cairoTodayISO();
    for (var i = 0; i < 21 && out.length < n; i++) {
      var iso = addDays(base, i), wd = isoDate(iso).getUTCDay();
      if (wd === 4) out.push({ iso: iso, kind: 'long' });
      if (wd === 6) out.push({ iso: iso, kind: 'short' });
    }
    return out;
  }
  function nextFreeSlot(kind) {
    var s = upcomingSlots(14).filter(function (x) { return !kind || x.kind === kind; });
    for (var i = 0; i < s.length; i++) if (!epsOn(s[i].iso).length) return s[i];
    return s[0] || { iso: cairoTodayISO(), kind: kind || 'long' };
  }
  function seriesCounts() {
    var m = {};
    SERIES.forEach(function (s) { m[s.id] = 0; });
    state.episodes.forEach(function (e) { if (e.series && m[e.series] != null) m[e.series]++; });
    return m;
  }
  function planWeekIndex(iso) {
    var start = weekStartISO(state.planStart || cairoTodayISO());
    return Math.floor((isoDate(weekStartISO(iso)) - isoDate(start)) / (7 * 86400000)) + 1;
  }

  function renderPlan() {
    if (planView === 'month' && !monthCursor) {
      var t = isoDate(cairoTodayISO());
      monthCursor = { y: t.getUTCFullYear(), m: t.getUTCMonth() };
    }
    if (planView === 'week' && !weekCursor) weekCursor = weekStartISO(cairoTodayISO());

    var seg = [['month', 'شهر'], ['week', 'أسبوع'], ['plan', 'الخطة'], ['board', 'الحالات']].map(function (v) {
      return '<button class="seg-b" data-view="' + v[0] + '" aria-selected="' + (planView === v[0]) + '">' + v[1] + '</button>';
    }).join('');

    var body = '';
    if (planView === 'month') body = monthHTML();
    else if (planView === 'week') body = weekHTML();
    else if (planView === 'plan') body = planHTML();
    else body = boardHTML();

    app.innerHTML =
      '<section class="screen">' +
        '<div class="screen-head"><div><h1>التخطيط</h1>' +
          '<div class="sub">' + ar(state.episodes.length) + ' حلقة متخططة · ' +
            ar(state.episodes.filter(function (e) { return e.status === 'منشور'; }).length) + ' منشورة</div></div></div>' +
        '<div class="seg" role="tablist">' + seg + '</div>' +
        body +
      '</section>';

    var ps = $('#plan-start');
    if (ps) ps.addEventListener('change', function (ev) {
      if (!ev.target.value) return;
      state.planStart = weekStartISO(ev.target.value);
      save(true); renderPlan(); toast('بداية الخطة اتظبطت');
    });
    if (pendingEp) { var pid = pendingEp; pendingEp = ''; episodeSheet(pid); }
  }

  function monthHTML() {
    var y = monthCursor.y, m = monthCursor.m;
    var first = new Date(Date.UTC(y, m, 1, 12));
    var firstISO = first.toISOString().slice(0, 10);
    var start = weekStartISO(firstISO);
    var monthName = new Intl.DateTimeFormat('ar-EG', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(first);
    var today = cairoTodayISO();

    var head = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'].map(function (d, i) {
      var cls = 'cal-dow' + (i === 5 ? ' th' : '');
      return '<div class="' + cls + '">' + d + '</div>';
    }).join('');

    var cells = '';
    for (var i = 0; i < 42; i++) {
      var iso = addDays(start, i);
      var d = isoDate(iso);
      var inMonth = d.getUTCMonth() === m && d.getUTCFullYear() === y;
      if (i >= 35 && !inMonth) break;
      var eps = epsOn(iso);
      var bars = eps.slice(0, 3).map(function (e) {
        return '<i class="bar ' + (e.kind === 'short' ? 'short' : 'long') + ' st' + EP_STATUS.indexOf(e.status) + '"></i>';
      }).join('');
      cells += '<button class="cal-cell' + (inMonth ? '' : ' out') + (iso === today ? ' today' : '') +
        (d.getUTCDay() === 5 ? ' th' : '') + '" data-day="' + iso + '" aria-label="' + fmtD(iso, { weekday: 'long', day: 'numeric', month: 'long' }) + '">' +
        '<span class="d">' + ar(d.getUTCDate()) + '</span>' +
        '<span class="bars">' + bars + '</span>' +
      '</button>';
    }

    var legend = EP_STATUS.map(function (s, i) {
      return '<span class="lg"><i class="st' + i + '"></i>' + s + '</span>';
    }).join('');

    return '<div class="card cal-card">' +
        '<div class="cal-head">' +
          '<button class="iconbtn" data-nav="-1" aria-label="الشهر اللي فات">‹</button>' +
          '<div class="cal-title">' + monthName + '</div>' +
          '<button class="iconbtn" data-nav="1" aria-label="الشهر اللي جاي">›</button>' +
        '</div>' +
        '<div class="cal-grid">' + head + cells + '</div>' +
        '<div class="legend">' + legend + '<span class="lg hint">شريط طويل = الخميس · قصير = السبت</span></div>' +
        '<button class="btn sm ghost" data-today="1" style="margin-top:10px">ارجع للنهاردة</button>' +
      '</div>' +
      '<div class="tiny muted" style="margin-top:2px">دوس على أي يوم تشوف حلقاته أو تضيف واحدة.</div>';
  }

  function weekHTML() {
    var start = weekCursor || weekStartISO(cairoTodayISO());
    var today = cairoTodayISO();
    var rows = '';
    for (var i = 0; i < 7; i++) {
      var iso = addDays(start, i);
      var eps = epsOn(iso);
      var cards = eps.map(function (e) { return epCardHTML(e); }).join('');
      var wd = isoDate(iso).getUTCDay();
      rows += '<div class="wday' + (iso === today ? ' today' : '') + '">' +
        '<div class="wd-h"><b>' + fmtD(iso, { weekday: 'long' }) + '</b>' +
          '<span>' + fmtD(iso, { day: 'numeric', month: 'long' }) + '</span>' +
          (wd === 4 ? '<em class="tagk">طويل</em>' : (wd === 6 ? '<em class="tagk">شورت</em>' : '')) +
        '</div>' +
        (cards || ('<div class="none-row"><span>مفيش حاجة</span>' +
          '<button class="add-line" data-add="' + iso + '">+ أضف حلقة</button></div>')) +
        (cards ? '<button class="add-line" data-add="' + iso + '">+ أضف حلقة</button>' : '') +
      '</div>';
    }
    var wi = planWeekIndex(start);
    return '<div class="card">' +
        '<div class="cal-head">' +
          '<button class="iconbtn" data-wnav="-1" aria-label="الأسبوع اللي فات">‹</button>' +
          '<div class="cal-title">أسبوع ' + ar(wi) + ' · ' + fmtD(start, { day: 'numeric', month: 'long' }) + ' – ' + fmtD(addDays(start, 6), { day: 'numeric', month: 'long' }) + '</div>' +
          '<button class="iconbtn" data-wnav="1" aria-label="الأسبوع اللي جاي">›</button>' +
        '</div>' +
        '<div class="week-list">' + rows + '</div>' +
      '</div>';
  }

  function epCardHTML(e) {
    var series = e.series ? seriesName(e.series) : 'بدون سلسلة';
    var meta = [series, durLabel(e) || 'بدون مدة'].filter(Boolean).join(' · ');
    return '<button class="ep" data-ep="' + e.id + '">' +
      '<span class="ep-t">' + esc(e.title || 'حلقة بدون عنوان') + '</span>' +
      '<span class="ep-m">' + esc(meta) + '</span>' +
      '<span class="pill ' + statusCls(e.status) + '"><i></i>' + esc(e.status) + '</span>' +
    '</button>';
  }

  function planHTML() {
    var counts = seriesCounts();
    var seriesRows = SERIES.map(function (s) {
      var n = counts[s.id] || 0, pct = Math.min(100, Math.round(n / s.eps * 100));
      return '<div class="srow"><div class="srow-h"><b>' + s.name + '</b>' +
        '<span>' + ar(n) + ' من ' + ar(s.eps) + '</span></div>' +
        '<div class="sbar"><i style="width:' + pct + '%"></i></div>' +
        '<span class="srow-n">' + s.about + '</span></div>';
    }).join('');

    var start = weekStartISO(state.planStart || cairoTodayISO());
    var curWeek = planWeekIndex(cairoTodayISO());
    var stages = '';
    for (var w = 0; w < 12; w += 2) {
      var stage = WEEKS[w / 2];
      var weeksHTML = '';
      for (var k = 0; k < 2; k++) {
        var ws = addDays(start, (w + k) * 7);
        var idx = w + k + 1;
        var thu = addDays(ws, 5), sat = ws;
        weeksHTML += '<div class="pweek' + (idx === curWeek ? ' now' : '') + (idx < curWeek ? ' past' : '') + '">' +
          '<div class="pw-h"><b>أسبوع ' + ar(idx) + '</b><span>' + fmtD(ws, { day: 'numeric', month: 'short' }) + ' – ' + fmtD(addDays(ws, 6), { day: 'numeric', month: 'short' }) + '</span></div>' +
          slotBtnHTML(sat, 'short') + slotBtnHTML(thu, 'long') +
        '</div>';
      }
      stages += '<div class="stage">' +
        '<div class="stage-h"><b>أسابيع ' + stage.w + '</b><span>' + stage.work + '</span>' +
          '<em>المخرج: ' + stage.out + '</em></div>' + weeksHTML + '</div>';
    }

    return '<div class="card">' +
        '<div class="card-h"><h2>السلاسل الأربعة</h2><span class="tag">الدليل · قسم ١٣</span></div>' +
        seriesRows +
      '</div>' +
      '<div class="card">' +
        '<div class="card-h"><h2>خطة الـ١٢ أسبوع</h2><span class="tag">الدليل · قسم ١٨</span></div>' +
        '<div class="tiny muted" style="margin:-4px 0 10px">كل أسبوع: فيديو طويل الخميس، وشورت السبت.</div>' +
        stages +
        '<div class="hr"></div>' +
        '<label class="field" style="margin:0"><span>بداية الخطة</span>' +
          '<input type="date" id="plan-start" value="' + esc(state.planStart) + '"></label>' +
      '</div>';
  }

  function slotBtnHTML(iso, kind) {
    var e = epsOn(iso).filter(function (x) { return x.kind === kind; })[0];
    if (e) {
      return '<button class="slot-btn has" data-ep="' + e.id + '">' +
        '<span class="sb-k">' + (kind === 'long' ? 'الخميس' : 'السبت') + ' · ' + fmtD(iso, { day: 'numeric', month: 'short' }) + '</span>' +
        '<span class="sb-t">' + esc(e.title || 'بدون عنوان') + '</span>' +
        '<span class="pill ' + statusCls(e.status) + '"><i></i>' + esc(e.status) + '</span>' +
      '</button>';
    }
    return '<button class="slot-btn" data-add="' + iso + '" data-kind="' + kind + '">' +
      '<span class="sb-k">' + (kind === 'long' ? 'الخميس' : 'السبت') + ' · ' + fmtD(iso, { day: 'numeric', month: 'short' }) + '</span>' +
      '<span class="sb-t empty">+ ' + (kind === 'long' ? 'فيديو طويل' : 'شورت') + '</span>' +
    '</button>';
  }

  function boardHTML() {
    var groups = EP_STATUS.map(function (s, i) {
      var list = state.episodes.filter(function (e) { return e.status === s; })
        .sort(function (a, b) { return (a.date || '').localeCompare(b.date || ''); });
      var rows = list.map(function (e) {
        var next = EP_STATUS[Math.min(EP_STATUS.length - 1, i + 1)];
        return '<div class="sg-row">' +
          '<button class="sg-main" data-ep="' + e.id + '">' +
            '<span class="sg-t">' + esc(e.title || 'بدون عنوان') + '</span>' +
            '<span class="sg-m">' + (e.series ? esc(seriesName(e.series)) : 'بدون سلسلة') + ' · ' +
              fmtD(e.date, { day: 'numeric', month: 'short' }) + (e.dur ? ' · ' + durLabel(e) : '') + '</span>' +
          '</button>' +
          (i < EP_STATUS.length - 1 ? '<button class="sg-adv" data-adv="' + e.id + '" aria-label="انقل لـ' + next + '" title="انقل لـ' + next + '">←</button>' : '') +
        '</div>';
      }).join('');
      return '<div class="sg">' +
        '<div class="sg-h"><span class="st' + i + ' dot"></span>' + s + '<b>' + ar(list.length) + '</b></div>' +
        (rows || '<div class="none">مفيش حلقات هنا</div>') +
      '</div>';
    }).join('');

    return '<div class="card">' +
        '<div class="card-h"><h2>حسب الحالة</h2><span class="tag">' + ar(state.episodes.length) + ' حلقة</span></div>' +
        groups +
      '</div>' +
      '<div class="tiny muted">السهم بينقل الحلقة للحالة اللي بعدها. افتح الحلقة عشان تغيّر التاريخ أو التفاصيل.</div>';
  }

  /* ---- شيت اليوم ---- */
  function daySheet(iso) {
    var eps = epsOn(iso);
    var rows = eps.map(function (e) {
      return '<button class="row" data-ep="' + e.id + '">' +
        '<span class="thumb">' + (e.kind === 'short' ? 'ش' : 'ط') + '</span>' +
        '<span class="grow"><span class="t">' + esc(e.title || 'بدون عنوان') + '</span>' +
        '<span class="m">' + (e.series ? esc(seriesName(e.series)) : 'بدون سلسلة') + ' · ' + (durLabel(e) || 'بدون مدة') + '</span></span>' +
        '<span class="pill ' + statusCls(e.status) + '"><i></i>' + esc(e.status) + '</span></button>';
    }).join('');

    openSheet(fmtD(iso, { weekday: 'long', day: 'numeric', month: 'long' }),
      (rows || '<div class="empty"><span class="big">اليوم فاضي</span>ضيف حلقة أو شورت.</div>') +
      '<div style="display:flex;gap:8px;margin-top:12px">' +
        '<button class="btn sm primary" data-new="' + iso + '" data-kind="long">+ فيديو طويل</button>' +
        '<button class="btn sm" data-new="' + iso + '" data-kind="short">+ شورت</button>' +
      '</div>',
      [{ label: 'قفل', onClick: closeSheet }]);
  }

  /* ---- شيت الحلقة ---- */
  function episodeSheet(id, preset) {
    var e = id ? epById(id) : null;
    var isNew = !e;
    var draft = e ? JSON.parse(JSON.stringify(e)) : {
      id: '', title: '', series: '', kind: (preset && preset.kind) || 'long',
      date: (preset && preset.iso) || cairoTodayISO(), status: 'فكرة', dur: '', scriptId: '', ideaId: ''
    };
    if (!draft.kind) draft.kind = 'long';
    if (!draft.status) draft.status = 'فكرة';

    var seriesOpts = '<option value="">بدون سلسلة</option>' + SERIES.map(function (s) {
      return '<option value="' + s.id + '"' + (draft.series === s.id ? ' selected' : '') + '>' + s.name + '</option>';
    }).join('');
    var chips = EP_STATUS.map(function (s) {
      return '<button type="button" class="chip st-chip" data-st="' + s + '" aria-pressed="' + (draft.status === s) + '">' + s + '</button>';
    }).join('');
    var ck = state.checks[draft.id];
    var ckDone = ck ? CHECKS.filter(function (x) { return ck.done && ck.done[x.k]; }).length : 0;

    openSheet(isNew ? 'حلقة جديدة' : 'الحلقة',
      '<label class="field"><span>العنوان</span><input type="text" id="e-title" value="' + esc(draft.title) + '" placeholder="مثال: ليه القمر مش بيقع؟"></label>' +
      '<div class="step-meta">' +
        '<label class="field"><span>السلسلة</span><select id="e-series">' + seriesOpts + '</select></label>' +
        '<label class="field"><span>النوع</span><select id="e-kind">' +
          '<option value="long"' + (draft.kind === 'long' ? ' selected' : '') + '>فيديو طويل (الخميس)</option>' +
          '<option value="short"' + (draft.kind === 'short' ? ' selected' : '') + '>شورت (السبت)</option></select></label>' +
      '</div>' +
      '<label class="field"><span>التاريخ</span><input type="date" id="e-date" value="' + esc(draft.date) + '"></label>' +
      '<div class="quick"><button type="button" class="btn sm ghost" data-shift="-1">− يوم</button>' +
        '<button type="button" class="btn sm ghost" data-shift="1">+ يوم</button>' +
        '<button type="button" class="btn sm ghost" data-shift="7">+ أسبوع</button></div>' +
      '<label class="field" style="margin-top:12px"><span>الحالة</span></label>' +
      '<div class="chips" id="e-status">' + chips + '</div>' +
      '<label class="field"><span>المدة</span><input type="number" id="e-dur" inputmode="numeric" min="1" max="200" value="' + esc(draft.dur) + '"></label>' +
      '<div class="tiny" id="e-hint"></div>' +
      (isNew ? '' :
        '<div class="hr"></div>' +
        '<div class="ck-line"><span>قائمة التحقق: ' + ar(ckDone) + ' من ' + ar(CHECKS.length) + '</span>' +
          '<button type="button" class="btn sm" data-opencheck="' + draft.id + '">افتح القائمة</button></div>' +
        '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">' +
          (draft.scriptId ? '<button type="button" class="btn sm ghost" data-openscript="' + draft.scriptId + '">افتح السكربت</button>'
                          : '<button type="button" class="btn sm ghost" data-makescript="1">اعمل سكربت للحلقة</button>') +
          '<button type="button" class="btn sm danger" data-delep="' + draft.id + '">امسح الحلقة</button>' +
        '</div>'),
      [
        { label: isNew ? 'ضيف الحلقة' : 'احفظ', cls: 'primary', onClick: function () { commit(); } },
        { label: 'قفل', onClick: closeSheet }
      ]);

    function hint() {
      var d = parseFloat($('#e-dur').value);
      var h = $('#e-hint');
      var isShort = $('#e-kind').value === 'short';
      if (!$('#e-dur').value) { h.textContent = isShort ? 'الشورت ٣٠–٦٠ ثانية.' : 'الفيديو الطويل ١٢–٢٥ دقيقة.'; h.style.color = 'var(--dim)'; return; }
      var ok = isShort ? (d >= 30 && d <= 60) : (d >= 12 && d <= 25);
      h.textContent = ok ? 'تمام.' : (isShort ? 'الشورت بره ٣٠–٦٠ ثانية.' : 'المدة بره ١٢–٢٥ دقيقة.');
      h.style.color = ok ? 'var(--mint)' : 'var(--rust)';
    }

    $$('#e-status .chip', sheetBody).forEach(function (c) {
      c.addEventListener('click', function () {
        draft.status = c.dataset.st;
        $$('#e-status .chip', sheetBody).forEach(function (x) { x.setAttribute('aria-pressed', String(x === c)); });
      });
    });
    $$('[data-shift]', sheetBody).forEach(function (b) {
      b.addEventListener('click', function () {
        var iso = $('#e-date').value || cairoTodayISO();
        $('#e-date').value = addDays(iso, parseInt(b.dataset.shift, 10));
      });
    });
    $('#e-kind').addEventListener('change', hint);
    $('#e-dur').addEventListener('input', hint);
    hint();

    function commit() {
      var title = $('#e-title').value.trim();
      if (!title) { toast('اكتب عنوان الحلقة'); return; }
      var now = new Date().toISOString();
      var rec = {
        id: draft.id || uid(),
        title: title,
        series: $('#e-series').value,
        kind: $('#e-kind').value,
        date: $('#e-date').value || cairoTodayISO(),
        status: draft.status,
        dur: $('#e-dur').value,
        scriptId: draft.scriptId || '',
        ideaId: draft.ideaId || '',
        created: draft.created || now,
        updated: now
      };
      if (draft.id) {
        for (var i = 0; i < state.episodes.length; i++) if (state.episodes[i].id === draft.id) state.episodes[i] = rec;
      } else {
        state.episodes.push(rec);
      }
      if (rec.scriptId) {
        for (var j = 0; j < state.scripts.length; j++) if (state.scripts[j].id === rec.scriptId) state.scripts[j].episodeId = rec.id;
      }
      save(true); closeSheet(); render(); toast(draft.id ? 'الحلقة اتحفظت' : 'الحلقة اتضافت');
    }

    var del = sheetBody.querySelector('[data-delep]');
    if (del) del.addEventListener('click', function () {
      if (!confirm('تمسح الحلقة؟ قائمة التحقق بتاعتها هتتمسح معاها.')) return;
      state.episodes = state.episodes.filter(function (x) { return x.id !== draft.id; });
      delete state.checks[draft.id];
      save(true); closeSheet(); render(); toast('الحلقة اتمسحت');
    });

    var oc = sheetBody.querySelector('[data-opencheck]');
    if (oc) oc.addEventListener('click', function () {
      checkFor = oc.dataset.opencheck; closeSheet(); location.hash = '#check';
    });
    var os = sheetBody.querySelector('[data-openscript]');
    if (os) os.addEventListener('click', function () {
      closeSheet(); location.hash = '#script/' + os.dataset.openscript;
    });
    var ms = sheetBody.querySelector('[data-makescript]');
    if (ms) ms.addEventListener('click', function () {
      var now = new Date().toISOString();
      var sc = {
        id: uid(), ideaId: '', episodeId: draft.id, title: $('#e-title').value.trim(), series: $('#e-series').value, ep: '',
        q: '', intuition: '', board: '', experiment: '', equation: '', problem: '', created: now, updated: now
      };
      state.scripts.push(sc);
      for (var i = 0; i < state.episodes.length; i++) if (state.episodes[i].id === draft.id) state.episodes[i].scriptId = sc.id;
      save(true); closeSheet(); location.hash = '#script/' + sc.id;
    });
  }

  /* ===== المكتبة ===== */
  var guideCache = null, guideLoading = false, libQuery = '';

  function renderLibrary() {
    if (!guideCache) {
      app.innerHTML = '<section class="screen"><div class="empty">بيفتح الدليل…</div></section>';
      if (!guideLoading) {
        guideLoading = true;
        fetch('./assets/guide.json').then(function (r) { return r.json(); }).then(function (d) {
          guideCache = d; guideLoading = false;
          if (route === 'library') renderLibrary();
        }).catch(function () {
          guideLoading = false;
          app.innerHTML = '<section class="screen"><div class="empty"><span class="big">الدليل مش متحمّل</span>افتح الصفحة من النت مرة واحدة عشان الملف يتخزن.</div></section>';
        });
      }
      return;
    }

    var q = libQuery.trim();
    var secs = guideCache.sections.filter(function (s) {
      if (!q) return true;
      var plain = (s.title + ' ' + s.html.replace(/<[^>]+>/g, ' '));
      return plain.indexOf(q) > -1;
    });

    var html = secs.map(function (s) {
      return '<details class="sec"' + (q ? ' open' : '') + '>' +
        '<summary><span class="num">' + s.n + '</span><span class="ttl">' + esc(s.title) + '</span>' +
        '<svg class="chev"><use href="#i-chev"/></svg></summary>' +
        '<div class="body">' + s.html.replace(/#([0-9A-Fa-f]{6})\b/g, '<span class="hex">#$1</span>') + '</div></details>';
    }).join('');

    app.innerHTML =
      '<section class="screen">' +
        '<div class="screen-head"><div><h1>مكتبة الهوية</h1>' +
          '<div class="sub">' + esc(guideCache.source) + '</div></div></div>' +
        '<div class="search"><svg><use href="#i-search"/></svg>' +
          '<input type="text" id="lib-search" placeholder="دوّر في الدليل: إنترو، صورة مصغرة، ألوان…" value="' + esc(libQuery) + '"></div>' +
        (html || '<div class="empty"><span class="big">مفيش نتيجة</span>جرّب كلمة تانية.</div>') +
        '<div class="tiny muted" style="margin-top:14px">الدليل كامل هنا (٣٠ قسم) — نفس نص دليل الهوية، الإصدار ١٫٠.</div>' +
      '</section>';

    var inp = $('#lib-search');
    var t = null;
    inp.addEventListener('input', function () {
      libQuery = inp.value;
      clearTimeout(t);
      t = setTimeout(function () {
        var pos = inp.selectionStart;
        renderLibrary();
        var n = $('#lib-search'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} }
      }, 220);
    });
  }

  /* ===== بياناتي ===== */
  function dataSheet() {
    var bytes = 0;
    try { bytes = (localStorage.getItem(KEY) || '').length; } catch (e) {}
    openSheet('بياناتي',
      '<div class="small muted" style="margin-bottom:12px">كل حاجة متخزنة على الجهاز ده بس. مفيش حساب ولا سيرفر. اعمل نسخة احتياطية لو غيّرت الموبايل.</div>' +
      '<div class="stats" style="margin-bottom:14px">' +
        '<div class="stat"><b>' + ar(state.ideas.length) + '</b><span>فكرة</span></div>' +
        '<div class="stat"><b>' + ar(state.scripts.length) + '</b><span>سكربت</span></div>' +
        '<div class="stat"><b>' + ar(Object.keys(state.checks).length) + '</b><span>قائمة</span></div>' +
      '</div>' +
      '<div class="tiny muted">حجم البيانات: ' + ar(Math.round(bytes / 1024)) + ' كيلوبايت · آخر حفظ: ' +
        (savedAt ? timeLabel(savedAt) : '—') + '</div>' +
      '<div class="tiny muted" style="margin-top:4px">الإصدار ١٫٠ · PHYSICIST AHMED</div>' +
      '<div class="hr"></div>' +
      '<button class="btn block" id="btn-export">تنزيل نسخة احتياطية (JSON)</button>' +
      '<div style="height:8px"></div>' +
      '<label class="btn block ghost" for="import-file" style="margin:0">استيراد نسخة</label>' +
      '<input type="file" id="import-file" accept="application/json,.json" style="display:none">' +
      '<div style="height:8px"></div>' +
      '<button class="btn block danger" id="btn-reset">مسح كل البيانات</button>',
      [{ label: 'قفل', onClick: closeSheet }]);

    $('#btn-export').addEventListener('click', function () {
      var blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'physicist-ahmed-' + cairoTodayISO() + '.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
      toast('النسخة اتنزلت');
    });

    $('#import-file').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        try {
          var d = JSON.parse(rd.result);
          if (!d || !Array.isArray(d.ideas) || !Array.isArray(d.scripts)) throw new Error('bad');
          d.version = VERSION;
          if (!d.checks) d.checks = {};
          if (!d.planStart) d.planStart = cairoTodayISO();
          state = d; persist(); closeSheet(); render(); toast('النسخة اتحمّلت');
        } catch (err) { toast('الملف مش نسخة صالحة'); }
      };
      rd.readAsText(f);
    });

    $('#btn-reset').addEventListener('click', function () {
      if (!confirm('هتمسح كل الأفكار والسكربتات والقوايم من الجهاز. متأكد؟')) return;
      state = fresh(); seed(state); state.seeded = true; persist(); closeSheet(); render(); toast('اتمسح كله');
    });
  }

  /* ===== أحداث عامة ===== */
  document.addEventListener('click', function (e) {
    var go = e.target.closest('[data-go]');
    if (go) {
      var k = go.dataset.go;
      if (k === 'idea-new') { ideaSheet(null); return; }
      if (k === 'script-new') { newScriptSheet(); return; }
      if (k === 'del-script') {
        var id = go.dataset.id;
        if (!confirm('تمسح السكربت؟')) return;
        state.scripts = state.scripts.filter(function (s) { return s.id !== id; });
        delete state.checks[id];
        save(true); location.hash = '#script'; toast('السكربت اتمسح');
        return;
      }
    }
    var vw = e.target.closest('[data-view]');
    if (vw) { planView = vw.dataset.view; renderPlan(); return; }
    var navb = e.target.closest('[data-nav]');
    if (navb) {
      var d = parseInt(navb.dataset.nav, 10);
      var mm = monthCursor.m + d, yy = monthCursor.y;
      if (mm < 0) { mm = 11; yy--; } if (mm > 11) { mm = 0; yy++; }
      monthCursor = { y: yy, m: mm }; renderPlan(); return;
    }
    var wnav = e.target.closest('[data-wnav]');
    if (wnav) {
      weekCursor = addDays(weekCursor || weekStartISO(cairoTodayISO()), 7 * parseInt(wnav.dataset.wnav, 10));
      renderPlan(); return;
    }
    if (e.target.closest('[data-today]')) {
      var tt = isoDate(cairoTodayISO());
      monthCursor = { y: tt.getUTCFullYear(), m: tt.getUTCMonth() };
      weekCursor = weekStartISO(cairoTodayISO());
      renderPlan(); return;
    }
    var dayB = e.target.closest('[data-day]');
    if (dayB) { daySheet(dayB.dataset.day); return; }
    var adv = e.target.closest('[data-adv]');
    if (adv) {
      var ae = epById(adv.dataset.adv);
      if (ae) {
        var ni = Math.min(EP_STATUS.length - 1, EP_STATUS.indexOf(ae.status) + 1);
        ae.status = EP_STATUS[ni]; ae.updated = new Date().toISOString();
        save(true); render(); toast('اتنقلت لـ' + ae.status);
      }
      return;
    }
    var newB = e.target.closest('[data-new]');
    if (newB) { episodeSheet(null, { iso: newB.dataset.new, kind: newB.dataset.kind || 'long' }); return; }
    var addB = e.target.closest('[data-add]');
    if (addB) { episodeSheet(null, { iso: addB.dataset.add, kind: addB.dataset.kind || 'long' }); return; }
    var epB = e.target.closest('[data-ep]');
    if (epB) { episodeSheet(epB.dataset.ep); return; }
    var cf = e.target.closest('[data-check-for]');
    if (cf) { checkFor = cf.dataset.checkFor; return; }
    var ideaRow = e.target.closest('[data-idea]');
    if (ideaRow) { ideaSheet(ideaRow.dataset.idea); return; }
    var scriptRow = e.target.closest('[data-script]');
    if (scriptRow) { location.hash = '#script/' + scriptRow.dataset.script; return; }

    var fs = e.target.closest('[data-fstatus]');
    if (fs) { ideasFilter.status = fs.dataset.fstatus; renderIdeas(); return; }
    var fr = e.target.closest('[data-fseries]');
    if (fr) { ideasFilter.series = fr.dataset.fseries; renderIdeas(); return; }
  });

  document.addEventListener('input', function (e) {
    if (e.target.id === 'idea-search') {
      ideasFilter.q = e.target.value;
      var pos = e.target.selectionStart;
      renderIdeas();
      var n = $('#idea-search');
      if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (err) {} }
    }
  });

  $('#btn-data').addEventListener('click', dataSheet);

  /* ===== إقلاع ===== */
  persist();
  if (!location.hash) location.hash = '#home';
  render();

  /* ===== service worker ===== */
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }
})();

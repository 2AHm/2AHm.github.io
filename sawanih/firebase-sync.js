/* ============================================================
   وصلة Firebase للسوانح — بتتنفّذ بس لما الكود يطلبها.
   البيانات: users/{uid}/khawatir/{id}  و  users/{uid}/meta/state
   الدخول: popup، ولو اتقفل/اتمنع (WebView) بنحوّل لـredirect تلقائي.
   ============================================================ */
(function () {
  'use strict';
  var CFG = window.FIREBASE_CONFIG || {};
  var app = null, auth = null, db = null;
  var uid = '';
  var lastErr = '';
  var inited = false;
  var authWaiters = [];
  var NET_TIMEOUT = 12000;
  /* سقف زمني لأي عملية شبكة: مفيش عملية تفضل معلقة للأبد على شبكة الموبايل */
  function T(p, ms, tag) {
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

  function mapUser(u) {
    if (!u) return null;
    return { uid: u.uid, email: u.email || '', name: u.displayName || '', picture: u.photoURL || '', verified: !!u.emailVerified, provider: (u.providerData && u.providerData[0] && u.providerData[0].providerId) || 'password' };
  }
  function hasSdk() {
    return !!(window.firebase && window.firebase.initializeApp && window.firebase.auth && window.firebase.firestore);
  }
  function init() {
    if (inited) return true;
    if (!CFG.apiKey) { lastErr = 'no-config'; return false; }
    if (!hasSdk()) { lastErr = 'no-sdk'; return false; }
    try {
      app = (window.firebase.apps && window.firebase.apps.length) ? window.firebase.app() : window.firebase.initializeApp(CFG);
      auth = window.firebase.auth();
      db = window.firebase.firestore();
      /* شبكات الموبايل بتسيب قناة الـWebChannel معلقة. Auto-detect بيحوّل
         لـlong-polling لو القناة ما اشتغلتش، فالمزامنة ما تتعلقش. */
      /* long-polling إجباري: قناة الـstreaming على شبكات الموبايل بتفضل معلقة،
         والتحويل التلقائي بياخد وقت أطول من المهلة فالمزامنة تفشل من أولها */
      try { db.settings({ experimentalForceLongPolling: true, ignoreUndefinedProperties: true }); }
      catch (e) { try { db.settings({ experimentalAutoDetectLongPolling: true }); } catch (e2) {} }
      try {
        db.enablePersistence({ synchronizeTabs: true }).catch(function () {});
      } catch (e) {}
      auth.onAuthStateChanged(function (u) {
        uid = (u && u.uid) || '';
        try {
          if (window.SawanihSync && window.SawanihSync.adoptUser) window.SawanihSync.adoptUser(mapUser(u));
        } catch (e) {}
        authWaiters.splice(0).forEach(function (fn) { try { fn(mapUser(u)); } catch (e) {} });
      });
      try {
        auth.getRedirectResult().catch(function (e) {
          if (e && e.code) lastErr = e.code;
        });
      } catch (e) {}
      inited = true;
      return true;
    } catch (e) {
      lastErr = 'init:' + ((e && e.message) || e);
      return false;
    }
  }
  function waitAuth() {
    return new Promise(function (res) {
      if (uid) return res(mapUser(auth.currentUser));
      authWaiters.push(res);
      setTimeout(function () { res(mapUser(auth && auth.currentUser)); }, 4000);
    });
  }
  function userOrThrow() {
    if (!init()) throw new Error(lastErr || 'sdk');
    var u = auth.currentUser;
    if (!u) throw new Error('signed-out');
    uid = u.uid;
    return u;
  }

  function signIn() {
    if (!init()) return Promise.reject(new Error(lastErr || 'sdk'));
    var provider = new window.firebase.auth.GoogleAuthProvider();
    try { provider.setCustomParameters({ prompt: 'select_account' }); } catch (e) {}
    return T(auth.signInWithPopup(provider), 60000, 'popup').then(function (res) {
      uid = res.user.uid;
      return mapUser(res.user);
    }).catch(function (e) {
      var code = (e && e.code) || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        var err = new Error('cancelled');
        err.code = code;
        throw err;
      }
      /* WebView أو نافذة ممنوعة → جرّب redirect */
      return auth.signInWithRedirect(provider).then(function () {
        var err2 = new Error('redirect');
        err2.code = code || 'redirect';
        throw err2;
      }).catch(function (x) {
        if (x && x.message === 'redirect') throw x;
        var err3 = new Error('redirect-failed');
        err3.code = code || 'redirect';
        throw err3;
      });
    });
  }

  /* ---------- إيميل وباسورد ---------- */
  function emailSignUp(email, password) {
    if (!init()) return Promise.reject(new Error(lastErr || 'sdk'));
    return T(auth.createUserWithEmailAndPassword(email, password), NET_TIMEOUT, 'signup').then(function (res) {
      uid = res.user.uid;
      var out = mapUser(res.user);
      return T(res.user.sendEmailVerification(), NET_TIMEOUT, 'verify').catch(function () {}).then(function () { return out; });
    });
  }
  function emailSignIn(email, password) {
    if (!init()) return Promise.reject(new Error(lastErr || 'sdk'));
    return T(auth.signInWithEmailAndPassword(email, password), NET_TIMEOUT, 'signin').then(function (res) {
      uid = res.user.uid;
      return mapUser(res.user);
    });
  }
  function resetPassword(email) {
    if (!init()) return Promise.reject(new Error(lastErr || 'sdk'));
    return T(auth.sendPasswordResetEmail(email), NET_TIMEOUT, 'reset');
  }
  function resendVerify() {
    if (!init()) return Promise.reject(new Error(lastErr || 'sdk'));
    var u = auth.currentUser;
    if (!u) return Promise.reject(new Error('signed-out'));
    return T(u.sendEmailVerification(), NET_TIMEOUT, 'verify');
  }
  function reloadUser() {
    if (!init()) return Promise.reject(new Error(lastErr || 'sdk'));
    var u = auth.currentUser;
    if (!u) return Promise.reject(new Error('signed-out'));
    return T(u.reload(), NET_TIMEOUT, 'reload').then(function () { return mapUser(auth.currentUser); });
  }

  /* ---------- الصور ---------- */
  function safeId(id) { return String(id).replace(/[\/\\#?*\[\]]/g, '_').slice(0, 400); }
  function imgCol() { return root().collection('images'); }
  function putImage(id, pack) {
    try { userOrThrow(); } catch (e) { return Promise.reject(e); }
    return T(imgCol().doc(safeId(id)).set({
      id: String(id), data: pack.data, mime: pack.mime || 'image/jpeg',
      w: pack.w || 0, h: pack.h || 0, size: pack.size || 0, at: Date.now()
    }), NET_TIMEOUT, 'imgput');
  }
  function getImage(id) {
    try { userOrThrow(); } catch (e) { return Promise.reject(e); }
    return T(imgCol().doc(safeId(id)).get(), NET_TIMEOUT, 'imgget').then(function (d) { return d.exists ? d.data() : null; });
  }
  function listImages() {
    try { userOrThrow(); } catch (e) { return Promise.reject(e); }
    return T(imgCol().get(), NET_TIMEOUT, 'imglist').then(function (snap) {
      var out = [];
      snap.forEach(function (d) { var v = d.data() || {}; out.push(v.id || d.id); });
      return out;
    });
  }
  function delImage(id) {
    try { userOrThrow(); } catch (e) { return Promise.reject(e); }
    return T(imgCol().doc(safeId(id)).delete(), NET_TIMEOUT, 'imgdel');
  }

  /* متابعة حيّة: أي كتابة من جهاز تاني بتوصل هنا على طول */
  var unsubMeta = null;
  function listen(cb) {
    if (!init()) return function () {};
    var u = auth && auth.currentUser;
    if (!u) return function () {};
    uid = u.uid;
    if (unsubMeta) { try { unsubMeta(); } catch (e) {} unsubMeta = null; }
    unsubMeta = root().collection('meta').doc('state').onSnapshot(function (snap) {
      var d = (snap && snap.exists) ? (snap.data() || {}) : {};
      try { cb({ at: d.at || 0, by: d.by || '' }); } catch (e) {}
    }, function () {});
    return function () { try { if (unsubMeta) unsubMeta(); } catch (e) {} unsubMeta = null; };
  }

  function metaAt() {
    try { userOrThrow(); } catch (e) { return Promise.reject(e); }
    return T(root().collection('meta').doc('state').get(), NET_TIMEOUT, 'metaat').then(function (d) {
      return (d && d.exists) ? ((d.data() || {}).at || 0) : 0;
    });
  }

  function signOut() {
    if (!init()) return Promise.resolve();
    return auth.signOut().then(function () { uid = ''; });
  }

  function root() { return db.collection('users').doc(uid); }

  function pull() {
    var u;
    try { u = userOrThrow(); } catch (e) { return Promise.reject(e); }
    var col = root().collection('khawatir');
    /* قراءة من السيرفر مباشرة: الكاش المحلي ممكن يرجّع نسخة قديمة بعد رجوع النت،
       وساعتها الجهاز يفتكر إنه أحدث واحد ويمسح تعديل الجهاز التاني */
    return T(col.get({ source: 'server' }).catch(function () { return col.get(); }), NET_TIMEOUT * 2, 'pull').then(function (snap) {
      var notes = [];
      snap.forEach(function (d) {
        var v = d.data() || {};
        v.id = v.id || d.id;
        notes.push(v);
      });
      return T(root().collection('meta').doc('state').get({ source: 'server' }).catch(function () { return root().collection('meta').doc('state').get(); }), NET_TIMEOUT, 'meta').then(function (ms) {
        var st = (ms && ms.exists) ? (ms.data() || {}) : {};
        return {
          notes: notes, folders: st.folders || [], tomb: st.tomb || {}, at: st.at || 0,
          settings: st.settings || null, settingsAt: st.settingsAt || 0,
          pins: st.pins || null, pinsAt: st.pinsAt || 0
        };
      });
    });
  }

  function noteTs(n) { return +((n && (n.updated || n.updatedAt || n.created)) || 0); }

  /* كتابة خاطرة واحدة داخل transaction: بنقرا نسخة السحابة الأول.
     لو السحابة أحدث من اللي معانا → بنرفض الكتابة (نسخة قديمة متأخرة ما تمسحش الأحدث). */
  var TX_FALLBACK = { unavailable: 1, aborted: 1, unimplemented: 1, 'failed-precondition': 1, 'deadline-exceeded': 1, internal: 1, cancelled: 1, unknown: 1 };
  /* الكتابة كلها one-shot: set/delete عاديين — نفس مسار القراءة اللي شغال.
     حماية «الأحدث يكسب» بقت في قواعد Firestore (rules) مش في transaction،
     لأن معاملات Firestore بتمر على قناة Listen وبتعلق على شبكات الموبايل. */
  /* الكتابة one-shot (set/delete) مع فحص إصدار من السيرفر قبلها:
     بنقرا المستندات مرة واحدة (نفس مسار القراءة الشغال)، وبعدين بنكتب اللي أحدث بس. */
  function serverMap(col) {
    return col.get({ source: 'server' }).catch(function () { return col.get(); }).then(function (snap) {
      var map = {};
      snap.forEach(function (d) { map[d.id] = d.data() || {}; });
      return map;
    });
  }
  /* طابور كتابة واحد: مفيش كتابة تبدأ قبل ما اللي قبلها تحسم فعليًا
     (حتى لو الواجهة حرّرت نفسها بعد مهلة) */
  var pushChain = Promise.resolve();
  var pushSeq = 0;
  function push(p) {
    try { userOrThrow(); } catch (e) { return Promise.reject(e); }
    var col = root().collection('khawatir');
    var myAt = +p.at || Date.now();
    var raw = pushChain.then(function () {
      var stats = { wrote: 0, skipped: 0, deleted: 0, kept: 0, failed: 0, codes: [] };
      function noteFail(e) {
        var c = (e && e.code) || (e && e.message) || 'error';
        if (c === 'permission-denied') { stats.skipped++; return; }
        stats.failed++;
        if (stats.codes.indexOf(c) < 0) stats.codes.push(c);
      }
      return serverMap(col).then(function (cur) {
        var chain = Promise.resolve();
        (p.notes || []).forEach(function (n) {
          chain = chain.then(function () {
            var c = cur[String(n.id)];
            if (c && noteTs(c) > noteTs(n)) { stats.skipped++; return; }   /* السحابة أحدث → نسيبها */
            var doc = Object.assign({}, n, { deleted: false, deletedAt: null });
            return col.doc(String(n.id)).set(doc, { merge: true }).then(function () { stats.wrote++; }).catch(noteFail);
          });
        });
        Object.keys(p.tomb || {}).forEach(function (id) {
          chain = chain.then(function () {
            var at = +p.tomb[id] || Date.now();
            var c = cur[String(id)];
            if (c && noteTs(c) > at) { stats.kept++; return; }   /* الخاطرة أحدث من الحذف → منمسحهاش */
            /* حذف ناعم: الحذف بقى update، فالقاعدة تقدر تقارن الوقت وتمنع أي حذف أقدم */
            return col.doc(String(id)).set({ deleted: true, deletedAt: at, updated: at }, { merge: true })
              .then(function () { stats.deleted++; }).catch(noteFail);
          });
        });
        return chain;
      }).then(function () {
        var metaDoc = { folders: p.folders || [], tomb: p.tomb || {}, at: myAt, by: p.by || '' };
        if (p.settings) { metaDoc.settings = p.settings; metaDoc.settingsAt = p.settingsAt || myAt; }
        if (p.pins) { metaDoc.pins = p.pins; metaDoc.pinsAt = p.pinsAt || myAt; }
        var mref = root().collection('meta').doc('state');
        return mref.get({ source: 'server' }).catch(function () { return mref.get(); }).then(function (ms) {
          var m = (ms && ms.exists) ? (ms.data() || {}) : {};
          if ((+m.at || 0) > myAt) { stats.skipped++; return stats; }   /* نسخة meta أحدث → منكتبش */
          return mref.set(metaDoc, { merge: true }).then(function () { stats.wrote++; return stats; }).catch(function (e) { noteFail(e); return stats; });
        });
      });
    });
    /* الطابور بيستنى الحسم الحقيقي، لكن اللي بينادي عليه بياخد مهلة */
    pushChain = raw.catch(function () {});
    pushSeq++;
    return T(raw, NET_TIMEOUT * 3, 'push').then(function (st) {
      lastPushStats = st || null;
      return st;
    });
  }
  var lastPushStats = null;

  window.SawanihFirebase = {
    signIn: signIn, signOut: signOut, pull: pull, push: push, listen: listen, metaAt: metaAt, pushStats: function () { return lastPushStats; },
    putImage: putImage, getImage: getImage, listImages: listImages, delImage: delImage,
    emailSignUp: emailSignUp, emailSignIn: emailSignIn, resetPassword: resetPassword,
    resendVerify: resendVerify, reloadUser: reloadUser,
    ready: function () { return init(); },
    currentUser: function () { return init() && auth ? mapUser(auth.currentUser) : null; },
    lastError: function () { return lastErr; },
    waitAuth: waitAuth
  };
})();

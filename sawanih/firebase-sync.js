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
    return auth.signInWithPopup(provider).then(function (res) {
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
    return auth.createUserWithEmailAndPassword(email, password).then(function (res) {
      uid = res.user.uid;
      var out = mapUser(res.user);
      return res.user.sendEmailVerification().catch(function () {}).then(function () { return out; });
    });
  }
  function emailSignIn(email, password) {
    if (!init()) return Promise.reject(new Error(lastErr || 'sdk'));
    return auth.signInWithEmailAndPassword(email, password).then(function (res) {
      uid = res.user.uid;
      return mapUser(res.user);
    });
  }
  function resetPassword(email) {
    if (!init()) return Promise.reject(new Error(lastErr || 'sdk'));
    return auth.sendPasswordResetEmail(email);
  }
  function resendVerify() {
    if (!init()) return Promise.reject(new Error(lastErr || 'sdk'));
    var u = auth.currentUser;
    if (!u) return Promise.reject(new Error('signed-out'));
    return u.sendEmailVerification();
  }
  function reloadUser() {
    if (!init()) return Promise.reject(new Error(lastErr || 'sdk'));
    var u = auth.currentUser;
    if (!u) return Promise.reject(new Error('signed-out'));
    return u.reload().then(function () { return mapUser(auth.currentUser); });
  }

  /* ---------- الصور ---------- */
  function safeId(id) { return String(id).replace(/[\/\\#?*\[\]]/g, '_').slice(0, 400); }
  function imgCol() { return root().collection('images'); }
  function putImage(id, pack) {
    try { userOrThrow(); } catch (e) { return Promise.reject(e); }
    return imgCol().doc(safeId(id)).set({
      id: String(id), data: pack.data, mime: pack.mime || 'image/jpeg',
      w: pack.w || 0, h: pack.h || 0, size: pack.size || 0, at: Date.now()
    });
  }
  function getImage(id) {
    try { userOrThrow(); } catch (e) { return Promise.reject(e); }
    return imgCol().doc(safeId(id)).get().then(function (d) { return d.exists ? d.data() : null; });
  }
  function listImages() {
    try { userOrThrow(); } catch (e) { return Promise.reject(e); }
    return imgCol().get().then(function (snap) {
      var out = [];
      snap.forEach(function (d) { var v = d.data() || {}; out.push(v.id || d.id); });
      return out;
    });
  }
  function delImage(id) {
    try { userOrThrow(); } catch (e) { return Promise.reject(e); }
    return imgCol().doc(safeId(id)).delete();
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
    return root().collection('meta').doc('state').get().then(function (d) {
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
    return col.get({ source: 'server' }).catch(function () { return col.get(); }).then(function (snap) {
      var notes = [];
      snap.forEach(function (d) {
        var v = d.data() || {};
        v.id = v.id || d.id;
        notes.push(v);
      });
      return root().collection('meta').doc('state').get({ source: 'server' }).catch(function () { return root().collection('meta').doc('state').get(); }).then(function (ms) {
        var st = (ms && ms.exists) ? (ms.data() || {}) : {};
        return {
          notes: notes, folders: st.folders || [], tomb: st.tomb || {}, at: st.at || 0,
          settings: st.settings || null, settingsAt: st.settingsAt || 0,
          pins: st.pins || null, pinsAt: st.pinsAt || 0
        };
      });
    });
  }

  function push(p) {
    var u;
    try { u = userOrThrow(); } catch (e) { return Promise.reject(e); }
    var col = root().collection('khawatir');
    var docs = (p.notes || []).slice();
    var chunks = [];
    while (docs.length) chunks.push(docs.splice(0, 400));
    var chain = Promise.resolve();
    chunks.forEach(function (part) {
      chain = chain.then(function () {
        var batch = db.batch();
        part.forEach(function (n) { batch.set(col.doc(String(n.id)), n, { merge: true }); });
        return batch.commit();
      });
    });
    var dead = Object.keys(p.tomb || {});
    for (var i = 0; i < dead.length; i += 400) {
      (function (part) {
        chain = chain.then(function () {
          var batch = db.batch();
          part.forEach(function (id) { batch.delete(col.doc(String(id))); });
          return batch.commit();
        });
      })(dead.slice(i, i + 400));
    }
    return chain.then(function () {
      var metaDoc = {
        folders: p.folders || [], tomb: p.tomb || {}, at: p.at || Date.now(), by: p.by || ''
      };
      if (p.settings) { metaDoc.settings = p.settings; metaDoc.settingsAt = p.settingsAt || Date.now(); }
      if (p.pins) { metaDoc.pins = p.pins; metaDoc.pinsAt = p.pinsAt || Date.now(); }
      return root().collection('meta').doc('state').set(metaDoc, { merge: true });
    });
  }

  window.SawanihFirebase = {
    signIn: signIn, signOut: signOut, pull: pull, push: push, listen: listen, metaAt: metaAt,
    putImage: putImage, getImage: getImage, listImages: listImages, delImage: delImage,
    emailSignUp: emailSignUp, emailSignIn: emailSignIn, resetPassword: resetPassword,
    resendVerify: resendVerify, reloadUser: reloadUser,
    ready: function () { return init(); },
    currentUser: function () { return init() && auth ? mapUser(auth.currentUser) : null; },
    lastError: function () { return lastErr; },
    waitAuth: waitAuth
  };
})();

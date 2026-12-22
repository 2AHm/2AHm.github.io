/* ============================================================
   إعدادات المزامنة مع جوجل (Firebase)
   المشروع: sawanih — الإيميل: Sawanihe@gmail.com
   القيم دي عامة (مش أسرار) وبتتحمّل مع التطبيق.
   ============================================================ */
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyCtQhhBb__4RnPkxG24Cb40hScU2nJ8vbE",
  authDomain: "sawanih.firebaseapp.com",
  projectId: "sawanih",
  storageBucket: "sawanih.firebasestorage.app",
  messagingSenderId: "217556804574",
  appId: "1:217556804574:web:d8e882e4a9a031d642b34f"
};

/* مفاتيح التشغيل */
window.SAWANIH_SYNC = {
  enabled: true,   /* تظهر خانة الحساب في الإعدادات */
  auto: true,      /* مزامنة تلقائية عند فتح التطبيق لو الحساب مسجل */
  mock: false,     /* للاختبار المحلي بس — بيشتغل على localStorage */
  images: true,    /* مزامنة الصور: ضغط على الجهاز ورفعها على Firestore نفسه (من غير Storage) */
  storage: false,  /* الصوت والفيديو (محتاجين Storage — مقفولين دلوقتي) */
  collection: "khawatir"
};

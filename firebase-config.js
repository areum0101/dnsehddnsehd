/* ============================================================
   ✏️ Firebase 설정 (여러 기기에서 내 기록 보기)
   Firebase 콘솔에서 복사한 값을 아래 따옴표 안에 붙여넣어요.
   비워두면 로그인 기능 없이 이 기기에만 저장돼요.
   (apiKey 는 공개돼도 괜찮아요. 실제 보호는 Firestore 규칙이 해요)
   ============================================================ */
window.FIREBASE_CONFIG = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: "",
};

/* Firebase 에서 만든 내 계정 이메일 (PIN 이 비밀번호 역할) */
window.LOGIN_EMAIL = "";

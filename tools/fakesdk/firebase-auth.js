// 시험용 가짜 Firebase SDK (auth) — 탭마다 익명 uid 하나(sessionStorage)
const uid = () => { let u = sessionStorage.getItem('fk_uid'); if (!u) { u = 'U' + Math.random().toString(36).slice(2, 9); sessionStorage.setItem('fk_uid', u); } return u; };
export const getAuth = () => ({});
export const signInAnonymously = async () => ({ user: { uid: uid() } });
export const onAuthStateChanged = (auth, cb) => { const t = setTimeout(() => cb({ uid: uid(), getIdToken: async () => 'fake' }), 0); return () => clearTimeout(t); };

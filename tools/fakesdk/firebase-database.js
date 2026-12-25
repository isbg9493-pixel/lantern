// 시험용 가짜 Firebase SDK (database) — 데모 저장소(js/demo-db.js) 위에 얹고, 로그인에 쓰이는 규칙 두 가지만 흉내 낸다:
//   checks/_probe/{sid} 읽기 = 이 기기의 bind 가 그 학생·비밀번호와 맞을 때만 / students 읽기 = 교사(hosts/{uid} === secret/pin)만
// 그 밖의 규칙은 tools/test.cjs 가 진짜 규칙 파일로 시험한다.
import { createDemoDB } from '/js/demo-db.js';
const DB = (globalThis.__fkDB = globalThis.__fkDB || createDemoDB());
const uid = () => sessionStorage.getItem('fk_uid');
const denied = (p) => {
  const b = DB.peek('bind/' + uid()) || {}, m = /^checks\/_probe\/(\w+)$/.exec(p);
  if (m) return !(b.s === m[1] && String(b.p) === String(DB.peek('pins/' + m[1])));
  if (p === 'students' || /^(lantern$|checks$|days$|att|skip$)/.test(p)) return !(DB.peek('secret/pin') != null && DB.peek('hosts/' + uid()) === DB.peek('secret/pin'));
  return false;
};
const snap = (v) => ({ val: () => (v === undefined ? null : v) });
const err = () => Object.assign(new Error('PERMISSION_DENIED'), { code: 'PERMISSION_DENIED' });
export const getDatabase = () => ({});
export const ref = (db, p = '') => p;
export const get = async (p) => { DB.reload(); if (denied(p)) throw err(); return snap(DB.peek(p)); };
export const set = (p, v) => (p === 'bind/' + uid() && v && DB.peek('pins/' + v.s) != null && String(DB.peek('pins/' + v.s)) !== String(v.p) ? Promise.reject(err()) : DB.set(p, v));   // 틀린 비밀번호로는 bind 를 못 쓴다
export const update = (p, o) => { if (Object.keys(o).some((k) => /^pins\//.test(k) && DB.peek(k) != null)) return Promise.reject(err()); const u = {}; Object.keys(o).forEach((k) => { u[(p ? p + '/' : '') + k] = o[k]; }); return DB.update(u); };
export const remove = (p) => DB.remove(p);
export const onValue = (p, cb, onErr) => {
  if (p.startsWith('.info')) { setTimeout(() => cb(snap(p.endsWith('connected') ? true : 0)), 0); return () => {}; }
  if (denied(p)) { setTimeout(() => onErr && onErr(err()), 0); return () => {}; }
  return DB.on(p, (v) => cb(snap(v)));
};

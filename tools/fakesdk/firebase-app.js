// 시험용 가짜 Firebase SDK (app) — tools/e2e.py 가 gstatic 주소를 이 파일들로 바꿔치기한다. 진짜 연결 코드(hub.js·bank-client.js)를 그대로 돌려 보려는 것
const apps = (globalThis.__fkApps = globalThis.__fkApps || {});
export const initializeApp = (options, name = '[DEFAULT]') => (apps[name] = { name, options });
export const getApps = () => Object.values(apps);
export const getApp = (name = '[DEFAULT]') => { if (!apps[name]) throw new Error('no app ' + name); return apps[name]; };
export const deleteApp = async (app) => { delete apps[app.name]; };

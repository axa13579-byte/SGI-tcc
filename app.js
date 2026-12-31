{
const D = window.DATA;
const $ = s => document.querySelector(s);
const app = $('#app');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem('zq_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('zq_' + k, JSON.stringify(v)); } catch (e) {} }
};
const toast = t => { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove('show'), 2200); };
const B = '#1F4AA8', Y = '#8A6500', R = '#D7263D';
const WK = ['日','一','二','三','四','五','六'];
const STRIPES = '<svg class="stripes" aria-hidden="true" viewBox="0 0 200 130"><path d="M40 -10 L210 90 L210 120 L10 -10Z" fill="#1F4AA8"/><path d="M100 -10 L210 55 L210 75 L72 -10Z" fill="#FFC20E"/><path d="M150 -10 L210 25 L210 40 L128 -10Z" fill="#D7263D"/></svg>';
const PHONE = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>';

// 年度主題、口號：登入後用試算表「設定」分頁的，記在這台裝置，下次沒登入也顯示新的
try { Object.assign(D.settings, JSON.parse(localStorage.getItem('zq_settings') || '{}')); } catch (e) {}
const applySettings = o => { if (o && typeof o === 'object') { Object.assign(D.settings, o); try { localStorage.setItem('zq_settings', JSON.stringify(o)); } catch (e) {} } $('#stripTheme').textContent = D.settings.theme; $('#stripSlogan').textContent = D.settings.slogan; };
applySettings();

/* ---------- 組織與身分 ---------- */
const areas = [];
D.org.hq.forEach(h => h.branches.forEach(b => b.areas.forEach(([n, head, vice]) => areas.push({ hq: h.name, br: b.name, name: n, head, vice }))));
const hash = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const SAMPLE_NAMES = ['王','李','張','劉','陳','楊','黃','吳','林','周','許','鄭','謝','郭','洪','曾'];
const SAMPLE_GIVEN = ['志明','冠廷','承恩','柏翰','宇軒','家豪','俊宏','建宏','彥廷','子翔','昱辰','品睿','睿哲','文傑','信宏','哲瑋'];
const TALENT = ['', '', '', '創價班', '', '大學部', '', '高中部', '', '研究生部', '', '國中部'];
areas.forEach(a => {
  const h = hash(a.name);
  a.groups = 2 + h % 3;
  const people = [];
  if (a.head) people.push({ name: a.head, role: '地區男子部長', leader: 1 });
  a.vice.forEach(v => people.push({ name: v, role: '地區副男子部長', leader: 1 }));
  const n = 10 + h % 15;
  for (let i = 0; i < n; i++) {
    const k = (h >> (i % 20)) + i * 7;
    const t = TALENT[(k + i) % TALENT.length];
    people.push({ name: SAMPLE_NAMES[k % 16] + SAMPLE_GIVEN[(k * 3 + i) % 16], role: '部員', group: '第' + (1 + i % a.groups) + '組', talent: t, age: t === '高中部' ? 16 + i % 3 : t === '國中部' ? 13 + i % 3 : t === '大學部' ? 19 + i % 4 : 24 + (k % 30), month: (k + i) % 4, last: 3 + (k % 25), sample: 1 });
  }
  a.people = people;
});
const LV = ['區', '本部', '支部', '地區'];
const roles = [{ id: 'all', lvl: 0, label: '區男子部長', name: '周昱辰', scope: () => true, title: '台中中區' },
  { id: 'all-p', lvl: 0, label: '區男子部企劃長', name: '黃冠宇', scope: () => true, title: '台中中區' },
  { id: 'all-v', lvl: 0, label: '區副男子部長', name: '吳柏翰', scope: () => true, title: '台中中區' }];
const DEP = { '中清本部': [['總合長', '鄭宇軒'], ['副男子部長', '郭明哲']], '中興本部': [['副總合長', '曾睿哲'], ['副男子部長', '賴俊宏']], '同榮': [['副男子部長', '李志明']] };
D.org.hq.forEach(h => {
  const hs = a => a.hq === h.name;
  roles.push({ id: h.name, lvl: 1, label: h.name + '男子部長', name: h.head, scope: hs, title: h.name });
  (DEP[h.name] || []).forEach(([t, n], i) => roles.push({ id: h.name + i, lvl: 1, label: h.name + t, name: n, scope: hs, title: h.name }));
  h.branches.forEach(b => {
    const bs = a => a.br === b.name;
    roles.push({ id: b.name, lvl: 2, label: b.name + '支部男子部長', name: b.head, scope: bs, title: h.name + '・' + b.name + '支部' });
    (DEP[b.name] || []).forEach(([t, n], i) => roles.push({ id: b.name + i, lvl: 2, label: b.name + '支部' + t, name: n, scope: bs, title: h.name + '・' + b.name + '支部' }));
    b.areas.forEach(([n, head, vice]) => {
      roles.push({ id: 'a' + n, lvl: 3, label: n + '地區男子部長', name: head || '（空缺）', scope: a => a.name === n, title: b.name + '支部・' + n + '地區', area: n });
      if (vice[0]) roles.push({ id: 'a' + n + 'v', lvl: 3, label: n + '地區副男子部長', name: vice[0], scope: a => a.name === n, title: b.name + '支部・' + n + '地區', area: n });
    });
  });
});
let role = roles.find(r => r.id === store.get('role', 'all')) || roles[0];
const myAreas = () => areas.filter(role.scope);
const myPeople = () => myAreas().flatMap(a => a.people.map(p => Object.assign({ area: a.name, br: a.br, hq: a.hq }, p)));

/* ---------- Google 登入（正式名單） ---------- */
const CFG = window.CONFIG || {};
const LIVE = !!(CFG.googleClientId && CFG.apiUrl);
const auth = { state: 'out', err: '', me: null };
const strip = s => String(s || '').trim().replace(/(本部|支部|地區)$/, '');
const isLeader = r => !!r && !/部員|會員/.test(r);
const live = () => auth.state === 'in';
/* 名單開關：後台回 roster:true 才顯示名單（試算表「設定」分頁的「名單顯示」填「開」）。
 * 沒有開的時候，名單、電話、出席、關懷，還有座談會、執勤、擔當裡的姓名一收到就丟掉，不放進畫面也不存在手機。
 * 還沒存好的點名（zq_pend，只有代碼沒有姓名）留著，開回來再接著存。 */
const OFF_PAGES = ['encourage', 'roster', 'attend', 'attsum', 'org', 'trend', 'report', 'check', 'approve', 'logins'];
const listOff = () => LIVE && live() && !auth.roster;
const noHost = m => { const x = Object.assign({}, m); ['host', 'addr', 'tel', 'guide', 'guideT', 'guideTel', 'gosho', 'goshoT', 'goshoTel', 'mc', 'relax', 'note'].forEach(k => { delete x[k]; }); return x; };
function scrub(j) {
  if (!j || typeof j !== 'object' || ('roster' in j ? j.roster === true : auth.roster)) return j;
  if (j.people) j.people = [];
  if (j.recs) j.recs = [];
  ['cares', 'apps', 'trend', 'check', 'users', 'denied'].forEach(k => { if (j[k]) j[k] = null; });
  if (j.meetings && Array.isArray(j.meetings.list)) j.meetings.list = j.meetings.list.map(noHost);
  if (j.duty && Array.isArray(j.duty.list)) j.duty.list = j.duty.list.map(x => { const o = Object.assign({}, x); ['lead', 's1', 's2', 's3', 'note'].forEach(k => { delete o[k]; }); return o; });
  if (j.evroles) j.evroles = { list: [] };
  ['docs', 'hls'].forEach(k => { if (Array.isArray(j[k])) j[k].forEach(x => { delete x.by; }); });
  return j;
}
function applyLive(j) {
  const me = j.me, lv = { '全區': 0, '本部': 1, '支部': 2, '地區': 3 }[me.scope] ?? 3;
  areas.forEach(a => { a.people = []; a.head = ''; a.vice = []; });
  const extra = {};
  j.people.forEach(p => {
    let a = p.area ? areas.find(x => !x.staff && strip(x.name) === strip(p.area) && (!p.br || strip(x.br) === strip(p.br))) : null;
    if (!p.area) {
      const k = p.br ? strip(p.br) + '支部幹部' : p.hq ? strip(p.hq) + '本部幹部' : '區幹部';
      a = extra[k] || (extra[k] = { hq: p.hq, br: strip(p.br), name: k, head: '', vice: [], people: [], extra: 1, staff: p.br ? 3 : p.hq ? 2 : 1 });
    } else if (!a) { const k = strip(p.area) || '未分'; a = extra[k] || (extra[k] = { hq: p.hq, br: strip(p.br), name: k, head: '', vice: [], people: [], extra: 1 }); }
    a.people.push({ id: p.id || '', ar0: p.area || '', name: p.name, role: p.role || '部員', leader: isLeader(p.role), group: p.group || '', talent: p.talent || '', age: p.age || '', tel: p.tel || '', h: p.h || null, month: p.month || 0, prev: p.prev || 0 });
  });
  const ex = Object.values(extra);
  ex.filter(a => a.staff).sort((x, y) => x.staff - y.staff).reverse().forEach(a => areas.unshift(a));
  ex.filter(a => !a.staff).forEach(a => areas.push(a));
  areas.forEach(a => {
    a.groups = new Set(a.people.map(p => p.group).filter(Boolean)).size;
    a.head = (a.people.find(p => /地區/.test(p.role) && /長/.test(p.role) && !/副/.test(p.role)) || {}).name || '';
  });
  const base = [() => true, a => strip(a.hq) === strip(me.hq), a => strip(a.br) === strip(me.br), a => strip(a.name) === strip(me.area)][lv];
  role = { id: 'me', lvl: lv, label: me.role || '', name: me.name || me.email, title: lv === 0 ? '台中中區' : lv === 1 ? me.hq : lv === 2 ? strip(me.br) + '支部' : strip(me.area) + '地區', scope: a => !!a.extra || base(a) };
  auth.state = 'in'; auth.roster = j.roster === true; auth.me = me; auth.err = ''; auth.v = j.v || 1; auth.evx = Array.isArray(j.evx) ? j.evx : [];
  auth.names = {}; j.people.forEach(p => { auth.names[p.name] = (auth.names[p.name] || 0) + 1; });
  auth.meet = j.meetings; auth.duty = j.duty || null; auth.cal = j.cal || null; auth.evroles = j.evroles || null; auth.cares = Array.isArray(j.cares) ? j.cares : null; auth.docs = Array.isArray(j.docs) ? j.docs : null; auth.hls = Array.isArray(j.hls) ? j.hls : null;
  if (j.settings) applySettings(j.settings);
  auth.goals = j.goals || null; auth.kyodai = /^https:\/\//.test(j.kyodai || '') ? j.kyodai : '';
  auth.apps = Array.isArray(j.apps) ? j.apps : null; auth.admin = !!j.admin; auth.docAdmin = 'admin' in j ? !!j.admin : j.me.scope === '全區'; auth.fresh = j.fresh || null; auth.trend = j.trend || null;
  auth.recs = Array.isArray(j.recs) ? j.recs : null; auth.recsAt = j.at || 0;
}
if (LIVE) {
  areas.forEach(a => { a.people = []; a.groups = 0; });
  role = { id: 'guest', lvl: 0, label: '請先登入', name: '夥伴', title: '台中中區', scope: () => true };
  try { const c = JSON.parse(sessionStorage.getItem('zq_live') || 'null'); if (c && Date.now() - c.at < 50 * 60e3) { scrub(c.data); sessionStorage.setItem('zq_live', JSON.stringify(c)); applyLive(c.data); auth.tok = c.tok; setTimeout(() => { restorePend(); syncAll(true); }, 0); } } catch (e) {}
  // 這支手機之前登入過：用記住的登入證直接進來（後台每次都會重查登入名單）
  if (auth.state !== 'in') { let s0 = ''; try { s0 = localStorage.getItem('zq_sess') || ''; } catch (e) {} if (s0) setTimeout(() => signIn(s0, true), 0); }
}
function loadGis() {
  if (window.google?.accounts?.id) return Promise.resolve();
  return loadGis.p || (loadGis.p = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = ok; s.onerror = no; document.head.appendChild(s); }).then(() => {
    google.accounts.id.initialize({ client_id: CFG.googleClientId, callback: r => signIn(r.credential), auto_select: true, cancel_on_tap_outside: true });
  }));
}
function mountBtn() {
  const el = document.getElementById('gbtn');
  if (!el || !LIVE) return;
  loadGis().then(() => { if (!el.isConnected) return; el.innerHTML = ''; google.accounts.id.renderButton(el, { theme: 'filled_blue', size: 'large', shape: 'pill', text: 'signin_with', locale: 'zh-TW', width: 260 }); }, () => { el.textContent = '載入 Google 登入失敗，請重新整理'; });
}
// 後台一時忙或網路斷：不是登入證的問題，不清掉記住的登入，讓人按「再試一次」
const BAD_SESS = /^(bad_token|expired|no_token|not_allowed)$/;
const signErr = (j, remembered) => j.error === 'not_allowed' ? (j.email || '這個帳號') + (remembered ? ' 已經不在登入名單上。如果不對，請用下面的按鈕再登入一次。' : ' 還沒加進登入名單。') : j.error === 'bad_scope' ? '登入名單上你的姓名在「名單」裡找不到，或「範圍」沒填好，請找區幹部確認。' : j.error === 'same_name' ? '名單裡有跟你同名的人，系統分不出是哪一位，請找區幹部在登入名單幫你填上本部、支部、地區。' : BAD_SESS.test(j.error) ? '登入過期了，請再按一次登入。' : '名單伺服器現在比較忙，請再試一次。';
const loginCall = async token => { const j = await (await fetch(CFG.apiUrl, { method: 'POST', body: JSON.stringify({ idToken: token, defer: 1 }) })).json(); return scrub(Object.assign({ roster: false }, j)); };
async function signIn(token, remembered) {
  auth.state = 'loading'; auth.err = ''; auth.applyFor = null; auth.retry = null; auth.slow = 0; rerender();
  const t0 = performance.now();
  const slow = setTimeout(() => { auth.slow = 1; const el = document.getElementById('loadMsg'); if (el) el.textContent = '還在讀資料，請再等一下…'; }, 6000);
  const transient = j => !j.ok && !BAD_SESS.test(j.error) && !/^(bad_scope|same_name|bad_client|bad_issuer|email_not_verified)$/.test(j.error);
  try {
    let j = null;
    try { j = await loginCall(token); } catch (e) {}
    if (!j || transient(j)) { await new Promise(ok => setTimeout(ok, 1500)); j = await loginCall(token); } // 自動再試一次
    if (!j.ok) {
      auth.state = 'out'; auth.err = signErr(j, remembered);
      if (BAD_SESS.test(j.error)) { if (remembered) try { localStorage.removeItem('zq_sess'); } catch (e) {} }
      else auth.retry = () => signIn(token, remembered);
      if (j.error === 'not_allowed') { if (!remembered) auth.applyFor = { tok: token, email: j.email, st: j.applied || '' }; window.google?.accounts?.id?.disableAutoSelect(); }
    } else {
      if (j.sess) { token = j.sess; try { localStorage.setItem('zq_sess', j.sess); } catch (e) {} }
      try { sessionStorage.setItem('zq_live', JSON.stringify({ at: Date.now(), data: j, tok: token })); } catch (e) {}
      auth.perf = { all: performance.now() - t0, srv: j.ms || 0 };
      applyLive(j); applyMeetings(j.meetings); auth.tok = token; syncSt.at = Date.now(); syncSt.err = ''; restorePend(); ['meetings', 'attend', 'roster', 'encourage', 'attsum'].forEach(k => delete pages[k].st); if (!remembered) toast('歡迎，' + (j.me.name || j.me.email)); if (!store.get('tour1', 0)) setTimeout(() => showTour(0), 600);
      setTimeout(() => afterLogin(token), 300);
    }
  } catch (e) { auth.state = 'out'; auth.err = '連不上伺服器，請確認網路後再試一次。'; auth.retry = () => signIn(token, remembered); }
  clearTimeout(slow);
  rerender();
}
// 畫面出來後，請後台補做記錄登入、備份、同步行事曆；座談會表或行事曆有更新就換上
async function afterLogin(token) {
  try {
    const j = scrub(await (await fetch(CFG.apiUrl, { method: 'POST', body: JSON.stringify({ idToken: token, action: 'after' }) })).json());
    if (!j.ok || !live() || auth.tok !== token) return;
    let same = true;
    const upd = (k, f) => { if (j[k] && !j[k].error && !(k === 'cal' && auth.cal && auth.cal.ts > j[k].ts) && JSON.stringify(j[k]) !== JSON.stringify(auth[f])) { auth[f] = j[k]; same = false; } };
    upd('meetings', 'meet'); upd('cal', 'cal'); upd('duty', 'duty');
    if (same) return;
    applyMeetings(auth.meet);
    try { const c = JSON.parse(sessionStorage.getItem('zq_live') || 'null'); if (c) { c.data.meetings = auth.meet; c.data.cal = auth.cal; c.data.duty = auth.duty; sessionStorage.setItem('zq_live', JSON.stringify(c)); } } catch (e) {}
    // 只重畫用得到的頁面，而且沒有表單開著的時候
    if (/^#?(home|calendar|meetings|sokaban)?$/.test(location.hash) && !app.querySelector('form, input:focus') && !document.getElementById('docView')) rerender();
  } catch (e) {}
}
function signOut() {
  const n = attPend();
  if (n && !confirm(`還有 ${n} 筆點名沒存好。現在登出，它們會留在這台手機，下次用同一個帳號登入再接著存。確定登出？`)) return;
  savePend(); leaving = true;
  try { sessionStorage.removeItem('zq_live'); localStorage.removeItem('zq_sess'); } catch (e) {}
  if (window.google?.accounts?.id) google.accounts.id.disableAutoSelect();
  location.reload();
}
const inLine = /\bLine\//i.test(navigator.userAgent);
// 從哪一頁進來，就講清楚登入後要做什麼；登入完會留在原本那一頁
const GATE_T = { calendar: '登入查看活動', attend: '登入開始點名', meetings: '登入查看座談會', encourage: '登入看鼓勵名單', files: '登入看傳達事項', sokaban: '登入看執勤表', students: '登入看學生部企劃' };
const gate = () => {
  if (!LIVE || live()) return '';
  const a = auth.applyFor;
  const body = auth.state === 'loading' ? `<p class="loadrow"><i class="spin" aria-hidden="true"></i><span id="loadMsg" role="status">${auth.slow ? '還在讀資料，請再等一下…' : '登入中，正在讀活動和資料…'}</span></p>`
    : inLine ? `<p style="margin:0 0 10px;font-size:14px;font-weight:700">LINE 裡面不能用 Google 登入，請改用手機的瀏覽器打開。</p><a class="btn" style="display:flex;justify-content:center;align-items:center" href="${esc(siteUrl('&t=' + Date.now() + (location.hash || '#home')))}">用瀏覽器打開</a>`
    : `${auth.err ? `<p role="alert" style="margin:0 0 12px;color:var(--r);font-size:14px;font-weight:700;overflow-wrap:anywhere">${esc(auth.err)}</p>` : ''}${auth.retry ? '<button class="btn" id="signRetry" style="width:100%;margin-bottom:12px">再試一次</button>' : ''}${a ? '<p style="margin:0 0 8px;font-size:14px"><b>選錯帳號了嗎？</b>按這裡換一個 Google 帳號：</p>' : ''}<div id="gbtn" style="min-height:44px"></div>${a && a.st !== '待審' && a.st !== '拒絕' ? '<p style="margin:14px 0 0;font-size:14px">帳號沒錯的話，填下面的申請，區幹部核准後就能進來。</p>' : ''}${applyBox()}`;
  return `<div class="card login" style="margin:16px 20px 0;border-left:6px solid var(--b)"><b style="font-size:18px">${esc(GATE_T[(location.hash || '#home').slice(1)] || '登入看活動和資料')}</b><p style="margin:6px 0 12px;font-size:14px;color:var(--mute)">用自己的 Google 帳號登入，就能看座談會時間、傳達事項和全部活動。</p>${body}</div>`;
};
// 不在登入名單：可以直接送出申請，區級在網站上核准
const applyBox = () => { const a = auth.applyFor; if (!a) return ''; if (a.st === '待審') return '<p style="margin:10px 0 0;font-size:14px;font-weight:700;color:var(--b)">你的申請已經送出，區幹部核准後，再按一次登入就能進來。</p>'; if (a.st === '拒絕') return ''; return `<form id="applyForm" style="margin-top:12px;display:flex;flex-direction:column;gap:8px"><b style="font-size:15px">申請開通</b>
  <input name="name" required maxlength="20" placeholder="你的姓名（跟學會名單一樣）" aria-label="姓名" class="search" style="margin:0">
  <input name="unit" maxlength="40" placeholder="本部／支部／地區，例如 中清本部 同榮支部 洲際地區" aria-label="單位" class="search" style="margin:0">
  <input name="note" maxlength="100" placeholder="職務或想說的話（可不填）" aria-label="說明" class="search" style="margin:0">
  <button class="btn" type="submit">送出申請</button></form>`; };
/* ---------- 共用：呼叫後台、暫存 ---------- */
// 後台第 2 版起，每個人有人員ID（p.id）、每場活動有場次ID（ev.id）；還沒更新的後台退回用姓名＋地區、日期＋名稱
const v2 = () => live() && auth.v >= 2;
async function api(body, ms) {
  const ac = new AbortController(), h = setTimeout(() => ac.abort(), ms || 45e3);
  try { return scrub(await (await fetch(CFG.apiUrl, { method: 'POST', body: JSON.stringify(Object.assign({ idToken: auth.tok }, body)), signal: ac.signal })).json()); }
  finally { clearTimeout(h); }
}
// 重新整理網頁會先用這份暫存：後台回了新資料就要一起更新，不然會跳回舊的
const saveLive = patch => { try { const c = JSON.parse(sessionStorage.getItem('zq_live') || 'null'); if (c) { Object.assign(c.data, patch); sessionStorage.setItem('zq_live', JSON.stringify(c)); } } catch (e) {} };
const errTxt = e => /token|expired/.test(e) ? '登入過期了，請登出再登入一次' : e === 'busy' ? '現在很多人在用，請再按一次' : e === 'changed' ? '資料剛被更新，已換成最新的，請再看一次' : e === 'roster_off' ? '名單暫停使用中' : e === 'no_permission' ? '你沒有這個權限' : '沒存到（' + e + '）';

/* ---------- 認人、認場次 ---------- */
const evN = t => String(t || '').replace(/\s+/g, ' ').trim();
// 一位夥伴的代號：有人員ID 就用它，同名也不會混在一起
const pk = p => p.id || p.name + '|' + strip(p.ar0 ?? p.area);
const recP = r => v2() ? r.pid || '' : r.name + '|' + strip(r.area);
const recE = r => v2() ? r.eid : r.d + '|' + evN(r.ev);
const evId = (id, d, t) => v2() && id ? id : d + '|' + evN(t);
const findP = key => myPeople().find(p => pk(p) === key);
// 範圍裡有同名的人：名字旁邊加上地區、組別
const twinTag = p => (auth.names || {})[p.name] > 1 ? ` <span class="tag g" style="white-space:normal">${esc([aName(strip(p.ar0 || p.area)), p.group].filter(Boolean).join('・'))}</span>` : '';

/* ---------- 出席紀錄（每場活動打勾） ---------- */
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const mdS = s => +s.slice(5, 7) + '/' + +s.slice(8, 10);
const fromServer = () => live() && Array.isArray(auth.recs);
// 後台確認過的紀錄，再疊上這台手機還沒存好的勾：畫面永遠是最後一次按的樣子，背景更新也蓋不掉
let recVer = 0, recMemo = null;
const attQ = new Map();
function recIx() {
  const src = fromServer() ? auth.recs : null;
  if (recMemo && recMemo.src === src && recMemo.ver === recVer) return recMemo;
  const ops = new Map(), list = [], byP = new Map(), byE = new Map(), put = (m, k, r) => { const l = m.get(k); if (l) l.push(r); else m.set(k, [r]); };
  if (src) attQ.forEach((q, id) => q.ops.forEach((o, k) => ops.set(id + '\u0001' + k, { q, o })));
  const add = r => { list.push(r); put(byE, recE(r), r); const k = recP(r); if (k && !r.x) put(byP, k, r); };
  (src || store.get('recs', [])).forEach(r => { const k = recE(r) + '\u0001' + recP(r), x = ops.get(k); if (x) { ops.delete(k); if (!x.o.on) return; } add(r); });
  ops.forEach(({ q, o }) => { if (o.on) add({ d: q.ev.ds, ev: q.ev.t, s: q.ev.s, p: q.ev.p, eid: q.ev.id, pid: o.p.id, name: o.p.name, area: o.p.area }); });
  byP.forEach(l => l.sort((a, b) => b.d.localeCompare(a.d) || String(b.s || '').localeCompare(String(a.s || ''))));
  return (recMemo = { src, ver: recVer, list, byP, byE });
}
const recs = () => recIx().list;
const recsOf = p => recIx().byP.get(pk(p)) || [];
const recsAt = id => recIx().byE.get(id) || [];

/* ---------- 出席計算：全站都用這一份 ----------
 * 一個月有沒有出席＝學會系統匯入有次數，或網站上有點名，其中一個有就算。
 * 匯入檔只有月份總次數，看不出跟網站點名是不是同一場，所以次數分開列，不相加。
 * 人數＝有出席的人；人次＝每場來的人加起來；場次＝活動場數。 */
const thisMonth = () => today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0');
const thisMonthStr = thisMonth;
const prevMonth = () => { const d = new Date(today.getFullYear(), today.getMonth() - 1, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
const impCnt = (p, m) => { const i = auth.trend && auth.trend.months ? auth.trend.months.indexOf(m) : -1; return (i >= 0 && p.h ? p.h[i] : 0) || (m === thisMonth() ? p.month : m === prevMonth() ? p.prev : 0) || 0; };
const attOf = (p, m) => { const imp = impCnt(p, m), web = recsOf(p).filter(r => r.d.startsWith(m)).length; return { imp, web, yes: imp > 0 || web > 0 }; };
const attNow = p => attOf(p, thisMonth());
const attTxt = a => a.imp && a.web ? `系統 ${a.imp} 次・點名 ${a.web} 次` : a.imp ? `系統 ${a.imp} 次` : a.web ? `點名 ${a.web} 次` : '0 次';
// 每個月資料的狀態（後台看實際匯入的內容判斷，不會因為有一筆點名就當作完整）
const MST = { full: ['🟢', '已完整匯入'], part: ['🟡', '匯入不完整'], web: ['🟡', '僅有網站點名'], none: ['🔴', '尚未匯入'], now: ['⚪', '本月進行中'] };
function monthInfo() {
  const T = live() && auth.trend; if (!T || !T.months) return [];
  if (Array.isArray(T.info)) return T.info;
  const have = new Set(T.have || []), web = new Set(recs().map(r => r.d.slice(0, 7)));
  return T.months.map(m => ({ m, st: m === thisMonth() ? 'now' : have.has(m) ? 'full' : web.has(m) ? 'web' : 'none', on: '', why: '' }));
}
const monthSt = m => (monthInfo().find(x => x.m === m) || { st: 'none' }).st;
const prevFull = () => !live() || monthSt(prevMonth()) === 'full';

/* ---------- 關懷紀錄：登入後從試算表「關懷紀錄」來；這個月有紀錄就算已關心 ---------- */
const isMark = c => c.kind === '失聯' || c.kind === '恢復';
let careMemo = null;
function careIx() {
  if (careMemo && careMemo.src === auth.cares) return careMemo.m;
  const m = new Map(), l = auth.cares || [];
  // 舊後台沒有約定狀態：同一位幹部後來沒有再寫過，他約的日期就還有效
  const last = {}, k = c => (c.pid || c.name + '|' + strip(c.area)) + '|' + c.by;
  l.forEach(c => { if (!isMark(c) && !c.rid) { const o = last[k(c)]; if (!o || (c.d + c.at) >= (o.d + o.at)) last[k(c)] = c; } });
  l.forEach(c => {
    if (c.next && !c.rem) { c.rem = last[k(c)] === c ? 'open' : 'done'; c.own = c.by; if (auth.me && c.by === auth.me.name) c.mine = 1; }
    if (c.x) return; // 分不出是哪一位同名的，等核對
    const key = v2() ? c.pid : c.name + '|' + strip(c.area), a = m.get(key); if (a) a.push(c); else m.set(key, [c]);
  });
  m.forEach(a => a.sort((x, y) => (y.d + y.at).localeCompare(x.d + x.at) || y.row - x.row));
  careMemo = { src: auth.cares, m };
  return m;
}
const caresOf = p => careIx().get(pk(p)) || [];
const isLost = p => { const c = caresOf(p).filter(isMark).sort((a, b) => b.at.localeCompare(a.at) || b.row - a.row)[0]; return !!c && c.kind === '失聯'; };
const skipKey = p => p.name + '|' + strip(p.ar0 ?? p.area);
const skipped = p => { const s = store.get('skip5', {}), m = thisMonth(); return s[pk(p)] === m || s[skipKey(p)] === m; };
const setSkip = (p, on) => { const s = store.get('skip5', {}); delete s[skipKey(p)]; if (on) s[pk(p)] = thisMonth(); else delete s[pk(p)]; store.set('skip5', s); };
const caredNow = p => { if (live() && auth.cares) { const m = thisMonth(); return caresOf(p).some(c => !isMark(c) && c.d.slice(0, 7) === m); } return !!store.get('cared', {})[p.name + p.area]; };
// 約定：跟著對象和負責人走，別人寫紀錄不會讓它消失
const openRem = p => caresOf(p).filter(c => c.rem === 'open');
const remKey = c => c.rid || 'r' + c.row;
const careDue = p => openRem(p).some(c => c.mine && c.next <= ymd(today));
const otherRem = p => openRem(p).filter(c => !c.mine && c.next >= ymd(today)); // 別的幹部已經約好、還沒過期
// 目標跟著人：最新一筆有寫目標的紀錄
const goalsOf = p => caresOf(p).find(c => c.g1 || c.g2) || null;

/* 關懷人數的定義（首頁、鼓勵頁、開會報告都用這一份）
 * 應關心：部員，這個月和上個月都查不到出席　已關心：其中這個月有寫紀錄的　待關心：應關心減已關心
 * 建議聯絡：待關心裡，扣掉本月略過、失聯、別的幹部已經約好的 */
const needCare = p => !p.leader && (live() ? !attNow(p).yes && !attOf(p, prevMonth()).yes : p.last > 14);
function careStats(pool) {
  const need = pool.filter(needCare), cared = need.filter(caredNow), pend = need.filter(p => !caredNow(p));
  const why = p => isLost(p) ? 'lost' : skipped(p) ? 'skip' : otherRem(p).length && !careDue(p) ? 'other' : '';
  const out = { need, cared, pend, sug: [], lost: 0, skip: 0, other: 0 };
  pend.forEach(p => { const w = why(p); if (w) out[w]++; else out.sug.push(p); });
  return out;
}
const lapsedH = h => { const L = h.length - 1; return h.slice(0, L - 1).filter(Boolean).length >= 2 && !h[L - 1] && !h[L]; };
const noAttTxt = () => prevFull() ? '兩個月沒出席' : `查無出席・${+prevMonth().slice(5)}月資料待補`;
// 鼓勵頁先挑 5 位：下次聯絡到期 → 下一層幹部（區→本部→支部→地區）→ 常出席的；地區幹部：到期 → 以前常來最近沒來 → 兩個月沒出席 → 常出席
function pickFive(pool) {
  const me = auth.me || {}, sc = me.scope || '地區';
  const T = trendData(), hm = new Map(T ? T.ppl.map(x => [pk(x), x.hh]) : []), hh = p => hm.get(pk(p)) || [0, 0, 0, 0, attOf(p, prevMonth()).yes ? 1 : 0, attNow(p).yes ? 1 : 0];
  const sum = p => hh(p).reduce((a, b) => a + b, 0);
  const lastCare = p => { const c = caresOf(p)[0]; return c ? c.d : ''; };
  const isMe = p => v2() && me.pid ? p.id === me.pid : p.name === me.name;
  const ok = pool.filter(p => !isMe(p) && !isLost(p) && !skipped(p) && (careDue(p) || (!caredNow(p) && !otherRem(p).length)));
  const staffOf = p => (areas.find(a => a.name === p.area && (!a.br || strip(a.br) === strip(p.br))) || {}).staff || 0;
  const nextLv = p => p.leader && (sc === '全區' ? staffOf(p) === 2 : sc === '本部' ? staffOf(p) === 3 : sc === '支部' ? !staffOf(p) && /地區/.test(p.role) : false);
  const lapsed = p => prevFull() && lapsedH(hh(p)); // 上個月資料沒匯入，就不能說他最近沒來
  const often = p => { const h = hh(p), L = h.length - 1; return [h[L - 2], h[L - 1], h[L]].filter(Boolean).length >= 2; };
  const no2 = noAttTxt();
  const steps = sc === '地區' ? [['下次聯絡到了', careDue], ['以前常來、最近沒來', lapsed], [no2, needCare], ['常出席', often]]
    : [['下次聯絡到了', careDue], [{ '全區': '本部幹部', '本部': '支部幹部', '支部': '地區幹部' }[sc] || '下一層幹部', nextLv], ['常出席', often], ['以前常來、最近沒來', lapsed], [no2, needCare]];
  const out = [], seen = new Set();
  steps.forEach(([why, f]) => { if (out.length >= 5) return; ok.filter(p => !seen.has(pk(p)) && f(p)).sort((a, b) => lastCare(a).localeCompare(lastCare(b)) || (f === often ? sum(b) - sum(a) : 0) || a.name.localeCompare(b.name, 'zh-Hant')).slice(0, 5 - out.length).forEach(p => { seen.add(pk(p)); out.push(Object.assign({ why }, p)); }); });
  return out;
}
const careTag = p => live() ? `<span class="tag ${prevFull() ? 'r' : 'y'}" style="display:inline-block;margin-top:4px;white-space:normal">${esc(noAttTxt())}</span>` : `<span class="tag ${p.last > 20 ? 'r' : 'g'}" style="display:inline-block;margin-top:4px">${p.last} 天沒聯絡</span>`;
const hasT = (p, t) => (p.talent || '').includes(t);
/* 姓名搜尋：張* 找姓張的、張啓* 找張啓開頭、張*洋 找張開頭洋結尾；? 代表一個字；沒有 * 就找包含這幾個字的。常見異體字（啟啓、台臺…）互相找得到 */
const VAR = '啟啓啔唘|台臺|峰峯|群羣|恆恒|為爲|衛衞|晉晋|沖冲|涼凉|況况|岳嶽|豐豊|吳呉吴|黃黄|溫温|戶户戸|錄録|鄉鄕|雙双|學斈|繡綉|珊姍|妍姸|錚鉦|裡裏|著着|峻埈|偉瑋|強强|眾衆|污汙|麵麪|館舘|筍笋|卻却|濬浚|煇輝|淨凈|嘆歎|勛勳|喆哲|堃坤|昇陞|詠咏|韻韵|曉暁|鐵鉄|龍竜|國国|劉刘|陳陈|張张|楊杨|許许|鄭郑|謝谢|賴赖|蔡蔡|葉叶|蕭萧|羅罗|顏顔|鍾鐘|邱丘|游遊|涂塗';
const VMAP = {}; VAR.split('|').forEach(g => [...g].forEach(c => { VMAP[c] = g[0]; }));
const vNorm = s => [...String(s || '').normalize('NFKC').toLowerCase()].map(c => VMAP[c] || c).join('');
function nameMatch(q, name, extra) {
  const terms = vNorm(q).replace(/[＊]/g, '*').replace(/[？]/g, '?').split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const n = vNorm(name).replace(/\s+/g, ''), all = n + ' ' + vNorm(extra || '');
  return terms.every(t => /[*?]/.test(t) ? new RegExp('^' + t.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$').test(n) : all.includes(t));
}
const aName = n => /幹部$/.test(n) ? n : n + '地區';
const roleSelect = () => LIVE ? (live() ? `<div class="role"><span style="flex:1;font-size:14px">已登入・${esc(auth.me.email)}</span><button class="chip" id="signOut" style="font-size:14px;padding:0 12px">登出</button></div>` : gate()) : `<label class="role"><span style="flex:none;font-weight:700">示範身分</span><select id="rolePick" aria-label="切換示範身分">${roles.map(r => `<option value="${esc(r.id)}"${r === role ? ' selected' : ''}>${esc(r.label)}・${esc(r.name)}</option>`).join('')}</select></label>`;

/* ---------- 日期 ---------- */
const today = (() => { try { const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date()).split('-').map(Number); return new Date(y, m - 1, d); } catch (e) { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); } })();
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const md = d => (d.getMonth() + 1) + '/' + d.getDate();
const monday = d => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const wk0 = monday(today);
const addD = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
// 所屬本部：後台有給就用後台的；沒有才看標題提到哪個本部（不限開頭，「延期 中清本部…」也認得；兩個都有算全區）
const evHq = t => { const a = t.includes('中清本部'), b = t.includes('中興本部'); return a && !b ? '中清本部' : b && !a ? '中興本部' : '全區'; };
const evColor = h => h === '中清本部' ? B : h === '中興本部' ? R : Y;
const events = D.events.map(([d, s, e, t, p]) => ({ d: parseD(d), ds: d, s, e, t, p, id: d + '|' + evN(t), hq: evHq(t) }));
// 登入後用即時日曆；讀不到日曆或沒登入才用內建的活動
// 沒登入時用後台給的公開活動（內部會議在後台就拿掉了）
const calSrc = () => live() ? auth.cal : LIVE ? auth.pub : null;
const calReady = () => { const c = calSrc(); return !!c && Array.isArray(c.list) && !c.error; };
let pubBusy = 0;
async function loadPub() {
  if (!LIVE || live() || pubBusy || auth.pub && Date.now() - auth.pub.got < 10 * 60e3) return;
  pubBusy = 1;
  try {
    const j = await (await fetch(CFG.apiUrl, { method: 'POST', body: JSON.stringify({ action: 'public_cal' }) })).json();
    auth.pub = { got: Date.now(), at: j.at, list: j.ok && !j.off && Array.isArray(j.list) ? j.list : null };
  } catch (e) { auth.pub = { got: Date.now(), list: null }; }
  pubBusy = 0;
  if (!live() && calReady() && !document.querySelector('#applyForm')) quietRender();
}
const calEvs = () => calReady() ? calSrc().list.map(x => ({ d: parseD(x.d), ds: x.d, s: x.s, e: x.e, t: x.t, p: x.p, ed: x.ed || '', id: evId(x.id, x.d, x.t), hq: x.hq || evHq(x.t) })) : events;
const calInScope = e => calReady() ? (e.hq === '全區' || !auth.me || !auth.me.hq || strip(auth.me.hq) === strip(e.hq)) : inScopeEv(e);
const inScopeEv = ev => ev.hq === '全區' || role.lvl === 0 || myAreas().some(a => a.hq === ev.hq);

/* 活動現在的狀態（台灣時間）：now 進行中／day 今天全天／next 還沒開始／end 已結束 */
const nowTP = () => { try { const [d, t] = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Taipei', dateStyle: 'short', timeStyle: 'medium' }).format(new Date()).split(' '); const [h, m, s] = t.split(':').map(Number), x = parseD(d); x.setHours(h, m, s); return x; } catch (e) { return new Date(); } };
const evAt = (d, hm) => { const [h, m] = String(hm).split(':').map(Number), x = new Date(d); x.setHours(h || 0, m || 0, 0, 0); return x; };
function evState(e, now) {
  if (!e.s) return now >= addD(e.ed ? parseD(e.ed) : e.d, 1) ? 'end' : now >= e.d ? 'day' : 'next';
  const st = evAt(e.d, e.s);
  let en = e.e ? evAt(e.ed ? parseD(e.ed) : e.d, e.e) : new Date(+st + 72e5); // 沒寫結束時間：當作兩小時
  if (en <= st) en = addD(en, 1);
  return now >= en ? 'end' : now >= st ? 'now' : 'next';
}

/* ---------- 座談會 ---------- */
const MEET_START = new Date(2027, 0, 17);
const meetings = D.meetings.map(x => {
  const wd = WK.indexOf(x[3]);
  return { br: x[0], area: x[1], grp: x[2], wd, time: x[4], host: x[5], addr: x[6], tel: x[7], guide: x[8], gosho: x[9], guideT: x[10], goshoT: x[11], youth: D.youth.includes(x[2]), date: wd >= 0 ? addD(MEET_START, wd) : null };
});

/* 登入後改用座談會試算表的資料 */
var meetMeta = { tabs: [], err: '' };
function applyMeetings(mt) {
  if (!mt || !Array.isArray(mt.list)) return;
  meetMeta.tabs = mt.tabs || []; meetMeta.err = mt.error || '';
  if (mt.error && !mt.list.length) return;
  meetings.length = 0;
  mt.list.forEach(m => { const date = m.date ? parseD(m.date) : null; meetings.push(Object.assign({}, m, { date, wd: date ? date.getDay() : -1, wdText: m.wd })); });
}

if (auth.meet) applyMeetings(auth.meet);

/* ---------- 共用 ---------- */
const head = (back, crumb) => `${STRIPES}<div class="top"><a class="back" href="#${back}" aria-label="返回"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg></a><span>${esc(crumb)}</span></div>`;
const title = (eb, a, em, b, sub) => `<div class="ttl"><div class="eyebrow">${eb}</div><h1>${a}<em>${em}</em>${b || ''}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div>`;
const tel = (n, label) => `<a class="call" href="tel:${esc(String(n).replace(/[^0-9+]/g, ''))}" aria-label="${esc(label || '撥打電話')} ${esc(n)}">${PHONE}</a>`;
const fakeTel = p => '09' + String(hash(p.name + p.area) % 100000000).padStart(8, '0').replace(/(\d{2})(\d{3})(\d{3})/, '$1-$2-$3');
const telOf = (p, area) => live() ? (p.tel ? tel(p.tel, p.name) : '') : tel(fakeTel(area ? Object.assign({ area }, p) : p), p.name);

/* ---------- 頁面 ---------- */
const pages = {};

// 首頁「廣布目標」：登入後讀試算表「地區目標」「簽卡名單」分頁（依自己的範圍加總）；沒登入顯示範例
function goalBlock(sample) {
  const lg = live() ? auth.goals : null;
  const goals = live() ? ((lg && lg.goals) || []).map((x, i) => [x.n, x.a, x.g, [B, Y, R, B][i % 4]]) : sample;
  const sign = live() ? (lg ? lg.sign : null) : 2 * Math.max(1, Math.ceil(myAreas().length / 3));
  if (live() && !goals.length && sign == null) return '';
  return `<section class="sec"><div class="sechead"><h2>廣布目標・${esc(role.title.split('・').pop())}</h2>${live() ? (auth.fresh && auth.fresh.goals ? `<span style="font-size:12px;color:var(--mute)">資料 ${esc(mdS(auth.fresh.goals))}</span>` : '') : '<span class="sample">示範數字</span>'}</div>
    <div class="card" style="display:flex;flex-direction:column;gap:14px">
    ${goals.map(([n, a, g, c]) => `<div><div style="display:flex;justify-content:space-between;font-size:14px;font-weight:700"><span>${esc(n)}</span><span><span class="num" style="font-size:20px;color:${c}">${a}</span> / ${g}</span></div><div class="bar" style="margin-top:6px"><i style="width:${g ? Math.min(100, Math.round(a / g * 100)) : 0}%;background:${c === Y ? '#FFC20E' : c}"></i></div></div>`).join('')}
    ${sign != null ? `<div style="background:#FDE7EA;border-radius:14px;padding:12px 14px;display:flex;justify-content:space-between;align-items:center;font-weight:700"><span>今年新簽卡</span><span><span class="num" style="font-size:22px;color:var(--r)">${sign}</span> 人</span></div>` : ''}
    </div></section>`;
}
// 首頁「座談會」：自己地區的場次直接列出來；沒有綁地區的，列每一天有幾場。月份照試算表最新的那一張
function meetCard() {
  const ds = meetings.filter(m => m.date).sort((a, b) => a.date - b.date || String(a.time).localeCompare(String(b.time)));
  const sec = (t, body) => `<section class="sec"><div class="sechead"><h2>${t}</h2><a href="#meetings" style="font-size:14px;font-weight:700">看座談會表 →</a></div>${body}</section>`;
  if (!ds.length) return sec('座談會', `<p class="card" style="margin:0;font-size:14px;color:var(--mute)">${meetings.length ? '日期還沒排好，先到座談會表看組別。' : '座談會表還沒有資料。'}</p>`);
  const a = ds[0].date, z = ds[ds.length - 1].date, t = `${a.getMonth() + 1} 月座談會`, y = meetings.filter(m => m.youth).length;
  const span = md(a) + (+a !== +z ? '–' + md(z) : '');
  const sum = `<p class="mtsum">${span}，共 ${meetings.length} 場${y ? `・<span class="tag y">青年主打</span> ${y} 場` : ''}${z < today ? '（已結束，等下個月的表）' : ''}</p>`;
  const area = live() ? strip(auth.me.area) : role.area;
  const my = area ? ds.filter(m => strip(m.area) === area && (!live() || !auth.me.br || !m.br || strip(m.br) === strip(auth.me.br))) : [];
  if (my.length) return sec(t, `${sum}<div class="list">${my.map(m => `<a class="row wkrow${m.date < today ? ' past' : ''}" href="#meetings"><span class="wkd"><b class="num">${md(m.date)}</b><small>週${WK[m.date.getDay()]}</small></span><div class="main"><b>${esc(m.grp)}組</b><small>${esc([m.time, aName(strip(m.area))].filter(Boolean).join('・'))}</small></div>${m.youth ? '<span class="tag y">青年主打</span>' : ''}</a>`).join('')}</div>`);
  const by = new Map(); ds.forEach(m => { const k = +m.date; if (!by.has(k)) by.set(k, { d: m.date, n: 0, y: 0 }); const x = by.get(k); x.n++; if (m.youth) x.y++; });
  return sec(t, `${sum}<div class="mtdays">${[...by.values()].map(x => `<a href="#meetings" class="${x.d < today ? 'past' : ''}"><small>週${WK[x.d.getDay()]}</small><b class="num">${md(x.d)}</b><span>${x.n} 場</span>${x.y ? `<i>主打 ${x.y}</i>` : ''}</a>`).join('')}</div>`);
}
// 首頁「這週活動」：明天到這週日；剩不到三場就接著列之後的。今天的在上面的活動卡
function weekCard() {
  const now = nowTP(), sun = addD(wk0, 6), main = nextCard.main;
  const up = calEvs().filter(e => calInScope(e) && e.d > today && e.id !== main && evState(e, now) !== 'end').sort((a, b) => a.d - b.d || String(a.s).localeCompare(String(b.s)));
  const wk = up.filter(e => e.d <= sun), later = up.filter(e => e.d > sun).slice(0, Math.max(0, 3 - wk.length));
  if (!up.length) return '';
  const row = e => `<a class="row wkrow" href="#calendar" data-wk="${e.d <= sun ? 0 : 1}"><span class="wkd"><b class="num" style="color:${evColor(e.hq)}">${md(e.d)}</b><small>週${WK[e.d.getDay()]}</small></span><div class="main"><b>${esc(e.t)}</b><small>${esc([e.s ? e.s + (e.e ? '–' + e.e : '') : '整天', e.p].filter(Boolean).join('・'))}</small></div></a>`;
  return `<section class="sec"><div class="sechead"><h2>這週活動</h2><a href="#calendar" style="font-size:14px;font-weight:700">看行事曆 →</a></div><div class="list">${wk.slice(0, 8).map(row).join('') || '<p class="wkh">這週接下來沒有其他活動</p>'}${wk.length > 8 ? `<p class="wkh">這週還有 ${wk.length - 8} 場，請看行事曆</p>` : ''}${later.length ? `<p class="wkh">接下來</p>${later.map(row).join('')}` : ''}</div></section>`;
}
// 首頁「最新傳達事項」：最近上傳的三份，點了直接看
function newDocs() {
  const l = liveDocs() ? docList().sort((a, b) => b.at - a.at).slice(0, 3) : [];
  return l.length ? `<section class="sec"><div class="sechead"><h2>最新傳達事項</h2><a href="#files" style="font-size:14px;font-weight:700">找全部資料 →</a></div><div class="list">${l.map(d => docRow(d, false)).join('')}</div></section>` : '';
}
// 首頁活動卡：進行中 → 今天接下來 → 今天全天 → 之後最近的一場；已結束的不再當「下一場」，但可以補登
const homeSig = () => { const now = nowTP(); return calEvs().filter(calInScope).map(e => evState(e, now)[0]).join(''); };
function nextCard() {
  const now = nowTP(), all = calEvs().filter(calInScope).map(e => Object.assign({ st: evState(e, now) }, e)).sort((a, b) => a.d - b.d || String(a.s).localeCompare(String(b.s)));
  const on = all.filter(e => e.st === 'now'), day = all.filter(e => e.st === 'day'), nx = all.filter(e => e.st === 'next'), td = e => +e.d === +today;
  const main = on[0] || nx.filter(td)[0] || day[0] || nx[0], ended = all.filter(e => e.st === 'end' && (td(e) || e.ed === ymd(today)));
  const rest = [...on, ...nx.filter(td), ...day].filter(e => e !== main); nextCard.main = main ? main.id : '';
  const lab = { now: 'NOW・進行中', day: 'TODAY・全天活動', next: 'NEXT・下一場' };
  const time = e => e.s ? (e.st === 'now' ? esc(e.s + (e.e ? '–' + e.e : '')) : esc(e.s) + ' 開始') : '整天';
  const card = main ? `<a class="next card" href="#calendar" style="color:inherit"><div class="datebox"><span>${main.d.getMonth() + 1} 月・週${WK[main.d.getDay()]}</span><span class="num">${main.d.getDate()}</span><span>${(() => { const n = Math.round((main.d - today) / 864e5); return main.st === 'now' ? '進行中' : n <= 0 ? '就是今天' : '倒數 ' + n + ' 天'; })()}</span></div>
    <div style="flex:1;display:flex;flex-direction:column;gap:4px;justify-content:center"><span style="font-size:12px;font-weight:700;color:var(--r);letter-spacing:2px">${lab[main.st]}</span><b style="font-size:17px;line-height:1.35">${esc(main.t)}</b><span style="font-size:13px;color:var(--mute)">${[time(main), esc(main.p)].filter(Boolean).join('・')}</span></div></a>` : '';
  const lines = rest.slice(0, 4).map(e => `<a href="#calendar"><span class="tag ${e.st === 'now' ? 'r' : e.st === 'day' ? 'y' : 'b'}">${e.st === 'now' ? '進行中' : e.st === 'day' ? '今天全天' : td(e) ? '今天' : '下一場 ' + md(e.d)}</span><span>${e.s ? esc(e.s) + ' ' : ''}${esc(e.t)}</span></a>`);
  if (ended.length && !listOff() && (live() || !LIVE)) lines.push(`<a href="#attend"><span class="tag g">今日已結束</span><span>${ended.map(e => esc(e.t)).join('、')}</span><b>補點名 →</b></a>`);
  const c = auth.cal || {}, bad = live() && (c.stale || c.error || syncSt.err) ? syncRow() : '';
  return card + (lines.length ? `<div class="nextmore">${lines.join('')}</div>` : '') + bad;
}
setInterval(() => { if ((location.hash || '#home') !== '#home' || document.visibilityState !== 'visible') return; const k = homeSig(); if (nextCard.k !== undefined && nextCard.k !== k) quietRender(); nextCard.k = k; }, 30e3);
const fireTile = () => `<div class="duo" style="grid-template-columns:minmax(0,1fr)"><a class="tfire" href="#fire"><span class="tf-cards" aria-hidden="true"><i></i><i></i><i></i></span>
     <span class="tk">DAILY SPARK<b>今日指導</b></span><b>翻開今天的<br>火種</b><span class="tf-d">${today.getMonth() + 1} 月 ${today.getDate()} 日・三選一</span><span class="go">抽一張給自己 →</span></a></div>`;
pages.home = () => {
  const ppl = myPeople();
  const goals = [['個人資料卡', 6, 10, B], ['御本尊', 1, 2, Y], ['My創新', 8, 12, R], ['實動會員數', 14, 18, B]].map(([n, a, g, c]) => { const k = Math.max(1, myAreas().length); return [n, a * k, g * k, c]; });
  // 名單關著時只放用得到的幾格，不重複；「名單顯示」改回「開」就換回原本九格
  const tiles = listOff() ? [['活動行事曆', '曆', 'calendar', B, '#E7EDFA'], ['座談會表', '座', 'meetings', Y, '#FFF4D1'], ['找資料', '資', 'files', R, '#FDE7EA'], ['創價班執勤', '創', 'sokaban', B, '#E7EDFA', 0], ['創價班年度企劃', '企', 'sokaban', Y, '#FFF4D1', 2], ['學生部年度企劃', '學', 'students', R, '#FDE7EA'], ['抽火種', '火', 'fire', R, '#FDE7EA']] : [['活動行事曆', '曆', 'calendar', B, '#E7EDFA'], ['座談會表', '座', 'meetings', Y, '#FFF4D1'], ['鼓勵追蹤', '勵', 'encourage', R, '#FDE7EA'], ['組織層級', '層', 'org', R, '#FDE7EA'], ['人才單位', '才', 'students', B, '#E7EDFA'], ['資料庫', '資', 'files', Y, '#FFF4D1'], ['學生部', '學', 'students', Y, '#FFF4D1'], ['創價班', '創', 'sokaban', B, '#E7EDFA'], ['傳達事項', '傳', 'files', R, '#FDE7EA']];
  return `
  <div class="hhead"><div class="brand"><b>TAICHUNG CENTRAL</b><span>台中中區 男子部</span></div>
  <a class="fire" href="#fire"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="#FFC20E" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"><path d="M12 2c1 3.5 5 6 5 11a5 5 0 0 1-10 0c0-2.5 1.2-4 2.5-5.5C9.8 9.5 11 10 11.5 11 12.5 8 12 5 12 2z"/></svg>抽火種</a></div>
  <section class="hero${live() ? ' slim' : ''}" aria-label="年度主題">
    <div class="t"><small>${esc(D.settings.year)}・ROAD TO 100</small><div>${esc(D.settings.theme).replace(' ', '<br>')}</div></div>
    <div class="bt"><p>${esc(role.name)}，早安・${esc(role.title)}</p><h1>今日出陣</h1><div class="sl"><span class="tri" aria-hidden="true"><i></i><i></i><i></i></span>${esc(D.settings.slogan)}</div></div>
  </section>
  ${live() ? '' : roleSelect()}
  ${live() ? '<a class="search homeq" href="#files" data-goq="1"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg>搜尋資料、重點或活動</a>' : ''}
  ${nextCard()}
  ${weekCard()}
  ${listOff() ? '' : (() => { const C = careStats(ppl), next = C.sug.slice(0, 3), n = C.need.length, done = C.cared.length; return `<div class="duo">
    <div class="tcare"><svg class="tc-ic" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>
     <span class="tk">ENCOURAGE<b>鼓勵對象</b></span>
     <span class="tc-n"><span class="num">${C.pend.length}</span><small>位待關心</small></span>
     <span class="tc-bar" role="img" aria-label="應關心 ${n} 人，已關心 ${done} 人"><i style="width:${n ? Math.round(done * 100 / n) : 0}%"></i></span>
     <span class="tc-who">${next.length ? '今天先打給：' + next.map(p => live() && auth.cares ? `<button type="button" class="tc-p" data-goto="${esc(pk(p))}">${esc(p.name)}</button>` : esc(p.name)).join(live() && auth.cares ? ' ' : '、') : C.pend.length ? '目前沒有建議聯絡對象' : n ? '這個月全部都關心過了，太棒了！' : '目前沒有需要關心的人'}</span>
     <a class="go tc-go" href="#encourage"><span class="wide">${live() ? noAttTxt() : '兩週以上沒聯絡'}・</span>去關心 →</a></div>
    <a class="tfire" href="#fire"><span class="tf-cards" aria-hidden="true"><i></i><i></i><i></i></span>
     <span class="tk">DAILY SPARK<b>今日指導</b></span>
     <b>翻開今天的<br>火種</b>
     <span class="tf-d">${today.getMonth() + 1} 月 ${today.getDate()} 日・三選一</span>
     <span class="go">抽一張給自己 →</span></a>
  </div>`; })()}
  ${adminCard()}
  ${dueCard()}
  ${meetCard()}
  ${newDocs()}
  ${hlCards(4)}
  ${listOff() ? fireTile() : ''}
  ${a2hs()}
  <section class="sec"><div class="sechead"><h2>功能</h2></div><div class="grid3">
    ${tiles.map(([n, ch, h, c, bg, sk]) => `<a class="tile" href="#${h}"${sk === undefined ? '' : ` data-skt="${sk}"`}><i style="background:${bg};color:${c}">${ch}</i>${n}</a>`).join('')}
  </div>${live() ? `<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:10px">${listOff() ? '' : '<a class="chip" href="#trend" style="justify-content:center;font-size:14px">出席趨勢</a>'}${!listOff() && (isLeader(auth.me.role) || auth.me.scope === '全區') ? '<a class="chip" href="#report" style="justify-content:center;font-size:14px">開會報告</a>' : ''}<button class="chip" id="tourOpen" style="justify-content:center;font-size:14px">使用教學</button></div>` : ''}</section>
  ${goalBlock(goals)}
  ${live() ? roleSelect() : ''}`;
};

// 一鍵傳到 LINE（手機會打開 LINE 選聊天室；電腦改成複製文字）
const siteUrl = h => location.origin + location.pathname + '?openExternalBrowser=1' + h; // 在 LINE 點會直接用手機瀏覽器開
const lineBtn = (text, small) => `<a class="chip line" data-line="${esc(text)}" href="https://line.me/R/share?text=${encodeURIComponent(text)}" target="_blank" rel="noopener" style="font-size:${small ? 13 : 14}px;padding:0 12px;display:inline-flex;align-items:center;gap:4px;background:#06C755;color:#fff;border-color:#06C755">傳到 LINE</a>`;
const EV_ROLES = [['ctrl', '場控'], ['emcee', '司儀'], ['sound', '音控'], ['sub1', '副唱導1'], ['sub2', '副唱導2']];
const evKey = s => String(s || '').replace(/[\s　]/g, '');
// 擔當、執勤都用場次ID 對；沒有 ID 的舊資料，那一天只有一場同名的才算它
const evFind = (o, e) => { const l = o && Array.isArray(o.list) ? o.list : []; if (v2()) { const x = l.find(x => x.eid === e.id); if (x) return x; } return calEvs().filter(x => x.ds === e.ds && evKey(x.t) === evKey(e.t)).length > 1 && v2() ? null : l.find(x => !x.q && (!v2() || !x.eid) && x.d === e.ds && evKey(x.ev) === evKey(e.t)) || null; };
const evRoleFor = e => evFind(auth.evroles, e);
const dutyFor = e => evFind(auth.duty, e);
pages.calendar = () => {
  const w = store.get('calW', 0);
  const liveCal = calReady();
  const evs = calEvs();
  const ranges = [0, 1].map(i => { const s = addD(wk0, i * 7), e = addD(s, 6); return { s, e, list: evs.filter(x => x.d >= s && x.d <= e && calInScope(x)) }; });
  const isAdmin = live() && auth.me && auth.me.scope === '全區';
  const calSt = pages.calendar.st || (pages.calendar.st = { open: '' });
  const roleBlock = e => {
    if (!liveCal) return '';
    const x = dutyFor(e), r = evRoleFor(e) || {}, key = e.id;
    const canEdit = !listOff() && (isAdmin || auth.me && auth.me.hq && e.hq !== '全區' && strip(auth.me.hq) === strip(e.hq));
    const crew = x ? [x.s1, x.s2, x.s3].filter(Boolean).join('、') : '';
    const sub = [r.sub1, r.sub2].filter(Boolean).join('、');
    const roles = [['場控', r.ctrl], ['司儀', r.emcee], ['音控', r.sound], ['副唱導', sub]].filter(a => a[1]);
    const line = (l, v) => `<div style="display:block;font-size:13px;line-height:1.7"><span style="color:var(--mute)">${l}</span> ${v}</div>`;
    let h = '';
    if (roles.length) h += line('擔當', roles.map(([l, v]) => l + ' <b style="display:inline;font-size:inherit">' + esc(v) + '</b>').join('・'));
    if (x && (x.lead || crew)) h += line('創價班', (x.lead ? '負責人 <b style="display:inline;font-size:inherit">' + esc(x.lead) + '</b>' : '') + (crew ? (x.lead ? '・' : '') + esc(crew) : '') + (x.gather ? '・集合 ' + esc(x.gather) : ''));
    if (calSt.open === key && canEdit) {
      const inp = (k, l) => `<label style="display:block;font-size:12px;font-weight:700">${l}<input name="${k}" value="${esc(r[k] || '')}" style="display:block;width:100%;min-height:40px;border-radius:10px;border:1.5px solid #E4E7EC;padding:0 10px;margin-top:2px;font:inherit"></label>`;
      return `<div style="display:block;margin-top:6px">${h}</div><form class="evRoleForm" data-key="${esc(key)}" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px;margin-top:8px">${EV_ROLES.map(([k, l]) => inp(k, l)).join('')}<div style="display:flex;gap:8px;align-items:end;grid-column:1/-1"><button class="btn red" type="submit" style="flex:1;min-height:40px">儲存擔當</button><button class="btn ghost" type="button" data-evclose="1" style="min-height:40px">取消</button></div></form>`;
    }
    const shareTxt = `【${e.hq && e.hq !== '全區' ? e.hq : '中區男子部'}】${md(e.d)}（${WK[e.d.getDay()]}）${e.s ? ' ' + e.s : ''}\n${e.t}${e.p ? '\n地點：' + e.p : ''}${roles.length ? '\n' + roles.map(([l, v]) => l + '：' + v).join('　') : ''}\n${siteUrl('#calendar')}`;
    return `<div style="display:block;margin-top:6px">${h}</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">${canEdit ? `<button class="chip" data-evfill="${esc(key)}" style="font-size:13px;padding:0 12px">${roles.length ? '修改擔當' : '填寫擔當'}</button>` : ''}${lineBtn(shareTxt, true)}</div>`;
  };
  const cur = ranges[w];
  const calId = '34jkdej34f62eais296pgg2fuc@group.calendar.google.com';
  return `${head('home', '來自「台中中區男子部課表」Google 日曆')}
  ${title('THIS WEEK &amp; NEXT', '活動', '提醒', '', '只看這週和下週，日曆一改，這裡就跟著變。')}
  <div class="tabs" role="tablist" style="grid-template-columns:repeat(2,minmax(0,1fr))">${ranges.map((r, i) => `<button role="tab" aria-selected="${i === w}" class="${i === w ? 'on' : ''}" data-calw="${i}">${i ? '下週' : '這週'}<small>${md(r.s)}–${md(r.e)}・${r.list.length} 個活動</small></button>`).join('')}</div>
  ${syncRow()}
  <div style="padding:4px 20px 0">${cur.list.length ? cur.list.map(e => `<div class="ev"><div class="d"><span class="num" style="color:${evColor(e.hq)}">${md(e.d)}</span><small>週${WK[e.d.getDay()]}</small></div><div class="c" style="border-color:${evColor(e.hq)}"><span class="k" style="color:${evColor(e.hq)}">${esc(e.hq)}${{ now: '・進行中', end: '・已結束' }[+e.d <= +today ? evState(e, nowTP()) : ''] || ''}</span><b>${esc(e.t)}</b><span>${e.s ? esc(e.s) + '–' + esc(e.e) : '整天'}${e.p ? '・' + esc(e.p) : ''}</span>${roleBlock(e)}</div></div>`).join('') : '<p class="card" style="margin-top:12px">這週日曆上還沒有活動。</p>'}</div>
  ${LIVE && !live() ? '<p class="note">這裡只有一般活動，幹部會議、彩排等內部行程登入後才看得到。藍色是中清本部、紅色是中興本部、黃色是全區活動。</p><div style="margin:10px 20px 0"><button type="button" class="chip on" data-login="1">登入看全部活動</button></div>' : `<div style="margin:22px 20px 0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">
    <a class="btn" href="https://calendar.google.com/calendar/u/0/r?cid=${encodeURIComponent(calId)}">訂閱 Google 日曆</a>
    <a class="btn ghost" href="https://calendar.google.com/calendar/embed?src=${encodeURIComponent(calId)}&ctz=Asia%2FTaipei">看完整行事曆</a></div>
  <p class="note">藍色是中清本部、紅色是中興本部、黃色是全區活動，只會列出你所屬本部和全區的活動。${liveCal ? '日曆改了，按「更新」就會換成最新的；切回網站時超過 ' + SYNC_MIN + ' 分鐘也會自動更新。' + (listOff() ? '擔當和執勤的姓名暫停顯示。' : '場控、司儀等擔當存在「活動擔當」分頁，創價班從「創價班」分頁帶過來。') : '活動資料為 ' + esc(D.calendarFetched) + ' 從日曆抓下的版本，正式版會即時抓。'}</p>`}`;
};

// 分享座談會：不帶屋主姓名、地址、電話
const meetShare = m => `【座談會${m.youth ? '・青年主打場' : ''}】${m.date ? md(m.date) + '（' + WK[m.date.getDay()] + '）' : (m.wdText || '')}${m.time ? ' ' + m.time : ''}\n${[m.br && strip(m.br) + '支部', m.area && strip(m.area) + '地區', m.grp && m.grp + '組'].filter(Boolean).join(' ')}${m.guide ? '\n指導幹部：' + m.guide : ''}${m.gosho ? '\n御書講師：' + m.gosho : ''}${m.mc ? '\n司儀：' + m.mc : ''}${m.relax ? '\n輕鬆時間：' + m.relax : ''}\n地點請問組長\n${siteUrl('#meetings')}`;
pages.meetings = () => {
  const st = pages.meetings.st || (pages.meetings.st = { f: '全部', q: '', open: '' });
  const scoped = live() ? meetings : meetings.filter(m => role.lvl === 0 || myAreas().some(a => a.name === m.area));
  const base = scoped.length ? scoped : meetings;
  const brs = [...new Set(base.map(m => m.br))];
  const q = st.q.trim();
  const rows = base.filter(m => (st.f === '全部' || (st.f === '青年主打場' ? m.youth : m.br === st.f)) && (!q || [m.grp, m.area, m.br, m.host].join(' ').includes(q)));
  const dkey = d => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  const days = [...new Set(rows.filter(m => m.date).map(m => dkey(m.date)))].sort((a, b) => a - b).map(k => { const list = rows.filter(m => m.date && dkey(m.date) === k).sort((a, b) => a.time.localeCompare(b.time)); return { date: list[0].date, i: list[0].date.getDay(), list }; });
  const noTime = rows.filter(m => !m.date);
  const myArea = live() ? strip(auth.me.area) : role.area;
  const my = myArea ? meetings.filter(m => strip(m.area) === myArea && (!live() || !auth.me.br || !m.br || strip(m.br) === strip(auth.me.br))).sort((a, b) => (a.date ? +a.date : 9e15) - (b.date ? +b.date : 9e15) || String(a.time).localeCompare(String(b.time))) : [];
  const youth = meetings.filter(m => m.youth), wkY = youth.filter(m => m.date && m.date >= wk0 && m.date <= addD(wk0, 6)).length;
  const range = (() => { const ds = meetings.filter(m => m.date).map(m => m.date).sort((a, b) => a - b); return ds.length ? md(ds[0]) + '（' + WK[ds[0].getDay()] + '）～' + md(ds[ds.length - 1]) + '（' + WK[ds[ds.length - 1].getDay()] + '）' : ''; })();
  const crumb = live() && meetMeta.tabs.length ? meetMeta.tabs.map(t => t.hq).join('、') + '・' + meetMeta.tabs[0].month.replace('.', ' 年 ').replace(/ 0?(\d+)$/, ' $1') + ' 月' : '中清本部・2027 年 1 月';
  const row = m => {
    const mk = m.id || [m.br, m.area, m.grp].join('|'), o = st.open === mk;
    return `<div><button class="mt ${m.youth ? 'yt' : ''}" data-open="${esc(mk)}" aria-expanded="${o}"><span class="num">${esc(m.time || '—')}</span><span style="flex:1;min-width:0"><b>${esc(m.grp)}組</b><small>${esc(m.area)}・${esc(m.br)}${m.wdText && /週/.test(m.wdText) ? '・每月' + esc(m.wdText) : ''}${listOff() ? '' : '｜屋主 ' + esc(m.host || '—')}</small></span>${m.youth ? '<span class="tag y">青年主打</span>' : ''}<span aria-hidden="true" style="font-size:20px;font-weight:700">${o ? '−' : '+'}</span></button>
    ${o ? `<div class="mdet ${m.youth ? '' : 'n'}">${listOff() ? '' : `<div class="kv"><div>指導幹部<b>${esc(m.guide ? m.guide + ' ' + (m.guideT || '') : '待安排')}</b>${m.guideTel ? `<a href="tel:${esc(m.guideTel.replace(/[^0-9]/g, ''))}" style="font-size:13px">${esc(m.guideTel)}</a>` : ''}</div><div>御書講師<b>${esc(m.gosho ? m.gosho + ' ' + (m.goshoT || '') : '待安排')}</b>${m.goshoTel ? `<a href="tel:${esc(m.goshoTel.replace(/[^0-9]/g, ''))}" style="font-size:13px">${esc(m.goshoTel)}</a>` : ''}</div></div><div class="kv" style="margin-top:8px"><div>司儀<b>${esc(m.mc || '待安排')}</b></div><div>輕鬆時間<b>${esc(m.relax || '待安排')}</b></div></div>
      ${live() ? `<form class="roleForm" data-hq="${esc(m.hq || '')}" data-area="${esc(m.area)}" data-grp="${esc(m.grp)}" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px"><input name="mc" value="${esc(m.mc || '')}" placeholder="司儀" aria-label="司儀" style="flex:1;min-width:110px;min-height:40px;border-radius:10px;border:1.5px solid #E4E7EC;padding:0 10px;font:inherit"><input name="relax" value="${esc(m.relax || '')}" placeholder="輕鬆時間" aria-label="輕鬆時間" style="flex:1;min-width:110px;min-height:40px;border-radius:10px;border:1.5px solid #E4E7EC;padding:0 10px;font:inherit"><button class="chip" type="submit" style="font-size:14px">儲存擔當</button></form>` : ''}`}
      ${m.note ? `<p style="margin:10px 0 0;font-size:13px;color:var(--mute)">備註：${esc(m.note)}</p>` : ''}
      <div style="margin-top:10px">${lineBtn(meetShare(m))}</div>
      <p style="margin:10px 0 4px;font-size:14px">${listOff() ? '姓名、地址和電話暫停顯示' : `屋主 <b>${esc(m.host || '—')}</b>`}</p>
      ${m.addr ? `<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(m.addr.split('(')[0])}" style="font-size:14px;font-weight:700">${esc(m.addr)} ↗</a>` : ''}
      ${m.tel ? m.tel.split(/\s+/).filter(Boolean).map(t => `<div style="display:flex;align-items:center;gap:10px;margin-top:10px"><a class="btn" style="flex:1" href="tel:${esc(t.replace(/[^0-9]/g, ''))}">撥打屋主電話 ${esc(t)}</a></div>`).join('') : ''}</div>` : ''}</div>`;
  };
  return `${head('home', crumb)}
  ${title('ZADANKAI WEEK', '', '座談會', '週', `${range ? range + '，' : ''}共 ${meetings.length} 場`)}
  ${live() && meetMeta.err ? `<p class="note" style="color:var(--r)">讀不到座談會試算表（${esc(meetMeta.err)}），先顯示上次的資料。</p>` : ''}
  ${my.length ? `<div class="card" style="margin:16px 20px 0;background:var(--b);color:#fff"><span style="font-size:13px;font-weight:700;color:var(--y)">我的地區・${esc(aName(strip(my[0].area)))}・${my.length} 組</span>${my.map(m => `<div class="mymeet"><div style="font-size:20px;font-weight:900">${esc(m.grp)}組 <span style="font-size:15px;font-weight:500">${m.date ? md(m.date) + '（' + WK[m.date.getDay()] + '）' : '日期未定'} ${esc(m.time)}</span>${m.youth ? ' <span class="tag y">青年主打</span>' : ''}</div><div style="font-size:14px;margin-top:2px">${listOff() ? '' : '屋主 ' + esc(m.host || '—')}${m.addr ? '・' + esc(m.addr) : ''}</div></div>`).join('')}</div>` : ''}
  <button class="banner" data-f="青年主打場"><span class="tag y">青年主打</span><span>${wkY ? `本週 ${wkY} 場，一起去衝！` : '本週沒有青年主打場'}<small style="display:block;font-size:12px;font-weight:500">這份座談會表共 ${youth.length} 場</small></span><span style="margin-left:auto;color:var(--y);font-size:14px;white-space:nowrap">只看這些 →</span></button>
  <div style="padding:14px 20px 0"><input class="search" id="mq" type="search" placeholder="${listOff() ? '搜尋組別或地區' : '搜尋組別、地區或屋主'}" value="${esc(st.q)}" aria-label="搜尋座談會"></div>
  <div class="chips" style="padding:12px 20px 0">${['全部', '青年主打場', ...brs].map(c => `<button class="chip ${c === '青年主打場' ? 'hot' : ''} ${st.f === c ? 'on' : ''}" data-f="${esc(c)}">${c === '全部' || c === '青年主打場' ? c : esc(c) + '支部'}</button>`).join('')}</div>
  <div class="days">${days.map(d => `<section class="sec" style="padding-top:20px"><div class="sechead" style="justify-content:flex-start"><span class="num" style="font-size:30px;color:${d.i === 0 ? R : d.i === 6 ? Y : B}">${md(d.date)}</span><h2>星期${WK[d.i]}</h2><span class="sample">${d.list.length} 場</span></div><div class="list" style="padding:4px 0">${d.list.map(row).join('')}</div></section>`).join('')}</div>
  ${noTime.length ? `<section class="sec"><div class="sechead"><h2>日期未定</h2><span class="sample">${noTime.length} 場，還沒排在哪一天</span></div><div class="list">${noTime.map(row).join('')}</div></section>` : ''}
  ${rows.length ? '' : '<p class="note">找不到符合的場次。</p>'}
  <p class="note">紅底就是座談會試算表裡標紅色的青年主打場。${listOff() ? '' : '指導幹部和御書講師填進試算表後，這裡會自動出現。'}</p>`;
};

/* 抽火種：每天自動換成官方「每日箴言」，再抽一張從整年 366 則＋主題箴言裡抽 */
const DAILY = window.DAILY || {};
const dKey = d => (d.getMonth() + 1) + '-' + d.getDate();
const DECK = (() => { const seen = new Set(), out = []; Object.entries(DAILY).forEach(([k, [text, src]]) => { if (!seen.has(text)) { seen.add(text); out.push({ text, src, day: k }); } }); D.quotes.forEach(q => { if (!seen.has(q.text)) { seen.add(q.text); out.push({ text: q.text, src: q.src, t: q.t }); } }); return out; })();
const todayQ = () => { const k = dKey(today), x = DAILY[k]; return x ? { text: x[0], src: x[1], day: k, today: 1 } : DECK[Math.floor((today - new Date(today.getFullYear(), 0, 0)) / 864e5) % DECK.length]; };
const flame = sz => `<svg aria-hidden="true" width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="#FFC20E" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"><path d="M12 2c1 3.5 5 6 5 11a5 5 0 0 1-10 0c0-2.5 1.2-4 2.5-5.5C9.8 9.5 11 10 11.5 11 12.5 8 12 5 12 2z"/></svg>`;
const qFilter = t => DECK.filter(q => t === '全部' || q.text.includes(t) || q.t === t);
/* 發三張蓋著的牌：「全部」時今日箴言一定在其中一張 */
const deal = t => { const deck = qFilter(t), out = []; const tq = todayQ(); if (t === '全部') out.push(tq); while (out.length < 3 && out.length < deck.length) { const q = deck[Math.floor(Math.random() * deck.length)]; if (!out.some(x => x.text === q.text)) out.push(q); } for (let i = out.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [out[i], out[k]] = [out[k], out[i]]; } return out; };
pages.fire = () => {
  const st = pages.fire.st || (pages.fire.st = { t: '全部', hand: deal('全部'), pick: -1 });
  const chips = `<div style="padding:20px 20px 0;font-size:14px;font-weight:700">想抽哪一類？</div><div class="chips" style="padding:8px 20px 0">${['全部', '勇氣', '青春', '希望', '鼓勵', '幸福', '友情'].map(t => `<button class="chip ${st.t === t ? 'on' : ''}" data-qt="${t}">${t}</button>`).join('')}</div>`;
  const foot = `<p class="note">共 ${DECK.length} 則，取自池田大作官方網站的<a href="https://www.daisakuikeda.org/cht/sub/quotations/index.html">每日箴言</a>和主題箴言。三張牌裡有一張是今天的每日箴言。</p>`;
  if (st.pick < 0) return `${head('home', '今日指導')}
  ${title('DAILY SPARK', '選一張', '火種', '', '靜下心，想著今天要突破的挑戰，憑直覺選一張。')}
  <div class="hand">${st.hand.map((q, i) => `<button class="pcard back" data-pick="${i}" aria-label="選第 ${i + 1} 張"><span class="pc-no">${['Ⅰ', 'Ⅱ', 'Ⅲ'][i]}</span></button>`).join('')}</div>
  <p style="text-align:center;margin:14px 20px 0;font-weight:700;color:var(--mute)">${today.getMonth() + 1} 月 ${today.getDate()} 日・點一張翻開</p>
  ${chips}${foot}`;
  const q = st.hand[st.pick], isT = q.text === todayQ().text;
  return `${head('home', '今日指導')}
  ${title('DAILY SPARK', '你的', '火種', '', '把這句話帶進今天的每一場對話。')}
  <article class="pcard face flip${q.text.length > 110 ? ' long' : q.text.length > 70 ? ' mid' : ''}"><div class="pc-top"><span>${isT ? `今日箴言・${today.getMonth() + 1}/${today.getDate()}` : (st.t !== '全部' ? esc(st.t) + '・' : '') + '火種'}</span>${flame(22)}</div>
   <p class="pc-q">${esc(q.text)}</p>
   <div class="pc-by"><b>池田大作</b><small>${esc(q.src)}</small></div></article>
  <div style="margin:16px 20px 0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px"><button class="btn red" id="redeal">再選一次</button><button class="btn ghost" id="copyq">複製這張</button></div>
  <div style="margin:10px 20px 0;display:flex;justify-content:center">${lineBtn(q.text + '\n—— 池田大作 ' + q.src + '\n\n今天的火種 🔥 ' + siteUrl('#fire'))}</div>
  ${chips}${foot}`;
};

/* 關懷紀錄草稿：打到一半畫面重畫、存檔失敗或重新登入都還在；存好才清掉（只在這個分頁，關掉就沒了） */
const draftKey = key => (auth.me && auth.me.email || '') + '|' + key;
const drafts = () => { try { return JSON.parse(sessionStorage.getItem('zq_draft') || '{}'); } catch (e) { return {}; } };
const setDraft = (k, v) => { const o = drafts(); if (v) o[k] = v; else delete o[k]; try { sessionStorage.setItem('zq_draft', JSON.stringify(o)); } catch (e) {} };
const keepDraft = f => setDraft(draftKey(f.dataset.pk), Object.assign(Object.fromEntries(new FormData(f)), { done: undefined, keep: [...f.querySelectorAll('input[name=done]')].filter(x => !x.checked).map(x => x.value) }));
pages.encourage = () => {
  const st = pages.encourage.st || (pages.encourage.st = { f: '待關心', hq: '', open: '', q: '' });
  const ar = myAreas();
  const hqOf = a => a.staff === 1 || !a.hq ? '區級' : strip(a.hq) + '本部';
  const pool = live() ? myPeople() : myPeople().filter(needCare);
  const isTarget = p => st.f === '全部' ? true : needCare(p);
  const base = pool.filter(p => isTarget(p) && nameMatch(st.q, p.name, (p.group || '') + ' ' + (p.talent || '')));
  const list = base.filter(p => st.f === '全部' || (st.f === '已關心') === caredNow(p));
  const C = careStats(pool), need = C.need, cnt = C.cared.length;
  const keys = [...new Set(ar.filter(a => a.people.length).map(hqOf))].sort((x, y) => (x === '區級' ? -1 : y === '區級' ? 1 : x.localeCompare(y, 'zh-Hant')));
  const k = keys.includes(st.hq) ? st.hq : keys.find(x => x !== '區級' && list.some(p => hqOf(ar.find(a => a.name === p.area) || {}) === x)) || keys[0] || '';
  st.hq = k;
  const KINDS = ['電訪', '家訪', '見面', '訊息', '其他'];
  const pRow = p => {
    const key = pk(p), cs = live() && auth.cares ? caresOf(p) : [], last = cs.find(c => !isMark(c)), open = st.open === key, d = caredNow(p), dr = open ? drafts()[draftKey(key)] || {} : {}, rems = openRem(p).sort((a, b) => a.next.localeCompare(b.next)), myRem = rems.filter(c => c.mine);
    return `<div class="row" data-pk="${esc(key)}" style="flex-wrap:wrap"><div class="main"><b>${esc(p.name)}${twinTag(p)} ${p.age ? `<span style="font-size:13px;font-weight:500;color:var(--soft)">${esc(p.age)} 歲</span>` : ''}</b><small>${esc([p.group, p.talent, p.leader ? p.role : ''].filter(Boolean).join('・'))}</small>${p.why ? `<span class="tag ${p.why === '下次聯絡到了' ? 'r' : 'b'}" style="display:inline-block;margin-top:4px">${esc(p.why)}</span>` : needCare(p) ? careTag(p) : ''}${(() => { const g = live() && auth.cares ? goalsOf(p) : null; return g ? `<small class="pgoal">${g.g1 ? `<span><b>挑戰</b>${esc(g.g1)}</span>` : ''}${g.g2 ? `<span><b>祈求</b>${esc(g.g2)}</span>` : ''}</small>` : ''; })()}${last ? `<small style="display:block;margin-top:4px;color:var(--ink)"><span class="tag b" style="font-size:11px">${esc(last.kind)}</span> ${md(parseD(last.d))} ${esc(last.text.slice(0, 40))}${last.text.length > 40 ? '…' : ''}<span style="color:var(--mute)">・${esc(last.by)}</span></small>` : ''}${rems.map(c => `<small class="remline${c.next < ymd(today) ? ' late' : ''}">${c.mine ? '你' : esc(c.own)}約 ${esc(mdS(c.next))} 聯絡${c.next < ymd(today) ? '（已逾期）' : c.next === ymd(today) ? '（今天）' : ''}</small>`).join('')}</div>
      ${live() && auth.cares ? `<button class="chip ${d ? 'on' : ''}" data-copen="${esc(key)}" style="font-size:14px;padding:0 12px">${open ? '收起' : d ? '已關心・紀錄' : '寫紀錄'}${cs.length ? ' ' + cs.length : ''}</button>` : `<button class="chip ${d ? 'on' : ''}" data-care="${esc(p.name + p.area)}" style="font-size:14px;padding:0 12px">${d ? '已關心 ✓' : '標記關心'}</button>`}${telOf(p)}
      ${p.why && live() && auth.cares ? `<div class="quick5">${st.skip === key ? `<span>先略過：</span><button class="chip" data-q5="skip|${esc(key)}">這個月先略過</button><button class="chip" data-q5="lost|${esc(key)}">失聯了</button><button class="chip" data-q5="no|">取消</button>` : `<button class="chip" data-q5="done|${esc(key)}">✓ 已聯絡</button><button class="chip" data-q5="ask|${esc(key)}">略過</button>`}</div>` : ''}${isLost(p) && !p.why ? `<span class="tag" style="background:#F2F4F7;color:var(--mute)">失聯</span>` : ''}
      ${open ? `<div style="flex-basis:100%;margin-top:10px">${rems.map(c => remBox(c, p, st)).join('')}<form class="careForm" data-pk="${esc(key)}" data-pid="${esc(p.id || '')}" data-name="${esc(p.name)}" data-area="${esc(p.ar0 ?? p.area)}" style="display:grid;gap:8px;background:#F6F7FB;border-radius:14px;padding:12px">
        <div style="display:flex;gap:6px;flex-wrap:wrap">${KINDS.map((x, i) => `<label class="chip" style="font-size:14px;padding:0 12px;cursor:pointer"><input type="radio" name="kind" value="${x}" ${(dr.kind ? dr.kind === x : i === 0) ? 'checked' : ''} style="margin-right:4px">${x}</label>`).join('')}<input type="date" name="d" value="${esc(dr.d || ymd(today))}" style="margin-left:auto;min-height:40px;border-radius:10px;border:1.5px solid #E4E7EC;padding:0 8px;font:inherit"></div>
        <textarea name="text" rows="3" maxlength="1000" placeholder="聊了什麼？近況、心情、需要的協助、下次約定…" style="width:100%;border-radius:12px;border:1.5px solid #E4E7EC;padding:10px;font:inherit;resize:vertical">${esc(dr.text || '')}</textarea>
        ${(() => { const g = goalsOf(p) || {}; return `<div class="cgoal"><label>目前挑戰目標<input name="g1" maxlength="200" value="${esc(dr.g1 ?? g.g1 ?? '')}" placeholder="例如：每天早晚勤行、帶朋友來座談會"></label><label>祈求目標<input name="g2" maxlength="200" value="${esc(dr.g2 ?? g.g2 ?? '')}" placeholder="例如：工作順利、家人健康"></label><small>這位夥伴自己的目標。上次寫的會留著，有變再改。</small></div>`; })()}
        ${v2() ? myRem.map(c => `<label class="donebox"><input type="checkbox" name="done" value="${esc(remKey(c))}" ${(dr.keep || []).includes(remKey(c)) ? '' : 'checked'}><span>這次聯絡完成了 <b>${esc(mdS(c.next))}</b> 的約定<small>還沒完成就取消打勾，提醒會留著。</small></span></label>`).join('') : ''}
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:14px"><b>下次聯絡</b><input type="date" name="next" value="${esc(dr.next || '')}" aria-label="下次聯絡日" style="min-height:40px;border-radius:10px;border:1.5px solid #E4E7EC;padding:0 8px;font:inherit">${[[3, '3天後'], [7, '1週後'], [14, '2週後'], [30, '1個月後']].map(([n, t]) => `<button type="button" class="chip" data-nx="${n}" style="font-size:13px;padding:0 10px;min-height:36px">${t}</button>`).join('')}<small style="color:var(--mute);flex-basis:100%">可不填。到期那天會出現在你的首頁，直到你完成、改期、取消或交接。</small></div>
        <button class="btn red" type="submit">儲存紀錄</button></form>
        ${cs.length ? `<div style="margin-top:10px;display:grid;gap:8px">${cs.slice(0, 20).map(c => `<div style="border-left:4px solid var(--b);padding:2px 0 2px 10px;font-size:14px"><div style="font-size:12px;color:var(--mute)"><span class="tag b" style="font-size:11px">${esc(c.kind)}</span> ${esc(c.d)}・${esc(c.by)}${c.next ? `・<b style="color:${c.rem === 'open' ? 'var(--r)' : 'var(--soft)'}">下次 ${esc(mdS(c.next))}${{ done: '（已完成）', cancel: '（已取消）' }[c.rem] || (c.own && c.own !== c.by ? '（' + esc(c.own) + '）' : '')}</b>` : ''}${(auth.me && (auth.me.scope === '全區' || c.by === auth.me.name)) ? ` <button class="chip" data-cdel="${c.row}|${esc(c.name)}|${esc(c.at)}|${esc(c.rid || '')}" style="font-size:12px;min-height:28px;padding:0 8px;margin-left:6px">刪除</button>` : ''}</div><div style="white-space:pre-wrap">${esc(c.text) || '<span style="color:var(--soft)">（沒寫內容）</span>'}</div>${c.log ? `<small style="display:block;color:var(--mute);white-space:pre-wrap">${esc(c.log)}</small>` : ''}</div>`).join('')}</div>` : '<p class="note" style="margin:8px 0 0">還沒有紀錄。</p>'}</div>` : ''}</div>`;
  };
  const top5 = live() && auth.cares ? pickFive(myPeople()) : null;
  const areaBlock = a => { const ps = list.filter(p => p.area === a.name && (a.br ? strip(p.br) === strip(a.br) : true)); if (!ps.length) return ''; const n = ps.filter(p => needCare(p) && !caredNow(p)).length;
    return `<details class="ar card" data-earea="${esc(a.name)}" style="margin:10px 0 0;padding:0" ${(st.ao || {})[a.name] === 0 ? '' : st.q || list.length <= 30 || (st.ao || {})[a.name] || ps.some(p => st.open === pk(p)) ? 'open' : ''}><summary><span style="flex:1"><b style="font-size:16px">${esc(aName(a.name))}</b></span><span class="tag ${n ? 'r' : 'b'}">${n ? n + ' 位待關心' : ps.length + ' 人'}</span></summary><div class="list" style="box-shadow:none;border-radius:0">${ps.map(pRow).join('')}</div></details>`; };
  return `${head('home', role.title)}
  ${title('ENCOURAGE', '我的', '鼓勵對象', '', '一通電話、一句問候，就是最大的力量。')}${gate()}
  <div style="margin:16px 20px 0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">
   <div class="card" style="text-align:center;padding:12px"><span class="num" style="font-size:30px;color:var(--b)">${need.length}</span><div style="font-size:13px">應關心</div></div>
   <div class="card" style="text-align:center;padding:12px"><span class="num" style="font-size:30px;color:var(--b)">${cnt}</span><div style="font-size:13px">本月已關心</div></div>
   <div class="card" style="text-align:center;padding:12px;background:var(--r);color:#fff"><span class="num" style="font-size:30px">${C.pend.length}</span><div style="font-size:13px">待關心</div></div></div>
  ${live() && auth.cares ? `<p class="carelegend">待關心 ${C.pend.length} 位裡，<b>建議現在聯絡 ${C.sug.length} 位</b>${C.skip ? `・本月略過 ${C.skip} 位` : ''}${C.lost ? `・失聯 ${C.lost} 位` : ''}${C.other ? `・其他幹部已約好 ${C.other} 位` : ''}</p>` : ''}
  ${live() && !prevFull() ? `<p class="card datawarn">${+prevMonth().slice(5)} 月的學會出席資料還沒匯入完整，下面「查無出席」的人不一定真的沒來，聯絡前請先確認。</p>` : ''}
  ${keys.length > 1 && !st.q && (!top5 || st.all) ? `<div class="tabs" style="grid-template-columns:repeat(${keys.length},minmax(0,1fr));margin-top:16px">${keys.map(x => `<button class="${x === k ? 'on' : ''}" data-ehq="${esc(x)}">${esc(x)}</button>`).join('')}</div>` : ''}
  ${top5 && !st.all ? `<section class="sec"><div class="sechead"><h2>這次先關心這 ${top5.length || 5} 位</h2></div>
   ${top5.length ? `<div class="list">${top5.map(pRow).join('')}</div><p style="margin:8px 2px 0;font-size:13px;color:var(--mute)">寫好一位的紀錄，他就會換成下一位。這個月關心過的不會再出現，除非設的下次聯絡日到了。</p>` : `<p class="card" style="color:var(--mute)">${need.length && !C.pend.length ? '這個月都關心過了，辛苦了！' : '目前沒有建議聯絡對象。'}${C.pend.length ? `還有 ${C.pend.length} 位待關心，是你略過的、失聯的，或其他幹部已經約好的。` : ''}</p>`}
   <button class="btn ghost" data-eall="1" style="width:100%;margin-top:12px">看全部名單</button>
   ${(() => { const sk = myPeople().filter(skipped), lost = myPeople().filter(isLost); return (sk.length ? `<p style="margin:12px 2px 0;font-size:14px;color:var(--mute)">這個月你略過了 ${sk.length} 位：${sk.map(p => `${esc(p.name)} <button class="chip" data-q5="unskip|${esc(pk(p))}" style="font-size:12px;min-height:28px;padding:0 8px">還原</button>`).join('　')}</p>` : '') + (lost.length ? `<details class="card" style="margin-top:12px"><summary style="cursor:pointer;font-weight:700">失聯名單（${lost.length} 位）<small style="font-weight:400;color:var(--mute)">・同範圍的幹部都看得到，不會再被挑出來</small></summary><div class="list" style="box-shadow:none;margin-top:8px">${lost.map(p => `<div class="row"><div class="main"><b>${esc(p.name)}</b><small>${esc(aName(strip(p.area)))}${(() => { const c = caresOf(p).filter(isMark).sort((a, b) => b.at.localeCompare(a.at) || b.row - a.row)[0]; return c ? '・' + esc(mdS(c.d)) + ' ' + esc(c.by) + ' 標記' : ''; })()}</small></div><button class="chip" data-q5="back|${esc(pk(p))}" style="font-size:14px">恢復聯絡</button></div>`).join('')}</div></details>` : ''); })()}</section>` : `${top5 ? '<div style="padding:14px 20px 0"><button class="chip" data-eall="0">← 回到先關心的 5 位</button></div>' : ''}
  <div style="padding:14px 20px 0"><input class="search" id="eq" value="${esc(st.q)}" placeholder="搜尋名字、組別（張* 找姓張的）" aria-label="搜尋" style="margin:0"></div>
  <div class="chips" style="padding:12px 20px 0">${['待關心', '已關心', '全部'].map(f => `<button class="chip ${st.f === f ? 'on' : ''}" data-ef="${f}">${f}</button>`).join('')}</div>
  <div style="margin:4px 20px 0">${(st.q ? keys : [k]).flatMap(k => { const inK = ar.filter(a => hqOf(a) === k); return [...new Set(inK.map(a => a.staff ? '' : strip(a.br)))].map(b => { const as = inK.filter(a => (a.staff ? '' : strip(a.br)) === b); const html = as.map(areaBlock).join(''); return html ? `<h3 class="grp" style="margin:18px 0 4px">${b ? esc(b) + '支部' : esc(k === '區級' ? '區幹部' : k + '幹部')}</h3>${html}` : ''; }); }).join('') || '<p class="card" style="margin-top:12px;color:var(--mute)">這裡沒有符合的人。</p>'}</div>`}
  <p class="note">${live() ? '「應關心」是這個月和上個月都查不到出席的部員（學會系統匯入和網站點名都算）；「待關心」是其中這個月還沒有人寫紀錄的。「全部」可以替任何人寫紀錄。紀錄存在試算表「關懷紀錄」分頁，只有範圍包含這位夥伴的幹部（他的地區、支部、本部幹部和區級）看得到；自己寫的可以刪除。這個月寫過紀錄就算已關心。' : '名字和電話是示範資料。登入後可以寫電訪、家訪紀錄。'}</p>`;
};

// 一個約定：誰約的、哪一天；負責人（和區級）可以改期、交接、取消
function remBox(c, p, st) {
  const k = remKey(c), can = v2() && (c.mine || auth.me.scope === '全區'), on = st.rem && st.rem.k === k ? st.rem : null;
  return `<div class="rembox${c.next < ymd(today) ? ' late' : ''}"><div><b>${c.mine ? '你' : esc(c.own)}約 ${esc(mdS(c.next))} 聯絡</b><small>${c.mine ? '寫紀錄時會一起完成，或在這裡調整。' : '已經有人安排聯絡，先問過他再打，免得重複。'}</small></div>
   ${!can ? '' : !on ? `<div class="rembtn"><button type="button" class="chip" data-rem="done|${esc(k)}">完成</button><button type="button" class="chip" data-rem="move|${esc(k)}">改期</button><button type="button" class="chip" data-rem="hand|${esc(k)}">交接</button><button type="button" class="chip" data-rem="cancel|${esc(k)}">取消約定</button></div>`
    : `<form class="remForm" data-k="${esc(k)}" data-act="${on.act}">${on.act === 'move' ? `<input type="date" name="next" required value="${esc(c.next)}" min="${ymd(today)}" aria-label="改到哪一天">` : on.to ? on.to.length ? `<select name="to" required aria-label="交接給誰"><option value="">交接給…</option>${on.to.map(x => `<option value="${esc(x.k)}">${esc(x.name)}${x.role ? '・' + esc(x.role) : ''}</option>`).join('')}</select>` : '<span>沒有其他可以交接的幹部（要在登入名單上，而且範圍包含這位夥伴）。</span>' : '<span>讀取中…</span>'}<button class="btn" type="submit"${on.act === 'hand' && !(on.to && on.to.length) ? ' disabled' : ''}>確定</button><button class="chip" type="button" data-rem="|">返回</button></form>`}</div>`;
}
const remOf = k => (auth.cares || []).find(c => remKey(c) === k && c.rem === 'open');
function remGo(act, k) {
  const st = pages.encourage.st, c = remOf(k);
  if (!act) { st.rem = null; return rerender(); }
  if (!c) return toast('這個約定已經有人處理了');
  if (act === 'done' || act === 'cancel') { if (confirm(act === 'done' ? `${c.name} ${mdS(c.next)} 的約定標成完成？（不會另外寫一筆關懷紀錄）` : `取消 ${c.name} ${mdS(c.next)} 的約定？`)) careApi({ action: 'care_rem', act, rid: k, name: c.name, pid: c.pid }, act === 'done' ? '已完成' : '已取消這個約定'); return; }
  st.rem = { k, act }; rerender();
  if (act === 'hand') api({ action: 'care_to', pid: c.pid }).then(j => { if (st.rem && st.rem.k === k && st.rem.act === 'hand') { st.rem.to = j.ok ? j.to : []; quietRender(); } }, () => { st.rem = null; toast('網路有問題，請再試一次'); rerender(); });
}
// 從首頁點姓名：直接打開他的關懷紀錄
function openCare(key) {
  const p = findP(key); if (!p) return toast('他已經不在你的範圍');
  const a = myAreas().find(x => x.name === p.area) || {};
  pages.encourage.st = { f: '全部', all: true, q: '', hq: a.staff === 1 || !p.hq ? '區級' : strip(p.hq) + '本部', open: key, ao: { [p.area]: 1 } };
  const go = () => { const el = [...app.querySelectorAll('[data-pk]')].find(x => x.dataset.pk === key); if (el) { el.scrollIntoView({ block: 'start' }); scrollBy(0, -80); } };
  if (location.hash === '#encourage') { render(); go(); } else { location.hash = '#encourage'; setTimeout(go, 60); }
}

pages.roster = () => {
  const st = pages.roster.st || (pages.roster.st = { f: '全部', q: '' });
  const ar = myAreas(), ppl = myPeople();
  const fil = (p, an) => (st.f === '全部' || (st.f === '幹部' && p.leader) || (st.f === '創價班' && hasT(p, '創價班')) || (st.f === '學生部' && /大學部|研究生部|高中部|國中部/.test(p.talent || '')) || (st.f === '本月未出席' && !p.leader && !attNow(p).yes)) && nameMatch(st.q, p.name, (p.talent || '') + ' ' + (p.group || ''));
  const hqOf = a => a.staff === 1 || !a.hq ? '區級' : a.hq;
  const keys = [...new Set(ar.map(hqOf))].sort((x, y) => (x === '區級' ? -1 : y === '區級' ? 1 : 0));
  if (!keys.includes(st.hq)) st.hq = keys[0];
  const showAll = !!st.q || keys.length < 2;
  const tabsHtml = keys.length > 1 && !st.q ? `<div class="tabs" style="grid-template-columns:repeat(${keys.length},minmax(0,1fr))">${keys.map(k => { const n = ar.filter(a => hqOf(a) === k).reduce((s, a) => s + a.people.filter(p => fil(p, a.name)).length, 0); return `<button class="${st.hq === k ? 'on' : ''}" data-rhq="${esc(k)}">${esc(k)}<small>${n} 人</small></button>`; }).join('')}</div>` : '';
  const hqColor = a => hqOf(a) === '區級' ? '#FFC20E' : /中興/.test(a.hq) ? R : B;
  const sections = [];
  (showAll ? keys : [st.hq]).forEach(k => {
    const inK = ar.filter(a => hqOf(a) === k);
    if (k === '區級') return sections.push([showAll && keys.length > 1 ? '區級' : '', inK]);
    const brs = [...new Set(inK.map(a => a.br || ''))];
    brs.forEach(b => sections.push([(showAll && keys.length > 1 ? k + '・' : '') + (b ? strip(b) + '支部' : '本部幹部'), inK.filter(a => (a.br || '') === b).sort((x, y) => (y.staff || 0) - (x.staff || 0))]));
  });
  const card = (a, i) => { const ps = a.people.filter(p => fil(p, a.name)); if (!ps.length && (st.q || st.f !== '全部')) return ''; return `<details class="ar card" style="padding:0;border-left:6px solid ${hqColor(a)}" ${ar.length === 1 || st.q || st.f !== '全部' || (!showAll && ar.filter(x => hqOf(x) === st.hq).length <= 3) ? 'open' : ''}><summary><span style="flex:1"><b style="font-size:17px">${esc(aName(a.name))}</b><small style="display:block;color:var(--mute);font-size:13px">${a.staff ? (a.staff === 1 ? '台中中區' : a.staff === 2 ? esc(a.hq) : esc(a.hq ? a.hq + '・' : '') + esc(a.br) + '支部') + '・不屬於單一地區的幹部' : `${esc(a.br)}支部・地區長 ${esc(a.head || '空缺')}・${a.groups} 組`}</small></span><span class="num" style="color:var(--b)">${ps.length}</span>人</summary>
    ${ps.map(p => `<div class="row" style="border-top:1px solid #EEF0F4"><div class="main"><b>${esc(p.name)}${twinTag(Object.assign({ area: a.name }, p))} ${p.age ? `<span style="font-size:13px;font-weight:500;color:var(--soft)">${esc(p.age)} 歲</span>` : ''}</b><small>${esc(p.leader ? p.role : p.group + (p.talent ? '・' + p.talent : ''))}</small>${(() => { const rs = recsOf(p); return rs.length ? `<small class="attl">點名 ${rs.length} 場：${rs.slice(0, 4).map(r => esc(mdS(r.d) + ' ' + r.ev)).join('・')}${rs.length > 4 ? '…' : ''}</small>` : ''; })()}</div>${(() => { const n = attNow(p); return `<span class="tag ${n.yes ? 'b' : 'y'}" style="white-space:normal;text-align:center">${n.yes ? '本月' + attTxt(n) : '本月未出席'}</span>`; })()}${telOf(p, a.name)}</div>`).join('')}</details>`; };
  return `${head('home', role.title)}
  ${title('MY TEAM', '我的', '名單', '')}
  <div class="card" style="margin:16px 20px 0;background:var(--ink);color:#fff"><div style="font-size:14px">${esc(role.name)}・${esc(role.label)}</div><div style="display:flex;align-items:baseline;gap:8px"><span class="num big">${ppl.length}</span><span style="font-weight:700">位男子部在你的範圍</span></div>
   <div class="stat3"><div><span class="num">${ar.filter(a => !a.staff).length}</span>地區</div><div><span class="num">${ar.reduce((s, a) => s + a.groups, 0)}</span>組</div><div><span class="num">${ppl.filter(p => p.leader).length}</span>幹部</div></div></div>
  ${roleSelect()}
  ${freshLine()}
  <div style="padding:14px 20px 0"><input class="search" id="rq" type="search" placeholder="搜尋姓名、組別（張* 找姓張的）" value="${esc(st.q)}" aria-label="搜尋名單"></div>
  <div class="chips" style="padding:12px 20px 0">${['全部', '幹部', '創價班', '學生部', '本月未出席'].map(f => `<button class="chip ${st.f === f ? 'on' : ''}" data-rf="${f}">${f}</button>`).join('')}</div>
  <a class="btn red" href="#attend" style="margin:16px 20px 0;display:flex;justify-content:space-between"><span>活動點名</span><span style="color:var(--y);font-size:13px">點進活動・勾自己的夥伴 →</span></a>${role.lvl === 0 ? `<a class="btn ghost" href="#attsum" style="margin:10px 20px 0;display:flex;justify-content:space-between"><span>出席統整表（區級）</span><span>→</span></a>` : ''}
  ${tabsHtml}
  ${sections.map(([h, list]) => { const c = list.map(card).join(''); return c ? `${h ? `<h3 class="grp" style="margin:20px 20px 0;font-size:15px;color:var(--mute)">${esc(h)}</h3>` : ''}<div class="areas" style="margin:10px 20px 0;display:flex;flex-direction:column;gap:12px">${c}</div>` : ''; }).join('') || '<p class="card" style="margin:16px 20px 0;color:var(--mute)">這裡沒有符合的人。</p>'}
  <p class="note">${live() ? '名單來自試算表「名單」分頁，只有登入的幹部看得到自己範圍的人。「系統」是學會系統匯入的月份總次數，「點名」是網站上打的勾；兩邊可能是同一場，所以分開列、不相加。' : '幹部姓名來自組織圖；部員姓名、年齡、電話和出席次數目前是示範資料，接上學會會員系統匯出的名單後會換成真的。'}</p>`;
};

/* 可以點名的活動：日曆活動、自己範圍的座談會、自己加的活動，前後一個月 */
const MY_EV_DAYS = 180; // 後台只給半年內的出席紀錄
const attEvents = () => {
  const from = addD(today, -31), to = addD(today, 31), my = myAreas(), seen = {}, list = [];
  const add = (id, d, t, k, who, x) => { if (seen[id]) return; seen[id] = 1; list.push(Object.assign({ key: id, id, ds: ymd(d), d, t, k, who, s: '', p: '' }, x)); };
  // 後台有給前後一個月的日曆（from）就只用即時日曆；舊後台只有這週和下週，再補上內建的活動
  [...calEvs(), ...(calReady() && !auth.cal.from ? events : [])].filter(e => calInScope(e) && e.d >= from && e.d <= to).forEach(e => add(e.id, e.d, e.t, '日曆活動', a => e.hq === '全區' || !a.hq || strip(a.hq) === strip(e.hq), { s: e.s, e: e.e, ed: e.ed, p: e.p }));
  meetings.filter(m => m.date && m.date >= from && m.date <= to && my.some(a => strip(a.name) === strip(m.area))).forEach(m => { const t = m.area + '地區・' + m.grp + '組座談會'; add(evId(m.id, ymd(m.date), t), m.date, t, m.youth ? '座談會・青年主打' : '座談會', a => strip(a.name) === strip(m.area) && (!a.br || !m.br || strip(a.br) === strip(m.br)), { s: m.time || '', p: m.host ? m.host + '家' : '' }); });
  if (v2()) (auth.evx || []).forEach(x => add(x.id, parseD(x.d), x.t, '其他活動', () => true, { s: x.s, p: x.p, own: 1 }));
  recs().forEach(r => { const d = parseD(r.d); if (d >= from && d <= to) add(recE(r), d, r.ev, r.q ? '舊紀錄・待核對' : '其他活動', () => true, { s: r.s || '', p: r.p || '', q: r.q }); });
  // 自己建的活動：半年內的過去和所有未來的都留著。以前只記在這台手機的，點進去時才登記成正式的一場
  store.get('myEvs', []).forEach(r => { const d = parseD(r.d); if (d >= addD(today, -MY_EV_DAYS) && !(v2() && list.some(e => e.ds === r.d && evN(e.t) === evN(r.ev)))) add((v2() ? 'L|' : '') + r.d + '|' + evN(r.ev), d, r.ev, '其他活動', () => true, { own: 1 }); });
  return list;
};
const evWhen = e => [e.s ? e.s + (e.e ? '–' + e.e : '') : '', e.p].filter(Boolean).join('・');
const evPeople = ev => myAreas().filter(ev.who).map(a => ({ a, ps: a.people })).filter(x => x.ps.length);
const evCount = ev => { const g = evPeople(ev), came = new Set(recsAt(ev.id).filter(r => !r.x).map(recP)); let n = 0, all = 0; g.forEach(({ ps }) => ps.forEach(p => { all++; if (came.has(pk(p))) n++; })); return [n, all]; };
pages.attend = () => {
  const st = pages.attend.st || (pages.attend.st = { ev: '', open: {} });
  const evs = attEvents();
  const ev = evs.find(e => e.key === st.ev);
  if (!ev) {
    st.ev = '';
    const row = e => { const [n, all] = evCount(e); return `<button class="row evrow" data-ev="${esc(e.key)}"><span class="num" style="font-size:18px;color:${e.ds === ymd(today) ? R : B};width:50px;flex:none">${md(e.d)}</span><span class="main" style="text-align:left"><b style="font-size:15px">${esc(e.t)}</b><small>週${WK[e.d.getDay()]}${evWhen(e) ? '・' + esc(evWhen(e)) : ''}</small><small>${esc(e.k)}</small></span><span class="tag ${n ? 'b' : 'y'}" style="flex:none">${n} / ${all}</span></button>`; };
    const soon = addD(today, 14), td = ymd(today), now = evs.filter(e => e.ds === td).sort((a, b) => a.s.localeCompare(b.s)), byT = (a, b) => a.d - b.d || a.s.localeCompare(b.s), past = evs.filter(e => e.d < today && e.ds !== td).sort((a, b) => byT(b, a)), next = evs.filter(e => e.d > today && e.d <= soon).sort(byT), later = evs.filter(e => e.d > soon && e.own).sort((a, b) => a.d - b.d);
    return `${head('roster', '我的名單・活動點名')}
  ${title('CHECK-IN', '活動', '點名', '', '點進一場活動，勾有來的夥伴，馬上就算一次出席。')}${gate()}
  ${role.lvl === 0 ? `<a class="btn ghost" href="#attsum" style="margin:16px 20px 0;display:flex;justify-content:space-between"><span>出席統整表（區級）</span><span>→</span></a>` : ''}
  <section class="sec"><div class="sechead"><h2>今天・${md(today)}（${WK[today.getDay()]}）</h2><span class="sample">右邊是已到 / 應到</span></div><div class="list">${now.map(row).join('') || '<p style="padding:16px;margin:0;color:var(--mute)">今天沒有活動。</p>'}</div></section>
  <section class="sec"><div class="sechead"><h2>接下來兩週</h2></div><div class="list">${next.map(row).join('') || '<p style="padding:16px;margin:0;color:var(--mute)">還沒有排定的活動。</p>'}</div></section>${later.length ? `
  <section class="sec"><div class="sechead"><h2>更之後・自己建的活動</h2></div><div class="list">${later.map(row).join('')}</div></section>` : ''}
  <section class="sec"><div class="sechead"><h2>補點名</h2><span class="sample">最近一個月，新的在上面</span></div><div class="list">${past.map(row).join('') || '<p style="padding:16px;margin:0;color:var(--mute)">最近一個月沒有活動。</p>'}</div></section>
  <section class="sec"><div class="sechead"><h2>其他活動</h2></div><form class="card" id="addEv" style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center"><input id="evT" class="search" placeholder="活動名稱，例如：家庭訪問、唱題會" aria-label="活動名稱" style="margin:0;grid-column:1/-1"><input id="evD" type="date" value="${ymd(today)}" aria-label="日期" style="min-height:48px;border-radius:14px;border:1.5px solid #E4E7EC;padding:0 10px;font:inherit;font-size:16px;width:100%"><input id="evS" type="time" aria-label="開始時間（可不填）" style="min-height:48px;border-radius:14px;border:1.5px solid #E4E7EC;padding:0 10px;font:inherit;font-size:16px"><button class="btn" type="submit" style="grid-column:1/-1">建立並點名</button></form><p style="margin:8px 4px 0;font-size:13px;color:var(--mute)">日曆上沒有的活動，自己建一場來點名。時間可以不填；同一天有兩場同名的，填時間才分得出來。</p></section>
  <p class="note">${fromServer() ? '打勾會直接寫進試算表「出席紀錄」分頁，名單和統整表一起更新。' : live() ? '名單伺服器還沒更新出席功能，打勾先記在這台手機。' : '示範版：打勾記在這台手機。正式版會寫進試算表「出席紀錄」，大家看到的統計一起更新。'}</p>`;
  }
  const g = evPeople(ev), aq = (st.q || '').trim();
  const came = new Set(recsAt(ev.id).filter(r => !r.x).map(recP)), odd = recsAt(ev.id).filter(r => r.x).length;
  const on = p => came.has(pk(p));
  const q0 = attQ.get(ev.id), wait = p => q0 && q0.ops.get(pk(p));
  const [n, all] = evCount(ev);
  st.list = g;
  return `${head('attend', '回活動列表').replace('href="#attend"', 'href="#attend" data-evback="1"')}
  <div class="ttl"><div class="eyebrow">${md(ev.d)}（${WK[ev.d.getDay()]}）・${esc(ev.k)}</div><h1 style="font-size:26px">${esc(ev.t)}</h1>${evWhen(ev) ? `<p class="sub">${esc(evWhen(ev))}</p>` : ''}</div>${gate()}
  ${fromServer() ? '<div id="attInline" class="attst" role="status"></div>' : ''}
  ${ev.q ? '<p class="card datawarn">這些是以前的紀錄：那天有兩場同名的活動，分不出是哪一場，所以這裡只能看。請區男子部長到「資料核對」選是哪一場；要點名請回列表選有寫時間的那一場。</p>' : ''}${odd ? `<p class="card datawarn">另有 ${odd} 筆紀錄對不出是哪一位（同名，或已不在名單上），沒有算進人數，等「資料核對」處理。</p>` : ''}
  <button class="btn ghost" data-evdone="1" style="margin:12px 20px 0;width:calc(100% - 40px)">← 回活動列表</button>
  <div style="padding:12px 20px 0"><input class="search" id="aq" type="search" value="${esc(aq)}" placeholder="搜尋姓名：張* 找姓張的、張*洋" aria-label="搜尋姓名" style="margin:0"></div>
  ${aq && !g.some(({ ps }) => ps.some(p => nameMatch(aq, p.name, (p.group || '') + ' ' + (p.talent || '')))) ? '<p class="card" style="margin:14px 20px 0;color:var(--mute)">找不到這個名字。試試只打姓加 *，例如「張*」。</p>' : ''}
  ${g.map(({ a, ps }, gi) => { const k = ps.filter(on).length, hit = ps.map((p, pi) => [p, pi]).filter(([p]) => !aq || nameMatch(aq, p.name, (p.group || '') + ' ' + (p.talent || ''))); if (aq && !hit.length) return ''; return `<details class="ar card" style="margin:14px 20px 0;padding:0" ${aq || g.length <= 3 || st.open[a.name] ? 'open' : ''} data-grp="${esc(a.name)}"><summary><span style="flex:1"><b style="font-size:17px">${esc(aName(a.name))}</b><small style="display:block;color:var(--mute);font-size:13px">${esc(a.br ? strip(a.br) + '支部' : a.hq || '區級')}</small></span><span class="num" style="color:var(--b)">${k}</span>/${ps.length}</summary>
    ${aq || ev.q ? '' : `<div style="display:flex;justify-content:flex-end;padding:0 16px 8px"><button class="chip" data-allg="${gi}" style="min-height:40px;font-size:14px">${k === ps.length ? '全部取消' : '全部到'}</button></div>`}
    ${hit.map(([p, pi]) => `<label class="chk" style="border-top:1px solid #EEF0F4"><input type="checkbox" data-tk="${gi}.${pi}" ${on(p) ? 'checked' : ''}${ev.q ? ' disabled' : ''}><span style="flex:1"><b style="display:block">${esc(p.name)}${twinTag(Object.assign({ area: a.name }, p))}${(o => o ? ` <span class="tag ${o.st === 'fail' ? 'r' : 'g'}">${o.st === 'fail' ? '沒存到' : '儲存中'}</span>` : '')(wait(p))}</b><small style="color:var(--mute);font-size:13px">${esc(p.leader ? p.role : (p.group || '') + (p.talent ? '・' + p.talent : ''))}</small></span><span style="text-align:right;font-size:12px;color:var(--mute);flex:none">${(x => `本月點名 <b>${x.web}</b>${x.imp ? `<br>系統 <b>${x.imp}</b>` : ''}`)(attNow(p))}</span></label>`).join('')}</details>`; }).join('') || (LIVE && !live() ? '<p class="note" style="color:var(--r);font-weight:700">還沒登入：請按上面的 Google 按鈕登入，就會出現你範圍內的夥伴可以勾選。</p>' : '<p class="note">你的範圍裡沒有這場活動的夥伴。</p>')}
  <div class="sumbar"><div style="font-size:13px;min-width:0">${esc(ev.t)}</div><div style="flex:none;font-weight:700">參加 <span class="num">${n}</span> 人<span style="font-size:13px;color:#D0D5DD;font-weight:500"> / 應到 ${all}</span></div></div>
  <p class="note">打勾會自動儲存，不用按送出；上面變成 🟢 才是真的存進試算表了。勾錯了再點一次就取消。</p>`;
};

/* 區級出席統整表 */
pages.attsum = () => {
  const st = pages.attsum.st || (pages.attsum.st = { m: 0 });
  const ym = (() => { const d = new Date(today.getFullYear(), today.getMonth() - st.m, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); })();
  if (role.lvl !== 0 || (LIVE && !live())) return `${head('roster', '出席統整表')}${title('SUMMARY', '出席', '統整表', '')}${gate()}<p class="card" style="margin:16px 20px 0">這張表只給區級幹部看。</p>`;
  const ar = myAreas().filter(a => a.people.length);
  const rs = recs().filter(r => r.d.startsWith(ym));
  const cnt = new Map(), who = new Map(); rs.forEach(r => { if (!r.x) cnt.set(recP(r), (cnt.get(recP(r)) || 0) + 1); });
  ar.forEach(a => a.people.forEach(p => who.set(pk(p), { p, a })));
  const hqs = [...new Set(ar.map(a => a.staff ? '區級' : a.hq))];
  const rowOf = a => { const ps = a.people, came = ps.filter(p => cnt.has(pk(p))).length, times = ps.reduce((n, p) => n + (cnt.get(pk(p)) || 0), 0); return [ps.length, came, times]; };
  const sum = list => list.map(rowOf).reduce((s, r) => s.map((v, i) => v + r[i]), [0, 0, 0]);
  const pct = (c, t) => t ? Math.round(c * 100 / t) + '%' : '—';
  const tr = (label, [t, c, x], cls) => `<tr class="${cls || ''}"><th scope="row">${label}</th><td>${t}</td><td>${c}</td><td>${pct(c, t)}</td><td>${x}</td></tr>`;
  const evm = new Map(); rs.forEach(r => { const k = recE(r); if (!evm.has(k)) evm.set(k, []); evm.get(k).push(r); });
  const nm = {}; evm.forEach(l => { const k = l[0].d + l[0].ev; nm[k] = (nm[k] || 0) + 1; });
  const evs = [...evm.values()].map(rr => { const r = rr[0]; return { rr, k: r.d + ' ' + (r.s || ''), t: mdS(r.d) + ' ' + (r.s && nm[r.d + r.ev] > 1 ? r.s + ' ' : '') + r.ev + (r.q ? '（舊紀錄待核對）' : '') }; }).sort((a, b) => b.k.localeCompare(a.k)); // 最新的排最前面
  const recA = r => { const w = who.get(recP(r)); return w ? w.a : ar.find(x => !x.staff && r.area && strip(x.name) === strip(r.area)); };
  const hqOfRec = r => { const a = recA(r); return a ? (a.staff === 1 || !a.hq ? '區級' : a.hq) : '其他'; };
  const lost = rs.filter(r => r.x || !who.has(recP(r))).length;
  const total = sum(ar);
  st.csv = [['日期', '開始時間', '活動', '姓名', '本部', '支部', '地區', '組', '場次ID'], ...rs.map(r => { const a = recA(r) || {}, w = who.get(recP(r)); return [r.d, r.s || '', r.ev, r.name, a.hq || '', a.br || '', r.area, w ? w.p.group : '', r.eid || '']; })];
  return `${head('roster', '出席統整表')}
  ${title('SUMMARY', '出席', '統整表', '', '全區每個地區、每場活動的點名，一張看完。')}
  <p class="card datawarn" style="background:#E7EDFA">資料範圍：<b>只有網站點名</b>。學會系統匯入的次數不在這張表，請看「出席趨勢」。</p>
  <div class="chips" style="padding:16px 20px 0">${['本月', '上個月', '前兩個月'].map((t, i) => `<button class="chip ${st.m === i ? 'on' : ''}" data-sm="${i}">${t}</button>`).join('')}</div>
  <div style="margin:14px 20px 0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">
   <div class="card" style="text-align:center;padding:12px;background:var(--b);color:#fff"><span class="num" style="font-size:28px" data-n="ppl">${total[1]}</span><div style="font-size:13px">出席人數（人）</div></div>
   <div class="card" style="text-align:center;padding:12px;background:var(--r);color:#fff"><span class="num" style="font-size:28px" data-n="times">${total[2]}</span><div style="font-size:13px">出席人次</div></div>
   <div class="card" style="text-align:center;padding:12px"><span class="num" style="font-size:28px;color:var(--b)" data-n="evs">${evs.length}</span><div style="font-size:13px">活動場次</div></div>
   <div class="card" style="text-align:center;padding:12px"><span class="num" style="font-size:28px;color:var(--b)">${pct(total[1], total[0])}</span><div style="font-size:13px">出席率（${total[0]} 人）</div></div></div>
  ${lost ? `<p class="card datawarn">有 ${lost} 筆紀錄對不出是名單上的哪一位，沒有算進人數和人次，等「資料核對」處理。</p>` : ''}
  <section class="sec"><div class="sechead"><h2>各地區・${esc(ym.replace('-', '.'))}</h2></div><div class="card tblw"><table class="tbl"><thead><tr><th scope="col">地區</th><th scope="col">人數</th><th scope="col">有出席</th><th scope="col">出席率</th><th scope="col">人次</th></tr></thead><tbody>
   ${hqs.map(h => { const inH = ar.filter(a => (a.staff ? '區級' : a.hq) === h); return inH.map(a => tr(esc(aName(a.name)), rowOf(a))).join('') + (h === '區級' ? '' : tr(esc(h) + ' 小計', sum(inH), 'sub')); }).join('')}
   ${tr('全區合計', total, 'tot')}</tbody></table></div></section>
  <section class="sec"><div class="sechead"><h2>各場活動</h2></div><div class="card tblw"><table class="tbl"><thead><tr><th scope="col">活動</th>${hqs.map(h => `<th scope="col">${esc(h.replace('本部', ''))}</th>`).join('')}<th scope="col">合計</th></tr></thead><tbody>
   ${evs.map(({ rr, t }) => `<tr><th scope="row">${esc(t)}</th>${hqs.map(h => `<td>${rr.filter(r => hqOfRec(r) === h).length}</td>`).join('')}<td><b>${rr.length}</b></td></tr>`).join('') || `<tr><td colspan="9" style="text-align:left;color:var(--mute)">這個月還沒有點名紀錄。</td></tr>`}</tbody></table></div></section>
  <section class="sec"><div class="sechead"><h2>誰出席了什麼</h2></div>
   <div class="chips" style="padding:0 0 10px">${[['ev', '按活動看'], ['p', '按人看']].map(([k, t]) => `<button class="chip ${(st.v || 'ev') === k ? 'on' : ''}" data-sv="${k}">${t}</button>`).join('')}</div>
   ${!rs.length ? '<p class="card" style="color:var(--mute)">這個月還沒有點名紀錄。</p>' : (st.v || 'ev') === 'ev' ? evs.map(({ rr, t }) => { const by = {}; rr.forEach(r => { const g = aName(strip(r.area) || '幹部'); (by[g] = by[g] || []).push(r.name); }); return `<details class="card who"><summary><b>${esc(t)}</b><span class="tag b">${rr.length} 人</span></summary>${Object.entries(by).map(([g, ns]) => `<div class="whog"><small>${esc(g)}・${ns.length}</small><div>${ns.map(esc).join('、')}</div></div>`).join('')}</details>`; }).join('')
    : (() => { const pm = {}; rs.forEach(r => { const k = r.x || !recP(r) ? r.name + '|' + strip(r.area) + '|?' : recP(r); (pm[k] = pm[k] || { name: r.name, area: r.area, ev: [] }).ev.push(r); }); return `<div class="list">${Object.values(pm).map(x => (x.ev.sort((a, b) => b.d.localeCompare(a.d)), x)).sort((a, b) => b.ev[0].d.localeCompare(a.ev[0].d) || b.ev.length - a.ev.length || a.name.localeCompare(b.name, 'zh-Hant')).map(x => `<div class="row" style="align-items:flex-start"><div class="main"><b>${esc(x.name)} <span class="tag b" style="font-size:11px">${x.ev.length} 場</span></b><small>${esc(aName(strip(x.area) || '幹部'))}${(w => w && w.p.group ? '・' + esc(w.p.group) : '')(who.get(recP(x.ev[0])))}</small><small style="color:var(--ink);margin-top:4px">${x.ev.map(r => esc(mdS(r.d) + ' ' + r.ev)).join('、')}</small></div></div>`).join('')}</div>`; })()}</section>
  <button class="btn ghost" id="csvDl" style="margin:16px 20px 0;width:calc(100% - 40px)">下載這個月的出席紀錄（Excel 可開）</button>
  <p class="note">「人數」是這個月至少來過一場的人；「人次」是每一場來的人加起來；「場次」是有點名的活動場數。例如一個人來兩場：2 場、2 人次、1 人。資料來自各幹部在活動點名打的勾。</p>`;
};

pages.students = () => {
  const st = pages.students.st || (pages.students.st = { t: '全年' });
  const year = st.t === '全年', hide = listOff();
  const stem = st.t.replace(/部$/, '');
  // 學生部職稱：職務裡有「大學部」之類的（例如 區大學部負責人），或人才單位括號裡的職務（例如 大學部(助理)）
  const sRoles = p => {
    const out = String(p.role || '').split(/[、,，]/).map(x => x.trim()).filter(x => x && x.includes(stem));
    String(p.talent || '').split(/[、,，]/).forEach(x => { const m = x.match(/^(.*?)[（(]([^）)]+)[）)]/); if (m && m[1].includes(stem) && !/^(部員|班員|成員)$/.test(m[2].trim())) { const r0 = m[2].trim(), r = r0.includes(stem) ? r0 : st.t + r0; if (!out.some(o => o.includes(r))) out.push(r); } });
    return out;
  };
  const ps = myPeople().filter(p => hasT(p, st.t) || sRoles(p).length).map(p => Object.assign({}, p, { sr: sRoles(p) })).sort((a, b) => (b.sr.length ? 1 : 0) - (a.sr.length ? 1 : 0));
  // 標題寫到這個單位、或寫「學生部」（全部學生部共同）的活動；「大研」「國高」是兩個單位共同
  const unitRe = { '大學部': /大學|大研|學生部/, '研究生部': /研究生|大研|學生部/, '高中部': /高中|國高|學生部/, '國中部': /國中|國高|學生部/ }[st.t] || /大學部|大學會|研究生|大研|高中|國中|國高|學生部/;
  const sEvs = calEvs().filter(e => e.d >= today && unitRe.test(e.t) && calInScope(e)).sort((a, b) => a.d - b.d || String(a.s).localeCompare(String(b.s)));
  return `${head('home', hide ? '首頁' : '人才單位')}
  ${title('STUDENT DIVISION', '', '學生部', '基地', '學業和信心一起成長，大哥們陪你走。')}${gate()}
  <div class="tabs" style="grid-template-columns:repeat(5,minmax(0,1fr))">${['全年', '國中部', '高中部', '大學部', '研究生部'].map(t => `<button class="${st.t === t ? 'on' : ''}" data-st="${t}" aria-pressed="${st.t === t}" style="font-size:14px;padding:0;white-space:nowrap">${t}</button>`).join('')}</div>
  ${splanTab(st)}
  <section class="sec"><div class="sechead"><h2>活動提醒</h2></div>${sEvs.length ? `<div class="list">${sEvs.map(e => `<a class="row" href="#calendar" style="color:var(--ink)"><span class="num" style="font-size:18px;color:${evColor(e.hq)};width:50px;flex:none">${md(e.d)}</span><div class="main"><b style="font-size:15px">${esc(e.t)}</b><small>週${WK[e.d.getDay()]}・${[e.s ? esc(e.s) : '整天', esc(e.p)].filter(Boolean).join('・')}</small></div></a>`).join('')}</div>` : `<div class="card" style="color:var(--mute);font-size:14px">近期日曆上沒有${year ? '學生部' : st.t}的活動。Google 日曆的活動標題寫上「${year ? '學生部' : st.t}」，這裡就會自動列出來。</div>`}</section>
  ${hide || year ? '' : `<div style="margin:14px 20px 0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">
   <div class="card" style="text-align:center;padding:12px;background:var(--b);color:#fff"><span class="num" style="font-size:28px">${ps.length}</span><div style="font-size:13px">${st.t}人數</div></div>
   <div class="card" style="text-align:center;padding:12px"><span class="num" style="font-size:28px;color:var(--b)">${ps.filter(p => attNow(p).yes).length}</span><div style="font-size:13px">本月有出席</div></div>
   <div class="card" style="text-align:center;padding:12px;background:var(--r);color:#fff"><span class="num" style="font-size:28px">${ps.filter(p => !attNow(p).yes).length}</span><div style="font-size:13px">本月未出席</div></div></div>
  <section class="sec"><div class="sechead"><h2>鼓勵名單</h2>${live() ? '' : '<span class="sample">示範資料</span>'}</div><div class="list">${ps.map(p => `<div class="row"><div class="main"><b>${esc(p.name)}${twinTag(p)} ${p.sr.map(r => `<span class="tag y" style="font-size:12px">${esc(r)}</span>`).join(' ')} ${p.age ? `<span style="font-size:13px;font-weight:500;color:var(--soft)">${esc(p.age)} 歲</span>` : ''}</b><small>${esc(aName(p.area))}・${esc(p.group)}</small></div>${(x => `<span class="tag ${x.yes ? 'b' : 'y'}" style="white-space:normal;text-align:center">${x.yes ? '本月' + attTxt(x) : '本月未出席'}</span>`)(attNow(p))}${telOf(p)}</div>`).join('') || '<p style="padding:16px;margin:0">你的範圍內目前沒有' + st.t + '。</p>'}</div></section>`}`;
};

/* ---------- 學生部年度企劃（內容登入後才從後台讀，不放在公開的程式裡）---------- */
const splan = { d: null, err: '', busy: false };
async function loadSplan() {
  if (splan.busy) return;
  splan.busy = true; splan.err = '';
  const j = await docApi({ action: 'splan' }, 45e3);
  splan.busy = false;
  if (j.ok && j.plan) splan.d = j.plan;
  else splan.err = j.error === 'unknown_action' || j.error === 'no_plan' ? '後台還沒放上學生部年度企劃，請晚一點再看。' : /token|expired/.test(j.error) ? '登入過期了，請登出再登入一次。' : '讀不到年度企劃，請再試一次。';
  if (location.hash === '#students') rerender();
}
const spLis = ls => ls.length > 1 ? `<ul style="margin:4px 0 0;padding-left:20px;font-size:15px">${ls.map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : `<div style="font-size:15px">${esc(ls[0] || '')}</div>`;
const spFold = (t, tag, body, open) => `<details class="ar"${open ? ' open' : ''}><summary>${tag}<b style="flex:1;min-width:0">${esc(t)}</b><span style="color:var(--b);font-size:14px;font-weight:700;flex:none">看內容</span></summary><div style="padding:0 16px 14px">${body}</div></details>`;
const spBlocks = rows => rows.map(([h, ls]) => `<div style="font-weight:700;margin-top:10px">${esc(h)}</div>${spLis(ls)}`).join('');
// 月份用 202703 這種數字；跨到前一年的寫出年份
const spMon = (x, y) => { const f = n => (Math.floor(n / 100) === y ? '' : Math.floor(n / 100) + ' 年 ') + n % 100; return x.a === x.b ? f(x.a) + ' 月' : f(x.a) + (Math.floor(x.a / 100) === Math.floor(x.b / 100) ? ' 至 ' : ' 月至 ') + f(x.b) + ' 月'; };
const spDates = (p, unit) => {
  const ls = p.dates.filter(([a, b, , u]) => parseD(b || a) >= today && (!unit || u.includes(unit)));
  return ls.length ? `<section class="sec"><div class="sechead"><h2>重要日期</h2></div><div class="list">${ls.map(([a, b, t, u]) => { const A = parseD(a), B2 = b ? parseD(b) : null; return `<div class="row"><span class="num" style="font-size:18px;color:var(--b);width:92px;flex:none">${md(A)}${B2 ? '–' + (B2.getMonth() === A.getMonth() ? B2.getDate() : md(B2)) : ''}</span><div class="main"><b style="font-size:15px">${esc(t)}</b><small>週${WK[A.getDay()]}${B2 ? '至週' + WK[B2.getDay()] : ''}${unit ? '' : '・' + (u.length === 4 ? '國中、高中、大學、研究生部' : u.map(esc).join('、'))}</small></div></div>`; }).join('')}</div></section>` : '';
};
const splanTab = st => {
  if (!live()) return '<p class="card" style="margin:16px 20px 0;color:var(--mute);font-size:14px">登入後才看得到年度企劃。</p>';
  const p = splan.d;
  if (!p) {
    if (splan.err) return `<div class="card" style="margin:16px 20px 0"><p role="alert" style="margin:0 0 12px;font-size:15px">${esc(splan.err)}</p><button class="btn" id="splanRetry">再試一次</button></div>`;
    setTimeout(loadSplan, 0);
    return '<div class="card" style="margin:16px 20px 0"><p class="loadrow"><i class="spin" aria-hidden="true"></i><span role="status">正在讀年度企劃…</span></p></div>';
  }
  const y = today.getFullYear(), pdf = t => `<button class="btn ghost" data-spdf="${esc(st.t)}" style="width:100%;margin-top:12px">${t}</button>`;
  if (st.t === '全年') {
    const m = st.m || (y < p.year ? 1 : y > p.year ? 12 : today.getMonth() + 1);
    const rows = p.rhythm.map(([u, ls]) => [u, ls.filter(([, a, b]) => a <= m && m <= b)]).filter(([, ls]) => ls.length);
    return `<section class="sec" style="padding-top:16px"><div class="sechead"><h2>${esc(p.year)} 年度節奏</h2></div>
   <div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;margin-bottom:12px">${Array.from({ length: 12 }, (_, i) => `<button class="chip ${m === i + 1 ? 'on' : ''}" data-spm="${i + 1}" aria-pressed="${m === i + 1}" style="padding:0;white-space:nowrap">${i + 1} 月</button>`).join('')}</div>
   <div class="list">${rows.map(([u, ls]) => `<div class="row" style="align-items:flex-start"><div style="width:86px;flex:none;font-size:14px;font-weight:700;color:var(--b);padding-top:2px">${esc(u)}</div><div class="main">${ls.map(([n, a, b]) => `<b>${esc(n)}${a === b ? '' : ` <span style="font-size:13px;font-weight:500;color:var(--mute)">${a} 至 ${b} 月</span>`}</b>`).join('')}</div></div>`).join('') || '<p style="padding:16px;margin:0;color:var(--mute)">這個月沒有排定的活動。</p>'}</div>${pdf('看全年節奏圖 PDF')}</section>${spDates(p, '')}`;
  }
  const d = p.units[st.t], now = y * 100 + today.getMonth() + 1, mon = d.months.filter(x => !x.all);
  let cur = mon.filter(x => x.a <= now && now <= x.b), next = false;
  if (!cur.length) { const n = Math.min(...mon.filter(x => x.a > now).map(x => x.a)); cur = mon.filter(x => x.a === n); next = true; }
  return `${cur.length ? `<section class="sec" style="padding-top:16px"><div class="card" style="background:var(--y)"><div style="font-size:13px;font-weight:700">${next ? '接下來' : '這個月進行中'}</div>${cur.map(x => `<div style="font-size:20px;font-weight:900;line-height:1.4">${esc(x.n)} <span style="font-size:13px;font-weight:700;white-space:nowrap">${spMon(x, p.year)}</span></div>`).join('')}</div></section>` : ''}
  <section class="sec"><div class="sechead"><h2>${esc(p.year)} 年度重點</h2></div><div class="card"><p style="margin:0;font-size:15px">${esc(d.purpose)}</p></div>
   <div class="list" style="margin-top:12px">${d.goals.map(([t, ls]) => spFold(t, '', spLis(ls))).join('')}</div>
   <div class="card" style="margin-top:12px"><div style="font-size:13px;color:var(--mute)">閱讀書目</div>${d.books.map(x => `<div style="font-size:15px;font-weight:700">${esc(x)}</div>`).join('')}</div></section>
  ${spDates(p, st.t)}
  <section class="sec"><div class="sechead"><h2>每月節奏</h2></div><div class="list">${d.months.map(x => spFold(x.n, `<span style="width:78px;flex:none;font-size:14px;font-weight:700;color:var(--b)">${x.all ? '全年' : spMon(x, p.year)}</span>`, spLis(x.ls))).join('')}</div></section>
  <section class="sec"><div class="sechead"><h2>今年和以往不同</h2></div><div class="list">${d.news.map(([t, ls]) => spFold(t, '', spLis(ls))).join('')}</div></section>
  <section class="sec"><div class="sechead"><h2>提報和常見問題</h2></div><div class="list">${d.rules.map(x => spFold(x.t, '', spBlocks(x.rows))).join('')}</div>
   ${d.links.length ? `<div class="list" style="margin-top:12px">${d.links.filter(x => /^https:/.test(x[1])).map(x => linkRow(x)).join('')}</div>` : ''}
   ${pdf(`看${esc(st.t)}完整企劃 PDF`)}</section>`;
};

/* ---------- 創價班年度企劃（內容登入後才從後台讀，不放在公開的程式裡）---------- */
const plan = { d: null, err: '', busy: false };
async function loadPlan() {
  if (plan.busy) return;
  plan.busy = true; plan.err = '';
  const j = await docApi({ action: 'plan' }, 45e3);
  plan.busy = false;
  if (j.ok && j.plan) plan.d = j.plan;
  else plan.err = j.error === 'unknown_action' || j.error === 'no_plan' ? '後台還沒放上年度企劃，請晚一點再看。' : /token|expired/.test(j.error) ? '登入過期了，請登出再登入一次。' : '讀不到年度企劃，請再試一次。';
  if (location.hash === '#sokaban' && pages.sokaban.st.t === 2) rerender();
}
const planTab = st => {
  if (!live()) return '<p class="card" style="margin:16px 20px 0;color:var(--mute);font-size:14px">登入後才看得到年度企劃。</p>';
  const p = plan.d;
  if (!p) {
    if (plan.err) return `<div class="card" style="margin:16px 20px 0"><p role="alert" style="margin:0 0 12px;font-size:15px">${esc(plan.err)}</p><button class="btn" id="planRetry">再試一次</button></div>`;
    setTimeout(loadPlan, 0);
    return '<div class="card" style="margin:16px 20px 0"><p class="loadrow"><i class="spin" aria-hidden="true"></i><span role="status">正在讀年度企劃…</span></p></div>';
  }
  const y = today.getFullYear(), q = y < p.year ? 0 : y > p.year ? 3 : Math.floor(today.getMonth() / 3), S = p.seasons[q], Q = '一二三四';
  const idea = n => p.ideas.find(x => x.n === n) || { n, how: '', ppl: '', time: '', book: '', cat: '' };
  const cats = [...new Set(p.ideas.map(x => x.cat))], cat = st.cat || idea(S.main[0]).cat;
  const row = x => `<div class="row" style="align-items:flex-start"><div class="main"><b>${esc(x.n)}${S.main.includes(x.n) ? ' <span class="tag y">第${Q[q]}季主打</span>' : ''}</b><div style="font-size:15px;margin-top:2px">${esc(x.how)}</div><small style="margin-top:4px">${esc(x.ppl)}・${esc(x.time)}</small><small>《新・人間革命》${esc(x.book)}</small></div></div>`;
  return `<section class="sec" style="padding-top:16px"><div class="card" style="background:var(--y)"><div style="font-size:13px;font-weight:700">${y < p.year ? esc(p.year) + ' 年第一季主打・1 月開始' : y > p.year ? esc(p.year) + ' 年第四季主打' : '這一季主打・第' + Q[q] + '季（' + esc(S.m) + '）'}</div><div style="font-size:26px;font-weight:900;line-height:1.3">${S.main.map(esc).join('、')}</div><p style="margin:6px 0 0;font-size:15px">${esc(S.t)}</p></div>
  <details class="card" style="margin-top:12px;padding:0"><summary style="padding:14px 16px;cursor:pointer;font-weight:700">看全年四季</summary><div style="padding:0 0 6px">${p.seasons.map((s, i) => `<div class="row" style="align-items:flex-start;border-top:1px solid #EEF0F4"><div style="width:86px;flex:none;font-size:14px;font-weight:700;color:var(--b)">第${Q[i]}季<small style="font-weight:500">${esc(s.m)}</small></div><div class="main"><b>${s.main.map(esc).join('、')}</b><small>${esc(s.t)}</small></div></div>`).join('')}</div></details></section>
  <section class="sec"><div class="sechead"><h2>${esc(p.year)} 年度重點</h2></div><div class="card"><div style="font-size:13px;color:var(--mute)">年度口號</div><div style="font-size:22px;font-weight:900;color:var(--r)">${esc(p.slogan)}</div><p style="margin:6px 0 0;font-size:15px">${esc(p.purpose)}</p>
   <div class="kv" style="margin-top:12px">${p.keys.map(([a, b]) => `<div><b style="font-size:20px;color:var(--b)">${esc(a)}</b>${esc(b)}</div>`).join('')}</div></div></section>
  <section class="sec"><div class="sechead"><h2>${p.ideas.length} 項兄弟時光企劃</h2></div><div class="chips" style="margin-bottom:12px">${[...cats, '全部'].map(c => `<button class="chip ${c === cat ? 'on' : ''}" data-pcat="${esc(c)}">${esc(c)}</button>`).join('')}</div>
   <div class="list">${p.ideas.filter(x => cat === '全部' || x.cat === cat).map(row).join('')}</div>
   ${/^https:/.test(p.site) ? `<a class="btn" style="width:100%;margin-top:12px" href="${esc(p.site)}" target="_blank" rel="noopener">到「兄弟時光」網站拿活動包、填回饋 ↗</a>` : ''}</section>
  <section class="sec"><div class="sechead"><h2>常查的規定</h2></div><div class="list">${p.rules.map(r => `<details class="ar"><summary><b style="flex:1">${esc(r.t)}</b><span style="color:var(--b);font-size:14px;font-weight:700">看內容</span></summary><div style="padding:0 16px 14px">${r.rows.map(([h, ls]) => `${h ? `<div style="font-weight:700;margin-top:10px">${esc(h)}</div>` : ''}${ls.length > 1 ? `<ol style="margin:4px 0 0;padding-left:22px;font-size:15px">${ls.map(l => `<li>${esc(l)}</li>`).join('')}</ol>` : `<div style="font-size:15px">${esc(ls[0])}</div>`}`).join('')}${r.note ? `<p style="margin:10px 0 0;font-size:13px;color:var(--mute)">${esc(r.note)}</p>` : ''}</div></details>`).join('')}</div>
   <button class="btn ghost" id="planPdf" style="width:100%;margin-top:12px">看完整企劃 PDF（含 Q&amp;A）</button></section>`;
};

pages.sokaban = () => {
  const st = pages.sokaban.st || (pages.sokaban.st = { t: 0, edit: null });
  const ps = myPeople().filter(p => hasT(p, '創價班'));
  const liveDuty = live() && auth.duty && Array.isArray(auth.duty.list);
  const isAdmin = live() && auth.me && auth.me.scope === '全區';
  const me = live() && auth.me ? auth.me.name : '';
  const names = s => String(s || '').split(/[、,，\s]+/).filter(Boolean);
  const list = liveDuty ? auth.duty.list.map(x => Object.assign({}, x, { date: parseD(x.d) })) : events.filter(e => e.d >= today).slice(0, 3).map(e => ({ date: e.d, d: '', time: e.s, ev: e.t, place: e.p, gather: '', lead: '', s1: '', s2: '', s3: '', ctrl: '', emcee: '', sound: '', sub1: '', sub2: '', note: '' }));
  const crew = x => [x.s1, x.s2, x.s3].flatMap(names);
  const mine = me ? list.find(x => [x.lead, ...crew(x)].includes(me)) : null;
  const next = mine || (liveDuty ? null : list[0]);
  const myRole = x => !me ? '' : x.lead === me ? '負責人' : crew(x).includes(me) ? '創價班' : '';
  const hide = listOff(), canEdit = x => !hide && (isAdmin || (me && x.lead === me));
  if (hide && st.t === 1) st.t = 0; if (hide) st.edit = null;
  const field = (k, label, v, type, ph) => `<label style="display:block;font-size:13px;font-weight:700;margin-top:10px">${label}<input name="${k}" type="${type || 'text'}" value="${esc(v || '')}" placeholder="${esc(ph || '')}" style="display:block;width:100%;min-height:44px;border-radius:12px;border:1.5px solid #E4E7EC;padding:0 12px;margin-top:4px;font:inherit"></label>`;
  const form = x => `<form class="card" id="dutyForm" data-row="${x.row || ''}" style="margin:12px 0;border:2px solid var(--b)"><b>${x.row ? '修改這一場' : '新增場次'}</b>
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 10px">${field('d', '日期', x.d, 'date')}${field('time', '時間', x.time, 'text', '19:30')}</div>
    ${field('ev', '活動', x.ev, 'text', '例如：中區本部幹部會')}
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 10px">${field('place', '地點', x.place)}${field('gather', '集合時間', x.gather, 'text', '空白＝自動（前30分，總會前1.5小時）')}</div>
    ${field('lead', '負責人', x.lead)}<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0 10px">${field('s1', '創價班1', x.s1)}${field('s2', '創價班2', x.s2)}${field('s3', '創價班3', x.s3)}</div>${field('note', '備註', x.note)}
    <div style="display:flex;gap:10px;margin-top:14px"><button class="btn red" type="submit" style="flex:1">儲存</button><button class="btn ghost" type="button" id="dutyCancel">取消</button>${x.row && isAdmin ? `<button class="btn ghost" type="button" id="dutyDel" style="color:var(--r)">刪除</button>` : ''}</div></form>`;
  const card = (x, i) => st.edit && st.edit.row === x.row && x.row ? form(x) : `<div class="card" style="margin-bottom:12px;border-left:6px solid ${[B, '#FFC20E', R][i % 3]}"><div style="display:flex;gap:8px;align-items:flex-start"><div style="flex:1"><b>${esc(x.ev)}</b>${myRole(x) ? ` <span class="tag y">我是${myRole(x)}</span>` : ''}<div style="font-size:13px;color:var(--mute)">${md(x.date)}（${WK[x.date.getDay()]}）${esc(x.time)}${x.place ? '・' + esc(x.place) : ''}${x.gather ? '・集合 ' + esc(x.gather) : ''}</div></div>${liveDuty && canEdit(x) ? `<button class="chip" data-dedit="${x.row}" style="font-size:14px;padding:0 12px">修改</button>` : ''}</div>
    ${hide ? '' : `<div class="kv" style="grid-template-columns:minmax(0,1fr) minmax(0,2fr);margin-top:10px"><div>負責人<b>${esc(x.lead || '待排')}</b></div><div>創價班<b>${crew(x).length ? crew(x).map(esc).join('、') : '待排'}</b></div></div>`}
    ${x.note ? `<div style="font-size:13px;color:var(--mute);margin-top:6px">備註：${esc(x.note)}</div>` : ''}</div>`;
  return `<div class="dark" style="background:var(--ink);color:#fff;position:relative;overflow:hidden;padding-bottom:24px">${head('home', '人才單位')}<div class="ttl"><div class="eyebrow" style="color:var(--y)">SOKAHAN</div><h1 style="color:#fff">創價班</h1><p class="sub" style="color:#D0D5DD">守護會員，就是守護廣布的前線。</p></div></div>
  <div class="tabs" style="grid-template-columns:repeat(${hide ? 2 : 3},minmax(0,1fr));margin-top:-14px;position:relative">${['執勤表', '班員名單', '年度企劃'].map((t, i) => hide && i === 1 ? '' : `<button class="${st.t === i ? 'on' : ''}" data-sk="${i}">${t}</button>`).join('')}</div>
  ${st.t === 0 ? `${hide ? '' : `<div class="card" style="margin:16px 20px 0;background:var(--y)"><div style="font-size:13px;font-weight:700">我的下一次執勤</div><div style="font-size:24px;font-weight:900">${next ? md(next.date) + '（' + WK[next.date.getDay()] + '）' + esc(next.time) : '目前沒有排到你'}</div><div style="font-size:14px">${next ? esc(next.ev) + (myRole(next) ? '・' + myRole(next) : '') + (next.gather ? '・集合 ' + esc(next.gather) : '') : '排班後這裡會顯示你的下一場'}</div></div>`}
  <section class="sec"><div class="sechead"><h2>近期執勤表</h2>${liveDuty ? (isAdmin && !hide ? `<button class="chip" id="dutyAdd" style="font-size:14px">＋ 新增場次</button>` : '') : '<span class="sample">示範：活動取自日曆，人員待執勤表</span>'}</div>
  ${st.edit && !st.edit.row ? form(st.edit) : ''}
  ${list.map(card).join('') || '<p class="card" style="color:var(--mute);font-size:14px">還沒有排任何場次。</p>'}</section>`
  : st.t === 2 ? planTab(st) : `<section class="sec"><div class="sechead"><h2>班員 ${ps.length} 人</h2>${live() ? '' : '<span class="sample">示範資料</span>'}</div><div class="list">${ps.map(p => `<div class="row"><div class="main"><b>${esc(p.name)}</b><small>${esc(p.hq)}・${esc(aName(p.area))}・${esc(p.group)}</small></div>${telOf(p)}</div>`).join('')}</div></section>`}
  ${st.t === 2 ? '' : `<p class="note">${hide ? '執勤人員的姓名暫停顯示，資料還在試算表的「創價班」分頁。' : liveDuty ? '執勤表存在試算表的「創價班」分頁：負責人可以直接在試算表填，也可以在這裡按「修改」。區級可以新增場次。' : '登入後會顯示試算表「創價班」分頁的執勤表。'}${live() && auth.duty && auth.duty.error ? `<br><span style="color:var(--r)">讀不到執勤表（${esc(auth.duty.error)}）</span>` : ''}</p>`}`;
};

/* ---------- 組織圖（依名單，照登入範圍）---------- */
const TAL_UNITS = ['創價班', '大學部', '研究生部', '高中部', '國中部'];
const roleLv = r => /地區/.test(r) ? 3 : /支部/.test(r) ? 2 : /本部/.test(r) ? 1 : /區/.test(r) ? 0 : 9;
const orgInfo = p => {
  const items = String(p.role || '').split(/[、,，]/).map(x => x.trim()).filter(Boolean);
  const top = items.filter(r => isLeader(r) && !TAL_UNITS.some(u => r.includes(u))).sort((a, b) => roleLv(a) - roleLv(b))[0] || items[0] || '';
  const tal = items.filter(r => TAL_UNITS.some(u => r.includes(u)));
  String(p.talent || '').split(/[、,，]/).map(x => x.trim()).filter(Boolean).forEach(x => {
    const m = x.match(/^(.*?)[（(]([^）)]+)[）)]/), u = (m ? m[1] : x).replace(/^男子/, ''), r = m ? m[2].trim() : '';
    const t = r && !/^(部員|班員|成員)$/.test(r) ? (r.includes(u) ? r : u + r) : u;
    if (!tal.some(o => o.includes(t) || t.includes(o))) tal.push(t);
  });
  return { top, tal };
};
const talTags = tal => tal.length ? tal.map(t => `<span class="tag y" style="font-size:11px;margin:1px">${esc(t)}</span>`).join('') : '<span style="color:var(--soft)">—</span>';
const orgCard = p => { const { top, tal } = orgInfo(p);
  return `<div class="card" style="padding:10px 12px;text-align:center;min-width:0"><b style="display:block;font-size:16px">${esc(p.name)}</b><div style="font-size:12px;color:var(--mute);margin-top:2px">${esc(top || '—')}</div><div style="font-size:12px;margin-top:4px;min-height:18px">${talTags(tal)}</div></div>`;
};
const orgGrid = ps => ps.length ? `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px">${ps.map(orgCard).join('')}</div>` : '<p class="note" style="margin:0">（名單上沒有幹部）</p>';
const pLv = p => Math.min(9, ...String(p.role || '').split(/[、,，]/).filter(r => isLeader(r) && !TAL_UNITS.some(u => r.includes(u))).map(roleLv));
const orgTree = () => {
  const ps = myPeople().filter(p => p.leader);
  const byLv = (list, lv) => list.filter(p => pLv(p) === lv).sort((a, b) => String(a.role).localeCompare(String(b.role), 'zh-Hant'));
  const top = ps.filter(p => !p.hq);
  const hqs = [...new Set(ps.map(p => p.hq).filter(Boolean))];
  let h = top.length ? `<section class="sec"><div class="sechead"><h2>區</h2></div>${orgGrid(top.sort((a, b) => pLv(a) - pLv(b)))}</section>` : '';
  hqs.forEach((hq, i) => {
    const inHq = ps.filter(p => p.hq === hq), col = /中興/.test(hq) ? R : B;
    const hqTop = inHq.filter(p => !p.br);
    const brs = [...new Set(inHq.map(p => p.br).filter(Boolean))];
    h += `<section class="sec"><div class="sechead"><h2 style="color:${col}">${esc(hq)}</h2></div>${hqTop.length ? orgGrid(hqTop.sort((a, b) => pLv(a) - pLv(b))) : ''}
    ${brs.map(br => { const inBr = inHq.filter(p => p.br === br); const brTop = inBr.filter(p => !p.area || /幹部$/.test(p.area)); const ars = [...new Set(inBr.map(p => p.area).filter(a => a && !/幹部$/.test(a)))];
      return `<details class="card" style="padding:0;margin-top:10px;border-left:6px solid ${col}" open><summary style="padding:12px 16px;cursor:pointer"><b style="font-size:17px">${esc(strip(br))}支部</b> <small style="color:var(--mute)">${ars.length} 個地區</small></summary><div style="padding:0 12px 12px">${brTop.length ? orgGrid(brTop.sort((a, b) => pLv(a) - pLv(b))) : ''}
      ${ars.map(ar => `<div style="margin-top:10px"><div style="font-weight:800;font-size:14px;margin-bottom:6px">${esc(aName(ar))}</div>${orgGrid(inBr.filter(p => p.area === ar).sort((a, b) => pLv(a) - pLv(b)))}</div>`).join('')}</div></details>`; }).join('')}</section>`;
  });
  return h || '<p class="note">你的範圍裡還沒有幹部資料。</p>';
};

const roleRank = p => { const t = orgInfo(p).top; return pLv(p) * 10 + (/副/.test(t) ? 2 : /總合長|企劃長/.test(t) ? 1 : 0); };
const oNode = (title, sub, col, ps) => {
  const list = ps.slice().sort((a, b) => roleRank(a) - roleRank(b));
  const head = list[0], rest = list.slice(1);
  const hi = head ? orgInfo(head) : null;
  return `<div class="onode"><div class="onh" style="background:${col}"><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div>
  ${head ? `<div class="onm"><div class="onn">${esc(head.name)}</div><div class="onr">${esc(hi.top || '—')}</div><div class="ont">${talTags(hi.tal)}</div></div>` : '<div class="onm"><div class="onr">（尚無幹部資料）</div></div>'}
  ${rest.length ? `<div class="onl">${rest.map(p => { const i = orgInfo(p); return `<div class="onx"><span><b>${esc(p.name)}</b><small>${esc(i.top || '')}</small></span><span>${i.tal.length ? talTags(i.tal) : ''}</span></div>`; }).join('')}</div>` : ''}</div>`;
};
const orgChart = () => {
  const ps = myPeople().filter(p => p.leader);
  const ars = myAreas().filter(a => !a.staff);
  const hqs = [...new Set([...ars.map(a => a.hq), ...ps.map(p => p.hq)].filter(Boolean))];
  const top = ps.filter(p => !p.hq);
  const colOf = hq => /中興/.test(hq) ? R : B;
  const brNode = (hq, br) => {
    const inBr = ps.filter(p => p.hq === hq && strip(p.br) === strip(br));
    const brTop = inBr.filter(p => !p.area || /幹部$/.test(p.area));
    const areaNames = [...new Set([...ars.filter(a => a.hq === hq && strip(a.br) === strip(br)).map(a => a.name), ...inBr.map(p => p.area).filter(a => a && !/幹部$/.test(a))])];
    return `<li>${oNode(strip(br) + '支部', areaNames.length + ' 個地區', colOf(hq), brTop)}${areaNames.length ? `<div class="oareas">${areaNames.map(a => oNode(aName(a), '', '#475467', inBr.filter(p => p.area === a))).join('')}</div>` : ''}</li>`;
  };
  const hqNode = hq => {
    const inHq = ps.filter(p => p.hq === hq);
    const brs = [...new Set([...ars.filter(a => a.hq === hq).map(a => strip(a.br)), ...inHq.map(p => strip(p.br))].filter(Boolean))];
    return `<li>${oNode(hq, brs.length + ' 個支部', colOf(hq), inHq.filter(p => !p.br))}${brs.length ? `<ul>${brs.map(b => brNode(hq, b)).join('')}</ul>` : ''}</li>`;
  };
  const inner = hqs.map(hqNode).join('');
  const tree = top.length || hqs.length > 1 ? `<ul><li>${oNode('台中中區', '男子部', 'var(--ink)', top)}${inner ? `<ul>${inner}</ul>` : ''}</li></ul>` : `<ul>${inner}</ul>`;
  const z = pages.org.st.z || 1;
  return `<div class="ozoom"><button class="chip" data-oz="-1" aria-label="縮小">－</button><span id="ozPct">${Math.round(z * 100)}%</span><button class="chip" data-oz="1" aria-label="放大">＋</button><button class="chip" data-oz="fit" style="font-size:14px;padding:0 12px;min-width:0">整張</button><small>按住拖曳或左右滑動</small></div>
  <div class="owrap" id="owrap"><div class="otree" style="zoom:${z}">${tree}</div></div>`;
};

// 組織圖：第一次打開或按「整張」時自動縮到剛好放得下；可以按住拖曳
function orgAfter() {
  const w = document.getElementById('owrap'); if (!w) return;
  const st = pages.org.st, t = w.firstElementChild;
  if (!st.z || st.fit) {
    st.fit = 0; t.style.zoom = 1;
    const nat = t.scrollWidth, avail = w.clientWidth - 8;
    st.z = Math.max(0.3, Math.min(1, Math.floor(avail / nat * 100) / 100));
    t.style.zoom = st.z; const pct = document.getElementById('ozPct'); if (pct) pct.textContent = Math.round(st.z * 100) + '%';
  }
  w.scrollLeft = Math.max(0, (w.scrollWidth - w.clientWidth) / 2);
  let sx = 0, sy = 0, sl = 0, st0 = 0, drag = false;
  w.onpointerdown = e => { if (e.pointerType !== 'mouse' || e.button !== 0) return; drag = true; sx = e.clientX; sy = e.clientY; sl = w.scrollLeft; st0 = document.scrollingElement.scrollTop; w.classList.add('drag'); };
  w.onpointermove = e => { if (!drag) return; w.scrollLeft = sl - (e.clientX - sx); document.scrollingElement.scrollTop = st0 - (e.clientY - sy); };
  w.onpointerup = w.onpointerleave = () => { drag = false; w.classList.remove('drag'); };
}
pages.org = () => { const st = pages.org.st || (pages.org.st = { t: 0, z: 0 }); if (st.t > 1) st.t = 0; const tabs = `<div class="tabs" style="grid-template-columns:repeat(2,minmax(0,1fr))">${['組織圖', '幹部清單'].map((t, i) => `<button class="${st.t === i ? 'on' : ''}" data-ot="${i}">${t}</button>`).join('')}</div>`; return st.t === 0 ? `${head('home', '組織層級')}
  ${title('ORGANIZATION', '組織', '圖', '', live() ? '照你的範圍畫出組織圖：每個人名下面是組織職務和人才單位。' : '示範資料：登入後會照你的範圍畫出真實幹部。')}${gate()}
  ${tabs}${orgChart()}
  <p class="note">全部從名單試算表的「名單」分頁自動畫：要改組織圖，只要改名單上那個人的本部、支部、地區、職務或人才單位，網站就跟著變。</p>` : `${head('home', '組織層級')}
  ${title('ORGANIZATION', '幹部', '清單', '', '照區 → 本部 → 支部 → 地區列出你範圍內的幹部。')}${gate()}
  ${tabs}${orgTree()}`; };

const blobs = {};
const LEVELS = { '區級以上': '只有區男子部長、企劃長、區副男子部長', '地區級以上': '區、本部、支部、地區的男子部長、總合長、副男子部長' };
const lvOf = lv => lv === '區級' || lv === '區級以上' ? '區級以上' : '地區級以上';
const canSee = lv => lvOf(lv) === '地區級以上' || role.lvl === 0;
const fmtSize = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
const liveDocs = () => live() && Array.isArray(auth.docs);
/* ---------- 下次聯絡：到期的出現在寫紀錄那位幹部的首頁 ---------- */
function dueList() {
  if (!live() || !Array.isArray(auth.cares) || !auth.me) return [];
  careIx();
  return auth.cares.filter(c => c.rem === 'open' && c.mine && c.next <= ymd(today)).sort((a, b) => a.next.localeCompare(b.next));
}
function dueCard() {
  const l = dueList(); if (!l.length) return '';
  const t = ymd(today), late = l.filter(c => c.next < t).length;
  return `<section class="sec"><div class="sechead"><h2>今天要聯絡</h2><span class="sample">${[l.length - late ? `今天到期 ${l.length - late}` : '', late ? `已逾期 ${late}` : ''].filter(Boolean).join('・')}</span></div><div class="list">${l.slice(0, 8).map(c => `<button type="button" class="row evrow" data-goto="${esc(v2() ? c.pid : c.name + '|' + strip(c.area))}"><div class="main"><b>${esc(c.name)}</b><small>${esc(aName(strip(c.area) || '幹部'))}・${c.by === c.own ? '上次' : esc(c.by) + ' '}${esc(c.kind)} ${esc(mdS(c.d))}${c.text ? '：' + esc(c.text.slice(0, 24)) + (c.text.length > 24 ? '…' : '') : ''}</small></div><span class="tag ${c.next < t ? 'r' : 'y'}">${c.next < t ? '逾期 ' + Math.round((today - parseD(c.next)) / 864e5) + ' 天' : '今天'}</span></button>`).join('')}${l.length > 8 ? `<p style="padding:10px 14px;margin:0;font-size:13px;color:var(--mute)">還有 ${l.length - 8} 位，請到鼓勵頁看</p>` : ''}</div></section>`;
}
/* ---------- 資料日期、該匯入的提醒 ---------- */
const ymNum = m => { const [y, mo] = String(m).split('-').map(Number); return y * 12 + mo; };
const daysAgo = d => d ? Math.floor((today - parseD(d)) / 864e5) : 999;
function freshLine() {
  const f = live() && auth.fresh; if (!f) return '';
  const bits = [f.roster && '名單 ' + mdS(f.roster) + ' 更新', f.att && '出席資料到 ' + (+f.att.slice(5)) + ' 月'].filter(Boolean);
  return bits.length ? `<p style="margin:10px 20px 0;font-size:13px;color:var(--mute)">${esc(bits.join('・'))}</p>` : '';
}
function staleList() {
  const f = auth.fresh; if (!f) return [];
  const last = ymNum(thisMonth()) - 1, out = [];
  const mi = monthInfo().filter(x => /^(none|web|part)$/.test(x.st));
  if (mi.length && Array.isArray((auth.trend || {}).info)) out.push(`出席資料要補：${mi.map(x => mLabel(x.m) + '（' + (x.why || MST[x.st][1]) + '）').join('、')}`);
  else if (!f.att || ymNum(f.att) < last) out.push(`出席資料${f.att ? '只到 ' + (+f.att.slice(5)) + ' 月' : '還沒匯入'}，請匯入上個月的出席.csv`);
  if (f.roster && daysAgo(f.roster) > 45) out.push(`名單 ${daysAgo(f.roster)} 天沒更新，請重新匯入名單.csv`);
  if (f.goals && daysAgo(f.goals) > 45) out.push(`地區目標 ${daysAgo(f.goals)} 天沒更新`);
  return out;
}
// 只給區男子部長、區男子部企劃長：登入申請、登入狀況、該匯入的提醒
function adminCard() {
  if (!live() || !auth.admin || listOff()) return '';
  const n = (auth.apps || []).length, st = staleList();
  return `<section class="sec"><div class="card" style="border:2px solid var(--ink);display:flex;flex-direction:column;gap:10px"><b style="font-size:15px">管理（只有區男子部長、區企劃長看得到）</b>
   ${st.map(t => `<div style="background:#FFF4D1;border-radius:12px;padding:10px 12px;font-size:14px;font-weight:700">⚠ ${esc(t)}</div>`).join('')}
   <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><a class="chip ${n ? 'on' : ''}" href="#approve" style="justify-content:center;font-size:14px">登入申請${n ? ' ' + n : ''}</a><a class="chip" href="#logins" style="justify-content:center;font-size:14px">登入狀況</a>${v2() ? '<a class="chip" href="#check" style="justify-content:center;font-size:14px;grid-column:1/-1">資料核對（同名、舊紀錄、出席資料）</a>' : ''}</div>${auth.perf ? `<small style="color:var(--mute)">這次登入等了 ${(auth.perf.all / 1000).toFixed(1)} 秒${auth.perf.srv ? `（後台 ${(auth.perf.srv / 1000).toFixed(1)} 秒）` : ''}</small>` : ''}</div></section>`;
}
/* ---------- 登入狀況 ---------- */
pages.logins = () => {
  const st = pages.logins.st || (pages.logins.st = { t: 0, q: '', data: null, busy: false });
  if (live() && auth.admin && !st.data && !st.busy) { st.busy = true; appApi({ action: 'admin_logins' }, '').then(() => {}); }
  const d = st.data;
  const q = st.q.trim();
  const users = d ? d.users.filter(u => !q || (u.name + u.email + u.unit + u.role).includes(q)) : [];
  const never = users.filter(u => !u.last), seen = users.filter(u => u.last).sort((a, b) => b.last.localeCompare(a.last));
  const den = d ? d.denied.filter(x => !q || x.email.includes(q)) : [];
  const tabs = [['還沒登入過', never.length], ['登入過', seen.length], ['被擋下的', den.length]];
  const urow = u => `<div class="row"><div class="main"><b>${esc(u.name || '（沒填姓名）')} <span style="font-size:13px;font-weight:500;color:var(--soft)">${esc(u.role || '')}</span></b><small style="word-break:break-all">${esc(u.email)}${u.unit ? '・' + esc(u.unit) : ''}${u.scope ? '・範圍 ' + esc(u.scope) : ''}</small></div>${u.last ? `<small style="text-align:right;flex:none;color:var(--mute)">${esc(u.last.slice(5))}<br>${u.n} 次</small>` : ''}</div>`;
  const drow = x => `<div class="row"><div class="main"><b style="word-break:break-all;font-size:15px">${esc(x.email)}</b><small>最近 ${esc(x.last)}・試了 ${x.n} 次${x.app ? '・申請' + esc(x.app) : '・沒送申請'}</small></div></div>`;
  return `${head('home', '登入狀況')}
  ${title('LOGINS', '', '登入', '狀況', '誰開通了、誰登入過、誰被擋在外面。')}${gate()}
  ${!live() ? '' : !auth.admin ? '<p class="card" style="margin:16px 20px 0">只有區男子部長、區男子部企劃長看得到這頁。</p>' : !d ? '<p class="card" style="margin:16px 20px 0">讀取中…</p>' : `
  <div style="margin:14px 20px 0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">
   <div class="card" style="text-align:center;padding:12px;background:var(--b);color:#fff"><span class="num" style="font-size:28px">${d.users.length}</span><div style="font-size:13px">已開通</div></div>
   <div class="card" style="text-align:center;padding:12px"><span class="num" style="font-size:28px;color:var(--b)">${d.users.filter(u => u.last).length}</span><div style="font-size:13px">登入過</div></div>
   <div class="card" style="text-align:center;padding:12px;background:var(--r);color:#fff"><span class="num" style="font-size:28px">${d.users.filter(u => !u.last).length}</span><div style="font-size:13px">還沒登入</div></div></div>
  <div style="padding:14px 20px 0"><input class="search" id="lq" type="search" placeholder="搜尋姓名、Gmail、單位" value="${esc(st.q)}" aria-label="搜尋"></div>
  <div class="tabs" style="grid-template-columns:repeat(3,minmax(0,1fr))">${tabs.map(([t, n], i) => `<button class="${st.t === i ? 'on' : ''}" data-lt="${i}">${t} ${n}</button>`).join('')}</div>
  <section class="sec"><div class="list">${(st.t === 0 ? never.map(urow) : st.t === 1 ? seen.map(urow) : den.map(drow)).join('') || '<p style="padding:16px;color:var(--mute)">沒有。</p>'}</div>
  ${st.t === 2 ? '<p class="note" style="padding:0">被擋下的人如果有送申請，可以到「登入申請」核准；沒送的，請他登入後填申請，或直接加進登入名單。</p>' : st.t === 0 ? '<p class="note" style="padding:0">可以私訊提醒他們：打開網站，用這個 Gmail 按「登入」。</p>' : ''}</section>`}`;
};
/* ---------- 出席趨勢 ---------- */
// 每人每月出席次數 = 學會系統匯出的「出席」＋網站上點名的紀錄
function trendData() {
  const T = live() && auth.trend; if (!T || !T.months) return null;
  const M = T.months, info = monthInfo();
  const ppl = myPeople().map(p => Object.assign({}, p, { hh: M.map(m => { const a = attOf(p, m); return Math.max(a.imp, a.web); }) }));
  const missing = M.filter(m => /^(none|web|part)$/.test((info.find(x => x.m === m) || {}).st));
  return { M, ppl, info, missing };
}
const mLabel = m => (+m.slice(5)) + '月';
pages.trend = () => {
  const D = trendData();
  const body = !D ? '' : (() => {
    const { M, ppl, missing, info } = D, L = M.length - 1, sure = !missing.includes(M[L - 1]) && !missing.includes(M[L - 2]);
    const areaRows = myAreas().filter(a => !a.staff && !a.extra || a.people.length).map(a => { const ps = ppl.filter(p => p.area === a.name && (!a.br || strip(p.br) === strip(a.br))); return { a, n: ps.length, c: M.map((_, i) => ps.filter(p => p.hh[i] > 0).length) }; }).filter(r => r.n);
    const max = Math.max(1, ...areaRows.flatMap(r => r.c));
    const tot = M.map((_, i) => ppl.filter(p => p.hh[i] > 0).length);
    const delta = r => r.c[L - 1] - r.c[L - 2];
    const lapsed = ppl.filter(p => lapsedH(p.hh)).sort((x, y) => y.hh.reduce((a, b) => a + b, 0) - x.hh.reduce((a, b) => a + b, 0));
    const bars = c => `<span class="tbars" aria-hidden="true">${c.map((n, i) => `<i style="height:${Math.max(2, Math.round(n / max * 28))}px;${i === L ? 'opacity:.45' : ''}"></i>`).join('')}</span>`;
    const dl = n => sure ? `<span class="${n >= 0 ? 'up' : 'dn'}">${n === 0 ? '—' : (n > 0 ? '▲' : '▼') + Math.abs(n)}</span>` : '<span class="ck">待核對</span>';
    return `<section class="sec"><div class="sechead"><h2>每個月的資料狀態</h2></div><div class="card mstat">${info.map(x => `<div><span aria-hidden="true">${MST[x.st][0]}</span><b>${mLabel(x.m)}</b><span>${MST[x.st][1]}${x.why ? '：' + esc(x.why) : ''}${x.st === 'now' ? `，統計到 ${md(today)}` : ''}${x.on ? `<small>最後匯入 ${esc(mdS(x.on))}</small>` : x.n ? '<small>更新前就匯入，沒有記到日期</small>' : ''}</span></div>`).join('')}</div>
     ${missing.length ? `<p class="card datawarn" style="margin:10px 0 0"><b>資料還不完整：</b>${missing.map(mLabel).join('、')}的學會出席資料要補。請到學會系統匯出這幾個月的出席.csv，匯入「出席」分頁（附加，不要取代）。補好前，那幾個月的人數會偏少，增減先標「待核對」。</p>` : ''}</section>
    <section class="sec"><div class="sechead"><h2>每月有出席的人數</h2><small style="color:var(--mute)">${mLabel(M[L])}統計到 ${md(today)}</small></div>
     <div class="card" style="padding:12px 14px"><div class="trow th"><span>地區</span>${M.map(m => `<span>${mLabel(m)}${missing.includes(m) ? '*' : ''}</span>`).join('')}<span>增減</span></div>
     <div class="trow tot"><b>合計（${ppl.length} 人）</b>${tot.map((n, i) => `<span${i === L ? ' class="cur"' : ''}>${n}</span>`).join('')}${dl(tot[L - 1] - tot[L - 2])}</div>
     ${areaRows.map(r => `<div class="trow"><span><b>${esc(aName(strip(r.a.name)))}</b>${bars(r.c)}</span>${r.c.map((n, i) => `<span${i === L ? ' class="cur"' : ''}>${n}</span>`).join('')}${dl(delta(r))}</div>`).join('')}
     <p style="margin:8px 0 0;font-size:12px;color:var(--mute)">增減＝${mLabel(M[L - 1])}比${mLabel(M[L - 2])}。學會系統匯入或網站點名，有一邊有就算出席。${missing.length ? '有 * 的月份資料還不完整。' : ''}</p></div></section>
    <section class="sec"><div class="sechead"><h2>以前常來、最近沒來${sure ? '' : '（待核對）'}</h2><span class="tag ${sure ? 'r' : 'y'}">${lapsed.length} 位</span></div>
     ${sure ? '' : `<p class="card datawarn" style="margin:0 0 8px">上兩個月的學會出席資料還不完整，這些人可能其實有來。補好資料前請當參考。</p>`}
     <p style="margin:0 0 8px;font-size:13px;color:var(--mute)">${mLabel(M[0])}到${mLabel(M[L - 2])}至少來過 2 個月，但${mLabel(M[L - 1])}、${mLabel(M[L])}都沒來。優先關心他們。</p>
     <div class="list">${lapsed.slice(0, 60).map(p => `<a class="row" href="#encourage" data-goto="${esc(pk(p))}" style="color:var(--ink)"><div class="main"><b>${esc(p.name)}</b><small>${esc(aName(strip(p.area)))}${p.group ? '・' + esc(p.group) : ''}</small></div><span style="font-size:12px;color:var(--mute);white-space:nowrap">${p.hh.map(n => n ? '●' : '○').join('')}</span></a>`).join('') || '<p style="padding:14px;color:var(--mute)">沒有，很好！</p>'}</div></section>`;
  })();
  return `${head('home', '出席趨勢')}
  ${title('TREND', '', '出席', '趨勢', '最近 6 個月，各地區有出席的人數。')}${gate()}
  ${live() && !D ? '<p class="card" style="margin:16px 20px 0">後台更新後就看得到。</p>' : body}`;
};
/* ---------- 開會用的一頁報告（只有統計數字，沒有姓名電話） ---------- */
pages.report = () => {
  if (!live()) return `${head('home', '開會報告')}${title('REPORT', '', '開會', '報告', '登入後看得到你範圍的統計。')}${gate()}`;
  const D = trendData(), M = D ? D.M : [], L = M.length - 1;
  const g = auth.goals && auth.goals.goals || [], sign = auth.goals ? auth.goals.sign : null;
  const ppl = D ? D.ppl : myPeople();
  const careOn = Array.isArray(auth.cares);
  const C = careStats(ppl), need = C.need, cared = careOn ? C.cared.length : 0;
  const areasR = myAreas().filter(a => !a.staff && !a.extra || a.people.length).map(a => { const ps = ppl.filter(p => p.area === a.name && (!a.br || strip(p.br) === strip(a.br))); const c = careStats(ps); return { name: aName(strip(a.name)), n: ps.length, last: D ? ps.filter(p => p.hh[L - 1] > 0).length : 0, cur: D ? ps.filter(p => p.hh[L] > 0).length : ps.filter(p => attNow(p).yes).length, need: c.need.length, cared: careOn ? c.cared.length : 0, pend: c.pend.length }; }).filter(r => r.n);
  const pct = (a, b) => b ? Math.round(a * 100 / b) + '%' : '—';
  const now = new Date();
  return `<div class="report">
  <div class="rp-head"><div><small>${esc(D_SET().year)}・${esc(D_SET().theme)}</small><h1>${esc(role.title)} 男子部報告</h1><p>${now.getFullYear()} 年 ${now.getMonth() + 1} 月 ${now.getDate()} 日・共 ${ppl.length} 人</p></div><div class="rp-btns noprint"><button class="btn" id="rpPrint">列印／存成 PDF</button><a class="chip" href="#home" style="justify-content:center;align-items:center;display:flex">回首頁</a></div></div>
  ${g.length || sign != null ? `<h2>廣布目標</h2><div class="rp-grid">${g.map(x => `<div class="rp-k"><span>${esc(x.n)}</span><b>${x.a}<small> / ${x.g}</small></b><i><em style="width:${x.g ? Math.min(100, Math.round(x.a / x.g * 100)) : 0}%"></em></i><small>${pct(x.a, x.g)}</small></div>`).join('')}${sign != null ? `<div class="rp-k"><span>今年新簽卡</span><b>${sign}<small> 人</small></b></div>` : ''}</div>` : ''}
  <h2>出席與關懷</h2>
  <div class="rp-grid">${D ? `<div class="rp-k"><span>${mLabel(M[L - 1])}有出席</span><b>${ppl.filter(p => p.hh[L - 1] > 0).length}<small> 人</small></b><small>${pct(ppl.filter(p => p.hh[L - 1] > 0).length, ppl.length)}</small></div><div class="rp-k"><span>${mLabel(M[L])}到目前</span><b>${ppl.filter(p => p.hh[L] > 0).length}<small> 人</small></b></div>` : ''}
   <div class="rp-k"><span>應關心（${noAttTxt()}）</span><b>${need.length}<small> 人</small></b></div>${careOn ? `<div class="rp-k"><span>本月已關心</span><b>${cared}<small> / ${need.length}</small></b><small>${pct(cared, need.length)}</small></div><div class="rp-k"><span>待關心</span><b>${C.pend.length}<small> 人</small></b></div>` : ''}</div>
  <table class="rp-t"><thead><tr><th>地區</th><th>人數</th>${D ? `<th>${mLabel(M[L - 1])}出席</th>` : ''}<th>${D ? mLabel(M[L]) : '本月'}出席</th><th>應關心</th>${careOn ? '<th>已關心</th><th>待關心</th>' : ''}</tr></thead>
   <tbody>${areasR.map(r => `<tr><td>${esc(r.name)}</td><td>${r.n}</td>${D ? `<td>${r.last}</td>` : ''}<td>${r.cur}</td><td>${r.need}</td>${careOn ? `<td>${r.cared}</td><td>${r.pend}</td>` : ''}</tr>`).join('')}</tbody></table>
  ${D && D.missing.length ? `<p class="rp-note">註：${D.missing.map(m => mLabel(m) + '（' + MST[(D.info.find(x => x.m === m) || {}).st || 'none'][1] + '）').join('、')} 的學會出席資料還不完整，人數可能偏少。${mLabel(M[L])}統計到 ${md(today)}。</p>` : ''}
  <p class="rp-note">資料：學會系統匯出${auth.fresh && auth.fresh.roster ? '（名單 ' + esc(mdS(auth.fresh.roster)) + '）' : ''}＋網站點名（一邊有就算出席）、關懷紀錄。應關心＝已關心＋待關心。本頁只有統計數字。</p></div>`;
};
const D_SET = () => (window.DATA && window.DATA.settings) || {};
/* ---------- 第一次登入的簡單教學 ---------- */
const TOUR = [
  ['歡迎來到中區男子部網站', '首頁一打開就有今天和這週的活動、座談會時間、最新傳達事項。', '#home'],
  ['找資料', '「資料」頁上面有搜尋框，打關鍵字就能找檔案、傳達重點和活動，也可以選月份和類別。', '#files'],
  ['名單和點名', '「名單」看得到你範圍裡的每一位。活動當天到「活動點名」打勾，出席就會記下來。', '#roster'],
  ['鼓勵和關懷紀錄', '「鼓勵」列出兩個月沒出席的人。打完電話、家訪完，按「寫紀錄」記下來，還可以設定下次聯絡的日子。', '#encourage'],
  ['放到手機桌面', '把網站加到手機桌面，就能像 App 一樣打開；同一支手機 30 天內不用再登入。', '#home']
];
function showTour(i) {
  const T = TOUR.filter(x => !listOff() || !OFF_PAGES.includes(x[2].slice(1)));
  const old = document.getElementById('tour'); if (old) old.remove();
  if (i >= T.length) { store.set('tour1', 1); return; }
  const [t, d, h] = T[i];
  const v = document.createElement('div'); v.id = 'tour'; v.className = 'docview';
  v.innerHTML = `<div class="tourbox" role="dialog" aria-modal="true" aria-labelledby="tourT"><div class="tour-dots">${T.map((_, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('')}</div><h2 id="tourT">${t}</h2><p>${d}</p>
    <div style="display:grid;grid-template-columns:1fr 2fr;gap:8px"><button class="chip" id="tourSkip" style="justify-content:center">略過</button><button class="btn" id="tourNext">${i === T.length - 1 ? '開始使用' : '下一步'}</button></div></div>`;
  document.body.appendChild(v);
  if (location.hash !== h) location.hash = h;
  v.querySelector('#tourNext').onclick = () => showTour(i + 1);
  v.querySelector('#tourSkip').onclick = () => showTour(T.length);
}
/* ---------- 有新版就更新（手機、加到桌面的也一樣）：切回網站時檢查；正在填東西就不自動重整 ---------- */
let verBusy = 0;
async function checkVer() {
  if (verBusy || !window.APP_VER) return; verBusy = 1;
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); const j = await r.json();
    if (j && j.v && j.v !== window.APP_VER) {
      const go = () => { if (attPend()) return toast('還有點名沒存好，等上面變成 🟢 再更新'); leaving = true; location.replace(location.pathname + '?v=' + j.v + (inLine ? '&openExternalBrowser=1' : '') + location.hash); };
      const ae = document.activeElement, typing = ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName);
      const quiet = !typing && !attPend() && !document.getElementById('docView') && !document.getElementById('tour') && !/^#(attend|encourage|approve)/.test(location.hash);
      if (quiet) return go();
      if (!document.getElementById('newVer')) { const b = document.createElement('button'); b.id = 'newVer'; b.className = 'newver'; b.textContent = '網站有新版，點這裡更新'; b.onclick = go; document.body.appendChild(b); }
    }
  } catch (e) {} finally { verBusy = 0; }
}
// 網站一直開著過了午夜（手機桌面版常這樣）：切回來時日期換了就重新整理，今天的活動才對
function checkDay() {
  let d; try { d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date()); } catch (e) { return; }
  if (d === ymd(today)) return;
  const ae = document.activeElement, typing = ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName);
  if (!typing && !attPend() && !document.getElementById('docView') && !document.getElementById('tour')) location.reload();
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { checkDay(); checkVer(); } });
setInterval(checkDay, 10 * 60 * 1000);
setTimeout(checkVer, 3000); setInterval(checkVer, 30 * 60 * 1000);
/* 電腦版 LINE 不支援從網頁直接分享：電腦上改成複製文字，到 LINE 貼上；手機照舊直接開 LINE */
const isPhone = () => /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a[data-line]'); if (!a || isPhone()) return;
  e.preventDefault();
  const t = a.dataset.line, done = () => toast('已複製，打開電腦版 LINE 貼到聊天室就好'), fail = () => { prompt('請複製下面的文字，貼到 LINE：', t); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, fail); else fail();
});
/* ---------- 加到手機桌面 ---------- */
let a2hsEv = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); a2hsEv = e; if ((location.hash || '#home') === '#home') rerender(); });
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function a2hs() {
  if (standalone() || store.get('a2hsOff', 0) || !matchMedia('(max-width: 999px)').matches) return '';
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  return `<div class="card" style="margin:16px 20px 0;display:flex;gap:12px;align-items:center"><img src="icons/icon-192.png" alt="" width="44" height="44" style="border-radius:12px;flex:none"><div style="flex:1;font-size:14px"><b style="font-size:15px">放到手機桌面</b><br>${a2hsEv ? '點一下就能像 App 一樣打開。' : ios ? '用 Safari 按下方「分享」<b>⎙</b>，再選「加入主畫面」。' : '按瀏覽器右上角「⋮」，選「加到主畫面」或「安裝應用程式」。'}</div>${a2hsEv ? '<button class="btn" id="a2hsGo" style="flex:none;padding:0 14px">加入</button>' : ''}<button class="chip" id="a2hsOff" aria-label="不再顯示" style="flex:none;padding:0 10px">✕</button></div>`;
}
/* ---------- 登入申請（區級核准） ---------- */
pages.approve = () => {
  const list = live() && auth.apps || [];
  const sc = c => ({ 全區: '全區所有人', 本部: c.hq, 支部: strip(c.br) + '支部', 地區: strip(c.area) + '地區' }[c.scope] || c.scope);
  return `${head('home', '登入申請')}
  ${title('APPROVE', '', '登入', '申請', '新的人登入後送出申請，你核准了他就能進來。')}${gate()}
  ${live() && !auth.apps ? '<p class="card" style="margin:16px 20px 0">只有區男子部長、區男子部企劃長可以核准新人。</p>' : list.length ? `<section class="sec"><div class="list" style="gap:12px">${list.map((a, i) => `<form class="card apForm" data-email="${esc(a.email)}" style="display:flex;flex-direction:column;gap:8px">
     <div><b style="font-size:17px">${esc(a.name)}</b> <small style="color:var(--mute)">${esc(a.at)} 申請</small><div style="font-size:14px;color:var(--mute);word-break:break-all">${esc(a.email)}${a.unit ? '・自己填：' + esc(a.unit) : ''}${a.note ? '・' + esc(a.note) : ''}</div></div>
     <b style="font-size:14px">${a.cands.length ? (a.cands.length > 1 ? '名單上有 ' + a.cands.length + ' 位可能是他，請選一位：' : '名單上對到：') : '名單上找不到這個姓名'}</b>
     ${a.cands.map((c, j) => `<label style="display:flex;gap:10px;align-items:flex-start;border:1.5px solid #E4E7EC;border-radius:12px;padding:10px;cursor:pointer"><input type="radio" name="pick" value="${j}" ${a.cands.length === 1 ? 'checked' : ''} required style="width:20px;height:20px;margin-top:2px;accent-color:var(--b)"><span><b>${esc(c.name)}</b>・${esc(c.role)}<br><small style="color:var(--mute)">${esc([c.hq, c.br && strip(c.br) + '支部', c.area && strip(c.area) + '地區'].filter(Boolean).join(' '))}</small><br><small>登入後看得到：<b style="color:var(--r)">${esc(sc(c))}</b></small></span></label>`).join('')}
     <label style="display:flex;gap:10px;align-items:flex-start;border:1.5px dashed #D0D5DD;border-radius:12px;padding:10px;cursor:pointer"><input type="radio" name="pick" value="all" ${a.cands.length ? '' : ''} required style="width:20px;height:20px;margin-top:2px;accent-color:var(--r)"><span><b>不在名單上，讓他看全區</b><br><small style="color:var(--mute)">例如圈、區級幹部。會看到全部人的名單和電話。</small></span></label>
     <div style="display:grid;grid-template-columns:2fr 1fr;gap:8px"><button class="btn" type="submit">核准</button><button class="chip" type="button" data-apno="${esc(a.email)}" style="justify-content:center">拒絕</button></div></form>`).join('')}</div></section>`
    : '<p class="card" style="margin:16px 20px 0;color:var(--mute)">目前沒有人申請。</p>'}`;
};
async function appApi(body, okMsg) {
  try {
    const r = await fetch(CFG.apiUrl, { method: 'POST', body: JSON.stringify(Object.assign({ idToken: auth.tok }, body)) });
    const j = await r.json();
    if (body.action === 'admin_logins') { const st = pages.logins.st; st.busy = false; if (j.ok) st.data = { users: j.users || [], denied: j.denied || [] }; else { toast(j.error === 'no_permission' ? '只有區男子部長、區企劃長看得到' : '讀不到（' + j.error + '）'); st.data = { users: [], denied: [] }; } return rerender(); }
    if (Array.isArray(j.apps)) { auth.apps = j.apps; try { const c = JSON.parse(sessionStorage.getItem('zq_live') || 'null'); if (c) { c.data.apps = j.apps; sessionStorage.setItem('zq_live', JSON.stringify(c)); } } catch (e) {} }
    toast(j.ok ? okMsg : j.error === 'changed' ? '這筆申請已經有人處理了' : j.error === 'no_permission' ? '只有區男子部長、區企劃長可以核准' : '沒成功（' + j.error + '）');
  } catch (e) { toast('網路有問題，請再試一次'); if (body.action === 'admin_logins') pages.logins.st.busy = false; }
  rerender();
}
function decideApp(f, ok) {
  const v = (f.querySelector('input[name=pick]:checked') || {}).value;
  if (v === undefined) return toast('請先選是哪一位');
  if (v === 'all' && !confirm('確定讓他看全區所有人的名單和電話？')) return;
  f.querySelector('button[type=submit]').disabled = true;
  appApi(Object.assign({ action: 'app_ok', email: f.dataset.email }, v === 'all' ? { all: true } : { pick: +v }), '已核准，他再按一次登入就能進來');
}
async function sendApply(fd) {
  const a = auth.applyFor; if (!a) return;
  try {
    const r = await fetch(CFG.apiUrl, { method: 'POST', body: JSON.stringify({ idToken: a.tok, action: 'apply', name: fd.name, unit: fd.unit, note: fd.note }) });
    const j = await r.json();
    if (j.ok) { a.st = '待審'; auth.err = ''; toast('已送出申請'); }
    else toast(/token|expired/.test(j.error) ? '登入過期了，請再按一次登入後再送出' : j.error === 'rejected' ? '你的申請沒有通過，請直接找區幹部' : j.error === 'not_allowed' ? '申請功能還沒開通，請直接找區幹部幫你加' : '沒送出（' + j.error + '）');
  } catch (e) { toast('網路有問題，請再試一次'); }
  rerender();
}
/* ---------- 資料核對：分不出是誰、是哪一場的舊紀錄，由區男子部長、企劃長選 ---------- */
pages.check = () => {
  const st = pages.check.st || (pages.check.st = { d: null, busy: false, err: '' });
  if (live() && auth.admin && v2() && !st.d && !st.busy && !st.err) { st.busy = true; checkApi({ action: 'check' }); }
  const d = st.d, info = monthInfo();
  const item = (x, i) => `<form class="card ckForm" data-i="${i}"><small>${{ rec: '出席紀錄', care: '關懷紀錄', role: '活動擔當' }[x.tab]}・第 ${x.row} 列</small><b>${esc(mdS(x.d))} ${esc([x.name, x.t].filter(Boolean).join('・'))}</b><small>表上的單位：${esc(x.unit)}</small>
    ${x.pc ? `<div>是哪一位？</div>${x.pc.map(c => `<label class="ckopt"><input type="radio" name="pid" value="${esc(c.id)}"><span>${esc(c.t)}</span></label>`).join('')}` : ''}${x.ec ? `<div>是哪一場？</div>${x.ec.map(c => `<label class="ckopt"><input type="radio" name="eid" value="${esc(c.id)}"><span>${esc(c.t)}</span></label>`).join('')}` : ''}<button class="btn" type="submit">確定</button></form>`;
  return `${head('home', '資料核對')}
  ${title('CHECK', '資料', '核對', '', '同名的人、同名的活動、還沒補齊的出席資料，在這裡確認。')}${gate()}
  ${!live() ? '' : !auth.admin ? '<p class="card" style="margin:16px 20px 0">只有區男子部長、區男子部企劃長看得到這頁。</p>' : !v2() ? '<p class="card" style="margin:16px 20px 0">後台更新後就能用。</p>' : `
  <section class="sec"><div class="sechead"><h2>每個月的學會出席資料</h2></div><div class="card mstat">${info.map(x => `<div><span aria-hidden="true">${MST[x.st][0]}</span><b>${mLabel(x.m)}</b><span>${MST[x.st][1]}${x.why ? '：' + esc(x.why) : ''}${x.on ? `<small>最後匯入 ${esc(mdS(x.on))}</small>` : ''}</span></div>`).join('')}</div></section>
  ${st.err ? `<div class="card" style="margin:16px 20px 0"><p role="alert" style="margin:0 0 12px">${esc(st.err)}</p><button class="btn" data-ck="again">再試一次</button></div>` : !d ? '<p class="card" style="margin:16px 20px 0">讀取中…</p>' : `
  <section class="sec"><div class="sechead"><h2>要人選的紀錄</h2><span class="tag ${d.total ? 'r' : 'b'}">${d.total} 筆</span></div>${d.items.length ? `<div style="display:grid;gap:12px">${d.items.map(item).join('')}</div>${d.total > d.items.length ? '<p class="note" style="margin:8px 0 0">先列 200 筆，處理完會再出現後面的。</p>' : ''}` : '<p class="card" style="margin:0">沒有，全部都對得起來。</p>'}
   ${d.gone ? `<p class="note" style="margin:8px 0 0">另有 ${d.gone} 筆出席紀錄的人已經不在名單上，紀錄保留，不算進統計。</p>` : ''}</section>
  <section class="sec"><div class="sechead"><h2>把識別碼寫進舊紀錄</h2></div><div class="card"><p style="margin:0 0 10px;font-size:14px">舊紀錄還有 <b>${d.blank}</b> 筆沒有識別碼。不補也能正常用（網站每次自動對），補了以後改名、換地區會更穩。按下去會先備份整份試算表，再只填新加的識別碼欄位，原本的內容都不改。</p>${d.backup ? `<p style="margin:0 0 10px;font-size:13px;color:var(--mute)">上次：${esc(d.backup)}</p>` : ''}<button class="btn" data-ck="fill"${st.busy || !d.blank ? ' disabled' : ''} style="width:100%">${st.busy ? '處理中…' : d.blank ? '備份並補上識別碼' : '都補好了'}</button></div></section>
  ${d.twins.length ? `<section class="sec"><div class="sechead"><h2>同一個單位的同名夥伴</h2></div><div class="list">${d.twins.map(t => `<div class="row"><div class="main"><b>${esc(t.name)}</b>${t.list.map(u => `<small>${esc(u)}</small>`).join('')}${t.sure ? '' : '<small style="color:var(--r)">名單上沒有會員編號，之後換組可能分不出來。請在「名單」分頁補「會員編號」欄。</small>'}</div></div>`).join('')}</div></section>` : ''}
  ${d.notes.length ? `<section class="sec"><div class="sechead"><h2>系統自動判斷的</h2></div><div class="list">${d.notes.map(t => `<div class="row"><div class="main"><b>${esc(t.name)}</b><small>${esc(t.unit)}</small><small style="color:var(--ink)">${esc(t.note)}</small></div></div>`).join('')}</div></section>` : ''}
  <section class="sec"><div class="sechead"><h2>學會系統和網站點名比一比</h2></div><div class="card tblw"><table class="tbl"><thead><tr><th scope="col">月份</th><th scope="col">兩邊都有</th><th scope="col">只有系統</th><th scope="col">只有點名</th></tr></thead><tbody>${d.months.map(m => `<tr><th scope="row">${mLabel(m.m)}</th><td>${m.both}</td><td>${m.imp}</td><td>${m.web}</td></tr>`).join('') || '<tr><td colspan="4">還沒有資料。</td></tr>'}</tbody></table>
   ${d.months.filter(m => m.web && m.names.length && (info.find(x => x.m === m.m) || {}).st === 'full').map(m => `<details style="margin-top:8px"><summary style="cursor:pointer;font-weight:700;font-size:14px">${mLabel(m.m)}有點名、系統卻沒有的 ${m.web} 位</summary><p style="margin:6px 0 0;font-size:14px">${m.names.map(esc).join('、')}${m.web > m.names.length ? '…' : ''}</p></details>`).join('')}<p class="note" style="margin:8px 0 0">單位是人數。系統資料完整的月份，如果有人「只有點名」，可能是學會系統漏登，可以拿名單去補。</p></div></section>
  ${d.impBadN ? `<section class="sec"><div class="sechead"><h2>匯入的出席對不到人</h2><span class="tag y">${d.impBadN} 筆</span></div><div class="list">${d.impBad.map(r => `<div class="row"><div class="main"><b>${esc(r.name)}</b><small>${mLabel(r.m)}・${esc(r.unit)}・${r.n} 次</small></div><span class="tag ${r.amb ? 'r' : 'g'}">${r.amb ? '同名分不出' : '名單上沒有'}</span></div>`).join('')}</div><p class="note" style="margin:8px 0 0">同名的在「出席」分頁填上「組」或「會員編號」欄就分得出來；單位換了的，改成跟「名單」一樣。</p></section>` : ''}`}`}`;
};
async function checkApi(body) {
  const st = pages.check.st; let j = null;
  try { j = await api(body, 120e3); } catch (e) {}
  st.busy = false;
  if (j && j.ok) { st.d = j.check; st.err = ''; if (body.action === 'ids_fill') toast(`已備份並補上 ${j.filled} 格`); if (body.action === 'check_fix') toast('已選好'); if (body.action !== 'check') { refreshRecs(true); syncAll(true); } }
  else { const m = !j ? '網路有問題，請再試一次' : j.error === 'backup_failed' ? '備份沒成功，所以什麼都沒有改。請稍後再試。' : errTxt(j.error); if (st.d) toast(m); else st.err = m; if (j && j.error === 'changed') { st.d = null; st.err = ''; } }
  if (location.hash === '#check') rerender();
}
const DOC_KINDS = ['男子部資料', '全國區長會資料', '其他'];
const kindOf = d => DOC_KINDS.includes(d.kind) ? d.kind : '其他';
const docList = () => liveDocs() ? auth.docs.map(d => Object.assign({}, d, { at: Date.parse(String(d.at).replace(' ', 'T')) || 0, live: 1 })) : store.get('docs', []);
const isNew = d => d.at && Date.now() - d.at < 7 * 864e5;
const docRow = (d, admin) => `<div class="row docrow"><span class="tag ${lvOf(d.lv) === '區級以上' ? 'r' : 'b'}">${esc(lvOf(d.lv))}</span>${isNew(d) ? '<span class="tag newt">新</span>' : ''}<div class="main"><b style="font-size:15px;word-break:break-all">${esc(d.name)}</b><small>${esc(d.month.replace('-', '.'))}・${esc(kindOf(d))}・${fmtSize(d.size)}・${new Date(d.at).toLocaleDateString('zh-TW')} 上傳</small></div>${d.live ? `<button class="chip on" data-dview="${esc(d.id)}" style="font-size:14px;padding:0 12px">看內容</button>${admin && /\.pdf$/i.test(d.name) ? `<button class="chip" data-dhl="${esc(d.id)}" style="font-size:14px;padding:0 12px">${(auth.hls || []).some(h => h.doc === d.id) ? '改重點' : '整理重點'}</button>` : ''}` : blobs[d.id] ? `<a class="chip" style="display:flex;align-items:center;font-size:14px" href="${blobs[d.id].url || blobs[d.id]}" target="_blank" rel="noopener">開啟</a>` : ''}${admin ? `<button class="chip" ${d.live ? 'data-ddel' : 'data-del'}="${esc(d.id)}" aria-label="刪除 ${esc(d.name)}" style="font-size:14px;padding:0 12px">刪除</button>` : ''}</div>`;
const fileLinks = () => [['座談會表', '#meetings'], ['創價班執勤表', '#sokaban', 0], ['創價班年度企劃', '#sokaban', 2], ['學生部年度企劃（國中、高中、大學、研究生）', '#students'], ...(live() && auth.kyodai ? [['兄弟時光（創價班活動包、回饋表單）', auth.kyodai]] : []), ...(live() && D.settings.drive ? [['男子部雲端資料夾', D.settings.drive]] : []), ['池田大作每日箴言', 'https://www.daisakuikeda.org/cht/sub/quotations/index.html']];
const linkRow = ([n, u, sk]) => `<a class="row" href="${esc(u)}"${u[0] === '#' ? '' : ' target="_blank" rel="noopener"'}${sk === undefined ? '' : ` data-skt="${sk}"`} style="color:var(--ink)"><div class="main"><b>${esc(n)}</b></div><span style="color:var(--b);font-weight:700">${u[0] === '#' ? '→' : '↗'}</span></a>`;
/* 資料頁的搜尋：檔名、傳達重點的內容、行事曆、常用連結一起找。空格隔開＝每個詞都要有；台／臺這類異體字算同一個字 */
const ymTxt = m => { const [y, mo] = String(m).split('-').map(Number); return `${m} ${y}.${mo} ${y}年${mo}月`; };
const hlKind = h => { const d = (auth.docs || []).find(x => x.id === h.doc); return d ? kindOf(d) : ''; };
function fileResults() {
  const st = pages.files.st, admin = liveDocs() ? !!auth.docAdmin : role.lvl === 0, kd = st.kd, m = st.m;
  const docs = docList().filter(d => (d.live || canSee(d.lv)) && (st.lv === '全部' || lvOf(d.lv) === st.lv) && (kd === '全部' || kindOf(d) === kd) && (!m || d.month === m)).sort((a, b) => b.month.localeCompare(a.month) || (lvOf(b.lv) === '區級以上') - (lvOf(a.lv) === '區級以上') || b.at - a.at);
  const filt = kd !== '全部' || st.lv !== '全部' || !!m, terms = vNorm(st.q).split(/\s+/).filter(Boolean);
  const clear = filt ? '<button class="chip" data-fclr="1" style="margin-top:10px;font-size:14px">不篩選，看全部</button>' : '';
  if (!terms.length) {
    const months = [...new Set(docs.map(d => d.month))];
    const any = docList().some(d => d.live || canSee(d.lv));
    return (months.length ? months.map(x => `<section class="sec" style="padding-top:18px"><div class="sechead" style="justify-content:flex-start"><span class="num" style="font-size:28px;color:var(--b)">${esc(x.replace('-', '.'))}</span><h2>月份資料</h2></div>${DOC_KINDS.map(k => [k, docs.filter(d => d.month === x && kindOf(d) === k)]).filter(([, l]) => l.length).map(([k, l]) => `<h3 class="dockind">${k}</h3><div class="list">${l.map(d => docRow(d, admin)).join('')}</div>`).join('')}</section>`).join('')
      : `<div class="card" style="margin:16px 20px 0;color:var(--mute);font-size:14px">${any ? '這個分類目前沒有資料。' : admin ? '還沒有資料，從上面上傳第一份。' : '目前沒有你可以看的檔案。'}${any ? `<br>${clear}` : ''}</div>`)
      + (st.lv === '全部' ? hlCards(0, m, kd) : '');
  }
  const hit = (...t) => { const x = vNorm(t.join(' ')); return terms.every(q => x.includes(q)); };
  const fd = docs.filter(d => hit(d.name, kindOf(d), ymTxt(d.month), lvOf(d.lv)));
  const fh = st.lv !== '全部' || !live() ? [] : (auth.hls || []).filter(h => (!m || h.month === m) && (kd === '全部' || hlKind(h) === kd) && hit(h.t, h.s, h.c, h.src, ymTxt(h.month)));
  const plain = kd === '全部' && st.lv === '全部';
  const fe = plain ? calEvs().filter(e => e.d >= today && calInScope(e) && (!m || e.ds.startsWith(m)) && hit(e.t, e.p, md(e.d), ymTxt(e.ds.slice(0, 7)))).sort((a, b) => a.d - b.d || String(a.s).localeCompare(String(b.s))) : [];
  const fl = plain && !m ? fileLinks().filter(x => hit(x[0])) : [];
  const line = h => { const l = String(h.c || '').split('\n').map(x => x.replace(/\|/g, ' ').replace(/<br>/g, ' ').trim()).find(x => { const v = vNorm(x); return terms.some(q => v.includes(q)); }) || hlSum(h) || ''; return l.length > 80 ? l.slice(0, 78) + '…' : l; };
  const sec = (t, n, body) => n ? `<section class="sec" style="padding-top:18px"><div class="sechead" style="justify-content:flex-start"><h2>${t}</h2><span class="sample">${n} 筆</span></div>${body}</section>` : '';
  const n = fd.length + fh.length + fe.length + fl.length;
  if (!n) return `<div class="card" style="margin:16px 20px 0;font-size:14px"><b>找不到「${esc(st.q.trim())}」</b><p style="margin:6px 0 0;color:var(--mute)">換個短一點的詞試試。檔案是用檔名找的，還沒整理重點的 PDF 內文找不到。</p>${clear}</div>`;
  return sec('檔案', fd.length, `<div class="list">${fd.map(d => docRow(d, admin)).join('')}</div>`)
    + sec('傳達重點', fh.length, `<div class="hlcards">${fh.map(h => `<details class="card hlcard" style="border-left:6px solid var(--b)"><summary><span class="hltop"><span class="tag b">${esc(h.month.replace('-', '.'))}</span></span><b>${esc(h.t.split('｜').pop())}</b><span class="hlone">${esc(line(h))}</span>${h.c ? '<span class="hlmore">看細節</span>' : ''}</summary>${h.c ? `<div class="hlbody">${hlBody(h.c)}</div>` : ''}<small class="hlsrc">出處：${esc(h.src)}</small></details>`).join('')}</div>`)
    + sec('接下來的活動', fe.length, `<div class="list">${fe.slice(0, 10).map(e => `<div class="row wkrow"><span class="wkd"><b class="num" style="color:${evColor(e.hq)}">${md(e.d)}</b><small>週${WK[e.d.getDay()]}</small></span><div class="main"><b>${esc(e.t)}</b><small>${esc([e.s ? e.s + (e.e ? '–' + e.e : '') : '整天', e.p].filter(Boolean).join('・'))}</small></div></div>`).join('')}${fe.length > 10 ? `<p class="wkh">還有 ${fe.length - 10} 場，多打一個詞會更準</p>` : ''}</div>`)
    + sec('連結', fl.length, `<div class="list">${fl.map(linkRow).join('')}</div>`);
}
pages.files = () => {
  const docs = docList();
  const st = pages.files.st || (pages.files.st = { lv: '全部', kd: '全部', m: '', q: '' }), uf = st.form || {};
  const inLv = docs.filter(d => (d.live || canSee(d.lv)) && (st.lv === '全部' || lvOf(d.lv) === st.lv) && (!st.m || d.month === st.m));
  const kd = st.kd;
  const months = [...new Set([...docs.filter(d => d.live || canSee(d.lv)).map(d => d.month), ...(live() ? (auth.hls || []).map(h => h.month) : [])])].filter(Boolean).sort().reverse();
  if (st.m && !months.includes(st.m)) st.m = '';
  const lvs = Object.keys(LEVELS).filter(canSee);
  const admin = liveDocs() ? !!auth.docAdmin : role.lvl === 0;
  return `${head('home', '資料')}
  ${title('BRIEFING', '找', '資料', '', '傳達事項、每個月的重點和活動，都可以從這裡找。')}
  ${live() ? '' : roleSelect()}
  ${admin ? `<section class="sec"><details class="upwrap"${picked.length || st.busy ? ' open' : ''}><summary class="btn" style="display:flex;justify-content:center;align-items:center">＋ 上傳這個月的資料</summary><form class="card" id="upForm" style="border:2px solid var(--b);margin-top:10px"><h2 style="margin-bottom:4px">上傳這個月的資料${liveDocs() ? '' : ' <span class="tag y" style="vertical-align:middle">試作</span>'}</h2><p style="margin:0 0 12px;font-size:13px;color:var(--mute)">只有區男子部長、區男子部企劃長看得到這個上傳區。</p>
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">
     <label style="font-size:14px;font-weight:700">月份<input id="upMonth" type="month" value="${esc(uf.month || thisMonth())}" style="width:100%;min-height:48px;border-radius:14px;border:1.5px solid #E4E7EC;padding:0 10px;font:inherit;font-size:16px;margin-top:4px"></label>
     <label style="font-size:14px;font-weight:700">類別<select id="upKind" style="margin-top:4px">${DOC_KINDS.map(k => `<option${uf.kind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></label></div>
    <div style="margin-top:12px;font-size:14px;font-weight:700">給誰看</div>
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:6px">${Object.entries(LEVELS).map(([k, v], i) => `<label class="card" style="padding:10px 12px;box-shadow:none;border:1.5px solid #E4E7EC;display:flex;gap:8px;align-items:flex-start;cursor:pointer"><input type="radio" name="upLv" value="${k}" ${(uf.lv ? uf.lv === k : !i) ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--b);margin-top:3px"><span><b style="display:block">${k}</b><small style="font-size:12px;color:var(--mute)">${v}</small></span></label>`).join('')}</div>
    <label id="drop" style="margin-top:12px;display:flex;flex-direction:column;align-items:center;gap:4px;border:2px dashed #98A2B3;border-radius:16px;padding:18px;text-align:center;cursor:pointer;background:#F9FAFB"><b style="color:var(--b)">點這裡選檔案，或把檔案拖進來</b><small style="font-size:13px;color:var(--mute)">PDF、Word、PPT、圖片都可以，一次可以選很多個</small><input id="upFile" type="file" multiple style="position:absolute;opacity:0;width:1px;height:1px"></label>
    <div id="upList" style="font-size:14px;margin-top:8px">${pickedHtml()}</div>
    <button class="btn" type="submit" id="upBtn"${st.busy ? ' disabled' : ''} style="width:100%;margin-top:12px">${st.busy ? esc(st.busy) : liveDocs() ? '上傳，大家打開網站就看得到' : '加入清單（試作：只存在這台裝置）'}</button></form></details></section>` : ''}
  <div style="padding:16px 20px 0"><input class="search" id="dq" type="search" enterkeyhint="search" placeholder="打關鍵字，例如 座談會、區長會" value="${esc(st.q)}" aria-label="搜尋資料" autocomplete="off"></div>
  ${months.length > 1 ? `<div class="chips fmonths" role="group" aria-label="月份">${['', ...months].map(x => `<button class="chip ${st.m === x ? 'on' : ''}" aria-pressed="${st.m === x}" data-dm="${esc(x)}">${x ? esc(x.replace('-', '.')) : '全部月份'}</button>`).join('')}</div>` : ''}
  ${docs.some(d => d.live || canSee(d.lv)) ? `<div class="tabs" role="group" aria-label="資料類別" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,1.5fr) minmax(0,1fr);margin-top:12px">${['全部', ...DOC_KINDS].map(k => `<button class="${kd === k ? 'on' : ''}" aria-pressed="${kd === k}" data-dkd="${k}">${k === '全部' ? k : k.replace(/資料$/, '')}<small>${inLv.filter(d => k === '全部' || kindOf(d) === k).length} 份</small></button>`).join('')}</div>` : ''}
  ${lvs.length > 1 ? `<div class="chips" style="padding:14px 20px 0;align-items:center"><span style="font-size:13px;font-weight:700;color:var(--mute)">給誰看</span>${['全部', ...lvs].map(l => `<button class="chip ${st.lv === l ? 'on' : ''}" data-dlv="${l}">${l}</button>`).join('')}</div>` : ''}
  <div id="fres" aria-live="polite">${fileResults()}</div>
  <section class="sec"><div class="sechead"><h2>常用連結</h2></div><div class="list">${fileLinks().map(linkRow).join('')}</div></section>
  <p class="note">${liveDocs() ? '檔案存在區男子部長的雲端硬碟（不公開），只有登入、而且有權限的幹部能在這裡看：「區級以上」只有區級看得到，「地區級以上」所有幹部都看得到。PDF 和圖片可以直接看內容，Word、PPT 請下載或先存成 PDF 再上傳。' : ''}</p><p class="note" style="${liveDocs() ? 'display:none' : ''}">試作版的檔案只存在這台手機，而且重新整理後就打不開，只留清單。正式版會存進雲端資料夾的「傳達事項／月份／區級或地區級」，其他人打開網站就看得到。用首頁或名單頁的「示範身分」換成本部或地區幹部，就能看到他看得到哪幾級的資料。</p>`;
};

/* ---------- 路由 ---------- */
const navMap = { home: 'home', calendar: 'calendar', encourage: 'encourage', roster: 'roster', attend: 'roster', attsum: 'roster', files: 'files' };
// 還沒登入：只放登入、口號和抽火種，不顯示範例人名、數字和舊活動
const PAGE_NAMES = { calendar: '行事曆', meetings: '座談會表', encourage: '鼓勵', roster: '名單', attend: '活動點名', attsum: '出席統整表', students: '學生部', sokaban: '創價班', org: '組織層級', files: '傳達事項', trend: '出席趨勢', report: '開會報告', approve: '登入申請', logins: '登入狀況', check: '資料核對' };
function guestPage(p) {
  const pub = calReady();
  if (pub && p === 'calendar') return pages.calendar() + `<div style="height:8px"></div>${gate()}`;
  if (p !== 'home') return `${head('home', '首頁')}${title('SIGN IN', '', PAGE_NAMES[p] || '名單', '', '登入後就看得到。')}${gate()}`;
  return `<div class="hhead"><div class="brand"><b>TAICHUNG CENTRAL</b><span>台中中區 男子部</span></div>${pub ? '<button type="button" class="chip on" data-login="1">登入</button>' : ''}</div>
  <section class="hero guest${pub ? ' pub' : ''}" aria-label="年度主題">
    <div class="t"><small>${esc(D.settings.year)}・ROAD TO 100</small><div>${esc(D.settings.theme).replace(' ', '<br>')}</div></div>
    <div class="bt"><h1>今日出陣</h1><div class="sl"><span class="tri" aria-hidden="true"><i></i><i></i><i></i></span>${esc(D.settings.slogan)}</div></div>
  </section>
  ${pub ? nextCard() : ''}
  ${gate()}
  ${pub ? weekCard() : ''}
  ${fireTile()}
  ${inLine ? '' : a2hs()}`;
}
const offPage = () => `${head('home', '名單暫停顯示')}
  <div class="card" style="margin:16px 20px 0;border-left:6px solid var(--b)"><b style="font-size:18px">名單暫時不在網站上顯示</b><p style="margin:6px 0 12px;font-size:14px;color:var(--mute)">夥伴名單、點名、鼓勵和組織圖先停用，資料都還在。行事曆、座談會時間、傳達事項、創價班執勤時間和年度企劃照常可以看。</p><a class="btn" href="#home" style="display:flex;justify-content:center;align-items:center">回首頁</a></div>`;
function render() {
  const r = (location.hash || '#home').slice(1);
  const p = pages[r] ? r : 'home';
  const off = listOff() && OFF_PAGES.includes(p);
  app.innerHTML = LIVE && !live() && p !== 'fire' ? guestPage(p) : off ? offPage() : pages[p]();
  document.body.classList.toggle('listoff', listOff() || LIVE && !live());
  if (LIVE && !live() && auth.state !== 'loading') setTimeout(loadPub, 0);
  if (p === 'org' && !off && (!LIVE || live())) orgAfter();
  mountBtn(); attShow();
  document.body.classList.toggle('guest', LIVE && !live() && p !== 'fire');
  const sm = document.getElementById('stripMode'); if (sm) sm.textContent = !LIVE ? '示範版・人名電話皆為範例' : live() ? (auth.me.name || '') + '・' + (auth.me.role || '已登入') : '登入後看活動和資料';
  document.querySelectorAll('#nav a').forEach(a => { const on = a.dataset.r === p || (!document.querySelector('#nav a[data-r="' + p + '"]') && a.dataset.r === navMap[p]); a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  if (moreBtn) moreBtn.classList.toggle('on', !document.querySelector('#nav a.m.on'));
  document.title = '台中中區男子部';
}
// 重畫後游標留在原本的搜尋框
function rerender() { const y = scrollY, ae = document.activeElement, id = ae && app.contains(ae) && ae.id, v = id && ae.value; render(); scrollTo(0, y); if (id && v !== undefined) { const n = document.getElementById(id); if (n && n.value === v && n.tagName === 'INPUT') n.focus({ preventScroll: true }); } }
/* ---------- 手機底部選單：4 個常用＋「更多」，往下捲自動收起 ---------- */
const NAV_IC = { trend: '<path d="M4 19h16"/><path d="M6 15l4-5 3 3 5-7"/>', report: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/>', home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', encourage: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>', roster: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14.2A5 5 0 0 1 21 19"/>', files: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>', meetings: '<path d="M4 5h16v10H9l-5 4z"/>', attend: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12l3 3 5-6"/>', fire: '<path d="M12 2c1 3.5 5 6 5 11a5 5 0 0 1-10 0c0-2.5 1.2-4 2.5-5.5C9.8 9.5 11 10 11.5 11 12.5 8 12 5 12 2z"/>', students: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/>', sokaban: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/>', org: '<rect x="9" y="3" width="6" height="5" rx="1"/><rect x="3" y="16" width="6" height="5" rx="1"/><rect x="15" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M6 16v-4h12v4"/>', more: '<circle cx="6" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18" cy="12" r="1.6"/>' };
const navSvg = k => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${NAV_IC[k] || ''}</svg>`;
const nav = document.getElementById('nav'), moreBtn = document.getElementById('moreBtn'), navBg = document.getElementById('navBg');
nav.querySelectorAll('a[data-r]').forEach(a => a.insertAdjacentHTML('afterbegin', navSvg(a.dataset.r)));
if (moreBtn) moreBtn.insertAdjacentHTML('afterbegin', navSvg('more'));
const setMore = open => { nav.classList.toggle('open', open); if (moreBtn) { moreBtn.setAttribute('aria-expanded', open); moreBtn.lastChild.textContent = open ? '收起' : '更多'; } if (navBg) navBg.hidden = !open; if (open) nav.classList.remove('hide'); };
moreBtn?.addEventListener('click', () => setMore(!nav.classList.contains('open')));
navBg?.addEventListener('click', () => setMore(false));
nav.addEventListener('click', e => { if (e.target.closest('a')) setMore(false); });
let lastY = scrollY;
addEventListener('scroll', () => { const y = scrollY; if (!nav.classList.contains('open')) nav.classList.toggle('hide', y > lastY + 4 && y > 120); if (y < lastY - 4 || y < 120) nav.classList.remove('hide'); lastY = y; }, { passive: true });
addEventListener('hashchange', () => { if (location.hash === '#fire') delete pages.fire.st; if (location.hash === '#logins') delete pages.logins.st; render(); scrollTo(0, 0); });

app.addEventListener('click', e => {
  const bk = e.target.closest('[data-evback]');
  if (bk) { e.preventDefault(); if (pages.attend.st) pages.attend.st.ev = ''; render(); return scrollTo(0, 0); }
  const go = e.target.closest('[data-goto]');
  if (go) { e.preventDefault(); return openCare(go.dataset.goto); }
  const gq = e.target.closest('[data-goq]');
  if (gq) { e.preventDefault(); history.pushState(null, '', '#files'); render(); scrollTo(0, 0); document.getElementById('dq')?.focus(); return; } // 同一次點擊就放游標，iPhone 才會跳出鍵盤
  const sk = e.target.closest('[data-skt]');
  if (sk) { pages.sokaban.st = { t: +sk.dataset.skt, edit: null }; return; }
  const wkl = e.target.closest('[data-wk]');
  if (wkl) { store.set('calW', +wkl.dataset.wk); return; }
  const t = e.target.closest('button');
  if (!t) return;
  const d = t.dataset;
  if (d.login) { document.querySelector('.card.login')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  if (d.sync) return syncAll(true, true);
  if (d.rem !== undefined) { const [act, ...k] = d.rem.split('|'); return remGo(act, k.join('|')); }
  if (d.ck) { const st = pages.check.st; if (d.ck === 'again') { st.err = ''; return rerender(); } if (d.ck === 'fill' && confirm('先備份整份試算表，再把識別碼填進舊紀錄的空白欄位。原本的內容不會改。開始？')) { st.busy = true; rerender(); checkApi({ action: 'ids_fill' }); } return; }
  if (t.id === 'signOut') return signOut();
  if (t.id === 'signRetry') return auth.retry && auth.retry();
  if (d.calw) { store.set('calW', +d.calw); return rerender(); }
  if (d.f) { pages.meetings.st.f = d.f; pages.meetings.st.open = ''; return rerender(); }
  if (d.open !== undefined) { const s = pages.meetings.st; s.open = s.open === d.open ? '' : d.open; return rerender(); }
  if (d.qt) { const s = pages.fire.st; s.t = d.qt; s.hand = deal(s.t); s.pick = -1; return rerender(); }
  if (d.pick !== undefined) { pages.fire.st.pick = +d.pick; render(); return scrollTo(0, 0); }
  if (t.id === 'redeal') { const s = pages.fire.st; s.hand = deal(s.t); s.pick = -1; render(); return scrollTo(0, 0); }
  if (t.id === 'copyq') { const s = pages.fire.st, q = s.hand[s.pick]; if (!q) return; navigator.clipboard?.writeText(q.text + '\n—— 池田大作 ' + q.src).then(() => toast('已複製，可以貼給你的鼓勵對象'), () => toast('這裡不能複製，請長按文字複製')); return; }
  if (d.q5) {
    const [act, ...rest] = d.q5.split('|'), key = rest.join('|'), st = pages.encourage.st;
    const p = findP(key);
    if (act === 'no') { st.skip = ''; return rerender(); }
    if (act === 'ask') { st.skip = key; return rerender(); }
    if (!p) return;
    const area = p.ar0 ?? p.area, pid = p.id;
    st.skip = '';
    if (act === 'skip') { setSkip(p, true); toast('這個月先略過 ' + p.name + '，下面可以還原'); return rerender(); }
    if (act === 'unskip') { setSkip(p, false); toast('已還原'); return rerender(); }
    if (act === 'done') return careApi({ action: 'care_add', pid, done: openRem(p).filter(c => c.mine && c.next <= ymd(today)).map(remKey), name: p.name, area, kind: '其他', d: ymd(today), text: '已聯絡', next: '' }, '已記下聯絡過 ' + p.name + '，要補寫內容可以按「看全部名單」找他');
    if (act === 'lost') { if (!confirm('把 ' + p.name + ' 標成失聯？同範圍的幹部都會看到，之後不會再被挑出來。可以在「失聯名單」恢復。')) return; return careApi({ action: 'care_add', pid, name: p.name, area, kind: '失聯', d: ymd(today), text: '', next: '' }, '已標成失聯，可以在失聯名單恢復'); }
    if (act === 'back') return careApi({ action: 'care_add', pid, name: p.name, area, kind: '恢復', d: ymd(today), text: '', next: '' }, '已恢復，' + p.name + ' 會再出現在要關心的名單');
    return;
  }
  if (d.eall !== undefined) { const st = pages.encourage.st; st.all = d.eall === '1'; st.open = ''; st.rem = null; if (st.all) { st.f = '全部'; st.q = ''; } render(); return scrollTo(0, 0); }
  if (d.ef) { pages.encourage.st.f = d.ef; return rerender(); }
  if (d.ehq) { pages.encourage.st.hq = d.ehq; return rerender(); }
  if (d.copen) { const st = pages.encourage.st; st.open = st.open === d.copen ? '' : d.copen; st.rem = null; return rerender(); }
  if (d.cdel) { const [row, name, at, rid] = d.cdel.split('|'), c = (auth.cares || []).find(x => x.row === +row); if (confirm('確定刪除這筆紀錄？' + (c && c.rem === 'open' ? '它上面 ' + mdS(c.next) + ' 的聯絡約定也會一起不見。' : ''))) careApi({ action: 'care_del', row: +row, name, at, rid }, '已刪除'); return; }
  if (d.care) { const c = store.get('cared', {}); c[d.care] ? delete c[d.care] : c[d.care] = 1; store.set('cared', c); return rerender(); }
  if (d.dkd) { pages.files.st.kd = d.dkd; return rerender(); }
  if (d.dlv) { pages.files.st.lv = d.dlv; return rerender(); }
  if (d.dview) return viewDoc(d.dview);
  if (d.dhl) return editHl(d.dhl);
  if (d.dm !== undefined) { pages.files.st.m = d.dm; return rerender(); }
  if (d.fclr) { Object.assign(pages.files.st, { m: '', kd: '全部', lv: '全部' }); return rerender(); }
  if (t.id === 'todoEdit') return editTodo(t.dataset.m);
  if (t.id === 'rpPrint') return print();
  if (t.id === 'tourOpen') return showTour(0);
  if (d.nx) { const f = t.closest('form'), inp = f && f.querySelector('input[name=next]'); if (inp) { inp.value = ymd(addD(today, +d.nx)); keepDraft(f); } return; }
  if (d.lt !== undefined) { pages.logins.st.t = +d.lt; return rerender(); }
  if (t.id === 'a2hsOff') { store.set('a2hsOff', 1); return rerender(); }
  if (t.id === 'a2hsGo' && a2hsEv) { a2hsEv.prompt(); a2hsEv.userChoice.finally(() => { a2hsEv = null; rerender(); }); return; }
  if (d.apno) { if (confirm('確定拒絕這位的申請？')) appApi({ action: 'app_no', email: d.apno }, '已拒絕'); return; }
  if (d.ddel) { const x = (auth.docs || []).find(y => y.id === d.ddel); if (x && confirm('確定刪除「' + x.name + '」？大家都會看不到。')) docApi({ action: 'doc_del', id: d.ddel }).then(j => { if (j && j.ok) { toast('已刪除'); rerender(); } }); return; }
  if (d.del) { store.set('docs', store.get('docs', []).filter(x => x.id !== d.del)); toast('已刪除'); return rerender(); }
  if (d.rf) { pages.roster.st.f = d.rf; return rerender(); }
  if (d.rhq) { pages.roster.st.hq = d.rhq; return rerender(); }
  if (d.st) { pages.students.st.t = d.st; return rerender(); }
  if (d.spm) { pages.students.st.m = +d.spm; return rerender(); }
  if (d.spdf) return viewSplanPdf(d.spdf);
  if (t.id === 'splanRetry') { splan.err = ''; return rerender(); }
  if (d.ot) { pages.org.st.t = +d.ot; return rerender(); }
  if (d.oz) { const st = pages.org.st; if (d.oz === 'fit') { st.z = 0; st.fit = 1; } else st.z = Math.max(0.3, Math.min(1.4, Math.round(((st.z || 1) + 0.15 * d.oz) * 100) / 100)); return rerender(); }
  if (d.sk) { pages.sokaban.st.t = +d.sk; return rerender(); }
  if (d.pcat) { pages.sokaban.st.cat = d.pcat; return rerender(); }
  if (t.id === 'planRetry') { plan.err = ''; return rerender(); }
  if (t.id === 'planPdf') return viewPlanPdf();
  if (t.id === 'dutyAdd') { pages.sokaban.st.edit = { d: '', time: '', ev: '' }; return rerender(); }
  if (d.evfill) { pages.calendar.st.open = d.evfill; return rerender(); }
  if (d.evclose) { pages.calendar.st.open = ''; return rerender(); }
  if (d.dedit) { const x = auth.duty.list.find(r => String(r.row) === d.dedit); pages.sokaban.st.edit = x ? Object.assign({}, x) : null; return rerender(); }
  if (t.id === 'dutyCancel') { pages.sokaban.st.edit = null; return rerender(); }
  if (t.id === 'dutyDel') { if (confirm('確定刪除這一場？')) saveDuty(pages.sokaban.st.edit, null, true); return; }
  if (d.evdone) { pages.attend.st.ev = ''; render(); return scrollTo(0, 0); }
  if (d.ev && d.ev.startsWith('L|')) { const [, dd, ...n] = d.ev.split('|'); t.disabled = true; return newEv(dd, n.join('|'), '').then(() => { t.disabled = false; }); }
  if (d.ev) { pages.attend.st.ev = d.ev; pages.attend.st.open = {}; pages.attend.st.q = ''; render(); return scrollTo(0, 0); }
  if (d.allg !== undefined) {
    const s = pages.attend.st, g = s.list[+d.allg], ev = attEvents().find(e => e.key === s.ev); if (!g || !ev || ev.q) return;
    const came = new Set(recsAt(ev.id).filter(r => !r.x).map(recP)), all = g.ps.every(p => came.has(pk(p))), hit = g.ps.filter(p => all || !came.has(pk(p)));
    if (!confirm(`${mdS(ev.ds)} ${[ev.s, ev.t].filter(Boolean).join(' ')}\n${aName(g.a.name)}：${all ? `取消全部 ${hit.length} 位的出席` : `把還沒勾的 ${hit.length} 位全部標成有到`}？`)) return;
    s.open[g.a.name] = 1; return setAtt(ev, hit.map(p => ({ p, on: !all })));
  }
  if (d.sm !== undefined) { pages.attsum.st.m = +d.sm; return rerender(); }
  if (d.sv) { pages.attsum.st.v = d.sv; return rerender(); }
  if (t.id === 'csvDl') { const rows = pages.attsum.st.csv || []; const csv = '\ufeff' + rows.map(r => r.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(',')).join('\r\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = '出席紀錄.csv'; a.click(); return; }
});
app.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'rolePick') { role = roles.find(r => r.id === t.value) || roles[0]; store.set('role', role.id); ['meetings', 'attend', 'attsum'].forEach(k => delete pages[k].st); toast('現在用「' + role.label + '」的身分看'); return rerender(); }
  if (t.id === 'upFile') return showPicked();
  if (t.dataset.tk) { const s = pages.attend.st, [gi, pi] = t.dataset.tk.split('.').map(Number), g = s.list[gi], ev = attEvents().find(e => e.key === s.ev); if (!g || !ev || ev.q) return; s.open[g.a.name] = 1; return setAtt(ev, [{ p: g.ps[pi], on: t.checked }]); }
});
// 有填到一半的表單時，背景更新出席紀錄不重畫畫面
let dirtyForm = null;
app.addEventListener('input', e => {
  const t = e.target;
  if (t.form) { dirtyForm = t.form; if (t.form.classList.contains('careForm')) keepDraft(t.form); if (t.form.id === 'upForm') pages.files.st.form = { month: t.form.querySelector('#upMonth').value, kind: t.form.querySelector('#upKind').value, lv: (t.form.querySelector('input[name=upLv]:checked') || {}).value }; }
  if (t.id === 'dq') { pages.files.st.q = t.value; document.getElementById('fres').innerHTML = fileResults(); return; } // 只換結果，不動輸入框，注音打到一半不會斷
  if (t.id === 'mq' || t.id === 'rq' || t.id === 'eq' || t.id === 'lq' || t.id === 'aq') {
    const st = t.id === 'aq' ? pages.attend.st : t.id === 'mq' ? pages.meetings.st : t.id === 'eq' ? pages.encourage.st : t.id === 'lq' ? pages.logins.st : pages.roster.st; st.q = t.value;
    const pos = t.selectionStart; rerender(); const n = document.getElementById(t.id); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) {} }
  }
});
let picked = [];
const pickedHtml = () => picked.map(x => `<div>📄 ${esc(x.name)}（${fmtSize(x.size)}）</div>`).join('');
const listPicked = () => { const l = document.getElementById('upList'); if (l) l.innerHTML = pickedHtml(); };
function takeFiles(fs) {
  if (pages.files.st && pages.files.st.busy) return toast('正在上傳，等這一批好了再加');
  if (!fs.length) return;
  picked = fs; listPicked();
  const w = document.querySelector('.upwrap'); if (w) w.open = true;
  dirtyForm = document.getElementById('upForm');
}
function showPicked() { const f = document.getElementById('upFile'); if (f) takeFiles([...f.files]); }
// 拖檔案進來：資料頁上放在哪裡都收；其他地方只擋掉，不讓瀏覽器把網站換成那個檔案
const dragFiles = e => !!e.dataTransfer && [...e.dataTransfer.types].includes('Files');
let dragH = 0;
document.addEventListener('dragover', e => {
  if (!dragFiles(e)) return;
  e.preventDefault();
  const d = document.getElementById('drop'); e.dataTransfer.dropEffect = d ? 'copy' : 'none'; if (!d) return;
  const w = document.querySelector('.upwrap'); if (w) w.open = true;
  d.classList.add('over'); clearTimeout(dragH); dragH = setTimeout(() => document.getElementById('drop')?.classList.remove('over'), 400);
});
document.addEventListener('drop', e => {
  if (!dragFiles(e)) return;
  e.preventDefault();
  if (!document.getElementById('drop')) return;
  document.getElementById('drop').classList.remove('over');
  const fs = [...e.dataTransfer.files];
  if (fs.length) { const f = document.getElementById('upFile'); if (f && !pages.files.st.busy) f.value = ''; takeFiles(fs); if (!pages.files.st.busy) toast('已選 ' + fs.length + ' 個檔案，按下面的按鈕就會上傳'); }
});
app.addEventListener('toggle', e => { const el = e.target; if (el.dataset && el.dataset.earea && pages.encourage.st) { const st = pages.encourage.st; st.ao = st.ao || {}; st.ao[el.dataset.earea] = el.open ? 1 : 0; } if (el.dataset && el.dataset.grp && pages.attend.st) pages.attend.st.open[el.dataset.grp] = el.open ? 1 : 0; }, true);
/* 示範版：第一次打開時，替最近已辦過的活動放幾筆範例點名，統整表才看得出樣子 */
if (!LIVE && store.get('recs', null) === null) {
  const seed = [];
  attEvents().filter(ev => ev.d <= today).forEach(ev => evPeople(ev).forEach(({ a, ps }) => ps.forEach(p => { if (p.leader || hash(p.name + ev.t) % 3 === 0) seed.push({ d: ev.ds, ev: ev.t, name: p.name, area: a.name }); })));
  store.set('recs', seed);
}
/* 打勾立刻記錄：先改畫面，再送到試算表（伺服器還沒更新時記在這台手機） */
/* ---------- 點名儲存 ----------
 * 每一場活動有自己的待存清單（attQ：場次ID → 這一場還沒存好的勾），送出和重試都只送那一場的。
 * 同一場一次只送一批，上一批有結果才送下一批；同一個人只留最後一次按的。
 * 收到後台確認才從清單拿掉。還沒存好的會記在這台手機（只記代碼，不記姓名），用同一個帳號登入才會接著存。 */
const CID = (() => { let c = store.get('cid', ''); if (!c) { c = Date.now().toString(36) + Math.random().toString(36).slice(2, 10); store.set('cid', c); } return c; })();
const ATT_WAIT = [2, 5, 10, 20, 40, 60]; // 失敗後隔幾秒再試；都不行就停下來，請人按重試
const attWho = () => auth.me ? auth.me.email : '';
let attSeq = 0, leaving = false;
const nextSeq = () => (attSeq = Math.max(attSeq + 1, Date.now()));
const attOps = () => [...attQ.values()].flatMap(q => [...q.ops.values()].map(o => Object.assign({ q }, o)));
const attPend = () => { let n = 0; attQ.forEach(q => { n += q.ops.size; }); return n; };
const attKnown = new Set();
function savePend() {
  if (!v2()) return;
  const all = store.get('pend', {}), me = attWho(), keep = (all[me] || []).filter(x => !attKnown.has(x.ev.id + '|' + x.id));
  attOps().forEach(o => { attKnown.add(o.q.ev.id + '|' + o.p.id); keep.push({ ev: o.q.ev, id: o.p.id, on: o.on ? 1 : 0, seq: o.seq }); });
  if (keep.length) all[me] = keep; else delete all[me];
  store.set('pend', all);
}
// 登入後：把這個帳號上次沒存好的接回來。隔太久的不自動送，免得蓋掉別人後來改的
function restorePend() {
  if ([...attQ.values()].some(q => q.who !== attWho())) { attQ.clear(); attKnown.clear(); recVer++; }
  if (listOff()) { savePend(); attQ.forEach(q => clearTimeout(q.h)); attQ.clear(); attKnown.clear(); recVer++; return; }
  if (!v2()) return;
  const ppl = new Map(myPeople().map(p => [p.id, p]));
  (store.get('pend', {})[attWho()] || []).forEach(x => {
    const p = ppl.get(x.id), q = attOpen(x.ev); if (q.ops.has(x.id)) return;
    attKnown.add(x.ev.id + '|' + x.id);
    const old = Date.now() - x.seq > 2 * 3600e3;
    q.ops.set(x.id, { p: { id: x.id, name: p ? p.name : '（已不在你的範圍）', area: p ? p.ar0 ?? p.area : '' }, on: !!x.on, seq: x.seq, st: !p || old ? 'fail' : 'wait', err: !p ? '這位夥伴已不在你的範圍' : old ? '上次沒存到，請確認後再按重試' : '' });
    attLater(q, 300);
  });
  recVer++; attShow();
}
function attOpen(ev) {
  let q = attQ.get(ev.id);
  if (!q) attQ.set(ev.id, q = { ev: { id: ev.id, ds: ev.ds, t: ev.t, s: ev.s || '', p: ev.p || '' }, who: attWho(), ops: new Map(), busy: 0, tries: 0, h: 0 });
  return q;
}
const attLater = (q, ms) => { clearTimeout(q.h); q.h = setTimeout(() => attSend(q), ms); };
function setAtt(ev, items) {
  if (!fromServer()) {
    const l = store.get('recs', []);
    items.forEach(({ p, on }) => { const i = l.findIndex(r => recE(r) === ev.id && recP(r) === pk(p)); if (on && i < 0) l.push({ d: ev.ds, ev: ev.t, name: p.name, area: p.ar0 ?? p.area }); if (!on && i >= 0) l.splice(i, 1); });
    store.set('recs', l); recVer++; return rerender();
  }
  const q = attOpen(ev);
  items.forEach(({ p, on }) => q.ops.set(pk(p), { p: { id: p.id || '', name: p.name, area: p.ar0 ?? p.area }, on: !!on, seq: nextSeq(), st: 'wait', err: '' }));
  recVer++; savePend();
  if (!q.busy && !q.tries) attLater(q, 500); // 正在送或正在等重試：排在後面一起送
  rerender(); attShow();
}
async function attSend(q) {
  clearTimeout(q.h); q.h = 0;
  if (q.busy || q.who !== attWho() || !auth.tok || !fromServer()) return;
  const batch = [...q.ops].filter(([, o]) => o.st === 'wait').slice(0, 300).map(([k, o]) => ({ k, p: o.p, on: o.on, seq: o.seq }));
  if (!batch.length) return attShow();
  q.busy = 1; attShow();
  let j = null;
  try { j = await api({ action: 'checkin', eid: q.ev.id, d: q.ev.ds, ev: q.ev.t, cid: CID, items: batch.map(b => ({ pid: b.p.id, name: b.p.name, area: b.p.area, on: b.on, seq: b.seq })) }); } catch (e) {}
  q.busy = 0;
  if (!live() || q.who !== attWho()) return; // 等回應的時候登出或換了帳號：結果不是給現在這個人的
  const mine = f => batch.forEach(b => { const o = q.ops.get(b.k); if (o && o.seq === b.seq) f(b, o); }); // 送出後又按過的不動
  if (j && j.ok && Array.isArray(j.recs)) {
    q.tries = 0;
    const bad = new Set(j.skippedIds || []), badN = j.skippedIds ? null : new Set(j.skippedNames || []), done = [];
    mine((b, o) => { if (bad.has(b.p.id) && b.p.id || badN && badN.has(b.p.name)) { o.st = 'fail'; o.err = '名單上找不到他，或不在你的範圍'; } else { q.ops.delete(b.k); } });
    batch.forEach(b => { if (!(bad.has(b.p.id) && b.p.id || badN && badN.has(b.p.name))) done.push(b); });
    takeRecs(j.recs, j.at);
    // 確認存好的一定要在畫面上（這份回應可能比別場的回應舊，沒被採用）
    const has = new Set(auth.recs.map(r => recE(r) + '\u0001' + recP(r)));
    done.forEach(b => { const k = q.ev.id + '\u0001' + b.k; if (b.on && !has.has(k)) auth.recs.push({ d: q.ev.ds, ev: q.ev.t, s: q.ev.s, p: q.ev.p, eid: q.ev.id, pid: b.p.id, name: b.p.name, area: b.p.area }); if (!b.on && has.has(k)) auth.recs = auth.recs.filter(r => recE(r) + '\u0001' + recP(r) !== k); });
    saveLive({ recs: auth.recs });
  } else {
    const e = j ? String(j.error || '') : 'network';
    const relogin = /bad_token|expired|no_token|not_allowed/.test(e), stop = relogin || /bad_event|no_permission|bad_scope|same_name|同名/.test(e);
    if (stop || q.tries >= ATT_WAIT.length) mine((b, o) => { o.st = 'fail'; o.err = relogin ? '登入過期了：請登出再登入，會接著存' : e === 'network' ? '網路連不上' : e === 'busy' ? '伺服器太忙' : errTxt(e).replace(/^沒存到（(.*)）$/, '$1'); });
    else q.tries++;
    if (stop) q.tries = 0;
  }
  recVer++; savePend();
  if (!q.ops.size) { if (attQ.get(q.ev.id) === q) attQ.delete(q.ev.id); }
  else if ([...q.ops.values()].some(o => o.st === 'wait')) attLater(q, q.tries ? ATT_WAIT[q.tries - 1] * 1000 : 0);
  quietRender(); attShow();
  // 全部存完：跟試算表再對一次
  if (!attPend()) { clearTimeout(attSend.h); attSend.h = setTimeout(() => refreshRecs(true), 1200); }
}
function attRetry() { attQ.forEach(q => { q.tries = 0; q.ops.forEach(o => { if (o.st === 'fail') { o.st = 'wait'; o.err = ''; } }); if (!q.busy) attSend(q); }); attShow(); }
addEventListener('online', () => attQ.forEach(q => { q.tries = 0; q.ops.forEach(o => { if (o.err === '網路連不上') { o.st = 'wait'; o.err = ''; } }); if (!q.busy) attSend(q); }));
addEventListener('beforeunload', e => { if (!leaving && attPend()) { e.preventDefault(); e.returnValue = ''; } });
/* 儲存狀態：點名頁放在活動名稱下面；其他頁有沒存好的才出現在底部 */
function attState() {
  const ops = attOps(), bad = ops.filter(o => o.st === 'fail').length, n = ops.length, slow = [...attQ.values()].some(q => q.tries);
  return bad ? ['r', '🔴', `${bad} 筆儲存失敗，點此重試`, n > bad ? `另有 ${n - bad} 筆還在存` : ''] : n && slow ? ['o', '🟠', '網路不穩，等待重新同步', `還有 ${n} 筆沒存好`] : n ? ['y', '🟡', `正在儲存 ${n} 筆`, ''] : ['g', '🟢', '全部已儲存', ''];
}
function attShow() {
  const inl = document.getElementById('attInline'), n = attPend(), [c, ic, t, sub] = attState();
  const html = `<button type="button" class="attst-m" data-attgo="${c === 'g' ? '' : c === 'y' ? 'list' : 'retry'}"${c === 'g' ? ' disabled' : ''}><span aria-hidden="true">${ic}</span><span><b>${esc(t)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span></button>${n ? '<button type="button" class="attst-l" data-attgo="list">看是誰</button>' : ''}`;
  const paint = el => { el.className = 'attst ' + c + (el.id === 'attFloat' ? ' float' : ''); if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; } };
  if (inl) paint(inl);
  let fl = document.getElementById('attFloat');
  if (inl || !n) { if (fl) fl.remove(); } else { if (!fl) { fl = document.createElement('div'); fl.id = 'attFloat'; fl.setAttribute('role', 'status'); document.body.appendChild(fl); } paint(fl); }
  const dlg = document.getElementById('attDlg'); if (dlg) dlg.outerHTML = attDlgHtml();
}
const attDlgHtml = () => `<div class="dvb" id="attDlg" style="display:block;background:#fff;padding:14px">${attPend() ? [...attQ.values()].filter(q => q.ops.size).map(q => `<div style="margin-bottom:14px"><b>${esc(mdS(q.ev.ds))} ${esc([q.ev.s, q.ev.t].filter(Boolean).join(' '))}</b>${[...q.ops.values()].map(o => `<div class="attrow"><span>${esc(o.p.name)}<small>${esc(o.p.area ? aName(strip(o.p.area)) : '')}</small></span><span>${o.on ? '有到' : '取消'}</span><small style="color:${o.st === 'fail' ? 'var(--r)' : 'var(--mute)'}">${esc(o.st === 'fail' ? o.err : q.tries ? '等待重試' : '儲存中')}</small></div>`).join('')}</div>`).join('') + `<div style="display:grid;grid-template-columns:2fr 1fr;gap:8px"><button class="btn" data-attgo="retry">重新儲存</button><button class="btn ghost" data-attgo="drop">放棄這些</button></div><p class="note" style="margin:10px 0 0">放棄的話，畫面會回到試算表上的樣子。</p>` : '<p style="margin:0;font-weight:700">🟢 全部已儲存</p>'}</div>`;
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-attgo]'); if (!b || !b.dataset.attgo) return;
  const go = b.dataset.attgo;
  if (go === 'retry') return attRetry();
  if (go === 'drop') { if (!confirm(`放棄 ${attPend()} 筆還沒存好的點名？畫面會回到試算表上的樣子。`)) return; attQ.forEach(q => clearTimeout(q.h)); const busy = [...attQ.values()].some(q => q.busy); attQ.clear(); recVer++; savePend(); attShow(); rerender(); return void setTimeout(() => refreshRecs(true), busy ? 3000 : 0); }
  const old = document.getElementById('docView'); if (old) old.remove();
  const v = document.createElement('div'); v.id = 'docView'; v.className = 'docview';
  v.innerHTML = `<div class="dvbox" style="max-width:520px;height:auto"><div class="dvh"><b>還沒存好的點名</b><button class="chip" id="dvClose" style="font-size:14px">關閉</button></div>${attDlgHtml()}</div>`;
  document.body.appendChild(v);
});

/* ---------- 跟試算表同步 ---------- */
let recsAtMs = 0;
const quietRender = () => { if (!(dirtyForm && dirtyForm.isConnected) && !document.getElementById('docView')) rerender(); };
// at 是後台讀出這份資料的時間：比手上這份舊的不要用
function takeRecs(list, at) {
  if (at && auth.recsAt && at < auth.recsAt) return false;
  if (at) auth.recsAt = at;
  const same = JSON.stringify(list) === JSON.stringify(auth.recs);
  if (!same) { auth.recs = list; recVer++; }
  saveLive({ recs: list, at: auth.recsAt });
  return !same;
}
/* 別人打的勾：切換頁面時（最多每 30 秒一次）向試算表拿最新的出席紀錄 */
async function refreshRecs(force) {
  if (listOff() || !fromServer() || !auth.tok || (!force && Date.now() - recsAtMs < 30e3)) return;
  recsAtMs = Date.now();
  const tok = auth.tok, sent = attSeq, pend = attPend();
  try {
    const j = await api({ action: 'recs' });
    if (!j.ok || !Array.isArray(j.recs) || auth.tok !== tok) return;
    if (!j.at && (pend || attPend() || attSeq !== sent)) return; // 舊後台沒有時間可以比，有在點名就不換
    let ch = takeRecs(j.recs, j.at);
    if (j.me && auth.me && j.me.name && j.me.name !== auth.me.name) { auth.me.name = role.name = j.me.name; saveLive({ me: auth.me }); ch = true; }
    if (ch) quietRender();
  } catch (e) {}
}
/* 日曆、座談會、執勤、擔當、關懷紀錄一起換成最新：按「更新」，或切回網站時資料超過 SYNC_MIN 分鐘 */
const SYNC_MIN = 5;
const syncSt = { at: 0, busy: 0, err: '' };
const clock = ms => { const d = new Date(ms), p = n => String(n).padStart(2, '0'); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); };
async function syncAll(force, say) {
  if (!live() || !auth.tok || syncSt.busy || (!force && Date.now() - syncSt.at < SYNC_MIN * 60e3)) return;
  syncSt.busy = 1; syncBar();
  const tok = auth.tok; let j = null, ch = false;
  try { j = await api(v2() ? { action: 'sync', force: !!force } : { action: 'after' }, 60e3); } catch (e) {}
  syncSt.busy = 0;
  if (!live() || auth.tok !== tok) return;
  if (j && j.ok) {
    if ('roster' in j && j.roster !== auth.roster) return signIn(tok, true); // 名單開關變了：整份重拿
    syncSt.at = Date.now(); syncSt.err = '';
    const patch = {}, upd = (k, f, ok) => { if (!j[k] || !ok) return; if (JSON.stringify(j[k]) !== JSON.stringify(auth[f])) { auth[f] = j[k]; ch = true; } patch[k] = j[k]; };
    upd('cal', 'cal', !(j.cal && j.cal.error && calReady())); if (j.cal && j.cal.error) syncSt.err = j.cal.error;
    upd('meetings', 'meet', !(j.meetings && j.meetings.error)); upd('duty', 'duty', !(j.duty && j.duty.error)); upd('evroles', 'evroles', !(j.evroles && j.evroles.error));
    upd('evx', 'evx', true); upd('cares', 'cares', Array.isArray(j.cares));
    if (patch.meetings) applyMeetings(auth.meet);
    saveLive(patch);
    if (Array.isArray(j.recs)) { recsAtMs = Date.now(); if (takeRecs(j.recs, j.at)) ch = true; } else refreshRecs(true);
    if (say) toast(syncSt.err || (auth.cal && auth.cal.stale) ? '日曆讀不到，先顯示舊資料' : '已更新到最新');
  } else { syncSt.err = j ? errTxt(j.error || '') : '網路連不上'; if (say) toast('更新失敗，先顯示舊資料'); }
  if (ch) quietRender(); else syncBar();
}
// 「最後同步時間＋更新」這一條；失敗時講清楚現在看到的是哪個時間的資料
const syncTxt = () => {
  const c = auth.cal || {}, t = c.ts ? clock(c.ts) : c.at || '';
  const bad = c.stale || syncSt.err || (c.error ? c.error : '');
  return `<span${bad ? ' style="color:var(--r);font-weight:700"' : ''}>${syncSt.busy ? '更新中…' : bad ? `更新失敗，${t ? '目前顯示的是 ' + esc(t) + ' 的舊資料' : '目前沒有日曆資料'}` : t ? '最後同步 ' + esc(t) : ''}</span><button type="button" class="chip" data-sync="1"${syncSt.busy ? ' disabled' : ''} style="font-size:13px;min-height:36px;padding:0 12px">更新</button>`;
};
const syncRow = () => live() ? `<div class="syncbar">${syncTxt()}</div>` : '';
function syncBar() { document.querySelectorAll('.syncbar').forEach(el => { el.innerHTML = syncTxt(); }); }
addEventListener('hashchange', () => { if (/^#(attend|attsum|roster|trend|students|report)/.test(location.hash)) refreshRecs(); syncAll(); });
addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { refreshRecs(); syncAll(); attQ.forEach(q => { if (!q.busy && q.tries) attLater(q, 0); }); } });
function attNote(msg) { let el = document.getElementById('attNote'); if (!el) { el = document.createElement('div'); el.id = 'attNote'; el.className = 'attnote'; el.setAttribute('role', 'alert'); document.body.appendChild(el); } el.innerHTML = `<span>${esc(msg)}</span><button type="button" aria-label="關閉">知道了</button>`; el.querySelector('button').onclick = () => el.remove(); }
async function saveRole(k, fd) {
  try {
    const r = await fetch(CFG.apiUrl, { method: 'POST', body: JSON.stringify({ idToken: auth.tok, action: 'meet_role', hq: k.hq, area: k.area, grp: k.grp, mc: fd.mc, relax: fd.relax }) });
    const j = await r.json();
    if (!j.ok) return toast(j.error === 'no_permission' ? '這一場不在你的範圍內' : /token|expired/.test(j.error) ? '登入過期了，請登出再登入一次' : '沒存到（' + j.error + '）');
    const m = meetings.find(x => (x.hq || '') === k.hq && x.area === k.area && x.grp === k.grp);
    if (m) { m.mc = j.mc; m.relax = j.relax; }
    if (auth.meet && auth.meet.list) { const x = auth.meet.list.find(x => (x.hq || '') === k.hq && x.area === k.area && x.grp === k.grp); if (x) { x.mc = j.mc; x.relax = j.relax; } try { const c = JSON.parse(sessionStorage.getItem('zq_live') || 'null'); if (c) { c.data.meetings = auth.meet; sessionStorage.setItem('zq_live', JSON.stringify(c)); } } catch (e) {} }
    toast('已存好・' + k.grp + '組'); rerender();
  } catch (e) { toast('網路不穩，沒存到，請再試一次'); }
}
async function saveEvRole(e, fields) {
  try {
    const r = await fetch(CFG.apiUrl, { method: 'POST', body: JSON.stringify({ idToken: auth.tok, action: 'ev_role', eid: v2() ? e.id : undefined, d: e.ds, ev: e.t, fields }) });
    const j = await r.json();
    if (!j.ok) return toast(j.error === 'no_permission' ? '只有區級，或這個本部的幹部可以填' : /token|expired/.test(j.error) ? '登入過期了，請登出再登入一次' : '沒存到（' + j.error + '）');
    if (j.evroles) { auth.evroles = j.evroles; saveLive({ evroles: j.evroles }); }
    pages.calendar.st.open = ''; toast('已存好'); rerender();
  } catch (e) { toast('網路有問題，沒存到'); }
}
async function docApi(body, ms) {
  const ac = ms ? new AbortController() : null, h = ms ? setTimeout(() => ac.abort(), ms) : 0;
  try {
    const r = await fetch(CFG.apiUrl, Object.assign({ method: 'POST', body: JSON.stringify(Object.assign({ idToken: auth.tok }, body)) }, ac ? { signal: ac.signal } : {}));
    const j = await r.json();
    if (Array.isArray(j.docs)) { auth.docs = j.docs; try { const c = JSON.parse(sessionStorage.getItem('zq_live') || 'null'); if (c) { c.data.docs = j.docs; sessionStorage.setItem('zq_live', JSON.stringify(c)); } } catch (e) {} }
    if (Array.isArray(j.hls)) { auth.hls = j.hls; try { const c = JSON.parse(sessionStorage.getItem('zq_live') || 'null'); if (c) { c.data.hls = j.hls; sessionStorage.setItem('zq_live', JSON.stringify(c)); } } catch (e) {} }
    if (!j.ok && !ms) toast(j.error === 'no_permission' ? '你沒有這份資料的權限' : j.error === 'too_big' ? '檔案太大（上限 15 MB）' : /token|expired/.test(j.error) ? '登入過期了，請登出再登入一次' : '沒成功（' + j.error + '）');
    return j;
  } catch (e) { if (ms) return { ok: false, error: e && e.name === 'AbortError' ? 'timeout' : 'network' }; toast('網路有問題，請再試一次'); return null; } finally { clearTimeout(h); }
}
document.addEventListener('click', e => { const h = e.target.closest && e.target.closest('#docView [data-dhl]'); if (h) return editHl(h.dataset.dhl); if (e.target.id === 'dvClose' || e.target.id === 'docView') { const v = document.getElementById('docView'); if (v) v.remove(); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { const v = document.getElementById('docView'); if (v) v.remove(); } });
const fileB64 = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = no; r.readAsDataURL(f); });
// 沒收到回應不代表沒傳到：重新讀一次清單，看這個檔案是不是其實已經在了（免得重傳變成兩份）
const UP_WAIT = 90e3; // 等後台回應最久 90 秒，檔案每 1 MB 再多 10 秒
async function docLanded(before, f, month) {
  const wait = new Promise(ok => setTimeout(() => ok(null), 45e3));
  try {
    const j = await Promise.race([loginCall(auth.tok), wait]);
    if (!j || !j.ok || !Array.isArray(j.docs)) return false;
    auth.docs = j.docs;
    return j.docs.some(d => !before.has(d.id) && d.size === f.size && d.month === month);
  } catch (e) { return false; }
}
const upWhy = e => e === 'timeout' ? '後台太久沒有回應，請過一分鐘重新整理，清單上沒有再傳一次' : e === 'network' ? '網路有問題' : e === 'no_permission' ? '你沒有上傳的權限' : e === 'too_big' ? '超過 15 MB' : e === 'busy' ? '現在很多人在用，請稍後再試' : e === 'bad_file' ? '讀不到這個檔案' : /token|expired/.test(e) ? '登入過期了，請登出再登入一次' : e;
async function uploadDocs() {
  const st = pages.files.st;
  if (st.busy) return;
  const month = document.getElementById('upMonth').value || thisMonth();
  const kind = document.getElementById('upKind').value;
  const lv = (document.querySelector('input[name=upLv]:checked') || {}).value || '區級以上';
  const files = picked, failed = []; let n = 0, at = 0, t0 = 0;
  // 每秒更新一次秒數，看得出來還在跑
  const show = () => { const s = Math.round((Date.now() - t0) / 1000); st.busy = `上傳中… ${at} / ${files.length}（${s} 秒）${s >= 20 ? '・還在傳，請不要關掉' : ''}`; const b = document.getElementById('upBtn'); if (b) { b.disabled = true; b.textContent = st.busy; } };
  t0 = Date.now(); at = 1; show();
  const tick = setInterval(show, 1000);
  try {
    for (const [i, f] of files.entries()) {
      at = i + 1; t0 = Date.now(); show();
      if (f.size > 15 * 1024 * 1024) { failed.push([f, upWhy('too_big')]); continue; }
      let b64 = '';
      try { b64 = await fileB64(f); } catch (e) {}
      if (!b64) { failed.push([f, f.size ? '讀不到這個檔案' : '檔案是空的，或是資料夾']); continue; }
      const before = new Set((auth.docs || []).map(d => d.id));
      const j = await docApi({ action: 'doc_up', month, kind, lv, name: f.name, mime: f.type || 'application/octet-stream', b64 }, UP_WAIT + f.size / 1048576 * 10e3);
      if (j.ok || /^(timeout|network)$/.test(j.error) && await docLanded(before, f, month)) { n++; continue; }
      failed.push([f, upWhy(j.error)]);
    }
  } finally { clearInterval(tick); st.busy = ''; }
  // 沒傳成功的留在清單裡，修好再按一次就好
  picked = failed.map(x => x[0]); dirtyForm = null; if (!failed.length) st.form = null;
  if (n) { st.q = ''; if (st.m) st.m = month; }
  if (n && st.kd !== '全部') st.kd = kind; // 剛傳好的檔案要看得到
  if (location.hash === '#files') rerender();
  if (failed.length) attNote((n ? '已上傳 ' + n + ' 個，' : '') + '有 ' + failed.length + ' 個沒上傳成功：' + failed.map(([f, w]) => f.name + '（' + w + '）').join('、'));
  else toast('已上傳 ' + n + ' 個檔案');
}
// PDF 用 pdf.js 畫成圖片，手機也能直接看（不靠瀏覽器內建的 PDF 檢視器）
let pdfjsP = null;
const loadPdfjs = () => pdfjsP || (pdfjsP = import('./vendor/pdfjs/pdf.min.mjs').then(m => { m.GlobalWorkerOptions.workerSrc = './vendor/pdfjs/pdf.worker.min.mjs'; return m; }));
async function renderPdf(url, box) {
  try {
    const lib = await loadPdfjs();
    const doc = await lib.getDocument({ url, cMapUrl: './vendor/pdfjs/cmaps/', cMapPacked: true, standardFontDataUrl: './vendor/pdfjs/standard_fonts/' }).promise;
    box.innerHTML = '';
    const w = Math.min(box.clientWidth || 800, 1000) - 16, dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (let i = 1; i <= doc.numPages; i++) {
      if (!box.isConnected) return;
      const page = await doc.getPage(i), vp0 = page.getViewport({ scale: 1 }), sc = w / vp0.width, vp = page.getViewport({ scale: sc * dpr });
      const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; c.style.width = (vp.width / dpr) + 'px'; c.style.height = (vp.height / dpr) + 'px';
      box.appendChild(c);
      await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    }
  } catch (e) { box.innerHTML = '<p style="padding:24px;text-align:center">這份 PDF 沒辦法在這裡顯示，請按「下載」打開。</p>'; }
}
function showDoc(x, id, url, mime, canHl) {
  const old = document.getElementById('docView'); if (old) old.remove();
  const pdf = /pdf/.test(mime) || /\.pdf$/i.test(x.name), img = /^image\//.test(mime);
  const v = document.createElement('div'); v.id = 'docView'; v.className = 'docview';
  v.innerHTML = `<div class="dvbox"><div class="dvh"><b>${esc(x.name)}</b><a class="chip" href="${url}" download="${esc(x.name)}" style="display:flex;align-items:center;font-size:14px">下載</a>${pdf ? `<a class="chip" href="${url}" target="_blank" rel="noopener" style="display:flex;align-items:center;font-size:14px">新分頁開</a>` : ''}${pdf && canHl ? `<button class="chip on" data-dhl="${esc(id)}" style="font-size:14px">整理重點</button>` : ''}<button class="chip" id="dvClose" style="font-size:14px">關閉</button></div>
    <div class="dvb">${pdf ? `<div class="dvpages" id="dvPages"><p style="padding:24px;text-align:center">載入中…</p></div>` : img ? `<img src="${url}" alt="${esc(x.name)}">` : `<p style="padding:24px;text-align:center">這種檔案（Word、PPT 等）手機上不能直接預覽，請按「下載」打開。<br>想讓大家直接看，可以先存成 PDF 再上傳。</p>`}</div></div>`;
  document.body.appendChild(v);
  if (pdf) renderPdf(url, document.getElementById('dvPages'));
}
async function viewDoc(id) {
  const x = (auth.docs || []).find(y => y.id === id); if (!x) return;
  const b = await docBlob(id);
  if (b) showDoc(x, id, b.url, b.mime, auth.docAdmin);
}
async function viewPlanPdf() {
  const b = await docBlob('plan', { action: 'plan_pdf' });
  if (b) showDoc({ name: b.name }, 'plan', b.url, b.mime, false);
}
async function viewSplanPdf(unit) {
  const b = await docBlob('splan-' + unit, { action: 'splan_pdf', unit });
  if (b) showDoc({ name: b.name }, 'splan', b.url, b.mime, false);
}
async function docBlob(id, req) {
  if (blobs[id] && blobs[id].url) return blobs[id];
  toast('讀取中…');
  const j = await docApi(req || { action: 'doc_get', id });
  if (!j || !j.ok) return null;
  const bin = atob(j.b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([u8], { type: j.mime || 'application/octet-stream' }));
  return (blobs[id] = { url, mime: j.mime || '', name: j.name || '' });
}
/* ---------- 傳達重點：從 PDF 讀出文字、分段，區級勾選要公開的段落 ---------- */
// 傳達資料 PDF 文字 → 一段一段（壹、貳…大段，一、二、…小段）
const L1 = /^(?:[壹貳參肆伍陸柒捌玖拾]+|序)、\s*/, L2 = /^[一二三四五六七八九十]+、\s*/;
const MARK = /^(\||（[一二三四五六七八九十]+）|\(\d+\)|\d+[.、．]|[一二三四五六七八九十]+、|[壹貳參肆伍陸柒捌玖拾]+、|[●•◎※★■□◆▲►✓]|序\s)/;
const BRIEF_ALL = /座談會|弘教|擴大目標|廣布目標|年間主要活動|活動主題|活動大綱|御本尊|新會員|實動會員|創價新聞/;
function tidyBrief(lines) {
  const out = [];
  lines.forEach(l => { l = l.trim(); if (!l) return; const p = out[out.length - 1]; if (p !== undefined && !MARK.test(l) && !/[：:。！？」』）)；;|]$/.test(p) && p.length >= 12) out[out.length - 1] = p + (/[A-Za-z0-9]$/.test(p) && /^[A-Za-z0-9]/.test(l) ? ' ' : '') + l; else out.push(l); });
  return out.join('\n');
}
function splitBrief(text) {
  let lines = String(text).split('\n').map(l => l.replace(/\s+/g, ' ').trim());
  // 檔案第一行寫「區級以上」「地區級以上」：整份最多給到那一級看
  const lvLine = lines.find(Boolean) || '', cap = /^區級以上$/.test(lvLine) ? '區級' : /^地區級以上$/.test(lvLine) ? '幹部' : '';
  if (cap) lines = lines.slice(lines.indexOf(lvLine) + 1);
  // 男子部傳達資料的格式：大標題是「1、 青年部…」（沒有壹、貳）。換成大標題，前面的話當「前言」
  const NUM = /^(\d{1,2})、\s*(\S.{0,29})$/;
  if (!lines.some(l => L1.test(l))) {
    const heads = lines.map((l, i) => [l.match(NUM), i]).filter(([m]) => m);
    if (heads.length >= 2 && +heads[0][0][1] === 1) {
      const CN = '壹貳參肆伍陸柒捌玖拾';
      let want = 1;
      heads.forEach(([m, i]) => { if (+m[1] === want && want <= 10) { lines[i] = CN[want - 1] + '、' + m[2]; want++; } });
      const first = heads[0][1];
      if (lines.slice(0, first).some(l => l && !/區長會|傳達資料$/.test(l))) lines.splice(lines.slice(0, first).findIndex(l => l && !/區長會|傳達資料$/.test(l)), 0, '序、前言');
    }
  }
  const pg = l => /^\d{1,3}$/.test(l);
  const lastL1 = lines.reduce((a, l, i) => L1.test(l) ? i : a, -1);
  const secs = []; let s1 = null, cur = null;
  const push = (t, top) => { cur = { top, t, body: [] }; secs.push(cur); };
  lines.forEach((l, i) => {
    if (!l || pg(l)) return;
    if (L1.test(l)) { s1 = l.replace(L1, '').trim(); push('', s1); return; }
    if (i > lastL1 && lastL1 >= 0 && pg(lines[i - 1] || '') && l.length <= 32 && !MARK.test(l) && /^一、/.test(lines[i + 1] || '')) { s1 = l; push('', s1); return; }
    if (!cur) { if (secs.length || !/區長會|傳達/.test(l)) { push('', l.slice(0, 40)); cur.body.push(l); } return; }
    if (L2.test(l)) {
      // 大段剛開始、還沒內容時，就把小段當成第一個
      const t2 = l.replace(L2, '').trim();
      if (!cur.t && !cur.body.length) cur.t = t2;
      else if (cur.t && !/^\s*$/.test(t2) && !/[：:]$/.test(t2) && (lines[i + 1] || '').match(L2) && cur.top === s1 && cur.body.length < 3) cur.body.push(l); // 一行的小項目併進前一段
      else push(t2, s1);
      cur.mk = l.match(L2)[0].trim();
      return;
    }
    cur.body.push(l);
  });
  return secs.map(x => {
    const head = x.t.length > 36 ? x.t.slice(0, 36) + '…' : x.t;
    const title = x.top + (head ? '｜' + head.replace(/[：:]$/, '') : '');
    const body = (x.t.length > 36 ? x.t + '\n' : '') + tidyBrief(x.body);
    const other = /婦人部|壯年部|女子部/.test(head) && !/男子部|四部|青年/.test(head);
    const on = BRIEF_ALL.test(title) && !other;
    const secret = /請勿外傳|勿外流/.test(body);
    const aud = secret || cap === '區級' ? '區級' : on && !cap ? '全體' : '幹部';
    return { t: title.slice(0, 100), c: body.trim(), aud, on: on || !!cap };
  }).filter(x => x.t);
}
// 一頁 PDF → 文字行；表格（Word 轉 PDF 會畫出每格的框）還原成「| 格 | 格 |」，跨列的格子用 ^
async function pageLines(page, OPS) {
  const [tc, ol] = await Promise.all([page.getTextContent(), page.getOperatorList()]);
  // 1) 收集格子框
  let m = [1, 0, 0, 1, 0, 0]; const st = [];
  const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const rects = [];
  ol.fnArray.forEach((f, i) => {
    const a = ol.argsArray[i];
    if (f === OPS.save) st.push(m); else if (f === OPS.restore) m = st.pop() || [1, 0, 0, 1, 0, 0];
    else if (f === OPS.transform) m = mul(m, a);
    else if (f === OPS.constructPath && a && Array.isArray(a[0])) {
      let k = 0;
      a[0].forEach(op => {
        if (op === OPS.rectangle) {
          const [x, y, w, h] = a[1].slice(k, k + 4); k += 4;
          const x1 = m[0] * x + m[4], y1 = m[3] * y + m[5], x2 = m[0] * (x + w) + m[4], y2 = m[3] * (y + h) + m[5];
          const r = { x1: Math.min(x1, x2), x2: Math.max(x1, x2), y1: Math.min(y1, y2), y2: Math.max(y1, y2) };
          if (r.x2 - r.x1 > 8 && r.y2 - r.y1 > 8 && r.x2 - r.x1 < 500) rects.push(r);
        } else k += ({ [OPS.moveTo]: 2, [OPS.lineTo]: 2, [OPS.curveTo]: 6, [OPS.curveTo2]: 4, [OPS.curveTo3]: 4 }[op] || 0);
      });
    }
  });
  const key = r => [r.x1, r.y1, r.x2, r.y2].map(v => Math.round(v)).join(',');
  const cells = [...new Map(rects.map(r => [key(r), r])).values()];
  // 2) 相鄰的格子併成一張表
  const par = cells.map((_, i) => i), find = i => par[i] === i ? i : (par[i] = find(par[i]));
  const near = (a, b) => a.x1 <= b.x2 + 2 && b.x1 <= a.x2 + 2 && a.y1 <= b.y2 + 2 && b.y1 <= a.y2 + 2;
  for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) if (near(cells[i], cells[j])) par[find(i)] = find(j);
  const groups = {}; cells.forEach((c, i) => (groups[find(i)] = groups[find(i)] || []).push(c));
  const items = tc.items.filter(it => it.str !== undefined).map(it => ({ s: it.str, eol: it.hasEOL, x: it.transform[4], y: it.transform[5], w: it.width, h: it.height || Math.abs(it.transform[3]) }));
  const tables = [];
  Object.values(groups).forEach(cs => {
    if (cs.length < 4) return;
    const edges = vs => { const o = []; vs.sort((a, b) => a - b).forEach(v => { if (!o.length || v - o[o.length - 1] > 2) o.push(v); }); return o; };
    const xs = edges(cs.flatMap(c => [c.x1, c.x2])), ys = edges(cs.flatMap(c => [c.y1, c.y2])).reverse();
    const ix = v => xs.findIndex(e => Math.abs(e - v) <= 2), iy = v => ys.findIndex(e => Math.abs(e - v) <= 2);
    const nr = ys.length - 1, nc = xs.length - 1;
    if (nr < 2 || nc < 2) return;
    // 每格（去掉重疊的大框，只留最小的）
    const box = cs.map(c => ({ c, r0: iy(c.y2), r1: iy(c.y1), c0: ix(c.x1), c1: ix(c.x2), txt: [] })).filter(b => b.r1 > b.r0 && b.c1 > b.c0);
    const T = { x1: xs[0], x2: xs[nc], y1: ys[nr], y2: ys[0], box, nr, nc, at: -1 };
    tables.push(T);
  });
  // 3) 文字放進格子
  const inT = (T, px, py) => px >= T.x1 - 1 && px <= T.x2 + 1 && py >= T.y1 - 1 && py <= T.y2 + 1;
  const out = []; let line = '';
  const flush = () => { out.push(line); line = ''; };
  items.forEach((it, n) => {
    const px = it.x + it.w / 2, py = it.y + it.h * 0.35;
    const T = it.s.trim() ? tables.find(t => inT(t, px, py)) : null;
    if (T) {
      const b = T.box.filter(b => px >= b.c.x1 - 1 && px <= b.c.x2 + 1 && py >= b.c.y1 - 1 && py <= b.c.y2 + 1).sort((a, b) => (a.c.x2 - a.c.x1) * (a.c.y2 - a.c.y1) - (b.c.x2 - b.c.x1) * (b.c.y2 - b.c.y1))[0];
      if (b) { b.txt.push(it); if (T.at < 0) { if (line.trim()) flush(); T.at = out.length; out.push(null); } return; }
    }
    if (it.eol) { line += it.s; flush(); } else line += it.s;
  });
  if (line) flush();
  tables.forEach(T => {
    if (T.at < 0) return;
    const grid = Array.from({ length: T.nr }, () => Array(T.nc).fill(null));
    // 小格子優先，覆蓋到的位置填文字；被合併的位置填 ^（上面）或 <（左邊）
    T.box.sort((a, b) => (a.r1 - a.r0) * (a.c1 - a.c0) - (b.r1 - b.r0) * (b.c1 - b.c0)).forEach(b => {
      if (grid[b.r0][b.c0] !== null) return;
      const lines = []; let cur = null;
      b.txt.sort((p, q) => (q.y - p.y) > 3 ? 1 : (p.y - q.y) > 3 ? -1 : p.x - q.x).forEach(t => { if (cur && Math.abs(cur.y - t.y) <= 3) { cur.s += t.s; cur.r = Math.max(cur.r, t.x + t.w); } else { cur = { y: t.y, s: t.s, r: t.x + t.w, fs: t.h || 10 }; lines.push(cur); } });
      // 上一行寫到格子右邊才是自動換行，接起來；沒寫滿就是原本的換行
      const txt = lines.filter(l => l.s.trim()).reduce((acc, l, i, a) => { const s = l.s.trim(), p = a[i - 1]; if (!acc.length || /^(\d+[.、．]|\(\d+\)|（[一二三四五六七八九十]+）|議題)/.test(s) || (p && b.c.x2 - p.r > p.fs * 0.9) || /\d$/.test(acc[acc.length - 1]) && /^\d/.test(s)) acc.push(s); else acc[acc.length - 1] += s; return acc; }, []).join('<br>').replace(/\|/g, '｜');
      for (let r = b.r0; r < b.r1; r++) for (let c = b.c0; c < b.c1; c++) if (grid[r][c] === null) grid[r][c] = r === b.r0 && c === b.c0 ? txt : r > b.r0 ? '^' : '<';
    });
    // 整列都空的（框線多出來的細列）拿掉
    const rows = grid.map(r => r.map(v => v === null ? '' : v)).filter(r => r.some(v => v && v !== '^' && v !== '<'));
    // 格子太亂（大多是空的或合併的）就不當表格，直接列出文字
    const all = rows.flat(), real = all.filter(v => v && v !== '^' && v !== '<');
    if (real.length < all.length * 0.45) { out[T.at] = real.map(v => v.replace(/<br>/g, '\n')).join('\n'); return; }
    out[T.at] = '\n' + rows.map(r => '| ' + r.join(' | ') + ' |').join('\n') + '\n';
  });
  return out.filter(l => l !== null).join('\n');
}
async function pdfText(url) {
  const lib = await loadPdfjs();
  const doc = await lib.getDocument({ url, cMapUrl: './vendor/pdfjs/cmaps/', cMapPacked: true, standardFontDataUrl: './vendor/pdfjs/standard_fonts/' }).promise;
  let t = '';
  for (let i = 1; i <= doc.numPages; i++) t += await pageLines(await doc.getPage(i), lib.OPS) + '\n';
  return t;
}
const HL_AUD = [['全體', '所有登入的人'], ['幹部', '地區級以上幹部'], ['區級', '只有區級']];
async function editHl(id) {
  const x = (auth.docs || []).find(y => y.id === id); if (!x) return;
  const b = await docBlob(id); if (!b) return;
  toast('正在讀 PDF 裡的文字…');
  let fresh = [];
  try { fresh = splitBrief(await pdfText(b.url)); } catch (e) { return toast('這份 PDF 讀不出文字（可能是掃描圖片）'); }
  const old = (auth.hls || []).filter(h => h.doc === id).map(h => ({ t: h.t, c: h.c, aud: h.aud, s: h.s, k: h.k, on: true }));
  // 已發布過：照 PDF 的順序，勾選和給誰看沿用；舊內容沒有表格、新讀到有表格時改用新的
  const hasTb = c => /^\s*\|.*\|\s*$/m.test(c);
  const items = old.length ? fresh.map(f => { const o = old.find(x => x.t === f.t); return o ? Object.assign({}, o, { c: hasTb(f.c) && !hasTb(o.c) ? f.c : o.c }) : Object.assign(f, { on: false }); }).concat(old.filter(o => !fresh.some(f => f.t === o.t))) : fresh;
  if (!items.length) return toast('這份 PDF 讀不出文字（可能是掃描圖片）');
  const dv = document.getElementById('docView'); if (dv) dv.remove();
  const v = document.createElement('div'); v.id = 'docView'; v.className = 'docview';
  let top = '';
  v.innerHTML = `<div class="dvbox"><div class="dvh"><b>整理重點・${esc(x.name)}</b><button class="chip on" id="hlSave" style="font-size:14px">發布</button><button class="chip" id="dvClose" style="font-size:14px">關閉</button></div>
    <div class="dvb" style="display:block;background:#fff"><div class="hled">
    <p class="hlhint">網站已經把 PDF 分成 ${items.length} 段，${old.length ? '打勾的是已經發布的。' : '先幫你勾好座談會、廣布目標、年間活動這類大家都要知道的。'}勾選要公開的段落、選給誰看，內容可以直接改，最後按右上角「發布」。登入的人就會在首頁和資料頁看到。</p>
    ${items.map((it, i) => { const g = (it.t.split('｜')[0]); const h = g !== top ? `<h3>${esc(g)}</h3>` : ''; top = g; return h + `<div class="hlit ${it.on ? 'on' : ''}" data-i="${i}"><label class="hlck"><input type="checkbox" ${it.on ? 'checked' : ''}><span>${esc(it.t.split('｜').slice(1).join('｜') || it.t)}</span></label>
      <div class="hlrow"><select aria-label="給誰看">${HL_AUD.map(([k, d]) => `<option value="${k}" ${it.aud === k ? 'selected' : ''}>給${k}看（${d}）</option>`).join('')}</select><select class="hlk" aria-label="主題">${HL_TOPIC.map(k => `<option ${(it.k || topicOf(it)) === k ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
      <label class="hls">一句重點（不用點開就看得到，自動抓的請確認）<input class="hlsum" value="${esc(it.s || autoSum(it.c))}" maxlength="120"></label>
      <details><summary>看內容／修改（${it.c.length} 字）</summary><input class="hlt" value="${esc(it.t)}" aria-label="標題"><textarea class="hlc" rows="8" aria-label="內容">${esc(it.c)}</textarea></details></div>`; }).join('')}
    </div></div></div>`;
  document.body.appendChild(v);
  v.addEventListener('change', e => { const it = e.target.closest('.hlit'); if (it && e.target.type === 'checkbox') it.classList.toggle('on', e.target.checked); });
  v.querySelector('#hlSave').addEventListener('click', async ev => {
    const out = [...v.querySelectorAll('.hlit')].filter(el => el.querySelector('input[type=checkbox]').checked).map(el => ({ t: el.querySelector('.hlt').value.trim(), c: el.querySelector('.hlc').value.trim(), aud: el.querySelector('select').value, s: el.querySelector('.hlsum').value.trim(), k: el.querySelector('.hlk').value })).filter(o => o.t);
    if (!out.length && !confirm('一段都沒勾，要把這份的重點全部撤下嗎？')) return;
    ev.target.disabled = true; ev.target.textContent = '發布中…';
    const j = await docApi({ action: 'hl_save', doc: id, month: x.month, src: x.name, items: out });
    if (j && j.ok) { v.remove(); toast(out.length ? '已發布 ' + out.length + ' 段重點' : '已撤下'); rerender(); } else { ev.target.disabled = false; ev.target.textContent = '發布'; }
  });
}
// 內容：一般文字一行一行；連續「| 格 | 格 |」的行畫成表格（^ 跟上面合併、< 跟左邊合併）
const hlMark = h => /男子部/.test(h) ? `<mark>${h}</mark>` : h;
function hlTable(rows) {
  const g = rows.map(l => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(v => v.trim()));
  const nc = Math.max(...g.map(r => r.length)); g.forEach(r => { while (r.length < nc) r.push(''); });
  const cell = v => hlMark(esc(v).replace(/&lt;br&gt;/g, '<br>'));
  return '<div class="hltw"><table class="hltb">' + g.map((r, i) => '<tr>' + r.map((v, j) => {
    if (v === '^' || v === '<') return '';
    let rs = 1, cs = 1; while (r[j + cs] === '<') cs++; while (g[i + rs] && g[i + rs][j] === '^') rs++;
    const tg = i === 0 ? 'th' : 'td';
    return `<${tg}${rs > 1 ? ` rowspan="${rs}"` : ''}${cs > 1 ? ` colspan="${cs}"` : ''}>${cell(v)}</${tg}>`;
  }).join('') + '</tr>').join('') + '</table></div>';
}
function hlBody(c) {
  const out = [], tb = [];
  const end = () => { if (tb.length) { out.push(hlTable(tb)); tb.length = 0; } };
  String(c).split('\n').forEach(l => { if (/^\s*\|.*\|\s*$/.test(l)) tb.push(l); else { end(); out.push(hlMark(esc(l)) + '<br>'); } });
  end();
  return out.join('');
}
const HL_TOPIC = ['座談會', '廣布目標', '活動日程', '其他'];
const HL_TC = { '座談會': ['#1F4AA8', '#E8EEFB'], '廣布目標': ['#D7263D', '#FDECEE'], '活動日程': ['#8A6500', '#FFF4D1'], '其他': ['#475467', '#F2F4F7'] };
function topicOf(h) {
  const x = (h.t || '') + ' ' + String(h.c || '').slice(0, 200);
  if (/座談/.test(h.t) || /座談會/.test(x) && !/目標/.test(h.t)) return '座談會';
  if (/目標|廣布|弘教|資料卡|御本尊|My創新|實動|聖教|簽卡/.test(x)) return '廣布目標';
  if (/日程|行事|年間|活動|會議|研修|總會|大會|\d{1,2}\s*[\/月]\s*\d{1,2}/.test(x)) return '活動日程';
  return '其他';
}
// 一句重點：沒填就從內容抓第一句（跳過表格和很短的行）
function autoSum(c) {
  const l = String(c || '').split('\n').map(v => v.trim()).filter(v => v && !/^\|/.test(v) && v.replace(/[\s\d.、()（）一二三四五六七八九十]/g, '').length >= 6)[0] || '';
  const t = l.replace(/^([（(]?[一二三四五六七八九十\d]+[）)、.．]\s*)+/, '');
  const m = t.match(/^.{8,60}?[。；;！]/);
  return (m ? m[0].replace(/[。；;]$/, '') : t.length > 60 ? t.slice(0, 58) + '…' : t);
}
const bigNum = h => h.replace(/(\d{1,2}\s*\/\s*\d{1,2}(?:\s*[（(][一二三四五六日][)）])?|\d{1,2}\s*月\s*\d{1,2}\s*日|\d+(?:[.,]\d+)?\s*(?:%|人|名|場|戶|位|件|份))/g, '<b class="hlnum">$1</b>');
const hlSum = h => h.s || autoSum(h.c);
function todosOf(m) { return (auth.hls || []).filter(h => h.doc === 'todo:' + m); }
function hlCards(max, pickM, kd) {
  if (!live()) return '';
  const byKd = kd && kd !== '全部', all = (auth.hls || []).filter(h => !byKd || hlKind(h) === kd);
  const admin = !!auth.docAdmin;
  const months = [...new Set(all.map(h => h.month))].sort().reverse();
  if (!months.length && (!admin || byKd) || pickM && !admin && !months.includes(pickM)) return '';
  const m = pickM || months[0] || thisMonth();
  const list = all.filter(h => h.month === m && !/^todo:/.test(h.doc)), todo = todosOf(m);
  if (byKd && !list.length) return '';
  const card = h => { const k = h.k || topicOf(h), [c, bg] = HL_TC[k]; return `<details class="card hlcard" style="border-left:6px solid ${c}"><summary><span class="hltop"><span class="tag" style="background:${bg};color:${c}">${k}</span>${h.aud !== '全體' ? `<span class="tag ${h.aud === '區級' ? 'r' : 'b'}">${esc(h.aud)}</span>` : ''}<small>${esc(h.t.includes('｜') ? h.t.split('｜')[0] : '')}</small></span><b>${esc(h.t.split('｜').pop())}</b><span class="hlone">${bigNum(esc(hlSum(h)))}</span><span class="hlmore">看細節</span></summary><div class="hlbody">${hlBody(h.c)}</div><small class="hlsrc">出處：${esc(h.src)}</small></details>`; };
  const todoBox = byKd ? '' : todo.length || admin && !max ? `<div class="todo"><div class="todoh"><b>${(+m.slice(5))}月要做的事</b>${admin && !max ? `<button class="chip" id="todoEdit" data-m="${m}" style="font-size:13px;min-height:34px;padding:0 12px">${todo.length ? '修改' : '＋ 寫這個月要做的事'}</button>` : ''}</div>${todo.length ? `<ol>${todo.map(h => `<li>${bigNum(esc(h.t))}${h.aud !== '全體' ? ` <span class="tag ${h.aud === '區級' ? 'r' : 'b'}" style="font-size:11px">${esc(h.aud)}</span>` : ''}</li>`).join('')}</ol>` : '<p style="margin:6px 0 0;font-size:13px;color:var(--mute)">還沒寫。寫三到五條，每條一句：日期、誰、做什麼。</p>'}</div>` : '';
  if (max) {
    if (!list.length && !todo.length) return '';
    return `<section class="sec"><div class="sechead"><h2>${esc(m.replace('-', '.'))} 傳達重點</h2><a href="#files" style="font-size:14px;font-weight:700">全部 ${list.length} 則 →</a></div>${todoBox}<div class="hlcards">${list.slice(0, todo.length ? 2 : max).map(card).join('')}</div></section>`;
  }
  const groups = HL_TOPIC.map(k => [k, list.filter(h => (h.k || topicOf(h)) === k)]).filter(g => g[1].length);
  return `<section class="sec"><div class="sechead"><h2>${esc(m.replace('-', '.'))} 傳達重點</h2></div>
   ${todoBox}
   ${groups.map(([k, l]) => `<h3 class="hlgh" style="color:${HL_TC[k][0]}">${k}<small>${l.length}</small></h3><div class="hlcards">${l.map(card).join('')}</div>`).join('') || (admin ? '<p style="font-size:14px;color:var(--mute)">這個月還沒整理重點：上傳 PDF 後按「整理重點」。</p>' : '')}
   ${list.length ? '<p style="font-size:12px;color:var(--mute);margin:8px 2px 0">點卡片看原文和表格。黃底是提到男子部的句子。</p>' : ''}</section>`;
}
// 這個月要做的事：每行一條；自動從重點裡抓有日期、提到男子部的句子當草稿
async function editTodo(m) {
  const cur = todosOf(m);
  const guess = () => { const out = []; (auth.hls || []).filter(h => h.month === m && !/^todo:/.test(h.doc)).forEach(h => String(h.c).split('\n').forEach(l => { l = l.trim().replace(/^([（(]?[一二三四五六七八九十\d]+[）)、.．]\s*)+/, ''); if (!/^\|/.test(l) && l.length >= 8 && l.length <= 70 && /\d{1,2}\s*[\/月]\s*\d{1,2}/.test(l) && /男子部|青年|組長|地區/.test(l)) out.push(l); })); return [...new Set(out)].slice(0, 5); };
  const lines = a => cur.filter(h => h.aud === a).map(h => h.t).join('\n');
  const v = document.createElement('div'); v.id = 'docView'; v.className = 'docview';
  v.innerHTML = `<div class="dvbox" style="max-width:560px;height:auto"><div class="dvh"><b>${(+m.slice(5))}月要做的事</b><button class="chip on" id="tdSave" style="font-size:14px">發布</button><button class="chip" id="dvClose" style="font-size:14px">關閉</button></div>
   <div class="dvb" style="display:block;background:#fff;padding:14px"><p class="hlhint">一行一條，三到五條最好。寫清楚日期、誰要做、做什麼，例如「1/17 那週座談會，組長先確認擔當」。${cur.length ? '' : '下面是網站從重點裡抓的草稿，不一定準，請改過再發布。'}</p>
   <label class="hls">給全體看<textarea id="tdAll" rows="6">${esc(cur.length ? lines('全體') : guess().join('\n'))}</textarea></label>
   <label class="hls" style="margin-top:10px">只給幹部看（可以空著）<textarea id="tdLead" rows="3">${esc(lines('幹部'))}</textarea></label></div></div>`;
  document.body.appendChild(v);
  v.querySelector('#tdSave').onclick = async ev => {
    const pick = (id, aud) => v.querySelector(id).value.split('\n').map(x => x.trim()).filter(Boolean).map(t => ({ t: t.slice(0, 100), c: '', aud }));
    const items = [...pick('#tdAll', '全體'), ...pick('#tdLead', '幹部')].slice(0, 12);
    ev.target.disabled = true; ev.target.textContent = '發布中…';
    const j = await docApi({ action: 'hl_save', doc: 'todo:' + m, month: m, src: '這個月要做的事', items });
    if (j && j.ok) { v.remove(); toast(items.length ? '已發布' : '已清空'); rerender(); } else { ev.target.disabled = false; ev.target.textContent = '發布'; }
  };
}
async function careApi(body, okMsg, onOk) {
  try {
    const r = await fetch(CFG.apiUrl, { method: 'POST', body: JSON.stringify(Object.assign({ idToken: auth.tok }, body)) });
    const j = await r.json();
    if (Array.isArray(j.cares)) { auth.cares = j.cares; saveLive({ cares: j.cares }); }
    if (!j.ok) { toast(j.error === 'no_permission' ? '你的範圍沒有這個人，或這筆不是你的' : j.error === 'changed' ? '紀錄剛被更新，已重新整理' : /token|expired/.test(j.error) ? '登入過期了，請登出再登入一次' : '沒存到（' + j.error + '）'); return rerender(); }
    if (onOk) onOk(); toast(okMsg); rerender();
  } catch (e) { toast('網路有問題，沒存到'); }
}
async function saveDuty(was, fields, del) {
  try {
    const r = await fetch(CFG.apiUrl, { method: 'POST', body: JSON.stringify({ idToken: auth.tok, action: 'duty_save', row: was && was.row || 0, was: was && was.row ? { d: was.d, ev: was.ev, rev: was.rev } : null, fields, del: !!del }) });
    const j = await r.json();
    if (j.duty && !j.duty.error) { auth.duty = j.duty; saveLive({ duty: j.duty }); } // 暫存也要換，重新整理才不會跳回舊的
    if (!j.ok) { toast(j.error === 'changed' ? '這一場剛被別人改過，沒有蓋掉他的。已換成最新的，請再改一次' : j.error === 'no_permission' ? '只有區級或這場的負責人可以修改' : /token|expired/.test(j.error) ? '登入過期了，請登出再登入一次' : '沒存到（' + j.error + '）'); pages.sokaban.st.edit = null; return rerender(); }
    pages.sokaban.st.edit = null; toast(del ? '已刪除' : '已存進試算表'); rerender();
  } catch (e) { toast('網路不穩，沒存到，請再試一次'); }
}
// 自己建一場活動：後台給它一個場次ID，範圍內的幹部都看得到同一場。日曆上已經有同名（時間也沒衝突）的就直接用那一場
async function newEv(d, t, s) {
  const open = id => { pages.attend.st.ev = id; pages.attend.st.open = {}; pages.attend.st.q = ''; render(); scrollTo(0, 0); };
  const same = attEvents().filter(e => e.ds === d && evN(e.t) === evN(t) && !e.q && !String(e.id).startsWith('L|') && (!s || e.s === s));
  if (same.length === 1) return open(same[0].key);
  if (same.length > 1) return toast('這一天已經有兩場同名的，請在列表選有寫時間的那一場');
  const l = store.get('myEvs', []);
  if (!v2()) { if (!l.some(x => x.d === d && x.ev === t)) l.push({ d, ev: t }); store.set('myEvs', l); return open(d + '|' + evN(t)); }
  try {
    const j = await api({ action: 'ev_add', d, ev: t, s });
    if (!j.ok) return toast(errTxt(j.error));
    auth.evx = j.evx; saveLive({ evx: j.evx }); store.set('myEvs', l.filter(x => !(x.d === d && evN(x.ev) === evN(t)))); open(j.eid);
  } catch (e) { toast('網路有問題，沒建成，請再試一次'); }
}
app.addEventListener('submit', e => {
  if (e.target.id === 'applyForm') { e.preventDefault(); return sendApply(Object.fromEntries(new FormData(e.target))); }
  if (e.target.classList && e.target.classList.contains('apForm')) { e.preventDefault(); return decideApp(e.target, true); }
  if (e.target.classList && e.target.classList.contains('roleForm')) {
    e.preventDefault();
    const f = e.target, fd = Object.fromEntries(new FormData(f));
    return saveRole({ hq: f.dataset.hq, area: f.dataset.area, grp: f.dataset.grp }, fd);
  }
  if (e.target.classList && e.target.classList.contains('evRoleForm')) {
    e.preventDefault();
    const ev = calEvs().find(x => x.id === e.target.dataset.key); if (!ev) return toast('這場活動剛改過，請重新打開');
    // 只送有改的格子：兩個人同時填不同格，不會互相蓋掉
    const f = {}; [...e.target.querySelectorAll('input[name]')].forEach(i => { if (i.value !== i.defaultValue) f[i.name] = i.value; });
    if (!Object.keys(f).length) { pages.calendar.st.open = ''; return rerender(); }
    return saveEvRole(ev, f);
  }
  if (e.target.classList && e.target.classList.contains('remForm')) {
    e.preventDefault();
    const f = e.target, fd = Object.fromEntries(new FormData(f)), c = remOf(f.dataset.k), st = pages.encourage.st; dirtyForm = null;
    if (!c) { st.rem = null; toast('這個約定已經有人處理了'); return rerender(); }
    return careApi({ action: 'care_rem', act: f.dataset.act, rid: f.dataset.k, name: c.name, pid: c.pid, next: fd.next, to: fd.to }, f.dataset.act === 'move' ? '已改到 ' + mdS(fd.next) : '已交接', () => { st.rem = null; });
  }
  if (e.target.classList && e.target.classList.contains('ckForm')) {
    e.preventDefault();
    const x = pages.check.st.d.items[+e.target.dataset.i], fd = Object.fromEntries(new FormData(e.target));
    if (!fd.pid && !fd.eid) return toast('請先選一個');
    dirtyForm = null; e.target.querySelector('button').disabled = true;
    return checkApi({ action: 'check_fix', tab: x.tab, row: x.row, d: x.d, name: x.name, pid: fd.pid, eid: fd.eid });
  }
  if (e.target.classList && e.target.classList.contains('careForm')) {
    e.preventDefault();
    const f = e.target, fd = Object.fromEntries(new FormData(f));
    if (!fd.text.trim() && !confirm('沒寫內容，只記下有' + fd.kind + '？')) return;
    const btn = f.querySelector('button[type=submit]'); btn.disabled = true; keepDraft(f);
    const done = [...f.querySelectorAll('input[name=done]:checked')].map(x => x.value);
    return careApi({ action: 'care_add', pid: f.dataset.pid, done, name: f.dataset.name, area: f.dataset.area, kind: fd.kind, d: fd.d, text: fd.text, next: fd.next || '', g1: (fd.g1 || '').trim(), g2: (fd.g2 || '').trim() }, fd.next ? '紀錄已存好，' + mdS(fd.next) + ' 會提醒你' : '紀錄已存好', () => { setDraft(draftKey(f.dataset.pk)); pages.encourage.st.open = ''; }).then(() => { btn.disabled = false; });
  }
  if (e.target.id === 'dutyForm') {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    if (!fd.d || !fd.ev.trim()) return toast('日期和活動一定要填');
    return saveDuty(pages.sokaban.st.edit, fd);
  }
  if (e.target.id === 'addEv') {
    e.preventDefault();
    const d = document.getElementById('evD').value, t = document.getElementById('evT').value.trim();
    if (!d || !t) return toast('填上日期和活動名稱');
    if (parseD(d) < addD(today, -MY_EV_DAYS)) return toast('只能補半年內的活動，請檢查日期');
    return newEv(d, t, document.getElementById('evS').value);
  }
  if (e.target.id !== 'upForm') return;
  e.preventDefault();
  if (!picked.length) return toast('先選要上傳的檔案');
  if (liveDocs()) return uploadDocs();
  const month = document.getElementById('upMonth').value || thisMonth();
  const kind = document.getElementById('upKind').value;
  const lv = (document.querySelector('input[name=upLv]:checked') || {}).value || '區級以上';
  const docs = store.get('docs', []);
  picked.forEach(f => { const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); blobs[id] = URL.createObjectURL(f); docs.push({ id, name: f.name, size: f.size, month, kind, lv, at: Date.now() }); });
  store.set('docs', docs); toast('已加入 ' + picked.length + ' 個檔案（試作版，只有這台裝置看得到）'); picked = []; rerender();
});
render();
}

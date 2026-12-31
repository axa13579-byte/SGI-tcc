/**
 * 台中中區男子部網站：名單後端（Google Apps Script）
 *
 * 放在「名單試算表」裡：擴充功能 → Apps Script，把這整份貼上。
 * 網站送來 Google 登入的身分證明，這裡確認是誰、查「登入名單」分頁，
 * 只回傳他職務範圍內的人。真實名單只存在你的試算表，不會進 GitHub。
 *
 * 試算表要有三個分頁（第一次可執行 setup() 自動建立）：
 *   登入名單：Gmail｜姓名｜職務｜範圍（全區／本部／支部／地區）｜本部｜支部｜地區｜最後登入｜登入次數
 *             只填 Gmail 和姓名也可以：其他欄位會照「名單」裡同名的人自動帶入，
 *             範圍依他有填到哪一層決定（有地區→地區，有支部→支部，有本部→本部，都沒有→全區）。
 *             最後登入、登入次數由程式自動填，空白代表這個人還沒登入成功過。
 *   名單：    姓名｜職務｜本部｜支部｜地區｜組｜人才單位｜電話｜年齡（可多出其他欄，例如學生部別）
 *   出席：    姓名｜地區｜月份（2026-11）｜出席次數      ← 學會系統匯出的月統計，可以先空著
 *   出席紀錄：日期｜活動｜姓名｜本部｜支部｜地區｜登記人｜登記時間
 *             ← 網站上每場活動打勾就會自動寫進來，一人一場一列；取消打勾會刪掉那一列
 *
 * 程式自己管理的分頁（不要手動改 ID 欄）：
 *   人員識別碼：每位夥伴一個固定的人員ID，換組、換地區、改名、名單重新匯入都不變（有會員編號就用會員編號認人）
 *   場次：      每場活動一個固定的場次ID，改名、改地點、改時間都不變；「指定本部」欄可以手動填，蓋過自動判斷
 */

// 把 Google Cloud 建立的「OAuth 用戶端 ID」貼在這裡（結尾是 .apps.googleusercontent.com）
const CLIENT_ID = '732779929108-8fcsrm8g8agacrtf28e62q4bk3k90978.apps.googleusercontent.com';
const TZ = 'Asia/Taipei';

function doGet() {
  return json_({ ok: true, msg: '名單後端運作中' });
}

function doPost(e) {
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    return json_(handle_(req));
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}

function handle_(req) {
  const t0 = Date.now();
  if (req.action === 'public_cal') return publicCal_();
  const who = verifyToken_(req.idToken), email = who.email;
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const users = readTab_(ss, '登入名單');
  const idx = findUser_(users, email);
  if (idx < 0) {
    if (req.action === 'apply' && !/^s1\./.test(req.idToken)) return applySave_(ss, email, req);
    logDenied_(ss, email);
    return { ok: false, error: 'not_allowed', email: email, applied: appStatus_(ss, email) };
  }
  const u = users[idx];
  const rows = readTab_(ss, '名單');

  const R = roster_(ss, rows);
  const got = meOf_(u, email, who.name, rows);
  if (got.error) return { ok: false, error: got.error, email: email };
  const me = got.me, inScope = scopeFn_(me), px = pindex_(R);
  const mine = me.listedName ? who_(px, { name: me.listedName, hq: me.hq, br: me.br, area: me.area }).p : null;
  me.pid = mine ? mine.id : '';

  // 名單開關關著：名單、點名、關懷、登入申請、擔當和執勤的填寫都不處理，也不回傳
  const on = rosterOn_();
  if (!on && /^(checkin|recs|care_add|care_rem|care_to|care_del|check|check_fix|ids_fill|admin_logins|app_ok|app_no|duty_save|meet_role|ev_role)$/.test(req.action || '')) return { ok: false, error: 'roster_off', roster: false };
  if (req.action === 'checkin') return checkin_(ss, req, me, px, inScope);
  if (req.action === 'recs') { const at = Date.now(); return { ok: true, me: me, at: at, recs: readRecs_(ss, inScope, px) }; }
  if (req.action === 'ev_add') return evAdd_(ss, req, me, inScope);
  if (req.action === 'duty_save') return dutySave_(ss, req, me);
  if (req.action === 'meet_role') return meetRole_(ss, req, me, inScope);
  if (req.action === 'ev_role') return evRoleSave_(ss, req, me);
  // 關懷紀錄只給幹部（職務不是部員／會員，或區級），而且看不到寫自己的紀錄
  const careLead = me.scope === '全區' || (!!me.role && !/部員|會員/.test(me.role));
  const careScope = c => careLead && inScope(c) && !(me.pid && c.pid ? c.pid === me.pid : me.listedName && c.name === me.listedName);
  if (req.action === 'sync') return syncAll_(ss, req, me, inScope, px, careLead && on ? careScope : null, on);
  if (req.action === 'plan') { const p = planData_(); return p ? { ok: true, plan: p } : { ok: false, error: 'no_plan' }; }
  if (req.action === 'plan_pdf') return planPdf_();
  if (req.action === 'splan') { const p = splanData_(); return p ? { ok: true, plan: p } : { ok: false, error: 'no_plan' }; }
  if (req.action === 'splan_pdf') return splanPdf_(req.unit);
  if (req.action === 'doc_up') return docUp_(ss, req, me);
  if (req.action === 'doc_get') return docGet_(ss, req, me, careLead);
  if (req.action === 'doc_del') return docDel_(ss, req, me);
  if (req.action === 'hl_save') return hlSave_(ss, req, me);
  if (req.action === 'care_add') return careLead ? careAdd_(ss, req, me, px, careScope) : { ok: false, error: 'no_permission' };
  if (req.action === 'care_rem') return careLead ? careRem_(ss, req, me, px, careScope, rows) : { ok: false, error: 'no_permission' };
  if (req.action === 'care_to') return careLead ? careTo_(ss, req, me, px, careScope, rows) : { ok: false, error: 'no_permission' };
  if (/^(check|check_fix|ids_fill)$/.test(req.action || '')) return canApprove_(me) ? { check: check_, check_fix: checkFix_, ids_fill: idsFill_ }[req.action](ss, req, me, px, rows) : { ok: false, error: 'no_permission' };
  if (req.action === 'admin_logins') return adminLogins_(ss, me);
  if (req.action === 'app_ok' || req.action === 'app_no') return appDecide_(ss, req, me, rows, req.action === 'app_ok');
  if (req.action === 'care_del') return careLead ? careDel_(ss, req, me, px, careScope) : { ok: false, error: 'no_permission' };
  if (req.action === 'after') return afterLogin_(ss, me, inScope, idx);
  if (req.action && req.action !== 'login') return { ok: false, error: 'unknown_action' };

  // 網站新版會帶 defer：先把名單回給他，記錄登入、備份、排總表、同步行事曆等畫面出來後再用 after 補做
  const quick = !!req.defer;
  if (!quick) { markLogin_(ss, idx); try { backupNow(false); } catch (e) {} try { attSummaryMaybe_(ss); } catch (e) {} }
  const now = new Date();
  const thisM = Utilities.formatDate(now, TZ, 'yyyy-MM');
  const prevM = Utilities.formatDate(new Date(now.getFullYear(), now.getMonth() - 1, 15), TZ, 'yyyy-MM');
  // 出席趨勢：最近 6 個月（含這個月）每人每月出席次數
  const trendMonths = [];
  for (let i = 5; i >= 0; i--) trendMonths.push(Utilities.formatDate(new Date(now.getFullYear(), now.getMonth() - i, 15), TZ, 'yyyy-MM'));
  // 出席匯入檔沒有會員編號時，用姓名＋單位（同名再看組別）對人；分不出是哪一位的不算給任何人，列進「資料核對」
  const att = {};
  const imp = importRows_(ss, px);
  imp.forEach(r => {
    const mi = trendMonths.indexOf(r.m);
    if (mi < 0 || !r.pid) return;
    const a = att[r.pid] = att[r.pid] || { month: 0, prev: 0, h: [0, 0, 0, 0, 0, 0] };
    a.h[mi] += r.n;
    if (r.m === thisM) a.month += r.n; else if (r.m === prevM) a.prev += r.n;
  });
  const recAt = Date.now(), allRecs = recRows_(ss, px);
  const months = monthInfo_(trendMonths, thisM, imp, allRecs, rows);
  const people = !on ? [] : rows.map((r, i) => {
    const p = {
      id: R[i].id,
      name: pick_(r, ['姓名']),
      role: pick_(r, ['職務']) || '部員',
      hq: pick_(r, ['本部']),
      br: pick_(r, ['支部']),
      area: pick_(r, ['地區']),
      group: pick_(r, ['組', '組別']),
      talent: [pick_(r, ['人才單位']), pick_(r, ['學生部別'])].filter(Boolean).join('、'),
      // 電話只給幹部（職務不是部員／會員，或區級）；部員看得到名單，但看不到別人的電話
      tel: careLead ? phone_(pick_(r, ['電話', '手機'])) : '',
      age: pick_(r, ['年齡'])
    };
    const a = att[p.id] || {};
    p.month = a.month || 0;
    p.prev = a.prev || 0;
    if (a.h && a.h.some(Boolean)) p.h = a.h;
    return p;
  }).filter(p => p.name && inScope(p));

  return { ok: true, v: 2, roster: on, me: me, people: people, month: thisM, at: recAt, recs: on ? wireRecs_(allRecs, inScope) : [], evx: ownEvents_(ss, me, inScope), meetings: meetingsFor_(me, inScope, quick), duty: quick ? dutyList_() : dutySafe_(), cal: calSafe_(quick), evroles: evRolesSafe_(ss), cares: careLead && on ? readCares_(ss, careScope, px, me) : null, docs: noNames_(readDocs_(ss, me, careLead), ['by']), hls: noNames_(readHls_(ss, me, careLead), ['by']), settings: siteSettings_(), goals: goalsFor_(ss, me, inScope), apps: canApprove_(me) && on ? readApps_(ss, rows) : null, admin: canApprove_(me), fresh: freshness_(ss, rows), kyodai: (planData_() || {}).site || '', sess: sessMake_(email), trend: { months: trendMonths, have: months.filter(x => x.n).map(x => x.m), info: months }, ms: Date.now() - t0 };
}

/** 登入後在背景補做的事；座談會表、行事曆如果有重新讀，就把新的一起回給網站 */
function afterLogin_(ss, me, inScope, idx) {
  try { markLogin_(ss, idx); } catch (e) {}
  const out = { ok: true };
  try { if (syncDutyCal_(false) > 0) out.duty = dutyList_(); } catch (e) { console.warn('行事曆同步失敗：' + e); }
  const m = meetingsFor_(me, inScope); if (made_.meetings) out.meetings = m;
  const c = calSafe_(); if (made_.cal || c.stale) out.cal = c;
  try { attSummaryMaybe_(ss); } catch (e) {}
  try { backupNow(false); } catch (e) {}
  return out;
}
/** 暫存 6 小時。any＝有舊的就先用（登入要快）；否則超過 ttl 秒就重讀。made_ 記下這次有沒有重讀 */
const made_ = {};
function cached_(name, key, ttl, any, make) {
  const cache = CacheService.getScriptCache();
  let hit = null;
  try { hit = JSON.parse(cache.get(key) || 'null'); } catch (e) {}
  if (hit && hit.v && (any || Date.now() - hit.at < ttl * 1000)) return hit.v;
  let v;
  // 重讀失敗：有舊的就先給舊的，並註明是舊資料，網站會提示
  try { v = make(); } catch (e) { if (hit && hit.v) return Object.assign({}, hit.v, { stale: String(e && e.message || e).slice(0, 80) }); throw e; }
  made_[name] = 1;
  try { cache.put(key, JSON.stringify({ at: Date.now(), v: v }), 21600); } catch (e) {}
  return v;
}
/** 同一次執行裡只讀一次的分頁（程式不會寫的才可以用） */
const tabs_ = {};
function tabOnce_(ss, name) { return tabs_[name] || (tabs_[name] = readTab_(ss, name)); }

/* Gmail 不分大小寫、也不看「.」（a.b@gmail.com 和 ab@gmail.com 是同一個信箱）；其他信箱照原樣比 */
function mailOf_(r) { return pick_(r, ['Gmail', 'gmail', 'Email', 'email', '信箱']).replace(/[\s\u200b-\u200d\ufeff]/g, '').toLowerCase(); }
function mailKey_(e) {
  const m = String(e || '').toLowerCase().match(/^([^@]+)@(gmail|googlemail)\.com$/);
  return m ? m[1].replace(/\./g, '') + '@gmail.com' : String(e || '').toLowerCase();
}
function findUser_(users, email) {
  const i = users.findIndex(r => mailOf_(r) === email);
  return i >= 0 ? i : users.findIndex(r => mailKey_(mailOf_(r)) === mailKey_(email));
}

const REC_HEAD = ['日期', '活動', '姓名', '本部', '支部', '地區', '登記人', '登記時間'];

/* ---------- 登入的人是誰、看得到哪裡 ---------- */
function meOf_(u, email, gname, rows) {
  const me = {
    email: email,
    name: pick_(u, ['姓名']).replace(/^[（(]?你的名字[)）]?$/, '') || safe_(gname),
    role: pick_(u, ['職務']),
    scope: pick_(u, ['範圍', '層級']).replace(/^區$/, '全區'),
    hq: pick_(u, ['本部']),
    br: pick_(u, ['支部']),
    area: pick_(u, ['地區'])
  };
  // 只用你在登入名單上親手填的姓名去對名單；Google 帳號名字可以被本人改，不能拿來決定範圍
  const sheetName = pick_(u, ['姓名']).replace(/^[（(]?你的名字[)）]?$/, '');
  me.listedName = sheetName;
  if (!me.role && !me.hq && !me.br && !me.area && sheetName) {
    // 名單裡同名的人不只一位時，不知道是哪一位，先擋下來（請在登入名單填本部／支部／地區）
    const ms = rows.filter(r => pick_(r, ['姓名']) === sheetName);
    if (ms.length > 1) return { error: 'same_name' };
    const m = ms[0];
    if (m) { me.role = pick_(m, ['職務']); me.hq = pick_(m, ['本部']); me.br = pick_(m, ['支部']); me.area = pick_(m, ['地區']); }
  }
  if (!me.scope) me.scope = me.area ? '地區' : me.br ? '支部' : me.hq ? '本部' : '全區';
  if (me.scope === '全區' && !pick_(u, ['範圍', '層級']) && !me.role) return { error: 'bad_scope' };
  const LV = { '全區': 0, '本部': 1, '支部': 2, '地區': 3 };
  if (!(me.scope in LV)) return { error: 'bad_scope' };
  const need = [null, 'hq', 'br', 'area'][LV[me.scope]];
  if (need && !me[need]) return { error: 'bad_scope' };
  return { me: me };
}
function scopeFn_(me) {
  return p => {
    if (me.scope === '全區') return true;
    if (me.scope === '本部') return norm_(p.hq) === norm_(me.hq);
    if (me.scope === '支部') return norm_(p.br) === norm_(me.br) && (!me.hq || !p.hq || norm_(p.hq) === norm_(me.hq));
    return norm_(p.area) === norm_(me.area) && (!me.br || !p.br || norm_(p.br) === norm_(me.br));
  };
}

/* ---------- 共用小工具 ---------- */
function hash_(s) { return Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, String(s), Utilities.Charset.UTF_8).slice(0, 6).map(b => ('0' + (b & 255).toString(16)).slice(-2)).join(''); }
function evN_(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
function newId_(pre) { return pre + Utilities.getUuid().replace(/-/g, '').slice(0, 10); }
function now_(f) { return Utilities.formatDate(new Date(), TZ, f || 'yyyy-MM-dd HH:mm'); }
/** 分頁裡這幾欄在第幾欄（1 起算）。make：沒有的就加在最右邊，原本的欄位和公式都不動 */
function cols_(sh, names, make) {
  const last = Math.max(1, sh.getLastColumn()), out = {};
  const h = sh.getRange(1, 1, 1, last).getDisplayValues()[0].map(x => String(x).trim());
  const miss = names.filter(n => h.indexOf(n) < 0);
  if (miss.length && make) {
    if (sh.getLastRow() > 1) preBackup_(sh);
    const need = last + miss.length - sh.getMaxColumns();
    if (need > 0) sh.insertColumnsAfter(sh.getMaxColumns(), need);
    sh.getRange(1, last + 1, sh.getMaxRows(), miss.length).setNumberFormat('@');
    sh.getRange(1, last + 1, 1, miss.length).setValues([miss]).setFontWeight('bold');
    miss.forEach(n => h.push(n));
  }
  names.forEach(n => { out[n] = h.indexOf(n) + 1; });
  return out;
}
/** 第一次替舊分頁加欄位之前，先備份整份試算表（只做一次）；雲端硬碟備份不了，就在試算表裡複製那個分頁；都不行就不加 */
function preBackup_(sh) {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('v2_backup')) return;
  const name = backupNow();
  if (name) { props.setProperty('v2_backup', name); return; }
  sh.copyTo(sh.getParent()).setName('備份 ' + sh.getName() + ' ' + Utilities.formatDate(new Date(), TZ, 'MMdd HHmmss')).hideSheet();
}
function tabMake_(ss, name, head) {
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.getRange(1, 1, sh.getMaxRows(), head.length).setNumberFormat('@'); sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#475467').setFontColor('#ffffff'); sh.setFrozenRows(1); }
  return sh;
}
/** 拿整支程式共用的鎖（拿不到回傳 null）。holding_ 記住這次執行是不是已經拿著，裡面的函式就不會重複拿、提早放 */
let holding_ = false;
function lock_(ms) {
  if (holding_) return { releaseLock: () => {} }; // 外層已經拿著，由外層放
  const l = LockService.getScriptLock();
  if (!l.tryLock(ms)) return null;
  holding_ = true;
  return { releaseLock: () => { holding_ = false; l.releaseLock(); } };
}
/** 拿鎖做一件事；這次執行已經有鎖就直接做。拿不到回傳 undefined */
function withLock_(ms, f) {
  if (holding_) return f();
  const lock = lock_(ms);
  if (!lock) return undefined;
  try { return f(); } finally { SpreadsheetApp.flush(); lock.releaseLock(); }
}

/* ---------- 人員識別碼 ----------
 * 分頁「人員識別碼」：每位夥伴一列，人員ID 建立後不變，也不會重複使用。
 * 認人的順序：會員編號 → 姓名＋本部＋支部＋地區＋組 → 姓名＋單位 → 全名單只剩一位同名（換單位，會在備註註明）。
 * 會員編號不同就一定是不同人。名單重新匯入、排序、換組都不會換 ID。
 */
const PID_TAB = '人員識別碼', PID_HEAD = ['人員ID', '會員編號', '姓名', '本部', '支部', '地區', '組', '建立日期', '備註'];
function roster_(ss, rows) {
  const ps = rows.map(r => ({ id: '', mid: pick_(r, ['會員編號', '會員號']).replace(/\s/g, ''), name: pick_(r, ['姓名']), hq: pick_(r, ['本部']), br: pick_(r, ['支部']), area: pick_(r, ['地區']), grp: pick_(r, ['組', '組別']), role: pick_(r, ['職務']) }));
  const cache = CacheService.getScriptCache();
  const key = 'pid_v1_' + hash_(JSON.stringify(ps.map(p => [p.mid, p.name, p.hq, p.br, p.area, p.grp])));
  try { const ids = JSON.parse(cache.get(key) || 'null'); if (ids && ids.length === ps.length) { ps.forEach((p, i) => { p.id = ids[i]; }); return ps; } } catch (e) {}
  const read = () => readTab_(ss, PID_TAB).map(r => ({ id: r['人員ID'] || '', mid: r['會員編號'] || '', name: r['姓名'] || '', hq: r['本部'] || '', br: r['支部'] || '', area: r['地區'] || '', grp: r['組'] || '', at: r['建立日期'] || '', note: r['備註'] || '' }));
  const done = withLock_(15000, () => {
    const reg = read();
    if (assignIds_(ps, reg, now_('yyyy-MM-dd'))) {
      const sh = tabMake_(ss, PID_TAB, PID_HEAD), v = reg.map(g => [g.id, g.mid, g.name, g.hq, g.br, g.area, g.grp, g.at, g.note]);
      const more = v.length + 1 - sh.getMaxRows();
      if (more > 0) sh.insertRowsAfter(sh.getMaxRows(), more);
      if (v.length) { sh.getRange(2, 1, v.length, PID_HEAD.length).setNumberFormat('@'); sh.getRange(2, 1, v.length, PID_HEAD.length).setValues(v); }
    }
    return true;
  });
  if (!done) throw new Error('busy'); // 沒有 ID 就不要往下做，網站會自動再試
  try { cache.put(key, JSON.stringify(ps.map(p => p.id)), 21600); } catch (e) {}
  return ps;
}
/** 把名單上的人對到已經有的 ID，對不到的給新的。有改到 reg 就回傳 true */
function assignIds_(ps, reg, today) {
  let changed = false;
  const first = {}, twin = [];
  ps.forEach(p => {
    if (!p.mid || !p.name) return;
    const o = first[p.mid];
    if (!o) first[p.mid] = p;
    else if (o.name === p.name) twin.push([p, o]); // 同一個人列兩次（兩個職務）
    else p.mid = '';                               // 會員編號填重複了：不能拿來認人
  });
  const isTwin = new Set(twin.map(x => x[0])), byMid = {}, used = new Set();
  reg.forEach(g => { if (g.mid && !byMid[g.mid]) byMid[g.mid] = g; });
  const take = (p, g, note) => {
    p.id = g.id; used.add(g);
    ['name', 'hq', 'br', 'area', 'grp'].forEach(k => { if (g[k] !== p[k]) { g[k] = p[k]; changed = true; } });
    if (p.mid && g.mid !== p.mid) { g.mid = p.mid; changed = true; }
    if (note) { g.note = today + ' ' + note; changed = true; }
  };
  const left = () => ps.filter(p => p.name && !p.id && !isTwin.has(p));
  left().forEach(p => { const g = p.mid && byMid[p.mid]; if (g && !used.has(g)) take(p, g); });
  const ok = (p, g) => !p.mid || !g.mid || p.mid === g.mid;
  [p => [p.name, norm_(p.hq), norm_(p.br), norm_(p.area), p.grp], p => [p.name, norm_(p.hq), norm_(p.br), norm_(p.area)], p => [p.name]].forEach((kf, lv) => {
    const L = {}, G = {}, put = (o, x) => { const k = kf(x).join('|'); (o[k] = o[k] || []).push(x); };
    left().forEach(p => put(L, p)); reg.forEach(g => { if (!used.has(g)) put(G, g); });
    Object.keys(L).forEach(k => {
      const l = L[k], gs = G[k] || [];
      if (lv === 0) l.forEach(p => { const g = gs.find(x => !used.has(x) && ok(p, x)); if (g) take(p, g); });
      else if (l.length === 1 && gs.length === 1 && ok(l[0], gs[0])) { const o = gs[0], from = [o.hq, o.br, o.area].filter(Boolean).join(' '); take(l[0], o, lv === 2 ? '換單位，自動認成同一位（原 ' + (from || '區') + '）' : ''); }
    });
  });
  const names = {}; reg.forEach(g => { if (!used.has(g)) names[g.name] = 1; });
  left().forEach(p => {
    const g = { id: newId_('p'), mid: p.mid, name: p.name, hq: p.hq, br: p.br, area: p.area, grp: p.grp, at: today, note: names[p.name] && !p.mid ? today + ' 有同名的舊資料對不起來，請確認是不是同一位' : '' };
    reg.push(g); used.add(g); p.id = g.id; changed = true;
  });
  twin.forEach(x => { x[0].id = x[1].id; });
  return changed;
}
function pindex_(R) {
  const ix = { list: R, byId: {}, byMid: {}, byName: {} };
  R.forEach(p => { if (!p.name || !p.id || ix.byId[p.id]) return; ix.byId[p.id] = p; if (p.mid) ix.byMid[p.mid] = p; (ix.byName[p.name] = ix.byName[p.name] || []).push(p); });
  return ix;
}
/** 一筆資料是名單上的誰：{ p } 找到唯一一位；{ amb:[…] } 有好幾位分不出來；{ none:[同名但單位不同的人] } */
function who_(px, q) {
  if (q.pid) return px.byId[q.pid] ? { p: px.byId[q.pid] } : { none: [], gone: true };
  if (q.mid && px.byMid[q.mid]) return { p: px.byMid[q.mid] };
  const all = px.byName[String(q.name || '').trim()] || [];
  let c = all.filter(p => norm_(p.area) === norm_(q.area));
  ['hq', 'br', 'grp'].forEach(k => { if (c.length > 1 && q[k]) { const n = c.filter(p => norm_(p[k]) === norm_(q[k])); if (n.length) c = n; } });
  return c.length === 1 ? { p: c[0] } : c.length ? { amb: c } : { none: all };
}

/* ---------- 場次 ----------
 * 分頁「場次」：每場活動一列，場次ID 不會因為改名、改地點、改時間而變。
 *   g… Google 日曆（用日曆自己的活動代碼；重複活動每一次再加上日期）
 *   z… 座談會（月份＋本部＋支部＋地區＋組）　x… 網站上自己建的　o… 沒有場次ID的舊紀錄（日期＋名稱）
 */
const EV_TAB = '場次', EV_HEAD = ['場次ID', '來源', '日期', '開始', '結束', '活動', '地點', '本部', '指定本部', '建立人', '範圍本部', '範圍支部', '範圍地區', '曾用名稱', '日曆代碼', '更新時間'];
const meetName_ = m => m.area + '地區・' + m.grp + '組座談會';
const evKey_ = (d, t) => d + '|' + evN_(t);
const oid_ = (d, t) => 'o' + hash_(evKey_(d, t));
function evRows_(ss) {
  return readTab_(ss, EV_TAB).map((r, i) => ({ row: i + 2, id: r['場次ID'], src: r['來源'], d: dateOf_(r['日期']), s: r['開始'], e: r['結束'], t: r['活動'], p: r['地點'], hq0: r['本部'], hqSet: r['指定本部'], hq: r['指定本部'] || r['本部'] || '全區', by: r['建立人'], uhq: r['範圍本部'], ubr: r['範圍支部'], uarea: r['範圍地區'], old: String(r['曾用名稱'] || '').split('\n').filter(Boolean), cal: r['日曆代碼'] })).filter(e => e.id && e.d);
}
const evLine_ = e => [e.id, e.src || '', e.d, e.s || '', e.e || '', e.t, e.p || '', e.hq0 || '', e.hqSet || '', e.by || '', e.uhq || '', e.ubr || '', e.uarea || '', (e.old || []).join('\n'), e.cal || '', now_()];
/** 寫進「場次」：有 row 的改那一列，沒有的加在最後。要先拿到鎖 */
function evPut_(ss, list) {
  if (!list.length) return;
  const sh = tabMake_(ss, EV_TAB, EV_HEAD), W = EV_HEAD.length;
  list.filter(e => e.row).forEach(e => sh.getRange(e.row, 1, 1, W).setValues([evLine_(e)]));
  const add = list.filter(e => !e.row);
  if (!add.length) return;
  const r0 = sh.getLastRow() + 1, more = r0 + add.length - 1 - sh.getMaxRows();
  if (more > 0) sh.insertRowsAfter(sh.getMaxRows(), more);
  sh.getRange(r0, 1, add.length, W).setNumberFormat('@');
  sh.getRange(r0, 1, add.length, W).setValues(add.map(evLine_));
}
function evIndex_(ss) {
  const ix = { byId: {}, byKey: {} };
  const add = e => {
    if (ix.byId[e.id]) return;
    ix.byId[e.id] = e;
    [evKey_(e.d, e.t)].concat(e.old || []).forEach(k => { const l = ix.byKey[k] = ix.byKey[k] || []; if (l.indexOf(e) < 0) l.push(e); });
  };
  evRows_(ss).forEach(e => { e.reg = 1; add(e); });
  // 「場次」還沒記到的：看暫存裡的日曆和座談會表
  try { (calEvents_(true).list || []).forEach(x => add(Object.assign({ src: '日曆' }, x))); } catch (e) {}
  try { cached_('meetings', 'meetings_v5', 300, true, readMeetings_).list.forEach(m => { if (m.date) add({ id: m.id, src: '座談會', d: m.date, s: m.time, t: meetName_(m), p: '', hq: m.hq, hq0: m.hq }); }); } catch (e) {}
  return ix;
}
/** 沒有場次ID 的舊資料是哪一場：剛好一場就是它；沒有就用日期＋名稱當一場；兩場以上同名 → amb */
function evOf_(ex, eid, d, t, time) {
  if (eid && ex.byId[eid]) return { e: ex.byId[eid] };
  if (eid && eid !== oid_(d, t)) return { e: { id: eid, d: d, t: evN_(t), s: '', p: '' }, lost: true };
  let c = ex.byKey[evKey_(d, t)] || [];
  if (c.length > 1 && time) { const n = c.filter(x => x.s === time); if (n.length === 1) c = n; }
  if (c.length === 1) return { e: c[0] };
  return { e: { id: oid_(d, t), d: d, t: evN_(t), s: '', p: '' }, amb: c.length ? c : null };
}
/** 網站上自己建一場活動（日曆上沒有的） */
function evAdd_(ss, req, me, inScope) {
  const d = dateOf_(req.d), t = evN_(safe_(req.ev, 80)), s = /^\d{1,2}:\d{2}$/.test(req.s || '') ? ('0' + req.s).slice(-5) : '', p = safe_(req.p, 60);
  if (!d || !t) return { ok: false, error: 'bad_event' };
  const lv = ['全區', '本部', '支部', '地區'].indexOf(me.scope);
  const u = { uhq: lv > 0 ? me.hq : '', ubr: lv > 1 ? me.br : '', uarea: lv > 2 ? me.area : '' };
  const r = withLock_(15000, () => {
    const same = evRows_(ss).find(e => e.src === '自建' && e.d === d && evN_(e.t) === t && (e.s || '') === s && ['uhq', 'ubr', 'uarea'].every(k => norm_(e[k]) === norm_(u[k])));
    if (same) return same.id;
    const e = Object.assign({ id: newId_('x'), src: '自建', d: d, s: s, t: t, p: p, by: safe_(me.name) || me.email }, u);
    evPut_(ss, [e]);
    return e.id;
  });
  return r ? { ok: true, eid: r, evx: ownEvents_(ss, me, inScope) } : { ok: false, error: 'busy' };
}
const inUnit_ = (me, e) => (!e.uhq || norm_(e.uhq) === norm_(me.hq)) && (!e.ubr || norm_(e.ubr) === norm_(me.br)) && (!e.uarea || norm_(e.uarea) === norm_(me.area));
const evSee_ = (e, me, inScope) => e.src !== '自建' || inUnit_(me, e) || inScope({ hq: e.uhq, br: e.ubr, area: e.uarea });
function ownEvents_(ss, me, inScope) {
  try {
    const from = Utilities.formatDate(new Date(Date.now() - 181 * 864e5), TZ, 'yyyy-MM-dd');
    return evRows_(ss).filter(e => e.src === '自建' && e.d >= from && evSee_(e, me, inScope)).map(e => ({ id: e.id, d: e.d, s: e.s, t: e.t, p: e.p }));
  } catch (e) { return []; }
}

/* ---------- 出席紀錄（讀） ---------- */
const REC_IDS = ['人員ID', '場次ID', '開始時間'];
/** 最近 6 個月所有出席紀錄，對好是誰、哪一場。對不出來的 pid 是空的、x 註明原因 */
function recRows_(ss, px) {
  const from = Utilities.formatDate(new Date(Date.now() - 186 * 864e5), TZ, 'yyyy-MM-dd');
  const raw = readTab_(ss, '出席紀錄');
  const ex = raw.length ? evIndex_(ss) : null, seen = {}, out = [];
  raw.forEach((r, i) => {
    const d0 = dateOf_(r['日期']), name = pick_(r, ['姓名']);
    if (!d0 || !name) return;
    const w = who_(px, { pid: r['人員ID'], name: name, hq: r['本部'], br: r['支部'], area: r['地區'] });
    const v = evOf_(ex, r['場次ID'], d0, r['活動'], r['開始時間']), e = v.e;
    if (e.d < from) return;
    const pid = w.p ? w.p.id : r['人員ID'] || '';
    const k = e.id + '|' + (pid || name + '|' + norm_(r['地區']));
    if (seen[k] && pid) return; // 同一個人同一場只算一次
    seen[k] = 1;
    out.push({ row: i + 2, d: e.d, ev: e.t, s: e.s || '', p: e.p || '', eid: e.id, pid: pid, name: w.p ? w.p.name : name,
      unit: w.p || { hq: r['本部'] || '', br: r['支部'] || '', area: r['地區'] || '' }, x: w.p ? '' : w.amb ? 'amb' : 'none', q: v.amb ? 1 : 0, w: w, v: v, raw: r });
  });
  return out;
}
function wireRecs_(all, inScope) {
  return all.filter(r => inScope(r.unit)).map(r => {
    const o = { d: r.d, ev: r.ev, name: r.name, area: r.unit.area, pid: r.pid, eid: r.eid };
    if (r.s) o.s = r.s; if (r.p) o.p = r.p; if (r.x) o.x = r.x; if (r.q) o.q = 1;
    return o;
  });
}
function readRecs_(ss, inScope, px) { return wireRecs_(recRows_(ss, px), inScope); }

/* ---------- 學會系統匯入的出席（月統計） ---------- */
function importRows_(ss, px) {
  return tabOnce_(ss, '出席').map((r, i) => {
    const w = who_(px, { pid: r['人員ID'], mid: pick_(r, ['會員編號', '會員號']).replace(/\s/g, ''), name: pick_(r, ['姓名']), hq: pick_(r, ['本部']), br: pick_(r, ['支部']), area: pick_(r, ['地區']), grp: pick_(r, ['組', '組別']) });
    return { row: i + 2, m: monthOf_(r['月份']), n: Number(pick_(r, ['出席次數', '次數'])) || 0, pid: w.p ? w.p.id : '', w: w, name: pick_(r, ['姓名']), hq: w.p ? w.p.hq : pick_(r, ['本部']), unit: [pick_(r, ['本部']), pick_(r, ['支部']), pick_(r, ['地區'])].filter(Boolean).join(' ') };
  }).filter(r => r.m && r.name);
}
/** 每個月資料完不完整。st：full 已完整匯入／part 匯入不完整／web 僅有網站點名／none 尚未匯入／now 本月進行中 */
function monthInfo_(ms, thisM, imp, recs, rows) {
  const by = {}, web = {}, today = now_('yyyy-MM-dd');
  imp.forEach(r => { const o = by[r.m] = by[r.m] || { n: 0, sig: 0, hq: {} }; o.n++; o.sig = (o.sig * 31 + r.n * 7 + r.name.length + r.name.charCodeAt(0) + (r.name.charCodeAt(1) || 0)) % 1000000007; if (r.hq) o.hq[norm_(r.hq)] = 1; });
  recs.forEach(r => { const m = r.d.slice(0, 7); web[m] = (web[m] || 0) + 1; });
  const hqs = {}; rows.forEach(r => { const h = norm_(pick_(r, ['本部'])); if (h) hqs[h] = 1; });
  // 匯入日期：某個月的資料第一次出現或有變動的那天。第一次啟用時已經在的月份不知道是哪天匯入，留空
  const props = PropertiesService.getScriptProperties();
  let log = null; try { log = JSON.parse(props.getProperty('att_months') || 'null'); } catch (e) {}
  const base = !log; log = log || {};
  let dirty = base;
  ms.forEach(m => {
    const o = by[m]; if (!o) return;
    const sig = o.n + '.' + o.sig;
    if (!log[m] || log[m][0] !== sig) { log[m] = [sig, base && m !== thisM ? '' : today]; dirty = true; }
  });
  Object.keys(log).forEach(m => { if (m < ms[0]) { delete log[m]; dirty = true; } });
  if (dirty) try { props.setProperty('att_months', JSON.stringify(log)); } catch (e) {}
  return ms.map(m => {
    const o = by[m], on = o ? log[m][1] : '', x = { m: m, n: o ? o.n : 0, web: web[m] || 0, on: on, st: '', why: '' };
    if (m === thisM) x.st = 'now';
    else if (!o) x.st = web[m] ? 'web' : 'none';
    else {
      const miss = Object.keys(hqs).filter(h => !o.hq[h]);
      if (miss.length) { x.st = 'part'; x.why = '少了' + miss.join('、') + '本部'; }
      else if (on && on.slice(0, 7) <= m) { x.st = 'part'; x.why = '匯入那天這個月還沒過完'; }
      else x.st = 'full';
    }
    return x;
  });
}

/* ---------- 不用重新登入就換成最新：切回網站、按「更新」時用 ---------- */
function syncAll_(ss, req, me, inScope, px, careScope, on) {
  const out = { ok: true, me: me, at: Date.now(), roster: on };
  // 按了「更新」：20 秒內剛讀過就不再讀
  const ttl = req.force ? 20 : 0;
  out.cal = calSafe_(false, ttl);
  out.meetings = meetingsFor_(me, inScope, false, ttl);
  out.recs = on ? readRecs_(ss, inScope, px) : [];
  out.evx = ownEvents_(ss, me, inScope);
  out.evroles = evRolesSafe_(ss);
  out.duty = dutyList_();
  if (careScope) out.cares = readCares_(ss, careScope, px, me);
  return out;
}

/* ---------- 資料核對（只給區男子部長、區男子部企劃長） ----------
 * 沒有 ID 的舊資料平常是「讀的時候」自動對：剛好對到一位、一場就算；分不出來的列在這裡，由人來選。
 * ids_fill：先備份整份試算表，再把已經對得出來的 ID 填進空白的 ID 欄（只填新欄位的空格，原本的內容都不改）。
 */
const unitTxt_ = p => [p.hq, p.br, p.area, p.grp].filter(Boolean).join(' ') || '區';
const pc_ = l => (l || []).slice(0, 8).map(p => ({ id: p.id, t: p.name + '・' + unitTxt_(p) + (p.role ? '・' + p.role : '') }));
const ec_ = l => (l || []).slice(0, 8).map(e => ({ id: e.id, t: [e.s || '整天', e.t, e.p].filter(Boolean).join('・') }));
function check_(ss, req, me, px) {
  const all = recRows_(ss, px), imp = importRows_(ss, px), items = [];
  let blank = 0, gone = 0;
  all.forEach(r => {
    const cand = r.w.p || r.w.gone ? null : r.w.amb || (r.w.none.length ? r.w.none : null);
    if ((!r.raw['人員ID'] && r.pid) || (!r.raw['場次ID'] && !r.q)) blank++;
    if (r.x === 'none' && !cand) gone++;
    if (cand || r.q) items.push({ tab: 'rec', row: r.row, d: dateOf_(r.raw['日期']), name: r.name, t: r.ev, unit: unitTxt_(r.unit), pc: cand ? pc_(cand) : null, ec: r.q ? ec_(r.v.amb) : null });
  });
  careRows_(ss, px).forEach(c => {
    if (!c.pid0 && c.pid) blank++;
    const cand = c.w.p || c.w.gone ? null : c.w.amb || (c.w.none.length ? c.w.none : null);
    if (cand) items.push({ tab: 'care', row: c.row, d: c.d, name: c.name, t: c.kind + '（' + c.by + ' 記）', unit: unitTxt_(c), pc: pc_(cand), ec: null });
  });
  readEvRoles_(ss).filter(o => o.q).forEach(o => items.push({ tab: 'role', row: o.row, d: o.d, name: '', t: o.ev, unit: '活動擔當', pc: null, ec: ec_(o.amb) }));
  // 同單位同名、又沒有會員編號可以分辨的人
  const same = {};
  px.list.forEach(p => { if (p.name) { const k = [p.name, norm_(p.hq), norm_(p.br), norm_(p.area)].join('|'); (same[k] = same[k] || []).push(p); } });
  const twins = Object.keys(same).map(k => same[k]).filter(l => l.length > 1 && new Set(l.map(p => p.id)).size > 1).map(l => ({ name: l[0].name, list: l.map(p => unitTxt_(p) + (p.mid ? '（有會員編號）' : '')) , sure: l.every(p => p.mid) }));
  const notes = readTab_(ss, PID_TAB).filter(r => r['備註']).slice(-50).map(r => ({ name: r['姓名'], unit: [r['本部'], r['支部'], r['地區'], r['組']].filter(Boolean).join(' '), note: r['備註'] }));
  // 學會系統匯入 vs. 網站點名：同一個月兩邊各有誰
  const cmp = {}, get = m => cmp[m] = cmp[m] || { i: {}, w: {} };
  imp.forEach(r => { if (r.pid && r.n) get(r.m).i[r.pid] = 1; });
  all.forEach(r => { if (r.pid && !r.x) get(r.d.slice(0, 7)).w[r.pid] = 1; });
  const from = now_('yyyy-MM-dd'), m0 = Utilities.formatDate(new Date(Date.now() - 160 * 864e5), TZ, 'yyyy-MM');
  const months = Object.keys(cmp).filter(m => m >= m0 && m <= from.slice(0, 7)).sort().reverse().map(m => {
    const i = Object.keys(cmp[m].i), w = Object.keys(cmp[m].w), only = w.filter(k => !cmp[m].i[k]);
    return { m: m, both: w.length - only.length, imp: i.filter(k => !cmp[m].w[k]).length, web: only.length, names: only.slice(0, 40).map(k => px.byId[k] ? px.byId[k].name : '') };
  });
  const impBad = imp.filter(r => !r.pid && r.m >= m0 && r.n);
  return { ok: true, check: { blank: blank, gone: gone, total: items.length, items: items.slice(0, 200), twins: twins, notes: notes, months: months, impBad: impBad.slice(0, 60).map(r => ({ m: r.m, name: r.name, unit: r.unit, n: r.n, amb: !!r.w.amb })), impBadN: impBad.length, backup: String(PropertiesService.getScriptProperties().getProperty('ids_filled') || '') } };
}
const CHECK_TABS = { rec: ['出席紀錄', REC_IDS], care: ['關懷紀錄', ['人員ID']], role: ['活動擔當', ['場次ID', '開始時間']] };
function checkFix_(ss, req, me, px) {
  const def = CHECK_TABS[req.tab], row = Number(req.row) || 0;
  const sh = def && ss.getSheetByName(def[0]);
  if (!sh || row < 2) return { ok: false, error: 'bad_request' };
  const ex = evIndex_(ss);
  const r = withLock_(15000, () => {
    if (row > sh.getLastRow()) return { ok: false, error: 'changed' };
    const C = cols_(sh, def[1], true), H = cols_(sh, ['日期', '姓名'], false);
    const v = sh.getRange(row, 1, 1, sh.getLastColumn()).getDisplayValues()[0];
    // 核對頁打開後有人動過這張表，列號就不準了：日期、姓名要一樣才寫
    if (dateOf_(v[H['日期'] - 1]) !== req.d && dutyDate_(v[H['日期'] - 1]) !== req.d) return { ok: false, error: 'changed' };
    if (H['姓名'] && String(v[H['姓名'] - 1]).trim() !== String(req.name || '')) return { ok: false, error: 'changed' };
    const put = (k, x) => { if (C[k] && !String(v[C[k] - 1]).trim()) sh.getRange(row, C[k]).setValue(x); };
    if (req.pid) { const p = px.byId[req.pid]; if (!p || p.name !== req.name) return { ok: false, error: 'bad_request' }; put('人員ID', p.id); }
    if (req.eid) { const e = ex.byId[req.eid]; if (!e || e.d !== req.d) return { ok: false, error: 'bad_request' }; put('場次ID', e.id); put('開始時間', e.s || ''); }
    PropertiesService.getScriptProperties().setProperty('att_dirty', '1');
    return { ok: true };
  });
  if (!r) return { ok: false, error: 'busy' };
  return r.ok ? check_(ss, req, me, px) : r;
}
function idsFill_(ss, req, me, px) {
  const name = backupNow();
  if (!name) return { ok: false, error: 'backup_failed' }; // 備份沒成功就不動
  const ex = evIndex_(ss);
  const n = withLock_(20000, () => {
    let k = 0;
    const fill = (tab, ids, f) => {
      const sh = ss.getSheetByName(tab); if (!sh || sh.getLastRow() < 2) return;
      const C = cols_(sh, ids, true), h = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(x => String(x).trim());
      const v = sh.getRange(2, 1, sh.getLastRow() - 1, h.length).getDisplayValues();
      const cur = v.map(r => ids.map(c => r[C[c] - 1]));
      v.forEach((r, i) => { const o = {}; h.forEach((c, j) => { if (c) o[c] = String(r[j]).trim(); }); const got = f(o) || {}; ids.forEach((c, j) => { if (!String(cur[i][j]).trim() && got[c]) { cur[i][j] = got[c]; k++; } }); });
      ids.forEach((c, j) => sh.getRange(2, C[c], cur.length, 1).setValues(cur.map(r => [r[j]])));
    };
    const evIds = (d, t, o) => { const g = evOf_(ex, o['場次ID'], d, t, o['開始時間'] || o['時間']); return g.amb || g.lost || !d ? {} : { '場次ID': g.e.id, '開始時間': g.e.s || '' }; };
    fill('出席紀錄', REC_IDS, o => { const w = who_(px, { pid: o['人員ID'], name: o['姓名'], hq: o['本部'], br: o['支部'], area: o['地區'] }); return Object.assign({ '人員ID': w.p ? w.p.id : '' }, evIds(dateOf_(o['日期']), o['活動'], o)); });
    fill('關懷紀錄', ['人員ID'], o => { const w = who_(px, { pid: o['人員ID'], name: o['姓名'], hq: o['本部'], br: o['支部'], area: o['地區'] }); return { '人員ID': w.p ? w.p.id : '' }; });
    fill('活動擔當', ['場次ID', '開始時間'], o => evIds(dutyDate_(o['日期']), o['活動'], o));
    return k + 1;
  });
  if (!n) return { ok: false, error: 'busy' };
  PropertiesService.getScriptProperties().setProperty('ids_filled', now_() + '｜' + name);
  return Object.assign(check_(ss, req, me, px), { filled: n - 1, backup: name });
}

/* ---------- 傳達事項（上傳資料）----------
 * 檔案存在你雲端硬碟的資料夾「中區男子部傳達事項（勿外流）」（不共用），清單記在分頁「傳達事項」。
 * 上傳、刪除：區級（範圍＝全區）。
 * 看：給「區級以上」的只有區級看得到；給「地區級以上」的，所有幹部（職務不是部員）都看得到。
 * 網站透過這支程式把檔案內容傳給有權限的人，所以資料夾不用共用給任何人。
 */
const DOC_HEAD = ['月份', '類別', '給誰看', '檔名', '檔案ID', '大小', '上傳人', '上傳時間'];
const DOC_MAX = 15 * 1024 * 1024;
function docSheet_(ss) {
  let sh = ss.getSheetByName('傳達事項');
  if (!sh) { sh = ss.insertSheet('傳達事項'); sh.getRange(1, 1, 1, DOC_HEAD.length).setValues([DOC_HEAD]).setFontWeight('bold'); sh.setFrozenRows(1); sh.getRange('A:A').setNumberFormat('@'); }
  return sh;
}
function docFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('docs_folder');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  const f = DriveApp.createFolder('中區男子部傳達事項（勿外流）');
  props.setProperty('docs_folder', f.getId());
  return f;
}
// 只碰「傳達事項」資料夾裡的檔案，表格被改成別的檔案ID也不會讀到或刪到雲端硬碟其他檔案
function inDocFolder_(file) {
  const id = docFolder_().getId(), it = file.getParents();
  while (it.hasNext()) if (it.next().getId() === id) return true;
  return false;
}
const docLv_ = lv => /區級/.test(lv) && !/地區/.test(lv) ? '區級以上' : '地區級以上';
const docCanSee_ = (lv, me, lead) => docLv_(lv) === '區級以上' ? me.scope === '全區' : (me.scope === '全區' || lead);
function readDocs_(ss, me, lead) {
  try {
    const sh = ss.getSheetByName('傳達事項');
    if (!sh || sh.getLastRow() < 2) return [];
    return sh.getRange(2, 1, sh.getLastRow() - 1, DOC_HEAD.length).getDisplayValues().map(r => ({
      month: String(r[0]).trim(), kind: String(r[1]).trim(), lv: docLv_(r[2]), name: String(r[3]).trim(), id: String(r[4]).trim(), size: Number(String(r[5]).replace(/\D/g, '')) || 0, by: String(r[6]).trim(), at: String(r[7]).trim()
    })).filter(d => d.id && d.name && docCanSee_(d.lv, me, lead));
  } catch (e) { return []; }
}
function docUp_(ss, req, me) {
  if (!canApprove_(me)) return { ok: false, error: 'no_permission' };
  const name = safe_(String(req.name || '').replace(/[\\/:*?"<>|]/g, '_'), 120) || '檔案';
  const month = /^\d{4}-\d{2}$/.test(req.month) ? req.month : Utilities.formatDate(new Date(), TZ, 'yyyy-MM');
  const kind = safe_(req.kind, 30) || '其他', lv = docLv_(req.lv);
  let bytes;
  try { bytes = Utilities.base64Decode(String(req.b64 || '')); } catch (e) { return { ok: false, error: 'bad_file' }; }
  if (!bytes.length || bytes.length > DOC_MAX) return { ok: false, error: 'too_big' };
  const file = docFolder_().createFile(Utilities.newBlob(bytes, String(req.mime || 'application/octet-stream').slice(0, 100), name));
  const lock = lock_(15000);
  if (!lock) { file.setTrashed(true); return { ok: false, error: 'busy' }; }
  try {
    docSheet_(ss).appendRow([month, kind, lv, name, file.getId(), bytes.length, safe_(me.listedName) || me.email, Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm')]);
  } finally { lock.releaseLock(); }
  return { ok: true, docs: readDocs_(ss, me, true) };
}
function docGet_(ss, req, me, lead) {
  const d = readDocs_(ss, me, lead).find(x => x.id === String(req.id || ''));
  if (!d) return { ok: false, error: 'no_permission' };
  const file = DriveApp.getFileById(d.id);
  if (!inDocFolder_(file)) return { ok: false, error: 'no_permission' };
  const blob = file.getBlob();
  const bytes = blob.getBytes();
  if (bytes.length > DOC_MAX) return { ok: false, error: 'too_big' };
  return { ok: true, name: d.name, mime: blob.getContentType(), b64: Utilities.base64Encode(bytes) };
}
/* ---------- 創價班年度企劃 ----------
 * 所有登入的人都能看。內容不在公開的 GitHub，只放在這個 Apps Script 專案的兩個檔案：
 * PlanData.html（企劃內容，JSON）、PlanPdf.html（原始 PDF，base64）。換年度時換掉這兩個檔案再部署。
 */
function planFile_(name) { return HtmlService.createTemplateFromFile(name).getRawContent().trim(); }
function planData_() { try { return JSON.parse(planFile_('PlanData')); } catch (e) { console.warn('讀不到年度企劃：' + e); return null; } }
function planPdf_() {
  const p = planData_();
  try { return { ok: true, name: (p ? p.year : '') + ' 創價班年度企劃.pdf', mime: 'application/pdf', b64: planFile_('PlanPdf') }; } catch (e) { return { ok: false, error: 'no_plan' }; }
}
/* ---------- 學生部年度企劃 ----------
 * 跟創價班一樣，登入的人都能看，內容不放公開的 GitHub：StudentData.html（JSON）、StudentPdf*.html（五份 PDF，base64）。
 */
const SPLAN_PDF = { '全年': ['StudentPdfYear', '學生部年度節奏'], '國中部': ['StudentPdfJunior', '國中部年度企劃'], '高中部': ['StudentPdfSenior', '高中部年度企劃'], '大學部': ['StudentPdfCollege', '大學部年度企劃'], '研究生部': ['StudentPdfGrad', '研究生部年度企劃'] };
function splanData_() { try { return JSON.parse(planFile_('StudentData')); } catch (e) { console.warn('讀不到學生部年度企劃：' + e); return null; } }
function splanPdf_(unit) {
  const f = Object.prototype.hasOwnProperty.call(SPLAN_PDF, unit) ? SPLAN_PDF[unit] : null, p = f && splanData_();
  if (!p) return { ok: false, error: 'no_plan' };
  try { return { ok: true, name: p.year + ' ' + f[1] + '.pdf', mime: 'application/pdf', b64: planFile_(f[0]) }; } catch (e) { return { ok: false, error: 'no_plan' }; }
}
function docDel_(ss, req, me) {
  if (!canApprove_(me)) return { ok: false, error: 'no_permission' };
  const lock = lock_(15000);
  if (!lock) return { ok: false, error: 'busy' };
  try {
    const sh = docSheet_(ss);
    if (sh.getLastRow() >= 2) {
      const ids = sh.getRange(2, 5, sh.getLastRow() - 1, 1).getDisplayValues().map(r => String(r[0]).trim());
      const i = ids.indexOf(String(req.id || ''));
      if (i >= 0) { try { const f = DriveApp.getFileById(ids[i]); if (inDocFolder_(f)) f.setTrashed(true); } catch (e) {} sh.deleteRow(i + 2); }
    }
  } finally { lock.releaseLock(); }
  return { ok: true, docs: readDocs_(ss, me, true) };
}

/* ---------- 廣布目標、今年新簽卡 ----------
 * 從學會會員系統匯出的 地區目標.csv、簽卡名單.csv，用「檔案 → 匯入 → 插入新工作表」匯進這份試算表，
 * 分頁名稱分別改成「地區目標」「簽卡名單」。每個人只看到自己範圍內的合計。
 */
const GOAL_ITEMS = ['個人資料卡', '御本尊', 'My創新', '實動會員數'];
function goalsFor_(ss, me, inScope) {
  try {
    const num = v => Number(String(v || '').replace(/[^\d.-]/g, '')) || 0;
    const rows = tabOnce_(ss, '地區目標');
    let goals = null;
    if (rows.length) {
      const isTotal = r => /合計|總計/.test([r['本部'], r['支部'], r['地區']].join(''));
      const total = rows.filter(isTotal), unit = rows.filter(r => !isTotal(r));
      const use = me.scope === '全區' && total.length ? total : unit.filter(r => inScope({ hq: r['本部'], br: r['支部'], area: r['地區'] }));
      goals = GOAL_ITEMS.map(n => {
        const rs = use.filter(r => String(r['項目'] || '').replace(/\s/g, '').toLowerCase() === n.toLowerCase());
        const sum = k => rs.reduce((a, r) => a + num(r[k]), 0);
        return { n: n, a: sum('男子部達成'), g: sum('男子部目標'), a4: sum('四部達成'), g4: sum('四部目標') };
      }).filter(x => x.g || x.a);
    }
    const signs = readTab_(ss, '簽卡名單');
    let sign = null;
    if (signs.length) {
      const y = Utilities.formatDate(new Date(), TZ, 'yyyy');
      sign = signs.filter(r => r['姓名'] && inScope({ hq: r['本部'], br: r['支部'], area: r['地區'] }) && (!r['建立日期'] || String(r['建立日期']).indexOf(y) >= 0)).length;
    }
    return { goals: goals, sign: sign };
  } catch (e) { return { goals: null, sign: null }; }
}

/* ---------- 傳達重點 ----------
 * 分頁「傳達重點」：區級從上傳的 PDF 挑出來、整理好要公開的段落，一段一列。
 * 給誰看：全體（所有登入的人）、幹部（地區級以上幹部）、區級。
 * 同一份來源檔重新整理時，舊的那幾列會整批換掉。
 */
// 「這個月要做的事」也存在這裡：來源檔ID = todo:yyyy-MM，標題 = 那一條
const HL_HEAD = ['月份', '來源檔ID', '來源檔名', '標題', '內容', '給誰看', '排序', '發布人', '時間', '一句重點', '主題'];
const HL_TOPIC = ['座談會', '廣布目標', '活動日程', '其他'];
const HL_AUD = ['全體', '幹部', '區級'];
function hlSheet_(ss) {
  let sh = ss.getSheetByName('傳達重點');
  if (!sh) { sh = ss.insertSheet('傳達重點'); sh.getRange(1, 1, 1, HL_HEAD.length).setValues([HL_HEAD]).setFontWeight('bold'); sh.setFrozenRows(1); sh.getRange('A:A').setNumberFormat('@'); sh.setColumnWidth(5, 480); }
  if (sh.getMaxColumns() < HL_HEAD.length) sh.insertColumnsAfter(sh.getMaxColumns(), HL_HEAD.length - sh.getMaxColumns());
  const h = sh.getRange(1, 1, 1, HL_HEAD.length).getDisplayValues()[0];
  HL_HEAD.forEach((k, i) => { if (!String(h[i]).trim()) sh.getRange(1, i + 1).setValue(k).setFontWeight('bold'); });
  return sh;
}
const hlAud_ = a => HL_AUD.indexOf(String(a || '').trim()) >= 0 ? String(a).trim() : '幹部';
const hlCanSee_ = (aud, me, lead) => aud === '全體' || (aud === '幹部' ? (me.scope === '全區' || lead) : me.scope === '全區');
function readHls_(ss, me, lead) {
  try {
    const sh = ss.getSheetByName('傳達重點');
    if (!sh || sh.getLastRow() < 2) return [];
    return sh.getRange(2, 1, sh.getLastRow() - 1, Math.min(HL_HEAD.length, sh.getMaxColumns())).getDisplayValues().map(r => ({
      month: String(r[0]).trim(), doc: String(r[1]).trim(), src: String(r[2]).trim(), t: String(r[3]).trim(), c: String(r[4]), aud: hlAud_(r[5]), n: Number(r[6]) || 0, by: String(r[7]).trim(), at: String(r[8]).trim(), s: String(r[9] || '').trim(), k: HL_TOPIC.indexOf(String(r[10] || '').trim()) >= 0 ? String(r[10]).trim() : ''
    })).filter(h => h.t && hlCanSee_(h.aud, me, lead)).sort((a, b) => b.month.localeCompare(a.month) || a.doc.localeCompare(b.doc) || a.n - b.n);
  } catch (e) { return []; }
}
function hlSave_(ss, req, me) {
  if (!canApprove_(me)) return { ok: false, error: 'no_permission' };
  const doc = String(req.doc || '').slice(0, 100);
  if (!doc) return { ok: false, error: 'bad_request' };
  if (/^todo:/.test(doc) && doc !== 'todo:' + req.month) return { ok: false, error: 'bad_request' };
  const month = /^\d{4}-\d{2}$/.test(req.month) ? req.month : Utilities.formatDate(new Date(), TZ, 'yyyy-MM');
  const src = safe_(req.src, 120), by = safe_(me.listedName) || me.email, at = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
  const items = (Array.isArray(req.items) ? req.items : []).slice(0, 80).map((x, i) => [month, doc, src, safe_(x.t, 100), String(x.c || '').replace(/^[=+\-@]+/, '').slice(0, 20000), hlAud_(x.aud), i + 1, by, at, safe_(x.s, 120), HL_TOPIC.indexOf(x.k) >= 0 ? x.k : '']).filter(r => r[3]);
  const lock = lock_(15000);
  if (!lock) return { ok: false, error: 'busy' };
  try {
    const sh = hlSheet_(ss);
    if (sh.getLastRow() >= 2) {
      const ids = sh.getRange(2, 2, sh.getLastRow() - 1, 1).getDisplayValues().map(r => String(r[0]).trim());
      for (let i = ids.length - 1; i >= 0; i--) if (ids[i] === doc) sh.deleteRow(i + 2);
    }
    if (items.length) {
      const r0 = sh.getLastRow() + 1;
      sh.getRange(r0, 5, items.length, 1).setNumberFormat('@'); sh.getRange(r0, 10, items.length, 1).setNumberFormat('@');
      sh.getRange(r0, 1, items.length, HL_HEAD.length).setValues(items);
    }
  } finally { lock.releaseLock(); }
  return { ok: true, hls: readHls_(ss, me, true) };
}

/* ---------- 關懷紀錄（電訪、家訪）----------
 * 分頁「關懷紀錄」：一次電訪或家訪一列。
 * 看得到的人：範圍包含這位夥伴的幹部（他的地區、支部、本部幹部和區級）；部員看不到，也看不到寫自己的紀錄。
 * 刪除：寫的人自己，或區級。
 */
// 目前挑戰目標、祈求目標：寫的是被關心那位夥伴的目標，最新一筆有寫的就是他現在的目標
const CARE_HEAD = ['日期', '姓名', '本部', '支部', '地區', '方式', '內容', '記錄人', '記錄時間', '下次聯絡', '目前挑戰目標', '祈求目標'];
// 失聯／恢復：標記狀態用，不算關心過；最新一筆決定這個人現在是不是失聯
const CARE_KINDS = ['電訪', '家訪', '見面', '訊息', '其他', '失聯', '恢復'];
function careSheet_(ss) {
  let sh = ss.getSheetByName('關懷紀錄');
  if (!sh) {
    sh = ss.insertSheet('關懷紀錄');
    sh.getRange(1, 1, 1, CARE_HEAD.length).setValues([CARE_HEAD]).setFontWeight('bold').setBackground('#1F4AA8').setFontColor('#ffffff');
    sh.setFrozenRows(1); sh.getRange('A:A').setNumberFormat('@'); sh.setColumnWidth(7, 360);
  }
  if (sh.getMaxColumns() < CARE_HEAD.length) sh.insertColumnsAfter(sh.getMaxColumns(), CARE_HEAD.length - sh.getMaxColumns());
  const h = sh.getRange(1, 1, 1, CARE_HEAD.length).getDisplayValues()[0];
  CARE_HEAD.forEach((k, i) => { if (i >= 9 && String(h[i]).trim() !== k) sh.getRange(1, i + 1).setValue(k).setFontWeight('bold'); });
  return sh;
}
/* 下次聯絡的約定：寫在那筆關懷紀錄同一列，跟著「對象＋負責人」走。
 * 別的幹部新增紀錄不會動到它；要負責人（或區級）按完成、改期、取消、交接才會變。
 * 舊紀錄沒有這幾欄：約定算寫的人的；同一位幹部後來又寫過一筆，才算聯絡過了。 */
const CARE_MORE = ['人員ID', '紀錄ID', '提醒負責人', '負責人帳號', '提醒狀態', '提醒處理'];
const careMark_ = k => k === '失聯' || k === '恢復';
function careRows_(ss, px) {
  const sh = ss.getSheetByName('關懷紀錄');
  if (!sh || sh.getLastRow() < 2) return [];
  const C = cols_(sh, CARE_MORE, false);
  const all = sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getDisplayValues().map((r, i) => {
    const g = k => C[k] ? String(r[C[k] - 1] || '').trim() : '', s = j => String(r[j] === undefined ? '' : r[j]).trim();
    const c = { row: i + 2, d: dateOf_(s(0)), name: s(1), hq: s(2), br: s(3), area: s(4), kind: s(5), text: s(6), by: s(7), at: s(8), next: dateOf_(s(9)) || '', g1: s(10), g2: s(11),
      pid0: g('人員ID'), rid: g('紀錄ID'), own: g('提醒負責人') || s(7), mail: g('負責人帳號').toLowerCase(), st: g('提醒狀態'), log: g('提醒處理') };
    if (!c.d || !c.name) return null;
    c.w = who_(px, { pid: c.pid0, name: c.name, hq: c.hq, br: c.br, area: c.area });
    c.pid = c.w.p ? c.w.p.id : c.pid0;
    if (c.w.p) ['hq', 'br', 'area'].forEach(k => { c[k] = c.w.p[k]; });
    return c;
  }).filter(Boolean);
  const last = {}, k = c => (c.pid || c.name + '|' + norm_(c.area)) + '|' + c.by, t = c => c.d + ' ' + c.at;
  all.forEach(c => { if (c.rid || careMark_(c.kind)) return; const o = last[k(c)]; if (!o || t(c) >= t(o)) last[k(c)] = c; });
  all.forEach(c => { c.rem = !c.next ? '' : /完成/.test(c.st) ? 'done' : /取消/.test(c.st) ? 'cancel' : c.st || c.rid || last[k(c)] === c ? 'open' : 'done'; });
  return all;
}
const careMine_ = (c, me) => c.mail ? mailKey_(c.mail) === mailKey_(me.email) : !!c.own && (c.own === safe_(me.listedName) || c.own.toLowerCase() === me.email);
function readCares_(ss, inScope, px, me) {
  try {
    const from = Utilities.formatDate(new Date(Date.now() - 180 * 864e5), TZ, 'yyyy-MM-dd');
    const all = careRows_(ss, px).filter(inScope);
    // 半年內的紀錄，加上每人最新一筆有寫目標的（目標跟著人，不會因為太久沒寫就消失）、最新的失聯標記、還沒完成的約定
    const goalRow = {};
    const lostRow = {};
    all.forEach(c => {
      const k = c.pid || c.name + '|' + norm_(c.area);
      if (c.g1 || c.g2) { const o = goalRow[k]; if (!o || c.d + c.at >= o.d + o.at) goalRow[k] = c; }
      if (careMark_(c.kind)) { const o = lostRow[k]; if (!o || c.at > o.at || (c.at === o.at && c.row > o.row)) lostRow[k] = c; }
    });
    const keep = {}; Object.keys(goalRow).forEach(k => { keep[goalRow[k].row] = 1; }); Object.keys(lostRow).forEach(k => { keep[lostRow[k].row] = 1; });
    return all.filter(c => c.d >= from || keep[c.row] || c.rem === 'open').slice(-3000).map(c => {
      const o = { row: c.row, d: c.d, name: c.name, hq: c.hq, br: c.br, area: c.area, kind: c.kind, text: c.text, by: c.by, at: c.at, next: c.next, g1: c.g1, g2: c.g2, pid: c.pid };
      if (c.rid) o.rid = c.rid;
      if (c.next) { o.rem = c.rem; o.own = c.own; if (careMine_(c, me)) o.mine = 1; if (c.log) o.log = c.log; }
      if (!c.w.p) o.x = c.w.amb ? 'amb' : 'none';
      return o;
    });
  } catch (e) { console.warn('讀關懷紀錄失敗：' + e); return []; }
}
function careSet_(sh, C, row, o) { Object.keys(o).forEach(k => sh.getRange(row, C[k]).setValue(o[k])); }
const careLog_ = (c, txt) => (c.log ? c.log + '\n' : '') + now_('MM/dd HH:mm') + ' ' + txt;
function careAdd_(ss, req, me, px, inScope) {
  const w = who_(px, { pid: req.pid, name: String(req.name || '').trim(), area: req.area || '' }), p = w.p;
  if (!p && w.amb) return { ok: false, error: '這個地區有同名的夥伴，請重新整理網頁再寫一次' };
  if (!p || !inScope({ pid: p.id, name: p.name, hq: p.hq, br: p.br, area: p.area })) return { ok: false, error: 'no_permission' };
  const d = dateOf_(req.d) || now_('yyyy-MM-dd');
  const kind = CARE_KINDS.indexOf(req.kind) >= 0 ? req.kind : '其他';
  const text = safe_(String(req.text || '').replace(/\r/g, ''), 1000);
  const by = safe_(me.listedName) || me.email;
  const lock = lock_(15000);
  if (!lock) return { ok: false, error: 'busy' };
  try {
    const next = dateOf_(req.next) || '';
    const sh = careSheet_(ss), C = cols_(sh, CARE_MORE, true);
    // 這次聯絡完成了哪幾個約定：網站會送 done；舊版網站沒有送，照以前的規則，自己的舊約定算完成
    if (!careMark_(kind)) careRows_(ss, px).filter(c => c.pid === p.id && c.rem === 'open' && (careMine_(c, me) || me.scope === '全區') && (Array.isArray(req.done) ? req.done.indexOf(c.rid || 'r' + c.row) >= 0 : careMine_(c, me)))
      .forEach(c => careSet_(sh, C, c.row, { '提醒狀態': '已完成', '提醒處理': careLog_(c, by + ' 完成聯絡') }));
    const row = Array(sh.getLastColumn()).fill('');
    [d, p.name, p.hq, p.br, p.area, kind, text, by, now_(), next, safe_(req.g1, 200), safe_(req.g2, 200)].forEach((v, i) => { row[i] = v; });
    const more = { '人員ID': p.id, '紀錄ID': newId_('c'), '提醒負責人': next ? by : '', '負責人帳號': next ? me.email : '', '提醒狀態': next ? '待聯絡' : '' };
    Object.keys(more).forEach(k => { row[C[k] - 1] = more[k]; });
    sh.appendRow(row);
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return { ok: true, cares: readCares_(ss, inScope, px, me) };
}
/** 處理一個約定：act = done 完成／move 改期（next）／cancel 取消／hand 交接（to） */
function careRem_(ss, req, me, px, inScope, rows) {
  const by = safe_(me.listedName) || me.email;
  const to = req.act === 'hand' ? careTo_(ss, req, me, px, inScope, rows, true) : null;
  if (to && !to.ok) return to;
  const r = withLock_(15000, () => {
    const c = careRows_(ss, px).find(x => (x.rid || 'r' + x.row) === String(req.rid || '') && x.name === String(req.name || ''));
    if (!c || c.rem !== 'open') return { ok: false, error: 'changed' };
    if (!inScope(c) || !(careMine_(c, me) || me.scope === '全區')) return { ok: false, error: 'no_permission' };
    if (to && c.pid !== req.pid) return { ok: false, error: 'bad_request' };
    const sh = careSheet_(ss), C = cols_(sh, CARE_MORE, true), id = c.rid ? {} : { '紀錄ID': newId_('c'), '人員ID': c.pid, '提醒負責人': c.own };
    if (req.act === 'done') careSet_(sh, C, c.row, Object.assign(id, { '提醒狀態': '已完成', '提醒處理': careLog_(c, by + ' 完成聯絡') }));
    else if (req.act === 'cancel') careSet_(sh, C, c.row, Object.assign(id, { '提醒狀態': '已取消', '提醒處理': careLog_(c, by + ' 取消 ' + c.next + ' 的約定') }));
    else if (req.act === 'move') {
      const next = dateOf_(req.next); if (!next) return { ok: false, error: 'bad_request' };
      sh.getRange(c.row, 10).setValue(next);
      careSet_(sh, C, c.row, Object.assign(id, { '提醒狀態': '待聯絡', '提醒處理': careLog_(c, by + ' 改期 ' + c.next + ' → ' + next) }));
    } else if (req.act === 'hand') careSet_(sh, C, c.row, Object.assign(id, { '提醒負責人': to.name, '負責人帳號': to.email, '提醒狀態': '待聯絡', '提醒處理': careLog_(c, by + ' 交接 ' + c.own + ' → ' + to.name) }));
    else return { ok: false, error: 'bad_request' };
    return { ok: true };
  });
  if (!r) return { ok: false, error: 'busy' };
  return Object.assign({}, r, { cares: readCares_(ss, inScope, px, me) });
}
/** 可以交接給誰：登入名單上、範圍包含這位夥伴的幹部。不把信箱傳出去，用代碼 */
function careTo_(ss, req, me, px, inScope, rows, one) {
  const p = px.byId[req.pid];
  if (!p || !inScope({ pid: p.id, name: p.name, hq: p.hq, br: p.br, area: p.area })) return { ok: false, error: 'no_permission' };
  const sec = sessSecret_(), list = [];
  readTab_(ss, '登入名單').forEach(u => {
    const email = mailOf_(u); if (!email || mailKey_(email) === mailKey_(me.email)) return;
    const o = meOf_(u, email, '', rows).me;
    if (!o || !o.listedName || o.listedName === p.name || !scopeFn_(o)(p) || !(o.scope === '全區' || (o.role && !/部員|會員/.test(o.role)))) return;
    list.push({ k: hash_(sec + email), name: safe_(o.listedName), role: o.role, email: email });
  });
  if (one) { const x = list.find(y => y.k === req.to); return x ? { ok: true, name: x.name, email: x.email } : { ok: false, error: 'bad_request' }; }
  return { ok: true, to: list.map(x => ({ k: x.k, name: x.name, role: x.role })) };
}
function careDel_(ss, req, me, px, inScope) {
  const lock = lock_(15000);
  if (!lock) return { ok: false, error: 'busy' };
  try {
    const sh = ss.getSheetByName('關懷紀錄'), row = Number(req.row) || 0, changed = () => ({ ok: false, error: 'changed', cares: readCares_(ss, inScope, px, me) });
    const c = careRows_(ss, px).find(x => x.row === row);
    if (!sh || !c) return changed();
    if (c.name !== String(req.name || '').trim() || c.at !== String(req.at || '').trim() || (req.rid && c.rid !== req.rid)) return changed();
    const mine = !!me.listedName && c.by === safe_(me.listedName);
    if (!(me.scope === '全區' || mine) || !inScope(c)) return { ok: false, error: 'no_permission' };
    sh.deleteRow(row);
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return { ok: true, cares: readCares_(ss, inScope, px, me) };
}

/**
 * 網站在某場活動打勾／取消打勾。
 * req = { action:'checkin', eid:場次ID, d:'2026-12-28', ev:'四部區會', cid:這台裝置, items:[{ pid:人員ID, on, seq }] }
 * 只能登記自己範圍內、名單上有的人。同一筆重複送不會重複寫；同一台裝置比較舊的操作晚到，不會蓋掉新的。
 * 舊版網站沒有送 ID：用日期＋活動名稱、姓名＋地區對，對不出唯一一個就不寫。
 */
function checkin_(ss, req, me, px, inScope) {
  const d = dateOf_(req.d), ev = evN_(req.ev).slice(0, 100).replace(/^[=+\-@\s]+/, '');
  if (!d || !ev) return { ok: false, error: 'bad_event' };
  const ex = evIndex_(ss), eid = String(req.eid || '');
  if (eid && !ex.byId[eid] && eid !== oid_(d, ev)) return { ok: false, error: 'bad_event' };
  const got = evOf_(ex, eid, d, ev);
  if (got.amb) return { ok: false, error: '這一天有同名的活動，請重新整理網頁，選對時間再點' };
  const e = got.e;
  if (!evSee_(e, me, inScope)) return { ok: false, error: 'no_permission' };
  const items = (req.items || []).slice(0, 800);
  const cache = CacheService.getScriptCache(), sk = req.cid ? 'sq_' + hash_(req.cid + '|' + e.id) : '';
  const lock = lock_(15000);
  if (!lock) return { ok: false, error: 'busy' };
  var out;
  try {
    let sh = ss.getSheetByName('出席紀錄');
    if (!sh) { sh = ss.insertSheet('出席紀錄'); sh.getRange(1, 1, 1, REC_HEAD.length).setValues([REC_HEAD]).setFontWeight('bold'); sh.setFrozenRows(1); sh.getRange('A:A').setNumberFormat('@'); }
    const C = cols_(sh, REC_IDS, true);
    const h = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(x => String(x).trim());
    const col = k => h.indexOf(k);
    const data = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, h.length).getDisplayValues() : [];
    const have = {}, fill = [];
    data.forEach((r, i) => {
      const g = k => String(r[col(k)] || '').trim(), d0 = dateOf_(g('日期')), e0 = g('場次ID');
      if (e0 ? e0 !== e.id : evOf_(ex, '', d0, g('活動'), g('開始時間')).e.id !== e.id) return;
      const pid = g('人員ID') || (who_(px, { name: g('姓名'), hq: g('本部'), br: g('支部'), area: g('地區') }).p || {}).id;
      if (!pid) return;
      (have[pid] = have[pid] || []).push(i + 2);
      if (!g('人員ID') || !e0) fill.push([i + 2, pid]);
    });
    let last = {}; if (sk) try { last = JSON.parse(cache.get(sk) || '{}'); } catch (x) {}
    const stamp = now_(), add = [], del = [], skippedNames = [], skippedIds = [];
    let stale = 0;
    items.forEach(it => {
      const name = String(it.name || '').trim();
      let w = who_(px, { pid: it.pid, name: name, area: it.area || '' });
      // 舊版網站：本部、支部幹部名單上沒有地區，送來的是分組名稱，就改用「範圍內只有一位同名」來對
      if (!w.p && !w.amb && !it.pid) { const same = (w.none || []).filter(inScope); if (same.length === 1) w = { p: same[0] }; }
      const p = w.p;
      if (!p || !inScope(p)) { skippedNames.push(p ? p.name : name); skippedIds.push(it.pid || ''); return; }
      const seq = Number(it.seq) || 0;
      if (seq && last[p.id] > seq) { stale++; return; }
      if (seq) last[p.id] = seq;
      if (it.on && !have[p.id]) {
        const v = { '日期': e.d, '活動': e.t, '姓名': p.name, '本部': p.hq, '支部': p.br, '地區': p.area, '登記人': safe_(me.name) || me.email, '登記時間': stamp, '人員ID': p.id, '場次ID': e.id, '開始時間': e.s || '' };
        add.push([p.id, h.map(c => v[c] ?? '')]); have[p.id] = [];
      } else if (!it.on && have[p.id]) {
        have[p.id].forEach(r => del.push(r)); delete have[p.id];
        for (let i = add.length - 1; i >= 0; i--) if (add[i][0] === p.id) add.splice(i, 1);
      }
    });
    // 這一場的舊列順手補上 ID（只填空格），再刪、再加
    fill.slice(0, 60).forEach(([r, pid]) => { sh.getRange(r, C['人員ID']).setValue(pid); sh.getRange(r, C['場次ID']).setValue(e.id); });
    del.sort((a, b) => b - a).forEach(r => sh.deleteRow(r));
    if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, h.length).setValues(add.map(x => x[1]));
    if (!e.reg && /^[gz]/.test(e.id)) evPut_(ss, [e]);
    SpreadsheetApp.flush();
    if (sk) try { cache.put(sk, JSON.stringify(last), 21600); } catch (x) {}
    if (add.length || del.length) PropertiesService.getScriptProperties().setProperty('att_dirty', '1');
    out = { ok: true, eid: e.id, at: Date.now(), added: add.length, removed: del.length, stale: stale, skipped: skippedNames.length, skippedNames: skippedNames.slice(0, 30), skippedIds: skippedIds };
    out.recs = readRecs_(ss, inScope, px);
  } finally { lock.releaseLock(); }
  try { attSummaryMaybe_(ss); } catch (x) {}
  return out;
}

// 出席總表、個人出席表：點名鎖放開以後才重排；30 秒內最多一次，同時只有一個人在排（其他人直接略過，下次再排）
function attSummaryMaybe_(ss) {
  const pr = PropertiesService.getScriptProperties();
  if (pr.getProperty('att_dirty') !== '1') return;
  if (Date.now() - Number(pr.getProperty('att_sum_at') || 0) < 30000) return;
  const cache = CacheService.getScriptCache();
  if (cache.get('att_sum_busy')) return;
  cache.put('att_sum_busy', '1', 120);
  try { pr.setProperty('att_dirty', '0'); pr.setProperty('att_sum_at', String(Date.now())); attSummary_(ss); }
  catch (e) { pr.setProperty('att_dirty', '1'); }
  finally { cache.remove('att_sum_busy'); }
}

/**
 * 「出席總表」分頁：每場活動一列，最新的在最上面。每次點名後自動重排，不要手動改這個分頁（改了下次會被蓋掉）。
 * 想重排也可以在編輯器選 rebuildAttSummary 按執行。
 */
function rebuildAttSummary() { PropertiesService.getScriptProperties().setProperty('att_sum_at', String(Date.now())); PropertiesService.getScriptProperties().setProperty('att_dirty', '0'); attSummary_(SpreadsheetApp.getActiveSpreadsheet()); }
function attSummary_(ss) {
  const px = pindex_(roster_(ss, readTab_(ss, '名單')));
  const recs = recRows_(ss, px).map(r => ({ d: r.d, ev: r.ev, s: r.s, p: r.p, eid: r.eid, pid: r.pid, name: r.name, hq: r.unit.hq, br: r.unit.br, area: r.unit.area })).filter(r => r.ev);
  const g = {};
  recs.forEach(r => { (g[r.eid] = g[r.eid] || []).push(r); });
  const sk = k => g[k][0].d + ' ' + (g[k][0].s || '') + ' ' + g[k][0].ev;
  const keys = Object.keys(g).sort((a, b) => sk(b).localeCompare(sk(a)));
  try { personSheet_(px.list, keys, g); } catch (e) { console.warn('個人出席表重排失敗：' + e); }
  // 後面三欄是新加的，前面七欄的位置不變
  const head = ['日期', '活動', '人數', '中清本部', '中興本部', '區級／其他', '出席名單（依地區）', '開始時間', '地點', '場次ID'];
  const rows = keys.map(k => {
    const rs = g[k], by = {};
    rs.forEach(r => { const u = r.area ? norm_(r.area) : r.br ? norm_(r.br) + '支部幹部' : r.hq ? norm_(r.hq) + '本部幹部' : '區幹部'; (by[u] = by[u] || []).push(r.name); });
    const n = h => rs.filter(r => norm_(r.hq) === h).length;
    return [rs[0].d, rs[0].ev, rs.length, n('中清'), n('中興'), rs.length - n('中清') - n('中興'), Object.keys(by).map(u => u + '：' + by[u].join('、')).join('\n'), rs[0].s || '', rs[0].p || '', k];
  });
  let sh = ss.getSheetByName('出席總表');
  if (sh && sh.getMaxColumns() < head.length) sh.insertColumnsAfter(sh.getMaxColumns(), head.length - sh.getMaxColumns());
  if (!sh) { sh = ss.insertSheet('出席總表'); sh.setFrozenRows(1); sh.setColumnWidth(2, 240); sh.setColumnWidth(7, 520); }
  sh.clearContents();
  sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#1F4AA8').setFontColor('#ffffff');
  if (rows.length) { sh.getRange(2, 1, rows.length, 1).setNumberFormat('@'); sh.getRange(2, 8, rows.length, 3).setNumberFormat('@'); sh.getRange(2, 1, rows.length, head.length).setValues(rows).setVerticalAlignment('top'); sh.getRange(2, 7, rows.length, 1).setWrap(true); }
}
/**
 * 「個人出席表」分頁：名單上每人一列，右邊每場活動一欄（最新的在最左邊），有來就打 ✓。
 * 跟出席總表一樣，每次點名後整張重寫，不要手動改。最多放最近 150 場。
 */
function personSheet_(roster, keys, g) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ev = keys.slice(0, 150), hit = {}, cnt = {};
  ev.forEach((k, i) => { const l = g[k][0].d + '|' + g[k][0].ev; cnt[l] = (cnt[l] || 0) + 1; g[k].forEach(r => { if (r.pid) (hit[r.pid] = hit[r.pid] || {})[i] = 1; }); });
  const head = ['本部', '支部', '地區', '組', '姓名', '職務', '出席場數'].concat(ev.map(k => { const e = g[k][0]; return e.d.slice(5).replace('-', '/') + ' ' + (cnt[e.d + '|' + e.ev] > 1 && e.s ? e.s + ' ' : '') + e.ev; }));
  const rows = roster.filter(p => p.name).map(p => { const h = hit[p.id] || {}; return [p.hq, p.br, p.area, p.grp, p.name, p.role, Object.keys(h).length].concat(ev.map((_, i) => h[i] ? '✓' : '')); });
  let sh = ss.getSheetByName('個人出席表');
  if (!sh) { sh = ss.insertSheet('個人出席表'); }
  sh.clear();
  if (sh.getMaxColumns() < head.length) sh.insertColumnsAfter(sh.getMaxColumns(), head.length - sh.getMaxColumns());
  sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#1F4AA8').setFontColor('#ffffff').setWrap(true).setVerticalAlignment('top');
  if (rows.length) { sh.getRange(2, 1, rows.length, head.length).setValues(rows); if (ev.length) sh.getRange(2, 8, rows.length, ev.length).setHorizontalAlignment('center'); }
  sh.setFrozenRows(1); sh.setFrozenColumns(5);
  if (ev.length) sh.setColumnWidths(8, ev.length, 90);
}

/** 確認 Google 登入的身分證明是真的、是給這個網站的 */
function verifyToken_(tok) {
  if (!tok) throw new Error('no_token');
  if (/^s1\./.test(tok)) return sessCheck_(tok);
  const cache = CacheService.getScriptCache();
  const key = 'tok_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, tok));
  const hit = cache.get(key);
  if (hit) return JSON.parse(hit);
  const res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(tok), { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('bad_token');
  const t = JSON.parse(res.getContentText());
  if (t.aud !== CLIENT_ID) throw new Error('bad_client');
  if (['accounts.google.com', 'https://accounts.google.com'].indexOf(t.iss) < 0) throw new Error('bad_issuer');
  if (String(t.email_verified) !== 'true') throw new Error('email_not_verified');
  if (Number(t.exp) * 1000 < Date.now()) throw new Error('expired');
  const who = { email: String(t.email).toLowerCase(), name: String(t.name || '') };
  cache.put(key, JSON.stringify(who), Math.max(60, Math.min(3000, Number(t.exp) - Math.floor(Date.now() / 1000))));
  return who;
}

/* ---------- 記住登入（同一支手機 30 天） ----------
 * 第一次用 Google 登入後，發一張自己簽名的「登入證」存在手機。之後打開網站用它就能進來，
 * 每次還是會重新查「登入名單」：把人從登入名單刪掉，他下一次打開就進不來。
 * 手機遺失：把那個人從登入名單刪掉；或在編輯器執行 resetSessions()，所有人都要重新用 Google 登入。
 */
const SESS_DAYS = 30;
function sessSecret_(reset) {
  const props = PropertiesService.getScriptProperties();
  let s = props.getProperty('sess_secret');
  if (!s || reset) { s = Utilities.getUuid() + Utilities.getUuid(); props.setProperty('sess_secret', s); }
  return s;
}
const b64u_ = v => Utilities.base64EncodeWebSafe(v).replace(/=+$/, '');
const sig_ = p => b64u_(Utilities.computeHmacSha256Signature(p, sessSecret_()));
function sessMake_(email) {
  const p = b64u_(Utilities.newBlob(JSON.stringify({ e: email, x: Date.now() + SESS_DAYS * 864e5 })).getBytes());
  return 's1.' + p + '.' + sig_(p);
}
function sessCheck_(tok) {
  const parts = String(tok).split('.');
  if (parts.length !== 3 || parts[0] !== 's1') throw new Error('bad_token');
  const want = sig_(parts[1]);
  let diff = want.length ^ parts[2].length;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ (parts[2].charCodeAt(i) || 0);
  if (diff) throw new Error('bad_token');
  const p = parts[1] + '==='.slice((parts[1].length + 3) % 4);
  const o = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(p)).getDataAsString());
  if (!o.e || !(o.x > Date.now())) throw new Error('expired');
  return { email: String(o.e).toLowerCase(), name: '' };
}
/** 手機遺失或要大家重新登入時，在編輯器選 resetSessions 按「執行」 */
function resetSessions() { sessSecret_(true); Logger.log('已讓所有手機的「記住登入」失效，大家下次要重新用 Google 登入'); }

/* ---------- 登入申請 ----------
 * 不在登入名單的人登入後，可以在網站填姓名送出申請，寫在「登入申請」分頁。
 * 範圍是全區的人在網站上看到申請，對照名單選是哪一位，按核准就加進登入名單（職務、範圍、本部、支部、地區都直接填好）。
 */
const APP_HEAD = ['申請時間', 'Gmail', '姓名', '單位', '說明', '狀態', '處理人', '處理時間'];
function appSheet_(ss) {
  let sh = ss.getSheetByName('登入申請');
  if (!sh) { sh = ss.insertSheet('登入申請'); sh.getRange(1, 1, 1, APP_HEAD.length).setValues([APP_HEAD]).setFontWeight('bold'); sh.setFrozenRows(1); }
  return sh;
}
function appRows_(ss) {
  const sh = ss.getSheetByName('登入申請');
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, APP_HEAD.length).getDisplayValues().map((r, i) => ({ row: i + 2, at: r[0], email: String(r[1]).trim().toLowerCase(), name: String(r[2]).trim(), unit: String(r[3]).trim(), note: String(r[4]).trim(), st: String(r[5]).trim() || '待審' }));
}
function appStatus_(ss, email) { try { const a = appRows_(ss).filter(x => x.email === email).pop(); return a ? a.st : ''; } catch (e) { return ''; } }
function applySave_(ss, email, req) {
  const name = safe_(req.name, 20).replace(/\s/g, ''), unit = safe_(req.unit, 40), note = safe_(req.note, 100);
  if (!name) return { ok: false, error: 'bad_request' };
  const lock = lock_(10000);
  if (!lock) return { ok: false, error: 'busy' };
  try {
    const sh = appSheet_(ss), all = appRows_(ss);
    const mine = all.filter(x => x.email === email).pop();
    if (mine && mine.st === '拒絕') return { ok: false, error: 'rejected' };
    if (!mine && all.filter(x => x.st === '待審').length >= 200) return { ok: false, error: 'busy' };
    const v = [Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), email, name, unit, note, '待審', '', ''];
    if (mine) sh.getRange(mine.row, 1, 1, v.length).setValues([v]); else sh.appendRow(v);
  } finally { lock.releaseLock(); }
  return { ok: true, applied: '待審' };
}
const scopeOf_ = r => r.area ? '地區' : r.br ? '支部' : r.hq ? '本部' : '全區';
function nameCands_(rows, name) {
  const all = rows.map(r => ({ name: pick_(r, ['姓名']), role: pick_(r, ['職務']) || '部員', hq: pick_(r, ['本部']), br: pick_(r, ['支部']), area: pick_(r, ['地區']) })).filter(r => r.name);
  let c = all.filter(r => r.name === name);
  if (!c.length) c = all.filter(r => r.name.length === name.length && [...r.name].filter((ch, i) => ch !== name[i]).length === 1);
  return c.slice(0, 6).map(r => Object.assign(r, { scope: scopeOf_(r) }));
}
function readApps_(ss, rows) {
  try { return appRows_(ss).filter(a => a.st === '待審').map(a => ({ email: a.email, name: a.name, unit: a.unit, note: a.note, at: a.at, cands: nameCands_(rows, a.name) })); } catch (e) { return []; }
}
// 核准新人：只有區男子部長、區男子部企劃長（範圍要是全區；職務可以寫成「區男子部長」「區企劃長」等）
const canApprove_ = me => me.scope === '全區' && String(me.role || '').split(/[、,，\/\s]+/).some(r => !/副/.test(r) && /^(台中)?中?區(男子部長|男子部企劃長|企劃長)$/.test(r));
function appDecide_(ss, req, me, rows, ok) {
  if (!canApprove_(me)) return { ok: false, error: 'no_permission' };
  const email = String(req.email || '').trim().toLowerCase();
  const lock = lock_(10000);
  if (!lock) return { ok: false, error: 'busy' };
  try {
    const a = appRows_(ss).filter(x => x.email === email && x.st === '待審').pop();
    if (!a) return { ok: false, error: 'changed', apps: readApps_(ss, rows) };
    if (ok) {
      let pick;
      if (req.all) pick = { name: a.name, role: safe_(req.role, 20) || '區級幹部', hq: '', br: '', area: '', scope: '全區' };
      else { pick = nameCands_(rows, a.name)[Number(req.pick)]; if (!pick) return { ok: false, error: 'bad_request' }; }
      const sh = ss.getSheetByName('登入名單');
      const users = readTab_(ss, '登入名單');
      if (findUser_(users, email) < 0) {
        const h = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(x => String(x).trim());
        const val = { 'Gmail': email, '姓名': pick.name, '職務': pick.role, '範圍': pick.scope, '本部': pick.hq, '支部': pick.br, '地區': pick.area };
        const gi = h.findIndex(x => /^(gmail|email|信箱)$/i.test(x));
        const out = h.map((k, i) => i === gi ? email : (k in val && k !== 'Gmail' ? val[k] : ''));
        if (gi < 0) return { ok: false, error: 'bad_sheet' };
        sh.appendRow(out);
      }
    }
    appSheet_(ss).getRange(a.row, 6, 1, 3).setValues([[ok ? '核准' : '拒絕', safe_(me.listedName) || me.email, Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm')]]);
  } finally { lock.releaseLock(); }
  return { ok: true, apps: readApps_(ss, rows) };
}

/* ---------- 登入狀況（只給區男子部長、區男子部企劃長） ---------- */
function adminLogins_(ss, me) {
  if (!canApprove_(me)) return { ok: false, error: 'no_permission' };
  const users = readTab_(ss, '登入名單').map(u => ({
    email: mailOf_(u), name: pick_(u, ['姓名']), role: pick_(u, ['職務']),
    scope: pick_(u, ['範圍', '層級']), unit: [pick_(u, ['本部']), pick_(u, ['支部']), pick_(u, ['地區'])].filter(Boolean).join(' '),
    last: pick_(u, ['最後登入']), n: Number(pick_(u, ['登入次數'])) || 0
  })).filter(u => u.email);
  const ok = new Set(users.map(u => mailKey_(u.email))), den = {};
  readTab_(ss, '未開通登入').forEach(r => {
    const e = pick_(r, ['Gmail']).toLowerCase(), t = pick_(r, ['時間']);
    if (!e || ok.has(mailKey_(e))) return;
    den[e] = den[e] || { email: e, n: 0, last: '' }; den[e].n++; if (t > den[e].last) den[e].last = t;
  });
  const apps = {}; try { appRows_(ss).forEach(a => { apps[a.email] = a.st; }); } catch (e) {}
  return { ok: true, users: users, denied: Object.values(den).map(d => Object.assign(d, { app: apps[d.email] || '' })).sort((a, b) => b.last.localeCompare(a.last)).slice(0, 100) };
}

/* ---------- 資料日期 ----------
 * 名單、地區目標：內容一有變動就記下那天（存在指令碼屬性），不用自己填日期。
 * 出席：看「出席」分頁裡最新的月份。
 */
function changedOn_(key, rows) {
  try {
    const props = PropertiesService.getScriptProperties();
    const h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(rows))).slice(0, 16);
    const old = String(props.getProperty('fresh_' + key) || '').split('|');
    if (old[0] === h && old[1]) return old[1];
    const d = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
    props.setProperty('fresh_' + key, h + '|' + d);
    return d;
  } catch (e) { return ''; }
}
function freshness_(ss, rows) {
  let att = '';
  try { tabOnce_(ss, '出席').forEach(r => { const m = monthOf_(r['月份']); if (m && m > att) att = m; }); } catch (e) {}
  const goals = tabOnce_(ss, '地區目標');
  return { roster: rows.length ? changedOn_('roster', rows) : '', att: att, goals: goals.length ? changedOn_('goals', goals) : '' };
}

/* ---------- 自動備份 ----------
 * 每週一次：有人登入時，如果上次備份超過 7 天，就把整份名單試算表複製一份到
 * 雲端硬碟「中區男子部名單備份（勿外流）」資料夾，只留最近 8 份。資料夾不要共用給別人。
 * 要馬上備份：在編輯器選 backupNow 按「執行」。
 */
const BACKUP_KEEP = 8;
function backupFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('backup_folder');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  const f = DriveApp.createFolder('中區男子部名單備份（勿外流）');
  props.setProperty('backup_folder', f.getId());
  return f;
}
function backupNow(weekly) {
  const props = PropertiesService.getScriptProperties();
  const due = () => Date.now() - Number(props.getProperty('backup_at') || 0) >= 7 * 864e5;
  if (weekly === false && !due()) return '';
  const lock = lock_(1000);
  if (!lock) return '';
  try {
    if (weekly === false && !due()) return '';
    props.setProperty('backup_at', String(Date.now()));
    const ss = SpreadsheetApp.getActiveSpreadsheet(), folder = backupFolder_();
    const name = ss.getName() + ' 備份 ' + Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
    DriveApp.getFileById(ss.getId()).makeCopy(name, folder);
    const files = []; const it = folder.getFiles(); while (it.hasNext()) files.push(it.next());
    files.sort((a, b) => b.getDateCreated() - a.getDateCreated()).slice(BACKUP_KEEP).forEach(f => { try { f.setTrashed(true); } catch (e) {} });
    if (typeof Logger !== 'undefined') Logger.log('已備份：' + folder.getName() + '／' + name);
    return name;
  } catch (e) { return ''; } finally { lock.releaseLock(); }
}

/* ---------- 座談會表 ----------
 * 讀座談會試算表裡每個本部「最新月份」的分頁（分頁名稱像「中清本部2027.01」）。
 * 指導幹部、御書講師、屋主、地址、電話直接在那份試算表改，網站下次登入就是新的。
 * 組別儲存格塗紅色＝青年主打場。結果暫存 5 分鐘。
 * 座談會試算表的網址放在這份試算表的「設定」分頁：A 欄「座談會試算表」、B 欄貼網址。
 * （網址不寫在程式裡，因為程式放在公開的 GitHub 上。）
 */
let setRows_ = null; // 同一次執行只讀一次「設定」分頁
function settingRows_() {
  if (setRows_) return setRows_;
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('設定');
  return (setRows_ = !sh || sh.getLastRow() < 1 ? [] : sh.getRange(1, 1, sh.getLastRow(), 2).getDisplayValues());
}
function setting_(key) {
  const row = settingRows_().find(r => String(r[0]).trim() === key);
  return row ? String(row[1]).trim() : '';
}
/** 名單開關：「設定」分頁的「名單顯示」填「開」，網站才會顯示名單。沒有這一列、空白或其他字都當成關。改了不用重新部署 */
const rosterOn_ = () => setting_('名單顯示') === '開';
/** 名單開關關著時，拿掉有姓名的欄位再送出去 */
function noNames_(list, keys) { if (!rosterOn_()) list.forEach(o => keys.forEach(k => { delete o[k]; })); return list; }
// 標題有這些字的活動，登入後才看得到。「設定」分頁「免登入不顯示的字」可以改（頓號隔開），空白就用這一組；改了最多十分鐘生效
const PUB_HIDE = '區級、本部級、預備會、彩排、御本尊、區會、區長會、運營、幹部、說明會、布置、佈置、內部';
// 網站顯示用的設定（年度主題、口號、雲端資料夾連結），在「設定」分頁改，登入後網站就換新
const SITE_SETTINGS = [['年度主題', 'theme', '邁向創立100周年 踴躍前進之年'], ['年度', 'year', '2027'], ['中區口號', 'slogan', '一人立起，中區沸騰'], ['男子部雲端資料夾', 'drive', ''], ['名單顯示', '', '關'], ['免登入看活動', '', '開'], ['免登入不顯示的字', '', PUB_HIDE]];
function siteSettings_() {
  const o = {};
  try {
    SITE_SETTINGS.forEach(([k, f]) => { const v = f && setting_(k); if (v) o[f] = f === 'drive' ? (/^https:\/\/(drive|docs)\.google\.com\//.test(v) ? v : '') : v.slice(0, 60); });
    // 「設定」分頁還沒有這幾列就自動補上（第一次），之後直接在 B 欄改
    const keys = settingRows_().map(x => String(x[0]).trim()), miss = SITE_SETTINGS.filter(([k]) => keys.indexOf(k) < 0);
    if (miss.length) { const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('設定'); if (sh) miss.forEach(([k, , d]) => sh.appendRow([k, d])); }
  } catch (e) {}
  return o;
}
function sheetId_(urlOrId) {
  const m = String(urlOrId || '').match(/\/d\/([\w-]{20,})/) || String(urlOrId || '').match(/^([\w-]{20,})$/);
  return m ? m[1] : '';
}

function meetingsFor_(me, inScope, any, ttl) {
  let all;
  try {
    all = cached_('meetings', 'meetings_v5', ttl || 300, any, readMeetings_);
  } catch (e) {
    return { error: String(e && e.message || e), list: [] };
  }
  // 跟名單一樣：區看全部、本部看本部、支部看支部、地區看地區
  const roles = readRoles_(SpreadsheetApp.getActiveSpreadsheet());
  const monthOfHq = {};
  (all.tabs || []).forEach(t => { monthOfHq[t.hq] = t.month; });
  const list = all.list.filter(m => inScope(m)).map(m => {
    const r = roles[roleKey_(monthOfHq[m.hq], m.hq, m.area, m.grp)] || {};
    return Object.assign({}, m, { mc: m.mc || r.mc || '', relax: m.relax || r.relax || '' });
  });
  // 名單開關關著：姓名、地址、電話和備註不送出去
  if (!rosterOn_()) list.forEach(m => { ['host', 'addr', 'tel', 'guide', 'guideT', 'guideTel', 'gosho', 'goshoT', 'goshoTel', 'mc', 'relax', 'note'].forEach(k => { delete m[k]; }); });
  return Object.assign({ tabs: all.tabs, list: list }, all.stale ? { stale: all.stale } : {});
}

function readMeetings_() {
  const id = sheetId_(setting_('座談會試算表'));
  if (!id) throw new Error('「設定」分頁還沒填座談會試算表網址');
  const ss = SpreadsheetApp.openById(id);
  const latest = {};
  ss.getSheets().forEach(sh => {
    const m = sh.getName().match(/([\u4e00-\u9fff]{1,6}?本部)\s*(\d{4})\D(\d{1,2})/);
    if (!m) return;
    const key = Number(m[2]) * 100 + Number(m[3]);
    if (!latest[m[1]] || latest[m[1]].key < key) latest[m[1]] = { key: key, sh: sh, y: Number(m[2]), mo: Number(m[3]) };
  });
  const list = [], tabs = [];
  Object.keys(latest).forEach(hq => {
    const t = latest[hq], rng = t.sh.getDataRange(), v = rng.getDisplayValues(), bg = rng.getBackgrounds();
    let hr = v.findIndex(r => r.some(c => /組\s*別/.test(c)));
    if (hr < 0) return;
    const sub = v[hr + 1] && v[hr + 1].some(c => /姓\s*名/.test(c)) ? hr + 1 : hr;
    const head = v[0].map((_, c) => v.slice(0, sub + 1).map(r => r[c]).join(' ').replace(/\s+/g, ''));
    const find = (re, from) => head.findIndex((h, i) => i >= (from || 0) && re.test(h));
    const iBr = find(/支部/), iArea = find(/地區/), iGrp = find(/組別/), iWd = find(/星期/), iTime = find(/時間/);
    const iGuide = find(/指導/), iGosho = find(/御書/), iHost = find(/屋主/), iAddr = find(/地址/);
    const iTel = find(/電話/, iAddr + 1), iNote = find(/備註/), iMc = find(/司儀/), iRelax = find(/輕鬆/);
    const days = {};
    (head.join(' ').match(/\d{1,2}\/\d{1,2}\([日一二三四五六]\)/g) || []).forEach(x => {
      const mm = x.match(/(\d{1,2})\/(\d{1,2})\((.)\)/);
      const y = Number(mm[1]) < t.mo - 6 ? t.y + 1 : t.y;
      days[mm[3]] = y + '-' + ('0' + mm[1]).slice(-2) + '-' + ('0' + mm[2]).slice(-2);
    });
    tabs.push({ hq: hq, month: t.y + '.' + ('0' + t.mo).slice(-2), days: Object.keys(days).map(k => days[k]).sort() });
    let br = '', area = '';
    const cell = (r, i) => (i >= 0 ? String(v[r][i] || '').trim() : '');
    const off = (i, n) => (i >= 0 ? i + n : -1);
    for (let r = sub + 1; r < v.length; r++) {
      if (cell(r, iBr)) br = cell(r, iBr);
      if (cell(r, iArea)) area = cell(r, iArea);
      const grp = cell(r, iGrp);
      if (!grp) continue;
      const wd = cell(r, iWd).replace(/\s/g, '');
      let date = '';
      const nth = wd.match(/^([一二三四五])週([日一二三四五六])$/);
      if (nth) {
        const wdi = '日一二三四五六'.indexOf(nth[2]), n = '一二三四五'.indexOf(nth[1]) + 1;
        const first = new Date(t.y, t.mo - 1, 1), off = (wdi - first.getDay() + 7) % 7;
        date = Utilities.formatDate(new Date(t.y, t.mo - 1, 1 + off + (n - 1) * 7), TZ, 'yyyy-MM-dd');
      } else if (days[wd]) date = days[wd];
      else if (/^[日一二三四五六]$/.test(wd) && Object.keys(days).length) {
        // 表頭沒列到的星期：用同一週推算
        const d0 = Object.keys(days).map(k => days[k]).sort()[0].split('-').map(Number), base = new Date(d0[0], d0[1] - 1, d0[2]);
        base.setDate(base.getDate() - base.getDay() + '日一二三四五六'.indexOf(wd));
        date = Utilities.formatDate(base, TZ, 'yyyy-MM-dd');
      }
      list.push({
        id: 'z' + hash_([t.y + '.' + ('0' + t.mo).slice(-2), norm_(hq), norm_(br), norm_(area), grp].join('|')),
        hq: hq, br: br, area: area, grp: grp, wd: wd, time: cell(r, iTime), date: date,
        guideT: cell(r, iGuide), guide: cell(r, off(iGuide, 1)), guideTel: cell(r, off(iGuide, 2)),
        goshoT: cell(r, iGosho), gosho: cell(r, off(iGosho, 1)), goshoTel: cell(r, off(iGosho, 2)),
        host: cell(r, iHost), addr: cell(r, iAddr), tel: cell(r, iTel), note: cell(r, iNote),
        mc: cell(r, iMc), relax: cell(r, iRelax),
        youth: isRed_(bg[r][iGrp])
      });
    }
  });
  return { tabs: tabs, list: list };
}
/* 座談會擔當（司儀、輕鬆時間）：座談會試算表有這兩欄就用表上的；沒有的話，幹部在網站填，存在這份名單試算表的「座談會擔當」分頁 */
const ROLE_HEAD = ['月份', '本部', '地區', '組別', '司儀', '輕鬆時間', '最後修改'];
function roleKey_(month, hq, area, grp) { return [month, norm_(hq), norm_(area), String(grp || '').trim()].join('|'); }
function readRoles_(ss) {
  const out = {};
  readTab_(ss, '座談會擔當').forEach(r => { out[roleKey_(r['月份'], r['本部'], r['地區'], r['組別'])] = { mc: r['司儀'] || '', relax: r['輕鬆時間'] || '' }; });
  return out;
}
function meetRole_(ss, req, me, inScope) {
  const all = readMeetings_();
  const m = all.list.find(x => norm_(x.hq) === norm_(req.hq) && norm_(x.area) === norm_(req.area) && x.grp === String(req.grp || '').trim());
  if (!m || !inScope(m)) return { ok: false, error: 'no_permission' };
  const tab = (all.tabs || []).find(t => t.hq === m.hq);
  const month = tab ? tab.month : '';
  const lock = lock_(15000);
  if (!lock) return { ok: false, error: 'busy' };
  try {
    let sh = ss.getSheetByName('座談會擔當');
    if (!sh) { sh = ss.insertSheet('座談會擔當'); sh.getRange(1, 1, 1, ROLE_HEAD.length).setValues([ROLE_HEAD]).setFontWeight('bold'); sh.setFrozenRows(1); sh.getRange('A:A').setNumberFormat('@'); }
    const vals = [month, m.hq, m.area, m.grp, safe_(req.mc, 40), safe_(req.relax, 40), (me.name || me.email) + ' ' + Utilities.formatDate(new Date(), TZ, 'MM/dd HH:mm')];
    const data = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 4).getDisplayValues() : [];
    const i = data.findIndex(r => roleKey_(r[0], r[1], r[2], r[3]) === roleKey_(month, m.hq, m.area, m.grp));
    if (i >= 0) sh.getRange(i + 2, 1, 1, vals.length).setValues([vals]); else sh.appendRow(vals);
    return { ok: true, mc: vals[4], relax: vals[5] };
  } finally { lock.releaseLock(); }
}

/* ---------- 活動擔當（場控、司儀、音控、副唱導）----------
 * 分頁「活動擔當」：一個活動一列，在網站「行事曆」每個活動下面填。
 * 區級可以填所有活動；本部的人可以填自己本部的活動（活動名稱開頭是本部名稱）。
 */
const EVROLE_HEAD = ['日期', '活動', '場控', '司儀', '音控', '副唱導1', '副唱導2', '最後修改'];
const EVROLE_KEYS = ['ctrl', 'emcee', 'sound', 'sub1', 'sub2'];
const evRoleKey_ = (d, ev) => d + '|' + String(ev || '').replace(/[\s　]/g, '');
function evRoleSheet_(ss) {
  let sh = ss.getSheetByName('活動擔當');
  if (!sh) {
    sh = ss.insertSheet('活動擔當');
    sh.getRange(1, 1, 1, EVROLE_HEAD.length).setValues([EVROLE_HEAD]).setFontWeight('bold').setBackground('#1F4AA8').setFontColor('#ffffff');
    sh.setFrozenRows(1); sh.getRange('A:A').setNumberFormat('@'); sh.setColumnWidth(2, 220);
  }
  return sh;
}
function evRoleRows_(sh) {
  const have = {};
  if (sh.getLastRow() >= 2) sh.getRange(2, 1, sh.getLastRow() - 1, 2).getDisplayValues().forEach((r, i) => { have[evRoleKey_(dutyDate_(r[0]), r[1])] = i + 2; });
  return have;
}
const EVROLE_IDS = ['場次ID', '開始時間'];
function readEvRoles_(ss, ex) {
  const sh = ss.getSheetByName('活動擔當');
  if (!sh || sh.getLastRow() < 2) return [];
  ex = ex || evIndex_(ss);
  const from = Utilities.formatDate(new Date(Date.now() - 31 * 864e5), TZ, 'yyyy-MM-dd'), C = cols_(sh, EVROLE_IDS, false);
  return sh.getRange(2, 1, sh.getLastRow() - 1, Math.max(7, sh.getLastColumn())).getDisplayValues().map((r, i) => {
    const o = { row: i + 2, d: dutyDate_(r[0]), ev: String(r[1]).trim() };
    EVROLE_KEYS.forEach((k, j) => { o[k] = String(r[2 + j] || '').trim(); });
    const g = k => C[k] ? String(r[C[k] - 1] || '').trim() : '';
    // 以前比對名稱不看空白，這裡也一樣
    const same = Object.keys(ex.byId).map(k => ex.byId[k]).filter(e => e.d === o.d && evRoleKey_(e.d, e.t) === evRoleKey_(o.d, o.ev));
    if (g('場次ID')) o.eid = g('場次ID');
    else { const m = same.length > 1 && g('開始時間') ? same.filter(e => e.s === g('開始時間')) : same; if (m.length === 1) o.eid = m[0].id; else if (m.length) { o.q = 1; o.amb = m; } }
    if (o.eid && ex.byId[o.eid]) o.d = ex.byId[o.eid].d;
    return o;
  }).filter(o => o.d && o.ev && o.d >= from);
}
function evRolesSafe_(ss) { if (!rosterOn_()) return { list: [] }; try { return { list: readEvRoles_(ss).map(o => { const x = Object.assign({}, o); delete x.amb; return x; }) }; } catch (e) { return { error: String(e && e.message || e), list: [] }; } }
function evRoleSave_(ss, req, me) {
  const ex = evIndex_(ss), f = req.fields || {};
  let e = req.eid ? ex.byId[String(req.eid)] : null;
  if (req.eid && !e) return { ok: false, error: 'bad_event' };
  if (!e) {
    const d0 = dateOf_(req.d), t0 = safe_(req.ev, 80);
    if (!d0 || !t0) return { ok: false, error: 'bad_event' };
    const g = evOf_(ex, '', d0, t0);
    if (g.amb) return { ok: false, error: '這一天有同名的活動，請重新整理網頁再填' };
    e = g.e;
  }
  const hq = e.hq || (e.t.match(/^\s*([\u4e00-\u9fff]{1,6}?本部)/) || [])[1] || '';
  if (me.scope !== '全區' && !(hq && hq !== '全區' && norm_(me.hq) === norm_(hq))) return { ok: false, error: 'no_permission' };
  const lock = lock_(15000);
  if (!lock) return { ok: false, error: 'busy' };
  try {
    const sh = evRoleSheet_(ss), C = cols_(sh, EVROLE_IDS, true), hit = readEvRoles_(ss, ex).find(o => o.eid === e.id), row = hit && hit.row;
    // 沒送的欄位保留表上的內容：兩個人同時填不同格，不會互相清掉
    const vals = [e.d, e.t].concat(EVROLE_KEYS.map(k => f[k] === undefined ? (hit ? hit[k] : '') : safe_(f[k], 40)), [(me.name || me.email) + ' ' + now_('MM/dd HH:mm')]);
    const r = row || sh.getLastRow() + 1;
    if (r > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 1);
    sh.getRange(r, 1, 1, vals.length).setValues([vals]);
    sh.getRange(r, C['場次ID']).setValue(e.id); sh.getRange(r, C['開始時間']).setValue(e.s || '');
    if (!e.reg && /^[gz]/.test(e.id)) evPut_(ss, [e]);
    SpreadsheetApp.flush();
    return { ok: true, evroles: evRolesSafe_(ss) };
  } finally { lock.releaseLock(); }
}

function isRed_(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return false;
  const r = parseInt(m[1], 16), g = parseInt(m[2], 16), b = parseInt(m[3], 16);
  // 紅色和粉紅（例如 #ff0000、#f4cccc、#ead1dc）都算；黃色、橘色、白色不算
  return r > 180 && r - g >= 20 && b >= g - 10;
}

/* ---------- 創價班執勤表 ----------
 * 分頁「創價班」：一場活動一列，日期近的排上面。負責人直接在試算表填，或區級在網站上新增、修改。
 * 放在「設定」分頁「創價班試算表」那格的試算表裡；沒填就放在這份名單試算表。
 */
const DUTY_HEAD = ['日期', '時間', '活動', '地點', '集合時間', '負責人', '創價班1', '創價班2', '創價班3', '備註', '最後修改'];
const DUTY_KEYS = ['d', 'time', 'ev', 'place', 'gather', 'lead', 's1', 's2', 's3', 'note'];
const DUTY_ROLE_COLS = ['場控', '司儀', '音控', '副唱導1', '副唱導2'];

function dutySheet_() {
  const id = sheetId_(setting_('創價班試算表'));
  const ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('創價班');
  if (!sh) {
    sh = ss.insertSheet('創價班', 0);
    sh.getRange(1, 1, 1, DUTY_HEAD.length).setValues([DUTY_HEAD]).setFontWeight('bold').setBackground('#1F4AA8').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    sh.getRange('A:A').setNumberFormat('@');
    sh.getRange('B:B').setNumberFormat('@');
    sh.getRange('E:E').setNumberFormat('@');
    sh.setColumnWidth(3, 200); sh.setColumnWidths(6, 4, 140);
    sh.getRange(2, 1, 1, DUTY_HEAD.length).setValues([['2027-01-10', '19:30', '（範例）中區本部幹部會', '中區會館', '18:45', '負責人姓名', '班員姓名', '班員姓名', '班員姓名', '', '']]).setFontColor('#98A2B3');
  }
  let h = sh.getRange(1, 1, 1, DUTY_HEAD.length).getDisplayValues()[0].map(x => String(x).trim());
  if (DUTY_HEAD.slice(0, DUTY_HEAD.length - 1).some((k, i) => h[i] !== k)) {
    // 要換欄位：先拿鎖再重讀一次，避免兩個人同時登入換兩次
    const lock = holding_ ? null : lock_(20000);
    if (!holding_) throw new Error('busy');
    try { h = migrateDuty_(sh); } finally { if (lock) lock.releaseLock(); }
  }
  if (DUTY_HEAD.slice(0, DUTY_HEAD.length - 1).some((k, i) => h[i] !== k)) throw new Error('「創價班」分頁第一列的欄位跟網站要的不一樣（要是：' + DUTY_HEAD.join('｜') + '）');
  return sh;
}
function migrateDuty_(sh) {
  const W = DUTY_HEAD.length + DUTY_ROLE_COLS.length;
  let h = sh.getRange(1, 1, 1, W).getDisplayValues()[0].map(x => String(x).trim());
  if (h[6] === '內場' && h[7] === '外場') {
    // 舊版欄位（內場、外場）換成 創價班1、2、3
    sh.insertColumnAfter(8);
    sh.getRange(1, 7, 1, 3).setValues([['創價班1', '創價班2', '創價班3']]);
    if (sh.getLastRow() >= 2 && /^（範例）/.test(String(sh.getRange(2, 3).getDisplayValue()))) sh.getRange(2, 7, 1, 3).setValues([['班員姓名', '班員姓名', '班員姓名']]);
    h = sh.getRange(1, 1, 1, W).getDisplayValues()[0].map(x => String(x).trim());
  }
  if (h[8] === '創價班3' && DUTY_ROLE_COLS.every((k, i) => h[9 + i] === k)) {
    // 場控、司儀、音控、副唱導 改到「活動擔當」分頁：已填的搬過去，再把這 5 欄拿掉
    if (sh.getLastRow() >= 2) {
      const v = sh.getRange(2, 1, sh.getLastRow() - 1, 14).getDisplayValues();
      const ss = SpreadsheetApp.getActiveSpreadsheet(), rs = evRoleSheet_(ss);
      const have = evRoleRows_(rs);
      v.forEach(r => {
        const roles = r.slice(9, 14).map(x => String(x).trim());
        const d = dutyDate_(r[0]), ev = String(r[2]).trim();
        if (!d || !ev || /^（範例）/.test(ev) || !roles.some(Boolean)) return;
        const k = evRoleKey_(d, ev);
        const row = [d, ev].concat(roles, ['從創價班分頁搬過來']);
        if (have[k]) rs.getRange(have[k], 1, 1, row.length).setValues([row]); else { rs.appendRow(row); have[k] = rs.getLastRow(); }
      });
    }
    sh.deleteColumns(10, DUTY_ROLE_COLS.length);
    h = sh.getRange(1, 1, 1, DUTY_HEAD.length).getDisplayValues()[0].map(x => String(x).trim());
  }
  return h;
}

/** 執勤日期：接受 2027-01-10、2027/1/10，也接受只寫 1/10（自動補成最近的那一年） */
function dutyDate_(s) {
  const full = dateOf_(s);
  if (full) return full;
  const m = String(s || '').match(/^\s*(\d{1,2})\s*[\/\-.月]\s*(\d{1,2})/);
  if (!m) return '';
  const now = new Date(), y0 = now.getFullYear();
  let best = '';
  [y0 - 1, y0, y0 + 1].forEach(y => {
    const d = new Date(y, Number(m[1]) - 1, Number(m[2]));
    if (!best && d - now > -120 * 864e5 && d - now < 245 * 864e5) best = Utilities.formatDate(d, TZ, 'yyyy-MM-dd');
  });
  return best;
}

/** 這一列內容的代碼：存檔時對一下，不一樣就是別人改過了 */
const dutyRev_ = r => hash_(DUTY_KEYS.map((k, j) => String(r[j] === undefined ? '' : r[j]).trim()).join('\u0001'));
function readDuty_() {
  const sh = dutySheet_();
  if (sh.getLastRow() < 2) return [];
  const C = cols_(sh, ['場次ID'], false)['場次ID'];
  const v = sh.getRange(2, 1, sh.getLastRow() - 1, Math.max(DUTY_HEAD.length, C)).getDisplayValues();
  const from = Utilities.formatDate(new Date(Date.now() - 864e5), TZ, 'yyyy-MM-dd');
  const list = v.map((r, i) => {
    const o = { row: i + 2 };
    DUTY_KEYS.forEach((k, j) => { o[k] = String(r[j] || '').trim(); });
    o.d = dutyDate_(o.d); o.r = r;
    if (C && String(r[C - 1]).trim()) o.eid = String(r[C - 1]).trim();
    return o;
  }).filter(o => o.d && o.ev && o.d >= from && !/^（範例）/.test(o.ev)).sort((a, b) => (a.d + a.time).localeCompare(b.d + b.time)).slice(0, 60);
  const ex = list.some(o => !o.eid) ? evIndex_(SpreadsheetApp.getActiveSpreadsheet()) : null;
  list.forEach(o => { if (!o.eid) { const g = evOf_(ex, '', o.d, o.ev, o.time); if (!g.amb && g.e.id.charAt(0) !== 'o') o.eid = g.e.id; } o.rev = dutyRev_(o.r); delete o.r; });
  return list;
}
function dutyList_() { try { return { list: noNames_(readDuty_(), ['lead', 's1', 's2', 's3', 'note']) }; } catch (e) { return { error: String(e && e.message || e), list: [] }; } }
function dutySafe_() {
  try { syncDutyCal_(false); } catch (e) { console.warn('行事曆同步失敗：' + e); }
  return dutyList_();
}

/**
 * 每月活動自動進「創價班」分頁：讀「台中中區男子部課表」行事曆（這個月＋下個月），
 * 還沒有的活動自動加一列（日期、時間、活動、地點），負責人再填執勤人員。
 * 一小時最多同步一次；在表上刪掉的活動不會再被加回來。
 * 行事曆名稱可在「設定」分頁 A 欄「行事曆名稱」改。
 */
const DUTY_CAL_NAME = '台中中區男子部課表';
/** 網站「活動提醒」：前後一個月的行事曆活動（行事曆頁只顯示這週和下週，其他給補點名、學生部活動提醒用），暫存 10 分鐘 */
function calEvents_(any, ttl) { return cached_('cal', 'cal_v6_' + Utilities.formatDate(new Date(), TZ, 'yyyyMMdd'), ttl || 600, any, readCal_); }
function readCal_() {
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 31);
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 32);
  const list = calFetch_(from, end).map(x => { const o = { id: x.id, d: x.d, s: x.s, e: x.e, t: x.t, p: x.p, hq: x.hq }; if (x.ed !== x.d) o.ed = x.ed; if (x.pv) o.pv = 1; return o; });
  return { list: list, from: Utilities.formatDate(from, TZ, 'yyyy-MM-dd'), at: Utilities.formatDate(now, TZ, 'MM/dd HH:mm'), ts: Date.now() };
}
/** 沒登入也能看的活動：只有名稱、日期、時間、地點、所屬本部。內部會議在讀日曆時就標好（pv），這裡整場拿掉 */
function publicCal_() {
  const sw = setting_('免登入看活動');
  if (sw && sw !== '開') return { ok: true, off: true, list: [] };
  const c = calSafe_(false);
  if (c.error) return { ok: false, error: 'cal' };
  const now = new Date(), mon = Utilities.formatDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6), TZ, 'yyyy-MM-dd');
  return { ok: true, at: c.at, list: c.list.filter(x => !x.pv && (x.ed || x.d) >= mon).map(x => { const o = { d: x.d, s: x.s, e: x.e, t: x.t, p: x.p, hq: x.hq }; if (x.ed) o.ed = x.ed; return o; }) };
}
/** 內部會議，或標題、地點出現名單上的姓名、電話、門牌：不給沒登入的人看。看的是日曆原本的整段標題 */
function privTest_(ss) {
  const flat = v => String(v || '').normalize('NFKC').replace(/\s/g, '');
  const words = (setting_('免登入不顯示的字') || PUB_HIDE).split(/[、,，;；\s]+/).map(flat).filter(Boolean);
  const names = tabOnce_(ss, '名單').map(r => flat(pick_(r, ['姓名']))).filter(n => n.length > 1);
  return v => { const x = flat(v); return words.some(w => x.indexOf(w) >= 0) || names.some(n => x.indexOf(n) >= 0) || /\d[\d\-()]{6,}\d/.test(x) || /[路街巷弄段]\D{0,6}\d+(之\d+)?號/.test(x) || /\d+巷|\d+弄/.test(x); };
}
/** 讀日曆，配好場次ID、所屬本部，並記進「場次」分頁 */
function calFetch_(from, end) {
  const name = setting_('行事曆名稱') || DUTY_CAL_NAME;
  const cal = CalendarApp.getCalendarsByName(name)[0];
  if (!cal) throw new Error('找不到行事曆「' + name + '」');
  const ss = SpreadsheetApp.getActiveSpreadsheet(), f = (d, p) => Utilities.formatDate(d, TZ, p);
  const hqs = Object.keys(tabOnce_(ss, '名單').reduce((o, r) => { const h = pick_(r, ['本部']); if (/本部$/.test(h)) o[h] = 1; return o; }, {}));
  const priv = privTest_(ss);
  // 整天活動的最後一天用天數算，不看幾點結束：專案時區跟台灣不同時，隔天零點會變成隔天早上，多算一天
  const lastDay = (d, st, en) => { const [y, m, n] = d.split('-').map(Number); return f(new Date(Date.UTC(y, m - 1, n + Math.max(1, Math.round((en - st) / 864e5)) - 1, 4)), 'yyyy-MM-dd'); };
  const list = cal.getEvents(from, end).map(e => {
    const lines = String(e.getTitle() || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
    let t = lines[0] || '', p = String(e.getLocation() || '').trim() || lines.slice(1).join(' ');
    const us = t.indexOf('_');
    if (us > 0) { if (!p) p = t.slice(us + 1).trim(); t = t.slice(0, us).trim(); }
    const all = e.isAllDayEvent(), st = e.getStartTime(), en = e.getEndTime(), d = f(st, 'yyyy-MM-dd');
    t = safe_(t, 80);
    // 標題裡只提到一個本部（不一定在最前面，例如「延期 中清本部…」）就算那個本部的；沒提到或兩個都有＝全區
    const hit = hqs.length ? hqs.filter(h => t.indexOf(h) >= 0) : (t.match(/^[\u4e00-\u9fff]{1,6}?本部/) || []);
    // 「只改這次之後」的重複活動，代碼後面會多 _R日期，拿掉才認得是同一個系列
    const raw = String(e.getId() || ''), u = hash_(raw.replace(/_R\d{8}(T\d{6})?Z?(?=@|$)/, ''));
    return { u: u, rec: !!e.isRecurringEvent(), oldKey: Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, raw)).slice(0, 10) + d.slice(5).replace('-', ''),
      d: d, s: all ? '' : f(st, 'HH:mm'), e: all ? '' : f(en, 'HH:mm'), ed: all ? lastDay(d, st, en) : f(en, 'yyyy-MM-dd'), t: t, p: safe_(p, 60), hq0: hit.length === 1 ? hit[0] : '全區', src: '日曆', cal: u, pv: priv(e.getTitle() + ' ' + e.getLocation()) };
  });
  const cnt = {};
  list.forEach(x => { const k = x.u + x.d; cnt[k] = (cnt[k] || 0) + 1; });
  list.forEach(x => { x.id = 'g' + x.u + (x.rec ? '-' + x.d.slice(2).replace(/-/g, '') + (cnt[x.u + x.d] > 1 ? x.s.replace(':', '') : '') : ''); });
  evMatch_(ss, list, f(from, 'yyyy-MM-dd'), f(end, 'yyyy-MM-dd'));
  list.forEach(x => { x.hq = x.hqSet || x.hq0; });
  return list;
}
/** 跟「場次」分頁對：重複活動其中一次改期、單次活動改成重複，都沿用原本的場次ID；名稱或日期改了，把舊的記在曾用名稱 */
function evMatch_(ss, list, from, end) {
  const reg = evRows_(ss), byId = {}, used = {};
  reg.forEach(r => { byId[r.id] = r; });
  const hit = (x, r) => { x.id = r.id; x.r = r; used[r.id] = 1; };
  list.forEach(x => { const r = byId[x.id]; if (r && !used[r.id] && (!x.rec || r.d === x.d)) hit(x, r); });
  const gap = (a, b) => Math.abs(new Date(a + 'T00:00:00') - new Date(b + 'T00:00:00')) / 864e5;
  const left = {}; list.forEach(x => { if (!x.r) (left[x.u] = left[x.u] || []).push(x); });
  Object.keys(left).forEach(u => {
    const free = () => reg.filter(r => r.cal === u && !used[r.id] && r.d >= from && r.d < end);
    left[u].forEach(x => { const c = free().filter(r => r.d === x.d), r = c.find(y => y.s === x.s) || (c.length === 1 ? c[0] : null); if (r) hit(x, r); });
    // 這個系列剛好少了一次、又多了一次，而且相差不到一週：當作那一次改期
    const l = left[u].filter(x => !x.r), g = free();
    if (l.length === 1 && g.length === 1 && gap(l[0].d, g[0].d) <= 6 && gap(l[0].d, end) > 3) hit(l[0], g[0]);
  });
  // 剩下的是新的；萬一 ID 已經被改期的那次用走，加上時間避免撞號
  list.forEach(x => { if (!x.r) { while (byId[x.id] || used[x.id]) x.id += 'b'; used[x.id] = 1; } });
  const put = [];
  list.forEach(x => {
    const r = x.r;
    if (r) {
      x.hqSet = r.hqSet; x.old = r.old.slice(); x.row = r.row;
      if (evKey_(r.d, r.t) !== evKey_(x.d, x.t) && x.old.indexOf(evKey_(r.d, r.t)) < 0) x.old.push(evKey_(r.d, r.t));
      if (['d', 's', 'e', 't', 'p', 'hq0', 'cal'].every(k => (r[k] || '') === (x[k] || ''))) return;
    }
    put.push(x);
  });
  if (put.length) withLock_(5000, () => {
    // 等鎖的時候別人可能已經寫過：重讀一次列號
    const now = {}; evRows_(ss).forEach(r => { now[r.id] = r.row; });
    put.forEach(x => { x.row = now[x.id] || 0; });
    evPut_(ss, put);
  });
}

function calSafe_(any, ttl) { try { return calEvents_(any, ttl); } catch (e) { return { error: String(e && e.message || e), list: [] }; } }
/** 集合時間：活動開始前 30 分鐘；總會提前 1 小時 30 分 */
function gatherOf_(time, ev) {
  const m = String(time || '').match(/^\s*(\d{1,2})[:：](\d{2})/);
  if (!m) return '';
  let t = Number(m[1]) * 60 + Number(m[2]) - (/總會/.test(String(ev || '')) ? 90 : 30);
  if (t < 0) t = 0;
  return ('0' + Math.floor(t / 60)).slice(-2) + ':' + ('0' + t % 60).slice(-2);
}
function syncDutyCal_(force) {
  const cache = CacheService.getScriptCache();
  if (!force && cache.get('duty_cal_sync')) return -1;
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(now.getFullYear(), now.getMonth() + 2, 1);
  const evs = calFetch_(start, end);
  const lock = lock_(10000);
  if (!lock) return -1;
  try {
    const props = PropertiesService.getScriptProperties();
    const load = k => { try { return JSON.parse(props.getProperty(k) || '{}'); } catch (e) { return {}; } };
    const seen = load('duty_cal_seen'), seen2 = load('duty_cal_seen2'); // seen2 用場次ID記；seen 留著，退回上一版時還能用
    const sh = dutySheet_(), C = cols_(sh, ['場次ID'], true)['場次ID'];
    const have = {}, loose = {};
    if (sh.getLastRow() >= 2) sh.getRange(2, 1, sh.getLastRow() - 1, C).getDisplayValues().forEach((r, i) => {
      if (String(r[C - 1]).trim()) have[String(r[C - 1]).trim()] = 1;
      else { const k = evKey_(dutyDate_(r[0]), r[2]); (loose[k] = loose[k] || []).push({ row: i + 2, time: String(r[1]).trim() }); }
    });
    const same = {}; evs.forEach(x => { const k = evKey_(x.d, x.t); same[k] = (same[k] || 0) + 1; });
    const rows = [], ids = [];
    evs.forEach(x => {
      const k = evKey_(x.d, x.t), before = seen[x.oldKey];
      seen[x.oldKey] = x.d;
      if (seen2[x.id]) { seen2[x.id] = x.d; return; }
      seen2[x.id] = x.d;
      if (!x.t || have[x.id]) return;
      // 表上已經有、但還沒有場次ID 的那一列：補上 ID
      const l = loose[k] || [], i = l.findIndex(r => r.time === x.s), j = i >= 0 ? i : same[k] === 1 && l.length === 1 ? 0 : -1;
      if (j >= 0) { sh.getRange(l[j].row, C).setValue(x.id); l.splice(j, 1); return; }
      // 以前處理過、現在表上沒有＝被刪掉了，不要再加回來；同一天同名的另一場以前會漏掉，這裡補上
      if (before && same[k] < 2) return;
      rows.push([x.d, x.s, x.t, x.p, gatherOf_(x.s, x.t)].concat(Array(DUTY_HEAD.length - 6).fill(''), ['自動（行事曆）']));
      ids.push(x.id);
    });
    const old = Utilities.formatDate(new Date(Date.now() - 62 * 864e5), TZ, 'yyyy-MM-dd');
    [seen, seen2].forEach(o => Object.keys(o).forEach(k => { if (o[k] < old) delete o[k]; }));
    props.setProperty('duty_cal_seen', JSON.stringify(seen)); // 先記下來再寫表，記錄失敗就不會寫入
    props.setProperty('duty_cal_seen2', JSON.stringify(seen2));
    if (rows.length) {
      const o = rows.map((r, i) => [r, ids[i]]).sort((a, b) => (a[0][0] + a[0][1]).localeCompare(b[0][0] + b[0][1])), r0 = sh.getLastRow() + 1;
      const more = r0 + o.length - 1 - sh.getMaxRows(); if (more > 0) sh.insertRowsAfter(sh.getMaxRows(), more);
      sh.getRange(r0, 1, o.length, DUTY_HEAD.length).setValues(o.map(x => x[0]));
      sh.getRange(r0, C, o.length, 1).setValues(o.map(x => [x[1]]));
    }
    SpreadsheetApp.flush();
    cache.put('duty_cal_sync', '1', 3600);
    return rows.length;
  } finally { lock.releaseLock(); }
}

/** 網站新增或修改一場：全區的人都可以；負責人可以改自己那一場。was.rev 跟表上不一樣＝別人改過，不覆蓋 */
function dutySave_(ss, req, me) {
  const f = req.fields || {}, was = req.was || {};
  const lock = lock_(15000);
  if (!lock) return { ok: false, error: 'busy' };
  try {
    const sh = dutySheet_(), changed = () => ({ ok: false, error: 'changed', duty: dutyList_() });
    let row = Number(req.row) || 0;
    let cur = null;
    const all = row && sh.getLastRow() >= 2 ? sh.getRange(2, 1, sh.getLastRow() - 1, DUTY_HEAD.length).getDisplayValues() : [];
    if (row) {
      const same = r => was.rev ? dutyRev_(r) === was.rev : dutyDate_(r[0]) === dateOf_(was.d) && String(r[2]).trim() === String(was.ev || '').trim();
      cur = all[row - 2];
      // 上面有人加、刪一列，列號會跑掉：內容完全一樣的那一列才是它
      if (was.rev && (!cur || !same(cur))) { const hits = all.map((r, i) => i).filter(i => same(all[i])); if (hits.length === 1) { row = hits[0] + 2; cur = all[hits[0]]; } }
      if (!cur || !same(cur)) return changed();
    }
    const isLead = cur && me.listedName && String(cur[5]).trim() === me.listedName;
    if (me.scope !== '全區' && !isLead) return { ok: false, error: 'no_permission' };
    if (req.del) {
      if (!cur || me.scope !== '全區') return { ok: false, error: 'no_permission' };
      sh.deleteRow(row); SpreadsheetApp.flush();
      return { ok: true, duty: dutyList_() };
    }
    // 舊畫面沒送的欄位：保留表上原本的內容，不清空
    if (cur) DUTY_KEYS.forEach((k, j) => { if (f[k] === undefined) f[k] = cur[j]; });
    const d = dateOf_(f.d), ev = safe_(f.ev, 80);
    if (!d || !ev) return { ok: false, error: 'bad_event' };
    const vals = [d, safe_(f.time, 20), ev, safe_(f.place, 60), safe_(f.gather, 20) || gatherOf_(f.time, ev), safe_(f.lead, 40), safe_(f.s1, 100), safe_(f.s2, 100), safe_(f.s3, 100), safe_(f.note, 200), (me.name || me.email) + ' ' + now_('MM/dd HH:mm')];
    if (cur) sh.getRange(row, 1, 1, vals.length).setValues([vals]);
    else sh.appendRow(vals);
    SpreadsheetApp.flush();
    return { ok: true, duty: dutyList_() };
  } finally { lock.releaseLock(); }
}

/** 在「登入名單」記下最後登入時間和次數（空白＝還沒登入成功過） */
function markLogin_(ss, idx) {
  const lock = lock_(5000);
  if (!lock) return;
  try {
    const sh = ss.getSheetByName('登入名單');
    const h = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(x => String(x).trim());
    let cT = h.indexOf('最後登入') + 1, cN = h.indexOf('登入次數') + 1;
    if (!cT) { cT = h.length + 1; sh.getRange(1, cT).setValue('最後登入').setFontWeight('bold'); h.push('最後登入'); }
    if (!cN) { cN = h.length + 1; sh.getRange(1, cN).setValue('登入次數').setFontWeight('bold'); }
    const row = idx + 2;
    sh.getRange(row, cT).setValue(Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'));
    sh.getRange(row, cN).setValue((Number(sh.getRange(row, cN).getValue()) || 0) + 1);
  } finally { lock.releaseLock(); }
}

/** 不在登入名單上的人試著登入，記在「未開通登入」分頁，方便你把他加進來 */
function logDenied_(ss, email) {
  try {
    const sh = ss.getSheetByName('未開通登入') || ss.insertSheet('未開通登入');
    if (sh.getLastRow() === 0) sh.appendRow(['時間', 'Gmail']);
    sh.appendRow([Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), email]);
  } catch (e) {}
}

function readTab_(ss, name) {
  const sh = ss.getSheetByName(name);
  if (!sh || sh.getLastRow() < 2) return [];
  const v = sh.getDataRange().getDisplayValues();
  const h = v[0].map(x => String(x).trim());
  return v.slice(1).map(row => {
    const o = {};
    h.forEach((k, i) => { if (k) o[k] = String(row[i]).trim(); });
    return o;
  });
}
/** 去掉開頭的 = + - @，避免寫進試算表時被當成公式 */
function safe_(s, n) { return String(s || '').trim().replace(/^[=+\-@\s]+/, '').slice(0, n || 60); }
function pick_(o, keys) { for (const k of keys) if (o[k]) return String(o[k]).trim(); return ''; }
function norm_(s) { return String(s || '').trim().replace(/(本部|支部|地區)$/, ''); }
function monthOf_(s) {
  const m = String(s || '').match(/(\d{4})\D+(\d{1,2})/);
  return m ? m[1] + '-' + ('0' + m[2]).slice(-2) : '';
}
function dateOf_(s) {
  const m = String(s || '').match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
  return m ? m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) : '';
}
function phone_(s) {
  const d = String(s || '').replace(/[^\d+]/g, '');
  return /^9\d{8}$/.test(d) ? '0' + d : (d ? String(s).trim() : '');
}
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/** 第一次用：在編輯器上方選 setup 按「執行」，會建好三個分頁和標題列 */
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const tabs = {
    '登入名單': ['Gmail', '姓名', '職務', '範圍', '本部', '支部', '地區', '最後登入', '登入次數'],
    '名單': ['姓名', '職務', '本部', '支部', '地區', '組', '人才單位', '電話', '年齡'],
    '出席': ['姓名', '地區', '月份', '出席次數'],
    '出席紀錄': REC_HEAD
  };
  Object.keys(tabs).forEach(n => {
    const sh = ss.getSheetByName(n) || ss.insertSheet(n);
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, tabs[n].length).setValues([tabs[n]]).setFontWeight('bold');
      sh.setFrozenRows(1);
    }
    if (n === '名單') sh.getRange('H:H').setNumberFormat('@');
    if (n === '出席') sh.getRange('C:C').setNumberFormat('@');
    if (n === '出席紀錄') sh.getRange('A:A').setNumberFormat('@');
  });
  const me = Session.getEffectiveUser().getEmail();
  const login = ss.getSheetByName('登入名單');
  if (me && login.getLastRow() === 1) login.appendRow([me, '', '區男子部長', '全區', '', '', '']);
}

/** 第一次用：在編輯器選 authorize 按「執行」，允許讀取座談會試算表（沒有「設定」分頁會自動建立） */
function authorize() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName('設定') || ss.insertSheet('設定');
  if (!setting_('座談會試算表')) { sh.appendRow(['座談會試算表', '']); Logger.log('請在「設定」分頁 B 欄貼上座談會試算表網址，再執行一次'); return; }
  const r = readMeetings_();
  Logger.log('座談會：' + r.tabs.map(t => t.hq + t.month).join('、') + '，共 ' + r.list.length + ' 場');
  const keys = sh.getRange(1, 1, Math.max(1, sh.getLastRow()), 1).getDisplayValues().map(x => String(x[0]).trim());
  if (keys.indexOf('創價班試算表') < 0) sh.appendRow(['創價班試算表', '']);
  SITE_SETTINGS.forEach(([k, , d]) => { if (keys.indexOf(k) < 0) sh.appendRow([k, d]); });
  Logger.log('網站設定：' + JSON.stringify(siteSettings_()));
  Logger.log('傳達事項資料夾：' + docFolder_().getName());
  Logger.log('備份資料夾：' + backupFolder_().getName());
  const d = dutySheet_();
  try { Logger.log('行事曆同步：新增 ' + syncDutyCal_(true) + ' 場活動'); } catch (e) { Logger.log('行事曆同步失敗：' + e); }
  Logger.log('創價班執勤表：' + d.getParent().getName() + ' 的「創價班」分頁，近期 ' + readDuty_().length + ' 場');
}

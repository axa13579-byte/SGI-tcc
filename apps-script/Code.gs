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
  const who = verifyToken_(req.idToken), email = who.email;
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const users = readTab_(ss, '登入名單');
  const idx = users.findIndex(r => pick_(r, ['Gmail', 'gmail', 'Email', 'email', '信箱']).toLowerCase() === email);
  if (idx < 0) { logDenied_(ss, email); return { ok: false, error: 'not_allowed', email: email }; }
  const u = users[idx];
  const rows = readTab_(ss, '名單');

  const me = {
    email: email,
    name: pick_(u, ['姓名']).replace(/^[（(]?你的名字[)）]?$/, '') || safe_(who.name),
    role: pick_(u, ['職務']),
    scope: pick_(u, ['範圍', '層級']).replace(/^區$/, '全區'),
    hq: pick_(u, ['本部']),
    br: pick_(u, ['支部']),
    area: pick_(u, ['地區'])
  };
  // 只用你在登入名單上親手填的姓名去對名單；Google 帳號名字可以被本人改，不能拿來決定範圍
  const sheetName = pick_(u, ['姓名']).replace(/^[（(]?你的名字[)）]?$/, '');
  if (!me.role && !me.hq && !me.br && !me.area && sheetName) {
    const m = rows.find(r => pick_(r, ['姓名']) === sheetName);
    if (m) { me.role = pick_(m, ['職務']); me.hq = pick_(m, ['本部']); me.br = pick_(m, ['支部']); me.area = pick_(m, ['地區']); }
  }
  if (!me.scope) me.scope = me.area ? '地區' : me.br ? '支部' : me.hq ? '本部' : '全區';
  if (me.scope === '全區' && !pick_(u, ['範圍', '層級']) && !me.role) return { ok: false, error: 'bad_scope', email: email };
  const LV = { '全區': 0, '本部': 1, '支部': 2, '地區': 3 };
  if (!(me.scope in LV)) return { ok: false, error: 'bad_scope', email: email };
  const need = [null, 'hq', 'br', 'area'][LV[me.scope]];
  if (need && !me[need]) return { ok: false, error: 'bad_scope', email: email };

  const inScope = p => {
    if (me.scope === '全區') return true;
    if (me.scope === '本部') return norm_(p.hq) === norm_(me.hq);
    if (me.scope === '支部') return norm_(p.br) === norm_(me.br) && (!me.hq || !p.hq || norm_(p.hq) === norm_(me.hq));
    return norm_(p.area) === norm_(me.area) && (!me.br || !p.br || norm_(p.br) === norm_(me.br));
  };

  const now = new Date();
  const thisM = Utilities.formatDate(now, TZ, 'yyyy-MM');
  const prevM = Utilities.formatDate(new Date(now.getFullYear(), now.getMonth() - 1, 15), TZ, 'yyyy-MM');
  const att = {};
  readTab_(ss, '出席').forEach(r => {
    const m = monthOf_(r['月份']);
    if (m !== thisM && m !== prevM) return;
    const k = pick_(r, ['姓名']) + '|' + norm_(pick_(r, ['地區']));
    att[k] = att[k] || { month: 0, prev: 0 };
    att[k][m === thisM ? 'month' : 'prev'] += Number(pick_(r, ['出席次數', '次數'])) || 0;
  });

  if (req.action === 'checkin') return checkin_(ss, req, me, rows, inScope);
  if (req.action === 'recs') return { ok: true, me: me, recs: readRecs_(ss, inScope) };

  markLogin_(ss, idx, me.name);
  const people = rows.map(r => {
    const p = {
      name: pick_(r, ['姓名']),
      role: pick_(r, ['職務']) || '部員',
      hq: pick_(r, ['本部']),
      br: pick_(r, ['支部']),
      area: pick_(r, ['地區']),
      group: pick_(r, ['組', '組別']),
      talent: [pick_(r, ['人才單位']), pick_(r, ['學生部別'])].filter(Boolean).join('、'),
      tel: phone_(pick_(r, ['電話', '手機'])),
      age: pick_(r, ['年齡'])
    };
    const a = att[p.name + '|' + norm_(p.area)] || {};
    p.month = a.month || 0;
    p.prev = a.prev || 0;
    return p;
  }).filter(p => p.name && inScope(p));

  return { ok: true, me: me, people: people, month: thisM, recs: readRecs_(ss, inScope) };
}

const REC_HEAD = ['日期', '活動', '姓名', '本部', '支部', '地區', '登記人', '登記時間'];

/** 讀「出席紀錄」裡最近 6 個月、在這個人範圍內的紀錄 */
function readRecs_(ss, inScope) {
  const from = Utilities.formatDate(new Date(Date.now() - 186 * 864e5), TZ, 'yyyy-MM-dd');
  return readTab_(ss, '出席紀錄').map(r => ({
    d: dateOf_(r['日期']), ev: pick_(r, ['活動']), name: pick_(r, ['姓名']),
    hq: pick_(r, ['本部']), br: pick_(r, ['支部']), area: pick_(r, ['地區'])
  })).filter(r => r.d && r.d >= from && r.name && inScope(r)).map(r => ({ d: r.d, ev: r.ev, name: r.name, area: r.area }));
}

/**
 * 網站在某場活動打勾／取消打勾。req = { action:'checkin', d:'2026-12-28', ev:'四部區會', items:[{ name, area, on }] }
 * 只能登記自己範圍內、名單上有的人。
 */
function checkin_(ss, req, me, rows, inScope) {
  const d = dateOf_(req.d), ev = String(req.ev || '').trim().slice(0, 100).replace(/^[=+\-@\s]+/, '');
  if (!d || !ev) return { ok: false, error: 'bad_event' };
  const items = (req.items || []).slice(0, 800);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, error: 'busy' };
  try {
    let sh = ss.getSheetByName('出席紀錄');
    if (!sh) { sh = ss.insertSheet('出席紀錄'); sh.getRange(1, 1, 1, REC_HEAD.length).setValues([REC_HEAD]).setFontWeight('bold'); sh.setFrozenRows(1); sh.getRange('A:A').setNumberFormat('@'); }
    const h = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(x => String(x).trim());
    const col = k => h.indexOf(k);
    const data = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, h.length).getDisplayValues() : [];
    const key = (n, a) => n + '|' + norm_(a);
    const have = {};
    data.forEach((r, i) => { if (dateOf_(r[col('日期')]) === d && String(r[col('活動')]).trim() === ev) have[key(String(r[col('姓名')]).trim(), r[col('地區')])] = i + 2; });
    const stamp = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
    const add = [], del = [];
    let skipped = 0;
    const roster = rows.map(r => ({ name: pick_(r, ['姓名']), hq: pick_(r, ['本部']), br: pick_(r, ['支部']), area: pick_(r, ['地區']) }));
    items.forEach(it => {
      const name = String(it.name || '').trim();
      const p = roster.find(x => x.name === name && norm_(x.area) === norm_(it.area || ''));
      if (!p || !inScope(p)) { skipped++; return; }
      const k = key(p.name, p.area);
      if (it.on && !have[k]) {
        const row = h.map(c => ({ '日期': d, '活動': ev, '姓名': p.name, '本部': p.hq, '支部': p.br, '地區': p.area, '登記人': safe_(me.name) || me.email, '登記時間': stamp })[c] ?? '');
        add.push(row); have[k] = -1;
      } else if (!it.on && have[k] > 0) { del.push(have[k]); delete have[k]; }
    });
    del.sort((a, b) => b - a).forEach(r => sh.deleteRow(r));
    if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, h.length).setValues(add);
    return { ok: true, added: add.length, removed: del.length, skipped: skipped, recs: readRecs_(ss, inScope) };
  } finally { lock.releaseLock(); }
}

/** 確認 Google 登入的身分證明是真的、是給這個網站的 */
function verifyToken_(tok) {
  if (!tok) throw new Error('no_token');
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

/** 在「登入名單」記下最後登入時間和次數（空白＝還沒登入成功過） */
function markLogin_(ss, idx, name) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    const sh = ss.getSheetByName('登入名單');
    const h = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(x => String(x).trim());
    let cT = h.indexOf('最後登入') + 1, cN = h.indexOf('登入次數') + 1;
    if (!cT) { cT = h.length + 1; sh.getRange(1, cT).setValue('最後登入').setFontWeight('bold'); h.push('最後登入'); }
    if (!cN) { cN = h.length + 1; sh.getRange(1, cN).setValue('登入次數').setFontWeight('bold'); }
    const row = idx + 2;
    const cName = h.indexOf('姓名') + 1;
    if (cName && name) {
      const cur = String(sh.getRange(row, cName).getDisplayValue()).trim();
      if (!cur || /^[（(]?你的名字[)）]?$/.test(cur)) sh.getRange(row, cName).setValue(safe_(name));
    }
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
function safe_(s) { return String(s || '').trim().replace(/^[=+\-@\s]+/, '').slice(0, 60); }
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

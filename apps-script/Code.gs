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
  const t0 = Date.now();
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
  me.listedName = sheetName;
  if (!me.role && !me.hq && !me.br && !me.area && sheetName) {
    // 名單裡同名的人不只一位時，不知道是哪一位，先擋下來（請在登入名單填本部／支部／地區）
    const ms = rows.filter(r => pick_(r, ['姓名']) === sheetName);
    if (ms.length > 1) return { ok: false, error: 'same_name', email: email };
    const m = ms[0];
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

  if (req.action === 'checkin') return checkin_(ss, req, me, rows, inScope);
  if (req.action === 'recs') return { ok: true, me: me, recs: readRecs_(ss, inScope) };
  if (req.action === 'duty_save') return dutySave_(req, me);
  if (req.action === 'meet_role') return meetRole_(ss, req, me, inScope);
  if (req.action === 'ev_role') return evRoleSave_(ss, req, me);
  // 關懷紀錄只給幹部（職務不是部員／會員，或區級），而且看不到寫自己的紀錄
  const careLead = me.scope === '全區' || (!!me.role && !/部員|會員/.test(me.role));
  const careScope = c => careLead && inScope(c) && !(me.listedName && c.name === me.listedName);
  if (req.action === 'plan') { const p = planData_(); return p ? { ok: true, plan: p } : { ok: false, error: 'no_plan' }; }
  if (req.action === 'plan_pdf') return planPdf_();
  if (req.action === 'doc_up') return docUp_(ss, req, me);
  if (req.action === 'doc_get') return docGet_(ss, req, me, careLead);
  if (req.action === 'doc_del') return docDel_(ss, req, me);
  if (req.action === 'hl_save') return hlSave_(ss, req, me);
  if (req.action === 'care_add') return careLead ? careAdd_(ss, req, me, rows, careScope) : { ok: false, error: 'no_permission' };
  if (req.action === 'admin_logins') return adminLogins_(ss, me);
  if (req.action === 'app_ok' || req.action === 'app_no') return appDecide_(ss, req, me, rows, req.action === 'app_ok');
  if (req.action === 'care_del') return careLead ? careDel_(ss, req, me, careScope) : { ok: false, error: 'no_permission' };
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
  const att = {}, attMonths = {};
  tabOnce_(ss, '出席').forEach(r => {
    const m = monthOf_(r['月份']);
    if (m) attMonths[m] = 1;
    const mi = trendMonths.indexOf(m);
    if (mi < 0) return;
    const k = pick_(r, ['姓名']) + '|' + norm_(pick_(r, ['地區']));
    att[k] = att[k] || { month: 0, prev: 0, h: [0, 0, 0, 0, 0, 0] };
    const n = Number(pick_(r, ['出席次數', '次數'])) || 0;
    att[k].h[mi] += n;
    if (m === thisM) att[k].month += n; else if (m === prevM) att[k].prev += n;
  });
  const people = rows.map(r => {
    const p = {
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
    const a = att[p.name + '|' + norm_(p.area)] || {};
    p.month = a.month || 0;
    p.prev = a.prev || 0;
    if (a.h && a.h.some(Boolean)) p.h = a.h;
    return p;
  }).filter(p => p.name && inScope(p));

  return { ok: true, me: me, people: people, month: thisM, recs: readRecs_(ss, inScope), meetings: meetingsFor_(me, inScope, quick), duty: quick ? dutyList_() : dutySafe_(), cal: calSafe_(quick), evroles: evRolesSafe_(ss), cares: careLead ? readCares_(ss, careScope) : null, docs: readDocs_(ss, me, careLead), hls: readHls_(ss, me, careLead), settings: siteSettings_(), goals: goalsFor_(ss, me, inScope), apps: canApprove_(me) ? readApps_(ss, rows) : null, admin: canApprove_(me), fresh: freshness_(ss, rows), kyodai: (planData_() || {}).site || '', sess: sessMake_(email), trend: { months: trendMonths, have: Object.keys(attMonths).filter(m => trendMonths.indexOf(m) >= 0).sort() }, ms: Date.now() - t0 };
}

/** 登入後在背景補做的事；座談會表、行事曆如果有重新讀，就把新的一起回給網站 */
function afterLogin_(ss, me, inScope, idx) {
  try { markLogin_(ss, idx); } catch (e) {}
  const out = { ok: true };
  try { if (syncDutyCal_(false) > 0) out.duty = dutyList_(); } catch (e) { console.warn('行事曆同步失敗：' + e); }
  const m = meetingsFor_(me, inScope); if (made_.meetings) out.meetings = m;
  const c = calSafe_(); if (made_.cal) out.cal = c;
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
  const v = make(); made_[name] = 1;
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

/** 讀「出席紀錄」裡最近 6 個月、在這個人範圍內的紀錄 */
function readRecs_(ss, inScope) {
  const from = Utilities.formatDate(new Date(Date.now() - 186 * 864e5), TZ, 'yyyy-MM-dd');
  return readTab_(ss, '出席紀錄').map(r => ({
    d: dateOf_(r['日期']), ev: pick_(r, ['活動']), name: pick_(r, ['姓名']),
    hq: pick_(r, ['本部']), br: pick_(r, ['支部']), area: pick_(r, ['地區'])
  })).filter(r => r.d && r.d >= from && r.name && inScope(r)).map(r => ({ d: r.d, ev: r.ev, name: r.name, area: r.area }));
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
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) { file.setTrashed(true); return { ok: false, error: 'busy' }; }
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
function docDel_(ss, req, me) {
  if (!canApprove_(me)) return { ok: false, error: 'no_permission' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, error: 'busy' };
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
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, error: 'busy' };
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
function readCares_(ss, inScope) {
  try {
    const sh = ss.getSheetByName('關懷紀錄');
    if (!sh || sh.getLastRow() < 2) return [];
    const from = Utilities.formatDate(new Date(Date.now() - 180 * 864e5), TZ, 'yyyy-MM-dd');
    const all = sh.getRange(2, 1, sh.getLastRow() - 1, Math.min(CARE_HEAD.length, sh.getMaxColumns())).getDisplayValues().map((r, i) => ({
      row: i + 2, d: dateOf_(r[0]), name: String(r[1]).trim(), hq: String(r[2]).trim(), br: String(r[3]).trim(), area: String(r[4]).trim(),
      kind: String(r[5]).trim(), text: String(r[6]).trim(), by: String(r[7]).trim(), at: String(r[8]).trim(), next: dateOf_(r[9]) || '',
      g1: String(r[10] || '').trim(), g2: String(r[11] || '').trim()
    })).filter(c => c.d && c.name && inScope(c));
    // 半年內的紀錄，加上每人最新一筆有寫目標的（目標跟著人，不會因為太久沒寫就消失）
    const goalRow = {};
    const lostRow = {};
    all.forEach(c => {
      const k = c.name + '|' + norm_(c.area);
      if (c.g1 || c.g2) { const o = goalRow[k]; if (!o || c.d + c.at >= o.d + o.at) goalRow[k] = c; }
      if (c.kind === '失聯' || c.kind === '恢復') { const o = lostRow[k]; if (!o || c.at > o.at || (c.at === o.at && c.row > o.row)) lostRow[k] = c; }
    });
    const keep = {}; Object.keys(goalRow).forEach(k => { keep[goalRow[k].row] = 1; }); Object.keys(lostRow).forEach(k => { keep[lostRow[k].row] = 1; });
    return all.filter(c => c.d >= from || keep[c.row]).slice(-3000);
  } catch (e) { return []; }
}
function careAdd_(ss, req, me, rows, inScope) {
  const name = String(req.name || '').trim();
  const r = rows.find(x => pick_(x, ['姓名']) === name && norm_(pick_(x, ['地區'])) === norm_(req.area || ''));
  const p = r ? { name: name, hq: pick_(r, ['本部']), br: pick_(r, ['支部']), area: pick_(r, ['地區']) } : null;
  if (!p || !inScope(p)) return { ok: false, error: 'no_permission' };
  const d = dateOf_(req.d) || Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  const kind = CARE_KINDS.indexOf(req.kind) >= 0 ? req.kind : '其他';
  const text = safe_(String(req.text || '').replace(/\r/g, ''), 1000);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, error: 'busy' };
  try {
    const next = dateOf_(req.next) || '';
    careSheet_(ss).appendRow([d, p.name, p.hq, p.br, p.area, kind, text, safe_(me.listedName) || me.email, Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), next, safe_(req.g1, 200), safe_(req.g2, 200)]);
  } finally { lock.releaseLock(); }
  return { ok: true, cares: readCares_(ss, inScope) };
}
function careDel_(ss, req, me, inScope) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, error: 'busy' };
  try {
    const sh = ss.getSheetByName('關懷紀錄'), row = Number(req.row) || 0;
    if (!sh || row < 2 || row > sh.getLastRow()) return { ok: false, error: 'changed', cares: readCares_(ss, inScope) };
    const r = sh.getRange(row, 1, 1, CARE_HEAD.length).getDisplayValues()[0];
    if (String(r[1]).trim() !== String(req.name || '').trim() || String(r[8]).trim() !== String(req.at || '').trim()) return { ok: false, error: 'changed', cares: readCares_(ss, inScope) };
    const mine = !!me.listedName && String(r[7]).trim() === safe_(me.listedName);
    if (!(me.scope === '全區' || mine) || !inScope({ hq: r[2], br: r[3], area: r[4] })) return { ok: false, error: 'no_permission' };
    sh.deleteRow(row);
  } finally { lock.releaseLock(); }
  return { ok: true, cares: readCares_(ss, inScope) };
}

/**
 * 網站在某場活動打勾／取消打勾。req = { action:'checkin', d:'2026-12-28', ev:'四部區會', items:[{ name, area, on }] }
 * 只能登記自己範圍內、名單上有的人。
 */
function checkin_(ss, req, me, rows, inScope) {
  const d = dateOf_(req.d), evN = x => String(x || '').replace(/\s+/g, ' ').trim(), ev = evN(req.ev).slice(0, 100).replace(/^[=+\-@\s]+/, '');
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
    data.forEach((r, i) => { if (dateOf_(r[col('日期')]) === d && evN(r[col('活動')]) === ev) have[key(String(r[col('姓名')]).trim(), r[col('地區')])] = i + 2; });
    const stamp = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
    const add = [], del = [];
    let skipped = 0; const skippedNames = [];
    const roster = rows.map(r => ({ name: pick_(r, ['姓名']), hq: pick_(r, ['本部']), br: pick_(r, ['支部']), area: pick_(r, ['地區']) }));
    items.forEach(it => {
      const name = String(it.name || '').trim();
      // 先用姓名＋地區對；本部、支部幹部名單上沒有地區，網站送來的是分組名稱，就改用「範圍內只有一位同名」來對
      let p = roster.find(x => x.name === name && norm_(x.area) === norm_(it.area || ''));
      if (!p) { const same = roster.filter(x => x.name === name && inScope(x)); if (same.length === 1) p = same[0]; }
      if (!p || !inScope(p)) { skipped++; if (skippedNames.length < 30) skippedNames.push(name); return; }
      const k = key(p.name, p.area);
      if (it.on && !have[k]) {
        const row = h.map(c => ({ '日期': d, '活動': ev, '姓名': p.name, '本部': p.hq, '支部': p.br, '地區': p.area, '登記人': safe_(me.name) || me.email, '登記時間': stamp })[c] ?? '');
        add.push(row); have[k] = -1;
      } else if (!it.on && have[k] > 0) { del.push(have[k]); delete have[k]; }
    });
    del.sort((a, b) => b - a).forEach(r => sh.deleteRow(r));
    if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, h.length).setValues(add);
    if (add.length || del.length) PropertiesService.getScriptProperties().setProperty('att_dirty', '1');
    var out = { ok: true, added: add.length, removed: del.length, skipped: skipped, skippedNames: skippedNames, recs: readRecs_(ss, inScope) };
  } finally { lock.releaseLock(); }
  attSummaryMaybe_(ss);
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
  const recs = readTab_(ss, '出席紀錄').map(r => ({ d: dateOf_(r['日期']), ev: String(pick_(r, ['活動'])).replace(/\s+/g, ' ').trim(), name: pick_(r, ['姓名']), hq: pick_(r, ['本部']), br: pick_(r, ['支部']), area: pick_(r, ['地區']) })).filter(r => r.d && r.ev && r.name);
  const g = {};
  recs.forEach(r => { const k = r.d + '|' + r.ev; (g[k] = g[k] || []).push(r); });
  const keys = Object.keys(g).sort().reverse();
  try { personSheet_(ss, recs, keys); } catch (e) {}
  const head = ['日期', '活動', '人數', '中清本部', '中興本部', '區級／其他', '出席名單（依地區）'];
  const rows = keys.map(k => {
    const rs = g[k], by = {};
    rs.forEach(r => { const u = r.area ? norm_(r.area) : r.br ? norm_(r.br) + '支部幹部' : r.hq ? norm_(r.hq) + '本部幹部' : '區幹部'; (by[u] = by[u] || []).push(r.name); });
    const n = h => rs.filter(r => norm_(r.hq) === h).length;
    return [rs[0].d, rs[0].ev, rs.length, n('中清'), n('中興'), rs.length - n('中清') - n('中興'), Object.keys(by).map(u => u + '：' + by[u].join('、')).join('\n')];
  });
  let sh = ss.getSheetByName('出席總表');
  if (!sh) { sh = ss.insertSheet('出席總表'); sh.setFrozenRows(1); sh.setColumnWidth(2, 240); sh.setColumnWidth(7, 520); }
  sh.clearContents();
  sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#1F4AA8').setFontColor('#ffffff');
  if (rows.length) { sh.getRange(2, 1, rows.length, 1).setNumberFormat('@'); sh.getRange(2, 1, rows.length, head.length).setValues(rows).setVerticalAlignment('top'); sh.getRange(2, 7, rows.length, 1).setWrap(true); }
}
/**
 * 「個人出席表」分頁：名單上每人一列，右邊每場活動一欄（最新的在最左邊），有來就打 ✓。
 * 跟出席總表一樣，每次點名後整張重寫，不要手動改。最多放最近 150 場。
 */
function personSheet_(ss, recs, keys) {
  const roster = readTab_(ss, '名單').map(r => ({ name: pick_(r, ['姓名']), role: pick_(r, ['職務']), hq: pick_(r, ['本部']), br: pick_(r, ['支部']), area: pick_(r, ['地區']), grp: pick_(r, ['組', '組別']) })).filter(p => p.name);
  const ev = keys.slice(0, 150), col = {}; ev.forEach((k, i) => { col[k] = i; });
  const pk = (n, hq, br, area) => n + '|' + (area ? norm_(area) : '@' + norm_(br) + '@' + norm_(hq));
  const hit = {};
  recs.forEach(r => { const i = col[r.d + '|' + r.ev]; if (i === undefined) return; const k = pk(r.name, r.hq, r.br, r.area); (hit[k] = hit[k] || {})[i] = 1; });
  const head = ['本部', '支部', '地區', '組', '姓名', '職務', '出席場數'].concat(ev.map(k => k.slice(5, 10).replace('-', '/') + ' ' + k.slice(11)));
  const rows = roster.map(p => { const h = hit[pk(p.name, p.hq, p.br, p.area)] || {}; return [p.hq, p.br, p.area, p.grp, p.name, p.role, Object.keys(h).length].concat(ev.map((_, i) => h[i] ? '✓' : '')); });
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
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return { ok: false, error: 'busy' };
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
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return { ok: false, error: 'busy' };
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
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return '';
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
// 網站顯示用的設定（年度主題、口號、雲端資料夾連結），在「設定」分頁改，登入後網站就換新
const SITE_SETTINGS = [['年度主題', 'theme', '邁向創立100周年 踴躍前進之年'], ['年度', 'year', '2027'], ['中區口號', 'slogan', '一人立起，中區沸騰'], ['男子部雲端資料夾', 'drive', '']];
function siteSettings_() {
  const o = {};
  try {
    SITE_SETTINGS.forEach(([k, f]) => { const v = setting_(k); if (v) o[f] = f === 'drive' ? (/^https:\/\/(drive|docs)\.google\.com\//.test(v) ? v : '') : v.slice(0, 60); });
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

function meetingsFor_(me, inScope, any) {
  let all;
  try {
    all = cached_('meetings', 'meetings_v4', 300, any, readMeetings_);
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
  return { tabs: all.tabs, list: list };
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
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, error: 'busy' };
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
function readEvRoles_(ss) {
  const sh = ss.getSheetByName('活動擔當');
  if (!sh || sh.getLastRow() < 2) return [];
  const from = Utilities.formatDate(new Date(Date.now() - 31 * 864e5), TZ, 'yyyy-MM-dd');
  return sh.getRange(2, 1, sh.getLastRow() - 1, 7).getDisplayValues().map(r => {
    const o = { d: dutyDate_(r[0]), ev: String(r[1]).trim() };
    EVROLE_KEYS.forEach((k, j) => { o[k] = String(r[2 + j] || '').trim(); });
    return o;
  }).filter(o => o.d && o.ev && o.d >= from);
}
function evRolesSafe_(ss) { try { return { list: readEvRoles_(ss) }; } catch (e) { return { error: String(e && e.message || e), list: [] }; } }
function evRoleSave_(ss, req, me) {
  const d = dateOf_(req.d), ev = safe_(req.ev, 80), f = req.fields || {};
  if (!d || !ev) return { ok: false, error: 'bad_event' };
  const hq = (ev.match(/^\s*([\u4e00-\u9fff]{1,6}?本部)/) || [])[1] || '';
  if (me.scope !== '全區' && !(hq && norm_(me.hq) === norm_(hq))) return { ok: false, error: 'no_permission' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, error: 'busy' };
  try {
    const sh = evRoleSheet_(ss), have = evRoleRows_(sh), k = evRoleKey_(d, ev);
    const cur = have[k] ? sh.getRange(have[k], 1, 1, 7).getDisplayValues()[0] : null;
    const vals = [d, ev].concat(EVROLE_KEYS.map((key, j) => f[key] === undefined ? (cur ? cur[2 + j] : '') : safe_(f[key], 40)), [(me.name || me.email) + ' ' + Utilities.formatDate(new Date(), TZ, 'MM/dd HH:mm')]);
    if (cur) sh.getRange(have[k], 1, 1, vals.length).setValues([vals]); else sh.appendRow(vals);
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
    const lock = LockService.getScriptLock();
    const mine = !lock.hasLock();
    if (mine) lock.waitLock(20000);
    try { h = migrateDuty_(sh); } finally { if (mine) lock.releaseLock(); }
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

function readDuty_() {
  const sh = dutySheet_();
  if (sh.getLastRow() < 2) return [];
  const v = sh.getRange(2, 1, sh.getLastRow() - 1, DUTY_HEAD.length).getDisplayValues();
  const from = Utilities.formatDate(new Date(Date.now() - 864e5), TZ, 'yyyy-MM-dd');
  return v.map((r, i) => {
    const o = { row: i + 2 };
    DUTY_KEYS.forEach((k, j) => { o[k] = String(r[j] || '').trim(); });
    o.d = dutyDate_(o.d);
    return o;
  }).filter(o => o.d && o.ev && o.d >= from && !/^（範例）/.test(o.ev)).sort((a, b) => (a.d + a.time).localeCompare(b.d + b.time)).slice(0, 60);
}
function dutyList_() { try { return { list: readDuty_() }; } catch (e) { return { error: String(e && e.message || e), list: [] }; } }
function dutySafe_() {
  try { syncDutyCal_(false); } catch (e) { console.warn('行事曆同步失敗：' + e); }
  try { return { list: readDuty_() }; } catch (e) { return { error: String(e && e.message || e), list: [] }; }
}

/**
 * 每月活動自動進「創價班」分頁：讀「台中中區男子部課表」行事曆（這個月＋下個月），
 * 還沒有的活動自動加一列（日期、時間、活動、地點），負責人再填執勤人員。
 * 一小時最多同步一次；在表上刪掉的活動不會再被加回來。
 * 行事曆名稱可在「設定」分頁 A 欄「行事曆名稱」改。
 */
const DUTY_CAL_NAME = '台中中區男子部課表';
/** 網站「活動提醒」：前後一個月的行事曆活動（行事曆頁只顯示這週和下週，其他給補點名、學生部活動提醒用），暫存 10 分鐘 */
function calEvents_(any) { return cached_('cal', 'cal_v3_' + Utilities.formatDate(new Date(), TZ, 'yyyyMMdd'), 600, any, readCal_); }
function readCal_() {
  const name = setting_('行事曆名稱') || DUTY_CAL_NAME;
  const cal = CalendarApp.getCalendarsByName(name)[0];
  if (!cal) throw new Error('找不到行事曆「' + name + '」');
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 31);
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 32);
  const list = cal.getEvents(from, end).map(e => {
    const lines = String(e.getTitle() || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
    let t = lines[0] || '', p = String(e.getLocation() || '').trim() || lines.slice(1).join(' ');
    const us = t.indexOf('_');
    if (us > 0) { if (!p) p = t.slice(us + 1).trim(); t = t.slice(0, us).trim(); }
    const all = e.isAllDayEvent();
    return { d: Utilities.formatDate(e.getStartTime(), TZ, 'yyyy-MM-dd'), s: all ? '' : Utilities.formatDate(e.getStartTime(), TZ, 'HH:mm'), e: all ? '' : Utilities.formatDate(e.getEndTime(), TZ, 'HH:mm'), t: safe_(t, 80), p: safe_(p, 60) };
  });
  return { list: list, from: Utilities.formatDate(from, TZ, 'yyyy-MM-dd'), at: Utilities.formatDate(now, TZ, 'MM/dd HH:mm') };
}
function calSafe_(any) { try { return calEvents_(any); } catch (e) { return { error: String(e && e.message || e), list: [] }; } }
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
  const name = setting_('行事曆名稱') || DUTY_CAL_NAME;
  const cal = CalendarApp.getCalendarsByName(name)[0];
  if (!cal) throw new Error('找不到行事曆「' + name + '」');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return -1;
  try {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const end = new Date(now.getFullYear(), now.getMonth() + 2, 1);
    const props = PropertiesService.getScriptProperties();
    let seen = {};
    try { seen = JSON.parse(props.getProperty('duty_cal_seen') || '{}'); } catch (e) { seen = {}; }
    const sh = dutySheet_();
    const have = {};
    if (sh.getLastRow() >= 2) sh.getRange(2, 1, sh.getLastRow() - 1, 3).getDisplayValues().forEach(r => { have[dutyDate_(r[0]) + '|' + String(r[2]).trim()] = 1; });
    const rows = [];
    cal.getEvents(start, end).forEach(e => {
      const st = e.getStartTime(), d = Utilities.formatDate(st, TZ, 'yyyy-MM-dd');
      const key = Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, e.getId())).slice(0, 10) + d.slice(5).replace('-', '');
      if (seen[key]) return;
      seen[key] = d;
      const lines = String(e.getTitle() || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
      let ev = lines[0] || '', place = String(e.getLocation() || '').trim() || lines.slice(1).join(' ');
      const us = ev.indexOf('_');
      if (us > 0) { if (!place) place = ev.slice(us + 1).trim(); ev = ev.slice(0, us).trim(); }
      ev = safe_(ev, 80); place = safe_(place, 60);
      if (!ev || have[d + '|' + ev]) return;
      have[d + '|' + ev] = 1;
      const tm = e.isAllDayEvent() ? '' : Utilities.formatDate(st, TZ, 'HH:mm');
      rows.push([d, tm, ev, place, gatherOf_(tm, ev)].concat(Array(DUTY_HEAD.length - 6).fill(''), ['自動（行事曆）']));
    });
    const old = Utilities.formatDate(new Date(Date.now() - 62 * 864e5), TZ, 'yyyy-MM-dd');
    Object.keys(seen).forEach(k => { if (seen[k] < old) delete seen[k]; });
    props.setProperty('duty_cal_seen', JSON.stringify(seen)); // 先記下來再寫表，記錄失敗就不會寫入
    if (rows.length) {
      rows.sort((a, b) => (a[0] + a[1]).localeCompare(b[0] + b[1]));
      sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
    }
    cache.put('duty_cal_sync', '1', 3600);
    return rows.length;
  } finally { lock.releaseLock(); }
}

/** 網站新增或修改一場：全區的人都可以；負責人可以改自己那一場 */
function dutySave_(req, me) {
  const f = req.fields || {};
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, error: 'busy' };
  try {
    const sh = dutySheet_();
    const row = Number(req.row) || 0;
    let cur = null;
    if (row >= 2 && row <= sh.getLastRow()) cur = sh.getRange(row, 1, 1, DUTY_HEAD.length).getDisplayValues()[0];
    if (row && (!cur || dutyDate_(cur[0]) !== dateOf_(req.was && req.was.d) || String(cur[2]).trim() !== String(req.was && req.was.ev || '').trim())) return { ok: false, error: 'changed', duty: dutyList_() };
    const isLead = cur && me.listedName && String(cur[5]).trim() === me.listedName;
    if (me.scope !== '全區' && !isLead) return { ok: false, error: 'no_permission' };
    if (req.del) {
      if (!cur || me.scope !== '全區') return { ok: false, error: 'no_permission' };
      sh.deleteRow(row);
      return { ok: true, duty: dutyList_() };
    }
    // 舊畫面沒送的欄位：保留表上原本的內容，不清空
    if (cur) DUTY_KEYS.forEach((k, j) => { if (f[k] === undefined) f[k] = cur[j]; });
    const d = dateOf_(f.d), ev = safe_(f.ev, 80);
    if (!d || !ev) return { ok: false, error: 'bad_event' };
    const vals = [d, safe_(f.time, 20), ev, safe_(f.place, 60), safe_(f.gather, 20) || gatherOf_(f.time, ev), safe_(f.lead, 40), safe_(f.s1, 100), safe_(f.s2, 100), safe_(f.s3, 100), safe_(f.note, 200), (me.name || me.email) + ' ' + Utilities.formatDate(new Date(), TZ, 'MM/dd HH:mm')];
    if (cur) sh.getRange(row, 1, 1, vals.length).setValues([vals]);
    else sh.appendRow(vals);
    return { ok: true, duty: dutyList_() };
  } finally { lock.releaseLock(); }
}

/** 在「登入名單」記下最後登入時間和次數（空白＝還沒登入成功過） */
function markLogin_(ss, idx) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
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

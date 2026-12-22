/**
 * THƯ KÝ KIỆT – Backend Google Apps Script (chỉ thuế TNCN)
 * ------------------------------------------------------------------
 * - Lưu thu nhập & khoản giảm trừ vào Google Sheet
 * - Tính thuế TNCN theo luật mới (kỳ tính thuế 2026)
 * - Gửi mail cảnh báo khi thu nhập tiến gần mức chịu thuế
 * - Đầu năm mới: tự chuyển dữ liệu năm cũ sang tab lưu trữ ThuNhap_<năm> + mail tổng kết
 *
 * Triển khai: chạy hàm setup() 1 lần, sau đó Triển khai > Triển khai mới > Ứng dụng web.
 * Xem README.md để biết các bước chi tiết.
 */

const TZ = 'Asia/Ho_Chi_Minh';

/* ===================== QUY ĐỊNH THUẾ ===================== */
// PHẢI giữ giống assets/tax.js (tests/run.html tự so sánh 2 bên).
// Căn cứ: Luật Thuế TNCN 109/2025/QH15; NQ 110/2025/UBTVQH15 (giảm trừ gia cảnh từ kỳ tính thuế 2026);
// NĐ 253/2026/NĐ-CP (Điều 46, 49, 50, 51); NĐ 68/2026 sửa đổi bởi NĐ 141/2026 (ngưỡng doanh thu 1 tỷ/năm).
const TAX = {
  personal: 15500000 * 12,      // 186.000.000 đ/năm
  dependent: 6200000 * 12,      //  74.400.000 đ/năm mỗi người phụ thuộc
  // Biểu lũy tiến 5 bậc – quy theo năm (tháng × 12)
  brackets: [
    [120000000, 0.05],          // đến 10 tr/tháng
    [360000000, 0.10],          // 10 – 30 tr/tháng
    [720000000, 0.20],          // 30 – 60 tr/tháng
    [1200000000, 0.30],         // 60 – 100 tr/tháng
    [Infinity, 0.35],           // trên 100 tr/tháng
  ],
  businessThreshold: 1000000000, // doanh thu kinh doanh ≤ 1 tỷ/năm: không nộp thuế
  businessRate: 0.02,            // phần vượt 1 tỷ × 2% (dịch vụ)
  deductionCaps: { tuthien: Infinity, yte: 23000000, giaoduc: 24000000, huutri: 36000000 },
  milestones: [50, 70, 80, 90, 100],
};

const INCOME_CATS = {
  luong:     'Lương / thù lao có HĐLĐ từ 3 tháng (công ty)',
  vanglai:   'Thù lao vãng lai (không HĐ / HĐ dưới 3 tháng)',
  kinhdoanh: 'Doanh thu kinh doanh / freelance tự làm',
  mienthue:  'Không chịu thuế (quà người thân, lãi tiết kiệm, hoàn tiền...)',
  giamtru:   'Khoản được giảm trừ (từ thiện, y tế, học phí, hưu trí tự nguyện)',
};
const INCOME_SHORT = { luong: 'Lương', vanglai: 'Thù lao vãng lai', kinhdoanh: 'Freelance', mienthue: 'Không chịu thuế', giamtru: 'Giảm trừ' };
const DEDUCTION_KINDS = { tuthien: 'Từ thiện', yte: 'Y tế', giaoduc: 'Học phí', huutri: 'Hưu trí tự nguyện' };

const MAX_AMOUNT = 1e12;   // chặn số nhập nhầm (1.000 tỷ)
const MAX_TEXT = 200;

const SHEETS = {
  income:   { name: 'ThuNhap',  cols: ['id', 'createdAt', 'date', 'content', 'amount', 'category', 'insurance', 'withheld', 'note', 'kind'] },
  settings: { name: 'CaiDat',   cols: ['key', 'value'] },
  summary:  { name: 'TongKet',  cols: ['year', 'wage', 'insurance', 'deduction', 'taxable', 'estimatedTax', 'withheld', 'balance', 'business', 'exempt', 'archivedAt', 'otherDeduction', 'businessTax'] },
};

/* ===================== WEB API ===================== */
function doGet() {
  return json_({ ok: true, app: 'thu-ky-kiet', time: new Date().toISOString() });
}

function doPost(e) {
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!safeEqual_(String(req.token || ''), String(CONFIG.API_TOKEN))) return json_({ ok: false, error: 'Sai mã truy cập (token).' });
    const handler = Object.prototype.hasOwnProperty.call(HANDLERS, req.action) ? HANDLERS[req.action] : null;
    if (!handler) throw new Error('Hành động không hợp lệ: ' + req.action);
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      return json_({ ok: true, data: handler(req.data || {}) });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return json_({ ok: false, error: String((err && err.message) || err) });
  }
}

const HANDLERS = {
  bootstrap: function () {
    return {
      incomes: readAll_(SHEETS.income).map(incomeOut_),
      settings: { dependents: Number(getSetting_('dependents') || 0) },
      sheetUrl: ss_().getUrl(),
    };
  },
  saveSettings: function (d) {
    const deps = Math.min(20, Math.max(0, Math.floor(Number(d.dependents) || 0)));
    setSetting_('dependents', deps);
    return { dependents: deps };
  },
  addIncome: function (d) { return saveIncome_(d, null); },
  updateIncome: function (d) {
    if (!d.id) throw new Error('Thiếu id.');
    return saveIncome_(d, String(d.id));
  },
  deleteIncome: function (d) { deleteRowById_(SHEETS.income, d.id); return { id: d.id }; },
};

/* ===================== THU NHẬP & THUẾ ===================== */
function cleanIncome_(d) {
  const amount = Math.round(Number(d.amount));
  if (!(amount > 0) || amount > MAX_AMOUNT) throw new Error('Số tiền không hợp lệ.');
  if (!INCOME_CATS[d.category]) throw new Error('Loại thu nhập không hợp lệ.');
  const kind = d.category === 'giamtru' ? (DEDUCTION_KINDS[d.kind] ? d.kind : 'tuthien') : '';
  const fallback = d.category === 'giamtru' ? DEDUCTION_KINDS[kind] : INCOME_SHORT[d.category];
  const money = function (v) { const n = Math.round(Number(v) || 0); return Math.min(MAX_AMOUNT, Math.max(0, n)); };
  const wageLike = d.category === 'luong' || d.category === 'vanglai';
  const withheld = wageLike ? money(d.withheld) : 0;
  if (withheld > amount) throw new Error('Thuế đã trừ không thể lớn hơn số tiền.');
  return {
    date: parseDate_(d.date),
    content: safeText_(String(d.content || '').trim().slice(0, MAX_TEXT) || fallback), // nội dung không bắt buộc
    amount: amount,
    category: d.category,
    insurance: d.category === 'luong' ? money(d.insurance) : 0,
    withheld: withheld,
    note: safeText_(String(d.note || '').slice(0, MAX_TEXT)),
    kind: kind,
  };
}

/** Thêm (id = null) hoặc sửa 1 khoản; gửi mail cảnh báo nếu chạm mốc. */
function saveIncome_(d, id) {
  const c = cleanIncome_(d);
  const year = c.date.getFullYear();
  const sh = sheet_(SHEETS.income);
  let old = null;
  if (id) {
    old = readAll_(SHEETS.income).filter(function (r) { return r.id === id; })[0];
    if (!old) throw new Error('Không tìm thấy khoản cần sửa.');
  }
  const before = computeSummary_(year);
  const row = [id || uid_(), old ? old.createdAt : new Date(), c.date, c.content, c.amount, c.category, c.insurance, c.withheld, c.note, c.kind];
  if (old) sh.getRange(old._row, 1, 1, row.length).setValues([row]);
  else sh.appendRow(row);
  const after = computeSummary_(year);

  let alertSent = false;
  try { alertSent = maybeAlert_(before, after, c.category, c.content, c.amount); } catch (err) { console.error(err); }
  return { income: incomeOut_(rowToObj_(SHEETS.income.cols, row)), alertSent: alertSent };
}

function computeSummary_(year) {
  const deps = Number(getSetting_('dependents') || 0);
  const rows = readAll_(SHEETS.income).filter(function (r) { return toDate_(r.date).getFullYear() === year; });
  return calcTax_(rows, deps, year);
}

function calcTax_(rows, deps, year) {
  deps = Math.max(0, Math.floor(Number(deps) || 0));
  let wage = 0, casual = 0, insurance = 0, withheld = 0, business = 0, exempt = 0;
  const other = { tuthien: 0, yte: 0, giaoduc: 0, huutri: 0 };
  rows.forEach(function (r) {
    const a = Number(r.amount) || 0;
    if (r.category === 'luong' || r.category === 'vanglai') {
      wage += a;
      if (r.category === 'vanglai') casual += a;
      insurance += Number(r.insurance) || 0;
      withheld += Number(r.withheld) || 0;
    } else if (r.category === 'kinhdoanh') business += a;
    else if (r.category === 'giamtru') other[TAX.deductionCaps[r.kind] ? r.kind : 'tuthien'] += a;
    else exempt += a;
  });
  let otherDeduction = 0, otherRaw = 0;
  Object.keys(other).forEach(function (k) { otherRaw += other[k]; otherDeduction += Math.min(other[k], TAX.deductionCaps[k]); });
  const familyDeduction = TAX.personal + deps * TAX.dependent;
  const deduction = familyDeduction + otherDeduction;
  const net = Math.max(0, wage - insurance);
  const taxable = Math.max(0, net - deduction);
  const estimatedTax = progressive_(taxable);
  return {
    year: year, deps: deps, wage: wage, casual: casual, insurance: insurance, net: net,
    familyDeduction: familyDeduction, otherDeduction: otherDeduction, otherRaw: otherRaw, deduction: deduction,
    taxable: taxable, estimatedTax: estimatedTax, withheld: withheld, balance: estimatedTax - withheld,
    pct: (net / deduction) * 100, remaining: Math.max(0, deduction - net),
    business: business, businessPct: (business / TAX.businessThreshold) * 100,
    businessRemaining: Math.max(0, TAX.businessThreshold - business),
    businessTax: Math.round(Math.max(0, business - TAX.businessThreshold) * TAX.businessRate),
    exempt: exempt, count: rows.length,
  };
}

function progressive_(taxable) {
  let tax = 0, prev = 0;
  for (let i = 0; i < TAX.brackets.length; i++) {
    const cap = TAX.brackets[i][0], rate = TAX.brackets[i][1];
    if (taxable <= prev) break;
    tax += (Math.min(taxable, cap) - prev) * rate;
    prev = cap;
  }
  return Math.round(tax);
}

function maybeAlert_(before, after, category, content, amount) {
  const crossed = TAX.milestones.filter(function (m) { return before.pct < m && after.pct >= m; });
  const bizCrossed = [80, 100].filter(function (m) { return before.businessPct < m && after.businessPct >= m; });
  const nearLimit = after.pct >= 90 && (category === 'luong' || category === 'vanglai');
  if (!crossed.length && !bizCrossed.length && !nearLimit) return false;

  const s = after;
  const over = s.pct >= 100;
  const headline = over
    ? 'ĐÃ VƯỢT mức giảm trừ ' + money_(s.net - s.deduction) + ' – đang phát sinh thuế TNCN'
    : 'Còn ' + (100 - s.pct).toFixed(1) + '% (' + money_(s.remaining) + ') nữa là chạm mức chịu thuế TNCN';
  const color = over ? '#D92D20' : s.pct >= 80 ? '#FFA800' : '#0A84FF';

  const html =
    '<div style="font-family:Roboto,Arial,sans-serif;max-width:560px;margin:auto;border-radius:14px;overflow:hidden;border:1px solid #DBEDFF">' +
    '<div style="background:linear-gradient(135deg,#0A84FF,#003B8E);color:#fff;padding:18px 22px">' +
    '<div style="font-size:12px;letter-spacing:2px;opacity:.85">THƯ KÝ KIỆT · THUẾ TNCN ' + s.year + '</div>' +
    '<div style="font-size:22px;font-weight:800;margin-top:6px">Đã dùng ' + s.pct.toFixed(1) + '% mức giảm trừ</div></div>' +
    '<div style="padding:22px">' +
    '<div style="font-size:20px;font-weight:800;color:' + color + ';line-height:1.35">' + headline + '</div>' +
    '<div style="height:14px;background:#F2F4F7;border-radius:8px;margin:16px 0;overflow:hidden">' +
    '<div style="height:14px;width:' + Math.min(100, s.pct).toFixed(1) + '%;background:' + color + '"></div></div>' +
    '<table style="width:100%;font-size:14px;border-collapse:collapse">' +
    row_('Khoản vừa nhập', escape_(content) + ' – <b>' + money_(amount) + '</b>') +
    row_('Thu nhập chịu thuế (sau BH)', money_(s.net)) +
    row_('Mức giảm trừ cả năm', money_(s.deduction) + ' (' + s.deps + ' người phụ thuộc' + (s.otherDeduction ? ', giảm trừ khác ' + money_(s.otherDeduction) : '') + ')') +
    row_('Thuế ước tính cả năm', money_(s.estimatedTax)) +
    row_('Thuế đã bị khấu trừ', money_(s.withheld)) +
    row_(s.balance >= 0 ? 'Ước tính phải nộp thêm' : 'Ước tính được hoàn', money_(Math.abs(s.balance))) +
    (bizCrossed.length ? row_('Doanh thu kinh doanh', money_(s.business) + ' / 1 tỷ (' + s.businessPct.toFixed(1) + '%)') : '') +
    '</table>' +
    '<p style="font-size:12px;color:#667085;margin-top:18px">Số liệu ước tính theo biểu thuế 5 bậc và giảm trừ 15,5 tr/tháng (NQ 110/2025). Đối chiếu chứng từ khấu trừ khi quyết toán.</p>' +
    '</div></div>';

  MailApp.sendEmail({
    to: CONFIG.ALERT_EMAIL,
    subject: (over ? '🔴 ' : s.pct >= 80 ? '🟠 ' : '🔵 ') + 'Thuế TNCN: ' + headline,
    htmlBody: html,
    name: 'Thư ký ' + CONFIG.OWNER_NAME,
  });
  return true;
}

/* ===================== CUỐI NĂM: LƯU TRỮ ===================== */
/* Chạy mỗi ngày lúc 0h: dòng thu nhập thuộc năm cũ → tab ThuNhap_<năm>, xoá khỏi tab chính,
   ghi dòng tổng kết vào tab TongKet và gửi mail tổng kết năm. Chạy lại nhiều lần không sinh trùng. */
function yearEndRollover() {
  const ss = ss_();
  const sh = sheet_(SHEETS.income);
  const values = sh.getDataRange().getValues();
  values.shift();
  const head = SHEETS.income.cols;
  const currentYear = new Date().getFullYear();
  const keep = [], byYear = {};
  values.forEach(function (r) {
    if (r[0] === '') return;
    r = r.slice(0, head.length);
    while (r.length < head.length) r.push('');
    const y = toDate_(r[2]).getFullYear();
    if (y < currentYear) (byYear[y] = byYear[y] || []).push(r); else keep.push(r);
  });
  const years = Object.keys(byYear);
  if (!years.length) return;

  const deps = Number(getSetting_('dependents') || 0);
  years.forEach(function (y) {
    const rows = byYear[y];
    const name = 'ThuNhap_' + y;
    let arch = ss.getSheetByName(name);
    if (!arch) { arch = ss.insertSheet(name); arch.appendRow(head); styleHeader_(arch, head.length); }
    arch.getRange(arch.getLastRow() + 1, 1, rows.length, head.length).setValues(rows);
    formatIncomeSheet_(arch);

    const s = calcTax_(rows.map(function (r) { return rowToObj_(head, r); }), deps, Number(y));
    sheet_(SHEETS.summary).appendRow([Number(y), s.wage, s.insurance, s.deduction, s.taxable, s.estimatedTax, s.withheld, s.balance, s.business, s.exempt, new Date(), s.otherDeduction, s.businessTax]);
    MailApp.sendEmail({
      to: CONFIG.ALERT_EMAIL,
      subject: '📊 Tổng kết thu nhập & thuế TNCN năm ' + y,
      htmlBody: '<div style="font-family:Roboto,Arial,sans-serif"><h2 style="color:#003B8E">Tổng kết năm ' + y + '</h2><table style="font-size:14px">' +
        row_('Thu nhập chịu thuế (sau BH)', money_(s.net)) + row_('Giảm trừ gia cảnh', money_(s.familyDeduction)) +
        (s.otherDeduction ? row_('Giảm trừ khác (từ thiện, y tế, học phí…)', money_(s.otherDeduction)) : '') +
        row_('Thu nhập tính thuế', money_(s.taxable)) + row_('Thuế phải nộp cả năm (ước tính)', money_(s.estimatedTax)) +
        row_('Đã bị khấu trừ', money_(s.withheld)) + row_(s.balance >= 0 ? 'Phải nộp thêm khi quyết toán' : 'Được hoàn', money_(Math.abs(s.balance))) +
        row_('Doanh thu kinh doanh', money_(s.business)) + (s.businessTax ? row_('Thuế kinh doanh ước tính', money_(s.businessTax)) : '') +
        row_('Thu nhập không chịu thuế', money_(s.exempt)) +
        '</table><p>Dữ liệu đã được lưu vào tab <b>' + name + '</b>: <a href="' + ss.getUrl() + '">mở Google Sheet</a>. Hạn tự quyết toán thuế TNCN: cuối tháng 4 năm ' + (Number(y) + 1) + '.</p></div>',
      name: 'Thư ký ' + CONFIG.OWNER_NAME,
    });
  });

  sh.getRange(2, 1, Math.max(1, sh.getLastRow() - 1), Math.max(head.length, sh.getLastColumn())).clearContent();
  if (keep.length) sh.getRange(2, 1, keep.length, head.length).setValues(keep);
}

/* ===================== CÀI ĐẶT 1 LẦN ===================== */
function setup() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('SHEET_ID');
  let ss;
  if (id) {
    ss = SpreadsheetApp.openById(id);
  } else {
    ss = SpreadsheetApp.create('THƯ KÝ KIỆT – Thuế TNCN');
    id = ss.getId();
    props.setProperty('SHEET_ID', id);
    try {
      const it = DriveApp.getFoldersByName(CONFIG.SHEET_FOLDER_NAME);
      if (it.hasNext()) DriveApp.getFileById(id).moveTo(it.next());
    } catch (err) { console.warn('Không chuyển được vào thư mục: ' + err.message); }
  }
  ss.setSpreadsheetTimeZone(TZ);
  Object.keys(SHEETS).forEach(function (k) { sheet_(SHEETS[k]); });
  ss.getSheets().forEach(function (s) {
    const n = s.getName();
    if ((n === 'Sheet1' || n === 'Trang tính1') && s.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(s);
  });
  formatIncomeSheet_(sheet_(SHEETS.income));

  // Chỉ còn 1 trigger: lưu trữ cuối năm (xoá cả trigger nhắc lịch của bản cũ nếu có)
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('yearEndRollover').timeBased().everyDays(1).atHour(0).inTimezone(TZ).create();

  MailApp.sendEmail(CONFIG.ALERT_EMAIL, '✅ Thư ký ' + CONFIG.OWNER_NAME + ' đã cài đặt xong',
    'Google Sheet dữ liệu thuế: ' + ss.getUrl() + '\nMail cảnh báo khi thu nhập chạm 50/70/80/90/100% mức giảm trừ.\nLưu trữ cuối năm: tự động lúc 0h mỗi ngày (chỉ chạy khi có dữ liệu năm cũ).');
  console.log('Sheet: ' + ss.getUrl());
  return ss.getUrl();
}

/* Gửi thử 1 mail cảnh báo để kiểm tra */
function testAlert() {
  const s = computeSummary_(new Date().getFullYear());
  maybeAlert_({ pct: 0, businessPct: 0 }, Object.assign({}, s, { pct: Math.max(s.pct, 50) }), 'luong', 'Mail thử nghiệm', 0);
}

/* ===================== TIỆN ÍCH ===================== */
function ss_() {
  const id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if (!id) throw new Error('Chưa chạy hàm setup() trong Apps Script.');
  return SpreadsheetApp.openById(id);
}

function sheet_(def) {
  const ss = ss_();
  let sh = ss.getSheetByName(def.name);
  if (!sh) {
    sh = ss.insertSheet(def.name);
    sh.appendRow(def.cols);
    styleHeader_(sh, def.cols.length);
  } else if (sh.getLastColumn() < def.cols.length) {
    // schema mới thêm cột vào cuối → bổ sung tiêu đề còn thiếu
    sh.getRange(1, 1, 1, def.cols.length).setValues([def.cols]);
    styleHeader_(sh, def.cols.length);
  }
  return sh;
}

function styleHeader_(sh, n) {
  sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, n).setFontWeight('bold').setBackground('#003B8E').setFontColor('#FFFFFF');
}

function formatIncomeSheet_(sh) {
  sh.getRange('C:C').setNumberFormat('dd/MM/yyyy');
  sh.getRange('B:B').setNumberFormat('dd/MM/yyyy HH:mm');
  sh.getRange('E:E').setNumberFormat('#,##0');
  sh.getRange('G:H').setNumberFormat('#,##0');
}

function readAll_(def) {
  const sh = sheet_(def);
  const values = sh.getDataRange().getValues();
  values.shift();
  const head = def.cols;
  const out = [];
  values.forEach(function (r, i) {
    if (r[0] === '') return;
    const o = rowToObj_(head, r);
    o._row = i + 2;
    out.push(o);
  });
  return out;
}

function rowToObj_(cols, r) {
  const o = {};
  cols.forEach(function (c, j) { o[c] = r[j] === undefined ? '' : r[j]; });
  return o;
}

function deleteRowById_(def, id) {
  const r = readAll_(def).filter(function (x) { return x.id === id; })[0];
  if (!r) throw new Error('Không tìm thấy dữ liệu.');
  sheet_(def).deleteRow(r._row);
}

function getSetting_(key) {
  const r = readAll_(SHEETS.settings).filter(function (x) { return x.key === key; })[0];
  return r ? r.value : null;
}

function setSetting_(key, value) {
  const r = readAll_(SHEETS.settings).filter(function (x) { return x.key === key; })[0];
  if (r) sheet_(SHEETS.settings).getRange(r._row, 2).setValue(value);
  else sheet_(SHEETS.settings).appendRow([key, value]);
}

function incomeOut_(r) {
  return {
    id: r.id, date: fmtDate_(r.date), content: String(r.content).replace(/^'(?=[=+\-@])/, ''), amount: Number(r.amount) || 0, category: r.category,
    insurance: Number(r.insurance) || 0, withheld: Number(r.withheld) || 0, note: r.note || '', kind: r.kind || '',
  };
}

function parseDate_(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  if (!m) throw new Error('Ngày không hợp lệ: ' + s);
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (d.getMonth() !== Number(m[2]) - 1 || d.getDate() !== Number(m[3])) throw new Error('Ngày không tồn tại: ' + s);
  if (d.getFullYear() < 2020 || d.getFullYear() > 2100) throw new Error('Năm không hợp lệ: ' + s);
  return d;
}

/* Chặn chèn công thức vào Google Sheet (=, +, -, @ ở đầu chuỗi) */
function safeText_(s) { return /^[=+\-@]/.test(s) ? "'" + s : s; }

/* So sánh mã truy cập không lộ thời gian */
function safeEqual_(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function toDate_(v) { return v instanceof Date ? v : new Date(v); }
function fmtDate_(v) { return Utilities.formatDate(toDate_(v), TZ, 'yyyy-MM-dd'); }
function uid_() { return Utilities.getUuid().slice(0, 8) + Date.now().toString(36); }
function money_(n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' đ'; }
function row_(k, v) { return '<tr><td style="padding:6px 0;color:#667085">' + k + '</td><td style="padding:6px 0;text-align:right;color:#0D0D0D">' + v + '</td></tr>'; }
function escape_(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

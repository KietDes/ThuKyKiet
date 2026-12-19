/**
 * THƯ KÝ KIỆT – Backend Google Apps Script
 * ------------------------------------------------------------------
 * - Lưu dữ liệu vào Google Sheet (thu nhập, công việc, cài đặt)
 * - Tính thuế TNCN theo luật mới (áp dụng kỳ tính thuế 2026)
 * - Gửi mail cảnh báo khi thu nhập tiến gần mức chịu thuế
 * - Đẩy lịch lên Google Calendar + Google Tasks (danh sách DAILY TASK)
 * - Gửi mail nhắc trước giờ diễn ra công việc 2 tiếng
 * - Đầu năm mới: tự chuyển dữ liệu năm cũ sang tab lưu trữ ThuNhap_<năm>
 *
 * Triển khai: chạy hàm setup() 1 lần, sau đó Deploy > New deployment > Web app.
 * Xem README.md để biết các bước chi tiết.
 */

const TZ = 'Asia/Ho_Chi_Minh';

/* ===================== QUY ĐỊNH THUẾ ===================== */
// Căn cứ: Luật Thuế TNCN số 109/2025/QH15; Nghị quyết 110/2025/UBTVQH15 (giảm trừ gia cảnh,
// áp dụng từ kỳ tính thuế 2026); Nghị định 68/2026 sửa đổi bởi NĐ 141/2026 (ngưỡng doanh thu
// cá nhân kinh doanh 1 tỷ/năm); NĐ 253/2026 (khấu trừ 10% thu nhập vãng lai từ 5 triệu/lần, từ 01/7/2026).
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
  milestones: [50, 70, 80, 90, 100],
};

const INCOME_CATS = {
  luong:     'Lương / thù lao có HĐLĐ (công ty)',
  vanglai:   'Thù lao vãng lai từ tổ chức (không HĐ / HĐ < 3 tháng)',
  kinhdoanh: 'Doanh thu kinh doanh / freelance tự làm',
  mienthue:  'Không chịu thuế (quà người thân, lãi tiết kiệm, hoàn tiền...)',
};

const TASK_TYPES = {
  'cong-viec': { label: 'Công việc',   color: 'BLUE' },
  'su-kien':   { label: 'Sự kiện',     color: 'MAUVE' },
  'ca-nhan':   { label: 'Cá nhân',     color: 'GREEN' },
  'hoc-tap':   { label: 'Học tập',     color: 'CYAN' },
  'doi-tac':   { label: 'Gặp đối tác', color: 'RED' },
  'lich-hen':  { label: 'Lịch hẹn',    color: 'YELLOW' },
  'tiec-tung': { label: 'Tiệc tùng',   color: 'ORANGE' },
};

const SHEETS = {
  income:   { name: 'ThuNhap',  cols: ['id', 'createdAt', 'date', 'content', 'amount', 'category', 'insurance', 'withheld', 'note'] },
  tasks:    { name: 'CongViec', cols: ['id', 'createdAt', 'title', 'type', 'start', 'end', 'allDay', 'location', 'note', 'calendarEventId', 'taskId', 'reminderSent', 'toCalendar', 'toKeep'] },
  settings: { name: 'CaiDat',   cols: ['key', 'value'] },
  summary:  { name: 'TongKet',  cols: ['year', 'wage', 'insurance', 'deduction', 'taxable', 'estimatedTax', 'withheld', 'balance', 'business', 'exempt', 'archivedAt'] },
};

/* ===================== WEB API ===================== */
function doGet() {
  return json_({ ok: true, app: 'tro-ly-ca-nhan', time: new Date().toISOString() });
}

function doPost(e) {
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (req.token !== CONFIG.API_TOKEN) return json_({ ok: false, error: 'Sai mã truy cập (token).' });
    const handler = HANDLERS[req.action];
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
      tasks: readAll_(SHEETS.tasks).map(taskOut_),
      settings: { dependents: Number(getSetting_('dependents') || 0) },
      sheetUrl: ss_().getUrl(),
      keepUrl: CONFIG.KEEP_URL,
    };
  },
  saveSettings: function (d) {
    const deps = Math.max(0, Math.floor(Number(d.dependents) || 0));
    setSetting_('dependents', deps);
    return { dependents: deps };
  },
  addIncome: addIncome_,
  deleteIncome: function (d) { deleteRowById_(SHEETS.income, d.id); return { id: d.id }; },
  addTask: addTask_,
  deleteTask: deleteTask_,
};

/* ===================== THU NHẬP & THUẾ ===================== */
function addIncome_(d) {
  const amount = Math.round(Number(d.amount));
  if (!(amount > 0)) throw new Error('Số tiền không hợp lệ.');
  if (!INCOME_CATS[d.category]) throw new Error('Loại thu nhập không hợp lệ.');
  const content = String(d.content || '').trim();
  if (!content) throw new Error('Thiếu nội dung.');
  const date = parseDate_(d.date);
  const year = date.getFullYear();

  const before = computeSummary_(year);
  const row = [
    uid_(), new Date(), date, content, amount, d.category,
    Math.max(0, Math.round(Number(d.insurance) || 0)),
    Math.max(0, Math.round(Number(d.withheld) || 0)),
    String(d.note || ''),
  ];
  sheet_(SHEETS.income).appendRow(row);
  const after = computeSummary_(year);

  let alertSent = false;
  try { alertSent = maybeAlert_(before, after, d.category, content, amount); } catch (err) { console.error(err); }
  return { income: incomeOut_(rowToObj_(SHEETS.income.cols, row)), alertSent: alertSent };
}

function computeSummary_(year) {
  const deps = Number(getSetting_('dependents') || 0);
  const rows = readAll_(SHEETS.income).filter(function (r) { return toDate_(r.date).getFullYear() === year; });
  return calcTax_(rows, deps, year);
}

function calcTax_(rows, deps, year) {
  let wage = 0, insurance = 0, withheld = 0, business = 0, exempt = 0;
  rows.forEach(function (r) {
    const a = Number(r.amount) || 0;
    if (r.category === 'luong' || r.category === 'vanglai') { wage += a; insurance += Number(r.insurance) || 0; }
    else if (r.category === 'kinhdoanh') business += a;
    else exempt += a;
    withheld += Number(r.withheld) || 0;
  });
  const deduction = TAX.personal + deps * TAX.dependent;
  const net = Math.max(0, wage - insurance);
  const taxable = Math.max(0, net - deduction);
  const estimatedTax = progressive_(taxable);
  return {
    year: year, deps: deps, wage: wage, insurance: insurance, net: net, deduction: deduction,
    taxable: taxable, pct: deduction ? (net / deduction) * 100 : 0, remaining: Math.max(0, deduction - net),
    estimatedTax: estimatedTax, withheld: withheld, balance: estimatedTax - withheld,
    business: business, businessPct: (business / TAX.businessThreshold) * 100,
    businessRemaining: Math.max(0, TAX.businessThreshold - business), exempt: exempt, count: rows.length,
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
    '<div style="font-size:12px;letter-spacing:2px;opacity:.85">TRỢ LÝ CÁ NHÂN · THUẾ TNCN ' + s.year + '</div>' +
    '<div style="font-size:22px;font-weight:800;margin-top:6px">Đã dùng ' + s.pct.toFixed(1) + '% mức giảm trừ</div></div>' +
    '<div style="padding:22px">' +
    '<div style="font-size:20px;font-weight:800;color:' + color + ';line-height:1.35">' + headline + '</div>' +
    '<div style="height:14px;background:#F2F4F7;border-radius:8px;margin:16px 0;overflow:hidden">' +
    '<div style="height:14px;width:' + Math.min(100, s.pct).toFixed(1) + '%;background:' + color + '"></div></div>' +
    '<table style="width:100%;font-size:14px;border-collapse:collapse">' +
    row_('Khoản vừa nhập', escape_(content) + ' – <b>' + money_(amount) + '</b>') +
    row_('Thu nhập chịu thuế (sau BH)', money_(s.net)) +
    row_('Mức giảm trừ cả năm', money_(s.deduction) + ' (' + s.deps + ' người phụ thuộc)') +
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
    name: 'Trợ lý ' + CONFIG.OWNER_NAME,
  });
  return true;
}

/* ===================== CÔNG VIỆC ===================== */
function addTask_(d) {
  const title = String(d.title || '').trim();
  if (!title) throw new Error('Thiếu tên công việc.');
  const type = TASK_TYPES[d.type] ? d.type : 'cong-viec';
  const label = TASK_TYPES[type].label;
  const allDay = !!d.allDay;
  const start = allDay ? parseDate_(d.date) : parseDateTime_(d.date, d.time);
  const end = new Date(start.getTime());
  if (allDay) end.setDate(end.getDate() + 1);
  else end.setTime(start.getTime() + Math.max(15, Number(d.duration) || 60) * 60000);
  const location = String(d.location || '');
  const note = String(d.note || '');
  const toCalendar = d.toCalendar !== false;
  const toKeep = d.toKeep !== false;
  if (!toCalendar && !toKeep) throw new Error('Chọn ít nhất 1 nơi lưu: Calendar hoặc Keep.');
  const description = (note ? note + '\n\n' : '') + 'Loại: ' + label + '\n— Tạo bởi Trợ lý ' + CONFIG.OWNER_NAME;

  const result = { calendar: false, tasks: false, toCalendar: toCalendar, toKeep: toKeep, errors: [] };
  let eventId = '', taskId = '';

  if (toCalendar) try {
    const cal = CalendarApp.getDefaultCalendar();
    const evTitle = '[' + label + '] ' + title;
    const ev = allDay
      ? cal.createAllDayEvent(evTitle, start, { description: description, location: location })
      : cal.createEvent(evTitle, start, end, { description: description, location: location });
    try { ev.setColor(CalendarApp.EventColor[TASK_TYPES[type].color]); } catch (e) { /* bỏ qua */ }
    ev.removeAllReminders();
    ev.addPopupReminder(120);
    ev.addPopupReminder(15);
    eventId = ev.getId();
    result.calendar = true;
  } catch (err) { result.errors.push('Calendar: ' + err.message); }

  if (toKeep) try {
    const timeLabel = allDay ? '' : Utilities.formatDate(start, TZ, 'HH:mm') + ' ';
    const t = Tasks.Tasks.insert({
      title: timeLabel + title + ' (' + label + ')',
      notes: description + (location ? '\nĐịa điểm: ' + location : ''),
      due: Utilities.formatDate(start, TZ, 'yyyy-MM-dd') + 'T00:00:00.000Z',
    }, taskListId_());
    taskId = t.id;
    result.tasks = true;
  } catch (err) { result.errors.push('Google Tasks: ' + err.message); }

  const row = [uid_(), new Date(), title, type, start, end, allDay, location, note, eventId, taskId, false, toCalendar, toKeep];
  sheet_(SHEETS.tasks).appendRow(row);

  // Nếu công việc diễn ra trong vòng 2 tiếng tới: nhắc ngay
  try { sendReminders(); } catch (err) { console.error(err); }

  return { task: taskOut_(rowToObj_(SHEETS.tasks.cols, row)), result: result };
}

function deleteTask_(d) {
  const t = readAll_(SHEETS.tasks).filter(function (r) { return r.id === d.id; })[0];
  if (!t) throw new Error('Không tìm thấy công việc.');
  if (t.calendarEventId) {
    try { const ev = CalendarApp.getDefaultCalendar().getEventById(t.calendarEventId); if (ev) ev.deleteEvent(); } catch (e) { console.error(e); }
  }
  if (t.taskId) {
    try { Tasks.Tasks.remove(taskListId_(), t.taskId); } catch (e) { console.error(e); }
  }
  sheet_(SHEETS.tasks).deleteRow(t._row);
  return { id: d.id };
}

function taskListId_() {
  const props = PropertiesService.getScriptProperties();
  const cached = props.getProperty('TASKLIST_ID');
  if (cached) {
    try { Tasks.Tasklists.get(cached); return cached; } catch (e) { /* danh sách bị xoá → tạo lại */ }
  }
  const lists = (Tasks.Tasklists.list({ maxResults: 100 }).items) || [];
  let found = lists.filter(function (l) { return l.title === CONFIG.TASKLIST_NAME; })[0];
  if (!found) found = Tasks.Tasklists.insert({ title: CONFIG.TASKLIST_NAME });
  props.setProperty('TASKLIST_ID', found.id);
  return found.id;
}

/* Chạy mỗi 10 phút: gửi mail nhắc trước 2 tiếng */
function sendReminders() {
  const now = Date.now();
  const sh = sheet_(SHEETS.tasks);
  const col = SHEETS.tasks.cols.indexOf('reminderSent') + 1;
  readAll_(SHEETS.tasks).forEach(function (t) {
    if (t.reminderSent === true || String(t.reminderSent).toUpperCase() === 'TRUE' || t.reminderSent === 'Bỏ qua') return;
    const start = toDate_(t.start);
    const diff = start.getTime() - now;
    if (diff < -5 * 60000) { sh.getRange(t._row, col).setValue('Bỏ qua'); return; }
    if (diff > 2 * 3600000) return;

    const label = (TASK_TYPES[t.type] || TASK_TYPES['cong-viec']).label;
    const when = t.allDay === true
      ? 'Cả ngày ' + Utilities.formatDate(start, TZ, 'dd/MM/yyyy')
      : Utilities.formatDate(start, TZ, "HH:mm 'ngày' dd/MM/yyyy");
    const html =
      '<div style="font-family:Roboto,Arial,sans-serif;max-width:520px;margin:auto;border-radius:14px;overflow:hidden;border:1px solid #DBEDFF">' +
      '<div style="background:#0A84FF;color:#fff;padding:14px 20px;font-size:12px;letter-spacing:2px">⏰ NHẮC LỊCH · ' + escape_(label.toUpperCase()) + '</div>' +
      '<div style="padding:20px"><div style="font-size:22px;font-weight:800;color:#0D0D0D">' + escape_(t.title) + '</div>' +
      '<div style="font-size:17px;margin-top:8px;color:#003B8E"><b>' + when + '</b></div>' +
      (t.location ? '<div style="margin-top:6px;color:#344054">📍 ' + escape_(t.location) + '</div>' : '') +
      (t.note ? '<div style="margin-top:10px;color:#667085">' + escape_(t.note) + '</div>' : '') +
      '</div></div>';
    MailApp.sendEmail({
      to: CONFIG.ALERT_EMAIL,
      subject: '⏰ ' + label + ': ' + t.title + ' – ' + when,
      htmlBody: html,
      name: 'Trợ lý ' + CONFIG.OWNER_NAME,
    });
    sh.getRange(t._row, col).setValue(true);
  });
}

/* ===================== CUỐI NĂM: LƯU TRỮ ===================== */
/* Chạy mỗi ngày lúc 0h: dòng thu nhập thuộc năm cũ → tab ThuNhap_<năm>, xoá khỏi tab chính,
   ghi dòng tổng kết vào tab TongKet và gửi mail tổng kết năm. */
function yearEndRollover() {
  const ss = ss_();
  const sh = sheet_(SHEETS.income);
  const values = sh.getDataRange().getValues();
  const head = values.shift();
  const currentYear = new Date().getFullYear();
  const keep = [], byYear = {};
  values.forEach(function (r) {
    if (r[0] === '') return;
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
    sheet_(SHEETS.summary).appendRow([Number(y), s.wage, s.insurance, s.deduction, s.taxable, s.estimatedTax, s.withheld, s.balance, s.business, s.exempt, new Date()]);
    MailApp.sendEmail({
      to: CONFIG.ALERT_EMAIL,
      subject: '📊 Tổng kết thu nhập & thuế TNCN năm ' + y,
      htmlBody: '<div style="font-family:Roboto,Arial,sans-serif"><h2 style="color:#003B8E">Tổng kết năm ' + y + '</h2><table style="font-size:14px">' +
        row_('Thu nhập chịu thuế (sau BH)', money_(s.net)) + row_('Giảm trừ gia cảnh', money_(s.deduction)) +
        row_('Thu nhập tính thuế', money_(s.taxable)) + row_('Thuế phải nộp cả năm (ước tính)', money_(s.estimatedTax)) +
        row_('Đã bị khấu trừ', money_(s.withheld)) + row_(s.balance >= 0 ? 'Phải nộp thêm khi quyết toán' : 'Được hoàn', money_(Math.abs(s.balance))) +
        row_('Doanh thu kinh doanh', money_(s.business)) + row_('Thu nhập không chịu thuế', money_(s.exempt)) +
        '</table><p>Dữ liệu đã được lưu vào tab <b>' + name + '</b>: <a href="' + ss.getUrl() + '">mở Google Sheet</a>. Hạn quyết toán thuế TNCN tự quyết toán: ngày cuối tháng thứ 4 của năm sau.</p></div>',
      name: 'Trợ lý ' + CONFIG.OWNER_NAME,
    });
  });

  sh.getRange(2, 1, Math.max(1, sh.getLastRow() - 1), head.length).clearContent();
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
    ss = SpreadsheetApp.create('TRỢ LÝ CÁ NHÂN – Dữ liệu');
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
  sheet_(SHEETS.tasks).getRange('E:F').setNumberFormat('dd/MM/yyyy HH:mm');

  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('sendReminders').timeBased().everyMinutes(10).create();
  ScriptApp.newTrigger('yearEndRollover').timeBased().everyDays(1).atHour(0).inTimezone(TZ).create();

  taskListId_();
  MailApp.sendEmail(CONFIG.ALERT_EMAIL, '✅ Trợ lý ' + CONFIG.OWNER_NAME + ' đã cài đặt xong',
    'Google Sheet dữ liệu: ' + ss.getUrl() + '\nNhắc lịch: mỗi 10 phút kiểm tra, gửi trước 2 tiếng.\nLưu trữ cuối năm: tự động lúc 0h mỗi ngày (chỉ chạy khi có dữ liệu năm cũ).');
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
    // schema mới thêm cột → bổ sung tiêu đề còn thiếu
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
  cols.forEach(function (c, j) { o[c] = r[j]; });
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
    id: r.id, date: fmtDate_(r.date), content: r.content, amount: Number(r.amount) || 0, category: r.category,
    insurance: Number(r.insurance) || 0, withheld: Number(r.withheld) || 0, note: r.note || '',
  };
}

function taskOut_(r) {
  const start = toDate_(r.start), end = toDate_(r.end);
  return {
    id: r.id, title: r.title, type: r.type, allDay: r.allDay === true,
    start: Utilities.formatDate(start, TZ, "yyyy-MM-dd'T'HH:mm"), end: Utilities.formatDate(end, TZ, "yyyy-MM-dd'T'HH:mm"),
    location: r.location || '', note: r.note || '', reminderSent: String(r.reminderSent),
    calendar: !!r.calendarEventId, tasks: !!r.taskId,
    toCalendar: r.toCalendar !== false, toKeep: r.toKeep !== false,
  };
}

function parseDate_(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  if (!m) throw new Error('Ngày không hợp lệ: ' + s);
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (d.getMonth() !== Number(m[2]) - 1 || d.getDate() !== Number(m[3])) throw new Error('Ngày không tồn tại: ' + s);
  return d;
}

function parseDateTime_(d, t) {
  const date = parseDate_(d);
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || ''));
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) throw new Error('Giờ không hợp lệ: ' + t);
  date.setHours(Number(m[1]), Number(m[2]), 0, 0);
  return date;
}

function toDate_(v) { return v instanceof Date ? v : new Date(v); }
function fmtDate_(v) { return Utilities.formatDate(toDate_(v), TZ, 'yyyy-MM-dd'); }
function uid_() { return Utilities.getUuid().slice(0, 8) + Date.now().toString(36); }
function money_(n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' đ'; }
function row_(k, v) { return '<tr><td style="padding:6px 0;color:#667085">' + k + '</td><td style="padding:6px 0;text-align:right;color:#0D0D0D">' + v + '</td></tr>'; }
function escape_(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

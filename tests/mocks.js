/* Giả lập các dịch vụ Google Apps Script để chạy apps-script/Code.gs trong trình duyệt.
 * Chỉ mô phỏng đúng phần API mà Code.gs dùng. Biến window.__mock giữ trạng thái để test kiểm tra. */
(function () {
  'use strict';
  const M = (window.__mock = { sheets: {}, props: {}, mails: [], events: {}, tasklists: {}, triggers: [], seq: 0 });
  M.reset = function () {
    M.sheets = {}; M.props = {}; M.mails = []; M.events = {}; M.tasklists = {}; M.triggers = []; M.seq = 0;
  };
  const id = (p) => p + '_' + (++M.seq);

  /* ---------- Spreadsheet ---------- */
  const chain = () => new Proxy({}, { get: (t, k) => (k === 'then' ? undefined : () => chain()) });

  function makeSheet(name) {
    const sh = { name: name, data: [] };
    const width = () => sh.data.reduce((m, r) => Math.max(m, r.length), 0);
    const cell = (r, c) => { while (sh.data.length < r) sh.data.push([]); const row = sh.data[r - 1]; while (row.length < c) row.push(''); return row; };
    sh.api = {
      getName: () => sh.name,
      appendRow: (row) => { sh.data.push(row.slice()); return sh.api; },
      getLastRow: () => sh.data.length,
      getLastColumn: () => width(),
      setFrozenRows: () => sh.api,
      deleteRow: (r) => { sh.data.splice(r - 1, 1); return sh.api; },
      getDataRange: () => ({
        getValues: () => {
          const w = width();
          return sh.data.map((r) => { const c = r.slice(); while (c.length < w) c.push(''); return c; });
        },
      }),
      getRange: function (a, b, c, d) {
        if (typeof a === 'string') return chain(); // 'C:C' … chỉ dùng để định dạng
        const row = a, col = b, nr = c || 1, nc = d || 1;
        const rng = {
          setValue: (v) => { cell(row, col)[col - 1] = v; return rng; },
          setValues: (vals) => {
            if (vals.length !== nr || vals[0].length !== nc) throw new Error('setValues: kích thước không khớp');
            vals.forEach((r, i) => r.forEach((v, j) => { cell(row + i, col + j)[col + j - 1] = v; }));
            return rng;
          },
          clearContent: () => {
            for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) if (sh.data[row - 1 + i]) cell(row + i, col + j)[col + j - 1] = '';
            // dòng trống hoàn toàn ở cuối → bỏ (giống getDataRange thật)
            while (sh.data.length && sh.data[sh.data.length - 1].every((v) => v === '')) sh.data.pop();
            return rng;
          },
          setFontWeight: () => rng, setBackground: () => rng, setFontColor: () => rng, setNumberFormat: () => rng,
        };
        return rng;
      },
    };
    return sh;
  }

  function makeSpreadsheet(name) {
    const ssid = id('ss');
    const ss = { id: ssid, name: name, sheets: [makeSheet('Sheet1')] };
    ss.api = {
      getId: () => ssid,
      getUrl: () => 'https://docs.google.com/spreadsheets/d/' + ssid,
      setSpreadsheetTimeZone: () => {},
      getSheetByName: (n) => { const s = ss.sheets.find((x) => x.name === n); return s ? s.api : null; },
      insertSheet: (n) => { const s = makeSheet(n); ss.sheets.push(s); return s.api; },
      getSheets: () => ss.sheets.map((s) => s.api),
      deleteSheet: (api) => { ss.sheets = ss.sheets.filter((s) => s.api !== api); },
    };
    M.sheets[ssid] = ss;
    return ss.api;
  }

  window.SpreadsheetApp = {
    create: (n) => makeSpreadsheet(n),
    openById: (i) => { if (!M.sheets[i]) throw new Error('Không có spreadsheet ' + i); return M.sheets[i].api; },
  };
  M.sheetData = (name) => {
    const ss = Object.values(M.sheets)[0];
    const s = ss && ss.sheets.find((x) => x.name === name);
    return s ? s.data : null;
  };
  M.sheetNames = () => { const ss = Object.values(M.sheets)[0]; return ss ? ss.sheets.map((s) => s.name) : []; };

  /* ---------- Properties / Lock / Content ---------- */
  window.PropertiesService = {
    getScriptProperties: () => ({
      getProperty: (k) => (k in M.props ? M.props[k] : null),
      setProperty: (k, v) => { M.props[k] = String(v); },
    }),
  };
  window.LockService = { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) };
  window.ContentService = {
    MimeType: { JSON: 'application/json' },
    createTextOutput: (s) => { const o = { content: s, getContent: () => s, setMimeType: () => o }; return o; },
  };

  /* ---------- Mail ---------- */
  window.MailApp = {
    sendEmail: function (a, b, c) {
      M.mails.push(typeof a === 'object' ? Object.assign({}, a) : { to: a, subject: b, body: c });
    },
  };

  /* ---------- Calendar ---------- */
  function makeEvent(title, start, end, opts, allDay) {
    const eid = id('ev') + '@google.com';
    const ev = { id: eid, title, start, end, allDay, opts: opts || {}, color: null, reminders: [] };
    M.events[eid] = ev;
    return {
      getId: () => eid,
      setColor: (c) => { if (c === undefined) throw new Error('màu không hợp lệ'); ev.color = c; },
      removeAllReminders: () => { ev.reminders = []; },
      addPopupReminder: (m) => { ev.reminders.push(m); },
      deleteEvent: () => { delete M.events[eid]; },
    };
  }
  window.CalendarApp = {
    EventColor: { PALE_BLUE: '1', PALE_GREEN: '2', MAUVE: '3', PALE_RED: '4', YELLOW: '5', ORANGE: '6', CYAN: '7', GRAY: '8', BLUE: '9', GREEN: '10', RED: '11' },
    getDefaultCalendar: () => ({
      createEvent: (t, s, e, o) => makeEvent(t, s, e, o, false),
      createAllDayEvent: (t, s, o) => makeEvent(t, s, null, o, true),
      getEventById: (i) => (M.events[i] ? { deleteEvent: () => { delete M.events[i]; } } : null),
    }),
  };

  /* ---------- Google Tasks (advanced service) ---------- */
  window.Tasks = {
    Tasklists: {
      list: () => ({ items: Object.values(M.tasklists).map((l) => ({ id: l.id, title: l.title })) }),
      get: (i) => { if (!M.tasklists[i]) throw new Error('Not found'); return { id: i, title: M.tasklists[i].title }; },
      insert: (o) => { const i = id('tl'); M.tasklists[i] = { id: i, title: o.title, items: {} }; return { id: i, title: o.title }; },
    },
    Tasks: {
      insert: (o, listId) => {
        if (!M.tasklists[listId]) throw new Error('Không có tasklist');
        if (!/^\d{4}-\d{2}-\d{2}T00:00:00\.000Z$/.test(o.due)) throw new Error('due sai định dạng: ' + o.due);
        const i = id('task'); M.tasklists[listId].items[i] = Object.assign({ id: i }, o); return { id: i };
      },
      remove: (listId, i) => { delete M.tasklists[listId].items[i]; },
    },
  };
  M.allTasks = () => Object.values(M.tasklists).flatMap((l) => Object.values(l.items));

  /* ---------- Script / Drive / Utilities ---------- */
  window.ScriptApp = {
    getProjectTriggers: () => M.triggers.slice(),
    deleteTrigger: (t) => { M.triggers = M.triggers.filter((x) => x !== t); },
    newTrigger: (fn) => {
      const t = { fn: fn };
      const b = {
        timeBased: () => b, everyMinutes: (n) => { t.everyMinutes = n; return b; }, everyDays: (n) => { t.everyDays = n; return b; },
        atHour: (h) => { t.atHour = h; return b; }, inTimezone: (z) => { t.tz = z; return b; },
        create: () => { M.triggers.push(t); return t; },
      };
      return b;
    },
  };
  window.DriveApp = { getFoldersByName: () => ({ hasNext: () => false }), getFileById: () => ({ moveTo: () => {} }) };

  function partsIn(date, tz) {
    const p = {};
    new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
      .formatToParts(date).forEach((x) => { p[x.type] = x.value; });
    return p;
  }
  window.Utilities = {
    getUuid: () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(16).slice(2) + '-0000-0000'),
    formatDate: function (date, tz, fmt) {
      if (!(date instanceof Date) || isNaN(date)) throw new Error('formatDate: ngày không hợp lệ');
      const p = partsIn(date, tz);
      const map = { yyyy: p.year, MM: p.month, dd: p.day, HH: p.hour, mm: p.minute, ss: p.second };
      let out = '', i = 0;
      while (i < fmt.length) {
        if (fmt[i] === "'") { const j = fmt.indexOf("'", i + 1); out += fmt.slice(i + 1, j); i = j + 1; continue; }
        const tok = ['yyyy', 'MM', 'dd', 'HH', 'mm', 'ss'].find((t) => fmt.startsWith(t, i));
        if (tok) { out += map[tok]; i += tok.length; } else { out += fmt[i]; i++; }
      }
      return out;
    },
  };
})();

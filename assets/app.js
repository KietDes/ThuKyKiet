/* THƯ KÝ KIỆT – frontend (GitHub Pages). Backend: Google Apps Script (apps-script/Code.gs).
 * Không kết nối: chạy offline, lưu localStorage. Đã kết nối: Google Sheet là nguồn dữ liệu chính. */
(function () {
  'use strict';

  const { calcTax, suggestWithheld, parseMoney } = window.TaxVN;
  const CATS = { luong: 'Lương / có HĐ', vanglai: 'Vãng lai', kinhdoanh: 'Freelance', mienthue: 'Không chịu thuế' };
  const TYPES = {
    'cong-viec': '💼 Công việc', 'su-kien': '🎤 Sự kiện', 'ca-nhan': '🙂 Cá nhân', 'hoc-tap': '📚 Học tập',
    'doi-tac': '🤝 Gặp đối tác', 'lich-hen': '📌 Lịch hẹn', 'tiec-tung': '🥂 Tiệc tùng',
  };
  const LS = { conf: 'tk_conf', cache: 'tk_cache', local: 'tk_local', dest: 'tk_dest' };
  const KEEP_DEFAULT = 'https://keep.google.com/#home';
  const API_TIMEOUT = 45000;

  /* ---------- State ---------- */
  const conf = load(LS.conf, { apiUrl: '', token: '' });
  const emptyState = () => ({ incomes: [], tasks: [], settings: { dependents: 0 }, sheetUrl: '', keepUrl: KEEP_DEFAULT });
  let state = normalize(load(conf.apiUrl ? LS.cache : LS.local, null));
  let year = new Date().getFullYear();
  let busy = false;

  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const connected = () => !!(conf.apiUrl && conf.token);

  function load(k, def) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? def : v; } catch (e) { return def; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* bộ nhớ đầy / private mode */ } }
  function persist() { save(connected() ? LS.cache : LS.local, state); }
  function normalize(s) {
    const d = emptyState();
    if (!s || typeof s !== 'object') return d;
    return {
      incomes: Array.isArray(s.incomes) ? s.incomes : [],
      tasks: Array.isArray(s.tasks) ? s.tasks : [],
      settings: Object.assign(d.settings, s.settings || {}),
      sheetUrl: s.sheetUrl || '', keepUrl: s.keepUrl || KEEP_DEFAULT,
    };
  }

  async function api(action, data) {
    if (!navigator.onLine) throw new Error('Thiết bị đang offline');
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), API_TIMEOUT);
    let res;
    try {
      res = await fetch(conf.apiUrl, {
        method: 'POST', // body text/plain → không có CORS preflight (Apps Script không hỗ trợ OPTIONS)
        body: JSON.stringify({ token: conf.token, action: action, data: data || {} }),
        signal: ctrl.signal, redirect: 'follow',
      });
    } catch (e) {
      throw new Error(e.name === 'AbortError' ? 'Máy chủ phản hồi quá lâu' : 'Không gọi được máy chủ (kiểm tra URL Web App)');
    } finally { clearTimeout(timer); }
    let out;
    try { out = await res.json(); } catch (e) { throw new Error('Máy chủ trả dữ liệu lạ – kiểm tra Web App đã triển khai quyền "Bất kỳ ai"'); }
    if (!out.ok) throw new Error(out.error || 'Lỗi máy chủ');
    return out.data;
  }

  /* ---------- Định dạng ---------- */
  const nf = new Intl.NumberFormat('vi-VN');
  const money = (n) => nf.format(Math.round(n || 0)) + ' đ';
  const short = (n) => {
    n = Math.round(n || 0);
    if (Math.abs(n) >= 1e9) return (n / 1e9).toLocaleString('vi-VN', { maximumFractionDigits: 2 }) + ' tỷ';
    if (Math.abs(n) >= 1e6) return (n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' tr';
    return nf.format(n) + ' đ';
  };
  const pad = (n) => String(n).padStart(2, '0');
  const isoDate = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const isoLocal = (d) => isoDate(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  const viDate = (s) => { const p = String(s).slice(0, 10).split('-'); return p[2] + '/' + p[1] + '/' + p[0]; };
  const parseLocal = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(s || ''); return m ? new Date(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) : new Date(NaN); };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const pctText = (p) => (p >= 10 || p === 0 ? Math.floor(p) : p.toFixed(1)) + '%';

  /* ---------- Toast ---------- */
  let toastTimer;
  function toast(msg, isErr) {
    const t = $('#toast');
    t.textContent = msg;
    t.className = 'toast' + (isErr ? ' err' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add('hidden'), isErr ? 6000 : 3200);
  }

  /* ---------- Router ---------- */
  function route() {
    const v = (location.hash || '#home').slice(1);
    const name = ['home', 'thue', 'congviec', 'caidat'].includes(v) ? v : 'home';
    $$('.view').forEach((s) => s.classList.toggle('hidden', s.id !== 'view-' + name));
    $$('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === name));
    window.scrollTo(0, 0);
  }

  function renderBanner(err) {
    const b = $('#conn-banner');
    const st = $('#conn-status');
    if (!connected()) {
      b.innerHTML = 'Chưa kết nối Google – dữ liệu đang lưu tạm trên máy. <a href="#caidat">Kết nối</a>';
      b.classList.remove('hidden');
      st.textContent = '○ Chưa kết nối';
    } else if (err) {
      b.innerHTML = 'Không đồng bộ được: ' + esc(err) + ' · <a href="#caidat">Cài đặt</a>';
      b.classList.remove('hidden');
      st.textContent = '⚠ ' + err;
    } else {
      b.classList.add('hidden');
      st.textContent = '● Đã kết nối Google';
    }
  }

  /* ---------- Thu nhập ---------- */
  const rowsOfYear = (y) => state.incomes.filter((r) => String(r.date).slice(0, 4) === String(y));
  const deps = () => Number(state.settings.dependents) || 0;

  function renderYears() {
    const ys = new Set(state.incomes.map((r) => Number(String(r.date).slice(0, 4))).filter(Boolean));
    ys.add(new Date().getFullYear());
    ys.add(year);
    $('#year-select').innerHTML = Array.from(ys).sort((a, b) => b - a)
      .map((y) => `<option value="${y}" ${y === year ? 'selected' : ''}>${y}</option>`).join('');
  }

  function renderIncome() {
    const s = calcTax(rowsOfYear(year), deps());
    const level = s.pct >= 100 ? 'danger' : s.pct >= 80 ? 'warn' : '';
    const color = s.pct >= 100 ? '#D92D20' : s.pct >= 80 ? '#F79009' : '#0A84FF';
    $('#meter-card').className = 'card meter ' + level;
    $('#g-fill').style.strokeDashoffset = 326.7 * (1 - Math.min(s.pct, 100) / 100);
    $('#g-fill').style.stroke = color;
    $('#m-pct').textContent = pctText(s.pct);
    $('#m-headline').textContent = s.pct >= 100
      ? 'Đã vượt ' + short(s.net - s.deduction) + ' – đang phát sinh thuế'
      : 'Còn ' + short(s.remaining) + ' nữa là chạm mức chịu thuế';
    $('#m-sub').textContent = 'Mức giảm trừ năm ' + year + ': ' + short(s.deduction) + (deps() ? ' (gồm ' + deps() + ' người phụ thuộc)' : '');

    $('#s-net').textContent = money(s.net);
    $('#s-tax').textContent = money(s.estimatedTax);
    $('#s-withheld').textContent = money(s.withheld);
    $('#s-balance-label').textContent = s.balance >= 0 ? 'Phải nộp thêm' : 'Được hoàn';
    const bal = $('#s-balance');
    bal.textContent = money(Math.abs(s.balance));
    bal.className = s.balance > 0 ? 'pos' : s.balance < 0 ? 'neg' : '';
    $('#s-exempt').textContent = money(s.exempt);
    $('#s-biz').textContent = short(s.business) + ' · ' + pctText(s.businessPct);
    $('#biz-bar').style.width = Math.min(100, s.businessPct) + '%';

    const rows = rowsOfYear(year).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    $('#income-count').textContent = rows.length ? '· ' + rows.length + ' khoản' : '';
    $('#income-list').innerHTML = rows.length ? rows.map((r) => `
      <li class="item">
        <span class="dot c-${esc(r.category)}" title="${esc(CATS[r.category] || '')}"></span>
        <div class="item-main">
          <div class="item-title">${esc(r.content)}</div>
          <div class="item-meta">${viDate(r.date)} · ${esc(CATS[r.category] || r.category)}${r.insurance ? ' · BH ' + short(r.insurance) : ''}</div>
        </div>
        <div class="item-amt">${short(r.amount)}${r.withheld ? `<small>thuế ${short(r.withheld)}</small>` : ''}</div>
        <button class="icon-btn" data-del-income="${esc(r.id)}" aria-label="Xoá khoản ${esc(r.content)}">✕</button>
      </li>`).join('') : `<li class="empty">Chưa có khoản nào trong năm ${year}.</li>`;
    renderHome();
  }

  function incomeSuggest() {
    const f = $('#income-form');
    const cat = f.category.value;
    const amount = parseMoney(f.amount.value) || 0;
    const ins = parseMoney(f.insurance.value) || 0;
    $$('[data-show]', f).forEach((el) => el.classList.toggle('hidden', el.dataset.show !== cat));
    const sg = suggestWithheld(cat, amount, ins, deps(), f.date.value);
    let hint = '';
    if (cat === 'vanglai') {
      hint = amount >= sg.threshold
        ? `Từ ${short(sg.threshold)}/lần → nơi trả khấu trừ 10% = <b>${money(sg.value)}</b>, được trừ lại khi quyết toán.`
        : `Dưới ${short(sg.threshold)}/lần thường không bị khấu trừ, nhưng vẫn cộng vào thu nhập chịu thuế.`;
    } else if (cat === 'luong') {
      hint = amount ? `Nếu là lương 1 tháng: khấu trừ khoảng <b>${money(sg.value)}</b> (xem phiếu lương để nhập đúng).` : '';
    } else if (cat === 'kinhdoanh') {
      hint = 'Doanh thu tự làm ≤ 1 tỷ/năm: <b>không nộp thuế</b>.';
    } else {
      hint = 'Không tính vào mức chịu thuế – chỉ để theo dõi dòng tiền.';
    }
    if (!f.withheld.dataset.touched) f.withheld.value = sg.value ? nf.format(sg.value) : '';
    $('#income-hint').innerHTML = hint;
  }

  async function submitIncome(e) {
    e.preventDefault();
    if (busy) return;
    const f = e.target;
    const data = {
      date: f.date.value, content: f.content.value.trim(), category: f.category.value,
      amount: parseMoney(f.amount.value),
      insurance: f.category.value === 'luong' ? parseMoney(f.insurance.value) : 0,
      withheld: parseMoney(f.withheld.value),
    };
    $$('input', f).forEach((i) => i.classList.remove('invalid'));
    const bad = (name, msg) => { f[name].classList.add('invalid'); f[name].focus(); toast(msg, true); };
    if (!(data.amount > 0)) return bad('amount', 'Số tiền chưa đúng. VD: 12.500.000 hoặc 12.5tr');
    if (!data.content) return bad('content', 'Nhập nội dung khoản thu.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date)) return bad('date', 'Chọn ngày nhận.');
    if (isNaN(data.insurance) || data.insurance < 0) return bad('insurance', 'Số bảo hiểm chưa đúng.');
    if (isNaN(data.withheld) || data.withheld < 0) return bad('withheld', 'Số thuế đã trừ chưa đúng.');
    if (data.withheld > data.amount) return bad('withheld', 'Thuế đã trừ không thể lớn hơn số tiền.');

    const btn = $('button[type=submit]', f);
    busy = true; btn.disabled = true; btn.textContent = 'Đang lưu…';
    try {
      let msg = 'Đã lưu ' + short(data.amount);
      if (connected()) {
        const out = await api('addIncome', data);
        state.incomes.push(out.income);
        if (out.alertSent) msg += ' · 📧 đã gửi mail cảnh báo';
      } else {
        state.incomes.push(Object.assign({ id: uid() }, data));
      }
      persist();
      year = Number(data.date.slice(0, 4));
      ['content', 'amount', 'insurance', 'withheld'].forEach((n) => { f[n].value = ''; });
      delete f.withheld.dataset.touched;
      renderYears(); renderIncome(); incomeSuggest();
      toast(msg);
    } catch (err) { toast('Chưa lưu được: ' + err.message, true); }
    finally { busy = false; btn.disabled = false; btn.textContent = 'Lưu thu nhập'; }
  }

  async function deleteIncome(id, btn) {
    const r = state.incomes.find((x) => x.id === id);
    if (!r || busy || !confirm(`Xoá "${r.content}" – ${money(r.amount)}?`)) return;
    busy = true; btn.disabled = true;
    try {
      if (connected()) await api('deleteIncome', { id });
      state.incomes = state.incomes.filter((x) => x.id !== id);
      persist(); renderYears(); renderIncome(); toast('Đã xoá');
    } catch (err) { toast('Chưa xoá được: ' + err.message, true); btn.disabled = false; }
    finally { busy = false; }
  }

  /* ---------- Công việc ---------- */
  function keepLine(t) {
    const d = parseLocal(t.start);
    const when = pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + (t.allDay ? '' : ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()));
    return `${when} – ${t.title} (${(TYPES[t.type] || '').replace(/^\S+\s/, '')})${t.location ? ' @ ' + t.location : ''}`;
  }

  function taskItem(t) {
    const d = parseLocal(t.start);
    const wd = d.toLocaleDateString('vi-VN', { weekday: 'short' });
    const time = t.allDay ? 'Cả ngày' : String(t.start).slice(11, 16) + '–' + String(t.end).slice(11, 16);
    const onCal = t.toCalendar !== false;
    const onKeep = t.toKeep !== false;
    const flags = [];
    if (connected()) {
      if (onCal) flags.push(`<span class="flag ${t.calendar ? 'ok' : ''}">${t.calendar ? '✓' : '✗'} Calendar</span>`);
      flags.push(`<span class="flag ${t.reminderSent === 'true' ? 'ok' : ''}">${t.reminderSent === 'true' ? '✓ đã nhắc' : t.reminderSent === 'Bỏ qua' ? 'không nhắc' : '⏰ nhắc trước 2h'}</span>`);
      if (onKeep) flags.push(`<span class="flag ${t.tasks ? 'ok' : ''}">${t.tasks ? '✓' : '✗'} DAILY TASK</span>`);
    } else flags.push('<span class="flag">lưu trên máy</span>');
    return `<li class="item">
      <div class="date-box"><small>${esc(wd)}</small><b>${pad(d.getDate())}</b><small>th${d.getMonth() + 1}</small></div>
      <div class="item-main">
        <div class="item-title">${esc(t.title)}</div>
        <div class="item-meta">${TYPES[t.type] || ''} · ${time}${t.location ? ' · ' + esc(t.location) : ''}</div>
        <div class="flags">${flags.join('')}</div>
      </div>
      ${onKeep ? `<button class="icon-btn keep" data-keep="${esc(t.id)}" aria-label="Chép sang Keep">💡</button>` : ''}
      <button class="icon-btn" data-del-task="${esc(t.id)}" aria-label="Xoá ${esc(t.title)}">✕</button>
    </li>`;
  }

  function splitTasks() {
    const now = Date.now();
    const sorted = state.tasks.slice().sort((a, b) => String(a.start).localeCompare(String(b.start)));
    return {
      up: sorted.filter((t) => parseLocal(t.end).getTime() >= now),
      past: sorted.filter((t) => parseLocal(t.end).getTime() < now).reverse().slice(0, 30),
    };
  }

  function renderTasks() {
    const { up, past } = splitTasks();
    $('#task-upcoming').innerHTML = up.length ? up.map(taskItem).join('') : '<li class="empty">Không có lịch sắp tới.</li>';
    $('#task-past').innerHTML = past.length ? past.map(taskItem).join('') : '<li class="empty">Trống.</li>';
    renderHome();
  }

  function renderHome() {
    const s = calcTax(rowsOfYear(new Date().getFullYear()), deps());
    $('#home-bar').style.width = Math.min(100, s.pct) + '%';
    $('#home-pct').textContent = pctText(s.pct);
    $('#home-remain').textContent = s.count === 0 ? 'Chưa có khoản thu nhập nào năm nay'
      : s.pct >= 100 ? 'Đã vượt mức giảm trừ ' + short(s.net - s.deduction)
      : 'Còn ' + short(s.remaining) + ' nữa là chạm mức chịu thuế';
    const next = splitTasks().up[0];
    $('#home-next').innerHTML = next
      ? `<b>${esc(next.title)}</b><small>${viDate(next.start)}${next.allDay ? ' · cả ngày' : ' · ' + String(next.start).slice(11, 16)}${next.location ? ' · ' + esc(next.location) : ''}</small>`
      : 'Chưa có lịch sắp tới';
  }

  async function copyToKeep(text) {
    let copied = false;
    try { await navigator.clipboard.writeText(text); copied = true; } catch (e) { /* trình duyệt chặn */ }
    window.open(state.keepUrl || KEEP_DEFAULT, '_blank', 'noopener');
    if (copied) toast('Đã chép – mở DAILY TASK rồi dán');
    else prompt('Chép dòng này rồi dán vào DAILY TASK:', text);
  }

  function destState() {
    const f = $('#task-form');
    return { toCalendar: f.toCalendar.checked, toKeep: f.toKeep.checked };
  }

  function updateDestLabel() {
    const d = destState();
    const btn = $('#task-submit');
    $('.dest').classList.toggle('invalid', !d.toCalendar && !d.toKeep);
    btn.textContent = d.toCalendar && d.toKeep ? 'Lưu vào Calendar + Keep'
      : d.toCalendar ? 'Lưu vào Calendar' : d.toKeep ? 'Lưu vào Keep' : 'Chọn nơi lưu ở trên';
    btn.disabled = !d.toCalendar && !d.toKeep;
    save(LS.dest, d);
  }

  async function submitTask(e) {
    e.preventDefault();
    if (busy) return;
    const f = e.target;
    const dest = destState();
    const allDay = f.allDay.checked;
    const data = {
      title: f.title.value.trim(), type: f.type.value, date: f.date.value, time: f.time.value,
      duration: Number(f.duration.value), allDay, location: f.location.value.trim(), note: f.note.value.trim(),
      toCalendar: dest.toCalendar, toKeep: dest.toKeep,
    };
    $$('input', f).forEach((i) => i.classList.remove('invalid'));
    const bad = (name, msg) => { f[name].classList.add('invalid'); f[name].focus(); toast(msg, true); };
    if (!data.title) return bad('title', 'Nhập tên công việc.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date)) return bad('date', 'Chọn ngày.');
    if (!allDay && !/^\d{1,2}:\d{2}$/.test(data.time)) return bad('time', 'Chọn giờ bắt đầu.');
    if (!data.toCalendar && !data.toKeep) return toast('Chọn Calendar, Keep hoặc cả hai.', true);

    const btn = $('#task-submit');
    const label = btn.textContent;
    busy = true; btn.disabled = true; btn.textContent = 'Đang lưu…';
    try {
      let task, result = null;
      if (connected()) {
        const out = await api('addTask', data);
        task = out.task; result = out.result;
      } else {
        const start = parseLocal(data.date + 'T' + (allDay ? '00:00' : data.time));
        const end = new Date(start);
        if (allDay) end.setDate(end.getDate() + 1); else end.setMinutes(end.getMinutes() + data.duration);
        task = { id: uid(), title: data.title, type: data.type, allDay, start: isoLocal(start), end: isoLocal(end),
          location: data.location, note: data.note, reminderSent: 'false', calendar: false, tasks: false,
          toCalendar: data.toCalendar, toKeep: data.toKeep };
      }
      state.tasks.push(task);
      persist(); renderTasks();
      showTaskResult(task, result, data);
      ['title', 'location', 'note'].forEach((n) => { f[n].value = ''; });
    } catch (err) { toast('Chưa lưu được: ' + err.message, true); }
    finally { busy = false; btn.textContent = label; updateDestLabel(); }
  }

  function showTaskResult(task, result, data) {
    const lines = [];
    if (!result) lines.push('💾 Đã lưu trên máy (chưa kết nối Google)');
    if (result && data.toCalendar) {
      lines.push(result.calendar ? '✅ Đã tạo sự kiện trên Google Calendar' : '❌ Chưa tạo được trên Calendar');
    }
    if (result && data.toKeep) lines.push(result.tasks ? '✅ Đã thêm vào DAILY TASK (Google Tasks)' : '❌ Chưa thêm được vào DAILY TASK');
    if (result) lines.push('⏰ Mail nhắc trước giờ diễn ra 2 tiếng');
    (result && result.errors || []).forEach((x) => lines.push('<span class="muted">' + esc(x) + '</span>'));
    const line = keepLine(task);
    const box = $('#task-result');
    box.innerHTML = `<b>${esc(task.title)}</b><ul>${lines.map((l) => '<li>' + l + '</li>').join('')}</ul>` +
      (data.toKeep ? `<div class="keep-text">${esc(line)}</div>
        <button class="btn btn-yellow btn-block" id="btn-keep">💡 Chép &amp; mở Keep để dán</button>` : '');
    box.classList.remove('hidden');
    const kb = $('#btn-keep');
    if (kb) kb.onclick = () => copyToKeep(line);
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  async function deleteTask(id, btn) {
    const t = state.tasks.find((x) => x.id === id);
    if (!t || busy || !confirm(`Xoá "${t.title}"?${connected() ? ' (xoá cả trên Calendar / DAILY TASK)' : ''}`)) return;
    busy = true; btn.disabled = true;
    try {
      if (connected()) await api('deleteTask', { id });
      state.tasks = state.tasks.filter((x) => x.id !== id);
      persist(); renderTasks(); toast('Đã xoá');
    } catch (err) { toast('Chưa xoá được: ' + err.message, true); btn.disabled = false; }
    finally { busy = false; }
  }

  /* ---------- Cài đặt & đồng bộ ---------- */
  function applyLinks() {
    $('#ql-keep').href = state.keepUrl || KEEP_DEFAULT;
    const sh = $('#ql-sheet');
    if (state.sheetUrl) { sh.href = state.sheetUrl; sh.target = '_blank'; }
    else { sh.href = '#caidat'; sh.removeAttribute('target'); }
  }

  function renderAll() {
    $('#settings-form').dependents.value = deps();
    renderYears(); renderIncome(); renderTasks(); applyLinks(); incomeSuggest();
  }

  async function sync(showToast) {
    if (!connected()) { renderBanner(); return; }
    try {
      state = normalize(await api('bootstrap'));
      persist(); renderAll(); renderBanner();
      if (showToast) toast('Đã đồng bộ ✓');
    } catch (err) {
      renderBanner(err.message);
      if (showToast) toast('Không kết nối được: ' + err.message, true);
    }
  }

  async function migrateLocal() {
    const local = normalize(load(LS.local, null));
    const now = Date.now();
    const futureTasks = local.tasks.filter((t) => parseLocal(t.end).getTime() >= now);
    if (!local.incomes.length && !futureTasks.length) return;
    if (!confirm(`Đưa ${local.incomes.length} khoản thu nhập và ${futureTasks.length} công việc đang lưu trên máy lên Google?`)) return;
    let done = 0;
    for (const r of local.incomes) { await api('addIncome', r); done++; }
    for (const t of futureTasks) {
      await api('addTask', { title: t.title, type: t.type, date: t.start.slice(0, 10), time: t.start.slice(11, 16),
        duration: Math.round((parseLocal(t.end) - parseLocal(t.start)) / 60000), allDay: t.allDay, location: t.location, note: t.note,
        toCalendar: t.toCalendar !== false, toKeep: t.toKeep !== false });
      done++;
    }
    localStorage.removeItem(LS.local);
    toast('Đã chuyển ' + done + ' mục lên Google');
  }

  async function submitSettings(e) {
    e.preventDefault();
    if (busy) return;
    const f = e.target;
    const btn = $('button[type=submit]', f);
    const wasConnected = connected();
    const url = f.apiUrl.value.trim();
    if (url && !/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) { f.apiUrl.classList.add('invalid'); return toast('URL phải bắt đầu bằng https://script.google.com/', true); }
    f.apiUrl.classList.remove('invalid');
    conf.apiUrl = url; conf.token = f.token.value.trim();
    save(LS.conf, conf);
    const nDeps = Math.max(0, Math.floor(Number(f.dependents.value) || 0));
    busy = true; btn.disabled = true; btn.textContent = 'Đang kết nối…';
    try {
      if (connected()) {
        await api('saveSettings', { dependents: nDeps });
        if (!wasConnected) { try { await migrateLocal(); } catch (err) { toast('Lỗi chuyển dữ liệu: ' + err.message, true); } }
        state = normalize(load(LS.cache, null));
        await sync(true);
      } else {
        state = normalize(load(LS.local, null));
        state.settings.dependents = nDeps;
        persist(); renderAll(); renderBanner();
        toast('Đã lưu (chế độ offline)');
      }
    } catch (err) {
      renderBanner(err.message);
      toast('Không kết nối được: ' + err.message, true);
    } finally { busy = false; btn.disabled = false; btn.textContent = 'Lưu & kết nối'; }
  }

  /* ---------- Init ---------- */
  function init() {
    const today = new Date();
    $('#today').textContent = today.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' });
    $('#income-form').date.value = isoDate(today);
    $('#task-form').date.value = isoDate(today);
    const sf = $('#settings-form');
    sf.apiUrl.value = conf.apiUrl; sf.token.value = conf.token;

    window.addEventListener('hashchange', route);
    $('#year-select').addEventListener('change', (e) => { year = Number(e.target.value); renderIncome(); });

    const inf = $('#income-form');
    inf.addEventListener('submit', submitIncome);
    inf.addEventListener('input', (e) => {
      e.target.classList.remove('invalid');
      if (e.target.name === 'withheld') e.target.dataset.touched = e.target.value ? '1' : '';
      if (e.target.name === 'withheld' && !e.target.value) delete e.target.dataset.touched;
      incomeSuggest();
    });
    inf.addEventListener('change', (e) => { if (e.target.name === 'category') { delete inf.withheld.dataset.touched; incomeSuggest(); } });
    $$('input[inputmode=decimal]', inf).forEach((el) => el.addEventListener('blur', () => {
      const v = parseMoney(el.value);
      if (v > 0) el.value = nf.format(v);
    }));
    $('#income-list').addEventListener('click', (e) => { const b = e.target.closest('[data-del-income]'); if (b) deleteIncome(b.dataset.delIncome, b); });

    const tf = $('#task-form');
    const d = load(LS.dest, null);
    if (d) { tf.toCalendar.checked = d.toCalendar !== false; tf.toKeep.checked = d.toKeep !== false; }
    tf.addEventListener('submit', submitTask);
    tf.addEventListener('input', (e) => e.target.classList && e.target.classList.remove('invalid'));
    tf.toCalendar.addEventListener('change', updateDestLabel);
    tf.toKeep.addEventListener('change', updateDestLabel);
    tf.allDay.addEventListener('change', () => $$('[data-time]', tf).forEach((el) => el.classList.toggle('hidden', tf.allDay.checked)));
    $('#view-congviec').addEventListener('click', (e) => {
      const del = e.target.closest('[data-del-task]');
      if (del) return deleteTask(del.dataset.delTask, del);
      const k = e.target.closest('[data-keep]');
      if (k) { const t = state.tasks.find((x) => x.id === k.dataset.keep); if (t) copyToKeep(keepLine(t)); }
    });

    sf.addEventListener('submit', submitSettings);
    $('#btn-sync').addEventListener('click', () => sync(true));
    window.addEventListener('online', () => sync(false));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { renderTasks(); sync(false); } });

    updateDestLabel(); route(); renderAll(); renderBanner();
    sync(false);
    setInterval(renderTasks, 60000);
  }

  init();
})();

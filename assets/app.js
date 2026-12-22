/* THƯ KÝ KIỆT – Thuế TNCN. Frontend (GitHub Pages). Backend: Google Apps Script (apps-script/Code.gs).
 * Chưa kết nối: chạy trên máy, lưu localStorage. Đã kết nối: Google Sheet là nguồn dữ liệu chính. */
(function () {
  'use strict';

  const { TAX, calcTax, suggestWithheld, settlement, parseMoney } = window.TaxVN;
  const CATS = { luong: 'Lương', vanglai: 'Vãng lai', kinhdoanh: 'Freelance', mienthue: 'Không chịu thuế', giamtru: 'Giảm trừ' };
  const CAT_DEFAULT = { luong: 'Lương', vanglai: 'Thù lao vãng lai', kinhdoanh: 'Freelance', mienthue: 'Không chịu thuế' };
  const KINDS = { tuthien: 'Từ thiện', yte: 'Y tế', giaoduc: 'Học phí', huutri: 'Hưu trí tự nguyện' };
  const KIND_HINT = {
    tuthien: 'Đóng góp cho quỹ, tổ chức từ thiện được phép hoạt động, giữ chứng từ. Muốn được trừ phải <b>tự quyết toán</b>.',
    yte: 'Khám chữa bệnh trong danh mục BHYT cho bạn và người phụ thuộc, tối đa <b>23 tr/năm</b>. Phải tự quyết toán.',
    giaoduc: 'Học phí tại cơ sở giáo dục trong nước, tối đa <b>24 tr/năm</b>. Phải tự quyết toán.',
    huutri: 'Hưu trí bổ sung, hưu trí tự nguyện, bảo hiểm nhân thọ: tối đa <b>3 tr/tháng</b> (36 tr/năm).',
  };
  const LS = { conf: 'tk_conf', cache: 'tk_cache', local: 'tk_local', hide: 'tk_hide' };
  const API_TIMEOUT = 45000;
  const MAX_AMOUNT = 1e12;

  /* ---------- State ---------- */
  const conf = load(LS.conf, { apiUrl: '', token: '' });
  let state = normalize(load(conf.apiUrl && conf.token ? LS.cache : LS.local, null));
  let year = new Date().getFullYear();
  let busy = false;
  let editId = null;

  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const connected = () => !!(conf.apiUrl && conf.token);

  function load(k, def) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? def : v; } catch (e) { return def; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* bộ nhớ đầy / private mode */ } }
  function persist() { save(connected() ? LS.cache : LS.local, state); }
  function normalize(s) {
    const d = { incomes: [], settings: { dependents: 0 }, sheetUrl: '' };
    if (!s || typeof s !== 'object') return d;
    return {
      incomes: Array.isArray(s.incomes) ? s.incomes.filter((r) => r && typeof r === 'object' && r.id) : [],
      settings: Object.assign(d.settings, s.settings || {}),
      sheetUrl: /^https:\/\/docs\.google\.com\//.test(s.sheetUrl || '') ? s.sheetUrl : '',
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
        signal: ctrl.signal, redirect: 'follow', credentials: 'omit', referrerPolicy: 'no-referrer',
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
  const exact = (n) => (n >= 1e6 ? (n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 3 }) + ' tr' : nf.format(n) + ' đ');
  const pad = (n) => String(n).padStart(2, '0');
  const isoDate = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const viDate = (s) => { const p = String(s).slice(0, 10).split('-'); return p[2] + '/' + p[1] + '/' + p[0]; };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const pctText = (p) => (p >= 10 || p === 0 ? String(Math.floor(p)) : p.toFixed(1).replace('.', ',')) + '%';
  const wageLike = (c) => c === 'luong' || c === 'vanglai';

  /* ---------- Toast ---------- */
  let toastTimer;
  function toast(msg, isErr) {
    const t = $('#toast');
    t.textContent = msg;
    t.className = 'toast' + (isErr ? ' err' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add('hidden'), isErr ? 6000 : 3200);
  }

  /* ---------- Router: màn hình chính & cài đặt ---------- */
  function route() {
    const name = location.hash === '#caidat' ? 'caidat' : 'thue';
    const changed = $('#view-' + name).classList.contains('hidden');
    $$('.view').forEach((s) => s.classList.toggle('hidden', s.id !== 'view-' + name));
    if (changed) window.scrollTo(0, 0);
  }

  function renderBanner(err) {
    const b = $('#conn-banner');
    const st = $('#conn-status');
    if (!connected()) {
      b.innerHTML = 'Chưa kết nối Google – dữ liệu đang lưu trên máy này. <a href="#caidat">Kết nối</a>';
      b.classList.remove('hidden');
      st.textContent = '○ Chưa kết nối';
    } else if (err) {
      b.innerHTML = 'Không đồng bộ được: ' + esc(err) + ' · <a href="#caidat">Cài đặt</a>';
      b.classList.remove('hidden');
      st.textContent = '⚠ ' + err;
    } else {
      b.classList.add('hidden');
      st.textContent = '● Đã kết nối Google Sheet';
    }
    $('#btn-sync').classList.toggle('hidden', !connected());
    $('#btn-disconnect').classList.toggle('hidden', !connected());
  }

  /* ---------- Tổng hợp ---------- */
  const rowsOfYear = (y) => state.incomes.filter((r) => String(r.date).slice(0, 4) === String(y));
  const deps = () => Number(state.settings.dependents) || 0;

  function renderYears() {
    const ys = new Set(state.incomes.map((r) => Number(String(r.date).slice(0, 4))).filter(Boolean));
    ys.add(new Date().getFullYear());
    ys.add(year);
    $('#year-select').innerHTML = Array.from(ys).sort((a, b) => b - a)
      .map((y) => `<option value="${y}" ${y === year ? 'selected' : ''}>${y}</option>`).join('');
  }

  function renderSummary() {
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
    $('#m-sub').textContent = 'Chịu thuế ' + short(s.net) + ' / mức ' + short(s.deduction) + ' năm ' + year +
      (deps() ? ' (' + deps() + ' người phụ thuộc)' : '');

    $('#s-tax').textContent = short(s.estimatedTax);
    $('#s-withheld').textContent = short(s.withheld);
    $('#s-balance-label').textContent = s.balance >= 0 ? 'Phải nộp thêm' : 'Được hoàn';
    const bal = $('#s-balance');
    bal.textContent = short(Math.abs(s.balance));
    bal.className = 'm' + (s.balance > 0 ? ' pos' : s.balance < 0 ? ' neg' : '');

    const st = settlement(s, year, year >= new Date().getFullYear());
    const sl = $('#s-status');
    sl.textContent = st.text;
    sl.className = 'status-line ' + st.level;

    const extra = [];
    if (s.otherRaw) extra.push('Giảm trừ khác: ' + short(s.otherDeduction) + (s.otherRaw > s.otherDeduction ? ' (đã nhập ' + short(s.otherRaw) + ', vượt mức tối đa)' : ''));
    if (s.business) extra.push('Freelance: ' + short(s.business) + ' / 1 tỷ (' + pctText(s.businessPct) + ')' + (s.businessTax ? ' · thuế ước tính ' + short(s.businessTax) : ' · chưa phải nộp thuế'));
    if (s.exempt) extra.push('Không chịu thuế: ' + short(s.exempt));
    $('#s-extra').innerHTML = extra.map((l) => '<li>' + esc(l) + '</li>').join('');

    const rowsCalc = [
      ['Lương + vãng lai', money(s.wage)],
      ['− Bảo hiểm bắt buộc', money(s.insurance)],
      ['− Giảm trừ gia cảnh (bản thân' + (s.deps ? ' + ' + s.deps + ' người phụ thuộc' : '') + ')', money(s.familyDeduction)],
    ];
    if (s.otherDeduction) rowsCalc.push(['− Giảm trừ khác', money(s.otherDeduction)]);
    rowsCalc.push(['= Thu nhập tính thuế', money(s.taxable), 'total']);
    rowsCalc.push(['Thuế theo biểu 5 bậc', money(s.estimatedTax)]);
    rowsCalc.push(['− Đã bị khấu trừ', money(s.withheld)]);
    rowsCalc.push(['= ' + (s.balance >= 0 ? 'Phải nộp thêm' : 'Được hoàn'), money(Math.abs(s.balance)), 'total']);
    if (s.businessTax) rowsCalc.push(['Thuế freelance (2% phần doanh thu vượt 1 tỷ)', money(s.businessTax)]);
    $('#s-calc').innerHTML = rowsCalc.map((r) => `<tr class="${r[2] || ''}"><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join('');
  }

  function renderList() {
    const rows = rowsOfYear(year).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    $('#income-count').textContent = rows.length ? '· ' + rows.length + ' khoản' : '';
    $('#list-hint').classList.toggle('hidden', !rows.length);
    $('#btn-csv').classList.toggle('hidden', !rows.length);
    $('#income-list').innerHTML = rows.length ? rows.map((r) => {
      const isDed = r.category === 'giamtru';
      const label = isDed ? 'Giảm trừ · ' + (KINDS[r.kind] || KINDS.tuthien) : (CATS[r.category] || r.category);
      return `<li class="item${r.id === editId ? ' editing' : ''}" data-edit="${esc(r.id)}" tabindex="0" role="button" aria-label="Sửa ${esc(r.content)}">
        <span class="dot c-${esc(r.category)}"></span>
        <div class="item-main">
          <div class="item-title">${esc(r.content)}</div>
          <div class="item-meta">${viDate(r.date)} · ${esc(label)}${r.insurance ? ' · BH ' + exact(r.insurance) : ''}</div>
        </div>
        <div class="item-amt${isDed ? ' minus' : ''}">${isDed ? '−' : ''}${exact(r.amount)}${r.withheld ? `<small>trừ thuế ${exact(r.withheld)}</small>` : ''}</div>
        <button type="button" class="icon-btn" data-del="${esc(r.id)}" aria-label="Xoá ${esc(r.content)}">✕</button>
      </li>`;
    }).join('') : `<li class="empty">Chưa có khoản nào trong năm ${year}.</li>`;
  }

  function renderAll() {
    $('#settings-form').dependents.value = deps();
    const sh = $('#ql-sheet');
    sh.classList.toggle('hidden', !state.sheetUrl);
    if (state.sheetUrl) sh.href = state.sheetUrl;
    renderYears(); renderSummary(); renderList(); suggest();
  }

  /* ---------- Form nhập / sửa ---------- */
  const form = () => $('#income-form');

  function suggest() {
    const f = form();
    const cat = f.category.value;
    const amount = parseMoney(f.amount.value) || 0;
    const ins = parseMoney(f.insurance.value) || 0;
    $$('[data-show]', f).forEach((el) => el.classList.toggle('hidden', !el.dataset.show.split(' ').includes(cat)));
    const sg = suggestWithheld(cat, amount, ins, deps(), f.date.value);
    let hint = '';
    if (cat === 'vanglai') {
      hint = amount >= sg.threshold ? `Từ ${short(sg.threshold)}/lần nơi trả thường trừ 10% = <b>${money(sg.value)}</b>.`
        : `Dưới ${short(sg.threshold)}/lần thường không bị trừ thuế, vẫn cộng vào thu nhập chịu thuế.`;
    } else if (cat === 'luong') {
      hint = amount ? `Lương 1 tháng thường bị trừ khoảng <b>${money(sg.value)}</b> thuế.` : 'Nhập số tiền trước thuế (lương gộp).';
    } else if (cat === 'kinhdoanh') {
      hint = 'Doanh thu tự làm ≤ 1 tỷ/năm: <b>không nộp thuế</b>. Vượt 1 tỷ: ước tính 2% phần vượt.';
    } else if (cat === 'giamtru') {
      hint = KIND_HINT[f.kind.value] || '';
    } else {
      hint = 'Tiền người thân cho, lãi tiết kiệm, tiền chuyển giữa các tài khoản của bạn: không tính thuế.';
    }
    if (!wageLike(cat)) f.withheld.value = '';
    else if (!f.withheld.dataset.touched) f.withheld.value = sg.value ? nf.format(sg.value) : '';
    $('#income-hint').innerHTML = hint;
    // dòng tóm tắt phần thu gọn: thấy giá trị tự điền mà không cần mở
    const wh = parseMoney(f.withheld.value) || 0;
    const parts = [f.date.value === isoDate(new Date()) ? 'Hôm nay' : (f.date.value ? viDate(f.date.value) : 'Chọn ngày')];
    if (wageLike(cat)) parts.push('trừ thuế ' + (wh ? exact(wh) : '0'));
    if (cat === 'luong') parts.push('BH ' + (ins ? exact(ins) : '0'));
    $('#income-more-sum').textContent = parts.join(' · ');
    $('#income-submit').textContent = editId ? 'Cập nhật' : 'Lưu';
  }

  function readForm(f) {
    const cat = f.category.value;
    const kind = cat === 'giamtru' ? f.kind.value : '';
    return {
      date: f.date.value,
      content: f.content.value.trim() || (cat === 'giamtru' ? KINDS[kind] : CAT_DEFAULT[cat]),
      category: cat, kind: kind,
      amount: parseMoney(f.amount.value),
      insurance: cat === 'luong' ? parseMoney(f.insurance.value) : 0,
      withheld: wageLike(cat) ? parseMoney(f.withheld.value) : 0,
    };
  }

  function validate(f, data) {
    $$('input', f).forEach((i) => i.classList.remove('invalid'));
    const bad = (name, msg) => {
      const det = f[name].closest('details'); if (det) det.open = true;
      f[name].classList.add('invalid'); f[name].focus(); toast(msg, true);
      return false;
    };
    const y = Number(data.date.slice(0, 4));
    if (!(data.amount > 0) || data.amount > MAX_AMOUNT) return bad('amount', 'Số tiền chưa đúng. VD: 12.500.000, 12.5tr hoặc 500k');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date) || y < 2020 || y > 2100) return bad('date', 'Chọn ngày nhận.');
    if (isNaN(data.insurance) || data.insurance < 0) return bad('insurance', 'Số bảo hiểm chưa đúng.');
    if (data.insurance > data.amount) return bad('insurance', 'Bảo hiểm không thể lớn hơn số tiền.');
    if (isNaN(data.withheld) || data.withheld < 0) return bad('withheld', 'Số thuế đã trừ chưa đúng.');
    if (data.withheld > data.amount) return bad('withheld', 'Thuế đã trừ không thể lớn hơn số tiền.');
    return true;
  }

  function resetForm(keepDate) {
    const f = form();
    ['content', 'amount', 'insurance', 'withheld'].forEach((n) => { f[n].value = ''; });
    delete f.withheld.dataset.touched;
    $$('input', f).forEach((i) => i.classList.remove('invalid'));
    if (!keepDate) f.date.value = isoDate(new Date());
    editId = null;
    $('#edit-bar').classList.add('hidden');
    $('#income-more').open = false;
    suggest();
  }

  async function submitIncome(e) {
    e.preventDefault();
    if (busy) return;
    const f = e.target;
    const data = readForm(f);
    if (!validate(f, data)) return;

    const btn = $('#income-submit');
    const wasEdit = editId;
    busy = true; btn.disabled = true; btn.textContent = 'Đang lưu…';
    try {
      let rec, alertSent = false;
      if (connected()) {
        const out = await api(wasEdit ? 'updateIncome' : 'addIncome', wasEdit ? Object.assign({ id: wasEdit }, data) : data);
        rec = out.income; alertSent = out.alertSent;
      } else {
        rec = Object.assign({ id: wasEdit || uid() }, data);
      }
      if (wasEdit) state.incomes = state.incomes.map((x) => (x.id === wasEdit ? rec : x));
      else state.incomes.push(rec);
      persist();
      year = Number(data.date.slice(0, 4));
      resetForm(!wasEdit);
      renderYears(); renderSummary(); renderList();
      toast((wasEdit ? 'Đã cập nhật' : 'Đã lưu ' + short(data.amount)) + (alertSent ? ' · 📧 đã gửi mail cảnh báo' : ''));
    } catch (err) { toast('Chưa lưu được: ' + err.message, true); }
    finally { busy = false; btn.disabled = false; suggest(); }
  }

  function startEdit(id) {
    const r = state.incomes.find((x) => x.id === id);
    if (!r || busy) return;
    const f = form();
    editId = id;
    f.amount.value = nf.format(r.amount);
    (f.querySelector(`input[name=category][value="${r.category}"]`) || f.querySelector('input[name=category]')).checked = true;
    if (r.category === 'giamtru') (f.querySelector(`input[name=kind][value="${r.kind}"]`) || f.querySelector('input[name=kind]')).checked = true;
    f.content.value = r.content || '';
    f.date.value = String(r.date).slice(0, 10);
    f.withheld.value = r.withheld ? nf.format(r.withheld) : '';
    f.withheld.dataset.touched = '1';
    f.insurance.value = r.insurance ? nf.format(r.insurance) : '';
    $('#edit-bar').classList.remove('hidden');
    $('#income-more').open = true;
    suggest(); renderList();
    $('#form-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function deleteIncome(id, btn) {
    const r = state.incomes.find((x) => x.id === id);
    if (!r || busy || !confirm(`Xoá "${r.content}" – ${money(r.amount)}?`)) return;
    busy = true; btn.disabled = true;
    try {
      if (connected()) await api('deleteIncome', { id });
      state.incomes = state.incomes.filter((x) => x.id !== id);
      if (editId === id) resetForm();
      persist(); renderYears(); renderSummary(); renderList(); toast('Đã xoá');
    } catch (err) { toast('Chưa xoá được: ' + err.message, true); btn.disabled = false; }
    finally { busy = false; }
  }

  /* ---------- Xuất CSV (mở được bằng Excel / Google Sheet) ---------- */
  function exportCsv() {
    const rows = rowsOfYear(year).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const cell = (v) => {
      let s = String(v == null ? '' : v);
      if (/^[=+\-@]/.test(s)) s = "'" + s; // chặn công thức khi mở bằng Excel
      return '"' + s.replace(/"/g, '""') + '"';
    };
    const head = ['Ngày', 'Nội dung', 'Loại', 'Số tiền', 'Bảo hiểm', 'Thuế đã trừ'];
    const lines = [head].concat(rows.map((r) => [viDate(r.date), r.content,
      r.category === 'giamtru' ? 'Giảm trừ - ' + (KINDS[r.kind] || '') : CATS[r.category], r.amount, r.insurance || 0, r.withheld || 0]));
    const csv = '\uFEFF' + lines.map((l) => l.map(cell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'thue-tncn-' + year + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return csv;
  }

  /* ---------- Cài đặt & đồng bộ ---------- */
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
    if (!local.incomes.length) return;
    if (!confirm(`Đưa ${local.incomes.length} khoản đang lưu trên máy lên Google Sheet?`)) return;
    let done = 0;
    for (const r of local.incomes) {
      await api('addIncome', { date: r.date, content: r.content, category: r.category, kind: r.kind || '',
        amount: r.amount, insurance: r.insurance || 0, withheld: r.withheld || 0 });
      done++;
    }
    localStorage.removeItem(LS.local);
    toast('Đã chuyển ' + done + ' khoản lên Google Sheet');
  }

  async function submitSettings(e) {
    e.preventDefault();
    if (busy) return;
    const f = e.target;
    const btn = $('button[type=submit]', f);
    const wasConnected = connected();
    const url = f.apiUrl.value.trim();
    if (url && !/^https:\/\/script\.google(usercontent)?\.com\/[\w\-./?=&]+$/.test(url)) {
      f.apiUrl.classList.add('invalid');
      return toast('URL phải là link Web App bắt đầu bằng https://script.google.com/', true);
    }
    f.apiUrl.classList.remove('invalid');
    conf.apiUrl = url; conf.token = f.token.value.trim();
    save(LS.conf, conf);
    const nDeps = Math.min(20, Math.max(0, Math.floor(Number(f.dependents.value) || 0)));
    busy = true; btn.disabled = true; btn.textContent = 'Đang kết nối…';
    try {
      if (connected()) {
        await api('saveSettings', { dependents: nDeps });
        if (!wasConnected) { try { await migrateLocal(); } catch (err) { toast('Lỗi chuyển dữ liệu: ' + err.message, true); } }
        await sync(true);
      } else {
        state = normalize(load(LS.local, null));
        state.settings.dependents = nDeps;
        persist(); renderAll(); renderBanner();
        toast('Đã lưu trên máy này');
      }
    } catch (err) {
      renderBanner(err.message);
      toast('Không kết nối được: ' + err.message, true);
    } finally { busy = false; btn.disabled = false; btn.textContent = 'Lưu & kết nối'; }
  }

  function disconnect() {
    if (!confirm('Ngắt kết nối trên máy này? Dữ liệu trên Google Sheet vẫn giữ nguyên.')) return;
    conf.apiUrl = ''; conf.token = '';
    localStorage.removeItem(LS.conf);
    localStorage.removeItem(LS.cache);
    const sf = $('#settings-form');
    sf.apiUrl.value = ''; sf.token.value = '';
    state = normalize(load(LS.local, null));
    resetForm(); renderAll(); renderBanner();
    toast('Đã ngắt kết nối, xoá bản lưu tạm trên máy');
  }

  function setHidden(on) {
    document.body.classList.toggle('hide-money', on);
    const b = $('#btn-eye');
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', on ? 'Hiện số tiền' : 'Ẩn số tiền');
    save(LS.hide, on);
  }

  /* ---------- Init ---------- */
  function init() {
    ['tk_dest'].forEach((k) => localStorage.removeItem(k)); // dọn khoá của bản cũ
    if (connected()) { // bỏ dữ liệu công việc trong cache bản cũ
      const c = load(LS.cache, null);
      if (c && c.tasks) { delete c.tasks; save(LS.cache, c); }
    }
    const f = form();
    f.date.value = isoDate(new Date());
    const sf = $('#settings-form');
    sf.apiUrl.value = conf.apiUrl; sf.token.value = conf.token;

    window.addEventListener('hashchange', route);
    $('#year-select').addEventListener('change', (e) => { year = Number(e.target.value); renderSummary(); renderList(); });
    $('#btn-eye').addEventListener('click', () => setHidden(!document.body.classList.contains('hide-money')));

    f.addEventListener('submit', submitIncome);
    f.addEventListener('input', (e) => {
      e.target.classList.remove('invalid');
      if (e.target.name === 'withheld') { if (e.target.value) e.target.dataset.touched = '1'; else delete e.target.dataset.touched; }
      suggest();
    });
    f.addEventListener('change', (e) => {
      if (e.target.name === 'category') delete f.withheld.dataset.touched;
      suggest();
    });
    $$('input[inputmode=decimal]', f).forEach((el) => el.addEventListener('blur', () => {
      const v = parseMoney(el.value);
      if (v > 0) el.value = nf.format(v);
    }));
    $('#btn-cancel-edit').addEventListener('click', () => { resetForm(); renderList(); });

    const list = $('#income-list');
    list.addEventListener('click', (e) => {
      const del = e.target.closest('[data-del]');
      if (del) return deleteIncome(del.dataset.del, del);
      const it = e.target.closest('[data-edit]');
      if (it) startEdit(it.dataset.edit);
    });
    list.addEventListener('keydown', (e) => {
      const it = e.target.closest('[data-edit]');
      if (it && e.target === it && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); startEdit(it.dataset.edit); }
    });
    $('#btn-csv').addEventListener('click', exportCsv);

    sf.addEventListener('submit', submitSettings);
    $('#btn-sync').addEventListener('click', () => sync(true));
    $('#btn-disconnect').addEventListener('click', disconnect);
    window.addEventListener('online', () => sync(false));
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !editId) sync(false); });

    setHidden(load(LS.hide, false) === true);
    route(); renderAll(); renderBanner();
    sync(false);
  }

  window.__app = { exportCsv: exportCsv, TAX: TAX }; // cho bộ test
  init();
})();

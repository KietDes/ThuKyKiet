/* THUẾ TNCN – giao diện chính. Trang tĩnh, KHÔNG gọi mạng: mọi số liệu chỉ nằm trong localStorage của máy.
 * Công thức thuế: assets/tax.js · Nội dung luật: assets/kb.js · Hỏi đáp: assets/chat.js */
(function () {
  'use strict';

  const T = window.TaxVN;
  const KB = window.KB || { guide: [], updated: '' };
  const CATS = { luong: 'Lương', vanglai: 'Vãng lai', kinhdoanh: 'Kinh doanh', mienthue: 'Không chịu thuế', giamtru: 'Giảm trừ' };
  const CAT_DEFAULT = { luong: 'Lương', vanglai: 'Thù lao vãng lai', kinhdoanh: 'Doanh thu kinh doanh', mienthue: 'Không chịu thuế' };
  const KINDS = { tuthien: 'Từ thiện', yte: 'Y tế', giaoduc: 'Học phí', huutri: 'Hưu trí tự nguyện' };
  const LS = { data: 'tk_data', hide: 'tk_hide', old: 'tk_local' };
  const OLD_KEYS = ['tk_conf', 'tk_cache', 'tk_dest'];   // khoá của các bản cũ (kết nối Google) – tự dọn
  const MAX_AMOUNT = 1e12, MAX_TEXT = 200, MAX_DEPS = 20;
  const MILESTONES = [50, 70, 80, 90, 100];
  const VERSION = '3.0';

  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const now = () => (window.__TEST_NOW__ ? new Date(window.__TEST_NOW__) : new Date());

  /* ---------- Định dạng ---------- */
  const nf = new Intl.NumberFormat('vi-VN');
  const money = (n) => nf.format(Math.round(n || 0)) + ' đ';
  /** Viết gọn nhưng KHÔNG làm tròn: 3.150.000 → "3,15 tr"; số lẻ dưới nghìn thì viết đủ. */
  const nice = (n) => {
    n = Math.round(n || 0);
    const a = Math.abs(n);
    if (a >= 1e9 && a % 1e6 === 0) return (n / 1e9).toLocaleString('vi-VN', { maximumFractionDigits: 3 }) + ' tỷ';
    if (a >= 1e6 && a % 1e3 === 0) return (n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 3 }) + ' tr';
    return money(n);
  };
  const pad = (n) => String(n).padStart(2, '0');
  const isoDate = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const viDate = (s) => { const p = String(s).slice(0, 10).split('-'); return p[2] + '/' + p[1] + '/' + p[0]; };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const pctText = (p) => (p >= 10 || p === 0 ? String(Math.floor(p)) : p.toFixed(1).replace('.', ',')) + '%';
  const wageLike = (c) => c === 'luong' || c === 'vanglai';

  /* ---------- Lưu trữ trên máy ---------- */
  const realDate = (s) => {   // đúng dạng yyyy-MM-dd VÀ là ngày có thật (không nhận 2026-13-99)
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) return false;
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    return d.getFullYear() === +m[1] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3];
  };
  function cleanIncome(r) {
    if (!r || typeof r !== 'object') return null;
    const date = String(r.date || '').slice(0, 10);
    const amount = Math.round(Number(r.amount));
    const y = Number(date.slice(0, 4));
    if (!realDate(date) || y < T.MIN_YEAR || y > 2100) return null;
    if (!CATS[r.category] || !(amount > 0) || amount > MAX_AMOUNT) return null;
    const num = (v) => Math.min(amount, Math.max(0, Math.round(Number(v) || 0)));
    const kind = r.category === 'giamtru' ? (KINDS[r.kind] ? r.kind : 'tuthien') : '';
    return {
      id: String(r.id || uid()).slice(0, 40), date: date, category: r.category, kind: kind, amount: amount,
      content: String(r.content || '').slice(0, MAX_TEXT) || (kind ? KINDS[kind] : CAT_DEFAULT[r.category]),
      insurance: r.category === 'luong' ? num(r.insurance) : 0,
      withheld: wageLike(r.category) ? num(r.withheld) : 0,
    };
  }
  function cleanDeps(d) {
    const out = {};
    if (d && typeof d === 'object') Object.keys(d).forEach((y) => {
      if (!/^\d{4}$/.test(y) || !d[y]) return;
      out[y] = { n: Math.min(MAX_DEPS, Math.max(0, Math.floor(Number(d[y].n) || 0))),
        months: Math.min(12, Math.max(1, Math.floor(Number(d[y].months) || 12))) };
    });
    return out;
  }
  function normalize(s) {
    const out = { v: 2, incomes: [], deps: {}, lastBackup: '', dirty: 0 };
    if (!s || typeof s !== 'object') return out;
    const seen = {};
    (Array.isArray(s.incomes) ? s.incomes : []).forEach((r) => {
      const c = cleanIncome(r);
      if (c && !seen[c.id]) { seen[c.id] = 1; out.incomes.push(c); }
    });
    out.deps = cleanDeps(s.deps);
    if (s.settings && Number(s.settings.dependents) > 0) out.deps[now().getFullYear()] = { n: Math.min(MAX_DEPS, Math.floor(Number(s.settings.dependents))), months: 12 }; // bản cũ
    out.lastBackup = /^\d{4}-\d{2}-\d{2}/.test(s.lastBackup || '') ? String(s.lastBackup) : '';
    out.dirty = Math.max(0, Math.floor(Number(s.dirty) || 0));
    return out;
  }
  function read(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function loadStore() {
    let raw = read(LS.data);
    if (!raw) {                       // chuyển dữ liệu từ bản cũ (nếu có)
      const old = read(LS.old);
      if (old) { raw = old; raw.dirty = (old.incomes || []).length; }
    }
    const st = normalize(raw);
    if (raw && write(LS.data, st)) { try { localStorage.removeItem(LS.old); } catch (e) { /* bỏ qua */ } }
    OLD_KEYS.forEach((k) => { try { localStorage.removeItem(k); } catch (e) { /* bỏ qua */ } });
    return st;
  }
  let store = loadStore();
  /** Ghi xuống máy. changed = có thay đổi dữ liệu cần sao lưu. */
  function persist(changed) {
    if (changed) store.dirty++;
    if (!write(LS.data, store)) toast('Máy không cho lưu dữ liệu (bộ nhớ đầy hoặc đang ở chế độ duyệt riêng tư).', true);
  }

  /* ---------- Trạng thái ---------- */
  let curYear = now().getFullYear();   // năm hiện tại theo đồng hồ máy
  let year = curYear;                  // năm đang xem
  let today = isoDate(now());
  let busy = false;
  let editId = null;

  const rowsOfYear = (y) => store.incomes.filter((r) => r.date.slice(0, 4) === String(y));
  /** Người phụ thuộc của 1 năm; năm chưa khai thì lấy theo năm gần nhất trước đó (đủ 12 tháng). */
  function depsFor(y) {
    if (store.deps[y]) return store.deps[y];
    const prev = Object.keys(store.deps).map(Number).filter((k) => k < y).sort((a, b) => b - a)[0];
    return { n: prev ? store.deps[prev].n : 0, months: 12 };
  }
  function summary(y, rows) {
    const d = depsFor(y);
    return T.calcTax(rows || rowsOfYear(y), { year: y, deps: d.n, depMonths: d.months });
  }

  /* ---------- Toast ---------- */
  let toastTimer;
  function toast(msg, isErr) {
    const t = $('#toast');
    t.textContent = msg;
    t.className = 'toast' + (isErr ? ' err' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add('hidden'), isErr ? 6000 : 3600);
  }

  /* ---------- Điều hướng: #  |  #caidat  |  #camnang[:mục] ---------- */
  function route() {
    const h = location.hash.replace(/^#/, '');
    const name = h === 'caidat' ? 'caidat' : h.indexOf('camnang') === 0 ? 'camnang' : 'thue';
    const changed = $('#view-' + name).classList.contains('hidden');
    $$('.view').forEach((s) => s.classList.toggle('hidden', s.id !== 'view-' + name));
    if (changed) window.scrollTo(0, 0);
    if (name === 'camnang' && h.indexOf(':') > 0) {
      const sec = document.getElementById('g-' + h.split(':')[1]);
      if (sec) { sec.open = true; sec.scrollIntoView({ block: 'start' }); }
    }
  }

  /* ---------- Hiển thị ---------- */
  function renderYears() {
    const ys = new Set(store.incomes.map((r) => Number(r.date.slice(0, 4))));
    ys.add(curYear); ys.add(year);
    $('#year-select').innerHTML = Array.from(ys).sort((a, b) => b - a)
      .map((y) => `<option value="${y}" ${y === year ? 'selected' : ''}>${y}</option>`).join('');
  }

  function renderSummary() {
    const s = summary(year);
    const R = T.rulesFor(year);
    const level = s.pct >= 100 ? 'danger' : s.pct >= 80 ? 'warn' : '';
    $('#meter-card').className = 'card meter ' + level;
    $('#g-fill').style.strokeDashoffset = 326.7 * (1 - Math.min(s.pct, 100) / 100);
    $('#g-fill').style.stroke = s.pct >= 100 ? '#D92D20' : s.pct >= 80 ? '#F79009' : '#0A84FF';
    $('#m-pct').textContent = pctText(s.pct);
    $('#m-headline').textContent = s.pct >= 100
      ? 'Đã vượt ' + nice(s.net - s.deduction) + ' – đang phát sinh thuế'
      : 'Còn ' + nice(s.remaining) + ' nữa là chạm mức chịu thuế';
    $('#m-sub').textContent = 'Thu nhập sau bảo hiểm ' + nice(s.net) + ' / mức giảm trừ ' + nice(s.deduction) + ' năm ' + year +
      (s.deps ? ' (' + s.deps + ' người phụ thuộc)' : '');

    $('#sum-year').textContent = year;
    $('#s-tax').textContent = money(s.estimatedTax);
    $('#s-withheld').textContent = money(s.withheld);
    $('#s-balance-label').textContent = s.balance >= 0 ? 'Phải nộp thêm' : 'Được hoàn';
    const bal = $('#s-balance');
    bal.textContent = money(Math.abs(s.balance));
    bal.className = s.balance > 0 ? 'pos' : s.balance < 0 ? 'neg' : '';

    const st = T.settlement(s, year, year >= curYear);
    const sl = $('#s-status');
    sl.textContent = st.text;
    sl.className = 'status-line ' + st.level;

    const extra = [];
    if (s.otherRaw) extra.push('Giảm trừ khác: ' + nice(s.otherDeduction) + (s.otherRaw > s.otherDeduction ? ' (đã nhập ' + nice(s.otherRaw) + ', vượt mức tối đa)' : ''));
    if (s.business) {
      extra.push('Kinh doanh: ' + nice(s.business) + ' / ' + nice(s.businessThreshold) + ' (' + pctText(s.businessPct) + ')' +
        (s.businessByIncome ? ' · trên ' + nice(s.businessIncomeFrom) + ' thuế tính theo thu nhập (doanh thu trừ chi phí), app không ước tính'
          : s.businessTax ? ' · thuế ước tính ' + nice(s.businessTax) + (s.businessCutPct ? ' (đã giảm ' + s.businessCutPct + '%)' : '') : ' · chưa phải nộp thuế'));
    }
    if (s.exempt) extra.push('Không chịu thuế: ' + nice(s.exempt));
    $('#s-extra').innerHTML = extra.map((l) => '<li>' + esc(l) + '</li>').join('');

    const rows = [
      ['Lương, tiền công (gồm vãng lai)', money(s.wage)],
      ['− Bảo hiểm bắt buộc', money(s.insurance)],
      ['− Giảm trừ bản thân (' + nice(R.personalMonthly) + ' × 12 tháng)', money(s.personal)],
    ];
    if (s.deps) rows.push(['− Người phụ thuộc (' + s.deps + ' người × ' + s.depMonths + ' tháng × ' + nice(R.dependentMonthly) + ')', money(s.dependentDeduction)]);
    if (s.otherDeduction) rows.push(['− Giảm trừ khác (đã áp mức tối đa)', money(s.otherDeduction)]);
    rows.push(['= Thu nhập tính thuế', money(s.taxable), 'total']);
    s.tiers.forEach((t) => rows.push(['Bậc ' + t.step + ': ' + nf.format(t.part) + ' × ' + t.pct + '%', (t.tax100 / 100).toLocaleString('vi-VN', { maximumFractionDigits: 2 }) + ' đ', 'tier']));
    rows.push(['= Thuế cả năm', money(s.estimatedTax), 'total']);
    rows.push(['− Đã bị khấu trừ', money(s.withheld)]);
    rows.push(['= ' + (s.balance >= 0 ? 'Phải nộp thêm' : 'Được hoàn'), money(Math.abs(s.balance)), 'total']);
    if (s.businessTax) {
      rows.push(['Thuế kinh doanh (ước tính): ' + s.businessRatePct + '% × ' + (s.businessOnExcess ? 'phần doanh thu vượt ' + nice(s.businessThreshold) : 'toàn bộ doanh thu') + (s.businessCutPct ? ', giảm ' + s.businessCutPct + '%' : ''), money(s.businessTax)]);
    }
    $('#s-calc').innerHTML = rows.map((r) => `<tr class="${r[2] || ''}"><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join('');
    $('#s-basis').textContent = 'Căn cứ năm ' + year + ': ' + R.basis + '.';
  }

  function renderList() {
    const rows = rowsOfYear(year).slice().sort((a, b) => b.date.localeCompare(a.date));
    $('#income-count').textContent = rows.length ? '· ' + rows.length + ' khoản' : '';
    $('#list-hint').classList.toggle('hidden', !rows.length);
    $('#btn-csv').classList.toggle('hidden', !rows.length);
    $('#income-list').innerHTML = rows.length ? rows.map((r) => {
      const isDed = r.category === 'giamtru';
      const label = isDed ? 'Giảm trừ · ' + KINDS[r.kind] : CATS[r.category];
      return `<li class="item${r.id === editId ? ' editing' : ''}" data-edit="${esc(r.id)}" tabindex="0" role="button" aria-label="Sửa ${esc(r.content)}">
        <span class="dot c-${esc(r.category)}"></span>
        <div class="item-main">
          <div class="item-title">${esc(r.content)}</div>
          <div class="item-meta">${viDate(r.date)} · ${esc(label)}${r.insurance ? ' · BH ' + nice(r.insurance) : ''}</div>
        </div>
        <div class="item-amt${isDed ? ' minus' : ''}">${isDed ? '−' : ''}${nice(r.amount)}${r.withheld ? `<small>trừ thuế ${nice(r.withheld)}</small>` : ''}</div>
        <button type="button" class="icon-btn" data-del="${esc(r.id)}" aria-label="Xoá ${esc(r.content)}">✕</button>
      </li>`;
    }).join('') : `<li class="empty">Chưa có khoản nào trong năm ${year}.</li>`;
  }

  /** Đầu năm (tới hết tháng 4): nhắc quyết toán năm vừa xong. */
  function renderPrevYear() {
    const card = $('#prev-year-card');
    const prev = curYear - 1;
    const n = now();
    const show = year === curYear && n.getMonth() <= 3 && rowsOfYear(prev).length > 0;
    card.classList.toggle('hidden', !show);
    if (!show) return;
    const s = summary(prev);
    const what = s.balance > 0 ? 'ước tính phải nộp thêm ' + money(s.balance) : s.balance < 0 ? 'ước tính được hoàn ' + money(-s.balance) : 'không phát sinh thuế phải nộp thêm';
    $('#prev-year-text').textContent = 'Năm ' + prev + ' đã khép sổ: ' + what + '. Hạn tự quyết toán: cuối tháng 4/' + curYear + '.';
    $('#btn-prev-year').textContent = 'Xem năm ' + prev;
  }

  function renderSettings() {
    const d = depsFor(year);
    const R = T.rulesFor(year);
    $('#dep-year').textContent = year;
    $('#dep-count').textContent = d.n;
    $('#dep-minus').disabled = d.n <= 0;
    $('#dep-plus').disabled = d.n >= MAX_DEPS;
    $('#dep-months').value = d.months;
    $('#dep-more').classList.toggle('hidden', d.n === 0);
    const total = R.personalMonthly * 12 + d.n * d.months * R.dependentMonthly;
    $('#dep-hint').innerHTML = 'Người bạn đang nuôi và <b>đã đăng ký giảm trừ</b> với cơ quan thuế. Mỗi người giảm ' + nice(R.dependentMonthly) +
      '/tháng. Mức giảm trừ gia cảnh năm ' + year + ': <b>' + nice(total) + '</b>' +
      (d.n ? ' (bản thân ' + nice(R.personalMonthly * 12) + ' + ' + d.n + ' người × ' + d.months + ' tháng × ' + nice(R.dependentMonthly) + ').' : ' (chỉ bản thân).') +
      (year >= 2026 ? ' Hạn đăng ký người phụ thuộc của năm ' + year + ': trước 31/12/' + year + '. <a href="#camnang:nguoi-phu-thuoc">Ai được tính?</a>' : '');
    $('#backup-status').textContent = !store.incomes.length ? 'Chưa có dữ liệu để sao lưu.'
      : (store.lastBackup ? 'Sao lưu gần nhất: ' + viDate(store.lastBackup) + '.' : 'Chưa sao lưu lần nào.') +
        (store.dirty ? ' Có ' + store.dirty + ' thay đổi chưa sao lưu.' : ' Dữ liệu đã được sao lưu đầy đủ.');
    $('#btn-backup').disabled = !store.incomes.length;
    $('#btn-wipe').classList.toggle('hidden', !store.incomes.length && !Object.keys(store.deps).length);
    $('#app-version').textContent = 'Phiên bản ' + VERSION + (KB.updated ? ' · nội dung luật cập nhật ' + KB.updated : '');

    // nhắc sao lưu ở màn hình chính: chỉ khi thật sự cần
    const days = store.lastBackup ? (now() - new Date(store.lastBackup)) / 864e5 : Infinity;
    const need = store.dirty >= 5 || (store.dirty > 0 && days > 30 && store.incomes.length >= 3);
    const bh = $('#backup-hint');
    bh.classList.toggle('hidden', !need);
    if (need) bh.innerHTML = '💾 Có ' + store.dirty + ' thay đổi chưa sao lưu. <a href="#caidat">Sao lưu</a>';
  }

  function renderAll() { renderYears(); renderSummary(); renderList(); renderPrevYear(); renderSettings(); suggest(); }

  /* ---------- Cẩm nang ---------- */
  function renderGuide() {
    $('#guide-lead').textContent = KB.lead || '';
    $('#guide').innerHTML = (KB.guide || []).map((g) => {
      const src = (g.src || []).map((x) => x.u ? `<a href="${esc(x.u)}" target="_blank" rel="noopener noreferrer">${esc(x.t)}</a>` : esc(x.t)).join(' · ');
      return `<details class="card g" id="g-${esc(g.id)}"><summary>${esc(g.title)}</summary><div class="g-body">${g.html}<p class="src">${src ? 'Nguồn: ' + src : esc(g.note || '')}</p></div></details>`;
    }).join('');
    $('#guide-foot').textContent = KB.foot || '';
  }

  /* ---------- Form nhập / sửa ---------- */
  const form = () => $('#income-form');

  function kindHint(kind, y) {
    const R = T.rulesFor(y), cap = R.caps[kind];
    if (cap === 0) return 'Năm ' + y + ' <b>chưa được giảm trừ</b> khoản này (chỉ áp dụng từ kỳ tính thuế 2026).';
    if (kind === 'tuthien') return 'Đóng góp từ thiện, nhân đạo, khuyến học cho tổ chức được phép hoạt động, có chứng từ. Muốn được trừ phải <b>tự quyết toán</b>.';
    if (kind === 'yte') return 'Khám chữa bệnh của bạn và người phụ thuộc tại cơ sở <b>trong nước</b>, thuộc danh mục bảo hiểm y tế chi trả, có hoá đơn ghi tên: tối đa <b>' + nice(cap) + '/năm</b>. Phải tự quyết toán.';
    if (kind === 'giaoduc') return 'Học phí của bạn và người phụ thuộc tại cơ sở giáo dục <b>trong nước</b>, có hoá đơn ghi tên: tối đa <b>' + nice(cap) + '/năm</b>. Phải tự quyết toán.';
    return 'Quỹ hưu trí tự nguyện' + (y >= 2026 ? ', bảo hiểm hưu trí bổ sung, bảo hiểm nhân thọ: cộng lại' : ':') + ' tối đa <b>' + nice(cap / 12) + '/tháng</b> (' + nice(cap) + '/năm)' + (y >= 2026 ? ', tính cả phần công ty đóng hộ.' : '.');
  }

  function suggest() {
    const f = form();
    const cat = f.category.value;
    const amount = T.parseMoney(f.amount.value);
    const ins = T.parseMoney(f.insurance.value) || 0;
    const y = Number(f.date.value.slice(0, 4)) || year;
    const R = T.rulesFor(y);
    $$('[data-show]', f).forEach((el) => el.classList.toggle('hidden', !el.dataset.show.split(' ').includes(cat)));

    const echo = $('#amount-echo');
    echo.textContent = !f.amount.value.trim() ? '' : amount > 0 ? '= ' + money(amount) : 'Chưa đọc được số tiền';
    echo.className = 'echo' + (f.amount.value.trim() && !(amount > 0) ? ' bad' : '');

    const sg = T.suggestWithheld(cat, amount || 0, ins, depsFor(y).n, f.date.value);
    let hint = '';
    if (cat === 'vanglai') {
      hint = amount >= sg.threshold ? `Từ ${nice(sg.threshold)}/lần nơi trả thường trừ 10% = <b>${money(sg.value)}</b>.`
        : `Dưới ${nice(sg.threshold)}/lần thường không bị trừ thuế, vẫn cộng vào thu nhập chịu thuế.`;
    } else if (cat === 'luong') {
      hint = amount > 0 ? `Lương 1 tháng thường bị tạm trừ <b>${money(sg.value)}</b> thuế.` : 'Nhập lương gộp (trước khi trừ thuế và bảo hiểm). Bảng lương có dòng “thu nhập chịu thuế” thì nhập số đó.';
    } else if (cat === 'kinhdoanh') {
      hint = 'Chỉ dùng khi bạn <b>có đăng ký kinh doanh</b>. Làm tự do chưa đăng ký mà được nơi thuê trả thù lao → chọn <b>Vãng lai</b>. ' +
        'Doanh thu ≤ ' + nice(R.business.threshold) + '/năm: không nộp thuế. Vượt mức: ước tính ' + R.business.ratePct + '% ' +
        (R.business.onExcess ? 'phần vượt' : 'trên toàn bộ doanh thu') + ' (ngành dịch vụ).';
    } else if (cat === 'giamtru') {
      hint = kindHint(f.kind.value, y);
    } else {
      hint = 'Khoản không tính thuế TNCN, ví dụ lãi tiền gửi ngân hàng, lương hưu, tiền bồi thường bảo hiểm. Chỉ ghi lại để theo dõi. <a href="#camnang:mien-thue">Xem danh sách</a>';
    }
    if (!wageLike(cat)) f.withheld.value = '';
    else if (!f.withheld.dataset.touched) f.withheld.value = sg.value ? nf.format(sg.value) : '';
    $('#income-hint').innerHTML = hint;

    // dòng tóm tắt phần thu gọn: thấy giá trị tự điền mà không cần mở
    const wh = T.parseMoney(f.withheld.value) || 0;
    const parts = [f.date.value === today ? 'Hôm nay' : (f.date.value ? viDate(f.date.value) : 'Chọn ngày')];
    if (wageLike(cat)) parts.push('trừ thuế ' + (wh ? nice(wh) : '0'));
    if (cat === 'luong') parts.push('BH ' + (ins ? nice(ins) : '0'));
    $('#income-more-sum').textContent = parts.join(' · ');
    $('#income-submit').textContent = editId ? 'Cập nhật' : 'Lưu';
  }

  function readForm(f) {
    const cat = f.category.value;
    const kind = cat === 'giamtru' ? f.kind.value : '';
    return {
      date: f.date.value,
      content: f.content.value.trim().slice(0, MAX_TEXT) || (cat === 'giamtru' ? KINDS[kind] : CAT_DEFAULT[cat]),
      category: cat, kind: kind,
      amount: T.parseMoney(f.amount.value),
      insurance: cat === 'luong' ? T.parseMoney(f.insurance.value) : 0,
      withheld: wageLike(cat) ? T.parseMoney(f.withheld.value) : 0,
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
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date) || y < T.MIN_YEAR || y > 2100) return bad('date', 'Chọn ngày nhận (từ năm ' + T.MIN_YEAR + ').');
    if (data.date > today && y > curYear) return bad('date', 'Ngày nhận đang ở năm sau. Kiểm tra lại ngày.');
    if (data.category === 'giamtru' && T.rulesFor(y).caps[data.kind] === 0) return bad('amount', 'Năm ' + y + ' chưa được giảm trừ khoản ' + KINDS[data.kind].toLowerCase() + '.');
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
    if (!keepDate) f.date.value = today;
    editId = null;
    $('#edit-bar').classList.add('hidden');
    $('#income-more').open = false;
    suggest();
  }

  /** Câu báo khi vừa chạm một mốc (thay cho mail cảnh báo của bản cũ). */
  function milestoneText(before, after) {
    if (before.estimatedTax === 0 && after.estimatedTax > 0) return '🔴 Đã vượt mức giảm trừ: bắt đầu phát sinh thuế';
    const hit = MILESTONES.filter((m) => before.pct < m && after.pct >= m).pop();
    if (hit && hit < 100) return (hit >= 80 ? '🟠' : '🔵') + ' Đã dùng ' + hit + '% mức giảm trừ, còn ' + nice(after.remaining);
    const biz = [80, 100].filter((m) => before.businessPct < m && after.businessPct >= m).pop();
    if (biz) return biz === 100 ? '🔴 Doanh thu kinh doanh đã chạm ' + nice(after.businessThreshold) : '🟠 Doanh thu kinh doanh đã đạt 80% của ' + nice(after.businessThreshold);
    return '';
  }

  function submitIncome(e) {
    e.preventDefault();
    if (busy) return;
    const f = e.target;
    const data = readForm(f);
    if (!validate(f, data)) return;
    const wasEdit = editId;
    const y = Number(data.date.slice(0, 4));
    const before = summary(y, rowsOfYear(y).filter((r) => r.id !== wasEdit));
    const rec = cleanIncome(Object.assign({ id: wasEdit || uid() }, data));
    if (!rec) return toast('Khoản này chưa hợp lệ, kiểm tra lại số tiền và ngày.', true);
    if (wasEdit) store.incomes = store.incomes.map((x) => (x.id === wasEdit ? rec : x));
    else store.incomes.push(rec);
    persist(true);
    year = y;
    resetForm(!wasEdit);
    renderAll();
    const mile = milestoneText(before, summary(y));
    toast(mile || (wasEdit ? 'Đã cập nhật' : 'Đã lưu ' + nice(rec.amount)));
  }

  function startEdit(id) {
    const r = store.incomes.find((x) => x.id === id);
    if (!r || busy) return;
    const f = form();
    editId = id;
    f.amount.value = nf.format(r.amount);
    f.querySelector(`input[name=category][value="${r.category}"]`).checked = true;
    if (r.category === 'giamtru') f.querySelector(`input[name=kind][value="${r.kind}"]`).checked = true;
    f.content.value = r.content || '';
    f.date.value = r.date;
    f.withheld.value = r.withheld ? nf.format(r.withheld) : '';
    f.withheld.dataset.touched = '1';
    f.insurance.value = r.insurance ? nf.format(r.insurance) : '';
    $('#edit-bar').classList.remove('hidden');
    $('#income-more').open = true;
    suggest(); renderList();
    $('#form-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function deleteIncome(id) {
    const r = store.incomes.find((x) => x.id === id);
    if (!r || !confirm(`Xoá "${r.content}" – ${money(r.amount)}?`)) return;
    store.incomes = store.incomes.filter((x) => x.id !== id);
    if (editId === id) resetForm();
    persist(true); renderAll(); toast('Đã xoá');
  }

  /* ---------- Xuất file: CSV và sao lưu ---------- */
  /** Điện thoại: mở bảng Chia sẻ (lưu vào Tệp/iCloud/Zalo…). Máy tính: tải file xuống. Trả false nếu người dùng huỷ. */
  async function saveFile(name, text, mime) {
    const blob = new Blob([text], { type: mime });
    try {
      if (navigator.canShare && window.matchMedia('(pointer: coarse)').matches) {
        const file = [mime, 'text/plain'].map((t) => new File([blob], name, { type: t })).find((x) => navigator.canShare({ files: [x] }));
        if (file) { await navigator.share({ files: [file], title: name }); return true; }
      }
    } catch (e) { if (e && e.name === 'AbortError') return false; }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return true;
  }

  function csvText() {
    const rows = rowsOfYear(year).slice().sort((a, b) => a.date.localeCompare(b.date));
    const cell = (v) => {
      let s = String(v == null ? '' : v);
      if (/^[=+\-@]/.test(s)) s = "'" + s;   // chặn công thức khi mở bằng Excel
      return '"' + s.replace(/"/g, '""') + '"';
    };
    const head = ['Ngày', 'Nội dung', 'Loại', 'Số tiền', 'Bảo hiểm', 'Thuế đã trừ'];
    const lines = [head].concat(rows.map((r) => [viDate(r.date), r.content,
      r.category === 'giamtru' ? 'Giảm trừ - ' + KINDS[r.kind] : CATS[r.category], r.amount, r.insurance, r.withheld]));
    return '\uFEFF' + lines.map((l) => l.map(cell).join(',')).join('\r\n');
  }

  function backupText() {
    return JSON.stringify({ app: 'thue-tncn', v: 2, exportedAt: now().toISOString(), incomes: store.incomes, deps: store.deps }, null, 1);
  }
  async function doBackup() {
    if (busy || !store.incomes.length) return;
    busy = true;
    try {
      if (await saveFile('thue-tncn-sao-luu-' + isoDate(now()) + '.json', backupText(), 'application/json')) {
        store.lastBackup = isoDate(now()); store.dirty = 0;
        persist(false); renderSettings();
        toast('Đã xuất file sao lưu. Hãy cất file ở nơi an toàn.');
      }
    } finally { busy = false; }
  }
  /** Gộp file sao lưu vào dữ liệu trên máy (trùng id thì lấy theo file). Trả { added, updated } hoặc ném lỗi. */
  function restoreText(text, ask) {
    let obj;
    try { obj = JSON.parse(text); } catch (e) { throw new Error('File không đúng định dạng sao lưu.'); }
    if (!obj || obj.app !== 'thue-tncn' || !Array.isArray(obj.incomes)) throw new Error('Đây không phải file sao lưu của app này.');
    const inc = normalize({ incomes: obj.incomes, deps: obj.deps });
    if (!inc.incomes.length && !Object.keys(inc.deps).length) throw new Error('File sao lưu không có dữ liệu hợp lệ.');
    const have = {};
    store.incomes.forEach((r) => { have[r.id] = 1; });
    const added = inc.incomes.filter((r) => !have[r.id]).length;
    const updated = inc.incomes.length - added;
    const when = /^\d{4}-\d{2}-\d{2}/.test(obj.exportedAt || '') ? ' ngày ' + viDate(obj.exportedAt) : '';
    if (ask && !ask(`Khôi phục từ file sao lưu${when}: thêm ${added} khoản mới, cập nhật ${updated} khoản trùng. Các khoản khác trên máy được giữ nguyên. Tiếp tục?`)) return null;
    const map = {};
    store.incomes.concat(inc.incomes).forEach((r) => { map[r.id] = r; });
    store.incomes = Object.keys(map).map((k) => map[k]);
    store.deps = Object.assign({}, store.deps, inc.deps);
    persist(added + updated > 0);
    renderAll();
    return { added: added, updated: updated };
  }
  function onRestoreFile(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5e6) return toast('File quá lớn, không phải file sao lưu.', true);
    const fr = new FileReader();
    fr.onload = () => {
      try {
        const r = restoreText(String(fr.result), (m) => confirm(m));
        if (r) toast('Đã khôi phục: thêm ' + r.added + ', cập nhật ' + r.updated + ' khoản.');
      } catch (err) { toast(err.message, true); }
    };
    fr.onerror = () => toast('Không đọc được file.', true);
    fr.readAsText(file);
  }
  function wipe() {
    if (!confirm('Xoá TOÀN BỘ dữ liệu thuế trên máy này?' + (store.dirty ? '\n\nBạn có ' + store.dirty + ' thay đổi CHƯA sao lưu.' : '') + '\n\nKhông thể hoàn tác.')) return;
    store = normalize(null);
    persist(false); resetForm(); renderAll();
    toast('Đã xoá toàn bộ dữ liệu trên máy này.');
  }

  /* ---------- Người phụ thuộc ---------- */
  function setDeps(n, months) {
    const d = depsFor(year);
    store.deps[year] = { n: Math.min(MAX_DEPS, Math.max(0, n == null ? d.n : n)), months: Math.min(12, Math.max(1, Math.floor(months == null ? d.months : months) || 12)) };
    if (store.deps[year].n === 0) store.deps[year].months = 12;
    persist(true); renderAll();
  }

  /* ---------- Sang ngày / sang năm mới ---------- */
  function tick() {
    const n = now(), t = isoDate(n), y = n.getFullYear();
    if (t !== today) {
      const f = form();
      if (!editId && f.date.value === today && !f.amount.value) f.date.value = t;
      today = t;
      suggest();
    }
    if (y !== curYear) {
      const old = curYear;
      if (year === old) year = y;     // đang xem năm hiện tại → tự nhảy sang năm mới
      curYear = y;
      renderAll();
      if (y > old) toast('Chào năm ' + y + '! Số liệu ' + old + ' vẫn còn, chọn năm ở góc trên để xem.');
    }
  }

  function setHidden(on) {
    document.body.classList.toggle('hide-money', on);
    const b = $('#btn-eye');
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', on ? 'Hiện số tiền' : 'Ẩn số tiền');
    write(LS.hide, on);
  }

  /* ---------- Khởi động ---------- */
  function init() {
    const f = form();
    f.date.value = today;
    f.date.min = T.MIN_YEAR + '-01-01';

    window.addEventListener('hashchange', route);
    $('#year-select').addEventListener('change', (e) => { year = Number(e.target.value); renderAll(); });
    $('#btn-eye').addEventListener('click', () => setHidden(!document.body.classList.contains('hide-money')));
    $('#btn-prev-year').addEventListener('click', () => { year = curYear - 1; renderAll(); $('#sum-card').scrollIntoView({ behavior: 'smooth', block: 'start' }); });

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
      const v = T.parseMoney(el.value);
      if (v > 0) el.value = nf.format(v);
    }));
    $('#btn-cancel-edit').addEventListener('click', () => { resetForm(); renderList(); });

    const list = $('#income-list');
    list.addEventListener('click', (e) => {
      const del = e.target.closest('[data-del]');
      if (del) return deleteIncome(del.dataset.del);
      const it = e.target.closest('[data-edit]');
      if (it) startEdit(it.dataset.edit);
    });
    list.addEventListener('keydown', (e) => {
      const it = e.target.closest('[data-edit]');
      if (it && e.target === it && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); startEdit(it.dataset.edit); }
    });
    $('#btn-csv').addEventListener('click', () => saveFile('thue-tncn-' + year + '.csv', csvText(), 'text/csv'));

    $('#dep-minus').addEventListener('click', () => setDeps(depsFor(year).n - 1));
    $('#dep-plus').addEventListener('click', () => setDeps(depsFor(year).n + 1));
    $('#dep-months').addEventListener('change', (e) => setDeps(null, Number(e.target.value)));
    $('#btn-backup').addEventListener('click', doBackup);
    $('#btn-restore').addEventListener('click', () => $('#restore-file').click());
    $('#restore-file').addEventListener('change', onRestoreFile);
    $('#btn-wipe').addEventListener('click', wipe);

    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
    window.addEventListener('focus', tick);
    window.addEventListener('pageshow', tick);
    setInterval(tick, 60000);
    // xin trình duyệt giữ dữ liệu lâu dài (không tự xoá khi máy thiếu chỗ)
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* bỏ qua */ }

    setHidden(read(LS.hide) === true);
    renderGuide(); route(); renderAll();
  }

  // Cho assets/chat.js và bộ test dùng
  window.ThuKy = {
    year: () => year, curYear: () => curYear, deps: () => depsFor(curYear).n, now: now, money: money, nice: nice, esc: esc,
    openGuide: (id) => { location.hash = '#camnang' + (id ? ':' + id : ''); },
  };
  window.__app = { csvText: csvText, backupText: backupText, restoreText: restoreText, tick: tick, summary: () => summary(year) };
  init();
})();

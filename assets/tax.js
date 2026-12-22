/* Quy định & công thức thuế TNCN theo TỪNG NĂM (kỳ tính thuế = năm dương lịch).
 * Đây là nơi DUY NHẤT chứa con số của luật. Đổi luật → sửa RULES ở đây, rồi sửa assets/kb.js và CLAUDE.md mục 5.
 * Mọi phép tính dùng số nguyên (đồng, phần trăm nguyên) để không sai số do số thập phân. */
(function (root) {
  'use strict';
  const INF = Infinity;

  const RULES = [
    { // Kỳ tính thuế 2020–2025
      from: 2020, to: 2025,
      basis: 'NQ 954/2020/UBTVQH14 (giảm trừ 11 tr và 4,4 tr/tháng); Luật Thuế TNCN 04/2007/QH12 Điều 22 (biểu 7 bậc); TT 40/2021/TT-BTC (kinh doanh)',
      personalMonthly: 11000000, dependentMonthly: 4400000,
      brackets: [[5e6, 5], [10e6, 10], [18e6, 15], [32e6, 20], [52e6, 25], [80e6, 30], [INF, 35]], // [mức trên theo tháng, %]
      caps: { tuthien: INF, yte: 0, giaoduc: 0, huutri: 12000000 }, // giảm trừ khác: mức tối đa/năm (0 = chưa được trừ)
      business: { threshold: 100e6, onExcess: false, ratePct: 2 }, // doanh thu > 100 tr: 2% trên toàn bộ doanh thu (dịch vụ)
      casualNoSettleMonthly: 10e6,
    },
    { // Kỳ tính thuế 2026 trở đi
      from: 2026, to: 9999,
      basis: 'Luật Thuế TNCN 109/2025/QH15 (biểu 5 bậc) và NQ 110/2025/UBTVQH15 (giảm trừ 15,5 tr và 6,2 tr/tháng); NĐ 253/2026/NĐ-CP; NĐ 68/2026, sửa bởi NĐ 141/2026, và NĐ 398/2026 (kinh doanh)',
      personalMonthly: 15500000, dependentMonthly: 6200000,
      brackets: [[10e6, 5], [30e6, 10], [60e6, 20], [100e6, 30], [INF, 35]],
      caps: { tuthien: INF, yte: 23000000, giaoduc: 24000000, huutri: 36000000 },
      // 2% phần doanh thu vượt 1 tỷ (dịch vụ); trên 3 tỷ luật buộc tính theo thu nhập → app không ước tính;
      // cut: giảm 30% số thuế TNCN từ kinh doanh của kỳ 2026, 2027 khi doanh thu ≤ 10 tỷ (NĐ 398/2026/NĐ-CP, Điều 2)
      business: { threshold: 1e9, onExcess: true, ratePct: 2, incomeFrom: 3e9, cut: { 2026: 30, 2027: 30 } },
      casualNoSettleMonthly: 15e6,
    },
  ];
  const MIN_YEAR = RULES[0].from;
  const CASUAL = { before: 2000000, after: 5000000, switchDate: '2026-07-01', ratePct: 10 }; // khấu trừ 10% thù lao vãng lai

  function rulesFor(year) {
    year = Number(year);
    for (let i = 0; i < RULES.length; i++) if (year >= RULES[i].from && year <= RULES[i].to) return RULES[i];
    return year < MIN_YEAR ? RULES[0] : RULES[RULES.length - 1];
  }

  /** Chi tiết từng bậc. months = 1 (tính theo tháng) hoặc 12 (quyết toán năm = biểu tháng × 12). */
  function tiers(taxable, brackets, months) {
    months = months || 1;
    const out = [];
    let prev = 0;
    for (let i = 0; i < brackets.length; i++) {
      const top = brackets[i][0] * months, pct = brackets[i][1];
      if (taxable <= prev) break;
      const part = Math.min(taxable, top) - prev;
      out.push({ step: i + 1, from: prev, to: top, pct: pct, part: part, tax100: part * pct }); // tax100 = thuế × 100 (số nguyên)
      prev = top;
    }
    return out;
  }

  function progressive(taxable, brackets, months) {
    const sum100 = tiers(Math.max(0, Math.round(taxable)), brackets, months).reduce(function (a, t) { return a + t.tax100; }, 0);
    return Math.round(sum100 / 100);
  }

  const int = function (v) { return Math.max(0, Math.round(Number(v) || 0)); };

  /** Tổng hợp 1 năm. opts = { year, deps (số người phụ thuộc), depMonths (số tháng tính cho mỗi người, mặc định 12) } */
  function calcTax(rows, opts) {
    opts = typeof opts === 'object' && opts ? opts : { deps: opts };
    const year = Number(opts.year) || new Date().getFullYear();
    const R = rulesFor(year);
    const deps = Math.min(20, Math.floor(int(opts.deps)));
    const depMonths = opts.depMonths == null ? 12 : Math.min(12, Math.max(1, Math.floor(int(opts.depMonths))));
    let wage = 0, casual = 0, insurance = 0, withheld = 0, business = 0, exempt = 0;
    const other = { tuthien: 0, yte: 0, giaoduc: 0, huutri: 0 };
    rows.forEach(function (r) {
      const a = int(r.amount);
      if (r.category === 'luong' || r.category === 'vanglai') {
        wage += a;
        if (r.category === 'vanglai') casual += a;
        insurance += int(r.insurance);
        withheld += int(r.withheld);
      } else if (r.category === 'kinhdoanh') business += a;
      else if (r.category === 'giamtru') other[Object.prototype.hasOwnProperty.call(other, r.kind) ? r.kind : 'tuthien'] += a;
      else exempt += a;
    });
    let otherDeduction = 0, otherRaw = 0;
    const otherAllowed = {};
    Object.keys(other).forEach(function (k) {
      otherRaw += other[k];
      otherAllowed[k] = Math.min(other[k], R.caps[k]);
      otherDeduction += otherAllowed[k];
    });
    const personal = R.personalMonthly * 12;                      // bản thân: luôn đủ 12 tháng khi quyết toán
    const dependentDeduction = deps * depMonths * R.dependentMonthly;
    const familyDeduction = personal + dependentDeduction;
    const deduction = familyDeduction + otherDeduction;
    const net = Math.max(0, wage - insurance);
    const taxable = Math.max(0, net - deduction);
    const taxTiers = tiers(taxable, R.brackets, 12);
    const estimatedTax = progressive(taxable, R.brackets, 12);
    const B = R.business;
    const byIncome = !!B.incomeFrom && business > B.incomeFrom;
    const cut = (B.cut && B.cut[year]) || 0;                       // % thuế kinh doanh được giảm trong năm đó
    const bizBase = byIncome ? 0 : business > B.threshold ? (B.onExcess ? business - B.threshold : business) : 0;
    return {
      year: year, deps: deps, depMonths: depMonths,
      wage: wage, casual: casual, insurance: insurance, net: net,
      personal: personal, dependentDeduction: dependentDeduction, familyDeduction: familyDeduction,
      other: other, otherAllowed: otherAllowed, otherDeduction: otherDeduction, otherRaw: otherRaw, deduction: deduction,
      taxable: taxable, tiers: taxTiers, estimatedTax: estimatedTax, withheld: withheld, balance: estimatedTax - withheld,
      pct: (net / deduction) * 100, remaining: Math.max(0, deduction - net),
      business: business, businessThreshold: B.threshold, businessPct: (business / B.threshold) * 100,
      businessRemaining: Math.max(0, B.threshold - business), businessOnExcess: B.onExcess, businessRatePct: B.ratePct,
      businessTax: Math.round(bizBase * B.ratePct * (100 - cut) / 10000), businessCutPct: cut,
      businessByIncome: byIncome, businessIncomeFrom: B.incomeFrom || 0,
      exempt: exempt, count: rows.length,
    };
  }

  function casualThreshold(dateIso) { return String(dateIso || '') >= CASUAL.switchDate ? CASUAL.after : CASUAL.before; }

  /** Thuế tạm khấu trừ của 1 tháng lương (HĐ từ 3 tháng): trả cả các bước để giải thích. */
  function monthlyWageTax(amount, insurance, deps, year) {
    const R = rulesFor(year);
    amount = int(amount); insurance = int(insurance); deps = Math.floor(int(deps));
    const family = R.personalMonthly + deps * R.dependentMonthly;
    const taxable = Math.max(0, amount - insurance - family);
    return { year: Number(year), amount: amount, insurance: insurance, deps: deps, personal: R.personalMonthly,
      dependent: deps * R.dependentMonthly, taxable: taxable, tiers: tiers(taxable, R.brackets, 1), tax: progressive(taxable, R.brackets, 1) };
  }

  /** Gợi ý số thuế nơi chi trả đã khấu trừ cho 1 khoản (theo ngày nhận). */
  function suggestWithheld(category, amount, insurance, deps, dateIso) {
    amount = int(amount);
    const year = Number(String(dateIso || '').slice(0, 4)) || new Date().getFullYear();
    if (category === 'vanglai') {
      const thr = casualThreshold(dateIso);
      return { threshold: thr, value: amount >= thr ? Math.round(amount * CASUAL.ratePct / 100) : 0 };
    }
    if (category === 'luong') return { value: monthlyWageTax(amount, insurance, deps, year).tax };
    return { value: 0 };
  }

  /** Tình trạng quyết toán (ước tính). ongoing = năm chưa kết thúc: mới tính trên thu nhập đã nhập. */
  function settlement(s, year, ongoing) {
    const R = rulesFor(year);
    const due = 'cuối tháng 4/' + (Number(year) + 1);
    const pre = ongoing ? 'Tạm tính tới nay: ' : '';
    const cap = function (t) { return pre ? pre + t : t.charAt(0).toUpperCase() + t.slice(1); };
    const A = s.otherAllowed || {};
    const self = (A.tuthien || 0) + (A.yte || 0) + (A.giaoduc || 0) > 0   // NĐ 253/2026 Điều 51 khoản 3
      ? ' Khoản từ thiện, y tế, học phí chỉ được trừ khi bạn tự quyết toán.' : '';
    if (s.count === 0) return { level: '', text: 'Chưa có dữ liệu năm ' + year + '.' };
    if (s.balance > 0) {
      const casualFree = s.wage > s.casual && s.casual > 0 && s.casual <= R.casualNoSettleMonthly * 12;
      return {
        level: 'due',
        text: cap('ước tính phải nộp thêm khi quyết toán, hạn ' + due + '.') +
          (casualFree ? ' Nếu toàn bộ vãng lai (bình quân ≤ ' + (R.casualNoSettleMonthly / 1e6) + ' tr/tháng) đã bị trừ 10% thì không phải quyết toán phần vãng lai đó.' : '') + self,
      };
    }
    if (s.balance < 0) {
      return {
        level: 'refund',
        text: cap('đã bị trừ nhiều hơn số thuế cả năm. ') +
          (ongoing ? 'Nếu tới cuối năm vẫn vậy, làm' : 'Làm') + ' quyết toán (hạn ' + due + ') để được hoàn. Không làm cũng không bị phạt.' + self,
      };
    }
    return { level: 'ok', text: cap(s.taxable > 0 ? 'số thuế đã bị trừ khớp số phải nộp.' : 'chưa phát sinh thuế phải nộp.') + self };
  }

  /** "12.500.000" | "12.5tr" | "12,5 triệu" | "500k" | "1.2 tỷ" | "30" (= 30 triệu) → số đồng. Trả NaN nếu sai. */
  function parseMoney(raw) {
    const s = String(raw == null ? '' : raw).toLowerCase().replace(/\s|đ|vnd|vnđ/g, '');
    if (!s) return 0;
    const m = /^(\d[\d.,]*)(tỷ|ty|tỉ|ti|b|triệu|trieu|tr|m|nghìn|nghin|ngàn|ngan|k)?$/.exec(s);
    if (!m) return NaN;
    let num = m[1];
    const unit = m[2];
    if (unit) {
      if ((num.match(/[.,]/g) || []).length > 1) num = num.replace(/[.,]/g, '');
      const v = parseFloat(num.replace(',', '.'));
      const mult = /^(tỷ|ty|tỉ|ti|b)$/.test(unit) ? 1e9 : /^(k|nghìn|nghin|ngàn|ngan)$/.test(unit) ? 1e3 : 1e6;
      return Math.round(v * mult);
    }
    // Không có đơn vị: "12.5" / "12,5" (1 dấu, ≤2 số lẻ) và số nhỏ hơn 1.000 ("30") hiểu là TRIỆU cho tiện gõ.
    // Ô nhập luôn hiện lại số đầy đủ ("= 30.000.000 đ") để người dùng thấy đúng số sẽ lưu.
    if (/^\d{1,3}[.,]\d{1,2}$/.test(num)) return Math.round(parseFloat(num.replace(',', '.')) * 1e6);
    const n = Number(num.replace(/[.,]/g, ''));
    return /^\d{1,3}$/.test(num) ? n * 1e6 : n;
  }

  root.TaxVN = {
    RULES: RULES, MIN_YEAR: MIN_YEAR, CASUAL: CASUAL, rulesFor: rulesFor, tiers: tiers, progressive: progressive,
    calcTax: calcTax, casualThreshold: casualThreshold, monthlyWageTax: monthlyWageTax, suggestWithheld: suggestWithheld,
    settlement: settlement, parseMoney: parseMoney,
  };
})(typeof window !== 'undefined' ? window : this);

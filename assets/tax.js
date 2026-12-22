/* Quy định & công thức thuế TNCN – kỳ tính thuế 2026.
 * PHẢI giữ giống khối TAX + calcTax_ trong apps-script/Code.gs (tests/run.html tự so sánh 2 bên).
 * Căn cứ: Luật Thuế TNCN 109/2025/QH15 (Điều 9 biểu 5 bậc), NQ 110/2025/UBTVQH15 (giảm trừ gia cảnh),
 * NĐ 253/2026/NĐ-CP (Điều 46 bảo hiểm, Điều 49 giảm trừ khác, Điều 50 khấu trừ, Điều 51 quyết toán),
 * NĐ 68/2026 sửa đổi bởi NĐ 141/2026 (ngưỡng doanh thu kinh doanh 1 tỷ/năm). */
(function (root) {
  'use strict';
  const TAX = {
    personal: 15500000 * 12,   // 186 tr/năm  – NQ 110/2025/UBTVQH15
    dependent: 6200000 * 12,   // 74,4 tr/năm mỗi người phụ thuộc
    brackets: [[120e6, 0.05], [360e6, 0.10], [720e6, 0.20], [1200e6, 0.30], [Infinity, 0.35]],       // theo năm
    monthlyBrackets: [[10e6, 0.05], [30e6, 0.10], [60e6, 0.20], [100e6, 0.30], [Infinity, 0.35]],    // theo tháng
    businessThreshold: 1e9,    // doanh thu ≤ 1 tỷ/năm không nộp thuế – NĐ 141/2026
    businessRate: 0.02,        // phần doanh thu vượt 1 tỷ × 2% (tỷ lệ ngành dịch vụ)
    casualThresholdOld: 2e6,   // khấu trừ 10% vãng lai trước 01/7/2026
    casualThresholdNew: 5e6,   // từ 01/7/2026 – NĐ 253/2026 Điều 50 khoản 2
    casualSwitchDate: '2026-07-01',
    casualNoSettleMonthly: 15e6, // vãng lai bình quân ≤ 15 tr/tháng đã trừ 10% → không phải quyết toán phần này (Điều 51)
    // Giảm trừ khác (NĐ 253/2026 Điều 46, 49) – mức tối đa mỗi năm
    deductionCaps: { tuthien: Infinity, yte: 23e6, giaoduc: 24e6, huutri: 36e6 },
  };

  function progressive(taxable, brackets) {
    let tax = 0, prev = 0;
    for (let i = 0; i < brackets.length; i++) {
      const cap = brackets[i][0], rate = brackets[i][1];
      if (taxable <= prev) break;
      tax += (Math.min(taxable, cap) - prev) * rate;
      prev = cap;
    }
    return Math.round(tax);
  }

  function calcTax(rows, deps) {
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
    const estimatedTax = progressive(taxable, TAX.brackets);
    return {
      deps: deps, wage: wage, casual: casual, insurance: insurance, net: net,
      familyDeduction: familyDeduction, otherDeduction: otherDeduction, otherRaw: otherRaw, deduction: deduction,
      taxable: taxable, estimatedTax: estimatedTax, withheld: withheld, balance: estimatedTax - withheld,
      pct: (net / deduction) * 100, remaining: Math.max(0, deduction - net),
      business: business, businessPct: (business / TAX.businessThreshold) * 100,
      businessRemaining: Math.max(0, TAX.businessThreshold - business),
      businessTax: Math.round(Math.max(0, business - TAX.businessThreshold) * TAX.businessRate),
      exempt: exempt, count: rows.length,
    };
  }

  /** Gợi ý số thuế nơi chi trả đã khấu trừ cho 1 khoản. */
  function suggestWithheld(category, amount, insurance, deps, dateIso) {
    amount = Number(amount) || 0;
    if (category === 'vanglai') {
      const thr = (dateIso || '') >= TAX.casualSwitchDate ? TAX.casualThresholdNew : TAX.casualThresholdOld;
      return { threshold: thr, value: amount >= thr ? Math.round(amount * 0.1) : 0 };
    }
    if (category === 'luong') {
      const t = Math.max(0, amount - (Number(insurance) || 0) - TAX.personal / 12 - (Number(deps) || 0) * TAX.dependent / 12);
      return { value: progressive(t, TAX.monthlyBrackets) };
    }
    return { value: 0 };
  }

  /** Tình trạng quyết toán cuối năm (ước tính, NĐ 253/2026 Điều 51).
   *  ongoing = năm chưa kết thúc: số liệu mới tính trên thu nhập đã nhập, các tháng sau còn thay đổi. */
  function settlement(s, year, ongoing) {
    const due = 'cuối tháng 4/' + (Number(year) + 1);
    const pre = ongoing ? 'Tạm tính tới nay: ' : '';
    const cap = (t) => (pre ? pre + t : t.charAt(0).toUpperCase() + t.slice(1));
    if (s.count === 0) return { level: '', text: 'Chưa có dữ liệu năm ' + year + '.' };
    if (s.balance > 0) {
      const casualFree = s.wage > s.casual && s.casual > 0 && s.casual <= TAX.casualNoSettleMonthly * 12;
      return {
        level: 'due',
        text: cap('ước tính phải nộp thêm khi quyết toán, hạn ' + due + '.') +
          (casualFree ? ' Nếu toàn bộ vãng lai (bình quân ≤ 15 tr/tháng) đã bị trừ 10% thì không phải quyết toán phần vãng lai đó.' : ''),
      };
    }
    if (s.balance < 0) {
      return {
        level: 'refund',
        text: cap('đã bị trừ nhiều hơn số thuế cả năm. ') +
          (ongoing ? 'Nếu tới cuối năm vẫn vậy, làm' : 'Làm') + ' quyết toán (hạn ' + due + ') để được hoàn. Không làm cũng không bị phạt.',
      };
    }
    return { level: 'ok', text: cap(s.taxable > 0 ? 'số thuế đã bị trừ khớp số phải nộp.' : 'chưa phát sinh thuế phải nộp.') };
  }

  /** "12.500.000" | "12.5tr" | "12,5 triệu" | "500k" | "1.2 tỷ" → số đồng. Trả NaN nếu sai. */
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
    // không có đơn vị: "12.500.000", "12,500,000" hay "12500000" → bỏ dấu phân cách
    // riêng dạng "12.5" / "12,5" (1 dấu, ≤2 số lẻ) hiểu là triệu cho tiện gõ
    if (/^\d{1,3}[.,]\d{1,2}$/.test(num)) return Math.round(parseFloat(num.replace(',', '.')) * 1e6);
    return Number(num.replace(/[.,]/g, ''));
  }

  root.TaxVN = { TAX: TAX, progressive: progressive, calcTax: calcTax, suggestWithheld: suggestWithheld, settlement: settlement, parseMoney: parseMoney };
})(typeof window !== 'undefined' ? window : this);

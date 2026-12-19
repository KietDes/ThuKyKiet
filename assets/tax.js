/* Quy định & công thức thuế TNCN – kỳ tính thuế 2026.
 * PHẢI giữ giống khối TAX + calcTax_ trong apps-script/Code.gs (tests/run.html tự so sánh 2 bên). */
(function (root) {
  'use strict';
  const TAX = {
    personal: 15500000 * 12,   // 186 tr/năm  – NQ 110/2025/UBTVQH15
    dependent: 6200000 * 12,   // 74,4 tr/năm mỗi người phụ thuộc
    brackets: [[120e6, 0.05], [360e6, 0.10], [720e6, 0.20], [1200e6, 0.30], [Infinity, 0.35]],       // theo năm
    monthlyBrackets: [[10e6, 0.05], [30e6, 0.10], [60e6, 0.20], [100e6, 0.30], [Infinity, 0.35]],    // theo tháng
    businessThreshold: 1e9,    // NĐ 141/2026
    casualThresholdOld: 2e6,   // khấu trừ 10% vãng lai trước 01/7/2026
    casualThresholdNew: 5e6,   // từ 01/7/2026 – NĐ 253/2026
    casualSwitchDate: '2026-07-01',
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
    deps = Math.max(0, Number(deps) || 0);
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
    const estimatedTax = progressive(taxable, TAX.brackets);
    return {
      deps: deps, wage: wage, insurance: insurance, net: net, deduction: deduction, taxable: taxable,
      estimatedTax: estimatedTax, withheld: withheld, balance: estimatedTax - withheld,
      pct: (net / deduction) * 100, remaining: Math.max(0, deduction - net),
      business: business, businessPct: (business / TAX.businessThreshold) * 100,
      businessRemaining: Math.max(0, TAX.businessThreshold - business), exempt: exempt, count: rows.length,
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

  root.TaxVN = { TAX: TAX, progressive: progressive, calcTax: calcTax, suggestWithheld: suggestWithheld, parseMoney: parseMoney };
})(typeof window !== 'undefined' ? window : this);

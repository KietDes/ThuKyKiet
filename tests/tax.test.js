/* Test công thức thuế (assets/tax.js): đúng luật từng năm, đúng tới từng đồng. */
async function runTaxTests() {
  const T = window.TaxVN;
  const R25 = T.rulesFor(2025), R26 = T.rulesFor(2026);

  h('Quy định theo năm');
  eq([R25.personalMonthly, R25.dependentMonthly], [11e6, 4.4e6], '2020–2025: giảm trừ 11 tr và 4,4 tr/tháng (NQ 954/2020)');
  eq([R26.personalMonthly, R26.dependentMonthly], [15.5e6, 6.2e6], 'Từ 2026: giảm trừ 15,5 tr và 6,2 tr/tháng (NQ 110/2025)');
  eq(R25.brackets.map((b) => b[1]), [5, 10, 15, 20, 25, 30, 35], '2020–2025: biểu 7 bậc');
  eq(R25.brackets.map((b) => b[0]).slice(0, 6), [5e6, 10e6, 18e6, 32e6, 52e6, 80e6], '2020–2025: mốc 5/10/18/32/52/80 tr');
  eq(R26.brackets.map((b) => b[1]), [5, 10, 20, 30, 35], 'Từ 2026: biểu 5 bậc');
  eq(R26.brackets.map((b) => b[0]).slice(0, 4), [10e6, 30e6, 60e6, 100e6], 'Từ 2026: mốc 10/30/60/100 tr');
  ok(T.rulesFor(2020) === R25 && T.rulesFor(2025) === R25 && T.rulesFor(2026) === R26 && T.rulesFor(2040) === R26, 'Chọn đúng bộ quy định theo năm (ranh giới 2025/2026)');
  eq([T.casualThreshold('2026-06-30'), T.casualThreshold('2026-07-01'), T.casualThreshold('2025-03-01')], [2e6, 5e6, 2e6], 'Ngưỡng khấu trừ vãng lai: 2 tr trước 01/7/2026, 5 tr từ 01/7/2026');

  h('Biểu lũy tiến từ 2026 (theo tháng)');
  [[0, 0], [10e6, 500000], [11.35e6, 635000], [30e6, 2500000], [60e6, 8500000], [100e6, 20500000], [150e6, 38000000]]
    .forEach(([t, x]) => eq(T.progressive(t, R26.brackets, 1), x, 'Thu nhập tính thuế ' + t / 1e6 + ' tr → ' + x.toLocaleString('vi-VN') + ' đ'));
  eq(T.progressive(12 * 40e6, R26.brackets, 12), 12 * T.progressive(40e6, R26.brackets, 1), 'Biểu năm = biểu tháng × 12');

  h('Biểu lũy tiến 2020–2025 (theo tháng)');
  [[5e6, 250000], [10e6, 750000], [18e6, 1950000], [32e6, 4750000], [52e6, 9750000], [80e6, 18150000], [100e6, 25150000]]
    .forEach(([t, x]) => eq(T.progressive(t, R25.brackets, 1), x, 'Thu nhập tính thuế ' + t / 1e6 + ' tr → ' + x.toLocaleString('vi-VN') + ' đ'));

  h('Chính xác tới từng đồng');
  eq(T.progressive(123456789, R26.brackets, 12), 6345679, '123.456.789 đ/năm → 6.000.000 + 345.678,9 → làm tròn 6.345.679 đ');
  eq(T.progressive(1, R26.brackets, 12), 0, '1 đ → 0 đ');
  const big = (taxable, brackets, months) => {   // cách tính độc lập bằng số nguyên lớn
    let sum = 0n, prev = 0n; const t = BigInt(taxable);
    for (const [cap, pct] of brackets) {
      const top = cap === Infinity ? t + 1n : BigInt(cap) * BigInt(months);
      if (t <= prev) break;
      sum += ((t < top ? t : top) - prev) * BigInt(pct);
      prev = top;
    }
    return Number((sum + 50n) / 100n);
  };
  let bad = '';
  for (let i = 0; i < 2000 && !bad; i++) {
    const R = i % 2 ? R25 : R26, months = i % 3 ? 12 : 1;
    const t = Math.floor(Math.random() * (i % 5 ? 3e9 : 4e7));
    const a = T.progressive(t, R.brackets, months), b = big(t, R.brackets, months);
    if (a !== b) bad = t + ' đ: app ' + a + ' ≠ đối chiếu ' + b;
  }
  ok(!bad, '2.000 số ngẫu nhiên (cả 2 biểu, tháng và năm): khớp cách tính đối chiếu độc lập', bad);
  const tr = T.tiers(11350000, R26.brackets, 1);
  eq(tr.map((x) => [x.step, x.part, x.pct, x.tax100 / 100]), [[1, 10e6, 5, 500000], [2, 1350000, 10, 135000]], 'Tách bậc: 10 tr × 5% + 1,35 tr × 10%');

  h('Tổng hợp năm 2026');
  const rows = [{ category: 'luong', amount: 200e6, insurance: 14e6 }, { category: 'vanglai', amount: 20e6, withheld: 2e6 },
    { category: 'kinhdoanh', amount: 300e6 }, { category: 'mienthue', amount: 50e6 }];
  const s = T.calcTax(rows, { year: 2026 });
  eq([s.wage, s.net, s.deduction, s.taxable, s.estimatedTax, s.withheld, s.balance], [220e6, 206e6, 186e6, 20e6, 1e6, 2e6, -1e6], 'Lương + vãng lai − BH − 186 tr → thuế 1 tr, đã trừ 2 tr → được hoàn 1 tr');
  eq([s.business, s.businessTax, s.exempt], [300e6, 0, 50e6], 'Kinh doanh 300 tr (dưới 1 tỷ) không thuế; khoản không chịu thuế tách riêng');
  eq(T.calcTax([{ category: 'kinhdoanh', amount: 100e6, withheld: 5e6 }], { year: 2026 }).withheld, 0, 'Thuế ghi ở khoản kinh doanh không bù vào thuế lương');
  eq(T.calcTax([{ category: 'kinhdoanh', amount: 1e9 }], { year: 2026 }).businessTax, 0, 'Doanh thu đúng 1 tỷ → không thuế');
  eq(T.calcTax([{ category: 'kinhdoanh', amount: 1.5e9 }], { year: 2026 }).businessTax, 7e6, 'Doanh thu 1,5 tỷ năm 2026 → 2% × 500 tr vượt = 10 tr, giảm 30% (NĐ 398/2026) còn 7 tr');
  eq([2027, 2028].map((y) => T.calcTax([{ category: 'kinhdoanh', amount: 1.5e9 }], { year: y }).businessTax), [7e6, 10e6], 'Giảm 30% chỉ cho năm 2026 và 2027; năm 2028 trở lại 10 tr');
  const huge = T.calcTax([{ category: 'kinhdoanh', amount: 4e9 }], { year: 2026 });
  eq([huge.businessByIncome, huge.businessTax], [true, 0], 'Doanh thu trên 3 tỷ (luật buộc tính theo thu nhập) → app không ước tính, không đưa số sai');
  eq(T.calcTax([{ category: 'kinhdoanh', amount: 3e9 }], { year: 2026 }).businessTax, 28e6, 'Doanh thu đúng 3 tỷ → 2% × 2 tỷ vượt = 40 tr, giảm 30% còn 28 tr');
  eq(T.calcTax([{ category: 'luong', amount: 300e6 }], { year: 2026, deps: 2 }).familyDeduction, 186e6 + 2 * 74.4e6, '2 người phụ thuộc đủ năm: 186 + 2 × 74,4 tr');
  eq(T.calcTax([{ category: 'luong', amount: 300e6 }], { year: 2026, deps: 1, depMonths: 6 }).familyDeduction, 186e6 + 37.2e6, '1 người phụ thuộc đăng ký 6 tháng: 186 + 6 × 6,2 tr');
  eq(T.calcTax([], { year: 2026, deps: 99 }).deps, 20, 'Người phụ thuộc tối đa 20');

  h('Cùng số liệu nhưng năm 2025 (luật cũ)');
  const o = T.calcTax(rows, { year: 2025 });
  eq([o.deduction, o.taxable, o.estimatedTax], [132e6, 74e6, 4.4e6], 'Giảm trừ 132 tr → tính thuế 74 tr → 60 tr × 5% + 14 tr × 10% = 4,4 tr');
  eq(o.businessTax, 6e6, 'Kinh doanh 300 tr (trên 100 tr): 2% toàn bộ doanh thu = 6 tr');
  eq(T.calcTax([{ category: 'kinhdoanh', amount: 100e6 }], { year: 2025 }).businessTax, 0, 'Doanh thu đúng 100 tr → không thuế');

  h('Giảm trừ khác');
  const g = T.calcTax([{ category: 'luong', amount: 300e6 },
    { category: 'giamtru', kind: 'yte', amount: 30e6 }, { category: 'giamtru', kind: 'giaoduc', amount: 10e6 },
    { category: 'giamtru', kind: 'huutri', amount: 50e6 }, { category: 'giamtru', kind: 'tuthien', amount: 5e6 }], { year: 2026 });
  eq(g.otherDeduction, 23e6 + 10e6 + 36e6 + 5e6, '2026: y tế ≤ 23 tr, học phí ≤ 24 tr, hưu trí ≤ 36 tr, từ thiện không giới hạn');
  eq([g.otherRaw, g.deduction, g.taxable], [95e6, 260e6, 40e6], 'Ghi nhận số đã nhập (95 tr), chỉ trừ 74 tr');
  const g25 = T.calcTax([{ category: 'luong', amount: 300e6 }, { category: 'giamtru', kind: 'yte', amount: 30e6 },
    { category: 'giamtru', kind: 'huutri', amount: 50e6 }], { year: 2025 });
  eq(g25.otherDeduction, 12e6, '2025: y tế chưa được trừ; hưu trí tự nguyện tối đa 12 tr/năm');
  eq(T.calcTax([{ category: 'giamtru', kind: 'zzz', amount: 1e6 }], { year: 2026 }).otherDeduction, 1e6, 'Loại giảm trừ lạ → tính như từ thiện');
  eq(T.calcTax([{ category: 'giamtru', amount: 9e6 }], { year: 2026 }).wage, 0, 'Khoản giảm trừ không cộng vào thu nhập');

  h('Gợi ý thuế tạm khấu trừ');
  eq(T.suggestWithheld('luong', 30e6, 3.15e6, 0, '2026-12-01').value, 635000, '2026: lương 30 tr, BH 3,15 tr → 635.000');
  eq(T.suggestWithheld('luong', 30e6, 3.15e6, 1, '2026-12-01').value, 257500, '2026: có 1 người phụ thuộc → 5,15 tr × 5% = 257.500');
  eq(T.suggestWithheld('luong', 30e6, 3.15e6, 0, '2025-06-15').value, 1627500, '2025: 30 − 3,15 − 11 = 15,85 tr → 250 + 500 + 877,5 nghìn = 1.627.500');
  eq(T.suggestWithheld('vanglai', 4e6, 0, 0, '2026-06-30').value, 400000, 'Vãng lai 4 tr trước 01/7/2026 → trừ 10%');
  eq(T.suggestWithheld('vanglai', 4e6, 0, 0, '2026-07-01').value, 0, 'Vãng lai 4 tr từ 01/7/2026 → không trừ');
  eq(T.suggestWithheld('vanglai', 5e6, 0, 0, '2026-12-01').value, 500000, 'Vãng lai đúng 5 tr → trừ 500.000');
  eq(T.suggestWithheld('kinhdoanh', 50e6, 0, 0, '2026-12-01').value, 0, 'Kinh doanh → không khấu trừ');
  const mw = T.monthlyWageTax(30e6, 3.15e6, 0, 2026);
  eq([mw.taxable, mw.tax, mw.tiers.length], [11.35e6, 635000, 2], 'Giải thích từng bước cho 1 tháng lương');

  h('Tình trạng quyết toán');
  const C = (r, y, ongoing) => T.settlement(T.calcTax(r, { year: y }), y, ongoing);
  eq(C([], 2026).level, '', 'Chưa có dữ liệu');
  const due = C([{ category: 'luong', amount: 300e6 }], 2026);
  ok(due.level === 'due' && /cuối tháng 4\/2027/.test(due.text), 'Còn thiếu thuế → phải nộp thêm, nêu hạn cuối tháng 4 năm sau', due.text);
  ok(/≤ 15 tr\/tháng.*không phải quyết toán phần vãng lai/.test(C([{ category: 'luong', amount: 250e6 }, { category: 'vanglai', amount: 100e6, withheld: 10e6 }], 2026).text),
    '2026: lương + vãng lai ≤ 15 tr/tháng → nhắc được miễn quyết toán phần vãng lai');
  ok(/≤ 10 tr\/tháng/.test(C([{ category: 'luong', amount: 250e6 }, { category: 'vanglai', amount: 100e6, withheld: 10e6 }], 2025).text), '2025: mốc cũ là 10 tr/tháng');
  eq(C([{ category: 'vanglai', amount: 50e6, withheld: 5e6 }], 2026).level, 'refund', 'Bị trừ thừa → được hoàn');
  eq(C([{ category: 'luong', amount: 100e6 }], 2026).level, 'ok', 'Chưa tới mức → chưa phát sinh thuế');
  ok(/chỉ được trừ khi bạn tự quyết toán/.test(C([{ category: 'luong', amount: 300e6 }, { category: 'giamtru', kind: 'yte', amount: 5e6 }], 2026).text)
    && !/tự quyết toán/.test(C([{ category: 'luong', amount: 300e6 }, { category: 'giamtru', kind: 'huutri', amount: 5e6 }], 2026).text),
    'Có khoản y tế / học phí / từ thiện → nhắc phải tự quyết toán mới được trừ (hưu trí thì không cần)');
  const early = C([{ category: 'luong', amount: 30e6, withheld: 635000 }], 2026, true);
  ok(early.level === 'refund' && /^Tạm tính tới nay/.test(early.text) && /Nếu tới cuối năm vẫn vậy/.test(early.text), 'Năm chưa hết → ghi "Tạm tính tới nay", chưa khẳng định được hoàn', early.text);

  h('Đọc số tiền gõ tay');
  [['12.500.000', 12500000], ['12500000', 12500000], ['12,500,000', 12500000], ['12.5tr', 12500000], ['12,5 triệu', 12500000],
   ['500k', 500000], ['1.2 tỷ', 1200000000], ['12.5', 12500000], ['30', 30000000], ['3.150.000đ', 3150000], ['1000', 1000], ['', 0], ['abc', NaN], ['-5', NaN]]
    .forEach(([i, x]) => eq(T.parseMoney(i), x, '"' + i + '" → ' + (isNaN(x) ? 'báo sai' : x.toLocaleString('vi-VN') + ' đ')));

  h('Tính nhất quán trên dữ liệu ngẫu nhiên');
  const cats = ['luong', 'vanglai', 'kinhdoanh', 'mienthue', 'giamtru'], kinds = ['tuthien', 'yte', 'giaoduc', 'huutri', ''];
  let msg = '';
  for (let k = 0; k < 400 && !msg; k++) {
    const y = k % 2 ? 2025 : 2026;
    const rs = Array.from({ length: 1 + Math.floor(Math.random() * 14) }, () => ({
      category: cats[Math.floor(Math.random() * 5)], kind: kinds[Math.floor(Math.random() * 5)],
      amount: Math.round(Math.random() * 6e8), insurance: Math.round(Math.random() * 5e6), withheld: Math.round(Math.random() * 1e7) }));
    const a = T.calcTax(rs, { year: y, deps: k % 3 });
    const more = T.calcTax(rs.concat([{ category: 'luong', amount: 1e6 }]), { year: y, deps: k % 3 });
    if (!Number.isInteger(a.estimatedTax) || a.estimatedTax < 0) msg = 'thuế không phải số nguyên ≥ 0';
    else if (a.taxable !== Math.max(0, a.net - a.deduction)) msg = 'thu nhập tính thuế sai';
    else if (a.balance !== a.estimatedTax - a.withheld) msg = 'chênh lệch sai';
    else if (a.estimatedTax !== big(a.taxable, T.rulesFor(y).brackets, 12)) msg = 'thuế lệch cách tính đối chiếu';
    else if (!Number.isInteger(a.businessTax) || a.businessTax < 0) msg = 'thuế kinh doanh không phải số nguyên ≥ 0';
    else if (more.estimatedTax < a.estimatedTax || more.estimatedTax - a.estimatedTax > 350000) msg = 'thêm 1 tr thu nhập mà thuế giảm hoặc tăng quá 35%';
    else if (a.tiers.reduce((x, t) => x + t.part, 0) !== a.taxable) msg = 'các bậc cộng lại không bằng thu nhập tính thuế';
  }
  ok(!msg, '400 bộ dữ liệu ngẫu nhiên (2025 và 2026): các con số luôn khớp nhau', msg);
}

/* NỘI DUNG LUẬT cho Cẩm nang (#camnang) và Hỏi đáp (bong bóng chat).
 * QUY TẮC: chỉ viết điều đã đối chiếu văn bản / nguồn chính thống, ghi rõ căn cứ ở `src`. Chưa kiểm chứng → KHÔNG viết.
 * Mọi con số lấy từ assets/tax.js (TaxVN.RULES) hoặc do chính công thức của app tính ra, không gõ tay lần hai.
 * Đổi luật: sửa RULES trong tax.js trước, rồi rà lại câu chữ ở đây và đổi `updated`. */
(function (root) {
  'use strict';
  const T = root.TaxVN;
  const R = T.rulesFor(2026), R0 = T.rulesFor(2025), C = T.CASUAL;
  const nf = new Intl.NumberFormat('vi-VN');
  const d = (n) => nf.format(n) + ' đ';                                         // 635.000 đ
  const num = (n) => String(n / 1e6).replace('.', ',');                          // 15,5
  const tr = (n) => (n >= 1e9 ? String(n / 1e9).replace('.', ',') + ' tỷ' : num(n) + ' triệu');

  /* ---------- Nguồn (chỉ những trang đã mở và đọc) ---------- */
  const U = {
    luat109: 'https://xaydungchinhsach.chinhphu.vn/gioi-thieu-luat-thue-thu-nhap-ca-nhan-so-109-2025-qh15-119260123145437408.htm',
    bac5: 'https://luatvietnam.vn/tin-van-ban-moi/ap-dung-bieu-thue-luy-tien-5-bac-tu-ky-tinh-thue-2026-186-106263-article.html',
    nq110: 'https://luatvietnam.vn/tin-van-ban-moi/chinh-thuc-nang-muc-giam-tru-gia-canh-len-155-trieu-thang-ap-dung-tu-ky-tinh-thue-2026-186-104778-article.html',
    nd253c4: 'https://lawplayer.com/vn/act/vn-congbao-469959/section/chapter-4',
    nd253c7: 'https://lawplayer.com/vn/act/vn-congbao-469959/section/chapter-7',
    nq954: 'https://luatvietnam.vn/tin-van-ban-moi/tang-muc-giam-tru-gia-canh-thue-tncn-186-25423-article.html',
    vbhn103: 'https://luatvietnam.vn/thue/van-ban-hop-nhat-103-vbhn-vpqh-nam-2025-do-van-phong-quoc-hoi-ban-hanh-hop-nhat-thue-thu-nhap-ca-nhan-410779-d5.html',
    cv1296: 'https://vneconomy.vn/chua-ap-dung-muc-giam-tru-155-trieu-dong-khi-quyet-toan-thue-nam-2025.htm',
    tt40: 'https://vbpq.mof.gov.vn/DKC.FileManagement/FileStorage/File/104296',
    nd141: 'https://tapchicongthuong.vn/chinh-thuc--nang-nguong-chiu-thue-voi-ho-kinh-doanh-len-1-ty-dong-nam--ap-dung-tu-1-1-2026-514336.htm',
    bcpKd: 'https://baochinhphu.vn/sang-tao-noi-dung-so-doanh-thu-bao-nhieu-phai-nop-thue-102260716165956679.htm',
    nd253c2: 'https://lawplayer.com/vn/act/vn-congbao-469959/section/chapter-2',
    nd253c3: 'https://lawplayer.com/vn/act/vn-congbao-469959/section/chapter-3.section-1',
    bcp1ty: 'https://baochinhphu.vn/nang-nguong-doanh-thu-mien-thue-cu-hich-cho-ho-va-ca-nhan-kinh-doanh-102261126111704031.htm',
    bcpFree: 'https://baochinhphu.vn/lan-song-cai-cach-thue-thu-nhap-2026-tac-dong-the-nao-den-ho-kinh-doanh-freelancer-kol-102261208155027043.htm',
    hpThue: 'https://cdn.haiphong.gov.vn/gov-hpg/6793/tintuc/2026/3/tuyen-truyen-thue639096010650491096.pdf',
    qt: 'https://xaydungchinhsach.chinhphu.vn/quy-dinh-quyet-toan-thue-thu-nhap-ca-nhan-119260703162819669.htm',
    gtgc: 'https://xaydungchinhsach.chinhphu.vn/quy-dinh-giam-tru-gia-canh-119260703144038062.htm',
    nd252: 'https://luatnguyen.vn/van-ban-phap-luat/nghi-dinh-so-252-2026-nd-cp-2246.html',
    hoan: 'https://luatvietnam.vn/thue/nghi-dinh-252-2026-nd-cp-quy-dinh-thoi-han-giai-quyet-ho-so-hoan-thue-nhu-the-nao-652-114474-article.html',
    tt89: 'https://luatvietnam.vn/bieu-mau/tong-hop-bieu-mau-ve-ho-so-khai-thue-va-quan-ly-thue-tai-thong-tu-89-2026-tt-btc-571-110577-article.html',
    tt90: 'https://phapluat.gov.vn/legal-documents/0bc29250-7e6a-11f1-aa75-4d9976596c61',
    tt87: 'https://luatnguyen.vn/van-ban-phap-luat/thong-tu-so-87-2026-tt-btc-quy-dinh-chi-tiet-mot-so-dieu-cua-luat-thue-thu-nhap-ca-nhan-va-nghi-dinh-so-253-2026-nd-cp-cua-chinh-phu-quy-dinh-chi-tiet-mot-so-dieu-va-bien-phap-de-to-chuc-huong-dan-thi-hanh-luat-thue-thu-nhap-ca-nhan-4078.html',
    vneid: 'https://trungtamgiaquocgia.mof.gov.vn/tin-moi-nhat/tu-1-7-dung-so-dinh-danh-ca-nhan-thay-ma-so-thue.htm',
    etax: 'https://sokhcn.thainguyen.gov.vn/tin-tuc-ict/huong-dan-chi-tiet-cach-tu-quyet-toan-thue-tncn-2026-tren-etax-mobile-273078',
    chungtu: 'https://xaydungchinhsach.chinhphu.vn/cuc-thue-huong-dan-su-dung-chung-tu-khau-tru-thue-thu-nhap-ca-nhan-11925072508442177.htm',
    hdqt: 'https://thitruongtaichinhtiente.vn/cuc-thue-huong-dan-quyet-toan-thue-thu-nhap-ca-nhan-doi-voi-thu-nhap-tu-tien-luong-tien-cong-78114.html',
    phat: 'https://expertis.vn/van-ban/van-ban-hop-nhat-27-2026-vbhn-nd-btc-xu-phat-vi-pham-thue-hoa-don/',
    qlt108: 'https://lsvn.vn/nhung-diem-moi-dang-chu-y-cua-luat-quan-ly-thue-so-108-2025-qh15-a175803.html',
    nd398: 'https://xaydungchinhsach.chinhphu.vn/toan-van-nghi-dinh-398-2026-nd-cp-ve-giam-thue-thu-nhap-ca-nhan-thue-thu-nhap-doanh-nghiep-doi-voi-ca-nhan-va-doanh-nghiep-119261031044659307.htm',
  };
  const S = {
    luat109: { t: 'Luật Thuế TNCN 109/2025/QH15 (Cổng Chính phủ giới thiệu)', u: U.luat109 },
    bac5: { t: 'Luật 109/2025/QH15, Điều 9 (biểu thuế 5 bậc)', u: U.bac5 },
    nq110: { t: 'NQ 110/2025/UBTVQH15 (mức giảm trừ gia cảnh)', u: U.nq110 },
    nd253: (dieu) => ({ t: 'NĐ 253/2026/NĐ-CP, ' + dieu, u: U.nd253c4 }),
    nd253hl: { t: 'NĐ 253/2026/NĐ-CP, Điều 69, 70 (hiệu lực, chuyển tiếp)', u: U.nd253c7 },
    nq954: { t: 'NQ 954/2020/UBTVQH14', u: U.nq954 },
    vbhn103: { t: 'Luật Thuế TNCN 04/2007/QH12 (văn bản hợp nhất 103/VBHN-VPQH), Điều 20, 22', u: U.vbhn103 },
    cv1296: { t: 'Công văn 1296/CT-NVT của Cục Thuế (VnEconomy dẫn lại)', u: U.cv1296 },
    tt40: { t: 'TT 40/2021/TT-BTC, Điều 4 và Phụ lục I', u: U.tt40 },
    nd141: { t: 'NĐ 68/2026/NĐ-CP, sửa bởi NĐ 141/2026/NĐ-CP (ngưỡng 1 tỷ)', u: U.nd141 },
    bcpKd: { t: 'Báo Chính phủ 17/7/2026: doanh thu bao nhiêu phải nộp thuế', u: U.bcpKd },
    nd253d8: { t: 'NĐ 253/2026/NĐ-CP, Điều 8 khoản 2 (thu nhập từ tiền lương, tiền công)', u: U.nd253c2 },
    nd253mien: { t: 'NĐ 253/2026/NĐ-CP, Điều 18, 24 đến 29 (thu nhập miễn thuế)', u: U.nd253c3 },
    bcp1ty: { t: 'Báo Chính phủ 28/11/2026: nâng ngưỡng doanh thu miễn thuế', u: U.bcp1ty },
    bcpFree: { t: 'Báo Chính phủ 09/12/2026: hộ kinh doanh, freelancer, KOL', u: U.bcpFree },
    hpThue: { t: 'Tài liệu tuyên truyền của Thuế TP Hải Phòng (3/2026)', u: U.hpThue },
    qt: { t: 'NĐ 253/2026/NĐ-CP, Điều 51 (Cổng Chính phủ đăng lại)', u: U.qt },
    gtgc: { t: 'NĐ 253/2026/NĐ-CP về giảm trừ gia cảnh (Cổng Chính phủ đăng lại)', u: U.gtgc },
    han: { t: 'NĐ 252/2026/NĐ-CP, Điều 3 khoản 7, Điều 10 khoản 5 (thời hạn)', u: U.nd252 },
    hoan: { t: 'NĐ 252/2026/NĐ-CP, Điều 29, 31 (hoàn thuế)', u: U.hoan },
    tt89: { t: 'TT 89/2026/TT-BTC (mẫu tờ khai)', u: U.tt89 },
    tt90dk: { t: 'TT 90/2026/TT-BTC, Điều 21 (đăng ký người phụ thuộc)', u: U.tt90 },
    tt90mst: { t: 'TT 90/2026/TT-BTC, Điều 37 (số định danh cá nhân làm mã số thuế)', u: U.tt90 },
    tt87: { t: 'TT 87/2026/TT-BTC, Điều 3 (mức thu nhập của người phụ thuộc)', u: U.tt87 },
    vneid: { t: 'Bộ Tài chính: dùng số định danh cá nhân thay mã số thuế từ 01/7/2025', u: U.vneid },
    etax: { t: 'Hướng dẫn tự quyết toán trên eTax Mobile (Sở KH&CN Thái Nguyên, 18/6/2026)', u: U.etax },
    chungtu: { t: 'Cục Thuế hướng dẫn chứng từ khấu trừ thuế điện tử (NĐ 123/2020 Điều 34b, sửa bởi NĐ 70/2025)', u: U.chungtu },
    hdqt: { t: 'Cục Thuế hướng dẫn quyết toán thuế TNCN (Tạp chí Thị trường Tài chính Tiền tệ)', u: U.hdqt },
    phat: { t: 'NĐ 125/2020/NĐ-CP (văn bản hợp nhất 27/2026), Điều 9, 13', u: U.phat },
    qlt108: { t: 'Luật Quản lý thuế 108/2025/QH15 (tiền chậm nộp)', u: U.qlt108 },
    nd398: { t: 'NĐ 398/2026/NĐ-CP, Điều 2 (giảm 30% thuế TNCN từ kinh doanh năm 2026, 2027)', u: U.nd398 },
  };

  /* ---------- Bảng và ví dụ do công thức của app tính ---------- */
  function bracketTable(Rx) {
    let prev = 0;
    return '<table><tr><th>Bậc</th><th>Thu nhập tính thuế mỗi tháng</th><th>Thuế suất</th></tr>' + Rx.brackets.map((b, i) => {
      const range = b[0] === Infinity ? 'Trên ' + tr(prev) : prev ? 'Trên ' + num(prev) + ' đến ' + tr(b[0]) : 'Đến ' + tr(b[0]);
      prev = b[0];
      return `<tr><td>${i + 1}</td><td>${range}</td><td>${b[1]}%</td></tr>`;
    }).join('') + '</table>';
  }
  const tierText = (tiers) => tiers.map((t) => `${tr(t.part)} × ${t.pct}% = ${d(t.tax100 / 100)}`).join('; ');
  const EX = { wage: 30e6, ins: 3.15e6 };                                         // ví dụ xuyên suốt: lương 30 tr, BH 3,15 tr/tháng
  const exRows = [{ category: 'luong', amount: EX.wage * 12, insurance: EX.ins * 12 }];
  const ex = T.calcTax(exRows, { year: 2026 });
  const ex1 = T.calcTax(exRows, { year: 2026, deps: 1 });
  const exM = T.monthlyWageTax(EX.wage, EX.ins, 0, 2026);
  const exOld = T.calcTax(exRows, { year: 2025 });
  const free = (deps) => tr(R.personalMonthly + deps * R.dependentMonthly);       // mức lương (sau BH) chưa phải nộp thuế

  const guide = [], qa = [];

  /* =====================================================================
   * CẨM NANG
   * ===================================================================== */
  guide.push({
    id: 'tong-quan', title: 'Thuế TNCN vận hành thế nào: hình dung trong 1 phút',
    html: '<p>Thuế thu nhập cá nhân (TNCN) đánh trên thu nhập của từng người. Với người đi làm, phần chính là thuế trên <b>tiền lương, tiền công</b>, tính theo <b>năm dương lịch</b> (01/01 đến 31/12).</p>' +
      '<ol><li><b>Trong năm: tạm khấu trừ.</b> Mỗi lần trả tiền, nơi trả giữ lại một phần thuế để nộp thay bạn. Lương theo hợp đồng lao động từ 3 tháng: tính theo biểu lũy tiến của tháng. Thù lao vãng lai: trừ thẳng ' + C.ratePct + '%.</li>' +
      '<li><b>Hết năm: tính lại cả năm.</b> Cộng mọi khoản lương, thù lao của cả năm, trừ bảo hiểm bắt buộc và các khoản giảm trừ, rồi áp biểu thuế năm.</li>' +
      '<li><b>Quyết toán: so hai con số.</b> Thuế cả năm lớn hơn số đã tạm trừ thì nộp thêm. Nhỏ hơn thì được hoàn.</li></ol>' +
      '<p>App này làm sẵn bước 2 và 3 mỗi lần bạn nhập một khoản: thuế cả năm ước tính, đã bị trừ bao nhiêu, còn thiếu hay được hoàn.</p>' +
      '<div class="warn"><p>Nội dung áp dụng cho <b>cá nhân cư trú</b> tại Việt Nam (người sống và làm việc trong nước). Từ kỳ tính thuế 2026 dùng luật mới; năm 2025 trở về trước xem mục “Năm 2025 trở về trước khác gì”.</p></div>',
    src: [S.luat109, S.nd253('Điều 46, 50, 51')],
  });

  guide.push({
    id: 'cong-thuc', title: 'Công thức tính thuế từ lương, tiền công',
    html: '<div class="eg"><p><b>Thu nhập tính thuế</b> = Tổng lương, tiền công cả năm (gồm cả thù lao vãng lai)<br>− Bảo hiểm bắt buộc đã đóng<br>− Giảm trừ gia cảnh (bản thân + người phụ thuộc)<br>− Các khoản giảm trừ khác</p>' +
      '<p><b>Thuế</b> = Thu nhập tính thuế × biểu lũy tiến từng phần</p></div>' +
      '<p>“Lũy tiến từng phần” nghĩa là thu nhập được cắt thành từng khúc, mỗi khúc chịu thuế suất của bậc đó. Lên bậc cao hơn thì chỉ <b>phần vượt</b> chịu thuế suất cao hơn, không phải toàn bộ thu nhập.</p>' +
      bracketTable(R) +
      '<p>Khi tính cả năm, các mốc trên nhân với 12: bậc 1 đến ' + tr(R.brackets[0][0] * 12) + '/năm, bậc 2 đến ' + tr(R.brackets[1][0] * 12) + '/năm…</p>' +
      '<h3>Ví dụ</h3><div class="eg"><p>Lương ' + tr(EX.wage) + '/tháng suốt năm, bảo hiểm bắt buộc bị trừ ' + tr(EX.ins) + '/tháng, chưa có người phụ thuộc.</p>' +
      '<ul><li>Tổng lương: ' + tr(ex.wage) + '. Bảo hiểm: ' + tr(ex.insurance) + '.</li>' +
      '<li>Giảm trừ bản thân: ' + tr(ex.personal) + '.</li>' +
      '<li>Thu nhập tính thuế: ' + num(ex.wage) + ' − ' + num(ex.insurance) + ' − ' + num(ex.personal) + ' = <b>' + tr(ex.taxable) + '</b>.</li>' +
      '<li>Thuế: ' + tierText(ex.tiers) + '. Cộng lại <b>' + d(ex.estimatedTax) + '</b> cả năm.</li>' +
      '<li>Mỗi tháng công ty tạm trừ ' + d(exM.tax) + ', 12 tháng là ' + d(exM.tax * 12) + '.</li>' +
      '<li>Nếu có 1 người phụ thuộc đủ năm: thu nhập tính thuế còn ' + tr(ex1.taxable) + ', thuế cả năm ' + d(ex1.estimatedTax) + '.</li></ul></div>' +
      '<p>Trên màn hình chính, bấm “Xem cách tính từng bước” để thấy đúng các dòng này với số liệu của bạn.</p>',
    src: [S.bac5, S.nq110, S.nd253('Điều 46')],
  });

  guide.push({
    id: 'nguoi-phu-thuoc', title: 'Giảm trừ gia cảnh và người phụ thuộc',
    html: '<p>Giảm trừ gia cảnh là phần thu nhập được để lại cho sinh hoạt, không bị tính thuế.</p>' +
      '<ul><li><b>Bản thân:</b> ' + tr(R.personalMonthly) + '/tháng, tức ' + tr(R.personalMonthly * 12) + '/năm. Khi quyết toán luôn được tính <b>đủ 12 tháng</b>, kể cả năm đó bạn chỉ có thu nhập vài tháng.</li>' +
      '<li><b>Mỗi người phụ thuộc:</b> ' + tr(R.dependentMonthly) + '/tháng (đủ 12 tháng là ' + tr(R.dependentMonthly * 12) + ').</li></ul>' +
      '<p>Hiểu nhanh: chưa có người phụ thuộc thì lương sau khi trừ bảo hiểm đến ' + free(0) + '/tháng là chưa có thuế. Có 1 người: ' + free(1) + '. Có 2 người: ' + free(2) + '.</p>' +
      '<h3>Ai được tính là người phụ thuộc</h3><ul>' +
      '<li>Con dưới 18 tuổi.</li>' +
      '<li>Con từ 18 tuổi bị khuyết tật, không có khả năng lao động.</li>' +
      '<li>Con đang học đại học, cao đẳng, trung cấp, học nghề (kể cả con từ 18 tuổi còn học phổ thông), có thu nhập trong mức cho phép.</li>' +
      '<li>Vợ hoặc chồng; cha mẹ đẻ, cha mẹ vợ hoặc chồng, cha dượng, mẹ kế: ngoài tuổi lao động, hoặc trong tuổi lao động nhưng không có khả năng lao động, và có thu nhập trong mức cho phép.</li>' +
      '<li>Người khác không nơi nương tựa mà bạn đang trực tiếp nuôi dưỡng.</li></ul>' +
      '<p><b>Mức thu nhập cho phép</b> của người phụ thuộc: bình quân tháng từ mọi nguồn không quá <b>3 triệu</b> (trước đây là 1 triệu).</p>' +
      '<h3>Đăng ký</h3><ul>' +
      '<li>Đăng ký người phụ thuộc, kèm hồ sơ chứng minh, <b>trước ngày 31/12 của năm tính thuế</b>. Đăng ký một lần, dùng ổn định cho các năm sau nếu không thay đổi.</li>' +
      '<li>Cách đăng ký: tự nộp tờ khai mẫu <b>20-ĐKT</b> cho cơ quan thuế, hoặc nhờ nơi trả lương đăng ký thay.</li>' +
      '<li>Từ khi đăng ký, bạn được tạm tính giảm trừ hằng tháng (tính đủ theo tháng).</li>' +
      '<li>Nếu trong năm chưa được tính giảm trừ cho người phụ thuộc thì được tính kể từ tháng phát sinh nghĩa vụ nuôi dưỡng.</li></ul>' +
      '<p>Trong app: bấm ⚙ để chọn số người phụ thuộc của năm. Nếu mới bắt đầu nuôi dưỡng giữa năm, mở “Mới đăng ký giữa năm?” và chọn số tháng.</p>',
    src: [S.nq110, S.gtgc, S.nd253('Điều 48'), S.tt87, S.tt90dk],
  });

  guide.push({
    id: 'giam-tru-khac', title: 'Các khoản được trừ thêm: từ thiện, y tế, học phí, hưu trí',
    html: '<p>Ngoài giảm trừ gia cảnh, từ kỳ tính thuế 2026 bạn được trừ thêm các khoản sau trước khi tính thuế:</p>' +
      '<table><tr><th>Khoản</th><th>Tối đa</th></tr>' +
      '<tr><td>Đóng góp từ thiện, nhân đạo, khuyến học</td><td>Theo chứng từ</td></tr>' +
      '<tr><td>Khám chữa bệnh</td><td>' + tr(R.caps.yte) + '/năm</td></tr>' +
      '<tr><td>Học phí, đào tạo</td><td>' + tr(R.caps.giaoduc) + '/năm</td></tr>' +
      '<tr><td>Hưu trí bổ sung, hưu trí tự nguyện, bảo hiểm nhân thọ (cộng chung)</td><td>' + tr(R.caps.huutri / 12) + '/tháng</td></tr></table>' +
      '<h3>Điều kiện cần nhớ</h3><ul>' +
      '<li>Y tế và học phí tính cho cả bạn và người phụ thuộc, tại cơ sở <b>trong nước</b>. Khám chữa bệnh phải thuộc danh mục bảo hiểm y tế chi trả.</li>' +
      '<li>Hoá đơn, chứng từ phải ghi thông tin của bạn hoặc người phụ thuộc. Khoản đã được nguồn khác chi trả thì không được trừ.</li>' +
      '<li>Năm nào trừ năm đó, phần chưa trừ hết <b>không chuyển</b> sang năm sau.</li>' +
      '<li>Mức ' + tr(R.caps.huutri / 12) + '/tháng tính cả phần công ty đóng cho bạn.</li>' +
      '<li>Muốn được trừ từ thiện, y tế, học phí thì bạn phải <b>tự quyết toán</b> thuế với cơ quan thuế.</li></ul>' +
      '<p>Trong app: chọn loại “Khoản giảm trừ”, nhập đúng số trên chứng từ. App tự áp mức tối đa và báo nếu bạn nhập vượt.</p>',
    src: [S.nd253('Điều 46 khoản 2, Điều 49, Điều 51 khoản 3')],
  });

  guide.push({
    id: 'vang-lai', title: 'Thù lao vãng lai và khoản khấu trừ ' + C.ratePct + '%',
    html: '<p><b>Vãng lai</b> là tiền công, thù lao bạn nhận từ nơi <b>không ký hợp đồng lao động</b> với bạn, hoặc hợp đồng <b>dưới 3 tháng</b>: dạy thỉnh giảng, cộng tác viên, làm theo dự án, nhận việc thuê ngoài…</p>' +
      '<ul><li>Từ <b>01/7/2026</b>: mỗi lần trả từ <b>' + tr(C.after) + '</b> trở lên, nơi trả khấu trừ ' + C.ratePct + '% trước khi trả. Trước ngày này, mốc là ' + tr(C.before) + '.</li>' +
      '<li>Dưới ' + tr(C.after) + '/lần: không khấu trừ, trừ khi bạn yêu cầu.</li>' +
      '<li>Bị trừ hay không thì khoản đó <b>vẫn là thu nhập chịu thuế</b>, cuối năm cộng vào tổng thu nhập.</li>' +
      '<li>' + C.ratePct + '% chỉ là số tạm tính. Cuối năm tính lại theo biểu lũy tiến trên tổng thu nhập: thuế thật thấp hơn thì được hoàn, cao hơn thì nộp thêm.</li></ul>' +
      '<div class="eg"><p>Ví dụ: nhận thù lao ' + tr(8e6) + ' → bị trừ ' + d(T.suggestWithheld('vanglai', 8e6, 0, 0, '2026-12-01').value) + ', thực nhận ' + d(8e6 - T.suggestWithheld('vanglai', 8e6, 0, 0, '2026-12-01').value) + '. ' +
      'Nhận ' + tr(4e6) + ' → không bị trừ, vẫn ghi vào app để cộng thu nhập cả năm.</p></div>' +
      '<p>Trong app: chọn “Vãng lai”, app tự gợi ý số thuế đã bị trừ theo ngày nhận. Số trên chứng từ khác thì sửa lại cho đúng chứng từ.</p>',
    src: [S.nd253('Điều 50'), S.nd253hl],
  });

  guide.push({
    id: 'kinh-doanh', title: 'Làm tự do (freelance) và tự kinh doanh',
    html: '<p>Cùng là tự làm, tự nhận tiền, nhưng luật chia hai trường hợp:</p>' +
      '<h3>1. Chưa đăng ký kinh doanh</h3>' +
      '<p>Thù lao bạn nhận khi <b>không đăng ký kinh doanh, không đăng ký thuế cho hoạt động kinh doanh</b> được xếp vào thu nhập từ <b>tiền lương, tiền công</b>. Nghĩa là cộng chung với lương để tính theo biểu lũy tiến, và nơi trả áp quy tắc khấu trừ ở mục “Thù lao vãng lai”.</p>' +
      '<p>Trong app: nhập các khoản này ở loại <b>Vãng lai</b>, không nhập ở “Kinh doanh”.</p>' +
      '<h3>2. Có đăng ký kinh doanh (hộ, cá nhân kinh doanh)</h3><ul>' +
      '<li>Doanh thu cả năm <b>không quá ' + tr(R.business.threshold) + '</b>: không phải nộp thuế TNCN (áp dụng từ 01/01/2026).</li>' +
      '<li>Trên ' + tr(R.business.threshold) + ': thuế tính trên <b>phần doanh thu vượt</b> theo tỷ lệ của ngành (dịch vụ ' + R.business.ratePct + '%; cho thuê tài sản, đại lý bảo hiểm và một số ngành khác 5%). Có thêm cách tính theo thu nhập (doanh thu trừ chi phí được trừ) với thuế suất 15%.</li>' +
      '<li>Doanh thu trên ' + tr(R.business.incomeFrom) + ' đến 50 tỷ: tính theo thu nhập với thuế suất 17%. Trên 50 tỷ: 20%.</li>' +
      '<li>Riêng năm <b>2026 và 2027</b>: giảm 30% số thuế TNCN phải nộp từ kinh doanh nếu doanh thu cả năm không quá 10 tỷ, không phân biệt cách tính thuế.</li></ul>' +
      '<div class="warn"><p>App chỉ ước tính đơn giản: ' + R.business.ratePct + '% × phần doanh thu vượt ' + tr(R.business.threshold) + ', đã trừ khoản giảm 30% cho năm 2026 và 2027, và không ước tính khi doanh thu trên ' + tr(R.business.incomeFrom) + '. Khi doanh thu gần chạm ngưỡng, nên hỏi cơ quan thuế để chọn cách tính phù hợp.</p></div>' +
      '<p>Năm 2025 trở về trước: ngưỡng là ' + tr(R0.business.threshold) + '/năm; vượt thì tính trên toàn bộ doanh thu (dịch vụ ' + R0.business.ratePct + '%).</p>',
    src: [S.nd253d8, S.nd141, S.nd398, S.bcp1ty, S.bcpFree, S.hpThue, S.tt40],
  });

  guide.push({
    id: 'mien-thue', title: 'Những khoản không bị tính thuế',
    html: '<p>Các khoản sau không tính vào thu nhập chịu thuế. Bạn không cần cộng vào để tính thuế; muốn theo dõi thì ghi ở loại “Không chịu thuế”.</p><ul>' +
      '<li>Lãi tiền gửi ngân hàng; lãi từ hợp đồng bảo hiểm nhân thọ.</li>' +
      '<li>Lương hưu do Quỹ bảo hiểm xã hội chi trả.</li>' +
      '<li>Tiền lương làm việc ban đêm, làm thêm giờ: theo quy định mới được miễn <b>toàn bộ</b> nếu làm đúng điều kiện và thời gian của pháp luật lao động; phần vượt mức quy định vẫn tính thuế. Quy định cũ chỉ miễn phần được trả cao hơn so với giờ làm bình thường.</li>' +
      '<li>Kiều hối.</li>' +
      '<li>Học bổng từ ngân sách nhà nước, hoặc của tổ chức trong và ngoài nước theo chương trình hỗ trợ của tổ chức đó.</li>' +
      '<li>Tiền bồi thường hợp đồng bảo hiểm nhân thọ, phi nhân thọ.</li>' +
      '<li>Bất động sản (nhà, đất) nhận thừa kế, quà tặng giữa vợ chồng, cha mẹ đẻ với con đẻ và một số quan hệ gia đình khác mà nghị định liệt kê.</li>' +
      '<li>Tiền ăn giữa ca, ăn trưa: không tính đến 1,2 triệu/người/tháng (từ 01/7/2026), phần vượt bị tính thuế. Công ty tự nấu, mua suất ăn hoặc phát phiếu ăn thì không tính.</li>' +
      '<li>Khoản khoán điện thoại, trang phục phục vụ công việc: không tính trong phạm vi mức quy định, phần vượt thì tính.</li></ul>' +
      '<div class="eg"><p>Mẹo nhập cho đúng: nếu bảng lương có dòng <b>“thu nhập chịu thuế”</b> (công ty đã loại sẵn các khoản trên), hãy nhập số đó vào ô số tiền của loại “Lương”, và nhập bảo hiểm bắt buộc vào ô bảo hiểm.</p></div>',
    src: [S.nd253mien, S.nd253d8],
  });

  guide.push({
    id: 'quyet-toan', title: 'Quyết toán thuế: ai phải làm, ai không, hạn khi nào',
    html: '<p><b>Quyết toán</b> là tính lại thuế của cả năm rồi so với số đã bị tạm khấu trừ. Bạn rơi vào một trong ba trường hợp:</p>' +
      '<h3>1. Không phải quyết toán</h3><ul>' +
      '<li>Số thuế phải nộp cả năm <b>nhỏ hơn</b> số đã tạm nộp, và bạn không đề nghị hoàn hay bù trừ sang kỳ sau.</li>' +
      '<li>Ngoài lương chính, bạn có thêm thu nhập vãng lai ở nơi khác bình quân <b>không quá ' + tr(R.casualNoSettleMonthly) + '/tháng</b> trong năm và đã bị khấu trừ ' + C.ratePct + '%: không phải quyết toán <b>phần thu nhập này</b>.</li></ul>' +
      '<h3>2. Được uỷ quyền cho nơi trả lương quyết toán thay</h3><ul>' +
      '<li>Bạn chỉ có lương từ <b>một nơi</b>, hợp đồng lao động từ 3 tháng trở lên, và đang làm ở đó lúc quyết toán (kể cả chưa làm đủ 12 tháng).</li>' +
      '<li>Có thêm thu nhập vãng lai đúng như gạch đầu dòng thứ hai ở trên thì vẫn được uỷ quyền.</li>' +
      '<li>Cách làm: nộp cho công ty giấy uỷ quyền mẫu <b>08/UQ-QTT-TNCN</b> trước khi công ty quyết toán. Công ty nộp hồ sơ chậm nhất ngày cuối tháng 3 năm sau.</li></ul>' +
      '<h3>3. Phải tự quyết toán</h3><ul>' +
      '<li>Bạn muốn trừ các khoản từ thiện, y tế, học phí, hoặc đề nghị giảm thuế (thiên tai, bệnh hiểm nghèo…).</li>' +
      '<li>Các trường hợp còn lại không thuộc mục 1 và 2 mà còn phải nộp thêm thuế, hoặc muốn được hoàn thuế. Ví dụ: có lương từ hai nơi; thu nhập vãng lai lớn hơn mức trên hoặc chưa bị khấu trừ.</li></ul>' +
      '<h3>Hạn</h3><ul>' +
      '<li>Tự quyết toán: chậm nhất <b>ngày cuối cùng của tháng 4 năm sau</b>. Trùng ngày nghỉ thì dời sang ngày làm việc kế tiếp.</li>' +
      '<li>Thu nhập năm 2026: hạn là 30/4/2027. Ngày này là ngày nghỉ lễ nên hạn dời sang ngày làm việc đầu tiên sau kỳ nghỉ.</li>' +
      '<li>Nộp trễ mà kết quả là <b>được hoàn thuế</b> thì không bị phạt.</li></ul>' +
      '<p>Trong app: dòng trạng thái dưới bảng tổng kết cho biết bạn đang thiếu hay thừa thuế. Từ tháng 1 đến tháng 4, app nhắc quyết toán năm vừa qua.</p>',
    src: [S.qt, S.han, S.phat],
  });

  guide.push({
    id: 'cach-khai', title: 'Tự quyết toán trên điện thoại: từng bước',
    html: '<h3>Chuẩn bị</h3><ul>' +
      '<li><b>Tài khoản định danh điện tử VNeID</b>: dùng để đăng nhập ứng dụng thuế.</li>' +
      '<li><b>Mã số thuế</b>: chính là số định danh cá nhân 12 số trên căn cước của bạn.</li>' +
      '<li><b>Chứng từ khấu trừ thuế</b> của từng nơi đã trả thu nhập cho bạn.</li>' +
      '<li>Hoá đơn, chứng từ các khoản giảm trừ khác (nếu có) và số tài khoản ngân hàng để nhận tiền hoàn.</li></ul>' +
      '<h3>Các bước trên ứng dụng eTax Mobile</h3><ol>' +
      '<li>Đăng nhập.</li>' +
      '<li>Mở “Hỗ trợ quyết toán thuế TNCN”, chọn “Hỗ trợ lập tờ khai quyết toán”.</li>' +
      '<li>Chọn năm quyết toán rồi tra cứu.</li>' +
      '<li>Bấm tạo tờ khai <b>02/QTT-TNCN</b> gợi ý: ứng dụng điền sẵn thu nhập và thuế mà các nơi trả đã kê khai cho bạn.</li>' +
      '<li>Kiểm tra từng con số, bổ sung người phụ thuộc.</li>' +
      '<li>Nếu nộp thừa: chọn hoàn thuế (nhập tài khoản ngân hàng) hoặc bù trừ sang kỳ sau.</li>' +
      '<li>Đính kèm chứng từ, bấm “Nộp tờ khai”, nhập mã OTP và xác nhận.</li></ol>' +
      '<div class="eg"><p>Ở bước 5, mở app này bên cạnh để đối chiếu: tổng thu nhập, bảo hiểm, thuế đã bị khấu trừ và số còn thiếu hoặc được hoàn. Hai bên lệch nhau thì kiểm tra lại chứng từ khấu trừ trước khi nộp.</p></div>' +
      '<p>Mẫu tờ khai: 02/QTT-TNCN, kèm bảng kê 02-1/BK-QTT-TNCN nếu có người phụ thuộc. Tên các nút trong ứng dụng có thể thay đổi theo phiên bản.</p>',
    src: [S.etax, S.tt89, S.vneid, S.tt90mst],
  });

  guide.push({
    id: 'sau-to-khai', title: 'Sau khi nộp tờ khai: nộp thêm, hoàn thuế, tiền phạt',
    html: '<h3>Còn thiếu thuế</h3><ul>' +
      '<li>Nộp số còn thiếu trong hạn quyết toán. Nộp chậm bị tính tiền chậm nộp <b>0,03% mỗi ngày</b> trên số tiền chậm.</li>' +
      '<li>Số thuế còn phải nộp sau quyết toán từ 50.000 đ trở xuống thì được miễn.</li></ul>' +
      '<h3>Nộp thừa, muốn hoàn</h3><ul>' +
      '<li>Đề nghị hoàn ngay trên tờ khai 02/QTT-TNCN: hoàn về tài khoản ngân hàng, hoặc bù trừ sang kỳ sau.</li>' +
      '<li>Số nộp thừa từ 50.000 đ trở xuống: bù trừ, không hoàn.</li>' +
      '<li>Thời gian: cơ quan thuế thông báo tiếp nhận trong 3 ngày làm việc; hồ sơ thuộc diện hoàn trước, kiểm tra sau được giải quyết chậm nhất 6 ngày làm việc kể từ thông báo đó.</li></ul>' +
      '<h3>Nộp tờ khai trễ hạn</h3>' +
      '<p>Mức phạt với cá nhân (bằng một nửa mức của tổ chức):</p>' +
      '<table><tr><th>Số ngày trễ</th><th>Mức phạt</th></tr>' +
      '<tr><td>1 đến 5 ngày, có tình tiết giảm nhẹ</td><td>Cảnh cáo</td></tr>' +
      '<tr><td>1 đến 30 ngày</td><td>1 đến 2,5 triệu</td></tr>' +
      '<tr><td>31 đến 60 ngày</td><td>2,5 đến 4 triệu</td></tr>' +
      '<tr><td>61 đến 90 ngày, hoặc trên 90 ngày nhưng không phát sinh thuế phải nộp</td><td>4 đến 7,5 triệu</td></tr>' +
      '<tr><td>Trên 90 ngày, có phát sinh thuế phải nộp</td><td>7,5 đến 12,5 triệu</td></tr></table>' +
      '<p><b>Không phạt</b> cá nhân trực tiếp quyết toán nộp trễ mà có số thuế được hoàn.</p>',
    src: [S.hoan, S.phat, S.qlt108, S.etax, { t: 'TT 89/2026/TT-BTC, Điều 66 (miễn số thuế từ 50.000 đ trở xuống)', u: U.tt89 }],
  });

  guide.push({
    id: 'giay-to', title: 'Mã số thuế và chứng từ khấu trừ',
    html: '<h3>Mã số thuế</h3>' +
      '<p>Cá nhân dùng <b>số định danh cá nhân</b> (12 số trên căn cước) làm mã số thuế. Nếu thông tin đăng ký thuế của bạn không khớp với Cơ sở dữ liệu quốc gia về dân cư thì cần cập nhật cho khớp trước.</p>' +
      '<h3>Chứng từ khấu trừ thuế</h3><ul>' +
      '<li>Là giấy xác nhận nơi trả đã trừ của bạn bao nhiêu thuế. Nay là chứng từ <b>điện tử</b>: nơi trả lập rồi gửi cho bạn và đồng thời gửi cho cơ quan thuế.</li>' +
      '<li>Hợp đồng lao động từ 3 tháng: một chứng từ cho cả năm.</li>' +
      '<li>Thù lao vãng lai: cấp theo từng lần khấu trừ khi bạn yêu cầu.</li>' +
      '<li>Nếu bạn uỷ quyền cho công ty quyết toán thay thì công ty không cấp chứng từ khấu trừ.</li></ul>' +
      '<p>Ứng dụng eTax Mobile cũng cho xem thu nhập và số thuế mà các nơi trả đã kê khai cho bạn. Hãy lấy các con số này để nhập hoặc sửa ô “Thuế đã bị trừ” trong app.</p>',
    src: [S.tt90mst, S.vneid, S.chungtu, S.hdqt],
  });

  guide.push({
    id: 'lich-nam', title: 'Lịch thuế một năm của người đi làm',
    html: '<ul><li><b>Cả năm:</b> mỗi lần nhận tiền, ghi vào app. Giữ chứng từ khấu trừ, hoá đơn y tế, học phí, từ thiện.</li>' +
      '<li><b>Khi có người phụ thuộc mới:</b> đăng ký ngay để được tạm tính giảm trừ hằng tháng. Hạn: trước 31/12 của năm đó.</li>' +
      '<li><b>Đầu năm sau:</b> app tự chuyển sang năm mới và nhắc quyết toán năm cũ. Xin chứng từ khấu trừ ở các nơi đã trả thu nhập.</li>' +
      '<li><b>Trước cuối tháng 3:</b> nếu đủ điều kiện uỷ quyền, nộp giấy uỷ quyền cho công ty.</li>' +
      '<li><b>Đến cuối tháng 4:</b> nếu tự quyết toán, nộp tờ khai và nộp số thuế còn thiếu.</li></ul>',
    src: [S.han, S.qt, S.tt90dk],
  });

  guide.push({
    id: 'nam-truoc', title: 'Năm 2025 trở về trước khác gì',
    html: '<p>Luật mới áp dụng <b>từ kỳ tính thuế 2026</b>. Quyết toán thuế năm 2025 (làm đầu năm 2026) vẫn theo quy định cũ. App tự chọn đúng bộ quy định theo năm của từng khoản bạn nhập.</p>' +
      '<table><tr><th>Nội dung</th><th>2020–2025</th><th>Từ 2026</th></tr>' +
      '<tr><td>Giảm trừ bản thân / tháng</td><td>' + tr(R0.personalMonthly) + '</td><td>' + tr(R.personalMonthly) + '</td></tr>' +
      '<tr><td>Mỗi người phụ thuộc / tháng</td><td>' + tr(R0.dependentMonthly) + '</td><td>' + tr(R.dependentMonthly) + '</td></tr>' +
      '<tr><td>Biểu thuế</td><td>' + R0.brackets.length + ' bậc</td><td>' + R.brackets.length + ' bậc</td></tr>' +
      '<tr><td>Trừ chi phí y tế, học phí</td><td>Chưa có</td><td>Có</td></tr>' +
      '<tr><td>Hưu trí tự nguyện / tháng</td><td>' + tr(R0.caps.huutri / 12) + '</td><td>' + tr(R.caps.huutri / 12) + '</td></tr>' +
      '<tr><td>Kinh doanh: doanh thu không chịu thuế / năm</td><td>' + tr(R0.business.threshold) + '</td><td>' + tr(R.business.threshold) + '</td></tr></table>' +
      '<p>Mốc khấu trừ ' + C.ratePct + '% thù lao vãng lai đổi giữa năm 2026: từ ' + tr(C.before) + ' lên ' + tr(C.after) + '/lần kể từ 01/7/2026.</p>' +
      '<h3>Biểu thuế 2020–2025</h3>' + bracketTable(R0) +
      '<div class="eg"><p>Cùng ví dụ lương ' + tr(EX.wage) + '/tháng, bảo hiểm ' + tr(EX.ins) + '/tháng: năm 2025 thuế cả năm là ' + d(exOld.estimatedTax) + ', năm 2026 là ' + d(ex.estimatedTax) + '.</p></div>',
    src: [S.nq954, S.vbhn103, S.cv1296, S.nd253hl],
  });

  /* =====================================================================
   * HỎI ĐÁP: q = câu hỏi mẫu, k = cụm từ khoá (không cần dấu), t = cách hỏi khác (dùng để test), a = trả lời
   * ===================================================================== */
  qa.push({
    id: 'muc-giam-tru', q: 'Mức giảm trừ gia cảnh là bao nhiêu?', guide: 'nguoi-phu-thuoc',
    k: ['giam tru gia canh', 'giam tru ban than', 'muc giam tru'],
    t: ['giảm trừ bản thân bao nhiêu 1 tháng', 'mức giảm trừ gia cảnh 2026'],
    a: '<p>Từ kỳ tính thuế 2026:</p><ul><li>Bản thân: <b>' + tr(R.personalMonthly) + '/tháng</b> (' + tr(R.personalMonthly * 12) + '/năm).</li>' +
      '<li>Mỗi người phụ thuộc: <b>' + tr(R.dependentMonthly) + '/tháng</b>.</li></ul>' +
      '<p>Năm 2025 trở về trước là ' + tr(R0.personalMonthly) + ' và ' + tr(R0.dependentMonthly) + '/tháng.</p>',
    src: [S.nq110, S.nq954], rel: ['Lương bao nhiêu thì phải đóng thuế?'],
  });
  qa.push({
    id: 'muc-chiu-thue', q: 'Lương bao nhiêu thì phải đóng thuế?', guide: 'cong-thuc',
    k: ['bao nhieu thi phai dong thue', 'bao nhieu thi dong thue', 'bao nhieu thi phai nop thue', 'bao nhieu thi bi dong thue', 'bat dau dong thue', 'bat dau phai dong thue', 'muc chiu thue', 'bao nhieu moi phai dong thue', 'bao nhieu moi dong thue'],
    t: ['thu nhập bao nhiêu thì phải nộp thuế', 'lương bao nhiêu mới phải đóng thuế tncn'],
    a: '<p>Chưa có người phụ thuộc: lương sau khi trừ bảo hiểm bắt buộc <b>trên ' + free(0) + '/tháng</b> mới bắt đầu có thuế. Có 1 người phụ thuộc: trên ' + free(1) + '. Có 2 người: trên ' + free(2) + '.</p>' +
      '<p>Tính theo năm: tổng lương, thù lao cả năm sau bảo hiểm không quá ' + tr(R.personalMonthly * 12) + ' (chưa có người phụ thuộc) thì cả năm không phải nộp thuế. Nếu trong năm đã bị tạm trừ thì quyết toán để nhận lại.</p>',
    src: [S.nq110, S.nd253('Điều 46')], rel: ['Mức giảm trừ gia cảnh là bao nhiêu?', 'Biểu thuế lũy tiến 5 bậc như thế nào?'],
  });
  qa.push({
    id: 'bieu-thue', q: 'Biểu thuế lũy tiến 5 bậc như thế nào?', guide: 'cong-thuc',
    k: ['bieu thue', 'luy tien', '5 bac', 'thue suat', 'bac thue', 'cac bac', 'may bac'],
    t: ['thuế suất thuế tncn là bao nhiêu phần trăm', 'biểu lũy tiến từng phần'],
    a: '<p>Từ kỳ tính thuế 2026, thu nhập tính thuế mỗi tháng chia ' + R.brackets.length + ' bậc:</p>' + bracketTable(R) +
      '<p>Mỗi bậc chỉ áp cho phần thu nhập nằm trong bậc đó. Tính cả năm thì các mốc nhân 12.</p>',
    src: [S.bac5], rel: ['Thuế TNCN tính như thế nào?'],
  });
  qa.push({
    id: 'cong-thuc', q: 'Thuế TNCN tính như thế nào?', guide: 'cong-thuc',
    k: ['thue tncn tinh nhu the nao', 'thue tinh nhu the nao', 'tinh thue nhu the nao', 'thue tinh the nao', 'tinh thue the nao', 'cach tinh thue', 'cong thuc', 'thu nhap tinh thue', 'cach tinh'],
    t: ['công thức tính thuế thu nhập cá nhân', 'thu nhập tính thuế là gì'],
    a: '<p><b>Thu nhập tính thuế</b> = tổng lương, tiền công (gồm thù lao vãng lai) − bảo hiểm bắt buộc − giảm trừ gia cảnh − các khoản giảm trừ khác.</p>' +
      '<p><b>Thuế</b> = thu nhập tính thuế × biểu lũy tiến ' + R.brackets.length + ' bậc.</p>' +
      '<p>Ví dụ lương ' + tr(EX.wage) + '/tháng, bảo hiểm ' + tr(EX.ins) + ', chưa có người phụ thuộc: thu nhập tính thuế tháng ' + tr(exM.taxable) + ' → ' + tierText(exM.tiers) + ' → <b>' + d(exM.tax) + '</b>/tháng.</p>' +
      '<p>Muốn tính số của bạn, cứ hỏi kiểu “lương 25 triệu bảo hiểm 2,6tr đóng thuế bao nhiêu”.</p>',
    src: [S.bac5, S.nd253('Điều 46')], rel: ['Biểu thuế lũy tiến 5 bậc như thế nào?', 'Mức giảm trừ gia cảnh là bao nhiêu?'],
  });
  qa.push({
    id: 'tam-khau-tru', q: 'Vì sao tháng nào công ty cũng trừ thuế?', guide: 'tong-quan',
    k: ['tam khau tru', 'cong ty tru thue', 'tru thue hang thang', 'khau tru hang thang', 'thang nao cung tru', 'tam tru'],
    t: ['tạm khấu trừ thuế là gì', 'sao công ty trừ thuế hàng tháng'],
    a: '<p>Đó là <b>tạm khấu trừ</b>: nơi trả lương tính thuế của riêng tháng đó theo biểu lũy tiến rồi nộp thay bạn. Số chính thức được tính lại trên thu nhập cả năm khi quyết toán.</p>' +
      '<p>Vì vậy tháng lương cao bất thường (thưởng, truy lĩnh) có thể bị trừ nhiều, và cuối năm thường được hoàn lại một phần.</p>',
    src: [S.nd253('Điều 50, 51')], rel: ['Thuế TNCN tính như thế nào?'],
  });
  qa.push({
    id: 'vang-lai', q: 'Thù lao vãng lai bị trừ 10% khi nào?', guide: 'vang-lai',
    k: ['vang lai', '10%', 'khau tru 10', 'tru 10', 'thu lao', 'cong tac vien', 'duoi 3 thang', 'khong ky hop dong', 'thinh giang', 'thoi vu'],
    t: ['thu nhập vãng lai là gì', 'cộng tác viên có bị trừ thuế không'],
    a: '<p>Khi bạn nhận tiền công, thù lao từ nơi không ký hợp đồng lao động hoặc hợp đồng dưới 3 tháng:</p>' +
      '<ul><li>Từ 01/7/2026: mỗi lần trả từ <b>' + tr(C.after) + '</b> trở lên bị khấu trừ ' + C.ratePct + '% (trước đó mốc là ' + tr(C.before) + ').</li>' +
      '<li>Dưới ' + tr(C.after) + '/lần: không khấu trừ, trừ khi bạn yêu cầu.</li>' +
      '<li>Khoản này vẫn cộng vào thu nhập cả năm để tính lại khi quyết toán.</li></ul>',
    src: [S.nd253('Điều 50'), S.nd253hl], rel: ['Vì sao tháng nào công ty cũng trừ thuế?'],
  });
  qa.push({
    id: 'y-te', q: 'Chi phí khám chữa bệnh có được giảm trừ không?', guide: 'giam-tru-khac',
    k: ['y te', 'kham benh', 'chua benh', 'vien phi', 'kham chua benh', 'tien thuoc', 'nam vien'],
    t: ['viện phí có được trừ thuế không', 'chi phí y tế giảm trừ tối đa bao nhiêu'],
    a: '<p>Có, từ kỳ tính thuế 2026: tối đa <b>' + tr(R.caps.yte) + '/năm</b>, tính cho bạn và người phụ thuộc.</p>' +
      '<ul><li>Khám chữa bệnh tại cơ sở trong nước, thuộc danh mục bảo hiểm y tế chi trả.</li><li>Hoá đơn ghi thông tin của bạn hoặc người phụ thuộc; khoản đã được nguồn khác chi trả thì không tính.</li>' +
      '<li>Không chuyển phần chưa trừ sang năm sau. Phải tự quyết toán mới được trừ.</li></ul><p>Năm 2025 trở về trước chưa có khoản này.</p>',
    src: [S.nd253('Điều 49, Điều 51 khoản 3')], rel: ['Học phí có được giảm trừ không?'],
  });
  qa.push({
    id: 'giao-duc', q: 'Học phí có được giảm trừ không?', guide: 'giam-tru-khac',
    k: ['hoc phi', 'giao duc', 'chi phi giao duc', 'dao tao', 'tien hoc', 'di hoc', 'hoc cao hoc'],
    t: ['tiền học của con có được trừ thuế không', 'chi phí giáo dục giảm trừ bao nhiêu'],
    a: '<p>Có, từ kỳ tính thuế 2026: tối đa <b>' + tr(R.caps.giaoduc) + '/năm</b>, tính cho bạn và người phụ thuộc, học tại cơ sở giáo dục trong nước.</p>' +
      '<p>Cần hoá đơn ghi thông tin của bạn hoặc người phụ thuộc. Không chuyển sang năm sau. Phải tự quyết toán mới được trừ. Năm 2025 trở về trước chưa có khoản này.</p>',
    src: [S.nd253('Điều 49, Điều 51 khoản 3')], rel: ['Chi phí khám chữa bệnh có được giảm trừ không?'],
  });
  qa.push({
    id: 'tu-thien', q: 'Tiền từ thiện có được trừ thuế không?', guide: 'giam-tru-khac',
    k: ['tu thien', 'nhan dao', 'khuyen hoc', 'ung ho', 'quyen gop', 'dong gop'],
    t: ['ủng hộ quỹ từ thiện có được giảm trừ', 'đóng góp nhân đạo'],
    a: '<p>Có. Khoản đóng góp từ thiện, nhân đạo, khuyến học được trừ theo số tiền trên chứng từ của nơi nhận.</p>' +
      '<p>Lưu ý: muốn được trừ khoản này thì bạn phải <b>tự quyết toán</b> thuế với cơ quan thuế.</p>',
    src: [S.nd253('Điều 49, Điều 51 khoản 3'), S.vbhn103], rel: ['Chi phí khám chữa bệnh có được giảm trừ không?'],
  });
  qa.push({
    id: 'huu-tri', q: 'Bảo hiểm nhân thọ, hưu trí tự nguyện được trừ bao nhiêu?', guide: 'giam-tru-khac',
    k: ['nhan tho', 'huu tri', 'bao hiem nhan tho', 'quy huu tri', 'huu tri tu nguyen', 'huu tri bo sung'],
    t: ['đóng bảo hiểm nhân thọ có được giảm thuế', 'quỹ hưu trí tự nguyện'],
    a: '<p>Từ kỳ tính thuế 2026: bảo hiểm hưu trí bổ sung, quỹ hưu trí tự nguyện và bảo hiểm nhân thọ cộng lại được trừ tối đa <b>' + tr(R.caps.huutri / 12) + '/tháng</b>, tính cả phần công ty đóng cho bạn.</p>' +
      '<p>Năm 2025 trở về trước: chỉ hưu trí tự nguyện, tối đa ' + tr(R0.caps.huutri / 12) + '/tháng; bảo hiểm nhân thọ chưa được trừ.</p>',
    src: [S.nd253('Điều 46 khoản 2 điểm a')],
  });
  qa.push({
    id: 'du-12-thang', q: 'Chỉ đi làm vài tháng có được giảm trừ đủ 12 tháng không?', guide: 'nguoi-phu-thuoc',
    k: ['du 12 thang', 'vai thang', 'nghi viec', 'that nghiep', 'moi di lam', 'di lam giua nam', 'lam may thang'],
    t: ['nghỉ việc giữa năm thì giảm trừ thế nào', 'mới đi làm vài tháng'],
    a: '<p>Có. Giảm trừ cho bản thân được tính <b>đủ 12 tháng</b> khi quyết toán (' + tr(R.personalMonthly * 12) + '/năm), kể cả trong năm bạn chỉ có thu nhập vài tháng.</p>' +
      '<p>Vì vậy người đi làm không trọn năm thường bị tạm trừ nhiều hơn số thuế thật, và quyết toán sẽ được hoàn.</p>',
    src: [S.nd253('Điều 48 khoản 1 điểm b')], rel: ['Lương bao nhiêu thì phải đóng thuế?'],
  });
  qa.push({
    id: 'nam-2025', q: 'Quyết toán thuế năm 2025 dùng mức nào?', guide: 'nam-truoc',
    k: ['nam 2025', '7 bac', 'bieu thue 7 bac', 'bieu 7 bac', 'luat cu', 'quy dinh cu', 'nam 2024', 'truoc 2026'],
    t: ['quyết toán năm 2025 theo luật cũ hay mới', 'biểu thuế 7 bậc còn áp dụng không'],
    a: '<p>Thu nhập của năm 2025 trở về trước vẫn tính theo quy định cũ: giảm trừ bản thân ' + tr(R0.personalMonthly) + '/tháng, người phụ thuộc ' + tr(R0.dependentMonthly) + '/tháng, biểu thuế ' + R0.brackets.length + ' bậc.</p>' +
      '<p>Mức ' + tr(R.personalMonthly) + ' và biểu ' + R.brackets.length + ' bậc chỉ áp dụng từ kỳ tính thuế 2026. Trong app, chọn năm ở góc trên: app tự dùng đúng quy định của năm đó.</p>',
    src: [S.cv1296, S.nq954, S.vbhn103],
  });
  qa.push({
    id: 'kinh-doanh', q: 'Kinh doanh doanh thu bao nhiêu thì phải nộp thuế?', guide: 'kinh-doanh',
    k: ['ho kinh doanh', 'ca nhan kinh doanh', 'doanh thu bao nhieu', 'kinh doanh', '1 ty', 'ban hang online'],
    t: ['hộ kinh doanh có phải nộp thuế tncn không', 'cá nhân kinh doanh nộp thuế thế nào'],
    a: '<p>Từ năm 2026, hộ và cá nhân kinh doanh có doanh thu <b>không quá ' + tr(R.business.threshold) + '/năm</b> không phải nộp thuế TNCN. Vượt mức thì thuế tính trên <b>phần doanh thu vượt</b>.</p>' +
      '<p>Năm 2025 trở về trước: ngưỡng là ' + tr(R0.business.threshold) + '/năm, vượt thì tính trên toàn bộ doanh thu.</p>' +
      '<p>Ngưỡng này dành cho người <b>có đăng ký kinh doanh</b>. Năm 2026 và 2027 số thuế này được giảm 30% nếu doanh thu không quá 10 tỷ. App ước tính theo tỷ lệ ' + R.business.ratePct + '% của ngành dịch vụ và đã trừ khoản giảm đó; ngành khác có tỷ lệ khác.</p>',
    src: [S.nd141, S.nd398, S.bcp1ty, S.tt40], rel: ['Làm freelance chưa đăng ký kinh doanh thì đóng thuế thế nào?'],
  });
  qa.push({
    id: 'freelance', q: 'Làm freelance chưa đăng ký kinh doanh thì đóng thuế thế nào?', guide: 'kinh-doanh',
    k: ['freelance', 'freelancer', 'lam tu do', 'chua dang ky kinh doanh', 'khong dang ky kinh doanh', 'kol', 'koc', 'nhan job', 'nhan viec ngoai'],
    t: ['freelancer đóng thuế thế nào', 'làm tự do không đăng ký kinh doanh có phải nộp thuế'],
    a: '<p>Nếu bạn <b>không đăng ký kinh doanh, không đăng ký thuế cho hoạt động kinh doanh</b>, thù lao nhận được xếp vào thu nhập từ <b>tiền lương, tiền công</b>: cộng chung với lương để tính theo biểu lũy tiến, và nơi trả áp quy tắc khấu trừ ' + C.ratePct + '% như thù lao vãng lai.</p>' +
      '<p>Ngưỡng doanh thu ' + tr(R.business.threshold) + '/năm không nộp thuế chỉ dành cho hộ, cá nhân <b>có</b> đăng ký kinh doanh.</p>' +
      '<p>Trong app: nhập các khoản này ở loại <b>Vãng lai</b>.</p>',
    src: [S.nd253d8, S.bcpFree], rel: ['Thù lao vãng lai bị trừ 10% khi nào?', 'Kinh doanh doanh thu bao nhiêu thì phải nộp thuế?'],
  });
  qa.push({
    id: 'mien-thue', q: 'Những khoản thu nhập nào không bị tính thuế?', guide: 'mien-thue',
    k: ['mien thue', 'khong chiu thue', 'khong bi tinh thue', 'khong tinh thue', 'lai tien gui', 'lai ngan hang', 'lai tiet kiem', 'luong huu', 'kieu hoi', 'hoc bong', 'boi thuong bao hiem', 'thua ke', 'qua tang', 'lai hop dong bao hiem nhan tho', 'lai bao hiem nhan tho'],
    t: ['lãi tiền gửi ngân hàng có bị đánh thuế không', 'lương hưu có phải đóng thuế tncn không'],
    a: '<p>Những khoản thường gặp <b>không</b> tính thuế TNCN:</p><ul>' +
      '<li>Lãi tiền gửi ngân hàng, lãi hợp đồng bảo hiểm nhân thọ.</li><li>Lương hưu do Quỹ bảo hiểm xã hội trả.</li>' +
      '<li>Tiền làm đêm, làm thêm giờ đúng quy định của pháp luật lao động.</li><li>Kiều hối, học bổng, tiền bồi thường bảo hiểm.</li>' +
      '<li>Nhà đất thừa kế, tặng cho giữa vợ chồng, cha mẹ đẻ với con đẻ.</li><li>Tiền ăn giữa ca đến 1,2 triệu/tháng (từ 01/7/2026).</li></ul>',
    src: [S.nd253mien, S.nd253d8], rel: ['Tiền làm thêm giờ, làm đêm có bị tính thuế không?', 'Tiền ăn trưa có bị tính thuế không?'],
  });
  qa.push({
    id: 'lam-them-gio', q: 'Tiền làm thêm giờ, làm đêm có bị tính thuế không?', guide: 'mien-thue',
    k: ['lam them gio', 'tang ca', 'lam dem', 'them gio', 'ngoai gio', 'lam ban dem', 'ca dem'],
    t: ['tiền tăng ca có tính thuế không', 'lương làm ban đêm có được miễn thuế'],
    a: '<p>Theo quy định mới, tiền lương làm việc ban đêm, làm thêm giờ được miễn thuế <b>toàn bộ</b> nếu làm đúng điều kiện và thời gian của pháp luật lao động. Phần vượt mức quy định vẫn tính vào thu nhập chịu thuế.</p>' +
      '<p>Quy định cũ chỉ miễn phần được trả cao hơn so với giờ làm bình thường.</p>',
    src: [{ t: 'NĐ 253/2026/NĐ-CP, Điều 26 khoản 1 và 3', u: U.nd253c3 }], rel: ['Những khoản thu nhập nào không bị tính thuế?'],
  });
  qa.push({
    id: 'an-trua', q: 'Tiền ăn trưa có bị tính thuế không?', guide: 'mien-thue',
    k: ['an trua', 'an giua ca', 'phu cap an', 'tien an', 'com trua', 'phu cap dien thoai', 'trang phuc', 'phu cap'],
    t: ['phụ cấp ăn giữa ca bao nhiêu thì không tính thuế', 'phụ cấp điện thoại có tính thuế không'],
    a: '<p>Tiền ăn giữa ca, ăn trưa <b>không tính thuế đến 1,2 triệu/người/tháng</b> (từ 01/7/2026); phần vượt bị tính thuế. Nếu công ty tự nấu, mua suất ăn hoặc phát phiếu ăn thì không tính.</p>' +
      '<p>Khoản khoán điện thoại, trang phục phục vụ công việc: không tính trong phạm vi mức quy định, phần vượt thì tính.</p>',
    src: [{ t: 'NĐ 253/2026/NĐ-CP, Điều 8 khoản 2 điểm đ, g', u: U.nd253c2 }], rel: ['Những khoản thu nhập nào không bị tính thuế?'],
  });
  qa.push({
    id: 'quyet-toan-la-gi', q: 'Quyết toán thuế là gì?', guide: 'quyet-toan',
    k: ['quyet toan la gi', 'quyet toan thue la gi', 'quyet toan'],
    t: ['quyết toán thuế tncn nghĩa là gì'],
    a: '<p>Là việc tính lại thuế của <b>cả năm</b> rồi so với số đã bị tạm khấu trừ trong năm. Thuế cả năm lớn hơn thì nộp thêm, nhỏ hơn thì được hoàn.</p>' +
      '<p>Có ba hướng: không phải quyết toán, uỷ quyền cho công ty làm thay, hoặc tự làm trên ứng dụng thuế.</p>',
    src: [S.qt], rel: ['Trường hợp nào không phải quyết toán thuế?', 'Khi nào phải quyết toán thuế?'],
  });
  qa.push({
    id: 'khong-quyet-toan', q: 'Trường hợp nào không phải quyết toán thuế?', guide: 'quyet-toan',
    k: ['khong phai quyet toan', 'khong can quyet toan', 'mien quyet toan', 'co phai quyet toan', 'co can quyet toan', 'ai phai quyet toan', 'bat buoc quyet toan', 'phai tu quyet toan'],
    t: ['tôi có phải quyết toán thuế không', 'ai phải tự quyết toán thuế'],
    a: '<p><b>Không phải quyết toán</b> khi:</p><ul>' +
      '<li>Số thuế phải nộp cả năm nhỏ hơn số đã tạm nộp và bạn không đề nghị hoàn hay bù trừ.</li>' +
      '<li>Thu nhập vãng lai thêm ở nơi khác bình quân không quá ' + tr(R.casualNoSettleMonthly) + '/tháng, đã bị khấu trừ ' + C.ratePct + '%: không phải quyết toán phần này.</li></ul>' +
      '<p><b>Phải tự quyết toán</b> khi muốn trừ từ thiện, y tế, học phí; hoặc còn phải nộp thêm, hay muốn hoàn thuế mà không đủ điều kiện uỷ quyền cho công ty (ví dụ có lương từ hai nơi).</p>',
    src: [S.qt], rel: ['Khi nào được uỷ quyền cho công ty quyết toán thay?', 'Khi nào phải quyết toán thuế?'],
  });
  qa.push({
    id: 'han-quyet-toan', q: 'Khi nào phải quyết toán thuế?', guide: 'quyet-toan',
    k: ['han quyet toan', 'khi nao phai quyet toan', 'khi nao quyet toan', 'han nop to khai', 'han chot', 'thoi han quyet toan', 'han cuoi', 'ngay nao', 'deadline', 'han nop'],
    t: ['hạn quyết toán thuế tncn là ngày nào', 'thời hạn quyết toán thuế năm 2026'],
    a: '<p>Tự quyết toán: chậm nhất <b>ngày cuối cùng của tháng 4 năm sau</b>. Trùng ngày nghỉ thì dời sang ngày làm việc kế tiếp.</p>' +
      '<p>Thu nhập năm 2026: hạn 30/4/2027; ngày này là ngày nghỉ lễ nên dời sang ngày làm việc đầu tiên sau kỳ nghỉ.</p>' +
      '<p>Nếu uỷ quyền cho công ty: công ty nộp chậm nhất ngày cuối tháng 3 năm sau. Nộp trễ mà kết quả là được hoàn thuế thì không bị phạt.</p>',
    src: [S.han, S.phat], rel: ['Trường hợp nào không phải quyết toán thuế?', 'Tự quyết toán thuế trên điện thoại thế nào?'],
  });
  qa.push({
    id: 'uy-quyen', q: 'Khi nào được uỷ quyền cho công ty quyết toán thay?', guide: 'quyet-toan',
    k: ['uy quyen', 'quyet toan thay', 'cong ty quyet toan', 'uy quyen quyet toan', '08 uq qtt tncn', 'nho cong ty'],
    t: ['uỷ quyền quyết toán thuế cần điều kiện gì', 'công ty quyết toán thay được không'],
    a: '<p>Khi bạn chỉ có lương từ <b>một nơi</b>, hợp đồng lao động từ 3 tháng trở lên và đang làm ở đó lúc quyết toán (kể cả chưa làm đủ 12 tháng).</p>' +
      '<p>Có thêm thu nhập vãng lai nơi khác bình quân không quá ' + tr(R.casualNoSettleMonthly) + '/tháng, đã bị khấu trừ ' + C.ratePct + '%, thì vẫn được uỷ quyền.</p>' +
      '<p>Cách làm: nộp cho công ty giấy uỷ quyền mẫu 08/UQ-QTT-TNCN. Lưu ý: đã uỷ quyền thì không trừ được từ thiện, y tế, học phí, vì các khoản đó phải tự quyết toán.</p>',
    src: [S.qt, S.tt89], rel: ['Trường hợp nào không phải quyết toán thuế?'],
  });
  qa.push({
    id: 'tu-quyet-toan', q: 'Tự quyết toán thuế trên điện thoại thế nào?', guide: 'cach-khai',
    k: ['tu quyet toan', 'etax', 'etax mobile', 'cach quyet toan', 'cach khai', 'khai thue', 'to khai', 'nop to khai', 'quyet toan online', 'quyet toan tren dien thoai', '02 qtt tncn', 'lam quyet toan', 'cac buoc quyet toan'],
    t: ['cách tự quyết toán thuế tncn online', 'khai thuế trên etax mobile như thế nào'],
    a: '<p>Trên ứng dụng eTax Mobile (đăng nhập bằng tài khoản định danh VNeID):</p><ol>' +
      '<li>Mở “Hỗ trợ quyết toán thuế TNCN”, chọn “Hỗ trợ lập tờ khai quyết toán”.</li><li>Chọn năm, tra cứu, tạo tờ khai 02/QTT-TNCN gợi ý.</li>' +
      '<li>Kiểm tra số liệu, bổ sung người phụ thuộc.</li><li>Nếu nộp thừa: chọn hoàn về tài khoản ngân hàng hoặc bù trừ.</li><li>Đính kèm chứng từ, nộp tờ khai, nhập OTP.</li></ol>' +
      '<p>Mở app này bên cạnh để đối chiếu thu nhập và số thuế đã bị trừ.</p>',
    src: [S.etax, S.tt89, S.vneid], rel: ['Khi nào phải quyết toán thuế?', 'Làm sao để được hoàn thuế?'],
  });
  qa.push({
    id: 'hoan-thue', q: 'Làm sao để được hoàn thuế?', guide: 'sau-to-khai',
    k: ['hoan thue', 'duoc hoan', 'nop thua', 'hoan lai', 'bao lau thi duoc hoan', 'nhan tien hoan', 'tien hoan', 'tru thua', 'bi tru thua', 'lay lai'],
    t: ['bị trừ thừa thuế thì lấy lại thế nào', 'hoàn thuế tncn mất bao lâu'],
    a: '<p>Bạn làm quyết toán và đề nghị hoàn ngay trên tờ khai 02/QTT-TNCN: chọn hoàn về tài khoản ngân hàng, hoặc bù trừ sang kỳ sau.</p>' +
      '<ul><li>Cơ quan thuế thông báo tiếp nhận trong 3 ngày làm việc; hồ sơ thuộc diện hoàn trước, kiểm tra sau được giải quyết chậm nhất 6 ngày làm việc kể từ đó.</li>' +
      '<li>Số nộp thừa từ 50.000 đ trở xuống thì bù trừ, không hoàn.</li><li>Nộp tờ khai trễ mà có số thuế được hoàn thì không bị phạt.</li></ul>',
    src: [S.hoan, S.phat, S.etax], rel: ['Tự quyết toán thuế trên điện thoại thế nào?'],
  });
  qa.push({
    id: 'phat', q: 'Nộp tờ khai hoặc nộp thuế trễ thì bị phạt thế nào?', guide: 'sau-to-khai',
    k: ['bi phat', 'phat bao nhieu', 'nop tre', 'tre han', 'qua han', 'cham nop', 'tien cham nop', 'cham nop thue', 'tien cham nop thue', 'cham nop tien thue', 'nop cham', 'tien phat', 'muc phat', 'lai cham nop', 'quen quyet toan'],
    t: ['quá hạn quyết toán thuế bị phạt bao nhiêu', 'tiền chậm nộp thuế tính thế nào'],
    a: '<p><b>Nộp tờ khai trễ</b> (mức với cá nhân): 1 đến 30 ngày phạt 1 đến 2,5 triệu; 31 đến 60 ngày 2,5 đến 4 triệu; 61 đến 90 ngày 4 đến 7,5 triệu; trên 90 ngày có phát sinh thuế phải nộp 7,5 đến 12,5 triệu. Trễ 1 đến 5 ngày có tình tiết giảm nhẹ thì cảnh cáo.</p>' +
      '<p><b>Không phạt</b> nếu bạn trực tiếp quyết toán và có số thuế được hoàn.</p>' +
      '<p><b>Nộp tiền thuế trễ</b>: tính tiền chậm nộp 0,03% mỗi ngày trên số tiền chậm.</p>',
    src: [S.phat, S.qlt108], rel: ['Khi nào phải quyết toán thuế?'],
  });
  qa.push({
    id: 'nguoi-phu-thuoc', q: 'Ai được tính là người phụ thuộc?', guide: 'nguoi-phu-thuoc',
    k: ['nguoi phu thuoc', 'npt', 'phu thuoc', 'nuoi con', 'nuoi cha me', 'nuoi bo me', 'con nho'],
    t: ['bố mẹ có được tính là người phụ thuộc không', 'điều kiện người phụ thuộc'],
    a: '<ul><li>Con dưới 18 tuổi; con từ 18 tuổi bị khuyết tật, không có khả năng lao động.</li>' +
      '<li>Con đang học đại học, cao đẳng, trung cấp, học nghề, có thu nhập trong mức cho phép.</li>' +
      '<li>Vợ hoặc chồng, cha mẹ đẻ, cha mẹ vợ hoặc chồng, cha dượng, mẹ kế: ngoài tuổi lao động, hoặc không có khả năng lao động, và có thu nhập trong mức cho phép.</li>' +
      '<li>Người khác không nơi nương tựa mà bạn trực tiếp nuôi dưỡng.</li></ul>' +
      '<p>Mức thu nhập cho phép: bình quân không quá 3 triệu/tháng từ mọi nguồn. Mỗi người phụ thuộc được giảm trừ ' + tr(R.dependentMonthly) + '/tháng.</p>',
    src: [S.gtgc, S.tt87], rel: ['Đăng ký người phụ thuộc thế nào?'],
  });
  qa.push({
    id: 'dang-ky-npt', q: 'Đăng ký người phụ thuộc thế nào?', guide: 'nguoi-phu-thuoc',
    k: ['dang ky nguoi phu thuoc', 'dang ky npt', 'dang ky giam tru', 'dang ky giam tru gia canh', '20 dkt', 'khai nguoi phu thuoc', 'them nguoi phu thuoc', 'han dang ky'],
    t: ['thủ tục đăng ký người phụ thuộc', 'đăng ký giảm trừ gia cảnh cho con'],
    a: '<p>Tự đăng ký với cơ quan thuế bằng tờ khai mẫu <b>20-ĐKT</b>, hoặc nhờ nơi trả lương đăng ký thay.</p>' +
      '<p>Hạn: kèm hồ sơ chứng minh, <b>trước ngày 31/12 của năm tính thuế</b>. Đăng ký một lần, dùng cho các năm sau nếu không thay đổi.</p>' +
      '<p>Từ khi đăng ký bạn được tạm tính giảm trừ hằng tháng. Nếu trong năm chưa được tính thì được tính kể từ tháng phát sinh nghĩa vụ nuôi dưỡng.</p>' +
      '<p>Trong app: bấm ⚙ rồi chọn số người phụ thuộc.</p>',
    src: [S.tt90dk, S.gtgc], rel: ['Ai được tính là người phụ thuộc?'],
  });
  qa.push({
    id: 'ma-so-thue', q: 'Mã số thuế cá nhân của tôi là gì?', guide: 'giay-to',
    k: ['ma so thue', 'mst', 'can cuoc', 'cccd', 'so dinh danh', 'vneid', 'tra cuu ma so thue', 'dang nhap', 'dang nhap etax'],
    t: ['mã số thuế có phải số căn cước không', 'đăng nhập etax bằng vneid'],
    a: '<p>Cá nhân dùng <b>số định danh cá nhân</b> (12 số trên căn cước) làm mã số thuế. Đăng nhập ứng dụng thuế bằng tài khoản định danh điện tử VNeID.</p>' +
      '<p>Nếu thông tin đăng ký thuế không khớp với Cơ sở dữ liệu quốc gia về dân cư, bạn cần cập nhật cho khớp trước.</p>',
    src: [S.tt90mst, S.vneid],
  });
  qa.push({
    id: 'chung-tu', q: 'Chứng từ khấu trừ thuế là gì, lấy ở đâu?', guide: 'giay-to',
    k: ['chung tu khau tru', 'chung tu', 'giay khau tru', 'xin chung tu', 'xac nhan khau tru'],
    t: ['xin chứng từ khấu trừ thuế ở đâu', 'chứng từ khấu trừ thuế tncn điện tử'],
    a: '<p>Là giấy xác nhận nơi trả thu nhập đã trừ của bạn bao nhiêu thuế, nay ở dạng <b>điện tử</b>: nơi trả lập rồi gửi cho bạn và cho cơ quan thuế.</p>' +
      '<ul><li>Hợp đồng từ 3 tháng: một chứng từ cho cả năm.</li><li>Thù lao vãng lai: cấp theo từng lần khấu trừ khi bạn yêu cầu.</li>' +
      '<li>Nếu uỷ quyền cho công ty quyết toán thay thì công ty không cấp.</li></ul>' +
      '<p>eTax Mobile cũng cho xem thu nhập và thuế mà các nơi trả đã kê khai cho bạn.</p>',
    src: [S.chungtu, S.hdqt],
  });
  qa.push({
    id: 'app-du-lieu', q: 'Dữ liệu của tôi lưu ở đâu, có an toàn không?', app: true,
    k: ['du lieu', 'luu o dau', 'an toan khong', 'bao mat', 'sao luu', 'mat du lieu', 'doi dien thoai', 'doi may', 'lo thong tin'],
    t: ['đổi điện thoại thì dữ liệu có mất không', 'app có gửi dữ liệu đi đâu không'],
    a: '<p>Mọi khoản bạn nhập chỉ nằm trong <b>bộ nhớ trình duyệt của chính máy này</b>. App không có máy chủ, không tài khoản, không gửi số liệu đi đâu (trang được khoá không cho gọi mạng).</p>' +
      '<p>Vì thế đổi máy, xoá dữ liệu trình duyệt là mất. Hãy vào <a href="#caidat" data-close>Cài đặt</a> bấm <b>Sao lưu</b> thỉnh thoảng để giữ một file dự phòng; sang máy mới bấm <b>Khôi phục</b> và chọn file đó.</p>',
  });
  qa.push({
    id: 'app-chinh-xac', q: 'Số thuế app tính có chính xác không?', app: true,
    k: ['chinh xac khong', 'co dung khong', 'tin duoc khong', 'uoc tinh', 'sai so', 'app tinh'],
    t: ['app tính có đúng không', 'số ước tính có tin được không'],
    a: '<p>Phép tính đúng tới từng đồng theo công thức và biểu thuế của năm tương ứng, với <b>số liệu bạn đã nhập</b>.</p>' +
      '<p>Nó là số <b>ước tính</b> vì: năm chưa hết thì thu nhập còn thay đổi; số thuế đã bị trừ lấy theo bạn nhập (nên đối chiếu chứng từ khấu trừ); và số chính thức là số trên tờ khai quyết toán được cơ quan thuế chấp nhận.</p>',
  });

  root.KB = {
    updated: '22/12/2026',
    lead: 'Đọc khoảng 10 phút là hình dung được thuế thu nhập cá nhân vận hành thế nào với người đi làm. Mục nào cũng ghi căn cứ; con số lấy chung một nguồn với công thức của app.',
    foot: 'Đây là bản tóm tắt để dễ hiểu, không thay thế văn bản luật hay hướng dẫn của cơ quan thuế. Trường hợp đặc biệt, hãy hỏi cơ quan thuế quản lý bạn.',
    sites: ['gdt.gov.vn', 'mof.gov.vn', 'chinhphu.vn', 'vbpl.vn', 'thuvienphapluat.vn'],
    quick: ['Lương 30 triệu bảo hiểm 3,15tr đóng thuế bao nhiêu?', 'Trường hợp nào không phải quyết toán thuế?', 'Khi nào phải quyết toán thuế?', 'Thù lao vãng lai bị trừ 10% khi nào?', 'Những khoản thu nhập nào không bị tính thuế?'],
    guide: guide, qa: qa,
  };
})(typeof window !== 'undefined' ? window : this);

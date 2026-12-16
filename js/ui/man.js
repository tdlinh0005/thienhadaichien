/* UI — các màn hình chính (tách từ ui.js) */
'use strict';
var G = window.G, U = window.U, APP = window.APP;

/* ======================================================================
 * MÀN: TỔNG QUAN
 * ==================================================================== */
U.loTrinh = function (planet, chiTiet) {
  if (!planet || !planet.b) return '';
  var moc = [
    ['metalMine', 'Tăng nguồn Kim Loại để xây công trình.'],
    ['solar', 'Cấp điện cho các mỏ. Kiểm tra công suất sau mỗi lần mở rộng.'],
    ['crystalMine', 'Tích Thạch Anh cho các dự án tiếp theo.'],
    ['farm', 'Bổ sung Thực Phẩm cho dân cư.']
  ];
  var xong = 0, tiep = '', loTiep = '', ds = '';
  moc.forEach(function (buoc) {
    var id = buoc[0], ten = G.B(id).ten;
    var daCo = planet.b[id] > 0;
    var doi = (planet.qB || []).findIndex(function (item) { return item.id === id; });
    var nhan = daCo ? 'Đã có' : doi === 0 ? 'Đang xây' : doi > 0 ? 'Chờ xây' : 'Chưa xây';
    if (daCo) xong++;
    else if (!tiep && doi < 0) { tiep = 'Tiếp theo: ' + ten; loTiep = id; }
    if (chiTiet) ds += '<li><b>' + U.esc(ten) + '</b> · <span class="' + (daCo ? 'luc' : 'mo') + '">' +
      nhan + '</span><br>' + buoc[1] + '</li>';
  });
  var nhan = U.st().daNhanTanThu;
  if (!chiTiet && xong === moc.length && nhan) return '';
  var thuong = nhan ? 'Đế quốc đã nhận thưởng.' : 'Thưởng ' + G.thuongTanThu + ' Galana một lần cho cả đế quốc.';
  if (!nhan && xong === moc.length)
    thuong += ' <button class="nut oke" data-act="nhan-tan-thu">Nhận thưởng</button>';
  var dich = xong === moc.length ? 'tainguyen' : 'congtrinh';
  return '<section class="panel lo-trinh"><h2>Khởi đầu · ' + U.esc(planet.ten) +
    ' <span class="tq-dem">' + xong + '/' + moc.length + '</span></h2><div class="noi">' +
    (chiTiet ? '<ol>' + ds + '</ol>' : '') + '<b>' + (tiep || (xong === moc.length ?
      'Đã đủ bốn công trình. Kiểm tra điện và thực phẩm.' : 'Các công trình còn lại đã vào hàng đợi.')) +
    '</b><p>' + thuong + '</p><div class="tq-lenh-nhanh">' +
    '<button class="nut nho oke" data-act="den-viec" data-pi="' + U.pi +
    '" data-man="' + dich + '" data-lo-tiep="' + loTiep + '">' +
    (dich === 'tainguyen' ? 'Xem sản lượng' : 'Mở Công Trình') + '</button>' +
    (chiTiet ? '' : '<button class="nut nho" data-act="man" data-man="huongdan">Xem lộ trình</button>') +
    '</div></div></section>';
};

U.bangHuyHieu = function (st) {
  var daDat = st.huyHieu || {};
  var moc = [
    ['khoiDau', 'Người khai phá', 'Nhận thưởng khởi đầu', st.daNhanTanThu],
    ['nghienCuu', 'Nhà bác học', 'Hoàn thành nghiên cứu', Object.values(st.tech || {}).some(lv => lv > 0)],
    ['thuocDia', 'Nhà khai khẩn', 'Lập thuộc địa đầu tiên', (st.planets || []).length > 1],
    ['thuongGia', 'Thương gia', 'Bán hàng thành công'],
    ['tichLuy', 'Nhà tiết kiệm', 'Nhận lãi ngân hàng'],
    ['dauTu', 'Nhà đầu tư', 'Hoàn tất một kỳ đầu tư']
  ];
  if (APP.mp) moc.push(['thuongDoan', 'Thương đoàn', 'Khớp 10 lượt mua hoặc bán bằng Galana'],
    ['traoDoi', 'Đổi hàng', 'Hoàn thành hợp đồng đổi tài nguyên đầu tiên']);
  var so = 0;
  var hang = moc.map(function (item) {
    var luc = daDat[item[0]], dat = luc !== undefined || item[3];
    if (dat) so++;
    return '<li class="' + (dat ? 'dat' : '') + '"><b>' + item[1] + '</b><small>' + item[2] + '</small>' +
      '<small>' + (dat ? 'Đã đạt' + (luc !== undefined ? ' · ' + G.gio(luc * 1000) : '') : 'Chưa đạt') +
      '</small></li>';
  });
  return '<details class="so-de-quoc" id="huy-hieu"><summary>Huy hiệu · ' + so + '/' + moc.length +
    '</summary><ul class="huy-hieu">' + hang.join('') + '</ul></details>';
};

U.locHanhTinh = function () {
  var tim = document.getElementById('tim-hanh-tinh');
  if (!tim) return;
  var loc = document.getElementById('loc-hanh-tinh').value;
  U.boLocHT = { tim: tim.value, loc: loc };
  function gon(text) {
    return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').trim();
  }
  var ds = U.st().planets, tu = gon(tim.value), dem = 0;
  var matrix = document.getElementById('tq-ma-tran');
  matrix.querySelectorAll('.ma-tran-hanh-tinh,.tq-ma-tran-item').forEach(function (row) {
    var planet = ds[Number(row.dataset.pi)];
    var khop = gon(U.scopeHanhTinh(planet)).includes(tu) &&
      (!loc || (loc === 'canh' && row.dataset.canh === '1') || (loc === 'xay' && planet.qB.length > 0) ||
        (loc === 'thuocdia' && !planet.thuDo));
    row.hidden = !khop;
    if (khop && row.tagName === 'TR') dem++;
  });
  document.getElementById('ket-qua-ht').textContent = dem ? dem + '/' + ds.length + ' hành tinh' :
    'Không tìm thấy hành tinh';
};

U.bangNgay = function (st) {
  var homNay = G.soNgay(st), chuoi = G.diemDanhNgay(st);
  var viec = G.nhiemVuNgay.map(function (item) {
    var so = homNay.tienDo[item.id] || 0;
    var nut = homNay.daNhan[item.id] ? '<span class="luc">Đã nhận</span>' : so >= item.dich ?
      '<button class="nut oke" data-act="nhan-ngay" data-id="' + item.id + '">Nhận ' + item.thuong + ' GL</button>' :
      '<button class="nut" data-act="den-viec" data-man="' + item.man + '" data-viec="' + item.id + '">' +
        (item.id === 'cho' ? 'Mở chợ' : item.id === 'gui' ? 'Ngân hàng' : 'Xây dựng') + '</button>';
    return '<li><div><b>' + item.ten + '</b><small>' + so + '/' + item.dich + ' · ' + item.thuong +
      ' Galana</small></div>' + nut + '</li>';
  });
  return '<section class="panel bang-ngay"><h2>Nhiệm vụ hôm nay</h2><div class="noi">' +
    '<div class="diem-danh"><div><b>' + (chuoi.daNhan ? 'Đã điểm danh' : 'Điểm danh') + ' · ngày ' +
    chuoi.chuoi + '</b><small>Đổi ngày lúc 00:00 giờ Việt Nam · Còn ' + U.dem((homNay.ngay + 1) * 86400 - 25200) +
    '</small></div>' + (chuoi.daNhan ? '<span class="luc">+' + chuoi.thuong + ' GL</span>' :
      '<button class="nut oke" data-act="diem-danh">Điểm danh +' + chuoi.thuong + ' GL</button>') +
    '</div><ul>' + viec.join('') + '</ul></div></section>';
};

U.mucTieuDaiHan = function (st) {
  var planets = (st.planets || []).filter(Boolean);
  var soCT = planets.reduce(function (tong, planet) {
    return tong + Object.values(planet.b || {}).reduce(function (sum, count) { return sum + count; }, 0);
  }, 0);
  var cap = Object.values(st.tech || {}).reduce(function (sum, lv) { return sum + lv; }, 0);
  var muc = [
    ['Đô thị liên sao', 'công trình', soCT, 100],
    ['Vành đai thuộc địa', 'hành tinh', planets.length, 3],
    ['Viện khoa học', 'cấp nghiên cứu', cap, 25],
    ['Quỹ phát triển', 'GL gửi ngân hàng', Math.floor(st.nganHang?.soDu || 0), 100000]
  ];
  var dat = muc.filter(function (item) { return item[2] >= item[3]; }).length;
  return '<details class="so-de-quoc" id="muc-tieu"><summary>Mục tiêu dài hạn · ' + dat + '/' + muc.length +
    '</summary><div class="luoi muc-tieu">' + muc.map(function (item) {
      return '<div><b>' + item[0] + '</b><progress aria-label="' + item[0] + '" max="' + item[3] +
        '" value="' + Math.min(item[2], item[3]) + '"></progress><small>' + G.so(item[2]) + ' / ' +
        G.so(item[3]) + ' ' + item[1] + (item[2] >= item[3] ? ' · Đã đạt' : '') + '</small></div>';
    }).join('') + '</div><p class="mo">Theo trạng thái hiện tại, không cộng thưởng.</p></details>';
};

U.m_tongquan = function () {
  var st = U.st() || {}, planets = Array.isArray(st.planets) ? st.planets : [], p = U.ht();
  var d = null, bt = U.bt(st), dan = p && p.danSu ? p.danSu : null, Lp = null;
  try { d = G.diem(st); } catch (eDiem) { d = null; }
  if (p) try { Lp = G.loaiHT(st, p); } catch (eLoai) { Lp = null; }
  var fleets = Array.isArray(st.fleets) ? st.fleets : [], msgs = Array.isArray(st.msgs) ? st.msgs : [];
  var stats = st.stats || {}, maxThuocDia = null, kheHam = null, dangThamHiem = null;
  try { maxThuocDia = G.maxThuocDia(st); } catch (eMax) { maxThuocDia = null; }
  try { kheHam = G.khe(st); } catch (eKhe) { kheHam = null; }
  try { dangThamHiem = G.dangThamHiem(st); } catch (eTham) { dangThamHiem = null; }
  var alerts = U.tinhViecCanXuLy(st), top = alerts[0] || null, conLai = top ? alerts.slice(1) : alerts.slice();
  var summaries = [], i, j;
  for (i = 0; i < planets.length; i++) summaries.push(U.tomTatHanhTinh(st, planets[i], i, alerts));
  var tongDan = 0, tongUngHo = 0, coDan = 0;
  var coUngHo = 0;
  for (i = 0; i < planets.length; i++) if (planets[i] && planets[i].danSu) {
    var popTong = planets[i].danSu.population, ungHoTong = planets[i].danSu.supportBp;
    if (popTong !== null && popTong !== undefined && popTong !== '' && Number.isFinite(Number(popTong))) {
      tongDan += Number(popTong); coDan++;
    }
    if (ungHoTong !== null && ungHoTong !== undefined && ungHoTong !== '' && Number.isFinite(Number(ungHoTong))) {
      tongUngHo += Number(ungHoTong); coUngHo++;
    }
  }
  var h = '<div class="tongquan-workbench">';
  if (U.vangMat) {
    var moi = msgs.filter(function (tin) { return tin.t > U.vangMat.tu && tin.t <= U.vangMat.den; });
    h += '<section class="panel"><h2>Trong ' + G.tg(U.vangMat.den - U.vangMat.tu) + ' vắng mặt</h2>' +
      '<div class="noi">' + moi.length + ' tin mới trong hộp tin. ' +
      moi.slice(0, 3).map(function (tin) { return '<p>' + U.esc(tin.td) + '</p>'; }).join('') +
      '<div class="tq-lenh-nhanh"><button class="nut" data-act="man" data-man="tinnhan">Mở hộp tin</button>' +
      '<button class="nut" data-act="dong-tom-tat">Đóng tóm tắt</button></div></div></section>';
  }
  h += U.loTrinh(p, false) + '<div class="tongquan-tren">';

  /* Attention Queue: top alert đã nằm trên strip nên không lặp lại ở đây. */
  h += '<section id="tq-can-xu-ly" class="panel tq-can-xu-ly"><h2>Cần xử lý <span class="tq-dem">' +
    (top ? G.so(conLai.length) + ' còn lại · 1 ở dải' : G.so(conLai.length)) + '</span></h2><div class="noi">';
  if (!conLai.length) {
    h += '<div class="tq-empty"><b>' + (top ? 'Việc ưu tiên nhất đang ở Dải tình hình.' : 'Không có việc cần xử lý.') + '</b>' + // lint-allow-line
      '<span>' + (top ? 'Không còn việc khác trong hàng đợi.' : 'Các hệ thống đang trong ngưỡng bình thường.') + '</span></div>'; // lint-allow-line
  } else {
    var groups = [], groupByKey = {};
    for (i = 0; i < conLai.length; i++) {
      var a = conLai[i], gk = a.priority + '|' + a.scope;
      if (!groupByKey[gk]) { groupByKey[gk] = { priority: a.priority, scope: a.scope, items: [] }; groups.push(groupByKey[gk]); } // lint-allow-line
      groupByKey[gk].items.push(a);
    }
    var nhanP = ['Khẩn cấp', 'Cần xử lý', 'Cần chú ý', 'Thông tin'];
    h += '<div class="tq-viec-ds">';
    for (i = 0; i < groups.length; i++) {
      h += '<section class="tq-viec-nhom"><div class="tq-viec-nhom-tieu">P' + groups[i].priority + ' · ' + nhanP[groups[i].priority] + ' · ' + U.esc(groups[i].scope) + '</div>'; // lint-allow-line
      for (j = 0; j < groups[i].items.length; j++) h += U.htmlHangCanXuLy(groups[i].items[j]);
      h += '</section>';
    }
    h += '</div>';
  }
  h += '</div></section>';

  /* Empire Snapshot nhỏ gọn, chỉ dùng dữ liệu thật. */
  var diemTong = d ? G.so(d.tong) : 'Chưa có dữ liệu';
  var diemPhu = d ? ('CT ' + G.so(d.ct) + ' · NC ' + G.so(d.nc)) : 'Chưa có dữ liệu';
  var quickDisabled = p ? '' : ' disabled aria-disabled="true"';
  h += '<section id="tq-snapshot" class="panel tq-snapshot"><h2>Toàn cảnh đế quốc</h2><div class="noi">' +
    '<div class="tq-so-luoi"><div><span>Điểm</span><b class="sz" data-live="empire.points">' + diemTong + '</b><small>' + diemPhu + '</small></div>' + // lint-allow-line
    '<div><span>Hành tinh</span><b class="sz">' + G.so(planets.length) + ' / ' + (maxThuocDia === null ? 'Chưa có dữ liệu' : G.so(maxThuocDia)) + '</b><small><span data-live="empire.population">' + (coDan ? G.soNgan(tongDan) : 'Chưa có dữ liệu') + '</span> dân</small></div>' + // lint-allow-line
    '<div><span>Hạm đang bay</span><b class="sz">' + G.so(fleets.length) + ' / ' + (kheHam === null ? 'Chưa có dữ liệu' : G.so(kheHam)) + '</b><small>' + (dangThamHiem === null ? 'Chưa có dữ liệu' : G.so(dangThamHiem) + ' thám hiểm') + '</small></div>' + // lint-allow-line
    '<div><span>Bảo trì</span><b class="sz">' + U.dem(bt.nextAt) + '</b><small>' + (bt.arrearsGalana > 0 ? 'Nợ ' + G.so(bt.arrearsGalana) + ' Galana' : 'Chu kỳ #' + G.so(bt.cycle + 1)) + '</small></div></div>' + // lint-allow-line
    '<div class="tq-snapshot-phu"><span>Ủng hộ trung bình <b data-live="empire.support">' + (coUngHo ? U.bp(tongUngHo / coUngHo) : 'Chưa có dữ liệu') + '</b></span>' + // lint-allow-line
    '<span>Trận <b>' + G.so(stats.thang || 0) + ' thắng / ' + G.so(stats.thua || 0) + ' thua</b></span></div>' +
    U.bangHuyHieu(st) + U.mucTieuDaiHan(st) +
    '<div class="tq-lenh-nhanh"><button class="nut nho" data-act="den-viec" data-man="congtrinh" data-pi="' + U.pi + '" data-alert-key="quick-build"' + quickDisabled + '>Xây dựng</button>' + // lint-allow-line
    '<button class="nut nho" data-act="den-viec" data-man="nghiencuu" data-pi="' + U.pi + '" data-alert-key="quick-research"' + quickDisabled + '>Nghiên cứu</button>' + // lint-allow-line
    '<button class="nut nho" data-act="den-viec" data-man="xuong" data-pi="' + U.pi + '" data-alert-key="quick-shipyard"' + quickDisabled + '>Đóng tàu</button>' + // lint-allow-line
    '<button class="nut nho" data-act="den-viec" data-man="thienha" data-pi="' + U.pi + '" data-alert-key="quick-galaxy"' + quickDisabled + '>Mở Thiên Hà</button></div>' + // lint-allow-line
    '</div></section></div>';

  h += U.bangNgay(st);
  var locHT = U.boLocHT || { tim: '', loc: '' };
  var locTen = { '': 'Tất cả', canh: 'Cần xử lý', xay: 'Đang xây', thuocdia: 'Thuộc địa' };
  h += '<section id="tq-ma-tran" class="panel tq-ma-tran" aria-labelledby="tq-ma-tran-title">' +
    '<h2 id="tq-ma-tran-title">Ma trận hành tinh <span class="tq-dem">Toàn đế quốc</span></h2>';
  if (summaries.length > 1) h += '<div class="noi tim-ht"><input type="search" id="tim-hanh-tinh" ' +
    'aria-label="Tìm hành tinh" placeholder="Tên hoặc tọa độ" value="' + U.esc(locHT.tim) + '">' +
    '<select id="loc-hanh-tinh" aria-label="Lọc hành tinh">' + Object.keys(locTen).map(function (key) {
      return '<option value="' + key + '"' + (locHT.loc === key ? ' selected' : '') + '>' + locTen[key] + '</option>';
    }).join('') + '</select><span id="ket-qua-ht" role="status"></span></div>';
  h += '<div class="noi ma-tran-wrap"><table>' +
    '<caption class="sr-only">Trạng thái vận hành của từng hành tinh trong đế quốc</caption>' +
    '<thead><tr><th>Hành tinh</th><th>Điện</th><th>Kho</th><th>Dân / ủng hộ</th><th>Xây dựng</th><th>Tàu</th><th>Nghiên cứu</th><th>Cảnh báo</th></tr></thead><tbody>'; // lint-allow-line
  var mobileMatrix = '<div class="tq-ma-tran-mobile">';
  for (i = 0; i < summaries.length; i++) {
    var t = summaries[i];
    var xemKho = summaries.length > 1 ? '<button type="button" class="nut nho" data-act="den-viec" ' +
      'data-man="tainguyen" data-pi="' + t.pi + '" aria-label="Xem kho ' + U.esc(t.name) + ' ' +
      U.esc(t.coords) + '">Xem kho</button>' +
      '<button type="button" class="nut nho" data-act="den-viec" data-man="congtrinh" data-pi="' + t.pi +
      '" aria-label="Xây tại ' + U.esc(t.name) + ' ' + U.esc(t.coords) + '">Xây dựng</button>' : '';
    var thuocTinh = ' data-pi="' + t.pi + '" data-canh="' + (t.alert.count ? '1' : '0') + '">';
    h += '<tr class="ma-tran-hanh-tinh"' + thuocTinh + '<td data-label="Hành tinh"><b>' + U.esc(t.name) +
      '</b><small>' + U.esc(t.coords) + (t.capital ? ' · Thủ phủ' : '') + '</small></td>' +
      '<td data-label="Điện"><span data-live="planet.' + t.pi + '.power" class="tq-status' + U.lopTrangThai(t.power.state) + '">' + U.esc(t.power.label) + '</span></td>' + // lint-allow-line
      '<td data-label="Kho"><span class="tq-status' + U.lopTrangThai(t.storage.state) + '">' + U.esc(t.storage.label) + '</span>' + xemKho + '</td>' + // lint-allow-line
      '<td data-label="Dân / ủng hộ"><span data-live="planet.' + t.pi + '.population">' + U.esc(t.population.label) + '</span><small data-live="planet.' + t.pi + '.support" class="tq-status' + U.lopTrangThai(t.support.state) + '">' + U.esc(t.support.label) + '</small></td>' + // lint-allow-line
      '<td data-label="Xây dựng"><span>' + U.esc(t.build.label) + '</span>' + (t.build.etaAt ? '<small>Còn ' + U.dem(t.build.etaAt, '', 'matrix.build.' + t.pi) + '</small>' : '') + '</td>' + // lint-allow-line
      '<td data-label="Tàu"><span data-live="planet.' + t.pi + '.ships">' + U.esc(t.ships.label) + '</span></td>' +
      '<td data-label="Nghiên cứu"><span class="tq-status' + U.lopTrangThai(t.research.state) + '">' + U.esc(t.research.label) + '</span>' + // lint-allow-line
      (t.research.etaAt && t.research.state !== 'retry' ? '<small>Còn ' + U.dem(t.research.etaAt, '', 'matrix.research.' + t.pi) + '</small>' : '') + '</td>' + // lint-allow-line
      '<td data-label="Cảnh báo"><span class="tq-status' + U.lopTrangThai(t.alert.state) + '">' + U.esc(t.alert.label) + '</span></td></tr>'; // lint-allow-line
    mobileMatrix += '<details id="tq-planet-details-' + t.pi + '" class="tq-ma-tran-item"' + thuocTinh +
      '<summary id="tq-planet-summary-' + t.pi + '"><span><b>' + U.esc(t.name) + '</b><small>' +
      U.esc(t.coords) + (t.capital ? ' · Thủ phủ' : '') + '</small></span><span><b class="tq-status' + U.lopTrangThai(t.alert.state) + '">' + U.esc(t.alert.label) + // lint-allow-line
      '</b><small data-live="planet.' + t.pi + '.power" class="tq-status' + U.lopTrangThai(t.power.state) + '">' + U.esc(t.power.label) + '</small></span></summary>' + // lint-allow-line
      '<dl><div><dt>Kho</dt><dd class="tq-status' + U.lopTrangThai(t.storage.state) + '">' + U.esc(t.storage.label) + ' ' + xemKho + '</dd></div>' + // lint-allow-line
      '<div><dt>Dân / ủng hộ</dt><dd><span data-live="planet.' + t.pi + '.population">' + U.esc(t.population.label) + '</span><small data-live="planet.' + t.pi + '.support">' + U.esc(t.support.label) + '</small></dd></div>' + // lint-allow-line
      '<div><dt>Xây dựng</dt><dd>' + U.esc(t.build.label) + (t.build.etaAt ? '<small>Còn ' + U.dem(t.build.etaAt, '', 'matrix.build.' + t.pi) + '</small>' : '') + '</dd></div>' + // lint-allow-line
      '<div><dt>Tàu</dt><dd data-live="planet.' + t.pi + '.ships">' + U.esc(t.ships.label) + '</dd></div>' +
      '<div><dt>Nghiên cứu</dt><dd class="tq-status' + U.lopTrangThai(t.research.state) + '">' + U.esc(t.research.label) + // lint-allow-line
      (t.research.etaAt && t.research.state !== 'retry' ? '<small>Còn ' + U.dem(t.research.etaAt, '', 'matrix.research.' + t.pi) + '</small>' : '') + '</dd></div></dl></details>'; // lint-allow-line
  }
  h += '</tbody></table>' + mobileMatrix + '</div></div></section>';

  /* Operations Queue — aggregate toàn đế quốc, vẫn giữ các nút huỷ hiện hữu. */
  var ops = [];
  for (i = 0; i < planets.length; i++) {
    var opP = planets[i];
    if (!opP) continue;
    var qBuild = Array.isArray(opP.qB) ? opP.qB : [], qShip = Array.isArray(opP.qS) ? opP.qS : [];
    var khoaBuild = U.khoaHangDoi('build', qBuild), khoaShip = U.khoaHangDoi('ship', qShip);
    for (j = 0; j < qBuild.length; j++) {
      var opB = qBuild[j] || {}, defB = G.B(opB.id);
      ops.push({ type: 'build', pi: i, index: j, queueKey: khoaBuild, name: (defB ? defB.ten : opB.id), count: Math.max(0, Number(opB.n) || 0), // lint-allow-line
        title: (defB ? defB.ten : opB.id) + ' +' + G.so(opB.n || 0), scope: U.scopeHanhTinh(opP),
        etaAt: U.mocXay(qBuild, j), man: 'congtrinh', openLabel: 'Mở Công Trình' });
    }
    for (j = 0; j < qShip.length; j++) {
      var opS = qShip[j] || {}, defS = G.UNIT(opS.id) || G.M(opS.id);
      ops.push({ type: 'ship', pi: i, index: j, queueKey: khoaShip, name: (defS ? defS.ten : opS.id), count: Math.max(0, Number(opS.n) || 0), // lint-allow-line
        title: (defS ? defS.ten : opS.id) + ' ×' + G.so(opS.n || 0), scope: U.scopeHanhTinh(opP),
        etaAt: j === 0 ? U.mocThoiGian(st.now + Math.max(0, Number(opS.tLeft) || 0)) : null, man: 'xuong', openLabel: 'Mở Xưởng' }); // lint-allow-line
    }
  }
  if (st.ncQueue) {
    var opNcPi = U.piTheoKey(st, st.ncQueue.planetKey);
    var opNc = G.R(st.ncQueue.id);
    ops.push({ type: 'research', pi: opNcPi >= 0 ? opNcPi : null, index: 0, queueKey: U.khoaNghienCuu(st.ncQueue), name: opNc ? opNc.ten : st.ncQueue.id, // lint-allow-line
      title: (opNc ? opNc.ten : st.ncQueue.id) + ' → cấp ' + G.so(st.ncQueue.lv || 0),
      scope: opNcPi >= 0 ? U.scopeHanhTinh(st.planets[opNcPi]) : 'Chưa xác định hành tinh chủ trì · Chưa có dữ liệu',
      etaAt: st.ncQueue.status === 'retry' ? null : U.mocThoiGian(st.ncQueue.finishAt), man: 'nghiencuu',
      openLabel: 'Mở Nghiên Cứu', retry: st.ncQueue.status === 'retry' });
  }
  ops.sort(function (a, b) {
    if (a.etaAt && b.etaAt && a.etaAt !== b.etaAt) return a.etaAt - b.etaAt;
    if (!!a.etaAt !== !!b.etaAt) return a.etaAt ? -1 : 1;
    return (Number.isInteger(a.pi) ? a.pi : Infinity) - (Number.isInteger(b.pi) ? b.pi : Infinity);
  });
  h += '<div class="tongquan-duoi"><section id="tq-van-hanh" class="panel tq-van-hanh"><h2>Hàng đợi vận hành <span class="tq-dem">' + G.so(ops.length) + '</span></h2><div class="noi tq-van-hanh-ds">'; // lint-allow-line
  var loXay = ops.filter(function (item) { return item.type === 'build'; });
  h += '<div class="loc-xay"><label>Hiển thị <select id="loc-xay"><option value="all">Tất cả hoạt động</option>' +
    '<option value="build">Xây dựng · ' + loXay.length + ' lô</option>' + planets.map(function (planet, pi) {
      if (!planet) return '';
      return '<option value="' + pi + '">' + U.esc(U.scopeHanhTinh(planet)) + ' · ' + (planet.qB || []).length +
        '/5 lô</option>';
    }).join('') + '</select></label><span id="dem-xay" role="status"></span></div>';
  if (!ops.length) h += '<div class="tq-empty"><b>Không có hàng đợi đang chạy.</b><span>Mở Công Trình, Nghiên Cứu hoặc Xưởng Đóng Tàu để lên lịch.</span></div>'; // lint-allow-line
  for (i = 0; i < ops.length; i++) {
    var op = ops[i], opKey = 'operation:' + op.type + ':' + op.pi + ':' + op.queueKey + ':' + op.index;
    var opPiAttr = Number.isInteger(op.pi) && op.pi >= 0 ? ' data-pi="' + op.pi + '"' : '';
    var opTitleHtml = op.type === 'ship' ? U.esc(op.name) + ' ×<span data-live="operation.ship.' + op.pi + '.' + op.index + '.count">' + G.so(op.count) + '</span>' : U.esc(op.title); // lint-allow-line
    h += '<article class="tq-hang-van-hanh" data-loai="' + op.type + '"' + opPiAttr +
      '><div><span class="tq-viec-scope">' + U.esc(op.scope) + '</span><h3>' + opTitleHtml + '</h3>' +
      (op.type === 'build' ? '<span>' + (op.index ? 'Chờ · lô ' + (op.index + 1) : 'Đang xây') + ' · </span>' : '') +
      '<span class="tq-op-state">' + (op.retry ? 'Chờ thử lại ở checkpoint kế tiếp' : (op.etaAt ? 'Còn ' + U.dem(op.etaAt, '', 'operation.' + op.type + '.' + op.pi + '.' + op.index) : 'Đang chờ')) + '</span></div>' + // lint-allow-line
      '<div class="tq-op-actions"><button type="button" class="nut nho" data-act="den-viec" data-man="' + op.man + '"' + opPiAttr + ' data-alert-key="' + opKey + // lint-allow-line
      '" aria-label="' + U.esc(op.openLabel + ': ' + op.title + ' — ' + op.scope) + '">' + U.esc(op.openLabel) + '</button>' + // lint-allow-line
      (op.type === 'build' ? '<button type="button" class="nut nho xoa" data-act="huyxay"' + opPiAttr + ' data-i="' + op.index + '" data-queue-key="' + U.esc(op.queueKey) + '" aria-label="' + U.esc('Huỷ ' + op.title + ' tại ' + op.scope) + '">Huỷ</button>' : '') + // lint-allow-line
      (op.type === 'ship' ? '<button type="button" class="nut nho xoa" data-act="huydong"' + opPiAttr + ' data-i="' + op.index + '" data-queue-key="' + U.esc(op.queueKey) + '" aria-label="' + U.esc('Huỷ ' + op.title + ' tại ' + op.scope) + '">Huỷ</button>' : '') + // lint-allow-line
      (op.type === 'research' ? '<button type="button" class="nut nho xoa" data-act="huync" data-queue-key="' + U.esc(op.queueKey) + '" aria-label="' + U.esc('Huỷ đề tài ' + op.title + ' — ' + op.scope) + '">Huỷ đề tài</button>' : '') + '</div></article>'; // lint-allow-line
  }
  h += '</div></section>';

  /* Fleet Watch + Recent Intel dùng chung cột theo dõi. */
  h += '<div id="tq-theo-doi" class="tq-theo-doi"><section class="panel tq-fleet-watch"><h2>Theo dõi hạm đội</h2><div class="noi">'; // lint-allow-line
  if (!fleets.length) h += '<div class="tq-empty"><b>Không có hạm đội đang bay.</b><span>Các đơn vị đang đậu tại hành tinh.</span></div>'; // lint-allow-line
  for (i = 0; i < fleets.length; i++) {
    var f = fleets[i] || {}, mission = G.byId(G.MISSIONS, f.mission), eta = f.pha === 've' ? f.ve_t : (f.pha === 'giu' ? f.giuDen_t : f.den_t); // lint-allow-line
    h += '<div class="tq-theo-doi-hang"><span><b>#' + U.esc(f.id) + ' · ' + U.esc(mission ? mission.ten : f.mission) + '</b><small>' + // lint-allow-line
      U.esc(U.toaDoStr(f.tu)) + ' → ' + U.esc(U.toaDoStr(f.den)) + (f.pha === 've' ? ' · đang về' : '') + '</small></span>' + // lint-allow-line
      (eta ? U.dem(eta, '', 'fleet.' + f.id + '.eta') : '<span class="mo">Chưa có dữ liệu</span>') + '</div>';
  }
  if ((st.pvpGiu || []).length) h += '<p class="tq-ghi-chu">' + G.so(st.pvpGiu.length) + ' hạm đội đồng minh đang giữ quỹ đạo.</p>'; // lint-allow-line
  h += '<button type="button" class="nut nho tq-mo-module" data-act="den-viec" data-man="hamdoi" data-pi="' + U.pi + '" data-alert-key="watch-fleets"' + quickDisabled + '>Mở Hạm Đội</button></div></section>'; // lint-allow-line

  var intel = [], uuTienTin = { canh: 1, tt: 1, tran: 1 };
  for (i = 0; i < msgs.length; i++) if (msgs[i] && uuTienTin[msgs[i].loai]) intel.push(msgs[i]);
  for (i = 0; i < msgs.length && intel.length < 5; i++) if (msgs[i] && intel.indexOf(msgs[i]) < 0) intel.push(msgs[i]);
  h += '<section class="panel tq-intel"><h2>Tin tình báo gần đây</h2><div class="noi">';
  if (!intel.length) h += '<div class="tq-empty"><b>Chưa có tin.</b><span>Chiến báo và báo cáo do thám sẽ xuất hiện ở đây.</span></div>'; // lint-allow-line
  for (i = 0; i < Math.min(5, intel.length); i++) h += '<div class="tq-theo-doi-hang"><span><b>' + U.esc(intel[i].td) + '</b><small>' + // lint-allow-line
    U.esc(G.gio(intel[i].t * 1000)) + (intel[i].doc ? '' : ' · Chưa đọc') + '</small></span></div>';
  h += '<button type="button" class="nut nho tq-mo-module" data-act="den-viec" data-man="tinnhan" data-alert-key="recent-intel">Mở Tin Nhắn</button></div></section></div></div>'; // lint-allow-line

  /* Quản lý hành tinh giữ đủ các action cũ, nhưng đẩy khỏi first fold. */
  var pQuanLy = !!(p && p.b && dan && dan.taxBp !== null && dan.taxBp !== undefined && dan.taxBp !== '' &&
    Number.isFinite(Number(dan.taxBp)) && Lp && U.toaDoHopLe(p.c));
  if (!pQuanLy) {
    h += '<section id="tq-quan-ly-hanh-tinh" class="panel tq-quan-ly"><h2>Quản lý hành tinh</h2><div class="noi">' +
      '<div class="tq-empty"><b>Chưa có dữ liệu hành tinh.</b><span>Các thao tác quản lý được khoá cho tới khi dữ liệu đầy đủ trở lại.</span></div></div></section>'; // lint-allow-line
  } else {
    var datDung = null, datToiDa = null;
    try { datDung = G.oDaDung(p); datToiDa = G.oToiDa(p); } catch (eDatQL) { datDung = datToiDa = null; }
    h += '<section id="tq-quan-ly-hanh-tinh" class="panel tq-quan-ly"><h2>Quản lý ' + U.esc(U.scopeHanhTinh(p)) + (p.thuDo ? ' · Thủ phủ' : '') + '</h2><div class="noi">' + // lint-allow-line
      '<div class="tq-quan-ly-luoi"><div><span>Chỉ huy</span><b>' + U.esc(st.ten || 'Chưa có dữ liệu') + (st.lm ? ' · ' + U.esc(st.lm.ten) : '') + '</b></div>' + // lint-allow-line
      '<div><span>Loại / nhiệt độ</span><b>' + U.esc(Lp.ten) + ' · ' + (Number.isFinite(Number(p.temp)) ? G.so(p.temp) + '°C' : 'Chưa có dữ liệu') + '</b></div>' + // lint-allow-line
      '<div><span>Ô đất</span><b>' + (datDung === null ? 'Chưa có dữ liệu' : G.so(datDung) + ' / ' + G.so(datToiDa)) + '</b></div>' + // lint-allow-line
      '<div><span>Quân đổ bộ giữ nhà</span><b data-live="planet.' + U.pi + '.ground.html">' + (p.linh ? U.dsTau(p.linh) : 'Chưa có dữ liệu') + '</b></div></div>' + // lint-allow-line
      '<div class="tq-quan-ly-actions"><div class="tq-thue"><label for="thue-pct">Thuế hành tinh</label><input id="thue-pct" class="tq-thue-input" aria-label="Thuế phần trăm" type="number" min="0" max="100" step="1" value="' + // lint-allow-line
      (Number(dan.taxBp) / 100) + '"><span>%</span><button type="button" class="nut nho" data-act="doithue">Đổi thuế</button></div>' + // lint-allow-line
      '<button type="button" class="nut nho" data-act="doi-ten">Đổi tên</button>' +
      (p.thuDo || U.pi === 0 ? '' : '<button type="button" class="nut nho xoa" data-act="bo-hoang">Bỏ hoang</button>') + '</div></div></section>'; // lint-allow-line
  }
  h += '</div>';
  return h;
};

/* ======================================================================
 * MÀN: TÀI NGUYÊN
 * ==================================================================== */
U.duBaoKho = function (co, tocDo, sucChua, soGio) {
  var ton = Math.max(0, Math.min(Math.max(co, sucChua), co + tocDo * soGio));
  var giay = null;
  if (tocDo < 0) giay = co / -tocDo * 3600;
  if (tocDo > 0) giay = Math.max(0, sucChua - co) / tocDo * 3600;
  return { ton: ton, giay: giay };
};

U.doThiKho = function (st) {
  var ds = st.lichSuKho || [];
  var html = '<section class="panel"><h2>Biến động kho toàn đế quốc</h2><div class="noi">';
  if (ds.length < 2) return html + '<p>Đã ghi ' + ds.length +
    '/2 mốc. Biểu đồ cần hai mốc, ghi sau mỗi kỳ bảo trì 6 giờ.</p></div></section>';
  var dau = ds[0], cuoi = ds[ds.length - 1];
  html += '<p class="mo">' + G.gio(dau.t * 1000) + ' → ' + G.gio(cuoi.t * 1000) +
    ' · ' + ds.length + ' mốc · Mỗi dòng có thang đo riêng.</p><div class="do-thi-kho">';
  G.RES_HANH_TINH.forEach(function (key) {
    var res = G.byId(G.RES, key), delta = cuoi[key] - dau[key];
    var values = ds.map(function (moc) { return moc[key]; });
    var min = Math.min(...values), max = Math.max(...values);
    var path = ds.map(function (moc) {
      var ngang = 2 + 196 * (moc.t - dau.t) / Math.max(1, cuoi.t - dau.t);
      var doc = max === min ? 24 : 44 - 40 * (moc[key] - min) / (max - min);
      return ngang.toFixed(2) + ',' + doc.toFixed(2);
    }).join(' ');
    html += '<div><b>' + U.chamRes(res) + U.esc(res.ten) + '</b><span class="sz">' + G.so(cuoi[key]) +
      '</span><svg viewBox="0 0 200 48" role="img" aria-label="' + U.esc(res.ten) + ': từ ' + G.so(dau[key]) +
      ' đến ' + G.so(cuoi[key]) + '"><polyline fill="none" stroke="' + res.mau + '" stroke-width="2.5" points="' +
      path + '"/></svg><small class="' + (delta < 0 ? 'do' : delta > 0 ? 'luc' : 'mo') + '">' +
      (delta > 0 ? '+' : '') + G.so(delta) + ' so với đầu kỳ</small></div>';
  });
  return html + '</div></div></section>';
};

U.m_tainguyen = function () {
  var st = U.st(), p = U.ht(), s = G.sanLuong(st, p), cap = G.dungTich(p);
  var gio = G.C.CHU_KY_BAO_TRI / 3600;
  var duBao = '<div class="panel"><h2>Dự báo kho sau ' + gio + ' giờ</h2><div class="noi">' +
    '<div class="luoi luoi-tongquan">';
  var h = '<div class="panel"><h2>Sản lượng ' + U.esc(p.ten) + ' ' + G.tdStr(p.c) + '</h2><div class="noi bang-cuon">';
  h += '<table><tr><th>Tài nguyên</th><th class="r">Đang có</th><th class="r">Dung tích</th><th class="r">Mỗi giờ</th><th class="r">Mỗi chu kỳ 6g</th><th>Đầy sau</th></tr>'; // lint-allow-line
  for (var i = 0; i < G.RES_HANH_TINH.length; i++) {
    var id = G.RES_HANH_TINH[i], r = G.byId(G.RES, id), v = p.res[id] || 0, rate = s.r[id];
    var kho = U.duBaoKho(v, rate, cap[id], gio);
    var day = rate <= 0 ? '—' : (kho.giay === 0 ? 'đã đầy' : G.tg(kho.giay));
    var moc = rate < 0 ? (v > 0 ? 'Cạn sau ' + G.tg(kho.giay) : 'Đã cạn') :
      (rate === 0 ? 'Không đổi' : (kho.giay === 0 ? 'Đã đầy' : 'Đầy sau ' + day));
    var canhBao = kho.giay !== null && kho.giay <= G.C.CHU_KY_BAO_TRI;
    duBao += '<div><span class="res-nhan">' + U.chamRes(r) + U.esc(r.ten) + '</span>' +
      '<br><b class="sz">' + G.so(kho.ton) + '</b><br><span class="' + (canhBao ? 'do' : 'mo') + '">' +
      moc + '</span></div>';
    h += '<tr><td><span class="res-nhan">' + U.chamRes(r) + U.esc(r.ten) + '</span></td><td class="r sz">' + G.so(v) + '</td><td class="r sz">' + // lint-allow-line
      G.so(cap[id]) + '</td><td class="r sz ' + (rate < 0 ? 'do' : '') + '">' + (rate >= 0 ? '+' : '') + G.so(rate) +
      '</td><td class="r sz">' + (rate >= 0 ? '+' : '') + G.so(rate * 6) + '</td><td class="sz">' + day + '</td></tr>';
  }
  h += '<tr><td><span class="res-nhan">' + U.chamRes(G.byId(G.RES, 'galana')) + 'Galana</span> <span class="mo">(toàn đế quốc)</span></td><td class="r sz">' + // lint-allow-line
    G.so(st.galana) + '</td><td class="r mo">không giới hạn</td><td class="r sz">+' + G.so(s.r.galana) +
    '</td><td class="r sz">+' + G.so(s.r.galana * 6) + '</td><td class="mo">—</td></tr>';
  h += '<tr><td><span class="res-nhan">' + U.chamRes(G.byId(G.RES, 'tech')) + 'Kỹ Thuật</span> <span class="mo">(toàn đế quốc)</span></td><td class="r sz">' + // lint-allow-line
    G.so(st.techPts) + '</td><td class="r mo">không giới hạn</td><td class="r sz">+' + G.so(s.r.tech) +
    '</td><td class="r sz">+' + G.so(s.r.tech * 6) + '</td><td class="mo">—</td></tr>';
  h += '</table></div></div>';

  duBao += '</div><p class="mo">Tiện ích mới · Ước tính từ lúc mở bảng, nếu sản lượng không đổi. ' +
    'Chưa tính giao dịch, vận chuyển hay bảo trì.</p></div></div>';
  if (st.planets.length > 1) {
    var bang = '<section class="panel"><h2>Sản lượng ròng mỗi giờ</h2>' +
      '<p class="noi mo">Quy đổi bốn tài nguyên theo giá gốc, chưa trừ giới hạn kho. Đây không phải tiền vào ví.</p>' +
      '<div class="noi luoi hieu-qua">';
    var baoCao = st.planets.map(function (planet, pi) {
      var san = pi === U.pi ? s : G.sanLuong(st, planet);
      var giaTri = G.RES_HANH_TINH.reduce(function (tong, key) { return tong + san.r[key] * G.giaGoc(key); }, 0);
      return { planet: planet, pi: pi, san: san, giaTri: giaTri };
    }).sort(function (trai, phai) { return phai.giaTri - trai.giaTri; });
    var dinh = Math.max(1, ...baoCao.map(function (row) { return Math.abs(row.giaTri); }));
    baoCao.forEach(function (row) {
      var planet = row.planet, pi = row.pi, rates = row.san.r;
      bang += '<div><b>' + U.esc(planet.ten) + ' ' + G.tdStr(planet.c) + '</b>' +
        '<div class="sz ' + (row.giaTri < 0 ? 'do' : 'cam') + '">' + G.so(row.giaTri) + ' GL quy đổi/giờ</div>' +
        '<progress aria-label="Giá trị tuyệt đối so với mức lớn nhất" max="' + dinh + '" value="' +
        Math.abs(row.giaTri) + '"></progress><small>Điện ' + Math.round(row.san.hs * 100) +
        '% · Thuế ' + G.so(rates.galana) + ' GL/giờ</small><table>';
      G.RES_HANH_TINH.forEach(function (key) {
        bang += '<tr><td>' + U.esc(G.byId(G.RES, key).ten) + '</td><td class="r sz ' +
          (rates[key] < 0 ? 'do' : '') + '">' + (rates[key] > 0 ? '+' : '') + G.so(rates[key]) + '</td></tr>';
      });
      bang += '</table>' + (pi === U.pi ? 'Đang xem' : '<button class="nut" data-act="den-viec" ' +
        'data-man="tainguyen" data-pi="' + pi + '">Xem kho ' + U.esc(planet.ten) + '</button>') + '</div>';
    });
    h = bang + '</div></section>' + h;
  }
  h = duBao + U.doThiKho(st) + h;
  var Lr = s.loai || G.loaiHT(st, p);
  h += '<div class="panel"><h2>Hành tinh loại ' + U.esc(Lr.ten) + '</h2><div class="noi">' +
    '<p class="mo">' + U.esc(Lr.mota) + '</p>' +
    '<div class="bang-cuon"><table><tr><th>Ô đất</th><th class="r">Kim Loại</th><th class="r">Thạch Anh</th>' +
    '<th class="r">Nhiên Liệu</th><th class="r">Thực Phẩm</th><th class="r">Điện mặt trời</th><th class="r">Phòng thủ mặt đất</th></tr><tr>' + // lint-allow-line
    ['oDat', 'kl', 'tt', 'dt', 'lt', 'dien', 'thuDat'].map(function (k) {
      var v = Lr[k];
      return '<td class="r sz ' + (v > 1 ? 'luc' : (v < 1 ? 'do' : 'mo')) + '">×' + v + '</td>';
    }).join('') + '</tr></table></div></div></div>';
  h += '<div class="luoi2">';
  h += '<div class="panel"><h2>Cân bằng điện</h2><div class="noi">';
  h += '<table><tr><td>Sản xuất</td><td class="r sz luc">' + G.so(s.dienCo) + '</td></tr>' +
    '<tr><td>Tiêu thụ</td><td class="r sz do">' + G.so(s.dienDung) + '</td></tr>' +
    '<tr><td>Hiệu suất mỏ</td><td class="r sz">' + Math.round(s.hs * 100) + '%</td></tr>' +
    '<tr><td>Lò nhiệt hạch đốt</td><td class="r sz">' + G.so(s.dotDT) + ' NL/giờ</td></tr></table>';
  if (s.hs < 1) h += '<div class="canh bt">Thiếu điện: mỏ chỉ chạy ' + Math.round(s.hs * 100) +
    '%. Xây thêm Nhà Máy Điện Mặt Trời, Lò Phản Ứng Nhiệt Hạch hoặc Vệ Tinh Phòng Thủ.</div>';
  h += '</div></div>';

  var soThu = 0; for (var kk in p.def) soThu += p.def[kk];
  var ds = U.ds(p), sucChua = G.sucChuaDan ? G.sucChuaDan(p) : 250000;
  h += '<div class="panel"><h2>Thực phẩm &amp; dân cư</h2><div class="noi">';
  h += '<table><tr><td>Dân số / sức chứa</td><td class="r sz">' + G.so(ds.population) + ' / ' + G.so(sucChua) + '</td></tr>' + // lint-allow-line
    '<tr><td>Ủng hộ / thuế</td><td class="r sz">' + U.bp(ds.supportBp) + ' / ' + U.bp(ds.taxBp) + '</td></tr>' +
    '<tr><td>Thủy thủ đoàn đang đậu</td><td class="r sz">' + G.so(G.thuyThu(p.ships)) + ' người</td></tr>' +
    '<tr><td>Tổng số công trình</td><td class="r sz">' + G.so(G.tongSoCT(p)) + '</td></tr>' +
    '<tr><td>Công sự phải nuôi</td><td class="r sz">' + G.so(soThu) + '</td></tr>' +
    '<tr><td>Tiêu thụ Thực Phẩm</td><td class="r sz do">' + G.so(s.anUong) + '/giờ</td></tr>' +
    '<tr><td>Đã cần / thiếu trong chu kỳ</td><td class="r sz">' + G.so(ds.foodDemandCycle) + ' / <span class="' +
      (ds.foodShortfallCycle > 0 ? 'do' : 'luc') + '">' + G.so(ds.foodShortfallCycle) + '</span></td></tr>' +
    '<tr><td>Thuế thu về</td><td class="r sz tim">' + G.so(s.r.galana) + ' Galana/giờ</td></tr></table>';
  if (ds.foodShortfallCycle > 0) h += '<div class="canh">Thực Phẩm đang thiếu. Ở checkpoint kế tiếp, phần dân trên sàn 250.000 có thể rời đi và ủng hộ sẽ giảm.</div>'; // lint-allow-line
  h += '</div></div>';
  h += '</div>';

  /* [v7] Chợ cũ đã đóng — nav tới Ngân Hàng & Thị Trường */
  h += '<div class="panel"><h2>Ngân Hàng & Thị Trường</h2><div class="noi">';
  h += '<p class="mo">Chợ Thiên Hà cũ đã đóng từ bản v7. Sử dụng màn <b>Ngân Hàng & Thị Trường</b> để quản lý tài chính, gửi tiết kiệm, và giao dịch trên thị trường.</p>'; // lint-allow-line
  h += '<button class="nut oke" data-act="man" data-man="taichinh">Mở Ngân Hàng & Thị Trường</button>';
  h += '</div></div>';
  return h;
};


/* ======================================================================
 * MÀN: CÔNG TRÌNH / NGHIÊN CỨU / XƯỞNG / PHÒNG THỦ
 * ==================================================================== */
U.duToanXay = function (st, planet, def, cost) {
  var thieu = {}, toiDa = 10000000;
  for (var key in cost) {
    if (!(def.cost[key] > 0)) continue;
    var co = key === 'galana' ? st.galana : key === 'tech' ? st.techPts : planet.res[key] || 0;
    toiDa = Math.min(toiDa, Math.floor(co / def.cost[key]));
    if (co < cost[key]) thieu[key] = Math.ceil(cost[key] - co);
  }
  var cho = planet.qB.reduce(function (tong, job, index) {
    return tong + (index ? job.tg : Math.max(0, job.xong - st.now));
  }, 0);
  var hetDat = def.id !== 'terraform' && !planet.b[def.id] && !G.soDangXay(planet, def.id) &&
    G.oDaDungDuKien(planet) >= G.oToiDa(planet);
  var trangThai = planet.qB.length >= 5 ? 'Hàng đợi đã đầy' : hetDat ? 'Không còn ô đất' :
    Object.keys(thieu).length || !G.thoaDK(st, planet, def) ? 'Chưa thể xếp xây' :
    'Chờ ' + G.tg(cho) + ' · Xong sau ' + G.tg(cho + G.tgXay(st, planet, cost));
  return '<div>Kho đủ cho ' + G.so(toiDa) + ' công trình</div>' +
    (Object.keys(thieu).length ? '<div class="do">Thiếu: ' + U.dsRes(thieu) + '</div>' : '') +
    '<small>' + trangThai + '</small>';
};

U.theCT = function (st, p, b) {
  var co = p.b[b.id] || 0, dangXay = G.soDangXay(p, b.id);
  var n = G.loMacDinhXay(p, b.id);
  var cost = G.giaCongTrinh(b, n);
  var thieuDK = G.thieuDK(st, p, b);
  var du = G.duTien(st, p, cost);
  var tg = G.tgXay(st, p, cost);
  var h = '<div class="the' + (thieuDK.length ? ' tat' : '') + '">';
  h += '<span class="cap">có ' + G.so(co) + (dangXay ? ' (+' + G.so(dangXay) + ')' : '') + '</span>';
  h += '<h4>' + U.esc(b.ten) + '</h4>';
  h += '<div class="mt">' + U.esc(b.mota) + '</div>';

  /* hiệu quả của cả lô đang nhập mặc định */
  var ctx = { temp: p.temp, tech: st.tech };
  if (b.prod) {
    var a = b.prod(co, ctx), c = b.prod(co + n, ctx), lines = [];
    for (var k in c) {
      var mo = (a[k] || 0), mo2 = c[k];
      var sp = (k === 'energy') ? 1 : G.C.TOC_DO_SERVER;
      lines.push((k === 'energy' ? 'Điện' : G.byId(G.RES, k).ten) + ': ' + G.so(mo * sp) + ' → <b>' + G.so(mo2 * sp) + '</b>'); // lint-allow-line
    }
    h += '<div class="chi-tiet">' + lines.join('<br>') + '</div>';
  }
  if (b.cap) h += '<div class="chi-tiet">Dung tích: ' + G.so(b.cap(co)) + ' → <b>' + G.so(b.cap(co + n)) + '</b></div>';
  if (b.id === 'robot' || b.id === 'nanite' || b.id === 'shipyard' || b.id === 'lab')
    h += '<div class="mo chi-tiet">Nhiều cơ sở hơn = công suất lớn hơn.</div>';
  if (b.id === 'fleetHQ') h += '<div class="chi-tiet">Khe hạm đội: ' + G.khe(st) + ' → <b>' + (G.khe(st) + n) + '</b></div>'; // lint-allow-line
  if (b.id === 'maintDepot') h += '<div class="chi-tiet">Giảm phí bảo trì: ' +
    Math.min(60, 6 * G.tongB(st, 'maintDepot')) + '% → <b>' + Math.min(60, 6 * (G.tongB(st, 'maintDepot') + n)) + '%</b></div>'; // lint-allow-line
  if (b.id === 'terraform') h += '<div class="chi-tiet">Khu đất tối đa: ' +
    G.oToiDa(p) + ' → <b>' + (G.oToiDa(p) + 6 * n) + '</b></div>';

  if (thieuDK.length) h += '<div class="dk">Cần: ' + U.esc(thieuDK.join(', ')) + '</div>';
  h += '<div class="gia" id="ct-gia-' + b.id + '">' + U.gia(cost, p, st) + '</div>';
  h += '<div class="ct"><label class="mo sz">Lô <input id="ct-sl-' + b.id + '" type="number" min="1" max="10000000" value="' + // lint-allow-line
    n + '" aria-label="Số lượng ' + U.esc(b.ten) + '" style="width:92px"></label><button class="nut nho ' +
    (du && !thieuDK.length ? 'oke' : '') +
    '" data-act="xay" data-id="' + b.id + '"' + (thieuDK.length ? ' disabled' : '') + '>Xây ×' + G.so(n) + '</button>' +
    '<span class="mo sz" id="ct-tg-' + b.id + '">' + G.tg(tg) + '</span></div>';
  h += '<div class="du-toan" aria-live="polite" id="ct-du-' + b.id + '">' + U.duToanXay(st, p, b, cost) + '</div>';
  h += '</div>';
  return h;
};

U.nhatKyHanhTinh = function (planet) {
  var ds = planet.nhatKyPT || [];
  return '<details class="so-de-quoc" id="nhat-ky-pt"><summary>Nhật ký phát triển · ' + ds.length +
    '</summary>' + (ds.length ? '<ol class="lich-su-ht">' + ds.map(function (item) {
      return '<li><small>' + G.gio(item.t * 1000) + '</small> ' + U.esc(item.noiDung) + '</li>';
    }).join('') + '</ol>' : '<p>Chưa có hoạt động mới tại hành tinh này.</p>') + '</details>';
};

U.m_congtrinh = function () {
  var st = U.st(), p = U.ht();
  var nhom = [['kt', 'Khai thác'], ['ds', 'Dân cư'], ['nl', 'Năng lượng'], ['kho', 'Kho chứa'], ['cn', 'Công nghiệp &amp; hạ tầng']]; // lint-allow-line
  var h = '<div class="panel"><h2>Ô đất: ' + G.oDaDung(p) + ' / ' + G.oToiDa(p) + ' — ' + U.esc(p.ten) + ' ' + G.tdStr(p.c) + // lint-allow-line
    '</h2><div class="noi"><span class="mo">Mỗi loại công trình chiếm một ô đất. Hàng đợi tối đa 5 mục. ' +
    'Nhập số lượng để dự toán theo kho hiện tại. Chỉ nút Xây mới trừ tài nguyên.</span>' +
    U.nhatKyHanhTinh(p) + '</div></div>';
  if (!st.daNhanTanThu) h += '<div class="tq-lenh-nhanh"><button class="nut" data-act="man" ' +
    'data-man="tongquan">Xem tiến độ khởi đầu</button></div>';
  for (var n = 0; n < nhom.length; n++) {
    h += '<div class="panel"><h2>' + nhom[n][1] + '</h2><div class="noi luoi">';
    for (var i = 0; i < G.BUILDINGS.length; i++) if (G.BUILDINGS[i].nhom === nhom[n][0]) h += U.theCT(st, p, G.BUILDINGS[i]); // lint-allow-line
    h += '</div></div>';
  }
  return h;
};

U.m_nghiencuu = function () {
  var st = U.st(), p = U.ht();
  var h = '<div class="panel"><h2>Phòng nghiên cứu: ' + G.so(p.b.lab || 0) + ' cơ sở</h2><div class="noi">';
  h += '<p class="mo">Chi phí đề tài không bị trừ ngay: hệ thống chia toàn bộ tài nguyên thành các khoản cấp vốn ở nhịp ' + // lint-allow-line
    '<b>6 giờ</b>. Mỗi đề tài kéo dài ít nhất 12 giờ. Thiếu chỉ một loại tài nguyên thì kỳ đó không trừ gì, đề tài trễ thêm 6 giờ.</p>'; // lint-allow-line
  if (st.ncQueue) {
    var q = st.ncQueue, qDef = G.R(q.id);
    h += '<div class="canh ' + (q.status === 'retry' ? '' : 'ok') + '"><b>' + U.esc(qDef ? qDef.ten : q.id) + ' → cấp ' + q.lv + '</b> — ' + // lint-allow-line
      (q.status === 'retry' ? 'CHỜ THỬ LẠI ở nhịp kế tiếp' : 'dự kiến xong sau ' + U.dem(q.finishAt)) + '.<br>' +
      'Khoản kỳ tới: ' + U.dsRes(U.ncKyTiep(q)) + ' · còn ' + G.so(q.installmentsLeft || 0) + '/' +
      G.so(q.installmentsTotal || 0) + ' kỳ · tổng còn lại: ' + U.dsRes(U.ncConLai(q)) + '. ' +
      '<button class="nut nho xoa" data-act="huync" data-queue-key="' + U.esc(U.khoaNghienCuu(q)) + '">Huỷ</button></div>'; // lint-allow-line
  }
  h += '</div></div>';

  h += '<div class="panel"><h2>Đề tài</h2><div class="noi luoi">';
  for (var i = 0; i < G.RESEARCH.length; i++) {
    var d = G.RESEARCH[i], lv = st.tech[d.id] || 0, lvT = lv + 1;
    var cost = G.giaXay(d, lvT), thieuDK = G.thieuDK(st, p, d);
    var tg = G.tgNC(st, p, cost);
    var soKy = Math.max(2, Math.ceil(tg / G.C.CHU_KY_BAO_TRI));
    var kyDau = U.ncKyTiep({ totalCost: cost, paidCost: {}, installmentsLeft: soKy });
    h += '<div class="the' + (thieuDK.length ? ' tat' : '') + '"><span class="cap">cấp ' + lv + '</span>' +
      '<h4>' + U.esc(d.ten) + '</h4><div class="mt">' + U.esc(d.mota) + '</div>';
    if (thieuDK.length) h += '<div class="dk">Cần: ' + U.esc(thieuDK.join(', ')) + '</div>';
    h += '<div class="gia">Tổng: ' + U.dsRes(cost) + '</div>';
    h += '<div class="tim chi-tiet">' + soKy + ' kỳ cấp vốn · kỳ đầu: ' + U.dsRes(kyDau) + '</div>';
    h += '<div class="ct"><button class="nut nho ' + (!thieuDK.length && !st.ncQueue ? 'oke' : '') +
      '" data-act="nc" data-id="' + d.id + '"' + (thieuDK.length || st.ncQueue ? ' disabled' : '') + '>Nghiên cứu cấp ' + lvT + '</button>' + // lint-allow-line
      '<span class="mo sz">' + G.tg(tg) + '</span></div></div>';
  }
  h += '</div></div>';
  return h;
};

U.theDonVi = function (st, p, u, loai) {
  var pi = st && Array.isArray(st.planets) ? st.planets.indexOf(p) : -1;
  var co = (loai === 'ship') ? ((p.ships || {})[u.id] || 0)
    : (loai === 'mis' ? ((p.mis || {})[u.id] || 0)
    : (loai === 'bo' ? ((p.linh || {})[u.id] || 0) : ((p.def || {})[u.id] || 0)));
  var dang = G.dangDong(p, u.id);
  var thieuDK = G.thieuDK(st, p, u), du = G.duTien(st, p, u.cost);
  var tg = G.tgTau(st, p, u.cost);
  var h = '<div class="the' + (thieuDK.length ? ' tat' : '') + '">';
  h += '<span class="cap"' + (pi >= 0 ? ' data-live="unit.' + pi + '.' + loai + '.' + U.esc(u.id) + '.summary"' : '') + '>có ' + // lint-allow-line
    G.so(co) + (dang ? ' (+' + G.so(dang) + ')' : '') + '</span>';
  h += '<h4>' + U.esc(u.ten) + '</h4><div class="mt">' + U.esc(u.mota) + '</div>';
  if (loai === 'bo') {
    var w0 = 1 + 0.1 * (st.tech.weapon || 0), a0 = 1 + 0.1 * (st.tech.armor || 0);
    h += '<table class="bang-phu">' +
      '<tr><td>Công</td><td class="r sz">' + G.so(u.atk * w0) + '</td><td>Vỏ</td><td class="r sz">' + G.so(u.hull * a0) + '</td></tr>' + // lint-allow-line
      '<tr><td>Chiếm chỗ</td><td class="r sz">' + u.cho + '</td><td>Lớp</td><td class="r">mặt đất</td></tr></table>';
  }
  if (loai !== 'mis' && loai !== 'bo') {
    var w = 1 + 0.1 * (st.tech.weapon || 0), sh = 1 + 0.1 * (st.tech.shield || 0), ar = 1 + 0.1 * (st.tech.armor || 0);
    h += '<table class="bang-phu">' +
      '<tr><td>Công</td><td class="r sz">' + G.so(u.atk * w) + '</td><td>Khiên</td><td class="r sz">' + G.so(u.shield * sh) + '</td></tr>' + // lint-allow-line
      '<tr><td>Vỏ</td><td class="r sz">' + G.so(u.hull * ar) + '</td>' +
      (loai === 'ship'
        ? '<td>Tốc độ</td><td class="r sz">' + G.so(u.speed * G.bonusDC(st, u.dc)) + '</td></tr>' +
          '<tr><td>Khoang</td><td class="r sz">' + G.so(u.cargo) + '</td><td>Thủy thủ</td><td class="r sz">' + G.so(u.crew) + '</td></tr>' // lint-allow-line
        : '<td>Lớp</td><td class="r">' + (u.lop === 'quydao' ? 'quỹ đạo' : 'mặt đất') + '</td></tr>') +
      '</table>';
  }
  if (thieuDK.length) h += '<div class="dk">Cần: ' + U.esc(thieuDK.join(', ')) + '</div>';
  h += '<div class="gia">' + U.gia(u.cost, p, st) + '</div>';
  h += '<div class="ct"><input type="number" min="1" value="1" id="sl-' + u.id + '" aria-label="Số lượng ' + U.esc(u.ten) + '" style="width:80px">' + // lint-allow-line
    '<button class="nut nho ' + (du && !thieuDK.length ? 'oke' : '') + '" data-act="dong" data-id="' + u.id + '"' +
    (thieuDK.length ? ' disabled' : '') + '>Đóng</button><span class="mo sz">' + G.tg(tg) + '/chiếc</span></div>';
  h += '</div>';
  return h;
};

U.m_xuong = function () {
  var st = U.st(), p = U.ht();
  var h = '<div class="panel"><h2>Xưởng Đóng Tàu: ' + G.so(p.b.shipyard || 0) + ' nhà máy — ' + U.esc(p.ten) + '</h2><div class="noi">'; // lint-allow-line
  h += '<b>Hạm đội đang đậu:</b> ' + U.dsTau(p.ships);
  h += '<br><span class="mo">Thủy thủ đoàn: ' + G.so(G.thuyThu(p.ships)) + ' người · khoang hàng tổng ' +
    G.so(G.khoangHang(p.ships)) + '</span></div></div>';
  h += '<div class="panel"><h2>Đóng tàu</h2><div class="noi luoi">';
  for (var i = 0; i < G.SHIPS.length; i++) h += U.theDonVi(st, p, G.SHIPS[i], 'ship');
  h += '</div></div>';

  h += '<div class="panel"><h2>Quân đổ bộ</h2><div class="noi">';
  h += '<p class="mo">Cơ chế đặc trưng của bản gốc: <b>phá vỡ quỹ đạo trước</b>, rồi Đại Chiến Hạm mới thả ' +
    'Robot và Tank xuống. Thắng dưới mặt đất thì <b>san phẳng công trình</b> của đối phương và vét thêm kho. ' +
    'Quân đổ bộ không đánh được trên quỹ đạo, nhưng đứng ở nhà thì chống được quân đổ bộ của địch.</p>';
  h += '<table class="bang-kho-quan"><tr><th>Đang có</th><th class="r">Số lượng</th><th class="r">Chiếm chỗ</th></tr>';
  for (var b2 = 0; b2 < G.BOBINH.length; b2++) {
    var bb = G.BOBINH[b2];
    h += '<tr><td>' + U.esc(bb.ten) + '</td><td class="r sz">' + G.so((p.linh || {})[bb.id] || 0) +
      '</td><td class="r sz">' + bb.cho + ' chỗ/đơn vị</td></tr>';
  }
  h += '<tr><td>Tổng chỗ đang cần</td><td class="r sz">' + G.so(G.choLinhCan(p.linh || {})) +
    '</td><td class="r sz mo">hạm đội ở đây chở được ' + G.so(G.sucChoLinh(p.ships)) + '</td></tr></table>';
  h += '<div class="luoi cach-tren-sm">';
  for (var b3 = 0; b3 < G.BOBINH.length; b3++) h += U.theDonVi(st, p, G.BOBINH[b3], 'bo');
  h += '</div></div></div>';
  return h;
};

U.m_phongthu = function () {
  var st = U.st(), p = U.ht();
  var h = '<div class="panel"><h2>Phòng thủ hai lớp — ' + U.esc(p.ten) + ' ' + G.tdStr(p.c) + '</h2><div class="noi">';
  h += '<p class="mo">Đặc trưng của Thiên Hà Đại Chiến: phòng thủ chia làm <b>lớp quỹ đạo</b> và <b>lớp mặt đất</b>. ' +
    'Lớp quỹ đạo giao chiến ngay từ vòng 1; hạm đội địch chỉ xuống tới tầng khí quyển và đụng phòng thủ mặt đất ' +
    'từ vòng ' + G.VONG_XUONG_DAT + '. Công sự bị phá có 70% cơ hội được sửa lại sau trận.</p>';
  h += '<b>Đang có:</b> ' + U.dsTau(p.def) + '<br><b>Tên lửa:</b> ' + U.dsTau(p.mis);
  h += '</div></div>';
  var nhom = [['quydao', 'Lớp quỹ đạo'], ['dat', 'Lớp mặt đất']];
  for (var n = 0; n < nhom.length; n++) {
    h += '<div class="panel"><h2>' + nhom[n][1] + '</h2><div class="noi luoi">';
    for (var i = 0; i < G.DEFENSES.length; i++) if (G.DEFENSES[i].lop === nhom[n][0]) h += U.theDonVi(st, p, G.DEFENSES[i], 'def'); // lint-allow-line
    h += '</div></div>';
  }
  h += '<div class="panel"><h2>Tên lửa (' + G.so(p.b.missileSilo || 0) + ' hầm, chứa ' + ((p.b.missileSilo || 0) * 10) +
    ' đơn vị)</h2><div class="noi luoi">';
  for (var m = 0; m < G.MISSILES.length; m++) h += U.theDonVi(st, p, G.MISSILES[m], 'mis');
  h += '</div></div>';

  /* --- bắn tên lửa liên hành tinh --- */
  var tam = G.tamTenLua(st);
  h += '<div class="panel"><h2>Bắn tên lửa liên hành tinh</h2><div class="noi">';
  h += '<p class="mo">Tên lửa bay thẳng, không quay về, và chỉ phá <b>phòng thủ mặt đất</b> — lớp quỹ đạo ' +
    'không hề hấn gì. Bên bị bắn dùng Tên Lửa Đánh Chặn hạ 1 đổi 1. Tầm bắn = (cấp Động Cơ Xung × 5) − 1 hệ, ' +
    'chỉ trong cùng thiên hà.</p>';
  h += '<table class="bang-ten-lua"><tr><td>Đang có</td><td class="r sz">' +
    G.so(p.mis.icbm || 0) + ' quả</td></tr>' +
    '<tr><td>Tầm bắn</td><td class="r sz ' + (tam ? '' : 'do') + '">' + tam + ' hệ ' +
    '<span class="mo">(Động Cơ Xung cấp ' + (st.tech.impulse || 0) + ')</span></td></tr>' +
    '<tr><td>Sát thương mỗi quả</td><td class="r sz">' +
    G.so(G.C.SAT_THUONG_ICBM * (1 + 0.1 * (st.tech.weapon || 0))) + '</td></tr>' +
    '<tr><td>Đánh chặn của ta</td><td class="r sz">' + G.so(p.mis.interceptor || 0) + ' quả</td></tr></table>';
  if (p.mis.icbm) {
    h += '<div class="hd-td cach-tren-xs">Mục tiêu ' +
      '<input id="tl-g" aria-label="Thiên hà mục tiêu tên lửa" type="number" min="1" max="' + G.C.SO_THIEN_HA + '" value="' + p.c.g + '" readonly title="chỉ bắn được trong cùng thiên hà">:' + // lint-allow-line
      '<input id="tl-h" aria-label="Hệ mục tiêu tên lửa" type="number" min="1" max="' + G.C.SO_HE + '" value="' + p.c.h + '">:' + // lint-allow-line
      '<input id="tl-p" aria-label="Ô mục tiêu tên lửa" type="number" min="1" max="' + G.C.SO_HANH_TINH + '" value="1">' + // lint-allow-line
      ' Số quả <input id="tl-n" aria-label="Số tên lửa" type="number" min="1" max="' + (p.mis.icbm || 1) + '" value="' + (p.mis.icbm || 1) + '" style="width:70px">' + // lint-allow-line
      ' <button class="nut xoa" data-act="ban-ten-lua">PHÓNG</button></div>';
  } else {
    h += '<p class="do">Chưa có quả nào — đóng Tên Lửa Liên Hành Tinh ở trên (cần ' +
      G.so(G.slYeuCau('missileSilo', 4)) + ' Hầm Tên Lửa).</p>';
  }
  if (st.tenLua && st.tenLua.length) {
    h += '<div class="bang-cuon cach-tren-sm"><table><tr><th>Loạt</th><th>Từ</th><th>Tới</th><th class="r">Số quả</th><th>Nổ sau</th></tr>'; // lint-allow-line
    for (var z = 0; z < st.tenLua.length; z++) {
      var q3 = st.tenLua[z];
      h += '<tr><td class="sz">#' + q3.id + '</td><td class="sz">' + G.tdStr(q3.tu) + '</td><td class="sz">' +
        G.tdStr(q3.den) + '</td><td class="r sz">' + G.so(q3.n) + '</td><td class="sz cam">' + U.dem(q3.khi) + '</td></tr>'; // lint-allow-line
    }
    h += '</table></div>';
  }
  h += '</div></div>';
  return h;
};

/* ======================================================================
 * MÀN: HẠM ĐỘI
 * ==================================================================== */
U.formMoi = function () {
  var p = U.ht();
  return { den: { g: p.c.g, h: p.c.h, p: p.c.p }, mission: 'attack', pct: 100, ships: {}, linh: {}, cargo: {}, giu: 1 };
};
U.capNhatForm = function () {
  var f = U.form; if (!f) return;
  var g = document.getElementById('f-g'), h = document.getElementById('f-h'), pp = document.getElementById('f-p');
  if (g) f.den = { g: +g.value || 1, h: +h.value || 1, p: +pp.value || 1 };
  var ms = document.getElementById('f-mission'); if (ms) f.mission = ms.value;
  var pc = document.getElementById('f-pct'); if (pc) f.pct = +pc.value || 100;
  var gi = document.getElementById('f-giu'); if (gi) f.giu = Math.max(1, +gi.value || 1);
  var i, el;
  for (i = 0; i < G.SHIPS.length; i++) {
    el = document.getElementById('ft-' + G.SHIPS[i].id);
    if (el) { var n = Math.max(0, Math.floor(+el.value || 0)); if (n) f.ships[G.SHIPS[i].id] = n; else delete f.ships[G.SHIPS[i].id]; } // lint-allow-line
  }
  if (!f.linh) f.linh = {};
  for (i = 0; i < G.BOBINH.length; i++) {
    el = document.getElementById('fl-' + G.BOBINH[i].id);
    if (el) { var nb = Math.max(0, Math.floor(+el.value || 0)); if (nb) f.linh[G.BOBINH[i].id] = nb; else delete f.linh[G.BOBINH[i].id]; } // lint-allow-line
  }
  for (i = 0; i < G.RES_HANH_TINH.length; i++) {
    el = document.getElementById('fc-' + G.RES_HANH_TINH[i]);
    if (el) { var v = Math.max(0, Math.floor(+el.value || 0)); if (v) f.cargo[G.RES_HANH_TINH[i]] = v; else delete f.cargo[G.RES_HANH_TINH[i]]; } // lint-allow-line
  }
};
U.ttBay = function () {
  var st = U.st(), p = U.ht(), f = U.form;
  if (G.trong(f.ships)) return '<span class="mo">Chọn ít nhất một tàu để xem thông số chuyến bay.</span>';
  var kc = G.khoangCach(p.c, f.den);
  var tg = G.tgBay(st, f.ships, kc, f.pct);
  var nl = G.nhienLieu(st, f.ships, kc, f.pct);
  var suc = G.khoangHang(f.ships);
  var hang = 0; for (var k in f.cargo) hang += f.cargo[k];
  var ttGiu = '';
  if (f.mission === 'hold' && G.QUY_DAO_V1 && G.nhienLieuGiu) {
    var giuGiay = Math.max(1, Math.min(24, Math.floor(+f.giu || 1))) * 3600;
    var doan = Math.max(1, G.QUY_DAO_V1.segmentSeconds);
    var dau = G.nhienLieuGiu(st, f.ships, Math.min(giuGiay, doan));
    var tong;
    if (G.nhienLieuGiuTong) tong = G.nhienLieuGiuTong(st, f.ships, giuGiay);
    else {
      tong = 0;
      for (var con = giuGiay; con > 0; con -= doan)
        tong += G.nhienLieuGiu(st, f.ships, Math.min(con, doan));
    }
    var mang = Math.max(0, Math.floor((f.cargo && f.cargo.deut) || 0));
    var lop = mang < dau ? 'do' : (mang < tong ? 'vang' : 'luc');
    ttGiu = '<tr><td>NL kỳ quỹ đạo đầu</td><td class="r sz ' + lop + '">' + G.so(dau) + '</td>' +
      '<td>NL giữ đủ ' + Math.round(giuGiay / 3600) + ' giờ</td><td class="r sz ' + lop + '">' +
      G.so(tong) + ' <span class="mo">(đang chở ' + G.so(mang) + ')</span></td></tr>' +
      '<tr><td colspan="4" class="' + lop + '">Nhiên liệu giữ quỹ đạo phải nằm trong khoang hàng. ' +
      (mang < dau
        ? 'Chưa đủ kỳ đầu nên máy chủ sẽ không cho xuất kích.'
        : (mang < tong
          ? 'Đủ vào quỹ đạo, nhưng nếu không đủ một kỳ trả trước kế tiếp thì toàn bộ tàu còn lại sẽ bị phá huỷ thành phế liệu.' // lint-allow-line
          : 'Đủ theo kế hoạch hiện tại; gọi về sớm không hoàn lại phần đã trả.')) + '</td></tr>';
  }
  return '<table><tr>' +
    '<td>Khoảng cách</td><td class="r sz">' + G.so(kc) + '</td>' +
    '<td>Tốc độ hạm đội</td><td class="r sz">' + G.so(G.tocDoHam(st, f.ships)) + '</td></tr>' +
    '<tr><td>Thời gian bay</td><td class="r sz cam">' + G.tg(tg) + '</td>' +
    '<td>Cả đi lẫn về</td><td class="r sz">' + G.tg(tg * 2) + '</td></tr>' +
    '<tr><td>Nhiên liệu</td><td class="r sz ' + ((p.res.deut || 0) < nl ? 'do' : 'luc') + '">' + G.so(nl) + ' NL</td>' +
    '<td>Khoang hàng</td><td class="r sz ' + (hang > suc ? 'do' : '') + '">' + G.so(hang) + ' / ' + G.so(suc) + '</td></tr>' + // lint-allow-line
    '<tr><td>Thủy thủ đoàn</td><td class="r sz">' + G.so(G.thuyThu(f.ships)) + '</td>' +
    '<td>Khe hạm đội</td><td class="r sz">' + st.fleets.length + ' / ' + G.khe(st) + '</td></tr>' +
    ttGiu +
    (G.trong(f.linh || {}) ? '' :
      '<tr><td>Quân đổ bộ</td><td class="r sz">' + G.so(G.choLinhCan(f.linh)) + ' chỗ</td>' +
      '<td>Hạm đội chở được</td><td class="r sz ' + (G.choLinhCan(f.linh) > G.sucChoLinh(f.ships) ? 'do' : 'luc') + '">' + // lint-allow-line
      G.so(G.sucChoLinh(f.ships)) + '</td></tr>') +
    '</table>';
};

U.m_hamdoi = function () {
  var st = U.st(), p = U.ht();
  if (!U.form) U.form = U.formMoi();
  var f = U.form, i, h = '';

  h += '<div class="panel"><h2>Hạm đội đang hoạt động (' + st.fleets.length + '/' + G.khe(st) + ')</h2><div class="noi">'; // lint-allow-line
  if (!st.fleets.length) h += '<span class="mo">Không có hạm đội nào đang hoạt động.</span>';
  else {
    h += '<div class="bang-cuon"><table><tr><th>#</th><th>Nhiệm vụ</th><th>Hạm đội</th><th>Từ → Tới</th><th>Còn</th><th>Hàng</th><th></th></tr>'; // lint-allow-line
    for (i = 0; i < st.fleets.length; i++) {
      var fl = st.fleets[i];
      var dangGiu = fl.pha === 'giu';
      var khoaHam = 'fleet.' + U.esc(fl.id);
      var conLai = fl.pha === 've' ? U.dem(fl.ve_t, '', khoaHam + '.eta') : (dangGiu
        ? 'Rời quỹ đạo ' + U.dem(fl.giuDen_t, '', khoaHam + '.eta') +
          (fl.tiepNL_t && fl.tiepNL_t < fl.giuDen_t ? '<br><span class="mo">Tiếp NL ' + U.dem(fl.tiepNL_t, '', khoaHam + '.refuel') + '</span>' : '') // lint-allow-line
        : U.dem(fl.den_t, '', khoaHam + '.eta'));
      h += '<tr><td class="sz">' + fl.id + '</td><td>' + U.esc(G.byId(G.MISSIONS, fl.mission).ten) +
        (fl.pha === 've' ? ' <span class="mo">(đang về)</span>' :
          (dangGiu ? ' <span class="luc">(đang đóng quân quỹ đạo)</span>' : ' <span class="mo">(đang bay tới)</span>')) + // lint-allow-line
        (fl.doiHuong ? ' <span class="vang">↷' + fl.doiHuong + '</span>' : '') + '</td>' +
        '<td>' + U.dsTau(fl.ships) + '</td>' +
        '<td class="sz">' + G.tdStr(fl.tu) + ' → ' + G.tdStr(fl.den) + '</td>' +
        '<td class="sz">' + conLai + '</td>' +
        '<td><span data-live="' + khoaHam + '.cargo">' + U.dsRes(fl.cargo) + '</span></td>' +
        '<td class="r khong-xuong-dong">' +
        (dangGiu ? '' : '<button class="nut nho" data-act="doihuong" data-fid="' + fl.id + '">Đổi mục tiêu</button> ') +
        (fl.pha === 'di' || dangGiu ? '<button class="nut nho xoa" data-act="goive" data-fid="' + fl.id + '">Gọi về</button>' : '') + // lint-allow-line
        '</td></tr>';
    }
    h += '</table></div>';
  h += '<p class="mo cach-tren-xs">Đổi mục tiêu giữa đường là cơ chế riêng của Thiên Hà Đại Chiến: ' +
      'dùng được cả lúc đi lẫn lúc về, mất ' + G.C.DOI_MUC_TIEU_GALANA +
      ' Galana cộng phí nhiên liệu phụ trội, thời gian bay tính lại từ vị trí hiện tại.</p>';
  }
  h += '</div></div>';

  var pvGiu = Array.isArray(st.pvpGiu) ? st.pvpGiu : [];
  if (pvGiu.length) {
    h += '<div class="panel"><h2>Hạm đội đồng minh đóng quân quỹ đạo</h2><div class="noi bang-cuon"><table>' +
      '<tr><th>Chỉ huy</th><th>Hành tinh</th><th>Hạm đội</th><th>Rời quỹ đạo</th><th>Tiếp nhiên liệu</th></tr>';
    for (i = 0; i < pvGiu.length; i++) {
      var qg = pvGiu[i], keyGiu = qg.den || qg.planetKey || '', pGiu = U.htTheoKey(keyGiu);
      var khoaGiu = 'garrison.' + U.esc(qg.id);
      h += '<tr><td><b class="luc">' + U.esc(qg.ten || qg.tenA || 'Đồng minh') + '</b> ' +
        '<span class="tag-lm">' + U.esc(qg.lm || qg.lmA || '') + '</span></td>' +
        '<td>' + U.esc(pGiu ? pGiu.ten : '') + ' <span class="sz">[' + U.esc(keyGiu) + ']</span></td>' +
        '<td>' + U.dsTau(qg.ships || {}) + '</td>' +
        '<td class="sz">' + U.dem(qg.giuDen_t, '', khoaGiu + '.leave') + '</td>' +
        '<td class="sz">' + (qg.tiepNL_t && qg.tiepNL_t < qg.giuDen_t ? U.dem(qg.tiepNL_t, '', khoaGiu + '.refuel') : 'đã trả đủ') + '</td></tr>'; // lint-allow-line
    }
    h += '</table><p class="mo">Các đội này vẫn thuộc quyền chỉ huy của đồng minh nhưng cùng tham chiến ở lớp quỹ đạo. ' + // lint-allow-line
      'Mỗi đội dùng công nghệ của chính chủ sở hữu; thiệt hại được ghi lại đúng vào đội đó.</p></div></div>';
  }

  var pvToi = st.pvpToi || [];
  if (st.toi.length || pvToi.length) {
    h += '<div class="panel"><h2>Hạm đội đang bay tới hành tinh của ta</h2><div class="noi bang-cuon"><table>' +
      '<tr><th>Chỉ huy</th><th>Từ</th><th>Nhiệm vụ</th><th>Tới</th><th>Còn</th></tr>';
    for (i = 0; i < st.toi.length; i++) {
      var w = st.toi[i], pt = Number.isInteger(w.pi) && w.pi >= 0 && w.pi < st.planets.length ? st.planets[w.pi] : null;
      h += '<tr><td>' + U.esc(w.ten) + ' <span class="tag-lm">' + U.esc(w.lm || '') + '</span> <span class="mo">(NPC)</span></td>' + // lint-allow-line
        '<td class="sz">' + G.tdStr(w.tu) + '</td><td class="do">Tấn Công</td><td>' + (pt ? U.esc(U.scopeHanhTinh(pt)) : 'Mục tiêu chưa xác định · Chưa có dữ liệu') + // lint-allow-line
        '</td><td class="sz do">' + U.dem(w.den_t, '', 'alert.npc-attack:' + U.esc(w.id !== undefined ? w.id : i) + '.eta') + '</td></tr>'; // lint-allow-line
    }
    for (i = 0; i < pvToi.length; i++) {
      var q2 = pvToi[i], p2 = U.htTheoKey(q2.den);
      var tenNV = q2.nv === 'attack' ? 'Tấn Công' : (q2.nv === 'hold' ? 'Giữ Chỗ' : 'Vận Chuyển');
      var lopNV = q2.nv === 'attack' ? 'do' : 'luc';
      h += '<tr><td><b class="' + (q2.nv === 'attack' ? 'cam' : 'luc') + '">' + U.esc(q2.ten) + '</b> ' +
        '<span class="tag-lm">' + U.esc(q2.lm || '') + '</span></td>' +
        '<td class="sz">[' + U.esc(q2.tu) + ']</td><td class="' + lopNV + '">' + tenNV + '</td><td>' +
        (p2 ? U.esc(p2.ten) + ' [' + U.esc(q2.den) + ']' : 'Mục tiêu chưa xác định · Chưa có dữ liệu [' + U.esc(q2.den) + ']') + // lint-allow-line
        '</td><td class="sz ' + lopNV + '">' + U.dem(q2.den_t, '', 'alert.' + U.esc(q2.nv === 'attack' ? 'pvp-attack:' + q2.id : 'friendly-inbound:' + q2.id) + '.eta') + '</td></tr>'; // lint-allow-line
    }
    h += '</table><p class="mo">Trong mô phỏng hiện tại, hạm đội đang bay không bị chặn giữa đường — nếu không đỡ được, hãy cho hạm đội của mình ' + // lint-allow-line
      'bay đi trước khi địch tới. Đoàn Giữ Chỗ của đồng minh sẽ đóng quân và chi viện lớp quỹ đạo sau khi tới nơi. ' +
      'Muốn biết địch mang những gì thì phải gửi tàu do thám. Nhiệm vụ do thám của đối phương thì không hiện ở đây.</p>' + // lint-allow-line
      '</div></div>';
  }

  /* --- form điều hạm --- */
  h += '<div class="panel"><h2>Điều hạm đội từ ' + U.esc(p.ten) + ' ' + G.tdStr(p.c) + '</h2><div class="noi">';
  h += '<div class="luoi2"><div>';
  h += '<div class="nhom-truong"><b>Mục tiêu</b><div class="hd-td cach-tren-2xs">' +
    '<input id="f-g" aria-label="Thiên hà mục tiêu" type="number" min="1" max="' + G.C.SO_THIEN_HA + '" value="' + f.den.g + '">:' + // lint-allow-line
    '<input id="f-h" aria-label="Hệ mục tiêu" type="number" min="1" max="' + G.C.SO_HE + '" value="' + f.den.h + '">:' +
    '<input id="f-p" aria-label="Ô mục tiêu" type="number" min="1" max="' + G.C.O_THAM_HIEM + '" value="' + f.den.p + '">' + // lint-allow-line
    '<button class="nut nho" data-act="gal-tu-form">Xem hệ này</button></div></div>';
  h += '<div class="nhom-truong"><b>Nhiệm vụ</b><br><select id="f-mission" aria-label="Nhiệm vụ hạm đội" class="cach-tren-2xs" style="width:100%">'; // lint-allow-line
  for (i = 0; i < G.MISSIONS.length; i++)
    h += '<option value="' + G.MISSIONS[i].id + '"' + (f.mission === G.MISSIONS[i].id ? ' selected' : '') + '>' +
      G.MISSIONS[i].ten + '</option>';
  h += '</select><div class="mo ghi-chu">' +
    U.esc(G.byId(G.MISSIONS, f.mission).mota) + '</div></div>';
  h += '<div class="nhom-truong"><b>Tốc độ: <span id="f-pct-v">' + f.pct + '%</span></b><br>' +
    '<input id="f-pct" aria-label="Tốc độ hạm đội phần trăm" type="range" min="10" max="100" step="10" value="' + f.pct + '" style="width:100%"></div>'; // lint-allow-line
  if (f.mission === 'hold')
    h += '<div class="nhom-truong"><b>Đóng quân quỹ đạo (giờ)</b><br><input id="f-giu" aria-label="Số giờ đóng quân quỹ đạo" type="number" min="1" max="24" value="' + f.giu + '">' + // lint-allow-line
      '<div class="mo ghi-chu">Chỉ dùng tại hành tinh của mình hoặc đồng minh. ' +
      'Nhiên liệu trả trước theo từng đoạn 6 giờ từ khoang hàng; thiếu một kỳ sau khi đã đậu thì hạm đội bị phá huỷ.</div></div>'; // lint-allow-line
  h += '<div id="hd-tt">' + U.ttBay() + '</div>';
  h += '<button class="nut lon" data-act="gui">PHÁT LỆNH XUẤT KÍCH</button>';
  h += '</div><div>';

  h += '<b>Chọn tàu</b><div class="hd-luoi cach-tren-xs">';
  var coTau = false;
  for (i = 0; i < G.SHIPS.length; i++) {
    var s = G.SHIPS[i], co = p.ships[s.id] || 0;
    if (!co) continue;
    coTau = true;
    h += '<div class="hd-tau"><span>' + U.esc(s.ten) + '<br><span class="mo sz" data-live="unit.' + U.pi + '.ship.' + U.esc(s.id) + '.summary">có ' + G.so(co) + '</span></span>' + // lint-allow-line
      '<span><input id="ft-' + s.id + '" data-live="planet.' + U.pi + '.ship.' + U.esc(s.id) + '.available" aria-label="Số tàu ' + U.esc(s.ten) + '" type="number" min="0" max="' + co + '" value="' + (f.ships[s.id] || 0) + '">' + // lint-allow-line
      '<button class="nut nho" data-act="max-tau" data-id="' + s.id + '">Tất cả</button></span></div>';
  }
  if (!coTau) h += '<span class="mo">Chưa có tàu nào ở hành tinh này.</span>';
  h += '</div>';

  var choCo = G.sucChoLinh(f.ships), choCan = G.choLinhCan(f.linh || {});
  if (['attack', 'deploy', 'transport'].indexOf(f.mission) >= 0 && !G.trong(p.linh || {})) {
    h += '<b class="khoi-cach-tren-sm">Quân đổ bộ ' +
      '<span class="' + (choCan > choCo ? 'do' : 'mo') + ' sz">(' + G.so(choCan) + ' / ' + G.so(choCo) + ' chỗ)</span></b>' + // lint-allow-line
      '<div class="hd-luoi cach-tren-xs">';
    for (i = 0; i < G.BOBINH.length; i++) {
      var bb2 = G.BOBINH[i], coBB = (p.linh || {})[bb2.id] || 0;
      if (!coBB) continue;
      h += '<div class="hd-tau"><span>' + U.esc(bb2.ten) + '<br><span class="mo sz">có ' + G.so(coBB) +
        ' · ' + bb2.cho + ' chỗ</span></span>' +
        '<span><input id="fl-' + bb2.id + '" aria-label="Số quân ' + U.esc(bb2.ten) + '" type="number" min="0" max="' + coBB + '" value="' + // lint-allow-line
        ((f.linh || {})[bb2.id] || 0) + '">' +
        '<button class="nut nho" data-act="max-linh" data-id="' + bb2.id + '">Tất cả</button></span></div>';
    }
    h += '</div>';
  }
  h += '<b class="khoi-cach-tren-sm">Xếp hàng lên tàu</b><div class="hd-luoi cach-tren-xs">';
  for (i = 0; i < G.RES_HANH_TINH.length; i++) {
    var rid = G.RES_HANH_TINH[i], rr = G.byId(G.RES, rid);
    h += '<div class="hd-tau"><span><span class="res-nhan">' + U.chamRes(rr) + U.esc(rr.ten) + '</span><br><span class="mo sz">' + // lint-allow-line
      G.so(p.res[rid] || 0) + '</span></span><input id="fc-' + rid + '" aria-label="Lượng ' + U.esc(rr.ten) + ' xếp lên tàu" type="number" min="0" step="1000" value="' + // lint-allow-line
      (f.cargo[rid] || 0) + '"></div>';
  }
  h += '</div><button class="nut nho cach-tren-xs" data-act="max-hang">Xếp đầy khoang</button>';
  h += '</div></div></div></div>';
  return h;
};

/* ======================================================================
 * MÀN: THIÊN HÀ
 * ==================================================================== */
U.m_thienha = function () {
  var st = U.st(), p = U.ht();
  if (!U.gal) U.gal = { g: p.c.g, h: p.c.h };
  var g = U.gal.g, hh = U.gal.h;
  var ds = U.nguon.xemHe(g, hh);
  var d = G.diem(st);

  var h = '<div class="panel"><h2>Bản đồ thiên hà</h2><div class="noi">';
  h += '<div class="gal-dh">' +
    '<button class="nut nho" data-act="gal" data-dg="-1">◀ Thiên hà</button>' +
    'Thiên hà <input id="g-g" aria-label="Số thiên hà" type="number" min="1" max="' + G.C.SO_THIEN_HA + '" value="' + g + '" style="width:60px">' + // lint-allow-line
    '<button class="nut nho" data-act="gal" data-dg="1">▶</button>' +
    '<button class="nut nho" data-act="gal" data-dh="-1">◀ Hệ</button>' +
    'Hệ <input id="g-h" aria-label="Số hệ" type="number" min="1" max="' + G.C.SO_HE + '" value="' + hh + '" style="width:76px">' + // lint-allow-line
    '<button class="nut nho" data-act="gal" data-dh="1">▶</button>' +
    '<button class="nut nho oke" data-act="gal-di">Đi</button>' +
    '<button class="nut nho" data-act="gal-nha">Về hành tinh mẹ</button>' +
    '</div>';
  h += '<div class="bang-cuon"><table><tr><th>Ô</th><th>Hành tinh</th><th>Chỉ huy</th><th>Liên minh</th>' +
    '<th class="r">Điểm</th><th>Phế liệu</th><th>Hành động</th></tr>';
  if (APP.mp && !ds.length)
    h += '<tr><td colspan="7" class="mo">Đang tải dữ liệu hệ ' + g + ':' + hh + '…</td></tr>';
  for (var i = 0; i < ds.length; i++) {
    var o = ds[i], c = o.c;
    var cls = '';
    if (o.loai === 'trong' || o.loai === 'sau') cls = 'trong';
    else if (o.loai === 'toi') cls = 'toi';
    else if (o.loai === 'nguoi') cls = 'nguoi';
    else if (o.npc && o.npc.bo) cls = 'npc-bo';
    h += '<tr class="' + cls + '"><td class="sz">' + (o.loai === 'sau' ? '<span class="tim">' + c.p + '</span>' : c.p) + '</td>'; // lint-allow-line
    if (o.loai === 'sau') {
      h += '<td class="tim">— vùng không gian sâu —</td><td class="mo">chỉ nhận nhiệm vụ Thám Hiểm</td><td></td><td class="r"></td>'; // lint-allow-line
    } else if (o.loai === 'trong') {
      var Lt = G.LHT(G.loaiTheoViTri(st.seed, c));
      h += '<td class="mo">— trống — <span style="color:' + Lt.mau + '">' + U.esc(Lt.ten) + '</span></td><td></td><td></td><td class="r"></td>'; // lint-allow-line
    } else if (o.loai === 'toi') {
      h += '<td><b>' + U.esc(o.p.ten) + '</b></td><td class="luc">' + U.esc(st.ten) + ' (ta)</td><td class="tag-lm">' +
        U.esc(st.lm ? st.lm.ten : '') + '</td><td class="r sz">' + G.so(d.tong) + '</td>';
    } else if (o.loai === 'nguoi') {
      h += '<td>' + U.esc(o.htTen) + '</td><td class="cam"><b>' + U.esc(o.ten) + '</b>' +
        (o.online ? ' <span class="luc" title="đang chơi">●</span>' : '') +
        (o.bo ? ' <span class="vang">(lâu không vào)</span>' : '') +
        '</td><td class="tag-lm">' + U.esc(o.lm || '') + '</td><td class="r sz">' + G.so(o.diem) + '</td>';
    } else {
      var n = o.npc;
      var Ln = G.LHT(G.loaiTheoViTri(st.seed, c));
      h += '<td>' + U.esc(n.htTen) + ' <span class="mo" style="color:' + Ln.mau + '">' + U.esc(Ln.ten) + '</span></td><td>' + // lint-allow-line
        U.esc(n.ten) + (n.bo ? ' <span class="vang">(bỏ hoang)</span>' : '') +
        '</td><td class="tag-lm">' + U.esc(n.lm) + '</td><td class="r sz">' + G.so(n.diem) + '</td>';
    }
    h += '<td class="pl">' + (o.debris ? G.soNgan(o.debris.metal) + ' KL / ' + G.soNgan(o.debris.crystal) + ' TA' : '') + '</td>'; // lint-allow-line
    h += '<td class="khong-xuong-dong">';
    var td = c.g + ',' + c.h + ',' + c.p;
    if (o.loai === 'npc' || o.loai === 'nguoi') {
      h += '<button class="nut nho" data-act="nv" data-td="' + td + '" data-m="spy">Do thám</button> ';
      if (o.loai === 'npc' || !APP.mp || (o.chien && o.chien.duoc))
        h += '<button class="nut nho xoa" data-act="nv" data-td="' + td + '" data-m="attack">Tấn công</button> ';
      else if (o.chien && o.chien.trang === 'dongminh')
        h += '<span class="luc sz">Đồng minh</span> ';
      else if (o.chien && o.chien.trang === 'dinhchien')
        h += '<span class="lam sz">Đình chiến · ' + U.dem(o.chien.hieuLuc) + '</span> ';
      else if (o.chien && o.chien.trang === 'cho')
        h += '<span class="vang sz">Được đánh sau ' + U.dem(o.chien.hieuLuc) + '</span> ';
      else if (!o.chien || o.chien.coQuyenTuyen !== false)
        h += '<button class="nut nho xoa" data-act="tuyen-chien" data-tk="' + o.tk + '" data-ten="' +
          U.esc(o.ten) + '">Tuyên chiến</button> ';
      else
        h += '<span class="mo sz">Chủ liên minh mới được tuyên chiến</span> ';
      if (st.spy && st.spy[o.key]) h += '<button class="nut nho" data-act="xem-tt" data-key="' + o.key + '">Tin tình báo</button> '; // lint-allow-line
    } else if (o.loai === 'sau') {
      h += '<button class="nut nho" data-act="nv" data-td="' + td + '" data-m="thamhiem">Thám hiểm</button> ';
    } else if (o.loai === 'trong') {
      h += '<button class="nut nho" data-act="nv" data-td="' + td + '" data-m="colonize">Thực dân</button> ';
    } else {
      h += '<button class="nut nho" data-act="nv" data-td="' + td + '" data-m="transport">Vận chuyển</button> ';
    }
    if (o.loai === 'nguoi') {
      if (APP.mp) h += '<button class="nut nho" data-act="hd-mo" data-tk="' + o.tk + '" data-ten="' +
        U.esc(o.ten) + '">Chào bán</button> ';
      if (!APP.mp || (o.chien && o.chien.trang === 'dongminh')) {
        h += '<button class="nut nho" data-act="nv" data-td="' + td + '" data-m="transport">Tiếp tế</button> ';
        h += '<button class="nut nho" data-act="nv" data-td="' + td + '" data-m="hold">Đóng quân</button> ';
      }
      if (APP.mp) h += '<button class="nut nho" data-act="gui-thu" data-ten="' + U.esc(o.ten) + '">Gửi thư</button> ';
    }
    if (o.loai === 'toi' && !G.bang(c, p.c))
      h += '<button class="nut nho" data-act="nv" data-td="' + td + '" data-m="hold">Đóng quân</button> ';
    if (o.debris) h += '<button class="nut nho" data-act="nv" data-td="' + td + '" data-m="recycle">Thu hồi</button>';
    h += '</td></tr>';
  }
  h += '</table></div>';
  h += '<p class="mo">Vũ trụ có ' + G.C.SO_THIEN_HA + ' thiên hà × ' + G.C.SO_HE + ' hệ × ' + G.C.SO_HANH_TINH +
    ' hành tinh, sinh tất định từ hạt giống <b>' + U.esc(st.seed) + '</b>. ' +
    (APP.mp ? 'Ô màu <span class="cam">cam</span> là hành tinh của người chơi khác. Phải tuyên chiến và chờ Hội Đồng Bảo An 24 giờ trước khi đánh; chỉ đồng minh mới tiếp tế được cho nhau. ' // lint-allow-line
            : 'Hành tinh <span class="vang">bỏ hoang</span> ít phòng thủ nhưng nhiều tài nguyên.') + '</p>';
  h += '</div></div>';
  return h;
};

/* ======================================================================
 * MÀN: LIÊN MINH / XẾP HẠNG
 * ==================================================================== */
U.m_lienminh = function () {
  var st = U.st();
  var h = '<div class="panel"><h2>Liên minh</h2><div class="noi">';
  if (st.lm) {
    h += '<h3>' + U.esc(st.lm.ten) + '</h3>';
    h += '<p>Gia nhập ngày ' + G.gio(st.lm.t * 1000) + '. Quyền lợi: <b>+5% sản lượng</b> toàn đế quốc, ' +
      'được đứng tên liên minh trên bảng xếp hạng' + (APP.mp ? ' và dùng kênh chat riêng' : '') + '.</p>';
    /* [v7] chính thể & phiếu — chỉ bản nhiều người có bảng phiếu thật */
    if (APP.mp && U.nguon.chinhThe) {
      var ctTen = { docTai: 'Độc Tài', danChu: 'Dân Chủ', congHoa: 'Cộng Hoà' };
      h += '<p>Chính thể: <b class="vang">' + (ctTen[U.nguon.chinhThe()] || 'Độc Tài') + '</b>' +
        (U.nguon.duocBau ? ' · ta là <b>đại biểu/bỏ phiếu được</b>' : '') + '</p>';
      var phieu = U.nguon.phieuDS ? U.nguon.phieuDS() : [];
      if (phieu.length) {
        h += '<div class="bang-cuon"><table><tr><th>Phiếu</th><th class="r">Tán thành / Chống</th>' +
          '<th class="r">Hạn</th><th class="r">Kết quả</th><th></th></tr>';
        for (var pv = 0; pv < phieu.length; pv++) {
          var P = phieu[pv];
          var mo = P.dangMo;
          h += '<tr><td>' + P.loai + ' #' + P.id + (P.doiTuong ? ' → #' + P.doiTuong : '') + '</td>' +
            '<td class="r sz luc">' + P.ung + '</td><td class="r sz do">' + P.chong + '</td>' +
            '<td class="r sz">' + (mo ? G.tg(P.hetHan - U.st().now) : (P.ketQua === 'dat' ? 'ĐẠT' : 'Không đạt')) + '</td>' + // lint-allow-line
            '<td class="r">' + (mo && U.nguon.duocBau ?
              '<button class="nut nho oke" data-act="bau-phieu" data-id="' + P.id + '" data-giatri="1">Tán thành</button> ' + // lint-allow-line
              '<button class="nut nho xoa" data-act="bau-phieu" data-id="' + P.id + '" data-giatri="0">Chống</button>' : '') + // lint-allow-line
            '</td></tr>';
        }
        h += '</table></div>';
      }
    }
    if (U.nguon.thanhVien) {
      var tv = U.nguon.thanhVien(st.lm.ten);
      if (tv && tv.length) {
        h += '<div class="bang-cuon"><table><tr><th>Thành viên</th><th class="r">Điểm</th><th class="r">Hành tinh</th>' + // lint-allow-line
          (APP.mp ? '<th></th>' : '') + '</tr>';
        for (var t = 0; t < tv.length; t++)
          h += '<tr' + (tv[t].ta ? ' class="toi"' : '') + '><td>' + U.esc(tv[t].ten) +
            (tv[t].chu ? ' <b class="vang">[Chủ]</b>' : '') + (tv[t].ta ? ' <b class="luc">(ta)</b>' : '') +
            '</td><td class="r sz">' + G.so(tv[t].diem) + '</td><td class="r sz">' + tv[t].ht + '</td>' +
            (APP.mp ? '<td class="r">' + (tv[t].ta ? '' : '<button class="nut nho" data-act="chuyen-galana" data-tk="' +
              tv[t].tk + '" data-ten="' + U.esc(tv[t].ten) + '">Chuyển Galana</button>') + '</td>' : '') + '</tr>';
        h += '</table></div>';
      }
    }
    h += '<button class="nut xoa cach-tren-xs" data-act="lm-ra">Rời liên minh</button>';
  } else {
    if (APP.mp && U.danhBaLM) return h + U.danhBaLM() + '</div></div>';
    h += '<p class="mo">Gia nhập liên minh để nhận <b>+5% sản lượng</b> và danh nghĩa trên bảng xếp hạng. ' +
      (APP.mp ? 'Bản nhiều người còn có kênh chat riêng; chủ liên minh phải duyệt đơn trước khi thành viên được vào.' : '') + '</p>'; // lint-allow-line
    var ds = U.nguon.dsLM();
    h += '<div class="bang-cuon"><table><tr><th>Liên minh</th><th class="r">Thành viên</th><th class="r">Tổng điểm</th><th></th></tr>'; // lint-allow-line
    for (var i = 0; i < ds.length; i++) {
      var e = ds[i];
      var daXin = U.nguon.daXin && U.nguon.daXin(e.ten);
      var sl = e.sl, dm = e.diem;
      if (sl === undefined) {
        sl = 0; dm = 0;
        var xh = U.nguon.xepHang();
        for (var j = 0; j < xh.length; j++) if (xh[j].lm === e.ten) { sl++; dm += xh[j].diem; }
      }
      h += '<tr><td class="tag-lm">' + U.esc(e.ten) + '</td><td class="r sz">' + G.so(sl) + '</td><td class="r sz">' + G.so(dm) + // lint-allow-line
        '</td><td class="r"><button class="nut nho oke" data-act="lm-vao" data-ten="' + U.esc(e.ten) + '"' +
        (daXin ? ' disabled' : '') + '>' + (daXin ? 'Đã gửi đơn' : 'Xin vào') + '</button></td></tr>';
    }
    h += '</table></div>';
  }
  h += '</div></div>';
  return h;
};

/* [v7] Ngân Hàng & Thị Trường — bộ ba tài chính của bản gốc:
 * ngân hàng lãi 0,07–2%/ngày, siêu thị giá gốc thuế 10%, tự do thuế 5% giao 6h. */
U.tabTC = 'nganhang';
U.idDonHuy = function (don) {
  if (APP.mp && don && don.choId !== undefined && don.choId !== null) return don.choId;
  return don ? don.id : '';
};

U.soGiaoDich = function (st) {
  var ds = st.soGiaoDich || [];
  var ten = { diemDanh: 'Điểm danh', nhiemVu: 'Thưởng nhiệm vụ',
    giuCho: 'Giữ tiền đặt mua', hoanCho: 'Giải phóng tiền đặt mua',
    gopQuy: 'Góp quỹ liên minh', nhanQuy: 'Nhận từ quỹ liên minh',
    gui: 'Gửi tiền', rut: 'Rút tiền', lai: 'Nhập lãi', dauTu: 'Đầu tư', daoHan: 'Đáo hạn',
    ban: 'Bán sau thuế', mua: 'Mua hàng', baoTri: 'Bảo trì', thuong: 'Thưởng', chuyen: 'Chuyển đi', nhan: 'Nhận tiền' };
  function soTien(value) {
    if (!value) return '—';
    return '<span class="' + (value < 0 ? 'do' : 'luc') + '">' + (value > 0 ? '+' : '') +
      value.toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + '</span>';
  }
  var html = '<details class="so-de-quoc" id="so-giao-dich"><summary>Sổ giao dịch · ' + ds.length + '</summary>';
  if (!ds.length) return html + '<p>Chưa có giao dịch. Gửi hoặc rút tiền để ghi dòng đầu tiên.</p></details>';
  return html + '<p class="mo">Tối đa 60 giao dịch gần nhất · Galana</p><ol class="giao-dich">' +
    ds.map(function (row) {
      return '<li><b>' + U.esc(ten[row.loai] || 'Giao dịch') + '</b><small>' + G.gio(row.t * 1000) + '</small>' +
        '<span>Ví ' + soTien(row.vi) + '</span><span>Tiền gửi ' + soTien(row.gui) + '</span>' +
        '<small>Số dư gửi: ' + G.so(row.soDu) + '</small></li>';
    }).join('') + '</ol></details>';
};

U.ngayThang = function (day) {
  return new Date(day * 86400000).toISOString().slice(5, 10).split('-').reverse().join('/');
};

U.kyGiaoThuong = function (ds, ngay) {
  var dauTuan = ngay - (ngay + 3) % 7;
  var dauThang = ngay - new Date(ngay * 86400000).getUTCDate() + 1;
  return [['Hôm nay', ngay], ['Tuần này', dauTuan], ['Tháng này', dauThang]].map(function (ky) {
    var tong = { ten: ky[0], tu: ky[1], thu: 0, chi: 0, lai: 0, luot: 0, doi: 0 };
    for (var row of ds) {
      if (row.ngay < tong.tu || row.ngay > ngay) continue;
      for (var cot of ['thu', 'chi', 'lai', 'luot', 'doi']) tong[cot] += row[cot];
    }
    return tong;
  });
};

U.baoCaoNgay = function (st) {
  var ngay = G.ngayVN(st.now);
  var ds = (st.thuChiNgay || []).filter(function (row) { return row.ngay > ngay - 30 && row.ngay <= ngay; });
  var dau = '<details id="thu-chi-ngay" class="so-de-quoc"><summary>Thu chi theo ngày · 30 ngày</summary>';
  if (!ds.length) return dau + '<p>Chưa có thu chi. Thuế và các khoản thanh toán sẽ hiện ở đây.</p></details>';
  function gl(so) { return so.toLocaleString('vi-VN', { maximumFractionDigits: 2 }); }
  return dau + '<p>Ví và tiền gửi · giờ Việt Nam. Gửi và rút không làm đổi tổng. Đầu tư tính là chi, ' +
    'đáo hạn tính cả vốn và lãi vào thu. Số liệu tại lúc mở báo cáo.</p><ol class="giao-dich">' +
    ds.map(function (row) {
      var rong = row.thu - row.chi;
      return '<li><b>' + (row.ngay === ngay ? 'Hôm nay' : U.ngayThang(row.ngay)) + '</b><strong class="sz ' +
        (rong < 0 ? 'do' : 'luc') + '">' + (rong > 0 ? '+' : '') + gl(rong) + ' GL</strong>' +
        '<span>Thu ' + gl(row.thu) + '</span><span>Chi ' + gl(row.chi) + '</span>' +
        '<small>Thuế ' + gl(row.thue) + ' · Lãi gửi ' + gl(row.lai) + ' · Bảo trì ' + gl(row.baoTri) +
        '</small></li>';
    }).join('') + '</ol></details>';
};

U.banTinGia = function (ds, ngay) {
  var ganDay = (ds || []).filter(function (row) { return row.ngay === ngay; });
  var luot = 0, tong = 0, khoiLuong = {};
  ganDay.forEach(function (row) {
    luot += row.luot;
    tong += row.triGia;
    khoiLuong[row.res] = (khoiLuong[row.res] || 0) + row.so;
  });
  var dau = G.RES_HANH_TINH.slice().sort(function (trai, phai) {
    return (khoiLuong[phai] || 0) - (khoiLuong[trai] || 0);
  })[0];
  return '<section class="panel tin-kinh-te"><h2>Bản tin kinh tế · ' + (APP.mp ? 'Toàn vũ trụ' : 'Chợ NPC') +
    '</h2><div class="noi">' + (luot ? '<b>' + G.so(luot) + ' lượt khớp · ' + G.so(tong) + ' Galana</b>' +
    '<p>Khối lượng lớn nhất: ' + U.esc(G.byId(G.RES, dau).ten) + ' · ' + G.so(khoiLuong[dau]) + ' đơn vị.</p>' :
    'Hôm nay chưa có giao dịch khớp lệnh.') + '<small>Từ 00:00 giờ Việt Nam · Cả hai chợ · Trước thuế</small>' +
    '</div></section>';
};

function giaoDichCho(ds, ngay, loai, key) {
  return ds.filter(function (row) {
    return row.loai === loai && row.res === key && row.so > 0 && row.ngay > ngay - 30 && row.ngay <= ngay;
  }).sort(function (trai, phai) { return trai.ngay - phai.ngay; });
}

U.cungCau = function (ds, ngay, loai, don) {
  var cung = {};
  don.forEach(function (row) {
    if (row.loai && row.loai !== loai) return;
    cung[row.res] = (cung[row.res] || 0) + (row.soConLai ?? row.so);
  });
  var tran = Math.max(1, ...Object.values(cung));
  var html = '<details class="so-de-quoc" id="cung-cau"><summary>Hàng đang bán và lượng đã khớp</summary>' +
    '<p>Thanh ngang: hàng còn trên chợ, kể cả đơn của bạn. Cột theo ngày: lượng đã mua và số lượt khớp. ' +
    'Không tính nhu cầu chưa giao dịch.</p><div class="luoi nhip-cho">';
  G.RES_HANH_TINH.forEach(function (key) {
    var res = G.byId(G.RES, key), ton = cung[key] || 0;
    var rows = giaoDichCho(ds, ngay, loai, key);
    function cotNgay(chiso, donVi, mau) {
      var dinh = Math.max(...rows.map(function (row) { return row[chiso]; }));
      var tong = rows.reduce(function (sum, row) { return sum + row[chiso]; }, 0);
      var nhan = G.so(tong) + ' ' + donVi;
      return '<div class="sz">' + nhan + '</div><svg viewBox="0 0 300 48" role="img" aria-label="' +
        U.esc(res.ten) + ': ' + nhan + ' trong 30 ngày">' + rows.map(function (row) {
          var cao = 46 * row[chiso] / dinh;
          return '<rect x="' + (292 - (ngay - row.ngay) * 10) + '" y="' + (47 - cao) + '" width="7" height="' +
            cao + '" fill="' + mau + '"><title>' + U.ngayThang(row.ngay) + ': ' + G.so(row[chiso]) + ' ' +
            donVi + '</title></rect>';
        }).join('') + '</svg><small>Đỉnh ngày: ' + G.so(dinh) + '</small>';
    }
    html += '<div id="cung-' + key + '"><b>' + U.esc(res.ten) + '</b> · Đang bán: <strong class="sz">' +
      G.so(ton) + '</strong><svg viewBox="0 0 300 6" aria-hidden="true"><rect width="' + (300 * ton / tran) +
      '" height="6" fill="' + res.mau + '"></rect></svg>' + (rows.length ?
        cotNgay('so', 'đơn vị đã khớp', res.mau) + cotNgay('luot', 'lượt khớp', 'var(--color-info)') :
        '<small>Chưa khớp trong 30 ngày.</small>') + '</div>';
  });
  return html + '</div><small>' + U.ngayThang(ngay - 29) + ' → ' + U.ngayThang(ngay) +
    ' · Mỗi biểu đồ cột có thang riêng. Xem từng ngày trong Giá khớp lệnh.</small></details>';
};

U.bangGia = function (ds, ngay, loai) {
  var html = '<details class="so-de-quoc" id="gia-khop"><summary>Giá khớp lệnh · 30 ngày</summary>' +
    '<p>Galana mỗi đơn vị, bình quân theo khối lượng. Ngày không có giao dịch để trống.</p>';
  var gia = function (value) { return value.toLocaleString('vi-VN', { maximumFractionDigits: 2 }); };
  var ngayThang = U.ngayThang;
  var cot = '';
  G.RES_HANH_TINH.forEach(function (key) {
    var res = G.byId(G.RES, key);
    var rows = giaoDichCho(ds, ngay, loai, key);
    if (!rows.length) return;
    var max = Math.max(...rows.map(function (row) { return row.triGia / row.so; }));
    var cuoi = rows[rows.length - 1];
    cot += '<div><b>' + U.esc(res.ten) + '</b> · ' + gia(cuoi.triGia / cuoi.so) + ' GL (' + ngayThang(cuoi.ngay) +
      ')<svg viewBox="0 0 300 76" role="img" aria-label="Giá ' + U.esc(res.ten) + ' trong 30 ngày">';
    var bang = '';
    rows.forEach(function (row) {
      var value = row.triGia / row.so, cao = value / max * 72;
      var nhan = ngayThang(row.ngay) + ': ' + gia(value) + ' GL · ' + G.so(row.so) + ' đơn vị';
      nhan += ' · ' + G.so(row.luot) + ' lượt khớp';
      cot += '<rect x="' + (292 - (ngay - row.ngay) * 10) + '" y="' + (74 - cao) + '" width="7" height="' +
        cao + '" fill="' + res.mau + '"><title>' + nhan + '</title></rect>';
      bang += '<li>' + nhan + '</li>';
    });
    cot += '</svg><small>' + ngayThang(ngay - 29) + ' → ' + ngayThang(ngay) + ' · Đỉnh ' + gia(max) +
      ' GL</small><details id="gia-' + key + '"><summary>Số liệu từng ngày</summary><ol>' + bang +
      '</ol></details></div>';
  });
  return html + (cot ? '<div class="luoi bieu-gia">' + cot + '</div>' : '<p>Chưa có giao dịch ở chợ này.</p>') +
    '</details>';
};

U.m_taichinh = function () {
  var st = U.st(), p = U.ht();
  var tab = U.tabTC || 'nganhang';
  var tenTab = { nganhang: 'Ngân Hàng Vũ Trụ', sieuthi: 'Siêu Thị Thiên Hà', tudo: 'Thị Trường Tự Do' };
  if (APP.mp) tenTab.hopdong = 'Hợp đồng';
  if (APP.mp) tenTab.thuongmai = 'Sổ giao thương';
  var h = '<div class="panel"><h2>Tài Chính Đế Quốc</h2><div class="noi">';
  h += '<div class="gal-dh">';
  for (var tb in tenTab)
    h += '<button class="nut nho' + (tab === tb ? ' oke' : '') + '" data-act="tab-tc" data-tab="' + tb + '">' + tenTab[tb] + '</button> '; // lint-allow-line
  h += '</div>';

  if (tab === 'hopdong' && APP.mp) return h + U.hopDong() + '</div></div>';
  if (tab === 'thuongmai' && APP.mp) return h + U.soThuongMai(st.thuongMai) + '</div></div>';
  if (tab === 'nganhang') {
    var laiNgay = G.laiNganHangNgay(st.nganHang.soDu);
    var duChi = U.duBaoBaoTri(st), con = duChi.con;
    h += '<h3 class="cach-tren-sm">Thu chi toàn đế quốc · kỳ bảo trì tới</h3>' +
      '<table><tr><td>Ví hiện tại</td><td class="r sz">' + G.so(st.galana) + ' GL</td></tr>' +
      '<tr><td>Thuế dự thu từ ' + st.planets.length + ' hành tinh</td><td class="r sz luc">+' +
      G.so(duChi.thu) + ' GL</td></tr><tr><td>Bảo trì và nợ cũ</td><td class="r sz do">−' +
      G.so(Math.ceil(duChi.chi)) + ' GL</td></tr><tr><th>' + (con < 0 ? 'Còn thiếu' : 'Dự kiến còn') +
      '</th><td class="r sz ' + (con < 0 ? 'do' : 'luc') + '">' + G.so(Math.abs(con)) + ' GL</td></tr></table>' +
      '<p class="mo">Ước tính lúc mở bảng với mức thuế hiện tại, chưa tính giao dịch hay nghiên cứu.</p>';
    h += '<table class="cach-tren-xs"><tr><td>Số dư gửi</td><td class="r sz">' + G.so(st.nganHang.soDu) + ' Galana</td></tr>' + // lint-allow-line
      '<tr><td>Lãi hiện tại</td><td class="r sz luc">' + (laiNgay * 100).toFixed(2) + '%/ngày' +
      (st.nganHang.laiLuc >= 1 ? ' (+' + G.so(Math.floor(st.nganHang.laiLuc)) + ' chờ kết toán)' : '') + '</td></tr>' +
      '<tr><td>Uranium</td><td class="r sz">' + G.so(st.uranium || 0) + '</td></tr>' +
      '<tr><td>Lương gián điệp</td><td class="r sz ' +
      ((Number(st.luongGD.traLuc) || 0) > 0 || st.luongGD.phanBoi ? 'do' : 'luc') + '">' +
      (st.luongGD.phanBoi ? 'PHẢN BỘI! Nợ ' + G.so(Math.ceil(st.luongGD.traLuc)) + ' NL' :
        (Number(st.luongGD.traLuc) > 0 ? 'Nợ ' + G.so(Math.ceil(st.luongGD.traLuc)) + ' NL — trả ngay!' : 'Đang trả đúng hạn')) + // lint-allow-line
      '</td></tr></table>';
    if ((Number(st.luongGD.traLuc) || 0) > 0)
      h += '<button class="nut nho oke" data-act="tra-luong">Trả lương gián điệp ngay</button>';
    h += '<div>Gửi <input id="nh-gui" aria-label="Số Galana gửi ngân hàng" type="number" min="1" style="width:120px"> Galana ' + // lint-allow-line
      '<button class="nut nho oke" data-act="gui-nh">Gửi</button> ' +
      '<button class="nut nho" data-act="rut-nh-all">Rút hết</button></div>';
    h += '<div class="cach-tren-xs">Rút <input id="nh-rut" aria-label="Số Galana rút ngân hàng" type="number" min="1" style="width:120px"> Galana ' + // lint-allow-line
      '<button class="nut nho" data-act="rut-nh">Rút</button></div>';
    h += U.baoCaoNgay(st) + U.soGiaoDich(st);
    /* đầu tư siêu thị */
    h += '<h3 class="cach-tren-sm">Đầu Tư Siêu Thị Thiên Hà</h3>';
    if ((st.dauTuST.ketThucAt || 0) > st.now) {
      h += '<p>Đang đầu tư <b>' + G.so(st.dauTuST.von) + '</b> Galana — đáo hạn ' + G.tg(st.dauTuST.ketThucAt - st.now) + // lint-allow-line
        '. Lãi tích lũy: ' + G.so(G.laiDauTu(st.dauTuST)) + ' Galana. Không rút giữa kỳ.</p>';
    } else {
      h += '<p>Khóa vốn 7 ngày. Lãi bằng thuế bán hàng của bạn tại Siêu Thị trong kỳ, tối đa 5% vốn.</p>' +
        '<div>Đầu tư <input id="st-von" aria-label="Số Galana đầu tư siêu thị" type="number" min="1"> Galana ' +
        '<button class="nut nho oke" data-act="dau-tu-st">Đầu tư</button></div>';
    }
    /* uranium */
    h += '<h3 class="cach-tren-sm">Uranium: <b>' + G.so(st.uranium || 0) + '</b></h3>';
    h += '<div><button class="nut nho" data-act="tang-toc"' + (p.qB.length && p.qB[0].xong ? '' : ' disabled') + '>Tăng tốc lô đang xây (' + // lint-allow-line
      G.KINH_TE_V1.uraniumTangToc + ' Ur)</button> ' +
      '<button class="nut nho" data-act="mua-diem">Mua 1 điểm Kỹ Thuật (' + G.KINH_TE_V1.uraniumMotDiem + ' Ur)</button></div>'; // lint-allow-line
  } else {
    /* thị trường: đơn đối tác */
    var donNgoai = [];
    if (!APP.mp) donNgoai = G.npcCho(st);
    else if (U.nguon.choDonNgoai) donNgoai = U.nguon.choDonNgoai(tab);
    var lichSu = APP.mp ? U.nguon.lichSuGia(tab) : st.lichSuGia || [];
    if (!APP.mp) h += U.banTinGia(lichSu, G.ngayVN(st.now));
    if (lichSu) h += U.cungCau(lichSu, G.ngayVN(st.now), tab,
      APP.mp ? U.nguon.cungCho(tab) : donNgoai.concat(st.choDon || []));
    h += lichSu ? U.bangGia(lichSu, G.ngayVN(st.now), tab) : '<p>Đang tải lịch sử giá…</p>';
    h += '<p>Kho nhận: <b>' + U.esc(p.ten) + '</b> ' + G.tdStr(p.c) + '</p>';
    if (APP.mp && lichSu) h += U.lenhMua(tab);
    h += '<h4 class="cach-tren-sm">' + (tab === 'sieuthi' ? 'Hàng đang bán (giá gốc, giao ngay)' : 'Đơn chào bán (tự định giá, hàng về sau 6 giờ)') + '</h4>'; // lint-allow-line
    h += '<div class="bang-cuon"><table><tr><th>Tài nguyên</th><th class="r">Còn</th><th class="r">Giá GL/đơn vị</th><th class="r">Mua số lượng</th><th></th></tr>'; // lint-allow-line
    for (var i = 0; i < donNgoai.length; i++) {
      var d = donNgoai[i];
      if (d.loai !== tab && !(d.npc && tab === 'sieuthi')) continue;
      h += '<tr><td><span class="res-nhan">' + U.chamRes(G.byId(G.RES, d.res)) + U.esc(G.byId(G.RES, d.res).ten) + '</span></td>' + // lint-allow-line
        '<td class="r sz">' + G.so(d.soConLai) + '</td><td class="r sz">' + G.so(d.gia) + '</td>' +
        '<td class="r"><input id="mua-' + d.id + '" aria-label="Số lượng ' + U.esc(G.byId(G.RES, d.res).ten) + ' cần mua" type="number" min="1" style="width:100px"></td>' + // lint-allow-line
        '<td class="r"><button class="nut nho oke" data-act="mua-don" data-id="' + d.id + '">Mua</button></td></tr>';
    }
    h += '</table></div>';
    /* đơn của ta */
    var donTa = (st.choDon || []).filter(function (x) { return !x.npc && x.loai === tab; });
    if (donTa.length) {
      h += '<h4 class="cach-tren-sm">Đơn đang mở của ta</h4><div class="bang-cuon"><table>' +
        '<tr><th>Tài nguyên</th><th class="r">Còn</th><th class="r">Giá</th><th class="r">' +
        (donTa.some(don => don.daBan) ? 'Đã bán / Thu nhập sau thuế' : '') + '</th><th></th></tr>';
      for (var j = 0; j < donTa.length; j++) {
        var dj = donTa[j];
        var idHuy = U.idDonHuy(dj);
        h += '<tr><td><span class="res-nhan">' + U.chamRes(G.byId(G.RES, dj.res)) + U.esc(G.byId(G.RES, dj.res).ten) + '</span></td>' + // lint-allow-line
          '<td class="r sz">' + G.so(dj.soConLai) + '</td><td class="r sz">' + G.so(dj.gia) + '</td>' +
          '<td class="r sz">' + (dj.daBan ? G.so(dj.daBan) + ' / ' + G.so(dj.thuNhap || 0) : '') +
          (dj.han ? '<br>Hết hạn sau ' + U.dem(dj.han) : '') + '</td>' +
          '<td class="r"><button class="nut nho xoa" data-act="huy-don" data-id="' + U.esc(String(idHuy)) + '">Huỷ</button></td></tr>'; // lint-allow-line
      }
      h += '</table></div>';
    }
    /* đăng bán */
    h += '<h4 class="cach-tren-sm">Đăng bán từ ' + U.esc(p.ten) + '</h4>';
    if (APP.mp) h += '<p>Khớp ngay với giá mua cao nhất đủ điều kiện. Chỉ phần còn lại được đăng bán.</p>';
    if (APP.mp) h += U.thoiHanCho('ban-han');
    h += '<div class="bang-cuon"><table><tr>';
    for (var r2 = 0; r2 < G.RES_HANH_TINH.length; r2++) {
      var resId = G.RES_HANH_TINH[r2];
      h += '<td><span class="res-nhan">' + U.chamRes(G.byId(G.RES, resId)) + U.esc(G.byId(G.RES, resId).ky) +
        '</span>: <input id="ban-' + resId + '" aria-label="Số lượng ' + U.esc(G.byId(G.RES, resId).ten) + ' đăng bán" type="number" min="0" style="width:90px"></td>'; // lint-allow-line
    }
    if (tab === 'tudo') h += '<td>Giá GL: <input id="ban-gia" aria-label="Giá Galana mỗi đơn vị" type="number" min="1" style="width:90px"></td>'; // lint-allow-line
    h += '<td><button class="nut nho oke" data-act="dang-ban" data-loai="' + tab +
      '">Đăng bán</button></td></tr></table></div>';
    if (tab === 'tudo') {
      h += '<p class="mo">Thuế 5%. Hàng đến tay người mua sau 6 giờ — đúng nhịp bảo trì của bản gốc.</p>';
    }
    /* hàng đang về */
    var dangVe = [];
    for (var pi = 0; pi < st.planets.length; pi++)
      for (var g2 = 0; g2 < (st.planets[pi].giaoHang || []).length; g2++)
        dangVe.push({ p: st.planets[pi].ten, hang: st.planets[pi].giaoHang[g2] });
    if (dangVe.length) {
      h += '<h4 class="cach-tren-sm">Hàng đang về</h4><ul>';
      for (var v3 = 0; v3 < dangVe.length; v3++)
        h += '<li>' + G.so(dangVe[v3].hang.so) + ' ' + G.byId(G.RES, dangVe[v3].hang.res).ten + ' → ' +
          U.esc(dangVe[v3].p) + ' (còn ' + G.tg(dangVe[v3].hang.xongAt - st.now) + ')</li>';
      h += '</ul>';
    }
  }
  h += '</div></div>';
  return h;
};

U.XH_LOAI = [
  { id: 'tong', ten: 'Tổng điểm' },
  { id: 'kt', ten: 'Kinh tế' },
  { id: 'ct', ten: 'Công trình' },
  { id: 'nc', ten: 'Nghiên cứu' },
  { id: 'ham', ten: 'Hạm đội' },
  { id: 'lm', ten: 'Liên minh' },
  { id: 'cho', ten: 'Thương nhân' },
  { id: 'thu', ten: 'Phòng thủ' }
];
U.xhLoai = 'tong';

U.m_xephang = function () {
  var st = U.st(), xh = U.nguon.xepHang(U.xhLoai) || [];
  var h = '<div class="panel"><h2>Bảng xếp hạng vũ trụ</h2><div class="noi">';
  h += '<div class="gal-dh xh-loc">Xếp theo: ';
  for (var t = 0; t < U.XH_LOAI.length; t++) {
    var L = U.XH_LOAI[t];
    if ((L.id === 'lm' || L.id === 'cho') && !APP.mp) continue;
    h += '<button class="nut nho ' + (U.xhLoai === L.id ? 'oke' : '') + '" data-act="xh-loai" data-loai="' + L.id + '">' + // lint-allow-line
      L.ten + '</button>';
  }
  h += '</div>';
  if (U.xhLoai === 'cho' && APP.mp) {
    h += '<p>Xếp theo thu sau thuế đủ điều kiện. Mỗi cặp chỉ huy được tính tối đa 100.000 GL/ngày, ' +
      'gộp cả hai chiều. Không tính hợp đồng riêng và giao dịch trên 10 lần giá gốc. Ví vẫn nhận đủ sau thuế.</p>';
    if (!xh.length) h += '<p>Chưa có chỉ huy bán được hàng trên chợ.</p>';
    return h + '<ol class="hang-lm" id="hang-thuong-nhan">' + xh.map(function (row) {
      return '<li><b>#' + row.hang + '</b><div>' + U.esc(row.ten) + (row.ta ? ' (ta)' : '') +
        '</div><div><b class="sz">' + G.so(row.thu) + ' GL</b><small>' + G.so(row.luot) +
        ' lượt bán</small></div></li>';
    }).join('') + '</ol></div></div>';
  }
  if (U.xhLoai === 'lm') {
    function chenhlech(so) { return (so > 0 ? '+' : '') + G.so(so); }
    h += '<p>Tổng điểm hiện tại của các thành viên. Thay đổi từ 00:00 giờ Việt Nam tính cả người vào và rời.</p>';
    if (!xh.length) h += '<p>Chưa có liên minh. Mở Liên Minh để lập nhóm đầu tiên.</p>';
    return h + '<ol class="hang-lm">' + xh.map(function (row) {
      return '<li><span class="sz cam">#' + row.hang + '</span><div><b>' + U.esc(row.ten) +
        (row.ta ? ' <span class="luc">(ta)</span>' : '') + '</b><small>' + G.so(row.sl) + ' thành viên (' +
        chenhlech(row.tangTV) + ')</small></div><div class="r sz"><b>' + G.so(row.diem) + ' điểm</b><small>' +
        chenhlech(row.tangDiem) + ' hôm nay</small></div></li>';
    }).join('') + '</ol></div></div>';
  }
  if (U.xhLoai === 'kt') h += '<p>Điểm kinh tế = điểm công trình + điểm nghiên cứu. Không tính tiền trong ví.</p>';
  var ta = null;
  for (var z = 0; z < xh.length; z++) if (xh[z].ta) ta = xh[z];
  if (ta) h += '<p>Ta đang đứng <b class="cam">hạng ' + ta.hang + '</b> / ' + xh.length +
    ' ở hạng mục <b>' + U.esc(G.byId(U.XH_LOAI, U.xhLoai).ten) + '</b>.</p>';
  h += '<div class="bang-cuon xh-bang"><table><tr><th class="r">Hạng</th><th>Chỉ huy</th><th>Liên minh</th>' +
    '<th class="r">Điểm</th><th class="r">Tổng</th><th class="r">Hành tinh</th></tr>';
  for (var i = 0; i < xh.length; i++) {
    var e = xh[i];
    h += '<tr' + (e.ta ? ' class="toi"' : '') + '><td class="r sz">' + e.hang + '</td><td>' +
      U.esc(e.ten) + (e.ta ? ' <b class="luc">(ta)</b>' : '') + '</td><td class="tag-lm">' + U.esc(e.lm) +
      '</td><td class="r sz"><b>' + G.so(e.diem) + '</b></td><td class="r sz mo">' + G.so(e.tong === undefined ? e.diem : e.tong) + // lint-allow-line
      '</td><td class="r sz">' + e.ht + '</td></tr>';
  }
  h += '</table></div>';
  if (!xh.length) h += '<span class="mo">Chưa có dữ liệu xếp hạng.</span>';
  h += '</div></div>';
  void st;
  return h;
};

/* ======================================================================
 * MÀN: TIN NHẮN (kèm báo cáo chiến đấu / tình báo)
 * ==================================================================== */
U.veBaoCao = function (d) {
  var kq = d.kq, h = '<div class="bc">';
  var nhan = { thang: 'BÊN TẤN CÔNG THẮNG', thua: 'BÊN PHÒNG THỦ THẮNG', hoa: 'HAI BÊN CẦM CỰ — KHÔNG PHÂN THẮNG BẠI', huyDiet: 'CẢ HAI BÊN BỊ XOÁ SỔ' }; // lint-allow-line
  var taThang = (d.ben === 'ta' && kq.kq === 'thang') || (d.ben === 'dich' && (kq.kq === 'thua' || kq.kq === 'huyDiet')); // lint-allow-line
  h += '<div class="kq ' + (taThang ? 'thang' : (kq.kq === 'hoa' ? 'hoa' : 'thua')) + '"><b>' + nhan[kq.kq] + '</b><br>' + // lint-allow-line
    'Tấn công: ' + U.esc(kq.tenA) + ' &nbsp;·&nbsp; Phòng thủ: ' + U.esc(kq.tenD) + ' &nbsp;·&nbsp; Toạ độ ' + G.tdStr(d.td) + // lint-allow-line
    (kq.loaiHT ? ' &nbsp;·&nbsp; hành tinh <b>' + U.esc(kq.loaiHT) + '</b>' +
      (kq.thuDat && kq.thuDat !== 1 ? ' <span class="mo">(phòng thủ mặt đất ×' + kq.thuDat + ')</span>' : '') : '') +
    '</div>';

  h += '<table><tr><th>Vòng</th><th class="r">Lực tấn công</th><th class="r">Lực phòng thủ</th><th class="r">Đơn vị còn (A)</th><th class="r">Đơn vị còn (D)</th><th>Ghi chú</th></tr>'; // lint-allow-line
  for (var i = 0; i < kq.vongDanh.length; i++) {
    var v = kq.vongDanh[i];
    h += '<tr><td class="c">' + v.vong + '</td><td class="r sz">' + G.soNgan(v.lucA) + '</td><td class="r sz">' + G.soNgan(v.lucD) + // lint-allow-line
      '</td><td class="r sz">' + G.so(v.conA) + '</td><td class="r sz">' + G.so(v.conD) + '</td><td class="mo">' +
      (v.haDoCao ? 'lớp quỹ đạo đã bị dẹp — hạm đội hạ độ cao'
        : (v.matDat ? 'hạm đội đã xuống tầng khí quyển — phòng thủ mặt đất tham chiến' : 'giao chiến trên quỹ đạo')) + '</td></tr>'; // lint-allow-line
  }
  h += '</table>';

  h += '<div class="luoi"><div><b>Bên tấn công mất</b><br>' + U.dsTau(kq.matA) +
    '<br><b>Còn lại</b><br>' + U.dsTau(kq.conShipsA) + '</div>';
  h += '<div><b>Bên phòng thủ mất</b><br>' + U.dsTau(kq.matD) +
    '<br><b>Còn lại</b><br>' + U.dsTau(kq.conShipsD) + ' ' + U.dsTau(kq.conDefD);
  if (kq.matDPha && !G.trong(kq.matDPha))
    h += '<br><span class="mo">Công sự bị phá trong trận: ' + U.dsTau(kq.matDPha) +
      ' — ' + Math.round(G.C.SUA_CONG_SU * 100) + '% trong số đó được dựng lại sau trận.</span>';
  h += '</div></div>';

  if (d.doBo) {
    var db = d.doBo, kb = db.kq;
    h += '<div class="kq ' + (db.thang ? (d.ben === 'ta' ? 'thang' : 'thua') : (d.ben === 'ta' ? 'thua' : 'thang')) + '">' + // lint-allow-line
      '<b>PHA ĐỔ BỘ — ' + (db.thang ? 'QUÂN ĐỔ BỘ LÀM CHỦ MẶT ĐẤT' : 'CUỘC ĐỔ BỘ BỊ ĐẨY LÙI') + '</b>' +
      '<br><span class="mo">Quỹ đạo vỡ rồi, Đại Chiến Hạm mới thả quân xuống.</span></div>';
    h += '<div class="luoi"><div><b>Quân đổ bộ mất</b><br>' + U.dsTau(kb.matA) +
      '<br><b>Còn lại</b><br>' + U.dsTau(kb.conBoA) + '</div>' +
      '<div><b>Bên giữ đất mất</b><br>' + U.dsTau(kb.matD) +
      '<br><b>Còn lại</b><br>' + U.dsTau(kb.conBoD) + ' ' + U.dsTau(kb.conDefD) + '</div></div>';
    var soCTPha = db.phaCT && (db.phaCT.soLuong !== undefined ? db.phaCT.soLuong : db.phaCT.soCap);
    if (db.phaCT && soCTPha)
      h += '<p><b class="do">Công trình bị san phẳng:</b> ' + U.esc(G.moTaPhaCT(db.phaCT.pha)) +
        ' <span class="mo">(tổng ' + G.so(soCTPha) + (db.phaCT.soLuong !== undefined ? ' công trình' : ' cấp') +
        (db.phaCT.chamTran ? ', đã chạm trần ' + Math.round(G.C.PHA_CT_TOI_DA * 100) + '% mỗi trận' : '') + ')</span></p>'; // lint-allow-line
    else if (db.thang)
      h += '<p class="mo">Làm chủ mặt đất nhưng không đủ sức phá công trình nào — cần nhiều Robot/Tank hơn.</p>';
  }
  h += '<p><b>Cướp được:</b> ' + U.dsRes(d.cuop) + '<br>' +
    '<b>Bãi phế liệu tạo ra:</b> ' + G.so(d.pl.metal) + ' Kim Loại, ' + G.so(d.pl.crystal) + ' Thạch Anh ' +
    '<span class="mo">(dùng Tàu Thu Hồi để vét)</span></p>';
  h += '</div>';
  return h;
};

U.veDoTham = function (bc) {
  var h = '<div class="bc">';
  h += '<p><b>' + U.esc(bc.ten) + '</b> ' + (bc.lm ? '<span class="tag-lm">' + U.esc(bc.lm) + '</span>' : '') +
    ' — hành tinh <b>' + U.esc(bc.ht) + '</b> ' + G.tdStr(bc.td) +
    '<br>Điểm: <span class="sz">' + G.so(bc.diem) + '</span>' + (bc.bo ? ' <span class="vang">· bỏ hoang</span>' : '') +
    '<br><span class="mo">Độ chi tiết báo cáo: mức ' + bc.mucDo + '/5' +
    (bc.mat ? ' · mất ' + bc.mat + ' tàu do thám vì bị phản tình báo' : '') + '</span></p>';
  h += '<b>Tài nguyên</b><br>' + U.dsRes(bc.res) + '<br><br>';
  if (bc.danSu) h += '<b>Dân sự</b><br>Dân số <span class="sz">' + G.so(bc.danSu.population) +
    '</span> · Ủng hộ ' + U.bp(bc.danSu.supportBp) + ' · Thuế ' + U.bp(bc.danSu.taxBp) + '<br><br>';
  else if (bc.pvp) h += '<b>Dân sự</b><br><span class="mo">không đủ cấp Công Nghệ Tình Báo để thấy</span><br><br>';
  h += '<b>Hạm đội</b><br>' + (bc.ships ? U.dsTau(bc.ships) : '<span class="mo">không đủ cấp Công Nghệ Tình Báo để thấy</span>') + '<br><br>'; // lint-allow-line
  h += '<b>Phòng thủ</b><br>' + (bc.def ? U.dsTau(bc.def) : '<span class="mo">không đủ cấp Công Nghệ Tình Báo để thấy</span>') + '<br><br>'; // lint-allow-line
  h += '<b>Công nghệ</b><br>';
  if (bc.tech) {
    var out = [];
    for (var k in bc.tech) { var r = G.R(k); out.push((r ? r.ten : k) + ' cấp ' + bc.tech[k]); }
    h += out.join(', ');
  } else h += '<span class="mo">không đủ cấp Công Nghệ Tình Báo để thấy</span>';
  h += '<br><br><b>Công trình</b><br>';
  if (bc.ct) {
    var ct = [];
    for (var kc in bc.ct) {
      var bd = G.B(kc);
      ct.push((bd ? bd.ten : kc) + (bc.ctMode === 'quantity' ? ' ×' : ' đơn vị cấp từ báo cáo cũ ') + G.so(bc.ct[kc]));
    }
    h += ct.length ? ct.join(', ') : '<span class="mo">không có</span>';
  } else h += '<span class="mo">không đủ cấp Công Nghệ Tình Báo để thấy</span>';
  h += '<p class="mo">Báo cáo lúc ' + G.gio(bc.t * 1000) + '. Càng gửi nhiều tàu do thám và cấp Công Nghệ Tình Báo càng cao thì càng thấy nhiều.</p>'; // lint-allow-line
  h += '</div>';
  return h;
};

U.veBaoCaoTenLua = function (d) {
  var t = d.tl, h = '<div class="bc">';
  var taBan = d.ben === 'ta';
  var soPha = 0, k;
  for (k in t.pha) soPha += t.pha[k];
  h += '<div class="kq ' + (taBan ? (soPha ? 'thang' : 'hoa') : (soPha ? 'thua' : 'thang')) + '"><b>' +
    (taBan ? 'TA BẮN ' + G.so(d.soBan) + ' TÊN LỬA VÀO ' + U.esc(d.ten)
           : U.esc(d.ten) + ' BẮN ' + G.so(d.soBan) + ' TÊN LỬA VÀO TA') +
    '</b><br>Toạ độ ' + G.tdStr(d.td) + '</div>';
  h += '<table><tr><td>Số quả phóng đi</td><td class="r sz">' + G.so(d.soBan) + '</td></tr>' +
    '<tr><td>Bị Tên Lửa Đánh Chặn hạ</td><td class="r sz ' + (t.chan ? 'luc' : '') + '">' + G.so(t.chan) + '</td></tr>' + // lint-allow-line
    '<tr><td>Nổ trúng mục tiêu</td><td class="r sz">' + G.so(t.no) + '</td></tr></table>';
  h += '<p><b>Phòng thủ mặt đất bị phá:</b> ' + U.esc(G.moTaPha(t.pha)) + '</p>';
  h += '<p class="mo">Tên lửa không đụng tới lớp quỹ đạo, không phá công trình, không cướp tài nguyên, ' +
    'và công sự bị tên lửa phá thì mất hẳn — không được dựng lại như sau một trận đánh thường.</p></div>';
  return h;
};

U.HU = { he: 'Hệ thống', tran: 'Chiến báo', tt: 'Tình báo', bt: 'Bảo trì', ham: 'Hạm đội',
  xay: 'Xây dựng', nc: 'Nghiên cứu', canh: 'Báo động', thu: 'Thư' };

U.m_tinnhan = function () {
  var st = U.st();
  G.danhSoTin(st);
  var loc = U.locTin || 'all';
  var nhom = { all: 'Tất cả', moi: 'Chưa đọc', xay: 'Xây dựng', nc: 'Nghiên cứu' };
  var h = '<div class="panel"><h2>Hộp tin (' + st.msgs.length + ')</h2><div class="noi">' +
    '<div class="tq-lenh-nhanh">' + Object.keys(nhom).map(function (key) {
      return '<button class="nut' + (loc === key ? ' oke' : '') + '" data-act="loc-tin" data-loc="' + key +
        '" aria-pressed="' + (loc === key) + '">' + nhom[key] + '</button>';
    }).join('') + '</div><p>Áp dụng cho toàn bộ hộp tin:</p>' +
    '<button class="nut nho" data-act="doc-het">Đánh dấu đã đọc</button> ' +
    '<button class="nut nho xoa" data-act="xoa-tin">Xoá hết tin</button></div></div>';
  if (!st.msgs.length) return h + '<div class="panel"><div class="noi mo">Chưa có tin nào.</div></div>';
  var dsTin = st.msgs.filter(function (tin) {
    return loc === 'all' || (loc === 'moi' ? !tin.doc || U.moTin[tin.id] : tin.loai === loc);
  });
  if (!dsTin.length) return h + '<p>Không có tin trong mục này.</p>';
  for (var i = 0; i < dsTin.length; i++) {
    var m = dsTin[i], mo = !!U.moTin[m.id], idTin = U.esc(String(m.id));
    h += '<div class="tn' + (m.doc ? '' : ' moi') + '"><button type="button" class="d" data-act="doc-tin" data-id="' + idTin + // lint-allow-line
      '" aria-expanded="' + (mo ? 'true' : 'false') + '" aria-controls="tin-noi-' + idTin + '">' +
      '<span><span class="hu">' + U.esc(U.HU[m.loai] || m.loai) + '</span> ' + U.esc(m.td) + '</span>' +
      '<span class="mo sz">' + G.gio(m.t * 1000) + '</span></button>';
    if (mo) {
      h += '<div class="n" id="tin-noi-' + idTin + '">';
      if (m.data && m.data.tl) h += U.veBaoCaoTenLua(m.data);
      else if (m.data && m.data.kq) h += U.veBaoCao(m.data);
      else if (m.data && m.data.bc) h += U.veDoTham(m.data.bc);
      else h += '<pre class="nd">' + U.esc(m.nd) + '</pre>';
      h += '</div>';
    }
    h += '</div>';
  }
  return h;
};

/* ======================================================================
 * MÀN: NHẬT KÝ & LƯU
 * ==================================================================== */
U.tuyChinh = function () {
  return '<section class="panel"><h2>Giao diện cá nhân</h2><div class="noi tuy-chinh">' +
    '<label>Màu nhấn <select id="mau-nhan"><option value="cam">Hổ phách</option>' +
    '<option value="lam"' + (U.mauNhan === 'lam' ? ' selected' : '') + '>Xanh thiên hà</option></select></label>' +
    '<label><input type="checkbox" id="chu-lon"' + (U.chuLon ? ' checked' : '') + '> Chữ lớn</label>' +
    '<small id="luu-giao-dien" role="status">Lưu trên trình duyệt này.</small></div></section>';
};

U.m_nhatky = function () {
  var st = U.st(), d = G.diem(st), bt = U.bt(st);
  var h = '<div class="luoi2">';
  h += '<div class="panel"><h2>Thống kê chiến dịch</h2><div class="noi"><table>' +
    '<tr><td>Chỉ huy</td><td class="r">' + U.esc(st.ten) + '</td></tr>' +
    '<tr><td>Hạt giống vũ trụ</td><td class="r sz">' + U.esc(st.seed) + '</td></tr>' +
    '<tr><td>Bắt đầu</td><td class="r">' + G.gio(st.t0 * 1000) + '</td></tr>' +
    '<tr><td>Thời gian chơi</td><td class="r sz">' + G.tg(st.now - st.t0) + '</td></tr>' +
    '<tr><td>Chu kỳ bảo trì đã qua</td><td class="r sz">' + bt.cycle + '</td></tr>' +
    '<tr><td>Kỳ bảo trì lỡ liên tiếp</td><td class="r sz">' + bt.missStreak + '</td></tr>' +
    '<tr><td>Tổng điểm</td><td class="r sz">' + G.so(d.tong) + '</td></tr>' +
    '<tr><td>Trận thắng / thua</td><td class="r sz">' + st.stats.thang + ' / ' + st.stats.thua + '</td></tr>' +
    '<tr><td>Tài nguyên cướp được</td><td class="r sz">' + G.so(st.stats.cuop) + '</td></tr>' +
    '<tr><td>Tàu địch bắn hạ</td><td class="r sz">' + G.so(st.stats.tauDietDich) + '</td></tr>' +
    '<tr><td>Tàu của ta bị mất</td><td class="r sz">' + G.so(st.stats.tauMat) + '</td></tr>' +
    '<tr><td>Chuyến bay đã điều</td><td class="r sz">' + G.so(st.stats.chuyenBay) + '</td></tr>' +
    '</table></div></div>';

  h += '<div class="panel"><h2>Lưu &amp; nạp</h2><div class="noi">' +
    '<p class="mo">Bàn chơi tự lưu vào bộ nhớ trình duyệt mỗi 15 giây. Thời gian vẫn chạy khi đóng game: ' +
    'mở lại là engine tua lại toàn bộ sản xuất, chuyến bay và chu kỳ bảo trì đã diễn ra.</p>' +
    '<button class="nut nho" data-act="luu">Lưu ngay</button> ' +
    '<button class="nut nho" data-act="xuat">Xuất file</button> ' +
    '<button class="nut nho" data-act="nhap">Nạp file</button> ' +
    '<button class="nut nho xoa" data-act="xoa-game">Xoá bàn &amp; chơi lại</button>' +
    '<input type="file" id="file-nhap" accept=".json" style="display:none">' +
    '</div></div>';
  h += '</div>';

  h += U.tuyChinh();
  h += '<div class="panel"><h2>Nhật ký</h2><div class="noi">';
  if (!st.nk.length) h += '<span class="mo">Chưa có gì.</span>';
  else for (var i = 0; i < st.nk.length; i++)
    h += '<div><span class="hu sz">' + G.gio(st.nk[i].t * 1000) + '</span> ' + U.esc(st.nk[i].s) + '</div>';
  h += '</div></div>';
  return h;
};

/* ======================================================================
 * MÀN: HƯỚNG DẪN
 * ==================================================================== */
U.m_huongdan = function () {
  var st = U.st(), p = U.ht();
  var h = U.loTrinh(p, true);

  h += '<div class="panel"><h2>Bắt đầu từ đâu</h2><div class="noi">';
  h += '<p class="mo">Người chỉ huy không có level riêng. Sức mạnh hiện tại = số lượng công trình, cấp nghiên cứu và số tàu. ' + // lint-allow-line
    'Đúng với tư liệu gốc, công trình được xây theo lô và có thể lên tới hàng nghìn; các hệ số cân bằng cụ thể là phần tái dựng.</p>'; // lint-allow-line
  h += '<table><tr><th style="width:34px">#</th><th>Việc</th><th>Vì sao</th></tr>' +
    '<tr><td class="c">1</td><td>Dựng những lô đầu tiên của <b>Mỏ Kim Loại</b> và <b>Mỏ Thạch Anh</b></td>' +
    '<td class="mo">Mọi thứ khác đều cần hai thứ này.</td></tr>' +
    '<tr><td class="c">2</td><td>Xây đủ <b>Nhà Máy Điện Mặt Trời</b> theo số mỏ</td>' +
    '<td class="mo">Thiếu điện thì mỏ chỉ chạy cầm chừng — xem ô "Điện" trên thanh trên, phải đạt 100%.</td></tr>' +
    '<tr><td class="c">3</td><td><b>Trang Trại Sinh Quyển</b> lên sớm</td>' +
    '<td class="mo">Hết Thực Phẩm là hành tinh bị đói: sản lượng còn một nửa và hạm đội không xuất kích được.</td></tr>' + // lint-allow-line
    '<tr><td class="c">4</td><td><b>Nhà Máy Robot</b> → <b>Xưởng Đóng Tàu</b> → <b>Phòng Nghiên Cứu</b></td>' +
    '<td class="mo">Robot làm mọi thứ xây nhanh hơn; xưởng mở ra hạm đội; phòng nghiên cứu mở ra công nghệ.</td></tr>' +
    '<tr><td class="c">5</td><td>Nghiên cứu <b>Động Cơ Đốt</b>, đóng vài <b>Tàu Do Thám</b></td>' +
    '<td class="mo">Do thám trước khi đánh — đây là thói quen sống còn của thể loại này.</td></tr>' +
    '<tr><td class="c">6</td><td>Xây <b>Kho</b> khi thấy tài nguyên chạm trần</td>' +
    '<td class="mo">Kho đầy thì phần sản xuất thêm bị mất trắng.</td></tr>' +
    '</table></div></div>';

  /* 5 loại hành tinh — lấy nguyên từ tư liệu bản gốc */
  h += '<div class="panel"><h2>Năm loại hành tinh</h2><div class="noi">';
  h += '<p class="mo">Đây là mô tả có thật của bản gốc: "sau nhiều năm nghiên cứu, các nhà khoa học đã xác định ' +
    'được 5 loại hành tinh". Vị trí trong hệ quyết định loại: gần Mặt Trời là Sa Mạc, xa là Băng Hà.</p>';
  h += '<div class="bang-cuon"><table><tr><th>Loại</th><th>Đặc điểm</th><th class="r">Ô đất</th>' +
    '<th class="r">KL</th><th class="r">TA</th><th class="r">NL</th><th class="r">TP</th>' +
    '<th class="r">Điện</th><th class="r">Thủ đất</th></tr>';
  for (var li = 0; li < G.LOAI_HT.length; li++) {
    var L2 = G.LOAI_HT[li];
    h += '<tr><td><b style="color:' + L2.mau + '">' + U.esc(L2.ten) + '</b></td><td class="mo">' +
      U.esc(L2.mota) + '</td>' +
      ['oDat', 'kl', 'tt', 'dt', 'lt', 'dien', 'thuDat'].map(function (k) {
        var v = L2[k];
        return '<td class="r sz ' + (v > 1 ? 'luc' : (v < 1 ? 'do' : 'mo')) + '">×' + v + '</td>';
      }).join('') + '</tr>';
  }
  h += '</table></div><p class="mo">Hành tinh mẹ luôn là Ôn Hoà. Đi thực dân thì chọn loại hợp với thứ mình thiếu: ' +
    'Sa Mạc để lấy Kim Loại, Nước – Đầm Lầy để lấy Nhiên Liệu, Băng Hà để lấy Thạch Anh và thủ mặt đất, Rừng Già để nuôi quân.</p>'; // lint-allow-line
  h += '</div></div>';

  h += '<div class="luoi2">';
  h += '<div class="panel"><h2>Các cơ chế riêng của Thiên Hà Đại Chiến</h2><div class="noi">' +
    '<p><b class="cam">1. Chu kỳ bảo trì 6 giờ.</b> Cứ 6 giờ thực, đế quốc bị trừ phí bảo trì bằng <b>Galana</b>, ' +
    'tính theo quy mô hạm đội + phòng thủ + công trình. Phải đủ nguyên khoản; lỡ nhiều kỳ liên tiếp sẽ lần lượt ' +
    'làm nghiên cứu trễ, dân rời đi rồi công trình xuống cấp. Xem đồng hồ "Bảo trì sau" ở thanh trên. ' +
    'Bí tiền thì gửi tiết kiệm sớm ở <b>Ngân Hàng Vũ Trụ</b> (màn Ngân Hàng &amp; Thị Trường) hoặc đăng bán tài nguyên. ' + // lint-allow-line
    '<i>Trung Tâm Bảo Trì</i> giảm tới 60% khoản phí này.</p>' +
    '<p><b class="cam">2. Nghiên cứu trả dần.</b> Không trừ chi phí lúc xếp đề tài. Toàn bộ Kim Loại, Thạch Anh, ' +
    'Nhiên Liệu, Kỹ Thuật… được chia thành các khoản ở nhịp 6 giờ. Thiếu một loại thì kỳ đó không trừ gì và ' +
    'mốc hoàn thành trễ đúng 6 giờ.</p>' +
    '<p><b class="cam">3. Dân số, ủng hộ và thuế.</b> Thành Phố mở sức chứa. Thiếu Thực Phẩm làm giảm ủng hộ và ' +
    'khiến phần dân trên sàn 250.000 rời đi ở checkpoint; thuế cao kiếm Galana nhanh hơn nhưng gây áp lực ủng hộ.</p>' +
    '<p><b class="cam">4. Phòng thủ hai lớp.</b> Lớp <b>quỹ đạo</b> (vệ tinh, trạm phòng không, khiên) đánh ngay từ ' +
    'vòng 1. Hạm đội địch chỉ hạ xuống tầng khí quyển và đụng lớp <b>mặt đất</b> (tên lửa, laser, gauss, plasma) ' +
    'từ vòng ' + G.VONG_XUONG_DAT + '. Muốn thủ chắc thì phải có cả hai lớp.</p>' +
    '<p><b class="cam">Tên lửa liên hành tinh.</b> Đóng ở màn Phòng Thủ rồi bắn thẳng sang hành tinh khác trong ' +
    'cùng thiên hà: phá <b>phòng thủ mặt đất</b> mà không cần cho hạm đội bay, nhưng không đụng được lớp quỹ đạo ' +
    'và không cướp được gì. Tầm bắn = (cấp Động Cơ Xung × 5) − 1 hệ. Đối phương có Tên Lửa Đánh Chặn thì hạ ' +
    'được 1 đổi 1 — nên nhớ đóng đánh chặn cho mình.</p>' +
    '<p><b class="cam">Đổ bộ — cách bản gốc kết liễu một hành tinh.</b> Hạm đội chỉ giành được ' +
    '<b>quỹ đạo</b>; muốn động tới hành tinh thì phải chở <b>Robot</b> và <b>Tank</b> theo (Đại Chiến Hạm chở ' +
    'được nhiều nhất). Quỹ đạo vỡ rồi quân mới đổ xuống, đánh nhau với quân giữ nhà và phòng thủ mặt đất của ' +
    'đối phương; thắng thì <b>san phẳng công trình</b> của họ và vét thêm kho. Quân đổ bộ đứng ở nhà thì chính ' +
    'là lực lượng chống đổ bộ — đừng để hành tinh trống trơn.</p>' +
    '<p><b class="cam">Giữ Chỗ — đóng quân quỹ đạo.</b> Có thể đưa hạm đội tới một thuộc địa khác của mình hoặc ' +
    'hành tinh đồng minh để cùng phòng thủ lớp quỹ đạo. Nhiên liệu phải chở theo và được trả trước từng đoạn 6 giờ; ' +
    'thiếu một kỳ sau khi đã đậu thì số tàu còn lại biến thành phế liệu tại đó. Gọi về sớm không hoàn lại nhiên liệu đã trả.</p>' + // lint-allow-line
    '<p><b class="cam">Thám hiểm.</b> Ô số 16 của mỗi hệ là <b>vùng không gian sâu</b>. Gửi hạm đội ra đó ' +
    'để tìm tài nguyên trôi nổi, tàu bỏ hoang còn dùng được hay một trạm giao dịch cũ — nhưng cũng có thể ' +
    'đụng sinh vật ngoài hành tinh, lạc đường, hoặc bay vào vành đai thiên thạch. Số đoàn đi cùng lúc ' +
    'phụ thuộc Công Nghệ Liên Hành Tinh. Đừng gửi thứ mình tiếc.</p>' +
    '<p><b class="cam">Máy tính trận đánh.</b> Trước khi xuất kích, mở màn <b>Máy Tính Trận</b>: nạp đội hình ' +
    'đối phương từ báo cáo do thám rồi chạy thử ' + U.MP_LAN + ' lần để biết tỷ lệ thắng và lãi/lỗ kỳ vọng. ' +
    'Đây là thói quen của mọi người chơi lâu năm thể loại này.</p>' +
    '<p><b class="cam">5. Đổi mục tiêu giữa đường.</b> Hạm đội đang bay vẫn đổi được đích: vào màn Hạm Đội bấm ' +
    '"Đổi mục tiêu", mất ' + G.so(G.C.DOI_MUC_TIEU_GALANA) + ' Galana cộng nhiên liệu phụ trội, thời gian bay ' +
    'tính lại từ vị trí hiện tại. Dùng để đánh úp, hoặc để né khi đối phương kịp dựng phòng thủ.</p>' +
    '<p><b class="cam">Kinh tế thật — Ngân Hàng &amp; Thị Trường.</b> Gửi Galana vào <b>Ngân Hàng Vũ Trụ</b> ăn lãi ' +
    '(dải 0,07–2%/ngày, tiền càng nhiều lãi càng thấp); <b>Siêu Thị Thiên Hà</b> chỉ bán giá gốc KL=1, TA=2, NL=4, ' +
    'TP=1 Galana và chỉ có hàng khi có người bán vào (thuế 10%); <b>Thị Trường Tự Do</b> tự định giá, thuế 5%, ' +
    'hàng về sau 6 giờ. Đầu tư vào siêu thị thì khoá 7 ngày không rút giữa kỳ — đúng luật bản gốc.</p>' +
    '<p><b class="cam">Địa hình tác động trận đất.</b> Tank vô địch Sa Mạc nhưng chìm ở Rừng; Robot luồn lách Rừng; ' +
    'máy bay thuận gió ẩm Nước mà dễ bị hạ ở Băng; hoả tiễn đạn đạo mạnh Sa Mạc, rừng dày chặn bom. Trận quỹ đạo ' +
    'không chịu địa hình — chỉ trận mặt đất và trận đổ bộ mới tính.</p>' +
    '<p><b class="cam">Lương gián điệp.</b> Mỗi Tàu Do Thám tốn Nhiên Liệu mỗi giờ. Thiếu lương qua một kỳ là ' +
    '<b>gián điệp phản bội</b>: lần do thám tới bị lộ ngược, đối phương nhận báo cáo về đế quốc mình và tàu bị bắt ' +
    'một nửa. Theo dõi trạng thái lương và trả ngay ở màn tài chính.</p>' +
    '<p><b class="cam">Ba chính thể liên minh.</b> Lập liên minh chọn <b>Độc Tài</b> (chủ quyết mọi thứ), ' +
    '<b>Dân Chủ</b> (mọi quyết định lớn qua phiếu toàn thành viên) hay <b>Cộng Hoà</b> (chỉ đại biểu top 5 điểm ' +
    'được bỏ phiếu). Tuyên chiến của liên minh có phiếu phải đạt đa số trước; phiếu hạn 24 giờ, chủ mới bầu theo kỳ 14 ngày.</p>' + // lint-allow-line
    '</div></div>';

  h += '<div class="panel"><h2>Đánh nhau</h2><div class="noi">' +
    '<p>Trận đánh chạy <b>' + G.C.VONG_DANH + ' vòng</b>. Mỗi vòng hai bên bắn đồng thời; khiên hồi đầu mỗi vòng; ' +
    'phát bắn yếu hơn 1% khiên đối phương thì <b>dội ra</b> không gây sát thương. Một số tàu có <b>bắn nhanh</b>: ' +
    'hạ được mục tiêu nhỏ thì được bắn tiếp ngay trong vòng đó.</p>' +
    '<p><b>' + Math.round(G.C.PHE_LIEU * 100) + '% xác tàu</b> đọng lại thành <b>bãi phế liệu</b> trên quỹ đạo — ' +
    'ai đưa <i>Tàu Thu Hồi</i> tới trước thì vét được, kể cả xác tàu của chính mình. ' +
    'Công sự bị phá có <b>70%</b> cơ hội được sửa lại sau trận, nên đánh vào chỗ nhiều pháo thường lỗ.</p>' +
    '<p>Bên thắng cướp tối đa <b>' + Math.round(G.C.CUOP_TOI_DA * 100) + '%</b> tài nguyên trong kho đối phương, ' +
    'nhưng chỉ chở về được đúng sức chứa khoang hàng — nhớ mang theo tàu vận tải.</p>' +
    '<p class="mo">Kinh nghiệm: trên mỗi đồng bỏ ra, phòng thủ mặt đất bền hơn hạm đội rất nhiều. Hạm đội để đi ' +
    'cướp mục tiêu giàu mà mỏng, đừng lao vào chỗ có nhiều Pháo Plasma.</p>' +
    '</div></div>';
  h += '</div>';

  h += '<div class="luoi2">';
  h += '<div class="panel"><h2>Hạm đội &amp; toạ độ</h2><div class="noi">' +
    '<p>Toạ độ có dạng <b class="sz">[thiên hà : hệ : hành tinh]</b> — vũ trụ có ' + G.C.SO_THIEN_HA + ' × ' +
    G.C.SO_HE + ' × ' + G.C.SO_HANH_TINH + ' ô. Càng xa bay càng lâu và càng tốn Nhiên Liệu; ' +
    'hạ tốc độ xuống 10–50% thì tốn ít nhiên liệu hơn nhiều.</p>' +
    '<p>Số chuyến bay cùng lúc = <b>' + G.khe(st) + ' khe</b> (tăng bằng <i>Công Nghệ Máy Tính</i> và ' +
    '<i>Đài Chỉ Huy Hạm Đội</i>). Tám nhiệm vụ: Tấn Công, Vận Chuyển, Triển Khai, Do Thám, Thực Dân, ' +
    'Thu Hồi, Giữ Chỗ và Thám Hiểm ở ô 16.</p>' +
    '<p><b>Hạm đội đang bay không bị bắn hạ giữa đường.</b> Khi đoàn Giữ Chỗ tới nơi, nó trở thành lực lượng ' +
    'đóng quân có thể chịu thiệt hại thật khi bảo vệ quỹ đạo. Chủ hạm đội có thể gọi về trước hạn.</p>' +
    '</div></div>';

  h += '<div class="panel"><h2>' + (APP.mp ? 'Chơi với người thật' : 'Mở rộng đế quốc') + '</h2><div class="noi">';
  if (APP.mp) {
    h += '<p>Hành tinh <b class="cam">màu cam</b> trên bản đồ là người chơi thật. Đánh nhau với họ là thật: ' +
      'tài nguyên bị cướp khỏi kho của họ, phòng thủ của họ vỡ thật, và họ đánh lại được.</p>' +
      '<p><b>Bảo vệ người chơi mới:</b> dưới ' + G.so(G.C.BAO_VE_MOI_DIEM) + ' điểm thì hai bên lệch nhau quá ' +
      G.C.BAO_VE_MOI_TY_LE + ' lần là không đánh được nhau.</p>' +
      '<p>Khi có người thật cho hạm đội tấn công tới, ta <b>được báo động trước</b> kèm đồng hồ đếm ngược — ' +
      'nhưng không thấy họ mang gì, muốn biết thì phải do thám ngược lại. Nhiệm vụ do thám của đối phương ' +
      'thì đi lén, không báo trước.</p>' +
      '<p>Vào <b>liên minh</b> để được +5% sản lượng, và dùng nhiệm vụ <b>Vận Chuyển</b> chở tài nguyên tiếp tế ' +
      'cho đồng minh. Hàng bên nhận không chứa nổi sẽ được mang về, không mất.</p>' +
      '<p class="mo">Đế quốc của ta chạy trên máy chủ 24/7: thoát ra thì mỏ vẫn đào, bảo trì vẫn trừ tiền, ' +
      'và người khác vẫn đánh vào được.</p>';
  } else {
    h += '<p>Nghiên cứu <b>Công Nghệ Liên Hành Tinh</b>: cứ 2 cấp cho phép giữ thêm một hành tinh. ' +
      'Đóng <b>Tàu Thực Dân</b>, mở màn Thiên Hà, tìm ô <span class="mo">— trống —</span> rồi bấm "Thực dân". ' +
      'Hành tinh ở vị trí 4–12 thường nhiều ô đất và mát hơn; hành tinh xa mặt trời cho nhiều Nhiên Liệu hơn.</p>' +
      '<p>Hành tinh <span class="vang">bỏ hoang</span> của NPC ít phòng thủ nhưng nhiều tài nguyên — đó là chỗ ' +
      'kiếm vốn tốt nhất lúc đầu.</p>' +
      '<p class="mo">Thời gian vẫn chạy khi ta đóng game: mở lại là toàn bộ sản xuất, chuyến bay và các chu kỳ ' +
      'bảo trì đã diễn ra được tua lại đúng thứ tự.</p>';
  }
  h += '</div></div></div>';

  h += '<div class="panel"><h2>Về bản phục dựng này</h2><div class="noi mo">' +
    '<p>Nguyên tác <b>Thiên Hà Đại Chiến</b> là webgame chiến thuật vũ trụ của <b>Trần Châu Quốc Bình</b> ' +
    'cùng nhóm 3 người, phát triển từ khoảng 2004, đoạt giải VietGames 2006 (VINASA), và còn được ghi nhận ' +
    'hoạt động tại thienhadaichien.com tới tháng 11/2010. Website nay không còn hoạt động; chưa xác minh được ngày đóng cửa.</p>' + // lint-allow-line
    '<p>Server gốc đã mất, nên bản này dựng lại từ tư liệu báo game và diễn đàn còn sót: các cơ chế đặc trưng ' +
    '(chu kỳ bảo trì 6 giờ, nghiên cứu trả góp, phòng thủ hai lớp, đổi mục tiêu giữa đường, 6 loại tài nguyên) ' +
    'là thật; mọi con số cân bằng là suy luận theo khung OGame.</p>' +
    '<p>Hành tinh hiện tại: <b>' + U.esc(p.ten) + '</b> ' + G.tdStr(p.c) + ' · nhiệt độ ' + p.temp + '°C · ' +
    G.oDaDung(p) + '/' + G.oToiDa(p) + ' ô đất.</p>' +
    '</div></div>';
  return h;
};


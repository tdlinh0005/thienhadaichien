/* Regression server durable, tự chạy không cần bind socket.
 * Chạy: node tools/test-server.js */
'use strict';

var fs = require('node:fs');
var os = require('node:os');
var path = require('node:path');
var PassThrough = require('node:stream').PassThrough;
var taoUngDung = require('../server/app.js').taoUngDung;
var Kho = require('../server/db.js').Kho;
var runMaintenanceCutover = require('../server/scheduler/cutover.js').runMaintenanceCutover;

var kiemTra = 0;
function ktra(dieuKien, ten) {
  if (!dieuKien) throw new Error(ten);
  kiemTra++;
}

function clockCoDinh() {
  var nowMs = 1700000000000;
  return {nowMs: function () { return nowMs; }};
}

function loggerImLang(records) {
  function ghi(level) {
    return function (entry) { records.push({level: level, entry: entry}); };
  }
  return {debug: ghi('debug'), info: ghi('info'), warn: ghi('warn'), error: ghi('error')};
}

function xoaFixture(directory) {
  fs.rmSync(directory, {recursive: true, force: true});
}

function requestNoiBo(app, method, pathname, body, token) {
  var req = new PassThrough();
  req.url = pathname;
  req.method = method;
  req.headers = {};
  if (body !== undefined) req.headers['content-type'] = 'application/json';
  if (token) req.headers['x-thdc-token'] = token;
  req.socket = {remoteAddress: '127.0.0.1'};
  return new Promise(function (resolve, reject) {
    var res = {
      headersSent: false,
      writableEnded: false,
      writeHead: function (status, headers) {
        this.statusCode = status;
        this.headersSent = true;
        this.headers = headers || {};
      },
      end: function (chunk) {
        this.writableEnded = true;
        try {
          resolve({
            status: this.statusCode,
            body: chunk === undefined || chunk === '' ? null : JSON.parse(String(chunk))
          });
        } catch (error) { reject(error); }
      }
    };
    app.server.emit('request', req, res);
    req.end(body === undefined ? undefined : JSON.stringify(body));
  });
}

function get(app, pathname, token) {
  return requestNoiBo(app, 'GET', pathname, undefined, token);
}
function post(app, pathname, body, token) {
  return requestNoiBo(app, 'POST', pathname, body, token);
}

function taoAppDurable(dbPath, clock, records) {
  var app = taoUngDung({
    port: 0,
    dbPath: dbPath,
    env: {},
    clock: clock,
    logger: loggerImLang(records),
    timers: {setInterval: function () { return {}; }, clearInterval: function () {}}
  });
  app.server.listen = function () {
    queueMicrotask(function () { app.server.emit('listening'); });
    return app.server;
  };
  return app;
}

function stateCua(app, accountId) {
  return JSON.parse(app.kho.q.dqGet.get(accountId).state);
}

async function kiemTraHopTac(app, token, ben, betaToken) {
  var khach = await post(app, '/api/dangky', { ten: 'khachhd', hienthi: 'Bắc Đẩu', mk: 'test-demo' });
  var nguoiMua = khach.body.token;
  var mua = app.kho.q.tkTheoTen.get('khachhd').id;
  var ban = app.kho.q.tkTheoTen.get('durablealpha').id;
  var cu = stateCua(app, ban), viMua = stateCua(app, mua).galana;
  var td = require('../server/rules.js').G.tdKey;
  var gui = { loai: 'gui', mua, kho: td(cu.planets[0].c), res: 'metal', so: 10, gia: 4 };
  var hd = (dl, auth) => post(app, '/api/hopdong', dl, auth);
  ktra((await hd({ ...gui, gia: 0 }, token)).status === 400 &&
    (await hd({ ...gui, mua: ban }, token)).status === 400, 'Chặn tự bán và đơn giá sai');
  ktra((await hd(gui, token)).status === 200 && (await hd(gui, token)).status === 400 &&
    stateCua(app, ban).planets[0].res.metal === cu.planets[0].res.metal, 'Không khóa hàng hoặc tạo bản sao');
  var deNghi = (await get(app, '/api/hopdong', nguoiMua)).body.ds[0];
  var ky = { loai: 'ky', id: deNghi.id, kho: td(khach.body.nha), so: 999, gia: 1 };
  ktra(deNghi.han === cu.now + 86400 && !(await get(app, '/api/hopdong', betaToken)).body.ds.length &&
    (await hd(ky, betaToken)).status === 400, 'Người thứ ba không đọc hay ký được hợp đồng');
  ktra((await hd({ ...ky, kho: 'sai' }, nguoiMua)).status === 400, 'Chặn kho nhận không thuộc bên mua');
  var daKy = await hd(ky, nguoiMua);
  var sau = stateCua(app, ban);
  ktra(daKy.status === 200 && sau.galana === cu.galana + 38 && daKy.body.st.galana === viMua - 40 &&
    sau.planets[0].res.metal === cu.planets[0].res.metal - 10, 'Dùng giá đã chốt, khấu trừ đúng 5%');
  var hang = daKy.body.st.planets[0].giaoHang[0];
  ktra(hang.so === 10 && hang.xongAt === cu.now + 21600 && (await hd(ky, nguoiMua)).status === 400 &&
    stateCua(app, mua).galana === viMua - 40, 'Giao hàng sau 6 giờ và chặn ký lại');
  var ton = Math.floor(sau.planets[0].res.metal);
  ktra((await hd({ ...gui, so: ton, gia: 1 }, token)).status === 200, 'Đề nghị hết kho trước lúc bán');
  var choMua = (await get(app, '/api/hopdong', nguoiMua)).body.ds[0];
  var giuHang = await post(app, '/api/cho', { pi: 0, loai: 'sieuthi', res: 'metal', so: 1 }, token);
  var thieuHang = await hd({ ...ky, id: choMua.id }, nguoiMua);
  ktra(giuHang.status === 200 && thieuHang.status === 400 && thieuHang.body.loi.includes('đủ hàng') &&
    stateCua(app, mua).galana === viMua - 40, 'Kiểm tra lại kho khi ký, thiếu hàng không trừ ví');
  ktra((await hd({ loai: 'tuChoi', id: choMua.id }, nguoiMua)).status === 200 &&
    !(await get(app, '/api/hopdong', nguoiMua)).body.ds.length, 'Bên nhận từ chối hợp đồng');
  await hd(gui, token);
  var quaHan = (await get(app, '/api/hopdong', nguoiMua)).body.ds[0];
  app.kho.db.prepare('UPDATE hop_dong SET han=? WHERE id=?').run(cu.now, quaHan.id);
  ktra((await hd({ ...ky, id: quaHan.id }, nguoiMua)).status === 400, 'Không ký lại đề nghị hết hạn');
  var doiTac = await post(app, '/api/lmtao', { ten: 'Bắc Đẩu', tag: 'BD' }, nguoiMua);
  var benKia = (await get(app, '/api/lm', nguoiMua)).body.quy.id;
  var uoc = (dl, auth) => post(app, '/api/hiepuoc', dl, auth);
  var deXuat = { loai: 'gui', ben: ben.id, nhan: benKia };
  ktra(doiTac.status === 200 && (await uoc(deXuat, betaToken)).status === 400, 'Thành viên không tự ký ngoại giao');
  ktra((await post(app, '/api/tuyenchien', { tk: mua }, token)).status === 200,
    'Lệnh trước hiệp ước hợp lệ');
  app.kho.db.prepare('UPDATE chien SET khi=? WHERE lmA=? AND tkD=?').run(cu.now - 86400, ben.lm, mua);
  ktra((await uoc(deXuat, token)).status === 200 && app.tg.quyenDanh(ban, mua, cu.now).duoc &&
    (await uoc({ loai: 'gui', ben: benKia, nhan: ben.id }, nguoiMua)).status === 400, 'Chặn đề nghị ngược chiều');
  var choKy = (await get(app, '/api/lm', nguoiMua)).body.hoSo.uoc[0];
  var kyUoc = { loai: 'ky', id: choKy.id, ben: benKia };
  ktra((await uoc({ ...kyUoc, ben: ben.id }, token)).status === 400 &&
    (await uoc(kyUoc, nguoiMua)).status === 200, 'Chỉ bên nhận được ký');
  var hoSo = (await get(app, '/api/lm', betaToken)).body.hoSo;
  ktra(hoSo.thanhTich.hiepUoc === 1 && hoSo.thanhTich.gop === 1000 && hoSo.thanhTich.hoTro === 250 &&
    hoSo.nhatKy.some(row => row.noi.includes('đình chiến')), 'Thành tích và nhật ký phản ánh hoạt động chung');
  ktra(!app.tg.quyenDanh(ban, mua, cu.now + 604799).duoc && app.tg.quyenDanh(ban, mua, cu.now + 604800).duoc &&
    (await post(app, '/api/tuyenchien', { tk: ban }, nguoiMua)).status === 400,
    'Đình chiến hai chiều và khôi phục lệnh cũ đúng hạn');
}

async function main() {
  var directory = fs.mkdtempSync(path.join(os.tmpdir(), 'thdc-server-durable-'));
  var dbPath = path.join(directory, 'game.sqlite');
  var clock = clockCoDinh();
  var app = null;
  var reopened = null;
  var records = [];
  try {
    var khoCutover = new Kho(dbPath);
    try {
      var cutover = runMaintenanceCutover({
        kho: khoCutover,
        clock: clock,
        ownerId: '00000000-0000-4000-8000-000000000041'
      });
      ktra(cutover && cutover.mode === 'durable' && cutover.imported === 0,
        'cutover fresh durable');
    } finally { khoCutover.dong(); }

    app = taoAppDurable(dbPath, clock, records);
    await app.start();
    var ready = await get(app, '/readyz');
    ktra(ready.status === 200 && ready.body && ready.body.ready === true,
      'readyz durable ready');
    var info = await get(app, '/api/thongtin');
    ktra(info.status === 200 && typeof info.body.seed === 'string' && info.body.seed.length > 0,
      'thongtin bootstrap qua bridge');
    ktra((await get(app, '/api/state')).status === 401, 'state khong token bi tu choi');

    var alphaRegistration = await post(app, '/api/dangky', {
      ten: 'durablealpha', hienthi: 'Durable Alpha', mk: 'alpha-secret'
    });
    ktra(alphaRegistration.status === 200 && alphaRegistration.body.token && alphaRegistration.body.nha,
      'dang ky alpha');
    var alphaToken = alphaRegistration.body.token;
    var alpha = app.kho.q.tkTheoTen.get('durablealpha');
    ktra(alpha && app.kho.q.dqGet.get(alpha.id), 'dang ky tao tai khoan va de quoc');
    ktra((await post(app, '/api/dangky', {
      ten: 'DurableAlpha', hienthi: 'Duplicate', mk: 'alpha-secret'
    })).status === 409, 'khong dang ky trung ten');
    ktra((await post(app, '/api/dangky', {
      ten: 'x', hienthi: 'x', mk: 'bad'
    })).status === 400, 'chan dang ky khong hop le');
    ktra((await post(app, '/api/dangnhap', {
      ten: 'durablealpha', mk: 'wrong-secret'
    })).status === 401, 'dang nhap sai mat khau');
    var alphaLogin = await post(app, '/api/dangnhap', {
      ten: 'durablealpha', mk: 'alpha-secret'
    });
    ktra(alphaLogin.status === 200 && alphaLogin.body.token, 'dang nhap dung mat khau');

    var alphaState = await get(app, '/api/state', alphaToken);
    ktra(alphaState.status === 200 && alphaState.body.st && alphaState.body.st.planets.length === 1,
      'state authenticated');
    ktra(Object.prototype.hasOwnProperty.call(alphaState.body.st, 'pvpToi') &&
      Object.prototype.hasOwnProperty.call(alphaState.body.st, 'pvpGiu'),
      'state response co projection pvp');
    var alphaStored = stateCua(app, alpha.id);
    var checkIn = await post(app, '/api/lam', { ten: 'diemDanh', dl: { ngay: 99999, thuong: 999 } }, alphaToken);
    var lapLai = await post(app, '/api/lam', { ten: 'diemDanh' }, alphaLogin.body.token);
    ktra(!checkIn.body.loi && checkIn.body.st.galana === alphaStored.galana + 20 && lapLai.body.loi &&
      lapLai.body.st.galana === checkIn.body.st.galana, 'Hai phiên dùng chung một lần điểm danh');
    ktra(!Object.prototype.hasOwnProperty.call(alphaStored, 'pvpToi') &&
      !Object.prototype.hasOwnProperty.call(alphaStored, 'pvpGiu'),
      'projection response khong ghi vao canonical state');
    var validAction = await post(app, '/api/lam', {
      ten: 'doithue', dl: {pi: 0, thue: 11}
    }, alphaToken);
    ktra(validAction.status === 200 && stateCua(app, alpha.id).planets[0].danSu.taxBp === 1100,
      'action hop le qua scheduler');
    ktra((await post(app, '/api/lam', {ten: 'khong-co', dl: {}}, alphaToken)).status === 400,
      'action khong hop le bi chan');

    var betaRegistration = await post(app, '/api/dangky', {
      ten: 'durablebeta', hienthi: 'Durable Beta', mk: 'beta-secret'
    });
    ktra(betaRegistration.status === 200 && betaRegistration.body.token,
      'dang ky beta');
    var betaToken = betaRegistration.body.token;
    var gui = await post(app, '/api/lam', { ten: 'guiNH', dl: { so: 100 } }, betaToken);
    ktra(gui.body.st.nganHang.soDu === 100, 'gui 100 Galana');
    var rut = await post(app, '/api/lam', { ten: 'rutNH', dl: { so: 100 } }, betaToken);
    ktra(rut.body.st.nganHang.soDu === 0 && rut.body.st.galana === gui.body.st.galana + 100, 'rut dung so du');
    var soNH = rut.body.st.soGiaoDich;
    ktra(soNH[0].gui === -100 && soNH[0].vi === 100 && soNH[0].soDu === 0 && soNH[1].soDu === 100,
      'Sổ phân biệt biến động ví và tiền gửi');
    var xhKT = await get(app, '/api/xephang?loai=kt', betaToken);
    ktra(xhKT.body.ds.length === 2 && xhKT.body.ds.every(function (row) { return row.diem === row.ct + row.nc; }),
      'Điểm kinh tế multiplayer');
    var dat = await post(app, '/api/cho', { pi: 0, loai: 'tudo', res: 'metal', so: 100, gia: 1000000 }, alphaToken);
    var maDat = dat.body.st.choDon.find(function (don) { return don.choId; }).choId;
    var thieu = await post(app, '/api/cho/mua', { choId: maDat, so: 100 }, betaToken);
    ktra(thieu.status === 400 && app.kho.q.choGet.get(maDat).so === 100, 'thieu tien khong tru hang');
    var huyDat = await post(app, '/api/cho/huy', { choId: maDat }, alphaToken);
    ktra(huyDat.status === 200, 'van huy duoc sau giao dich thieu tien');
    var ban = await post(app, '/api/cho', { pi: 0, loai: 'tudo', res: 'metal', so: 10, gia: 2 }, alphaToken);
    ktra(ban.status === 200, 'dang ban tren cho chung: ' + ban.body.loi);
    var maDon = ban.body.st.choDon.find(function (don) { return don.choId; }).choId;
    var cho = await get(app, '/api/cho?loai=tudo', betaToken);
    ktra(cho.body.don.some(function (don) { return don.id === maDon; }), 'beta thay don cua alpha');
    ktra(cho.body.lichSuGia.length === 0, 'Đăng, huỷ và mua thiếu tiền không tạo lịch sử giá');
    var ngayCho = Math.floor((clock.nowMs() / 1000 + 7 * 3600) / 86400);
    app.kho.q.giaKhop.run(ngayCho - 30, 'tudo', 'food', 5, 5);
    app.kho.q.giaKhop.run(ngayCho - 29, 'tudo', 'food', 2, 2);
    var mua = await post(app, '/api/cho/mua', { choId: maDon, so: 3 }, betaToken);
    ktra(mua.status === 200, 'mua mot phan don: ' + mua.body.loi);
    ktra(mua.body.st.now === Math.floor(clock.nowMs() / 1000), 'Chợ dùng đồng hồ của scheduler');
    ktra(mua.body.st.planets[0].giaoHang.some(function (hang) {
      return hang.res === 'metal' && hang.so === 3 && hang.xongAt === mua.body.st.now + 21600;
    }), 'cho tu do giao sau 6 gio');
    ktra(app.kho.q.choGet.get(maDon).so === 7, 'con 7 sau khi mua');
    var sauMua = await get(app, '/api/cho?loai=tudo', betaToken);
    ktra(sauMua.body.don.some(function (don) { return don.id === maDon && don.so === 7; }), 'cho hien dung so con lai');
    ktra(sauMua.body.lichSuGia.length === 2 && sauMua.body.lichSuGia[0].ngay === ngayCho - 29 &&
      sauMua.body.lichSuGia[1].ngay === ngayCho && app.kho.q.giaTheoNgay.all(0, ngayCho - 30).length === 0,
      'Giữ đúng 30 ngày theo giờ Việt Nam và dọn ngày cũ khi khớp');
    var huy = await post(app, '/api/cho/huy', { choId: String(maDon) }, alphaToken);
    ktra(huy.status === 200 && !app.kho.q.choGet.get(maDon), 'huy phan con lai');
    var sieuThi = await post(app, '/api/cho', { pi: 0, loai: 'sieuthi', res: 'metal', so: 10 }, alphaToken);
    var maST = sieuThi.body.st.choDon.find(function (don) { return don.choId; }).choId;
    var nhan = await post(app, '/api/cho/mua', { choId: maST, so: 10 }, betaToken);
    ktra(nhan.body.st.planets[0].res.metal === mua.body.st.planets[0].res.metal + 10 &&
      nhan.body.st.galana === mua.body.st.galana - 10, 'sieu thi giao ngay dung gia');
    var nguoiBan = await get(app, '/api/state', alphaToken);
    ktra(nguoiBan.body.st.soGiaoDich[0].vi === 9 && nhan.body.st.soGiaoDich[0].vi === -10,
      'Ghi sổ mua bán sau thuế cho hai tài khoản');
    ktra(nguoiBan.body.st.galana === sieuThi.body.st.galana + 9, 'thue sieu thi 10%');
    var nhanCho = await post(app, '/api/lam', { ten: 'nhanNgay', dl: { id: 'cho' } }, betaToken);
    ktra(!nhanCho.body.loi && nhanCho.body.st.galana === nhan.body.st.galana + 25, 'Thưởng giao dịch do server tính');
    var donKhac = await post(app, '/api/cho', { pi: 0, loai: 'tudo', res: 'metal', so: 1, gia: 5 }, alphaToken);
    var maKhac = donKhac.body.st.choDon.find(function (don) { return don.choId; }).choId;
    var khop = await post(app, '/api/cho/mua', { choId: maKhac, so: 1 }, betaToken);
    var giaTuDo = (await get(app, '/api/cho?loai=tudo', alphaToken)).body.lichSuGia;
    var giaKL = giaTuDo[1];
    ktra(khop.status === 200 && giaTuDo.length === 2 && giaKL.res === 'metal' && giaKL.loai === 'tudo' &&
      giaKL.luot === 2 && giaKL.so === 4 && giaKL.triGia === 11, 'Cộng dồn khối lượng và giá trị theo chợ');
    var giaBangTin = (await get(app, '/api/bangtin', betaToken)).body.lichSuGia;
    ktra(giaBangTin.length === 3 && giaBangTin[1].loai === 'sieuthi' && giaBangTin[1].triGia === 10 &&
      giaBangTin.every(function (row) { return Object.keys(row).sort().join() === 'loai,luot,ngay,res,so,triGia'; }),
      'Bản tin cả hai chợ chỉ có số liệu tổng hợp trước thuế');
    var beta = app.kho.q.tkTheoTen.get('durablebeta');
    ktra(beta && beta.id !== alpha.id, 'hai tai khoan phan biet');

    var war = await post(app, '/api/tuyenchien', {tk: beta.id}, alphaToken);
    ktra(war.status === 200 && app.kho.q.chienGetTK.get(alpha.id, beta.id),
      'tuyen chien qua scheduler');
    var mail = await post(app, '/api/guithu', {
      den: 'Durable Beta', noi: 'durable mail'
    }, alphaToken);
    ktra(mail.status === 200 && stateCua(app, beta.id).msgs.some(function (message) {
      return message.nd === 'durable mail';
    }), 'gui thu qua scheduler');

    var alliance = await post(app, '/api/lmtao', {
      ten: 'Durable Collective', tag: 'DC'
    }, alphaToken);
    ktra(alliance.status === 200, 'tao lien minh');
    var quyMoi = (await get(app, '/api/lm', alphaToken)).body.quy;
    var lenhGop = { quy: quyMoi.id, phien: 0, loai: 'gop', so: 600 };
    ktra(quyMoi.soDu === 0 && (await get(app, '/api/lm', betaToken)).body.quy === null &&
      (await post(app, '/api/lmquy', lenhGop, betaToken)).status === 400, 'Không đọc hoặc góp vào quỹ người khác');
    ktra((await post(app, '/api/lmxin', {
      ten: '[DC] Durable Collective'
    }, betaToken)).status === 200, 'beta xin vao lien minh');
    ktra((await post(app, '/api/lmduyet', {tk: beta.id}, alphaToken)).status === 200 &&
      app.kho.q.dqGet.get(beta.id).lm === '[DC] Durable Collective',
      'alpha duyet beta vao lien minh');

    await app.scheduler.runCommand({
      name: 'test-fund-galana',
      accountId: alpha.id,
      run: function () {
        var loaded = app.tg.nap(alpha.id);
        if (!loaded || !loaded.st) throw new Error('FUND_ACCOUNT_MISSING');
        loaded.st.galana = 5000;
        app.tg.luu(alpha.id, loaded.st, {mutation: app.tg._schedulerMutation});
        return null;
      }
    });
    var betaGalana = stateCua(app, beta.id).galana;
    var alphaRevision = Number(app.kho.q.dqGet.get(alpha.id).revision);
    var betaRevision = Number(app.kho.q.dqGet.get(beta.id).revision);
    var transfer = await post(app, '/api/chuyengalana', {tk: beta.id, so: 1000}, alphaToken);
    ktra(transfer.status === 200 && stateCua(app, alpha.id).galana === 4000 &&
      stateCua(app, beta.id).galana === betaGalana + 1000,
      'chuyen Galana qua scheduler');
    ktra(Number(app.kho.q.dqGet.get(alpha.id).revision) > alphaRevision &&
      Number(app.kho.q.dqGet.get(beta.id).revision) > betaRevision,
      'Galana cap nhat revision ca hai ben');

    for (var sai of [-1, 0, 1.5, '10', 4001]) {
      var tuChoi = await post(app, '/api/lmquy', { ...lenhGop, so: sai }, alphaToken);
      ktra(tuChoi.status === 400 && stateCua(app, alpha.id).galana === 4000, 'Từ chối góp sai: ' + sai);
    }
    var cungLuc = await Promise.all([alphaToken, alphaLogin.body.token].map(function (token) {
      return post(app, '/api/lmquy', lenhGop, token);
    }));
    ktra(cungLuc.map(function (res) { return res.status; }).sort().join() === '200,400' &&
      stateCua(app, alpha.id).galana === 3400, 'Hai phiên cùng xác nhận chỉ trừ một lần');
    var them = await post(app, '/api/lmquy', { ...lenhGop, phien: 1, so: 400 }, betaToken);
    var quyChung = them.body.quy;
    ktra(them.status === 200 && quyChung.soDu === 1000 && quyChung.tuan.nguoi === 2 &&
      quyChung.tuan.so === 1000 && quyChung.tuan.ngay === 1 && quyChung.so.length === 2,
      'Tổng hợp đóng góp hai thành viên theo tuần');
    var lenhChi = { ...lenhGop, phien: 2, loai: 'chi', nhan: beta.id, so: 250 };
    ktra((await post(app, '/api/lmquy', { ...lenhChi, nhan: alpha.id }, betaToken)).status === 400 &&
      (await post(app, '/api/lmquy', { ...lenhChi, nhan: alpha.id }, alphaToken)).status === 400 &&
      (await post(app, '/api/lmquy', { ...lenhChi, so: 1001 }, alphaToken)).status === 400,
      'Chặn chi không có quyền, tự nhận và vượt quỹ');
    var huyChi = await app.scheduler.runCommand({ name: 'test-rollback-fund', accountId: alpha.id,
      run: function () {
        var loi = app.tg.giaoDichQuy(alpha.id, lenhChi);
        if (loi) throw new Error(loi);
        throw new Error('TEST_ROLLBACK_FUND');
      }
    }).catch(function (error) { return error.message; });
    ktra(huyChi === 'TEST_ROLLBACK_FUND' && app.tg.quyLM(alpha.id).soDu === 1000 &&
      app.tg.quyLM(alpha.id).so.length === 2 && stateCua(app, beta.id).galana === betaGalana + 600,
      'Lỗi giữa giao dịch khôi phục số dư, sổ quỹ và ví người nhận');
    var chiQuy = await post(app, '/api/lmquy', lenhChi, alphaToken);
    var nguoiNhan = stateCua(app, beta.id);
    ktra(chiQuy.status === 200 && chiQuy.body.quy.soDu === 750 && chiQuy.body.quy.so[0].so === -250 &&
      chiQuy.body.quy.tuan.so === 1000 && nguoiNhan.galana === betaGalana + 850 &&
      nguoiNhan.soGiaoDich[0].loai === 'nhanQuy', 'Chi đúng người, giữ lịch sử và tiến độ');
    var hangLM = (await get(app, '/api/xephang?loai=lm', betaToken)).body.ds[0];
    ktra(hangLM.ta && hangLM.hang === 1 && hangLM.sl === 2 && hangLM.tangTV === 2 &&
      hangLM.diem === hangLM.tangDiem && !('quy' in hangLM), 'Xếp hạng và tăng trưởng không công khai quỹ');
    var gioCu = app.tg.gameNow;
    try {
      app.tg.gameNow = function () { return quyChung.tuan.hetHan - 1; };
      ktra(app.tg.quyLM(alpha.id).tuan.so === 1000, 'Đóng góp còn hiệu lực cuối Chủ nhật');
      app.tg.gameNow = function () { return quyChung.tuan.hetHan; };
      var tuanMoi = app.tg.quyLM(alpha.id);
      ktra(tuanMoi.tuan.so === 0 && tuanMoi.soDu === 750 && tuanMoi.so.length === 3 &&
        new Date((quyChung.tuan.hetHan + 25200) * 1000).getUTCDay() === 1,
        'Sang thứ Hai chỉ reset tiến độ, giữ nguyên sổ và tiền');
      ktra(app.tg.xepHangCho(null, 'lm')[0].tangTV === 0, 'Không tính tăng trưởng hôm qua vào ngày mới');
    } finally { app.tg.gameNow = gioCu; }

    await kiemTraHopTac(app, alphaLogin.body.token, quyMoi, betaToken);
    var passwordChange = await post(app, '/api/doimk', {
      cu: 'alpha-secret', moi: 'alpha-secret-new'
    }, alphaToken);
    ktra(passwordChange.status === 200 && passwordChange.body.thuHoiPhien === true,
      'doi mat khau qua scheduler');
    ktra((await get(app, '/api/state', alphaLogin.body.token)).status === 401,
      'doi mat khau thu hoi phien khac');
    ktra((await get(app, '/api/state', alphaToken)).status === 200,
      'doi mat khau giu phien hien tai');

    var deletion = await post(app, '/api/xoatk', {
      mk: 'beta-secret', xacnhan: 'XOA'
    }, betaToken);
    ktra(deletion.status === 200 && !app.kho.q.tkTheoId.get(beta.id),
      'xoa tai khoan qua scheduler');
    ktra((await get(app, '/api/state', betaToken)).status === 401,
      'token tai khoan da xoa bi thu hoi');
    ktra(app.scheduler.getStatus().ready === true && !records.some(function (record) {
      return record.entry && record.entry.code === 'SCHEDULER_MUTATION_TOKEN_REQUIRED';
    }), 'khong co legacy mutation bypass');

    await app.stop();
    app = null;
    var reopenedRecords = [];
    reopened = taoAppDurable(dbPath, clock, reopenedRecords);
    await reopened.start();
    var reopenedReady = await get(reopened, '/readyz');
    ktra(reopenedReady.status === 200 && reopenedReady.body.ready === true,
      'reopen durable ready');
    var reopenedLogin = await post(reopened, '/api/dangnhap', {
      ten: 'durablealpha', mk: 'alpha-secret-new'
    });
    ktra(reopenedLogin.status === 200 && (await get(reopened, '/api/state', reopenedLogin.body.token)).status === 200,
      'reopen giu state va mat khau moi');
    var daNhan = await post(reopened, '/api/lam', { ten: 'diemDanh' }, reopenedLogin.body.token);
    ktra(!!daNhan.body.loi && daNhan.body.st.diemDanh.chuoi === 1, 'Khởi động lại không mất điểm danh');
    var giaMoLai = (await get(reopened, '/api/bangtin', reopenedLogin.body.token)).body.lichSuGia;
    ktra(JSON.stringify(giaMoLai) === JSON.stringify(giaBangTin), 'Giữ giá sau xoá tài khoản và khởi động lại');
    var quyCu = (await get(reopened, '/api/lm', reopenedLogin.body.token)).body.quy;
    var hoSoCu = (await get(reopened, '/api/lm', reopenedLogin.body.token)).body.hoSo;
    ktra(hoSoCu.thanhTich.hiepUoc === 1 && hoSoCu.nhatKy.length >= 5, 'Khởi động lại giữ nhật ký và hiệp ước');
    ktra(quyCu.soDu === 750 && quyCu.so.length === 3, 'Giữ quỹ khi thành viên xoá tài khoản và khởi động lại');
    var chuaXacNhan = await post(reopened, '/api/lam', { ten: 'lmra' }, reopenedLogin.body.token);
    ktra(chuaXacNhan.body.loi && reopened.tg.quyLM(alpha.id).soDu === 750, 'Chưa xác nhận không mất quỹ');
    var roi = await post(reopened, '/api/lam', { ten: 'lmra', dl: { quy: quyCu.id, phien: quyCu.phien } },
      reopenedLogin.body.token);
    ktra(!roi.body.loi && !reopened.kho.q.quyGet.get(quyCu.lm) && !reopened.kho.q.quySo.all(quyCu.id).length,
      'Giải tán dọn sổ và quỹ cùng giao dịch');
    var lapLaiLM = await post(reopened, '/api/lmtao', { ten: 'Durable Collective', tag: 'DC' },
      reopenedLogin.body.token);
    var quyLapLai = (await get(reopened, '/api/lm', reopenedLogin.body.token)).body.quy;
    var hoSoMoi = (await get(reopened, '/api/lm', reopenedLogin.body.token)).body.hoSo;
    ktra(!hoSoMoi.uoc.length && !hoSoMoi.thanhTich.gop && !reopened.kho.q.lmNhatKyDS.all(quyCu.id).length,
      'Liên minh lập lại không thừa kế hiệp ước và nhật ký cũ');
    ktra(lapLaiLM.status === 200 && quyLapLai.id !== quyCu.id && !quyLapLai.soDu &&
      (await post(reopened, '/api/lmquy', lenhGop, reopenedLogin.body.token)).status === 400,
      'Lập lại cùng tên không thừa kế quỹ, lịch sử hay lệnh chờ');
  } finally {
    if (reopened) await reopened.stop().catch(function () {});
    if (app) await app.stop().catch(function () {});
    xoaFixture(directory);
  }
}

main().then(function () {
  console.log('✓ ' + kiemTra + ' kiểm tra server durable in-process đạt');
}).catch(function (error) {
  console.error('✗ server durable in-process thất bại:\n' + (error && error.stack || error));
  process.exitCode = 1;
});

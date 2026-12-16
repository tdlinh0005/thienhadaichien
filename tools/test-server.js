/* Regression server durable, tự chạy không cần bind socket.
 * Chạy: node tools/test-server.js */
'use strict';

var fs = require('node:fs');
var os = require('node:os');
var path = require('node:path');
var PassThrough = require('node:stream').PassThrough;
var taoUngDung = require('../server/app.js').taoUngDung;
var Kho = require('../server/db.js').Kho;
var hopTac = require('../server/hop-tac.js');
var khoLM = require('../server/kho-lien-minh.js');
var runMaintenanceCutover = require('../server/scheduler/cutover.js').runMaintenanceCutover;

var kiemTra = 0;
function ktra(dieuKien, ten) {
  if (!dieuKien) throw new Error(ten);
  kiemTra++;
}

function clockCoDinh() {
  var nowMs = 1700000000000;
  return {nowMs: function () { return nowMs; }, tua: giay => { nowMs += giay * 1000; }};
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

async function kiemTraKhoLM(app) {
  const tao = async ten => {
    const res = await post(app, '/api/dangky', { ten, hienthi: ten, mk: 'test-demo' });
    ktra(res.status === 200, 'Đăng ký ' + ten);
    return { id: app.kho.q.tkTheoTen.get(ten).id, token: res.body.token,
      kho: require('../server/rules.js').G.tdKey(res.body.nha) };
  };
  const chu = await tao('chukho'), ban = await tao('thukho');
  const tenLM = { ten: 'Hậu cần', tag: 'HC' };
  const xem = async ai => (await get(app, '/api/lm', ai.token)).body;
  const gui = (ai, dl) => post(app, '/api/lmkho', dl, ai.token);
  await post(app, '/api/lmtao', tenLM, chu.token);
  let lm = await xem(chu);
  const lenh = dl => ({ quy: lm.quy.id, phien: lm.quy.phien, ...dl });
  const lam = async (ai, dl) => {
    const res = await gui(ai, lenh(dl));
    ktra(res.status === 200, dl.loai + ': ' + res.body.loi);
    lm = res.body.lm;
    return res.body.st;
  };
  const gop = { loai: 'gop', res: 'metal', so: 750, kho: chu.kho };
  const cap = { loai: 'cap', res: 'metal', so: 100, nhan: chu.id };
  const giao = { loai: 'phanQuyen', tk: ban.id, vai: 'thuKho' };
  const nc = { loai: 'nghienCuu' };
  const thuong = { loai: 'thuong', tuan: lm.kho.nhiemVu.tuan };
  ktra((await xem(ban)).kho === null && (await gui(ban, lenh(gop))).status === 400 &&
    (await gui(chu, lenh(giao))).status === 400, 'Người ngoài không xem, đóng góp hay được giao quyền');
  const vao = async () => {
    await post(app, '/api/lmxin', { ten: lm.quy.lm }, ban.token);
    await post(app, '/api/lmduyet', { tk: ban.id }, chu.token);
    lm = await xem(ban);
    ktra(lm.kho && !lm.kho.duocCap && !lm.kho.duocNghienCuu, 'Vào nhóm không có quyền quản lý');
  };
  await vao();
  for (const sai of [{ so: 1.5 }, { so: '2' }, { so: 0 }, { so: 2000 }, { so: 10001 },
    { res: 'galana' }, { kho: ban.kho }]) {
    ktra((await gui(chu, lenh({ ...gop, ...sai }))).status === 400, 'Chặn góp sai ' + JSON.stringify(sai));
  }
  ktra((await gui(chu, lenh(nc))).status === 400 && (await gui(ban, lenh(giao))).status === 400 &&
    (await gui(chu, lenh({ ...giao, vai: 'chu' }))).status === 400, 'Không nghiên cứu thiếu hàng hay tự cấp quyền');
  const cu = lenh(gop);
  const daGop = await lam(chu, gop);
  ktra(daGop.planets[0].res.metal === 750 && lm.kho.ton.metal === 750 && (await gui(chu, cu)).status === 400,
    'Góp một lần vào đúng kho, không lặp lệnh cũ');
  await lam(ban, { ...gop, res: 'crystal', so: 250, kho: ban.kho });
  ktra(lm.kho.nhiemVu.du && (await gui(ban, lenh(cap))).status === 400 &&
    (await gui(chu, lenh(cap))).status === 400, 'Đủ hai chỉ huy, cấm cấp cho mình hoặc cấp trái quyền');
  await lam(chu, giao);
  ktra((await gui(ban, lenh(nc))).status === 400 && (await gui(ban, lenh({ ...cap, so: 751 }))).status === 400 &&
    (await gui(ban, lenh({ ...cap, nhan: -1 }))).status === 400, 'Thủ kho không nghiên cứu, cấp quá số hay sai người');
  const loi = await app.scheduler.runCommand({ name: 'test-rollback-kho', accountId: ban.id, run() {
    const err = khoLM.giaoDich(app.tg, ban.id, lenh(cap));
    throw new Error(err || 'ROLLBACK_KHO');
  } }).catch(err => err.message);
  const sau = await xem(chu);
  ktra(loi === 'ROLLBACK_KHO' && sau.quy.phien === lm.quy.phien && sau.kho.ton.metal === 750 &&
    sau.kho.nhiemVu.tong === 1000 && stateCua(app, chu.id).planets[0].res.metal === 750 &&
    sau.hoSo.nhatKy.length === lm.hoSo.nhatKy.length, 'Hoàn tác đồng thời kho, hành tinh, nhiệm vụ và nhật ký');
  await lam(ban, cap);
  const nhan = stateCua(app, chu.id);
  ktra(nhan.planets[0].res.metal === 850 && nhan.msgs[0].nd.includes('100 Kim Loại') &&
    lm.kho.nhiemVu.tong === 900 && (await gui(chu, lenh(thuong))).status === 400,
    'Hàng về hành tinh mẹ, có tin báo và trừ tiến độ trước khi nhận thưởng');
  await lam(chu, { ...gop, so: 100 });
  await lam(chu, { ...giao, vai: 'nghienCuu' });
  ktra((await gui(ban, lenh(cap))).status === 400, 'Đổi vai trò thu hồi quyền cũ');
  await lam(ban, nc);
  ktra(lm.kho.cap === 1 && lm.kho.sucChua === 20000 && lm.kho.ton.metal === 250 && !lm.kho.ton.crystal &&
    lm.kho.nhiemVu.du && lm.quy.soDu === 0, 'Nghiên cứu trừ đúng kho và không ảnh hưởng nhiệm vụ hay quỹ');
  ktra((await gui(ban, lenh({ ...thuong, tuan: thuong.tuan - 604800 }))).status === 400,
    'Không nhận thưởng bằng lệnh tuần trước');
  const haiLenh = await Promise.all([chu, ban].map(ai => gui(ai, lenh(thuong))));
  lm = await xem(ban);
  ktra(haiLenh.map(row => row.status).sort().join() === '200,400' && lm.kho.ton.metal === 350 &&
    lm.kho.ton.crystal === 100 && lm.kho.nhiemVu.tong === 1000 && (await gui(ban, lenh(thuong))).status === 400,
    'Hai thành viên cùng nhận chỉ tăng kho một lần, thưởng không tính đóng góp');
  return { chu, ban, tenLM, thuong, giao, gop, lm };
}

async function kiemTraMoLaiKho(app, { chu, ban, tenLM, thuong, giao, gop, lm }) {
  const xem = async ai => (await get(app, '/api/lm', ai.token)).body;
  const gui = (ai, dl) => post(app, '/api/lmkho', { quy: lm.quy.id, phien: lm.quy.phien, ...dl }, ai.token);
  const moLai = await xem(ban);
  ktra(moLai.kho.duocNghienCuu && moLai.kho.cap === 1 && moLai.kho.ton.metal === 350 &&
    moLai.kho.nhiemVu.daNhan && (await gui(ban, thuong)).status === 400,
    'Khởi động lại giữ quyền, công nghệ, kho và dấu nhận thưởng');
  const gameNow = app.tg.gameNow;
  try {
    app.tg.gameNow = () => thuong.tuan + 604800;
    const moi = khoLM.thongTin(app.tg, chu.id, lm.quy);
    ktra(!moi.nhiemVu.tong && !moi.nhiemVu.nguoi && !moi.nhiemVu.daNhan && moi.ton.crystal === 100,
      '00:00 thứ Hai giờ Việt Nam mở nhiệm vụ mới, không xoá kho');
  } finally { app.tg.gameNow = gameNow; }
  await post(app, '/api/lmchuyen', { tk: ban.id }, chu.token);
  lm = await xem(chu);
  ktra(!lm.kho.duocCap && !lm.kho.duocNghienCuu && !Object.keys(lm.kho.vai).length &&
    (await gui(chu, giao)).status === 400, 'Đổi chủ bỏ toàn bộ uỷ quyền cũ');
  const vai = { ...giao, tk: chu.id };
  const bo = { ...vai, vai: 'thanhVien' };
  lm = (await gui(ban, vai)).body.lm;
  lm = (await gui(ban, bo)).body.lm;
  ktra(!(await xem(chu)).kho.duocCap, 'Thu hồi vai trò có hiệu lực ngay');
  for (const duoi of [false, true]) {
    lm = (await gui(ban, vai)).body.lm;
    if (duoi) await post(app, '/api/lmduoi', { tk: chu.id }, ban.token);
    else await post(app, '/api/lam', { ten: 'lmra' }, chu.token);
    ktra(!(await xem(chu)).kho && (await gui(chu, gop)).status === 400,
      'Rời hoặc bị loại không còn xem hay dùng kho');
    if (duoi) break;
    await post(app, '/api/lmxin', { ten: lm.quy.lm }, chu.token);
    await post(app, '/api/lmduyet', { tk: chu.id }, ban.token);
    lm = await xem(chu);
    ktra(!lm.kho.duocCap && lm.kho.nhiemVu.cuaTa === 750, 'Vào lại giữ đóng góp ròng nhưng không giữ quyền');
  }
  lm = await xem(ban);
  ktra((await post(app, '/api/lam', { ten: 'lmra' }, ban.token)).body.loi && !lm.quy.soDu,
    'Chỉ có tài nguyên, không có GL vẫn cần xác nhận giải tán');
  await post(app, '/api/lam', { ten: 'lmra', dl: { quy: lm.quy.id, phien: lm.quy.phien } }, ban.token);
  await post(app, '/api/lmtao', tenLM, ban.token);
  const moi = await xem(ban);
  ktra(moi.quy.id !== lm.quy.id && !app.kho.q.khoLM.get(lm.quy.id) && !moi.kho.cap && !moi.kho.ton.metal &&
    !moi.kho.nhiemVu.daNhan && (await gui(ban, { ...gop, kho: ban.kho })).status === 400,
    'Lập lại cùng tên không thừa kế tài nguyên, nghiên cứu, thưởng hay lệnh kho cũ');
}

async function kiemTraKinhTeLM(app, { ban: chu, chu: tv }) {
  const xem = async () => (await get(app, '/api/lm', chu.token)).body;
  let lm = await xem();
  const lenh = dl => ({ quy: lm.quy.id, phien: lm.quy.phien, ...dl });
  const gui = (ai, dl, path = 'lmkho') => post(app, '/api/' + path, lenh(dl), ai.token);
  const lam = async (ai, dl, path) => {
    const res = await gui(ai, dl, path);
    ktra(res.status === 200, dl.loai + ': ' + res.body.loi);
    lm = res.body.lm;
  };
  await post(app, '/api/lmxin', { ten: lm.quy.lm }, tv.token);
  await post(app, '/api/lmduyet', { tk: tv.id }, chu.token);
  lm = await xem();
  ktra(!lm.quy.thue && !lm.quy.duTru && lm.kho.capLM === 1 && !lm.kho.hang.length,
    'Liên minh mới không có thuế, xếp hạng hoặc thành tích cũ');
  const ns = { loai: 'nganSach', thue: 5, duTru: 500 };
  const chuyen = { tk: chu.id, so: 123 };
  const xay = { loai: 'khoiCong' };
  const nhanh = { loai: 'nhanh', id: 'dieuPhoi' };
  const gop = (ai, res, so, loai = 'gop') => lam(ai, { loai, kho: ai.kho, res, so });
  ktra((await gui(chu, ns)).status === 400 && (await gui(chu, nhanh)).status === 400,
    'Không dành quá số dư hoặc nghiên cứu nhánh trước Kho nén');
  await lam(tv, { loai: 'gop', so: 600 }, 'lmquy');
  const cu = lenh(chuyen);
  for (const sai of [{ thue: 11 }, { thue: -1 }, { thue: 0.5 }, { duTru: -1 }, { duTru: 501 }])
    ktra((await gui(chu, { ...ns, ...sai })).status === 400, 'Từ chối ngân sách sai ' + JSON.stringify(sai));
  ktra((await gui(tv, ns)).status === 400, 'Không được tự đổi thuế');
  await lam(chu, ns);
  ktra(lm.quy.khaDung === 100 && (await gui(chu, { loai: 'chi', so: 101, nhan: tv.id }, 'lmquy')).status === 400 &&
    (await gui(chu, xay)).status === 400, 'Khóa ngân sách riêng, chưa có Điều phối không được khởi công');
  const vi = ai => stateCua(app, ai.id).galana;
  const truoc = [vi(tv), vi(chu)];
  ktra((await post(app, '/api/chuyengalana', cu, tv.token)).status === 400 &&
    (await post(app, '/api/chuyengalana', chuyen, tv.token)).status === 400, 'Không chuyển khi chưa xem thuế mới');
  const loi = await app.scheduler.runCommand({ name: 'test-tax-rollback', accountId: tv.id, run() {
    const err = app.tg.chuyenGalana(tv.id, chu.id, 123, lenh(chuyen));
    throw new Error(err || 'ROLLBACK_TAX');
  } }).catch(err => err.message);
  ktra(loi === 'ROLLBACK_TAX' && (await xem()).quy.so.length === 1 && vi(tv) === truoc[0] && vi(chu) === truoc[1],
    'Hoàn tác cả hai ví và thuế khi lỗi giữa giao dịch');
  const cap = await Promise.all([1, 2].map(() => gui(tv, chuyen, 'chuyengalana')));
  lm = await xem();
  ktra(cap.map(row => row.status).sort().join() === '200,400' && vi(tv) === truoc[0] - 123 &&
    vi(chu) === truoc[1] + 117 && lm.quy.soDu === 606 && lm.quy.nganSach.thue === 6 && lm.quy.so[0].loai === 'thue',
    'Hai lệnh một phiên chỉ ghi một lần, 123 GL chia thành 117 GL và 6 GL thuế');
  ktra(lm.quy.tuan.so === 600 && lm.kho.hang[0].gl === 600 && lm.hoSo.thanhTich.gop === 600,
    'Thuế tách khỏi đóng góp và nhiệm vụ GL');
  await gop(chu, 'metal', 500);
  await gop(tv, 'crystal', 250);
  ktra(lm.kho.hang[0].tk === chu.id && lm.kho.hang[1].gl === 600 && !lm.kho.nhiemVu.du,
    'Xếp theo lượng góp ròng, tách GL');
  await lam(chu, { loai: 'nghienCuu' });
  await gop(chu, 'metal', 200);
  await gop(tv, 'crystal', 100);
  ktra((await gui(tv, nhanh)).status === 400 && (await gui(chu, { ...nhanh, id: 'sai' })).status === 400,
    'Chặn sai quyền hoặc nhánh không có thật');
  await lam(chu, nhanh);
  ktra((await gui(chu, nhanh)).status === 400 && (await gui(tv, xay)).status === 400,
    'Không nghiên cứu trùng, thành viên không được khởi công');
  await lam(chu, xay);
  ktra(lm.quy.soDu === 106 && !lm.quy.duTru && lm.quy.nganSach.xay === 500 && !lm.hoSo.thanhTich.hoTro &&
    (await gui(chu, xay)).status === 400, 'Chi duy nhất từ ngân sách dự án, không tính vào hỗ trợ');
  await gop(chu, 'metal', 200);
  await gop(tv, 'crystal', 100);
  await lam(chu, { ...nhanh, id: 'tinhLuyen' });
  const truocTram = lm.kho.nhiemVu.tong;
  ktra(lm.kho.nhiemVu.soLuong === 900 && lm.kho.capLM === 3 && !lm.kho.ton.metal && !lm.kho.ton.crystal,
    'Hai nhánh trừ vật liệu đúng một lần, giảm mốc tiếp tế và mở huy hiệu');
  const vatTu = { loai: 'xay', kho: tv.kho, res: 'metal', so: 600 };
  ktra((await gui(tv, { ...vatTu, res: 'food' })).status === 400 &&
    (await gui(tv, { ...vatTu, so: 1001 })).status === 400, 'Không nhận sai loại hoặc quá số lượng cần xây');
  await lam(tv, vatTu);
  await gop(chu, 'metal', 400, 'xay');
  await gop(chu, 'crystal', 400, 'xay');
  const truocXay = [chu, tv].map(ai => stateCua(app, ai.id).planets[0].res.crystal);
  const cuoi = await Promise.all([chu, tv].map(ai => gui(ai, { ...vatTu, kho: ai.kho, res: 'crystal', so: 100 })));
  lm = await xem();
  ktra(cuoi.map(row => row.status).sort().join() === '200,400' && lm.kho.tram.xong && lm.kho.sucChua === 25000 &&
    lm.kho.capLM === 4 && lm.kho.nhiemVu.tong === truocTram + 1500 && !lm.kho.ton.crystal &&
    [chu, tv].every((ai, index) => stateCua(app, ai.id).planets[0].res.crystal === truocXay[index] -
      (cuoi[index].status === 200 ? 100 : 0)), 'Chỉ trừ lượt hoàn tất, cộng sức chứa, huy hiệu và tiến độ');
  ktra((await gui(tv, vatTu)).status === 400 && (await gui(chu, ns)).status === 400,
    'Không góp thêm hay khóa tiền cho trạm đã xong');
  return { chu, tv, lm };
}

async function kiemTraCongDong(app) {
  const tao = async ten => {
    const res = await post(app, '/api/dangky', { ten, mk: 'test-demo' });
    ktra(res.status === 200, 'Đăng ký ' + ten);
    return { token: res.body.token, id: app.kho.q.tkTheoTen.get(ten).id };
  };
  const chu = await tao('chuhoi'), ban = await tao('ungvien'), khach = await tao('ngoaigiao');
  const xem = async ai => (await get(app, '/api/lm', ai.token)).body;
  await post(app, '/api/lmtao', { ten: 'Sao Mai', tag: 'SM' }, chu.token);
  let lm = await xem(chu);
  const { lm: ten, id: quy } = lm.quy;
  const gui = (ai, dl) => post(app, '/api/lmcongdong', { quy, phien: lm.quy.phien, ...dl }, ai.token);
  const lam = async dl => {
    const res = await gui(chu, dl);
    ktra(res.status === 200, dl.loai + ': ' + res.body.loi);
    lm = await xem(chu);
  };
  const sua = { loai: 'hoSo', mota: 'Cùng phát triển', tuyen: 'mo', diemMin: 0 };
  const moi = { loai: 'moi', den: 'ungvien' };
  const xin = () => post(app, '/api/lmxin', { ten, maLM: quy }, ban.token);
  ktra(lm.noiBo.lichSu.length === 1 && lm.noiBo.hoatDong.vao === 1, 'Ghi lần tham gia của người lập');
  ktra((await gui(khach, sua)).status === 400 && (await gui(chu, { ...sua, diemMin: -1 })).status === 400 &&
    (await gui(chu, { ...sua, mota: 'a'.repeat(241) })).status === 400, 'Chặn sai quyền, mô tả dài hoặc điểm âm');
  await lam({ ...sua, diemMin: 1000000 });
  ktra((await xin()).status === 400 && (await gui(chu, moi)).status === 400, 'Kiểm tra điểm lúc gửi đơn và mời');
  await lam(sua);
  ktra((await xin()).status === 200, 'Đủ điều kiện được gửi đơn');
  await lam({ ...sua, tuyen: 'moi' });
  ktra((await post(app, '/api/lmduyet', { tk: ban.id }, chu.token)).status === 400 &&
    (await post(app, '/api/lmxin', { ten }, khach.token)).status === 400,
    'Chỉ mời không nhận đơn mới và kiểm tra lại khi duyệt đơn cũ');
  await lam({ loai: 'dang', noi: 'Chỉ dành cho thành viên' });
  const tin = lm.noiBo.thongBao[0].id;
  await lam({ loai: 'ghim', id: tin });
  await lam({ loai: 'dang', noi: 'Lịch họp' });
  ktra(lm.noiBo.thongBao[0].id === tin && (await gui(chu, { loai: 'dang', noi: ' ' })).status === 400,
    'Tin ghim đứng trước tin mới và không đăng thông báo trống');
  await lam(moi);
  const ngoai = await xem(khach), congKhai = ngoai.ds.find(row => row.maLM === quy);
  ktra(congKhai.mota === sua.mota && congKhai.tenChu === 'chuhoi' && congKhai.tuyen === 'moi' &&
    !ngoai.loiMoi.length && !ngoai.noiBo && !JSON.stringify(ngoai).includes('Chỉ dành cho thành viên'),
    'Hồ sơ công khai tách khỏi thông báo, lời mời và lịch sử nội bộ');
  const thu = (await xem(ban)).loiMoi[0];
  const now = app.tg.mocHoacGio();
  ktra(thu.han === now + 259200 && (await gui(chu, moi)).status === 400 &&
    (await gui(khach, { loai: 'nhan', id: thu.id })).status === 400, 'Mời 72 giờ, không trùng hay nhận hộ');
  ktra(hopTac.nhacHopTac(app.kho.q, ban.id, thu.han - 1).loiMoi.length === 1 &&
    !hopTac.nhacHopTac(app.kho.q, ban.id, thu.han).loiMoi.length, 'Lời mời biến mất đúng giây hết hạn');
  await lam({ ...sua, tuyen: 'dong' });
  ktra((await gui(ban, { loai: 'nhan', id: thu.id })).status === 400, 'Đóng tuyển chặn cả lời mời đã gửi');
  await lam({ ...sua, tuyen: 'moi' });
  return { chu, ban, khach, quy, thu, tin, ten };
}

async function moLaiCongDong(app, { chu, ban, khach, quy, thu, tin, ten }) {
  const xem = async ai => (await get(app, '/api/lm', ai.token)).body;
  let lm = await xem(chu);
  const gui = (ai, dl) => post(app, '/api/lmcongdong', { quy, phien: lm.quy.phien, ...dl }, ai.token);
  const lam = async dl => {
    const res = await gui(chu, dl);
    ktra(res.status === 200, dl.loai + ': ' + res.body.loi);
    lm = await xem(chu);
  };
  ktra(lm.noiBo.thongBao[0].ghim && lm.noiBo.daMoi[0].id === thu.id &&
    (await get(app, '/api/state', ban.token)).body.st.nhacHopTac.loiMoi[0].id === thu.id,
    'Giữ ghim và lời mời qua khởi động lại');
  const nhan = { loai: 'nhan', id: thu.id };
  const doi = await Promise.all([1, 2].map(() => gui(ban, nhan)));
  const thanhVien = await xem(ban);
  ktra(doi.map(row => row.status).sort().join() === '200,400' && !thanhVien.xin.length &&
    !thanhVien.loiMoi.length && !app.kho.q.lmMoiTim.get(thu.id, app.tg.mocHoacGio()) &&
    thanhVien.noiBo.hoatDong.vao === 2 && thanhVien.noiBo.hoatDong.ganDay === 2,
    'Chỉ vào một lần, dọn đơn và lời mời, ghi đúng số thành viên hoạt động');
  lm = await xem(chu);
  const tinMoi = lm.noiBo.thongBao[1].id;
  ktra(thanhVien.noiBo.thongBao[0].id === tin && (await gui(ban, { loai: 'go', id: tin })).status === 400,
    'Thành viên đọc được, không tự gỡ tin');
  const phienCu = lm.quy.phien;
  await lam({ loai: 'ghim', id: tinMoi });
  ktra(lm.noiBo.thongBao[0].id === tinMoi && !lm.noiBo.thongBao[1].ghim &&
    (await gui(chu, { loai: 'go', phien: phienCu, id: tinMoi })).status === 400,
    'Đổi ghim chỉ còn một tin ghim, không gỡ bằng phiên cũ');
  await lam({ loai: 'boGhim', id: tinMoi });
  await lam({ loai: 'go', id: tinMoi });
  const moi = { loai: 'moi', den: '#' + khach.id };
  await lam(moi);
  ktra((await gui(khach, { loai: 'tuChoi', id: lm.noiBo.daMoi[0].id })).status === 200 &&
    !(await xem(khach)).loiMoi.length && !(await xem(ban)).noiBo.daMoi.length, 'Từ chối lời mời');
  await lam(moi);
  const rut = lm.noiBo.daMoi[0].id;
  await lam({ loai: 'rut', id: rut });
  ktra((await gui(khach, { loai: 'nhan', id: rut })).status === 400, 'Không nhận được thư đã thu hồi');
  await lam(moi);
  await post(app, '/api/lmchuyen', { tk: ban.id }, chu.token);
  ktra(!(await xem(khach)).loiMoi.length, 'Đổi chủ huỷ lời mời của chủ trước');
  await post(app, '/api/lmduoi', { tk: chu.id }, ban.token);
  lm = await xem(ban);
  ktra(!(await xem(chu)).noiBo && lm.noiBo.hoatDong.roi === 1 && lm.noiBo.lichSu[0].vao === 0 &&
    lm.noiBo.hoatDong.so === 1, 'Thành viên bị loại không xem được tin; lịch sử giữ sự kiện rời');
  await post(app, '/api/lam', { ten: 'lmra' }, ban.token);
  await post(app, '/api/lmtao', { ten: 'Sao Mai', tag: 'SM' }, ban.token);
  const moiLM = await xem(ban);
  ktra(moiLM.quy.lm === ten && moiLM.quy.id !== quy && !moiLM.noiBo.thongBao.length &&
    moiLM.noiBo.lichSu.length === 1 && (await post(app, '/api/lmxin', { ten, maLM: quy }, khach.token)).status === 400,
    'Lập lại cùng tên không nhận tin, lịch sử hoặc đơn gửi theo mã cũ');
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
  var so = async auth => (await get(app, '/api/hopdong', auth)).body;
  var nhac = async auth => (await get(app, '/api/state', auth)).body.st.nhacHopTac;
  var luu = { loai: 'luuDoiTac', doiTac: mua, tk: mua };
  ktra((await hd({ ...luu, doiTac: ban }, token)).status === 400 &&
    (await hd({ ...luu, doiTac: 99999 }, token)).status === 400, 'Không lưu chính mình hoặc chỉ huy không có thật');
  ktra((await hd(luu, token)).status === 200 && (await hd(luu, token)).status === 200 &&
    (await so(token)).doiTac.length === 1 && !(await so(nguoiMua)).doiTac.length,
    'Lưu đối tác không trùng, chỉ chủ phiên xem được');
  await hd({ loai: 'boDoiTac', doiTac: mua, tk: ban }, betaToken);
  ktra((await so(token)).doiTac[0].id === mua, 'Không thể xoá thay đối tác người khác');
  ktra((await hd({ loai: 'boDoiTac', doiTac: mua }, token)).status === 200 && !(await so(token)).doiTac.length,
    'Bỏ lưu đúng đối tác');
  await hd(luu, token);
  ktra((await hd({ ...gui, gia: 0 }, token)).status === 400 &&
    (await hd({ ...gui, mua: ban }, token)).status === 400, 'Chặn tự bán và đơn giá sai');
  ktra((await hd(gui, token)).status === 200 && (await hd(gui, token)).status === 400 &&
    stateCua(app, ban).planets[0].res.metal === cu.planets[0].res.metal, 'Không khóa hàng hoặc tạo bản sao');
  var deNghi = (await get(app, '/api/hopdong', nguoiMua)).body.ds[0];
  var nhanHD = await nhac(nguoiMua);
  ktra(nhanHD.hopDong.length === 1 && nhanHD.hopDong[0].id === deNghi.id && !(await nhac(token)).hopDong.length &&
    JSON.stringify(nhanHD) === JSON.stringify(await nhac(nguoiMua)) && !stateCua(app, mua).nhacHopTac,
    'Nhắc hợp đồng đúng bên nhận, không lặp hoặc ghi vào state');
  var ky = { loai: 'ky', id: deNghi.id, kho: td(khach.body.nha), so: 999, gia: 1 };
  ktra(deNghi.han === cu.now + 86400 && !(await get(app, '/api/hopdong', betaToken)).body.ds.length &&
    (await hd(ky, betaToken)).status === 400, 'Người thứ ba không đọc hay ký được hợp đồng');
  ktra((await hd({ ...ky, kho: 'sai' }, nguoiMua)).status === 400, 'Chặn kho nhận không thuộc bên mua');
  var hoanTac = await app.scheduler.runCommand({ name: 'test-rollback-contract', accountId: mua,
    run: function () {
      var loi = hopTac.hopDong(app.tg, mua, ky);
      if (loi) throw new Error(loi);
      throw new Error('TEST_ROLLBACK_CONTRACT');
    }
  }).catch(error => error.message);
  var sauLoi = await so(nguoiMua);
  ktra(hoanTac === 'TEST_ROLLBACK_CONTRACT' && !sauLoi.lichSu.length && sauLoi.ds[0].id === deNghi.id &&
    stateCua(app, mua).galana === viMua && stateCua(app, ban).galana === cu.galana,
    'Hoàn tác lệnh ký khôi phục đề nghị, hai ví và lịch sử');
  var daKy = await hd(ky, nguoiMua);
  var sau = stateCua(app, ban);
  ktra(daKy.status === 200 && sau.galana === cu.galana + 38 && daKy.body.st.galana === viMua - 40 &&
    sau.planets[0].res.metal === cu.planets[0].res.metal - 10, 'Dùng giá đã chốt, khấu trừ đúng 5%');
  var hang = daKy.body.st.planets[0].giaoHang[0];
  ktra(!daKy.body.st.nhacHopTac.hopDong.length && (await so(nguoiMua)).lichSu[0].ketQua === 'ky',
    'Ký xong xoá nhắc và thêm vào lịch sử');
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
  ktra((await so(nguoiMua)).lichSu[0].ketQua === 'hetHan' && !(await nhac(nguoiMua)).hopDong.length,
    'Hết hạn hiển thị ngay cả khi chưa dọn đơn');
  await hd(gui, token);
  var moi = (await so(nguoiMua)).ds[0];
  ktra((await hd({ loai: 'huy', id: moi.id }, nguoiMua)).status === 400 &&
    (await hd({ loai: 'huy', id: moi.id }, token)).status === 200, 'Chỉ bên bán được rút');
  var lichSu = (await so(nguoiMua)).lichSu;
  ktra(lichSu.map(row => row.ketQua).join() === 'huy,hetHan,tuChoi,ky' && lichSu[1].id === quaHan.id &&
    lichSu[1].khi === cu.now && JSON.stringify(lichSu) === JSON.stringify((await so(token)).lichSu) &&
    !(await so(betaToken)).lichSu.length, 'Hai bên xem đủ bốn kết quả sau dọn đơn, người ngoài không thấy');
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
  ktra((await nhac(nguoiMua)).deNghi[0].id === choKy.id && !(await nhac(token)).deNghi.length,
    'Chỉ nhắc đề nghị cho chủ bên nhận');
  var kyUoc = { loai: 'ky', id: choKy.id, ben: benKia };
  ktra((await uoc({ ...kyUoc, ben: ben.id }, token)).status === 400 &&
    (await uoc(kyUoc, nguoiMua)).status === 200, 'Chỉ bên nhận được ký');
  var hoSo = (await get(app, '/api/lm', betaToken)).body.hoSo;
  var nhacUoc = luc => hopTac.nhacHopTac(app.kho.q, ban, luc, ben.lm).sapHet;
  var thanhVien = app.kho.q.tkTheoTen.get('durablebeta').id;
  var cuoi = cu.now + 604799;
  ktra(hopTac.nhacHopTac(app.kho.q, thanhVien, cuoi, ben.lm).sapHet[0].ten === doiTac.body.st.lm.ten &&
    hopTac.nhacHopTac(app.kho.q, mua, cuoi, doiTac.body.st.lm.ten).sapHet[0].ten === ben.lm &&
    !hopTac.nhacHopTac(app.kho.q, thanhVien, cuoi, null).sapHet.length,
    'Thành viên hai phía thấy đúng tên đối tác, người ngoài không nhận nhắc');
  ktra(!(await nhac(nguoiMua)).deNghi.length && !nhacUoc(cu.now + 518399).length &&
    nhacUoc(cu.now + 518400)[0].id === choKy.id && !nhacUoc(cu.now + 604800).length,
    'Nhắc đúng 24 giờ cuối của hiệp ước, hết hạn tự biến mất');
  ktra(hoSo.thanhTich.hiepUoc === 1 && hoSo.thanhTich.gop === 1000 && hoSo.thanhTich.hoTro === 250 &&
    hoSo.nhatKy.some(row => row.noi.includes('đình chiến')), 'Thành tích và nhật ký phản ánh hoạt động chung');
  ktra(!app.tg.quyenDanh(ban, mua, cu.now + 604799).duoc && app.tg.quyenDanh(ban, mua, cu.now + 604800).duoc &&
    (await post(app, '/api/tuyenchien', { tk: ban }, nguoiMua)).status === 400,
    'Đình chiến hai chiều và khôi phục lệnh cũ đúng hạn');
}

async function kiemTraHanMuc(app, tk) {
  await app.scheduler.runCommand({ name: 'test-contract-limits', accountId: tk, run: function () {
    var kho = app.kho.q, now = app.tg.mocHoacGio(), ds = [];
    for (var stt = 1; stt <= 20; stt++) {
      var ten = 'doitac' + stt;
      var id = kho.tkThem.run(ten, ten, '', '', now, now).lastInsertRowid;
      kho.dqThem.run(id, '{}', 0, 0, 0, 0, 0, now, now + 3600, null, 0, now);
      ds.push(id);
    }
    var luu = doiTac => hopTac.hopDong(app.tg, tk, { loai: 'luuDoiTac', doiTac });
    for (var doiTac of ds.slice(0, 19)) luu(doiTac);
    ktra(!luu(ds[0]) && luu(ds[19]).includes('20') && kho.doiTacDS.all(tk).length === 20,
      'Đủ 20 đối tác vẫn cho lưu lại cùng người, không thêm người thứ 21');
    for (var so = 1; so <= 31; so++) {
      var ma = kho.hdMoi.run(tk, ds[0], '1:1:1', 'metal', so, 1, now + 86400).lastInsertRowid;
      var loi = hopTac.hopDong(app.tg, tk, { loai: 'huy', id: ma });
      if (loi) throw new Error(loi);
    }
    var lichSu = hopTac.soCaNhan(kho, tk, now).lichSu;
    ktra(lichSu.length === 30 && lichSu[0].so === 31 && lichSu[29].so === 2,
      'Chỉ lấy 30 hợp đồng gần nhất, phân thứ tự theo mã khi kết thúc cùng giây');
    for (var maTK of ds) kho.tkXoa.run(maTK);
    var conLai = hopTac.soCaNhan(kho, tk, now);
    ktra(conLai.doiTac.length === 1 && conLai.lichSu.length === 4, 'Xoá tài khoản dọn đúng sổ và đối tác liên quan');
  } });
}

async function kiemTraDoi(app, chu, khach, ban) {
  const hd = (ai, dl) => post(app, '/api/hopdong', dl, ai.token);
  const doc = async () => (await get(app, '/api/hopdong', khach.token)).body;
  const gui = { loai: 'gui', mua: khach.id, kho: chu.kho, res: 'food', so: 10, resDoi: 'deut', soDoi: 7 };
  ktra((await hd(chu, { ...gui, resDoi: 'food' })).status === 400 &&
    (await hd(chu, { ...gui, gia: 2 })).status === 400 && (await hd(chu, { ...gui, soDoi: -7 })).status === 400,
    'Chặn đổi cùng loại, trộn tiền và số âm');
  await hd(chu, { ...gui, soDoi: 1000 });
  const ma = (await doc()).ds[0].id;
  ktra((await hd(khach, { loai: 'ky', id: ma, kho: khach.kho })).status === 400 &&
    chu.st().planets[0].res.food === 1200, 'Không trừ một chiều nếu kho đối tác thiếu');
  await hd(chu, { loai: 'huy', id: ma });
  await hd(chu, gui);
  const ky = { loai: 'ky', id: (await doc()).ds[0].id, kho: khach.kho, soDoi: 1 };
  ktra((await hd(ban, ky)).status === 400 && (await hd(khach, ky)).status === 200 &&
    (await hd(khach, ky)).status === 400, 'Chỉ bên nhận ký, không ký hai lần');
  const guiSau = chu.st(), nhanSau = khach.st();
  ktra(guiSau.planets[0].res.food === 1190 && nhanSau.planets[0].res.deut === 193 &&
    guiSau.planets[0].giaoHang.at(-1).so === 7 && nhanSau.planets[0].giaoHang.at(-1).so === 10 &&
    guiSau.planets[0].giaoHang.at(-1).xongAt === guiSau.now + 21600 && nhanSau.galana === 2964,
    'Đổi đúng lượng đã cam kết, hai chuyến giao sau 6 giờ, không trừ GL');
  const lichSu = (await doc()).lichSu;
  ktra(lichSu[0].resDoi === 'deut' && lichSu[1].soDoi === 1000 && guiSau.huyHieu.traoDoi &&
    nhanSau.thuongMai.ds[0].resDoi === 'food', 'Lịch sử hai chiều, huy hiệu và mẫu bị rút');
  const xh = (await get(app, '/api/xephang?loai=cho', chu.token)).body.ds;
  ktra(xh[0].ta && xh[0].thu === guiSau.thuongMai.thu && xh[0].luot === 5 &&
    !xh.some(row => row.ten === 'khachcho' || 'ds' in row || 'lai' in row), 'Xếp hạng chỉ tính bán công khai');
}

async function kiemTraCho(app) {
  async function tao(ten) {
    const r = await post(app, '/api/dangky', { ten, hienthi: ten, mk: 'test-demo' });
    const id = app.kho.q.tkTheoTen.get(ten).id;
    return { id, token: r.body.token, kho: require('../server/rules.js').G.tdKey(r.body.nha),
      st: () => stateCua(app, id) };
  }
  const chu = await tao('chucho'), khach = await tao('khachcho'), ban = await tao('banchung');
  const doc = async ai => (await get(app, '/api/cho?loai=tudo', ai.token)).body;
  const lenh = { loai: 'tudo', res: 'metal', pi: 0, so: 10, gia: 5 };
  const mua = (ai, dl) => post(app, '/api/cho/dat-mua', { ...lenh, ...dl }, ai.token);
  const dang = (ai, dl) => post(app, '/api/cho', { ...lenh, ...dl }, ai.token);
  const huy = (ai, choId) => post(app, '/api/cho/huy-mua', { choId }, ai.token);
  for (const sai of [{ so: 1.5 }, { gia: 0 }, { gia: '5' }, { pi: -1 }, { res: 'gl' }, { so: 99999 }]) {
    ktra((await mua(khach, sai)).status === 400, 'Chặn lệnh mua sai ' + JSON.stringify(sai));
  }
  await mua(khach, {});
  const cho = await doc(khach), id = cho.lenhMua[0].id, ngoai = await doc(chu);
  ktra(khach.st().galana === 2950 && !khach.st().thuongMai && !cho.cau.length &&
    !ngoai.lenhMua.length && ngoai.cau[0].so === 10 && !('kho' in ngoai.cau[0]), 'Giữ GL, không lộ kho');
  ktra((await huy(chu, id)).status === 400 && khach.st().galana === 2950, 'Chặn huỷ lệnh mua của người khác');
  await dang(khach, { gia: 2 });
  ktra(!khach.st().thuongMai && khach.st().choDon.length === 1, 'Không khớp lệnh hai chiều của chính mình');
  await post(app, '/api/cho/huy', { choId: khach.st().choDon[0].choId }, khach.token);
  await mua(ban, { so: 3, gia: 7 });
  const loi = await app.scheduler.runCommand({ name: 'test-market-rollback', accountId: chu.id, run: function () {
    const err = app.tg.choDangBan(chu.id, 0, 'tudo', 'metal', 6, 4);
    if (err) throw new Error(err);
    throw new Error('TEST_MARKET_ROLLBACK');
  } }).catch(err => err.message);
  ktra(loi === 'TEST_MARKET_ROLLBACK' && !chu.st().thuongMai && !ban.st().thuongMai &&
    (await doc(chu)).cau[0].so === 13 && chu.st().planets[0].res.metal === 1500,
    'Hoàn tác cả ba tài khoản, tài nguyên, lịch sử và lệnh mua');
  await dang(chu, { so: 6, gia: 4 });
  ktra(chu.st().galana === 3033 && !chu.st().choDon.length && chu.st().thuongMai.ds[1].gia === 7 &&
    chu.st().thuongMai.ds[0].gia === 5 && (await doc(khach)).lenhMua[0].so === 7,
    'Ưu tiên giá mua cao, khớp đúng giá treo và thuế từng lượt');
  ktra(khach.st().galana === 2950 && khach.st().thuongMai.chi === 15 && khach.st().thuChiNgay[0].chi === 15 &&
    khach.st().planets[0].giaoHang[0].so === 3, 'Không tính trùng khoản giữ trước, giao chậm đúng lượng');
  const phienKhac = await post(app, '/api/dangnhap', { ten: 'khachcho', mk: 'test-demo' });
  const huyDoi = await Promise.all([huy(khach, id), huy({ token: phienKhac.body.token }, id)]);
  ktra(huyDoi.map(row => row.status).sort().join() === '200,400' && khach.st().galana === 2985,
    'Huỷ đồng thời chỉ hoàn một lần phần 7 đơn vị còn lại');
  await dang(chu, { so: 5, gia: 4 });
  await dang(ban, { so: 3, gia: 2 });
  await dang(chu, { so: 3, gia: 2 });
  await mua(khach, { so: 5, gia: 3 });
  ktra(khach.st().galana === 2975 && !ban.st().choDon.length && chu.st().choDon[1].soConLai === 1 &&
    chu.st().choDon[0].soConLai === 5, 'Giá bán thấp trước, cùng giá theo mã lệnh, không vượt giá trần');
  ktra(ban.st().thuongMai.lai === -16 && ban.st().thuongMai.ds[0].banLai === 3 &&
    chu.st().thuongMai.lai === 0, 'Chỉ ghi lãi lỗ trên lượng mua lại có giá vốn, sau thuế');
  await mua(khach, { so: 4, gia: 3 });
  ktra(khach.st().galana === 2964 && (await doc(khach)).lenhMua[0].so === 3,
    'Khớp ngay giá tốt, chỉ giữ giá trần cho lượng còn lại');
  await mua(ban, { loai: 'sieuthi', res: 'crystal', gia: 99 });
  await dang(chu, { loai: 'sieuthi', res: 'crystal', so: 12 });
  ktra(ban.st().planets[0].res.crystal === 810 && ban.st().thuongMai.ds[0].gia === 2 &&
    chu.st().choDon.at(-1).soConLai === 2, 'Siêu thị ép giá gốc, giao ngay và treo phần bán còn lại');
  await kiemTraDoi(app, chu, khach, ban);
  const lenhMo = (await doc(khach)).lenhMua[0];
  await app.scheduler.runCommand({ name: 'test-limit-buy', accountId: ban.id, run: function () {
    const phien = require('../server/thuong-mai.js');
    const them = () => phien.giaoDich(app.tg, ban.id, 'mua', { ...lenh, so: 1, res: 'deut', gia: 1 });
    const vi = app.tg.layStateNoiBo(ban.id).galana;
    for (let lan = 0; lan < 20; lan++) {
      const loi = them();
      if (loi) throw new Error(loi);
    }
    ktra(them().includes('20') && app.tg.layStateNoiBo(ban.id).galana === vi - 20 &&
      app.kho.q.muaDem.get(ban.id).sl === 20, 'Lệnh mua thứ 21 không giữ thêm tiền');
  } });
  const nhieuLenh = await dang(chu, { so: 10, res: 'deut', gia: 1 });
  ktra(nhieuLenh.status === 200 && nhieuLenh.body.st.huyHieu.thuongDoan && ban.st().huyHieu.thuongDoan &&
    (await doc(ban)).lenhMua.length === 10, 'Khớp nhiều lệnh cùng chủ, giữ đủ các lượt và trao huy hiệu');
  return { id: khach.id, ma: lenhMo.id, vi: khach.st().galana, tien: lenhMo.so * lenhMo.gia };
}

function kiemTraGiaVon() {
  const { ghiKhop } = require('../server/thuong-mai.js');
  const nguoi = { ten: 'Chủ', now: 10 }, khac = { ten: 'Khác', now: 10 };
  ghiKhop(nguoi, khac, 'tudo', 'metal', 2, 3, 5);
  ghiKhop(nguoi, khac, 'tudo', 'metal', 1, 4, 3);
  ghiKhop(khac, nguoi, 'tudo', 'metal', 1, 6, 5);
  ktra(nguoi.thuongMai.lai === 2 && nguoi.thuongMai.von.metal.gl === 7, 'Giá vốn chia lẻ giữ phần dư');
  ghiKhop(khac, nguoi, 'tudo', 'metal', 4, 5, 19);
  const so = nguoi.thuongMai;
  ktra(so.lai === 4 && so.ds[0].banLai === 2 && so.von.metal.gl === 0 && !so.von.metal.so,
    'Chỉ phân bổ tiền thu cho phần có giá vốn và tất toán số vốn còn lại');
  for (let lan = 0; lan < 65; lan++) ghiKhop(nguoi, khac, 'sieuthi', 'deut', 1, 4, 3);
  ktra(so.luot === 69 && so.ds.length === 60 && so.chi === 270 && so.thu === 24 && so.lai === 4,
    'Giới hạn sổ ở 60 dòng không mất tổng tích luỹ');
  ktra(so.theoNgay[0].luot === 69 && so.theoNgay[0].lai === 4, 'Tổng ngày không bị giới hạn 60 dòng');
  nguoi.now = Date.parse('2027-01-01T00:00:00+07:00') / 1000;
  ghiKhop(nguoi, khac, 'sieuthi', 'deut', 1, 4, 3);
  ktra(so.theoNgay.length === 1 && so.theoNgay[0].ngay === Date.UTC(2027, 0, 1) / 86400000 &&
    so.theoNgay[0].chi === 4, 'Đổi ngày UTC+7 và bỏ dữ liệu quá 31 ngày');
}

async function taoLenhHan(app, khach) {
  const chu = (await post(app, '/api/dangnhap', { ten: 'chucho', mk: 'test-demo' })).body.token;
  const ban = (await post(app, '/api/dangnhap', { ten: 'banchung', mk: 'test-demo' })).body.token;
  const dl = { loai: 'tudo', res: 'food', so: 10, gia: 4, gio: 6 };
  const mua = (tk, lenh) => post(app, '/api/cho/dat-mua', { ...dl, ...lenh }, tk);
  const dang = (tk, lenh) => post(app, '/api/cho', { ...dl, ...lenh }, tk);
  const canh = (tk, lenh) => post(app, '/api/cho/canh-gia', { ...dl, ben: 'mua', ...lenh }, tk);
  const cho = async tk => (await get(app, '/api/cho?loai=tudo', tk)).body;
  ktra((await mua(chu, { gio: -6 })).status === 400 && (await dang(chu, { gio: '6' })).status === 400,
    'Từ chối thời hạn ngoài lựa chọn');
  ktra((await canh(chu, { gia: -1 })).status === 400 && (await canh(chu, { ben: 'sai' })).status === 400,
    'Ngưỡng giá và chiều giao dịch hợp lệ');
  await dang(chu, { gia: 9 });
  await dang(chu, { gia: 8 });
  await dang(ban, { gia: 8, so: 3 });
  await mua(khach, {});
  await mua(ban, { gia: 3, so: 6 });
  const xem = await cho(chu);
  const sau = xem.doSau.find(row => row.res === 'food');
  ktra(sau.mua[0].gia === 4 && sau.mua[1].gia === 3 && sau.ban.length === 1 && sau.ban[0].so === 3,
    'Độ sâu xếp đúng hai chiều và trừ lệnh của mình');
  const sach = (await cho(khach)).doSau.find(row => row.res === 'food');
  ktra(sach.ban[0].so === 13 && sach.ban[0].gia === 8 && sach.ban[1].gia === 9 &&
    Object.keys(sach.ban[0]).length === 2, 'Gộp từng mức giá, không lộ người mua');
  const canhMua = await canh(khach, { gia: 8 });
  const canhBan = await canh(chu, { ben: 'ban', gia: 4 });
  ktra(canhMua.body.st.nhacGia[0].tot === 8 && canhBan.body.st.nhacGia[0].tot === 4 &&
    !(await get(app, '/api/state', ban)).body.st.nhacGia.length, 'Giá chạm ngưỡng chỉ nhắc đúng chủ');
  ktra(!(await canh(khach, { gia: 7 })).body.st.nhacGia.length &&
    !(await canh(khach, { gia: null })).body.st.canhGia.length, 'Sửa một ngưỡng và xoá không để lại cảnh báo');
  await dang(chu, { so: 6 });
  await mua(khach, { so: 4, gia: 8 });
  const lenh = (await cho(khach)).lenhMua[0];
  const don = (await cho(chu)).don.find(row => row.res === 'food' && row.gia === 8 && row.so === 6);
  ktra(lenh.so === 4 && don.han === lenh.han && lenh.han === canhBan.body.st.now + 21600,
    'Khớp một phần không đổi thời hạn hai phía');
  const so = (await get(app, '/api/state', khach)).body.st.thuongMai;
  ktra(so.theoNgay[0].chi === so.chi && so.theoNgay[0].doi === 1 && so.theoNgay[0].luot === so.luot,
    'Tổng theo ngày gồm hợp đồng và chợ, loại khoản giữ trước');
  return { chu, khach, id: lenh.id, ma: don.id, han: lenh.han };
}

async function kiemTraHangCho(app, hen) {
  const ban = app.kho.q.tkTheoTen.get('chucho').id, mua = app.kho.q.tkTheoTen.get('khachcho').id;
  const xh = () => app.kho.q.hangCho.all().find(row => row.ten === 'chucho').thu;
  const truoc = xh();
  const ngay = require('../server/rules.js').G.ngayVN;
  const daTinh = stateCua(app, ban).thuongMai.ds.filter(row => row.ten === 'khachcho' &&
    row.ben === 'ban' && row.loai !== 'hopdong' && ngay(row.khi) === ngay(hen.han))
    .reduce((tong, row) => tong + row.thu, 0);
  const conLai = 100000 - daTinh;
  const giao = async (gui, nhan, gia, so) => {
    const lenh = { loai: 'tudo', pi: 0, res: 'crystal', so, gia };
    const dang = await post(app, '/api/cho', lenh, gui);
    const choId = dang.body.st.choDon.find(row => row.loai === 'tudo' && row.res === 'crystal').choId;
    const daMua = await post(app, '/api/cho/mua', { choId, so }, nhan);
    if (daMua.status !== 200) throw new Error(daMua.body.loi);
  };
  const vi = stateCua(app, ban).galana;
  await giao(hen.chu, hen.khach, 21, 10);
  ktra(xh() === truoc && stateCua(app, ban).galana === vi + 199 &&
    stateCua(app, ban).thuongMai.ds[0].diem === 0, 'Giá trên 10 lần giá gốc không tăng hạng, vẫn trả đủ tiền');
  await app.scheduler.runCommand({ name: 'test-ranking-setup', accountId: ban, run: function () {
    for (const tk of [ban, mua]) {
      const st = app.tg.layStateNoiBo(tk);
      st.galana = 200000;
      st.planets[0].res.crystal = 10000;
      app.tg.luu(tk, st);
    }
  } });
  await giao(hen.chu, hen.khach, 20, 5000);
  await giao(hen.chu, hen.khach, 20, 1000);
  const diem = stateCua(app, ban).thuongMai.ds[0];
  ktra(daTinh > 0 && xh() === truoc + conLai && diem.thu === 19000 && diem.diem === conLai - 95000,
    'Tách lô vẫn áp trần cặp, chỉ tính phần còn đủ điều kiện');
  await giao(hen.khach, hen.chu, 20, 1);
  ktra(stateCua(app, mua).thuongMai.ds[0].diem === 0 && xh() === truoc + conLai,
    'Giao dịch chiều ngược dùng chung hạn mức');
}

async function main() {
  kiemTraGiaVon();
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
    ktra(sauMua.body.cung.length === 1 && sauMua.body.cung[0].so === 7 &&
      sauMua.body.lichSuGia.at(-1).so === 3, 'Tách hàng đang bán khỏi lượng đã mua');
    ktra(sauMua.body.don.some(function (don) { return don.id === maDon && don.so === 7; }), 'cho hien dung so con lai');
    ktra(sauMua.body.lichSuGia.length === 2 && sauMua.body.lichSuGia[0].ngay === ngayCho - 29 &&
      sauMua.body.lichSuGia[1].ngay === ngayCho && app.kho.q.giaTheoNgay.all(0, ngayCho - 30).length === 0,
      'Giữ đúng 30 ngày theo giờ Việt Nam và dọn ngày cũ khi khớp');
    var huy = await post(app, '/api/cho/huy', { choId: String(maDon) }, alphaToken);
    ktra(huy.status === 200 && !app.kho.q.choGet.get(maDon), 'huy phan con lai');
    var themDon = [];
    await app.scheduler.runCommand({ name: 'test-market-depth', accountId: alpha.id, run: function () {
      for (var stt = 0; stt < 61; stt++) {
        themDon.push(app.kho.q.choThem.run('tudo', alpha.id, 'metal', 2, 1, mua.body.st.now).lastInsertRowid);
      }
    } });
    var choDay = (await get(app, '/api/cho?loai=tudo', betaToken)).body;
    ktra(choDay.don.length === 60 && choDay.cung[0].so === 122 && choDay.lichSuGia.at(-1).so === 3,
      'Không cắt tổng cung ở 60 đơn hiển thị hay tính đơn đã huỷ');
    await app.scheduler.runCommand({ name: 'test-market-clear', accountId: alpha.id, run: function () {
      for (var id of themDon) app.kho.q.choXoaId.run(id);
    } });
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
    await kiemTraHanMuc(app, alpha.id);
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
    var soMoLai = (await get(reopened, '/api/hopdong', reopenedLogin.body.token)).body;
    ktra(soMoLai.lichSu.map(row => row.ketQua).join() === 'huy,hetHan,tuChoi,ky' &&
      soMoLai.doiTac[0].ten === 'Bắc Đẩu', 'Khởi động lại giữ lịch sử hợp đồng và đối tác');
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
    var giu = await kiemTraCho(reopened);
    await reopened.stop();
    reopened = taoAppDurable(dbPath, clock, reopenedRecords);
    await reopened.start();
    var khachMoi = await post(reopened, '/api/dangnhap', { ten: 'khachcho', mk: 'test-demo' });
    var choMoi = await get(reopened, '/api/cho?loai=tudo', khachMoi.body.token);
    var thuongMai = stateCua(reopened, giu.id).thuongMai;
    ktra(choMoi.body.lenhMua[0].id === giu.ma && stateCua(reopened, giu.id).galana === giu.vi &&
      thuongMai.ds[0].ben === 'doi' && thuongMai.luotDoi === 1 && thuongMai.chi === 27,
      'Sau khởi động lại giữ đúng tiền, lệnh mua, sổ cá nhân và lần đổi hàng');
    var boMua = await post(reopened, '/api/cho/huy-mua', { choId: giu.ma }, khachMoi.body.token);
    ktra(boMua.body.st.galana === giu.vi + giu.tien && boMua.body.st.thuongMai.chi === 27,
      'Huỷ sau khởi động lại không tính khoản hoàn vào lãi');
    var hangMoi = (await get(reopened, '/api/xephang?loai=cho', khachMoi.body.token)).body.ds;
    ktra(hangMoi[0].ten === 'chucho' && hangMoi[0].luot === 15, 'Bảng thương nhân còn sau khởi động lại');
    var hen = await taoLenhHan(reopened, khachMoi.body.token);
    await reopened.stop();
    clock.tua(21600);
    reopened = taoAppDurable(dbPath, clock, reopenedRecords);
    await reopened.start();
    const denHan = Date.now() + 5000;
    while (!reopened.scheduler.getStatus().ready && Date.now() < denHan) {
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    await reopened.nhip();
    var het = stateCua(reopened, giu.id);
    ktra(!reopened.kho.q.muaTim.get(hen.id, giu.id) && !reopened.kho.q.choGet.get(hen.ma) &&
      het.soGiaoDich.some(row => row.loai === 'hoanCho' && row.vi === 16 && row.t === hen.han),
      'Scheduler hoàn lệnh đúng thời hạn khi không đăng nhập sau khởi động');
    var trang = (await get(reopened, '/api/state', hen.chu)).body.st;
    ktra(trang.canhGia.length === 1 && !trang.nhacGia.length && !trang.choDon.some(don => don.res === 'food') &&
      trang.msgs.some(row => row.t === hen.han && row.nd.includes('Hoàn 6 Thực Phẩm')),
      'Hoàn phần bán còn lại, giữ tuỳ chọn, dừng nhắc khi hết lệnh');
    ktra((await post(reopened, '/api/cho/huy-mua', { choId: hen.id }, hen.khach)).status === 400 &&
      (await post(reopened, '/api/cho/mua', { choId: hen.ma, so: 1 }, hen.khach)).status === 400 &&
      stateCua(reopened, giu.id).galana === het.galana, 'Không khớp hay hoàn lần hai ở biên hết hạn');
    await kiemTraHangCho(reopened, hen);
    var lienMinh = await kiemTraKhoLM(reopened);
    await reopened.stop();
    reopened = taoAppDurable(dbPath, clock, reopenedRecords);
    await reopened.start();
    await kiemTraMoLaiKho(reopened, lienMinh);
    await reopened.stop();
    reopened = taoAppDurable(dbPath, clock, reopenedRecords);
    await reopened.start();
    var kinhTe = await kiemTraKinhTeLM(reopened, lienMinh);
    await reopened.stop();
    reopened = taoAppDurable(dbPath, clock, reopenedRecords);
    await reopened.start();
    var luuLM = (await get(reopened, '/api/lm', kinhTe.tv.token)).body;
    ktra(luuLM.kho.tram.xong && luuLM.kho.capLM === 4 && luuLM.kho.sucChua === 25000 &&
      luuLM.quy.thue === 5 && luuLM.quy.soDu === 106 && luuLM.kho.hang.length === 2,
      'Mở lại SQLite giữ ngân sách, công nghệ, công trình, xếp hạng và cấp độ');
    const congDong = await kiemTraCongDong(reopened);
    await reopened.stop();
    reopened = taoAppDurable(dbPath, clock, reopenedRecords);
    await reopened.start();
    await moLaiCongDong(reopened, congDong);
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

/* Kiểm thử GIAO DIỆN bản nhiều người bằng trình duyệt thật (Playwright).
 * Mở hai người chơi trong hai browser context riêng, làm mọi việc qua giao
 * diện đúng như người thật: đăng ký, bấm menu, xây, bán, xem thiên hà, lập
 * và xin vào liên minh, xếp hạng, bảng tin, và cả bản mobile.
 * Chạy: node tools/test-mp-ui.mjs                                          */
'use strict';
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

var THUMUC = path.dirname(fileURLToPath(import.meta.url));
var GOC = path.join(THUMUC, '..');
var CONG = 8300 + Math.floor(Math.random() * 100);
var DB = path.join(os.tmpdir(), 'thdc-ui-' + process.pid + '.db');
var URL = 'http://127.0.0.1:' + CONG;
var ANH = os.tmpdir();
var HAU = '-' + process.pid + '.png';

var loi = 0, ok = 0;
function ktra(dk, ten) { if (dk) ok++; else { loi++; console.log('  ✗ ' + ten); } }
function log(s) { console.log('  · ' + s); }
function nghi(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
async function onDinhFontNgoai(ctx) {
  await ctx.route('https://fonts.googleapis.com/**', async function (route) {
    await route.fulfill({ status: 200, contentType: 'text/css; charset=utf-8', body: '' });
  });
  await ctx.route('https://fonts.gstatic.com/**', async function (route) {
    await route.fulfill({ status: 200, contentType: 'application/octet-stream', body: '' });
  });
}
function suaStateUI(hienThi, f) {
  var db = new DatabaseSync(DB);
  var row = db.prepare(`SELECT dq.tk,dq.state FROM dq JOIN tk ON tk.id=dq.tk WHERE tk.hienthi=?`).get(hienThi);
  var st = JSON.parse(row.state);
  f(st);
  db.prepare('UPDATE dq SET state=?,keTiep=0 WHERE tk=?').run(JSON.stringify(st), row.tk);
  db.close();
  return st;
}

/* ------------------------------------------------------- gom lỗi trình duyệt */
var soLoi = [];                    // {ai, kieu, noi}
function theoDoi(ai, page) {
  page.on('pageerror', function (e) { soLoi.push({ ai: ai, kieu: 'pageerror', noi: String(e && e.message || e) }); });
  page.on('console', function (m) {
    if (m.type() !== 'error') return;
    var s = m.text();
    if (/favicon/i.test(s)) return;                 // trình duyệt tự xin /favicon.ico
    soLoi.push({ ai: ai, kieu: 'console', noi: s });
  });
}

/* --------------------------------------------------------------- tiện ích DOM */
async function chup(page, ten) {
  try { await page.screenshot({ path: path.join(ANH, 'thdc-' + ten + HAU), fullPage: true }); } catch (e) { }
}
/* bấm một nút, nếu cần thì chờ đúng lời đáp của máy chủ rồi chờ vẽ lại */
async function nhan(page, sel, cho) {
  var p = cho ? page.waitForResponse(function (r) { return r.url().indexOf(cho) >= 0; }, { timeout: 20000 }) : null;
  var [response] = await Promise.all([p, page.click(sel)]);
  await nghi(cho ? 350 : 200);
  return response;
}
async function chuNoiDung(page) {
  return await page.locator('#noidung').evaluate(function (e) {
    return (e.innerText || e.textContent || '').trim();
  });
}
async function chonMan(page, man) {
  var workspace = await page.evaluate(function (id) {
    var m = window.U && U.metaMan(id);
    return m && m.workspace;
  }, man);
  if (!workspace) throw new Error('Destination không có trong registry: ' + man);
  var truoc = await page.evaluate('U.man');
  await page.click('#workspace [data-workspace="' + workspace + '"]');
  if (truoc !== man && await page.evaluate(function (id) { return U.man === id; }, man)) return;
  await page.waitForSelector('#menu [data-man="' + man + '"]', { state: 'visible' });
  await page.click('#menu [data-man="' + man + '"]');
}
async function vaoMan(page, man, cho) {
  var p = cho ? page.waitForResponse(function (r) { return r.url().indexOf(cho) >= 0; }, { timeout: 20000 }) : null;
  await chonMan(page, man);
  if (p) await p;
  await nghi(cho ? 350 : 200);
}

/* ------------------------------------------------------------- đăng ký / nhập */
async function moTrang(ctx, ai) {
  var page = await ctx.newPage();
  theoDoi(ai, page);
  await page.goto(URL + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.MP && window.APP && window.APP.mp === true, null, { timeout: 20000 });
  await page.waitForSelector('#tab-dk', { state: 'visible' });
  return page;
}
async function dangKy(page, ten, hienthi, mk) {
  await page.click('#tab-dk');
  await page.fill('#dk-ten', ten);
  await page.fill('#dk-hienthi', hienthi);
  await page.fill('#dk-mk', mk);
  var cho = page.waitForResponse(function (r) { return r.url().indexOf('/api/dangky') >= 0; }, { timeout: 20000 });
  await page.click('#nut-dk');
  var dap = await cho;
  var o = await dap.json().catch(function () { return {}; });
  await page.waitForSelector('#thanh-tren', { state: 'visible', timeout: 20000 });
  await page.waitForFunction(
    'window.ST && window.ST.planets && window.ST.planets.length > 0',
    null,
    { timeout: 20000 }
  );
  await nghi(400);
  return o;
}
async function dangNhap(page, ten, mk) {
  await page.click('#tab-dn');
  await page.fill('#dn-ten', ten);
  await page.fill('#dn-mk', mk);
  await page.click('#nut-dn');
  await page.waitForSelector('#thanh-tren', { state: 'visible', timeout: 20000 });
  await page.waitForFunction(
    'window.ST && window.ST.planets && window.ST.planets.length > 0',
    null,
    { timeout: 20000 }
  );
  await nghi(300);
}

/* đưa bản đồ thiên hà tới đúng hệ cần xem */
async function diTuiHe(page, g, h) {
  var dang = await page.evaluate('U.gal ? [U.gal.g, U.gal.h] : null');
  if (dang && dang[0] === g && dang[1] === h) return false;
  await page.fill('#g-g', String(g));
  await page.fill('#g-h', String(h));
  await nhan(page, '[data-act="gal-di"]', '/api/he');
  return true;
}
function soHang(page) {
  return page.locator('#noidung table tr').evaluateAll(function (rs) {
    return rs.filter(function (r) { return r.querySelector('td'); }).length;
  });
}

/* ==========================================================================
 * CHẠY BÀI
 * ======================================================================== */
var sv = null, browser = null;

async function guiCongDong(page) {
  const res = await nhan(page, '#ht-noi [data-act="cd-gui"]', '/api/lmcongdong');
  if (!res.ok()) throw new Error('Cộng đồng: ' + (await res.json()).loi);
  await page.waitForSelector('#hop-thoai', { state: 'hidden' });
}

async function kiemTraKhoLM(chu, ban) {
  const gui = async page => {
    const res = await nhan(page, '#ht-noi [data-act="kho-gui"]', '/api/lmkho');
    if (!res.ok()) throw new Error('Kho liên minh: ' + (await res.json()).loi);
    await page.waitForSelector('#hop-thoai', { state: 'hidden' });
  };
  const dongBo = async (page, nguon) => {
    const phien = await nguon.evaluate(() => MP.lm.quy.phien);
    await page.evaluate(() => APP.hienLai());
    await page.waitForFunction(moc => MP.lm.quy.phien >= moc, phien);
  };
  const giao = async vai => {
    await chu.click('[data-act="kho-mo"][data-loai="phanQuyen"]');
    await chu.selectOption('#kho-vai', vai);
    await gui(chu);
    await dongBo(ban, chu);
  };
  const cap = '#kho-lm [data-loai="cap"][data-res="metal"]';
  const nc = '#kho-lm [data-loai="nghienCuu"]';
  const thuong = '#kho-lm [data-loai="thuong"]';
  await chu.click('#kho-lm [data-loai="gop"][data-res="metal"]');
  await chu.fill('#kho-so', '750');
  await chu.evaluate(() => U.ve());
  ktra(await chu.inputValue('#kho-so') === '750', 'Vẽ lại không xoá số lượng đang nhập');
  await gui(chu);
  await dongBo(ban, chu);
  ktra(await ban.innerText('#ton-metal') === '750' && await ban.isHidden(cap) && await ban.isHidden(nc) &&
    await chu.isDisabled(nc), 'Thành viên thấy kho chung, không có quyền cấp hàng, thiếu thạch anh chưa nâng cấp');
  await ban.click('#kho-lm [data-loai="gop"][data-res="crystal"]');
  await ban.fill('#kho-so', '300');
  await gui(ban);
  await dongBo(chu, ban);
  ktra(await chu.isVisible(thuong) && await ban.isVisible(thuong), 'Hai người góp đủ mở nút thưởng chung');
  await giao('thuKho');
  ktra(await ban.isVisible(cap) && await ban.isHidden(nc), 'Thủ kho chỉ thấy quyền cấp hàng');
  await ban.click(cap);
  await ban.selectOption('#kho-nhan', { label: 'Quốc Bình' });
  await ban.fill('#kho-so', '50');
  await gui(ban);
  await dongBo(chu, ban);
  ktra(await chu.innerText('#ton-metal') === '700' &&
    await chu.evaluate(() => MP.lm.kho.nhiemVu.tong === 1000 && ST.msgs.some(row => row.nd.includes('50 Kim Loại'))),
  'Cấp hàng về hành tinh mẹ và trừ tiến độ ròng');
  await giao('nghienCuu');
  ktra(await ban.isHidden(cap) && await ban.isEnabled(nc), 'Chuyển quyền nghiên cứu bỏ nút cấp hàng');
  await ban.click(nc);
  await gui(ban);
  ktra(await ban.innerText('#ton-metal') === '200' && await ban.innerText('#ton-crystal') === '50' &&
    (await ban.innerText('#kho-lm')).includes('20.000'), 'Kho nén tăng sức chứa sau khi chi đúng hai loại hàng');
  await ban.click(thuong);
  await gui(ban);
  await dongBo(chu, ban);
  ktra(await chu.isHidden(thuong) && await ban.isHidden(thuong) && await chu.innerText('#ton-metal') === '300' &&
    await chu.innerText('#ton-crystal') === '150' && (await chu.innerText('#kho-lm')).includes('Đã nhận vào kho'),
  'Nhận thưởng đồng bộ hai người, ẩn nút nhận lại');
  await giao('thanhVien');
  ktra(await ban.isHidden(nc) && await ban.isHidden(cap), 'Thu hồi quyền qua Bộ Chỉ Huy');
  const ns = '[data-loai="nganSach"]', khoiCong = '[data-loai="khoiCong"]';
  await chu.click('#gop-lm summary');
  await chu.click('#huy-hieu-lm summary');
  ktra((await chu.innerText('#gop-lm li:first-child')).includes('Quốc Bình') &&
    (await chu.innerText('#gop-lm li:last-child')).includes('1.000 GL') &&
    await chu.locator('#huy-hieu-lm .dat').count() === 2, 'Bảng đóng góp ròng và hai huy hiệu đã mở');
  ktra(await ban.isHidden(ns) && await ban.isHidden(khoiCong) && await chu.isDisabled(khoiCong),
    'Chỉ chủ đặt ngân sách, dự án khóa khi thiếu điều kiện');
  await chu.click(ns);
  await chu.fill('#lm-thue', '5');
  await chu.fill('#lm-du-tru', '500');
  await gui(chu);
  await dongBo(ban, chu);
  ktra((await ban.innerText('#quy-phan-bo')).includes('400 GL') && await chu.isDisabled(khoiCong),
    'Dự trù 500 GL còn 400 GL khả dụng, chưa được khởi công');
  await ban.click('[data-act="chuyen-galana"]');
  await ban.fill('#galana-so', '123');
  ktra((await ban.innerText('#galana-thuc-nhan')).includes('6 GL · Thực nhận 117 GL'),
    'Hiển thị thuế và thực nhận trước khi chuyển');
  await nhan(ban, '#ht-noi [data-act="chuyen-galana-ok"]', '/api/chuyengalana');
  await dongBo(chu, ban);
  ktra(await chu.innerText('#quy-du') === '906 GL' && (await chu.innerText('#quy-so')).includes('Thuế · Lê Vũ'),
    'Tiền thuế và sổ quỹ đồng bộ cho chủ');
  await chu.click('[data-loai="nhanh"][data-id="dieuPhoi"]');
  await gui(chu);
  await chu.click(khoiCong);
  await gui(chu);
  await dongBo(ban, chu);
  ktra(await ban.innerText('#quy-du') === '406 GL' && await ban.isVisible('#tram-tien-do'),
    'Điều phối mở trạm, khởi công trừ ngân sách');
  await ban.click('[data-loai="xay"][data-res="metal"]');
  await ban.fill('#kho-so', '1000');
  await gui(ban);
  await dongBo(chu, ban);
  ktra((await chu.innerText('#tram-tien-do')).includes('Đã đủ') && await chu.innerText('#ton-metal') === '100',
    'Vật liệu của thành viên vào thẳng công trình');
  await chu.click('[data-loai="xay"][data-res="crystal"]');
  await chu.fill('#kho-so', '500');
  await gui(chu);
  await dongBo(ban, chu);
  ktra(await ban.isVisible('#tram-xong') && (await ban.innerText('#kho-lm')).includes('25.000') &&
    (await ban.innerText('#huy-hieu-lm summary')).includes('cấp 4'), 'Trạm hoàn thành tăng sức chứa và cấp');
  await chu.click(ns);
  ktra(await chu.isDisabled('#lm-du-tru'), 'Không khóa thêm ngân sách khi đã xây trạm');
  await chu.fill('#lm-thue', '0');
  await gui(chu);
  await dongBo(ban, chu);
  for (const width of [320, 375, 414, 768, 960, 1280, 1440]) {
    await chu.setViewportSize({ width, height: 900 });
    ktra(await chu.locator('#kho-lm,.lm-dieu-hanh,#lm-noi-bo').evaluateAll(ds => ds.length === 3 && ds.every(el =>
      el.scrollWidth <= el.clientWidth + 1 && el.getBoundingClientRect().right <= innerWidth + 1)),
    'Kho và phân quyền vừa màn hình ' + width);
    if (width === 320 || width === 1440)
      await chu.locator('#kho-lm').screenshot({ path: path.join(ANH, 'thdc-kho-' + width + HAU) });
  }
}

async function chay() {
  /* ---------- 1. dựng máy chủ riêng cho bài test ---------- */
  /* DB mới đang ở mode legacy; chuyển durable trước khi lên máy chủ. */
  var catChuyen = spawnSync(process.execPath,
    [path.join(GOC, 'tools', 'scheduler-cutover.js'), '--db', DB, '--action', 'cutover'],
    { encoding: 'utf8' });
  if (catChuyen.status !== 0) {
    throw new Error('cutover thất bại: ' + (catChuyen.stderr || '').trim());
  }
  sv = spawn(process.execPath, [path.join(GOC, 'server', 'index.js')], {
    env: Object.assign({}, process.env, { PORT: String(CONG), THDC_DB: DB, THDC_NHIP: '3000', THDC_GIOI_HAN: '5000' }),
    stdio: ['ignore', 'pipe', 'pipe']
  });
  var raSV = '';
  sv.stdout.on('data', function (d) { raSV += d; });
  sv.stderr.on('data', function (d) { raSV += d; });

  var san = false;
  for (var i = 0; i < 80 && !san; i++) {
    await nghi(150);
    try {
      var r = await fetch(URL + '/api/thongtin');
      var o = await r.json();
      san = !!o.seed;
    } catch (e) { }
  }
  if (!san) { console.log('SERVER KHÔNG LÊN:\n' + raSV); throw new Error('không dựng được máy chủ'); }
  ktra(san, 'máy chủ lên và trả lời /api/thongtin');
  log('máy chủ ' + URL + ', database ' + DB);

  var tuyChonChrome = { args: ['--no-sandbox', '--disable-dev-shm-usage'] };
  if (process.env.THDC_CHROMIUM) tuyChonChrome.executablePath = process.env.THDC_CHROMIUM;
  browser = await chromium.launch(tuyChonChrome);

  /* ---------- 2. hai người chơi, hai browser context ---------- */
  var ctx1 = await browser.newContext({ viewport: { width: 1400, height: 950 }, locale: 'vi-VN' });
  var ctx2 = await browser.newContext({ viewport: { width: 1400, height: 950 }, locale: 'vi-VN' });
  await onDinhFontNgoai(ctx1); await onDinhFontNgoai(ctx2);
  var p1 = await moTrang(ctx1, 'người 1');
  var p2 = await moTrang(ctx2, 'người 2');

  var svTxt = await p1.locator('#kd-sv').evaluate(function (e) { return e.textContent; });
  ktra(/vũ trụ/i.test(svTxt), 'màn khởi động hiện thông tin máy chủ');
  await chup(p1, 'khoidong');

  var dk1 = await dangKy(p1, 'quocbinh', 'Quốc Bình', 'matkhau123');
  ktra(!!dk1.token && !!dk1.nha, 'người 1 đăng ký được qua giao diện' + (dk1.loi ? ': ' + dk1.loi : ''));
  var dk2 = await dangKy(p2, 'levu', 'Lê Vũ', 'matkhau456');
  ktra(!!dk2.token && !!dk2.nha, 'người 2 đăng ký được qua giao diện' + (dk2.loi ? ': ' + dk2.loi : ''));

  var nha1 = dk1.nha || await p1.evaluate('window.ST.planets[0].c');
  var nha2 = dk2.nha || await p2.evaluate('window.ST.planets[0].c');
  log(
    'người 1 ở [' + nha1.g + ':' + nha1.h + ':' + nha1.p + '], người 2 ở [' +
    nha2.g + ':' + nha2.h + ':' + nha2.p + ']'
  );

  ktra(await p1.isVisible('#thanh-tren'), 'người 1 vào được game (thanh trên hiện ra)');
  ktra(await p1.isHidden('#man-khoidong'), 'màn đăng nhập đã tắt sau khi vào game');
  var khoaRes1 = await p1.$$eval('#tt-res [data-live]', function (els) {
    return els.map(function (e) { return e.getAttribute('data-live'); });
  });
  var nhanRes1 = await p1.$$eval('#tt-res .chip > .n', function (els) {
    return els.map(function (e) { return e.textContent.trim(); });
  });
  ktra(JSON.stringify(khoaRes1) === JSON.stringify([
    'res.metal', 'rate.metal', 'res.crystal', 'rate.crystal',
    'res.deut', 'rate.deut', 'res.food', 'rate.food',
    'galana', 'rate.galana', 'tech', 'rate.tech'
  ]), 'thanh tài nguyên hiện đúng 12 trường live (' + khoaRes1.length + ')');
  ktra(JSON.stringify(nhanRes1) === JSON.stringify(['KL', 'TA', 'NL', 'TP', 'GL', 'KT', 'Điện', 'Bảo trì']),
    'thanh tài nguyên giữ đủ 8 chip và nhãn rút gọn');
  var ten1 = await p1.evaluate('window.MP.ten');
  ktra(ten1 === 'Quốc Bình', 'giao diện nhận đúng tên chỉ huy từ máy chủ (' + ten1 + ')');
  var nhanTongQuan = await p1.$$eval('#noidung .tq-so-luoi .sz, #noidung .tq-snapshot .n',
    function (els) { return els.map(function (e) { return e.textContent.trim(); }); });
  ktra(nhanTongQuan.length >= 4 && await p1.isVisible('#thue-pct') && await p1.isVisible('[data-act="doithue"]'),
    'Tổng Quan giữ đủ dashboard dân số/ủng hộ/thuế và control đổi thuế');
  var thanhTienDo = await p1.$eval('.tq-so-luoi', function (e) {
    var b = e.getBoundingClientRect(), cs = getComputedStyle(e);
    return { display: cs.display, cao: b.height, rong: b.width };
  });
  ktra(thanhTienDo.display === 'grid' && thanhTienDo.cao > 0 && thanhTienDo.rong > 20,
    'thanh tiến độ Tổng Quan có kích thước ổn định (' + Math.round(thanhTienDo.rong) + '×' +
    Math.round(thanhTienDo.cao) + ')');
  await p1.fill('#thue-pct', '19');
  await nhan(p1, '[data-act="doithue"]', '/api/lam');
  ktra(await p1.evaluate('window.ST.planets[0].danSu.taxBp === 1900'),
    'đổi thuế 19% qua UI được máy chủ lưu thành 1.900 bp');
  await chup(p1, 'tongquan');

  /* ---------- 3. bấm đủ các mục menu ---------- */
  var registryNav = await p1.evaluate(function () {
    return {
      workspaces: U.WORKSPACES.map(function (w) { return w.id; }),
      destinations: U.MAN.map(function (m) { return m.id; })
    };
  });
  var dsMan = registryNav.destinations;
  var MAN_MP_MONG_DOI = [
    'tongquan', 'tainguyen', 'congtrinh', 'nghiencuu', 'xuong', 'phongthu',
    'taichinh', 'thienha', 'hamdoi', 'mophong', 'tinnhan', 'lienminh',
    'xephang', 'bangtin', 'chat', 'huongdan', 'taikhoan'
  ];
  ktra(JSON.stringify(dsMan) === JSON.stringify(MAN_MP_MONG_DOI),
    'registry multiplayer giữ đúng 17 destination và thứ tự IA (' + dsMan.length + ')');
  ktra(JSON.stringify(registryNav.workspaces) === JSON.stringify(['chi_huy', 'phat_trien', 'tac_chien', 'lien_minh', 'he_thong']), // lint-allow-line
    'workspace rail giữ đúng 5 nhóm và thứ tự');
  ktra(dsMan.indexOf('huongdan') >= 0, 'menu có mục Hướng Dẫn');
  ktra(dsMan.indexOf('mophong') >= 0, 'menu có mục Máy Tính Trận');
  var CHO_API = { thienha: '/api/he', xephang: '/api/xephang', lienminh: '/api/lm',
    bangtin: '/api/bangtin', chat: '/api/chat' };
  for (var j = 0; j < dsMan.length; j++) {
    var m = dsMan[j];
    var truoc = soLoi.length;
    await vaoMan(p1, m, CHO_API[m]);
    if (m === 'taichinh') ktra(await p1.evaluate('U.tabTC === "nganhang"'), 'Tài chính mặc định mở Ngân hàng');
    var nd = await chuNoiDung(p1);
    var manHT = await p1.evaluate('U.man');
    ktra(manHT === m, 'mục "' + m + '" đổi được màn');
    ktra(nd.length > 40, 'mục "' + m + '" vẽ ra nội dung (' + nd.length + ' ký tự)');
    ktra(soLoi.length === truoc, 'mục "' + m + '" không sinh lỗi JS' +
      (soLoi.length > truoc ? ': ' + soLoi[truoc].noi : ''));
  }
  await vaoMan(p1, 'chat', '/api/chat');
  await p1.fill('#chat-noi-chung', 'Mệnh lệnh đang soạn');
  await p1.evaluate(function () {
    var e = document.getElementById('chat-noi-chung');
    e.focus(); e.setSelectionRange(4, 9);
    U.ve();
  });
  var focusChat = await p1.evaluate(function () {
    var e = document.getElementById('chat-noi-chung');
    return { id: document.activeElement && document.activeElement.id, value: e && e.value,
      start: e && e.selectionStart, end: e && e.selectionEnd };
  });
  ktra(focusChat.id === 'chat-noi-chung' && focusChat.value === 'Mệnh lệnh đang soạn' &&
    focusChat.start === 4 && focusChat.end === 9,
    'full render cùng màn giữ focus, nội dung và selection của input text');
  await chup(p1, 'man-cuoi');

  /* ---------- 4. thao tác thật: xây, bán, xem thiên hà ---------- */
  await vaoMan(p1, 'congtrinh');
  ktra(await p1.isVisible('[data-act="xay"][data-id="metalMine"]'), 'màn Công Trình có nút xây Mỏ Kim Loại');
  ktra(await p1.isVisible('[data-act="xay"][data-id="city"]'), 'màn Công Trình có Thành Phố mở sức chứa dân cư');
  ktra(await p1.isVisible('#ct-sl-metalMine'), 'công trình có ô nhập số lượng lô');
  await p1.fill('#ct-sl-metalMine', '50000');
  ktra((await p1.locator('#ct-du-metalMine').innerText()).includes('Thiếu:') &&
    await p1.evaluate(() => !ST.planets[0].qB.length), 'Dự toán báo thiếu mà không tự xếp xây');
  await p1.fill('#ct-sl-metalMine', '5');
  await p1.evaluate(function () {
    var e = document.getElementById('ct-sl-metalMine');
    e.focus();
    U.ve();
  });
  var focusXay = await p1.evaluate(function () {
    var e = document.getElementById('ct-sl-metalMine');
    return { id: document.activeElement && document.activeElement.id, value: e && e.value };
  });
  ktra(focusXay.id === 'ct-sl-metalMine' && focusXay.value === '5',
    'full render cùng màn giữ focus và giá trị của input number');
  await p1.waitForFunction(function () {
    return (document.querySelector('[data-act="xay"][data-id="metalMine"]') || {}).textContent.indexOf('×5') >= 0;
  });
  await nhan(p1, '[data-act="xay"][data-id="metalMine"]', '/api/lam');
  var qB = await p1.evaluate('({len:window.ST.planets[0].qB.length,n:window.ST.planets[0].qB[0].n})');
  ktra(qB.len === 1 && qB.n === 5,
    'lệnh xây lô ×5 đi tới máy chủ với schema quantity (qB=' + qB.len + ', n=' + qB.n + ')');
  await chup(p1, 'congtrinh');

  await vaoMan(p1, 'tongquan');
  var ndTQ = await chuNoiDung(p1);
  ktra(/Mỏ Kim Loại/.test(ndTQ) && /\+5/.test(ndTQ), 'màn Tổng Quan hiện Mỏ Kim Loại và đúng số lượng +5');
  ktra(await p1.isVisible('[data-act="huyxay"]'), 'hàng đợi có nút Huỷ');
  ktra(await p1.locator('#muc-tieu progress').count() === 4 &&
    await p1.locator('#muc-tieu progress[aria-label="Vành đai thuộc địa"]').evaluate(el => el.value === 1),
    'Bốn mục tiêu tính theo trạng thái hiện tại');
  await nhan(p1, '[data-act="diem-danh"]', '/api/lam');
  ktra(await p1.evaluate(() => ST.diemDanh.chuoi === 1 && !document.querySelector('[data-act="diem-danh"]')),
    'Điểm danh thật qua máy chủ');

  await vaoMan(p1, 'tainguyen');
  ktra(await p1.getByRole('heading', { name: 'Dự báo kho sau 6 giờ' }).isVisible(),
    'Tài Nguyên hiển thị dự báo kho một chu kỳ');
  ktra(await p1.isHidden('#cho-metal') &&
    await p1.isVisible('#noidung [data-act="man"][data-man="taichinh"]'),
    'màn Tài Nguyên đã bỏ chợ cũ và có CTA tới Ngân Hàng & Thị Trường');
  await p1.click('#noidung [data-act="man"][data-man="taichinh"]');
  await p1.waitForFunction(function () { return U.man === 'taichinh'; });
  ktra((await chuNoiDung(p1)).includes('Thu chi toàn đế quốc'), 'Ngân hàng có dự báo thu chi');
  await p1.click('#thu-chi-ngay > summary');
  ktra((await p1.locator('#thu-chi-ngay li').first().innerText()).includes('Hôm nay') &&
    await p1.evaluate(() => ST.thuChiNgay[0].thu >= 20), 'Báo cáo gồm thưởng điểm danh');
  ktra(await p1.evaluate('U.tabTC === "nganhang"'),
    'mở Tài chính ở tab Ngân hàng không gửi loại chợ không hợp lệ');
  await nhan(p1, '[data-act="tab-tc"][data-tab="tudo"]', '/api/cho?loai=tudo');
  ktra(await p1.evaluate('U.tabTC === "tudo" && MP.cho && MP.cho.loai === "tudo"'),
    'tab Thị Trường Tự Do nạp đúng dataset multiplayer');
  await nhan(p1, '[data-act="tab-tc"][data-tab="sieuthi"]', '/api/cho?loai=sieuthi');
  ktra(await p1.evaluate('U.tabTC === "sieuthi" && MP.cho && MP.cho.loai === "sieuthi"'),
    'tab Siêu Thị nạp lại đúng dataset multiplayer');
  ktra(await p1.isVisible('#ban-metal'), 'màn Ngân Hàng & Thị Trường có form đăng bán Siêu Thị');

  /* Tạo một global choId trước bằng người 2 để id local của người 1 chắc chắn
     lệch choId; như vậy nút Huỷ phải dùng đúng id toàn cục của server. */
  await vaoMan(p2, 'taichinh');
  await nhan(p2, '[data-act="tab-tc"][data-tab="sieuthi"]', '/api/cho?loai=sieuthi');
  await p2.fill('#ban-crystal', '1');
  var donDemTraVe = p2.waitForResponse(function (r) {
    return r.request().method() === 'POST' && /\/api\/cho$/.test(r.url());
  }, { timeout: 20000 });
  await p2.click('[data-act="dang-ban"][data-loai="sieuthi"]');
  await donDemTraVe;
  await p2.waitForFunction(function () {
    return window.ST.choDon.some(function (d) { return d.res === 'crystal' && d.soConLai === 1; });
  });

  var metal0 = await p1.evaluate('window.ST.planets[0].res.metal');
  await p1.fill('#ban-metal', '900');
  var dangBanTraVe = p1.waitForResponse(function (r) {
    return r.request().method() === 'POST' && /\/api\/cho$/.test(r.url());
  }, { timeout: 20000 });
  await p1.click('[data-act="dang-ban"][data-loai="sieuthi"]');
  await dangBanTraVe;
  await p1.waitForFunction(function () {
    return window.ST.choDon.some(function (d) {
      return d.res === 'metal' && d.loai === 'sieuthi' && d.soConLai === 900;
    });
  });
  await p1.waitForFunction(function () {
    var b = document.querySelector('#noidung [data-act="huy-don"]');
    var tr = b && b.closest('tr');
    return !!(tr && /Kim Loại/.test(tr.textContent) && /900/.test(tr.textContent));
  });
  ktra(await p1.isVisible('#noidung [data-act="huy-don"]'),
    'đơn vừa đăng render thành hàng Kim Loại ×900 với nút Huỷ');
  var idDonP1 = await p1.evaluate(function () {
    var d = window.ST.choDon.filter(function (x) { return x.res === 'metal' && x.loai === 'sieuthi'; })[0];
    var b = document.querySelector('#noidung [data-act="huy-don"]');
    return { id: d && d.id, choId: d && d.choId, renderId: b && b.getAttribute('data-id') };
  });
  ktra(idDonP1.id !== idDonP1.choId && idDonP1.renderId === String(idDonP1.choId),
    'nút Huỷ render global choId khi local id lệch (' + idDonP1.id + ' ≠ ' + idDonP1.choId + ')');
  var nk = await p1.evaluate('window.ST.nk.map(function(x){return x.s;}).join(" | ")');
  ktra(/Đăng bán .*Kim Loại/.test(nk), 'đăng bán tài nguyên xong, nhật ký ghi lại giao dịch');
  var metal1 = await p1.evaluate('window.ST.planets[0].res.metal');
  ktra(metal1 < metal0, 'state authoritative trừ tài nguyên ngay sau POST chợ (' +
    Math.round(metal0) + ' → ' + Math.round(metal1) + ')');
  await nhan(p2, '[data-act="tab-tc"][data-tab="sieuthi"]', '/api/cho?loai=sieuthi');
  ktra((await p2.locator('#gia-khop').textContent()).includes('Chưa có giao dịch'), 'Đăng bán chưa tạo giá');
  await p2.click('#cung-cau > summary');
  ktra(await p2.locator('#cung-metal strong').innerText() === '900' &&
    !await p2.locator('#cung-metal svg[role="img"]').count(), '900 đơn vị đang bán chưa tạo lượng mua');
  await p2.fill('#mua-' + idDonP1.choId, '10');
  await nhan(p2, '[data-act="mua-don"][data-id="' + idDonP1.choId + '"]', '/api/cho/mua');
  await p2.locator('#gia-khop svg rect').waitFor({ state: 'attached' });
  ktra(await p2.locator('#cung-metal strong').innerText() === '890' &&
    await p2.locator('#cung-metal svg[role="img"]').count() === 2 &&
    (await p2.innerText('#cung-metal')).includes('10 đơn vị đã khớp') &&
    (await p2.innerText('#cung-metal')).includes('1 lượt khớp'), 'Tồn chợ, lượng và số lượt khớp sau mua');
  await chup(p2, 'cung-cau');
  await p2.click('#gia-khop > summary');
  await p2.click('#gia-metal summary');
  ktra((await p2.locator('#gia-metal li').innerText()).includes('1 GL · 10 đơn vị') &&
    await p2.locator('#gia-khop svg rect').count() === 1, 'Biểu đồ và số liệu cập nhật sau khi mua');
  await nhan(p1, '#noidung [data-act="huy-don"]', '/api/cho/huy');
  var sauHuy = await p1.evaluate(function () {
    return { conDon: window.ST.choDon.some(function (d) { return d.res === 'metal'; }),
      metal: window.ST.planets[0].res.metal };
  });
  ktra(!sauHuy.conDon && sauHuy.metal > metal1,
    'Huỷ bằng global choId xoá đúng đơn và hoàn tài nguyên vào kho');
  await chup(p1, 'taichinh');

  await vaoMan(p1, 'thienha', '/api/he');
  var n15 = await soHang(p1);
  ktra(n15 === 16, 'bảng thiên hà hiện 15 ô hành tinh + 1 ô không gian sâu (' + n15 + ')');
  var nhaCuaToi = await p1.locator('#noidung table tr.toi td').evaluateAll(function (ts) {
    return ts.map(function (t) { return t.textContent; });
  });
  ktra(nhaCuaToi.length > 0 && /\(ta\)/.test(nhaCuaToi.join(' ')), 'hàng hành tinh của chính ta được đánh dấu "(ta)"');
  await chup(p1, 'thienha');

  /* ---------- 5. nhiều người: người 2 thấy người 1 trên bản đồ ---------- */
  await vaoMan(p2, 'thienha', '/api/he');
  var daDi = await diTuiHe(p2, nha1.g, nha1.h);
  log(daDi ? 'người 2 điều hướng tới hệ [' + nha1.g + ':' + nha1.h + ']' : 'hai người ở cùng hệ, không cần điều hướng');
  var gal = await p2.evaluate('[U.gal.g, U.gal.h]');
  ktra(gal[0] === nha1.g && gal[1] === nha1.h, 'bản đồ của người 2 đang ở hệ của người 1');
  ktra((await soHang(p2)) === 16, 'bảng thiên hà của người 2 cũng đủ 16 dòng');

  var hangNguoi = await p2.locator('#noidung table tr.nguoi').evaluateAll(function (rs) {
    return rs.map(function (r) {
      return {
        o: (r.querySelector('td') || {}).textContent,
        cam: (r.querySelector('td.cam') || {}).textContent || '',
        danh: !!r.querySelector('[data-act="nv"][data-m="attack"]'),
        tham: !!r.querySelector('[data-act="nv"][data-m="spy"]'),
        tuyen: !!r.querySelector('[data-act="tuyen-chien"]')
      };
    });
  });
  ktra(hangNguoi.length >= 1, 'người 2 thấy ít nhất một hành tinh loại "nguoi" trong hệ này');
  var cua1 = hangNguoi.filter(function (r) { return r.cam.indexOf('Quốc Bình') >= 0; })[0];
  ktra(!!cua1, 'người 2 thấy đúng dòng của người 1 với tên chỉ huy màu cam');
  if (cua1) {
    ktra(
      String(cua1.o).trim() === String(nha1.p),
      'dòng đó nằm đúng ô ' + nha1.p + ' (thấy ' + String(cua1.o).trim() + ')'
    );
    ktra(!cua1.danh && cua1.tham && cua1.tuyen,
      'chưa tuyên chiến: chỉ có Do thám + Tuyên chiến, chưa lộ nút Tấn công');
  }
  var loaiTuServer = await p2.evaluate(
    'MP.he.o.filter(function(o){return o.loai==="nguoi" && o.ten==="Quốc Bình";}).length');
  ktra(loaiTuServer === 1, 'máy chủ trả về loai="nguoi" cho hành tinh của người 1');

  /* Luật gốc yêu cầu chờ đúng 24 giờ. Đi qua đủ modal + API, kiểm countdown,
     rồi chỉ backdate dữ liệu thử nghiệm để không phải ngủ một ngày thật. */
  var nutTuyen = '[data-act="tuyen-chien"][data-ten="Quốc Bình"]';
  ktra(await p2.isVisible(nutTuyen), 'người 2 có thể mở xác nhận tuyên chiến với đúng chỉ huy');
  await p2.click(nutTuyen);
  var ndHopChien = await p2.locator('#ht-noi').evaluate(function (e) { return e.textContent; });
  ktra(/đúng 24 giờ/i.test(ndHopChien) && /Quốc Bình/.test(ndHopChien),
    'modal nói rõ mục tiêu và thời gian chờ đúng 24 giờ');
  await nhan(p2, '#ht-noi [data-act="tuyen-chien-ok"]', '/api/tuyenchien');
  await p2.waitForFunction(function () {
    var rs = Array.from(document.querySelectorAll('#noidung tr.nguoi'));
    var r = rs.filter(function (x) { return x.textContent.indexOf('Quốc Bình') >= 0; })[0];
    return r && /Được đánh sau/.test(r.textContent) && !r.querySelector('[data-act="nv"][data-m="attack"]');
  }, null, { timeout: 20000 });
  ktra((await chuNoiDung(p2)).indexOf('Được đánh sau') >= 0,
    'sau khi tuyên, bản đồ hiện countdown và vẫn chặn Tấn công');

  await vaoMan(p1, 'lienminh', '/api/lm');
  var ndChienDen = await chuNoiDung(p1);
  ktra(/Bên tuyên chiến với ta/.test(ndChienDen) && /Lê Vũ/.test(ndChienDen) && /Còn/.test(ndChienDen),
    'mục Liên Minh của bên bị tuyên hiện lệnh đến và countdown');

  var dbUI = new DatabaseSync(DB);
  dbUI.prepare(`UPDATE chien SET khi=?
                WHERE tkA=(SELECT id FROM tk WHERE hienthi=?)
                  AND tkD=(SELECT id FROM tk WHERE hienthi=?)`)
    .run(Math.floor(Date.now() / 1000) - 86401, 'Lê Vũ', 'Quốc Bình');
  dbUI.close();
  var choHeHieuLuc = p2.waitForResponse(function (r) { return r.url().indexOf('/api/he') >= 0; }, { timeout: 20000 });
  await p2.evaluate('APP.taiHe(U.gal.g,U.gal.h)');
  await choHeHieuLuc;
  await p2.waitForFunction(function () {
    var rs = Array.from(document.querySelectorAll('#noidung tr.nguoi'));
    var r = rs.filter(function (x) { return x.textContent.indexOf('Quốc Bình') >= 0; })[0];
    return !!(r && r.querySelector('[data-act="nv"][data-m="attack"]'));
  }, null, { timeout: 20000 });
  var danhQuocBinh = await p2.locator('#noidung tr.nguoi').evaluateAll(function (rs) {
    var r = rs.filter(function (x) { return x.textContent.indexOf('Quốc Bình') >= 0; })[0];
    return !!(r && r.querySelector('[data-act="nv"][data-m="attack"]'));
  });
  ktra(danhQuocBinh,
    'qua mốc 24 giờ: bản đồ đổi sang nút Tấn công');
  await chup(p2, 'thienha-nguoi2');

  /* ---------- 6. liên minh ---------- */
  await vaoMan(p1, 'lienminh', '/api/lm');
  ktra(await p1.isVisible('#lm-tag'), 'màn Liên Minh có ô lập liên minh mới');
  /* thẻ/tên KHÔNG nằm trong danh sách liên minh NPC (js/galaxy.js) — để chắc chắn
     đây là liên minh do người chơi lập ra, không phải tên có sẵn */
  await p1.fill('#lm-tag', 'DNV');
  await p1.fill('#lm-ten', 'Đại Nam Vệ');
  await p1.evaluate(() => U.ve());
  ktra(await p1.inputValue('#lm-tag') === 'DNV' && await p1.inputValue('#lm-ten') === 'Đại Nam Vệ',
    'Đồng bộ giữa lúc lập liên minh không làm mất thẻ hoặc tên');
  var taoLM = await nhan(p1, '[data-act="lm-tao"]', '/api/lmtao');
  if (!taoLM.ok()) throw new Error('Lập liên minh: ' + taoLM.status() + ' ' + (await taoLM.json()).loi);
  await p1.waitForSelector('#lm-tag', { state: 'hidden' });
  var TEN_LM = '[DNV] Đại Nam Vệ';
  var ndLM1 = await chuNoiDung(p1);
  ktra(ndLM1.indexOf(TEN_LM) >= 0, 'người 1 lập được liên minh và giao diện hiện tên liên minh');
  var tv1 = await p1.locator('#noidung table tr').evaluateAll(function (rs) {
    return rs.filter(function (r) { return /\(ta\)/.test(r.textContent); }).length;
  });
  ktra(tv1 >= 1, 'bảng thành viên hiện chính ta');
  await chup(p1, 'lienminh1');
  const gioiThieu = 'Tuyển chỉ huy <b>Việt</b> & đồng đội';
  const noiBo = 'Họp lúc 20:00\n' + 'A'.repeat(160);
  await p1.click('[data-act="cd-mo"][data-loai="hoSo"]');
  await p1.fill('#cd-mo-ta', gioiThieu);
  await p1.selectOption('#cd-tuyen', 'moi');
  await guiCongDong(p1);
  await p1.click('[data-act="cd-mo"][data-loai="dang"]');
  await p1.fill('#cd-noi', noiBo);
  await p1.evaluate(() => U.ve());
  ktra(await p1.inputValue('#cd-noi') === noiBo, 'Giữ nội dung thông báo khi đồng bộ');
  await guiCongDong(p1);
  await p1.click('#lm-tin [data-loai="ghim"]');
  await guiCongDong(p1);
  ktra((await p1.innerText('#lm-tin')).includes('Đã ghim'), 'Chủ ghim tin lên đầu bảng nội bộ');

  await vaoMan(p2, 'lienminh', '/api/lm');
  var nutVao = '[data-act="lm-vao"][data-ten="' + TEN_LM + '"]';
  ktra(await p2.isDisabled(nutVao) && (await p2.innerText('#lm-danh-ba')).includes(gioiThieu) &&
    !await p2.locator('#lm-noi-bo').count(), 'Hồ sơ chỉ mời không nhận đơn, hiển thị nguyên văn, không lộ tin');
  await p1.click('[data-act="cd-mo"][data-loai="hoSo"]');
  await p1.selectOption('#cd-tuyen', 'mo');
  await guiCongDong(p1);
  await p2.evaluate(() => APP.hienLai());
  await p2.waitForSelector('#lm-danh-ba button:enabled');
  ktra(await p2.isVisible(nutVao), 'người 2 thấy liên minh mới trong danh sách kèm nút "Xin vào"');
  await nhan(p2, nutVao, '/api/lmxin');
  var lmCua2TruocDuyet = await p2.evaluate('window.ST.lm ? window.ST.lm.ten : null');
  ktra(lmCua2TruocDuyet === null, 'gửi đơn chưa tự ý cho người 2 vào liên minh');
  ktra(await p2.isDisabled(nutVao), 'nút đổi thành trạng thái đã gửi đơn');

  await vaoMan(p1, 'lienminh', '/api/lm');
  /* ID tài khoản không cần đoán: lấy trực tiếp từ data-tk của hàng đơn xin. */
  var nutDuyet = await p1.$('[data-act="lm-duyet"]');
  ktra(!!nutDuyet, 'chủ liên minh thấy đơn xin của người 2');
  var ndDon = await chuNoiDung(p1);
  ktra(/Lê Vũ/.test(ndDon), 'đơn xin ghi đúng tên người nộp');
  if (nutDuyet) await nhan(p1, '[data-act="lm-duyet"]', '/api/lmduyet');

  /* Client người xin tự nhận membership qua nhịp đồng bộ 8 giây. */
  await p2.waitForFunction(
    ten => window.ST && window.ST.lm && window.ST.lm.ten === ten,
    TEN_LM,
    { timeout: 15000 }
  );
  var lmCua2 = await p2.evaluate('window.ST.lm ? window.ST.lm.ten : null');
  ktra(lmCua2 === TEN_LM, 'người 2 vào liên minh sau khi chủ duyệt (' + lmCua2 + ')');
  await p2.waitForFunction(function (tenLM) {
    return window.U && U.man === 'lienminh' && !document.querySelector('#lm-tag') &&
      (document.querySelector('#noidung') || {}).textContent.indexOf(tenLM) >= 0;
  }, TEN_LM, { timeout: 15000 });
  ktra(await p2.isHidden('#lm-tag'), 'màn Liên Minh đang mở tự đổi khỏi trạng thái chờ sau khi được duyệt');

  /* dữ liệu thành viên cũng được nhịp nền lấy lại từ máy chủ */
  await p2.waitForSelector('#noidung [data-act="chuyen-galana"][data-ten="Quốc Bình"]', { timeout: 15000 });
  ktra((await p2.innerText('#lm-tin')).includes(noiBo) && await p2.isHidden('[data-act="cd-mo"]'),
    'Thành viên chỉ đọc tin ghim, không có nút quản trị');
  await p2.click('#lm-bien-dong summary');
  ktra((await p2.innerText('#lm-bien-dong')).includes('2 lượt gia nhập'), 'Sổ lịch sử ghi hai lượt vào');
  var tv2 = await p2.locator('#noidung table tr').evaluateAll(function (rs) {
    return rs.filter(function (r) { return r.querySelector('td'); }).map(function (r) { return r.textContent; });
  });
  var chuoiTV = tv2.join(' | ');
  ktra(/Quốc Bình/.test(chuoiTV) && /Lê Vũ/.test(chuoiTV),
    'bảng thành viên của người 2 hiện cả hai người (' + tv2.length + ' hàng)');
  await p2.click('[data-act="quy-mo"][data-loai="gop"]');
  await p2.fill('#quy-so-tien', '1000');
  await nhan(p2, '[data-act="quy-xac-nhan"]', '/api/lmquy');
  ktra(await p2.innerText('#quy-du') === '1.000 GL' && await p2.isHidden('[data-loai="chi"]') &&
    (await p2.innerText('#quy-lm')).includes('Nhiệm vụ tuần · 1/3'), 'Thành viên góp quỹ và đạt mốc tuần');
  await vaoMan(p1, 'lienminh', '/api/lm');
  await p1.click('[data-act="quy-mo"][data-loai="chi"]');
  await p1.selectOption('#quy-nhan', { label: 'Lê Vũ' });
  await p1.fill('#quy-so-tien', '100');
  await nhan(p1, '[data-act="quy-xac-nhan"]', '/api/lmquy');
  await p1.click('#quy-so > summary');
  ktra(await p1.innerText('#quy-du') === '900 GL' && await p1.locator('#quy-so li').count() === 2 &&
    (await p1.innerText('#quy-so')).includes('Quốc Bình → Lê Vũ'), 'Chủ cấp hỗ trợ và xem sổ quỹ');
  await kiemTraKhoLM(p1, p2);
  await p1.setViewportSize({ width: 320, height: 800 });
  ktra(await p1.locator('#quy-lm').evaluate(el => el.scrollWidth <= el.clientWidth + 1 &&
    el.getBoundingClientRect().right <= innerWidth + 1), 'Quỹ liên minh vừa màn hình 320px');
  await p1.setViewportSize({ width: 1400, height: 950 });
  await vaoMan(p1, 'xephang', '/api/xephang');
  await nhan(p1, '[data-act="xh-loai"][data-loai="lm"]', '/api/xephang?loai=lm');
  ktra((await p1.innerText('.hang-lm')).includes('Đại Nam Vệ (ta)') &&
    (await p1.innerText('.hang-lm')).includes('2 thành viên'), 'Xếp hạng liên minh theo tổng điểm');

  /* Giữ Chỗ đi trọn journey qua UI: nút đồng minh → preview dùng helper
     chung → inbound thân thiện → đóng quân thật → gọi về. */
  suaStateUI('Lê Vũ', function (st) {
    var p = st.planets[0];
    p.ships.fighterL = 10; p.res.deut = 1000000;
    st.baoTri.nextAt = st.now + 1e9; st.nextRaid = st.now + 1e9;
  });
  var taiTau2 = p2.waitForResponse(function (r) { return r.url().indexOf('/api/state') >= 0; }, { timeout: 20000 });
  await p2.evaluate('APP.hienLai()'); await taiTau2;
  await p2.waitForFunction(() => window.ST && ST.planets[0].ships.fighterL === 10, null, { timeout: 20000 });
  await vaoMan(p2, 'thienha', '/api/he');
  await diTuiHe(p2, nha1.g, nha1.h);
  var nutDongQuan = p2.locator('#noidung tr.nguoi', { hasText: 'Quốc Bình' }).locator('[data-act="nv"][data-m="hold"]');
  ktra(await nutDongQuan.isVisible(), 'bản đồ đồng minh có nút Đóng quân thật');
  await nutDongQuan.click();
  await p2.waitForSelector('#f-giu', { state: 'visible', timeout: 20000 });
  await p2.fill('#ft-fighterL', '10');
  await p2.fill('#f-giu', '18');
  var xemThieuNL = await chuNoiDung(p2);
  ktra(/NL kỳ quỹ đạo đầu/.test(xemThieuNL) && /NL giữ đủ 18 giờ/.test(xemThieuNL) &&
    /Chưa đủ kỳ đầu/.test(xemThieuNL),
    'form preview cùng lúc hiện phí đoạn đầu, tổng kế hoạch và cảnh báo thiếu cargo');
  var tongNLGiuUI = await p2.evaluate('G.nhienLieuGiuTong(ST,{fighterL:10},18*3600)');
  await p2.fill('#fc-deut', String(tongNLGiuUI));
  ktra(/Đủ theo kế hoạch hiện tại/.test(await chuNoiDung(p2)),
    'nạp đủ cargo làm preview chuyển sang trạng thái đủ toàn kế hoạch');
  await nhan(p2, '[data-act="gui"]', '/api/lam');
  ktra(await p2.evaluate('ST.fleets.length === 1 && ST.fleets[0].mission === "hold" && ST.fleets[0].pha === "di"'),
    'phát lệnh Giữ Chỗ qua UI tạo fleet outbound authoritative');
  ktra(/đang bay tới/.test(await chuNoiDung(p2)) && await p2.isVisible('[data-act="goive"]'),
    'chủ thấy hold outbound và có thể gọi về ngay');

  var taiInbound1 = p1.waitForResponse(function (r) { return r.url().indexOf('/api/state') >= 0; }, { timeout: 20000 });
  await p1.evaluate('APP.hienLai()'); await taiInbound1;
  await p1.waitForFunction(function () {
    return window.ST && Array.isArray(ST.pvpToi) && ST.pvpToi.some(function (x) { return x.nv === 'hold'; });
  }, null, { timeout: 20000 });
  await vaoMan(p1, 'hamdoi');
  var thayInboundUI = await p1.waitForFunction(function () {
    var n = document.querySelector('#noidung'), s = n ? n.textContent : '';
    return window.U && U.man === 'hamdoi' && window.ST && Array.isArray(ST.pvpToi) &&
      ST.pvpToi.some(function (x) { return x.nv === 'hold'; }) &&
      s.indexOf('Giữ Chỗ') >= 0 && s.indexOf('Hạm đội đang bay tới') >= 0;
  }, null, { timeout: 12000 }).then(function () { return true; }, function () { return false; });
  var cdInboundUI = thayInboundUI ? null : await p1.evaluate(function () {
    return { man: window.U && U.man, pvpToi: window.ST && ST.pvpToi,
      noi: ((document.querySelector('#noidung') || {}).textContent || '').slice(0, 500) };
  });
  ktra(thayInboundUI, 'host thấy đoàn hold đang tới như lực lượng thân thiện, không giả làm tấn công' +
    (cdInboundUI ? ' ' + JSON.stringify(cdInboundUI) : ''));

  suaStateUI('Lê Vũ', function (st) {
    st.lastTick = st.now - 5;
    st.fleets.forEach(function (f) { if (f.mission === 'hold' && f.pha === 'di') f.den_t = st.now - 2; });
  });
  var taiDen2 = p2.waitForResponse(function (r) { return r.url().indexOf('/api/state') >= 0; }, { timeout: 20000 });
  await p2.evaluate('APP.hienLai()'); await taiDen2;
  await p2.waitForFunction(() => ST.fleets[0] && ST.fleets[0].pha === 'giu', null, { timeout: 20000 });
  await vaoMan(p2, 'hamdoi');
  ktra(/đang đóng quân quỹ đạo/.test(await chuNoiDung(p2)) &&
    /Rời quỹ đạo/.test(await chuNoiDung(p2)) && /Tiếp NL/.test(await chuNoiDung(p2)) &&
    await p2.isVisible('[data-act="goive"]'),
    'chủ thấy trạng thái đóng quân, mốc hết hạn/tiếp nhiên liệu và nút Gọi Về');
  var taiGiu1 = p1.waitForResponse(function (r) { return r.url().indexOf('/api/state') >= 0; }, { timeout: 20000 });
  await p1.evaluate('APP.hienLai()'); await taiGiu1;
  await p1.waitForFunction(() => window.ST && ST.pvpGiu && ST.pvpGiu.length === 1, null, { timeout: 20000 });
  await vaoMan(p1, 'hamdoi');
  var thayGiuUI = await p1.waitForFunction(function () {
    var n = document.querySelector('#noidung'), s = n ? n.textContent : '';
    return window.U && U.man === 'hamdoi' && window.ST && Array.isArray(ST.pvpGiu) && ST.pvpGiu.length === 1 &&
      s.indexOf('Hạm đội đồng minh đóng quân quỹ đạo') >= 0 && s.indexOf('Lê Vũ') >= 0 &&
      s.indexOf('Máy Bay Chiến Đấu') >= 0;
  }, null, { timeout: 12000 }).then(function () { return true; }, function () { return false; });
  var cdGiuUI = thayGiuUI ? null : await p1.evaluate(function () {
    return { man: window.U && U.man, pvpGiu: window.ST && ST.pvpGiu,
      noi: ((document.querySelector('#noidung') || {}).textContent || '').slice(0, 500) };
  });
  ktra(thayGiuUI, 'host thấy đúng chủ và đội hình đồng minh đã đóng quân' +
    (cdGiuUI ? ' ' + JSON.stringify(cdGiuUI) : ''));
  await nhan(p2, '[data-act="goive"]', '/api/lam');
  ktra(await p2.evaluate('ST.fleets[0] && ST.fleets[0].pha === "ve"'),
    'Gọi Về từ UI chuyển stationed fleet sang pha ve');
  var taiRoi1 = p1.waitForResponse(function (r) { return r.url().indexOf('/api/state') >= 0; }, { timeout: 20000 });
  await p1.evaluate('APP.hienLai()'); await taiRoi1;
  ktra(await p1.evaluate('Array.isArray(ST.pvpGiu) && ST.pvpGiu.length === 0'),
    'host mất projection garrison ngay khi chủ gọi fleet về');

  /* Chuyển Galana phải có hành động thật trong UI và cập nhật nguyên tử hai
     đế quốc. Người nhận nhận state mới qua nhịp đồng bộ nền. */
  await vaoMan(p1, 'lienminh', '/api/lm');
  var nutGalana = '[data-act="chuyen-galana"][data-ten="Lê Vũ"]';
  ktra(await p1.isVisible(nutGalana), 'chủ liên minh thấy nút Chuyển Galana cho đồng minh');
  /* Khoá thuế ở 0 trong riêng phép đo này: từ v5 thuế chạy liên tục nên nếu
     giữ mức thuế gameplay, số dư hai phía có thể đổi giữa hai lần đọc UI. */
  await Promise.all([p1, p2].map(function (page) {
    return page.evaluate(function () {
      return new Promise(function (resolve) {
        APP.lam('doithue', { pi: 0, thue: 0 }, function () { resolve(); });
      });
    });
  }));
  var galChoA0 = await p1.evaluate('window.ST.galana');
  var galChoB0 = await p2.evaluate('window.ST.galana');
  await p1.click(nutGalana);
  await p1.fill('#galana-so', '123');
  await nhan(p1, '#ht-noi [data-act="chuyen-galana-ok"]', '/api/chuyengalana');
  var galChoA1 = await p1.evaluate('window.ST.galana');
  ktra(galChoA1 === galChoA0 - 123, 'người gửi bị trừ đúng 123 Galana');
  await p2.waitForFunction(function (truoc) { return window.ST && window.ST.galana === truoc + 123; }, galChoB0,
    { timeout: 18000 });
  ktra((await p2.evaluate('window.ST.galana')) === galChoB0 + 123,
    'người nhận được cộng đúng 123 Galana qua đồng bộ');
  await chup(p2, 'lienminh2');

  /* Một thành viên thường không được thấy nút tuyên chiến thay cho chủ LM. */
  var ctxNgoai = await browser.newContext({ viewport: { width: 1100, height: 800 }, locale: 'vi-VN' });
  await onDinhFontNgoai(ctxNgoai);
  var pNgoai = await moTrang(ctxNgoai, 'người ngoài');
  var dkNgoai = await dangKy(pNgoai, 'trinhnghiem', 'Trinh Nghiệm', 'matkhau789');
  var nhaNgoai = dkNgoai.nha || await pNgoai.evaluate('window.ST.planets[0].c');
  await vaoMan(p2, 'thienha', '/api/he');
  await diTuiHe(p2, nhaNgoai.g, nhaNgoai.h);
  await p2.waitForFunction(function () {
    var n = document.querySelector('#noidung');
    return n && n.textContent.indexOf('Trinh Nghiệm') >= 0;
  }, null, { timeout: 20000 });
  var dongNgoai = await p2.locator('#noidung tr.nguoi').evaluateAll(function (rs) {
    var r = rs.filter(function (x) { return x.textContent.indexOf('Trinh Nghiệm') >= 0; })[0];
    return r ? { chu: r.textContent, tuyen: !!r.querySelector('[data-act="tuyen-chien"]') } : null;
  });
  ktra(!!dongNgoai && !dongNgoai.tuyen && /Chủ liên minh mới được tuyên chiến/.test(dongNgoai.chu),
    'thành viên thường chỉ thấy giải thích, không thấy nút tuyên chiến');
  await p2.click('[data-act="hd-mo"][data-ten="Trinh Nghiệm"]');
  await p2.fill('#hd-so', '12');
  await p2.fill('#hd-gia', '2');
  await nhan(p2, '[data-act="hd-gui"]', '/api/hopdong');
  await p2.waitForSelector('#hop-dong');
  ktra((await p2.innerText('#hop-dong')).includes('Trinh Nghiệm'), 'Đã gửi hợp đồng cho đúng chỉ huy');
  await nhan(p2, '#hop-dong [data-act="hd-doi-tac"]', '/api/hopdong');
  await p2.waitForSelector('#doi-tac');
  await pNgoai.evaluate(() => APP.hienLai());
  await pNgoai.waitForSelector('button[data-viec="hopdong"]');
  ktra(await pNgoai.locator('button[data-viec="hopdong"]').count() === 1, 'Một lời nhắc cho hợp đồng đến');
  await nhan(pNgoai, 'button[data-viec="hopdong"]', '/api/hopdong');
  ktra(await pNgoai.evaluate(() => U.tabTC === 'hopdong' && !MP.hopDong.doiTac.length),
    'Mở đúng hợp đồng và không lộ danh sách đối tác của bên bán');
  await pNgoai.setViewportSize({ width: 320, height: 800 });
  ktra(await pNgoai.locator('#hop-dong').evaluate(el => el.scrollWidth <= el.clientWidth + 1 &&
    el.innerText.includes('24 GL')), 'Hợp đồng ở 320px hiển thị đủ giá');
  await pNgoai.click('[data-act="hd-tra-loi"][data-loai="ky"]');
  await nhan(pNgoai, '[data-act="hd-ky"]', '/api/hopdong');
  ktra(await pNgoai.evaluate(() => ST.planets[0].giaoHang.some(row => row.res === 'metal' && row.so === 12) &&
    ST.soGiaoDich[0].vi === -24), 'Ký hợp đồng trừ ví và tạo chuyến hàng');
  await pNgoai.click('#lich-su-hd > summary');
  ktra(await pNgoai.locator('#lich-su-hd').evaluate(el => el.innerText.includes('Đã ký') &&
    el.scrollWidth <= el.clientWidth + 1 && !ST.nhacHopTac.hopDong.length), 'Lịch sử vừa màn hình, hết nhắc khi ký');
  await chup(pNgoai, 'hop-dong-mobile');
  await p2.evaluate(() => APP.hienLai());
  await p2.click('#doi-tac [data-mau]');
  ktra(await p2.inputValue('#hd-so') === '12' && await p2.inputValue('#hd-gia') === '2' &&
    await p2.inputValue('#hd-res') === 'metal', 'Chào lại điền đúng mẫu mà chưa gửi');
  await nhan(p2, '[data-act="hd-gui"]', '/api/hopdong');
  await nhan(p2, '#hop-dong [data-loai="huy"]', '/api/hopdong');
  await p2.click('#lich-su-hd > summary');
  ktra((await p2.innerText('#lich-su-hd')).includes('Đã rút'), 'Rút hợp đồng mới vẫn giữ lịch sử');
  await p2.click('#doi-tac [data-mau]');
  await p2.selectOption('#hd-nhan', 'crystal');
  await p2.fill('#hd-gia', '5');
  await nhan(p2, '[data-act="hd-gui"]', '/api/hopdong');
  await pNgoai.evaluate(() => APP.hienLai());
  await pNgoai.waitForSelector('#hop-dong');
  ktra((await pNgoai.innerText('#hop-dong')).includes('Giao 5 Thạch Anh → Nhận 12 Kim Loại'),
    'Bên nhận xem chiều đổi đúng với kho của mình');
  await pNgoai.click('[data-act="hd-tra-loi"][data-loai="ky"]');
  await nhan(pNgoai, '[data-act="hd-ky"]', '/api/hopdong');
  await pNgoai.click('[data-tab="thuongmai"]');
  ktra(await pNgoai.locator('#so-thuong-mai').evaluate(el => el.scrollWidth <= el.clientWidth + 1 &&
    el.innerText.includes('Đổi 5 Thạch Anh lấy 12 Kim Loại') && ST.thuongMai.chi === 24 && ST.huyHieu.traoDoi),
  'Sổ giao thương 320px ghi đổi hàng riêng với giao dịch bằng GL');
  await p2.evaluate(() => APP.hienLai());
  await p2.waitForFunction(() => MP.hopDong.lichSu[0]?.resDoi === 'crystal');
  await p2.click('#doi-tac [data-mau]');
  ktra(await p2.inputValue('#hd-nhan') === 'crystal' && await p2.inputValue('#hd-gia') === '5',
    'Chào lại hợp đồng đổi hàng không chuyển nhầm sang GL');
  await p2.keyboard.press('Escape');
  await nhan(p2, '#doi-tac [data-loai="boDoiTac"]', '/api/hopdong');
  ktra(!await p2.locator('#doi-tac').count(), 'Bỏ lưu đối tác thành công');
  await pNgoai.setViewportSize({ width: 1100, height: 800 });
  await vaoMan(pNgoai, 'lienminh', '/api/lm');
  await pNgoai.fill('#lm-tag', 'BD');
  await pNgoai.fill('#lm-ten', 'Bắc Đẩu');
  await nhan(pNgoai, '[data-act="lm-tao"]', '/api/lmtao');
  await pNgoai.selectOption('#uoc-ben', { label: TEN_LM });
  await pNgoai.click('[data-act="uoc-mo"][data-loai="gui"]');
  await nhan(pNgoai, '[data-act="uoc-xac-nhan"]', '/api/hiepuoc');
  await vaoMan(p1, 'tongquan');
  await p1.evaluate(() => APP.hienLai());
  await nhan(p1, 'button[data-alert-key^="deNghi:"]', '/api/lm');
  await p1.click('[data-act="uoc-mo"][data-loai="ky"]');
  await nhan(p1, '[data-act="uoc-xac-nhan"]', '/api/hiepuoc');
  await p1.waitForFunction(() => MP.lm.hoSo.thanhTich.hiepUoc === 1);
  ktra(await p1.evaluate(() => !ST.nhacHopTac.deNghi.length), 'Đã ký đình chiến không còn nhắc');
  await p1.click('#nhat-ky-lm > summary');
  ktra((await p1.innerText('#nhat-ky-lm')).includes('Ký đình chiến 7 ngày với [BD] Bắc Đẩu') &&
    (await p1.innerText('#thanh-tich-lm')).includes('1.000 GL'), 'Hiệp ước và thành tích hiện trong hồ sơ');
  await vaoMan(p2, 'thienha', '/api/he');
  await diTuiHe(p2, nhaNgoai.g, nhaNgoai.h);
  ktra((await chuNoiDung(p2)).includes('Đình chiến'), 'Hiệp ước hiện trên bản đồ của thành viên');
  await ctxNgoai.close();

  /* ---------- 6b. phòng chat chung & liên minh ---------- */
  await vaoMan(p1, 'chat', '/api/chat');
  ktra(await p1.isVisible('#chat-noi-chung'), 'màn Chat có ô gửi vào kênh chung');
  var CHAT_CHUNG = 'Chào <b>toàn vũ trụ</b>!';
  await p1.fill('#chat-noi-chung', CHAT_CHUNG);
  await nhan(p1, '[data-act="chat-gui"][data-kenh="chung"]', '/api/chat');
  await p1.waitForFunction(function (noi) {
    return (document.querySelector('#chat-ds-chung') || {}).textContent.indexOf(noi) >= 0;
  }, CHAT_CHUNG, { timeout: 20000 });
  ktra(!(await p1.isDisabled('[data-act="chat-gui"][data-kenh="chung"]')),
    'nút Gửi được mở lại sau khi máy chủ nhận tin');
  ktra((await p1.$$('#chat-ds-chung .chat-noi b')).length === 0,
    'nội dung HTML trong chat được hiển thị như chữ, không chèn DOM');
  for (var chatThem = 1; chatThem <= 2; chatThem++) {
    await p1.fill('#chat-noi-chung', 'Tin dài ' + chatThem + ': ' + 'x'.repeat(270));
    await nhan(p1, '[data-act="chat-gui"][data-kenh="chung"]', '/api/chat');
  }

  await vaoMan(p2, 'chat', '/api/chat');
  var ndChat2 = await chuNoiDung(p2);
  ktra(ndChat2.indexOf(CHAT_CHUNG) >= 0 && /Quốc Bình/.test(ndChat2),
    'người 2 thấy tin kênh chung của người 1');
  var chatODay = await p2.locator('#chat-ds-chung').evaluate(function (e) {
    return e.scrollHeight > e.clientHeight && e.scrollHeight - e.scrollTop - e.clientHeight < 3;
  });
  ktra(chatODay, 'lần đầu mở phòng chat tự cuộn tới các tin mới nhất');
  ktra(await p2.evaluate(() => {
    const cu = document.getElementById('chat-ds-chung');
    cu.scrollTop = cu.scrollHeight;
    U.ve();
    const moi = document.getElementById('chat-ds-chung');
    return moi.scrollHeight - moi.scrollTop - moi.clientHeight < 3;
  }), 'Đồng bộ toàn màn giữ vị trí cuối kênh chat');
  ktra(await p2.evaluate(() => {
    const cu = document.getElementById('chat-ds-chung');
    cu.scrollTop = 1;
    U.ve();
    return document.getElementById('chat-ds-chung').scrollTop === 1;
  }), 'Đọc tin cũ không bị kéo xuống khi đồng bộ toàn màn');
  ktra(await p2.isVisible('#chat-noi-lienminh'), 'thành viên có ô chat riêng liên minh');
  var CHAT_LM = 'Tập kết hạm đội tại hệ 4.';
  await p2.fill('#chat-noi-lienminh', CHAT_LM);
  await nhan(p2, '[data-act="chat-gui"][data-kenh="lienminh"]', '/api/chat');
  await p2.waitForFunction(function (noi) {
    return (document.querySelector('#chat-ds-lienminh') || {}).textContent.indexOf(noi) >= 0;
  }, CHAT_LM, { timeout: 20000 });

  await vaoMan(p1, 'chat', '/api/chat');
  var ndChat1 = await chuNoiDung(p1);
  ktra(ndChat1.indexOf(CHAT_LM) >= 0 && /Lê Vũ/.test(ndChat1),
    'đồng minh thấy tin kênh riêng của nhau');
  await chup(p1, 'chat');

  /* Người 2 vẫn đứng ở Chat khi bị loại: nhịp đồng bộ phải đổi toàn bộ khung
     liên minh, không để lại ô nhập cũ chỉ chờ server trả 403. */
  await vaoMan(p1, 'lienminh', '/api/lm');
  var nutLoai2 = '[data-act="lm-duoi"][data-ten="Lê Vũ"]';
  ktra(await p1.isVisible(nutLoai2), 'chủ thấy nút loại thành viên trong Bộ Chỉ Huy');
  await p1.click(nutLoai2);
  await nhan(p1, '#ht-noi [data-act="lm-duoi-ok"]', '/api/lmduoi');
  await p2.waitForFunction(function () {
    return window.ST && !window.ST.lm && !document.querySelector('#chat-noi-lienminh');
  }, null, { timeout: 18000 });
  ktra(await p2.isHidden('#chat-noi-lienminh'), 'màn Chat tự bỏ ô liên minh ngay sau khi membership đổi');
  await vaoMan(p2, 'lienminh', '/api/lm');
  ktra(!await p2.locator('#lm-noi-bo').count() && !(await chuNoiDung(p2)).includes('Họp lúc 20:00'),
    'Người bị loại không thấy tin ghim cũ');
  await p1.click('[data-act="cd-mo"][data-loai="moi"]');
  await p1.fill('#cd-den', 'Lê Vũ');
  await guiCongDong(p1);
  await p2.evaluate(() => APP.hienLai());
  await p2.waitForSelector('#lm-loi-moi');
  ktra((await p1.innerText('#lm-da-moi')).includes('Lê Vũ') &&
    await p2.evaluate(() => ST.nhacHopTac.loiMoi.length === 1), 'Cả hai thấy lời mời đang chờ');
  await p2.setViewportSize({ width: 320, height: 800 });
  ktra(await p2.locator('#lm-danh-ba,#lm-loi-moi').evaluateAll(ds => ds.length === 2 && ds.every(el =>
    el.scrollWidth <= el.clientWidth + 1 && el.getBoundingClientRect().right <= innerWidth + 1)),
  'Hồ sơ công khai và lời mời vừa 320px');
  await p2.click('#lm-loi-moi [data-loai="nhan"]');
  await guiCongDong(p2);
  await p2.waitForSelector('#lm-noi-bo');
  ktra((await p2.innerText('#lm-tin')).includes('Đã ghim') && await p2.evaluate(() => !!ST.lm && !MP.lm.xin.length),
    'Nhận lời vào thẳng liên minh và xem tin ghim');
  await nhan(p2, '[data-act="lm-ra"]', '/api/lam');
  await p2.waitForSelector('#lm-tag');
  await p2.setViewportSize({ width: 1400, height: 950 });

  /* Đổi tài khoản trong cùng tab không được mang cache chat riêng của A sang B. */
  await vaoMan(p1, 'chat', '/api/chat');
  ktra((await chuNoiDung(p1)).indexOf(CHAT_LM) >= 0, 'xác lập tài khoản A đang giữ lịch sử chat riêng trong cache');
  await vaoMan(p1, 'taikhoan');
  await p1.selectOption('#mau-nhan', 'lam');
  await p1.check('#chu-lon');
  ktra(await p1.evaluate(() => document.documentElement.matches('[data-mau="lam"].chu-lon') &&
    JSON.parse(localStorage.getItem('thdc:ui:mp:' + MP.tk)).lon), 'Lưu giao diện theo tài khoản');
  /* Giữ một response chat A đã lấy thành công từ server, chỉ giao về client
     sau khi B đăng nhập để bắt đúng race response cũ về muộn. */
  var nhaChatCu, daGiuChat;
  var chatCuDaVeServer = new Promise(function (ok) { daGiuChat = ok; });
  var moChatCu = new Promise(function (ok) { nhaChatCu = ok; });
  await p1.route('**/api/chat', async function (route) {
    var responseA = await route.fetch();
    daGiuChat();
    await moChatCu;
    await route.fulfill({ response: responseA });
  });
  await chonMan(p1, 'chat');
  await chatCuDaVeServer;
  await chonMan(p1, 'taikhoan');
  await nhan(p1, '[data-act="dangxuat"]', '/api/dangxuat');
  var daDonCache = await p1.evaluate('MP.chat === null && MP.lm === null && U.mp === null && U.man === "tongquan" && ' +
    'MP.hopDong === null && !document.querySelector("#noidung").textContent && ' +
    '!document.querySelector("#dn-mk").value && !document.querySelector("#dk-mk").value && ' +
    'getComputedStyle(document.querySelector("#form-dn")).display !== "none"'
  );
  ktra(daDonCache, 'đăng xuất xoá cache, mật khẩu DOM và reset về form đăng nhập');
  await dangNhap(p1, 'levu', 'matkhau456');
  ktra(await p1.evaluate(() => document.documentElement.matches('[data-mau="cam"]:not(.chu-lon)')),
    'Không áp dụng giao diện tài khoản cũ cho người khác');
  nhaChatCu();
  await nghi(500);
  await p1.unroute('**/api/chat');
  var roChat = await p1.evaluate(function (biMat) {
    return MP.chat === null && U.man === 'tongquan' &&
      (document.querySelector('#noidung') || {}).textContent.indexOf(biMat) < 0;
  }, CHAT_LM);
  ktra(roChat, 'response chat A về muộn không rò sang tài khoản B trong cùng tab');

  /* ---------- 7. xếp hạng & bảng tin ---------- */
  await vaoMan(p1, 'xephang', '/api/xephang');
  var ndXH = await chuNoiDung(p1);
  ktra(/Quốc Bình/.test(ndXH) && /Lê Vũ/.test(ndXH), 'bảng xếp hạng có cả hai người chơi');
  ktra(/\(ta\)/.test(ndXH), 'bảng xếp hạng đánh dấu chính ta');
  ktra((await soHang(p1)) >= 2, 'bảng xếp hạng có từ 2 hàng');
  await chup(p1, 'xephang');
  await nhan(p1, '[data-act="xh-loai"][data-loai="kt"]', '/api/xephang?loai=kt');
  ktra((await chuNoiDung(p1)).includes('Điểm kinh tế') && await p1.evaluate(() => MP.xhLoai === 'kt'),
    'Hiển thị bảng kinh tế multiplayer');
  await nhan(p1, '[data-act="xh-loai"][data-loai="lm"]', '/api/xephang?loai=lm');
  var sauKhiRoi = await p1.innerText('.hang-lm');
  ktra(sauKhiRoi.includes('Đại Nam Vệ') && sauKhiRoi.includes('1 thành viên') && !sauKhiRoi.includes('(ta)'),
    'Người đã bị loại chỉ thấy xếp hạng công khai của liên minh cũ');

  await vaoMan(p1, 'bangtin', '/api/bangtin');
  var soTin = await p1.evaluate('(MP.bt && MP.bt.bt || []).length');
  var ndBT = await chuNoiDung(p1);
  ktra((await p1.locator('.tin-kinh-te').innerText()).includes('1 lượt khớp · 10 Galana'),
    'Bảng tin tổng hợp khớp lệnh trước thuế');
  ktra(soTin >= 2, 'bảng tin vũ trụ có tin từ máy chủ (' + soTin + ' tin)');
  ktra(/Quốc Bình|Lê Vũ|Đại Nam Vệ/.test(ndBT), 'bảng tin nhắc tới sự kiện vừa xảy ra');
  ktra(ndBT.indexOf('Chưa có gì') < 0, 'bảng tin không còn rỗng');
  await chup(p1, 'bangtin');

  /* ---------- 8. giao diện mobile ---------- */
  var ctx3 = await browser.newContext({
    viewport: { width: 390, height: 844 }, locale: 'vi-VN',
    deviceScaleFactor: 2, isMobile: true, hasTouch: true
  });
  await onDinhFontNgoai(ctx3);
  var p3 = await moTrang(ctx3, 'mobile');
  await dangNhap(p3, 'quocbinh', 'matkhau123');
  ktra(await p3.isVisible('#thanh-tren'), 'mobile: đăng nhập lại tài khoản 1 vào được game');
  ktra(await p3.isVisible('#nut-menu'), 'mobile: nút ☰ hiện ra ở khổ hẹp');
  ktra(await p3.isHidden('#nut-res') && await p3.isVisible('.tinh-hinh-mo-res'),
    'mobile: resource trigger nằm trong Dải tình hình, không chiếm header');
  ktra(await p3.isHidden('#tt-res'), 'mobile: chip tài nguyên không chiếm nhiều hàng mặc định');
  await p3.click('.tinh-hinh-mo-res');
  ktra(await p3.isVisible('#tt-res') &&
    (await p3.getAttribute('#nut-res', 'aria-expanded')) === 'true' &&
    (await p3.getAttribute('.tinh-hinh-mo-res', 'aria-expanded')) === 'true',
    'mobile: resource panel mở và đồng bộ aria-expanded cho mọi trigger');
  ktra((await p3.locator('#workspace [data-workspace]').count()) === 5,
    'mobile: bottom navigation có đủ 5 workspace');
  ktra(await p3.isHidden('#menu'), 'mobile: menu ẩn khi chưa bấm');
  await p3.click('#nut-menu');
  ktra(await p3.isHidden('#tt-res') &&
    (await p3.getAttribute('#nut-res', 'aria-expanded')) === 'false' &&
    (await p3.getAttribute('.tinh-hinh-mo-res', 'aria-expanded')) === 'false',
    'mobile: mở điều hướng tự đóng resource panel');
  await nghi(250);
  var moRa = await p3.locator('#menu').evaluate(function (e) { return e.classList.contains('mo-ra'); });
  ktra(moRa, 'mobile: bấm ☰ thì menu nhận class mo-ra');
  ktra((await p3.getAttribute('#nut-menu', 'aria-expanded')) === 'true',
    'mobile: menu mở đồng bộ aria-expanded=true');
  ktra(await p3.isVisible('#menu'), 'mobile: menu mở ra và nhìn thấy được');
  var hopMenu = await p3.locator('#menu').evaluate(function (e) {
    var b = e.getBoundingClientRect();
    return [b.width, b.height];
  });
  ktra(hopMenu[0] > 100 && hopMenu[1] > 40, 'mobile: menu chiếm chỗ thật trên trang (' +
    Math.round(hopMenu[0]) + '×' + Math.round(hopMenu[1]) + ')');
  await chup(p3, 'mobile-menu');
  await vaoMan(p3, 'tongquan');
  ktra((await chuNoiDung(p3)).length > 40, 'mobile: chọn mục trong menu vẫn vẽ được màn');
  var conMo = await p3.locator('#menu').evaluate(function (e) { return e.classList.contains('mo-ra'); });
  ktra(!conMo, 'mobile: menu tự đóng sau khi chọn một mục');
  ktra((await p3.getAttribute('#nut-menu', 'aria-expanded')) === 'false',
    'mobile: chọn destination trả aria-expanded=false');

  await p3.evaluate(function () {
    var st = window.ST, p = st && st.planets && st.planets[0];
    if (!st || !p) return;
    st.toi = (st.toi || []).filter(function (x) { return x.id !== 'ui-responsive-alert'; });
    st.toi.push({
      id: 'ui-responsive-alert', pi: 0,
      ten: 'Hạm đội viễn chinh có tên rất dài để kiểm tra khả năng co giãn của cảnh báo',
      lm: '', tu: { g: p.c.g, h: p.c.h + 1, p: p.c.p }, den_t: st.now + 7200
    });
    U.ve();
  });
  var focusBen = await p3.evaluate(function () {
    var cta = document.getElementById('nut-tinh-hinh-chinh');
    if (!cta) return { cta: false, res: false, detail: false };
    cta.focus(); U.ve();
    var ctaOk = document.activeElement && document.activeElement.id === 'nut-tinh-hinh-chinh';
    var res = document.getElementById('nut-res-strip');
    res.focus(); U.ve();
    var resOk = document.activeElement && document.activeElement.id === 'nut-res-strip';
    var detail = document.getElementById('tq-planet-details-0');
    var summary = document.getElementById('tq-planet-summary-0');
    if (detail && summary) { detail.open = true; summary.focus(); U.ve(); }
    var detailMoi = document.getElementById('tq-planet-details-0');
    var detailOk = !!detailMoi && detailMoi.open && document.activeElement && document.activeElement.id === 'tq-planet-summary-0'; // lint-allow-line
    return { cta: ctaOk, res: resOk, detail: detailOk };
  });
  ktra(focusBen.cta && focusBen.res && focusBen.detail,
    'mobile: full render giữ focus CTA/resource và trạng thái mở Planet Matrix');

  var cacViewport = [
    { width: 320, height: 568 }, { width: 375, height: 667 },
    { width: 414, height: 736 }, { width: 768, height: 1024 }
  ];
  for (var vp of cacViewport) {
    var rw = vp.width;
    await p3.setViewportSize(vp);
    await p3.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await nghi(120);
    var responsive = await p3.evaluate(function () {
      var strip = document.querySelector('#thanh-canh'), canh = document.querySelector('.tinh-hinh-canh');
      var dangChay = document.querySelector('.tinh-hinh-dang-chay');
      var taiNguyen = document.querySelector('.tinh-hinh-tai-nguyen');
      var nutStrip = document.querySelector('.tinh-hinh-mo-res');
      var nutHeader = document.querySelector('#nut-res');
      var cta = document.querySelector('.tinh-hinh-cta');
      var hauQua = document.querySelector('.tinh-hinh-hau-qua');
      var matrixMobile = document.querySelector('.tq-ma-tran-mobile');
      var matrixTable = document.querySelector('.tq-ma-tran table');
      var summary = document.querySelector('.tq-ma-tran-item summary');
      var thay = function (el) { return !!el && getComputedStyle(el).display !== 'none'; };
      var b = strip && strip.getBoundingClientRect(), c = canh && canh.getBoundingClientRect();
      var hop = function (el) { return el ? el.getBoundingClientRect() : null; };
      var ctaB = hop(cta), resB = hop(nutStrip), sumB = hop(summary);
      var csCta = cta && getComputedStyle(cta), csHauQua = hauQua && getComputedStyle(hauQua);
      return {
        ngang: document.documentElement.scrollWidth <= window.innerWidth + 1 && document.body.scrollWidth <= window.innerWidth + 1, // lint-allow-line
        stripTrongKhung: !!b && b.left >= -1 && b.right <= window.innerWidth + 1,
        canhTrongFold: !!c && c.top >= -1 && c.bottom <= window.innerHeight,
        hitTarget: !!ctaB && ctaB.width >= 44 && ctaB.height >= 44 &&
          (window.innerWidth > 639 || (!!resB && resB.width >= 44 && resB.height >= 44)),
        ctaMotDong: !!csCta && csCta.whiteSpace === 'nowrap' && cta.scrollWidth <= ctaB.width + 1,
        hauQuaHien: !!csHauQua && csHauQua.display !== 'none' && hauQua.getClientRects().length > 0,
        matrixUuTien: window.innerWidth >= 960 ? thay(matrixTable) && !thay(matrixMobile) :
          thay(matrixMobile) && !thay(matrixTable) && !!sumB && sumB.height >= 44,
        mobileToiGian: !thay(dangChay) && !thay(taiNguyen) && thay(nutStrip) && !thay(nutHeader),
        tabletDayDu: thay(dangChay) && thay(taiNguyen) && !thay(nutStrip)
      };
    });
    ktra(responsive.ngang && responsive.stripTrongKhung && responsive.canhTrongFold,
      'responsive ' + rw + 'px: không tràn ngang và cảnh báo nằm trong viewport đầu ' + JSON.stringify(responsive));
    ktra(rw <= 639 ? responsive.mobileToiGian : responsive.tabletDayDu,
      'responsive ' + rw + 'px: Dải tình hình đúng mức chi tiết theo breakpoint');
    ktra(responsive.hitTarget && responsive.ctaMotDong && responsive.hauQuaHien && responsive.matrixUuTien,
      'responsive ' + rw + 'px: CTA ≥44px một dòng, hậu quả hiện và Matrix đúng disclosure');
  }
  await p3.setViewportSize({ width: 390, height: 844 });
  await chup(p3, 'mobile-tongquan');
  await p3.setViewportSize({ width: 320, height: 800 });
  await p3.evaluate(() => U.denMan('taichinh'));
  await nhan(p3, '[data-tab="tudo"]', '/api/cho?loai=tudo');
  await p3.click('[data-act="dat-mua"]');
  await p3.selectOption('#dat-res', 'food');
  await p3.fill('#dat-so', '10');
  await p3.fill('#dat-gia', '4');
  await p3.selectOption('#dat-han', '24');
  ktra((await p3.innerText('#dat-tong')).includes('40 GL'), 'Báo trước số tiền tối đa');
  await nhan(p3, '[data-act="xac-nhan-mua"]', '/api/cho/dat-mua');
  ktra(await p3.locator('#so-lenh').evaluate(el => el.innerText.includes('Còn giữ 40 GL') &&
    el.scrollWidth <= el.clientWidth + 1), 'Lệnh mua tại 320px hiển thị tiền đã giữ');
  await vaoMan(p1, 'taichinh');
  await nhan(p1, '[data-tab="tudo"]', '/api/cho?loai=tudo');
  ktra((await p1.innerText('.gia-mua')).includes('4 GL'), 'Bên bán thấy giá mua tốt nhất');
  ktra(await p3.isVisible('#lenh-cua-ta time'), 'Hiện đếm ngược của lệnh mua có hạn');
  await p1.click('#do-sau > summary');
  ktra((await p1.innerText('#sau-food .sau-mua')).includes('Cộng 10') &&
    (await p1.innerText('#sau-food .sau-ban')).includes('Chưa có lệnh'), 'Độ sâu tách hai chiều mua bán');
  await p1.click('[data-act="gia-mo"]');
  await p1.selectOption('#canh-res', 'food');
  await p1.selectOption('#canh-ben', 'ban');
  await p1.fill('#canh-nguong', '4');
  await nhan(p1, '[data-act="gia-luu"]', '/api/cho/canh-gia');
  ktra((await p1.innerText('#canh-gia')).includes('Đạt ngưỡng'), 'Cảnh báo ở đúng ngưỡng mua tốt nhất');
  await vaoMan(p1, 'tongquan');
  await nhan(p1, 'button[data-alert-key="gia:tudo:ban:food"]', '/api/cho?loai=tudo');
  ktra(await p1.evaluate(() => U.man === 'taichinh' && U.tabTC === 'tudo'), 'Lời nhắc mở đúng chợ');
  await nhan(p1, '[data-act="gia-bo"]', '/api/cho/canh-gia');
  ktra(await p1.evaluate(() => !ST.nhacGia.length && !ST.canhGia.length), 'Ngừng theo dõi xoá cả lời nhắc');
  await p1.selectOption('#ban-han', '6');
  await p1.fill('#ban-food', '6');
  await p1.fill('#ban-gia', '3');
  await nhan(p1, '[data-act="dang-ban"]', '/api/cho');
  await p3.evaluate(() => APP.hienLai());
  await p3.waitForFunction(() => MP.cho.lenhMua[0]?.so === 4);
  ktra((await p3.innerText('#lenh-cua-ta')).includes('Còn giữ 16 GL'), 'Tự cập nhật lệnh khớp một phần');
  await nhan(p3, '[data-act="huy-mua"]', '/api/cho/huy-mua');
  ktra(await p3.evaluate(() => !MP.cho.lenhMua.length && ST.soGiaoDich[0].vi === 16), 'Huỷ hoàn đúng số GL');
  await p3.click('[data-tab="thuongmai"]');
  ktra((await p3.innerText('#so-thuong-mai')).includes('Chi 24 GL'), 'Sổ chỉ tính chi đã khớp');
  ktra(await p3.locator('#bao-cao-cho').evaluate(el => el.querySelectorAll('dl').length === 3 &&
    el.scrollWidth <= el.clientWidth + 1 && el.innerText.includes('Tháng này')), 'Ba kỳ báo cáo ở 320px');
  await p1.fill('#ban-food', '2');
  await p1.fill('#ban-gia', '5');
  await p1.selectOption('#ban-han', '24');
  await nhan(p1, '[data-act="dang-ban"]', '/api/cho');
  ktra(await p1.evaluate(() => ST.choDon.some(row => row.res === 'food' && row.han - row.taoAt === 86400)),
    'Hạn của đơn bán tính từ khi đăng');
  await nhan(p3, '[data-tab="tudo"]', '/api/cho?loai=tudo');
  await p3.click('#do-sau > summary');
  ktra(await p3.locator('#sau-food').evaluate(el => el.innerText.includes('5 GL') &&
    el.scrollWidth <= el.clientWidth + 1), 'Độ sâu tại 320px hiển thị giá chào bán');
  await vaoMan(p1, 'xephang', '/api/xephang');
  await nhan(p1, '[data-act="xh-loai"][data-loai="cho"]', '/api/xephang?loai=cho');
  ktra((await p1.innerText('#hang-thuong-nhan')).includes('22 GL') &&
    (await p1.innerText('#hang-thuong-nhan')).includes('Lê Vũ (ta)'), 'Thương nhân chỉ xếp theo chợ công khai');

  /* ---------- 9. save một người: slot localStorage v6, state v3 → v7 ---------- */
  var ctxSolo = await browser.newContext({ viewport: { width: 1100, height: 800 }, locale: 'vi-VN' });
  await onDinhFontNgoai(ctxSolo);
  var pSolo = await ctxSolo.newPage();
  theoDoi('một người', pSolo);
  await pSolo.goto(URL + '/motnguoi', { waitUntil: 'domcontentloaded' });
  await pSolo.waitForFunction(() => window.G && G.STATE_VERSION === 7, null, { timeout: 20000 });
  await pSolo.evaluate(function () {
    var s = G.moiGame('Cựu Chỉ Huy', 'THDC-LOCAL-V3');
    s.v = 3;
    delete s.moHinhCT; delete s.moHinhNhip; delete s.moHinhQuyDao; delete s.moHinhKT;
    delete s.baoTri; delete s.nganHang; delete s.dauTuST; delete s.uranium;
    delete s.luongGD; delete s.choDon; delete s.planets[0].danSu;
    s.planets[0].b = { metalMine: 4, robot: 2 };
    s.planets[0].qB = [{ id: 'metalMine', lv: 5, cost: { metal: 777, crystal: 333 }, tg: 321, xong: s.now + 9999 }];
    localStorage.removeItem('thdc_save_v6');
    localStorage.removeItem('thdc_save_v5');
    localStorage.removeItem('thdc_save_v4');
    localStorage.setItem('thdc_save_v3', JSON.stringify(s));
  });
  await pSolo.reload({ waitUntil: 'domcontentloaded' });
  await pSolo.waitForSelector('#kd-tieptuc', { state: 'visible', timeout: 20000 });
  var saveLocal = await pSolo.evaluate(function () {
    return { cu: JSON.parse(localStorage.getItem('thdc_save_v3')),
      moi: JSON.parse(localStorage.getItem('thdc_save_v6')) };
  });
  ktra(saveLocal.cu.v === 3 && saveLocal.moi.v === 7 &&
    saveLocal.moi.moHinhNhip === 'bao-tri-dan-su-v1' &&
    saveLocal.moi.moHinhQuyDao === 'giu-quy-dao-v1' &&
    saveLocal.moi.moHinhKT === 'kinh-te-that-v1' && saveLocal.moi.planets[0].b.metalMine === 8,
    'solo tự tạo state v7 trong slot v6 nhưng vẫn giữ nguyên bản raw v3');
  ktra(saveLocal.moi.planets[0].qB[0].n === 5 && saveLocal.moi.planets[0].qB[0].lv === undefined,
    'solo đổi hàng đợi v3 sang số lượng đúng trước khi hiện nút Tiếp tục');
  await pSolo.click('#kd-tieptuc');
  await pSolo.waitForSelector('#game', { state: 'visible', timeout: 20000 });
  ktra(await pSolo.evaluate('ST.v === 7 && ST.moHinhCT === "so-luong-v1" && ' +
    'ST.moHinhNhip === "bao-tri-dan-su-v1" && ST.moHinhQuyDao === "giu-quy-dao-v1" && ' +
    'ST.moHinhKT === "kinh-te-that-v1"'),
    'bàn solo tiếp tục bằng state v7');
  await pSolo.evaluate(function () {
    var coords = ST.planets[0].c;
    var colony = G.htMoi(ST, G.toaDo(coords.g, coords.h, coords.p === 1 ? 2 : 1), 'Thuộc địa thứ hai', false);
    colony.b = { metalMine: 1 };
    ST.planets.push(colony);
    U.denMan('tongquan');
  });
  for (var width of [1100, 375]) {
    await pSolo.setViewportSize({ width: width, height: 800 });
    await pSolo.evaluate(() => U.denMan('tongquan', { pi: 0 }));
    await pSolo.selectOption('#loc-xay', '1');
    ktra(await pSolo.locator('#tq-van-hanh article:visible').count() === 0, 'Thuộc địa chưa có lô xây ' + width);
    await pSolo.selectOption('#loc-xay', '0');
    await pSolo.evaluate(() => U.ve());
    ktra(await pSolo.locator('#tq-van-hanh [data-act="huyxay"]:visible').count() === 1 &&
      await pSolo.inputValue('#loc-xay') === '0', 'Lọc đúng hàng đợi và giữ khi vẽ lại ' + width);
    await pSolo.fill('#tim-hanh-tinh', 'thuoc dia thu hai');
    ktra((await pSolo.locator('#ket-qua-ht').innerText()).includes('1/2'), 'Tìm không dấu ' + width);
    await pSolo.selectOption('#loc-hanh-tinh', 'xay');
    ktra((await pSolo.locator('#ket-qua-ht').innerText()).includes('Không tìm thấy'), 'Kết hợp tìm và lọc ' + width);
    await pSolo.selectOption('#loc-hanh-tinh', 'thuocdia');
    await pSolo.fill('#tim-hanh-tinh', await pSolo.evaluate(() => G.tdKey(ST.planets[1].c)));
    await pSolo.evaluate(() => U.ve());
    ktra(await pSolo.evaluate(() => document.querySelector('#tq-planet-details-0').hidden &&
      !document.querySelector('#tq-planet-details-1').hidden), 'Giữ bộ lọc tọa độ khi cập nhật ' + width);
    if (width < 960) await pSolo.click('#tq-planet-summary-1');
    await pSolo.getByRole('button', { name: /Xem kho Thuộc địa thứ hai/ }).click();
    ktra(await pSolo.evaluate(() => U.pi === 1 && U.man === 'tainguyen') &&
      (await chuNoiDung(pSolo)).includes('Sản lượng Thuộc địa thứ hai'), 'Xem kho đúng thuộc địa ở ' + width + 'px');
    ktra((await chuNoiDung(pSolo)).includes('Sản lượng ròng mỗi giờ'), 'So sánh sản lượng ' + width);
    ktra(await pSolo.locator('.hieu-qua progress').count() === 2 &&
      (await chuNoiDung(pSolo)).includes('GL quy đổi/giờ'), 'So sánh giá trị kinh tế hai hành tinh ' + width);
    await pSolo.evaluate(() => U.denMan('tongquan', { pi: 0 }));
    if (width < 960 && !await pSolo.locator('#tq-planet-details-1').evaluate(el => el.open))
      await pSolo.click('#tq-planet-summary-1');
    await pSolo.getByRole('button', { name: /Xây tại Thuộc địa thứ hai/ }).click();
    ktra(await pSolo.evaluate(() => U.pi === 1 && U.man === 'congtrinh'), 'Xây đúng thuộc địa ' + width);
    await pSolo.evaluate(() => U.denMan('tongquan'));
    await pSolo.click('.lo-trinh [data-man="huongdan"]');
    var guide = pSolo.locator('.lo-trinh');
    ktra((await guide.innerText()).includes('1/4') && await guide.locator('li').count() === 4 &&
      await guide.evaluate(el => el.getBoundingClientRect().right <= innerWidth + 1), 'Lộ trình đúng tiến độ ' + width);
    await guide.locator('[data-man="congtrinh"]').click();
    ktra(await pSolo.evaluate(() => U.pi === 1 && U.man === 'congtrinh'), 'Giữ thuộc địa khi mở từ hướng dẫn');
  }
  await pSolo.evaluate(() => { ST.planets.pop(); U.denMan('tongquan', { pi: 0 }); });
  await pSolo.evaluate(() => {
    G.tin(ST, 'xay', 'Xây xong', 'Lô đầu tiên');
    G.tin(ST, 'nc', 'Nghiên cứu xong', 'Công nghệ mới');
    U.denMan('tinnhan');
  });
  await pSolo.click('[data-loc="xay"]');
  await pSolo.locator('.tn .d').first().click();
  ktra((await chuNoiDung(pSolo)).includes('Lô đầu tiên') && !(await chuNoiDung(pSolo)).includes('Nghiên cứu xong'),
    'Lọc và đọc riêng thông báo công trình');
  await pSolo.setViewportSize({ width: 1100, height: 800 });

  await pSolo.evaluate(() => {
    ST.lichSuKho = [{ t: ST.now - 21600, metal: 10, crystal: 20, deut: 40, food: 25 },
      { t: ST.now, metal: 30, crystal: 20, deut: 10, food: 0 }];
    G.HANHDONG.guiNH(ST, { so: 1 });
  });
  for (var mobileWidth of [320, 375, 414, 768]) {
    await pSolo.setViewportSize({ width: mobileWidth, height: 800 });
    await pSolo.evaluate(() => U.denMan('tongquan'));
    await pSolo.click('#huy-hieu summary');
    ktra(await pSolo.locator('.bang-ngay').evaluate(el => el.scrollWidth <= el.clientWidth + 1),
      'Nhiệm vụ không tràn màn hình ' + mobileWidth);
    ktra(await pSolo.locator('.huy-hieu li').count() === 6, 'Đủ 6 huy hiệu ở ' + mobileWidth);
    await pSolo.click('#muc-tieu summary');
    ktra(await pSolo.locator('.muc-tieu').evaluate(el => el.scrollWidth <= el.clientWidth + 1 &&
      el.getBoundingClientRect().right <= innerWidth + 1), 'Mục tiêu vừa màn hình ' + mobileWidth);
    await pSolo.evaluate(() => U.denMan('tainguyen'));
    ktra(await pSolo.locator('.do-thi-kho svg').count() === 4 &&
      await pSolo.locator('.do-thi-kho').evaluate(el => el.getBoundingClientRect().right <= innerWidth + 1 &&
        !el.innerHTML.includes('NaN')), 'Bốn đồ thị gồm cả chuỗi không đổi ở ' + mobileWidth);
    await pSolo.evaluate(() => U.denMan('taichinh'));
    await pSolo.click('#thu-chi-ngay summary');
    ktra(await pSolo.locator('#thu-chi-ngay').evaluate(el => el.scrollWidth <= el.clientWidth + 1),
      'Thu chi ngày vừa màn hình ' + mobileWidth);
    await pSolo.click('#so-giao-dich summary');
    ktra((await pSolo.locator('#so-giao-dich .giao-dich').innerText()).includes('Gửi tiền') &&
      await pSolo.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Sổ trên ' + mobileWidth);
    await pSolo.evaluate(() => U.denMan('xephang'));
    await pSolo.click('[data-act="xh-loai"][data-loai="kt"]');
    ktra(await pSolo.evaluate(() => U.xhLoai === 'kt' && document.documentElement.scrollWidth <= innerWidth + 1),
      'Bảng kinh tế trên ' + mobileWidth);
  }
  await pSolo.setViewportSize({ width: 1100, height: 800 });

  await pSolo.evaluate(() => U.denMan('nhatky'));
  await pSolo.selectOption('#mau-nhan', 'lam');
  await pSolo.check('#chu-lon');
  await pSolo.reload({ waitUntil: 'domcontentloaded' });
  await pSolo.click('#kd-tieptuc');
  ktra(await pSolo.evaluate(() => document.documentElement.matches('[data-mau="lam"].chu-lon') &&
    getComputedStyle(document.body).fontSize === '18px'), 'Solo giữ màu và chữ lớn sau tải lại');
  await pSolo.evaluate(() => U.denMan('taichinh'));
  await pSolo.click('[data-act="tab-tc"][data-tab="sieuthi"]');
  await pSolo.fill('#mua-npc-metal', '5');
  await pSolo.click('[data-act="mua-don"][data-id="npc-metal"]');
  await pSolo.click('#gia-khop > summary');
  await pSolo.click('#cung-cau > summary');
  await pSolo.setViewportSize({ width: 320, height: 800 });
  ktra(await pSolo.locator('#cung-metal').evaluate(el => el.scrollWidth <= el.clientWidth + 1 &&
    el.innerText.includes('5 đơn vị đã khớp') && el.querySelector('strong').textContent ===
      G.so(Math.floor(ST.npcCho.metal.con))), 'Chợ solo hiển thị kho NPC và lượng khớp riêng tại 320px');
  ktra(await pSolo.locator('.bieu-gia svg').evaluate(el => el.getBoundingClientRect().right <= innerWidth + 1 &&
    el.querySelector('title').textContent.includes('1 GL · 5 đơn vị')), 'Giá NPC với chữ lớn ở 320px');
  await pSolo.setViewportSize({ width: 1100, height: 800 });

  /* Xoá thật phải vô hiệu state trước khi reload; nếu không beforeunload sẽ
     ghi lại compatibility slot v6 vừa xoá. */
  await pSolo.evaluate(function () {
    localStorage.setItem('thdc_save_v5', '{}');
    localStorage.setItem('thdc_save_v4', '{}');
    localStorage.setItem('thdc_save_v3', '{}');
  });
  await pSolo.evaluate(function () { APP.ACT['xoa-that'](); }).catch(function () { /* reload huỷ context cũ */ });
  await pSolo.waitForSelector('#man-khoidong', { state: 'visible', timeout: 20000 });
  ktra(await pSolo.evaluate(function () {
    return ['v6', 'v5', 'v4', 'v3'].every(function (x) { return !localStorage.getItem('thdc_save_' + x); });
  }), 'xoá bàn dọn sạch v6/v5/v4/v3, beforeunload không phục hồi state');

  /* Khi chưa có key v6, key gần nhất thắng; mọi raw fallback vẫn được giữ. */
  await pSolo.evaluate(function () {
    ['v3', 'v4', 'v5'].forEach(function (x, i) {
      var s = G.moiGame('Nguồn ' + x, 'THDC-FALLBACK-' + x);
      s.v = Number(x.slice(1));
      delete s.moHinhKT; delete s.nganHang; delete s.dauTuST; delete s.uranium;
      delete s.luongGD; delete s.choDon;
      if (s.v < 6) delete s.moHinhQuyDao;
      if (s.v < 5) { delete s.moHinhNhip; delete s.baoTri; delete s.planets[0].danSu; }
      if (s.v < 4) delete s.moHinhCT;
      localStorage.setItem('thdc_save_' + x, JSON.stringify(s));
    });
    localStorage.removeItem('thdc_save_v6');
  });
  await pSolo.reload({ waitUntil: 'domcontentloaded' });
  await pSolo.waitForSelector('#kd-tieptuc', { state: 'visible', timeout: 20000 });
  var uuTien = await pSolo.evaluate(function () {
    var can = JSON.parse(localStorage.getItem('thdc_save_v6'));
    return { ten: can.ten, v: can.v, moHinhKT: can.moHinhKT,
      raws: ['v3', 'v4', 'v5'].map(function (x) { return !!localStorage.getItem('thdc_save_' + x); }) };
  });
  ktra(uuTien.ten === 'Nguồn v5' && uuTien.v === 7 && uuTien.moHinhKT === 'kinh-te-that-v1' &&
    uuTien.raws.every(Boolean),
    'solo ưu tiên fallback v5, nâng canonical lên v7 và giữ nguyên cả ba bản raw');
  await ctxSolo.close();

  /* Một context sạch giữ ST=null, nên beforeunload không thể ghi đè fixture tương lai. */
  var ctxFuture = await browser.newContext({ viewport: { width: 1100, height: 800 }, locale: 'vi-VN' });
  await onDinhFontNgoai(ctxFuture);
  var pFuture = await ctxFuture.newPage();
  theoDoi('save tương lai', pFuture);
  await pFuture.goto(URL + '/motnguoi', { waitUntil: 'domcontentloaded' });
  await pFuture.waitForFunction(() => window.G && G.STATE_VERSION === 7, null, { timeout: 20000 });
  await pFuture.evaluate(function () {
    var s = G.moiGame('Từ Tương Lai', 'THDC-FUTURE');
    s.v = 999; s.moHinhCT = 'future';
    localStorage.setItem('thdc_save_v6', JSON.stringify(s));
  });
  await pFuture.reload({ waitUntil: 'domcontentloaded' });
  await pFuture.waitForFunction(function () {
    return /mới hơn engine v7/.test((document.querySelector('.kd-form') || {}).textContent || '');
  }, null, { timeout: 20000 });
  ktra(await pFuture.isHidden('#kd-tieptuc') &&
    (await pFuture.evaluate('JSON.parse(localStorage.getItem("thdc_save_v6")).v')) === 999,
    'solo từ chối state tương lai, báo rõ và không ghi đè dữ liệu');
  await ctxFuture.close();

  /* ---------- 10. máy chủ không ghi lỗi ---------- */
  var xau = raSV.match(/\[(api|nhip)\][^\n]*/g);
  ktra(!xau, 'máy chủ không ghi lỗi nào ra log' + (xau ? ': ' + xau[0] : ''));
}

/* ==========================================================================
 * VỎ NGOÀI: dọn dẹp & tổng kết
 * ======================================================================== */
(async function () {
  try {
    await chay();
  } catch (e) {
    loi++;
    console.log('  ✗ NGOẠI LỆ: ' + (e && e.stack || e));
  } finally {
    try { if (browser) await browser.close(); } catch (e) { }
    try { if (sv) sv.kill('SIGKILL'); } catch (e) { }
    await nghi(200);
    ['', '-wal', '-shm'].forEach(function (h) { try { fs.unlinkSync(DB + h); } catch (e) { } });
  }

  console.log('\n  ── lỗi JS thu được trong trình duyệt ──');
  if (!soLoi.length) console.log('  · không có lỗi nào');
  else for (var i = 0; i < soLoi.length; i++)
    console.log('  ! [' + soLoi[i].ai + '] ' + soLoi[i].kieu + ': ' + soLoi[i].noi);
  ktra(!soLoi.length, 'không có lỗi JS/console nào trong mọi context');

  console.log('  · ảnh chụp màn hình: ' + path.join(ANH, 'thdc-*' + HAU));
  console.log('\n' + (loi ? '✗ ' + loi + ' lỗi / ' : '✓ ') + ok + ' kiểm tra đạt');
  process.exit(loi ? 1 : 0);
})();

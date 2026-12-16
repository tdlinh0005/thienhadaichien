/* THIÊN HÀ ĐẠI CHIẾN — tầng database (SQLite, dùng node:sqlite có sẵn của Node)
 * Không phụ thuộc gói ngoài nào. File dữ liệu: server/data/thdc.db          */
'use strict';
var fs = require('fs'), path = require('path');
var assertSupportedNode = require('./runtime-version.js').assertSupportedNode;
assertSupportedNode(process.versions.node);
var sqlite = require('node:sqlite');

var SCHEMA = [
  "PRAGMA journal_mode=WAL",
  "PRAGMA foreign_keys=ON",
  "PRAGMA busy_timeout=4000",

  /* cấu hình server: hạt giống vũ trụ, phiên bản schema... */
  "CREATE TABLE IF NOT EXISTS cauhinh (k TEXT PRIMARY KEY, v TEXT NOT NULL)",

  /* tài khoản */
  `CREATE TABLE IF NOT EXISTS tk (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     ten TEXT NOT NULL UNIQUE,             -- khoá đăng nhập (đã hạ chữ thường)
     hienthi TEXT NOT NULL,                -- tên chỉ huy hiện trong game
     mk TEXT NOT NULL,                     -- scrypt hash
     muoi TEXT NOT NULL,                   -- salt
     tao INTEGER NOT NULL,
     vaoCuoi INTEGER NOT NULL,
     quyen TEXT NOT NULL DEFAULT 'nguoi'
   )`,

  /* phiên đăng nhập */
  `CREATE TABLE IF NOT EXISTS phien (
     token TEXT PRIMARY KEY,
     tk INTEGER NOT NULL REFERENCES tk(id) ON DELETE CASCADE,
     tao INTEGER NOT NULL, hetHan INTEGER NOT NULL
   )`,
  "CREATE INDEX IF NOT EXISTS phien_tk ON phien(tk)",

  /* đế quốc: toàn bộ state của một người chơi */
  `CREATE TABLE IF NOT EXISTS dq (
     tk INTEGER PRIMARY KEY REFERENCES tk(id) ON DELETE CASCADE,
     state TEXT NOT NULL,
     diem INTEGER NOT NULL DEFAULT 0,
     diemCT INTEGER NOT NULL DEFAULT 0,
     diemNC INTEGER NOT NULL DEFAULT 0,
     diemHam INTEGER NOT NULL DEFAULT 0,
     diemThu INTEGER NOT NULL DEFAULT 0,
     lastTick INTEGER NOT NULL,
     keTiep INTEGER NOT NULL,              -- mốc sự kiện gần nhất, để scheduler gọi tick
     lm TEXT,
     soHT INTEGER NOT NULL DEFAULT 1,
     capNhat INTEGER NOT NULL
   )`,
  "CREATE INDEX IF NOT EXISTS dq_ketiep ON dq(keTiep)",
  "CREATE INDEX IF NOT EXISTS dq_diem ON dq(diem DESC)",

  /* chỉ mục sở hữu hành tinh: tra cứu nhanh ai đang giữ toạ độ nào */
  `CREATE TABLE IF NOT EXISTS ht (
     td TEXT PRIMARY KEY,                  -- "g:h:p"
     tk INTEGER NOT NULL REFERENCES tk(id) ON DELETE CASCADE,
     ten TEXT NOT NULL, pi INTEGER NOT NULL, thuDo INTEGER NOT NULL DEFAULT 0
   )`,
  "CREATE INDEX IF NOT EXISTS ht_tk ON ht(tk)",

  /* hạm đội đang bay tới hành tinh NGƯỜI CHƠI KHÁC — chỉ mục để bên phòng thủ
     được báo động trước. Ghi lại mỗi lần lưu đế quốc, y như bảng ht. */
  `CREATE TABLE IF NOT EXISTS hamdang (
     tkA INTEGER NOT NULL REFERENCES tk(id) ON DELETE CASCADE,
     fid INTEGER NOT NULL,
     tkD INTEGER NOT NULL REFERENCES tk(id) ON DELETE CASCADE,
     tu TEXT NOT NULL, den TEXT NOT NULL, nv TEXT NOT NULL,
     denT INTEGER NOT NULL, tenA TEXT NOT NULL, lmA TEXT,
     PRIMARY KEY (tkA, fid)
   )`,
  "CREATE INDEX IF NOT EXISTS hamdang_tkd ON hamdang(tkD, denT)",
  "CREATE INDEX IF NOT EXISTS hamdang_den_nv ON hamdang(den,nv,denT)",

  /* Chỉ mục PHÁI SINH của các hạm đội đang đậu trên quỹ đạo. Tàu và hàng
     vẫn chỉ có một bản canonical trong dq.state của tkA; bảng này tuyệt đối
     không giữ JSON đội hình để tránh nhân đôi tài sản khi phục hồi/restart. */
  `CREATE TABLE IF NOT EXISTS hamgiu (
     tkA INTEGER NOT NULL REFERENCES tk(id) ON DELETE CASCADE,
     fid INTEGER NOT NULL,
     tkD INTEGER NOT NULL REFERENCES tk(id) ON DELETE CASCADE,
     tu TEXT NOT NULL, td TEXT NOT NULL,
     giuLuc INTEGER NOT NULL, giuDenT INTEGER NOT NULL, tiepNLT INTEGER NOT NULL,
     PRIMARY KEY (tkA, fid)
   )`,
  "CREATE INDEX IF NOT EXISTS hamgiu_td ON hamgiu(td,giuLuc,giuDenT)",
  "CREATE INDEX IF NOT EXISTS hamgiu_tkd ON hamgiu(tkD,td,giuDenT)",
  "CREATE INDEX IF NOT EXISTS hamgiu_due ON hamgiu(giuDenT)",

  /* NPC dùng chung cả server */
  "CREATE TABLE IF NOT EXISTS npc (key TEXT PRIMARY KEY, data TEXT NOT NULL, t INTEGER NOT NULL)",

  /* bãi phế liệu dùng chung */
  "CREATE TABLE IF NOT EXISTS pl (td TEXT PRIMARY KEY, kl REAL NOT NULL DEFAULT 0, tt REAL NOT NULL DEFAULT 0)",

  /* liên minh */
  `CREATE TABLE IF NOT EXISTS lm (
     ten TEXT PRIMARY KEY, tag TEXT NOT NULL, chu INTEGER NOT NULL, tao INTEGER NOT NULL, mota TEXT
   )`,

  /* đơn xin gia nhập; chủ liên minh phải duyệt trước khi dq.lm thay đổi */
  `CREATE TABLE IF NOT EXISTS lm_xin (
     lm TEXT NOT NULL REFERENCES lm(ten) ON DELETE CASCADE,
     tk INTEGER NOT NULL REFERENCES tk(id) ON DELETE CASCADE,
     khi INTEGER NOT NULL,
     PRIMARY KEY (lm,tk)
   )`,
  "CREATE INDEX IF NOT EXISTS lm_xin_tk ON lm_xin(tk,khi DESC)",

  /* Lệnh chiến tranh của bản gốc nhắm tới một chỉ huy cụ thể. Bên tuyên là
     liên minh (chủ ra lệnh, thành viên hiện tại cùng hưởng quyền) hoặc chính
     tài khoản khi người đó chưa gia nhập liên minh. */
  `CREATE TABLE IF NOT EXISTS chien (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     lmA TEXT REFERENCES lm(ten) ON DELETE CASCADE,
     tkA INTEGER REFERENCES tk(id) ON DELETE CASCADE,
     tkD INTEGER NOT NULL REFERENCES tk(id) ON DELETE CASCADE,
     khi INTEGER NOT NULL,
     CHECK ((lmA IS NULL) <> (tkA IS NULL)),
     CHECK (tkA IS NULL OR tkA<>tkD)
   )`,
  "CREATE UNIQUE INDEX IF NOT EXISTS chien_lm_muctieu ON chien(lmA,tkD) WHERE lmA IS NOT NULL",
  "CREATE UNIQUE INDEX IF NOT EXISTS chien_tk_muctieu ON chien(tkA,tkD) WHERE tkA IS NOT NULL",
  "CREATE INDEX IF NOT EXISTS chien_muctieu ON chien(tkD,khi DESC)",

  /* bảng tin toàn server: ai đánh ai, ai lập liên minh... */
  `CREATE TABLE IF NOT EXISTS bangtin (
     id INTEGER PRIMARY KEY AUTOINCREMENT, khi INTEGER NOT NULL, loai TEXT NOT NULL, noi TEXT NOT NULL
   )`,
  "CREATE INDEX IF NOT EXISTS bangtin_khi ON bangtin(khi DESC)",

  /* phòng chat chung được nguồn ITD xác nhận; kênh riêng liên minh là [SUY LUẬN] */
  `CREATE TABLE IF NOT EXISTS chat (
     id INTEGER PRIMARY KEY AUTOINCREMENT, khi INTEGER NOT NULL,
     tk INTEGER NOT NULL, ten TEXT NOT NULL, lm TEXT,
     kenh TEXT NOT NULL CHECK(kenh IN ('chung','lienminh')), noi TEXT NOT NULL
   )`,
  "CREATE INDEX IF NOT EXISTS chat_kenh ON chat(kenh,khi DESC,id DESC)",
  "CREATE INDEX IF NOT EXISTS chat_lm ON chat(lm,kenh,khi DESC,id DESC)",
  "CREATE INDEX IF NOT EXISTS chat_khi ON chat(khi)",

  /* thống kê trận PvP để tra cứu về sau */
  `CREATE TABLE IF NOT EXISTS tran (
     id INTEGER PRIMARY KEY AUTOINCREMENT, khi INTEGER NOT NULL,
     tkA INTEGER, tkD INTEGER, td TEXT NOT NULL, kq TEXT NOT NULL,
     cuop INTEGER NOT NULL DEFAULT 0, matA INTEGER NOT NULL DEFAULT 0, matD INTEGER NOT NULL DEFAULT 0
   )`,
  "CREATE INDEX IF NOT EXISTS tran_khi ON tran(khi DESC)"
];

var SCHEMA_NANG_CAP = [
  `CREATE TABLE IF NOT EXISTS lm_phieu (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     lm TEXT NOT NULL REFERENCES lm(ten) ON DELETE CASCADE,
     loai TEXT NOT NULL CHECK(loai IN ('tuyenchien','duyet','tuchoi','duoi','bachu')),
     doiTuong INTEGER,
     hetHan INTEGER NOT NULL,
     ketQua TEXT,
     khi INTEGER NOT NULL
   )`,
  "CREATE INDEX IF NOT EXISTS lm_phieu_lm ON lm_phieu(lm,ketQua,hetHan)",
  `CREATE TABLE IF NOT EXISTS lm_phieu_chi_tiet (
     phieuId INTEGER NOT NULL REFERENCES lm_phieu(id) ON DELETE CASCADE,
     tkBau INTEGER NOT NULL REFERENCES tk(id) ON DELETE CASCADE,
     giaTri INTEGER NOT NULL CHECK(giaTri IN (0,1)),
     PRIMARY KEY (phieuId,tkBau)
   )`,
  /* [v7] thị trường chéo đế quốc: đơn bán KL/TA/NL/TP */
  `CREATE TABLE IF NOT EXISTS cho (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     loai TEXT NOT NULL CHECK(loai IN ('sieuthi','tudo')),
     tk INTEGER NOT NULL REFERENCES tk(id) ON DELETE CASCADE,
     res TEXT NOT NULL,
     so INTEGER NOT NULL,
     gia INTEGER NOT NULL,
     khi INTEGER NOT NULL
   )`,
  "CREATE INDEX IF NOT EXISTS cho_loai_khi ON cho(loai,khi)",
  'CREATE INDEX IF NOT EXISTS cho_khop ON cho(loai,res,gia,khi,id)',
  `CREATE TABLE IF NOT EXISTS cho_mua (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     tk INTEGER NOT NULL REFERENCES tk(id) ON DELETE CASCADE,
     loai TEXT NOT NULL CHECK(loai IN ('sieuthi','tudo')), kho TEXT NOT NULL, res TEXT NOT NULL,
     so INTEGER NOT NULL CHECK(so>0), gia INTEGER NOT NULL CHECK(gia BETWEEN 1 AND 1000000), khi INTEGER NOT NULL
   )`,
  'CREATE INDEX IF NOT EXISTS cho_mua_khop ON cho_mua(loai,res,gia DESC,khi,id)',
  'CREATE INDEX IF NOT EXISTS cho_mua_tk ON cho_mua(tk,loai)',
  `CREATE TABLE IF NOT EXISTS cho_cap_ngay (
     ngay INTEGER NOT NULL, nho INTEGER NOT NULL REFERENCES tk(id) ON DELETE CASCADE,
     lon INTEGER NOT NULL REFERENCES tk(id) ON DELETE CASCADE, thu INTEGER NOT NULL,
     PRIMARY KEY(ngay,nho,lon)
   )`,
  `CREATE TABLE IF NOT EXISTS thuong_nhan (
     tk INTEGER PRIMARY KEY REFERENCES tk(id) ON DELETE CASCADE,
     thu INTEGER NOT NULL, luot INTEGER NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS gia_ngay (
     ngay INTEGER NOT NULL, loai TEXT NOT NULL, res TEXT NOT NULL,
     luot INTEGER NOT NULL, so INTEGER NOT NULL, triGia INTEGER NOT NULL,
     PRIMARY KEY (ngay, loai, res)
   )`,
  'CREATE INDEX IF NOT EXISTS dq_lm_diem ON dq(lm,diem)',
  `CREATE TABLE IF NOT EXISTS lm_quy (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     lm TEXT NOT NULL UNIQUE REFERENCES lm(ten) ON DELETE CASCADE,
     soDu INTEGER NOT NULL DEFAULT 0 CHECK(soDu BETWEEN 0 AND 9007199254740991),
     phien INTEGER NOT NULL DEFAULT 0,
     ngay INTEGER, diemDau INTEGER, slDau INTEGER
   )`,
  `CREATE TABLE IF NOT EXISTS lm_so (
     quy INTEGER NOT NULL REFERENCES lm_quy(id) ON DELETE CASCADE,
     phien INTEGER NOT NULL, khi INTEGER NOT NULL, tk INTEGER NOT NULL,
     ten TEXT NOT NULL, nhan TEXT, so INTEGER NOT NULL CHECK(so <> 0),
     PRIMARY KEY (quy,phien)
   )`,
  'CREATE INDEX IF NOT EXISTS lm_so_tuan ON lm_so(quy,khi) WHERE so>0',
  `CREATE TABLE IF NOT EXISTS lm_kho (
     quy INTEGER PRIMARY KEY REFERENCES lm_quy(id) ON DELETE CASCADE,
     metal INTEGER NOT NULL CHECK(metal>=0), crystal INTEGER NOT NULL CHECK(crystal>=0),
     deut INTEGER NOT NULL CHECK(deut>=0), food INTEGER NOT NULL CHECK(food>=0),
     cap INTEGER NOT NULL CHECK(cap BETWEEN 0 AND 3), tuanNhan INTEGER
   )`,
  `CREATE TABLE IF NOT EXISTS lm_kho_tuan (
     quy INTEGER NOT NULL REFERENCES lm_quy(id) ON DELETE CASCADE,
     tk INTEGER NOT NULL,
     tuan INTEGER NOT NULL, rong INTEGER NOT NULL, PRIMARY KEY (quy,tk)
   )`,
  `CREATE TABLE IF NOT EXISTS lm_cong_nghe (
     quy INTEGER PRIMARY KEY REFERENCES lm_quy(id) ON DELETE CASCADE,
     tinhLuyen INTEGER NOT NULL DEFAULT 0 CHECK(tinhLuyen IN (0,1)),
     dieuPhoi INTEGER NOT NULL DEFAULT 0 CHECK(dieuPhoi IN (0,1)),
     khoiCong INTEGER, metal INTEGER NOT NULL DEFAULT 0 CHECK(metal>=0),
     crystal INTEGER NOT NULL DEFAULT 0 CHECK(crystal>=0)
   )`,
  `CREATE TABLE IF NOT EXISTS lm_vai_tro (
     tk INTEGER PRIMARY KEY REFERENCES dq(tk) ON DELETE CASCADE,
     quy INTEGER NOT NULL REFERENCES lm_quy(id) ON DELETE CASCADE,
     vai TEXT NOT NULL CHECK(vai IN ('thuKho','nghienCuu'))
   )`,
  'CREATE INDEX IF NOT EXISTS lm_vai_tro_quy ON lm_vai_tro(quy)',
  `CREATE TRIGGER IF NOT EXISTS lm_roi AFTER UPDATE OF lm ON dq
   WHEN OLD.lm IS NOT NULL AND OLD.lm IS NOT NEW.lm BEGIN
     DELETE FROM lm_vai_tro WHERE tk=OLD.tk;
     UPDATE lm_quy SET phien=phien+1 WHERE lm=OLD.lm;
   END`,
  `CREATE TRIGGER IF NOT EXISTS lm_thay_chu AFTER UPDATE OF chu ON lm WHEN OLD.chu IS NOT NEW.chu BEGIN
     DELETE FROM lm_vai_tro WHERE quy=(SELECT id FROM lm_quy WHERE lm=OLD.ten);
     UPDATE lm_quy SET phien=phien+1 WHERE lm=OLD.ten;
   END`,
  `CREATE TABLE IF NOT EXISTS hop_dong (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     ban INTEGER NOT NULL REFERENCES tk(id) ON DELETE CASCADE,
     mua INTEGER NOT NULL REFERENCES tk(id) ON DELETE CASCADE,
     kho TEXT NOT NULL, res TEXT NOT NULL, so INTEGER NOT NULL, gia INTEGER NOT NULL,
     han INTEGER NOT NULL, CHECK(ban<>mua), UNIQUE(ban,mua,kho,res,so,gia)
   )`,
  'CREATE INDEX IF NOT EXISTS hop_dong_mua ON hop_dong(mua,han)',
  'CREATE INDEX IF NOT EXISTS hop_dong_han ON hop_dong(han)',
  `CREATE TABLE IF NOT EXISTS hop_dong_so (
     id INTEGER PRIMARY KEY,
     ban INTEGER NOT NULL REFERENCES tk(id) ON DELETE CASCADE,
     mua INTEGER NOT NULL REFERENCES tk(id) ON DELETE CASCADE,
     kho TEXT NOT NULL, res TEXT NOT NULL, so INTEGER NOT NULL, gia INTEGER NOT NULL,
     ketQua TEXT NOT NULL CHECK(ketQua IN ('ky','huy','tuChoi','hetHan')), khi INTEGER NOT NULL
   )`,
  'CREATE INDEX IF NOT EXISTS hd_so_ban ON hop_dong_so(ban,khi DESC,id DESC)',
  'CREATE INDEX IF NOT EXISTS hd_so_mua ON hop_dong_so(mua,khi DESC,id DESC)',
  `CREATE TABLE IF NOT EXISTS doi_tac (
     tk INTEGER NOT NULL REFERENCES tk(id) ON DELETE CASCADE,
     doiTac INTEGER NOT NULL REFERENCES tk(id) ON DELETE CASCADE,
     PRIMARY KEY(tk,doiTac), CHECK(tk<>doiTac)
   )`,
  `CREATE TABLE IF NOT EXISTS lm_uoc (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     gui INTEGER NOT NULL REFERENCES lm_quy(id) ON DELETE CASCADE,
     nhan INTEGER NOT NULL REFERENCES lm_quy(id) ON DELETE CASCADE,
     ky INTEGER, han INTEGER NOT NULL, CHECK(gui<>nhan)
   )`,
  'CREATE UNIQUE INDEX IF NOT EXISTS lm_cap ON lm_uoc(MIN(gui,nhan),MAX(gui,nhan))',
  'CREATE INDEX IF NOT EXISTS lm_uoc_gui ON lm_uoc(gui,han)',
  'CREATE INDEX IF NOT EXISTS lm_uoc_nhan ON lm_uoc(nhan,han)',
  `CREATE TABLE IF NOT EXISTS lm_nhat_ky (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     quy INTEGER NOT NULL REFERENCES lm_quy(id) ON DELETE CASCADE,
     khi INTEGER NOT NULL, noi TEXT NOT NULL
   )`,
  'CREATE INDEX IF NOT EXISTS lm_nk_quy ON lm_nhat_ky(quy,id DESC)',
  `CREATE TABLE IF NOT EXISTS lm_moi (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     quy INTEGER NOT NULL REFERENCES lm_quy(id) ON DELETE CASCADE,
     tk INTEGER NOT NULL REFERENCES dq(tk) ON DELETE CASCADE,
     han INTEGER NOT NULL, UNIQUE(quy,tk)
   )`,
  'CREATE INDEX IF NOT EXISTS lm_moi_tk ON lm_moi(tk,han)',
  'CREATE INDEX IF NOT EXISTS lm_moi_han ON lm_moi(han)',
  `CREATE TRIGGER IF NOT EXISTS lm_don_moi AFTER UPDATE OF lm ON dq
   WHEN NEW.lm IS NOT NULL AND NEW.lm IS NOT OLD.lm BEGIN
     DELETE FROM lm_moi WHERE tk=NEW.tk;
     DELETE FROM lm_xin WHERE tk=NEW.tk;
   END`,
  `CREATE TRIGGER IF NOT EXISTS lm_thu_moi AFTER UPDATE OF chu ON lm WHEN NEW.chu IS NOT OLD.chu BEGIN
     DELETE FROM lm_moi WHERE quy=(SELECT id FROM lm_quy WHERE lm=OLD.ten);
   END`,
  `CREATE TABLE IF NOT EXISTS lm_thong_bao (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     quy INTEGER NOT NULL REFERENCES lm_quy(id) ON DELETE CASCADE,
     tacGia TEXT NOT NULL, khi INTEGER NOT NULL, noi TEXT NOT NULL,
     ghim INTEGER NOT NULL DEFAULT 0 CHECK(ghim IN (0,1))
   )`,
  'CREATE UNIQUE INDEX IF NOT EXISTS lm_mot_ghim ON lm_thong_bao(quy) WHERE ghim=1',
  'CREATE INDEX IF NOT EXISTS lm_thong_bao_quy ON lm_thong_bao(quy,id DESC)',
  `CREATE TABLE IF NOT EXISTS lm_bien_dong (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     quy INTEGER NOT NULL REFERENCES lm_quy(id) ON DELETE CASCADE,
     ten TEXT NOT NULL, khi INTEGER NOT NULL, vao INTEGER NOT NULL CHECK(vao IN (0,1))
   )`,
  'CREATE INDEX IF NOT EXISTS lm_bien_dong_quy ON lm_bien_dong(quy,khi DESC,id DESC)',
  `INSERT INTO lm_quy(lm) SELECT ten FROM lm AS team
   WHERE NOT EXISTS (SELECT 1 FROM lm_quy AS q WHERE q.lm=team.ten)`
];
function cotCo(db, bang, cot) {
  return db.prepare('PRAGMA table_info(' + bang + ')').all().some(function (c) { return c.name === cot; });
}

function moDB(duong) {
  duong = duong || process.env.THDC_DB || path.join(__dirname, 'data', 'thdc.db');
  if (duong !== ':memory:') fs.mkdirSync(path.dirname(duong), { recursive: true });
  var db = new sqlite.DatabaseSync(duong);
  SCHEMA.forEach(function (s) { db.exec(s); });
  SCHEMA_NANG_CAP.forEach(function (s) { db.exec(s); });
  if (!cotCo(db, 'lm_quy', 'thue'))
    db.exec('ALTER TABLE lm_quy ADD COLUMN thue INTEGER NOT NULL DEFAULT 0 CHECK(thue BETWEEN 0 AND 10)');
  if (!cotCo(db, 'lm_quy', 'duTru'))
    db.exec('ALTER TABLE lm_quy ADD COLUMN duTru INTEGER NOT NULL DEFAULT 0 CHECK(duTru BETWEEN 0 AND soDu)');
  if (!cotCo(db, 'lm_so', 'loai'))
    db.exec("ALTER TABLE lm_so ADD COLUMN loai TEXT NOT NULL DEFAULT 'quy'");
  for (var cho of ['cho', 'cho_mua']) {
    if (!cotCo(db, cho, 'han')) db.exec('ALTER TABLE ' + cho + ' ADD COLUMN han INTEGER');
    db.exec('CREATE INDEX IF NOT EXISTS ' + cho + '_han ON ' + cho + '(tk,han) WHERE han IS NOT NULL');
  }
  for (var bang of ['hop_dong', 'hop_dong_so']) {
    if (!cotCo(db, bang, 'resDoi')) db.exec('ALTER TABLE ' + bang + ' ADD COLUMN resDoi TEXT');
    if (!cotCo(db, bang, 'soDoi')) db.exec('ALTER TABLE ' + bang + ' ADD COLUMN soDoi INTEGER');
  }
  if (!cotCo(db, 'lm', 'chinhThe'))
    db.exec("ALTER TABLE lm ADD COLUMN chinhThe TEXT NOT NULL DEFAULT 'docTai'");
  if (!cotCo(db, 'lm', 'bacCuAt'))
    db.exec('ALTER TABLE lm ADD COLUMN bacCuAt INTEGER');
  if (!cotCo(db, 'lm', 'tuyen'))
    db.exec("ALTER TABLE lm ADD COLUMN tuyen TEXT NOT NULL DEFAULT 'mo' CHECK(tuyen IN ('mo','moi','dong'))");
  if (!cotCo(db, 'lm', 'diemMin'))
    db.exec('ALTER TABLE lm ADD COLUMN diemMin INTEGER NOT NULL DEFAULT 0 CHECK(diemMin>=0)');
  /* Tự sửa database của các bản cũ: trước khi có bộ máy quản trị, chủ liên
     minh có thể rời/xoá tài khoản mà lm.chu không đổi. Chuyển quyền cho thành
     viên mạnh nhất còn lại rồi xoá các liên minh thực sự không còn ai. */
  db.exec(`UPDATE lm
           SET chu=(SELECT dq.tk FROM dq WHERE dq.lm=lm.ten ORDER BY dq.diem DESC,dq.tk LIMIT 1)
           WHERE NOT EXISTS (SELECT 1 FROM dq WHERE dq.tk=lm.chu AND dq.lm=lm.ten)
             AND EXISTS (SELECT 1 FROM dq WHERE dq.lm=lm.ten);
           DELETE FROM chat
           WHERE kenh='lienminh' AND NOT EXISTS (
             SELECT 1 FROM lm WHERE lm.ten=chat.lm
               AND EXISTS (SELECT 1 FROM dq WHERE dq.lm=lm.ten)
           );
           DELETE FROM lm WHERE NOT EXISTS (SELECT 1 FROM dq WHERE dq.lm=lm.ten);`);
  return db;
}

/* ---------- lớp truy vấn ---------- */
function Kho(duong, options) {
  options = options || {};
  if (duong === ':memory:' && options.allowMemoryDb !== true)
    throw new Error('allowMemoryDb is test-only');
  this.db = moDB(duong);
  this.duong = duong;
  this.clock = options.clock;
  this.logger = options.logger;
  this.onTransaction = typeof options.onTransaction === 'function' ? options.onTransaction : null;
  this.onIdleWait = typeof options.onIdleWait === 'function' ? options.onIdleWait : null;
  this.idleWaiters = [];
  this.transactionDepth = 0;
  this.transactionRollbackOnly = false;
  this.transactionFailure = null;
  this._schedulerFinalizers = null;
  var d = this.db;
  this.q = {
    cauhinhGet: d.prepare('SELECT v FROM cauhinh WHERE k=?'),
    cauhinhSet: d.prepare('INSERT INTO cauhinh(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v'),

    tkTheoTen: d.prepare('SELECT * FROM tk WHERE ten=?'),
    tkTheoId: d.prepare('SELECT * FROM tk WHERE id=?'),
    tkThem: d.prepare('INSERT INTO tk(ten,hienthi,mk,muoi,tao,vaoCuoi) VALUES(?,?,?,?,?,?)'),
    tkVao: d.prepare('UPDATE tk SET vaoCuoi=? WHERE id=?'),
    tkDem: d.prepare('SELECT COUNT(*) n FROM tk'),
    tkDoiMK: d.prepare('UPDATE tk SET mk=?, muoi=? WHERE id=?'),
    tkXoa: d.prepare('DELETE FROM tk WHERE id=?'),
    phienXoaCua: d.prepare('DELETE FROM phien WHERE tk=?'),
    phienXoaKhac: d.prepare('DELETE FROM phien WHERE tk=? AND token<>?'),
    lmDonRong: d.prepare('DELETE FROM lm WHERE (SELECT COUNT(*) FROM dq WHERE dq.lm=lm.ten)=0'),

    phienThem: d.prepare('INSERT INTO phien(token,tk,tao,hetHan) VALUES(?,?,?,?)'),
    phienGet: d.prepare('SELECT * FROM phien WHERE token=?'),
    phienXoa: d.prepare('DELETE FROM phien WHERE token=?'),
    phienDonRac: d.prepare('DELETE FROM phien WHERE hetHan<?'),

    dqGet: d.prepare('SELECT * FROM dq WHERE tk=?'),
    dqThem: d.prepare(
      'INSERT INTO dq(tk,state,diem,diemCT,diemNC,diemHam,diemThu,lastTick,' +
      'keTiep,lm,soHT,capNhat) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)'
    ),
    dqLuu: d.prepare(
      'UPDATE dq SET state=?,diem=?,diemCT=?,diemNC=?,diemHam=?,diemThu=?,lastTick=?,' +
      'keTiep=?,lm=?,soHT=?,capNhat=? WHERE tk=?'
    ),
    dqLuuState: d.prepare('UPDATE dq SET state=?,capNhat=? WHERE tk=?'),
    dqDenHan: d.prepare('SELECT tk FROM dq WHERE keTiep<=? ORDER BY keTiep,tk LIMIT ?'),
    dqXepHang: d.prepare(`SELECT dq.tk, dq.diem, dq.diemCT, dq.diemNC, dq.diemHam, dq.diemThu,
                                 dq.diemCT + dq.diemNC AS diemKT,
                                 dq.lm, dq.soHT, tk.hienthi, tk.vaoCuoi
                          FROM dq JOIN tk ON tk.id=dq.tk
                          ORDER BY CASE WHEN ? = 'kt' THEN dq.diemCT + dq.diemNC ELSE dq.diem END DESC,
                                   dq.tk ASC LIMIT ?`),
    tkTheoHienThi: d.prepare('SELECT * FROM tk WHERE hienthi=? COLLATE NOCASE'),
    dqTheoLM: d.prepare(`SELECT dq.tk, dq.diem, dq.soHT, tk.hienthi FROM dq JOIN tk ON tk.id=dq.tk
                         WHERE dq.lm=? ORDER BY dq.diem DESC`),
    dqTongLM: d.prepare('SELECT lm, COUNT(*) sl, SUM(diem) diem FROM dq WHERE lm IS NOT NULL GROUP BY lm'),

    htXoaCua: d.prepare('DELETE FROM ht WHERE tk=?'),
    htThem: d.prepare(
      'INSERT INTO ht(td,tk,ten,pi,thuDo) VALUES(?,?,?,?,?) ON CONFLICT(td) DO UPDATE SET ' +
      'tk=excluded.tk,ten=excluded.ten,pi=excluded.pi,thuDo=excluded.thuDo'
    ),
    htGet: d.prepare(
      'SELECT ht.*, tk.hienthi, tk.vaoCuoi, dq.diem, dq.lm FROM ht JOIN tk ON tk.id=ht.tk ' +
      'JOIN dq ON dq.tk=ht.tk WHERE ht.td=?'
    ),
    htTrongHe: d.prepare(`SELECT ht.*, tk.hienthi, tk.vaoCuoi, dq.diem, dq.lm FROM ht
                          JOIN tk ON tk.id=ht.tk JOIN dq ON dq.tk=ht.tk WHERE ht.td LIKE ?`),
    htDem: d.prepare('SELECT COUNT(*) n FROM ht'),

    hdXoaCua: d.prepare('DELETE FROM hamdang WHERE tkA=?'),
    hdThem: d.prepare('INSERT INTO hamdang(tkA,fid,tkD,tu,den,nv,denT,tenA,lmA) VALUES(?,?,?,?,?,?,?,?,?)'),
    hdToi: d.prepare(`SELECT d.* FROM hamdang d JOIN ht h ON h.td=d.den
                      WHERE h.tk=? AND d.denT>? ORDER BY d.denT,d.tkA,d.fid`),
    hdGiuDen: d.prepare("SELECT tkA,fid FROM hamdang WHERE den=? AND nv='hold' AND denT<=? ORDER BY tkA,fid"),
    hdDonRac: d.prepare('DELETE FROM hamdang WHERE denT<?'),

    hgXoaCua: d.prepare('DELETE FROM hamgiu WHERE tkA=?'),
    hgThem: d.prepare('INSERT INTO hamgiu(tkA,fid,tkD,tu,td,giuLuc,giuDenT,tiepNLT) VALUES(?,?,?,?,?,?,?,?)'),
    /* `giuLuc<=T<giuDenT`: hạm tới đúng giây T được phòng thủ, hết hạn đúng
       T thì không. JOIN ht + dq làm row cũ mất hiệu lực ngay khi đổi chủ/rời LM. */
    hgTai: d.prepare(`SELECT g.*,tk.hienthi tenA,a.lm lmA
                       FROM hamgiu g
                       JOIN ht h ON h.td=g.td AND h.tk=g.tkD
                       JOIN dq a ON a.tk=g.tkA
                       JOIN dq d0 ON d0.tk=g.tkD
                       JOIN tk ON tk.id=g.tkA
                       WHERE g.tkD=? AND g.td=? AND g.giuLuc<=? AND g.giuDenT>?
                         AND (g.tkA=g.tkD OR (a.lm IS NOT NULL AND a.lm=d0.lm))
                       ORDER BY g.tkA,g.fid`),
    /* Candidate thô để battle tua authoritative trước khi quyết định quyền và
       expiry. Không lọc thời gian/LM ở đây: row stale phải được nạp để hook bắt
       quay về, còn eligibility cuối vẫn là giuLuc<=T<giuDenT. */
    hgCan: d.prepare(`SELECT g.tkA,g.fid
                      FROM hamgiu g
                      WHERE g.td=?
                      ORDER BY g.tkA,g.fid`),
    hgToi: d.prepare(`SELECT g.*,tk.hienthi tenA,a.lm lmA
                       FROM hamgiu g
                       JOIN ht h ON h.td=g.td AND h.tk=g.tkD
                       JOIN dq a ON a.tk=g.tkA
                       JOIN dq d0 ON d0.tk=g.tkD
                       JOIN tk ON tk.id=g.tkA
                       WHERE g.tkD=? AND g.giuLuc<=? AND g.giuDenT>? AND g.tiepNLT>?
                         AND (g.tkA=g.tkD OR (a.lm IS NOT NULL AND a.lm=d0.lm))
                       ORDER BY g.td,g.tkA,g.fid`),
    npcGet: d.prepare('SELECT data FROM npc WHERE key=?'),
    npcSet: d.prepare(
      'INSERT INTO npc(key,data,t) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET ' +
      'data=excluded.data,t=excluded.t'
    ),

    plGet: d.prepare('SELECT kl,tt FROM pl WHERE td=?'),
    plSet: d.prepare(
      'INSERT INTO pl(td,kl,tt) VALUES(?,?,?) ON CONFLICT(td) DO UPDATE SET ' +
      'kl=excluded.kl,tt=excluded.tt'
    ),
    plTrongHe: d.prepare('SELECT td,kl,tt FROM pl WHERE td LIKE ? AND (kl>0 OR tt>0)'),

    lmDS: d.prepare(`SELECT lm.*, tk.hienthi tenChu, (SELECT COUNT(*) FROM dq WHERE dq.lm=lm.ten) sl,
                     (SELECT COALESCE(SUM(diem),0) FROM dq WHERE dq.lm=lm.ten) diem,
                     q.id maLM, q.ngay, q.diemDau, q.slDau FROM lm LEFT JOIN lm_quy q ON q.lm=lm.ten
                     LEFT JOIN tk ON tk.id=lm.chu ORDER BY diem DESC,lm.ten`),
    lmSua: d.prepare('UPDATE lm SET mota=?,tuyen=?,diemMin=? WHERE ten=?'),
    lmMoiTim: d.prepare('SELECT * FROM lm_moi WHERE id=? AND han>?'),
    lmMoiThem: d.prepare('INSERT INTO lm_moi(quy,tk,han) VALUES(?,?,?) ON CONFLICT DO NOTHING'),
    lmMoiDon: d.prepare('DELETE FROM lm_moi WHERE han<=?'),
    lmMoiBo: d.prepare('DELETE FROM lm_moi WHERE id=?'),
    lmMoiGui: d.prepare(`SELECT m.id,m.tk,m.han,tk.hienthi ten FROM lm_moi m JOIN tk ON tk.id=m.tk
                         WHERE m.quy=? AND m.han>? ORDER BY m.id DESC`),
    lmMoiNhan: d.prepare(`SELECT m.id,m.quy,m.han,q.lm ten FROM lm_moi m JOIN lm_quy q ON q.id=m.quy
                          WHERE m.tk=? AND m.han>? ORDER BY m.id DESC`),
    lmTimNguoi: d.prepare('SELECT id FROM tk WHERE hienthi=? COLLATE NOCASE LIMIT 2'),
    lmThongBao: d.prepare(`SELECT id,tacGia,khi,noi,ghim FROM lm_thong_bao
                           WHERE quy=? ORDER BY ghim DESC,id DESC`),
    lmDang: d.prepare('INSERT INTO lm_thong_bao(quy,tacGia,khi,noi) VALUES(?,?,?,?)'),
    lmBoGhim: d.prepare('UPDATE lm_thong_bao SET ghim=0 WHERE quy=? AND ghim=1'),
    lmGhim: d.prepare('UPDATE lm_thong_bao SET ghim=1 WHERE quy=? AND id=?'),
    lmGo: d.prepare('DELETE FROM lm_thong_bao WHERE quy=? AND id=?'),
    lmGhiTV: d.prepare('INSERT INTO lm_bien_dong(quy,ten,khi,vao) SELECT id,?,?,? FROM lm_quy WHERE lm=?'),
    lmLichSuTV: d.prepare(`SELECT ten,khi,vao FROM lm_bien_dong WHERE quy=? ORDER BY khi DESC,id DESC LIMIT 30`),
    lmTuanTV: d.prepare(`SELECT COUNT(*) FILTER(WHERE vao=1) vao,COUNT(*) FILTER(WHERE vao=0) roi
                         FROM lm_bien_dong WHERE quy=? AND khi>? AND khi<=?`),
    lmHoatDong: d.prepare(`SELECT COUNT(*) so,COUNT(*) FILTER(WHERE tk.vaoCuoi>?) ganDay
                           FROM dq JOIN tk ON dq.tk=tk.id WHERE dq.lm=?`),
    quyTao: d.prepare('INSERT INTO lm_quy(lm) VALUES(?)'),
    hdMoi: d.prepare(`INSERT INTO hop_dong(ban,mua,kho,res,so,gia,han) VALUES(?,?,?,?,?,?,?)
                      ON CONFLICT DO NOTHING`),
    hdDoi: d.prepare(`INSERT INTO hop_dong(ban,mua,kho,res,so,gia,han,resDoi,soDoi)
                      VALUES(?,?,?,?,?,0,?,?,?) ON CONFLICT DO NOTHING`),
    hdCho: d.prepare(`SELECT hd.*,a.hienthi tenBan,b.hienthi tenMua FROM hop_dong hd
                      JOIN tk a ON a.id=hd.ban JOIN tk b ON b.id=hd.mua
                      WHERE (hd.ban=? OR hd.mua=?) AND hd.han>? ORDER BY hd.id DESC`),
    hdTim: d.prepare('SELECT * FROM hop_dong WHERE id=? AND han>?'),
    hdDem: d.prepare('SELECT COUNT(*) sl FROM hop_dong WHERE ban=? OR mua=?'),
    hdNhan: d.prepare(`SELECT h.id,h.han,t.hienthi ten FROM hop_dong h JOIN tk t ON t.id=h.ban
                       WHERE h.mua=? AND h.han>? ORDER BY h.han,h.id`),
    hdLuu: d.prepare(`INSERT INTO hop_dong_so(id,ban,mua,kho,res,so,gia,ketQua,khi,resDoi,soDoi)
                      SELECT id,ban,mua,kho,res,so,gia,?,?,resDoi,soDoi FROM hop_dong WHERE id=?`),
    hdLuuHet: d.prepare(`INSERT INTO hop_dong_so(id,ban,mua,kho,res,so,gia,ketQua,khi,resDoi,soDoi)
                         SELECT id,ban,mua,kho,res,so,gia,'hetHan',han,resDoi,soDoi FROM hop_dong WHERE han<=?`),
    hdLichSu: d.prepare(`SELECT hd.*,a.hienthi tenBan,b.hienthi tenMua FROM (
        SELECT id,ban,mua,kho,res,so,gia,ketQua,khi,resDoi,soDoi FROM hop_dong_so WHERE ban=? OR mua=?
        UNION ALL
        SELECT id,ban,mua,kho,res,so,gia,'hetHan',han,resDoi,soDoi FROM hop_dong WHERE (ban=? OR mua=?) AND han<=?
        ORDER BY khi DESC,id DESC LIMIT 30
      ) hd JOIN tk a ON a.id=hd.ban JOIN tk b ON b.id=hd.mua ORDER BY hd.khi DESC,hd.id DESC`),
    hdDon: d.prepare('DELETE FROM hop_dong WHERE han<=?'),
    hdKetThuc: d.prepare('DELETE FROM hop_dong WHERE id=?'),
    doiTacDS: d.prepare(`SELECT t.id,t.hienthi ten FROM doi_tac d JOIN tk t ON t.id=d.doiTac
                         WHERE d.tk=? ORDER BY t.hienthi,t.id`),
    doiTacThem: d.prepare('INSERT INTO doi_tac(tk,doiTac) VALUES(?,?) ON CONFLICT DO NOTHING'),
    doiTacBo: d.prepare('DELETE FROM doi_tac WHERE tk=? AND doiTac=?'),
    uocMoi: d.prepare('INSERT INTO lm_uoc(gui,nhan,han) VALUES(?,?,?) ON CONFLICT DO NOTHING'),
    uocTim: d.prepare('SELECT * FROM lm_uoc WHERE id=? AND han>?'),
    uocDS: d.prepare(`SELECT u.*,a.lm benGui,b.lm benNhan FROM lm_uoc u
                      JOIN lm_quy a ON a.id=u.gui JOIN lm_quy b ON b.id=u.nhan
                      WHERE (u.gui=? OR u.nhan=?) AND u.han>? ORDER BY u.id DESC`),
    uocKy: d.prepare('UPDATE lm_uoc SET ky=?,han=? WHERE id=? AND ky IS NULL'),
    uocBo: d.prepare('DELETE FROM lm_uoc WHERE id=? AND ky IS NULL'),
    uocDon: d.prepare('DELETE FROM lm_uoc WHERE han<=?'),
    uocHieuLuc: d.prepare(`SELECT han FROM lm_uoc WHERE ky<=? AND han>? AND
      MIN(gui,nhan)=MIN((SELECT id FROM lm_quy WHERE lm=?),(SELECT id FROM lm_quy WHERE lm=?)) AND
      MAX(gui,nhan)=MAX((SELECT id FROM lm_quy WHERE lm=?),(SELECT id FROM lm_quy WHERE lm=?))`),
    lmNhatKy: d.prepare('INSERT INTO lm_nhat_ky(quy,khi,noi) SELECT id,?,? FROM lm_quy WHERE lm=?'),
    lmNhatKyDS: d.prepare('SELECT khi,noi FROM lm_nhat_ky WHERE quy=? ORDER BY id DESC LIMIT 30'),
    lmThanhTich: d.prepare(`SELECT COUNT(DISTINCT CASE WHEN so>0 THEN tk END) nguoi,
                            COALESCE(SUM(CASE WHEN so>0 THEN so ELSE 0 END),0) gop,
                            COALESCE(SUM(CASE WHEN so<0 THEN -so ELSE 0 END),0) hoTro
                            FROM lm_so WHERE quy=? AND loai='quy'`),
    quyGet: d.prepare('SELECT id,lm,soDu,phien,thue,duTru FROM lm_quy WHERE lm=?'),
    quyTheoId: d.prepare('SELECT id,lm FROM lm_quy WHERE id=?'),
    quyGhi: d.prepare('UPDATE lm_quy SET soDu=soDu+?,phien=phien+1 WHERE id=? AND phien=?'),
    quyDat: d.prepare('UPDATE lm_quy SET thue=?,duTru=?,phien=phien+1 WHERE id=? AND phien=?'),
    quyXay: d.prepare(`UPDATE lm_quy SET soDu=soDu-?,duTru=duTru-?,phien=phien+1
                       WHERE id=? AND phien=? AND duTru>=?`),
    quyThongKe: d.prepare(`SELECT COALESCE(SUM(so) FILTER(WHERE loai='thue'),0) thue,
                           COALESCE(SUM(-so) FILTER(WHERE loai='xay'),0) xay,
                           COALESCE(SUM(-so) FILTER(WHERE loai='quy' AND so<0),0) chi
                           FROM lm_so WHERE quy=? AND khi>=? AND khi<?`),
    khoHang: d.prepare(`WITH gop AS (
                          SELECT tk,SUM(so) gl FROM lm_so WHERE quy=? AND loai='quy' AND so>0
                          AND khi>=? AND khi<? GROUP BY tk
                        ) SELECT dq.tk,tk.hienthi ten,COALESCE(gt.rong,0) rong,COALESCE(gop.gl,0) gl
                          FROM dq JOIN tk ON tk.id=dq.tk LEFT JOIN gop ON gop.tk=dq.tk
                          LEFT JOIN lm_kho_tuan gt ON gt.quy=? AND gt.tuan=? AND gt.tk=dq.tk
                          WHERE dq.lm=? AND (gt.rong<>0 OR gop.gl>0) ORDER BY rong DESC,gl DESC,dq.tk`),
    lmCongNghe: d.prepare('SELECT tinhLuyen,dieuPhoi,khoiCong,metal,crystal FROM lm_cong_nghe WHERE quy=?'),
    lmLuuCN: d.prepare(`INSERT INTO lm_cong_nghe(quy,tinhLuyen,dieuPhoi,khoiCong,metal,crystal)
                        VALUES(?,?,?,?,?,?) ON CONFLICT(quy) DO UPDATE SET tinhLuyen=excluded.tinhLuyen,
                        dieuPhoi=excluded.dieuPhoi,khoiCong=excluded.khoiCong,metal=excluded.metal,
                        crystal=excluded.crystal`),
    khoLM: d.prepare('SELECT metal,crystal,deut,food,cap,tuanNhan FROM lm_kho WHERE quy=?'),
    khoLuu: d.prepare(`INSERT INTO lm_kho(quy,metal,crystal,deut,food,cap,tuanNhan) VALUES(?,?,?,?,?,?,?)
                       ON CONFLICT(quy) DO UPDATE SET metal=excluded.metal,crystal=excluded.crystal,
                       deut=excluded.deut,food=excluded.food,cap=excluded.cap,
                       tuanNhan=COALESCE(excluded.tuanNhan,tuanNhan)`),
    khoGop: d.prepare(`INSERT INTO lm_kho_tuan(quy,tk,tuan,rong) VALUES(?,?,?,?)
                       ON CONFLICT(quy,tk) DO UPDATE SET tuan=excluded.tuan,
                       rong=excluded.rong+CASE WHEN tuan=excluded.tuan THEN rong ELSE 0 END`),
    khoTuan: d.prepare(`SELECT COUNT(*) FILTER(WHERE gt.rong>=? AND dq.lm=?) nguoi, COALESCE(SUM(gt.rong),0) tong,
                         COALESCE(MAX(gt.rong) FILTER(WHERE gt.tk=?),0) cuaTa
                         FROM lm_kho_tuan gt LEFT JOIN dq ON dq.tk=gt.tk WHERE gt.quy=? AND gt.tuan=?`),
    vaiTroLM: d.prepare('SELECT tk,vai FROM lm_vai_tro WHERE quy=?'),
    vaiGiao: d.prepare(`INSERT INTO lm_vai_tro(quy,tk,vai) VALUES(?,?,?)
                        ON CONFLICT(tk) DO UPDATE SET vai=excluded.vai,quy=excluded.quy`),
    vaiBo: d.prepare('DELETE FROM lm_vai_tro WHERE quy=? AND tk=?'),
    quyThem: d.prepare('INSERT INTO lm_so(quy,phien,khi,tk,ten,nhan,so,loai) VALUES(?,?,?,?,?,?,?,?)'),
    quySo: d.prepare('SELECT khi,ten,nhan,so,loai FROM lm_so WHERE quy=? ORDER BY phien DESC LIMIT 30'),
    quyTuan: d.prepare(`SELECT COALESCE(SUM(so),0) so, COUNT(DISTINCT tk) nguoi,
                        COUNT(DISTINCT ((khi+25200)/86400)) ngay FROM lm_so
                        WHERE quy=? AND loai='quy' AND so>0 AND khi>=? AND khi<?`),
    lmDiemCu: d.prepare('SELECT lm,diem FROM dq WHERE tk=?'),
    lmGhiMoc: d.prepare(`UPDATE lm_quy SET ngay=?, (diemDau,slDau)=(
                         SELECT COALESCE(SUM(diem),0),COUNT(*) FROM dq WHERE dq.lm=lm_quy.lm)
                         WHERE lm=? AND (ngay IS NULL OR ngay<?)`),
    lmGet: d.prepare('SELECT * FROM lm WHERE ten=?'),
    lmTheoTag: d.prepare('SELECT * FROM lm WHERE tag=? COLLATE NOCASE'),
    lmCuaChu: d.prepare('SELECT * FROM lm WHERE chu=?'),
    lmThem: d.prepare('INSERT INTO lm(ten,tag,chu,tao,mota) VALUES(?,?,?,?,?)'),
    lmDoiChu: d.prepare('UPDATE lm SET chu=? WHERE ten=?'),
    lmKeNhi: d.prepare('SELECT tk FROM dq WHERE lm=? AND tk<>? ORDER BY diem DESC,tk LIMIT 1'),
    lmXoa: d.prepare('DELETE FROM lm WHERE ten=?'),
    lmXinGet: d.prepare('SELECT * FROM lm_xin WHERE lm=? AND tk=?'),
    /* [v7] phiếu chính thể */
    phieuThem: d.prepare("INSERT INTO lm_phieu(lm,loai,doiTuong,hetHan,ketQua,khi) VALUES(?,?,?,?,NULL,?)"),
    phieuGet: d.prepare('SELECT * FROM lm_phieu WHERE id=?'),
    phieuMoCua: d.prepare("SELECT * FROM lm_phieu WHERE lm=? AND ketQua IS NULL AND hetHan>? ORDER BY id DESC"),
    phieuDangMoLoai: d.prepare("SELECT * FROM lm_phieu WHERE lm=? AND loai=? AND ketQua IS NULL AND hetHan>?"),
    phieuKetQua: d.prepare('UPDATE lm_phieu SET ketQua=? WHERE id=?'),
    phieuBau: d.prepare('INSERT INTO lm_phieu_chi_tiet(phieuId,tkBau,giaTri) VALUES(?,?,?)'),
    phieuDem: d.prepare('SELECT giaTri,COUNT(*) n FROM lm_phieu_chi_tiet WHERE phieuId=? GROUP BY giaTri'),
    phieuChiTiet: d.prepare('SELECT * FROM lm_phieu_chi_tiet WHERE phieuId=?'),
    phieuDS: d.prepare('SELECT * FROM lm_phieu WHERE lm=? ORDER BY id DESC LIMIT 20'),
    lmDoiChinhThe: d.prepare('UPDATE lm SET chinhThe=? WHERE ten=?'),
    lmDatBacCu: d.prepare('UPDATE lm SET bacCuAt=? WHERE ten=?'),
    lmThanhVienDiem: d.prepare(`SELECT dq.tk, dq.diem, tk.hienthi FROM dq
                                JOIN tk ON tk.id=dq.tk WHERE dq.lm=?
                                ORDER BY dq.diem DESC, dq.tk ASC`),
    /* [v7] thị trường chéo đế quốc */
    choThem: d.prepare('INSERT INTO cho(loai,tk,res,so,gia,khi,han) VALUES(?,?,?,?,?,?,?)'),
    choGet: d.prepare('SELECT * FROM cho WHERE id=?'),
    choCua: d.prepare('SELECT * FROM cho WHERE tk=? ORDER BY id DESC'),
    choMoLoai: d.prepare(`SELECT c.*, tk.hienthi FROM cho c JOIN tk ON tk.id=c.tk
                          WHERE c.loai=? AND c.so>0 AND (c.han IS NULL OR c.han>?)
                          ORDER BY c.khi DESC,c.id DESC LIMIT 60`),
    choCung: d.prepare(`SELECT res,SUM(so) so FROM cho WHERE loai=? AND so>0 AND (han IS NULL OR han>?)
                        GROUP BY res ORDER BY res`),
    choBanKhop: d.prepare(`SELECT * FROM cho WHERE loai=? AND res=? AND tk<>? AND so>0 AND gia<=?
                           AND (han IS NULL OR han>?) ORDER BY gia,khi,id LIMIT 61`),
    choMuaKhop: d.prepare(`SELECT * FROM cho_mua WHERE loai=? AND res=? AND tk<>? AND gia>=?
                           AND (han IS NULL OR han>?) ORDER BY gia DESC,khi,id LIMIT 61`),
    choCau: d.prepare(`SELECT res,SUM(so) so,MAX(gia) gia FROM cho_mua WHERE loai=? AND tk<>?
                       AND (han IS NULL OR han>?) GROUP BY res ORDER BY res`),
    sauBan: d.prepare(`SELECT gia,SUM(so) so FROM cho WHERE loai=? AND res=? AND tk<>? AND so>0
                       AND (han IS NULL OR han>?) GROUP BY gia ORDER BY gia LIMIT 10`),
    sauMua: d.prepare(`SELECT gia,SUM(so) so FROM cho_mua WHERE loai=? AND res=? AND tk<>?
                       AND (han IS NULL OR han>?) GROUP BY gia ORDER BY gia DESC LIMIT 10`),
    giaBanTot: d.prepare(`SELECT gia FROM cho WHERE loai=? AND res=? AND tk<>? AND so>0
                          AND (han IS NULL OR han>?) ORDER BY gia LIMIT 1`),
    giaMuaTot: d.prepare(`SELECT gia FROM cho_mua WHERE loai=? AND res=? AND tk<>?
                          AND (han IS NULL OR han>?) ORDER BY gia DESC LIMIT 1`),
    muaThem: d.prepare('INSERT INTO cho_mua(tk,loai,kho,res,so,gia,khi,han) VALUES(?,?,?,?,?,?,?,?)'),
    muaDem: d.prepare('SELECT COUNT(*) sl FROM cho_mua WHERE tk=?'),
    muaCua: d.prepare(`SELECT id,kho,res,so,gia,khi,han FROM cho_mua WHERE tk=? AND loai=?
                       AND (han IS NULL OR han>?) ORDER BY id DESC`),
    muaTim: d.prepare('SELECT * FROM cho_mua WHERE id=? AND tk=?'),
    muaTru: d.prepare('UPDATE cho_mua SET so=so-? WHERE id=? AND so>?'),
    muaXoa: d.prepare('DELETE FROM cho_mua WHERE id=? AND tk=?'),
    donHetBan: d.prepare('DELETE FROM cho WHERE tk=? AND han<=?'),
    donHetMua: d.prepare('DELETE FROM cho_mua WHERE tk=? AND han<=?'),
    capNgay: d.prepare('SELECT thu FROM cho_cap_ngay WHERE ngay=? AND nho=? AND lon=?'),
    capGhi: d.prepare(`INSERT INTO cho_cap_ngay(ngay,nho,lon,thu) VALUES(?,?,?,?)
                       ON CONFLICT(ngay,nho,lon) DO UPDATE SET thu=thu+excluded.thu`),
    capDon: d.prepare('DELETE FROM cho_cap_ngay WHERE ngay<?'),
    thuongNhan: d.prepare(`INSERT INTO thuong_nhan(tk,thu,luot) VALUES(?,?,1)
                           ON CONFLICT(tk) DO UPDATE SET thu=thu+excluded.thu,luot=luot+1`),
    hangCho: d.prepare(`SELECT t.hienthi ten,n.thu,n.luot FROM thuong_nhan n JOIN tk t ON t.id=n.tk
                        WHERE n.thu>0 ORDER BY n.thu DESC,n.tk LIMIT 200`),
    choTru: d.prepare('UPDATE cho SET so=so-? WHERE id=?'),
    choXoaId: d.prepare('DELETE FROM cho WHERE id=?'),
    giaKhop: d.prepare(`INSERT INTO gia_ngay (ngay,loai,res,luot,so,triGia) VALUES(?,?,?,1,?,?)
                        ON CONFLICT(ngay,loai,res) DO UPDATE SET luot=luot+1,
                        so=so+excluded.so,triGia=triGia+excluded.triGia`),
    giaTheoNgay: d.prepare(`SELECT ngay,loai,res,luot,so,triGia FROM gia_ngay
                            WHERE ngay BETWEEN ? AND ? ORDER BY ngay,loai,res`),
    giaDonCu: d.prepare('DELETE FROM gia_ngay WHERE ngay < ?'),
    lmXinThem: d.prepare('INSERT INTO lm_xin(lm,tk,khi) VALUES(?,?,?)'),
    lmXinXoa: d.prepare('DELETE FROM lm_xin WHERE lm=? AND tk=?'),
    lmXinXoaCua: d.prepare('DELETE FROM lm_xin WHERE tk=?'),
    lmXinCua: d.prepare('SELECT lm,khi FROM lm_xin WHERE tk=? ORDER BY khi DESC'),
    lmXinDS: d.prepare(`SELECT x.lm,x.tk,x.khi,tk.hienthi,dq.diem,dq.soHT
                        FROM lm_xin x JOIN tk ON tk.id=x.tk JOIN dq ON dq.tk=x.tk
                        WHERE x.lm=? ORDER BY x.khi,x.tk`),

    chienGetLM: d.prepare('SELECT * FROM chien WHERE lmA=? AND tkD=?'),
    chienGetTK: d.prepare('SELECT * FROM chien WHERE tkA=? AND tkD=?'),
    chienThemLM: d.prepare('INSERT INTO chien(lmA,tkA,tkD,khi) VALUES(?,NULL,?,?)'),
    chienThemTK: d.prepare('INSERT INTO chien(lmA,tkA,tkD,khi) VALUES(NULL,?,?,?)'),
    chienTheoLM: d.prepare(`SELECT c.*,tk.hienthi tenD,dq.lm lmD
                            FROM chien c JOIN tk ON tk.id=c.tkD JOIN dq ON dq.tk=c.tkD
                            WHERE c.lmA=? ORDER BY c.khi DESC,c.id DESC`),
    chienTheoTK: d.prepare(`SELECT c.*,tk.hienthi tenD,dq.lm lmD
                            FROM chien c JOIN tk ON tk.id=c.tkD JOIN dq ON dq.tk=c.tkD
                            WHERE c.tkA=? ORDER BY c.khi DESC,c.id DESC`),
    chienToi: d.prepare(`SELECT c.*,a.hienthi tenA,adq.lm lmTkA
                         FROM chien c LEFT JOIN tk a ON a.id=c.tkA LEFT JOIN dq adq ON adq.tk=c.tkA
                         WHERE c.tkD=? ORDER BY c.khi DESC,c.id DESC`),

    btThem: d.prepare('INSERT INTO bangtin(khi,loai,noi) VALUES(?,?,?)'),
    btDS: d.prepare('SELECT * FROM bangtin ORDER BY khi DESC, id DESC LIMIT ?'),

    chatThem: d.prepare('INSERT INTO chat(khi,tk,ten,lm,kenh,noi) VALUES(?,?,?,?,?,?)'),
    chatChung: d.prepare(
      "SELECT id,khi,ten,lm,kenh,noi FROM chat WHERE kenh='chung' AND khi>=? " +
      "ORDER BY khi DESC,id DESC LIMIT ?"
    ),
    chatLM: d.prepare(
      "SELECT id,khi,ten,lm,kenh,noi FROM chat WHERE kenh='lienminh' AND lm=? " +
      "AND khi>=? ORDER BY khi DESC,id DESC LIMIT ?"
    ),
    chatLMXoa: d.prepare("DELETE FROM chat WHERE kenh='lienminh' AND lm=?"),
    chatDonRac: d.prepare('DELETE FROM chat WHERE khi<?'),

    tranThem: d.prepare('INSERT INTO tran(khi,tkA,tkD,td,kq,cuop,matA,matD) VALUES(?,?,?,?,?,?,?,?)'),
    tranDS: d.prepare('SELECT * FROM tran ORDER BY khi DESC LIMIT ?')
  };
}

Kho.prototype.cauhinh = function (k, v) {
  if (v === undefined) { var r = this.q.cauhinhGet.get(k); return r ? r.v : null; }
  this.q.cauhinhSet.run(k, String(v));
  return v;
};
Kho.prototype._baoRanh = function () {
  if (this.transactionDepth !== 0) return;
  this.idleWaiters.splice(0).forEach(function (resolve) { resolve(); });
};
Kho.prototype.choRanh = function () {
  var self = this;
  if (self.onIdleWait) self.onIdleWait(self.transactionDepth);
  if (self.transactionDepth === 0) return Promise.resolve();
  return new Promise(function (resolve) { self.idleWaiters.push(resolve); });
};
Kho.prototype.trongGiaoDich = function (f, options) {
  options = options || {};
  var self = this;
  function chayDongBo() {
    var result = f();
    if (result && typeof result.then === 'function') {
      var asyncError = new TypeError('UNIT_OF_WORK_ASYNC');
      asyncError.code = 'UNIT_OF_WORK_ASYNC';
      throw asyncError;
    }
    return result;
  }
  if (this.transactionDepth > 0) {
    this.transactionDepth++;
    try { return chayDongBo(); }
    catch (error) {
      if (!this.transactionRollbackOnly) {
        this.transactionRollbackOnly = true;
        this.transactionFailure = error;
      }
      throw error;
    }
    finally { this.transactionDepth--; }
  }

  var immediate = options.immediate === true;
  this.transactionRollbackOnly = false;
  this.transactionFailure = null;
  this._schedulerFinalizers = [];
  this.db.exec(immediate ? 'BEGIN IMMEDIATE' : 'BEGIN');
  this.transactionDepth = 1;
  try {
    var result;
    try {
      if (this.onTransaction) this.onTransaction(immediate ? 'begin-immediate' : 'begin');
      result = chayDongBo();
      if (this.transactionRollbackOnly) throw this.transactionFailure;
      for (var i = 0; i < this._schedulerFinalizers.length; i++) {
        this._schedulerFinalizers[i]();
        if (this.transactionRollbackOnly) throw this.transactionFailure;
      }
      this.db.exec('COMMIT');
    } catch (error) {
      var failure = this.transactionRollbackOnly ? this.transactionFailure : error;
      try { this.db.exec('ROLLBACK'); } catch (rollbackError) { void rollbackError; }
      this.transactionDepth = 0;
      if (this.onTransaction) {
        try { this.onTransaction('rollback'); } catch (rollbackObserverError) { void rollbackObserverError; }
      }
      throw failure;
    }
    this.transactionDepth = 0;
    if (this.onTransaction) this.onTransaction('commit');
    return result;
  } finally {
    self.transactionDepth = 0;
    self.transactionRollbackOnly = false;
    self.transactionFailure = null;
    self._schedulerFinalizers = null;
    self._baoRanh();
  }
};
Kho.prototype.giaoDich = Kho.prototype.trongGiaoDich;
Kho.prototype.dangKySchedulerFinalizer = function (fn) {
  if (typeof fn !== 'function') throw new Error('SCHEDULER_FINALIZER_INVALID');
  if (this.transactionDepth === 0 || !this._schedulerFinalizers) {
    throw new Error('SCHEDULER_FINALIZER_TRANSACTION_REQUIRED');
  }
  if (this._schedulerFinalizers.indexOf(fn) < 0) this._schedulerFinalizers.push(fn);
};
Kho.prototype.schedulerStatements = function () {
  if (this._schedulerStatements) return this._schedulerStatements;
  var columns = this.db.prepare('PRAGMA table_info(dq)').all().map(function (row) {
    return row.name;
  });
  if (columns.indexOf('revision') < 0) throw new Error('SCHEDULER_SCHEMA_REQUIRED');
  this._schedulerStatements = {dqLuu: this.db.prepare(
    'UPDATE dq SET state=?,diem=?,diemCT=?,diemNC=?,diemHam=?,diemThu=?,' +
    'lastTick=?,keTiep=?,lm=?,soHT=?,capNhat=?,revision=revision+1 WHERE tk=? ' +
    'RETURNING revision'
  )};
  return this._schedulerStatements;
};
Kho.prototype.dong = function () { try { this.db.close(); } catch (e) { } };

module.exports = { Kho: Kho, moDB: moDB, SCHEMA: SCHEMA };

'use strict';

const { G } = require('./rules.js');
const VAI = { thuKho: 'Thủ kho', nghienCuu: 'Trưởng nghiên cứu', thanhVien: 'Thành viên' };
const MUC_TIEU = { moiNguoi: 250, soNguoi: 2, soLuong: 1000 };
const THUONG = { metal: 100, crystal: 100 };
const CAP_MAX = 3;
const NHANH = [
  { id: 'tinhLuyen', ten: 'Tinh luyện', gia: { metal: 200, crystal: 100 },
    tacDung: 'Giảm mục tiêu tiếp tế tuần từ 1.000 xuống 900 đơn vị.' },
  { id: 'dieuPhoi', ten: 'Điều phối', gia: { metal: 200, crystal: 100 },
    tacDung: 'Mở dự án Trạm trung chuyển.' }
];
const TRAM = { gia: 500, can: { metal: 1000, crystal: 500 }, them: 5000 };

function phatTrien(db, quy, cap, tuanNhan, ton) {
  const cn = db.lmCongNghe.get(quy.id) || { tinhLuyen: 0, dieuPhoi: 0, khoiCong: null, metal: 0, crystal: 0 };
  const nhanh = NHANH.map(item => ({ ...item, daHoc: !!cn[item.id],
    duHang: Object.keys(item.gia).every(res => ton[res] >= item.gia[res]) }));
  const daGop = { metal: cn.metal, crystal: cn.crystal };
  const xong = Object.keys(TRAM.can).every(res => daGop[res] === TRAM.can[res]);
  const tram = { ...TRAM, mo: !!cn.dieuPhoi, khoiCong: cn.khoiCong, daGop, xong };
  const huyHieu = [
    { ten: 'Tiên phong', dieuKien: 'Nghiên cứu Kho nén cấp 1', dat: cap >= 1 },
    { ten: 'Đồng lòng', dieuKien: 'Nhận thưởng tiếp tế tuần', dat: tuanNhan !== null },
    { ten: 'Viện liên minh', dieuKien: 'Mở cả hai nhánh công nghệ', dat: nhanh.every(item => item.daHoc) },
    { ten: 'Kiến thiết', dieuKien: 'Hoàn thành Trạm trung chuyển', dat: xong },
    { ten: 'Siêu kho', dieuKien: 'Nghiên cứu Kho nén cấp 3', dat: cap === CAP_MAX }
  ];
  return { nhanh, tram, huyHieu, capLM: 1 + huyHieu.filter(item => item.dat).length };
}

function dauTuan(now) {
  const ngay = G.ngayVN(now);
  return (ngay - (ngay + 3) % 7) * 86400 - 25200;
}

function thongTin(world, tk, quy) {
  const db = world.kho.q;
  const luu = db.khoLM.get(quy.id);
  const { cap, tuanNhan, ...ton } = luu || {
    cap: 0, tuanNhan: null, metal: 0, crystal: 0, deut: 0, food: 0
  };
  const vai = Object.fromEntries(db.vaiTroLM.all(quy.id).map(row => [row.tk, row.vai]));
  const chu = db.lmGet.get(quy.lm).chu;
  const tuan = dauTuan(world.mocHoacGio());
  const hang = db.khoHang.all(quy.id, tuan, tuan + 604800, quy.id, tuan, quy.lm);
  const phat = phatTrien(db, quy, cap, tuanNhan, ton);
  const muc = { ...MUC_TIEU };
  if (phat.nhanh.find(item => item.id === 'tinhLuyen').daHoc) muc.soLuong = 900;
  const tienDo = db.khoTuan.get(MUC_TIEU.moiNguoi, quy.lm, tk, quy.id, tuan);
  const du = tienDo.nguoi >= muc.soNguoi && tienDo.tong >= muc.soLuong;
  const sucChua = 10000 * (cap + 1) + (phat.tram.xong ? TRAM.them : 0);
  const gia = cap < CAP_MAX ? { metal: 500 * 2 ** cap, crystal: 250 * 2 ** cap } : null;
  const thieu = gia && Object.keys(gia).some(res => ton[res] < gia[res]);
  const day = Object.keys(THUONG).some(res => ton[res] + THUONG[res] > sucChua);
  return {
    ton, cap, sucChua, gia, thieu, vai, tenVai: VAI, chu, coKho: !!luu, hang, ...phat,
    duocCap: chu === tk || vai[tk] === 'thuKho',
    duocNghienCuu: chu === tk || vai[tk] === 'nghienCuu',
    nhiemVu: { ...tienDo, ...muc, tuan, du, day, daNhan: tuanNhan !== null && tuanNhan >= tuan, thuong: THUONG }
  };
}

function chuyen(world, tk, quy, kho, dl, now) {
  const db = world.kho.q, cap = dl.loai === 'cap', xay = dl.loai === 'xay';
  const { res, so } = dl;
  if (!G.RES_HANH_TINH.includes(res) || !Number.isSafeInteger(so) || so < 1)
    return 'Chọn tài nguyên hành tinh và số lượng nguyên dương.';
  const nguoi = cap ? dl.nhan : tk;
  if (xay) {
    if (kho.tram.khoiCong === null || kho.tram.xong) return 'Trạm không trong giai đoạn xây dựng.';
    if (!Object.hasOwn(TRAM.can, res) || so > TRAM.can[res] - kho.tram.daGop[res])
      return 'Kiểm tra lại loại và số vật liệu còn thiếu.';
  } else if (cap) {
    if (!kho.duocCap) return 'Chỉ chủ liên minh hoặc thủ kho được cấp hàng.';
    if (!Number.isSafeInteger(nguoi) || nguoi === tk || db.lmDiemCu.get(nguoi)?.lm !== quy.lm)
      return 'Chọn một thành viên khác trong liên minh.';
    if (kho.ton[res] < so) return 'Kho liên minh không đủ hàng.';
    world.tick(nguoi, now);
  } else if (kho.ton[res] + so > kho.sucChua) return 'Kho liên minh không đủ chỗ.';
  const state = world.layStateNoiBo(nguoi);
  if (!state || state.lm?.ten !== quy.lm) return 'Thành viên đã thay đổi.';
  const planet = cap ? state.planets.find(item => item.thuDo) : G.timHanhTinh(state, dl.kho);
  if (!planet) return 'Không tìm thấy kho hành tinh. Chọn lại hành tinh.';
  if (cap && planet.res[res] + so > G.dungTich(planet)[res]) return 'Hành tinh mẹ của người nhận không đủ chỗ.';
  if (!cap && planet.res[res] < so) return 'Kho hành tinh không đủ hàng.';
  const delta = cap ? -so : so;
  if (xay) kho.tram.daGop[res] += so;
  else kho.ton[res] += delta;
  planet.res[res] -= delta;
  const hang = G.so(so) + ' ' + G.byId(G.RES, res).ten;
  if (cap) G.tin(state, 'lm', 'Nhận hàng từ kho liên minh', quy.lm + ' cấp ' + hang + ' tới ' + planet.ten + '.');
  else G.ghi(state, 'Góp ' + hang + ' từ ' + planet.ten + (xay ? ' xây trạm ' : ' vào kho ') + quy.lm + '.');
  world.luu(nguoi, state, { mutation: world._schedulerMutation });
  db.khoGop.run(quy.id, nguoi, kho.nhiemVu.tuan, delta);
  kho.noi = (cap ? 'cấp cho ' + state.ten + ' ' : 'góp vào kho ') + hang + '.';
  if (xay) {
    kho.noi = 'góp ' + hang + ' xây Trạm trung chuyển.';
    if (Object.keys(TRAM.can).every(key => kho.tram.daGop[key] === TRAM.can[key]))
      kho.noi += ' Trạm hoàn thành, mỗi loại chứa thêm ' + G.so(TRAM.them) + ' đơn vị.';
  }
  return null;
}

function giaoDich(world, tk, dl) {
  world._schedulerActive(world._schedulerMutation);
  const db = world.kho.q, now = world.mocHoacGio();
  const ten = db.lmDiemCu.get(tk)?.lm;
  const quy = ten && db.quyGet.get(ten);
  if (!quy) return 'Cần gia nhập liên minh trước.';
  if (quy.id !== dl?.quy || quy.phien !== dl.phien) return 'Liên minh đã thay đổi. Xem lại kho và thử lại.';
  const kho = thongTin(world, tk, quy);
  const { ton, gia, nhiemVu, tram, nhanh } = kho;
  const nguoi = db.tkTheoId.get(tk).hienthi;
  if (dl.loai === 'nganSach') {
    if (kho.chu !== tk) return 'Chỉ chủ liên minh được đặt ngân sách.';
    if (!Number.isSafeInteger(dl.thue) || dl.thue < 0 || dl.thue > 10) return 'Thuế phải là số nguyên từ 0 đến 10%.';
    if (!Number.isSafeInteger(dl.duTru) || dl.duTru < 0 || dl.duTru > Math.min(quy.soDu, TRAM.gia) ||
        (tram.khoiCong !== null && dl.duTru)) return 'Kiểm tra số dư và phần dành cho dự án chưa khởi công.';
    if (quy.thue === dl.thue && quy.duTru === dl.duTru) return 'Ngân sách chưa thay đổi.';
    if (!db.quyDat.run(dl.thue, dl.duTru, quy.id, quy.phien).changes) throw new Error('QUY_CONFLICT');
    db.lmNhatKy.run(now, nguoi + ' đặt thuế chuyển tiền ' + dl.thue + '%, dành ' +
      G.so(dl.duTru) + ' GL xây trạm.', ten);
    return null;
  }
  if (dl.loai === 'khoiCong') {
    if (kho.chu !== tk) return 'Chỉ chủ liên minh được khởi công.';
    if (!tram.mo || tram.khoiCong !== null) return 'Cần nghiên cứu Điều phối và chưa khởi công trạm.';
    if (quy.duTru < TRAM.gia) return 'Chưa dành đủ ngân sách xây trạm.';
    if (!db.quyXay.run(TRAM.gia, TRAM.gia, quy.id, quy.phien, TRAM.gia).changes) throw new Error('QUY_CONFLICT');
    db.quyThem.run(quy.id, quy.phien + 1, now, tk, nguoi, null, -TRAM.gia, 'xay');
    tram.khoiCong = now;
    kho.noi = 'khởi công Trạm trung chuyển, chi ' + G.so(TRAM.gia) + ' GL.';
  } else if (dl.loai === 'phanQuyen') {
    if (kho.chu !== tk) return 'Chỉ chủ liên minh được phân quyền.';
    if (!Number.isSafeInteger(dl.tk) || dl.tk === tk || db.lmDiemCu.get(dl.tk)?.lm !== ten)
      return 'Chọn một thành viên khác trong liên minh.';
    if (typeof dl.vai !== 'string' || !Object.hasOwn(VAI, dl.vai)) return 'Vai trò không hợp lệ.';
    if ((kho.vai[dl.tk] || 'thanhVien') === dl.vai) return 'Thành viên đã giữ vai trò này.';
    if (dl.vai === 'thanhVien') db.vaiBo.run(quy.id, dl.tk);
    else db.vaiGiao.run(quy.id, dl.tk, dl.vai);
    kho.noi = 'đổi vai trò của ' + db.tkTheoId.get(dl.tk).hienthi + ' thành ' + VAI[dl.vai] + '.';
  } else if (dl.loai === 'nhanh') {
    if (!kho.duocNghienCuu) return 'Chỉ chủ liên minh hoặc trưởng nghiên cứu được nâng cấp.';
    const muc = nhanh.find(item => item.id === dl.id);
    if (!muc || muc.daHoc || !kho.cap) return 'Kiểm tra nhánh nghiên cứu và cấp Kho nén.';
    if (!muc.duHang) return 'Kho chưa đủ tài nguyên nghiên cứu.';
    for (const res of Object.keys(muc.gia)) ton[res] -= muc.gia[res];
    muc.daHoc = true;
    kho.noi = 'nghiên cứu ' + muc.ten + ' (−' + G.so(muc.gia.metal) + ' KL, −' + G.so(muc.gia.crystal) + ' TA).';
  } else if (dl.loai === 'nghienCuu') {
    if (!kho.duocNghienCuu) return 'Chỉ chủ liên minh hoặc trưởng nghiên cứu được nâng cấp.';
    if (!gia) return 'Đã đạt cấp nghiên cứu tối đa.';
    if (kho.thieu) return 'Kho chưa đủ tài nguyên nghiên cứu.';
    for (const res of Object.keys(gia)) ton[res] -= gia[res];
    kho.cap++;
    kho.noi = 'nghiên cứu Kho nén cấp ' + kho.cap + ' (−' + G.so(gia.metal) + ' KL, −' + G.so(gia.crystal) + ' TA).';
  } else if (dl.loai === 'thuong') {
    if (dl.tuan !== nhiemVu.tuan) return 'Đã sang tuần mới. Xem lại nhiệm vụ.';
    if (nhiemVu.daNhan) return 'Liên minh đã nhận thưởng tuần này.';
    if (!nhiemVu.du) return 'Chưa đạt cả hai mục tiêu tiếp tế.';
    if (nhiemVu.day) return 'Kho chưa đủ chỗ. Cấp bớt hàng hoặc nâng cấp kho.';
    for (const res of Object.keys(THUONG)) ton[res] += THUONG[res];
    kho.noi = 'nhận thưởng chung (+' + THUONG.metal + ' KL, +' + THUONG.crystal + ' TA) vào kho.';
  } else if (dl.loai === 'gop' || dl.loai === 'cap' || dl.loai === 'xay') {
    const loi = chuyen(world, tk, quy, kho, dl, now);
    if (loi) return loi;
  } else return 'Lệnh kho không hợp lệ.';
  if (dl.loai !== 'khoiCong' && !db.quyGhi.run(0, quy.id, quy.phien).changes) throw new Error('KHO_LM_CONFLICT');
  if (['nhanh', 'khoiCong', 'xay'].includes(dl.loai)) {
    const daHoc = Object.fromEntries(nhanh.map(item => [item.id, Number(item.daHoc)]));
    db.lmLuuCN.run(quy.id, daHoc.tinhLuyen, daHoc.dieuPhoi, tram.khoiCong, tram.daGop.metal, tram.daGop.crystal);
  }
  if (dl.loai !== 'phanQuyen') {
    db.khoLuu.run(quy.id, ton.metal, ton.crystal, ton.deut, ton.food, kho.cap,
      dl.loai === 'thuong' ? nhiemVu.tuan : null);
  }
  db.lmNhatKy.run(now, nguoi + ' ' + kho.noi, ten);
  return null;
}

module.exports = { dauTuan, thongTin, giaoDich };

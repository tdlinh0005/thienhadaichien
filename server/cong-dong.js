'use strict';

const NGAY = 86400;
const LM_STALE = 'Liên minh đã thay đổi. Mở lại biểu mẫu và kiểm tra trước khi lưu.';

function dieuKien(lm, diem, moi) {
  if (lm.tuyen === 'dong') return 'Liên minh đang tạm đóng tuyển thành viên.';
  if (lm.tuyen === 'moi' && !moi) return 'Liên minh chỉ nhận thành viên có lời mời.';
  if (diem < lm.diemMin) return 'Chưa đủ ' + lm.diemMin + ' điểm để gia nhập.';
  return null;
}

function noiBo(db, quy, now, laChu) {
  const tu = now - 7 * NGAY;
  return {
    daMoi: laChu ? db.lmMoiGui.all(quy.id, now) : [],
    thongBao: db.lmThongBao.all(quy.id),
    lichSu: db.lmLichSuTV.all(quy.id),
    hoatDong: { ...db.lmHoatDong.get(tu, quy.lm), ...db.lmTuanTV.get(quy.id, tu, now) }
  };
}

function traLoi(world, tk, dl, now) {
  const db = world.kho.q;
  const moi = Number.isSafeInteger(dl.id) && db.lmMoiTim.get(dl.id, now);
  if (!moi || moi.tk !== tk || moi.quy !== dl.quy) return 'Lời mời không còn hiệu lực.';
  if (dl.loai === 'tuChoi') {
    db.lmMoiBo.run(moi.id);
    return null;
  }
  const quy = db.quyTheoId.get(moi.quy);
  const dq = db.lmDiemCu.get(tk);
  if (!dq || dq.lm) return 'Chỉ người chưa gia nhập liên minh mới có thể nhận lời.';
  const loi = dieuKien(db.lmGet.get(quy.lm), dq.diem, true);
  if (loi) return loi;
  const ketQua = world.hanhDong(tk, 'lmvao', { ten: quy.lm });
  if (ketQua.loi || !ketQua.st) return ketQua.loi || 'Không thể gia nhập liên minh.';
  db.btThem.run(now, 'lm', ketQua.st.ten + ' gia nhập ' + quy.lm + ' theo lời mời.');
  return null;
}

function guiMoi(db, lm, quy, den, now) {
  if (typeof den !== 'string' || !den.trim() || den.length > 24) return 'Nhập tên chỉ huy hoặc #ID.';
  den = den.trim();
  const ds = /^#\d+$/.test(den) ? [{ id: Number(den.slice(1)) }] : db.lmTimNguoi.all(den);
  if (ds.length > 1) return 'Nhiều chỉ huy trùng tên. Dùng #ID để chọn đúng người.';
  const tk = ds[0]?.id;
  const dq = Number.isSafeInteger(tk) && db.lmDiemCu.get(tk);
  if (!dq) return 'Không tìm thấy chỉ huy.';
  if (dq.lm) return 'Chỉ huy này đã có liên minh.';
  const loi = dieuKien(lm, dq.diem, true);
  if (loi) return loi;
  db.lmMoiDon.run(now);
  if (db.lmMoiGui.all(quy.id, now).length >= 20 || db.lmMoiNhan.all(tk, now).length >= 20)
    return 'Mỗi bên chỉ được có 20 lời mời đang chờ.';
  if (!db.lmMoiThem.run(quy.id, tk, now + 3 * NGAY).changes) return 'Đã có lời mời đang chờ.';
  return null;
}

function quanLy(world, tk, dl) {
  world._schedulerActive(world._schedulerMutation);
  const db = world.kho.q, now = world.mocHoacGio();
  if (dl?.loai === 'nhan' || dl?.loai === 'tuChoi') return traLoi(world, tk, dl, now);
  const lm = db.lmCuaChu.get(tk);
  if (!lm || db.lmDiemCu.get(tk)?.lm !== lm.ten) return 'Chỉ chủ liên minh được quản lý cộng đồng.';
  const quy = db.quyGet.get(lm.ten);
  if (!quy || dl?.quy !== quy.id || dl.phien !== quy.phien) return LM_STALE;
  const tacGia = db.tkTheoId.get(tk).hienthi;
  if (dl.loai === 'hoSo') {
    if (typeof dl.mota !== 'string' || dl.mota.length > 240 || !['mo', 'moi', 'dong'].includes(dl.tuyen) ||
        !Number.isSafeInteger(dl.diemMin) || dl.diemMin < 0 || dl.diemMin > 1e12)
      return 'Mô tả tối đa 240 ký tự, chọn chế độ tuyển và nhập điểm tối thiểu từ 0 đến 1.000 tỷ.';
    db.lmSua.run(dl.mota.trim(), dl.tuyen, dl.diemMin, lm.ten);
    db.lmNhatKy.run(now, tacGia + ' cập nhật hồ sơ và điều kiện tuyển.', lm.ten);
  } else if (dl.loai === 'moi') {
    const loi = guiMoi(db, lm, quy, dl.den, now);
    if (loi) return loi;
  } else if (dl.loai === 'rut') {
    const moi = Number.isSafeInteger(dl.id) && db.lmMoiTim.get(dl.id, now);
    if (!moi || moi.quy !== quy.id) return 'Lời mời không còn hiệu lực.';
    db.lmMoiBo.run(moi.id);
  } else if (['dang', 'ghim', 'boGhim', 'go'].includes(dl.loai)) {
    const loi = bangTin(db, quy, tacGia, dl, now);
    if (loi) return loi;
  } else return 'Lệnh cộng đồng không hợp lệ.';
  if (!db.quyGhi.run(0, quy.id, quy.phien).changes) throw new Error('LM_CONFLICT');
  return null;
}

function bangTin(db, quy, tacGia, dl, now) {
  const ds = db.lmThongBao.all(quy.id);
  if (dl.loai === 'dang') {
    if (typeof dl.noi !== 'string' || !dl.noi.trim() || dl.noi.length > 500)
      return 'Nội dung thông báo cần từ 1 đến 500 ký tự.';
    if (ds.length >= 10) return 'Đã có 10 thông báo. Gỡ một thông báo cũ trước khi đăng.';
    db.lmDang.run(quy.id, tacGia, now, dl.noi.trim());
    return null;
  }
  const muc = ds.find(row => row.id === dl.id);
  if (!muc) return 'Thông báo không còn tồn tại.';
  if (dl.loai === 'go') db.lmGo.run(quy.id, muc.id);
  else if (dl.loai === 'boGhim' && muc.ghim) db.lmBoGhim.run(quy.id);
  else if (dl.loai === 'ghim' && !muc.ghim) {
    db.lmBoGhim.run(quy.id);
    db.lmGhim.run(quy.id, muc.id);
  } else return 'Kiểm tra lại thông báo đang ghim.';
  return null;
}

module.exports = { dieuKien, noiBo, quanLy, LM_STALE };

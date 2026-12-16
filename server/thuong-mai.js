'use strict';

const { G } = require('./rules.js');

function soCho(st) {
  if (!st.thuongMai) st.thuongMai = { ds: [], von: {}, thu: 0, chi: 0, lai: 0, luot: 0, luotDoi: 0 };
  return st.thuongMai;
}

function ghiNgay(so, dong) {
  const ngay = G.ngayVN(dong.khi);
  const ds = so.theoNgay ||= [];
  if (ds[0]?.ngay !== ngay) {
    ds.unshift({ ngay, thu: 0, chi: 0, lai: 0, luot: 0, doi: 0 });
    while (ds.at(-1).ngay < ngay - 30) ds.pop();
  }
  const moc = ds[0];
  if (dong.ben === 'doi') moc.doi++;
  else {
    moc.luot++;
    if (dong.ben === 'mua') moc.chi += dong.tong;
    else moc.thu += dong.thu;
    moc.lai += dong.lai || 0;
  }
}

function ghi(st, dong) {
  const so = soCho(st);
  dong.khi = st.now;
  so.ds.unshift(dong);
  if (so.ds.length > 60) so.ds.length = 60;
  capNhatVon(st, so, dong);
  ghiNgay(so, dong);
}

function capNhatVon(st, so, dong) {
  if (dong.ben === 'doi') {
    so.luotDoi++;
    G.datHuyHieu(st, 'traoDoi');
    return;
  }
  so.luot++;
  if (so.luot >= 10) G.datHuyHieu(st, 'thuongDoan');
  if (dong.ben === 'mua') {
    const von = so.von[dong.res] || { so: 0, gl: 0 };
    so.von[dong.res] = { so: von.so + dong.so, gl: von.gl + dong.tong };
    so.chi += dong.tong;
    return;
  }
  so.thu += dong.thu;
  const von = so.von[dong.res];
  if (!von?.so) return;
  const soBan = Math.min(von.so, dong.so);
  const giaVon = Number(BigInt(von.gl) * BigInt(soBan) / BigInt(von.so));
  const thu = Number(BigInt(dong.thu) * BigInt(soBan) / BigInt(dong.so));
  von.gl -= giaVon;
  von.so -= soBan;
  so.lai += thu - giaVon;
  dong.banLai = soBan;
  dong.lai = thu - giaVon;
}

function ghiKhop(mua, ban, loai, res, so, gia, thu, diem) {
  const dong = { loai, res, so, gia, tong: so * gia };
  ghi(mua, { ...dong, ben: 'mua', ten: ban.ten });
  ghi(ban, { ...dong, ben: 'ban', ten: mua.ten, thu, diem });
}

function tinhHang(kho, ngay, ban, mua, res, gia, thu) {
  if (gia > G.giaGoc(res) * 10) return 0;
  const nho = Math.min(ban, mua), lon = Math.max(ban, mua);
  const daTinh = kho.capNgay.get(ngay, nho, lon)?.thu || 0;
  const diem = Math.min(thu, Math.max(0, 100000 - daTinh));
  if (diem > 0) kho.capGhi.run(ngay, nho, lon, diem);
  return diem;
}

function canhGia(world, tk, dl) {
  const { loai, res, ben, gia } = dl;
  if (!['tudo', 'sieuthi'].includes(loai) || !G.RES_HANH_TINH.includes(res) || !['mua', 'ban'].includes(ben))
    return 'Chọn chợ, tài nguyên và chiều giao dịch.';
  if (gia !== null && (!Number.isSafeInteger(gia) || gia <= 0 || gia > 1000000))
    return 'Ngưỡng giá phải từ 1 đến 1.000.000 GL.';
  const st = world.layStateNoiBo(tk);
  st.canhGia = (st.canhGia || []).filter(row => row.loai !== loai || row.res !== res || row.ben !== ben);
  if (gia !== null) st.canhGia.push({ loai, res, ben, gia });
  world.luu(tk, st);
  return null;
}

function nhacGia(kho, tk, ds, now) {
  const nhac = [];
  for (const row of ds || []) {
    const mua = row.ben === 'mua';
    const lenh = (mua ? kho.giaBanTot : kho.giaMuaTot).get(row.loai, row.res, tk, now);
    if (lenh && (mua ? lenh.gia <= row.gia : lenh.gia >= row.gia)) nhac.push({ ...row, tot: lenh.gia });
  }
  return nhac;
}

function doSau(kho, tk, loai, now) {
  return G.RES_HANH_TINH.map(res => ({ res, mua: kho.sauMua.all(loai, res, tk, now),
    ban: kho.sauBan.all(loai, res, tk, now) }));
}

function doiHang(ban, mua, khoBan, khoMua, hd) {
  if (khoMua.res[hd.resDoi] < hd.soDoi) return 'Kho nhận không đủ hàng để đổi.';
  function chuyen(st, kho, ten, res, so, resDoi, soDoi) {
    kho.res[res] -= so;
    kho.giaoHang = kho.giaoHang || [];
    kho.giaoHang.push({ res: resDoi, so: soDoi, xongAt: st.now + G.KINH_TE_V1.giaoHangGiay });
    ghi(st, { loai: 'hopdong', ben: 'doi', ten, res, so, resDoi, soDoi });
    G.tin(st, 'tiepte', 'Trao đổi #' + hd.id + ' · ' + ten, 'Đã gửi ' + G.so(so) + ' ' +
      G.byId(G.RES, res).ten + '. Nhận ' + G.so(soDoi) + ' ' + G.byId(G.RES, resDoi).ten + ' sau 6 giờ.');
  }
  chuyen(ban, khoBan, mua.ten, hd.res, hd.so, hd.resDoi, hd.soDoi);
  chuyen(mua, khoMua, ban.ten, hd.resDoi, hd.soDoi, hd.res, hd.so);
  return null;
}

function giuTien(st, gl) {
  st.galana -= gl;
  G.ghiSo(st, gl > 0 ? 'giuCho' : 'hoanCho', -gl);
}

function giaiPhong(st, lenh, so) {
  if (lenh.han) {
    const giu = st.giuCho?.find(row => row.id === lenh.id);
    if (!giu || giu.han !== lenh.han || giu.tien !== lenh.so * lenh.gia) throw new Error('CHO_ESCROW_CONFLICT');
    giu.tien -= so * lenh.gia;
    if (!giu.tien) st.giuCho.splice(st.giuCho.indexOf(giu), 1);
  }
  giuTien(st, -so * lenh.gia);
}

function huyMua(world, tk, id) {
  const kho = world.kho.q, lenh = kho.muaTim.get(id, tk);
  if (!lenh || (lenh.han && lenh.han <= world.mocHoacGio())) return 'Không còn lệnh mua này của bạn.';
  const st = world.layStateNoiBo(tk), gl = lenh.gia * lenh.so;
  if (!Number.isSafeInteger(Math.floor(st.galana) + gl)) return 'Vượt giới hạn số dư.';
  if (!kho.muaXoa.run(id, tk).changes) throw new Error('CHO_MUA_CONFLICT');
  giaiPhong(st, lenh, lenh.so);
  world.luu(tk, st);
  return null;
}

function khop(world, taiKhoan, ban, mua, pi, don, so, gia) {
  const kho = world.kho.q, benMua = taiKhoan.get(mua), benBan = taiKhoan.get(ban);
  const loai = don.loai, res = don.res, tong = so * gia;
  const lo = { loai, res, gia, soConLai: so };
  const loi = G.muaDon(benMua, pi, lo, so);
  if (loi) throw new Error('CHO_KHOP_INVALID: ' + loi);
  const thu = lo.thuNhap;
  if (loai === 'sieuthi') G.ghiThueDauTu(benBan, tong - thu);
  benBan.galana += thu;
  G.ghiSo(benBan, 'ban', thu);
  don.soConLai -= so;
  don.daBan = (don.daBan || 0) + so;
  don.thuNhap = (don.thuNhap || 0) + thu;
  if (don.choId) {
    const kq = don.soConLai ? kho.choTru.run(so, don.choId) : kho.choXoaId.run(don.choId);
    if (!kq.changes) throw new Error('CHO_BAN_CONFLICT');
  }
  if (!don.soConLai) benBan.choDon.splice(benBan.choDon.indexOf(don), 1);
  const ngay = G.ngayVN(world.mocHoacGio());
  kho.giaKhop.run(ngay, loai, res, so, tong);
  const diem = tinhHang(kho, ngay, ban, mua, res, gia, thu);
  kho.thuongNhan.run(ban, diem);
  ghiKhop(benMua, benBan, loai, res, so, gia, thu, diem);
  const hang = G.so(so) + ' ' + G.byId(G.RES, res).ten;
  G.tin(benBan, 'tiepte', 'Bán được ' + hang, 'Nhận ' + G.so(thu) + ' Galana sau thuế từ ' + benMua.ten + '.');
  G.tin(benMua, 'tiepte', 'Mua ' + hang + ' từ ' + benBan.ten,
    'Trả ' + G.so(tong) + ' Galana' + (loai === 'tudo' ? '; hàng về sau 6 giờ.' : '.'));
}

function giaoDich(world, tk, ben, dl) {
  const kho = world.kho.q, now = world.mocHoacGio();
  const ngay = ben === 'ngay', ban = ben === 'ban';
  const gio = dl.gio === undefined ? 0 : dl.gio;
  if (![0, 6, 24, 72, 168].includes(gio)) return 'Chọn thời hạn có sẵn hoặc không giới hạn.';
  const han = gio ? now + gio * 3600 : null;
  const hang = ngay && kho.choGet.get(dl.id);
  if (ngay && (!hang || hang.so <= 0 || (hang.han && hang.han <= now))) return 'Đơn không còn hiệu lực.';
  if (ngay && hang.tk === tk) return 'Không thể tự mua đơn của chính mình.';
  const { loai, res } = hang || dl;
  if (!['tudo', 'sieuthi'].includes(loai) || !G.RES_HANH_TINH.includes(res)) return 'Chọn lại chợ và tài nguyên.';
  const gia = ngay ? hang.gia : loai === 'sieuthi' ? G.giaGoc(res) : dl.gia;
  const so = ngay ? Math.min(hang.so, dl.so) : dl.so;
  if (!Number.isSafeInteger(so) || so <= 0 || !Number.isSafeInteger(gia) || gia < 1 || gia > 1000000 ||
      so * gia > 1e12) return 'Số lượng và giá phải là số nguyên dương, tổng tối đa 1.000 tỷ GL.';
  const st = world.layStateNoiBo(tk), pi = dl.pi ?? 0;
  if (!Number.isInteger(pi) || !st.planets[pi]) return 'Hành tinh không tồn tại.';
  if (dl.kho !== undefined && dl.kho !== G.tdKey(st.planets[pi].c)) return 'Chọn lại kho nhận hàng.';
  if (ban && st.planets[pi].res[res] < so) return 'Kho bán không đủ hàng.';
  if (!ban && st.galana < so * gia) return 'Cần ' + G.so(so * gia) + ' Galana.';
  const doiUng = ban ? kho.choMuaKhop : kho.choBanKhop;
  const ds = ngay ? [hang] : doiUng.all(loai, res, tk, gia, now);
  const lenh = [], taiKhoan = new Map([[tk, st]]);
  let con = so;
  for (const row of ds) {
    if (!con) break;
    if (lenh.length >= 60) return 'Lệnh khớp hơn 60 đơn. Hãy chia nhỏ số lượng.';
    const sl = Math.min(row.so, con);
    lenh.push({ row, sl });
    con -= sl;
  }
  if (con && !ban && kho.muaDem.get(tk).sl >= G.KINH_TE_V1.donToiDaMo) return 'Đã mở tối đa 20 lệnh mua.';
  for (const { row } of lenh) {
    if (!taiKhoan.has(row.tk)) taiKhoan.set(row.tk, world.tick(row.tk, now));
  }
  const duKien = new Map();
  for (const muc of lenh) {
    const { row, sl } = muc, doiTac = taiKhoan.get(row.tk);
    if (!doiTac) return 'Đối tác không còn trong vũ trụ.';
    if (ban) {
      const viTri = doiTac.planets.findIndex(planet => G.tdKey(planet.c) === row.kho);
      muc.pi = viTri < 0 ? 0 : viTri;
      if (!Number.isSafeInteger(Math.floor(doiTac.galana) + sl * row.gia)) return 'Vượt giới hạn số dư.';
    } else {
      muc.don = doiTac.choDon.find(don => don.choId === row.id);
      if (!muc.don || muc.don.soConLai !== row.so || muc.don.gia !== row.gia ||
          muc.don.res !== res || muc.don.loai !== loai) return 'Đơn bán đã thay đổi. Hãy tải lại chợ.';
    }
    const chu = ban ? st : doiTac;
    const tong = (duKien.get(chu) || 0) + sl * row.gia;
    if (!Number.isSafeInteger(Math.floor(chu.galana) + tong)) return 'Vượt giới hạn số dư.';
    duKien.set(chu, tong);
  }
  let donMoi;
  if (ban) {
    const loi = G.dangBan(st, pi, loai, res, so, gia);
    if (loi) return loi;
    donMoi = st.choDon.at(-1);
  }
  for (const { row, sl, don, pi: nhan } of lenh) {
    if (ban) {
      const kq = sl === row.so ? kho.muaXoa.run(row.id, row.tk) : kho.muaTru.run(sl, row.id, sl);
      if (!kq.changes) throw new Error('CHO_MUA_CONFLICT');
      giaiPhong(taiKhoan.get(row.tk), row, sl);
      khop(world, taiKhoan, tk, row.tk, nhan, donMoi, sl, row.gia);
    } else khop(world, taiKhoan, row.tk, tk, pi, don, sl, row.gia);
  }
  if (lenh.length) {
    kho.giaDonCu.run(G.ngayVN(now) - 29);
    kho.capDon.run(G.ngayVN(now));
  }
  if (con && ban) {
    donMoi.choId = kho.choThem.run(loai, tk, res, con, gia, now, han).lastInsertRowid;
    if (han) donMoi.han = han;
  }
  if (con && !ban) {
    giuTien(st, con * gia);
    const id = kho.muaThem.run(tk, loai, G.tdKey(st.planets[pi].c), res, con, gia, now, han).lastInsertRowid;
    if (han) (st.giuCho ||= []).push({ id, han, tien: con * gia });
  }
  for (const [id, state] of taiKhoan) world.luu(id, state);
  return null;
}

module.exports = { giaoDich, huyMua, ghiKhop, doiHang, canhGia, nhacGia, doSau };

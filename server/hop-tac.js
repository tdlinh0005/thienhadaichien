'use strict';

const { G } = require('./rules.js');
const thuongMai = require('./thuong-mai.js');
const NGAY = 86400;

function soCaNhan(kho, tk, now) {
  return {
    ds: kho.hdCho.all(tk, tk, now),
    lichSu: kho.hdLichSu.all(tk, tk, tk, tk, now),
    doiTac: kho.doiTacDS.all(tk)
  };
}

function nhacHopTac(kho, tk, now, tenLM) {
  const nhac = { hopDong: kho.hdNhan.all(tk, now), deNghi: [], sapHet: [] };
  if (!tenLM) nhac.loiMoi = kho.lmMoiNhan.all(tk, now);
  const quy = tenLM && kho.quyGet.get(tenLM);
  if (!quy) return nhac;
  const chu = kho.lmGet.get(tenLM).chu === tk;
  for (const uoc of kho.uocDS.all(quy.id, quy.id, now)) {
    const nhan = uoc.nhan === quy.id;
    const tin = { id: uoc.id, han: uoc.han, ten: nhan ? uoc.benGui : uoc.benNhan };
    if (uoc.ky === null && chu && nhan) nhac.deNghi.push(tin);
    if (uoc.ky !== null && uoc.han <= now + NGAY) nhac.sapHet.push(tin);
  }
  return nhac;
}

function ketThuc(kho, id, loai, now) {
  if (!kho.hdLuu.run(loai, now, id).changes || !kho.hdKetThuc.run(id).changes)
    throw new Error('HOP_DONG_CONFLICT');
}

function hopDong(world, tk, dl) {
  const kho = world.kho.q, now = world.mocHoacGio();
  if (dl.loai === 'luuDoiTac' || dl.loai === 'boDoiTac') {
    if (!Number.isSafeInteger(dl.doiTac) || dl.doiTac <= 0 || dl.doiTac === tk || !kho.lmDiemCu.get(dl.doiTac))
      return 'Chọn một chỉ huy khác.';
    if (dl.loai === 'boDoiTac') kho.doiTacBo.run(tk, dl.doiTac);
    else {
      const ds = kho.doiTacDS.all(tk);
      if (ds.length >= 20 && !ds.some(row => row.id === dl.doiTac)) return 'Chỉ lưu tối đa 20 đối tác.';
      kho.doiTacThem.run(tk, dl.doiTac);
    }
    return null;
  }
  if (dl.loai === 'gui') {
    if (!Number.isSafeInteger(dl.mua) || dl.mua <= 0 || dl.mua === tk || !kho.lmDiemCu.get(dl.mua))
      return 'Chọn chỉ huy khác để gửi hợp đồng.';
    const doi = dl.resDoi !== undefined || dl.soDoi !== undefined;
    if (!G.RES_HANH_TINH.includes(dl.res) || !Number.isSafeInteger(dl.so) || dl.so < 1 || dl.so > 1e12)
      return 'Chọn tài nguyên và số lượng hợp lệ.';
    if (doi && (!G.RES_HANH_TINH.includes(dl.resDoi) || dl.resDoi === dl.res || dl.gia !== undefined ||
        !Number.isSafeInteger(dl.soDoi) || dl.soDoi < 1 || dl.soDoi > 1e12))
      return 'Chọn loại tài nguyên khác và số lượng nguyên dương để đổi, không kèm Galana.';
    if (!doi && (!Number.isSafeInteger(dl.gia) || dl.gia < 1 || dl.gia > 1000000 || dl.so * dl.gia > 1e12))
      return 'Kiểm tra tài nguyên, số lượng và đơn giá. Tổng giá tối đa 1.000 tỷ GL.';
    const planet = world.layStateNoiBo(tk).planets.find(item => G.tdKey(item.c) === dl.kho);
    if (!planet || planet.res[dl.res] < dl.so) return 'Kho bán không đủ hàng.';
    kho.hdLuuHet.run(now);
    kho.hdDon.run(now);
    if (kho.hdDem.get(tk, tk).sl >= 20 || kho.hdDem.get(dl.mua, dl.mua).sl >= 20)
      return 'Mỗi người chỉ có thể giữ 20 đề nghị đang chờ.';
    const tao = doi ? kho.hdDoi.run(tk, dl.mua, dl.kho, dl.res, dl.so, now + NGAY, dl.resDoi, dl.soDoi) :
      kho.hdMoi.run(tk, dl.mua, dl.kho, dl.res, dl.so, dl.gia, now + NGAY);
    return tao.changes ? null : 'Hợp đồng này đang chờ trả lời.';
  }
  const hd = Number.isSafeInteger(dl.id) && kho.hdTim.get(dl.id, now);
  if (!hd || (tk !== hd.ban && tk !== hd.mua)) return 'Không có hợp đồng hoặc đã hết hạn.';
  if ((tk === hd.ban && dl.loai === 'huy') || (tk === hd.mua && dl.loai === 'tuChoi')) {
    ketThuc(kho, hd.id, dl.loai, now);
    return null;
  }
  if (tk !== hd.mua || dl.loai !== 'ky') return 'Chỉ bên mua được ký hợp đồng.';
  world.tick(hd.ban, now);
  const mua = world.layStateNoiBo(tk), ban = world.layStateNoiBo(hd.ban);
  const khoBan = ban.planets.find(item => G.tdKey(item.c) === hd.kho);
  const pi = mua.planets.findIndex(item => G.tdKey(item.c) === dl.kho);
  if (!khoBan || khoBan.res[hd.res] < hd.so) return 'Bên bán không còn đủ hàng tại kho đã chọn.';
  if (pi < 0) return 'Chọn lại hành tinh nhận hàng.';
  const loi = hd.resDoi ? thuongMai.doiHang(ban, mua, khoBan, mua.planets[pi], hd) :
    thanhToan(ban, mua, khoBan, pi, hd);
  if (loi) return loi;
  ketThuc(kho, hd.id, 'ky', now);
  world.luu(tk, mua, { mutation: world._schedulerMutation });
  world.luu(hd.ban, ban, { mutation: world._schedulerMutation });
  return null;
}

function thanhToan(ban, mua, khoBan, pi, hd) {
  if (!Number.isSafeInteger(Math.floor(ban.galana) + hd.so * hd.gia)) return 'Vượt giới hạn số dư.';
  const don = { loai: 'tudo', res: hd.res, soConLai: hd.so, gia: hd.gia };
  const loi = G.muaDon(mua, pi, don, hd.so);
  if (loi) return loi;
  khoBan.res[hd.res] -= hd.so;
  ban.galana += don.thuNhap;
  G.ghiSo(ban, 'ban', don.thuNhap);
  thuongMai.ghiKhop(mua, ban, 'hopdong', hd.res, hd.so, hd.gia, don.thuNhap);
  const moTa = 'Hợp đồng #' + hd.id + ' · ' + G.so(hd.so) + ' ' + G.byId(G.RES, hd.res).ten;
  G.tin(ban, 'tiepte', moTa, mua.ten + ' đã mua. Thu sau thuế: ' + G.so(don.thuNhap) + ' GL.');
  G.tin(mua, 'tiepte', moTa, 'Đã trả ' + G.so(hd.gia * hd.so) + ' GL cho ' + ban.ten + '. Hàng về sau 6 giờ.');
  return null;
}

function dinhChien(kho, benA, benB, now) {
  if (!benA || !benB || benA === benB) return null;
  return kho.q.uocHieuLuc.get(now, now, benA, benB, benA, benB);
}

function hiepUoc(world, tk, dl) {
  const kho = world.kho.q, now = world.mocHoacGio();
  const chu = kho.lmCuaChu.get(tk);
  if (!chu) return 'Chỉ chủ liên minh được đàm phán.';
  const ben = kho.quyGet.get(chu.ten);
  if (ben.id !== dl.ben) return 'Liên minh đã thay đổi. Hãy tải lại.';
  if (dl.loai === 'gui') {
    const dich = Number.isSafeInteger(dl.nhan) && kho.quyTheoId.get(dl.nhan);
    if (!dich || dich.id === ben.id) return 'Chọn một liên minh khác.';
    kho.uocDon.run(now);
    if (!kho.uocMoi.run(ben.id, dich.id, now + NGAY).changes)
      return 'Hai bên đã có đề nghị hoặc hiệp ước còn hiệu lực.';
    kho.lmNhatKy.run(now, 'Đề nghị đình chiến với ' + dich.lm + '.', ben.lm);
    kho.lmNhatKy.run(now, 'Nhận đề nghị đình chiến từ ' + ben.lm + '.', dich.lm);
    return null;
  }
  const uoc = Number.isSafeInteger(dl.id) && kho.uocTim.get(dl.id, now);
  if (!uoc || uoc.ky !== null) return 'Đề nghị không còn hiệu lực.';
  const laBenNhan = uoc.nhan === ben.id;
  let noi;
  if (laBenNhan && dl.loai === 'ky') {
    if (!kho.uocKy.run(now, now + 7 * NGAY, uoc.id).changes) throw new Error('HIEP_UOC_CONFLICT');
    noi = 'Ký đình chiến 7 ngày với ';
  } else if ((laBenNhan && dl.loai === 'tuChoi') || (uoc.gui === ben.id && dl.loai === 'huy')) {
    kho.uocBo.run(uoc.id);
    noi = laBenNhan ? 'Từ chối đình chiến với ' : 'Rút đề nghị với ';
  } else return 'Không có quyền xử lý đề nghị này.';
  const kia = kho.quyTheoId.get(laBenNhan ? uoc.gui : uoc.nhan);
  kho.lmNhatKy.run(now, noi + kia.lm + '.', ben.lm);
  kho.lmNhatKy.run(now, ben.lm + ': ' + noi.toLowerCase() + kia.lm + '.', kia.lm);
  return null;
}

function hoSo(world, ten) {
  const kho = world.kho.q, quy = kho.quyGet.get(ten);
  if (!quy) return null;
  const uoc = kho.uocDS.all(quy.id, quy.id, world.mocHoacGio());
  const thanhTich = kho.lmThanhTich.get(quy.id);
  thanhTich.hiepUoc = uoc.filter(item => item.ky !== null).length;
  return { ten, uoc, thanhTich, nhatKy: kho.lmNhatKyDS.all(quy.id) };
}

module.exports = { hopDong, hiepUoc, dinhChien, hoSo, soCaNhan, nhacHopTac };

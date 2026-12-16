'use strict';

const { G } = require('../server/rules.js');
const BAT_DAU = Date.parse('2026-01-01T08:00:00+07:00') / 1000;
const NGAY = 86400;
const dauTu = [{ ten: 'Gửi 30 ngày', diemDanh: true, doiChieu: true, gui: 1000 },
  { ten: 'Mỏ, điện và kho', diemDanh: true, doiChieu: true }];
const kichBan = [
  { ten: 'Không thao tác' },
  { ten: 'Điểm danh', diemDanh: true },
  { ten: 'Điểm danh + gửi 100', diemDanh: true, gui: 100 },
  { ten: 'Điểm danh + gửi 1.000', diemDanh: true, gui: 1000 },
  { ten: 'Điểm danh + bán 100 KL', diemDanh: true, ban: 100 }
];

function moPhong(cach, chiaNhip, soNgay) {
  const rng = G.rng(90);
  let st = G.moiGame('Mô phỏng', 'THDC-90', null, BAT_DAU);
  const baoCao = [];
  function lam(ten, dl) {
    const loi = G.HANHDONG[ten](st, dl);
    if (loi) throw new Error(cach.ten + ' · ' + st.now + ' · ' + ten + ': ' + loi);
  }
  function tua(den) {
    const kq = G.tick(st, den, { rng });
    if (G.tickOutcomeNeedsDeferral(kq) || st.now !== den) throw new Error('Chưa tua đủ tới ' + den);
  }
  for (const id of G.mocTanThu) lam('xay', { pi: 0, id, n: 1 });
  let ngayDatQuy = null, von = 0, dayDon = 0;
  for (let ngay = 1; ngay <= soNgay; ngay++) {
    const moc = BAT_DAU + (ngay - 1) * NGAY;
    if (cach.diemDanh) lam('diemDanh');
    if (cach.doiChieu) tua(moc + 3600);
    if (cach.doiChieu && ngay <= 30) {
      if (cach.gui) lam('guiNH', { so: 1000 });
      else {
        G.npcCho(st);
        lam('muaDon', { pi: 0, donId: 'npc-metal', so: 1000 });
        for (const id of ['metalStore', 'metalMine', 'solar']) lam('xay', { pi: 0, id, n: 1 });
      }
      von += 1000;
    } else if (!cach.doiChieu && cach.gui) {
      lam('guiNH', { so: cach.gui });
      von += cach.gui;
      lam('nhanNgay', { id: 'gui' });
    }
    if (cach.doiChieu && ngay > 1) {
      const so = Math.floor(st.planets[0].res.metal) - 1500;
      if (so > 0 && st.choDon.length >= G.KINH_TE_V1.donToiDaMo) dayDon++;
      else if (so > 0) lam('dangBan', { pi: 0, loai: 'sieuthi', res: 'metal', so });
    }
    if (cach.ban) {
      lam('dangBan', { pi: 0, loai: 'sieuthi', res: 'metal', so: cach.ban });
      tua(moc + 3600);
      lam('nhanNgay', { id: 'cho' });
    }
    if (chiaNhip) {
      for (let gio = 6; gio < 24; gio += 6) tua(moc + gio * 3600);
      st = JSON.parse(JSON.stringify(st));
    }
    tua(moc + NGAY);
    const gui = st.nganHang.soDu;
    if (!ngayDatQuy && gui >= 100000) ngayDatQuy = ngay;
    if ([30, 60, 90, 180, 365].includes(ngay)) {
      const vi = Math.floor(st.galana);
      baoCao.push({ ten: cach.ten, ngay, vi, gui, tong: vi + gui, lai: cach.gui ? gui - von : 0,
        ngayDatQuy, chuKy: st.baoTri.cycle, no: st.baoTri.arrearsGalana, dayDon,
        ton: st.choDon.reduce((tong, don) => tong + don.soConLai, 0) });
    }
  }
  return baoCao;
}

function soSanh(chiaNhip = false, soNgay = 90, ds = kichBan) {
  if (![90, 180, 365].includes(soNgay)) throw new Error('Chọn thời hạn 90, 180 hoặc 365 ngày.');
  const solo = G.CHO_SOLO;
  G.CHO_SOLO = true;
  try { return ds.map(cach => moPhong(cach, chiaNhip, soNgay)); }
  finally {
    if (solo === undefined) delete G.CHO_SOLO;
    else G.CHO_SOLO = solo;
  }
}

function doiChieu(chiaNhip = false) {
  const goc = G.KINH_TE_V1;
  const baoCao = [];
  try {
    for (const tran of [goc.laiMaxNgay, 0.005, 0.002]) {
      G.KINH_TE_V1 = { ...goc, laiMaxNgay: tran };
      const [gui, xay, deu] = soSanh(chiaNhip, 365, [...dauTu, kichBan[3]]);
      for (const [index, moc] of gui.entries()) {
        baoCao.push({ tran, ngay: moc.ngay, gui30: moc.tong, xay30: xay[index].tong,
          guiDeu: deu[index].tong, laiGuiDeu: deu[index].lai });
      }
    }
  } finally { G.KINH_TE_V1 = goc; }
  return baoCao;
}

function sucMua(chiaNhip = false) {
  const goc = G.CHO_NPC, nhip = G.nhipMuaNPC, baoCao = [];
  try {
    for (const tyLe of [0, 0.005, 0.02, goc.MUA_GIO, 0.16]) {
      G.CHO_NPC = { ...goc, MUA_GIO: tyLe };
      G.nhipMuaNPC = tyLe === 0 ? () => Infinity : nhip;
      const [gui, xay] = soSanh(chiaNhip, 365, dauTu);
      for (const [index, moc] of gui.entries()) {
        if (moc.ngay < 90) continue;
        const mo = xay[index];
        baoCao.push({ tyLe, ngay: moc.ngay, gui30: moc.tong, xay30: mo.tong,
          tonGui: moc.ton, tonXay: mo.ton, dayGui: moc.dayDon, dayXay: mo.dayDon });
      }
    }
  } finally { G.CHO_NPC = goc; G.nhipMuaNPC = nhip; }
  return baoCao;
}

if (require.main === module) {
  const lenh = process.argv[2];
  if (lenh === '--suc-mua') console.table(sucMua());
  else console.table(lenh === '--doi-chieu' ? doiChieu() : soSanh(false, Number(lenh ?? 90)).flat());
}
module.exports = { soSanh, doiChieu, sucMua };

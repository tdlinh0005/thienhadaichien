/* THIÊN HÀ ĐẠI CHIẾN — driver bản NHIỀU NGƯỜI
 * Client chỉ vẽ và gửi yêu cầu; server là bên quyết định mọi thứ.
 * Client vẫn chạy phần sản xuất tại chỗ (G.MO_PHONG_NHE) để các con số nhảy
 * êm giữa hai lần đồng bộ, nhưng không tự kết luận sự kiện nào.            */
'use strict';
(function () {
  var G = window.G, U = window.U, APP = window.APP;
  var KHOA_TOKEN = 'thdc_mp_token';
  var token = null;
  try { token = localStorage.getItem(KHOA_TOKEN); } catch (e) { token = null; }

  var MP = window.MP = { he: null, xh: null, lm: null, bt: null, chat: null, sv: null, ten: null, lienLac: null };
  MP._giuProjection = function (stMoi, stCu) {
    if (!stMoi || !stCu) return stMoi;
    var khoa = ['pvpToi', 'pvpGiu', 'nhacHopTac', 'nhacGia'];
    for (var i = 0; i < khoa.length; i++) {
      var k = khoa[i];
      if (!Object.prototype.hasOwnProperty.call(stMoi, k) &&
          Object.prototype.hasOwnProperty.call(stCu, k)) stMoi[k] = stCu[k];
    }
    if (stMoi.lm?.ten !== stCu.lm?.ten && stMoi.nhacHopTac === stCu.nhacHopTac && stMoi.nhacHopTac)
      stMoi.nhacHopTac = { hopDong: stMoi.nhacHopTac.hopDong, deNghi: [], sapHet: [] };
    return stMoi;
  };
  G.MO_PHONG_NHE = true;
  APP.mp = true;

  /* -------------------------------------------------- gọi API ---------- */
  function api(duong, dl, phuongThuc) {
    var tokenLucGoi = token;
    var opt = {
      method: phuongThuc || (dl ? 'POST' : 'GET'),
      headers: { 'Content-Type': 'application/json' }
    };
    if (token) opt.headers['x-thdc-token'] = token;
    if (dl) opt.body = JSON.stringify(dl);
    return fetch(duong, opt).then(function (r) {
      return r.json().catch(function () { return { loi: 'Máy chủ trả về dữ liệu không đọc được.' }; })
        .then(function (o) {
          /* Bỏ mọi response thuộc phiên cũ; request A có thể về muộn sau khi
             người dùng đã logout rồi đăng nhập B trong cùng tab. */
          if (tokenLucGoi !== token) throw new Error('Phiên đã thay đổi.');
          netOK(true);
          if (r.status === 401 && token) { dangXuatCuc('Phiên đăng nhập đã hết hạn.');
            throw new Error('Chưa đăng nhập.'); }
          if (!r.ok) {
            var err = new Error(o && o.loi ? o.loi : ('Máy chủ lỗi ' + r.status + '.'));
            if (o && o.code) err.code = o.code;
            throw err;
          }
          return o;
        });
    }, function (e) {
      if (tokenLucGoi !== token) throw new Error('Phiên đã thay đổi.');
      netOK(false);
      throw new Error('Mất kết nối tới máy chủ.');
    });
  }
  function netOK(ok, dangThuLai) {
    var nhan = ok ? 'Đã kết nối' : (dangThuLai ? 'Mất kết nối · đang thử lại' : 'Mất kết nối');
    if (MP.lienLac === ok && MP._nhanLienLac === nhan) return;
    MP.lienLac = ok;
    MP._nhanLienLac = nhan;
    var e = document.getElementById('tt-net');
    if (e) {
      e.style.color = ok ? 'var(--luc)' : (dangThuLai ? 'var(--cam)' : 'var(--do)');
      if (e.textContent !== nhan) e.textContent = nhan;
      e.title = nhan;
    }
  }

  function apDung(goi) {
    if (goi.sv) {
      MP.sv = goi.sv;
      G.LECH_GIO = goi.sv.now - Math.floor(Date.now() / 1000);
    }
    if (goi.st) {
      var tk = goi.toi ? goi.toi.tk : MP.tk;
      if (!window.ST) { U.vangMat = null; U.locTin = 'all'; U.moTin = {}; U.boLocHT = null; }
      if (tk && goi.sv) try {
        var khoa = 'thdc:last:' + tk + ':' + goi.st.t0;
        var truoc = Number(localStorage.getItem(khoa));
        if (truoc && goi.sv.now - truoc >= 300) U.vangMat = { tu: truoc, den: goi.sv.now };
        localStorage.setItem(khoa, String(goi.sv.now));
      } catch (error) { }
      MP._giuProjection(goi.st, window.ST);
      if (window.ST && window.ST.lm?.ten !== goi.st.lm?.ten) {
        MP.lanLM = (MP.lanLM || 0) + 1;
        MP.lm = null;
        var noiHop = document.getElementById('ht-noi');
        if (noiHop?.querySelector('.cd-form')) { U.dongHop(); noiHop.textContent = ''; }
      }
      window.ST = goi.st;
      if (U.pi >= goi.st.planets.length) U.datPi(0, goi.st);
    }
    if (goi.toi) { MP.ten = goi.toi.ten; MP.tk = goi.toi.tk; }
  }

  /* -------------------------------------------------- APP interface ---- */
  APP.lam = function (ten, dl, xong) {
    api('/api/lam', { ten: ten, dl: dl }).then(function (r) {
      if (r && r.code === 'TICK_PARTIAL') {
        if (xong) xong(r.loi || 'Máy chủ đang đồng bộ, hãy thử lại.', {code: 'TICK_PARTIAL'});
        return;
      }
      apDung(r);
      if (xong) xong(r.loi || null);
    }, function (e) {
      if (xong) xong(e.message, e.code === 'TICK_PARTIAL' ? {code: 'TICK_PARTIAL'} : undefined);
    });
  };
  APP.taiXepHang = function (loai) {
    loai = loai || 'tong';
    if (MP._xhDangTai === loai && MP._xhPromise) return MP._xhPromise;
    var phienXh = (MP._phienXh || 0) + 1;
    MP._phienXh = phienXh;
    MP._xhDangTai = loai;
    var yeuCau = api('/api/xephang?loai=' + encodeURIComponent(loai)).then(function (r) {
      if (MP._phienXh !== phienXh) return r;
      MP.xh = r.ds; MP.xhLoai = loai;
      if (U.man === 'xephang' && (U.xhLoai || 'tong') === loai) U.ve();
      return r;
    }, function (e) {
      if (MP._phienXh === phienXh) U.toast(e.message, 'loi');
    });
    MP._xhPromise = yeuCau.then(function (v) {
      if (MP._phienXh === phienXh) { MP._xhDangTai = null; MP._xhPromise = null; }
      return v;
    });
    return MP._xhPromise;
  };
  APP.taiHe = function (g, h) {
    var khoaHe = g + ':' + h;
    if (MP._heDangTai === khoaHe && MP._hePromise) return MP._hePromise;
    var phienHe = (MP._phienHe || 0) + 1;
    MP._phienHe = phienHe;
    MP._heDangTai = khoaHe;
    var yeuCau = api('/api/he?g=' + g + '&h=' + h).then(function (r) {
      if (MP._phienHe !== phienHe) return r;
      MP.he = r;
      if (U.man === 'thienha' && U.gal && U.gal.g === g && U.gal.h === h) U.ve();
      return r;
    }, function (e) {
      if (MP._phienHe === phienHe) U.toast(e.message, 'loi');
    });
    MP._hePromise = yeuCau.then(function (v) {
      if (MP._phienHe === phienHe) { MP._heDangTai = null; MP._hePromise = null; }
      return v;
    });
    return MP._hePromise;
  };
  APP.luu = function () { U.toast('Bản nhiều người tự lưu trên máy chủ sau mỗi thao tác.'); };

  var demGiay = 0;
  APP.moiGiay = function () {
    if (++demGiay >= 8) { demGiay = 0; dongBo(); }
  };
  APP.hienLai = function () { dongBo(); };

  var demLoiDongBo = 0;
  function dongBo() {
    if (!token) return;
    api('/api/state').then(function (r) {
      demLoiDongBo = 0;
      apDung(r);
      /* Chỉ vẽ lại khi có gì đó thật sự đổi. Vẽ lại vô điều kiện mỗi 8 giây sẽ
         xoá mất những gì người chơi đang gõ dở trong các ô nhập. */
      if (U.sig() !== U.sigCu) U.ve(); else U.live();
      if (U.man === 'chat') taiChat(false).catch(function () { });
      if (U.man === 'lienminh') taiLienMinh(false).catch(function () { });
      if (U.man === 'taichinh' && U.tabTC === 'hopdong') taiHopDong();
      if (U.man === 'taichinh' && ['sieuthi', 'tudo'].includes(U.tabTC)) taiCho(U.tabTC);
    }, function (e) {
      if (e && e.message === 'Phiên đã thay đổi.') return;
      if (++demLoiDongBo >= 2) {
        netOK(false, true);
        if (demLoiDongBo === 2) U.toast('Mất kết nối máy chủ, đang thử lại…', 'loi');
      }
    });
  }

  /* -------------------------------------------------- nguồn dữ liệu ---- */
  U.nguon = {
    xemHe: function (g, h) {
      if (MP.he && MP.he.g === g && MP.he.h === h) return MP.he.o;
      APP.taiHe(g, h);
      return [];                            /* không hiển thị dữ liệu của hệ cũ */
    },
    xepHang: function (loai) { return MP.xhLoai === (loai || 'tong') ? (MP.xh || []) : []; },
    dsLM: function () { return (MP.lm && MP.lm.ds) || []; },
    thanhVien: function () { return (MP.lm && MP.lm.tv) || []; },
    daXin: function (ten) {
      var ds = (MP.lm && MP.lm.xin) || [];
      for (var i = 0; i < ds.length; i++) if (ds[i].lm === ten) return true;
      return false;
    },
    /* [v7] chính thể & phiếu & thị trường chéo đế quốc */
    chinhThe: function () { return (MP.lm && MP.lm.chinhThe) || 'docTai'; },
    duocBau: function () { return !!(MP.lm && MP.lm.duocBau); },
    phieuDS: function () { return (MP.lm && MP.lm.phieu) || []; },
    lichSuGia: function (loai) { return MP.cho && MP.cho.loai === loai ? MP.cho.lichSuGia || [] : null; },
    cungCho: function (loai) { return MP.cho?.loai === loai ? MP.cho.cung || [] : []; },
    choDonNgoai: function (loai) {
      if (!MP.cho || MP.cho.loai !== loai) return [];
      var ds = (MP.cho && MP.cho.don) || [];
      var out = [];
      var tkTa = MP.tk !== undefined ? MP.tk : null;
      for (var i = 0; i < ds.length; i++) {
        var d = ds[i];
        if (d.loai !== loai) continue;
        if (tkTa !== null && d.tk === tkTa) continue;   // đơn của ta hiện ở khung riêng
        out.push(Object.assign({}, d, { soConLai: d.so }));
      }
      return out;
    }
  };

  function taiLienMinh(veToan) {
    var lan = (MP.lanLM || 0) + 1;
    MP.lanLM = lan;
    return api('/api/lm').then(function (r) {
      if (MP.lanLM !== lan) return r;
      var quyCu = MP.lm && MP.lm.quy;
      if (quyCu && r.quy && quyCu.id === r.quy.id && quyCu.phien > r.quy.phien) return r;
      var thayDoi = JSON.stringify(MP.lm) !== JSON.stringify(r);
      MP.lm = r;
      if (U.man === 'lienminh' && (veToan || thayDoi)) U.ve();
      return r;
    }, function (e) {
      if (veToan) U.toast(e.message, 'loi');
      throw e;
    });
  }

  function capNhatLM(thongBao) {
    taiLienMinh(true).then(function () { U.toast(thongBao, 'ok'); }, function () { U.ve(); });
  }

  /* -------------------------------------------------- menu & màn riêng - */
  U.MAN = U.taoMAN('mp');

  U.m_bangtin = function () {
    var bt = (MP.bt && MP.bt.bt) || [], tr = (MP.bt && MP.bt.tran) || [];
    var h = MP.bt ? U.banTinGia(MP.bt.lichSuGia, G.ngayVN(U.st().now)) : '';
    h += '<div class="panel"><h2>Chuyện đang xảy ra trong vũ trụ</h2><div class="noi">';
    if (!bt.length) h += '<span class="mo">Chưa có gì. Vũ trụ đang yên.</span>';
    else for (var i = 0; i < bt.length; i++)
      h += '<div><span class="hu sz">' + G.gio(bt[i].khi * 1000) + '</span> ' + U.esc(bt[i].noi) + '</div>';
    h += '</div></div>';

    h += '<div class="panel"><h2>Những trận đánh gần nhất</h2><div class="noi bang-cuon">';
    if (!tr.length) h += '<span class="mo">Chưa có trận nào.</span>';
    else {
      h += '<table><tr><th>Lúc</th><th>Toạ độ</th><th>Kết quả</th><th ' +
        'class="r">Cướp được</th><th class="r">Tàu mất (công/thủ)</th></tr>';
      for (var j = 0; j < tr.length; j++) {
        var t = tr[j];
        h += '<tr><td class="sz">' + G.gio(t.khi * 1000) + '</td><td class="sz">[' + U.esc(t.td) + ']</td><td>' +
          (t.kq === 'thang' ? '<span class="do">bên tấn công thắng</span>' :
            (t.kq === 'thua' ? '<span class="luc">bên phòng thủ giữ được</span>' :
              '<span class="vang">cầm cự</span>')) +
          '</td><td class="r sz">' + G.so(t.cuop) + '</td><td class="r sz">' + G.so(t.matA) + ' / ' +
            G.so(t.matD) + '</td></tr>';
      }
      h += '</table>';
    }
    h += '</div></div>';
    return h;
  };

  function noiChat(ds, dangTai) {
    if (dangTai) return '<span class="mo">Đang nối vào kênh...</span>';
    if (!ds || !ds.length) return '<span class="mo">Chưa có ai lên tiếng.</span>';
    var h = '';
    for (var i = 0; i < ds.length; i++) {
      var m = ds[i], tag = String(m.lm || '').match(/^\[[^\]]+\]/);
      h += '<div class="chat-dong"><span class="hu sz">' + G.gio(m.khi * 1000) + '</span> ' +
        '<b>' + U.esc(m.ten) + '</b>' + (tag ? ' <span class="tag-lm">' + U.esc(tag[0]) + '</span>' : '') +
        '<span class="chat-noi">' + U.esc(m.noi) + '</span></div>';
    }
    return h;
  }

  function capNhatChat() {
    if (U.man !== 'chat' || !MP.chat) return;
    var chung = document.getElementById('chat-ds-chung');
    var lm = document.getElementById('chat-ds-lienminh');
    if (chung) {
      var satDay = chung.scrollHeight - chung.scrollTop - chung.clientHeight < 48;
      chung.innerHTML = noiChat(MP.chat.chung, false);
      if (satDay) chung.scrollTop = chung.scrollHeight;
    }
    if (lm) {
      var satDayLM = lm.scrollHeight - lm.scrollTop - lm.clientHeight < 48;
      lm.innerHTML = noiChat(MP.chat.lienminh, false);
      if (satDayLM) lm.scrollTop = lm.scrollHeight;
    }
  }

  function cuonChatXuong() {
    var ids = ['chat-ds-chung', 'chat-ds-lienminh'];
    for (var i = 0; i < ids.length; i++) {
      var e = document.getElementById(ids[i]);
      if (e) e.scrollTop = e.scrollHeight;
    }
  }

  function taiChat(veToan) {
    return api('/api/chat').then(function (r) {
      /* Lần GET đầu có thể từng lỗi: khi poll hồi phục phải vẽ lại cả panel,
         nếu không thành viên vẫn bị kẹt ở lời nhắc "hãy gia nhập liên minh". */
      var doiLienMinh = !MP.chat || MP.chat.lm !== r.lm;
      MP.chat = r;
      if (U.man !== 'chat') return r;
      if (veToan || doiLienMinh || !document.getElementById('chat-ds-chung')) {
        U.ve();
        cuonChatXuong();
      }
      else capNhatChat();
      return r;
    }, function (e) {
      if (veToan) U.toast(e.message, 'loi');
      throw e;
    });
  }

  U.m_chat = function () {
    var c = MP.chat, dangTai = !c;
    var h = '<div class="luoi2">';
    h += '<div class="panel"><h2>Kênh chung toàn vũ trụ</h2><div class="noi">' +
      '<div id="chat-ds-chung" class="chat-ds">' + noiChat(c && c.chung, dangTai) + '</div>' +
      '<div class="chat-gui"><label class="sr-only" for="chat-noi-chung">Tin nhắn kênh chung</label>' +
      '<input id="chat-noi-chung" class="chat-nhap" maxlength="300" autocomplete="off" ' +
      'placeholder="Nói với toàn vũ trụ..."><button class="nut oke" data-act="chat-gui" data-kenh="chung">Gửi</button></div>' + // lint-allow-line
      '<p class="mo chat-ghi">Tối đa 300 ký tự · 3 tin mỗi 10 giây.</p></div></div>';

    h += '<div class="panel"><h2>Kênh liên minh' + (c && c.lm ? ' — ' + U.esc(c.lm) : '') + '</h2><div class="noi">';
    if (c && c.lm) {
      h += '<div id="chat-ds-lienminh" class="chat-ds">' + noiChat(c.lienminh, false) + '</div>' +
        '<div class="chat-gui"><label class="sr-only" for="chat-noi-lienminh">Tin nhắn kênh liên minh</label>' +
        '<input id="chat-noi-lienminh" class="chat-nhap" maxlength="300" autocomplete="off" ' +
        'placeholder="Nói riêng với đồng minh..."><button class="nut oke" data-act="chat-gui" data-kenh="lienminh">Gửi</button></div>'; // lint-allow-line
    } else {
      h += '<div class="chat-ds"><span class="mo">Gia nhập một liên minh để mở kênh riêng.</span></div>';
    }
    h += '<p class="mo chat-ghi">Tin liên minh chỉ được máy chủ trả về cho thành viên hiện tại.</p></div></div></div>';
    return h;
  };

  U.m_taikhoan = function () {
    var st = U.st(), d = G.diem(st), sv = MP.sv || {};
    var h = '<div class="luoi2">';
    h += '<div class="panel"><h2>Tài khoản</h2><div class="noi"><table>' +
      '<tr><td>Chỉ huy</td><td class="r">' + U.esc(MP.ten || st.ten) + '</td></tr>' +
      '<tr><td>Liên minh</td><td class="r">' + U.esc(st.lm ? st.lm.ten : '—') + '</td></tr>' +
      '<tr><td>Điểm</td><td class="r sz">' + G.so(d.tong) + '</td></tr>' +
      '<tr><td>Số hành tinh</td><td class="r sz">' + st.planets.length + ' / ' + G.maxThuocDia(st) + '</td></tr>' +
      '<tr><td>Chu kỳ bảo trì đã qua</td><td class="r sz">' + ((st.baoTri && st.baoTri.cycle) || 0) + '</td></tr>' +
      '<tr><td>Trận thắng / thua</td><td class="r sz">' + st.stats.thang + ' / ' + st.stats.thua + '</td></tr>' +
      '<tr><td>Tài nguyên đã cướp</td><td class="r sz">' + G.so(st.stats.cuop) + '</td></tr>' +
      '<tr><td>Tàu địch bắn hạ</td><td class="r sz">' + G.so(st.stats.tauDietDich) + '</td></tr>' +
      '<tr><td>Tàu của ta bị mất</td><td class="r sz">' + G.so(st.stats.tauMat) + '</td></tr>' +
      '</table>' +
      '<div class="cach-tren-xs"><button class="nut nho" data-act="doi-mk">Đổi mật khẩu</button> ' +
      '<button class="nut nho" data-act="dangxuat">Đăng xuất</button> ' +
      '<button class="nut nho xoa" data-act="xoa-tk">Xoá tài khoản</button></div>' +
      '</div></div>';

    h += '<div class="panel"><h2>Máy chủ</h2><div class="noi"><table>' +
      '<tr><td>Hạt giống vũ trụ</td><td class="r sz">' + U.esc(sv.seed || '—') + '</td></tr>' +
      '<tr><td>Số tài khoản</td><td class="r sz">' + G.so(sv.soNguoi || 0) + '</td></tr>' +
      '<tr><td>Hành tinh đã có chủ</td><td class="r sz">' + G.so(sv.soHT || 0) + '</td></tr>' +
      '<tr><td>Tốc độ sản xuất</td><td class="r sz">x' + (sv.tocDo || G.C.TOC_DO_SERVER) + '</td></tr>' +
      '<tr><td>Tốc độ bay</td><td class="r sz">x' + (sv.tocDoBay || G.C.TOC_DO_BAY) + '</td></tr>' +
      '<tr><td>Chu kỳ bảo trì</td><td class="r sz">' + ((sv.chuKy || G.C.CHU_KY_BAO_TRI) / 3600) + ' giờ</td></tr>' +
      '<tr><td>Bản phát hành</td><td class="r sz">' + U.esc(sv.releaseVersion || '—') + '</td></tr>' +
      '<tr><td>Nhãn lịch sử</td><td class="r sz">' +
        U.esc(sv.phienBanLichSu || G.PHIEN_BAN_LICH_SU) + '</td></tr>' +
      '<tr><td>Schema state</td><td class="r sz">v' + (sv.stateVersion || G.STATE_VERSION) + '</td></tr>' +
      '</table><p class="mo">Đế quốc của ta chạy trên máy chủ 24/7: kể cả khi ta thoát ra, sản xuất vẫn tiếp tục, ' +
      'chu kỳ bảo trì vẫn trừ tiền, và người chơi khác vẫn đánh được vào hành tinh của ta.</p></div></div>';
    h += '</div>';

    h += U.tuyChinh();
    h += '<div class="panel"><h2>Nhật ký</h2><div class="noi">';
    if (!st.nk.length) h += '<span class="mo">Chưa có gì.</span>';
    else for (var i = 0; i < st.nk.length; i++)
      h += '<div><span class="hu sz">' + G.gio(st.nk[i].t * 1000) + '</span> ' + U.esc(st.nk[i].s) + '</div>';
    h += '</div></div>';
    return h;
  };

  U.nguon.thanhVien = function () { return (MP.lm && MP.lm.tv) || []; };

  function matHang(res, so) {
    return G.so(so) + ' ' + G.byId(G.RES, res).ten;
  }

  U.thoiHanCho = function (id) {
    return '<label class="han-cho">Thời hạn <select id="' + id + '"><option value="0">Đến khi huỷ</option>' +
      '<option value="6">6 giờ</option><option value="24">1 ngày</option><option value="72">3 ngày</option>' +
      '<option value="168">7 ngày</option></select></label>';
  };

  function doSauCho(ds) {
    var html = '<details id="do-sau" class="so-de-quoc"><summary>Độ sâu thị trường</summary>' +
      '<p>10 mức giá tốt nhất mỗi bên, không tính lệnh của bạn. Thanh dài hơn nghĩa là có nhiều hàng hơn ' +
      'tính từ giá tốt nhất đến mức đó. Hai bên dùng chung thang đo cho từng tài nguyên.</p>';
    var cot = ds.filter(row => row.mua.length || row.ban.length).map(function (row) {
      var tong = dsGia => dsGia.reduce((sum, muc) => sum + muc.so, 0);
      var tran = Math.max(tong(row.mua), tong(row.ban));
      function ben(loai, ten) {
        var cong = 0;
        return '<div class="sau-' + loai + '"><strong>' + ten + '</strong><ol>' + row[loai].map(function (muc) {
          cong += muc.so;
          return '<li><i aria-hidden="true" style="width:' + (cong * 100 / tran) + '%"></i><b>' +
            G.so(muc.gia) + ' GL</b><span>' + G.so(muc.so) + ' đơn vị</span><small>Cộng ' + G.so(cong) +
            '</small></li>';
        }).join('') + '</ol>' + (cong ? '' : '<small>Chưa có lệnh</small>') + '</div>';
      }
      return '<section class="cap-gia" id="sau-' + row.res + '"><h4>' + U.chamRes(G.byId(G.RES, row.res)) +
        G.byId(G.RES, row.res).ten + '</h4>' + ben('mua', 'Đặt mua') + ben('ban', 'Chào bán') + '</section>';
    });
    return html + (cot.length ? '<div class="luoi">' + cot.join('') + '</div>' :
      '<p>Chưa có lệnh của người khác tại chợ này.</p>') + '</details>';
  }

  function nguongGia(loai) {
    var ds = (U.st().canhGia || []).filter(row => row.loai === loai);
    var nhac = U.st().nhacGia || [];
    return '<div id="canh-gia"><ul class="de-nghi">' + ds.map(function (row) {
      var trung = nhac.find(muc => muc.res === row.res && muc.loai === loai && muc.ben === row.ben);
      return '<li><div><b>' + G.byId(G.RES, row.res).ten + (row.ben === 'mua' ? ' · Mua ≤ ' : ' · Bán ≥ ') +
        G.so(row.gia) + ' GL</b><small>' + (trung ? 'Đạt ngưỡng · ' + G.so(trung.tot) + ' GL' : 'Đang theo dõi') +
        '</small></div><button class="nut nho" data-act="gia-bo" data-loai="' + loai + '" data-res="' +
        row.res + '" data-ben="' + row.ben + '">Bỏ theo dõi</button></li>';
    }).join('') + '</ul><button class="nut nho" data-act="gia-mo" data-loai="' + loai +
      '">Đặt cảnh báo giá</button></div>';
  }

  U.lenhMua = function (loai) {
    var ds = MP.cho.lenhMua, cau = MP.cho.cau;
    var html = '<section class="so-lenh" id="so-lenh"><h3>Lệnh mua</h3>' +
      '<p>Người khác đang tìm mua · Tổng lượng và giá cao nhất mỗi đơn vị</p>';
    if (!cau.length) html += '<p class="mo">Chưa có người khác đặt mua.</p>';
    else html += '<ul class="gia-mua">' + cau.map(function (row) {
      return '<li>' + U.chamRes(G.byId(G.RES, row.res)) + '<span>' + matHang(row.res, row.so) +
        '</span><b class="sz">' + G.so(row.gia) + ' GL</b></li>';
    }).join('') + '</ul>';
    if (ds.length) html += '<h4>Đang giữ ' + G.so(ds.reduce(function (tong, row) {
      return tong + row.so * row.gia;
    }, 0)) + ' GL tại chợ này</h4><ul class="de-nghi" id="lenh-cua-ta">' + ds.map(function (row) {
      return '<li><div><b>' + matHang(row.res, row.so) + ' × ' + G.so(row.gia) + ' GL</b><small>Kho [' +
        U.esc(row.kho) + '] · Còn giữ ' + G.so(row.so * row.gia) + ' GL' +
        (row.han ? ' · Hết hạn sau ' + U.dem(row.han) : '') + '</small></div>' +
        '<button class="nut nho" data-act="huy-mua" data-id="' + row.id + '">Huỷ mua</button></li>';
    }).join('') + '</ul>';
    return html + '<button class="nut oke" data-act="dat-mua" data-loai="' + loai + '">Đặt lệnh mua</button>' +
      doSauCho(MP.cho.doSau) + nguongGia(loai) + '</section>';
  };

  function baoCaoCho(ds) {
    var ngay = G.ngayVN(U.st().now);
    var ky = U.kyGiaoThuong(ds, ngay);
    return '<section id="bao-cao-cho"><h4>Báo cáo giao thương · Giờ Việt Nam</h4>' +
      '<p>Tuần bắt đầu thứ Hai. Chỉ tổng hợp từ khi mở báo cáo.</p><div class="luoi">' + ky.map(function (row) {
        var ngayDau = row.tu === ngay ? '' : U.ngayThang(row.tu) + ' → ';
        return '<div><b>' + row.ten + '</b> · ' + ngayDau + U.ngayThang(ngay) +
          '<dl>' + [['Thu sau thuế', row.thu], ['Chi mua', row.chi], ['Ròng', row.thu - row.chi],
          ['Lãi ước tính', row.lai]].map(function (muc) {
            return '<div><dt>' + muc[0] + '</dt><dd class="sz ' + (muc[1] < 0 ? 'do' : '') + '">' +
              G.so(muc[1]) + ' GL</dd></div>';
          }).join('') + '</dl><small>' + G.so(row.luot) + ' lượt mua bán · ' + G.so(row.doi) + ' lần đổi</small></div>';
      }).join('') + '</div></section>';
  }

  U.soThuongMai = function (so) {
    if (!so) return '<p>Chưa có giao dịch. Mua, bán hoặc đổi hàng để bắt đầu ghi sổ.</p>';
    var cho = { sieuthi: 'Siêu Thị', tudo: 'Tự Do', hopdong: 'Hợp đồng' };
    var html = '<section id="so-thuong-mai"><h3>Giao thương từ khi mở sổ</h3><dl class="dong-tien">';
    var tong = [['Thu bán sau thuế', so.thu], ['Chi mua', so.chi], ['Dòng tiền ròng', so.thu - so.chi],
      ['Lãi bán lại ước tính', so.lai]];
    html += tong.map(function (row) {
      return '<div><dt>' + row[0] + '</dt><dd class="sz ' + (row[1] < 0 ? 'do' : '') + '">' +
        G.so(row[1]) + ' GL</dd></div>';
    }).join('') + '</dl><p>' + G.so(so.luot) + ' lượt mua bán · ' + G.so(so.luotDoi) + ' lần đổi hàng.</p>' +
      '<p class="mo">Lãi ước tính theo giá mua bình quân từng tài nguyên, chỉ tính phần có giá vốn. ' +
      'Không theo dõi hàng đã tiêu dùng, khai thác hay đổi trực tiếp. Không tính tiền đang giữ.</p>' +
      baoCaoCho(so.theoNgay || []) + '<h4>60 giao dịch gần nhất</h4><ol class="de-nghi">';
    return html + so.ds.map(function (row) {
      var ban = row.ben === 'ban', doi = row.ben === 'doi';
      var noi = (doi ? 'Đổi ' : ban ? 'Bán ' : 'Mua ') + matHang(row.res, row.so);
      noi += doi ? ' lấy ' + matHang(row.resDoi, row.soDoi) : ' × ' + G.so(row.gia) + ' GL';
      var tien = doi ? '' : ban ? 'Thu ' + G.so(row.thu) + ' GL sau thuế' : 'Chi ' + G.so(row.tong) + ' GL';
      if (row.banLai) tien += ' · Lãi ' + G.so(row.banLai) + ' đơn vị: ' + G.so(row.lai) + ' GL';
      if (row.diem < row.thu) tien += ' · Tính vào xếp hạng: ' + G.so(row.diem) + ' GL';
      return '<li><div><small>' + G.gio(row.khi * 1000) + ' · ' + cho[row.loai] + ' · ' + U.esc(row.ten) +
        '</small><b>' + noi + '</b><small>' + tien + '</small></div></li>';
    }).join('') + '</ol></section>';
  };

  function taiHopDong() {
    var lan = MP.lanHD = (MP.lanHD || 0) + 1;
    return api('/api/hopdong').then(function (r) {
      if (lan !== MP.lanHD || JSON.stringify(r) === JSON.stringify(MP.hopDong)) return;
      MP.hopDong = r;
      if (U.man === 'taichinh' && U.tabTC === 'hopdong') U.ve();
    }, function (err) {
      if (lan === MP.lanHD) U.toast(err.message, 'loi');
    });
  }

  function nutDeNghi(act, loai, id, ten, chinh) {
    return '<button class="nut nho' + (chinh ? ' oke' : '') + '" data-act="' + act + '" data-loai="' + loai +
      '" data-id="' + id + '">' + ten + '</button>';
  }

  function nutDoiTac(tk, daLuu) {
    return '<button class="nut nho" data-act="hd-doi-tac" data-tk="' + tk + '" data-loai="' +
      (daLuu ? 'boDoiTac' : 'luuDoiTac') + '">' + (daLuu ? 'Bỏ lưu' : 'Lưu đối tác') + '</button>';
  }

  function chaoLai(tk, ten, hd) {
    return '<button class="nut nho" data-act="hd-mo" data-tk="' + tk + '" data-ten="' + U.esc(ten) + '"' +
      (hd ? ' data-mau="' + hd.id + '">Chào lại #' + hd.id : '>Chào bán') + '</button>';
  }

  function dieuKhoan(hd, ban) {
    var hang = matHang(hd.res, hd.so);
    if (!hd.resDoi) return hang + ' × ' + G.so(hd.gia) + ' GL = ' + G.so(hd.so * hd.gia) + ' GL';
    var doi = matHang(hd.resDoi, hd.soDoi);
    return 'Giao ' + (ban ? hang : doi) + ' → Nhận ' + (ban ? doi : hang);
  }

  U.hopDong = function () {
    var h = '<h3 class="cach-tren-md">Hợp đồng riêng</h3><p>Chọn Chào bán bên cạnh một chỉ huy trên ' +
      '<button class="nut nho" data-act="man" data-man="thienha">Bản đồ Thiên Hà</button>.</p>' +
      '<p class="mo">Đề nghị có hạn 24 giờ, không giữ hàng. Bán bằng GL chịu thuế 5%. Đổi hàng không tính GL. ' +
      'Hàng về sau 6 giờ. Kho nhận: <b>' + U.esc(U.ht().ten) + '</b> ' + G.tdStr(U.ht().c) + '.</p>';
    if (!MP.hopDong) return h + '<p>Đang tải hợp đồng…</p>';
    var so = MP.hopDong, luu = new Set(so.doiTac.map(function (row) { return row.id; }));
    h += '<h4>Đang chờ · ' + so.ds.length + '/20</h4>';
    if (!so.ds.length) h += '<p>Không có đề nghị đang chờ.</p>';
    else h += '<ul class="de-nghi" id="hop-dong">' + so.ds.map(function (hd) {
      var ban = hd.ban === MP.tk;
      var tk = ban ? hd.mua : hd.ban;
      var nut = ban ? nutDeNghi('hd-tra-loi', 'huy', hd.id, 'Rút đề nghị') :
        nutDeNghi('hd-tra-loi', 'ky', hd.id, hd.resDoi ? 'Đổi hàng' : 'Mua ' + G.so(hd.so * hd.gia) + ' GL', true) +
        nutDeNghi('hd-tra-loi', 'tuChoi', hd.id, 'Từ chối');
      if (!luu.has(tk)) nut += nutDoiTac(tk, false);
      return '<li><div><small>#' + hd.id + ' · ' + (ban ? 'Gửi tới ' : 'Nhận từ ') +
        U.esc(ban ? hd.tenMua : hd.tenBan) + ' · Còn ' + U.dem(hd.han) + '</small><b>' + dieuKhoan(hd, ban) +
        '</b><small>Kho bên gửi [' + U.esc(hd.kho) + ']</small></div><div class="quy-lenh">' + nut + '</div></li>';
    }).join('') + '</ul>';
    h += '<h4>Đối tác yêu thích · ' + so.doiTac.length + '/20</h4>';
    if (!so.doiTac.length) h += '<p class="mo">Lưu đối tác từ một đề nghị hoặc từ lịch sử để chào bán nhanh.</p>';
    else h += '<ul class="de-nghi" id="doi-tac">' + so.doiTac.map(function (row) {
      var mau = so.lichSu.find(function (hd) { return hd.mua === row.id && hd.ban === MP.tk; });
      return '<li><b>' + U.esc(row.ten) + '</b><div class="quy-lenh">' + chaoLai(row.id, row.ten, mau) +
        nutDoiTac(row.id, true) + '</div></li>';
    }).join('') + '</ul>';
    var ketQua = { ky: 'Đã ký', huy: 'Đã rút', tuChoi: 'Đã từ chối', hetHan: 'Hết hạn' };
    h += '<details class="so-de-quoc" id="lich-su-hd"><summary>Lịch sử hợp đồng · ' + so.lichSu.length +
      '</summary><p>30 hợp đồng gần nhất của bạn. Tổng giá trị tính trước thuế.</p>';
    if (!so.lichSu.length) return h + '<p>Chưa có hợp đồng kết thúc.</p></details>';
    return h + '<ol class="de-nghi">' + so.lichSu.map(function (hd) {
      var ban = hd.ban === MP.tk, tk = ban ? hd.mua : hd.ban, ten = ban ? hd.tenMua : hd.tenBan;
      var nut = ban ? chaoLai(tk, ten, hd) : '';
      if (!luu.has(tk)) nut += nutDoiTac(tk, false);
      return '<li><div><small>#' + hd.id + ' · ' + G.gio(hd.khi * 1000) + '</small><b>' + ketQua[hd.ketQua] +
        ' · ' + (ban ? 'Gửi tới ' : 'Nhận từ ') + U.esc(ten) + '</b><small>' + dieuKhoan(hd, ban) +
        '</small></div><div class="quy-lenh">' + nut + '</div></li>';
    }).join('') + '</ol></details>';
  };

  function bangQuy(quy) {
    var tuan = quy.tuan;
    var viec = [
      ['Góp đủ ngân sách', tuan.so, 1000, 'GL'],
      ['Cùng góp sức', tuan.nguoi, 2, 'chỉ huy'],
      ['Duy trì tiếp tế', tuan.ngay, 3, 'ngày có đóng góp']
    ];
    var dat = viec.filter(function (item) { return item[1] >= item[2]; }).length;
    var chi = MP.lm.laChu && MP.lm.tv.length > 1 && quy.khaDung > 0;
    var ns = quy.nganSach;
    return '<section id="quy-lm" class="panel"><h2>Ngân quỹ liên minh</h2><div class="noi">' +
      '<div class="quy-lenh"><b class="sz" id="quy-du">' + G.so(quy.soDu) + ' GL</b>' +
      '<button class="nut oke" data-act="quy-mo" data-loai="gop">Góp quỹ</button>' +
      (chi ? '<button class="nut" data-act="quy-mo" data-loai="chi">Cấp hỗ trợ</button>' : '') +
      (MP.lm.laChu ? '<button class="nut" data-act="kho-mo" data-loai="nganSach">Đặt ngân sách</button>' : '') +
      '</div><p id="quy-phan-bo">Có thể hỗ trợ <b>' + G.so(quy.khaDung) + ' GL</b> · Dành xây trạm <b>' +
      G.so(quy.duTru) + ' GL</b> · Thuế chuyển tiền <b>' + quy.thue + '%</b>.</p>' +
      '<p>Tuần này: thu thuế ' + G.so(ns.thue) + ' GL · Chi hỗ trợ ' + G.so(ns.chi) +
      ' GL · Xây dựng ' + G.so(ns.xay) + ' GL.</p>' +
      '<p class="mo">Chỉ chủ liên minh được cấp tiền cho thành viên khác. Quỹ mất khi giải tán.</p>' +
      '<h3>Nhiệm vụ tuần · ' + dat + '/3</h3><div class="luoi muc-tieu">' + viec.map(function (item) {
        return '<div><b>' + item[0] + '</b><progress aria-label="' + item[0] + '" max="' + item[2] +
          '" value="' + Math.min(item[1], item[2]) + '"></progress><small>' + G.so(item[1]) + ' / ' +
          G.so(item[2]) + ' ' + item[3] + (item[1] >= item[2] ? ' · Đã đạt' : '') + '</small></div>';
      }).join('') + '</div><p class="mo">Tuần mới lúc 00:00 thứ Hai (giờ Việt Nam) · Còn ' +
      U.dem(tuan.hetHan) + '. Tính tổng đóng góp, không trừ hỗ trợ và không phát thưởng.</p>' +
      '<details class="so-de-quoc" id="quy-so"><summary>Sổ quỹ · ' + quy.so.length + ' lần gần nhất</summary>' +
      (quy.so.length ? '<ol class="giao-dich">' + quy.so.map(function (dong) {
        var nhan = dong.loai === 'thue' ? 'Thuế · ' : dong.loai === 'xay' ? 'Xây trạm · ' : '';
        return '<li><b>' + nhan + U.esc(dong.ten) + (dong.nhan ? ' → ' + U.esc(dong.nhan) : '') + '</b>' +
          '<span class="sz ' + (dong.so < 0 ? 'do' : 'luc') + '">' + (dong.so > 0 ? '+' : '') + G.so(dong.so) +
          ' GL</span><small>' + G.gio(dong.khi * 1000) + '</small></li>';
      }).join('') + '</ol>' : '<p>Chưa có giao dịch. Chọn Góp quỹ để bắt đầu.</p>') +
      '</details></div></section>';
  }

  function vatTu(ds) {
    return Object.keys(ds).map(function (res) {
      return G.so(ds[res]) + ' ' + G.byId(G.RES, res).ten;
    }).join(' + ');
  }

  function thanhTuuLM(kho) {
    var h = '<details class="so-de-quoc" id="huy-hieu-lm"><summary>Liên minh cấp ' + kho.capLM +
      ' · ' + (kho.capLM - 1) + '/' + kho.huyHieu.length + ' huy hiệu</summary><ul class="huy-hieu">';
    kho.huyHieu.forEach(function (muc) {
      h += '<li' + (muc.dat ? ' class="dat"' : '') + '><b>' + U.esc(muc.ten) + '</b><small>' +
        (muc.dat ? 'Đã đạt · ' : 'Chưa đạt · ') + U.esc(muc.dieuKien) + '</small></li>';
    });
    h += '</ul></details><details class="so-de-quoc" id="gop-lm"><summary>Đóng góp tuần · ' +
      kho.hang.length + ' thành viên</summary><p>Xếp theo hàng góp ròng, gồm cả vật liệu xây trạm. ' +
      'Nếu bằng nhau, ưu tiên Galana tự nguyện, không tính thuế.</p>';
    if (!kho.hang.length) return h + '<p>Góp hàng hoặc Galana để vào bảng tuần này.</p></details>';
    return h + '<ol class="hang-lm">' + kho.hang.map(function (row, index) {
      return '<li><span class="sz">#' + (index + 1) + '</span><b>' + U.esc(row.ten) +
        (row.tk === MP.tk ? ' (ta)' : '') + '</b><span class="sz">' + G.so(row.rong) + ' hàng ròng · ' +
        G.so(row.gl) + ' GL</span></li>';
    }).join('') + '</ol></details>';
  }

  function cayCongNghe(lm) {
    var kho = lm.kho, tram = kho.tram;
    var h = '<ul class="lm-nhanh">';
    kho.nhanh.forEach(function (muc) {
      h += '<li><div><b>' + U.esc(muc.ten) + '</b> · ' + (muc.daHoc ? 'Đã nghiên cứu' :
        (!kho.cap ? 'Cần Kho nén cấp 1' : muc.duHang ? 'Đủ vật liệu' : 'Thiếu vật liệu')) +
        '<br>' + U.esc(muc.tacDung) + (!muc.daHoc ? '<br>' + vatTu(muc.gia) : '') + '</div>';
      if (kho.duocNghienCuu && !muc.daHoc)
        h += '<button class="nut" data-act="kho-mo" data-loai="nhanh" data-id="' + muc.id +
          '" aria-label="Nghiên cứu ' + U.esc(muc.ten) + '"' +
          (!kho.cap || !muc.duHang ? ' disabled' : '') + '>Nghiên cứu</button>';
      h += '</li>';
    });
    h += '</ul><h3>Trạm trung chuyển</h3>';
    if (tram.xong) return h + '<p class="luc" id="tram-xong">Đã hoàn thành · Mỗi loại chứa thêm ' +
      G.so(tram.them) + ' đơn vị.</p>';
    h += '<p>Hoàn thành trạm để tăng sức chứa mỗi loại thêm ' + G.so(tram.them) + ' đơn vị.</p>';
    if (tram.khoiCong === null) {
      h += '<p>' + (tram.mo ? 'Đã có Điều phối.' : 'Cần nghiên cứu Điều phối.') + ' Ngân sách: ' +
        G.so(lm.quy.duTru) + ' / ' + G.so(tram.gia) + ' GL. Vật liệu: ' + vatTu(tram.can) + '.</p>';
      if (lm.laChu) h += '<button class="nut" data-act="kho-mo" data-loai="khoiCong"' +
        (!tram.mo || lm.quy.duTru < tram.gia ? ' disabled' : '') + '>Khởi công trạm</button>';
      return h;
    }
    return h + '<p>Góp trực tiếp từ hành tinh đang chọn. Vật liệu được tính vào tiếp tế tuần.</p>' +
      '<ul class="kho-ngan muc-tieu" id="tram-tien-do">' + Object.keys(tram.can).map(function (res) {
        var ten = G.byId(G.RES, res).ten, co = tram.daGop[res], can = tram.can[res];
        return '<li><div>' + ten + '<b class="sz">' + G.so(co) + ' / ' + G.so(can) + '</b>' +
          '<progress aria-label="' + ten + ' xây trạm" value="' + co + '" max="' + can + '"></progress></div>' +
          (co < can ? '<button class="nut" data-act="kho-mo" data-loai="xay" data-res="' + res +
          '" aria-label="Góp ' + ten + ' xây trạm">Góp xây</button>' : '<span>Đã đủ</span>') + '</li>';
      }).join('') + '</ul>';
  }

  function bangKhoLM(lm) {
    var kho = lm.kho, nv = kho.nhiemVu, ht = U.ht();
    var vai = lm.laChu ? 'Chủ liên minh' : kho.tenVai[kho.vai[MP.tk] || 'thanhVien'];
    var h = '<section id="kho-lm" class="panel"><h2>Kho tài nguyên liên minh</h2><div class="noi">' +
      '<p><b>' + U.esc(vai) + '</b> · Mỗi loại chứa tối đa <b class="sz">' + G.so(kho.sucChua) + '</b>.</p>' +
      '<ul class="kho-ngan">';
    G.RES_HANH_TINH.forEach(function (res) {
      var loai = G.byId(G.RES, res), ton = kho.ton[res];
      h += '<li><div>' + U.chamRes(loai) + loai.ten + '<b class="sz" id="ton-' + res + '">' + G.so(ton) +
        '</b><meter min="0" max="' + kho.sucChua + '" value="' + ton + '" aria-label="Lượng ' + loai.ten +
        ' trong kho"></meter></div><button class="nut nho" data-act="kho-mo" data-loai="gop" data-res="' +
        res + '" aria-label="Góp ' + loai.ten + '"' + (ton >= kho.sucChua ? ' disabled' : '') + '>Góp</button>';
      if (kho.duocCap && lm.tv.length > 1)
        h += '<button class="nut nho" data-act="kho-mo" data-loai="cap" data-res="' + res +
          '" aria-label="Cấp ' + loai.ten + '"' + (ton ? '' : ' disabled') + '>Cấp</button>';
      h += '</li>';
    });
    h += '</ul><p>Góp từ <b>' + U.esc(ht.ten) + ' ' + G.tdStr(ht.c) + '</b>. Chủ liên minh và thủ kho ' +
      'có thể cấp hàng tới hành tinh mẹ của thành viên khác.</p>' +
      '<h3>Công nghệ Kho nén · Cấp ' + kho.cap + '</h3>';
    if (kho.gia) {
      h += '<p>Nâng cấp để tăng sức chứa mỗi loại lên <b>' + G.so(kho.sucChua + 10000) + '</b>. ' +
        'Chi từ kho: ' + vatTu(kho.gia) + '.</p>';
      if (kho.duocNghienCuu) {
        h += '<button class="nut" data-act="kho-mo" data-loai="nghienCuu"' + (kho.thieu ? ' disabled' : '') +
          '>Nghiên cứu cấp ' + (kho.cap + 1) + '</button>';
        if (kho.thieu) h += '<p>Còn thiếu ' + Object.keys(kho.gia).filter(res => kho.ton[res] < kho.gia[res])
          .map(res => G.so(kho.gia[res] - kho.ton[res]) + ' ' + G.byId(G.RES, res).ten).join(' và ') + '.</p>';
      } else h += '<p>Chủ liên minh hoặc trưởng nghiên cứu có thể nâng cấp.</p>';
    } else h += '<p>Kho đã đạt cấp tối đa.</p>';
    h += cayCongNghe(lm);
    h += '<h3>Tiếp tế tuần · Còn ' + U.dem(lm.quy.tuan.hetHan) + '</h3><div class="luoi muc-tieu">' +
      [['Tổng góp ròng', nv.tong, nv.soLuong], ['Thành viên góp từ ' + G.so(nv.moiNguoi), nv.nguoi, nv.soNguoi]]
        .map(function (muc) {
          return '<div><b>' + muc[0] + '</b><progress aria-label="' + muc[0] + '" max="' + muc[2] +
            '" value="' + Math.max(0, Math.min(muc[1], muc[2])) + '"></progress><span class="sz">' +
            G.so(muc[1]) + ' / ' + G.so(muc[2]) + '</span></div>';
        }).join('') + '</div><p>Phần của bạn: <b>' + G.so(nv.cuaTa) + '</b>. Tính hàng góp trừ hàng nhận ' +
      'từ 00:00 thứ Hai, giờ Việt Nam. Nghiên cứu không trừ tiến độ.</p>';
    if (nv.daNhan) h += '<p class="luc">Đã nhận vào kho: ' + vatTu(nv.thuong) + '.</p>';
    else {
      h += '<p>Đạt cả hai mốc để nhận ' + vatTu(nv.thuong) + ' vào kho, một lần mỗi tuần.</p>';
      if (nv.du && nv.day) h += '<p>Kho thiếu chỗ nhận thưởng. Cấp bớt hàng hoặc nâng cấp kho.</p>';
      if (nv.du && !nv.day)
        h += '<button class="nut oke" data-act="kho-mo" data-loai="thuong">Nhận thưởng chung</button>';
    }
    return h + thanhTuuLM(kho) + '</div></section>';
  }

  function ngoaiGiao(lm) {
    var hoSo = lm.hoSo, tt = hoSo.thanhTich;
    var h = '<section class="panel" id="ngoai-giao"><h2>Ngoại giao · Đình chiến</h2><div class="noi">' +
      '<p>Hai chủ liên minh cùng ký để đình chiến 7 ngày. Lệnh chiến tranh cũ tạm dừng, không bị xoá. ' +
      'Không thể rút sau khi ký. Đề nghị hết hạn sau 24 giờ.</p>';
    if (lm.laChu) {
      var ds = lm.ds.filter(function (row) {
        return row.maLM !== lm.quy.id && !hoSo.uoc.some(function (item) {
          return row.maLM === item.gui || row.maLM === item.nhan;
        });
      });
      if (ds.length) h += '<div class="quy-lenh"><select id="uoc-ben" aria-label="Liên minh đối tác">' +
        '<option value="">Chọn liên minh</option>' + ds.map(function (row) {
          return '<option value="' + row.maLM + '">' + U.esc(row.ten) + '</option>';
        }).join('') + '</select>' + nutDeNghi('uoc-mo', 'gui', 0, 'Đề nghị đình chiến', true) + '</div>';
    }
    if (!hoSo.uoc.length) h += '<p class="mo">Chưa có đề nghị hoặc hiệp ước nào.</p>';
    h += '<ul class="de-nghi">' + hoSo.uoc.map(function (item) {
      var gui = item.gui === lm.quy.id, ky = item.ky !== null, nut = '';
      if (lm.laChu && !ky) nut = gui ? nutDeNghi('uoc-mo', 'huy', item.id, 'Rút đề nghị') :
        nutDeNghi('uoc-mo', 'ky', item.id, 'Ký hiệp ước', true) + nutDeNghi('uoc-mo', 'tuChoi', item.id, 'Từ chối');
      return '<li><div><b>' + U.esc(gui ? item.benNhan : item.benGui) + '</b><small>' +
        (ky ? 'Đang đình chiến' : gui ? 'Đã gửi' : 'Chờ trả lời') + ' · Còn ' + U.dem(item.han) +
        '</small></div><div class="quy-lenh">' + nut + '</div></li>';
    }).join('') + '</ul></div></section>';
    return h + '<section class="panel" id="thanh-tich-lm"><h2>Thành tích liên minh</h2><div class="noi">' +
      '<p><b>' + G.so(tt.nguoi) + ' chỉ huy</b> đã góp <b>' + G.so(tt.gop) + ' GL</b> · Đã hỗ trợ ' +
      G.so(tt.hoTro) + ' GL · ' + tt.hiepUoc + ' hiệp ước có hiệu lực.</p>' +
      '<details class="so-de-quoc" id="nhat-ky-lm"><summary>Nhật ký hoạt động · ' + hoSo.nhatKy.length +
      ' mục gần nhất</summary><ol class="lich-su-ht">' + hoSo.nhatKy.map(function (row) {
        return '<li><small>' + G.gio(row.khi * 1000) + '</small> · ' + U.esc(row.noi) + '</li>';
      }).join('') + '</ol></details></div></section>';
  }

  var kieuTuyen = { mo: 'Nhận đơn', moi: 'Chỉ mời', dong: 'Tạm đóng' };
  var lenhCD = {
    hoSo: 'Sửa hồ sơ', moi: 'Mời thành viên', rut: 'Rút lời mời', nhan: 'Nhận lời', tuChoi: 'Từ chối',
    dang: 'Đăng thông báo', ghim: 'Ghim', boGhim: 'Bỏ ghim', go: 'Gỡ tin'
  };

  function nutCD(loai, id, khoa) {
    return '<button class="nut nho" data-act="cd-mo" data-loai="' + loai + '" data-id="' + (id || 0) +
      '"' + (khoa ? ' disabled' : '') + '>' + lenhCD[loai] + '</button>';
  }

  function hoSoCongKhai(row) {
    return '<div><b class="tag-lm">' + U.esc(row.ten) + '</b> · ' + kieuTuyen[row.tuyen] + ' · Từ ' +
      G.so(row.diemMin) + ' điểm<small>Chủ: ' + U.esc(row.tenChu) + ' · ' + row.sl + ' thành viên · ' +
      G.so(row.diem) + ' điểm · Lập ' + G.gio(row.tao * 1000) + '</small>' +
      (row.mota ? '<p>' + U.esc(row.mota) + '</p>' : '') + '</div>';
  }

  U.danhBaLM = function () {
    var lm = MP.lm;
    if (!lm) return '<p>Đang tải danh bạ…</p>';
    var daVao = !!U.st().lm;
    var h = daVao ? '' : '<p>Gia nhập để tăng 5% sản lượng và dùng kênh chat riêng. Bạn có ' +
      G.so(lm.diemTa) + ' điểm · Mã chỉ huy #' + MP.tk + '.</p>';
    if (!daVao && lm.loiMoi?.length) {
      h += '<h3>Lời mời gia nhập</h3><ul id="lm-loi-moi" class="lm-cong-dong">';
      lm.loiMoi.forEach(function (thu) {
        var ben = lm.ds.find(row => row.maLM === thu.quy);
        if (!ben) return;
        var lyDo = ben.tuyen === 'dong' ? 'Tạm đóng tuyển' : lm.diemTa < ben.diemMin ? 'Chưa đủ điểm' : '';
        h += '<li><div><b>' + U.esc(thu.ten) + '</b> · Còn ' + U.dem(thu.han) +
          (lyDo ? '<small>' + lyDo + '</small>' : '') + '</div>' + nutCD('nhan', thu.id, lyDo) +
          nutCD('tuChoi', thu.id) + '</li>';
      });
      h += '</ul>';
    }
    if (!lm.ds.length) return h + '<p>Chưa có liên minh. Bạn có thể lập liên minh đầu tiên.</p>';
    return h + '<ul class="lm-cong-dong" id="lm-danh-ba">' + lm.ds.map(function (row) {
      var daXin = U.nguon.daXin(row.ten);
      var khoa = daXin ? 'Đã gửi đơn' : row.tuyen !== 'mo' ? kieuTuyen[row.tuyen] :
        lm.diemTa < row.diemMin ? 'Chưa đủ điểm' : '';
      return '<li>' + hoSoCongKhai(row) + (daVao ? '' : '<button class="nut nho oke" data-act="lm-vao" ' +
        'data-ten="' + U.esc(row.ten) + '" data-ma="' + row.maLM + '"' + (khoa ? ' disabled' : '') + '>' +
        (khoa || 'Xin vào') + '</button>') + '</li>';
    }).join('') + '</ul>';
  };

  function bangCongDong(lm) {
    var nb = lm.noiBo, hd = nb.hoatDong, chu = lm.laChu;
    var ben = lm.ds.find(row => row.maLM === lm.quy.id);
    var h = '<section id="lm-noi-bo" class="panel"><h2>Bản tin nội bộ</h2><div class="noi">';
    if (chu) h += nutCD('dang', 0, nb.thongBao.length >= 10);
    if (!nb.thongBao.length) h += '<p>Chưa có thông báo từ chủ liên minh.</p>';
    if (chu && nb.thongBao.length >= 10) h += '<p>Đã đủ 10 tin. Gỡ một tin cũ để đăng tin mới.</p>';
    h += '<ul id="lm-tin" class="lm-cong-dong">' + nb.thongBao.map(function (tin) {
      return '<li' + (tin.ghim ? ' class="lm-ghim"' : '') + '><div><small>' + (tin.ghim ? 'Đã ghim · ' : '') +
        U.esc(tin.tacGia) + ' · ' + G.gio(tin.khi * 1000) + '</small><p>' + U.esc(tin.noi) + '</p></div>' +
        (chu ? nutCD(tin.ghim ? 'boGhim' : 'ghim', tin.id) + nutCD('go', tin.id) : '') + '</li>';
    }).join('') + '</ul><details class="so-de-quoc" id="lm-bien-dong"><summary>7 ngày qua · ' +
      hd.ganDay + '/' + hd.so + ' thành viên hoạt động</summary><p>' + hd.vao + ' lượt gia nhập · ' +
      hd.roi + ' lượt rời. Tính cả người bị loại hoặc xoá tài khoản.</p>' +
      '<h3>Lịch sử thành viên · 30 lượt gần nhất</h3><ol class="lich-su-ht">' + nb.lichSu.map(function (row) {
        return '<li><small>' + G.gio(row.khi * 1000) + '</small> · ' + U.esc(row.ten) +
          (row.vao ? ' gia nhập' : ' rời liên minh') + '</li>';
      }).join('') + '</ol>' + (!nb.lichSu.length ? '<p>Chưa có thay đổi kể từ khi mở sổ.</p>' : '') + '</details>';
    if (chu && ben) {
      h += '<h3>Tuyển thành viên</h3><div class="lm-cong-dong">' + hoSoCongKhai(ben) +
        '<div class="quy-lenh">' + nutCD('hoSo') + nutCD('moi', 0, ben.tuyen === 'dong') + '</div></div>';
      if (nb.daMoi.length) h += '<ul id="lm-da-moi" class="lm-cong-dong">' + nb.daMoi.map(function (thu) {
        return '<li><div>' + U.esc(thu.ten) + ' · Còn ' + U.dem(thu.han) + '</div>' + nutCD('rut', thu.id) + '</li>';
      }).join('') + '</ul>';
    }
    return h + '<details class="so-de-quoc" id="lm-cong-khai"><summary>Danh bạ liên minh · ' + lm.ds.length +
      '</summary>' + U.danhBaLM() + '</details></div></section>';
  }

  /* thêm phần lập liên minh vào màn liên minh */
  var lmGoc = U.m_lienminh;
  U.m_lienminh = function () {
    var st = U.st();
    var h = lmGoc();
    if (st.lm && MP.lm?.quy?.lm === st.lm.ten && MP.lm.noiBo) h = bangCongDong(MP.lm) + h;
    if (st.lm && MP.lm?.quy?.lm === st.lm.ten && MP.lm.kho) h += bangKhoLM(MP.lm);
    if (st.lm && MP.lm?.quy?.lm === st.lm.ten) h += bangQuy(MP.lm.quy);
    if (st.lm && MP.lm?.hoSo?.ten === st.lm.ten) h += ngoaiGiao(MP.lm);
    if (!st.lm) {
      var theCu = document.getElementById('lm-tag');
      var tenCu = document.getElementById('lm-ten');
      h += '<div class="panel"><h2>Lập liên minh mới</h2><div class="noi">' +
        '<div class="gal-dh"><label for="lm-tag">Thẻ</label><input id="lm-tag" maxlength="6" style="width:80px"' +
        ' placeholder="THDC" value="' + U.esc(theCu ? theCu.value : '') + '">' +
        '<label for="lm-ten">Tên</label><input id="lm-ten" maxlength="32" style="width:220px"' +
        ' placeholder="Thiên Hà Đại Chiến" value="' + U.esc(tenCu ? tenCu.value : '') + '">' +
        '<button class="nut oke" data-act="lm-tao">Lập</button></div>' +
        '<p class="mo">Thẻ 2–6 chữ/số, hiện trước tên trên bảng xếp hạng. Người lập là chủ liên minh.</p>' +
        '</div></div>';
    }
    if (!st.lm && MP.lm && MP.lm.xin && MP.lm.xin.length) {
      h += '<div class="panel"><h2>Đơn đang chờ duyệt</h2><div class="noi">';
      for (var x = 0; x < MP.lm.xin.length; x++)
        h += '<div><span class="tag-lm">' + U.esc(MP.lm.xin[x].lm) + '</span> · gửi ' +
          G.gio(MP.lm.xin[x].khi * 1000) + '</div>';
      h += '</div></div>';
    }
    if (st.lm && MP.lm?.quy?.lm === st.lm.ten && MP.lm.laChu) {
      var don = MP.lm.don || [], tv = MP.lm.tv || [];
      h += '<div class="panel"><h2>Bộ Chỉ Huy Liên Minh</h2><div class="noi">' +
        '<p class="mo">Chủ liên minh duyệt thành viên, loại người vi phạm hoặc chuyển quyền chỉ huy. ' +
        'Phải chuyển quyền trước khi rời nếu liên minh còn người khác.</p>';
      h += '<h3 class="cach-tren-sm">Đơn xin gia nhập</h3>';
      if (!don.length) h += '<span class="mo">Không có đơn nào đang chờ.</span>';
      else {
        h += '<div class="bang-cuon"><table><tr><th>Chỉ huy</th><th ' +
          'class="r">Điểm</th><th class="r">Hành tinh</th><th></th></tr>';
        for (var d = 0; d < don.length; d++)
          h += '<tr><td>' + U.esc(don[d].hienthi) + '</td><td class="r sz">' + G.so(don[d].diem) +
            '</td><td class="r sz">' + don[d].soHT + '</td><td class="r">' +
            '<button class="nut nho oke" data-act="lm-duyet" data-tk="' + don[d].tk + '">Duyệt</button> ' +
            '<button class="nut nho xoa" data-act="lm-tu-choi" data-tk="' + don[d].tk + '">Từ chối</button></td></tr>';
        h += '</table></div>';
      }
      if (tv.length > 1) {
        h += '<h3 class="cach-tren-md">Điều hành thành viên</h3><p>Đổi chủ sẽ thu hồi mọi quyền đã giao.</p>' +
          '<ul class="lm-dieu-hanh">';
        for (var v = 0; v < tv.length; v++) if (!tv[v].ta)
          h += '<li><div><b>' + U.esc(tv[v].ten) + '</b> · ' + G.so(tv[v].diem) + ' điểm<br>' +
            U.esc(MP.lm.kho.tenVai[MP.lm.kho.vai[tv[v].tk] || 'thanhVien']) + '</div>' +
            '<button class="nut nho" data-act="kho-mo" data-loai="phanQuyen" data-tk="' + tv[v].tk +
            '">Phân quyền</button>' +
            '<button class="nut nho" data-act="lm-chuyen" data-tk="' + tv[v].tk + '" data-ten="' +
              U.esc(tv[v].ten) + '">Chuyển quyền</button> ' +
            '<button class="nut nho xoa" data-act="lm-duoi" data-tk="' + tv[v].tk + '" data-ten="' +
              U.esc(tv[v].ten) + '">Loại</button></li>';
        h += '</ul>';
      }
      h += '</div></div>';
    }
    var chien = MP.lm && MP.lm.chien;
    if (chien) {
      h += '<div class="panel"><h2>Lệnh chiến tranh</h2><div class="noi">' +
        '<p class="mo">Lệnh nhắm tới một chỉ huy và chỉ có hiệu lực sau 24 giờ. Khi đang ở liên minh, ' +
        'chỉ chủ liên minh ra lệnh; mọi thành viên hiện tại cùng hưởng quyền giao chiến.</p>';
      h += '<h3 class="cach-tren-sm">Bên ta đã tuyên</h3>';
      if (!chien.di.length) h += '<span class="mo">Chưa tuyên chiến với ai.</span>';
      else {
        h += '<div class="bang-cuon"><table><tr><th>Mục tiêu</th><th>Liên ' +
          'minh</th><th>Lúc tuyên</th><th>Trạng thái</th></tr>';
        for (var cd = 0; cd < chien.di.length; cd++) {
          var wd = chien.di[cd];
          var tt = wd.trang === 'hieuluc' ? '<span class="do">Được phép giao chiến</span>' :
            wd.trang === 'dinhchien' ? 'Đình chiến · ' + U.dem(wd.hieuLuc) :
            (wd.trang === 'dongminh' ? '<span class="luc">Đồng minh — đình chỉ</span>' :
              '<span class="vang">Chờ ' + U.dem(wd.hieuLuc) + '</span>');
          h += '<tr><td><b>' + U.esc(wd.tenD) + '</b></td><td class="tag-lm">' + U.esc(wd.lmD || '') +
            '</td><td class="sz">' + G.gio(wd.khi * 1000) + '</td><td>' + tt + '</td></tr>';
        }
        h += '</table></div>';
      }
      h += '<h3 class="cach-tren-md">Bên tuyên chiến với ta</h3>';
      if (!chien.den.length) h += '<span class="mo">Không có lệnh nào nhắm tới ta.</span>';
      else {
        h += '<div class="bang-cuon"><table><tr><th>Bên tuyên</th><th>Lúc tuyên</th><th>Trạng thái</th></tr>';
        for (var ct = 0; ct < chien.den.length; ct++) {
          var wi = chien.den[ct];
          var ti = wi.trang === 'dongminh' ? '<span class="luc">Đồng minh — đình chỉ</span>' :
            wi.trang === 'dinhchien' ? 'Đình chiến · ' + U.dem(wi.hieuLuc) :
            (wi.trang === 'dinhchi' ? '<span class="mo">Bên tuyên đã vào liên minh — đình chỉ</span>' :
              (wi.duoc ? '<span class="do">Đã có hiệu lực</span>' :
                '<span class="vang">Còn ' + U.dem(wi.hieuLuc) + '</span>'));
          h += '<tr><td><b>' + U.esc(wi.ben) + '</b></td><td class="sz">' + G.gio(wi.khi * 1000) +
            '</td><td>' + ti + '</td></tr>';
        }
        h += '</table></div>';
      }
      h += '</div></div>';
    }
    return h;
  };

  /* -------------------------------------------------- hành động riêng -- */
  function soO2(e) { return e ? Math.max(0, Math.floor(+e.value || 0)) : 0; }
  function luuGia(el, dl) {
    el.disabled = true;
    api('/api/cho/canh-gia', dl).then(function (r) {
      apDung(r);
      if (dl.gia !== null && el.isConnected) U.dongHop();
      U.ve();
      U.toast(dl.gia === null ? 'Đã bỏ theo dõi.' : 'Đã lưu cảnh báo giá.', 'ok');
    }, function (err) { el.disabled = false; U.toast(err.message, 'loi'); });
  }
  var tabTCCu = APP.ACT['tab-tc'];
  function xuLyHD(el, dl) {
    el.disabled = true;
    api('/api/hopdong', dl).then(function (r) {
      if (r.st) apDung(r);
      if (r.nhacHopTac) U.st().nhacHopTac = r.nhacHopTac;
      if (dl.loai === 'luuDoiTac' || dl.loai === 'boDoiTac') {
        U.toast(dl.loai === 'luuDoiTac' ? 'Đã lưu đối tác.' : 'Đã bỏ lưu đối tác.', 'ok');
        return taiHopDong();
      }
      if (el.isConnected) U.dongHop();
      MP.hopDong = null;
      U.tabTC = 'hopdong';
      U.denMan('taichinh');
      U.toast({ gui: 'Đã gửi hợp đồng.', ky: 'Đã ký. Hàng về sau 6 giờ.', huy: 'Đã rút đề nghị.',
        tuChoi: 'Đã từ chối.' }[dl.loai], 'ok');
    }, function (err) {
      el.disabled = false;
      if (err.message === 'Phiên đã thay đổi.') return;
      U.toast(err.message, 'loi');
      if (token && dl.loai !== 'gui') taiHopDong();
    });
  }

  function taiCho(loai, lamMoi) {
    if (loai !== 'sieuthi' && loai !== 'tudo') return null;
    if (!lamMoi && MP._choDangTai === loai && MP._choPromise) return MP._choPromise;
    var phienCho = (MP._phienCho || 0) + 1;
    MP._phienCho = phienCho;
    MP._choDangTai = loai;
    var yeuCau = api('/api/cho?loai=' + loai).then(function (r) {
      if (MP._phienCho !== phienCho) return r;
      if (!lamMoi && JSON.stringify(MP.cho) === JSON.stringify(r)) return r;
      MP.cho = r;
      if (U.man === 'taichinh' && U.tabTC === loai) U.ve();
      return r;
    }, function (e) {
      if (MP._phienCho === phienCho && U.man === 'taichinh' && U.tabTC === loai) U.toast(e.message, 'loi');
    });
    MP._choPromise = yeuCau.then(function (v) {
      if (MP._phienCho === phienCho) { MP._choDangTai = null; MP._choPromise = null; }
      return v;
    });
    return MP._choPromise;
  }
  APP.preloadMan = function (meta) {
    if (!meta || !meta.preload) return;
    if (meta.preload === 'thienha') {
      if (!U.gal) { var c = U.ht().c; U.gal = { g: c.g, h: c.h }; }
      APP.taiHe(U.gal.g, U.gal.h);
    } else if (meta.preload === 'xephang') {
      APP.taiXepHang(U.xhLoai);
    } else if (meta.preload === 'lienminh') {
      taiLienMinh(true).catch(function () { });
    } else if (meta.preload === 'taichinh') {
      if (U.tabTC === 'hopdong') return taiHopDong();
      var loaiCho = U.tabTC;
      if (loaiCho !== 'sieuthi' && loaiCho !== 'tudo') return;
      taiCho(loaiCho);
    } else if (meta.preload === 'bangtin') {
      api('/api/bangtin').then(function (r) {
        if (U.man !== meta.id) return;
        MP.bt = r; U.ve();
      }, function () { });
    } else if (meta.preload === 'chat') {
      taiChat(true).catch(function () { });
    }
  };
  /* [v7] MP: ba thao tác chợ phải đi qua /api/cho* để server ghi bảng chung;
     gọi lam('dangBan'…) sẽ chỉ chạy luật trên state local, đơn vô hình với người khác. */
  function moCongDong(el) {
    var lm = MP.lm, loai = el.dataset.loai, id = +el.dataset.id;
    var dl = { loai: loai, id: id, quy: lm.quy?.id, phien: lm.quy?.phien };
    var noi = '', nut = lenhCD[loai];
    if (loai === 'hoSo') {
      var ben = lm.ds.find(row => row.maLM === dl.quy);
      nut = 'Lưu hồ sơ';
      noi = '<label for="cd-mo-ta">Giới thiệu công khai · tối đa 240 ký tự</label>' +
        '<textarea id="cd-mo-ta" rows="3" maxlength="240">' + U.esc(ben.mota) + '</textarea>' +
        '<label for="cd-tuyen">Chế độ tuyển</label><select id="cd-tuyen">' +
        Object.keys(kieuTuyen).map(function (key) {
          return '<option value="' + key + '"' + (key === ben.tuyen ? ' selected' : '') + '>' +
            kieuTuyen[key] + '</option>';
        }).join('') + '</select><label for="cd-diem">Điểm tối thiểu</label>' +
        '<input id="cd-diem" type="number" min="0" max="1000000000000" value="' + ben.diemMin + '" required>' +
        '<p>Áp dụng cả với đơn và lời mời đang chờ. Tạm đóng sẽ chặn mọi lượt gia nhập.</p>';
    } else if (loai === 'moi') {
      noi = '<label for="cd-den">Tên chỉ huy hoặc #ID</label><input id="cd-den" maxlength="24" required>' +
        '<p>Lời mời có hiệu lực 72 giờ. Người đủ điểm có thể gia nhập ngay, không cần duyệt đơn.</p>';
      nut = 'Gửi lời mời';
    } else if (loai === 'dang') {
      noi = '<label for="cd-noi">Chỉ thành viên xem được · tối đa 500 ký tự</label>' +
        '<textarea id="cd-noi" rows="5" maxlength="500" required></textarea>';
    } else if (loai === 'nhan' || loai === 'tuChoi') {
      var thu = lm.loiMoi.find(row => row.id === id);
      dl.quy = thu.quy;
      noi = '<div class="lm-cong-dong">' + hoSoCongKhai(lm.ds.find(row => row.maLM === thu.quy)) + '</div>' +
        (loai === 'nhan' ? '<p>Gia nhập ngay và huỷ tất cả đơn cùng lời mời đang chờ.</p>' : '');
    } else if (loai === 'rut') {
      noi = '<p>Rút lời mời đã gửi cho ' + U.esc(lm.noiBo.daMoi.find(row => row.id === id).ten) + '?</p>';
    } else {
      noi = '<p>' + U.esc(lm.noiBo.thongBao.find(row => row.id === id).noi) + '</p>' +
        (loai === 'ghim' ? '<p>Tin này sẽ thay tin đang ghim.</p>' : '');
    }
    U.hop(lenhCD[loai], '<div class="quy-form cd-form">' + noi + '<button class="nut cach-tren-sm ' +
      (['rut', 'go', 'tuChoi'].includes(loai) ? 'xoa' : 'oke') + '" data-act="cd-gui">' + nut + '</button></div>');
    document.querySelector('#ht-noi [data-act="cd-gui"]').lenhCD = dl;
  }

  function moKho(el) {
    var lm = MP.lm, kho = lm.kho, loai = el.dataset.loai, res = el.dataset.res;
    var ht = U.ht(), tk = +el.dataset.tk, tieuDe, noi = '<b>' + U.esc(lm.quy.lm) + '</b>', nut;
    var lenh = { quy: lm.quy.id, phien: lm.quy.phien, loai: loai };
    if (loai === 'gop' || loai === 'cap' || loai === 'xay') {
      lenh.res = res;
      var cap = loai === 'cap', xay = loai === 'xay', max = kho.ton[res];
      tieuDe = (cap ? 'Cấp ' : 'Góp ') + G.byId(G.RES, res).ten;
      nut = cap ? 'Cấp hàng' : xay ? 'Góp xây trạm' : 'Góp vào kho';
      if (cap) {
        noi += '<p>Hàng chuyển ngay tới hành tinh mẹ của người nhận.</p>' +
          '<label for="kho-nhan">Người nhận</label><select id="kho-nhan" required>' +
          '<option value="">Chọn thành viên</option>' + lm.tv.filter(row => !row.ta).map(function (row) {
            return '<option value="' + row.tk + '">' + U.esc(row.ten) + '</option>';
          }).join('') + '</select>';
      } else {
        lenh.kho = G.tdKey(ht.c);
        var con = xay ? kho.tram.can[res] - kho.tram.daGop[res] : kho.sucChua - kho.ton[res];
        max = Math.min(Math.floor(ht.res[res]), con);
        if (xay) noi += '<p>Vật liệu dùng ngay để xây Trạm trung chuyển, không nhập kho.</p>';
        noi += '<p>Từ ' + U.esc(ht.ten) + ' ' + G.tdStr(ht.c) +
          '. Hàng đã góp không hoàn lại khi rời liên minh.</p>';
      }
      if (!max) return U.toast('Không đủ hàng hoặc kho đã đầy. Kiểm tra lại kho.', 'loi');
      noi += '<label for="kho-so">Số lượng · tối đa ' + G.so(max) + '</label><input id="kho-so" ' +
        'type="number" min="1" max="' + max + '" step="1" required>';
    } else if (loai === 'nganSach') {
      var gioiHan = kho.tram.khoiCong === null ? Math.min(lm.quy.soDu, kho.tram.gia) : 0;
      tieuDe = 'Ngân sách liên minh';
      nut = 'Lưu ngân sách';
      noi += '<label for="lm-thue">Thuế chuyển Galana · 0–10%</label><input type="number" step="1" ' +
        'min="0" max="10" id="lm-thue" value="' + lm.quy.thue + '" required>' +
        '<p>Trích từ số chuyển trực tiếp giữa thành viên, làm tròn xuống. Không thu trên khoản góp và hỗ trợ.</p>' +
        '<label for="lm-du-tru">Dành xây trạm · tối đa ' + G.so(gioiHan) + ' GL</label>' +
        '<input type="number" id="lm-du-tru" min="0" step="1" max="' + gioiHan + '" value="' +
        lm.quy.duTru + '" required' + (gioiHan ? '' : ' disabled') + '>' +
        '<p>Khoản này nằm trong quỹ nhưng không dùng để cấp hỗ trợ. Chỉ trừ khi khởi công.</p>';
    } else if (loai === 'nhanh') {
      lenh.id = el.dataset.id;
      var muc = kho.nhanh.find(item => item.id === lenh.id);
      tieuDe = muc.ten;
      nut = 'Nghiên cứu';
      noi += '<p>Trừ ' + vatTu(muc.gia) + ' từ kho chung. ' + U.esc(muc.tacDung) + '</p>';
    } else if (loai === 'khoiCong') {
      tieuDe = 'Trạm trung chuyển';
      nut = 'Khởi công trạm';
      noi += '<p>Chi ngay ' + G.so(kho.tram.gia) + ' GL từ ngân sách đã dành. Các thành viên cần góp thêm ' +
        vatTu(kho.tram.can) + ' từ hành tinh của mình. Không thể hoàn lại chi phí.</p>';
    } else if (loai === 'phanQuyen') {
      lenh.tk = tk;
      tieuDe = 'Phân quyền cho ' + lm.tv.find(row => row.tk === tk).ten;
      nut = 'Lưu vai trò';
      noi += '<label for="kho-vai">Vai trò</label><select id="kho-vai">' +
        Object.keys(kho.tenVai).map(function (vai) {
          return '<option value="' + vai + '"' + ((kho.vai[tk] || 'thanhVien') === vai ? ' selected' : '') +
            '>' + U.esc(kho.tenVai[vai]) + '</option>';
        }).join('') + '</select><p>Thủ kho cấp hàng. Trưởng nghiên cứu dùng hàng để nâng cấp kho. ' +
        'Chọn Thành viên để thu hồi quyền. Chỉ chủ liên minh được chi Galana.</p>';
    } else if (loai === 'nghienCuu') {
      tieuDe = 'Kho nén cấp ' + (kho.cap + 1);
      nut = 'Nghiên cứu';
      noi += '<p>Trừ ' + vatTu(kho.gia) + ' từ kho chung. Mỗi loại chứa thêm 10.000 đơn vị ngay lập tức.</p>';
    } else {
      lenh.tuan = kho.nhiemVu.tuan;
      tieuDe = 'Thưởng tiếp tế tuần';
      nut = 'Nhận vào kho';
      noi += '<p>Cộng ' + vatTu(kho.nhiemVu.thuong) + ' vào kho chung. Không cộng vào kho cá nhân.</p>';
    }
    U.hop(tieuDe, '<div class="quy-form">' + noi + '<button class="nut oke cach-tren-sm" data-act="kho-gui">' +
      nut + '</button></div>');
    document.querySelector('#ht-noi [data-act="kho-gui"]').lenhKho = lenh;
  }

  APP.themACT({
    'gia-mo': function (el) {
      var loai = el.dataset.loai;
      U.hop('Cảnh báo giá · ' + (loai === 'tudo' ? 'Tự Do' : 'Siêu Thị'),
        '<div class="quy-form"><label>Tài nguyên<select id="canh-res">' + G.RES_HANH_TINH.map(function (res) {
          return '<option value="' + res + '">' + G.byId(G.RES, res).ten + '</option>';
        }).join('') + '</select></label><label>Nhắc khi<select id="canh-ben">' +
        '<option value="mua">Có thể mua với giá ≤</option><option value="ban">Có thể bán với giá ≥</option>' +
        '</select></label><label>GL mỗi đơn vị<input id="canh-nguong" type="number" min="1" max="1000000" ' +
        'step="1" required></label><p>Hiện ở Tổng Quan khi có lệnh phù hợp. Lưu lại để thay ngưỡng cũ.</p>' +
        '<button class="nut oke" data-act="gia-luu" data-loai="' + loai + '">Lưu cảnh báo</button></div>');
      function capNhat() {
        var res = document.getElementById('canh-res').value, ben = document.getElementById('canh-ben').value;
        var daCo = (U.st().canhGia || []).find(row => row.loai === loai && row.res === res && row.ben === ben);
        document.getElementById('canh-nguong').value = daCo?.gia ?? '';
      }
      document.getElementById('canh-res').addEventListener('change', capNhat);
      document.getElementById('canh-ben').addEventListener('change', capNhat);
      capNhat();
    },
    'gia-luu': function (el) {
      var gia = document.getElementById('canh-nguong');
      if (gia.reportValidity()) luuGia(el, { loai: el.dataset.loai, res: document.getElementById('canh-res').value,
        ben: document.getElementById('canh-ben').value, gia: gia.valueAsNumber });
    },
    'gia-bo': function (el) {
      luuGia(el, { loai: el.dataset.loai, res: el.dataset.res, ben: el.dataset.ben, gia: null });
    },
    'dat-mua': function (el) {
      var loai = el.dataset.loai, tuDo = loai === 'tudo';
      U.hop('Đặt mua · ' + (tuDo ? 'Tự Do' : 'Siêu Thị'),
        '<div class="quy-form"><b>Kho nhận: ' + U.esc(U.ht().ten) + ' ' + G.tdStr(U.ht().c) + '</b>' +
        '<label>Tài nguyên<select id="dat-res">' + G.RES_HANH_TINH.map(function (res) {
          return '<option value="' + res + '">' + G.byId(G.RES, res).ten +
            (tuDo ? '' : ' · ' + G.giaGoc(res) + ' GL') + '</option>';
        }).join('') + '</select></label>' +
        '<label>Số lượng<input id="dat-so" type="number" min="1" step="1" required></label>' +
        (tuDo ? '<label>Giá tối đa mỗi đơn vị (GL)<input id="dat-gia" type="number" min="1" ' +
          'max="1000000" step="1" required></label>' : '') +
        U.thoiHanCho('dat-han') + '<p>Khớp giá thấp nhất trước. Hoàn phần chưa khớp khi hết hạn hoặc huỷ. ' +
        (tuDo ? 'Giao sau 6 giờ.' : 'Giao ngay.') + '</p><p id="dat-tong" aria-live="polite"></p>' +
        '<button class="nut oke" data-act="xac-nhan-mua" data-loai="' + loai + '" data-kho="' +
        G.tdKey(U.ht().c) + '">Xác nhận đặt mua</button></div>');
      var res = document.getElementById('dat-res'), so = document.getElementById('dat-so');
      var gia = document.getElementById('dat-gia');
      function tong() {
        var tien = so.valueAsNumber * (tuDo ? gia.valueAsNumber : G.giaGoc(res.value));
        document.getElementById('dat-tong').textContent = tien > 0 ? 'Tối đa ' + G.so(tien) + ' GL' : '';
      }
      [res, so, gia].forEach(function (o) { if (o) o.addEventListener('input', tong); });
    },
    'xac-nhan-mua': function (el) {
      var so = document.getElementById('dat-so'), gia = document.getElementById('dat-gia');
      if (!so.reportValidity() || (gia && !gia.reportValidity())) return;
      var pi = U.st().planets.findIndex(planet => G.tdKey(planet.c) === el.dataset.kho);
      el.disabled = true;
      api('/api/cho/dat-mua', { loai: el.dataset.loai, pi: pi, kho: el.dataset.kho,
        gio: +document.getElementById('dat-han').value,
        res: document.getElementById('dat-res').value, so: so.valueAsNumber, gia: gia?.valueAsNumber })
        .then(function (r) {
          apDung(r);
          if (el.isConnected) U.dongHop();
          U.toast('Đã đặt mua. Xem phần đã khớp trong Sổ giao thương.', 'ok');
          taiCho(U.tabTC, true);
        }, function (err) { el.disabled = false; U.toast(err.message, 'loi'); });
    },
    'huy-mua': function (el) {
      el.disabled = true;
      api('/api/cho/huy-mua', { choId: +el.dataset.id }).then(function (r) {
        apDung(r); U.toast('Đã hoàn tiền cho phần chưa khớp.', 'ok'); taiCho(U.tabTC, true);
      }, function (err) { el.disabled = false; U.toast(err.message, 'loi'); });
    },
    'hd-doi-tac': function (el) {
      xuLyHD(el, { loai: el.dataset.loai, doiTac: +el.dataset.tk });
    },
    'hd-mo': function (el) {
      var kho = U.ht();
      var mau = el.dataset.mau && MP.hopDong?.lichSu.find(function (hd) {
        return hd.id === +el.dataset.mau && hd.ban === MP.tk && hd.mua === +el.dataset.tk;
      });
      if (el.dataset.mau && !mau) return U.toast('Không còn mẫu hợp đồng. Hãy mở lại danh sách.', 'loi');
      U.hop('Chào bán cho ' + el.dataset.ten,
        '<div class="quy-form"><b>' + U.esc(kho.ten) + ' ' + G.tdStr(kho.c) + '</b>' +
        '<label>Tài nguyên<select id="hd-res">' + G.RES_HANH_TINH.map(function (res) {
          return '<option value="' + res + '">' + G.byId(G.RES, res).ten + ' · Có ' + G.so(kho.res[res]) + '</option>';
        }).join('') + '</select></label>' +
        '<label>Số lượng<input id="hd-so" type="number" min="1" step="1" required></label>' +
        '<label>Nhận lại<select id="hd-nhan"><option value="gl">Galana · thuế 5%</option>' +
        G.RES_HANH_TINH.map(function (res) {
          return '<option value="' + res + '">' + G.byId(G.RES, res).ten + ' · đổi hàng</option>';
        }).join('') + '</select></label>' +
        '<label><span id="hd-nhan-nhan">GL mỗi đơn vị</span><input id="hd-gia" type="number" ' +
        'min="1" max="1000000" step="1" required></label>' +
        '<p>Đề nghị có hiệu lực 24 giờ. Khi ký, hai bên giao trọn lô. Hàng về sau 6 giờ.</p>' +
        '<button class="nut oke" data-act="hd-gui" data-tk="' + el.dataset.tk + '" data-kho="' +
        G.tdKey(kho.c) + '">Gửi hợp đồng</button></div>');
      var nhan = document.getElementById('hd-nhan');
      function doiKieu() {
        var gl = nhan.value === 'gl', gia = document.getElementById('hd-gia');
        document.getElementById('hd-nhan-nhan').textContent = gl ? 'GL mỗi đơn vị' : 'Tổng số lượng nhận lại';
        gia.max = gl ? 1000000 : 1e12;
        gia.value = '';
      }
      nhan.addEventListener('change', doiKieu);
      if (mau) {
        document.getElementById('hd-res').value = mau.res;
        document.getElementById('hd-so').value = mau.so;
        nhan.value = mau.resDoi || 'gl';
        doiKieu();
        document.getElementById('hd-gia').value = mau.soDoi || mau.gia;
      }
    },
    'hd-gui': function (el) {
      var so = document.getElementById('hd-so'), gia = document.getElementById('hd-gia');
      if (!so.reportValidity() || !gia.reportValidity()) return;
      var nhan = document.getElementById('hd-nhan').value;
      var dl = { loai: 'gui', mua: +el.dataset.tk, kho: el.dataset.kho,
        res: document.getElementById('hd-res').value, so: so.valueAsNumber };
      if (nhan === 'gl') dl.gia = gia.valueAsNumber;
      else { dl.resDoi = nhan; dl.soDoi = gia.valueAsNumber; }
      xuLyHD(el, dl);
    },
    'hd-tra-loi': function (el) {
      var id = +el.dataset.id, hd = MP.hopDong?.ds.find(function (row) { return row.id === id; });
      if (!hd) return;
      if (el.dataset.loai !== 'ky') return xuLyHD(el, { loai: el.dataset.loai, id: id });
      if (hd.resDoi) return U.hop('Đổi hàng với ' + hd.tenBan, '<p><b>' + dieuKhoan(hd, false) +
        '</b></p><p>Trừ ngay tại ' + U.esc(U.ht().ten) + ' ' + G.tdStr(U.ht().c) +
        '. Hai bên nhận hàng sau 6 giờ, không trừ GL.</p><button class="nut oke" data-act="hd-ky" data-id="' +
        id + '" data-kho="' + G.tdKey(U.ht().c) + '">Xác nhận đổi</button>');
      U.hop('Ký hợp đồng #' + id, '<p>Trả <b>' + G.so(hd.so * hd.gia) + ' GL</b> cho ' + U.esc(hd.tenBan) +
        ' để nhận ' + G.so(hd.so) + ' ' + G.byId(G.RES, hd.res).ten + ' tại ' + U.esc(U.ht().ten) + ' ' +
        G.tdStr(U.ht().c) + ' sau 6 giờ.</p><button class="nut oke" data-act="hd-ky" data-id="' + id +
        '" data-kho="' + G.tdKey(U.ht().c) + '">Xác nhận mua</button>');
    },
    'hd-ky': function (el) {
      xuLyHD(el, { id: +el.dataset.id, loai: 'ky', kho: el.dataset.kho });
    },
    'tab-tc': function (el) {
      var loai = el.getAttribute('data-tab');
      tabTCCu(el);
      if (loai === 'hopdong') return taiHopDong();
      if (loai === 'nganhang' || loai === 'thuongmai') {
        MP._phienCho = (MP._phienCho || 0) + 1; MP._choDangTai = null; MP._choPromise = null;
        return;
      }
      taiCho(loai);
    },
    'dang-ban': function (el) {
      var loai = el.getAttribute('data-loai'), dl = { pi: U.pi, loai: loai }, co = false;
      dl.gio = +document.getElementById('ban-han').value;
      for (var i = 0; i < G.RES_HANH_TINH.length; i++) {
        var r = G.RES_HANH_TINH[i], v = soO2(document.getElementById('ban-' + r));
        if (co && v > 0) return U.toast('Mỗi lần chỉ đăng bán một loại tài nguyên.', 'loi');
        if (v > 0) { dl.res = r; dl.so = v; co = true; }
      }
      if (!co) { U.toast('Nhập số lượng cần bán cho một loại tài nguyên.', 'loi'); return; }
      if (loai === 'tudo') {
        var g = document.getElementById('ban-gia');
        if (!g || !(Number(g.value) > 0)) { U.toast('Nhập giá Galana cho Thị Trường Tự Do.', 'loi'); return; }
        dl.gia = Number(g.value);
      }
      el.disabled = true;
      api('/api/cho', dl).then(function (r) {
        apDung(r);
        el.disabled = false;
        U.toast('Đã đăng bán.', 'ok');
        return taiCho(loai, true);
      }, function (e) { el.disabled = false; U.toast(e.message, 'loi'); U.ve(); });
    },
    'mua-don': function (el) {
      var id = el.getAttribute('data-id');
      var e = document.getElementById('mua-' + id);
      api('/api/cho/mua', { choId: id, pi: U.pi, so: soO2(e) || 0 }).then(function (r) {
        apDung(r); U.toast('Đã mua.', 'ok'); taiCho(U.tabTC, true);
      }, function (er) { U.toast(er.message, 'loi'); U.ve(); });
    },
    'huy-don': function (el) {
      api('/api/cho/huy', { choId: el.getAttribute('data-id') }).then(function (r) {
        apDung(r); U.toast('Đã huỷ đơn.', 'ok'); taiCho(U.tabTC, true);
      }, function (e) { U.toast(e.message, 'loi'); U.ve(); });
    },
    /* vào/ra liên minh xong phải nạp lại danh sách thành viên từ server */
    'lm-vao': function (el) {
      api('/api/lmxin', { ten: el.dataset.ten, maLM: +el.dataset.ma }).then(function () {
        capNhatLM('Đã gửi đơn. Chờ chủ liên minh duyệt.');
      }, function (e) { U.toast(e.message, 'loi'); });
    },
    'bau-phieu': function (el) {
      api('/api/lmphieu', { phieuId: +el.getAttribute('data-id'), giaTri: el.getAttribute('data-giatri') === '1' })
        .then(function () { return taiLienMinh(true); },
          function (e) { U.toast(e.message, 'loi'); });
    },
    'uoc-mo': function (el) {
      var loai = el.dataset.loai, id = +el.dataset.id, ben = MP.lm.quy.id;
      var chon = document.getElementById('uoc-ben');
      var item = MP.lm.hoSo.uoc.find(function (row) { return row.id === id; });
      if (!id && !chon?.value) return U.toast('Chọn đối tác trước.', 'loi');
      if (id && !item) return U.toast('Đề nghị không còn hiệu lực.', 'loi');
      var ten = item ? (item.gui === ben ? item.benNhan : item.benGui) : chon.selectedOptions[0].textContent;
      U.hop(el.textContent, '<p>Đối tác: <b>' + U.esc(ten) + '</b></p>' +
        (loai === 'ky' ? '<p>Đình chiến ngay khi ký, không thể rút trong 7 ngày.</p>' : '') +
        '<button class="nut oke" data-act="uoc-xac-nhan" data-ben="' + ben + '" data-id="' + id +
        '" data-nhan="' + (item ? 0 : +chon.value) + '" data-loai="' + loai + '">Xác nhận</button>');
    },
    'uoc-xac-nhan': function (el) {
      el.disabled = true;
      api('/api/hiepuoc', { loai: el.dataset.loai, id: +el.dataset.id, nhan: +el.dataset.nhan,
        ben: +el.dataset.ben }).then(function (r) {
        U.st().nhacHopTac = r.nhacHopTac;
        if (el.isConnected) U.dongHop();
        MP.he = null;
        U.toast('Đã cập nhật ngoại giao.', 'ok');
        taiLienMinh(true).catch(function () {});
      }, function (err) {
        if (el.isConnected) U.dongHop();
        if (err.message !== 'Phiên đã thay đổi.') U.toast(err.message, 'loi');
      });
    },
    'cd-mo': function (el) { moCongDong(el); },
    'cd-gui': function (el) {
      var dl = el.lenhCD;
      if (!dl || el.disabled) return;
      for (var truong of el.parentElement.querySelectorAll('[required]')) {
        if (!truong.reportValidity()) return;
      }
      if (dl.loai === 'hoSo') {
        dl.mota = document.getElementById('cd-mo-ta').value;
        dl.tuyen = document.getElementById('cd-tuyen').value;
        dl.diemMin = document.getElementById('cd-diem').valueAsNumber;
      }
      if (dl.loai === 'moi') dl.den = document.getElementById('cd-den').value;
      if (dl.loai === 'dang') dl.noi = document.getElementById('cd-noi').value;
      el.disabled = true;
      api('/api/lmcongdong', dl).then(function (r) {
        if (el.isConnected) U.dongHop();
        apDung(r);
        U.ve();
        taiLienMinh(true).catch(function () {});
      }, function (err) {
        if (err.message === 'Phiên đã thay đổi.') return;
        el.disabled = false;
        if (el.isConnected && (err.code === 'LM_STALE' || !['dang', 'hoSo', 'moi'].includes(dl.loai))) U.dongHop();
        U.toast(err.message, 'loi');
        if (token) taiLienMinh(true).catch(function () {});
      });
    },
    'kho-mo': function (el) { moKho(el); },
    'kho-gui': function (el) {
      var dl = el.lenhKho;
      if (!dl || el.disabled) return;
      var so = document.getElementById('kho-so'), nhan = document.getElementById('kho-nhan');
      if (nhan && !nhan.reportValidity()) return;
      if (so && !so.reportValidity()) return;
      if (nhan) dl.nhan = +nhan.value;
      if (so) dl.so = so.valueAsNumber;
      if (dl.loai === 'nganSach') {
        var thue = document.getElementById('lm-thue'), duTru = document.getElementById('lm-du-tru');
        if (!thue.reportValidity() || !duTru.reportValidity()) return;
        dl.thue = thue.valueAsNumber;
        dl.duTru = duTru.valueAsNumber;
      }
      if (dl.loai === 'phanQuyen') dl.vai = document.getElementById('kho-vai').value;
      el.disabled = true;
      api('/api/lmkho', dl).then(function (r) {
        if (el.isConnected) U.dongHop();
        if (MP.lm?.quy?.id !== r.lm.quy.id || MP.lm.quy.phien > r.lm.quy.phien) return dongBo();
        apDung(r);
        MP.lm = r.lm;
        U.ve();
      }, function (err) {
        if (err.message === 'Phiên đã thay đổi.') return;
        if (el.isConnected) U.dongHop();
        U.toast(err.message, 'loi');
        if (token) taiLienMinh(true).catch(function () {});
      });
    },
    'quy-mo': function (el) {
      var quy = MP.lm.quy, chi = el.dataset.loai === 'chi';
      var tv = MP.lm.tv.filter(function (row) { return !row.ta; });
      var ds = chi ? '<label>Người nhận<select id="quy-nhan"><option value="">Chọn thành viên</option>' +
        tv.map(function (row) { return '<option value="' + row.tk + '">' + U.esc(row.ten) + '</option>'; }).join('') +
        '</select></label>' : '';
      var max = Math.min(1000000000000, Math.floor(chi ? quy.khaDung : U.st().galana));
      U.hop(chi ? 'Cấp hỗ trợ từ quỹ' : 'Góp quỹ liên minh',
        '<div class="quy-form"><b>' + U.esc(quy.lm) + '</b><p>' + (chi ? 'Quỹ' : 'Ví') +
        ' có thể chi ' + G.so(max) + ' GL.</p>' + ds + '<label>Số Galana<input type="number" min="1" max="' +
        max + '" step="1" id="quy-so-tien"></label><p class="mo">' +
        (chi ? 'Tiền chuyển thẳng vào ví người nhận.' : 'Khoản góp không được hoàn trả khi rời liên minh.') +
        '</p><button class="nut oke" data-act="quy-xac-nhan" data-quy="' + quy.id + '" data-phien="' +
        quy.phien + '">' + (chi ? 'Xác nhận cấp hỗ trợ' : 'Xác nhận góp quỹ') + '</button></div>');
    },
    'quy-xac-nhan': function (el) {
      var nhan = document.getElementById('quy-nhan'), so = document.getElementById('quy-so-tien');
      if (nhan && !nhan.value) return U.toast('Chọn thành viên nhận hỗ trợ.', 'loi');
      if (!Number.isSafeInteger(so.valueAsNumber) || !so.checkValidity())
        return U.toast('Nhập số Galana nguyên dương không vượt số dư.', 'loi');
      var dl = { quy: +el.dataset.quy, phien: +el.dataset.phien, so: so.valueAsNumber,
        loai: nhan ? 'chi' : 'gop', nhan: nhan ? +nhan.value : null };
      el.disabled = true;
      api('/api/lmquy', dl).then(function (r) {
        apDung(r);
        if (MP.lm?.quy?.id === r.quy.id && MP.lm.quy.phien <= r.quy.phien) MP.lm = r.lm;
        if (el.isConnected) U.dongHop();
        U.ve(); U.toast((nhan ? 'Đã hỗ trợ ' : 'Đã góp ') + G.so(dl.so) + ' GL.', 'ok');
      }, function (err) {
        if (err.message === 'Phiên đã thay đổi.') return;
        if (el.isConnected) U.dongHop();
        U.toast(err.message, 'loi');
        if (token) taiLienMinh(true).catch(function () {});
      });
    },
    'lm-ra': function (el) {
      var quy = MP.lm?.quy;
      var kho = MP.lm?.kho;
      if (quy && MP.lm.laChu && MP.lm.tv.length === 1 && (quy.soDu || kho?.coKho) && !el.dataset.quy) {
        U.hop('Giải tán liên minh?', '<p>Chỉ còn một thành viên. Giải tán ' + U.esc(quy.lm) +
          ' sẽ xoá sổ quỹ, <b>' + G.so(quy.soDu) + ' GL</b>' +
          (kho?.coKho ? ', Kho nén cấp ' + kho.cap + ' và toàn bộ hàng: ' + vatTu(kho.ton) : '') +
          '. Không thể hoàn tác.</p>' +
          '<button class="nut xoa" data-act="lm-ra" data-quy="' + quy.id + '" data-phien="' +
          quy.phien + '">Xác nhận giải tán</button>');
        return;
      }
      var dl = el.dataset.quy ? { quy: +el.dataset.quy, phien: +el.dataset.phien } : {};
      if (dl.quy) U.dongHop();
      APP.lam('lmra', dl, function (err) {
        if (err) return U.toast(err, 'loi');
        capNhatLM('Đã rời liên minh.');
      });
    },
    'lm-tao': function () {
      var ten = (document.getElementById('lm-ten') || {}).value || '';
      var tag = (document.getElementById('lm-tag') || {}).value || '';
      api('/api/lmtao', { ten: ten, tag: tag }).then(function (r) {
        if (r.loi) return U.toast(r.loi, 'loi');
        apDung(r);
        capNhatLM('Đã lập liên minh.');
      }, function (e) { U.toast(e.message, 'loi'); });
    },
    'lm-duyet': function (el) {
      api('/api/lmduyet', { tk: +el.getAttribute('data-tk') }).then(function () {
        capNhatLM('Đã duyệt thành viên.');
      }, function (e) { U.toast(e.message, 'loi'); });
    },
    'lm-tu-choi': function (el) {
      api('/api/lmtuchoi', { tk: +el.getAttribute('data-tk') }).then(function () {
        capNhatLM('Đã từ chối đơn.');
      }, function (e) { U.toast(e.message, 'loi'); });
    },
    'lm-duoi': function (el) {
      var tk = +el.getAttribute('data-tk'), ten = el.getAttribute('data-ten') || 'thành viên này';
      U.hop('Loại thành viên', '<p>Loại <b>' + U.esc(ten) + '</b> khỏi liên minh?</p>' +
        '<button class="nut xoa" data-act="lm-duoi-ok" data-tk="' + tk + '">Xác nhận loại</button>');
    },
    'lm-duoi-ok': function (el) {
      api('/api/lmduoi', { tk: +el.getAttribute('data-tk') }).then(function () {
        U.dongHop(); capNhatLM('Đã loại thành viên.');
      }, function (e) { U.toast(e.message, 'loi'); });
    },
    'lm-chuyen': function (el) {
      var tk = +el.getAttribute('data-tk'), ten = el.getAttribute('data-ten') || 'thành viên này';
      U.hop('Chuyển quyền chủ', '<p>Trao toàn bộ quyền chủ liên minh cho <b>' + U.esc(ten) + '</b>?</p>' +
        '<button class="nut oke" data-act="lm-chuyen-ok" data-tk="' + tk + '">Xác nhận chuyển quyền</button>');
    },
    'lm-chuyen-ok': function (el) {
      api('/api/lmchuyen', { tk: +el.getAttribute('data-tk') }).then(function () {
        U.dongHop(); capNhatLM('Đã chuyển quyền chủ.');
      }, function (e) { U.toast(e.message, 'loi'); });
    },
    'tuyen-chien': function (el) {
      var tk = +el.getAttribute('data-tk'), ten = el.getAttribute('data-ten') || 'chỉ huy này';
      U.hop('Tuyên chiến với ' + ten,
        '<p>Lệnh chiến tranh nhắm tới <b>' + U.esc(ten) + '</b> và có hiệu lực sau đúng 24 giờ.</p>' +
        '<p class="mo">Nếu ta đang ở liên minh, chỉ chủ liên minh ra ' +
          'lệnh và toàn bộ thành viên hiện tại cùng hưởng quyền đánh.</p>' +
        '<button class="nut xoa" data-act="tuyen-chien-ok" data-tk="' + tk + '">XÁC NHẬN TUYÊN CHIẾN</button>');
    },
    'tuyen-chien-ok': function (el) {
      api('/api/tuyenchien', { tk: +el.getAttribute('data-tk') }).then(function (r) {
        U.dongHop();
        if (MP.lm) MP.lm.chien = r.chien;
        if (U.gal) APP.taiHe(U.gal.g, U.gal.h);
        if (U.man === 'lienminh') taiLienMinh(true).catch(function () { });
        U.toast('Đã tuyên chiến. Hội Đồng Bảo An bắt đầu đếm 24 giờ.', 'ok');
      }, function (e) { U.toast(e.message, 'loi'); });
    },
    'chuyen-galana': function (el) {
      var tk = +el.getAttribute('data-tk'), ten = el.getAttribute('data-ten') || 'đồng minh';
      var quy = MP.lm?.quy;
      if (!quy || quy.lm !== U.st().lm?.ten) return U.toast('Mở lại Liên Minh để xem thuế hiện tại.', 'loi');
      U.hop('Chuyển Galana cho ' + ten,
        '<div class="quy-form"><p>Ví hiện có <b class="vang">' + G.so(U.st().galana || 0) + ' Galana</b>.</p>' +
        '<label for="galana-so">Số Galana</label><input id="galana-so" type="number" min="1" step="1" required ' +
        'max="' + Math.min(1e12, Math.floor(U.st().galana)) + '"><p>Thuế chuyển tiền: ' + quy.thue +
        '%</p><p id="galana-thuc-nhan" aria-live="polite"></p>' +
        '<button class="nut oke" data-act="chuyen-galana-ok" data-tk="' + tk + '" data-quy="' + quy.id +
        '" data-phien="' + quy.phien + '">Chuyển Galana</button></div>');
      var so = document.getElementById('galana-so');
      so.addEventListener('input', function () {
        var tong = so.valueAsNumber, thue = Math.floor(tong * quy.thue / 100);
        document.getElementById('galana-thuc-nhan').textContent = so.validity.valid ?
          'Vào quỹ ' + G.so(thue) + ' GL · Thực nhận ' + G.so(tong - thue) + ' GL' : '';
      });
    },
    'chuyen-galana-ok': function (el) {
      var input = document.getElementById('galana-so');
      if (el.disabled || !input.reportValidity()) return;
      var dl = { tk: +el.dataset.tk, so: input.valueAsNumber, quy: +el.dataset.quy, phien: +el.dataset.phien };
      el.disabled = true;
      api('/api/chuyengalana', dl).then(function (r) {
        if (el.isConnected) U.dongHop();
        if (MP.lm?.quy?.id !== r.quy.id || MP.lm.quy.phien > r.quy.phien) return dongBo();
        MP.lm.quy = r.quy;
        apDung(r); U.ve(); U.toast('Đã chuyển ' + G.so(dl.so) + ' Galana.', 'ok');
      }, function (err) {
        if (err.message === 'Phiên đã thay đổi.') return;
        if (el.isConnected) U.dongHop();
        U.toast(err.message, 'loi');
        if (token) taiLienMinh(true).catch(function () {});
      });
    },
    'gui-thu': function (el) {
      var ten = el.getAttribute('data-ten') || '';
      U.hop('Gửi thư cho ' + ten,
        '<p class="mo">Thư sẽ xuất hiện trong hộp tin của họ. Tối đa 1.200 ký tự.</p>' +
        '<label for="thu-den">Người nhận</label><input id="thu-den" class="cach-duoi-xs" value="' + U.esc(ten) + '" style="width:100%" placeholder="tên chỉ huy">' + // lint-allow-line
        '<label for="thu-noi">Nội dung thư</label><textarea id="thu-noi" style="width:100%;height:150px" placeholder="Chào đồng minh..."></textarea>' + // lint-allow-line
        '<div class="cach-tren-xs"><button class="nut oke" data-act="gui-thu-ok">Gửi</button></div>');
    },
    'gui-thu-ok': function () {
      var den = (document.getElementById('thu-den') || {}).value || '';
      var noi = (document.getElementById('thu-noi') || {}).value || '';
      if (!noi.trim()) return U.toast('Thư trống.', 'loi');
      api('/api/guithu', { den: den, noi: noi }).then(function () {
        U.dongHop(); U.toast('Đã gửi thư cho ' + den + '.', 'ok');
      }, function (e) { U.toast(e.message, 'loi'); });
    },
    'chat-gui': function (el) {
      var kenh = el.getAttribute('data-kenh') === 'lienminh' ? 'lienminh' : 'chung';
      var o = document.getElementById('chat-noi-' + kenh);
      var noi = o ? o.value.trim() : '';
      if (!noi) return U.toast('Tin chat đang trống.', 'loi');
      el.disabled = true;
      api('/api/chat', { kenh: kenh, noi: noi }).then(function () {
        if (o) o.value = '';
        return taiChat(false);
      }).then(function () {
        el.disabled = false;
        U.toast('Đã gửi vào ' + (kenh === 'lienminh' ? 'kênh liên minh.' : 'kênh chung.'), 'ok');
      }, function (e) {
        el.disabled = false;
        U.toast(e.message, 'loi');
      });
    },
    'doi-mk': function () {
      U.hop('Đổi mật khẩu',
        '<div class="kd-form"><label for="mk-cu">Mật khẩu hiện tại</label><input id="mk-cu" type="password">' +
        '<label for="mk-moi">Mật khẩu mới</label><input id="mk-moi" type="password">' +
        '<button class="nut oke cach-tren-sm" data-act="doi-mk-ok">Đổi</button></div>');
    },
    'doi-mk-ok': function () {
      api('/api/doimk', {
        cu: (document.getElementById('mk-cu') || {}).value || '',
        moi: (document.getElementById('mk-moi') || {}).value || ''
      }).then(function () { U.dongHop(); U.toast('Đã đổi mật khẩu. Mọi thiết bị khác đã bị đăng xuất.', 'ok'); },
        function (e) { U.toast(e.message, 'loi'); });
    },
    'xoa-tk': function () {
      U.hop('Xoá tài khoản',
        '<p>Toàn bộ đế quốc sẽ bị xoá khỏi máy chủ và các hành tinh của ta trở về trạng thái trống ' +
        'cho người khác chiếm. Nếu ta là thành viên cuối, quỹ liên minh cũng bị xoá. <b>Không lấy lại được.</b></p>' +
        '<div class="kd-form"><label for="xtk-mk">Mật khẩu</label><input id="xtk-mk" type="password">' +
        '<label for="xtk-xn">Gõ chữ <b>XOA</b> để xác nhận</label><input id="xtk-xn" maxlength="10">' +
        '<button class="nut lon xoa" data-act="xoa-tk-ok">XOÁ VĨNH VIỄN</button></div>');
    },
    'xoa-tk-ok': function () {
      api('/api/xoatk', {
        mk: (document.getElementById('xtk-mk') || {}).value || '',
        xacnhan: (document.getElementById('xtk-xn') || {}).value || ''
      }).then(function () {
        U.dongHop();
        dangXuatCuc('Tài khoản đã được xoá. Hẹn gặp lại ở một vũ trụ khác.');
      }, function (e) { U.toast(e.message, 'loi'); });
    },
    dangxuat: function () {
      var tokenDangXuat = token;
      api('/api/dangxuat', {}).then(function () {
        if (token === tokenDangXuat) dangXuatCuc(null);
      }, function () {
        /* Response logout A về muộn không được xoá phiên B vừa đăng nhập. */
        if (token === tokenDangXuat) dangXuatCuc(null);
      });
    }
  });

  function dangXuatCuc(msg) {
    try { localStorage.removeItem(KHOA_TOKEN); } catch (e) { }
    token = null; window.ST = null;
    /* Không để dữ liệu theo tài khoản A lọt sang tài khoản B khi đăng nhập lại
       trong cùng tab, đặc biệt là lịch sử chat riêng và quyền quản trị LM. */
    MP.he = null; MP._heDangTai = null; MP._hePromise = null; MP._phienHe = (MP._phienHe || 0) + 1;
    MP.xh = null; MP.xhLoai = null; MP._xhDangTai = null; MP._xhPromise = null; MP._phienXh = (MP._phienXh || 0) + 1;
    MP.cho = null; MP._choDangTai = null; MP._choPromise = null; MP._phienCho = (MP._phienCho || 0) + 1;
    MP.tk = null; MP.lm = null; MP.bt = null; MP.chat = null; MP.hopDong = null;
    MP.lanHD = (MP.lanHD || 0) + 1;
    U.apGiaoDien('cam', false);
    MP.ten = null; U.man = 'tongquan'; U.workspace = 'chi_huy'; U.pi = 0; U.gal = null; U.form = null;
    U.tabTC = 'nganhang'; U.xhLoai = 'tong';
    U.moTin = {}; U.cho = {}; U.mp = null; U.sigCu = ''; U._nguCanhDaVe = '';
    if (U.datLaiCanhLive) U.datLaiCanhLive();
    var ndCu = document.getElementById('noidung'); if (ndCu) ndCu.textContent = '';
    var menuCu = document.getElementById('menu'); if (menuCu) menuCu.classList.remove('mo-ra');
    if (U.dongHop) U.dongHop();
    var hopCu = document.getElementById('ht-noi'); if (hopCu) hopCu.textContent = '';
    ['dn-ten', 'dn-mk', 'dk-ten', 'dk-hienthi', 'dk-mk'].forEach(function (id) {
      var o = document.getElementById(id); if (o) o.value = '';
    });
    var formDN = document.getElementById('form-dn'); if (formDN) formDN.style.display = '';
    var formDK = document.getElementById('form-dk'); if (formDK) formDK.style.display = 'none';
    var toastCu = document.getElementById('toast'); if (toastCu) toastCu.textContent = '';
    document.getElementById('game').style.display = 'none';
    document.getElementById('man-khoidong').style.display = '';
    loi(msg || null);
  }

  /* -------------------------------------------------- màn đăng nhập ---- */
  function loi(s) {
    var e = document.getElementById('kd-loi');
    e.style.display = s ? '' : 'none';
    e.textContent = s || '';
  }
  function vaoGame(goi) {
    apDung(goi);
    U.napGiaoDien('mp:' + MP.tk);
    loi(null);
    document.getElementById('man-khoidong').style.display = 'none';
    document.getElementById('game').style.display = '';
    U.ve();
  }

  document.getElementById('tab-dn').onclick = function () {
    document.getElementById('form-dn').style.display = '';
    document.getElementById('form-dk').style.display = 'none';
    loi(null);
  };
  document.getElementById('tab-dk').onclick = function () {
    document.getElementById('form-dn').style.display = 'none';
    document.getElementById('form-dk').style.display = '';
    loi(null);
  };
  document.getElementById('nut-dn').onclick = function () {
    var b = this; b.disabled = true;
    api('/api/dangnhap', {
      ten: document.getElementById('dn-ten').value,
      mk: document.getElementById('dn-mk').value
    }).then(function (r) {
      token = r.token;
      try { localStorage.setItem(KHOA_TOKEN, token); } catch (e) { }
      return api('/api/state');
    }).then(function (g) { b.disabled = false; vaoGame(g); },
      function (e) { b.disabled = false; loi(e.message); });
  };
  document.getElementById('nut-dk').onclick = function () {
    var b = this; b.disabled = true;
    api('/api/dangky', {
      ten: document.getElementById('dk-ten').value,
      hienthi: document.getElementById('dk-hienthi').value,
      mk: document.getElementById('dk-mk').value
    }).then(function (r) {
      token = r.token;
      try { localStorage.setItem(KHOA_TOKEN, token); } catch (e) { }
      U.toast('Hành tinh của ta ở ' + G.tdStr(r.nha) + '.', 'ok');
      return api('/api/state');
    }).then(function (g) { b.disabled = false; vaoGame(g); },
      function (e) { b.disabled = false; loi(e.message); });
  };
  ['dn-mk', 'dk-mk'].forEach(function (id) {
    document.getElementById(id).addEventListener('keydown', function (e) {
      if (e.key === 'Enter') document.getElementById(id === 'dn-mk' ? 'nut-dn' : 'nut-dk').click();
    });
  });
  /* -------------------------------------------------- khởi động -------- */
  document.getElementById('kd-ver').textContent = G.PHIEN_BAN_LICH_SU;
  api('/api/thongtin').then(function (sv) {
    MP.sv = sv;
    G.LECH_GIO = sv.now - Math.floor(Date.now() / 1000);
    document.getElementById('kd-sv').innerHTML =
      U.esc(G.BOI_CANH) + ' &middot; vũ trụ <b>' + U.esc(sv.seed) + '</b><br>' +
      G.so(sv.soNguoi) + ' chỉ huy &middot; ' + G.so(sv.soHT) + ' hành tinh đã có chủ &middot; ' +
      'sản xuất x' + sv.tocDo + ' &middot; bảo trì mỗi ' + (sv.chuKy / 3600) + ' giờ';
    // Hiện tốc độ trong form đăng ký
    var el = document.getElementById('tocdo-info');
    if (el) el.textContent = 'Tốc độ hiện tại: x' + sv.tocDo + ' (1 chu kỳ = ' + (6 / sv.tocDo).toFixed(1) + ' giờ thật)'; // lint-allow-line
    // Điền select với giá trị hiện tại
    var sel = document.getElementById('cauhinh-tocdo');
    if (sel) sel.value = String(sv.tocDo);
  }, function () {
    document.getElementById('kd-sv').textContent = 'Không liên lạc được với máy chủ.';
  });

  /* Endpoint đổi tốc độ chưa có authorization contract. Giữ form dirty ở
     trạng thái inert để client không biến nó thành một admin surface. */
  var nutDongCauHinh = document.getElementById('nut-dong-cauhinh');
  if (nutDongCauHinh) nutDongCauHinh.onclick = function () {
    var form = document.getElementById('form-cauhinh');
    if (form) form.style.display = 'none';
  };
  var nutLuuCauHinh = document.getElementById('nut-luu-cauhinh');
  if (nutLuuCauHinh) {
    nutLuuCauHinh.disabled = true;
    nutLuuCauHinh.title = 'Chưa bật: cần xác thực và phân quyền quản trị phía server.';
  }

  if (token) {
    api('/api/state').then(function (g) { vaoGame(g); }, function () { /* token cũ: ở lại màn đăng nhập */ });
  }
  APP.batDauNhip();
})();

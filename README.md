# Thiên Hà Đại Chiến — bản phục dựng

Phục dựng lại **Thiên Hà Đại Chiến**, webgame chiến thuật vũ trụ do **Trần Châu Quốc Bình**
và nhóm 3 thành viên người Việt phát triển từ khoảng **2004**, đoạt giải **VietGames 2006**
(VINASA). Tư liệu xác nhận game còn hoạt động tại `thienhadaichien.com` đến đầu tháng
**11/2010**; website nay không còn hoạt động, nhưng chưa xác minh được ngày đóng cửa.

Bản **1.33f** được ghi nhận là game thuần text; bản đồ hoạ **1.34** và **1.35b** ra mắt sau
đó trong tháng 10–11/2010. Lối chơi gần OGame nhưng có nhiều cơ chế riêng. Bản phục dựng
này ưu tiên các cơ chế có nguồn xác nhận và ghi rõ phần nào phải thiết kế bù.

Ba con số phiên bản có vai trò riêng: SemVer phát hành lấy duy nhất từ `package.json.version`;
nhãn tư liệu hiển thị là `G.PHIEN_BAN_LICH_SU` (`1.35b-r2`); schema save dùng
`G.STATE_VERSION`. Nhãn lịch sử không quyết định migration và schema state không phải số
phiên bản phát hành.

- **Một người** — chạy hoàn toàn trong trình duyệt, không cần server, không cần mạng.
- **Nhiều người** — máy chủ Node + SQLite: mỗi người một tài khoản, vũ trụ dùng chung,
  đánh nhau giữa các tài khoản là thật (xem mục [Chơi nhiều người](#chơi-nhiều-người)).

> Toàn bộ tư liệu tìm được, chỗ nào là sự thật và chỗ nào là suy luận: xem
> [`docs/NGHIEN-CUU.md`](docs/NGHIEN-CUU.md).

## Theo dõi đế quốc

- **Tài Chính → Siêu Thị / Thị Trường Tự Do → Đặt lệnh mua** (nhiều người): chọn
  tài nguyên, số lượng và giá tối đa mỗi đơn vị. Siêu Thị luôn dùng giá gốc. Lệnh
  mua chọn giá bán thấp nhất trước; khi đăng bán, người trả cao nhất mua trước.
  Cùng giá thì ưu tiên lệnh cũ, không tự mua của mình. Mỗi lần khớp dùng giá của
  lệnh đã có trên chợ. Lệnh có thể khớp từng phần với nhiều người.
- **Tiền giữ và huỷ mua**: cần đủ ví cho cả lệnh theo giá tối đa. Chỉ giữ tiền
  cho phần chưa khớp, hoàn đúng phần này khi huỷ. Ví dụ đặt 10 đơn vị giá tối đa
  4 GL, khớp ngay 6 ở giá 3 GL: chi 18 GL, giữ 16 GL, còn 6 GL chênh lệch trong ví.
  Mở tối đa 20 lệnh mua ngoài 20 đơn bán. Nếu bỏ kho trước lúc khớp, hàng mua sẽ
  chuyển về hành tinh mẹ. Siêu Thị giao ngay, chợ Tự Do giao sau 6 giờ.
- **Thời hạn lệnh**: chọn 6 giờ, 1 ngày, 3 ngày, 7 ngày hoặc *Đến khi huỷ* (mặc
  định). Hết hạn, tiền hoặc hàng chưa khớp tự trở về ví hoặc kho kể cả khi bạn
  ngoại tuyến. Kiểm tra Tin Nhắn để biết phần đã hoàn. Lệnh cũ không bị đổi hạn.
- **Độ sâu thị trường**: hai bên mua và bán hiển thị tối đa 10 mức giá tốt nhất
  mỗi bên, không tính lệnh của bạn. Mỗi hàng có lượng riêng tại mức giá đó và
  thanh biểu diễn lượng cộng dồn từ giá tốt nhất. Chẳng hạn, 5 đơn vị giá 3 GL
  và 7 đơn vị giá 4 GL cho tổng 12 đơn vị có thể mua với giá tối đa 4 GL.
- **Đặt cảnh báo giá**: chọn mua ở giá thấp hơn hoặc bằng ngưỡng, hay bán ở giá
  cao hơn hoặc bằng ngưỡng. Khi đồng bộ, **Tổng Quan** nhắc nếu có lệnh phù hợp
  của người khác. Bấm *Mở chợ* để xem. Cảnh báo không đặt lệnh hoặc giữ giá.
  Mỗi chợ, tài nguyên và chiều giao dịch có một ngưỡng riêng, sửa hoặc bỏ bất cứ lúc nào.
- **Tài Chính → Sổ giao thương**: xem riêng 60 lượt gần nhất và tổng tích luỹ từ
  khi mở sổ. Dòng tiền ròng là thu bán sau thuế trừ chi mua. Lãi bán lại là **ước
  tính** theo giá vốn bình quân của lượng từng mua cùng loại, không tính lãi cho
  phần bán vượt số đó. Sổ không theo dõi hàng mua đã dùng hay hàng đang trên đường;
  hàng đổi trực tiếp không quy ra GL. Tiền đang giữ chưa tính là chi.
  Báo cáo hôm nay, tuần này (từ thứ Hai) và tháng này dùng giờ Việt Nam, tính từ
  khi có tính năng và không phụ thuộc giới hạn 60 dòng của sổ chi tiết.
- **Xếp Hạng → Thương nhân**: chỉ tính thu sau thuế từ hai chợ công khai. Giá trên
  10 lần giá gốc không tính hạng. Mỗi cặp chỉ huy được tính tối đa 100.000 GL/ngày
  gộp hai chiều, mọi tài nguyên và cả hai chợ. Ví vẫn nhận đủ tiền sau thuế.
  Số lượt không dùng để phân hạng. Mở **Tổng Quan → Huy hiệu** để xem *Thương đoàn*
  (10 lượt khớp bằng GL, kể cả hợp đồng) và *Đổi hàng* (lần trao đổi đầu tiên).
- **Hợp đồng đổi hàng**: khi chào bán, ở *Nhận lại* chọn một tài nguyên khác thay
  vì Galana rồi nhập **tổng số lượng** muốn nhận. Khi ký, mỗi bên xuất hàng tại
  kho của mình và nhận hàng đối ứng ở đó sau 6 giờ. Không trừ GL. Nếu một kho
  thiếu hàng thì cả hai bên giữ nguyên tài nguyên và đề nghị vẫn chờ.
- **Thiên Hà → Chào bán** (nhiều người): chọn chỉ huy bên mua trên bản đồ, chọn
  tài nguyên, số lượng và đơn giá. Kho bán là hành tinh đang chọn. Đề nghị có hạn
  24 giờ, không giữ hàng. Mở **Tài Chính → Hợp đồng** để xem, rút hoặc từ chối.
  Khi bên mua ký, máy chủ kiểm tra lại hàng và tiền, giao trọn lô về hành tinh đã
  chọn sau 6 giờ, bên bán nhận tiền trừ 5% thuế ngay. Hợp đồng riêng không đưa
  vào biểu đồ giá công khai. Mỗi chỉ huy có tối đa 20 đề nghị đang chờ cả hai chiều.
- **Tài Chính → Hợp đồng**: xem 30 hợp đồng gần nhất đã ký, đã rút, bị từ chối hoặc
  hết hạn. Lưu tối đa 20 đối tác yêu thích từ đề nghị hoặc lịch sử. *Chào lại* điền
  sẵn tài nguyên, lượng và giá từ lần bạn chào bán; kiểm tra kho đang chọn và bấm
  *Gửi hợp đồng* để gửi. Nếu chưa có mẫu trong lịch sử, dùng *Chào bán*.
- **Tổng Quan → Cần xử lý**: nhắc bên mua khi nhận hợp đồng và chủ liên minh khi
  nhận đề nghị đình chiến. Trong 24 giờ cuối của hiệp ước, thành viên hai bên đều
  được nhắc. Mục ưu tiên nhất nằm trên dải tình hình, không lặp lại trong danh sách.
- **Liên Minh → Danh bạ** (nhiều người, **[TÁI DỰNG]**): xem giới thiệu, chủ liên minh,
  ngày lập, điểm và số thành viên. Người chưa có liên minh thấy danh bạ ngay khi mở màn.
  Chủ chọn *Sửa hồ sơ* để đặt điểm tối thiểu và một trong ba chế độ: *Nhận đơn*,
  *Chỉ mời* hoặc *Tạm đóng*. Điều kiện hiện tại áp dụng cả với đơn và lời mời đã gửi.
- **Mời thành viên**: chủ nhập tên chỉ huy hoặc `#ID` (người được mời có thể xem mã ở
  màn Liên Minh). Lời mời hiện trong *Tổng Quan* và *Liên Minh* trong 72 giờ. Người
  đủ điều kiện nhận lời sẽ gia nhập ngay; mọi đơn và lời mời khác tự huỷ. Chủ có thể
  rút lời mời. Khi đổi chủ, toàn bộ lời mời đã gửi của liên minh hết hiệu lực.
- **Bản tin nội bộ**: chủ được đăng tối đa 10 tin, mỗi tin tối đa 500 ký tự, ghim
  một tin lên đầu hoặc gỡ tin. Chỉ thành viên hiện tại xem được nội dung. Mở dòng
  *7 ngày qua* để xem số thành viên hoạt động, lượt vào/ra và 30 thay đổi gần nhất.
  Lịch sử bắt đầu từ khi cập nhật tính năng, không tự tạo sự kiện cho thành viên cũ.
- **Liên Minh → Ngoại giao**: chủ liên minh chọn đối tác và đề nghị đình chiến.
  Trong 24 giờ, bên gửi được rút, chủ bên nhận có thể từ chối hoặc ký. Sau khi ký,
  đình chiến hai chiều có hiệu lực ngay trong 7 ngày, không thể huỷ giữa kỳ. Lệnh cũ
  tạm đình chỉ, không mất thời gian chờ đã tích luỹ. Khi hết hạn, các luật thông thường
  áp dụng trở lại. Hiệp ước không cấp quyền xem kênh chat hay quỹ của đối tác.
- **Liên Minh → Thành tích liên minh**: xem số người từng đóng góp, tổng đã góp,
  tổng đã hỗ trợ, số hiệp ước đang có hiệu lực và 30 mục nhật ký hoạt động gần nhất.
  Các thông tin này chỉ dành cho thành viên. Nhật ký bắt đầu từ khi nâng cấp.
- **Ngân Hàng → Thu chi theo ngày**: theo dõi thu, chi và biến động ròng của ví cộng
  tiền gửi trong 30 ngày, theo giờ Việt Nam. Gửi/rút nội bộ không làm tăng thu chi.
  Thu gồm cả thuế, lãi đã nhập, các khoản hoàn và tiền nhận từ đồng minh. Chi gồm
  bảo trì, mua sắm, chi phí phát triển và tiền chuyển đi. Vốn đầu tư rời ví tính là
  chi, khi đáo hạn cả vốn và lãi được ghi thu. Xem *Sổ giao dịch* để tra từng lần chuyển.
- **Liên Minh → Ngân quỹ** (nhiều người): thành viên góp Galana, chủ liên minh cấp
  hỗ trợ cho thành viên khác. Sổ quỹ hiển thị 30 lần thu chi gần nhất. Khoản góp không
  tự hoàn lại khi rời nhóm. Giải tán liên minh sẽ xoá số dư và sổ quỹ.
- **Đặt ngân sách** **[TÁI DỰNG]**: chủ liên minh đặt thuế chuyển tiền trực tiếp
  từ 0 đến 10% (mặc định 0%). Thuế nằm trong số chuyển, làm tròn xuống. Ví dụ,
  gửi 123 GL với thuế 5% thì người nhận được 117 GL, quỹ nhận 6 GL. Không thu thuế
  trên góp quỹ hoặc hỗ trợ. Chủ có thể dành tối đa 500 GL trong quỹ để xây trạm,
  giảm hoặc bỏ khoản này trước khi khởi công. Chỉ số dư còn lại dùng để hỗ trợ.
- **Liên Minh → Kho tài nguyên** (nhiều người, **[TÁI DỰNG]**): góp Kim Loại, Thạch Anh,
  Nhiên Liệu hoặc Thực Phẩm từ hành tinh đang chọn. Chủ liên minh và thủ kho có thể
  cấp hàng ngay cho hành tinh mẹ của thành viên khác nếu còn đủ chỗ. Xem các lần
  chuyển trong *Nhật ký hoạt động*. Rời nhóm không hoàn hàng; giải tán xoá kho chung.
- **Bộ Chỉ Huy → Phân quyền**: chủ chọn một vai trò cho từng người: *Thủ kho* để
  cấp hàng hoặc *Trưởng nghiên cứu* để nâng cấp. Chọn *Thành viên* để thu hồi quyền.
  Quyền tự hết khi rời nhóm hoặc đổi chủ. Không vai trò nào được chi Galana thay chủ.
- **Kho nén**: chủ hoặc trưởng nghiên cứu dùng 500 Kim Loại và 250 Thạch Anh trong
  kho chung để lên cấp 1. Mỗi cấp sau tốn gấp đôi cấp trước, tối đa cấp 3. Sức chứa
  mỗi loại tăng ngay từ 10.000 ban đầu thêm 10.000 mỗi cấp, tối đa 40.000 trước khi xây trạm.
- **Cây công nghệ** **[TÁI DỰNG]**: sau Kho nén cấp 1, chủ hoặc trưởng nghiên cứu
  có thể học hai nhánh theo thứ tự bất kỳ. Mỗi nhánh dùng 200 Kim Loại và 100 Thạch Anh
  trong kho chung. *Tinh luyện* hạ mốc tiếp tế tuần xuống 900 đơn vị. *Điều phối*
  cho phép xây Trạm trung chuyển.
- **Trạm trung chuyển** **[TÁI DỰNG]**: chủ dành đủ 500 GL ở *Đặt ngân sách*,
  rồi bấm *Khởi công trạm* để chi khoản này một lần. Các thành viên góp trực tiếp
  từ hành tinh đang chọn. Khi đủ 1.000 Kim Loại và 500 Thạch Anh, trạm tự hoàn thành,
  tăng sức chứa mỗi loại thêm 5.000. Vật liệu xây trạm không nhập kho và không hoàn lại.
- **Đóng góp tuần**: xếp thành viên hiện tại theo lượng góp ròng, kể cả vật liệu xây
  trạm. Nếu bằng nhau, ưu tiên người góp nhiều GL tự nguyện hơn, rồi đến mã tài khoản
  nhỏ hơn. Thuế không tính vào xếp hạng, thành tích đóng góp hoặc nhiệm vụ ngân quỹ.
- **Cấp liên minh**: bắt đầu ở cấp 1. Mỗi huy hiệu tăng một cấp: Kho nén cấp 1,
  nhận thưởng tiếp tế lần đầu, mở cả hai nhánh, hoàn thành trạm và Kho nén cấp 3.
  Thành tích không đặt lại khi sang tuần hoặc đổi chủ.
- **Tiếp tế tuần**: góp ròng 1.000 đơn vị, trong đó ít nhất hai thành viên hiện tại
  mỗi người góp ròng từ 250. Góp ròng là tổng hàng góp trừ hàng nhận, cộng cả bốn
  loại, không trừ chi phí nghiên cứu. Bất kỳ thành viên nào cũng có thể nhận **một
  lần cho cả nhóm**: 100 Kim Loại và 100 Thạch Anh vào kho chung. Thưởng không tính
  vào tiến độ. Tuần mới bắt đầu lúc 00:00 thứ Hai (UTC+7), không tự nhận thưởng cũ.
- **Liên Minh → Ngân quỹ → Nhiệm vụ tuần**: cả nhóm góp 1.000 GL, có ít nhất hai người góp,
  và góp vào ba ngày khác nhau. Mỗi mốc tính riêng, không phát thêm Galana. Tuần mới
  bắt đầu lúc 00:00 thứ Hai (UTC+7), giữ nguyên tiền quỹ. Chi hỗ trợ không xoá tiến độ.
- **Xếp Hạng → Liên minh** (nhiều người): xem tổng điểm, số thành viên và thay đổi
  trong ngày của tối đa 200 liên minh. Tính cả ảnh hưởng của việc gia nhập và rời nhóm.
- **Bảng Tin → Bản tin kinh tế**: xem số lượt khớp, tổng Galana trước thuế và tài nguyên
  có khối lượng giao dịch lớn nhất trong ngày trên cả hai chợ. Bản một người đặt bản tin
  ngay trong các tab chợ và chỉ tính giao dịch với NPC của bàn chơi này.
- **Ngân Hàng & Thị Trường → Siêu Thị / Tự Do → Giá khớp lệnh**: mỗi cột là tổng giá trị
  trước thuế chia cho số đơn vị đã giao dịch, theo từng tài nguyên và từng chợ trong
  30 ngày (UTC+7). Mở *Số liệu từng ngày* để đọc giá và khối lượng. Đơn chưa khớp không
  tạo giá, ngày không có giao dịch để trống. Mỗi tài nguyên có thang giá riêng.
- **Hàng đang bán và lượng đã khớp**: thanh ngang so sánh hàng còn trên chợ lúc tải,
  gồm cả đơn của bạn, kể cả ngoài 60 đơn mới nhất. Hai biểu đồ cột cho biết lượng
  đã mua và số lượt khớp mỗi ngày trong 30 ngày. Đây là giao dịch đã thực hiện,
  không ước lượng nhu cầu chưa khớp. Bản solo tính cả hàng NPC ở Siêu Thị.
- **Tổng Quan → Mục tiêu dài hạn**: theo dõi 100 công trình, 3 hành tinh kể cả thủ phủ,
  25 cấp nghiên cứu và số dư 100.000 Galana. Tính theo trạng thái hiện tại, không cộng
  thưởng; chẳng hạn, rút tiền có thể đưa quỹ xuống dưới mốc.
- **Giao diện cá nhân**: chọn màu hổ phách hoặc xanh thiên hà và bật chữ lớn trong
  *Tài Khoản* (nhiều người) hoặc *Nhật Ký & Lưu* (một người). Lưu riêng cho mỗi tài
  khoản và chế độ solo trong trình duyệt, không đồng bộ sang máy khác.
- **Tổng Quan → Nhiệm vụ hôm nay**: điểm danh thủ công mỗi ngày theo giờ Việt Nam
  (UTC+7). Ngày đầu 20 Galana, mỗi ngày liên tiếp thêm 5, tối đa 50. Bỏ một ngày
  thì lần điểm danh tới bắt đầu lại từ 20. Mỗi đế quốc nhận thưởng một lần mỗi ngày.
  Hoàn thành một lô xây, gửi cộng dồn 100 Galana hoặc giao dịch chợ thành công
  lần lượt mở thưởng 20, 15 và 25 Galana. Bấm nhận trước 00:00; phần chưa nhận không
  chuyển qua ngày mới. Đây là luật bổ sung của bản phục dựng.
- **Tổng Quan → Hàng đợi vận hành**: lọc riêng các lô xây toàn đế quốc hoặc theo từng
  hành tinh; thời gian chờ bao gồm các lô đứng trước trên cùng hành tinh.
- **Tài Nguyên → Sản lượng ròng mỗi giờ**: khi có thuộc địa, so sánh các hành tinh theo
  sản lượng ròng nhân giá gốc từng tài nguyên. Giá trị quy đổi không phải tiền thực nhận,
  chưa tính giới hạn kho, không bao gồm thuế và không ảnh hưởng điểm xếp hạng.
- **Tổng Quan → Ma trận hành tinh**: khi có nhiều hành tinh, tìm theo tên không dấu
  hoặc tọa độ, kết hợp bộ lọc thuộc địa, đang xây hoặc cần xử lý.
- **Công Trình → Nhật ký phát triển**: xem 40 hoạt động gần nhất của hành tinh đang chọn.
  Nhập cỡ lô để xem chi phí, phần thiếu, sức mua và thời gian chờ. Chỉ bấm Xây mới đặt lô.
- **Cảnh báo sớm**: tốc độ ròng hiện tại cho biết kho nào có thể cạn trong 6 giờ tới.
  Dự toán bảo trì dùng tiền trong ví và thuế dự thu, chưa tính giao dịch hay nghiên cứu.
  Các dự báo này không tự rút tiền hoặc chuyển hàng.
- **Tổng Quan → Huy hiệu**: sáu mốc phát triển. Huy hiệu không cộng điểm hay tài nguyên.
- **Xếp Hạng → Kinh tế**: cộng điểm công trình và nghiên cứu đã làm tròn. Bản solo
  so với các chỉ huy mô phỏng; bản nhiều người lấy tối đa 200 người theo điểm kinh tế.
- **Tài Nguyên → Biến động kho**: theo dõi tổng lượng tồn của bốn tài nguyên trên
  mọi hành tinh, tối đa 29 mốc cách nhau 6 giờ. Đây là biến động sau cả tiêu dùng
  và giao dịch, không phải sản lượng. Mỗi đồ thị có thang riêng.
- **Ngân Hàng → Sổ giao dịch**: xem 60 giao dịch gần nhất. Dấu cộng/trừ tách riêng
  cho ví và tiền gửi. Sổ ghi gửi, rút, lãi, đầu tư, giao dịch chợ, chuyển khoản,
  quỹ liên minh, thưởng khởi đầu, điểm danh, nhiệm vụ và phí bảo trì. Khác với báo cáo
  ngày, sổ này không liệt kê từng nhịp sản xuất hay chi phí xây dựng.

Các tiện ích này là phần bổ sung của bản phục dựng. Với bản lưu cũ, dữ liệu lịch sử
bắt đầu từ khi cập nhật. Đồ thị kho cần hai mốc; biểu đồ giá hiện từ lần khớp đầu tiên.

## Chạy bản một người

Không cần build, không cần cài gì:

```bash
# cách 1: mở trực tiếp
xdg-open index.html          # hoặc mở file index.html bằng trình duyệt

# cách 2: chạy qua http (khuyến nghị)
npx http-server . -p 8080    # rồi vào http://localhost:8080
```

Đóng gói thành **một file HTML duy nhất** để gửi đi hoặc up lên đâu cũng chạy:

```bash
node tools/build.js          # -> dist/thien-ha-dai-chien.html
npm run build                # + dist/artifact.html (bản nhúng)
```

## Chơi nhiều người

Ngoài bản một người chạy hẳn trong trình duyệt, repo còn có một **máy chủ nhiều
người chơi** viết bằng Node thuần (`node:http` + `node:sqlite`, không cài gói nào):

Khuyến nghị **Node 24.x** như CI. Từ thư mục gốc, khi máy chủ đang dừng:

```bash
# Chỉ lần đầu với database mới, chưa có dữ liệu
node tools/scheduler-cutover.js --db server/data/thdc.db --action cutover
```

Nếu database đã ở chế độ `durable` (như trên Template box), bỏ qua bước trên.
Mỗi lần chơi, chạy `npm start`, mở http://localhost:8080/ để chơi nhiều người
hoặc http://localhost:8080/solo để chơi một người. Không chạy đồng thời với
`http-server` trên cùng cổng.

Nếu API trả `503 SCHEDULER_MODE_LEGACY`, xem [hướng dẫn máy chủ](docs/MAY-CHU.md#2-cách-chạy).
Không xoá database để xử lý lỗi này.

- **Tài khoản riêng**: đăng ký tên đăng nhập + mật khẩu (băm scrypt kèm muối),
  nhận ngay một hành tinh ở một chỗ còn trống trong vũ trụ chung.
- **Database SQLite**: toàn bộ đế quốc nằm trong một file `.db`. Đế quốc chạy
  24/7 trên máy chủ — thoát ra thì mỏ vẫn đào, chu kỳ bảo trì vẫn trừ tiền, hạm
  đội vẫn bay tới đích.
- **PvP thật, có báo trước**: hành tinh màu cam trên bản đồ là người chơi khác.
  Muốn tấn công phải tuyên chiến và chờ Hội Đồng Bảo An **24 giờ**; server kiểm
  tra quyền lúc xuất phát/đổi hướng và kiểm tra lại khi hạm đội hoặc tên lửa tới
  nơi. Tài nguyên bị cướp khỏi kho thật, phòng thủ vỡ thật, cả hai bên nhận báo cáo
  và trận đánh hiện lên *Bảng Tin Vũ Trụ*.
- **Cộng đồng thật**: chat chung toàn vũ trụ, kênh riêng liên minh, đơn xin gia nhập,
  chủ liên minh duyệt/từ chối, loại thành viên và chuyển quyền chỉ huy.

| | bản một người | bản nhiều người |
|---|---|---|
| Vào ở | `index.html` (hoặc `/motnguoi`) | `http://localhost:8080/` |
| Cần server | không | có (`node server/index.js`) |
| Lưu ở | `localStorage` của trình duyệt | SQLite trên máy chủ |
| Bên quyết định | chính trình duyệt | **máy chủ** — client chỉ vẽ và gửi yêu cầu |
| Đối thủ | NPC sinh tất định từ hạt giống | người chơi thật + NPC dùng chung |
| Thời gian khi thoát | tua bù lúc mở lại | chạy liên tục trên máy chủ |
| Bảng xếp hạng, liên minh | sinh từ hạt giống | dữ liệu thật của server |

Chi tiết kiến trúc, schema database, bảng API, luồng PvP, bảo mật và vận hành:
[`docs/MAY-CHU.md`](docs/MAY-CHU.md).

## Kiểm thử

Chạy `npm run test:all` để kiểm tra cú pháp, lint, phiên bản, dựng hai bản HTML và
chạy các bộ kiểm thử lõi, máy chủ, scheduler, tải và trình duyệt. Bộ giao diện cần
Playwright và Chromium. Có thể chạy riêng:

```bash
node tools/smoke.js          # luật: migration v3→v4→v5→v6, sản xuất, điện, dân số/thuế, bảo trì,
                             #   nghiên cứu cấp vốn theo kỳ, đóng tàu, phòng thủ 2 lớp, do thám,
                             #   giữ quỹ đạo/tiếp nhiên liệu, tấn công & cướp, đổi mục tiêu, thực dân,
                             #   NPC đánh lại, tua offline 30 ngày, kinh tế 90 ngày, lưu/nạp JSON
node tools/kinh-te-90-ngay.js 365 # 5 kịch bản, chọn 90 (mặc định), 180 hoặc 365 ngày
node tools/kinh-te-90-ngay.js --doi-chieu # 3 trần lãi, gửi tiền và tái đầu tư, không đổi luật chơi
node tools/kinh-te-90-ngay.js --suc-mua # 5 mức mua NPC ở mốc 90, 180 và 365 ngày
node tools/test-server.js    # gọi API trong tiến trình, dùng SQLite tạm: tài khoản, giao dịch,
                             #   liên minh, điểm danh, bảng tin và dữ liệu sau khi khởi động lại
npm run test:scheduler       # scheduler và xử lý sự kiện theo thời gian
node tools/test-ui-contracts.js # kiểm tra hợp đồng giao diện, không cần Chromium
node tools/test-tai.js 60    # tải: 60 đế quốc, tua 24 giờ toàn server,
                             #   60 đợt tấn công PvP đến hạn cùng lúc, chống đệ quy,
                             #   tỷ lệ giải quyết trận và dung lượng database
node tools/test-mp-ui.mjs    # giao diện multiplayer trên Chromium thật:
                             #   3 tài khoản, hạm tới/đóng quân/gọi về/phòng thủ đồng minh,
                             #   migration local v3→v7 + save tương lai, dân số/thuế,
                             #   đủ 17 màn multiplayer, liên minh, chat và mobile
```

`npm test` chạy lõi, máy chủ và scheduler. Xem [kết quả mô phỏng đến 365 ngày](docs/NGHIEN-CUU.md#mo-phong-90-ngay).

## Bối cảnh

Game diễn ra **nhiều năm sau Thông Điệp Akabrac năm 2184**. Loài người đã toả ra thực dân
hoá các hành tinh xa, vừa tranh giành lẫn nhau vừa chống lại các thế lực ngoài hành tinh.
Bạn là chỉ huy một hành tinh thuộc địa ở vùng biên Ngân Hà.

## Cơ chế gốc và cách bản này tái dựng

Đây là phần làm Thiên Hà Đại Chiến khác OGame. Nhãn trong bảng ngăn con số cân
bằng mới bị hiểu nhầm thành luật lịch sử; chi tiết nguồn nằm ở
[`docs/NGHIEN-CUU.md`](docs/NGHIEN-CUU.md).

| Cơ chế | Trong game |
|---|---|
| **6 tài nguyên** | Kim Loại, Thạch Anh, Nhiên Liệu, **Thực Phẩm**, **Galana** (tiền tệ), **Kỹ Thuật** (tài nguyên ẩn) |
| **Chu kỳ bảo trì 6 giờ** | **[XÁC NHẬN]** Một đồng hồ đế quốc 6 giờ; thiếu bảo trì tác động lần lượt tới nghiên cứu, dân cư rồi cơ sở vật chất. **[TÁI DỰNG]** Hoá đơn phải trả nguyên khoản ở checkpoint; lỡ kỳ 1/2/3 lần lượt làm nghiên cứu trễ, dân rời đi và công trình xuống cấp. |
| **Nghiên cứu trả dần** | **[XÁC NHẬN]** Tài nguyên nghiên cứu bị rút dần ở nhịp bảo trì, thiếu kỳ thì thất bại và đề tài tối thiểu 12 giờ. Bản này chia toàn bộ vector chi phí thành các khoản 6 giờ; thiếu một loại thì không trừ phần nào và mốc xong cộng đúng 6 giờ. |
| **Dân số, ủng hộ & thuế** | **[XÁC NHẬN]** Game gốc có cả ba chỉ số, thiếu Thực Phẩm làm dân rời đi và 250.000 dân cơ bản không bỏ hành tinh. **[TÁI DỰNG]** Thành Phố/sức chứa, tốc độ tăng–giảm, thuế và hệ số theo loại hành tinh được gom trong bảng `NHIP_V1`; do thám đủ cấp mới thấy các chỉ số này. |
| **Phòng thủ hai lớp** | **[XÁC NHẬN]** Phải phá lớp **quỹ đạo** trước khi đánh xuống **mặt đất**. **[TÁI DỰNG]** Engine chọn vòng 3 làm mốc bắt đầu hạ xuống đất. |
| **Đổi mục tiêu giữa đường** | **[XÁC NHẬN]** Hạm đội đổi mục tiêu được cả lượt đi lẫn lượt về. **[TÁI DỰNG]** Phí Galana, nhiên liệu phụ trội và cách tính lại thời gian từ vị trí hiện tại là cân bằng mới. |
| **Đóng quân quỹ đạo** | **[XÁC NHẬN]** Hạm có thể đậu ở bất kỳ quỹ đạo, gặp địch thì đánh, chia đội, chọn căn cứ trở về và phải tiếp nhiên liệu định kỳ; thiếu nhiên liệu sẽ thành “rác không gian”. **[TÁI DỰNG]** Bản này mới cho đậu ở hành tinh mình/đồng minh, luôn về nơi xuất phát và trả trước nhiên liệu chở theo từng đoạn 6 giờ ở mức 2%; thiếu kỳ sau xoá đội, chỉ 30% giá trị Kim Loại/Thạch Anh thành phế liệu, gọi về sớm không hoàn phí. Chưa có tách đội, đậu thù địch/trung lập, va chạm giữa các hạm đang đậu hay chọn căn cứ về. |
| **Tuyên chiến 24 giờ** | **[XÁC NHẬN]** Phải đặt lệnh rồi chờ Hội Đồng Bảo An 24 giờ. **[TÁI DỰNG]** Multiplayer dùng chủ liên minh→người chơi, hoặc người chơi lẻ→người chơi; quyền đi theo tư cách liên minh hiện tại. |
| **Chuyển Galana & tiếp tế** | **[XÁC NHẬN]** Chỉ người cùng liên minh được chuyển tiền; bản này ghi hai số dư Galana trong cùng một giao dịch SQLite. **[TÁI DỰNG]** Đoàn vận tải tài nguyên cũng bị giới hạn cho đồng minh, kiểm tra cả lúc đi lẫn lúc đến. |
| **Tình báo & phản tình báo** | Tàu do thám mang về báo cáo; Trung Tâm Tình Báo của đối phương có thể bắn hạ chúng. Độ chi tiết báo cáo phụ thuộc chênh lệch cấp Công Nghệ Tình Báo. Bị đánh thì được báo động trước kèm đồng hồ, nhưng không thấy đội hình địch — còn nhiệm vụ do thám thì đi lén |
| **Liên minh & chat** | Người chơi gửi đơn, chủ liên minh duyệt/loại/chuyển quyền; chat chung được nguồn gốc xác nhận, kênh riêng liên minh là phần phục dựng |
| **Bảo vệ người chơi mới** | **[XÁC NHẬN]** Game gốc có bảo vệ người mới. **[TÁI DỰNG]** Bản này chọn ngưỡng 5.000 điểm và tỷ lệ sức mạnh 5 lần. |
| **5 loại hành tinh** | Ôn Hoà, Rừng Già, Nước – Đầm Lầy, Sa Mạc, Băng Hà — mô tả nguyên văn trong tư liệu: Sa Mạc "tài nguyên phong phú và dễ khai thác" nhưng "nghèo nàn về sự sống"; Nước "không dễ tấn công và có rất nhiều nhiên liệu"; Băng Hà được chọn vì "phòng thủ mặt đất mạnh" |
| **Đổ bộ mặt đất** | **[XÁC NHẬN]** Quỹ đạo phải thất thủ rồi **Robot** và **Tank** do **Đại Chiến Hạm** chở xuống mới phá công trình, như trận Start War III 16/10/2006; công thức sát thương/số công trình bị phá là **[TÁI DỰNG]**. |
| **Tên đơn vị gốc** | Máy Bay Chiến Đấu, Máy Bay Tiêm Kích, Tiểu / Trung / Đại Chiến Hạm, Hoả Tiễn, Boom, Tàu Dầu, Robot, Tank |
| **Công trình theo số lượng** | Người chỉ huy không có level riêng; `p.b[id]` là số công trình. Save cấp cũ được đổi sang số lượng theo vốn lũy kế. Giá lô, hệ số sản lượng và phép migration là **[TÁI DỰNG]** vì không còn bảng số gốc. |

## Nội dung

- **21 công trình**: 4 mỏ, Thành Phố, 2 nguồn điện, 4 kho, xưởng đóng tàu, phòng nghiên cứu,
  nhà máy robot/nano, trung tâm tình báo, đài chỉ huy hạm đội, trung tâm bảo trì, hầm tên lửa,
  cải tạo hành tinh, cổng không gian.
- **17 đề tài nghiên cứu**: Kỹ Thuật Khai Thác Mỏ/Nhà Xưởng, vũ khí/khiên/giáp,
  3 dòng động cơ, laser–ion–plasma, tình báo, máy tính, liên hành tinh, trọng trường.
- **15 loại tàu**: từ Phi Thuyền Nhẹ tới **Pháo Đài Di Động** (9 triệu vỏ thép), kèm tàu vận
  tải, do thám, thu hồi, thực dân.
- **10 công trình phòng thủ** chia hai lớp + 2 loại tên lửa.
- **8 nhiệm vụ hạm đội**: Tấn Công, Vận Chuyển, Triển Khai, Do Thám, Thực Dân, Thu Hồi,
  Giữ Chỗ, Thám Hiểm. Giữ Chỗ neo thật tại hành tinh của mình/đồng minh; chủ hạm
  có thể gọi về, còn đội đang đậu tham chiến bằng công nghệ của chính chủ sở hữu.
- **Tên lửa liên hành tinh**: bắn thẳng sang hành tinh khác phá phòng thủ mặt đất, tầm bắn
  theo cấp Động Cơ Xung, bên bị bắn dùng Tên Lửa Đánh Chặn hạ 1 đổi 1.
- **Máy tính trận đánh**: chạy thử 60 lần một trận bằng đúng bộ luật, cho tỷ lệ thắng, tàu
  mất quy ra tài nguyên và lãi/lỗ kỳ vọng; nạp thẳng đội hình địch từ báo cáo do thám.
- **Thám hiểm vùng không gian sâu** (ô 16 của mỗi hệ): 7 loại kết cục — tài nguyên trôi nổi,
  hạm đội bỏ hoang, trạm giao dịch cũ, chạm trán sinh vật ngoài hành tinh, lạc đường, vành đai
  thiên thạch, hoặc chẳng thấy gì.
- **Vũ trụ 9 × 499 × 15** hành tinh, sinh tất định từ hạt giống — cùng hạt giống thì bản đồ
  luôn giống nhau. Các đế quốc NPC có tên, liên minh, điểm, hạm đội và phòng thủ riêng;
  hành tinh **bỏ hoang** ít phòng thủ nhưng nhiều tài nguyên (nông trại kinh điển của thể loại).
- **Bãi phế liệu**: 30% xác tàu bị bắn hạ đọng lại trên quỹ đạo, vét bằng Tàu Thu Hồi.
- **Chợ Thiên Hà**: quy đổi tài nguyên ↔ Galana khi cần tiền trả bảo trì.
- **Màn Hướng Dẫn ngay trong game**: 6 bước mở đầu, bốn cơ chế đặc trưng, cách trận
  đánh diễn ra, hệ toạ độ — mọi con số đọc trực tiếp từ bảng luật nên không lệch.
- **Phòng Chat & Bộ Chỉ Huy Liên Minh**: chat chung/liên minh lưu trong SQLite; đơn xin
  phải được chủ duyệt, có chuyển quyền và loại thành viên, chống spam và lọc XSS khi vẽ.

## Mẹo cho người mới

1. Bốn công trình đầu tiên: **Mỏ Kim Loại, Mỏ Thạch Anh, Nhà Máy Điện Mặt Trời, Trang Trại
   Sinh Quyển**. Thiếu điện thì mỏ chạy cầm chừng; thiếu Thực Phẩm được cộng dồn tới
   checkpoint kế tiếp, làm giảm ủng hộ và khiến phần dân trên sàn 250.000 có thể rời đi.
2. **Luôn để dư Galana** trước mốc bảo trì. Xem đồng hồ "Bảo trì sau" ở thanh trên.
   Bí tiền thì ra Chợ Thiên Hà bán Kim Loại.
3. **Do thám trước khi đánh.** Phòng thủ mặt đất của NPC thường nặng hơn vẻ ngoài.
   Trong luật cân bằng hiện tại, phải quét sạch quỹ đạo và tới vòng 3 mới giao chiến
   với lớp mặt đất.
4. Đánh **hành tinh bỏ hoang** để có vốn — cùng số điểm nhưng ít phòng thủ hơn nhiều.
5. Thấy báo động hạm đội địch mà không đỡ được thì **cho hạm đội bay đi**: hạm đội đang bay
   không bao giờ bị bắn hạ.
6. Thời gian vẫn chạy khi bạn tắt game. Mở lại, engine tua lại toàn bộ sản xuất, chuyến bay
   và các chu kỳ bảo trì đã diễn ra.
7. *(bản nhiều người)* Đừng lao vào đánh người chơi có nhiều **Pháo Plasma** — trên mỗi đồng
   bỏ ra, phòng thủ mặt đất bền hơn hạm đội rất nhiều, đánh vào là lỗ. Hạm đội để dành đi
   cướp mục tiêu giàu mà phòng thủ mỏng. Muốn an toàn thì tự dựng plasma và một lớp quỹ đạo.
8. *(bản nhiều người)* Vào liên minh rồi có thể **chuyển Galana trực tiếp**, hoặc dùng
   nhiệm vụ **Tiếp tế** để chở Kim Loại/Thạch Anh/Nhiên Liệu/Thực Phẩm. Quan hệ đồng
   minh được kiểm tra cả lúc xuất phát và lúc đến; hàng bên nhận không chứa nổi sẽ
   được mang về, không mất.

## Cấu trúc mã nguồn

```
index.html            khung trang bản MỘT NGƯỜI, nạp 10 file script
css/style.css         giao diện gợi lại webgame Việt khoảng năm 2010

js/                   BỘ LUẬT DÙNG CHUNG — chạy cả trên trình duyệt lẫn trên server
  data.js             bảng dữ liệu: công trình, nghiên cứu, tàu, phòng thủ, hằng số cân bằng
  util.js             định dạng số/thời gian, PRNG tất định, toạ độ, khoảng cách
  galaxy.js           sinh vũ trụ & NPC tất định từ hạt giống, bảng xếp hạng, móc nối G.HOOK
  combat.js           bộ mô phỏng trận đánh 6 vòng, bắn nhanh, phòng thủ hai lớp
  engine.js           state, sản lượng, hàng đợi, chi phí, điểm
  fleet.js            hạm đội, nhiệm vụ, chu kỳ bảo trì, dòng thời gian (tua offline)
  actions.js          bảng hành động luật game cốt lõi (xây, nghiên cứu, hạm đội...)
  ui.js               các màn giao diện
  app.js              tầng thao tác giao diện, dùng chung cho cả hai bản
  main.js             driver bản MỘT NGƯỜI: state trong localStorage, chạy tại chỗ

server/               MÁY CHỦ NHIỀU NGƯỜI (Node thuần, không gói ngoài)
  index.js            HTTP, phục vụ file tĩnh, scheduler, tắt máy êm
  api.js              các đường dẫn /api/*, xác thực scrypt, giới hạn tần suất
  world.js            thế giới dùng chung: nạp/lưu đế quốc, tua thời gian, PvP, liên minh
  kho-lien-minh.js    kho, phân quyền, tiếp tế, công nghệ, trạm, ngân sách và cấp liên minh
  cong-dong.js        hồ sơ, tuyển thành viên, lời mời, thông báo và thống kê nội bộ
  db.js               schema SQLite + câu truy vấn
  rules.js            nạp js/*.js vào tiến trình Node

web/                  CLIENT BẢN NHIỀU NGƯỜI
  index.html          màn đăng nhập/đăng ký + khung game
  js/mp.js            driver: gọi API, đồng bộ, chat, quản trị liên minh và các màn riêng

tools/
  smoke.js            kiểm thử lõi bằng Node
  test-server.js      kiểm thử máy chủ: tài khoản, database, PvP và phòng thủ nhiều chủ
  test-tai.js         kiểm thử tải: nhiều đế quốc, PvP chéo đồng thời
  test-mp-ui.mjs      kiểm thử giao diện bản nhiều người bằng trình duyệt thật
  build.js            gộp bản một người thành một file HTML duy nhất

package.json          các lệnh npm (start / test / build), không có dependency nào
docs/NGHIEN-CUU.md    tư liệu về game gốc + phần nào là suy luận
docs/MAY-CHU.md       tài liệu kỹ thuật máy chủ nhiều người
```

Không dùng framework, không phụ thuộc bên ngoài. Bản một người lưu bàn chơi trong
`localStorage` (xuất/nạp được ra file JSON ở màn *Nhật Ký & Lưu*); bản nhiều người
lưu trên máy chủ sau mỗi thao tác.

## Ghi công

Nguyên tác **Thiên Hà Đại Chiến** thuộc về **Trần Châu Quốc Bình** và nhóm phát triển.
Đây là bản phục dựng phi thương mại dựng lại từ tư liệu báo game và diễn đàn còn sót lại;
mọi con số cân bằng là suy luận, không phải dữ liệu gốc.

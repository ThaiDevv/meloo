# Kịch bản và Biểu mẫu Kiểm thử Chấp nhận Người dùng (UAT) — Meloo

> **Mã tài liệu:** `DOC-TEST-04` · **Ticket:** `MEL-94` (`QA-04`) · **Phiên bản:** `1.0.0` · **Ngày lập:** 02/12/2026
> **Căn cứ đối chiếu:** SRS v1 (`docs/srs/01-srs.md`), Quy tắc nghiệp vụ (`docs/srs/02-business-rules.md`, bản chốt 22/10, cập nhật xếp hạng 01/11 và bỏ voice chat 14/11), Thuật ngữ (`docs/srs/03-glossary.md`), Đặc tả Use Case (`docs/srs/usecases/00-tong-quan.md` → `04-xep-hang-quan-tri.md`), ADR-003 (`docs/architecture/adr/ADR-003-music-provider.md`), Kế hoạch kiểm thử (`docs/test/01-test-plan.md`), hợp đồng API (`contracts/openapi.yaml`, `contracts/asyncapi.yaml`) và mã nguồn thực tế trên `origin/main` tại commit `1f0a02f`.
>
> **TRẠNG THÁI HIỆN TẠI: CHỜ THỰC HIỆN UAT THỰC TẾ.** Tài liệu này cung cấp đầy đủ 10 kịch bản chấp nhận, quy trình đo NFR-10, biểu mẫu khảo sát CSAT/NPS, mẫu ghi nhận lỗi (Bug Log) và hướng dẫn tổ chức buổi kiểm thử. Toàn bộ các bảng kết quả đều để trống có cấu trúc để Product Owner (Thái) trực tiếp tổ chức UAT với người dùng beta trên môi trường production và điền số liệu thật. **Không sử dụng dữ liệu mô phỏng hay ước đoán cho bất kỳ chỉ số nào.**

---

## 1. Tổng quan, mục tiêu và phạm vi UAT

### 1.1 Mục tiêu
Kiểm thử chấp nhận người dùng (User Acceptance Testing — UAT) nhằm xác nhận hệ thống **Meloo** đáp ứng đúng yêu cầu nghiệp vụ và kỳ vọng trải nghiệm của người dùng thật trước khi tổng hợp báo cáo kiểm thử cuối kỳ (`DOC-06` / `MEL-99`):
1. Xác nhận 10 luồng nghiệp vụ cốt lõi từ góc nhìn người chơi ngoài (không cần kiến thức kỹ thuật) và quản trị viên.
2. Đo lường thực tế yêu cầu **NFR-10**: người chưa từng dùng Meloo mở trang web đến khi nghe đoạn nhạc đầu tiên trong **≤ 30 giây**, không cần đăng ký tài khoản (mẫu tối thiểu 5 người).
3. Thu thập chỉ số hài lòng **CSAT** (mục tiêu **≥ 4,0/5,0** theo `docs/business/01-problem.md`) và **NPS** cùng góp ý cải tiến từ ít nhất 10 người dùng beta.
4. Ghi nhận có hệ thống mọi lỗi phát hiện thành danh mục Bug sẵn sàng đưa vào xử lý ở `BUG-00` (`MEL-97`).

### 1.2 Cập nhật phạm vi sản phẩm và điều kiện kiểm (đối chiếu `origin/main` @ `1f0a02f`)
Các kịch bản trong tài liệu này phản ánh chính xác trạng thái sản phẩm đã chốt:

| Hạng mục | Trạng thái trên `main` (`1f0a02f`) | Ảnh hưởng tới kịch bản UAT |
|---|---|---|
| **Voice chat** (`FR-12`, `UC-23`, `BR-18`, `BR-19`) | Đã loại khỏi phạm vi ngày 14/11/2026 (PR #116) | Không kiểm voice chat; giao tiếp trong phòng dùng chat chữ (`UAT-06`). |
| **Chơi đơn** (`FR-07`, `BR-23`) | Chỉ còn chế độ **Luyện tập** (`PRACTICE`), không tính điểm rank (`MEL-149/151/152`) | `UAT-02` kiểm luyện tập (lọc/bộ đề, điểm, combo, lịch sử, huy hiệu) và xác nhận không tăng điểm rank. |
| **Thiết lập hồ sơ lần đầu** (`MEL-156..158`) | Tài khoản đăng ký lần đầu bắt buộc chọn biệt danh & avatar qua hộp thoại `"Thiết lập hồ sơ"` | Kiểm bắt buộc trong `UAT-04`. |
| **Đăng nhập Facebook** (`FR-03`) | Nút hiển thị khi bật cờ `VITE_FEATURE_FACEBOOK=true` | Kiểm trong `UAT-04` nếu môi trường beta bật cờ; nếu tắt thì đánh dấu `N/A — Cờ chưa bật`. |
| **Giao diện tự xóa tài khoản** (`UC-05`, `MEL-114`) | Đang ở PR #135, **chưa merge vào `main`** tại commit `1f0a02f` (backend đã có `DELETE /api/v1/me`) | Trong `UAT-04`, nếu PR #135 đã lên production trước buổi UAT thì kiểm luồng tự xóa; nếu chưa, đánh dấu `N/A — Chưa lên production` và kiểm trang `/legal/data-deletion`. |
| **Báo cáo tin nhắn trong phòng** (`UC-22`) | Trên `RoomChat.tsx`, nút `"Báo cáo"` đang ở trạng thái vô hiệu hóa kèm chú thích `"Tính năng báo cáo tin nhắn chưa khả dụng."` (AC3 được PO hoãn) | `UAT-06` xác nhận thông báo rõ ràng; chỉ kiểm luồng gửi báo cáo nếu PR mở khóa nút này được triển khai trước buổi UAT. |
| **Nguồn preview nhạc** (`ADR-003`, `BR-29`) | Dùng **Deezer** theo ngoại lệ PO ngày 28/10/2026 (`docs/legal/music-preview-licensing.md` mục 6.1) | Kiểm nguồn nhạc và liên kết `"Nghe đầy đủ trên Deezer"` sau mỗi vòng. |
| **Cài đặt PWA trên thiết bị thật** (`FR-19`, `UC-34`) | Tự động hóa đã đạt Lighthouse PWA; kiểm cài đặt thật trên Android/Desktop được chuyển sang UAT (`lighthouse-pwa.json`) | Kiểm trực tiếp trên thiết bị thật ở `UAT-09`. |

### 1.3 Tiêu chí nghiệm thu đợt UAT (Acceptance Criteria tổng thể)
Đợt UAT được đánh giá **Đạt** khi thỏa đồng thời:
- Có **≥ 10 người dùng beta** hoàn tất kiểm thử (mỗi kịch bản `UAT-01`..`UAT-09` có ít nhất 5 lượt kiểm; `UAT-10` do Quản trị viên thực hiện).
- **0 lỗi `Critical`** và **0 lỗi `High`** chưa có hướng khắc phục/chấp nhận trước khi bàn giao.
- **NFR-10:** **≥ 5 người chưa từng dùng Meloo** đạt mục tiêu thời gian **≤ 30 giây** (kiểm tra cả giá trị trung vị và từng trường hợp).
- **CSAT tổng thể ≥ 4,0 / 5,0** và toàn bộ số liệu có nguồn đối chiếu rõ ràng (link form, ngày thực hiện, commit triển khai).

---

## 2. Ma trận truy vết và 10 kịch bản chấp nhận (`UAT-01` → `UAT-10`)

### 2.1 Ma trận truy vết UAT ↔ Use Case ↔ FR/NFR ↔ BR

| Mã UAT | Tên kịch bản | Use Case | FR / NFR liên quan | Business Rules |
|---|---|---|---|---|
| **UAT-01** | Vào chơi tức thì với tư cách Khách & Đo mốc NFR-10 | `UC-01` | `FR-01`, `NFR-10` | `BR-20`, `BR-22` |
| **UAT-02** | Chơi đơn luyện tập (5 mức nghe, tìm không dấu, combo, khôi phục) | `UC-06`, `UC-07`, `UC-08`, `UC-09` | `FR-06`, `FR-07`, `FR-13`, `NFR-04`, `NFR-07` | `BR-01`..`BR-09`, `BR-23`, `BR-27`, `BR-29` |
| **UAT-03** | Thử thách hằng ngày & Chia sẻ kết quả không lộ đáp án | `UC-10`, `UC-11` | `FR-08`, `FR-13`, `FR-14` | `BR-07`, `BR-08`, `BR-20`, `BR-25` |
| **UAT-04** | Đăng nhập Google/Facebook, thiết lập hồ sơ, gộp dữ liệu khách & xóa tài khoản | `UC-02`, `UC-03`, `UC-05` | `FR-02`, `FR-03`, `FR-04`, `NFR-05` | `BR-21`, `BR-22`, `BR-28` |
| **UAT-05** | Phòng riêng thời gian thực: tạo phòng, link mời, thi đấu & chơi lại | `UC-12`, `UC-13`, `UC-16`..`UC-20` | `FR-09`, `FR-13`, `NFR-02`, `NFR-07`, `NFR-08`, `NFR-11` | `BR-07`, `BR-09`..`BR-12`, `BR-14`, `BR-15`, `BR-23`, `BR-29` |
| **UAT-06** | Chat trong phòng: chặn lộ đáp án, lọc từ cấm & giới hạn tốc độ | `UC-21`, `UC-22` | `FR-11`, `NFR-07` | `BR-05`, `BR-16`, `BR-17` |
| **UAT-07** | Phòng công khai & Ghép trận nhanh tính điểm rank | `UC-14`, `UC-15`, `UC-18`, `UC-20` | `FR-10`, `FR-14` | `BR-11`, `BR-13`, `BR-14`, `BR-20`, `BR-23`, `BR-24` |
| **UAT-08** | Hồ sơ cá nhân, lịch sử trận, huy hiệu & Bảng xếp hạng | `UC-04`, `UC-24`, `UC-25` | `FR-04`, `FR-13`, `FR-14`, `FR-15` | `BR-20`, `BR-23`..`BR-26` |
| **UAT-09** | Đa ngôn ngữ (vi/en), giao diện sáng/tối, di động (≥ 360px), bàn phím & PWA | `UC-33`, `UC-34` | `FR-18`, `FR-19`, `NFR-06`, `NFR-12`, `NFR-13` | — |
| **UAT-10** | Phân hệ Quản trị: Dashboard KPI, kho nhạc, bộ đề, người dùng, kiểm duyệt & nhật ký | `UC-26`..`UC-32` | `FR-05`, `FR-16`, `FR-17` | `BR-09`, `BR-17`, `BR-27`, `BR-28` |

---

### 2.2 Chi tiết 10 kịch bản chấp nhận

> **Quy ước ghi kết quả cho từng bước:** Ghi `Đạt` nếu kết quả thực tế khớp hoàn toàn kết quả mong đợi; ghi `Không đạt` và dẫn mã lỗi tạm (`UAT-BUG-xx` ở Mục 6) nếu sai lệch; ghi `N/A` nếu rơi vào điều kiện chưa bật tính năng đã nêu ở Mục 1.2.

#### UAT-01 · Vào chơi tức thì với tư cách Khách & Đo mốc thời gian NFR-10
- **Ánh xạ:** `UC-01` · `FR-01`, `NFR-10` · `BR-20`, `BR-22`
- **Tiền điều kiện:** Người thử nghiệm chưa từng dùng Meloo (đối với nhóm đo NFR-10); trình duyệt mở ở chế độ ẩn danh hoặc đã xóa sạch cookie/dữ liệu của trang Meloo.
- **Dữ liệu & thiết bị thử:** Điện thoại (iOS Safari / Android Chrome) hoặc máy tính; 1 từ cấm mẫu đã có sẵn trong cấu hình admin (do điều phối viên cung cấp sau khi xong bước đo giờ NFR-10).

| Bước | Thao tác người dùng | Kết quả mong đợi kiểm chứng được | Đạt / Không đạt | Ghi chú |
|---|---|---|---|---|
| 1 | Mở địa chỉ web Meloo (`/`), quan sát trang chủ và bấm nút **`Chơi đơn`** (không đăng nhập). | Trang chủ hiển thị rõ ràng; hệ thống chuyển sang màn hình đặt biệt danh (`/start`) mà không bắt đăng ký email hay mật khẩu. | | |
| 2 | Nhập biệt danh hợp lệ (3–20 ký tự, ví dụ `Minh2006`), chọn 1 avatar bất kỳ trong 8 biểu tượng (Guitar, Trống, Tai nghe…) rồi bấm **`Vào chơi`**. | Phiên khách được tạo thành công, hệ thống tự quay lại màn hình chọn trận chơi đơn (`/solo`). | | |
| 3 | Bấm **`Vào trận`** → bấm **`Vào vòng 1`** (nếu trình duyệt chặn tự phát thì bấm **`Chạm để nghe`**). | Đoạn nhạc 2 giây đầu tiên phát ra tiếng rõ ràng. *(Nếu thuộc nhóm đo NFR-10: tổng thời gian từ lúc bắt đầu tải trang ở bước 1 đến khi nghe tiếng nhạc ≤ 30 giây.)* | | |
| 4 | Tải lại trang (F5 / kéo làm mới) hoặc mở lại `/` trên cùng trình duyệt. | Hệ thống giữ nguyên phiên khách và biệt danh vừa đặt, không bắt nhập lại từ đầu. | | |
| 5 | *(Kiểm biên trên tab ẩn danh mới)* Mở `/start`, thử nhập: (a) biệt danh 2 ký tự, (b) 21 ký tự, (c) chứa 1 từ cấm mẫu; bấm **`Vào chơi`**. | Hệ thống từ chối cả 3 trường hợp và hiện thông báo lỗi tiếng Việt rõ ràng; không tạo phiên khách. | | |

---

#### UAT-02 · Chơi đơn luyện tập (5 mức nghe, tìm bài không dấu, combo & khôi phục trận)
- **Ánh xạ:** `UC-06`, `UC-07`, `UC-08`, `UC-09` · `FR-06`, `FR-07`, `FR-13`, `NFR-04`, `NFR-07` · `BR-01`..`BR-09`, `BR-23`, `BR-27`, `BR-29`
- **Tiền điều kiện:** Người chơi có phiên (Khách hoặc đã đăng nhập). Kho nhạc đã nhập đủ bài hợp lệ (≥ 15 bài).
- **Dữ liệu & thiết bị thử:** Máy tính hoặc điện thoại có âm thanh; chọn 1 bộ lọc hẹp không đủ bài (để kiểm bước 2) và 1 trận 5 vòng (để chơi trọn vẹn).

| Bước | Thao tác người dùng | Kết quả mong đợi kiểm chứng được | Đạt / Không đạt | Ghi chú |
|---|---|---|---|---|
| 1 | Vào **`Chơi đơn`** (`/solo`). Quan sát giao diện chọn trận. | Chỉ có chế độ luyện tập (chọn **`Số vòng`** 5/10/15 và **`Bộ nhạc`** theo **`Bộ lọc`** hoặc **`Bộ đề`**); không còn nút chọn "Xếp hạng" chơi đơn. | | |
| 2 | Chọn một tổ hợp bộ lọc rất hẹp (chỉ có ít hơn 5 bài) và chọn 15 vòng, bấm **`Vào trận`**. | Không tạo được trận; hiển thị thông báo rõ số bài còn thiếu (`thiếu X bài`) và gợi ý bỏ bớt lọc hoặc giảm số vòng. | | |
| 3 | Bỏ lọc hẹp, chọn bộ đề hoặc lọc đủ bài, chọn **5 vòng** và bấm **`Vào trận`** → **`Vào vòng 1`**. | Vòng 1 mở mức đầu tiên **`2s`** (tối đa 1.000 điểm), phát nhạc nhanh (cảm nhận < 1 giây); không có đồng hồ đếm ngược 45 giây; tiêu đề bài/ca sĩ đáp án không hiển thị ở đâu trên màn hình. | | |
| 4 | Bấm **`Nghe lại`** 2 lần, sau đó bấm **`Nghe thêm`** lần lượt qua các mức `5s` (800), `10s` (600), `20s` (400), `30s` (200). | **`Nghe lại`** phát đúng đoạn hiện tại, không làm tụt mức điểm. Mỗi lần **`Nghe thêm`** mở đoạn dài hơn; tới mức **`30s`**, nút **`Nghe thêm`** đổi thành **`Bỏ qua`**. Bấm **`Bỏ qua`** kết thúc vòng với **0 điểm**. | | |
| 5 | Ở vòng tiếp theo, gõ tên bài hát **không dấu** (ví dụ `chung ta cua hien tai`) vào ô **`Đoán tên bài`**, chọn gợi ý và bấm **`Đoán`**. | Ô gợi ý trả kết quả khớp tiếng Việt dù gõ không dấu. Nếu chọn đúng tên bài (sau chuẩn hóa): báo **`Chính xác!`**, cộng đúng điểm cơ bản theo mức. Nếu chọn sai bài nhưng đúng ca sĩ chính: báo **`Đúng ca sĩ!`** và tự mở mức nghe tiếp theo. | | |
| 6 | Cố gắng đoán đúng **3 vòng liên tiếp** ở mức `2s` hoặc `5s` (nếu thuộc bài), hoặc kiểm tra bảng giải thích điểm ở màn công bố đáp án. | Sau mỗi vòng hiện đáp án, ảnh bìa, bảng phân rã điểm (Cơ bản + Combo), và liên kết **`Nghe đầy đủ trên Deezer`** mở được trang bài hát gốc (`BR-29`). Nếu đúng liên tiếp ở `2s`/`5s`: vòng thứ 2 cộng **+10%**, từ vòng thứ 3 cộng **+20%** điểm cơ bản (`BR-08`). | | |
| 7 | Khi đang dở vòng 4 (đã mở tới mức `5s`), đóng tab rồi mở lại `/solo` trong vòng 30 phút và bấm **`Chơi tiếp`**. | Hệ thống khôi phục đúng vòng 4 ở đúng mức **`5s`** đã mở, **không đổi sang bài hát khác** (`BR-23`). | | |
| 8 | Hoàn thành vòng 5, xem màn **`Tổng kết trận luyện tập`**, bấm **`Chia sẻ`** và dán kết quả vào một ô ghi chú. | Hiển thị tổng điểm, số bài đúng, combo dài nhất, danh sách từng vòng. Nội dung sao chép không chứa tên bài đáp án. Kiểm tra điểm rank ở hồ sơ: **không thay đổi** vì chơi đơn là luyện tập. | | |

---

#### UAT-03 · Thử thách hằng ngày & Chia sẻ kết quả không lộ đáp án
- **Ánh xạ:** `UC-10`, `UC-11` · `FR-08`, `FR-13`, `FR-14` · `BR-07`, `BR-08`, `BR-20`, `BR-25`
- **Tiền điều kiện:** Ngày hôm nay (theo giờ Việt Nam `Asia/Ho_Chi_Minh`) đã có bài thử thách ngày (tự động chọn hoặc admin lên lịch); người chơi chưa chơi lượt hôm nay.
- **Dữ liệu & thiết bị thử:** 1 phiên Khách và 1 tài khoản đã đăng nhập (trên 2 thiết bị hoặc 2 cửa sổ trình duyệt khác nhau).

| Bước | Thao tác người dùng | Kết quả mong đợi kiểm chứng được | Đạt / Không đạt | Ghi chú |
|---|---|---|---|---|
| 1 | Mở **`Thử thách ngày`** (`/daily`), đọc luật giới thiệu rồi bấm **`Bắt đầu`**. | Hệ thống nêu rõ quy tắc 1 bài chung/ngày, 1 lượt duy nhất, trần **5 phút**, đổi bài lúc **00:00 giờ Việt Nam**. Sau khi bấm bắt đầu, đoạn nhạc 2s phát và đồng hồ lượt chạy. | | |
| 2 | Đoán bài hát qua 1 hoặc nhiều mức nghe (hoặc bỏ qua ở mức 30s) để hoàn tất lượt hôm nay. | Kết quả hiện mức đoán đúng (vd. `Đúng ở 10s`) hoặc `Chưa đoán ra`, đáp án, link Deezer, chuỗi ngày hiện tại/dài nhất và đồng hồ đếm ngược tới bài mới. Không có điểm combo. | | |
| 3 | Bấm **`Chia sẻ kết quả`**, dán nội dung vào tin nhắn (Zalo/Messenger/Ghi chú). | Nội dung gồm ngày thử thách, chuỗi ô màu đại diện các mức đã mở, nhãn chữ (vd. `Đúng ở 10s` hoặc `Chưa đoán ra`) và đường dẫn Meloo; **tuyệt đối không lộ tên bài hát hay ca sĩ**. | | |
| 4 | Tải lại trang `/daily` hoặc thoát ra vào lại. | Không cho chơi lại lượt thứ 2; hiển thị ngay kết quả hôm nay và thông báo **`Bạn đã chơi hôm nay`**. | | |
| 5 | So sánh trên cả phiên Khách và tài khoản đã đăng nhập: cả hai cùng nhận đúng 1 bài hát chung hôm nay; mở bảng xếp hạng tab **`Hôm nay`** (`/leaderboard`). | Bài hát của 2 người giống hệt nhau. Tài khoản đã đăng nhập có tên và thứ hạng trên bảng ngày (xếp theo mức nghe rồi thời gian); phiên Khách thấy gợi ý đăng nhập và không xuất hiện trên bảng. | | |

---

#### UAT-04 · Đăng nhập Google/Facebook, thiết lập hồ sơ lần đầu, gộp dữ liệu khách & xóa tài khoản
- **Ánh xạ:** `UC-02`, `UC-03`, `UC-05` · `FR-02`, `FR-03`, `FR-04`, `NFR-05` · `BR-21`, `BR-22`, `BR-28`
- **Tiền điều kiện:** Người thử nghiệm vừa hoàn thành ít nhất 1 trận chơi đơn (và/hoặc mở khóa ít nhất 1 huy hiệu) ở tư cách Khách; có tài khoản Google thật chưa từng đăng nhập Meloo (và tài khoản Facebook thật nếu bật `VITE_FEATURE_FACEBOOK=true`).
- **Dữ liệu & thiết bị thử:** 1 tài khoản Google mới chưa dùng trên Meloo; 1 tài khoản thử nghiệm riêng (nếu kiểm luồng tự xóa tài khoản).

| Bước | Thao tác người dùng | Kết quả mong đợi kiểm chứng được | Đạt / Không đạt | Ghi chú |
|---|---|---|---|---|
| 1 | Ở phiên Khách đã có lịch sử chơi, bấm **`Đăng nhập`** trên thanh đầu trang → chọn **`Đăng nhập bằng Google`**, xác nhận tài khoản Google. *(Thử thêm **`Đăng nhập bằng Facebook`** nếu nút đang bật.)* | Chuyển hướng OAuth mượt mà, không báo lỗi chứng chỉ hay callback; quay lại Meloo ở trạng thái đã đăng nhập. | | |
| 2 | Quan sát hộp thoại xuất hiện ngay sau lần đăng nhập đầu tiên. | Hộp thoại bắt buộc **`Thiết lập hồ sơ`** mở lên (không đóng bỏ qua được bằng phím Esc); cho nhập biệt danh (3–20 ký tự, chặn từ cấm) và chọn 1 trong 8 avatar có xem trước trực tiếp. | | |
| 3 | Nhập biệt danh hợp lệ, chọn avatar rồi bấm **`Lưu và tiếp tục`**. | Hộp thoại đóng lại; góc trên bên phải hiển thị avatar vừa chọn; truy cập `/profile` thấy đúng biệt danh và avatar mới. | | |
| 4 | Kiểm tra mục **`Thống kê`**, **`Lịch sử trận`** và **`Huy hiệu thành tích`** tại `/profile`. | Lịch sử trận, thống kê và huy hiệu tích lũy khi còn là Khách được **gộp nguyên vẹn** vào tài khoản mới (`BR-21`); điểm rank khởi điểm bằng `0`. | | |
| 5 | Bấm vào avatar trên thanh đầu trang → chọn **`Đăng xuất`**, sau đó đăng nhập lại bằng cùng tài khoản Google. | Đăng xuất thành công về trạng thái chưa đăng nhập; đăng nhập lại **không** bắt mở lại hộp thoại `"Thiết lập hồ sơ"`, giữ nguyên toàn bộ dữ liệu. | | |
| 6 | *(Kiểm có điều kiện — `UC-05` / `MEL-114` PR #135)* Nếu nút tự xóa tài khoản đã lên production: dùng 1 tài khoản phụ thực hiện xóa tài khoản, xác nhận hộp thoại, thử đăng nhập lại và kiểm tra trận cũ ở góc nhìn người chơi khác. Nếu chưa lên production: mở `/legal/data-deletion`. | **Khi đã lên production:** tài khoản bị xóa, phiên kết thúc, lịch sử trận với người khác hiển thị ẩn danh (`BR-21`). **Khi chưa lên production:** ghi `N/A — MEL-114 chưa lên production`, trang `/legal/data-deletion` hiển thị rõ hướng dẫn gửi yêu cầu xóa dữ liệu qua email. | | |

---

#### UAT-05 · Phòng riêng thời gian thực: tạo phòng, link mời, sảnh chờ, thi đấu & chơi lại
- **Ánh xạ:** `UC-12`, `UC-13`, `UC-16`, `UC-17`, `UC-18`, `UC-19`, `UC-20` · `FR-09`, `FR-13`, `NFR-02`, `NFR-07`, `NFR-08`, `NFR-11` · `BR-07`, `BR-09`..`BR-12`, `BR-14`, `BR-15`, `BR-23`, `BR-29`
- **Tiền điều kiện:** Nhóm 3–4 người chơi (gồm cả Khách và người đã đăng nhập) trên ít nhất 2 loại thiết bị (máy tính và điện thoại).
- **Dữ liệu & thiết bị thử:** 3–4 thiết bị thật cùng kết nối mạng; chọn trận 5 vòng để thời lượng gọn.

| Bước | Thao tác người dùng | Kết quả mong đợi kiểm chứng được | Đạt / Không đạt | Ghi chú |
|---|---|---|---|---|
| 1 | Người A (Chủ phòng) chọn **`Tạo phòng`** (`/rooms/new`), chọn **`Phòng riêng`**, 5 vòng, tối đa 5 người, bộ nhạc đủ bài → bấm **`Tạo phòng`**. | Vào sảnh chờ `/r/<code>`. Mã phòng gồm **6 ký tự** chữ in hoa và số, **không chứa** `0, O, 1, I, L` (`BR-11`). Có nút **`Sao chép mã`** và **`Sao chép link`**. | | |
| 2 | Chủ phòng gửi link mời cho Người B và Người C qua ứng dụng nhắn tin; Người B bấm link trực tiếp, Người C gõ mã phòng thủ công. | Cả hai vào đúng sảnh chờ nhanh chóng (cảm nhận ≤ 3 giây theo `NFR-11`); danh sách người chơi cập nhật theo thời gian thực cho cả 3 máy mà không cần tải lại trang. | | |
| 3 | Khi Người B chưa bấm **`Sẵn sàng`**, Chủ phòng bấm **`Bắt đầu`**. Sau đó mọi người bấm **`Sẵn sàng`** và Chủ phòng bấm **`Bắt đầu`** lại. | Lần đầu bị chặn kèm thông báo rõ còn người chưa sẵn sàng. Khi tất cả sẵn sàng, cả phòng đồng loạt chuyển sang màn trận đấu (`/r/<code>/play`). | | |
| 4 | Trong vòng 1: đồng hồ 45 giây chạy; Người A bấm **`Nghe thêm`** lên `10s`, Người B giữ mức `2s` và đoán đúng trước, Người C đoán đúng muộn hơn hoặc để hết giờ. | Mức nghe độc lập theo từng người; khi Người B đoán đúng, cả phòng thấy ngay thông báo `<tên B> đúng ở 2s` và điểm mới của B tăng lên (gồm điểm cơ bản + thưởng tốc độ) nhưng **không lộ tên bài hát**. Khi mọi người xong hoặc hết 45 giây, cả phòng thấy đáp án, bảng điểm chi tiết và link Deezer. | | |
| 5 | *(Kiểm vào giữa trận — `BR-15`)* Trong lúc vòng 2 đang chạy, Người D bấm link mời vào phòng. | Người D không bị báo lỗi mà vào sảnh chờ với thông báo **`Trận đang diễn ra, bạn sẽ chơi từ trận sau`** và không thấy đáp án vòng đang chạy. | | |
| 6 | *(Kiểm mất kết nối — `BR-14`)* Ở vòng 3, Người C tạm bật chế độ máy bay 10 giây rồi tắt lại (trong hạn 30 giây). | Trận đấu không dừng để chờ; trên máy khác Người C hiện trạng thái **`Mất kết nối`**. Khi mở lại mạng kịp trong 30 giây, Người C tự kết nối lại và tiếp tục chơi. | | |
| 7 | Chơi hết 5 vòng để xem **`Bục vinh danh`**, sau đó bấm **`Chơi lại`**. | Hiển thị đúng thứ hạng (tổng điểm cao nhất; hòa xét tổng thời gian đúng ít hơn), tất cả về lại sảnh chờ với **nguyên mã phòng cũ**; Người D (vào ở bước 5) nay tham gia chơi được ở trận mới. | | |
| 8 | *(Kiểm mời ra — `BR-12`)* Tại sảnh chờ, Chủ phòng bấm mời Người D ra khỏi phòng (**`Mời ra`**); Người D thử mở lại link mời phòng đó. | Người D bị đưa ra ngoài; khi bấm lại link phòng này bị từ chối với thông báo **`Bạn đã bị mời ra khỏi phòng`** (`BR-12`). Xác nhận phòng riêng không có tính năng voice chat. | | |

---

#### UAT-06 · Chat trong phòng: chặn lộ đáp án, lọc từ cấm & giới hạn tốc độ
- **Ánh xạ:** `UC-21`, `UC-22` · `FR-11`, `NFR-07` · `BR-05`, `BR-16`, `BR-17`
- **Tiền điều kiện:** Đang trong phòng riêng có ít nhất 2 người chơi (tiếp nối `UAT-05`); quản trị viên đã có ít nhất 1 từ cấm mẫu trong danh sách từ cấm.
- **Dữ liệu & thiết bị thử:** 2 người trong cùng phòng; 1 câu bình thường, 1 chuỗi > 200 ký tự, 1 tin chứa tên bài đáp án (sau khi 1 người đã đoán đúng và biết bài), 1 tin chứa từ cấm mẫu.

| Bước | Thao tác người dùng | Kết quả mong đợi kiểm chứng được | Đạt / Không đạt | Ghi chú |
|---|---|---|---|---|
| 1 | Ở sảnh chờ hoặc trong vòng, Người A gửi 1 tin nhắn bình thường (ví dụ `Bài này quen quá!`). | Tin nhắn hiển thị tức thời kèm biệt danh và giờ gửi trên cả máy Người A và Người B. | | |
| 2 | Người A thử gửi chuỗi dài hơn 200 ký tự và thử bấm gửi liên tục 3 tin trong vòng 1 giây. | Tin quá 200 ký tự bị giới hạn/từ chối; gửi vượt 1 tin/giây nhận cảnh báo **`Bạn gửi quá nhanh. Chờ ít nhất một giây rồi gửi lại.`** (`BR-16`). | | |
| 3 | Trong lúc vòng đang chạy (Người B chưa đoán xong), Người A (đã đoán đúng) gõ tin nhắn chứa **tên bài hát đáp án** (thử cả dạng không dấu, chữ thường) rồi bấm **`Gửi`**. | Tin nhắn bị chặn hoàn toàn; chỉ Người A thấy cảnh báo **`Tin nhắn bị chặn vì chứa đáp án của vòng đang chơi.`**; Người B **không** thấy tin nhắn này (`BR-16`, `NFR-07`). | | |
| 4 | Ngay sau khi vòng kết thúc và màn hình đã công bố đáp án, Người A gửi lại tin nhắc tên bài hát đó. | Tin nhắn gửi đi bình thường và hiển thị cho cả phòng (`BR-16`). | | |
| 5 | Người A gửi 1 tin nhắn chứa **từ cấm mẫu** trong danh sách quản trị. | Hệ thống **chặn cả tin** (không thay bằng `***`); chỉ Người A thấy cảnh báo **`Tin nhắn bị chặn vì chứa từ bị cấm.`**; Người B không nhận được tin (`BR-17`). | | |
| 6 | Quan sát nút **`Báo cáo`** cạnh tin nhắn của người khác trên giao diện chat. | Theo trạng thái `main` (`1f0a02f`), nút **`Báo cáo`** hiển thị rõ trạng thái vô hiệu hóa kèm giải thích **`Tính năng báo cáo tin nhắn chưa khả dụng.`**, không gây lỗi khi bấm. *(Nếu có bản vá bật lại tính năng này trước buổi UAT: bấm báo cáo và xác nhận báo cáo xuất hiện ở `/admin/moderation`.)* | | |

---

#### UAT-07 · Phòng công khai & Ghép trận nhanh tính điểm rank
- **Ánh xạ:** `UC-14`, `UC-15`, `UC-18`, `UC-20` · `FR-10`, `FR-14` · `BR-11`, `BR-13`, `BR-14`, `BR-20`, `BR-23`, `BR-24`
- **Tiền điều kiện:** Có ít nhất 2 tài khoản đã đăng nhập (A, B) và 1 phiên Khách (C).
- **Dữ liệu & thiết bị thử:** 3 thiết bị/trình duyệt; ghi lại điểm rank của A và B trước khi ghép trận.

| Bước | Thao tác người dùng | Kết quả mong đợi kiểm chứng được | Đạt / Không đạt | Ghi chú |
|---|---|---|---|---|
| 1 | Người A tạo 1 **`Phòng công khai`** tại `/rooms/new`. Người C (Khách) mở trang **`Phòng công khai`** (`/rooms`). | Phòng của Người A hiển thị trong mục **`Phòng đang chờ`** kèm tên chủ phòng, số người (`1/5 người`); Người C bấm **`Vào phòng`** vào được sảnh chờ thành công (`UC-14`). | | |
| 2 | Người C (Khách) mở **`Ghép trận nhanh`** (`/quick-match`). | Khách bị chặn vào hàng chờ xếp hạng; giao diện hiện thông báo **`Đăng nhập để ghép trận`** kèm nút đăng nhập và liên kết **`Xem phòng công khai`** (`/rooms`) (`BR-13`, `BR-20`). | | |
| 3 | Chỉ Người A (đã đăng nhập) vào `/quick-match`, chọn bộ nhạc rồi bấm **`Tìm trận`** và chờ quá **60 giây** một mình. | Giao diện báo đang tìm đối thủ và đếm thời gian chờ; phòng ghép trận **không có mã phòng**, **không có chủ phòng** và **không xuất hiện** trong `/rooms`. Sau 60 giây hiện gợi ý **`Chuyển sang chơi đơn`** hoặc **`Tạo phòng riêng và mời bạn`** nhưng vẫn cho chờ tiếp (`BR-13`). | | |
| 4 | Người B (đã đăng nhập) chọn cùng bộ lọc ở `/quick-match` và bấm **`Tìm trận`**. | Cả A và B được ghép vào cùng phòng; ngay khi có người thứ 2, đồng hồ **đếm ngược 30 giây** bắt đầu. *(Kiểm thêm: nếu B hủy tìm trận lúc đang đếm ngược thì đếm ngược dừng ngay; khi B vào lại thì đếm lại đủ 30 giây.)* | | |
| 5 | Để hết đếm ngược 30 giây để trận 2 người tự bắt đầu và chơi hết trận. | Trận tự bắt đầu không cần nút sẵn sàng; kết thúc trận hiển thị điểm rank thay đổi đúng bảng cố định 2 người (**Hạng 1: +20**, **Hạng 2: −15** nhưng áp **sàn 0** — nếu trước trận đang có 0 điểm thì hiển thị thay đổi là **0**, không âm) (`BR-24`). | | |
| 6 | *(Kiểm rời trận giữa chừng — `BR-14`, `BR-24`)* Bắt đầu thêm 1 trận ghép nhanh 2 người; ở vòng 1, Người B chủ động thoát phòng (hoặc tắt mạng quá 30 giây). | Khi chỉ còn 1 người, trận kết thúc sớm; Người A xếp hạng 1 (+20 điểm rank), Người B tính hạng chót bị trừ điểm rank theo sàn 0. | | |

---

#### UAT-08 · Hồ sơ cá nhân, lịch sử trận, huy hiệu thành tích & Bảng xếp hạng
- **Ánh xạ:** `UC-04`, `UC-24`, `UC-25` · `FR-04`, `FR-13`, `FR-14`, `FR-15` · `BR-20`, `BR-23`, `BR-24`, `BR-25`, `BR-26`
- **Tiền điều kiện:** Người chơi A (đã đăng nhập) đã hoàn thành ít nhất 1 trận chơi đơn, 1 trận thử thách ngày và 1 trận ghép trận nhanh; Người chơi C là Khách đã chơi ít nhất 1 trận chơi đơn.
- **Dữ liệu & thiết bị thử:** Tài khoản A và phiên Khách C.

| Bước | Thao tác người dùng | Kết quả mong đợi kiểm chứng được | Đạt / Không đạt | Ghi chú |
|---|---|---|---|---|
| 1 | Người A mở menu tài khoản → **`Hồ sơ`** (`/profile`). | Hiển thị đúng biệt danh, avatar, tổng **`điểm hạng`** (khớp điểm rank sau `UAT-07`) và XP. | | |
| 2 | Kiểm tra mục **`Huy hiệu thành tích`**, **`Thống kê`** và **`Lịch sử trận`** trên `/profile`. | Số trận, tỉ lệ thắng, mức đoán đúng trung bình, combo dài nhất khớp các trận đã chơi; các huy hiệu đạt điều kiện hiển thị trạng thái **`Đã mở khóa`** kèm ngày mở khóa (`BR-26`). | | |
| 3 | Bấm vào 1 trận trong **`Lịch sử trận`** để mở chi tiết (`/profile/matches/:matchId`). | Hiển thị chi tiết từng vòng (đáp án, mức đoán đúng, điểm vòng, combo, link **`Nghe cả bài`**) và bảng xếp hạng trận (với trận nhiều người). | | |
| 4 | Phiên Khách C mở trực tiếp `/profile`. | Khách xem được hồ sơ ở chế độ chỉ xem (nhãn **`Khách`**, thống kê, lịch sử trận, huy hiệu của phiên khách) và có nút **`Đăng nhập`** sẵn trên thanh đầu trang (`BR-20`). | | |
| 5 | Mở **`Bảng xếp hạng`** (`/leaderboard`) bằng cả tài khoản A và phiên Khách C; chuyển qua lại 2 tab **`Toàn thời gian`** và **`Hôm nay`**. | Chỉ có đúng 2 tab (**không có tab Tuần** theo quyết định PO 01/11). Tab **`Toàn thời gian`** xếp đúng theo điểm rank từ ghép trận nhanh và tô nổi vị trí của A; tab **`Hôm nay`** xếp kết quả thử thách ngày theo mức đoán đúng rồi thời gian. Khách C xem được cả 2 bảng nhưng không có tên và thấy lời nhắc đăng nhập. | | |

---

#### UAT-09 · Đa ngôn ngữ (vi/en), giao diện sáng/tối, di động (≥ 360px), bàn phím & PWA
- **Ánh xạ:** `UC-33`, `UC-34` · `FR-18`, `FR-19`, `NFR-06`, `NFR-12`, `NFR-13`
- **Tiền điều kiện:** Có điện thoại màn hình nhỏ (chiều rộng khoảng 360–390px, Android Chrome và/hoặc iOS Safari) và máy tính (Chrome/Edge/Firefox).
- **Dữ liệu & thiết bị thử:** Điện thoại thật + máy tính thật.

| Bước | Thao tác người dùng | Kết quả mong đợi kiểm chứng được | Đạt / Không đạt | Ghi chú |
|---|---|---|---|---|
| 1 | Bấm nút chuyển ngôn ngữ **`Tiếng Việt` ↔ `English`** và nút chuyển giao diện **`Sáng` ↔ `Tối`** trên thanh đầu trang; duyệt qua Trang chủ (`/`), Chơi đơn (`/solo`), Xếp hạng (`/leaderboard`), Pháp lý (`/legal/privacy`, `/legal/terms`). | Toàn bộ nhãn, nút, mô tả chuyển đổi đồng bộ giữa tiếng Việt và tiếng Anh, không sót chữ sai ngôn ngữ; tương phản chữ dễ đọc ở cả chế độ sáng và tối; giữ nguyên lựa chọn sau khi tải lại trang. | | |
| 2 | Mở Meloo trên điện thoại (chiều rộng ~360–390px) và chơi 1 vòng chơi đơn: bấm phát nhạc, chạm ô tìm bài để mở bàn phím ảo, chọn gợi ý và gửi đáp án. | Bố cục không tràn ngang, nút dễ chạm, danh sách gợi ý bài hát và nút **`Đoán`** không bị bàn phím ảo che khuất hoàn toàn; âm thanh phát ổn định trên Safari iOS và Chrome Android. | | |
| 3 | Trên máy tính, điều khiển trọn vẹn 1 vòng chơi đơn **chỉ bằng bàn phím** (`Tab`, `Shift+Tab`, gõ tên bài, `ArrowDown`/`ArrowUp`, `Enter`). | Mọi nút chính (`Vào trận`, `Nghe lại`, `Nghe thêm`, ô gợi ý, `Đoán`, `Vòng tiếp theo`) nhận tiêu điểm (focus) rõ ràng và thao tác được hoàn toàn không cần chuột (`NFR-13`). | | |
| 4 | *(Kiểm PWA — Android Chrome và Desktop Chrome/Edge)* Bấm biểu tượng **`Cài đặt ứng dụng`** trên thanh địa chỉ hoặc menu trình duyệt **`Thêm vào màn hình chính`**, sau đó mở Meloo từ biểu tượng đã cài. | Cài đặt thành công không báo lỗi; ứng dụng mở ở cửa sổ độc lập (standalone) có đúng tên **`Meloo`** và biểu tượng thương hiệu. | | |
| 5 | Khi đã cài/tải xong trang, tắt Wi-Fi và dữ liệu di động (chế độ ngoại tuyến), rồi điều hướng sang một đường dẫn mới (ví dụ `/solo` hoặc tải lại). | Hiển thị trang ngoại tuyến lịch sự (`/offline.html`) đúng ngôn ngữ người dùng đang chọn kèm hướng dẫn kết nối lại, không trắng màn hình; không phát lậu được audio hay dữ liệu vòng chơi khi mất mạng. | | |

---

#### UAT-10 · Phân hệ Quản trị (Admin): Dashboard KPI, kho nhạc, bộ đề, người dùng, kiểm duyệt & nhật ký
- **Ánh xạ:** `UC-26`, `UC-27`, `UC-28`, `UC-29`, `UC-30`, `UC-31`, `UC-32` · `FR-05`, `FR-16`, `FR-17` · `BR-09`, `BR-17`, `BR-27`, `BR-28`
- **Tiền điều kiện:** Có 1 tài khoản `ADMIN` (email trong `meloo.admin.emails`), 1 tài khoản `USER` thường (không phải admin) và 1 tài khoản phụ dùng để kiểm khóa/mở khóa.
- **Dữ liệu & thiết bị thử:** Máy tính; 1 từ khóa tìm bài mới trên Deezer, 1 từ cấm thử nghiệm tạm thời (nhớ xóa sau khi kiểm).

| Bước | Thao tác người dùng | Kết quả mong đợi kiểm chứng được | Đạt / Không đạt | Ghi chú |
|---|---|---|---|---|
| 1 | Dùng tài khoản `USER` thường (hoặc Khách) truy cập trực tiếp `/admin`. | Bị từ chối truy cập (chặn quyền), không hiển thị số liệu hay công cụ quản trị (`BR-28`). | | |
| 2 | Đăng nhập tài khoản `ADMIN`, mở **`Tổng quan`** (`/admin`). | Hiển thị đầy đủ các chỉ số KPI hôm nay (tài khoản đăng ký, khách hôm nay, trận hôm nay, phòng đang mở, báo cáo chờ xử lý, bài đang bật) và biểu đồ phân tích theo ngày phản ánh các trận vừa chơi. | | |
| 3 | Mở **`Kho nhạc`** (`/admin/catalog`): lọc bài theo thể loại/trạng thái; thử **`Nhập bài`** từ Deezer; chọn **`Tắt`** 1 bài hát thử nghiệm (sau đó bật lại). | Nhập bài báo rõ số bài nhập thành công / bỏ qua (không có preview hoặc trùng); bài đã tắt không còn xuất hiện trong ô tìm kiếm gợi ý hay vòng chơi mới (`BR-27`). | | |
| 4 | Mở **`Bộ đề`** (`/admin/playlists`): thử tạo/sửa 1 bộ đề chỉ có 4 bài đang bật, sau đó thêm đủ ≥ 5 bài và lưu. | Hệ thống từ chối khi dưới 5 bài đang bật (`BR-09`), lưu thành công khi đủ ≥ 5 bài và bộ đề mới xuất hiện ở màn chọn chơi đơn/tạo phòng. | | |
| 5 | Mở **`Kiểm duyệt`** (`/admin/moderation`): (a) tab **`Từ cấm`**: thêm 1 từ cấm tạm, kiểm chứng chặn được ở chat/biệt danh rồi xóa từ đó; (b) tab **`Lịch thử thách`**: thử sửa ngày hôm nay (phải bị khóa), sau đó lên lịch 1 bài cho ngày tương lai; (c) tab **`Báo cáo chat`**: xử lý/bỏ qua báo cáo nếu có dữ liệu. | Các thay đổi từ cấm có hiệu lực ngay lập tức; ngày hôm nay/quá khứ bị khóa theo giờ Việt Nam; ngày tương lai lưu thành công; báo cáo chuyển trạng thái `Đã xử lý` hoặc `Đã bỏ qua`. | | |
| 6 | Mở **`Người dùng`** (`/admin/users`): tìm tài khoản phụ, bấm **`Khóa tài khoản`** (kiểm tra bắt buộc nhập lý do). Dùng tài khoản phụ thử đăng nhập/tạo phòng. Sau đó mở khóa lại. | Không cho khóa nếu bỏ trống lý do (và không tự khóa được chính mình). Khi đang bị khóa, tài khoản phụ không đăng nhập, không tạo/vào phòng được (`BR-28`). Mở khóa xong hoạt động lại bình thường. | | |
| 7 | Mở **`Nhật ký`** (`/admin/audit`), lọc theo thời gian hôm nay. | Mọi thao tác quản trị vừa làm (tắt/bật bài, lưu bộ đề, thêm/xóa từ cấm, lên lịch thử thách, khóa kèm lý do, mở khóa) đều được ghi nhận đầy đủ, chỉ đọc, đúng người thực hiện và thời điểm (`BR-28`). | | |

---

## 3. Bảng tổng hợp kết quả UAT (≥ 10 người tham gia)

> **Trạng thái:** **Chờ thực hiện UAT thực tế.** Chỉ lưu mã ẩn danh (`U01`..`U10+`), **tuyệt đối không ghi tên thật, email hoặc liên kết mạng xã hội** của người tham gia vào tài liệu này.

### 3.1 Thông tin đợt chạy UAT

| Thông tin | Giá trị thực tế (Thái điền sau UAT) |
|---|---|
| Thời gian thực hiện | `[CẦN SỐ LIỆU: ngày bắt đầu – ngày kết thúc]` |
| Môi trường & URL kiểm thử | `[CẦN SỐ LIỆU: URL production Vercel + API EC2]` |
| Phiên bản mã nguồn (commit/release) | `[CẦN SỐ LIỆU: mã commit trên main khi chạy UAT]` |
| Trạng thái cờ tính năng khi chạy | Facebook Login: `[Bật / Tắt]` · Tự xóa tài khoản (`MEL-114`): `[Đã deploy / Chưa]` · Báo cáo chat: `[Đã mở / Chưa]` |
| Người điều phối | Trần Văn Thái (Product Owner) |
| Tổng số người tham gia hợp lệ | `[CẦN SỐ LIỆU]` (mục tiêu ≥ 10 người) |

### 3.2 Ma trận kết quả theo từng người tham gia

*(Quy ước điền ô: `✓` = Đạt · `✗` = Không đạt, kèm mã lỗi ở Mục 6 · `—` = Không phân công kịch bản này cho người này · `N/A` = Tính năng chưa bật theo điều kiện.)*

| Mã | Nhóm người dùng | Thiết bị / Hệ điều hành / Trình duyệt | UAT-01 | UAT-02 | UAT-03 | UAT-04 | UAT-05 | UAT-06 | UAT-07 | UAT-08 | UAT-09 | UAT-10 | Tỉ lệ đạt cá nhân |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `U01` | `[CẦN SỐ LIỆU]` | `[CẦN SỐ LIỆU]` | | | | | | | | | | | |
| `U02` | `[CẦN SỐ LIỆU]` | `[CẦN SỐ LIỆU]` | | | | | | | | | | | |
| `U03` | `[CẦN SỐ LIỆU]` | `[CẦN SỐ LIỆU]` | | | | | | | | | | | |
| `U04` | `[CẦN SỐ LIỆU]` | `[CẦN SỐ LIỆU]` | | | | | | | | | | | |
| `U05` | `[CẦN SỐ LIỆU]` | `[CẦN SỐ LIỆU]` | | | | | | | | | | | |
| `U06` | `[CẦN SỐ LIỆU]` | `[CẦN SỐ LIỆU]` | | | | | | | | | | | |
| `U07` | `[CẦN SỐ LIỆU]` | `[CẦN SỐ LIỆU]` | | | | | | | | | | | |
| `U08` | `[CẦN SỐ LIỆU]` | `[CẦN SỐ LIỆU]` | | | | | | | | | | | |
| `U09` | `[CẦN SỐ LIỆU]` | `[CẦN SỐ LIỆU]` | | | | | | | | | | | |
| `U10` | `[CẦN SỐ LIỆU]` | `[CẦN SỐ LIỆU]` | | | | | | | | | | | |
| **Tổng hợp** | **n = `[CẦN SỐ LIỆU]`** | **Đạt / Tổng lượt kiểm** | `/ ` | `/ ` | `/ ` | `/ ` | `/ ` | `/ ` | `/ ` | `/ ` | `/ ` | `/ ` | **`[CẦN SỐ LIỆU]%`** |

*(Ghi chú: Nếu có từ 11 người trở lên, thêm dòng `U11`, `U12`… ngay trên dòng **Tổng hợp**.)*

---

## 4. Quy trình và bảng đo NFR-10 (Người mới vào chơi ≤ 30 giây)

> **Yêu cầu gốc (`docs/srs/01-srs.md`, NFR-10):** *"Từ lúc mở web đến khi nghe đoạn nhạc đầu tiên ≤ 30 giây, không cần đăng ký — kiểm chứng với ≥ 5 người dùng mới trong đợt beta."*
> **Trạng thái:** **Chờ thực hiện đo thực tế.**

### 4.1 Quy trình bấm giờ chuẩn
1. **Tiêu chuẩn chọn người đo (`N01`..`N05+`):** Người **chưa từng mở Meloo**, chưa từng xem demo hay ảnh chụp giao diện trước đó.
2. **Điều kiện thiết bị & trình duyệt:** Dùng thiết bị cá nhân thật của người thử (ưu tiên phối hợp cả điện thoại 4G/Wi-Fi và máy tính), mở tab trình duyệt mới sạch cookie của Meloo, đã bật loa/tai nghe ở mức nghe được.
3. **Câu lệnh giao việc duy nhất (không gợi ý thêm):** *"Bạn hãy mở đường link này và vào chơi thử một ván đoán nhạc càng nhanh càng tốt, không cần đăng ký tài khoản."*
4. **Quy tắc bấm giờ:**
   - **Mốc bắt đầu (`T0`):** Ngay khi người thử nhấn mở đường link trang chủ Meloo (`/`).
   - **Mốc kết thúc (`T1`):** Ngay khi âm thanh của đoạn preview **2 giây đầu tiên** vang lên từ loa/tai nghe.
   - **Thời gian đo:** `ΔT = T1 − T0` (làm tròn đến 0,1 giây).
5. **Quy tắc chống sai lệch:** Người điều phối **tuyệt đối không chỉ tay, không nhắc tên nút, không giải thích trước**. Chỉ ghi chú lại mọi điểm ngập ngừng (ví dụ: không biết bấm nút nào, trình duyệt chặn autoplay phải bấm `Chạm để nghe`, đặt biệt danh lỗi độ dài…) để cải thiện UX.

### 4.2 Bảng ghi kết quả đo NFR-10 (chờ điền)

| Mã người mới | Liên kết mã UAT | Mạng (Wi-Fi / 4G / 5G) | Thiết bị & Trình duyệt | Thời gian đo `ΔT` (giây) | Kết quả (≤ 30s) | Ghi chú thao tác / điểm ngập ngừng |
|---|---|---|---|---|---|---|
| `N01` | `U__` | `[CẦN SỐ LIỆU]` | `[CẦN SỐ LIỆU]` | | | |
| `N02` | `U__` | `[CẦN SỐ LIỆU]` | `[CẦN SỐ LIỆU]` | | | |
| `N03` | `U__` | `[CẦN SỐ LIỆU]` | `[CẦN SỐ LIỆU]` | | | |
| `N04` | `U__` | `[CẦN SỐ LIỆU]` | `[CẦN SỐ LIỆU]` | | | |
| `N05` | `U__` | `[CẦN SỐ LIỆU]` | `[CẦN SỐ LIỆU]` | | | |

### 4.3 Tổng hợp chỉ số NFR-10

| Chỉ số thống kê | Giá trị thực tế | Ngưỡng mục tiêu | Kết luận |
|---|---|---|---|
| Số mẫu hợp lệ (`n`) | `[CẦN SỐ LIỆU]` | ≥ 5 người mới | Chờ thực hiện |
| Trung vị (**Median**) | `[CẦN SỐ LIỆU]` giây | ≤ 30,0 giây | Chờ thực hiện |
| Trung bình (**Mean**) | `[CẦN SỐ LIỆU]` giây | ≤ 30,0 giây | Chờ thực hiện |
| Lớn nhất (**Max**) | `[CẦN SỐ LIỆU]` giây | ≤ 30,0 giây (lý tưởng) | Chờ thực hiện |
| Tỉ lệ đạt cá nhân (≤ 30 giây) | `[CẦN SỐ LIỆU]` (`x/n`) | ≥ 80% (tối ưu 100%) | Chờ thực hiện |

---

## 5. Biểu mẫu và bảng khảo sát hài lòng (CSAT & NPS)

> **Trạng thái:** **Chờ thực hiện khảo sát thực tế.** Nguồn form gốc (Google Form): `[CẦN SỐ LIỆU: URL form và mốc đóng form]`.

### 5.1 Bộ câu hỏi khảo sát chuẩn (gửi ngay sau khi người thử xong UAT)

**Phần A — Đánh giá hài lòng (CSAT, thang điểm 1–5):**
*(1 = Rất không hài lòng · 2 = Không hài lòng · 3 = Bình thường · 4 = Hài lòng · 5 = Rất hài lòng)*
- **CSAT-1 (Tổng thể — chỉ số KPI chính):** *Nhìn chung, bạn hài lòng đến mức nào với trải nghiệm chơi Meloo?*
- **CSAT-2 (Dễ bắt đầu):** *Việc mở web, vào chơi hoặc vào phòng từ link mời dễ đến mức nào?*
- **CSAT-3 (Luật chơi & Kho nhạc):** *Bạn hài lòng đến mức nào với cơ chế nghe mở dần 5 mức (2s → 30s) và chất lượng kho nhạc (nhạc Việt & quốc tế)?*
- **CSAT-4 (Độ mượt & Giao diện):** *Tốc độ phát nhạc, ô tìm bài không dấu và độ ổn định khi chơi cùng bạn bè có làm bạn hài lòng không?*

**Phần B — Mức độ sẵn sàng giới thiệu (NPS, thang điểm 0–10):**
- **NPS-1:** *Trên thang từ 0 (chắc chắn không) đến 10 (chắc chắn có), khả năng bạn giới thiệu Meloo cho bạn bè cùng chơi là bao nhiêu?*
- **NPS-2 (Lý do ngắn):** *Vì sao bạn chọn mức điểm trên?* *(Câu trả lời ngắn)*

**Phần C — Góp ý tự do:**
- **OPEN-1:** *Điểm nào bạn thích nhất khi chơi Meloo?*
- **OPEN-2:** *Bước nào khiến bạn khó hiểu, chậm hoặc gặp lỗi? Nếu cần sửa 1 thứ đầu tiên, bạn muốn sửa gì?*

### 5.2 Công thức tính và ngưỡng mục tiêu
- **CSAT (điểm trung bình thang 1–5):** `CSAT = (Tổng điểm CSAT-1 của n người) / n`. **Ngưỡng mục tiêu KPI (`01-problem.md`):** **≥ 4,0 / 5,0**. *(Có thể báo cáo thêm tỉ lệ hài lòng Top-2-Box = % chọn 4 hoặc 5.)*
- **NPS (Net Promoter Score, khoảng −100 đến +100):**
  - **Promoter (Người ủng hộ):** điểm `9` hoặc `10`.
  - **Passive (Trung lập):** điểm `7` hoặc `8`.
  - **Detractor (Không ủng hộ):** điểm từ `0` đến `6`.
  - **Công thức:** `NPS = (%Promoter − %Detractor)`. *(Ngưỡng tham chiếu tốt cho bản beta đồ án: `NPS > 0`, mục tiêu phấn đấu `≥ +30`.)*

### 5.3 Bảng ghi nhận phản hồi chi tiết (chờ điền)

| Mã | CSAT-1 (Tổng thể) | CSAT-2 (Vào chơi) | CSAT-3 (Luật & Nhạc) | CSAT-4 (Mượt & UI) | NPS (0–10) | Nhóm NPS | Lý do & Góp ý chính (tóm tắt) |
|---|---|---|---|---|---|---|---|
| `U01` | | | | | | | |
| `U02` | | | | | | | |
| `U03` | | | | | | | |
| `U04` | | | | | | | |
| `U05` | | | | | | | |
| `U06` | | | | | | | |
| `U07` | | | | | | | |
| `U08` | | | | | | | |
| `U09` | | | | | | | |
| `U10` | | | | | | | |

### 5.4 Bảng tổng hợp kết quả CSAT & NPS

| Chỉ số | Phân bổ số lượt | Giá trị thực tế | Mục tiêu | Trạng thái |
|---|---|---|---|---|
| **CSAT-1 (Tổng thể — KPI)** | 1★: `_` · 2★: `_` · 3★: `_` · 4★: `_` · 5★: `_` | `[CẦN SỐ LIỆU] / 5,0` | **≥ 4,0 / 5,0** | Chờ thực hiện |
| **CSAT-2 (Dễ bắt đầu)** | 1★: `_` · 2★: `_` · 3★: `_` · 4★: `_` · 5★: `_` | `[CẦN SỐ LIỆU] / 5,0` | ≥ 4,0 / 5,0 | Chờ thực hiện |
| **CSAT-3 (Luật & Kho nhạc)** | 1★: `_` · 2★: `_` · 3★: `_` · 4★: `_` · 5★: `_` | `[CẦN SỐ LIỆU] / 5,0` | ≥ 4,0 / 5,0 | Chờ thực hiện |
| **CSAT-4 (Độ mượt & UI)** | 1★: `_` · 2★: `_` · 3★: `_` · 4★: `_` · 5★: `_` | `[CẦN SỐ LIỆU] / 5,0` | ≥ 4,0 / 5,0 | Chờ thực hiện |
| **NPS** | Promoter (9–10): `_` (`_%`) · Passive (7–8): `_` (`_%`) · Detractor (0–6): `_` (`_%`) | `[CẦN SỐ LIỆU]` | > 0 (phấn đấu ≥ +30) | Chờ thực hiện |

---

## 6. Mẫu ghi nhận lỗi phát hiện (Bug Log) & ánh xạ Jira

> **Trạng thái:** **Chờ ghi nhận từ buổi UAT thực tế.** Mọi lỗi tái hiện được trong buổi UAT sẽ được Product Owner tạo thành ticket Bug trên Jira (thuộc phạm vi xử lý của `BUG-00` / `MEL-97`, áp dụng quy tắc viết test tái hiện lỗi trước khi sửa trong `meloo-testing`).

### 6.1 Tiêu chí phân loại mức độ lỗi

| Mức độ | Định nghĩa | Yêu cầu xử lý |
|---|---|---|
| **Critical** | Sập hệ thống, mất dữ liệu, lộ đáp án trước khi kết thúc vòng (`NFR-07`), rò rỉ bảo mật, hoặc chặn hoàn toàn luồng chơi chính không có đường vòng. | **Chặn bàn giao** — bắt buộc sửa ngay trước khi đóng UAT. |
| **High** | Chức năng Must hoạt động sai luật nghiệp vụ (sai điểm/combo/rank, không phát được nhạc trên trình duyệt chính, không vào được phòng bằng link, lỗi chặn chat sai). | **Ưu tiên cao** — sửa ở `MEL-97` trước khi hoàn tất báo cáo cuối kỳ. |
| **Medium** | Lỗi có cách thao tác vòng, lỗi hiển thị trên một kích thước màn hình cụ thể, thông báo lỗi khó hiểu, hoặc lỗi chức năng Should không làm hỏng trận. | Đưa vào backlog `MEL-97`, sửa theo mức độ tác động. |
| **Low** | Lỗi thẩm mỹ nhỏ, căn lề, chính tả nhẹ, hoặc đề xuất cải thiện trải nghiệm không sai đặc tả. | Ghi nhận; sửa nếu chi phí thấp hoặc đưa vào Phase 2. |

### 6.2 Danh sách lỗi phát hiện trong UAT (trống, chờ điền)

| Mã tạm | Mức độ | Kịch bản UAT | Thiết bị / Trình duyệt | Tóm tắt lỗi & Bước tái hiện | Thực tế vs Mong đợi | Bằng chứng (không chứa secret) | Trạng thái & Mã Jira |
|---|---|---|---|---|---|---|---|
| `UAT-BUG-01` | `Critical / High / Medium / Low` | `UAT-__` | `[CẦN SỐ LIỆU]` | `[Chờ thực hiện UAT thực tế]` | **Thực tế:** … <br>**Mong đợi:** … | `[Link ảnh/video đã che thông tin nhạy cảm]` | `Chờ tạo` · `MEL-___` |

### 6.3 Khung mẫu tạo ticket Bug trên Jira (copy-paste cho `MEL-97`)

```markdown
**Tiêu đề gợi ý:** [UAT] <Phân hệ>: <Mô tả ngắn lỗi>
**Issue Type:** Bug · **Labels:** bug, qa, s6, <be | fe | infra> · **Liên kết:** MEL-94 (QA-04), MEL-97 (BUG-00)
**Mức độ (Severity):** <Critical | High | Medium | Low>
**Kịch bản UAT liên quan:** <UAT-xx> · **Quy tắc / Yêu cầu vi phạm:** <BR-xx / FR-xx / NFR-xx>

### Môi trường tái hiện
- URL & Commit production: <URL> @ <commit>
- Thiết bị / Hệ điều hành / Trình duyệt: <VD: iPhone 14 / iOS 18 / Safari>
- Vai trò người dùng: <Khách / Đã đăng nhập / Chủ phòng / Admin>

### Các bước tái hiện
1. ...
2. ...
3. ...

### Kết quả thực tế
...

### Kết quả mong đợi
...

### Bằng chứng
- Ảnh chụp / video màn hình (đã che email, cookie, token audio): <link>
- Thời điểm xảy ra (giờ Việt Nam) để tra log backend: <HH:mm dd/MM/yyyy>
```

---

## 7. Hướng dẫn ngắn cho Thái tổ chức buổi UAT

### 7.1 Checklist chuẩn bị trước buổi UAT (30 phút trước giờ chạy)
1. **Kiểm tra hệ thống production:** Xác nhận frontend Vercel và backend EC2 + RDS đang khỏe (`/actuator/health` trả `UP`), chứng chỉ HTTPS/WSS hoạt động bình thường, ghi lại mã commit đang triển khai vào Mục 3.1.
2. **Kiểm tra dữ liệu nguồn:**
   - Kho nhạc Deezer có đủ ít nhất **30–50 bài đang bật** (đủ đa dạng V-pop, US-UK, K-pop) và các bộ đề chuẩn đều có ≥ 5 bài đang bật.
   - Bài **Thử thách ngày** hôm nay đã sẵn sàng trên `/daily`.
   - Danh sách **Từ cấm** (`/admin/moderation`) có ít nhất 1 từ cấm mẫu (ví dụ một từ vô hại giả lập hoặc từ tục chuẩn) để test `UAT-01` và `UAT-06`.
3. **Chuẩn bị tài khoản thử:**
   - 1 tài khoản `ADMIN` cho `UAT-10`.
   - 1 tài khoản phụ dùng cho bước kiểm khóa/mở khóa (và kiểm xóa tài khoản nếu `MEL-114` đã deploy).
   - Xác nhận cấu hình Google OAuth (và trạng thái cờ `VITE_FEATURE_FACEBOOK`) trên production.
4. **Chuẩn bị biểu mẫu & công cụ ghi nhận:** Tạo Google Form chứa đúng bộ câu hỏi ở Mục 5.1 (không bắt buộc thu email cá nhân, chỉ thu mã ẩn danh `U01`..`U10+` hoặc quy đổi sang mã ẩn danh trước khi đưa vào repo); chuẩn bị đồng hồ bấm giờ trên điện thoại cho NFR-10.

### 7.2 Nguyên tắc điều phối trong buổi UAT
- **Phân nhóm gọn trong 45–60 phút:**
  - *Nhóm đo NFR-10 (≥ 5 người hoàn toàn mới):* làm `UAT-01` trước tiên theo đúng quy trình 5 bước ở Mục 4.1 (**không gợi ý, không chỉ nút**).
  - *Phiên chơi đơn & cá nhân (15 phút):* mỗi người làm `UAT-02`, `UAT-03`, `UAT-04`, `UAT-08`, `UAT-09` trên điện thoại/máy tính của mình.
  - *Phiên chơi nhóm (20 phút):* ghép 3–4 người làm `UAT-05` + `UAT-06`, sau đó 2–3 tài khoản đã đăng nhập làm `UAT-07`.
  - *Phiên quản trị (10 phút):* Thái dùng tài khoản `ADMIN` chạy trọn vẹn `UAT-10`.
  - *Khảo sát (5 phút cuối):* mọi người điền Google Form CSAT & NPS ngay khi cảm nhận còn mới.
- **Bảo vệ dữ liệu & riêng tư:** Không chụp hoặc lưu vào repo ảnh có chứa email thật, cookie phiên, đường dẫn token audio (`/api/v1/audio/...`), hoặc thông tin cá nhân của người test.

### 7.3 Cách chốt số liệu và cập nhật file sau UAT
1. Xuất kết quả Google Form, quy đổi toàn bộ người tham gia thành mã `U01`..`U10+` và `N01`..`N05+`.
2. Cập nhật trực tiếp vào `docs/test/04-uat.md`:
   - Đổi dòng trạng thái đầu trang từ *"Chờ thực hiện UAT thực tế"* sang *"Đã hoàn tất UAT ngày `<dd/MM/yyyy>`"*.
   - Điền đầy đủ Mục 3 (bảng kết quả), Mục 4 (số liệu đo NFR-10 kèm Median/Mean/Max), Mục 5 (CSAT/NPS kèm cách tính kiểm tra lại được) và Mục 6 (Bug Log kèm mã Jira `MEL-...`).
3. Tạo ticket Bug trên Jira cho mọi lỗi tái hiện được (đặc biệt `Critical`/`High`) để xử lý ở `MEL-97`, sau đó dẫn số liệu UAT đã chốt vào Báo cáo kiểm thử tổng hợp (`docs/test/02-test-report.md`, ticket `MEL-99`).

---

## 8. Câu hỏi bảo vệ

1. **Làm sao đảm bảo phép đo NFR-10 (≤ 30 giây vào nghe đoạn nhạc đầu tiên) khách quan và không bị thiên vị?**
   Đo trên ít nhất 5 người **chưa từng dùng hoặc xem trước Meloo**, dùng trình duyệt sạch cookie trên thiết bị và mạng thật, chỉ giao một câu hướng dẫn chung và **tuyệt đối không chỉ nút hay gợi ý**. Báo cáo ghi đủ từng mẫu (mạng, thiết bị, giây) kèm trung vị (`Median`) và giá trị lớn nhất (`Max`) thay vì chỉ lấy một lần chạy nhanh nhất.
2. **Vì sao trong UAT có cả kiểm thử thủ công lẫn các hạng mục đã có E2E tự động (Playwright)?**
   E2E tự động chạy với `FakeMusicProvider` trên môi trường giả lập để bắt lỗi hồi quy nhanh trong CI, nhưng không thay thế được người dùng thật trên mạng di động thật, âm thanh Deezer thật, chính sách autoplay của Safari iOS, bàn phím ảo trên màn hình 360px, hay thao tác cài đặt PWA thực tế. UAT kiểm chứng chính khoảng trống đó và đo cảm nhận hài lòng (CSAT/NPS).
3. **Vì sao UAT không có kịch bản Voice Chat và không kiểm Xếp hạng Chơi đơn?**
   Voice chat (`FR-12`, `UC-23`, `BR-18`, `BR-19`) đã được Product Owner loại khỏi phạm vi ngày 14/11/2026 để tập trung ổn định chat chữ và lõi game. Luật xếp hạng chốt ngày 01/11/2026 (`MEL-149/151/152`) quy định chơi đơn chỉ là chế độ luyện tập và chỉ ghép trận nhanh (2–5 người đã đăng nhập) mới tính điểm rank, nên bộ UAT phản ánh đúng phạm vi sản phẩm thực tế.
4. **Nếu trong UAT phát hiện lỗi `High` hoặc `Critical` sát hạn nộp thì xử lý thế nào?**
   Mọi lỗi tái hiện được đều ghi vào Bug Log (Mục 6) và tạo ticket Jira liên kết `BUG-00` (`MEL-97`). Lỗi `Critical` bắt buộc sửa và kiểm lại trước khi chốt báo cáo; lỗi `High` ưu tiên sửa kèm test tái hiện lỗi trước khi sửa; các lỗi `Medium`/`Low` chưa kịp xử lý được liệt kê minh bạch trong phần tồn đọng của `DOC-06` (`docs/test/02-test-report.md`) kèm lý do chấp nhận.

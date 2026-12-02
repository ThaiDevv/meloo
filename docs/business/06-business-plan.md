# BIZ-08 · Kế hoạch khởi nghiệp dựa trên sản phẩm Meloo

> Ticket: MEL-95 · Trạng thái: **Thái đã chốt các giả định và mức giá theo đề xuất (02/12/2026); còn chờ số liệu khảo sát và beta thật** · Tác giả: Claude · Reviewer: Antigravity
>
> Chuẩn đầu ra: CLO2 (lập kế hoạch khởi nghiệp dựa trên sản phẩm)
> Kế thừa: `docs/business/01-problem.md` (BIZ-02), `02-competitors.md` (BIZ-04/09), `03-survey.md` (BIZ-05), `04-beta-feedback.md` (BIZ-06); `docs/architecture/adr/ADR-003-music-provider.md`, `ADR-006-ha-tang.md`; `docs/legal/music-preview-licensing.md` (LEG-02); `docs/srs/01-srs.md`; `docs/process/01-project-plan.md`; `docs/runbooks/aws-setup.md`; `infra/`.

## 0. Cách đọc tài liệu và quy ước nhãn

**Tình trạng bằng chứng (đã đối chiếu ngày 02/12/2026).** Đây là điều quan trọng nhất của tài liệu này:

| Nguồn | Tình trạng thực tế trong repo | Cách tài liệu này dùng |
|---|---|---|
| `03-survey.md` (khảo sát, K1–K12) | Mới có khung phân tích và ngưỡng H1–H4. **Mọi ô số liệu còn `[CẦN SỐ LIỆU]`**, chưa có bản xuất Google Form. | Chỉ trích ngưỡng đã chốt trước. Không có tỷ lệ khảo sát nào để dẫn; mọi ô cần nó được giữ trống có nhãn. |
| `04-beta-feedback.md` (beta kín) | Toàn bộ số liệu, người tham gia, lỗi, góp ý đều có nhãn `MÔ PHỎNG` và cảnh báo "không phải bằng chứng người dùng thật". | **Không dùng** làm bằng chứng. Chỉ dẫn cấu trúc form F1–F5 và quy tắc thu thập. |
| Beta công khai (BIZ-07) | Chưa có số liệu trong repo. | Ô `[CHỜ ĐIỀN SỐ LIỆU BETA CÔNG KHAI]` để Thái điền từ dashboard admin. |
| Số liệu có nguồn thật | Bảng đối thủ và giá (`02-competitors.md`); thị trường (`01-problem.md` [S1]–[S3]); đo tải local (`docs/test/03-load-test.md`); bảng giá hạ tầng (mục 5.2). | Dẫn đúng nguồn, ghi ngày. |

**Nhãn:**
- `[Thái chốt 02/12/2026]`: mức giá hoặc giả định Thái (PO) đã chốt theo đề xuất trong tài liệu. Chốt là quyết định lập kế hoạch, không phải số liệu đã kiểm chứng; mọi giả định vẫn ghi "Giả định ước tính" và phải đối chiếu lại khi có số liệu thật.
- `[CHỜ ĐIỀN SỐ LIỆU BETA CÔNG KHAI]`: KPI beta công khai lấy từ dashboard admin (BE-ADM-01, MEL-71), do Thái điền.
- `[CẦN SỐ LIỆU: …]`: số liệu chưa có ở nơi khác trong repo (theo quy ước `meloo-docs`).

**Quy ước tiền tệ.** Giả định ước tính — tỷ giá 1 USD = 26.000 đ (không có nguồn trong repo) `[Thái chốt 02/12/2026]`.

**Phạm vi thương mại.** Meloo hiện là đồ án học thuật phi thương mại, miễn phí. Kế hoạch này mô tả **giai đoạn sau v1.0.0** và mọi nguồn thu chỉ bắt đầu sau khi vượt cổng cấp phép nhạc (mục 6.1).

---

## 1. Tóm tắt điều hành

- **Sản phẩm:** web game đoán tên bài hát, vào bằng link, phòng 2–5 người realtime, nghe mở dần 2 → 5 → 10 → 20 → 30 giây, đoán sớm thì điểm cao (1.000 → 200) (BR-01, BR-02; `01-problem.md` mục 6).
- **Khách hàng:** nhóm bạn trẻ người Việt (chính), fan âm nhạc (thử thách ngày), người tổ chức (lớp học, team building, streamer — hướng thu phí, H4).
- **Mô hình thu:** Freemium cho người chơi, gói Host cho người tổ chức (B2B), bài hát tài trợ (nghệ sĩ, nhãn đĩa). Quảng cáo nhẹ là nguồn phụ (P2-02).
- **Kết luận thận trọng (mục 5):** theo mô hình giả định, chi phí cố định khi hết free tier khoảng **1,30 triệu đ/tháng** (≈ 50 USD). Chỉ bán Premium cá nhân thì điểm hòa vốn rất xa; **gói Host (B2B) và bài hát tài trợ là điều kiện** để hòa vốn thực tế.
- **Rủi ro lớn nhất (mục 7):** preview nhạc từ Deezer chỉ dùng được trong phạm vi phi thương mại và Deezer không có đường cấp phép (LEG-02). Không thu tiền thật trước khi có nguồn nhạc được cấp phép cho mục đích thương mại.
- **Việc Thái cần quyết:** các mức giá (mục 4), tỷ giá và các giả định chi phí (mục 5), nguồn nhạc thương mại (mục 7), điền số liệu khảo sát và beta công khai (mục 3).

---

## 2. Business Model Canvas

Giá trị cốt lõi và điểm khác biệt lấy nguyên từ BIZ-02 mục 6 và BIZ-04 mục 4: (1) vào chơi ngay bằng một link; (2) nhạc Việt, giao diện vi/en, tìm tên bài không dấu; (3) nghe mở dần, thưởng người thuộc bài; (4) công bằng do server quyết định.

| Khối | Nội dung cho Meloo | Nguồn / trạng thái |
|---|---|---|
| **1. Phân khúc khách hàng** | (a) Nhóm bạn sinh viên 18–26 tuổi chơi phòng riêng; (b) fan âm nhạc chơi thử thách ngày; (c) người tổ chức: lớp trưởng, giáo viên, HR, streamer; (d) nghệ sĩ, nhãn đĩa muốn quảng bá bài hát (Phase 2). | Personas P1–P3, `01-problem.md` mục 5. Quy mô từng phân khúc: `[CẦN SỐ LIỆU]`. |
| **2. Đề xuất giá trị** | Một link là chơi, không cài app, không bắt buộc tài khoản (BR-11, BR-20); nhạc Việt và tiếng Việt; luật nghe mở dần; thi đấu công bằng, chat chữ có chặn lộ đáp án (BR-16). | `01-problem.md` mục 6; `02-competitors.md` mục 4. Chưa có bằng chứng người dùng thật cho sức hút — xem mục 3.3. |
| **3. Kênh** | Link mời trong nhóm chat (Messenger, Zalo, Discord); nút chia sẻ kết quả thử thách ngày (BR-25); cộng đồng sinh viên và nhóm nghe nhạc trên Facebook; trường học, CLB (kênh B2B); PWA cài lên màn hình chính. | Kênh phát khảo sát: `03-survey.md` mục 1.2. PWA: MEL-90 đã merge. Hiệu quả từng kênh `[CHỜ ĐIỀN SỐ LIỆU BETA CÔNG KHAI]`. |
| **4. Quan hệ khách hàng** | Tự phục vụ hoàn toàn; vòng lặp xã hội (rủ bạn, bảng xếp hạng, huy hiệu BR-26); hỗ trợ qua kênh cộng đồng; B2B có hỗ trợ trực tiếp. | Thiết kế sản phẩm (SRS FR-13…FR-15). |
| **5. Dòng doanh thu** | Premium cá nhân; gói Host (lớp học, team building, streamer); bài hát tài trợ; quảng cáo nhẹ giữa các trận (phụ). Chi tiết và mức giá đề xuất ở mục 4. | Phase 2: MEL-105, 106, 107, 108. Mức giá `[Thái chốt 02/12/2026]`. |
| **6. Nguồn lực chính** | Mã nguồn Meloo (backend Spring Boot, frontend React); nguồn preview nhạc có giấy phép; hạ tầng EC2 + RDS + Vercel; kho bộ đề tuyển chọn; dữ liệu người chơi (tuân thủ `privacy-and-terms.md`). | ADR-003, ADR-006. |
| **7. Hoạt động chính** | Phát triển và vận hành sản phẩm; tuyển chọn bộ đề nhạc Việt; kiểm duyệt chat và kho nhạc (admin: MEL-89); xin cấp phép nhạc; bán hàng B2B và tài trợ. | Dashboard và kiểm duyệt đã có (MEL-71, MEL-89). |
| **8. Đối tác chính** | Nhà cung cấp preview nhạc (Deezer hiện tại; Jamendo dự phòng — LEG-02); nghệ sĩ độc lập Việt Nam (P2-04); trường học, CLB, doanh nghiệp (Host); nhãn đĩa (tài trợ); Vercel, AWS, Cloudflare. | LEG-02 mục 5–6; ADR-003. Đối tác chưa ký kết: `[CẦN SỐ LIỆU]`. |
| **9. Cơ cấu chi phí** | Cố định: EC2, RDS, EBS, IPv4 công khai, Vercel Pro, tên miền; biến đổi: băng thông audio qua proxy, phí cổng thanh toán; ngoài mô hình: cấp phép nhạc thương mại, pháp lý, nhân sự. Số cụ thể ở mục 5. | Mục 5; `docs/runbooks/aws-setup.md`. |

---

## 3. Khách hàng mục tiêu, kênh tiếp cận và bằng chứng

### 3.1. Ba nhóm khách hàng và giả thuyết kiểm chứng

| Nhóm | Giả thuyết (BIZ-02) | Ngưỡng xác nhận đã chốt 19/10/2026 | Kết quả thực tế |
|---|---|---|---|
| Nhóm bạn sinh viên (P1) | H1: thiếu hoạt động online ngắn, rào cản là cài app/đăng ký | ≥ 50% chơi cùng bạn từ 1 lần/tháng (K1) **và** ≥ 40% chọn rào cản ở K3 | `[CẦN SỐ LIỆU: tỷ lệ K1, K3 — xuất Google Form theo 03-survey.md mục 3.2, 3.4]` |
| Nhóm bạn sinh viên, fan nhạc (P1, P2) | H2: muốn nhạc Việt, giao diện tiếng Việt | ≥ 60% chọn V-pop (K5) **và** ≥ 40% trong nhóm từng chơi chọn "ít nhạc Việt/không có tiếng Việt" (K6) | `[CẦN SỐ LIỆU: tỷ lệ K5, K6]` |
| Fan nhạc (P2) | H3: thích thử thách ngày, khoe kết quả | ≥ 30% chơi mini-game hằng ngày (K7) **và** ≥ 40% từng chia sẻ kết quả (K8) | `[CẦN SỐ LIỆU: tỷ lệ K7, K8]` |
| Người tổ chức (P3) | H4: cần hoạt động khởi động 10 phút | ≥ 20% từng làm người tổ chức (K9) **và** ≥ 50% trong nhóm đó quan tâm (K10) | `[CẦN SỐ LIỆU: tỷ lệ K9, K10]` |

Nguồn ngưỡng: `01-problem.md` mục 4 và `03-survey.md` mục 2. Ngưỡng không đổi sau khi có số liệu. Mẫu mục tiêu N ≥ 50 phản hồi hợp lệ, lấy mẫu thuận tiện nên chỉ có giá trị định hướng (`03-survey.md` mục 1.3).

**Ý nghĩa với kế hoạch này:** nếu H4 không đạt ngưỡng thì gói Host (mục 4.2) phải hạ xuống thành giả thuyết cần thử thêm, không được trình bày như nguồn thu chắc chắn. Nếu H1/H2 không đạt thì giữ sản phẩm nhưng đổi thông điệp và bộ đề mặc định (`01-problem.md` mục 4).

### 3.2. Bằng chứng thứ cấp về thị trường (có nguồn)

Các số liệu sau lấy từ `01-problem.md` mục 2. Đây là số liệu thứ cấp, không phải khảo sát của Meloo; `01-problem.md` đã ghi chú việc cần làm là tìm báo cáo gốc của Decision Lab và Q&Me.

| Số liệu | Giá trị | Nguồn |
|---|---|---|
| Người Việt nghe nhạc mỗi ngày | 75% | Q&Me qua Việt Báo 11/03/2026 [S1] |
| Nghe nhạc trên điện thoại | 93% | Q&Me qua Việt Báo [S1] |
| Nền tảng nghe nhạc (Decision Lab, quý 4/2025) | YouTube 74%, Zing MP3 45%, TikTok 32%, Spotify 27% | Việt Báo [S1] |
| Lượt truy cập Heardle tháng 3/2022 | khoảng 69 triệu | dot.la [S3] |
| Đối thủ đóng cửa | Heardle đóng 05/05/2023 sau khi Spotify mua | 9to5Mac [S2], dot.la [S3] |

Các số liệu này chứng minh nhu cầu nghe nhạc và sức hút của thể loại, **không** chứng minh người Việt sẵn sàng trả tiền cho game đoán nhạc.

### 3.3. Bằng chứng từ người dùng thật của Meloo

| Nội dung | Trạng thái | Nơi điền |
|---|---|---|
| Khảo sát nhu cầu (N ≥ 50) | **Chưa có số liệu** trong repo | `[CẦN SỐ LIỆU: bản xuất Google Form ngày 08/11/2026 vào 03-survey.md]` |
| Beta kín 10–15 người (BIZ-06) | **Chưa có bằng chứng thật**: bản hiện tại là mô phỏng, đã tự ghi "không dùng để kết luận KPI" | `[CẦN SỐ LIỆU: kết quả form F1–F5 thật vào 04-beta-feedback.md]` |
| Beta công khai (BIZ-07) | **Chưa có** | Bảng KPI bên dưới |

Bảng KPI beta công khai (mục tiêu lấy từ `01-problem.md` mục 7; định nghĩa "người chơi quay lại" giữ nguyên ở đó):

| Chỉ số | Mục tiêu | Đo vào | Kết quả thực tế |
|---|---|---|---|
| Phản hồi khảo sát nhu cầu | ≥ 50 | 08/11/2026 | `[CHỜ ĐIỀN SỐ LIỆU BETA CÔNG KHAI]` |
| Tài khoản đăng ký | ≥ 30 | 29/11/2026 | `[CHỜ ĐIỀN SỐ LIỆU BETA CÔNG KHAI]` |
| Trận đã chơi | ≥ 100 | 29/11/2026 | `[CHỜ ĐIỀN SỐ LIỆU BETA CÔNG KHAI]` |
| Người chơi quay lại ≥ 2 ngày khác nhau | ≥ 30% | 29/11/2026 | `[CHỜ ĐIỀN SỐ LIỆU BETA CÔNG KHAI]` |
| Điểm hài lòng (CSAT, thang 1–5) | ≥ 4,0 | 29/11/2026 | `[CHỜ ĐIỀN SỐ LIỆU BETA CÔNG KHAI]` |
| Tỷ lệ vào phòng bằng link mời mà chơi hết trận (H1) | Không đặt ngưỡng trong BIZ-02 | Beta | `[CHỜ ĐIỀN SỐ LIỆU BETA CÔNG KHAI]` |

### 3.4. Kênh tiếp cận

| Kênh | Mục đích | Chỉ số theo dõi | Nguồn / trạng thái |
|---|---|---|---|
| Link mời trong nhóm chat | Chuyển đổi nhóm bạn thành phòng chơi | Số người trung bình mỗi phòng riêng; tỷ lệ chơi hết trận | Chỉ số đã định nghĩa ở `01-problem.md` mục 4 (H1). Giá trị `[CHỜ ĐIỀN SỐ LIỆU BETA CÔNG KHAI]` |
| Chia sẻ kết quả thử thách ngày | Vòng lặp lan truyền | Số lượt bấm "Chia sẻ" | `01-problem.md` mục 4 (H3). Giá trị `[CHỜ ĐIỀN SỐ LIỆU BETA CÔNG KHAI]` |
| Nhóm học tập, hội nhóm nghe nhạc | Thu hút người dùng đầu tiên | Số người đến từ mỗi kênh | Kênh đã dùng cho khảo sát: `03-survey.md` mục 1.2 |
| Trường học, CLB, doanh nghiệp | Bán gói Host | Số lớp/đơn vị dùng thử | Phase 2 (MEL-107). `[CẦN SỐ LIỆU]` |

Giả định ước tính — chi phí thu hút khách hàng (CAC) bằng 0 trong giai đoạn đầu vì tăng trưởng dựa vào chia sẻ tự nhiên; không có số liệu hỗ trợ `[Thái chốt 02/12/2026]`.

---

## 4. Nguồn doanh thu và kiểm chứng mức giá

### 4.1. Dữ liệu giá đối thủ (từ `02-competitors.md` mục 3, ngày truy cập 19/10/2026)

| Sản phẩm | Giá công bố | Ghi chú |
|---|---|---|
| Kahoot! | Gói Go miễn phí (tối đa 10 người/phiên); Kahoot!+ Gold 12,99 USD/tháng khi trả theo năm (156 USD/năm, giá khuyến mãi) hoặc 24,99 USD/tháng [9] | Giá có khuyến mãi tới 25/10/2026 |
| SongPop | Miễn phí kèm mua trong app; SongPop Plus 9,99 USD (App Store Mỹ) [5] | Không ghi chu kỳ thanh toán trong nguồn |
| SongTrivia | Miễn phí; có Premium tháng/năm nhưng trang không ghi giá [1][12] | — |
| musci.io | Miễn phí, không cần tài khoản [8] | — |
| Spotify Music Quiz | Chỉ cho tài khoản Spotify Premium [10] | Việt Nam chưa nằm trong danh sách ban đầu |

**Nhận xét có thể kiểm chứng:** nhóm có giá công bố rõ nhất (Kahoot!, SongPop) đều thu bằng USD và cao hơn nhiều mức sinh viên Việt Nam; game đoán nhạc web trực tiếp cạnh tranh (SongTrivia, musci.io) cho chơi miễn phí. Vì vậy Meloo giữ lõi chơi miễn phí và chỉ thu ở tính năng tăng thêm (mục 4.2).

### 4.2. Mô hình doanh thu đề xuất

Mọi mức giá dưới đây là **Giả định ước tính — `[Thái chốt 02/12/2026]`**. Chúng chưa được kiểm chứng bằng số liệu K11 (khảo sát chưa có số liệu, mục 3.3).

| Nguồn thu | Đối tượng | Nội dung gói | Giá đề xuất | Cơ sở và đối chiếu |
|---|---|---|---|---|
| **Freemium (miễn phí)** | Mọi người chơi | Toàn bộ lõi chơi: phòng 2–5 người, thử thách ngày, xếp hạng, bộ đề tuyển chọn | 0 đ | Phòng 2–5 người nằm gọn trong mức miễn phí, như bài học "bản miễn phí phải đủ cho một nhóm bạn" ở `02-competitors.md` mục 6. |
| **Premium cá nhân** (P2-01, MEL-105) | Fan âm nhạc, nhóm bạn | Phòng tới 10 người (ý tưởng ở `02-competitors.md` mục 6), tùy biến giao diện/avatar, thống kê cá nhân | **29.000 đ/tháng** hoặc 249.000 đ/năm | Mức 29.000 đ lấy từ ví dụ "~29.000 đ/tháng" ở `03-survey.md` mục 6 (câu 2) và bậc "19.000–29.000 đ" ở K11 — đây là bậc đưa vào biểu mẫu, **chưa phải kết quả khảo sát**. Quy đổi 29.000 đ ≈ 1,12 USD, thấp hơn rõ so với Kahoot!+ Gold (12,99–24,99 USD/tháng) và SongPop Plus (9,99 USD). Giá năm 249.000 đ là giả định giảm khoảng 28% so với 12 × 29.000 = 348.000 đ. |
| **Gói Host** (P2-03, MEL-107) | Giáo viên, lớp trưởng, HR, streamer | Chế độ Host chiếu màn hình lớn, phòng trên 5 người, bộ đề theo chủ đề, bộ đề tự tạo | **149.000 đ/tháng** (gói theo đơn vị/lớp) | Giả định: bằng khoảng 44% Kahoot!+ Gold khi trả theo năm (149.000/26.000 ≈ 5,73 USD so với 12,99 USD) và khoảng 23% mức 24,99 USD/tháng. Điều kiện: H4 đạt ngưỡng (mục 3.1). |
| **Bài hát tài trợ** (P2-04, MEL-108) | Nghệ sĩ, nhãn đĩa | Bài mới được đưa vào bộ đề nổi bật, hiện attribution và link nghe đầy đủ sau mỗi vòng (BR-29) | **2.000.000 đ/chiến dịch** (thời lượng cố định) | Giả định thuần túy, không có đối chiếu trong repo `[Thái chốt 02/12/2026]`. Cần số liệu lượt nghe thực tế từ beta trước khi báo giá. |
| **Quảng cáo nhẹ** (P2-02, MEL-106) | Thương hiệu | Quảng cáo giữa các trận, không chen vào vòng chơi | Chưa đặt giá; bỏ khỏi mô hình hòa vốn | Cần kiểm tra điều khoản nguồn nhạc: Jamendo yêu cầu xin phép lại khi có quảng cáo hoặc thu phí (LEG-02 mục 5.1). |

**Phí cổng thanh toán.** Giả định ước tính — 3% doanh thu `[Thái chốt 02/12/2026]` (không có nguồn trong repo; Thái cần đối chiếu biểu phí của cổng thanh toán đã chọn). Thanh toán tiền thật hiện nằm ngoài phạm vi môn học (`01-project-plan.md`, mục Won't Have); mô hình Premium chỉ được giả lập cho đề án kinh doanh.

### 4.3. Kiểm chứng mức giá bằng số liệu sẵn sàng chi trả (WTP)

K11 chia mức giá thành bốn bậc: 0 đ; 19.000–29.000 đ; 49.000–69.000 đ; trên 99.000 đ (`03-survey.md` mục 3.9). Khảo sát **chưa có số liệu**, nên chưa thể kết luận về giá. Quy tắc quyết định đặt trước để tránh chỉnh theo số liệu:

| Điều kiện (đề xuất `[Thái chốt 02/12/2026]`) | Quyết định |
|---|---|
| Tỷ lệ chọn từ bậc 19.000 đ trở lên (không phải bậc 0 đ) dưới 10% | Giảm kỳ vọng Premium; tăng trọng số gói Host và tài trợ |
| 10% đến dưới 25% | Giữ giá Premium 29.000 đ như đề xuất |
| Từ 25% trở lên và bậc 49.000–69.000 đ vượt bậc 19.000–29.000 đ | Cân nhắc nâng giá Premium lên bậc 49.000 đ |

Số liệu K11: `[CẦN SỐ LIỆU: phân bố bậc giá K11 từ Google Form]`. Số liệu sẵn sàng chi trả của nhóm người tổ chức (K9, K10 → gói Host): `[CẦN SỐ LIỆU]`.

---

## 5. Chi phí vận hành khi hết free tier và điểm hòa vốn

### 5.1. Hạ tầng thực tế trên `main`

Theo `infra/README.md`, ADR-006 và `docs/runbooks/aws-setup.md`:

| Thành phần | Cấu hình |
|---|---|
| Backend | Docker Compose trên 1 EC2 `t3.micro` (2 vCPU, 1 GB RAM), Caddy làm reverse proxy và HTTPS, swap 2 GB |
| Cơ sở dữ liệu | RDS PostgreSQL 17, `db.t4g.micro` hoặc `db.t3.micro`, 20 GB, vùng `ap-southeast-1` (Singapore) |
| Lưu trữ máy chủ | EBS gp3 25 GB |
| Frontend | Vercel (production từ `main`, preview mỗi PR) |
| DNS | Cloudflare (gói Free) |
| Giám sát | Sentry (gói Developer miễn phí) và UptimeRobot (`infra/monitoring/README.md`) |
| Tên miền | `meloo.id.vn` (API ở `api.meloo.id.vn`, theo `infra/monitoring/README.md`) |
| Nhạc | Preview Deezer qua proxy trên backend; **không có TURN/WebRTC** vì voice chat đã hủy ngày 14/11/2026 (PR #116, `01-srs.md` FR-12) |

Năng lực đã cam kết: 20 phòng × 5 người đồng thời trên 1 EC2 (NFR-03). Kết quả đo ngày 02/12/2026 chỉ có trên máy local (đạt 20 phòng, 0 lỗi); **cột EC2 còn "Chưa đo"** (`docs/test/03-load-test.md`). Vì vậy mọi tính toán dưới đây giả định 1 EC2 là đủ cho khoảng 100 người chơi đồng thời, chưa được đo thực tế `[Thái chốt 02/12/2026]`.

### 5.2. Chi phí cố định hằng tháng khi hết free tier

Chi phí 0 đ hiện nay dựa vào AWS Free Tier 12 tháng đầu (`aws-setup.md` mục 2) và Vercel Hobby (giả định hiện dùng gói Hobby, repo chưa ghi rõ `[Thái chốt 02/12/2026]`). Khi hết free tier **và** khi bắt đầu thu tiền, các khoản sau phát sinh:

| # | Khoản | Cách tính | USD/tháng | Nguồn và ngày | Trạng thái |
|---|---|---|---|---|---|
| 1 | EC2 `t3.micro` | 0,0132 USD/giờ × 730 giờ | 9,64 | Giá on-demand Singapore từ tổng hợp bên thứ ba [DoiT](https://www.doit.com/compute/spot/ap-southeast-1/t3.micro), [aws-pricing.com](https://aws-pricing.com/t3.micro.html), tra 02/12/2026; trang chính thức của AWS không hiện giá riêng cho Singapore | Giả định ước tính — kiểm lại bằng AWS Pricing Calculator `[Thái chốt 02/12/2026]` |
| 2 | RDS `db.t4g.micro` (PostgreSQL) | 0,016 USD/giờ × 730 giờ | 11,68 | Bảng tổng hợp [Aiven](https://aiven.io/tools/instances/db.t4g.micro) và [Bytebase](https://www.bytebase.com/dbcost/rds/instance/db.t4g.micro/), tra 02/12/2026; không nêu rõ vùng, có thể khác giá Singapore | Giả định ước tính `[Thái chốt 02/12/2026]` |
| 3 | Lưu trữ RDS 20 GB | 20 GB × 0,12 USD/GB-tháng | 2,40 | Không có bảng giá chính thức trong kết quả tra cứu; một người dùng AWS re:Post nêu khoảng 0,09 USD cho gp3 ở Singapore ([re:Post](https://www.repost.aws/questions/QUEy6VZlhBRDSG0f5ppIpasw/charged-for-aws-free-tier-when-using-rds-and-s3)) | Giả định ước tính (làm tròn thận trọng lên) `[Thái chốt 02/12/2026]` |
| 4 | EBS gp3 25 GB | 25 GB × 0,10 USD/GB-tháng | 2,50 | Không có nguồn chính thức trong tra cứu | Giả định ước tính `[Thái chốt 02/12/2026]` |
| 5 | IPv4 công khai (Elastic IP) | 0,005 USD/giờ × 730 giờ | 3,65 | Mức 0,005 USD/giờ lấy từ `aws-setup.md` mục 2 (ghi cho trường hợp IP không dùng). Runbook ghi "miễn phí khi instance chạy"; nếu AWS đang tính phí mọi IPv4 công khai thì dòng này phát sinh. Chưa đối chiếu được với bảng giá AWS | Giả định thận trọng: có tính phí `[Thái chốt 02/12/2026]` |
| 6 | Vercel Pro | 20 USD/tháng (1 ghế triển khai) | 20,00 | [Vercel Pricing](https://vercel.com/pricing), [Pro plan docs](https://vercel.com/docs/plans/pro-plan), tra 02/12/2026: Hobby giới hạn dùng cá nhân phi thương mại; Pro 20 USD/tháng kèm 20 USD credit sử dụng | Bắt buộc khi thu tiền (Hobby chỉ cho phi thương mại) |
| 7 | Tên miền `meloo.id.vn` | Phí duy trì 50.000 đ/năm ÷ 12 ≈ 4.167 đ/tháng ≈ 0,16 USD | 0,16 | Phí duy trì id.vn 50.000 đ/năm theo Thông tư 10/2025/TT-BTC (tổng hợp ở [Thư viện Pháp luật](https://thuvienphapluat.vn/hoi-dap-phap-luat/tu-0352025-phi-duy-tri-su-dung-ten-mien-quoc-gia-vn-cao-nhat-la-40-trieu-dongnam-138045902.html)); có chính sách miễn giảm theo đối tượng, chưa xác nhận hiệu lực mới nhất | Giả định ước tính `[Thái chốt 02/12/2026]`; kiểm lại VNNIC |
| 8 | Cloudflare DNS, Sentry, UptimeRobot, Caddy/Let's Encrypt | Gói miễn phí | 0,00 | `aws-setup.md` mục 2; `infra/monitoring/README.md` | Giả định vẫn nằm trong gói miễn phí ở quy mô này `[Thái chốt 02/12/2026]` |
| | **Tổng cố định (F)** | 9,64 + 11,68 + 2,40 + 2,50 + 3,65 + 20,00 + 0,16 | **50,03** | | ≈ **1.301.000 đ/tháng** (tỷ giá 26.000 đ/USD) |

**Chưa nằm trong F** (không có số liệu trong repo, nên không được bịa):
- Cấp phép nhạc thương mại: `[CẦN SỐ LIỆU: báo giá cấp phép từ nhà cung cấp hoặc nhãn đĩa]`. Deezer không có đường cấp phép (LEG-02 mục 3.4).
- Chi phí pháp lý, thành lập hộ kinh doanh/công ty, thuế, kế toán: `[CẦN SỐ LIỆU]`.
- Nhân sự, marketing: giả định 0 vì Thái tự làm trong giai đoạn đầu `[Thái chốt 02/12/2026]`.
- Chi phí khi vượt ngưỡng 1 EC2 (Redis, nhiều instance — P2-06): `[CẦN SỐ LIỆU]`, xem mục 5.5.

### 5.3. Chi phí biến đổi

**Băng thông audio.** Backend phải proxy audio (ADR-003, "Chi phí"). Số byte ước lượng trong ADR-003: một người nghe đủ năm mức, nếu mỗi mức phát lại từ giây 0, nhận 67 giây ≈ 1,07 MB ở 128 kbps (Deezer). Đây là trường hợp thận trọng nhất.

- Một người trong một trận 10 vòng: 10 × 1,07 MB = **10,7 MB**.
- Giả định ước tính — mỗi người dùng hoạt động tháng (MAU) chơi **8 trận/tháng** `[Thái chốt 02/12/2026]` → 85,6 MB ≈ 0,0836 GB.
- Giả định ước tính — giá truyền dữ liệu ra 0,12 USD/GB `[Thái chốt 02/12/2026]` (không có nguồn trong repo; cần kiểm tra bảng giá AWS và phần miễn phí hằng tháng).
- Chi phí biến đổi băng thông mỗi MAU: 0,0836 × 0,12 × 26.000 ≈ **261 đ/MAU/tháng**.

**Phí cổng thanh toán:** 3% doanh thu (giả định ở mục 4.2).

**Không có** chi phí TURN/WebRTC: voice chat đã hủy.

### 5.4. Công thức và bảng kịch bản hòa vốn

**Ký hiệu**
- F = chi phí cố định hằng tháng = **1.301.000 đ** (làm tròn từ mục 5.2).
- v = chi phí biến đổi băng thông mỗi MAU = **261 đ** (làm tròn từ 260,83 đ; các bảng dưới tính với giá trị chưa làm tròn, nên có thể lệch khoảng 1% nếu tính lại bằng 261).
- f = phí cổng thanh toán = **3%**.
- c = tỷ lệ MAU trả tiền Premium; P = 29.000 đ (giá Premium/tháng).
- h = số gói Host trên mỗi 10.000 MAU; H = 149.000 đ (giá Host/tháng).

**Doanh thu ròng trên mỗi MAU** = (c × P + h/10.000 × H) × (1 − f) − v

**Điểm hòa vốn (MAU)** = F ÷ doanh thu ròng trên mỗi MAU

**Gói Host đứng riêng:** số gói Host cần để bù F = F ÷ (H × (1 − f)) = 1.301.000 ÷ (149.000 × 0,97) ≈ **9,0 → 10 gói Host**.

**Premium đứng riêng** (c lần lượt 1%, 3%, 5%):

| c (Giả định ước tính) | Doanh thu ròng/MAU (đ) | Hòa vốn (MAU) |
|---|---|---|
| 1% (thận trọng) | 20,5 | ≈ 63.500 |
| 3% (cơ sở) | 583,1 | ≈ 2.230 |
| 5% (lạc quan) | 1.145,7 | ≈ 1.140 |

**Kịch bản kết hợp Premium + Host** (tài trợ và quảng cáo không tính vào bảng, xem ghi chú dưới):

| Kịch bản | c | h (gói Host/10.000 MAU) | Doanh thu ròng/MAU (đ) | Hòa vốn (MAU) |
|---|---|---|---|---|
| Thận trọng | 1% | 2 | 49,4 | ≈ 26.300 |
| Cơ sở | 3% | 5 | 655,4 | ≈ 1.990 |
| Lạc quan | 5% | 10 | 1.290,2 | ≈ 1.010 |

Tất cả giá trị c và h là **Giả định ước tính — `[Thái chốt 02/12/2026]`**, chưa có số liệu nào từ khảo sát hoặc beta hỗ trợ (mục 3.3). Mục đích bảng là cho thấy độ nhạy: kết quả thay đổi theo bậc 20–60 lần chỉ vì tỷ lệ chuyển đổi.

**Bài hát tài trợ:** một chiến dịch 2.000.000 đ × (1 − 3%) = 1.940.000 đ ròng, **lớn hơn cả F (1.301.000 đ)**. Nghĩa là một chiến dịch tài trợ mỗi tháng đã đủ bù chi phí hạ tầng ở mô hình này; nhưng đó chỉ đúng nếu bán được và nếu có nguồn nhạc cho phép (mục 7).

**Độ nhạy theo chi phí ngoài F.** Mỗi 1.000.000 đ/tháng chi phí cấp phép, pháp lý hay kế toán thêm vào làm F tăng lên 2.301.000 đ và điểm hòa vốn của từng dòng trên tăng khoảng 77% (2.301.000 ÷ 1.301.000 ≈ 1,77). Vì cấp phép nhạc thương mại là khoản chưa có báo giá, **điểm hòa vốn thật có thể cao hơn các bảng trên**.

### 5.5. Giới hạn của mô hình

1. **Năng lực hạ tầng.** NFR-03 chỉ cam kết 20 phòng × 5 người (100 người đồng thời) trên 1 EC2 (`01-srs.md`), chưa đo trên EC2 (mục 5.1). Giả định ước tính — tỷ lệ người chơi đồng thời trên MAU là 3% `[Thái chốt 02/12/2026]` (không có nguồn) thì 1 EC2 đỡ được khoảng 3.300 MAU. Kịch bản thận trọng (≈ 26.300 MAU) và Premium 1% (≈ 63.500 MAU) **vượt xa năng lực đó**; cần Redis và nhiều instance (P2-06, MEL-110) với chi phí chưa ước lượng, nên các điểm hòa vốn thận trọng ở trên là cận dưới.
2. Một instance là điểm lỗi duy nhất (ADR-006).
3. Chưa kể thuế, lạm phát giá USD/VND, và biến động bảng giá nhà cung cấp.
4. Chi phí của kịch bản chỉ áp dụng sau khi hết 12 tháng free tier AWS; trước đó hạ tầng ≈ 0 đ nhưng Vercel Hobby không dùng được cho mục đích thương mại.

---

## 6. Lộ trình 6–12 tháng sau v1.0.0

Mốc gốc: v1.0.0 nộp cùng đồ án ngày 02/12/2026 (`01-project-plan.md`, Sprint S6). T0 = ngày phát hành v1.0.0. Mọi mốc thời gian dưới đây là **đề xuất**, `[Thái chốt 02/12/2026]`.

### 6.1. Cổng bắt buộc: nguồn nhạc cho mục đích thương mại

Trước khi thu tiền hoặc chạy quảng cáo phải có nguồn nhạc cho phép dùng thương mại (mục 7.1). Vì vậy cổng này nằm đầu lộ trình và quyết định mọi mốc doanh thu.

### 6.2. Gắn nhóm tính năng Phase 2 (Epic MEL-14)

| Mã | Ticket Jira | Tính năng | Vai trò trong kế hoạch | Phụ thuộc chính |
|---|---|---|---|---|
| P2-04 | MEL-108 | Bài hát tài trợ cho nghệ sĩ, nhãn đĩa | Nguồn thu B2B; cũng là hướng nguồn nhạc rõ pháp lý (nhạc indie Việt, LEG-02 mục 5.2) | Cổng cấp phép (6.1) |
| P2-03 | MEL-107 | Chế độ Host/Event cho lớp học, team building, streamer | Nguồn thu B2B chính (gói Host) | H4 đạt ngưỡng |
| P2-01 | MEL-105 | Gói Premium | Nguồn thu cá nhân | Cổng cấp phép; cổng thanh toán |
| P2-06 | MEL-110 | Mở rộng ngang: Redis + STOMP broker relay | Mở khóa quy mô vượt 20 phòng × 5 người (NFR-03, ADR-007) | Khi đo EC2 chạm ngưỡng |
| P2-05 | MEL-109 | Google Play (TWA), sau đó app di động | Tăng kênh phân phối (PWA đã có ở MEL-90) | Sản phẩm ổn định |
| P2-02 | MEL-106 | Quảng cáo nhẹ giữa các trận | Nguồn thu phụ | Cổng cấp phép; trải nghiệm không bị phá |
| P2-07 | MEL-111 | Chế độ chơi mới: đội, sinh tồn, giải đấu | Giữ chân người chơi, mở rộng giá trị Premium/Host | Sau P2-06 nếu tải tăng |

Voice chat (E08, MEL-8, MEL-80..83) **không** nằm trong lộ trình vì đã hủy ngày 14/11/2026.

### 6.3. Mốc theo thời gian

| Giai đoạn | Sản phẩm | Tăng trưởng | Doanh thu | Điều kiện sang giai đoạn sau |
|---|---|---|---|---|
| **T0 → T+3 tháng** | Phát hành v1.0.0; sửa lỗi theo beta; đo tải trên EC2 (QA-03, MEL-93); chuẩn bị hồ sơ cấp phép nhạc | Điền số liệu khảo sát và beta công khai; xác định kênh có hiệu quả | 0 đ (vẫn phi thương mại) | Có số liệu H1–H4 thật; có quyết định nguồn nhạc thương mại |
| **T+3 → T+6 tháng** | P2-04 (tài trợ), P2-03 (Host) bản đầu; nếu cần P2-06 | Thử gói Host với một số lớp/đơn vị; đàm phán một chiến dịch tài trợ thử nghiệm | Bắt đầu thu nhỏ lẻ nếu cổng cấp phép đã vượt; mục tiêu doanh thu `[Thái chốt 02/12/2026]` | Có ít nhất một khách trả tiền thật và nguồn nhạc hợp pháp |
| **T+6 → T+12 tháng** | P2-01 (Premium), P2-05 (TWA), P2-02 (nếu phù hợp), P2-07 | Mở rộng sang kênh trường học/doanh nghiệp; PWA/Google Play | Hướng tới hòa vốn theo mô hình mục 5.4 | Doanh thu ròng ≥ F (1.301.000 đ/tháng) |

### 6.4. Bảng KPI theo dõi sau v1.0.0

| KPI | Định nghĩa / nguồn đo | Mục tiêu | Giá trị hiện có |
|---|---|---|---|
| MAU | Số người chơi duy nhất trong tháng (dashboard admin, định nghĩa "người chơi" ở `01-problem.md` mục 7) | `[Thái chốt 02/12/2026]` | `[CHỜ ĐIỀN SỐ LIỆU BETA CÔNG KHAI]` |
| Người chơi quay lại ≥ 2 ngày | Định nghĩa `01-problem.md` mục 7 | ≥ 30% (mục tiêu beta, giữ làm sàn) | `[CHỜ ĐIỀN SỐ LIỆU BETA CÔNG KHAI]` |
| Trận hoàn tất mỗi tuần | Dashboard admin | `[Thái chốt 02/12/2026]` | `[CHỜ ĐIỀN SỐ LIỆU BETA CÔNG KHAI]` |
| Tỷ lệ chuyển đổi Premium (c) | Người trả tiền ÷ MAU | Theo kịch bản mục 5.4 (1% / 3% / 5%) | Chưa có (chưa thu phí) |
| Số gói Host đang trả tiền | Hóa đơn | ≥ 10 gói để bù F (mục 5.4) | Chưa có |
| Số chiến dịch tài trợ | Hợp đồng | ≥ 1/tháng (đủ bù F ở giả định 2.000.000 đ) | Chưa có |
| CSAT | Form sau beta, thang 1–5 | ≥ 4,0 | `[CHỜ ĐIỀN SỐ LIỆU BETA CÔNG KHAI]` |
| Chi phí hạ tầng thực tế | Hóa đơn AWS, Vercel | So với F = 1.301.000 đ/tháng | Chưa có (đang trong free tier) |
| Uptime | UptimeRobot, mục tiêu NFR-14 | ≥ 99% | Theo `infra/monitoring/README.md`, chưa kiểm production |

### 6.5. Bằng chứng beta — tách rõ đã có và đang chờ

| Loại | Đã có (thật) | Đang chờ |
|---|---|---|
| Phân tích đối thủ, bảng giá | Có, có nguồn và ngày (`02-competitors.md`) | — |
| Số liệu thị trường thứ cấp | Có (mục 3.2) | Báo cáo gốc Decision Lab, Q&Me |
| Đo tải trên máy local | Có (02/12/2026, đạt 20 phòng × 5 người) | Đo trên EC2 |
| Khảo sát nhu cầu | **Không có số liệu** | `[CẦN SỐ LIỆU]` toàn bộ K1–K12 |
| Beta kín | **Không có bằng chứng thật** (chỉ mô phỏng) | `[CẦN SỐ LIỆU]` form F1–F5, 1–2 trận quan sát |
| Beta công khai | **Không có** | `[CHỜ ĐIỀN SỐ LIỆU BETA CÔNG KHAI]` |

---

## 7. Rủi ro kinh doanh và pháp lý

### 7.1. Bản quyền preview nhạc khi thương mại hóa

Tóm tắt lại LEG-02 (`docs/legal/music-preview-licensing.md`) và ADR-003; tài liệu này không đưa ra kết luận pháp lý mới.

| Giai đoạn | Tình trạng nguồn nhạc | Điều kiện / rủi ro |
|---|---|---|
| **Học thuật, dev/test, bảo vệ đồ án** | Dùng Deezer; Thái quyết định ngày 28/10/2026 và tự chấp nhận rủi ro | Deezer không xác nhận cách dùng; có thể chặn truy cập bất kỳ lúc nào (LEG-02 mục 6) |
| **Beta kín và beta công khai (phi thương mại)** | Vẫn dùng Deezer theo quyết định ngoại lệ của Thái | Trái với kết luận "Chưa được phép" của LEG-02; Deezer: "should not treat the current terms as approval for the proposed public beta". Phải giữ phi thương mại: không quảng cáo, không thu phí (LEG-02 mục 6, điều kiện tối thiểu) |
| **Khi thu tiền thật (Premium, Host, quảng cáo, tài trợ)** | **Chưa có nguồn hợp lệ** | Điều khoản Deezer giới hạn ở phi thương mại và dùng riêng trong phạm vi gia đình (ADR-003, LEG-02 mục 2.1); Deezer không nhận ứng dụng API mới và không có mốc mở lại; Jamendo chỉ miễn phí cho phi thương mại, dùng thương mại phải xin phép (`licensing@jamendo.com`); Apple/iTunes cấm dùng preview cho giá trị giải trí độc lập (NO-GO) |

**Hệ quả cho kế hoạch:** mọi nguồn doanh thu ở mục 4 chỉ được kích hoạt sau khi có một trong các lựa chọn: (a) hợp đồng cấp phép thương mại với nhà cung cấp hoặc nhãn đĩa; (b) chuyển sang nhạc có giấy phép thương mại rõ ràng (nhạc indie Việt Nam qua P2-04, nhạc CC0/CC-BY tự host — LEG-02 mục 5.2). Chi phí của lựa chọn đó chưa có số liệu `[CẦN SỐ LIỆU]`, là ẩn số lớn nhất của mô hình hòa vốn (mục 5.4).

**Đánh đổi sản phẩm:** Jamendo và nhạc indie không có bài hit của các hãng đĩa; trải nghiệm đổi từ "đoán bài quen thuộc" sang bộ đề theo thể loại hoặc tâm trạng (LEG-02 mục 5.1.3). Điều này có thể làm yếu giá trị cốt lõi "nhạc người Việt thật sự nghe".

### 7.2. Bảng rủi ro chính

| # | Rủi ro | Mức độ | Biện pháp |
|---|---|---|---|
| R1 | Deezer chặn truy cập hoặc yêu cầu dừng, game mất nguồn nhạc | Cao | Cách tắt nhanh nguồn Deezer; `FakeMusicProvider`; Jamendo là nguồn thay thế sau khi xác minh (LEG-02 mục 5–6) |
| R2 | Thu tiền khi chưa có giấy phép nhạc thương mại | Rất cao | Cổng 6.1: không thu trước khi có nguồn hợp pháp |
| R3 | Đối thủ lớn vào thị trường: Spotify mở rộng Music Quiz (`02-competitors.md` mục 5) | Trung bình | Giữ khác biệt phòng nhóm, luật mở dần, nhạc Việt |
| R4 | Khác biệt dễ bị chép (`02-competitors.md` mục 6) | Trung bình | Gộp cả ba khác biệt cho người dùng Việt; cần số liệu chứng minh nhóm này có thật |
| R5 | Nhu cầu chưa được kiểm chứng: khảo sát và beta chưa có số liệu thật | Cao | Điền số liệu thật trước khi chốt giá và tiếp thị (mục 3.3) |
| R6 | Mô hình hòa vốn nhạy với tỷ lệ chuyển đổi (khác 20–60 lần giữa các kịch bản) | Cao | Đo c thật bằng thử nghiệm giá; ưu tiên B2B và tài trợ |
| R7 | Một instance là điểm lỗi duy nhất, chưa đo tải trên EC2 (ADR-006, `03-load-test.md`) | Trung bình | Đo QA-03 trên EC2; P2-06 khi vượt ngưỡng |
| R8 | Heardle bài học: thử thách ngày giữ chân nhưng không đủ làm sản phẩm (`02-competitors.md` mục 6) | Trung bình | Lõi là phòng chơi nhóm, thử thách ngày chỉ là phần phụ |
| R9 | Quyền riêng tư và điều khoản dịch vụ khi thu dữ liệu và thanh toán | Trung bình | `docs/legal/privacy-and-terms.md`; rà lại khi có thanh toán thật |
| R10 | Chi phí hạ tầng tăng sau free tier, tỷ giá, đổi bảng giá | Thấp–trung bình | AWS Budgets 1 USD (`infra/aws/setup-budget.sh`); kiểm lại bảng giá hằng quý |

---

## 8. Quyết định đã chốt và việc còn lại của Thái

| # | Việc | Nơi | Trạng thái |
|---|---|---|---|
| 1 | Giá: Premium 29.000 đ/tháng (249.000 đ/năm), Host 149.000 đ/tháng, tài trợ 2.000.000 đ/chiến dịch | Mục 4.2 | Đã chốt theo đề xuất |
| 2 | Tỷ giá 26.000 đ/USD, phí cổng thanh toán 3%, 8 trận/MAU/tháng, giá băng thông 0,12 USD/GB | Mục 5 | Đã chốt theo đề xuất |
| 3 | Xác nhận giá EC2, RDS, EBS, IPv4 bằng AWS Pricing Calculator (vùng `ap-southeast-1`) | Mục 5.2 | Còn việc: Thái kiểm lại |
| 4 | Chốt tỷ lệ chuyển đổi c, số gói Host h, tỷ lệ đồng thời 3% làm cơ sở | Mục 5.4, 5.5 | Đã chốt theo đề xuất |
| 5 | Điền số liệu khảo sát (K1–K12) và beta thật; nếu H4 không đạt thì hạ gói Host | Mục 3 | Còn việc: Thái điền |
| 6 | Điền KPI beta công khai từ dashboard admin | Mục 3.3, 6.4 | Còn việc: Thái điền |
| 7 | Hướng nguồn nhạc: giữ Deezer cho beta phi thương mại, không thu tiền trước khi có nguồn nhạc thương mại hợp pháp (Jamendo, nhạc indie Việt hoặc hợp đồng cấp phép) cho giai đoạn thu tiền | Mục 7.1 | Đã chốt theo đề xuất |
| 8 | Mốc thời gian lộ trình | Mục 6.3 | Đã chốt theo đề xuất |

---

## 9. Câu hỏi bảo vệ (CLO2)

1. **"Mô hình kinh doanh của Meloo là gì và vì sao chọn Freemium?"**
   Lõi chơi miễn phí vì các đối thủ trực tiếp (SongTrivia, musci.io) cho chơi miễn phí và người dùng mục tiêu là sinh viên (`02-competitors.md`). Doanh thu đến từ ba nguồn: Premium cá nhân, gói Host cho người tổ chức, bài hát tài trợ. Mức giá là giả định chờ kiểm chứng bằng K11 (mục 4).

2. **"Số liệu nào chứng minh có người sẵn sàng trả tiền?"**
   Chưa có. Khảo sát chưa có số liệu và beta kín mới ở dạng mô phỏng (mục 3.3). Kế hoạch đặt quy tắc quyết định giá trước khi có số liệu (mục 4.3) để kết luận không bị chỉnh theo kết quả.

3. **"Bao giờ hòa vốn?"**
   Chi phí cố định khoảng 1,30 triệu đ/tháng khi hết free tier (mục 5.2). Ở kịch bản cơ sở cần khoảng 1.990 MAU, nhưng kịch bản thận trọng cần khoảng 26.300 MAU (mục 5.4). Các điểm này chưa tính cấp phép nhạc thương mại và chưa tính chi phí mở rộng hạ tầng, nên là cận dưới.

4. **"Vì sao không thu tiền ngay?"**
   Vì nguồn nhạc hiện chỉ dùng được trong phạm vi phi thương mại và Deezer không có đường cấp phép (LEG-02). Thu tiền khi chưa có giấy phép thương mại là rủi ro pháp lý, nên cổng cấp phép nằm đầu lộ trình (mục 6.1).

5. **"Rủi ro lớn nhất là gì và nhóm xử lý thế nào?"**
   Bản quyền preview nhạc (R1, R2). Biện pháp: giữ phi thương mại ở giai đoạn học thuật và beta, có cách tắt nhanh Deezer, Jamendo và nhạc indie Việt làm hướng thay thế, và không thu tiền trước khi có nguồn hợp pháp (mục 7).

6. **"Premium cá nhân giá 29.000 đ thì có đủ sống không?"**
   Không đủ một mình nếu tỷ lệ chuyển đổi thấp: ở 1% cần khoảng 63.500 MAU (mục 5.4). Vì vậy gói Host và tài trợ là điều kiện của hòa vốn, và bản thân kế hoạch nêu rõ độ nhạy này thay vì giả định kết quả tốt.

7. **"Vì sao bỏ voice chat khỏi kế hoạch chi phí?"**
   Voice chat đã hủy ngày 14/11/2026 (`01-srs.md` FR-12; PR #116), nên không có chi phí TURN/WebRTC. Nhóm bạn vẫn có thể gọi nhau qua Discord hoặc Zalo, và Meloo có chat chữ (BR-16).

---

## 10. Nguồn

Ngày tra cứu các nguồn bên ngoài: 02/12/2026. Nguồn trong repo được dẫn bằng đường dẫn tới file.

**Trong repo:**
- `docs/business/01-problem.md` (BIZ-02): bài toán, giả thuyết H1–H4, KPI, nguồn thị trường [S1]–[S3].
- `docs/business/02-competitors.md` (BIZ-04/09): bảng đối thủ, bảng giá, nguồn [1]–[16].
- `docs/business/03-survey.md` (BIZ-05): khung phân tích, ngưỡng, câu K1–K12; số liệu chưa có.
- `docs/business/04-beta-feedback.md` (BIZ-06): form F1–F5; số liệu mô phỏng, không dùng làm bằng chứng.
- `docs/architecture/adr/ADR-003-music-provider.md`, `ADR-006-ha-tang.md`.
- `docs/legal/music-preview-licensing.md` (LEG-02).
- `docs/srs/01-srs.md` (FR-12, NFR-03, Phase 2); `docs/process/01-project-plan.md`.
- `docs/runbooks/aws-setup.md`; `docs/test/03-load-test.md`; `infra/README.md`; `infra/monitoring/README.md`; `infra/aws/setup-budget.sh`.
- Jira Epic E14 (MEL-14): MEL-105…MEL-111 (P2-01…P2-07), đọc ngày 02/12/2026.

**Bên ngoài (giá hạ tầng, tra 02/12/2026; tổng hợp bên thứ ba nên đã ghi là giả định):**
- DoiT, "AWS EC2 t3.micro pricing in ap-southeast-1": https://www.doit.com/compute/spot/ap-southeast-1/t3.micro
- aws-pricing.com, "Amazon EC2 Instance Type t3.micro": https://aws-pricing.com/t3.micro.html
- Aiven, "db.t4g.micro": https://aiven.io/tools/instances/db.t4g.micro
- Bytebase, "db.t4g.micro pricing": https://www.bytebase.com/dbcost/rds/instance/db.t4g.micro/
- AWS re:Post, "charged for aws free tier when using rds and s3": https://www.repost.aws/questions/QUEy6VZlhBRDSG0f5ppIpasw/charged-for-aws-free-tier-when-using-rds-and-s3
- Vercel, "Pricing": https://vercel.com/pricing và "Pro plan": https://vercel.com/docs/plans/pro-plan
- Thư viện Pháp luật, phí duy trì tên miền .vn từ 03/5/2025: https://thuvienphapluat.vn/hoi-dap-phap-luat/tu-0352025-phi-duy-tri-su-dung-ten-mien-quoc-gia-vn-cao-nhat-la-40-trieu-dongnam-138045902.html

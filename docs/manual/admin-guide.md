# Hướng dẫn sử dụng Meloo cho quản trị viên (Admin)

> **Tài liệu thuộc:** `MEL-100` (`DOC-07`) · **Nguồn đối chiếu:** `frontend/src/features/admin/**`, `frontend/src/locales/vi/admin.json`, `backend/src/main/java/com/meloo/admin/**`, `backend/src/main/resources/config/admin.yml`, `config/identity.yml`, và quy tắc nghiệp vụ `BR-27`, `BR-28` trong [`docs/srs/02-business-rules.md`](../srs/02-business-rules.md).

Trang quản trị Meloo dành riêng cho tài khoản có vai trò **`ADMIN`** đang ở trạng thái **`ACTIVE`**, phục vụ giám sát chỉ số vận hành, quản lý kho nhạc, bộ đề, tài khoản người chơi, kiểm duyệt nội dung và truy vết toàn bộ thao tác quản trị.

---

## 1. Phân quyền, bảo mật & cách truy cập

### 1.1 Cấp quyền quản trị viên (`ADMIN`)

Hệ thống có hai cách cấp quyền `ADMIN`:
1. **Khởi tạo ban đầu (Bootstrap):** Khai báo danh sách email quản trị viên đầu tiên trong biến môi trường `MELOO_ADMIN_EMAILS` (ánh xạ tới `meloo.admin.emails` trong `backend/src/main/resources/config/identity.yml`, phân cách bằng dấu phẩy). Trên EC2, biến này cần được chuyển tiếp bền vững qua `/opt/meloo/docker-compose.override.yml` để không bị CD ghi đè (xem [Hướng dẫn triển khai — mục 4.2](deployment-guide.md#42-cấu-hình-optmeloo--khởi-chạy-dịch-vụ-trên-ec2)).
   - **Điều kiện xác minh email:** Khi tài khoản đăng nhập bằng **Google** có email đã xác minh (`emailVerified = true` trong `OAuthAccountService`), hệ thống tự cấp vai trò `ADMIN` (`BR-28`). Đăng nhập **Facebook** hiện luôn truyền `emailVerified = false` (`OAuthLoginSupport`) nên **không** kích hoạt bootstrap `ADMIN` qua `MELOO_ADMIN_EMAILS`.
2. **Nâng quyền từ trang quản trị:** Một quản trị viên hiện có vào `/admin/users`, chọn tài khoản đã đăng ký và thực hiện **Đổi vai trò** từ **Người dùng** (`USER`) sang **Quản trị viên** (`ADMIN`).

### 1.2 Cơ chế bảo vệ hai lớp (Frontend & Backend)

- **Cách vào trang quản trị:** Thanh điều hướng trên cùng (`Header.tsx`) và menu tài khoản (`AccountMenu.tsx`) không hiển thị đường dẫn quản trị. Sau khi đăng nhập bằng tài khoản `ADMIN`, bạn vào trang quản trị bằng một trong hai cách:
  1. Bấm nút **Dashboard** hiển thị ngay cạnh nút **Chơi đơn** ở phần đầu Trang chủ (`/` — bổ sung tại PR `#142`).
  2. Truy cập trực tiếp địa chỉ **`/admin`**.
- **Lớp bảo vệ Frontend (`AdminShell`):**
  - Chờ khôi phục phiên từ refresh cookie trước khi điều hướng để tránh đá nhầm khi tải lại trang.
  - Nếu người dùng có vai trò khác `ADMIN` (như `USER` hoặc `GUEST`) → tự động chuyển về `/`.
  - Nếu chưa đăng nhập → chuyển về `/start` kèm đường dẫn quay lại.
- **Lớp bảo vệ Backend (`@PreAuthorize("@adminAccess.allowed()")`):** Mọi endpoint `/api/v1/admin/**` trong `AdminController` kiểm tra **đồng thời**:
  1. JWT access token có claim `role = "ADMIN"`.
  2. Truy vấn trực tiếp dữ liệu người dùng hiện tại (`UserAccounts.get`) xác nhận tài khoản vẫn giữ `role = "ADMIN"` và `status = "ACTIVE"`. Nếu tài khoản vừa bị hạ quyền hoặc bị khóa, máy chủ lập tức trả HTTP `403 Forbidden`.

### 1.3 Cấu trúc 6 mục quản trị

Thanh menu quản trị (`Menu quản trị`) nằm ngay dưới tiêu đề **Quản trị**:

| Mục trên menu | Đường dẫn | Chức năng chính |
|---|---|---|
| **Tổng quan** | `/admin` | 8 thẻ KPI hôm nay, chỉ số DAU/WAU/tỷ lệ quay lại/chuyển đổi khách và 3 biểu đồ theo ngày. |
| **Kho nhạc** | `/admin/catalog` | Tìm, lọc bài hát, bật/tắt bài lỗi (`BR-27`) và nhập bài mới từ nhà cung cấp Deezer. |
| **Bộ đề** | `/admin/playlists` | Quản lý danh sách bộ đề tuyển chọn (tạo mới, sửa tên, bật/tắt, thêm/bỏ bài). |
| **Người dùng** | `/admin/users` | Tìm tài khoản, xem chi tiết, khóa/mở khóa (cả tài khoản đăng ký và khách), đổi vai trò. |
| **Kiểm duyệt** | `/admin/moderation` | 3 công cụ: **Báo cáo chat**, **Từ cấm** và **Lịch thử thách** ngày. |
| **Nhật ký** | `/admin/audit` | Tra cứu nhật ký chỉ đọc mọi thao tác quản trị (kèm trạng thái `before`/`after`). |

---

## 2. Tổng quan — Dashboard (`/admin`)

![Màn hình Tổng quan quản trị](images/admin-dashboard.png)

> *Chú thích ảnh chụp:* Ảnh chụp từ chế độ preview mock (`VITE_API_MOCK=true`) nên 2 thẻ **Phòng đang mở** và **Người đang chơi** hiển thị số liệu mẫu từ fixture; trên backend production hiện tại (`DashboardService`), hai chỉ số này trả về `0` kèm nhãn *«Chưa thu thập số liệu»*.

> *Lưu ý từ hệ thống:* Số liệu phân tích loại trừ các tài khoản quản trị viên (và danh sách `meloo.admin.excluded-user-ids` nếu cấu hình) để phản ánh đúng hành vi người chơi thật.

### 2.1 Khối KPI «Hôm nay»

Gồm 8 chỉ số nhanh từ `GET /api/v1/admin/dashboard`:

| Thẻ KPI | Ý nghĩa | Ghi chú triển khai hiện tại |
|---|---|---|
| **Tài khoản đã đăng ký** | Tổng số tài khoản đã đăng ký (`REGISTERED`) | — |
| **Khách mới hôm nay** | Số phiên khách tạo trong ngày hôm nay | — |
| **Trận hôm nay** | Tổng số trận đã hoàn thành trong ngày | — |
| **Người chơi thử thách ngày** | Số người đã tham gia Thử thách ngày hôm nay | — |
| **Phòng đang mở** | Số phòng nhiều người đang hoạt động | Hiển thị nhãn *«Chưa thu thập số liệu»* ở bản hiện tại |
| **Người đang chơi** | Số người đang trực tuyến trong phòng | Hiển thị nhãn *«Chưa thu thập số liệu»* ở bản hiện tại |
| **Báo cáo chat chờ xử lý** | Số báo cáo vi phạm đang ở trạng thái `OPEN` | Cần kiểm tra định kỳ tại `/admin/moderation` |
| **Bài đang bật** | Số bài hát `enabled = true` trong kho nhạc | Kèm dòng phụ `<N> bài đang tắt` |

### 2.2 Khối «Theo ngày» & Biểu đồ

Chọn khoảng thời gian **`7 ngày`**, **`30 ngày`** (mặc định) hoặc **`90 ngày`** (dữ liệu analytics được lưu giữ tối đa `meloo.admin.retention-days: 90` ngày, dọn lúc 03:00 hằng ngày):

- **4 chỉ số tổng hợp:**
  - **Người chơi hôm nay** (DAU) và **Người chơi 7 ngày** (WAU).
  - **Quay lại ≥ 2 ngày (beta):** Tỷ lệ người chơi quay lại trong giai đoạn beta (kèm `numerator/denominator người chơi`). Nếu chưa cấu hình biến môi trường `MELOO_ADMIN_BETA_START`, thẻ hiển thị *«Chưa có»* / *«Chưa đặt ngày mở beta»*.
  - **Khách tạo tài khoản:** Tỷ lệ chuyển đổi từ khách sang tài khoản đăng ký.
- **3 biểu đồ theo ngày (múi giờ Việt Nam):**
  1. **Người chơi mỗi ngày** (biểu đồ đường: *Người chơi* và *Người chơi quay lại*).
  2. **Trận mỗi ngày** (biểu đồ cột).
  3. **Đã chơi từ ngày trước (%)** (biểu đồ đường tỷ lệ người chơi quay lại theo từng ngày).
- Dưới mỗi biểu đồ có mục mở rộng **Xem số liệu theo ngày** hiển thị bảng số liệu chi tiết phục vụ đọc màn hình (accessibility) và đối chiếu số chính xác.

---

## 3. Quản lý Kho nhạc (`/admin/catalog`)

![Màn hình Quản lý kho nhạc](images/admin-catalog.png)

### 3.1 Tìm kiếm và lọc bài hát

Biểu mẫu **Lọc kho nhạc** hỗ trợ lọc kết hợp theo:
- **Tên bài hoặc ca sĩ** (tối đa 100 ký tự).
- **Trạng thái:** `Tất cả`, `Đang bật`, `Đang tắt`.
- **Mã thể loại:** ví dụ `vpop`, `kpop`, `usuk-pop`, `ballad`, `rap-hiphop`, `rnb`, `rock`, `edm`.
- **Quốc gia (VN, US…):** mã ISO 2 ký tự (`VN`, `KR`, `US`, `GB`, `CA`…).
- **Thập niên:** chọn theo thập niên từ `1970s` đến `2020s`.

Bấm **Lọc** để áp dụng, **Xóa lọc** để đặt lại, và dùng **Trang trước** / **Trang sau** để duyệt danh sách.

### 3.2 Bật / Tắt bài hát (`BR-27`)

Bài bị tắt (`Đang tắt`) sẽ **không** xuất hiện trong các vòng chơi mới và ô gợi ý tìm bài.
- **Tắt bài:** Bấm nút **Tắt** ở dòng bài hát → mở hộp thoại **Tắt bài hát** → nhập **Lý do (không bắt buộc)** (ví dụ: *preview lỗi*, *nội dung không phù hợp*) → bấm **Tắt bài**.
- **Bật lại bài:** Với bài đang tắt (hiển thị kèm lý do tắt), bấm nút **Bật** để kích hoạt lại ngay.
- Mọi thao tác bật/tắt đều ghi nhật ký (`TRACK_DISABLED` / `TRACK_ENABLED`).

> *Ghi chú kỹ thuật:* API backend có thêm endpoint cập nhật siêu dữ liệu bài hát (`PATCH /api/v1/admin/tracks/{id}` — ghi nhật ký `TRACK_METADATA_UPDATED`), còn giao diện web hiện tập trung vào lọc, bật/tắt và nhập bài. Ngoài ra, job quét định kỳ kiểm tra preview lỗi được cấu hình theo [`docs/runbooks/catalog-seed.md`](../runbooks/catalog-seed.md).

### 3.3 Nhập bài từ nhà cung cấp (`Nhập bài`)

1. Bấm nút **Nhập bài** ở góc phải trên để mở hộp thoại **Nhập bài từ nhà cung cấp**.
2. Chọn **Cách nhập**:
   - **Theo từ khóa:** nhập **Từ khóa** (tên bài/ca sĩ) và giới hạn **Tối đa** số bài cần nhập.
   - **Theo mã bài của nhà cung cấp:** nhập **Mã bài** (Deezer track ID).
3. Nhập **Quốc gia mặc định** (tùy chọn) rồi bấm **Nhập**.
4. Hệ thống bỏ qua các bài không có đoạn nghe thử (`preview_url`) hoặc đã tồn tại trong kho (idempotent), sau đó hiển thị tóm tắt: *«Đã nhập X/Y bài — Bỏ qua A bài không có đoạn nghe thử, B bài đã có.»*. Thao tác được ghi nhật ký (`TRACK_IMPORT_REQUESTED`, `TRACK_IMPORTED` hoặc `TRACK_IMPORT_FAILED`).

---

## 4. Quản lý Bộ đề (`/admin/playlists`)

![Màn hình Quản lý bộ đề](images/admin-playlists.png)

### 4.1 Phân loại & quy tắc tối thiểu

- **Bộ chuẩn (`Bộ chuẩn`):** Bộ nhạc mặc định do hệ thống quản lý tự động; trên giao diện hiển thị trạng thái **chỉ đọc** (nút **Sửa** bị vô hiệu hóa với ghi chú *«Bộ chuẩn được quản lý tự động.»*, backend cũng chặn xóa với mã lỗi `STANDARD_PLAYLIST_PROTECTED`).
- **Bộ đề tuyển chọn (`Tuyển chọn` / `CURATED`):** Do quản trị viên tạo và chỉnh sửa.
- **Điều kiện bật (`meloo.catalog.admin.min-playlist-tracks = 5`):** Một bộ đề đang bật bắt buộc có **ít nhất 5 bài đang bật**. Nếu số bài đang bật nhỏ hơn 5, thẻ bộ đề hiện cảnh báo và hệ thống từ chối bật/lưu khi chưa đủ số bài tối thiểu.

### 4.2 Tạo mới và chỉnh sửa bộ đề

1. **Tạo bộ đề mới:** Bấm **Tạo bộ đề** → điền:
   - **Mã:** chữ thường, số và dấu gạch ngang (ví dụ `indie-viet-2020s`).
   - **Tên tiếng Việt** và **Tên tiếng Anh**.
   - Trong khung **Thêm bài**, tìm kiếm bài đang bật trong kho nhạc theo tên bài hoặc ca sĩ → bấm **Thêm** để đưa vào danh sách **Bài đã chọn** (tối thiểu 5 bài). Bấm **Bỏ** để loại bài khỏi bộ đề.
   - Bấm **Lưu**.
2. **Sửa bộ đề tuyển chọn:** Bấm **Sửa** trên thẻ bộ đề → có thể đổi **Tên tiếng Việt**, **Tên tiếng Anh**, bật/tắt công tắc **Bật bộ đề**, thêm hoặc bỏ bài → bấm **Lưu**. Nếu bấm **Về danh sách** khi chưa lưu, hệ thống hỏi xác nhận trong hộp thoại **Bỏ thay đổi chưa lưu?**.

---

## 5. Quản lý Người dùng (`/admin/users`)

![Màn hình Quản lý người dùng](images/admin-users.png)

### 5.1 Tìm kiếm & xem chi tiết tài khoản

1. Nhập **Biệt danh hoặc email** vào ô tìm kiếm rồi bấm **Lọc**.
   - *Lưu ý triển khai:* API `GET /api/v1/admin/users` hiện hỗ trợ tìm theo từ khóa `q` (cả tài khoản đăng ký lẫn khách) và phân trang; bộ lọc server theo `kind`/`role`/`status` chưa triển khai ở phiên bản này.
2. Bấm **Xem** trên một tài khoản để mở bảng **Chi tiết tài khoản**, hiển thị đầy đủ: **ID người dùng**, **Email**, **Loại tài khoản** (`Đã đăng ký` / `Khách`), **Vai trò** (`Người dùng` / `Quản trị viên`), **Trạng thái** (`Hoạt động` / `Đã khóa`), **Điểm rank**, **Nhà cung cấp đã liên kết**, **Ngày tạo**, **Hoạt động gần nhất**, **Lý do khóa** và **Thời điểm khóa**.

### 5.2 Khóa / Mở khóa & Đổi vai trò (`BR-28`)

- **Khóa tài khoản:**
  1. Bấm **Khóa tài khoản** trong bảng chi tiết.
  2. Bắt buộc nhập **Lý do khóa** (tối đa 500 ký tự — nút **Xác nhận** bị khóa nếu để trống).
  3. Bấm **Xác nhận**.
  - **Hiệu lực (`BR-28`):** Tài khoản đăng ký bị khóa không thể đăng nhập, tạo hay vào phòng. Với phiên **Khách**, hệ thống khóa theo ID khách (ID đó không tạo/vào phòng và không chat được; giới hạn đã biết là khách xóa dữ liệu trình duyệt có thể tạo ID mới).
- **Mở khóa tài khoản:** Với tài khoản đang ở trạng thái **Đã khóa**, bấm **Mở khóa tài khoản** → **Xác nhận**.
- **Đổi vai trò:** Chỉ hiển thị cho tài khoản **Đã đăng ký** (`REGISTERED`). Bấm **Đổi vai trò** để chuyển giữa **Người dùng** và **Quản trị viên**, xác nhận trong hộp thoại.
- **Chống tự khóa / tự hạ quyền:** Hệ thống chặn quản trị viên tự khóa hoặc tự hạ quyền chính tài khoản đang đăng nhập (`ADMIN_SELF_ACTION_FORBIDDEN`).

---

## 6. Kiểm duyệt (`/admin/moderation`)

Trang **Kiểm duyệt** gồm 3 nhóm công cụ chuyển đổi ngay trên đầu trang: **Báo cáo chat**, **Từ cấm** và **Lịch thử thách**.

![Màn hình Kiểm duyệt — Báo cáo chat](images/admin-moderation.png)

### 6.1 Báo cáo chat (`BR-17`, `BR-28`)

1. Chọn bộ lọc **Trạng thái báo cáo**: **Chờ xử lý** (`OPEN`), **Đã bỏ qua** (`DISMISSED`) hoặc **Đã xử lý** (`ACTIONED`).
2. Mỗi báo cáo hiển thị: tên người gửi, thời điểm, nội dung tin nhắn bị báo cáo, ID người báo cáo và mục mở rộng **Ngữ cảnh (N tin nhắn)** xung quanh tin vi phạm.
3. Trong MVP không có mức cảnh cáo (`BR-28`); quản trị viên chọn một trong hai hướng xử lý:
   - **Bỏ qua báo cáo** → chuyển sang `DISMISSED`.
   - **Xử lý báo cáo** → chuyển sang `ACTIONED`. Trong hộp thoại xác nhận, có thể tích chọn **Khóa cả người gửi (bắt buộc lý do)** và nhập lý do khóa để khóa người gửi cùng lúc trong cùng một transaction và ghi cả hai nhật ký (`USER_LOCKED` và `CHAT_REPORT_RESOLVED`).

### 6.2 Từ cấm (`BR-17`, `BR-22`)

Danh sách từ và cụm từ cấm được áp dụng đồng thời cho **tin nhắn chat phòng** (chặn cả tin, không che `***`) và **biệt danh người chơi** (từ chối ngay khi nhập):
- **Thêm từ cấm:** Nhập từ/cụm từ vào ô **Từ hoặc cụm từ** → bấm **Thêm từ cấm**. Từ được chuẩn hóa Unicode NFC; nếu đã tồn tại sẽ báo lỗi *«Từ này đã có trong danh sách cấm»*.
- **Sửa / Xóa:** Bấm **Sửa** hoặc **Xóa** (có hộp thoại xác nhận) ở từng mục.
- *Lưu ý độ trễ cache:* Bộ lọc chat lưu cache danh sách từ cấm trong **5 phút** (`meloo.chat.banned-words-cache-ttl: 5m`).

### 6.3 Lịch thử thách ngày (`BR-25`)

- Mọi ngày thử thách tính theo **giờ Việt Nam (`Asia/Ho_Chi_Minh`)**. Mặc định tải lịch 30 ngày kể từ hôm nay (có thể lọc theo **Từ ngày** / **Đến ngày**).
- Mỗi ngày hiển thị nguồn bài: **Admin lên lịch** (`SCHEDULED`) hoặc **Tự động chọn** (`AUTO`).
- **Quy tắc khóa ngày:** Ngày **hôm nay và các ngày quá khứ** luôn ở trạng thái **Đã khóa** và không thể sửa.
- **Lên lịch / Thay bài cho ngày tương lai:**
  1. Bấm **Lên lịch bài** (hoặc **Thay bài** trên dòng ngày tương lai muốn đổi).
  2. Chọn **Ngày thử thách (Việt Nam)** (phải là ngày tương lai).
  3. Tìm bài hát **đang bật** trong kho nhạc theo tên bài hoặc ca sĩ → bấm **Chọn** → **Xác nhận**. Bài đã lên lịch trước đó cho ngày đó sẽ được thay thế và ghi nhật ký `DAILY_SCHEDULED`.

---

## 7. Nhật ký quản trị (`/admin/audit`)

![Màn hình Nhật ký quản trị](images/admin-audit.png)

> *Chú thích ảnh chụp:* Dòng nhật ký trong ảnh hiển thị mã `USER_LOCK` từ fixture hợp đồng mẫu; trên backend thật (`AdminModerationService`), thao tác khóa tài khoản được ghi với mã `USER_LOCKED` đúng như bảng tra cứu mục 7.2 bên dưới.

Trang **Nhật ký** hiển thị danh sách **chỉ đọc** và **bất biến** mọi thao tác quản trị (không thể sửa hoặc xóa, kể cả khi tài khoản liên quan tự xóa — `BR-28`).

### 7.1 Bộ lọc & đọc chi tiết

- Lọc kết hợp theo: **ID quản trị viên (UUID)**, **Mã thao tác**, **Loại tài nguyên**, **Từ lúc** và **Đến lúc** (nhập theo giờ địa phương của trình duyệt, frontend tự chuyển sang UTC khi gọi API).
- Bấm **Chi tiết · #ID** trên từng dòng để xem `actorId` và JSON chênh lệch trạng thái `before` / `after`.

### 7.2 Bảng tra cứu Mã thao tác & Loại tài nguyên (theo backend)

| Loại tài nguyên (`targetType`) | Mã thao tác (`action`) | Ý nghĩa |
|---|---|---|
| `TRACK` | `TRACK_ENABLED`, `TRACK_DISABLED`, `TRACK_METADATA_UPDATED` | Bật/tắt bài hát hoặc cập nhật thể loại/quốc gia/năm phát hành |
| `TRACK_IMPORT` | `TRACK_IMPORT_REQUESTED`, `TRACK_IMPORTED`, `TRACK_IMPORT_FAILED` | Yêu cầu, hoàn tất hoặc lỗi khi nhập bài từ nhà cung cấp |
| `PLAYLIST` | `PLAYLIST_CREATED`, `PLAYLIST_UPDATED`, `PLAYLIST_TRACKS_ADDED`, `PLAYLIST_TRACKS_REMOVED`, `PLAYLIST_DELETED` | Tạo, sửa, thêm/bỏ bài hoặc xóa bộ đề tuyển chọn |
| `USER` | `USER_LOCKED`, `USER_UNLOCKED`, `USER_ROLE_CHANGED` | Khóa, mở khóa tài khoản/khách hoặc đổi vai trò `USER` ↔ `ADMIN` |
| `CHAT_REPORT` | `CHAT_REPORT_RESOLVED` | Xử lý (`ACTIONED`) hoặc bỏ qua (`DISMISSED`) báo cáo chat |
| `BANNED_WORD` | `BANNED_WORD_CREATED`, `BANNED_WORD_UPDATED`, `BANNED_WORD_DELETED` | Thêm, sửa hoặc xóa từ cấm |
| `DAILY_CHALLENGE` | `DAILY_SCHEDULED` | Lên lịch hoặc thay bài thử thách cho ngày tương lai |

---

## 8. Quy trình vận hành hằng ngày & Runbook liên quan

1. **Đầu ngày:** Kiểm tra `/admin` xem mục **Báo cáo chat chờ xử lý** và số **Bài đang tắt**; kiểm tra tỷ lệ bài lỗi từ job quét preview (`BR-27`).
2. **Kiểm duyệt:** Xử lý toàn bộ báo cáo `Chờ xử lý` tại `/admin/moderation`; cập nhật danh sách **Từ cấm** nếu phát sinh biến thể lách luật.
3. **Nội dung:** Lên lịch trước bài **Thử thách ngày** cho 7–14 ngày tới tại `/admin/moderation` → **Lịch thử thách**; bổ sung bài mới hoặc tắt bài hỏng preview tại `/admin/catalog`.
4. **Xử lý sự cố kỹ thuật:** Tham khảo trực tiếp các runbook:
   - Nạp kho nhạc & job kiểm tra preview: [`docs/runbooks/catalog-seed.md`](../runbooks/catalog-seed.md)
   - Lỗi API nhạc Deezer: [`docs/runbooks/incident-music-api.md`](../runbooks/incident-music-api.md)
   - Backend chết / HTTP 5xx: [`docs/runbooks/incident-backend.md`](../runbooks/incident-backend.md)
   - RDS đầy / lỗi DB: [`docs/runbooks/incident-db-full.md`](../runbooks/incident-db-full.md)
   - Sự cố chứng chỉ HTTPS: [`docs/runbooks/incident-https.md`](../runbooks/incident-https.md)

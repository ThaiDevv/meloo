# Hướng dẫn sử dụng Meloo cho người chơi

> **Tài liệu thuộc:** `MEL-100` (`DOC-07`) · **Nguồn đối chiếu:** router thật trong `frontend/src/features/*/routes.tsx`, nhãn giao diện tiếng Việt trong `frontend/src/locales/vi/*.json`, thanh điều hướng `Header.tsx` / `HomePage.tsx` (cập nhật `MEL-97` PR `#139`, `#140`, `#141`, `#142`) và quy tắc nghiệp vụ [`docs/srs/02-business-rules.md`](../srs/02-business-rules.md).

Meloo là trò chơi web đoán tên bài hát dựa trên đoạn preview khoảng 30 giây. Mỗi vòng mở dần 5 mức nghe từ **2 giây** đến **30 giây** — đoán càng sớm, điểm càng cao.

---

## 1. Tổng quan giao diện & điều hướng

### 1.1 Thanh điều hướng trên cùng (Header)

Thanh trên cùng cố định ở mọi màn hình, gồm các thành phần từ trái sang phải:

| Thành phần | Đường dẫn | Chức năng |
|---|---|---|
| Logo **Meloo** | `/` | Quay về Trang chủ. |
| **Phòng** | `/rooms` | Mở danh sách **Phòng công khai** đang chờ người, kèm lối vào **Ghép trận nhanh** và **Tạo phòng**. |
| **Bảng xếp hạng** | `/leaderboard` | Xem bảng xếp hạng **Toàn thời gian** (điểm rank) và **Hôm nay** (Thử thách ngày). |
| Bộ chọn ngôn ngữ (**VI** / **EN**) | — | Chuyển nhanh giữa **Tiếng Việt** và **English**. |
| Nút giao diện sáng/tối | — | Chuyển giữa giao diện tối và giao diện sáng. |
| **Đăng nhập** hoặc **Menu tài khoản** | — | Chưa đăng nhập/Khách: mở bảng chọn đăng nhập Google (và Facebook nếu bật). Đã đăng nhập: hiện avatar mở menu gồm **Hồ sơ** (`/profile`), **Đăng xuất** và **Xóa tài khoản**. |

Cuối mỗi trang (Footer) có hai liên kết pháp lý: **Chính sách quyền riêng tư** (`/legal/privacy`) và **Điều khoản** (`/legal/terms`). Ngoài ra trang hướng dẫn xóa dữ liệu nằm tại `/legal/data-deletion`.

### 1.2 Trang chủ (`/`)

![Trang chủ Meloo](images/user-home.png)

Trên trang chủ có nút **Chơi đơn** nổi bật ở phần đầu trang (tài khoản `ADMIN` thấy thêm nút **Dashboard** dẫn tới `/admin` ngay bên cạnh), minh họa 5 mức nghe (`2s`, `5s`, `10s`, `20s`, `30s`) và khu vực **Chọn cách chơi** với 4 lối vào trực tiếp:

| Thẻ trên Trang chủ | Đường dẫn | Mô tả |
|---|---|---|
| **Chơi đơn** | `/solo` | Luyện tập một mình với bộ lọc hoặc bộ đề tự chọn. |
| **Thử thách ngày** | `/daily` | Mỗi ngày một bài chung cho mọi người. |
| **Tạo phòng** | `/rooms/new` | Tạo phòng riêng hoặc công khai 2–5 người, kèm ô nhập mã phòng. |
| **Ghép trận nhanh** | `/quick-match` | Ghép ngẫu nhiên 2–5 người đã đăng nhập, **chế độ xếp hạng duy nhất**. |

Hai mục **Phòng** (danh sách phòng công khai tại `/rooms`) và **Bảng xếp hạng** (`/leaderboard`) nằm trực tiếp trên thanh điều hướng trên cùng (Header) ở mọi màn hình.

![Khu vực Chọn cách chơi trên trang chủ](images/user-home-modes.png)

---

## 2. Bắt đầu chơi & Tài khoản

### 2.1 Chơi với tư cách Khách (`/start`)

Khi chưa có phiên chơi:
- Mở trực tiếp `/daily`, `/profile` hoặc vào phòng `/r/:code` sẽ chuyển ngay sang màn hình **Vào chơi** (`/start`).
- Mở `/solo` hoặc `/rooms/new` vẫn hiển thị sẵn biểu mẫu chọn bộ nhạc/cài đặt; chỉ sau khi bạn bấm **Vào trận** (ở `/solo`) hoặc **Tạo phòng** (ở `/rooms/new`) và máy chủ trả lỗi chưa xác thực (`401`), ứng dụng mới chuyển tới `/start` rồi đưa bạn quay lại sau khi đặt biệt danh.

Trên màn hình **Vào chơi** (`/start`):

1. Nhập **Biệt danh** dài từ **3 đến 20 ký tự**, không chứa từ cấm (`BR-22`).
2. Chọn 1 trong 8 **Avatar** có sẵn: *Guitar*, *Trống*, *Tai nghe*, *Đĩa than*, *Micro*, *Piano*, *Radio*, *Sóng âm*.
3. Bấm **Vào chơi** để bắt đầu ngay mà không cần tạo tài khoản.

![Màn hình vào chơi dành cho khách](images/user-start.png)

**Quyền lợi và giới hạn của Khách (`BR-20`):**
- Chơi được **Chơi đơn**, **Thử thách ngày**, **Tạo phòng** và vào **Phòng riêng / Phòng công khai**.
- **Không** vào được **Ghép trận nhanh** (chế độ xếp hạng yêu cầu tài khoản đăng nhập).
- Xem được **Bảng xếp hạng** và **Hồ sơ** (chỉ xem lịch sử, thống kê, huy hiệu của phiên khách), nhưng **không** có tên trên bảng xếp hạng chính. Do thanh điều hướng của phiên khách chỉ hiển thị nút **Đăng nhập**, khách truy cập trực tiếp đường dẫn **`/profile`** trên trình duyệt để xem hồ sơ của mình.
- Dữ liệu phiên khách tự động bị xóa sau **30 ngày không hoạt động**; khách không có nút tự xóa tài khoản.

### 2.2 Đăng nhập bằng Google / Facebook & Gộp dữ liệu khách

Để chơi xếp hạng (Ghép trận nhanh), xuất hiện trên Bảng xếp hạng và giữ thành tích lâu dài:

1. Bấm nút **Đăng nhập** trên thanh điều hướng (hoặc lời nhắc đăng nhập ở trang Ghép trận nhanh, Bảng xếp hạng, tổng kết trận).
2. Chọn **Đăng nhập bằng Google**.
   - Nếu hệ thống bật đăng nhập Facebook (biến `VITE_FEATURE_FACEBOOK=true` ở frontend và cấu hình Facebook OAuth ở backend), nút **Đăng nhập bằng Facebook** sẽ hiển thị ngay bên dưới.
3. Sau khi xác thực trên Google/Facebook, trình duyệt quay về `/auth/callback` rồi tự chuyển về trang bạn đang mở.
4. **Thiết lập hồ sơ lần đầu:** Nếu tài khoản mới tạo chưa hoàn tất hồ sơ (`profileCompleted = false`), hộp thoại **Thiết lập hồ sơ** tự mở để bạn chọn biệt danh và avatar rồi bấm **Lưu và tiếp tục**.

**Gộp dữ liệu khách tự động (`BR-21`):**
- Khi bạn đang dùng phiên Khách rồi đăng nhập bằng Google/Facebook, toàn bộ **lịch sử trận**, **thống kê** và **huy hiệu** của phiên khách được gộp vào tài khoản.
- Nếu cả phiên khách lẫn tài khoản đều đã chơi Thử thách ngày trong cùng một ngày, hệ thống giữ lượt của tài khoản.

---

## 3. Luật chơi & Cách tính điểm chung

Mọi chế độ chơi đều dùng chung cơ chế vòng chơi và do **server làm trọng tài** (đáp án, điểm và đồng hồ do máy chủ quyết định):

### 3.1 Năm mức nghe & điểm cơ bản (`BR-01`, `BR-02`, `BR-03`, `BR-04`)

| Mức | Độ dài đoạn nghe | Điểm cơ bản khi đoán đúng |
|---|---|---|
| Mức 1 | `2s` (2 giây đầu preview) | **1.000** |
| Mức 2 | `5s` | **800** |
| Mức 3 | `10s` | **600** |
| Mức 4 | `20s` | **400** |
| Mức 5 | `30s` | **200** |
| Sai hết lượt / Bỏ qua / Hết giờ | — | **0** |

- **Nghe lại (`BR-03`):** Bạn có thể bấm **Nghe lại** bao nhiêu lần tùy thích trong mức đang mở mà **không mất điểm**.
- **Nghe thêm / Đoán sai (`BR-04`):** Bấm **Nghe thêm** hoặc gửi một đáp án sai đều mở mức nghe kế tiếp. Tại mức `30s`, nút **Nghe thêm** đổi thành **Bỏ qua** (vòng đó tính 0 điểm).
- **Ô gợi ý & chấm đáp án (`BR-05`, `BR-06`):** Gõ tên bài hoặc ca sĩ (không cần gõ dấu) vào ô **Đoán tên bài**, chọn một bài từ danh sách gợi ý rồi bấm **Đoán**. Hệ thống chuẩn hóa tên bài (bỏ dấu, viết thường, bỏ phần trong ngoặc và hậu tố *Remix, Live, Acoustic, feat.…*) nên các phiên bản cùng tên đều tính đúng. Nếu chọn đúng ca sĩ chính nhưng sai tên bài, màn hình báo **Đúng ca sĩ!** làm gợi ý (vẫn tính là đoán sai và mở mức tiếp theo).
- **Nguồn nhạc sau vòng (`BR-29`):** Khi vòng kết thúc, màn công bố đáp án hiện ảnh bìa, tên bài, ca sĩ, bảng điểm chi tiết và liên kết **Nghe đầy đủ trên Deezer** (hoặc nhà cung cấp tương ứng).

### 3.2 Combo & Thưởng tốc độ (`BR-07`, `BR-08`)

$$\text{Điểm vòng} = \text{Điểm cơ bản} \times (1 + \text{hệ số combo}) + \text{Thưởng tốc độ}$$

- **Combo (`BR-08`):** Áp dụng cho **Chơi đơn** và **Phòng nhiều người** (không áp dụng cho Thử thách ngày). Đoán đúng liên tiếp ở mức `2s` hoặc `5s`: vòng thứ 2 của chuỗi được **+10%**, từ vòng thứ 3 trở đi được **+20%** điểm cơ bản.
- **Thưởng tốc độ (`BR-07`):** Chỉ áp dụng khi **chơi nhiều người** (mỗi vòng tối đa **45 giây** theo đồng hồ server). Công thức: $\max(0, \lfloor 200 \times \text{ms còn lại} \div 45.000 \rfloor)$. Lượt đoán server nhận từ mốc `45.000 ms` trở đi bị từ chối.

---

## 4. Chơi đơn — Luyện tập (`/solo` → `/solo/:matchId`)

Chơi đơn là chế độ **Luyện tập** cá nhân: không giới hạn thời gian mỗi vòng, có tính điểm và combo, lưu lịch sử, thống kê và mở khóa huy hiệu, nhưng **không tính điểm rank** (`BR-23`).

### 4.1 Thiết lập trận (`/solo`)

![Thiết lập chơi đơn](images/user-solo-setup.png)

1. Chọn **Số vòng**: `5`, `10` (mặc định) hoặc `15` vòng (`BR-09`).
2. Chọn **Bộ nhạc** theo một trong hai tab:
   - **Bộ lọc:** Chọn kết hợp **Thể loại**, **Quốc gia**, **Thập niên** và tìm **Ca sĩ**. Chọn nhiều giá trị trong cùng một nhóm để nới rộng, chọn nhiều nhóm để thu hẹp; không chọn gì sẽ chơi trên **Toàn bộ kho nhạc**.
   - **Bộ đề:** Chọn một bộ đề tuyển chọn có sẵn (kèm số bài hiển thị trên từng thẻ).
3. Kiểm tra thẻ **Trận của bạn** bên phải rồi bấm **Vào trận**.
   - Nếu bộ nhạc không đủ số bài hợp lệ cho số vòng đã chọn, hệ thống báo rõ số bài còn thiếu để bạn đổi bộ lọc hoặc giảm số vòng (`BR-09`).

### 4.2 Trong trận & Tổng kết (`/solo/:matchId`)

![Màn hình đang chơi một vòng chơi đơn](images/user-solo-play.png)

1. Bấm **Vào vòng 1** (hoặc **Chơi tiếp vòng N** nếu quay lại trận đang dở).
2. Nghe đoạn nhạc ở mức hiện tại (`2s`), dùng **Nghe lại**, **Nghe thêm** / **Bỏ qua**, hoặc tìm và bấm **Đoán**.
3. Sau mỗi vòng, xem đáp án và điểm vòng, bấm **Vòng tiếp theo** (hoặc **Xem kết quả** ở vòng cuối).
4. **Thoát / Tiếp tục trận (`BR-23`):**
   - Bấm **Thoát** để mở hộp thoại **Bỏ trận?** (các vòng đã xong vẫn được lưu, vòng đang dở tính 0 điểm).
   - Nếu bạn lỡ đóng trình duyệt, server giữ trận trong **30 phút** — quay lại `/solo` và bấm **Vào trận**; khi máy chủ trả về mã `SOLO_MATCH_IN_PROGRESS`, thông báo trận chưa xong cùng nút **Chơi tiếp** sẽ xuất hiện để bạn quay lại đúng vòng và mức nghe đã mở (không đổi bài).
5. Tại màn **Tổng kết trận luyện tập**, bạn có thể bấm **Chơi lại**, **Chia sẻ** kết quả hoặc **Đổi số vòng hoặc bộ nhạc**.

---

## 5. Thử thách ngày (`/daily`)

Mỗi ngày hệ thống phát hành **một bài hát chung** cho tất cả người chơi, đổi bài lúc **00:00 giờ Việt Nam** (`BR-25`).

![Màn hình giới thiệu Thử thách ngày](images/user-daily.png)

1. Mở **Thử thách ngày** từ Trang chủ (`/daily`) và xem **Chuỗi hiện tại** cùng **Chuỗi dài nhất**.
2. Bấm **Bắt đầu** để vào lượt chơi duy nhất trong ngày.
   - Mỗi lượt có trần **5 phút**; hết 5 phút chưa đoán ra sẽ tính là **Chưa đoán ra**.
   - Lượt chơi thuộc về ngày mà server cấp bài (kể cả khi hoàn thành qua 00:00).
3. Hoàn thành xong, màn **Bạn đã chơi hôm nay** hiển thị hạng hôm nay, đồng hồ đếm ngược **Bài mới sau** và nút **Chia sẻ kết quả**.
   - Chuỗi kết quả chia sẻ gồm các ô màu theo từng mức nghe, nhãn chữ (ví dụ `Đúng ở 10s` hoặc `Chưa đoán ra`) và liên kết — **không lộ tên bài** (`BR-25`).
4. Thử thách ngày có bảng xếp hạng riêng ở tab **Hôm nay** trên `/leaderboard` (xếp theo mức đoán đúng sớm nhất, rồi theo thời gian), không cộng điểm rank.

---

## 6. Chơi nhiều người: Phòng & Ghép trận nhanh

### 6.1 Tạo phòng tự tạo (`/rooms/new`)

Phòng tự tạo hỗ trợ **2 đến 5 người**, gồm hai loại: **Phòng riêng** (chỉ vào bằng mã hoặc link) và **Phòng công khai** (hiện trên danh sách `/rooms`). Phòng tự tạo **không tính điểm rank** nhưng vẫn lưu lịch sử, thống kê và tính huy hiệu (`BR-11`, `BR-23`).

![Màn hình Tạo phòng và ô nhập mã phòng](images/user-room-create.png)

1. Mở **Tạo phòng** (`/rooms/new`).
2. Chọn **Ai vào được phòng**: **Phòng riêng** hoặc **Phòng công khai**.
3. Chọn **Số vòng** (`5`, `10`, `15`), **Số người tối đa** (`2`, `3`, `4`, `5`) và **Bộ nhạc** (`Bộ lọc` hoặc `Bộ đề`).
4. Bấm **Tạo phòng** để mở sảnh chờ với vai trò **Chủ phòng**.

### 6.2 Vào phòng bằng mã/link & Duyệt phòng công khai (`/rooms`, `/r/:code`)

- **Vào bằng mã hoặc link:** Ở cột phải của trang `/rooms/new` có mục **Đã có mã phòng?** — dán mã phòng 6 ký tự (chữ in hoa và số, bỏ các ký tự dễ nhầm `0, O, 1, I, L`) hoặc dán trực tiếp đường link rồi bấm **Vào phòng**. Bạn cũng có thể mở thẳng link dạng `/r/<MÃ_PHÒNG>`.
- **Vào Phòng công khai:** Bấm **Phòng** trên thanh điều hướng trên cùng để mở `/rooms`. Danh sách **Phòng đang chờ** tự làm mới, hiển thị bộ nhạc, tên chủ phòng, số vòng và sĩ số (`n/max`). Bấm **Vào phòng** ở phòng chưa đầy.

![Danh sách Phòng công khai đang chờ](images/user-rooms-public.png)

### 6.3 Sảnh chờ (`/r/:code`) & Trận đấu nhiều người (`/r/:code/play`)

![Sảnh chờ phòng chơi](images/user-room-lobby.png)

**Trong Sảnh chờ (`BR-12`, `BR-15`):**
- **Chia sẻ phòng:** Dùng nút **Sao chép mã** hoặc **Sao chép link** trong khung **Mã phòng**.
- **Chủ phòng:** Có thể chỉnh **Cài đặt phòng** (số vòng, số người tối đa, **Đổi bộ nhạc**), mời người chơi treo máy hoặc vi phạm ra khỏi phòng (**Mời ra** — người bị mời ra không thể vào lại phòng đó), và bấm **Bắt đầu** khi có ít nhất **2 người** và mọi thành viên đã sẵn sàng. Nếu chủ phòng rời đi, quyền chủ phòng tự chuyển cho người vào sớm nhất.
- **Thành viên:** Bấm **Sẵn sàng** (hoặc **Bỏ sẵn sàng**), bấm **Rời phòng** khi muốn thoát.
- **Vào giữa trận đang chạy (`BR-15`):** Nếu bạn vào phòng khi trận đang diễn ra và phòng còn chỗ, bạn sẽ chờ ở sảnh (`Trận đang diễn ra, bạn sẽ chơi từ trận sau`) và tự tham gia từ trận kế tiếp. Phòng trống quá **10 phút** sẽ tự đóng.

**Trong Trận đấu (`/r/:code/play` — `BR-07`, `BR-10`, `BR-14`):**
- Mỗi vòng kéo dài tối đa **45 giây** theo đồng hồ server; **mỗi người tự mở mức nghe riêng** (`2s` → `30s`).
- Khi có người đoán đúng, bảng tin hiển thị `<tên> đúng ở <mức>` cùng điểm mới của họ mà không lộ đáp án.
- Vòng kết thúc khi hết 45 giây hoặc sớm hơn khi tất cả mọi người đã đoán đúng / hết lượt, sau đó hiện **Kết quả vòng** (điểm cơ bản, combo, thưởng tốc độ, điểm vòng).
- **Mất kết nối (`BR-14`):** Trận không dừng để chờ; bạn được **giữ chỗ 30 giây** để vào lại và tiếp tục đúng vòng, đúng mức nghe đã mở (vòng bị lỡ tính 0 điểm).
- **Bục vinh danh & Chơi lại:** Kết thúc trận, hệ thống xếp hạng theo tổng điểm cao nhất (hòa điểm thì người có tổng thời gian trả lời đúng ít hơn theo mili giây thắng — `BR-10`). Ở phòng tự tạo, bấm **Chơi lại** để quay về sảnh giữ nguyên mã phòng; ở phòng ghép trận, bấm **Tìm trận mới** hoặc ở lại sảnh để đếm ngược trận mới.

### 6.4 Ghép trận nhanh — Chế độ xếp hạng duy nhất (`/quick-match`)

![Màn hình Ghép trận nhanh](images/user-quick-match.png)

1. Đăng nhập tài khoản Google/Facebook (khách sẽ thấy lời mời **Đăng nhập để ghép trận** cùng nút **Xem phòng công khai**).
2. Mở **Ghép trận nhanh** (`/quick-match`), chọn **Bộ nhạc** (`Bộ lọc` hoặc `Bộ đề`) rồi bấm **Tìm trận**.
3. **Cơ chế ghép & đếm ngược (`BR-13`):**
   - Hệ thống tự ghép bạn vào phòng ghép trận (2–5 người, không có chủ phòng, không hiện trên danh sách phòng công khai, không vào được bằng mã/link).
   - Khi có người thứ 2, đồng hồ bắt đầu đếm ngược **30 giây** (không đặt lại khi có thêm người); trận tự bắt đầu khi hết 30 giây hoặc khi đủ số người tối đa. Nếu số người còn kết nối giảm dưới 2, đếm ngược dừng.
   - Nếu chờ quá **60 giây** vẫn chỉ có một mình, màn hình gợi ý **Chuyển sang chơi đơn** hoặc **Tạo phòng riêng và mời bạn** (phòng riêng không tính xếp hạng); bạn vẫn có thể giữ nguyên để tiếp tục chờ hoặc bấm **Hủy tìm trận**.

**Cách tính điểm rank sau trận Ghép trận nhanh (`BR-24`):**

| Số người trong trận | Hạng 1 | Hạng 2 | Hạng 3 | Hạng 4 | Hạng 5 |
|---|---:|---:|---:|---:|---:|
| **2 người** | +20 | −15 | — | — | — |
| **3 người** | +25 | 0 | −15 | — | — |
| **4 người** | +30 | +10 | −10 | −20 | — |
| **5 người** | +30 | +15 | 0 | −10 | −20 |

- Điểm rank khởi đầu từ **0** và có **sàn 0** (không bao giờ âm); màn hình tổng kết hiển thị biến động thực tế sau khi áp sàn.
- Rời phòng giữa trận hoặc mất kết nối quá 30 giây bị tính là **hạng chót**; nếu phòng chỉ còn 1 người, trận kết thúc sớm và người ở lại xếp trên người đã rời (`BR-14`).

---

## 7. Trò chuyện trong phòng (Chat)

Khu vực **Trò chuyện trong phòng** xuất hiện ngay trong Sảnh chờ (`/r/:code`) và thanh bên của Trận đấu (`/r/:code/play`):

- Nhập nội dung vào ô **Tin nhắn** rồi bấm **Gửi** (hoặc nhấn `Enter`).
- **Giới hạn (`BR-16`):** Tối đa **200 ký tự/tin** và **1 tin mỗi giây**. Nếu gửi nhanh hơn sẽ nhận cảnh báo giới hạn tốc độ (`RATE_LIMITED`).
- **Chống lộ đáp án (`BR-16`):** Trong thời gian vòng đang diễn ra, tin nhắn chứa tên bài đáp án (so khớp sau chuẩn hóa như `BR-05`) sẽ bị chặn hoàn toàn; chỉ người gửi thấy cảnh báo *«Tin nhắn bị chặn vì chứa đáp án của vòng đang chơi.»*. Khi vòng kết thúc, mọi người có thể bàn luận tự do.
- **Lọc từ cấm (`BR-17`):** Tin nhắn chứa từ nằm trong danh sách từ cấm của quản trị viên bị chặn cả tin (không che bằng `***`); chỉ người gửi thấy cảnh báo *«Tin nhắn bị chặn vì chứa từ bị cấm.»*.
- **Lưu ý về báo cáo tin nhắn:** Nút **Báo cáo** hiện hiển thị bên cạnh tin nhắn ở trạng thái tạm vô hiệu hóa (*«Tính năng báo cáo tin nhắn chưa khả dụng.»* trên giao diện frontend hiện tại; quy trình xử lý báo cáo của quản trị viên đã sẵn sàng ở phía server và trang `/admin/moderation`).

---

## 8. Bảng xếp hạng (`/leaderboard`)

![Bảng xếp hạng Meloo](images/user-leaderboard.png)

Truy cập **Bảng xếp hạng** từ thanh điều hướng (`/leaderboard`) với hai tab:
- **Toàn thời gian:** Xếp hạng người chơi đã đăng nhập theo tổng **điểm rank** tích lũy từ các trận Ghép trận nhanh (hòa điểm thì người đạt mốc điểm trước xếp trên — `BR-24`), hiển thị số trận đã chơi và số trận thắng.
- **Hôm nay:** Bảng xếp hạng Thử thách ngày, xếp theo mức đoán đúng sớm nhất rồi theo thời gian hoàn thành (`BR-25`).

Khối **Vị trí của bạn** hiển thị hạng hiện tại của tài khoản đã đăng nhập; dùng nút **Trang trước** / **Trang sau** để chuyển trang. Khách vẫn xem được bảng nhưng tên không được ghi lên bảng (`BR-20`).

---

## 9. Hồ sơ, Huy hiệu & Xóa tài khoản

### 9.1 Trang Hồ sơ (`/profile`) & Chi tiết trận (`/profile/matches/:matchId`)

- **Tài khoản đã đăng nhập (`USER` / `ADMIN`):** Mở menu tài khoản ở góc phải thanh trên cùng → chọn **Hồ sơ** (hoặc truy cập trực tiếp `/profile`).
- **Phiên Khách:** Do thanh trên cùng của khách chỉ hiển thị nút **Đăng nhập**, truy cập trực tiếp đường dẫn **`/profile`** trên trình duyệt để xem hồ sơ chỉ đọc của phiên hiện tại.

![Trang Hồ sơ và Huy hiệu thành tích](images/user-profile.png)

Trang Hồ sơ gồm 4 phần từ trên xuống:
1. **Thông tin cá nhân:** Avatar, biệt danh (kèm nhãn **Khách** nếu là phiên khách), tổng **điểm hạng** và **XP**.
2. **Huy hiệu thành tích (`BR-26`):** Hiển thị tiến độ `Đã mở X / Y huy hiệu`, danh sách từng huy hiệu với trạng thái **Đã mở khóa** (kèm ngày mở khóa) hoặc **Chưa mở khóa**. Huy hiệu mở khóa tự động khi đạt điều kiện (tính ở cả chơi đơn và phòng tự tạo) và không bị thu hồi; khi vừa đạt thành tích sau trận sẽ có thông báo **Mở khóa huy hiệu**.
3. **Thống kê:** Số trận đã chơi, số trận thắng, **Tỉ lệ thắng**, số vòng đoán đúng, **Mức đoán đúng trung bình** (kèm số giây nghe trung bình), **Thể loại sở trường** và **Chuỗi combo dài nhất**.
4. **Lịch sử trận:** Danh sách phân trang các trận đã hoàn thành/bỏ dở với loại trận (`Chơi đơn`, `Phòng riêng`, `Phòng công khai`, `Ghép trận nhanh`), nhãn `Tính hạng` / `Bỏ dở`, thứ hạng và điểm. Bấm vào một trận để mở **Chi tiết trận** (`/profile/matches/:matchId`), xem bảng xếp hạng trận, kết quả từng vòng và liên kết **Nghe cả bài**.

### 9.2 Đăng xuất & Xóa tài khoản (`BR-21`)

- **Đăng xuất:** Mở menu tài khoản ở góc phải thanh trên cùng → chọn **Đăng xuất**.
- **Xóa tài khoản (chỉ dành cho tài khoản đã đăng nhập):**
  1. Mở menu tài khoản ở góc phải thanh trên cùng → chọn **Xóa tài khoản**.
  2. Đọc kỹ bảng phân loại dữ liệu trong hộp thoại **Xóa tài khoản?**:
     - **Bị xóa vĩnh viễn:** Thông tin tài khoản (biệt danh, email, avatar), liên kết Google/Facebook và mọi phiên đăng nhập, thống kê, điểm xếp hạng, huy hiệu và nội dung tin nhắn của bạn trong báo cáo vi phạm.
     - **Được giữ lại nhưng ẩn danh:** Kết quả trận đấu trong lịch sử của người chơi khác (dưới tên ẩn danh, gỡ khỏi bảng xếp hạng), lượt chơi thử thách ngày, và số liệu thống kê/báo cáo đã gỡ nhận dạng.
     - **Ngoại lệ bất biến:** Nhật ký thao tác quản trị (audit log) nếu bạn từng là quản trị viên hoặc từng bị xử lý quản trị không bị xóa/sửa.
  3. Gõ chính xác biệt danh của bạn vào ô xác nhận (phân biệt chữ hoa và chữ thường).
  4. Bấm **Xóa vĩnh viễn**. Thao tác không thể hoàn tác và sẽ đăng xuất bạn khỏi mọi thiết bị.
  - Trường hợp tài khoản đang bị khóa hoặc cần xem hướng dẫn xóa dữ liệu theo yêu cầu Facebook Login, xem thêm tại `/legal/data-deletion`.

---

## 10. Cài đặt PWA & Xử lý sự cố thường gặp

- **Cài đặt ứng dụng web (PWA):** Trình duyệt hỗ trợ PWA (Chrome, Edge, Safari) cho phép cài Meloo ra màn hình chính; khi mất mạng, ứng dụng hiển thị màn hình ngoại tuyến thân thiện (`/offline.html`).

| Tình huống | Nguyên nhân | Cách xử lý |
|---|---|---|
| Nhạc không tự phát ở đầu vòng | Trình duyệt chặn autoplay âm thanh | Bấm nút **Chạm để nghe** hoặc **Nghe lại** trên màn hình chơi. |
| Thông báo *«Đường dẫn đoạn nhạc đã hết hạn»* | Token phát nhạc mờ chỉ có hiệu lực ngắn (2 phút) | Bấm **Thử lại** để máy chủ cấp token mới. |
| Không vào được phòng bằng mã | Sai ký tự (mã 6 ký tự không có `0, O, 1, I, L`), phòng đã đầy, đã đóng hoặc bạn bị chủ phòng mời ra | Kiểm tra lại link/mã từ bạn bè, chờ chỗ trống hoặc tạo phòng mới. |
| Mất kết nối giữa trận nhiều người | Mạng chập chờn | Giữ nguyên tab hoặc mở lại trong vòng **30 giây** để tiếp tục vòng hiện tại (`BR-14`). |
| Báo lỗi *«Tài khoản đang bị khóa»* | Tài khoản hoặc ID khách bị quản trị viên khóa do vi phạm (`BR-28`) | Liên hệ email hỗ trợ ghi trong **Chính sách quyền riêng tư** (`/legal/privacy`). |

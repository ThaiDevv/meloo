# Báo cáo kiểm thử Meloo

**DOC-06 · MEL-99 · 03/12/2026 (UTC+7)**

**Mã nguồn kiểm thử:** [`main` tại `646ded021efd108cb636408a74d663292c8989f8`](https://github.com/ThaiDevv/meloo/commit/646ded021efd108cb636408a74d663292c8989f8)

## 1. Phạm vi và tiêu chí

Báo cáo tổng hợp kiểm thử tự động trên mã nguồn `main`, các phép đo tải local của QA-03, tình trạng UAT của QA-04 và các phát hiện bảo mật của SEC-01. Phạm vi kiểm thử chức năng gồm phiên khách, kho nhạc, chơi đơn luyện tập, phòng nhiều người và các luồng giao diện được tự động hóa. Kế hoạch yêu cầu 100% ca tự động đạt, độ phủ dòng tối thiểu 80% cho từng lớp domain theo cấu hình backend, và kiểm tra ranh giới module bằng Spring Modulith. [Kế hoạch kiểm thử, mục 2–8](01-test-plan.md) · [SRS, mục 4](../srs/01-srs.md#4-yêu-cầu-phi-chức-năng)

Các số liệu của kế hoạch từ ngày 02/11/2026 là mốc tham chiếu. Lighthouse ghi LCP trang chủ di động 0,46 giây ở cấu hình chuẩn và 3,1 giây khi giả lập 4G chậm, so với ngưỡng 2,5 giây của NFR-12. Phép kiểm ở NFR-13 bao phủ thao tác bàn phím và ngữ nghĩa ARIA trong luồng chơi đơn. Mốc khoảng 3,5 giây vào chơi là bằng chứng tự động, còn NFR-10 cần phép đo với người dùng beta mới. Các mốc hiệu năng này chưa được đo lại trong DOC-06. [Kế hoạch kiểm thử, mục 6–7](01-test-plan.md#6-ma-trận-kiểm-chứng-yêu-cầu-phi-chức-năng-nfr-01--nfr-15)

## 2. Kết quả kiểm thử tự động

Các phép chạy thực hiện trên Fedora Linux 44 x86_64, 16 luồng CPU, RAM khoảng 15 GiB. Backend dùng Eclipse Temurin 21.0.13.1, Maven Wrapper 3.9.11, Docker Engine 29.9.3 và PostgreSQL 17.12. Frontend dùng Node.js 22.23.1, pnpm 10.34.7, Vitest 5.0.5 và Playwright 1.64.1 với Chromium headless 156.0.8078.4. Bộ E2E chính dùng Docker Compose 5.7.1, backend profile `e2e`, âm thanh giả lập và seed cố định. Các ca PWA dùng bản build và phản hồi giả lập; các ca admin chạy với dữ liệu mẫu của hợp đồng.

Lượt Maven bắt đầu ở `e484b29` trước khi PR #141 merge. Diff giữa `e484b29` và `646ded0` chỉ có bốn tệp frontend. Backend, hợp đồng và cấu hình Compose E2E có cùng nội dung ở hai mốc. [PR #141](https://github.com/ThaiDevv/meloo/pull/141)

| Hạng mục | Tổng ca | Đạt | Lỗi | Bỏ qua | Tỉ lệ đạt |
|---|---:|---:|---:|---:|---:|
| Backend · unit và kiểm tra cục bộ | 524 | 524 | 0 | 0 | 100% |
| Backend · integration | 326 | 326 | 0 | 0 | 100% |
| Backend · kiến trúc Spring Modulith | 1 | 1 | 0 | 0 | 100% |
| **Backend · tổng Maven Surefire** | **851** | **851** | **0** | **0** | **100%** |
| Frontend · unit và kiểm tra thành phần | 363 | 363 | 0 | 0 | 100% |
| Frontend · integration với MSW | 390 | 390 | 0 | 0 | 100% |
| **Frontend · tổng Vitest, lượt kiểm lại** | **753** | **753** | **0** | **0** | **100%** |
| Frontend ↔ backend · E2E Playwright chính | 5 | 4 | 1 | 0 | 80% |
| Frontend · E2E PWA | 8 | 8 | 0 | 0 | 100% |
| Frontend · smoke admin (shell) | 2 | 1 | 1 | 0 | 50% |
| Frontend · smoke admin (moderation) | 4 | 3 | 1 | 0 | 75% |
| **Tổng ca chạy trong trình duyệt, lượt đầu của mỗi bộ** | **19** | **16** | **3** | **0** | **84,21%** |

Tỉ lệ đạt lấy số ca đạt chia cho số ca đã thực thi (đạt + lỗi). Mỗi biến thể tham số hoặc mỗi project trình duyệt được tính là một ca riêng. E2E chính đi qua cả frontend và backend, nên được tính một lần. PWA có hai kịch bản chạy trên bốn cấu hình thiết bị/ngôn ngữ giả lập. Smoke admin kiểm hành vi trình duyệt với dữ liệu mẫu.

- **Backend:** đếm ca thực thi từ `backend/target/surefire-reports/TEST-*.xml`. Nhóm integration là các lớp dùng `@SpringBootTest`, `@Testcontainers` hoặc kế thừa lớp cơ sở `IntegrationTest`. `ApplicationModulesTest` kiểm kiến trúc. Các lớp còn lại thuộc nhóm unit/kiểm tra cục bộ, gồm test cấu hình Spring cục bộ.
- **Frontend:** đếm ca theo `testResults[].assertionResults` trong JSON của Vitest, gồm 77 tệp. Báo cáo xếp 33 tệp trực tiếp import MSW hoặc `@/mocks/server` vào nhóm integration với MSW. 44 tệp còn lại thuộc nhóm unit/kiểm tra thành phần. Đây là quy ước đếm theo tệp, vì setup Vitest gắn MSW chung và mỗi tệp có thể chứa nhiều kiểu kiểm tra.

Lượt Vitest đầu trên `646ded0` đạt 752/753 ca (99,87%). Một ca của `preview.test.tsx` không tìm thấy nút mở chi tiết người dùng admin. Lượt kiểm lại toàn bộ với hai worker đạt 753/753 và tạo báo cáo độ phủ bên dưới.

### Độ phủ mã

| Công cụ / phạm vi đo | Chỉ số | Kết quả |
|---|---|---|
| JaCoCo 0.8.15 · toàn bộ backend, gồm mã sinh OpenAPI | Dòng | 11.377/17.779 · 63,99% |
| JaCoCo 0.8.15 · cùng phạm vi | Nhánh | 3.051/6.706 · 45,50% |
| JaCoCo 0.8.15 · bỏ hai package mã sinh `com.meloo.generated.api` và `com.meloo.generated.model` | Dòng | 9.218/9.998 · 92,20% |
| JaCoCo 0.8.15 · cùng phạm vi bỏ mã sinh | Nhánh | 2.940/4.006 · 73,39% |
| JaCoCo 0.8.15 · các lớp domain | Dòng | 482/497 · 96,98% |
| Vitest V8 · TypeScript/TSX trong `src`, trừ `*.gen.ts` | Dòng | 4.104/4.825 · 85,05% |
| Vitest V8 · cùng phạm vi | Nhánh | 3.390/4.193 · 80,84% |
| Vitest V8 · cùng phạm vi | Câu lệnh | 4.590/5.500 · 83,45% |
| Vitest V8 · cùng phạm vi | Hàm | 1.463/1.661 · 88,07% |

Maven `verify` đạt, gồm Spotless, Spring Modulith và kiểm tra độ phủ. JaCoCo áp ngưỡng 80% dòng cho từng lớp domain theo cấu hình. Trong 28 lớp domain có dòng thực thi, mức thấp nhất là 58/69 dòng (84,06%). Số liệu lấy từ `backend/target/site/jacoco/jacoco.xml` và `vitest-coverage/coverage-summary.json`.

### Lệnh đo và nguồn số liệu

Chạy từ thư mục gốc của repo. Chọn JDK 21 trước khi chạy Maven. Nếu môi trường chưa có Chromium của Playwright, cài bằng `pnpm exec playwright install chromium` trong `frontend/`. Các tệp XML của Maven, JSON của Vitest và Playwright là nguồn đếm ca và tính độ phủ.

```bash
report_dir="$(mktemp -d)"
(cd backend && ./mvnw clean verify)

cd frontend
pnpm install --frozen-lockfile
pnpm exec vitest run --maxWorkers=2 --coverage --coverage.provider=v8 \
  --coverage.include='src/**/*.{ts,tsx}' --coverage.exclude='src/**/*.gen.ts' \
  --coverage.reporter=text --coverage.reporter=json-summary \
  --coverage.reportsDirectory="$report_dir/vitest-coverage" \
  --reporter=default --reporter=json --outputFile.json="$report_dir/vitest.json"
pnpm typecheck && pnpm lint && pnpm format:check

# PWA kiểm từ bản build
VITE_API_MOCK=false pnpm build
PLAYWRIGHT_JSON_OUTPUT_FILE="$report_dir/pwa.json" \
  pnpm exec playwright test -c src/app/pwa/playwright.config.ts \
  --workers=2 --reporter=list,json --output="$report_dir/pwa-artifacts"

# Smoke admin dùng cùng dev server tại cổng 5174 (mở ở terminal riêng)
VITE_API_MOCK=false pnpm dev --host localhost --port 5174 --strictPort
# Chạy hai lệnh dưới trong terminal frontend có cùng biến report_dir
PLAYWRIGHT_BASE_URL=http://localhost:5174 PLAYWRIGHT_JSON_OUTPUT_FILE="$report_dir/admin-shell.json" \
  pnpm exec playwright test -c src/features/admin/shell/playwright.config.ts \
  --workers=1 --reporter=list,json --output="$report_dir/admin-shell-artifacts"
PLAYWRIGHT_BASE_URL=http://localhost:5174 PLAYWRIGHT_JSON_OUTPUT_FILE="$report_dir/admin-tools.json" \
  pnpm exec playwright test -c src/features/admin/moderation/playwright.config.ts \
  --workers=1 --reporter=list,json --output="$report_dir/admin-tools-artifacts"

# E2E chính dùng backend và PostgreSQL thật, chạy từ gốc repo
cd ..
docker compose -f infra/compose/e2e.yml up -d --wait --build backend
docker compose -f infra/compose/e2e.yml run --rm e2e-seed
(cd frontend && CI=true VITE_API_MOCK=false PLAYWRIGHT_JSON_OUTPUT_FILE="$report_dir/e2e.json" \
  pnpm exec playwright test --workers=1 --retries=0 --reporter=list,json \
  --output="$report_dir/e2e-artifacts")
docker compose -f infra/compose/e2e.yml down --volumes
```

Lượt E2E chính thứ hai dùng cùng lệnh Playwright sau khi khởi tạo lại Compose và nạp seed. Compose dùng lại image vừa build. Hai lượt đều tắt retry tự động.

### Phạm vi kết luận

Playwright chính gồm các ca smoke, chơi đơn, bàn phím/ARIA và phòng nhiều người. Hai lượt trên `646ded0` đều đạt 4/5. Ca phòng nhiều người dừng ở phép kiểm thông báo của bộ lọc chat trong cả hai lượt, kể cả sau khi dựng lại Compose và nạp seed. Trên mốc ngay trước đó (`e484b29`), cùng bộ E2E lần lượt đạt 4/5 và 5/5.

Smoke admin cho kết quả 1/2 ở shell và 3/4 ở moderation. Ca dashboard khác ảnh chuẩn. Ca moderation lượt đầu hết thời gian chờ ô tìm kiếm. Lượt kiểm lại vẫn đạt 3/4 và đi đến bước phát hiện tràn ngang khi mở hộp thoại khóa tài khoản ở 360 px.

Các phép chạy trình duyệt dùng Chromium local. NFR-06 còn thiếu xác nhận bằng Edge, Firefox và Safari thực tế. Lượt E2E đạt 5/5 trên `e484b29` ghi một mẫu link mời đến sảnh là 210 ms, dưới ngưỡng 3 giây. NFR-11 vẫn cần đủ mẫu để tính p95 dưới mạng 4G giả lập. Các phép kiểm trên thiết bị thật, số đo độ sẵn sàng beta (NFR-14) và diễn tập khôi phục (NFR-15) đứng ngoài lần đo này. [Kế hoạch kiểm thử](01-test-plan.md) · [QA-02, PR #90](https://github.com/ThaiDevv/meloo/pull/90)

## 3. Kiểm thử tải (QA-03)

QA-03 dùng k6 2.0.0 ngày 02/12/2026 trên máy local có 16 luồng CPU và 15,2 GiB RAM, cùng máy với backend `1f0a02f` và PostgreSQL 17. Kịch bản dùng audio giả lập, vòng 3 giây và pha công bố 500 ms. Phép đo bao phủ tạo và tham gia phòng, tải đoạn nhạc và nhận sự kiện qua 10 vòng hết giờ. Đoán bài, chat, ghép trận và bảng xếp hạng nằm ngoài kịch bản tải này. [QA-03](03-load-test.md)

| Yêu cầu / chỉ số | Ngưỡng | Kết quả local | EC2 |
|---|---|---|---|
| NFR-01 · p95 API | < 300 ms | Lượt chính 213,89 ms tổng thể. Refresh khoảng 551 ms, tạo phòng 327 ms. Hai lượt kiểm lại lần lượt 454,67 ms sau khi khởi động và 55,99 ms khi giữ backend đang chạy. | Chưa đo |
| NFR-02 · Độ trễ sự kiện trận | < 200 ms | Lượt chính p95 10 ms, lớn nhất 71 ms. Hai lượt kiểm lại có mẫu lớn nhất lần lượt 69 ms và 13 ms. | Chưa đo |
| Tỉ lệ lỗi HTTP và phòng | < 1% mỗi loại | Lượt chính 0/2.200 request và 0/20 phòng gặp lỗi. Hai lượt kiểm lại đều ghi 0 lỗi HTTP. | Chưa đo |
| NFR-03 · Tải đồng thời | 20 phòng × 5 người trên một EC2 free tier | Lượt chính giữ đỉnh 20 phòng × 5 người khoảng 35 giây. Hoàn tất 200 vòng và 1.000 kết quả người chơi theo vòng. Hai lượt kiểm lại đều đạt đỉnh 20 phòng và đủ 1.000 kết quả. | Chưa đo |
| Tài nguyên | Ghi mốc trước tải và đỉnh CPU/RAM | Đỉnh CPU 100%, RAM sử dụng ước tính 10.242 MiB trên toàn máy local. | Chưa đo |

NFR-01 còn rủi ro ở lần chạy ngay sau khởi động và ở từng endpoint refresh, tạo phòng. NFR-02 có bằng chứng đạt trong điều kiện local. Kết luận NFR-01 đến NFR-03 trên hạ tầng triển khai chờ Thái chọn giờ thấp điểm và chạy k6 từ máy đo riêng theo QA-03. Cần ghi phiên bản triển khai, đồng bộ đồng hồ, đối chiếu từng endpoint và thu CPU/RAM EC2 trong lần đo đó. [Quy trình đo trên EC2 và việc theo dõi](03-load-test.md#chạy-trên-ec2-vào-giờ-thấp-điểm)

## 4. Kiểm thử chấp nhận người dùng (QA-04)

QA-04 đã hoàn thiện 10 kịch bản, ma trận truy vết, biểu mẫu thời gian NFR-10, khảo sát CSAT/NPS và sổ lỗi. Đợt UAT với người dùng beta **chờ thực hiện**. Chưa có số người tham gia, tỉ lệ đạt, thời gian thực tế, điểm khảo sát hoặc lỗi do người dùng beta ghi nhận. Dữ liệu mô phỏng trong tài liệu phản hồi beta nằm ngoài tập bằng chứng của báo cáo. [Kịch bản và biểu mẫu UAT](04-uat.md)

| Chỉ số nghiệm thu | Kế hoạch QA-04 | Kết quả thực tế |
|---|---|---|
| Người tham gia và số lượt kiểm | ≥ 10 người hoàn tất, mỗi kịch bản UAT-01 đến UAT-09 có ≥ 5 lượt. Quản trị viên thực hiện UAT-10. | Chờ thực hiện |
| NFR-10 · Từ mở web đến nghe đoạn nhạc đầu tiên | ≥ 5 người mới đạt ≤ 30 giây khi chơi với tư cách khách. | Chờ đo |
| Mức hài lòng | CSAT ≥ 4,0/5,0. Thu NPS cùng góp ý. | Chờ khảo sát |
| Lỗi bàn giao | 0 Critical và 0 High chưa có hướng khắc phục hoặc quyết định chấp nhận. | Chờ ghi nhận và phân loại |

Khi tổ chức UAT, cần ghi commit thực tế đã triển khai rồi kiểm theo tính năng đang bật. Ví dụ, giao diện tự xóa tài khoản đã merge vào `main` sau mốc mã nguồn dùng để soạn QA-04, nên kiểm UAT-04 khi phiên bản beta đã chứa thay đổi này. Kết quả phải gắn với ngày chạy, thiết bị và mã người tham gia ẩn danh. [UAT-04 và quy trình tổ chức](04-uat.md) · [MEL-114, PR #135](https://github.com/ThaiDevv/meloo/pull/135)

## 5. Rà soát bảo mật (SEC-01)

SEC-01 rà soát ngày 02/12/2026, cập nhật ngày 03/12/2026, trên nguồn `c86d473`. Bản audit công khai xác nhận **9 lỗi (0 Critical, 2 High, 3 Medium, 4 Low)** và **17 nghi vấn đã được kiểm tra, bác bỏ**. Audit đối chiếu mã nguồn, hợp đồng REST/STOMP và phụ thuộc. Hai lỗi High ảnh hưởng đến việc máy chủ phân xử lệnh và bảo vệ đáp án trong phòng nhiều người theo NFR-07. Phần 7 ghi các việc phòng thủ cần theo dõi. [SEC-01, PR #138](https://github.com/ThaiDevv/meloo/pull/138) · [Báo cáo bảo mật công khai](../security/review.md)

## 6. Lỗi đã sửa trên `main`

Các PR của MEL-97 xử lý giao diện. Mục này ghi theo diff đã merge, test đi kèm và bằng chứng trong các PR. Kết quả beta vẫn chờ đợt UAT ở mục 4.

| Ticket / PR | Lỗi đã sửa | Bằng chứng |
|---|---|---|
| MEL-97 · [#139](https://github.com/ThaiDevv/meloo/pull/139) | Thiếu đường dẫn đến danh sách phòng công khai và bảng xếp hạng trên header. Bổ sung điều hướng có nhãn vi/en và hỗ trợ bàn phím. | `AppLayout.test.tsx` kiểm tra đích link và thứ tự Tab. Commit `39526e9`. |
| MEL-97 · [#140](https://github.com/ThaiDevv/meloo/pull/140) | Trang mới kế thừa vị trí cuộn của trang cũ. PR cũng thêm hai thẻ điều hướng ở trang chủ. | `routes.test.tsx` kiểm tra trang mới bắt đầu từ đầu. Commit `5625a02`. |
| MEL-97 · [#141](https://github.com/ThaiDevv/meloo/pull/141) | Dọn hai thẻ điều hướng trùng trên trang chủ. Trên `main`, người dùng vào hai màn qua header. | `HomePage.test.tsx` kiểm tra bốn chế độ chơi còn lại. `AppLayout.test.tsx` kiểm tra hai đường dẫn ở header. Commit `646ded0`. |
| MEL-148 · [#73](https://github.com/ThaiDevv/meloo/pull/73) | Backend không khởi động khi bật seed catalog. | `CatalogSeedRunnerIntegrationTest` kiểm tra khởi tạo bean khi bật/tắt seed. Jira đã Done. |
| MEL-137 · [#59](https://github.com/ThaiDevv/meloo/pull/59) | Trường `instance` của lỗi dùng chung có thể chứa token audio chưa che. | `ProblemInstanceTest` và `ProblemInstanceAudioMaskingIntegrationTest`. Jira đã Done. |
| MEL-130 · [#44](https://github.com/ThaiDevv/meloo/pull/44) | Mã lỗi của backend chưa thống nhất với trường `code` trong hợp đồng ProblemDetail. | `ProblemDetailBranchesParameterizedTest` và các kiểm tra lỗi API tích hợp. |
| MEL-129 · [#34](https://github.com/ThaiDevv/meloo/pull/34) | Tải lại hoặc mở trực tiếp đường dẫn con của SPA trên Vercel không định tuyến đúng. | PR thêm rewrite về entry point của SPA. DOC-06 kiểm tra qua diff. |
| MEL-48 · [#94](https://github.com/ThaiDevv/meloo/pull/94) | Nhãn nút điều khiển đoạn nhạc tràn khi màn hình hẹp. | Diff giao diện trong PR. DOC-06 ghi nhận việc sửa dựa trên diff. |
| MEL-75 · [#109](https://github.com/ThaiDevv/meloo/pull/109) | Trang thử thách ngày chuyển trang lặp khi API từ chối truy cập. | `DailyPage.test.tsx` bổ sung ca hồi quy khi API từ chối. |
| [#110](https://github.com/ThaiDevv/meloo/pull/110) | Bố cục yêu cầu đăng nhập ở màn ghép trận nhanh cần phù hợp với màn hình nhỏ. | `QuickMatchPage.test.tsx` và ảnh các kích thước màn của PR. |
| MEL-113 · [#111](https://github.com/ThaiDevv/meloo/pull/111), [#124](https://github.com/ThaiDevv/meloo/pull/124) | Thiếu cấu hình Google OAuth trong Compose production và luồng đăng nhập Google gặp lỗi khi còn cookie phiên cũ. | Diff cấu hình triển khai trong #111 và `GoogleOAuthIntegrationTest` bổ sung ca hồi quy ở #124. |

## 7. Lỗi còn tồn tại và quyết định phát hành

### 7.1 Kết quả kiểm thử cần xác minh

| Quan sát khi chạy Playwright | Mức ưu tiên đề xuất | Rủi ro và bước xác minh |
|---|---|---|
| Ca phòng nhiều người dừng tại phép kiểm thông báo của bộ lọc chat ở cả hai lượt trên `646ded0`. | Cao | Luồng phòng và chơi lại chưa được xác nhận đến cuối ở mốc này. Kiểm lại thông báo và trạng thái phòng trên ứng viên phát hành. Chưa đủ bằng chứng quy nguyên nhân cho lỗi SEC-01. |
| Ảnh dashboard desktop khác snapshot tại `admin.smoke.e2e.ts:129` (431 pixel). | Thấp | Chưa xác định khác biệt là thay đổi giao diện hay môi trường render. Đối chiếu ảnh chuẩn và ảnh thực tế trước khi cập nhật snapshot. |
| Màn quản lý người dùng bị tràn ngang khi mở hộp thoại khóa tài khoản ở viewport 360 px, `admin-tools.smoke.e2e.ts:112`. | Trung bình | Có thể khó thao tác trên màn hình nhỏ. Cần kiểm ở 360 px và chạy lại ca smoke sau khi sửa. |

### 7.2 Các lỗi SEC-01 đã xác nhận

Mức độ trong bảng giữ nguyên theo SEC-01. Các PR giao diện của MEL-97 chưa xử lý lỗi SEC-01. Hướng xử lý bên dưới là đề xuất cho `v1.0.0`. Thái quyết định hành vi sản phẩm và chấp nhận rủi ro tồn đọng nếu có. [SEC-01, mục 4 và 7](../security/review.md#4-lỗi-đã-xác-nhận-mô-tả-mức-phòng-thủ)

| Lỗi | Mức | Rủi ro | Đề xuất xử lý trước `v1.0.0` |
|---|---|---|---|
| BUG-A | High | Máy chủ có thể phân xử sai thời điểm nhận lệnh phòng, ảnh hưởng tính công bằng khi sát hạn (BR-07, NFR-07/08). | Chặn phát hành đến khi thống nhất xử lý đích lệnh STOMP và chỉ dùng thời điểm do server ghi nhận. Kiểm thử tích hợp phân xử ở biên thời gian. |
| BUG-B | High | Hành vi bộ lọc chat có thể làm lộ thông tin về đáp án trước khi công bố, ảnh hưởng điểm và xếp hạng (BR-16/17, NFR-07). | Chặn phát hành đến khi đóng kênh phụ. Thái chốt hành vi chat theo BR-16. Kiểm thử cả phản hồi và sự kiện người chơi có thể quan sát trước khi công bố đáp án. |
| BUG-C | Medium | Phòng bỏ trống tích lũy, gây áp lực lên RAM, hàng đợi và danh sách phòng công khai. | Giới hạn tạo phòng và tự dọn phòng chưa kết nối. Kiểm thử giới hạn, giải phóng tài nguyên và đo lại trên EC2. |
| BUG-D | Medium | Phiên STOMP có thể còn dùng sau khi khóa hoặc xóa tài khoản. Một số REST request vẫn dùng được access token còn hạn sau khi khóa (BR-21/28). | Thu hồi phiên và subscription đang mở. Thái chốt phạm vi thu hồi REST khi khóa. Kiểm thử với phiên đang hoạt động ở cả luồng khóa và xóa. |
| BUG-F | Medium | Advisory phụ thuộc, đáng chú ý là rủi ro gián đoạn WebSocket từ embedded Tomcat. | Ưu tiên nâng phụ thuộc backend và frontend qua ticket giữ file nóng tương ứng. Quét lại cây phụ thuộc và chạy hồi quy realtime sau nâng cấp. |
| BUG-E | Low | Thiếu CSP và Permissions-Policy trên frontend làm giảm khả năng phòng thủ của trình duyệt. | Thử CSP ở chế độ báo cáo, kiểm tra luồng nhạc, ảnh và realtime rồi mới bật chặn. Có thể hoãn nếu Thái duyệt và theo dõi phần thiếu header. |
| BUG-G | Low | Một số luồng tham gia phòng, tìm bài và lệnh STOMP thiếu giới hạn tần suất. Tải tăng có thể làm chậm tìm kiếm và xử lý lệnh. | Bổ sung giới hạn và kiểm thử trả lỗi khi vượt ngưỡng. Chỉ cân nhắc hoãn sau khi đo tải và có ngưỡng theo dõi cho các luồng liên quan. |
| BUG-H | Low | Bộ lọc chat có thể bỏ sót tiêu đề thuần phi Latin khi nhập thêm bài. Audit ghi 0/1.914 bài seed thuộc nhóm này. | Kiểm thử chuẩn hóa Unicode. Có thể hoãn có thời hạn nếu kho nhạc triển khai đã được kiểm và chưa nhận thêm tiêu đề bị ảnh hưởng. |
| BUG-I | Low | Người đã rời phòng có thể tiếp tục nhận sự kiện của phòng qua subscription cũ. | Ưu tiên thu hồi subscription khi rời phòng và kiểm thử với WebSocket vẫn mở. Cần đánh giá phạm vi dữ liệu còn nhận trước khi cân nhắc chấp nhận. |

**Kết luận bàn giao.** Cần bằng chứng vá và hồi quy BUG-A, BUG-B trước khi đề nghị phát hành. BUG-C, BUG-D, BUG-F cần được ưu tiên xử lý và xác nhận trên ứng viên phát hành. Với các lỗi Low đề xuất hoãn, biên bản phát hành cần ghi quyết định của Thái, biện pháp giảm thiểu và mốc theo dõi. Hồ sơ thực địa còn thiếu phép đo tải EC2 giờ thấp điểm và kết quả UAT beta. [Kế hoạch dự án, giai đoạn hoàn thiện](../process/01-project-plan.md) · [QA-03](03-load-test.md) · [QA-04](04-uat.md) · [SEC-01](../security/review.md)

# Bộ tài liệu Hướng dẫn sử dụng & Triển khai Meloo

> **Ticket:** `MEL-100` (`DOC-07`) · **Đối chiếu mã nguồn:** nhánh `main` (commit `1081c2e`, gồm cập nhật điều hướng `MEL-97` PR `#139`, `#140`, `#141`, `#142`, báo cáo kiểm thử `MEL-99` PR `#143` và quy tắc nghiệp vụ `BR-01` → `BR-29` bản cập nhật 14/11/2026)
>
> **Thuật ngữ chuẩn:** thống nhất theo [`docs/srs/03-glossary.md`](../srs/03-glossary.md) và [`docs/srs/02-business-rules.md`](../srs/02-business-rules.md).

Bộ tài liệu này gồm ba phần riêng theo đúng đối tượng sử dụng của hệ thống web game đoán tên bài hát **Meloo**:

## Danh mục tài liệu

| Tài liệu | Đối tượng | Nội dung chính |
|---|---|---|
| [Hướng dẫn sử dụng cho người chơi](user-guide.md) | Người chơi (Khách & Tài khoản đăng nhập) | Điều hướng, vào chơi khách/Google/Facebook, luật chơi & tính điểm, Chơi đơn, Thử thách ngày, Phòng riêng/công khai, Ghép trận nhanh (xếp hạng), Trò chuyện trong phòng, Bảng xếp hạng, Hồ sơ, Huy hiệu và Xóa tài khoản. |
| [Hướng dẫn sử dụng cho quản trị viên](admin-guide.md) | Quản trị viên (`ADMIN`) | Cơ chế phân quyền & bảo vệ `/admin`, Tổng quan KPI & biểu đồ, Quản lý kho nhạc, Quản lý bộ đề, Quản lý người dùng, Kiểm duyệt (Báo cáo chat, Từ cấm, Lịch thử thách ngày) và Nhật ký quản trị. |
| [Hướng dẫn cài đặt & triển khai](deployment-guide.md) | Lập trình viên & Người vận hành | Cài đặt môi trường local (PostgreSQL 17, Spring Boot 4, Vite/React), bảng biến môi trường đầy đủ (FE/BE/Infra/CI), triển khai Backend lên AWS (EC2/RDS/Caddy/Docker Compose + GitHub Actions CD), triển khai Frontend lên Vercel, giám sát và sao lưu. |

## Quy ước ảnh chụp màn hình

Toàn bộ ảnh trong thư mục `docs/manual/images/` là ảnh chụp trực tiếp từ giao diện web tiếng Việt của Meloo chạy ở chế độ preview/local (`VITE_API_MOCK=true`, dùng dữ liệu hợp đồng mẫu từ `contracts/examples/**`, không chứa dữ liệu cá nhân thật hay bí mật hệ thống). Nếu cần thay thế bằng ảnh từ môi trường production (khi có dữ liệu thật hoặc bật Google/Facebook OAuth), xem danh sách ảnh tương ứng trong từng tài liệu.

## Tài liệu liên quan trong kho mã nguồn

- Quy tắc nghiệp vụ chuẩn (`BR-01` → `BR-29`): [`docs/srs/02-business-rules.md`](../srs/02-business-rules.md)
- Bảng thuật ngữ: [`docs/srs/03-glossary.md`](../srs/03-glossary.md)
- Runbook vận hành local, AWS, seed kho nhạc, sao lưu & xử lý sự cố:
  - [`docs/runbooks/local-dev.md`](../runbooks/local-dev.md)
  - [`docs/runbooks/aws-setup.md`](../runbooks/aws-setup.md)
  - [`docs/runbooks/catalog-seed.md`](../runbooks/catalog-seed.md)
  - [`docs/runbooks/backup-restore.md`](../runbooks/backup-restore.md)
  - [`docs/runbooks/incident-backend.md`](../runbooks/incident-backend.md), [`incident-db-full.md`](../runbooks/incident-db-full.md), [`incident-https.md`](../runbooks/incident-https.md), [`incident-music-api.md`](../runbooks/incident-music-api.md)
- Giám sát beta (Sentry & UptimeRobot): [`infra/monitoring/README.md`](../../infra/monitoring/README.md)

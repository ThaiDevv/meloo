# Hướng dẫn cài đặt & triển khai Meloo

> **Tài liệu thuộc:** `MEL-100` (`DOC-07`) · **Nguồn đối chiếu 100% từ kho mã nguồn:** `.env.example`, `frontend/.env.example`, `backend/src/main/resources/application.yml`, `backend/src/main/resources/config/*.yml`, `backend/pom.xml`, `backend/Dockerfile`, `frontend/package.json`, `frontend/vercel.json`, `docs/runbooks/**`, `infra/**`, và `.github/workflows/deploy-backend.yml`.
>
> **Cảnh báo bảo mật:** Tuyệt đối không đưa secret thật, mật khẩu, private key, DSN thật hay token vào Git, chat hoặc ảnh chụp. Toàn bộ giá trị trong tài liệu này đều là giá trị mẫu (placeholder).

---

## 1. Yêu cầu hệ thống & Kiến trúc triển khai

### 1.1 Công cụ yêu cầu ở máy phát triển (Local)

| Thành phần | Phiên bản yêu cầu | Nguồn xác nhận trong repo |
|---|---|---|
| **Java (JDK)** | Java 21 | `backend/pom.xml` (`<java.version>21</java.version>`), Spring Boot `4.1.1` |
| **Node.js** | `>= 22` | `frontend/package.json` (`engines.node`) |
| **pnpm** | `10.34.7` (nhánh pnpm 10) | `frontend/package.json` (`packageManager`) |
| **Docker & Compose v2** | Docker Engine + `docker compose` | Chạy PostgreSQL 17 local (`infra/docker-compose.yml`) và Testcontainers |
| **Python 3** *(tùy chọn)* | Python 3.x | Tái tạo seed Deezer (`generate-deezer-seed.py`), kiểm tra i18n |

### 1.2 Sơ đồ triển khai Production

| Thành phần | Nơi chạy | Công nghệ / Ghi chú |
|---|---|---|
| **Frontend** | **Vercel** | React 19 + TypeScript + Vite (`frontend/vercel.json`); production từ nhánh `main`, preview tự động cho mỗi PR |
| **Backend API & STOMP** | **AWS EC2 (`t3.micro`)** | Docker Compose (`infra/compose/docker-compose.prod.yml`), Spring Boot 4.x + Spring Modulith, chỉ expose cổng `8080` trong mạng Docker nội bộ `meloo-internal` |
| **Reverse Proxy & HTTPS** | **Caddy 2 (`caddy:2-alpine`)** | Chạy cùng EC2, tự cấp/gia hạn TLS (Let's Encrypt / ZeroSSL), hỗ trợ WebSocket upgrade và ghi đè `X-Forwarded-For {remote_host}` (`infra/caddy/Caddyfile`) |
| **Cơ sở dữ liệu** | **AWS RDS PostgreSQL 17** | Private Subnet (`Public access = No`), chỉ nhận cổng `5432` từ Security Group EC2 (`meloo-rds-sg`), Flyway migration tự động |
| **Container Registry** | **GHCR** (`ghcr.io`) | Build & push tự động qua `.github/workflows/deploy-backend.yml` |
| **DNS** | **Cloudflare DNS** | Free Plan, chế độ **DNS only (đám mây xám)** cho cả `@` và `api` |

---

## 2. Cài đặt & chạy môi trường Local

### Bước 1: Sao chép mã nguồn & chuẩn bị file biến môi trường

```bash
git clone <URL_REPO_MELOO>
cd meloo
cp .env.example .env
cp frontend/.env.example frontend/.env.local
```

> File `.env` và `frontend/.env.local` đã nằm trong `.gitignore`. Không commit các file chứa cấu hình thật.

### Bước 2: Khởi động PostgreSQL 17 bằng Docker Compose

Từ thư mục gốc repository (đối chiếu [`docs/runbooks/local-dev.md`](../runbooks/local-dev.md) và `infra/docker-compose.yml`):

```bash
docker compose -f infra/docker-compose.yml up -d postgres
docker compose -f infra/docker-compose.yml ps
```

Mặc định PostgreSQL 17 lắng nghe tại `127.0.0.1:5432` với database/user/password là `meloo`.

### Bước 3: Chạy Backend & nạp dữ liệu kho nhạc (Seed)

Nạp biến môi trường local (tham khảo `.env.example`, chú ý `MELOO_JWT_SECRET` và `MELOO_AUDIO_HMAC_SECRET` bắt buộc tối thiểu 32 byte và khác nhau trên production), sau đó build & kiểm tra:

```bash
set -a && source .env && set +a
cd backend
./mvnw spotless:apply verify
```

`spring-boot:run` chạy web server ở foreground trên cổng `8080` và mặc định **tắt** nạp seed (`meloo.catalog.seed.enabled=false`). Không chạy đồng thời hai lệnh `spring-boot:run` trên cùng cổng `8080`:

- **Lần khởi động đầu tiên (nạp 1.914 bài hát thật từ Deezer, 8 thể loại, 8 bộ đề tuyển chọn — idempotent, đối chiếu [`docs/runbooks/catalog-seed.md`](../runbooks/catalog-seed.md)):** chạy thay cho lệnh khởi động thường:
  ```bash
  ./mvnw spring-boot:run -Dspring-boot.run.arguments="--meloo.catalog.seed.enabled=true"
  ```
  *(Hoặc đặt `export MELOO_CATALOG_SEED_ENABLED=true` trước khi chạy `./mvnw spring-boot:run`.)* Nếu backend đã chạy sẵn ở cổng `8080`, hãy dừng tiến trình cũ (`Ctrl+C`) trước khi chạy lệnh có cờ seed.
- **Các lần khởi động tiếp theo (sau khi DB đã có kho nhạc):**
  ```bash
  ./mvnw spring-boot:run
  ```

**Kiểm tra backend hoạt động (Health probes):**
- Liveness: `http://localhost:8080/actuator/health/liveness`
- Readiness: `http://localhost:8080/actuator/health/readiness`

**Các lệnh Maven thường dùng trong `backend/` (`backend/AGENTS.md`):**
- `./mvnw spotless:apply verify` — format mã nguồn, compile, chạy toàn bộ unit/integration test (Testcontainers PostgreSQL 17), kiểm tra Spring Modulith và ngưỡng JaCoCo `>= 80%` cho `com.meloo.*.domain.*`.
- `./mvnw spotless:check` — chỉ kiểm tra format.
- `./mvnw generate-sources` — sinh Spring API interfaces/DTOs từ `../contracts/openapi.yaml` (profile `generate-api` tự bật).

### Bước 4: Cài đặt & chạy Frontend

Mở **một terminal khác tại thư mục gốc repository** (giữ nguyên terminal backend đang chạy ở Bước 3), sau đó đi vào thư mục `frontend/` (đối chiếu `frontend/AGENTS.md` và `frontend/package.json`):

```bash
cd frontend
pnpm install --frozen-lockfile
```

- **Chạy kết nối backend local (`http://localhost:8080`):**
  ```bash
  pnpm dev
  ```
  Ứng dụng mở tại `http://localhost:5173` (Vite proxy sẵn `/api` và `/ws` sang backend `:8080`).
- **Chạy độc lập không cần backend (dùng MSW mock từ `contracts/examples/**`):**
  ```bash
  VITE_API_MOCK=true pnpm dev
  ```

**Các lệnh kiểm tra frontend trong `frontend/`:**

| Mục đích | Lệnh |
|---|---|
| Kiểm tra đầy đủ trước khi mở PR | `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build` |
| Chạy E2E Playwright (lần đầu cài `pnpm exec playwright install chromium`) | `pnpm e2e` |
| Sinh lại TypeScript types từ `contracts/openapi.yaml` | `pnpm gen:api` |
| Kiểm tra đủ khóa i18n `vi` / `en` | `python3 ../.claude/skills/meloo-qa-check/scripts/check-i18n-parity.py src/locales` |

### Bước 5: Dừng & dọn môi trường Local

Chạy từ **thư mục gốc repository** (nơi chứa đường dẫn `infra/docker-compose.yml`):

```bash
# Dừng PostgreSQL (giữ lại dữ liệu)
docker compose -f infra/docker-compose.yml down

# Dừng và XÓA toàn bộ volume dữ liệu local (chỉ dùng khi chủ động làm sạch)
docker compose -f infra/docker-compose.yml down --volumes
```

---

## 3. Bảng biến môi trường

> Toàn bộ biến dưới đây được đối chiếu trực tiếp với `.env.example`, `frontend/.env.example`, `backend/src/main/resources/application.yml`, `backend/src/main/resources/config/*.yml`, `FacebookOAuthProperties.java`, `infra/aws/env.prod.example`, `infra/compose/docker-compose.prod.yml` và `.github/workflows/deploy-backend.yml`.

### 3.1 Cơ sở dữ liệu & Local Docker Compose

| Biến môi trường | Bắt buộc | Mặc định / Mẫu | Mô tả |
|---|---|---|---|
| `POSTGRES_DB` | Local Compose | `meloo` | Tên database PostgreSQL local (`infra/docker-compose.yml`) |
| `POSTGRES_USER` | Local Compose | `meloo` | Tên user PostgreSQL local |
| `POSTGRES_PASSWORD` | Local Compose | `meloo` | Mật khẩu PostgreSQL local |
| `POSTGRES_PORT` | Local Compose | `5432` | Cổng host gắn với `127.0.0.1` |
| `DB_URL` | Có (Prod) | `jdbc:postgresql://localhost:5432/meloo` | JDBC URL tới PostgreSQL 17. Production thêm `?sslmode=require` |
| `DB_USERNAME` | Có (Prod) | `meloo` | Tài khoản kết nối DB (Prod: `meloo_admin`) |
| `DB_PASSWORD` | Có (Prod) | `meloo` | Mật khẩu kết nối DB (**secret**, chỉ đặt trong `.env` quyền `600`) |

### 3.2 Backend: Bảo mật, OAuth, Quản trị & Kho nhạc

| Biến môi trường | Thuộc tính Spring | Bắt buộc | Mặc định | Mô tả |
|---|---|---|---|---|
| `MELOO_CORS_ALLOWED_ORIGINS` | `meloo.cors.allowed-origins` | Có (Prod) | `http://localhost:5173` | Danh sách origin frontend được phép CORS, phân cách bằng dấu phẩy (vd. `https://meloo.id.vn`) |
| `MELOO_JWT_SECRET` | `meloo.identity.jwt.secret` | **Bắt buộc** | *(không có mặc định)* | Khóa bí mật ký JWT HS256, tối thiểu **32 byte (256-bit)**. Tạo trên Prod bằng `openssl rand -base64 48` |
| `MELOO_AUDIO_HMAC_SECRET` | `meloo.audio.hmac-secret` | **Bắt buộc** | *(không có mặc định)* | Khóa bí mật ký token phát nhạc mờ (`BR-01`, `MEL-135`), tối thiểu **32 byte**, **phải khác** `MELOO_JWT_SECRET` |
| `MELOO_COOKIE_SECURE` | `meloo.identity.cookie.secure` | Không | `true` | Cờ `Secure` cho refresh cookie `meloo_refresh`. Trên local HTTP có thể đặt `false` nếu cần test không HTTPS |
| `MELOO_GOOGLE_OAUTH_ENABLED` | `meloo.identity.oauth.enabled` | Không | `false` | Bật/tắt đăng nhập Google OAuth. Khi `false`, endpoint Google trả HTTP `501` |
| `MELOO_GOOGLE_CLIENT_ID` | `meloo.identity.oauth.client-id` | Khi bật Google | *(rỗng)* | Google OAuth Web Application Client ID |
| `MELOO_GOOGLE_CLIENT_SECRET` | `meloo.identity.oauth.client-secret` | Khi bật Google | *(rỗng)* | Google OAuth Client Secret (backend từ chối khởi động nếu bật mà thiếu) |
| `MELOO_SPA_ORIGIN` | `meloo.identity.oauth.spa-origin` | Khi bật OAuth | `http://localhost:5173` | Origin frontend (không kèm path) nhận chuyển hướng sau OAuth (Prod: `https://meloo.id.vn`) |
| `MELOO_IDENTITY_FACEBOOK_ENABLED` | `meloo.identity.facebook.enabled` | Không | `false` | Bật/tắt Facebook OAuth (Spring Boot relaxed binding từ `FacebookOAuthProperties`) |
| `MELOO_IDENTITY_FACEBOOK_CLIENT_ID` | `meloo.identity.facebook.client-id` | Khi bật Facebook | *(rỗng)* | Facebook App ID (redirect URI `{baseUrl}/api/v1/auth/oauth2/facebook/callback`) |
| `MELOO_IDENTITY_FACEBOOK_CLIENT_SECRET` | `meloo.identity.facebook.client-secret` | Khi bật Facebook | *(rỗng)* | Facebook App Secret (backend từ chối khởi động nếu bật mà thiếu) |
| `MELOO_ADMIN_EMAILS` | `meloo.admin.emails` | Khuyến nghị (Prod) | *(rỗng)* | Danh sách email bootstrap quyền `ADMIN`, phân cách dấu phẩy (`BR-28`) |
| `MELOO_ADMIN_BETA_START` | `meloo.admin.beta-start` | Tùy chọn | *(rỗng)* | Ngày mở beta (định dạng `YYYY-MM-DD`) để tính KPI *Quay lại ≥ 2 ngày (beta)* trên Dashboard |
| `MELOO_CATALOG_SEED_ENABLED` | `meloo.catalog.seed.enabled` | Không | `false` | Đặt `true` khi chạy nạp kho nhạc khởi tạo một lần |
| `MELOO_CATALOG_HEALTHCHECK_ENABLED` | `meloo.catalog.healthcheck.enabled` | Tùy chọn (Prod) | `false` | Bật job quét định kỳ vô hiệu hóa bài lỗi preview (`BR-27`); kèm `MELOO_CATALOG_HEALTHCHECK_CRON` (`0 0 3 * * *`) và `MELOO_CATALOG_HEALTHCHECK_BATCHSIZE` (`100`) |

### 3.3 Hạ tầng EC2, Reverse Proxy Caddy & Giám sát Sentry

| Biến môi trường | Phạm vi | Mặc định / Mẫu | Mô tả |
|---|---|---|---|
| `BACKEND_IMAGE` | EC2 `.env` | `ghcr.io/thaidevv/meloo-backend:latest` | Tag image backend trên GHCR (CD tự cập nhật sang `sha-<7 ký tự>` hoặc tag `v*`) |
| `API_DOMAIN` | EC2 `.env` / Caddy | *(bắt buộc)* vd. `api.meloo.id.vn` | Tên miền API để Caddy cấp phát SSL tự động |
| `ACME_EMAIL` | EC2 `.env` / Caddy | *(bắt buộc)* vd. `admin@meloo.vn` | Email nhận thông báo gia hạn chứng chỉ Let's Encrypt / ZeroSSL |
| `SENTRY_DSN` | Backend / EC2 `.env` | *(rỗng — tắt)* | DSN project Spring Boot trên Sentry (chỉ gửi lỗi 5xx, không PII) |
| `SENTRY_RELEASE` | Backend (`application.yml`) | `local` (Prod lấy từ `BACKEND_IMAGE`) | Nhãn release gửi lên Sentry |
| `SENTRY_ENVIRONMENT` | Backend (`application.yml`) | `development` (Prod: `production`) | Môi trường hiển thị trên Sentry |

> Ngoài ra `infra/compose/docker-compose.prod.yml` tự thiết lập sẵn trong container: `SPRING_PROFILES_ACTIVE=prod`, `SERVER_FORWARD_HEADERS_STRATEGY=native`, `SERVER_TOMCAT_REMOTEIP_HOST_HEADER=X-Forwarded-Host`, `JAVA_TOOL_OPTIONS=-XX:MaxRAMPercentage=60 -XX:+ExitOnOutOfMemoryError` và cấu hình Tomcat JSON access log dùng `%m` (không dùng `%r` để tránh lộ token phát nhạc).

### 3.4 Frontend (Vite & Vercel)

| Biến môi trường | Mặc định (`frontend/.env.example`) | Mô tả |
|---|---|---|
| `VITE_API_BASE_URL` | *(rỗng = same origin)* | Origin backend production (không có `/api`, ví dụ `https://api.meloo.id.vn`) |
| `VITE_WS_URL` | `/ws` | Đường dẫn/URL WebSocket STOMP (Prod: `wss://api.meloo.id.vn/ws`) |
| `VITE_API_MOCK` | `false` | Đặt `true` để chạy mock MSW từ `contracts/examples/**` (Vercel Preview tự bật qua `frontend/vercel.json`) |
| `VITE_FEATURE_FACEBOOK` | `false` | Bật nút **Đăng nhập bằng Facebook** trên giao diện (`SocialLoginButtons.tsx`). *Lưu ý: file `frontend/.env.example` hiện đang ghi tên cũ `VITE_FEATURE_FACEBOOK_LOGIN`; code thực tế đọc `VITE_FEATURE_FACEBOOK`.* |
| `VITE_PREVIEW` | `false` | Bật trang xem thư viện thành phần `/_ui` ngoài chế độ dev (Vercel Preview tự bật) |
| `VITE_SENTRY_DSN` | *(rỗng — tắt)* | DSN project React trên Sentry (chỉ khởi tạo trên production khi đủ cả DSN và release; không bao giờ đặt auth token Sentry vào biến `VITE_*`) |
| `VITE_SENTRY_RELEASE` | *(rỗng)* | Định dạng `meloo@<full-git-sha>` trên Vercel Production (`infra/monitoring/README.md`) |

### 3.5 GitHub Actions Secrets (CD Backend)

Cấu hình tại **Settings → Secrets and variables → Actions** cho workflow `.github/workflows/deploy-backend.yml`:

| Secret | Mô tả |
|---|---|
| `EC2_HOST` | Địa chỉ Elastic IP public của EC2 |
| `EC2_USER` | User SSH trên EC2 (mặc định `ubuntu`) |
| `EC2_SSH_KEY` | Toàn bộ nội dung private key (`.pem`) của EC2 |
| `EC2_SSH_KNOWN_HOSTS` | Public host key của EC2 phục vụ `StrictHostKeyChecking=yes` chống MITM |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION` | Thông tin IAM tối thiểu cho phép mở/thu hồi tạm rule SSH cổng 22 của GitHub runner |
| `EC2_SECURITY_GROUP_ID` | Security Group ID (`sg-...`) của `meloo-ec2-sg` |

---

## 4. Triển khai Backend lên AWS (EC2 + RDS + Caddy + Docker Compose)

Chi tiết từng nút bấm trên AWS Console nằm trong runbook [`docs/runbooks/aws-setup.md`](../runbooks/aws-setup.md) và [`infra/compose/README.md`](../../infra/compose/README.md). Dưới đây là trình tự chuẩn hóa (toàn bộ tài nguyên đặt tại region **`ap-southeast-1` — Singapore**).

> **Lưu ý về chi phí & AWS Free Tier:** Quyền lợi miễn phí phụ thuộc vào gói tài khoản, số dư credit và thời hạn Free Tier của từng tài khoản AWS ([AWS Free Tier](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html)). Ngoài định mức giờ IPv4 miễn phí (nếu có), địa chỉ **IPv4 công khai** (gồm cả Elastic IP đang gắn vào EC2 lẫn khi để trống) có mức phí **`$0.005/giờ`** theo biểu giá [AWS VPC Pricing](https://aws.amazon.com/vpc/pricing/). Luôn bật AWS Budget $1.00 ở bước 1 để theo dõi sát chi phí thực tế.

### 4.1 Chuẩn bị hạ tầng AWS & DNS

1. **Tạo AWS Budget cảnh báo $1.00 USD** (80% actual, 100% actual, 100% forecasted):
   ```bash
   ./infra/aws/setup-budget.sh your-email@example.com
   ```
2. **Tạo 2 Security Groups** trong cùng Default VPC (`./infra/aws/setup-security-groups.sh`):
   - `meloo-ec2-sg`: Inbound TCP `80` (`0.0.0.0/0`), TCP `443` (`0.0.0.0/0`), TCP `22` (**chỉ `My IP`**, tuyệt đối không mở `0.0.0.0/0` và **không mở cổng `8080`**).
   - `meloo-rds-sg`: Inbound TCP `5432` **chỉ từ `meloo-ec2-sg`**, không mở ra Internet.
3. **Khởi tạo EC2 `meloo-ec2-prod`:**
   - Ubuntu Server 24.04 LTS (`x86_64`), loại **`t3.micro`**, ổ cứng `25 GiB` `gp3`, gán `meloo-ec2-sg` và cấp 1 **Elastic IP** cố định.
   - Copy và chạy script bootstrap (tạo **Swap 2 GB**, cài Docker + Compose, giới hạn log Docker `10m × 3`, tạo `/opt/meloo`):
     ```bash
     scp -i ~/.ssh/meloo-ec2-key.pem infra/aws/setup-ec2.sh ubuntu@<ELASTIC_IP>:~/
     ssh -i ~/.ssh/meloo-ec2-key.pem ubuntu@<ELASTIC_IP> "chmod +x ~/setup-ec2.sh && sudo ~/setup-ec2.sh"
     ```
   - Kiểm tra sau bootstrap: `free -h` (Swap `2.0Gi`), `docker compose version`, `cat /etc/docker/daemon.json`.
4. **Khởi tạo AWS RDS PostgreSQL 17 (`meloo-prod-db`):**
   - Engine PostgreSQL `17.x`, mẫu Free tier (tùy điều kiện tài khoản), `db.t4g.micro` hoặc `db.t3.micro`, `20 GiB` (tắt *storage autoscaling*), **Public access = No**, VPC SG = `meloo-rds-sg`, database khởi tạo `meloo`, bật **Automated backups (7 days)** và mã hóa.
   - Kiểm tra thông mạng từ EC2: `nc -zv <RDS_ENDPOINT> 5432` (phải báo `succeeded!`; từ máy local phải bị timeout/refused).
5. **Cấu hình Cloudflare DNS:**
   - Bản ghi `A`/`CNAME` cho `@` trỏ về Vercel (**DNS only — đám mây xám**).
   - Bản ghi `A` cho `api` trỏ về `<ELASTIC_IP>` (**DNS only — đám mây xám**) để Caddy giải quyết HTTP-01 ACME challenge và luôn nhận đúng IP socket thật của client (`header_up X-Forwarded-For {remote_host}` trong `infra/caddy/Caddyfile`, không cấu hình `trusted_proxies` — bảo vệ rate-limit tạo khách 5 req/giờ/IP).

### 4.2 Cấu hình `/opt/meloo` & khởi chạy dịch vụ trên EC2

1. Đồng bộ file cấu hình từ máy local lên `/opt/meloo` trên EC2:
   ```bash
   scp -i ~/.ssh/meloo-ec2-key.pem infra/caddy/Caddyfile ubuntu@<ELASTIC_IP>:/opt/meloo/
   scp -i ~/.ssh/meloo-ec2-key.pem infra/compose/docker-compose.prod.yml ubuntu@<ELASTIC_IP>:/opt/meloo/docker-compose.yml
   scp -i ~/.ssh/meloo-ec2-key.pem infra/aws/env.prod.example ubuntu@<ELASTIC_IP>:/opt/meloo/
   ```
   *(Dùng `infra/compose/docker-compose.prod.yml` thay cho bản bootstrap ban đầu `infra/aws/docker-compose.prod.yml` ở [`aws-setup.md`](../runbooks/aws-setup.md) để đồng nhất với bản CD hiện hành đã tích hợp Sentry và Tomcat JSON access log.)*
2. Trên EC2, tạo `/opt/meloo/.env` từ `env.prod.example`, điền RDS endpoint, mật khẩu, tên miền `API_DOMAIN`, `ACME_EMAIL`, `MELOO_CORS_ALLOWED_ORIGINS`, hai khóa ngẫu nhiên khác nhau (`openssl rand -base64 48`) cho `MELOO_JWT_SECRET` và `MELOO_AUDIO_HMAC_SECRET`, cùng cấu hình Google OAuth (nếu bật) và `SENTRY_DSN` (nếu bật). Sau đó khóa quyền file:
   ```bash
   cd /opt/meloo
   cp env.prod.example .env
   nano .env
   chmod 600 /opt/meloo/.env
   ```
   - **Truyền biến bổ sung bền vững qua CD (`docker-compose.override.yml`):** `infra/compose/docker-compose.prod.yml` khai báo tường minh từng biến trong mục `environment:` (hiện chuyển tiếp sẵn `DB_*`, `MELOO_CORS_ALLOWED_ORIGINS`, `MELOO_JWT_SECRET`, `MELOO_AUDIO_HMAC_SECRET`, nhóm `MELOO_GOOGLE_*`, `MELOO_SPA_ORIGIN`, `SENTRY_DSN`). **Không** sửa trực tiếp `/opt/meloo/docker-compose.yml` vì mỗi lần CD chạy sẽ chép đè file này (`.github/workflows/deploy-backend.yml`). Khi cần bật `MELOO_ADMIN_EMAILS`, `MELOO_ADMIN_BETA_START`, Facebook OAuth hoặc job kiểm tra preview trên EC2, khai báo giá trị trong `/opt/meloo/.env` rồi tạo thêm `/opt/meloo/docker-compose.override.yml` (Docker Compose tự gộp và CD không ghi đè):
     ```yaml
     services:
       backend:
         environment:
           - MELOO_ADMIN_EMAILS=${MELOO_ADMIN_EMAILS:-}
           - MELOO_ADMIN_BETA_START=${MELOO_ADMIN_BETA_START:-}
           - MELOO_IDENTITY_FACEBOOK_ENABLED=${MELOO_IDENTITY_FACEBOOK_ENABLED:-false}
           - MELOO_IDENTITY_FACEBOOK_CLIENT_ID=${MELOO_IDENTITY_FACEBOOK_CLIENT_ID:-}
           - MELOO_IDENTITY_FACEBOOK_CLIENT_SECRET=${MELOO_IDENTITY_FACEBOOK_CLIENT_SECRET:-}
           - MELOO_CATALOG_HEALTHCHECK_ENABLED=${MELOO_CATALOG_HEALTHCHECK_ENABLED:-false}
     ```
   - **Nếu bật Google OAuth (`MEL-113`):** Tạo OAuth Client loại **Web application** trên Google Cloud Console với Authorized redirect URI `https://<API_DOMAIN>/api/v1/auth/oauth2/google/callback`, đặt `MELOO_GOOGLE_OAUTH_ENABLED=true`, `MELOO_GOOGLE_CLIENT_ID`, `MELOO_GOOGLE_CLIENT_SECRET`, `MELOO_SPA_ORIGIN=https://<domain-frontend>`. Lưu ý bootstrap `ADMIN` qua `MELOO_ADMIN_EMAILS` yêu cầu đăng nhập bằng tài khoản **Google** có email đã xác minh (`emailVerified = true`; Facebook Login không kích hoạt bootstrap admin).
3. **Đăng nhập GHCR & khởi động dịch vụ lần đầu:**
   Package `ghcr.io/thaidevv/meloo-backend` hiện ở chế độ private (kéo ẩn danh trả HTTP `401`). Chọn một trong hai cách trên EC2 mới:
   - **Cách A (khởi chạy thủ công trên EC2):** Đăng nhập GHCR bằng token có quyền `read:packages` (đối chiếu [`aws-setup.md`](../runbooks/aws-setup.md)) rồi khởi chạy Compose:
     ```bash
     echo "$GHCR_TOKEN" | docker login ghcr.io -u <github-user> --password-stdin
     cd /opt/meloo
     docker compose up -d
     docker compose ps
     ```
   - **Cách B (để CD triển khai lần đầu):** Khởi động riêng Caddy trước (`docker compose up -d --no-deps caddy`) để kiểm chứng SSL, sau đó chạy workflow **Deploy Backend** trên GitHub Actions — workflow tự đăng nhập GHCR bằng `GITHUB_TOKEN`, đồng bộ `docker-compose.yml` + `deploy-ec2.sh` và khởi động `backend`.
4. **Nạp kho nhạc Production một lần (sau khi Flyway chạy đủ toàn bộ migration `V1`–`V14`):**
   Đứng tại `/opt/meloo`, dùng `docker compose run --rm --no-deps backend` với hai cờ seed và `--server.port=0` để dùng đúng `BACKEND_IMAGE`, mạng Docker và biến môi trường của service `backend`:
   ```bash
   cd /opt/meloo
   docker compose run --rm --no-deps backend \
     --meloo.catalog.seed.enabled=true \
     --meloo.catalog.seed.exit-after-seed=true \
     --server.port=0
   ```
   > **Lưu ý kỹ thuật:** **Không** dùng `--spring.main.web-application-type=none` (lệnh cũ trong [`catalog-seed.md`](../runbooks/catalog-seed.md) bị lỗi `exit 1` vì `IdentityController` yêu cầu bean `HttpServletRequest` khi khởi động). Dùng `--server.port=0` cho phép Spring Boot khởi động web context tạm trên cổng ngẫu nhiên, chạy xong `CatalogSeedRunner` và thoát sạch `exit 0` mà không đụng cổng `8080` của container đang chạy. Nếu dùng `docker run` độc lập thay cho `docker compose run`, phải chỉ định đầy đủ `--network`, `--env-file /opt/meloo/.env`, đúng tag `${BACKEND_IMAGE}` và `--server.port=0`.

### 4.3 Triển khai tự động (CD) & Rollback qua GitHub Actions

Workflow `.github/workflows/deploy-backend.yml` tự kích hoạt khi push lên nhánh `main` (nếu có thay đổi trong `backend/**`, `contracts/**`, `infra/**`, `.github/workflows/deploy-*.yml`), khi gắn tag `v*`, hoặc chạy thủ công qua `workflow_dispatch` (nếu chạy thủ công từ nhánh khác `main` bắt buộc đặt đầu vào `force_deploy=true`):
1. **Build & Push (`build-and-push`):** Build Docker image multi-stage từ `backend/Dockerfile` và đẩy lên GHCR với tag `sha-<7 ký tự>` (và `latest` trên `main`, hoặc tag `v*`).
2. **Mở SSH tạm cho runner (`allow-ssh`):** Lấy IP public của GitHub runner, mở tạm TCP `22` trong `EC2_SECURITY_GROUP_ID`, và chạy bước dọn dẹp `Revoke temporary SSH ingress` với điều kiện `if: always() && steps.allow-ssh.outputs.cleanup == 'true'` (nếu gọi AWS API thu hồi gặp lỗi, người vận hành kiểm tra và xóa thủ công rule dư trong `meloo-ec2-sg`).
3. **Đồng bộ & chạy `infra/compose/deploy-ec2.sh`:** Copy `infra/compose/docker-compose.prod.yml` (ghi đè `/opt/meloo/docker-compose.yml`, không chạm `docker-compose.override.yml`) và `deploy-ec2.sh` lên `/opt/meloo/`, lưu `PREV_IMAGE`, cập nhật `BACKEND_IMAGE` trong `.env`, kéo image mới, khởi động lại `backend`, và thăm dò `/actuator/health` tối đa **150 giây** (30 lần × 5 giây).
   - **Phạm vi rollback của `deploy-ec2.sh`:** Lỗi ở bước `docker compose pull` chỉ hoàn tác `BACKEND_IMAGE` trong `.env`; lỗi ở `docker compose up -d backend` hoặc quá hạn health check 150 giây sẽ hoàn tác `.env`, kéo và khởi động lại `PREV_IMAGE` rồi thoát lỗi (`exit 1`). Lệnh cuối `docker compose up -d --remove-orphans` chỉ chạy sau khi health check đã xanh (nằm ngoài nhánh rollback).

---

## 5. Triển khai Frontend lên Vercel

1. **Kết nối dự án trên Vercel:** Import repository GitHub của Meloo và đặt **Root Directory** = **`frontend`** (để Vercel đọc `frontend/vercel.json` và `frontend/package.json`). Giữ bật tùy chọn **Include source files outside of the Root Directory** (Vercel bật mặc định cho dự án mới, xem [Vercel Monorepos FAQ](https://vercel.com/docs/monorepos/monorepo-faq#can-i-share-source-files-between-projects-are-shared-packages-supported)) vì mã preview mock import dữ liệu mẫu từ `../contracts/examples/**`.
2. **Cơ chế Build & Routing (`frontend/vercel.json`):**
   - Framework preset: `vite`.
   - `buildCommand`:
     ```bash
     if [ "$VERCEL_ENV" = "preview" ]; then VITE_API_MOCK=true VITE_PREVIEW=true pnpm build; else pnpm build; fi
     ```
     Nhờ đó mỗi PR có bản **Preview độc lập** dùng MSW (`VITE_API_MOCK=true`), còn **Production** (nhánh `main`) build sạch kết nối tới backend thật.
   - **SPA Fallback Rewrites:** `/(.*)` → `/index.html` để mọi route động (`/r/:code`, `/solo/:matchId`, `/admin/**`, `/profile/matches/:matchId`) tải lại trang không bị 404.
   - **Security Headers gắn sẵn:** `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`.
3. **Biến môi trường trên Vercel (Project Settings → Environment Variables):**
   - **Production:**
     - `VITE_API_BASE_URL` = `https://<API_DOMAIN>` (ví dụ `https://api.meloo.id.vn`)
     - `VITE_WS_URL` = `wss://<API_DOMAIN>/ws`
     - `VITE_API_MOCK` = `false`
     - `VITE_FEATURE_FACEBOOK` = `false` (chỉ bật `true` khi Facebook OAuth backend đã hoàn tất)
     - `VITE_SENTRY_DSN` = *(DSN React Sentry)* và `VITE_SENTRY_RELEASE` = `meloo@<full-git-sha>` (nếu bật giám sát)
   - **Preview:** Mặc định chạy chế độ mock theo `buildCommand` của `frontend/vercel.json`, không đặt DSN Sentry production.
4. **Gắn tên miền tùy chỉnh:** Thêm domain chính (ví dụ `meloo.id.vn`) trong Vercel Domains và trỏ bản ghi DNS tương ứng trên Cloudflare ở chế độ **DNS only (đám mây xám)** để Vercel tự cấp chứng chỉ SSL.

---

## 6. Kiểm tra nghiệm thu, Giám sát & Sao lưu

### 6.1 Kiểm tra nghiệm thu sau triển khai

| Hạng mục | Lệnh / Cách kiểm tra | Kết quả mong đợi |
|---|---|---|
| **Caddy HTTPS & Health** | `curl -fsS https://<API_DOMAIN>/actuator/health` | HTTP `200`, JSON `{"status":"UP"}` (không lộ `details`) |
| **Đóng kín cổng 8080** | `curl -m 3 http://<ELASTIC_IP>:8080/actuator/health` | `Connection refused` hoặc timeout |
| **Chống giả mạo IP (`MEL-127`)** | Chạy vòng 6 request `POST /api/v1/auth/guest` với header `X-Forwarded-For` giả khác nhau (chi tiết mục 4.1 [`aws-setup.md`](../runbooks/aws-setup.md)) | 5 lần đầu `201`, lần 6 trả `429 Too Many Requests` |
| **Quyền file `.env`** | Trên EC2: `stat -c "%a" /opt/meloo/.env` | Đúng `600` |
| **Google OAuth redirect** *(khi đã bật `MELOO_GOOGLE_OAUTH_ENABLED=true`)* | `curl -sS -D - -o /dev/null 'https://<API_DOMAIN>/api/v1/auth/oauth2/google?mode=login&returnTo=%2Fquick-match'` | HTTP `302` sang `accounts.google.com` với đúng `redirect_uri` *(mặc định khi tắt Google OAuth trả HTTP `501` theo [`infra/compose/README.md`](../../infra/compose/README.md))* |

### 6.2 Giám sát, Sao lưu & Dọn dẹp tài nguyên

- **Giám sát lỗi & Uptime ([`infra/monitoring/README.md`](../../infra/monitoring/README.md)):**
  - **Sentry:** Gói Developer miễn phí cho 2 project React và Spring Boot; chỉ ghi lỗi đã lọc theo allowlist (tắt tracing, replay, breadcrumbs và PII).
  - **UptimeRobot:** HTTP(S) monitor tới `https://<API_DOMAIN>/actuator/health`, chu kỳ **5 phút**, bật xác minh HTTPS và cảnh báo email down/recovery (mục tiêu sẵn sàng `NFR-14` `>= 99%`).
  - **Log Docker:** Giới hạn `max-size: 10m`, `max-file: 3` cho mỗi service (~60 MB tổng cho backend + Caddy).
- **Sao lưu & Khôi phục RDS ([`docs/runbooks/backup-restore.md`](../runbooks/backup-restore.md)):**
  - Automated backups **7 ngày**, khung giờ `18:00–18:30 UTC` (`01:00–01:30` giờ Việt Nam).
  - Mục tiêu khôi phục (`NFR-15`): **RTO ≤ 60 phút**, **RPO ≤ 24 giờ** (diễn tập restore trên instance riêng `meloo-restore-drill-<date>`, không ghi đè DB gốc).
- **Dọn dẹp tài nguyên khi kết thúc môn học:** Theo mục 6 [`docs/runbooks/aws-setup.md`](../runbooks/aws-setup.md), xóa theo thứ tự: RDS instance → Terminate EC2 → **Release Elastic IP** (tránh tiếp tục bị tính phí IPv4 công khai `$0.005/giờ` sau khi hủy máy chủ) → Security Groups (`meloo-rds-sg` trước rồi `meloo-ec2-sg`) → AWS Budget.

---

## 7. Câu hỏi bảo vệ

1. **Vì sao tên miền `api` trên Cloudflare để chế độ *DNS only (đám mây xám)* thay vì bật Cloudflare Proxy?**
   Để Caddy nhận trực tiếp ACME HTTP-01 challenge qua cổng 80 khi cấp/gia hạn SSL, đồng thời nhận đúng IP socket thật của client (`{remote_host}`) rồi ghi đè `X-Forwarded-For` — ngăn chặn giả mạo header để vượt rate-limit tạo khách 5 lần/giờ/IP (`MEL-127`). Nếu sau này bật Cloudflare Proxy, phải cấu hình bổ sung `trusted_proxies` trong `Caddyfile` và `server.tomcat.remoteip.internal-proxies` ở backend.
2. **Vì sao `MELOO_JWT_SECRET` và `MELOO_AUDIO_HMAC_SECRET` bắt buộc phải là hai chuỗi bí mật khác nhau?**
   Tách biệt khóa giúp giới hạn phạm vi ảnh hưởng (key isolation): khóa JWT dùng cho phiên xác thực người dùng, còn khóa Audio HMAC dùng ký token mờ ngắn hạn (2 phút) bảo vệ đường dẫn đoạn preview nhạc. Lộ hoặc xoay vòng một khóa không làm ảnh hưởng khóa còn lại (`MEL-135`).
3. **Chuyện gì xảy ra nếu lần deploy backend mới lên EC2 bị lỗi khởi động hoặc hỏng kết nối DB?**
   Script `infra/compose/deploy-ec2.sh` lưu sẵn tag image trước đó (`PREV_IMAGE`). Nếu `docker compose pull` lỗi, script hoàn tác `BACKEND_IMAGE` trong `.env`. Nếu `docker compose up -d backend` lỗi hoặc `/actuator/health` không đạt `healthy`/`UP` trong 150 giây (30 × 5 giây), script tự động ghi lại `PREV_IMAGE` vào `.env`, kéo và khởi động lại bản cũ ổn định rồi trả mã thoát lỗi để GitHub Actions báo đỏ.
4. **Vì sao `frontend/vercel.json` phân nhánh `buildCommand` giữa `preview` và `production`?**
   Để mỗi Pull Request có một bản Vercel Preview chạy độc lập với MSW (`VITE_API_MOCK=true VITE_PREVIEW=true`), giúp review giao diện ngay mà không phụ thuộc vào backend production hay dữ liệu thật; còn nhánh `main` build sạch cho production kết nối thẳng tới backend AWS.

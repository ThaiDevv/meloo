# Báo cáo rà soát bảo mật OWASP (SEC-01 · MEL-92)

- Ngày rà soát: 02/12/2026 (cập nhật sau review vòng 1 ngày 03/12/2026) · Mã nguồn: `origin/main` tại `c86d473` (đã gồm MEL-93, MEL-94, MEL-95, MEL-114; riêng `c86d473` MEL-95 chỉ thêm tài liệu kinh doanh `docs/business/06-business-plan.md`, không thay đổi bề mặt tấn công).
- Tác giả: Antigravity · Reviewer: Codex · Mức review: audit (toàn repo).
- Ghi chú tiếp quản: báo cáo được kiểm chứng phản biện độc lập trực tiếp trên mã nguồn, đối chiếu hợp đồng, chạy lại toàn bộ lệnh kiểm tra tĩnh/phụ thuộc và PoC thực nghiệm ngoài repo, hoàn thiện từ bản nháp ban đầu của phiên Claude trước khi chạm hạn mức.
- **Chính sách công bố an toàn (repo công khai)**: Repository `ThaiDevv/meloo` có chế độ hiển thị `PUBLIC`. Để tránh lộ kịch bản khai thác trước khi các lỗ hổng được vá qua **MEL-97 (BUG-00)**, bản báo cáo công khai này chỉ trình bày danh mục bề mặt tấn công, ma trận kiểm tra OWASP, mô tả nguyên nhân gốc ở mức phòng thủ, tác động, hướng khắc phục và tiêu chí test hồi quy. Toàn bộ bước tái hiện chi tiết, payload kiểm chứng, kết quả PoC thực nghiệm và bản nháp ticket Jira nội bộ được lưu cục bộ (không commit) tại `_workspace/MEL-92/private-audit-evidence.md` để Product Owner trực tiếp tạo ticket trên Jira.
- Phạm vi: chỉ đọc code và chạy lệnh kiểm tra; không sửa bất kỳ file code hay cấu hình nào.
- Cách đọc: mục 1 là danh mục bề mặt tấn công, mục 2 là checklist OWASP Top 10 (2021), mục 3 là ma trận kiểm tra truy vết theo từng REST operation (66 + route framework) và từng STOMP destination (19), mục 4 là tổng hợp lỗi đã xác nhận (mức phòng thủ), mục 5 là phần đã kiểm tra và bác bỏ, mục 6 là giới hạn đã biết và câu hỏi cần xác minh thêm, mục 7 là bảng tóm tắt điều phối sang MEL-97 (BUG-00), mục 8 là phụ lục lệnh kiểm tra.

## 0. Tóm tắt

| Mức | Số lỗi đã xác nhận | Mã |
|---|---|---|
| Critical | 0 | |
| High | 2 | BUG-A, BUG-B |
| Medium | 3 | BUG-C, BUG-D, BUG-F |
| Low | 4 | BUG-E, BUG-G, BUG-H, BUG-I |

Kết luận ngắn:
- Nền tảng bảo mật tổng thể tốt: mặc định `denyAll` cho cả HTTP và STOMP, khóa quyền theo từng module (`ModuleSecurityRules`), kiểm quyền sở hữu tài nguyên ở tầng dữ liệu (solo, lịch sử trận, daily), quyền admin đối chiếu lại CSDL (`AdminAccess`), token âm thanh HMAC-SHA256 so sánh hằng thời gian và ràng buộc vòng + người chơi + mức + hạn 2 phút, refresh token lưu SHA-256 và xoay vòng theo family, OAuth state mã hóa AES-GCM có AAD, log JSON dùng danh sách mẫu tĩnh (`SafeJsonLogFormatter`), đáp án không lộ qua REST, sự kiện STOMP hay log trước khi vòng kết thúc.
- Các lỗi ưu tiên xử lý trong **MEL-97 (BUG-00)**:
  - **High (2)**: **BUG-A** (kẽ hở chuẩn hóa đích lệnh STOMP khiến mốc thời gian nhận lệnh gameplay có thể lệch khỏi đồng hồ server), **BUG-B** (kênh phụ dò đáp án qua bộ lọc tin nhắn chat trong vòng đang chạy).
  - **Medium (3)**: **BUG-C** (tạo phòng không giới hạn, phòng ma không được dọn gây suy giảm tài nguyên), **BUG-D** (khóa tài khoản BR-28 và xóa tài khoản MEL-84 chưa chấm dứt phiên STOMP đã mở; với khóa tài khoản, access token còn hạn vẫn dùng được ở một số REST endpoint), **BUG-F** (phụ thuộc có advisory đã công bố, nổi bật là các CVE WebSocket trên embedded Tomcat `11.0.24` gồm `CVE-2026-77791` mức Important và `CVE-2026-79677` mức Moderate).
  - **Low (4)**: **BUG-E** (thiếu CSP và `Permissions-Policy` phía frontend), **BUG-G** (thiếu rate limit ở một số endpoint REST và lệnh STOMP), **BUG-H** (bộ chặn rò đáp án chat bỏ qua tiêu đề thuần phi Latin), **BUG-I** (rời phòng tự nguyện chưa thu hồi subscription STOMP).
- Không phát hiện lỗi IDOR/BOLA, nâng quyền USER/GUEST lên ADMIN, giả mạo JWT/HMAC, XSS phía frontend, hay người ngoài subscribe/gửi lệnh vào phòng không thuộc về mình.
- Kiểm chứng phản biện (tự kiểm chứng độc lập bằng đọc mã nguồn, truy vấn OSV/Apache/pnpm audit và chạy PoC ngoài repo trên lớp thật): 9 lỗi được xác nhận (`confirmed`), 17 nghi vấn đã kiểm tra và bác bỏ kèm dòng code chặn lỗi (mục 5).

Quy ước kết quả trong các bảng: **Đạt** = không thấy lỗi; **Phát hiện lỗi** = có lỗi đã xác nhận (mã BUG-x); **Giới hạn đã biết** = chấp nhận được hoặc đã có ADR/BR, ghi để theo dõi.

## 1. Danh mục (inventory)

Công cụ dùng để lập danh mục: `git ls-files`, `git grep`, đọc `contracts/openapi.yaml` và `contracts/asyncapi.yaml`, `python3 .claude/skills/meloo-qa-check/scripts/stomp-destinations.py`, `./mvnw -o dependency:list`, `pnpm audit`, `pnpm audit --prod`, OSV (`api.osv.dev`), trang advisory chính thức Apache Tomcat 11 (`https://tomcat.apache.org/security-11.html`), và PoC thực nghiệm ngoài repo.

### 1.1 REST (66 operation trong `contracts/openapi.yaml`) và route do framework / hạ tầng cung cấp

Luật truy cập nằm ở 10 lớp cài đặt `ModuleSecurityRules` (`IdentitySecurityRules`, `CatalogSecurityRules`, `GameSecurityRules`, `AudioSecurityRules`, `RoomLobbySecurityRules`, `RoomSecurityRules`, `ProgressionSecurityRules`, `AchievementSecurityRules`, `DailySecurityRules`, `AdminConfiguration`), gom trong `SecurityConfig.securityFilterChain` (`backend/src/main/java/com/meloo/shared/config/SecurityConfig.java:56-93`), kết thúc bằng `requests.anyRequest().denyAll()` (dòng 72).

Đối chiếu hợp đồng ↔ mã nguồn: đủ 66 operation trong `contracts/openapi.yaml` đều ánh xạ đúng 8 controller triển khai interface sinh từ OpenAPI (`IdentityApi`, `CatalogApi`, `GameApi`, `AudioApi`, `RoomApi`, `ProgressionApi`, `DailyApi`, `AdminApi`) hoặc bộ lọc Spring Security OAuth2 (`IdentitySecurityRules.java:45-70`). Ngoài 66 operation của hợp đồng, hệ thống còn có các route do hạ tầng và framework Spring Boot / Spring Security đăng ký như bảng dưới (cần tính vào bề mặt tấn công vì một số bộ lọc chạy **trước** `AuthorizationFilter`):

| Route framework / hạ tầng | Nguồn đăng ký | Quy tắc / hành vi thực tế | Đánh giá |
|---|---|---|---|
| `/actuator` (trang khám phá mặc định) | `application.yml:36-45` (giữ mặc định discovery của Spring Boot Actuator) | Không có rule mở → bị chặn bởi `anyRequest().denyAll()` (`SecurityConfig.java:67-72`) | Đạt (bị chặn bởi `denyAll`) |
| `/actuator/health/**` | `SecurityConfig.java:67`, `application.yml:36-45` | `permitAll`, `show-details: never` | Đạt (chỉ probe sống/sẵn sàng, không lộ chi tiết) |
| `/actuator/info` | `application.yml:40` (`exposure.include: health,info`) | Không có rule mở → bị chặn bởi `anyRequest().denyAll()` (`SecurityConfig.java:67-72`) | Đạt (bị chặn bởi `denyAll`) |
| `GET /ws` | `RoomSecurityRules.java:20`, `RoomRealtimeConfiguration.java:58` | `permitAll` nâng cấp HTTP → WebSocket; `setAllowedOrigins` theo `MELOO_CORS_ALLOWED_ORIGINS`; xác thực Bearer JWT tại STOMP `CONNECT` | Phát hiện lỗi (WebSocket DoS ở embedded Tomcat `11.0.24`: **BUG-F**) |
| `DispatcherType.ERROR` (`/error`) | `SecurityConfig.java:68`, `application.yml:47-50` | `permitAll` cho luồng dispatch lỗi nội bộ; `include-message/stacktrace: never` | Đạt (không lộ stack trace; truy cập trực tiếp `/error` bị `denyAll`) |
| `/logout` (mặc định Spring Security) | `SecurityConfig.java:56-58` (không gọi `.logout(AbstractHttpConfigurer::disable)`) | `LogoutFilter` mặc định của Spring Security 7 chạy **trước** `AuthorizationFilter`; vì `csrf.disable()` (`:58`) nên khớp nhiều phương thức HTTP và xử lý trước `anyRequest().denyAll()`. Không xóa `meloo_refresh` cookie của Meloo (chỉ clear `SecurityContext` rỗng) | Giới hạn đã biết (nên tắt `http.logout(AbstractHttpConfigurer::disable)` để bề mặt khớp hoàn toàn hợp đồng — mục 6) |

Lưu ý về `/login`: `SecurityConfig.java:60-64` đặt `AuthenticationEntryPoint` tường minh, còn `DefaultLoginPageConfigurer` của Spring Security 7.1.1 chỉ cài `DefaultLoginPageGeneratingFilter` khi entry point là `null` (kể cả khi bật `oauth2Login`), nên `/login` không được framework đăng ký và rơi xuống `anyRequest().denyAll()`.

Chi tiết kiểm tra từng operation trong 66 REST operation được liệt kê đầy đủ tại **mục 3.1**.

### 1.2 STOMP: 19 destination trong `contracts/asyncapi.yaml` (12 gửi, 5 topic, 2 hàng đợi riêng)

`python3 .claude/skills/meloo-qa-check/scripts/stomp-destinations.py` báo 19 destination trong hợp đồng, 27 chỗ dùng trong code và 4 dòng "LỆCH": `/app/rooms/**`, `/topic/rooms/**`, `/user/queue/**` (`RoomSecurityRules.java:26-28`) và tiền tố `/queue` (`RoomEventPublisher.java:26`). Đây là mẫu glob bảo mật và tiền tố broker, không phải destination phát sinh ngoài hợp đồng; mọi `@MessageMapping` và publisher thực tế đều khớp `contracts/asyncapi.yaml`. Riêng 2 destination voice chat cũ (`/app/rooms/{roomId}/rtc`, `/topic/rooms/{roomId}/rtc`) còn trong `contracts/asyncapi.yaml:154,239` cùng hằng `RoomTopic.RTC` ở `RoomEventPublisher.java:39` (xem mục 3.2 và mục 6).

Thứ tự interceptor trên kênh inbound (`RoomMatchIngress.java:35-37`, `SecurityConfig.java:136-142`): `RoomMatchIngress` (đóng dấu thời gian nhận lệnh gameplay) → `RoomStompChannelInterceptor` (xác thực JWT ở `CONNECT`, kiểm thành viên ở `SEND`/`SUBSCRIBE`) → `SecurityContextChannelInterceptor` → `AuthorizationChannelInterceptor` (`simpMessageDestMatchers`, `simpSubscribeDestMatchers`, kết thúc bằng `anyMessage().denyAll()`, `SecurityConfig.java:116-134`).

Chi tiết kiểm tra từng destination trong 19 destination được liệt kê đầy đủ tại **mục 3.2**.

### 1.3 Cấp, đổi, xóa token và phiên

| Điểm | Cơ chế | Bằng chứng |
|---|---|---|
| Access JWT | HS256, hạn 15 phút, claim `sub`, `role`, `kind`, `nickname`; secret ≥ 32 byte bắt buộc khi khởi động | `JwtTokenService.java:38-60`, `IdentityProperties.java:43-48`, `IdentitySecurityConfiguration.java:29-49` |
| Refresh token | 256 bit ngẫu nhiên (`SecureRandom`), lưu SHA-256 hex, xoay vòng theo `familyId`, phát hiện dùng lại (thu hồi cả family), grace 10 giây cho race | `RefreshTokenService.java:56-70,95-174` |
| Cookie refresh | `HttpOnly`, `Secure` (mặc định `true`), `SameSite=Lax`, `Path=/api/v1/auth`, hạn 30 ngày | `IdentityController.java:180-198`, `config/identity.yml:8-14` |
| OAuth Google/Facebook | State + PKCE mã hóa AES-GCM trong cookie 5 phút (`OAuthStateRepository.java:33,68-135`); email Google bắt buộc `email_verified`; Facebook không được lập admin hay chiếm tài khoản qua email; `returnTo` chỉ đường dẫn tương đối | `OAuthLoginSupport.java:68-77,116-128`, `OAuthAccountService.java:114-146,216-218` |
| Token âm thanh | HMAC-SHA256, 41 byte payload + 32 byte chữ ký = 73 byte, hạn ≤ 2 phút (+ 30 giây skew), so sánh `MessageDigest.isEqual`, secret độc lập JWT, từ chối khóa `change-me-` | `AudioTokenCodec.java:39-68,90-145`, `AudioServiceImpl.java:52-66` |
| Khóa tài khoản (admin) | Đổi `status=LOCKED` và thu hồi toàn bộ refresh token hiện hành (`tokens.revokeAllForUser` → lần refresh bằng token đã thu hồi trả `401 UNAUTHORIZED`) | `UserAccountsService.java:195-209`, `RefreshTokenService.java:110-128` (hiệu lực với STOMP/access token: **BUG-D**) |
| Xóa tài khoản (MEL-84, MEL-114) | Ẩn danh hóa, tự tham chiếu `mergedIntoId = id`, đặt `status=LOCKED`, xóa `auth_identity` và `refresh_token` (`AccountDeletionService.java:92-95`), phát `AccountDeleted`. **REST dùng JWT & STOMP `CONNECT` mới**: bị `JwtDecoder` (`existsByIdAndMergedIntoId`) từ chối ngay; **refresh cookie**: bị từ chối `401` vì bản ghi `refresh_token` đã bị xóa (`RefreshTokenService.java:95-105`, xác nhận ở `AccountDeletionIntegrationTest.java:108-125`). **Phiên STOMP đã mở**: chưa bị thu hồi (`RoomStompChannelInterceptor` chỉ gọi `JwtDecoder` lúc `CONNECT`, không có listener `AccountDeleted` ở module `room`) | `AccountDeletionService.java:34-98`, `IdentitySecurityConfiguration.java:36-47`, `RefreshTokenService.java:95-105`, `RoomStompChannelInterceptor.java:39-50,63-68` (**BUG-D**) |
| Xóa dữ liệu qua Facebook | Kiểm chữ ký `signed_request` HMAC-SHA256 hằng thời gian, xóa theo `provider_subject` | `FacebookDataDeletion.java:37-70` |

### 1.4 Cấu hình hạ tầng và biên

| Thành phần | Nội dung | Bằng chứng |
|---|---|---|
| Caddy (API) | HSTS preload, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, ẩn `Server`; ghi đè `X-Forwarded-For` bằng `{remote_host}`; `admin off`; proxy WebSocket | `infra/caddy/Caddyfile:3,9-16,19-23` |
| Docker Compose prod | Backend chỉ `expose: "8080"` trong mạng nội bộ `meloo-internal`, không `ports:`; access log Tomcat dùng `%m` + `%s` + `X-Correlation-Id` (không log URI nên không lộ token âm thanh); JVM `MaxRAMPercentage=60`; `SPRING_PROFILES_ACTIVE=prod` | `infra/compose/docker-compose.prod.yml:9,28,36,41-42` |
| Dockerfile backend | Build 2 tầng, chạy user không phải root `meloo` | `backend/Dockerfile:23-38` |
| CORS | Danh sách origin từ `MELOO_CORS_ALLOWED_ORIGINS`, `allowCredentials=true`, header cho phép cố định `Authorization`, `Content-Type`, `X-Correlation-Id`; trả ProblemDetail 403 khi từ chối | `SecurityConfig.java:95-114`, `ProblemCorsProcessor.java:43-61` |
| CSRF Spring | Tắt (`csrf.disable`); API dùng Bearer, chỉ `refresh`/`logout`/OAuth dùng cookie | `SecurityConfig.java:58`, `ADR-005` |
| Rate limit (Bucket4j / cửa sổ) | Guest 5/giờ/IP; solo (10 tạo/phút, 60 hành động/phút); audio (5/token/phút, 30/người/phút); daily; chat 1 tin/giây | `GuestRateLimiter`, `SoloRateLimiter`, `AudioRateLimiter`, `DailyRateLimiter`, `ChatRateLimiter` |
| Frontend (Vercel) | HSTS preload, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`; thiếu CSP và `Permissions-Policy` (**BUG-E**) | `frontend/vercel.json:5-27` |
| Frontend token | Access token chỉ giữ trong Zustand bộ nhớ (không `localStorage`/`sessionStorage`/`document.cookie`); chống gọi refresh trùng bằng `inflight` promise | `frontend/src/shared/api/authStore.ts:13-39`, `refresh.ts:74-89`, `client.ts:28-43` |
| WebSocket frontend | Gửi JWT qua STOMP `connectHeaders: { Authorization: Bearer ... }`, không đưa token vào query string URL | `frontend/src/shared/realtime/stompClient.ts:74-77` |
| Sentry frontend/backend | `send-default-pii: false`, `max-breadcrumbs: 0`; frontend `beforeSend` xóa message/URL/attachments, chỉ giữ pathname `/assets/*.js` | `application.yml:57-76`, `frontend/src/shared/monitoring/index.ts:17-48` |
| PWA service worker | Chỉ cache `offline.html` và icon; `NetworkOnly` cho điều hướng; loại `/api`, `/audio`, `/ws` và tệp media | `frontend/src/app/pwa/config.ts:24-40` |
| CI/CD | `permissions:` tối thiểu từng job, không `pull_request_target`, `PR_BODY` truyền qua `env:`, deploy mở SSH tạm thời theo IP runner rồi thu hồi (`always()`), `StrictHostKeyChecking=yes` | `.github/workflows/ci.yml`, `scope-guard.yml`, `deploy-backend.yml` |
| Phụ thuộc | Backend 170 thư viện runtime (gồm 3 artifact embedded Tomcat `11.0.24`), frontend theo `pnpm-lock.yaml` (`pnpm audit --prod` và `pnpm audit`) | mục **BUG-F** |

## 2. Checklist OWASP Top 10 (2021) cho toàn hệ thống

| Mục | Kiểm tra | Kết quả | Bằng chứng |
|---|---|---|---|
| A01 Broken Access Control | Mọi đường mặc định `denyAll`; kiểm tra đủ 66 REST operation, 19 STOMP destination và 6 route framework/hạ tầng | Đạt (có ghi chú `/logout` của `LogoutFilter`; `/actuator` và `/actuator/info` bị `denyAll`) | `SecurityConfig.java:60-64,67-72,132`; chi tiết mục 1.1, 3.1, 3.2 |
| A01 | USER/GUEST gọi `/admin/**` | Đạt (403) | `AdminConfiguration.java:22`, `AdminController.java:35`, `AdminAccess.java:18-30` (đọc lại CSDL) |
| A01 | Nâng quyền: tự đổi `role` qua JWT hoặc `PATCH /me/profile` | Đạt | `role` chỉ đặt bởi `UserAccountsService.setRole` (admin) và `OAuthAccountService.java:216-218` (email Google đã xác minh trong `MELOO_ADMIN_EMAILS`); `PATCH /me/profile` chỉ nhận `nickname` và `avatarId` (`ProgressionController.java:40-46`) |
| A01 | IDOR/BOLA solo, lịch sử trận, hồ sơ, daily | Đạt | `SoloGameService.java:642-651`; `ProgressionQueries.java:31,65-74`; daily lấy `userId` từ JWT (`DailyController.java:76-91`) |
| A01 | Người ngoài subscribe/gửi vào phòng khác | Đạt | `RoomStompChannelInterceptor.java:44-50,74-97`, `SecurityConfig.java:116-134`; đã xác minh bằng PoC nội bộ |
| A01 | Khóa tài khoản (BR-28) và xóa tài khoản (BR-21) đối với phiên STOMP đang mở | **Phát hiện lỗi** | Kết nối mới / REST xóa tài khoản: **Đạt** (`IdentitySecurityConfiguration.java:39-42`). Phiên STOMP đang mở (cả khóa lẫn xóa) và access token còn hạn khi bị khóa: **BUG-D** |
| A01 | Thu hồi subscription khi rời phòng tự nguyện | **Phát hiện lỗi (Low)** | **BUG-I** (`handleLeave`, `RoomLobbyService.java:829-853`) |
| A02 Cryptographic Failures | JWT/HMAC/refresh/OAuth state | Đạt | JWT HS256 secret ≥ 32 byte (`IdentityProperties.java:46-48`); audio secret độc lập, ≥ 32 byte, cấm `change-me-` (`AudioTokenCodec.java:55-66`); refresh lưu SHA-256 (`RefreshTokenService.java:62-70`); OAuth state AES-GCM 128-bit tag + AAD (`OAuthStateRepository.java:68-130`); TLS kết thúc tại Caddy, HSTS preload |
| A02 | Secret trong repo (file tracked) | Đạt | `git ls-files` chỉ có `.env.example` và `frontend/.env.example`, không có `.env`, `.pem`, `.key`, `docs/.private`; `git grep` chỉ thấy khóa thử nghiệm cố định (mục 6) |
| A03 Injection | SQL | Đạt | Truy vấn tham số hóa hoàn toàn (`CatalogQueryRepository.java:61-150`, `ProgressionQueries.java:48-100`, `AuditQueries.java:43-73`, JPA); chuỗi tìm kiếm loại bỏ ký tự đặc biệt (`TrackSearchService.java:18,67-74`) |
| A03 | XSS | Đạt | React tự thoát chuỗi; `git grep` cho `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write`, `eval(`, `new Function` trên `frontend/src` rỗng; chat từ chối thẻ HTML (`ChatSanitizer.java:15-16,39-44`); liên kết ngoài có `rel="noopener noreferrer"` (`RoundReveal.tsx:79`, `RoundList.tsx:55-56`) |
| A03 | Header/log injection | Đạt | `CorrelationIdFilter.java:38-47` chỉ nhận UUID hợp lệ cho header/MDC; `SafeJsonLogFormatter.java:16-36` chỉ phát mẫu tĩnh trong allowlist và không nội suy tham số |
| A04 Insecure Design | Server là trọng tài (đáp án, điểm, đồng hồ) | **Phát hiện lỗi (High)** | **BUG-A** (đồng hồ nhận lệnh phòng nhiều người), **BUG-B** (kênh phụ dò đáp án qua chat) |
| A04 | Giới hạn tài nguyên | **Phát hiện lỗi** | **BUG-C** (tạo phòng ma không giới hạn), **BUG-G** (thiếu rate limit join/search/STOMP) |
| A05 Security Misconfiguration | Header bảo mật | **Phát hiện lỗi (Low)** | Caddy đủ; frontend (`vercel.json`) thiếu CSP và `Permissions-Policy`: **BUG-E** |
| A05 | CORS | Đạt | Danh sách origin theo biến môi trường, header cố định (`SecurityConfig.java:95-106`); WebSocket `setAllowedOrigins` cùng danh sách (`RoomRealtimeConfiguration.java:58`) |
| A05 | Actuator, xử lý lỗi | Đạt | `exposure.include: health,info`, `show-details: never`, `server.error.include-stacktrace/message: never` (`application.yml:36-50`); cả `/actuator` (discovery mặc định) và `/actuator/info` bị `denyAll` (`SecurityConfig.java:67-72`); `GlobalExceptionHandler` không trả stack trace; `ProblemInstance.java:22-63` che token âm thanh |
| A05 | Cổng backend, container | Đạt | `expose: "8080"` không `ports:` (`docker-compose.prod.yml:41-42`), chạy non-root user `meloo` (`backend/Dockerfile:32`); `infra/scripts/test-caddy-ip-spoofing.sh` |
| A06 Vulnerable Components | Phụ thuộc có advisory (OSV, Apache Tomcat 11, pnpm audit) | **Phát hiện lỗi (Medium)** | **BUG-F** (nâng từ Low lên Medium do `CVE-2026-77791` Important và `CVE-2026-79677` Moderate ảnh hưởng trực tiếp `tomcat-embed-websocket:11.0.24` tại `/ws`) |
| A07 Identification & Authentication Failures | Brute force, xoay vòng phiên, kết nối mới sau xóa tài khoản | Đạt (riêng kết nối mới / REST / refresh) | Guest 5/giờ/IP; refresh xoay vòng + phát hiện dùng lại (`RefreshTokenService.java:111-128`); OAuth state/PKCE; sau xóa tài khoản, REST dùng JWT và STOMP `CONNECT` mới bị `JwtDecoder` từ chối (`IdentitySecurityConfiguration.java:36-47`), còn refresh cookie bị từ chối `401` do bản ghi `refresh_token` đã xóa (`AccountDeletionService.java:92-95`, `RefreshTokenService.java:95-105`, kiểm ở `AccountDeletionIntegrationTest.java:108-125`) |
| A07 | CSRF cho cookie refresh | Đạt (có giới hạn) | `SameSite=Lax` + POST-only + kiểm `Origin` khi có (`GuestAuthService.java:138-147`); thiếu `Origin` vẫn chấp nhận (mục 6) |
| A07 | Thu hồi phiên STOMP đang mở khi khóa hoặc xóa tài khoản | **Phát hiện lỗi (Medium)** | **BUG-D** (`RoomStompChannelInterceptor.java:39-50,63-68` chỉ gọi `JwtDecoder` lúc `CONNECT`; không có listener `AccountDeleted`/`AccountLocked` ở module `room`) |
| A08 Software & Data Integrity Failures | CI/CD, deserialization | Đạt (có ghi chú) | Không `pull_request_target`, `PR_BODY` qua `env:` (`scope-guard.yml:25-32`); deploy mở SSH theo IP runner rồi thu hồi (`deploy-backend.yml:144-275`); Actions ghim tag chưa ghim SHA (mục 6); Jackson bật `fail-on-unknown-properties: true` (`application.yml:7`) và không dùng `@JsonTypeInfo` |
| A09 Security Logging & Monitoring Failures | Log lộ dữ liệu | Đạt (có ghi chú) | Access log Tomcat chỉ `%m` + `%s` + `correlationId`; `SafeJsonLogFormatter.java:32-34` chỉ in mẫu tĩnh trong `SAFE_TEMPLATES`, không nội suy đối số (dòng `LOGGER.warn` chứa `trackId` ở `SoloGameService.java:680-684,912-916` bị chặn ở production, ghi chú mục 6); Sentry tắt PII |
| A09 | Nhật ký thao tác admin | Đạt | `AuditTrail` ghi mọi thao tác quản trị (tạo/sửa/xóa/khóa/vai trò/lịch/từ cấm/báo cáo), xem qua `/admin/audit-logs` |
| A10 SSRF | Yêu cầu HTTP ra ngoài | Đạt | Chỉ gọi Deezer/iTunes theo `base-url` cấu hình với `providerTrackId` qua biến URI/query (`DeezerAudioSourceResolver.java:81-84`, `DeezerMusicProvider.java:117`, `ItunesMusicProvider.java:131`); admin import chỉ nhận `query` hoặc `providerTrackId`, không nhận URL (`AdminCatalogService.java:172-196`); URL preview lấy từ phản hồi Deezer (mục 6) |

## 3. Ma trận kiểm tra OWASP theo từng endpoint REST và STOMP destination

### 3.1 Ma trận đầy đủ 66 REST operation (`contracts/openapi.yaml`)

Quy ước mã bằng chứng dùng chung để bảng gọn mà vẫn truy vết chính xác đến dòng mã nguồn:
- **[AUTH-ADM]**: `AdminConfiguration.java:22` (`hasAuthority("ROLE_ADMIN")`) + `AdminController.java:35` (`@PreAuthorize("@adminAccess.allowed()")`) + `AdminAccess.java:18-30` (đọc lại `role=ADMIN` & `status=ACTIVE` từ CSDL).
- **[SOLO-OWN]**: `GameSecurityRules.java:13` (`authenticated`) + `SoloGameController.java:118-142` (`sub` JWT) + `SoloRateLimiter` (`config/game.yml:4-10`) + `SoloGameService.java:642-658` (`getAndValidateMatch` trả 404 nếu `match.userId != caller`; lưu ý khóa tài khoản ở **BUG-D**).
- **[DAILY-OWN]**: `DailySecurityRules.java:11` (`authenticated`) + `DailyController.java:76-91` (`sub` JWT + `DailyRateLimiter`) + `DailyOperations.java:90-95` (`lockPlayer`: advisory lock + kiểm `merged` và `accountLocks.isLocked`).

| # | Method & Path | `operationId` | Luật truy cập | Kiểm quyền sở hữu / validate / bảo mật | Kết quả | Bằng chứng |
|---|---|---|---|---|---|---|
| 1 | `POST /api/v1/auth/guest` | `createGuest` | `permitAll` | Validate nickname (3–20, từ cấm); rate limit 5/giờ/IP (tin `X-Forwarded-For` do Caddy ghi đè) | Đạt (giới hạn mục 6) | `IdentitySecurityRules.java:75`, `IdentityController.java:93-114,220-226` |
| 2 | `POST /api/v1/auth/refresh` | `refreshSession` | `permitAll` (cookie) | Kiểm `Origin` khi có; xoay vòng + phát hiện tái sử dụng + grace 10s; cookie `HttpOnly; Secure; SameSite=Lax; Path=/api/v1/auth` | Đạt (giới hạn mục 6) | `IdentitySecurityRules.java:76`, `IdentityController.java:117-129,180-188`, `GuestAuthService.java:86-110,138-147`, `RefreshTokenService.java:95-174` |
| 3 | `POST /api/v1/auth/logout` | `logout` | `permitAll` (cookie) | Kiểm `Origin` khi có; thu hồi refresh token trong DB và xóa cookie (`Max-Age=0`) | Đạt | `IdentitySecurityRules.java:77`, `IdentityController.java:132-140,190-198`, `GuestAuthService.java:112-116` |
| 4 | `GET /api/v1/auth/oauth2/{provider}` | `startOAuthLogin` | `permitAll` | Validate `mode` (`login`/`link`), `returnTo` tương đối (`/` đơn, không `//`, `\`, `%`, ctrl, ≤ 200); state + PKCE mã hóa AES-GCM cookie 5 phút | Đạt | `IdentitySecurityRules.java:45-52,81-87`, `OAuthLoginSupport.java:59-97`, `OAuthStateRepository.java:101-135` |
| 5 | `GET /api/v1/auth/oauth2/{provider}/callback` | `handleOAuthCallback` | `permitAll` | Giải mã AES-GCM + so sánh `state` hằng thời gian; Google bắt buộc `email_verified`; Facebook không tự chiếm email/lập admin; không tạo HTTP session | Đạt | `IdentitySecurityRules.java:53-70,81-87`, `OAuthStateRepository.java:58-98,178-183`, `OAuthLoginSupport.java:99-154`, `OAuthAccountService.java:106-247` |
| 6 | `POST /api/v1/auth/oauth2/{provider}/link` | `linkOAuthProvider` | `authenticated` | Khớp `caller == state.userId`, `mode=link`, `provider`, `redirectUri`, `tokenHash`; chống chiếm tài khoản chéo | Đạt | `IdentitySecurityRules.java:85,88`, `IdentityController.java:76-90`, `OAuthLinkService.java:52-89`, `OAuthAccountService.java:161-195` |
| 7 | `POST /api/v1/auth/oauth2/facebook/data-deletion` | `handleFacebookDataDeletion` | `permitAll` | Xác thực `signed_request` ≤ 4096 byte bằng HMAC-SHA256 + `MessageDigest.isEqual`; chỉ xóa theo `provider_subject`; `Cache-Control: no-store` | Đạt | `IdentitySecurityRules.java:80`, `IdentityController.java:173-178`, `FacebookDataDeletion.java:37-70` |
| 8 | `GET /api/v1/me` | `getMe` | `authenticated` | Lấy theo `sub` của JWT; từ chối `403 ACCOUNT_LOCKED` nếu `LOCKED` hoặc `mergedIntoId != null` | Đạt | `IdentitySecurityRules.java:78`, `IdentityController.java:143-158`, `GuestAuthService.java:124-136` |
| 9 | `DELETE /api/v1/me` | `deleteMyAccount` | `authenticated` | Chỉ xóa tài khoản của chính `sub`; cấm khách (`GUEST_CANNOT_DELETE_ACCOUNT`); khóa advisory; xóa `auth_identity` & `refresh_token` (`:92-95`); REST dùng JWT và STOMP `CONNECT` mới bị `JwtDecoder` chặn ngay; refresh cookie bị từ chối `401` vì bản ghi token đã xóa (`RefreshTokenService.java:95-105`); **phiên STOMP đang mở chưa bị đóng** | Phát hiện lỗi (**BUG-D**) | `IdentitySecurityRules.java:79`, `AccountDeletionService.java:34-98`, `IdentitySecurityConfiguration.java:36-47`, `RefreshTokenService.java:95-105`, `AccountDeletionIntegrationTest.java:108-125` |
| 10 | `GET /api/v1/tracks/search` | `searchTracks` | `authenticated` | Tham số hóa SQL; chuẩn hóa bỏ ký tự đặc biệt; `q ≤ 100`, `size ≤ 50`; chỉ trả `id`, `title`, `artistName` (không lộ bài đang chơi); **thiếu rate limit** | Phát hiện lỗi (**BUG-G**, **BUG-D**) | `CatalogSecurityRules.java:14`, `CatalogController.java:21-24`, `TrackSearchService.java:33-74`, `CatalogQueryRepository.java:43-171`, `openapi.yaml:419-429,3028-3030` |
| 11 | `GET /api/v1/playlists` | `listPlaylists` | `authenticated` | Chỉ trả playlist `enabled=true` và đếm bài `enabled=true`; giới hạn `size ≤ 50` | Đạt | `CatalogSecurityRules.java:15`, `CatalogController.java:27-30`, `CatalogQueryRepository.java:174-233` |
| 12 | `GET /api/v1/filters` | `getFilters` | `authenticated` | Chỉ trả metadata lọc (`genres`, `countries`, `decades`, `artists`) có bài `enabled=true`; không dữ liệu nhạy cảm | Đạt | `CatalogSecurityRules.java:16`, `CatalogController.java:33-36`, `CatalogQueryRepository.java:236-292` |
| 13 | `POST /api/v1/solo/matches` | `createSoloMatch` | `authenticated` | [SOLO-OWN] + rate limit tạo trận 10/phút; validate bộ đề/bộ lọc/số vòng; đáp án không trả trong `RoundState`; access token bị khóa chưa chặn ngay | Phát hiện lỗi (**BUG-D**) | `SoloGameController.java:40-48`, `SoloDtoMapper.java:28-58` |
| 14 | `GET /api/v1/solo/matches/active` | `getActiveSoloMatch` | `authenticated` | [SOLO-OWN]; chỉ trả trận đang hoạt động của chính `userId`; không lộ đáp án | Phát hiện lỗi (**BUG-D**) | `SoloGameController.java:51-56`, `SoloDtoMapper.java:28-58` |
| 15 | `GET /api/v1/solo/matches/{matchId}/rounds/current` | `getCurrentRound` | `authenticated` | [SOLO-OWN] (chống IDOR `matchId` → 404); không trả `title`/`artist`/`trackId` trong `RoundStateDto` | Phát hiện lỗi (**BUG-D**) | `SoloGameController.java:59-64`, `SoloGameService.java:642-658`, `SoloDtoMapper.java:44-58` |
| 16 | `POST /api/v1/solo/matches/{matchId}/rounds/{roundNo}/listen-more` | `listenMore` | `authenticated` | [SOLO-OWN]; kiểm trạng thái vòng và mức tối đa trên server; chỉ cấp audio token mức mới | Phát hiện lỗi (**BUG-D**) | `SoloGameController.java:67-74`, `SoloGameService.java:642-658` |
| 17 | `POST /api/v1/solo/matches/{matchId}/rounds/{roundNo}/skip` | `skipRound` | `authenticated` | [SOLO-OWN]; chỉ cho bỏ qua ở mức 5 (30s); thu hồi audio vòng; chỉ công bố đáp án sau khi kết thúc vòng | Phát hiện lỗi (**BUG-D**) | `SoloGameController.java:77-82`, `Round.java:121-142` |
| 18 | `POST /api/v1/solo/matches/{matchId}/rounds/{roundNo}/guesses` | `submitGuess` | `authenticated` | [SOLO-OWN]; chấm điểm hoàn toàn bằng `Clock` server (`:458`); không trả đáp án nếu vòng chưa kết thúc; thu hồi audio khi xong vòng (`:466`) | Phát hiện lỗi (**BUG-D**) | `SoloGameController.java:85-92`, `SoloGameService.java:450-528` |
| 19 | `GET /api/v1/solo/matches/{matchId}/rounds/{roundNo}/result` | `getRoundResult` | `authenticated` | [SOLO-OWN]; trả `409 ROUND_NOT_FINISHED` nếu vòng chưa kết thúc (`:539-549`) → không đọc đáp án sớm | Đạt (trừ **BUG-D**) | `SoloGameController.java:95-100`, `SoloGameService.java:530-553` |
| 20 | `GET /api/v1/solo/matches/{matchId}/result` | `getMatchResult` | `authenticated` | [SOLO-OWN]; trả `409 MATCH_NOT_FINISHED` nếu trận còn `IN_PROGRESS` (`:560-563`) | Đạt (trừ **BUG-D**) | `SoloGameController.java:103-108`, `SoloGameService.java:555-567` |
| 21 | `POST /api/v1/solo/matches/{matchId}/abandon` | `abandonSoloMatch` | `authenticated` | [SOLO-OWN]; giải phóng audio vòng đang dở (`:580-582`), chốt trạng thái `ABANDONED` | Đạt (trừ **BUG-D**) | `SoloGameController.java:111-116`, `SoloGameService.java:569-593` |
| 22 | `GET /api/v1/audio/{token}` | `getAudioClip` | `permitAll` (token HMAC) | Xác thực HMAC-SHA256 73 byte hằng thời gian, TTL ≤ 2 phút, kiểm `activeRounds`, so khớp Bearer nếu có, kiểm `AccountLockQuery` (`:66`), Bucket4j theo token & player, `Cache-Control: no-store`, che `{token}` trong `ProblemDetail.instance`, cắt byte theo mức nghe | Đạt (giới hạn mục 6) | `AudioSecurityRules.java:20`, `AudioController.java:58-160`, `AudioTokenCodec.java:90-145`, `AudioStreamService.java:156-229` |
| 23 | `POST /api/v1/rooms` | `createRoom` | `authenticated` | Validate `roundCount`/`maxPlayers`/playlist/filter; **không giới hạn số phòng/rate limit, phòng ma không được dọn, chưa kiểm khóa tài khoản** | Phát hiện lỗi (**BUG-C**, **BUG-D**) | `RoomLobbySecurityRules.java:13`, `RoomLobbyRestController.java:40-51,89-117`, `RoomLobbyService.java:186-272` |
| 24 | `POST /api/v1/rooms/join` | `joinRoomByCode` | `authenticated` | Từ chối `QUICK_MATCH`, kiểm `isBanned` (BR-12), kiểm đầy phòng; **thiếu rate limit dò mã và chưa kiểm khóa tài khoản** | Phát hiện lỗi (**BUG-G**, **BUG-D**) | `RoomLobbyRestController.java:54-65`, `RoomLobbyService.java:446-556` |
| 25 | `GET /api/v1/rooms/public` | `listPublicRooms` | `authenticated` | Lọc chỉ phòng `PUBLIC_ROOM` trạng thái `LOBBY` chưa đầy (không lộ mã phòng riêng); **chịu ảnh hưởng O(N) khi bị bơm phòng ma** | Phát hiện lỗi (**BUG-C**) | `RoomLobbyRestController.java:68-72`, `RoomLobbyService.java:856-899` |
| 26 | `POST /api/v1/rooms/quick-match` | `quickMatch` | `authenticated` | Chặn khách (`403 QUICK_MATCH_REQUIRES_ACCOUNT`, `MatchmakingService.java:79-84`); kiểm `isBanned`; **chưa kiểm khóa tài khoản** | Phát hiện lỗi (**BUG-D**) | `RoomLobbyRestController.java:75-87`, `MatchmakingService.java:72-86`, `RoomLobbyService.java:324-403` |
| 27 | `GET /api/v1/me/profile` | `getMyProfile` | `authenticated` | Chỉ trả hồ sơ của `caller()` từ JWT | Đạt | `ProgressionSecurityRules.java:13-15`, `ProgressionController.java:35-37,73-84` |
| 28 | `PATCH /api/v1/me/profile` | `updateMyProfile` | `authenticated` | Chỉ cho phép sửa `nickname` (validate BR-22 + từ cấm) và `avatarId` (preset enum); chặn khách (`403`) và tài khoản khóa (`403`, `UserAccountsService.java:135-141`); không cho đổi `role` | Đạt | `ProgressionSecurityRules.java:19`, `ProgressionController.java:40-46`, `UserAccountsService.java:133-162` |
| 29 | `GET /api/v1/me/matches` | `listMyMatches` | `authenticated` | Lọc `where mp.owner_id = ?`; kiểm phân trang `page ≥ 0`, `1 ≤ size ≤ 50` | Đạt | `ProgressionSecurityRules.java:16`, `ProgressionController.java:49-51`, `ProgressionQueries.java:31,45-63,280-284` |
| 30 | `GET /api/v1/me/matches/{matchId}` | `getMyMatchDetail` | `authenticated` | Chống IDOR: lọc `mp.owner_id = ? and m.id = ?`, trả `404` nếu không sở hữu | Đạt | `ProgressionSecurityRules.java:16`, `ProgressionController.java:54-56`, `ProgressionQueries.java:65-127` |
| 31 | `GET /api/v1/me/stats` | `getMyStats` | `authenticated` | Chỉ truy vấn `player_stats` của `caller()` | Đạt | `ProgressionSecurityRules.java:17`, `ProgressionController.java:59-61`, `ProgressionQueries.java:129-152` |
| 32 | `GET /api/v1/me/achievements` | `listMyAchievements` | `authenticated` | Chỉ trả danh sách huy hiệu của `caller()` | Đạt | `AchievementSecurityRules.java:12`, `ProgressionController.java:69-71` |
| 33 | `GET /api/v1/leaderboards/all-time` | `getAllTimeLeaderboard` | `authenticated` | Lọc bỏ khách, tài khoản khóa/đã xóa (`UserAccountsService.java:101-108`); chỉ lộ UUID, biệt danh, avatar, điểm rank (không email); phân trang `size ≤ 50` | Đạt | `ProgressionSecurityRules.java:18`, `ProgressionQueries.java:154-207` |
| 34 | `GET /api/v1/leaderboards/daily` | `getDailyLeaderboard` | `authenticated` | [DAILY-OWN] (rate limit); chỉ dữ liệu công khai bảng ngày, không email | Đạt | `DailySecurityRules.java:11`, `DailyController.java:70-74` |
| 35 | `GET /api/v1/daily/today` | `getDailyToday` | `authenticated` | [DAILY-OWN]; tự hết hạn lượt quá 5 phút; chỉ trả `result` (có đáp án) nếu lượt đã xong, đang chơi chỉ trả `round` (không đáp án) | Đạt | `DailyController.java:33-35`, `DailyOperations.java:170-197`, `DailyMapper.java:62-75` |
| 36 | `POST /api/v1/daily/today/start` | `startDailyAttempt` | `authenticated` | [DAILY-OWN]; mỗi người 1 lượt/ngày (`DAILY_ALREADY_PLAYED`); kiểm mốc nửa đêm giờ VN; không lộ đáp án | Đạt | `DailyController.java:38-41`, `DailyOperations.java:109-148` |
| 37 | `POST /api/v1/daily/today/listen-more` | `listenMoreDaily` | `authenticated` | [DAILY-OWN]; kiểm trạng thái `IN_PROGRESS`, `LISTEN_LEVEL_MAX`, `LISTEN_LEVEL_MISMATCH`; chỉ cấp audio token mức kế | Đạt | `DailyController.java:44-46`, `DailyOperations.java:213-225` |
| 38 | `POST /api/v1/daily/today/skip` | `skipDaily` | `authenticated` | [DAILY-OWN]; bắt buộc ở mức 5 (`SKIP_NOT_ALLOWED`); chốt kết quả bằng `Clock` server trước khi trả đáp án | Đạt | `DailyController.java:49-51`, `DailyOperations.java:254-263` |
| 39 | `POST /api/v1/daily/today/guesses` | `submitDailyGuess` | `authenticated` | [DAILY-OWN]; kiểm `IN_PROGRESS` và trần 5 phút bằng `Clock` server; chỉ trả `result` (đáp án) khi lượt kết thúc | Đạt | `DailyController.java:54-56`, `DailyOperations.java:227-252` |
| 40 | `GET /api/v1/daily/result` | `getDailyResult` | `authenticated` | [DAILY-OWN]; chỉ đọc lượt của chính `userId`; trả `409 ROUND_NOT_FINISHED` nếu lượt còn `IN_PROGRESS` (`:272-274`) | Đạt | `DailyController.java:59-61`, `DailyOperations.java:265-276` |
| 41 | `GET /api/v1/daily/history` | `getDailyHistory` | `authenticated` | [DAILY-OWN]; chỉ lọc bản ghi `SOLVED` thuộc `userId` của JWT (`:284-292`); **kiểm tra khoảng ngày `validateRange`** (`from <= to`, tối đa 366 ngày, `:283,458-466`) | Đạt | `DailyController.java:64-67`, `DailyOperations.java:278-301,458-466` |
| 42 | `GET /api/v1/admin/dashboard` | `getAdminDashboard` | `ROLE_ADMIN` | [AUTH-ADM]; chỉ trả số liệu tổng hợp hệ thống, không PII | Đạt | `AdminController.java:72-74`, `DashboardService.java:39-58` |
| 43 | `GET /api/v1/admin/analytics` | `getAdminAnalytics` | `ROLE_ADMIN` | [AUTH-ADM]; validate `days` bằng `@Validated` (trả 400 ProblemDetail ở `:356-364`), chỉ số liệu tổng hợp | Đạt | `AdminController.java:77-79,356-364`, `DashboardService.java:61-86` |
| 44 | `GET /api/v1/admin/tracks` | `listAdminTracks` | `ROLE_ADMIN` | [AUTH-ADM]; tìm kiếm phân trang, `q ≤ 100` (`openapi.yaml:1998`), tham số hóa SQL | Đạt | `AdminController.java:82-99` |
| 45 | `PUT /api/v1/admin/tracks/{trackId}/metadata` | `updateAdminTrackMetadata` | `ROLE_ADMIN` | [AUTH-ADM]; xác nhận `access.actor()`, giao dịch + ghi `AuditTrail` (`TRACK_METADATA_UPDATED`) | Đạt | `AdminController.java:102-115`, `AdminCatalogService.java:41-50,155-168` |
| 46 | `PUT /api/v1/admin/tracks/{trackId}/status` | `setAdminTrackStatus` | `ROLE_ADMIN` | [AUTH-ADM]; cập nhật trạng thái bật/tắt (BR-27) kèm lý do + ghi `AuditTrail` | Đạt | `AdminController.java:118-123`, `AdminCatalogService.java:52-61` |
| 47 | `POST /api/v1/admin/tracks/import` | `importAdminTracks` | `ROLE_ADMIN` | [AUTH-ADM]; chỉ nhận `query` hoặc `providerTrackId` (không nhận URL → không SSRF); chạy ngoài DB transaction (`Propagation.NEVER`); ghi `AuditTrail` trước/sau | Đạt | `AdminController.java:126-136`, `AdminCatalogService.java:171-209`, `DeezerMusicProvider.java:117` |
| 48 | `GET /api/v1/admin/playlists` | `listAdminPlaylists` | `ROLE_ADMIN` | [AUTH-ADM]; chỉ đọc danh sách bộ đề quản trị | Đạt | `AdminController.java:139-143` |
| 49 | `POST /api/v1/admin/playlists` | `createAdminPlaylist` | `ROLE_ADMIN` | [AUTH-ADM]; validate số bài tối thiểu + ghi `AuditTrail` (`PLAYLIST_CREATED`) | Đạt | `AdminController.java:146-157`, `AdminCatalogService.java:63-80` |
| 50 | `PUT /api/v1/admin/playlists/{playlistId}` | `updateAdminPlaylist` | `ROLE_ADMIN` | [AUTH-ADM]; cập nhật bộ đề trong transaction + ghi `AuditTrail` (`PLAYLIST_UPDATED`) | Đạt | `AdminController.java:160-170`, `AdminCatalogService.java:82-94` |
| 51 | `DELETE /api/v1/admin/playlists/{playlistId}` | `deleteAdminPlaylist` | `ROLE_ADMIN` | [AUTH-ADM]; bảo vệ bộ đề chuẩn (`409 STANDARD_PLAYLIST_PROTECTED`, `:114-117`) + ghi `AuditTrail` | Đạt | `AdminController.java:187-190`, `AdminCatalogService.java:113-119` |
| 52 | `POST /api/v1/admin/playlists/{playlistId}/tracks` | `addAdminPlaylistTracks` | `ROLE_ADMIN` | [AUTH-ADM]; thêm bài + ghi `AuditTrail` (`PLAYLIST_TRACKS_ADDED`) | Đạt | `AdminController.java:173-177`, `AdminCatalogService.java:96-111` |
| 53 | `DELETE /api/v1/admin/playlists/{playlistId}/tracks` | `removeAdminPlaylistTracks` | `ROLE_ADMIN` | [AUTH-ADM]; kiểm tra số bài hợp lệ còn lại tối thiểu + ghi `AuditTrail` (`PLAYLIST_TRACKS_REMOVED`) | Đạt | `AdminController.java:180-184`, `AdminCatalogService.java:96-111,130-143` |
| 54 | `GET /api/v1/admin/users` | `listAdminUsers` | `ROLE_ADMIN` | [AUTH-ADM]; kiểm `query ≤ 200`, `page ≥ 0`, `1 ≤ size ≤ 100` (`UserAccountsService.java:166`) | Đạt | `AdminController.java:212-238`, `UserAccountsService.java:165-191` |
| 55 | `GET /api/v1/admin/users/{userId}` | `getAdminUser` | `ROLE_ADMIN` | [AUTH-ADM]; chỉ trả tài khoản chưa ẩn danh (`mergedIntoId == null`), không trả hash token | Đạt | `AdminController.java:205-209`, `UserAccountsService.java:74-84` |
| 56 | `PUT /api/v1/admin/users/{userId}/lock` | `updateAdminUserLock` | `ROLE_ADMIN` | [AUTH-ADM]; cấm tự khóa (`ADMIN_SELF_ACTION_FORBIDDEN`, `:94`), bắt buộc lý do 1–500 ký tự, advisory lock + `REPEATABLE_READ`, thu hồi refresh token + ghi `AuditTrail`; **chưa ngắt phiên STOMP đang mở / access token còn hạn** | Phát hiện lỗi (**BUG-D**) | `AdminController.java:241-246`, `AdminModerationService.java:93-109`, `UserAccountsService.java:195-209` |
| 57 | `PUT /api/v1/admin/users/{userId}/role` | `updateAdminUserRole` | `ROLE_ADMIN` | [AUTH-ADM]; cấm tự hạ quyền (`:112`), chỉ cho phép tài khoản `REGISTERED` (`:115`), thu hồi refresh token (`UserAccountsService.java:222`) + ghi `AuditTrail` | Đạt | `AdminController.java:249-254`, `AdminModerationService.java:111-121`, `UserAccountsService.java:213-223` |
| 58 | `GET /api/v1/admin/reports` | `listAdminChatReports` | `ROLE_ADMIN` | [AUTH-ADM]; lọc theo `ChatReportStatusDto` hợp lệ và phân trang | Đạt | `AdminController.java:257-272` |
| 59 | `POST /api/v1/admin/reports/{reportId}/resolve` | `resolveAdminChatReport` | `ROLE_ADMIN` | [AUTH-ADM]; advisory lock + `REPEATABLE_READ`; yêu cầu `ACTIONED` nếu `lockSender=true` (`:125`), gọi `lock` trong cùng giao dịch + ghi `AuditTrail` | Đạt (nhánh khóa xem **BUG-D**) | `AdminController.java:275-285`, `AdminModerationService.java:123-134` |
| 60 | `GET /api/v1/admin/banned-words` | `listAdminBannedWords` | `ROLE_ADMIN` | [AUTH-ADM]; trả danh sách từ cấm cho admin | Đạt | `AdminController.java:288-292`, `ChatAdminServiceImpl.java:118-120` |
| 61 | `POST /api/v1/admin/banned-words` | `createAdminBannedWord` | `ROLE_ADMIN` | [AUTH-ADM]; chuẩn hóa NFC + lowercase + kiểm không rỗng & ≤ 80 ký tự + xóa cache + ghi `AuditTrail` | Đạt | `AdminController.java:295-299`, `AdminModerationService.java:136-154`, `ChatAdminServiceImpl.java:55-77` |
| 62 | `PUT /api/v1/admin/banned-words/{wordId}` | `updateAdminBannedWord` | `ROLE_ADMIN` | [AUTH-ADM]; advisory lock trên `wordId`, kiểm `WORD_NOT_FOUND`, validate ≤ 80 ký tự, xóa cache + ghi `AuditTrail` | Đạt | `AdminController.java:302-306`, `AdminModerationService.java:136-154`, `ChatAdminServiceImpl.java:80-104` |
| 63 | `DELETE /api/v1/admin/banned-words/{wordId}` | `deleteAdminBannedWord` | `ROLE_ADMIN` | [AUTH-ADM]; advisory lock trên `wordId` (`:157`), kiểm tồn tại (`WORD_NOT_FOUND`, `:158` và `ChatAdminServiceImpl.java:109-111`), xóa khỏi DB, xóa cache (`bannedWordService.invalidateCache()`, `:113`), ghi `AuditTrail` (`BANNED_WORD_DELETED`, `:160`) | Đạt | `AdminController.java:309-312`, `AdminModerationService.java:156-161`, `ChatAdminServiceImpl.java:107-114` |
| 64 | `GET /api/v1/admin/daily-schedule` | `listAdminDailySchedule` | `ROLE_ADMIN` | [AUTH-ADM]; validate `from <= to` (`DailyOperations.java:419`) | Đạt | `AdminController.java:315-318`, `AdminDailyService.java:35-42`, `DailyOperations.java:418-425` |
| 65 | `PUT /api/v1/admin/daily-schedule/{challengeDate}` | `scheduleAdminDailyChallenge` | `ROLE_ADMIN` | [AUTH-ADM]; khóa theo ngày, cấm sửa ngày hiện tại/quá khứ (`DAILY_CHALLENGE_LOCKED`, `DailyOperations.java:430-432`), kiểm bài tồn tại, ghi `AuditTrail` | Đạt | `AdminController.java:321-324`, `AdminDailyService.java:45-56`, `DailyOperations.java:428-447` |
| 66 | `GET /api/v1/admin/audit-logs` | `listAdminAuditLogs` | `ROLE_ADMIN` | [AUTH-ADM]; kiểm `page ≥ 0`, `1 ≤ size ≤ 50`, `from <= to`; truy vấn tham số hóa hoàn toàn | Đạt | `AdminController.java:193-202`, `AuditQueries.java:32-95` |

### 3.2 Ma trận đầy đủ 19 STOMP destination (`contracts/asyncapi.yaml`)

Quy ước mã bằng chứng STOMP dùng chung:
- **[STOMP-MEM]**: Xác thực Bearer JWT tại frame `CONNECT` (`RoomStompChannelInterceptor.java:39-42,54-72`) + kiểm thành viên theo `UUID` phòng tại `SEND`/`SUBSCRIBE` (`:44-50,74-97`) + `AuthorizationChannelInterceptor` (`SecurityConfig.java:116-134`, kết thúc bằng `anyMessage().denyAll()`). Các lệnh ghi đều đẩy vào hàng đợi tuần tự `RoomActor`.

| # | Hướng | Destination (`asyncapi.yaml`) | Handler / nguồn phát | Kiểm quyền / validate / bảo mật | Kết quả | Bằng chứng |
|---|---|---|---|---|---|---|
| 1 | `SEND` | `/app/rooms/{roomId}/ready` | `RoomLobbyStompController.java:29-34` | [STOMP-MEM]; chặn ở `QUICK_MATCH` (`RoomLobbyService.java:568`); **thiếu rate limit & kiểm khóa/xóa trên phiên mở** | Phát hiện lỗi (**BUG-D**, **BUG-G**) | `RoomLobbyService.java:559-588` |
| 2 | `SEND` | `/app/rooms/{roomId}/settings` | `RoomLobbyStompController.java:36-41` | [STOMP-MEM]; chỉ chủ phòng (`:612`), chặn `QUICK_MATCH` (`:600`), chỉ ở `LOBBY` (`:621`), validate `maxPlayers`/`roundCount`/playlist/filter; **thiếu rate limit & kiểm khóa/xóa trên phiên mở** | Phát hiện lỗi (**BUG-D**, **BUG-G**) | `RoomLobbyService.java:591-747` |
| 3 | `SEND` | `/app/rooms/{roomId}/kick` | `RoomLobbyStompController.java:43-48` | [STOMP-MEM]; chỉ chủ phòng (`:771`), cấm tự kick (`:781`), chặn `QUICK_MATCH` (`:759`), thêm `bannedUserIds` & thu hồi subscription (`:802,806-826`); **thiếu rate limit & kiểm khóa/xóa trên phiên mở** | Phát hiện lỗi (**BUG-D**, **BUG-G**) | `RoomLobbyService.java:750-826` |
| 4 | `SEND` | `/app/rooms/{roomId}/leave` | `RoomLobbyStompController.java:50-57` | [STOMP-MEM]; cập nhật thành viên & chuyển chủ phòng; **không gọi `revokeRoomSubscriptions`** | Phát hiện lỗi (**BUG-I**, **BUG-D**) | `RoomLobbyService.java:829-853` |
| 5 | `SEND` | `/app/rooms/{roomId}/start` | `RoomMatchStompController.java:21-24` | [STOMP-MEM]; chỉ chủ phòng (`RoomMatchService.java:88`), chặn `QUICK_MATCH`, kiểm đủ ≥ 2 người và tất cả sẵn sàng (`:120-125`); **thiếu rate limit & kiểm khóa/xóa trên phiên mở** | Phát hiện lỗi (**BUG-D**, **BUG-G**) | `RoomMatchService.java:79-153` |
| 6 | `SEND` | `/app/rooms/{roomId}/prepared` | `RoomMatchStompController.java:26-30` | [STOMP-MEM]; kiểm `participant` pha `ROUND_PREPARE` (`:160`); **thiếu rate limit & kiểm khóa/xóa trên phiên mở** | Phát hiện lỗi (**BUG-D**, **BUG-G**) | `RoomMatchService.java:155-168` |
| 7 | `SEND` | `/app/rooms/{roomId}/guess` | `RoomMatchStompController.java:32-39` | [STOMP-MEM]; kiểm `playableParticipant`; **kẽ hở chuẩn hóa đích cho phép client ảnh hưởng `receivedAt` (BUG-A)**; thiếu rate limit & kiểm khóa/xóa trên phiên mở | Phát hiện lỗi (**BUG-A**, **BUG-D**, **BUG-G**) | `RoomMatchIngress.java:45-66,87-94`, `RoomMatchService.java:171-228,790-803` |
| 8 | `SEND` | `/app/rooms/{roomId}/listen-more` | `RoomMatchStompController.java:41-53` | [STOMP-MEM]; kiểm `playableParticipant` & mức hợp lệ (`:239-242`); **cùng kẽ hở `receivedAt` (BUG-A)**; thiếu rate limit & kiểm khóa/xóa trên phiên mở | Phát hiện lỗi (**BUG-A**, **BUG-D**, **BUG-G**) | `RoomMatchIngress.java:45-66,87-94`, `RoomMatchService.java:230-259` |
| 9 | `SEND` | `/app/rooms/{roomId}/give-up` | `RoomMatchStompController.java:55-62` | [STOMP-MEM]; kiểm `playableParticipant` & bắt buộc mức tối đa (`:269-272`); **cùng kẽ hở `receivedAt` (BUG-A)**; thiếu rate limit & kiểm khóa/xóa trên phiên mở | Phát hiện lỗi (**BUG-A**, **BUG-D**, **BUG-G**) | `RoomMatchIngress.java:45-66,87-94`, `RoomMatchService.java:261-279` |
| 10 | `SEND` | `/app/rooms/{roomId}/chat` | `ChatStompController.java:22-37` | [STOMP-MEM]; độ dài 1–200, từ chối HTML (`ChatSanitizer`), rate limit 1 tin/giây (`ChatRateLimiter`); **kênh phụ dò đáp án (BUG-B)**, **không chặn tiêu đề phi Latin (BUG-H)**, **không chặn tài khoản khóa/xóa trên phiên mở (BUG-D)** | Phát hiện lỗi (**BUG-B**, **BUG-D**, **BUG-H**) | `ChatService.java:75-128`, `ChatLeakDetector.java:37-100`, `ChatSanitizer.java:15-47` |
| 11 | `SEND` | `/app/rooms/{roomId}/resync` | `RoomMatchStompController.java:64-67` | [STOMP-MEM]; trả snapshot không lộ đáp án trước `ROUND_REVEAL`/`FINISHED` (`:959-971`); **thiếu rate limit & kiểm khóa/xóa trên phiên mở** | Phát hiện lỗi (**BUG-D**, **BUG-G**) | `RoomMatchService.java:281-299,917-972` |
| 12 | `SEND` | `/app/rooms/{roomId}/rtc` | *(không có `@MessageMapping`)* | Dấu vết hợp đồng sau khi bỏ voice chat ngày 14/11/2026 (`asyncapi.yaml:154`); vẫn đi qua [STOMP-MEM] nhưng không có handler xử lý | Giới hạn đã biết (mục 6, câu hỏi 3) | `contracts/asyncapi.yaml:154`, `RoomSecurityRules.java:26` |
| 13 | `SUBSCRIBE` | `/topic/rooms/{roomId}/lobby` | `RoomEventPublisher` (`RoomTopic.LOBBY`) | [STOMP-MEM]; chỉ phát sự kiện sảnh (không đáp án); **rời tự nguyện chưa hủy subscription** | Phát hiện lỗi (**BUG-I**) | `RoomEventPublisher.java:19-22,35`, `RoomLobbyService.java:829-853` |
| 14 | `SUBSCRIBE` | `/topic/rooms/{roomId}/round` | `RoomEventPublisher` (`RoomTopic.ROUND`) | [STOMP-MEM]; chỉ công bố `RoundEndEvent.answer` khi vòng kết thúc (`RoomMatchService.java:590-610`); **rời tự nguyện chưa hủy subscription** | Phát hiện lỗi (**BUG-I**) | `RoomEventPublisher.java:36`, `RoomMatchService.java:465-610` |
| 15 | `SUBSCRIBE` | `/topic/rooms/{roomId}/scoreboard` | `RoomEventPublisher` (`RoomTopic.SCOREBOARD`) | [STOMP-MEM]; chỉ phát điểm, chuỗi combo, thứ hạng (không đáp án, không email); **rời tự nguyện chưa hủy subscription** | Phát hiện lỗi (**BUG-I**) | `RoomEventPublisher.java:37`, `RoomMatchService.java:700-703,909-915` |
| 16 | `SUBSCRIBE` | `/topic/rooms/{roomId}/chat` | `ChatService.java:126` | [STOMP-MEM]; văn bản thuần đã qua `ChatSanitizer`; **rời tự nguyện chưa hủy subscription** | Phát hiện lỗi (**BUG-I**) | `ChatService.java:123-126`, `RoomLobbyService.java:829-853` |
| 17 | `SUBSCRIBE` | `/topic/rooms/{roomId}/rtc` | `RoomEventPublisher.java:39` (`RoomTopic.RTC`, không được gọi) | Dấu vết hợp đồng sau khi bỏ voice chat ngày 14/11/2026 (`asyncapi.yaml:239`); `SUBSCRIBE` qua [STOMP-MEM] nhưng server không phát gì lên topic này | Giới hạn đã biết (mục 6, câu hỏi 3) | `contracts/asyncapi.yaml:239`, `RoomEventPublisher.java:39` |
| 18 | `SUBSCRIBE` | `/user/queue/errors` | `RoomEventPublisher.sendPrivate`, `ChatService.sendPrivateError` | Chỉ định tuyến về đúng phiên của `Principal`; **mã lỗi chat phân biệt nhánh rò đáp án với từ cấm** | Phát hiện lỗi (**BUG-B**) | `RoomEventPublisher.java:24-27,53`, `ChatService.java:96-112,167-171` |
| 19 | `SUBSCRIBE` | `/user/queue/private` | `RoomEventPublisher.sendPrivate` | Chỉ định tuyến về đúng phiên của `Principal`; cấp `AudioClipPayload` riêng theo từng người chơi và `ResyncStateMessage` an toàn | Đạt | `RoomEventPublisher.java:24-27,54`, `RoomMatchService.java:192-207,245-252,475-478,961-971` |

### 3.3 Các kịch bản trọng tâm của ticket

| Kịch bản | Kết quả | Bằng chứng |
|---|---|---|
| USER/GUEST gọi API admin | Đạt (403) | `AdminConfiguration.java:22`, `AdminAccess.java:18-30` |
| Nâng quyền, tạo JWT giả | Đạt | HS256 secret ≥ 32 byte; `JwtValidators.createDefault()`; admin đối chiếu lại CSDL |
| IDOR/BOLA solo, lịch sử, hồ sơ, daily | Đạt | mục 3.1 (#13–#21, #27–#32, #35–#41) |
| Người ngoài subscribe/gửi lệnh vào phòng | Đạt | `RoomStompChannelInterceptor.java:44-50,74-97`, `SecurityConfig.java:116-134` |
| Xem hoặc dò đáp án trước khi vòng kết thúc (REST, STOMP, token, chat, log) | **Phát hiện lỗi (High)** | REST/STOMP/token/log đạt; **chat có kênh phụ dò đáp án: BUG-B (High)** |
| Sửa điểm/thời gian từ client | **Phát hiện lỗi (High)** | **BUG-A (High)** ở phòng nhiều người; solo và daily đạt |
| Hiệu lực khóa / xóa tài khoản | **Phát hiện lỗi (Medium)** | Kết nối mới / REST xóa tài khoản đạt; **phiên STOMP đang mở (khóa & xóa) và access token còn hạn khi bị khóa: BUG-D (Medium)** |
| Rate limit & giới hạn tài nguyên | **Phát hiện lỗi** | Có ở guest/solo/audio/daily/chat; thiếu ở tạo phòng (**BUG-C**), join-by-code, tìm kiếm, STOMP (**BUG-G**) |
| CORS & CSRF cookie refresh | Đạt (có giới hạn) | mục 2 (A05, A07) |
| Security headers | **Phát hiện lỗi (Low)** | Caddy đủ; frontend thiếu CSP và `Permissions-Policy` (**BUG-E**) |
| Secret trong repo (chỉ quét file tracked) | Đạt | `git ls-files` và `git grep` không thấy secret thật |
| Thư viện có lỗ hổng (OSV + Apache Tomcat 11 + pnpm audit) | **Phát hiện lỗi (Medium)** | **BUG-F (Medium)** — gồm `CVE-2026-77791` (Important) & `CVE-2026-79677` (Moderate) trên `tomcat-embed-websocket:11.0.24` |

## 4. Lỗi đã xác nhận (mô tả mức phòng thủ)

Mọi lỗi đều được tự kiểm chứng phản biện độc lập trên mã nguồn `origin/main` (`c86d473`). Chi tiết tái hiện và bằng chứng thực nghiệm được giữ nội bộ trong `_workspace/MEL-92/private-audit-evidence.md` (không đưa lên git công khai theo chính sách công bố an toàn).

| Mã | Mức | Tiêu đề | Thành phần bị ảnh hưởng |
|---|---|---|---|
| **BUG-A** | High | Lệch chuẩn hóa đích lệnh STOMP cho phép mốc `receivedAt` của lệnh gameplay không do đồng hồ server quyết định | `room/match/RoomMatchIngress.java`, `RoomMatchStompController.java`, `room/realtime/RoomStompChannelInterceptor.java` |
| **BUG-B** | High | Kênh phụ dò đáp án trong phòng nhiều người qua thứ tự lọc và phản hồi của bộ chặn rò đáp án chat | `chat/service/ChatService.java`, `chat/service/ChatLeakDetector.java`, `room/match/RoomMatchService.java` |
| **BUG-C** | Medium | Không giới hạn tạo phòng và thiếu cơ chế dọn phòng chưa từng có kết nối WebSocket | `room/lobby/RoomLobbyService.java`, `room/realtime/RoomRegistry.java`, `RoomActor.java` |
| **BUG-D** | Medium | Khóa tài khoản (BR-28) và xóa tài khoản (MEL-84 / BR-21) chưa thu hồi phiên STOMP đã mở (và access token còn hạn khi bị khóa) | `identity/config/IdentitySecurityConfiguration.java`, `UserAccountsService.java`, `AccountDeletionService.java`, `room/realtime/RoomStompChannelInterceptor.java`, `room/lobby`, `game` |
| **BUG-F** | Medium | Phụ thuộc có advisory đã công bố — gồm CVE DoS WebSocket trên embedded Tomcat `11.0.24` (`CVE-2026-77791`, `CVE-2026-79677`), Jackson và frontend | `backend/pom.xml`, `frontend/package.json`, `frontend/pnpm-lock.yaml` |
| **BUG-E** | Low | Frontend thiếu `Content-Security-Policy` và `Permissions-Policy` | `frontend/vercel.json` |
| **BUG-G** | Low | Thiếu giới hạn tần suất cho `/rooms/join`, `/tracks/search` và lệnh STOMP ngoài chat | `room/lobby`, `catalog`, `room/match` |
| **BUG-H** | Low | Bộ chặn rò đáp án chat bỏ qua tiêu đề không có ký tự Latin hoặc chữ số | `chat/service/ChatLeakDetector.java` |
| **BUG-I** | Low | Rời phòng tự nguyện không hủy subscription STOMP | `room/lobby/RoomLobbyService.java` |

### Tóm tắt nguyên nhân gốc, tác động, hướng khắc phục và tiêu chí hồi quy

#### BUG-A · High · Lệch chuẩn hóa đích lệnh STOMP làm suy yếu kiểm soát mốc `receivedAt`
- **Nguyên nhân gốc (phòng thủ)**: `RoomMatchIngress.isGameplayCommand` (`RoomMatchIngress.java:87-94`) phân loại đích lệnh bằng cách đếm đoạn chuỗi thô khác với cách khớp mẫu `AntPathMatcher` của Spring Messaging (`@MessageMapping`) và khác với cách tách `roomId` của `RoomStompChannelInterceptor.authorizeRoomAccess` (`:74-97`). Khi một đích lệnh không chuẩn vẫn đi qua được kiểm thành viên và khớp `@MessageMapping` mà bỏ qua bước đóng dấu của `RoomMatchIngress`, tham số `@Header(name = RoomMatchIngress.RECEIVED_AT)` ở `RoomMatchStompController.java:32-62` rơi về cơ chế fallback đọc header phía client của Spring.
- **Tác động**: Làm sai lệch điểm thưởng tốc độ tối đa 200 điểm/vòng (BR-07), thời gian phân định hòa (BR-10) và điểm rank ghép trận nhanh (BR-24), vi phạm nguyên tắc "đồng hồ do backend quyết". Không lộ đáp án.
- **Hướng khắc phục (nhiều lớp)**:
  1. Trong `RoomMatchIngress.preSend`: luôn loại bỏ mọi header nội bộ cùng tên đến từ client (`removeNativeHeader`) trước khi đóng dấu bằng `Clock` server cho mọi frame `SEND` hướng tới `/app/rooms/`.
  2. Dùng một hàm parse & kiểm chuẩn destination duy nhất trong `RoomStompChannelInterceptor` (từ chối mọi đường dẫn không chuẩn, đoạn rỗng hoặc ký tự ngoài mẫu `^/app/rooms/[0-9a-f-]{36}/[a-z-]+$` và `^/topic/rooms/[0-9a-f-]{36}/[a-z]+$`).
  3. Tại `RoomMatchStompController`: đọc `receivedAt` chỉ từ top-level `MessageHeaders` do server gắn (không dùng fallback sang native header) và từ chối hoặc lấy trực tiếp `Clock` server khi thiếu.
- **Tiêu chí hồi quy**: Test tích hợp kênh inbound xác nhận mọi biến thể đích lệnh không chuẩn bị từ chối ở interceptor, và header thời gian do client gửi kèm không bao giờ thay đổi `receivedAt` truyền xuống `RoomMatchService`.

#### BUG-B · High · Kênh phụ dò đáp án qua bộ chặn rò đáp án trong chat
- **Nguyên nhân gốc (phòng thủ)**: Tổ hợp ba yếu tố thiết kế: (1) `RoomMatchService.beginPrepare` (`:464`) nạp `activeAnswers` sớm ngay từ pha `ROUND_PREPARE`; (2) `ChatLeakDetector.isLeakingAnswer` (`:37-92`) so khớp chuỗi con bỏ khoảng trắng trên toàn bộ tin nhắn tối đa 200 ký tự; (3) `ChatService.processMessage` (`:95-112`) kiểm tra rò đáp án trước từ cấm và trả hai mã lỗi riêng khác nhau trên `/user/queue/errors` trong khi cả hai nhánh đều không phát tin ra phòng.
- **Tác động**: Cho phép người chơi trong phòng nhiều người (kể cả `QUICK_MATCH` xếp hạng) sử dụng chat như kênh oracle để xác minh/khoanh vùng ứng viên đáp án trước khi đoán mà không mất lượt đoán sai, giữ nguyên mức 2 giây (1.000 điểm) và chuỗi combo (+20%), vi phạm nguyên tắc không lộ đáp án trước `ROUND_END` và tinh thần BR-04/BR-16.
- **Hướng khắc phục** *(tách rõ phần giảm thiểu kỹ thuật và phần quyết định nghiệp vụ BR-16)*:
  - *Giảm thiểu kỹ thuật độc lập*: (a) kiểm tra từ cấm (`bannedWordService`) trước rò đáp án và hợp nhất thành một mã lỗi + thông điệp chung (`CHAT_BLOCKED`, khớp BR-17) để đóng hoàn toàn kênh phân biệt mã lỗi; (b) chỉ nạp `activeAnswers` khi vòng thực sự chuyển sang `ROUND_IN_PROGRESS`, không nạp sớm ở `ROUND_PREPARE`.
  - *Phần hành vi chat cần Thái (PO) quyết theo BR-16* (vì ngay cả khi hợp nhất mã lỗi, người chơi vẫn quan sát được sự khác biệt giữa **tin bị chặn không phát ra phòng** với **tin được phát lên `/topic/rooms/{id}/chat`** nếu gửi tin không có từ cấm): chọn giữa (1) tắt chat văn bản tự do trong `ROUND_PREPARE` và `ROUND_IN_PROGRESS` (khuyến nghị mạnh nhất cho `QUICK_MATCH`, chỉ mở ở `LOBBY` và `ROUND_REVEAL`), hoặc (2) chỉ mở chat cho người đã kết thúc vòng / thay đổi cơ chế phản hồi để người chưa đoán xong không suy luận được trạng thái khớp đáp án từ việc tin có phát ra phòng hay không.
- **Tiêu chí hồi quy**: Kiểm tra đồng thời (a) phản hồi trên `/user/queue/errors` không phân biệt được giữa nhánh từ cấm và nhánh rò đáp án, và (b) kết quả phát tin mà người chơi quan sát được trên `/topic/rooms/{id}/chat` trước thời điểm công bố đáp án không thể dùng để xác nhận tên bài đúng/sai.

#### BUG-C · Medium · Không giới hạn tạo phòng và thiếu dọn phòng chưa từng kết nối WebSocket
- **Nguyên nhân gốc (phòng thủ)**: `RoomLobbyService.createRoom` (`:186-272`) không giới hạn số phòng theo `userId`, không rate limit, không kiểm người tạo đang ở phòng khác, và không đặt timer dọn nếu chủ phòng (`isConnected=false`) không bao giờ mở kết nối STOMP. Timer dọn duy nhất (`scheduleEmptyRoomClose`, `:979-994`) chỉ chạy sau `handleLeave` hoặc `handleDisconnectTimeout`.
- **Tác động**: Cho phép tích lũy không giới hạn `RoomSession`, `RoomActor` đơn luồng và mục `PUBLIC_ROOM` trên RAM (EC2 `t3.micro` 1 GB, heap 60%), đồng thời làm chậm `GET /rooms/public` (`listPublicRooms`, `:856-899`) theo độ phức tạp $O(N)$ tác vụ trên các actor. Không lộ dữ liệu.
- **Hướng khắc phục**: Đặt timer dọn ngay khi tạo phòng nếu quá ngưỡng (VD 2–5 phút) mà chưa có kết nối STOMP; giới hạn tối đa 1 phòng chưa đóng cho mỗi `userId`; thêm Bucket4j cho `POST /api/v1/rooms` và trần tổng số phòng hoạt động.
- **Tiêu chí hồi quy**: Phòng tạo xong không có kết nối STOMP tự đóng và giải phóng khỏi `roomsById`/`roomsByCode`/`RoomRegistry` sau timeout; tạo vượt hạn mức trả `429` hoặc từ chối khi người dùng đang ở phòng khác.

#### BUG-D · Medium · Khóa tài khoản (BR-28) và xóa tài khoản (MEL-84 / BR-21) chưa thu hồi phiên STOMP đang mở
- **Nguyên nhân gốc (phòng thủ)**:
  - `RoomStompChannelInterceptor.java:39-50,63-68` chỉ gọi `jwtDecoder.decode(...)` ở frame `CONNECT`, không tái kiểm tra trạng thái tài khoản (`LOCKED` / `mergedIntoId`) ở `SEND` hay `SUBSCRIBE`.
  - Khi xóa tài khoản (`DELETE /me`), `AccountDeletionService.java:79-98` đặt `mergedIntoId = id`, `status = LOCKED` và xóa toàn bộ bản ghi `auth_identity` lẫn `refresh_token` (`:92-95`). Nhờ đó, REST dùng JWT và STOMP `CONNECT` mới bị `JwtDecoder` (`IdentitySecurityConfiguration.java:36-47`) từ chối ngay, còn refresh cookie bị từ chối `401` vì không tìm thấy bản ghi token trong DB (`RefreshTokenService.java:95-105`, đã kiểm ở `AccountDeletionIntegrationTest.java:108-125`). Tuy nhiên 5 listener `AccountDeleted` hiện có (`AdminAccountDeletion`, `ChatAccountDeletion`, `DailyAccountDeletion`, `ProgressionAccountDeletion`, `AchievementListeners` — gọi trực tiếp `AchievementService.accountDeleted`) chỉ dọn dữ liệu và không có listener nào trong module `room` để ngắt phiên STOMP đã mở.
  - Khi admin khóa tài khoản (`UserAccountsService.java:195-209`), refresh token hiện hành bị thu hồi ngay (`tokens.revokeAllForUser` ở `:207`, khiến yêu cầu `POST /api/v1/auth/refresh` bằng token đã thu hồi trả `401 UNAUTHORIZED` tại `RefreshTokenService.java:110-127`; nhánh `403 ACCOUNT_LOCKED` ở `:144-148` chỉ áp dụng cho refresh token còn hạn và chưa bị thu hồi). Tuy nhiên `JwtDecoder` không kiểm `status = LOCKED`, nên access token còn hạn (≤ 15 phút) vẫn gọi được `/rooms/**`, `/solo/**`, `/tracks/search`, và phiên STOMP đang mở tiếp tục hoạt động vô thời hạn.
- **Tác động**: Làm suy yếu biện pháp ngăn chặn quấy rối tức thì theo BR-28 và chưa đảm bảo chấm dứt phiên realtime ngay khi người dùng tự xóa tài khoản (BR-21).
- **Hướng khắc phục** *(chốt cửa sổ REST 15 phút với PO theo câu hỏi 2 mục 6)*:
  1. Trong `RoomStompChannelInterceptor.preSend`: kiểm tra `AccountLockQuery.isLocked(userId)` (bao phủ cả khóa và xóa tài khoản vì `AccountDeletionService.erase` cũng đặt `status = LOCKED`) trên `CONNECT`, `SEND` và `SUBSCRIBE`.
  2. Bổ sung listener trong module `room` cho `AccountDeleted` và phát thêm sự kiện `AccountLocked` từ `UserAccountsService.setLocked` để kick khỏi phòng, thu hồi subscription và đóng phiên STOMP đang mở.
  3. Kiểm `AccountLockQuery` trong `RoomLobbyRestController` và `SoloGameController` (hoặc đưa vào `JwtDecoder` nếu PO muốn đóng ngay toàn bộ REST).
- **Tiêu chí hồi quy**: Test tích hợp xác nhận sau `PUT /admin/users/{id}/lock` và sau `DELETE /me`, phiên STOMP đã mở từ trước bị từ chối `SEND` (chat và lệnh phòng) và bị thu hồi subscription ngay lập tức; test refresh sau khóa xác nhận trả `401 UNAUTHORIZED` với token đã thu hồi và `403 ACCOUNT_LOCKED` với token còn hạn chưa bị thu hồi.

#### BUG-F · Medium · Phụ thuộc có advisory đã công bố (nổi bật là WebSocket DoS ở embedded Tomcat `11.0.24`)
- **Nguyên nhân gốc & đối chiếu nguồn chính thức**:
  - **Backend (`backend/pom.xml:10` — Spring Boot parent `4.1.1`)**: Danh sách runtime Maven gồm 170 thư viện, trong đó có 3 artifact embedded Tomcat phiên bản `11.0.24` (`tomcat-embed-core`, `tomcat-embed-el`, `tomcat-embed-websocket`), cùng `tools.jackson.core:jackson-core/databind:3.1.5` và `com.fasterxml.jackson.core:jackson-core/databind:2.21.5`.
  - **Đối chiếu trực tiếp danh sách chính thức Apache Tomcat 11 (`https://tomcat.apache.org/security-11.html`)**: Ngoài 4 advisory từ OSV đã loại trừ (mục 5), Tomcat `11.0.24` còn chịu ảnh hưởng bởi các lỗ hổng WebSocket / HTTP upgrade mà điều kiện kích hoạt **có mặt trực tiếp trong Meloo** (đăng ký `/ws` tại `RoomRealtimeConfiguration.java:58`, `RoomSecurityRules.java:20` mở `permitAll`, Caddy proxy WebSocket tại `infra/caddy/Caddyfile:19-23`):
    1. **`CVE-2026-77791` (Apache Important — CVSS 7.5, ảnh hưởng `11.0.0-M5`–`11.0.25`, vá ở `11.0.26`)**: DoS do vòng lặp busy-wait khi gửi thông điệp đóng WebSocket, có thể ghim CPU luồng xử lý trên EC2 `t3.micro` (2 vCPU, 1 GB RAM theo `docs/runbooks/aws-setup.md:31`).
    2. **`CVE-2026-79677` (Apache Moderate, ảnh hưởng `11.0.0-M1`–`11.0.25`, vá ở `11.0.26`)**: DoS WebSocket do mất timeout ghi bất đồng bộ.
    3. **`CVE-2026-87022` (Low, ảnh hưởng `11.0.0-M1`–`11.0.25`, vá ở `11.0.26`)**: WebSocket message smuggling khi dùng `per-message-deflate` (mặc định bật ở `tomcat-embed-websocket`).
    4. **`CVE-2026-118233` (Low, ảnh hưởng `11.0.0-M1`–`11.0.27`, vá ở `11.0.29`)**: Rò rỉ bộ nhớ trên luồng HTTP upgrade dẫn tới DoS.
  - **Jackson (`3.1.5` và `2.21.5`)**: 6/7 advisory không chạm tới (mục 5); chỉ còn `GHSA-p6pp-m3f8-5c89` (ReDoS trong `NumberInput.PATTERN_FLOAT` của `jackson-core`) có thể chạm tới body JSON đầu vào.
  - **Frontend (`frontend/package.json` & `pnpm-lock.yaml`)**: `pnpm audit --prod --json` báo **3 advisory** trong cây `dependencies`: 2 advisory `react-router` `7.18.4` (`GHSA-2rq8-3rm6-2w8f`, `GHSA-qhgm-jj2j-75wj` — chỉ ảnh hưởng SSR/framework, Meloo là SPA) và 1 advisory **`terser` (`GHSA-6jpm-p5cq-9q44` / CVE-2026-140012)** kéo qua `@tailwindcss/vite > vite > terser` do `@tailwindcss/vite` được đặt ở `dependencies` (`frontend/package.json:28`) thay vì `devDependencies`. Về tác động lên artifact: `terser` là công cụ build-time (không đóng gói vào bundle runtime trình duyệt), và `frontend/vite.config.ts:8-38` dùng cấu hình mặc định (`build.sourcemap` tắt và không cấu hình `build.minify: 'terser'` cùng `sourceMap.content`), nên artifact production hiện không bị lộ `sourcesContent`. 4 advisory còn lại trong `pnpm audit` (`cross-spawn`, 2 `minimatch`, `glob`) nằm hoàn toàn trong `devDependencies`.
- **Đánh giá mức độ**: **Nâng từ Low lên Medium** vì `CVE-2026-77791` (Apache Important) và `CVE-2026-79677` (Moderate) áp dụng trực tiếp cho endpoint `/ws` công khai trên hạ tầng EC2 `t3.micro`, kèm `GHSA-p6pp-m3f8-5c89` trên parser JSON.
- **Hướng khắc phục**:
  - Backend (ticket giữ `hot-pom`): nâng `spring-boot-starter-parent` lên bản vá mới nhất nhánh `4.1.x` hoặc override `<tomcat.version>` lên `>= 11.0.29` (vá đầy đủ `CVE-2026-77791`, `CVE-2026-79677`, `CVE-2026-87022`, `CVE-2026-118233`) và nâng `tools.jackson` (`>= 3.1.8`) + Jackson 2.x transitive.
  - Frontend (ticket giữ `hot-fe-deps`): nâng `react-router-dom` lên `>= 7.18.5`, chuyển `@tailwindcss/vite` sang `devDependencies` và cập nhật `terser >= 5.51.3` cùng các gói dev qua `pnpm update`.
- **Tiêu chí hồi quy**: `./mvnw -o dependency:list -DincludeScope=runtime` xác nhận `tomcat-embed-* >= 11.0.29` và `jackson-core >= 3.1.8`; `pnpm audit --prod --json` trả 0 advisory.

#### BUG-E · Low · Frontend thiếu `Content-Security-Policy` và `Permissions-Policy`
- **Nguyên nhân gốc & tác động**: `frontend/vercel.json:5-27` có HSTS, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy` nhưng thiếu CSP (giảm phòng thủ chiều sâu trước XSS) và `Permissions-Policy`.
- **Hướng khắc phục**: Thêm `Content-Security-Policy` (triển khai trước bằng `Content-Security-Policy-Report-Only` để xác minh không chặn ảnh bìa Deezer, Sentry hay WebSocket API) và `Permissions-Policy: geolocation=(), microphone=(), camera=()` vào `frontend/vercel.json`.
- **Tiêu chí hồi quy**: Header phản hồi HTTP của SPA chứa đủ `Content-Security-Policy` và `Permissions-Policy`; luồng chơi nhạc, ảnh bìa và phòng realtime hoạt động bình thường không bị lỗi CSP.

#### BUG-G · Low · Thiếu giới hạn tần suất cho `/rooms/join`, `/tracks/search` và lệnh STOMP
- **Nguyên nhân gốc & tác động**: `RoomLobbyService.joinRoomByCode` (`:446-513`), `CatalogController.searchTracks` (`:21-24`), `RoomMatchStompController` (`:21-67`), `RoomLobbyStompController` (`:29-57`) chưa có rate limit (không gian mã phòng là $31^6 = 887.503.681$ ký tự theo `RoomCodeGenerator.java:19-21`, xác suất đoán thấp nhưng thiếu chốt chặn brute force và giảm tải truy vấn trigram / hàng đợi `RoomActor`).
- **Hướng khắc phục**: Bổ sung Bucket4j theo `userId` cho `POST /api/v1/rooms/join` (VD 10/phút), `GET /api/v1/tracks/search` (VD 120/phút) và giới hạn tần suất lệnh STOMP theo phiên trong `RoomStompChannelInterceptor`.
- **Tiêu chí hồi quy**: Vượt ngưỡng ở các endpoint/lệnh trên trả `429 RATE_LIMITED` (REST) hoặc lỗi giới hạn tần suất (STOMP).

#### BUG-H · Low · Bộ chặn rò đáp án trong chat bỏ qua tiêu đề thuần phi Latin
- **Nguyên nhân gốc & tác động**: `ChatLeakDetector.java:37,73-100` dùng `[^a-z0-9]` nên xóa sạch chữ cái Hàn/Nhật/Trung/Thái; khi khóa rỗng thì `isLeakingAnswer` trả `false`. Kho seed `catalog-seed.json` hiện có 0/1914 bài bị ảnh hưởng, nhưng sẽ kích hoạt khi admin import bài thuần phi Latin.
- **Hướng khắc phục**: Đổi regex sang `[^\p{L}\p{N}]` và dự phòng so khớp nguyên văn sau `strip()` nếu khóa vẫn rỗng.
- **Tiêu chí hồi quy**: Unit test xác nhận tiêu đề tiếng Hàn/Nhật/Trung bị `ChatLeakDetector` phát hiện chính xác.

#### BUG-I · Low · Rời phòng tự nguyện không hủy subscription STOMP
- **Nguyên nhân gốc & tác động**: `RoomLobbyService.handleLeave` (`:829-853`) cập nhật `RoomRegistry` nhưng không gọi `revokeRoomSubscriptions(userId, roomId)` (khác với `handleKick` gọi tại `:802,806-826`). Người đã rời phòng tự nguyện nhưng giữ kết nối WebSocket vẫn tiếp tục nhận sự kiện phòng cho tới khi đóng socket. *(Ghi chú: nhánh `handleDisconnectTimeout` với nhiều phiên đã được chuyển sang mục 6 vì `RoomRegistry.java:85-103`, `RoomRegistryTest.java:37-70` chỉ phát sự kiện mất kết nối khi phiên cuối cùng đóng, và `RoomLobbyService.java:914-926` hủy timer ngay khi kết nối lại.)*
- **Hướng khắc phục**: Gọi `revokeRoomSubscriptions(userId, roomId)` trong `handleLeave` (dùng chung với `handleKick`).
- **Tiêu chí hồi quy**: Test tích hợp xác nhận sau khi gửi lệnh rời phòng tự nguyện mà vẫn giữ WebSocket, người chơi không còn nhận thêm sự kiện trên `/topic/rooms/{roomId}/*`.

## 5. Đã kiểm tra và bác bỏ

| Nghi vấn | Vì sao bác bỏ | Dòng code / bằng chứng chặn lỗi |
|---|---|---|
| Né kiểm thành viên bằng đích STOMP chèn dấu phân tách dư trước tiền tố `/rooms/` hoặc dùng ký tự đại diện `*` để nghe lén phòng khác | `AuthorizationChannelInterceptor` không khớp mẫu `/app/rooms/**` hoặc `/topic/rooms/**` khi tiền tố sai chuẩn nên rơi xuống `anyMessage().denyAll()`; `RoomStompChannelInterceptor` bắt buộc parse `UUID` hợp lệ cho `roomId` | `SecurityConfig.java:116-134` (`anyMessage().denyAll()` dòng 132), `RoomStompChannelInterceptor.java:74-92` |
| Người không thuộc phòng lợi dụng lỗi chuẩn hóa đích lệnh gameplay (`BUG-A`) | Chỉ thành viên phòng mới đi qua bước kiểm `roomDirectory.isMember(roomId, userId)`; người ngoài bị `AccessDeniedException` trước khi vào controller | `RoomStompChannelInterceptor.java:74-92` |
| Ghi đè `receivedAt` bằng header client khi gửi đúng đích lệnh chuẩn | Top-level header do `RoomMatchIngress` đóng dấu luôn được ưu tiên hơn native header của client trên đích lệnh chuẩn | `RoomMatchIngress.java:45-66` |
| Đọc đáp án bằng tìm kiếm catalog | Hợp đồng và truy vấn chỉ trả `id`, `title`, `artistName` của bài `enabled=true`, không có `previewUrl`, `providerTrackId` hay cờ bài đang chơi | `openapi.yaml:419-420`, `CatalogQueryRepository.java:119-122` |
| Brute force JWT hoặc token âm thanh HMAC | Khóa ≥ 32 byte, so sánh hằng thời gian `MessageDigest.isEqual`, token âm thanh ràng buộc `roundId` + `playerId` + `level` + TTL ≤ 2 phút | `IdentityProperties.java:46-48`, `AudioTokenCodec.java:55-66,113,135-142` |
| IDOR trận solo bằng đoán `matchId` | Trả 404 nếu `match.userId != caller` | `SoloGameService.java:642-651` |
| IDOR chi tiết lịch sử trận | Truy vấn lọc theo `mp.owner_id = ?`, trả 404 khi không khớp | `ProgressionQueries.java:31,65-74` |
| Tự lập admin bằng email Facebook chưa xác minh | `emailVerified` luôn `false` với Facebook; chỉ email Google đã xác minh khớp `MELOO_ADMIN_EMAILS` mới được đặt `ADMIN` | `OAuthLoginSupport.java:119-124`, `OAuthAccountService.java:136-142,216-218` |
| Open redirect qua `returnTo` của OAuth | Chỉ nhận đường dẫn bắt đầu bằng một `/`, cấm `//`, `\`, `%`, ký tự điều khiển `< 32`, tối đa 200 ký tự | `OAuthLoginSupport.java:68-77` |
| Giả `signed_request` của Facebook data deletion | Kiểm chữ ký HMAC-SHA256 trên payload bằng `MessageDigest.isEqual` | `FacebookDataDeletion.java:40-58` |
| BUG-F: 4 advisory Critical của Tomcat từ OSV (`GHSA-9xv2-5v5q-p794`, `GHSA-f525-44xv-f2qj`, `GHSA-gcx9-497g-6cp6`, `GHSA-h3x4-894j-xpx5`) và các CVE Apache không thuộc WebSocket/HTTP upgrade (AJP, HTTP/2, Cluster, JNDI/DataSourceRealm, OWB, CGI, RewriteValve, ExpiresFilter, Jasper, TLS/OpenSSL-FFM, web.xml security-constraint) | Meloo không dùng authenticator/realm/web.xml của Tomcat, không bật AJP, HTTP/2, TLS tại Tomcat (TLS kết thúc tại Caddy), không dùng Cluster/OWB/CGI/Jasper | `git grep 'formLogin\|httpBasic'` rỗng; `application.yml` không bật `server.ssl`/`server.http2`; `infra/caddy/Caddyfile:6-23` |
| BUG-F: 6 advisory Jackson (`GHSA-cxp5-3px4-pw24`, `GHSA-gx83-3vf8-gh7j`, `GHSA-q4xh-88c3-wmh7`, `GHSA-wjgm-6hv5-3cvf`, `GHSA-wv8q-qhhj-9h54`, `GHSA-7hhh-6rmp-j9qf`) khai thác trực tiếp | Backend không dùng `@JsonTypeInfo`, `@JsonIdentityInfo`, `XMLGregorianCalendar`, `Path` trong DTO, và Spring MVC đọc từ `InputStream` thay vì `DataInput` | `git grep 'JsonTypeInfo\|JsonIdentityInfo\|XMLGregorianCalendar\|DataInput'` rỗng trên `backend/src/main/java` |
| BUG-F: 2 advisory High của `react-router` 7.18.4 (`GHSA-2rq8-3rm6-2w8f`, `GHSA-qhgm-jj2j-75wj`) và `terser` (`GHSA-6jpm-p5cq-9q44`) ảnh hưởng runtime/artifact | Frontend chỉ chạy SPA (`createBrowserRouter`), không SSR/`HydratedRouter`; `terser` là công cụ build-time và `vite.config.ts` không bật `build.sourcemap` hay `build.minify: 'terser'` | `frontend/src/app/router.ts:1-5`, `frontend/vite.config.ts:8-38` |
| CSRF đổi trạng thái bằng cookie refresh | Chỉ `POST /auth/refresh` và `POST /auth/logout` đọc cookie; `SameSite=Lax` + POST-only + kiểm `Origin`; mọi endpoint còn lại dùng Bearer | `IdentityController.java:117-140`, `config/identity.yml:14`, `GuestAuthService.java:138-147` |
| Chiếm tài khoản bằng liên kết OAuth chéo | `POST /auth/oauth2/{provider}/link` yêu cầu Bearer của người gọi, cookie state mã hóa AES-GCM ràng buộc `userId`, `mode=link`, `provider` và `tokenHash` | `OAuthLinkService.java:58-67`, `OAuthAccountService.java:161-195` |
| Rò thông tin qua thông báo lỗi hoặc log production | `server.error.include-*: never`; `GlobalExceptionHandler` trả `ProblemDetail` chuẩn hóa; `ProblemInstance` che token âm thanh; `SafeJsonLogFormatter` chỉ in mẫu tĩnh trong allowlist và không nội suy tham số | `application.yml:47-55`, `GlobalExceptionHandler.java:42-63`, `ProblemInstance.java:22-63`, `SafeJsonLogFormatter.java:16-36` |
| Command injection trong CI `scope-guard.yml` qua `github.event.pull_request.body` | Nội dung PR truyền qua biến môi trường `PR_BODY` rồi ghi file tạm bằng `printf '%s'`, không nội suy trực tiếp trong `run:` | `.github/workflows/scope-guard.yml:25-32` |

## 6. Giới hạn đã biết và câu hỏi cần xác minh thêm

Giới hạn đã biết (không tạo Bug):
- Daily: cùng một đáp án cho mọi người trong ngày, người xong lượt có thể chia sẻ ngoài hệ thống (bản chất thử thách ngày).
- Audio: URL `/api/v1/audio/<token>` dùng được bởi bất kỳ ai cầm token trong 2 phút (vì thẻ `<audio>` không gửi được header `Authorization`); phạm vi giới hạn ở đúng mức nghe đã mở và bị thu hồi ngay khi vòng kết thúc.
- `X-Forwarded-For`: tin cậy phần tử đầu chỉ an toàn khi Caddy nằm trước và cổng `8080` không publish (`IdentityController.java:211-226`, `infra/caddy/Caddyfile:22`, `infra/scripts/test-caddy-ip-spoofing.sh`).
- Refresh/logout chấp nhận request không có header `Origin` (khách không phải trình duyệt); vẫn an toàn trước CSRF trình duyệt nhờ `SameSite=Lax` và POST-only.
- Route mặc định của Spring Security / Actuator: `/logout` (`LogoutFilter` chạy trước `AuthorizationFilter` do `SecurityConfig` không tắt `logout()`) không gây lộ dữ liệu hay xóa cookie refresh của Meloo, nhưng nên tắt tường minh (`http.logout(AbstractHttpConfigurer::disable)`) để khớp tuyệt đối với bề mặt OpenAPI. Riêng `/login` không được framework đăng ký vì `SecurityConfig.java:60-64` đặt `AuthenticationEntryPoint` tường minh (kể cả khi bật OAuth2); các route Actuator `/actuator` (trang khám phá mặc định theo `application.yml:36-45`) và `/actuator/info` đều đã bị chặn bởi `anyRequest().denyAll()` (`SecurityConfig.java:67-72`).
- GitHub Actions ghim theo tag (`actions/checkout@v7`, `docker/*@v3|v5|v6`, `dorny/paths-filter@v4`), chưa ghim commit SHA: nên cân nhắc ghim SHA cho `deploy-backend.yml` có secret AWS/SSH.
- Giá trị thử nghiệm cố định trong repo: `backend/src/main/resources/config/audio.yml:39` (chỉ profile `e2e,test`), `infra/scripts/test-caddy-ip-spoofing.sh:180-181`. Không phải secret thật; production bắt buộc dùng `SPRING_PROFILES_ACTIVE=prod` (`docker-compose.prod.yml:9`).
- Log WARN chứa `trackId` khi chuẩn bị audio thất bại ở `SoloGameService.java:680-684,912-916`: trong production `SafeJsonLogFormatter` lọc bỏ cả message lẫn tham số nên không rò ra stdout; nên đổi sang log `roundId` cho đồng nhất khi chạy local.
- `AudioController.java:135-138` đọc trực tiếp header `X-Correlation-Id` đưa vào JSON `ProblemDetail` thay vì lấy UUID đã kiểm duyệt từ `CorrelationIdFilter.REQUEST_ATTRIBUTE` (không gây XSS/header injection vì là JSON, nhưng nên đồng nhất).
- URL preview lấy từ phản hồi Deezer (`DeezerAudioSourceResolver.java:80-93`) rồi server tải về (`AudioStreamService.java:287,305,347`); tin cậy nhà cung cấp, có thể thêm allowlist host (`*.dzcdn.net`, `https`) để phòng thủ nhiều lớp.
- `DELETE /me` không yêu cầu xác thực lại (re-authentication); nếu access token bị đánh cắp trong cửa sổ 15 phút thì có thể gọi xóa tài khoản.

Câu hỏi cần xác minh thêm (chưa đủ bằng chứng để xếp lỗi hoặc cần quyết định PO):
1. **BUG-B (hành vi chat theo BR-16)**: Ngoài phần giảm thiểu kỹ thuật (hợp nhất mã lỗi, không nạp đáp án sớm ở `ROUND_PREPARE`), PO chọn phương án sản phẩm nào: (a) khóa chat văn bản tự do trong `ROUND_PREPARE` và `ROUND_IN_PROGRESS` (khuyến nghị cho `QUICK_MATCH`), hay (b) giữ chat trong vòng nhưng ẩn/không phản hồi xác nhận cho người chưa đoán xong?
2. **BUG-D (cửa sổ REST 15 phút khi khóa tài khoản)**: PO muốn giữ cửa sổ ≤ 15 phút cho REST (`ADR-005:25,31`) và chỉ ngắt ngay STOMP + chặn tạo/vào phòng, hay muốn từ chối ngay toàn bộ REST trong `JwtDecoder`?
3. **Dọn dấu vết voice chat**: Voice chat đã bỏ ngày 14/11/2026 nhưng còn `/app/rooms/{roomId}/rtc` và `/topic/rooms/{roomId}/rtc` trong `contracts/asyncapi.yaml:154,239` cùng `RoomTopic.RTC` ở `RoomEventPublisher.java:39`; chưa có `@MessageMapping` và server không phát gì lên topic này. Nên dọn ở ticket contract/cleanup riêng.
4. **Nhánh `handleDisconnectTimeout` trong kịch bản nhiều phiên (liên quan BUG-I)**: `RoomRegistry.java:85-103` và `RoomRegistryTest.java:37-70` xác nhận chỉ kích hoạt mất kết nối khi phiên cuối cùng đóng, và `RoomLobbyService.java:914-926` hủy timer ngay khi kết nối lại. Cần xác minh thêm (bằng test đồng thời chuyên biệt) xem có cửa sổ race nào giữa lúc timer hết giờ bắt đầu chạy trên `RoomActor` với một phiên mới kịp `SUBSCRIBE` lại hay không; nếu có thì gọi luôn `revokeRoomSubscriptions` ở `handleDisconnectTimeout` để phòng thủ.
5. **Metadata ID3 trong MP3 preview Deezer**: `AudioStreamService` proxy trực tiếp byte mà không bóc thẻ ID3 (`AudioStreamService.java:345-377`). Preview Deezer thông thường không chứa thẻ ID3 tên bài/ca sĩ, nhưng chưa kiểm mẫu trực tiếp trên CDN live trong phiên audit offline — nên kiểm mẫu 5–10 preview trước khi phát hành beta.
6. **Hiệu năng / dữ liệu**: Các vấn đề `@Transactional`, N+1 và tải không thuộc phạm vi audit bảo mật này (kiểm thử tải đã có ở MEL-93).

## 7. Điều phối tạo ticket Bug sang MEL-97 (BUG-00)

Để bảo vệ repository công khai khỏi lộ hướng dẫn khai thác của các lỗ hổng chưa vá, bản nháp ticket Jira đầy đủ (gồm bước tái hiện thủ công/tự động, payload kiểm chứng và đầu ra PoC) cho cả 9 lỗi xác nhận được lưu riêng tại `_workspace/MEL-92/private-audit-evidence.md` (không commit). Tóm tắt danh mục để Thái đối chiếu khi tạo ticket liên kết vào **MEL-97 (BUG-00)**:

| Mã | Mức | Lane dự kiến | Tiêu đề đề xuất trên Jira | Khóa file nóng |
|---|---|---|---|---|
| **BUG-A** | High | `be` (`room`) | Chuẩn hóa đích STOMP và bảo vệ mốc `receivedAt` khỏi header client | Không |
| **BUG-B** | High | `be` (`chat`, `room`) | Đóng kênh phụ dò đáp án qua bộ chặn rò đáp án chat (BR-16/BR-17) | Không |
| **BUG-C** | Medium | `be` (`room`) | Giới hạn tạo phòng và tự dọn phòng chưa từng kết nối WebSocket | Không |
| **BUG-D** | Medium | `be` (`identity`, `room`, `game`) | Thu hồi phiên STOMP đang mở khi khóa (BR-28) hoặc xóa tài khoản (MEL-84) | Không |
| **BUG-F** | Medium | `be` + `fe` | Nâng cấp embedded Tomcat (`>= 11.0.29`), Jackson, `react-router` và dọn `@tailwindcss/vite` | `hot-pom`, `hot-fe-deps` |
| **BUG-E** | Low | `fe` / `infra` | Bổ sung `Content-Security-Policy` và `Permissions-Policy` trong `frontend/vercel.json` | Không |
| **BUG-G** | Low | `be` (`room`, `catalog`) | Bổ sung rate limit cho `/rooms/join`, `/tracks/search` và lệnh STOMP | Không |
| **BUG-H** | Low | `be` (`chat`) | Hỗ trợ ký tự Unicode (`\p{L}\p{N}`) trong `ChatLeakDetector` | Không |
| **BUG-I** | Low | `be` (`room`) | Thu hồi subscription STOMP khi người chơi rời phòng tự nguyện (`handleLeave`) | Không |

## 8. Phụ lục: lệnh kiểm tra tĩnh và phụ thuộc đã chạy

| Việc | Lệnh |
|---|---|
| Kiểm tra phụ thuộc ticket đã merge | `bash .claude/skills/meloo-ticket/scripts/deps-merged.sh MEL-56 MEL-71` |
| Danh mục STOMP | `python3 .claude/skills/meloo-qa-check/scripts/stomp-destinations.py` |
| Đếm operation OpenAPI & kiểm tra controller | Đọc `contracts/openapi.yaml` (66 operation); `git grep -nE '@(Rest)?Controller\|@(Get\|Post\|Put\|Patch\|Delete\|Request\|Message)Mapping' backend/src/main/java`; `git grep -n 'implements ModuleSecurityRules' backend/src/main/java` |
| Phụ thuộc runtime backend + OSV + Apache Tomcat 11 | `cd backend && ./mvnw -o dependency:list -DincludeScope=runtime` (170 artifact, gồm 3 artifact `tomcat-embed-*` `11.0.24`); truy vấn `https://api.osv.dev/v1/querybatch` (Maven) và đối chiếu trực tiếp `https://tomcat.apache.org/security-11.html` |
| Phụ thuộc frontend | `cd frontend && pnpm audit --prod --json` (3 advisory) và `pnpm audit --json` (7 advisory) |
| Quét secret trên file tracked | `git ls-files \| grep -E '(^\|/)\.env($\|\.)\|\.pem$\|\.key$\|docs/\.private'`; `git grep -nIiE '(api[_-]?key\|secret\|passwd\|password\|token)\s*[:=]\s*["'\''][A-Za-z0-9+/_-]{16,}["'\'']' -- ':!frontend/pnpm-lock.yaml' ':!*.svg'` |
| Quét XSS/storage frontend | `git grep -nE 'dangerouslySetInnerHTML\|innerHTML\|outerHTML\|document\.write\|eval(\|new Function\|localStorage\|sessionStorage\|document\.cookie\|target="_blank"\|window\.open' frontend/src` |
| Kiểm tra kho seed phi Latin | Kiểm 1.914 bản ghi trong `backend/src/main/resources/seed/catalog-seed.json` theo thuật toán `ChatLeakDetector.cleanToAlphanumeric` → 0 bản ghi rỗng |

Ghi chú phạm vi kiểm thử: ticket audit không sửa mã nguồn; các kịch bản xác minh thực nghiệm cho lỗi chưa vá được chạy ngoài repo và lưu chi tiết nội bộ tại `_workspace/MEL-92/private-audit-evidence.md` để không công khai hướng dẫn khai thác trên repository `PUBLIC`.

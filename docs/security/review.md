# Báo cáo rà soát bảo mật OWASP (SEC-01 · MEL-92)

- Ngày rà soát: 02/12/2026 · Mã nguồn: `origin/main` tại `c86d473` (đã gồm MEL-93, MEL-94, MEL-95, MEL-114; riêng `c86d473` MEL-95 chỉ thêm tài liệu kinh doanh `docs/business/06-business-plan.md`, không thay đổi bề mặt tấn công).
- Tác giả: Antigravity · Reviewer: Codex · Mức review: audit (toàn repo).
- Ghi chú tiếp quản: báo cáo được kiểm chứng phản biện độc lập trực tiếp trên mã nguồn, chạy lại toàn bộ lệnh kiểm tra và PoC thực nghiệm, hoàn thiện và bổ sung phát hiện mới từ bản nháp ban đầu do phiên Claude để lại trước khi chạm hạn mức.
- Phạm vi: chỉ đọc code và chạy lệnh kiểm tra; không sửa bất kỳ file code hay cấu hình nào. Mọi PoC biên dịch và chạy ngoài repo (thư mục scratch), chỉ ghi kết quả vào báo cáo này.
- Cách đọc: mục 1 là danh mục (inventory), mục 2–3 là bảng kiểm tra "mục kiểm tra → kết quả → bằng chứng", mục 4 là lỗi đã xác nhận, mục 5 là phần đã kiểm tra và bác bỏ, mục 6 là giới hạn đã biết và câu hỏi cần xác minh thêm, mục 7 là nội dung ticket Bug soạn sẵn để Thái tạo trên Jira (liên kết MEL-97 / BUG-00), mục 8 là phụ lục lệnh kiểm tra.

## 0. Tóm tắt

| Mức | Số lỗi đã xác nhận | Mã |
|---|---|---|
| Critical | 0 | |
| High | 2 | BUG-A, BUG-B |
| Medium | 2 | BUG-C, BUG-D |
| Low | 5 | BUG-E, BUG-F, BUG-G, BUG-H, BUG-I |

Kết luận ngắn:
- Nền tảng bảo mật tổng thể tốt: mặc định `denyAll`, khóa quyền theo từng module (`ModuleSecurityRules`), kiểm quyền sở hữu tài nguyên ở tầng truy vấn dữ liệu (solo, lịch sử trận, daily), quyền admin đọc lại CSDL (`AdminAccess`), token âm thanh HMAC-SHA256 so sánh hằng thời gian và ràng buộc vòng + người chơi + mức + hạn 2 phút, refresh token lưu SHA-256 và xoay vòng theo family, OAuth state mã hóa AES-GCM có AAD, log JSON dùng danh sách mẫu cho phép tĩnh (`SafeJsonLogFormatter`), đáp án không lộ qua REST, sự kiện STOMP hay log trước khi vòng kết thúc.
- Hai lỗi mức **High** cần ưu tiên sửa ở MEL-97 (BUG-00):
  1. **BUG-A**: người chơi trong phòng nhiều người giả mạo được đồng hồ nhận lệnh của server (`receivedAt`) bằng destination có hai dấu `/` (`/app/rooms/<roomId>//guess`), luôn nhận tối đa 200 điểm thưởng tốc độ (BR-07) và gian lận mốc thời gian phân định hòa (BR-10), ảnh hưởng trực tiếp điểm rank (BR-24).
  2. **BUG-B**: kênh phụ dò đáp án thầm lặng trong phòng nhiều người (gồm cả ghép trận nhanh xếp hạng `QUICK_MATCH`) qua thứ tự kiểm tra `CHAT_ANSWER_LEAK` trước `CHAT_PROHIBITED_WORD` trong `ChatService` kết hợp so khớp chuỗi con bỏ khoảng trắng (`ChatLeakDetector`). Người chơi có thể nhồi 10–18 tên bài ứng viên + một từ cấm vào 1 tin nhắn chat tối đa 200 ký tự để xác minh/tìm nhị phân đáp án ngay từ pha `ROUND_PREPARE` mà không tốn lượt đoán sai, không mất mức 2 giây (1.000 điểm) và hoàn toàn không phát tin ra phòng.
- Không phát hiện lỗi IDOR/BOLA, nâng quyền USER/GUEST lên ADMIN, giả mạo JWT/HMAC, XSS phía frontend, hay người ngoài subscribe/gửi lệnh vào phòng không thuộc về mình.
- Kiểm chứng phản biện (tự kiểm chứng độc lập bằng đọc mã nguồn và chạy PoC trên lớp thật): 9 lỗi được xác nhận (`confirmed`), 17 nghi vấn đã kiểm tra và bác bỏ kèm dòng code chặn lỗi (mục 5), trong đó phần lớn advisory thư viện ở BUG-F được hạ xuống Low vì không khai thác được trong cấu hình thực tế của Meloo.

Quy ước kết quả trong các bảng: **Đạt** = không thấy lỗi; **Phát hiện lỗi** = có lỗi đã xác nhận (mã BUG-x); **Giới hạn đã biết** = chấp nhận được hoặc đã có ADR/BR, ghi để theo dõi.

## 1. Danh mục (inventory)

Công cụ dùng để lập danh mục: `git ls-files`, `git grep`, đọc `contracts/openapi.yaml` và `contracts/asyncapi.yaml`, `python3 .claude/skills/meloo-qa-check/scripts/stomp-destinations.py`, `./mvnw -o dependency:list`, `pnpm audit`, truy vấn OSV (`api.osv.dev`), và PoC Java chạy ngoài repo trên lớp thật.

### 1.1 REST: 66 operation trong `contracts/openapi.yaml`

Luật truy cập nằm ở 10 lớp cài đặt `ModuleSecurityRules` (`IdentitySecurityRules`, `CatalogSecurityRules`, `GameSecurityRules`, `AudioSecurityRules`, `RoomLobbySecurityRules`, `RoomSecurityRules`, `ProgressionSecurityRules`, `AchievementSecurityRules`, `DailySecurityRules`, `AdminConfiguration`), gom trong `SecurityConfig.securityFilterChain` (`backend/src/main/java/com/meloo/shared/config/SecurityConfig.java:56-93`), kết thúc bằng `requests.anyRequest().denyAll()` (dòng 72). `/actuator/health/**` mở công khai (dòng 67); `/actuator/info` bị `denyAll` dù được liệt kê trong `application.yml:40` (`exposure.include: health,info`).

| Nhóm | Operation | Luật truy cập (bằng chứng) | Kiểm quyền sở hữu / vai trò |
|---|---|---|---|
| Auth | `POST /auth/guest` | `permitAll` (`IdentitySecurityRules.java:75`) | Rate limit 5/giờ/IP (`GuestRateLimiter`, `IdentityController.java:99-105`) |
| Auth | `POST /auth/refresh`, `POST /auth/logout` | `permitAll` (`IdentitySecurityRules.java:76-77`); xác thực bằng cookie refresh | Cookie `HttpOnly; Secure; SameSite=Lax; Path=/api/v1/auth` (`IdentityController.java:180-198`); kiểm `Origin` khi có (`GuestAuthService.java:138-147`) |
| Auth | `GET /auth/oauth2/{google,facebook}` và `/callback` | `permitAll` (`IdentitySecurityRules.java:81-87`) | State + PKCE trong cookie mã hóa AES-GCM có AAD (`OAuthStateRepository.java:68-135`), `returnTo` chỉ đường dẫn tương đối (`OAuthLoginSupport.java:68-77`) |
| Auth | `POST /auth/oauth2/{provider}/link` | `authenticated` (`IdentitySecurityRules.java:85,88`) | Gắn vào `sub` của JWT (`IdentityController.java:76-90`, `OAuthLinkService.java:58-67`); khóa email/identity theo `OAuthAccountService.java:125-195` |
| Auth | `POST /auth/oauth2/facebook/data-deletion` | `permitAll` (`IdentitySecurityRules.java:80`) | Xác thực `signed_request` bằng HMAC-SHA256 và `MessageDigest.isEqual` (`FacebookDataDeletion.java:40-58`) |
| Tài khoản | `GET /me`, `DELETE /me` | `authenticated` (`IdentitySecurityRules.java:78-79`) | Chỉ tài khoản của JWT; khách không tự xóa được (`AccountDeletionService.java:35-49`) |
| Catalog | `GET /tracks/search`, `/playlists`, `/filters` | `authenticated` (`CatalogSecurityRules.java:14-16`) | Truy vấn có tham số (`CatalogQueryRepository.java:61-150`), chuỗi tìm kiếm chuẩn hóa chỉ giữ chữ/số/khoảng trắng (`TrackSearchService.java:67-74`); DTO chỉ trả `id`, `title`, `artistName`, không trả `previewUrl`/`providerTrackId` |
| Solo | 9 operation `/solo/**` | `authenticated` (`GameSecurityRules.java:13`) | `getAndValidateMatch` trả 404 nếu `match.userId != caller` (`SoloGameService.java:642-658`); rate limit tạo trận 10/phút và hành động 60/phút (`config/game.yml:4-10`) |
| Audio | `GET /audio/{token}` | `permitAll` (`AudioSecurityRules.java:20`) vì thẻ `<audio>` không gửi được header | Token HMAC 73 byte, hạn tối đa 2 phút, ràng buộc `roundId` + `playerId` + `level`; nếu có Bearer thì bắt buộc khớp `playerId` (`AudioController.java:101-123`); kiểm khóa tài khoản (`:66`) và rate limit (`:71-72`) |
| Phòng | `POST /rooms`, `/rooms/join`, `/rooms/quick-match`, `GET /rooms/public` | `authenticated` (`RoomLobbySecurityRules.java:13`) | `quick-match` chặn khách (`MatchmakingService.java:79-84`); xem BUG-C (không giới hạn tạo phòng) và BUG-G (thiếu rate limit join) |
| Hồ sơ | `GET/PATCH /me/profile`, `/me/matches`, `/me/matches/{id}`, `/me/stats`, `/me/achievements` | `authenticated` (`ProgressionSecurityRules.java:13-19`, `AchievementSecurityRules.java:12`) | Truy vấn lọc theo `owner_id` (`ProgressionQueries.java:31,65-74`) nên người khác nhận 404 |
| Bảng xếp hạng | `GET /leaderboards/all-time`, `/leaderboards/daily` | `authenticated` (`ProgressionSecurityRules.java:18`, `DailySecurityRules.java:11`) | Chỉ trả `userId` (UUID mờ), biệt danh, avatar preset, điểm; lọc bỏ khách, tài khoản khóa/đã xóa (`UserAccountsService.java:101-108`); không email |
| Daily | 7 operation `/daily/**` | `authenticated` (`DailySecurityRules.java:11`) | Lọc theo `userId` của JWT, kiểm `AccountLockQuery` (`DailyOperations.java:90-95`) và rate limit (`DailyController.java:83`); đáp án chỉ trả sau khi kết thúc lượt (`DailyOperations.java:272-275`, `DailyMapper.java:77-111`) |
| Admin | 25 operation `/admin/**` | `hasAuthority("ROLE_ADMIN")` (`AdminConfiguration.java:22`) cộng `@PreAuthorize("@adminAccess.allowed()")` (`AdminController.java:35`) | `AdminAccess.allowed()` kiểm claim `role=ADMIN` rồi đọc lại CSDL (`role=ADMIN` và `status=ACTIVE`, `AdminAccess.java:18-30`); cấm tự khóa hoặc tự hạ quyền (`AdminModerationService.java:94,112`); mọi thao tác ghi nhật ký `AuditTrail` |
| Biên | `GET /ws` (nâng cấp WebSocket) | `permitAll` (`RoomSecurityRules.java:20`) | Xác thực Bearer JWT ở frame `CONNECT` (`RoomStompChannelInterceptor.java:39-72`); `setAllowedOrigins` theo `MELOO_CORS_ALLOWED_ORIGINS` (`RoomRealtimeConfiguration.java:58`) |

Đối chiếu hợp đồng ↔ mã nguồn: đủ 66 operation trong `contracts/openapi.yaml` đều ánh xạ đúng controller triển khai interface sinh từ OpenAPI (`IdentityApi`, `CatalogApi`, `GameApi`, `AudioApi`, `RoomApi`, `ProgressionApi`, `DailyApi`, `AdminApi`) hoặc bộ lọc Spring Security OAuth2 (`IdentitySecurityRules.java:45-70`). Không có endpoint REST nào ngoài hợp đồng; mọi đường dẫn khác rơi xuống `anyRequest().denyAll()`.

### 1.2 STOMP: 12 destination gửi, 5 topic, 2 hàng đợi riêng

`python3 .claude/skills/meloo-qa-check/scripts/stomp-destinations.py` báo 19 destination trong hợp đồng, 27 chỗ dùng trong code và 4 dòng "LỆCH": `/app/rooms/**`, `/topic/rooms/**`, `/user/queue/**` (`RoomSecurityRules.java`) và tiền tố `/queue` (`RoomEventPublisher.java`). Đây là mẫu glob bảo mật và tiền tố broker, không phải destination phát sinh ngoài hợp đồng; mọi `@MessageMapping` và publisher thực tế đều khớp `contracts/asyncapi.yaml`. Riêng `/app/rooms/{roomId}/rtc` và `/topic/rooms/{roomId}/rtc` còn trong `contracts/asyncapi.yaml:154,239` và hằng `RoomTopic.RTC` còn ở `RoomEventPublisher.java:39`: dấu vết của voice chat đã bỏ ngày 14/11/2026 (xem mục 6).

| Destination | Hướng | Handler / nguồn | Kiểm quyền |
|---|---|---|---|
| `/app/rooms/{id}/ready`, `/settings`, `/kick`, `/leave` | gửi | `RoomLobbyStompController.java:29-57` | Thành viên (interceptor) + chủ phòng cho `settings`/`kick` trong `RoomLobbyService` (`:612,771`) |
| `/app/rooms/{id}/start`, `/prepared`, `/guess`, `/listen-more`, `/give-up`, `/resync` | gửi | `RoomMatchStompController.java:21-67` | Thành viên + chủ phòng cho `start` (`RoomMatchService.java:88`) + người tham gia vòng (`participant`, `playableParticipant`) |
| `/app/rooms/{id}/chat` | gửi | `ChatStompController.java:22-37` | Thành viên (qua `RoomStompChannelInterceptor`); xem BUG-B và BUG-H |
| `/topic/rooms/{id}/lobby`, `/round`, `/scoreboard`, `/chat` | nhận | `RoomEventPublisher`, `ChatService` | `SUBSCRIBE` chỉ cho thành viên (`RoomStompChannelInterceptor.java:47-50,74-97`); kick thu hồi subscription (`RoomLobbyService.java:802,806-826`); rời tự nguyện xem BUG-I |
| `/user/queue/errors`, `/user/queue/private` | nhận | `RoomEventPublisher.sendPrivate`, `ChatService.sendPrivateError` | Chỉ phiên của chính người dùng (Spring user destination) |

Thứ tự interceptor trên kênh inbound (`RoomMatchIngress.java:35-37`, `SecurityConfig.java:136-142`): `RoomMatchIngress` (gắn `melooRoomReceivedAt`) → `RoomStompChannelInterceptor` (xác thực JWT ở `CONNECT`, kiểm thành viên) → `SecurityContextChannelInterceptor` → `AuthorizationChannelInterceptor` (`simpMessageDestMatchers`, `simpSubscribeDestMatchers`, kết thúc bằng `anyMessage().denyAll()`, `SecurityConfig.java:116-134`).

### 1.3 Cấp, đổi, xóa token và phiên

| Điểm | Cơ chế | Bằng chứng |
|---|---|---|
| Access JWT | HS256, hạn 15 phút, claim `sub`, `role`, `kind`, `nickname`; secret ≥ 32 byte bắt buộc khi khởi động | `JwtTokenService.java:38-60`, `IdentityProperties.java:43-48`, `IdentitySecurityConfiguration.java:29-49` |
| Refresh token | 256 bit ngẫu nhiên (`SecureRandom`), lưu SHA-256 hex, xoay vòng theo `familyId`, phát hiện dùng lại (thu hồi cả family), grace 10 giây cho race | `RefreshTokenService.java:56-70,95-174` |
| Cookie refresh | `HttpOnly`, `Secure` (mặc định `true`), `SameSite=Lax`, `Path=/api/v1/auth`, hạn 30 ngày | `IdentityController.java:180-198`, `config/identity.yml:8-14` |
| OAuth Google/Facebook | State + PKCE mã hóa AES-GCM trong cookie 5 phút (`OAuthStateRepository.java:33,68-135`); email Google bắt buộc `email_verified`; Facebook không được lập admin hay chiếm tài khoản qua email; `returnTo` chỉ đường dẫn tương đối | `OAuthLoginSupport.java:68-77,116-128`, `OAuthAccountService.java:114-146,216-218` |
| Token âm thanh | HMAC-SHA256, 41 byte payload + 32 byte chữ ký = 73 byte, hạn ≤ 2 phút (+ 30 giây skew), so sánh `MessageDigest.isEqual`, secret độc lập JWT, từ chối khóa `change-me-` | `AudioTokenCodec.java:39-68,90-145`, `AudioServiceImpl.java:52-66` |
| Khóa tài khoản (admin) | Đổi `status=LOCKED` và thu hồi toàn bộ refresh token | `UserAccountsService.java:195-209` (hiệu lực tức thì xem BUG-D) |
| Xóa tài khoản (MEL-84, MEL-114) | Ẩn danh hóa, tự tham chiếu `mergedIntoId = id`, xóa `auth_identity` và `refresh_token`, phát sự kiện `AccountDeleted`; JWT cũ bị `JwtDecoder` từ chối ngay (`existsByIdAndMergedIntoId`) | `AccountDeletionService.java:34-98`, `IdentitySecurityConfiguration.java:36-47` |
| Xóa dữ liệu qua Facebook | Kiểm chữ ký `signed_request` HMAC-SHA256 hằng thời gian, xóa theo `provider_subject` | `FacebookDataDeletion.java:37-70` |

### 1.4 Cấu hình hạ tầng và biên

| Thành phần | Nội dung | Bằng chứng |
|---|---|---|
| Caddy (API) | HSTS preload, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, ẩn `Server`; ghi đè `X-Forwarded-For` bằng `{remote_host}`; `admin off` | `infra/caddy/Caddyfile:3,9-16,21-23` |
| Docker Compose prod | Backend chỉ `expose: "8080"` trong mạng nội bộ `meloo-internal`, không `ports:`; access log Tomcat dùng `%m` + `%s` + `X-Correlation-Id` (không log URI nên không lộ token âm thanh); JVM `MaxRAMPercentage=60`; `SPRING_PROFILES_ACTIVE=prod` | `infra/compose/docker-compose.prod.yml:9,28,36,41-42` |
| Dockerfile backend | Build 2 tầng, chạy user không phải root `meloo` | `backend/Dockerfile:23-38` |
| CORS | Danh sách origin từ `MELOO_CORS_ALLOWED_ORIGINS`, `allowCredentials=true`, header cho phép cố định `Authorization`, `Content-Type`, `X-Correlation-Id`; trả ProblemDetail 403 khi từ chối | `SecurityConfig.java:95-114`, `ProblemCorsProcessor.java:43-61` |
| CSRF Spring | Tắt (`csrf.disable`); API dùng Bearer, chỉ `refresh`/`logout`/OAuth dùng cookie | `SecurityConfig.java:58`, `ADR-005` |
| Rate limit (Bucket4j / cửa sổ) | Guest 5/giờ/IP; solo (10 tạo/phút, 60 hành động/phút); audio (5/token/phút, 30/người/phút); daily; chat 1 tin/giây | `GuestRateLimiter`, `SoloRateLimiter`, `AudioRateLimiter`, `DailyRateLimiter`, `ChatRateLimiter` |
| Frontend (Vercel) | HSTS preload, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`; thiếu CSP và `Permissions-Policy` (xem BUG-E) | `frontend/vercel.json:5-27` |
| Frontend token | Access token chỉ giữ trong Zustand bộ nhớ (không `localStorage`/`sessionStorage`/`document.cookie`); chống gọi refresh trùng bằng `inflight` promise | `frontend/src/shared/api/authStore.ts:13-39`, `refresh.ts:74-89`, `client.ts:28-43` |
| WebSocket frontend | Gửi JWT qua STOMP `connectHeaders: { Authorization: Bearer ... }`, không đưa token vào query string URL | `frontend/src/shared/realtime/stompClient.ts:74-77` |
| Sentry frontend/backend | `send-default-pii: false`, `max-breadcrumbs: 0`; frontend `beforeSend` xóa message/URL/attachments, chỉ giữ pathname file bundle `/assets/*.js` | `application.yml:57-76`, `frontend/src/shared/monitoring/index.ts:17-48` |
| PWA service worker | Chỉ cache `offline.html` và icon; `NetworkOnly` cho điều hướng; loại `/api`, `/audio`, `/ws` và tệp media | `frontend/src/app/pwa/config.ts:24-40` |
| CI/CD | `permissions:` tối thiểu từng job, không `pull_request_target`, `PR_BODY` truyền qua `env:` (tránh script injection), deploy mở SSH tạm thời theo IP runner rồi thu hồi (`always()`), `StrictHostKeyChecking=yes` | `.github/workflows/ci.yml`, `scope-guard.yml`, `deploy-backend.yml` |
| Phụ thuộc | Backend 170 thư viện runtime (`./mvnw -o dependency:list`), frontend theo `pnpm-lock.yaml` | mục BUG-F |

## 2. Checklist OWASP Top 10 (2021) cho toàn hệ thống

| Mục | Kiểm tra | Kết quả | Bằng chứng |
|---|---|---|---|
| A01 Broken Access Control | Mọi đường mặc định `denyAll`; không có endpoint nào ngoài danh sách | Đạt | `SecurityConfig.java:72`; 66 operation đối chiếu ở mục 1.1 |
| A01 | USER/GUEST gọi `/admin/**` | Đạt (403) | `AdminConfiguration.java:22`, `AdminController.java:35`, `AdminAccess.java:18-30` (đọc lại CSDL) |
| A01 | Nâng quyền: tự đổi `role` qua JWT hoặc `PATCH /me/profile` | Đạt | `role` chỉ đặt bởi `UserAccountsService.setRole` (admin) và `OAuthAccountService.java:216-218` (email Google đã xác minh trong `MELOO_ADMIN_EMAILS`); `PATCH /me/profile` chỉ nhận `nickname` và `avatarId` (`ProgressionController.java:40-46`) |
| A01 | IDOR/BOLA solo, lịch sử trận, hồ sơ, daily | Đạt | `SoloGameService.java:642-651`; `ProgressionQueries.java:31,65-74`; daily lấy `userId` từ JWT (`DailyController.java:76-91`) |
| A01 | Người ngoài subscribe/gửi vào phòng khác | Đạt | PoC mục 3.2: Mallory bị `AccessDeniedException` ở mọi dạng destination thử |
| A01 | Khóa tài khoản có hiệu lực tức thì (BR-28) | Phát hiện lỗi | BUG-D |
| A01 | Thu hồi subscription khi rời phòng | Phát hiện lỗi (Low) | BUG-I |
| A02 Cryptographic Failures | JWT/HMAC/refresh/OAuth state | Đạt | JWT HS256 secret ≥ 32 byte (`IdentityProperties.java:46-48`); audio secret khác JWT, ≥ 32 byte, cấm `change-me-` (`AudioTokenCodec.java:55-66`); refresh lưu SHA-256 (`RefreshTokenService.java:62-70`); OAuth state AES-GCM 128-bit tag + AAD (`OAuthStateRepository.java:68-130`); TLS kết thúc tại Caddy, HSTS preload |
| A02 | Secret trong repo (file tracked) | Đạt | `git ls-files` chỉ có `.env.example` và `frontend/.env.example`, không có `.env`, `.pem`, `.key`, `docs/.private`; `git grep` chỉ thấy khóa thử nghiệm cố định (mục 6) |
| A03 Injection | SQL | Đạt | Tham số hóa hoàn toàn (`CatalogQueryRepository.java:61-150`, `ProgressionQueries.java:48-100`, JPA); chuỗi tìm kiếm loại bỏ ký tự đặc biệt (`TrackSearchService.java:18,67-74`) |
| A03 | XSS | Đạt | React tự thoát chuỗi; `git grep` cho `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write`, `eval(`, `new Function` trên `frontend/src` rỗng; chat từ chối thẻ HTML (`ChatSanitizer.java:15-16,39-44`); liên kết ngoài có `rel="noopener noreferrer"` (`RoundReveal.tsx:79`, `RoundList.tsx:55-56`) |
| A03 | Header/log injection | Đạt | `CorrelationIdFilter.java:38-47` chỉ nhận UUID hợp lệ cho header/MDC; `SafeJsonLogFormatter.java:16-36` chỉ phát mẫu tĩnh trong allowlist và không nội suy tham số |
| A04 Insecure Design | Server là trọng tài (đáp án, điểm, đồng hồ) | Phát hiện lỗi | BUG-A (giả mạo `receivedAt` trong phòng), BUG-B (kênh phụ dò đáp án qua chat) |
| A04 | Giới hạn tài nguyên | Phát hiện lỗi | BUG-C (tạo phòng ma không giới hạn), BUG-G (thiếu rate limit join/search/STOMP) |
| A05 Security Misconfiguration | Header bảo mật | Phát hiện lỗi (Low) | Caddy đủ; frontend (`vercel.json`) thiếu CSP và `Permissions-Policy`: BUG-E |
| A05 | CORS | Đạt | Danh sách origin theo biến môi trường, header cố định (`SecurityConfig.java:95-106`); WebSocket `setAllowedOrigins` cùng danh sách (`RoomRealtimeConfiguration.java:58`); `env.prod.example` bắt buộc đặt biến này |
| A05 | Actuator, xử lý lỗi | Đạt | `exposure.include: health,info`, `show-details: never`, `server.error.include-stacktrace/message: never` (`application.yml:36-50`); `/actuator/info` bị `denyAll`; `GlobalExceptionHandler` không trả stack trace; `ProblemInstance.java:22-63` che token âm thanh trong `instance` |
| A05 | Cổng backend, container | Đạt | `expose: "8080"` không `ports:` (`docker-compose.prod.yml:41-42`), chạy non-root user `meloo` (`backend/Dockerfile:32`); `infra/scripts/test-caddy-ip-spoofing.sh` kiểm giả `X-Forwarded-For` |
| A06 Vulnerable Components | Phụ thuộc có advisory | Phát hiện lỗi (Low) | BUG-F |
| A07 Identification & Authentication Failures | Brute force, phiên, xóa tài khoản | Đạt | Guest 5/giờ/IP; refresh xoay vòng + phát hiện dùng lại (`RefreshTokenService.java:111-128`); OAuth state/PKCE; xóa tài khoản thu hồi JWT ngay qua `JwtDecoder` (`IdentitySecurityConfiguration.java:39-42`) |
| A07 | CSRF cho cookie refresh | Đạt (có giới hạn) | `SameSite=Lax` + POST-only + kiểm `Origin` khi có (`GuestAuthService.java:138-147`); thiếu `Origin` vẫn chấp nhận (mục 6) |
| A07 | Hiệu lực khi khóa tài khoản | Phát hiện lỗi | BUG-D |
| A08 Software & Data Integrity Failures | CI/CD, deserialization | Đạt (có ghi chú) | Không `pull_request_target`, `PR_BODY` qua `env:` (`scope-guard.yml:25-32`); deploy mở SSH theo IP runner rồi thu hồi (`deploy-backend.yml:144-275`); GitHub Actions ghim theo tag chưa ghim SHA (mục 6); Jackson bật `fail-on-unknown-properties: true` (`application.yml:7`) và không dùng `@JsonTypeInfo` (`git grep` rỗng) |
| A09 Security Logging & Monitoring Failures | Log lộ dữ liệu | Đạt (có ghi chú) | Access log Tomcat chỉ `%m` + `%s` + `correlationId`; `SafeJsonLogFormatter.java:32-34` chỉ in mẫu tĩnh trong `SAFE_TEMPLATES`, không nội suy đối số (kể cả dòng `LOGGER.warn` chứa `trackId` ở `SoloGameService.java:680-684,912-916` cũng bị chặn ở production, ghi chú mục 6); Sentry tắt PII |
| A09 | Nhật ký thao tác admin | Đạt | `AuditTrail` ghi mọi thao tác quản trị, xem qua `/admin/audit-logs` |
| A10 SSRF | Yêu cầu HTTP ra ngoài | Đạt | Chỉ gọi Deezer/iTunes theo `base-url` cấu hình với `providerTrackId` qua biến URI/query (`DeezerAudioSourceResolver.java:81-84`, `DeezerMusicProvider.java:117`, `ItunesMusicProvider.java:131`); admin import nhận `query` hoặc `providerTrackId`, không nhận URL (`AdminCatalogService.java:172-196`); URL preview lấy từ phản hồi Deezer (mục 6) |

## 3. Kiểm tra theo endpoint và destination

### 3.1 REST (rút gọn theo nhóm có cùng hành vi)

| Nhóm | Mục kiểm tra | Kết quả | Bằng chứng |
|---|---|---|---|
| Auth | Xác thực bắt buộc / công khai đúng chủ đích | Đạt | `IdentitySecurityRules.java:73-89` |
| Auth | Nickname hợp lệ (3–20, từ cấm) và rate limit | Đạt | `NicknameValidator`, `IdentityController.java:93-105` |
| Auth | Tin `X-Forwarded-For` | Giới hạn đã biết | `IdentityController.java:220-226` lấy phần tử đầu; an toàn vì Caddy ghi đè (`Caddyfile:22`) và backend không publish cổng; nếu triển khai bỏ Caddy sẽ bị giả IP né rate limit |
| Auth | Refresh/logout từ origin lạ | Đạt | `GuestAuthService.java:138-147` trả 403 với `Origin` lạ |
| Auth | Xoay vòng, dùng lại refresh token | Đạt | `RefreshTokenService.java:95-174` |
| Auth | Xóa tài khoản, hiệu lực JWT cũ | Đạt | `AccountDeletionService.java:34-98`, `IdentitySecurityConfiguration.java:36-47` |
| Catalog | Tìm kiếm không lộ bài đang chơi | Đạt | Hợp đồng (`openapi.yaml:419-420`); `CatalogQueryRepository.java:119-122` chỉ trả `id`, `title`, `artistName`, không có `previewUrl` hay `providerTrackId` |
| Catalog | Giới hạn kích thước truy vấn | Đạt | `q` `maxLength: 100` (`openapi.yaml:429`), `size ≤ 50` (`openapi.yaml:3028-3030`, `TrackSearchService.java:36`) |
| Solo | Không lộ đáp án trong `RoundState` | Đạt | `SoloDtoMapper.toRoundStateDto` (`:44-58`) chỉ trả level, thời gian, clip; đáp án chỉ ở `toRoundResultDto` (`:60-76`) sau khi vòng kết thúc (`SoloGameService.getRoundResult` trả 409 `ROUND_NOT_FINISHED`, `:530-553`) |
| Solo | Điểm và thời gian do server tính | Đạt | `Clock` phía server (`SoloGameService.java:458`), không nhận mốc giờ từ client |
| Solo | Gợi ý "đúng ca sĩ" | Giới hạn đã biết | `rightArtist` là gợi ý theo BR-06, vẫn tính đoán sai |
| Audio | Token sai chữ ký, hết hạn, sai độ dài | Đạt | `AudioTokenCodec.java:90-145` |
| Audio | Token dùng sau khi vòng kết thúc | Đạt | `AudioStreamService.streamAudioClip` (`:158-161`) chỉ phục vụ khi `roundId` còn trong `activeRounds`; `releaseRoundAudio` gọi khi kết thúc vòng (`SoloGameService.java:466`, `RoomMatchService.java:364,712`) |
| Audio | Chia sẻ URL âm thanh cho người khác | Giới hạn đã biết | `permitAll` vì thẻ `<audio>`; chỉ khi kèm Bearer mới so `playerId` (`AudioController.java:101-123`); rủi ro giới hạn trong 2 phút và đúng mức người chơi đã mở |
| Phòng | `createRoom`, `joinRoomByCode` | Phát hiện lỗi | BUG-C (tạo phòng ma không giới hạn), BUG-G (thiếu rate limit join) |
| Phòng | Danh sách công khai không lộ mã phòng riêng | Đạt | `listPublicRooms` lọc `RoomSession::isPublic` (`RoomLobbyService.java:858-870`) |
| Phòng | Mã phòng | Giới hạn đã biết | 6 ký tự từ tập 31 ký tự (`RoomCodeGenerator.java:19-21`), `SecureRandom` (`:26`), không gian $31^6 = 887.503.681$ (≈ 887,5 triệu giá trị); an toàn khi bổ sung rate limit (BUG-G) |
| Progression | Lịch sử/thống kê/hồ sơ chỉ của chính mình | Đạt | `ProgressionQueries.java:31,65-74,129-152` |
| Daily | Đáp án chỉ sau khi xong lượt | Đạt | `DailyOperations.java:272-275` (`ROUND_NOT_FINISHED`), kiểm `AccountLockQuery` (`:92`), rate limit (`DailyController.java:83`) |
| Daily | Cùng một đáp án cho mọi người | Giới hạn đã biết | Người đã xong có thể kể đáp án cho người chưa chơi; bản chất thử thách ngày |
| Admin | Quyền, tự khóa, nhật ký | Đạt | `AdminAccess.java:18-30`, `AdminModerationService.java:94,112`, `AuditTrail` |
| Admin | Import bài không có SSRF | Đạt | `AdminController.java:126-136`, `AdminCatalogService.java:172-196` nhận `query` hoặc `providerTrackId`, không nhận URL |

### 3.2 STOMP và Chat: kịch bản tấn công đã chạy thực nghiệm bằng lớp thật

PoC biên dịch và chạy ngoài repo bằng chính các lớp của backend (`SecurityConfig.messageAuthorizationManager`, `RoomSecurityRules`, `RoomStompChannelInterceptor`, `RoomMatchIngress`, `RoomMatchIngressTracker`, `SimpAnnotationMethodMessageHandler`, `RoomMatchStompController`, `ChatStompController`, `ChatService`, `ChatLeakDetector`, `BannedWordService`, `ChatSanitizer`, `ChatRateLimiter`; mock `RoomMatchService` và `SimpMessagingTemplate` để bắt tham số). Với "Mallory" là người dùng hợp lệ nhưng không thuộc phòng nạn nhân và "Thành viên" là người thuộc phòng:

| Kịch bản | Người gửi | Kết quả thực nghiệm | Kết luận |
|---|---|---|---|
| `SUBSCRIBE /topic/rooms/<phòng>/chat` | Mallory | `AccessDeniedException: Only room members can use room destinations` | Đạt |
| `SUBSCRIBE /topic/rooms/*/chat` (ký tự đại diện) | Mallory | `AccessDeniedException: The STOMP destination or principal is invalid` | Đạt |
| `SUBSCRIBE /topic//rooms/*/chat` (hai dấu `/` để né tiền tố) | Mallory | `AccessDeniedException: Access Denied` (do `AuthorizationChannelInterceptor`) | Đạt (bác bỏ nghi vấn, mục 5) |
| `SEND /app/rooms/<phòng>/chat`, `/app//rooms/<phòng>/chat`, `/app/rooms/<phòng>//guess` | Mallory | Cả ba bị `AccessDeniedException`; controller không được gọi | Đạt |
| `SUBSCRIBE /topic/rooms/<phòng>/chat` | Thành viên | ACCEPTED | Đúng thiết kế |
| `SEND /app/rooms/<phòng>/guess` kèm native header `melooRoomReceivedAt: 2026-12-02T10:00:00Z` (khi server ở `10:00:30Z`) | Thành viên | `receivedAt` tới `RoomMatchService.guess` = `2026-12-02T10:00:30Z` (giờ server) | Đạt |
| `SEND /app/rooms/<phòng>//guess` kèm cùng native header | Thành viên | `receivedAt` tới `RoomMatchService.guess` = `2026-12-02T10:00:00Z` (giả mạo thành công) | **Lỗi: BUG-A (High)** |
| `SEND /app/rooms/<phòng>//give-up` kèm cùng native header | Thành viên | `receivedAt` tới `RoomMatchService.giveUp` = `2026-12-02T10:00:00Z` (giả mạo thành công) | **Lỗi: BUG-A (High)** |
| `ChatService.processMessage` (đáp án `"Lạc Trôi"`): gửi `"chayngaydi noynaycoanh lactroi haytraochoanh dm"` | Thành viên | Lỗi riêng `CHAT_ANSWER_LEAK`, KHÔNG phát ra `/topic/rooms/<phòng>/chat` | **Lỗi: BUG-B (High)** |
| `ChatService.processMessage` (đáp án `"Lạc Trôi"`): gửi `"chayngaydi noynaycoanh emcuangayhomqua haytraochoanh dm"` | Thành viên | Lỗi riêng `CHAT_PROHIBITED_WORD`, KHÔNG phát ra `/topic/rooms/<phòng>/chat` | **Lỗi: BUG-B (High)** |

| Mục STOMP | Kết quả | Bằng chứng |
|---|---|---|
| `CONNECT` bắt buộc Bearer JWT hợp lệ | Đạt | `RoomStompChannelInterceptor.java:54-72` |
| `SEND`/`SUBSCRIBE` chỉ thành viên, parse `UUID` | Đạt | `RoomStompChannelInterceptor.java:74-97`; `RoomDirectory.isMember` đọc từ `RoomRegistry` |
| Lệnh chỉ chủ phòng (`settings`, `kick`, `start`) | Đạt | `RoomLobbyService.java:612,771`; `RoomMatchService.java:88` |
| Thay đổi trạng thái phòng chỉ qua hàng đợi phòng | Đạt | `RoomActor`, `actor.execute(...)` ở `RoomLobbyService`, `RoomMatchService` |
| Đáp án không lộ trong `/topic/.../round`, `/scoreboard`, `/user/queue/private` | Đạt | `RoundStartEvent`, `PlayerGuessedEvent`, `ListenMoreOpenedEvent`, `ResyncStateMessage` (`RoomMatchService.java:959-971`) chỉ trả `match.answer` khi `ROUND_REVEAL` hoặc `FINISHED` |
| Chat chặn rò đáp án (BR-16) | Phát hiện lỗi | BUG-B (High: kênh phụ dò đáp án thầm lặng), BUG-H (Low: bỏ qua tiêu đề phi Latin) |
| Kick thu hồi subscription | Đạt | `RoomLobbyService.java:802,806-826` |
| Rời phòng tự nguyện / hết giờ mất kết nối thu hồi subscription | Phát hiện lỗi (Low) | BUG-I (`handleLeave` `:829-853` và `handleDisconnectTimeout` `:960-977` không gọi `revokeRoomSubscriptions`) |
| Giới hạn tần suất lệnh STOMP | Phát hiện lỗi (Low) | BUG-G (chỉ chat có `ChatRateLimiter`) |
| Origin của WebSocket | Đạt | `setAllowedOrigins(...)` (`RoomRealtimeConfiguration.java:58`); xác thực bằng header STOMP, không dùng cookie nên không bị CSWSH |
| Hiệu lực khóa tài khoản trên phiên STOMP đang mở | Phát hiện lỗi | BUG-D |

### 3.3 Các kịch bản trọng tâm của ticket

| Kịch bản | Kết quả | Bằng chứng |
|---|---|---|
| USER/GUEST gọi API admin | Đạt (403) | `AdminConfiguration.java:22`, `AdminAccess.java:18-30` |
| Nâng quyền, tạo JWT giả | Đạt | HS256 với secret ≥ 32 byte; `JwtValidators.createDefault()`; admin đối chiếu lại CSDL |
| IDOR/BOLA solo, lịch sử, hồ sơ, daily | Đạt | mục 3.1 |
| Người ngoài subscribe/gửi lệnh vào phòng | Đạt | mục 3.2 |
| Xem hoặc dò đáp án trước khi vòng kết thúc (REST, STOMP, token, chat, log) | Phát hiện lỗi | REST/STOMP/token/log đạt; **chat có kênh phụ dò đáp án thầm lặng: BUG-B (High)** |
| Sửa điểm/thời gian từ client | Phát hiện lỗi | **BUG-A (High)** ở phòng nhiều người; solo và daily đạt |
| Rate limit | Phát hiện lỗi (Low) | Có ở guest/solo/audio/daily/chat; thiếu ở tạo phòng (BUG-C), join-by-code, tìm kiếm, STOMP (BUG-G) |
| CORS | Đạt | mục 2 (A05) |
| CSRF cho cookie refresh | Đạt (có giới hạn) | mục 2 (A07) |
| Security headers | Phát hiện lỗi (Low) | Caddy đủ; frontend thiếu CSP và `Permissions-Policy` (BUG-E) |
| Secret trong repo (chỉ quét file tracked) | Đạt | `git ls-files` và `git grep` không thấy secret thật |
| Thư viện có lỗ hổng | Phát hiện lỗi (Low) | BUG-F |

## 4. Lỗi đã xác nhận

Mọi lỗi mức High và Medium (BUG-A, BUG-B, BUG-C, BUG-D) và các lỗi Low (BUG-E đến BUG-I) đều được tự kiểm chứng phản biện độc lập trực tiếp trên mã nguồn (`origin/main` `c86d473`); BUG-A và BUG-B được xác nhận bổ sung bằng PoC chạy trên lớp thật (mục 3.2), BUG-F được xác nhận bằng `mvn dependency:list` + API OSV + `pnpm audit`.

| Mã | Mức | Tiêu đề | Thành phần |
|---|---|---|---|
| BUG-A | High | Giả mạo thời điểm nhận lệnh `receivedAt` bằng destination có `//` | `room/match/RoomMatchIngress.java`, `RoomMatchStompController.java` |
| BUG-B | High | Kênh phụ dò đáp án thầm lặng qua bộ chặn lộ đáp án chat (`CHAT_ANSWER_LEAK` vs `CHAT_PROHIBITED_WORD`) | `chat/service/ChatService.java`, `ChatLeakDetector.java`, `room/match/RoomMatchService.java` |
| BUG-C | Medium | Tạo phòng không giới hạn, phòng ma không bao giờ bị dọn và làm chậm danh sách công khai | `room/lobby/RoomLobbyService.java` |
| BUG-D | Medium | Khóa tài khoản (BR-28) không có hiệu lực với phiên STOMP đang mở và access token còn hạn | `identity`, `room/realtime`, `room/lobby`, `chat`, `game` |
| BUG-E | Low | Frontend thiếu `Content-Security-Policy` và `Permissions-Policy` | `frontend/vercel.json` |
| BUG-F | Low | Phụ thuộc có advisory: Tomcat 11.0.24, Jackson 3.1.5 / 2.21.5, react-router 7.18.4 | `backend/pom.xml`, `frontend/package.json` |
| BUG-G | Low | Thiếu giới hạn tần suất cho `/rooms/join`, `/tracks/search` và lệnh STOMP | `room/lobby`, `catalog`, `room/match` |
| BUG-H | Low | Bộ chặn rò đáp án trong chat bỏ qua tiêu đề không có ký tự Latin hoặc chữ số | `chat/service/ChatLeakDetector.java` |
| BUG-I | Low | Rời phòng tự nguyện và hết giờ mất kết nối không hủy subscription STOMP | `room/lobby/RoomLobbyService.java` |

## 5. Đã kiểm tra và bác bỏ

| Nghi vấn | Vì sao bác bỏ | Dòng code / bằng chứng chặn lỗi |
|---|---|---|
| Né kiểm thành viên bằng `/app//rooms/<id>/chat` hoặc `/topic//rooms/*/chat` (hai dấu `/` ngay sau tiền tố, `RoomStompChannelInterceptor.isRoomDestination` dùng `startsWith`) rồi đăng ký ký tự đại diện nghe mọi phòng | `AuthorizationChannelInterceptor` với `simpMessageDestMatchers("/app/rooms/**")` và `simpSubscribeDestMatchers("/topic/rooms/**")` không khớp đường dẫn có `//` ngay sau tiền tố nên rơi xuống `anyMessage().denyAll()`. PoC mục 3.2: cả `SEND` lẫn `SUBSCRIBE` bị `AccessDeniedException: Access Denied` | `SecurityConfig.java:116-134` (`anyMessage().denyAll()` dòng 132); PoC mục 3.2 |
| Người ngoài gửi `/app/rooms/<id>//guess` để giả `receivedAt` | Chỉ thành viên mới đi qua được kiểm thành viên (`<id>//guess` vẫn tách `segments[0]` là `roomId`), người ngoài bị chặn trước khi vào handler | `RoomStompChannelInterceptor.java:74-92` (PoC: Mallory bị `AccessDeniedException: Only room members can use room destinations`) |
| Giả `receivedAt` bằng native header khi gửi đúng destination chuẩn `/app/rooms/<id>/guess` | Header top-level `melooRoomReceivedAt` do `RoomMatchIngress` đóng dấu được Spring ưu tiên hơn native header của client | `RoomMatchIngress.java:45-66` (PoC: `receivedAt` = giờ server `10:00:30Z`) |
| Đọc đáp án bằng tìm kiếm catalog | Hợp đồng và truy vấn chỉ trả `id`, `title`, `artistName` của toàn bộ bài `enabled=true`, không trả `previewUrl`, `providerTrackId` hay đánh dấu bài đang chơi | `openapi.yaml:419-420`, `CatalogQueryRepository.java:119-122` |
| Brute force JWT hoặc token âm thanh HMAC | Khóa ≥ 32 byte, so sánh hằng thời gian `MessageDigest.isEqual`, token âm thanh ràng buộc `roundId` + `playerId` + `level` + hạn tối đa 2 phút | `IdentityProperties.java:46-48`, `AudioTokenCodec.java:55-66,113,135-142` |
| IDOR trận solo bằng đoán `matchId` | Trả 404 nếu `match.userId != caller` | `SoloGameService.java:642-651` |
| IDOR chi tiết lịch sử trận | Truy vấn lọc theo `mp.owner_id = ?`, trả 404 khi rỗng | `ProgressionQueries.java:31,65-74` |
| Tự lập admin bằng email Facebook chưa xác minh | `emailVerified` luôn `false` với Facebook; chỉ email Google đã xác minh khớp `MELOO_ADMIN_EMAILS` mới được đặt `ADMIN` | `OAuthLoginSupport.java:119-124`, `OAuthAccountService.java:136-142,216-218` |
| Open redirect qua `returnTo` của OAuth | Chỉ nhận đường dẫn bắt đầu bằng một `/`, không `//`, không `\`, không ký tự điều khiển `< 32`, không `%`, ≤ 200 ký tự | `OAuthLoginSupport.java:68-77` |
| Giả `signed_request` của Facebook data deletion | Kiểm chữ ký HMAC-SHA256 trên payload bằng `MessageDigest.isEqual` | `FacebookDataDeletion.java:40-58` |
| BUG-F: 4 advisory Critical của Tomcat 11.0.24 (`GHSA-9xv2-5v5q-p794`, `GHSA-f525-44xv-f2qj`, `GHSA-gcx9-497g-6cp6`, `GHSA-h3x4-894j-xpx5`) khai thác được | Meloo không dùng DIGEST/FORM authenticator hay `web.xml` security-constraint của Tomcat, và không bật TLS/HTTP2 tại Tomcat (TLS kết thúc ở Caddy) | `git grep 'formLogin\|httpBasic'` rỗng; `application.yml` không bật `server.ssl`/`server.http2`; `infra/caddy/Caddyfile:6-23` |
| BUG-F: 6 advisory Jackson (`GHSA-cxp5-3px4-pw24`, `GHSA-gx83-3vf8-gh7j`, `GHSA-q4xh-88c3-wmh7`, `GHSA-wjgm-6hv5-3cvf`, `GHSA-wv8q-qhhj-9h54`, `GHSA-7hhh-6rmp-j9qf`) khai thác trực tiếp | Backend không dùng `@JsonTypeInfo`, `@JsonIdentityInfo`, `XMLGregorianCalendar`, `Path` trong DTO, và Spring MVC đọc từ `InputStream` thay vì `DataInput` | `git grep 'JsonTypeInfo\|JsonIdentityInfo\|XMLGregorianCalendar\|DataInput'` rỗng trên `backend/src/main/java` |
| BUG-F: 2 advisory High của `react-router` 7.18.4 (`GHSA-2rq8-3rm6-2w8f`, `GHSA-qhgm-jj2j-75wj`) khai thác được | Frontend chỉ chạy SPA với `createBrowserRouter`, không dùng chế độ framework/SSR hay `HydratedRouter`/`turbo-stream` | `frontend/src/app/router.ts:1-5` |
| CSRF đổi trạng thái bằng cookie refresh | Chỉ `POST /auth/refresh` và `POST /auth/logout` đọc cookie; `SameSite=Lax` không gửi cookie trên POST chéo trang, kèm kiểm `Origin`; mọi endpoint còn lại dùng header Bearer | `IdentityController.java:117-140`, `config/identity.yml:14`, `GuestAuthService.java:138-147` |
| Chiếm tài khoản bằng liên kết OAuth chéo | `POST /auth/oauth2/{provider}/link` yêu cầu Bearer của người gọi, cookie state mã hóa AES-GCM ràng buộc `userId`, `mode=link`, `provider` và `tokenHash` | `OAuthLinkService.java:58-67`, `OAuthAccountService.java:161-195` |
| Rò thông tin qua thông báo lỗi hoặc log production | `server.error.include-*: never`; `GlobalExceptionHandler` trả `ProblemDetail` chuẩn hóa; `ProblemInstance` che token âm thanh; `SafeJsonLogFormatter` chỉ in mẫu tĩnh trong allowlist và không nội suy tham số | `application.yml:47-55`, `GlobalExceptionHandler.java:42-63`, `ProblemInstance.java:22-63`, `SafeJsonLogFormatter.java:16-36` |
| Command injection trong CI `scope-guard.yml` qua `github.event.pull_request.body` | Nội dung PR được truyền qua biến môi trường `PR_BODY` rồi `printf '%s'` vào file tạm, không nội suy trực tiếp vào shell `run:` | `.github/workflows/scope-guard.yml:25-32` |

## 6. Giới hạn đã biết và câu hỏi cần xác minh thêm

Giới hạn đã biết (không tạo Bug):
- Daily: cùng một đáp án cho mọi người trong ngày, người xong lượt có thể chia sẻ đáp án ngoài hệ thống (bản chất thử thách ngày).
- Audio: URL `/api/v1/audio/<token>` dùng được bởi bất kỳ ai cầm token trong 2 phút (vì thẻ `<audio>` không gửi được header `Authorization`); phạm vi lộ giới hạn ở đúng mức nghe người chơi đã mở và bị thu hồi ngay khi vòng kết thúc.
- `X-Forwarded-For`: tin cậy phần tử đầu chỉ an toàn khi Caddy nằm trước và cổng `8080` không publish ra ngoài (`IdentityController.java:211-226`, `infra/caddy/Caddyfile:22`, `infra/scripts/test-caddy-ip-spoofing.sh`).
- Refresh/logout chấp nhận request không có header `Origin` (khách không phải trình duyệt); vẫn an toàn trước CSRF trình duyệt nhờ `SameSite=Lax` và POST-only.
- GitHub Actions ghim theo tag (`actions/checkout@v7`, `docker/*@v3|v5|v6`, `dorny/paths-filter@v4`), chưa ghim commit SHA: rủi ro chuỗi cung ứng thấp; nên cân nhắc ghim SHA cho workflow `deploy-backend.yml` có secret AWS/SSH.
- Giá trị thử nghiệm cố định trong repo: `backend/src/main/resources/config/audio.yml:39` (chỉ bật ở profile `e2e,test`), `infra/scripts/test-caddy-ip-spoofing.sh:180-181`. Không phải secret thật; production bắt buộc dùng `SPRING_PROFILES_ACTIVE=prod` (`docker-compose.prod.yml:9`).
- Log WARN chứa `trackId` khi chuẩn bị audio thất bại ở `SoloGameService.java:680-684,912-916`: trong production `SafeJsonLogFormatter` đã lọc bỏ cả message lẫn tham số nên không rò ra stdout; tuy nhiên nếu chạy local với formatter mặc định sẽ hiện `trackId`, nên đổi sang log `roundId` cho đồng nhất với `AudioStreamService.java:112,132`.
- `AudioController.java:135-138` đọc trực tiếp header `X-Correlation-Id` từ request để đặt vào trường JSON `correlationId` của `ProblemDetail` thay vì lấy UUID đã kiểm duyệt từ `CorrelationIdFilter.REQUEST_ATTRIBUTE` (không gây XSS hay header injection vì là JSON `application/problem+json`, nhưng nên đồng nhất dùng attribute của filter).
- URL preview lấy từ phản hồi Deezer (`DeezerAudioSourceResolver.java:80-93`) rồi server tải về (`AudioStreamService.java:287,305,347`); tin cậy nhà cung cấp. Nên thêm kiểm tra allowlist host (`*.dzcdn.net`, `https`) nếu muốn phòng thủ nhiều lớp.
- `DELETE /me` không yêu cầu xác thực lại (re-authentication); nếu access token bị đánh cắp trong cửa sổ 15 phút thì có thể gọi xóa tài khoản.

Câu hỏi cần xác minh thêm (chưa đủ bằng chứng để xếp lỗi hoặc cần quyết định PO):
1. **BUG-B (kênh phụ chat)**: PO chọn hướng xử lý nào phù hợp nhất với BR-16/BR-17: (a) tắt/khóa chat tự do trong pha `ROUND_PREPARE` và `ROUND_IN_PROGRESS` (chỉ mở ở sảnh chờ và `ROUND_REVEAL`, hoặc chỉ cho reaction định sẵn trong vòng), hay (b) vẫn giữ chat trong vòng nhưng hợp nhất mã lỗi chặn BR-16/BR-17 + không bật `activeAnswers` ở `ROUND_PREPARE` + ẩn âm thầm tin lộ đáp án thay vì trả lỗi xác nhận cho người chưa đoán xong?
2. **BUG-D (hiệu lực khóa tài khoản BR-28)**: PO muốn giữ cửa sổ tối đa 15 phút cho REST (như `ADR-005:25,31` đã ghi) và chỉ ngắt ngay STOMP + chặn tạo/vào phòng, hay muốn từ chối ngay toàn bộ REST bằng cách kiểm `status=LOCKED` trong `JwtDecoder`?
3. **Dọn dấu vết voice chat**: Voice chat đã bỏ ngày 14/11/2026 nhưng còn `/app|/topic/rooms/{id}/rtc` trong `contracts/asyncapi.yaml:154,239` và `RoomTopic.RTC` (`RoomEventPublisher.java:39`); hiện chưa có `@MessageMapping` nên không khai thác được, nhưng mọi `SUBSCRIBE` vào `/topic/rooms/{id}/rtc` vẫn qua mẫu `/topic/rooms/**`. Nên dọn ở ticket contract/cleanup riêng.
4. **Metadata ID3 trong file MP3 preview Deezer**: `AudioStreamService` proxy trực tiếp byte từ nguồn MP3 mà không bóc thẻ ID3v2/ID3v1 (`AudioStreamService.java:345-377`). Preview Deezer thông thường là luồng MPEG thô không chứa thẻ ID3 tên bài/ca sĩ, nhưng chưa kiểm chứng trực tiếp trên CDN live trong phiên audit offline này — nên kiểm mẫu 5–10 preview thực tế trước khi phát hành beta.
5. **Hiệu năng / dữ liệu**: Các vấn đề `@Transactional`, N+1 và tải không thuộc phạm vi audit bảo mật này (kiểm thử tải đã có ở MEL-93).

## 7. Ticket Bug soạn sẵn (để Thái tạo trên Jira, liên kết MEL-97 / BUG-00)

### BUG-A · High · Giả mạo `receivedAt` của lệnh guess / listen-more / give-up trong phòng nhiều người

- **Thành phần**: `backend/src/main/java/com/meloo/room/match/RoomMatchIngress.java:45-66,87-94`, `RoomMatchStompController.java:32-62`, `RoomStompChannelInterceptor.java:74-97`, `RoomMatchService.java:171-279,790-803`, `game/domain/Round.java:155-223`.
- **Tác động**: Người chơi trong phòng nhiều người (gồm cả ghép trận nhanh xếp hạng `QUICK_MATCH`) tự chọn thời điểm "server nhận lệnh", nên luôn nhận tối đa 200 điểm thưởng tốc độ (BR-07) mỗi vòng đúng thay vì giảm tuyến tính theo 45 giây, giả mạo được tổng thời gian đoán đúng dùng phân định hòa (BR-10), và có thể gửi lệnh sau hạn 45 giây miễn vòng chưa bị chuyển `TIMEOUT` trên hàng đợi phòng. Điểm, thứ hạng trận và `rank_delta` (BR-24) bị thao túng. Vi phạm trực tiếp nguyên tắc "đồng hồ do backend quyết". Không lộ đáp án, không cần quyền cao hơn thành viên phòng.
- **Nguyên nhân**: `RoomMatchIngress.isGameplayCommand` (`:87-94`) kiểm `destination.split("/").length == 5` nên chỉ đóng dấu header `melooRoomReceivedAt` cho `/app/rooms/<id>/guess`. Khi client gửi `/app/rooms/<id>//guess`, `split("/")` ra 6 phần tử nên `RoomMatchIngress` bỏ qua không đóng dấu. Trong khi đó `RoomStompChannelInterceptor.authorizeRoomAccess` (`:76-85`) vẫn tách đúng `segments[0] = <id>` nên cho qua kiểm thành viên; `AuthorizationChannelInterceptor` khớp mẫu `/app/rooms/**`; `AntPathMatcher` của `@MessageMapping("/rooms/{roomId}/guess")` bỏ qua đoạn rỗng nên vẫn định tuyến vào controller; và `@Header(name = RoomMatchIngress.RECEIVED_AT) Instant receivedAt` rơi về lấy native header do client gửi.
- **Cách tái hiện (thủ công, 2 tài khoản trong cùng phòng)**:
  1. A tạo phòng, B vào, bắt đầu trận. Cả hai kết nối STOMP (`Authorization: Bearer <jwt>` ở `CONNECT`) và `SUBSCRIBE /topic/rooms/<roomId>/round`, `/user/queue/private`.
  2. B nhận sự kiện `ROUND_START` với `serverTime = T` trên `/topic/rooms/<roomId>/round`.
  3. B chờ khoảng 30 giây rồi gửi frame `SEND` tới `/app/rooms/<roomId>//guess` kèm native header `melooRoomReceivedAt: <T>`, payload `{"roundNo":1,"trackId":"<id bài đúng>"}`.
  4. Quan sát `PlayerGuessedEvent.roundScore`: nhận đủ 200 điểm thưởng tốc độ thay vì ~66 điểm. So sánh khi gửi cùng header tới `/app/rooms/<roomId>/guess` (một dấu `/`): điểm tốc độ tính đúng theo giờ server.
- **Tái hiện tự động (không cần DB)**: Dựng kênh inbound bằng lớp thật (`RoomMatchIngress`, `RoomStompChannelInterceptor`, `AuthorizationChannelInterceptor`, `SimpAnnotationMethodMessageHandler`, `RoomMatchStompController`, mock `RoomMatchService`). Kết quả chạy ngày 02/12/2026: `…/guess` → `receivedAt = 2026-12-02T10:00:30Z` (giờ server); `…//guess` và `…//give-up` → `receivedAt = 2026-12-02T10:00:00Z` (giả mạo thành công).
- **Đề xuất khắc phục (phòng thủ nhiều lớp)**:
  1. Trong `RoomMatchIngress.preSend`: với mọi `SEND`, luôn xóa native header `melooRoomReceivedAt` và `melooRoomIngressToken` (`headers.removeNativeHeader(...)`) trước khi đóng dấu bằng đồng hồ server (hoặc đóng dấu mọi `SEND` tới `/app/rooms/`).
  2. Trong `RoomStompChannelInterceptor`: từ chối destination không chuẩn (chứa `//`, đoạn rỗng, ký tự thừa; chỉ chấp nhận `^/app/rooms/[0-9a-f-]{36}/[a-z-]+$` và `^/topic/rooms/[0-9a-f-]{36}/[a-z]+$`), dùng chung một hàm parse cho interceptor và ingress.
  3. Tại `RoomMatchStompController`: đọc `receivedAt` trực tiếp từ top-level `MessageHeaders` (không dùng `@Header` có fallback sang native header) và từ chối/dùng `Clock` server nếu thiếu.
  4. Thêm test hồi quy cho `<id>//guess`, `<id>//listen-more`, `<id>//give-up`, `<id>/guess/` kèm native header giả.

### BUG-B · High · Kênh phụ dò đáp án thầm lặng qua bộ chặn lộ đáp án chat (`CHAT_ANSWER_LEAK` vs `CHAT_PROHIBITED_WORD`)

- **Thành phần**: `backend/src/main/java/com/meloo/chat/service/ChatService.java:95-112`, `chat/service/ChatLeakDetector.java:37-92`, `room/match/RoomMatchService.java:464`, `backend/src/main/resources/db/migration/V5__chat_init.sql:31-64`.
- **Tác động**: Vi phạm trực tiếp nguyên tắc bất biến "Không API, sự kiện hay log nào lộ đáp án trước khi vòng kết thúc" và tinh thần BR-04/BR-16. Người chơi trong bất kỳ phòng nhiều người nào — **kể cả ghép trận nhanh xếp hạng (`QUICK_MATCH`) ảnh hưởng trực tiếp `rank_delta` và bảng xếp hạng** — có thể dùng `/app/rooms/{roomId}/chat` làm oracle dò/xác minh đáp án hoàn toàn thầm lặng mà không tốn lượt đoán sai, giữ nguyên mức nghe 2 giây (1.000 điểm cơ bản) và chuỗi combo (+20%):
  - Vì `ChatSanitizer` cho phép tin nhắn tới 200 ký tự và `ChatLeakDetector.isLeakingAnswer` (`:73-92`) bỏ toàn bộ khoảng trắng/dấu/ký tự đặc biệt rồi so khớp chuỗi con `normalizedMessage.contains(answerKey)`, một tin nhắn duy nhất nhồi được ~10–18 tên bài ứng viên liền nhau.
  - Vì `ChatService.processMessage` kiểm tra rò đáp án (bước 3, `:96-103`) **trước** lọc từ cấm (bước 4, `:106-112`) và trả hai mã lỗi riêng khác nhau về `/user/queue/errors` mà **không phát tin ra phòng** ở cả hai nhánh, kẻ tấn công chỉ cần nối thêm một từ cấm 2 ký tự đã seed sẵn (`" dm"`, `V5__chat_init.sql:43`) ở cuối tin:
    - Nhận `CHAT_ANSWER_LEAK` → đáp án nằm trong lô ứng viên đó (tìm nhị phân vài giây ra chính xác tên bài), không ai trong phòng thấy gì.
    - Nhận `CHAT_PROHIBITED_WORD` → đáp án không nằm trong lô đó, và cũng **không phát bất kỳ tin nào ra phòng** (100% tàng hình).
  - Thêm vào đó, `RoomMatchService.beginPrepare` (`:464`) đã nạp `activeAnswers.put(roomId, track.title())` ngay trong pha `ROUND_PREPARE` trước khi đồng hồ 45 giây bắt đầu chạy, nên có thể dò trước cả `ROUND_START`.
  - Với phòng dùng bộ đề (~20–50 bài) hoặc khi người chơi nhận ra ca sĩ/thể loại từ 2 giây nhạc đầu, chỉ cần 1–4 tin nhắn (1–4 giây) để xác nhận chính xác đáp án với 0 rủi ro mất điểm.
- **Cách tái hiện (thủ công, 2 tài khoản trong phòng hoặc ghép trận nhanh)**:
  1. Bắt đầu trận, đăng ký `/topic/rooms/<roomId>/chat` và `/user/queue/errors`.
  2. Ngay khi nhận `ROUND_PREPARE` hoặc `ROUND_START`, gửi `SEND /app/rooms/<roomId>/chat` với nội dung ghép nhiều tên bài ứng viên + từ cấm ở cuối, ví dụ `{"content":"chayngaydi noynaycoanh lactroi haytraochoanh dm"}`.
  3. Nếu bài đáp án là `"Lạc Trôi"`, client chỉ nhận trên `/user/queue/errors` lỗi `code: "CHAT_ANSWER_LEAK"` và không có tin nào phát tới `/topic/rooms/<roomId>/chat`.
  4. Gửi lô không chứa đáp án (`{"content":"chayngaydi noynaycoanh emcuangayhomqua haytraochoanh dm"}`): client nhận `code: "CHAT_PROHIBITED_WORD"` và cũng không có tin nào phát tới phòng.
  5. Chia đôi lô trả về `CHAT_ANSWER_LEAK` để tìm chính xác tên bài, sau đó gửi `guess` một lần duy nhất ở mức 2 giây để lấy trọn 1.000 điểm cơ bản + combo + thưởng tốc độ.
- **Tái hiện tự động (không cần DB)**: Chạy `ChatService.processMessage` trên lớp thật (`ChatLeakDetector`, `BannedWordService`, `ChatSanitizer`, `ChatRateLimiter`) với `activeAnswer = "Lạc Trôi"` và từ cấm `"dm"`. Kết quả chạy ngày 02/12/2026: lô có `"lactroi"` → lỗi riêng `CHAT_ANSWER_LEAK`, broadcast = NONE; lô không có → lỗi riêng `CHAT_PROHIBITED_WORD`, broadcast = NONE.
- **Đề xuất khắc phục** (cần PO chốt hướng theo câu hỏi 1 mục 6):
  1. **Mạnh nhất (khuyến nghị cho `QUICK_MATCH` hoặc mọi phòng)**: Tắt chat văn bản tự do trong `ROUND_PREPARE` và `ROUND_IN_PROGRESS` (chỉ mở ở `LOBBY` và `ROUND_REVEAL`), hoặc chỉ cho phép chat sau khi người gửi đã kết thúc vòng (`round.status != IN_PROGRESS`).
  2. **Nếu vẫn giữ chat tự do trong vòng**: (a) đổi thứ tự kiểm tra từ cấm **trước** rò đáp án và hợp nhất cùng một mã lỗi + thông điệp chung (`CHAT_BLOCKED`, đúng tinh thần BR-17 "dùng chung cơ chế chặn tin với BR-16") để không phân biệt được hai nhánh; (b) với người chơi chưa kết thúc vòng, không trả thông báo xác nhận "tin chứa đáp án" — có thể âm thầm chỉ hiển thị cục bộ cho người gửi hoặc không phát ra phòng mà không báo mã lỗi riêng; (c) chỉ nạp `activeAnswers` khi thực sự vào `ROUND_IN_PROGRESS` (không nạp sớm ở `ROUND_PREPARE`).
  3. Thêm test hồi quy xác nhận không thể phân biệt tin chứa đáp án với tin chứa từ cấm qua `/user/queue/errors`.

### BUG-C · Medium · Tạo phòng không giới hạn, phòng ma không bao giờ bị dọn và làm chậm danh sách công khai

- **Thành phần**: `backend/src/main/java/com/meloo/room/lobby/RoomLobbyService.java:186-272` (`createRoom`), `:856-899` (`listPublicRooms`), `:979-994` (`scheduleEmptyRoomClose`, đường xóa duy nhất ở `:986-990`), `room/realtime/RoomRegistry.java:36-45,107-120`, `room/realtime/RoomActor.java:37-43`.
- **Tác động**: Một người dùng (kể cả tài khoản khách) gọi lặp `POST /api/v1/rooms` mà không mở kết nối WebSocket sẽ tạo ra vô số phòng tồn tại vĩnh viễn tới khi khởi động lại server: mỗi phòng giữ một `RoomSession`, một `RoomActor` đơn luồng (`Executors.newSingleThreadExecutor`) và các mục trong `roomsById`, `roomsByCode`, `RoomRegistry.rooms`. Phòng `PUBLIC_ROOM` ở trạng thái `LOBBY` luôn hiển thị trong `GET /api/v1/rooms/public`, làm rác danh sách và khiến mỗi lần gọi `listPublicRooms` phải đẩy $O(N)$ tác vụ vào từng `RoomActor` rồi sắp xếp toàn bộ. Trên EC2 `t3.micro` 1 GB RAM (JVM heap 60%), đủ số lượng sẽ gây cạn bộ nhớ / suy giảm dịch vụ; mỗi lần tạo còn tốn truy vấn `validateTracks` vào CSDL. Không lộ dữ liệu.
- **Nguyên nhân**: Không giới hạn số phòng theo người dùng, không có rate limit trên `POST /api/v1/rooms`, không kiểm người tạo đang ở phòng khác; chủ phòng được thêm với `isConnected=false` (`RoomLobbyService.java:261`) nhưng không có timer dọn nào được lên lịch lúc tạo phòng. `scheduleEmptyRoomClose` chỉ được gọi khi `playerCount() == 0` sau `handleLeave` hoặc `handleDisconnectTimeout`, mà cả hai chỉ xảy ra nếu từng có phiên STOMP gắn vào phòng.
- **Cách tái hiện**: Lấy `accessToken` của một tài khoản khách (`POST /api/v1/auth/guest`), sau đó trên môi trường thử gọi lặp `POST /api/v1/rooms` với `{"roomType":"PUBLIC_ROOM","roundCount":5,"maxPlayers":5,"playlistId":"<playlistId hợp lệ>"}` mà không kết nối WebSocket. Gọi `GET /api/v1/rooms/public?size=10` thấy `totalItems` tăng đúng bằng số lần gọi và không bao giờ giảm sau 10 phút.
- **Đề xuất khắc phục**:
  1. Đặt ngay timer dọn khi tạo phòng (`actor.schedule(initialConnectTimeout)` hoặc `idleTimeout`): nếu quá hạn (VD 2–5 phút) mà chưa có người chơi nào kết nối STOMP thì đóng phòng và giải phóng khỏi `roomsById`, `roomsByCode`, `RoomRegistry`.
  2. Chặn một người dùng tạo/ở nhiều phòng cùng lúc (duy trì chỉ mục `userId → roomId` hoặc giới hạn 1 phòng mở/người dùng).
  3. Áp dụng rate limit Bucket4j theo `userId` cho `POST /api/v1/rooms` (VD 5 phòng/phút) và đặt trần tổng số phòng hoạt động trên instance.

### BUG-D · Medium · Khóa tài khoản (BR-28) không có hiệu lực với phiên STOMP đang mở và access token còn hạn

- **Thành phần**: `backend/src/main/java/com/meloo/identity/config/IdentitySecurityConfiguration.java:29-49` (chỉ từ chối tài khoản đã xóa `existsByIdAndMergedIntoId`), `identity/service/UserAccountsService.java:74-84,195-209` (`get` không kiểm khóa; `setLocked` chỉ thu hồi refresh token), `room/realtime/RoomStompChannelInterceptor.java:39-52` (JWT chỉ kiểm ở `CONNECT`), `room/lobby/RoomLobbyRestController.java:89-117`, `game/web/SoloGameController.java:118-142`, `chat/service/ChatService.java:75-128`. (Đối chiếu: hiện chỉ `AudioController.java:66`, `DailyOperations.java:92`, `GuestAuthService.java:131`, `UserAccountsService.java:135` có kiểm trạng thái khóa).
- **Tác động**: BR-28 quy định tài khoản bị khóa "không đăng nhập, không tạo hay vào phòng được ... không chat được". Thực tế, người chơi bị báo cáo quấy rối và bị admin khóa vẫn tiếp tục gửi tin nhắn chat và chơi trong phiên STOMP đang mở không giới hạn thời gian (miễn giữ kết nối WebSocket), đồng thời vẫn gọi được `POST /api/v1/rooms`, `/rooms/join`, `/rooms/quick-match`, `/solo/**`, `/tracks/search` trong tối đa 15 phút (tuổi thọ access token; `ADR-005:25,31` ghi nhận cửa sổ 15 phút này nhưng không xử lý phiên STOMP đang mở). Làm vô hiệu hóa biện pháp xử lý quấy rối tức thì của admin.
- **Cách tái hiện**:
  1. Người dùng X đăng nhập, vào phòng cùng Y, kết nối STOMP và `SUBSCRIBE /topic/rooms/<id>/chat`.
  2. Admin gọi `PUT /api/v1/admin/users/<X>/lock` với lý do hợp lệ (`200 OK`).
  3. X tiếp tục gửi `SEND /app/rooms/<id>/chat`: Y vẫn nhận được tin nhắn. X vẫn gọi được `POST /api/v1/rooms` và `POST /api/v1/solo/matches` bằng access token cũ cho đến khi token hết hạn (trong khi `POST /api/v1/auth/refresh` đã trả 403 `ACCOUNT_LOCKED`).
- **Đề xuất khắc phục** (chốt mức độ với PO theo câu hỏi 2 mục 6):
  1. Trong `RoomStompChannelInterceptor.preSend`: trên frame `SEND` (và `CONNECT`), kiểm tra `AccountLockQuery.isLocked(userId)` và ném `AccessDeniedException` nếu đã bị khóa.
  2. Kiểm tra khóa tại `RoomLobbyRestController.getCurrentUser` và `SoloGameController.getCurrentUser`, hoặc bổ sung kiểm `status = LOCKED` ngay trong validator của `JwtDecoder` (`IdentitySecurityConfiguration.java:36-47`) để đóng toàn bộ REST ngay lập tức (có thể cache ngắn vài giây hoặc truy vấn PK trên `app_user`).
  3. Tùy chọn: phát sự kiện miền `AccountLocked` từ `UserAccountsService.setLocked` để module `room` tự động kick người bị khóa và thu hồi subscription.
  4. Thêm test tích hợp: khóa người đang ở phòng rồi gửi chat/lệnh phòng đều bị từ chối.

### BUG-E · Low · Frontend thiếu `Content-Security-Policy` và `Permissions-Policy`

- **Thành phần**: `frontend/vercel.json:5-27`.
- **Tác động**: Thiếu `Content-Security-Policy` làm giảm lớp phòng thủ chiều sâu (defense-in-depth) nếu sau này xuất hiện lỗi XSS ở mã ứng dụng hoặc thư viện bên thứ ba (hiện không phát hiện XSS trong `frontend/src`). Thiếu `Permissions-Policy` trên trang SPA phục vụ từ Vercel (Caddy chỉ đặt cho miền API).
- **Cách tái hiện**: `curl -sI https://<miền frontend>/ | grep -iE 'content-security-policy|permissions-policy'` trả kết quả rỗng.
- **Đề xuất khắc phục**: Bổ sung vào `headers` trong `frontend/vercel.json`:
  - `Content-Security-Policy` (thử trước bằng `Content-Security-Policy-Report-Only` để đảm bảo không chặn ảnh bìa Deezer, Sentry hay kết nối WebSocket): `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://cdn-images.dzcdn.net https://e-cdns-images.dzcdn.net; media-src 'self' https://<miền API>; connect-src 'self' https://<miền API> wss://<miền API> https://*.sentry.io; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`.
  - `Permissions-Policy: geolocation=(), microphone=(), camera=()`.

### BUG-F · Low · Phụ thuộc có advisory đã công bố

- **Thành phần**: `backend/pom.xml:10` (Spring Boot parent `4.1.1` kéo `org.apache.tomcat.embed:tomcat-embed-core:11.0.24`, `tools.jackson.core:jackson-core/databind:3.1.5`, và kéo bắc cầu `com.fasterxml.jackson.core:jackson-core/databind:2.21.5`), `frontend/package.json:40` và `frontend/pnpm-lock.yaml:2999` (`react-router` `7.18.4`).
- **Tác động**: Khả năng khai thác thực tế thấp (chi tiết bác bỏ ở mục 5): 4 advisory Tomcat (DIGEST, FORM, HTTP/2 SNI, security-constraint) không áp dụng; 6/7 advisory Jackson cần `@JsonTypeInfo`/`@JsonIdentityInfo`/`XMLGregorianCalendar`/`Path`/`DataInput` mà mã nguồn không dùng; chỉ còn `GHSA-p6pp-m3f8-5c89` (ReDoS trong `NumberInput.PATTERN_FLOAT` của `jackson-core`) có thể chạm tới body JSON đầu vào; 2 advisory `react-router` (`GHSA-2rq8-3rm6-2w8f`, `GHSA-qhgm-jj2j-75wj`) chỉ ảnh hưởng chế độ SSR/framework trong khi Meloo là SPA. Ngoài ra `pnpm audit` còn ghi nhận 5 advisory chỉ nằm trong `devDependencies` (`cross-spawn`, `terser`, `minimatch`, `glob`), không vào bundle production.
- **Cách tái hiện**:
  - Backend: `cd backend && ./mvnw -o dependency:list -DincludeScope=runtime -DoutputFile=/tmp/deps.txt` rồi truy vấn `POST https://api.osv.dev/v1/querybatch` với ecosystem `Maven`.
  - Frontend: `cd frontend && pnpm audit --json`.
- **Đề xuất khắc phục**: Nâng `spring-boot-starter-parent` lên bản vá mới nhất cùng nhánh `4.1.x` (hoặc override `<tomcat.version>` và `<jackson-bom.version>` / Jackson 2.x transitive trong `backend/pom.xml`); nâng `react-router-dom` lên `>= 7.18.5` (và cập nhật devDependencies qua `pnpm update`). Cần ticket giữ khóa `hot-pom` và `hot-fe-deps`.

### BUG-G · Low · Thiếu giới hạn tần suất cho `/rooms/join`, `/tracks/search` và lệnh STOMP

- **Thành phần**: `backend/src/main/java/com/meloo/room/lobby/RoomLobbyService.java:446-513` (`joinRoomByCode`), `catalog/web/CatalogController.java:21-24` (`searchTracks`), `room/match/RoomMatchStompController.java:21-67`, `room/lobby/RoomLobbyStompController.java:29-57`. Hiện chỉ guest, solo, audio, daily và chat có rate limit.
- **Tác động**: Người dùng đã xác thực (kể cả khách) có thể gửi hàng loạt request dò mã phòng riêng 6 ký tự (không gian $31^6 \approx 887,5$ triệu giá trị — xác suất đoán trúng thấp nhưng không có chốt chặn), gọi dồn dập `GET /api/v1/tracks/search` gây tải truy vấn trigram trên PostgreSQL, và spam lệnh `resync` / `ready` làm nghẽn hàng đợi `RoomActor` của phòng.
- **Cách tái hiện**: Gọi vòng lặp `POST /api/v1/rooms/join` với mã ngẫu nhiên → luôn nhận 404 `ROOM_NOT_FOUND`, không bao giờ nhận 429; gọi nhanh `GET /api/v1/tracks/search?q=ab` → luôn nhận 200.
- **Đề xuất khắc phục**: Thêm Bucket4j theo `userId` cho `POST /api/v1/rooms/join` (VD 10 lần/phút), `GET /api/v1/tracks/search` (VD 120 lần/phút), và giới hạn tần suất lệnh STOMP theo phiên/người dùng trong `RoomStompChannelInterceptor`.

### BUG-H · Low · Bộ chặn rò đáp án trong chat bỏ qua tiêu đề không có ký tự Latin hoặc chữ số

- **Thành phần**: `backend/src/main/java/com/meloo/chat/service/ChatLeakDetector.java:37,73-100`, `chat/service/ChatService.java:96-103`.
- **Tác động**: Biểu thức `NON_ALPHANUMERIC = Pattern.compile("[^a-z0-9]")` xóa sạch mọi chữ cái ngoài bảng ASCII Latin (chữ Hàn, Nhật, Trung, Thái...). Khi `normalizeAnswerKey` trả chuỗi rỗng, `isLeakingAnswer` (`:78-80`) trả `false` nên mọi tin nhắn chứa nguyên tên bài đều đi qua. Hiện kho seed `backend/src/main/resources/seed/catalog-seed.json` có 0/1914 bài bị rỗng sau chuẩn hóa nên chưa xảy ra với dữ liệu mặc định, nhưng sẽ kích hoạt ngay khi admin import bài có tiêu đề thuần phi Latin (VD K-pop/J-pop).
- **Cách tái hiện**: Import hoặc seed bài có tiêu đề `"밤편지"`, bắt đầu vòng trong phòng, gửi chat `"밤편지"`: `ChatLeakDetector.isLeakingAnswer("밤편지", "밤편지")` trả `false` và tin được phát ra cả phòng.
- **Đề xuất khắc phục**: Đổi `NON_ALPHANUMERIC` thành `Pattern.compile("[^\\p{L}\\p{N}]")` (giữ toàn bộ chữ cái và chữ số Unicode); nếu khóa vẫn rỗng (VD tên bài chỉ gồm ký hiệu) thì so khớp nguyên văn sau `strip()` không phân biệt hoa thường; thêm unit test cho tiêu đề Hàn/Nhật/Trung.

### BUG-I · Low · Rời phòng tự nguyện và hết giờ mất kết nối không hủy subscription STOMP

- **Thành phần**: `backend/src/main/java/com/meloo/room/lobby/RoomLobbyService.java:829-853` (`handleLeave`), `:960-977` (`handleDisconnectTimeout`), đối chiếu với `handleKick` (`:802,806-826`).
- **Tác động**: Người chơi đã tự nguyện rời phòng (`/app/rooms/{id}/leave`) nhưng vẫn giữ kết nối WebSocket (hoặc bị coi rời phòng do hết giờ mất kết nối 30 giây trong khi còn phiên STOMP khác) vẫn tiếp tục nhận các sự kiện phát trên `/topic/rooms/<id>/{lobby,round,scoreboard,chat}` cho tới khi đóng socket. Không lộ đáp án trước `ROUND_END`, nhưng người không còn là thành viên vẫn nghe lén được chat và diễn biến các trận tiếp theo của phòng.
- **Cách tái hiện**: A và B ở trong phòng cùng đăng ký `/topic/rooms/<id>/chat`. B gửi `SEND /app/rooms/<id>/leave` nhưng không đóng kết nối WebSocket và không gửi `UNSUBSCRIBE`. A gửi chat mới → B vẫn nhận được frame `MESSAGE` trên `/topic/rooms/<id>/chat`.
- **Đề xuất khắc phục**: Gọi `revokeRoomSubscriptions(userId, roomId)` trong cả `handleLeave` và `handleDisconnectTimeout` (dùng chung đường thu hồi với `handleKick`). Thêm test tích hợp xác nhận người đã rời không còn nhận sự kiện phòng.

## 8. Phụ lục: lệnh đã chạy và cách tái hiện

| Việc | Lệnh |
|---|---|
| Kiểm tra phụ thuộc đã merge | `bash .claude/skills/meloo-ticket/scripts/deps-merged.sh MEL-56 MEL-71` |
| Danh mục STOMP | `python3 .claude/skills/meloo-qa-check/scripts/stomp-destinations.py` |
| Đếm operation OpenAPI & kiểm tra controller | Đọc `contracts/openapi.yaml` (66 operation); `git grep -nE '@(Rest)?Controller\|@(Get\|Post\|Put\|Patch\|Delete\|Request\|Message)Mapping' backend/src/main/java`; `git grep -n 'implements ModuleSecurityRules' backend/src/main/java` |
| Biên dịch backend & lập classpath PoC | `cd backend && ./mvnw -o -q compile -DskipTests && ./mvnw -o -q dependency:build-classpath -Dmdep.outputFile=<scratch>/cp.txt -Dmdep.includeScope=test` |
| Phụ thuộc runtime backend + OSV | `cd backend && ./mvnw -o dependency:list -DincludeScope=runtime -DoutputFile=<scratch>/deps.txt` (170 artifact); truy vấn `POST https://api.osv.dev/v1/querybatch` (ecosystem `Maven`), chi tiết `GET https://api.osv.dev/v1/vulns/<id>` |
| Phụ thuộc frontend | `cd frontend && pnpm audit --json` |
| Quét secret trên file tracked | `git ls-files \| grep -E '(^\|/)\.env($\|\.)\|\.pem$\|\.key$\|docs/\.private'`; `git grep -nIiE '(api[_-]?key\|secret\|passwd\|password\|token)\s*[:=]\s*["'\''][A-Za-z0-9+/_-]{16,}["'\'']' -- ':!frontend/pnpm-lock.yaml' ':!*.svg'` |
| Quét XSS/storage frontend | `git grep -nE 'dangerouslySetInnerHTML\|innerHTML\|outerHTML\|document\.write\|eval(\|new Function\|localStorage\|sessionStorage\|document\.cookie\|target="_blank"\|window\.open' frontend/src` |
| Kiểm tra kho seed phi Latin | Kiểm 1.914 bản ghi trong `backend/src/main/resources/seed/catalog-seed.json` theo thuật toán `ChatLeakDetector.cleanToAlphanumeric` → 0 bản ghi rỗng |
| PoC STOMP (BUG-A) và Chat Oracle (BUG-B) | Dựng kênh inbound `ExecutorSubscribableChannel` trong thư mục scratch ngoài repo với chuỗi interceptor thật (`RoomMatchIngress` → `RoomStompChannelInterceptor` → `SecurityContextChannelInterceptor` → `AuthorizationChannelInterceptor` từ `SecurityConfig.messageAuthorizationManager`) nối `SimpAnnotationMethodMessageHandler` tới `RoomMatchStompController`/`ChatStompController`; và gọi trực tiếp `ChatService.processMessage` với `ChatLeakDetector` + `BannedWordService` thật (mock `RoomMatchService`, `BannedWordRepository`, `SimpMessagingTemplate`). Biên dịch `javac -parameters -cp backend/target/classes:$(cat cp.txt)` và chạy bằng `java` |

Ghi chú phạm vi kiểm thử: ticket audit không sửa mã nguồn nên không chạy bộ test tích hợp Testcontainers; toàn bộ kết luận được kiểm chứng bằng đọc mã nguồn trực tiếp, lệnh kiểm tra tĩnh, truy vấn OSV/`pnpm audit` và PoC thực nghiệm trên các lớp thật của backend.

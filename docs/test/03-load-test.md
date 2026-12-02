# QA-03 · Kiểm thử tải phòng nhiều người

Kịch bản [rooms.js](../../perf/rooms.js) chạy mặc định 20 phòng riêng, mỗi phòng có 5 phiên guest độc lập và 10 vòng. Mỗi phiên đăng nhập bằng REST, mở WebSocket STOMP 1.2, tải audio 2 giây, xác nhận preload và mở mức nghe 5 giây. Người chơi để hết giờ theo đồng hồ server. Kịch bản đo luồng phòng, audio và sự kiện khi giữ đủ người chơi qua 10 vòng. Phạm vi tải này không bao gồm đoán bài, chat, ghép trận hoặc bảng xếp hạng.

## Kết quả

Nguồn số liệu local ngày 02/12/2026, 09:05:15–09:05:56 UTC · backend `1f0a02f`, PostgreSQL 17 (Flyway V1–V14), k6 2.0.0. Backend và k6 cùng chạy trên máy 16 luồng CPU, RAM 15,2 GiB, dùng profile `e2e`, audio FAKE, vòng 3 giây và reveal 500 ms.

| Chỉ số | Mục tiêu | Local | EC2 |
|---|---|---|---|
| NFR-01 · p95 API | < 300 ms | 213,89 ms tổng thể. Refresh khoảng 551 ms, tạo phòng 327 ms | Chưa đo |
| NFR-02 · Độ trễ sự kiện trận | < 200 ms | p95 10 ms, đỉnh 71 ms | Chưa đo |
| Tỉ lệ lỗi HTTP và phòng | < 1% mỗi loại | 0/2.200 request, 0/20 phòng | Chưa đo |
| NFR-03 · Tải đồng thời | 20 phòng × 5 người | Đỉnh 20 phòng × 5 trong khoảng 35 giây. Đủ 200 vòng và 1.000 kết quả người chơi theo vòng | Chưa đo |
| CPU và RAM của máy chủ | Ghi baseline và đỉnh, đối chiếu cấu hình EC2 1 GiB | Đỉnh CPU 100%, RAM sử dụng ước tính 10.242 MiB trên toàn máy local theo `vmstat` | Chưa đo |

Mục tiêu lấy từ [SRS §4](../srs/01-srs.md#4-yêu-cầu-phi-chức-năng) và quy trình `meloo-testing`. k6 tính lỗi HTTP trên các request có mã khác kỳ vọng hoặc gặp lỗi truyền tải. Một phòng lỗi nếu thiếu thành viên, vòng, clip hoặc kết quả cuối trận, gặp lỗi STOMP hoặc hết thời gian chờ. Độ trễ bằng thời điểm nhận tại k6 trừ `serverTime` của `ROUND_PREPARE`, `ROUND_START`, `ROUND_END` và `MATCH_FINISHED`. Báo cáo p95 và dùng mẫu lớn nhất để kiểm ngưỡng NFR-02. Số đo tài nguyên local bao gồm tiến trình khác trên cùng máy. Kết luận NFR-03 chờ phép đo EC2.

Kiểm tra lại sau review ngày 02/12/2026. Hai lượt local đều đạt đỉnh 20 phòng, đủ 1.000 kết quả người chơi theo vòng và 0 lỗi HTTP. Lượt đầu sau khi khởi động backend vượt ngưỡng p95 HTTP (454,67 ms). Lượt thứ hai với backend giữ nguyên đạt 55,99 ms. Độ trễ sự kiện nhỏ nhất 0 ms ở cả hai lượt, lớn nhất lần lượt 69 ms và 13 ms.

## Chạy trên EC2 vào giờ thấp điểm

1. Thái chọn khung giờ và xác nhận môi trường được phép đo. Ghi ngày giờ UTC, commit backend, loại EC2, tình trạng cache và bộ đề có ít nhất 10 bài đang bật, có preview. Chạy k6 từ máy đo riêng. Kiểm tra đồng bộ giờ và ghi độ lệch so với nguồn thời gian trên cả hai máy bằng `chronyc tracking` hoặc `timedatectl timesync-status`.
2. Từ máy đo có quyền truy cập RDS qua đường vận hành hiện có, tạo một mã lượt chạy mới và lưu manifest riêng. Mỗi token seed chỉ dùng một lần và hết hạn sau một giờ. Rate limit tạo khách giữ ở 5 lần/giờ/IP. Dùng `ROOMS=1` để smoke test nếu cần, sau đó dùng mã và manifest mới cho lần đo đủ tải.

   ```sh
   umask 077
   export RUN_DIR="$(mktemp -d)"
   export RUN_ID="$(od -An -N4 -tx1 /dev/urandom | tr -d ' \n')"
   printf '%s\n' "$RUN_ID" > "$RUN_DIR/run-id"
   psql -XqAt -v run_id="$RUN_ID" -f perf/seed.sql > "$RUN_DIR/players.json"
   jq -e 'length == 100' "$RUN_DIR/players.json"
   ```

3. Trên EC2, bắt đầu đo trước khi chạy k6 và tiếp tục đến sau khi các phòng kết thúc. Dùng hai phiên shell để lấy mẫu CPU và RAM mỗi 5 giây. Lấy CPU sử dụng từ `100 - id` sau khi bỏ dòng mẫu đầu của `vmstat`. Với RAM, báo `used`, `available` thấp nhất và swap từ `free`.

   ```sh
   TZ=UTC vmstat -w -t 5 > ec2-vmstat.txt
   while true; do date -u +%FT%TZ; free -m; sleep 5; done > ec2-memory.txt
   ```

4. Trên máy đo, export `BASE_URL` là origin HTTPS của API, `ORIGIN` là origin frontend được backend cho phép, `PLAYLIST_ID` là UUID bộ đề. Chạy k6 2.0.0 từ gốc repo. Lưu summary và samples trong thư mục riêng. Dừng khi dịch vụ gián đoạn hoặc xuất hiện cảnh báo vận hành.

   ```sh
   ROOMS=20 PLAYERS_FILE="$RUN_DIR/players.json" \
     k6 run --quiet --out "json=$RUN_DIR/metrics.json" perf/rooms.js > "$RUN_DIR/k6.log" 2>&1
   # Hoặc dùng Docker trên Linux
   docker run --rm --network host --user "$(id -u):$(id -g)" \
     -v "$PWD/perf:/perf:ro,z" -v "$RUN_DIR:/run/load:z" -e BASE_URL -e ORIGIN -e PLAYLIST_ID \
     -e ROOMS=20 -e PLAYERS_FILE=/run/load/players.json grafana/k6:2.0.0 \
     run --quiet --out json=/run/load/metrics.json /perf/rooms.js > "$RUN_DIR/k6.log" 2>&1
   ```

   Xác nhận `rooms_finished=20`, `player_rounds_finished=1000`, `peak=20` và `active=0`. Mỗi phòng được tính từ khi đủ 5 người nhận `ROUND_START` vòng 1 đến khi người đầu tiên nhận `ROUND_END` vòng 10 hoặc phòng lỗi. Nếu `match_event_latency` có mẫu âm, lượt đo không hợp lệ cho NFR-02. Kiểm tra lại đồng hồ hai máy rồi chạy lượt mới.

   ```sh
   jq -rs '[.[] | select(.type=="Point" and .metric=="room_active")] | sort_by(.data.time)
     | reduce .[] as $p ({active:0,peak:0};
         .active += (if $p.data.value == 1 then 1 else -1 end) | .peak = ([.peak,.active]|max))' \
     "$RUN_DIR/metrics.json"
   ```

5. Sau khi k6 dừng, chờ ít nhất 40 giây theo cấu hình mặc định (10 giây podium và 30 giây disconnect) và xác nhận các phòng thử nghiệm đã đóng. Từ phiên PostgreSQL được phép, dùng đúng mã lượt chạy để dọn guest, refresh token, lịch sử, thống kê và sự kiện. Script đối chiếu UUID và biệt danh, rồi hủy giao dịch nếu có người ngoài lượt chạy hoặc còn publication trận thiếu `completion_date`. Nếu báo `Pending match event publications`, giữ mã lượt chạy và chạy lại sau khi listener lưu xong. Xuất KPI beta sau khi cleanup thành công và xóa file manifest.

   ```sh
   psql -X -v run_id="$(cat "$RUN_DIR/run-id")" -f perf/cleanup.sql &&
     rm "$RUN_DIR/players.json"
   ```

## Tái hiện local

Dùng PostgreSQL 17 trống và backend profile `e2e`. Sau Flyway, nạp [fixture E2E](../../frontend/e2e/fixtures/seed.sql) vào DB local. Bộ đề `standard` của fixture có 5 bài. Thêm `fake-6` sẵn có và 4 track FAKE với ID nhà cung cấp `fake-7` đến `fake-10` vào bộ đề của DB này. Có thể dùng tùy chọn khi khởi động backend `--meloo.room.match.prepare-timeout=5s --meloo.room.match.round-duration=3s --meloo.room.match.reveal-duration=500ms`. Thực hiện seed, đo và cleanup như trên với API loopback và origin frontend local.

## Theo dõi sau phép đo

**Ticket đề xuất · Đo và tối ưu p95 của refresh và tạo phòng.** Trong lượt local, p95 của hai endpoint vượt 300 ms dù p95 tổng thể đạt. Tái đo riêng từng endpoint trong lượt EC2. Nếu tái hiện, phân rã thời gian chờ connection pool, giao dịch xoay refresh token và truy vấn lọc bộ đề để chọn chỗ tối ưu. Tiêu chí nghiệm thu đề xuất là p95 dưới 300 ms cho từng endpoint khi đo lại với QA-03.

Nếu NFR-02 hoặc NFR-03 vượt ngưỡng trên EC2, đề xuất ticket đo hàng đợi phòng, STOMP outbound, CPU/RAM và CPU credits để khoanh vùng nguyên nhân. Điền kết quả EC2 vào bảng sau khi đo.

# Báo cáo cuối kỳ Meloo (DOC-08 · MEL-101)

Mã nguồn LaTeX của báo cáo cuối kỳ. Bản PDF đã biên dịch nằm ở
[`docs/submissions/MELOO-Bao-cao-cuoi-ky.pdf`](../submissions/MELOO-Bao-cao-cuoi-ky.pdf).

## Cấu trúc

| Đường dẫn | Nội dung |
|---|---|
| `main.tex` | Tệp gốc, ghép các phần theo thứ tự |
| `preamble.tex` | Khổ giấy, font, định dạng chương, bảng, hình, macro `\pending{}` và `\meloofig{}` |
| `frontmatter/` | Trang bìa, nhận xét của giảng viên, lời cam đoan, lời cảm ơn, tóm tắt, từ viết tắt |
| `chapters/ch01..ch09-*.tex` | Chín chương nội dung |
| `backmatter/` | Tài liệu tham khảo và ba phụ lục (truy vết số liệu, danh sách chờ điền, cách build) |
| `build.sh` | Biên dịch bằng XeLaTeX ba lượt trong thư mục tạm, chỉ chép PDF ra `docs/submissions/` |

Hình lấy trực tiếp từ `docs/uml/` và `docs/architecture/data/` (khai báo `\graphicspath` trong `preamble.tex`), nên khi sơ đồ được cập nhật chỉ cần build lại.

## Build

Yêu cầu: `xelatex` (TeX Live có `extsizes`, `titlesec`, `pdflscape`, `listings`), font Times New Roman (nếu không có thì tự dùng Liberation Serif).

```bash
docs/report/build.sh                 # ghi docs/submissions/MELOO-Bao-cao-cuoi-ky.pdf
docs/report/build.sh /tmp/thu.pdf    # ghi ra đường dẫn khác
```

Script dừng với mã lỗi khác 0 nếu XeLaTeX lỗi hoặc còn tham chiếu chưa phân giải, và in số cảnh báo tràn lề. Không có file phụ (`.aux`, `.log`, `.toc`…) nào được tạo trong repo.

## Khi có số liệu mới

Số liệu người dùng thật lấy từ dashboard quản trị production (đọc ngày 03/12/2026). Các hạng mục chưa thực hiện (khảo sát, beta kín, UAT, k6 trên EC2, uptime) được ghi là "Chưa thực hiện" hoặc "Chưa đo" và liệt kê ở Phụ lục B. Khi có số liệu thật, cập nhật chương 2, 6, 7, 9 và Phụ lục B rồi chạy lại `build.sh`.

Quy tắc khi sửa nội dung:
- Số liệu nào cũng phải có nguồn trong repo (Phụ lục A). Không dùng số liệu có nhãn `MÔ PHỎNG` trong `docs/business/04-beta-feedback.md` làm kết quả beta.
- Repo công khai: không đưa bước tái hiện hay payload khai thác của SEC-01 vào báo cáo.

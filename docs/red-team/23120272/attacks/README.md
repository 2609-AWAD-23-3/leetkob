# Tấn công

Mỗi tấn công một thư mục `attacks/<ID>/`. Ví dụ: `attacks/A1/network.cpp`, `attacks/E6/steps.md`.

Trong thư mục đó đặt:
- file `.cpp` hoặc body `.json` dùng đúng như lúc chạy;
- `steps.md` khi tấn công gồm nhiều bước. Ghi các lệnh `node rt.mjs ...` theo đúng thứ tự, để người khác chạy lại được chỉ từ file này.

Response của mỗi lần chạy do `rt.mjs` tự ghi vào `evidence/<ID>/`. Không sửa tay các file trong đó.

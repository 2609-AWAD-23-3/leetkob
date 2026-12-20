# PA05 T11 — Hạn mức chi tiêu Anthropic

Đối chiếu cho [#173](https://github.com/2609-AWAD-23-3/leetkob/issues/173) và [#75](https://github.com/2609-AWAD-23-3/leetkob/issues/75) trên bản nguồn `a1018db`. Bảng dưới đây chép lại các trường cần thiết từ ảnh Claude Console do người quản lý tài khoản cung cấp ngày 20/12/2026.

![Claude Console hiển thị hạn mức tháng của tổ chức 10 USD và workspace 5 USD, đặt lại ngày 01/01/2027 UTC](provider-spending-cap.png)

Ảnh đã che tên workspace, chi phí đã dùng và tỷ lệ sử dụng.

| Mục trong Spend limits | Monthly spend limit | Lần đặt lại tiếp theo |
| ---------------------- | ------------------: | --------------------- |
| Workspace của dự án    |               5 USD | 01/01/2027 UTC        |
| Organization           |              10 USD | 01/01/2027 UTC        |

Người quản lý xác nhận local, CI và production dùng chung workspace dự án. Các môi trường cùng tiêu vào hạn mức 5 USD mỗi tháng. Hạn mức của tổ chức cũng áp dụng cho workspace này. Ngưỡng 4 USD chỉ dùng để gửi email cảnh báo cho quản trị viên.

Ứng dụng kiểm soát chi phí riêng cho từng lab, mặc định 1 USD/lab theo [PA5.md mục 6.2](../../../../PA5.md). Mức trần workspace khớp với [ảnh đối chiếu PA04](../../PA04/T08/workspace_spending_cap/spending_cap.png) và [ADR 0001](../../../architecture/decisions/0001-host-model-and-spending-cap.md#spending-cap).

Để kiểm tra lại, mở Claude Console → Spend limits, chọn workspace dự án trong Workspace limits rồi đối chiếu Monthly spend limit và Resets với Organization limit. Bản ghi chỉ trích các trường phục vụ đối chiếu. Không thay đổi hạn mức hoặc gọi model khi kiểm tra.

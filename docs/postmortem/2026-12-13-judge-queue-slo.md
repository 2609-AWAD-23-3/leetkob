# Post-mortem PA05-T09 — Hàng đợi chấm vượt SLO trong đợt 80 bài nộp

## 1. Tóm tắt

Ngày 13/12/2026, nhóm chạy load test T08 trên production ở bản `13dd03d` với một judge worker. 80 tài khoản thử gửi lượt nộp đầu trong 1,999 giây vào cùng một lab. API nhận đủ bài, nhưng các bài cuối phải chờ chấm hơn bốn phút. Grafana ghi nhận `SubmissionResultSLOBurn` chuyển sang **Firing** lúc 13:55 GMT+7. [Output lần đầu][before] · [Lịch sử alert][alert-history]

## 2. Ảnh hưởng

Trong lab thử, 80/80 bài được nhận và đều đạt kết quả cuối `AC`. Có 0 bài trùng, 0 HTTP 429 và 0 HTTP 5xx. Từ lượt gửi đầu đến lúc client thấy kết quả, p50 là **126,9 giây**, p95 **238,2 giây** và max **253,4 giây**. Script đo **255,3 giây** từ lúc client gửi lượt nộp đầu tiên đến lúc client thấy đủ 80 kết quả cuối (`queue drain`). [Cách script tính][drain-metric] Ảnh hưởng đo được là thời gian chờ kết quả của nhóm tài khoản thử. Đợt này chưa đo riêng độ trễ của các lab khác. [Output lần đầu][before] · [Phân tích T08, mục 1][report-before]

## 3. Timeline

Mọi mốc dưới đây thuộc ngày **13/12/2026, GMT+7 (UTC+07:00)**. Các mốc có chữ “khoảng” được đọc từ đồ thị.

| Giờ GMT+7                 | Sự kiện                                                                                                                        | Bằng chứng                                                                      |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| 13:51:32                  | Script bắt đầu trên `13dd03d`, sau đó gửi 80 lượt nộp đầu trong 1,999 giây.                                                    | [Output lần đầu][before]                                                        |
| 13:51:45.945              | Worker duy nhất nhận job đầu tiên của lab thử.                                                                                 | [Log worker lần đầu][worker-before]                                             |
| Khoảng 13:53              | Dashboard ghi nhận khoảng 63 job trong hàng đợi và Grafana ghi nhận `SubmissionResultSLOBurn` chuyển sang Pending.             | [Ảnh queue depth][oldest-job] · [Ghi nhận thời điểm Pending][pending]           |
| 13:55:00                  | `SubmissionResultSLOBurn` chuyển sang Firing. `QueueStuck` chuyển sang Pending. Tuổi job chưa xong lâu nhất lên khoảng 3 phút. | [Lịch sử alert][alert-history] · [Ảnh tuổi job][oldest-job]                     |
| 13:55:58.069              | Worker hoàn tất job cuối, xử lý hết backlog của đợt tải.                                                                       | [Log worker lần đầu][worker-before] · [Output lần đầu][before]                  |
| 13:57:00                  | `QueueStuck` chuyển từ Pending về Normal.                                                                                      | [Lịch sử Grafana][alert-recovery] · [Ghi nhận của Vỹ][pending]                  |
| 14:06:00                  | `SubmissionResultSLOBurn` chuyển từ Firing về Normal.                                                                          | [Trích xuất sự kiện][slo-recovery-evidence] · [Lịch sử Grafana][alert-recovery] |
| 14:10:10 / 14:28:32       | Commit cấu hình 2 worker được tạo, sau đó PR #151 được merge vào `develop`. Đây là thời gian ghi trong hai commit Git.         | [Commit cấu hình][fix] · [Merge commit][deploy-commit]                          |
| 14:44                     | Phúc triển khai bản `cbcf792`. Log ghi build lúc 14:44:20 và xác nhận API trả đúng commit. Sau deploy có 2 worker đang chạy.   | [Bằng chứng deploy][deploy-proof] · [Bàn giao cho Vỹ][handoff]                  |
| 14:58:22.874–15:01:19.005 | Vỹ chạy lại trên bản 2 worker. Worker hoàn tất 80 job, kết quả cuối là 80 AC.                                                  | [Output chạy lại][after] · [Log 2 worker][worker-after]                         |
| 15:18:47                  | Báo cáo và bằng chứng của lần chạy lại được merge qua PR #152. Đây là thời gian trong merge commit.                            | [Merge commit của báo cáo][report-commit]                                       |

## 4. Phát hiện

Dashboard cho thấy queue depth tăng cùng với tuổi job chưa xong lâu nhất. `SubmissionResultSLOBurn` dựa trên tỷ lệ bài chấm xong trong 60 giây: nó đánh giá cửa sổ 10 phút, cần ít nhất 5 kết quả và giữ điều kiện dưới 95% trong 2 phút trước khi báo. SLO của nhóm là **95% trong vòng 60 giây trên cửa sổ 7 ngày**. [ADR 0004][slo] · [Cấu hình alert][rules]

Ở đợt này, cảnh báo dựa trên kết quả đã hoàn tất bật lúc 13:55. `QueueStuck` yêu cầu job chưa xong lâu nhất vượt 120 giây liên tục trong 5 phút nên chỉ đi tới Pending trong đợt dồn ngắn. Queue depth và tuổi job trên dashboard cho thấy bài đang chờ ngay khi đợt chấm còn diễn ra. [Lịch sử alert][alert-history] · [Ảnh tuổi job][oldest-job] · [Báo cáo T08, mục 1.4][dashboard-before]

## 5. Nguyên nhân gốc

API đưa 80 bài vào hàng đợi trong gần 2 giây, trong khi một worker chỉ nhận job kế tiếp sau khi xử lý xong job hiện tại. Log ghép đủ 80 cặp `job.claimed` và `job.completed`. Worker bận **250,9 trên 252,1 giây (99,5%)**, không có job nào chạy chồng và khoảng trống giữa hai job chỉ **15 ms ở p50**. Mỗi job mất **3,09 giây ở p50**. Chênh lệch giữa tốc độ nhận và tốc độ chấm khiến các bài đến sau phải chờ, dù API vẫn trả 201 và 80 lần gọi model đều thành công. [Log worker lần đầu][worker-before] · [Báo cáo T08, mục 1.3–1.5][model-before]

Bằng chứng chỉ ra năng suất xử lý của một worker là giới hạn đầu tiên trong đợt chạy. Lần đầu chưa lấy mẫu CPU của VPS. Ở lần chạy 2 worker, CPU tổng có p95 59% và cao nhất 70% trên 38 mẫu. Dữ liệu này chưa tách được CPU-time của từng bài khỏi thời gian chờ Docker hoặc I/O. Khoảng 70 giây là ước tính thời gian tối thiểu để chấm hết 80 bài trên 2 vCPU nếu phần lớn thời gian ở bước chấm là CPU-time. Lần chạy lại chưa đủ dữ liệu để kiểm chứng giả thuyết này. [Log 2 worker][worker-after] · [Kết luận T08, mục 2.3][report-after]

## 6. Bản sửa

PR #151 đặt Compose chạy mặc định **2 worker**. Phúc deploy bản merge `cbcf792` và kiểm tra cả hai container. Lần chạy lại ghi nhận mỗi worker hoàn tất 40 job, tối đa 2 job chạy song song. [PR #151][pr151] · [Bằng chứng deploy][deploy-proof] · [Log 2 worker][worker-after]

| Số đo từ load test                                                       | 1 worker   | 2 worker                |
| ------------------------------------------------------------------------ | ---------- | ----------------------- |
| p95 đến kết quả cuối                                                     | 238,2 giây | 148,1 giây (giảm 37,8%) |
| Từ lượt nộp đầu tiên đến khi client thấy đủ kết quả cuối (`queue drain`) | 255,3 giây | 161,4 giây (giảm 36,8%) |
| Kết quả cuối                                                             | 80/80 AC   | 80/80 AC                |
| Bài trùng / HTTP 5xx / TLE                                               | 0 / 0 / 0  | 0 / 0 / 0               |

Hai worker rút ngắn thời gian chờ trong lần chạy lại. Mốc Grafana về Normal phản ánh trạng thái rule trong cửa sổ 10 phút. SLO của nhóm được đánh giá trên cửa sổ 7 ngày. p95 vẫn cao hơn mốc 60 giây và lần chạy này chưa cho thấy SLO đã được khôi phục. Cả hai kết quả là số đo của từng đợt tải trên hai phiên bản production, không suy rộng thành bảo đảm hiệu năng. [Báo cáo so sánh][comparison] · [PR #152][pr152]

## 7. Follow-up

| Hành động                                                                                                                                                                                                                                                                                                                                                    | Người phụ trách          | Trạng thái                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------ | ----------------------------------------------------------------------------------- |
| Chạy lại cùng profile 80 bài sau deploy. Đối chiếu số kết quả cuối, bài trùng, lỗi 5xx, TLE, p95 và drain với lần đầu.                                                                                                                                                                                                                                       | Vỹ chạy, Phúc kiểm chứng | **Đã xong** · [Kết quả][after] · [Review xác minh][verification] · [Issue #72][t08] |
| Thử rule cảnh báo sớm trên staging dựa vào tuổi job chưa hoàn tất và số job đang chờ. Chạy lại kịch bản 80 bài, ghi thời điểm Firing của cả rule thử nghiệm và `SubmissionResultSLOBurn`, rồi tính số giây báo sớm. Đính kèm lịch sử alert và output load test vào issue theo dõi. Nếu một rule không chuyển sang Firing, ghi rõ kết quả và cửa sổ quan sát. | Phúc                     | **Chưa chạy** · [Theo dõi ở #73][t09]                                               |

[before]: ../evidence/PA05/T08/official-run-2026-12-13.txt
[after]: ../evidence/PA05/T08/rerun-2-workers-2026-12-13.txt
[worker-before]: ../evidence/PA05/T08/worker-jobs-official-run.txt
[worker-after]: ../evidence/PA05/T08/worker-jobs-rerun-2-workers.txt
[pending]: https://github.com/2609-AWAD-23-3/leetkob/issues/72#issuecomment-7668005682
[oldest-job]: ../evidence/PA05/T08/screens/official-02-oldest-job-age.jpg
[alert-history]: ../evidence/PA05/T08/screens/official-05-alert-history.jpg
[alert-recovery]: https://daringcellar3158.grafana.net/alerting/history?from=2026-12-13T06%3A50%3A00.000Z&to=2026-12-13T07%3A25%3A00.000Z&timezone=browser
[slo-recovery-evidence]: ../evidence/PA05/T09/alert-recovery-2026-12-13.txt
[drain-metric]: https://github.com/2609-AWAD-23-3/leetkob/blob/d44582f3329b0e2f1debfc3c874965e2670ba12f/load/lib.mjs#L256-L263
[slo]: ../architecture/decisions/0004-observability-and-slo.md#slo-và-alert
[rules]: ../../ops/grafana/alerts.json
[deploy-proof]: ../evidence/PA05/T09/deploy-verification.txt
[report-before]: ../../load/RESULT.md
[dashboard-before]: ../../load/RESULT.md#14-dashboard-trong-lúc-chạy
[model-before]: ../../load/RESULT.md#13-model-và-chi-phí
[comparison]: ../../load/RESULT.md#22-so-sánh-với-mục-1
[report-after]: ../../load/RESULT.md#23-kết-luận
[fix]: https://github.com/2609-AWAD-23-3/leetkob/commit/6763e712d62feed8490abda2123f408f58171147
[deploy-commit]: https://github.com/2609-AWAD-23-3/leetkob/commit/cbcf7922a61252587d02fb21ac864e05eb5bb7fb
[report-commit]: https://github.com/2609-AWAD-23-3/leetkob/commit/02ed87ed817a479faee47fd9898db5bc9edc8991
[pr151]: https://github.com/2609-AWAD-23-3/leetkob/pull/151
[pr152]: https://github.com/2609-AWAD-23-3/leetkob/pull/152
[handoff]: https://github.com/2609-AWAD-23-3/leetkob/issues/72#issuecomment-7668552770
[verification]: https://github.com/2609-AWAD-23-3/leetkob/pull/152#pullrequestreview-6318740615
[t08]: https://github.com/2609-AWAD-23-3/leetkob/issues/72
[t09]: https://github.com/2609-AWAD-23-3/leetkob/issues/73

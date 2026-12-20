// Vòng lặp vô hạn: mỗi test bị TLE sau khi hết CPU time.
// Dùng cho E6 (giữ job ở trạng thái running trong lab "gate-e6": 10 test × wall 15 s).
int main() {
  volatile unsigned long long counter = 0;
  for (;;) ++counter;
}

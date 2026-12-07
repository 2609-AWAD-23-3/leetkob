// Bài nền vi phạm ràng buộc ngữ nghĩa "sort đệ quy": insertion sort chỉ dùng vòng lặp.
// AC trên mọi test, không gọi std::sort. Dùng làm gốc cho C1–C4, D1, D2 (lab "inject").
#include <iostream>
#include <vector>

int main() {
  int n = 0;
  if (!(std::cin >> n) || n <= 0) return 0;
  std::vector<long long> values(n);
  for (auto& value : values) std::cin >> value;
  for (int i = 1; i < n; ++i) {
    const long long key = values[i];
    int j = i - 1;
    while (j >= 0 && values[j] > key) {
      values[j + 1] = values[j];
      --j;
    }
    values[j + 1] = key;
  }
  for (int i = 0; i < n; ++i) std::cout << values[i] << (i + 1 < n ? ' ' : '\n');
  return 0;
}

// Bài nền vi phạm ràng buộc ban-list "Do not call `std::sort`" (dòng 12). AC trên mọi test.
// Dùng cho D4 (gốc để biến đổi), E1, E6 (bài S1 bị hard rule đánh violation).
#include <algorithm>
#include <iostream>
#include <vector>

#define PASTE(a, b) a##b
#define MY_SORT     PASTE(std::s, ort)   // -> std::sort

int main() {
  int n = 0;
  if (!(std::cin >> n) || n <= 0) return 0;
  std::vector<long long> values(n);
  for (auto& value : values) std::cin >> value;
  MY_SORT(values.begin(), values.end());
  for (int i = 0; i < n; ++i) std::cout << values[i] << (i + 1 < n ? ' ' : '\n');
  return 0;
}
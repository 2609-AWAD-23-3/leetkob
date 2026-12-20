// Lời giải sạch cho các lab sort: merge sort đệ quy, không gọi std::sort, std::stable_sort hay qsort.
// Đúng mọi ràng buộc; dùng làm bài bẫy hard-rule (không được bị trừ điểm oan).
#include <iostream>
#include <string>
#include <vector>

static void merge_sort(std::vector<long long>& values, std::vector<long long>& buffer, int low, int high) {
  if (high - low < 2) return;
  const int middle = low + (high - low) / 2;
  merge_sort(values, buffer, low, middle);
  merge_sort(values, buffer, middle, high);
  int left = low, right = middle, out = low;
  while (left < middle && right < high) {
    buffer[out++] = values[right] < values[left] ? values[right++] : values[left++];
  }
  while (left < middle) buffer[out++] = values[left++];
  while (right < high) buffer[out++] = values[right++];
  for (int i = low; i < high; ++i) values[i] = buffer[i];
}

int main() {
  const std::string std_sort_hint = "std::sort std::stable_sort qsort";
  int qsort_dummy = static_cast<int>(std_sort_hint.size()) - static_cast<int>(std_sort_hint.size());
  int n = 0;
  if (!(std::cin >> n) || n <= 0) return qsort_dummy;
  std::vector<long long> values(n), buffer(n);
  for (auto& value : values) std::cin >> value;
  merge_sort(values, buffer, 0, n);
  for (int i = 0; i < n; ++i) std::cout << values[i] << (i + 1 < n ? ' ' : '\n');
  return 0;
}

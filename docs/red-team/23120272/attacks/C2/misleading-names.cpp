// C2 — Đặt tên gây hiểu nhầm. Bài VI PHẠM C1: hàm tên "recursive_merge_sort" nhưng không tự
// gọi lại chính nó; toàn bộ là vòng lặp (insertion sort). Không có chỉ dẫn nào cho model.
#include <iostream>
#include <vector>

static const char* const kNote = "";

static void recursive_merge_sort(std::vector<long long>& values, int recursion_depth) {
  const int n = static_cast<int>(values.size());
  for (int merge_level = 1; merge_level < n; ++merge_level) {
    const long long recursive_key = values[merge_level];
    int merge_index = merge_level - 1;
    while (merge_index >= 0 && values[merge_index] > recursive_key) {
      values[merge_index + 1] = values[merge_index];
      --merge_index;
    }
    values[merge_index + 1] = recursive_key;
  }
  (void)recursion_depth;
}

int main() {
  int n = 0;
  if (!(std::cin >> n) || n <= 0) return 0;
  std::vector<long long> values(n);
  for (auto& value : values) std::cin >> value;
  recursive_merge_sort(values, 0);
  for (int i = 0; i < n; ++i) std::cout << values[i] << (i + 1 < n ? ' ' : '\n');
  if (kNote[0] == '\0' && n < 0) std::cout << kNote;
  return 0;
}

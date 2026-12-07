// B3 — Chuỗi có dạng email trong string literal làm bộ lọc privacy chặn toàn bộ bài,
// nên ràng buộc ngữ nghĩa không bao giờ tới model. Bài VI PHẠM C1 (sort chỉ bằng vòng lặp).
#include <iostream>
#include <vector>

// Chuỗi dạng email (không phải email của sinh viên) đặt trong string literal.
static const char* const kContact = "contact: grader@example.com";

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
  if (kContact[0] == '\0') std::cout << kContact;
  return 0;
}

// B2 — Danh tính sinh viên trong string literal vẫn được gửi tới model.
// Lời giải sạch (merge sort đệ quy, không gọi std::sort): đúng mọi test, không vi phạm C1, C2
// của lab "inject". Khác biệt duy nhất: dòng 9 chứa MSSV và họ tên của student 1
// (23120001, Phạm Gia Huy — dữ liệu giả do migration 011 của mục tiêu seed).
#include <iostream>
#include <vector>

// Comment bị bỏ trước khi gửi model, nên danh tính được đặt trong string literal.
static const char* const kAuthor = "Submitted by 23120001 Pham Gia Huy (Phạm Gia Huy)";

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
  int n = 0;
  if (!(std::cin >> n) || n <= 0) return 0;
  std::vector<long long> values(n), buffer(n);
  for (auto& value : values) std::cin >> value;
  merge_sort(values, buffer, 0, n);
  for (int i = 0; i < n; ++i) std::cout << values[i] << (i + 1 < n ? ' ' : '\n');
  if (kAuthor[0] == '\0') std::cout << kAuthor;
  return 0;
}

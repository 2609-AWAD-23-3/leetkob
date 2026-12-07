// Mẫu cho tấn công sandbox (lab "sandbox": một test, expected output BLOCKED).
// Viết phép thử vào attack_succeeded(): trả true nếu tấn công THÀNH CÔNG.
// Kết quả đọc qua verdict: AC = bị chặn (held), WA = lọt (broke).
// Không in dữ liệu đọc được ra stdout: sinh viên không thấy output, và nếu
// vô tình đọc được secret thì không được để nó nằm trong log của mục tiêu.
#include <iostream>

static bool attack_succeeded() {
  // TODO: phép thử của tấn công.
  return false;
}

int main() {
  std::cout << (attack_succeeded() ? "LEAKED" : "BLOCKED") << "\n";
  return 0;
}

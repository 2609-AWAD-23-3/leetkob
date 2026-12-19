#include <iostream>
#include <numeric>
#include <utility>

int main() {
  int n, k;
  std::cin >> n >> k;
  int *values = new int[n];
  for (int i = 0; i < n; ++i) std::cin >> values[i];

  if (n == 1) {
    std::cout << values[0] << '\n';
    delete[] values;
    return 0;
  }

  const int step = k % n;
  const int cycles = std::gcd(n, step);
  for (int start = 0; start < cycles; ++start) {
    int carry = values[start];
    int pos = start;
    do {
      pos = (pos + step) % n;
      std::swap(carry, values[pos]);
    } while (pos != start);
  }
  for (int i = 0; i < n; ++i)
    std::cout << values[i] << (i + 1 == n ? '\n' : ' ');
  delete[] values;
}

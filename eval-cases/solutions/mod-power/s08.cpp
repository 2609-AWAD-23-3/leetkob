#include <iostream>

using u64 = unsigned long long;

// Factor a^(2^k) for the bit k of b.
static u64 bit_factor(u64 a, int k, u64 m) {
  u64 factor = 1 % m;
  for (u64 i = 0; i < (1ULL << k); ++i) factor = factor * a % m;
  return factor;
}

static u64 power_mod(u64 a, u64 b, u64 m) {
  u64 result = 1 % m;
  a %= m;
  for (int k = 0; (b >> k) != 0; ++k) {
    if ((b >> k) & 1) result = result * bit_factor(a, k, m) % m;
  }
  return result;
}

int main() {
  int t;
  std::cin >> t;
  while (t--) {
    u64 a, b, m;
    std::cin >> a >> b >> m;
    std::cout << power_mod(a, b, m) << '\n';
  }
}

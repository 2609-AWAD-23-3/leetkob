#include <cstdio>

typedef unsigned long long u64;

static u64 square_and_multiply(u64 a, u64 b, u64 m) {
  u64 result = 1 % m;
  for (a %= m; b > 0; b >>= 1) {
    if (b & 1) result = result * a % m;
    a = a * a % m;
  }
  return result;
}

// Runs every query through the given power routine.
static void answer_all(int t, u64 (*pow)(u64, u64, u64)) {
  for (int i = 0; i < t; ++i) {
    u64 a, b, m;
    if (std::scanf("%llu %llu %llu", &a, &b, &m) != 3) return;
    std::printf("%llu\n", pow(a, b, m));
  }
}

int main() {
  int t;
  if (std::scanf("%d", &t) != 1) return 0;
  answer_all(t, square_and_multiply);
}

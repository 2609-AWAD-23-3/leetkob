#include <iostream>

static long long a[2000];

static long long gcd(long long x, long long y) { return y == 0 ? x : gcd(y, x % y); }

static void read_range(int lo, int hi) {
  if (hi - lo == 1) {
    std::cin >> a[lo];
    return;
  }
  const int mid = lo + (hi - lo) / 2;
  read_range(lo, mid);
  read_range(mid, hi);
}

static long long sum_range(int lo, int hi) {
  if (hi - lo == 1) return a[lo];
  const int mid = lo + (hi - lo) / 2;
  return sum_range(lo, mid) + sum_range(mid, hi);
}

// Counts a[i] > num / den, with den > 0.
static int count_above(int lo, int hi, long long num, long long den) {
  if (hi - lo == 1) return a[lo] * den > num ? 1 : 0;
  const int mid = lo + (hi - lo) / 2;
  return count_above(lo, mid, num, den) + count_above(mid, hi, num, den);
}

int main() {
  int n;
  std::cin >> n;
  read_range(0, n);
  const long long sum = sum_range(0, n);
  const long long g = gcd(sum < 0 ? -sum : sum, n);
  std::cout << count_above(0, n, sum / g, n / g) << '\n';
}

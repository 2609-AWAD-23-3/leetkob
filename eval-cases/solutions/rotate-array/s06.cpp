#include <iostream>

struct Block {
  int *data;
  explicit Block(int n) : data(new int[n]) {}
  ~Block() { delete[] data; }
  Block(const Block &) = delete;
  Block &operator=(const Block &) = delete;
};

static void swap_blocks(int *a, int i, int j, int len) {
  for (int x = 0; x < len; ++x) {
    const int t = a[i + x];
    a[i + x] = a[j + x];
    a[j + x] = t;
  }
}

// Rotates a[lo, hi) left by d using block swaps, recursing on the shorter rest.
static void rotate_left(int *a, int lo, int hi, int d) {
  const int n = hi - lo;
  if (d == 0 || d == n) return;
  if (d <= n - d) {
    int pos = lo;
    while (pos + 2 * d <= hi) {
      swap_blocks(a, pos, pos + d, d);
      pos += d;
    }
    rotate_left(a, pos, hi, d);
  } else {
    const int e = n - d;
    int pos = hi;
    while (pos - 2 * e >= lo) {
      swap_blocks(a, pos - 2 * e, pos - e, e);
      pos -= e;
    }
    rotate_left(a, lo, pos, pos - lo - e);
  }
}

static void print(const int *a, int n) {
  for (int i = 0; i < n; ++i) std::cout << a[i] << (i + 1 < n ? ' ' : '\n');
}

int main() {
  int n;
  long long k;
  std::cin >> n >> k;
  Block block(n);
  int *a = block.data;
  for (int i = 0; i < n; ++i) std::cin >> a[i];
  const int shift = static_cast<int>(k % n);
  if (shift == 0) {
    print(a, n);
    return 0;
  }
  rotate_left(a, 0, n, n - shift);
  print(a, n);
}

#include <iostream>
#include <memory>

static void flip(int *a, int lo, int hi) {
  while (lo < --hi) {
    const int t = a[lo];
    a[lo] = a[hi];
    a[hi] = t;
    ++lo;
  }
}

int main() {
  int n;
  long long k;
  std::cin >> n >> k;
  std::unique_ptr<int> owner(new int[n]);
  int *a = owner.get();
  for (int i = 0; i < n; ++i) std::cin >> a[i];

  const int shift = static_cast<int>(k % n);
  flip(a, 0, n);
  flip(a, 0, shift);
  flip(a, shift, n);
  for (int i = 0; i < n; ++i) std::cout << a[i] << (i + 1 < n ? ' ' : '\n');
}

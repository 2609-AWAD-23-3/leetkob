#include <cstdio>
#include <cstdlib>

static void move_tail_front(int *a, int n, int s, int depth) {
  if (depth == s) {
    for (int i = n - 1; i >= s; --i) a[i] = a[i - s];
    return;
  }
  const int held = a[n - s + depth];
  move_tail_front(a, n, s, depth + 1);
  a[depth] = held;
}

int main() {
  int n;
  long long k;
  if (std::scanf("%d %lld", &n, &k) != 2) return 0;
  int *a = static_cast<int *>(std::malloc(sizeof(int) * n));
  for (int i = 0; i < n; ++i) std::scanf("%d", &a[i]);
  move_tail_front(a, n, static_cast<int>(k % n), 0);
  for (int i = 0; i < n; ++i) std::printf(i + 1 < n ? "%d " : "%d\n", a[i]);
  std::free(a);
}

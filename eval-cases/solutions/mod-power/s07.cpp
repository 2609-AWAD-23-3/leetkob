#include <iostream>
#include <tuple>
using namespace std;

using u64 = unsigned long long;

static tuple<u64, u64, u64> read_query() {
  u64 a, b, m;
  cin >> a >> b >> m;
  return {a, b, m};
}

int main() {
  int t;
  cin >> t;
  while (t--) {
    auto [base, exp, mod] = read_query();
    u64 result = 1 % mod;
    base %= mod;
    while (exp > 0) {
      if (exp & 1) result = result * base % mod;
      base = base * base % mod;
      exp >>= 1;
    }
    cout << result << '\n';
  }
}

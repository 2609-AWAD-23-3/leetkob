#include <iostream>
#include <numeric>
#include <string>

int main() {
  int t;
  std::cin >> t;
  while (t--) {
    std::string n;
    std::cin >> n;
    const int total = accumulate(n.begin(), n.end(), 0);
    std::cout << total - '0' * static_cast<int>(n.size()) << '\n';
  }
}

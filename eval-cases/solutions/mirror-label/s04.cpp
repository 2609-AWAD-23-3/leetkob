#include <algorithm>
#include <iostream>
#include <string>

int main() {
  std::string word;
  std::cin >> word;
  std::cout << word << ':';
  auto reverse = [](auto first, auto last) {
    const auto size = last - first;
    for (int i = 0; i < size / 2; ++i)
      std::swap(first[i], first[size - i - 1]);
  };
  reverse(word.begin(), word.end());
  std::cout << word << '\n';
}

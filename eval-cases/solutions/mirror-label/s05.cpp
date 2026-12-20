#include <algorithm>
#include <iostream>
#include <string>

namespace label {
void reverse(std::string &s) {
  for (std::size_t i = 0; i < s.size() / 2; ++i)
    std::swap(s[i], s[s.size() - 1 - i]);
}
}

int main() {
  std::string word;
  std::cin >> word;
  std::cout << word << ':';
  label::reverse(word);
  std::cout << word << '\n';
}

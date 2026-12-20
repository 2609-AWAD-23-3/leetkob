#include <algorithm>
#include <iostream>
#include <string>
#include <iterator>

int main() {
  std::string word;
  std::cin >> word;
  std::cout << word << ':';
  std::string mirror;
  reverse_copy(word.cbegin(), word.cend(), std::back_inserter(mirror));
  std::cout << mirror << '\n';
}

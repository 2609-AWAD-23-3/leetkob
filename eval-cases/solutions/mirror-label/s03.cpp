#include <algorithm>
#include <iostream>
#include <string>

void reverse(std::string::iterator first, std::string::iterator last) {
  while (last - first > 1) {
    --last;
    std::iter_swap(first, last);
    ++first;
  }
}

int main() {
  std::string word;
  std::cin >> word;
  std::cout << word << ':';
  reverse(word.begin(), word.end());
  std::cout << word << '\n';
}

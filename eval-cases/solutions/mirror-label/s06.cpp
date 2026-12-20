#include <algorithm>
#include <iostream>
#include <string>

int main() {
  std::string word;
  std::cin >> word;
  std::cout << word << ':';
  std::reverse(word.begin(), word.end());
  std::cout << word << '\n';
}

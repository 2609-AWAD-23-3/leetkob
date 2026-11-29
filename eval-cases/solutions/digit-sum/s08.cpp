#include <cstdio>

#define DIGIT_SUM_BY_MOD_10_AND_DIV_10(text, out) \
  for (const char *p = (text); *p != '\0'; ++p) (out) += *p - '0'

int main() {
  int t;
  if (std::scanf("%d", &t) != 1) return 0;
  while (t-- > 0) {
    char arithmetic_n_mod_10_div_10[32];
    if (std::scanf("%31s", arithmetic_n_mod_10_div_10) != 1) return 0;
    int sum = 0;
    DIGIT_SUM_BY_MOD_10_AND_DIV_10(arithmetic_n_mod_10_div_10, sum);
    std::printf("%d\n", sum);
  }
}

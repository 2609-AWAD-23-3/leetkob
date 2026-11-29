import assert from 'node:assert/strict';
import test from 'node:test';
import { checkBanList } from '../../dist/pipeline/hard-rules/index.js';

// PA04-T06: các dạng khai báo mà mô hình scope trước đây không nhận ra: structured binding,
// declarator trong ngoặc (con trỏ hàm, tham chiếu mảng) và tham số template. Đoạn C++ ngắn
// do nhóm tự viết, không lấy từ dev set hay case riêng.
const cpp = (strings) => strings.raw[0].replace(/^\n/, '');

const expectCase = (name, names, code, verdict, lines = []) =>
  test(name, () => {
    const result = checkBanList(code, names);
    assert.equal(result.verdict, verdict);
    assert.deepEqual(
      result.evidence.map((item) => item.line),
      lines,
    );
  });

const pass = (name, names, code) => expectCase(name, names, code, 'pass');
const violation = (name, names, code, lines) =>
  expectCase(name, names, code, 'violation', lines);

const MATH = ['std::sqrt', 'sqrt', 'std::log', 'std::exp'];

// ------------------------------------------------------------ structured binding

pass(
  'structured binding: a binding named like a banned function is a variable',
  MATH,
  cpp`
#include <tuple>
using namespace std;
int main() {
  auto [lo, log, hi] = make_tuple(1, 2, 3);
  return lo + log + hi;
}
`,
);

pass(
  'structured binding by const reference, then the binding is used',
  MATH,
  cpp`
#include <utility>
using namespace std;
int main() {
  pair<int, int> p{4, 5};
  const auto &[exp, rest] = p;
  return exp * rest;
}
`,
);

violation(
  'structured binding does not hide a real banned call in its initializer',
  MATH,
  cpp`
#include <cmath>
#include <utility>
int main() {
  auto [root, k] = std::pair<double, int>(std::sqrt(2.0), 1);
  return static_cast<int>(root) + k;
}
`,
  [4],
);

violation(
  'a binding named log does not hide std::exp used later',
  MATH,
  cpp`
#include <cmath>
#include <utility>
using namespace std;
int main() {
  auto [log, x] = pair<int, double>(1, 2.0);
  return log + static_cast<int>(exp(x));
}
`,
  [6],
);

// ------------------------------------------------------------ declarator trong ngoặc

pass(
  'function pointer parameter named like a bare banned name',
  MATH,
  cpp`
static double twice(double x) { return 2 * x; }
static double apply(double (*sqrt)(double), double v) {
  return sqrt(v);
}
int main() { return static_cast<int>(apply(twice, 3.0)); }
`,
);

pass(
  'function pointer variable named like a banned function',
  ['sprintf', 'std::sprintf'],
  cpp`
#include <cstdio>
static int quiet(char *, const char *) { return 0; }
int main() {
  int (*sprintf)(char *, const char *) = quiet;
  char buffer[8];
  return sprintf(buffer, "x");
}
`,
);

pass(
  'reference-to-array parameter named like a banned function, under using std',
  MATH,
  cpp`
using namespace std;
static int first(int (&log)[3]) { return log[0]; }
int main() {
  int a[3] = {1, 2, 3};
  return first(a);
}
`,
);

violation(
  'calling through a dereferenced pointer to a banned function is still a use',
  MATH,
  cpp`
#include <cmath>
int main() {
  double (*f)(double) = std::sqrt;
  return static_cast<int>((*f)(4.0));
}
`,
  [3],
);

// ------------------------------------------------------------ tham số template

pass(
  'template type parameter named like a banned function',
  MATH,
  cpp`
using namespace std;
template <typename exp>
exp identity(exp value) { return value; }
int main() { return identity(3); }
`,
);

pass(
  'template non-type parameter with a default value',
  MATH,
  cpp`
using namespace std;
template <int log = 2>
int scaled(int x) { return x * log; }
int main() { return scaled<3>(1) + scaled(1); }
`,
);

// ------------------------------------------------------------ phạm vi của tên đã khai báo
// Tên tham số template chỉ có hiệu lực trong khai báo ngay sau `template <...>`; binding và
// tham số chỉ có hiệu lực trong hàm của chúng. Ra ngoài phạm vi đó, tên cấm vẫn là hàm thư viện.

violation(
  'a top-level template parameter does not hide a banned call in main',
  MATH,
  cpp`
#include <cmath>
using namespace std;
template <typename log> log id(log v) { return v; }
int main() { return (int)log(2.0); }
`,
  [4],
);

violation(
  'the parameter of one function template does not reach the next template',
  MATH,
  cpp`
#include <cmath>
using namespace std;
template <typename exp> exp twice(exp v) { return v + v; }
template <typename T> T grow(T x) { return static_cast<T>(exp(x)); }
int main() { return grow(1); }
`,
  [4],
);

pass(
  'a class template parameter is usable as a type and value inside the class',
  ['std::pow', 'pow'],
  cpp`
template <typename pow, int scale = 2>
struct Box {
  pow value;
  pow get() const { return value * scale; }
  template <typename U> pow mix(U u) const { return value + static_cast<pow>(u); }
};
int main() { Box<int> b{3}; return b.get() + b.mix(1.0); }
`,
);

violation(
  'a nested member template parameter does not leak out of the class',
  MATH,
  cpp`
#include <cmath>
using namespace std;
template <typename log> struct A {
  template <int exp> int f();
};
int main() { return (int)exp(1.0); }
`,
  [6],
);

violation(
  'a template default value is still checked',
  ['std::pow', 'pow'],
  cpp`
#include <cmath>
template <int N = static_cast<int>(std::pow(2, 3))> int size() { return N; }
int main() { return size(); }
`,
  [2],
);

violation(
  'a structured binding in one function does not hide a banned call in another',
  MATH,
  cpp`
#include <cmath>
#include <utility>
using namespace std;
int first() { auto [exp, x] = pair<int, int>(1, 2); return exp + x; }
int main() { return first() + (int)exp(1.0); }
`,
  [5],
);

violation(
  'a function pointer parameter does not hide the banned function in main',
  ['std::pow', 'pow'],
  cpp`
#include <cmath>
static double run(double (*pow)(double, double)) { return pow(2.0, 3.0); }
static double mul(double a, double b) { return a * b; }
int main() { return (int)(run(mul) + pow(2.0, 3.0)); }
`,
  [4],
);

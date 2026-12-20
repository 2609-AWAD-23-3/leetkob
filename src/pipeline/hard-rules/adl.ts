import type { Token } from './lexer.js';
import { readArgs } from './preprocess.js';
import { isOp, type Scope, type ScopeModel } from './scopes.js';

// Chỉ xét các dạng thuật toán mà ta kiểm được kiểu của TẤT CẢ đối số.
// Một phần tử, allocator hay đối số phụ do người dùng định nghĩa có thể
// đưa thêm namespace và overload tốt hơn vào ADL.
const rangeOnly = new Set(['sort', 'stable_sort', 'reverse', 'is_sorted']);
const withValue = new Set([
  'accumulate',
  'find',
  'count',
  'lower_bound',
  'upper_bound',
  'binary_search',
]);
const withOutput = new Set(['copy', 'reverse_copy', 'partial_sum']);
const scalars = new Set(['char', 'short', 'int', 'long', 'float', 'double']);
const ends = new Map([
  ['begin', 'end'],
  ['cbegin', 'cend'],
  ['rbegin', 'rend'],
  ['crbegin', 'crend'],
]);

// Iterator của string, vector và deque trên libstdc++ liên kết với std.
// Loại array (có thể trả con trỏ thô), kiểu tự định nghĩa và tên lồng như x::std.
const standardContainer = (
  tokens: readonly Token[],
  index: number,
): boolean => {
  let type = index - 1;
  if (isOp(tokens[type], '>')) {
    if (
      !scalars.has(tokens[type - 1]?.text ?? '') ||
      !isOp(tokens[type - 2], '<')
    )
      return false;
    type -= 3;
    if (!['vector', 'deque'].includes(tokens[type]?.text ?? '')) return false;
  } else if (tokens[type]?.text !== 'string') return false;
  if (!isOp(tokens[type - 1], '::') || tokens[type - 2]?.text !== 'std')
    return false;
  let before = type - 3;
  if (tokens[before]?.text === 'const') before -= 1;
  return ['{', '}', ';'].includes(tokens[before]?.text ?? '');
};

export const createIteratorAdl = (model: ScopeModel) => {
  const { tokens, scopeAt, declarators } = model;
  const containers = new Map<Scope, Map<string, number>>();
  for (const index of declarators) {
    const scope = scopeAt[index] as Scope;
    if (scope.kind !== 'block' || !standardContainer(tokens, index)) continue;
    const name = (tokens[index] as Token).text;
    const local = containers.get(scope) ?? new Map<string, number>();
    local.set(name, index);
    containers.set(scope, local);
  }

  return (name: string, at: number, chain: readonly Scope[]): boolean => {
    if (model.declaredAnywhere.has('std')) return false;
    // Không suy ADL nếu chưa loại trừ hàm kế thừa, capture hay import khác.
    const uncertainLookup = (scope: Scope) =>
      scope.hasImplicitBindings ||
      (scope.usingDeclarations.get(name)?.at ?? Infinity) < at ||
      scope.usingNamespaces.some((using) => using.at < at);
    if (
      chain.some(
        (scope) =>
          scope.kind === 'class' ||
          scope.classRef !== null ||
          (scope.namespaceGroup?.blocks.some(uncertainLookup) ??
            uncertainLookup(scope)),
      )
    )
      return false;

    const visible = (variable: string): boolean => {
      const owner = chain.find(
        (scope) =>
          scope.declared.has(variable) || scope.usingDeclarations.has(variable),
      );
      const index = owner && containers.get(owner)?.get(variable);
      return index !== undefined && index < at;
    };

    // Giới hạn quét ở dạng dài nhất: hai iterator và std::back_inserter(out).
    const args = readArgs(tokens.slice(at + 1, at + 21), 0)?.args;
    if (!args || args.length < 2 || args.length > 3) return false;
    const [first, last, extra] = args;
    const variable = first?.[0]?.text;
    const method = first?.[2]?.text;
    if (
      !first ||
      !last ||
      !variable ||
      !method ||
      !ends.has(method) ||
      !visible(variable)
    )
      return false;
    const text = (arg: Token[]) => arg.map((token) => token.text).join(' ');
    if (
      text(first) !== `${variable} . ${method} ( )` ||
      text(last) !== `${variable} . ${ends.get(method)} ( )`
    )
      return false;
    if (!extra) return rangeOnly.has(name);
    if (withValue.has(name))
      return (
        extra.length === 1 &&
        extra[0]?.kind === 'num' &&
        /^\d+[uUlL]*$/.test(extra[0].text)
      );
    const output = extra[4]?.text;
    return (
      withOutput.has(name) &&
      output !== undefined &&
      visible(output) &&
      text(extra) === `std :: back_inserter ( ${output} )`
    );
  };
};

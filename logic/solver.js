// Solver for Summle-style puzzles, closely mirroring the provided Python implementation.

class Solution {
  constructor(value, left = null, right = null, op = null) {
    this.value = value;
    if (!left || !right || !op) {
      this.formula = value;
      this.numSteps = 0;
      this.strFormula = String(value);
    } else {
      this.formula = [left, op, right];
      this.numSteps = 1 + left.numSteps + right.numSteps;
      this.strFormula = `(${left.strFormula}${op}${right.strFormula})`;
    }
  }

  explain(includeHeader = true) {
    const result = [];
    if (includeHeader) {
      result.push(`${this.value} can be computed in ${this.numSteps} steps`);
    }
    if (typeof this.formula === "number") return result;
    const [left, op, right] = this.formula;
    result.push(...left.explain(false));
    result.push(...right.explain(false));
    result.push(`${left.value} ${op} ${right.value} = ${this.value}`);
    return result;
  }
}

class Operator {
  constructor(symbol, op, precondition) {
    this.symbol = symbol;
    this.op = op;
    this.precondition = precondition;
  }
}

const operators = [
  new Operator("+", (x, y) => x + y, () => true),
  new Operator("*", (x, y) => x * y, (_, y) => y > 1),
  new Operator("-", (x, y) => x - y, (x, y) => x !== y),
  new Operator("/", (x, y) => Math.floor(x / y), (x, y) => y > 1 && x % y === 0)
];

const parseInputs = (puzzString) => {
  const tokens = (puzzString || "")
    .split(",")
    .map((x) => Number(x.trim()))
    .filter((x) => Number.isFinite(x));
  if (tokens.length === 0) return { numbers: [], target: null };
  const target = tokens[tokens.length - 1];
  const numbers = tokens.slice(0, -1);
  return { numbers, target };
};

// Generate all solutions for the given numbers. Returns Map<number, Map<string, Solution>>.
const generateSolutions = (inputs) => {
  const solutions = new Map();
  const queue = [inputs.map((i) => new Solution(i))];
  let head = 0;

  while (head < queue.length) {
    const current = queue[head++];
    const n = current.length;
    if (n < 2) continue;

    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const copy = current.slice();
        const right = copy.splice(j, 1)[0];
        const left = copy.splice(i, 1)[0];
        const [a, b] = left.value < right.value ? [right, left] : [left, right];

        for (const op of operators) {
          if (!op.precondition(a.value, b.value)) continue;
          const value = op.op(a.value, b.value);
          const solution = new Solution(value, a, b, op.symbol);

          const existingMap = solutions.get(value) ?? new Map();
          if (!existingMap.has(solution.strFormula)) {
            existingMap.set(solution.strFormula, solution);
            solutions.set(value, existingMap);
          }

          if (n > 2) {
            const next = copy.slice();
            next.push(solution);
            queue.push(next);
          }
        }
      }
    }
  }
  return solutions;
};

const findShortest = (solutionsMap, target) => {
  const targetSolutions = solutionsMap.get(target);
  if (!targetSolutions || targetSolutions.size === 0) return null;
  let shortest = null;
  for (const solution of targetSolutions.values()) {
    if (!shortest || solution.numSteps < shortest.numSteps) {
      shortest = solution;
    }
  }
  return shortest;
};

// Parse, solve, and return the shortest solution and count for the target.
export function solvePuzzle(puzzString, explicitTarget = null) {
  const { numbers, target: inferredTarget } = parseInputs(puzzString);
  const target = Number.isFinite(explicitTarget) ? explicitTarget : inferredTarget;
  if (!Number.isFinite(target) || numbers.length === 0) {
    return { solutionsMap: new Map(), shortest: null, target, totalSolutions: 0 };
  }

  const solutionsMap = generateSolutions(numbers);
  const shortest = findShortest(solutionsMap, target);
  const targetSolutions = solutionsMap.get(target);
  const totalSolutions = targetSolutions ? targetSolutions.size : 0;
  return { solutionsMap, shortest, target, totalSolutions };
}

export { Solution, Operator, operators, parseInputs, generateSolutions, findShortest };

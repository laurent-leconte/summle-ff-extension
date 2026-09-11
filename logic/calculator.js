// Calculator evaluator with a simple parser for limited expressions.
// Allowed forms:
// 1) "op1 bin_op op2"   (e.g., "4 + 3")
// 2) "op1 bin_op"       (e.g., "4 +")
// 3) "bin_op op1"       (e.g., "+ 4")
// 4) "p op1"            (e.g., "p 12") -> prime factors of op1
// 5) "p"                (prime factors of current state)
// bin_op in {+, -, *, /, %}
// The optional state is an integer (defaults to the puzzle target).

const BIN_OPS = new Set(["+", "-", "*", "/", "%"]);

const toInt = (token) => {
  const n = Number(token);
  return Number.isFinite(n) ? n : null;
};

const primeFactors = (n) => {
  const factors = [];
  let num = Math.abs(n);
  let d = 2;
  while (d * d <= num) {
    while (num % d === 0) {
      factors.push(d);
      num = Math.floor(num / d);
    }
    d += 1;
  }
  if (num > 1) factors.push(num);
  if (n < 0) factors[0] = -factors[0];
  return factors;
};

const parseTokens = (input) => {
  const matches = input.toLowerCase().match(/p|[%*/+-]|\d+/g);
  return matches ? matches : [];
};

const evalBinary = (left, op, right) => {
  switch (op) {
    case "+":
      return left + right;
    case "-":
      return left - right;
    case "*":
      return left * right;
    case "/":
      if (right === 0) return "Error: division by zero";
      return left / right;
    case "%":
      return right === 0 ? "Error: modulo by zero" : left % right;
    default:
      return `Error: unsupported operator ${op}`;
  }
};

export function evaluateExpression(input, state = null) {
  if (!input || typeof input !== "string") {
    return { output: "No input provided.", state };
  }

  const tokens = parseTokens(input);
  if (tokens.length === 0) {
    return { output: "No input provided.", state };
  }

  // Form 5: "p"
  if (tokens.length === 1 && tokens[0].toLowerCase() === "p") {
    if (!Number.isFinite(state))
      return { output: "Error: no state available for prime decomposition", state };
    return { output: `prime(${state}) = ${primeFactors(state).join(" * ")}`, state };
  }

  // Form 4: "p op1"
  if (tokens.length === 2 && tokens[0].toLowerCase() === "p") {
    const val = toInt(tokens[1]);
    if (val === null) return { output: `Error: invalid number '${tokens[1]}'`, state };
    return { output: `prime(${val}) = ${primeFactors(val).join(" * ")}`, state };
  }

  // Form 3: "bin_op op1"
  if (tokens.length === 2 && BIN_OPS.has(tokens[0])) {
    const op = tokens[0];
    const right = toInt(tokens[1]);
    if (right === null) return { output: `Error: invalid number '${tokens[1]}'`, state };
    if (!Number.isFinite(state))
      return { output: "Error: no state available for operation", state };
    const result = evalBinary(state, op, right);
    if (typeof result === "string") {
      return { output: result, state };
    }
    if (!Number.isInteger(result)) {
      return {
        output: `${state} ${op} ${right} = ${result}`,
        state,
      };
    }
    return { output: `${state} ${op} ${right} = ${result}`, state: result };
  }

  // Form 2: "op1 bin_op"
  if (tokens.length === 2 && BIN_OPS.has(tokens[1])) {
    const left = toInt(tokens[0]);
    if (left === null) return { output: `Error: invalid number '${tokens[0]}'`, state };
    const op = tokens[1];
    if (!Number.isFinite(state))
      return { output: "Error: no state available for operation", state };
    const result = evalBinary(left, op, state);
    if (typeof result === "string") {
      return { output: result, state };
    }
    if (!Number.isInteger(result)) {
      return { output: `${left} ${op} ${state} = ${result}`, state };
    }
    return { output: `${left} ${op} ${state} = ${result}`, state: result };
  }

  // Form 1: "op1 bin_op op2"
  if (tokens.length === 3 && BIN_OPS.has(tokens[1])) {
    const left = toInt(tokens[0]);
    const op = tokens[1];
    const right = toInt(tokens[2]);
    if (left === null || right === null)
      return { output: "Error: invalid number in expression", state };
    const result = evalBinary(left, op, right);
    if (typeof result === "string") {
      return { output: result, state };
    }
    if (!Number.isInteger(result)) {
      return { output: `${left} ${op} ${right} = ${result}`, state };
    }
    return { output: `${left} ${op} ${right} = ${result}`, state: result };
  }

  return { output: "Error: unsupported expression format", state };
}

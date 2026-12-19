/** 条件表达式：解析、求值、收集变量、文本插值。编译期与运行期共用。 */
import type { VarValue } from './types';

export type ExprNode =
  | { k: 'lit'; v: VarValue }
  | { k: 'id'; name: string }
  | { k: 'un'; op: '!' | '-'; a: ExprNode }
  | { k: 'bin'; op: string; a: ExprNode; b: ExprNode };

export class ExprSyntaxError extends Error {}

interface Token {
  t: 'num' | 'str' | 'ident' | 'op' | 'eof';
  v: string;
  n?: number;
}

function isDigit(c: string | undefined): boolean {
  return c !== undefined && c >= '0' && c <= '9';
}

function tokenize(src: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i]!;
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r') {
      i++;
      continue;
    }
    if (c === '"' || c === "'") {
      const quote = c;
      i++;
      let out = '';
      let closed = false;
      while (i < src.length) {
        const ch = src[i]!;
        if (ch === '\\') {
          const nx = src[i + 1];
          if (nx === undefined) break;
          out += nx === 'n' ? '\n' : nx === 't' ? '\t' : nx;
          i += 2;
          continue;
        }
        if (ch === quote) {
          closed = true;
          i++;
          break;
        }
        out += ch;
        i++;
      }
      if (!closed) throw new ExprSyntaxError('字符串没有闭合');
      tokens.push({ t: 'str', v: out });
      continue;
    }
    if (isDigit(c) || (c === '.' && isDigit(src[i + 1]))) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src[j]!)) j++;
      const raw = src.slice(i, j);
      const num = Number(raw);
      if (!Number.isFinite(num)) throw new ExprSyntaxError(`数字格式不对：${raw}`);
      tokens.push({ t: 'num', v: raw, n: num });
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      let j = i + 1;
      while (j < src.length && /[A-Za-z0-9_]/.test(src[j]!)) j++;
      tokens.push({ t: 'ident', v: src.slice(i, j) });
      i = j;
      continue;
    }
    const two = src.slice(i, i + 2);
    if (two === '>=' || two === '<=' || two === '==' || two === '!=' || two === '&&' || two === '||') {
      tokens.push({ t: 'op', v: two });
      i += 2;
      continue;
    }
    if ('><+-*/!()'.includes(c)) {
      tokens.push({ t: 'op', v: c });
      i++;
      continue;
    }
    throw new ExprSyntaxError(`表达式里出现了不认识的字符「${c}」`);
  }
  tokens.push({ t: 'eof', v: '' });
  return tokens;
}

class Parser {
  private i = 0;

  constructor(private readonly toks: Token[]) {}

  private peek(): Token {
    return this.toks[this.i]!;
  }

  private take(): Token {
    return this.toks[this.i++]!;
  }

  private isOp(v: string): boolean {
    const t = this.peek();
    return t.t === 'op' && t.v === v;
  }

  private expectOp(v: string): void {
    if (!this.isOp(v)) throw new ExprSyntaxError(`缺少「${v}」`);
    this.i++;
  }

  parse(): ExprNode {
    const node = this.parseOr();
    const rest = this.peek();
    if (rest.t !== 'eof') throw new ExprSyntaxError(`多余的内容「${rest.v}」`);
    return node;
  }

  private parseOr(): ExprNode {
    let a = this.parseAnd();
    while (this.isOp('||')) {
      this.i++;
      const b = this.parseAnd();
      a = { k: 'bin', op: '||', a, b };
    }
    return a;
  }

  private parseAnd(): ExprNode {
    let a = this.parseEquality();
    while (this.isOp('&&')) {
      this.i++;
      const b = this.parseEquality();
      a = { k: 'bin', op: '&&', a, b };
    }
    return a;
  }

  private parseEquality(): ExprNode {
    let a = this.parseComparison();
    while (this.isOp('==') || this.isOp('!=')) {
      const op = this.take().v;
      const b = this.parseComparison();
      a = { k: 'bin', op, a, b };
    }
    return a;
  }

  private parseComparison(): ExprNode {
    let a = this.parseAdd();
    while (this.isOp('>') || this.isOp('>=') || this.isOp('<') || this.isOp('<=')) {
      const op = this.take().v;
      const b = this.parseAdd();
      a = { k: 'bin', op, a, b };
    }
    return a;
  }

  private parseAdd(): ExprNode {
    let a = this.parseMul();
    while (this.isOp('+') || this.isOp('-')) {
      const op = this.take().v;
      const b = this.parseMul();
      a = { k: 'bin', op, a, b };
    }
    return a;
  }

  private parseMul(): ExprNode {
    let a = this.parseUnary();
    while (this.isOp('*') || this.isOp('/')) {
      const op = this.take().v;
      const b = this.parseUnary();
      a = { k: 'bin', op, a, b };
    }
    return a;
  }

  private parseUnary(): ExprNode {
    if (this.isOp('!') || this.isOp('-')) {
      const op = this.take().v as '!' | '-';
      return { k: 'un', op, a: this.parseUnary() };
    }
    return this.parsePrimary();
  }

  private parsePrimary(): ExprNode {
    const t = this.take();
    if (t.t === 'num') return { k: 'lit', v: t.n! };
    if (t.t === 'str') return { k: 'lit', v: t.v };
    if (t.t === 'ident') {
      if (t.v === 'true') return { k: 'lit', v: true };
      if (t.v === 'false') return { k: 'lit', v: false };
      return { k: 'id', name: t.v };
    }
    if (t.t === 'op' && t.v === '(') {
      const node = this.parseOr();
      this.expectOp(')');
      return node;
    }
    throw new ExprSyntaxError(t.t === 'eof' ? '表达式不完整' : `表达式里不该出现「${t.v}」`);
  }
}

export function parseExpression(src: string): ExprNode {
  if (!src.trim()) throw new ExprSyntaxError('条件为空');
  return new Parser(tokenize(src)).parse();
}

export function collectIdentifiers(node: ExprNode, out: Set<string> = new Set()): Set<string> {
  if (node.k === 'id') out.add(node.name);
  else if (node.k === 'un') collectIdentifiers(node.a, out);
  else if (node.k === 'bin') {
    collectIdentifiers(node.a, out);
    collectIdentifiers(node.b, out);
  }
  return out;
}

function truthy(v: VarValue): boolean {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0 && !Number.isNaN(v);
  return v.length > 0;
}

function num(v: VarValue): number {
  if (typeof v === 'number') return v;
  if (typeof v === 'string') return Number(v) || 0;
  return v ? 1 : 0;
}

function eq(a: VarValue, b: VarValue): boolean {
  if (typeof a === typeof b) return a === b;
  return String(a) === String(b);
}

export function evaluate(node: ExprNode, scope: Record<string, VarValue>): VarValue {
  switch (node.k) {
    case 'lit':
      return node.v;
    case 'id':
      return scope[node.name] ?? 0;
    case 'un': {
      const a = evaluate(node.a, scope);
      return node.op === '!' ? !truthy(a) : -num(a);
    }
    case 'bin': {
      if (node.op === '&&') return truthy(evaluate(node.a, scope)) ? truthy(evaluate(node.b, scope)) : false;
      if (node.op === '||') return truthy(evaluate(node.a, scope)) ? true : truthy(evaluate(node.b, scope));
      const a = evaluate(node.a, scope);
      const b = evaluate(node.b, scope);
      switch (node.op) {
        case '==':
          return eq(a, b);
        case '!=':
          return !eq(a, b);
        case '>':
          return num(a) > num(b);
        case '>=':
          return num(a) >= num(b);
        case '<':
          return num(a) < num(b);
        case '<=':
          return num(a) <= num(b);
        case '+':
          return typeof a === 'string' || typeof b === 'string' ? String(a) + String(b) : num(a) + num(b);
        case '-':
          return num(a) - num(b);
        case '*':
          return num(a) * num(b);
        case '/':
          return num(b) === 0 ? 0 : num(a) / num(b);
        default:
          throw new ExprSyntaxError(`不支持的运算符「${node.op}」`);
      }
    }
  }
}

export function evalCondition(input: string | ExprNode, scope: Record<string, VarValue>): boolean {
  const node = typeof input === 'string' ? parseExpression(input) : input;
  return truthy(evaluate(node, scope));
}

/** 把文本里的 {player}、{变量名} 替换为当前值；未知占位符保持原样。 */
export function interpolate(text: string, scope: Record<string, VarValue>, player?: string): string {
  return text.replace(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (m, key: string) => {
    let v: VarValue | undefined;
    if (key === 'player' && player !== undefined) v = player;
    else v = scope[key];
    if (v === undefined) return m;
    return String(v);
  });
}

import { PySyntaxError, Token, tokenize } from './lexer';

export interface ParamDef {
  name: string;
  defaultExpr?: Expr;
  kind: 'normal' | 'vararg' | 'kwarg';
}

export type AssignTarget =
  | { kind: 'var'; name: string; line: number }
  | { kind: 'subscript'; object: Expr; index: Expr; line: number }
  | { kind: 'tuple'; elements: AssignTarget[]; line: number };

export type Stmt =
  | { kind: 'def'; name: string; params: ParamDef[]; body: Stmt[]; line: number }
  | { kind: 'return'; value?: Expr; line: number }
  | { kind: 'assign'; target: AssignTarget; value: Expr; line: number }
  | { kind: 'augassign'; target: AssignTarget; op: string; value: Expr; line: number }
  | {
      kind: 'if';
      branches: { test: Expr; body: Stmt[] }[];
      elseBody?: Stmt[];
      line: number;
    }
  | { kind: 'for'; target: AssignTarget; iter: Expr; body: Stmt[]; line: number }
  | { kind: 'while'; test: Expr; body: Stmt[]; line: number }
  | { kind: 'global'; names: string[]; line: number }
  | { kind: 'break'; line: number }
  | { kind: 'continue'; line: number }
  | { kind: 'pass'; line: number }
  | { kind: 'expr'; expr: Expr; line: number };

export interface CallArg {
  name?: string;
  star?: '*' | '**';
  value: Expr;
}

export interface FStringPart {
  kind: 'text' | 'expr';
  text?: string;
  expr?: Expr;
}

export type Expr =
  | { kind: 'number'; value: number; isFloat: boolean; line: number }
  | { kind: 'string'; value: string; line: number }
  | { kind: 'fstring'; parts: FStringPart[]; line: number }
  | { kind: 'bool'; value: boolean; line: number }
  | { kind: 'none'; line: number }
  | { kind: 'ident'; name: string; line: number }
  | { kind: 'list'; elements: Expr[]; line: number }
  | {
      kind: 'listcomp';
      elt: Expr;
      target: AssignTarget;
      iter: Expr;
      cond?: Expr;
      line: number;
    }
  | { kind: 'tuple'; elements: Expr[]; line: number }
  | { kind: 'dict'; entries: { key: Expr; value: Expr }[]; line: number }
  | { kind: 'unary'; op: string; operand: Expr; line: number }
  | { kind: 'binop'; op: string; left: Expr; right: Expr; line: number }
  | { kind: 'boolop'; op: 'and' | 'or'; values: Expr[]; line: number }
  | { kind: 'compare'; left: Expr; ops: string[]; comparators: Expr[]; line: number }
  | { kind: 'ifexpr'; test: Expr; body: Expr; orelse: Expr; line: number }
  | { kind: 'lambda'; params: ParamDef[]; body: Expr; line: number }
  | { kind: 'call'; callee: Expr; args: CallArg[]; line: number }
  | { kind: 'attr'; object: Expr; attr: string; line: number }
  | { kind: 'subscript'; object: Expr; index: Expr; line: number }
  | { kind: 'slice'; object: Expr; lower?: Expr; upper?: Expr; step?: Expr; line: number };

export function parseProgram(source: string): Stmt[] {
  const tokens = tokenize(source);
  const parser = new Parser(tokens);
  return parser.parseModule();
}

class Parser {
  private tokens: Token[];
  private pos = 0;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private peek(offset = 0): Token {
    return this.tokens[Math.min(this.pos + offset, this.tokens.length - 1)];
  }

  private advance(): Token {
    const tok = this.peek();
    if (tok.type !== 'EOF') this.pos++;
    return tok;
  }

  private match(type: Token['type'], value?: string): boolean {
    const tok = this.peek();
    if (tok.type !== type) return false;
    if (value !== undefined && tok.value !== value) return false;
    this.advance();
    return true;
  }

  private expect(type: Token['type'], value?: string, tip?: string): Token {
    const tok = this.peek();
    if (tok.type !== type || (value !== undefined && tok.value !== value)) {
      throw new PySyntaxError(
        `SyntaxError: expected ${value || type}, got '${tok.value || tok.type}'`,
        tok.line,
        tip ||
          `문법 오류가 발생했어요. '${value || type}' 기호나 콜론(:), 괄호 짝이 맞는지 확인해 보세요.`
      );
    }
    return this.advance();
  }

  private skipNewlines() {
    while (this.peek().type === 'NEWLINE') {
      this.advance();
    }
  }

  parseModule(): Stmt[] {
    const stmts: Stmt[] = [];
    this.skipNewlines();
    while (this.peek().type !== 'EOF') {
      stmts.push(this.parseStmt());
      this.skipNewlines();
    }
    return stmts;
  }

  private parseSuite(): Stmt[] {
    this.expect('COLON', ':', 'if, for, while, def 줄 끝에는 반드시 콜론(:)을 붙여야 해요.');
    this.expect('NEWLINE', undefined, '콜론(:) 다음 줄에는 들여쓰기한 코드가 와야 해요.');
    this.skipNewlines();
    this.expect(
      'INDENT',
      undefined,
      '콜론(:) 다음 줄은 스페이스 4칸(들여쓰기)으로 안쪽으로 넣어야 해요!'
    );
    const body: Stmt[] = [];
    while (this.peek().type !== 'DEDENT' && this.peek().type !== 'EOF') {
      this.skipNewlines();
      if (this.peek().type === 'DEDENT' || this.peek().type === 'EOF') break;
      body.push(this.parseStmt());
      this.skipNewlines();
    }
    this.match('DEDENT');
    return body;
  }

  private parseStmt(): Stmt {
    const tok = this.peek();
    if (tok.type === 'KEYWORD') {
      switch (tok.value) {
        case 'def':
          return this.parseDef();
        case 'return':
          return this.parseReturn();
        case 'if':
          return this.parseIf();
        case 'for':
          return this.parseFor();
        case 'while':
          return this.parseWhile();
        case 'global':
          return this.parseGlobal();
        case 'break':
          this.advance();
          this.consumeEndOfLine();
          return { kind: 'break', line: tok.line };
        case 'continue':
          this.advance();
          this.consumeEndOfLine();
          return { kind: 'continue', line: tok.line };
        case 'pass':
          this.advance();
          this.consumeEndOfLine();
          return { kind: 'pass', line: tok.line };
      }
    }
    return this.parseSimpleOrAssignStmt();
  }

  private consumeEndOfLine() {
    if (this.peek().type === 'NEWLINE') {
      this.advance();
    } else if (this.peek().type !== 'EOF' && this.peek().type !== 'DEDENT') {
      throw new PySyntaxError(
        `SyntaxError: unexpected token '${this.peek().value}' at end of line`,
        this.peek().line,
        '한 줄에 문장을 올바르게 작성했는지 확인해 보세요.'
      );
    }
  }

  private parseDef(): Stmt {
    const defTok = this.expect('KEYWORD', 'def');
    const nameTok = this.expect('IDENT', undefined, 'def 뒤에는 함수 이름을 적어야 해요.');
    this.expect('LPAREN', '(', '함수 이름 뒤에는 매개변수 괄호 ()가 필요해요.');
    const params = this.parseParamList('RPAREN');
    this.expect('RPAREN', ')');
    const body = this.parseSuite();
    return {
      kind: 'def',
      name: nameTok.value,
      params,
      body,
      line: defTok.line,
    };
  }

  private parseParamList(endToken: 'RPAREN' | 'COLON'): ParamDef[] {
    const params: ParamDef[] = [];
    let seenDefault = false;
    let seenVararg = false;
    while (this.peek().type !== endToken && this.peek().type !== 'EOF') {
      let kind: ParamDef['kind'] = 'normal';
      if (this.match('OP', '**')) {
        kind = 'kwarg';
      } else if (this.match('OP', '*')) {
        kind = 'vararg';
        seenVararg = true;
      }
      const pTok = this.expect('IDENT', undefined, '매개변수 이름이 올바르지 않아요.');
      let defaultExpr: Expr | undefined;
      if (kind === 'normal' && this.match('ASSIGN', '=')) {
        defaultExpr = this.parseExprNoTuple();
        if (!seenVararg) seenDefault = true;
      } else if (kind === 'normal' && !seenVararg && seenDefault) {
        throw new PySyntaxError(
          'SyntaxError: non-default argument follows default argument',
          pTok.line,
          '기본값이 있는 매개변수 뒤에 기본값이 없는 매개변수가 올 수 없어요! 기본값이 없는 매개변수를 앞으로 옮겨 주세요.'
        );
      }
      params.push({ name: pTok.value, defaultExpr, kind });
      if (!this.match('COMMA')) break;
    }
    return params;
  }

  private parseReturn(): Stmt {
    const retTok = this.expect('KEYWORD', 'return');
    if (
      this.peek().type === 'NEWLINE' ||
      this.peek().type === 'EOF' ||
      this.peek().type === 'DEDENT'
    ) {
      this.consumeEndOfLine();
      return { kind: 'return', line: retTok.line };
    }
    const value = this.parseTupleOrExpr();
    this.consumeEndOfLine();
    return { kind: 'return', value, line: retTok.line };
  }

  private parseIf(): Stmt {
    const ifTok = this.expect('KEYWORD', 'if');
    const branches: { test: Expr; body: Stmt[] }[] = [];
    const firstTest = this.parseExprNoTuple();
    const firstBody = this.parseSuite();
    branches.push({ test: firstTest, body: firstBody });

    while (this.peek().type === 'KEYWORD' && this.peek().value === 'elif') {
      this.advance();
      const test = this.parseExprNoTuple();
      const body = this.parseSuite();
      branches.push({ test, body });
    }

    let elseBody: Stmt[] | undefined;
    if (this.peek().type === 'KEYWORD' && this.peek().value === 'else') {
      this.advance();
      elseBody = this.parseSuite();
    }

    return { kind: 'if', branches, elseBody, line: ifTok.line };
  }

  private parseFor(): Stmt {
    const forTok = this.expect('KEYWORD', 'for');
    const targetExpr = this.parseTargetExprList();
    const target = this.exprToAssignTarget(targetExpr);
    this.expect('KEYWORD', 'in', 'for 반복문에는 "for 변수 in 순회할것:" 형태로 in이 필요해요.');
    const iter = this.parseTupleOrExpr();
    const body = this.parseSuite();
    return { kind: 'for', target, iter, body, line: forTok.line };
  }

  private parseWhile(): Stmt {
    const whileTok = this.expect('KEYWORD', 'while');
    const test = this.parseExprNoTuple();
    const body = this.parseSuite();
    return { kind: 'while', test, body, line: whileTok.line };
  }

  private parseGlobal(): Stmt {
    const tok = this.expect('KEYWORD', 'global');
    const names: string[] = [];
    names.push(this.expect('IDENT').value);
    while (this.match('COMMA')) {
      names.push(this.expect('IDENT').value);
    }
    this.consumeEndOfLine();
    return { kind: 'global', names, line: tok.line };
  }

  private parseSimpleOrAssignStmt(): Stmt {
    const startLine = this.peek().line;
    const lhs = this.parseTupleOrExpr();

    if (this.match('ASSIGN', '=')) {
      const target = this.exprToAssignTarget(lhs);
      const value = this.parseTupleOrExpr();
      this.consumeEndOfLine();
      return { kind: 'assign', target, value, line: startLine };
    }

    if (this.peek().type === 'AUGOP') {
      const opTok = this.advance();
      const target = this.exprToAssignTarget(lhs);
      if (target.kind === 'tuple') {
        throw new PySyntaxError(
          'SyntaxError: illegal expression for augmented assignment',
          opTok.line,
          '+= 같은 복합 대입 연산자는 변수 하나 또는 인덱스 하나에만 사용할 수 있어요.'
        );
      }
      const value = this.parseTupleOrExpr();
      this.consumeEndOfLine();
      return { kind: 'augassign', target, op: opTok.value, value, line: startLine };
    }

    this.consumeEndOfLine();
    return { kind: 'expr', expr: lhs, line: startLine };
  }

  private exprToAssignTarget(expr: Expr): AssignTarget {
    if (expr.kind === 'ident') {
      return { kind: 'var', name: expr.name, line: expr.line };
    }
    if (expr.kind === 'subscript') {
      return { kind: 'subscript', object: expr.object, index: expr.index, line: expr.line };
    }
    if (expr.kind === 'tuple' || expr.kind === 'list') {
      return {
        kind: 'tuple',
        elements: expr.elements.map((e) => this.exprToAssignTarget(e)),
        line: expr.line,
      };
    }
    throw new PySyntaxError(
      'SyntaxError: cannot assign to expression',
      expr.line,
      '= 왼쪽에는 값을 저장할 변수 이름이나 리스트/딕셔너리 인덱스(예: arr[0])만 올 수 있어요.'
    );
  }

  private parseTargetExprList(): Expr {
    const first = this.parsePostfix();
    if (!this.match('COMMA')) return first;
    const elements: Expr[] = [first];
    if (!(this.peek().type === 'KEYWORD' && this.peek().value === 'in')) {
      elements.push(this.parsePostfix());
      while (this.match('COMMA')) {
        if (this.peek().type === 'KEYWORD' && this.peek().value === 'in') break;
        elements.push(this.parsePostfix());
      }
    }
    return { kind: 'tuple', elements, line: first.line };
  }

  private parseTupleOrExpr(): Expr {
    const first = this.parseExprNoTuple();
    if (!this.match('COMMA')) return first;
    const elements: Expr[] = [first];
    while (
      this.peek().type !== 'NEWLINE' &&
      this.peek().type !== 'EOF' &&
      this.peek().type !== 'DEDENT' &&
      this.peek().type !== 'ASSIGN' &&
      this.peek().type !== 'COLON' &&
      this.peek().type !== 'RPAREN' &&
      this.peek().type !== 'RBRACK' &&
      this.peek().type !== 'RBRACE'
    ) {
      elements.push(this.parseExprNoTuple());
      if (!this.match('COMMA')) break;
    }
    return { kind: 'tuple', elements, line: first.line };
  }

  private parseExprNoTuple(): Expr {
    if (this.peek().type === 'KEYWORD' && this.peek().value === 'lambda') {
      return this.parseLambda();
    }
    const expr = this.parseOr();
    if (this.peek().type === 'KEYWORD' && this.peek().value === 'if') {
      const ifTok = this.advance();
      const test = this.parseOr();
      this.expect('KEYWORD', 'else', '조건 표현식에는 else가 필요해요 (예: a if 조건 else b).');
      const orelse = this.parseExprNoTuple();
      return { kind: 'ifexpr', test, body: expr, orelse, line: ifTok.line };
    }
    return expr;
  }

  private parseLambda(): Expr {
    const tok = this.expect('KEYWORD', 'lambda');
    const params = this.parseParamList('COLON');
    this.expect('COLON', ':');
    const body = this.parseExprNoTuple();
    return { kind: 'lambda', params, body, line: tok.line };
  }

  private parseOr(): Expr {
    const first = this.parseAnd();
    const values: Expr[] = [first];
    while (this.match('KEYWORD', 'or')) {
      values.push(this.parseAnd());
    }
    return values.length === 1
      ? first
      : { kind: 'boolop', op: 'or', values, line: first.line };
  }

  private parseAnd(): Expr {
    const first = this.parseNot();
    const values: Expr[] = [first];
    while (this.match('KEYWORD', 'and')) {
      values.push(this.parseNot());
    }
    return values.length === 1
      ? first
      : { kind: 'boolop', op: 'and', values, line: first.line };
  }

  private parseNot(): Expr {
    if (this.peek().type === 'KEYWORD' && this.peek().value === 'not') {
      const tok = this.advance();
      return { kind: 'unary', op: 'not', operand: this.parseNot(), line: tok.line };
    }
    return this.parseCompare();
  }

  private parseCompare(): Expr {
    const left = this.parseAddSub();
    const ops: string[] = [];
    const comparators: Expr[] = [];

    while (true) {
      const tok = this.peek();
      if (tok.type === 'OP' && ['==', '!=', '<', '<=', '>', '>='].includes(tok.value)) {
        this.advance();
        ops.push(tok.value);
        comparators.push(this.parseAddSub());
      } else if (tok.type === 'KEYWORD' && tok.value === 'in') {
        this.advance();
        ops.push('in');
        comparators.push(this.parseAddSub());
      } else if (
        tok.type === 'KEYWORD' &&
        tok.value === 'not' &&
        this.peek(1).type === 'KEYWORD' &&
        this.peek(1).value === 'in'
      ) {
        this.advance();
        this.advance();
        ops.push('not in');
        comparators.push(this.parseAddSub());
      } else if (tok.type === 'KEYWORD' && tok.value === 'is') {
        this.advance();
        if (this.match('KEYWORD', 'not')) {
          ops.push('is not');
        } else {
          ops.push('is');
        }
        comparators.push(this.parseAddSub());
      } else {
        break;
      }
    }

    if (ops.length === 0) return left;
    return { kind: 'compare', left, ops, comparators, line: left.line };
  }

  private parseAddSub(): Expr {
    let expr = this.parseMulDiv();
    while (this.peek().type === 'OP' && (this.peek().value === '+' || this.peek().value === '-')) {
      const op = this.advance().value;
      const right = this.parseMulDiv();
      expr = { kind: 'binop', op, left: expr, right, line: expr.line };
    }
    return expr;
  }

  private parseMulDiv(): Expr {
    let expr = this.parseUnary();
    while (
      this.peek().type === 'OP' &&
      ['*', '/', '//', '%'].includes(this.peek().value)
    ) {
      const op = this.advance().value;
      const right = this.parseUnary();
      expr = { kind: 'binop', op, left: expr, right, line: expr.line };
    }
    return expr;
  }

  private parseUnary(): Expr {
    const tok = this.peek();
    if (tok.type === 'OP' && (tok.value === '-' || tok.value === '+')) {
      this.advance();
      return { kind: 'unary', op: tok.value, operand: this.parseUnary(), line: tok.line };
    }
    return this.parsePower();
  }

  private parsePower(): Expr {
    const left = this.parsePostfix();
    if (this.match('OP', '**')) {
      const right = this.parseUnary();
      return { kind: 'binop', op: '**', left, right, line: left.line };
    }
    return left;
  }

  private parsePostfix(): Expr {
    let expr = this.parseAtom();
    while (true) {
      if (this.match('LPAREN')) {
        const args = this.parseCallArgs();
        this.expect('RPAREN', ')', '함수 호출의 닫는 괄호 ) 가 빠졌어요.');
        expr = { kind: 'call', callee: expr, args, line: expr.line };
      } else if (this.match('LBRACK')) {
        expr = this.parseSubscriptOrSlice(expr);
      } else if (this.match('DOT')) {
        const attrTok = this.expect('IDENT', undefined, '점(.) 뒤에 메서드나 속성 이름이 와야 해요.');
        expr = { kind: 'attr', object: expr, attr: attrTok.value, line: expr.line };
      } else {
        break;
      }
    }
    return expr;
  }

  private parseCallArgs(): CallArg[] {
    const args: CallArg[] = [];
    while (this.peek().type !== 'RPAREN' && this.peek().type !== 'EOF') {
      if (this.match('OP', '**')) {
        args.push({ star: '**', value: this.parseExprNoTuple() });
      } else if (this.match('OP', '*')) {
        args.push({ star: '*', value: this.parseExprNoTuple() });
      } else if (this.peek().type === 'IDENT' && this.peek(1).type === 'ASSIGN') {
        const nameTok = this.advance();
        this.advance(); // '='
        args.push({ name: nameTok.value, value: this.parseExprNoTuple() });
      } else {
        args.push({ value: this.parseExprNoTuple() });
      }
      if (!this.match('COMMA')) break;
    }
    return args;
  }

  private parseSubscriptOrSlice(obj: Expr): Expr {
    let lower: Expr | undefined;
    if (this.peek().type !== 'COLON') {
      lower = this.parseTupleOrExpr();
    }
    if (!this.match('COLON')) {
      this.expect('RBRACK', ']', '인덱스의 닫는 대괄호 ] 가 빠졌어요.');
      if (!lower) {
        throw new PySyntaxError(
          'SyntaxError: invalid subscript',
          obj.line,
          '대괄호 [] 안에 인덱스 번호나 키를 적어 주세요.'
        );
      }
      return { kind: 'subscript', object: obj, index: lower, line: obj.line };
    }

    let upper: Expr | undefined;
    if (this.peek().type !== 'COLON' && this.peek().type !== 'RBRACK') {
      upper = this.parseExprNoTuple();
    }
    let step: Expr | undefined;
    if (this.match('COLON')) {
      if (this.peek().type !== 'RBRACK') {
        step = this.parseExprNoTuple();
      }
    }
    this.expect('RBRACK', ']', '슬라이싱의 닫는 대괄호 ] 가 빠졌어요.');
    return { kind: 'slice', object: obj, lower, upper, step, line: obj.line };
  }

  private parseAtom(): Expr {
    const tok = this.peek();

    if (tok.type === 'NUMBER') {
      this.advance();
      const isFloat = tok.value.includes('.');
      return {
        kind: 'number',
        value: Number(tok.value),
        isFloat,
        line: tok.line,
      };
    }

    if (tok.type === 'STRING') {
      this.advance();
      return { kind: 'string', value: tok.value, line: tok.line };
    }

    if (tok.type === 'FSTRING') {
      this.advance();
      return {
        kind: 'fstring',
        parts: this.parseFStringParts(tok.value, tok.line),
        line: tok.line,
      };
    }

    if (tok.type === 'KEYWORD') {
      if (tok.value === 'True') {
        this.advance();
        return { kind: 'bool', value: true, line: tok.line };
      }
      if (tok.value === 'False') {
        this.advance();
        return { kind: 'bool', value: false, line: tok.line };
      }
      if (tok.value === 'None') {
        this.advance();
        return { kind: 'none', line: tok.line };
      }
    }

    if (tok.type === 'IDENT') {
      this.advance();
      return { kind: 'ident', name: tok.value, line: tok.line };
    }

    // Parenthesized expression or tuple
    if (this.match('LPAREN')) {
      if (this.match('RPAREN')) {
        return { kind: 'tuple', elements: [], line: tok.line };
      }
      const first = this.parseExprNoTuple();
      if (this.match('COMMA')) {
        const elements: Expr[] = [first];
        while (this.peek().type !== 'RPAREN' && this.peek().type !== 'EOF') {
          elements.push(this.parseExprNoTuple());
          if (!this.match('COMMA')) break;
        }
        this.expect('RPAREN', ')');
        return { kind: 'tuple', elements, line: tok.line };
      }
      this.expect('RPAREN', ')');
      return first;
    }

    // List literal or list comprehension
    if (this.match('LBRACK')) {
      if (this.match('RBRACK')) {
        return { kind: 'list', elements: [], line: tok.line };
      }
      const first = this.parseExprNoTuple();
      if (this.peek().type === 'KEYWORD' && this.peek().value === 'for') {
        this.advance();
        const targetExpr = this.parseTargetExprList();
        const target = this.exprToAssignTarget(targetExpr);
        this.expect('KEYWORD', 'in');
        const iter = this.parseOr();
        let cond: Expr | undefined;
        if (this.match('KEYWORD', 'if')) {
          cond = this.parseExprNoTuple();
        }
        this.expect('RBRACK', ']');
        return { kind: 'listcomp', elt: first, target, iter, cond, line: tok.line };
      }
      const elements: Expr[] = [first];
      while (this.match('COMMA')) {
        if (this.peek().type === 'RBRACK') break;
        elements.push(this.parseExprNoTuple());
      }
      this.expect('RBRACK', ']', '리스트의 닫는 대괄호 ] 가 빠졌어요.');
      return { kind: 'list', elements, line: tok.line };
    }

    // Dict literal
    if (this.match('LBRACE')) {
      const entries: { key: Expr; value: Expr }[] = [];
      while (this.peek().type !== 'RBRACE' && this.peek().type !== 'EOF') {
        const key = this.parseExprNoTuple();
        this.expect('COLON', ':', '딕셔너리는 {"키": 값} 처럼 키와 값 사이에 콜론(:)이 필요해요.');
        const value = this.parseExprNoTuple();
        entries.push({ key, value });
        if (!this.match('COMMA')) break;
      }
      this.expect('RBRACE', '}', '딕셔너리의 닫는 중괄호 } 가 빠졌어요.');
      return { kind: 'dict', entries, line: tok.line };
    }

    throw new PySyntaxError(
      `SyntaxError: unexpected token '${tok.value || tok.type}'`,
      tok.line,
      `'${tok.value || tok.type}' 부분의 문법을 확인해 주세요. 괄호나 따옴표, 콜론(:)이 빠지지 않았는지 살펴보세요.`
    );
  }

  private parseFStringParts(raw: string, line: number): FStringPart[] {
    const parts: FStringPart[] = [];
    let i = 0;
    let textBuf = '';

    while (i < raw.length) {
      if (raw[i] === '{') {
        if (raw[i + 1] === '{') {
          textBuf += '{';
          i += 2;
          continue;
        }
        if (textBuf) {
          parts.push({ kind: 'text', text: textBuf });
          textBuf = '';
        }
        let depth = 1;
        let j = i + 1;
        let inQuote: string | null = null;
        while (j < raw.length && depth > 0) {
          const c = raw[j];
          if (inQuote) {
            if (c === '\\') {
              j += 2;
              continue;
            }
            if (c === inQuote) inQuote = null;
          } else {
            if (c === '"' || c === "'") inQuote = c;
            else if (c === '{') depth++;
            else if (c === '}') depth--;
          }
          j++;
        }
        if (depth !== 0) {
          throw new PySyntaxError(
            'SyntaxError: f-string expecting "}"',
            line,
            'f-문자열 안의 중괄호 { } 짝이 맞지 않아요.'
          );
        }
        const inner = raw.slice(i + 1, j - 1).trim();
        if (!inner) {
          throw new PySyntaxError(
            'SyntaxError: f-string empty expression not allowed',
            line,
            'f-문자열의 {} 안에는 출력할 변수나 식을 넣어야 해요.'
          );
        }
        const innerTokens = tokenize(inner);
        const innerParser = new Parser(innerTokens);
        const expr = innerParser.parseExprNoTuple();
        parts.push({ kind: 'expr', expr });
        i = j;
      } else if (raw[i] === '}' && raw[i + 1] === '}') {
        textBuf += '}';
        i += 2;
      } else {
        textBuf += raw[i];
        i++;
      }
    }

    if (textBuf) {
      parts.push({ kind: 'text', text: textBuf });
    }
    return parts;
  }
}

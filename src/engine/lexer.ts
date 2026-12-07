export type TokenType =
  | 'NUMBER'
  | 'STRING'
  | 'FSTRING'
  | 'IDENT'
  | 'KEYWORD'
  | 'OP'
  | 'AUGOP'
  | 'LPAREN'
  | 'RPAREN'
  | 'LBRACK'
  | 'RBRACK'
  | 'LBRACE'
  | 'RBRACE'
  | 'COMMA'
  | 'COLON'
  | 'DOT'
  | 'ASSIGN'
  | 'NEWLINE'
  | 'INDENT'
  | 'DEDENT'
  | 'EOF';

export interface Token {
  type: TokenType;
  value: string;
  line: number;
  col: number;
}

const KEYWORDS = new Set([
  'def',
  'return',
  'if',
  'elif',
  'else',
  'for',
  'in',
  'while',
  'break',
  'continue',
  'pass',
  'and',
  'or',
  'not',
  'is',
  'True',
  'False',
  'None',
  'global',
  'lambda',
]);

const TWO_CHAR_OPS = new Set([
  '==',
  '!=',
  '<=',
  '>=',
  '//',
  '**',
]);

const AUG_OPS = new Set([
  '+=',
  '-=',
  '*=',
  '/=',
  '//=',
  '%=',
  '**=',
]);

export class PySyntaxError extends Error {
  line: number;
  beginnerTip: string;

  constructor(message: string, line: number, beginnerTip: string) {
    super(message);
    this.name = 'SyntaxError';
    this.line = line;
    this.beginnerTip = beginnerTip;
  }
}

export function tokenize(source: string): Token[] {
  const normalized = source.replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  const tokens: Token[] = [];
  const indentStack: number[] = [0];
  let parenDepth = 0;

  let i = 0;
  let lineNum = 1;
  let atLineStart = true;

  const src = normalized;
  const len = src.length;

  const isIdentStart = (ch: string) => /[A-Za-z_가-힣]/.test(ch);
  const isIdentPart = (ch: string) => /[A-Za-z0-9_가-힣]/.test(ch);

  while (i < len) {
    if (atLineStart) {
      let spaces = 0;
      let j = i;
      while (j < len && (src[j] === ' ' || src[j] === '\t')) {
        spaces += src[j] === '\t' ? 4 : 1;
        j++;
      }

      // Skip blank lines or comment-only lines
      if (j >= len || src[j] === '\n' || src[j] === '#') {
        while (j < len && src[j] !== '\n') j++;
        if (j < len && src[j] === '\n') {
          j++;
          lineNum++;
        }
        i = j;
        atLineStart = true;
        continue;
      }

      if (parenDepth === 0) {
        const currentIndent = indentStack[indentStack.length - 1];
        if (spaces > currentIndent) {
          indentStack.push(spaces);
          tokens.push({ type: 'INDENT', value: '', line: lineNum, col: 1 });
        } else if (spaces < currentIndent) {
          while (indentStack.length > 1 && spaces < indentStack[indentStack.length - 1]) {
            indentStack.pop();
            tokens.push({ type: 'DEDENT', value: '', line: lineNum, col: 1 });
          }
          if (spaces !== indentStack[indentStack.length - 1]) {
            throw new PySyntaxError(
              'IndentationError: unindent does not match any outer indentation level',
              lineNum,
              '들여쓰기 칸 수가 위 줄과 맞지 않아요. 보통 스페이스 4칸(또는 2칸)으로 일정하게 맞춰 주세요.'
            );
          }
        }
      }

      i = j;
      atLineStart = false;
      continue;
    }

    const ch = src[i];

    // Spaces inside line
    if (ch === ' ' || ch === '\t') {
      i++;
      continue;
    }

    // Comments
    if (ch === '#') {
      while (i < len && src[i] !== '\n') i++;
      continue;
    }

    // Newline
    if (ch === '\n') {
      if (parenDepth === 0) {
        const prev = tokens[tokens.length - 1];
        if (prev && prev.type !== 'NEWLINE' && prev.type !== 'INDENT' && prev.type !== 'DEDENT') {
          tokens.push({ type: 'NEWLINE', value: '\n', line: lineNum, col: 1 });
        }
      }
      i++;
      lineNum++;
      atLineStart = true;
      continue;
    }

    // f-string or regular string
    if ((ch === 'f' || ch === 'F') && i + 1 < len && (src[i + 1] === '"' || src[i + 1] === "'")) {
      const { value, nextIndex, nextLine } = readString(src, i + 1, lineNum);
      tokens.push({ type: 'FSTRING', value, line: lineNum, col: i });
      i = nextIndex;
      lineNum = nextLine;
      continue;
    }

    if (ch === '"' || ch === "'") {
      const { value, nextIndex, nextLine } = readString(src, i, lineNum);
      tokens.push({ type: 'STRING', value, line: lineNum, col: i });
      i = nextIndex;
      lineNum = nextLine;
      continue;
    }

    // Numbers
    if (/[0-9]/.test(ch) || (ch === '.' && i + 1 < len && /[0-9]/.test(src[i + 1]))) {
      let end = i;
      let hasDot = false;
      while (end < len) {
        if (src[end] === '.' && !hasDot) {
          hasDot = true;
          end++;
        } else if (/[0-9_]/.test(src[end])) {
          end++;
        } else {
          break;
        }
      }
      const raw = src.slice(i, end).replace(/_/g, '');
      tokens.push({ type: 'NUMBER', value: raw, line: lineNum, col: i });
      i = end;
      continue;
    }

    // Identifiers and keywords
    if (isIdentStart(ch)) {
      let end = i + 1;
      while (end < len && isIdentPart(src[end])) end++;
      const word = src.slice(i, end);
      tokens.push({
        type: KEYWORDS.has(word) ? 'KEYWORD' : 'IDENT',
        value: word,
        line: lineNum,
        col: i,
      });
      i = end;
      continue;
    }

    // Three-char augmented ops (//=, **=)
    const three = src.slice(i, i + 3);
    if (AUG_OPS.has(three)) {
      tokens.push({ type: 'AUGOP', value: three, line: lineNum, col: i });
      i += 3;
      continue;
    }

    // Two-char augmented ops or operators
    const two = src.slice(i, i + 2);
    if (AUG_OPS.has(two)) {
      tokens.push({ type: 'AUGOP', value: two, line: lineNum, col: i });
      i += 2;
      continue;
    }
    if (TWO_CHAR_OPS.has(two)) {
      tokens.push({ type: 'OP', value: two, line: lineNum, col: i });
      i += 2;
      continue;
    }

    // Single-char delimiters and operators
    switch (ch) {
      case '(':
        parenDepth++;
        tokens.push({ type: 'LPAREN', value: ch, line: lineNum, col: i });
        i++;
        break;
      case ')':
        parenDepth = Math.max(0, parenDepth - 1);
        tokens.push({ type: 'RPAREN', value: ch, line: lineNum, col: i });
        i++;
        break;
      case '[':
        parenDepth++;
        tokens.push({ type: 'LBRACK', value: ch, line: lineNum, col: i });
        i++;
        break;
      case ']':
        parenDepth = Math.max(0, parenDepth - 1);
        tokens.push({ type: 'RBRACK', value: ch, line: lineNum, col: i });
        i++;
        break;
      case '{':
        parenDepth++;
        tokens.push({ type: 'LBRACE', value: ch, line: lineNum, col: i });
        i++;
        break;
      case '}':
        parenDepth = Math.max(0, parenDepth - 1);
        tokens.push({ type: 'RBRACE', value: ch, line: lineNum, col: i });
        i++;
        break;
      case ',':
        tokens.push({ type: 'COMMA', value: ch, line: lineNum, col: i });
        i++;
        break;
      case ':':
        tokens.push({ type: 'COLON', value: ch, line: lineNum, col: i });
        i++;
        break;
      case '.':
        tokens.push({ type: 'DOT', value: ch, line: lineNum, col: i });
        i++;
        break;
      case '=':
        tokens.push({ type: 'ASSIGN', value: ch, line: lineNum, col: i });
        i++;
        break;
      case '+':
      case '-':
      case '*':
      case '/':
      case '%':
      case '<':
      case '>':
        tokens.push({ type: 'OP', value: ch, line: lineNum, col: i });
        i++;
        break;
      default:
        throw new PySyntaxError(
          `SyntaxError: invalid character '${ch}'`,
          lineNum,
          `코드에 잘못된 기호('${ch}')가 들어갔어요. 따옴표나 괄호, 한글 입력 상태를 확인해 보세요.`
        );
    }
  }

  // Trailing newline if needed
  const last = tokens[tokens.length - 1];
  if (last && last.type !== 'NEWLINE' && last.type !== 'DEDENT') {
    tokens.push({ type: 'NEWLINE', value: '\n', line: lines.length, col: 1 });
  }

  while (indentStack.length > 1) {
    indentStack.pop();
    tokens.push({ type: 'DEDENT', value: '', line: lines.length, col: 1 });
  }

  tokens.push({ type: 'EOF', value: '', line: lines.length, col: 1 });
  return tokens;
}

function readString(
  src: string,
  startIdx: number,
  startLine: number
): { value: string; nextIndex: number; nextLine: number } {
  const quote = src[startIdx];
  const isTriple = src.slice(startIdx, startIdx + 3) === quote.repeat(3);
  let i = startIdx + (isTriple ? 3 : 1);
  let line = startLine;
  let out = '';

  while (i < src.length) {
    if (isTriple) {
      if (src.slice(i, i + 3) === quote.repeat(3)) {
        return { value: out, nextIndex: i + 3, nextLine: line };
      }
    } else {
      if (src[i] === quote) {
        return { value: out, nextIndex: i + 1, nextLine: line };
      }
      if (src[i] === '\n') {
        throw new PySyntaxError(
          'SyntaxError: unterminated string literal',
          startLine,
          '문자열을 시작할 때 쓴 따옴표가 닫히지 않았어요. 줄 끝에 닫는 따옴표가 있는지 확인해 보세요.'
        );
      }
    }

    if (src[i] === '\\' && i + 1 < src.length) {
      const next = src[i + 1];
      switch (next) {
        case 'n':
          out += '\n';
          break;
        case 't':
          out += '\t';
          break;
        case '\\':
          out += '\\';
          break;
        case "'":
          out += "'";
          break;
        case '"':
          out += '"';
          break;
        default:
          out += '\\' + next;
      }
      i += 2;
      continue;
    }

    if (src[i] === '\n') line++;
    out += src[i];
    i++;
  }

  throw new PySyntaxError(
    'SyntaxError: unterminated string literal',
    startLine,
    '문자열의 닫는 따옴표를 잊어버렸어요!'
  );
}

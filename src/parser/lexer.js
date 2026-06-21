const TokenTypes = {
  KEYWORD: 'KEYWORD',
  IDENTIFIER: 'IDENTIFIER',
  STRING: 'STRING',
  NUMBER: 'NUMBER',
  COLON: 'COLON',
  HYPHEN: 'HYPHEN',
  DOT: 'DOT',
  SLASH: 'SLASH',
  QUESTION: 'QUESTION',
  EQUALS: 'EQUALS',
  AMPERSAND: 'AMPERSAND',
  LBRACE: 'LBRACE',
  RBRACE: 'RBRACE',
  LPAREN: 'LPAREN',
  RPAREN: 'RPAREN',
  COMMA: 'COMMA',
  NEWLINE: 'NEWLINE',
  INDENT: 'INDENT',
  DEDENT: 'DEDENT',
  EOF: 'EOF',
  CHINESE_COMMA: 'CHINESE_COMMA',
  CHINESE_PERIOD: 'CHINESE_PERIOD',
  CHINESE_COLON: 'CHINESE_COLON'
};

const KEYWORDS = [
  '接口', '动作', '结束', '描述', '方法', '路径', '接口路径', '基础地址',
  '输入', '输出', '步骤', '调用', '返回', '若', '为', '则', '否则',
  '必填', '可选', '失败时', '结果映射', '将', '映射为', '发送', '存在'
];

const KEYWORDS_MAX_LEN = Math.max(...KEYWORDS.map(k => k.length));

class Lexer {
  constructor(input) {
    this.input = input;
    this.pos = 0;
    this.line = 1;
    this.col = 1;
    this.tokens = [];
    this.indentStack = [0];
  }

  tokenize() {
    while (this.pos < this.input.length) {
      this.skipWhitespace();
      if (this.pos >= this.input.length) break;

      const char = this.input[this.pos];

      if (char === '\r') {
        this.pos++;
        continue;
      }

      if (char === '\n') {
        this.handleNewline();
        continue;
      }

      if (char === '#') {
        this.skipComment();
        continue;
      }

      if (this.isChinesePunctuation(char)) {
        this.readChinesePunctuation(char);
        continue;
      }

      if (this.isChinese(char) || /[a-zA-Z_]/.test(char)) {
        this.readWord();
        continue;
      }

      if (char === '"' || char === "'") {
        this.readString(char);
        continue;
      }

      if (/[0-9]/.test(char)) {
        this.readNumber();
        continue;
      }

      this.readSymbol();
    }

    while (this.indentStack.length > 1) {
      this.tokens.push({ type: TokenTypes.DEDENT, line: this.line, col: this.col });
      this.indentStack.pop();
    }

    this.tokens.push({ type: TokenTypes.EOF, line: this.line, col: this.col });
    return this.tokens;
  }

  skipWhitespace() {
    while (this.pos < this.input.length && this.input[this.pos] === ' ' && !this.atLineStart()) {
      this.pos++;
      this.col++;
    }
  }

  atLineStart() {
    let p = this.pos - 1;
    while (p >= 0 && this.input[p] === ' ') p--;
    return p < 0 || this.input[p] === '\n';
  }

  handleNewline() {
    this.tokens.push({ type: TokenTypes.NEWLINE, line: this.line, col: this.col });
    this.pos++;
    this.line++;
    this.col = 1;

    let indent = 0;
    let foundNonEmptyLine = false;

    while (!foundNonEmptyLine && this.pos < this.input.length) {
      indent = 0;
      while (this.pos < this.input.length && this.input[this.pos] === ' ') {
        this.pos++;
        this.col++;
        indent++;
      }

      if (this.pos < this.input.length && this.input[this.pos] === '\r') {
        this.pos++;
      }
      if (this.pos < this.input.length && this.input[this.pos] === '\n') {
        this.tokens.push({ type: TokenTypes.NEWLINE, line: this.line, col: this.col });
        this.pos++;
        this.line++;
        this.col = 1;
      } else {
        foundNonEmptyLine = true;
      }
    }

    if (!foundNonEmptyLine) {
      return;
    }

    const currentIndent = this.indentStack[this.indentStack.length - 1];
    if (indent > currentIndent) {
      this.indentStack.push(indent);
      this.tokens.push({ type: TokenTypes.INDENT, line: this.line, col: this.col, value: indent });
    } else if (indent < currentIndent) {
      while (this.indentStack.length > 1 && this.indentStack[this.indentStack.length - 1] > indent) {
        this.tokens.push({ type: TokenTypes.DEDENT, line: this.line, col: this.col });
        this.indentStack.pop();
      }
    }
  }

  skipComment() {
    while (this.pos < this.input.length && this.input[this.pos] !== '\n') {
      this.pos++;
    }
  }

  isChinese(char) {
    const code = char.charCodeAt(0);
    return code >= 0x4e00 && code <= 0x9fff;
  }

  isChinesePunctuation(char) {
    const punctuation = ['，', '。', '：', '；', '！', '？', '、', '（', '）', '【', '】', '「', '」', '『', '』', '《', '》', '…', '—', '～'];
    return punctuation.includes(char);
  }

  readChinesePunctuation(char) {
    const startCol = this.col;
    this.pos++;
    this.col++;

    let type;
    switch (char) {
      case '，': type = TokenTypes.CHINESE_COMMA; break;
      case '。': type = TokenTypes.CHINESE_PERIOD; break;
      case '：': type = TokenTypes.CHINESE_COLON; break;
      default: type = TokenTypes.IDENTIFIER;
    }
    this.tokens.push({ type, value: char, line: this.line, col: startCol });
  }

  readWord() {
    const start = this.pos;
    const startCol = this.col;

    while (this.pos < this.input.length && (this.isChinese(this.input[this.pos]) || /[a-zA-Z0-9_]/.test(this.input[this.pos]))) {
      this.pos++;
      this.col++;
    }

    const fullWord = this.input.slice(start, this.pos);

    if (KEYWORDS.includes(fullWord)) {
      this.tokens.push({ type: TokenTypes.KEYWORD, value: fullWord, line: this.line, col: startCol });
      return;
    }

    for (let len = Math.min(KEYWORDS_MAX_LEN, fullWord.length); len >= 1; len--) {
      const prefix = fullWord.slice(0, len);
      if (KEYWORDS.includes(prefix)) {
        this.tokens.push({ type: TokenTypes.KEYWORD, value: prefix, line: this.line, col: startCol });
        const remaining = fullWord.slice(len);
        if (remaining) {
          this.tokens.push({ type: TokenTypes.IDENTIFIER, value: remaining, line: this.line, col: startCol + len });
        }
        return;
      }
    }

    this.tokens.push({ type: TokenTypes.IDENTIFIER, value: fullWord, line: this.line, col: startCol });
  }

  readString(quote) {
    const startCol = this.col;
    this.pos++;
    this.col++;
    let value = '';
    while (this.pos < this.input.length && this.input[this.pos] !== quote) {
      if (this.input[this.pos] === '\\') {
        this.pos++;
        this.col++;
      }
      value += this.input[this.pos];
      this.pos++;
      this.col++;
    }
    this.pos++;
    this.col++;
    this.tokens.push({ type: TokenTypes.STRING, value, line: this.line, col: startCol });
  }

  readNumber() {
    const start = this.pos;
    const startCol = this.col;
    let hasDot = false;

    while (this.pos < this.input.length) {
      const char = this.input[this.pos];
      if (/[0-9]/.test(char)) {
        this.pos++;
        this.col++;
      } else if (char === '.' && !hasDot) {
        if (this.pos + 1 < this.input.length && /[0-9]/.test(this.input[this.pos + 1])) {
          hasDot = true;
          this.pos++;
          this.col++;
        } else {
          break;
        }
      } else {
        break;
      }
    }

    const value = parseFloat(this.input.slice(start, this.pos));
    this.tokens.push({ type: TokenTypes.NUMBER, value, line: this.line, col: startCol });
  }

  readSymbol() {
    const char = this.input[this.pos];
    const startCol = this.col;
    this.pos++;
    this.col++;

    let type;
    switch (char) {
      case ':': type = TokenTypes.COLON; break;
      case '-': type = TokenTypes.HYPHEN; break;
      case '.': type = TokenTypes.DOT; break;
      case '/': type = TokenTypes.SLASH; break;
      case '?': type = TokenTypes.QUESTION; break;
      case '=': type = TokenTypes.EQUALS; break;
      case '&': type = TokenTypes.AMPERSAND; break;
      case '{': type = TokenTypes.LBRACE; break;
      case '}': type = TokenTypes.RBRACE; break;
      case '(': type = TokenTypes.LPAREN; break;
      case ')': type = TokenTypes.RPAREN; break;
      case ',': type = TokenTypes.COMMA; break;
      default:
        throw new Error(`Unexpected character '${char}' at line ${this.line}, col ${startCol}`);
    }
    this.tokens.push({ type, value: char, line: this.line, col: startCol });
  }
}

module.exports = { Lexer, TokenTypes };

const { TokenTypes } = require('./lexer');

const ASTNodeTypes = {
  SERVICE: 'Service',
  ACTION: 'Action',
  PROPERTY: 'Property',
  FIELD: 'Field',
  STEPS: 'Steps',
  STEP: 'Step',
  CALL: 'Call',
  CONDITION: 'Condition',
  RETURN: 'Return',
  MAPPING: 'Mapping',
  LITERAL: 'Literal',
  IDENTIFIER: 'Identifier',
  OBJECT: 'Object',
  ARRAY: 'Array',
  MEMBER_EXPRESSION: 'MemberExpression'
};

class Parser {
  constructor(tokens) {
    this.tokens = tokens;
    this.pos = 0;
  }

  parse() {
    this.skipNewlines();
    const service = this.parseService();
    this.expect(TokenTypes.EOF);
    return service;
  }

  parseService() {
    this.expectKeyword('接口');
    const name = this.expect(TokenTypes.IDENTIFIER).value;
    this.consumeNewline();
    this.expect(TokenTypes.INDENT);

    const properties = [];
    const actions = [];

    while (!this.checkKeyword('结束') && !this.check(TokenTypes.EOF)) {
      this.skipNewlines();
      if (this.check(TokenTypes.DEDENT)) {
        this.expect(TokenTypes.DEDENT);
        break;
      }
      if (this.checkKeyword('动作')) {
        actions.push(this.parseAction());
      } else if (this.checkPropertyKeyword()) {
        properties.push(this.parseProperty());
      } else {
        break;
      }
    }

    this.skipNewlines();
    if (this.check(TokenTypes.DEDENT)) {
      this.expect(TokenTypes.DEDENT);
    }
    this.skipNewlines();
    this.expectKeyword('结束');
    this.skipNewlinesAndDedent();

    return {
      type: ASTNodeTypes.SERVICE,
      name,
      properties,
      actions
    };
  }

  parseAction() {
    this.expectKeyword('动作');
    const name = this.expect(TokenTypes.IDENTIFIER).value;
    this.consumeNewline();
    this.expect(TokenTypes.INDENT);

    const properties = [];
    let input = null;
    let output = null;
    let steps = null;

    while (!this.checkKeyword('结束') && !this.check(TokenTypes.EOF)) {
      this.skipNewlines();
      if (this.check(TokenTypes.DEDENT)) {
        this.expect(TokenTypes.DEDENT);
        break;
      }
      if (this.checkKeyword('输入')) {
        input = this.parseFieldList('输入');
      } else if (this.checkKeyword('输出')) {
        output = this.parseFieldList('输出');
      } else if (this.checkKeyword('步骤')) {
        steps = this.parseSteps();
      } else if (this.checkPropertyKeyword()) {
        properties.push(this.parseProperty());
      } else {
        break;
      }
    }

    this.skipNewlines();
    if (this.check(TokenTypes.DEDENT)) {
      this.expect(TokenTypes.DEDENT);
    }
    this.skipNewlines();
    this.expectKeyword('结束');
    this.skipNewlinesAndDedent();

    return {
      type: ASTNodeTypes.ACTION,
      name,
      properties,
      input,
      output,
      steps
    };
  }

  parseProperty() {
    const keywordToken = this.current();
    const key = keywordToken.value;
    this.expect(TokenTypes.KEYWORD);
    this.expect(TokenTypes.COLON);
    const value = this.parseUntilNewline();
    this.consumeNewline();

    return {
      type: ASTNodeTypes.PROPERTY,
      key,
      value
    };
  }

  parseFieldList(blockType) {
    this.expectKeyword(blockType);
    this.expect(TokenTypes.COLON);
    this.consumeNewline();
    this.expect(TokenTypes.INDENT);

    const fields = [];
    while (this.check(TokenTypes.HYPHEN)) {
      fields.push(this.parseField());
    }

    this.skipNewlines();
    this.expect(TokenTypes.DEDENT);
    this.skipNewlines();

    return fields;
  }

  parseField(indentLevel = 0) {
    this.expect(TokenTypes.HYPHEN);
    const name = this.expect(TokenTypes.IDENTIFIER).value;
    this.expect(TokenTypes.COLON);
    const fieldType = this.expect(TokenTypes.IDENTIFIER).value;

    let required = false;
    let description = '';
    let nestedFields = null;

    if (this.checkKeyword('必填')) {
      this.expect(TokenTypes.KEYWORD);
      required = true;
    } else if (this.checkKeyword('可选')) {
      this.expect(TokenTypes.KEYWORD);
      required = false;
    }

    description = this.parseUntilNewline();
    this.consumeNewline();

    if (fieldType === 'object' && this.check(TokenTypes.INDENT)) {
      this.expect(TokenTypes.INDENT);
      nestedFields = [];
      while (this.check(TokenTypes.HYPHEN)) {
        nestedFields.push(this.parseField(indentLevel + 1));
      }
      this.expect(TokenTypes.DEDENT);
      this.skipNewlines();
    }

    return {
      type: ASTNodeTypes.FIELD,
      name,
      fieldType,
      required,
      description,
      fields: nestedFields
    };
  }

  parseSteps() {
    this.expectKeyword('步骤');
    this.expect(TokenTypes.COLON);
    this.consumeNewline();
    this.expect(TokenTypes.INDENT);

    const steps = [];
    while (this.check(TokenTypes.NUMBER)) {
      steps.push(this.parseStep());
    }

    this.expect(TokenTypes.DEDENT);
    this.skipNewlines();

    return {
      type: ASTNodeTypes.STEPS,
      steps
    };
  }

  parseStep() {
    const stepNumber = this.expect(TokenTypes.NUMBER).value;
    this.expect(TokenTypes.DOT);

    let description = '';
    while (!this.check(TokenTypes.COLON) && !this.check(TokenTypes.NEWLINE) && !this.check(TokenTypes.EOF)) {
      const token = this.current();
      if (token.type === TokenTypes.KEYWORD && ['调用', '返回'].includes(token.value)) {
        break;
      }
      description += token.value + ' ';
      this.advance();
    }
    description = description.trim();

    if (this.check(TokenTypes.COLON)) {
      this.expect(TokenTypes.COLON);
    }

    const body = [];

    if (this.checkKeyword('调用')) {
      body.push(this.parseCall());
    } else if (this.checkKeyword('返回')) {
      body.push(this.parseReturn());
    }

    this.consumeNewline();

    while (this.check(TokenTypes.INDENT) || this.isAtContinuationLine()) {
      if (this.check(TokenTypes.INDENT)) {
        this.expect(TokenTypes.INDENT);
      }

      if (this.checkKeyword('失败时')) {
        this.expect(TokenTypes.KEYWORD);
        this.expect(TokenTypes.COLON);
        const onFailure = [];
        if (this.checkKeyword('返回')) {
          onFailure.push(this.parseReturn());
        }
        body.push({ type: 'OnFailure', body: onFailure });
        this.consumeNewline();
      } else if (this.checkKeyword('若')) {
        body.push(this.parseCondition());
      } else if (this.checkKeyword('结果映射')) {
        body.push(this.parseMapping());
      } else {
        break;
      }

    }

    this.skipNewlines();

    if (this.check(TokenTypes.DEDENT)) {
      this.expect(TokenTypes.DEDENT);
      this.skipNewlines();
    }

    return {
      type: ASTNodeTypes.STEP,
      stepNumber,
      description,
      body
    };
  }

  isAtContinuationLine() {
    const token = this.current();
    if (token.type !== TokenTypes.KEYWORD) return false;
    return ['失败时', '若', '结果映射'].includes(token.value);
  }

  parseCall() {
    this.expectKeyword('调用');
    let method = null;

    if (['GET', 'POST', 'PUT', 'DELETE', 'PATCH'].includes(this.current().value.toUpperCase())) {
      method = this.expect(TokenTypes.IDENTIFIER).value.toUpperCase();
    }

    let target = '';
    while (!this.check(TokenTypes.LPAREN) && !this.checkKeyword('发送') && !this.check(TokenTypes.NEWLINE)) {
      const token = this.current();
      if (token.type === TokenTypes.LBRACE) {
        target += '{' + this.parseTemplateExpression() + '}';
      } else {
        target += token.value;
        this.advance();
      }
    }

    let args = [];
    if (this.check(TokenTypes.LPAREN)) {
      args = this.parseArgumentList();
    }

    let payload = null;
    if (this.checkKeyword('发送')) {
      this.expect(TokenTypes.KEYWORD);
      payload = this.parseLiteral();
    }

    return {
      type: ASTNodeTypes.CALL,
      method,
      target,
      args,
      payload
    };
  }

  parseTemplateExpression() {
    this.expect(TokenTypes.LBRACE);
    let expr = '';
    while (!this.check(TokenTypes.RBRACE)) {
      const token = this.current();
      if (token.type === TokenTypes.DOT) {
        expr += '.';
        this.advance();
      } else {
        expr += token.value;
        this.advance();
      }
    }
    this.expect(TokenTypes.RBRACE);
    return expr;
  }

  parseArgumentList() {
    this.expect(TokenTypes.LPAREN);
    const args = [];
    while (!this.check(TokenTypes.RPAREN)) {
      if (this.check(TokenTypes.STRING)) {
        args.push(this.parseLiteral());
      } else if (this.check(TokenTypes.NUMBER)) {
        args.push(this.parseLiteral());
      } else if (this.check(TokenTypes.IDENTIFIER)) {
        args.push(this.parseIdentifierOrMember());
      }
      if (this.check(TokenTypes.COMMA)) {
        this.expect(TokenTypes.COMMA);
      }
    }
    this.expect(TokenTypes.RPAREN);
    return args;
  }

  parseCondition() {
    this.expectKeyword('若');
    const left = this.parseIdentifierOrMember();
    this.expectKeyword('为');
    const right = this.parseLiteral();
    this.expect(TokenTypes.COLON);
    const body = [];
    if (this.checkKeyword('返回')) {
      body.push(this.parseReturn());
    }
    return {
      type: ASTNodeTypes.CONDITION,
      left,
      operator: 'equals',
      right,
      body
    };
  }

  parseReturn() {
    this.expectKeyword('返回');
    const value = this.parseLiteral();
    return {
      type: ASTNodeTypes.RETURN,
      value
    };
  }

  parseMapping() {
    this.expectKeyword('结果映射');
    this.expect(TokenTypes.COLON);
    this.expectKeyword('将');

    const tokens = [];
    while (!this.checkKeyword('映射为') && !this.check(TokenTypes.EOF)) {
      tokens.push(this.current());
      this.advance();
    }

    let startIndex = 0;
    if (tokens.length > 0 && tokens[0].value === '返回的') {
      startIndex = 1;
    }

    let sourceExpr = '';
    for (let i = startIndex; i < tokens.length; i++) {
      const token = tokens[i];
      if (token.type === TokenTypes.DOT) {
        sourceExpr += '.';
      } else {
        if (sourceExpr && !sourceExpr.endsWith('.')) {
          sourceExpr += '.';
        }
        sourceExpr += token.value;
      }
    }

    this.expectKeyword('映射为');
    const target = this.expect(TokenTypes.IDENTIFIER).value;

    return {
      type: ASTNodeTypes.MAPPING,
      source: {
        type: ASTNodeTypes.MEMBER_EXPRESSION,
        expression: sourceExpr
      },
      target
    };
  }

  parseIdentifierOrMember() {
    let name = this.expect(TokenTypes.IDENTIFIER).value;
    while (this.check(TokenTypes.DOT)) {
      this.expect(TokenTypes.DOT);
      name += '.' + this.expect(TokenTypes.IDENTIFIER).value;
    }
    return {
      type: ASTNodeTypes.MEMBER_EXPRESSION,
      expression: name
    };
  }

  parseLiteral() {
    const token = this.current();
    if (token.type === TokenTypes.STRING) {
      this.advance();
      return { type: ASTNodeTypes.LITERAL, value: token.value, valueType: 'string' };
    }
    if (token.type === TokenTypes.NUMBER) {
      this.advance();
      return { type: ASTNodeTypes.LITERAL, value: token.value, valueType: 'number' };
    }
    if (token.type === TokenTypes.LBRACE) {
      return this.parseObject();
    }
    if (token.type === TokenTypes.IDENTIFIER && (token.value === 'true' || token.value === 'false')) {
      this.advance();
      return { type: ASTNodeTypes.LITERAL, value: token.value === 'true', valueType: 'boolean' };
    }
    if (token.type === TokenTypes.IDENTIFIER) {
      return this.parseIdentifierOrMember();
    }
    throw new Error(`Expected literal at line ${token.line}, col ${token.col}`);
  }

  parseObject() {
    this.expect(TokenTypes.LBRACE);
    const properties = {};
    while (!this.check(TokenTypes.RBRACE)) {
      const key = this.expect(TokenTypes.IDENTIFIER).value;

      if (this.check(TokenTypes.COLON)) {
        this.expect(TokenTypes.COLON);
        const value = this.parseLiteral();
        properties[key] = value;
      } else {
        properties[key] = {
          type: ASTNodeTypes.MemberExpression,
          object: null,
          property: key
        };
      }

      if (this.check(TokenTypes.COMMA)) {
        this.expect(TokenTypes.COMMA);
      }
    }
    this.expect(TokenTypes.RBRACE);
    return { type: ASTNodeTypes.OBJECT, properties };
  }

  parseUntilNewline() {
    let result = '';
    const noSpaceTokens = [
      TokenTypes.SLASH, TokenTypes.DOT, TokenTypes.COLON, TokenTypes.HYPHEN, TokenTypes.COMMA,
      TokenTypes.QUESTION, TokenTypes.EQUALS, TokenTypes.AMPERSAND,
      TokenTypes.CHINESE_COMMA, TokenTypes.CHINESE_PERIOD, TokenTypes.CHINESE_COLON
    ];
    const noSpaceBefore = ['，', '。', '：', '；', '！', '？', '、', '）', '】', '」', '』', '》', '…', '—', '～', '?', '=', '&'];
    const noSpaceAfter = ['（', '【', '「', '『', '《', '?', '=', '&'];

    while (!this.check(TokenTypes.NEWLINE) && !this.check(TokenTypes.EOF)) {
      const token = this.current();
      if (token.type === TokenTypes.LBRACE) {
        this.advance();
        result += '{';
        while (!this.check(TokenTypes.RBRACE)) {
          result += this.current().value;
          this.advance();
        }
        result += '}';
        this.advance();
      } else {
        const lastChar = result.length > 0 ? result[result.length - 1] : '';
        const needsSpace = result.length > 0 &&
          !noSpaceTokens.includes(token.type) &&
          !noSpaceBefore.includes(token.value) &&
          !noSpaceAfter.includes(lastChar) &&
          !noSpaceBefore.includes(lastChar) &&
          !result.endsWith('/') &&
          !result.endsWith('.') &&
          !result.endsWith(':') &&
          !result.endsWith('-') &&
          !result.endsWith('?') &&
          !result.endsWith('=') &&
          !result.endsWith('&');
        result += (needsSpace ? ' ' : '') + token.value;
        this.advance();
      }
    }
    return result.trim();
  }

  checkPropertyKeyword() {
    const token = this.current();
    return token.type === TokenTypes.KEYWORD &&
      ['描述', '方法', '路径', '接口路径', '基础地址'].includes(token.value);
  }

  checkKeyword(keyword) {
    const token = this.current();
    return token.type === TokenTypes.KEYWORD && token.value === keyword;
  }

  expectKeyword(keyword) {
    const token = this.current();
    if (token.type !== TokenTypes.KEYWORD || token.value !== keyword) {
      throw new Error(`Expected keyword '${keyword}' at line ${token.line}, col ${token.col}, got '${token.value}'`);
    }
    return this.advance();
  }

  expect(type) {
    const token = this.current();
    if (token.type !== type) {
      throw new Error(`Expected token type ${type} at line ${token.line}, col ${token.col}, got ${token.type} '${token.value}'`);
    }
    return this.advance();
  }

  check(type) {
    return this.current().type === type;
  }

  current() {
    return this.tokens[this.pos];
  }

  advance() {
    return this.tokens[this.pos++];
  }

  consumeNewline() {
    while (this.check(TokenTypes.NEWLINE)) {
      this.advance();
    }
  }

  skipNewlines() {
    while (this.check(TokenTypes.NEWLINE)) {
      this.advance();
    }
  }

  skipNewlinesAndDedent() {
    while (this.check(TokenTypes.NEWLINE) || this.check(TokenTypes.DEDENT)) {
      this.advance();
    }
  }
}

module.exports = { Parser, ASTNodeTypes };

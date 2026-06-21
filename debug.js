const { Lexer } = require('./src/parser/lexer');
const { Parser } = require('./src/parser/parser');

const simpleDSL = `接口 测试服务
  描述: 测试服务描述
  接口路径: /api/test
  基础地址: https://test.com

  动作 获取用户
    方法: GET
    路径: /{userId}
    描述: 获取用户信息

    输入:
      - userId: string 必填 用户ID

    输出:
      - id: string 用户ID
      - name: string 用户姓名
  结束
结束
`;

console.log('=== DSL Content ===');
console.log(repr(simpleDSL));
console.log('');

console.log('=== Tokenizing ===');
const lexer = new Lexer(simpleDSL);
const tokens = lexer.tokenize();
console.log('Token count:', tokens.length);
tokens.forEach((t, i) => {
  console.log(`${i}: ${t.type} '${repr(t.value)}' (line:${t.line}, col:${t.col})`);
});

console.log('');
console.log('=== Parsing ===');
try {
  const parser = new Parser(tokens);
  const ast = parser.parse();
  console.log('Parse success!');
  console.log('AST:', JSON.stringify(ast, null, 2).slice(0, 500));
} catch (e) {
  console.log('Parse error:', e.message);
  console.log('At pos:', parser.pos);
  console.log('Current token:', tokens[parser.pos]);
}

function repr(s) {
  if (typeof s !== 'string') return String(s);
  return s.replace(/\\/g, '\\\\')
          .replace(/\n/g, '\\n')
          .replace(/\r/g, '\\r')
          .replace(/\t/g, '\\t');
}

const { Lexer } = require('./lexer');
const { Parser, ASTNodeTypes } = require('./parser');

function parseDSL(content) {
  const lexer = new Lexer(content);
  const tokens = lexer.tokenize();
  const parser = new Parser(tokens);
  const ast = parser.parse();
  return ast;
}

function parseDSLFile(filePath) {
  const fs = require('fs');
  const content = fs.readFileSync(filePath, 'utf-8');
  return parseDSL(content);
}

module.exports = {
  parseDSL,
  parseDSLFile,
  Lexer,
  Parser,
  ASTNodeTypes
};

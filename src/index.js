const { parseDSL, parseDSLFile } = require('./parser');
const { generateJS, generateMarkdown } = require('./generator');
const { decompile, decompileToFile, parseJS, parseMarkdown, generateDSL } = require('./decompiler');
const fs = require('fs');
const path = require('path');

function compileDSL(inputPath, outputDir, options = {}) {
  const { generateJS: genJS = true, generateMD: genMD = true } = options;

  if (!fs.existsSync(inputPath)) {
    throw new Error(`输入文件不存在: ${inputPath}`);
  }

  const ext = path.extname(inputPath);
  if (ext !== '.dsl') {
    console.warn(`警告: 输入文件扩展名不是 .dsl: ${inputPath}`);
  }

  const ast = parseDSLFile(inputPath);

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const baseName = path.basename(inputPath, '.dsl');
  const results = {};

  if (genJS) {
    const jsCode = generateJS(ast);
    const jsPath = path.join(outputDir, `${baseName}.js`);
    fs.writeFileSync(jsPath, jsCode, 'utf-8');
    results.js = { code: jsCode, path: jsPath };
  }

  if (genMD) {
    const mdContent = generateMarkdown(ast);
    const mdPath = path.join(outputDir, `${baseName}.api.md`);
    fs.writeFileSync(mdPath, mdContent, 'utf-8');
    results.md = { content: mdContent, path: mdPath };
  }

  return {
    ast,
    results,
    serviceName: ast.name
  };
}

function compileDSLContent(content, options = {}) {
  const { generateJS: genJS = true, generateMD: genMD = true } = options;

  const ast = parseDSL(content);
  const results = {};

  if (genJS) {
    results.js = generateJS(ast);
  }
  if (genMD) {
    results.md = generateMarkdown(ast);
  }

  return { ast, results };
}

module.exports = {
  compileDSL,
  compileDSLContent,
  parseDSL,
  parseDSLFile,
  generateJS,
  generateMarkdown,
  decompile,
  decompileToFile,
  parseJS,
  parseMarkdown,
  generateDSL
};

const { parseJS } = require('./js-parser');
const { parseMarkdown } = require('./md-parser');
const { generateDSL } = require('./dsl-generator');
const fs = require('fs');
const path = require('path');

function mergeServiceData(jsService, mdService) {
  const result = {
    name: jsService?.name || mdService?.name || '未知服务',
    description: jsService?.description || mdService?.description || '',
    baseURL: jsService?.baseURL || mdService?.baseURL || '',
    basePath: jsService?.basePath || mdService?.basePath || '',
    actions: []
  };

  const actionMap = new Map();

  if (jsService?.actions) {
    for (const action of jsService.actions) {
      actionMap.set(action.name, { ...action });
    }
  }

  if (mdService?.actions) {
    for (const action of mdService.actions) {
      if (actionMap.has(action.name)) {
        const existing = actionMap.get(action.name);
        existing.input = action.input && action.input.length > 0 ? action.input : existing.input;
        existing.output = action.output && action.output.length > 0 ? action.output : existing.output;
        existing.description = action.description || existing.description;
        existing.httpMethod = action.httpMethod || existing.httpMethod;
        existing.path = action.path || existing.path;
      } else {
        actionMap.set(action.name, { ...action });
      }
    }
  }

  result.actions = Array.from(actionMap.values());
  return result;
}

function decompile(jsPath, mdPath, options = {}) {
  let jsService = null;
  let mdService = null;

  if (jsPath && fs.existsSync(jsPath)) {
    const jsCode = fs.readFileSync(jsPath, 'utf-8');
    jsService = parseJS(jsCode);
  }

  if (mdPath && fs.existsSync(mdPath)) {
    const mdContent = fs.readFileSync(mdPath, 'utf-8');
    mdService = parseMarkdown(mdContent);
  }

  if (!jsService && !mdService) {
    throw new Error('无法读取有效的 JS 或 Markdown 文件');
  }

  const merged = mergeServiceData(jsService, mdService);
  const dslCode = generateDSL(merged);

  return {
    service: merged,
    dslCode
  };
}

function decompileToFile(input, outputPath, options = {}) {
  let jsPath = null;
  let mdPath = null;

  if (fs.existsSync(input)) {
    const ext = path.extname(input);
    const baseName = path.basename(input, ext);
    const dir = path.dirname(input);

    if (ext === '.js') {
      jsPath = input;
      const mdCandidate1 = path.join(dir, `${baseName}.api.md`);
      const mdCandidate2 = path.join(dir, `${baseName.replace(/\.api$/, '')}.api.md`);
      if (fs.existsSync(mdCandidate1)) {
        mdPath = mdCandidate1;
      } else if (fs.existsSync(mdCandidate2)) {
        mdPath = mdCandidate2;
      }
    } else if (ext === '.md') {
      mdPath = input;
      const jsCandidate1 = path.join(dir, `${baseName.replace(/\.api$/, '')}.js`);
      const jsCandidate2 = path.join(dir, `${baseName}.js`);
      if (fs.existsSync(jsCandidate1)) {
        jsPath = jsCandidate1;
      } else if (fs.existsSync(jsCandidate2)) {
        jsPath = jsCandidate2;
      }
    }
  }

  if (options.js) jsPath = path.resolve(options.js);
  if (options.md) mdPath = path.resolve(options.md);

  const result = decompile(jsPath, mdPath, options);

  if (outputPath) {
    const dir = path.dirname(outputPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(outputPath, result.dslCode, 'utf-8');
    result.outputPath = outputPath;
  }

  return result;
}

module.exports = {
  parseJS,
  parseMarkdown,
  generateDSL,
  mergeServiceData,
  decompile,
  decompileToFile
};

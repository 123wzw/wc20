class JSParser {
  constructor(jsCode) {
    this.jsCode = jsCode;
    this.lines = jsCode.split('\n');
    this.service = {
      name: '',
      description: '',
      baseURL: '',
      basePath: '',
      actions: []
    };
  }

  parse() {
    this.parseHeader();
    this.parseConstructor();
    this.parseMethods();
    return this.service;
  }

  parseHeader() {
    for (let i = 0; i < this.lines.length; i++) {
      const line = this.lines[i];
      const nameMatch = line.match(/^\s*\/\*\*\s*$/);
      if (nameMatch && i + 1 < this.lines.length) {
        const nextLine = this.lines[i + 1];
        const match = nextLine.match(/^\s*\*\s*([^\-]+)\s*-\s*Auto-generated/);
        if (match) {
          this.service.name = match[1].trim();
        }
      }

      const descMatch = line.match(/^\s*\*\s+([^\s@*].*)$/);
      if (descMatch && this.service.description === '' && !descMatch[1].includes('Auto-generated')) {
        this.service.description = descMatch[1].trim();
      }

      const classMatch = line.match(/^\s*class\s+(\S+)\s*\{/);
      if (classMatch && !this.service.name) {
        this.service.name = classMatch[1];
      }
    }
  }

  parseConstructor() {
    for (let i = 0; i < this.lines.length; i++) {
      const line = this.lines[i];
      const baseUrlMatch = line.match(/baseURL\s*=\s*options\.baseURL\s*\|\|\s*'([^']*)'/);
      if (baseUrlMatch) {
        this.service.baseURL = baseUrlMatch[1];
      }
      const basePathMatch = line.match(/basePath\s*=\s*options\.basePath\s*\|\|\s*'([^']*)'/);
      if (basePathMatch) {
        this.service.basePath = basePathMatch[1];
      }
    }
  }

  parseMethods() {
    let currentAction = null;
    let inMethod = false;
    let braceCount = 0;
    let jsdocLines = [];
    let inJSDoc = false;
    let urlValue = null;

    for (let i = 0; i < this.lines.length; i++) {
      const line = this.lines[i];

      if (line.match(/^\s*\/\*\*/)) {
        inJSDoc = true;
        jsdocLines = [];
        continue;
      }
      if (inJSDoc) {
        jsdocLines.push(line);
        if (line.match(/^\s*\*\//)) {
          inJSDoc = false;
        }
        continue;
      }

      const methodMatch = line.match(/^\s*async\s+(\S+)\s*\(([^)]*)\)\s*\{/);
      if (methodMatch && !line.includes('constructor')) {
        currentAction = {
          name: methodMatch[1],
          description: '',
          httpMethod: '',
          path: '',
          input: [],
          output: [],
          steps: null
        };
        urlValue = null;
        this.parseJSDoc(currentAction, jsdocLines);
        inMethod = true;
        braceCount = 1;
        continue;
      }

      if (inMethod) {
        for (const ch of line) {
          if (ch === '{') braceCount++;
          if (ch === '}') braceCount--;
        }

        const urlMatch = line.match(/let\s+url\s*=\s*this\.basePath\s*\+\s*(.+);/);
        if (urlMatch) {
          let urlPart = urlMatch[1].trim();
          const templateMatch = urlPart.match(/`([^`]+)`/);
          if (templateMatch) {
            urlValue = templateMatch[1].replace(/\$\{input\.(\w+)\}/g, '{$1}');
          } else {
            const stringMatch = urlPart.match(/'([^']+)'/);
            if (stringMatch) urlValue = stringMatch[1];
            else {
              const dqMatch = urlPart.match(/"([^"]+)"/);
              if (dqMatch) urlValue = dqMatch[1];
            }
          }
        }

        this.parseMethodBody(currentAction, line, urlValue);

        if (braceCount <= 0) {
          if (currentAction) {
            this.service.actions.push(currentAction);
          }
          currentAction = null;
          inMethod = false;
          urlValue = null;
        }
      }
    }
  }

  parseJSDoc(action, jsdocLines) {
    const inputFields = {};
    for (const line of jsdocLines) {
      const descMatch = line.match(/^\s*\*\s*([^\s@*][^@]*)$/);
      if (descMatch && !action.description && !descMatch[1].includes('@param') && !descMatch[1].includes('@returns')) {
        action.description = descMatch[1].trim();
      }

      const paramMatch = line.match(/@param\s+\{(\S+)\}\s+input\.(\S+)\s+(\[可选\])?\s*(.*)/);
      if (paramMatch) {
        const [, type, name, optional, desc] = paramMatch;
        inputFields[name] = {
          name,
          fieldType: this.mapJSType(type),
          required: !optional,
          description: desc.trim()
        };
      }
    }
    action.input = Object.values(inputFields);
  }

  parseMethodBody(action, line, urlValue) {
    const methodPattern = (name) => new RegExp(`client\\.${name}\\(\\s*`);

    const methods = [
      { name: 'get', method: 'GET' },
      { name: 'post', method: 'POST' },
      { name: 'put', method: 'PUT' },
      { name: 'delete', method: 'DELETE' },
      { name: 'patch', method: 'PATCH' }
    ];

    for (const m of methods) {
      const pattern = methodPattern(m.name);
      if (pattern.test(line)) {
        if (!action.httpMethod) {
          action.httpMethod = m.method;
        }

        const urlParamPattern = new RegExp("client\\." + m.name + "\\(\\s*(url|['\"`]([^'\"`]+)['\"`])");
        const match = line.match(urlParamPattern);
        if (match) {
          if (match[1] === 'url' && urlValue) {
            if (!action.path) {
              action.path = urlValue;
            }
          } else {
            let path = match[2] || match[3] || match[1];
            if (path && path !== 'url') {
              path = path.replace(/\$\{input\.(\w+)\}/g, '{$1}');
              if (path.startsWith('this.basePath + ')) {
                path = path.substring('this.basePath + '.length).trim();
                path = path.replace(/^[\'\`]/, '').replace(/[\'\`]$/, '');
              }
              path = path.replace(/^[\'\`]/, '').replace(/[\'\`]$/, '');
              if (!action.path) {
                action.path = path;
              }
            }
          }
        }
        break;
      }
    }
  }

  mapJSType(jsType) {
    const map = {
      'string': 'string',
      'String': 'string',
      'number': 'number',
      'Number': 'number',
      'boolean': 'boolean',
      'Boolean': 'boolean',
      'object': 'object',
      'Object': 'object',
      'array': 'array',
      'Array': 'array',
      'Array<any>': 'array',
      'Array<string>': 'array',
      'Array<number>': 'array',
      'Array<Object>': 'array'
    };
    return map[jsType] || jsType.toLowerCase();
  }
}

function parseJS(jsCode) {
  const parser = new JSParser(jsCode);
  return parser.parse();
}

module.exports = { JSParser, parseJS };

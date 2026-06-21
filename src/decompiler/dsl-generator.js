class DSLGenerator {
  constructor(service) {
    this.service = service;
    this.output = '';
    this.indentLevel = 0;
  }

  generate() {
    this.writeln(`接口 ${this.service.name}`);
    this.indentLevel++;

    if (this.service.description) {
      this.writeln(`描述: ${this.service.description}`);
      this.writeln('');
    }

    if (this.service.baseURL) {
      this.writeln(`基础地址: ${this.service.baseURL}`);
    }
    if (this.service.basePath) {
      this.writeln(`接口路径: ${this.service.basePath}`);
    }

    for (const action of this.service.actions) {
      this.generateAction(action);
    }

    this.indentLevel--;
    this.writeln('结束');
    return this.output;
  }

  generateAction(action) {
    this.writeln('');
    this.writeln(`动作 ${action.name}`);
    this.indentLevel++;

    if (action.httpMethod) {
      this.writeln(`方法: ${action.httpMethod}`);
    }
    if (action.path) {
      this.writeln(`路径: ${action.path}`);
    }
    if (action.description) {
      this.writeln(`描述: ${action.description}`);
    }

    if (action.input && action.input.length > 0) {
      this.writeln('');
      this.writeln('输入:');
      this.indentLevel++;
      this.generateFields(action.input);
      this.indentLevel--;
    }

    if (action.output && action.output.length > 0) {
      this.writeln('');
      this.writeln('输出:');
      this.indentLevel++;
      this.generateFields(action.output);
      this.indentLevel--;
    }

    if (action.steps && action.steps.steps && action.steps.steps.length > 0) {
      this.writeln('');
      this.writeln('步骤:');
      this.indentLevel++;
      this.generateSteps(action.steps.steps);
      this.indentLevel--;
    }

    this.indentLevel--;
    this.writeln('结束');
  }

  generateFields(fields) {
    for (const field of fields) {
      const parts = [`- ${field.name}: ${field.fieldType}`];
      if (field.required) {
        parts.push('必填');
      } else {
        parts.push('可选');
      }
      if (field.description) {
        parts.push(field.description);
      }
      this.writeln(parts.join(' '));

      if (field.fields && field.fields.length > 0) {
        this.indentLevel++;
        this.generateFields(field.fields);
        this.indentLevel--;
      }
    }
  }

  generateSteps(steps) {
    for (const step of steps) {
      let line = `${step.stepNumber}. ${step.description}`;

      const callItem = step.body.find(b => b.type === 'Call');
      if (callItem) {
        line += `: 调用 ${callItem.method ? callItem.method + ' ' : ''}${callItem.target}`;
        if (callItem.payload) {
          line += ` 发送 ${this.formatObject(callItem.payload)}`;
        }
      }
      this.writeln(line);

      this.indentLevel++;
      for (const item of step.body) {
        if (item.type === 'OnFailure') {
          let failLine = '失败时:';
          if (item.body.length > 0) {
            const ret = item.body[0];
            if (ret.type === 'Return') {
              failLine += ` 返回 ${this.formatValue(ret.value)}`;
            }
          }
          this.writeln(failLine);
        }
        if (item.type === 'Condition') {
          let condLine = `若 ${item.left.expression} 为 ${this.formatLiteralValue(item.right)}`;
          if (item.body.length > 0) {
            const ret = item.body[0];
            if (ret.type === 'Return') {
              condLine += `: 返回 ${this.formatValue(ret.value)}`;
            }
          }
          this.writeln(condLine);
        }
        if (item.type === 'Mapping') {
          this.writeln(`结果映射: 将返回的 ${item.source.expression} 映射为 ${item.target}`);
        }
      }
      this.indentLevel--;
    }
  }

  formatObject(obj) {
    if (!obj || obj.type !== 'Object') return '{}';
    const keys = Object.keys(obj.properties);
    return '{ ' + keys.join(', ') + ' }';
  }

  formatLiteralValue(val) {
    if (!val) return 'undefined';
    if (val.type === 'Literal') {
      if (val.valueType === 'string') return `"${val.value}"`;
      return String(val.value);
    }
    if (val.type === 'MemberExpression') {
      return val.expression;
    }
    return String(val);
  }

  formatValue(val) {
    if (!val) return 'undefined';
    if (val.type === 'Literal') {
      if (val.valueType === 'string') return `"${val.value}"`;
      return String(val.value);
    }
    if (val.type === 'Object') {
      let str = '{ ';
      const entries = Object.entries(val.properties);
      for (let i = 0; i < entries.length; i++) {
        const [k, v] = entries[i];
        str += `${k}: ${this.formatValue(v)}`;
        if (i < entries.length - 1) str += ', ';
      }
      str += ' }';
      return str;
    }
    return 'undefined';
  }

  writeln(line = '') {
    const indent = '  '.repeat(this.indentLevel);
    this.output += indent + line + '\n';
  }
}

function generateDSL(service) {
  const generator = new DSLGenerator(service);
  return generator.generate();
}

module.exports = { DSLGenerator, generateDSL };

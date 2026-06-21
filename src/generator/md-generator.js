const { ASTNodeTypes } = require('../parser');

class MarkdownGenerator {
  constructor(ast) {
    this.ast = ast;
    this.output = '';
    this.toc = [];
  }

  generate() {
    this.generateTitle();
    this.generateOverview();
    this.generateTOC();
    this.generateEndpoints();
    this.generateModels();
    this.generateAppendix();
    return this.output;
  }

  generateTitle() {
    const name = this.ast.name;
    this.writeln(`# ${name} API 接口文档`);
    this.writeln('');
    this.writeln(`> 本文档由 DSL 编译器自动生成，请勿手动修改。`);
    this.writeln('');
    this.writeln('---');
    this.writeln('');
  }

  generateOverview() {
    this.writeln('## 1. 接口概览');
    this.writeln('');

    const descProp = this.ast.properties.find(p => p.key === '描述');
    if (descProp) {
      this.writeln(`**描述**: ${descProp.value}`);
      this.writeln('');
    }

    const baseUrlProp = this.ast.properties.find(p => p.key === '基础地址');
    const basePathProp = this.ast.properties.find(p => p.key === '接口路径');

    this.writeln('### 1.1 基础信息');
    this.writeln('');
    this.writeln('| 项 | 值 |');
    this.writeln('| --- | --- |');
    if (baseUrlProp) {
      this.writeln(`| 基础地址 | \`${baseUrlProp.value}\` |`);
    }
    if (basePathProp) {
      this.writeln(`| 接口路径 | \`${basePathProp.value}\` |`);
    }
    this.writeln(`| 接口数量 | ${this.ast.actions.length} |`);
    this.writeln('');

    this.writeln('### 1.2 接口列表');
    this.writeln('');
    this.writeln('| 序号 | 接口名称 | HTTP方法 | 路径 | 描述 |');
    this.writeln('| --- | --- | --- | --- | --- |');

    this.ast.actions.forEach((action, index) => {
      const methodProp = action.properties.find(p => p.key === '方法');
      const pathProp = action.properties.find(p => p.key === '路径');
      const descProp = action.properties.find(p => p.key === '描述');
      const method = methodProp ? methodProp.value : 'GET';
      const path = pathProp ? pathProp.value : '/';
      const desc = descProp ? descProp.value : '';

      const anchor = this.toAnchor(action.name);
      this.toc.push({ name: action.name, anchor, index: index + 1 });

      this.writeln(`| ${index + 1} | [${action.name}](#${anchor}) | \`${method}\` | \`${path}\` | ${desc} |`);
    });
    this.writeln('');
  }

  generateTOC() {
    this.writeln('---');
    this.writeln('');
    this.writeln('## 目录');
    this.writeln('');
    this.writeln('- [1. 接口概览](#1-接口概览)');
    this.writeln('  - [1.1 基础信息](#11-基础信息)');
    this.writeln('  - [1.2 接口列表](#12-接口列表)');
    this.writeln('- [2. 接口详情](#2-接口详情)');
    this.toc.forEach(item => {
      this.writeln(`  - [2.${item.index} ${item.name}](#${item.anchor})`);
    });
    this.writeln('- [3. 数据模型](#3-数据模型)');
    this.writeln('- [4. 附录](#4-附录)');
    this.writeln('');
    this.writeln('---');
    this.writeln('');
  }

  generateEndpoints() {
    this.writeln('## 2. 接口详情');
    this.writeln('');

    this.ast.actions.forEach((action, index) => {
      const methodProp = action.properties.find(p => p.key === '方法');
      const pathProp = action.properties.find(p => p.key === '路径');
      const descProp = action.properties.find(p => p.key === '描述');
      const method = methodProp ? methodProp.value : 'GET';
      const path = pathProp ? pathProp.value : '/';
      const desc = descProp ? descProp.value : '';

      const anchor = this.toAnchor(action.name);
      this.writeln(`### 2.${index + 1} ${action.name} <a id="${anchor}"></a>`);
      this.writeln('');
      this.writeln(`**HTTP 方法**: \`${method}\``);
      this.writeln('');
      this.writeln(`**请求路径**: \`${path}\``);
      this.writeln('');
      if (desc) {
        this.writeln(`**描述**: ${desc}`);
        this.writeln('');
      }

      if (action.input && action.input.length > 0) {
        this.writeln('#### 请求参数');
        this.writeln('');
        this.generateFieldTable(action.input);
      }

      if (action.output && action.output.length > 0) {
        this.writeln('#### 响应参数');
        this.writeln('');
        this.generateFieldTable(action.output);
      }

      if (action.steps && action.steps.steps.length > 0) {
        this.writeln('#### 业务流程');
        this.writeln('');
        this.writeln('```');
        action.steps.steps.forEach(step => {
          this.writeln(`${step.stepNumber}. ${step.description}`);
          step.body.forEach(item => {
            if (item.type === ASTNodeTypes.CALL) {
              const methodStr = item.method ? ` ${item.method}` : '';
              this.writeln(`   → 调用${methodStr} ${item.target}`);
            } else if (item.type === ASTNodeTypes.CONDITION) {
              this.writeln(`   → 若 ${item.left.expression} = ${this.formatValue(item.right)}`);
            } else if (item.type === ASTNodeTypes.MAPPING) {
              this.writeln(`   → 映射 ${item.source.expression} → ${item.target}`);
            } else if (item.type === ASTNodeTypes.RETURN) {
              this.writeln(`   → 返回结果`);
            } else if (item.type === 'OnFailure') {
              this.writeln(`   → 失败处理`);
            }
          });
        });
        this.writeln('```');
        this.writeln('');
      }

      this.writeln('#### 请求示例');
      this.writeln('');
      this.generateRequestExample(action, method, path);

      this.writeln('#### 响应示例');
      this.writeln('');
      this.generateResponseExample(action);

      this.writeln('---');
      this.writeln('');
    });
  }

  generateFieldTable(fields, indent = 0) {
    const prefix = indent > 0 ? '  '.repeat(indent) : '';

    this.writeln(`${prefix}| 参数名 | 类型 | 必填 | 说明 |`);
    this.writeln(`${prefix}| --- | --- | --- | --- |`);

    fields.forEach(field => {
      const required = field.required ? '是' : '否';
      const type = this.formatType(field.fieldType);
      const desc = field.description || '-';
      this.writeln(`${prefix}| \`${field.name}\` | ${type} | ${required} | ${desc} |`);

      if (field.fields && field.fields.length > 0) {
        this.writeln('');
        this.writeln(`${prefix}> **\`${field.name}\` 子字段:**`);
        this.writeln('');
        this.generateFieldTable(field.fields, indent + 1);
      }
    });
    this.writeln('');
  }

  generateRequestExample(action, method, path) {
    this.writeln('```bash');
    const baseUrlProp = this.ast.properties.find(p => p.key === '基础地址');
    const basePathProp = this.ast.properties.find(p => p.key === '接口路径');
    const baseUrl = baseUrlProp ? baseUrlProp.value : 'https://api.example.com';
    const basePath = basePathProp ? basePathProp.value : '';

    let examplePath = path;
    if (action.input) {
      action.input.forEach(field => {
        examplePath = examplePath.replace(`{${field.name}}`, this.getExampleValue(field));
      });
    }

    this.writeln(`curl -X ${method} \\`);
    this.writeln(`  "${baseUrl}${basePath}${examplePath}" \\`);
    this.writeln(`  -H "Content-Type: application/json" \\`);
    this.writeln(`  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"`);

    const bodyFields = action.input ? action.input.filter(f => !path.includes(`{${f.name}}`)) : [];
    if (bodyFields.length > 0 && ['POST', 'PUT', 'PATCH'].includes(method)) {
      this.writeln(`  -d '${this.generateJSONExample(bodyFields, 2)}'`);
    }
    this.writeln('```');
    this.writeln('');
  }

  generateResponseExample(action) {
    if (!action.output || action.output.length === 0) {
      this.writeln('```json');
      this.writeln('{}');
      this.writeln('```');
      this.writeln('');
      return;
    }

    this.writeln('```json');
    this.writeln(this.generateJSONExample(action.output));
    this.writeln('```');
    this.writeln('');
  }

  generateJSONExample(fields, indent = 0) {
    const indentStr = '  '.repeat(indent);
    const innerIndent = '  '.repeat(indent + 1);
    let result = '{\n';

    fields.forEach((field, index) => {
      const comma = index < fields.length - 1 ? ',' : '';
      const exampleValue = this.getExampleValue(field);

      if (field.fieldType === 'object' && field.fields) {
        result += `${innerIndent}"${field.name}": ${this.generateJSONExample(field.fields, indent + 1)}${comma}\n`;
      } else if (field.fieldType === 'array') {
        result += `${innerIndent}"${field.name}": [${exampleValue}]${comma}\n`;
      } else {
        result += `${innerIndent}"${field.name}": ${exampleValue}${comma}\n`;
      }
    });

    result += `${indentStr}}`;
    return result;
  }

  getExampleValue(field) {
    switch (field.fieldType) {
      case 'string':
        return `"${this.getStringExample(field.name)}"`;
      case 'number':
      case 'integer':
      case 'float':
      case 'double':
        return this.getNumberExample(field.name);
      case 'boolean':
        return 'true';
      case 'datetime':
      case 'date':
        return `"${this.getDateExample()}"`;
      case 'object':
        return '{}';
      case 'array':
        return '[]';
      default:
        return 'null';
    }
  }

  getStringExample(name) {
    const examples = {
      'id': '12345678-1234-5678-1234-567812345678',
      'userId': 'user_001',
      'name': '张三',
      'email': 'zhangsan@example.com',
      'username': 'zhangsan',
      'avatar': 'https://example.com/avatar.jpg',
      'bio': '这是个人简介',
      'location': '北京市',
      'role': 'user',
      'message': '操作成功',
      'token': 'eyJhbGciOiJIUzI1NiIs...',
      'url': 'https://example.com',
      'phone': '13800138000',
      'address': '北京市朝阳区xxx街道'
    };
    return examples[name] || '示例值';
  }

  getNumberExample(name) {
    const examples = {
      'age': 25,
      'count': 100,
      'page': 1,
      'pageSize': 20,
      'total': 1000,
      'code': 200,
      'status': 1,
      'price': 99.99,
      'amount': 1000
    };
    return examples[name] || 0;
  }

  getDateExample() {
    return new Date().toISOString();
  }

  formatType(type) {
    const typeMap = {
      'string': '`string`',
      'number': '`number`',
      'integer': '`integer`',
      'float': '`float`',
      'double': '`double`',
      'boolean': '`boolean`',
      'object': '`object`',
      'array': '`array`',
      'datetime': '`datetime`',
      'date': '`date`'
    };
    return typeMap[type] || `\`${type}\``;
  }

  formatValue(node) {
    if (!node) return '';
    if (node.type === ASTNodeTypes.LITERAL) {
      if (node.valueType === 'string') return `"${node.value}"`;
      return String(node.value);
    }
    if (node.type === ASTNodeTypes.MEMBER_EXPRESSION) {
      return node.expression;
    }
    return '';
  }

  generateModels() {
    this.writeln('## 3. 数据模型');
    this.writeln('');

    const models = [];
    this.ast.actions.forEach(action => {
      if (action.output && action.output.length > 0) {
        const objFields = action.output.filter(f => f.fieldType === 'object' && f.fields);
        objFields.forEach(field => {
          models.push({
            name: this.toPascalCase(field.name) + 'Model',
            fields: field.fields
          });
        });
      }
    });

    if (models.length === 0) {
      this.writeln('暂无自定义数据模型。');
      this.writeln('');
      return;
    }

    models.forEach(model => {
      this.writeln(`### ${model.name}`);
      this.writeln('');
      this.generateFieldTable(model.fields);
    });
  }

  generateAppendix() {
    this.writeln('## 4. 附录');
    this.writeln('');
    this.writeln('### 4.1 错误码说明');
    this.writeln('');
    this.writeln('| HTTP状态码 | 业务码 | 说明 |');
    this.writeln('| --- | --- | --- |');
    this.writeln('| 200 | 0 | 请求成功 |');
    this.writeln('| 400 | 40000 | 请求参数错误 |');
    this.writeln('| 401 | 40100 | 未授权 |');
    this.writeln('| 403 | 40300 | 禁止访问 |');
    this.writeln('| 404 | 40400 | 资源不存在 |');
    this.writeln('| 409 | 40900 | 资源冲突 |');
    this.writeln('| 500 | 50000 | 服务器内部错误 |');
    this.writeln('');

    this.writeln('### 4.2 通用响应结构');
    this.writeln('');
    this.writeln('```json');
    this.writeln('{');
    this.writeln('  "code": 0,');
    this.writeln('  "message": "success",');
    this.writeln('  "data": {}');
    this.writeln('}');
    this.writeln('```');
    this.writeln('');

    this.writeln('---');
    this.writeln('');
    this.writeln(`*文档生成时间: ${new Date().toLocaleString('zh-CN')}*`);
    this.writeln('');
  }

  toAnchor(name) {
    return name.toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^\w\u4e00-\u9fff-]/g, '');
  }

  toPascalCase(name) {
    return name.replace(/(?:^|[-_\s])(\w)/g, (_, c) => c.toUpperCase());
  }

  writeln(line = '') {
    this.output += line + '\n';
  }
}

function generateMarkdown(ast) {
  const generator = new MarkdownGenerator(ast);
  return generator.generate();
}

module.exports = { MarkdownGenerator, generateMarkdown };

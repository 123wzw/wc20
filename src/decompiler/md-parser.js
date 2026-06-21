class MarkdownParser {
  constructor(mdContent) {
    this.mdContent = mdContent;
    this.lines = mdContent.split('\n');
    this.service = {
      name: '',
      description: '',
      baseURL: '',
      basePath: '',
      actions: []
    };
  }

  parse() {
    this.parseServiceInfo();
    this.parseActionSections();
    return this.service;
  }

  parseServiceInfo() {
    for (let i = 0; i < this.lines.length; i++) {
      const line = this.lines[i];

      const titleMatch = line.match(/^#\s+(.+?)\s*API.*文档/);
      if (titleMatch) {
        this.service.name = titleMatch[1].trim();
      }

      const descMatch = line.match(/^\*\*描述\*\*:\s*(.+)/);
      if (descMatch && !this.service.description) {
        this.service.description = descMatch[1].trim();
      }

      const baseUrlMatch = line.match(/基础地址\s*\|\s*`([^`]+)/);
      if (baseUrlMatch) {
        this.service.baseURL = baseUrlMatch[1].trim();
      }

      const basePathMatch = line.match(/接口路径\s*\|\s*`([^`]+)/);
      if (basePathMatch) {
        this.service.basePath = basePathMatch[1].trim();
      }
    }
  }

  parseActionSections() {
    let currentAction = null;
    let currentSection = null;
    let inSubFields = false;
    let currentParentField = null;
    let inInterfaceSection = false;

    for (let i = 0; i < this.lines.length; i++) {
      const line = this.lines[i];
      const trimmed = line.trim();

      const sectionMatch = line.match(/^##\s+/);
      if (sectionMatch) {
        if (currentAction) {
          this.service.actions.push(currentAction);
          currentAction = null;
        }
        currentSection = null;
        inInterfaceSection = line.includes('接口详情');
        continue;
      }

      if (!inInterfaceSection) {
        continue;
      }

      const actionTitleMatch = line.match(/^###\s+\d+\.\d+\s+(.+?)\s*<a/);
      const actionTitleMatch2 = line.match(/^###\s+\d+\.\d+\s+(.+)$/);
      if (actionTitleMatch || actionTitleMatch2) {
        if (currentAction) {
          this.service.actions.push(currentAction);
        }
        const name = (actionTitleMatch ? actionTitleMatch[1] : actionTitleMatch2[1]).trim();
        currentAction = {
          name,
          description: '',
          httpMethod: '',
          path: '',
          input: [],
          output: []
        };
        currentSection = null;
        currentParentField = null;
        continue;
      }

      if (!currentAction) continue;

      const methodMatch = line.match(/\*\*HTTP 方法\*\*:\s*`([^`]+)`/);
      if (methodMatch) {
        currentAction.httpMethod = methodMatch[1].trim().toUpperCase();
        continue;
      }

      const pathMatch = line.match(/\*\*请求路径\*\*:\s*`([^`]+)`/);
      if (pathMatch) {
        currentAction.path = pathMatch[1].trim();
        continue;
      }

      const actionDescMatch = line.match(/\*\*描述\*\*:\s*(.+)/);
      if (actionDescMatch && !currentAction.description) {
        currentAction.description = actionDescMatch[1].trim();
        continue;
      }

      if (trimmed === '#### 请求参数') {
        currentSection = 'input';
        inSubFields = false;
        currentParentField = null;
        continue;
      }
      if (trimmed === '#### 响应参数') {
        currentSection = 'output';
        inSubFields = false;
        currentParentField = null;
        continue;
      }

      const subFieldMatch = line.match(/^>\s*\*\*`([^`]+)`\s*子字段/);
      if (subFieldMatch) {
        inSubFields = true;
        currentParentField = subFieldMatch[1];
        continue;
      }

      const paramRowMatch = line.match(/^\|\s*`([^`]+)`\s*\|\s*`([^`]+)`\s*\|\s*(是|否)\s*\|\s*(.+)\s*\|/);
      if (paramRowMatch && currentSection && line.includes('---') === false) {
        const [, name, type, required, desc] = paramRowMatch;
        const field = {
          name: name.trim(),
          fieldType: type.trim().toLowerCase(),
          required: required.trim() === '是',
          description: desc.trim(),
          fields: []
        };

        if (inSubFields && currentParentField) {
          if (currentSection === 'input') {
            const parent = currentAction.input.find(f => f.name === currentParentField);
            if (parent) parent.fields = parent.fields || [];
            if (parent) parent.fields.push(field);
          } else {
            const parent = currentAction.output.find(f => f.name === currentParentField);
            if (parent) parent.fields = parent.fields || [];
            if (parent) parent.fields.push(field);
          }
        } else {
          currentAction[currentSection].push(field);
        }
      }
    }

    if (currentAction) {
      this.service.actions.push(currentAction);
    }
  }
}

function parseMarkdown(mdContent) {
  const parser = new MarkdownParser(mdContent);
  return parser.parse();
}

module.exports = { MarkdownParser, parseMarkdown };

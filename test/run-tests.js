const fs = require('fs');
const path = require('path');
const { parseDSL, generateJS, generateMarkdown, compileDSL } = require('../src/index');

const testResults = [];

function test(name, fn) {
  try {
    fn();
    console.log(`✅ ${name}`);
    testResults.push({ name, passed: true });
  } catch (error) {
    console.log(`❌ ${name}`);
    console.log(`   错误: ${error.message}`);
    testResults.push({ name, passed: false, error: error.message });
  }
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message || '断言失败');
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(message || `期望 ${expected}, 实际 ${actual}`);
  }
}

console.log('🧪 开始运行测试...\n');

console.log('📝 测试 1: DSL 解析器测试');
console.log('---');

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

test('解析简单 DSL', () => {
  const ast = parseDSL(simpleDSL);
  assert(ast.type === 'Service', '根节点类型应为 Service');
  assertEqual(ast.name, '测试服务', '服务名称不匹配');
  assertEqual(ast.properties.length, 3, '属性数量不匹配');
  assertEqual(ast.actions.length, 1, '动作数量不匹配');
});

test('解析属性', () => {
  const ast = parseDSL(simpleDSL);
  const descProp = ast.properties.find(p => p.key === '描述');
  assert(descProp, '找不到描述属性');
  assertEqual(descProp.value, '测试服务描述', '描述属性值不匹配');

  const baseUrlProp = ast.properties.find(p => p.key === '基础地址');
  assert(baseUrlProp, '找不到基础地址属性');
  assertEqual(baseUrlProp.value, 'https://test.com', '基础地址不匹配');
});

test('解析动作', () => {
  const ast = parseDSL(simpleDSL);
  const action = ast.actions[0];
  assertEqual(action.name, '获取用户', '动作名称不匹配');
  assertEqual(action.type, 'Action', '动作类型不匹配');

  const methodProp = action.properties.find(p => p.key === '方法');
  assertEqual(methodProp.value, 'GET', 'HTTP方法不匹配');

  const pathProp = action.properties.find(p => p.key === '路径');
  assertEqual(pathProp.value, '/{userId}', '路径不匹配');
});

test('解析输入输出字段', () => {
  const ast = parseDSL(simpleDSL);
  const action = ast.actions[0];

  assertEqual(action.input.length, 1, '输入字段数量不匹配');
  assertEqual(action.input[0].name, 'userId', '输入字段名不匹配');
  assertEqual(action.input[0].fieldType, 'string', '输入字段类型不匹配');
  assert(action.input[0].required, '输入字段应为必填');

  assertEqual(action.output.length, 2, '输出字段数量不匹配');
  assertEqual(action.output[0].name, 'id', '输出字段名不匹配');
});

console.log('');
console.log('📝 测试 2: 复杂 DSL 解析（嵌套对象和步骤）');
console.log('---');

const complexDSL = `接口 订单服务
  描述: 订单相关服务

  动作 创建订单
    方法: POST
    路径: /
    描述: 创建新订单

    输入:
      - userId: string 必填 用户ID
      - items: array 可选 商品列表
      - address: object 可选 收货地址
        - province: string 可选 省份
        - city: string 可选 城市
        - detail: string 可选 详细地址

    输出:
      - orderId: string 订单ID
      - status: string 订单状态

    步骤:
      1. 验证用户: 调用 GET /user/{userId}
         失败时: 返回 { error: "用户不存在", code: 404 }
      2. 检查库存: 调用 POST /inventory/check 发送 { items }
         若 result.available 为 false: 返回 { error: "库存不足", code: 400 }
      3. 创建订单: 调用 POST /create 发送 { userId, items, address }
         结果映射: 将返回的 id 映射为 orderId
      4. 返回结果
  结束
结束
`;

test('解析嵌套对象字段', () => {
  const ast = parseDSL(complexDSL);
  const action = ast.actions[0];
  const addressField = action.input.find(f => f.name === 'address');

  assert(addressField, '找不到 address 字段');
  assertEqual(addressField.fieldType, 'object', '字段类型应为 object');
  assert(addressField.fields, '应有嵌套字段');
  assertEqual(addressField.fields.length, 3, '嵌套字段数量不匹配');
  assertEqual(addressField.fields[0].name, 'province', '嵌套字段名不匹配');
});

test('解析步骤', () => {
  const ast = parseDSL(complexDSL);
  const action = ast.actions[0];

  assert(action.steps, '应有步骤定义');
  assertEqual(action.steps.steps.length, 4, '步骤数量不匹配');
  assertEqual(action.steps.steps[0].stepNumber, 1, '步骤序号不匹配');
  assertEqual(action.steps.steps[0].description, '验证用户', '步骤描述不匹配');
});

test('解析步骤中的调用', () => {
  const ast = parseDSL(complexDSL);
  const step1 = ast.actions[0].steps.steps[0];
  const call = step1.body.find(b => b.type === 'Call');

  assert(call, '应有 Call 节点');
  assertEqual(call.method, 'GET', 'HTTP方法不匹配');
  assertEqual(call.target, '/user/{userId}', '调用目标不匹配');
});

test('解析失败处理', () => {
  const ast = parseDSL(complexDSL);
  const step1 = ast.actions[0].steps.steps[0];
  const onFailure = step1.body.find(b => b.type === 'OnFailure');

  assert(onFailure, '应有 OnFailure 节点');
  assert(onFailure.body.length > 0, '失败处理应有内容');
});

test('解析条件判断', () => {
  const ast = parseDSL(complexDSL);
  const step2 = ast.actions[0].steps.steps[1];
  const condition = step2.body.find(b => b.type === 'Condition');

  assert(condition, '应有 Condition 节点');
  assertEqual(condition.left.expression, 'result.available', '条件左值不匹配');
  assertEqual(condition.operator, 'equals', '条件操作符不匹配');
  assertEqual(condition.right.value, false, '条件右值不匹配');
});

test('解析结果映射', () => {
  const ast = parseDSL(complexDSL);
  const step3 = ast.actions[0].steps.steps[2];
  const mapping = step3.body.find(b => b.type === 'Mapping');

  assert(mapping, '应有 Mapping 节点');
  assertEqual(mapping.source.expression, 'id', '映射源不匹配');
  assertEqual(mapping.target, 'orderId', '映射目标不匹配');
});

console.log('');
console.log('📝 测试 3: JS 代码生成');
console.log('---');

test('生成 JS 类结构', () => {
  const ast = parseDSL(simpleDSL);
  const jsCode = generateJS(ast);

  assert(jsCode.includes('class 测试服务'), '应生成类定义');
  assert(jsCode.includes('constructor'), '应包含构造函数');
  assert(jsCode.includes('axios'), '应引入 axios');
});

test('生成 JS 方法', () => {
  const ast = parseDSL(simpleDSL);
  const jsCode = generateJS(ast);

  assert(jsCode.includes('async 获取用户'), '应生成异步方法');
  assert(jsCode.includes('baseURL'), '应设置 baseURL');
  assert(jsCode.includes('basePath'), '应设置 basePath');
});

test('生成参数校验', () => {
  const ast = parseDSL(simpleDSL);
  const jsCode = generateJS(ast);

  assert(jsCode.includes('缺少必填参数'), '应包含参数校验');
  assert(jsCode.includes('input.userId'), '应校验 userId');
});

test('生成路径参数替换', () => {
  const ast = parseDSL(simpleDSL);
  const jsCode = generateJS(ast);

  assert(jsCode.includes('${input.userId}'), '应包含路径参数替换');
});

test('生成 JSDoc 注释', () => {
  const ast = parseDSL(simpleDSL);
  const jsCode = generateJS(ast);

  assert(jsCode.includes('/**'), '应包含 JSDoc 注释');
  assert(jsCode.includes('@param'), '应包含 @param 标签');
  assert(jsCode.includes('@returns'), '应包含 @returns 标签');
});

console.log('');
console.log('📝 测试 4: Markdown 文档生成');
console.log('---');

test('生成 Markdown 标题', () => {
  const ast = parseDSL(simpleDSL);
  const md = generateMarkdown(ast);

  assert(md.includes('# 测试服务 API 接口文档'), '应包含文档标题');
  assert(md.includes('本文档由 DSL 编译器自动生成'), '应包含自动生成提示');
});

test('生成接口概览', () => {
  const ast = parseDSL(simpleDSL);
  const md = generateMarkdown(ast);

  assert(md.includes('## 1. 接口概览'), '应包含接口概览');
  assert(md.includes('基础地址'), '应包含基础地址');
  assert(md.includes('https://test.com'), '应包含基础地址值');
});

test('生成接口列表表格', () => {
  const ast = parseDSL(simpleDSL);
  const md = generateMarkdown(ast);

  assert(md.includes('| 序号 | 接口名称 | HTTP方法 | 路径 | 描述 |'), '应包含表格表头');
  assert(md.includes('| 1 |'), '应包含接口行');
  assert(md.includes('`GET`'), '应包含 HTTP 方法');
});

test('生成目录', () => {
  const ast = parseDSL(simpleDSL);
  const md = generateMarkdown(ast);

  assert(md.includes('## 目录'), '应包含目录');
  assert(md.includes('[1. 接口概览]'), '应包含目录链接');
  assert(md.includes('[2. 接口详情]'), '应包含目录链接');
});

test('生成请求参数表格', () => {
  const ast = parseDSL(complexDSL);
  const md = generateMarkdown(ast);

  assert(md.includes('| 参数名 | 类型 | 必填 | 说明 |'), '应包含参数表格');
  assert(md.includes('`userId`'), '应包含 userId 参数');
  assert(md.includes('`string`'), '应包含类型');
  assert(md.includes('| 是 |'), '应包含必填标识');
});

test('生成嵌套对象字段文档', () => {
  const ast = parseDSL(complexDSL);
  const md = generateMarkdown(ast);

  assert(md.includes('**`address` 子字段:**'), '应包含嵌套字段提示');
  assert(md.includes('`province`'), '应包含嵌套字段名');
});

test('生成请求示例', () => {
  const ast = parseDSL(simpleDSL);
  const md = generateMarkdown(ast);

  assert(md.includes('```bash'), '应包含 curl 示例');
  assert(md.includes('curl -X GET'), '应包含 curl 命令');
  assert(md.includes('Authorization: Bearer'), '应包含认证头');
});

test('生成响应示例', () => {
  const ast = parseDSL(simpleDSL);
  const md = generateMarkdown(ast);

  assert(md.includes('```json'), '应包含 JSON 响应示例');
  assert(md.includes('"id"'), '应包含示例字段');
  assert(md.includes('"name"'), '应包含示例字段');
});

test('生成附录', () => {
  const ast = parseDSL(simpleDSL);
  const md = generateMarkdown(ast);

  assert(md.includes('## 4. 附录'), '应包含附录');
  assert(md.includes('错误码说明'), '应包含错误码说明');
  assert(md.includes('40000'), '应包含错误码');
});

test('生成业务流程', () => {
  const ast = parseDSL(complexDSL);
  const md = generateMarkdown(ast);

  assert(md.includes('#### 业务流程'), '应包含业务流程');
  assert(md.includes('1. 验证用户'), '应包含步骤描述');
  assert(md.includes('→ 调用'), '应包含调用标识');
});

console.log('');
console.log('📝 测试 5: 文件编译测试');
console.log('---');

test('完整编译流程', () => {
  const testInput = path.join(__dirname, 'test.dsl');
  const testOutput = path.join(__dirname, 'test-dist');

  fs.writeFileSync(testInput, simpleDSL, 'utf-8');

  const result = compileDSL(testInput, testOutput);

  assert(result.serviceName === '测试服务', '服务名称不匹配');
  assert(result.results.js, '应生成 JS 文件');
  assert(result.results.md, '应生成 MD 文件');
  assert(fs.existsSync(result.results.js.path), 'JS 文件应存在');
  assert(fs.existsSync(result.results.md.path), 'MD 文件应存在');

  fs.unlinkSync(testInput);
  fs.unlinkSync(result.results.js.path);
  fs.unlinkSync(result.results.md.path);
  fs.rmdirSync(testOutput);
});

console.log('');
console.log('📝 测试 6: 示例 DSL 文件解析');
console.log('---');

test('解析示例 user-api.dsl', () => {
  const examplePath = path.join(__dirname, '..', 'examples', 'user-api.dsl');
  if (fs.existsSync(examplePath)) {
    const content = fs.readFileSync(examplePath, 'utf-8');
    const ast = parseDSL(content);

    assertEqual(ast.name, '用户管理服务', '服务名称不匹配');
    assertEqual(ast.actions.length, 4, '应有4个动作');

    const actionNames = ast.actions.map(a => a.name);
    assert(actionNames.includes('创建用户'), '应包含创建用户动作');
    assert(actionNames.includes('获取用户详情'), '应包含获取用户详情动作');
    assert(actionNames.includes('更新用户信息'), '应包含更新用户信息动作');
    assert(actionNames.includes('删除用户'), '应包含删除用户动作');

    console.log('   解析动作: ' + actionNames.join(', '));
  } else {
    console.log('   ⚠️  跳过：示例文件不存在');
  }
});

console.log('');
console.log('---');
console.log('\n📊 测试结果汇总:');

const passed = testResults.filter(r => r.passed).length;
const total = testResults.length;
const failed = total - passed;

console.log(`\n总计: ${total} 个测试`);
console.log(`✅ 通过: ${passed}`);
console.log(`❌ 失败: ${failed}`);

if (failed > 0) {
  console.log('\n❌ 失败的测试:');
  testResults.filter(r => !r.passed).forEach(r => {
    console.log(`   - ${r.name}: ${r.error}`);
  });
  process.exit(1);
} else {
  console.log('\n🎉 所有测试通过!');
  process.exit(0);
}

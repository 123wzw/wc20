#!/usr/bin/env node

const { Command } = require('commander');
const chalk = require('chalk');
const path = require('path');
const fs = require('fs');
const { compileDSL, compileDSLContent, parseDSLFile, decompileToFile } = require('../src/index');

const program = new Command();

program
  .name('dslc')
  .description('DSL 编译器 - 将 .dsl 业务逻辑配置文件编译为 JavaScript 代码并生成 API 文档')
  .version('1.0.0');

program
  .command('compile <input>')
  .description('编译 .dsl 文件，生成 JS 代码和 API 文档')
  .option('-o, --output <dir>', '输出目录', './dist')
  .option('--no-js', '不生成 JavaScript 代码')
  .option('--no-md', '不生成 Markdown 文档')
  .option('-v, --verbose', '显示详细编译信息')
  .action((input, options) => {
    try {
      const inputPath = path.resolve(input);
      const outputDir = path.resolve(options.output);

      console.log(chalk.blue.bold('🚀 DSL 编译器启动'));
      console.log(chalk.gray(`输入文件: ${inputPath}`));
      console.log(chalk.gray(`输出目录: ${outputDir}`));
      console.log('');

      const start = Date.now();
      const result = compileDSL(inputPath, outputDir, {
        generateJS: options.js !== false,
        generateMD: options.md !== false
      });
      const duration = Date.now() - start;

      console.log(chalk.green.bold('✅ 编译完成!'));
      console.log(chalk.white(`服务名称: ${result.serviceName}`));
      console.log(chalk.white(`耗时: ${duration}ms`));
      console.log('');

      if (result.results.js) {
        console.log(chalk.cyan('📄 JavaScript 代码:'));
        console.log(chalk.gray(`   ${result.results.js.path}`));
        const stats = fs.statSync(result.results.js.path);
        console.log(chalk.gray(`   大小: ${(stats.size / 1024).toFixed(2)} KB`));
      }

      if (result.results.md) {
        console.log(chalk.cyan('📚 API 文档:'));
        console.log(chalk.gray(`   ${result.results.md.path}`));
        const stats = fs.statSync(result.results.md.path);
        console.log(chalk.gray(`   大小: ${(stats.size / 1024).toFixed(2)} KB`));
      }

      if (options.verbose) {
        console.log('');
        console.log(chalk.yellow('📊 编译详情:'));
        console.log(chalk.gray(`   接口数量: ${result.ast.actions.length}`));
        result.ast.actions.forEach((action, i) => {
          console.log(chalk.gray(`   ${i + 1}. ${action.name}`));
        });
      }

      console.log('');
      console.log(chalk.green.bold('🎉 全部完成!'));

    } catch (error) {
      console.error(chalk.red.bold('❌ 编译失败:'));
      console.error(chalk.red(`   ${error.message}`));
      if (options.verbose) {
        console.error(chalk.red(error.stack));
      }
      process.exit(1);
    }
  });

program
  .command('parse <input>')
  .description('解析 .dsl 文件并输出 AST')
  .option('-o, --output <file>', '输出 AST 到文件')
  .option('--pretty', '格式化 JSON 输出')
  .action((input, options) => {
    try {
      const inputPath = path.resolve(input);
      console.log(chalk.blue.bold('🔍 解析 DSL 文件:'));
      console.log(chalk.gray(`输入: ${inputPath}`));
      console.log('');

      const ast = parseDSLFile(inputPath);
      const astJson = options.pretty
        ? JSON.stringify(ast, null, 2)
        : JSON.stringify(ast);

      if (options.output) {
        const outputPath = path.resolve(options.output);
        fs.writeFileSync(outputPath, astJson, 'utf-8');
        console.log(chalk.green.bold('✅ 解析完成!'));
        console.log(chalk.gray(`AST 已保存到: ${outputPath}`));
      } else {
        console.log(chalk.yellow.bold('📋 AST 结构:'));
        console.log('');
        console.log(astJson);
      }
    } catch (error) {
      console.error(chalk.red.bold('❌ 解析失败:'));
      console.error(chalk.red(`   ${error.message}`));
      process.exit(1);
    }
  });

program
  .command('watch <input>')
  .description('监听 .dsl 文件变化，自动重新编译')
  .option('-o, --output <dir>', '输出目录', './dist')
  .option('--no-js', '不生成 JavaScript 代码')
  .option('--no-md', '不生成 Markdown 文档')
  .option('-d, --debounce <ms>', '防抖延迟(毫秒)', '300')
  .option('-v, --verbose', '显示详细信息')
  .action((input, options) => {
    const inputPath = path.resolve(input);
    const outputDir = path.resolve(options.output);
    const debounceMs = parseInt(options.debounce) || 300;

    console.log(chalk.blue.bold('👀 监听模式启动'));
    console.log(chalk.gray(`监听文件: ${inputPath}`));
    console.log(chalk.gray(`输出目录: ${outputDir}`));
    console.log(chalk.gray(`防抖延迟: ${debounceMs}ms`));
    console.log('');
    console.log(chalk.gray('按 Ctrl+C 停止监听'));
    console.log('');

    let debounceTimer = null;
    let lastMtime = 0;

    function compile() {
      try {
        const stats = fs.statSync(inputPath);
        if (stats.mtimeMs === lastMtime) return;
        lastMtime = stats.mtimeMs;

        const time = new Date().toLocaleTimeString();
        console.log(chalk.blue(`[${time}] 🔄 检测到文件变化，正在重新编译...`));

        const result = compileDSL(inputPath, outputDir, {
          generateJS: options.js !== false,
          generateMD: options.md !== false
        });

        console.log(chalk.green(`[${time}] ✅ 编译成功!`));
        if (options.verbose) {
          console.log(chalk.white(`   服务: ${result.serviceName}`));
          console.log(chalk.white(`   接口数: ${result.ast.actions.length}`));
        }
        if (result.results.js) {
          const stats = fs.statSync(result.results.js.path);
          console.log(chalk.cyan(`   📄 JS: ${path.relative(process.cwd(), result.results.js.path)} (${(stats.size / 1024).toFixed(1)} KB)`));
        }
        if (result.results.md) {
          const stats = fs.statSync(result.results.md.path);
          console.log(chalk.cyan(`   📚 MD: ${path.relative(process.cwd(), result.results.md.path)} (${(stats.size / 1024).toFixed(1)} KB)`));
        }
        console.log('');
      } catch (error) {
        console.log(chalk.red(`[${new Date().toLocaleTimeString()}] ❌ 编译失败:`));
        console.log(chalk.red(`   ${error.message}`));
        if (options.verbose) {
          console.log(chalk.red(error.stack));
        }
        console.log('');
      }
    }

    compile();

    let watcher = null;
    try {
      watcher = fs.watch(inputPath, { persistent: true }, (eventType, filename) => {
        if (eventType === 'change' || eventType === 'rename') {
          if (debounceTimer) clearTimeout(debounceTimer);
          debounceTimer = setTimeout(compile, debounceMs);
        }
      });

      watcher.on('error', (err) => {
        console.error(chalk.red('监听错误:'), err.message);
      });
    } catch (err) {
      console.error(chalk.red('无法监听文件:'), err.message);
      process.exit(1);
    }

    process.on('SIGINT', () => {
      console.log('');
      console.log(chalk.yellow('👋 停止监听中...'));
      if (watcher) watcher.close();
      if (debounceTimer) clearTimeout(debounceTimer);
      console.log(chalk.green('已停止监听'));
      process.exit(0);
    });

    process.on('SIGTERM', () => {
      if (watcher) watcher.close();
      process.exit(0);
    });
  });

program
  .command('decompile <input>')
  .description('反向转译：从 JS 代码和/或 Markdown 文档生成 .dsl 配置文件')
  .option('-o, --output <file>', '输出的 .dsl 文件路径')
  .option('--js <file>', '指定 JS 代码文件路径（自动配对时可省略）')
  .option('--md <file>', '指定 Markdown 文档路径（自动配对时可省略）')
  .option('-v, --verbose', '显示详细信息')
  .action((input, options) => {
    try {
      const inputPath = path.resolve(input);

      console.log(chalk.blue.bold('🔄 反向转译启动'));
      console.log(chalk.gray(`输入文件: ${inputPath}`));
      console.log('');

      let outputPath = options.output;
      if (!outputPath) {
        const ext = path.extname(inputPath);
        const baseName = path.basename(inputPath, ext);
        const cleanBaseName = baseName.replace(/\.api$/, '');
        outputPath = path.join(path.dirname(inputPath), `${cleanBaseName}.dsl`);
      }
      outputPath = path.resolve(outputPath);

      const start = Date.now();
      const result = decompileToFile(inputPath, outputPath, {
        js: options.js,
        md: options.md
      });
      const duration = Date.now() - start;

      console.log(chalk.green.bold('✅ 反向转译完成!'));
      console.log(chalk.white(`服务名称: ${result.service.name}`));
      console.log(chalk.white(`接口数量: ${result.service.actions.length}`));
      console.log(chalk.white(`耗时: ${duration}ms`));
      console.log('');

      const stats = fs.statSync(result.outputPath);
      console.log(chalk.cyan('📄 生成的 DSL 文件:'));
      console.log(chalk.gray(`   ${result.outputPath}`));
      console.log(chalk.gray(`   大小: ${(stats.size / 1024).toFixed(2)} KB`));
      console.log('');

      if (options.verbose) {
        console.log(chalk.yellow('📊 转译详情:'));
        result.service.actions.forEach((action, i) => {
          console.log(chalk.gray(`   ${i + 1}. ${action.name} [${action.httpMethod || '?'} ${action.path || '?'}]`));
          console.log(chalk.gray(`        输入: ${action.input.length} 个字段, 输出: ${action.output.length} 个字段`));
        });
        console.log('');
      }

      console.log(chalk.green.bold('🎉 反向转译成功!'));

    } catch (error) {
      console.error(chalk.red.bold('❌ 反向转译失败:'));
      console.error(chalk.red(`   ${error.message}`));
      if (options.verbose) {
        console.error(chalk.red(error.stack));
      }
      process.exit(1);
    }
  });

program
  .command('init')
  .description('在当前目录创建示例 DSL 文件')
  .option('-n, --name <name>', '文件名', 'example')
  .action((options) => {
    const exampleContent = `接口 示例服务
  描述: 这是一个示例 DSL 文件
  接口路径: /api/v1/example
  基础地址: https://api.example.com

  动作 示例接口
    方法: POST
    路径: /test
    描述: 示例接口描述

    输入:
      - param1: string 必填 参数1
      - param2: number 可选 参数2

    输出:
      - success: boolean 是否成功
      - message: string 结果信息
  结束
结束
`;

    const fileName = `${options.name}.dsl`;
    if (fs.existsSync(fileName)) {
      console.error(chalk.red(`❌ 文件已存在: ${fileName}`));
      process.exit(1);
    }

    fs.writeFileSync(fileName, exampleContent, 'utf-8');
    console.log(chalk.green.bold('✅ 示例文件已创建:'));
    console.log(chalk.gray(`   ${path.resolve(fileName)}`));
    console.log('');
    console.log(chalk.blue('使用以下命令编译:'));
    console.log(chalk.cyan(`   dslc compile ${fileName}`));
  });

program.parse(process.argv);

if (!process.argv.slice(2).length) {
  program.outputHelp();
}

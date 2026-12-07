import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const fail = (message) => {
    console.error('✗ ' + message);
    process.exitCode = 1;
};
const pass = (message) => console.log('✓ ' + message);

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const importMapMatch = html.match(/<script type="importmap">([\s\S]*?)<\/script>/);
if (!importMapMatch) fail('index.html 缺少 import map');
else {
    try {
        const map = JSON.parse(importMapMatch[1]);
        for (const key of ['three', 'three/addons/', '@mediapipe/tasks-vision']) {
            if (!map.imports?.[key]) fail('import map 缺少 ' + key);
        }
        pass('import map JSON 与核心依赖映射有效');
    } catch (error) {
        fail('import map JSON 无效：' + error.message);
    }
}

for (const asset of ['css/style.css', 'js/main.js']) {
    if (fs.existsSync(path.join(root, asset))) pass('入口资源存在：' + asset);
    else fail('入口资源缺失：' + asset);
}

const jsDir = path.join(root, 'js');
const jsFiles = fs.readdirSync(jsDir).filter((name) => name.endsWith('.js'));
for (const name of jsFiles) {
    const file = path.join(jsDir, name);
    const source = fs.readFileSync(file, 'utf8');
    const syntax = spawnSync(process.execPath, ['--input-type=module', '--check'], {
        input: source,
        encoding: 'utf8',
    });
    if (syntax.status !== 0) fail(name + ' 语法检查失败：' + syntax.stderr);
    else pass(name + ' ES module 语法通过');

    const imports = source.matchAll(/(?:from\s*|import\s*)['"]((?:\.{1,2})\/[^'"]+)['"]/g);
    for (const match of imports) {
        const target = path.resolve(jsDir, match[1]);
        if (!fs.existsSync(target)) fail(name + ' 引用了不存在的文件：' + match[1]);
    }
}

const ui = fs.readFileSync(path.join(jsDir, 'ui.js'), 'utf8');
for (const match of ui.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)) {
    if (!html.includes('id="' + match[1] + '"')) fail('index.html 缺少 UI 元素：' + match[1]);
}
pass('UI 代码引用的 HTML 元素均存在');

const mainSource = fs.readFileSync(path.join(jsDir, 'main.js'), 'utf8');
if (!mainSource.includes('initGestures') && !mainSource.includes('./gestures.js')) {
    pass('展示版不初始化摄像头或手势识别');
} else fail('展示版仍然引用手势识别');

if (!html.includes('replay-btn') || !html.includes('snow-btn') || !html.includes('source-btn')) {
    fail('展示页缺少 Replay / Snow+ / 下载源码控件');
} else pass('展示页包含 Replay、Snow+ 与下载源码控件');

const capture = fs.readFileSync(path.join(jsDir, 'capture.js'), 'utf8');
if (capture.includes("window.open('about:blank'") && ui.includes('openSaveWindow()')) {
    pass('图片导出在异步处理前同步打开 iOS 保存窗口');
} else fail('iOS 图片导出缺少同步窗口处理');

if (process.exitCode) process.exit(process.exitCode);
console.log('全部静态冒烟检查通过。注意：这不替代真实浏览器、摄像头和 iPhone 实机测试。');

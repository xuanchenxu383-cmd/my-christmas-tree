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
        for (const key of ['three', 'three/addons/']) {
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

const main = fs.readFileSync(path.join(jsDir, 'main.js'), 'utf8');
for (const id of ['canvas-container', 'replay-btn']) {
    if (!html.includes('id="' + id + '"')) fail('展示页面缺少元素：' + id);
}
if (html.includes('id="snow-btn"') || html.includes('下载源码') || html.includes('id="webcam"')) {
    fail('简洁展示页不应出现旧版控制项或摄像头界面');
} else pass('展示页只保留画布与 Replay，没有旧版控制项');

if (main.includes("from './gestures.js'") || main.includes('initGestures(')) {
    fail('无手势展示模式不应加载摄像头或手势识别');
} else pass('展示版不加载摄像头或手势识别');

const htmlLower = html.toLowerCase();
if (htmlLower.includes('@mediapipe/tasks-vision') || htmlLower.includes('id="webcam"')) {
    fail('纯展示版不应加载 MediaPipe 或摄像头元素');
} else pass('HTML 不包含 MediaPipe 或摄像头界面');

if (!html.includes('Pink Nebula') || !html.includes('PINK NEBULA')) {
    fail('页面缺少 Pink Nebula 品牌标题');
} else pass('页面标题与副标题均为 Pink Nebula');


if (process.exitCode) process.exit(process.exitCode);
console.log('全部静态冒烟检查通过。注意：这不替代真实浏览器、摄像头和 iPhone 实机测试。');

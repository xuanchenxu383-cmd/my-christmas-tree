/**
 * 纯展示版入口：不请求摄像头、不加载 MediaPipe、不使用手势。
 * 自动旋转冰雪圣诞树，播放飘雪和灯光动画。
 */
import { CONFIG, applyQuality } from './config.js';
import { initScene, composer, controls, mainGroup, clock } from './scene.js';
import { createTree, createDust, updateStar } from './tree.js';
import { createSnow, updateSnow, toggleSnowIntensity } from './snow.js';
import { updateParticles } from './particle.js';
import { initUI } from './ui.js';

function boot() {
    const tier = applyQuality();
    console.info(`[winter-tree] quality: ${tier}`);

    initScene();
    createTree();
    createDust();
    createSnow();

    initUI({
        onReplay: replayAnimation,
        onSnowToggle: toggleSnowIntensity,
    });

    animate();
    const loader = document.getElementById('loader');
    requestAnimationFrame(() => loader?.classList.add('loaded'));
    setTimeout(() => loader?.remove(), 1100);
}

function replayAnimation() {
    mainGroup.rotation.set(0, 0, 0);
    mainGroup.scale.setScalar(1);
    controls.reset();
    clock.elapsedTime = 0;
}

function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);

    mainGroup.rotation.y += dt * 0.055;
    mainGroup.rotation.x = Math.sin(clock.elapsedTime * 0.16) * 0.018;

    mainGroup.updateMatrixWorld(true);
    updateParticles(dt, 'TREE', null);
    updateSnow(dt);
    updateStar();

    controls.update();
    composer.render();
}

boot();
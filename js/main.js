/**
 * 静态展示模式：不请求摄像头、不加载 MediaPipe、不需要手势。
 * 仅保留自动旋转、飘雪、Replay 和 Snow+ 控制。
 */
import { CONFIG, STATE, applyQuality } from './config.js';
import { initScene, composer, controls, mainGroup, clock } from './scene.js';
import { createTree, createDust, updateStar } from './tree.js';
import { createSnow, updateSnow, setSnowBoost } from './snow.js';
import { updateParticles } from './particle.js';

function boot() {
    applyQuality();
    STATE.mode = 'TREE';
    STATE.focusTarget = null;
    STATE.hand.detected = false;

    initScene();
    createTree();
    createDust();
    createSnow();
    initShowcaseControls();

    animate();
    const loader = document.getElementById('loader');
    if (loader) {
        loader.style.opacity = '0';
        setTimeout(() => loader.remove(), 650);
    }
}

function initShowcaseControls() {
    const replay = document.getElementById('replay-btn');
    const snow = document.getElementById('snow-btn');
    let snowBoosted = false;

    replay?.addEventListener('click', () => {
        STATE.rotation.x = 0;
        STATE.rotation.y = 0;
        mainGroup.rotation.set(0, 0, 0);
        controls.reset();
        replay.classList.add('pressed');
        setTimeout(() => replay.classList.remove('pressed'), 450);
    });

    snow?.addEventListener('click', () => {
        snowBoosted = !snowBoosted;
        setSnowBoost(snowBoosted);
        snow.textContent = snowBoosted ? 'Snow ✓' : 'Snow +';
        snow.setAttribute('aria-pressed', String(snowBoosted));
    });
}

function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.08);

    if (!STATE.userControllingCamera) {
        STATE.rotation.y += 0.075 * dt;
        mainGroup.rotation.y = STATE.rotation.y;
    }

    mainGroup.updateMatrixWorld(true);
    updateParticles(dt, 'TREE', null);
    updateSnow(dt);
    updateStar();
    controls.update();
    composer.render();
}

boot();

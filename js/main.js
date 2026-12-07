/**
 * 自动展示：光点轨迹 → 粉色星云 → 粒子树 → 螺旋光带与爱心。
 * 不启用摄像头、手势识别或额外操作按钮。
 */
import { STATE, applyQuality } from './config.js';
import { initScene, composer, mainGroup, clock } from './scene.js';
import { createTree, createDust, updateStar } from './tree.js';
import { updateParticles } from './particle.js';

function boot() {
    applyQuality();
    STATE.mode = 'TREE';
    STATE.focusTarget = null;
    STATE.hand.detected = false;
    initScene();
    createTree();
    createDust();
    animate();
    const loader = document.getElementById('loader');
    if (loader) {
        loader.style.opacity = '0';
        setTimeout(() => loader.remove(), 650);
    }
}

function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.06);
    const t = clock.elapsedTime;
    const mode = t < 1.75 ? 'INTRO' : t < 3.55 ? 'NEBULA' : 'TREE';
    updateParticles(dt, mode, null);
    updateStar();
    mainGroup.rotation.y = Math.sin(t * 0.16) * 0.018;
    mainGroup.updateMatrixWorld(true);
    composer.render();

    const greeting = document.getElementById('greeting');
    if (greeting) greeting.classList.toggle('visible', t > 7.8);
}
boot();

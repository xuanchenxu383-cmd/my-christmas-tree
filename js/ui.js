/**
 * 简洁展示控制：重播动画与切换降雪强度。
 */
export function initUI({ onReplay, onSnowToggle }) {
    const replay = document.getElementById('replay-btn');
    const snow = document.getElementById('snow-btn');

    replay?.addEventListener('click', () => {
        onReplay?.();
        replay.classList.remove('pressed');
        void replay.offsetWidth;
        replay.classList.add('pressed');
    });

    snow?.addEventListener('click', () => {
        const enabled = onSnowToggle?.();
        snow.classList.toggle('active', enabled);
        snow.textContent = enabled ? 'Snow +' : 'Snow';
    });
}
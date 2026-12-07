/**
 * MediaPipe 手势识别。
 * 先请求并启动摄像头，再加载模型；模型失败时保留摄像头预览并显示明确状态。
 */
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { CONFIG, STATE } from './config.js';
import { particleSystem } from './particle.js';
import { setStatus, setDebug } from './ui.js';

const WASM_PATH = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm';
const MODEL_PATH =
    'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const MODE_LABEL = {
    TREE: '握拳 · 聚成树',
    SCATTER: '张开 · 星云',
    FOCUS: '捏合 · 看照片',
};
const ERROR_LIMIT = 30;
const LOAD_TIMEOUT_MS = 45000;

let handLandmarker = null;
let video = null;
let lastVideoTime = -1;
let consecutiveErrors = 0;

export async function initGestures() {
    video = document.getElementById('webcam');

    // 摄像头先启动，避免模型 CDN 卡住时用户看到黑色预览框。
    if (!navigator.mediaDevices?.getUserMedia) {
        disableWebcamUI('当前浏览器不支持摄像头 · 可用鼠标操作');
        return false;
    }

    let stream;
    try {
        setStatus('正在请求摄像头权限…');
        stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: {
                facingMode: 'user',
                width: { ideal: 640 },
                height: { ideal: 480 },
                frameRate: { ideal: 24, max: 30 },
            },
        });
        video.srcObject = stream;
        video.muted = true;
        video.playsInline = true;
        await video.play();
        setStatus('摄像头已开启 · 正在加载手势模型…');
    } catch (err) {
        console.warn('[tree] 摄像头启动失败', err);
        stream?.getTracks().forEach((track) => track.stop());
        disableWebcamUI(cameraErrorMessage(err));
        return false;
    }

    try {
        const vision = await withTimeout(
            FilesetResolver.forVisionTasks(WASM_PATH),
            LOAD_TIMEOUT_MS,
            'MediaPipe 运行文件加载超时'
        );

        const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
            (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
        const firstDelegate = isIOS ? 'CPU' : 'GPU';
        const secondDelegate = isIOS ? 'GPU' : 'CPU';

        const create = (delegate) => withTimeout(
            HandLandmarker.createFromOptions(vision, {
                baseOptions: { modelAssetPath: MODEL_PATH, delegate },
                runningMode: 'VIDEO',
                numHands: 1,
            }),
            LOAD_TIMEOUT_MS,
            '手势模型下载或初始化超时'
        );

        try {
            handLandmarker = await create(firstDelegate);
        } catch (firstError) {
            console.warn(`[tree] ${firstDelegate} 初始化失败，尝试 ${secondDelegate}`, firstError);
            handLandmarker = await create(secondDelegate);
        }

        video.addEventListener('loadeddata', predictWebcam, { once: true });
        // play() 已经启动；若 loadeddata 在监听器注册前发生，立即开始识别。
        if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
            predictWebcam();
        }
        setStatus('摄像头已开启 · 伸手试试');
        return true;
    } catch (err) {
        console.warn('[tree] 手势模型加载失败', err);
        setStatus(modelErrorMessage(err));
        // 保留摄像头预览，用户仍可看到权限是否成功；鼠标/触屏控制不受影响。
        return false;
    }
}

function withTimeout(promise, ms, message) {
    return Promise.race([
        promise,
        new Promise((_, reject) => setTimeout(() => reject(new Error(message)), ms)),
    ]);
}

function cameraErrorMessage(err) {
    if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        return '摄像头权限未允许 · 请在 Safari 设置中允许';
    }
    if (err?.name === 'NotFoundError') return '没有找到可用摄像头';
    if (err?.name === 'NotReadableError') return '摄像头正被其他应用占用';
    return `摄像头启动失败：${err?.name || '未知错误'}`;
}

function modelErrorMessage(err) {
    const message = err?.message || '';
    if (message.includes('超时')) return '手势模型加载超时 · 请检查网络后刷新';
    return '手势模型加载失败 · 请检查网络后刷新';
}

function disableWebcamUI(message) {
    const wrapper = document.getElementById('webcam-wrapper');
    if (wrapper) wrapper.style.display = 'none';
    setStatus(message);
}

function predictWebcam() {
    requestAnimationFrame(predictWebcam);

    if (!handLandmarker || !video || video.currentTime === lastVideoTime) return;
    lastVideoTime = video.currentTime;

    try {
        processGestures(handLandmarker.detectForVideo(video, performance.now()));
    } catch (err) {
        if (++consecutiveErrors === ERROR_LIMIT) {
            console.warn(`[tree] 手势识别连续 ${ERROR_LIMIT} 帧出错`, err);
            setStatus('手势识别异常 · 可用鼠标操作');
        }
        return;
    }

    consecutiveErrors = 0;
}

function processGestures(result) {
    if (!result.landmarks?.length) {
        STATE.hand.detected = false;
        setStatus('未检测到手');
        setDebug('—');
        return;
    }

    const lm = result.landmarks[0];
    const wrist = lm[0];
    const middleMCP = lm[9];
    const handSize = Math.hypot(middleMCP.x - wrist.x, middleMCP.y - wrist.y);
    if (handSize < CONFIG.gestures.minHandSize) {
        STATE.hand.detected = false;
        return;
    }

    STATE.hand.detected = true;
    STATE.hand.x = -(middleMCP.x - 0.5) * 2;
    STATE.hand.y = (middleMCP.y - 0.5) * 2;

    const tips = [lm[8], lm[12], lm[16], lm[20]];
    const avgTipDist =
        tips.reduce((sum, t) => sum + Math.hypot(t.x - wrist.x, t.y - wrist.y), 0) / tips.length;
    const extensionRatio = avgTipDist / handSize;
    const pinchRatio = Math.hypot(lm[4].x - lm[8].x, lm[4].y - lm[8].y) / handSize;

    setDebug(
        `size ${handSize.toFixed(3)} · ext ${extensionRatio.toFixed(2)} · pinch ${pinchRatio.toFixed(2)}`
    );

    const g = CONFIG.gestures;
    if (extensionRatio < g.fistExtensionRatio) {
        STATE.mode = 'TREE';
        STATE.focusTarget = null;
    } else if (pinchRatio < g.pinchRatio) {
        if (STATE.mode !== 'FOCUS') {
            STATE.mode = 'FOCUS';
            const photos = particleSystem.filter((p) => p.type === 'PHOTO');
            STATE.focusTarget = photos.length
                ? photos[Math.floor(Math.random() * photos.length)].mesh
                : null;
        }
    } else if (extensionRatio > g.openExtensionRatio) {
        STATE.mode = 'SCATTER';
        STATE.focusTarget = null;
    }

    setStatus(MODE_LABEL[STATE.mode] ?? STATE.mode);
}

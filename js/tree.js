/** 粉色星云粒子圣诞树：细密发光枝条、粉色螺旋灯带与发光树顶。 */
import * as THREE from 'three';
import { CONFIG, STATE } from './config.js';
import { mainGroup, camera, clock } from './scene.js';
import { Particle, particleSystem, registerInstancedMesh } from './particle.js';

let star = null;
let icyStructure = null;

export function createTree() {
    icyStructure = new THREE.Group();
    mainGroup.add(icyStructure);

    // Keep the tree made from particles, with one fine pink spiral of light around it.
    createLightRibbons();

    // 轻盈的小型球饰，避免原版大方块造成的粗糙感。
    const kinds = [
        { type: 'GOLD_SPHERE', color: 0xff8fce, weight: 0.42, size: 0.095 },
        { type: 'ICE_SPHERE', color: 0xffc9eb, weight: 0.30, size: 0.075 },
        { type: 'PEARL', color: 0xfff4fb, weight: 0.20, size: 0.065 },
        { type: 'RED', color: 0xf05bb3, weight: 0.08, size: 0.085 },
    ];
    const counts = kinds.map((k) => Math.round(CONFIG.particles.count * k.weight));
    counts[0] += CONFIG.particles.count - counts.reduce((a, b) => a + b, 0);

    kinds.forEach((kind, index) => {
        const total = counts[index];
        const geometry = new THREE.SphereGeometry(1, 12, 10);
        const material = new THREE.MeshStandardMaterial({
            color: kind.color,
            metalness: kind.type === 'PEARL' ? 0.12 : 0.72,
            roughness: kind.type === 'PEARL' ? 0.28 : 0.2,
            emissive: kind.color,
            emissiveIntensity: kind.type === 'ICE_SPHERE' ? 0.16 : 0.08,
        });
        const instanced = makeInstancedMesh(geometry, material, total);
        for (let i = 0; i < total; i++) {
            const holder = new THREE.Object3D();
            holder.scale.setScalar(kind.size * (0.72 + Math.random() * 0.62));
            holder.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
            particleSystem.push(new Particle(holder, kind.type, false, { mesh: instanced, index: i }));
        }
    });

    star = createStar();
    mainGroup.add(star);
}

function createFrostBranches() {
    const positions = [];
    const h = CONFIG.particles.treeHeight;
    const radius = CONFIG.particles.treeRadius;
    const levels = 92;
    const around = 48;

    // Dense icy branch skeleton and short needles create a soft, feathery fir silhouette.
    for (let row = 0; row < levels; row++) {
        const t = row / (levels - 1);
        const y = h * (0.46 - t * 0.91);
        const r = Math.max(0.12, radius * Math.pow(1 - t, 0.92));
        for (let branch = 0; branch < around; branch++) {
            const angle = (branch / around) * Math.PI * 2 + row * 0.17;
            const ca = Math.cos(angle), sa = Math.sin(angle);
            const root = new THREE.Vector3(ca * r * 0.06, y + 0.18, sa * r * 0.06);
            const tip = new THREE.Vector3(ca * r, y - 0.12 - (1 - t) * 0.52, sa * r);
            positions.push(...root.toArray(), ...tip.toArray());

            for (let n = 0; n < 11; n++) {
                const f = 0.18 + n * 0.071;
                const x = THREE.MathUtils.lerp(root.x, tip.x, f);
                const py = THREE.MathUtils.lerp(root.y, tip.y, f);
                const z = THREE.MathUtils.lerp(root.z, tip.z, f);
                const side = (n % 2 ? 1 : -1) * (0.18 + Math.random() * 0.16);
                const len = (0.22 + Math.random() * 0.32) * (1 - t * 0.38);
                const up = 0.10 + Math.random() * 0.20;
                const dx = -sa * side + ca * len * 0.34;
                const dz = ca * side + sa * len * 0.34;
                positions.push(x, py, z, x + dx, py - len * 0.38 + up, z + dz);
                positions.push(x, py, z, x - dx * 0.72, py - len * 0.24 + up * 0.7, z - dz * 0.72);
            }
        }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const branches = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
        color: 0xffb9e5, transparent: true, opacity: 0.42,
        blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    branches.frustumCulled = false;
    icyStructure.add(branches);

    const innerGlow = new THREE.Mesh(
        new THREE.ConeGeometry(radius * 0.76, h * 0.94, 56, 1, true),
        new THREE.MeshBasicMaterial({
            color: 0xd83b9a, transparent: true, opacity: 0.035,
            side: THREE.DoubleSide, depthWrite: false,
        })
    );
    icyStructure.add(innerGlow);
}
function createLightRibbons() {
    const h = CONFIG.particles.treeHeight;
    const radius = CONFIG.particles.treeRadius;
    for (const spec of [
        { color: 0xff8bd1, width: 0.055, turns: 4.4, phase: 0 },
        { color: 0xffd8f0, width: 0.025, turns: 4.4, phase: Math.PI * 0.22 },
    ]) {
        const points = [];
        const steps = 260;
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const y = h * (0.43 - t * 0.88);
            const r = Math.max(0.18, radius * (1 - t) * 1.04);
            const a = t * Math.PI * 2 * spec.turns + spec.phase;
            points.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
        }
        const curve = new THREE.CatmullRomCurve3(points);
        const tube = new THREE.Mesh(
            new THREE.TubeGeometry(curve, steps, spec.width, 6, false),
            new THREE.MeshBasicMaterial({
                color: spec.color,
                transparent: true,
                opacity: spec.color === 0xff8bd1 ? 0.78 : 0.58,
            })
        );
        icyStructure.add(tube);
    }
}

function createGifts() {
    const gifts = [
        [-4.3, -12.1, 1.0, 1.25, 0x102c4d],
        [-2.2, -12.35, 2.0, 1.0, 0xe6edf2],
        [0.3, -12.2, 1.3, 1.35, 0x173c60],
        [2.8, -12.15, 1.1, 1.1, 0xe8e5df],
        [4.1, -12.25, 2.2, 0.95, 0x142e4b],
    ];
    for (const [x, y, z, size, color] of gifts) {
        const box = new THREE.Mesh(
            new THREE.BoxGeometry(size, size * 0.72, size * 0.82),
            new THREE.MeshStandardMaterial({ color, metalness: 0.28, roughness: 0.42 })
        );
        box.position.set(x, y, z);
        icyStructure.add(box);

        const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xd9bd7c, metalness: 0.8, roughness: 0.25 });
        const band = new THREE.Mesh(new THREE.BoxGeometry(size * 0.13, size * 0.74, size * 0.84), ribbonMat);
        band.position.copy(box.position);
        icyStructure.add(band);
        const cross = new THREE.Mesh(new THREE.BoxGeometry(size * 1.02, size * 0.12, size * 0.14), ribbonMat);
        cross.position.set(x, y + size * 0.38, z);
        icyStructure.add(cross);
    }
}

function makeInstancedMesh(geometry, material, count) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mainGroup.add(mesh);
    return registerInstancedMesh(mesh);
}

export function updateStar() {
    if (star) {
        star.lookAt(camera.position);
        star.material.emissiveIntensity = 1.0 + 0.3 * Math.sin(clock.elapsedTime * 1.5);
    }
    // 散开时隐藏固定树枝和灯带，让粒子云的手势效果保持清楚。
    if (icyStructure) icyStructure.visible = STATE.mode !== 'SCATTER' && clock.elapsedTime > 2.8;
}

function createStar() {
    // A luminous pink heart, matching the topper in the reference video.
    const shape = new THREE.Shape();
    shape.moveTo(0, -1.05);
    shape.bezierCurveTo(-0.35, -0.72, -1.35, -0.05, -1.28, 0.72);
    shape.bezierCurveTo(-1.2, 1.42, -0.32, 1.5, 0, 0.82);
    shape.bezierCurveTo(0.32, 1.5, 1.2, 1.42, 1.28, 0.72);
    shape.bezierCurveTo(1.35, -0.05, 0.35, -0.72, 0, -1.05);
    const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: 0.22, bevelEnabled: true, bevelThickness: 0.12,
        bevelSize: 0.1, bevelSegments: 4, curveSegments: 20,
    });
    geometry.center();
    const material = new THREE.MeshStandardMaterial({
        color: 0xffb6e0, emissive: 0xff4eae, emissiveIntensity: 2.3,
        metalness: 0.35, roughness: 0.16,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(0, CONFIG.particles.treeHeight / 2 + 1.05, 0);
    mesh.scale.setScalar(0.72);
    return mesh;
}

export function createDust() {
    const count = CONFIG.particles.dustCount;
    if (!count) return;
    const geometry = new THREE.TetrahedronGeometry(0.055, 0);
    const material = new THREE.MeshBasicMaterial({
        color: 0xffa8dd, transparent: true, opacity: 0.82,
        blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const instanced = makeInstancedMesh(geometry, material, count);
    for (let i = 0; i < count; i++) {
        const holder = new THREE.Object3D();
        holder.scale.setScalar(0.5 + Math.random());
        particleSystem.push(new Particle(holder, 'DUST', true, { mesh: instanced, index: i }));
    }
}

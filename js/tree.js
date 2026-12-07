/**
 * 冰雪圣诞树：细密霜枝、冰蓝/香槟金螺旋灯带、树顶星星与礼物盒。
 * 树体装饰粒子仍由 Particle 系统驱动，握拳/张手/捏合交互保持兼容。
 */
import * as THREE from 'three';
import { CONFIG, STATE } from './config.js';
import { mainGroup, camera, clock } from './scene.js';
import { Particle, particleSystem, registerInstancedMesh } from './particle.js';

let star = null;
let icyStructure = null;

export function createTree() {
    icyStructure = new THREE.Group();
    mainGroup.add(icyStructure);

    createFrostBranches();
    createLightRibbons();
    createGifts();

    // 轻盈的小型球饰，避免原版大方块造成的粗糙感。
    const kinds = [
        { type: 'GOLD_SPHERE', color: 0xe9c77b, weight: 0.48, size: 0.22 },
        { type: 'ICE_SPHERE', color: 0xc9e7ff, weight: 0.34, size: 0.18 },
        { type: 'PEARL', color: 0xf4f2eb, weight: 0.13, size: 0.15 },
        { type: 'RED', color: 0x9f2639, weight: 0.05, size: 0.19 },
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
    const levels = 76;
    const around = 38;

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
        color: 0xeaf5ff, transparent: true, opacity: 0.82,
        blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    branches.frustumCulled = false;
    icyStructure.add(branches);

    const innerGlow = new THREE.Mesh(
        new THREE.ConeGeometry(radius * 0.76, h * 0.94, 56, 1, true),
        new THREE.MeshBasicMaterial({
            color: 0x9dc9eb, transparent: true, opacity: 0.075,
            side: THREE.DoubleSide, depthWrite: false,
        })
    );
    icyStructure.add(innerGlow);
}
function createLightRibbons() {
    const h = CONFIG.particles.treeHeight;
    const radius = CONFIG.particles.treeRadius;
    for (const spec of [
        { color: 0xa9ddff, width: 0.075, turns: 4.1, phase: 0 },
        { color: 0xe9c77b, width: 0.035, turns: 4.1, phase: Math.PI * 0.22 },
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
                opacity: spec.color === 0xa9ddff ? 0.9 : 0.72,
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
    if (icyStructure) icyStructure.visible = STATE.mode !== 'SCATTER';
}

function createStar() {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 + Math.PI / 2;
        const r = i % 2 === 0 ? 1.45 : 0.66;
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        if (i === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
    }
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: 0.28, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 3,
    });
    geometry.center();
    const material = new THREE.MeshStandardMaterial({
        color: 0xfff0bd, emissive: 0xffd778, emissiveIntensity: 1.25,
        metalness: 0.72, roughness: 0.12,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(0, CONFIG.particles.treeHeight / 2 + 1.2, 0);
    return mesh;
}

export function createDust() {
    const count = CONFIG.particles.dustCount;
    if (!count) return;
    const geometry = new THREE.TetrahedronGeometry(0.055, 0);
    const material = new THREE.MeshBasicMaterial({
        color: 0xd7edff, transparent: true, opacity: 0.72,
        blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const instanced = makeInstancedMesh(geometry, material, count);
    for (let i = 0; i < count; i++) {
        const holder = new THREE.Object3D();
        holder.scale.setScalar(0.5 + Math.random());
        particleSystem.push(new Particle(holder, 'DUST', true, { mesh: instanced, index: i }));
    }
}

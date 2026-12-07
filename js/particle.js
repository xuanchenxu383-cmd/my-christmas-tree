import * as THREE from 'three';
import { CONFIG } from './config.js';
import { camera, mainGroup, clock } from './scene.js';
import { damp } from './utils.js';

const _tmpScale = new THREE.Vector3();
const _tmpTarget = new THREE.Vector3();
const _invMatrix = new THREE.Matrix4();
const FOCUS_WORLD_POS = new THREE.Vector3(0, 2, 35);
export const particleSystem = [];
export const instancedMeshes = [];

export function registerInstancedMesh(mesh) { instancedMeshes.push(mesh); return mesh; }

export class Particle {
    constructor(mesh, type, isDust = false, instanced = null) {
        this.mesh = mesh; this.type = type; this.isDust = isDust; this.instanced = instanced;
        this.posTree = new THREE.Vector3();
        this.posNebula = new THREE.Vector3();
        this.posScatter = new THREE.Vector3();
        this.baseScale = mesh.scale.x;
        const speedMult = type === 'PHOTO' ? 0.3 : 2.0;
        this.spinSpeed = new THREE.Vector3((Math.random() - 0.5) * speedMult,(Math.random() - 0.5) * speedMult,(Math.random() - 0.5) * speedMult);
        this.calculatePositions();
        this.mesh.position.copy(this.posNebula);
        this.mesh.scale.setScalar(0);
    }
    calculatePositions() {
        this.randomizeScatterPosition(this.isDust ? 12 : 8, this.isDust ? 20 : 12);
        const a = Math.random() * Math.PI * 2, r = 2.1 + Math.random() * 6.4;
        this.posNebula.set(Math.cos(a) * r, -11.4 + (Math.random() - 0.5) * 0.75, Math.sin(a) * r * 0.48);
        if (this.type === 'PHOTO') { this.posTree.set(0, 0, 0); return; }
        const h = CONFIG.particles.treeHeight, t = Math.pow(Math.random(), 0.82);
        const y = t * h - h / 2, taper = Math.pow(1 - t, 0.9);
        const layer = Math.floor(t * 7);
        const scallop = 0.83 + 0.17 * Math.sin(layer * Math.PI * 2 / 7 + 0.35);
        const aTree = Math.random() * Math.PI * 2 + t * 15;
        const outer = CONFIG.particles.treeRadius * taper * scallop;
        const rTree = outer * (0.42 + Math.pow(Math.random(), 0.7) * 0.58);
        const feather = (Math.random() - 0.5) * (0.35 + taper * 0.5);
        this.posTree.set(Math.cos(aTree) * rTree, y + feather, Math.sin(aTree) * rTree);
    }
    randomizeScatterPosition(minR, spread) {
        const r = minR + Math.random() * spread, theta = Math.random() * Math.PI * 2, phi = Math.acos(2 * Math.random() - 1);
        this.posScatter.set(r * Math.sin(phi) * Math.cos(theta),r * Math.sin(phi) * Math.sin(theta),r * Math.cos(phi));
    }
    update(dt, mode, focusTargetMesh) {
        const isFocused = mode === 'FOCUS' && this.mesh === focusTargetMesh;
        let target;
        if (mode === 'INTRO' || mode === 'NEBULA') target = this.posNebula;
        else if (isFocused) { _invMatrix.copy(mainGroup.matrixWorld).invert(); target = _tmpTarget.copy(FOCUS_WORLD_POS).applyMatrix4(_invMatrix); }
        else if (mode === 'SCATTER' || mode === 'FOCUS') target = this.posScatter;
        else target = this.posTree;
        this.mesh.position.lerp(target, damp(mode === 'TREE' ? 2.2 : 3.0, dt));
        if (mode === 'SCATTER') {
            this.mesh.rotation.x += this.spinSpeed.x * dt; this.mesh.rotation.y += this.spinSpeed.y * dt; this.mesh.rotation.z += this.spinSpeed.z * dt;
        } else if (mode === 'TREE' && this.type !== 'PHOTO') {
            const k = damp(1.0, dt);
            this.mesh.rotation.x = THREE.MathUtils.lerp(this.mesh.rotation.x, 0, k);
            this.mesh.rotation.z = THREE.MathUtils.lerp(this.mesh.rotation.z, 0, k);
            this.mesh.rotation.y += 0.12 * dt;
        }
        if (isFocused) this.mesh.lookAt(camera.position);
        this.mesh.scale.lerp(_tmpScale.setScalar(this.targetScale(mode, isFocused)), damp(5.0, dt));
        if (this.instanced) { this.mesh.updateMatrix(); this.instanced.mesh.setMatrixAt(this.instanced.index, this.mesh.matrix); }
    }
    targetScale(mode, isFocused) {
        if (mode === 'INTRO') return 0;
        if (mode === 'NEBULA') {
            const fade = THREE.MathUtils.clamp((clock.elapsedTime - 1.72) / 0.85, 0, 1);
            return this.baseScale * fade * (this.isDust ? 0.82 : 1.0);
        }
        if (this.isDust) return this.baseScale * (0.72 + 0.22 * Math.sin(clock.elapsedTime * 2.1 + this.mesh.id));
        if (mode === 'SCATTER' && this.type === 'PHOTO') return this.baseScale * 2.5;
        if (mode === 'FOCUS') return isFocused ? 4.5 : this.baseScale * 0.8;
        return this.baseScale;
    }
}
export function updateParticles(dt, mode, focusTarget) {
    for (const p of particleSystem) p.update(dt, mode, focusTarget);
    for (const m of instancedMeshes) m.instanceMatrix.needsUpdate = true;
}
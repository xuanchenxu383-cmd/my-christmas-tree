import * as THREE from 'three';
import { CONFIG } from './config.js';
import { scene, mainGroup, camera, clock } from './scene.js';
import { Particle, particleSystem, registerInstancedMesh } from './particle.js';

let heart = null, ribbonGroup = null, introOrb = null, introTrail = null, introCurve = null, nebulaCloud = null;

export function createTree() {
    createIntroLight();
    createNebulaCloud();
    createLightRibbons();
    const kinds = [
        { type: 'PINK_CORE', color: 0xff8fce, weight: 0.43, size: 0.080 },
        { type: 'ROSE_LIGHT', color: 0xffc9eb, weight: 0.32, size: 0.068 },
        { type: 'PEARL', color: 0xfff4fb, weight: 0.18, size: 0.058 },
        { type: 'HOT_PINK', color: 0xf05bb3, weight: 0.07, size: 0.070 },
    ];
    const counts = kinds.map(k => Math.round(CONFIG.particles.count * k.weight));
    counts[0] += CONFIG.particles.count - counts.reduce((a,b) => a+b, 0);
    kinds.forEach((kind, index) => {
        const geometry = new THREE.SphereGeometry(1, 8, 7);
        const material = new THREE.MeshBasicMaterial({ color: kind.color, transparent: true, opacity: kind.type === 'PEARL' ? 0.88 : 0.96, blending: THREE.AdditiveBlending, depthWrite: false });
        const mesh = makeInstancedMesh(geometry, material, counts[index]);
        for (let i=0;i<counts[index];i++) {
            const holder = new THREE.Object3D();
            holder.scale.setScalar(kind.size * (0.7 + Math.random()));
            particleSystem.push(new Particle(holder, kind.type, false, { mesh, index:i }));
        }
    });
    heart = createHeart(); heart.visible = false; mainGroup.add(heart);
}
function createIntroLight() {
    introCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-7.5,-5,0), new THREE.Vector3(-2.8,-3.7,.2),
        new THREE.Vector3(3.6,-2,.1), new THREE.Vector3(-3.2,.2,0),
        new THREE.Vector3(2,2.5,0), new THREE.Vector3(.2,6.2,0)
    ]);
    introTrail = new THREE.Mesh(new THREE.TubeGeometry(introCurve,180,.026,5,false),new THREE.MeshBasicMaterial({color:0xffa4df,transparent:true,opacity:.62,blending:THREE.AdditiveBlending,depthWrite:false}));
    mainGroup.add(introTrail);
    introOrb = new THREE.Mesh(new THREE.SphereGeometry(.22,16,12),new THREE.MeshBasicMaterial({color:0xffd5f0,blending:THREE.AdditiveBlending}));
    introOrb.add(new THREE.Mesh(new THREE.SphereGeometry(.62,16,12),new THREE.MeshBasicMaterial({color:0xff78c8,transparent:true,opacity:.24,blending:THREE.AdditiveBlending,depthWrite:false})));
    mainGroup.add(introOrb);
}
function createNebulaCloud() {
    const count=2600, positions=new Float32Array(count*3), colors=new Float32Array(count*3), color=new THREE.Color();
    for(let i=0;i<count;i++){
        const a=Math.random()*Math.PI*2,r=1.2+Math.random()*7.4;
        positions[i*3]=Math.cos(a)*r; positions[i*3+1]=-11.35+(Math.random()-.5); positions[i*3+2]=Math.sin(a)*r*.5;
        color.setHSL(.88+Math.random()*.035,.7,.62+Math.random()*.25);
        colors[i*3]=color.r;colors[i*3+1]=color.g;colors[i*3+2]=color.b;
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(positions,3));g.setAttribute('color',new THREE.BufferAttribute(colors,3));
    nebulaCloud=new THREE.Points(g,new THREE.PointsMaterial({size:.13,vertexColors:true,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false}));
    mainGroup.add(nebulaCloud);
}
function createLightRibbons() {
    ribbonGroup=new THREE.Group();
    const h=CONFIG.particles.treeHeight,radius=CONFIG.particles.treeRadius;
    for(const spec of [{color:0xff83cf,width:.06,turns:4.35,phase:0,opacity:.78},{color:0xffd7ef,width:.022,turns:4.35,phase:.18,opacity:.68}]){
        const points=[],steps=420;
        for(let i=0;i<=steps;i++){const t=i/steps,y=h*(.46-t*.91),r=Math.max(.12,radius*Math.pow(1-t,.92)*1.04),a=t*Math.PI*2*spec.turns+spec.phase;points.push(new THREE.Vector3(Math.cos(a)*r,y,Math.sin(a)*r));}
        const curve=new THREE.CatmullRomCurve3(points);
        ribbonGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve,steps,spec.width,5,false),new THREE.MeshBasicMaterial({color:spec.color,transparent:true,opacity:spec.opacity,blending:THREE.AdditiveBlending,depthWrite:false})));
        const n=900,pos=new Float32Array(n*3);
        for(let i=0;i<n;i++){const p=curve.getPoint(Math.random());pos[i*3]=p.x+(Math.random()-.5)*.22;pos[i*3+1]=p.y+(Math.random()-.5)*.18;pos[i*3+2]=p.z+(Math.random()-.5)*.22;}
        const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
        ribbonGroup.add(new THREE.Points(g,new THREE.PointsMaterial({color:spec.color,size:.075,transparent:true,opacity:.8,blending:THREE.AdditiveBlending,depthWrite:false})));
    }
    ribbonGroup.visible=false;mainGroup.add(ribbonGroup);
}
function createHeart() {
    const s=new THREE.Shape();s.moveTo(0,-1);s.bezierCurveTo(-.35,-.68,-1.35,-.05,-1.28,.72);s.bezierCurveTo(-1.2,1.42,-.32,1.5,0,.82);s.bezierCurveTo(.32,1.5,1.2,1.42,1.28,.72);s.bezierCurveTo(1.35,-.05,.35,-.68,0,-1);
    const g=new THREE.ExtrudeGeometry(s,{depth:.18,bevelEnabled:true,bevelThickness:.11,bevelSize:.09,bevelSegments:4,curveSegments:24});g.center();
    const mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0xffc4e9,transparent:true,opacity:.96}));
    mesh.position.set(0,CONFIG.particles.treeHeight/2+1,0);mesh.scale.setScalar(.62);return mesh;
}
function createStarField() {
    const count=1700,pos=new Float32Array(count*3);
    for(let i=0;i<count;i++){pos[i*3]=(Math.random()-.5)*100;pos[i*3+1]=(Math.random()-.5)*62;pos[i*3+2]=-12-Math.random()*26;}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
    scene.add(new THREE.Points(g,new THREE.PointsMaterial({color:0xffd9f1,size:.09,transparent:true,opacity:.56,blending:THREE.AdditiveBlending,depthWrite:false})));
}
function makeInstancedMesh(geometry,material,count){const mesh=new THREE.InstancedMesh(geometry,material,count);mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.frustumCulled=false;mainGroup.add(mesh);return registerInstancedMesh(mesh);}
export function createDust(){
    createStarField();
    const count=CONFIG.particles.dustCount,g=new THREE.SphereGeometry(1,6,5),m=new THREE.MeshBasicMaterial({color:0xffb9e6,transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false});
    const instanced=makeInstancedMesh(g,m,count);
    for(let i=0;i<count;i++){const holder=new THREE.Object3D();holder.scale.setScalar(.035+Math.random()*.075);particleSystem.push(new Particle(holder,'DUST',true,{mesh:instanced,index:i}));}
}
export function updateStar(){
    const t=clock.elapsedTime;
    if(introOrb&&introCurve){const p=THREE.MathUtils.clamp(t/1.85,0,1);introOrb.position.copy(introCurve.getPointAt(p));introOrb.visible=t<1.9;introTrail.visible=t<2.05;introTrail.geometry.setDrawRange(0,Math.floor(introTrail.geometry.index.count*p));introTrail.material.opacity=Math.max(0,.62*(1-Math.max(0,t-1.3)/.75));}
    if(nebulaCloud){nebulaCloud.visible=t>1.65&&t<4;nebulaCloud.material.opacity=t<3.2?THREE.MathUtils.clamp((t-1.65)/.45,0,.72):THREE.MathUtils.clamp(.72*(4-t)/.8,0,.72);}
    if(ribbonGroup)ribbonGroup.visible=t>5.15;
    if(heart){heart.visible=t>7.75;heart.lookAt(camera.position);heart.scale.setScalar(.62+.035*Math.sin(t*2.2));}
}
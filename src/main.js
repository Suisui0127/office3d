import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { arcade, cabinet, downlight, islandPlanter, reception, rug, urinal, canopy, lobbySign } from './details.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
const [LAYOUT, assetManifest] = await Promise.all(['./office_layout.json','./asset_manifest.json'].map(async url=>{const r=await fetch(url);if(!r.ok)throw Error(url+' HTTP '+r.status);return r.json()}));
LAYOUT.asset_manifest=assetManifest;
const ASSET_DIR='./assets/';
/* ========== 2. 基本場景 ========== */
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xcdd9d0);

const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 100);
camera.position.set(17, 30, 21);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const pmrem = new THREE.PMREMGenerator(renderer);
const environment = new RoomEnvironment();
scene.environment = pmrem.fromScene(environment, .033).texture;
environment.dispose();
pmrem.dispose();

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0, 0);
controls.maxPolarAngle = Math.PI / 2.05;   // 不讓視角鑽到地板下
controls.update();

/* ========== 3. 燈光 ========== */
const hemi = new THREE.HemisphereLight(0xffeed8, 0x788781, 1.28); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffefd9, 1.85);
sun.position.set(-12, 20, 8);
sun.castShadow = true;
sun.shadow.normalBias = .035;
sun.shadow.bias = -.0002;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18 });
scene.add(sun);
// 想用 Poly Haven 的 HDRI：下載 .hdr 後用 RGBELoader 載入並設為 scene.environment

const ktx2 = new KTX2Loader().setTranscoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/basis/').detectSupport(renderer);
const loader = new GLTFLoader().setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();
const assetStatus = document.createElement('div'); assetStatus.style.cssText='margin-top:8px;font-size:12px;color:#d9e9c9;line-height:1.4';
assetStatus.textContent='GLB 素材準備中…'; document.getElementById('info').append(assetStatus);
const credit=document.createElement('a'); credit.href='https://tevy.dev/models'; credit.target='_blank';credit.rel='noopener';credit.textContent='模型來源：tevy（CC0）'; credit.style.cssText='font-size:11px;color:#c7d8c4'; document.getElementById('info').append(credit);
const manifest=LAYOUT.asset_manifest; const results={};
const placements = new Map();
let modelsSettled = false;
let isNight = false;

function setReflections(root) {
 const intensity = isNight ? .18 : .64;
 root.traverse(object => {
  if (!object.isMesh) return;
  const materials = Array.isArray(object.material) ? object.material : [object.material];
  for (const material of materials) if (material.isMeshStandardMaterial) material.envMapIntensity = intensity;
 });
}
function report() {
 const values = Object.values(results);
 const failed = values.filter(value => value === 'failed').length;
 const pending = Object.keys(manifest).length - values.length;
 const applied = [...placements.values()].filter(value => value.applied).length;
 assetStatus.textContent = `GLB ${values.length - failed}/${Object.keys(manifest).length} 種｜已套用 ${applied} 處`
    + (failed ? `｜失敗 ${failed} 種` : '') + (pending ? `｜載入中 ${pending} 種` : '');
 assetStatus.title = Object.entries(results).map(([key, value]) => `${manifest[key].name}：${value}`).join('\n');
}
async function fetchGLB(url){const c=new AbortController();const t=setTimeout(()=>c.abort(),25000);try{const r=await fetch(url,{signal:c.signal});if(!r.ok)throw Error('HTTP '+r.status);const data=await r.arrayBuffer();if(data.byteLength<20||new DataView(data).getUint32(0,true)!==0x46546c67)throw Error('Not GLB');return (await loader.parseAsync(data,new URL('.',new URL(url,location.href)).href)).scene;}finally{clearTimeout(t);}}
function getAsset(key){if(!cache.has(key)){cache.set(key,(async()=>{const m=manifest[key];for(const url of [ASSET_DIR+m.file,m.url]){try{const src=await fetchGLB(url);results[key]=url.startsWith(ASSET_DIR)?'local':'remote';report();return src;}catch(e){console.warn('GLB',key,url,e);}}results[key]='failed';report();return null;})());}return cache.get(key);}
function fitted(src,size,angle=0){const root=new THREE.Group(), model=src.clone(true);root.add(model);model.rotation.y+=angle;root.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(model),extent=bounds.getSize(new THREE.Vector3());if(!Number.isFinite(extent.x)||Math.min(extent.x,extent.y,extent.z)<.00001)return null;const scale=new THREE.Vector3(size[0]/extent.x,size[1]/extent.y,size[2]/extent.z);const wrapper=new THREE.Group();wrapper.add(root);root.scale.copy(scale);root.position.set(-(bounds.min.x+bounds.max.x)*scale.x/2,-bounds.min.y*scale.y,-(bounds.min.z+bounds.max.z)*scale.z/2);wrapper.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});return wrapper;}
/* ========== 4. Multi-room architecture and procedural objects ========== */
const mats = {}; const solid=[]; const upper=new THREE.Group(); scene.add(upper);
const material=(color,roughness=.8,metalness=0)=>{let k=[color,roughness,metalness].join();return mats[k]??=new THREE.MeshStandardMaterial({color,roughness,metalness});};
const M={wall:material(0xffffff),trim:material(0x424a48),wood:material(0xb58b60),dark:material(0x514439),white:material(0xf3f0e7),black:material(0x252d32),fabric:material(0xb9b5a5),green:material(0x668259),blue:material(0x517b89),stone:material(0x8d938c),soil:material(0x6f654c),ceramic:material(0xf6f5f1,.25),glass:new THREE.MeshStandardMaterial({color:0xa3c9d2,transparent:true,opacity:.25,roughness:.15,depthWrite:false}),glow:new THREE.MeshStandardMaterial({color:0xf4cd8a,emissive:0xffc177,emissiveIntensity:.65}),screen:new THREE.MeshStandardMaterial({color:0x286ba0,emissive:0x2265b5,emissiveIntensity:.7}),rgb:new THREE.MeshStandardMaterial({color:0x916be0,emissive:0x5d28f4,emissiveIntensity:.9})};
function mesh(g,geo,mat,x,y,z){const o=new THREE.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=mat!==M.glass;o.receiveShadow=true;g.add(o);return o;}
function box(g,x,y,z,w,h,d,mat){return mesh(g,new THREE.BoxGeometry(w,h,d),mat,x,y,z);}
function cyl(g,x,y,z,r,h,mat,r2=r){return mesh(g,new THREE.CylinderGeometry(r,r2,h,20),mat,x,y,z);}
function ell(g,x,y,z,rx,ry,rz,mat,detail=1){const o=mesh(g,new THREE.IcosahedronGeometry(1,detail),mat,x,y,z);o.scale.set(rx,ry,rz);return o;}
function rectSolid(x,z,w,d){solid.push({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2});}
function wallPiece(a,b,height,glass){const [x1,z1]=a,[x2,z2]=b;const horiz=z1===z2,l=Math.hypot(x2-x1,z2-z1),x=(x1+x2)/2,z=(z1+z2)/2,t=.13;
 const w=horiz?l:t,d=horiz?t:l, low=Math.min(glass?.29:.64,height);
 const trimHeight = glass ? low : Math.min(.12,low);
 box(scene,x,trimHeight/2,z,w,trimHeight,d,M.trim);
 if (!glass && low>trimHeight) box(scene,x,(low+trimHeight)/2,z,w,low-trimHeight,d,M.wall);rectSolid(x,z,w,d);
 if(glass){box(scene,x,low+.015,z,w,.031,d,M.wood);box(upper,x,(low+height-.18)/2,z,w,height-low-.18,d,M.glass);box(upper,x,height-.09,z,w,.18,d,M.trim);for(let i=0;i<=Math.ceil(l/2.2);i++){const q=(i/Math.ceil(l/2.2)-.5)*l;box(upper,x+(horiz?q:0),(height+low)/2,z+(horiz?0:q),horiz?.06:t,height-low,horiz?t:.06,M.trim);}}
 else{box(upper,x,(height+low)/2,z,w,height-low,d,M.wall);box(upper,x,height-.04,z,w,.08,d,M.trim);}}
function texturedFloor(color,planks){const c=document.createElement('canvas');c.width=c.height=512;const a=c.getContext('2d');a.fillStyle=color;a.fillRect(0,0,512,512);let seed=5;const rnd=()=>{seed=seed*16807%2147483647;return seed/2147483647;};if(planks){for(let j=0;j<8;j++){a.fillStyle=`rgba(75,44,20,${rnd()*.09})`;a.fillRect(0,j*64,512,64);a.strokeStyle='#76573745';a.strokeRect(0,j*64,512,64);a.beginPath();a.moveTo(j%3*165,j*64);a.lineTo(j%3*165,(j+1)*64);a.stroke();}for(let j=0;j<500;j++){a.strokeStyle='#805d4212';let x=rnd()*512,y=rnd()*512;a.beginPath();a.moveTo(x,y);a.lineTo(x+rnd()*130,y+rnd()*2);a.stroke();}}else{for(let j=0;j<1300;j++){a.fillStyle=j%2?'#a89c851d':'#ffffff35';a.fillRect(rnd()*512,rnd()*512,1+rnd()*4,1+rnd()*3);}
 for(let j=0;j<4;j++) {
  for(let i=0;i<4;i++) {
   a.fillStyle = j % 2 ? '#9e856e0c' : '#fff4e012';
   a.fillRect(i*128,j*128,128,128);
  }
  a.strokeStyle='#8d7c6526';a.lineWidth=1.3;
  a.beginPath();a.moveTo(0,j*128+.5);a.lineTo(512,j*128+.5);
  a.moveTo(j*128+.5,0);a.lineTo(j*128+.5,512);a.stroke();
 }
 }const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(3,3);return new THREE.MeshStandardMaterial({map:t,roughness:.78});}

const {width:W,depth:D,height:H}=LAYOUT.room;
const ceiling = box(upper,0,H+.008,0,W,.05,D,material(0xd6cebd));
ceiling.castShadow = false;
canopy(upper,H);
lobbySign(upper);
// Framed landscape triptych painted on a single canvas on the reception side wall.
{
 const c=document.createElement('canvas');c.width=900;c.height=440;
 const a=c.getContext('2d');a.fillStyle='#e8d8ba';a.fillRect(0,0,900,440);
 a.fillStyle='#d58a59';a.beginPath();a.arc(605,120,72,0,Math.PI*2);a.fill();
 for(let layer=0;layer<5;layer++){
  a.fillStyle=['#a9b8a3','#829f94','#627f79','#44655d','#344f49'][layer];
  a.beginPath();a.moveTo(0,440);
  for(let x=0;x<=900;x+=3)a.lineTo(x,154+layer*44+44*Math.sin(x/108+layer*.83)+22*Math.sin(x/61+layer));
  a.lineTo(900,440);a.fill();
 }
 const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
 box(upper,-11.88,1.73,3.68,.08,1.34,2.70,M.wood);
 const face=mesh(upper,new THREE.PlaneGeometry(2.60,1.25),new THREE.MeshStandardMaterial({map:tex,roughness:.89}),-11.83,1.73,3.68);
 face.rotation.y=Math.PI/2;
}
const island = LAYOUT.items.find(item => item.kind === 'island');
const [cx,,cz] = island.pos;
const pitW=4.4, pitD=2.15;
const floorMat=texturedFloor('#e8dfca',false);
function floorPanel(x0,x1,z0,z1,top,bottom,mat) {
 box(scene,(x0+x1)/2,(top+bottom)/2,(z0+z1)/2,x1-x0,top-bottom,z1-z0,mat);
}
function floorRing(x,z,w,d,innerW,innerD,top,bottom,mat) {
 const left=x-innerW/2,right=x+innerW/2,back=z-innerD/2,front=z+innerD/2;
 floorPanel(x-w/2,left,z-d/2,z+d/2,top,bottom,mat);
 floorPanel(right,x+w/2,z-d/2,z+d/2,top,bottom,mat);
 floorPanel(left,right,z-d/2,back,top,bottom,mat);
 floorPanel(left,right,front,z+d/2,top,bottom,mat);
}
floorPanel(-W/2,cx-pitW/2,-D/2,D/2,.03,-.55,floorMat);
floorPanel(cx+pitW/2,W/2,-D/2,D/2,.03,-.55,floorMat);
floorPanel(cx-pitW/2,cx+pitW/2,-D/2,cz-pitD/2,.03,-.55,floorMat);
floorPanel(cx-pitW/2,cx+pitW/2,cz+pitD/2,D/2,.03,-.55,floorMat);
for(let i=0;i<2;i++)floorRing(cx,cz,pitW-i*.44,pitD-i*.34,pitW-(i+1)*.44,pitD-(i+1)*.34,-.13-i*.16,-.55,i?M.wood:M.white);
floorPanel(cx-pitW/2,cx+pitW/2,cz-pitD/2,cz+pitD/2,-.45,-.56,M.wood);
function stepHeight(x,z){
 const edge=Math.min((pitW/2-Math.abs(x-cx))/.22,(pitD/2-Math.abs(z-cz))/.17);
 return edge<=0?0:edge<1?-.16:edge<2?-.32:-.48;
}
for(const r of LAYOUT.zones){const [a,b,c,d]=r.bounds;box(scene,(a+b)/2,.036,(c+d)/2,b-a-.015,.025,d-c-.015,texturedFloor(r.color,! ["game","men","women","data","lobby"].includes(r.id)));}
// inlaid flooring and curved ring around the planted island
function oval(g,x,z,rx,rz,mat,y=.065){const o=mesh(g,new THREE.RingGeometry(.985,1,96),mat,x,y,z);o.rotation.x=-Math.PI/2;o.scale.set(rx,rz,1);return o;}
const brass = material(0xad8556, .44, .35);
oval(scene,-.4,-.15,5.05,2.12,brass);
oval(scene,-.4,-.15,4.91,2.02,brass);
oval(scene,-9.25,.1,2.05,1.35,brass);
oval(scene,9.25,.3,2.1,1.55,brass);
rug(scene,-9.25,.1,1.47,1.02,0x9a8f74);
rug(scene,8.8,.34,1.51,1.13,0xa6a48d);
rug(scene,-9.8,6.15,1.68,1.44,0x908371);
rug(scene,-2.65,6.55,1.36,1.15,0x777584);
rug(scene,-9.1,-5.4,2.4,1.52,0xb1a48e);
rug(scene,9.95,-5.52,1.51,1.45,0xaea08b);
for(const wall of LAYOUT.walls){
 const {a,b,height,windows}=wall;
 if(!windows){wallPiece(a,b,height,wall.glass);continue;}
 const span=b[0]-a[0],width=Math.min(1.20,span/(windows*1.55)),gap=(span-windows*width)/(windows+1);
 let left=a[0];
 for(let i=0;i<windows;i++){
  const start=left+gap,x=start+width/2,z=a[1],sill=1.16,top=2.22;
  wallPiece([left,z],[start,z],height,false);
  wallPiece([start,z],[start+width,z],sill,false);
  box(upper,x,(height+top)/2,z,width,height-top,.13,M.wall);
  for(const y of [sill,top])box(upper,x,y,z,width,.045,.16,M.trim);
  for(const dx of [-width/2,width/2])box(upper,x+dx,(sill+top)/2,z,.04,top-sill,.14,M.trim);
  box(upper,x,(sill+top)/2,z,width-.05,top-sill-.04,.022,M.glass);
  left=start+width;
 }
 wallPiece([left,a[1]],b,height,false);
}
for(const door of LAYOUT.doors){const [x,z]=door.a,[x2,z2]=door.b,l=Math.hypot(x2-x,z2-z),h=door.height,hor=z===z2;box(upper,(x+x2)/2,h+.055,(z+z2)/2,hor?l:.15,.11,hor?.15:l,M.trim);for(const [xx,zz] of [door.a,door.b])box(upper,xx,h/2,zz,.065,h,.065,M.trim);box(scene,(x+x2)/2,.063,(z+z2)/2,hor?l:.16,.018,hor?.16:l,M.wood);}
// Procedural fallbacks; the previously selected manifest is loaded automatically.
function leaf(g,x,y,z,r,seed=0){const palette=[0x547744,0x6f904f,0x8ca35a,0x3d654c];return ell(g,x,y,z,r,r*.7,r,material(palette[seed%4]),1);}
function plant(g,x,z,s=1,base=0){cyl(g,x,base+.18*s,z,.23*s,.36*s,M.white,.19*s);cyl(g,x,base+.58*s,z,.035*s,.65*s,M.dark);for(let i=0;i<7;i++){let a=i*2.399;leaf(g,x+Math.cos(a)*.2*s,base+(.65+(i%3)*.14)*s,z+Math.sin(a)*.2*s,.24*s,i);}}
// Procedural screen textures; optionally replace with locally generated PNGs using textures/screens.json.
const screenMaps = new Map();
const screenOverrides = await fetch('./textures/screens.json').then(r=>r.ok?r.json():{}).catch(()=>({}));
function screenMaterial(tag='general') {
 if(screenMaps.has(tag))return screenMaps.get(tag);
 const c=document.createElement('canvas');c.width=768;c.height=432;const a=c.getContext('2d');
 const gradient=a.createLinearGradient(0,0,768,432);gradient.addColorStop(0,tag==='game'?'#251344':'#101d30');gradient.addColorStop(1,tag==='game'?'#704199':'#204e65');a.fillStyle=gradient;a.fillRect(0,0,768,432);
 a.fillStyle='#dceefa';a.font='bold 26px sans-serif';a.fillText(({design:'DESIGN STUDIO',marketing:'CAMPAIGN OVERVIEW',data:'ANALYTICS / LIVE',game:'GAME LIBRARY',ceo:'EXECUTIVE DASHBOARD',meeting:'PRESENTATION'})[tag]||'WORKSPACE',28,44);
 const apps={design:['設計工作室','圖層　色票　畫板','品牌海報'],marketing:['廣告活動管理','觸及人數　點擊率　轉換','活動成效'],data:['資料分析工作台','SQL　查詢結果　視覺化','每日流量'],game:['遊戲開發工具','場景　資產　預覽','關卡預覽'],ceo:['營運總覽','預算　營收　專案','季度營收'],meeting:['簡報播放','策略會議　年度提案','年度策略'],general:['接待系統','行事曆　會議室　訪客','今日預約']};
 const [title,menu,section]=apps[tag]||apps.general;
 a.fillStyle='#182938';a.fillRect(0,0,768,432);a.fillStyle='#ecf1f0';a.fillRect(15,78,738,338);
 a.fillStyle='#fff';a.font='bold 29px sans-serif';a.fillText(title,24,34);a.font='17px sans-serif';a.fillText(menu,24,63);
 a.fillStyle='#344851';a.font='bold 23px sans-serif';a.fillText(section,38,116);
 if(tag==='design'||tag==='game'){
  const grad=a.createLinearGradient(65,140,540,370);grad.addColorStop(0,tag==='design'?'#eeb395':'#353864');grad.addColorStop(1,tag==='design'?'#627a8b':'#779986');
  a.fillStyle=grad;a.fillRect(45,135,470,254);a.fillStyle='#f6e4bf';a.beginPath();a.arc(375,212,54,0,Math.PI*2);a.fill();
  for(let i=0;i<6;i++){a.fillStyle=['#678d83','#c5a18b','#445e6d'][i%3];a.fillRect(545,144+i*38,27,24);a.fillStyle='#405259';a.font='17px sans-serif';a.fillText((tag==='design'?'圖層 ':'物件 ')+(i+1),584,163+i*38);}
 }else{
  const labels={data:['SELECT date, SUM(visits)','FROM traffic GROUP BY date'],marketing:['春季品牌活動','曝光 24,680　點擊率 3.8%'],ceo:['營收達成率 92%','本季執行中專案 16 件'],meeting:['提案進度','市場研究與執行時程'],general:['09:30 品牌會議','14:00 客戶提案']};
  a.font='19px monospace';(labels[tag]||labels.general).forEach((line,i)=>a.fillText(line,40,155+i*29));
  for(let j=0;j<18;j++){const height=35+(j*31)%120;a.fillStyle=j%3?'#438685':'#c19152';a.fillRect(45+j*38,386-height,23,height);}
 }
 const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const m=new THREE.MeshBasicMaterial({map:tex,toneMapped:false});screenMaps.set(tag,m);
 if(screenOverrides[tag])new THREE.TextureLoader().load('./textures/'+screenOverrides[tag],t=>{t.colorSpace=THREE.SRGBColorSpace;m.map=t;m.needsUpdate=true;},undefined,e=>console.warn('Screen texture',tag,e));return m;
}
const screenUV = new Map();

function ensureScreenUV(geometry, name) {
 const position = geometry.attributes.position;
 if (!geometry.attributes.uv) {
  geometry.computeBoundingBox();
  const {min,max} = geometry.boundingBox;
  const width = max.x-min.x, height = max.y-min.y;
  if (width<.00001 || height<.00001) return false;
  const uv = new Float32Array(position.count*2);
  for (let i=0;i<position.count;i++) {
   uv[i*2]=(position.getX(i)-min.x)/width;
   uv[i*2+1]=(position.getY(i)-min.y)/height;
  }
  geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
 }
 const uv = geometry.attributes.uv;
 if (!screenUV.has(uv)) {
  let uMin=Infinity, vMin=Infinity, uMax=-Infinity, vMax=-Infinity;
  for (let i=0;i<uv.count;i++) {
   const u=uv.getX(i), v=uv.getY(i);
   uMin=Math.min(uMin,u);vMin=Math.min(vMin,v);uMax=Math.max(uMax,u);vMax=Math.max(vMax,v);
  }
  screenUV.set(uv,{mesh:name,range:[uMin,vMin,uMax,vMax]});
 }
 return true;
}

function applyScreen(model, tag) {
 let count = 0;
 const matches = name => /^screen(?:_|$)/i.test(name || '');
 model.traverse(object => {
  if (!object.isMesh) return;
  if (Array.isArray(object.material)) {
   object.material = object.material.map(material => {
    if (!matches(material.name) || !ensureScreenUV(object.geometry,object.name)) return material;
    count++;
    return screenMaterial(tag);
   });
  } else if ((matches(object.name) || matches(object.material?.name)) && ensureScreenUV(object.geometry,object.name)) {
   object.material = screenMaterial(tag);
   count++;
  }
 });
 return count;
}

function monitor(g,x,z,y,w=.46,mat=M.screen){box(g,x,y+.22,z,w,.3,.055,M.black);box(g,x,y+.22,z+.031,w*.91,.255,.012,mat);box(g,x,y+.035,z,.06,.1,.05,M.black);box(g,x,y+.012,z,.2,.025,.14,M.black);}
function table(g,w,h,d,desk=false){box(g,0,h-.04,0,w,.08,d,M.wood);for(const x of [-w/2+.12,w/2-.12])for(const z of [-d/2+.1,d/2-.1])box(g,x,(h-.08)/2,z,.065,h-.08,.065,M.trim);if(desk)box(g,w/2-.2,.32,0,.29,.56,d*.76,M.white);}
function chair(g,w,h,d,gaming=false){const mat=gaming?M.black:M.fabric;box(g,0,.46,0,w,.11,d*.84,mat);box(g,0,(h+.5)/2,d*.41,w,.5*(h-.45)*2,.095,mat);cyl(g,0,.24,0,.055,.38,M.trim);for(let i=0;i<5;i++){let a=i*2*Math.PI/5;let bar=box(g,Math.sin(a)*.12,.095,Math.cos(a)*.12,.042,.04,.26,M.trim);bar.rotation.y=a;ell(g,Math.sin(a)*.23,.045,Math.cos(a)*.23,.046,.045,.046,M.black,0);}if(gaming)box(g,0,h-.12,d*.46,w*.65,.16,.03,M.rgb);}
function toilet(g,w,h,d){box(g,0,.55,-d*.28,w*.9,.48,d*.22,M.ceramic);ell(g,0,.30,d*.13,w*.48,.19,d*.4,M.ceramic,2);ell(g,0,.405,d*.13,w*.30,.025,d*.26,M.dark,2);cyl(g,0,.15,d*.09,w*.25,.3,M.ceramic);}
function furniture(it){const g=new THREE.Group(),[w,h,d]=it.size; const k=it.kind;
 switch(k){case 'desk':case 'table':table(g,w,h,d,k==='desk');if(k==='desk'){let n=it.monitors||1;for(let i=0;i<n;i++)monitor(g,(i-(n-1)/2)*Math.min(.51,w/n),-d*.22,h,Math.min(.47,w/n-.04),screenMaterial(it.id.split("_")[0]));}break;
 case 'chair':chair(g,w,h,d,it.gaming);break;
 case 'sofa':box(g,0,.25,0,w,.43,d,M.fabric);box(g,0,.66,d*.39,w,.48,.18,M.fabric);for(const x of [-w/2+.1,w/2-.1])box(g,x,.52,0,.2,.28,d,M.fabric);for(let i=0;i<Math.max(2,Math.round(w/.65));i++){let n=Math.max(2,Math.round(w/.65));box(g,(i-(n-1)/2)*w/n,.5,-.06,w/n-.035,.11,d*.66,M.white);}break;
 case 'coffee':cyl(g,0,h-.035,0,w*.5,.07,M.wood);cyl(g,0,h*.48,0,.09,h*.9,M.trim);break;
 case 'cabinet':cabinet(g,it.size,h>1);break;
 case 'display':box(g,0,1.18,-d*.65,w+.1,1.86,.05,M.dark);box(g,0,1.75,0,w,h,d,M.black);box(g,0,1.75,d/2+.008,w*.96,h*.9,.012,screenMaterial(it.id.split("_")[0]));break;
 case 'reception': {
  reception(g,it.size);
  for (const x of [-w*.20,w*.22]) {
   const station = new THREE.Group();
   station.position.x = x;
   station.rotation.y = Math.PI;
   monitor(station,0,-.045,h,.47,screenMaterial('general'));
   box(station,0,h-.018,.12,.65,.048,.41,M.wood);
   upgradeJobs.push(async()=>{
    for(const [key,size,dx] of [['keyboard',[.36,.035,.13],-.045],['mouse',[.065,.04,.10],.21]]){
     const input=fitted(await getAsset(key),size);input.position.set(dx,h+.012,.18);station.add(input);
    }
   });
   const tx=x>0?.37:-.37;
   box(station,tx,.30,.12,.20,.48,.34,M.black);
   for(let n=0;n<6;n++)box(station,tx,.21+n*.022,.294,.14,.008,.008,M.trim);
   const cable=new THREE.CatmullRomCurve3([[0,h+.18,-.075],[0,h+.02,-.12],[.09,h-.10,-.18],[tx,.40,-.14],[tx,.34,-.05]].map(v=>new THREE.Vector3(...v)));
   mesh(station,new THREE.TubeGeometry(cable,22,.008,6,false),M.black,0,0,0);
   g.add(station);
  }
  break;
 }
 case 'pantry':{
  box(g,0,.43,0,w,.84,d,M.wood);box(g,0,.86,0,w,.065,d+.02,M.stone);
  // Inset stainless basin, rim and arched tap.
  box(g,-.12,.899,0,.53,.025,.37,M.trim);box(g,-.12,.911,0,.44,.012,.29,M.black);
  const spout=new THREE.CatmullRomCurve3([[0,.90,-.20],[0,1.15,-.20],[0,1.19,-.09],[0,1.12,-.05]].map(v=>new THREE.Vector3(...v)));
  mesh(g,new THREE.TubeGeometry(spout,14,.017,8,false),M.trim,-.12,0,0);
  box(g,-1,.108+.96,0,.61,.35,.42,M.white);
  box(g,-1.05,1.069,.215,.43,.23,.018,M.black);
  for(const y of [1.02,1.12])ell(g,-.75,y,.22,.027,.027,.012,M.trim);
  box(g,.66,1.10,0,.36,.42,.30,M.black);box(g,.66,1.21,.19,.33,.13,.15,M.trim);
  cyl(g,.66,1.00,.18,.072,.14,M.ceramic);box(g,.66,.925,.16,.33,.035,.22,M.black);
  box(g,1.23,1.14,0,.33,.51,.32,M.white);
  cyl(g,1.23,1.56,0,.137,.34,material(0x8dbeca,.18));
  box(g,1.23,1.12,.166,.19,.21,.018,M.dark);
  for(const x of [1.18,1.28])box(g,x,1.20,.19,.045,.043,.06,x<1.2?M.blue:material(0xbd6053));
  break;
 }
 case 'plant':plant(g,0,0,1);break;
 case 'arcade':arcade(g,it.size,screenMaterial('game'));break;
 case 'sink':box(g,0,.47,0,w,.75,d,M.wood);box(g,0,.85,0,w,.08,d,M.ceramic);ell(g,0,.89,0,.31,.028,.16,M.dark,2);box(g,0,.97,-d*.35,.045,.15,.045,M.trim);box(g,0,1.45,-d*.48,w*.88,.65,.035,M.glass);break;
 case 'toilet':toilet(g,w,h,d);break;
 case 'urinal':urinal(g,it.size,M.ceramic);break;
 case 'privacy':box(g,0,.9,0,w,h,d,M.wall);break;
 case 'flowers':cyl(g,0,.22,0,.26,.44,M.ceramic,.16);bouquet(g,0,.43,0,1);break;
 case 'files':case 'snacks':{
  const steel=material(0x899395,.34,.78);
  for(const x of [-w/2+.025,w/2-.025])for(const z of [-d/2+.025,d/2-.025])box(g,x,h/2,z,.035,h,.035,steel);
  for(let level=0;level<4;level++){
   const y=.13+level*.46;box(g,0,y,0,w,.034,d,steel);
   for(let n=0;n<6;n++){
    const x=(n-2.5)*.153;
    const color=material((k==='files'?[0x293d50,0x435c60,0x976044]:[0xcf7939,0xb44e55,0x8baf63])[n%3]);
    if(k==='files'){box(g,x,y+.16,0,.115,.29,.25,color);box(g,x,y+.2,.129,.075,.058,.005,M.white);}
    else if(n<4){
     const food=['cookie-chocolate','donut-sprinkles','cupcake','soda-can'][level];
     upgradeJobs.push(async()=>{
      const size=[[.17,.045,.17],[.17,.08,.17],[.145,.17,.145],[.105,.20,.105]][level];
      const snack=fitted(await getAsset(food),size);snack.position.set((n-1.5)*.235,y+.018,0);g.add(snack);
     });
    }
   }
  } break;
 }
 case 'island':break;
 default:box(g,0,h/2,0,w,h,d,M.fabric);
 }return g;}
// Scene positions and collision footprints come from the approved layout.
const upgradeJobs = [];
function batchDetails(group){
 const batches=new Map();
 for(const part of group.children.slice()){
  if(!part.isMesh)continue;
  const key=part.material.uuid+part.geometry.type;
  if(!batches.has(key))batches.set(key,[]);
  part.updateMatrix();
  batches.get(key).push(part);
 }
 for(const parts of batches.values()){
  if(parts.length<2)continue;
  const shapes=parts.map(part=>part.geometry.clone().applyMatrix4(part.matrix));
  const merged=mergeGeometries(shapes);
  if(merged){
   mesh(group,merged,parts[0].material,0,0,0);
   for(const part of parts){group.remove(part);part.geometry.dispose();}
  }
  for(const shape of shapes)shape.dispose();
 }
}
function bouquet(g,x,y,z,scale){
 for(let j=0;j<7;j++){
  const angle=j*2.4,dx=x+Math.cos(angle)*.14*scale,dz=z+Math.sin(angle)*.14*scale,height=(.32+j%3*.08)*scale;
  cyl(g,dx,y+height/2,dz,.009*scale,height,M.green);
  for(let p=0;p<5;p++){
   const a=p*Math.PI*2/5;
   ell(g,dx+.037*scale*Math.cos(a),y+height,dz+.037*scale*Math.sin(a),.042*scale,.033*scale,.042*scale,material(j%2?0xefacb1:0xffeee0));
  }
  ell(g,dx,y+height+.019*scale,dz,.025*scale,.023*scale,.025*scale,material(0xeab85b));
 }
}
function buildIsland(holder,it){
 upgradeJobs.push(async()=>{
  const [rock,seat]=await Promise.all(['rock','armchair'].map(getAsset));
  for(const side of [-1,1]){
   const center=side*1.1;
   cyl(holder,center,-.10,0,.09,.70,M.trim);cyl(holder,center,.29,0,.35,.07,M.wood);
   for(const dx of [-.57,.57]){
    const chair=fitted(seat,[.44,.78,.46]);chair.position.set(center+dx,-.45,0);chair.rotation.y=-Math.sign(dx)*Math.PI/2;holder.add(chair);
   }
   // A U-shaped bed wraps each seating bay; both mouths open to the central path.
   const outer=side*2.35;
   box(holder,outer,.11,0,.43,.24,2.27,M.wood);
   box(holder,outer,.24,0,.39,.03,2.22,M.soil);
   for(const edge of [-1,1]){
    const bedX=side*1.48,z=edge*1.12;
    box(holder,bedX,.11,z,1.85,.24,.36,M.wood);
    box(holder,bedX,.24,z,1.80,.03,.32,M.soil);
    for(let j=0;j<3;j++)bouquet(holder,side*(.76+j*.60),.26,z,.57);
    const stone=fitted(rock,[.41,.41,.31],edge+1);stone.position.set(side*1.09,.25,z);holder.add(stone);
   }
   const mainStone=fitted(rock,[.50,.76,.60]);mainStone.position.set(outer,.25,0);holder.add(mainStone);
   for(let j=0;j<6;j++){
    const x=j<4?outer:side*1.85,z=j<4?-.79+j*.50:(j===4?-1.12:1.12),h=.86+j%3*.16;
    cyl(holder,x,.26+h/2,z,.022,h,material(0x839452));
    for(let n=1;n<=4;n++){
     const y=.26+h*n/5;cyl(holder,x,y,z,.029,.018,M.green);
     const sign=(j+n)%2?1:-1;ell(holder,x+sign*.085,y+.04,z,.135,.021,.035,M.green).rotation.z=sign*.40;
    }
   }
  }
  batchDetails(holder);
  placements.set(it.id,{tables:2,seats:4,rocks:6,bamboo:12,flowers:12});renderer.shadowMap.needsUpdate=true;
 });
}
function simplifyTableGlass(model) {
 model.traverse(object => {
  if (!object.isMesh || Array.isArray(object.material) || !object.material.transmission) return;
  // The tabletop vase needs transparency, but does not need a second render of the office.
  object.material = new THREE.MeshStandardMaterial({
   color:0xb7d2b5, transparent:true, opacity:.46, roughness:.22, depthWrite:false
  });
  object.castShadow = false;
 });
}

async function upgradeFurniture(holder, original, it) {
 const source = await getAsset(it.asset_key);
 if (!source) return;
 const [w,h,d] = it.size;
 const game = it.id.startsWith('game_');
 const turns = game && (it.kind==='desk'||it.kind==='sofa');
 const height = {desk:h*1.186/.74, table:h*1.394/.75, sink:1.395}[it.kind] ?? h;
 const model = fitted(source,[w,height,d],turns ? Math.PI : 0);
 if (!model) {
  console.warn('Invalid model bounds', it.id);
  return;
 }
 if(it.kind==='chair'){
  const room=it.id.split('_')[0];
  const targets=LAYOUT.items.filter(o=>o.id.startsWith(room+'_')&&['coffee','desk','table','reception'].includes(o.kind));
  const distance=o=>Math.hypot(o.pos[0]-it.pos[0],o.pos[2]-it.pos[2]);
  const target=targets.sort((a,b)=>distance(a)-distance(b))[0];
  if(target)model.rotation.y=Math.atan2(target.pos[0]-it.pos[0],target.pos[2]-it.pos[2])-holder.rotation.y;
 }
 if(it.id==='lobby_chair_01'||it.id==='lobby_staff_chair_02')model.rotation.y=-holder.rotation.y;
 if(it.id==='ceo_chair_01'){
  // Sculpted racing bucket with shoulder wings, harness slots and contrast piping.
  const shell=new THREE.Shape();
  const outline=[[-.21,0],[-.32,.36],[-.29,.52],[-.18,.59],[-.15,.74],[.15,.74],[.18,.59],[.29,.52],[.32,.36],[.21,0]];
  outline.forEach(([x,y],i)=>i?shell.lineTo(x,y):shell.moveTo(x,y));shell.closePath();
  for(const x of [-.11,.11]){const slot=new THREE.Path();slot.absellipse(x,.47,.049,.022,0,Math.PI*2,true);shell.holes.push(slot);}
  const back=mesh(model,new THREE.ExtrudeGeometry(shell,{depth:.068,bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:2}),material(0x202838,.44),0,.48,-.235);
  for(const side of [-1,1]){
   const seam=new THREE.CatmullRomCurve3(outline.slice(0,6).map(([x,y])=>new THREE.Vector3(Math.abs(x)*side,y,.08)));
   mesh(back,new THREE.TubeGeometry(seam,18,.013,6,false),material(0x38bbbe),0,0,0);
  }
  box(model,0,1.11,-.14,.22,.087,.055,M.black);
 }
 if(it.kind==='sink'){
  model.position.y=.39;
  const mirror=new Reflector(new THREE.PlaneGeometry(w*.91,.62),{color:0xe6f1ef,textureWidth:384,textureHeight:384,clipBias:.004});
  mirror.material.transparent=true;mirror.material.opacity=.90;
  mirror.position.set(0,1.45,-d*.30);holder.add(mirror);
 }
 if (it.kind === 'table') simplifyTableGlass(model);
 const tag = it.id.split('_')[0];
 let screens = it.kind === 'desk' ? applyScreen(model,tag) : 0;
 const expectedScreens = it.kind === 'desk' ? it.monitors ?? 1 : 0;
 holder.remove(original);
 holder.add(model);
 if(it.kind==='desk'){
  const desk=new THREE.Group();holder.add(desk);desk.rotation.y=0;
  if(expectedScreens>0){
   holder.remove(model);table(desk,w,h,d,false);screens=0;
   const monitorAsset=await getAsset('monitor');
   const width=Math.min(.56,(w-.12)/expectedScreens-.015);
   for(let i=0;i<expectedScreens;i++){
    const x=(i-(expectedScreens-1)/2)*(width+.015);
    const display=monitorAsset && fitted(monitorAsset,[width,width*.78,.27]);
    if(display){screens+=applyScreen(display,tag);display.position.set(x,h,-d*.21);desk.add(display);}
    else monitor(desk,x,-d*.21,h,width,screenMaterial(tag));
   }
  }
  const mouse=fitted(await getAsset('mouse'),[.069,.043,.116]);
  mouse.position.set(.29,h+.004,d*.18);desk.add(mouse);
  const towerX=w*.5-.19, towerZ=-.02;
  box(desk,towerX,.27,towerZ,.215,.50,.38,M.black);
  box(desk,towerX,.28,.175,.20,.47,.012,M.trim);
  for(let j=0;j<9;j++)box(desk,towerX,.12+j*.017,.185,.15,.005,.009,M.black);
  cyl(desk,towerX+.06,.44,.187,.009,.009,M.glow).rotation.x=Math.PI/2;
  const width=Math.min(.56,(w-.12)/expectedScreens-.015);
  for(let j=0;j<expectedScreens;j++){
   const x=(j-(expectedScreens-1)/2)*(width+.015);
   const rear=-d/2-.025, port=.29+.028*j;
   const points=[[x,h+.18,-d*.21],[x+.02,h+.024,rear],[x+.04,h-.09,rear-.025],[towerX,.24,rear],[towerX,port,towerZ-.19]];
   const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
   mesh(desk,new THREE.TubeGeometry(curve,22,.008,6,false),M.black,0,0,0);
  }
  const keyboard=await getAsset('keyboard');
  if(keyboard){
   const keys=fitted(keyboard,[.39,.043,.33]);keys.position.set(0,h+.015,d*.18);desk.add(keys);
  }
 }
 setReflections(holder);
 placements.set(it.id,{applied:1,expectedScreens,screens});
 renderer.shadowMap.needsUpdate = true;
}

for (const it of LAYOUT.items) {
 const holder = new THREE.Group();
 const original = furniture(it);
 holder.add(original);
 holder.name = it.id;
 holder.position.set(...it.pos);
 holder.rotation.y = THREE.MathUtils.degToRad(it.rot_y);
 holder.scale.setScalar(it.scale);
 scene.add(holder);
 if(it.kind==='island'){
  for(const side of [-1,1]){rectSolid(cx+side*2.35,cz,.43,2.27);for(const edge of [-1,1])rectSolid(cx+side*1.48,cz+edge*1.12,1.85,.36);}
  for(const center of [-1.1,1.1]){rectSolid(cx+center,cz,.70,.70);for(const dx of [-.57,.57])rectSolid(cx+center+dx,cz,.46,.46); }

 }else if (it.kind !== 'display') {
  const a = holder.rotation.y, [w,,d] = it.size;
  rectSolid(it.pos[0],it.pos[2],(Math.abs(Math.cos(a))*w+Math.abs(Math.sin(a))*d)*it.scale,(Math.abs(Math.sin(a))*w+Math.abs(Math.cos(a))*d)*it.scale);
 }
 if (it.asset_key) upgradeJobs.push(() => upgradeFurniture(holder,original,it));
 if (it.kind === 'island') buildIsland(holder,it);
}
(async () => {
 const keys = Object.keys(manifest);
 let index = 0;
 await Promise.all(Array.from({length:4},async () => {
  while (index < keys.length) await getAsset(keys[index++]);
 }));
 const outcomes = await Promise.allSettled(upgradeJobs.map(job => job()));
 for (const outcome of outcomes) if (outcome.status === 'rejected') console.error(outcome.reason);
 modelsSettled = true;
 report();
})();
// Overhead nameplates are visible in overview, suppressed in walking mode.
const labels=new THREE.Group();scene.add(labels);function label(name,x,z){const c=document.createElement('canvas');c.width=512;c.height=96;const ctx=c.getContext('2d');ctx.fillStyle='#f5f0e5';ctx.roundRect(4,4,504,88,22);ctx.fill();ctx.fillStyle='#263c32';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 49px sans-serif';ctx.fillText(name,256,48,475);const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,depthTest:false}));sp.position.set(x,2.8,z);sp.scale.set(Math.min(3.5,Math.max(1.4,name.length*.42)),.54,1);labels.add(sp);}
for(const r of LAYOUT.zones){const [a,b,c,d]=r.bounds;label(r.name,(a+b)/2,(c+d)/2);}label('中央交流島',-.4,-.15);
const anchorGroup=new THREE.Group();scene.add(anchorGroup);anchorGroup.visible=false;for(const a of LAYOUT.anchors){let m=mesh(anchorGroup,new THREE.SphereGeometry(.085,10,8),M.glow,...a.pos);m.name=a.id;}
// Overhead fittings are visible in walking mode, while the roof stays open in the overview.
const slidingDoors=[];
for(const door of LAYOUT.doors.filter(o=>o.a[1]===o.b[1]&&o.a[0]>=.3&&o.b[0]<=4.8&&[2.45,6.25].includes(o.a[1]))){
 const width=door.b[0]-door.a[0],x=(door.a[0]+door.b[0])/2,z=door.a[1];
 const leaf=new THREE.Group();upper.add(leaf);leaf.position.set(x,0,z+.085);
 box(leaf,0,door.height/2,0,width-.025,door.height-.045,.065,M.wood);
 box(leaf,width*.33,1,.054,.035,.26,.045,M.trim);
 slidingDoors.push({leaf,x,z,width});
}
const roomLights = [];
function accent(color, daytime, nighttime, range, x, y, z) {
 const light = new THREE.PointLight(color,daytime,range,2);
 light.position.set(x,y,z);
 scene.add(light);
 roomLights.push({light,daytime,nighttime});
}
for (const r of LAYOUT.zones) {
 const [a,b,c,d] = r.bounds, x = (a+b)/2, z = (c+d)/2;
 const cool = ['data','game'].includes(r.id);
 accent(cool ? 0xbacaff : 0xffd6a2, 8, cool ? 30 : 40, 7, x, 2.79, z);
 downlight(upper,x,z);
 downlight(upper,x,z+(d-c)*.28);
 downlight(upper,x,z-(d-c)*.28);
}
accent(0xffcc8b, 2.0, 7.5, 2.4, .8,.6,.37);
accent(0xffc784, 1.8, 8.2, 2.2, -2.24,.52,.29);
accent(0xffca94, .8, 2.7, 1.8, -10.04,.14,4.12);
accent(0xffca94, .8, 2.7, 1.8, -8.36,.14,4.12);
setReflections(scene);
// Collision and navigation grid. Every traversable cell accounts for avatar radius.
const radius=.21, step=.15,nx=Math.floor(W/step),nz=Math.floor(D/step),walkable=new Uint8Array(nx*nz);
function clear(x,z){if(x<-W/2+radius||x>W/2-radius||z<-D/2+radius||z>D/2-radius)return false;return !solid.some(o=>x>o.x0-radius&&x<o.x1+radius&&z>o.z0-radius&&z<o.z1+radius);}
const ix=x=>Math.max(0,Math.min(nx-1,Math.floor((x+W/2)/step))),iz=z=>Math.max(0,Math.min(nz-1,Math.floor((z+D/2)/step))),idx=(x,z)=>z*nx+x,coord=i=>[(i%nx+.5)*step-W/2,(Math.floor(i/nx)+.5)*step-D/2];
for(let i=0;i<walkable.length;i++)walkable[i]=+clear(...coord(i));
function nearest(x,z){let best=-1,dist=Infinity;const gx=ix(x),gz=iz(z);for(let dz=-12;dz<=12;dz++)for(let dx=-12;dx<=12;dx++){let a=gx+dx,b=gz+dz;if(a<0||b<0||a>=nx||b>=nz)continue;let i=idx(a,b);if(!walkable[i])continue;let [xx,zz]=coord(i),q=(x-xx)**2+(z-zz)**2;if(q<dist){dist=q;best=i;}}return best;}
function pathfind(x,z,tx,tz){const start=nearest(x,z),goal=nearest(tx,tz);if(start<0||goal<0)return null;const prev=new Int32Array(nx*nz).fill(-1),queue=new Int32Array(nx*nz);let head=0,tail=1;queue[0]=start;prev[start]=start;while(head<tail){let i=queue[head++];if(i===goal)break;let gx=i%nx,gz=Math.floor(i/nx);for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){let a=gx+dx,b=gz+dz;if(a<0||a>=nx||b<0||b>=nz)continue;let j=idx(a,b);if(prev[j]>=0||!walkable[j]||(dx&&dz&&(!walkable[idx(a,gz)]||!walkable[idx(gx,b)])))continue;prev[j]=i;queue[tail++]=j;}}if(prev[goal]<0)return null;let path=[];for(let i=goal;i!==start;i=prev[i])path.push(coord(i));path.push(coord(start));return path.reverse();}
const places=[{id:'lobby',name:'大廳',visit:[-9,6.9]},{id:'center',name:'中央交流島',visit:[-5.1,0]},...LAYOUT.zones.filter(r=>r.id!=='lobby')];
const $=id=>document.getElementById(id),status=t=>{$('status').textContent=t;};for(const r of places){let o=document.createElement('option');o.value=r.id;o.textContent=r.name;$('dest').append(o);}
let mode='overview',player=new THREE.Vector3(-8.9,1.62,7.35),yaw=0,pitch=0,route=[],tour=[],wait=0,goalName='',arrived='';const keys=new Set();let drag=null, lookAt=null, destination=null;
function showMode(m){mode=m;const walk=m==='walk';upper.visible=walk;renderer.shadowMap.needsUpdate=true;labels.visible=!walk;controls.enabled=!walk;$('cross').style.display=walk?'block':'none';$('overview').classList.toggle('active',!walk);$('walk').classList.toggle('active',walk);if(!walk){route=[];tour=[];wait=0;drag=null;keys.clear();lookAt=null;const distance=Math.max(1,1.35/camera.aspect);camera.position.set(17*distance,30*distance,21*distance);controls.target.set(0,.35,0);controls.update();}else updateCamera();}
function updateCamera(){camera.position.copy(player);camera.position.y+=stepHeight(player.x,player.z);camera.rotation.order='YXZ';camera.rotation.set(pitch,yaw,0);}
function move(dx,dz){const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.07));for(let j=0;j<n;j++){if(clear(player.x+dx/n,player.z))player.x+=dx/n;if(clear(player.x,player.z+dz/n))player.z+=dz/n;}}
function go(id){let r=places.find(p=>p.id===id);if(!r)return false;if(mode!=='walk')showMode('walk');let path=pathfind(player.x,player.z,...r.visit);if(!path){status('無法抵達 '+r.name+'，請改選其他房間。');return false;}route=path;destination=r;lookAt=null;goalName=r.name;arrived='';status('前往 '+r.name+'…');return true;}
function stop(){route=[];tour=[];wait=0;lookAt=null;status('已停止自動導覽');}
$('overview').onclick=()=>{showMode('overview');status('全景模式：拖曳旋轉、滾輪縮放');};$('walk').onclick=()=>{showMode('walk');status('行走模式：WASD 或方向鍵，拖曳轉向');};$('go').onclick=()=>{tour=[];wait=0;go($('dest').value);};$('tour').onclick=()=>{tour=['center','meeting','design','marketing','ceo','data','women','men','game'];wait=0;go('lobby');};$('stop').onclick=stop;$('toggleAnchors').onclick=()=>{anchorGroup.visible=!anchorGroup.visible;};$('night').onclick=()=>{isNight=!isNight;scene.background.set(isNight?0x1b2633:0xcdd9d0);sun.intensity=isNight?.16:1.85;hemi.intensity=isNight?.48:1.28;roomLights.forEach(({light,daytime,nighttime})=>light.intensity=isNight?nighttime:daytime);setReflections(scene);$('night').textContent=isNight?'切換日景':'切換夜景';};
const keymap={arrowup:'w',arrowdown:'s',arrowleft:'a',arrowright:'d'};addEventListener('keydown',e=>{if(e.target.matches('select,input,textarea'))return;let k=keymap[e.key.toLowerCase()]||e.key.toLowerCase();if(['w','a','s','d','shift'].includes(k)){keys.add(k);e.preventDefault();if(mode==='walk'&&k!=='shift'){lookAt=null;if(route.length||tour.length)stop();}}if(e.key==='Escape')stop();});addEventListener('keyup',e=>keys.delete(keymap[e.key.toLowerCase()]||e.key.toLowerCase()));addEventListener('blur',()=>keys.clear());
renderer.domElement.addEventListener('pointerdown',e=>{if(mode!=='walk')return;lookAt=null;drag=[e.clientX,e.clientY];renderer.domElement.setPointerCapture(e.pointerId);});renderer.domElement.addEventListener('pointermove',e=>{if(!drag||mode!=='walk')return;yaw-=(e.clientX-drag[0])*.004;pitch=THREE.MathUtils.clamp(pitch-(e.clientY-drag[1])*.004,-1.3,1.3);drag=[e.clientX,e.clientY];});for(const event of ['pointerup','pointercancel'])renderer.domElement.addEventListener(event,()=>drag=null);
for(const b of document.querySelectorAll('[data-key]')){b.onpointerdown=e=>{e.preventDefault();if(mode!=='walk')showMode('walk');lookAt=null;if(route.length||tour.length)stop();keys.add(b.dataset.key);b.setPointerCapture(e.pointerId);};b.onpointerup=b.onpointercancel=()=>keys.delete(b.dataset.key);}
// Live overview map using the same coordinates as the 3D walls.
const mc=$('map'),ctx=mc.getContext('2d'),mx=x=>(x+12)*20,mz=z=>(z+8)*20;
function drawMap(){ctx.fillStyle='#e8dfca';ctx.fillRect(0,0,480,320);for(const r of LAYOUT.zones){const [a,b,c,d]=r.bounds;ctx.fillStyle=r.color;ctx.fillRect(mx(a),mz(c),(b-a)*20,(d-c)*20);ctx.fillStyle='#263c32';ctx.textAlign='center';ctx.font='bold 11px sans-serif';ctx.fillText(r.name,mx((a+b)/2),mz((c+d)/2),Math.max(20,(b-a)*20-5));}ctx.fillStyle='#78946c';ctx.beginPath();ctx.ellipse(mx(-.4),mz(-.15),82,22,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#3e4840';ctx.lineWidth=2.5;for(const w of LAYOUT.walls){ctx.beginPath();ctx.moveTo(mx(w.a[0]),mz(w.a[1]));ctx.lineTo(mx(w.b[0]),mz(w.b[1]));ctx.stroke();}if(route.length){ctx.beginPath();ctx.moveTo(mx(player.x),mz(player.z));for(const [x,z] of route)ctx.lineTo(mx(x),mz(z));ctx.strokeStyle='#a45d25';ctx.lineWidth=2;ctx.stroke();}ctx.fillStyle='#1768ad';ctx.beginPath();ctx.arc(mx(player.x),mz(player.z),5,0,Math.PI*2);ctx.fill();}
mc.onclick=e=>{const r=mc.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*24-12,z=(e.clientY-r.top)/r.height*16-8;let a=LAYOUT.zones.find(p=>x>=p.bounds[0]&&x<=p.bounds[1]&&z>=p.bounds[2]&&z<=p.bounds[3]);if(!a)a=places.find(p=>p.id==='center');$('dest').value=a.id;tour=[];wait=0;go(a.id);};
const clock=new THREE.Clock();showMode('overview');status('全景模式：拖曳旋轉、滾輪縮放');document.getElementById('boot').hidden=true;window.officeReady=true;
// Debug hook for reproducible route checks (not required for normal use).
window.officeCheck=()=>({mode,isNight,player:player.toArray(),yaw,pitch,modelsSettled,assets:{...results},
  placements:Object.fromEntries(placements),screenUV:[...screenUV.values()],render:{...renderer.info.render},objects:LAYOUT.items.length,walls:LAYOUT.walls.length,doors:LAYOUT.doors.length,spawnClear:clear(player.x,player.z),routes:places.map(r=>({name:r.name,reachable:!!pathfind(-8.9,7.35,...r.visit)})),restroomStalls:[[1.75,6.85],[3.18,6.85],[4.18,6.85]].map(([x,z])=>({x,z,reachable:!!pathfind(-8.9,7.35,x,z),cell:nearest(x,z)>=0?coord(nearest(x,z)):null}))});
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);if(mode==='overview')showMode('overview');});
renderer.setAnimationLoop(()=>{const dt=Math.min(clock.getDelta(),.05);for(const door of slidingDoors){
 const open=mode==='walk'&&Math.hypot(player.x-door.x,player.z-door.z)<1.35;
 door.leaf.position.x=THREE.MathUtils.damp(door.leaf.position.x,door.x+(open?door.width:0),14,dt);
}if(mode==='walk'){if(route.length){const [x,z]=route[0],dx=x-player.x,dz=z-player.z,len=Math.hypot(dx,dz);if(len<.045){route.shift();if(!route.length){arrived=goalName;status('已抵達 '+arrived);wait=1.85;
const targets={center:[-.4,-.15],lobby:[-9.2,3.4]};
const bounds=destination.bounds;
lookAt=targets[destination.id] || (bounds && [(bounds[0]+bounds[1])/2,(bounds[2]+bounds[3])/2]);}}else{let desired=Math.atan2(-dx,-dz);let diff=Math.atan2(Math.sin(desired-yaw),Math.cos(desired-yaw));yaw+=diff*Math.min(1,dt*8);pitch*=Math.max(0,1-dt*4);const speed=Math.min(1.8*dt,len);move(dx/len*speed,dz/len*speed);}}else{
if(lookAt){
 const desired=Math.atan2(player.x-lookAt[0],player.z-lookAt[1]), difference=Math.atan2(Math.sin(desired-yaw),Math.cos(desired-yaw));
 yaw+=difference*Math.min(1,dt*4);
 pitch+=( (destination.id==='center'?-.115:0)-pitch)*Math.min(1,dt*4);
 if(Math.abs(difference)<.012)lookAt=null;
}
if(tour.length){wait-=dt;if(wait<=0){let next=tour.shift();if(!go(next))wait=.1;}}
}let f=(keys.has('w')?1:0)-(keys.has('s')?1:0),s=(keys.has('d')?1:0)-(keys.has('a')?1:0);if(f||s){let speed=(keys.has('shift')?3.3:1.9)*dt/Math.hypot(f,s);move((-Math.sin(yaw)*f+Math.cos(yaw)*s)*speed,(-Math.cos(yaw)*f-Math.sin(yaw)*s)*speed);}updateCamera();}else controls.update();drawMap();renderer.render(scene,camera);});


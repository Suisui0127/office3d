import fs from 'node:fs';
const layout=JSON.parse(fs.readFileSync(new URL('../office_layout.json',import.meta.url),'utf8'));
const source=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const start=source.indexOf('const radius=.21'),end=source.indexOf('const $=id=>',start);
if(start<0||end<0)throw new Error('Navigation section not found');
const solid=[];
function rectSolid(x,z,w,d){solid.push({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2});}
for(const w of layout.walls){const [x,z]=w.a,[X,Z]=w.b;rectSolid((x+X)/2,(z+Z)/2,z===Z?Math.abs(X-x):.13,z===Z?.13:Math.abs(Z-z));}
for(const it of layout.items){if(it.kind==='display')continue;const [w,h,d]=it.size,a=it.rot_y*Math.PI/180;rectSolid(it.pos[0],it.pos[2],(Math.abs(Math.cos(a))*w+Math.abs(Math.sin(a))*d)*it.scale,(Math.abs(Math.sin(a))*w+Math.abs(Math.cos(a))*d)*it.scale);}
const checks=new Function('LAYOUT','solid','W','D',source.slice(start,end)+`\nreturn [{name:'Spawn clear',ok:clear(-8.9,7.35)},...places.map(r=>({name:r.name,ok:!!pathfind(-8.9,7.35,...r.visit)})),...[[1.75,6.85],[3.18,6.85],[4.18,6.85]].map(([x,z])=>({name:'Stall '+x+','+z,ok:!!pathfind(-8.9,7.35,x,z)}))];`)(layout,solid,layout.room.width,layout.room.depth);
for(const c of checks)console.log(c.ok?'PASS':'FAIL',c.name);
if(checks.some(c=>!c.ok))process.exitCode=1;

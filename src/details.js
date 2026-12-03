import * as THREE from 'three';

const bronze = new THREE.MeshStandardMaterial({ color: 0xa2784d, roughness: .42, metalness: .42 });
const lightTrim = new THREE.MeshBasicMaterial({ color: 0xffc67c, toneMapped: false });
const lampFace = new THREE.MeshBasicMaterial({ color: 0xffecd5, toneMapped: false });
const oak = surface('oak');
const marble = surface('marble');
const gravel = surface('gravel');

function randomSequence(seed) {
    return () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
    };
}

function surface(kind) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const random = randomSequence(21);
    const palettes = {
        oak: ['#a87951', '#ead0a4', '#3f1c0f'],
        marble: ['#eee6d9', '#fff9ed', '#9d8d77'],
        gravel: ['#5b5135', '#b8a382', '#282417']
    };
    const [base, pale, dark] = palettes[kind];
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);
    if (kind === 'marble') {
        for (let i = 0; i < 74; i++) {
            const y = random() * 1024 - 256;
            ctx.strokeStyle = (i % 3 ? dark : pale) + '47';
            ctx.lineWidth = .4 + random() * 2.8;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.bezierCurveTo(164, y - 123, 248, y + 86, 512, y - 115);
            ctx.stroke();
        }
    } else {
        const wood = kind === 'oak';
        for (let i = 0; i < (wood ? 2100 : 6600); i++) {
            ctx.fillStyle = (i % 3 ? dark : pale) + (wood ? '25' : '60');
            ctx.fillRect(random() * 512, random() * 512, wood ? 1 + random() * 2 : 1 + random() * 6, wood ? 14 + random() * 220 : 1 + random() * 4);
        }
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    return new THREE.MeshStandardMaterial({ map, roughness: kind === 'marble' ? .51 : .78 });
}

function part(group, geometry, material, x = 0, y = 0, z = 0) {
    const object = new THREE.Mesh(geometry, material);
    object.position.set(x, y, z);
    object.castShadow = material !== lightTrim && material !== lampFace;
    object.receiveShadow = object.castShadow;
    group.add(object);
    return object;
}

function slab(group, shape, y, height, mat, bevel = .014) {
    const geo = new THREE.ExtrudeGeometry(shape, {
        depth: height - bevel * 2, bevelEnabled: true, bevelSize: bevel,
        bevelThickness: bevel, bevelSegments: 2, curveSegments: 20
    });
    const object = part(group, geo, mat, 0, y + bevel);
    object.rotation.x = -Math.PI / 2;
    return object;
}

function arcBand(width, depth, inset = 0) {
    const x = width / 2 - inset;
    const shape = new THREE.Shape();
    shape.moveTo(-x, -depth * .18 + inset);
    shape.quadraticCurveTo(0, -depth * .93 + inset, x, -depth * .18 + inset);
    shape.lineTo(x, depth * .44 - inset);
    shape.quadraticCurveTo(0, -depth * .15 - inset, -x, depth * .44 - inset);
    shape.closePath();
    return shape;
}

export function reception(group, [w, h, d]) {
    const width = w - .05;
    slab(group, arcBand(width, d, .058), 0, .105, bronze);
    slab(group, arcBand(width, d, .034), .108, .032, lightTrim, .004);
    slab(group, arcBand(width, d, .023), .142, h - .214, oak);
    slab(group, arcBand(width, d, .009), h - .073, .073, marble, .018);
    const flutes = new THREE.InstancedMesh(new THREE.CylinderGeometry(.012, .012, h - .26, 6), oak, 64);
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < flutes.count; i++) {
        const u = i / (flutes.count - 1);
        const x = (u - .5) * (width - .085);
        const z = d * (.18 + 1.5 * u * (1 - u)) - .018;
        flutes.setMatrixAt(i, matrix.makeTranslation(x, .142 + (h - .26) / 2, z));
    }
    flutes.castShadow = true;
    flutes.receiveShadow = true;
    group.add(flutes);
}

function ellipse(rx, rz) {
    const shape = new THREE.Shape();
    shape.absellipse(0, 0, rx, rz, 0, Math.PI * 2);
    return shape;
}

export function islandPlanter(group, [w, , d]) {
    const rx = w / 2, rz = d / 2;
    slab(group, ellipse(rx - .077, rz - .077), 0, .078, bronze);
    slab(group, ellipse(rx - .044, rz - .044), .079, .028, lightTrim, .004);
    slab(group, ellipse(rx - .035, rz - .035), .11, .29, oak);
    const rim = ellipse(rx - .03, rz - .03);
    const opening = new THREE.Path();
    opening.absellipse(0, 0, rx - .13, rz - .13, 0, Math.PI * 2, true);
    rim.holes.push(opening);
    slab(group, rim, .395, .075, marble, .012);
    const soil = part(group, new THREE.ShapeGeometry(ellipse(rx - .09, rz - .09), 64), gravel, 0, .43);
    soil.rotation.x = -Math.PI / 2;
    const stones = new THREE.InstancedMesh(
        new THREE.IcosahedronGeometry(1, 0),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .95 }), 120
    );
    const random = randomSequence(83);
    const pebble = new THREE.Object3D();
    const stoneColors = [0xe1d5be, 0xb3a28a, 0xcfbc99, 0x9e9078].map(color => new THREE.Color(color));
    for (let i = 0; i < stones.count; i++) {
        const x = (random() - .5) * 6.8;
        const z = Math.sin(x * 1.25) * .23 + (random() - .5) * .47;
        const radius = .024 + random() * .044;
        pebble.position.set(x, .44, z);
        pebble.rotation.y = random() * Math.PI;
        pebble.scale.set(radius, radius * .44, radius * .71);
        pebble.updateMatrix();
        stones.setMatrixAt(i, pebble.matrix);
        stones.setColorAt(i, stoneColors[i % stoneColors.length]);
    }
    stones.receiveShadow = true;
    group.add(stones);
    understory(group);
    for (const x of [-3.25, 3.25]) {
        part(group, new THREE.CylinderGeometry(.34, .34, .13, 24), bronze, x, .49);
        part(group, new THREE.CylinderGeometry(.47, .42, .084, 32), oak, x, .586);
    }
}

export function cabinet(group, [w, h, d], openShelves) {
    const panel = (x, y, z, width, height, depth, mat = oak) =>
        part(group, new THREE.BoxGeometry(width, height, depth), mat, x, y, z);
    panel(0, .052, 0, w - .12, .104, d - .08, bronze);
    panel(0, h - .023, 0, w, .046, d);
    panel(0, h / 2, -d * .445, w, h - .09, d * .11);
    const doors = Math.max(2, Math.round(w / .51));
    const width = w / doors;
    const colors = [0x3d544a, 0x967752, 0xb5a692, 0x653f42, 0x4e6671].map(color => new THREE.MeshStandardMaterial({ color, roughness: .9 }));
    for (let i = 0; i < doors; i++) {
        const x = -w / 2 + (i + .5) * width;
        panel(x - width / 2 + .016, (h + .104) / 2, 0, .032, h - .104, d);
        if (openShelves && i % 2 === 0) {
            for (let shelf = 0; shelf < 3; shelf++) {
                const y = .105 + shelf * (h - .16) / 3;
                panel(x, y, 0, width, .032, d);
                for (let book = 0; book < 6; book++) {
                    const height = .13 + ((book * 3 + shelf) % 5) * .021;
                    panel(x - width * .31 + book * width * .107, y + .016 + height / 2, .017, width * .087, height, d * .44, colors[(book + shelf) % colors.length]);
                }
            }
        } else {
            panel(x, (h + .085) / 2, d * .21, width - .016, h - .12, d * .52);
            panel(x, h - .131, d * .483, .103, .015, .021, bronze);
        }
    }
}

export function arcade(group, [w, h, d], screen) {
    const dark = new THREE.MeshStandardMaterial({ color: 0x131d28, roughness: .53 });
    const violet = new THREE.MeshStandardMaterial({ color: 0x6d4695, roughness: .61 });
    const mint = new THREE.MeshBasicMaterial({ color: 0x90ebd0 });
    const body = new THREE.Shape();
    [
        [-d * .5, .015], [d * .5, .015], [d * .5, h * .53], [d * .31, h * .6],
        [d * .12, h * .82], [d * .38, h * .88], [d * .38, h - .013], [-d * .41, h - .013]
    ].forEach(([z, y], i) => i ? body.lineTo(-z, y) : body.moveTo(-z, y));
    body.closePath();
    const shell = part(group, new THREE.ExtrudeGeometry(body, { depth: w - .024, bevelSize: .01, bevelThickness: .01, bevelSegments: 2 }), [violet, dark], -w / 2 + .012);
    shell.rotation.y = Math.PI / 2;
    const panel = (width, height, thickness, mat, y, z) => part(group, new THREE.BoxGeometry(width, height, thickness), mat, 0, y, z);
    const glass = panel(w * .79, h * .218, .012, screen, h * .714, d * .225);
    glass.rotation.x = -.36;
    panel(w * .81, h * .076, .022, mint, h * .929, d * .382);
    const controls = panel(w * .86, .046, d * .28, dark, h * .556, d * .363);
    controls.rotation.x = -.26;
    for (let i = 0; i < 6; i++) {
        part(group, new THREE.CylinderGeometry(.02, .021, .016, 10), i % 2 ? violet : mint,
            w * (.05 + (i % 3) * .11), h * .576 + (i < 3 ? 0 : .01), d * (i < 3 ? .39 : .31));
    }
    part(group, new THREE.CylinderGeometry(.013, .015, .08, 10), dark, -w * .22, h * .59, d * .35);
    part(group, new THREE.SphereGeometry(.031, 12, 8), mint, -w * .22, h * .625, d * .35);
    panel(w * .25, .086, .02, bronze, h * .38, d * .502);
}

export function urinal(group, [w, h, d], ceramic) {
    const metal = new THREE.MeshStandardMaterial({ color: 0x969ea1, metalness: .75, roughness: .23 });
    const center = .69;
    const profile = [
        [.02, -.05], [.30, -.12], [.59, -.04], [.81, .18], [.93, .46],
        [1, .63], [.98, .78], [.83, .69], [.69, .36], [.44, .14], [.12, .1], [0, .1]
    ];
    const positions = [], indices = [];
    const segments = 40;
    for (const [radius, depth] of profile) {
        for (let i = 0; i <= segments; i++) {
            const a = i / segments * Math.PI * 2;
            const y = Math.sin(a) * radius;
            positions.push(Math.cos(a) * radius * w * (.46 + y * .12), y * h * .43 + center, depth * d * (.45 - y * .17));
        }
    }
    for (let row = 0; row < profile.length - 1; row++) {
        for (let col = 0; col < segments; col++) {
            const a = row * (segments + 1) + col, b = a + segments + 1;
            indices.push(a, b, a + 1, b, b + 1, a + 1);
        }
    }
    const bowl = new THREE.BufferGeometry();
    bowl.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    bowl.setIndex(indices);
    bowl.computeVertexNormals();
    const porcelain = ceramic.clone();
    porcelain.side = THREE.DoubleSide;
    part(group, bowl, porcelain);
    const drain = part(group, new THREE.CylinderGeometry(.025, .025, .012, 16), metal, 0, center - h * .22, d * .121);
    drain.rotation.x = Math.PI / 3;
    part(group, new THREE.CylinderGeometry(.018, .018, .22, 12), metal, 0, 1.04, -d * .015);
    part(group, new THREE.CylinderGeometry(.044, .044, .062, 16), metal, 0, 1.135, -d * .015);
}

const rugMaterials = new Map();
export function rug(group, x, z, rx, rz, color) {
    if (!rugMaterials.has(color)) {
        const base = new THREE.MeshStandardMaterial({ color, roughness: 1, bumpMap: gravel.map, bumpScale: .016 });
        rugMaterials.set(color, base);
    }
    const object = part(group, new THREE.CircleGeometry(1, 60), rugMaterials.get(color), x, .055, z);
    object.rotation.x = -Math.PI / 2;
    object.scale.set(rx, rz, 1);
    object.castShadow = false;
}

export function downlight(group, x, z) {
    part(group, new THREE.CylinderGeometry(.079, .079, .039, 16), bronze, x, 2.96, z);
    part(group, new THREE.CircleGeometry(.064, 16), lampFace, x, 2.939, z).rotation.x = Math.PI / 2;
}


export function canopy(group, height) {
    const backing = new THREE.MeshStandardMaterial({color: 0x473c31, roughness: .85});
    const panel = part(group, new THREE.BoxGeometry(8.9,.04,2.35), backing, -.4,height-.024,-.15);
    panel.castShadow = false;
    const strips = new THREE.InstancedMesh(new THREE.BoxGeometry(.05,.04,2.32), oak, 56);
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < strips.count; i++) {
        strips.setMatrixAt(i, matrix.makeTranslation(-4.78+i*.159,height-.06,-.15));
    }
    group.add(strips);
    for (const z of [-1.18,.87]) {
        part(group, new THREE.BoxGeometry(8.7,.016,.025), lightTrim, -.4,height-.082,z);
    }
    for (const x of [-3,-.4,2.2]) downlight(group,x,-.15);
}

export function lobbySign(group) {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 384;
    const context = canvas.getContext('2d');
    const fade = context.createLinearGradient(0,0,768,384);
    fade.addColorStop(0,'#1c332c');
    fade.addColorStop(1,'#395447');
    context.fillStyle = fade;
    context.fillRect(0,0,768,384);
    context.strokeStyle = '#a59768';
    context.strokeRect(18,18,732,348);
    context.strokeStyle = '#ddcc9b';
    context.lineWidth = 4;
    for (let i = 0; i < 5; i++) {
        context.beginPath();
        context.moveTo(384,172);
        context.quadraticCurveTo(320+i*31,119,310+i*37,75+Math.abs(2-i)*16);
        context.stroke();
    }
    context.textAlign = 'center';
    context.fillStyle = '#f4e6c8';
    context.font = '600 64px system-ui';
    context.fillText('芋風行銷總部',384,253);
    context.font = '21px system-ui';
    context.letterSpacing = '6px';
    context.fillText('YUFENG MARKETING  /  RECEPTION',384,305);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const graphics = new THREE.MeshStandardMaterial({map, roughness: .68, emissive: 0x203b2d, emissiveIntensity: .17});
    const frame = part(group, new THREE.BoxGeometry(.071,1.02,1.96), bronze, -11.9,1.88,4.14);
    frame.castShadow = false;
    part(group, new THREE.PlaneGeometry(1.9,.95), graphics, -11.86,1.88,4.14).rotation.y = Math.PI/2;
}

function understory(group) {
    const geometry = new THREE.PlaneGeometry(1, 1, 2, 8);
    const position = geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
        const t = position.getY(i) + .5;
        const x = position.getX(i);
        position.setXYZ(i, x*(.06+.94*Math.sin(Math.PI*t)**.72), t*.77 + Math.sin(Math.PI*t)*.36, t*.68 - Math.abs(x)*.14*Math.sin(Math.PI*t));
    }
    geometry.computeVertexNormals();
    const material = new THREE.MeshStandardMaterial({color:0xffffff,roughness:.68,side:THREE.DoubleSide});
    const clusters = [[-2.64,.13,.47],[-1.97,.41,.48],[-1.45,-.31,.41],[-.94,.21,.52],[-.41,.07,.48],
        [.19,.54,.32],[.49,-.48,.39],[1.64,-.5,.31],[2.21,.4,.46],[2.83,.21,.35]];
    const vegetation = new THREE.InstancedMesh(geometry,material,clusters.length*12);
    const pose = new THREE.Object3D();
    const color = new THREE.Color();
    const random = randomSequence(23);
    clusters.forEach(([x,z,scale],cluster) => {
        for (let j = 0; j < 12; j++) {
            const spread = scale * (.72 + random()*.68);
            pose.position.set(x + (random()-.5)*.16,.435,z + (random()-.5)*.11);
            pose.rotation.y = j*2.4 + cluster;
            pose.scale.set(spread*(.13+random()*.15),spread*(.58+random()*.62),spread);
            pose.updateMatrix();
            vegetation.setMatrixAt(cluster*12+j,pose.matrix);
            color.setHSL(.21+random()*.12,.43+random()*.24,.30+random()*.16,THREE.SRGBColorSpace);
            vegetation.setColorAt(cluster*12+j,color);
        }
    });
    vegetation.castShadow = true;
    vegetation.receiveShadow = true;
    group.add(vegetation);
}

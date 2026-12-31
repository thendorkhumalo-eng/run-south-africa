// The 3D map: relief from real heights, painted layers, moving wind and sea, and what you build.
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
window.dispatchEvent(new Event('mapcode')); // the map's code is here, so the heights may load now
// Wait for the real heights, so the land appears once, finished. After 15 seconds, start with the simpler shape.
await Promise.race([TERRAIN.ready, new Promise(r => setTimeout(r, 15000))]); const early = TERRAIN.fine;
const {box, dem, land} = GEO, [L0, B0, R0, T0] = box, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const height = TERRAIN.height;
const X = lon => (lon-24.6)*.875, Z = lat => -(lat+29), Y = m => m/3000*1.35;
const lonOf = x => x/.875+24.6, latOf = z => -z-29, at = (lon, lat, up = 0) => new THREE.Vector3(X(lon), Y(TERRAIN.standing(lon,lat))+up, Z(lat));
const inRing = (r, x, y) => { let c = false; for (let i = 0, j = r.length-1; i < r.length; j = i++) if ((r[i][1]>y) !== (r[j][1]>y) && x < (r[j][0]-r[i][0])*(y-r[i][1])/(r[j][1]-r[i][1])+r[i][0]) c = !c; return c; };
const PN = Object.keys(Sim.PROV), others = Object.keys(land).filter(k => !PN.includes(k));
const provAt = (x, y) => PN.find(p => land[p].some(r => inRing(r,x,y))) || null;
const isSea = (x, y) => !provAt(x,y) && !others.some(p => land[p].some(r => inRing(r,x,y)));
const nearSea = (x, y) => { for (let a = 0; a < 6.28; a += .52) if (isSea(x+.32*Math.cos(a), y+.28*Math.sin(a))) return true; return false; };

const host = document.getElementById('map'), tags = document.getElementById('tags');
const renderer = new THREE.WebGLRenderer({antialias:true}); renderer.setPixelRatio(Math.min(2, devicePixelRatio)); host.prepend(renderer.domElement);
renderer.domElement.setAttribute('aria-label', '3D relief map of South Africa'); renderer.domElement.setAttribute('role','img');
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, .1, 100), ctl = new OrbitControls(cam, renderer.domElement);
ctl.target.set(0,0,.1); ctl.enableDamping = !still; ctl.minDistance = 3; ctl.maxDistance = 30; ctl.maxPolarAngle = 1.35; ctl.screenSpacePanning = false; ctl.zoomToCursor = true; ctl.mouseButtons = {LEFT:THREE.MOUSE.PAN, MIDDLE:THREE.MOUSE.ROTATE, RIGHT:THREE.MOUSE.ROTATE}; ctl.touches = {ONE:THREE.TOUCH.PAN, TWO:THREE.TOUCH.DOLLY_ROTATE};
scene.add(new THREE.HemisphereLight(0xffffff, 0x9a8a70, 2.2)); const sun = new THREE.DirectionalLight(0xfff2d8, 2.4); sun.position.set(-6,9,-4); scene.add(sun);

// Terrain
const nx = 520, ny = 380, geo = new THREE.PlaneGeometry(1,1,nx,ny), pos = geo.attributes.position;
const shape = () => { for (let j = 0, k = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, k++) { const lon = L0+(R0-L0)*i/nx, lat = T0+(B0-T0)*j/ny; pos.setXYZ(k, X(lon), Y(TERRAIN.standing(lon,lat)), Z(lat)); } pos.needsUpdate = true; geo.computeBoundingSphere(); }; shape();
const S = 92, CW = Math.round((R0-L0)*S), CH = Math.round((T0-B0)*S), cv = Object.assign(document.createElement('canvas'), {width:CW, height:CH}), g = cv.getContext('2d');
const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
const ground = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({map:tex, side:THREE.DoubleSide})); scene.add(ground);
const seaCol = {light:'#0f7285', dark:'#0a4552'}, mode = () => { const t = document.documentElement.dataset.theme; return t || (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light'); };
const deep = new THREE.Mesh(new THREE.PlaneGeometry(400,400).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial()); deep.position.y = -.02; scene.add(deep);

const px = lon => (lon-L0)*S, py = lat => (T0-lat)*S;
const path = names => { const p = new Path2D(); for (const n of names) for (const r of land[n]) { r.forEach((c,i) => i ? p.lineTo(px(c[0]),py(c[1])) : p.moveTo(px(c[0]),py(c[1]))); p.closePath(); } return p; };
const ENC = path(['LSO','SWZ']), SA = path(PN), NB = path(others), PP = Object.fromEntries(PN.map(n => [n, path([n])]));
const ramp = (stops, v) => { let i = 1; while (i < stops.length-1 && v > stops[i][0]) i++; const [a,p] = stops[i-1], [b,q] = stops[i], t = Sim.clamp((v-a)/(b-a),0,1); return p.map((c,k) => c+(q[k]-c)*t); };
const hex = h => [1,3,5].map(i => parseInt(h.slice(i,i+2),16)), RAMP = o => o.map(([v,h]) => [v,hex(h)]);
const R = {
  land:RAMP([[0,'#8fae62'],[350,'#c3bd6c'],[900,'#e0b45c'],[1400,'#d3914a'],[1900,'#a9653a'],[2600,'#87503a'],[3300,'#f3ece2']]),
  heat:RAMP([[8,'#3f6fb5'],[15,'#8fc0d8'],[21,'#f3e6b0'],[27,'#f2a24a'],[32,'#d94a2b'],[37,'#8d1626']]),
  wind:RAMP([[4.5,'#e9e4cf'],[6,'#b5d3c4'],[7,'#5fa9a8'],[8,'#1f6f8f'],[9.2,'#1b3a6b']]),
  sea:RAMP([[12,'#2b4f9e'],[16,'#3f93c4'],[20,'#79c7bd'],[23,'#f0cf6d'],[26,'#e8803f'],[29,'#c93a2c']]),
  bad:RAMP([[0,'#f6ecd2'],[.5,'#e79a52'],[1,'#a82420']]), good:RAMP([[0,'#a82420'],[.35,'#e79a52'],[.7,'#cfe0d6'],[1,'#1f7f93']])
};
function raster(fn, step = 8) { // small picture of a value field, scaled up smoothly
  const w = Math.ceil(CW/step), h = Math.ceil(CH/step), c = Object.assign(document.createElement('canvas'), {width:w, height:h}), x = c.getContext('2d'), im = x.createImageData(w,h);
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k += 4) { const v = fn(L0+(i+.5)*step/S, T0-(j+.5)*step/S); im.data[k]=v[0]; im.data[k+1]=v[1]; im.data[k+2]=v[2]; im.data[k+3]=v[3]??255; }
  x.putImageData(im,0,0); return c;
}
let relief, shade; const bake = () => { relief = raster((x,y) => ramp(R.land, height(x,y)), 3);
shade = raster((x,y) => { const e = TERRAIN.fine ? .022 : .07, dx = height(x-e,y)-height(x+e,y), dy = height(x,y+e)-height(x,y-e), s = Sim.clamp((dx+dy)/(TERRAIN.fine ? 420 : 900), -1, 1); return s < 0 ? [40,20,30,-s*150] : [255,250,225,s*105]; }, 4); }; bake();
const keep = {}; const cached = (k, f) => keep[k] || (keep[k] = f());
let view = 'land', q = 0, state = null;
function paint() {
  const m = mode(), dark = m==='dark', sc = seaCol[m]; deep.material.color.set(sc); scene.background = new THREE.Color(sc);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = sc; g.fillRect(0,0,CW,CH);
  if (view==='ocean') { // fade the temperature field into the open sea at the edge of the map
    g.drawImage(cached('sea'+q, () => raster((x,y) => { const e = Math.min((x-L0)/1.2,(R0-x)/1.2,(y-B0)/1.0,1); return [...ramp(R.sea, CLIMATE.seaAt(x,y,q)), 255*Math.max(0,e)]; }, 8)),0,0,CW,CH);
  } else { g.save(); g.lineJoin = 'round'; for (const [w,a] of [[70,.05],[40,.07],[18,.1]]) { g.strokeStyle = `rgba(190,240,235,${a})`; g.lineWidth = w; g.stroke(SA); g.stroke(NB); } g.restore(); }
  g.save(); g.clip(NB); g.fillStyle = dark ? '#3b4a45' : '#c9c4ad'; g.fillRect(0,0,CW,CH); g.restore();
  g.save(); g.clip(ENC); if (view==='land' || view==='water') { g.globalAlpha = .55; g.drawImage(relief,0,0,CW,CH); } g.globalAlpha = .9; g.drawImage(shade,0,0,CW,CH); g.restore();
  g.save(); g.clip(SA);
  if (view==='heat') g.drawImage(cached('heat'+q, () => raster((x,y) => ramp(R.heat, CLIMATE.heatAt(x,y,q)+(q===4 ? 0 : (1100-Math.min(2600,height(x,y)))*.0012)), 8)),0,0,CW,CH);
  else if (view==='wind') g.drawImage(cached('wind'+q, () => raster((x,y) => ramp(R.wind, CLIMATE.speedAt(x,y,q)+(q===4 ? 0 : height(x,y)*.0002)), 8)),0,0,CW,CH);
  else if (['jobs','homes','water'].includes(view) && state) for (const n of PN) { const p = state.prov[n], c = view==='jobs' ? ramp(R.bad,(p.un-15)/33) : view==='homes' ? ramp(R.bad,p.homes/p.pop/.065) : ramp(R.good,p.dam/100); g.fillStyle = `rgb(${c.map(Math.round)})`; g.fill(PP[n]); }
  else g.drawImage(relief,0,0,CW,CH);
  g.globalAlpha = view==='land' ? 1 : .55; g.drawImage(shade,0,0,CW,CH); g.globalAlpha = 1; if (dark) { g.fillStyle = 'rgba(5,25,30,.18)'; g.fillRect(0,0,CW,CH); } g.restore();
  if (view==='land' || view==='water') { g.lineJoin = g.lineCap = 'round'; g.strokeStyle = g.fillStyle = view==='land' ? '#2c86ad' : '#12506b'; for (const [,r,l] of WATER.rivers) { g.lineWidth = r<=5 ? 5 : r<=6 ? 4 : r<=7 ? 3 : 2.2; g.beginPath(); l.forEach((c,i) => g[i ? 'lineTo' : 'moveTo'](px(c[0]),py(c[1]))); g.stroke(); } for (const [,l] of WATER.lakes) { g.beginPath(); l.forEach((c,i) => g[i ? 'lineTo' : 'moveTo'](px(c[0]),py(c[1]))); g.closePath(); g.fill(); g.lineWidth = 2; g.stroke(); } }
  g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2.2; for (const n of PN) g.stroke(PP[n]);
  g.strokeStyle = dark ? '#04262d' : '#073c47'; g.lineWidth = 1.4; g.setLineDash([]); g.stroke(NB);
  tex.needsUpdate = true;
}

// Things that stand on the land
const M = c => new THREE.MeshLambertMaterial({color:c, flatShading:true}), mat = {w:M(0xffffff), g:M(0x7d8a8c), d:M(0x33474d), b:M(0x24507c), r:M(0xc8402f), y:M(0xf0b429), t:M(0x2d8fa3), n:M(0x5f8f3b), k:M(0xb98a5a)};
const box3 = (w,h,d,m,x=0,y=0,z=0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m); o.position.set(x,y+h/2,z); return o; };
const cyl = (a,b,h,m,x=0,y=0,z=0,s=10) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(a,b,h,s),m); o.position.set(x,y+h/2,z); return o; };
const spin = [];
const make = {
  wind() { const o = new THREE.Group(); o.add(cyl(.006,.012,.3,mat.w)); const r = new THREE.Group(); r.position.set(0,.3,.016); for (let i = 0; i < 3; i++) { const b = box3(.013,.15,.005,mat.w); const h = new THREE.Group(); h.add(b); h.rotation.z = i*2.094; r.add(h); } r.rotation.z = Math.random()*6; o.add(r); spin.push(r); return o; },
  solar() { const o = new THREE.Group(); for (let i = 0; i < 3; i++) { const p = box3(.17,.008,.05,mat.b,0,.03,(i-1)*.07); p.rotation.x = -.45; o.add(p); } return o; },
  battery() { const o = new THREE.Group(); [-.05,.02,.09].forEach(x => o.add(box3(.05,.06,.12,mat.w,x-.02), box3(.052,.012,.122,mat.n,x-.02,.02))); return o; },
  grid() { const o = new THREE.Group(); o.add(cyl(.004,.035,.26,mat.d,0,0,0,4), box3(.13,.008,.008,mat.d,0,.2), box3(.09,.008,.008,mat.d,0,.16)); return o; },
  gas() { const o = new THREE.Group(); o.add(box3(.16,.07,.1,mat.g), cyl(.013,.016,.17,mat.w,.05), cyl(.013,.016,.17,mat.w,0)); return o; },
  leaks() { const o = new THREE.Group(); const p = cyl(.022,.022,.2,mat.t,0,-.06); p.rotation.z = Math.PI/2; p.position.y = .03; o.add(p, cyl(.03,.03,.03,mat.r,0,.03), cyl(.006,.006,.03,mat.r,0,.06)); return o; },
  mine() { const o = new THREE.Group(); const heap = new THREE.Mesh(new THREE.ConeGeometry(.07,.06,7),mat.k); heap.position.set(-.07,.03,0); o.add(heap, cyl(.004,.012,.17,mat.d,.05,0,-.03,4), cyl(.004,.012,.17,mat.d,.05,0,.03,4), box3(.02,.012,.08,mat.r,.05,.16), box3(.06,.05,.06,mat.w,.1)); return o; },
  airport() { const o = new THREE.Group(); const b = cyl(.016,.012,.2,mat.w); b.rotation.z = Math.PI/2; b.position.set(0,.07,0); o.add(box3(.3,.006,.07,mat.d), b, box3(.045,.007,.2,mat.w,.01,.066), box3(.03,.05,.007,mat.r,-.085,.075), box3(.025,.006,.08,mat.w,-.085,.075)); return o; },
  plant() { const o = new THREE.Group(); o.add(box3(.2,.03,.13,mat.g), cyl(.03,.03,.06,mat.w,-.06,.03,.02), cyl(.03,.03,.06,mat.w,.01,.03,.03), cyl(.009,.012,.2,mat.r,.07,.03,-.03), cyl(.009,.012,.15,mat.r,.03,.03,-.04)); return o; },
  hydro() { const o = make.dam(); o.add(box3(.07,.04,.05,mat.y,.1,0,.1), cyl(.012,.012,.09,mat.w,.1,0,.06)); return o; },
  dam() { const o = new THREE.Group(); o.add(box3(.2,.07,.025,mat.w,0,0,.05), box3(.19,.045,.1,mat.t,0,0,-.01)); return o; },
  desal() { const o = new THREE.Group(); o.add(box3(.13,.05,.09,mat.w), cyl(.035,.035,.07,mat.t,-.1), cyl(.035,.035,.07,mat.t,.1)); return o; },
  homes() { const o = new THREE.Group(); [[-.06,-.04],[.05,-.05],[-.02,.05],[.09,.04]].forEach(([x,z],i) => { const r = new THREE.Mesh(new THREE.ConeGeometry(.045,.03,4),i%2 ? mat.r : mat.k); r.rotation.y = .785; r.position.set(x,.058,z); o.add(box3(.055,.043,.055,mat.w,x,0,z), r); }); return o; },
  stands() { const o = new THREE.Group(); for (let i = 0; i < 6; i++) o.add(box3(.045,.01,.05,mat.k,(i%3-1)*.06,0,(i<3?-.03:.035)), box3(.014,.035,.014,mat.w,(i%3-1)*.06,.01,(i<3?-.03:.035))); return o; },
  factory() { const o = new THREE.Group(); o.add(box3(.17,.06,.1,mat.y), box3(.05,.03,.1,mat.w,-.05,.06), box3(.05,.03,.1,mat.w,.03,.06), cyl(.01,.014,.15,mat.r,.075)); return o; },
  college() { const o = new THREE.Group(); const r = new THREE.Mesh(new THREE.ConeGeometry(.06,.05,4),mat.r); r.rotation.y = .785; r.position.y = .095; o.add(box3(.17,.05,.08,mat.k), box3(.05,.07,.085,mat.w), r); return o; },
  farm() { const o = new THREE.Group(); for (let i = 0; i < 9; i++) { const t = new THREE.Mesh(new THREE.IcosahedronGeometry(.02,0),mat.n); t.position.set((i%3-1)*.05,.025,(Math.floor(i/3)-1)*.05); o.add(t); } return o; },
  rail() { const o = new THREE.Group(); o.add(box3(.26,.008,.035,mat.d), box3(.06,.04,.03,mat.r,.08,.008), box3(.06,.03,.03,mat.g,0,.008), box3(.06,.03,.03,mat.g,-.08,.008)); return o; },
  port() { const o = new THREE.Group(); o.add(cyl(.006,.008,.16,mat.r,-.03), cyl(.006,.008,.16,mat.r,.03), box3(.02,.012,.2,mat.r,0,.15), box3(.05,.03,.03,mat.y,.08), box3(.05,.03,.03,mat.t,.08,.03)); return o; },
  commuter() { const o = new THREE.Group(); o.add(box3(.15,.045,.035,mat.t,0,.01), box3(.13,.015,.037,mat.w,0,.03), box3(.18,.008,.04,mat.d)); return o; },
  coal() { const o = new THREE.Group(); for (const x of [-.05,.05]) { const t = new THREE.Mesh(new THREE.LatheGeometry([[.042,0],[.03,.05],[.026,.08],[.031,.11]].map(v => new THREE.Vector2(...v)),12),mat.g); t.material.side = THREE.DoubleSide; t.position.set(x,0,0); o.add(t); } o.add(cyl(.007,.01,.19,mat.d,0,0,.05)); return o; },
  nuclear() { const o = new THREE.Group(); for (const x of [-.04,.04]) { o.add(cyl(.03,.03,.05,mat.w,x)); const d = new THREE.Mesh(new THREE.SphereGeometry(.03,10,6,0,6.3,0,1.57),mat.w); d.position.set(x,.05,0); o.add(d); } return o; }
};
const base = new THREE.Group(), built = new THREE.Group(), lines = new THREE.Group(); scene.add(base, built, lines);
let zoom = 2; const size = o => o.scale.setScalar(o.userData.s*zoom); // models grow as you pull back, so they stay readable
const put = (grp, k, lon, lat, s = 1, turn = .4) => { const o = make[k](); o.position.copy(at(lon,lat)); o.userData.s = s; o.userData.x = lon; o.userData.y = lat; o.rotation.y = turn; size(o); grp.add(o); return o; };
Sim.EXISTING.forEach(a => put(base,a[0],a[2],a[3],.72));
const wires = () => { for (const l of Sim.GRID) { const v = []; for (let i = 1; i < l.length; i++) for (let k = 0; k < 14; k++) { const t = k/14; v.push(at(l[i-1][0]+(l[i][0]-l[i-1][0])*t, l[i-1][1]+(l[i][1]-l[i-1][1])*t, .09)); } v.push(at(...l[l.length-1],.09)); lines.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(v), new THREE.LineBasicMaterial({color:0x2a1d3d, transparent:true, opacity:.8}))); } }; wires();
const ring = new THREE.Mesh(new THREE.RingGeometry(.12,.16,32).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({color:0xd7372b, side:THREE.DoubleSide, depthTest:false})); ring.visible = false; ring.renderOrder = 5; scene.add(ring);
let sig = '';
function show(s) { // rebuild the models only when the list of projects changes
  state = s; const all = s.done.map(b => [b,1]).concat(s.build.map(b => [b,0])), key = all.map(([b,d]) => b.k+b.lon.toFixed(2)+b.lat.toFixed(2)+b.n+d).join();
  if (key !== sig) {
    sig = key; built.clear(); spin.length = 5; const seen = {};
    for (const [b,d] of all.slice(-260)) { const id = b.lon.toFixed(1)+b.lat.toFixed(1), c = Math.min(4, Math.ceil(b.n/4)); for (let i = 0; i < c; i++) { const k = seen[id] = (seen[id]||0)+1; if (k > 22) break; const a = k*2.4, r = .1*Math.sqrt(k-1)*1.25; let lon = b.lon+r*Math.cos(a), lat = b.lat+r*Math.sin(a); if (!provAt(lon,lat)) { lon = b.lon; lat = b.lat; } const o = put(built,b.k,lon,lat,d ? 1 : .62,.4+k*.3); if (!d) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.13,.13,.01,20),mat.y); o.add(p); } } }
  }
  if (['jobs','homes','water'].includes(view)) paint();
}

// Names on the map
const T = [['Johannesburg',28.05,-26.2,0],['Cape Town',18.42,-33.93,0],['Durban',31.02,-29.86,0],['Gqeberha',25.6,-33.96,0],['Bloemfontein',26.21,-29.12,1],['Upington',21.26,-28.45,1],['Polokwane',29.45,-23.9,1],['East London',27.91,-33.02,1],['Kimberley',24.76,-28.74,2],['De Aar',24.01,-30.65,2],['Mbombela',30.97,-25.47,1],['Mahikeng',25.64,-25.86,2],['Beaufort West',22.58,-32.35,2],['Richards Bay',32.04,-28.78,2],['Springbok',17.88,-29.66,2],['Jeffreys Bay',24.91,-34.05,3],['Mthatha',28.78,-31.59,2],['Lephalale',27.7,-23.67,3],['Sutherland',20.66,-32.4,3],['Musina',30.04,-22.35,3]]
  .map(a => ({x:a[1], y:a[2], p:at(a[1],a[2],.05), r:a[3], c:'', n:a[0]})).concat(Sim.MOUNTAINS.map(([n,x,y,,top]) => ({x, y, p:at(x,y,.05), r:top ? 1 : 2, c:'peak', n:'▲ '+n})), [{p:at(22.4,-29.2,.05), r:1, c:'riv', n:'Orange River'},{p:at(25.6,-27.95,.05), r:1, c:'riv', n:'Vaal River'},{p:at(28.3,-22.6,.05), r:1, c:'riv', n:'Limpopo River'},{p:at(30.6,-28.75,.05), r:2, c:'riv', n:'Tugela River'},{p:at(29.0,-31.0,.05), r:2, c:'riv', n:'Mzimvubu River'},{p:at(33.1,-31.2), r:0, c:'sea warm', n:'Agulhas Current', s:'warm, fast'},{p:at(15.3,-31.4), r:0, c:'sea cold', n:'Benguela Current', s:'cold, slow'}]);
for (const t of T) { t.el = document.createElement('span'); t.el.className = t.c; t.el.textContent = t.n; if (t.s) t.el.append(Object.assign(document.createElement('small'),{textContent:t.s})); tags.append(t.el); }
const pv = new THREE.Vector3(); let W = 1, H = 1;
function label() {
  const used = [], far = cam.position.distanceTo(ctl.target);
  for (const t of T) { pv.copy(t.p).project(cam); const x = (pv.x+1)/2*W, y = (1-pv.y)/2*H, w = t.n.length*3.9+8; let ok = pv.z<1 && x>w-8 && x<W-w+4 && y>54 && y<H-70 && (t.r<2 || far<(t.r===2?13:8.5)); if (ok) for (const u of used) if (Math.abs(u[0]-x)<u[2]+w && Math.abs(u[1]-y)<20) { ok = false; break; } if (ok) { used.push([x,y,w]); t.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; } t.el.style.visibility = ok ? 'visible' : 'hidden'; }
}
function fit() {
  W = host.clientWidth; H = host.clientHeight; if (!W || !H) return; renderer.setSize(W,H,false); cam.aspect = W/H; cam.updateProjectionMatrix();
}
function home() { const d = Math.max(22, 24.5/Math.max(.5,cam.aspect)); cam.position.set(.1, d*.66, .75+d*.70); ctl.target.set(.1,0,.75); ctl.update(); }
fit(); home(); let moved = false; ctl.addEventListener('start', () => moved = true);
const sizer = new ResizeObserver(() => { fit(); if (!moved) home(); }); sizer.observe(host);
let down = null; const ray = new THREE.Raycaster();
renderer.domElement.addEventListener('pointerdown', e => down = [e.clientX,e.clientY]);
renderer.domElement.addEventListener('pointerup', e => { if (!down || Math.hypot(e.clientX-down[0],e.clientY-down[1])>6) return; const b = renderer.domElement.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX-b.left)/b.width*2-1, 1-(e.clientY-b.top)/b.height*2), cam); const h = ray.intersectObject(ground)[0]; if (!h) return; const lon = lonOf(h.point.x), lat = latOf(h.point.z), prov = provAt(lon,lat); window.UI.tap(lon,lat,prov,!!prov && nearSea(lon,lat)); });
let tick = 0;
function frame() { if (!document.hidden && !asleep) { ctl.update(); const z = Sim.clamp(cam.position.distanceTo(ctl.target)/9.5,.7,2.3); if (Math.abs(z-zoom)>.03) { zoom = z; base.children.forEach(size); built.children.forEach(size); ring.scale.setScalar(z); } if (!still) { for (const r of spin) r.rotation.z -= .035; } if (tick++%2===0) label(); renderer.render(scene,cam); } requestAnimationFrame(frame); }
let asleep = false;
const picture = (v, s) => { // the coloured field on its own, for the realistic map
  if (v==='land') { const c = Object.assign(document.createElement('canvas'),{width:CW,height:CH}), x = c.getContext('2d'); x.fillStyle = 'rgba(196,190,166,.9)'; x.fill(path(others.filter(n => n!=='LSO' && n!=='SWZ'))); x.clip(path([...PN,'LSO','SWZ'])); x.globalAlpha = .5; x.drawImage(relief,0,0,CW,CH); x.globalAlpha = 1; x.drawImage(shade,0,0,CW,CH); x.globalAlpha = .55; x.drawImage(shade,0,0,CW,CH); return c.toDataURL(); }
  const f = {heat:(x,y) => ramp(R.heat, CLIMATE.heatAt(x,y,s)), wind:(x,y) => ramp(R.wind, CLIMATE.speedAt(x,y,s)), ocean:(x,y) => ramp(R.sea, CLIMATE.seaAt(x,y,s))}[v]; if (!f) return null;
  const c = Object.assign(document.createElement('canvas'),{width:CW/2,height:CH/2}), x = c.getContext('2d'); x.scale(.5,.5); if (v!=='ocean') x.clip(SA); x.drawImage(raster(f,12),0,0,CW,CH); if (v==='ocean') { x.globalCompositeOperation = 'destination-out'; x.fill(SA); x.fill(NB); } return c.toDataURL(); };
const pm = new THREE.Matrix4(), hit = new THREE.Raycaster(), mid = new THREE.Vector2();
const spinTo = (r, phi) => { const o = cam.position.clone().sub(ctl.target), s = new THREE.Spherical().setFromVector3(o); s.radius = Sim.clamp(s.radius*r, ctl.minDistance, ctl.maxDistance); if (phi) s.phi = phi; cam.position.copy(ctl.target).add(o.setFromSpherical(s)); moved = true; ctl.update(); };
window.Board = {turn(on) { ctl.mouseButtons.LEFT = on ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN; ctl.touches.ONE = on ? THREE.TOUCH.ROTATE : THREE.TOUCH.PAN; }, show, make, picture, sea:isSea, height:TERRAIN.standing,
  cam:() => ({m:pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements, eye:null, centre:() => { hit.setFromCamera(mid, cam); const h = hit.intersectObject(ground)[0]; return h ? [lonOf(h.point.x), latOf(h.point.z)] : null; }, xyz:(lon,lat,o,high) => { o[0] = X(lon); o[1] = Y(TERRAIN.standing(lon,lat))+(high ? .07 : .02); o[2] = Z(lat); }}),
  zoom:r => spinTo(r), tilt() { const p = new THREE.Spherical().setFromVector3(cam.position.clone().sub(ctl.target)).phi; spinTo(1, p<.75 ? 1.0 : p<1.1 ? 1.27 : .35); }, sleep(v) { asleep = v; }, where:(x,y) => { const p = provAt(x,y); return [p, !!p && nearSea(x,y)]; }, fresh() { for (const k of ['heat4','wind4','sea4']) delete keep[k]; paint(); }, home() { moved = false; home(); },
  view(v, s) { view = v; q = s; paint(); lines.visible = ['land','wind'].includes(v); for (const t of T) if (t.c) t.el.style.opacity = (t.c==='peak' ? v==='land' : t.c==='riv' ? v==='land' || v==='water' : v==='ocean') ? 1 : 0; },
  mark(lon, lat) { ring.visible = lon != null; if (lon != null) ring.position.copy(at(lon,lat,.03)); },
  fly(lon, lat) { moved = true; const o = cam.position.clone().sub(ctl.target).setLength(9); ctl.target.set(X(lon),0,Z(lat)); cam.position.copy(ctl.target).add(o); ctl.update(); }};
new MutationObserver(paint).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']}); matchMedia('(prefers-color-scheme:dark)').addEventListener('change',paint);
window.Relief = window.Board;
// When the detailed heights arrive, rebuild the model once and leave it alone after that
TERRAIN.ready.then(ok => { if (!ok || early) return; shape(); bake(); for (const k in keep) if (/^(heat|wind)/.test(k)) delete keep[k]; paint(); for (const o of base.children) o.position.copy(at(o.userData.x, o.userData.y)); sig = ''; if (state) show(state); for (const l of T) if (l.x!=null) l.p.copy(at(l.x,l.y,.05)); lines.clear(); wires(); }); window.UI.mapReady(); requestAnimationFrame(frame); window.dispatchEvent(new Event('board'));

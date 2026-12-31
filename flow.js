// Flowing wind, sea and rivers, drawn over whichever map is showing.
const Flow = (() => {
  const cv = document.getElementById('flow'), g = cv.getContext('2d'), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const [L,B,R,T] = GEO.box, D = .35, nx = Math.ceil((R-L)/D)+1, ny = Math.ceil((T-B)/D)+1;
  let mode = '', q = 0, field = null, sea = null, parts = [], ppd = 40, centre = [24.9,-28.9], last = new Float64Array(16), W = 0, H = 0, view = null; const p3 = [0,0,0];
  const rivers = WATER.rivers.map(([n,r,l]) => { let d = 0; const c = [0]; for (let i = 1; i < l.length; i++) c.push(d += Math.hypot(l[i][0]-l[i-1][0], l[i][1]-l[i-1][1])); return {l, c, len:d, big:r<=6}; }), total = rivers.reduce((a,r) => a+r.len, 0);
  function set(m, s) {
    const kind = m==='wind' ? 'wind' : m==='ocean' ? 'ocean' : m==='land' || m==='water' ? 'river' : ''; q = s; field = null;
    if (kind==='ocean' && !sea) { sea = new Uint8Array(nx*ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) sea[j*nx+i] = window.Relief.sea(L+i*D, B+j*D) ? 1 : 0; }
    if (kind==='wind' || kind==='ocean') { field = new Float32Array(nx*ny*2); for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++, k += 2) { const x = L+i*D, y = B+j*D, v = kind==='wind' ? CLIMATE.windAt(x,y,q) : sea[j*nx+i] ? CLIMATE.flowAt(x,y,q) : [0,0]; field[k] = v[0]; field[k+1] = v[1]; } }
    mode = kind; const small = innerWidth < 700; parts = Array.from({length:kind==='wind' ? (small ? 500 : 1000) : kind==='ocean' ? (small ? 380 : 700) : kind ? (small ? 260 : 520) : 0}, () => ({a:0})); last[0] = NaN;
  }
  const at = (x, y) => { const u = (x-L)/D, v = (y-B)/D, i = Math.floor(u), j = Math.floor(v); if (i<0 || j<0 || i>=nx-1 || j>=ny-1) return null; const a = u-i, b = v-j, k = (j*nx+i)*2, m = k+nx*2, f = field; return [0,1].map(c => (f[k+c]*(1-a)+f[k+2+c]*a)*(1-b)+(f[m+c]*(1-a)+f[m+2+c]*a)*b); };
  function px(lon, lat) {
    view.xyz(lon, lat, p3, mode==='wind'); const m = view.m, [x,y,z] = p3, w = m[3]*x+m[7]*y+m[11]*z+m[15]; if (w<=0) return null;
    if (view.eye && view.eye[0]*x+view.eye[1]*y+view.eye[2]*z < x*x+y*y+z*z) return null; // behind the curve of the earth
    return [((m[0]*x+m[4]*y+m[8]*z+m[12])/w+1)/2*W, (1-(m[1]*x+m[5]*y+m[9]*z+m[13])/w)/2*H];
  }
  function born(p) {
    p.o = null; p.a = 40+Math.random()*110;
    if (mode==='river') { let t = Math.random()*total, i = 0; while (t > rivers[i].len) t -= rivers[i++].len; p.r = rivers[i]; p.d = t; return; }
    const hw = Math.min((R-L)/2, W/ppd*.75), hh = Math.min((T-B)/2, H/ppd*1.1);
    for (let k = 0; k < 8; k++) { p.x = Sim.clamp(centre[0]+(Math.random()*2-1)*hw*1.2, L+.1, R-.1); p.y = Sim.clamp(centre[1]+(Math.random()*2-1)*hh*1.2, B+.1, T-.1); if (mode==='wind') return; const v = at(p.x,p.y); if (v && Math.hypot(...v)>.03) return; }
  }
  function step(p) {
    if (p.a-- <= 0) born(p); let s = 1;
    if (mode==='river') { p.d += (p.r.big ? 1 : .75)/ppd; if (p.d >= p.r.len) return void (p.a = 0); const c = p.r.c, l = p.r.l; let i = 1, hi = c.length-1; while (i < hi) { const m = (i+hi)>>1; if (c[m] < p.d) i = m+1; else hi = m; } const t = (p.d-c[i-1])/((c[i]-c[i-1])||1); p.x = l[i-1][0]+(l[i][0]-l[i-1][0])*t; p.y = l[i-1][1]+(l[i][1]-l[i-1][1])*t; s = p.r.big ? 2 : 1; }
    else { const v = at(p.x,p.y); if (!v) return void (p.a = 0); const m = Math.hypot(v[0],v[1]); if (m<.03) return void (p.a = 0); const k = (mode==='wind' ? .16*m : .45+Math.min(2,m)*.95)/m/ppd; p.x += v[0]*k/.875; p.y += v[1]*k; s = mode==='wind' ? (m<4 ? 0 : m<8 ? 1 : 2) : (m<.3 ? 0 : m<.8 ? 1 : 2); }
    const n = px(p.x,p.y), o = p.o; p.o = n; if (n && o && Math.abs(n[0]-o[0])+Math.abs(n[1]-o[1])<60) return [o,n,s];
  }
  function draw(k) {
    const paths = [new Path2D(), new Path2D(), new Path2D()]; for (let i = 0; i < k; i++) for (const p of parts) { const l = step(p); if (l) { paths[l[2]].moveTo(...l[0]); paths[l[2]].lineTo(...l[1]); } }
    g.globalCompositeOperation = 'source-over'; g.lineCap = 'round'; g.strokeStyle = mode==='river' ? '#d9f6ff' : '#ffffff'; paths.forEach((p,i) => { g.globalAlpha = [.45,.75,1][i]; g.lineWidth = [1,1.35,1.8][i]*(mode==='river' ? 1.25 : 1); g.stroke(p); }); g.globalAlpha = 1;
  }
  function frame() {
    requestAnimationFrame(frame); if (document.hidden) return; view = mode && window.Board?.cam ? window.Board.cam() : null; if (!view) { if (W) g.clearRect(0,0,W,H); last[0] = NaN; return; }
    const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, devicePixelRatio||1); if (!w || !h) return; let moved = false;
    if (w!==W || h!==H) { W = w; H = h; cv.width = w*dpr; cv.height = h*dpr; g.setTransform(dpr,0,0,dpr,0,0); moved = true; }
    for (let i = 0; i < 16; i++) if (!(Math.abs(view.m[i]-last[i]) <= 1e-7*Math.max(1,Math.abs(last[i])))) { moved = true; break; }
    if (moved) { last.set(view.m); g.clearRect(0,0,W,H); centre = view.centre() || centre; const a = px(...centre), b = px(centre[0]+.05,centre[1]), c = px(centre[0],centre[1]+.05); if (a && b && c) ppd = Math.max(6, (Math.hypot(b[0]-a[0],b[1]-a[1])+Math.hypot(c[0]-a[0],c[1]-a[1]))*10); for (const p of parts) p.o = null; if (still) return draw(34); }
    else if (still) return; else { g.globalCompositeOperation = 'destination-in'; g.fillStyle = `rgba(0,0,0,${mode==='river' ? .955 : .945})`; g.fillRect(0,0,W,H); }
    draw(1);
  }
  requestAnimationFrame(frame);
  return {set, ppd:() => ppd};
})();

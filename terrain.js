// One fixed set of real heights for South Africa, shared by both maps, so the shape of the land never changes while you move.
// Heights: Terrain Tiles on AWS Open Data (Mapzen; SRTM, GMTED2010, ETOPO1). Falls back to the small built-in relief if they cannot load.
const TERRAIN = (() => {
  const [L,B,R,T] = GEO.box, D = .015, w = Math.round((R-L)/D)+1, h = Math.round((T-B)/D)+1, dem = GEO.dem, raw = Uint8Array.from(atob(dem.b64), c => c.charCodeAt(0));
  let grid = null; const lim = (v, a, b) => v<a ? a : v>b ? b : v;
  const cell = (i, j) => raw[lim(j,0,dem.h-1)*dem.w+lim(i,0,dem.w-1)], cub = (a,b,c,d,t) => b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
  const rough = (lon, lat) => { const x = (lon-dem.lon0)/dem.d, y = (dem.lat0-lat)/dem.d, i = Math.floor(x), j = Math.floor(y), r = []; for (let k = -1; k < 3; k++) r.push(cub(cell(i-1,j+k),cell(i,j+k),cell(i+1,j+k),cell(i+2,j+k),x-i)); return Math.max(0, cub(...r, y-j))*dem.m; };
  const mix = (g, x, y) => { const i = lim(Math.floor(x),0,w-2), j = lim(Math.floor(y),0,h-2), a = lim(x-i,0,1), b = lim(y-j,0,1), k = j*w+i; return (g[k]*(1-a)+g[k+1]*a)*(1-b)+(g[k+w]*(1-a)+g[k+w+1]*a)*b; };
  const height = (lon, lat) => grid ? mix(grid, (lon-L)/D, (T-lat)/D) : rough(lon, lat);
  async function fetchAll() {
    const z = Math.min(innerWidth, innerHeight) < 600 ? 6 : 7, n = 2**z, tx = l => (l+180)/360*n, ty = l => (1-Math.asinh(Math.tan(l*Math.PI/180))/Math.PI)/2*n;
    const x0 = Math.floor(tx(L)), x1 = Math.floor(tx(R)), y0 = Math.floor(ty(T)), y1 = Math.floor(ty(B)), W = (x1-x0+1)*256, H = (y1-y0+1)*256, all = new Float32Array(W*H), jobs = [];
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d', {willReadFrequently:true});
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) jobs.push([x,y]);
    let done = 0; const total = jobs.length, note = document.getElementById('nomap');
    const one = ([x,y]) => fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`, {priority:'low'}).then(r => { if (!r.ok) throw Error('heights '+r.status); return r.blob(); }).then(b => createImageBitmap(b, {colorSpaceConversion:'none', premultiplyAlpha:'none'})).then(im => { g.drawImage(im,0,0); const p = g.getImageData(0,0,256,256).data; for (let j = 0, k = 0; j < 256; j++) for (let i = 0; i < 256; i++, k += 4) all[((y-y0)*256+j)*W+(x-x0)*256+i] = p[k]*256+p[k+1]+p[k+2]/256-32768; done++; if (note?.isConnected) note.textContent = `Loading the mountains, ${Math.round(done/total*100)}%`; });
    const line = async () => { while (jobs.length) await one(jobs.shift()); }; await Promise.all(Array.from({length:10}, line)); const out = new Float32Array(w*h);
    for (let j = 0, k = 0; j < h; j++) { const v = lim((ty(T-j*D)-y0)*256-.5,0,H-2), b = Math.floor(v), q = v-b; for (let i = 0; i < w; i++, k++) { const u = lim((tx(L+i*D)-x0)*256-.5,0,W-2), a = Math.floor(u), p = u-a, m = b*W+a; out[k] = Math.max(0, (all[m]*(1-p)+all[m+1]*p)*(1-q)+(all[m+W]*(1-p)+all[m+W+1]*p)*q); } }
    let top = 0; for (const v of out) if (v>top) top = v; if (!(top>2500 && top<4500)) throw Error('heights look wrong'); return out;
  }
  // South Africa with Lesotho and Eswatini keeps its height; everything around it is flat
  let cut = null;
  function model() {
    if (cut) return cut; const c = document.createElement('canvas'), s = 2, cw = Math.ceil(w/s), ch = Math.ceil(h/s); c.width = cw; c.height = ch; const g = c.getContext('2d', {willReadFrequently:true}); g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.lineJoin = 'round';
    for (const n in GEO.land) if (Sim.PROV[n] || n==='LSO' || n==='SWZ') for (const r of GEO.land[n]) { g.beginPath(); r.forEach((p,i) => g[i ? 'lineTo' : 'moveTo']((p[0]-L)/D/s,(T-p[1])/D/s)); g.closePath(); g.fill(); g.stroke(); }
    const a = g.getImageData(0,0,cw,ch).data, out = new Float32Array(w*h); for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) { const m = a[(Math.min(ch-1,j>>1)*cw+Math.min(cw-1,i>>1))*4+3]/255; if (m) out[k] = m*(grid ? grid[k] : rough(L+i*D,T-j*D)); }
    return cut = out;
  }
  const standing = (lon, lat) => lon<L || lon>R || lat<B || lat>T ? 0 : mix(model(), (lon-L)/D, (T-lat)/D);
  const ready = new Promise(go => { window.addEventListener('mapcode', go, {once:true}); setTimeout(go, 12000); }).then(fetchAll).then(g => { grid = g; cut = null; return true; }).catch(() => false);
  return {height, standing, model, ready, box:GEO.box, get fine() { return !!grid; }};
})();

// Typical seasonal climate, rounded from long-term knowledge of each place. Not a live reading.
// Order of the four values: Jan-Mar, Apr-Jun, Jul-Sep, Oct-Dec.
const CLIMATE = (() => {
  // average daytime high, degrees C: lon, lat, values
  const heat = [[18.4,-33.9,27,23,18,22],[20.7,-32.4,27,18,13,21],[21.3,-28.4,35,27,23,32],[17.9,-29.7,30,24,19,25],[24,-30.6,31,22,18,27],[24.8,-28.7,32,24,20,30],[22.6,-32.3,32,24,19,27],[25.6,-34,26,23,20,22],[27.9,-33,26,24,21,22],[28.8,-31.6,27,24,21,24],[26.9,-31.9,29,22,19,26],[31,-29.9,28,26,23,25],[29.9,-27.8,28,23,20,26],[26.2,-29.1,30,22,19,28],[28.3,-28.2,26,20,17,24],[28,-26.2,26,20,18,25],[28.2,-25.7,29,23,21,28],[25.6,-25.9,31,25,22,31],[27.2,-25.7,31,26,23,30],[29.5,-23.9,28,24,21,27],[30,-22.3,34,30,26,33],[27.7,-23.7,33,28,25,32],[31,-25.5,29,26,24,27],[30,-26.5,25,20,18,24],[32,-28.8,29,26,23,26],[22.5,-34,25,23,19,21],[18.5,-31.7,32,26,20,28],[29.2,-29.4,19,12,9,17]];
  // sea surface, degrees C
  const sea = [[14.5,-27,16,15,13,14],[16.3,-30.5,16,15,13,14],[17.5,-33,17,16,14,15],[18.5,-35.5,20,18,16,18],[14.3,-35,20,18,16,17],[21.5,-35.6,22,20,16,19],[25.9,-34.7,23,21,18,20],[28.6,-33.4,24,22,19,21],[30,-33.4,26,24,21,23],[31.9,-30.4,27,25,22,24],[33.5,-27.8,27,26,23,25],[34.8,-23,28,27,24,26]];
  // wind heading as east, north parts in m/s, for summer (Jan) and winter (Jul)
  const wind = [[16,-30,-2,8,1,3],[17.8,-34.6,-5,6,6,-5],[23,-35.4,-5,1,9,1],[27.6,-34,-4,-4,8,3],[32,-30.2,-3,-5,3,4],[21.5,-30,2,4,4,-2],[25,-31.5,-2,3,6,-1],[27,-27.5,-3,-2,3,-1],[29.5,-23,-4,1,-2,2],[23,-24.5,-4,0,-2,1],[34,-26,-5,2,-2,4],[30,-26.5,-4,-1,2,-1],[15,-34,-2,8,7,-3]];
  const currents = [
    {n:'Agulhas Current', say:'warm, fast', pts:[[35.4,-24.6],[33.9,-27.6],[32.3,-30],[30.4,-32.3],[28,-34],[25.4,-35],[22,-35.9],[18.6,-36.1]], v:1, w:.9},
    {n:'Benguela Current', say:'cold, slow', pts:[[17.7,-35.2],[17.1,-33],[16.4,-31],[15.4,-28.6],[14.6,-26.6],[14,-24.6]], v:.35, w:.9}];
  const idw = (pts, lon, lat, cols) => { let W=0; const o = cols.map(() => 0); for (const p of pts) { const d = (p[0]-lon)**2+(p[1]-lat)**2+.05, w = 1/(d*d); W += w; cols.forEach((c,i) => o[i] += w*p[c]); } return o.map(x => x/W); };
  const mix = [0,.6,1,.35], gust = [1,.9,1.05,1.12];
  const flowAt = (lon, lat, q) => { // sea current, m/s
    if (q===4 && CLIMATE.live?.flow.length>5) return idw(CLIMATE.live.flow,lon,lat,[2,3]);
    let e = 0, n = 0; for (const c of currents) for (let i = 1; i < c.pts.length; i++) { const [ax,ay] = c.pts[i-1], [bx,by] = c.pts[i], dx = bx-ax, dy = by-ay, l = Math.hypot(dx,dy), t = Math.min(1,Math.max(0,((lon-ax)*dx+(lat-ay)*dy)/(l*l))), d = Math.hypot(lon-ax-t*dx,lat-ay-t*dy), w = Math.exp(-d*d/(c.w*c.w*.45))*c.v*1.3; e += dx/l*w; n += dy/l*w; }
    return [e,n]; };
  return {heat, sea, currents, flowAt,
    heatAt:(lon,lat,q) => q===4 && CLIMATE.live ? idw(CLIMATE.live.heat,lon,lat,[2])[0] : idw(heat,lon,lat,[q%4+2])[0], seaAt:(lon,lat,q) => q===4 && CLIMATE.live?.sea.length>3 ? idw(CLIMATE.live.sea,lon,lat,[2])[0] : idw(sea,lon,lat,[q%4+2])[0],
    windAt:(lon,lat,q) => { if (q===4 && CLIMATE.live) return idw(CLIMATE.live.wind,lon,lat,[2,3]); const [a,b,c,d] = idw(wind,lon,lat,[2,3,4,5]), k = mix[q%4]; return [(a+(c-a)*k)*gust[q%4], (b+(d-b)*k)*gust[q%4]]; },
    speedAt:(lon,lat,q) => q===4 && CLIMATE.live ? idw(CLIMATE.live.wind,lon,lat,[4])[0] : idw(CLIMATE.sites||(CLIMATE.sites=Sim.PLACES.map(p => [p.lon,p.lat,p.wind,p.sun])),lon,lat,[2])[0]*gust[q%4],
    sunAt:(lon,lat) => idw(CLIMATE.sites||(CLIMATE.sites=Sim.PLACES.map(p => [p.lon,p.lat,p.wind,p.sun])),lon,lat,[3])[0]};
})();

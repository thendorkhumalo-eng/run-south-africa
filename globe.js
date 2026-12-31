// The realistic 3D map: Cesium's globe with real terrain and satellite pictures, plus Google's 3D cities on request.
// It needs a free Cesium ion token, typed by the visitor and kept in that browser only.
{
const VER = '1.148.1', MV = 5, CDN = `https://cdn.jsdelivr.net/npm/cesium@${VER}/Build/Cesium/`, KEY = 'rsa-cesium-token', $ = i => document.getElementById(i);
let wantCities = false, C, viewer, relief, over, proj, here, pins, drape, cities, state, view = 'land', q = 0, sig = '', loading, turn = 0;
const token = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
const tell = t => { $('gsay').textContent = t; if (!$('gdlg').open) $('gdlg').showModal(); };
const draw = () => viewer?.scene.requestRender();

const library = () => loading ||= new Promise((yes, no) => {
  window.CESIUM_BASE_URL = CDN; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = CDN+'Widgets/widgets.css'; document.head.append(l);
  const s = document.createElement('script'); s.src = CDN+'Cesium.js'; s.onload = () => yes(window.Cesium); s.onerror = () => { loading = null; no(Error('The 3D map library could not be reached. Check your connection and try again.')); }; document.head.append(s);
});
const why = e => e?.statusCode===401 || e?.statusCode===403 || e?.statusCode===404 ? 'Cesium did not accept this token. Copy the default token again from the Access Tokens page and paste it here.' : e?.statusCode===429 ? 'The free monthly allowance for this Cesium account is used up. The built-in map still works.' : (e?.message || 'The realistic map did not load.');

// The land as one fixed model: every zoom level is cut from the same heights, so nothing changes shape as it loads
const land = () => { const S = new C.GeographicTilingScheme(), n = 65, deg = C.Math.toDegrees; return new C.CustomHeightmapTerrainProvider({width:n, height:n, tilingScheme:S, credit:'Heights: Mapzen Terrain Tiles, AWS Open Data', callback:(x,y,l) => { const r = S.tileXYToRectangle(x,y,l), o = new Float32Array(n*n), w = deg(r.west), t = deg(r.north), dx = deg(r.east-r.west)/(n-1), dy = deg(r.north-r.south)/(n-1); if (w>TERRAIN.box[2] || deg(r.east)<TERRAIN.box[0] || deg(r.south)>TERRAIN.box[3] || t<TERRAIN.box[1]) return o; for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) o[k] = TERRAIN.standing(w+i*dx, t-j*dy); return o; }}); };
async function enter() {
  if (!token()) return tell('Paste your free Cesium token to turn on the realistic 3D map.');
  const b = $('gbtn'); b.disabled = true; b.textContent = 'Loading…';
  try {
    C = await library(); C.Ion.defaultAccessToken = token();
    relief ||= window.Board; $('stage').classList.add('real'); const first = !viewer;
    if (first) {
      const [ground, picture] = await Promise.all([TERRAIN.ready.then(land), C.createWorldImageryAsync({style:C.IonWorldImageryStyle.AERIAL})]);
      const box = document.createElement('div'); box.id = 'globe'; $('stage').insertBefore(box, $('flow'));
      viewer = new C.Viewer(box, {terrainProvider:ground, baseLayer:new C.ImageryLayer(picture), animation:false, timeline:false, baseLayerPicker:false, geocoder:false, homeButton:false, sceneModePicker:false, navigationHelpButton:false, fullscreenButton:false, infoBox:false, selectionIndicator:false, creditContainer:$('credits'), requestRenderMode:true, maximumRenderTimeChange:Infinity});
      viewer.clock.currentTime = C.JulianDate.fromIso8601('2026-12-31T09:00:00Z'); viewer.clock.shouldAnimate = false; // steady late-morning light
      const G = viewer.scene.globe; G.enableLighting = false; G.cartographicLimitRectangle = C.Rectangle.fromDegrees(...TERRAIN.box); G.preloadSiblings = true; G.tileCacheSize = 500; G.loadingDescendantLimit = 40; G.maximumScreenSpaceError = 1.7;
      const sc = viewer.scene; sc.skyAtmosphere.show = false; sc.skyBox.show = false; sc.sun.show = false; sc.moon.show = false; sc.fog.enabled = false; sc.backgroundColor = C.Color.fromCssColorString('#0b3f4c'); G.baseColor = C.Color.fromCssColorString('#0f5566'); G.dynamicAtmosphereLighting = false; G.showGroundAtmosphere = false; G.lambertDiffuseMultiplier = 1.25; G.vertexShadowDarkness = .25; G.depthTestAgainstTerrain = true;
      const f = C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(25,-29)), ray = C.Matrix4.multiplyByPointAsVector(f, new C.Cartesian3(.62,-.45,-.64), new C.Cartesian3()); viewer.scene.light = new C.DirectionalLight({direction:C.Cartesian3.normalize(ray,ray), intensity:2.4}); // steady light from the north-west, so slopes show
      viewer.camera.moveEnd.addEventListener(rise); viewer.camera.percentageChanged = .01; viewer.camera.changed.addEventListener(rise); viewer.screenSpaceEventHandler.removeInputAction(C.ScreenSpaceEventType.LEFT_DOUBLE_CLICK);
      [over, here, proj, pins] = ['over','here','proj','pins'].map(n => { const d = new C.CustomDataSource(n); viewer.dataSources.add(d); return d; });
      standing(); hands(turning()); mouse(viewer.canvas);
      viewer.screenSpaceEventHandler.setInputAction(e => {
        const s = viewer.scene, p = s.globe.show ? s.globe.pick(viewer.camera.getPickRay(e.position), s) : s.pickPosition(e.position); if (!p) return;
        const g = C.Cartographic.fromCartesian(p), lon = C.Math.toDegrees(g.longitude), lat = C.Math.toDegrees(g.latitude), [prov, coast] = relief.where(lon, lat); window.UI.tap(lon, lat, prov, coast);
      }, C.ScreenSpaceEventType.LEFT_CLICK);
    }
    relief.sleep(true); if (first) { viewer.resize(); start(0); } viewer.useDefaultRenderLoop = true; window.Board = board; sig = ''; window.UI.mapReady(); b.textContent = 'Built-in map'; $('cbtn').hidden = false; b.disabled = false; draw();
  } catch (e) { leave(); tell(why(e)); }
}
function leave() { $('stage').classList.remove('real'); $('cbtn').hidden = true; if (viewer) viewer.useDefaultRenderLoop = false; if (relief) { relief.sleep(false); window.Board = relief; window.UI.mapReady(); } $('gbtn').textContent = 'Realistic 3D map'; $('gbtn').disabled = false; }
async function city() { // Google's photorealistic tiles, through Cesium, once you are close enough. No geocoder is used here, as their terms require.
  const b = $('cbtn'); wantCities = !wantCities;
  if (wantCities && !cities) { b.disabled = true; b.textContent = 'Loading…'; try { cities = await C.createGooglePhotorealistic3DTileset({onlyUsingWithGoogleGeocoder:true}); cities.show = false; viewer.scene.primitives.add(cities); } catch (e) { wantCities = false; tell(why(e)); } b.disabled = false; }
  if (!wantCities && cities) { cities.show = false; viewer.scene.globe.show = true; } b.setAttribute('aria-pressed', wantCities); b.textContent = wantCities ? 'Google 3D cities: on' : 'Google 3D cities'; rise(); if (wantCities) window.UI.note('Google 3D cities are on. Zoom in close on a city to see them. From further out you see the South Africa model.');
}
const lookAt = (lon, lat, range, pitch, sec, head = 0) => { const k = stretch(range); viewer.camera.flyToBoundingSphere(new C.BoundingSphere(C.Cartesian3.fromDegrees(lon,lat,relief.height(lon,lat)*k),1), {offset:new C.HeadingPitchRange(head,C.Math.toRadians(pitch),range), duration:sec, complete:rise}); };
// Where the middle of the screen meets the land
const pivot = () => { const s = viewer.scene, m = new C.Cartesian2(viewer.canvas.clientWidth/2, viewer.canvas.clientHeight/2), r = viewer.camera.getPickRay(m); return (s.globe.show && s.globe.pick(r,s)) || viewer.camera.pickEllipsoid(m); };
function pose(p) { const c = viewer.camera, l = C.Matrix4.multiplyByPoint(C.Matrix4.inverseTransformation(C.Transforms.eastNorthUpToFixedFrame(p), new C.Matrix4()), c.positionWC, new C.Cartesian3()), r = C.Cartesian3.magnitude(l); return {p, r, head:Math.atan2(-l.x,-l.y), pitch:-Math.asin(Sim.clamp(l.z/r,-1,1))}; }
function orbit(o, head, pitch) { // swing round the pivot, never lower than the land beneath the camera
  for (let t = Sim.clamp(pitch,-1.54,-.2), i = 0; i < 14; i++, t = Math.max(-1.54,t-.07)) { viewer.camera.lookAt(o.p, new C.HeadingPitchRange(head,t,o.r)); viewer.camera.lookAtTransform(C.Matrix4.IDENTITY); const g = viewer.camera.positionCartographic, x = C.Math.toDegrees(g.longitude), y = C.Math.toDegrees(g.latitude), on = x>14 && x<35 && y>-36.2 && y<-20.8; if (g.height > (on ? relief.height(x,y)*tall : 0)+Math.max(300,o.r*.06)) return t; }
}
function mouse(el) {
  let o = null, sx, sy; el.addEventListener('contextmenu', e => e.preventDefault());
  el.addEventListener('pointerdown', e => { if (e.pointerType==='touch' && !turning()) return; if (!(e.button===2 || e.button===1 || (e.button===0 && (turning() || e.shiftKey || e.ctrlKey)))) return; const p = pivot(); if (!p) return; viewer.camera.cancelFlight(); o = pose(p); sx = e.clientX; sy = e.clientY; try { el.setPointerCapture(e.pointerId); } catch {} });
  el.addEventListener('pointermove', e => { if (!o) return; orbit(o, o.head-(e.clientX-sx)*.005, o.pitch-(e.clientY-sy)*.0045); draw(); });
  for (const n of ['pointerup','pointercancel']) el.addEventListener(n, () => { if (o) { o = null; rise(); } });
}
function start(sec) { const w = viewer.canvas.clientWidth, h = viewer.canvas.clientHeight; lookAt(24.9, -29.3, 2000000/Math.min(1,Math.max(.45,w/h*.95)), -38, sec); }
// Mountains are stretched when you look from far away, so the land reads as 3D, and shrink to true size as you come down
const turning = () => document.querySelector('[data-m=turn]').getAttribute('aria-pressed')==='true';
let tall = 0;
const stretch = d => near(d) ? 1 : Sim.clamp(1.7*Math.pow(d/20000,.72), 1.7, 48); // one smooth curve, so mountains keep the same look at every zoom
const near = d => !!wantCities && d<140000;
function lift(k) { if (Math.abs(k-tall)>tall*.012) { tall = k; viewer.scene.verticalExaggeration = k; } draw(); }
function rise() { if (!viewer) return; const m = new C.Cartesian2(viewer.canvas.clientWidth/2, viewer.canvas.clientHeight/2), p = viewer.camera.pickEllipsoid(m); if (!p) return; const d = C.Cartesian3.distance(p, viewer.camera.positionWC); if (cities) { const on = near(d); if (cities.show!==on) { cities.show = on; viewer.scene.globe.show = !on; } } lift(stretch(d)); }

const rgb = c => C.Color.fromCssColorString(c), at = (lon, lat, h = 0) => C.Cartesian3.fromDegrees(lon, lat, h);
const RAMP = {heat:[[8,63,111,181],[15,143,192,216],[21,243,230,176],[27,242,162,74],[32,217,74,43],[37,141,22,38]], sea:[[12,43,79,158],[16,63,147,196],[20,121,199,189],[23,240,207,109],[26,232,128,63],[29,201,58,44]], bad:[[0,246,236,210],[.5,231,154,82],[1,168,36,32]], good:[[0,168,36,32],[.35,231,154,82],[.7,207,224,214],[1,31,127,147]]};
const tint = (r, v) => { let i = 1; while (i < r.length-1 && v > r[i][0]) i++; const a = r[i-1], b = r[i], t = Sim.clamp((v-a[0])/(b[0]-a[0]),0,1); return `rgb(${[1,2,3].map(k => Math.round(a[k]+(b[k]-a[k])*t)).join(',')})`; };
function label(src, lon, lat, text, back = '#12262b', near) {
  const n = back[0]==='r' ? back.match(/\d+/g).map(Number) : [18,38,43], light = n[0]*.3+n[1]*.6+n[2]*.1 > 140;
  src.entities.add({position:at(lon,lat), label:{text, font:'600 14px Barlow, sans-serif', scaleByDistance:new C.NearFarScalar(1e6,1,4e6,.8), fillColor:light ? rgb('#12262b') : C.Color.WHITE, showBackground:true, backgroundColor:rgb(back).withAlpha(.92), backgroundPadding:new C.Cartesian2(7,4), heightReference:C.HeightReference.CLAMP_TO_GROUND, pixelOffset:new C.Cartesian2(0,near ? -70 : 0), disableDepthTestDistance:Infinity, eyeOffset:new C.Cartesian3(0,0,near ? -900 : 0)}});
}
async function overlay() {
  if (!viewer || !state) return; const mine = ++turn, live = q===4 && CLIMATE.live; over.entities.suspendEvents(); over.entities.removeAll();
  for (const [name, p] of Object.entries(state.prov)) for (const r of GEO.land[name]) {
    const pts = r.map(c => at(c[0],c[1])), c = view==='jobs' ? tint(RAMP.bad,(p.un-15)/33) : view==='homes' ? tint(RAMP.bad,p.homes/p.pop/.065) : view==='water' ? tint(RAMP.good,p.dam/100) : null;
    if (c) over.entities.add({polygon:{hierarchy:pts, material:rgb(c).withAlpha(.62)}}); over.entities.add({polyline:{positions:pts, width:2.5, clampToGround:true, material:C.Color.WHITE.withAlpha(.85)}});
    if (c) { const t = Sim.PLACES.find(x => x.prov===name); label(over, t.lon, t.lat, `${view==='jobs' ? p.un.toFixed(1)+'%' : view==='homes' ? Math.round(p.homes*1e3)+',000' : Math.round(p.dam)+'%'}`); }
  }
  if (view==='land' || view==='wind') for (const l of Sim.GRID) over.entities.add({polyline:{positions:l.map(c => at(c[0],c[1])), width:3, clampToGround:true, material:rgb('#f0b429')}});
  const show = n => { const p = Sim.place(n); return [p, p.lon, p.lat]; }, main = ['Cape Town','Gqeberha','De Aar','Sutherland','Johannesburg','Durban','Upington','Polokwane','Bloemfontein','Mthatha','Mbombela','Springbok'];
  if (view==='land' || view==='water') { for (const [,r,l] of WATER.rivers) over.entities.add({polyline:{positions:l.map(c => at(c[0],c[1])), width:r<=5 ? 4 : r<=6 ? 3.4 : r<=7 ? 2.8 : 2.2, clampToGround:true, material:rgb('#3fb0e6').withAlpha(.9)}});
    [['Orange River',22.4,-29.2],['Vaal River',25.6,-27.95],['Limpopo River',28.3,-22.6],['Tugela River',30.6,-28.75],['Mzimvubu River',29.05,-31.05]].forEach(([n,x,y]) => over.entities.add({position:at(x,y), label:{text:n, font:'italic 600 13px Barlow, sans-serif', fillColor:rgb('#d9f6ff'), outlineColor:rgb('#0a3d57'), outlineWidth:4, style:C.LabelStyle.FILL_AND_OUTLINE, heightReference:C.HeightReference.CLAMP_TO_GROUND, disableDepthTestDistance:Infinity, distanceDisplayCondition:new C.DistanceDisplayCondition(0,2100000)}})); }
  if (view==='land') main.slice(0,8).filter(n => n!=='Sutherland').forEach(n => { const [,x,y] = show(n); label(over,x,y,n); });
  if (view==='wind') { main.forEach(n => { const [,x,y] = show(n); label(over,x,y,`${n} ${CLIMATE.speedAt(x,y,q).toFixed(0)} m/s`); }); }
  if (view==='heat') main.concat('Musina','Kimberley','Beaufort West').forEach(n => { const [,x,y] = show(n), t = CLIMATE.heatAt(x,y,q); label(over,x,y,`${n} ${Math.round(t)}°`,tint(RAMP.heat,t)); });
  if (view==='ocean') { CLIMATE.sea.forEach(([x,y]) => { const t = CLIMATE.seaAt(x,y,q); label(over,x,y,Math.round(t)+'°',tint(RAMP.sea,t)); }); }
  over.entities.resumeEvents(); projects(); draw();
  // The coloured field, laid over the land or sea
  const old = drape; drape = null; const pic = relief.picture(view, q); let next = null;
  if (pic) { const [w,s,e,n] = GEO.box; next = new C.ImageryLayer(await C.SingleTileImageryProvider.fromUrl(pic, {rectangle:C.Rectangle.fromDegrees(w,s,e,n)}), {alpha:view==='land' ? .95 : .62});  }
  if (old) viewer.imageryLayers.remove(old); if (mine!==turn) return; if (next) { viewer.imageryLayers.add(next); drape = next; rise(); } draw();
}
// What the country already has: always on the map, with names as you come closer
function standing() {
  const big = {mine:3400, airport:3600, plant:3200, sight:2600, hydro:3200, dam:3000, coal:3400, nuclear:3200, port:3000, wind:2200, solar:3000}, px = {mine:32, airport:32, plant:32, sight:30, hydro:34, dam:30, coal:36, nuclear:32, port:34, wind:40, solar:30};
  here.entities.suspendEvents();
  Sim.EXISTING.forEach(([k,name,lon,lat]) => { const n = k==='wind' ? 7 : k==='solar' ? 4 : 1; for (let i = 0; i < n; i++) { const a = i*2.4, r = .012*Math.sqrt(i), p = at(lon+r*Math.cos(a)*1.15, lat+r*Math.sin(a));
      here.entities.add({position:p, orientation:C.Transforms.headingPitchRollQuaternion(p,new C.HeadingPitchRoll(.4+i*.6,0,0)), model:{enableVerticalExaggeration:false, uri:`models/${k}.glb?v=${MV}`, scale:big[k], minimumPixelSize:i ? 0 : px[k], maximumScale:400000, heightReference:C.HeightReference.CLAMP_TO_GROUND, silhouetteColor:C.Color.fromCssColorString('#12262b'), silhouetteSize:i ? 0 : 1}}); }
    here.entities.add({position:at(lon,lat), label:{text:name, font:'600 13px Barlow, sans-serif', fillColor:C.Color.WHITE, outlineColor:C.Color.fromCssColorString('#0a2a31'), outlineWidth:4, style:C.LabelStyle.FILL_AND_OUTLINE, verticalOrigin:C.VerticalOrigin.TOP, pixelOffset:new C.Cartesian2(0,8), heightReference:C.HeightReference.CLAMP_TO_GROUND, disableDepthTestDistance:Infinity, distanceDisplayCondition:new C.DistanceDisplayCondition(0,320000)}}); });
  Sim.MOUNTAINS.forEach(([name,lon,lat,m,top]) => here.entities.add({position:at(lon,lat), label:{text:`▲ ${name}\n${m.toLocaleString('en-US')} m`, font:'700 14px Barlow, sans-serif', fillColor:C.Color.WHITE, outlineColor:C.Color.fromCssColorString('#3c1f14'), outlineWidth:5, style:C.LabelStyle.FILL_AND_OUTLINE, verticalOrigin:C.VerticalOrigin.BOTTOM, heightReference:C.HeightReference.CLAMP_TO_GROUND, disableDepthTestDistance:Infinity, distanceDisplayCondition:new C.DistanceDisplayCondition(0,top ? 3200000 : 1000000)}}));
  here.entities.resumeEvents();
}
function projects() {
  const all = state.done.map(b => [b,1]).concat(state.build.map(b => [b,0])), now = all.map(([b,d]) => b.k+b.lon+b.lat+b.n+d).join(); if (now===sig) return; sig = now;
  proj.entities.suspendEvents(); proj.entities.removeAll(); const towns = {};
  for (const [b,d] of all.slice(-120)) { const t = towns[b.lon.toFixed(2)+b.lat.toFixed(2)] ||= {b, list:[], n:0}; t.list.push(`${b.n} × ${Sim.TYPES[b.k].name.toLowerCase()}${d ? '' : ' (building)'}`);
    const c = b.k==='wind' ? Math.min(20,b.n*5) : Math.min(5,b.n); for (let i = 0; i < c && t.n < 40; i++) { const k = t.n++, a = k*2.4, r = .011*Math.sqrt(k+.4), p = at(b.lon+r*Math.cos(a)*1.15, b.lat+r*Math.sin(a));
      proj.entities.add({position:p, orientation:C.Transforms.headingPitchRollQuaternion(p,new C.HeadingPitchRoll(k*.65,0,0)), model:{enableVerticalExaggeration:false, uri:`models/${b.k}.glb?v=${MV}`, scale:(d ? 1 : .7)*(b.k==='wind' ? 2000 : 2600), minimumPixelSize:i ? 0 : 50, maximumScale:400000, heightReference:C.HeightReference.CLAMP_TO_GROUND, color:d ? C.Color.WHITE : rgb('#ffd36b'), colorBlendMode:C.ColorBlendMode.MIX, colorBlendAmount:d ? 0 : .45}}); } }
  Object.values(towns).forEach(t => label(proj, t.b.lon, t.b.lat, t.list.slice(-3).join(', '), '#c62f23', 1)); proj.entities.resumeEvents(); draw();
}
// One hand on the mouse: left drag moves, right drag turns and tilts, the wheel zooms
function hands(turn) {
  const c = viewer.scene.screenSpaceCameraController, E = C.CameraEventType;
  c.rotateEventTypes = turn ? [] : [E.LEFT_DRAG]; c.zoomEventTypes = [E.WHEEL, E.PINCH]; c.lookEventTypes = []; c.tiltEventTypes = [E.PINCH];
  c.minimumCollisionTerrainHeight = c.minimumPickingTerrainHeight = 5e6;
}
const board = {
  turn:hands,
  show(s) { state = s; if (['jobs','homes','water'].includes(view)) overlay(); else projects(); },
  view(v, s) { view = v; q = s; overlay(); }, fresh() {}, where:(a,b) => relief.where(a,b), home:() => start(1.2),
  mark(lon, lat) { pins.entities.removeAll(); if (lon != null) pins.entities.add({position:at(lon,lat), point:{pixelSize:15, color:rgb('#c62f23'), outlineColor:C.Color.WHITE, outlineWidth:3, heightReference:C.HeightReference.CLAMP_TO_GROUND, disableDepthTestDistance:Infinity}}); draw(); },
  sea:(a,b) => relief.sea(a,b), height:(a,b) => relief.height(a,b),
  cam() { const c = viewer.camera, e = c.positionWC, ell = C.Ellipsoid.WGS84, tmp = board.t ||= new C.Cartesian3(), k = tall||1; board.m ||= new C.Matrix4(); C.Matrix4.multiply(c.frustum.projectionMatrix, c.viewMatrix, board.m);
    return {m:board.m, eye:[e.x,e.y,e.z], centre() { const p = c.pickEllipsoid(new C.Cartesian2(viewer.canvas.clientWidth/2, viewer.canvas.clientHeight/2)); if (!p) return null; const g = C.Cartographic.fromCartesian(p); return [C.Math.toDegrees(g.longitude), C.Math.toDegrees(g.latitude)]; }, xyz(lon, lat, o, high) { C.Cartesian3.fromDegrees(lon, lat, relief.height(lon,lat)*k+(high ? 2500 : 60), ell, tmp); o[0] = tmp.x; o[1] = tmp.y; o[2] = tmp.z; }}; },
  zoom(r) { const h = viewer.camera.positionCartographic.height; r<1 ? viewer.camera.zoomIn(h*(1-r)*1.2) : viewer.camera.zoomOut(h*(r-1)*1.2); rise(); },
  tilt() { const p = pivot(); if (!p) return start(1); const o = pose(p), to = o.pitch<-1.15 ? -.8 : o.pitch<-.62 ? -.42 : -1.4; let i = 0; const go = () => { orbit(o, o.head, o.pitch+(to-o.pitch)*(++i/24)); draw(); if (i<24) requestAnimationFrame(go); else rise(); }; go(); },
  fly(lon, lat) { lookAt(lon, lat, 13000, -22, 2.4, .35); }
};
$('gbtn').addEventListener('click', () => $('stage').classList.contains('real') ? leave() : enter()); $('cbtn').addEventListener('click', city);
$('gform').addEventListener('submit', e => { e.preventDefault(); const k = $('gkey').value.trim(); $('gkey').value = ''; if (!/^eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(k)) return void ($('gsay').textContent = 'That does not look like a Cesium token. It is one very long code that starts with eyJ.');
  try { localStorage.setItem(KEY, k); } catch { return void ($('gsay').textContent = 'This browser will not save the token. Turn off private browsing and try again.'); } $('gdlg').close(); enter(); });
$('gforget').addEventListener('click', () => { try { localStorage.removeItem(KEY); } catch {} $('gdlg').close(); leave(); }); $('gclose').addEventListener('click', () => $('gdlg').close());
window.addEventListener('board', () => { $('gbtn').hidden = false; if (token()) enter(); });

// Live weather: on load, then every half hour while the page is open
async function weather() { try { await LIVE.refresh(); window.UI.live(); } catch (e) { window.UI.live('Live weather did not load ('+e.message+'). Showing a typical season.'); } }
weather(); setInterval(() => { if (!document.hidden) weather(); }, LIVE.HOLD);
}

// The realistic 3D map: Cesium's globe with real terrain and satellite pictures, plus Google's 3D cities on request.
// It needs a free Cesium ion token, typed by the visitor and kept in that browser only.
{
const VER = '1.148.1', MV = 2, CDN = `https://cdn.jsdelivr.net/npm/cesium@${VER}/Build/Cesium/`, KEY = 'rsa-cesium-token', $ = i => document.getElementById(i);
let C, viewer, relief, over, proj, here, pins, drape, cities, state, view = 'land', q = 0, sig = '', loading, turn = 0;
const token = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
const tell = t => { $('gsay').textContent = t; if (!$('gdlg').open) $('gdlg').showModal(); };
const draw = () => viewer?.scene.requestRender();

const library = () => loading ||= new Promise((yes, no) => {
  window.CESIUM_BASE_URL = CDN; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = CDN+'Widgets/widgets.css'; document.head.append(l);
  const s = document.createElement('script'); s.src = CDN+'Cesium.js'; s.onload = () => yes(window.Cesium); s.onerror = () => { loading = null; no(Error('The 3D map library could not be reached. Check your connection and try again.')); }; document.head.append(s);
});
const why = e => e?.statusCode===401 || e?.statusCode===403 || e?.statusCode===404 ? 'Cesium did not accept this token. Copy the default token again from the Access Tokens page and paste it here.' : e?.statusCode===429 ? 'The free monthly allowance for this Cesium account is used up. The built-in map still works.' : (e?.message || 'The realistic map did not load.');

async function enter() {
  if (!token()) return tell('Paste your free Cesium token to turn on the realistic 3D map.');
  const b = $('gbtn'); b.disabled = true; b.textContent = 'Loading…';
  try {
    C = await library(); C.Ion.defaultAccessToken = token();
    relief ||= window.Board; $('stage').classList.add('real'); const first = !viewer;
    if (first) {
      const [ground, picture] = await Promise.all([C.createWorldTerrainAsync({requestVertexNormals:true}), C.createWorldImageryAsync({style:C.IonWorldImageryStyle.AERIAL})]);
      const box = document.createElement('div'); box.id = 'globe'; $('stage').insertBefore(box, $('tags'));
      viewer = new C.Viewer(box, {terrainProvider:ground, baseLayer:new C.ImageryLayer(picture), animation:false, timeline:false, baseLayerPicker:false, geocoder:false, homeButton:false, sceneModePicker:false, navigationHelpButton:false, fullscreenButton:false, infoBox:false, selectionIndicator:false, creditContainer:$('credits'), requestRenderMode:true, maximumRenderTimeChange:Infinity});
      viewer.clock.currentTime = C.JulianDate.fromIso8601('2026-12-31T09:00:00Z'); viewer.clock.shouldAnimate = false; // steady late-morning light
      viewer.scene.globe.depthTestAgainstTerrain = true; viewer.screenSpaceEventHandler.removeInputAction(C.ScreenSpaceEventType.LEFT_DOUBLE_CLICK);
      [over, here, proj, pins] = ['over','here','proj','pins'].map(n => { const d = new C.CustomDataSource(n); viewer.dataSources.add(d); return d; });
      standing();
      viewer.screenSpaceEventHandler.setInputAction(e => {
        const s = viewer.scene, p = s.globe.show ? s.globe.pick(viewer.camera.getPickRay(e.position), s) : s.pickPosition(e.position); if (!p) return;
        const g = C.Cartographic.fromCartesian(p), lon = C.Math.toDegrees(g.longitude), lat = C.Math.toDegrees(g.latitude), [prov, coast] = relief.where(lon, lat); window.UI.tap(lon, lat, prov, coast);
      }, C.ScreenSpaceEventType.LEFT_CLICK);
    }
    relief.sleep(true); if (first) { viewer.resize(); start(0); } viewer.useDefaultRenderLoop = true; window.Board = board; sig = ''; window.UI.mapReady(); b.textContent = 'Built-in map'; $('cbtn').hidden = false; b.disabled = false; draw();
  } catch (e) { leave(); tell(why(e)); }
}
function leave() { $('stage').classList.remove('real'); $('cbtn').hidden = true; if (viewer) viewer.useDefaultRenderLoop = false; if (relief) { relief.sleep(false); window.Board = relief; window.UI.mapReady(); } $('gbtn').textContent = 'Realistic 3D map'; $('gbtn').disabled = false; }
async function city() { // Google's photorealistic tiles, through Cesium. No geocoder is used on this page, as their terms require.
  const b = $('cbtn'); if (cities) { cities.show = !cities.show; } else { b.disabled = true; b.textContent = 'Loading…'; try { cities = await C.createGooglePhotorealistic3DTileset({onlyUsingWithGoogleGeocoder:true}); viewer.scene.primitives.add(cities); } catch (e) { window.UI.live && tell(why(e)); } b.disabled = false; }
  const on = !!cities?.show; viewer.scene.globe.show = !on; b.setAttribute('aria-pressed', on); b.textContent = on ? 'Google 3D cities: on' : 'Google 3D cities'; draw();
}
function start(sec) { const w = viewer.canvas.clientWidth, h = viewer.canvas.clientHeight; viewer.camera.flyToBoundingSphere(new C.BoundingSphere(C.Cartesian3.fromDegrees(24.9,-28.9),1), {offset:new C.HeadingPitchRange(0,C.Math.toRadians(-64),2350000/Math.min(1,Math.max(.45,w/h*.95))), duration:sec}); }

const rgb = c => C.Color.fromCssColorString(c), at = (lon, lat, h = 0) => C.Cartesian3.fromDegrees(lon, lat, h);
const RAMP = {heat:[[8,63,111,181],[15,143,192,216],[21,243,230,176],[27,242,162,74],[32,217,74,43],[37,141,22,38]], sea:[[12,43,79,158],[16,63,147,196],[20,121,199,189],[23,240,207,109],[26,232,128,63],[29,201,58,44]], bad:[[0,246,236,210],[.5,231,154,82],[1,168,36,32]], good:[[0,168,36,32],[.35,231,154,82],[.7,207,224,214],[1,31,127,147]]};
const tint = (r, v) => { let i = 1; while (i < r.length-1 && v > r[i][0]) i++; const a = r[i-1], b = r[i], t = Sim.clamp((v-a[0])/(b[0]-a[0]),0,1); return `rgb(${[1,2,3].map(k => Math.round(a[k]+(b[k]-a[k])*t)).join(',')})`; };
function label(src, lon, lat, text, back = '#12262b', near) {
  const n = back[0]==='r' ? back.match(/\d+/g).map(Number) : [18,38,43], light = n[0]*.3+n[1]*.6+n[2]*.1 > 140;
  src.entities.add({position:at(lon,lat), label:{text, font:'600 14px Barlow, sans-serif', scaleByDistance:new C.NearFarScalar(1e6,1,4e6,.8), fillColor:light ? rgb('#12262b') : C.Color.WHITE, showBackground:true, backgroundColor:rgb(back).withAlpha(.92), backgroundPadding:new C.Cartesian2(7,4), heightReference:C.HeightReference.CLAMP_TO_GROUND, pixelOffset:new C.Cartesian2(0,near ? -70 : 0), disableDepthTestDistance:Infinity, eyeOffset:new C.Cartesian3(0,0,near ? -900 : 0)}});
}
const arrow = (x, y, e, n, len, colour) => { const s = Math.hypot(e,n)||1, a = e/s*len, b = n/s*len; over.entities.add({polyline:{positions:[at(x-a,y-b,9000), at(x+a,y+b,9000)], width:11, material:new C.PolylineArrowMaterialProperty(rgb(colour)), arcType:C.ArcType.NONE}}); };
async function overlay() {
  if (!viewer || !state) return; const mine = ++turn, live = q===4 && CLIMATE.live; over.entities.suspendEvents(); over.entities.removeAll();
  for (const [name, p] of Object.entries(state.prov)) for (const r of GEO.land[name]) {
    const pts = r.map(c => at(c[0],c[1])), c = view==='jobs' ? tint(RAMP.bad,(p.un-15)/33) : view==='homes' ? tint(RAMP.bad,p.homes/p.pop/.065) : view==='water' ? tint(RAMP.good,p.dam/100) : null;
    if (c) over.entities.add({polygon:{hierarchy:pts, material:rgb(c).withAlpha(.62)}}); over.entities.add({polyline:{positions:pts, width:2.5, clampToGround:true, material:C.Color.WHITE.withAlpha(.85)}});
    if (c) { const t = Sim.PLACES.find(x => x.prov===name); label(over, t.lon, t.lat, `${view==='jobs' ? p.un.toFixed(1)+'%' : view==='homes' ? Math.round(p.homes*1e3)+',000' : Math.round(p.dam)+'%'}`); }
  }
  if (view==='land' || view==='wind') for (const l of Sim.GRID) over.entities.add({polyline:{positions:l.map(c => at(c[0],c[1])), width:3, clampToGround:true, material:rgb('#f0b429')}});
  const show = n => { const p = Sim.place(n); return [p, p.lon, p.lat]; }, main = ['Cape Town','Gqeberha','De Aar','Sutherland','Johannesburg','Durban','Upington','Polokwane','Bloemfontein','Mthatha','Mbombela','Springbok'];
  if (view==='land') main.slice(0,8).filter(n => n!=='Sutherland').forEach(n => { const [,x,y] = show(n); label(over,x,y,n); });
  if (view==='wind') { (live ? live.wind : Sim.PLACES.map(p => { const [e,n] = CLIMATE.windAt(p.lon,p.lat,q); return [p.lon,p.lat,e,n,CLIMATE.speedAt(p.lon,p.lat,q)]; })).forEach(([x,y,e,n,v]) => arrow(x,y,e,n,.14+v*.035,'#ffffff')); main.forEach(n => { const [,x,y] = show(n); label(over,x,y,`${n} ${CLIMATE.speedAt(x,y,q).toFixed(0)} m/s`); }); }
  if (view==='heat') main.concat('Musina','Kimberley','Beaufort West').forEach(n => { const [,x,y] = show(n), t = CLIMATE.heatAt(x,y,q); label(over,x,y,`${n} ${Math.round(t)}°`,tint(RAMP.heat,t)); });
  if (view==='ocean') { CLIMATE.sea.forEach(([x,y]) => { const t = CLIMATE.seaAt(x,y,q); label(over,x,y,Math.round(t)+'°',tint(RAMP.sea,t)); }); if (live && live.flow.length) live.flow.forEach(([x,y,e,n]) => arrow(x,y,e,n,.22+Math.min(1.8,Math.hypot(e,n))*.4,'#ffffff')); else CLIMATE.currents.forEach((c,i) => over.entities.add({polyline:{positions:c.pts.map(p => at(p[0],p[1],9000)), width:22, material:new C.PolylineArrowMaterialProperty(rgb(i ? '#4fb3ea' : '#ff7a4a'))}})); }
  over.entities.resumeEvents(); projects(); draw();
  // The coloured field, laid over the land or sea
  const old = drape; drape = null; const pic = relief.picture(view, q); let next = null;
  if (pic) { const [w,s,e,n] = GEO.box; next = new C.ImageryLayer(await C.SingleTileImageryProvider.fromUrl(pic, {rectangle:C.Rectangle.fromDegrees(w,s,e,n)}), {alpha:.62}); }
  if (old) viewer.imageryLayers.remove(old); if (mine!==turn) return; if (next) { viewer.imageryLayers.add(next); drape = next; } draw();
}
// What the country already has: always on the map, with names as you come closer
function standing() {
  const big = {coal:3400, nuclear:3200, port:3000, wind:2200, solar:3000}, px = {coal:36, nuclear:32, port:34, wind:40, solar:30};
  here.entities.suspendEvents();
  Sim.EXISTING.forEach(([k,name,lon,lat]) => { const n = k==='wind' ? 7 : k==='solar' ? 4 : 1; for (let i = 0; i < n; i++) { const a = i*2.4, r = .012*Math.sqrt(i), p = at(lon+r*Math.cos(a)*1.15, lat+r*Math.sin(a));
      here.entities.add({position:p, orientation:C.Transforms.headingPitchRollQuaternion(p,new C.HeadingPitchRoll(.4+i*.6,0,0)), model:{uri:`models/${k}.glb?v=${MV}`, scale:big[k], minimumPixelSize:i ? 0 : px[k], maximumScale:400000, heightReference:C.HeightReference.CLAMP_TO_GROUND, silhouetteColor:C.Color.fromCssColorString('#12262b'), silhouetteSize:i ? 0 : 1}}); }
    here.entities.add({position:at(lon,lat), label:{text:name, font:'600 13px Barlow, sans-serif', fillColor:C.Color.WHITE, outlineColor:C.Color.fromCssColorString('#0a2a31'), outlineWidth:4, style:C.LabelStyle.FILL_AND_OUTLINE, verticalOrigin:C.VerticalOrigin.TOP, pixelOffset:new C.Cartesian2(0,8), heightReference:C.HeightReference.CLAMP_TO_GROUND, disableDepthTestDistance:Infinity, distanceDisplayCondition:new C.DistanceDisplayCondition(0,900000)}}); });
  here.entities.resumeEvents();
}
function projects() {
  const all = state.done.map(b => [b,1]).concat(state.build.map(b => [b,0])), now = all.map(([b,d]) => b.k+b.lon+b.lat+b.n+d).join(); if (now===sig) return; sig = now;
  proj.entities.suspendEvents(); proj.entities.removeAll(); const towns = {};
  for (const [b,d] of all.slice(-120)) { const t = towns[b.lon.toFixed(2)+b.lat.toFixed(2)] ||= {b, list:[], n:0}; t.list.push(`${b.n} × ${Sim.TYPES[b.k].name.toLowerCase()}${d ? '' : ' (building)'}`);
    const c = b.k==='wind' ? Math.min(20,b.n*5) : Math.min(5,b.n); for (let i = 0; i < c && t.n < 40; i++) { const k = t.n++, a = k*2.4, r = .011*Math.sqrt(k+.4), p = at(b.lon+r*Math.cos(a)*1.15, b.lat+r*Math.sin(a));
      proj.entities.add({position:p, orientation:C.Transforms.headingPitchRollQuaternion(p,new C.HeadingPitchRoll(k*.65,0,0)), model:{uri:`models/${b.k}.glb?v=${MV}`, scale:(d ? 1 : .7)*(b.k==='wind' ? 2000 : 2600), minimumPixelSize:i ? 0 : 50, maximumScale:400000, heightReference:C.HeightReference.CLAMP_TO_GROUND, color:d ? C.Color.WHITE : rgb('#ffd36b'), colorBlendMode:C.ColorBlendMode.MIX, colorBlendAmount:d ? 0 : .45}}); } }
  Object.values(towns).forEach(t => label(proj, t.b.lon, t.b.lat, t.list.slice(-3).join(', '), '#c62f23', 1)); proj.entities.resumeEvents(); draw();
}
const board = {
  show(s) { state = s; if (['jobs','homes','water'].includes(view)) overlay(); else projects(); },
  view(v, s) { view = v; q = s; overlay(); }, fresh() {}, where:(a,b) => relief.where(a,b), home:() => start(1.2),
  mark(lon, lat) { pins.entities.removeAll(); if (lon != null) pins.entities.add({position:at(lon,lat), point:{pixelSize:15, color:rgb('#c62f23'), outlineColor:C.Color.WHITE, outlineWidth:3, heightReference:C.HeightReference.CLAMP_TO_GROUND, disableDepthTestDistance:Infinity}}); draw(); },
  fly(lon, lat) { const h = viewer.scene.globe.getHeight(C.Cartographic.fromDegrees(lon,lat)) || 600; viewer.camera.flyToBoundingSphere(new C.BoundingSphere(at(lon,lat,h),1), {offset:new C.HeadingPitchRange(.35,C.Math.toRadians(-20),11000), duration:2.4}); }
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

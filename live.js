// Live weather and sea readings from Open-Meteo (CC BY 4.0, free for non-commercial use). No key needed.
const LIVE = (() => {
  const KEY = 'rsa-live-1', HOLD = 30*60e3;
  const land = Sim.PLACES.map(p => [p.lon, p.lat]), grid = [];
  for (let x = 14.5; x <= 35; x += 2.9) for (let y = -35.8; y <= -21.5; y += 2.8) grid.push([+x.toFixed(2), +y.toFixed(2)]);
  const sea = CLIMATE.sea.map(p => [p[0], p[1]]).concat(CLIMATE.currents.flatMap(c => c.pts));
  const join = (P, i) => P.map(p => p[i]).join(','), list = r => Array.isArray(r) ? r : [r], ok = v => typeof v === 'number' && isFinite(v);
  const get = async u => { const r = await fetch(u); if (!r.ok) throw Error('weather service said '+r.status); return r.json(); };
  async function read() {
    const W = land.concat(grid);
    const [air, water] = await Promise.all([
      get(`https://api.open-meteo.com/v1/forecast?latitude=${join(W,1)}&longitude=${join(W,0)}&current=temperature_2m,wind_speed_10m,wind_direction_10m,wind_speed_80m,wind_direction_80m&wind_speed_unit=ms&timezone=Africa%2FJohannesburg`),
      get(`https://marine-api.open-meteo.com/v1/marine?latitude=${join(sea,1)}&longitude=${join(sea,0)}&current=sea_surface_temperature,ocean_current_velocity,ocean_current_direction&timezone=Africa%2FJohannesburg`).catch(() => null)]);
    const rad = Math.PI/180, out = {at:Date.now(), time:'', wind:[], heat:[], sea:[], flow:[]};
    list(air).forEach((r, i) => { const c = r.current||{}, [x, y] = W[i], v = ok(c.wind_speed_80m) ? c.wind_speed_80m : c.wind_speed_10m, d = ok(c.wind_direction_80m) ? c.wind_direction_80m : c.wind_direction_10m;
      out.time = out.time || c.time || ''; if (ok(c.temperature_2m)) out.heat.push([x, y, c.temperature_2m]);
      if (ok(v) && ok(d)) out.wind.push([x, y, -v*Math.sin(d*rad), -v*Math.cos(d*rad), v]); }); // wind direction is where it comes from
    if (water) list(water).forEach((r, i) => { const c = r.current||{}, [x, y] = sea[i]; if (ok(c.sea_surface_temperature)) out.sea.push([x, y, c.sea_surface_temperature]);
      if (ok(c.ocean_current_velocity) && ok(c.ocean_current_direction)) { const v = c.ocean_current_velocity/3.6, d = c.ocean_current_direction*rad; out.flow.push([x, y, v*Math.sin(d), v*Math.cos(d)]); } }); // current direction is where it goes
    if (out.wind.length < 10 || out.heat.length < 10) throw Error('too few readings came back');
    return out;
  }
  async function refresh(force) {
    let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch {}
    if (force || !d || Date.now()-d.at > HOLD) { d = await read(); try { localStorage.setItem(KEY, JSON.stringify(d)); } catch {} }
    CLIMATE.live = d; return d;
  }
  return {refresh, HOLD};
})();

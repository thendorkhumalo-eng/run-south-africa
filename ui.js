{
const $ = i => document.getElementById(i), esc = v => String(v ?? '').replace(/[&<>"']/g, c => '&#'+c.charCodeAt(0)+';');
const R = (v, d = 0) => (v<0 ? '-' : '')+'R'+Math.abs(v).toLocaleString('en-US',{maximumFractionDigits:d,minimumFractionDigits:d})+'bn', num = (v, d = 0) => Number(v).toLocaleString('en-US',{maximumFractionDigits:d,minimumFractionDigits:d});
const KEY = 'run-south-africa-1', TABS = [['news','News'],['build','Build'],['area','Areas'],['money','Money'],['trade','Trade'],['planp','Plan']];
const LAYERS = [['land','Land'],['wind','Wind'],['heat','Heat'],['ocean','Oceans'],['jobs','Jobs'],['homes','Homes'],['water','Water']];
let s, undo = [], tab = 'news', layer = 'land', season = null, kind = 'wind', spot = null, n = 1, area = 'Gauteng', homeType = 1, moving = null, db = null, sample = null, dict = null, chat = [], savedAt = 0, saving = 0, busy = false;

function start() { const f = Sim.fresh(); f.news = BRIEFING.items.map(i => ({...i, at:0, real:1, date:BRIEFING.date})); f.newsDate = BRIEFING.date; Sim.snap(f); return f; }
function save() {
  savedAt = Date.now(); const pack = {at:savedAt, json:JSON.stringify(s)};
  try { localStorage.setItem(KEY, JSON.stringify(pack)); } catch {}
  if (db) { clearTimeout(saving); saving = setTimeout(() => db.doc('game/main').set(pack).catch(() => {}), 900); }
}
function load(raw) { try { const p = typeof raw==='string' ? JSON.parse(raw) : raw, g = JSON.parse(p.json); if (g && g.v===1 && g.prov) { savedAt = p.at; g.bid = g.bid||0; g.build.concat(g.done).forEach(b => { b.id = b.id || ++g.bid; }); return g; } } catch {} return null; }
const keepUndo = () => { undo.push(JSON.stringify(s)); if (undo.length>30) undo.shift(); };
const say = t => { $('said').hidden = !t; $('said').lastElementChild.textContent = t || ''; };
const q = () => season ?? (CLIMATE.live ? 4 : s.t%4);

function change(f, quiet) { keepUndo(); const r = f(); save(); draw(); return r; }

function draw() {
  const a = Sim.totals(s), p = Sim.power(s), t = Sim.trade(s), h = s.hist, last = h.length>1 ? h[h.length-2] : null;
  $('when').textContent = s.over ? 'End of 2039' : Sim.qName(s.t); $('next').disabled = $('year').disabled = s.over; $('undo').disabled = !undo.length;
  const now = {un:a.un, margin:p.margin, homes:a.homes, dam:a.dam, bal:t.balance, debt:s.debt, mood:s.mood};
  const d = (k, dp, good, x = 1) => { if (!last) return ''; const v = (now[k]-last[k])*x; return Math.abs(v)<.5/10**dp ? '' : `<em class="${(v>0)===good ? 'up' : 'down'}">${v>0 ? '+' : '−'}${num(Math.abs(v),dp)}</em>`; };
  $('tiles').innerHTML = [['To spend',R(s.money,s.money<1000 ? 1 : 0),''],['Jobless rate',num(a.un,1)+'%',d('un',1,false)],[s.stage ? 'Load shedding' : 'Spare power',s.stage ? 'Stage '+s.stage : num(p.margin*1000,0)+' MW',s.stage ? '' : d('margin',1,true)&&d('margin',0,true,1000)],['Homes short',num(a.homes,2)+'m',d('homes',2,false)],['Dams',num(a.dam)+'%',d('dam',0,true)],['Net trade',R(t.balance),d('bal',0,true)],['Debt / GDP',num(s.debt,1)+'%',d('debt',1,false)],['Support',num(s.mood)+'%',d('mood',0,true)]].map(x => `<div><span>${x[0]}</span><strong>${x[1]}</strong>${x[2]}</div>`).join('');
  ({news:drawNews, build:drawBuild, area:drawArea, money:drawMoney, trade:drawTrade, planp:drawPlan})[tab](a,p,t);
  drawKey(); window.Board?.show(s);
}
const BLURB = {money:v => `${v<0 ? 'costs' : 'brings in'} ${R(Math.abs(v),v%1 ? 1 : 0)}`, exports:v => `exports ${v>0?'+':'−'}${R(Math.abs(v),v%1?1:0)} a quarter`, imports:v => `imports ${v>0?'+':'−'}${R(Math.abs(v),v%1?1:0)} a quarter`, jobs:v => `${v>0?'+':'−'}${num(Math.abs(v))},000 jobs`, mood:v => v>0 ? 'lifts support' : 'costs support', inflation:v => v>0 ? 'raises prices' : 'eases prices', growth:v => v>0 ? 'helps growth' : 'slows growth', dams:v => v>0 ? 'fuller dams' : 'lower dams', power:v => v>0 ? 'steadier power stations' : 'weaker power stations', homes:v => v>0 ? 'more homes' : 'homes lost'};
const fxText = fx => Object.entries(fx||{}).filter(([k,v]) => +v && BLURB[k]).map(([k,v]) => BLURB[k](+v)).join(', ') || 'no cost now';
function drawNews() {
  $('newsnote').textContent = `Real news as of ${s.newsDate}, with your choices beside it. Game events join in as time passes. If you don't decide, the last option happens.`;
  $('items').innerHTML = s.news.map((m,i) => `<div class="item"><h3>${esc(m.t)}</h3><p>${esc(m.x)} ${m.u && /^https:\/\//.test(m.u) ? `<a class="sm dim" href="${esc(m.u)}" target="_blank" rel="noopener">${esc(m.s||'Source')}</a>` : m.game ? '<span class="sm dim">Game event</span>' : ''}</p><div class="pick">${m.o.map((o,j) => `<button type="button" data-n="${i}" data-o="${j}" aria-pressed="${m.pick===j}" ${m.pick!=null ? 'disabled' : ''}><b>${esc(o.l)}</b><span class="sm dim">${esc(fxText(o.fx))}</span></button>`).join('')}</div></div>`).join('') || '<p>Nothing urgent this quarter.</p>';
  const L = s.log.filter(l => l.say.length).slice(0,6); $('logh').hidden = !L.length; $('log').innerHTML = L.map(l => `<p><b>${Sim.qName(l.t-1)}</b><br>${l.say.map(esc).join('<br>')}</p>`).join('');
}
const groups = [...new Set(Object.values(Sim.TYPES).map(t => t.group))];
function drawBuild(a) {
  $('types').innerHTML = groups.map(g => `<h3>${g}</h3><div class="types">${Object.entries(Sim.TYPES).filter(([,t]) => t.group===g).map(([k,t]) => `<button type="button" data-k="${k}" aria-pressed="${k===kind}">${t.name}<small>${R(t.cost,t.cost%1 ? 1 : 0)}, ${t.unit}</small></button>`).join('')}</div>`).join('');
  const T = Sim.TYPES[kind], r = spot && Sim.quote(s,kind,spot,n), towns = Sim.PLACES.filter(p => !T.coast || p.coast).filter(p => !T.river || Sim.river(p.lon,p.lat).km<=25).sort((x,y) => x.name.localeCompare(y.name));
  $('site').innerHTML = `<h3>${T.name}</h3><p class="sm dim">Each one: ${T.unit}. ${a.crewsFree} of ${s.crews} building teams free.</p><div class="two"><label for="town">Where<select id="town"><option value="">Tap the map, or choose</option>${spot && !Sim.place(spot.name) ? `<option selected>${esc(spot.name)}</option>` : ''}${towns.map(p => `<option ${spot && spot.name===p.name ? 'selected' : ''}>${p.name}</option>`).join('')}</select></label><label for="many">How many<input id="many" type="number" min="1" max="50" value="${n}"></label></div>`+
   (r ? `<dl><dt>Province</dt><dd>${spot.prov}</dd>${kind==='wind' ? `<dt>Wind at 100 m, about</dt><dd>${num(spot.wind,1)} m/s</dd>` : ''}${r.river ? `<dt>River</dt><dd>${esc(r.river.name)}</dd>` : ''}${r.gwh ? `<dt>Power in a year, about</dt><dd>${num(r.gwh)} GWh</dd><dt>Enough for about</dt><dd>${num(Math.round(r.houses/1000)*1000)} homes</dd>${r.free!=null ? `<dt>Grid room left here</dt><dd>${num(Math.max(0,r.free))} MW</dd>` : ''}` : ''}${T.group==='Power' ? `<dt>To the main power lines, about</dt><dd>${num(r.km)} km</dd>` : ''}<dt>Public cost</dt><dd>${R(r.cost,1)}</dd>${r.priv ? `<dt>Private investment</dt><dd>${R(r.priv,1)}</dd>` : ''}<dt>Ready in</dt><dd>${r.q} quarters</dd><dt>Jobs while building</dt><dd>${num(r.jobs*1000)}</dd><dt>Jobs after</dt><dd>${num(r.after*1000)}</dd></dl>${r.why ? `<p class="warn">${esc(r.why)}</p>` : ''}<button class="go" type="button" id="place" ${r.why||s.over ? 'disabled' : ''}>Build ${n>1 ? n+' ' : ''}here</button> ` : '')+`<button type="button" id="best">Suggest a place</button>`;
  const own = s.build.map(b => [b,0]).concat(s.done.map(b => [b,1])).slice(-40).reverse(); $('mine').innerHTML = own.map(([b,d]) => `<div class="own"><span>${b.n} × ${Sim.TYPES[b.k].name.toLowerCase()}, ${esc(b.place)}<br><small class="dim">${d ? 'finished' : 'ready in '+b.left+(b.left>1 ? ' quarters' : ' quarter')}</small></span>${d ? '' : `<button type="button" data-e="move" data-id="${b.id}">${moving===b.id ? 'Tap map' : 'Move'}</button>`}<button type="button" data-e="gone" data-id="${b.id}">Remove</button></div>`).join('') || '<p class="dim">Nothing yet. What you build is listed here, and you can move or remove it.</p>';
}
function drawArea() {
  const by = layer==='homes' ? 'homes' : layer==='water' ? 'water' : 'jobs', P = Object.entries(s.prov), W = WORK[area], H = HOMES[area], me = s.prov[area];
  const rank = (rows, unit, top) => { const m = top || Math.max(...rows.map(r => r[1])); return rows.sort((a,b) => b[1]-a[1]).map(([k,v,t]) => `<button type="button" class="rank" data-p="${k}" aria-pressed="${k===area}"><span>${k}</span><i style="width:${Math.max(1,v/m*100)}%"></i><b>${t}</b></button>`).join(''); };
  $('areah').textContent = {jobs:'Jobs by province', homes:'Homes by province', water:'Water by province'}[by]; if (!$('areap').options.length) $('areap').innerHTML = P.map(([k]) => `<option>${k}</option>`).join(''); $('areap').value = area;
  const swap = `<div class="pick" style="display:flex;flex-wrap:wrap;margin:10px 0">${[['jobs','Jobs'],['homes','Homes'],['water','Water']].map(([k,l]) => `<button type="button" data-l="${k}" aria-pressed="${k===by}">${l}</button>`).join('')}</div>`;
  if (by==='jobs') $('areab').innerHTML = swap+`<p><b>${num(me.jobs,2)} million</b> people work in ${area}. <b>${num(me.un,1)}%</b> of the workforce is unemployed.</p><h3>Main kinds of work</h3><ol style="padding-left:22px;margin:6px 0 14px">${W.work.map(x => `<li>${x}</li>`).join('')}</ol><h3>Big employers there</h3>${W.firms.map(([a,b]) => `<div class="firm"><b>${a}</b><span class="dim">${b}</span></div>`).join('')}<p class="sm dim">A guide from general knowledge, not an official ranking. Shoprite is the biggest private employer, with 174,430 permanent staff across the group.</p><h3>Most unemployed first</h3>${rank(P.map(([k,p]) => [k,p.un,num(p.un,1)+'%']))}`;
  else if (by==='homes') { const list = HOMETYPES.map((t,i) => [t,H[i]]).sort((a,b) => b[1]-a[1]); $('areab').innerHTML = swap+`<h3>Kinds of homes in ${area}, most common first</h3>${list.map(([t,v]) => `<div class="bar"><span>${t}</span><i style="width:${Math.max(.6,v)}%"></i><b>${num(v,1)}%</b></div>`).join('')}<p><b>${num(H[4],1)}%</b> of homes there were built or subsidised by government. About <b>${num(Math.round(me.homes*100)*10)},000</b> more homes are needed in the game.</p><label for="htype">Rank the provinces by<select id="htype">${HOMETYPES.concat('Government-subsidised homes','Homes short in the game').map((t,i) => `<option value="${i}" ${i===homeType ? 'selected' : ''}>${t}</option>`).join('')}</select></label><div style="margin-top:8px">${rank(P.map(([k,p]) => homeType===5 ? [k,p.homes,num(Math.round(p.homes*100)*10)+'k'] : [k,HOMES[k][homeType],num(HOMES[k][homeType],1)+'%']))}</div><p class="sm dim">Home types: Census 2022, Stats SA. They stay fixed as you play. The shortage moves with what you build.</p>`; }
  else { const riv = [...new Set(WATER.rivers.filter(([,,l]) => l.some(c => window.Relief?.where(c[0],c[1])[0]===area)).map(r => r[0]))]; $('areab').innerHTML = swap+`<p>Dams in ${area} are <b>${num(me.dam)}%</b> full, and <b>${num(me.nrw)}%</b> of piped water is lost or not billed.</p><p>Main rivers: ${riv.map(esc).join(', ') || 'none of the big ones'}.</p><h3>Fullest dams first</h3>${rank(P.map(([k,p]) => [k,p.dam,num(p.dam)+'%']),'',100)}<h3 style="margin-top:14px">Most water lost first</h3>${rank(P.map(([k,p]) => [k,p.nrw,num(p.nrw)+'%']),'',100)}`; }
}
const projectAt = id => s.build.concat(s.done).find(b => b.id===id);
function dropProject(b) { const T = Sim.TYPES[b.k], r = change(() => Sim.remove(s,b)); say(`Removed ${b.n} × ${T.name.toLowerCase()} ${where(b.place)}.${r.back>.05 ? ` You got back ${R(r.back,1)}.` : r.done ? ' It was finished, so no money comes back.' : ''} Undo brings it back.`); }
function shiftProject(b, pl) { const old = b.place; keepUndo(); const r = Sim.move(s,b,pl); if (typeof r==='string') { undo.pop(); return say(r); } save(); choose(pl,true); draw(); say(`Moved from ${old} to ${pl.name}${r.fee>.05 ? `, for ${R(r.fee,1)}` : ''}.`); }
function drawMoney() {
  const L = Sim.LEVERS; $('moneynote').textContent = `You start each quarter with about R83bn for building, plus or minus these choices. Debt is ${num(s.debt,1)}% of GDP and inflation is ${num(s.infl,1)}%.`;
  if (!$('levers').contains(document.activeElement)) $('levers').innerHTML = Object.entries(L).map(([k,l]) => `<div class="lev"><div><label for="l-${k}" style="font-size:16px;color:inherit">${l.name}</label><output id="o-${k}">${lev(k,s.lev[k])}</output></div><input type="range" id="l-${k}" data-l="${k}" min="${l.min}" max="${l.max}" step="${l.step}" value="${s.lev[k]}"><p class="sm dim">${l.say}</p></div>`).join('');
  const C = [['un','Unemployment','%',1],['mood','Public support','%',0],['margin','Spare power','GW',1],['homes','Homes short','m',2],['bal','Trade balance','bn',0],['dam','Dams','%',0]];
  $('sparks').innerHTML = C.map(([k,name,u,d]) => { const v = s.hist.map(h => h[k]), lo = Math.min(...v), hi = Math.max(...v), r = hi-lo||1, W = 160, pt = (x,i) => `${v.length>1 ? i/(v.length-1)*W : 0},${50-(x-lo)/r*44}`; return `<div><b>${num(v[v.length-1],d)}${u==='%' ? '%' : ' '+u}</b><span class="sm dim">${name}</span><svg viewBox="0 0 ${W} 56" preserveAspectRatio="none" role="img" aria-label="${name}, from ${num(v[0],d)} to ${num(v[v.length-1],d)}">${v.length>1 ? `<polyline points="${v.map(pt).join(' ')}" fill="none" stroke="var(--act)" stroke-width="2.5" vector-effect="non-scaling-stroke"/>` : `<line x1="0" x2="${W}" y1="28" y2="28" stroke="var(--line)" stroke-width="2" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>`}</svg></div>`; }).join('');
}
const lev = (k, v) => Sim.LEVERS[k].pct ? `${v>0 ? '+' : ''}${v} points` : R(v)+' a quarter';
function drawTrade(a, p, t) {
  const top = Math.max(...Object.values(t.ex).concat(Object.values(t.im)).map(x => x.v)), row = c => x => `<div class="bar ${c}"><span>${x.n}</span><i style="width:${x.v/top*100}%"></i><b>${num(x.v)}</b></div>`;
  $('tradeh').textContent = t.balance>=0 ? `You sell ${R(t.balance)} more than you buy` : `You buy ${R(-t.balance)} more than you sell`;
  $('ex').innerHTML = Object.values(t.ex).map(row('')).join('')+`<div class="bar"><b style="text-align:left">All exports</b><span></span><b>${num(t.exports)}</b></div>`; $('im').innerHTML = Object.values(t.im).map(row('im')).join('')+`<div class="bar"><b style="text-align:left">All imports</b><span></span><b>${num(t.imports)}</b></div>`;
  $('tradenote').textContent = 'Opening totals follow the tax authority’s September to November 2026 figures, about R585bn out and R550bn in. The split by product uses 2025 shares.';
}
function goals() { const a = Sim.totals(s), f = Sim.count, w = f(s,'wind')*.1, o = f(s,'solar')*.1; return [['Unemployment under 20%',num(a.un,1)+'%',(33.7-a.un)/13.7],['Homes short under 1 million',num(a.homes,2)+'m',(2.6-a.homes)/1.6],['34 GW of new wind, the national target',num(w,1)+' GW',w/34],['25 GW of new solar, the national target',num(o,1)+' GW',o/25],['Lose less than 30% of piped water',num(nrw(),0)+'%',(47.3-nrw())/17.3],['Exports of R700bn a quarter',R(Sim.trade(s).exports),(Sim.trade(s).exports-585)/115]]; }
const nrw = () => { let x = 0, y = 0; for (const p of Object.values(s.prov)) { x += p.nrw*p.pop; y += p.pop; } return x/y; };
function planData() {
  const all = s.done.map(b => ({...b,ok:1})).concat(s.build), T = Sim.TYPES, by = {}, sum = (f) => all.filter(f).reduce((x,b) => x+b.n,0), spend = all.reduce((x,b) => x+b.cost,0);
  all.forEach(b => by[b.k] = (by[b.k]||0)+b.n); const list = o => Object.entries(o).map(([k,c]) => `${c} × ${T[k].name.toLowerCase()}`).join(', '), P = [];
  P.push(['National', [all.length ? `Fund ${list(by)}: ${R(spend,1)} of public money committed.` : 'Nothing ordered yet. Start with the grid in the Cape provinces and pipes in the worst-hit metros.',
    ...((by.wind||by.solar) ? [`Connect ${num(sum(b => b.k==='wind'||b.k==='solar')*100)} MW of wind and solar. The transmission company has to plan the lines and the energy regulator registers each plant.`] : []),
    `Policy now: ${Object.entries(Sim.LEVERS).map(([k,l]) => `${l.name.toLowerCase()} ${lev(k,s.lev[k])}`).join('; ')}.`, 'Lead: Presidency and National Treasury, with the electricity, water, housing, transport and trade departments.']]);
  P.push(['Provincial', Object.entries(s.prov).map(([name,p]) => { const o = {}; all.filter(b => b.prov===name).forEach(b => o[b.k] = (o[b.k]||0)+b.n); const need = p.dam<45 ? 'water is short, dams at '+num(p.dam)+'%' : p.un>37 ? 'jobs, with unemployment at '+num(p.un,1)+'%' : p.nrw>55 ? 'pipes, with '+num(p.nrw)+'% of water lost' : p.homes>.38 ? 'homes, '+num(p.homes*1e3)+',000 short' : Sim.gridFree(s,name)<400 ? 'grid, only '+num(Math.max(0,Sim.gridFree(s,name)))+' MW free' : 'keep '+p.good+' growing'; return `${name}: ${Object.keys(o).length ? list(o)+'. ' : 'nothing yet. '}First need: ${need}.`; })]);
  const towns = {}; all.forEach(b => (towns[b.place] = towns[b.place]||{}, towns[b.place][b.k] = (towns[b.place][b.k]||0)+b.n));
  P.push(['Municipal', [...Object.entries(towns).slice(0,14).map(([k,o]) => `${k}: ${list(o)}. Needs land set aside, zoning, and water, sewer and power connections agreed.`), ...(all.length ? [] : ['Towns appear here once you build in them.'])]]);
  const jb = Math.round(all.reduce((x,b) => x+T[b.k].bj*b.n,0)*10)*100, ja = Math.round(all.reduce((x,b) => x+T[b.k].pj*b.n,0)*10)*100;
  P.push(['Community', [`About ${num(jb)} building jobs and ${num(ja)} lasting jobs from these projects.`, by.college ? `${by.college} skills ${by.college>1 ? 'colleges' : 'college'} to train local people for them.` : 'No skills colleges yet, so building teams will run short.', 'For every site: public meetings before the design is fixed, local hiring targets, and a share of income for nearby communities.']]);
  P.push(['Site', all.length ? all.slice(-30).map(b => `${b.place}: ${b.n} × ${T[b.k].name.toLowerCase()}, ${R(b.cost,1)}, ordered ${Sim.qName(b.at)}, ${b.ok ? 'finished' : 'ready in '+b.left+(b.left>1 ? ' quarters' : ' quarter')}${b.k==='wind'||b.k==='solar' ? `, about ${num(b.cf*876*b.n)} GWh a year, ${num(Sim.gridKm(b.lon,b.lat))} km from the main lines` : ''}.`) : ['Each wind farm, home and pipe gets its own line here.']]);
  P.push(['From game to real system', ['Replace the game estimates with official data feeds, each with an owner and an update date.','Measure real sites: a year of wind readings, land rights, environmental approval and a grid connection study.','Pilot in one municipality with its council, and publish what works and what does not.','Give every decision a named official, a budget line and a public record before going national.']]);
  return P;
}
function drawPlan() {
  $('goals').innerHTML = `<h3 style="margin-top:18px">${s.over ? 'Your results in 2039' : 'Goals for 2039'}</h3>`+goals().map(([a,b,c]) => `<div class="goal"><span>${b}</span>${a}<i><u style="width:${Sim.clamp(c,0,1)*100}%"></u></i></div>`).join('');
  $('plan').innerHTML = planData().map(([h,l]) => `<h3>${h}</h3><ul>${l.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`).join('');
  $('src').innerHTML = `<p>These opening figures are published. Everything else, including project costs, build times, wind speeds, grid room, provincial splits of the housing backlog and how the country reacts, is an estimate made for the game. Don't use it for real decisions yet.</p><ul>${SOURCES.map(([a,b,u]) => `<li>${a}: <a href="${u}" target="_blank" rel="noopener">${b}</a></li>`).join('')}</ul><p>On the map, Now shows live weather and sea readings from <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> (CC BY 4.0). The four seasons show typical conditions. The realistic map uses <a href="https://cesium.com/" target="_blank" rel="noopener">Cesium</a>. Power lines on the map are a rough sketch of the main routes. Rivers come from Natural Earth, with six more sketched by hand. Home types come from <a href="https://census.statssa.gov.za/assets/documents/2022/P03014_Census_2022_Statistical_Release.pdf" target="_blank" rel="noopener">Census 2022</a>. Mountain heights come from Mapzen Terrain Tiles on AWS Open Data (SRTM, GMTED2010 and ETOPO1), and are stretched so you can see them from far away.</p>`;
}
const SEAS = ['Summer','Autumn','Winter','Spring','Now'];
function drawLayers() { $('layers').innerHTML = LAYERS.map(([k,l]) => `<button type="button" data-v="${k}" aria-pressed="${k===layer}">${l}</button>`).join('')+(['wind','heat','ocean'].includes(layer) ? '<i></i>'+(CLIMATE.live ? [4,0,1,2,3] : [0,1,2,3]).map(i => [SEAS[i],i]).map(([l,i]) => `<button type="button" data-q="${i}" aria-pressed="${i===q()}">${l}</button>`).join('') : ''); }
function drawKey() {
  const K = {wind:['Typical wind at 100 m','#e9e4cf,#b5d3c4,#5fa9a8,#1f6f8f,#1b3a6b','4.5 m/s','9+'],heat:['Typical daytime high','#3f6fb5,#8fc0d8,#f3e6b0,#f2a24a,#d94a2b,#8d1626','8°C','37°C'],ocean:['Typical sea temperature','#2b4f9e,#3f93c4,#79c7bd,#f0cf6d,#e8803f,#c93a2c','12°C','29°C'],jobs:['Unemployment','#f6ecd2,#e79a52,#a82420','15%','48%'],homes:['Homes short, for each person','#f6ecd2,#e79a52,#a82420','few','many'],water:['How full the dams are','#a82420,#e79a52,#cfe0d6,#1f7f93','empty','full']}[layer];
  const live = q()===4 && CLIMATE.live; if (K && live && layer==='wind') K[0] = 'Wind at 80 m'; if (K && live && layer==='heat') K[0] = 'Temperature'; if (K && live && layer==='ocean') K[0] = 'Sea temperature'; const when = live ? ', live at '+(CLIMATE.live.time.slice(11,16)||'now') : ', '+SEAS[q()].toLowerCase(); $('key').hidden = !K; if (K) $('key').innerHTML = `${K[0]}${['wind','heat','ocean'].includes(layer) ? when : ''}<i style="background:linear-gradient(90deg,${K[1]})"></i><u><span>${K[2]}</span><span>${K[3]}</span></u>`;
}
function setLayer(v) { layer = v; drawLayers(); drawKey(); window.Board?.view(layer,q()); if (window.Relief) Flow.set(layer,q()); if (['jobs','homes','water'].includes(v)) setTab('area'); }
function setTab(t) { tab = t; for (const [k] of TABS) { $(k).hidden = k!==t; $('t-'+k)?.setAttribute('aria-selected', k===t); } draw(); }
function choose(p, fly) { spot = p; window.Board?.mark(p?.lon,p?.lat); if (p && fly) window.Board?.fly(p.lon,p.lat); }

// What the map calls
window.UI = {
  note:t => say(t),
  live(err) { if (err) say(err); drawLayers(); drawKey(); window.Board?.fresh?.(); window.Board?.view(layer,q()); if (window.Relief) Flow.set(layer,q()); },
  mapReady() { $('nomap')?.remove(); window.Board.turn?.($('nav').querySelector('[data-m=turn]').getAttribute('aria-pressed')==='true'); window.Board.show(s); window.Board.view(layer,q()); Flow.set(layer,q()); if (spot) window.Board.mark(spot.lon,spot.lat); },
  tap(lon, lat, prov, coast) {
    if (!prov) return;
    if (['jobs','homes','water'].includes(layer) && !moving) { area = prov; return setTab('area'); }
    let near = Sim.PLACES.filter(p => p.prov===prov).sort((a,b) => Math.hypot(a.lon-lon,a.lat-lat)-Math.hypot(b.lon-lon,b.lat-lat))[0]; const d = Math.hypot(near.lon-lon,near.lat-lat);
    let pl = d<.3 ? near : {name:'near '+near.name, lon, lat, prov, coast, wind:+CLIMATE.speedAt(lon,lat,1).toFixed(1)/.9, sun:CLIMATE.sunAt(lon,lat)};
    const kd = moving ? projectAt(moving)?.k : kind; if (kd && Sim.TYPES[kd].river) { const v = Sim.river(lon,lat); if (v.km<60) { const pr = window.Board.where(v.lon,v.lat)[0] || prov; pl = {...pl, name:`on the ${v.name.replace(/ \(.*/,'')} near ${near.name}`, lon:v.lon, lat:v.lat, prov:pr, coast:false}; } }
    if (moving) { const b = projectAt(moving); moving = null; if (b) return shiftProject(b,pl); }
    const reach = 20/Flow.ppd(), own = s.build.concat(s.done).map(b => [Math.hypot(b.lon-lon,b.lat-lat),b]).sort((a,b) => a[0]-b[0])[0];
    if (own && own[0]<reach) { const b = own[1]; kind = b.k; setTab('build'); say(`${b.n} × ${Sim.TYPES[b.k].name.toLowerCase()} ${where(b.place)}. Use Move or Remove under "On your map".`); return $('mine').scrollIntoView({block:'nearest'}); }
    choose(pl); const p = s.prov[prov]; setTab('build'); say(`${prov}: ${num(p.pop,1)} million people, ${num(p.un,1)}% unemployed, dams ${num(p.dam)}% full, ${num(p.nrw)}% of piped water lost, ${num(p.homes*1e6/1e3)},000 homes short, room for ${num(Math.max(0,Sim.gridFree(s,prov)))} MW on the grid.`);
  }
};
function best(k) { const T = Sim.TYPES[k], P = Sim.PLACES.filter(p => !T.coast || p.coast), pr = p => s.prov[p.prov], busyAt = p => s.build.concat(s.done).filter(b => b.place===p.name && b.k===k).reduce((x,b) => x+b.n,0);
  const f = {wind:p => p.wind-(Sim.gridFree(s,p.prov)<n*100 ? 9 : 0), solar:p => p.sun*40-(Sim.gridFree(s,p.prov)<n*100 ? 9 : 0), battery:p => -Sim.gridKm(p.lon,p.lat)/50+p.wind/4, hydro:p => { const v = Sim.river(p.lon,p.lat); return v.km<=25 ? 12-v.rank+p.lon/10 : -99; }, grid:p => p.wind+p.sun*10-Sim.gridFree(s,p.prov)/400, gas:p => p.coast ? 5-Sim.gridKm(p.lon,p.lat)/50 : 0, leaks:p => pr(p).nrw*pr(p).pop/80, dam:p => (100-pr(p).dam)*pr(p).pop/30, desal:p => 100-pr(p).dam+pr(p).pop, homes:p => pr(p).homes*10, stands:p => pr(p).homes*10, factory:p => pr(p).un/4+pr(p).pop/4, college:p => pr(p).un/4+pr(p).pop/5, farm:p => pr(p).dam/20-pr(p).gdp/20, rail:p => ({Kimberley:9,'Richards Bay':8,Lephalale:7})[p.name]||0, port:p => ({Durban:9,Gqeberha:8,'Cape Town':7,'Richards Bay':6})[p.name]||0, commuter:p => pr(p).pop+(['Johannesburg','Durban','Cape Town','Pretoria'].includes(p.name) ? 4 : 0)}[k];
  return P.map(p => [f(p)-busyAt(p)*.25,p]).sort((a,b) => b[0]-a[0])[0][1]; }
function build(k, p, c) { const r = Sim.quote(s,k,p,c); if (r.why) return r; keepUndo(); Sim.order(s,k,p,c); save(); return r; }
const where = p => /^(on|near) /.test(p) ? p : 'at '+p;
const told = r => r.why ? r.why : `Ordered ${r.n} × ${Sim.TYPES[r.k].name.toLowerCase()} ${where(r.pl.name)}, ${R(r.cost,1)}, ready in ${r.q} quarters.${r.gwh ? ` That is about ${num(r.gwh)} GWh a year, enough for roughly ${num(Math.round(r.houses/1000))},000 homes.` : ''}`;
function advance(k) { keepUndo(); const out = []; for (let i = 0; i < k && !s.over; i++) out.push(...Sim.step(s)); save(); season = null; drawLayers(); window.Board?.view(layer,q()); if (window.Relief) Flow.set(layer,q()); draw(); say(out.length ? out.slice(0,9).join('\n') : 'A quiet quarter.'); }

// Plain instructions, understood without asking Claude
const WORDS = {a:1,an:1,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,twelve:12,fifteen:15,twenty:20,thirty:30,fifty:50};
const ALIAS = {'port elizabeth':'Gqeberha','pe':'Gqeberha','j-bay':'Jeffreys Bay','jbay':'Jeffreys Bay','jeffrey':'Jeffreys Bay','joburg':'Johannesburg','jozi':'Johannesburg','soweto':'Johannesburg','tshwane':'Pretoria','ethekwini':'Durban','nelspruit':'Mbombela','witbank':'Emalahleni','grahamstown':'Makhanda','queenstown':'Komani','umtata':'Mthatha','mafikeng':'Mahikeng','ellisras':'Lephalale','pietersburg':'Polokwane','middelburg':'Middelburg EC'};
const PROVWORDS = {'kzn':'KwaZulu-Natal','kwazulu':'KwaZulu-Natal'};
const has = (t, w) => new RegExp('(^|[^a-z])'+w.replace(/[-]/g,'\\-')+'s?($|[^a-z])').test(t);
function read(text) {
  const t = text.toLowerCase().trim(); let c;
  if (/^(undo|take that back)/.test(t)) return {undo:1}; if (/^re-?cent(re|er)\b/.test(t) || /\b(whole country|zoom out fully)\b/.test(t)) return {home:1}; if (/\b(next|end) (quarter|turn)\b/.test(t)) return {go:1}; if (/\b(run|next|skip) (a|one|the)? ?year\b/.test(t)) return {go:4};
  const cut = /^(please )?(remove|delete|demolish|take (out|away)|get rid of)\b/.test(t), shift = t.match(/^(please )?move\b(.*)\bto\b(.*)$/);
  if (cut || shift) { const src = shift ? shift[2] : t, find = x => Sim.PLACES.find(p => has(x,p.name.toLowerCase())) || Sim.place(ALIAS[Object.keys(ALIAS).find(a => has(x,a))]), from = find(src); let k = null, l = 0; for (const [id,T] of Object.entries(Sim.TYPES)) for (const w of T.words) if (w.length>l && has(src,w)) { k = id; l = w.length; }
    const b = s.build.concat(s.done).reverse().find(b => (!k || b.k===k) && (!from || b.place.includes(from.name))); if (!b || (!k && !from)) return {tell:'I could not find that on your map. Say what it is and where, like "remove the wind farm in De Aar".'};
    if (cut) return {cut:b}; const to = find(shift[3]); return to ? {shift:b, to} : {tell:'Where should it go? Name a town, or press Move and tap the map.'}; }
  const showing = t.match(/^(show|see|open)( me)?( the)? (land|wind|heat|ocean|sea|currents|jobs|homes|housing|water|dams|rivers)/); if (showing) return {layer:({sea:'ocean',currents:'ocean',rivers:'land',housing:'homes',dams:'water'})[showing[4]]||showing[4]};
  if (/\?|^(what|why|how|should|where|who|when|which|is|are|can|could|do|does|tell)\b/.test(t) && !/^can (you|we) (put|build|add|place)/.test(t)) return null;
  let place = null, at = 1e9; for (const p of Sim.PLACES) if (has(t,p.name.toLowerCase())) { place = p; break; } if (!place) for (const [a,b] of Object.entries(ALIAS)) if (has(t,a)) { place = Sim.place(b); break; }
  let prov = null; if (!place) { prov = Object.keys(Sim.PROV).find(p => t.includes(p.toLowerCase())) || Object.entries(PROVWORDS).find(([a]) => has(t,a))?.[1]; }
  let k = null, len = 0, rest = t; if (place) rest = t.replace(place.name.toLowerCase(),' '); if (prov) rest = rest.replace(prov.toLowerCase(),' ');
  for (const [id,T] of Object.entries(Sim.TYPES)) for (const w of T.words) if (w.length>len && has(rest,w)) { k = id; len = w.length; }
  if (!k) return null; const dig = rest.match(/\b(\d+)\b/); c = dig ? +dig[1] : 0; if (!c) for (const w of rest.split(/[^a-z]+/)) if (WORDS[w]) { c = WORDS[w]; break; } c = c||1;
  let note = ''; if (k==='wind' && /turbine/.test(rest) && !/farm/.test(rest)) { const f = Math.max(1,Math.round(c/20)); note = `Turbines come in farms of about 20, so I read that as ${f} ${f>1 ? 'farms' : 'farm'}. `; c = f; }
  if (k==='homes' && c>=1000) c = Math.max(1,Math.round(c/10000));
  if (!place && prov) { const pick = Sim.PLACES.filter(p => p.prov===prov && (!Sim.TYPES[k].coast || p.coast)); place = pick.sort((a,b) => k==='wind' ? b.wind-a.wind : k==='solar' ? b.sun-a.sun : 0)[0]; if (!place) return {tell:`${prov} has no coast for that.`}; }
  if (place && Sim.TYPES[k].river) { const v = Sim.river(place.lon,place.lat); if (v.km<80) place = {...place, name:`on the ${v.name.replace(/ \(.*/,'')} near ${place.name}`, lon:v.lon, lat:v.lat, coast:false}; }
  if (!place) { place = best(k); note += `You didn't name a place, so I chose ${place.name}. `; }
  return {k, place, c:Math.min(50,c), note};
}
const brief = () => { const a = Sim.totals(s), p = Sim.power(s), t = Sim.trade(s); return JSON.stringify({quarter:Sim.qName(s.t), moneyRbn:+s.money.toFixed(1), unemployment:+a.un.toFixed(1), homesShortMillion:+a.homes.toFixed(2), sparePowerGW:+p.margin.toFixed(1), loadSheddingStage:s.stage, damsPct:Math.round(a.dam), exports:Math.round(t.exports), imports:Math.round(t.imports), debtPct:+s.debt.toFixed(1), inflation:+s.infl.toFixed(1), support:Math.round(s.mood), teamsFree:a.crewsFree, levers:s.lev, provinces:Object.fromEntries(Object.entries(s.prov).map(([k,v]) => [k,{unemployment:+v.un.toFixed(1),dams:Math.round(v.dam),waterLost:Math.round(v.nrw),homesShortK:Math.round(v.homes*1e3),gridFreeMW:Math.max(0,Sim.gridFree(s,k))}])), building:s.build.slice(-20).map(b => `${b.n} ${b.k} ${b.place} ${b.left}q`), done:Object.fromEntries(Object.keys(Sim.TYPES).map(k => [k,Sim.count(s,k)]).filter(x => x[1]))}); };
function act(list) { const out = []; for (const x of (Array.isArray(list) ? list : []).slice(0,8)) { if (x.do==='build' && Sim.TYPES[x.type]) { const p = Sim.place(x.place)||best(x.type); out.push(told(build(x.type,p,Sim.clamp(Math.round(+x.n)||1,1,50)))); } else if (x.do==='lever' && Sim.LEVERS[x.name] && isFinite(x.value)) { const L = Sim.LEVERS[x.name]; keepUndo(); s.lev[x.name] = Sim.clamp(Math.round(+x.value/L.step)*L.step,L.min,L.max); save(); out.push(`${L.name}: ${lev(x.name,s.lev[x.name])}.`); } else if (x.do==='show' && LAYERS.some(l => l[0]===x.layer)) setLayer(x.layer); } return out; }
const WHY = {not_granted:'You chose not to let this page use Claude, so I can only follow plain instructions like "put 5 wind farms near De Aar".', rate_limited:'Claude is busy or you have reached a limit. Try again in a few minutes.', session_expired:'Sign in to Claude again, then ask once more.'};
async function claudeSays(text) {
  if (!sample) return say('I can follow instructions like "put 5 wind farms near De Aar", "fix the pipes in Durban", "show the wind" or "next quarter". Open questions and fresh news need the version inside Claude.');
  busy = true; say('Thinking…'); const rules = `You are the adviser inside a game that simulates running South Africa. Answer the player in plain spoken English, at most 90 words, using the state below. The numbers are game numbers. Do not take sides on political parties. Only include actions when the player clearly asks for something to be done; for a question, give advice and an empty actions list.
Project types (public cost Rbn, quarters): ${Object.entries(Sim.TYPES).map(([k,t]) => `${k}=${t.name}, ${t.unit}, ${t.cost}, ${t.q}q${t.coast ? ', coast only' : ''}`).join('; ')}.
Levers: ${Object.entries(Sim.LEVERS).map(([k,l]) => `${k}=${l.name} ${l.min}..${l.max}`).join('; ')}.
Places: ${Sim.PLACES.map(p => p.name).join(', ')}.
State: ${brief()}
Reply with only JSON: {"say":"...","actions":[{"do":"build","type":"wind","place":"De Aar","n":3},{"do":"lever","name":"maint","value":7},{"do":"show","layer":"wind"}]}`;
  chat.push({role:'user',content:text}); chat = chat.slice(-9); if (chat[0].role!=='user') chat.shift();
  try { const r = await sample.json([{role:'user',content:rules},...chat],{cache:false}); const done = act(r.actions); chat.push({role:'assistant',content:String(r.say||'')}); draw(); say([String(r.say||''),...done].filter(Boolean).join('\n')); }
  catch (e) { chat.pop(); say(WHY[e.code]||'That did not go through. Try again.'); } busy = false;
}
function hear(text) {
  if (!text.trim() || busy) return; const r = read(text); if (!r) return claudeSays(text);
  if (r.undo) return back(); if (r.home) { window.Board?.home(); return say(''); } if (r.go) return advance(r.go); if (r.layer) { setLayer(r.layer); return say(''); } if (r.tell) return say(r.tell); if (r.cut) return dropProject(r.cut); if (r.shift) return shiftProject(r.shift,r.to);
  const o = build(r.k,r.place,r.c); kind = r.k; n = r.c; choose(r.place,true); setTab('build'); say(r.note+told(o));
}
function back() { if (!undo.length) return say('Nothing to undo.'); s = JSON.parse(undo.pop()); save(); drawLayers(); draw(); window.Board?.view(layer,q()); say('Undone.'); }

// Fresh news through Claude's web search
const okItem = m => m && m.title && Array.isArray(m.options) && m.options.length>1;
function takeNews(items, date) {
  const clean = items.filter(okItem).slice(0,6).map((m,i) => ({id:'r'+Date.now()+i, at:s.t, real:1, t:String(m.title).slice(0,110), x:String(m.summary||'').slice(0,340), u:/^https:\/\//.test(m.url) ? String(m.url) : '', s:String(m.source||'Source').slice(0,40), o:m.options.slice(0,3).map(o => ({l:String(o.label||'Choose this').slice(0,90), fx:Object.fromEntries(Object.entries(o.effects||{}).filter(([k,v]) => Sim.FX[k] && isFinite(v)).map(([k,v]) => [k,Sim.clamp(+v,...Sim.FX[k])]))}))}));
  if (!clean.length) return 0; s.news = clean.concat(s.news.filter(n => n.game && n.pick==null)); s.newsDate = date; save(); draw(); return clean.length;
}
async function freshNews() {
  const b = $('fresh'), today = new Date().toLocaleDateString('en-ZA',{day:'numeric',month:'long',year:'numeric'}); b.disabled = true; b.textContent = 'Reading the news…';
  try {
    const r = await sample.json(`Today is ${today}. Search the web for today's most important South African news on the economy, energy, water and weather, jobs, housing, transport and trade. Pick 5 real stories from the last few days, each from a reputable outlet. For each, write options a national leader could take in a simulation game. Be neutral, name no party as good or bad, and state only what the source reports. Skip crime and deaths of individuals.
Reply with only a JSON array: [{"title":"short plain headline","summary":"two short factual sentences in your own words","url":"https://...","source":"outlet","options":[{"label":"an action","effects":{"money":-4,"mood":2}},...]}]. Give exactly 3 options, the last one meaning do nothing much. effects may use: ${Object.entries(Sim.FX).map(([k,v]) => k+' '+v.join(' to ')).join(', ')}. money is R billion once, exports and imports R billion a quarter, jobs thousands, others points. Keep effects modest.`, {webSearch:true, cache:false});
    say(takeNews(Array.isArray(r) ? r : r.items||[], today) ? 'Your desk now has the latest news.' : 'I found no usable stories. Your current desk stays as it is.');
  } catch (e) { say(e.code==='not_granted' ? 'You chose not to let this page use Claude, so the news stays as it is.' : WHY[e.code]||'The news did not come through. Try again.'); }
  b.disabled = false; b.textContent = "Get today's news";
}

// Instructions sent from the chat with Claude, each applied once
function orders(snap) { let did = []; for (const d of snap.docs.slice().sort((a,b) => (a.data().at||0)-(b.data().at||0))) { if (s.applied.includes(d.id)) continue; s.applied.push(d.id); did.push(...act(d.data().actions)); } if (did.length) { save(); draw(); say('From your chat with Claude:\n'+did.join('\n')); } }

// Controls
$('tabs').innerHTML = TABS.map(([k,l]) => `<button type="button" role="tab" id="t-${k}" aria-controls="${k}" aria-selected="${k===tab}">${l}</button>`).join('');
$('tabs').addEventListener('click', e => { const b = e.target.closest('[role=tab]'); if (b) setTab(b.id.slice(2)); });
$('layers').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.q) { season = +b.dataset.q; setLayer(layer); } else setLayer(b.dataset.v); });
$('items').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const m = s.news[+b.dataset.n], o = m.o[+b.dataset.o]; if ((o.fx.money||0)<0 && -o.fx.money>s.money) return say(`That costs ${R(-o.fx.money)} and you have ${R(s.money,1)}.`); change(() => { m.pick = +b.dataset.o; Sim.effect(s,o.fx); }); });
$('types').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; kind = b.dataset.k; if (spot && Sim.TYPES[kind].coast && !spot.coast) choose(null); drawBuild(Sim.totals(s)); $('site').scrollIntoView({block:'nearest'}); });
$('site').addEventListener('click', e => { if (e.target.id==='best') { choose(best(kind),true); draw(); } if (e.target.id==='place') { say(told(build(kind,spot,n))); draw(); } });
$('site').addEventListener('change', e => { if (e.target.id==='town') choose(Sim.place(e.target.value)||null,true); if (e.target.id==='many') n = Sim.clamp(Math.round(+e.target.value)||1,1,50); draw(); });
$('mine').addEventListener('click', e => { const x = e.target.closest('button'); if (!x) return; const b = projectAt(+x.dataset.id); if (!b) return; if (x.dataset.e==='gone') return dropProject(b); moving = moving===b.id ? null : b.id; draw(); say(moving ? `Tap the map where the ${Sim.TYPES[b.k].name.toLowerCase()} should go.` : ''); });
$('areap').addEventListener('change', e => { area = e.target.value; draw(); });
$('areab').addEventListener('change', e => { if (e.target.id==='htype') { homeType = +e.target.value; draw(); } });
$('areab').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.l) return setLayer(b.dataset.l); if (b.dataset.p) { area = b.dataset.p; draw(); } });
$('nav').addEventListener('click', e => { const m = e.target.dataset.m, B = window.Board; if (!m || !B) return; m==='in' ? B.zoom(.6) : m==='out' ? B.zoom(1.6) : m==='tilt' ? B.tilt() : m==='home' ? B.home() : 0; if (m==='turn') { const on = e.target.getAttribute('aria-pressed')!=='true'; e.target.setAttribute('aria-pressed',on); B.turn(on); say(on ? 'Turn is on: drag with the left button to spin and tilt the map. Press Turn again to go back to moving it.' : 'Drag with the left button to move the map. The right button still turns and tilts it.'); } });
$('levers').addEventListener('input', e => { $('o-'+e.target.dataset.l).textContent = lev(e.target.dataset.l,+e.target.value); });
$('levers').addEventListener('change', e => change(() => { s.lev[e.target.dataset.l] = +e.target.value; }));
$('next').addEventListener('click', () => advance(1)); $('year').addEventListener('click', () => advance(4)); $('undo').addEventListener('click', back); $('fresh').addEventListener('click', freshNews);
$('talk').addEventListener('submit', e => { e.preventDefault(); const t = $('ask').value; $('ask').value = ''; hear(t); }); $('said').firstElementChild.addEventListener('click', () => say(''));
$('copy').addEventListener('click', () => { const t = 'Implementation plan for South Africa\n'+Sim.qName(s.t)+'\n\nGoals\n'+goals().map(g => `- ${g[0]}: now ${g[1]}`).join('\n')+'\n\n'+planData().map(([h,l]) => h+'\n'+l.map(x => '- '+x).join('\n')).join('\n\n')+'\n\nFigures are game estimates.'; navigator.clipboard.writeText(t).then(() => { $('copy').textContent = 'Copied'; setTimeout(() => $('copy').textContent = 'Copy the plan',1600); }).catch(() => say('Copying is blocked here. Select the text instead.')); });
$('reset').addEventListener('click', () => { change(() => { const old = s.applied; s = start(); s.applied = old; }); choose(null); setLayer('land'); setTab('news'); say('A fresh start in January 2027. Undo brings your old game back.'); });
$('mic').addEventListener('click', () => { if ($('mic').getAttribute('aria-pressed')==='true') return void dict.stop(); dict.start().catch(e => { if (e.code==='not_granted') $('mic').hidden = true; }); });

function boot(hot) {
  let g = hot && hot.json ? load(hot) : null; if (!g) try { g = load(localStorage.getItem(KEY)); } catch {}
  s = g || start(); drawLayers(); setTab(tab); if (window.Board) window.UI.mapReady();
  setTimeout(() => { if ($('nomap')) $('nomap').textContent = 'The 3D map could not load here. You can still build by choosing towns.'; }, 15000);
}
window.claude?.hot?.snapshot(() => ({at:savedAt, json:JSON.stringify(s)}));
if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data);
if (window.claude?.use) {
  window.claude.use('sample').then(async x => { sample = x; if (!x) return; const l = await x.limits().catch(() => null); $('fresh').hidden = !l?.webSearch; }).catch(() => {});
  window.claude.use('dictation').then(d => { if (!d) return; dict = d; $('mic').hidden = false; let live = ''; d.onPartial(({text}) => $('ask').value = live+text); d.onFinal(({text}) => { live += text+' '; $('ask').value = live; }); d.onState(({state}) => { const on = state==='listening'; $('mic').setAttribute('aria-pressed',on); $('mic').textContent = on ? 'Stop' : 'Speak'; if (state==='idle') { const t = $('ask').value; live = ''; if (t.trim()) { $('ask').value = ''; hear(t); } } }); }).catch(() => {});
  window.claude.use('db').then(async d => { if (!d) return;
    const snap = await d.doc('game/main').get(); db = d; if (snap.exists && snap.data().at>savedAt) { const g = load(snap.data()); if (g) { s = g; draw(); window.Board?.view(layer,q()); } }
    d.doc('news/latest').onSnapshot(x => { if (x.exists && x.data().id && !s.applied.includes(x.data().id)) { s.applied.push(x.data().id); takeNews(x.data().items||[], x.data().date||''); } }, () => {});
    d.collection('orders').onSnapshot(orders, () => {});
  }).catch(() => {});
}
}

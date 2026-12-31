// The country model. Plain rules, one quarter per step, all money in R billion at 2026 prices.
// Opening figures marked [s] come from a published source listed on the page; the rest are game estimates.
const Sim = (() => {
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  // pop m[s], jobs m, unemployment %[s], homes short m, dams % full, water lost %, spare grid MW, share of GDP %
  const PROV = {
    'Gauteng':       {pop:16.3, jobs:5.05, un:35.7, homes:.85, dam:95,   nrw:40,   grid:2000, gdp:32.5, coast:0, good:'finance, factories'},
    'KwaZulu-Natal': {pop:12.3, jobs:2.65, un:33.3, homes:.42, dam:88,   nrw:60,   grid:1500, gdp:15.5, coast:1, good:'ports, sugar, factories'},
    'Western Cape':  {pop:7.7,  jobs:2.80, un:19.4, homes:.42, dam:66,   nrw:28.5, grid:300,  gdp:14.2, coast:1, good:'fruit, wine, tourism', winter:1},
    'Eastern Cape':  {pop:7.0,  jobs:1.40, un:44.3, homes:.27, dam:93.1, nrw:50,   grid:300,  gdp:7.6,  coast:1, good:'cars, wind, citrus'},
    'Limpopo':       {pop:6.4,  jobs:1.52, un:30.2, homes:.13, dam:91,   nrw:52,   grid:1200, gdp:8.3,  coast:0, good:'platinum, coal, fruit'},
    'Mpumalanga':    {pop:5.2,  jobs:1.27, un:37.8, homes:.16, dam:99.3, nrw:60,   grid:2000, gdp:7.7,  coast:0, good:'coal, power stations'},
    'North West':    {pop:4.2,  jobs:.97,  un:38.1, homes:.17, dam:91,   nrw:52,   grid:1000, gdp:6.2,  coast:0, good:'platinum, maize'},
    'Free State':    {pop:3.1,  jobs:.80,  un:39.1, homes:.12, dam:95,   nrw:50,   grid:900,  gdp:5.2,  coast:0, good:'maize, gold'},
    'Northern Cape': {pop:1.4,  jobs:.34,  un:30.0, homes:.06, dam:92,   nrw:50,   grid:200,  gdp:2.7,  coast:1, good:'sun, iron ore, manganese'}
  };
  // name, lon, lat, province, wind m/s at 100 m (about), sun: solar yield factor (about), coast
  const PLACES = [
    ['Johannesburg',28.05,-26.2,'Gauteng',6.1,.26],['Pretoria',28.19,-25.75,'Gauteng',5.4,.26],['Vereeniging',27.93,-26.67,'Gauteng',6.4,.26],
    ['Durban',31.02,-29.86,'KwaZulu-Natal',6.1,.21,1],['Richards Bay',32.04,-28.78,'KwaZulu-Natal',6.4,.21,1],['Newcastle',29.93,-27.76,'KwaZulu-Natal',6.8,.24],['Pietermaritzburg',30.38,-29.6,'KwaZulu-Natal',5.2,.22],['Kokstad',29.42,-30.55,'KwaZulu-Natal',6.6,.24],
    ['Cape Town',18.42,-33.93,'Western Cape',7.4,.25,1],['Saldanha',17.94,-33.0,'Western Cape',7.6,.26,1],['Caledon',19.43,-34.23,'Western Cape',8.0,.24],['Laingsburg',20.86,-33.2,'Western Cape',8.2,.28],['Beaufort West',22.58,-32.35,'Western Cape',7.7,.29],['George',22.45,-33.96,'Western Cape',6.0,.22,1],['Vredendal',18.5,-31.67,'Western Cape',6.9,.28],
    ['Gqeberha',25.6,-33.96,'Eastern Cape',7.7,.23,1],['Jeffreys Bay',24.91,-34.05,'Eastern Cape',8.1,.23,1],['East London',27.91,-33.02,'Eastern Cape',7.1,.22,1],['Mthatha',28.78,-31.59,'Eastern Cape',6.6,.23],['Cookhouse',25.81,-32.74,'Eastern Cape',8.0,.26],['Komani',26.88,-31.9,'Eastern Cape',7.4,.26],['Makhanda',26.53,-33.31,'Eastern Cape',7.7,.24],['Middelburg EC',25.0,-31.49,'Eastern Cape',7.9,.28],
    ['Polokwane',29.45,-23.9,'Limpopo',6.4,.26],['Musina',30.04,-22.35,'Limpopo',5.8,.26],['Lephalale',27.7,-23.67,'Limpopo',5.5,.27],['Tzaneen',30.16,-23.83,'Limpopo',4.6,.23],
    ['Mbombela',30.97,-25.47,'Mpumalanga',4.6,.23],['Emalahleni',29.23,-25.87,'Mpumalanga',6.4,.25],['Ermelo',29.98,-26.53,'Mpumalanga',7.1,.25],['Secunda',29.17,-26.52,'Mpumalanga',6.8,.25],
    ['Rustenburg',27.24,-25.67,'North West',5.3,.27],['Mahikeng',25.64,-25.86,'North West',6.6,.28],['Klerksdorp',26.67,-26.85,'North West',6.6,.27],['Vryburg',24.73,-26.96,'North West',7.0,.29],
    ['Bloemfontein',26.21,-29.12,'Free State',6.8,.28],['Welkom',26.73,-27.98,'Free State',6.7,.27],['Harrismith',29.13,-28.27,'Free State',7.3,.25],['Bethlehem',28.31,-28.23,'Free State',6.8,.25],
    ['Kimberley',24.76,-28.74,'Northern Cape',6.7,.29],['Upington',21.26,-28.45,'Northern Cape',6.7,.31],['De Aar',24.01,-30.65,'Northern Cape',7.9,.29],['Noupoort',24.95,-31.19,'Northern Cape',8.3,.28],['Springbok',17.88,-29.66,'Northern Cape',7.0,.30],['Loeriesfontein',19.44,-30.95,'Northern Cape',7.9,.30],['Sutherland',20.66,-32.4,'Northern Cape',8.4,.29]
  ].map(a => ({name:a[0], lon:a[1], lat:a[2], prov:a[3], wind:a[4], sun:a[5], coast:!!a[6]}));
  const place = n => PLACES.find(p => p.name === n);
  // The main transmission spine, drawn by eye from towns it passes. A schematic, not a survey.
  const GRID = [
    [[29.2,-26.3],[28.1,-26.3],[26.7,-28],[26.2,-29.1],[24.8,-30.6],[22.6,-32.3],[19.6,-33.5],[18.6,-33.8]],
    [[24.8,-30.6],[25.2,-32],[25.6,-33.8]], [[25.6,-33.8],[27.9,-32.9]], [[29.2,-26.3],[29.9,-27.7],[30.9,-29.7],[32,-28.8],[29.9,-27.7]],
    [[28.1,-26.3],[27.7,-23.7]], [[28.1,-26.3],[29.4,-23.9]], [[29.2,-26.3],[31,-25.5]], [[26.2,-29.1],[24.8,-28.7],[21.3,-28.4]], [[28.1,-26.3],[25.6,-25.9]], [[18.6,-33.8],[18.4,-31.7]]
  ];
  // Some of the big things already standing. Positions are approximate. kind, name, lon, lat
  const EXISTING = [
    ['coal','Kusile power station',28.92,-25.92],['coal','Kendal power station',28.97,-26.09],['coal','Duvha power station',29.34,-25.96],['coal','Tutuka power station',29.35,-26.78],['coal','Majuba power station',29.77,-27.1],['coal','Medupi power station',27.56,-23.71],
    ['nuclear','Koeberg nuclear station',18.43,-33.68],
    ['port','Port of Durban',31.03,-29.88],['port','Port of Richards Bay',32.05,-28.8],['port','Port of Ngqura',25.69,-33.8],['port','Port of Cape Town',18.44,-33.91],['port','Port of Saldanha',17.97,-33.03],
    ['wind','Cookhouse wind farms',25.9,-32.85],['wind','Jeffreys Bay wind farm',24.8,-33.97],['wind','Noupoort wind farm',24.98,-31.2],['wind','Loeriesfontein wind farms',19.58,-30.45],['wind','Karoo wind farms near Sutherland',20.5,-32.85],
    ['hydro','Gariep Dam, 360 MW',25.5,-30.62],['hydro','Vanderkloof Dam, 240 MW',24.73,-29.99],['hydro','Ingula pumped storage, 1,332 MW',29.58,-28.28],['hydro','Drakensberg pumped storage, 1,000 MW',29.08,-28.57],['dam','Vaal Dam',28.12,-26.88],
    ['plant','Secunda fuel plant',29.18,-26.55],['plant','Sasolburg chemicals',27.85,-26.83],
    ['mine','Sishen iron ore mine',23.0,-27.75],['mine','Mogalakwena platinum mine',28.93,-23.98],['mine','Rustenburg platinum mines',27.35,-25.68],['mine','Venetia diamond mine',29.33,-22.43],['mine','Welkom gold mines',26.8,-28.05],['mine','Phalaborwa copper mine',31.13,-23.99],['mine','Hotazel manganese mines',22.93,-27.2],
    ['airport','OR Tambo International Airport',28.24,-26.13],['airport','Cape Town International Airport',18.6,-33.97],['airport','King Shaka International Airport',31.12,-29.61],
    ['solar','Upington solar plants',21.35,-28.55],['solar','De Aar solar plants',24.0,-30.6],['solar','Kathu solar plants',23.0,-27.62]
  ];
  // Main ranges: name, lon, lat, highest point in metres (about), shown from far away?
  const MOUNTAINS = [['Drakensberg',29.35,-29.1,3450,1],['Table Mountain',18.41,-33.96,1085,1],['Cederberg',19.15,-32.45,2027,1],['Swartberg',22.3,-33.36,2325,1],['Soutpansberg',29.6,-22.98,1748,1],['Magaliesberg',27.5,-25.85,1852,0],['Waterberg',28.0,-24.4,2088,0],['Sneeuberg',24.7,-31.8,2504,0],['Amathole',27.0,-32.6,1954,0],['Mariepskop',30.87,-24.55,1945,0],['Hex River Mountains',19.65,-33.38,2249,0]];
  const W = typeof WATER !== 'undefined' ? WATER : typeof require !== 'undefined' ? require('./rivers.js') : {rivers:[]};
  const river = (lon, lat) => { // nearest river: how far, which one, and the point on it
    let b = {km:1e9}; for (const [name, rank, l] of W.rivers) for (let i = 1; i < l.length; i++) { const ax = l[i-1][0]*96, ay = l[i-1][1]*111, dx = l[i][0]*96-ax, dy = l[i][1]*111-ay, t = clamp(((lon*96-ax)*dx+(lat*111-ay)*dy)/(dx*dx+dy*dy||1),0,1), km = Math.hypot(lon*96-ax-t*dx, lat*111-ay-t*dy); if (km < b.km) b = {km, name, rank, lon:(ax+t*dx)/96, lat:(ay+t*dy)/111}; }
    return b; };
  const gridKm = (lon, lat) => {
    let best = 1e9; const kx = 96, ky = 111;
    for (const l of GRID) for (let i = 1; i < l.length; i++) {
      const ax = l[i-1][0]*kx, ay = l[i-1][1]*ky, bx = l[i][0]*kx, by = l[i][1]*ky, px = lon*kx, py = lat*ky;
      const dx = bx-ax, dy = by-ay, t = clamp(((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy), 0, 1);
      best = Math.min(best, Math.hypot(px-ax-t*dx, py-ay-t*dy));
    }
    return best;
  };
  // cost = public money; priv = private money; q = quarters to build; bj/pj = thousand jobs while building / after
  const TYPES = {
    wind:    {name:'Wind farm', unit:'100 MW, about 20 turbines', group:'Power', cost:.5, priv:2.1, q:6, team:1, bj:.6, pj:.06, gw:.1, words:['wind farm','wind turbine','turbine','wind']},
    solar:   {name:'Solar farm', unit:'100 MW', group:'Power', cost:.35, priv:1.15, q:4, team:1, bj:.7, pj:.04, gw:.1, words:['solar farm','solar','sun farm','panels']},
    battery: {name:'Battery station', unit:'200 MW for 4 hours', group:'Power', cost:1.6, priv:2.4, q:3, team:1, bj:.2, pj:.03, gw:.2, words:['battery','batteries','storage']},
    grid:    {name:'Power lines', unit:'opens 1,000 MW of grid', group:'Power', cost:12, priv:0, q:5, team:3, bj:5, pj:.2, words:['power line','transmission','grid','powerline','pylon']},
    gas:     {name:'Gas power station', unit:'1,000 MW, burns imported gas', group:'Power', cost:4, priv:14, q:8, team:3, bj:3, pj:.3, gw:1, words:['gas plant','gas power','gas station','gas']},
    hydro:   {name:'Hydropower dam', unit:'100 MW and extra water storage, on a river', group:'Power', cost:6, priv:4, q:12, team:4, bj:5, pj:.15, river:1, words:['hydro','hydropower','hydro dam','hydropower dam','hydroelectric','hydroelectric dam']},
    leaks:   {name:'Pipe repairs', unit:'cuts water lost in the province by 4 points', group:'Water', cost:3, priv:0, q:3, team:2, bj:3, pj:.5, words:['leak','pipe','fix the pipes','water loss']},
    dam:     {name:'Dam scheme', unit:'adds storage for the province', group:'Water', cost:10, priv:0, q:9, team:3, bj:4, pj:.2, words:['dam','reservoir']},
    desal:   {name:'Desalination plant', unit:'drinking water from the sea', group:'Water', cost:8, priv:2, q:5, team:2, bj:1.5, pj:.2, coast:1, words:['desalination','desal','sea water','seawater']},
    homes:   {name:'New homes', unit:'10,000 homes', group:'Homes', cost:2.8, priv:0, q:3, team:1, bj:11, pj:.2, words:['house','houses','housing','homes','home']},
    stands:  {name:'Serviced stands', unit:'25,000 stands with water, sewer and power', group:'Homes', cost:2.5, priv:0, q:3, team:1, bj:6, pj:.1, words:['stands','serviced','settlement','upgrade informal']},
    factory: {name:'Factory zone', unit:'space, power and roads for new factories', group:'Work', cost:6, priv:5, q:4, team:2, bj:4, pj:14, words:['factory','factories','industrial','manufacturing','economic zone']},
    college: {name:'Skills college', unit:'trains 8,000 a year, adds building teams', group:'Work', cost:1.5, priv:0, q:4, team:1, bj:1, pj:1.2, words:['college','skills','training','tvet','school']},
    farm:    {name:'Farm and irrigation scheme', unit:'food and fruit for export, uses water', group:'Work', cost:2, priv:1, q:3, team:1, bj:1.5, pj:9, words:['farm scheme','irrigation','farms','farm','agriculture','citrus','fruit']},
    rail:    {name:'Freight rail line', unit:'moves ore, coal, fruit and cars off the road', group:'Transport', cost:14, priv:6, q:6, team:4, bj:6, pj:2, words:['freight','rail line','railway','rail','cargo train']},
    port:    {name:'Port upgrade', unit:'faster loading for exports', group:'Transport', cost:9, priv:6, q:5, team:3, bj:3, pj:2, coast:1, words:['port','harbour','harbor']},
    commuter:{name:'Commuter rail and buses', unit:'cheaper, faster trips to work', group:'Transport', cost:8, priv:0, q:5, team:3, bj:4, pj:3, words:['commuter','bus','buses','metrorail','train','taxi']}
  };
  const LEVERS = {
    maint:  {name:'Power-station maintenance', min:0, max:12, step:1, def:5, say:'About R5bn a quarter holds the coal fleet steady. More lifts it.'},
    water:  {name:'Water-pipe upkeep', min:0, max:8, step:1, def:2, say:'R2bn slows the losses. R4bn or more starts to reverse them.'},
    works:  {name:'Public jobs programme', min:0, max:20, step:1, def:4, say:'Each R1bn a quarter pays for about 45,000 part-time jobs, for as long as you fund it.'},
    borrow: {name:'Extra borrowing', min:0, max:60, step:5, def:0, say:'More to spend now, more debt and less to spend later.'},
    duty:   {name:'Import duty change', min:-4, max:10, step:1, def:0, pct:1, say:'Higher duty raises money and protects factories, but lifts prices and invites retaliation.'}
  };
  const cfWind = v => clamp(.36*Math.pow(v/7.8, 1.7), .1, .46);

  const fresh = () => ({
    v:1, t:0, money:83, build:[], done:[], spent:[83,83], lev:Object.fromEntries(Object.entries(LEVERS).map(([k,l]) => [k,l.def])),
    prov:JSON.parse(JSON.stringify(PROV)), gdp:1, infl:5.4, debt:77.3, eaf:67.9, coal:39, wind:4, solar:4.5, roof:7, batt:.7, gas:0,
    dem:1, mood:48, moodMod:0, growthMod:0, growth:1.4, exMod:0, imMod:0, workJobs:.18, nino:1, stage:0, crews:100,
    news:[], hist:[], log:[], applied:[], seed:20261231, over:false
  });
  const qName = t => ['Jan to Mar','Apr to Jun','Jul to Sep','Oct to Dec'][t%4]+' '+(2027+Math.floor(t/4));
  const rnd = s => { s.seed = (s.seed*1103515245+12345)%2147483648; return s.seed/2147483648; };
  const count = (s, k) => s.done.reduce((n,b) => n+(b.k===k ? b.n : 0), 0);
  const fade = (n, h) => h*(1-Math.exp(-n/h)); // returns shrink as you repeat the same project

  function power(s, q = s.t%4) {
    const peak = [28.5,32,33,28.5][q]*s.dem;
    const firm = s.coal*s.eaf/100 + 1.6 + 3 + 3.2 + s.gas*.92 + s.batt*.8 + (s.hydro||0)*.7 + s.wind*.22 + s.solar*.05;
    return {peak, firm, margin:firm-peak};
  }
  function trade(s) {
    const f = k => count(s,k), stage = s.stage;
    const ex = {
      metals: {n:'Platinum and gold', v:106}, cars:{n:'Cars and trucks', v:70}, ores:{n:'Iron, chrome and other ores', v:57},
      coal:{n:'Coal', v:28}, fruit:{n:'Fruit and nuts', v:30}, other:{n:'Everything else', v:294}};
    ex.ores.v += fade(f('rail'),8)*3 + fade(f('port'),6)*1.2; ex.coal.v += fade(f('rail'),8)*1.6;
    ex.cars.v += fade(f('factory'),40)*.45 + fade(f('port'),6)*1; ex.fruit.v += fade(f('farm'),30)*.5 + fade(f('port'),6)*1;
    ex.other.v += fade(f('factory'),40)*.5 + fade(f('rail'),8)*1.2 + fade(f('port'),6)*1.3 + s.exMod;
    const drag = 1 - stage*.018 - Math.max(0,s.lev.duty)*.006;
    for (const k in ex) ex[k].v *= drag;
    const g = Math.pow(s.gdp,1.1), d = 1 - s.lev.duty*.012;
    const im = {fuel:{n:'Fuel and crude oil', v:87*g + s.gas*3 - fade(f('rail'),8)*1 - fade(f('commuter'),12)*.6 + stage*3},
      cars:{n:'Cars', v:26*g*d}, tech:{n:'Phones and computers', v:30*g*d}, other:{n:'Everything else', v:407*g*d + s.imMod}};
    const sum = o => Object.values(o).reduce((a,b) => a+b.v, 0);
    return {ex, im, exports:sum(ex), imports:sum(im), balance:sum(ex)-sum(im)};
  }
  function totals(s) {
    let jobs=0, lf=0, homes=0, dam=0, pop=0;
    for (const k in s.prov) { const p = s.prov[k]; jobs+=p.jobs; lf+=p.jobs/(1-p.un/100); homes+=p.homes; dam+=p.dam*p.pop; pop+=p.pop; }
    const bj = s.build.reduce((a,b) => a+TYPES[b.k].bj*b.n, 0)/1000;
    const used = s.build.reduce((a,b) => a+TYPES[b.k].team*b.n, 0);
    const all = jobs + bj + s.lev.works*.045 - .14;
    return {jobs:all, lf, un:(1-all/lf)*100, homes, dam:dam/pop, pop, buildJobs:bj, crewsFree:s.crews-used};
  }
  const gridUsed = (s, prov) => s.build.concat(s.done).reduce((a,b) => a+(b.prov===prov && (b.k==='wind'||b.k==='solar') ? b.n*100 : 0), 0);
  const gridFree = (s, prov) => s.prov[prov].grid - gridUsed(s, prov);

  // What one order would cost and do, and why it might be refused.
  function quote(s, k, pl, n = 1) {
    const T = TYPES[k], km = gridKm(pl.lon, pl.lat), tt = totals(s); n = clamp(Math.round(n)||1, 1, 50);
    const link = (k==='wind'||k==='solar'||k==='gas'||k==='hydro') ? km*.012 : 0;
    const r = {k, n, pl, cost:T.cost*n+link, priv:T.priv*n, q:T.q, km, jobs:T.bj*n, after:T.pj*n, team:T.team*n, why:''};
    if (k==='wind' || k==='solar') {
      r.cf = k==='wind' ? cfWind(pl.wind) : pl.sun; r.gwh = r.cf*876*n; r.houses = r.gwh/3.6*1000; r.free = gridFree(s, pl.prov);
      if (r.free < n*100) r.why = `${pl.prov} has room for only ${Math.max(0,Math.floor(r.free/100))*100} MW more on the grid. Build power lines there first.`;
    }
    if (T.river) { const v = river(pl.lon,pl.lat); r.river = v; r.cf = clamp(.24+(9-v.rank)*.03+(pl.lon-24)*.015,.2,.5); r.gwh = r.cf*876*n; r.houses = r.gwh/3.6*1000; if (v.km>25) r.why = `${T.name} has to be on a river. Tap one of the blue rivers.`; }
    if (T.coast && !pl.coast) r.why = `${T.name} has to be on the coast.`;
    if (!r.why && r.team > tt.crewsFree) r.why = `Not enough building teams: this needs ${r.team} and ${tt.crewsFree} are free. Wait for projects to finish, or build skills colleges.`;
    if (!r.why && r.cost > s.money+.001) r.why = `That costs R${r.cost.toFixed(1)}bn and you have R${s.money.toFixed(1)}bn.`;
    return r;
  }
  function order(s, k, pl, n) {
    const r = quote(s, k, pl, n); if (r.why) return r;
    s.money -= r.cost; s.spent[s.spent.length-1] += r.cost;
    s.bid = (s.bid||0)+1; s.build.push({id:s.bid, k, n:r.n, place:pl.name, prov:pl.prov, lon:pl.lon, lat:pl.lat, left:r.q, q:r.q, cost:+r.cost.toFixed(2), at:s.t, cf:r.cf});
    return r;
  }
  function finish(s, b) {
    const T = TYPES[b.k], p = s.prov[b.prov], n = b.n;
    if (b.k==='wind') s.wind += .1*n; if (b.k==='solar') s.solar += .1*n; if (b.k==='battery') s.batt += .2*n; if (b.k==='gas') s.gas += n; if (b.k==='hydro') { s.hydro = (s.hydro||0)+.1*n; p.extra = (p.extra||0)+.8*n; }
    if (b.k==='grid') p.grid += 1000*n; if (b.k==='leaks') p.nrw = Math.max(15, p.nrw-4*n);
    if (b.k==='dam') p.extra = (p.extra||0)+1.6*n; if (b.k==='desal') p.extra = (p.extra||0)+1.4*n; if (b.k==='farm') p.extra = (p.extra||0)-.12*n;
    if (b.k==='homes') p.homes = Math.max(0, p.homes-.01*n); if (b.k==='stands') p.homes = Math.max(0, p.homes-.0125*n);
    if (b.k==='college') { s.crews += 2*n; s.growthMod += .02/(1+count(s,'college')/30)*n; } if (b.k==='factory') s.dem += .0014*n;
    if (b.k==='rail') s.growthMod += .06/(1+count(s,'rail')/4)*n; if (b.k==='port') s.growthMod += .05/(1+count(s,'port')/3)*n; if (b.k==='commuter') { s.growthMod += .03/(1+count(s,'commuter')/6)*n; s.moodMod += 1.5*n; }
    const crowd = b.k==='factory' ? 1/(1+count(s,'factory')/60) : b.k==='farm' ? 1/(1+count(s,'farm')/40) : 1;
    addJobs(p, T.pj*n*crowd/1000); s.done.push(b);
  }
  function addJobs(p, m) { const lf = p.jobs/(1-p.un/100); p.jobs = clamp(p.jobs+m, .05, lf*.97); p.un = (1-p.jobs/lf)*100; }

  // Editing the map: take a project away, or move one that is still being built
  function remove(s, b) {
    const T = TYPES[b.k], p = s.prov[b.prov]; let i = s.build.indexOf(b), back = 0;
    if (i>=0) { s.build.splice(i,1); back = b.at===s.t ? b.cost : b.cost*.5*b.left/b.q; s.money += back; if (b.at===s.t) s.spent[s.spent.length-1] = Math.max(0,s.spent[s.spent.length-1]-b.cost); return {back, done:false}; }
    i = s.done.indexOf(b); if (i<0) return null; s.done.splice(i,1); const n = b.n;
    if (b.k==='wind') s.wind -= .1*n; if (b.k==='solar') s.solar -= .1*n; if (b.k==='battery') s.batt -= .2*n; if (b.k==='gas') s.gas -= n; if (b.k==='hydro') { s.hydro -= .1*n; p.extra -= .8*n; } if (b.k==='grid') p.grid -= 1000*n; if (b.k==='dam') p.extra -= 1.6*n; if (b.k==='desal') p.extra -= 1.4*n; if (b.k==='farm') p.extra += .12*n; if (b.k==='college') s.crews -= 2*n; if (b.k==='homes') p.homes += .01*n; if (b.k==='stands') p.homes += .0125*n;
    addJobs(p, -T.pj*n/1000); return {back:0, done:true};
  }
  function move(s, b, pl) {
    const T = TYPES[b.k]; if (!s.build.includes(b)) return 'It is already finished, so it cannot move. Remove it and build a new one instead.';
    if (T.coast && !pl.coast) return `${T.name} has to be on the coast.`; if (T.river && river(pl.lon,pl.lat).km>25) return `${T.name} has to be on a river.`;
    if ((b.k==='wind'||b.k==='solar') && gridFree(s,pl.prov)+(pl.prov===b.prov ? b.n*100 : 0) < b.n*100) return `${pl.prov} does not have enough room on the grid.`;
    const fee = b.at===s.t ? 0 : b.cost*.1; if (fee>s.money) return `Moving it costs R${fee.toFixed(1)}bn and you have R${s.money.toFixed(1)}bn.`;
    s.money -= fee; Object.assign(b, {place:pl.name, prov:pl.prov, lon:pl.lon, lat:pl.lat, cf:b.k==='wind' ? cfWind(pl.wind) : b.k==='solar' ? pl.sun : b.cf}); return {fee};
  }
  const FX = {money:[-20,20], exports:[-15,15], imports:[-15,15], jobs:[-60,60], mood:[-10,10], inflation:[-1.5,1.5], growth:[-.5,.5], dams:[-15,15], power:[-4,4], homes:[-20,20]};
  function effect(s, fx = {}) {
    const g = k => clamp(+fx[k]||0, ...FX[k]);
    s.money += g('money'); s.exMod += g('exports'); s.imMod += g('imports'); s.moodMod += g('mood'); s.infl += g('inflation'); s.growthMod += g('growth'); s.eaf = clamp(s.eaf+g('power'), 35, 76);
    const tj = Object.values(s.prov).reduce((a,p) => a+p.jobs, 0);
    for (const p of Object.values(s.prov)) { addJobs(p, g('jobs')/1000*p.jobs/tj); p.dam = clamp(p.dam+g('dams'), 5, 100); p.homes = Math.max(0, p.homes-g('homes')/1000/9); }
  }
  const DECK = [
    {t:'Floods hit KwaZulu-Natal', x:'Roads, homes and the port line are damaged.', o:[['Rebuild fast',{money:-9,mood:3}],['Patch and move on',{exports:-2,mood:-4,homes:-8}]]},
    {t:'Two coal units fail in one week', x:'The fleet loses output just as demand rises.', o:[['Pay for emergency repairs',{money:-5}],['Run them hard and hope',{power:-2.5}]]},
    {t:'Platinum price jumps', x:'Mines earn more than planned and tax receipts follow.', o:[['Bank the windfall',{money:12}],['Put it into mine jobs',{jobs:18,money:3}]]},
    {t:'Storms close the Cape Town port', x:'Fruit is rotting in the queue at the peak of the season.', o:[['Pay for extra cranes and shifts',{money:-3,mood:1}],['Let growers absorb it',{exports:-1.5,mood:-2}]]},
    {t:'Wage strike at the mines', x:'Three weeks without output so far.', o:[['Step in and settle',{money:-4,mood:2}],['Leave it to the companies',{jobs:-12,exports:-2}]]},
    {t:'A car maker weighs a new plant', x:'It wants steady power and a quick permit.', o:[['Offer land and a tax break',{money:-6,jobs:16,exports:3}],['Decline',{mood:-1}]]},
    {t:'Service protests in the metros', x:'People are tired of dry taps and blocked drains.', o:[['Send repair crews now',{money:-4,mood:5}],['Promise a plan',{mood:-4}]]},
    {t:'Oil price spike', x:'Fuel and food prices are climbing.', o:[['Cut the fuel levy for a while',{money:-8,inflation:-.4,mood:2}],['Hold the line',{inflation:.9,mood:-3}]]},
    {t:'Good rains across the interior', x:'Dams are filling and the maize crop looks strong.', o:[['Export the surplus',{exports:2,dams:6}],['Keep food prices down',{inflation:-.4,mood:3,dams:6}]]},
    {t:'Investors return', x:'A better credit outlook has lowered borrowing costs.', o:[['Take the savings',{money:10}],['Crowd in private projects',{growth:.12}]]}
  ];

  function step(s) {
    if (s.over) return [];
    const say = [], q = s.t%4, before = totals(s), pw = power(s);
    // Unanswered news resolves itself the slow way: the last option.
    const late = s.news.filter(n => n.pick == null); for (const n of late) { n.pick = n.o.length-1; effect(s, n.o[n.pick].fx); }
    if (late.length===1) say.push(`You made no decision on "${late[0].t}", so the last option happened: ${late[0].o[late[0].pick].l.toLowerCase()}.`); if (late.length>1) say.push(`${late.length} matters on your desk went undecided, so the last option happened for each.`);
    // Power
    const old = s.stage; s.stage = clamp(Math.ceil(-pw.margin), 0, 8);
    if (s.stage && !old) say.push(`Load shedding is back at stage ${s.stage}.`); if (!s.stage && old) say.push('Load shedding has ended.');
    const m = s.lev.maint; s.eaf = clamp(s.eaf - .35 + .07*Math.min(m,8) + .03*Math.max(0,m-8), 35, 76);
    const y = 2027+Math.floor(s.t/4); if (y>=2029) s.coal = Math.max(14, s.coal-(y<2031 ? .25 : .38));
    s.roof += .12; s.solar += .12; s.wind += .1; // private projects already under way
    // Projects
    const still = []; for (const b of s.build) { b.left--; if (b.left<=0) { finish(s,b); say.push(`Finished: ${b.n>1 ? b.n+' × ' : ''}${TYPES[b.k].name.toLowerCase()} ${/^(on|near) /.test(b.place) ? b.place : "at "+b.place}.`); } else still.push(b); } s.build = still;
    // Economy
    const avg = (s.spent[s.spent.length-1]+s.spent[s.spent.length-2])/2;
    const dry = Object.values(s.prov).filter(p => p.dam<30).length;
    s.growth = clamp(.55 + .85*Math.min(1.5, avg/83) + s.growthMod - .4*s.stage - .12*(s.infl-4.5) - .25*dry - .05*Math.max(0,s.lev.duty) - .03*Math.max(0,s.debt-80), -6, 5.5);
    s.gdp *= 1+s.growth/400; s.dem *= 1+s.growth*.35/400;
    s.infl = clamp(s.infl + (4.2-s.infl)*.12 + s.lev.duty*.03 + s.stage*.05 + (rnd(s)-.5)*.3, 1.5, 14);
    s.debt += 1 + s.lev.borrow/82 - s.debt*(s.growth+s.infl-1.2)/400;
    for (const p of Object.values(s.prov)) {
      const lf = p.jobs/(1-p.un/100), nlf = lf*1.0027; p.jobs = Math.min(nlf*.97, p.jobs*(1+s.growth*.7/400)); p.un = (1-p.jobs/nlf)*100;
      p.pop *= 1.003; p.homes += p.pop*.0004; // about 25,000 more households a quarter nationally need help
      const rain = p.winter ? [-13,3,17,-5][q] : [9,-3,-9,5][q] - (q===0||q===3 ? 11*s.nino : 0);
      p.dam = clamp(p.dam + rain + (rnd(s)-.5)*8 + (p.extra||0) - (p.nrw-45)*.06 - s.t*.03, 5, 100);
      p.nrw = clamp(p.nrw + .35 - .13*s.lev.water, 15, 75);
      if (p.dam<30) { p.pop *= .9995; }
    }
    s.nino = s.nino>.6 ? .4 : s.nino>.1 ? 0 : (rnd(s)<.05 ? .8 : 0); if (s.nino===.8) say.push('A new El Niño is forming. Expect weak summer rain.');
    // Mood
    const a = totals(s); s.moodMod *= .86;
    const target = 50 + (33.7-a.un)*2.2 - s.stage*8 - (s.infl-4.5)*2.5 - Math.max(0,55-a.dam)*.8 + (2.6-a.homes)*12 + s.moodMod*2 - dry*3;
    s.mood = clamp(s.mood+(target-s.mood)*.35, 1, 99);
    // Money for next quarter: the published R1 trillion over three years, about R83bn a quarter
    s.t++;
    const income = 83*s.gdp*(s.trim||1) + s.lev.borrow - s.lev.maint - s.lev.water - s.lev.works + (LEVERS.maint.def+LEVERS.water.def+LEVERS.works.def) + s.lev.duty*3.2 - Math.max(0,s.debt-77.3)*.7;
    s.money += income; s.spent.push(0); if (s.spent.length>4) s.spent.shift();
    // Elections
    if (s.t===9 || s.t===29) { if (s.mood>=45) { s.moodMod += 4; say.push(`You kept your mandate in the national election with ${Math.round(s.mood)}% behind you.`); s.trim = 1; } else { s.trim = .85; say.push(`The national election went badly at ${Math.round(s.mood)}% support. Your new partners have cut the building budget by 15%.`); } }
    // News: one new matter most quarters
    s.news = s.news.filter(n => n.pick == null || n.at === s.t-1);
    if (rnd(s)<.75) { const d = DECK[Math.floor(rnd(s)*DECK.length)]; if (!s.news.some(n => n.t===d.t)) s.news.unshift({id:'g'+s.t, at:s.t, game:1, t:d.t, x:d.x, o:d.o.map(o => ({l:o[0], fx:o[1]}))}); }
    snap(s); if (s.t>=52) { s.over = true; say.push('It is the end of 2039. Your results are in the plan.'); }
    if (before.un-a.un>.15) say.push(`Unemployment fell to ${a.un.toFixed(1)}%.`); else if (a.un-before.un>.15) say.push(`Unemployment rose to ${a.un.toFixed(1)}%.`);
    s.log.unshift({t:s.t, say}); s.log.length = Math.min(s.log.length, 14);
    return say;
  }
  function snap(s) { const a = totals(s), p = power(s), tr = trade(s); s.hist.push({t:s.t, un:+a.un.toFixed(2), margin:+p.margin.toFixed(2), homes:+a.homes.toFixed(3), dam:+a.dam.toFixed(1), bal:+tr.balance.toFixed(1), debt:+s.debt.toFixed(1), mood:+s.mood.toFixed(0), infl:+s.infl.toFixed(1)}); }
  return {PROV, PLACES, place, GRID, EXISTING, MOUNTAINS, gridKm, TYPES, LEVERS, FX, fresh, qName, power, trade, totals, gridFree, quote, order, remove, move, river, step, effect, snap, cfWind, clamp, count};
})();
if (typeof module !== 'undefined') module.exports = Sim;

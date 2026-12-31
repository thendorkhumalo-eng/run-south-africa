// The opening news desk: real stories as of 31 December 2026. Game effects are estimates.
const BRIEFING = {date:'31 December 2026', items:[
 {id:'agoa', t:'Duty-free access to the United States ends on 1 January', x:'Washington has removed South Africa from AGOA from 1 January 2027. About $1.7bn of exports used it in 2025, including vehicle parts, citrus and wine.', u:'https://allafrica.com/stories/202612310170.html', s:'allAfrica',
  o:[{l:'Pay to open new markets for fruit and cars', fx:{money:-5,exports:-1}},{l:'Keep negotiating with Washington', fx:{money:-1,exports:-2,mood:-1}},{l:'Let exporters adjust alone', fx:{exports:-4,jobs:-10,mood:-2}}]},
 {id:'nino', t:'A very strong El Niño is drying the summer', x:'US forecasters put the chance of a strong to very strong El Niño through March above 79%. The big metros already have water restrictions, and Cape Town’s dams were below 70% in early December.', u:'https://iol.co.za/ios/news/2026-12-30-water-crisis-warning-r300000-fines-higher-bills-and-strict-water-bans-hit-south-africas-biggest-metros/', s:'IOL',
  o:[{l:'Emergency leak teams in every metro', fx:{money:-6,dams:5,jobs:6,mood:2}},{l:'Drill boreholes and support farmers', fx:{money:-4,dams:2,exports:.5}},{l:'Rely on restrictions', fx:{dams:1,mood:-3}}]},
 {id:'cpi', t:'Prices are rising faster: inflation is at 5.4%', x:'November was the highest since February 2024, led by transport costs up 15.6%. Analysts expect another interest rate rise in January.', u:'https://www.careratings.com/uploads/insights/South_Africa_Economy_Update_-_December_2026.pdf', s:'CareEdge',
  o:[{l:'Cut the fuel levy for three months', fx:{money:-8,inflation:-.5,mood:3}},{l:'Help only the poorest households', fx:{money:-3,mood:2}},{l:'Leave it to the Reserve Bank', fx:{growth:-.03,mood:-1}}]},
 {id:'eskom', t:'More than 587 days without load shedding', x:'Eskom’s stations were available 67.9% of the time this financial year, a six-year high. An energy analyst warns homes will still see outages in 2027.', u:'https://www.sanews.gov.za/south-africa/eskom-continues-supply-improvement', s:'SAnews',
  o:[{l:'Use the calm to do deep maintenance', fx:{money:-5,power:3}},{l:'Fix local substations and transformers', fx:{money:-4,mood:3,jobs:4}},{l:'Save the money', fx:{power:-.5}}]},
 {id:'trade', t:'The trade surplus nearly vanished in November', x:'It fell to R3.4bn from R11.2bn in October as exports slipped to R193.4bn.', u:'https://www.riotimesonline.com/south-africa-trade-surplus-november-2026/', s:'The Rio Times',
  o:[{l:'Extra shifts and cranes at Durban and Cape Town', fx:{money:-4,exports:3}},{l:'Speed up export permits', fx:{money:-1,exports:1}},{l:'Wait for prices to recover', fx:{}}]}
]};
const SOURCES = [
 ['Population by province, 2026','Stats SA mid-year estimates','https://www.statssa.gov.za/publications/P0302/Presentation%20_Mid%20year%20estimates%202026.pdf'],
 ['Unemployment 33.7% and all provincial rates, July to September 2026','Stats SA survey, reported by 2oceansvibe','https://www.2oceansvibe.com/world/south-africa/sa-unemployment-provincial-jobseekers-november-2026/'],
 ['Housing backlog of about 2.6 million','Human Settlements budget speech, May 2026','https://www.gov.za/news/speeches/minister-thembi-simelane-human-settlements-dept-budget-vote-202627-27-may-2026'],
 ['Up to R1 trillion for infrastructure over three years, used here as R83bn a quarter','President’s New Year message, reported by GSM News','https://gsmglobalnews.com/article/d20261231-mail-sadigest2.html'],
 ['Debt at 77.3% of GDP in 2026/27','2026 Budget Speech','https://www.gov.za/2026BudgetSpeech'],
 ['Water lost or unbilled: 47.3% nationally, 60% in KwaZulu-Natal and Mpumalanga, 28.5% in the Western Cape','BusinessTech on the water department’s report','https://businesstech.co.za/news/govt/879880/r26-billion-a-year-down-the-drain-in-south-africa/'],
 ['34,000 MW of new wind and 25,000 MW of solar by 2039','Integrated Resource Plan 2025, via Pinsent Masons','https://www.pinsentmasons.com/out-law/analysis/south-africa-irp-2025-renewables-roadmap'],
 ['Export and import shares by product, 2025','Trade.mu country profile','https://trade.mu/en/portal/explore-new-markets/country-profiles/south-africa/trade-profile'],
 ['Province outlines','Natural Earth','https://www.naturalearthdata.com/']
];

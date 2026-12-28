/* Case File — relapse watch.
   Notices what changed (something surged, crept in, stopped, or drifted) and when a good stretch starts slipping,
   then puts the two together. Most changes are only remembered; a short list of higher-risk ones gets a heads-up,
   and a slide with a likely cause gets the strong alert. Every function takes the date it is judging, so past weeks can be read too.
   Loaded after review.js; shares its global scope. */

// ---------- what counts as what ----------
const W_NOT = /rice cakes?|(crab|fish|potato|corn|salmon|oat) ?cakes?|pancakes?|sugar[- ]free|unsweetened|no sugar added|sweet ?potato(es)?|(pot|shepherd'?s|cottage|meat|chicken) pies?|cocoa nibs?|(club|baking) soda|soda (water|bread|crackers?)|(lemon|lime|tomato|vegetable|celery) juice|ginger (ale )?root|diet (coke|cola|pepsi|soda|pop)|tart cherr\w*|tea biscuits?|egg ?rolls?|butter ?milk|root ?beer/gi;
const W_SWEET = /cookies?|biscuits?|\bcakes?\b|cupcake|cheesecake|\bpies?\b|\btarts?\b|pastr(y|ies)|danish|croissant|do(ugh)?nuts?|brownies?|muffins?|cinnamon (roll|bun)|candy|candies|gumm(y|ies)|licorice|caramel|fudge|marshmallow|chocolate|ice cream|gelato|sorbet|popsicle|sundae|milkshake|dessert|pudding|frosted|granola bars?|cereal bars?|\bjam\b|jelly|\bsyrup\b|\bhoney\b|nutella|\bsugar\b|sweets\b|\bdates\b|raisins|dried (fruit|mango|apricots?|cranberr\w+)|turkish delight|halva|baklava|macarons?|waffles?/i;
const W_DRINK = /\bcola\b|\bcoke\b|\bpepsi\b|\bsprite\b|root ?beer|ginger ale|\bsoda\b|soft drink|\bpop\b|lemonade|\bjuice\b|sweet(ened)? (iced )?tea|iced tea,? sweet|frappuccino|\bmocha\b|(caramel|vanilla|pumpkin) (latte|macchiato)|hot chocolate|energy drink|sports drink|gatorade|slush|bubble tea|smoothie/i;
const W_TX = {
  antibiotic: /amoxi|clavulan|augmentin|penicillin|cephalexin|keflex|cef\w{3,}|cipro|levoflox|moxiflox|azithro|z-?pak|clarithro|doxycyc|minocyc|tetracyc|clindamycin|nitrofurantoin|macrobid|trimethoprim|bactrim|septra|sulfameth|\bantibiotic/i,
  steroid: /predniso|cortisone|dexameth|methylpred|medrol|budesonide|fluticasone|flovent|beclomet|symbicort|advair|\bsteroid/i,
  glp1: /semaglutide|ozempic|wegovy|rybelsus|tirzepatide|mounjaro|zepbound|liraglutide|saxenda|victoza|dulaglutide|trulicity/i,
  slowing: /amitriptyl|nortriptyl|oxybutynin|dicyclomine|bentyl|hyoscy|buscopan|scopolamine|diphenhydramine|benadryl|hydroxyzine|promethazine|dimenhydrinate|gravol|ondansetron|zofran|verapamil/i,
  nsaid: /ibuprofen|advil|motrin(?! ?pro)|naproxen|aleve|diclofenac|celecoxib|aspirin/i,
  antifungal: /nystatin|fluconazole|diflucan|itraconazole|voriconazole|antifungal|caprylic|undecylen/i,
  acid: /omeprazole|pantoprazole|esomeprazole|lansoprazole|rabeprazole|dexlansoprazole|famotidine|pepcid|nexium|prilosec|protonix|\bppi\b|\btums\b|antacid|calcium carbonate|gaviscon|rolaids/i,
};
const NOT_MINE = "Don't stop or change a prescribed medicine on your own. Ask whoever prescribed it.";
// w: how much a change matters on its own. 2 or more earns a heads-up; less is only remembered.
const W_GROUPS = [
  { k: "sweets", n: "Sweets", link: "both", w: 2.5, cat: "food", re: W_SWEET, act: "Go back to how often you had sweets before, starting today. Eat protein at each meal so cravings have less to work with.",
    why: "In a small study, healthy people who switched to a low-fiber, high-sugar diet developed gut symptoms. Sugar feeding yeast is a common theory, but it isn't settled in people." },
  { k: "sweetdrinks", n: "Sweet drinks", link: "both", w: 2.2, cat: "food", re: W_DRINK, act: "Swap sweet drinks for water, plain tea or black coffee, and keep anything sweet with a meal.",
    why: "Sugary drinks bring a lot of sugar at once, and sipping between meals stops the gut's cleaning wave." },
  { k: "alcohol", n: "Alcohol", link: "both", w: 2, cat: "food", re: GROUPS.alcohol, act: "Take a break from it for two weeks and see if things settle.",
    why: "Alcohol can irritate the gut and slow it down. Studies on alcohol and SIBO disagree." },
  { k: "lfdavoid", n: "Foods the Low Fermentation Diet avoids", link: "SIBO", w: 1.5, cat: "food", lfd: true, act: "Go back to the foods that were working, then bring these back one at a time with a food test.",
    why: "These are the foods gut bacteria ferment most, such as beans, whole grains, milk and cruciferous vegetables." },
  { k: "fried", n: "Fried and greasy food", link: "SIBO", w: 1.2, cat: "food", re: /fried|fries|burger|pizza|\bchips\b|do(ugh)?nut|nuggets|takeout|take-?away|restaurant|fast food/i, act: "Go back to plain home-cooked meals for a week.",
    why: "Large fatty meals empty slowly, and restaurant food often hides garlic, onion and milk." },
  { k: "fodmap", n: "High-FODMAP foods", link: "SIBO", w: 1.3, cat: "food", re: GROUPS.fodmap, act: "Go back to the foods that were working, then test one of these at a time.", why: "Garlic, onion, wheat, beans, milk and some fruit ferment easily." },
  { k: "starch", n: "Bread, pasta and crackers", link: "both", w: 1.2, cat: "food", re: /\bbread\b|bagels?|pasta|noodles?|crackers?|\bchips\b|\bbuns?\b|pretzels?|cereal|naan|pita|wraps?\b|toast/i, act: "Swap one a day for rice or potato, and keep the rest steady.", why: "They're easy to add without noticing, and wheat ferments more than rice." },
  { k: "histamine", n: "Aged, fermented and leftover foods", link: "both", w: 1.1, cat: "food", re: GROUPS.histamine, act: "Choose fresh-cooked food for a week.", why: "These are higher in histamine, which bothers some people with gut trouble." },
  { k: "sulfur", n: "High-sulfur foods", link: "SIBO", w: 1.1, cat: "food", re: GROUPS.sulfur, act: "Go back to your usual amounts for a week.", why: "Some gut bacteria turn sulfur into hydrogen sulfide gas." },
  { k: "nuts", n: "Nuts and seeds", link: "SIBO", w: 1.1, cat: "food", re: /\bnuts?\b|almonds?|cashews?|pistachios?|walnuts?|pecans?|peanuts?|hazelnuts?|macadamia|trail mix|\bseeds\b/i, act: "Keep to a small handful, with a meal.", why: "They're high in fiber and easy to overdo." },
  { k: "fakesweet", n: "Sugar-free sweeteners", link: "SIBO", w: 1.4, cat: "food", re: /sucralose|splenda|sorbitol|xylitol|maltitol|mannitol|erythritol|sugar[- ]free|\bdiet (coke|cola|pepsi|soda|pop)/i, raw: true, act: "Leave them out for a week.", why: "Sugar alcohols pull in water and ferment." },
  { k: "fizzy", n: "Fizzy drinks", link: "SIBO", w: 1, cat: "food", re: /sparkling|seltzer|carbonated|fizzy|tonic water|\bcola\b|\bsoda\b/i, act: "Switch to still water for a week.", why: "The gas adds to bloating." },
  { k: "coffee", n: "Coffee and energy drinks", link: "SIBO", w: 1, cat: "food", re: /coffee|espresso|latte|energy drink/i, act: "Go back to your usual amount.", why: "Caffeine can loosen stools, raise stress and cut into sleep." },
  { k: "antibiotic", n: "An antibiotic", link: "both", w: 3, cat: "med", event: true, re: W_TX.antibiotic, act: `Tell your naturopath you're on it and ask how to protect your progress. ${NOT_MINE}`,
    why: "Antibiotics are a known risk factor for yeast overgrowth, and they shift gut bacteria." },
  { k: "steroid", n: "A steroid", link: "SIFO", w: 2.5, cat: "med", event: true, re: W_TX.steroid, act: `Rinse your mouth after an inhaled steroid, and ask about thrush risk. ${NOT_MINE}`,
    why: "Steroids are a known risk factor for yeast overgrowth." },
  { k: "acid", n: "An acid reducer", link: "both", w: 2.2, cat: "med", event: true, re: W_TX.acid, act: `Ask whether you still need it and for how long. ${NOT_MINE}`,
    why: "Stomach acid keeps bacteria in check. Studies link stronger acid reducers (PPIs) to SIBO and to SIBO coming back." },
  { k: "opioid", n: "A medicine that slows the gut", link: "SIBO", w: 2.5, cat: "med", event: true, re: GROUPS.opioid, act: `Ask how to keep your bowels moving while you take it. ${NOT_MINE}`,
    why: "Opioids and loperamide slow the gut, which gives bacteria time to regrow." },
  { k: "glp1", n: "A GLP-1 medicine", link: "SIBO", w: 2.2, cat: "med", event: true, re: W_TX.glp1, act: `Watch for fewer bowel movements and feeling full quickly, and report them. ${NOT_MINE}`,
    why: "GLP-1 medicines slow stomach emptying." },
  { k: "slowing", n: "A medicine that can slow the gut", link: "SIBO", w: 2, cat: "med", re: W_TX.slowing, act: `Ask if there's an option that doesn't slow the gut. ${NOT_MINE}`,
    why: "Some allergy, nausea, cramp and nerve-pain medicines slow the bowel." },
  { k: "nsaid", n: "Anti-inflammatory painkillers", link: "SIBO", w: 1.5, cat: "med", re: W_TX.nsaid, act: `Ask about other options if you need them most days. ${NOT_MINE}`,
    why: "Regular use can irritate the lining of the gut." },
  { k: "probiotic", n: "A probiotic", link: "SIBO", w: 1.3, cat: "med", re: GROUPS.probiotic, act: "If symptoms rose after it, ask about pausing it for two weeks.", why: "Some people with SIBO feel worse on certain probiotics." },
  { k: "fiberadd", n: "Added fiber or prebiotics", link: "SIBO", w: 1.5, cat: "med", re: /inulin|psyllium|metamucil|benefiber|prebiotic|chicory|fructo-?oligo|\bfos\b|greens powder/i, act: "Drop back to the last amount that sat well.", why: "Gut bacteria ferment added fiber, and a sudden jump can bring gas and bloating." },
];
// things you tick on Today. n: how it reads in a sentence
const W_EVENTS = [
  ["bug", "Stomach bug", 3, "both", "Rest and drink fluids with salts. If your gut hasn't settled in two weeks, ask about a breath test.", "Food poisoning and stomach bugs can damage the nerves behind the gut's cleaning wave."],
  ["ill", "Cold, flu or COVID", 1.5, "both", "Keep meals simple until you're well, and note any new medicine.", "Illness changes sleep, food and medicines all at once."],
  ["travel", "Travel", 1.5, "SIBO", "Get back to your usual meal times and sleep first.", "Travel shifts meal times, sleep and bowel habits."],
  ["proc", "Surgery or procedure", 2.5, "SIBO", "Tell your naturopath, and ask about anything you were given for pain or infection.", "Procedures can bring antibiotics, pain medicine and bowel prep, and abdominal surgery can leave scar tissue."],
  ["thrush", "White tongue or thrush", 3, "SIFO", "Have it looked at. A clinician or dentist can check whether it's thrush.", "Thrush is a yeast infection of the mouth. It doesn't prove yeast in the small bowel, but it's worth raising."],
  ["dental", "Tooth or gum infection", 1.5, "both", "See a dentist, and mention your gut if an antibiotic is suggested.", "It often leads to antibiotics."],
  ["social", "Holiday or social eating", 1, "both", "Pick your usual foods for the next few days.", "Richer food, sweets and late meals tend to arrive together."],
  ["rushed", "Ate in a rush", 1, "SIBO", "Sit down for one meal a day with no screen, and chew well.", "Fast, stressed eating can hamper digestion."],
  ["still", "Barely moved", 1, "SIBO", "Add a 10-minute walk after one meal.", "Walking helps food and gas move along."],
  ["dry", "Not enough water", 1, "SIBO", "Keep a bottle where you work, and drink between meals.", "Low fluids can harden stools."],
];
const W_EV = Object.fromEntries(W_EVENTS.map(([k, n, w, link, act, why]) => [k, { k, n, w, link, act, why }]));
const W_STOP = [
  ["prokinetic", GROUPS.prokinetic, 3, "SIBO", "Start it again if you meant to be on it. If you stopped because of a side effect or a refill, call whoever recommended it.", "Prokinetics help keep the cleaning wave running, which is meant to hold SIBO off."],
  ["antifungal", W_TX.antifungal, 2.5, "SIFO", "If the course is finished, ignore this. If you stopped early, ask whether to finish it.", "Stopping a course early may leave some of the overgrowth behind."],
  ["antimicrobial", GROUPS.antimicrobial, 2, "SIBO", "If the course is finished, ignore this. If you stopped early, ask whether to finish it.", "Stopping a course early may leave some of the overgrowth behind."],
  ["bowel", GROUPS.bowel, 2.2, "SIBO", "Start it again if it was keeping you regular, or ask what should replace it.", "Slow, incomplete bowel movements are one of the first steps back."],
  ["thyroid", /levothyrox|synthroid|thyroid|liothyronine|cytomel/i, 2.5, "SIBO", "Take your next dose as prescribed, and ask your pharmacist about the missed ones.", "Low thyroid hormone slows the gut."],
  ["digestive", /enzyme|ox bile|tudca|betaine|\bhcl\b|bitters/i, 1.5, "SIBO", "If it was helping, start it again.", "Food that isn't fully digested is easier to ferment."],
  ["other", /./, 1, "both", "If it was helping, start it again.", "It was part of your better stretch."],
];
// field drifts. f: reads the day, th: how far the average has to move, dir: which way is worse, sign: a symptom of the slide and not a cause
const W_FIELDS = [
  { k: "crave", n: "Cravings", f: d => d.check && d.check.crave != null ? Number(d.check.crave) : null, th: 0.9, dir: 1, w: 2, link: "both", say: ["low", "strong"], act: "Eat protein and some fat at every meal, and don't skip meals. If they stay strong for a week, tell your naturopath.", why: "Cravings can come from poor sleep, stress, too little food or a restrictive diet. Some clinicians also link them to yeast, though studies haven't shown it." },
  { k: "count", n: "Eating occasions", f: d => num(d.food.count), th: 1.6, dir: 1, w: 1.8, link: "SIBO", u: " a day", act: "Go back to 3 meals, 4 or more hours apart.", why: "The cleaning wave only runs when you're not eating." },
  { k: "last", n: "Last meal", f: d => { const t = d.food.last; return t ? hrs(t) : null; }, th: 1.5, dir: 1, w: 1.8, link: "SIBO", clock: true, act: "Finish eating at least 3 hours before bed tonight.", why: "A late last meal shortens the overnight fast, when the cleaning wave is most useful." },
  { k: "first", n: "First meal", f: d => { const t = d.food.first; return t ? hrs(t) : null; }, th: 1.8, dir: -1, w: 1, link: "SIBO", clock: true, act: "Leave 12 hours between dinner and breakfast.", why: "An early start shortens the overnight fast." },
  { k: "sleep", n: "Sleep", f: d => num(d.sleep.hours), th: 1.4, dir: -1, w: 1.5, link: "both", u: " hours", act: "Protect tonight's bedtime before changing anything else.", why: "Short sleep raises stress and cravings, and can upset the gut." },
  { k: "sleepq", n: "Sleep quality", f: d => num(d.sleep.quality), th: 1.4, dir: -1, w: 1.2, link: "both", u: " of 5", act: "Keep the same bedtime for a week.", why: "Poor sleep raises stress and cravings." },
  { k: "stress", n: "Stress", f: d => num(d.stress), th: 2.4, dir: 1, w: 1.8, link: "SIBO", u: " of 10", act: "Do five minutes of slow breathing before meals, twice a day.", why: "In a study of healthy people, daytime stress reduced the gut's cleaning waves." },
  { k: "kcal", n: "Calories", f: (d, map) => { const x = dayNutrition(d, map); return x.ok ? x.tot.kcal / 100 : null; }, th: 6, dir: -1, w: 1.5, link: "both", x: 100, act: "Add one more portion of a food you tolerate at each meal.", why: "Eating too little drives cravings and slows recovery." },
  { k: "bigmeal", n: "Biggest meal", f: (d, map) => { const x = dayNutrition(d, map); return x.ok ? x.maxMealKcal / 100 : null; }, th: 4, dir: 1, w: 1.2, link: "SIBO", x: 100, u: " calories", act: "Split the biggest meal in two, 4 hours apart.", why: "Large meals empty slowly." },
  // signs
  { k: "bm", sign: true, n: "Complete bowel movements", f: d => d.bms.length ? (d.bms.some(b => bmComplete(b)) ? (d.bms.some(b => bmComplete(b) === "y" && !b.enema) ? 1 : 0) : null) : d.noBM ? 0 : null, th: 0.6, dir: -1, w: 2, link: "SIBO", days: true, act: "Get things moving first: fluids, a walk after meals, and whatever bowel support your naturopath has given you.", why: "Fewer complete bowel movements can be an early sign that things are slowing down." },
  { k: "hard", sign: true, n: "Stool type", f: d => d.bms.length ? Math.min(...d.bms.map(b => b.bristol || 4)) : null, th: 1.7, dir: -1, w: 1.8, link: "SIBO", act: "Get things moving first: fluids, a walk after meals, and whatever bowel support your naturopath has given you.", why: "Harder stools mean things are moving slowly." },
  { k: "loose", sign: true, n: "Stool type", f: d => d.bms.length ? Math.max(...d.bms.map(b => b.bristol || 4)) : null, th: 1.7, dir: 1, w: 1.5, link: "both", act: "Keep up fluids and salts. If it lasts more than a few days, call your clinician.", why: "Loose stools returning can be a sign of a flare or a bug." },
  { k: "oily", sign: true, n: "Days with oily stools", f: d => d.bms.length ? (d.bms.some(b => b.oily) ? 1 : 0) : null, th: 0.6, dir: 1, w: 1.8, link: "SIBO", days: true, act: "Tell your naturopath, and ask about fat digestion.", why: "Oily stools mean fat isn't being absorbed well." },
  { k: "ch4", sign: true, n: "Methane", f: d => breathMax("ch4")(d), rise: true, dir: 1, w: 2, link: "SIBO", act: "Repeat it on two more mornings. If it stays up, book a visit.", why: "Rising methane can come before constipation and bloating." },
  { k: "h2", sign: true, n: "Hydrogen", f: d => breathMax("h2")(d), rise: true, dir: 1, w: 2, link: "SIBO", act: "Repeat it on two more mornings. If it stays up, book a visit.", why: "Rising hydrogen can mean more fermentation in the gut." },
  ...[["brainfog", "Brain fog", "both"], ["skin", "Skin flares", "both"], ["flushing", "Flushing or itching", "both"], ["sulfur", "Sulfur gas", "SIBO"]].map(([k, n, link]) => ({ k, sign: true, n, link, f: d => symVal(k)(d), th: 2, dir: 1, w: 1.5, u: " of 10", act: "Note what you ate and took over the last three days.", why: "It was quiet in your better stretch." })),
];

// ---------- reading the log ----------
const wText = it => [it.name, it.usdaName].filter(Boolean).join(" ").replace(W_NOT, " ");
let wMemo = {};
function wIndex(map) {
  // what each item counts as, worked out once
  const g = {};
  for (const it of S.profile.library) {
    const tx = it.cat === "supp" || it.cat === "tx", s = wText(it);
    g[it.id] = W_GROUPS.filter(x => (x.cat === "food" ? it.cat === "food" : tx) && (x.lfd ? lfdOf(it, map).r === "avoid" : x.re.test(x.raw ? it.name : s))).map(x => x.k);
  }
  return g;
}
const wGap = (a, b) => dayN(a, b);
function wDay(date, map, idx) {
  const d = S.days[date];
  if (!d) return null;
  const items = expandIds(d, map).filter(id => map[id]), groups = {};
  for (const id of items) for (const k of idx[id] || []) (groups[k] ||= []).push(map[id].name);
  const c = d.check || {};
  if (c.sweets === "y") (groups.sweets ||= []).push("Sweets");
  return { items: new Set(items), groups, ev: c.ev || [], food: items.some(id => map[id].cat === "food") || c.sweets != null, kit: items.some(id => map[id].cat !== "food"), d };
}

// Everything that changed as of one date: [{ key, type, name, since, w, link, text, act, why, sign }]
function changesAt(t, D) {
  const out = [], days = (a, b) => { const r = []; for (let i = a; i <= b; i++) r.push(D(addDays(t, -i))); return r; };
  const rec = days(0, 3), rec5 = days(0, 4), rec7 = days(0, 6), pri = days(4, 17), two = days(0, 13), old = days(14, 27);
  const ct = (ds, has) => { let n = 0, k = 0; for (const x of ds) if (x && (x.food || x.kit)) { k++; if (has(x)) n++; } return { n, k }; };
  const firstOn = (has, back) => { let s = t; for (let i = back; i >= 0; i--) { const x = D(addDays(t, -i)); if (x && has(x)) { s = addDays(t, -i); break; } } return s; };
  // up: from almost never to most days, or from sometimes to nearly every day. creep: a few times a week, from almost never
  const rose = has => {
    const r = ct(rec, has), p = ct(pri, has);
    if (p.k < 7) return null;
    if (r.n >= 3 && p.n <= 1) return { since: firstOn(has, 3), now: `${r.n} of the last 4 days`, was: `up from ${p.n ? "once" : "never"} in the 2 weeks before` };
    const r5 = ct(rec5, has);
    if (r5.n >= 4 && p.n / p.k <= 0.25) return { since: firstOn(has, 4), now: `${r5.n} of the last 5 days`, was: `up from ${p.n} of ${p.k} logged days before` };
    const r7 = ct(rec7, has), p7 = ct(days(7, 20), has);
    if (r7.n >= 6 && p7.k >= 7 && p7.n / p7.k <= 0.45) return { since: firstOn(has, 6), now: `${r7.n} of the last 7 days`, was: `up from ${p7.n} of ${p7.k} logged days before` };
    const a = ct(two, has), b = ct(old, has);
    if (a.n >= 5 && b.k >= 7 && b.n <= 1) return { since: firstOn(has, 13), now: `${a.n} days in the last 2 weeks`, was: `up from ${b.n ? "once" : "never"} in the 2 before` };
    return null;
  };
  const map = D.map, names = (k, n = 13) => { const c = {}; days(0, n).forEach(x => x && (x.groups[k] || []).forEach(m => { c[m] = (c[m] || 0) + 1; })); return Object.keys(c).sort((a, b) => c[b] - c[a]).filter(x => x !== "Sweets" || Object.keys(c).length === 1).slice(0, 3); };
  const lowferm = S.profile.protocols.some(p => p.start && p.start <= t && (!p.end || p.end >= t) && LOWFERM.test(protoText(p, map)));
  const covered = new Set();
  for (const g of W_GROUPS) {
    const has = x => !!x.groups[g.k];
    let r = null;
    if (g.event) { // one dose is enough, if there was none in the 2 weeks before
      const today = D(t);
      if (today && has(today) && !days(1, 14).some(x => x && has(x)) && days(1, 14).filter(Boolean).length >= 5) r = { since: t, now: `logged on ${shortDate(t)}`, was: "after none in the 2 weeks before" };
    }
    if (!r) r = rose(has);
    if (!r) continue;
    const nm = names(g.k).filter(x => x !== g.n);
    // a treatment you planned isn't a surprise
    if (g.cat === "med" && S.profile.protocols.some(p => p.start && Math.abs(wGap(p.start, t)) <= 4 && p.itemIds.some(id => map[id] && nm.includes(map[id].name)))) continue;
    S.profile.library.forEach(i => { if ((D.idx[i.id] || []).includes(g.k)) covered.add(i.id); });
    out.push({ key: "g:" + g.k, group: g.k, type: "up", name: g.n, w: g.k === "lfdavoid" && lowferm ? 2.2 : g.w, link: g.link, names: nm, since: r.since, pre: nm.length ? `${nm.join(", ")}: ` : "", now: r.now, was: r.was, act: g.act, why: g.why });
  }
  // any other single item that's new or back
  for (const it of S.profile.library) {
    if (covered.has(it.id) || (it.parts && it.parts.length) || it.cat === "practice") continue;
    if (S.profile.protocols.some(p => p.itemIds.includes(it.id))) continue;
    const r = rose(x => x.items.has(it.id));
    if (r) out.push({ key: "i:" + it.id, type: "up", name: it.name, w: it.cat === "food" ? 0.7 : 1, link: "both", since: r.since, now: r.now, was: r.was, act: "If things got worse after it, leave it out for a week and see.", why: "It's new, or back, in the same window." });
  }
  // steady things that stopped
  const stopped = [];
  for (const it of S.profile.library) {
    if (it.cat === "food" || it.hidden) continue;
    const has = x => x.items.has(it.id), r = ct(rec, has), p = ct(pri, has);
    if (r.k < 3 || r.n || p.k < 8 || p.n / p.k < 0.7) continue;
    // days with a pause test, or a course that ended on schedule, are meant to look like this
    const ps = S.profile.protocols.filter(q => q.itemIds.includes(it.id));
    if (ps.some(q => q.experiment)) continue;
    const kind = W_STOP.find(([, re]) => re.test(it.name));
    const finished = ps.some(q => q.end && q.end <= t && wGap(q.end, t) <= 20);
    if (finished && kind[0] !== "prokinetic" && kind[0] !== "bowel") continue;
    let last = null; for (let i = 4; i <= 17; i++) { const x = D(addDays(t, -i)); if (x && has(x)) { last = addDays(t, -i); break; } }
    stopped.push({ key: "s:" + it.id, group: kind[0], type: "stop", name: it.name, w: it.cat === "practice" ? 1.2 : kind[2], link: kind[3], since: addDays(last || t, 1), text: `not logged since ${shortDate(last || t)}, after ${p.n} of ${p.k} logged days before`, act: kind[4], why: kind[5] });
  }
  const kitDays = rec.filter(x => x && x.kit).length;
  if (stopped.length >= 3 && !kitDays) out.push({ key: "s:all", group: "all", type: "stop", name: "Your usual supplements and practices", w: 1.8, link: "both", since: stopped[0].since, text: `none logged since ${shortDate(addDays(stopped[0].since, -1))}`, act: "If you're still taking them, tick them so the app can tell. If not, start with the one that helped your bowels.", why: "They were part of your better stretch.", parts: stopped });
  else out.push(...stopped);
  // habits and body signals that drifted
  const T = thresholds();
  for (const F of W_FIELDS) {
    const th = F.rise ? T.rise : F.th, get = ds => ds.filter(Boolean).map(x => F.f(x.d, map)).filter(v => v != null && !Number.isNaN(v));
    const r = get(rec5), p = get(days(5, 18));
    if (F.k === "crave" && p.length < 5) { if (r.length >= 3 && r.filter(v => v >= 2).length >= 3) out.push({ key: "f:crave", group: "crave", type: "drift", name: F.n, w: F.w, link: F.link, since: addDays(t, -4), text: `strong on ${r.filter(v => v >= 2).length} of the last 5 days`, act: F.act, why: F.why }); continue; }
    if (r.length < 3 || p.length < 5) continue;
    const m = mean(p), now = mean(r);
    if (F.days && (r.length < 4 || Math.abs(now - m) < 0.6 || (F.dir < 0 ? now > 0.2 : now < 0.8))) continue;
    if ((now - m) * F.dir < th || r.filter(v => (v - m) * F.dir >= th * 0.6).length < Math.min(4, r.length)) continue;
    const f = v => F.clock ? fmtTime(`${pad(Math.floor(clamp(v, 0, 23.99)))}:${pad(Math.floor((v % 1) * 60))}`) : F.say ? (v < 0.7 ? "mostly none" : v < 1.4 ? "some" : "strong") : String(F.x ? Math.round(v * F.x) : r1(v));
    let since = t; for (let i = 0; i <= 4; i++) { const x = D(addDays(t, -i)), v = x && F.f(x.d, map); if (v != null && (v - m) * F.dir >= th * 0.6) since = addDays(t, -i); }
    out.push({ key: "f:" + F.k, group: F.k, type: "drift", sign: !!F.sign, name: F.n, w: F.w, link: F.link, since, arrow: !F.days, now: F.days ? `on ${Math.round(now * r.length)} of the last ${r.length} days checked` : `${f(now)}${F.u || ""}`, was: F.days ? `from ${Math.round(m * 100)}% of days before` : f(m), act: F.act, why: F.why });
  }
  // things you ticked
  for (const [k, n, w, link, act, why] of W_EVENTS) {
    const has = x => x.ev.includes(k), today = D(t);
    if (w >= 1.5 ? !(today && has(today) && !days(1, 6).some(x => x && has(x))) : days(0, 3).filter(x => x && has(x)).length < 3) continue;
    out.push({ key: "e:" + k, group: k, type: "event", sign: k === "thrush", name: n, w, link, since: w >= 1.5 ? t : addDays(t, -3), text: w >= 1.5 ? `on ${shortDate(t)}` : "3 or more of the last 4 days", act, why });
  }
  return out;
}

// Your best two weeks lately, against the last few days.
function slideAt(t, D) {
  const sc = i => { const x = D(addDays(t, -i)); return x ? dayScore(x.d) : null; };
  const now = (n) => { const v = []; for (let i = 0; i < n; i++) { const s = sc(i); if (s != null) v.push(s); } return v; };
  let best = null;
  for (let k = 4; k <= 32; k++) {
    const v = []; for (let i = k; i < k + 14; i++) { const s = sc(i); if (s != null) v.push(s); }
    if (v.length >= 8) { const m = mean(v); if (!best || m < best.m) best = { m, sd: Math.sqrt(variance(v)), from: addDays(t, -k - 13), to: addDays(t, -k) }; }
  }
  const good = best && best.m <= 4.5;
  if (!good) return { best, good: false, on: false };
  const v5 = now(5), need = Math.max(2, best.sd * 1.7);
  const full = v5.length >= 4 && mean(v5) >= best.m + need && v5.filter(x => x >= best.m + need * 0.7).length >= 4;
  if (!full) return { best, good, on: false, now: mean(v5) };
  // when it began: walk back while days stay above your best
  let since = t, miss = 0;
  for (let i = 0; i < 28; i++) { const s = sc(i); if (s == null) continue; if (s >= best.m + 1) { since = addDays(t, -i); miss = 0; } else if (++miss >= 2) break; }
  return { best, good, on: true, now: mean(v5), n: v5.length, since };
}

// The whole picture for one date.
function watchAt(t = todayStr()) {
  if (wMemo[t]) return wMemo[t];
  const map = lib(), idx = wMemo.idx || (wMemo.idx = wIndex(map)), cache = wMemo.days || (wMemo.days = {});
  const D = d => (d in cache ? cache[d] : (cache[d] = wDay(d, map, idx)));
  D.map = map; D.idx = idx;
  // remember each change from the day it began: after two weeks a new habit looks normal, but it's still what changed
  const seen = {}, ch = wMemo.ch || (wMemo.ch = {});
  for (let i = 24; i >= 0; i--) { const d = addDays(t, -i); if (S.days[d]) for (const c of (ch[d] ||= changesAt(d, D))) { const s = seen[c.key]; seen[c.key] = s ? { ...s, ...(c.text ? { text: c.text } : { now: c.now, pre: c.pre }), w: Math.max(s.w, c.w), lastSeen: d } : { ...c, found: d, lastSeen: d }; } }
  // "up from never" stays true to when it began, while the recent count keeps moving
  for (const c of Object.values(seen)) if (c.now) c.text = c.arrow ? `${c.was} → ${c.now}` : `${c.pre || ""}${c.now}, ${c.was}`;
  const back = (n, f) => { let k = 0; for (let i = 0; i < n; i++) { const x = D(addDays(t, -i)); if (x && f(x)) k++; } return k; };
  const all = Object.values(seen).filter(c => {
    if (c.type === "up") { const has = c.key[0] === "g" ? x => !!x.groups[c.group] : x => x.items.has(c.key.slice(2)); c.going = back(5, has) >= 2; }
    else if (c.type === "stop") c.going = c.key === "s:all" ? !back(3, x => x.kit) : !back(4, x => x.items.has(c.key.slice(2)));
    else if (c.type === "drift") c.going = wGap(c.lastSeen, t) <= 2 || (wGap(c.lastSeen, t) <= 14 && !c.sign && driftHolds(c, D, t));
    else c.going = wGap(c.lastSeen, t) <= 7;
    return true;
  });
  const live = all.filter(c => c.going || c.type === "event" || (c.group === "antibiotic" && wGap(c.since, t) <= 30));
  const slide = slideAt(t, D);
  // a cause has to come before the slide, or right at its start
  const ranked = slide.on ? all.filter(c => !c.sign && c.w >= 0.7 && wGap(c.since, slide.since) >= -2 && wGap(c.since, slide.since) <= 14).sort((a, b) => b.w - a.w || a.since.localeCompare(b.since)) : [];
  // the same food can sit in several families; name it once, under the likeliest. Small one-off changes only count when nothing bigger moved.
  const said = new Set(), causes = [];
  for (const c of ranked) {
    if (c.names && c.names.length && c.names.every(n => said.has(n))) continue;
    if (c.w < 1 && causes.length) continue;
    (c.names || [c.name]).forEach(n => said.add(n)); causes.push(c);
  }
  const signs = all.filter(c => c.sign && wGap(c.lastSeen, t) <= (slide.on ? 14 : 3)).sort((a, b) => b.w - a.w);
  const heads = live.filter(c => c.w >= 2 && wGap(c.found, t) <= 9 && c.going !== false).sort((a, b) => b.w - a.w);
  const strong = causes.some(c => c.w >= 2) || causes.filter(c => c.w >= 1.5).length >= 2;
  const level = strong ? 3 : slide.on ? 2 : heads.length ? 1 : 0;
  const W = { t, slide, causes, signs, heads, all, live, level, sweet: back(7, x => !!x.groups.sweets || !!x.groups.sweetdrinks) };
  wMemo[t] = W;
  setTimeout(() => { wMemo = {}; }, 0); // one computation per render pass, like insights
  return W;
}
function driftHolds(c, D, t) {
  const F = W_FIELDS.find(x => x.k === c.group); if (!F) return false;
  const get = (a, b) => { const v = []; for (let i = a; i <= b; i++) { const x = D(addDays(t, -i)), y = x && F.f(x.d, D.map); if (y != null) v.push(y); } return v; };
  const g = wGap(c.since, t), b = get(g + 1, g + 14), r = get(0, 4);
  return b.length >= 5 && r.length >= 3 && (mean(r) - mean(b)) * F.dir >= (F.rise ? thresholds().rise : F.th) * 0.6;
}

// ---------- SIFO: several signs together, never sweets alone ----------
// j: seen in the journal, h: from history. Returns the signals and a level.
function sifoSigns(W = watchAt()) {
  const y = k => S.profile.intake[k] === "y", has = k => W.all.find(c => c.group === k), j = [], h = [];
  const recent = (days, f) => { for (let i = 0; i < days; i++) { const d = addDays(W.t, -i), x = S.days[d]; if (x && f(x)) return d; } return null; };
  const map = lib(), th = recent(30, d => d.check && (d.check.ev || []).includes("thrush"));
  if (th) j.push([3, "thrush", `White tongue or thrush ticked on ${shortDate(th)}`]);
  const took = (re, days) => recent(days, d => itemNames(d, map).some(i => (i.cat === "tx" || i.cat === "supp") && re.test(i.name)));
  const ab = took(W_TX.antibiotic, 60); if (ab) j.push([2, "antibiotic", `An antibiotic was logged, last on ${shortDate(ab)}`]);
  const st = took(W_TX.steroid, 60); if (st) j.push([1.5, "steroid", `A steroid was logged, last on ${shortDate(st)}`]);
  const af = has("antifungal"); if (af && af.type === "stop") j.push([1.5, "afstop", `${af.name} ${af.text}`]);
  const cr = []; for (let i = 0; i < 10; i++) { const d = S.days[addDays(W.t, -i)]; if (d && d.check && d.check.crave != null) cr.push(Number(d.check.crave)); }
  const strongC = cr.filter(v => v >= 2).length;
  if (strongC >= 3) j.push([1.5, "crave", `Strong cravings on ${strongC} of the last ${cr.length} days you rated them`]);
  const sw = [has("sweets"), has("sweetdrinks")].find(Boolean);
  if (sw && W.slide.on && W.causes.includes(sw)) j.push([2, "sweetslide", `${sw.name} went up, then your gut got worse (${r1(W.slide.best.m)} → ${r1(W.slide.now)})`]);
  if (y("antifungal_helped")) h.push([2, "helped", "You said an antifungal helped before"]);
  if (y("white_tongue")) h.push([1.5, "tongue", "You said you have a white tongue coating or recurring thrush"]);
  if (y("many_antibiotics")) h.push([1, "manyab", "You said you've had many antibiotic courses"]);
  if (y("sugar_cravings") && !j.some(x => x[1] === "crave")) h.push([0.5, "hcrave", "You said you have strong sugar or carb cravings"]);
  if (y("diabetes")) h.push([1, "sugar", "You said you have diabetes or prediabetes"]);
  const pts = [...j, ...h].reduce((a, x) => a + x[0], 0);
  // at least two different things, and at least one from now
  const level = j.length && j.length + h.length >= 3 && pts >= 4.5 ? "high" : j.length && j.length + h.length >= 2 && pts >= 3 ? "raised" : "none";
  return { j, h, pts, level };
}

// the same signals feed the root-cause ranking. Sweets on their own can't lift SIFO: a cause needs a signal of weight 2 or more.
Object.assign(FEATURES, {
  thrush_logged: "You ticked a white tongue or thrush in the last month",
  antibiotic_recent: "You logged an antibiotic in the last 2 months",
  steroid_recent: "You logged a steroid in the last 2 months",
  antifungal_stopped: "An antifungal you were taking has stopped",
  crave_strong: "You've had strong cravings on several recent days",
  sweet_slide: "Sweets went up, then your gut got worse",
});
{
  const d = DRIVERS.find(x => x.id === "sifo");
  if (d) [["thrush_logged", 3], ["antibiotic_recent", 2], ["steroid_recent", 1.5], ["antifungal_stopped", 1.5], ["crave_strong", 1], ["sweet_slide", 1.5]].forEach(([k, w]) => d.signals.push({ k: "f." + k, w }));
}
const analyzeBase = analyze;
analyze = function () {
  const A = analyzeBase();
  if (A.days.length >= 5) {
    const has = new Set(sifoSigns().j.map(x => x[1]));
    for (const [f, k] of [["thrush_logged", "thrush"], ["antibiotic_recent", "antibiotic"], ["steroid_recent", "steroid"], ["antifungal_stopped", "afstop"], ["crave_strong", "crave"], ["sweet_slide", "sweetslide"]]) A.F[f] = has.has(k) ? 1 : 0;
  }
  return A;
};

// ---------- words ----------
const wRange = b => `${shortDate(b.from)} – ${shortDate(b.to)}`;
const wLower = s => /^(GLP|High-FODMAP)/.test(s) ? s : s[0].toLowerCase() + s.slice(1);
const wJoin = a => a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`;
const W_WAY = { crave: "Stronger cravings", count: "Eating more often", last: "Later last meals", first: "Earlier first meals", sleep: "Less sleep", sleepq: "Poorer sleep", stress: "More stress", kcal: "Eating less", bigmeal: "Bigger meals", bm: "Fewer complete bowel movements", hard: "Harder stools", loose: "Looser stools", oily: "More oily stools", ch4: "Higher methane", h2: "Higher hydrogen", brainfog: "More brain fog", skin: "More skin flares", flushing: "More flushing or itching", sulfur: "More sulfur gas" };
const wPast = c => c.type === "stop" ? `${c.name} stopped` : c.type === "drift" ? wLower(W_WAY[c.group] || c.name) : c.type === "event" ? wLower(c.name) : `more ${wLower(c.name).replace(/^an? /, "")}`;
const wLead = c => c.type === "stop" ? `${c.name} stopped` : c.type === "up" && c.key[0] === "g" && !/^An? /.test(c.name) ? `${c.name} went up` : c.type === "up" && c.key[0] === "i" ? `${c.name} is new or back` : c.type === "drift" ? W_WAY[c.group] || c.name : c.name;
function slideWords(W) {
  const s = W.slide, top = W.causes.slice(0, 2).map(wPast);
  return {
    title: W.level === 3 ? "You're slipping from your best stretch" : "Your gut has been worse than your best stretch",
    sub: `Day score ${r1(s.best.m)} at your best (${wRange(s.best)}), ${r1(s.now)} over the last ${s.n} logged days. 0 is best.`,
    what: top.length ? `Just before it: ${wJoin(top)}.` : "Nothing you logged changed just before it.",
  };
}

// ---------- insights ----------
RULES.unshift(
  function slideRule(X) {
    const W = watchAt();
    if (W.level < 2) return null;
    const s = slideWords(W), sweets = W.causes.some(c => c.group === "sweets" || c.group === "sweetdrinks");
    const ev = [["Trend", s.sub], ["Trend", `It began around ${shortDate(W.slide.since)}`]].concat(W.causes.slice(0, 4).map(c => ["Before it", `${c.name}: ${c.text}`]), W.signs.slice(0, 2).map(c => ["Sign", `${c.name}: ${c.text}`]));
    return { id: "slide", kind: "act", conf: W.level === 3 ? "high" : "moderate", drivers: sweets ? ["sifo", "mmc_grazing"] : ["mmc_grazing"], test: sweets ? "sweets_down" : null,
      title: s.title, summary: s.what, evidence: ev,
      why: `${W.causes.length ? "These changes came just before things got worse. That makes them the first places to look, not proof of the cause. " : "Check what the journal can miss: a stomach bug, travel, a new product or a stressful week. "}Acting in the first week or two is easier than starting over.`,
      ask: ["I was doing well and I'm slipping. Should we act now or wait?", ...(W.causes.some(c => c.type === "stop") ? [`I stopped ${W.causes.find(c => c.type === "stop").name}. Should I be back on it?`] : []), ...(W.signs.some(c => c.group === "ch4" || c.group === "h2") ? ["My home breath readings are rising. Should I repeat a lab breath test?"] : [])] };
  },
  function sifoRule(X) {
    const G = sifoSigns();
    if (G.level === "none") return null;
    const hi = G.level === "high";
    return { id: "sifo-watch", kind: "ask", conf: hi ? "high" : "moderate", drivers: ["sifo"],
      title: hi ? "High suspicion of fungal overgrowth (SIFO): raise it now" : "Fungal overgrowth (SIFO) is worth asking about",
      summary: `${G.j.length + G.h.length} signs line up, ${G.j.length} of them recent.`,
      evidence: [...G.j.map(x => ["Journal", x[2]]), ...G.h.map(x => ["History", x[2]])],
      why: "Several signs together make yeast overgrowth more worth checking. The app can't tell you whether you have it: SIFO feels much like SIBO, breath tests don't detect it, and the usual test is a fluid sample from the small bowel. Antibiotics and steroids are known risks. Cravings and sugar are weaker clues, because studies haven't shown that yeast causes cravings.",
      ask: ["Could this be fungal overgrowth as well as, or instead of, SIBO?", "Is a small-bowel sample possible, or would you consider a supervised antifungal trial?", "Should we rule out thrush and check my blood sugar?"] };
  },
);
INSIGHT_EXPERTS["sifo-watch"] = ["rao"];
EXPERIMENTS.sweets_down = { name: "Sweets step-down", kind: "diet", days: 14, items: ["No sweets between meals", "Protein at every meal"],
  notes: "Week 1: have sweets only right after a meal, and no more than every other day. Week 2: once or twice in the week. When a craving hits, eat a proper snack with protein first, such as eggs, leftover chicken or a tolerated cheese, then wait 15 minutes. Don't skip meals to make up for sweets." };

// ---------- Today: the alert and the quick check ----------
const wSeen = () => S.profile.watchSeen || {};
const wHush = (key, t, n) => { const s = wSeen()[key]; return !!s && s <= t && wGap(s, t) < n; };
function watchCardHtml(date) {
  if (date !== todayStr()) return "";
  const W = watchAt(date);
  const more = `<button type="button" class="textbtn" data-act="push" data-k="watch">See what changed</button>`;
  if (W.level >= 2 && !wHush("slide" + W.level, date, 5)) {
    const s = slideWords(W), top = W.causes[0] || W.signs[0];
    return group("Relapse watch", `<div class="row"><span class="row-main"><span class="row-label strong">${esc(s.title)}</span><span class="row-sub">${esc(s.sub)}</span></span></div>
      <div class="row"><span class="row-main"><span class="row-label">${esc(s.what)}</span>${top ? `<span class="row-sub"><b>Start here:</b> ${esc(top.act)}</span>` : ""}</span></div>
      <div class="row wk-actions">${more}<button type="button" class="textbtn strong" data-act="wDone" data-key="slide${W.level}">Got it</button></div>`, "", `watch-card${W.level === 3 ? " loud" : ""}`);
  }
  const h = W.heads.find(c => !wHush(c.key, date, 14));
  if (!h) return "";
  const good = W.slide.good && !W.slide.on;
  return group("Heads-up", `<div class="row"><span class="row-main"><span class="row-label strong">${esc(wLead(h))}</span><span class="row-sub">${esc(h.text[0].toUpperCase() + h.text.slice(1))}.${good ? " You've been in a good stretch, so it's worth protecting." : ""}</span></span></div>
    <div class="row"><span class="row-sub"><b>What to do:</b> ${esc(h.act)}</span></div>
    <div class="row wk-actions">${more}<button type="button" class="textbtn strong" data-act="wDone" data-key="${esc(h.key)}">Got it</button></div>`, "", "watch-card");
}
function quickCheckHtml(d, date) {
  const c = d.check || {}, ev = c.ev || [], map = lib(), idx = wIndex(map);
  const logged = [...new Set(expandIds(d, map).filter(id => (idx[id] || []).includes("sweets")).map(id => map[id].name))];
  return group("Quick check", `<div class="row field-row"><span class="row-label">Cravings</span>${seg("Cravings", [[0, "None"], [1, "Some"], [2, "Strong"]], c.crave ?? "", "wCrave")}</div>
    <div class="row field-row"><span class="row-main"><span class="row-label">Any sweets?</span>${logged.length ? `<span class="row-sub">In your log: ${esc(logged.slice(0, 2).join(", "))}</span>` : ""}</span>${seg("Any sweets", [["n", "No"], ["y", "Yes"]], logged.length ? "y" : c.sweets || "", "wSweet")}</div>
    <div class="row chips-row"><div class="chips">${W_EVENTS.map(([k, n]) => `<button type="button" class="chip ${ev.includes(k) ? "on" : ""}" aria-pressed="${ev.includes(k)}" data-act="wEv" data-v="${k}">${ev.includes(k) ? icon("check", "chk") : ""}${esc(n)}</button>`).join("")}</div></div>`,
    "Tap anything that applies. The app looks back at these if your gut gets worse.", "", 40, "sec-check");
}

// ---------- the page ----------
function viewWatch() {
  const W = watchAt(), G = sifoSigns(W), s = W.level >= 2 ? slideWords(W) : null, B = W.slide.best;
  let h = largeTitle("Relapse watch", "What changed, and whether you're holding your best stretch");
  h += group("Right now", s ? `<div class="row"><span class="row-main"><span class="row-label strong">${esc(s.title)}</span><span class="row-sub">${esc(s.sub)} It began around ${esc(shortDate(W.slide.since))}.</span></span></div>`
    : `<div class="row"><span class="row-main"><span class="row-label strong">${W.slide.good ? "You're holding steady" : B ? "No good stretch to protect yet" : "Not enough logged yet"}</span><span class="row-sub">${W.slide.good ? `Your best two weeks lately: day score ${r1(B.m)} (${esc(wRange(B))}). The app is comparing each week with that.` : B ? "Once you've had two weeks with a day score around 4 or lower, the app watches for a slide from it." : "Rate your gut on at least 8 days in two weeks, and the app can start watching for a slide."}</span></span></div>`);
  const row = c => `<div class="row"><span class="row-main"><span class="row-label strong">${esc(wLead(c))}</span><span class="row-sub">${esc(c.text[0].toUpperCase() + c.text.slice(1))}. ${esc(c.why)}</span><span class="row-sub"><b>What to do:</b> ${esc(c.act)}</span></span></div>`;
  const shown = new Set();
  if (s) {
    if (W.causes.length) h += group("What changed just before", W.causes.slice(0, 4).map(c => { shown.add(c.key); return row(c); }).join(""), "Most likely first. Timing makes them worth checking. It doesn't prove they caused it.");
    h += group("The way back", ["Undo the first change on the list. Change one thing at a time so you can tell what worked.", "Eat the meals that were working in your best stretch, at regular times.", "Keep up whatever helps your bowels move, and rate your gut each day.", "If it isn't turning around in a week, or it's getting worse, contact your naturopath. Don't restart an antimicrobial or antifungal on your own."].map((t, i) => `<div class="row"><span class="row-label"><b>${i + 1}.</b> ${esc(t)}</span></div>`).join("") + (findInsight("slide") ? navRow({ label: W.causes.some(c => /^sweet/.test(c.group || "")) ? "Start the 14-day sweets step-down" : "See the evidence", act: "push", attrs: `data-k="insight" data-id="slide"` }) : ""));
  }
  const signs = W.signs.filter(c => !shown.has(c.key));
  if (signs.length) h += group("Early signs", signs.slice(0, 4).map(c => { shown.add(c.key); return row(c); }).join(""));
  if (G.level !== "none") h += group("Fungal overgrowth (SIFO)", navRow({ label: G.level === "high" ? "High suspicion: raise it now" : "Worth asking about", sub: `${G.j.length + G.h.length} signs line up. The app can't confirm it.`, act: "push", attrs: `data-k="insight" data-id="sifo-watch"` }));
  const said = new Set(s ? W.causes.flatMap(c => c.names || []) : []);
  const rest = W.live.filter(c => !shown.has(c.key) && !c.sign).sort((a, b) => b.w - a.w).filter(c => { const n = c.names || []; if (n.length && n.every(x => said.has(x))) return false; n.forEach(x => said.add(x)); return true; });
  const big = rest.filter(c => c.w >= 2), small = rest.filter(c => c.w < 2).slice(0, 8);
  if (big.length) h += group("Higher-risk changes", big.map(row).join(""));
  if (small.length) h += group("Smaller changes, just noted", small.map(c => `<div class="row"><span class="row-main"><span class="row-label">${esc(wLead(c))}</span><span class="row-sub">${esc(c.text[0].toUpperCase() + c.text.slice(1))}</span></span></div>`).join(""), "No action needed. The app remembers these in case your gut gets worse.");
  if (!rest.length && !shown.size) h += group("Changes", `<div class="row"><span class="row-sub">Nothing stands out in the last few weeks.</span></div>`);
  h += group("", `<div class="row prose">The app compares your last few days with the weeks before: foods, supplements, medicines, meal times, sleep, stress, bowel movements and breath readings. It can only see what you log. This isn't medical advice. Get medical care promptly for blood in your stool, black stools, fever, repeated vomiting, severe pain or losing weight without trying.</div>`);
  return h;
}
const watchNav = () => { const W = watchAt(); return navRow({ label: "Relapse watch", sub: W.level >= 2 ? esc(slideWords(W).title) : W.level === 1 ? `Heads-up: ${esc(wLower(wLead(W.heads[0])))}` : W.slide.good ? "Holding steady" : "What changed lately", act: "push", attrs: `data-k="watch"` }); };

document.addEventListener("click", e => {
  const t = e.target.closest("[data-act]");
  if (!t) return;
  const v = t.dataset.v, date = UI.date;
  const save = f => { const d = touchDay(date), c = d.check ||= {}; f(c); for (const k of Object.keys(c)) if (c[k] == null || (Array.isArray(c[k]) && !c[k].length)) delete c[k]; if (!Object.keys(c).length) delete d.check; wMemo = {}; haptic(); commitDay(date, true); };
  switch (t.dataset.act) {
    case "wCrave": save(c => { c.crave = c.crave === Number(v) ? null : Number(v); }); break;
    case "wSweet": save(c => { c.sweets = c.sweets === v ? null : v; }); break;
    case "wEv": save(c => { const ev = c.ev || []; c.ev = ev.includes(v) ? ev.filter(x => x !== v) : [...ev, v]; }); break;
    case "wDone": S.profile.watchSeen = { ...wSeen(), [t.dataset.key]: todayStr() }; Store.saveProfile(); haptic(); render(); toast("Noted. It stays in Insights, under Relapse watch."); break;
  }
});

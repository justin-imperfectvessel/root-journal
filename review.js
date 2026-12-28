/* Case File — making the journal answer questions.
   1. Your plan: the protocol or food test you're on, how it's going and when it will be judged (top of Today).
   2. Weekly review: one card a week — better or worse, the one thing that stood out, the one thing to do next.
   3. Food tests: 3 days without a food, 3 days with it, 1 day without, then a verdict.
   4. Visit prep: what changed since your last naturopath visit, what you tried, and questions to ask.
   Loaded after insights.js, protocheck.js and foodcheck.js; shares their global scope. */

const dayN = (a, b) => Math.round((parseD(b) - parseD(a)) / 864e5);
const shortDate = d => fmtDate(d, { month: "short", day: "numeric" });
const wkDay = d => fmtDate(d, { weekday: "short" });
const changeWord = (diff, unit = "") => Math.abs(diff) < 0.5 ? "about the same" : `${diff < 0 ? "down" : "up"} ${r1(Math.abs(diff))}${unit}`;
function vals(a, b, f) { const v = []; for (let d = a; d <= b; d = addDays(d, 1)) { const x = f(S.days[d], d); if (x != null && !Number.isNaN(x)) v.push(x); } return v; }
const symVal = k => day => { const v = day && day.symptoms && day.symptoms[k]; return typeof v === "number" ? v : null; };
const breathMax = gas => day => { const v = ((day && day.breath) || []).map(r => num(r[gas])).filter(x => x != null); return v.length ? Math.max(...v) : null; };

// ---------- 3. food tests ----------
const FT_PLAN = ["out", "out", "out", "in", "in", "in", "out"]; // day 7 catches a reaction that shows up a day late
const FT_PRESETS = [
  ["garlic", "Garlic", "garlic", "about one clove, cooked into one meal"],
  ["onion", "Onion", "\\bonions?\\b|shallots?|\\bleeks?\\b", "about a quarter of an onion, cooked into one meal"],
  ["wheat", "Wheat (bread or pasta)", "wheat|\\bbread\\b|pasta|couscous|\\bflour\\b", "2 slices of regular bread or a cup of cooked pasta"],
  ["lactose", "Milk (lactose)", "\\bmilk\\b|yogh?urt|ice cream|ricotta|cottage cheese", "a cup of regular milk"],
  ["fructose", "Fruit sugar (apple, honey)", "\\bapples?\\b|\\bpears?\\b|mango|honey|agave", "1 apple or a tablespoon of honey"],
  ["legumes", "Beans and lentils", "\\bbeans?\\b|lentils?|chickpeas?|hummus", "half a cup, cooked"],
  ["oats", "Oats", "\\boats?\\b|oatmeal|granola|porridge", "half a cup, dry"],
  ["cruciferous", "Broccoli and cabbage family", "broccoli|cabbage|cauliflower|kale|brussels", "a cup, cooked"],
  ["sweetener", "Sugar alcohols", "sorbitol|xylitol|erythritol|maltitol|mannitol|sugar[- ]free", "a sugar-free gum or candy"],
  ["coffee", "Coffee", "coffee|espresso", "your usual cup"],
];
// things that look like a test food but aren't
const FT_NOT = /lactose[- ]free|(almond|coconut|rice|oat|soy|cashew|hemp) milk|milk,? (almond|coconut|rice|oat|soy)|green beans?|string beans?|coffee beans?|cocoa beans?|vanilla beans?|garlic[- ]infused/gi;
const ftRe = t => new RegExp(t.re, "i");
function ftMatches(t, day, map = lib()) {
  if (!day) return [];
  const re = ftRe(t);
  return dayFoodItems(day, map).filter(it => re.test([it.name, it.usdaName, it.ingredients].filter(Boolean).join(" ").replace(FT_NOT, " "))).map(it => it.name);
}
const foodTests = () => S.profile.foodTests || [];
const ftEnd = t => addDays(t.start, FT_PLAN.length - 1);
function ftStatus(t, date = todayStr()) { return date < t.start ? "planned" : date > ftEnd(t) ? "done" : "running"; }
const runningFoodTest = (date = todayStr()) => foodTests().find(t => ftStatus(t, date) !== "done");
// had the food on a day: your answer first, then the food log
function ftHad(t, date, map) {
  const a = (t.log || {})[date];
  if (a) return a;
  return ftMatches(t, S.days[date], map).length ? "y" : null;
}
function foodTestResult(t) {
  const map = lib(), T = thresholds(), today = todayStr();
  const ds = FT_PLAN.map((_, i) => addDays(t.start, i)), outD = ds.filter((_, i) => FT_PLAN[i] === "out"), inD = ds.slice(3, 7);
  const st = ftStatus(t), day = st === "planned" ? 0 : Math.min(FT_PLAN.length, dayN(t.start, today) + 1);
  const r = { st, day, verdict: st === "planned" ? "planned" : "running", title: "", text: "", lines: [], slips: [] };
  // slips: the food on a day meant to be without it
  for (const d of [ds[0], ds[1], ds[2], ds[6]]) if (d <= today && ftHad(t, d, map) === "y") r.slips.push(`${wkDay(d)}${(ftMatches(t, S.days[d], map)[0] ? ` (${ftMatches(t, S.days[d], map)[0]})` : "")}`);
  const had = [ds[3], ds[4], ds[5]].filter(d => ftHad(t, d, map) === "y").length;
  // judge on day 7 once it's logged, or after it
  const ready = st === "done" || (st === "running" && day === FT_PLAN.length && dayScore(S.days[ds[6]]) != null);
  if (!ready) { r.title = st === "planned" ? `Starts ${shortDate(t.start)}` : `Day ${day} of ${FT_PLAN.length}`; return r; }
  const base = vals(ds[0], ds[2], dayScore), test = vals(ds[3], ds[6], dayScore);
  if (had < 2) { r.verdict = "loose"; r.title = "Not enough to judge"; r.text = `You had ${t.label.toLowerCase()} on ${had} of the 3 test days. It needs at least 2 to judge.`; return r; }
  if (base.length < 2 || test.length < 2) { r.verdict = "few"; r.title = "Not enough logged"; r.text = "Too few days had a gut rating or symptoms to compare. Rate each day during the test."; return r; }
  const sDiff = mean(test) - mean(base);
  r.lines.push(`Day score ${r1(mean(base))} without → ${r1(mean(test))} with`);
  const syms = S.profile.symptoms.map(s => { const a = vals(ds[0], ds[2], symVal(s.k)), b = vals(ds[3], ds[6], symVal(s.k)); return a.length >= 2 && b.length >= 2 ? { name: s.name, a: mean(a), b: mean(b), diff: mean(b) - mean(a) } : null; })
    .filter(Boolean).sort((x, y) => y.diff - x.diff);
  const symHits = syms.filter(x => x.diff >= 2);
  syms.filter(x => Math.abs(x.diff) >= 1).slice(0, 3).forEach(x => r.lines.push(`${x.name} ${r1(x.a)} → ${r1(x.b)}`));
  let breathHit = false;
  for (const [g, nm] of [["h2", "Hydrogen"], ["ch4", "Methane"]]) {
    const a = vals(ds[0], ds[2], breathMax(g)), b = vals(ds[3], ds[6], breathMax(g));
    if (a.length && b.length) { r.lines.push(`${nm} peak ${r1(mean(a))} → ${r1(mean(b))}`); if (mean(b) - mean(a) >= T.rise) breathHit = true; }
  }
  const name = t.label.toLowerCase();
  if (sDiff >= 1.5 || symHits.length || breathHit) {
    r.verdict = "reacts"; r.title = `You seem to react to ${name}`;
    r.text = symHits.length ? `${symHits[0].name} rose from ${r1(symHits[0].a)} to ${r1(symHits[0].b)} on the days you had it.` : breathHit ? "Your breath readings rose on the days you had it." : `Your day score rose from ${r1(mean(base))} to ${r1(mean(test))} on the days you had it.`;
  } else if (sDiff <= 0.5 && !syms.some(x => x.diff >= 1)) {
    r.verdict = "fine"; r.title = `${t.label} seems fine for you`; r.text = sDiff <= -0.5 ? `If anything, you did better on the days you had it (day score ${r1(mean(base))} without, ${r1(mean(test))} with).` : `No real change on the days you had it (day score ${r1(mean(base))} without, ${r1(mean(test))} with).`;
  } else {
    r.verdict = "unclear"; r.title = "No clear answer"; r.text = `A small change (day score ${r1(mean(base))} without, ${r1(mean(test))} with). Run it again for a firmer answer.`;
  }
  if (r.slips.length) r.text += ` It also showed up on a day meant to be without it (${r.slips.join(", ")}), which blurs the comparison.`;
  return r;
}
const FT_TONE = { reacts: "bad", fine: "good", unclear: "warn" };
function ftTodayText(t, date) {
  const i = dayN(t.start, date);
  if (i < 0) return `Starts ${shortDate(t.start)}. Days 1-3 skip it, days 4-6 have it, day 7 skip it.`;
  return FT_PLAN[i] === "in" ? `Today: have ${t.label.toLowerCase()}, ${t.portion || "a normal portion"}.` : `Today: skip ${t.label.toLowerCase()}. Check labels and sauces for it.`;
}
function ftDaysHtml(t, date) {
  const map = lib();
  return `<div class="row ft-days">${FT_PLAN.map((k, i) => {
    const d = addDays(t.start, i), h = d <= todayStr() ? ftHad(t, d, map) : null;
    const off = (k === "in" && h === "n") || (k === "out" && h === "y");
    return `<span class="ft-day ${k} ${d === date ? "now" : ""} ${off ? "off" : ""}" title="${esc(fmtDate(d))}"><b>${esc(wkDay(d).slice(0, 2))}</b><i>${k === "in" ? "Have" : "Skip"}</i></span>`;
  }).join("")}</div>`;
}
// the test on Today: what to do, and did you
function ftCardRows(t, date) {
  const i = dayN(t.start, date), map = lib();
  if (i < 0 || i >= FT_PLAN.length) return "";
  const k = FT_PLAN[i], log = (t.log || {})[date], auto = ftMatches(t, S.days[date], map);
  const opts = k === "in" ? [["y", "Had it"], ["n", "Didn't"]] : [["n", "Skipped it"], ["y", "Had some"]];
  const cur = log || (auto.length ? "y" : "");
  return `<div class="row ft-today"><span class="row-main"><span class="row-label">${esc(ftTodayText(t, date))}</span>${auto.length ? `<span class="row-sub">In your log: ${esc(auto.join(", "))}</span>` : ""}</span></div>
    <div class="row field-row"><span class="row-label">${k === "in" ? "Did you have it?" : "Did you skip it?"}</span>${seg("Did you have it", opts, cur, "ftLog", `data-id="${t.id}" data-d="${date}"`)}</div>`;
}
function startFoodTest(t) {
  const today = todayStr(), map = lib();
  // if it's already in today's log, start tomorrow so the first skip day is clean
  const start = ftMatches(t, S.days[today], map).length ? addDays(today, 1) : today;
  const ft = { id: newId(), key: t.key, label: t.label, re: t.re, portion: t.portion, start, log: {} };
  S.profile.foodTests = [...foodTests(), ft];
  Store.saveProfile(); haptic(); render();
  toast(`${ft.label} test starts ${start === today ? "today" : "tomorrow"}`, { label: "Undo", fn: () => { S.profile.foodTests = foodTests().filter(x => x.id !== ft.id); Store.saveProfile(); render(); } });
}
function viewFoodTests() {
  const map = lib(), run = runningFoodTest();
  let h = largeTitle("Food tests", "One food, one week, one answer");
  if (run) h += group("Running now", navRow({ label: `${esc(run.label)} test`, sub: esc(foodTestResult(run).title), act: "push", attrs: `data-k="foodtest" data-id="${run.id}"` }));
  h += group("How it works", `<div class="row prose">Days 1 to 3 you skip the food, days 4 to 6 you have a normal portion each day, and day 7 you skip it again to catch a late reaction. Keep everything else as steady as you can and rate your gut each day. On day 7 the app compares the days without it to the days with it.</div>`,
    "One run is a strong hint, not proof. Two runs that agree are close to an answer. This is how FODMAP and Low Fermentation reintroduction is usually done.");
  if (!run) {
    const foods = S.profile.library.filter(i => i.cat === "food" && !i.hidden);
    const used = re => foods.filter(f => re.test([f.name, f.usdaName, f.ingredients].filter(Boolean).join(" ").replace(FT_NOT, " "))).map(f => f.name);
    h += group("Pick a food to test", FT_PRESETS.map(([key, label, re, portion]) => {
      const inMine = used(new RegExp(re, "i")), last = [...foodTests()].reverse().find(t => t.key === key), lr = last && foodTestResult(last);
      return `<button type="button" class="row nav" data-act="ftStart" data-key="${key}"><span class="row-main"><span class="row-label">${esc(label)}</span><span class="row-sub">${lr && lr.st === "done" ? `Last test: ${esc(lr.title.toLowerCase())} · ` : ""}${inMine.length ? `In ${inMine.length} of your foods: ${esc(inMine.slice(0, 3).join(", "))}${inMine.length > 3 ? "…" : ""}` : `Portion: ${esc(portion)}`}</span></span>${icon("plus", "chev")}</button>`;
    }).join("") + `<form class="row add-row" data-act="ftCustom"><input id="ft-custom" name="name" placeholder="Another food, e.g. avocado" autocomplete="off" enterkeyhint="go" list="dl-ft"><button class="textbtn strong" type="submit">Start</button></form>
      <datalist id="dl-ft">${foods.map(f => `<option value="${esc(f.name)}">`).join("")}</datalist>`,
      "Pick one at a time. Don't start new supplements or protocols during the week, so the food is the only change.");
  }
  const past = foodTests().filter(t => ftStatus(t) === "done").reverse();
  if (past.length) h += group("Results", past.map(t => { const r = foodTestResult(t); return navRow({ label: `${esc(t.label)} · ${esc(shortDate(t.start))}`, sub: `<span class="ft-verdict ${FT_TONE[r.verdict] || ""}">${esc(r.title)}</span>`, act: "push", attrs: `data-k="foodtest" data-id="${t.id}"` }); }).join(""));
  return h;
}
function viewFoodTest(pg) {
  const t = foodTests().find(x => x.id === pg.id);
  if (!t) return `<div class="spacer"></div>` + group("", `<div class="row"><span class="row-sub">This test was deleted.</span></div>`);
  const r = foodTestResult(t), today = todayStr();
  if (r.st === "done" && !t.seen) { t.seen = true; Store.saveProfile(); } // seen: drops off Today
  let h = `<div class="detail-head" id="large-title"><h1>${esc(t.label)} test</h1><div class="tagline"><span class="tag">${esc(shortDate(t.start))} – ${esc(shortDate(ftEnd(t)))}</span>${(() => { const fin = r.st === "done" || !["running", "planned"].includes(r.verdict); return `<span class="status ${fin ? "ended" : r.st === "running" ? "active" : "planned"}">${fin ? "done" : r.st}</span>`; })()}</div></div>`;
  if (r.verdict !== "running" && r.verdict !== "planned") h += group("Result", `<div class="row verdict ${FT_TONE[r.verdict] || ""}"><span class="row-main"><span class="row-label strong">${esc(r.title)}</span><span class="row-sub">${esc(r.text)}</span></span></div>` +
    r.lines.map(l => `<div class="row"><span class="row-label">${esc(l)}</span></div>`).join(""),
    r.verdict === "reacts" ? `Keep ${t.label.toLowerCase()} out for now, and run the test again in a few weeks to confirm. Bring it to your naturopath.` : r.verdict === "fine" ? "You can likely keep it in. If you're on a strict diet, it's a food you may be able to bring back." : "");
  h += group("The week", ftDaysHtml(t, today) + (r.st === "running" && today >= t.start ? ftCardRows(t, today) : `<div class="row"><span class="row-sub">${esc(ftTodayText(t, today))}</span></div>`),
    r.slips.length ? `It showed up on a day meant to be without it: ${esc(r.slips.join(", "))}.` : "Answers come from your ticks here, or from your food log when you don't tick.");
  if (r.st === "done") h += group("", `<button type="button" class="row action" data-act="ftStart" data-key="${esc(t.key || "")}" data-from="${t.id}">${icon("plus", "lead")}<span class="row-label">Run it again</span></button>`);
  h += group("", `<button type="button" class="row action destructive" data-act="ftDelete" data-id="${t.id}"><span class="row-label">Delete this test</span></button>`);
  return h;
}

// ---------- 1. your plan, on Today ----------
function planRows(date) {
  const map = lib(), rows = [];
  for (const p of activeProtocols(date)) {
    const len = p.end ? dayN(p.start, p.end) + 1 : null, n = dayN(p.start, date) + 1;
    const label = `<b>${esc(p.name)}</b> · day ${n}${len ? ` of ${len}` : ""}`;
    const sub = [];
    if (p.experiment) {
      const r = experimentResult(p);
      sub.push(r.verdict === "running" ? `First result around day 10 (${esc(shortDate(addDays(p.start, 9)))})` : esc(r.text));
      if (r.adherence != null && n >= 3) sub.push(`followed ${Math.round(r.adherence * 100)}%`);
    } else {
      const s = protocolStats(p);
      if (s.base.mean != null && s.late.n >= 3) sub.push(`Day score ${r1(s.base.mean)} before → ${r1(s.late.mean)} this week (${changeWord(s.late.mean - s.base.mean)})`);
      else if (s.base.mean == null) sub.push("No logs from before it started to compare with");
      else sub.push("Rate your gut daily so it can be compared");
      if (LOWFERM.test(protoText(p, map))) {
        let foods = 0, fit = 0;
        for (let d = p.start; d <= date; d = addDays(d, 1)) { const c = dayLfd(S.days[d], map); foods += c.n; fit += c.ok; }
        if (foods) sub.push(`${Math.round(fit / foods * 100)}% of foods fit`);
      } else if (s.adherence != null && n >= 3) sub.push(`followed ${Math.round(s.adherence * 100)}%`);
      const call = s.relapse ? "came back after stopping" : s.improved ? "working so far" : s.worse ? "worse so far" : s.flat ? "no clear change so far" : "";
      sub.push(call ? `Check says: ${call}` : p.end ? `Verdict ${esc(shortDate(p.end))}` : n < 14 ? `First read ${esc(shortDate(addDays(p.start, 13)))}` : "");
    }
    rows.push(navRow({ label, sub: sub.filter(Boolean).join(" · "), act: "push", attrs: p.experiment ? `data-k="insight" data-id="${esc(p.experiment.insight)}"` : `data-k="protocheck" data-id="${p.id}"`, cls: "plan-row" }));
  }
  const ft = runningFoodTest(date);
  if (ft && ft.start <= date) {
    const r = foodTestResult(ft);
    rows.push(navRow({ label: `<b>${esc(ft.label)} test</b> · day ${dayN(ft.start, date) + 1} of ${FT_PLAN.length}`, sub: r.verdict !== "running" ? esc(r.title) : `Result ${esc(shortDate(ftEnd(ft)))}`, act: "push", attrs: `data-k="foodtest" data-id="${ft.id}"`, cls: "plan-row" }) + ftDaysHtml(ft, date) + ftCardRows(ft, date));
  } else if (ft) rows.push(navRow({ label: `<b>${esc(ft.label)} test</b> starts ${esc(shortDate(ft.start))}`, sub: "Days 1-3 skip it, days 4-6 have it, day 7 skip it", act: "push", attrs: `data-k="foodtest" data-id="${ft.id}"`, cls: "plan-row" }));
  // a test that just finished, until you've looked at it
  for (const t of foodTests()) {
    if (ftStatus(t, date) !== "done" || dayN(ftEnd(t), date) > 4 || t.seen) continue;
    const r = foodTestResult(t);
    rows.push(navRow({ label: `<b>${esc(t.label)} test done</b>`, sub: `<span class="ft-verdict ${FT_TONE[r.verdict] || ""}">${esc(r.title)}</span>`, act: "push", attrs: `data-k="foodtest" data-id="${t.id}"`, cls: "plan-row" }));
  }
  const v = S.profile.visit || {};
  if (v.next && v.next >= date && dayN(date, v.next) <= 3) rows.push(navRow({ label: `<b>Naturopath visit ${v.next === date ? "today" : wkDay(v.next)}</b>`, sub: "Your notes and questions are ready", act: "push", attrs: `data-k="visit"`, cls: "plan-row" }));
  return rows;
}
function planHtml(date) {
  const rows = planRows(date);
  if (!rows.length) {
    if (!Object.keys(S.days).length) return "";
    const top = buildInsights().list.find(x => !x.hidden && x.kind === "act" && x.spec && x.id !== "slide"); // the slide has its own card above
    return group("Your plan", (top ? navRow({ label: `Try next: ${esc(top.title)}`, sub: esc(top.summary), act: "push", attrs: `data-k="insight" data-id="${esc(top.id)}"` }) : "") +
      navRow({ label: "Test a food", sub: "A week-long test that gives a clear answer about one food", act: "push", attrs: `data-k="foodtests"` }),
      "Nothing running. One thing at a time gives the clearest answers.", "plan-group");
  }
  return group("Your plan", rows.join(""), "", "plan-group");
}

// ---------- 2. weekly review ----------
const weekStart = date => addDays(date, -((parseD(date).getDay() + 6) % 7)); // Monday
function weekReview(mon) {
  const sun = addDays(mon, 6), pm = addDays(mon, -7), ps = addDays(mon, -1), today = todayStr(), end = sun < today ? sun : today;
  const map = lib(), T = thresholds();
  const sc = vals(mon, end, dayScore), pc = vals(pm, ps, dayScore);
  const R = { mon, sun, partial: end < sun, logged: sc.length, days: dayN(mon, end) + 1, stats: [], head: "", sub: "", stood: null, next: null };
  const cur = mean(sc), prev = pc.length >= 3 ? mean(pc) : null;
  if (sc.length < 3) { R.head = "Not enough logged to review"; R.sub = `${sc.length} of ${R.days} days have a gut rating or symptoms. Three is enough for a review.`; }
  else if (prev == null) { R.head = `Day score ${r1(cur)} (0 is best)`; R.sub = `${sc.length} of ${R.days} days logged. Next week's review can compare with this one.`; }
  else {
    const d = cur - prev;
    R.head = d <= -0.7 ? "Better than the week before" : d >= 0.7 ? "Harder than the week before" : "About the same as the week before";
    R.sub = `Day score ${r1(prev)} → ${r1(cur)} (0 is best) · ${sc.length} of ${R.days} days logged`;
    R.tone = d <= -0.7 ? "good" : d >= 0.7 ? "bad" : "";
  }
  const cands = [];
  // symptoms that moved
  for (const s of S.profile.symptoms) {
    const a = vals(pm, ps, symVal(s.k)), b = vals(mon, end, symVal(s.k));
    if (a.length >= 2 && b.length >= 2) { const d = mean(b) - mean(a); if (Math.abs(d) >= 1) { R.stats.push([d < 0 ? "Better" : "Worse", `${s.name} ${r1(mean(a))} → ${r1(mean(b))}`]); if (Math.abs(d) >= 1.5) cands.push([2 + Math.abs(d), `${s.name} ${d < 0 ? "eased" : "rose"}, ${r1(mean(a))} → ${r1(mean(b))}.`]); } }
  }
  // bowel movements
  const kb = completeBMs(pm, ps), kc = completeBMs(mon, end);
  if (kc) { R.stats.push(["BMs", `${r1(kc.perWeek)} complete a week${kb ? ` (was ${r1(kb.perWeek)})` : ""}`]); if (kb && Math.abs(kc.perWeek - kb.perWeek) >= 1) cands.push([2.5, `Complete bowel movements went from ${r1(kb.perWeek)} to ${r1(kc.perWeek)} a week.`]); }
  // food: Low Fermentation fit, and whether ✕ days went worse
  let foods = 0, fit = 0; const bad = [], good = [], avoided = {};
  for (let d = mon; d <= end; d = addDays(d, 1)) {
    const c = dayLfd(S.days[d], map); if (!c.n) continue;
    foods += c.n; fit += c.ok;
    const s = [dayScore(S.days[d]), dayScore(S.days[addDays(d, 1)])].filter(x => x != null);
    if (c.avoid) { c.avoidNames.forEach(x => { avoided[x] = (avoided[x] || 0) + 1; }); if (s.length) bad.push(mean(s)); } else if (s.length) good.push(mean(s));
  }
  if (foods) R.stats.push(["Food", `${Math.round(fit / foods * 100)}% of foods fit the Low Fermentation Diet`]);
  const topAvoid = Object.entries(avoided).sort((a, b) => b[1] - a[1]).map(x => x[0]).slice(0, 2);
  if (bad.length >= 2 && good.length >= 2 && mean(bad) - mean(good) >= 1) cands.push([3 + mean(bad) - mean(good), `Days with a ✕ food${topAvoid.length ? ` (${topAvoid.join(", ")})` : ""} and the day after averaged ${r1(mean(bad))}, against ${r1(mean(good))} on the others.`]);
  // breath
  for (const [g, nm] of [["h2", "Hydrogen"], ["ch4", "Methane"]]) {
    const a = vals(pm, ps, breathMax(g)), b = vals(mon, end, breathMax(g));
    if (b.length) R.stats.push(["Breath", `${nm} peak ${r1(mean(b))}${a.length ? ` (was ${r1(mean(a))})` : ""}`]);
    if (a.length && b.length && Math.abs(mean(b) - mean(a)) >= T.rise) cands.push([2.5, `${nm} ${mean(b) < mean(a) ? "fell" : "rose"}, ${r1(mean(a))} → ${r1(mean(b))} at its daily peak.`]);
  }
  // the hardest day, with your note if you left one
  if (sc.length >= 3) {
    let worst = null;
    for (let d = mon; d <= end; d = addDays(d, 1)) { const s = dayScore(S.days[d]); if (s != null && (!worst || s > worst.s)) worst = { d, s }; }
    if (worst && worst.s >= cur + 2) { const note = (S.days[worst.d].notes || "").trim(); cands.push([1.5, `Your hardest day was ${wkDay(worst.d)} (${r1(worst.s)}).${note ? ` You noted: "${note.length > 90 ? note.slice(0, 88) + "…" : note}"` : ""}`]); }
  }
  // a food test that finished this week
  for (const t of foodTests().filter(t => ftEnd(t) >= mon && ftEnd(t) <= sun)) {
    const r = foodTestResult(t); if (FT_TONE[r.verdict]) cands.push([5, `${r.title}. ${r.text}`, `data-k="foodtest" data-id="${t.id}"`]);
  }
  // a slide from the best stretch, with what changed just before it
  const W = sc.length >= 3 ? watchAt(end) : null, slid = W && W.level >= 2;
  if (slid) cands.push([6, `Down from your best stretch (day score ${r1(W.slide.best.m)}). ${slideWords(W).what}`, `data-k="watch"`]);
  else if (W && W.heads[0]) cands.push([2.2, `${wLead(W.heads[0])}: ${W.heads[0].text}.`, `data-k="watch"`]);
  cands.sort((a, b) => b[0] - a[0]);
  if (cands[0]) R.stood = { text: cands[0][1], attrs: cands[0][2] };
  // next: one thing
  const nxt = [];
  const ft = foodTests().find(t => ftStatus(t, addDays(sun, 1)) !== "done" && ftEnd(t) > sun);
  if (ft) nxt.push([6, `Finish the ${ft.label.toLowerCase()} test: result on ${shortDate(ftEnd(ft))}.`, `data-k="foodtest" data-id="${ft.id}"`]);
  const react = foodTests().filter(t => ftEnd(t) >= mon && ftEnd(t) <= sun && foodTestResult(t).verdict === "reacts")[0];
  if (react) nxt.push([5, `Keep ${react.label.toLowerCase()} out, and see if the next weeks stay calmer.`, `data-k="foodtest" data-id="${react.id}"`]);
  for (const p of activeProtocols(sun)) {
    if (p.experiment) continue;
    const s = protocolStats(p);
    if (s.adherence != null && s.adherence < 0.6 && dayN(p.start, end) >= 6) nxt.push([4.5, `Tick ${p.name}'s checklist daily. It's been followed on ${Math.round(s.adherence * 100)}% of days, too few for the check to judge it.`, `data-k="protocheck" data-id="${p.id}"`]);
    else if (p.end && p.end > sun) nxt.push([4, `Keep going with ${p.name}. Its verdict is due ${shortDate(p.end)}.`, `data-k="protocheck" data-id="${p.id}"`]);
    else if (dayN(p.start, sun) < 13) nxt.push([3.9, `Keep ${p.name} steady until its first read on ${shortDate(addDays(p.start, 13))}, and avoid starting anything else.`, `data-k="protocheck" data-id="${p.id}"`]);
    else if (s.improved) nxt.push([3.2, `Stay the course with ${p.name}. It's working so far.`, `data-k="protocheck" data-id="${p.id}"`]);
    else nxt.push([3.1, `${p.name} has run ${dayN(p.start, sun) + 1} days. Open its check to decide whether to keep it.`, `data-k="protocheck" data-id="${p.id}"`]);
  }
  if (slid && (W.causes[0] || W.signs[0])) nxt.push([5.5, (W.causes[0] || W.signs[0]).act, `data-k="watch"`]);
  if (sc.length < 5) nxt.push([3.5, "Rate your gut on at least 5 days, so the next review can compare properly."]);
  const v = S.profile.visit || {};
  if (v.next && v.next > sun && dayN(sun, v.next) <= 7) nxt.push([3.8, `Your naturopath visit is ${fmtDate(v.next, { weekday: "long" })}. Your notes and questions are ready.`, `data-k="visit"`]);
  if (!nxt.length && !activeProtocols(sun).length) {
    const top = buildInsights().list.find(x => !x.hidden && x.kind === "act" && x.spec && !x.exp && x.id !== "slide");
    if (top) nxt.push([3, `Try the ${top.spec.name} (${top.spec.days} days). ${top.title}.`, `data-k="insight" data-id="${esc(top.id)}"`]);
    else if (!runningFoodTest()) nxt.push([2, "Test one food this week for a clear yes or no.", `data-k="foodtests"`]);
  }
  nxt.sort((a, b) => b[0] - a[0]);
  if (nxt[0]) R.next = { text: nxt[0][1], attrs: nxt[0][2] };
  return R;
}
const weekRange = R => `${shortDate(R.mon)} – ${shortDate(R.sun)}`;
function weekRows(R, full) {
  const link = (lbl, x) => x.attrs ? navRow({ label: lbl, sub: esc(x.text), act: "push", attrs: x.attrs, cls: "wk-row" }) : `<div class="row wk-row"><span class="row-main"><span class="row-label">${lbl}</span><span class="row-sub">${esc(x.text)}</span></span></div>`;
  return `<div class="row verdict ${R.tone || ""}"><span class="row-main"><span class="row-label strong">${esc(R.head)}</span><span class="row-sub">${esc(R.sub)}</span></span></div>` +
    (full ? R.stats.map(([k, v]) => `<div class="row why-row"><span class="src">${esc(k)}</span><span class="row-label">${esc(v)}</span></div>`).join("") : "") +
    (R.stood ? link("What stood out", R.stood) : "") + (R.next ? link(R.partial ? "Next" : "Next week", R.next) : "");
}
// the card on Today: Sunday to Tuesday, for the week that's ending or just ended
function weekCardHtml(date) {
  if (date !== todayStr()) return "";
  const wd = parseD(date).getDay();
  if (![0, 1, 2].includes(wd)) return "";
  const mon = wd === 0 ? weekStart(date) : addDays(weekStart(date), -7);
  if ((S.profile.weekSeen || "") === mon) return "";
  const R = weekReview(mon);
  if (!R.logged) return "";
  return group(`Your week <span class="gh-meta">${esc(weekRange(R))}</span>`, weekRows(R, false) +
    `<div class="row wk-actions"><button type="button" class="textbtn" data-act="push" data-k="weeks">All weeks</button><button type="button" class="textbtn" data-act="ciCopy">Copy for AI</button><button type="button" class="textbtn strong" data-act="weekSeen" data-mon="${mon}">Got it</button></div>`, "Copy for AI gives you a two-week check-in to paste into an AI chat. That AI will see your health details and notes.", "week-card");
}
function viewWeeks() {
  let h = largeTitle("Weekly reviews", "Each week against the one before");
  const first = Object.keys(S.days).sort()[0];
  if (!first) return h + group("", `<div class="row"><span class="row-sub">Reviews appear once you've logged a few days.</span></div>`);
  h += group("", navRow({ label: "Weekly AI check-in", sub: "Copy the last two weeks for a second opinion", act: "push", attrs: `data-k="checkin"` }));
  let mon = weekStart(todayStr()), n = 0;
  while (mon >= weekStart(first) && n < 12) {
    const R = weekReview(mon);
    if (R.logged) h += group(`${R.partial ? "This week so far" : esc(weekRange(R))}`, weekRows(R, true));
    mon = addDays(mon, -7); n++;
  }
  return h + `<p class="footnote">Day scores run 0 (best) to 10. Each week runs Monday to Sunday and is compared with the week before.</p>`;
}

// ---------- 4. visit prep ----------
function visitPrep() {
  const v = S.profile.visit || {}, today = todayStr(), map = lib(), T = thresholds();
  const from = v.last && v.last < today ? v.last : addDays(today, -30);
  const recentFrom = dayN(from, today) >= 14 ? addDays(today, -13) : from;
  const P = { from, changes: [], tried: [], stood: [], qs: [] };
  const a = vals(addDays(from, -14), addDays(from, -1), dayScore), b = vals(recentFrom, today, dayScore);
  if (a.length >= 3 && b.length >= 3) { const d = mean(b) - mean(a); P.headline = d <= -0.7 ? "Better overall" : d >= 0.7 ? "Worse overall" : "About the same overall"; P.changes.push(["Day score", `${r1(mean(a))} around my last visit → ${r1(mean(b))} lately (0 is best)`]); P.tone = d <= -0.7 ? "good" : d >= 0.7 ? "bad" : ""; }
  else if (b.length >= 3) P.changes.push(["Day score", `${r1(mean(b))} lately (0 is best), ${b.length} days logged`]);
  for (const s of S.profile.symptoms) {
    const x = vals(addDays(from, -14), addDays(from, -1), symVal(s.k)), y = vals(recentFrom, today, symVal(s.k));
    if (x.length >= 2 && y.length >= 2 && Math.abs(mean(y) - mean(x)) >= 1) P.changes.push([mean(y) < mean(x) ? "Better" : "Worse", `${s.name} ${r1(mean(x))} → ${r1(mean(y))}`]);
  }
  const kb = completeBMs(addDays(from, -14), addDays(from, -1)), kc = completeBMs(recentFrom, today);
  if (kc) P.changes.push(["BMs", `${r1(kc.perWeek)} complete a week${kb ? ` (was ${r1(kb.perWeek)})` : ""}`]);
  for (const [g, nm] of [["h2", "Hydrogen"], ["ch4", "Methane"]]) {
    const x = vals(addDays(from, -21), addDays(from, -1), breathMax(g)), y = vals(recentFrom, today, breathMax(g));
    if (y.length) P.changes.push(["Breath", `${nm} daily peak ${r1(mean(y))}${x.length ? ` (was ${r1(mean(x))})` : ""}`]);
  }
  // what you tried since
  for (const p of S.profile.protocols.filter(p => p.start && p.start <= today && (!p.end || p.end >= from))) {
    const c = protocolCheck(p);
    const when = `${shortDate(p.start)} – ${p.end ? shortDate(p.end) : "ongoing"}`;
    if (p.experiment) { const r = experimentResult(p); P.tried.push({ name: p.name, when, text: r.text, attrs: `data-k="insight" data-id="${esc(p.experiment.insight)}"` }); }
    else P.tried.push({ name: p.name, when, text: `${c.verdict.title}. ${c.verdict.text}`, attrs: `data-k="protocheck" data-id="${p.id}"` });
    c.qs.forEach(q => P.qs.push(/^(This|It) /.test(q) ? `About ${p.name}: ${q[0].toLowerCase()}${q.slice(1)}` : q));
  }
  for (const t of foodTests().filter(t => ftEnd(t) >= from)) {
    const r = foodTestResult(t);
    P.tried.push({ name: `${t.label} test`, when: `${shortDate(t.start)} – ${shortDate(ftEnd(t))}`, text: r.verdict === "running" || r.verdict === "planned" ? r.title : `${r.title}. ${r.lines[0] || ""}`, attrs: `data-k="foodtest" data-id="${t.id}"` });
    if (r.verdict === "reacts") P.qs.unshift(`My ${t.label.toLowerCase()} test suggests I react to it. Should I keep it out, and for how long?`);
    if (r.verdict === "fine") P.qs.push(`My ${t.label.toLowerCase()} test went fine. Can I bring it back for good?`);
    if (r.verdict === "unclear") P.qs.push(`My ${t.label.toLowerCase()} test was unclear. Is it worth running again?`);
  }
  // what stands out, from Insights
  const ins = buildInsights().list.filter(x => !x.hidden && (x.kind === "act" || x.kind === "ask")).slice(0, 2);
  ins.forEach(x => { P.stood.push({ text: `${x.title}. ${x.summary}`, attrs: `data-k="insight" data-id="${esc(x.id)}"` }); (x.ask || []).slice(0, 1).forEach(q => P.qs.push(q)); });
  const top = scoreDrivers(analyze().F).filter(r => r.pts > 0 && !NON_ROOT.has(r.d.id))[0];
  if (top && top.d.tests.length) P.qs.push(`The app ranks ${top.d.name.toLowerCase()} as my likeliest root cause. Would ${top.d.tests.slice(0, 2).map(x => x[0].toLowerCase() + x.slice(1)).join(" or ").replace(/\.$/, "")} help confirm it?`);
  if (!P.qs.length) P.qs.push("What should we focus on until my next visit?");
  P.qs = [...new Set(P.qs)].slice(0, 8);
  return P;
}
function visitText(P) {
  const L = [`Notes for my naturopath (since ${fmtDate(P.from, { month: "long", day: "numeric" })})`];
  if (P.headline) L.push("", P.headline + ".");
  if (P.changes.length) { L.push("", "What changed:"); P.changes.forEach(([k, v]) => L.push(`- ${k}: ${v}`)); }
  if (P.tried.length) { L.push("", "What I tried:"); P.tried.forEach(x => L.push(`- ${x.name} (${x.when}): ${x.text}`)); }
  if (P.stood.length) { L.push("", "What the app flagged:"); P.stood.forEach(x => L.push(`- ${x.text}`)); }
  const qs = P.qs.filter((_, i) => visitQOn(i));
  if (qs.length) { L.push("", "My questions:"); qs.forEach((q, i) => L.push(`${i + 1}. ${q}`)); }
  // it's your note to hand over, so it speaks as you
  return L.join("\n").replace(/\bYou're\b/g, "I'm").replace(/\byou're\b/g, "I'm").replace(/\bYour\b/g, "My").replace(/\byour\b/g, "my");
}
const visitQOn = i => (UI.visitQs && i in UI.visitQs ? UI.visitQs[i] : i < 3);
function viewVisit() {
  const v = S.profile.visit || {}, P = visitPrep();
  let h = largeTitle("Visit prep", "What to bring to your naturopath");
  h += group("Visits", `<label class="row field-row" for="vs-last"><span class="row-label">Last visit</span><input type="date" id="vs-last" data-act="visitDate" data-f="last" value="${esc(v.last || "")}" max="${todayStr()}"></label>
    <label class="row field-row" for="vs-next"><span class="row-label">Next visit</span><input type="date" id="vs-next" data-act="visitDate" data-f="next" value="${esc(v.next || "")}" min="${todayStr()}"></label>`,
    v.last ? `Comparing the 2 weeks around ${esc(fmtDate(P.from, { month: "short", day: "numeric" }))} with the last 2 weeks.` : "Without a last visit, this covers the last 30 days. A next visit shows a reminder on Today 3 days before.");
  h += group("What changed", (P.headline ? `<div class="row verdict ${P.tone || ""}"><span class="row-label strong">${esc(P.headline)}</span></div>` : "") +
    (P.changes.length ? P.changes.map(([k, x]) => `<div class="row why-row"><span class="src">${esc(k)}</span><span class="row-label">${esc(x)}</span></div>`).join("") : `<div class="row"><span class="row-sub">Not enough logged around then to compare.</span></div>`));
  if (P.tried.length) h += group("What you tried", P.tried.map(x => navRow({ label: `${esc(x.name)} <span class="gh-meta">${esc(x.when)}</span>`, sub: esc(x.text), act: "push", attrs: x.attrs })).join(""));
  if (P.stood.length) h += group("What the app flagged", P.stood.map(x => navRow({ label: esc(x.text), act: "push", attrs: x.attrs })).join(""));
  h += group("Questions to ask", P.qs.map((q, i) => `<label class="row check-q" for="vq-${i}"><input type="checkbox" id="vq-${i}" data-act="visitQ" data-i="${i}" ${visitQOn(i) ? "checked" : ""}><span class="row-label">${esc(q)}</span></label>`).join("") +
    `<button type="button" class="row action" data-act="copyVisit">${icon("plus", "lead")}<span class="row-label">Copy notes and ticked questions</span></button>`,
    "The top 3 are ticked. Tick the ones you want to bring, then copy them into your notes or a message.");
  return h + `<p class="footnote">Worked out on this phone from your journal. It organizes what to discuss and isn't medical advice.</p>`;
}

// ---------- events ----------
document.addEventListener("click", e => {
  const t = e.target.closest("[data-act]");
  if (!t) return;
  switch (t.dataset.act) {
    case "ftStart": {
      if (runningFoodTest()) { toast("Finish or delete the running test first"); break; }
      const from = t.dataset.from && foodTests().find(x => x.id === t.dataset.from);
      const pr = FT_PRESETS.find(x => x[0] === t.dataset.key);
      const spec = pr ? { key: pr[0], label: pr[1], re: pr[2], portion: pr[3] } : from ? { key: from.key, label: from.label, re: from.re, portion: from.portion } : null;
      if (spec) { if (page() && page().k === "foodtest") goBack(); startFoodTest(spec); }
      break;
    }
    case "ftLog": {
      const ft = foodTests().find(x => x.id === t.dataset.id); if (!ft) break;
      ft.log ||= {};
      if (ft.log[t.dataset.d] === t.dataset.v) delete ft.log[t.dataset.d]; else ft.log[t.dataset.d] = t.dataset.v;
      Store.saveProfile(); haptic(); render(); break;
    }
    case "ftDelete": {
      const ft = foodTests().find(x => x.id === t.dataset.id); if (!ft) break;
      S.profile.foodTests = foodTests().filter(x => x !== ft); Store.saveProfile(); goBack();
      toast(`${ft.label} test deleted`, { label: "Undo", fn: () => { S.profile.foodTests = [...foodTests(), ft]; Store.saveProfile(); render(); } });
      break;
    }
    case "weekSeen": S.profile.weekSeen = t.dataset.mon; Store.saveProfile(); render(); break;
    case "copyVisit": { const txt = visitText(visitPrep()); navigator.clipboard.writeText(txt).then(() => toast("Copied. Paste it into your notes or a message."), () => toast("Couldn't copy on this device")); break; }
  }
});
document.addEventListener("change", e => {
  const t = e.target;
  if (!t || !t.dataset) return;
  if (t.dataset.act === "visitDate") { S.profile.visit = { ...(S.profile.visit || {}), [t.dataset.f]: t.value || null }; Store.saveProfile(); render(); }
  if (t.dataset.act === "visitQ") { UI.visitQs = { ...(UI.visitQs || {}), [t.dataset.i]: t.checked }; }
});
document.addEventListener("submit", e => {
  const f = e.target;
  if (f.dataset.act !== "ftCustom") return;
  e.preventDefault();
  const name = String(new FormData(f).get("name") || "").trim();
  if (!name) return;
  if (runningFoodTest()) { toast("Finish or delete the running test first"); return; }
  const it = S.profile.library.find(i => i.cat === "food" && i.name.toLowerCase() === name.toLowerCase());
  const re = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/s$/i, "") + "s?";
  startFoodTest({ key: "", label: name[0].toUpperCase() + name.slice(1), re: `\\b${re}\\b`, portion: it ? fmtQU(usualOf(it).q, usualOf(it).u) : "a normal portion" });
});

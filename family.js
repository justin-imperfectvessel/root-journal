/* Case File — family journals: the Everyone page, and each person's Journal, Story, Trying and Picture.
   Your own journal stays exactly where it was (S.days, S.profile). Everything new lives under S.profile.family,
   so it saves, exports and imports with the rest and an older version of the app simply ignores it.
   Loaded last; shares the global scope. */

// ---------- data ----------
const famData = () => { const f = (S.profile.family ||= {}); f.me ||= {}; f.people ||= []; for (const p of [f.me, ...f.people]) { p.line ||= []; p.old ||= []; p.draft ||= {}; p.pic ||= null; } return f; };
const famPerson = () => famData().people.find(p => p.id === UI.who) || null; // null means you
const isMe = () => !famPerson();
const famName = p => p ? p.nick : "you";
const isKid = p => !!p && p.kind === "child";
const gutTools = p => !p || (p.tools && !isKid(p)); // children get stool notes only: no diet checks, no guessed purposes
const famDays = p => p ? p.log : S.days;
// one day of whoever is open; the stool and breath sheets in ui.js write through these
function dayOf(date, create) {
  const p = famPerson();
  if (!p) return getDay(date, create);
  let d = p.log[date];
  if (!d && create) d = p.log[date] = { date };
  if (d) { d.bms ||= []; d.breath ||= []; d.labels ||= []; d.took ||= {}; }
  return d;
}
function commitOf(date) {
  const p = famPerson();
  if (!p) { commitDay(date); return; }
  const d = p.log[date];
  if (d && !d.t && !d.m && !d.q && !(d.bms || []).length && !(d.breath || []).length && !(d.labels || []).length && !Object.keys(d.took || {}).length) delete p.log[date];
  Store.saveProfile();
}
const weekHas = d => !!famDays(famPerson())[d];
// a copy of the journal as it was before family journals, kept once (Data & backup can save it as a file)
const FAM_COPY = "sibo-root-journal-v1-before-family";
function famKeepCopy() {
  if (Store.mode !== "local" || S.profile.family) return;
  try { const raw = localStorage.getItem(LOCAL_KEY); if (raw && raw.length < 1500000 && !localStorage.getItem(FAM_COPY)) localStorage.setItem(FAM_COPY, raw); } catch (e) { /* no room: nothing old is changed anyway */ }
}
const famCopy = () => { try { return localStorage.getItem(FAM_COPY); } catch (e) { return null; } };

const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const famLow = x => /^[A-Z][a-z]/.test(x) ? x[0].toLowerCase() + x.slice(1) : x;
const agoWord = d => d === todayStr() ? "Today" : d === addDays(todayStr(), -1) ? "Yesterday" : fmtDate(d);
const moodWord = v => { const f = FACES.find(x => x.test(v)); return f ? f.name : ""; };
const plainRow = (b, p = "", extra = "") => `<div class="row"><span class="row-main"><span class="row-label strong">${b}</span>${p ? `<span class="row-sub">${p}</span>` : ""}${extra}</span></div>`;
const pills = (opts, cur, act, attrs = "") => `<div class="fam-pills">${opts.map(([v, l]) => `<button type="button" class="fchip" data-act="${act}" data-v="${v}" ${attrs} aria-pressed="${cur === v}">${l}</button>`).join("")}</div>`;
const famTag = (t, on) => `<span class="fam-tag${on ? " on" : ""}">${t}</span>`;
const bmLine = b => [b.bristol ? `Type ${b.bristol}, ${BRISTOL[b.bristol].toLowerCase()}` : "Type not set", ...bmFlagText(b)].join(", ");
const breathLine = r => `${r.ctx === "fasting" ? "Fasting" : (r.ch || "After food") + (r.mins != null && r.mins !== "" ? `, ${r.mins} min` : "")}: ${[r.h2 != null ? `H₂ ${r.h2}` : "", r.ch4 != null ? `CH₄ ${r.ch4}` : ""].filter(Boolean).join(", ")}`;

// ---------- navigation ----------
const FAM_TABS = [["journal", "Journal"], ["story", "Story"], ["trying", "Trying"], ["picture", "Picture"]];
Object.assign(ICON, { journal: '<path d="M5 4h11l3 3v13H5zM9 10h6M9 14h6"/>', story: '<path d="M6 4v16M6 7h12M6 12h8M6 17h11"/>', trying: ICON.protocols, picture: ICON.insights });
function openWho(id, tab = "journal") {
  UI.who = id; UI.tab = tab; UI.stack = []; UI.date = todayStr(); UI.famW = null;
  pushHist(); render(); window.scrollTo(0, 0);
}
function goAll() { UI.who = "all"; UI.stack = []; UI.famW = null; UI.date = todayStr(); render(); window.scrollTo(0, 0); }
const famNotice = () => `<span class="fam-who">${UI.tab === "journal" ? "Entry for" : "Looking at"} <b>${esc(famName(famPerson()))}</b></span>`;

// ---------- Everyone ----------
function famStatus(p) {
  const days = famDays(p), last = Object.keys(days).sort().pop();
  if (!p) { const W = Object.keys(S.days).length ? watchAt() : null; if (W && W.level >= 2) return esc(slideWords(W).title); }
  if (!last) return "Nothing written yet.";
  const n = p && famNoticed(p); if (n) return esc(n);
  const d = days[last], words = p ? d.t : d.words, mood = p ? d.m : d.overall != null ? moodWord(d.overall) : "";
  return `${agoWord(last)}: ${esc([mood, words].filter(Boolean).join(". ").replace(/\s+/g, " ").replace(/^(.{90}\S*)\s.*$/, "$1…") || "logged")}`;
}
function viewAll() {
  const f = famData(), t = todayStr();
  let h = largeTitle("Everyone", esc(fmtDate(t, { weekday: "long", month: "long", day: "numeric" }))) + wrapCardHtml(t);
  h += [null, ...f.people].map(p => {
    const id = p ? p.id : "me", d = famDays(p)[t], done = p ? d && (d.t || d.m) : d && (d.words || d.overall != null);
    return `<section class="group fam-card"><div class="list"><button type="button" class="row nav" data-act="famOpen" data-id="${id}"><span class="row-main"><span class="row-label strong">${p ? esc(p.nick) : "You"}</span><span class="row-sub">${famStatus(p)}</span></span>${icon("chevR", "chev")}</button>
      <div class="row fam-acts">${done ? `<span class="row-sub"><b>Today is written</b></span><button type="button" class="btn small" data-act="famWrite" data-id="${id}">Add more</button>` : `<button type="button" class="btn small filled" data-act="famWrite" data-id="${id}">Write</button><button type="button" class="btn small" data-act="famPlain" data-id="${id}">Ordinary day</button>`}</div></div></section>`;
  }).join("");
  h += `<button type="button" class="btn tonal block" data-act="famAdd">Add a person</button>`;
  if (!Object.keys(S.days).length && Store.mode !== "demo") h += `<section class="intro">${SPROUT}<h2>Start with one day</h2><p>Tap Write and say how the day went in your own words. The app sorts it, and starts to see patterns after a couple of weeks.</p><button type="button" class="btn tonal" data-act="demo">Explore with sample data</button></section>`;
  h += group("", navRow({ label: "Settings & backup", sub: "Reminder, history, test results, reports, backup", act: "push", attrs: `data-k="more"` }), "Ordinary day is one tap. It matters, because the app needs good days to compare with.");
  return h;
}

// ---------- Journal ----------
const FAM_KIND = [["Medicine", /\b(medicine|pill|antibiotic|tylenol|advil|ibuprofen|magnesium|cream|vitamin|supplement|dose|took)/i], ["Sleep", /\b(sleep|slept|nap|woke|bed(time)?\b|tired)/i], ["Bathroom", /\b(bms?\b|poop|stool|bowel|constipat|diarrh)/i], ["Craving", /crav/i], ["Symptom", /\b(bloat|\w*ache|pain|gas|nause|itch|rash|sore|cramp|fever|cough|vomit|tummy|dizz|patch)/i], ["Food", /\b(ate|eat|egg|rice|chicken|cookie|lunch|dinner|breakfast|snack|coffee|bread|milk|fruit|soup|pasta|sweets|water)/i], ["Mood", /\b(happy|sad|cry|cried|upset|anxi|worr|angry|calm|mood|energy|stress|tantrum)/i], ["Activity", /\b(walk|play|school|swim|ran|sport|outside|travel)/i]];
const famSplit = t => t.split(/[;!?\n]+|\.(?!\d)|,?\s+then\s+/).map(x => x.trim()).filter(Boolean).map(x => ({ k: (FAM_KIND.find(k => k[1].test(x)) || ["Note"])[0], t: cap(x), on: true }));
const FAM_REL = { gut: /bloat|gas|tummy/i, "bowel movements": /\bbms?\b|poop|stool|constipat|diarrh/i, sleep: /sleep|slept|nap|bed|woke/i, cravings: /crav/i, energy: /energy|tired/i, "tummy aches": /tummy|stomach|belly/i, mood: /happy|sad|upset|mood|calm|cry|cried|angry/i, skin: /itch|rash|skin|patch|eczema/i };
const famRel = w => { const k = w.toLowerCase(); return FAM_REL[k] || new RegExp("\\b" + k.replace(/[^\w ]/g, "").trim().replace(/s$/, ""), "i"); };
const FAM_NEUTRAL = /^(sleep|mood|energy|gut|bowel movements|food|eating|appetite)$/i;
// a plain count from the words: how often a watched problem came up in the last 7 written days
function famNoticed(p) {
  const ds = Object.keys(p.log).filter(d => p.log[d].t).sort().slice(-7);
  if (ds.length < 4) return "";
  const best = (p.watch || []).filter(w => !FAM_NEUTRAL.test(w)).map(w => ({ w, n: ds.filter(d => famSplit(p.log[d].t).some(s => famRel(w).test(s.t) && !/\b(no|not|without|never|didn'?t|hardly)\b/i.test(s.t))).length })).sort((a, b) => b.n - a.n)[0];
  return best && best.n >= 3 ? `${best.w} came up on ${best.n} of the last ${ds.length} days written.` : "";
}
const famW = () => { const key = UI.who + UI.date; if (!UI.famW || UI.famW.key !== key) UI.famW = { key, chips: null, m: "", q: null, edit: false }; return UI.famW; };
const famDraft = () => ((famPerson() || famData().me).draft || {})[UI.date] || "";
function setDraft(t) { const o = famPerson() || famData().me; if (t) o.draft[UI.date] = t; else delete o.draft[UI.date]; Store.saveProfile(); }

function famDetails(d) {
  const p = famPerson(), nav = (act, id, k, t) => `<button type="button" class="row nav fam-det" data-act="${act}" data-id="${id}"><span class="row-main"><span class="row-sub"><b>${k}</b> ${esc(t)}</span></span>${icon("chevR", "chev")}</button>`;
  if (!d) return "";
  let h = "";
  if (!p) { const map = lib(); h += dayMeals(d).map(m => `<button type="button" class="row nav fam-det" data-act="mealEdit" data-mid="${m.id}"><span class="row-main"><span class="row-sub"><b>${MEAL_ONE[m.type]}</b> ${esc(mealFoods(d, m.id).map(e => map[e.id] && map[e.id].name).filter(Boolean).join(", "))}</span></span>${icon("chevR", "chev")}</button>`).join(""); }
  h += d.bms.map(b => nav("editBM", b.id, "Stool", bmLine(b))).join("") + d.breath.map(r => nav("editBreath", r.id, "Breath", breathLine(r))).join("");
  if (p) h += d.labels.map(l => `<div class="row fam-det"><span class="row-main"><span class="row-sub"><b>Food label</b> ${esc(famLabelText(l))}</span></span><button type="button" class="iconbtn sm" data-act="famDelLabel" data-id="${l.id}" aria-label="Remove ${esc(l.name)}">${icon("close")}</button></div>`).join("");
  return h;
}
const famLabelText = l => `${l.name}: ${l.r === "avoid" || l.r === "limit" ? `${l.r} on the Low Fermentation Diet${l.bad ? ` (${l.bad})` : ""}` : l.r === "ok" ? "fits the Low Fermentation Diet" : "not rated"}${l.kcal ? `, ${l.kcal} calories` : ""}`;
function famAdders() {
  const p = famPerson(), b = !p ? [["Meal", "famMeal"], ["Stool", "addBM"], ["Breath", "addBreath"], ["Food label", "famScan"]] : !p.tools ? [] : gutTools(p) ? [["Stool", "addBM"], ["Breath", "addBreath"], ["Food label", "famScan"]] : [["Stool", "addBM"]];
  return b.length ? `<div class="fam-adds" style="grid-template-columns:repeat(${b.length === 4 ? 2 : b.length},minmax(0,1fr))">${b.map(([l, a]) => `<button type="button" data-act="${a}">+ ${l}</button>`).join("")}</div>` : "";
}
// one tap repeats a usual meal, as in Full day
function famAgain(date) {
  const map = lib(), have = new Set(((S.days[date] || {}).meals || []).map(m => m.type));
  const a = MEAL_TYPES.filter(k => k !== "snack" && !have.has(k)).map(k => [k, usualMeal(k, date)]).filter(x => x[1]);
  return a.length ? `<div class="row chips-row"><div class="chips">${a.map(([k, x]) => `<button type="button" class="chip" data-act="mealAgain" data-type="${k}" aria-label="Log ${MEAL_ONE[k].toLowerCase()} again: ${esc(x.foods.map(f => map[f.id] && map[f.id].name).filter(Boolean).join(", "))}">↻ ${MEAL_ONE[k]} again</button>`).join("")}</div></div>` : "";
}
function famTook(date) {
  const p = famPerson(), map = lib(), btns = (cur, id) => pills([["All", "All"], ["Some", "Some"], ["None", "None"]], cur, "famTook", `data-id="${id}"`);
  const when = date === todayStr() ? "today" : date === addDays(todayStr(), -1) ? "yesterday" : `on ${shortDate(date)}`;
  if (p) return (p.now || []).filter(t => t.start <= date).map(t => group("", plainRow(esc(t.name), `Day ${dayN(t.start, date) + 1}${t.len ? ` of ${t.len}` : ""}. Done ${when}?`, btns(((p.log[date] || {}).took || {})[t.id], t.id)))).join("");
  const d = S.days[date] || blankDayView(), have = new Set(d.items.map(i => i.id));
  return activeProtocols(date).map(q => {
    const its = q.itemIds.map(id => map[id]).filter(Boolean), n = its.filter(i => have.has(i.id)).length, len = q.end ? dayN(q.start, q.end) + 1 : 0;
    const said = (d.took || {})[q.id], cur = its.length ? (n === its.length ? "All" : n ? "Some" : said === "None" ? "None" : "") : said, open = its.length && n < its.length && (n || (UI.famSome || {})[q.id + date]);
    return group("", plainRow(esc(q.name), `Day ${dayN(q.start, date) + 1}${len ? ` of ${len}` : ""}. Done ${when}?`, btns(cur || (open ? "Some" : ""), q.id)) +
      (open ? `<div class="row chips-row"><div class="chips">${its.map(i => chip(i, have.has(i.id))).join("")}</div></div>` : ""));
  }).join("");
}
function famDayText(p, d) {
  if (p) return [d.t, d.q ? `${d.q.k}: ${d.q.v.toLowerCase()}.` : "", ...(d.bms || []).map(b => `Stool: ${bmLine(b)}.`), ...(d.breath || []).map(r => `Breath: ${breathLine(r)}.`), ...(d.labels || []).map(l => `Food label: ${famLabelText(l)}.`)].filter(Boolean).join(" ");
  return [d.words, !d.words && d.notes, ...d.bms.map(b => `Stool: ${bmLine(b)}.`), ...d.breath.map(r => `Breath: ${breathLine(r)}.`), !d.words && d.items.length ? `${d.items.length} item${d.items.length > 1 ? "s" : ""} logged.` : ""].filter(Boolean).join(" ");
}
function famEarlier() {
  const p = famPerson(), days = famDays(p), ds = Object.keys(days).filter(d => d !== UI.date).sort().reverse(), n = UI.famAll ? 60 : 7;
  if (!ds.length) return "";
  return group("Other days", ds.slice(0, n).map(dt => {
    const d = p ? days[dt] : getDay(dt), m = p ? d.m : d.overall != null ? moodWord(d.overall) : "";
    return `<button type="button" class="row nav" data-act="famDay" data-d="${dt}"><span class="row-main"><span class="row-label strong">${esc(agoWord(dt))}${m ? famTag(m, m === "Rough" || m === "Awful") : ""}</span><span class="row-sub fam-clip">${esc(famDayText(p, d) || "Logged")}</span></span>${icon("chevR", "chev")}</button>`;
  }).join("") + (ds.length > n && !UI.famAll ? `<button type="button" class="row action" data-act="famMoreDays"><span class="row-label">Show more days</span></button>` : ""));
}
function viewJournal() {
  const p = famPerson(), date = UI.date, t = todayStr(), d = dayOf(date), w = famW(), draft = famDraft();
  let h = largeTitle("Journal", esc(date === t ? `Today, ${fmtDate(date, { month: "long", day: "numeric" })}` : fmtDate(date, { weekday: "long", month: "long", day: "numeric" }))) + weekStrip();
  if (!p) h += wrapCardHtml(date);
  const saved = p ? d && (d.t || d.m) : d && d.words, writing = !p || !saved || w.edit || draft;
  if (saved && (!p || !writing)) h += group("", (p ? plainRow(`Written${d.m ? famTag(d.m, d.m === "Rough") : ""}`, esc(d.t || "") + (d.q ? ` ${esc(d.q.k)}: ${esc(d.q.v.toLowerCase())}.` : "")) : plainRow("In your words", esc(d.words))) + `<button type="button" class="row action" data-act="famEdit"><span class="row-label">Edit</span></button>` + (writing ? "" : famDetails(d) + famAdders()));
  if (writing) {
    h += `<section class="group"><div class="list"><textarea class="fam-say" id="fam-say" data-act="famSay" aria-label="What happened" placeholder="${p ? (isKid(p) ? `How was ${esc(p.nick)}'s day? Sleep, food, anything that hurt.` : `How was ${esc(p.nick)}'s day? Sleep, food, how they felt.`) : saved ? "Anything to add?" : "How was the day? Food, supplements, sleep, how you felt."}">${esc(draft)}</textarea>${famDetails(d)}${famAdders()}${p ? "" : famAgain(date)}</div></section>`;
    if (!w.chips) h += `<div class="fam-two"><button type="button" class="btn filled" data-act="famSort">Sort it for me</button><button type="button" class="btn" data-act="famTalk" aria-label="Talk instead of typing">${icon("mic")}Talk</button></div>`;
    else h += group("What I heard", `<div class="row chips-row"><div class="chips">${w.chips.map((c, i) => `<button type="button" class="chip fam-chip ${c.on ? "" : "off"}" data-act="famChip" data-i="${i}" aria-pressed="${c.on}"><small>${c.k}</small>${esc(c.t)}</button>`).join("")}</div></div>`, "Tap anything that's wrong to leave it out.") +
      group("How was it overall?", `<div class="row">${pills([["Good", "Good"], ["Okay", "Okay"], ["Rough", "Rough"]], w.m, "famMood")}</div>`) + famAsk(p, draft, d, w) +
      `<button type="button" class="btn filled block" data-act="famSave">Save ${esc(date === t ? "today" : date === addDays(t, -1) ? "yesterday" : shortDate(date))} for ${esc(p.nick)}</button>`;
  }
  if (!p) h += moodsHtml(d || blankDayView(), date === t);
  h += famTook(date);
  if (!p) {
    if (Object.keys(S.days).length) h += watchCardHtml(date) || group("", watchNav());
    h += planHtml(date) + weekCardHtml(date) + group("", navRow({ label: "Full day", sub: "Meals, supplements, symptoms, sleep, stress and notes", act: "push", attrs: `data-k="day"` })) + (S.days[date] || Object.keys(S.days).length ? `<div class="group streak-group">${streakRow()}${colorRow()}</div>` : "");
  } else { const n = famNoticed(p); if (n) h += group("Noticed", plainRow(esc(n), "Counted from the journal. It isn't a cause.")); }
  return h + famEarlier();
}
function famAsk(p, text, d, w) {
  const all = text + ((d && d.bms.length) ? " stool" : ""), m = (p.watch || []).find(x => !famRel(x).test(all));
  return m ? group("One question", plainRow(`You didn't mention ${esc(famLow(m))}. Anything to note?`, "", pills([["Better than usual", "Better"], ["Same as usual", "Same"], ["Worse than usual", "Worse"]], w.q && w.q.k === m ? w.q.v : "", "famQ", `data-k="${esc(m)}"`))) : "";
}

// ---------- Story ----------
const FAM_MARK = { Better: "+", Worse: "–", Started: "→", Stopped: "×", Test: "T", Visit: "V", Event: "•" };
const FAM_MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
// "2023", "Dec 2026", "Dec 5" or "Dec 5, 2026" → something that sorts; null if it isn't a date
function whenKey(w) {
  const s = String(w || "").trim(), y = /^(\d{4})$/.exec(s), iso = /^(\d{4})-(\d\d)(?:-(\d\d))?$/.exec(s);
  if (y) return `${y[1]}-00-00`;
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3] || "00"}`;
  const m = /^([a-z]{3})[a-z]*\.?\s*(\d{1,2})?(?:st|nd|rd|th)?,?\s*(\d{4})?$/i.exec(s), mi = m ? FAM_MON.indexOf(m[1].toLowerCase()) : -1;
  if (mi < 0 || (!m[2] && !m[3]) || Number(m[2] || 1) > 31) return null;
  let yr = m[3]; if (!yr) { const c = `${todayStr().slice(0, 4)}-${pad(mi + 1)}-${pad(m[2])}`; yr = c > todayStr() ? Number(todayStr().slice(0, 4)) - 1 : todayStr().slice(0, 4); }
  return `${yr}-${pad(mi + 1)}-${pad(m[2] || 0)}`;
}
function famLine(p) {
  const own = (p || famData().me).line.map(l => ({ ...l, key: whenKey(l.w) || "0000", own: true }));
  const auto = p ? [] : S.profile.protocols.filter(q => q.start && q.start <= todayStr()).flatMap(q => [{ key: q.start, w: shortY(q.start), k: "Started", t: q.name }, ...(q.end && q.end < todayStr() || q.result ? [{ key: q.end, w: shortY(q.end), k: q.result === "Helped" ? "Better" : q.result === "Made it worse" ? "Worse" : "Stopped", t: `${q.name}${q.result ? `: ${q.result.toLowerCase()}` : " ended"}` }] : [])]);
  return [...own, ...auto].sort((a, b) => b.key.localeCompare(a.key));
}
const shortY = d => fmtDate(d, { month: "short", day: "numeric", year: "numeric" });
const famAbout = p => (p ? p.about : S.profile.historyNotes) || "";
function viewStory() {
  const p = famPerson(), about = famAbout(p), line = famLine(p);
  let h = largeTitle("Story", "Everything that led to now");
  h += group("", plainRow("In your words", about ? esc(about).replace(/\n/g, "<br>") : "Nothing here yet. A few sentences on what's been going on is enough to start.") + `<button type="button" class="row action" data-act="famAbout"><span class="row-label">${about ? "Edit" : "Write it"}</span></button>`);
  h += `<button type="button" class="btn filled block" data-act="famMoment">Add to the timeline</button>`;
  if (line.length) h += group(`Timeline <span class="gh-meta">newest first</span>`, line.map(l => { const inner = `<span class="fam-mark${l.k === "Worse" ? " on" : ""}" aria-hidden="true">${FAM_MARK[l.k] || "•"}</span><span class="row-main"><span class="row-label strong">${esc(l.w)}${famTag(l.k, l.k === "Worse")}</span><span class="row-sub">${esc(l.t)}</span></span>`; return l.own ? `<button type="button" class="row nav fam-tl" data-act="famMoment" data-id="${l.id}">${inner}${icon("chevR", "chev")}</button>` : `<div class="row fam-tl">${inner}</div>`; }).join(""), p ? "" : "Protocols are added here by themselves.");
  h += p ? group("", navRow({ label: `About ${esc(p.nick)}`, sub: esc([isKid(p) ? "Child" : "Adult", p.age && `aged ${p.age}`, (p.watch || []).length && `watching ${p.watch.join(", ").toLowerCase()}`].filter(Boolean).join(", ")), act: "famEditPerson" }))
    : group("More about you", navRow({ label: "History & labs", sub: "Questions that shape your ranked causes", act: "push", attrs: `data-k="history"` }) + navRow({ label: "Test results", sub: "Encrypted on this device", act: "push", attrs: `data-k="results"` }) + navRow({ label: "Visit prep", act: "push", attrs: `data-k="visit"` }));
  return h;
}

// ---------- Trying: what a protocol is for ----------
const ROLES = { bacteria: "Going after bacteria", yeast: "Going after yeast", biofilm: "Breaking up biofilm", motility: "Keeping the gut moving", bowels: "Easing constipation", diet: "Cutting what feeds it", binder: "Soaking up by-products", digest: "Helping digestion", lining: "Supporting the gut lining", microbes: "Adding helpful microbes", nutrients: "Topping up nutrients", sleep: "Helping sleep", other: "Something else" };
const AIMS = { bacteria: "Less bloating", yeast: "Fewer cravings", motility: "More complete bowel movements", bowels: "Easier bowel movements", diet: "Less bloating", digest: "Less heaviness after meals", sleep: "Better sleep" };
// [pattern, name, usual role, other role it's also used for, library category]
const PLAN_KNOWN = [[/oregano|\badp\b/i, "Oregano oil", "bacteria", "yeast"], [/berberine/i, "Berberine", "bacteria"], [/allicin|allimed/i, "Allicin (Allimed)", "bacteria"], [/\bneem\b/i, "Neem", "bacteria"], [/candibactin.?ar/i, "Candibactin-AR", "bacteria"], [/candibactin.?br/i, "Candibactin-BR", "bacteria"], [/dysbiocide/i, "Dysbiocide", "bacteria"], [/fc.?cidal/i, "FC-Cidal", "bacteria"], [/atrantil/i, "Atrantil", "bacteria"], [/biocidin/i, "Biocidin", "bacteria"], [/monolaurin|lauricidin/i, "Monolaurin", "bacteria", "yeast"],
  [/rifaximin|xifaxan/i, "Rifaximin (Xifaxan)", "bacteria", "", "tx"], [/neomycin/i, "Neomycin", "bacteria", "", "tx"], [/metronidazole|flagyl/i, "Metronidazole (Flagyl)", "bacteria", "", "tx"], [/elemental/i, "Elemental diet", "bacteria", "", "practice"], [/nystatin/i, "Nystatin", "yeast", "", "tx"], [/fluconazole|diflucan/i, "Fluconazole", "yeast", "", "tx"], [/capryl/i, "Caprylic acid", "yeast"],
  [/\bnac\b|acetylcysteine/i, "NAC (N-acetylcysteine)", "biofilm"], [/interfase/i, "Interfase Plus", "biofilm"], [/ginger|prokinex|artichoke/i, "Ginger + artichoke", "motility"], [/motilpro/i, "MotilPro", "motility"], [/motility activator/i, "Motility Activator", "motility"], [/iberogast/i, "Iberogast", "motility"], [/prucalopride|motegrity/i, "Prucalopride (Motegrity)", "motility", "", "tx"], [/erythromycin/i, "Low-dose erythromycin", "motility", "", "tx"], [/\bldn\b|naltrexone/i, "Low-dose naltrexone (LDN)", "motility", "", "tx"], [/meal spacing|space (my )?meals|no snack/i, "Meal spacing", "motility", "", "practice"],
  [/magnesium glycinate/i, "Magnesium glycinate", "sleep"], [/magnesium oxide/i, "Magnesium oxide", "bowels"], [/magnesium citrate/i, "Magnesium citrate", "bowels"], [/magnesium/i, "Magnesium", "bowels", "sleep"], [/phgg|sunfiber/i, "PHGG (Sunfiber)", "bowels"], [/psyllium|metamucil/i, "Psyllium husk", "bowels"], [/linaclotide|linzess/i, "Linaclotide (Linzess)", "bowels", "", "tx"], [/triphala/i, "Triphala", "bowels"],
  [/low.?ferment/i, "Low Fermentation Diet", "diet", "", "practice"], [/fodmap/i, "Low FODMAP diet", "diet", "", "practice"], [/\b(sweets|sugar|cookies)\b/i, "Less sugar", "diet", "", "practice"], [/charcoal/i, "Activated charcoal", "binder"], [/gi detox/i, "GI Detox", "binder"], [/bismuth|pepto/i, "Bismuth (Pepto-Bismol)", "binder", "", "tx"], [/enzymes?\b/i, "Digestive enzymes", "digest"], [/betaine|\bhcl\b/i, "Betaine HCl with pepsin", "digest"], [/bitters/i, "Bitters", "digest"], [/ox bile/i, "Ox bile", "digest"], [/tudca/i, "TUDCA", "digest"],
  [/glutamine/i, "L-glutamine", "lining"], [/zinc.?(l-)?carnosine|pepzin/i, "Zinc carnosine", "lining"], [/slippery elm/i, "Slippery elm", "lining"], [/\bdgl\b/i, "DGL licorice", "lining"], [/colostrum/i, "Colostrum", "lining"], [/boulardii|florastor/i, "S. boulardii", "microbes"], [/probiotic/i, "Probiotic", "microbes"], [/melatonin/i, "Melatonin", "sleep"], [/vitamin d|\bd3\b/i, "Vitamin D3", "nutrients"], [/\bb-?12\b/i, "Vitamin B12", "nutrients"], [/\biron\b/i, "Iron", "nutrients"], [/omega|fish oil/i, "Omega-3 fish oil", "nutrients"]];
const PLAN_NUM = { one: 1, two: 2, three: 3, four: 4, six: 6, eight: 8, twelve: 12 };
const PLAN_SPAN = /\b(?:for )?(\d+|one|two|three|four|six|eight|twelve)[ -]?(day|week|month)s?\b/i;
const planKnown = x => { let t = x; const out = []; for (const k of PLAN_KNOWN) if (k[0].test(t)) { out.push(k); t = t.replace(new RegExp(k[0].source, "gi"), " "); } return out; };
function readPlan(t, guess) {
  const m = PLAN_SPAN.exec(t), len = m ? (Number(m[1]) || PLAN_NUM[m[1].toLowerCase()]) * { day: 1, week: 7, month: 30 }[m[2].toLowerCase()] : 0, items = [];
  const add = i => { if (!items.some(x => x.n.toLowerCase() === i.n.toLowerCase())) items.push(i); };
  for (let x of t.split(guess ? /[,;\n+&]|\.\s|\.$|\band\b|\bwith\b(?! (?:food|meals|breakfast|lunch|dinner))/i : /[;\n]|\.\s|\.$/)) {
    const hit = guess ? planKnown(x) : [];
    if (hit.length) { hit.forEach(k => add({ n: k[1], r: k[2], alt: k[3] || "", ok: !k[3], known: true, cat: k[4] || "supp" })); continue; }
    x = x.replace(PLAN_SPAN, "");
    if (guess) x = x.replace(/\b(\d+(\.\d+)?\s?(mg|mcg|g|ml|iu|caps?|drops|tabs?)|at bedtime|at night|with (food|meals|breakfast|lunch|dinner)|before meals|after meals|(once|twice|\d+ ?(x|times)|three times) (a|per) day|daily|every day|then|start(ing)?|tak(e|ing)|try(ing)?)\b/gi, "");
    x = x.replace(/\s+/g, " ").replace(/^[\s\-•*:.]+|[\s:.]+$/g, "");
    if (/[a-z]{3}/i.test(x)) add({ n: cap(x), r: guess ? "other" : "", why: "", ok: true, cat: guess && /\b(walk|breath|yoga|bedtime|sleep|diet|fast|meditat|humming|gargl|avoid|no )/i.test(x) ? "practice" : "supp" });
  }
  return { items, len };
}
const planAims = its => [...new Set(its.map(i => AIMS[i.r]).filter(Boolean))].slice(0, 2).map((x, i) => i ? famLow(x) : x).join(", ");
const planName = a => a.length > 3 ? `${a[0]}, ${famLow(a[1])} and ${a.length - 2} more` : a.length > 1 ? [a[0], ...a.slice(1, -1).map(famLow)].join(", ") + " and " + famLow(a[a.length - 1]) : a[0] || "";
const whyRows = its => { const g = Object.keys(ROLES).map(r => [r, its.filter(i => i.r === r)]).filter(x => x[1].length); return g.map(([r, a]) => r === "other" ? a.map(i => [i.why || "Purpose not known", i.n]) : [[ROLES[r], a.map(i => i.n).join(", ")]]).flat().map(([k, v]) => `<span class="fam-why"><b>${esc(k)}</b>${esc(v)}</span>`).join(""); };
// your protocols keep their purposes in p.aims, keyed by library item
const aimItems = (q, map = lib()) => q.itemIds.map(id => map[id] && { id, n: map[id].name, ...((q.aims || {})[id] || { r: "" }) }).filter(Boolean);
const overgrowth = its => its.some(i => i.r === "bacteria" || i.r === "yeast");
const NOT_PROOF = () => plainRow("What this can't show", "Feeling better doesn't prove the overgrowth is gone. That needs a retest.");
function progressRows(n, len, half, end, id, now) {
  const bar = len ? `<span class="fam-bar"><i style="width:${Math.min(100, n / len * 100)}%"></i></span>` : "", h = Math.round(len / 2);
  let title = "Too early to call", sub = len ? `Halfway check ${shortDate(addDays(todayStr(), h - n))}. Decide ${shortDate(addDays(todayStr(), len - n))}.` : "No end date set.", extra = "";
  if (len && n >= len) { title = "Time to decide"; sub = "Keep going, change it or stop."; }
  else if (len && n >= h) { title = half ? `Halfway: ${half.v.toLowerCase()}` : "Halfway check"; sub = half ? `Decide ${shortDate(addDays(todayStr(), len - n))}.` : "Is it heading the right way?"; if (!half) extra = pills([["Helping", "Yes"], ["Not sure yet", "Not sure"], ["Not helping", "No"]], "", "famHalf", `data-id="${id}"`); }
  else if (!len && n > 14) title = "Still running";
  return { bar, row: plainRow(title, sub + (now && now !== `${title}.` ? ` ${now}` : ""), extra) };
}
const vsRow = (a, b) => `<div class="row fam-vs"><span><small>Before</small><b>${esc(a || "Not noted")}</b></span><span><small>So far</small><b>${esc(b || "Not yet")}</b></span></div>`;

function viewTrying() {
  const p = famPerson(), t = todayStr();
  let h = largeTitle("Trying", "What's being tried, and what it's for"), now = "", done = "", planned = "";
  if (!p) {
    const map = lib(), ps = S.profile.protocols.slice().sort((a, b) => (b.start || "").localeCompare(a.start || ""));
    for (const q of ps) {
      const st = protoStatus(q), its = aimItems(q, map), set = q.hope || its.some(i => i.r);
      if (st === "ended" || q.result) { const s = protocolStats(q); done += navRow({ label: `${esc(q.name)}${q.result ? famTag(q.result, q.result === "Helped") : ""}`, sub: esc([q.resultNote || (q.experiment ? experimentResult(q).text : s.verdict), q.retest].filter(Boolean).join(". ")), act: "push", attrs: `data-k="protocheck" data-id="${q.id}"` }); continue; }
      if (st !== "active") { planned += navRow({ label: esc(q.name), sub: q.start ? `Starts ${esc(shortDate(q.start))}` : "No start date", act: "protoMenu", attrs: `data-id="${q.id}"` }); continue; }
      const s = protocolStats(q), n = dayN(q.start, t) + 1, len = q.end ? dayN(q.start, q.end) + 1 : 0, g = progressRows(n, len, q.half, q.end, q.id, q.experiment ? "" : n >= 7 ? `${s.verdict}.` : "");
      now += group("", `<div class="row proto-head"><span class="row-main"><span class="row-label strong">${esc(q.name)}</span>${q.by ? `<span class="row-sub">Suggested by: ${esc(q.by)}</span>` : ""}${g.bar}<span class="row-sub">Day ${n}${len ? ` of ${len}` : ""}.${s.adherence == null ? "" : ` Done in full on ${Math.round(s.adherence * n)} of ${n} days.`}</span></span><button type="button" class="iconbtn" data-act="protoMenu" data-id="${q.id}" aria-label="Options for ${esc(q.name)}">${icon("ellipsis")}</button></div>` +
        (set ? `<button type="button" class="row nav" data-act="famPurpose" data-id="${q.id}"><span class="row-main"><span class="row-label strong">What it's for</span><span class="row-sub">${esc(q.hope || "")}</span>${whyRows(its)}</span>${icon("chevR", "chev")}</button>` : navRow({ label: "What is this for?", sub: "The app suggests a purpose for each part. You check it.", act: "famPurpose", attrs: `data-id="${q.id}"` })) +
        (q.before ? plainRow("Before", esc(q.before)) : "") + vsRow(s.base.mean == null ? "" : `${r1(s.base.mean)}`, s.late.mean == null ? "" : `${r1(s.late.mean)}`) + `<div class="row"><span class="row-sub">Your day score, where 0 is best: the 2 weeks before, against the last 7 days.</span></div>` + g.row + (overgrowth(its) ? NOT_PROOF() : "") +
        navRow({ label: "Check this protocol", sub: "Is it working, what's missing, questions to ask", act: "push", attrs: `data-k="protocheck" data-id="${q.id}"` }) + `<button type="button" class="row action" data-act="famFinish" data-id="${q.id}"><span class="row-label">Finish or stop</span></button>`);
    }
  } else {
    for (const q of p.now || []) {
      const n = dayN(q.start, t) + 1, took = Object.keys(p.log).filter(d => d >= q.start && (p.log[d].took || {})[q.id]), full = took.filter(d => p.log[d].took[q.id] === "All").length, g = progressRows(n, q.len, q.half, "", q.id);
      now += group("", `<div class="row"><span class="row-main"><span class="row-label strong">${esc(q.name)}</span>${q.by ? `<span class="row-sub">Suggested by: ${esc(q.by)}</span>` : ""}${g.bar}<span class="row-sub">Day ${n}${q.len ? ` of ${q.len}` : ""}.${took.length ? ` Done in full on ${full} of ${took.length} days noted.` : ""}</span></span></div>` +
        `<div class="row"><span class="row-main"><span class="row-label strong">What it's for</span><span class="row-sub">${esc(q.hope)}</span>${gutTools(p) ? whyRows(q.items) : q.items.length > 1 ? `<span class="row-sub">${esc(q.items.map(i => i.n).join(", "))}</span>` : ""}</span></div>` +
        vsRow(q.before, q.sofar) + `<button type="button" class="row action" data-act="famSofar" data-id="${q.id}"><span class="row-label">Update how it's going</span></button>` + g.row + (gutTools(p) && overgrowth(q.items) ? NOT_PROOF() : "") + `<button type="button" class="row action" data-act="famFinish" data-id="${q.id}"><span class="row-label">Finish or stop</span></button>`);
    }
    done = (p.done || []).map(q => `<button type="button" class="row nav" data-act="famDone" data-id="${q.id}"><span class="row-main"><span class="row-label strong">${esc(q.name)}${famTag(q.r, q.r === "Helped")}</span><span class="row-sub">${esc([q.t, q.retest].filter(Boolean).join(". ") || "No notes")}</span></span>${icon("chevR", "chev")}</button>`).join("");
  }
  h += now ? `<h2 class="group-h">Now</h2>${now}` : group("Now", `<div class="row"><span class="row-sub">Nothing running for ${esc(famName(p))}.</span></div>`);
  h += `<button type="button" class="btn ${now ? "tonal" : "filled"} block" data-act="famPlan">Add a protocol or change</button>`;
  if (planned) h += group("Planned", planned);
  h += group("Finished", done || `<div class="row"><span class="row-sub">Results stay here, so you don't repeat what didn't work.</span></div>`);
  if (!p) h += group("More", navRow({ label: "Test a food", sub: runningFoodTest() ? `${esc(runningFoodTest().label)} test running` : "A clear answer in a week", act: "push", attrs: `data-k="foodtests"` }) + navRow({ label: "All protocols compared", sub: "Before, during and after scores", act: "push", attrs: `data-k="protocols"` }));
  return h;
}

// ---------- Picture ----------
const picHtml = c => group("", plainRow("Where things stand", esc(c.stand)), "", "fam-dark") +
  (c.think.length ? group("What might be going on", c.think.map((t, i) => plainRow(`${i + 1}. ${esc(t.t)}`, "", (t.f ? `<span class="fam-ev"><b>For</b><span>${esc(t.f)}</span></span>` : "") + (t.a ? `<span class="fam-ev"><b>Against</b><span>${esc(t.a)}</span></span>` : ""))).join("")) : "") +
  (c.unknown.length ? group("What we don't know", c.unknown.map(x => `<div class="row"><span class="row-label">${esc(x)}</span></div>`).join("")) : "") +
  (c.next ? group("Next step", plainRow(esc(c.next))) : "") +
  (c.ask.length ? group("Ask at the next visit", c.ask.map(x => `<div class="row"><span class="row-label">${esc(x)}</span></div>`).join("")) : "");
function viewPicture() {
  const p = famPerson(), o = p || famData().me, pic = o.pic, n = pic ? Object.keys(famDays(p)).filter(d => d > pic.date).length : 0;
  let h = largeTitle("Picture", pic ? `Our best understanding, from ${esc(shortDate(pic.date))}` : "Our best understanding so far");
  const btn = (l, cls = "filled") => `<button type="button" class="btn ${cls} block" data-act="famPic">${l}</button>`;
  if (!pic) h += group("", plainRow("No picture yet", `Copy ${p ? esc(p.nick) + "'s" : "your"} story and journal into an AI chat, then paste its answer back. It becomes one page here: where things stand, what might be going on, and what to do next.`)) + btn("Build the first picture");
  else h += (n ? group("", plainRow(`${n} new day${n > 1 ? "s" : ""} since this was written`, "It may be out of date.") + `<button type="button" class="row action" data-act="famPic"><span class="row-label">Update the picture</span></button>`) : "") + picHtml(pic) + (n ? "" : btn("Update the picture", "tonal")) +
    (o.old.length ? group("Earlier pictures", o.old.slice(0, 12).map((x, i) => `<button type="button" class="row nav" data-act="famOld" data-i="${i}"><span class="row-main"><span class="row-label strong">${esc(shortY(x.date))}</span><span class="row-sub">${esc(x.stand)}</span></span>${icon("chevR", "chev")}</button>`).join("")) : "") +
    `<p class="footnote">A working theory, not a diagnosis. ${isKid(p) ? "Take it to their doctor before changing food, medicine or supplements." : "Check changes to medicine with whoever prescribed it."}</p>`;
  if (!p) h += group("What the app works out by itself", navRow({ label: "Insights", sub: "Ranked causes, patterns and tests to run", act: "push", attrs: `data-k="insights"` }) + navRow({ label: "Trends", sub: "Scores, breath and stool over time", act: "push", attrs: `data-k="trends"` }) + navRow({ label: "Weekly reviews", act: "push", attrs: `data-k="weeks"` }) + navRow({ label: "Full report for AI", sub: "Everything you've logged", act: "push", attrs: `data-k="report"` }));
  return h;
}
function famBrief(p) {
  const kid = isKid(p), nm = p ? p.nick : "me", L = [], P = (...x) => L.push(...x), t = todayStr(), map = lib();
  P(`Please act as a careful research partner. Below is a private health journal for ${nm}${kid ? `, a child${p.age ? ` aged ${p.age}` : ""}` : p && p.age ? `, aged ${p.age}` : ""}. Build the clearest overall picture you can.`, "", "RULES", "- Use only what's written here. Say when something rests on a few days.", "- Give evidence for and against every theory. Timing alone isn't proof.", "- If the notes don't support a theory, don't offer one.",
    kid ? "- This is a child. Don't suggest diets, supplements, medicines or doses. Suggest what to note and what to ask their doctor." : "- Don't suggest stopping a prescribed medicine.", "- Judge each thing being tried against its own purpose." + (gutTools(p) ? " Feeling better doesn't prove an overgrowth is gone." : ""));
  if (gutTools(p)) P("- Where a purpose is marked not known, say under UNKNOWN what it's usually used for.");
  P("- Say plainly under WHERE THINGS STAND if anything here needs prompt medical care.", "", "REPLY IN EXACTLY THIS FORMAT, plain text, each item on its own line:", "WHERE THINGS STAND: one or two sentences", "THEORY: short name (up to 3, most likely first)", "FOR: evidence for that theory", "AGAINST: evidence against it", "UNKNOWN: what's missing (up to 3)", "NEXT: one thing to do", "ASK: a question for the doctor (up to 3)");
  P("", "STORY", famAbout(p).trim() || "(nothing written yet)");
  const line = famLine(p); if (line.length) P("", "TIMELINE, newest first", ...line.slice(0, 40).map(l => `- ${l.w}, ${l.k}: ${l.t}`));
  const why = i => `  - ${i.n}: ${i.why || (i.r && i.r !== "other" ? ROLES[i.r].toLowerCase() : gutTools(p) ? "purpose not known" : "part of this plan")}`;
  P("", "TRYING NOW");
  if (p) {
    P(...((p.now || []).flatMap(q => [`- ${q.name}, day ${dayN(q.start, t) + 1}${q.len ? ` of ${q.len}` : ""}. Hoping for: ${q.hope}. Before: ${q.before || "not noted"}. So far: ${q.sofar || "not noted"}.${q.half ? ` Halfway: ${q.half.v.toLowerCase()}.` : ""}`, ...q.items.map(why)])));
    if (!(p.now || []).length) P("- nothing");
    P("", "TRIED BEFORE", ...((p.done || []).length ? p.done.map(q => `- ${q.name}: ${q.r}. ${[q.t, q.retest].filter(Boolean).join(". ")}`) : ["- nothing noted"]));
    const ds = Object.keys(p.log).sort().reverse().slice(0, 45);
    if ((p.watch || []).length) P("", `WATCHING: ${p.watch.join(", ")}`);
    P("", "JOURNAL, newest first", ...(ds.length ? ds.map(d => `- ${d}${p.log[d].m ? ` (${p.log[d].m})` : ""}: ${famDayText(p, p.log[d]) || "no details"}`) : ["(no days yet)"]));
  } else {
    const act = activeProtocols(t).filter(q => !q.result);
    P(...(act.length ? act.flatMap(q => { const s = protocolStats(q); return [`- ${q.name}, day ${dayN(q.start, t) + 1}${q.end ? ` of ${dayN(q.start, q.end) + 1}` : ""}.${q.hope ? ` Hoping for: ${q.hope}.` : ""}${q.before ? ` Before: ${q.before}.` : ""} Average day score before ${r1(s.base.mean)}, last 7 days ${r1(s.late.mean)} (0 is best).${s.adherence == null ? "" : ` Done in full on ${Math.round(s.adherence * 100)}% of days.`}`, ...aimItems(q, map).map(why)]; }) : ["- nothing"]));
    const past = S.profile.protocols.filter(q => q.start && (protoStatus(q) === "ended" || q.result)).sort((a, b) => b.start.localeCompare(a.start)).slice(0, 15);
    P("", "TRIED BEFORE", ...(past.length ? past.map(q => `- ${q.name} (${q.start} to ${q.end}): ${[q.result || protocolStats(q).verdict, q.resultNote, q.retest].filter(Boolean).join(". ")}`) : ["- nothing noted"]));
    const wk = []; for (let i = 0; i < 10; i++) { const b = addDays(t, -7 * i), a = addDays(b, -6), m = rangeMean(a, b); if (m.n) wk.push(`- ${a} to ${b}: ${r1(m.mean)} over ${m.n} days`); }
    if (wk.length) P("", "AVERAGE DAY SCORE BY WEEK, newest first (0 best, 10 worst)", ...wk);
    if (Object.keys(S.days).length) { const c = checkinText(); P("", c.slice(c.indexOf("## The app's read")).trim()); }
  }
  const pic = (p || famData().me).pic;
  if (pic) P("", "THE LAST PICTURE, so you can say what changed", `${pic.date}: ${pic.stand}`, ...pic.think.map(x => `- Theory: ${x.t}`));
  return L.join("\n");
}
// tolerant of bold, bullets, numbering, a heading on its own line, and answers wrapped over several lines
function famParse(text) {
  const c = { date: todayStr(), stand: "", think: [], unknown: [], next: "", ask: [] }; let put = null;
  const add = (o, k) => v => { o[k] = o[k] ? `${o[k]} ${v}` : v; };
  for (const raw of String(text).split("\n")) {
    const ln = raw.replace(/[*_`#>]+/g, "").trim();
    if (!ln) continue;
    const m = /^(?:[-•\d.)\s]*)(where things stand|theory|for|against|unknown|next|ask)(?:\s*\(?\d+\)?)?\s*:\s*(.*)$/i.exec(ln);
    if (!m) { if (put && !/^-{3,}$/.test(ln)) put(ln.replace(/^[-•]\s*/, "")); continue; }
    const k = m[1].toLowerCase(), v = m[2].trim(), last = c.think[c.think.length - 1];
    const list = a => { let i = -1; return x => { if (i < 0) { a.push(x); i = a.length - 1; } else a[i] += ` ${x}`; }; };
    if (k[0] === "w") put = add(c, "stand");
    else if (k === "theory") { const o = { t: "", f: "", a: "" }; c.think.push(o); put = add(o, "t"); }
    else if (k === "for" || k === "against") put = last ? (f => x => { last[f] = last[f] ? `${last[f]}${/[.;]$/.test(last[f]) ? "" : ";"} ${x}` : x; })(k === "for" ? "f" : "a") : null;
    else if (k === "next") put = add(c, "next");
    else put = list(k === "ask" ? c.ask : c.unknown);
    if (v && put) put(v);
  }
  c.think = c.think.filter(x => x.t);
  return c.stand ? c : null;
}

// ---------- sheets ----------
const FAM_SHEETS = ["famPlan", "famFinish", "famSofar", "famMoment", "famText", "famPersonSheet", "famPicture", "famOldPic", "famTalkSheet", "famDoneSheet"];
const fRow = (id, label, v = "", ph = "", attrs = "") => `<label class="row field-row stack" for="${id}"><span class="row-label">${label}</span><input id="${id}" name="${id}" value="${esc(v)}" placeholder="${esc(ph)}" autocomplete="off" ${attrs}></label>`;
const fArea = (id, label, v = "", ph = "", rows = 4) => `<label class="row field-row stack" for="${id}"><span class="row-label">${label}</span><textarea id="${id}" name="${id}" rows="${rows}" placeholder="${esc(ph)}">${esc(v)}</textarea></label>`;
const fPick = (id, label, opts, cur) => `<label class="row field-row" for="${id}"><span class="row-label">${label}</span><select id="${id}" name="${id}">${opts.map(o => Array.isArray(o) ? o : [o, o]).map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(cur) ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
const box = x => `<div class="list">${x}</div>`, note = x => `<p class="sheet-text">${x}</p>`;
const delBtn = (act, l) => `<button type="button" class="btn destructive block" data-act="${act}">${l}</button>`;
function famForLine(s) {
  const p = famPerson();
  return p && s.k !== "famPersonSheet" ? `<p class="sheet-text fam-for">For <b>${esc(p.nick)}</b>${["bm", "breath", "foodSearch", "famTalkSheet"].includes(s.k) ? `, ${esc(famLow(agoWord(UI.date)))}` : ""}</p>` : "";
}
function famSheetParts(s) {
  const p = famPerson();
  switch (s.k) {
    case "famTalkSheet": return { title: "Talk", submitLabel: "Use it", body: note(sttSupported() ? "Tap Talk, or the microphone on your keyboard." : "Tap the microphone on your keyboard to dictate.") + (sttSupported() ? `<div id="stt-area">${sttHtml()}</div>` : "") + box(`<div class="row"><textarea id="voice-text" name="text" rows="8" aria-label="What you said">${esc(s.text || "")}</textarea></div>`) };
    case "famText": return { title: s.title, submitLabel: "Save", body: box(fArea("f1", s.label, s.v, s.ph || "", 9)) };
    case "famMoment": return { title: s.id ? "Edit moment" : "Add a moment", submitLabel: s.id ? "Save" : "Add", body: box(fPick("f1", "What kind?", Object.keys(FAM_MARK), s.kind) + fRow("f2", "When?", s.w, "Dec 2026, or just 2023") + fArea("f3", "What happened?", s.t, isKid(p) ? "Tummy aches stopped over the holidays" : "Bloating eased after the holidays", 3)), del: s.id ? delBtn("famDelMoment", "Delete") : "" };
    case "famSofar": return { title: "How's it going?", submitLabel: "Save", body: box(fRow("f1", "So far", s.v, "2 aches a week")) };
    case "famDoneSheet": return { title: "Finished", form: false, body: box(plainRow(esc(s.q.name), `Hoped for: ${esc(s.q.hope || "not noted")}`) + plainRow(esc(s.q.r), esc([s.q.t, s.q.retest].filter(Boolean).join(". ")) || "No notes") + `<div class="row"><span class="row-sub">${esc(shortY(s.q.start))} to ${esc(shortY(s.q.end))}</span></div>`), del: delBtn("famDelDone", "Delete this result") };
    case "famFinish": return { title: "How did it go?", submitLabel: "Finish", body: note(`<b>${esc(s.name)}</b>${s.hope ? `<br>You were hoping for: ${esc(famLow(s.hope))}` : ""}`) + box(fPick("f1", "Result", ["Helped", "No change", "Made it worse", "Can't tell"], "Can't tell") + (s.germ ? fPick("f3", "Retested since?", ["Not retested", "Retested, clear", "Retested, still there"], "Not retested") : "") + fArea("f2", "What did you notice?", "", "", 3)) };
    case "famPersonSheet": return { title: s.id ? `About ${s.nick}` : "Add a person", submitLabel: s.id ? "Save" : "Add", body: box(fRow("f1", "Name or nickname", s.nick, "Nickname") + fPick("f2", "Adult or child?", [["adult", "Adult"], ["child", "Child"]], s.kind) + fRow("f4", "Age (optional)", s.age, "", 'inputmode="numeric"') + fRow("f3", "What are you watching?", (s.watch || []).join(", "), "Sleep, headaches")) + note("The journal asks about these if you forget them. The name goes into the AI brief, so a nickname is best.") +
      box(fPick("f5", "Gut tools?", [["", "No"], ["1", "Yes"]], s.tools ? "1" : "")) + note("Adults get stool, breath and food labels in their journal. Children get stool only."), del: s.id ? (s.sure ? note(`Remove ${esc(s.nick)} and everything written for them? This can't be undone.`) + delBtn("famRemove", "Remove for good") : delBtn("famAskRemove", `Remove ${esc(s.nick)}`)) : "" };
    case "famPlan": {
      if (s.step !== 2) return { title: "What is it?", submitLabel: "Next", body: (s.running ? note(`${esc(s.running)} is still running. Two at once make it hard to tell which one worked.`) : "") + (isKid(p) ? note("Enter what their doctor recommended, or what you've decided. The app won't suggest anything to give them.") : "") + box(fArea("plan", "Paste the plan, or say it plainly", s.t, gutTools(p) ? "Oregano and NAC for 4 weeks, ginger at bedtime" : "Earlier bedtime for 3 weeks", 5)) };
      const g = gutTools(p), lens = [...new Set([7, 14, 21, 28, 42, 56, 90, s.len].filter(Boolean))].sort((a, b) => a - b);
      return { title: "Is this right?", submitLabel: s.pid ? "Save" : "Start", body: (g ? `<h3 class="sheet-h3">What I think each part is for</h3>` : "") + box(s.items.map((x, i) => `<div class="row"><span class="row-main"><span class="row-label strong">${esc(x.n)}</span>${!g ? "" : x.alt && !x.ok ? `<span class="row-sub">This is used for two things. Which is yours?</span>${pills([[x.r, ROLES[x.r]], [x.alt, ROLES[x.alt]]], "", "famRole", `data-i="${i}"`)}` : x.known ? `<select name="role${i}" data-role="${i}" aria-label="What ${esc(x.n)} is for">${Object.entries(ROLES).map(([r, l]) => `<option value="${r}" ${r === x.r ? "selected" : ""}>${l}</option>`).join("")}</select>` : `<span class="row-sub">I don't know this one. What do you hope it helps?</span><input name="why${i}" aria-label="What ${esc(x.n)} is for" placeholder="Leave blank if you're not sure" value="${esc(x.why || "")}">`}</span>${s.pid || s.items.length < 2 ? "" : `<button type="button" class="iconbtn sm" data-act="famDropItem" data-i="${i}" aria-label="Leave out ${esc(x.n)}">${icon("close")}</button>`}</div>`).join("")) +
        box(fRow("hope", g ? "So we'd expect" : "What are you hoping this helps?", s.hope, "Fewer headaches") + fRow("before", "How is it now?", s.before, g ? "Bloated 6 of 7 evenings" : "4 headaches a week") + fRow("by", "Who suggested it? (optional)", s.by, isKid(p) ? "Their doctor" : "My practitioner")) +
        (s.pid ? "" : box(`<label class="row field-row" for="start"><span class="row-label">Started</span><input type="date" id="start" name="start" value="${esc(s.start)}" max="${todayStr()}"></label>` + fPick("len", "For how long?", [...lens.map(n => [n, `${n} days`]), [0, "No end date"]], s.len))) + (s.pid ? "" : `<button type="button" class="btn tonal block" data-act="famPlanBack">Change the plan</button>`) };
    }
    case "famOldPic": return { title: "Earlier picture", form: false, body: `<p class="sheet-text">${esc(shortY(s.c.date))}</p>` + picHtml(s.c) };
    case "famPicture": {
      const steps = `<div class="fam-steps" aria-hidden="true">${[1, 2, 3].map(n => `<i class="${n <= s.step ? "on" : ""}"></i>`).join("")}</div>`;
      if (s.step === 1) return { title: "1. Copy", form: false, body: steps + note(`Copy this and paste it into an AI chat. It holds ${p ? esc(p.nick) + "'s" : "your"} story, timeline, what's being tried and the journal. It leaves this phone only when you paste it, and that AI will see all of it.`) + `<button type="button" class="btn filled block" data-act="famCopy">Copy</button><button type="button" class="btn block" data-act="famPicStep" data-v="2">I have the answer</button>` + box(`<div class="row"><textarea id="fam-brief" rows="12" readonly aria-label="What it says">${esc(s.brief)}</textarea></div>`) };
      if (s.step === 2) return { title: "2. Paste", submitLabel: "Check it", body: steps + box(fArea("answer", "Paste the AI's answer here", s.t, "WHERE THINGS STAND: …", 12)) + (s.err ? `<p class="sheet-text fam-err" role="alert">${esc(s.err)}</p>` : "") + `<button type="button" class="btn tonal block" data-act="famPicStep" data-v="1">Back to copy</button>` };
      const o = (p || famData().me).pic, c = s.c, was = x => o ? `Before: ${esc(x || "nothing")}` : "", same = (a, b) => a.t.toLowerCase() === b.t.toLowerCase();
      const nw = c.think.filter(t => !o || !o.think.some(q => same(q, t))), gone = o ? o.think.filter(q => !c.think.some(t => same(q, t))) : [];
      return { title: "3. Review", submitLabel: "Keep", body: steps + (o ? `<h3 class="sheet-h3">What changes</h3>` + box(plainRow(esc(c.stand), was(o.stand)) + nw.map(t => plainRow(`New theory: ${esc(t.t)}`)).join("") + gone.map(t => plainRow(`Dropped: ${esc(t.t)}`)).join("") + plainRow(`Next: ${esc(c.next || "none given")}`, was(o.next))) + `<h3 class="sheet-h3">The new picture</h3>` : "") + picHtml(c) + `<button type="button" class="btn tonal block" data-act="famPicStep" data-v="2">Paste a different answer</button>` };
    }
  }
}
// keep what's typed when a sheet redraws
function famSync(fd = $("#sheetform") && new FormData($("#sheetform"))) {
  const s = UI.sheet; if (!s || !fd) return;
  if (s.k === "famPlan" && s.step === 2) {
    const h = String(fd.get("hope") || ""); if (h !== s.hope) s.typed = true;
    Object.assign(s, { hope: h, before: String(fd.get("before") || ""), by: String(fd.get("by") || "") });
    if (fd.get("start")) s.start = String(fd.get("start")); if (fd.get("len") != null) s.len = Number(fd.get("len"));
    s.items.forEach((x, i) => { if (fd.get("role" + i)) x.r = String(fd.get("role" + i)); if (fd.get("why" + i) != null) x.why = String(fd.get("why" + i)).trim(); });
  }
  if (s.k === "famPicture" && s.step === 2) s.t = String(fd.get("answer") || "");
}
const famRedraw = () => { const b = $(".sheet-body"), y = b ? b.scrollTop : 0; renderSheet(); const n = $(".sheet-body"); if (n) n.scrollTop = y; };
const famDone = msg => { haptic(); closeSheet(); render(); if (msg) toast(msg); };
function submitFamSheet(fd) {
  const s = UI.sheet, p = famPerson(), o = p || famData().me, v = k => String(fd.get(k) || "").trim();
  switch (s.k) {
    case "famTalkSheet": { const t = v("text"); if (t) setDraft([famDraft().trim(), t].filter(Boolean).join(" ")); UI.famW = null; if (p) famW().edit = true; famDone(); return; }
    case "famText":
      if (s.what === "about") { if (p) p.about = v("f1"); else S.profile.historyNotes = v("f1"); Store.saveProfile(); famDone("Story saved."); }
      else { const d = touchDay(UI.date); d.words = v("f1"); commitDay(UI.date); famDone("Saved."); }
      return;
    case "famMoment": {
      if (!v("f3")) { toast("Say what happened"); return; }
      if (!whenKey(v("f2"))) { toast("Use a month and year, like Dec 2026, or just a year"); return; }
      const m = { id: s.id || newId(), w: v("f2"), k: v("f1"), t: v("f3") }, i = o.line.findIndex(x => x.id === m.id);
      if (i >= 0) o.line[i] = m; else o.line.unshift(m);
      Store.saveProfile(); famDone(s.id ? "Saved." : "Added to the timeline."); return;
    }
    case "famSofar": { const q = p.now.find(x => x.id === s.id); q.sofar = v("f1"); Store.saveProfile(); famDone("Saved."); return; }
    case "famFinish": {
      const r = v("f1"), t = v("f2"), re = s.germ ? v("f3") : "", end = todayStr();
      if (p) { const i = p.now.findIndex(x => x.id === s.id), [q] = p.now.splice(i, 1); (p.done ||= []).unshift({ id: q.id, name: q.name, hope: q.hope, start: q.start, end, r, t, retest: re }); p.line.unshift({ id: newId(), w: shortY(end), k: r === "Helped" ? "Better" : r === "Made it worse" ? "Worse" : "Stopped", t: `${q.name}: ${r.toLowerCase()}` }); }
      else { const q = S.profile.protocols.find(x => x.id === s.id); Object.assign(q, { result: r, resultNote: t, retest: re }); if (!q.end || q.end > end) q.end = end; }
      Store.saveProfile(); famDone("Finished. It's in the story too."); return;
    }
    case "famPersonSheet": {
      if (!v("f1")) { toast("Add a name or nickname"); return; }
      const d = { nick: v("f1"), kind: v("f2") === "child" ? "child" : "adult", age: v("f4"), watch: v("f3").split(",").map(x => cap(x.trim())).filter(Boolean), tools: v("f5") === "1" };
      if (s.id) { Object.assign(famData().people.find(x => x.id === s.id), d); Store.saveProfile(); famDone("Saved."); return; }
      const n = { id: "p" + newId(), ...d, about: "", log: {}, line: [], now: [], done: [], pic: null, old: [], draft: {} };
      famData().people.push(n); Store.saveProfile(); haptic(); UI.sheet = null; renderSheet(); UI.who = n.id; UI.tab = "story"; UI.stack = []; render(); window.scrollTo(0, 0); toast("Added. Start with their story."); return; // the sheet's history step becomes this person's
    }
    case "famPlan": {
      if (s.step !== 2) {
        s.t = v("plan"); const x = readPlan(s.t, gutTools(p));
        if (!x.items.length) { toast("Say what's being tried first"); return; }
        Object.assign(s, { step: 2, items: x.items, len: x.len || 14, hope: gutTools(p) ? planAims(x.items) : "", before: s.before || "", by: s.by || "", start: todayStr(), typed: false });
        renderSheet(); $(".sheet-body").scrollTop = 0; return;
      }
      famSync(fd);
      const q = s.items.find(i => !i.ok); if (q && gutTools(p)) { toast(`Choose what the ${famLow(q.n)} is for`); return; }
      if (!s.hope.trim()) { toast("Say what you're hoping for, so the app can tell if it worked"); return; }
      const base = { hope: s.hope.trim(), before: s.before.trim(), by: s.by.trim() };
      const aim = i => ({ r: i.r, ...(i.why ? { why: i.why } : {}) });
      if (s.pid) { const e = S.profile.protocols.find(x => x.id === s.pid); Object.assign(e, base, { aims: Object.fromEntries(s.items.map(i => [i.id, aim(i)])) }); Store.saveProfile(); famDone("Saved."); return; }
      if (s.start > todayStr()) { toast("Pick today or an earlier day"); return; }
      const name = planName(s.items.map(i => i.n.replace(/ \(.*\)$/, "")));
      if (p) { p.now ||= []; p.now.push({ id: newId(), name, start: s.start, len: s.len, sofar: "", ...base, items: s.items.map(i => ({ n: i.n, ...aim(i) })) }); p.line.unshift({ id: newId(), w: shortY(s.start), k: "Started", t: `${name}${s.len ? `, ${s.len} days` : ""}` }); }
      else {
        const r = s.items[0].r, its = s.items.map(i => {
          const k = i.known && PLAN_KNOWN.find(x => x[1] === i.n), have = S.profile.library.find(l => l.cat !== "food" && !l.hidden && (l.name.toLowerCase() === i.n.toLowerCase() || (k && k[1] !== "Less sugar" && planKnown(l.name)[0] === k)));
          return { ...i, id: (have || addLibraryItem(i.n, i.cat)).id };
        });
        S.profile.protocols.push({ id: newId(), name, kind: ["bacteria", "yeast", "biofilm"].includes(r) ? "antimicrobial" : r === "motility" ? "prokinetic" : r === "diet" ? "diet" : "support", start: s.start, end: s.len ? addDays(s.start, s.len - 1) : "", itemIds: [...new Set(its.map(i => i.id))], notes: s.t, ...base, aims: Object.fromEntries(its.map(i => [i.id, aim(i)])) });
      }
      Store.saveProfile(); UI.tab = "trying"; famDone("Started. It's on the timeline too."); return;
    }
    case "famPicture": {
      if (s.step === 2) {
        famSync(fd); const c = famParse(s.t);
        if (!c) { s.err = "I can't find \"WHERE THINGS STAND:\" in that. Ask the AI to use the exact format, then paste again."; famRedraw(); return; }
        Object.assign(s, { step: 3, c, err: "" }); renderSheet(); $(".sheet-body").scrollTop = 0; return;
      }
      if (o.pic) o.old.unshift(o.pic); o.old = o.old.slice(0, 24); o.pic = s.c; Store.saveProfile(); famDone("Picture updated."); return;
    }
  }
}
// a label checked for someone else is a note in their day; it doesn't go into your food list
function famSaveLabel(fd) {
  const s = UI.sheet, ing = String(fd.get("ing") || "").trim(), x = lfdText(ing), kcal = num(fd.get("lb_kcal"));
  dayOf(UI.date, true).labels.push({ id: newId(), name: String(fd.get("name") || "Packaged food").trim(), r: x.r || "", bad: x.hits.filter(h => h.r !== "ok").map(h => h.term).slice(0, 4).join(", "), kcal: kcal != null ? kcal * (num(fd.get("q")) ?? 1) : null });
  commitOf(UI.date); famDone(`Label added for ${famPerson().nick}.`);
}

// ---------- events ----------
document.addEventListener("click", e => {
  const t = e.target.closest("[data-act]");
  if (!t || ["INPUT", "SELECT", "TEXTAREA", "FORM"].includes(t.tagName)) return;
  const v = t.dataset.v, id = t.dataset.id, p = famPerson(), o = p || famData().me, s = UI.sheet, date = UI.date;
  switch (t.dataset.act) {
    case "famAllBack": goAll(); break;
    case "famOpen": openWho(id); break;
    case "famWrite": openWho(id); { const el = $("#fam-say"); if (el) el.focus({ preventScroll: true }); else { famW().edit = true; setDraftFromDay(); render(); } } break;
    case "famPlain": {
      const q = famData().people.find(x => x.id === id) || null, dt = todayStr(), days = famDays(q), had = clone(days[dt]);
      if (q) { days[dt] = { ...(days[dt] || { date: dt }), t: "An ordinary day.", m: "Good" }; Store.saveProfile(); }
      else { const d = touchDay(dt); if (d.overall == null) d.overall = 3; d.words = d.words || "An ordinary day."; UI.startedToday = false; commitDay(dt); }
      haptic(); render();
      toast(`Saved an ordinary day for ${famName(q)}.`, { label: "Undo", fn: () => { if (had) days[dt] = had; else delete days[dt]; if (q) Store.saveProfile(); else Store.saveDay(dt); render(); } });
      break;
    }
    case "famAdd": openSheet({ k: "famPersonSheet", nick: "", kind: "child", age: "", watch: [], tools: false }); break;
    case "famEditPerson": openSheet({ k: "famPersonSheet", ...clone({ id: p.id, nick: p.nick, kind: p.kind, age: p.age, watch: p.watch, tools: p.tools }) }); break;
    case "famAskRemove": s.sure = true; famRedraw(); break;
    case "famRemove": { const f = famData(); f.people = f.people.filter(x => x.id !== s.id); Store.saveProfile(); UI.sheet = null; renderSheet(); goAll(); toast("Removed."); break; }
    case "famSort": {
      const text = famDraft().trim();
      if (!text) { toast("Write a few words first"); const el = $("#fam-say"); if (el) el.focus(); break; }
      if (!p) { openSheet({ k: "voice", step: "input", text }); submitVoiceSheet(new Map([["text", text]])); }
      else { const w = famW(), prev = p.log[date]; w.chips = famSplit(text); if (prev && !w.m) { w.m = prev.m || ""; w.q = prev.q || null; } render(); }
      break;
    }
    case "famTalk": if (p) { openSheet({ k: "famTalkSheet" }); if (sttSupported() && sttModelCached()) sttLoad(); } else { openVoice(); UI.sheet.text = famDraft(); renderSheet(); } break;
    case "famChip": { const c = famW().chips[t.dataset.i]; c.on = !c.on; haptic(); render(); break; }
    case "famMood": famW().m = v; haptic(); render(); break;
    case "famQ": { const w = famW(); w.q = w.q && w.q.v === v ? null : { k: t.dataset.k, v }; haptic(); render(); break; }
    case "famSave": {
      const w = famW(); if (!w.m) { toast("Pick how it was overall"); break; }
      const d = dayOf(date, true); d.t = w.chips.filter(c => c.on).map(c => /[.!?]$/.test(c.t) ? c.t : c.t + ".").join(" "); d.m = w.m; if (w.q && !famRel(w.q.k).test(d.t)) d.q = w.q; else delete d.q; // written about after all
      setDraft(""); UI.famW = null; commitOf(date); haptic(); render(); window.scrollTo(0, 0); toast(`Saved for ${p.nick}.`); break;
    }
    case "famEdit": if (p) { famW().edit = true; setDraftFromDay(); render(); $("#fam-say").focus(); } else openSheet({ k: "famText", what: "words", title: "Your words", label: agoWord(date), v: (S.days[date] || {}).words || "" }); break;
    case "famMeal": openMeal(date); break;
    case "famScan": openSheet({ k: "foodSearch", step: "scan", q: "" }); break;
    case "famDelLabel": { const d = dayOf(date, true); d.labels = d.labels.filter(x => x.id !== id); commitOf(date); render(); break; }
    case "famTook": {
      const d = dayOf(date, true); d.took ||= {};
      const off = d.took[id] === v; if (off) delete d.took[id]; else d.took[id] = v;
      if (!p) {
        const q = S.profile.protocols.find(x => x.id === id), map = lib();
        if (v === "All") { if (off) d.took[id] = v; q.itemIds.forEach(i => { if (map[i] && !d.items.some(x => x.id === i)) d.items.push(suppEntry(map[i])); }); }
        if (v === "None" && !off) d.items = d.items.filter(x => !q.itemIds.includes(x.id));
        UI.famSome = { ...(UI.famSome || {}), [id + date]: v === "Some" && !off };
      }
      haptic(); commitOf(date); render(); break;
    }
    case "famDay": UI.date = t.dataset.d; UI.famW = null; render(); window.scrollTo(0, 0); break;
    case "famMoreDays": UI.famAll = true; render(); break;
    case "famAbout": openSheet({ k: "famText", what: "about", title: p ? "Their story" : "Your story", label: "What's been going on?", v: famAbout(p), ph: "When it began, what's been tried, what you've noticed" }); break;
    case "famMoment": { const m = id && o.line.find(x => x.id === id); openSheet(m ? { k: "famMoment", id: m.id, kind: m.k, w: m.w, t: m.t } : { k: "famMoment", kind: "Better", w: fmtDate(todayStr(), { month: "short", year: "numeric" }), t: "" }); break; }
    case "famDelMoment": o.line = o.line.filter(x => x.id !== s.id); Store.saveProfile(); famDone("Deleted."); break;
    case "famPlan": { const r = p ? (p.now || [])[0] : activeProtocols(todayStr()).find(q => !q.result); openSheet({ k: "famPlan", step: 1, t: "", running: r ? r.name : "" }); break; }
    case "famPlanBack": famSync(); s.step = 1; renderSheet(); break;
    case "famDropItem": famSync(); s.items.splice(Number(t.dataset.i), 1); if (!s.typed) s.hope = gutTools(p) ? planAims(s.items) : ""; famRedraw(); break;
    case "famRole": { famSync(); const x = s.items[t.dataset.i]; x.r = v; x.ok = true; if (!s.typed) s.hope = planAims(s.items); famRedraw(); break; }
    case "famPurpose": {
      const q = S.profile.protocols.find(x => x.id === id), items = aimItems(q).map(i => { const k = planKnown(i.n)[0]; return i.r ? { ...i, ok: true, known: i.r !== "other" || !!k } : k ? { ...i, r: k[2], alt: k[3] || "", ok: !k[3], known: true } : { ...i, r: "other", why: "", ok: true }; });
      openSheet({ k: "famPlan", step: 2, pid: id, items, hope: q.hope || planAims(items), before: q.before || "", by: q.by || "", typed: !!q.hope }); break;
    }
    case "famHalf": { const q = p ? p.now.find(x => x.id === id) : S.profile.protocols.find(x => x.id === id); q.half = { date: todayStr(), v }; Store.saveProfile(); haptic(); render(); break; }
    case "famSofar": openSheet({ k: "famSofar", id, v: p.now.find(x => x.id === id).sofar || "" }); break;
    case "famFinish": { const q = p ? p.now.find(x => x.id === id) : S.profile.protocols.find(x => x.id === id); openSheet({ k: "famFinish", id, name: q.name, hope: q.hope, germ: gutTools(p) && overgrowth(p ? q.items : aimItems(q)) }); break; }
    case "famDone": openSheet({ k: "famDoneSheet", q: p.done.find(x => x.id === id) }); break;
    case "famDelDone": p.done = p.done.filter(x => x.id !== s.q.id); Store.saveProfile(); famDone("Deleted."); break;
    case "famPic": openSheet({ k: "famPicture", step: 1, brief: famBrief(p), t: "" }); break;
    case "famPicStep": famSync(); s.step = Number(v); s.err = ""; renderSheet(); break;
    case "famCopy": { const fail = () => { const ta = $("#fam-brief"); ta.focus(); ta.select(); toast("Selected: tap Copy"); }; try { navigator.clipboard.writeText(s.brief).then(() => toast("Copied. Paste it into your AI chat."), fail); } catch (err) { fail(); } break; }
    case "famOld": openSheet({ k: "famOldPic", c: o.old[Number(t.dataset.i)] }); break;
    case "famCopySave": { const raw = famCopy(); if (!raw) break; const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([raw], { type: "application/json" })); a.download = "case-file-before-family.json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); break; }
  }
});
function setDraftFromDay() { const p = famPerson(), d = p && p.log[UI.date]; if (d && d.t && !famDraft()) setDraft(d.t); }
document.addEventListener("input", e => {
  if (e.target.dataset.act !== "famSay") return;
  setDraft(e.target.value);
  const w = famW(); w.edit = true;
  if (w.chips) { w.chips = null; const at = e.target.selectionStart; render(); const el = $("#fam-say"); el.focus({ preventScroll: true }); el.setSelectionRange(at, at); }
});
document.addEventListener("change", e => {
  if (e.target.dataset.role == null || !UI.sheet || UI.sheet.k !== "famPlan") return;
  famSync(); if (!UI.sheet.typed) UI.sheet.hope = planAims(UI.sheet.items); famRedraw();
});
// left open overnight: coming back lands on the new day
let famToday = todayStr();
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" || UI.loading) return;
  const t = todayStr(); if (t === famToday) return;
  const was = famToday; famToday = t;
  if (UI.date === was && !UI.sheet) { UI.date = t; render(); }
});

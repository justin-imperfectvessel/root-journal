/* Case File — evening wrap-up (finish the day in a minute, read how it went, one thing for tomorrow)
   and the weekly AI check-in (a short two-week brief to paste into any AI chat).
   Everything is worked out on this device. Loaded after voice.js; shares its global scope. */

// ---------- evening wrap-up ----------
const WRAP_FROM = "19:00";
const nowHM = () => { const n = new Date(); return `${pad(n.getHours())}:${pad(n.getMinutes())}`; };
// opens at your reminder time if that's in the evening, else 7 pm
const wrapFrom = () => { const r = reminder(); return r && r.time >= "16:00" ? r.time : WRAP_FROM; };
const blankDayView = () => ({ items: [], symptoms: {}, bms: [], breath: [], sleep: {}, food: {} });
function wrapDue() {
  const t = todayStr(), y = addDays(t, -1), done = S.profile.wrapped || "", hm = nowHM();
  if (!Object.keys(S.days).length) return null;
  if (hm >= wrapFrom()) return done >= t ? null : { date: t, late: false };
  // a day you never finished gets one more chance the next morning
  if (hm < "12:00" && done < y && Object.keys(S.days).some(d => d < y) && missingFor(y, true).length) return { date: y, late: true };
  return null;
}
function wrapCardHtml(date) {
  if (date !== todayStr()) return "";
  const w = wrapDue();
  if (!w) return "";
  const n = missingFor(w.date, true).length, left = n ? `${n} thing${n > 1 ? "s" : ""} left to log` : "All logged. See how it went.";
  return group("", navRow({ label: w.late ? "Finish yesterday" : "Evening wrap-up", sub: w.late ? left : `${left}${n ? ", then how it went" : ""}`, act: "wrapOpen", attrs: `data-date="${w.date}"`, cls: "wrap-row" }) +
    (w.late ? `<div class="row wk-actions"><button type="button" class="textbtn" data-act="wrapDone" data-date="${w.date}">Skip it</button></div>` : ""), "", "wrap-card");
}

// how the day went, against your own last two weeks
function dayRead(date) {
  const s = dayScore(S.days[date] || blankDayView()), v = vals(addDays(date, -14), addDays(date, -1), dayScore), u = v.length >= 4 ? mean(v) : null;
  const W = watchAt(date), head = W.heads.find(c => !wHush(c.key, date, 14)) || null, R = { W, head, title: "", text: "", watch: false };
  const cmp = s == null ? "" : u == null ? `Day score ${r1(s)} (0 is best).` : `Day score ${r1(s)}, against ${r1(u)} on average over the 2 weeks before (0 is best).`;
  if (W.level >= 2) { const w = slideWords(W); R.title = w.title; R.text = `${w.sub} ${w.what}`; R.watch = true; R.kind = "slide"; }
  else if (s == null) { R.title = `Rate your gut to see how ${date === todayStr() ? "today" : "that day"} compares`; R.text = "One tap on a face is enough."; R.kind = "none"; }
  else if (u == null) { R.title = "Logged"; R.text = `${cmp} A few more days and the app can compare.`; R.kind = "ok"; }
  else if (s - u >= 2) { R.title = "A harder day than usual"; R.text = `${cmp} One rough day is common. The app looks for several in a row before it calls it a slide.`; R.kind = "hard"; }
  else if (s - u <= -1.5) { R.title = "A better day than usual"; R.text = cmp; R.kind = "good"; }
  else if (u >= 5) { R.title = "About the same as lately"; R.text = cmp; R.kind = "same"; }
  else { R.title = head ? "A usual day, with one thing to watch" : "Nothing to worry about"; R.text = cmp; R.kind = "ok"; }
  if (head && W.level < 2) { R.text += ` ${wLead(head)}: ${head.text}.`; R.watch = true; }
  return R;
}
// one thing for the next day, most useful first
function dayNext(date, R) {
  const next = addDays(date, 1), map = lib(), d = S.days[date] || blankDayView(), W = R.W;
  const top = W.level >= 2 ? W.causes[0] || W.signs[0] : R.head;
  if (top) return top.act;
  const ft = foodTests().find(t => ftStatus(t, next) === "running");
  if (ft) return ftTodayText(ft, next).replace(/^Today: (\w)/, (m, c) => c.toUpperCase());
  if ((S.profile.visit || {}).next === next) return "It's your naturopath visit. Open Visit prep in Story before you go.";
  const ev = ((d.check || {}).ev || []).map(k => W_EV[k]).filter(Boolean).sort((a, b) => b.w - a.w)[0];
  if (ev) return ev.act;
  const have = new Set(d.items.map(i => i.id));
  for (const p of activeProtocols(date)) {
    if (p.end && p.end < next) continue;
    const miss = p.itemIds.filter(id => map[id] && !have.has(id));
    if (miss.length) return `Keep up ${p.name}. Not ticked for this day: ${wJoin(miss.slice(0, 3).map(id => map[id].name))}${miss.length > 3 ? ` and ${miss.length - 3} more` : ""}.`;
  }
  return R.kind === "hard" || R.kind === "same" ? "Keep it simple: meals you trust, at regular times." : "Nothing to change. Keep to the meals and times that are working.";
}

function viewWrap(pg) {
  const date = pg.date || UI.date, t = todayStr(), late = date !== t, d = S.days[date] || blankDayView();
  const R = dayRead(date), all = missingFor(date, true).filter(m => m.key !== "overall");
  // things you usually have become one row of chips: tap what you had, and it's ticked
  const usual = all.filter(m => m.key.startsWith("item:")), miss = all.filter(m => !usual.includes(m));
  const go = to => `data-act="wrapGo" data-to="${to}"`;
  let h = largeTitle(late ? "Finish the day" : "Evening wrap-up", esc(fmtDate(date, { weekday: "long", month: "long", day: "numeric" })));
  h += moodsHtml(d, !late);
  h += `<button type="button" class="btn tonal block voice-btn" data-act="voiceOpen">${icon("mic")}Tell me about your day</button>`;
  if (all.length) h += group(`Left to log <span class="gh-meta">${all.length}</span>`, (usual.length ? `<div class="row"><span class="row-main"><span class="row-label">Your usual items</span><span class="row-sub">Tap what you had or took</span></span></div><div class="row chips-row"><div class="chips">${usual.map(m => `<button type="button" class="chip" data-act="toggle" data-id="${esc(m.key.slice(5))}">${m.label}</button>`).join("")}</div></div>` : "") + miss.map(m => {
    if (m.key === "sleep") return `<label class="row field-row" for="wr-sl"><span class="row-label">Sleep last night</span><span class="field-end"><input type="number" id="wr-sl" min="0" max="16" step="0.5" inputmode="decimal" data-act="sleep" data-f="hours" value="" placeholder="0"><span class="unit">hours</span></span></label>`;
    if (m.key === "stress") return `<div class="row field-row"><span class="row-label">Stress</span>${seg("Stress", [[1, "Low"], [4, "Some"], [7, "High"], [9, "Very"]], "", "wrapStress")}</div>`;
    return `<div class="row miss-row"><span class="row-main"><span class="row-label">${m.label}</span><span class="row-sub">${m.sub}</span></span><span class="miss-btns">${m.buttons.map(([l, act, attrs]) => `<button type="button" class="btn small" ${act === "jump" ? go((/data-to="([^"]+)"/.exec(attrs) || [])[1]) : `data-act="${act}" ${attrs}`}>${l}</button>`).join("")}
      <button type="button" class="iconbtn sm" data-act="missSkip" data-key="${m.key}" aria-label="Skip ${m.label}">${icon("close")}</button></span></div>`;
  }).join(""), `<button type="button" class="textbtn strong" data-act="wrapSkipAll">Skip the rest</button>`, "missing-group");
  h += quickCheckHtml(d, date);
  h += group("Anything else?", `<div class="row"><textarea id="notes" data-act="notes" rows="2" placeholder="A new food, a reaction, a rough night">${esc(d.notes || "")}</textarea></div>`);
  h += group("How it went", `<div class="row"><span class="row-main"><span class="row-label strong">${esc(R.title)}</span><span class="row-sub">${esc(R.text)}</span></span></div>
    ${R.kind === "none" && !R.watch ? "" : `<div class="row"><span class="row-main"><span class="row-sub"><b>One thing for ${late ? "today" : "tomorrow"}:</b> ${esc(dayNext(date, R))}</span></span></div>`}` +
    (R.watch ? navRow({ label: "See what changed", act: "push", attrs: `data-k="watch"` }) : ""), "", "watch-card");
  h += `<button type="button" class="btn filled block" data-act="wrapDone" data-date="${date}">Done</button>`;
  if (!reminder()) h += group("", navRow({ label: "Get a nightly nudge", sub: "Adds a repeating event to your calendar", act: "push", attrs: `data-k="reminder"` }));
  return h;
}

// ---------- weekly AI check-in ----------
const ciMon = () => { const t = todayStr(), wd = parseD(t).getDay(); return wd === 1 || wd === 2 ? addDays(weekStart(t), -7) : weekStart(t); };
function checkinText() {
  const t = todayStr(), from = addDays(t, -13), dates = Object.keys(S.days).filter(d => d >= from && d <= t).sort(), map = lib();
  const out = [], P = s => out.push(s), H = s => out.push("", `## ${s}`, "");
  const mon = ciMon(), R = weekReview(mon), B = weekReview(addDays(mon, -7)), W = watchAt(), G = sifoSigns(W), sum = aiSummary();
  const ask = (UI.ciAsk || "").trim();
  P(`# Case File: weekly check-in, ${from} to ${t}`);
  P("");
  P("I have SIBO/IMO (small intestinal bacterial or methanogen overgrowth) symptoms, track my gut every day in Case File, and work with a naturopath. Please act as my careful research partner. This is a short weekly check-in covering the last two weeks. If I've pasted an earlier check-in or my full report in this chat, compare with it.");
  P("");
  P("**Reply in this shape, in under 350 words:**");
  P("1. **This week in plain words:** better, worse or the same, with the numbers behind it.");
  P("2. **What most likely explains it:** your best explanation, then one other that fits. Say how sure you are.");
  P("3. **Is the app right?** Agree or disagree with its read below, and point out anything in the daily log or my notes that it missed.");
  P("4. **One thing to do this week:** just one, and how I'll know if it helped.");
  P("5. **One question for me:** the answer that would sharpen this most.");
  P("");
  P("**Ground rules:** use my dates and numbers. Allow for delays of 1-3 days. Timing isn't proof, so separate what the log shows from what you're guessing, and say when something rests on only a few days. A gap in the log means I didn't record it, not that it didn't happen. If the week was fine, say so and don't hunt for problems. Leave changes to prescribed medicines to the person who prescribed them. Tell me plainly if something needs my naturopath or urgent care.");
  if (ask) { P(""); P(`**Answer this too:** ${ask}`); }

  H("The app's read");
  P(`- **Week of ${mon}${R.partial ? " (so far)" : ""}:** ${R.head}. ${R.sub.replace(/\.$/, "")}.`);
  R.stats.forEach(([k, v]) => P(`  - ${k}: ${v}`));
  if (R.stood) P(`  - Stood out: ${R.stood.text}`);
  if (R.next) P(`  - App's suggestion for next week: ${R.next.text}`);
  if (B.logged) P(`- **The week before:** ${B.head}. ${B.sub.replace(/\.$/, "")}.${B.next ? ` App's suggestion then: ${B.next.text}` : ""}`);
  if (W.level >= 2) { const w = slideWords(W); P(`- **Relapse watch:** ${w.title}. ${w.sub} It began around ${W.slide.since}. ${w.what}`); }
  else P(`- **Relapse watch:** ${W.slide.good ? `holding a good stretch (best two weeks: day score ${r1(W.slide.best.m)})` : "no slide found, or no good stretch yet to compare with"}.`);
  const ch = [...(W.level >= 2 ? W.causes : []), ...W.heads, ...W.signs].filter((c, i, a) => a.findIndex(x => x.key === c.key) === i).slice(0, 6);
  if (ch.length) { P("- **Changes it noticed:**"); ch.forEach(c => P(`  - ${wLead(c)}: ${c.text}`)); }
  if (G.level !== "none") P(`- **Fungal overgrowth (SIFO):** ${G.level === "high" ? "high suspicion" : "worth asking about"}, from: ${[...G.j, ...G.h].map(x => x[2]).join("; ")}. The app can't confirm it.`);
  if (sum.topDrivers.length) P(`- **Top-ranked root causes:** ${sum.topDrivers.slice(0, 3).map(r => `${r.name} (${r.match.toLowerCase()})`).join("; ")}`);

  H("Background");
  const act = S.profile.protocols.filter(p => p.start && protoStatus(p) === "active");
  P(`- **Running now:** ${act.map(p => `${p.name} (since ${p.start}${p.end ? `, ends ${p.end}` : ""}; ${p.itemIds.map(id => map[id] && map[id].name).filter(Boolean).join(", ") || "no items"})`).join("; ") || "no protocol"}`);
  const past = S.profile.protocols.filter(p => p.end && p.end < t && p.end >= addDays(t, -90)).sort((a, b) => b.end.localeCompare(a.end)).slice(0, 4);
  if (past.length) P(`- **Ended in the last 3 months:** ${past.map(p => `${p.name} (ended ${p.end})`).join("; ")}`);
  for (const f of foodTests().filter(f => f.start <= t && ftEnd(f) >= from)) { const r = foodTestResult(f); P(`- **Food test, ${f.label}:** ${r.title}${r.text ? `. ${r.text}` : ""}`); }
  const yes = INTAKE.filter(q => S.profile.intake[q.k] === "y");
  if (yes.length) { P("- **Health history, answered yes:**"); yes.forEach(q => P(`  - ${q.q}`)); }
  const extra = (S.profile.historyNotes || "").trim();
  if (extra) P(`- **In my own words:** ${extra.replace(/\s*\n+\s*/g, " / ")}`);
  const unit = k => LABMAP[k] && LABMAP[k].unit ? ` ${LABMAP[k].unit}` : "", nm = k => LABMAP[k] ? LABMAP[k].name : k;
  const labs = Object.entries(S.profile.labs || {}).filter(([, v]) => num(v) != null);
  if (labs.length) P(`- **Lab values:** ${labs.map(([k, v]) => `${nm(k)} ${v}${unit(k)}`).join("; ")}`);
  const res = (S.profile.results || []).slice().sort((a, b) => (b.date || "").localeCompare(a.date || "")).slice(0, 8);
  if (res.length) { P("- **Tests on file, newest first:**"); res.forEach(r => { const v = Object.entries(r.values || {}).filter(([, x]) => x !== "" && x != null).map(([k, x]) => `${nm(k)} ${x}${unit(k)}`); P(`  - ${r.date || "no date"}, ${typeName(r.type)}${v.length ? `: ${v.join(", ")}` : ""}${r.notes ? `. Notes: ${r.notes.replace(/\s*\n+\s*/g, " / ")}` : ""}`); }); }

  H("Daily log, oldest first");
  P(`Day scores, symptoms and stress run 0 (best) to 10 (worst). Bristol 1-2 is hard, 3-4 is ideal, 6-7 is loose. Breath readings are from a home device, not a lab test. ${dates.length} of the last 14 days are logged.`);
  P("");
  dates.forEach(d => out.push(...reportDayLines(d, map).map(l => l.replace(/^####/, "###")), ""));
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
}
function viewCheckin() {
  const text = checkinText(), n = Object.keys(S.days).filter(d => d >= addDays(todayStr(), -13) && d <= todayStr()).length;
  return largeTitle("Weekly AI check-in", "A second opinion on your last two weeks") +
    group("", `<div class="row prose">Copy this and paste it into Claude, ChatGPT or another AI. It asks what changed, whether the app's read is right, and for one thing to do this week. Use the same chat each week, so it can compare.</div>
      <div class="row"><textarea id="ci-ask" data-act="ciAsk" rows="2" placeholder="Anything you want to ask this week? (optional)" aria-label="Your question this week">${esc(UI.ciAsk || "")}</textarea></div>
      <div class="row"><span class="row-sub">${n} of 14 days logged · about ${text.split(/\s+/).length.toLocaleString()} words${n < 5 ? ". With this few days, the answer will be mostly guesswork." : ""}</span></div>`) +
    group("", `<button type="button" class="row action" data-act="ciCopy">${icon("check", "lead")}<span class="row-label">Copy check-in</span></button>` +
      (navigator.share ? `<button type="button" class="row action" data-act="ciShare">${icon("chevR", "lead")}<span class="row-label">Share…</span></button>` : ""),
      "It leaves this device only when you copy or share it. The AI you give it to will see your health details, test results and notes.") +
    group("Preview", `<div class="row"><textarea id="ci-text" rows="14" readonly aria-label="Check-in text">${esc(text)}</textarea></div>`) +
    group("", navRow({ label: "Full report for AI", sub: "Everything you've logged, for a new chat", act: "push", attrs: `data-k="report"` }));
}

// ---------- events ----------
function wrapJump(id, tries = 12) {
  const el = page() && page().k === "day" && document.getElementById(id);
  if (el) el.scrollIntoView({ block: "start" }); else if (tries) setTimeout(() => wrapJump(id, tries - 1), 50);
}
document.addEventListener("click", e => {
  const t = e.target.closest("[data-act]");
  if (!t) return;
  const v = t.dataset.v, date = UI.date;
  switch (t.dataset.act) {
    case "wrapOpen": UI.date = t.dataset.date; pushPage({ k: "wrap", date: t.dataset.date }); break;
    case "wrapGo": UI.who = "me"; UI.tab = "journal"; UI.stack[UI.stack.length - 1] = { k: "day", from: "Journal" }; render(); window.scrollTo(0, 0); setTimeout(() => wrapJump(t.dataset.to), 30); break;
    case "wrapStress": touchDay(date).stress = Number(v); haptic(); commitDay(date, true); break;
    case "wrapSkipAll": { const d = touchDay(date); d.skip = [...new Set([...(d.skip || []), ...missingFor(date, true).map(m => m.key)])]; commitDay(date, true); break; }
    case "wrapDone": {
      const day = t.dataset.date;
      if ((S.profile.wrapped || "") < day) S.profile.wrapped = day;
      Store.saveProfile(); haptic(); UI.date = todayStr();
      if (page()) goBack(); else render();
      toast(day === todayStr() ? "Day wrapped up. Good night." : "Done with yesterday.");
      break;
    }
    case "ciCopy": navigator.clipboard.writeText(checkinText()).then(() => toast("Copied. Paste it into your AI chat."), () => {
      if (!page() || page().k !== "checkin") pushPage({ k: "checkin", from: pageTitle(page()) });
      const ta = $("#ci-text"); if (ta) { ta.focus(); ta.select(); } toast("Selected: tap Copy"); }); break;
    case "ciShare": navigator.share({ title: "Case File weekly check-in", text: checkinText() }).catch(err => { if (err && err.name !== "AbortError") toast("Couldn't share. Try Copy check-in instead."); }); break;
  }
});
document.addEventListener("input", e => { if (e.target.id === "ci-ask") UI.ciAsk = e.target.value; });
document.addEventListener("change", e => { if (e.target.id === "ci-ask") { const ta = $("#ci-text"); if (ta) ta.value = checkinText(); } });
// coming back to the app in the evening shows the wrap-up without a restart
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" || UI.loading || (UI.who !== "all" && (UI.who !== "me" || UI.tab !== "journal")) || page() || UI.sheet || /^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName || "")) return;
  if (!!wrapCardHtml(UI.date) !== !!$(".wrap-card")) render();
});

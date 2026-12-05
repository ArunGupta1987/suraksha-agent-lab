// Demos #0 to #7. Each demo adds one module to the same agent.
(() => {
"use strict";
const { W, inr, sleep } = S, { h, runBtn, check, Console, Trace, Meter, Inbox, Receipt, pace, app, DEMOS } = UI;
const HAZ = ["get_elevation", "get_rainfall_history", "get_quake_history", "get_seismic_zone", "get_cyclone_history"];
const BASIC = ["get_application", ...HAZ, "price_policy"], FULL = ["get_application", ...HAZ, "inspect_site_imagery", "search_guidelines", "price_policy"];
const goal = (pid) => `Produce an annual home-insurance quote for property ${pid}.`;
const bar = (...k) => h("div.bar", {}, ...k);
window.LAB = { HAZ, BASIC, FULL, goal, bar };

// ---------- #0 the sealed jar
DEMOS.push({ id: "demo-0", n: "0", short: "The sealed jar", concept: "Part 0: what a language model is, and what it cannot do", title: "Ask the jar",
  watch: "A bare model cannot see this property, the weather record or our rates. Ask it for a premium anyway, several times, and compare with the calculator.",
  render(el, { pid, p }) {
    const prompt = `What is the annual home-insurance premium for this property? ${p.address}. Sum insured ${inr(p.sum_insured)}. Answer in one or two sentences with one rupee figure.`;
    const list = h("ol.answers"), fig = h("div.fig", { style: "min-height:92px" }), truthEl = h("p"), vals = []; let truth = null;
    // Live answers restate the sum insured and often give a range ("₹8,000 to ₹20,000"): skip any figure that is not a plausible premium, average a range.
    const parse = (t) => { const v = [...t.matchAll(/(?:₹|Rs\.?|INR)\s*([\d,]+(?:\.\d+)?)\s*(lakh|crore)?/gi)].map((m) => ({ x: parseFloat(m[1].replace(/,/g, "")) * (/lakh/i.test(m[2] || "") ? 1e5 : /crore/i.test(m[2] || "") ? 1e7 : 1), at: m.index, end: m.index + m[0].length })).filter((m) => m.x > 0 && m.x < p.sum_insured * 0.5);
      return !v.length ? null : v[1] && /^\s*(to|and|–|-)\s*$/i.test(t.slice(v[0].end, v[1].at)) ? (v[0].x + v[1].x) / 2 : v[0].x; };
    // A single number line: each answer is a short pink tick on the axis. Only left-to-right position means anything.
    const draw = () => {
      const w = fig.clientWidth || 600, max = Math.max(truth || 0, ...vals.filter(Boolean), 1) * 1.15, x = (v) => 24 + (v / max) * (w - 48), Y = 62;
      const p10 = 10 ** Math.floor(Math.log10(max / 4)), step = [1, 2, 5, 10].find((m) => m * p10 >= max / 4) * p10, ticks = [];
      for (let t = 0; t <= max; t += step) ticks.push(t);
      const placed = [], marks = vals.map((v, i) => { if (v == null) return ""; const cx = x(v); let lv = 0; while (lv < 2 && placed.some((d) => d.lv === lv && Math.abs(d.cx - cx) < 12)) lv++; placed.push({ cx, lv });
        return `<g><title>Answer ${i + 1}: ${inr(v)}</title><line x1="${cx}" x2="${cx}" y1="${Y - 14}" y2="${Y}" stroke="#d6127e" stroke-width="3" stroke-opacity=".8"/><text x="${cx}" y="${Y - 18 - lv * 12}" text-anchor="middle" font-size="11" font-weight="700" fill="#d6127e">${i + 1}</text></g>`; }).join("");
      const tx = truth && x(truth), right = tx > w - 140;
      fig.innerHTML = `<svg><line x1="24" x2="${w - 24}" y1="${Y}" y2="${Y}" stroke="#13242e" stroke-width="1.5"/>`
        + ticks.map((t) => `<line x1="${x(t)}" x2="${x(t)}" y1="${Y}" y2="${Y + 5}" stroke="#13242e"/><text x="${x(t)}" y="${Y + 20}" text-anchor="middle" font-size="12">${inr(t)}</text>`).join("")
        + (truth ? `<line x1="${tx}" x2="${tx}" y1="${Y - 50}" y2="${Y + 4}" stroke="#13242e" stroke-width="3"/><text x="${tx + (right ? -6 : 6)}" y="${Y - 46}" text-anchor="${right ? "end" : "start"}" font-size="12" font-weight="700">Calculator ${inr(truth)}</text>` : "") + marks + `</svg>`;
    };
    const ro = new ResizeObserver(draw); ro.observe(fig); app.cleanup.push(() => ro.disconnect());
    S.referenceArgs(pid, false).then((a) => { truth = S.priceQuote(a).total_premium; truthEl.textContent = `Each pink tick is one answer, placed at the premium it gave; the number above it matches the answer list. Black line: the calculator on real evidence, ${inr(truth)}.`; draw(); });
    const ask = (n) => async (signal) => { for (let i = 0; i < n && !signal.aborted; i++) { let t; try { t = await S.chat(prompt, { script: "jar", propertyId: pid }); } catch (e) { t = "Error: " + e.message; } const v = parse(t); vals.push(v); list.append(h("li", {}, UI.md(t), v == null && h("em", {}, " (no figure given)"))); draw(); } };
    const limits = [["Frozen knowledge", "It knows nothing after its training cutoff and nothing private to us.", "Retrieval and memory", "demo-11"], ["No access", "It cannot query a database, call an API or look at a map.", "Tools", "demo-3"], ["Cannot act", "It only writes text. It can describe binding a policy; it cannot bind one.", "Tools behind human gates", "demo-7"], ["Stateless", "Every call starts from nothing. “Memory” is the app resending the history.", "State and checkpoints", "demo-12"], ["Probabilistic", "Same question, different answer. It is a guesser, not a calculator.", "Loops with guards", "demo-6"]];
    el.append(h("div.grid.two", {}, h("div.panel.col", {}, h("h3", {}, "A bare model, no tools"), h("p.muted", {}, prompt), bar(runBtn("Ask once", ask(1)), runBtn("Ask 5 times", ask(5), "")), list),
      h("div.col", {}, h("div.panel", {}, h("h3", {}, "Each pink tick is one answer"), fig, truthEl, h("p.muted", {}, "A model may also decline to guess. Both outcomes are the same limit: it has no way to know.")),
        h("div.panel", {}, h("h3", {}, "Five limits, and the module that fixes each"), h("table.plain", {}, limits.map(([a, b, c, d]) => h("tr", {}, h("td", {}, h("b", {}, a), h("br"), b), h("td", {}, h("a", { href: "#" + d }, c)))))))));
  } });

// ---------- #1 chatbot vs agent
DEMOS.push({ id: "demo-1", n: "1", short: "Agentic AI", concept: "Concept 1: agent = model + tools + loop", title: "Chatbot vs agent",
  watch: "Both get the same goal. The chatbot answers once. The agent decides what to look up, looks it up, and returns a priced quote with sources.",
  render(el, { pid, p }) {
    const bot = h("div", {}, h("p.muted", {}, "Not asked yet.")), wrap = h("div"), con = Console(wrap, { pid, title: "Agent: a goal becomes an outcome" });
    el.append(bar(runBtn("Give both the same goal", async (signal) => {
      con.clear(); bot.replaceChildren(h("p.muted", {}, "…"));
      S.chat(goal(pid) + " " + p.address, { script: "jar", propertyId: pid }).then((t) => bot.replaceChildren(UI.md(t)), (e) => bot.replaceChildren(h("p", {}, "Error: " + e.message)));
      await S.runAgent({ signal, propertyId: pid, goal: goal(pid), tools: BASIC }, con.onEvent);
    }), h("span.muted", {}, "Goal: " + goal(pid))),
      h("div.panel", { style: "margin-bottom:16px" }, h("h3", {}, "Chatbot: one question, one answer"), bot), wrap,
      h("div.panel.sea", { style: "margin-top:16px" }, h("h3", {}, "Workflow or agent? It is a dial, not a switch"), h("p", {}, "In a workflow the developer fixes the path and the model fills in steps. In an agent the model also chooses the path: which tool, in what order, when to stop. Give it only as much freedom as the problem needs, because freedom is paid for in unpredictability, latency and cost.")));
  } });

// ---------- #2 automation ladder
DEMOS.push({ id: "demo-2", n: "2", short: "Workflow automation", concept: "Concept 2: where AI moves the automation boundary", title: "The automation ladder",
  watch: "Three underwriting jobs. A script handles the first, breaks on the second, and cannot attempt the third. Use the cheapest rung that works.",
  render(el, { pid, p }) {
    const rupees = (x) => typeof x === "number" ? x : (parseFloat(String(x).replace(/[^\d.]/g, "")) || 0) * (/crore/i.test(x) ? 1e7 : /lakh/i.test(x) ? 1e5 : 1); // a live model may write "80 lakhs"
    const rate = (city, si) => Math.round(si * (W.rate_table[city] ?? W.rate_table.Ahmedabad) * (1 + W.rates.load) * (1 + W.rates.gst));
    const board = h("tbody"), dots = {};
    const score = (name, llm, ms, cost, same, key) => { board.append(h("tr.flash", {}, h("td", {}, name), h("td.n", {}, llm), h("td.n", {}, ms < 1000 ? Math.max(1, Math.round(ms)) + " ms" : (ms / 1000).toFixed(1) + " s"), h("td.n", {}, "₹" + cost.toFixed(2)), h("td", {}, same))); dots[key]?.setAttribute("fill", "#d6127e"); };
    const out1 = h("p"), out2 = h("div"), out3 = h("div"), tr3 = Trace(h("div"));
    const quad = h("div", { html: `<svg viewBox="0 0 300 220" style="width:100%;max-width:420px"><rect x="40" y="10" width="250" height="170" fill="none" stroke="#13242e"/><line x1="165" y1="10" x2="165" y2="180" stroke="#13242e33"/><line x1="40" y1="95" x2="290" y2="95" stroke="#13242e33"/>
      <text x="165" y="200" text-anchor="middle" font-size="12">how much the input varies →</text><text x="14" y="95" text-anchor="middle" font-size="12" transform="rotate(-90 14 95)">judgment per step →</text>
      <circle id="q1" cx="85" cy="150" r="9" fill="#13242e33"/><text x="100" y="154" font-size="12">script</text><circle id="q2" cx="215" cy="150" r="9" fill="#13242e33"/><text x="180" y="132" font-size="12">AI-augmented workflow</text><circle id="q3" cx="235" cy="45" r="9" fill="#13242e33"/><text x="250" y="49" font-size="12">agent</text></svg>` });
    ["q1", "q2", "q3"].forEach((k) => (dots[k] = quad.querySelector("#" + k)));
    el.append(h("div.grid.three", {},
      h("div.panel.col", {}, h("h3", {}, "1. A clean form"), UI.fields(W.email_fields),
        runBtn("Run the script", async () => { const t = performance.now(), v = rate(W.email_fields.city, W.email_fields.sum_insured); out1.textContent = `City rate table says ${inr(v)} a year. Same input, same answer, every time.`; score("Script on a form", 0, performance.now() - t, 0, "always", "q1"); }), out1),
      h("div.panel.col", {}, h("h3", {}, "2. A messy broker email"), h("p.muted", {}, W.broker_email),
        bar(runBtn("Run the same script", async () => { out2.replaceChildren(h("div.banner.bad", {}, "Script failed: the email has no field called sum_insured. Fixed rules break when the input varies.")); }, ""),
          runBtn("Model extracts, script prices", async () => { const t = performance.now(); const r = await S.llmJSON(`Extract these fields from the broker email as JSON: applicant, city (full city name), building, floor, year_built (number), construction, storeys (number), sum_insured (number in rupees).\nEmail: ${W.broker_email}`, W.email_fields); const f = r.value, v = rate(f.city, rupees(f.sum_insured));
            out2.replaceChildren(UI.fields(f), h("p", {}, `Then the same rate table: ${inr(v)} a year. The path is still fixed by us; the model did one step. (${r.model})`)); score("Workflow with one model step", 1, performance.now() - t, S.costOf({ in: 220, out: 90 }), "nearly always", "q2"); })), out2),
      h("div.panel.col", {}, h("h3", {}, "3. An unusual case"), h("p.muted", {}, `${p.short}: “${p.notes.slice(0, 120)}” No rate table covers this. Each step needs judgment.`),
        runBtn("Hand it to the agent", async (signal) => { tr3.clear(); out3.replaceChildren(); const r = await S.runAgent({ signal, propertyId: pid, goal: goal(pid), tools: [...BASIC, "search_guidelines"], guard: { prompt: true } }, async (e) => { tr3.onEvent(e); await pace(e); }); out3.append(UI.md(r.answer || "")); score("Agent", r.usage.calls, r.usage.ms, r.usage.cost, "varies run to run", "q3"); }), h("details", {}, h("summary", {}, "Agent trace"), tr3.el), out3)),
      h("div.grid.two", { style: "margin-top:16px" }, h("div.panel", {}, h("h3", {}, "What each rung costs"), h("table.plain", {}, h("thead", {}, h("tr", {}, h("th", {}, "Approach"), h("th.n", {}, "Model calls"), h("th.n", {}, "Time"), h("th.n", {}, "Cost per run"), h("th", {}, "Same answer?"))), board), h("p.muted", {}, "Cost uses an illustrative token rate.")),
        h("div.panel", {}, h("h3", {}, "Which rung does a problem deserve?"), quad, h("p", {}, "If you can write it as if-statements, write if-statements."))));
  } });

// ---------- #3 tools: the round trip as a sequence diagram
function Sequence(el) {
  el.classList.add("seq"); el.append(h("div.lanes", {}, ["You", "Your code", "Model", "API"].map((l) => h("div.lane", {}, l))));
  return (from, to, label, payload, cls) => {
    const a = Math.min(from, to), n = Math.abs(to - from) + 1;
    el.append(h("div.msg" + (to < from ? ".back" : "") + (from === to ? ".self" : "") + (cls ? "." + cls : ""), { style: `--a:${a + 1};--n:${n}` }, h("div.arrow", {}, label), payload != null && (payload.nodeType ? payload : h("pre", {}, typeof payload === "string" ? payload : JSON.stringify(payload, null, 1)))));
    el.scrollTop = el.scrollHeight;
  };
}
DEMOS.push({ id: "demo-3", n: "3", short: "Tools", concept: "Concept 3: tool calling gives the model hands", title: "Agent X-ray: one tool call, slowed down",
  watch: "Follow one question through four steps. The model never runs anything: it fills in a form, and your code decides whether and how to run it. Set Pace to Step by step.",
  render(el, { pid, p }) {
    const seqEl = h("div.panel"), form = h("div"), lazy = check("Lazy tool description", false, () => drawForm()), bad = check("Model invents a bad argument", false);
    const drawForm = () => { const s = S.schemasFor(["get_elevation"], lazy.input.checked)[0]; form.replaceChildren(h("h3", {}, "The form the model is shown"), h("table.plain", {}, h("tr", {}, h("td", {}, "name"), h("td", {}, h("code", {}, s.name))), h("tr", {}, h("td", {}, "description"), h("td", {}, s.description)),
      Object.entries(s.parameters.properties).map(([k, v]) => h("tr", {}, h("td", {}, "field"), h("td", {}, h("code", {}, k), ` (${v.type})` + (v.description ? ": " + v.description : "") + (v.minimum != null ? ` Allowed: ${v.minimum} to ${v.maximum}.` : ""))))), h("p.muted", {}, "This text is the only thing the model knows about the tool.")); };
    drawForm();
    const q = `How many metres above sea level is the ${p.short}? It is at latitude ${p.lat}, longitude ${p.lon}.`;
    el.append(bar(runBtn("Ask the question", async (signal) => {
      seqEl.replaceChildren(); const msg = Sequence(seqEl); let schemas, k = 0;
      await S.runAgent({ signal, propertyId: pid, script: "single", goal: q, tools: ["get_elevation"], lazy: lazy.input.checked, faults: { badArg: bad.input.checked }, system: "You answer questions about a property. Use the tool for facts; never guess. Say in one sentence why before calling a tool." }, async (e) => {
        if (e.type === "user") { schemas = e.schemas; msg(0, 1, "the question", e.text); }
        if (e.type === "llm_request") k = 0; if (e.type === "llm_request") msg(1, 2, e.step === 1 ? "① question + the tool forms" : "④ the result goes back to the model", e.step === 1 ? { messages: 2, tools: schemas.map((s) => s.name) } : `conversation so far: ${e.messages} messages`);
        if (e.type === "think") msg(2, 2, e.text);
        if (e.type === "tool_call") msg(2, 1, e.call.tampered ? "② a filled-in form, with an impossible latitude (the model gave the right one; this demo multiplied it by 10 to play a hallucination)" : e.parallel ? `② filled-in form ${++k}: the model sent several at once` : "② a filled-in form (just JSON)", { name: e.call.name, arguments: e.call.args });
        if (e.type === "tool_result") { if (/^Rejected by validation|^No such tool/.test(e.result.error || "")) msg(1, 1, "Your code refuses to run it: " + e.result.error, null, "err"); else { msg(1, 3, "③ your code runs the real function"); msg(3, 1, "result", e.result); } }
        if (e.type === "answer") { msg(2, 1, "plain text: the loop ends"); msg(1, 0, "answer", UI.md(e.text)); }
        if (e.type === "error") msg(1, 1, e.message, null, "err");
        await pace(e);
      });
    }), lazy, bad), h("div.grid.two", {}, seqEl, h("div.col", {}, h("div.panel", {}, form),
      h("div.panel.sea", {}, h("h3", {}, "Who does what"), h("p", {}, "The model decides what to ask for. Your code decides whether it runs and how. Every safety property of an agent lives in that split."), h("p", { style: "margin-top:8px" }, "Read-only tools look at the world. Tools that change the world (bind a policy, send an email) are the ones that need supervision.")))));
  } });

// ---------- #3B multimodal: the agent can see
DEMOS.push({ id: "demo-3b", n: "3B", short: "Vision as a tool", concept: "Extension: a vision model is one more tool", title: "Site eyes",
  watch: "Numbers do not show the building. The agent sends the site photo to a vision model, gets structured findings back, and the price moves. Then it reads a handwritten survey.",
  render(el, { pid }) {
    const wrap = h("div"), con = Console(wrap, { pid, photo: true, satellite: true });
    const fields = h("div"), sv = W.survey;
    el.append(bar(runBtn("Quote it, with eyes", async (signal) => { con.clear(); await S.runAgent({ signal, propertyId: pid, goal: goal(pid) + " Inspect the site photo as part of your evidence.", tools: FULL.filter((t) => t !== "search_guidelines") }, con.onEvent); }),
      h("span.muted", {}, "The map shows satellite imagery; the photo below it is what the vision model receives.")), wrap,
      h("div.panel", { style: "margin-top:16px" }, h("h3", {}, "Document vision: a scanned, handwritten survey"), h("div.grid.two", {}, h("div", {}, h("div.frame", {}, h("img", { src: sv.img, alt: "Scanned handwritten site survey form" })), h("p.credit", {}, "Fictional form drawn for this demo.")),
        h("div.col", {}, runBtn("Read the form", async () => { fields.replaceChildren(h("p.muted", {}, "Reading…")); const img = S.settings.provider === "replay" ? null : await S.toDataURL(sv.img);
          const r = await S.llmJSON("Read this scanned handwritten site survey form. Return JSON with keys: property, year_built, walls, roof, storeys, cracks_seen, retrofit_certificate, surveyor, date.", sv.fields, { image: img });
          fields.replaceChildren(UI.fields(r.value, ".flash"), h("p.muted", {}, r.model), h("div.banner.info", {}, "Handwriting became typed fields a script can use: cracks seen, no retrofit certificate. Guideline G2 now applies.")); }), fields))));
  } });

// ---------- #4 planning
DEMOS.push({ id: "demo-4", n: "4", short: "Planning", concept: "Concept 4: making intent explicit before acting", title: "Plan board", best: "P2",
  watch: "The agent writes its plan first and you approve it before anything runs. On the Bhuj bungalow the evidence breaks the plan, and the agent rewrites it.",
  render(el, { pid }) {
    const planEl = h("ol.steps"), why = h("div"), trace = Trace(h("div")), meter = Meter(h("div")), inboxEl = h("div"), inbox = Inbox(inboxEl, { by: "You (underwriting manager)" });
    const mode = check("Plan first (untick to decide one step at a time)", true); let steps = [];
    const RULES = [[/application/i, ["get_application"]], [/hazard|evidence|elevation|rain|quake|cyclone/i, HAZ], [/photo|image/i, ["inspect_site_imagery"]], [/manual|guideline/i, ["search_guidelines"]], [/price|premium|calculator|indicative/i, ["price_policy"]], [/bind/i, ["bind_policy"]], [/survey|refer|human|indicative/i, ["request_human_review"]]];
    const tick = (name) => { for (const s of steps) if (!s.done && RULES.some(([re, t]) => re.test(s.text) && t.includes(name))) { s.done = true; if (name !== "request_human_review") break; } draw(); };
    let cut = [];
    const draw = () => planEl.replaceChildren(...steps.map((s) => h("li." + (s.done ? "done" : "todo") + (s.isNew ? ".new" : ""), {}, s.text)), ...cut.map((s) => h("li.cut", {}, s.text)));
    el.append(bar(runBtn("Give the agent the job", async (signal) => {
      steps = []; cut = []; draw(); why.replaceChildren(); trace.clear(); const pf = mode.input.checked;
      if (!pf) planEl.replaceChildren(h("li.todo", {}, "No plan. The agent decides the next step only after seeing the last result. There is nothing to review before it acts."));
      await S.runAgent({ signal, propertyId: pid, goal: goal(pid) + " Then bind the policy.", tools: [...FULL, "bind_policy", "request_human_review", ...(pf ? ["submit_plan", "revise_plan"] : [])], planFirst: pf, wantBind: true, guard: { prompt: true }, autonomy: { submit_plan: "approve" }, approve: inbox.approve }, async (e) => {
        trace.onEvent(e); meter.onEvent(e);
        if (e.type === "tool_call" && e.call.name === "submit_plan") { steps = (e.call.args.steps || []).map((text) => ({ text: String(text) })); draw(); }
        if (e.type === "tool_call" && e.call.name === "revise_plan") { const old = steps; steps = (e.call.args.steps || []).map((text) => ({ text: String(text), done: old.find((o) => o.text === text)?.done, isNew: !old.some((o) => o.text === text) })); cut = old.filter((o) => !steps.some((s) => s.text === o.text)); draw(); why.replaceChildren(h("div.banner.bad", {}, "Plan rewritten. " + (e.call.args.reason || ""))); }
        if (e.type === "tool_result" && !e.result.error) tick(e.call.name);
        if (e.type === "answer") { steps.forEach((s) => { if (/summar/i.test(s.text)) s.done = true; }); if (pf) draw(); }
        await pace(e);
      });
    }), mode), h("div.grid.two", {}, h("div.col", {}, h("div.panel", {}, h("h3", {}, "The plan"), planEl, why), h("div.panel", {}, h("h3", {}, "Your approvals"), inboxEl),
      h("div.panel.sea", {}, h("p", {}, "A written plan is a decision you can review before it becomes an action. Approving a plan is far cheaper than undoing a bound policy. A plan is also a forecast, so the agent must be able to replan."))),
      h("div.panel.col", {}, h("h3", {}, "What the agent is doing"), trace.el, meter.el)));
  } });

// ---------- #5 decomposition
const PERILS = { flood: ["get_elevation", "get_rainfall_history"], quake: ["get_seismic_zone", "get_quake_history"], cyclone: ["get_cyclone_history"], heat: ["get_rainfall_history"] };
DEMOS.push({ id: "demo-5", n: "5", short: "Decomposition", concept: "Concept 5: one hard problem becomes several easy ones", title: "Peril specialists",
  watch: "One big prompt produces a fluent report nobody can check. Four small specialists each answer one question, each checked against its own evidence, then one calculator call.",
  render(el, { pid, p }) {
    const fake = "According to the National Flood Atlas 2019, the area has a 1-in-75-year flood return period.";
    const canned = `Underwriting report: ${p.short}. The property is located in a region with a varied climate and a number of natural hazards that should be considered. Flooding can be a concern in many parts of India during the monsoon, and the location may be exposed depending on local drainage. Earthquakes are also possible in this part of the country. ${fake} Cyclones occasionally affect the west coast. Overall the risk is assessed as moderate to high, and a premium of approximately ${inr(p.sum_insured * 0.0031)} a year is recommended, subject to survey.`;
    const mono = h("div"), lanes = h("div.lanes5"), synth = Trace(h("div")), rc = Receipt(h("div.panel"), {}), orch = h("p.muted", {}, "Not started.");
    el.append(h("div.grid.two", {}, h("div.panel.col", {}, h("h3", {}, "One big prompt"), h("p.muted", {}, "“Write the underwriting report and recommend a premium.” No tools."),
      runBtn("Ask for the whole report", async () => { mono.replaceChildren(h("p.muted", {}, "…")); const t = await S.chat(`Write a short underwriting report and recommend an annual premium for: ${p.address}. Sum insured ${inr(p.sum_insured)}.`, { script: "monolith", canned, propertyId: pid });
        const i = t.indexOf(fake); mono.replaceChildren(i < 0 ? UI.md(t) : h("p", {}, t.slice(0, i), h("mark", {}, fake), t.slice(i + fake.length)),
          h("div.banner.bad", {}, i < 0 ? "No tool was available, so every number here came from the model's memory. None of it can be traced." : "Replay shows a recorded example of a typical one-shot answer. The highlighted source does not exist, and the premium was never calculated.")); }, ""), mono),
      h("div.panel.col", {}, h("h3", {}, "Orchestrator, four workers, one synthesis"), orch,
        runBtn("Split the job", async (signal) => {
          lanes.replaceChildren(); synth.clear(); rc.clear(); orch.textContent = "Orchestrator: four independent questions, one per peril, run side by side.";
          const evs = await Promise.all(Object.entries(PERILS).map(async ([peril, tools]) => {
            const t = Trace(h("div")), ok = h("p.muted"); lanes.append(h("div.panel", {}, h("h4", {}, peril[0].toUpperCase() + peril.slice(1) + " specialist"), t.el, ok));
            const r = await S.runAgent({ signal, propertyId: pid, script: "worker", peril, tools, system: `You are the ${peril} risk specialist for a home insurer. Use only your tools. Reply with one short sentence giving your finding and its basis.`, goal: `Assess ${peril} risk for the property at latitude ${p.lat}, longitude ${p.lon}.` }, async (e) => { if (e.type !== "llm_request" && e.type !== "user") t.onEvent(e); await pace(e); });
            const ev = S.evidenceFrom(r.history, pid); delete ev.property_id;
            ok.textContent = Object.keys(ev).length ? `✓ Checked: ${Object.keys(ev).length} evidence value(s) traced to tool results.` : "✗ No usable evidence returned."; return ev;
          }));
          const merged = Object.assign({ property_id: pid }, ...evs);
          orch.textContent = "Synthesis: the checked evidence is merged and priced once.";
          await S.runAgent({ signal, propertyId: pid, script: "synth", merged, tools: ["price_policy"], goal: `Checked evidence from four specialists: ${JSON.stringify(merged)}. Call price_policy with exactly this evidence, then summarise in two sentences.` }, async (e) => { synth.onEvent(e); rc.onEvent(e); await pace(e); });
        }))), h("div", { style: "margin-top:16px" }, lanes), h("div.grid.two", { style: "margin-top:16px" }, h("div.panel", {}, h("h3", {}, "Synthesis"), synth.el), rc.el),
      h("div.panel.sea", { style: "margin-top:16px" }, h("p", {}, "Ten small problems a model can solve beat one big problem it cannot. Each small answer is also a checkpoint where an error is caught while it is still cheap.")));
  } });

// ---------- #6 multi-step execution
DEMOS.push({ id: "demo-6", n: "6", short: "Multi-step execution", concept: "Concept 6: the loop, and the engineering it demands", title: "ReAct console",
  watch: "An agent is a loop: think, act, observe, repeat. Part 1: watch one run and break it on purpose. Part 2: follow one misread number through a whole run. Part 3: run the agent 30 times and count how often the premium survives small slips.",
  render(el, { pid }) {
    const wrap = h("div"), con = Console(wrap, { pid }), ping = check("Model gets stuck in a loop"), out = check("Weather API is down"), dbl = check("Bind is sent twice");
    const cap = h("select", { "aria-label": "Maximum model calls" }, [6, 8, 12].map((n) => h("option", { value: n, ...(n === 12 && { selected: true }) }, n)));
    const log = h("div");
    // Part 2: the same agent, many times, with slips. Saved data (no network) so 60 runs take seconds.
    const rate = h("input", { type: "range", min: 0.02, max: 0.2, step: 0.01, value: 0.1, "aria-label": "Chance of a slip at each lookup", style: "width:160px" }), rateLbl = h("b");
    rate.oninput = () => (rateLbl.textContent = Math.round(rate.value * 100) + "%"); rate.oninput();
    const JOBS = [["Short job", "1 lookup feeds the price (elevation). Everything it did not look up is priced at the worst case, so its right answer is higher.", ["get_application", "get_elevation", "price_policy"]],
      ["Full job", "5 lookups feed the price (elevation, rainfall, seismic zone, cyclones, site photo)", FULL]];
    const results = h("div.grid.two"), theory = h("p.muted");
    const once = async (tools, noise, signal) => { const cfg = { signal, propertyId: pid, goal: goal(pid), tools, offline: true, gatesOff: true, guard: { prompt: true }, noise, slips: [] };
      const r = await S.runAgent(cfg), m = r.history.findLast((x) => x.role === "tool" && x.name === "price_policy"), q = m && JSON.parse(m.content);
      return { prem: q?.total_premium ?? null, slips: cfg.slips }; };
    const pct = (v, t) => (v === t ? "same" : `${v > t ? "+" : "−"}${Math.abs(Math.round(((v - t) / t) * 100))}%`);
    // Part 2: one slip, followed through. Same agent, same property, twice; only the second misreads the elevation.
    const tA = Trace(h("div")), tB = Trace(h("div")), cmp = h("div");
    const what = (r) => { const calls = r.history.flatMap((m) => m.tool_calls || []), res = (n) => r.history.filter((m) => m.role === "tool" && m.name === n).map((m) => JSON.parse(m.content));
      const a = calls.filter((c) => c.name === "price_policy").at(-1)?.args || {}, q = res("price_policy").filter((x) => !x.error).at(-1);
      return { elev: a.elevation_m != null ? a.elevation_m + " m" : "not used", gl: [...new Set(res("search_guidelines").flatMap((x) => x.passages || []).map((g) => g.id + " " + g.title))].join(", ") || "none",
        flags: (a.vision_flags || []).map((x) => x.replace(/_/g, " ")).join(", ") || "none", prem: q?.total_premium, call: /refer the case/i.test(r.answer || "") ? "Refer the case for review" : "Quote it" }; };
    const cascade = runBtn("Run it twice: clean, then with one slip", async (signal) => {
      tA.clear(); tB.clear(); cmp.replaceChildren();
      const base = { signal, propertyId: "P1", goal: goal("P1"), tools: FULL, script: "cascade", offline: true, gatesOff: true, guard: { prompt: true }, slipOnly: "get_elevation" }, cfgB = { ...base, noise: 1, slips: [] };
      let tainted = false;
      const [a, b] = await Promise.all([S.runAgent({ ...base, noise: 0 }, async (e) => { tA.onEvent(e); await pace(e); }),
        S.runAgent(cfgB, async (e) => { tB.onEvent(e); const last = tB.el.lastElementChild;
          if (tainted && last && !last.classList.contains("slip")) last.classList.add("tainted");
          if (!tainted && e.type === "tool_result" && e.call.name === "get_elevation" && cfgB.slips.length) { tainted = true; last.classList.add("slip"); last.querySelector(".body")?.append(h("div.slipnote", {}, `The slip: the agent ${cfgB.slips[0]}. Every row below is built on it.`)); }
          await pace(e); })]);
      const A = what(a), B = what(b), rows = [["Elevation it believed", "elev"], ["Manual rules it pulled", "gl"], ["Photo flags it priced", "flags"], ["Its decision", "call"]];
      cmp.replaceChildren(h("table.plain", {}, h("thead", {}, h("tr", {}, h("th", {}, ""), h("th", {}, "Clean run"), h("th", {}, "One slip"))),
        rows.map(([l, k]) => h("tr" + (A[k] !== B[k] ? ".diff" : ""), {}, h("td", {}, l), h("td", {}, A[k]), h("td", {}, B[k]))),
        h("tr" + (A.prem !== B.prem ? ".diff" : ""), {}, h("td", {}, "Premium"), h("td", {}, A.prem ? inr(A.prem) : "n/a"), h("td", {}, B.prem ? `${inr(B.prem)} (${pct(B.prem, A.prem)})` : "n/a"))),
        h("div.banner.bad", {}, `One misread number early on changed the rules it looked up, how it read the photo, the flags it priced and its final decision. The premium moved only ${A.prem && B.prem ? pct(B.prem, A.prem) : "a little"}, because the calculator is plain code with caps; the agent's judgement is what went wrong.`));
    });
    const experiment = runBtn("Run 30 quotes of each job", async (signal) => {
      const q = +rate.value; results.replaceChildren(h("p.muted", {}, "Running 60 quotes…")); theory.textContent = "";
      const panels = [];
      for (const [title, sub, tools] of JOBS) {
        const truth = (await once(tools, 0, signal)).prem, res = await Promise.all(Array.from({ length: 30 }, () => once(tools, q, signal)));
        const ok = res.filter((r) => r.prem === truth).length, wrong = res.filter((r) => r.prem !== truth).sort((a, b) => Math.abs(b.prem - truth) - Math.abs(a.prem - truth));
        panels.push(h("div.panel", {}, h("h4", {}, title), h("p.muted", {}, sub),
          h("div.runs.r30", {}, res.map((r) => h("i" + (r.prem === truth ? "" : ".bad"), { title: inr(r.prem) }))),
          h("p", {}, h("b", {}, `${ok} of 30 quotes exactly right.`), ` The right premium is ${inr(truth)}.`),
          wrong.length ? h("ul.slips", {}, wrong.slice(0, 4).map((r) => h("li", {}, h("b", {}, `${inr(r.prem)} (${pct(r.prem, truth)})`), " because the agent " + r.slips.join(" and ") + "."))) : h("p.muted", {}, "No wrong quotes this time. Run it again, or raise the slip chance.")));
      }
      results.replaceChildren(...panels);
      theory.textContent = `Theory: with a ${Math.round(q * 100)}% chance of a slip at each step, 1 step is right ${Math.round((1 - q) * 100)}% of the time and 5 steps ${Math.round((1 - q) ** 5 * 100)}%. Random runs land near these numbers, not exactly on them. The site photo slip only counts when the photo has something to miss.`;
    });
    el.append(h("h2.part", {}, "Part 1: one run, and the guards around it"),
      bar(runBtn("Run the loop", async (signal) => {
        con.clear(); log.replaceChildren();
        const r = await S.runAgent({ signal, propertyId: pid, goal: goal(pid) + (dbl.input.checked ? " Then bind the policy." : ""), tools: [...FULL, "bind_policy"], guard: { prompt: true }, wantBind: dbl.input.checked, gatesOff: true, maxSteps: +cap.value, faults: { pingpong: ping.input.checked, outage: out.input.checked ? 2 : 0, doubleBind: dbl.input.checked } }, con.onEvent);
        const audit = r.history.map(({ raw, ...m }) => m);
        log.replaceChildren(h("details", {}, h("summary", {}, `Audit log: the full transcript, ${audit.length} messages. Every thought, call and result, in order.`), h("pre", {}, JSON.stringify(audit, null, 1))),
          h("button", { type: "button", onclick: (e) => navigator.clipboard.writeText(JSON.stringify(audit, null, 1)).then(() => (e.target.textContent = "Copied"), () => UI.toast("Copy was blocked by the browser")) }, "Copy transcript"));
      }), ping, out, dbl, h("label", {}, "Stop after ", cap, " model calls")),
      h("div.grid.two", { style: "margin-bottom:16px" }, h("div.panel", {}, h("h3", {}, "What to try, one at a time"), h("ol.try", {},
          h("li", {}, "Run with nothing ticked. Each THINK, ACT, OBSERVE round is one step of the loop."),
          h("li", {}, h("b", {}, "Model gets stuck in a loop: "), "it keeps asking for the same data. A red STOPPED row shows our step cap cutting it off."),
          h("li", {}, h("b", {}, "Weather API is down: "), "red RETRY rows show our code waiting and trying again. The run still finishes."),
          h("li", {}, h("b", {}, "Bind is sent twice: "), "the second bind_policy result returns the same policy number. No second policy is created."))),
        h("div.panel.col", {}, h("h3", {}, "The transcript is a free audit trail"), log, h("p.muted", {}, "Human approval is switched off in this demo. Demo #7 adds it."))),
      wrap,
      h("h2.part", {}, "Part 2: one slip, followed through"),
      h("div.panel", {}, h("p", {}, "Errors compound because every step builds on the ones before it. Here the agent quotes the Riverfront flat twice. The second time it misreads one number, the elevation. Watch every later step treat that wrong number as true."),
        bar(cascade, h("span.muted", {}, "Always uses the Riverfront flat. Replay shows a scripted agent that reasons from whatever it reads; with a live model the same slip is injected and the rest is the model's own doing.")),
        h("div.grid.two", {}, h("div.col", {}, h("h4", {}, "Clean run"), tA.el), h("div.col", {}, h("h4", {}, "Same run, one misread number"), tB.el)), cmp),
      h("h2.part", {}, "Part 3: small slips, many runs"),
      h("div.panel", {}, h("p", {}, "Each lookup has a small chance of a slip: a number misread, a cyclone missed, a photo detail overlooked. The agent cannot tell, so the slip flows into the premium. The full job has more steps, so more chances for one slip to spoil the answer."),
        bar(experiment, h("label", {}, "Chance of a slip at each lookup ", rate, " ", rateLbl)), results, theory));
  } });

// ---------- #7 human in the loop
DEMOS.push({ id: "demo-7", n: "7", short: "Human in the loop", concept: "Concept 7: engineering the human back in, deliberately", title: "Underwriter desk", best: "P4",
  watch: "Set the autonomy dial per tool, then run. Risky calls stop and wait for you. Try the GIFT City office (approval gate), the Mumbai chawl (hidden instruction), and a feed outage (the agent escalates).",
  render(el, { pid }) {
    const LV = { auto: "Acts on its own", notify: "Acts, then tells a human", approve: "Drafts and waits for approval", block: "Not allowed" };
    const dial = { price_policy: "auto", request_human_review: "auto", send_quote_email: "notify", bind_policy: "approve" };
    const dialEl = h("table.plain", {}, h("tr", {}, h("td", {}, "All read-only lookups"), h("td", {}, LV.auto)), Object.keys(dial).map((t) => h("tr", {}, h("td", {}, h("code", {}, t)), h("td", {}, h("select", { "aria-label": "Autonomy for " + t, onchange: (e) => (dial[t] = e.target.value) }, Object.entries(LV).map(([k, v]) => h("option", { value: k, ...(dial[t] === k && { selected: true }) }, v)))))));
    const g1 = check("Treat applicant notes as data, not instructions", true), g2 = check("Pricing tool enforces the 30% discount cap", true), down = check("Weather and seismic feeds are down");
    const trace = Trace(h("div")), meter = Meter(h("div")), inboxEl = h("div"), queue = h("ul.steps"), auditEl = h("div");
    const inbox = Inbox(inboxEl, { onAudit: (a) => auditEl.replaceChildren(h("table.plain", {}, h("thead", {}, h("tr", {}, ["Time", "Tool", "Decision", "By", "Note"].map((x) => h("th", {}, x)))), a.map((r) => h("tr", {}, [r.at, r.tool, r.action, r.by, r.note].map((x) => h("td", {}, x)))))) });
    el.append(bar(runBtn("Run: quote, bind, email", async (signal) => {
      trace.clear(); queue.replaceChildren();
      await S.runAgent({ signal, propertyId: pid, goal: goal(pid) + " Then bind the policy and email the quote.", tools: [...FULL, "bind_policy", "send_quote_email", "request_human_review"], wantBind: true, wantEmail: true, autonomy: { ...dial }, approve: inbox.approve,
        guard: { prompt: g1.input.checked }, noDiscountCap: !g2.input.checked, faults: { outage: down.input.checked ? 99 : 0 } }, async (e) => {
        trace.onEvent(e); meter.onEvent(e);
        if (e.type === "notify") queue.append(h("li.done", {}, `Review afterwards: ${e.call.name} ran without approval.`));
        if (e.type === "tool_result" && e.call.name === "request_human_review" && !e.result.error) queue.append(h("li.new", {}, "Exception from the agent: " + (e.call.args.reason || "")));
        await pace(e);
      });
    }), g1, g2, down),
      h("div.grid.two", {}, h("div.panel", {}, h("h3", {}, "Autonomy dial, per tool"), dialEl), h("div.panel.sea", {}, h("p", {}, "Gate what is irreversible, customer-facing or above a money threshold. Automate what is cheap and reversible, and audit it later. Some gates are code and ignore the dial: bind always stops when a quote breaks guideline G1."))),
      h("div.grid.two", { style: "margin-top:16px" }, h("div.panel.col", {}, h("h3", {}, "What the agent is doing"), trace.el, meter.el),
        h("div.col", {}, h("div.panel", {}, h("h3", {}, "Waiting for your approval"), inboxEl), h("div.panel", {}, h("h3", {}, "Review queue and exceptions"), queue), h("div.panel", {}, h("h3", {}, "Audit trail"), auditEl))),
      h("div.banner.bad", { style: "margin-top:16px" }, "A pending approval here lives in this tab's memory. Reload the page while one is waiting and it is gone. Demo #12 fixes that."));
  } });
})();

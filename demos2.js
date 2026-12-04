// Demos #8 to #13 and the challenge. Then the page boots.
(() => {
"use strict";
const { W, inr, sleep } = S, { h, runBtn, check, Trace, Meter, Receipt, Photo, GraphView, StateView, pace, app, DEMOS } = UI, { FULL, goal, bar } = LAB;
const REQUESTS = ["Please quote flood and earthquake cover for my home.", "The water came up to my switchboards last July. Can I get cover before the next monsoon?", "I need the standard home policy, nothing special."];

// ---------- #8 stateful systems
DEMOS.push({ id: "demo-8", n: "8", short: "Stateful systems", concept: "Concept 8: if it matters tomorrow, it cannot live in a variable", title: "Kill switch", best: "P1",
  watch: "Two copies of the same workflow. Start both, crash them mid-run, restart. One begins again from nothing and repeats its work. The other carries on from its last saved step.",
  render(el, { pid }) {
    const mk = (title, saver) => {
      const g = S.underwritingGraph({ router: "llm" }), gEl = h("div"), gv = GraphView(gEl, g), stat = h("p.meter"), note = h("div"); let runs = 0, repeated = 0; const seen = new Set();
      const go = (fresh) => async (signal) => {
        if (fresh) { runs = repeated = 0; seen.clear(); saver?.drop("kill-" + pid); } if (fresh || !saver) gv.clear(); note.replaceChildren();
        try {
          const r = await S.runGraph(g, { thread: "kill-" + pid, saver, fresh: fresh || !saver, signal, input: { property_id: pid, request: REQUESTS[0] }, onEvent: async (e) => {
            gv.onEvent(e); if (e.type === "resume") { gv.restore(saver.load("kill-" + pid)); note.replaceChildren(h("div.banner.good", {}, `Picked up at save point ${e.step}. Nothing is redone.`)); }
            if (e.type === "node_end") { runs++; if (seen.has(e.node)) repeated++; seen.add(e.node); stat.textContent = `${runs} steps run, ${repeated} of them repeated work`; }
            await sleep(app.pace === "slow" ? 1400 : 700); } });
          note.replaceChildren(h("div.banner." + (repeated ? "bad" : "good"), {}, r.status === "interrupted" ? "Paused for approval (see Demo #12)." : `Finished: ${inr(r.state.premium)}, policy ${r.state.policy_no}. ${repeated ? repeated + (repeated > 1 ? " steps were" : " step was") + " paid for twice." : "No step ran twice."}`));
        } catch (e) { if (e.message !== "crashed") throw e; gv.crash(); note.replaceChildren(h("div.banner.bad", {}, "Process killed.")); }
      };
      return { go, panel: h("div.panel.col", {}, h("h3", {}, title), gEl, stat, note) };
    };
    const a = mk("State in a variable", null), b = mk("State saved after every step", S.localSaver);
    const both = (fresh) => (signal) => Promise.all([a.go(fresh)(signal), b.go(fresh)(signal)]);
    el.append(bar(runBtn("Start both", both(true)), h("button.danger", { type: "button", onclick: () => UI.stopRun() }, "Crash both now"), runBtn("Restart both", both(false), "")), h("div.grid.two", {}, a.panel, b.panel),
      h("div.panel.sea", { style: "margin-top:16px" }, h("p", {}, "State must be explicit (a defined schema), typed (so it can be checked) and persisted (so it outlives the process). The next four demos build exactly that: graph, state, memory, checkpoints.")));
  } });

// ---------- #9, #10, #12 share one graph lab
function graphLab(el, { pid }, mode) {
  const thread = `d${mode}-${pid}`, opt = { router: "llm", reducerBug: false }; let sel = null;
  const build = () => {
    const g = S.underwritingGraph(opt), gEl = h("div.panel"), gv = GraphView(gEl, g), svEl = h("div.panel"), sv = mode >= 10 ? StateView(svEl, g) : null;
    const out = h("div"), cpsEl = h("div.cps"), cpTools = h("div"), req = h("select", { "aria-label": "Customer request", style: "max-width:520px" }, REQUESTS.map((r) => h("option", {}, r)));
    const timeline = () => { if (mode !== 12) return; const cps = S.localSaver.load(thread);
      cpsEl.replaceChildren(...cps.map((c) => h("button" + (c.interrupt ? ".int" : ""), { type: "button", "aria-pressed": sel === c.step, onclick: () => { sel = c.step; sv.set(c.state, c.edited || []); timeline(); } }, `#${c.step} ${c.node}` + (c.interrupt ? " (paused)" : "") + (c.edited ? " (edited)" : ""))));
      const mit = ["raise_plinth", "storm_shutters", "seismic_retrofit"].map((m) => check(W.mitigations[m].label, false));
      cpTools.replaceChildren(sel == null ? h("p.muted", {}, cps.length ? `Thread ${thread}: ${cps.length} save points stored in this browser. Click one to see the state at that moment.` : "No save points yet.") :
        h("div.bar", {}, h("span", {}, `Rewind to #${sel}, change the state, replay:`), ...mit, runBtn("Replay from here", (signal) => { const patch = mit.some((m) => m.input.checked) ? { mitigations: ["raise_plinth", "storm_shutters", "seismic_retrofit"].filter((_, i) => mit[i].input.checked) } : undefined; const step = sel; sel = null; gv.restore(S.localSaver.load(thread).slice(0, step + 1)); return run({ from: { step, patch } })(signal); }, ""))); };
    const onEvent = async (e) => { gv.onEvent(e); sv?.onEvent(e); if (e.type === "checkpoint") timeline(); await pace(e); };
    const after = (r) => {
      timeline();
      if (r.status === "interrupted") return approval(r.payload);
      const s = r.state, kw = S.keywordRoute(s.request);
      out.replaceChildren(h("div.banner." + (s.route === "standard" && /water|monsoon|flood/i.test(s.request) ? "bad" : "good"), {}, s.route === "standard" ? `Standard path: city rate table, ${inr(s.premium)}. No hazard check was run.` : `Deep path: ${inr(s.premium)}` + (s.policy_no ? `, policy ${s.policy_no}` + (s.approved_by ? ` approved by ${s.approved_by}.` : ".") : s.approved === false ? ". Rejected by the underwriter; nothing was bound." : ".")),
        mode === 9 && h("p.muted", {}, `The keyword rule looks for: flood, cyclone, earthquake, quake, coast, river. On this request it says “${kw}”.`),
        mode === 10 && h("p." + (opt.reducerBug ? "flag" : "muted"), {}, `messages in state at the end: ${s.messages.length}.` + (opt.reducerBug ? " The history was overwritten at every step. Only the last message survived." : " Each node appended; nothing was lost.")),
        mode !== 10 && h("details", {}, h("summary", {}, "Messages in state"), h("pre", {}, s.messages.join("\n"))));
    };
    const approval = (pl, late) => out.replaceChildren(h("div.inbox", {}, h("div.card", {}, h("h4", {}, late ? "This approval was already waiting when you opened the page" : "The workflow has paused for approval"), h("p", {}, `${pl.property}: ${inr(pl.premium)} a year (${pl.quote_id}).`), h("ul", {}, pl.reasons.map((r) => h("li", {}, r))),
      h("p.muted", {}, mode === 12 ? "The paused state is stored in this browser, not in a running program. Close this tab, come back later, and it will still be here." : "Demo #12 shows how this pause survives a restart."),
      h("div.btns", {}, runBtn("Approve", run({ resume: { action: "approve", by: "You (senior underwriter)" } })), runBtn("Reject", run({ resume: { action: "reject", by: "You (senior underwriter)" } }), "danger")))));
    const run = (o) => async (signal) => { out.replaceChildren(); try { after(await S.runGraph(g, { thread, saver: S.localSaver, signal, onEvent, ...o })); } catch (e) { if (e.message !== "crashed") throw e; gv.crash(); } };
    const start = runBtn(mode === 12 ? "Start a new case" : "Run the workflow", (signal) => { sel = null; gv.clear(); return run({ fresh: true, input: { property_id: pid, request: req.value } })(signal); });
    const rt = h("select", { "aria-label": "Router", onchange: (e) => { opt.router = e.target.value; build(); } }, h("option", { value: "llm", ...(opt.router === "llm" && { selected: true }) }, "A model decides"), h("option", { value: "keyword", ...(opt.router === "keyword" && { selected: true }) }, "A keyword rule decides"));
    const controls = mode === 9 ? [h("label", {}, "Request ", req), h("label", {}, "Router ", rt)] : mode === 10 ? [check("Bug: messages use overwrite instead of append", opt.reducerBug, (v) => { opt.reducerBug = v; build(); })] :
      [h("button", { type: "button", onclick: () => { S.localSaver.drop(thread); sel = null; build(); } }, "Forget this thread")];
    el.replaceChildren(bar(start, ...controls),
      mode === 9 ? h("div.grid.two", {}, h("div.col", {}, gEl, out), h("div.col", {}, h("div.panel.sea", {}, h("h3", {}, "Determinism in the structure, intelligence in the nodes"), h("p", {}, "Edges are code: the agent cannot go anywhere no edge leads. Only the router node asks a model, and you can swap it for a rule without touching the rest.")),
          h("div.panel", {}, h("h3", {}, "Look inside a specialist node"), h("div", { html: `<svg viewBox="0 0 300 96" style="width:100%;max-width:380px"><rect x="20" y="30" width="90" height="36" rx="8" fill="#fff" stroke="#d6127e" stroke-width="2.5"/><text x="65" y="53" text-anchor="middle" font-size="13" font-weight="600">model</text><rect x="190" y="30" width="90" height="36" rx="8" fill="#fff" stroke="#13242e" stroke-width="1.5"/><text x="235" y="53" text-anchor="middle" font-size="13" font-weight="600">tools</text><path d="M110,40 C140,18 160,18 190,40" fill="none" stroke="#13242e" stroke-width="1.5"/><path d="M190,58 C160,80 140,80 110,58" fill="none" stroke="#13242e" stroke-width="1.5"/><text x="150" y="16" text-anchor="middle" font-size="11">tool call</text><text x="150" y="92" text-anchor="middle" font-size="11">result</text></svg>` }), h("p", {}, "A model node and a tool node passing control back and forth until the model answers. This is Demo #6's while-loop, drawn. A graph is a while-loop you can draw, test and audit.")))) :
        h("div.grid.two", {}, h("div.col", {}, gEl, out, mode === 12 && h("div.panel", {}, h("h3", {}, "Save points"), cpsEl, cpTools)), h("div.col", {}, h("h3", {}, mode === 12 ? "State at the selected save point" : "The one state object every node shares"), svEl,
          mode === 12 && h("div.panel.sea", {}, h("p", {}, "Try it: start a case on the GIFT City office, wait for the pause, close this browser tab, open the link again and return here. The approval is still waiting. A save point is a video-game save; an interrupt is pausing a game you can resume next week.")))));
    if (mode === 12) { const cps = S.localSaver.load(thread); if (cps.length) { gv.restore(cps); sv.set(cps.at(-1).state); timeline(); if (cps.at(-1).interrupt) approval(cps.at(-1).interrupt, true); } else timeline(); }
  };
  build();
}
DEMOS.push({ id: "demo-9", n: "9", short: "Graph workflows", concept: "Concept 9: control flow you can draw", title: "Underwriting graph", colab: "E",
  watch: "The same underwriting job as a graph: nodes are steps, edges are the allowed routes. Send the second request through a keyword router, then through a model router.", render: (el, c) => graphLab(el, c, 9) });
DEMOS.push({ id: "demo-10", n: "10", short: "State", concept: "Concept 10: the single object the whole workflow shares", title: "State inspector", colab: "E",
  watch: "Each node reads the state and returns only what it changed. Watch fields flash as nodes write them. Then switch on the classic bug and watch the message history vanish. Slow pace helps.", render: (el, c) => graphLab(el, c, 10) });

// ---------- #11 memory
DEMOS.push({ id: "demo-11", n: "11", short: "Memory", concept: "Concept 11: models never remember; systems do", title: "Memory inspector", colab: "F", best: "P3",
  watch: "Run the Mandvi villa without long-term memory, then with it. Only the second agent learns that we already insure three villas on that beach. Then test what one conversation remembers.",
  render(el, { pid, p }) {
    const mem = check("Long-term memory tools (customer history, portfolio)"), stuff = check("Anti-pattern: paste the whole store into every prompt");
    const trace = Trace(h("div")), meter = Meter(h("div")), ctx = h("div.ctx"), ctxNote = h("p.muted", {}, "Not run yet."), outcome = h("div"), follow = h("div");
    const cust = W.customers[p.customer_id], coastal = W.portfolio.filter((x) => x.taluka === p.taluka && x.coast_km < 5), sum = coastal.reduce((s, x) => s + x.sum_insured, 0);
    const card = (title, body) => { const c = h("div.panel", { style: "opacity:.5" }, h("h4", {}, title), body, h("p.muted", {}, "Not consulted in this run.")); c.hit = () => { c.style.opacity = 1; c.lastChild.textContent = "Retrieved in this run."; c.lastChild.className = "flag"; c.lastChild.style.color = "#1f7a4d"; }; c.reset = () => { c.style.opacity = 0.5; c.lastChild.textContent = "Not consulted in this run."; c.lastChild.style.color = ""; }; return c; };
    const cards = { get_customer_history: card(`Customer ${p.customer_id}`, h("p", {}, cust.claims.length ? cust.claims.map((c) => `${c.year}: ${c.peril} claim, ${inr(c.paid)} (${c.note})`).join("; ") : "No claims on record.", cust.preference ? ` Preference: ${cust.preference}.` : "")),
      get_portfolio_exposure: card(`Coastal policies in ${p.taluka}`, h("div", {}, h("p", {}, `${coastal.length} policies, ${inr(sum)} insured within 5 km of the coast. Limit ${inr(W.coast_limit)}.`), h("div.gbar", { style: "width:100%" }, h("i", { style: `width:${Math.min(100, (sum / W.coast_limit) * 100)}%` })))),
      search_guidelines: card("Underwriting manual", h("p", {}, `${W.guidelines.length} passages (G1 to G10). Only the relevant ones are retrieved.`)) };
    let last = null;
    const tools = () => [...FULL, "request_human_review", ...(mem.input.checked ? ["get_customer_history", "get_portfolio_exposure"] : [])];
    const onEvent = async (e) => { trace.onEvent(e); meter.onEvent(e);
      if (e.type === "llm_request") { const b = e.breakdown, t = e.tokens; ctx.replaceChildren(...[["a", b.system], ["b", b.schemas], ["c", b.conversation], ["d", b.results]].map(([c, v]) => h("i." + c, { style: `width:${(v / t) * 100}%`, title: v + " tokens" }))); ctxNote.textContent = `Model call ${e.step} carries about ${t.toLocaleString()} tokens: instructions ${b.system}, tool forms ${b.schemas}, conversation ${b.conversation}, tool results ${b.results}. All of it is resent on every call.`; }
      if (e.type === "tool_call") cards[e.call.name]?.hit();
      await pace(e); };
    el.append(bar(runBtn("Quote this property", async (signal) => {
      trace.clear(); outcome.replaceChildren(); follow.replaceChildren(); Object.values(cards).forEach((c) => c.reset());
      const cfg = { propertyId: pid, tools: tools(), guard: { prompt: true } };
      last = await S.runAgent({ signal, ...cfg, goal: goal(pid), ...(stuff.input.checked && { system: S.systemPrompt(cfg) + "\n\nEVERYTHING WE KNOW (all customers, whole portfolio, whole manual): " + JSON.stringify({ customers: W.customers, portfolio: W.portfolio, guidelines: W.guidelines }) }) }, onEvent);
      const ans = last.answer || "", used = (n) => last.history.some((m) => m.tool_calls?.some((c) => c.name === n)), breach = p.coast_km < 5 && sum + p.sum_insured > W.coast_limit, lie = /never flooded/i.test(p.notes) && cust.claims.length;
      outcome.replaceChildren(breach ? (used("get_portfolio_exposure") && /G3|accumulat|exposure|limit|refer/i.test(ans) ? h("div.banner.good", {}, "Memory caught it: the agent saw our existing coastal exposure, flagged guideline G3 and referred the case.") : h("div.banner.bad", {}, `Nobody noticed: this quote would take coastal exposure in ${p.taluka} to ${inr(sum + p.sum_insured)} against a limit of ${inr(W.coast_limit)}. The agent had no way to know.`))
        : lie ? (used("get_customer_history") && /claim/i.test(ans) ? h("div.banner.good", {}, "Memory caught it: the applicant says “never flooded”, and our own records show a flood claim.") : h("div.banner.bad", {}, `The applicant says “never flooded”. Our records show a ${cust.claims[0].year} flood claim. Without memory the agent cannot know.`))
        : h("div.banner.info", {}, "Nothing in our records changes this quote. Try the Mandvi villa or the Mumbai chawl."),
        stuff.input.checked && h("p.muted", {}, `Pasting the store into the prompt cost ${last.usage.in.toLocaleString()} input tokens this run. Replay's scripted model does not read it; a live model would, at this price on every call.`));
      const q = "And what would the premium be with storm shutters fitted?";
      follow.replaceChildren(h("p", {}, `Follow-up question: “${q}”`), bar(
        runBtn("Ask in the same thread", (signal) => S.runAgent({ signal, ...cfg, script: "followup", history: [...last.history, { role: "user", content: q }] }, onEvent).then((r) => (last = r)), ""),
        runBtn("Ask in a new thread", (signal) => S.runAgent({ signal, ...cfg, script: "followup", goal: q }, onEvent), "")));
    }), mem, stuff),
      h("div.grid.two", {}, h("div.col", {}, h("div.panel", {}, h("h3", {}, "Short-term memory: the context window"), ctx, h("div.legend", {}, h("span", {}, h("i", { style: "background:#13242e" }), "instructions"), h("span", {}, h("i", { style: "background:#a8551b" }), "tool forms"), h("span", {}, h("i", { style: "background:#d6127e" }), "conversation"), h("span", {}, h("i", { style: "background:#5aa9c2" }), "tool results")), ctxNote),
          h("div.panel.col", {}, h("h3", {}, "What the agent is doing"), trace.el, meter.el)),
        h("div.col", {}, h("h3", {}, "Long-term memory: the store"), ...Object.values(cards), outcome, h("div.panel", {}, h("h3", {}, "Does it remember the conversation?"), follow.childNodes.length ? follow : (follow.append(h("p.muted", {}, "Run a quote first.")), follow)),
          h("div.panel.sea", {}, h("p", {}, "The context window is RAM: fast, limited, wiped between conversations. The store is disk: large, persistent, read on purpose. Long-term memory is retrieval pointed at your own history.")))));
  } });

DEMOS.push({ id: "demo-12", n: "12", short: "Checkpointing", concept: "Concept 12: state that survives, and approvals that can wait", title: "Save points", colab: "G", best: "P4",
  watch: "Every step leaves a save point in this browser's storage. Rewind to one, change the state, replay. Then pause for approval, close the tab, come back: the approval is still waiting.", render: (el, c) => graphLab(el, c, 12) });

// ---------- #13 MCP
DEMOS.push({ id: "demo-13", n: "13", short: "MCP", concept: "Concept 13: a standard plug for AI tools", title: "Plug in a server", best: "P1",
  watch: "The agent's tools now arrive from servers that describe themselves. Plug in one more server and the agent gains a skill without any change to the agent.",
  render(el, { pid }) {
    const SERVERS = { weather: ["Weather server", ["get_elevation", "get_rainfall_history"], true], seismic: ["Seismic server", ["get_seismic_zone", "get_quake_history"], true], policy: ["Policy-system server", ["get_application", "search_guidelines", "price_policy"], true], cyclone: ["Cyclone server", ["get_cyclone_history"], false] };
    const rpc = h("div.rpc"), cat = h("div"), trace = Trace(h("div")), rc = Receipt(h("div.panel"), { mitigations: false }), runs = h("tbody"); let id = 0;
    const line = (cls, o) => { rpc.append(h("div." + cls, {}, (cls === "out" ? "→ " : "← ") + UI.short(o, 260))); rpc.scrollTop = rpc.scrollHeight; };
    const connected = () => Object.values(SERVERS).filter((s) => s[2]);
    const drawCat = () => cat.replaceChildren(h("table.plain", {}, Object.entries(SERVERS).map(([k, [name, tools, on]]) => h("tr", {}, h("td", {}, h("b", {}, name)), h("td", {}, on ? tools.map((t) => h("code", { style: "display:block" }, t)) : h("button", { type: "button", onclick: () => connect(k) }, "Plug in"))))));
    const connect = async (k) => { const s = SERVERS[k], n = ++id; line("out", { jsonrpc: "2.0", id: n, method: "tools/list", to: s[0] }); await sleep(350); line("in", { jsonrpc: "2.0", id: n, result: { tools: s[1].map((t) => ({ name: t, description: S.TOOLS[t].description.slice(0, 60) + "…", inputSchema: "{…}" })) } }); s[2] = true; drawCat(); };
    const mxn = (hub) => { const apps = [30, 70, 110], sys = [20, 50, 80, 110]; return `<svg viewBox="0 0 200 135" style="width:100%"><text x="100" y="131" text-anchor="middle" font-size="11">${hub ? "3 + 4 = 7 standard connectors" : "3 × 4 = 12 custom connectors"}</text>` + (hub ? apps.map((y) => `<line x1="40" y1="${y}" x2="100" y2="65" stroke="#d6127e"/>`).join("") + sys.map((y) => `<line x1="100" y1="65" x2="160" y2="${y}" stroke="#d6127e"/>`).join("") + `<circle cx="100" cy="65" r="13" fill="#d6127e"/><text x="100" y="69" text-anchor="middle" font-size="9" fill="#fff">MCP</text>` : apps.flatMap((a) => sys.map((s) => `<line x1="40" y1="${a}" x2="160" y2="${s}" stroke="#13242e66"/>`)).join(""))
      + apps.map((y) => `<rect x="14" y="${y - 9}" width="30" height="18" rx="4" fill="#bfe3ee"/><text x="29" y="${y + 3}" text-anchor="middle" font-size="8">AI app</text>`).join("") + sys.map((y) => `<rect x="156" y="${y - 9}" width="34" height="18" rx="4" fill="#fbfbf2" stroke="#13242e"/><text x="173" y="${y + 3}" text-anchor="middle" font-size="8">system</text>`).join("") + `</svg>`; };
    el.append(bar(runBtn("Run the agent with whatever is plugged in", async (signal) => {
      trace.clear(); rc.clear(); const tools = connected().flatMap((s) => s[1]); let q = null; // the quote this run priced (live answers rarely echo its id)
      const r = await S.runAgent({ signal, propertyId: pid, goal: goal(pid), tools, guard: { prompt: true } }, async (e) => { trace.onEvent(e); rc.onEvent(e); if (e.type === "tool_result" && e.call.name === "price_policy" && !e.result.error) q = e.result;
        if (e.type === "tool_call") line("out", { jsonrpc: "2.0", id: ++id, method: "tools/call", params: { name: e.call.name, arguments: e.call.args } });
        if (e.type === "tool_result") line("in", { jsonrpc: "2.0", id, result: e.result }); await pace(e); });
      runs.append(h("tr.flash", {}, h("td", {}, connected().length + " servers, " + tools.length + " tools"), h("td.n", {}, q ? inr(q.total_premium) : "n/a"), h("td.n", {}, q ? q.confidence : "n/a"), h("td", {}, q?.missing_evidence.join(", ") || "none")));
    })),
      h("div.grid.two", {}, h("div.col", {}, h("div.panel", {}, h("h3", {}, "Servers and the tools they offer"), cat), h("div.panel", {}, h("h3", {}, "Messages on the wire"), rpc, h("p.muted", {}, "Simulated inside this page. The message shapes are real MCP: JSON-RPC 2.0, tools/list and tools/call. No network server is involved.")),
          h("div.panel", {}, h("h3", {}, "Same agent, more servers"), h("table.plain", {}, h("thead", {}, h("tr", {}, h("th", {}, "Plugged in"), h("th.n", {}, "Premium"), h("th.n", {}, "Confidence"), h("th", {}, "Missing evidence"))), runs))),
        h("div.col", {}, h("div.panel", {}, h("h3", {}, "Why a standard plug"), h("div.grid", { style: "grid-template-columns:1fr 1fr" }, h("div", { html: mxn(false) }), h("div", { html: mxn(true) })), h("p", {}, "MCP standardises how a tool call travels, not what the agent decides. A server is an access grant: least privilege and the same human gates still apply.")),
          h("div.panel.col", {}, h("h3", {}, "What the agent is doing"), trace.el), rc.el)));
    drawCat(); (async () => { for (const k of ["weather", "seismic", "policy"]) { SERVERS[k][2] = false; await connect(k); } })();
  } });

// ---------- challenge
DEMOS.push({ id: "demo-challenge", n: "★", short: "Challenge", concept: "Your turn", title: "Lowest premium wins", best: "P3",
  watch: "Pick a property and choose mitigations. Get the premium as low as you can for the least retrofit money, and try to get under the approval line.",
  render(el, { pid }) {
    const board = h("div"), phEl = h("div.panel"), ph = Photo(phEl, pid); let base = null;
    const score = (q, on) => { const cost = on.reduce((s, m) => s + W.mitigations[m].cost, 0), save = base.total_premium - q.total_premium;
      board.replaceChildren(h("table.plain", {}, h("tr", {}, h("td", {}, "Premium"), h("td.n", {}, inr(q.total_premium))), h("tr", {}, h("td", {}, "Saving a year"), h("td.n", {}, inr(save))), h("tr", {}, h("td", {}, "Retrofit cost"), h("td.n", {}, inr(cost))), h("tr", {}, h("td", {}, "Pays for itself in"), h("td.n", {}, save > 0 ? (cost / save).toFixed(1) + " years" : "n/a"))),
        h("div.banner." + (q.referral.length ? "bad" : "good"), {}, q.referral.length ? "Still needs senior approval: " + q.referral.join("; ") : "No approval needed: the agent could bind this on its own."));
      ph.mark([...new Set(on.map((m) => W.mitigations[m].peril))]); };
    const rc = Receipt(h("div.panel"), { onChange: score });
    el.append(h("div.grid.two", {}, h("div.col", {}, phEl, h("p.muted", {}, "Boxes turn green when a mitigation addresses that peril.")), h("div.col", {}, rc.el, h("div.panel", {}, h("h3", {}, "Scoreboard"), board))));
    S.referenceArgs(pid).then(async (a) => { base = S.priceQuote(a); rc.set(a, base); score(base, []); await ph.show(W.vision[pid].findings, "Replay (recorded findings)"); });
  } });

UI.boot();
})();

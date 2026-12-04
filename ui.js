// Shared screen components and the page shell. Model and tool output is always written as text, never as HTML.
(() => {
"use strict";
const { W, sleep, inr } = S;
const $ = (s, el = document) => el.querySelector(s);
function h(tag, attrs, ...kids) {
  const [t, ...cls] = tag.split("."), el = document.createElement(t || "div");
  if (cls.length) el.className = cls.join(" ");
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "html") el.innerHTML = v; // only ever our own static SVG built from numbers
    else if (v === true) el.setAttribute(k, ""); else if (v !== false && v != null) el.setAttribute(k, v);
  }
  for (const k of kids.flat(3)) if (k != null && k !== false && k !== "") el.append(k.nodeType ? k : document.createTextNode(String(k)));
  return el;
}
const short = (o, n = 110) => { const s = JSON.stringify(o); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
// Live models answer in markdown. Render the common parts (headings, lists, bold) as real elements; never as raw HTML.
function md(text) {
  let t = String(text ?? "");
  if (!/\n/.test(t.trim())) t = t.replace(/\s+(#{1,4} )/g, "\n$1").replace(/\s+- (?=\*\*|[A-Z₹])/g, "\n- ").replace(/\s+(\d+\. )(?=\*\*)/g, "\n$1"); // some answers arrive on one line
  const inline = (line) => line.split(/\*\*(.+?)\*\*/g).map((x, i) => (i % 2 ? h("b", {}, x) : x));
  const out = h("div.md"); let list = null;
  for (const raw of t.split("\n")) {
    const line = raw.trim(); let m;
    if (!line) { list = null; continue; }
    if ((m = /^#{1,4}\s+(.*)$/.exec(line))) { list = null; out.append(h("h4", {}, inline(m[1].replace(/:$/, "")))); continue; }
    if ((m = /^(?:[-*•]|(\d+)[.)])\s+(.*)$/.exec(line))) { const tag = m[1] ? "ol" : "ul"; if (!list || list.tagName.toLowerCase() !== tag) out.append((list = h(tag))); list.append(h("li", {}, inline(m[2]))); continue; }
    list = null; out.append(h("p", {}, inline(line)));
  }
  return out;
}
// One plain-English line for each tool result, so the trace reads as a story. The raw data stays one click away.
const km1 = (n) => (n == null ? "?" : n);
function say(name, r) {
  if (r.error) return r.error;
  const src = r.source ? ` (${r.source})` : "";
  switch (name) {
    case "get_application": return `${r.address}. Sum insured ${S.inr(r.sum_insured)}; ${r.construction?.replace(/_/g, " ")}, built ${r.year_built}; ${r.floor} floor.`;
    case "get_elevation": return `${r.elevation_m} m above sea level${src}`;
    case "get_rainfall_history": return `Wettest day ${r.wettest_day?.mm} mm on ${r.wettest_day?.date}; ${r.days_over_100mm} days over 100 mm; ${r.days_over_42C_per_year} days a year above 42 °C${src}`;
    case "get_quake_history": return r.strongest ? `${r.count} quakes of M4.5+ within 300 km. Strongest: M${r.strongest.mag} on ${r.strongest.date}, ${r.strongest.distance_km} km away${src}` : `No quakes of M4.5+ within 300 km${src}`;
    case "get_seismic_zone": return `Seismic zone ${r.zone} (nearest listed city: ${r.nearest_city})`;
    case "get_cyclone_history": return r.within_150km ? `${r.within_150km} cyclone track(s) within 150 km: ${r.events.map((e) => `${e.name} (${e.date.slice(0, 4)}, ${e.closest_km} km away)`).join(", ")}` : "No cyclone tracks within 150 km";
    case "inspect_site_imagery": return `${r.findings.length} finding(s): ${r.findings.map((f) => f.label).join("; ")}`;
    case "search_guidelines": return r.passages.length ? r.passages.map((g) => `${g.id}: ${g.title}`).join("; ") : "No matching guideline";
    case "get_customer_history": return r.claims?.length ? `Past claims: ${r.claims.map((c) => `${c.year} ${c.peril}, ${S.inr(c.paid)}`).join("; ")}` : "No past claims";
    case "get_portfolio_exposure": return `${r.coastal_policies.length} coastal policies in ${r.taluka}, ${S.inr(r.coastal_sum_insured)} insured, against a limit of ${S.inr(r.limit)}`;
    case "price_policy": return `${S.inr(r.total_premium)} a year (quote ${r.quote_id}, confidence ${r.confidence})` + (r.referral?.length ? `. Needs approval: ${r.referral.join("; ")}` : "");
    case "bind_policy": return r.duplicate ? `Already bound as ${r.policy_no}. No second policy was created.` : `Policy ${r.policy_no} issued`;
    case "send_quote_email": return "Quote emailed (simulated)";
    case "submit_plan": return `Plan recorded: ${r.steps} steps`;
    case "revise_plan": return `Plan revised: ${r.steps} steps`;
    case "request_human_review": return "Sent to a human underwriter";
    default: return short(r);
  }
}
// A data object (form fields, tool arguments) as a two-column table with readable labels.
const label = (k) => k.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
const fields = (o, rowCls = "") => h("table.plain", {}, Object.entries(o || {}).map(([k, v]) => h("tr" + rowCls, {}, h("td", {}, label(k)), h("td", {}, typeof v === "object" && v ? JSON.stringify(v) : String(v)))));
const argText = (a) => Object.entries(a || {}).map(([k, v]) => `${k.replace(/_/g, " ")}: ${typeof v === "object" ? JSON.stringify(v) : v}`).join(", ");
const app = { pid: localStorage.getItem("suraksha.pid") || "P1", pace: "fast", run: null, cleanup: [], pending: [], stepQ: [] };
const nextStep = () => { $("#stepBtn").hidden = true; app.stepQ.splice(0).forEach((f) => f()); };

// ---------- pacing and run control
const DELAY = { think: 450, tool_call: 260, tool_result: 320, llm_request: 160, answer: 300, gate: 150, retry: 100, node_start: 450, node_end: 350, checkpoint: 60 };
const STEPS = new Set(["llm_request", "think", "tool_call", "tool_result", "answer", "node_start", "node_end"]);
async function pace(ev) {
  if (ev.type === "done" || app.run?.signal.aborted) return;
  if (app.pace === "step" && STEPS.has(ev.type)) return new Promise((res) => { app.stepQ.push(res); $("#stepBtn").hidden = false; });
  await sleep((DELAY[ev.type] ?? 60) * (app.pace === "slow" ? 3 : 1));
}
function stopRun() { app.run?.abort(); app.run = null; nextStep(); app.pending.splice(0).forEach((f) => f()); }
function startRun() { stopRun(); app.run = new AbortController(); return app.run.signal; }
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 6000); }
// A button that runs an async action, disables itself meanwhile, and reports errors.
function runBtn(label, fn, cls = "primary") {
  const b = h("button." + cls, { type: "button", onclick: async () => {
    b.disabled = true;
    try { await fn(startRun()); } catch (e) { if (!/aborted|crashed/.test(e.message)) { console.error(e); toast(e.message); } } finally { b.disabled = false; }
  } }, label);
  return b;
}
const check = (label, on, onchange) => { const i = h("input", { type: "checkbox", onchange: () => onchange?.(i.checked) }); i.checked = !!on; const l = h("label", {}, i, label); l.input = i; return l; };

// ---------- trace: the think / act / observe stream
function Trace(el) {
  el.classList.add("trace");
  const row = (kind, label, ...body) => { el.append(h("div.row." + kind, {}, h("span.badge", {}, label), h("div.body", {}, ...body))); el.scrollTop = el.scrollHeight; };
  const raw = (o) => h("details", {}, h("summary", {}, "raw data"), h("pre", {}, JSON.stringify(o, null, 2)));
  return { el, clear: () => el.replaceChildren(), onEvent(ev) {
    switch (ev.type) {
      case "user": if (!ev.followup && ev.system) row("sys", "SYSTEM", h("details", {}, h("summary", {}, "The agent's instructions, written by the developer and sent before the goal on every call. Click to read."), h("pre", {}, ev.system))); row("user", ev.followup ? "FOLLOW-UP" : "GOAL", ev.text); break;
      case "llm_request": el.append(h("div.step", {}, h("b", {}, `Step ${ev.step}: the model decides what to do next`), h("span", {}, `It is sent ${ev.messages} messages (${ev.messages <= 2 ? "the instructions and the goal" : "the instructions, the goal, and every tool request and result so far"}) and the list of ${ev.tools} tools it may use. Size of this request: about ${ev.tokens.toLocaleString()} tokens (rough estimate).`))); el.scrollTop = el.scrollHeight; break;
      case "think": row("think", "THINK", md(ev.text)); break;
      case "tool_call": row("call", "ACT", h("div.line", {}, h("code", {}, ev.call.name), h("span.kind." + (S.TOOLS[ev.call.name]?.kind || "read"), {}, S.TOOLS[ev.call.name]?.kind === "write" ? "changes the world" : "read-only"), ev.parallel && h("span.kind", {}, "in parallel")), h("div.args", {}, argText(ev.call.args) || "no arguments")); break;
      case "retry": row("err", "RETRY", `${ev.call.name} failed (${ev.error}). Attempt ${ev.attempt} of 3; waiting ${ev.wait} ms.`); break;
      case "gate": row("gate", "PAUSED", h("code", {}, ev.call.name), " is waiting for a human. ", ev.reasons.join("; ")); break;
      case "gate_decision": row("human", "HUMAN", `${ev.decision.action} by ${ev.decision.by}` + (ev.decision.note ? `: ${ev.decision.note}` : "")); break;
      case "notify": row("human", "NOTIFY", h("code", {}, ev.call.name), " ran on its own and was added to the review queue."); break;
      case "tool_result": row(ev.result.error ? "err" : "obs", "OBSERVE", h("div.line", {}, h("code", {}, ev.call.name)), h("div.said", {}, say(ev.call.name, ev.result)), raw(ev.result)); break;
      case "answer": row("answer", "ANSWER", md(ev.text)); break;
      case "cap": row("err", "STOPPED", `Iteration cap reached after ${ev.maxSteps} model calls. The loop was cut off by our code.`); break;
      case "error": row("err", "ERROR", ev.message, " Switch Model to Replay to carry on."); break;
    }
  } };
}
function Meter(el) {
  el.classList.add("meter");
  return { el, clear: () => (el.textContent = ""), onEvent(ev) { const u = ev.usage; const pl = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`; if (u?.ms != null) el.textContent = `Used so far: ${pl(u.calls, "model call")} · ${pl(u.tools, "tool call")} · ${(u.in + u.out).toLocaleString()} tokens${S.settings.provider === "replay" ? " (estimated)" : " (counted by the provider)"} · ₹${u.cost.toFixed(2)} at an illustrative rate · ${(u.ms / 1000).toFixed(1)} s`; } };
}

// ---------- hazard map
function MapPanel(el, opt = {}) {
  el.classList.add("map");
  const map = L.map(el, { scrollWheelZoom: false });
  const osm = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap contributors" });
  const sat = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, attribution: "Imagery © Esri" });
  (opt.satellite ? sat : osm).addTo(map); L.control.layers({ Map: osm, Satellite: sat }, null, { collapsed: false }).addTo(map);
  const layer = L.layerGroup().addTo(map); let p;
  const api = {
    show(prop) { p = prop; layer.clearLayers(); map.setView([p.lat, p.lon], opt.satellite ? 17 : 11); L.circleMarker([p.lat, p.lon], { radius: 8, color: "#d6127e", fillColor: "#d6127e", fillOpacity: 0.9 }).bindTooltip(p.short, { permanent: true, direction: "top" }).addTo(layer); },
    quakes(evts) { const pts = [[p.lat, p.lon]]; for (const e of evts) { L.circleMarker([e.lat, e.lon], { radius: Math.max(3, 3 * 2 ** (e.mag - 4.5)), color: "#a8551b", weight: 1, fillOpacity: 0.3 }).bindTooltip(`M${e.mag} · ${e.date} · ${e.place}`).addTo(layer); pts.push([e.lat, e.lon]); } if (evts.length) map.fitBounds(pts, { padding: [24, 24], maxZoom: 9 }); },
    cyclones(names) { const cs = W.cyclones.filter((c) => names.includes(c.name)); for (const c of cs) L.polyline(c.track, { color: "#13242e", weight: 3, dashArray: "6 6" }).bindTooltip(`Cyclone ${c.name} · ${c.date} · ${c.wind_kmh} km/h (approximate track)`, { sticky: true }).addTo(layer); if (cs.length) map.fitBounds([[p.lat, p.lon], ...cs.flatMap((c) => c.track)], { padding: [20, 20], maxZoom: 9 }); },
    clear() { if (p) api.show(p); },
    onEvent(ev) { if (ev.type !== "tool_result" || ev.result.error) return; if (ev.call.name === "get_quake_history") api.quakes(ev.result.events || []); if (ev.call.name === "get_cyclone_history") api.cyclones((ev.result.events || []).map((e) => e.name)); },
  };
  app.cleanup.push(() => map.remove()); setTimeout(() => map.invalidateSize(), 60);
  return api;
}

// ---------- evidence chips + rainfall sparkline
function sparkSVG(years) {
  const max = Math.max(...years.map((y) => y.max_day_mm), 1), w = 100 / years.length;
  return `<svg viewBox="0 0 100 34" preserveAspectRatio="none" role="img" aria-label="Wettest day of each year">` + years.map((y, i) => { const hh = (y.max_day_mm / max) * 26; return `<rect x="${(i * w + 0.8).toFixed(2)}" y="${(28 - hh).toFixed(2)}" width="${(w - 1.6).toFixed(2)}" height="${hh.toFixed(2)}" fill="${y.max_day_mm === max ? "#d6127e" : "#5aa9c2"}"/>`; }).join("") + `</svg>`;
}
function Evidence(el) {
  const chips = h("div.chips"), spark = h("div.spark"); el.append(h("h4", {}, "Evidence gathered"), chips, spark);
  const chip = (k, v, src) => chips.append(h("div.chip", { title: src || "" }, h("b", {}, k), " ", v));
  return { el, clear() { chips.replaceChildren(); spark.replaceChildren(); }, onEvent(ev) {
    if (ev.type !== "tool_result" || ev.result.error) return; const r = ev.result;
    switch (ev.call.name) {
      case "get_elevation": chip("Elevation", r.elevation_m + " m", r.source); break;
      case "get_rainfall_history": chip("Wettest day", `${r.wettest_day.mm} mm on ${r.wettest_day.date}`, r.source); chip("Days over 100 mm", `${r.days_over_100mm} in ${r.period}`); chip("Days over 42°C", r.days_over_42C_per_year + " a year");
        spark.replaceChildren(h("div", { html: sparkSVG(r.years) }), h("p.muted", {}, `Wettest single day of each year, ${r.period}. Source: ${r.source}`)); break;
      case "get_seismic_zone": chip("Seismic zone", `${r.zone} (near ${r.nearest_city})`); break;
      case "get_quake_history": if (r.strongest) chip("Strongest quake", `M${r.strongest.mag}, ${r.strongest.date}, ${r.strongest.distance_km} km away`, r.source); break;
      case "get_cyclone_history": chip("Cyclones within 150 km", r.events.map((e) => e.name).join(", ") || "none"); break;
      case "search_guidelines": chip("Manual", r.passages.map((g) => g.id + " " + g.title).join("; ") || "nothing relevant"); break;
      case "get_customer_history": chip("Customer history", r.claims.length ? r.claims.map((c) => `${c.year} ${c.peril} claim ${inr(c.paid)}`).join("; ") : "no claims"); break;
      case "get_portfolio_exposure": chip("Coastal exposure here", `${inr(r.coastal_sum_insured)} of a ${inr(r.limit)} limit`); break;
      case "inspect_site_imagery": chip("Site photo", r.flags.length ? r.flags.join(", ") : "no flags"); break;
    }
  } };
}

// ---------- premium receipt with mitigation toggles
function Receipt(el, opt = {}) {
  el.classList.add("receipt"); let args = null, first = null; const on = new Set();
  const api = { el, clear() { el.replaceChildren(); args = null; first = null; on.clear(); },
    onEvent(ev) { if (ev.type === "tool_result" && ev.call.name === "price_policy" && !ev.result.error) { on.clear(); (ev.call.args.mitigations || []).forEach((m) => on.add(m)); api.set(ev.call.args, ev.result); } },
    set(a, q) { args = a; first = q; draw(q); } };
  function draw(q) {
    const price = (a) => S.priceQuote(a, { noDiscountCap: true });
    const noVision = args.vision_flags?.length ? price({ ...args, vision_flags: [], mitigations: [...on] }) : null;
    el.replaceChildren(
      h("h4", {}, "Premium receipt ", h("code", {}, q.quote_id)),
      h("table", {}, q.perils.map((l) => h("tr", {}, h("td", {}, l.peril[0].toUpperCase() + l.peril.slice(1)), h("td", {}, h("div.gbar", { title: "risk score " + l.score }, h("i.ghost", { style: `width:${l.unmitigated * 100}%` }), h("i", { style: `width:${l.score * 100}%` }))), h("td", {}, inr(l.amount)))),
        h("tr", {}, h("td", { colspan: 2 }, "Base cover (fire, theft)"), h("td", {}, inr(q.base))),
        h("tr", {}, h("td", { colspan: 2 }, "Expenses and margin, 30%"), h("td", {}, inr(q.load))),
        q.discount > 0 && h("tr", {}, h("td", { colspan: 2 }, `Discount, ${q.discount_pct}%`), h("td", {}, "−" + inr(q.discount))),
        h("tr", {}, h("td", { colspan: 2 }, "GST, 18%"), h("td", {}, inr(q.gst))),
        h("tr.total", {}, h("td", { colspan: 2 }, "Annual premium"), h("td", {}, inr(q.total_premium)))),
      q.total_premium !== first.total_premium && h("p", {}, `Was ${inr(first.total_premium)}: mitigations save ${inr(first.total_premium - q.total_premium)} a year.`),
      noVision && h("p.muted", {}, `The site photo ${q.total_premium >= noVision.total_premium ? "added" : "removed"} ${inr(Math.abs(q.total_premium - noVision.total_premium))} (flags: ${args.vision_flags.join(", ")}).`),
      h("p.muted", {}, `Confidence ${q.confidence}` + (q.missing_evidence.length ? `. Missing evidence priced at the worst case: ${q.missing_evidence.join(", ")}` : "")),
      q.referral.map((r) => h("span.flag", {}, "Needs approval. " + r)),
      opt.mitigations !== false && h("div.mit", {}, Object.entries(W.mitigations).map(([k, m]) => h("button", { type: "button", "aria-pressed": on.has(k), title: `${m.peril} risk × ${m.factor}; about ${inr(m.cost)} to install`, onclick: () => { on.has(k) ? on.delete(k) : on.add(k); const nq = price({ ...args, mitigations: [...on] }); opt.onChange?.(nq, [...on]); draw(nq); } }, m.label))),
      h("p.muted", {}, "Illustrative pricing, not an actuarial model."));
  }
  return api;
}

// ---------- site photo with vision findings drawn on it
function Photo(el, pid) {
  const v = W.vision[pid], frame = h("div.frame", {}, h("img", { src: v.img, alt: "Area photo: " + v.credit })), list = h("div"), model = h("p.muted"); let shown = [];
  el.append(frame, h("p.credit", {}, v.credit + ". Area photo for illustration; the applicant and building are fictional."), model, list);
  const api = { el, clear() { frame.querySelectorAll(".box").forEach((b) => b.remove()); list.replaceChildren(); model.textContent = ""; },
    async show(findings, who) {
      api.clear(); shown = findings; model.textContent = "Vision model: " + who;
      for (const f of findings) {
        const [x0, y0, x1, y1] = f.box;
        frame.append(h("div.box." + (["low", "medium", "high", "none"].includes(f.severity) ? f.severity : "high"), { style: `left:${x0 * 100}%;top:${y0 * 100}%;width:${(x1 - x0) * 100}%;height:${(y1 - y0) * 100}%` }, h("span", {}, f.label)));
        list.append(h("div.finding", {}, h("div", {}, f.label, h("br"), h("small", {}, `${f.peril} · ${f.severity}` + (f.flag ? ` · flag ${f.flag}` : "") + (f.confidence < 0.6 ? " · below 0.6: needs a survey before it can change the price (G7)" : ""))), h("div.gbar", { title: "confidence" }, h("i", { style: `width:${f.confidence * 100}%` })), ));
        await sleep(app.pace === "slow" ? 900 : 450);
      }
    },
    mark(perils) { [...frame.querySelectorAll(".box")].forEach((b, i) => b.classList.toggle("ok", perils.includes(shown[i]?.peril))); },
    onEvent(ev) { if (ev.type === "tool_result" && ev.call.name === "inspect_site_imagery" && !ev.result.error) return api.show(ev.result.findings, ev.result.model); } };
  return api;
}

// ---------- the standard run console: trace on the left; map, evidence, photo, receipt on the right
function Console(el, opt) {
  const p = W.properties[opt.pid], trace = Trace(h("div")), meter = Meter(h("div")), ev = Evidence(h("div.panel")), rc = Receipt(h("div.panel"), opt);
  const parts = [trace, meter, ev, rc], right = h("div.col");
  let map; if (opt.map !== false) { const m = h("div"); right.append(m); map = MapPanel(m, opt); map.show(p); parts.push(map); }
  if (opt.photo) { const ph = h("div.panel"); right.append(ph); parts.push(Photo(ph, opt.pid)); }
  right.append(ev.el, rc.el);
  el.append(h("div.grid.two", {}, h("div.panel.col", {}, h("h3", {}, opt.title || "What the agent is doing"), trace.el, meter.el), right));
  return { trace, receipt: rc, async onEvent(e) { for (const c of parts) await c.onEvent?.(e); await opt.onEvent?.(e); await pace(e); }, clear() { parts.forEach((c) => c.clear?.()); } };
}

// ---------- approvals inbox (human-in-the-loop)
function Inbox(el, opt = {}) {
  el.classList.add("inbox"); const empty = h("p.muted", {}, "Nothing is waiting for you."); el.append(empty); const audit = [];
  return { audit, approve({ call, reasons }) { return new Promise((res) => {
    empty.hidden = true;
    const q = S.quotes.get(call.args.quote_id), note = h("input", { placeholder: "Reason (optional)", "aria-label": "Reason" });
    const edit = call.name === "send_quote_email" ? h("textarea", { rows: 2, "aria-label": "Email text" }, call.args.message || "") : null;
    const done = (action, by = opt.by || "You (senior underwriter)") => { card.remove(); empty.hidden = !!el.querySelector(".card"); const d = { action, by, note: note.value, ...(action === "edit" && { args: { ...call.args, message: edit.value } }) }; audit.push({ at: new Date().toLocaleTimeString(), tool: call.name, ...d }); opt.onAudit?.(audit); res(d); };
    const card = h("div.card", {}, h("h4", {}, "Approval needed: ", h("code", {}, call.name)), h("ul", {}, reasons.map((r) => h("li", {}, r))),
      q && h("p", {}, `${W.properties[q.property_id].short}: ${inr(q.total_premium)} a year` + (q.discount_pct ? `, after a ${q.discount_pct}% discount` : "") + `. Confidence ${q.confidence}.`),
      call.name === "submit_plan" ? null : fields(Object.fromEntries(Object.entries(call.args).filter(([k]) => !(edit && k === "message")))), edit, note,
      h("div.btns", {}, h("button.primary", { type: "button", onclick: () => done("approve") }, "Approve"), edit && h("button", { type: "button", onclick: () => done("edit") }, "Approve with my edit"), h("button.danger", { type: "button", onclick: () => done("reject") }, "Reject")));
    el.append(card); app.pending.push(() => done("reject", "nobody (run stopped)"));
  }); } };
}

// ---------- the underwriting graph, drawn
const NODES = { START: [40, 150], intake: [130, 150], router: [235, 150], flood: [370, 40], quake: [370, 105], cyclone: [370, 170], heat: [370, 235], rate_table: [370, 305], price: [505, 137], approval: [605, 70], bind: [690, 137], END: [760, 240] };
const EDGES = [["START", "intake"], ["intake", "router"], ["router", "flood"], ["router", "quake"], ["router", "cyclone"], ["router", "heat"], ["router", "rate_table"], ["flood", "price"], ["quake", "price"], ["cyclone", "price"], ["heat", "price"], ["price", "approval"], ["price", "bind"], ["approval", "bind"], ["approval", "END"], ["bind", "END"], ["rate_table", "END"]];
function GraphView(el, g) {
  el.classList.add("graph"); const W2 = 88, H2 = 34;
  const edge = ([a, b]) => { const [x1, y1] = NODES[a], [x2, y2] = NODES[b]; return `<path class="edge" data-e="${a}>${b}" d="M${x1 + W2 / 2},${y1} C${(x1 + x2) / 2 + 20},${y1} ${(x1 + x2) / 2 - 20},${y2} ${x2 - W2 / 2 - 4},${y2}"/>`; };
  const node = (n) => { const [x, y] = NODES[n], kind = n === "START" || n === "END" ? "term" : g.kinds[n]; return `<g class="node ${kind}" data-n="${n}"><rect x="${x - W2 / 2}" y="${y - H2 / 2}" width="${W2}" height="${H2}"/><text x="${x}" y="${y}">${n}</text></g>`; };
  el.append(h("div", { html: `<svg viewBox="0 0 810 330" role="img" aria-label="Underwriting workflow graph"><defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#13242e88"/></marker></defs>${EDGES.map(edge).join("")}${Object.keys(NODES).map(node).join("")}</svg>` }),
    h("div.legend", {}, h("span", {}, h("i"), "code"), h("span", {}, h("i", { style: "border-color:#d6127e;border-width:2.5px" }), "calls a model"), h("span", {}, h("i", { style: "border-color:#a8551b;border-style:dashed" }), "waits for a human"), h("span", {}, h("i", { style: "background:#ffd23f" }), "running"), h("span", {}, h("i", { style: "background:#bfe3ee" }), "done")));
  const N = (n) => el.querySelector(`[data-n="${n}"]`), E = (a, b) => el.querySelector(`[data-e="${a}>${b}"]`);
  let last = ["START"];
  const api = { clear() { el.querySelectorAll(".node").forEach((n) => n.classList.remove("run", "done", "wait", "dead")); el.querySelectorAll(".edge").forEach((e) => e.classList.remove("on")); last = ["START"]; N("START").classList.add("done"); },
    restore(cps) { api.clear(); for (const cp of cps.slice(1)) { const ns = cp.node.split(" + "); ns.forEach((n) => { last.forEach((a) => E(a, n)?.classList.add("on")); N(n)?.classList.add("done"); }); last = ns; } const c = cps.at(-1); if (c?.interrupt) { [].concat(c.next).forEach((n) => { last.forEach((a) => E(a, n)?.classList.add("on")); N(n).classList.add("wait"); }); } else if (c?.next === "END") { last.forEach((a) => E(a, "END")?.classList.add("on")); N("END").classList.add("done"); } },
    crash() { el.querySelectorAll(".node.run").forEach((n) => { n.classList.remove("run"); n.classList.add("dead"); }); },
    onEvent(ev) {
      if (ev.type === "node_start") { last.forEach((a) => E(a, ev.node)?.classList.add("on")); N(ev.node).classList.remove("wait", "done"); N(ev.node).classList.add("run"); }
      if (ev.type === "node_end") { N(ev.node).classList.remove("run"); N(ev.node).classList.add("done"); }
      if (ev.type === "interrupt") { N(ev.node).classList.remove("run"); N(ev.node).classList.add("wait"); }
      if (ev.type === "checkpoint" && ev.cp.step > 0) { last = ev.cp.node.split(" + "); if (ev.cp.next === "END") { last.forEach((a) => E(a, "END")?.classList.add("on")); N("END").classList.add("done"); } }
    } };
  api.clear(); return api;
}
function StateView(el, g) {
  const fmt = (v) => { if (v == null) return "null"; if (typeof v !== "object") return String(v); const s = Array.isArray(v) ? v.join(", ") || "(empty)" : argText(v); return s.length > 150 ? s.slice(0, 149) + "…" : s; };
  const body = h("tbody"); el.append(h("table.plain", {}, h("thead", {}, h("tr", {}, h("th", {}, "Field"), h("th", {}, "Type"), h("th", {}, "On update"), h("th", {}, "Value"))), body));
  const api = { set(state, changed = []) {
    body.replaceChildren(...Object.keys(g.schema).map((k) => h("tr" + (changed.includes(k) ? ".flash" : ""), {}, h("td", {}, h("code", {}, k)), h("td", {}, h("code", {}, g.schema[k])), h("td", {}, g.reducers[k] || "overwrite"), h("td", {}, k === "messages" && Array.isArray(state[k]) ? h("div", {}, `${state[k].length} message(s)`, h("pre", {}, state[k].join("\n"))) : fmt(state[k])))));
  }, onEvent(ev) { if (ev.type === "node_end") api.set(ev.state, Object.keys(ev.update || {})); if (ev.type === "resume") api.set(ev.state); if (ev.type === "checkpoint" && ev.cp.step === 0) api.set(ev.cp.state); } };
  api.set(g.initial); return api;
}

// ---------- page shell: rail, header controls, settings, routing
const DEMOS = [];
function render() {
  stopRun(); app.cleanup.splice(0).forEach((f) => { try { f(); } catch {} });
  const d = DEMOS.find((x) => x.id === location.hash.slice(1)) || DEMOS[0], i = DEMOS.indexOf(d), body = h("div");
  $("#rail").replaceChildren(h("h2", {}, "The agent, one module at a time"), ...DEMOS.map((x, j) => h("a" + (j === i ? ".on" : j < i ? ".built" : ""), { href: "#" + x.id, ...(j === i && { "aria-current": "page" }) }, h("b", {}, x.n), x.short)));
  $("#main").replaceChildren(h("div.head", {}, h("p.kicker", {}, d.concept), h("h1", {}, h("span.num", {}, isNaN(parseInt(d.n)) ? "" : "Demo #" + d.n + " "), d.title), h("p.watch", {}, d.watch),
    d.best && d.best !== app.pid && h("button.link", { type: "button", onclick: () => { app.pid = d.best; $("#prop").value = d.best; render(); } }, `This demo is best with the ${W.properties[d.best].short}. Switch to it.`),
    d.colab && h("p.colab", {}, `Optional Python version: Colab notebook, section ${d.colab}.`)), body);
  localStorage.setItem("suraksha.pid", app.pid);
  d.render(body, { pid: app.pid, p: W.properties[app.pid] });
  $("#rail .on")?.scrollIntoView({ block: "nearest", inline: "center" }); window.scrollTo(0, 0);
}
function boot() {
  $("#prop").append(...Object.values(W.properties).map((p) => h("option", { value: p.id }, `${p.id} ${p.short}`)));
  $("#prop").value = app.pid;
  $("#prop").onchange =(e) => { app.pid = e.target.value; render(); };
  $("#engine").append(...Object.entries(S.MODELS).map(([k, m]) => h("option", { value: k }, m.label)));
  $("#engine").value = S.settings.provider;
  $("#engine").onchange = (e) => { S.settings.provider = e.target.value; S.saveSettings(); if (e.target.value !== "replay" && !S.settings[e.target.value + "Key"]) openSettings(); render(); };
  $("#pace").onchange = (e) => { app.pace = e.target.value; if (app.pace !== "step") nextStep(); };
  $("#stopBtn").onclick = stopRun; $("#settingsBtn").onclick = openSettings;
  $("#stepBtn").onclick = nextStep;
  addEventListener("keydown", (e) => { if (e.code === "Space" && app.stepQ.length && !/INPUT|TEXTAREA|SELECT|BUTTON/.test(document.activeElement.tagName)) { e.preventDefault(); nextStep(); } });
  const dlg = $("#settings"), keys = ["geminiKey", "geminiModel", "openaiKey", "openaiModel"];
  function openSettings() { keys.forEach((k) => ($("#" + k).value = S.settings[k])); dlg.showModal(); }
  dlg.addEventListener("close", () => { if (dlg.returnValue === "save") { keys.forEach((k) => (S.settings[k] = $("#" + k).value.trim())); S.saveSettings(); } });
  addEventListener("hashchange", render); render();
}
window.UI = { md, say, fields, h, $, app, pace, startRun, stopRun, runBtn, check, toast, short, Trace, Meter, MapPanel, Evidence, Receipt, Photo, Console, Inbox, GraphView, StateView, DEMOS, render, boot, sparkSVG };
})();

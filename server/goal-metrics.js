'use strict';
// The server's own copy of the goal-metric rules.
//
// widget-factory.js lives in the repo root, outside server/, which is the Docker build context.
// COPY ../widget-factory.js is not legal, and moving the context would change how the whole API is
// built — so the server cannot require it, and must not gain a runtime dependency on a file that is
// not in its image. The rule is therefore restated here, and tests/goal-metric-parity.test.js runs
// in the frontend suite, where both files exist, and fails if the two ever disagree.
//
// Anything that changes here has to change in VyraWidgets.goalKind() too, and the parity test is
// what makes that impossible to forget.

// diamonds tillkom 2026-09-07 (#367). Metriken fanns REDAN hela vagen genom motorn — METRICS,
// CONTRIBUTIONS, TRANSPORT_METRICS, goal-sse.js och CHECK-villkoret i schema.sql namner den alla
// — men ingen widget kunde valja den, for den saknades i just den har tabellen. Det som byggdes
// var en ratt pa ett system som redan snurrade, inte ett nytt system.
const GOAL_KINDS = { follows: 'follows', followers: 'follows', likes: 'likes', diamonds: 'diamonds' };

// followers is the legacy spelling of the same goal. Normalising it is what stops one variant
// producing two runtime rows with two different links.
function goalKind(value) {
  const raw = value === undefined || value === null || value === '' ? 'follows' : String(value);
  const canonical = GOAL_KINDS[raw];
  if (!canonical) {
    throw new Error('Okänd måltyp "' + raw + '" — giltiga: ' + Object.keys(GOAL_KINDS).join(', '));
  }
  return canonical;
}

// Only these widget types have a counter. Everything else returns null, which is what stops an
// arbitrary widget id from ever creating a runtime row.
function metricForWidget(widget) {
  const type = widget && widget.type;
  // PRODUKTBESLUT 2026-08-26: Heart Me Goal raknar UNIKA PERSONER som skickar gavan Heart Me,
  // inte TikTok-likes. Metriken matas aldrig av contributionsFor() — se heart-me-goal.js.
  if (type === 'templateHeartGoal') return 'unique_gift_senders';
  if (type === 'templateSocialGoal') return goalKind(widget.goalKind);
  // Gåvotimern (gavotimer.js) räknar tid ur diamanterna: varje gåva exakt en gång, även medan OBS laddas om.
  if (type === 'templateGiftTimer') return 'diamonds';
  return null;
}

const nonNegative = value => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
};

// The number the streamer typed, used once when the runtime row is created and never read again —
// PATCH and reset are authoritative after that.
function baselineForWidget(widget) {
  return nonNegative(widget && (widget.goalCurrent ?? widget.heartCurrent));
}

// Each goal type has its own scale. 1000 followers is a session's work; 50 hearts is a few minutes.
// One shared fallback would make every Heart Goal that lost its target look fifty times harder than
// it is, so the default follows the widget type.
const TARGET_DEFAULTS = { templateSocialGoal: 1000, templateHeartGoal: 50 };

// target has a CHECK (target > 0) in the schema, so 0, negative, missing, NaN and anything
// unparseable all fall back to the type's own default rather than being rejected or lifted to 1 —
// a target of 1 would read as complete the instant the first event landed.
function targetForWidget(widget) {
  const saved = nonNegative(widget && (widget.goalTarget ?? widget.heartTarget));
  return saved > 0 ? saved : (TARGET_DEFAULTS[widget && widget.type] || 1000);
}

// Every goal widget in a saved overlay state, with what its runtime row should start as. Tolerates a
// malformed state rather than throwing: a broken blob must not take the whole request down.
function goalWidgetsIn(state) {
  const widgets = state && Array.isArray(state.widgets) ? state.widgets : [];
  const out = [];
  for (const widget of widgets) {
    if (!widget || !widget.id) continue;
    let metric;
    try { metric = metricForWidget(widget) } catch (_) { continue }  // unknown kind, not a goal here
    if (!metric) continue;
    out.push({
      widgetId: String(widget.id), metric,
      baseline: baselineForWidget(widget), target: targetForWidget(widget)
    });
  }
  return out;
}

module.exports = { GOAL_KINDS, TARGET_DEFAULTS, goalKind, metricForWidget,
  baselineForWidget, targetForWidget, goalWidgetsIn };

import { useState, useEffect, useRef } from "react";

const API_URL = "https://api.anthropic.com/v1/messages";

const ZONES = [
  { id: "zone-a", name: "Zone A – Urban Core", ph: 7.2, turbidity: 1.4, do: 6.8, conductivity: 320, temp: 24, status: "SAFE" },
  { id: "zone-b", name: "Zone B – Peri-Urban", ph: 8.9, turbidity: 6.2, do: 4.1, conductivity: 890, temp: 28, status: "AT-RISK" },
  { id: "zone-c", name: "Zone C – Agricultural", ph: 6.1, turbidity: 29.1, do: 3.2, conductivity: 1240, temp: 31, status: "CONTAMINATED" },
  { id: "zone-d", name: "Zone D – Rural North", ph: 7.5, turbidity: 2.1, do: 6.1, conductivity: 410, temp: 22, status: "SAFE" },
];

const STATUS_COLOR = {
  SAFE: { bg: "#d1fae5", text: "#065f46", dot: "#10b981" },
  "AT-RISK": { bg: "#fef3c7", text: "#92400e", dot: "#f59e0b" },
  CONTAMINATED: { bg: "#fee2e2", text: "#991b1b", dot: "#ef4444" },
};

const TABS = ["Dashboard", "Classify", "Detect Anomaly", "Forecast", "Decision Support", "Community Chat"];

const SYSTEM_PROMPTS = {
  classify: `You are a water quality classification assistant for AquaSense AI. You receive sensor readings and classify them into: SAFE, AT-RISK, or CONTAMINATED. Return a JSON object exactly like this (no markdown, no explanation outside JSON):
{"status":"SAFE"|"AT-RISK"|"CONTAMINATED","confidence":0.0-1.0,"triggered_parameters":[],"explanation":"plain English reason"}`,

  anomaly: `You are an anomaly detection assistant for AquaSense AI. Analyse the sensor time-series and identify unusual patterns (leaks, spills, sensor faults, demand spikes). Return JSON only:
{"anomaly_detected":true|false,"anomaly_type":"leak"|"spill"|"sensor_fault"|"demand_spike"|"none","severity":"low"|"medium"|"high"|"critical"|"none","pattern_description":"...","recommended_action":"..."}`,

  forecast: `You are a water quality forecasting assistant for AquaSense AI. Given sensor baselines and upcoming conditions, generate a 48-hour forecast. Return JSON only:
{"risk_trajectory":"improving"|"stable"|"worsening","peak_risk_time":"...","predicted_status_24h":"SAFE"|"AT-RISK"|"CONTAMINATED","predicted_status_48h":"SAFE"|"AT-RISK"|"CONTAMINATED","key_drivers":["..."],"warnings":["..."],"recommended_preactions":["..."]}`,

  decision: `You are a decision support assistant for AquaSense AI water utility operators. Given current zone statuses and alerts, generate a prioritised action list. Return JSON only:
{"actions":[{"priority":"CRITICAL"|"HIGH"|"MEDIUM"|"LOW","title":"...","reason":"...","action":"...","human_review":true|false}]}`,

  chat: `You are AquaGuard Community Assistant — a friendly, clear water safety chatbot for residents, farmers, and communities. You have access to these current zone statuses:
- Zone A (Urban Core): SAFE
- Zone B (Peri-Urban): AT-RISK — elevated pH and low dissolved oxygen
- Zone C (Agricultural): CONTAMINATED — high turbidity and low DO, possible upstream spill
- Zone D (Rural North): SAFE

Rules: answer in simple non-technical language, give safety instructions if water is unsafe, offer to log reports. Be warm and helpful. Keep responses concise (under 120 words).`
};

async function callClaude(systemPrompt, userMessage) {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 1000,
      system: systemPrompt,
      messages: [{ role: "user", content: userMessage }]
    })
  });
  const data = await res.json();
  return data.content?.[0]?.text || "";
}

function StatusBadge({ status, size = "sm" }) {
  const c = STATUS_COLOR[status] || STATUS_COLOR.SAFE;
  return (
    <span style={{ background: c.bg, color: c.text, borderRadius: 99, padding: size === "lg" ? "6px 16px" : "3px 10px", fontSize: size === "lg" ? 15 : 12, fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 6 }}>
      <span style={{ width: size === "lg" ? 10 : 7, height: size === "lg" ? 10 : 7, borderRadius: "50%", background: c.dot, display: "inline-block" }} />
      {status}
    </span>
  );
}

function Metric({ label, value, unit }) {
  return (
    <div style={{ background: "#f8fafc", borderRadius: 10, padding: "10px 14px", flex: 1, minWidth: 90 }}>
      <div style={{ fontSize: 11, color: "#64748b", marginBottom: 3 }}>{label}</div>
      <div style={{ fontSize: 18, fontWeight: 700, color: "#0f172a" }}>{value}<span style={{ fontSize: 11, fontWeight: 400, color: "#94a3b8", marginLeft: 3 }}>{unit}</span></div>
    </div>
  );
}

function Spinner() {
  return <span style={{ display: "inline-block", width: 18, height: 18, border: "2.5px solid #bae6fd", borderTopColor: "#0ea5e9", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} />;
}

// ─── DASHBOARD ─────────────────────────────────────────────────────────────
function Dashboard({ onNavigate }) {
  const counts = { SAFE: 0, "AT-RISK": 0, CONTAMINATED: 0 };
  ZONES.forEach(z => counts[z.status]++);
  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12, marginBottom: 20 }}>
        {[["SAFE", counts.SAFE, "#10b981"], ["AT-RISK", counts["AT-RISK"], "#f59e0b"], ["CONTAMINATED", counts.CONTAMINATED, "#ef4444"]].map(([s, n, c]) => (
          <div key={s} style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 14, padding: "16px 20px", borderTop: `4px solid ${c}` }}>
            <div style={{ fontSize: 28, fontWeight: 800, color: c }}>{n}</div>
            <div style={{ fontSize: 12, color: "#64748b", fontWeight: 500 }}>{s}</div>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gap: 10 }}>
        {ZONES.map(z => (
          <div key={z.id} style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 14, padding: "14px 18px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 14, color: "#0f172a", marginBottom: 4 }}>{z.name}</div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {[["pH", z.ph, ""], ["Turbidity", z.turbidity, "NTU"], ["DO", z.do, "mg/L"], ["Temp", z.temp, "°C"]].map(([l, v, u]) => (
                  <span key={l} style={{ fontSize: 11, color: "#475569", background: "#f1f5f9", borderRadius: 6, padding: "2px 8px" }}>{l}: {v}{u}</span>
                ))}
              </div>
            </div>
            <StatusBadge status={z.status} />
          </div>
        ))}
      </div>

      <div style={{ marginTop: 20, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {[["🔬 Classify a reading", "Classify"], ["🚨 Detect anomaly", "Detect Anomaly"], ["📈 Forecast quality", "Forecast"], ["💬 Community chat", "Community Chat"]].map(([label, tab]) => (
          <button key={tab} onClick={() => onNavigate(tab)} style={{ background: "linear-gradient(135deg,#0ea5e9,#0284c7)", color: "#fff", border: "none", borderRadius: 12, padding: "12px 16px", fontWeight: 600, fontSize: 13, cursor: "pointer", textAlign: "left" }}>{label}</button>
        ))}
      </div>
    </div>
  );
}

// ─── CLASSIFY ──────────────────────────────────────────────────────────────
function Classify() {
  const [zone, setZone] = useState(ZONES[1]);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  async function run() {
    setLoading(true); setResult(null);
    const msg = `Classify this water sensor reading:
- pH: ${zone.ph}
- Turbidity: ${zone.turbidity} NTU
- Dissolved oxygen: ${zone.do} mg/L
- Conductivity: ${zone.conductivity} µS/cm
- Temperature: ${zone.temp}°C
- Location: ${zone.name}`;
    const raw = await callClaude(SYSTEM_PROMPTS.classify, msg);
    try { setResult(JSON.parse(raw.replace(/```json|```/g, "").trim())); }
    catch { setResult({ status: "ERROR", explanation: raw }); }
    setLoading(false);
  }

  return (
    <div>
      <p style={{ color: "#475569", fontSize: 14, marginBottom: 16 }}>Select a zone and run the AI classifier to label water safety status.</p>
      <div style={{ display: "grid", gap: 8, marginBottom: 16 }}>
        {ZONES.map(z => (
          <label key={z.id} style={{ display: "flex", alignItems: "center", gap: 10, background: zone.id === z.id ? "#eff6ff" : "#fff", border: `1.5px solid ${zone.id === z.id ? "#3b82f6" : "#e2e8f0"}`, borderRadius: 12, padding: "12px 16px", cursor: "pointer" }}>
            <input type="radio" checked={zone.id === z.id} onChange={() => setZone(z)} style={{ accentColor: "#3b82f6" }} />
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600, fontSize: 13, color: "#0f172a" }}>{z.name}</div>
              <div style={{ fontSize: 11, color: "#64748b" }}>pH {z.ph} · Turbidity {z.turbidity} NTU · DO {z.do} mg/L</div>
            </div>
            <StatusBadge status={z.status} />
          </label>
        ))}
      </div>

      <button onClick={run} disabled={loading} style={{ width: "100%", background: loading ? "#94a3b8" : "linear-gradient(135deg,#0ea5e9,#0284c7)", color: "#fff", border: "none", borderRadius: 12, padding: "13px", fontWeight: 700, fontSize: 15, cursor: loading ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}>
        {loading ? <><Spinner /> Classifying…</> : "Run AI Classifier"}
      </button>

      {result && (
        <div style={{ marginTop: 18, background: "#fff", border: "1px solid #e2e8f0", borderRadius: 14, overflow: "hidden" }}>
          <div style={{ background: STATUS_COLOR[result.status]?.bg || "#f1f5f9", padding: "14px 18px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ fontWeight: 700, fontSize: 15, color: "#0f172a" }}>Classification Result</div>
            <StatusBadge status={result.status} size="lg" />
          </div>
          <div style={{ padding: "14px 18px" }}>
            <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
              <Metric label="Confidence" value={`${Math.round((result.confidence || 0) * 100)}%`} unit="" />
              {(result.triggered_parameters || []).length > 0 && (
                <div style={{ background: "#fef3c7", borderRadius: 10, padding: "10px 14px", flex: 2 }}>
                  <div style={{ fontSize: 11, color: "#92400e", marginBottom: 3 }}>Triggered parameters</div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "#78350f" }}>{(result.triggered_parameters || []).join(", ")}</div>
                </div>
              )}
            </div>
            <div style={{ background: "#f8fafc", borderRadius: 10, padding: "12px 14px", fontSize: 13, color: "#334155", lineHeight: 1.6 }}>{result.explanation}</div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── ANOMALY ───────────────────────────────────────────────────────────────
function AnomalyDetect() {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const series = [
    { t: "06:00", ph: 7.2, turb: 1.1, flow: 142 },
    { t: "07:00", ph: 7.3, turb: 1.2, flow: 145 },
    { t: "08:00", ph: 7.1, turb: 1.1, flow: 143 },
    { t: "09:00", ph: 6.4, turb: 18.7, flow: 198 },
    { t: "10:00", ph: 6.1, turb: 24.3, flow: 212 },
    { t: "11:00", ph: 6.0, turb: 29.1, flow: 221 },
  ];

  async function run() {
    setLoading(true); setResult(null);
    const table = series.map(r => `${r.t} | pH ${r.ph} | Turbidity ${r.turb} NTU | Flow ${r.flow} L/min`).join("\n");
    const msg = `Analyse this 6-hour sensor window for anomalies:\n${table}\nLocation: Sector 3 trunk line`;
    const raw = await callClaude(SYSTEM_PROMPTS.anomaly, msg);
    try { setResult(JSON.parse(raw.replace(/```json|```/g, "").trim())); }
    catch { setResult({ anomaly_detected: false, pattern_description: raw }); }
    setLoading(false);
  }

  const maxTurb = Math.max(...series.map(s => s.turb));

  return (
    <div>
      <p style={{ color: "#475569", fontSize: 14, marginBottom: 16 }}>Analysing 6-hour sensor window from Sector 3 trunk line.</p>

      <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 14, padding: "14px 18px", marginBottom: 16 }}>
        <div style={{ fontWeight: 600, fontSize: 13, color: "#0f172a", marginBottom: 12 }}>Turbidity trend</div>
        <div style={{ display: "flex", align: "flex-end", gap: 6, height: 80, alignItems: "flex-end" }}>
          {series.map((s, i) => (
            <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
              <div style={{ width: "100%", background: s.turb > 10 ? "#fca5a5" : s.turb > 4 ? "#fde68a" : "#6ee7b7", borderRadius: "4px 4px 0 0", height: `${Math.max(6, (s.turb / maxTurb) * 70)}px`, transition: "height .3s" }} />
              <div style={{ fontSize: 9, color: "#94a3b8" }}>{s.t}</div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
          {series.map((s, i) => (
            <span key={i} style={{ fontSize: 10, color: s.ph < 6.5 ? "#dc2626" : "#475569", background: "#f1f5f9", borderRadius: 6, padding: "2px 7px" }}>pH {s.ph}</span>
          ))}
        </div>
      </div>

      <button onClick={run} disabled={loading} style={{ width: "100%", background: loading ? "#94a3b8" : "linear-gradient(135deg,#8b5cf6,#7c3aed)", color: "#fff", border: "none", borderRadius: 12, padding: "13px", fontWeight: 700, fontSize: 15, cursor: loading ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}>
        {loading ? <><Spinner /> Detecting…</> : "Run Anomaly Detection"}
      </button>

      {result && (
        <div style={{ marginTop: 18, background: "#fff", border: "1px solid #e2e8f0", borderRadius: 14, overflow: "hidden" }}>
          <div style={{ background: result.anomaly_detected ? "#fee2e2" : "#d1fae5", padding: "14px 18px", display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 20 }}>{result.anomaly_detected ? "🚨" : "✅"}</span>
            <div>
              <div style={{ fontWeight: 700, fontSize: 14, color: result.anomaly_detected ? "#991b1b" : "#065f46" }}>
                {result.anomaly_detected ? `Anomaly detected — ${result.anomaly_type?.toUpperCase()}` : "No anomaly detected"}
              </div>
              {result.severity && result.severity !== "none" && <div style={{ fontSize: 12, color: "#7f1d1d", marginTop: 2 }}>Severity: {result.severity?.toUpperCase()}</div>}
            </div>
          </div>
          <div style={{ padding: "14px 18px", display: "grid", gap: 10 }}>
            <div style={{ background: "#f8fafc", borderRadius: 10, padding: "12px 14px", fontSize: 13, color: "#334155", lineHeight: 1.6 }}><strong>Pattern:</strong> {result.pattern_description}</div>
            {result.recommended_action && <div style={{ background: "#fffbeb", borderRadius: 10, padding: "12px 14px", fontSize: 13, color: "#78350f", lineHeight: 1.6 }}><strong>Action:</strong> {result.recommended_action}</div>}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── FORECAST ──────────────────────────────────────────────────────────────
function Forecast() {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  async function run() {
    setLoading(true); setResult(null);
    const msg = `Generate a 48-hour water quality forecast for Reservoir R2.
Historical baseline (last 7 days avg): pH 7.3, Turbidity 1.8 NTU, DO 6.2 mg/L
Upcoming weather: Heavy rainfall 62mm over 12h starting tonight, temperature rising to 34°C tomorrow, wind from industrial corridor (NE)
Recent upstream activity: Agricultural runoff reported 8km upstream yesterday`;
    const raw = await callClaude(SYSTEM_PROMPTS.forecast, msg);
    try { setResult(JSON.parse(raw.replace(/```json|```/g, "").trim())); }
    catch { setResult({ risk_trajectory: "unknown", key_drivers: [raw] }); }
    setLoading(false);
  }

  const trajColor = { improving: "#10b981", stable: "#f59e0b", worsening: "#ef4444", unknown: "#94a3b8" };

  return (
    <div>
      <p style={{ color: "#475569", fontSize: 14, marginBottom: 16 }}>48-hour forecast for Reservoir R2 based on weather, upstream activity, and sensor baselines.</p>

      <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 14, padding: "14px 18px", marginBottom: 16, display: "grid", gap: 8 }}>
        {[["🌧️ Heavy rainfall", "62mm expected tonight"], ["🌡️ Temperature", "Rising to 34°C tomorrow"], ["🏭 Wind direction", "From industrial corridor (NE)"], ["🌾 Upstream runoff", "Agricultural discharge reported 8km up"]].map(([icon, text]) => (
          <div key={icon} style={{ display: "flex", gap: 10, fontSize: 13, color: "#475569" }}>
            <span>{icon}</span><span>{text}</span>
          </div>
        ))}
      </div>

      <button onClick={run} disabled={loading} style={{ width: "100%", background: loading ? "#94a3b8" : "linear-gradient(135deg,#0d9488,#0f766e)", color: "#fff", border: "none", borderRadius: 12, padding: "13px", fontWeight: 700, fontSize: 15, cursor: loading ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}>
        {loading ? <><Spinner /> Forecasting…</> : "Generate 48h Forecast"}
      </button>

      {result && (
        <div style={{ marginTop: 18, display: "grid", gap: 12 }}>
          <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 14, padding: "14px 18px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <div style={{ fontWeight: 700, fontSize: 14 }}>Risk trajectory</div>
              <span style={{ background: trajColor[result.risk_trajectory] + "22", color: trajColor[result.risk_trajectory], borderRadius: 99, padding: "4px 14px", fontWeight: 700, fontSize: 13 }}>{result.risk_trajectory?.toUpperCase()}</span>
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              {[["24h", result.predicted_status_24h], ["48h", result.predicted_status_48h]].map(([h, s]) => s && (
                <div key={h} style={{ flex: 1, background: "#f8fafc", borderRadius: 10, padding: "10px 14px", textAlign: "center" }}>
                  <div style={{ fontSize: 11, color: "#64748b", marginBottom: 4 }}>In {h}</div>
                  <StatusBadge status={s} />
                </div>
              ))}
            </div>
          </div>

          {result.key_drivers?.length > 0 && (
            <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 14, padding: "14px 18px" }}>
              <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 10 }}>Key drivers</div>
              {result.key_drivers.map((d, i) => <div key={i} style={{ fontSize: 13, color: "#475569", padding: "5px 0", borderBottom: i < result.key_drivers.length - 1 ? "1px solid #f1f5f9" : "none" }}>· {d}</div>)}
            </div>
          )}

          {result.warnings?.length > 0 && (
            <div style={{ background: "#fffbeb", border: "1px solid #fde68a", borderRadius: 14, padding: "14px 18px" }}>
              <div style={{ fontWeight: 700, fontSize: 13, color: "#92400e", marginBottom: 10 }}>⚠️ Warnings</div>
              {result.warnings.map((w, i) => <div key={i} style={{ fontSize: 13, color: "#78350f", padding: "4px 0" }}>· {w}</div>)}
            </div>
          )}

          {result.recommended_preactions?.length > 0 && (
            <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 14, padding: "14px 18px" }}>
              <div style={{ fontWeight: 700, fontSize: 13, color: "#1e40af", marginBottom: 10 }}>Recommended pre-actions</div>
              {result.recommended_preactions.map((a, i) => <div key={i} style={{ fontSize: 13, color: "#1e3a8a", padding: "4px 0" }}>✓ {a}</div>)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── DECISION SUPPORT ──────────────────────────────────────────────────────
function DecisionSupport() {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  async function run() {
    setLoading(true); setResult(null);
    const msg = `Current system status:
- Zone B (Peri-Urban): AT-RISK — pH 8.9, low dissolved oxygen
- Zone C (Agricultural): CONTAMINATED — turbidity 29.1 NTU, possible spill
- Reservoir R2: Worsening forecast, CONTAMINATED predicted in 48h
Operator context: 2 field engineers on call, treatment plant at 78% capacity`;
    const raw = await callClaude(SYSTEM_PROMPTS.decision, msg);
    try { setResult(JSON.parse(raw.replace(/```json|```/g, "").trim())); }
    catch { setResult({ actions: [{ priority: "HIGH", title: "Review system", reason: raw, action: "Manual inspection", human_review: true }] }); }
    setLoading(false);
  }

  const pColor = { CRITICAL: "#dc2626", HIGH: "#ea580c", MEDIUM: "#d97706", LOW: "#16a34a" };
  const pBg = { CRITICAL: "#fee2e2", HIGH: "#fff7ed", MEDIUM: "#fffbeb", LOW: "#f0fdf4" };

  return (
    <div>
      <p style={{ color: "#475569", fontSize: 14, marginBottom: 16 }}>AI generates prioritised operator actions based on current zone alerts and system state.</p>
      <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 14, padding: "14px 18px", marginBottom: 16 }}>
        <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8 }}>Current alerts</div>
        {[["Zone B", "AT-RISK"], ["Zone C", "CONTAMINATED"], ["Reservoir R2", "CONTAMINATED (forecast)"]].map(([z, s]) => (
          <div key={z} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 0", borderBottom: "1px solid #f1f5f9" }}>
            <span style={{ fontSize: 13, color: "#334155" }}>{z}</span>
            <StatusBadge status={s.includes("forecast") ? "AT-RISK" : s} />
          </div>
        ))}
      </div>

      <button onClick={run} disabled={loading} style={{ width: "100%", background: loading ? "#94a3b8" : "linear-gradient(135deg,#dc2626,#b91c1c)", color: "#fff", border: "none", borderRadius: 12, padding: "13px", fontWeight: 700, fontSize: 15, cursor: loading ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}>
        {loading ? <><Spinner /> Generating actions…</> : "Generate Decision Support"}
      </button>

      {result?.actions && (
        <div style={{ marginTop: 18, display: "grid", gap: 10 }}>
          {result.actions.map((a, i) => (
            <div key={i} style={{ background: pBg[a.priority] || "#f8fafc", border: `1.5px solid ${pColor[a.priority] || "#e2e8f0"}22`, borderLeft: `4px solid ${pColor[a.priority] || "#94a3b8"}`, borderRadius: 12, padding: "14px 16px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
                <div style={{ fontWeight: 700, fontSize: 14, color: "#0f172a" }}>{a.title}</div>
                <span style={{ background: pColor[a.priority] + "22", color: pColor[a.priority], fontSize: 11, fontWeight: 700, borderRadius: 6, padding: "2px 10px", whiteSpace: "nowrap" }}>{a.priority}</span>
              </div>
              <div style={{ fontSize: 13, color: "#475569", marginBottom: 6 }}>{a.reason}</div>
              <div style={{ fontSize: 13, color: "#0f172a", fontWeight: 500, background: "#ffffff88", borderRadius: 8, padding: "6px 10px" }}>→ {a.action}</div>
              {a.human_review && <div style={{ fontSize: 11, color: "#7c3aed", marginTop: 6, fontWeight: 600 }}>👤 Human review required</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── CHAT ──────────────────────────────────────────────────────────────────
function CommunityChat() {
  const [messages, setMessages] = useState([
    { role: "assistant", text: "Hi! I'm the AquaGuard Community Assistant 💧 Ask me about water safety in your zone, report an issue, or get guidance on what to do if your water looks or smells unusual." }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  async function send() {
    if (!input.trim() || loading) return;
    const userMsg = input.trim();
    setMessages(m => [...m, { role: "user", text: userMsg }]);
    setInput(""); setLoading(true);
    const history = messages.map(m => ({ role: m.role === "assistant" ? "assistant" : "user", content: m.text }));
    history.push({ role: "user", content: userMsg });
    const raw = await callClaude(SYSTEM_PROMPTS.chat, history.map(h => `${h.role === "user" ? "User" : "Assistant"}: ${h.content}`).join("\n"));
    setMessages(m => [...m, { role: "assistant", text: raw }]);
    setLoading(false);
  }

  const suggestions = ["Is water in Zone B safe to drink?", "My water looks cloudy — what should I do?", "I want to report a water issue"];

  return (
    <div style={{ display: "flex", flexDirection: "column", height: 480 }}>
      <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 10, paddingBottom: 8 }}>
        {messages.map((m, i) => (
          <div key={i} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start" }}>
            <div style={{ maxWidth: "80%", background: m.role === "user" ? "linear-gradient(135deg,#0ea5e9,#0284c7)" : "#f1f5f9", color: m.role === "user" ? "#fff" : "#1e293b", borderRadius: m.role === "user" ? "18px 18px 4px 18px" : "18px 18px 18px 4px", padding: "10px 14px", fontSize: 14, lineHeight: 1.6 }}>
              {m.text}
            </div>
          </div>
        ))}
        {loading && (
          <div style={{ display: "flex", justifyContent: "flex-start" }}>
            <div style={{ background: "#f1f5f9", borderRadius: "18px 18px 18px 4px", padding: "10px 16px", display: "flex", gap: 4 }}>
              {[0,1,2].map(i => <span key={i} style={{ width: 7, height: 7, background: "#94a3b8", borderRadius: "50%", display: "inline-block", animation: `bounce 1s ${i * 0.15}s infinite` }} />)}
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {messages.length === 1 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
          {suggestions.map(s => (
            <button key={s} onClick={() => setInput(s)} style={{ background: "#eff6ff", color: "#1d4ed8", border: "1px solid #bfdbfe", borderRadius: 99, padding: "5px 12px", fontSize: 12, cursor: "pointer" }}>{s}</button>
          ))}
        </div>
      )}

      <div style={{ display: "flex", gap: 8 }}>
        <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === "Enter" && send()} placeholder="Ask about your water safety…" style={{ flex: 1, background: "#f8fafc", border: "1.5px solid #e2e8f0", borderRadius: 12, padding: "11px 14px", fontSize: 14, outline: "none", color: "#0f172a" }} />
        <button onClick={send} disabled={loading || !input.trim()} style={{ background: loading || !input.trim() ? "#94a3b8" : "linear-gradient(135deg,#0ea5e9,#0284c7)", color: "#fff", border: "none", borderRadius: 12, padding: "0 18px", fontWeight: 700, fontSize: 18, cursor: loading ? "not-allowed" : "pointer" }}>→</button>
      </div>
    </div>
  );
}

// ─── MAIN APP ──────────────────────────────────────────────────────────────
export default function AquaSenseApp() {
  const [tab, setTab] = useState("Dashboard");

  return (
    <div style={{ fontFamily: "'Inter','Segoe UI',sans-serif", minHeight: "100vh", background: "linear-gradient(160deg,#f0f9ff 0%,#e0f2fe 100%)", padding: "0 0 40px" }}>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes bounce { 0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)} }
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 4px; } ::-webkit-scrollbar-track { background: transparent; } ::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 99px; }
      `}</style>

      {/* Header */}
      <div style={{ background: "linear-gradient(135deg,#0c4a6e,#075985)", padding: "20px 20px 0", color: "#fff" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 18 }}>
          <div style={{ width: 42, height: 42, background: "linear-gradient(135deg,#38bdf8,#0284c7)", borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22 }}>💧</div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 20, letterSpacing: "-0.3px" }}>AquaSense AI</div>
            <div style={{ fontSize: 12, color: "#7dd3fc" }}>Water Quality Monitoring · SDG 6</div>
          </div>
          <div style={{ marginLeft: "auto", background: "#0ea5e920", border: "1px solid #38bdf840", borderRadius: 99, padding: "4px 12px", fontSize: 12, color: "#7dd3fc" }}>● Live</div>
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: 2, overflowX: "auto", paddingBottom: 0 }}>
          {TABS.map(t => (
            <button key={t} onClick={() => setTab(t)} style={{ background: tab === t ? "#fff" : "transparent", color: tab === t ? "#0c4a6e" : "#7dd3fc", border: "none", borderRadius: "10px 10px 0 0", padding: "9px 14px", fontWeight: tab === t ? 700 : 500, fontSize: 13, cursor: "pointer", whiteSpace: "nowrap", transition: "all .15s" }}>
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div style={{ maxWidth: 640, margin: "0 auto", padding: "20px 16px 0" }}>
        {tab === "Dashboard" && <Dashboard onNavigate={setTab} />}
        {tab === "Classify" && <Classify />}
        {tab === "Detect Anomaly" && <AnomalyDetect />}
        {tab === "Forecast" && <Forecast />}
        {tab === "Decision Support" && <DecisionSupport />}
        {tab === "Community Chat" && <CommunityChat />}
      </div>
    </div>
  );
}

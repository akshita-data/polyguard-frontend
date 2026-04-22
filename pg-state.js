// ================================================================
// PolyGuard — pg-state.js  v3.0
// Single source of truth for all frontend pages.
// ALL localStorage access must go through this object.
// ================================================================

const API_BASE = "https://polyguard-backend-fm5d.onrender.com";
window.API_BASE = API_BASE;

const PG = {

  // ── STORAGE KEYS ──────────────────────────────────────────
  KEYS: {
    USER:          "pg_user",
    ACCUMULATED:   "pg_accumulated_drugs",  // drugs accumulated across all scans
    FULL:          "pg_full_result",        // last /check response
    MANUAL_DRUGS:  "pg_manual_drugs",       // drugs selected in signup2
  },

  // ── READ ──────────────────────────────────────────────────
  getUser() {
    try { return JSON.parse(localStorage.getItem(PG.KEYS.USER) || "{}"); }
    catch { return {}; }
  },

  /** All drugs accumulated across multiple scans this session */
  getAccumulated() {
    try { return JSON.parse(localStorage.getItem(PG.KEYS.ACCUMULATED) || "[]"); }
    catch { return []; }
  },

  /** The full /check API response: { drugs, interactions, report } */
  getFull() {
    try { return JSON.parse(localStorage.getItem(PG.KEYS.FULL) || "{}"); }
    catch { return {}; }
  },

  getDrugs()        { return PG.getFull().drugs        || []; },
  getInteractions() { return PG.getFull().interactions || []; },
  getReport()       { return PG.getFull().report       || {}; },

  getManualDrugs() {
    try { return JSON.parse(localStorage.getItem(PG.KEYS.MANUAL_DRUGS) || "[]"); }
    catch { return []; }
  },

  // ── WRITE ─────────────────────────────────────────────────
  saveUser(obj)          { localStorage.setItem(PG.KEYS.USER,         JSON.stringify(obj)); },
  saveFull(obj)          { localStorage.setItem(PG.KEYS.FULL,         JSON.stringify(obj)); },
  saveManualDrugs(arr)   { localStorage.setItem(PG.KEYS.MANUAL_DRUGS, JSON.stringify(arr)); },

  /**
   * Add new drugs to the accumulated list (de-duped).
   * Returns the new full accumulated array.
   */
  addToAccumulated(newDrugs) {
    const current = PG.getAccumulated();
    const merged  = [...new Set([...current, ...newDrugs.map(d => d.toLowerCase().trim())])];
    localStorage.setItem(PG.KEYS.ACCUMULATED, JSON.stringify(merged));
    return merged;
  },

  /** Replace the accumulated list entirely */
  saveAccumulated(arr) {
    localStorage.setItem(PG.KEYS.ACCUMULATED, JSON.stringify(arr));
  },

  /** Clear only scan session data (keeps user profile) */
  clearSession() {
    localStorage.removeItem(PG.KEYS.ACCUMULATED);
    localStorage.removeItem(PG.KEYS.FULL);
  },

  // ── HELPERS ───────────────────────────────────────────────
  isLoggedIn()  { return !!PG.getUser().name; },
  hasAnalysis() { return PG.getDrugs().length > 0; },

  severityClass(s) {
    if (!s) return "medium";
    const v = s.toLowerCase();
    if (v === "high"   || v === "severe"   || v === "critical") return "high";
    if (v === "low"    || v === "mild"     || v === "minor")    return "low";
    return "medium";
  },

  severityColor(s) {
    const cls = PG.severityClass(s);
    return { high: "#f87171", medium: "#fbbf24", low: "#34d399" }[cls] || "#94a3b8";
  },

  riskClass(r) {
    if (!r) return "none";
    const v = r.toLowerCase();
    if (v.includes("high"))     return "high";
    if (v.includes("moderate")) return "moderate";
    if (v.includes("low"))      return "low";
    return "none";
  },

  // ── TOAST ─────────────────────────────────────────────────
  toast(msg, type = "", duration = 3000) {
    let t = document.getElementById("pg-toast");
    if (!t) {
      t = document.createElement("div");
      t.id = "pg-toast";
      Object.assign(t.style, {
        position: "fixed", bottom: "100px", left: "50%",
        transform: "translateX(-50%) translateY(24px)",
        padding: "12px 24px", borderRadius: "999px",
        fontSize: "13px", fontWeight: "600",
        boxShadow: "0 8px 32px rgba(0,0,0,0.5)",
        zIndex: "99998", opacity: "0",
        transition: "opacity 0.3s ease, transform 0.3s ease",
        maxWidth: "92vw", textAlign: "center",
        fontFamily: "'Lexend', sans-serif",
        pointerEvents: "none",
        border: "1px solid transparent",
        color: "#e2e8f0",
      });
      document.body.appendChild(t);
    }

    const colors = {
      error:   { bg: "#7f1d1d", border: "rgba(248,113,113,0.4)" },
      success: { bg: "#14532d", border: "rgba(74,222,128,0.4)" },
      "":      { bg: "#1e293b", border: "rgba(255,255,255,0.12)" },
    };
    const c = colors[type] || colors[""];
    t.style.background   = c.bg;
    t.style.borderColor  = c.border;
    t.textContent = msg;

    // Force reflow
    t.style.opacity   = "0";
    t.style.transform = "translateX(-50%) translateY(24px)";
    void t.offsetHeight;
    t.style.opacity   = "1";
    t.style.transform = "translateX(-50%) translateY(0)";

    clearTimeout(t._timer);
    t._timer = setTimeout(() => {
      t.style.opacity   = "0";
      t.style.transform = "translateX(-50%) translateY(24px)";
    }, duration);
  },

  // ── LOADER ────────────────────────────────────────────────
  showLoader(msg = "Please wait...") {
    let el = document.getElementById("pg-loader");
    if (!el) {
      // Inject spinner CSS once
      if (!document.getElementById("pg-spinner-css")) {
        const s = document.createElement("style");
        s.id = "pg-spinner-css";
        s.textContent = `
          @keyframes pg-spin { to { transform: rotate(360deg); } }
          .pg-spinner {
            width: 56px; height: 56px;
            border: 3px solid rgba(99,102,241,0.2);
            border-top-color: #818cf8;
            border-radius: 50%;
            animation: pg-spin 0.75s linear infinite;
          }
        `;
        document.head.appendChild(s);
      }

      el = document.createElement("div");
      el.id = "pg-loader";
      el.innerHTML = `
        <div style="display:flex;flex-direction:column;align-items:center;gap:20px;padding:32px">
          <div class="pg-spinner"></div>
          <div id="pg-loader-msg"
               style="font-family:'Lexend',sans-serif;font-size:15px;font-weight:700;color:#e2e8f0;text-align:center">
            ${msg}
          </div>
          <div style="font-size:12px;color:#64748b;font-family:'Lexend',sans-serif;text-align:center;max-width:220px">
            Backend may take 15–30 seconds to wake up on first use.
          </div>
        </div>`;
      Object.assign(el.style, {
        position: "fixed", inset: "0",
        background: "rgba(15,23,42,0.92)",
        backdropFilter: "blur(12px)",
        display: "flex", alignItems: "center", justifyContent: "center",
        zIndex: "99999",
      });
      document.body.appendChild(el);
    }

    const msgEl = document.getElementById("pg-loader-msg");
    if (msgEl) msgEl.textContent = msg;
    el.style.display = "flex";
  },

  hideLoader() {
    const el = document.getElementById("pg-loader");
    if (el) el.style.display = "none";
  },

  // ── BOTTOM NAV BUILDER ────────────────────────────────────
  /**
   * Inject the standard bottom nav.
   * activeTab: "scan" | "report" | "profile" | "help"
   */
  buildNav(activeTab) {
    const tabs = [
      { id: "scan",    icon: "document_scanner", label: "Scan",    href: "home.html"    },
      { id: "report",  icon: "description",      label: "Report",  href: "report.html"  },
      { id: "profile", icon: "person",           label: "Profile", href: "profile.html" },
      { id: "help",    icon: "help",             label: "Help",    href: "help.html"    },
    ];

    const nav = document.createElement("nav");
    nav.id = "pg-botnav";
    Object.assign(nav.style, {
      position: "fixed", bottom: "0", left: "0", width: "100%", zIndex: "50",
      display: "flex", justifyContent: "space-around", alignItems: "center",
      padding: "10px 0 20px",
      background: "rgba(15,23,42,0.9)",
      backdropFilter: "blur(20px)",
      borderTop: "1px solid rgba(255,255,255,0.06)",
      fontFamily: "'Lexend', sans-serif",
    });

    tabs.forEach(tab => {
      const item = document.createElement("div");
      const isActive = tab.id === activeTab;
      Object.assign(item.style, {
        display: "flex", flexDirection: "column", alignItems: "center",
        gap: "3px", cursor: "pointer", padding: "4px 14px",
        color: isActive ? "#818cf8" : "#475569",
        transition: "color 0.2s",
      });
      item.innerHTML = `
        <span class="material-symbols-outlined" style="font-size:22px;font-variation-settings:'FILL' ${isActive ? 1 : 0},'wght' 400,'GRAD' 0,'opsz' 24">${tab.icon}</span>
        <span style="font-size:11px;font-weight:600">${tab.label}</span>
      `;
      item.addEventListener("click", () => { window.location.href = tab.href; });
      nav.appendChild(item);
    });

    document.body.appendChild(nav);
  },
};

window.PG = PG;
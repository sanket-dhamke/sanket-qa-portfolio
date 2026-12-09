/* Vanilla JS keyword/rule router for the Meridian Pages lab. Fixtures only. */
(function (root) {
  function normalize(q) {
    return String(q || "").toLowerCase().split(/\s+/).join(" ");
  }

  function matchRule(question, rules) {
    const blob = normalize(question);
    const padded = " " + blob + " ";
    for (const rule of rules) {
      for (const token of rule.any) {
        const needle = token.toLowerCase();
        if (needle.startsWith(" ") || needle.endsWith(" ")) {
          if (padded.includes(needle)) return rule;
        } else if (blob.includes(needle)) {
          return rule;
        }
      }
    }
    return null;
  }

  function caveat() {
    return "Keyword/rule router. Numbers come from checked-in fixtures, not a model. Fictional Meridian desk (similar to GaussIQ) — dummy Helios tenant, not live production. Not affiliated with GaussIQ. The Next.js desk is unpublished.";
  }

  function extractCredentials(question) {
    const u = String(question || "").match(/user(?:name)?(?:\s+as)?\s*[:=]?\s*['"]?([A-Za-z0-9._-]+)/i);
    const p = String(question || "").match(/pass(?:word)?(?:\s+as)?\s*[:=]?\s*['"]?([A-Za-z0-9._-]+)/i);
    return { username: u ? u[1] : null, password: p ? p[1] : null };
  }

  function inferSuite(question) {
    const q = question.toLowerCase();
    let layer = null;
    if (/\bui\b/.test(q)) layer = "ui";
    else if (/\bapi\b/.test(q)) layer = "api";
    else if (q.includes("performance")) layer = "performance";
    else if (q.includes("security")) layer = "security";
    let suite = null;
    if (
      q.includes("golden") ||
      q.includes("product suite") ||
      q.includes("product-feature") ||
      q.includes("product feature") ||
      q.includes("product functionality")
    ) {
      suite = "product";
    } else if (q.includes("regression")) suite = "regression";
    else if (q.includes("sanity")) suite = "sanity";
    else if (q.includes("smoke")) suite = "smoke";
    return { suite, layer };
  }

  function runSuite(data, suite, layer) {
    const rows = (((data.fixtures || {}).suites || {}).cases) || [];
    let cases = rows.filter((c) => (c.suites || []).includes(suite));
    if (layer) cases = cases.filter((c) => c.layer === layer);
    const passed = cases.filter((c) => c.status === "pass");
    const failed = cases.filter((c) => c.status === "fail");
    const rcas = failed.filter((c) => c.rca).map((c) => Object.assign({ id: c.id, name: c.name }, c.rca));
    return {
      suite,
      layer: layer || null,
      total: cases.length,
      passed: passed.length,
      failed: failed.length,
      skipped: cases.length - passed.length - failed.length,
      duration_ms: cases.reduce((n, c) => n + (c.duration_ms || 0), 0),
      failed_ids: failed.map((c) => c.id),
      rcas,
      cases,
      verdict: failed.length ? "FAIL" : "PASS",
    };
  }

  function plainFailWhy(c) {
    const rca = (c && c.rca) || {};
    const blob = [rca.id, rca.symptom, rca.cause, c && c.actual].filter(Boolean).join(" ");
    if (blob.indexOf("PATH-AUTH-OPEN") !== -1) return "Execution path API does not require login (PATH-AUTH-OPEN)";
    if (blob.indexOf("PATH-SECRET-LOG") !== -1) return "Authorization header echoed in rec-path logs (redacted)";
    if (blob.indexOf("LEAF-SERIAL") !== -1) return "MER-1042 HTTP 502 is a leftover leaf serial (LEAF-SERIAL)";
    if (blob.indexOf("INGEST-LAG") !== -1) {
      return "ticket-ingest is crash-looping, so evidence is stale (INGEST-LAG)";
    }
    const text = rca.symptom || rca.cause || (c && c.actual) || "failed";
    return String(text).split(".")[0].trim();
  }

  const SUITE_FOOTNOTE = "Catalog replay — not a live pytest run. Allure HTML for this lab is not published on Pages.";

  function formatSuite(summary) {
    const suite = (summary && summary.suite) || "suite";
    const layer = summary && summary.layer;
    let prefix = "";
    if (layer === "api") prefix = "API ";
    else if (layer === "security") prefix = "Security ";
    else if (layer === "performance") prefix = "Performance ";
    const failed = (summary && summary.failed) || 0;
    const verb = failed === 0 ? "passed" : "failed";
    const ms = Number((summary && summary.duration_ms) || 0);
    const approx = ms >= 50 ? "~" + Math.round(ms / 10) * 10 + " ms" : ms + " ms";
    const headline =
      prefix + suite + " " + verb + " (" + ((summary && summary.passed) || 0) + "/" + ((summary && summary.total) || 0) + ") in " + approx;
    const lines = [headline, ""];
    const cases = (summary && summary.cases) || [];
    const fails = cases.filter((c) => c.status === "fail");
    if (fails.length) {
      lines.push(fails.length === 1 ? "1 failed:" : fails.length + " failed:");
      fails.forEach((row) => lines.push("- " + (row.name || row.id) + " — " + plainFailWhy(row)));
    } else {
      cases.forEach((row) => lines.push("- " + (row.name || row.id)));
    }
    lines.push("");
    lines.push(SUITE_FOOTNOTE);
    return lines.join("\n");
  }

  function formatEngineReport(report) {
    if (!report) return "No RCA report in this demo payload.";
    const lines = [
      "Deterministic RCA — rules first. No model chose a tool or a number.",
      report.principle || "",
      "",
      "Fired (" + (report.fired || []).length + "):",
    ];
    (report.fired || []).forEach((row) => {
      lines.push("[" + row.severity + "] " + row.id + " · " + row.component + " — " + row.title);
      lines.push("  Symptom: " + row.observation);
      (row.evidence || []).forEach((item) => lines.push("    - " + item));
      lines.push("  Cause: " + row.cause);
      lines.push("  Fix: " + row.recommendation);
      lines.push("");
    });
    lines.push(report.skipped_heading || "Checked — not the cause");
    (report.skipped || []).forEach((row) => lines.push("- " + row.id + ": " + row.why));
    return lines.join("\n").trim();
  }

  function annotateSource(result) {
    const source = String((result && result.source) || "");
    const routeName = String((result && result.route) || "");
    let kind = "handler";
    let label = "Handler · fixtures only";
    if (source.indexOf("kb:") === 0 || routeName === "kb_retrieve") {
      kind = "kb";
      label = "Knowledge base · cited catalog";
    } else if (
      routeName === "run_suite" ||
      routeName === "product_suite" ||
      source.indexOf("handler:run_suite") === 0
    ) {
      kind = "suite";
      label = "Suite catalog · pytest markers";
    } else if (source.indexOf("fallback") === 0 || routeName === "fallback") {
      kind = "fallback";
      label = "Fallback · no match";
    }
    result.source_kind = kind;
    result.source_label = label;
    return result;
  }

  function computeAppHealth(data, opts) {
    opts = opts || {};
    const services = (((data || {}).fixtures || {}).services || {}).services || [];
    const report = (data && data.rca_report) || { fired: [] };
    const lastSmoke = opts.lastSmoke !== undefined ? opts.lastSmoke : runSuite(data, "smoke", null);
    const lastSanity = opts.lastSanity;
    const reasons = [];
    const crashloop = services.some((s) => /crashloop/i.test(s.status || ""));
    const smokeFail = !!(lastSmoke && lastSmoke.verdict === "FAIL");
    const sanityFail = !!(lastSanity && lastSanity.verdict === "FAIL");
    const fired = report.fired || [];
    const highRca = fired.some((f) => {
      const sev = String(f.severity || "").toUpperCase();
      return sev === "CRITICAL" || sev === "HIGH";
    });
    const authOpen = ((((data || {}).security_report || {}).fired) || []).some((f) => f.id === "PATH-AUTH-OPEN");
    const notReady = services.some((s) => !s.ready || s.status !== "Running");
    const restarts = services.some((s) => Number(s.restarts || 0) > 0);
    const allRunning = services.length > 0 && services.every((s) => s.status === "Running" && s.ready);
    const smokePassed = !!(lastSmoke && lastSmoke.verdict === "PASS");
    let health;
    if (smokeFail) {
      reasons.push("smoke FAIL");
      health = "CRITICAL";
    } else {
      if (crashloop) reasons.push("CrashLoopBackOff");
      if (sanityFail) reasons.push("sanity FAIL");
      if (highRca) reasons.push("HIGH RCA");
      if (restarts) reasons.push("restarts");
      if (notReady) reasons.push("service not ready");
      if (authOpen) reasons.push("PATH-AUTH-OPEN");
      const healthyOk =
        allRunning && smokePassed && !crashloop && !highRca && !restarts && !sanityFail && !authOpen;
      if (healthyOk) {
        health = "HEALTHY";
        reasons.push("services Running, smoke PASS, no HIGH RCA");
      } else {
        health = "DEGRADED";
      }
    }
    return {
      health,
      reasons,
      lastSmoke,
      lastSanity,
      crashloop,
      smokeFail,
      sanityFail,
      highRca,
      authOpen,
      allRunning,
      smokePassed,
      fired,
    };
  }

  function healthStatus(data) {
    const bundle = data.fixtures.services;
    const rows = bundle.services;
    const unhealthy = rows.filter((s) => s.status !== "Running" || !s.ready);
    const smoke = runSuite(data, "smoke", null);
    const sanity = runSuite(data, "sanity", null);
    const snapshot = computeAppHealth(data, { lastSmoke: smoke, lastSanity: sanity });
    const health = snapshot.health;
    const perf = data.fixtures.performance;
    const lines = [
      "Quality of Meridian (similar to GaussIQ, demo): " +
        health +
        " on tenant `" +
        bundle.tenant +
        "` queue `" +
        bundle.queue +
        "` (simulated, not live production. Desk unpublished).",
      "Services: " +
        unhealthy.length +
        " / " +
        rows.length +
        " not ready (" +
        (unhealthy.map((s) => s.id).join(", ") || "none") +
        ").",
      "Open support cases: " +
        data.fixtures.cases.open +
        ". Gross MTTR: " +
        perf.gross_mttr_hours +
        " h. Eng assist: " +
        perf.eng_assist_hours +
        " h.",
      "Root cause (from fixtures):",
    ];
    snapshot.fired.forEach((f) =>
      lines.push("- " + f.severity + " " + f.id + " " + f.component + ": " + f.title)
    );
    const secFired = ((data.security_report || {}).fired) || [];
    if (secFired.length) {
      lines.push("Security (from fixtures):");
      secFired.forEach((f) =>
        lines.push("- " + f.severity + " " + f.id + " " + f.component + ": " + f.title)
      );
    }
    lines.push(
      "Auto-ran smoke: " +
        smoke.verdict +
        " " +
        smoke.passed +
        "/" +
        smoke.total +
        " and sanity: " +
        sanity.verdict +
        " " +
        sanity.passed +
        "/" +
        sanity.total +
        "."
    );
    if (sanity.rcas && sanity.rcas[0]) {
      const rca = sanity.rcas[0];
      lines.push("");
      lines.push(
        "RCA — " +
          (rca.name || rca.id) +
          "\nSymptom: " +
          (rca.symptom || "") +
          "\nCause: " +
          (rca.cause || "") +
          "\nFix: " +
          (rca.fix || "")
      );
    }
    lines.push("");
    lines.push("Full regression is heavier (API + security + performance). Say yes to run it, or no to stop here.");
    return {
      route: "app_status",
      source: "handler:app_status",
      tools: ["run_suite:smoke", "run_suite:sanity", "read_fixture:meridian services"],
      answer: lines.join("\n"),
      metrics: {
        health,
        health_reasons: snapshot.reasons,
        unhealthy: unhealthy.length,
        open_cases: data.fixtures.cases.open,
        gross_mttr_hours: perf.gross_mttr_hours,
        eng_assist_hours: perf.eng_assist_hours,
        smoke_verdict: smoke.verdict,
        sanity_verdict: sanity.verdict,
      },
      ui: "verdict",
      awaiting_regression: true,
      session_update: { awaiting_regression: true },
      health: { smoke_report: smoke, sanity_report: sanity, health, reasons: snapshot.reasons },
      caveat: caveat(),
    };
  }

  function skipRegression(data) {
    const snapshot = computeAppHealth(data, {
      lastSmoke: runSuite(data, "smoke", null),
      lastSanity: runSuite(data, "sanity", null),
    });
    return {
      route: "skip_regression",
      source: "handler:app_status",
      tools: [],
      answer:
        "Regression skipped. Current quality verdict stays at the smoke + sanity read: Meridian demo services are " +
        snapshot.health +
        " until ticket-ingest is Running and MER-1042 is off the leftover leaf serial.",
      metrics: { regression: "skipped", health: snapshot.health, health_reasons: snapshot.reasons },
      ui: "verdict",
      awaiting_regression: false,
      session_update: { awaiting_regression: false },
      caveat: caveat(),
    };
  }

  function caseRca(data, question) {
    const items = data.fixtures.cases.items;
    const blob = String(question || "").toUpperCase();
    let wanted = items.find((c) => blob.indexOf(c.id) !== -1);
    if (!wanted) wanted = items.find((c) => c.id === "MER-1042") || items[0];
    const report = data.rca_report;
    const lines = [
      "Case " + wanted.id + " — " + wanted.org + " / " + wanted.customer + " / " + wanted.product + ".",
      "Severity " + wanted.severity + ". Region " + wanted.region + ". Status " + wanted.status + ".",
      "Symptom: " + wanted.symptom,
      "Component: " + wanted.component,
      "Likely cause (fixture): " + wanted.likely_cause,
      "Similar DEMO tickets: " + ((wanted.similar || []).join(", ") || "none") + ".",
      "Discarded knowledge: " + ((wanted.kb_discarded || []).join("; ") || "none") + ".",
      "Verify: " + wanted.verification,
      "",
      formatEngineReport(report),
    ];
    return {
      route: "case_rca",
      source: "handler:case_rca",
      tools: ["read_fixture:cases", "rule_rca"],
      answer: lines.join("\n"),
      metrics: {
        case_id: wanted.id,
        open_cases: data.fixtures.cases.open,
        fired: (report.fired || []).map((r) => r.id),
        skipped: (report.skipped || []).map((r) => r.id),
      },
      ui: "rca",
      rca: report,
      case: wanted,
      caveat: caveat(),
    };
  }

  function whyMttr(data) {
    const p = data.fixtures.performance;
    const b = p.baseline;
    const report = data.rca_report;
    const delta = Math.round((p.gross_mttr_hours - b.gross_mttr_hours) * 10) / 10;
    const direction = delta > 0 ? "above" : "below";
    const lines = [
      "Gross MTTR is " +
        p.gross_mttr_hours +
        " hours in this demo fixture, " +
        Math.abs(delta) +
        " hours " +
        direction +
        " the lab baseline of " +
        b.gross_mttr_hours +
        ".",
      "Net MTTR " +
        p.net_mttr_hours +
        " h vs baseline " +
        b.net_mttr_hours +
        ". Eng assist " +
        p.eng_assist_hours +
        " h vs " +
        b.eng_assist_hours +
        ".",
      "These are original demo-tenant fixtures, not live production and not GaussIQ published ranges.",
      "Why it is high in this snapshot:",
    ];
    (report.fired || []).forEach((row) => {
      if (["LEAF-SERIAL", "INGEST-LAG", "SKILL-GAP-EDGE"].indexOf(row.id) !== -1) {
        lines.push("- " + row.id + ": " + row.title);
      }
    });
    lines.push("");
    lines.push(
      "Checked — not the cause: APP-CODE-502 (the 502 is the leftover leaf), CPU-HOT (rec-path is memory-bound, not CPU-bound), INSIGHT-DOWN."
    );
    if ((report.fired || []).some((row) => row.id === "PATH-MEM")) {
      lines.push(
        "Platform note: PATH-MEM is firing on rec-path. That slows recommendations; it is not the whole MTTR gap (leaf serial + ingest lag still dominate open time)."
      );
    }
    lines.push("");
    lines.push(formatEngineReport(report));
    return {
      route: "why_mttr",
      source: "handler:why_mttr",
      tools: ["read_fixture:performance", "rule_rca"],
      answer: lines.join("\n"),
      metrics: {
        gross_mttr_hours: p.gross_mttr_hours,
        baseline_gross_mttr_hours: b.gross_mttr_hours,
        delta_hours: delta,
        fired: (report.fired || []).map((r) => r.id),
      },
      ui: "rca",
      rca: report,
      caveat: caveat(),
    };
  }

  function perfMetrics(data) {
    const p = data.fixtures.performance;
    const b = p.baseline;
    const lines = [
      "Performance fixture for tenant `" + p.tenant + "` (" + p.window + "). Snapshot `" + p.generated_at + "`.",
      p.note,
      "Gross MTTR: " + p.gross_mttr_hours + " hours (baseline " + b.gross_mttr_hours + ").",
      "Net MTTR: " + p.net_mttr_hours + " hours (baseline " + b.net_mttr_hours + ").",
      "Eng assist: " + p.eng_assist_hours + " hours (baseline " + b.eng_assist_hours + ").",
      "Open cases: " + p.open_cases + ". Resolved in 7 days: " + p.resolved_7d + ".",
      "Gross MTTR is open-to-close including wait. Net MTTR pauses customer wait. Eng assist is engineer touch time.",
      "These are original demo-tenant numbers, not GaussIQ published marketing ranges.",
    ];
    return {
      route: "perf_metrics",
      source: "handler:perf_metrics",
      tools: ["read_fixture:performance"],
      answer: lines.join("\n"),
      metrics: {
        gross_mttr_hours: p.gross_mttr_hours,
        net_mttr_hours: p.net_mttr_hours,
        eng_assist_hours: p.eng_assist_hours,
        open_cases: p.open_cases,
      },
      ui: "performance",
      caveat: caveat(),
    };
  }

  function skillsGaps(data) {
    const bundle = data.fixtures.skills;
    const lines = [
      "Skill map fixture for `" + bundle.tenant + "`. " + bundle.note,
      "High-impact gaps: " + bundle.high_impact_gaps + ".",
    ];
    bundle.items.forEach((row) => {
      lines.push(
        "- " +
          row.skill +
          " demand=" +
          row.demand +
          " coverage=" +
          row.coverage +
          " recency_days=" +
          row.recency_days
      );
      lines.push("  " + row.why);
    });
    return {
      route: "skills_gaps",
      source: "handler:skills_gaps",
      tools: ["read_fixture:skills"],
      answer: lines.join("\n"),
      metrics: { high_impact_gaps: bundle.high_impact_gaps, skills: bundle.items.map((r) => r.skill) },
      ui: "skills",
      caveat: caveat(),
    };
  }

  function serviceHealth(data) {
    const bundle = data.fixtures.services;
    const rows = bundle.services;
    const unhealthy = rows.filter((s) => s.status !== "Running" || !s.ready);
    const lines = [
      "24x7 health of Meridian demo services on `" + bundle.tenant + "` (" + bundle.note + ").",
      unhealthy.length + " of " + rows.length + " services are not ready:",
    ];
    rows.forEach((s) => {
      lines.push(
        "- `" +
          s.id +
          "` (" +
          s.product +
          "): status=" +
          s.status +
          " restarts=" +
          s.restarts +
          " CPU " +
          s.cpu_pct +
          "% of limit · memory " +
          s.memory_mib +
          "/" +
          s.memory_limit_mib +
          " MiB. " +
          s.probe
      );
    });
    lines.push("");
    lines.push(formatEngineReport(data.rca_report));
    return {
      route: "service_health",
      source: "handler:service_health",
      tools: ["read_fixture:services"],
      answer: lines.join("\n"),
      metrics: {
        unhealthy: unhealthy.length,
        service_count: rows.length,
      },
      ui: "health",
      rca: data.rca_report,
      caveat: caveat(),
    };
  }

  function memoryPct(service) {
    const limit = Number((service && service.memory_limit_mib) || 0);
    if (!limit) return 0;
    return Math.round((1000 * Number(service.memory_mib || 0)) / limit) / 10;
  }

  function recEngineSaturated(data) {
    const rows = (((data.fixtures || {}).services || {}).services) || [];
    const rec = rows.find((s) => s.id === "rec-path");
    return rec ? memoryPct(rec) >= 90 : false;
  }

  function evidenceRung(session, pack) {
    const ladder = (pack && pack.ladder) || [];
    let rung = Number((session && session.evidence_rung) || 0);
    if (!ladder.length) return 0;
    return Math.max(0, Math.min(rung, ladder.length - 1));
  }

  function formatEvidenceRow(pack, row, saturated) {
    return [
      "Case " + pack.case_id + "-style plan (demo fixture, not live production).",
      "Evidence pack: " + row.attachments_mb + " MB attachments, " + row.similar_tickets + " similar tickets.",
      "Time-to-RCA p50 " + row.p50_seconds + " s · p95 " + row.p95_seconds + " s.",
      "Engineer wait " + row.engineer_wait_seconds + " s (queue + rec-path).",
      "rec-path saturated: " + (saturated ? "yes" : "no") + ". Memory working set is at or above 90% of its limit in this snapshot.",
      pack.note,
    ];
  }

  function platformPerf(data) {
    const bundle = data.fixtures.services;
    const rows = bundle.services;
    const report = data.rca_report;
    const rec = rows.find((s) => s.id === "rec-path") || rows[0];
    const pct = memoryPct(rec);
    const hottest = rows.reduce((a, b) => (Number(a.cpu_pct) >= Number(b.cpu_pct) ? a : b));
    const lines = [
      "Platform performance (pods), not ops MTTR. CPU and memory are % of each service limit. Fixtures, not a live cluster, not GaussIQ production.",
      "`" +
        rec.id +
        "` memory " +
        rec.memory_mib +
        "/" +
        rec.memory_limit_mib +
        " MiB (" +
        pct +
        "% of limit) restarts=" +
        (rec.restarts || 0) +
        " last_reason=" +
        (rec.last_reason || "-") +
        ".",
      "Hottest CPU in this snapshot: `" +
        hottest.id +
        "` at " +
        hottest.cpu_pct +
        "% of its limit (under the 80% CPU-HOT threshold).",
      "Fire / skip: PATH-MEM fires. CPU-HOT is skipped. INGEST-LAG is the crash-looping ticket-ingest — a different problem from rec-path memory.",
      "",
      formatEngineReport(report),
    ];
    return {
      route: "platform_perf",
      source: "handler:platform_perf",
      tools: ["read_fixture:services", "rule_rca"],
      answer: lines.join("\n"),
      metrics: {
        rec_path_memory_pct: pct,
        rec_path_cpu_pct: rec.cpu_pct,
        hottest_cpu_id: hottest.id,
        hottest_cpu_pct: hottest.cpu_pct,
        fired: (report.fired || []).map((r) => r.id),
        skipped: (report.skipped || []).map((r) => r.id),
      },
      ui: "rca",
      rca: report,
      caveat: caveat(),
    };
  }

  function evidenceTiming(data, question, session) {
    const pack = (data.fixtures || {}).evidence || { ladder: [] };
    const ladder = pack.ladder || [];
    let rung = evidenceRung(session, pack);
    const blob = String(question || "").toLowerCase();
    if (/create|large|huge/.test(blob)) rung = Math.max(rung, Number(pack.large_rung || 2));
    if (ladder.length) rung = Math.max(0, Math.min(rung, ladder.length - 1));
    const row = ladder[rung] || {};
    const saturated = recEngineSaturated(data);
    const lines = formatEvidenceRow(pack, row, saturated);
    lines.push(
      "Say “add more evidence” to append the next ladder step to this page session, then ask timing again."
    );
    return {
      route: "evidence_timing",
      source: "handler:evidence_timing",
      tools: ["read_fixture:evidence", "read_fixture:services"],
      answer: lines.join("\n"),
      metrics: {
        case_id: pack.case_id,
        attachments_mb: row.attachments_mb,
        similar_tickets: row.similar_tickets,
        p50_seconds: row.p50_seconds,
        p95_seconds: row.p95_seconds,
        engineer_wait_seconds: row.engineer_wait_seconds,
        rec_engine_saturated: saturated,
        evidence_rung: rung,
      },
      ui: "evidence",
      session_update: { evidence_rung: rung },
      caveat: caveat(),
    };
  }

  function addEvidence(data, _question, session) {
    const pack = (data.fixtures || {}).evidence || { ladder: [] };
    const ladder = pack.ladder || [];
    const rung = evidenceRung(session, pack);
    const nxt = ladder.length ? Math.min(rung + 1, ladder.length - 1) : 0;
    const capped = nxt === rung;
    const row = ladder[nxt] || {};
    const prev = ladder[rung] || row;
    const saturated = recEngineSaturated(data);
    const addedMb = Number(row.attachments_mb || 0) - Number(prev.attachments_mb || 0);
    const addedSim = Number(row.similar_tickets || 0) - Number(prev.similar_tickets || 0);
    const lines = [
      capped
        ? "Evidence snapshot is already at the last fixture rung. Timing below is unchanged."
        : "Appended +" +
          addedMb +
          " MB attachments and +" +
          addedSim +
          " similar tickets to the in-memory snapshot (not written to disk, gone on refresh).",
    ];
    lines.push.apply(lines, formatEvidenceRow(pack, row, saturated));
    lines.push("Re-ask “how long for RCA on a huge evidence case?” to read this snapshot again.");
    return {
      route: "add_evidence",
      source: "handler:add_evidence",
      tools: ["read_fixture:evidence"],
      answer: lines.join("\n"),
      metrics: {
        case_id: pack.case_id,
        attachments_mb: row.attachments_mb,
        similar_tickets: row.similar_tickets,
        p50_seconds: row.p50_seconds,
        p95_seconds: row.p95_seconds,
        engineer_wait_seconds: row.engineer_wait_seconds,
        rec_engine_saturated: saturated,
        evidence_rung: nxt,
        capped: capped,
      },
      ui: "evidence",
      session_update: { evidence_rung: nxt },
      caveat: caveat(),
    };
  }

  function perfRca(data) {
    const report = data.rca_report;
    return {
      route: "perf_rca",
      source: "handler:perf_rca",
      tools: ["rule_rca"],
      answer: formatEngineReport(report),
      metrics: {
        fired: (report.fired || []).map((r) => r.id),
        skipped: (report.skipped || []).map((r) => r.id),
        counts: report.counts || {},
        unhealthy: report.unhealthy,
      },
      ui: "rca",
      rca: report,
      caveat: caveat(),
    };
  }

  function securityRca(data) {
    const report = data.security_report;
    return {
      route: "security_rca",
      source: "handler:security_rca",
      tools: ["rule_rca:security", "read_fixture:security"],
      answer: formatEngineReport(report),
      metrics: {
        fired: (report.fired || []).map((r) => r.id),
        skipped: (report.skipped || []).map((r) => r.id),
        counts: report.counts || {},
      },
      ui: "security",
      security: report,
      caveat: caveat(),
    };
  }

  function loginApi(data, question) {
    const creds = extractCredentials(question);
    const accounts = (((data.fixtures || {}).users || {}).accounts) || [];
    if (!creds.username || !creds.password) {
      return {
        route: "login_api",
        source: "handler:login_api",
        tools: ["read_fixture:users"],
        answer:
          "This lab will not invent credentials. Say: test the login with username as meruser and password as merpass (fictional lab user).",
        metrics: { status: 400, ok: false },
        ui: "api_result",
        caveat: caveat(),
      };
    }
    const row = accounts.find((a) => a.username === creds.username);
    if (!row || row.password !== creds.password) {
      return {
        route: "login_api",
        source: "handler:login_api",
        tools: ["read_fixture:users"],
        answer:
          "POST `/lab/login` username=`" +
          creds.username +
          "` → 401 invalid credentials.\nRCA — login rejected\nSymptom: session was not created.\nCause: username missing from the lab roster, or password did not match.\nFix: use the documented lab pair meruser / merpass. Do not retry with invented users.",
        metrics: { ok: false, status: 401, username: creds.username },
        ui: "api_result",
        caveat: caveat(),
      };
    }
    return {
      route: "login_api",
      source: "handler:login_api",
      tools: ["http:POST /lab/login", "read_fixture:users"],
      answer:
        "POST `/lab/login` → 200 OK.\nActor `" +
        row.displayName +
        "` (" +
        row.role +
        ").\nFictional lab user only. This is not a GaussIQ employee account.",
      metrics: { ok: true, status: 200, username: creds.username },
      ui: "api_result",
      caveat: caveat(),
    };
  }

  function kbRetrieve(data, question) {
    const entries = (((data.fixtures || {}).kb || {}).entries) || [];
    const q = String(question || "").toLowerCase();
    function score(entry) {
      let n = 0;
      (entry.keywords || []).forEach((kw) => {
        if (q.indexOf(kw.toLowerCase()) !== -1) n += 4;
      });
      const hay = [entry.id, entry.title, entry.summary, (entry.keywords || []).join(" ")].join(" ").toLowerCase();
      (q.match(/[a-z0-9]+/g) || []).forEach((token) => {
        if (hay.indexOf(token) !== -1) n += 1;
      });
      return n;
    }
    const ranked = entries.map((e) => [score(e), e]).sort((a, b) => b[0] - a[0]);
    if (!ranked.length || ranked[0][0] <= 0) {
      return {
        route: "kb_retrieve",
        source: "kb:none",
        tools: ["kb_search"],
        answer: "The catalog has no matching public-concept entry. No number was generated.",
        metrics: null,
        ui: null,
        caveat: caveat(),
      };
    }
    const best = ranked[0][1];
    return {
      route: "kb_retrieve",
      source: "kb:" + best.id,
      tools: ["kb_search", "read_doc:" + best.citation],
      answer: best.title + ".\n" + best.summary + "\nCitation: `" + best.citation + "`.",
      metrics: null,
      citations: [best.citation],
      match: { id: best.id, score: ranked[0][0] },
      ui: null,
      caveat: caveat(),
    };
  }

  function buildProductChecks(data) {
    const items = ((((data || {}).fixtures || {}).cases || {}).items) || [];
    const gaps = ((((data || {}).fixtures || {}).skills || {}).items) || [];
    const mer = items.find((c) => c.id === "MER-1042") || items[0] || {};
    const tls = gaps.find((g) => /certificate/i.test(g.skill || "")) || {};
    const report = (data && data.rca_report) || { fired: [], skipped: [] };
    const fired = {};
    (report.fired || []).forEach((row) => {
      fired[row.id] = row;
    });
    const skipped = {};
    (report.skipped || []).forEach((row) => {
      skipped[row.id] = String(row.why || "");
    });
    const rcaOk =
      Object.prototype.hasOwnProperty.call(fired, "LEAF-SERIAL") &&
      /not the cause/i.test(skipped["APP-CODE-502"] || "");
    const rcaActual = String(mer.likely_cause || "unknown") + ". Ruled out: application code.";
    const people = Number(tls.people || 0);
    const assignOk = people === 0 && String(tls.demand || "") === "High";
    const assignActual =
      String(tls.skill || "TLS & certificates") +
      " — " +
      people +
      " people this shift. Gap flagged; pairing with a cert-experienced engineer recommended. Not auto-assigned.";
    const expectedDetails =
      "MER-1042 · Helena Ortiz · Northstar Bank · Edge gateway certificate rotation · Business Critical · eu-west";
    const actualDetails = [mer.id, mer.customer, mer.org, mer.product, mer.severity, mer.region]
      .map((x) => String(x || ""))
      .join(" · ");
    const detailsOk = actualDetails === expectedDetails;
    const expectedSimilar = ["MER-981", "MER-996"];
    const actualSimilar = (mer.similar || []).map(String);
    const similarOk =
      actualSimilar.length === expectedSimilar.length &&
      expectedSimilar.every((id, i) => actualSimilar[i] === id);
    return [
      {
        id: "rca",
        check: "RCA",
        ingested: (mer.id || "MER-1042") + " · " + (mer.symptom || ""),
        expected: "Leftover leaf serial. Ruled out: application code.",
        actual: rcaActual,
        status: rcaOk ? "pass" : "fail",
      },
      {
        id: "assignment",
        check: "Assignment",
        ingested:
          (mer.id || "MER-1042") +
          " needs " +
          (tls.skill || "TLS & certificates") +
          "; " +
          people +
          " people this shift",
        expected: "Human-approved TLS / certificate skill. Flag the gap; do not auto-assign.",
        actual: assignActual,
        status: assignOk ? "pass" : "fail",
      },
      {
        id: "details",
        check: "Case details",
        ingested: expectedDetails,
        expected: "Case record matches the ingested golden fields.",
        actual: actualDetails,
        status: detailsOk ? "pass" : "fail",
      },
      {
        id: "similar",
        check: "Similar history",
        ingested: expectedSimilar.join(", "),
        expected: "Return those ticket IDs.",
        actual: actualSimilar.length ? actualSimilar.join(", ") : "none",
        status: similarOk ? "pass" : "fail",
      },
    ];
  }

  function formatProductSuite(summary, checks) {
    const failedN = (checks || []).filter((c) => c.status !== "pass").length;
    const passedN = (checks || []).length - failedN;
    const verb = failedN === 0 ? "passed" : "failed";
    const ms = Number((summary && summary.duration_ms) || 0);
    const approx = ms >= 50 ? "~" + Math.round(ms / 10) * 10 + " ms" : ms + " ms";
    const lines = [
      "Golden-case product suite " + verb + " (" + passedN + "/" + (checks || []).length + ") in " + approx,
      "",
      "Ingested fixture MER-1042 — Helena Ortiz / Northstar Bank / Edge gateway certificate rotation (HTTP 502 in eu-west after rotation).",
      "",
    ];
    (checks || []).forEach((row) => {
      lines.push(row.check + " — " + (row.status === "pass" ? "PASS" : "FAIL"));
      lines.push("  Ingested: " + row.ingested);
      lines.push("  Expected: " + row.expected);
      lines.push("  Actual: " + row.actual);
      lines.push("");
    });
    lines.push(
      failedN === 0
        ? "Verdict: Execution path matched the golden record on RCA, assignment, details, and similar-history IDs."
        : "Verdict: Golden record did not match on every check."
    );
    lines.push("");
    lines.push(SUITE_FOOTNOTE);
    return lines.join("\n");
  }

  function productSuite(data) {
    const summary = Object.assign({}, runSuite(data, "product", null));
    const checks = buildProductChecks(data);
    const failed = checks.filter((c) => c.status !== "pass");
    const passedN = checks.length - failed.length;
    const verdict = failed.length ? "FAIL" : "PASS";
    summary.verdict = verdict;
    summary.failed = failed.length;
    summary.passed = passedN;
    summary.total = checks.length;
    return {
      route: "product_suite",
      source: "handler:run_suite:product",
      tools: ["read_fixture:cases", "read_fixture:skills", "read_fixture:suites"],
      answer: formatProductSuite(summary, checks),
      metrics: {
        suite: "product",
        layer: "api",
        passed: passedN,
        failed: failed.length,
        total: checks.length,
        verdict: verdict,
        failed_ids: failed.map((c) => c.id),
        case_id: "MER-1042",
      },
      ui: "product_suite",
      report: summary,
      checks: checks,
      allure: [],
      session_update: { awaiting_regression: false },
      awaiting_regression: false,
      caveat: caveat(),
    };
  }

  function runNamedSuite(data, question, suite, layer) {
    if (suite && typeof suite !== "string") {
      suite = null;
      layer = null;
    }
    if (!suite) {
      const inferred = inferSuite(question);
      suite = inferred.suite;
      layer = inferred.layer;
    }
    if (suite === "product") return productSuite(data);
    if (!suite && layer) suite = "sanity";
    if (!suite) return fallback();
    const summary = runSuite(data, suite, layer || null);
    return {
      route: "run_suite",
      source: "handler:run_suite:" + suite + (layer ? ":" + layer : ""),
      tools: ["read_fixture:suites"],
      answer: formatSuite(summary),
      metrics: {
        suite,
        layer: layer || null,
        passed: summary.passed,
        failed: summary.failed,
        total: summary.total,
        verdict: summary.verdict,
        failed_ids: summary.failed_ids,
      },
      ui: "suite_report",
      report: summary,
      allure: [],
      session_update: { awaiting_regression: false },
      awaiting_regression: false,
      caveat: caveat(),
    };
  }

  function suiteExplain(data, question) {
    const inferred = inferSuite(question);
    const suite = inferred.suite || "sanity";
    const summary = runSuite(data, suite, inferred.layer || null);
    return {
      route: "suite_explain",
      source: "handler:suite_explain",
      tools: ["read_fixture:suites"],
      answer: formatSuite(summary),
      metrics: {
        suite,
        layer: inferred.layer || null,
        passed: summary.passed,
        failed: summary.failed,
        total: summary.total,
        verdict: summary.verdict,
        mode: "read",
      },
      ui: "suite_explain",
      report: summary,
      allure: [],
      caveat: caveat(),
    };
  }

  function emailReport(data) {
    const snapshot = computeAppHealth(data, {
      lastSmoke: runSuite(data, "smoke", null),
      lastSanity: runSuite(data, "sanity", null),
    });
    return {
      route: "email_report",
      source: "handler:email_report",
      tools: ["ui:email-report-tab"],
      answer:
        "Simulated email report — no SMTP host is contacted.\nTo: sanket.dhamke@gmail.com\nSubject would include quality " +
        snapshot.health +
        " (this fixture is DEGRADED).\nSchedule options: every 1h / 3h / 6h / 12h / 24h. On new issue is on by default; duplicate signatures are skipped.\nSMTP=none. Open the Email report tab and click Send preview now to see the HTML body (service health, platform performance, security, plain-language RCA with Ruled out / not the cause, smoke).\nCited source: docs/meridian.html Email report tab. Not affiliated with GaussIQ. Fixtures only, not live production. Desk unpublished.",
      metrics: { health: snapshot.health, smtp: "none", to: "sanket.dhamke@gmail.com" },
      ui: "email",
      caveat: caveat(),
    };
  }

  function fallback() {
    return {
      route: "fallback",
      source: "fallback:deterministic",
      tools: [],
      answer:
        "No handler or catalog entry matched that question. This sample does not call a language model, so it will not invent MTTR, CPU, memory, or RCA times. Try: current quality of Meridian, why CPU/memory is high, how long for RCA on a huge evidence case, add more evidence, any security issues, why MER-1042 returned HTTP 502, run golden-case product suite, run smoke, run sanity, run regression, or send an email preview.",
      metrics: null,
      ui: null,
      caveat: caveat(),
    };
  }

  const YES = /^\s*(y|yes|yeah|yep|ok|okay|sure|do it|go ahead|please run|run it|run them|run regression)\b/i;
  const NO = /^\s*(n|no|nope|skip|not now|later|don't|dont)\b/i;

  const HANDLERS = {
    login_api: loginApi,
    product_suite: productSuite,
    suite_explain: suiteExplain,
    run_suite: runNamedSuite,
    app_status: healthStatus,
    case_rca: caseRca,
    skills_gaps: skillsGaps,
    why_mttr: whyMttr,
    perf_metrics: perfMetrics,
    security_rca: securityRca,
    platform_perf: platformPerf,
    evidence_timing: evidenceTiming,
    add_evidence: addEvidence,
    perf_rca: perfRca,
    service_health: serviceHealth,
    kb_retrieve: kbRetrieve,
    email_report: emailReport,
  };

  function route(data, question, session) {
    const text = String(question || "").trim();
    session = session || {};
    if (session.awaiting_regression && text) {
      if (YES.test(text)) {
        return annotateSource(
          Object.assign(runNamedSuite(data, text, "regression", null), {
            question: text,
            model_available: false,
          })
        );
      }
      if (NO.test(text)) {
        return annotateSource(Object.assign(skipRegression(data), { question: text, model_available: false }));
      }
    }
    if (!text) {
      const empty = fallback();
      empty.question = "";
      empty.model_available = false;
      return annotateSource(empty);
    }
    const rule = matchRule(text, data.rules);
    let result;
    if (!rule) result = fallback();
    else if (HANDLERS[rule.route]) {
      if (rule.route === "evidence_timing" || rule.route === "add_evidence") {
        result = HANDLERS[rule.route](data, text, session);
      } else {
        result = HANDLERS[rule.route](data, text);
      }
    } else result = fallback();
    result.question = text;
    result.model_available = false;
    return annotateSource(result);
  }

  function renderSuiteCard(target, result) {
    const summary = (result && result.report) || {};
    const card = document.createElement("div");
    card.className = "suite-card";
    card.setAttribute("data-testid", "suite-card");
    const h = document.createElement("p");
    h.className = "suite-headline";
    h.setAttribute("data-testid", "suite-headline");
    const body = formatSuite(summary).split("\n");
    h.textContent = body[0] || "suite";
    card.appendChild(h);
    const ul = document.createElement("ul");
    ul.className = "suite-tests";
    const fails = (summary.cases || []).filter((c) => c.status === "fail");
    const rows = fails.length ? fails : summary.cases || [];
    rows.forEach((row) => {
      const li = document.createElement("li");
      li.textContent = row.status === "fail" ? (row.name || row.id) + " — " + plainFailWhy(row) : row.name || row.id;
      ul.appendChild(li);
    });
    card.appendChild(ul);
    const foot = document.createElement("p");
    foot.className = "suite-footnote";
    foot.textContent = SUITE_FOOTNOTE;
    card.appendChild(foot);
    target.appendChild(card);
  }

  function renderProductCard(target, result) {
    const summary = (result && result.report) || {};
    const checks = (result && result.checks) || [];
    const card = document.createElement("div");
    card.className = "suite-card product-card";
    card.setAttribute("data-testid", "product-card");
    const h = document.createElement("p");
    h.className = "suite-headline";
    h.setAttribute("data-testid", "product-headline");
    h.textContent = formatProductSuite(summary, checks).split("\n")[0] || "Golden-case product suite";
    card.appendChild(h);
    const ingest = document.createElement("p");
    ingest.className = "product-ingest";
    ingest.setAttribute("data-testid", "product-ingest");
    ingest.textContent =
      "Ingested fixture MER-1042 — Helena Ortiz / Northstar Bank / Edge gateway certificate rotation (HTTP 502 in eu-west after rotation).";
    card.appendChild(ingest);
    const verdict = document.createElement("p");
    verdict.className = "product-verdict";
    verdict.setAttribute("data-testid", "product-verdict");
    const failedN = checks.filter((c) => c.status !== "pass").length;
    verdict.textContent =
      failedN === 0
        ? "Verdict: Execution path matched the golden record on RCA, assignment, details, and similar-history IDs."
        : "Verdict: Golden record did not match on every check.";
    card.appendChild(verdict);
    const wrap = document.createElement("div");
    wrap.className = "product-table-wrap";
    const table = document.createElement("table");
    table.className = "product-table";
    table.setAttribute("data-testid", "product-table");
    table.innerHTML = "<thead><tr><th>Check</th><th>Result</th></tr></thead>";
    const tbody = document.createElement("tbody");
    checks.forEach((row) => {
      const tr = document.createElement("tr");
      const name = document.createElement("td");
      name.textContent = row.check;
      const mark = document.createElement("td");
      mark.className = "badge " + (row.status === "pass" ? "pass" : "fail");
      mark.textContent = row.status === "pass" ? "PASS" : "FAIL";
      tr.appendChild(name);
      tr.appendChild(mark);
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    card.appendChild(wrap);
    const details = document.createElement("ul");
    details.className = "product-details";
    details.setAttribute("data-testid", "product-details");
    checks.forEach((row) => {
      const li = document.createElement("li");
      const title = document.createElement("strong");
      title.textContent = row.check + " — " + (row.status === "pass" ? "PASS" : "FAIL");
      li.appendChild(title);
      ["Ingested", "Expected", "Actual"].forEach((label) => {
        const p = document.createElement("div");
        const key = label.toLowerCase();
        const lab = document.createElement("span");
        lab.className = "product-k";
        lab.textContent = label + ": ";
        p.appendChild(lab);
        p.appendChild(document.createTextNode(row[key] || ""));
        li.appendChild(p);
      });
      details.appendChild(li);
    });
    card.appendChild(details);
    const foot = document.createElement("p");
    foot.className = "suite-footnote";
    foot.textContent = SUITE_FOOTNOTE;
    card.appendChild(foot);
    target.appendChild(card);
  }

  root.MdnLabRouter = { route, runSuite, computeAppHealth, renderSuiteCard, renderProductCard };
})(window);

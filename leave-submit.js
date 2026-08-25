/* ==========================================================================
   Live Eats — Leave Management System
   leave-submit.js  ·  DO NOT EDIT. All settings live in leave-config.js.
   ========================================================================== */
(function () {
  "use strict";

  var CFG = window.LEAVE_CONFIG;
  if (!CFG) { console.error("[leave] leave-config.js not loaded"); return; }

  var $ = function (sel) { return document.querySelector(sel); };
  var byId = function (id) { return document.getElementById(id); };

  var form   = $(CFG.selectors.form);
  var button = $(CFG.selectors.submitButton);
  var status = $(CFG.selectors.statusBox);
  if (!form) { console.error("[leave] form not found:", CFG.selectors.form); return; }

  var isLocal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var endpoint = isLocal && CFG.submitEndpointTest
    ? CFG.submitEndpointTest
    : CFG.submitEndpoint;

  /* ---------------------------------------------------------------- helpers */
  function say(kind, text) {
    if (!status) return;
    status.textContent = text;
    status.dataset.state = kind;           // style via [data-state="error"] etc.
    status.hidden = false;
  }

  function val(key) {
    var el = byId(CFG.fields[key]);
    if (!el) return "";
    if (el.type === "checkbox") return el.checked ? "Yes" : "No";
    return (el.value || "").trim();
  }

  function parseDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) return null;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return isNaN(d.getTime()) ? null : d;
  }

  function countDays(start, end) {
    var n = 0;
    var cur = new Date(start.getTime());
    while (cur <= end) {
      var skip = CFG.rules.excludeWeekends &&
                 CFG.rules.weekendDays.indexOf(cur.getDay()) !== -1;
      if (!skip) n++;
      cur.setDate(cur.getDate() + 1);
    }
    return n;
  }

  function totalDays() {
    var s = parseDate(val("startDate"));
    var e = parseDate(val("endDate"));
    if (!s || !e || e < s) return 0;
    if (val("halfDay") === "Yes") return CFG.rules.halfDayValue;
    return countDays(s, e);
  }

  /* ---------------------------------------------------------------- live day count */
  function refreshDayCount() {
    var box = CFG.selectors.totalDaysView && $(CFG.selectors.totalDaysView);
    if (box) box.textContent = totalDays() || "—";
  }
  ["startDate", "endDate", "halfDay"].forEach(function (k) {
    var el = byId(CFG.fields[k]);
    if (el) el.addEventListener("change", refreshDayCount);
  });

  /* ---------------------------------------------------------------- validation */
  function validate() {
    var errs = [];
    var empId = val("empId");

    if (!empId) errs.push("Employee ID is required.");
    else if (!new RegExp(CFG.rules.empIdPattern).test(empId))
      errs.push("Employee ID must look like LE-DHK-1007.");

    var type = val("leaveType");
    if (!type) errs.push("Select a leave type.");
    else if (CFG.leaveTypes.indexOf(type) === -1) errs.push("Unrecognised leave type.");

    var s = parseDate(val("startDate"));
    var e = parseDate(val("endDate"));
    if (!s) errs.push("Start date is required.");
    if (!e) errs.push("End date is required.");
    if (s && e && e < s) errs.push("End date cannot be before the start date.");

    if (s && CFG.rules.minNoticeDays > 0) {
      var today = new Date(); today.setHours(0, 0, 0, 0);
      var min = new Date(today.getTime());
      min.setDate(min.getDate() + CFG.rules.minNoticeDays);
      if (s < min) errs.push("Apply at least " + CFG.rules.minNoticeDays + " day(s) in advance.");
    }

    var days = totalDays();
    if (days > CFG.rules.maxDaysPerApplication)
      errs.push("Maximum " + CFG.rules.maxDaysPerApplication + " days per application.");

    if (!val("reason")) errs.push("A reason is required.");

    if (CFG.turnstile.enabled && !turnstileToken())
      errs.push("Please complete the verification check.");

    return errs;
  }

  function turnstileToken() {
    var el = document.querySelector('[name="cf-turnstile-response"]');
    return el ? el.value : "";
  }

  /* ---------------------------------------------------------------- submit */
  function buildPayload() {
    return {
      empId:              val("empId"),
      leaveType:          val("leaveType"),
      startDate:          val("startDate"),
      endDate:            val("endDate"),
      totalDays:          totalDays(),
      halfDay:            val("halfDay") || "No",
      reason:             val("reason"),
      handoverTo:         val("handoverTo"),
      contactDuringLeave: val("contactDuringLeave"),
      submittedAt:        new Date().toISOString(),
      clientTimezone:     Intl.DateTimeFormat().resolvedOptions().timeZone,
      turnstileToken:     turnstileToken(),
    };
  }

  function setBusy(busy) {
    if (!button) return;
    button.disabled = busy;
    if (busy) {
      button.dataset.label = button.textContent;
      button.textContent = "Submitting…";
    } else if (button.dataset.label) {
      button.textContent = button.dataset.label;
    }
  }

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();

    var errs = validate();
    if (errs.length) { say("error", errs[0]); return; }

    setBusy(true);
    say("info", CFG.messages.submitting);

    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, CFG.requestTimeoutMs);

    fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildPayload()),
      signal: ctrl.signal,
    })
      .then(function (res) {
        clearTimeout(timer);
        return res.json().catch(function () { return {}; }).then(function (body) {
          return { ok: res.ok, status: res.status, body: body };
        });
      })
      .then(function (r) {
        if (r.ok && r.body.status === "ok") {
          say("success", CFG.messages.success +
              (r.body.applicationId ? " Reference: " + r.body.applicationId : ""));
          form.reset();
          refreshDayCount();
          if (window.turnstile) window.turnstile.reset();
          return;
        }
        var code = r.body.error || "";
        if (code === "UNKNOWN_EMPLOYEE") say("error", CFG.messages.unknownEmp);
        else if (code === "DUPLICATE")   say("error", CFG.messages.duplicate);
        else say("error", r.body.message || CFG.messages.generic);
      })
      .catch(function (err) {
        clearTimeout(timer);
        say("error", err.name === "AbortError" ? CFG.messages.timeout : CFG.messages.network);
      })
      .finally(function () { setBusy(false); });
  });

  /* ---------------------------------------------------------------- boot */
  var sel = byId(CFG.fields.leaveType);
  if (sel && sel.tagName === "SELECT" && sel.options.length <= 1) {
    CFG.leaveTypes.forEach(function (t) {
      var o = document.createElement("option");
      o.value = t; o.textContent = t;
      sel.appendChild(o);
    });
  }
  refreshDayCount();
})();

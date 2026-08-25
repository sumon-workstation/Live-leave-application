/* ==========================================================================
   Live Eats — Leave Management System
   leave-config.js  ·  THE ONLY FILE AN ADMIN NEEDS TO EDIT
   --------------------------------------------------------------------------
   Load this BEFORE leave-submit.js:
     <script src="leave-config.js"></script>
     <script src="leave-submit.js" defer></script>
   ========================================================================== */

window.LEAVE_CONFIG = {

  /* ---------------------------------------------------------------- 1. ENDPOINT */
  // Production webhook URL from n8n (or the Power Automate HTTP POST URL).
  submitEndpoint: "https://n8n.livecorps.com/webhook/leave-submit",

  // Test URL used when the page is opened on localhost / 127.0.0.1.
  submitEndpointTest: "https://n8n.livecorps.com/webhook-test/leave-submit",

  requestTimeoutMs: 20000,

  /* ---------------------------------------------------------------- 2. APPROVAL */
  approval: {
    // Fallback approver when an employee has no Manager Email in the master sheet.
    defaultManagerEmail: "nachim@livecorps.com",

    // Address the applicant sees as sender. Must be a mailbox n8n can send as.
    notifyFromEmail: "hr@livecorps.com",

    // "No"  -> manager decision is final
    // "Yes" -> a GM decision is also required
    gmApprovalRequired: "No",
    gmEmail: "",

    // Hours an approve/reject link stays valid.
    linkValidityHours: 168,
  },

  /* ---------------------------------------------------------------- 3. FORM FIELDS */
  // Map each payload key to the id="" of the matching input on your page.
  // Change ONLY the right-hand side to match your HTML.
  fields: {
    empId:              "empId",
    leaveType:          "leaveType",
    startDate:          "startDate",
    endDate:            "endDate",
    halfDay:            "halfDay",
    reason:             "reason",
    handoverTo:         "handoverTo",
    contactDuringLeave: "contactDuringLeave",
  },

  selectors: {
    form:          "#leaveForm",
    submitButton:  "#submitBtn",
    statusBox:     "#formStatus",
    totalDaysView: "#totalDays",   // optional: shows the computed day count
  },

  /* ---------------------------------------------------------------- 4. LEAVE TYPES */
  // Must match the Employees sheet entitlement columns and the paper form exactly.
  leaveTypes: [
    "Annual Leave",
    "Sick Leave",
    "Discretionary / Casual Leave",
    "Maternity / Paternity Leave",
    "Medical Leave",
    "Leave Without Pay",
    "Other",
  ],

  /* ---------------------------------------------------------------- 5. RULES */
  rules: {
    // Calendar days between start and end are counted. Set to true to skip weekends.
    excludeWeekends: false,
    weekendDays: [5, 6],        // 0=Sun … 6=Sat. Bangladesh default: Fri + Sat.

    halfDayValue: 0.5,
    minNoticeDays: 0,           // 0 = same-day applications allowed
    maxDaysPerApplication: 30,
    empIdPattern: "^LE-[A-Z]{3}-\\d{4}$",
  },

  /* ---------------------------------------------------------------- 6. ANTI-ABUSE */
  // The endpoint is publicly reachable from a static page. Turnstile is what keeps
  // it from being scripted. Get a site key at dash.cloudflare.com -> Turnstile.
  turnstile: {
    enabled: true,
    siteKey: "0x0000000000000000000000",
    widgetSelector: "#turnstileWidget",
  },

  /* ---------------------------------------------------------------- 7. MESSAGES */
  messages: {
    submitting: "Submitting your application…",
    success:    "Application submitted. Your manager has been notified by email.",
    network:    "Could not reach the server. Check your connection and try again.",
    timeout:    "The server took too long to respond. Your application was not submitted.",
    unknownEmp: "That Employee ID was not found in the master list. Contact IT.",
    duplicate:  "You already have a pending application covering these dates.",
    generic:    "Something went wrong. Please contact IT with the time of this attempt.",
  },
};

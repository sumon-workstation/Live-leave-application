# Live Eats — Leave Management System · Setup

Six steps. Roughly 40 minutes end to end.

---

## 1 · Prepare the workbook

1. Open `Live-Leave-System-Data.xlsx`.
2. Replace rows 4–6 of **Employees** with the real staff list. Manager Email decides who receives each approval mail — set it to `nachim@livecorps.com` unless a person reports elsewhere.
3. Review every yellow cell on **Policy**. Every value there is a placeholder inserted so the model calculates; none of it came from Live Eats HR.
4. Delete the two sample rows in **LeaveApplications** and **Decisions** before go-live (keep the header rows and the table).
5. Upload it to the same OneDrive folder as your current *Live - Leave data* file.

The workbook already contains three named Excel tables — `tblEmployees`, `tblApplications`, `tblDecisions`. Do not rename them; the automation addresses them by name.

## 2 · Get the Graph item ID

In Graph Explorer (`developer.microsoft.com/graph/graph-explorer`), signed in as `sumon@livecorps.com`:

```
GET https://graph.microsoft.com/v1.0/me/drive/root:/Live-Leave-System-Data.xlsx
```

Copy the `id` value. It looks like `01ABCDEF...`.

## 3 · Generate the signing secret

```bash
openssl rand -hex 32
```

In n8n → Settings → Variables, add `LEAVE_SIGNING_SECRET` with that value. This is what stops someone forging an approval link.

## 4 · Import the workflows

1. n8n → Import from File → `n8n-1-leave-submit.json`, then `n8n-2-leave-decision.json`.
2. In **each** workflow, open the first Code node (`Config + Validate` / `Verify Signed Link`) and set `driveItemId` and `publicBaseUrl`. Both nodes must carry the same `driveItemId`.
3. Attach credentials: a **Microsoft Excel** OAuth2 credential on the four HTTP Request nodes, and a **Microsoft Outlook** OAuth2 credential on the two mail nodes.
4. Activate both workflows and copy the production webhook URLs.

## 5 · Wire up the front end

Drop `leave-config.js` and `leave-submit.js` into the repo root of `Live-leave-application`, then add to your form page, just before `</body>`:

```html
<script src="leave-config.js"></script>
<script src="leave-submit.js" defer></script>
```

Open `leave-config.js` and set:

- `submitEndpoint` — the production URL from step 4
- `turnstile.siteKey` — from Cloudflare Turnstile
- `fields` — only if your input `id` attributes differ from the defaults

Your form needs `id` attributes matching the `fields` block, a status element, and (for Turnstile) the widget div:

```html
<div id="turnstileWidget" class="cf-turnstile" data-sitekey="YOUR_KEY"></div>
<p id="formStatus" hidden></p>
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
```

## 6 · Test

1. Submit an application with your own Employee ID. A row should appear in `tblApplications` within seconds.
2. Check `nachim@livecorps.com` for the approval mail; click **Approve**.
3. A row appears in `tblDecisions`, and `ApplicationsView` column N flips to Approved.
4. `LeaveBalances` and `PayrollAdjustment` update on the next recalculation.

---

## How it holds together

```
GitHub Pages form
   │  POST JSON
   ▼
n8n /leave-submit ──► validate ──► lookup employee ──► append tblApplications
                                        │
                                        └──► email approver (HMAC-signed links)
                                                    │  click
                                                    ▼
                                   n8n /leave-decision ──► verify signature
                                                       ──► append tblDecisions
                                                       ──► notify applicant
```

Both tables are **append-only**. Nothing is ever updated in place, so a failed API call can never corrupt an existing row, and a duplicate click is caught by the guard node rather than overwriting a decision.

`ApplicationsView` joins the two raw tables to Employees and produces the resolved status. Everything downstream — balances, late deductions, payroll margin — reads from that view.

## Things to decide before go-live

- **Policy values.** Grace period, free lates, lates-per-deducted-day, and the per-day divisor are all placeholders. HR and Finance need to confirm each.
- **Late data source.** `Attendance_Late` currently expects a manual import. If there is a biometric or access-control device, that export is the natural feed.
- **Endpoint exposure.** The webhook is publicly reachable because the form is a static page — no secret can be hidden in browser JavaScript. Turnstile plus the Employee ID check against the master list is the practical defence. If you need more, put the form behind Entra ID authentication instead of GitHub Pages.
- **Approval links in email.** Anyone with the link can act on it. They are signed and expire, but they are not tied to the recipient's identity. If that matters, switch step 4 to Power Automate's native Approvals connector, which authenticates the approver in Outlook or Teams.

## Power Automate alternative

If you would rather not run this on n8n: the same design maps onto Power Automate with an **HTTP request trigger** (Premium connector — check your licence), **Excel Online (Business) → Add a row into a table**, and **Start and wait for an approval**. That version removes the HMAC link handling entirely, since Approvals authenticates the approver directly. Tell me if you want it built that way and I will produce the flow definition.

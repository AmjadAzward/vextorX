# Deployment boundaries

Default local mode uses a single trusted workspace. Anyone with its key can read, change or delete all data. Default development access is unauthenticated. Bind to loopback until a TLS gateway, API key, explicit allowed origins, body limits, backups and network access controls are in place. Protect Swagger and OpenAPI through the gateway too. Rotate keys by restarting with an updated environment. The UI holds the supplied key in session storage for one tab.

Use trusted models only. PDF and DOCX extraction uses short-lived child processes with a CPU limit, timeout and Linux address space limit. This is not a sandbox. Isolate untrusted file processing at the OS level before accepting public uploads. Store SQLite and model caches on access-controlled volumes. Disable access logs upstream if query strings can contain sensitive values. Do not place secrets in query strings.

The POST quota is shared within one process. The request timeout can end the HTTP response while synchronous work finishes. Use an external gateway and worker isolation for hard per-user quotas and cancellation. Hosted demo mode uses WORKSPACE_DIR and one database per randomly generated key. The key is stored locally in the browser and sent only to the configured service over HTTPS. This is a capability-based demo, with no account recovery, per-user billing, guaranteed retention or independent security review. Shared quotas can affect availability. Use only non-sensitive sample content. The separate /demo page keeps user text in the browser.

Report defects privately to the repository owner with affected versions and a minimal reproduction. Omit credentials and customer data.

# Recruitment Intelligence rollout
## Live search
The `/api/recruitment-research` route provides transient UK hiring and corporate contact search results. It requires an authenticated owner or manager and uses the existing workspace profile lookup. No search results are stored by this route, and no contact data is inferred.
- Obtain a provider agreement that explicitly permits the intended commercial recruitment research use. Brave standard terms restrict storage and certain outreach uses; see https://api-dashboard.search.brave.com/terms-of-service. Do not enable the integration without review and any necessary written permission.
- Configure `BRAVE_SEARCH_API_KEY` as a server-only secret, and set `VORLEN_RESEARCH_PROVIDER_APPROVED=true` only after verifying contractual rights. Never use a VITE_ prefix for the key.
- Existing Supabase URL and anon key are required for authentication.
- Results are unverified leads; no automatic import or messaging. Record independently checked first-party evidence only when permitted by the source and applicable agreement.
- In-memory per-user throttling is best effort; configure provider-side spending limits and a shared production rate limiter before expanding usage.
## Acceptance checks
1. Unauthenticated and non-management users cannot search.
2. Unconfigured provider returns a clear disabled state.
3. With approved credentials, search returns source links; malformed results are rejected and results clear on query changes.
4. Search creates no CRM records or outreach.
5. Reviewed vacancy import remains a separate authenticated action.
6. Run targeted tests and full CI; complete authenticated staging smoke test.
## Outstanding
Provider onboarding, distributed throttling, licensed data enrichment, CRM contact verification, automated scheduling, candidate matching extensions, campaign approvals and MPC.

## AI outreach drafts
- Configure a server-only OpenAI API key and a compatible chat-completions model using AI_API_KEY/AI_MODEL (or OPENAI_API_KEY/OPENAI_MODEL). This adapter uses the fixed OpenAI API endpoint; do not reuse a key issued by another provider.
- Set VORLEN_AI_OUTREACH_APPROVED=true only after confirming the provider configuration and workspace AI governance. The endpoint checks the existing ai_governance_ready RPC on every generation.
- Only company name, vacancy title, location and selected writing style are included in model input. No contact details, notes, CVs or message history are passed to it.
- AI text is untrusted until a manager reviews its claims. Mandatory signature and opt-out footer are attached locally. The API never sends messages, updates recipients or stores the draft. Use existing client email preview and compliance checks separately.
- In-memory throttling is best effort; use shared rate limits and provider spend caps before production activation.

## Draft campaign planning
Management can select up to 25 companies with verified vacancy evidence and preview three draft emails and review dates (initial, +3 and +7 UK weekdays; bank holidays are not accounted for). Saving rechecks company membership, vacancy ownership, freshness and exclusions on the server, then writes a batch of client notes under a shared reference. Notes are not active enrolments and contain no approved recipients or delivery instructions. The manual stop checklist is a local aid, not automatic mailbox/reply detection. Before any sending automation, implement durable campaign state, exact recipient verification and suppression checks, mailbox linkage, idempotent dispatch and stop-on-reply, and obtain approval for each sending policy. No outbound job or cron has been added.

## Campaign tracking and reply checks
An owner/manager can link an actual single-recipient outbound email from a client-linked staff inbox thread to a researched vacancy. Links and permanent stop events are recorded as append-only client contact notes. The check uses existing synced mailbox metadata, same-thread replies, exact In-Reply-To matches, recipient identity, suppression records, contact opt-outs and delivery status. It holds on stale/unavailable mailbox sync or vacancy evidence and recalculates weekday review dates from the actual initial send date. Any linked inbound message is treated conservatively as a stop requiring manual review, including automated responses. The endpoint never sends or schedules mail. It is invoked manually, not by a background worker. Cross-thread References-only messages may not be found by the bounded queries; inspect the inbox manually. Concurrent duplicate links/stops can occur in the append-only notes; before introducing dispatch, replace with a dedicated transactional state model and unique event keys, complete mailbox correlation and sync reliability checks, and recheck exact recipient permissions before each send. No existing candidate nurture or partner outreach sequence is activated by this module.

## Most Placeable Candidate research
The management-only MPC endpoint reads candidate, company and vacancy records using the signed-in user's RLS and explicit company filters. Eligibility requires qualified stage, stored CV, existing candidate permission and work-seeker terms evidence, opted-in marketing preference, and no recorded erasure, opt-out or overdue retention review. This deliberately conservative preference gate is not evidence of permission to introduce a candidate to a specific employer. The manager must independently record that permission, confirm suitability and current availability, and assess privacy risk. Occupation overlap across eight explicit groups is a research heuristic, not an AI hiring decision; negated or historical mentions and unsupported occupations require human interpretation. Searches are capped and partial results are disclosed. Drafts never include candidate identity, CV contents, contact details or candidate IDs. Nothing is sent or enrolled; the review attestations are not persisted by this endpoint. Revalidate permissions and employer compliance in the existing workflows before use. No database schema changes or external model/provider are required by MPC.

## External talent sourcing
The management-only sourcing workspace checks the existing candidate-processing governance RPC, uses tenant-scoped RLS, and shows the existing candidate-source integration status records without claiming provider connectivity. It prepares manual channel-specific invitations and tagged canonical Vorlen application links only for currently published authorised vacancies. Internal sourcing-only vacancies cannot generate public invitations. No scraping, provider candidate lookup, automatic distribution, candidate import or outbound messaging occurs. Provider-specific licensed access and adapters are still needed for external database searches. Applications remain in the existing candidate intake workflow. Channel tags are supplied but their end-to-end attribution needs staging validation. The MPC endpoint now enforces the same existing candidate-processing gate.

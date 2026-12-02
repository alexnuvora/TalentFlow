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

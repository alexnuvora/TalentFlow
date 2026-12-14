// Permanent recruitment answers and existing crawl guidance, shared by the page and static SEO build.
export const permanentFaqs=[
  [
    "What is permanent recruitment?",
    "Work-finding focused on hiring candidates into ongoing employee roles — not supplying temporary workers."
  ],
  [
    "What stages does Vorlen cover?",
    "Brief, sourcing, assessment, introductions, interview coordination and placement support."
  ],
  [
    "Does Vorlen work across the UK?",
    "Yes, from our Manchester base."
  ],
  [
    "How are candidates assessed?",
    "A recruiter reviews job-related evidence against the agreed vacancy brief, explains the reasons for an introduction and identifies points to explore at interview. The employer retains the final hiring decision."
  ],
  [
    "What does the fee include?",
    "Our standard permanent placement fee is 15% of the agreed first-year salary, subject to written terms. The service covers briefing, sourcing, assessment, introductions and interview coordination through to offer. Payment timing and applicable terms are agreed before sourcing begins."
  ]
];
export const permanentGuidance=[
    "A permanent search starts with a vacancy briefing. If you need a specialist recruiter or permanent recruiter, choose someone who can explain the search strategy and the evidence needed for your role. Vorlen asks about the reason for the hire, the outcomes expected, essential experience, qualifications where relevant, salary, location, working pattern, reporting line and interview process. The brief is confirmed before sourcing begins.",
    "Your recruitment consultant then agrees the talent acquisition approach and commercial terms in writing. The sourcing plan may combine relevant applications, direct research and professional networks. The aim of talent sourcing is to reach people whose experience matches the agreed requirements, not to maximise the number of CVs sent.",
    "Candidates are reviewed against job-related criteria. The recruiter checks the evidence available, clarifies material gaps where possible and explains why an introduction is being recommended. The employer receives context to support its own interview and selection decision.",
    "Vorlen can coordinate interview arrangements, feedback and communication through the process. Timelines depend on the role, candidate availability, employer response times and the market; no fixed hiring date is promised before those factors are understood.",
    "Fees, payment timing, rebate or replacement provisions and any exclusivity are set out in the agreed terms before work starts. Employers should have a written record of the terms that apply to their vacancy."
];
export const permanentTitle='Permanent Recruitment Agency UK | Vorlen';
export const permanentDescription='Permanent recruitment, brief to placement: sourcing, screening, introductions with reasoning, and interview coordination through to offer.';
export function permanentSchema(base='https://www.vorlen.co.uk'){
 const url=base+'/services/permanent-recruitment';
 return [
 {'@context':'https://schema.org','@type':'Service','@id':url+'#service',name:'Permanent recruitment',serviceType:'Permanent recruitment',provider:{'@id':base+'/#organization'},areaServed:{'@type':'AdministrativeArea',name:'United Kingdom'},url,description:permanentDescription},
 {'@context':'https://schema.org','@type':'FAQPage',mainEntity:permanentFaqs.map(([q,a])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))},
 {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Vorlen',item:base+'/'},{'@type':'ListItem',position:2,name:'Permanent recruitment',item:url}]}
 ];
}

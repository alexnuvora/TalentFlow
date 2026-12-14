// Shared source for the rendered employer answers and static SEO.
export const employerFaqs=[
  [
    "What kind of recruitment does Vorlen provide?",
    "Vorlen is a permanent recruitment consultancy for UK employers. We help you define the vacancy, find suitable candidates and assess their experience. We do not supply temporary staff or sell recruitment software."
  ],
  [
    "How do you assess candidates?",
    "A recruiter reviews relevant experience and evidence against the agreed vacancy brief, discusses the role with candidates and explains the reasons for an introduction, including any gaps to explore at interview."
  ],
  [
    "How much does permanent recruitment cost?",
    "Our standard permanent placement fee is 15% of the agreed first-year salary, subject to written terms. For example, a £40,000 agreed first-year salary gives a £6,000 standard placement fee before any applicable VAT. We agree the fee, payment trigger and applicable terms before sourcing begins."
  ],
  [
    "Does Vorlen send CVs without reviewing candidates?",
    "No. A person reads the evidence and candidate details go out with the recruiter's reasoning and the candidate's authority."
  ],
  [
    "Can we talk before formally engaging?",
    "Yes. Speak to a recruitment consultant about your vacancy before committing. The first conversation costs nothing: tell us the role and we'll explain whether we can help and what it would cost."
  ],
  [
    "Do we need to visit an office to instruct Vorlen?",
    "No. Employers can discuss a vacancy and agree the recruitment brief and written terms by phone or online. We recruit across the UK; the registered office is not a walk-in recruitment location."
  ],
  [
    "Who makes the final hiring decision?",
    "The employer retains control of the hiring decision and employment checks. Vorlen can coordinate interviews, feedback and offers against the agreed vacancy brief."
  ]
];
export const employerGuidance=[
    "When you contact an external recruitment consultant, explain why the vacancy exists, what the work involves and the salary you have approved. Include the workplace and employment type. We can then discuss whether an agency search makes sense for the role.",
    "We ask which skills the employee needs on their first day and which they can learn on the job. For a regulated or technical role, clarify the required qualifications or licences. Agree what the person must be able to do independently and what training is available.",
    "Before work starts, the employer receives written commercial terms. These should explain the fee, VAT treatment, payment timing and any rebate, replacement or exclusivity conditions that apply. The search begins once the terms and vacancy brief are agreed.",
    "Candidate introductions are reviewed by a recruiter and include context about the match. Employers should expect a clear explanation of the evidence and any areas to test at interview, not an unsupported guarantee that a candidate is right for the job.",
    "Vorlen can coordinate interviews and feedback, but the employer retains control of the hiring decision and employment checks. A responsive process depends on timely feedback and an agreed point of contact."
];
export function employerSchema(base='https://www.vorlen.co.uk'){return [
 {'@context':'https://schema.org','@type':'Service','@id':base+'/employers#service',name:'Permanent recruitment for employers',serviceType:'Permanent recruitment for employers',provider:{'@id':base+'/#organization'},areaServed:{'@type':'AdministrativeArea',name:'United Kingdom'},url:base+'/employers',description:'Permanent recruitment for UK employers: brief-led sourcing, human-reviewed introductions and interview coordination through to offer.'},
 {'@context':'https://schema.org','@type':'FAQPage',mainEntity:employerFaqs.map(([q,a])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))},
 {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Vorlen',item:base+'/'},{'@type':'ListItem',position:2,name:'For employers',item:base+'/employers'}]}
];}

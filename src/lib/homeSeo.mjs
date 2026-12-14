// One source of truth for visible homepage answers and the crawler schema.
export const homeMeta={
  title:'Vorlen | UK Permanent Recruitment Agency for Employers',
  description:'UK permanent recruitment for employers. Vorlen sources and screens candidates against your brief, with fees agreed in writing before the search begins.',
  orgDescription:'UK permanent recruitment agency. Brief-led searches, human-reviewed introductions, written fee terms.',
  legalName:'VORLEN LTD'
};
export const homeFaqs=[
  ['What does Vorlen do?','We help UK businesses recruit permanent staff. Speak to a recruitment consultant about your vacancy, and we will discuss the search, review suitable candidates and help arrange interviews.'],
  ['How does Vorlen assess candidates?','A recruiter looks at each person’s relevant experience and suitability for the role before recommending them to an employer.'],
  ['Where does Vorlen recruit?','Vorlen supports permanent recruitment for employers across the United Kingdom.'],
  ['Can candidates apply directly?','Yes. Candidates can browse published opportunities through Vorlen Careers and apply securely online.'],
  ['Does Vorlen work with recruitment partners?','Yes. Vorlen operates a selective partner network subject to formal terms, onboarding and approval.'],
  ['What happens after I enquire?','We will read through the details, get in touch to understand what you need and explain how we could help.']
];
homeFaqs.push(
  ['How much does permanent recruitment cost?','Our standard fee is 15% of the agreed first-year salary, subject to written terms. For example, a £40,000 agreed first-year salary gives a £6,000 standard placement fee before any applicable VAT. We agree the fee and payment terms with you before starting.'],
  ['Can I discuss a vacancy online or by phone?','Yes. Vorlen works with employers by phone and online across the UK. Contact us with the job title, workplace location, salary range and essential experience to discuss your vacancy.'],
  ['Who makes the final hiring decision?','A recruiter reviews each introduction against the agreed vacancy brief. Candidate details are shared only with an appropriate basis and permission. The employer retains the final hiring decision.']
);
export const homeEmployerDetails=[
    "Vorlen is a UK permanent recruitment agency for employers who need help filling a defined vacancy. As a recruitment consultancy, we tailor our hiring solutions to the requirements of the job, not a generic database search, and agree the commercial terms before sourcing begins.",
    "The process starts with a conversation about the role, workplace, salary, working pattern, essential experience and the outcomes expected from the new hire. We help separate requirements that are genuinely necessary from preferences that can unnecessarily narrow the search.",
    "Once the brief and terms are agreed, the recruiter researches the market, reviews relevant applications and speaks with suitable candidates. An introduction should explain the person's relevant experience, the evidence reviewed and any questions the employer should explore at interview.",
    "Vorlen supports permanent recruitment across the UK, with a Manchester base and searches shaped around the actual workplace and commute. We can discuss engineering, technology, finance, sales, administration and other permanent vacancies where the requirements can be clearly defined.",
    "Employers retain the final hiring decision. Candidate information is handled through the recruitment process and shared with clients only where there is an appropriate basis and candidate authority.",
    "If you are considering an external recruiter, start with one vacancy. Tell us the job title, location, salary range and the experience that matters most. We will discuss whether Vorlen can help and confirm any fee and terms in writing before work starts."
];
export const homeResourceLinks=[
  ['/guides/indeed-linkedin-recruitment-alternatives','Indeed and LinkedIn recruitment alternatives'],
  ['/guides/hiring-your-first-employee','Hiring your first employee in the UK'],
  ['/guides/find-employees-for-your-business','How to find employees and hire staff'],
  ['/guides/hiring-for-business-growth','Hiring for business growth and expansion'],
  ['/sectors/heating-engineer-recruitment','Gas and heat pump engineer recruitment'],
  ["/sectors/transport-logistics-recruitment-cheshire","Transport and logistics recruitment in Cheshire"],
  ["/guides/how-to-hire-hgv-drivers","How to hire HGV drivers"],
  ["/tools/recruitment-brief-template","Recruitment brief template"],
  ["/sectors/telesales-recruitment","Telesales recruitment"],
  ["/sectors/childrens-residential-care-recruitment","Children's residential care recruitment"],
  ["/tools/recruitment-fee-calculator","Recruitment fee calculator"],
  ["/sectors/electrical-design-engineer-recruitment","Electrical design engineer recruitment"],
  ["/sectors/hgv-driver-recruitment","HGV driver recruitment"],
  ['/about','About Vorlen'],
  ['/services/permanent-recruitment','Permanent recruitment'],
  ['/services/candidate-sourcing','Candidate sourcing'],
  ['/services/recruitment-for-smes','Recruitment for SMEs'],
  ['/employers','Recruitment for employers'],
  ['/guides/choosing-a-recruitment-agency','Choosing a recruitment agency'],
  ['/guides/employer-recruitment-questions','Recruitment fees and employer FAQs'],
  ['/sectors/engineering','Engineering recruitment'],
  ['/sectors/office-support','Office support recruitment'],
  ['/sectors/industrial','Industrial recruitment'],
  ['/sectors/technology','Technology recruitment'],
  ['/sectors/finance-accounting','Finance and accounting recruitment'],
  ['/sectors/sales-business-development','Sales recruitment'],
  ['/locations/manchester','Recruitment in Manchester'],
  ['/locations/greater-manchester','Recruitment across Greater Manchester'],
  ['/our-approach','Candidate assessment methodology'],
  ['/candidates','For candidates'],
  ['/careers','Current careers and vacancies'],
  ['/partners','Recruitment partners'],
  ['/contact','Contact Vorlen']
];
export function homeSchema(base='https://www.vorlen.co.uk'){
  return [
    {'@context':'https://schema.org','@type':['Organization','EmploymentAgency'],'@id':base+'/#organization',name:'Vorlen',alternateName:'Vorlen',legalName:homeMeta.legalName,url:base+'/',logo:base+'/vorlen-logo.svg',email:'contact@vorlen.co.uk',areaServed:{'@type':'Country',name:'United Kingdom'},identifier:{'@type':'PropertyValue',propertyID:'UK Company Number',value:'17387520'},address:{'@type':'PostalAddress',streetAddress:'Piccadilly Business Centre, Unit C Aldow Enterprise Park, Blackett Street',addressLocality:'Manchester',postalCode:'M12 6AE',addressCountry:'GB'},sameAs:['https://www.linkedin.com/company/vorlen/','https://find-and-update.company-information.service.gov.uk/company/17387520'],description:homeMeta.orgDescription,knowsAbout:['Permanent recruitment','Candidate sourcing','Candidate screening','Employer recruitment','Recruitment partnerships'],contactPoint:[{'@type':'ContactPoint',contactType:'customer service',email:'contact@vorlen.co.uk',areaServed:'GB',availableLanguage:'English'}]},
    {'@context':'https://schema.org','@type':'WebSite','@id':base+'/#website',name:'Vorlen',url:base+'/',publisher:{'@id':base+'/#organization'},inLanguage:'en-GB',description:'Vorlen permanent recruitment for UK employers, candidates and recruitment partners.'},
    {'@context':'https://schema.org','@type':'Service','@id':base+'/#permanent-recruitment',name:'Permanent recruitment services',provider:{'@id':base+'/#organization'},areaServed:{'@type':'Country',name:'United Kingdom'},serviceType:'Permanent recruitment',description:'Employer-led permanent recruitment covering vacancy briefing, candidate sourcing, assessment, introduction, interview coordination and placement support.'},
    {'@context':'https://schema.org','@type':'FAQPage',mainEntity:homeFaqs.map(([q,a])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))}
  ];
}

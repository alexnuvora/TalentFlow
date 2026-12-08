export const additionalSectors = {
  "/sectors/office-support": {
    "metaTitle": "Office Support Recruitment Agency Manchester & UK | Vorlen",
    "metaDescription": "Permanent office support recruitment for UK employers: administrators, receptionists, executive assistants, customer service and office managers.",
    "eyebrow": "OFFICE SUPPORT RECRUITMENT",
    "title": "Recruit office support staff",
    "accent": "who keep your business running.",
    "intro": "Vorlen helps UK employers recruit permanent administrators, receptionists, executive assistants, customer service staff and office managers.",
    "audience": "For employers hiring permanent administrative, business support or customer-facing staff, from a first office hire to an established team.",
    "points": [
      [
        "Define the responsibilities",
        "Agree which tasks the person will own, the reporting line, workload and priorities."
      ],
      [
        "Identify essential skills",
        "Specify the systems, written communication, diary management or customer contact that the role actually requires."
      ],
      [
        "Review relevant experience",
        "Assess examples of organising work, handling enquiries and managing competing deadlines against the agreed brief."
      ],
      [
        "Coordinate interviews",
        "Arrange interviews and clarify availability, notice periods and working arrangements before a decision."
      ]
    ],
    "sections": [
      {
        "title": "Office and business support roles",
        "copy": "We can discuss searches for administrative assistants, receptionists, personal assistants, executive assistants, office managers and business support coordinators. A customer service role may require different experience from an executive assistant supporting senior management, so the search should reflect the day-to-day responsibilities."
      },
      {
        "title": "What to include in an office support vacancy brief",
        "copy": "Set out the salary range, workplace, hours, hybrid arrangements, software and level of responsibility. Explain whether the role involves confidential records, finance administration, customer enquiries or supporting multiple managers. Identify which systems can be learned after joining."
      },
      {
        "title": "Permanent office support across Manchester and the UK",
        "copy": "For Manchester and Greater Manchester employers, the location of the office and realistic travel options matter. For UK-wide searches, confirm whether attendance or remote working is required. We agree the recruitment fee and written terms before sourcing begins."
      }
    ],
    "faq": [
      [
        "What office support roles can Vorlen help recruit?",
        "We can discuss permanent administration, reception, personal and executive assistant, customer service, office management and business support vacancies."
      ],
      [
        "Can you recruit office support staff in Manchester?",
        "Yes. We can discuss permanent vacancies in Manchester, Greater Manchester and elsewhere in the UK, taking account of the workplace and travel requirements."
      ],
      [
        "What does permanent office support recruitment cost?",
        "Vorlen's standard permanent placement fee is 15% of the agreed first-year salary, subject to written terms. Any bespoke fee is agreed before the search starts."
      ],
      [
        "Do you supply temporary reception or administration cover?",
        "No. This service focuses on permanent recruitment rather than temporary staffing or short-term cover."
      ]
    ],
    "ctaTitle": "Hiring someone to support your office?",
    "ctaCopy": "Tell us the responsibilities, location, salary and systems the new hire will use.",
    "ctaLabel": "Discuss your office support vacancy",
    "ctaTo": "/contact?reason=employer",
    "serviceType": "Permanent office support recruitment",
    "area": "United Kingdom",
    "image": "/images/home-reference/office.webp",
    "related": [
      [
        "/services/permanent-recruitment",
        "Permanent recruitment"
      ],
      [
        "/locations/manchester",
        "Manchester recruitment"
      ],
      [
        "/tools/recruitment-brief-template",
        "Prepare a vacancy brief"
      ],
      [
        "/careers?q=office#opportunities",
        "Browse office support jobs"
      ]
    ]
  },
  "/sectors/industrial": {
    "metaTitle": "Industrial & Manufacturing Recruitment Agency UK | Vorlen",
    "metaDescription": "Permanent industrial recruitment for UK employers: warehouse, production, assembly and manufacturing staff, including supervisory roles.",
    "eyebrow": "INDUSTRIAL RECRUITMENT",
    "title": "Find permanent industrial staff",
    "accent": "for your operation.",
    "intro": "Vorlen supports UK employers looking to recruit permanent warehouse, production, assembly and manufacturing staff, including supervisors.",
    "audience": "For warehouse, manufacturing and industrial employers with permanent operational vacancies and clearly defined working conditions.",
    "points": [
      [
        "Understand the site",
        "Establish the workplace, shift pattern, equipment, working environment and travel arrangements."
      ],
      [
        "Set the role requirements",
        "Separate essential operating experience, licences and qualifications from skills that can be taught."
      ],
      [
        "Review relevant evidence",
        "Consider job-related experience, availability and suitability against the vacancy brief before introduction."
      ],
      [
        "Plan a practical interview",
        "Coordinate interview stages, any appropriate practical assessment and a realistic start date."
      ]
    ],
    "sections": [
      {
        "title": "Industrial roles we can discuss",
        "copy": "Examples include warehouse operatives, production operatives, assembly staff, manufacturing personnel, team leaders and warehouse supervisors. Each vacancy needs its own brief: packing orders, operating production machinery and supervising a shift require different responsibilities and experience."
      },
      {
        "title": "Shift patterns, qualifications and site safety",
        "copy": "Specify shift times, overtime arrangements, pay, transport access, manual handling requirements and equipment. Where forklift training or other qualifications are essential, confirm the type required and who verifies it. Employers remain responsible for workplace risk assessments, site induction and appropriate training."
      },
      {
        "title": "Permanent recruitment, not temporary labour supply",
        "copy": "We focus on defined permanent vacancies in Greater Manchester, the North West and across the UK. We do not provide temporary shift cover, agency labour or guaranteed staffing volumes. The search approach and fee are agreed in writing before sourcing."
      }
    ],
    "faq": [
      [
        "Which industrial roles can Vorlen help recruit?",
        "We can discuss permanent warehouse, production, manufacturing and assembly vacancies, including team leader and supervisory roles."
      ],
      [
        "Do you supply temporary industrial workers?",
        "No. Vorlen focuses on permanent recruitment, not temporary labour supply or short-notice shift cover."
      ],
      [
        "What information is needed for an industrial vacancy?",
        "Provide the workplace, duties, salary, shift pattern, equipment, essential experience, required qualifications and relevant safety requirements."
      ],
      [
        "How much does permanent industrial recruitment cost?",
        "Our standard fee is 15% of the agreed first-year salary, subject to written terms. Any alternative fee is agreed in advance."
      ]
    ],
    "ctaTitle": "Have a permanent industrial vacancy?",
    "ctaCopy": "Tell us about your site, shift pattern, pay and the experience the role requires.",
    "ctaLabel": "Discuss your industrial vacancy",
    "ctaTo": "/contact?reason=employer",
    "serviceType": "Permanent industrial recruitment",
    "area": "United Kingdom",
    "image": "/images/home-reference/industrial.webp",
    "related": [
      [
        "/sectors/engineering",
        "Engineering recruitment"
      ],
      [
        "/sectors/transport-logistics-recruitment-cheshire",
        "Transport and logistics recruitment"
      ],
      [
        "/services/permanent-recruitment",
        "Permanent recruitment"
      ],
      [
        "/careers?q=industrial#opportunities",
        "Browse industrial jobs"
      ]
    ]
  }
};
export function additionalSectorSchema(route,base='https://www.vorlen.co.uk'){
 const page=additionalSectors[route];if(!page)throw new Error('Unknown sector: '+route);
 const url=base+route;
 return [
 {'@context':'https://schema.org','@type':'Service',name:page.serviceType,serviceType:page.serviceType,provider:{'@id':base+'/#organization'},areaServed:{'@type':'Country',name:page.area},url,description:page.intro},
 {'@context':'https://schema.org','@type':'FAQPage',mainEntity:page.faq.map(([q,a])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))},
 {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Vorlen',item:base+'/'},{'@type':'ListItem',position:2,name:page.eyebrow,item:url}]}
 ];
}

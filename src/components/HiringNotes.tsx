import {Link} from 'react-router-dom';
import {ArrowRight} from 'lucide-react';
import './vacancy-review.css';

const briefs: Record<string,[string,string,string,string]>={
 '/sectors/engineering':['Engineering recruitment in Manchester','Which problems will the engineer own?','A design engineer who revises drawings under supervision has a different job from one who owns a panel design through commissioning. Name the equipment, who signs off the work and how much time is spent on site.','Ask for a recent design change, the reason for it and what happened when the equipment was tested. That gives the interviewer more to work with than a software checklist.'],
 '/services/recruitment-for-smes':['Recruitment for small businesses','What can the new hire take off your desk?','If your first administrator will handle invoices, supplier queries and scheduling, say which task takes up most of the week. A long list of duties can make a support role sound like three separate jobs.','Choose one task the new hire must handle on day one. Tell us which systems you can teach and who will be available to answer questions.'],
 '/locations/manchester':['Hiring across Greater Manchester','Could someone reach the workplace before the first shift?','For a 6am start in Rochdale, give the site postcode, the rota and the earliest clock-in time. A Manchester location alone gives applicants too little information to judge the journey.','For a field role based in Oldham, distinguish the depot from the first customer visit. Explain how often staff collect equipment and how travel time works.'],
 '/locations/greater-manchester':['Rochdale and Oldham','How far does the role actually travel?','For an Oldham service engineer, the base may be five miles from home while the first appointment is across the region. Describe the patch, expected overnight stays and where each day starts.','For a Rochdale office role, specify which days are on site and whether that pattern changes during training.'],
 '/sectors/hgv-driver-recruitment':['Hire HGV drivers','What does a normal week pay?','Separate guaranteed hours from overtime, nights out and weekend premiums. A driver comparing two adverts needs to know how many shifts produce the quoted figure.','Include the depot, start window, load type and typical finishes. Ask which routes and shift patterns the driver has worked recently.'],
 '/sectors/childrens-residential-care-recruitment':['Residential care recruitment','What does a senior shift involve?','Spell out how often the senior leads the shift, how handovers work and who supports them overnight. Separate sleep-in payments from basic pay.','Ask for an anonymised example of a difficult handover. Keep personal information about children out of the vacancy brief and the interview example.'],
 '/sectors/heating-engineer-recruitment':['Field engineering','Where does the working day begin?','Explain the patch, the balance between service and installation work and the usual number of visits. Distinguish travel to the first appointment from depot time.','Give the on-call frequency and list the qualifications needed for the actual equipment your team works on.']
};

export default function HiringNotes({path}:{path:string}){
 const brief=briefs[path];
 if(!brief)return null;
 return <section className="ve-wrap vl-proof" data-nav-theme="light">
  <div><p className="ve-eyebrow">{brief[0]}</p><h2>{brief[1]}</h2><Link to="/employers#review">Request a free vacancy review →</Link></div>
  <div><p>{brief[2]}</p><p>{brief[3]}</p><Link to="/tools/recruitment-fee-calculator">Compare the cost of a placement</Link></div>
 </section>
}

export function PayNotes(){
 return <section className="ve-section ve-pay-insights" id="advertised-pay" data-nav-theme="light" aria-labelledby="ve-pay-title">
  <div className="ve-wrap">
   <div className="ve-section-head ve-pay-head">
    <div><p className="ve-eyebrow">Hiring &amp; salary insights</p><h2 id="ve-pay-title">What changes the advertised salary?</h2></div>
    <Link className="ve-text-link" to="/careers">See current vacancies <ArrowRight className="ve-arrow" aria-hidden="true"/></Link>
   </div>
   <p className="ve-pay-context">Snapshot: <time dateTime="2026-12-15">15 December 2026</time>. Four examples from seven published Vorlen adverts with salary figures on this date. These are advertised annual amounts, not accepted offers or market averages.</p>
   <div className="ve-pay-grid">
    <article className="ve-pay-card">
     <h3>Rochdale office administration</h3>
     <dl className="ve-pay-values"><div><dt>Mid-level</dt><dd>£25,000–£27,000</dd></div><div><dt>Senior</dt><dd>£30,500–£32,500</dd></div></dl>
     <p>The ranges are £5,500 apart at both ends. Spell out which decisions the senior person owns before setting your range.</p>
    </article>
    <article className="ve-pay-card">
     <h3>Field engineering</h3>
     <dl className="ve-pay-values"><div><dt>Dual-fuel heating engineer</dt><dd>£36,000–£40,000</dd></div></dl>
     <p>For a role covering the North West and Yorkshire, explain travel time, call-outs and equipment separately.</p>
    </article>
    <article className="ve-pay-card">
     <h3>Class 1 driving in Widnes</h3>
     <dl className="ve-pay-values"><div><dt>Advertised annual pay</dt><dd>£54,000</dd></div></dl>
     <p>State the hours and shift pattern behind the annual figure so applicants can compare like with like.</p>
    </article>
   </div>
   <Link className="ve-text-link ve-pay-calculator" to="/tools/recruitment-fee-calculator">Estimate your fee from an annual salary <ArrowRight className="ve-arrow" aria-hidden="true"/></Link>
  </div>
 </section>
}

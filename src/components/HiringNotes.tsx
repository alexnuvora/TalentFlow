import {Link} from 'react-router-dom';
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
 return <section className="ve-wrap vl-proof" id="advertised-pay" data-nav-theme="light">
  <div><p className="ve-eyebrow">Vorlen vacancy notes · 15 December 2026</p><h2>What changes the advertised salary?</h2><p>Four examples from seven published Vorlen adverts with salary figures on this date. These are advertised annual amounts, not accepted offers or market averages.</p><Link to="/careers">See current vacancies →</Link></div>
  <div>
   <p><strong>Rochdale office administration</strong> · £25,000–£27,000 for a mid-level role and £30,500–£32,500 for a senior role. The ranges are £5,500 apart at both ends. Spell out which decisions the senior person owns before setting your range.</p>
   <p><strong>Field engineering</strong> · £36,000–£40,000 for a dual-fuel heating engineer covering the North West and Yorkshire. Explain travel time, call-outs and equipment separately.</p>
   <p><strong>Class 1 driving in Widnes</strong> · £54,000 advertised. State the hours and shift pattern behind the annual figure so applicants can compare like with like.</p>
   <Link to="/tools/recruitment-fee-calculator">Estimate your fee from an annual salary →</Link>
  </div>
 </section>
}

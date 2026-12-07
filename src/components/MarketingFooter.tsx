import {Link} from 'react-router-dom';
import {ArrowRight,Mail,MapPin,Linkedin,Facebook} from 'lucide-react';
import {VorlenMark} from './VorlenBrand';
import DirectoryVerificationBadge from './DirectoryVerificationBadge';
import GooglePreferredSource from './GooglePreferredSource';
import {CookieSettingsLink} from './WebsitePrivacy';
import {homeResourceLinks} from '../lib/homeSeo.mjs';
import '../pages/vorlen-home-reference.css';
const iconProps={className:'vh-icon','aria-hidden':true as const};
export default function MarketingFooter(){return <div className="vorlen-home vh-footer-shell"><footer className="vh-footer"><div className="vh-wrap">
      <div className="vh-footer-brand"><Link className="vh-brand" to="/" aria-label="Vorlen home"><span className="vh-brand-mark"><VorlenMark/></span><span><strong>Vorlen</strong> Ltd</span></Link><p>A UK recruitment agency connecting great talent with great businesses across key sectors.</p></div>
      <div className="vh-footer-contact"><h3>Get in Touch</h3><a href="mailto:contact@vorlen.co.uk"><Mail {...iconProps}/> contact@vorlen.co.uk</a><p><MapPin {...iconProps}/> Manchester, United Kingdom</p><Link to="/contact">Contact Vorlen</Link></div>
      <div className="vh-footer-links"><h3>Quick Links</h3><div><Link to="/">Home</Link><Link to="/employers">Employers</Link><Link to="/candidates">Candidates</Link><Link to="/#specialisms">Specialisms</Link></div><div><Link to="/careers">Jobs</Link><Link to="/about">About Us</Link><Link to="/contact">Contact</Link><Link to="/partners">Partners</Link></div></div>
      <div className="vh-footer-social"><h3>Follow Us</h3><div className="vh-socials"><a href="https://www.linkedin.com/company/vorlen/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn"><Linkedin size={15}/></a><a href="https://www.facebook.com/share/19pqmJPH3v/" target="_blank" rel="noopener noreferrer" aria-label="Facebook"><Facebook size={15}/></a></div></div>
    </div><div className="vh-wrap vh-footer-resources"><div className="vh-recruitment-resources"><div className="vh-resource-heading"><h2>Explore Vorlen</h2></div><nav aria-label="Explore Vorlen recruitment services and resources">{[
          {title:'Recruitment services',match:(to:string)=>to.startsWith('/services/')||['/employers','/our-approach'].includes(to)},
          {title:'Specialisms',match:(to:string)=>to.startsWith('/sectors/')},
          {title:'Employer guides & tools',match:(to:string)=>to.startsWith('/guides/')||to.startsWith('/tools/')},
          {title:'Locations & more',match:(to:string)=>!/^\/(services|sectors|guides|tools)\//.test(to)&&!['/employers','/our-approach'].includes(to)}
        ].map(group=><div className="vh-resource-group" key={group.title}><h3>{group.title}</h3>{homeResourceLinks.map(([to,label])=>group.match(to)?<Link key={to} to={to}>{label}<ArrowRight {...iconProps}/></Link>:null)}</div>)}</nav></div></div><div className="vh-wrap vh-legal" style={{display:'block'}}><p>© {new Date().getFullYear()} Vorlen Ltd · Company No. 17387520 · Registered in England and Wales · Registered office: Piccadilly Business Centre, Unit C Aldow Enterprise Park, Blackett Street, Manchester, M12 6AE · ICO Ref: ZC275029</p><div className="vh-legal-links"><Link to="/privacy">Privacy policy</Link><Link to="/candidate-terms">Candidate terms</Link><Link to="/accessibility">Accessibility</Link><Link to="/privacy#cookies">Cookie policy</Link><CookieSettingsLink/><a href="https://find-and-update.company-information.service.gov.uk/company/17387520" target="_blank" rel="noopener noreferrer">Companies House</a></div><div className="vh-footer-extras"><DirectoryVerificationBadge/><GooglePreferredSource/></div></div></footer></div>}

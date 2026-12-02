import {safeSource} from './recruitmentIntelligence.mjs';
const text=(v,max)=>typeof v==='string'?v.trim().replace(/[\r\n]+/g,' ').slice(0,max):'';
const host=value=>{const raw=typeof value==='string'?value.trim():'';if(!raw)return '';const url=safeSource(/^https?:\/\//i.test(raw)?raw:'https://'+raw);return url?new URL(url).hostname.toLowerCase().replace(/^www\./,''):''};
const matches=(candidate,base)=>!!base&&(candidate===base||candidate.endsWith('.'+base));
export function reviewContact(input,website){
 const name=text(input?.name,150),role_title=text(input?.role_title,150),email=text(input?.email,254).toLowerCase(),phone=text(input?.phone,40),source_url=safeSource(input?.source_url),evidence=text(input?.evidence,800);
 const base=host(website);
 if(!base)throw Error('Record the verified company website first.');
 if(!source_url||!matches(host(source_url),base))throw Error('Use a source on the recorded official company website.');
 if(!name||!role_title||evidence.length<20)throw Error('Name or team, role and published evidence are required.');
 if(!email&&!phone)throw Error('Record at least one published business contact channel.');
 if(email&&(!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)||!matches(email.split('@')[1],base)))throw Error('Email must use the official company domain; no guessed or personal addresses.');
 if(phone&&(!/^\+?[\d(). -]+$/.test(phone)||phone.replace(/\D/g,'').length<7||phone.replace(/\D/g,'').length>15))throw Error('Enter a valid published business telephone number.');
 if(input?.confirmed!==true)throw Error('Review the original source and confirm its permitted use.');
 return {name,role_title,email:email||null,phone:phone||null,source_url,evidence};
}
export function contactResearchNote(record){
 return ['Reviewed public business contact research — not contact consent or verified hiring authority.',
 'Name/team: '+record.name,'Published role: '+record.role_title,
 'Published business email: '+(record.email||'Not recorded'),'Published business telephone: '+(record.phone||'Not recorded'),
 'Official source: '+record.source_url,'Review evidence: '+record.evidence,
 'Authority: unknown. Confirm the contact’s current responsibilities and complete channel-specific compliance before outreach.'].join('\n');
}

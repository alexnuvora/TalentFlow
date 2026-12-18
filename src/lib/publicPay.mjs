// Public pay text. The advertised salary always comes first, followed by any benefits text, so a
// benefits-only "minimum remuneration" field can never hide the salary on a listing.
const money = (value) => '£' + Number(value).toLocaleString('en-GB', {maximumFractionDigits: 2});

export function publicSalary(job) {
  const toNumber = (value) => (value == null || value === '' ? null : Number(value));
  // Figures below 1,000 are not annual salaries (hourly or day rates), so they are not shown as per year.
  const figures = [toNumber(job?.salary_min), toNumber(job?.salary_max)].filter((value) => value != null && Number.isFinite(value) && value >= 1000);
  if (!figures.length) return '';
  const [first, second] = figures;
  return (second != null && second !== first ? money(first) + ' – ' + money(second) : money(first)) + ' per year';
}

const cleanPay = value => String(value ?? '').trim().replace(/\s*[·;]\s*(?:not specified|not provided|n\/a)\s*\.?$/i,'').trim();
export function publicPay(job) {
  const extra = [job?.minimum_remuneration_text, job?.commission_text, job?.pay_text].map(cleanPay).find(v=>v&&!/^(?:not specified|not provided|n\/a|none|-)\.?$/i.test(v)) || '';
  const salary = publicSalary(job);
  // Prefer a supplied salary range rather than masking it with benefits or a bonus amount.
  if (salary && /£\s*[\d,]+(?:\s*[–—-]\s*£?[\d,]+)?\s*(?:(?:gross|basic|base|salary)\s+)*(?:per annum|per year|annual|p\.a\.)/i.test(extra)) return extra;
  if (salary) return extra ? salary + ' · ' + extra.charAt(0).toUpperCase() + extra.slice(1) : salary;
  if (/£\s*\d/.test(extra) || /^competitive(?: salary)?\.?$/i.test(extra)) return extra;
  return 'Salary not advertised' + (extra ? ' · ' + extra.charAt(0).toUpperCase() + extra.slice(1) : '');
}
export function publicDetail(value) {
  const text = String(value ?? '').trim();
  if (/^(?:not specified|not provided|n\/a|-|to be confirmed(?: with (?:the )?(?:client|employer))?|as per the published job description)\.?$/i.test(text)) return '';
  return text.replace(/\s+as per supplied brief;\s*confirm contractual hours and breaks/gi,'')
    .replace(/;\s*confirm (?:breaks and contract(?:ed|ual) hours|contract(?:ed|ual) hours and breaks)\.?/gi,'.')
    .replace(/\s*\(numerical salary not supplied\)/gi,'')
    .replace(/\s*Working pattern and other role details to be confirmed with the client\.?/gi,'')
    .replace(/;\s*further duties to be confirmed with the client\.?/gi,'.')
    .replace(/\s*Client identity is confidential and must not be disclosed in candidate-facing communications\./gi,'').trim();
}
export function publicDuties(value) {
  if (Array.isArray(value)) return value.map(publicDetail).filter(Boolean);
  const raw=String(value ?? '').trim();
  if (/^[{\[]/.test(raw)) {
    try { const list=JSON.parse(raw.startsWith('{')?'['+raw.slice(1,-1)+']':raw); if(Array.isArray(list)) return list.map(publicDetail).filter(Boolean); } catch {}
  }
  const detail=publicDetail(raw);
  return detail?[detail]:[];
}
export function publicEmployment(job) {
  const raw=String(job?.employment_type??'').replaceAll('_',' ').trim();
  return /^full[- ]time$/i.test(raw) && /\bpermanent\b/i.test(String(job?.description??'')) ? 'Full-time, Permanent' : raw;
}
export function jobMetaDescription(job) {
  const title=String(job?.title||'current vacancy').trim(), location=String(job?.location||'').trim();
  const role=job?.application_mode==='register_interest'?'Register interest in':'Apply for';
  const summary=role+' '+title+(location?' in '+location:'')+'.';
  const salary=publicSalary(job);
  const next=salary?' Salary: '+salary+'.':' Explore the role and apply through Vorlen.';
  const fits=value=>value.replace(/[&<>"']/g,'&amp;').length<=155;
  return fits(summary+next)?summary+next:fits(summary)?summary:fits(role+' '+title+'.')?role+' '+title+'.':'Explore this vacancy, review the requirements and apply through Vorlen Careers.';
}

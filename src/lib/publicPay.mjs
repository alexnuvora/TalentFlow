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

export function publicPay(job) {
  const extra = String(job?.minimum_remuneration_text || job?.commission_text || '').trim();
  // The text already carries the figure, so adding the numeric salary would duplicate it.
  if (/£/.test(extra)) return extra;
  const salary = publicSalary(job);
  if (!salary) return extra;
  return extra ? salary + ' · ' + extra.charAt(0).toUpperCase() + extra.slice(1) : salary;
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {publicPay, publicSalary, publicDetail, publicDuties, publicEmployment, jobMetaDescription} from '../src/lib/publicPay.mjs';
import {publicJobLocation,publicJobStructuredLocation} from '../src/lib/publicJobSlug.mjs';

test('salary is shown ahead of a benefits-only remuneration field', () => {
  const job = {salary_min: 25000, salary_max: 27000, minimum_remuneration_text: 'workplace pension and paid annual leave'};
  assert.equal(publicPay(job), '£25,000 – £27,000 per year · Workplace pension and paid annual leave');
});

test('remuneration text that already contains a figure is not duplicated', () => {
  const job = {salary_min: 36000, salary_max: 40000, minimum_remuneration_text: '£36,000–£40,000 gross per annum, depending on experience.'};
  assert.equal(publicPay(job), '£36,000–£40,000 gross per annum, depending on experience.');
});

test('non-annual figures are not presented as a yearly salary', () => {
  assert.equal(publicSalary({salary_min: 15, salary_max: 18}), '');
  assert.equal(publicPay({commission_text: 'Competitive'}), 'Competitive');
});

test('street addresses are reduced to a town on public pages', () => {
  assert.equal(publicJobLocation('Unit 11, Alma Industrial Estate, Regent Street, Rochdale, OL12 0HQ'), 'Rochdale');
  assert.equal(publicJobLocation('Brierfield, Lancashire'), 'Brierfield, Lancashire');
});

test('missing salary and placeholder benefits are handled consistently',()=>{
  assert.equal(publicPay({salary_min:24000,salary_max:30000,minimum_remuneration_text:'Not specified'}),'£24,000 – £30,000 per year');
  assert.equal(publicPay({minimum_remuneration_text:'paid holiday and workplace pension.'}),'Salary not advertised · Paid holiday and workplace pension.');
  assert.equal(publicPay({minimum_remuneration_text:'£24,000 – £30,000 per year · Not specified',salary_min:24000,salary_max:30000}),'£24,000 – £30,000 per year');
});
test('public details suppress internal placeholders and drafting notes without changing records',()=>{
  assert.equal(publicDetail('Not specified'),'');
  assert.equal(publicDetail('Monday–Friday, 09:00–18:00 as per supplied brief; confirm contractual hours and breaks'),'Monday–Friday, 09:00–18:00');
  assert.equal(publicDetail('Salary £54,000 per year. Working pattern and other role details to be confirmed with the client.'),'Salary £54,000 per year.');
  assert.deepEqual(publicDuties('{"Manage emails","Maintain records"}'),['Manage emails','Maintain records']);
  assert.deepEqual(publicDuties(['Manage emails','Not specified']),['Manage emails']);
});
test('employment labels only add permanent when the source confirms it',()=>{
  assert.equal(publicEmployment({employment_type:'Full-time',description:'Permanent role'}),'Full-time, Permanent');
  assert.equal(publicEmployment({employment_type:'Full-time'}),'Full-time');
});
test('job metadata is complete and concise',()=>{
  const description=jobMetaDescription({title:'HGV Class 1 Driver',location:'Widnes',salary_min:54000});
  assert.equal(description,'Apply for HGV Class 1 Driver in Widnes. Salary: £54,000 per year.');
  assert.ok(description.length<=155);
});


test('public JobPosting location adds only verified county or region data', () => {
  const cases = [
    ['Rochdale','Rochdale','Greater Manchester'],
    ['Brierfield, Lancashire','Brierfield','Lancashire'],
    ['Peterlee, County Durham','Peterlee','County Durham'],
    ['Widnes, Cheshire','Widnes','Cheshire'],
  ];
  for (const [input, locality, region] of cases) {
    assert.deepEqual(publicJobStructuredLocation(input), {'@type':'Place', address:{'@type':'PostalAddress',addressLocality:locality,addressRegion:region,addressCountry:'GB'}});
  }
});
test('field-based job lists both advertised regions without inventing a town or office', () => {
  const places = publicJobStructuredLocation('North West & Yorkshire (field-based / mobile)');
  assert.deepEqual(places.map(p=>p.address.addressRegion), ['North West England','Yorkshire']);
  assert.ok(places.every(p => p.address.addressCountry === 'GB' && !p.address.addressLocality));
});
test('JobPosting geography cannot expose confidential premises or postcode', () => {
  const place = publicJobStructuredLocation('Unit 11, Alma Industrial Estate, Regent Street, Rochdale, OL12 0HQ');
  assert.equal(place.address.addressLocality, 'Rochdale');
  assert.equal(place.address.addressRegion, 'Greater Manchester');
  assert.doesNotMatch(JSON.stringify(place), /unit|estate|regent|OL12|streetAddress|postalCode/i);
});
test('unknown region is not guessed, and broad or unspecified job locations do not become fabricated offices', () => {
  assert.equal(publicJobStructuredLocation('Unknownville').address.addressRegion, undefined);
  assert.equal(publicJobStructuredLocation('UK'), undefined);
  assert.equal(publicJobStructuredLocation('Remote'), undefined);
  assert.equal(publicJobStructuredLocation(''), undefined);
  assert.deepEqual(publicJobStructuredLocation('Cheshire').address, {'@type':'PostalAddress',addressRegion:'Cheshire',addressCountry:'GB'});
});

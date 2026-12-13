import test from 'node:test';
import assert from 'node:assert/strict';
import {publicPay, publicSalary} from '../src/lib/publicPay.mjs';
import {publicJobLocation} from '../src/lib/publicJobSlug.mjs';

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

// "Service order value in period" (Overview): the service part of the order value. The
// expected figures were added up separately from data/*/day*/Sales.csv (offering_type
// Service, not Cancelled); the pack's answer keys do not include this figure.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadScenario } from './support/training.js';
import { computeMetrics } from '../src/core/metrics.js';
import { workbookScenario } from '../src/data/workbook.js';
import { setWorkbookScenario } from '../src/data/scenarios.js';
import { hasOfferingType } from '../src/ui/view-state.js';
import { setLocale, tr } from '../src/i18n/i18n.js';

const figures = m => [m.period_service_order_value, m.period_service_order_count];

for (const [business, day, value, count] of [['b2b', 'day1', 340000, 5], ['b2b', 'day2', 340000, 5], ['b2c', 'day1', 0, 0], ['b2c', 'day2', 0, 0]]) {
  test(`${business} ${day}: service order value, month to date`, () => {
    const s = loadScenario(`betterspace-${business}`, day);
    const m = computeMetrics(s.records, s.reportingDate, { historyStart: s.historyStart });
    assert.deepEqual(figures(m), [value, count]);
  });
}

test('service order value follows the selected period and leaves out cancelled orders', () => {
  const s = loadScenario('betterspace-b2b', 'day1');
  const july = { periodStart: '2026-07-01', periodEnd: '2026-07-31' };
  assert.ok(s.records.sales.some(x => x.offering_type === 'service' && x.status === 'excluded' && x.date.startsWith('2026-07')), 'July has a cancelled service order');
  assert.deepEqual(figures(computeMetrics(s.records, s.reportingDate, july)), [130000, 2]);
});

test('service order value follows the channel and owner filters', () => {
  const sale = (id, offering_type, amount, channel, customer_id) => ({ id, offering_type, amount, channel, customer_id, status: 'done', date: '2026-08-10' });
  const records = {
    customers: [{ id: 'C1', owner: 'Mei' }, { id: 'C2', owner: 'Amir' }],
    sales: [sale('1', 'service', 10050, 'Website', 'C1'), sale('2', 'service', 20000, 'Referral', 'C2'), sale('3', 'product', 99900, 'Website', 'C1')],
  };
  const run = filters => figures(computeMetrics(records, '2026-08-30', { filters }));
  assert.deepEqual(run({}), [30050, 2]);
  assert.deepEqual(run({ channel: 'Website' }), [10050, 1]);
  assert.deepEqual(run({ owner: 'Amir' }), [20000, 1]);
});

test('a workbook without the product/service column is recognised, so no misleading zero is shown', () => {
  const open = (header, row) => setWorkbookScenario(workbookScenario({ fileName: 'x.xlsx', loadedAt: '', absent: ['Customers', 'Payments', 'Stock'], matched: true, sheets: { Customers: [['customer_id', 'customer_name']], Payments: [['payment_id', 'sale_id', 'payment_date', 'amount']], Stock: [['item_id', 'on_hand_quantity']], Sales: [header, row] } }));
  try {
    open(['sale_id', 'sale_date', 'total_amount'], ['S1', '2026-08-01', 100]);
    assert.equal(hasOfferingType(), false);
    open(['sale_id', 'sale_date', 'total_amount', 'offering_type'], ['S1', '2026-08-01', 100, 'Service']);
    assert.equal(hasOfferingType(), true);
  } finally { setWorkbookScenario(null); }
});

test('the KPI has its Chinese name', () => {
  try {
    setLocale('zh-CN');
    assert.equal(tr('Service order value in period'), '本期服务类订单额');
  } finally { setLocale('en'); }
});

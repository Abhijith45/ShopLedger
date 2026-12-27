var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function history(filters) {
  var db = { orders: [
    { date: '15/03/2022' }, { date: '28/12/2021' }, { date: '30/01/2022' }
  ] };
  return orders.list(db, filters).map(order => order.date);
}

test('history sorts newest first across years', function () {
  assert.deepEqual(history(), ['15/03/2022', '30/01/2022', '28/12/2021']);
});

test('ISO range includes both endpoints', function () {
  assert.deepEqual(history({ from: '2022-01-30', to: '2022-03-15' }),
    ['15/03/2022', '30/01/2022']);
});

test('normalizeDateKey returns day-first text for both formats', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

function account() {
  return {
    customers: [{ id: 1, name: 'Meera', openingBalance: 1000, totalBilled: 1432.01,
      totalSettled: 1200, balance: 1232.01 }],
    settlements: [],
    nextSettlementId: 501
  };
}

function checkPayment(amount, settled, balance) {
  var db = account();
  var result = ledger.recordSettlement(db, 1, amount);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, settled);
  assert.equal(result.customer.balance, balance);
  assert.equal(db.settlements[0].amount, 500);
  assert.equal(db.nextSettlementId, 502);
}

test('numeric 500 reduces the balance', function () {
  checkPayment(500, 1700, 732.01);
});

test('string 500 reduces the balance like numeric 500', function () {
  checkPayment('500', 1700, 732.01);
});

function checkRejected(amount) {
  var db = account();
  assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
  assert.deepEqual(db, account());
}

test('zero and negative payments leave the ledger unchanged', function () {
  [0, -500, '0', '-500'].forEach(checkRejected);
});

test('nonnumeric text leaves the ledger unchanged', function () {
  checkRejected('abc');
});

test('one-sided ISO filters include the boundary across years', function () {
  assert.deepEqual(history({ from: '2021-12-28' }), ['15/03/2022', '30/01/2022', '28/12/2021']);
  assert.deepEqual(history({ to: '2022-01-30' }), ['30/01/2022', '28/12/2021']);
});

test('successive decimal payments stay numeric', function () {
  var db = account();
  ledger.recordSettlement(db, 1, '499.99');
  ledger.recordSettlement(db, 1, 0.01);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.customers[0].totalSettled, 1700);
});

test('invalid payment types and nonfinite values leave no entry', function () {
  [true, [500], {}, null, '', ' ', '500abc', 'Infinity', Infinity, NaN].forEach(checkRejected);
});

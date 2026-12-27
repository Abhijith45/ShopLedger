var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function item(name, hsn, price, qty, gstRate) {
  return { name, hsn, price, qty, gstRate };
}

function check(order, expected, checkoutTotal) {
  var billed = pricing.computeTotals(order.items, order.coupon);
  var figures = invoice.computeInvoiceFigures(order);
  assert.equal(billed.total, checkoutTotal);
  var { subtotal, discount, tax, cgst, sgst, total, rows } = figures;
  assert.deepEqual({
    subtotal, discount, tax, cgst, sgst, total,
    lines: rows.map(row => [row.gstPercent, row.lineTax])
  }, expected);
}

test('#1001 uses 5% and 12% HSN slabs', function () {
  check({
    id: 1001, coupon: '',
    items: [item('Rice', '1006', 100, 2), item('Ghee', '0405', 300, 1)]
  }, {
    subtotal: 500, discount: 0, tax: 46, cgst: 23, sgst: 23, total: 546,
    lines: [[5, 10], [12, 36]]
  }, 546);
});

test('#1002 SAVE10 reduces taxable value before GST', function () {
  check({
    id: 1002, coupon: 'SAVE10', items: [item('Tea', '0902', 250, 4, 18)]
  }, {
    subtotal: 1000, discount: 100, tax: 162, cgst: 81, sgst: 81, total: 1062,
    lines: [[18, 162]]
  }, 1062);
});

test('#1004 SAVE10 stops at the cap', function () {
  check({
    id: 1004, coupon: 'SAVE10', items: [item('Coffee', '0901', 560, 4)]
  }, {
    subtotal: 2240, discount: 150, tax: 376.2, cgst: 188.1, sgst: 188.1, total: 2466.2,
    lines: [[18, 376.2]]
  }, 2466.2);
});

test('#1008 all 18% without a coupon matches checkout', function () {
  check({
    id: 1008, coupon: '',
    items: [item('Tea', '0902', 140, 2), item('Coffee', '0901', 220, 1)]
  }, {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590,
    lines: [[18, 50.4], [18, 39.6]]
  }, 590);
});

test('mixed HSN lines match checkout after the SAVE10 cap', function () {
  var order = {
    coupon: 'SAVE10',
    items: [item('Rice', '1006', 120, 7), item('Ghee', '0405', 700, 2)]
  };
  var billed = pricing.computeTotals(order.items, order.coupon);
  var figures = invoice.computeInvoiceFigures(order);
  assert.equal(billed.discount, 150);
  for (var key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(figures[key], billed[key], key);
  }
  assert.deepEqual(figures.rows.map(row => [row.gstPercent, row.lineTax]),
    billed.lines.map(line => [line.gstPercent, line.tax]));
});

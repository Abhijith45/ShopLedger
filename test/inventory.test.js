var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006', price: 640, stock, reserved };
}

function line(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty };
}

test('accepts the final unit', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
});

test('rejects two when one is sellable', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: check accepts zero quantity', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 0)]).ok, true);
});

test('accepts one with four stocked and three reserved', function () {
  var p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('pending cancellation restores stock without changing reserved units', function () {
  var p = product(8, 3);
  var order = { id: 42, status: 'pending', paymentMode: 'cash', items: [line(p, 2)] };
  var db = { products: [p], orders: [order] };
  assert.deepEqual([p.stock, p.reserved], [8, 3]);
  inventory.reserve(db.products, order.items);
  assert.deepEqual([p.stock, p.reserved], [6, 3]);
  assert.equal(orders.cancel(db, 42).ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual([p.stock, p.reserved], [8, 3]);
});

test('duplicate lines can buy exactly the sellable stock but never more', function () {
  var p = product(7, 3);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 3)]).ok, false);
});

test('invalid lines cannot offset an oversale', function () {
  var p = product(4, 3);
  [-1, NaN, Infinity].forEach(function (qty) {
    assert.equal(inventory.check([p], [line(p, qty), line(p, 2)]).ok, false);
  });
});

test('the last unit can be sold', function () {
  var p = product(4, 3);
  var items = [line(p, 1)];
  assert.equal(inventory.check([p], items).ok, true);
  inventory.reserve([p], items);
  assert.equal(inventory.getSellableStock(p), 0);
  assert.equal(inventory.check([p], items).ok, false);
});

test('cancellation restores all lines exactly once', function () {
  var p = product(7, 3);
  var items = [line(p, 2), line(p, 2)];
  var db = { products: [p], orders: [{ id: 7, status: 'pending', items }] };
  inventory.reserve(db.products, items);
  assert.deepEqual([p.stock, p.reserved], [3, 3]);
  assert.equal(orders.cancel(db, 7).ok, true);
  assert.deepEqual([p.stock, p.reserved], [7, 3]);
  assert.equal(orders.cancel(db, 7).ok, false);
  assert.deepEqual([p.stock, p.reserved], [7, 3]);
});

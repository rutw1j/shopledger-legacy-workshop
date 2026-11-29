'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');

var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

test('rejects a quantity greater than remaining sellable stock', function () {
  var products = [{
    id: 1,
    name: 'Byadgi Chilli Powder',
    stock: 4,
    reserved: 3
  }];

  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 2 }]), {
    ok: false,
    msg: 'Byadgi Chilli Powder is out of stock (1 sellable available)'
  });
});

test('release restores physical stock and preserves reservations', function () {
  var products = [
    {
      id: 1,
      name: 'A2 Gir Cow Ghee 500ml',
      stock: 1,
      reserved: 0
    },
    {
      id: 2,
      name: 'Cold-Pressed Sunflower Oil 1L',
      stock: 22,
      reserved: 4
    }
  ];

  inventory.release(products, [
    { id: 1, qty: 2 },
    { id: 2, qty: 2 }
  ]);

  assert.deepEqual(products.map(function (product) {
    return { stock: product.stock, reserved: product.reserved };
  }), [
    { stock: 3, reserved: 0 },
    { stock: 24, reserved: 4 }
  ]);
});

test('allows buying the exact remaining sellable quantity', function () {
  var products = [{
    id: 1,
    name: 'Byadgi Chilli Powder',
    stock: 4,
    reserved: 3
  }];

  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), {
    ok: true
  });
});

test('cancelling an order restores deducted physical stock', function () {
  var db = {
    products: [{
      id: 1,
      name: 'A2 Gir Cow Ghee 500ml',
      stock: 1,
      reserved: 0
    }],
    orders: [{
      id: 1007,
      status: 'pending',
      paymentMode: 'cash',
      items: [{ id: 1, qty: 2 }]
    }]
  };

  var result = orders.cancel(db, 1007, 'Regression');

  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.equal(db.products[0].stock, 3);
  assert.equal(db.products[0].reserved, 0);
});

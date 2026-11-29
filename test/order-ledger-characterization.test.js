'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');

var dates = require('../lib/dates');
var ledger = require('../lib/ledger');
var orders = require('../lib/orders');

function datedOrders() {
  return [
    { id: 1001, date: '28/12/2021', status: 'completed' },
    { id: 1004, date: '30/01/2022', status: 'completed' },
    { id: 1008, date: '15/03/2022', status: 'completed' }
  ];
}

function meeraDb() {
  return {
    nextSettlementId: 505,
    customers: [{
      id: 3,
      name: 'Meera Joshi',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200
    }],
    settlements: []
  };
}

test('sortable date keys preserve calendar chronology for supported formats', function () {
  assert.equal(dates.toSortableDateKey('28/12/2021'), '2021-12-28');
  assert.equal(dates.toSortableDateKey('2022-03-15'), '2022-03-15');
});

test('date ranges include boundary dates and exclude older orders', function () {
  var result = orders.list({ orders: datedOrders() }, {
    from: '2022-01-30',
    to: '2022-03-15'
  });

  assert.deepEqual(result.map(function (order) {
    return order.id;
  }), [1008, 1004]);
});

test('string settlement amount is stored and accumulated numerically', function () {
  var db = meeraDb();
  var result = ledger.recordSettlement(db, 3, '500', 'cash', 'Characterization');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(typeof result.customer.totalSettled, 'number');
});

test('sorts order history newest first across months and years', function () {
  var result = orders.list({ orders: datedOrders() }, {});

  assert.deepEqual(result.map(function (order) {
    return order.id;
  }), [1008, 1004, 1001]);
});

test('filters orders to the requested calendar date range', function () {
  var result = orders.list({ orders: datedOrders() }, {
    from: '2022-03-01',
    to: '2022-03-31'
  });

  assert.deepEqual(result.map(function (order) {
    return order.id;
  }), [1008]);
});

test('adds a string settlement amount numerically', function () {
  var db = meeraDb();
  var result = ledger.recordSettlement(db, 3, '500', 'cash', 'Regression');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');

var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');
var reports = require('../lib/reports');

function mixedGstItems() {
  return [
    {
      id: 1,
      sku: 'RICE-1',
      name: 'Rice',
      hsn: '1006',
      price: 100,
      qty: 2
    },
    {
      id: 2,
      sku: 'TEA-1',
      name: 'Tea',
      hsn: '0902',
      price: 200,
      qty: 1
    }
  ];
}

function billedOrder() {
  var items = mixedGstItems();
  var totals = pricing.computeTotals(items, 'WELCOME');

  return {
    id: 1001,
    date: '29/11/2026',
    customer: 'Characterization Customer',
    paymentMode: 'cash',
    status: 'completed',
    items: items,
    coupon: 'WELCOME',
    subtotal: totals.subtotal,
    discount: totals.discount,
    tax: totals.tax,
    total: totals.total
  };
}

test('CURRENT BEHAVIOUR: billing uses HSN slabs on post-discount line values', function () {
  var totals = pricing.computeTotals(mixedGstItems(), 'WELCOME');

  assert.deepEqual(totals, {
    subtotal: 400,
    discount: 20,
    taxable: 380,
    tax: 43.7,
    cgst: 21.85,
    sgst: 21.85,
    total: 423.7,
    lines: [
      {
        id: 1,
        name: 'Rice',
        hsn: '1006',
        gstPercent: 5,
        gross: 200,
        discount: 10,
        taxable: 190,
        tax: 9.5,
        net: 199.5
      },
      {
        id: 2,
        name: 'Tea',
        hsn: '0902',
        gstPercent: 18,
        gross: 200,
        discount: 10,
        taxable: 190,
        tax: 34.2,
        net: 224.2
      }
    ]
  });
});

test('invoice uses billed HSN slabs and post-discount taxable amounts', function () {
  var figures = invoice.computeInvoiceFigures(billedOrder());

  assert.equal(figures.subtotal, 400);
  assert.equal(figures.tax, 43.7);
  assert.equal(figures.cgst, 21.85);
  assert.equal(figures.sgst, 21.85);
  assert.equal(figures.discount, 20);
  assert.equal(figures.total, 423.7);
  assert.deepEqual(figures.rows.map(function (row) {
    return {
      hsn: row.hsn,
      gstPercent: row.gstPercent,
      lineTax: row.lineTax
    };
  }), [
    { hsn: '1006', gstPercent: 5, lineTax: 9.5 },
    { hsn: '0902', gstPercent: 18, lineTax: 34.2 }
  ]);
});

test('invoice applies the billed wholesale coupon discount cap', function () {
  var items = [{
    id: 3,
    sku: 'BULK-1',
    name: 'Bulk Rice',
    hsn: '1006',
    price: 3000,
    qty: 1
  }];
  var billed = pricing.computeTotals(items, 'WHOLESALE15');
  var figures = invoice.computeInvoiceFigures({
    items: items,
    coupon: 'WHOLESALE15'
  });

  assert.deepEqual({
    discount: billed.discount,
    tax: billed.tax,
    total: billed.total
  }, {
    discount: 400,
    tax: 130,
    total: 2730
  });
  assert.deepEqual({
    discount: figures.discount,
    tax: figures.tax,
    total: figures.total
  }, {
    discount: 400,
    tax: 130,
    total: 2730
  });
});

test('reconciliation and rendered invoice agree with the billed order', function () {
  var order = billedOrder();
  var reconciliation = reports.getGstReconciliation({ orders: [order] });
  var html = invoice.render(order);

  assert.equal(reconciliation.totalChecked, 1);
  assert.equal(reconciliation.mismatchCount, 0);
  assert.equal(reconciliation.totalDelta, 0);
  assert.deepEqual(reconciliation.rows[0], {
    orderId: 1001,
    date: '29/11/2026',
    customer: 'Characterization Customer',
    coupon: 'WELCOME',
    ledgerSubtotal: 400,
    ledgerDiscount: 20,
    ledgerTax: 43.7,
    ledgerTotal: 423.7,
    invoiceDiscount: 20,
    invoiceTax: 43.7,
    invoiceTotal: 423.7,
    delta: 0,
    matched: true
  });
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
  assert.match(html, /423\.70/);
});

test('invoice figures match the billed total and GST breakdown', function () {
  var order = billedOrder();
  var figures = invoice.computeInvoiceFigures(order);

  assert.deepEqual({
    subtotal: figures.subtotal,
    discount: figures.discount,
    tax: figures.tax,
    cgst: figures.cgst,
    sgst: figures.sgst,
    total: figures.total,
    lineGst: figures.rows.map(function (row) {
      return {
        hsn: row.hsn,
        gstPercent: row.gstPercent,
        lineTax: row.lineTax
      };
    })
  }, {
    subtotal: 400,
    discount: 20,
    tax: 43.7,
    cgst: 21.85,
    sgst: 21.85,
    total: 423.7,
    lineGst: [
      { hsn: '1006', gstPercent: 5, lineTax: 9.5 },
      { hsn: '0902', gstPercent: 18, lineTax: 34.2 }
    ]
  });
});

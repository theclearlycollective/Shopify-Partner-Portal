// Sample data shown only while demoMode is true in config.js.
// Rows use the same format as the "TCC Wholesale Orders" sheet, with real SKUs,
// so the product photos and links come from the live store. Orders are made up.
(function () {
  const fmt = n => new Date(Date.now() - n * 864e5).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const line = (orderId, design, sku, size, pieces, price) => ({ orderId, design, sku, size, pieces: String(pieces), price: '$' + price, total: '$' + (pieces * price).toLocaleString('en-US') });
  window.PORTAL_DEMO = {
    buyer: () => ({
      approved: true, tierOverride: null, ordersError: '',
      company: 'Sample Boutique', place: 'Charleston, SC', email: 'buyer@example.com', contact: 'Sam Sample',
      details: { phone: '843 555 0100', shipTo: '12 King Street, Charleston, SC 29401', invoicing: '', carrier: 'UPS', serviceLevel: 'Ground' },
      sheetRows: [
        { row: 6, orderId: 'TCC-261201-001', submitted: fmt(3), status: 'Reviewing', pieces: '20', subtotal: '$1,840.00', estimated: fmt(-14),
          lines: [line('TCC-261201-001', 'The DC Scarf', 'DC38', '38" x 38"', 10, 92), line('TCC-261201-001', 'The Hamptons Scarf', 'HAMP38V2', '38" x 38"', 10, 92)] },
        { row: 5, orderId: 'TCC-261120-001', submitted: fmt(14), status: 'Shipped', pieces: '12', subtotal: '$924.00', carrier: 'UPS', tracking: '1Z0000417000', estimated: fmt(-2),
          lines: [line('TCC-261120-001', 'The Chapel Hill NC Scarf', 'UNC38', '38" x 38"', 12, 77)] },
        { row: 4, orderId: 'TCC-261006-002', submitted: fmt(60), status: 'Delivered', pieces: '8', subtotal: '$736.00', carrier: 'FedEx',
          lines: [line('TCC-261006-002', 'The Nantucket Scarf', 'NANB38', '38" x 38"', 4, 92), line('TCC-261006-002', 'The St. Tropez Scarf', 'STP38', '38" x 38"', 2, 92), line('TCC-261006-002', 'The Amalfi Scarf', 'AMALF38', '38" x 38"', 2, 92)] },
        { row: 3, orderId: 'TCC-260820-001', submitted: fmt(110), status: 'Delivered', pieces: '10', subtotal: '$470.00', carrier: 'UPS',
          lines: [line('TCC-260820-001', 'The Athens Bulldog Georgia Pocket Square', 'UGA12', '12" x 12"', 10, 47)] }
      ]
    }),
    drops: () => ([
      { label: 'Dropping this week', date: '', title: 'The Dallas Collection', handle: 'the-dallas-collection',
        image: 'https://cdn.shopify.com/s/files/1/0666/9628/2394/collections/TCC_-_Dallas_Silk_Studio.jpg?v=1790801213',
        pieces: ['The Dallas Scarf', 'The Dallas Silk Ribbon', 'The Dallas Silk Cashmere Wrap'] },
      { label: 'Coming soon', date: '', title: 'The Chicago Collection', handle: 'the-chicago-collection',
        image: 'https://cdn.shopify.com/s/files/1/0666/9628/2394/files/Screenshot2026-07-23at12.29.23PM.png?v=1784824175',
        pieces: ['The Chicago Scarf', 'The Chicago Cashmere Wrap', 'The Chicago Acrylic Tray', 'The Chicago Acrylic Valet Tray'] }
    ])
  };
})();

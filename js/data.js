// Live data: who the partner is (Customer Account API), their wholesale orders
// (team order sheet via Apps Script), product photos and drops (Storefront API),
// and newsletter signup (Klaviyo).
(function () {
  const C = window.PORTAL_CONFIG;

  // ---------- Buyer (Customer Account API) ----------
  // Shopify tells us who the partner is (email, approval, tier).
  // Their wholesale orders come from the team's order sheet (see below).
  const CUSTOMER_QUERY = `
    query Portal {
      customer {
        firstName
        lastName
        emailAddress { emailAddress }
        defaultAddress { company city zoneCode }
      }
    }`;

  const METAFIELD_QUERY = `
    query Meta($ns: String!, $key: String!) {
      customer { metafield(namespace: $ns, key: $key) { value } }
    }`;

  async function customerApi(query, variables) {
    const token = await window.PortalAuth.token();
    if (!token) throw Object.assign(new Error('Not signed in'), { signedOut: true });
    const ep = await window.PortalAuth.endpoints();
    const r = await fetch(ep.graphql, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: token },
      body: JSON.stringify({ query, variables: variables || {} })
    });
    if (r.status === 401) throw Object.assign(new Error('Session ended'), { signedOut: true });
    const j = await r.json();
    if (j.errors) throw new Error(j.errors.map(e => e.message).join('; '));
    return j.data;
  }

  async function metafield(ns, key) {
    try {
      const d = await customerApi(METAFIELD_QUERY, { ns, key });
      return d.customer.metafield ? String(d.customer.metafield.value).toLowerCase() : null;
    } catch (e) { console.warn('Metafield not readable', ns, key, e); return null; }
  }

  // ---------- Orders from the team's sheet (via the Apps Script service) ----------
  async function loadSheetOrders() {
    const url = C.orders && C.orders.serviceUrl;
    if (!url) throw new Error('The order sheet is not connected yet (orders.serviceUrl in js/config.js).');
    const token = await window.PortalAuth.token();
    // Sent as plain text so the browser makes a simple request Apps Script accepts.
    const r = await fetch(url, { method: 'POST', body: JSON.stringify({ token }) });
    const j = await r.json();
    if (j.error) throw new Error(j.error === 'not-signed-in' ? 'We could not confirm your sign-in for orders.' : 'The order service had a problem.');
    return j;
  }

  // ---------- Product catalog: SKU -> photo, name, product page ----------
  const CATALOG_QUERY = `
    query Catalog($after: String) {
      products(first: 250, after: $after) {
        pageInfo { hasNextPage endCursor }
        nodes {
          title handle
          featuredImage { url }
          variants(first: 50) { nodes { sku image { url } } }
        }
      }
    }`;
  let catalogPromise = null;
  function loadCatalog() {
    if (catalogPromise) return catalogPromise;
    catalogPromise = (async () => {
      try {
        const cached = JSON.parse(sessionStorage.getItem('tcc-catalog') || 'null');
        if (cached && Date.now() - cached.at < 3600e3) return cached.map;
      } catch (e) { /* ignore */ }
      const map = {};
      if (!C.shop.storefrontToken) return map;
      let after = null;
      for (let page = 0; page < 10; page++) {
        const d = await storefront(CATALOG_QUERY, { after });
        d.products.nodes.forEach(p => p.variants.nodes.forEach(v => {
          const sku = String(v.sku || '').trim().toUpperCase();
          if (!sku || map[sku]) return;
          map[sku] = {
            title: p.title,
            image: (v.image && v.image.url) || (p.featuredImage && p.featuredImage.url) || '',
            url: C.shop.siteUrl + '/products/' + p.handle
          };
        }));
        if (!d.products.pageInfo.hasNextPage) break;
        after = d.products.pageInfo.endCursor;
      }
      try { sessionStorage.setItem('tcc-catalog', JSON.stringify({ at: Date.now(), map })); } catch (e) { /* ignore */ }
      return map;
    })().catch(e => { console.warn('Catalog failed to load', e); return {}; });
    return catalogPromise;
  }

  // ---------- Turning a sheet row into a portal order ----------
  const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  function parseDate(s) {
    s = String(s || '').trim();
    let y, mo, d, m;
    if ((m = s.match(/^([A-Za-z]{3})[a-z]*\.? (\d{1,2}),? (\d{4})/))) { mo = MONTHS[m[1].toLowerCase()]; d = +m[2]; y = +m[3]; }
    else if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) { mo = +m[1] - 1; d = +m[2]; y = +m[3]; }
    else return null;
    if (mo == null || y < 2020 || y > 2035 || mo < 0 || mo > 11 || d < 1 || d > 31) return null;
    return new Date(y, mo, d).toISOString();
  }
  function parseMoney(s) {
    const n = Number(String(s || '').replace(/[^0-9.\-]/g, ''));
    return isFinite(n) && n > 0 ? { amount: n, currencyCode: 'USD' } : null;
  }
  function niceTitle(t) {
    return String(t || '').toLowerCase().replace(/\b([a-z])/g, c => c.toUpperCase())
      .replace(/\bOf\b/g, 'of').replace(/\bIn\b/g, 'in').replace(/\bDc\b/g, 'DC').replace(/\bNy\b/g, 'NY').trim();
  }
  // Team status (Orders tab) -> what the partner sees.
  function statusOf(o) {
    const s = String(o.status || '').toLowerCase();
    if (/cancel/.test(s)) return 'Cancelled';
    if (/deliver/.test(s)) return 'Delivered';
    if (/ship|transit/.test(s)) return 'Shipped';
    if (/production/.test(s)) return 'In production';
    if (/hold/.test(s)) return 'On hold';
    if (/invoice|deposit/.test(s)) return 'Confirmed';
    return 'Received'; // New, Reviewing, or blank
  }
  function guessCarrier(num) {
    const n = String(num || '').replace(/\s+/g, '');
    if (/^1Z/i.test(n)) return 'UPS';
    if (/^\d{20,22}$/.test(n) && n[0] === '9') return 'USPS';
    if (/^\d{12}$|^\d{15}$/.test(n)) return 'FedEx';
    if (/^\d{10}$/.test(n)) return 'DHL';
    return '';
  }
  function trackingUrl(carrier, num) {
    const n = encodeURIComponent(String(num || '').replace(/\s+/g, ''));
    const c = String(carrier || '').toLowerCase();
    if (c.includes('ups')) return 'https://www.ups.com/track?tracknum=' + n;
    if (c.includes('fedex')) return 'https://www.fedex.com/fedextrack/?trknbr=' + n;
    if (c.includes('usps')) return 'https://tools.usps.com/go/TrackConfirmAction?tLabels=' + n;
    if (c.includes('dhl')) return 'https://www.dhl.com/us-en/home/tracking.html?tracking-id=' + n;
    return '';
  }
  function shapeSheetOrder(o, catalog) {
    const aliases = (C.orders && C.orders.skuAliases) || {};
    const items = (o.lines || []).map(l => {
      const sku = String(l.sku || '').trim().toUpperCase();
      const p = catalog[sku] || catalog[aliases[sku]] || null;
      return {
        sku,
        formSku: aliases[sku] || sku,
        title: l.design || (p ? niceTitle(p.title) : sku),
        size: l.size || '',
        image: p ? p.image : '',
        url: p ? p.url : '',
        qty: parseInt(String(l.pieces || '').replace(/[^0-9]/g, ''), 10) || null,
        total: C.orders.showOrderTotals ? parseMoney(l.total) : null
      };
    });
    const pieces = parseInt(String(o.pieces || '').replace(/[^0-9]/g, ''), 10) ||
      items.reduce((n, i) => n + (i.qty || 0), 0);
    const status = statusOf(o);
    // The tracking number decides the carrier. The Carrier column is only used
    // when the number's format isn't recognized.
    const carrier = guessCarrier(o.tracking) || o.carrier;
    const tracking = o.tracking ? [{ company: carrier, number: o.tracking, url: trackingUrl(carrier, o.tracking) }] : [];
    return {
      key: 'r' + o.row,
      name: o.orderId || 'Order',
      date: parseDate(o.submitted),
      shippedAt: parseDate(o.shipped),
      expectedAt: parseDate(o.estimated) || parseDate(o.requested),
      deliveredAt: parseDate(o.delivered),
      carrier,
      total: C.orders.showOrderTotals ? parseMoney(o.subtotal) : null,
      value: parseMoney(o.subtotal),
      pieces, items, tracking, status,
      shipped: status === 'Shipped' || status === 'Delivered',
      inProgress: status !== 'Delivered' && status !== 'Cancelled'
    };
  }
  function shapeOrders(rows, catalog) {
    return rows.map(r => shapeSheetOrder(r, catalog))
      .sort((a, b) => (b.date ? new Date(b.date) : Infinity) - (a.date ? new Date(a.date) : Infinity) || 0);
  }

  async function loadBuyer() {
    if (C.demoMode) {
      const demo = window.PORTAL_DEMO.buyer();
      const catalog = await loadCatalog();
      demo.orders = shapeOrders(demo.sheetRows, catalog);
      return demo;
    }
    const d = await customerApi(CUSTOMER_QUERY);
    const c = d.customer;
    const catalogP = loadCatalog();
    let sheet = null, ordersError = '';
    try { sheet = await loadSheetOrders(); } catch (e) { console.warn(e); ordersError = e.message; }

    const mode = C.approval.mode;
    const onSheet = !!(sheet && sheet.approved);
    let approved = true;
    if (mode === 'metafield' || mode === 'either') {
      approved = (await metafield(C.approval.namespace, C.approval.key)) === 'true';
      if (mode === 'either') approved = approved || onSheet;
    } else if (mode === 'sheet') {
      approved = onSheet;
      if (!sheet) throw new Error('We couldn’t check your account just now. Please try again in a few minutes.');
    }
    const tierOverride = await metafield(C.collector.tierMetafield.namespace, C.collector.tierMetafield.key);

    const addr = c.defaultAddress || {};
    const catalog = await catalogP;
    return {
      approved, tierOverride, ordersError,
      company: (onSheet && sheet.store) || addr.company || [c.firstName, c.lastName].filter(Boolean).join(' ') || 'Your shop',
      place: [addr.city, addr.zoneCode].filter(Boolean).join(', '),
      email: c.emailAddress ? c.emailAddress.emailAddress : '',
      contact: (sheet && sheet.contact) || [c.firstName, c.lastName].filter(Boolean).join(' '),
      details: (sheet && sheet.details) || {},
      orders: sheet ? shapeOrders(sheet.orders || [], catalog) : []
    };
  }

  // ---------- Drops (Storefront API) ----------
  const DROP_QUERY = `
    query Drop($handle: String!) {
      collection(handle: $handle) {
        title
        handle
        image { url altText }
        products(first: 8) { nodes { title handle featuredImage { url altText } } }
      }
    }`;

  async function storefront(query, variables) {
    const s = C.shop;
    const r = await fetch('https://' + s.storefrontDomain + '/api/' + s.apiVersion + '/graphql.json', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Shopify-Storefront-Access-Token': s.storefrontToken },
      body: JSON.stringify({ query, variables })
    });
    const j = await r.json();
    if (j.errors) throw new Error(j.errors.map(e => e.message).join('; '));
    return j.data;
  }

  async function loadDrops() {
    if (!C.shop.storefrontToken) return window.PORTAL_DEMO.drops();
    const out = [];
    for (const d of C.drops) {
      try {
        const res = await storefront(DROP_QUERY, { handle: d.handle });
        const col = res.collection;
        if (!col) continue;
        const first = col.products.nodes.find(p => p.featuredImage);
        out.push({
          label: d.label, date: d.date, title: col.title, handle: col.handle,
          image: (col.image && col.image.url) || (first && first.featuredImage.url) || '',
          pieces: col.products.nodes.map(p => p.title)
        });
      } catch (e) { console.warn('Drop failed to load', d.handle, e); }
    }
    return out;
  }

  // ---------- Reorder: email the team with the order prefilled ----------
  // Wholesale orders are placed by the team, so a reorder request goes to them.
  function reorderUrl(order) {
    const lines = order.items.map(i => '- ' + i.title + ' (' + i.sku + ')' + (i.qty ? ' x ' + i.qty : ' x [quantity]'));
    const subject = 'Reorder request: ' + order.name;
    const body = 'Hello,\n\nWe would like to reorder the following from ' + order.name + ':\n\n' + lines.join('\n') +
      '\n\nPlease let us know the next steps.\n\nThank you,';
    return 'mailto:' + C.shop.contactEmail + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  }

  // Opens the wholesale order form on its review page with this order filled in.
  // Both sites are on theclearlycollective.github.io, so the hand-off goes
  // through this browser's storage instead of the address bar.
  function startReorder(order, buyer) {
    const d = buyer.details || {};
    const handoff = {
      ts: Date.now(),
      from: order.name,
      details: {
        storeName: buyer.company || '',
        contactName: buyer.contact || '',
        contactEmail: buyer.email || '',
        contactPhone: d.phone || '',
        billingAddress: d.shipTo || '',
        invoicingContact: d.invoicing || '',
        carrier: d.carrier || '',
        serviceLevel: d.serviceLevel || ''
      },
      items: order.items.filter(i => i.qty > 0).map(i => ({ sku: i.formSku || i.sku, alt: i.sku, qty: i.qty, name: i.title }))
    };
    try { localStorage.setItem('tcc-reorder', JSON.stringify(handoff)); }
    catch (e) { window.location.href = reorderUrl(order); return; }
    window.location.href = C.orderFormUrl + (C.orderFormUrl.indexOf('?') < 0 ? '?' : '&') + 'reorder=1';
  }

  // ---------- Newsletter (Klaviyo client API, public key only) ----------
  async function subscribe(email, topics) {
    const n = C.newsletter;
    if (!n.klaviyoPublicKey || !n.klaviyoListId) throw new Error('Newsletter is not set up yet.');
    const r = await fetch('https://a.klaviyo.com/client/subscriptions/?company_id=' + encodeURIComponent(n.klaviyoPublicKey), {
      method: 'POST',
      headers: { 'Content-Type': 'application/vnd.api+json', revision: '2024-10-15' },
      body: JSON.stringify({
        data: {
          type: 'subscription',
          attributes: {
            custom_source: 'Wholesale portal',
            profile: { data: { type: 'profile', attributes: {
              email, properties: { portal_interests: topics, portal_partner: true }
            } } }
          },
          relationships: { list: { data: { type: 'list', id: n.klaviyoListId } } }
        }
      })
    });
    if (!r.ok) throw new Error('Signup failed (' + r.status + ').');
  }

  window.PortalData = { loadBuyer, loadDrops, reorderUrl, startReorder, subscribe };
})();

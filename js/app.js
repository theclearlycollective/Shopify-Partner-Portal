// Portal pages and navigation.
(function () {
  const C = window.PORTAL_CONFIG;
  const $ = s => document.querySelector(s);
  const root = $('#app');
  const state = { buyer: null, drops: null, ordersTab: 'progress' };

  // ---------- helpers ----------
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = m => m ? Number(m.amount).toLocaleString('en-US', { style: 'currency', currency: m.currencyCode || 'USD' }) : '';
  const date = (d, long) => d ? new Date(d).toLocaleDateString('en-US', long ? { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' } : { month: 'short', day: 'numeric' }) : '';
  const img = (url, alt, cls) => url ? '<img class="' + (cls || 'ph') + '" src="' + esc(url) + '" alt="' + esc(alt) + '" loading="lazy">' : '<div class="' + (cls || 'ph') + ' ph-empty"></div>';
  const STATUS = { 'Received': ['processing', 'Received'], 'Confirmed': ['processing', 'Confirmed'], 'In production': ['production', 'In production'], 'On hold': ['processing', 'On hold'], 'Shipped': ['shipped', 'In transit'], 'Delivered': ['fulfilled', 'Delivered'], 'Cancelled': ['fulfilled', 'Cancelled'] };
  const statusTag = o => { const s = STATUS[o.status] || STATUS.Received; return '<span class="st st-' + s[0] + '">' + s[1] + '</span>'; };
  const placed = o => o.date ? 'Placed ' + date(o.date) : 'Date to be confirmed';
  const pieceText = n => n ? n + ' piece' + (n === 1 ? '' : 's') : '';
  const orderHref = o => '#/orders/' + encodeURIComponent(o.key);
  const ordersIn = () => state.buyer.orders.filter(o => o.inProgress);
  const ordersPast = () => state.buyer.orders.filter(o => !o.inProgress);

  function brand() {
    return '<div class="c"><div class="logo">' + esc(C.shop.name) + '</div><div class="sub">Retail Partners</div></div>';
  }
  function header(active) {
    const tabs = [['Home', '#/home'], ['Orders', '#/orders'], ['Collector Status', '#/collector'], ['Offers', '#/offers'], ['Questions', '#/faq']];
    return (C.demoMode ? '<div class="demo">Preview with sample orders. Set demoMode to false in js/config.js to go live.</div>' : '') +
      brand() +
      '<div class="topbar"><span>' + esc(state.buyer.email) + '</span><button type="button" class="linkish" data-act="signout">Sign out</button></div>' +
      '<nav class="nav" aria-label="Portal">' + tabs.map(t => '<a href="' + t[1] + '"' + (t[0] === active ? ' aria-current="page"' : '') + '>' + t[0] + '</a>').join('') + '</nav>';
  }
  function rowNote(o) {
    return [placed(o), pieceText(o.pieces)].filter(Boolean).join(' · ');
  }
  function orderRow(o) {
    return '<a class="row" href="' + orderHref(o) + '"><div><div class="id">' + esc(o.name) + '</div><div class="note">' + esc(rowNote(o)) + '</div></div><div>' + statusTag(o) + '</div><div class="tot">' + money(o.total) + '</div></a>';
  }
  function reorderButton(o, cls) {
    if (!o.items.length) return '';
    return '<button type="button" class="btn ' + (cls || 's') + '" data-act="reorder" data-key="' + esc(o.key) + '">Request a reorder</button>';
  }
  function pastRow(o) {
    return '<div class="row past"><div><div class="id">' + esc(o.name) + '</div><div class="note">' + esc(rowNote(o)) + '</div></div><div>' + statusTag(o) + '</div><div class="acts"><div class="tot">' + money(o.total) + '</div>' + reorderButton(o) + '<a class="link" href="' + orderHref(o) + '">View order</a></div></div>';
  }
  function ordersNotice() {
    return state.buyer.ordersError ? '<p class="err" role="alert" style="margin:0 0 18px">We couldn’t load your orders right now. Please try again later, or write to <a href="mailto:' + esc(C.shop.contactEmail) + '">' + esc(C.shop.contactEmail) + '</a>.</p>' : '';
  }
  function offerBanner(o) {
    const body = '<div class="c-body"><p class="eye">' + esc(o.eyebrow) + '</p><h2 class="h2">' + esc(o.title) + '</h2><p>' + esc(o.text) + '</p>' + (o.note ? '<p class="note">' + esc(o.note) + '</p>' : '') + (o.link ? '<p><a class="link" href="' + esc(o.link) + '" target="_blank" rel="noopener">Shop now</a></p>' : '') + '</div>';
    return '<div class="ban">' + img(o.image, o.title) + body + '</div>';
  }

  // Small pictures of the items this partner ordered most recently.
  // Each picture opens that product on the website.
  function recentStrip() {
    const seen = new Set(), tiles = [];
    for (const o of state.buyer.orders) {
      for (const i of o.items) {
        if (seen.has(i.sku) || !i.image) continue;
        seen.add(i.sku);
        const inner = '<img src="' + esc(i.image) + '" alt="" loading="lazy"><span class="mt">' + esc(i.title) + '</span><span class="md">' + esc([o.name, o.date ? date(o.date) : ''].filter(Boolean).join(' · ')) + '</span>';
        tiles.push(i.url ? '<a class="mini" href="' + esc(i.url) + '" target="_blank" rel="noopener">' + inner + '</a>' : '<div class="mini">' + inner + '</div>');
        if (tiles.length === 6) break;
      }
      if (tiles.length === 6) break;
    }
    if (!tiles.length) return '';
    return '<h3 class="h3">Recently ordered</h3><div class="minis">' + tiles.join('') + '</div>';
  }

  // ---------- sections ----------
  function dropsSection() {
    if (!state.drops) return '<p class="eye c">What’s new in the studio</p><p class="note c">Loading the latest drops…</p>';
    if (!state.drops.length) return '';
    return '<p class="eye c">What’s new in the studio</p><div class="drops">' + state.drops.map((d, i) =>
      '<div class="drop">' + img(d.image, d.title) + '<div class="c-body"><p class="when' + (i === 0 ? ' now' : '') + '">' + esc(d.label) + (d.date ? ' · ' + esc(d.date) : '') + '</p><h2 class="h2">' + esc(d.title) + '</h2><p class="note">' + esc(d.pieces.slice(0, 4).join(', ')) + '</p><a class="link" href="' + esc(C.shop.siteUrl + '/collections/' + d.handle) + '" target="_blank" rel="noopener">' + (i === 0 ? 'Shop the drop' : 'See the collection') + '</a></div></div>'
    ).join('') + '</div>';
  }
  function duo() {
    const s = C.semiCustom;
    return '<div class="duo"><div class="cta"><p class="eye c">Ready for more?</p><h2 class="h2">Place a new order</h2><div><a class="btn" href="' + esc(C.orderFormUrl) + '" target="_blank" rel="noopener">Order on the wholesale form</a></div></div>' +
      '<div class="cta alt"><p class="eye c">Semi-custom</p><h2 class="h2">' + esc(s.title) + '</h2>' + (s.text ? '<p class="note">' + esc(s.text) + '</p>' : (C.demoMode ? '<p class="tbc">Text to confirm in config.js</p>' : '')) + (s.url ? '<div><a class="btn g" href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.buttonLabel) + '</a></div>' : '') + '</div></div>';
  }
  // ---------- collector tiers ----------
  function tierInfo() {
    const c = C.collector, b = state.buyer;
    const yearAgo = Date.now() - 365 * 864e5;
    const recent = b.orders.filter(o => o.shipped && new Date(o.shippedAt || o.deliveredAt || o.date || 0) >= yearAgo);
    const count = recent.length;
    const spend = recent.reduce((n, o) => n + Number(o.value ? o.value.amount : 0), 0);
    const byId = id => c.tiers.find(t => t.id === id);
    let id = 'studio';
    if (b.tierOverride && byId(b.tierOverride)) id = b.tierOverride;
    else if ((c.atelierMinOrders && count >= c.atelierMinOrders) || (c.atelierMinSpend && spend >= c.atelierMinSpend)) id = 'atelier';
    const idx = c.tiers.findIndex(t => t.id === id);
    const tier = c.tiers[idx], next = c.tiers[idx + 1] || null;
    let filled = 3, line = 'Our highest tier. Thank you for being a Keystone partner.';
    if (id === 'studio') {
      const need = c.atelierMinOrders || 0;
      filled = need ? Math.min(count, need) : 0;
      const left = need - count;
      const parts = [];
      if (need) parts.push(left + ' more shipped order' + (left === 1 ? '' : 's'));
      if (c.atelierMinSpend) parts.push(money({ amount: Math.max(c.atelierMinSpend - spend, 0), currencyCode: 'USD' }) + ' more in orders');
      line = (parts.length ? parts.join(' or ') : 'A little more') + ' to reach ' + next.name.replace(' Partner', '');
      return { tier, next, idx, count, spend, segments: need || 3, filled, line };
    }
    if (id === 'atelier') line = 'Keystone partners are invited by our team' + (c.keystoneSpendHint ? ', usually after ' + money({ amount: c.keystoneSpendHint, currencyCode: 'USD' }) + ' in a year' : '') + '.';
    return { tier, next, idx, count, spend, segments: 3, filled, line };
  }
  function progressBar(t) {
    let bars = '';
    for (let i = 0; i < t.segments; i++) bars += '<div class="seg' + (i < t.filled ? ' on' : '') + '"></div>';
    return '<div class="bar" role="img" aria-label="' + t.filled + ' of ' + t.segments + ' toward the next tier" style="grid-template-columns:repeat(' + t.segments + ',minmax(0,1fr))">' + bars + '</div>';
  }
  function statusCard() {
    const t = tierInfo();
    return '<div class="status"><span class="num" aria-hidden="true">0' + (t.idx + 1) + '</span><p class="eye">Collector status</p><p class="tier">' + esc(t.tier.name) + '</p>' + progressBar(t) +
      '<p class="note">' + esc(t.line) + '</p><div class="links"><a class="link" href="#/collector">Your benefits</a></div></div>';
  }
  function newsletter() {
    return '<form class="news" id="news"><p class="eye c">Partner newsletter</p><h2 class="h2 c">Hear about what matters to your shop</h2><p class="note">New drops, offers and studio news for our retail partners.</p>' +
      '<div class="frm" style="margin-top:18px"><label class="sr" for="nemail">Email</label><input id="nemail" type="email" required value="' + esc(state.buyer.email) + '"><button class="btn s" type="submit">Sign up</button></div><p class="note" id="newsmsg" role="status"></p></form>';
  }

  // ---------- pages ----------
  const pages = {
    home() {
      const b = state.buyer, open = ordersIn();
      const last = b.orders[0];
      const featured = C.offers.find(o => o.featured);
      return header('Home') + '<div class="hero"><div class="who"><p class="eye">Welcome back</p><h1 class="h1 left">' + esc(b.company) + '</h1><p class="partner left">Exclusive partner of The Clearly Collective</p>' + (b.place ? '<p class="place">' + esc(b.place) + '</p>' : '') + '</div>' + statusCard() + '</div>' +
        '<dl class="facts"><div><dt>Open orders</dt><dd>' + open.length + '</dd></div><div><dt>Last order</dt><dd>' + (last ? date(last.date) : '—') + '</dd></div><div><dt>Orders to date</dt><dd>' + b.orders.length + '</dd></div></dl>' +
        '<div class="gap">' + dropsSection() + '</div>' +
        recentStrip() + '<h3 class="h3">In progress</h3>' + ordersNotice() + (open.length ? open.map(orderRow).join('') : '<p class="note">No open orders right now.</p>') +
        duo() +
        (featured ? '<h3 class="h3">For you</h3>' + offerBanner(featured) : '') + newsletter();
    },
    orders() {
      const tab = state.ordersTab, open = ordersIn(), past = ordersPast();
      return header('Orders') + '<h1 class="h1">Orders</h1>' + ordersNotice() + recentStrip() + '<div class="tabs" style="margin-top:34px"><button type="button" data-tab="progress" aria-pressed="' + (tab === 'progress') + '">In progress (' + open.length + ')</button><button type="button" data-tab="past" aria-pressed="' + (tab === 'past') + '">Past orders (' + past.length + ')</button></div>' +
        (tab === 'progress' ? (open.length ? open.map(orderRow).join('') : '<p class="note c">No open orders.</p>') : (past.length ? past.map(pastRow).join('') : '<p class="note c">No past orders yet.</p>')) +
        duo();
    },
    collector(ref) {
      const t = tierInfo(), c = C.collector;
      const cards = c.tiers.map((x, i) => {
        const mine = x.id === t.tier.id, isNext = t.next && x.id === t.next.id;
        return '<div class="tcard' + (mine ? ' mine' : '') + '"><div class="thead"><span class="num" aria-hidden="true">0' + (i + 1) + '</span><p class="when' + (mine ? ' now' : '') + '">' + (mine ? 'Your tier' : isNext ? 'Next tier' : '') + '</p></div><h2 class="h2">' + esc(x.name) + '</h2><p class="req">' + esc(x.requirement) + '</p><ul>' + x.benefits.map(bn => '<li>' + esc(bn) + '</li>').join('') + '</ul></div>';
      }).join('');
      return header('Collector Status') + '<h1 class="h1">Collector status</h1><p class="lede">Our thanks to the partners who carry our work. The more you stock with us, the earlier you see new designs and the more we do together.</p>' +
        '<div class="status wide"><span class="num" aria-hidden="true">0' + (t.idx + 1) + '</span><p class="eye">You are</p><p class="tier">' + esc(t.tier.name) + '</p>' + progressBar(t) + '<p class="note">' + esc(t.line) + '</p><p class="note">' + t.count + ' shipped order' + (t.count === 1 ? '' : 's') + ' in the last 12 months.</p></div>' +
        '<h3 class="h3" id="benefits">Tiers and benefits</h3><div class="tiers">' + cards + '</div>' +
        '<p class="note" style="margin-top:20px">Questions about your tier? Write to <a href="mailto:' + esc(C.shop.contactEmail) + '">' + esc(C.shop.contactEmail) + '</a>.</p>';
    },
    order(ref) {
      const o = state.buyer.orders.find(x => x.key === ref);
      if (!o) return header('Orders') + '<h1 class="h1">Order not found</h1><p class="c"><a class="link" href="#/orders">Back to orders</a></p>';
      const trk = !o.tracking.length && o.carrier && o.shipped ? '<p class="note">Shipped with ' + esc(o.carrier) + '. Tracking will appear here when it’s added.</p>' : o.tracking.length ? o.tracking.map(t => '<div class="row"><div class="id">' + esc(t.company || 'Carrier') + '</div><div>' + esc(t.number || '') + '</div><div class="tot">' + (t.url ? '<a class="link" href="' + esc(t.url) + '" target="_blank" rel="noopener">Track package</a>' : '') + '</div></div>').join('') : '<p class="note">Tracking appears here once your order ships.</p>';
      const dates = [['Shipped', o.shippedAt], ['Expected delivery', o.status === 'Delivered' ? null : o.expectedAt], ['Delivered', o.deliveredAt]]
        .filter(d => d[1]).map(d => '<div><dt>' + d[0] + '</dt><dd>' + date(d[1]) + '</dd></div>').join('');
      const items = o.items.map(i => {
        const pic = i.image ? '<img class="thumb" src="' + esc(i.image) + '" alt="" loading="lazy">' : '<span class="thumb"></span>';
        const name = i.url ? '<a href="' + esc(i.url) + '" target="_blank" rel="noopener">' + esc(i.title) + '</a>' : esc(i.title);
        return '<div class="row item"><div class="it">' + pic + '<div><div class="iname">' + name + '</div><div class="note">' + esc([i.sku, i.size].filter(Boolean).join(' · ')) + '</div></div></div><div>' + (i.qty ? pieceText(i.qty) : '') + '</div><div class="tot">' + (i.total ? money(i.total) : '') + '</div></div>';
      }).join('');
      return header('Orders') + '<p class="c"><a class="link" href="#/orders">Back to orders</a></p><h1 class="h1">' + esc(o.name) + '</h1><p class="lede">' + esc(o.date ? 'Placed ' + date(o.date, true) : 'Date to be confirmed') + ' · ' + statusTag(o) + '</p>' +
        (dates ? '<dl class="facts">' + dates + '</dl>' : '') +
        '<h3 class="h3">Tracking</h3>' + trk + '<h3 class="h3">Items</h3>' + items +
        '<div class="row total"><div class="id">' + (o.pieces ? pieceText(o.pieces) + ' in this order' : 'Total') + '</div><div></div><div class="tot">' + money(o.total) + '</div></div>' +
        '<div class="pan"><p class="eye c">Buy again</p><p class="note">Opens our wholesale order form with these pieces and your details filled in. Review it, change any quantities, then sign and submit.</p>' + reorderButton(o, '') + '</div>';
    },
    offers() {
      return header('Offers') + '<h1 class="h1">Early access and offers</h1>' + C.offers.map(offerBanner).join('');
    },
    faq() {
      const groups = [...new Set(C.faq.map(q => q[0]))];
      return header('Questions') + '<h1 class="h1">Common questions</h1>' + groups.map(g => '<h3 class="h3">' + esc(g) + '</h3>' + C.faq.filter(q => q[0] === g).map(q => '<details class="faq"><summary>' + esc(q[1]) + '</summary><p>' + esc(q[2]) + '</p></details>').join('')).join('') +
        '<p class="note c" style="margin-top:34px">Still need help? Write to <a href="mailto:' + esc(C.shop.contactEmail) + '">' + esc(C.shop.contactEmail) + '</a>.</p>';
    }
  };

  function signInPage(msg) {
    return '<div class="narrow c" style="padding-top:72px">' + brand() + '<h1 class="h1" style="margin-top:56px">Wholesale Portal</h1><p class="lede">Track your orders, see past orders, and reorder. Sign in with the email on your wholesale account and we will send you a one-time code.</p><button type="button" class="btn" data-act="signin">Sign in</button>' + (msg ? '<p class="err" role="alert">' + esc(msg) + '</p>' : '') + '<p class="note" style="margin-top:34px">New here? <a href="' + esc(C.applyUrl) + '" target="_blank" rel="noopener">Apply for a retail partnership</a>.</p></div>';
  }
  function notApprovedPage() {
    return '<div class="narrow c" style="padding-top:72px">' + brand() + '<h1 class="h1" style="margin-top:56px">This email isn’t approved yet</h1><p class="lede">The partner portal is open to approved retail partners only. To request access, please reach out to our team at <a href="mailto:' + esc(C.shop.contactEmail) + '?subject=Partner%20portal%20access">' + esc(C.shop.contactEmail) + '</a> and we’ll be in touch.</p><button type="button" class="btn g" data-act="signout">Sign out</button></div>';
  }


  // ---------- routing ----------
  function render() {
    if (!state.buyer) return;
    if (!state.buyer.approved) { root.innerHTML = notApprovedPage(); return; }
    const h = location.hash.replace(/^#\/?/, '');
    const [page, ref] = h.split('/');
    let html;
    if (page === 'orders' && ref) html = pages.order(decodeURIComponent(ref));
    else html = (pages[page] || pages.home)(ref);
    root.innerHTML = '<div class="pg">' + html + '</div>';
    if (page === 'collector' && ref) { const el = document.getElementById(ref); if (el) el.scrollIntoView(); }
    const names = { home: 'Home', orders: 'Orders', collector: 'Collector Status', offers: 'Offers', faq: 'Questions' };
    document.title = (names[page] || 'Home') + ' · ' + C.shop.name + ' Wholesale';
  }

  async function start() {
    root.innerHTML = '<div class="narrow c" style="padding-top:120px">' + brand() + '<p class="note" style="margin-top:40px">Loading…</p></div>';
    try {
      if (!C.demoMode) {
        if (!C.customerAccount.clientId) { root.innerHTML = signInPage('Setup not finished: add the Client ID in js/config.js.'); return; }
        await window.PortalAuth.handleCallback();
        if (!window.PortalAuth.isSignedIn()) { root.innerHTML = signInPage(); return; }
      }
      state.buyer = await window.PortalData.loadBuyer();
      if (!location.hash || location.hash === '#/') location.hash = '#/home';
      render();
      window.PortalData.loadDrops().then(d => { state.drops = d; render(); }).catch(() => { state.drops = []; render(); });
    } catch (e) {
      console.error(e);
      root.innerHTML = signInPage(e.signedOut ? '' : e.message);
    }
  }

  // ---------- events ----------
  window.addEventListener('hashchange', () => { window.scrollTo(0, 0); render(); });
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-act]');
    if (a && a.dataset.act === 'signin') window.PortalAuth.signIn().catch(err => { root.innerHTML = signInPage(err.message); });
    if (a && a.dataset.act === 'reorder') {
      const o = state.buyer.orders.find(x => x.key === a.dataset.key);
      if (o) window.PortalData.startReorder(o, state.buyer);
    }
    if (a && a.dataset.act === 'signout') { if (C.demoMode) { alert('Sign out is off in demo mode.'); } else window.PortalAuth.signOut(); }
    const t = e.target.closest('[data-tab]');
    if (t) { state.ordersTab = t.dataset.tab; render(); }
  });
  document.addEventListener('submit', async e => {
    if (e.target.id !== 'news') return;
    e.preventDefault();
    const msg = $('#newsmsg');
    const topics = [];
    msg.textContent = 'Signing you up…';
    try { await window.PortalData.subscribe($('#nemail').value, topics); msg.textContent = 'You’re signed up. Thank you.'; }
    catch (err) { msg.textContent = err.message; }
  });

  start();
})();

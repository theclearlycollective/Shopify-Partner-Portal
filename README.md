# TCC Wholesale Portal

A sign-in portal for The Clearly Collective's retail partners. Buyers sign in with Shopify (email plus one-time code), see their real orders and tracking, reorder a whole past order into the store cart, see the latest drops pulled live from your Shopify collections, and sign up for the partner newsletter in Klaviyo.

It is a plain website (HTML, CSS and JavaScript). No server, no build step, no monthly hosting cost. It runs on GitHub Pages.

**Everything you edit lives in `js/config.js`.** Nothing in this repository is a secret. Never put a Shopify Admin API token or a Klaviyo private key anywhere in it.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The page |
| `css/portal.css` | The look |
| `js/config.js` | All settings, text and offers. The only file the team edits |
| `js/auth.js` | Shopify sign-in |
| `js/data.js` | Orders, drops, reorder links and newsletter signup |
| `js/app.js` | The pages and navigation |
| `js/demo.js` | Sample orders shown while `demoMode` is on |

## Updating files

After uploading changed files, open `index.html` on GitHub and change every `?v=9` to the next number (`?v=10`, and so on). This makes browsers load the new files instead of saved copies.

## 1. Put it on GitHub

1. Create a new repository, for example `TCC-Wholesale-Portal`.
2. Upload every file and folder here, keeping the folder structure, including the empty `.nojekyll` file.
3. In the repository go to **Settings → Pages**. Under *Build and deployment*, choose **Deploy from a branch**, branch `main`, folder `/ (root)`, and save.
4. After a minute the portal is live at `https://<your-github-name>.github.io/TCC-Wholesale-Portal/`. It opens in demo mode with sample orders.

## Connect the order sheet

Orders and approval both come from the **TCC Wholesale Orders** sheet:

- **Only approved orders count.** An order counts once its *Status* is
  **Deposit Received, In Production, Shipped or Delivered**. Orders that are
  New, Reviewing, Invoiced, On Hold or Cancelled are ignored by the portal.
  (To change this, edit `APPROVED_STATUSES` at the top of `Code.gs`.)
- **Who is approved.** A partner can use the portal once their email is in the
  *Email* (or *Invoicing Contact*) column of at least one approved order.
  Anyone else who signs in sees "This email isn't approved yet".
- **Orders tab: what they see.** Every row with the same *Store* name shows up
  for everyone at that store, so colleagues with different emails see the
  same orders. Keep the store name spelled the same on every row.
- **Order Lines tab: the items.** Each design, SKU and quantity. Photos and
  product links come from matching the *SKU* to your Shopify products.
- **Status** shows to partners as: Deposit Received → *Confirmed*;
  In Production; Shipped → *In transit*; Delivered.
- **Tracking (optional).** Add a *Tracking Number* column to the Orders tab and
  the portal shows a tracking link. *Shipped Date* and *Delivered Date*
  columns are picked up too if you add them.

Never sent to the portal: phone, carrier account, shipping and merchandising
notes, signatures, resale certificates and Internal Notes.

A small Google Apps Script sits next to the sheet. It checks the partner's
Shopify sign-in and returns only their store's orders. The sheet stays private.

**Set it up once:**

1. Open the TCC Wholesale Orders sheet, then **Extensions → Apps Script**.
2. Delete what's in `Code.gs`, paste in the `Code.gs` file from this project, and click **Save**.
3. Choose `testLookup` in the function menu and click **Run**. Approve the
   permissions it asks for. The log should show Courtney Cox Interiors' orders.
4. Click **Deploy → New deployment**. Type: **Web app**. Execute as: **Me**.
   Who has access: **Anyone**. Click **Deploy** and copy the **Web app URL** (ends in `/exec`).
5. In `js/config.js`, paste that URL into `orders.serviceUrl` and commit.

"Anyone" is needed so the portal can reach the script. It still returns nothing
without a valid Shopify sign-in for an email on an approved order.

**Keeping it working:**

- Don't rename the tabs or the row 1 headers (the order form relies on them too).
- After editing the script, use **Deploy → Manage deployments → Edit → New version**
  so the same URL keeps working.
- If a SKU in the sheet is written differently from Shopify, add it to
  `orders.skuAliases` in `js/config.js`.

## 2. Connect Shopify

You need the **Headless** sales channel (free from the Shopify App Store). Check that it is available on your plan before you start.

1. In Shopify admin, install **Headless** and create a storefront.
2. **Storefront API:** copy the *public access token* into `shop.storefrontToken`. This makes the drops section live.
3. **Customer Account API** settings in the same storefront:
   - Client type: **Public**
   - Callback URI: your exact portal address, for example `https://<your-github-name>.github.io/TCC-Wholesale-Portal/`
   - JavaScript origin: `https://<your-github-name>.github.io`
   - Logout URI: the same portal address
   - Copy the **Client ID** into `customerAccount.clientId` and the **Shop ID** into `customerAccount.shopId`.
4. Under **Settings → Customer accounts**, make sure the store uses the newer customer accounts (sign-in with a one-time code).
5. Set `demoMode: false` in `js/config.js` and commit.

## 3. Connect Klaviyo

1. Klaviyo → **Settings → API keys**: copy the **Public API key / site ID** into `newsletter.klaviyoPublicKey`.
2. Choose the list for partner signups and copy its **list ID** into `newsletter.klaviyoListId`.
3. Each signup also saves the topics the buyer ticked on their profile as `portal_interests`, which you can use to segment.

## 4. Link it from your website

In Shopify admin → **Online Store → Navigation**, add a "Retail partners" link to your footer or main menu pointing to the portal address.

Optional: to use `portal.theclearlycollective.com`, add a `CNAME` file containing that address, set it under **Settings → Pages → Custom domain**, add the CNAME record at your domain provider, and update the Callback URI, JavaScript origin and Logout URI in Shopify to match.

## 5. Approval (who can get in)

Approval now comes from the Orders tab of the order sheet (`approval.mode: 'sheet'`).
The Shopify *Portal approved* field below is only used if you switch the mode to
`'metafield'` or `'either'`.


`approval.mode: 'none'` lets any signed-in customer in. They only ever see their own orders, but they also see the offers page.

To limit the portal to approved partners:

1. Shopify admin → **Settings → Custom data → Customers**: add a True/false metafield with namespace `portal` and key `approved`. Turn on access for customer accounts.
2. Set it to true for approved buyers, by hand or with a Shopify Flow automation (for example: when an order tagged `wholesale` is fulfilled, set this metafield on the customer).
3. Set `approval.mode: 'metafield'` in `js/config.js`.

## 6. Still to fill in (in `js/config.js`)

- `drops[].date`: the Dallas and Chicago dates. The photos and pieces come from Shopify automatically.
- `collector`: the three collector tiers (Studio, Atelier, Keystone) are a proposal. Confirm the names, the Atelier threshold (`atelierMinOrders` and/or `atelierMinSpend`) and the benefits. To make a partner Keystone, add a customer metafield `portal.tier` (single-line text) in Shopify with the value `keystone`, with customer account access turned on.
- `semiCustom`: uses the wording, minimum and timeline from your website's Semi-Custom page. Change it if wholesale partners get different terms.
- `offers`: wording, dates and photos.
- `wholesaleDiscountCode`: see the pricing note below.

## Things to test before launch

These depend on Shopify settings that could not be tested from outside your store:

- **Wholesale pricing in the cart.** "Add entire order to cart" adds the pieces to your normal store cart, which shows retail prices. Shopify's built-in wholesale price lists need the Shopify Plus plan. Options: a wholesale discount code in `wholesaleDiscountCode`, a wholesale pricing app, or keep ordering on the order form.
- **Reorder link.** It uses a Shopify cart link. If a product from an old order has been archived or is out of stock, Shopify may reject the link.
- **Orders need to be in Shopify.** Buyers only see orders that exist in Shopify under their email. Orders placed only through the order form's Google Sheet will not appear.
- **Company name.** The welcome line uses the Company field on the buyer's default address in Shopify, then their name.
- **"In progress".** An order counts as in progress until it has shipped plus `inProgressDaysAfterShipping` days.

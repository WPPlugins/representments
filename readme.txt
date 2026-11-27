=== representments.com for WooCommerce ===
Contributors: representments
Tags: chargebacks, chargeback protection, woocommerce, woopayments, payments
Requires at least: 6.6
Tested up to: 7.1
Requires PHP: 7.4
Stable tag: 0.3.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

See it. Decide it. Fight it. See every WooCommerce chargeback and its deadline for free, and send a response to each one.

== Description ==

representments.com for WooCommerce shows every chargeback on your store, the card brand behind it and the date your response is due, without leaving WP admin. Your chargeback rate per card brand and its trend over time sit on the same screen. All of that is free, and on WooPayments those figures are worked out on your own site.

Decide tells you when a chargeback isn't worth fighting. Fight writes the response, built for its reason code and your order. You send each one through WooPayments yourself when you press send. Both are a paid service that runs on representments.com, so the free screens never depend on them. You pay one flat monthly price set by your store's average order value, and you keep everything you win.

Marlo, your chargeback assistant, sits in the corner of the screens. Tap ⓘ on a section and Marlo explains the figures there, using your store's own numbers. Marlo opens by itself only to welcome you on your first visit, when a chargeback is 24 hours from its deadline, when new chargebacks have come in since your last visit, and once to tell you what Fight does if you open Fight on a plan without it, and the Don't open by itself switch stops that. The record of your visits and of what Marlo has told you is kept in your WordPress database, never leaves your site, and is removed when you delete the plugin.

The plugin reads chargebacks from WooPayments. It also reads your store's time zone setting, so dates show in your store's time, and on the Decide and Fight plans it sends that setting with your chargeback records.

== Installation ==

1. Install and activate WooCommerce and WooPayments.
2. Install and activate this plugin.
3. Open WooCommerce, then Chargebacks. The free screens work straight away and send nothing outside your site.
4. For Decide or Fight, open Plans, press Connect this store, and choose a plan.

Connecting needs your site on https at a public address, because representments.com calls it back once to confirm you control it.

== Pricing ==

Measure is free. Decide and Fight are priced by your store's average order value. Stores outside US dollars are placed in a band at a monthly exchange rate and charged in US dollars. Fair use applies.

* Average order under $100: Decide $19 a month, Fight $49 a month
* $100 to $500: Decide $39 a month, Fight $99 a month
* Over $500: Decide $79 a month, Fight $199 a month

Annual billing is 10 times the monthly price. The plugin shows your exact price before checkout. Plans are billed by ANDAMENTO LLC (Andamento Advisors).

== External services ==

The free screens send nothing outside your site. The plugin contacts the representments.com service, at apps.representments.com, only after you press Connect this store, and only for the actions below. The service is run by ANDAMENTO LLC (Andamento Advisors). Terms: https://representments.com/terms. Privacy policy: https://representments.com/privacy.

Before you connect, you tick a box to agree to the terms. When you connect, the plugin sends your site address, the email of the admin who connects, your WooPayments account id, so no other site can take over this connection, the version of the terms you agreed to, and a partner code if you typed one. The service then calls your site back once, at its representments/v1/connect/verify route, to confirm the request came from it.

Once connected, the plugin sends your store's average order value over 90 days and its currency every day, each time your screens load, when you open checkout, and each time WooPayments tells your site about a chargeback. That one number and one code set your price band and let the service tell you 30 days before a band changes. Checkout and the billing portal are hosted by Stripe and open in your browser. Stripe's terms are at https://stripe.com/legal and its privacy policy at https://stripe.com/privacy.

On the Decide and Fight plans, opening your screens sends your WooPayments chargeback records, including the customer's name, email and billing address on each, to representments.com so the service can compute your recommendations. It also sends your monthly settled totals, your recent orders' amount, date, customer id and checkout IP, and for each chargeback up to five product titles from its order and a customer key hashed on your site. These are processed for that request and not stored.

On the Fight plan, opening a chargeback sends that chargeback, its charge and its order, including the customer's name, email, addresses, checkout IP, items and tracking, so a response can be written. Opening the Fight list sends only what the list shows for each open chargeback: its id, amount, currency, reason and reason code, status, dates, card brand, and charge and payment ids. It sends no customer name, email, address or IP and no order details. Text you type is scanned for full card numbers on your site and again on the service. You can attach JPEG or PNG images, 4 MB in all, and your site checks that each file's contents match its type before anything is sent. Anything typed that holds a card number is refused. Images are not read. When a chargeback you sent a response to closes, the plugin sends that chargeback as WooPayments reports it, including its outcome. When a chargeback you sent a response to closes, its result is recorded without customer details and added to the win rates we learn from across stores. A chargeback you did not send a response to is not counted. When a chargeback closes that you did not send a response to, such as one you accepted, the plugin sends only what the Fight list shows for it, with its outcome and whether it is a live or test chargeback, and no customer or order details. Before it sends the result of a chargeback you did not send a response to, the plugin makes one signed check of your plan with the service; it sends nothing about the chargeback in that check.

Once connected, a new chargeback or a close deadline sends its amount, currency and deadline, so the service can email you.

Deleting the plugin tells the service, which stops billing at the end of the period you paid for and deletes your store's data 30 days later. The plugin tries three times. If the service cannot be reached, billing does not stop on its own, so write to hello@representments.com and we will stop it.

The monthly exchange rate is read by the service from Frankfurter (https://frankfurter.dev). Your site does not contact it.

The plugin also calls WooPayments' own routes on your site, to read chargebacks and to submit a response when you press send.

== Source code ==

The admin screen in assets/app.js is built, unminified, with esbuild and Tailwind from the TypeScript in this plugin's source/ folder. source/README.txt names every open-source package in the bundle with its version, and source/scripts/woo/build-plugin.ts is the build script.

The fonts in assets/fonts are Newsreader and Geist, both under the SIL Open Font License 1.1, whose text ships beside them.

== Frequently Asked Questions ==

= Which gateways does it read? =

WooPayments. PayPal Payments records no chargeback the plugin can read.

= What if my store uses the WooCommerce Stripe Gateway? =

Then your chargebacks are in your Stripe account, which this plugin does not read. representments.com for Stripe works there directly: https://marketplace.stripe.com/apps/predispute

= Can I change a response after sending it? =

No. Card networks accept one response per chargeback. Nothing is sent until you press send, and the plugin asks first.

== Changelog ==

= 0.3.0 =
* Connect this store now asks you to tick a box agreeing to the terms first, and sends the version you agreed to.
* On the Fight plan, when a chargeback closes that you did not send a response to, such as one you accepted, its result is sent with no customer details and is not counted as a win or a loss.

= 0.2.9 =
* Marlo opens by itself once to tell you what Fight does, when you open Fight on a plan without it. The Don't open by itself switch stops that.

= 0.2.8 =
* Marlo, your chargeback assistant, explains the figures on each screen when you tap ⓘ, using your store's own numbers.
* Marlo speaks first on your first visit, when a chargeback is 24 hours from its deadline, and when new chargebacks have come in since your last visit. The Don't open by itself switch stops that.
* What Marlo has told you is kept on your site and is removed when you delete the plugin.

= 0.2.7 =
* Removed the optional automatic filing. Responses are sent only when you press Send.

Older releases are listed in changelog.txt.

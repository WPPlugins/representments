=== representments.com for WooCommerce ===
Contributors: representments
Tags: chargeback, woocommerce, woocommerce-payments, payments
Requires at least: 6.6
Tested up to: 7.1
Requires PHP: 7.4
Stable tag: 0.4.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Chargeback rules built by payments and fraud experts. See every WooCommerce chargeback free, then fight the ones worth fighting.

== Description ==

A payments and fraud consultancy with enterprise chargeback experience, building on WooPayments so every Woo merchant can answer chargebacks the way the largest merchants do.

= What you get =

* **Expert rules.** Written by payments and fraud experts for every reason code, and kept current as card networks change.
* **Free view of every chargeback.** Each open chargeback listed by its deadline, plus your chargeback rate for each card network.
* **Decide.** Fight or accept each chargeback, with the reason.
* **Fight.** Writes the response, holds back one that falls short, and sends it through WooPayments when you confirm.
* **Marlo, your chargeback assistant.** Explains every figure using your store's own numbers, and tells you when a deadline is close or you have won.
* **One flat monthly price.** You keep everything you win.

It works in WP admin, under WooCommerce > Chargebacks. The free screens work out their figures on your own site from your WooPayments and order records.

== Installation ==

1. Install and activate WooCommerce and WooPayments.
2. Install and activate this plugin.
3. Open WooCommerce, then Chargebacks. The free screens work straight away and send nothing outside your site.
4. For Decide or Fight, open Plans, press Connect this store, and choose a plan.

Connecting needs your site on https at a public address, because representments.com calls it back once to confirm you control it.

== Pricing ==

Measure is free. Decide and Fight each have one monthly price, set by your store's average order value and charged in US dollars. A store that sells in another currency is placed in a band at a monthly exchange rate, and a store with no order history starts in the under $100 band. Fight includes Decide and Measure. Fair use applies.

* Average order under $100: Decide $19 a month, Fight $49 a month
* $100 to $500: Decide $39 a month, Fight $99 a month
* Over $500: Decide $79 a month, Fight $199 a month

Yearly billing is 10 times the monthly price. The plugin shows your exact price before checkout. Plans are billed by ANDAMENTO LLC.

== External services ==

The free screens send nothing outside your site. After you press Connect this store, the plugin uses the representments.com service at apps.representments.com, run by ANDAMENTO LLC (Andamento Advisors). Terms: https://representments.com/terms. Privacy policy: https://representments.com/privacy.

* Connecting sends your site address, the email of the admin who connects and your WooPayments account id. The service calls your site back once to confirm the request came from it.
* To set your price band, the plugin sends your store's average order value over 90 days and its currency every day, each time your screens load, when you open checkout and each time WooPayments tells your site about a chargeback.
* On Decide and Fight, opening your screens or a chargeback sends your chargeback, order and customer records (names, emails, addresses, checkout IP, items and tracking) so the service can make recommendations and write responses. Images you attach are sent too. Anything typed that holds a card number is refused.
* When a chargeback you sent a response to closes, its result is recorded without customer details and added to the win rates we learn from across stores. A chargeback you did not send a response to is not counted. Before it sends the result of a chargeback you did not send a response to, the plugin makes one signed check of your plan with the service; it sends nothing about the chargeback in that check.
* A new chargeback or a close deadline sends its amount, currency and deadline, so the service can email you.
* Checkout and the billing portal are hosted by Stripe: https://stripe.com/legal and https://stripe.com/privacy.
* Deleting the plugin stops billing at the end of the period you paid for, and the service deletes your store's data 30 days later. If the service cannot be reached, billing does not stop on its own, so write to hello@representments.com.

== Source code ==

The admin screen in assets/app.js is built, unminified, with esbuild and Tailwind from the TypeScript in this plugin's source/ folder. source/README.txt names every open-source package in the bundle with its version, and source/scripts/woo/build-plugin.ts is the build script.

The fonts in assets/fonts are Newsreader and Geist, both under the SIL Open Font License 1.1, whose text ships beside them.

assets/marlo/rive.wasm is from @rive-app/canvas-lite 2.50.0 (MIT), unmodified.

== Frequently Asked Questions ==

= Where do the screens appear? =

The screens are under WooCommerce > Chargebacks in WP admin. They fill from WooPayments, so WooPayments must be active. The free screens work without connecting to the representments.com service.

= Which gateways does it read? =

It reads WooPayments only. PayPal Payments records no chargeback the plugin can read.

= What if my store uses the WooCommerce Stripe Gateway? =

Then your chargebacks are in your Stripe account, which this plugin does not read. representments.com for Stripe works there directly: https://marketplace.stripe.com/apps/representments-com

= Does the free plan send anything off my site? =

The free screens work out their figures on your site and send nothing outside it. The plugin contacts the representments.com service only after you press Connect this store on the Plans screen.

= Can I change a response after sending it? =

Card networks accept one response per chargeback, so a response cannot be changed once it is sent. The plugin asks you to confirm before it sends.

== Changelog ==

= 0.4.0 =
* Marlo is now animated, in the corner of each screen and in his office when you open his panel. He files each response Fight sends.
* Marlo tells you when you have won a chargeback since your last visit.
* Tap the purple dot after a title, which replaces ⓘ, and Marlo explains the figures there.
* The plans now say Fight writes a response for each chargeback you choose to fight. The readme is rewritten.

Older releases are listed in changelog.txt.

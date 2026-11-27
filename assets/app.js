"use strict";
(() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __esm = (fn, res) => function __init() {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  };
  var __commonJS = (cb, mod) => function __require() {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));
  var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

  // <define:process.env>
  var init_define_process_env = __esm({
    "<define:process.env>"() {
    }
  });

  // wp-react:react
  var require_react = __commonJS({
    "wp-react:react"(exports, module) {
      init_define_process_env();
      module.exports = window.React;
    }
  });

  // wp-react:react-dom/client
  var require_client = __commonJS({
    "wp-react:react-dom/client"(exports, module) {
      init_define_process_env();
      module.exports = window.ReactDOM;
    }
  });

  // wp-react:react/jsx-runtime
  var require_jsx_runtime = __commonJS({
    "wp-react:react/jsx-runtime"(exports, module) {
      init_define_process_env();
      module.exports = window.ReactJSXRuntime;
    }
  });

  // src/woo-app/main.tsx
  init_define_process_env();
  var import_react24 = __toESM(require_react());
  var import_client = __toESM(require_client());

  // src/woo-app/data.ts
  init_define_process_env();

  // src/lib/ratio-radar/measure.ts
  init_define_process_env();

  // src/lib/ratio-radar/payments-core/brand-rates.ts
  init_define_process_env();
  var RELIABLE_MIN_SETTLED_TXNS = 100;
  var CHARGEBACK_STATUSES = /* @__PURE__ */ new Set(["open", "won", "lost", "accepted"]);
  var NETWORKS = ["visa", "mastercard", "amex", "discover"];
  var MIN_BRAND_DISPUTES = 5;
  function brandRates(disputes, volume, month) {
    const mix = volume.byNetwork ?? {};
    const counted = disputes.filter(
      (d) => d.openedAt.startsWith(month) && CHARGEBACK_STATUSES.has(d.status)
    );
    const split = (list2) => ({
      fraud: list2.filter((x) => x.category === "fraud").length,
      nonFraud: list2.filter((x) => x.category !== "fraud").length
    });
    const branded = NETWORKS.reduce((a, n) => a + (mix[n] ?? 0), 0);
    let settled = branded;
    let denominatorSource = "brand_specific";
    if (volume.settledCount > settled) {
      settled = volume.settledCount;
      denominatorSource = "all_card_proxy";
    }
    if (settled === 0 && (volume.settledCountAllCard ?? 0) > 0) {
      settled = volume.settledCountAllCard;
      denominatorSource = "all_gateway_proxy";
    }
    const settledWithoutBrand = Math.max(0, settled - branded);
    const brands = NETWORKS.map((network2) => {
      const brandSettled = mix[network2] ?? 0;
      const own = counted.filter((d) => d.network === network2);
      const status = brandSettled === 0 ? "no_settled_sales" : brandSettled < RELIABLE_MIN_SETTLED_TXNS ? "too_few_settled" : own.length > 0 && own.length < MIN_BRAND_DISPUTES ? "too_few_disputes" : "rated";
      return {
        network: network2,
        disputes: own.length,
        numerator: split(own),
        settled: brandSettled,
        pointBps: status === "rated" ? own.length / brandSettled * 1e4 : null,
        status,
        share: settled > 0 ? brandSettled / settled : 0,
        thin: status !== "rated",
        denominatorSource: "brand_specific"
      };
    }).sort(
      (a, b) => b.share - a.share || NETWORKS.indexOf(a.network) - NETWORKS.indexOf(b.network)
    );
    const assumptions = [
      "This counts the chargebacks your store records, against every card sale that settled in the month. Fraud reports that never became a chargeback are not in it, and disputes settled before one was filed are not either. The Calculations page sets out every step."
    ];
    if (denominatorSource === "all_card_proxy" && settledWithoutBrand > 0) {
      assumptions.push(
        `${settledWithoutBrand.toLocaleString("en-US")} of the sales that settled this month came through without a card brand attached. They count toward your store rate and sit under none of the brand rates.`
      );
    }
    if (denominatorSource === "all_gateway_proxy") {
      assumptions.push(
        "Your payment provider reported no settled volume for this period, so your settled card sales across every gateway stand in as the denominator until that volume accrues."
      );
    }
    if (settled > 0 && settled < RELIABLE_MIN_SETTLED_TXNS) {
      assumptions.push(
        `Too little volume has settled for a rate that means anything, so your counts are here and no percentage is. The rate appears once ${RELIABLE_MIN_SETTLED_TXNS} transactions have settled.`
      );
    }
    return {
      brands,
      blended: settled > 0 ? {
        disputes: counted.length,
        numerator: split(counted),
        settled,
        pointBps: counted.length / settled * 1e4,
        thin: settled < RELIABLE_MIN_SETTLED_TXNS,
        denominatorSource
      } : null,
      disputes: counted.length,
      numerator: split(counted),
      settled,
      denominatorSource,
      assumptions,
      settledWithoutBrand,
      disputesWithInferredBrand: counted.filter(
        (d) => d.networkSource === "reason_code"
      ).length
    };
  }

  // src/lib/ratio-radar/payments-core/errors.ts
  init_define_process_env();
  var InsufficientDataError = class extends Error {
    constructor(message, read = null) {
      super(message);
      __publicField(this, "kind", "insufficient_data");
      /** Absent when the volume read never reported a census. */
      __publicField(this, "read");
      this.name = "InsufficientDataError";
      this.read = read;
    }
  };
  var UnreadablePaymentsError = class extends Error {
    constructor(message, methods = []) {
      super(message);
      __publicField(this, "kind", "unreadable_payments");
      __publicField(this, "methods");
      this.name = "UnreadablePaymentsError";
      this.methods = methods;
    }
  };

  // src/lib/ratio-radar/data-access.ts
  init_define_process_env();
  function withheld(problems, read, leaves) {
    const problem = problems.find((p) => p.read === read);
    if (!problem) return false;
    if (problem.status === "failed") return true;
    return problem.fields.some(
      (path) => path.split(".").some((segment) => leaves.includes(segment))
    );
  }
  function computeDataAccess(problems) {
    return {
      // Either key being withheld is enough. The detector groups on customer
      // and IP together, so losing one leaves it half-blind, and a half-blind
      // check has not earned the word "nothing".
      cardTestingBlocked: withheld(problems, "detection", ["clientIp", "customer"]),
      bankIdentityBlocked: withheld(problems, "disputes", ["bin", "paymentDetails"])
    };
  }

  // src/lib/ratio-radar/open-disputes.ts
  init_define_process_env();

  // src/lib/ratio-radar/payments-core/answered.ts
  init_define_process_env();
  var ANSWERED_PLATFORM_STATUSES = ["under_review", "warning_under_review"];
  var SHOPIFY = "shopify_payments";
  function isAnsweredPlatformStatus(status) {
    return status != null && ANSWERED_PLATFORM_STATUSES.includes(status);
  }
  function isAnswered(d) {
    if (d.evidenceSentOn) return true;
    return d.processor !== SHOPIFY && isAnsweredPlatformStatus(d.platformStatus);
  }
  function needsResponse(d) {
    return (d.status === "open" || d.status === "inquiry") && !isAnswered(d);
  }

  // src/lib/ratio-radar/open-disputes.ts
  function awaitingResponse(d) {
    return needsResponse(d);
  }

  // src/lib/ratio-radar/measure.ts
  async function computeMeasure(store, adapter, opts) {
    const asOfMonth = opts.asOf.slice(0, 7);
    const months = [0, 1, 2, 3, 4].map((d) => addMonths(asOfMonth, -d));
    const [rawDisputes, volumes] = await Promise.all([
      adapter.fetchDisputes(`${months[4]}-01`),
      adapter.fetchMonthlyVolumes(months)
    ]);
    const localProblems = [];
    let disputes = rawDisputes;
    try {
      disputes = await store.resolveIssuers(rawDisputes);
    } catch (err) {
      localProblems.push({
        read: "issuers",
        status: "failed",
        detail: (err instanceof Error ? err.message : String(err)).slice(0, 300),
        fields: []
      });
    }
    await store.upsertDisputeSnapshots(disputes);
    await store.upsertVolumeSnapshots(adapter.processor, volumes);
    const allDisputes = await store.readDisputeSnapshots();
    const allVolumes = await store.readVolumeSnapshots(adapter.processor);
    const allCardByMonth = new Map(volumes.map((v) => [v.month, v.settledCountAllCard ?? v.settledCount]));
    const volByMonth = new Map(
      allVolumes.map((v) => [v.month, { ...v, settledCountAllCard: allCardByMonth.get(v.month) ?? v.settledCountAllCard }])
    );
    const { currentMonth, partialMonth, anchorHasVolume } = pickGaugeAnchor(months, volByMonth);
    if (!anchorHasVolume) {
      await store.recordReadHealth([...adapter.readProblems?.() ?? [], ...localProblems]);
      throw emptyStateError(currentMonth, adapter.volumeCensus?.() ?? null);
    }
    const brands = brandRates(allDisputes, volByMonth.get(currentMonth) ?? emptyVolume(currentMonth), currentMonth);
    if (partialMonth) {
      brands.assumptions.push(
        "This figure is month-to-date. The last complete month had no settled volume, so it reflects the current month so far and firms up as the month closes."
      );
    }
    if (allDisputes.some((d) => !d.openedAt.startsWith(currentMonth))) {
      brands.assumptions.unshift(
        `Each calendar month is measured on its own, so this reads ${currentMonth} only. Disputes opened in other months count toward their own month's figure and appear in the dispute view.`
      );
    }
    const readProblems = [...adapter.readProblems?.() ?? [], ...localProblems];
    await store.recordReadHealth(readProblems);
    const dataAccess = computeDataAccess(readProblems);
    for (const estimate of ratioRows(brands, currentMonth)) await store.saveRatioComputation(estimate, void 0);
    const rateHistory = await store.readRatioHistory("store");
    return {
      tier: "free",
      // Same filter as syncAndCompute: Measure lists every open dispute and
      // inquiry, soonest due first, on the free plan too.
      openDisputes: allDisputes.filter(awaitingResponse),
      disputes: allDisputes,
      month: currentMonth,
      partialMonth,
      brands,
      rateHistory,
      playbook: null,
      evidence: null,
      ledger: null,
      outcome: null,
      doubleDips: null,
      protectByOrder: null,
      cardTesting: null,
      fraudPrevented: null,
      gatewayExposure: null,
      dataAccess,
      bankIdentityAvailable: adapter.bankIdentityAvailable ?? true,
      ipIdentityAvailable: adapter.ipIdentityAvailable ?? true,
      alertsFired: []
    };
  }
  function addMonths(month, delta) {
    const [y, m] = month.split("-").map(Number);
    const total = y * 12 + (m - 1) + delta;
    return `${Math.floor(total / 12)}-${String(total % 12 + 1).padStart(2, "0")}`;
  }
  function ratioRows(brands, month) {
    const rows = [];
    const row = (brand, bps, numerator, denominator, denominatorSource) => ({
      brand,
      month,
      // One number, not a band. A range would invite the reader to pick an end
      // of it, and this is a calculation over the store's own data rather than
      // an estimate of somebody else's figure. The columns are kept because the
      // table has held them since M2.
      pointBps: bps,
      lowBps: bps,
      highBps: bps,
      numerator,
      denominator,
      denominatorSource,
      reliable: denominator >= RELIABLE_MIN_SETTLED_TXNS,
      assumptions: brands.assumptions
    });
    if (brands.blended) {
      rows.push(
        row(
          "store",
          brands.blended.pointBps,
          brands.blended.numerator,
          brands.blended.settled,
          brands.blended.denominatorSource
        )
      );
    }
    for (const b of brands.brands) {
      if (b.pointBps == null) continue;
      rows.push(
        row(b.network, b.pointBps, b.numerator, b.settled, b.denominatorSource)
      );
    }
    return rows;
  }
  function pickGaugeAnchor(months, volByMonth) {
    const hasVolume = (m) => {
      const v = volByMonth.get(m);
      if (!v) return false;
      return (v.settledCount ?? 0) > 0 || (v.settledCountAllCard ?? 0) > 0 || Object.values(v.byNetwork ?? {}).some((n) => (n ?? 0) > 0);
    };
    const anchorFromInProgress = !hasVolume(months[1]) && hasVolume(months[0]);
    const currentMonth = anchorFromInProgress ? months[0] : months[1];
    return {
      currentMonth,
      partialMonth: anchorFromInProgress,
      priorMonth: anchorFromInProgress ? months[1] : months[2],
      anchorHasVolume: hasVolume(currentMonth)
    };
  }
  function emptyStateError(month, census) {
    if (census && census.settlements > 0 && census.countable === 0) {
      const methods = [...new Set(census.labels.filter((l) => l.trim().length > 0))].slice(0, 5);
      return new UnreadablePaymentsError(
        `${census.settlements} settlement(s) over ${census.months.length} month(s) and none carried a card brand we can read${methods.length ? `: ${methods.join(", ")}` : ""}`,
        methods
      );
    }
    return new InsufficientDataError(
      `no settled card volume for ${month}` + (census ? ` (${census.ordersScanned} orders scanned, ${census.settlements} settlements)` : ""),
      census ? { months: [...census.months], ordersScanned: census.ordersScanned, settlements: census.settlements } : null
    );
  }
  function emptyVolume(month) {
    return { month, settledCount: 0, settledCountAllCard: 0, settledAmountCents: 0 };
  }

  // src/lib/ratio-radar/store/memory-store.ts
  init_define_process_env();

  // src/lib/ratio-radar/db/snapshots.ts
  init_define_process_env();
  function toDisputeRow(rrMerchantId, d) {
    return {
      rr_merchant_id: rrMerchantId,
      processor: d.processor,
      dispute_id: d.id,
      network: d.network,
      reason_code: d.reasonCode,
      category: d.category,
      amount_cents: d.amountCents,
      currency: d.currency,
      status: d.status,
      opened_at: d.openedAt,
      issuer_bin: d.issuerBin ?? null,
      issuer_name: d.issuerName ?? null,
      order_id: d.orderId ?? null,
      payment_intent_id: d.paymentIntentId ?? null,
      // `?? null` maps an absent flag to unknown. Never `?? false`: that would
      // assert the sale was online on no evidence, and against a CNP denominator
      // that understates the ratio.
      card_present: d.cardPresent ?? null,
      evidence_due_by: d.evidenceDueBy ?? null,
      // Written only when the platform supplied the field (Shopify always does,
      // null until evidence goes in). Stripe's adapter reads no sent date, so
      // its sync leaves the column alone: the date our own Send saved
      // (markSnapshotAnswered) survives the next sync instead of being wiped.
      // A new row with no value reads null, not filed, the safe direction.
      ...d.evidenceSentOn !== void 0 ? { evidence_sent_on: d.evidenceSentOn } : {},
      // `?? null`: no platform time means never purged, the safe direction.
      decided_at: d.decidedAt ?? null,
      // Both adapters always set this, so `?? null` is for the hand-built
      // dispute (fixtures, tests) rather than for either live path.
      network_source: d.networkSource ?? null,
      // Named only when true, so a real merchant's sync never mentions the
      // column. If this code deploys before migration 20260919120000 is
      // applied, a chunk holding a test dispute names a column the database
      // lacks; upsertDisputeSnapshots catches that one error, drops the flag
      // and retries, so the sync still succeeds. The TEST label and watermark
      // simply do not appear until the migration lands. (The bulk upsert sends
      // the union of keys across a chunk, so a chunk holding one test dispute
      // writes null for the others, which reads the same.)
      ...d.test === true ? { is_test: true } : {},
      // Stage 0 facts. Null means the platform did not say. Written on every row;
      // before migration 20261113184509 is applied, upsertDisputeSnapshots drops
      // them and retries, so the sync still succeeds.
      platform_status: d.platformStatus ?? null,
      products: d.products && d.products.length > 0 ? d.products : null,
      delivered_at: d.deliveredAt ?? null,
      customer_key: d.customerKey ?? null
    };
  }
  function fromDisputeRow(row) {
    if (!row.network) return null;
    return {
      id: row.dispute_id,
      processor: row.processor,
      network: row.network,
      reasonCode: row.reason_code ?? "unknown",
      category: row.category ?? "non_fraud",
      amountCents: row.amount_cents ?? 0,
      currency: row.currency ?? "USD",
      openedAt: row.opened_at ?? "",
      status: row.status,
      issuerBin: row.issuer_bin,
      issuerName: row.issuer_name,
      orderId: row.order_id,
      // Rows written before the column existed read back null, which is the
      // honest answer for them: unknown, and counted.
      cardPresent: row.card_present ?? null,
      // Rows written before the column existed read back null: no deadline
      // known, which is what the fight queue then shows (nothing).
      evidenceDueBy: row.evidence_due_by ?? null,
      // Same for the filing stamp. A row written before migration
      // 20260907205017 reads back null — not filed, as far as we know — and
      // corrects itself on the next sync, which reads the field from the
      // platform again. No backfill can invent a fact that was never stored.
      evidenceSentOn: row.evidence_sent_on ?? null,
      decidedAt: row.decided_at ?? null,
      // Same for the brand route: a row from before the column reads back null,
      // meaning "not recorded", and is counted as neither route.
      networkSource: row.network_source ?? null,
      test: row.is_test ?? null,
      platformStatus: row.platform_status ?? null,
      products: row.products ?? null,
      deliveredAt: row.delivered_at ?? null,
      customerKey: row.customer_key ?? null
    };
  }
  var STAGE0_COLUMNS = ["platform_status", "products", "delivered_at", "customer_key"];
  var OPTIONAL_COLUMNS = ["is_test", ...STAGE0_COLUMNS];

  // src/lib/ratio-radar/store/memory-store.ts
  function memoryStore(rrMerchantId = "demo-in-memory") {
    const disputes = /* @__PURE__ */ new Map();
    const volumes = /* @__PURE__ */ new Map();
    const prescriptions = /* @__PURE__ */ new Map();
    const ratios = /* @__PURE__ */ new Map();
    const ledgers = /* @__PURE__ */ new Map();
    let nextRowId = 1;
    const disputeKey = (processor, disputeId) => `${processor} ${disputeId}`;
    return {
      rrMerchantId,
      // The demo's disputes carry `issuerName` directly and no BIN, so the real
      // resolver returns at its no-BIN guard without issuing a query. Standing
      // in for it here keeps that true with no network client in reach.
      async resolveIssuers(input) {
        return input;
      },
      async upsertDisputeSnapshots(input) {
        for (const d of input) {
          const row = toDisputeRow(rrMerchantId, d);
          const key = disputeKey(row.processor, row.dispute_id);
          const existing = disputes.get(key);
          disputes.set(key, { ...row, id: existing?.id ?? `mem_${nextRowId++}` });
        }
      },
      async upsertVolumeSnapshots(processor, input) {
        for (const v of input) {
          volumes.set(`${processor} ${v.month}`, {
            processor,
            month: v.month,
            settled_count: v.settledCount,
            settled_amount_cents: v.settledAmountCents,
            by_network: v.byNetwork ?? {},
            // Absent stays absent: a null CNP split means in-person and online
            // could not be separated, which is not a zero.
            cnp: v.cnp ?? null
          });
        }
      },
      async readDisputeSnapshots() {
        const rows = [...disputes.values()].sort(
          (a, b) => (a.opened_at ?? "").localeCompare(b.opened_at ?? "") || a.id.localeCompare(b.id)
        );
        const out = [];
        for (const row of rows) {
          const d = fromDisputeRow(row);
          if (d) out.push(d);
        }
        return out;
      },
      async readVolumeSnapshots(processor) {
        return [...volumes.values()].filter((v) => !processor || v.processor === processor).sort((a, b) => a.month.localeCompare(b.month)).map((v) => ({
          month: v.month,
          settledCount: v.settled_count,
          settledAmountCents: v.settled_amount_cents,
          byNetwork: v.by_network,
          cnp: v.cnp ?? void 0
          // settledCountAllCard is deliberately absent: no column holds it,
          // and the pipeline re-enriches the read-back from the volumes it
          // just fetched. Returning it would hide that step from the demo.
        }));
      },
      async readDisputeRowIds() {
        return new Map([...disputes.values()].map((r) => [r.dispute_id, r.id]));
      },
      async replacePrescriptions(generatedAt, items) {
        for (const { disputeSnapshotId, prescription } of items) {
          prescriptions.set(disputeSnapshotId, {
            disputeSnapshotId,
            generatedAt,
            prescription
          });
        }
      },
      async readPrescriptionActions() {
        const byRowId = new Map(
          [...disputes.values()].map((r) => [r.id, r.dispute_id])
        );
        const out = /* @__PURE__ */ new Map();
        for (const row of prescriptions.values()) {
          const disputeId = byRowId.get(row.disputeSnapshotId);
          if (disputeId) out.set(disputeId, row.prescription.action);
        }
        return out;
      },
      // Nothing in the pipeline reads the ledger row back, so the demo needs
      // only to accept it. Held rather than dropped so a future reader finds
      // what a merchant's would.
      async saveLedger(input) {
        ledgers.set(input.month, input);
      },
      // The config baseline, not the cross-merchant ledger.
      //
      // The demo store is fabricated. Calibrating it against the letters
      // business's real outcomes does not make it truer, and it moved the demo
      // underneath a screen snapshot built on the baseline, so the snapshot
      // could never catch a prior-driven change. The merchant path is untouched
      // and still reads the ledger.
      async ledgerWinPriors(fallback) {
        return fallback;
      },
      async saveRatioComputation(estimate, policies) {
        ratios.set(`${estimate.brand} ${estimate.month}`, { estimate, policies });
      },
      async readRatioHistory(brand) {
        return [...ratios.values()].filter((r) => r.estimate.brand === brand).sort((a, b) => a.estimate.month.localeCompare(b.estimate.month)).filter((r) => r.estimate.denominator >= RELIABLE_MIN_SETTLED_TXNS).map(
          (r) => ({
            month: r.estimate.month,
            pointBps: r.estimate.pointBps,
            lowBps: r.estimate.lowBps,
            highBps: r.estimate.highBps
          })
        );
      },
      // Nothing reads health back inside the pipeline; the bundle's `dataAccess`
      // comes from the adapter's own report. Recording it here would be a write
      // with no reader.
      async recordReadHealth() {
      }
    };
  }

  // src/lib/ratio-radar/woocommerce/adapter.ts
  init_define_process_env();

  // src/lib/ratio-radar/stripe/map-dispute.ts
  init_define_process_env();

  // src/lib/ratio-radar/ingest/card-brand.ts
  init_define_process_env();
  function brandToNetwork(brand) {
    const b = (brand ?? "").trim().toLowerCase();
    if (b === "visa") return "visa";
    if (b.includes("mastercard") || b === "master card") return "mastercard";
    if (b.includes("american express") || b === "american_express" || b === "amex") return "amex";
    if (b.includes("discover")) return "discover";
    return null;
  }
  function inferNetwork(networkReasonCode) {
    const code = (networkReasonCode ?? "").trim().toUpperCase();
    if (!code) return null;
    if (/^\d{1,2}\.\d{1,2}(\.\d{1,2})?$/.test(code)) return "visa";
    if (/^48\d{2}$/.test(code) || /^63\d{2}$/.test(code)) return "mastercard";
    if (/^[A-Z]\d{2}$/.test(code)) return "amex";
    if (/^[A-Z]{2}\d{0,2}$/.test(code)) return "discover";
    return null;
  }

  // src/lib/ratio-radar/stripe/ce3-eligibility.ts
  init_define_process_env();
  function readCe3Eligibility(raw) {
    const block = raw?.evidence_details?.enhanced_eligibility?.visa_compelling_evidence_3 ?? null;
    const status = (block?.status ?? "").trim().toLowerCase();
    if (status === "not_qualified") {
      return { status: "not_qualified", requiredActions: [] };
    }
    if (status === "qualified") {
      return { status: "qualified", requiredActions: [] };
    }
    if (status === "requires_action") {
      const actions = Array.isArray(block?.required_actions) ? block.required_actions.map((a) => typeof a === "string" ? a.trim() : "").filter((a) => a.length > 0) : [];
      return { status: "requires_action", requiredActions: actions };
    }
    if (status.length > 0) return null;
    if (stripeListsCe3(raw)) {
      return { status: "requires_action", requiredActions: [] };
    }
    return null;
  }
  function stripeListsCe3(raw) {
    const types = raw?.enhanced_eligibility_types;
    return Array.isArray(types) && types.includes("visa_compelling_evidence_3");
  }

  // src/lib/ratio-radar/store-zone.ts
  init_define_process_env();
  var DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
  var OFFSET = /^([+-])(\d{2}):(\d{2})$/;
  var NAMED = /^[A-Za-z][A-Za-z0-9_+\-/]{0,63}$/;
  function formats(zone) {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: zone }).format(0);
      return true;
    } catch {
      return false;
    }
  }
  function normalizeTimeZone(value) {
    if (typeof value !== "string") return void 0;
    const v = value.trim();
    const off = OFFSET.exec(v);
    if (off) {
      const [, sign, hh, mm] = off;
      const h = Number(hh);
      if (h > 14 || Number(mm) >= 60) return void 0;
      if (mm === "00") {
        if (h === 0) return "UTC";
        return `Etc/GMT${sign === "+" ? "-" : "+"}${h}`;
      }
      return formats(v) ? v : void 0;
    }
    if (!NAMED.test(v)) return void 0;
    return formats(v) ? v : void 0;
  }
  function localDay(ms2, zone) {
    if (!zone) return new Date(ms2).toISOString().slice(0, 10);
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(ms2));
    const get = (t) => parts.find((p) => p.type === t)?.value ?? "";
    return `${get("year")}-${get("month")}-${get("day")}`;
  }
  function formatInstant(ms2, opts, zone) {
    return new Intl.DateTimeFormat("en-US", { ...opts, timeZone: zone ?? "UTC" }).format(new Date(ms2));
  }
  function monthDay(iso2, opts, zone) {
    if (!iso2) return null;
    const bare = DATE_ONLY.test(iso2);
    const ms2 = Date.parse(bare ? `${iso2}T00:00:00Z` : iso2);
    if (Number.isNaN(ms2)) return null;
    return formatInstant(ms2, opts, bare ? "UTC" : zone);
  }

  // src/lib/ratio-radar/stripe/map-dispute.ts
  var CARD_PRESENT_TYPES = /* @__PURE__ */ new Set(["card_present", "interac_present"]);
  function chargeIssuerName(pmd) {
    const name = (pmd?.card_present?.issuer ?? pmd?.interac_present?.issuer ?? "").trim();
    return name.length > 0 ? name : null;
  }
  function chargeCardPresent(pmd) {
    const type = (pmd?.type ?? "").trim().toLowerCase();
    if (!type) return null;
    return CARD_PRESENT_TYPES.has(type);
  }
  var FRAUD_REASONS = /* @__PURE__ */ new Set(["fraudulent", "unrecognized"]);
  function mapStatus(status) {
    const s = (status ?? "").toLowerCase();
    if (s === "won") return "won";
    if (s === "lost") return "lost";
    if (s === "prevented") return "refunded";
    if (s.startsWith("warning_")) return "inquiry";
    if (s === "charge_refunded") return "refunded";
    return "open";
  }
  function chargeIdOf(charge) {
    if (typeof charge === "string") return charge.trim() || null;
    if (charge && typeof charge === "object") return charge.id?.trim() || null;
    return null;
  }
  function paymentIntentIdOf(pi) {
    if (typeof pi === "string") return pi.trim() || null;
    if (pi && typeof pi === "object") return pi.id?.trim() || null;
    return null;
  }
  function mapDispute(raw, opts = {}) {
    const card2 = raw.payment_method_details?.card ?? null;
    const fromCard = brandToNetwork(card2?.brand);
    const network2 = fromCard ?? inferNetwork(card2?.network_reason_code);
    const id = (raw.id ?? "").trim();
    if (!id || !network2) return null;
    const reason = (raw.reason ?? "").toLowerCase();
    const category = FRAUD_REASONS.has(reason) ? "fraud" : "non_fraud";
    const currency = (raw.currency ?? "usd").toUpperCase();
    const openedAt = typeof raw.created === "number" ? localDay(raw.created * 1e3, normalizeTimeZone(opts.timeZone)) : "";
    return {
      id,
      processor: "stripe",
      network: network2,
      // As on Shopify: the card is the answer and the reason code is a guess, so
      // which route answered is recorded at ingestion and persisted. The
      // Calculations page counts the guesses (ruling H10).
      networkSource: fromCard ? "card" : "reason_code",
      reasonCode: card2?.network_reason_code?.trim() || reason || "unknown",
      category,
      // Stripe amounts are already in the currency's minor unit — stored as-is.
      amountCents: typeof raw.amount === "number" ? raw.amount : 0,
      currency,
      openedAt,
      status: mapStatus(raw.status),
      orderId: chargeIdOf(raw.charge),
      // The dispute carries both identities. Storing only the charge is what
      // made the payment-detail panel find nothing for pi_-keyed payments.
      paymentIntentId: paymentIntentIdOf(raw.payment_intent),
      issuerBin: null,
      // Stripe exposes no BIN on any rail — never fabricated
      // The bank BY NAME, which Stripe does give on card-present rails. It
      // arrives here directly rather than through BIN lookup, so
      // `resolveIssuerNames` (which only fills when a BIN is present and the
      // name is not) leaves it alone. Card-not-present charges stay unnamed:
      // that half of the gap is permanent and no permission opens it.
      issuerName: raw.charge && typeof raw.charge === "object" ? chargeIssuerName(raw.charge.payment_method_details) : null,
      // Only the expanded charge can answer this; a bare charge-id string leaves
      // it null (unknown), which VAMP counts rather than drops.
      cardPresent: raw.charge && typeof raw.charge === "object" ? chargeCardPresent(raw.charge.payment_method_details) : null,
      // Unix SECONDS → ISO. `typeof === "number"` rather than a truthiness
      // check: 0 is not a real deadline, but neither is it a reason to reach
      // for `undefined` semantics — anything non-numeric is simply absent.
      evidenceDueBy: typeof raw.evidence_details?.due_by === "number" ? new Date(raw.evidence_details.due_by * 1e3).toISOString() : null,
      // Stripe decides CE 3.0 eligibility itself, against Visa's real criteria —
      // reason code 10.4, two priors on the SAME payment method dated 120-364
      // days back, two matching evidence elements across all three. Predispute
      // used to infer the same judgment from a prior-charge count that filtered
      // on none of that, and told merchants they had the remedy on the strength
      // of it. The real answer was in this response the whole time.
      //
      // Read unconditionally, including on a Mastercard dispute: `not_offered`
      // is the answer there, and it is a better answer than the guess.
      ce3: readCe3Eligibility(raw),
      // Stripe review and sandbox installs use test mode; a test dispute still
      // gets a letter, watermarked (see `is_test` in db/snapshots.ts and
      // `isTestStripeDispute`). `livemode` is Stripe's own field; `test` is its
      // inverse. Absent (not a boolean) reads as unknown, never as false.
      test: typeof raw.livemode === "boolean" ? !raw.livemode : null,
      // Stage 0. Stripe's status exactly as sent, beside the mapped one. A
      // Stripe dispute carries no product and no delivery, so both stay null;
      // the customer key is added server-side in ingest.ts (this file is
      // bundled into the browser, so it hashes nothing).
      platformStatus: raw.status?.trim() || null,
      products: null,
      deliveredAt: null
    };
  }

  // src/lib/ratio-radar/woocommerce/adapter.ts
  function wooIngestionAdapter(payload) {
    return {
      processor: "woopayments",
      bankIdentityAvailable: false,
      ipIdentityAvailable: true,
      async fetchDisputes() {
        return payload.disputes.flatMap((raw) => {
          const mapped = mapDispute(raw, { timeZone: payload.timeZone });
          if (!mapped) return [];
          const id = payload.siteId ? `${payload.siteId}:${mapped.id}` : mapped.id;
          return [{ ...mapped, id, processor: "woopayments", ...pluginFacts(raw) }];
        });
      },
      async fetchMonthlyVolumes(months) {
        return payload.volumes.filter((v) => months.includes(v.month));
      },
      async fetchOrdersForDetection(sinceIso) {
        return payload.orders.filter((o) => o.createdAt >= sinceIso);
      }
    };
  }
  var HASHED_KEY = /^[0-9a-f]{32,64}$/;
  function pluginFacts(raw) {
    const facts = raw.representments ?? null;
    const titles = Array.isArray(facts?.products) ? facts.products.filter((t) => typeof t === "string" && t.trim().length > 0).map((t) => t.trim()).slice(0, 5) : [];
    const key = typeof facts?.customerKey === "string" ? facts.customerKey.trim().toLowerCase() : "";
    return {
      products: titles.length > 0 ? titles : null,
      customerKey: HASHED_KEY.test(key) ? key : null,
      deliveredAt: null
    };
  }

  // src/app/radar/_components/fight/woo-fetch.ts
  init_define_process_env();

  // src/lib/ratio-radar/fight/contract.ts
  init_define_process_env();
  var DISPUTE_ID_PARAM = "disputeId";
  var FORM_FIELD = { disputeId: "disputeId", letterId: "letterId" };
  var EXHIBIT_FIELD_PREFIX = "exhibit:";
  function disputeUrl(base, disputeId) {
    return `${base}/dispute?${DISPUTE_ID_PARAM}=${encodeURIComponent(disputeId)}`;
  }
  function readFightPathId(raw) {
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }
  function readDisputeQuery(url) {
    return new URL(url, "https://contract.invalid").searchParams.get(DISPUTE_ID_PARAM) ?? "";
  }
  function answerBody(b) {
    return { disputeId: b.disputeId, questionId: b.questionId, answer: b.answer };
  }
  function businessFactBody(b) {
    return { disputeId: b.disputeId, field: b.field, value: b.value };
  }
  function buildBody(disputeId) {
    return { disputeId };
  }
  function holdBody(b) {
    return { disputeId: b.disputeId, hold: b.hold };
  }
  function letterForm(f2) {
    const form = new FormData();
    form.append(FORM_FIELD.disputeId, f2.disputeId);
    form.append(FORM_FIELD.letterId, f2.letterId);
    for (const e of f2.exhibits) form.append(`${EXHIBIT_FIELD_PREFIX}${e.label}`, e.file);
    return form;
  }
  function wooOpenBody(b) {
    return "id" in b ? { id: b.id } : { scope: "list" };
  }

  // src/app/radar/_components/fight/woo-fetch.ts
  function wooConfig() {
    const c = window.REPRESENTMENTS;
    if (!c) throw new Error("representments.com for WooCommerce: not loaded in WP admin");
    return c;
  }
  function call(url, init = {}) {
    const isForm = typeof FormData !== "undefined" && init.body instanceof FormData;
    return fetch(url, {
      ...init,
      credentials: "same-origin",
      headers: {
        ...init.headers ?? {},
        "X-WP-Nonce": wooConfig().nonce,
        ...isForm ? {} : { "Content-Type": "application/json" }
      }
    });
  }
  async function wooFightFetch(input, init = {}) {
    const base = `${wooConfig().rest}fight/`;
    const op = input.slice(base.length);
    if (op.startsWith("list")) {
      await call(`${base}open`, { method: "POST", body: JSON.stringify(wooOpenBody({ scope: "list" })) });
    } else if (op.startsWith("dispute") && (init.method ?? "GET").toUpperCase() === "GET") {
      const id = readDisputeQuery(input);
      if (!id) {
        return new Response(JSON.stringify({ code: "missing_dispute" }), { status: 400, headers: { "content-type": "application/json" } });
      }
      const pushed = await call(`${base}open`, { method: "POST", body: JSON.stringify(wooOpenBody({ id })) });
      if (!pushed.ok) return pushed;
    }
    const res = await call(input, init);
    if (op.startsWith("letter") && res.ok) {
      const { pdfBase64 } = await res.json();
      const bytes = Uint8Array.from(atob(pdfBase64), (c) => c.charCodeAt(0));
      return new Response(bytes, { status: 200, headers: { "content-type": "application/pdf" } });
    }
    return res;
  }

  // src/woo-app/data.ts
  async function rest(path, init = {}) {
    const c = wooConfig();
    const res = await fetch(`${c.rest}${path}`, {
      credentials: "same-origin",
      ...init,
      headers: { "X-WP-Nonce": c.nonce, "Content-Type": "application/json", ...init.headers ?? {} }
    });
    return { ok: res.ok, status: res.status, json: await res.json().catch(() => ({})) };
  }
  async function loadStore() {
    const data = await rest("data");
    if (!data.ok) return { state: "error", message: "We could not read your store." };
    const read = data.json;
    let quote = null;
    if (read.connected) {
      const q = await rest("quote", { method: "POST", body: "{}" });
      if (q.ok) quote = q.json;
    }
    if (!read.paymentsActive) return { state: "no_payments", read, quote };
    const tier = quote?.plan ?? "free";
    if (tier !== "free") {
      const paid = await rest("bundle", { method: "POST", body: "{}" });
      if (!paid.ok) return { state: "error", message: "We could not load your plan's figures." };
      if (paid.json.state) return { state: paid.json.state, read, quote };
      return { state: "ready", read, quote, bundle: inZone(paid.json.bundle, read) };
    }
    try {
      const bundle = await computeMeasure(
        memoryStore("local"),
        wooIngestionAdapter({ siteId: read.siteId, disputes: read.disputes, volumes: read.volumes, orders: read.orders, timeZone: read.timeZone }),
        { asOf: (/* @__PURE__ */ new Date()).toISOString() }
      );
      return { state: "ready", read, quote, bundle: inZone(bundle, read) };
    } catch (err) {
      if (err instanceof InsufficientDataError) return { state: "insufficient_data", read, quote };
      if (err instanceof UnreadablePaymentsError) return { state: "unreadable_payments", read, quote };
      throw err;
    }
  }
  function inZone(bundle, read) {
    return read.timeZone ? { ...bundle, timeZone: read.timeZone } : bundle;
  }

  // src/woo-app/Screen.tsx
  init_define_process_env();

  // src/app/radar/_components/RadarDashboard.tsx
  init_define_process_env();

  // src/lib/ratio-radar/product.ts
  init_define_process_env();

  // src/lib/ratio-radar/shopify-no-charge-plans.ts
  init_define_process_env();

  // src/lib/ratio-radar/product.ts
  var RR_PRODUCT_NAME = "representments.com";
  var SHOPIFY_PRICES_USD = {
    basic: { standard: 19, premium: 49 },
    grow: { standard: 39, premium: 99 },
    advanced: { standard: 79, premium: 199 },
    plus: { standard: 149, premium: 399 }
  };
  var ATV_PRICES_USD = {
    under_100: { standard: 19, premium: 49 },
    "100_to_500": { standard: 39, premium: 99 },
    over_500: { standard: 79, premium: 199 }
  };
  var RR_DEFAULT_BAND = {
    shopify: "basic",
    stripe: "under_100",
    woo: "under_100"
  };
  function rrDefaultPriceKey(channel) {
    return channel === "shopify" ? { channel, band: RR_DEFAULT_BAND.shopify } : { channel, band: RR_DEFAULT_BAND[channel] };
  }
  function rrMonthlyPriceUsd(tier, key) {
    if (tier === "free") return 0;
    return key.channel === "shopify" ? SHOPIFY_PRICES_USD[key.band][tier] : ATV_PRICES_USD[key.band][tier];
  }
  var RR_TIERS = {
    free: {
      id: "free",
      label: "Measure",
      job: "Know where you stand.",
      pillars: ["measure"],
      features: {
        ratioGauge: true,
        disputeIntelligence: false,
        recoveredValueLedger: false,
        fraudIntelligence: false,
        outcomeIntelligence: false
      }
    },
    standard: {
      id: "standard",
      label: "Decide",
      job: "Decide every chargeback, and see which ones you win.",
      pillars: ["measure", "decide"],
      features: {
        ratioGauge: true,
        disputeIntelligence: true,
        recoveredValueLedger: true,
        // Guardrail #4: fraud detection is a rising tide, not a locked door.
        fraudIntelligence: true,
        outcomeIntelligence: true
      }
    },
    premium: {
      id: "premium",
      label: "Fight",
      job: "Have the rebuttal written for you.",
      pillars: ["measure", "decide"],
      features: {
        ratioGauge: true,
        disputeIntelligence: true,
        recoveredValueLedger: true,
        fraudIntelligence: true,
        outcomeIntelligence: true
      }
    }
  };

  // src/app/radar/_components/StageAScreens.tsx
  init_define_process_env();

  // src/lib/ratio-radar/payments-core/fight-blocked.ts
  init_define_process_env();
  var PLATFORM_NAME = { shopify: "Shopify", stripe: "Stripe", woo: "WooCommerce" };
  var UNCHECKED_SENTENCE = "We haven't checked this chargeback yet. Open it in Fight to see whether a response can be sent.";
  function list(items) {
    if (items.length <= 1) return items[0] ?? "";
    return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
  }
  function blockedSentence(missing, platform) {
    const them = missing.length > 1 ? "them" : "it";
    return `The card network asks for ${list(missing)} on this kind of chargeback, and we can't add ${them} to a response. Accept it, or respond in ${PLATFORM_NAME[platform]} yourself before the due date.`;
  }

  // src/woo-app/next-link-shim.tsx
  init_define_process_env();
  var import_jsx_runtime = __toESM(require_jsx_runtime());
  function Link({ href, ...rest2 }) {
    const { prefetch: _ignored, ...anchor } = rest2;
    return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", { href, ...anchor });
  }

  // src/app/radar/_components/StageAScreens.tsx
  var import_react5 = __toESM(require_react());

  // src/lib/og/underline.ts
  init_define_process_env();
  var P = [[8, 48], [300, 34], [700, 34], [992, 38]];
  var W = 26;
  var widthAt = (u) => 0.25 + 0.75 * Math.pow(1 - u, 0.35) * Math.pow(Math.min(u * 6, 1), 0.5);
  var pt = (t) => {
    const m = 1 - t;
    const c = (i) => m * m * m * P[0][i] + 3 * m * m * t * P[1][i] + 3 * m * t * t * P[2][i] + t * t * t * P[3][i];
    return [c(0), c(1)];
  };
  var table = null;
  function arc() {
    if (table) return table;
    const raw = Array.from({ length: 1001 }, (_, i) => pt(i / 1e3));
    const acc = [0];
    for (let i = 1; i < raw.length; i++) acc.push(acc[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
    table = { raw, acc };
    return table;
  }
  function dryBrushAt(u) {
    const { raw, acc } = arc();
    const d = Math.min(Math.max(u, 0), 1) * acc[acc.length - 1];
    const i = acc.findIndex((a) => a >= d);
    if (i <= 0) return raw[Math.max(i, 0)];
    const f2 = (d - acc[i - 1]) / (acc[i] - acc[i - 1]);
    return [raw[i - 1][0] + (raw[i][0] - raw[i - 1][0]) * f2, raw[i - 1][1] + (raw[i][1] - raw[i - 1][1]) * f2];
  }
  function dryBrushPath(weight = 1, N = 240) {
    const at = dryBrushAt;
    const left = [];
    const right = [];
    for (let k = 0; k <= N; k++) {
      const u = k / N;
      const p = at(u);
      const q = at(Math.min(u + 1e-3, 1));
      const o = at(Math.max(u - 1e-3, 0));
      let dx = q[0] - o[0];
      let dy = q[1] - o[1];
      const l = Math.hypot(dx, dy) || 1;
      dx /= l;
      dy /= l;
      const h = weight * W * widthAt(u) / 2;
      left.push([p[0] - dy * h, p[1] + dx * h]);
      right.push([p[0] + dy * h, p[1] - dx * h]);
    }
    const f2 = (a) => a.map((v) => v.toFixed(2)).join(" ");
    const r0 = Math.hypot(left[0][0] - right[0][0], left[0][1] - right[0][1]) / 2;
    const r1 = Math.hypot(left[N][0] - right[N][0], left[N][1] - right[N][1]) / 2;
    return `M${f2(left[0])} L${left.slice(1).map(f2).join(" L")} A${r1.toFixed(2)} ${r1.toFixed(2)} 0 0 1 ${f2(right[N])} L${right.slice(0, -1).reverse().map(f2).join(" L")} A${r0.toFixed(2)} ${r0.toFixed(2)} 0 0 1 ${f2(left[0])} Z`;
  }

  // src/app/radar/_components/stage-a-model.ts
  init_define_process_env();

  // src/lib/ratio-radar/payments-core/verdict-copy.ts
  init_define_process_env();
  var VERDICT_LABEL = {
    Fight: "Fight",
    Accept: "Accept",
    Refund: "Low chance",
    Covered: "Covered"
  };
  var VERDICT_REASON = {
    Fight: "Fighting is likely to win back more than it costs.",
    Accept: "Fighting is likely to cost more than it wins back, so accepting saves the response fee.",
    Refund: "This has a low chance of winning. Fighting it is still your choice.",
    Covered: "This chargeback is reimbursed, so there is nothing to respond to."
  };
  var FIGHT_FLOOR_CENTS = 2500;
  function underFloor(verdict, amountCents) {
    return (verdict === "Accept" || verdict === "Refund") && amountCents != null && amountCents < FIGHT_FLOOR_CENTS;
  }
  var UNDER_FLOOR_REASON = "This chargeback is under $25, too small to be worth a response.";
  var TOO_SMALL_LABEL = "Too small to fight";
  function isTooSmall(verdict, amountCents) {
    return verdict != null && underFloor(verdict, amountCents);
  }
  function verdictLabel(verdict, amountCents) {
    return underFloor(verdict, amountCents) ? TOO_SMALL_LABEL : VERDICT_LABEL[verdict];
  }
  function notFightingLead(verdict, ref, amountCents) {
    if (underFloor(verdict, amountCents)) return `${ref} is under $25, too small to be worth a response.`;
    if (verdict === "Accept") return `Accepting ${ref} costs less than fighting it.`;
    if (verdict === "Refund") return `${ref} has a low chance of winning. You can still fight it.`;
    return `${ref} is reimbursed, so there is nothing to respond to.`;
  }
  function typeChance(p) {
    if (!p || p.winProb == null) return null;
    if (p.winProbSource !== "evidence_adjusted") return p.winProb;
    return p.winProbBase ?? null;
  }
  function worthCents(chance, amountCents, feeCents) {
    return Math.round(chance * amountCents - (1 - chance) * (feeCents ?? 0));
  }
  function chanceSentence(chance) {
    if (chance == null) return null;
    return `The average chance of winning this type of chargeback is about ${Math.round(chance * 100)}%.`;
  }
  var USD2 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function worthSentence(verdict, cents) {
    if (verdict !== "Fight" || cents == null || cents < 100) return null;
    return `On average, fighting is worth ${USD2.format(cents / 100)}.`;
  }
  function verdictExplanation(verdict, chance, worth, amountCents) {
    if (underFloor(verdict, amountCents)) return [UNDER_FLOOR_REASON, chanceSentence(chance)].filter(Boolean).join(" ");
    return [chanceSentence(chance), chance == null ? UNKNOWN_AVERAGE_REASON[verdict] ?? VERDICT_REASON[verdict] : VERDICT_REASON[verdict], worthSentence(verdict, worth)].filter(Boolean).join(" ");
  }
  var UNKNOWN_AVERAGE_REASON = {
    Fight: "With the evidence on this payment, fighting is likely to win back more than it costs.",
    Accept: "With the evidence on this payment, fighting is likely to cost more than it wins back, so accepting saves the response fee."
  };
  var EVIDENCE_MARK = { found: "Found", missing: "Missing", unchecked: "Not checked" };
  function evidenceMark(present) {
    if (present == null) return EVIDENCE_MARK.unchecked;
    return present ? EVIDENCE_MARK.found : EVIDENCE_MARK.missing;
  }

  // src/lib/ratio-radar/payments-core/platform-fees.ts
  init_define_process_env();
  var WOOPAYMENTS = {
    USD: 1500,
    GBP: 1500,
    CAD: 2e3,
    EUR: 1500,
    AUD: 2500
  };
  var SHOPIFY_PAYMENTS = {
    USD: 1500,
    GBP: 1e3,
    EUR: 1500,
    AUD: 2500,
    JPY: 1300,
    MXN: 2e4
  };
  var STRIPE_COUNTERED = {
    USD: 1500,
    AUD: 2500,
    BGN: 4e3,
    BRL: 5500,
    CAD: 1500,
    CHF: 2e3,
    CZK: 55e3,
    DKK: 2e4,
    EUR: 2e3,
    GBP: 2e3,
    HKD: 8500,
    INR: 1e5,
    JPY: 0,
    MXN: 0,
    MYR: 9e3,
    NOK: 2e4,
    NZD: 2500,
    PHP: 5e4,
    PLN: 9e3,
    RON: 1e4,
    SEK: 2e4,
    SGD: 1500,
    THB: 0,
    AED: 6e3
  };
  function platformDisputeFee(processor, currency) {
    const c = (currency ?? "").trim().toUpperCase();
    if (!c) return null;
    if (processor === "woopayments") {
      const fee = WOOPAYMENTS[c];
      return fee == null ? null : { feeMinor: fee, currency: c, refundedOnWin: true };
    }
    if (processor === "shopify_payments") {
      const fee = SHOPIFY_PAYMENTS[c];
      return fee == null ? null : { feeMinor: fee, currency: c, refundedOnWin: true };
    }
    if (processor === "stripe") {
      const fee = STRIPE_COUNTERED[c];
      return fee == null ? null : { feeMinor: fee, currency: c, refundedOnWin: true };
    }
    return null;
  }

  // src/lib/ratio-radar/reason-labels.ts
  init_define_process_env();

  // src/lib/reason-codes/labels.ts
  init_define_process_env();

  // src/lib/reason-codes/platform-reason.ts
  init_define_process_env();
  var SAME_MEMBER = {
    subscription_cancelled: "subscription_canceled",
    bank_not_process: "bank_cannot_process"
  };
  function canonicalPlatformReason(raw) {
    const reason = (raw ?? "").trim().toLowerCase();
    return SAME_MEMBER[reason] ?? reason;
  }

  // src/lib/reason-codes/labels.ts
  var REASON_LABELS = {
    // Visa. Every condition in Visa's Dispute Management Guidelines for Visa
    // Merchants (June 2024), section "Dispute Conditions".
    "10.1": "Fraud, counterfeit card",
    "10.2": "Fraud, lost or stolen chip card",
    "10.3": "Fraud, card present",
    "10.4": "Fraud, card not present",
    "10.5": "Fraud flagged by Visa monitoring",
    "11.1": "Card was on a blocked list",
    "11.2": "Payment was declined",
    "11.3": "No authorization",
    "12.1": "Submitted late",
    "12.2": "Wrong transaction type",
    "12.3": "Wrong currency",
    "12.4": "Wrong card number",
    "12.5": "Wrong amount",
    // Condition 12.6 has two halves that make different claims, so each has its
    // own words, and the bare condition names both rather than picking one.
    "12.6": "Charged twice or paid another way",
    "12.6.1": "Charged twice",
    "12.6.2": "Already paid another way",
    "13.1": "Never received it",
    "13.2": "Cancelled subscription",
    "13.3": "Not as described",
    "13.5": "Misrepresentation",
    "13.6": "Refund not processed",
    "13.7": "Cancelled order",
    "12.7": "Invalid transaction data",
    "13.4": "Counterfeit goods",
    "13.8": "Credit to card not accepted",
    "13.9": "Cash not received at an ATM",
    // Mastercard
    "4808": "Authorization problem",
    "4831": "Wrong amount",
    "4834": "Charged twice",
    "4837": "Fraud, no authorization",
    "4842": "Submitted late",
    "4853": "Cardholder dispute",
    "4863": "Does not recognize it",
    // Amex
    C02: "Refund not received",
    C08: "Never received it",
    C28: "Cancelled subscription",
    C31: "Not as described",
    F24: "Fraud, no authorization",
    F29: "Fraud, card not present",
    P08: "Charged twice",
    // Discover
    CD: "Refund not received",
    DP: "Charged twice",
    RG: "Never received it",
    RM: "Not as described",
    UA: "Fraud, card not present",
    UA02: "Fraud, card not present",
    // Stripe word-reasons. Stripe populates the network reason code only for
    // some networks and dispute types; when it is null the adapter stores
    // Stripe's own word, so that word is what a chart has to render. Wording
    // matches the equivalent network code above.
    product_not_received: "Never received it",
    product_unacceptable: "Not as described",
    subscription_canceled: "Cancelled subscription",
    credit_not_processed: "Refund not processed",
    duplicate: "Charged twice",
    fraudulent: "Fraud, card not present",
    unrecognized: "Does not recognize it",
    debit_not_authorized: "No authorization",
    incorrect_account_details: "Wrong account details",
    insufficient_funds: "Insufficient funds",
    bank_cannot_process: "Bank could not process it",
    check_returned: "Cheque returned",
    customer_initiated: "Cardholder dispute",
    general: "Dispute",
    noncompliant: "Rule violation"
  };
  function reasonLabel(code) {
    const k = code.trim();
    return REASON_LABELS[k.toUpperCase()] ?? REASON_LABELS[k] ?? REASON_LABELS[canonicalPlatformReason(k)] ?? code;
  }
  function hasReasonLabel(code) {
    const k = code.trim();
    return k.toUpperCase() in REASON_LABELS || k in REASON_LABELS || canonicalPlatformReason(k) in REASON_LABELS;
  }

  // src/lib/ratio-radar/case-ref.ts
  init_define_process_env();
  var ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  function hash32(raw, seed) {
    let h = seed >>> 0;
    for (let i = 0; i < raw.length; i++) {
      h ^= raw.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    h ^= h >>> 16;
    h = Math.imul(h, 2246822507) >>> 0;
    h ^= h >>> 13;
    h = Math.imul(h, 3266489909) >>> 0;
    h ^= h >>> 16;
    return h >>> 0;
  }
  function caseRef(kind, raw) {
    let v = hash32(raw, 2166136261) * 256 + (hash32(raw, 2654435769) & 255);
    let out = "";
    for (let i = 0; i < 8; i++) {
      out = ALPHABET[v % 32] + out;
      v = Math.floor(v / 32);
    }
    return `${kind}-${out.slice(0, 4)}-${out.slice(4)}`;
  }

  // src/app/radar/_components/stage-a.ts
  init_define_process_env();

  // src/lib/currency.ts
  init_define_process_env();
  var usdWhole = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  });
  function formatUsd(n) {
    return usdWhole.format(n);
  }

  // src/lib/ratio-radar/deadline.ts
  init_define_process_env();
  var DAY_MS = 864e5;
  function daysBetween(from, to, zone) {
    const day = (t) => Date.parse(`${localDay(t, zone)}T00:00:00Z`) / DAY_MS;
    return Math.round(day(to) - day(from));
  }
  function describeDeadline(dueBy, now = /* @__PURE__ */ new Date(), timeZone) {
    if (!dueBy) return null;
    const zone = normalizeTimeZone(timeZone);
    const due = Date.parse(dueBy);
    if (Number.isNaN(due)) return null;
    const diff = due - now.getTime();
    if (diff <= 0) {
      const sameDay = localDay(due, zone) === localDay(now.getTime(), zone);
      return {
        label: sameDay ? "closed today" : "past due",
        short: sameDay ? "closed" : "past due",
        urgency: "overdue",
        daysLeft: -Math.max(1, Math.ceil(-diff / DAY_MS))
      };
    }
    const daysLeft2 = daysBetween(now.getTime(), due, zone);
    if (daysLeft2 === 0) {
      return { label: "due today", short: "today", urgency: "urgent", daysLeft: daysLeft2 };
    }
    return {
      label: daysLeft2 === 1 ? "1 day left" : `${daysLeft2} days left`,
      short: `${daysLeft2}d`,
      urgency: daysLeft2 <= 3 ? "urgent" : daysLeft2 <= 7 ? "soon" : "normal",
      daysLeft: daysLeft2
    };
  }

  // src/app/radar/_components/stage-a.ts
  var URGENT_DAYS = 5;
  var DUE_NEXT_DAYS = 14;
  var DATE_ONLY2 = /^\d{4}-\d{2}-\d{2}$/;
  function dueInstant(dueBy) {
    if (!dueBy) return null;
    return DATE_ONLY2.test(dueBy) ? `${dueBy}T23:59:59Z` : dueBy;
  }
  function daysLeft(dueBy, now, timeZone) {
    const d = describeDeadline(dueInstant(dueBy), now, timeZone);
    if (!d) return null;
    const past = d.urgency === "overdue";
    return { label: d.label, days: d.daysLeft, past, urgent: !past && d.daysLeft <= URGENT_DAYS };
  }
  function dueNext(rows, now, days = DUE_NEXT_DAYS, timeZone) {
    return rows.map((r) => ({ r, d: daysLeft(r.dueBy, now, timeZone) })).filter(({ d }) => d != null && !d.past && d.days <= days).sort((a, b) => Date.parse(dueInstant(a.r.dueBy)) - Date.parse(dueInstant(b.r.dueBy))).map(({ r }) => r);
  }
  var WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
  var word = (n) => n < WORDS.length ? WORDS[n] : n.toLocaleString("en-US");
  var dollars = (cents) => formatUsd(Math.round(cents / 100));
  function subject(rows) {
    const inq = rows.filter((r) => r.stage === "inquiry").length;
    const cb = rows.length - inq;
    const n = (k, one, many) => `${k.toLocaleString("en-US")} ${k === 1 ? one : many}`;
    return [cb > 0 ? n(cb, "chargeback", "chargebacks") : null, inq > 0 ? n(inq, "inquiry", "inquiries") : null].filter(Boolean).join(" and ");
  }
  var sum = (rows) => rows.reduce((n, r) => n + r.amountCents, 0);
  var isAre = (rows) => rows.length === 1 ? "is" : "are";
  function verdictMix(rows) {
    const bucket = (r) => r.verdict == null ? null : isTooSmall(r.verdict, r.amountCents) ? "Small" : r.verdict === "Refund" ? "Low" : r.verdict === "Fight" || r.verdict === "Accept" ? r.verdict : null;
    const order = ["Fight", "Low", "Small", "Accept"];
    const parts = order.map((v) => ({ v, n: rows.filter((r) => bucket(r) === v).length })).filter((p) => p.n > 0);
    const state = (v, n, alone) => {
      const what = v === "Low" ? "a low chance of winning" : "too small to fight";
      const verb = v === "Low" ? n === 1 ? "has" : "have" : n === 1 ? "is" : "are";
      const who = alone ? n === 1 ? "It" : n === 2 ? "Both" : `All ${word(n)}` : n === 1 ? "One" : `${word(n).charAt(0).toUpperCase()}${word(n).slice(1)}`;
      return `${who} ${verb} ${what}.`;
    };
    if (parts.length === 1) {
      const { v, n } = parts[0];
      if (v === "Low" || v === "Small") return state(v, n, true);
      return n === 1 ? `${v} it.` : n === 2 ? `${v} both.` : `${v} all ${word(n)}.`;
    }
    const acts = parts.filter((p) => p.v === "Fight" || p.v === "Accept").map((p) => `${p.v.toLowerCase()} ${word(p.n)}`).join(", ");
    const notes = parts.filter((p) => p.v === "Low" || p.v === "Small").map((p) => state(p.v, p.n, false)).join(" ");
    if (!acts) return notes;
    return `${acts.charAt(0).toUpperCase()}${acts.slice(1)}.${notes ? ` ${notes}` : ""}`;
  }
  function dueWhen(days) {
    if (days <= 0) return "today";
    return days === 1 ? "tomorrow" : `in ${days} days`;
  }
  function firstDueLine(rows) {
    const days = rows.map((r) => r.days).filter((d) => d != null && d >= 0);
    if (days.length === 0) return null;
    const when = dueWhen(Math.min(...days));
    return rows.length === 1 ? `due ${when}` : `the first is due ${when}`;
  }
  function firstDue(rows, now, timeZone) {
    const first = dueNext(rows, now, Number.MAX_SAFE_INTEGER, timeZone)[0];
    const d = first ? daysLeft(first.dueBy, now, timeZone) : null;
    if (!d) return null;
    if (d.days <= 0) return "The first is due today.";
    return d.days === 1 ? "The first is due tomorrow." : `The first is due in ${d.days} days.`;
  }
  function soonLead(rows, now, timeZone) {
    const first = Math.min(...rows.map((r) => daysLeft(r.dueBy, now, timeZone)?.days ?? Number.MAX_SAFE_INTEGER));
    const head = `${subject(rows)} worth ${dollars(sum(rows))}`;
    return rows.length === 1 ? `${head} is due ${dueWhen(first)}.` : `${head} are due, the first ${dueWhen(first)}.`;
  }
  function actionSentence(rows, now, timeZone) {
    const p = pickAction(rows, now, timeZone);
    switch (p.branch) {
      case "none":
        return { lead: "No chargebacks need you right now.", next: null, urgent: false };
      case "soon":
        return {
          lead: soonLead(p.rows, now, timeZone),
          next: p.rows.every((r) => r.verdict != null) ? verdictMix(p.rows) : "Respond before the deadline.",
          urgent: true
        };
      case "fight":
        return {
          lead: `${subject(p.rows)} worth ${dollars(sum(p.rows))} ${p.rows.length === 1 ? "is" : "are"} worth fighting.`,
          next: firstDue(p.rows, now, timeZone),
          urgent: false
        };
      case "decided":
        return {
          lead: `${subject(p.rows)} worth ${dollars(sum(p.rows))} ${isAre(p.rows)} open.`,
          next: p.rows.length === 1 ? "It is not worth fighting." : "None is worth fighting.",
          urgent: false
        };
      default:
        return { lead: `${subject(p.rows)} worth ${dollars(sum(p.rows))} ${isAre(p.rows)} open.`, next: firstDue(p.rows, now, timeZone), urgent: false };
    }
  }
  function pickAction(rows, now, timeZone) {
    const live = rows.filter((r) => r.verdict !== "Covered" && !daysLeft(r.dueBy, now, timeZone)?.past);
    if (live.length === 0) return { branch: "none", rows: [] };
    const soon = live.filter((r) => daysLeft(r.dueBy, now, timeZone)?.urgent);
    if (soon.length > 0) return { branch: "soon", rows: soon };
    const fights = live.filter((r) => r.verdict === "Fight");
    if (fights.length > 0) return { branch: "fight", rows: fights };
    if (live.every((r) => r.verdict != null)) return { branch: "decided", rows: live };
    return { branch: "open", rows: live };
  }
  function actionBasis(rows, now, timeZone) {
    const p = pickAction(rows, now, timeZone);
    return { branch: p.branch, subject: subject(p.rows), amount: dollars(sum(p.rows)) };
  }
  var shortDateIn = (iso2, tz) => monthDay(iso2, { month: "short", day: "numeric" }, tz);
  function trackerSteps(t, now, timeZone) {
    const shortDate2 = (iso2) => shortDateIn(iso2, timeZone);
    const opened = { label: "Opened", state: "done", date: shortDate2(t.openedAt) };
    const responded = t.responded || t.respondedAt != null;
    if (t.outcome) {
      return [
        opened,
        responded ? { label: "Responded", state: "done", date: shortDate2(t.respondedAt) } : { label: "Not responded", state: "missed", date: null },
        { label: t.outcome === "won" ? "Won" : "Lost", state: "done", date: shortDate2(t.decidedAt) }
      ];
    }
    if (responded) {
      return [
        opened,
        { label: "Responded", state: "done", date: shortDate2(t.respondedAt) },
        { label: "Won or lost", state: "next", date: null }
      ];
    }
    const due = daysLeft(t.dueBy, now, timeZone);
    if (due?.past) {
      return [
        opened,
        { label: "Not responded", state: "missed", date: null },
        { label: "Lost, deadline missed", state: "done", date: shortDate2(t.dueBy) }
      ];
    }
    return [
      opened,
      { label: "Responded", state: "next", date: due?.label ?? null },
      { label: "Won or lost", state: "todo", date: null }
    ];
  }
  var CLAIM_NOUN = {
    Fraud: ["fraud claim", "fraud claims"],
    "Not received": ["not-received claim", "not-received claims"],
    "Not as described": ["not-as-described claim", "not-as-described claims"],
    Duplicate: ["duplicate-charge claim", "duplicate-charge claims"]
  };
  function fightButtonLabel(rows) {
    const fights = rows.filter((r) => r.verdict === "Fight");
    if (fights.length === 0) return null;
    const soon = fights.filter((r) => r.urgent);
    const xs = soon.length > 0 ? soon : fights;
    const one = xs.every((r) => r.reason === xs[0].reason) ? CLAIM_NOUN[xs[0].reason] : void 0;
    if (one) return xs.length === 1 ? `Fight the ${one[0]}` : `Fight the ${xs.length} ${one[1]}`;
    if (soon.length > 0) return xs.length === 1 ? xs[0].days != null ? `Fight the one due ${dueWhen(xs[0].days)}` : "Fight the one due soonest" : `Fight the ${xs.length} due soonest`;
    return xs.length === 1 ? "Fight the chargeback" : `Fight all ${xs.length} chargebacks`;
  }

  // src/app/radar/_components/stage-a-model.ts
  var PERIOD_DAYS = 90;
  var MIN_DECIDED = 10;
  var TOP_ROWS = 5;
  var STAND_LABELS = {
    needs: "Needs response",
    waiting: "Waiting for the bank",
    won: "Won",
    lost: "Lost",
    notFought: "Not fought"
  };
  function reasonGroup(d) {
    if (d.status === "inquiry") return "Inquiry";
    if (d.category === "fraud") return "Fraud";
    const l = reasonLabel(d.reasonCode).toLowerCase();
    if (l.includes("never received") || l.includes("not received") && !l.includes("refund")) return "Not received";
    if (l.includes("not as described") || l.includes("counterfeit") || l.includes("misrepresent")) return "Not as described";
    if (l.includes("charged twice") || l.includes("paid another way")) return "Duplicate";
    if (l.includes("cancel") || l.includes("refund") || l.includes("credit")) return "Cancelled or refunded";
    return "Other";
  }
  var NETWORK_NAMES = { visa: "Visa", mastercard: "Mastercard", amex: "Amex", discover: "Discover" };
  var DATE_ONLY3 = /^\d{4}-\d{2}-\d{2}$/;
  var ms = (iso2) => {
    if (!iso2) return null;
    const t = Date.parse(DATE_ONLY3.test(iso2) ? `${iso2}T00:00:00Z` : iso2);
    return Number.isNaN(t) ? null : t;
  };
  var DAY = 864e5;
  var fmtDate = (t, opts, tz) => formatInstant(t, opts, tz);
  var shortDate = (iso2, tz) => monthDay(iso2, { month: "short", day: "numeric" }, tz);
  var answered = isAnswered;
  function standOf(d, now) {
    if (d.status === "won") return "won";
    if (d.status === "lost") return "lost";
    if (d.status === "accepted" || d.status === "refunded") return "notFought";
    if (answered(d)) return "waiting";
    return daysLeft(d.evidenceDueBy, now)?.past ? "lost" : "needs";
  }
  var OTHER = "Other";
  function ranked(rows, top = TOP_ROWS) {
    const groups = /* @__PURE__ */ new Map();
    for (const r of rows) {
      if (!r.key) continue;
      const g = groups.get(r.key) ?? { name: r.key, value: 0, count: 0 };
      g.value += r.amountCents;
      g.count += 1;
      groups.set(r.key, g);
    }
    const named = rows.filter((r) => r.key).length;
    const make = (m) => {
      const sorted = [...groups.values()].sort((a, b) => b[m] - a[m] || a.name.localeCompare(b.name));
      const ranks = sorted.filter((g) => g.name !== OTHER);
      const head = ranks.slice(0, top);
      const rest2 = [...ranks.slice(top), ...sorted.filter((g) => g.name === OTHER)];
      const items = rest2.length > 0 ? [...head, rest2.reduce((o, g) => ({ ...o, value: o.value + g.value, count: o.count + g.count }), { name: OTHER, value: 0, count: 0 })] : head;
      return { items, totalValue: sorted.reduce((n, g) => n + g.value, 0), totalCount: sorted.reduce((n, g) => n + g.count, 0), named, total: rows.length };
    };
    return { value: make("value"), count: make("count") };
  }
  function shares(values) {
    const t = values.reduce((a, b) => a + b, 0);
    if (t <= 0) return values.map(() => 0);
    const raw = values.map((v) => v / t * 100);
    const floor = raw.map(Math.floor);
    let left = 100 - floor.reduce((a, b) => a + b, 0);
    raw.map((v, i) => [v - floor[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => {
      if (left > 0) {
        floor[i]++;
        left--;
      }
    });
    return floor;
  }
  function winRate(rows) {
    const won = rows.filter((r) => r.stand === "won");
    const decided = rows.filter((r) => r.stand === "won" || r.stand === "lost");
    const v = (xs) => xs.reduce((n, r) => n + r.amountCents, 0);
    const shown = decided.length >= MIN_DECIDED;
    return {
      won: won.length,
      decided: decided.length,
      rate: shown ? won.length / decided.length : null,
      valueRate: shown && v(decided) > 0 ? v(won) / v(decided) : null
    };
  }
  var PROCESSOR = { shopify: "shopify_payments", stripe: "stripe", woo: "woopayments" };
  function verdictOf(bundle) {
    const out = /* @__PURE__ */ new Map();
    const pb = bundle.playbook;
    if (!pb) return out;
    pb.fight.forEach((p) => {
      if (!p.unchecked) out.set(p.disputeId, { verdict: "Fight", p });
    });
    pb.refundDeflect.forEach((p) => out.set(p.disputeId, { verdict: "Refund", p }));
    pb.accept.forEach((p) => out.set(p.disputeId, { verdict: "Accept", p }));
    pb.covered.forEach((p) => out.set(p.disputeId, { verdict: "Covered", p }));
    return out;
  }
  function buildModel(bundle, channel, now = bundle.asOf ? new Date(bundle.asOf) : /* @__PURE__ */ new Date()) {
    const all = bundle.disputes ?? bundle.openDisputes ?? [];
    const nowMs = now.getTime();
    const tz = normalizeTimeZone(bundle.timeZone);
    const start = nowMs - PERIOD_DAYS * DAY;
    const firstDay = localDay(start + DAY, tz);
    const openedDay = (iso2, t) => DATE_ONLY3.test(iso2) ? iso2 : localDay(t, tz);
    const period = all.filter((d) => {
      const t = ms(d.openedAt);
      return t != null && openedDay(d.openedAt, t) >= firstDay && t <= nowMs + DAY;
    });
    const st = (d) => standOf(d, now);
    const sum2 = (xs) => xs.reduce((n, d) => n + d.amountCents, 0);
    const stand2 = Object.fromEntries(Object.keys(STAND_LABELS).map((k) => {
      const xs = period.filter((d) => st(d) === k);
      return [k, { count: xs.length, value: sum2(xs) }];
    }));
    const months = [];
    for (let t = Date.UTC(new Date(start).getUTCFullYear(), new Date(start).getUTCMonth(), 1); t <= nowMs; t = Date.UTC(new Date(t).getUTCFullYear(), new Date(t).getUTCMonth() + 1, 1)) {
      months.push(new Date(t).toISOString().slice(0, 7));
    }
    const monthLabel = (m) => fmtDate(Date.parse(`${m}-01T00:00:00Z`), { month: "short" });
    const inMonth = (iso2, m) => (iso2 ?? "").slice(0, 7) === m;
    const wonBackByMonth = months.map((m) => ({ label: monthLabel(m), value: sum2(period.filter((d) => st(d) === "won" && inMonth(d.decidedAt ?? d.openedAt, m))) }));
    const winByMonth2 = months.map((m) => {
      const w = winRate(period.filter((d) => inMonth(d.openedAt, m)).map((d) => ({ stand: st(d), amountCents: d.amountCents })));
      return { label: monthLabel(m), rate: w.rate, won: w.won, decided: w.decided };
    });
    const byMonth2 = months.map((m) => {
      const xs = period.filter((d) => inMonth(d.openedAt, m));
      const byReason = {};
      xs.forEach((d) => {
        var _a;
        const g = byReason[_a = reasonGroup(d)] ?? (byReason[_a] = { value: 0, count: 0 });
        g.value += d.amountCents;
        g.count += 1;
      });
      return { label: monthLabel(m), byReason, value: sum2(xs), count: xs.length };
    });
    const reasons = ranked(period.map((d) => ({ key: reasonGroup(d), amountCents: d.amountCents })));
    const networks2 = ranked(period.map((d) => ({ key: NETWORK_NAMES[d.network] ?? null, amountCents: d.amountCents })), 4);
    const bankRows = period.map((d) => ({ key: d.issuerName ?? null, amountCents: d.amountCents }));
    const banks2 = bankRows.some((r) => r.key) ? ranked(bankRows, 8).count : null;
    const withProduct = period.filter((d) => d.products && d.products.length > 0);
    const products = period.length > 0 && withProduct.length * 2 >= period.length ? ranked(period.map((d) => ({ key: d.products?.[0] ?? null, amountCents: d.amountCents }))) : null;
    const byCustomer = /* @__PURE__ */ new Map();
    period.forEach((d) => {
      if (d.customerKey) byCustomer.set(d.customerKey, [...byCustomer.get(d.customerKey) ?? [], d]);
    });
    const repeat = [...byCustomer.values()].filter((xs) => xs.length > 1).sort((a, b) => b.length - a.length || sum2(b) - sum2(a)).map((xs, i) => {
      const sorted = [...xs].sort((a, b) => (ms(b.openedAt) ?? 0) - (ms(a.openedAt) ?? 0));
      return { label: `Customer ${i + 1}`, refs: sorted.map((d) => caseRef("CB", d.id)), count: xs.length, value: sum2(xs), last: shortDate(sorted[0].openedAt) };
    });
    const winByReason2 = reasons.value.items.filter((g) => g.name !== "Other").map((g) => {
      const w = winRate(period.filter((d) => reasonGroup(d) === g.name).map((d) => ({ stand: st(d), amountCents: d.amountCents })));
      return { name: g.name, won: w.won, decided: w.decided, rate: w.rate };
    });
    const fee = platformDisputeFee(PROCESSOR[channel], all[0]?.currency ?? "USD");
    const feeCents = fee?.feeMinor ?? null;
    const verdicts = verdictOf(bundle);
    const uncheckedIds = new Set((bundle.playbook?.fight ?? []).filter((p) => p.unchecked).map((p) => p.disputeId));
    const openSrc = all.filter((d) => (d.status === "open" || d.status === "inquiry") && st(d) === "needs");
    const open = openSrc.map((d) => {
      const v = verdicts.get(d.id);
      const dl = daysLeft(d.evidenceDueBy, now, tz);
      const chance = typeChance(v?.p);
      const worthCents2 = chance == null ? null : worthCents(chance, d.amountCents, feeCents);
      return {
        id: d.id,
        ref: caseRef("CB", d.id),
        amountCents: d.amountCents,
        reason: reasonGroup(d),
        network: NETWORK_NAMES[d.network],
        stage: d.status === "inquiry" ? "inquiry" : "open",
        dueBy: d.evidenceDueBy ?? null,
        dueDate: shortDate(d.evidenceDueBy, tz),
        days: dl?.days ?? null,
        daysLabel: dl?.label ?? null,
        urgent: dl?.urgent ?? false,
        openedAt: d.openedAt ?? null,
        respondedAt: d.evidenceSentOn ?? null,
        verdict: v?.verdict ?? null,
        chance,
        worthCents: worthCents2,
        stand: "needs",
        blocked: v?.p.blocked?.length ? blockedSentence(v.p.blocked, channel) : null,
        unchecked: uncheckedIds.has(d.id)
      };
    }).sort((a, b) => (ms(a.dueBy) ?? Infinity) - (ms(b.dueBy) ?? Infinity) || b.amountCents - a.amountCents);
    const soon = open.filter((r) => r.urgent);
    const fights = open.filter((r) => r.verdict === "Fight");
    const today = Date.parse(`${localDay(nowMs, tz)}T00:00:00Z`);
    const dueByDay = Array.from({ length: 14 }, (_, i) => ({
      day: i,
      label: i === 0 ? "Today" : monthDay(new Date(today + i * DAY).toISOString().slice(0, 10), { month: "short", day: "numeric" }) ?? "",
      value: 0,
      urgent: i <= URGENT_DAYS
    }));
    open.forEach((r) => {
      if (r.days != null && r.days >= 0 && r.days < 14) dueByDay[r.days].value += r.amountCents;
    });
    const actionRows = open.map((r) => ({ id: r.id, amountCents: r.amountCents, dueBy: r.dueBy, verdict: r.verdict, stage: r.stage }));
    const rangeLabel = `${fmtDate(start + DAY, { month: "short", day: "numeric" }, tz)} \u2013 ${fmtDate(nowMs, { month: "short", day: "numeric", year: "numeric" }, tz)}`;
    return {
      channel,
      orderWord: channel === "stripe" ? "Payment" : "Order",
      now,
      timeZone: tz,
      periodLabel: `Last ${PERIOD_DAYS} days`,
      rangeLabel,
      feeCents,
      period,
      stand: stand2,
      opened: { count: period.length, value: sum2(period) },
      win: winRate(period.map((d) => ({ stand: st(d), amountCents: d.amountCents }))),
      wonBackByMonth,
      winByMonth: winByMonth2,
      byMonth: byMonth2,
      reasons,
      networks: networks2,
      banks: banks2,
      products,
      repeat,
      winByReason: winByReason2,
      open,
      dueSoon: { count: soon.length, value: soon.reduce((n, r) => n + r.amountCents, 0) },
      toFight: { count: fights.length, value: fights.reduce((n, r) => n + r.amountCents, 0), worth: fights.reduce((n, r) => n + Math.max(0, r.worthCents ?? 0), 0) },
      dueByDay,
      notFoughtSmall: period.filter((d) => st(d) === "notFought" && d.amountCents < 5e3).length,
      action: actionSentence(actionRows, now, tz),
      actionBasis: actionBasis(actionRows, now, tz),
      hasPlaybook: bundle.playbook != null
    };
  }

  // src/app/radar/_components/fight/fight-flow.ts
  init_define_process_env();
  var FIGHT_STEPS = ["What happened", "What we found", "Questions", "Check and send", "Sent"];
  function fightSteps(channel) {
    return channel === "shopify" ? [...FIGHT_STEPS.slice(0, 3), "Check and place", "On your chargeback"] : FIGHT_STEPS;
  }
  var DELIVERY_IDS = /* @__PURE__ */ new Set(["delivery", "tracking"]);
  var dateOf = (iso2, tz) => monthDay(iso2, { month: "short", day: "numeric" }, tz);
  function fightEvidence(elements, o) {
    const out = [];
    for (const e of elements) {
      if (e.present == null) continue;
      if (o.channel === "woo" && e.id === "prior") continue;
      const state = e.present ? "found" : "missing";
      let label = e.label;
      if (DELIVERY_IDS.has(e.id)) {
        if (o.channel === "shopify") {
          const on = dateOf(o.deliveredAt);
          if (e.present && on && e.id === "delivery") label = `Delivered on ${on}`;
        } else {
          label = e.present ? "Tracking number on file" : "Tracking number";
        }
      }
      if (o.channel === "stripe") label = label.replace(/\borders\b/g, "payments").replace(/\border\b/g, "payment").replace(/\bOrder\b/g, "Payment");
      const twin = out.find((r) => r.label === label);
      if (twin) {
        if (state === "found") twin.state = "found";
        continue;
      }
      out.push({ id: e.id, label, state });
    }
    return out;
  }
  var QUESTION_FILLS = { shipment: ["tracking", "delivery"] };
  var FILLS_NOTHING = /* @__PURE__ */ new Set(["no", "no_tracking"]);
  var answerFills = (picked) => !FILLS_NOTHING.has(picked ?? "");
  var GIVES_NOTHING = /* @__PURE__ */ new Set(["no", "no_record", "not_offered", "neither", "does_not_match", "unknown", "no_tracking", "not_delivered", "none"]);
  function answerHelps(q, picked) {
    const choice = picked && picked !== "saved" ? picked : q.saved?.choice;
    if (choice) {
      if (GIVES_NOTHING.has(choice)) return false;
      const label = q.choices?.find((c) => c.id === choice)?.label ?? "";
      return !/^No\b/.test(label);
    }
    if (picked === "saved" || picked === void 0) return !(Array.isArray(q.saved?.ticks) && q.saved.ticks.length === 0);
    return true;
  }
  var FROM_ANSWER = "From your answer";
  function markedEvidence(elements, filled, o) {
    return fightEvidence(elements, o).map((r) => {
      const fromAnswer = r.state === "missing" && filled.has(r.id);
      return { ...r, fromAnswer, mark: r.state === "found" ? evidenceMark(true) : fromAnswer ? FROM_ANSWER : evidenceMark(false) };
    });
  }
  function fightMeter(rows, q) {
    return { got: rows.filter((r) => r.state === "found").length + q.answered, total: rows.length + q.asked };
  }
  var WHAT = {
    Fraud: "The customer\u2019s bank says the cardholder didn\u2019t make this purchase.",
    "Not received": "The customer\u2019s bank says this purchase never arrived.",
    "Not as described": "The customer\u2019s bank says the item wasn\u2019t as described.",
    Inquiry: "The customer\u2019s bank is asking for details of this purchase.",
    Duplicate: "The customer\u2019s bank says the customer was charged twice.",
    "Cancelled or refunded": "The customer\u2019s bank says this purchase was cancelled or should have been refunded."
  };
  function whatHappened(reason) {
    return WHAT[reason] ?? "The customer\u2019s bank has raised a chargeback on this purchase.";
  }
  function includedLines(orderWord, rows, answers, files) {
    const out = [`Customer and ${orderWord.toLowerCase()} details`, ...rows.filter((r) => r.state === "found").map((r) => r.label)];
    if (answers > 0) out.push(answers === 1 ? "1 answer from you" : `${answers} answers from you`);
    if (files > 0) out.push(files === 1 ? "1 file" : `${files} files`);
    return out;
  }
  function sentLine(sentAt, timeZone) {
    return `Sent to the bank on ${dateOf(sentAt, timeZone) ?? "the day you sent it"}.`;
  }

  // src/app/radar/_components/explain-sections.tsx
  init_define_process_env();
  var import_react = __toESM(require_react());
  var import_jsx_runtime2 = __toESM(require_jsx_runtime());
  var ExplainContext = (0, import_react.createContext)(null);
  function ExplainScope({ onExplain, children }) {
    const [open, setOpen] = (0, import_react.useState)(null);
    const value = (0, import_react.useMemo)(() => ({
      open,
      onExplain: (section) => {
        setOpen((o) => o === section ? null : section);
        onExplain?.(section);
      }
    }), [open, onExplain]);
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ExplainContext.Provider, { value, children });
  }
  var INFO = "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8v.01";
  function ExplainButton({ section, title }) {
    const ctx = (0, import_react.useContext)(ExplainContext);
    if (!ctx) return null;
    const expanded = ctx.open === void 0 ? void 0 : ctx.open === section;
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
      "button",
      {
        type: "button",
        className: "s16-info",
        "data-section": section,
        "aria-expanded": expanded,
        "aria-label": `Marlo, your chargeback assistant. Explain ${title}`,
        onClick: () => ctx.onExplain(section),
        onKeyDown: (e) => {
          if (e.key === "Escape" && expanded) {
            e.stopPropagation();
            ctx.onExplain(section);
          }
        },
        children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("svg", { viewBox: "0 0 24 24", "aria-hidden": true, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: INFO }) })
      }
    );
  }

  // src/app/radar/_components/marlo-card.tsx
  init_define_process_env();
  var import_react4 = __toESM(require_react());

  // src/lib/marlo/items.ts
  init_define_process_env();

  // src/lib/marlo/copy.ts
  init_define_process_env();
  var CARDS = {
    1: {
      text: { main: `The figures for this period cover chargebacks and inquiries opened in the last 90 days, {range}. Each one counts by the day it opened, even if it was decided later. Figures marked "not affected by the date range" include every open one, whatever its age. Dates use your store's time zone.` },
      working: { main: "Last 90 days: {range}." }
    },
    2: {
      text: { main: "This shows when your figures were last brought up to date: {freshness}. Times are rounded to the nearest minute, hour or day. After a week it shows the date instead." },
      working: { main: "Last updated {freshness}." }
    },
    3: {
      text: { main: "This line points to the most pressing thing today. Chargebacks and inquiries due within 5 days come first, because once a deadline passes no response can be sent. On the Decide and Fight plans, if none is due that soon, it shows the ones we recommend you fight. Amounts in this line are rounded to whole dollars." },
      working: {
        none: "No chargeback or inquiry is open with time left to respond. Past-due ones are left out.",
        soon: "Due within 5 days: {subject}, {amount} in whole dollars. Past-due ones are left out.",
        fight: "Nothing is due within 5 days. Marked Fight: {subject}, {amount} in whole dollars.",
        decided: "Nothing is due within 5 days, and none is marked Fight: {subject}, {amount} in whole dollars.",
        open: "Nothing is due within 5 days. Open: {subject}, {amount} in whole dollars."
      }
    },
    4: {
      text: { main: "This is the total of the chargebacks opened in the last 90 days that WooPayments now shows as won: {won}. It is the amount the customer charged back, before any fees. A chargeback opened more than 90 days ago is not counted, even if it was won this week." },
      working: { main: "{count} chargebacks won, adding up to {won}." }
    },
    5: {
      text: { main: "{count} chargebacks opened in the last 90 days are now marked won. Inquiries are never counted here, because only a chargeback can be won." },
      working: { main: "{count} chargebacks marked won." }
    },
    6: {
      text: { main: 'This is the average size of the chargebacks you won in the last 90 days: {avg}. It is the total won back divided by the number won. It says "None yet" until one is won.' },
      working: { main: "{won} \xF7 {count} = {avg}." }
    },
    8: {
      text: { main: "This is every chargeback and inquiry that still needs a response, whatever day it opened: {value}. One that is answered, or whose deadline has passed, is not in it. The bar below shows each one by size, in red when 5 days or fewer are left." },
      working: { main: "{value} across every open chargeback and inquiry still needing a response." }
    },
    9: {
      text: { main: "This is the value of open chargebacks and inquiries whose response is due within 5 days: {value}. The bar below has five slots, red where something is due. Anything due today shows in the first slot." },
      working: { main: "{value} due within 5 days." }
    },
    10: {
      text: { main: "This is the total amount of the open chargebacks and inquiries we recommend you fight: {value}. It adds up the amounts at stake. It does not estimate what fighting will win back." },
      working: { main: "{value} across the ones marked Fight." }
    },
    11: {
      text: { main: "This is the total amount of every chargeback and inquiry opened in the last 90 days: {value}. Each one counts whatever happened to it afterwards." },
      working: { main: "{value} opened in the last 90 days." }
    },
    12: {
      text: { main: "{count} chargebacks opened in the last 90 days are now marked won. Amount recovered, {value}, is what the customers had charged back on them. Fees are not added or taken off." },
      working: { main: "{count} won, {value} recovered." }
    },
    15: {
      text: { main: "This splits the amount opened in the last 90 days by the customer's reason, largest first. The five largest reasons are named, and the rest are grouped as Other, which always comes last. Inquiries have their own group, unless it falls outside the top five. Percentages are rounded to whole numbers that add up to 100." },
      working: { main: "{top}: {topValue} of {total}." }
    },
    16: {
      text: { main: "This is the amount in question: {amount}. It is shown in US dollars to the cent." },
      working: { main: "{amount}." }
    },
    17: {
      text: { main: "This is the customer's claim in plain words: Fraud, Not received, Not as described, Duplicate, Cancelled or refunded, or Other. We read it from the reason WooPayments gives for the chargeback. An inquiry is shown as Inquiry, whatever it claims." },
      working: { main: "Reason: {reason}." }
    },
    18: {
      text: { main: "{ref} is this chargeback's own reference, made from its WooPayments record. It is not your order number." },
      working: { main: "Reference {ref}." }
    },
    19: {
      text: { main: "WooPayments says to respond by {time} on {date}. {daysLabel} counts the days from today to that date, in your store's time zone. It turns red when 5 days or fewer are left." },
      working: { main: "Respond by {time} on {date}, {daysLabel}. A deadline later today shows as due today." }
    },
    20: {
      text: { main: "Fight means we recommend sending a response. A chargeback of $25 or more is marked Fight when, on average, fighting wins back more than the response fee costs. It is marked Accept instead when a response can't include what the card network asks for on that kind of chargeback. Until you open it in Fight, we can't check that, so it shows no recommendation yet. Any other chargeback is marked Accept. An inquiry is marked Low chance when our estimate gives it less than an even chance, and Fight otherwise, after the same check. A chargeback or inquiry under $25 is marked Too small to fight, whatever its chance. You can still fight one marked Low chance or Too small to fight." },
      working: {
        chargebackUnder: "{amount}: under $25, so: Too small to fight.",
        chargebackOver: "{amount}: $25 or more. On average, fighting wins back more than the fee {yesno}. So: {verdict}. Our estimate uses our rules for this kind of chargeback, past results, and what we found on the order.",
        inquiryUnder: "{amount}: under $25, so: Too small to fight. The even-chance test is not needed.",
        inquiryOver: "{amount}: $25 or more. Our estimate gives it at least an even chance {yesno}. So: {verdict}.",
        blocked: "{amount}: $25 or more, and fighting wins back more than the fee on average. A response can't include what the card network asks for here, so: Accept.",
        unchecked: "{amount}: not checked yet. Open it in Fight to see whether a response can be sent."
      }
    },
    21: {
      text: { main: "This is the total amount of chargebacks and inquiries opened in the last 90 days: {value}. An inquiry is an early question from the customer's card issuer that can turn into a chargeback. It is the same total as Opened on the Overview." },
      working: { main: "{value} opened in the last 90 days." }
    },
    22: {
      text: { main: "{reason} is the largest named reason by value in the last 90 days, at {share}% of the total. It is rounded to a whole percent, so it can differ by one point from the {reason} bar below." },
      working: { main: "{topValue} \xF7 {total} = {share}%." }
    },
    23: {
      text: { main: "This splits the amount opened in the last 90 days by card network: Visa, Mastercard, Amex and Discover. Share is each network's part of that total, in whole percents that add up to 100." },
      working: { main: "{network}: {value}, {share}% of {total}." }
    },
    24: {
      text: { main: "This splits the amount of chargebacks that name a product, from the last 90 days, by product, largest first, with the rest grouped as Other. Each chargeback counts under the first product on its order. The chart shows only when at least half of the chargebacks name a product." },
      working: { main: "{top}: {topValue} of {total}." }
    },
    25: {
      text: {
        connected: "Your price depends on your store's average order value. Your store is in the {band} band, so Decide is {decide} and Fight is {fight}. Paying yearly costs ten times the monthly price.",
        decidePlan: "Your price depends on your store's average order value. Your store is in the {band} band, so Fight is {fight}. Paying yearly costs ten times the monthly price.",
        notConnected: "Your price depends on your store's average order value. Until you connect your store, the lowest price is shown: Decide from {decideFrom} and Fight from {fightFrom}. Connect your store to see your own price."
      },
      working: { main: "{band}: Decide {decide} a month, Fight {fight} a month; yearly is ten times the monthly price." }
    },
    26: {
      text: {
        both: "Of your open chargebacks and inquiries, {fights} are marked Fight and {others} are marked Low chance, Too small to fight or Accept. The purple part of the bar is the ones to fight, and the grey part is the rest, including any with no recommendation yet.",
        noOthers: "Of your open chargebacks and inquiries, {fights} are marked Fight. The purple bar is the ones to fight.",
        noOthersGrey: "Of your open chargebacks and inquiries, {fights} are marked Fight. The purple bar is the ones to fight. The grey part is the ones with no recommendation yet.",
        noFights: "None of your open chargebacks and inquiries is marked Fight, and {others} are marked Low chance, Too small to fight or Accept. The grey bar is the rest."
      },
      working: { main: "Fight {fights}, the rest {others}." }
    },
    27: {
      text: {
        main: "This follows the chargeback in three steps. Opened shows the day it opened, in your store's time zone. Responded and Decided say Not yet until a response is sent and the customer's card issuer decides.",
        noDate: "This follows the chargeback in three steps. Opened shows Done because WooPayments gave no opening date. Responded and Decided say Not yet until a response is sent and the customer's card issuer decides."
      },
      working: { main: "Opened {opened}. Responded: Not yet. Decided: Not yet." }
    },
    29: {
      text: { main: "This is the amount at stake on {ref}: {amount}. It is the amount the customer wants back." },
      working: { main: "{amount} at stake." }
    },
    30: {
      text: { main: "WooPayments sets the deadline: respond by {time} on {date}, in your store's time zone. If no response is sent by then, the customer keeps the {amount}." },
      working: { main: "Respond by {date}, {daysLabel}." }
    },
    31: {
      text: { main: "Fight takes five steps: what happened, what we found, questions, check and send, and sent. When there are no questions to answer, the questions step is skipped, so it takes four. You are on step {n}." },
      working: { main: "Step {n}: {stepName}." }
    },
    32: {
      text: { main: "These are the questions for this response: {m} in all. Details about your business that we ask only once come first, then questions about this chargeback." },
      working: { main: "Question {i} of {m}." }
    },
    33: {
      text: { main: "This lists what goes into your response: customer and order details, each piece of evidence we found, and your answers. {answers} counts your answers to this chargeback's questions, including No." },
      working: { main: "{answers} answers included." }
    },
    34: {
      text: { main: "Live means this is a real chargeback from WooPayments. Test mode means it is a test chargeback, so nothing real is at stake. When WooPayments doesn't say which, nothing is shown." },
      working: { main: "Mode: {mode}." }
    },
    35: {
      text: {
        many: "Your response can't be prepared yet: {open} questions still need an answer. Answer them, then prepare your response.",
        one: "Your response can't be prepared yet: 1 question still needs an answer. Answer it, then prepare your response."
      },
      working: { main: "{open} required questions still open." }
    },
    36: {
      text: { main: "This is the card network that carried the payment: {network}." },
      working: { main: "Card network: {network}." }
    }
  };
  var HOLD_LINE = "I can't explain this figure yet. If you have a question about it, write to hello@representments.com.";
  var FIXED_LINES = {
    introduction: "I'm Marlo, your chargeback assistant. I explain each figure on your screen using your store's own numbers.",
    firstVisit: "Tap \u24D8 on a section of a screen and I'll explain the figures there, using your store's own numbers.",
    // Stage 3 fix 1: a store with no figures yet; founder 2026-11-23, "approved".
    noFigures: "Your chargeback figures aren't here yet. Once they are, tap \u24D8 on any section and I'll explain the figures there, using your store's own numbers.",
    dueChargeback: "{ref} is due by {time} on {date}. If no response is sent by then, the {amount} is lost.",
    dueInquiry: "{ref} is an inquiry due by {time} on {date}. If it isn't answered by then, it can turn into a chargeback.",
    dueNotUsd: "{ref} is due by {time} on {date}. If no response is sent by then, the chargeback is lost.",
    dueButtonFight: "Start the response",
    dueButtonOther: "Open this chargeback",
    newSinceVisit: "Since your last visit, {c} new chargebacks and {i} new inquiries have come in, worth {amount}.",
    newButton: "See them",
    // Fix 10; founder 2026-11-22, "Yes to both" (via the Marlo PM).
    stepAside: "Step aside",
    error: "I can't load this explanation right now. Try again in a moment.",
    offline: "You're offline, so I can't load this explanation. It will load when you're back online.",
    timeout: "This explanation is taking too long to load. Try again in a moment.",
    higherDecide: "Decide tells you whether to fight or accept each chargeback.",
    // Founder 2026-11-24: the merchant presses send (0.2.7), so "Fight sends" was untrue.
    higherFight: "With Fight, you send a response to every chargeback you choose to fight, and you keep everything you win.",
    higherButton: "See plans",
    hold: HOLD_LINE
  };

  // src/lib/marlo/items.ts
  var hold = (h) => ({ kind: "hold", hold: h });
  var card = (id, slots = {}, variant = "main", working = "main") => ({ kind: "card", card: id, variant, working, slots });
  var money = (g, c) => g.usd ? c : hold("H18");
  var dated = (g, c) => g.zone ? c : hold("T4");
  function fill(template, slots) {
    const out = [];
    let last = 0;
    for (const m of template.matchAll(/\{(\w+)\}/g)) {
      if (m.index > last) out.push({ text: template.slice(last, m.index) });
      const value = slots[m[1]];
      if (value === void 0) throw new Error(`Marlo: no value for {${m[1]}}`);
      out.push({ slot: m[1], value });
      last = m.index + m[0].length;
    }
    if (last < template.length) out.push({ text: template.slice(last) });
    return out;
  }
  function render(item) {
    const c = CARDS[item.card];
    const text = c.text[item.variant];
    if (text === void 0) throw new Error(`Marlo: card ${item.card} has no variant ${item.variant}`);
    const working = item.working === null ? null : c.working[item.working];
    if (item.working !== null && working === void 0) throw new Error(`Marlo: card ${item.card} has no working line ${item.working}`);
    return { text: fill(text, item.slots), working: working == null ? null : fill(working, item.slots) };
  }
  function collapse(items) {
    const out = [];
    for (const it of items) {
      const last = out[out.length - 1];
      if (it.kind === "card") out.push(it);
      else if (last && last.kind === "hold") last.holds.push(it.hold);
      else out.push({ kind: "hold", holds: [it.hold] });
    }
    return out;
  }

  // src/app/radar/_components/marlo-panel.tsx
  init_define_process_env();
  var import_react3 = __toESM(require_react());

  // src/components/chatbot/MarloFace.tsx
  init_define_process_env();
  var import_react2 = __toESM(require_react());

  // src/components/chatbot/marlo-face-model.ts
  init_define_process_env();
  var INK = "#08060F";
  var CREAM = "#F2EFE8";
  var PURPLE = "#7A00E6";
  var WHITE = "#FFFFFF";
  var LINE = 1.5;
  var BASE = 166;
  var VIEW_FULL = "-28 -24 256 226";
  var FULL_W = 256;
  var FULL_H = 226;
  var KEY_T = { idle: 0.4, noticing: 0.5, listening: 0.43, thinking: 0.8, answering: 0.2, resting: 1 };
  var LC = { amp: 0.9, sq: 0.6, spring: [170, 20], talk: 6.5, take: 1.15 };
  function faceStyle(size) {
    const tight = size <= 48;
    const width = tight ? size : Math.round(size * FULL_W / FULL_H);
    return { hands: !tight, tight, viewBox: tight ? tightView(size) : VIEW_FULL, width, height: size };
  }
  function tightView(size) {
    const half = size / 2;
    const r = 70 * half / (half - LINE / 2);
    return [100 - r, 96 - r, 2 * r, 2 * r].map((n) => +n.toFixed(2)).join(" ");
  }
  var NUM = ["bx", "by", "sx", "sy", "rot", "px", "py", "es", "lDy", "lA", "lK", "rDy", "rA", "rK", "mw", "mo", "mc", "mr", "mx", "hLx", "hLy", "hLa", "hRx", "hRy", "hRa", "esL"];
  var NO_LOOK = { x: 0, y: 0 };
  var clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  var f = (n) => String(Math.round(n * 100) / 100);
  function blinkAt(T, per, ph) {
    const x = (T + ph) % per;
    if (x < 0.07) return 1 - x / 0.07 * 0.95;
    if (x < 0.16) return 0.05 + (x - 0.07) / 0.09 * 0.95;
    return 1;
  }
  function pulse(T, per, w) {
    const x = T % per / w;
    return x < 1 ? Math.sin(Math.PI * x) : 0;
  }
  function pose(st, t, T, look) {
    const A = LC.amp;
    const p = {
      bx: 0,
      by: 0,
      sx: 1,
      sy: 1,
      rot: 0,
      px: look.x,
      py: look.y,
      lid: 1,
      es: 1,
      lDy: 0,
      lA: -3,
      lK: 5,
      rDy: -9,
      rA: 8,
      rK: 13,
      mw: 54,
      mo: 0.85,
      mc: 0.6,
      mr: 0,
      mx: 2,
      happy: false,
      closed: false,
      gasp: false,
      lens: false,
      esL: 1,
      hLx: 28,
      hLy: 146,
      hLa: 118,
      hRx: 172,
      hRy: 146,
      hRa: 62,
      hLt: "open",
      hRt: "open"
    };
    let k, c, e;
    switch (st) {
      case "idle":
        c = Math.sin(2 * Math.PI * T / 3.2);
        p.sy = 1 + 0.016 * A * c;
        p.sx = 1 - 0.012 * A * c;
        p.lid = blinkAt(T, 3.7, 0);
        p.rDy -= 6 * pulse(T, 5.3, 0.5);
        p.mo = 0;
        p.mc = 0.75;
        p.mw = 46;
        p.mx = 0;
        p.px = look.x * 0.7;
        p.py = look.y * 0.7;
        e = Math.sin(2 * Math.PI * T / 3.2);
        p.hLy += 2.5 * e;
        p.hRy += 2.5 * Math.sin(2 * Math.PI * T / 3.2 + 0.7);
        break;
      case "noticing":
        if (t < 0.1) {
          p.sy = 1 - 0.1 * A;
          p.sx = 1 + 0.07 * A;
        } else if (t < 0.36) {
          k = (t - 0.1) / 0.26;
          p.by = -14 * A * Math.sin(Math.PI * k);
          c = Math.cos(Math.PI * k);
          p.sy = 1 + 0.08 * A * c;
          p.sx = 1 - 0.05 * A * c;
        }
        p.es = 1.14 * LC.take;
        p.lDy = -13;
        p.lA = -6;
        p.lK = 8;
        p.rDy = -17;
        p.rA = -4;
        p.rK = 9;
        p.mw = 32;
        p.mo = 0.7;
        p.mr = 0;
        p.gasp = true;
        p.mc = 0;
        p.lid = t < 0.07 ? 0.1 : 1;
        p.hRt = "wave";
        p.hRx = 188;
        p.hRy = 48;
        p.hRa = -72 + (t < 1.8 ? 14 * Math.sin(2 * Math.PI * t / 0.45) : 0);
        p.hLt = "open";
        p.hLx = 20;
        p.hLy = 96;
        p.hLa = 205;
        break;
      case "listening":
        p.rot = -9 * A;
        p.by = 2.5 * A * Math.pow(Math.max(0, Math.sin(2 * Math.PI * T / 1.7)), 2);
        p.es = 1.1;
        p.lDy = -7;
        p.lA = -4;
        p.rDy = -11;
        p.rA = 0;
        p.mw = 20;
        p.mo = 0.3;
        p.mr = 0.9;
        p.mc = 0.1;
        p.lid = blinkAt(T, 4.3, 1.1);
        p.px = 0.3;
        p.py = 0.85;
        p.bx = 3 * A;
        p.hRt = "cup";
        p.hRx = 182;
        p.hRy = 84;
        p.hRa = 192;
        break;
      case "thinking":
        p.lDy = -11;
        p.lA = -10;
        p.lK = 7;
        p.rDy = 5;
        p.rA = 10;
        p.rK = 3;
        p.mw = 22;
        p.mo = 0.1;
        p.mc = -0.25;
        p.mx = 15;
        p.mr = 0.3;
        p.rot = 3 * A * Math.sin(2 * Math.PI * T / 3);
        p.lid = blinkAt(T, 5, 2);
        p.lens = true;
        p.esL = 1.32;
        p.px = -0.15;
        p.py = 0.3;
        p.hLt = "fist";
        p.hLx = 36;
        p.hLy = 124;
        p.hLa = -45;
        p.hRt = "open";
        p.hRx = 170;
        p.hRy = 148;
        p.hRa = 60;
        break;
      case "answering": {
        const V = [0.55, 0.8, 0.45, 0.7, 0.6, 0.85, 0.5, 0.75];
        p.mo = V[Math.floor(T * LC.talk) % V.length];
        p.mr = 0;
        p.mc = 0.55;
        p.mw = 52;
        p.mx = 0;
        e = pulse(T, 1.4, 0.35);
        p.lDy = -9 - 4 * e;
        p.lA = -6;
        p.rDy = -13 - 4 * e;
        p.rA = 2;
        p.by = -2.5 * A * e;
        p.lid = blinkAt(T, 3.3, 0.4);
        p.px = look.x * 0.3;
        p.py = 0.05 + look.y * 0.3;
        p.hRt = "open";
        p.hRx = 186;
        p.hRy = 110 - 9 * e;
        p.hRa = -28 - 12 * e;
        break;
      }
      case "resting":
        p.closed = true;
        p.lDy = 5;
        p.rDy = 4;
        p.lA = -2;
        p.rA = 2;
        p.lK = 3;
        p.rK = 3;
        p.mw = 18;
        p.mo = 0;
        p.mc = 0.35;
        p.by = 4;
        p.sy = 0.93 + 0.016 * Math.sin(2 * Math.PI * T / 4.6);
        p.sx = 1.05;
        p.rot = -6 * A;
        p.px = 0;
        p.py = 0;
        p.hLt = "open";
        p.hRt = "open";
        p.hLx = 34;
        p.hLy = 164;
        p.hLa = 172;
        p.hRx = 166;
        p.hRy = 164;
        p.hRa = 8;
        break;
    }
    p.sx = 1 + (p.sx - 1) * LC.sq;
    p.sy = 1 + (p.sy - 1) * LC.sq;
    return p;
  }
  var HIDE = { display: "none" };
  var show = (a) => ({ display: "inline", ...a });
  function handFrame(fr, side, x, y, a, type) {
    fr[`hand${side}`] = { transform: `translate(${f(x)} ${f(y)}) rotate(${f(a)}) scale(1.3)`, "data-shape": type };
    const fist = type === "fist" || type === "point";
    fr[`hPoint${side}`] = type === "point" ? show({}) : HIDE;
    fr[`hFist${side}`] = fist ? show({}) : HIDE;
    fr[`hFistLn${side}`] = fist ? show({}) : HIDE;
    if (fist) {
      fr[`hOpen${side}`] = HIDE;
    } else {
      const lx = type === "cup" ? 10 : 13;
      fr[`hOpen${side}`] = show({ d: `M-9 -8 Q-2 -11 ${lx} -7 Q${lx + 7} 0 ${lx} 7 Q-2 11 -9 8 Q-12 0 -9 -8Z` });
    }
  }
  function frameOf(p, s) {
    const fr = {};
    const fx = clamp(p.px, -1, 1) * 4;
    const fy = clamp(p.py, -1, 1) * 3;
    fr.rig = { transform: `translate(${f(100 + p.bx)} ${f(BASE + p.by)}) rotate(${f(p.rot)}) scale(${f(p.sx)} ${f(p.sy)}) translate(-100 -${BASE})` };
    const ex = [77, 123];
    for (let i = 0; i < 2; i++) {
      const cx = ex[i] + fx;
      const cy = 82 + fy;
      const grow = p.es * (i === 0 ? p.esL : 1);
      const rx = 17 * grow;
      const ry = 20 * grow;
      if (p.happy || p.closed || p.lid < 0.14) {
        const d = p.happy ? `M${f(cx - rx)} ${f(cy + 4)} Q${f(cx)} ${f(cy - ry * 1.25)} ${f(cx + rx)} ${f(cy + 4)}` : `M${f(cx - rx)} ${f(cy + 2)} Q${f(cx)} ${f(cy + ry * 0.7)} ${f(cx + rx)} ${f(cy + 2)}`;
        fr[`shut${i}`] = show({ d });
        fr[`eyeW${i}`] = HIDE;
        fr[`pupil${i}`] = HIDE;
        fr[`catch${i}`] = HIDE;
        fr[`lid${i}`] = HIDE;
        continue;
      }
      fr[`shut${i}`] = HIDE;
      const lry = ry * p.lid;
      const lcy = cy + ry * (1 - p.lid) * 0.45;
      const ox = clamp(p.px, -1, 1) * rx * 0.42;
      const oy = clamp(p.py, -1, 1) * lry * 0.38;
      fr[`eyeW${i}`] = show({ cx: f(cx), cy: f(lcy), rx: f(rx), ry: f(lry) });
      if (p.lid > 0.4) {
        const r = Math.min(8.6 * p.es, lry * 0.8);
        const pcx = cx + ox;
        const pcy = lcy + oy;
        fr[`pupil${i}`] = show({ cx: f(pcx), cy: f(pcy), r: f(r) });
        fr[`catch${i}`] = show({ cx: f(pcx - 2.8), cy: f(pcy - 3), r: f(r * 0.34) });
      } else {
        fr[`pupil${i}`] = HIDE;
        fr[`catch${i}`] = HIDE;
      }
      const ty = lcy - lry;
      fr[`lid${i}`] = s.tight ? HIDE : show({ d: `M${f(cx - rx - 4)} ${f(ty + 6)} Q${f(cx)} ${f(ty - 4)} ${f(cx + rx + 4)} ${f(ty + 6)}` });
    }
    const brows = [
      { cx: 75, cy: 51 + p.lDy, a: p.lA, k: p.lK },
      { cx: 126, cy: 47 + p.rDy, a: -p.rA, k: p.rK }
    ];
    brows.forEach((b, j) => {
      const cx = b.cx + fx;
      const cy = b.cy + fy * 1.2;
      const ar = b.a * Math.PI / 180;
      const c2 = Math.cos(ar);
      const sn = Math.sin(ar);
      const L = 30;
      fr[`brow${j}`] = {
        d: `M${f(cx - L / 2 * c2)} ${f(cy - L / 2 * sn)} Q${f(cx + b.k * sn)} ${f(cy - b.k * c2)} ${f(cx + L / 2 * c2)} ${f(cy + L / 2 * sn)}`
      };
    });
    const mx0 = 100 + p.mx + fx;
    const my0 = 121 + fy;
    const w = p.mw * (1 - 0.55 * p.mr);
    const c = p.mc;
    const o = p.mo;
    const Lx = mx0 - w / 2;
    const Rx = mx0 + w / 2;
    const Ly = my0 - c * 7;
    const Ry = my0 - c * 7 - c * 1.5;
    const ux = mx0;
    const uy = my0 + c * 5 - o * 2 - p.mr * o * 10;
    const lx = mx0;
    const ly = my0 + c * 5 + o * 44 + p.mr * o * 6;
    const ticks = c > 0.4 && !p.gasp;
    fr.ticks = ticks ? show({ d: `M${f(Lx - 2)} ${f(Ly - 5)} Q${f(Lx - 6)} ${f(Ly)} ${f(Lx - 2)} ${f(Ly + 5)}M${f(Rx + 2)} ${f(Ry - 5)} Q${f(Rx + 6)} ${f(Ry)} ${f(Rx + 2)} ${f(Ry + 5)}` }) : HIDE;
    fr.mLine = HIDE;
    fr.mOpen = HIDE;
    fr.teeth = HIDE;
    fr.tongue = HIDE;
    fr.gasp = HIDE;
    fr.gaspIn = HIDE;
    if (o < 0.06) {
      fr.mLine = show({ d: `M${f(Lx)} ${f(Ly)} Q${f(ux)} ${f(uy + c * 3)} ${f(Rx)} ${f(Ry)}` });
    } else if (p.gasp) {
      const orx = 13 + o * 7;
      const ory = 5 + o * 12;
      const ocy = my0 + 4 + ory * 0.5;
      fr.gasp = show({ cx: f(mx0), cy: f(ocy), rx: f(orx), ry: f(ory) });
      if (o > 0.3) fr.gaspIn = show({ cx: f(mx0), cy: f(ocy + ory * 0.55), rx: f(orx * 0.6), ry: f(ory * 0.3) });
    } else {
      const d = `M${f(Lx)} ${f(Ly)} Q${f(ux)} ${f(uy)} ${f(Rx)} ${f(Ry)} Q${f(lx)} ${f(ly)} ${f(Lx)} ${f(Ly)}Z`;
      fr.mOpen = show({ d });
      fr.mClip = { d };
      const T2 = 4 + o * 7;
      fr.teeth = show({ d: `M${f(Lx - 4)} ${f(Ly - 6)} Q${f(ux)} ${f(uy - 6)} ${f(Rx + 4)} ${f(Ry - 6)} L${f(Rx + 4)} ${f(Ry + T2)} Q${f(ux)} ${f(uy + T2)} ${f(Lx - 4)} ${f(Ly + T2)}Z` });
      if (o > 0.25) {
        const ay = (Ly + 2 * ly + Ry) / 4;
        fr.tongue = show({ cx: f(lx + w * 0.04), cy: f(ay + 2), rx: f(w * 0.22), ry: f(4 + o * 5) });
      }
    }
    if (s.hands) {
      fr.lens = p.lens ? show({ transform: `translate(${f(77 + fx)} ${f(82 + fy)})` }) : HIDE;
      handFrame(fr, "L", p.hLx, p.hLy, p.hLa, p.hLt);
      handFrame(fr, "R", p.hRx, p.hRy, p.hRa, p.hRt);
    }
    return fr;
  }
  function stillPose(st) {
    return pose(st, KEY_T[st], KEY_T[st], NO_LOOK);
  }
  function stillFrame(st, s) {
    return frameOf(stillPose(st), s);
  }
  var FaceRig = class {
    constructor(state, now) {
      __publicField(this, "x", {});
      __publicField(this, "v", {});
      __publicField(this, "state");
      __publicField(this, "t0");
      this.state = state;
      this.t0 = now;
      this.snap(stillPose(state));
    }
    setState(st, now) {
      if (st === this.state) return;
      this.state = st;
      this.t0 = now;
    }
    /** Jump to the still of the current state and stop every spring. */
    rest() {
      const p = stillPose(this.state);
      this.snap(p);
      return p;
    }
    snap(p) {
      for (const k of NUM) {
        this.x[k] = p[k];
        this.v[k] = 0;
      }
    }
    /**
     * Advance by dt seconds toward the live pose, or toward the still when
     * settling. Returns the drawn pose and whether the springs have come to rest.
     */
    step(now, dt, look, settling) {
      const target = settling ? stillPose(this.state) : pose(this.state, (now - this.t0) / 1e3, now / 1e3, look);
      const [K0, D] = LC.spring;
      const out = { ...target };
      let rested = true;
      for (const k of NUM) {
        const K = K0 * (k.charAt(0) === "m" ? 2.2 : 1);
        const xv = this.x[k] ?? target[k];
        let vv = this.v[k] ?? 0;
        vv += (target[k] - xv) * K * dt;
        vv *= Math.exp(-D * dt);
        const nx = xv + vv * dt;
        this.x[k] = nx;
        this.v[k] = vv;
        out[k] = nx;
        if (Math.abs(target[k] - nx) > 0.02 || Math.abs(vv) > 0.05) rested = false;
      }
      if (settling && rested) {
        this.snap(target);
        return { pose: target, rested: true };
      }
      return { pose: out, rested: false };
    }
  };

  // src/components/chatbot/marlo.module.css
  var marlo_default = {
    launcher: "marlo_launcher",
    face: "marlo_face",
    hint: "marlo_hint",
    hintIn: "marlo_hintIn",
    panel: "marlo_panel",
    head: "marlo_head",
    headFace: "marlo_headFace",
    who: "marlo_who",
    name: "marlo_name",
    headClose: "marlo_headClose",
    scene: "marlo_scene",
    scroll: "marlo_scroll",
    marlo: "marlo_marlo",
    visitor: "marlo_visitor",
    visitorRow: "marlo_visitorRow",
    quick: "marlo_quick",
    route: "marlo_route",
    typing: "marlo_typing",
    dotSettle: "marlo_dotSettle",
    dotSettleCalm: "marlo_dotSettleCalm",
    composer: "marlo_composer",
    cardRow: "marlo_cardRow",
    cardSkip: "marlo_cardSkip",
    copy: "marlo_copy",
    card: "marlo_card",
    cardForm: "marlo_cardForm",
    cardLabel: "marlo_cardLabel",
    cardNext: "marlo_cardNext",
    cardTerms: "marlo_cardTerms",
    cardError: "marlo_cardError",
    cardLive: "marlo_cardLive",
    ready: "marlo_ready",
    bloom: "marlo_bloom",
    done: "marlo_done",
    doneTitle: "marlo_doneTitle",
    doneBody: "marlo_doneBody",
    forward: "marlo_forward"
  };

  // src/components/chatbot/MarloFace.tsx
  var import_jsx_runtime3 = __toESM(require_jsx_runtime());
  var SETTLE_MS = 5e3;
  var LEAD_MS = 1e3;
  var JSX_NAME = {
    "stroke-width": "strokeWidth",
    "data-shape": "data-shape"
  };
  function jsx4(a) {
    const o = {};
    if (!a) return o;
    for (const k of Object.keys(a)) o[JSX_NAME[k] ?? k] = a[k];
    return o;
  }
  var LN = { strokeWidth: LINE, vectorEffect: "non-scaling-stroke" };
  var OL = { ...LN, stroke: INK, strokeLinejoin: "round", strokeLinecap: "round" };
  function MarloFace({ state, size, reduced, wakeOnMount = true, scene, className }) {
    const svgRef = (0, import_react2.useRef)(null);
    const clipId = `marlo-mouth-${(0, import_react2.useId)().replace(/[^a-zA-Z0-9]/g, "")}`;
    const style = faceStyle(size);
    const [first] = (0, import_react2.useState)(() => stillFrame(state, style));
    const ctl = (0, import_react2.useRef)(null);
    const stateRef = (0, import_react2.useRef)(state);
    stateRef.current = state;
    const wakeOnMountRef = (0, import_react2.useRef)(wakeOnMount);
    (0, import_react2.useEffect)(() => {
      const svg = svgRef.current;
      if (!svg) return;
      const parts = /* @__PURE__ */ new Map();
      svg.querySelectorAll("[data-p]").forEach((el) => parts.set(el.getAttribute("data-p"), el));
      const painted = /* @__PURE__ */ new Map();
      parts.forEach((el, k) => {
        const now2 = {};
        for (const a of el.attributes) now2[a.name] = a.value;
        painted.set(k, now2);
      });
      const paint = (fr) => {
        for (const [k, attrs] of Object.entries(fr)) {
          const el = parts.get(k);
          if (!el) continue;
          const was = painted.get(k) ?? {};
          for (const [name, value] of Object.entries(attrs)) {
            if (was[name] === value) continue;
            el.setAttribute(name, value);
            was[name] = value;
          }
          painted.set(k, was);
        }
      };
      if (reduced) {
        paint(stillFrame(stateRef.current, style));
        ctl.current = { setState: (st) => paint(stillFrame(st, style)) };
        return () => {
          ctl.current = null;
        };
      }
      const now = () => performance.now();
      const rig = new FaceRig(stateRef.current, now());
      let raf = 0;
      let last = now();
      let runStart = now();
      let settled = !wakeOnMountRef.current;
      let onScreen = true;
      let pointer = null;
      const look = () => {
        if (!pointer) return { x: 0, y: 0 };
        const r = svg.getBoundingClientRect();
        if (!r.width) return { x: 0, y: 0 };
        const dx = (pointer.x - (r.left + r.width / 2)) / Math.max(r.width * 1.1, 1);
        const dy = (pointer.y - (r.top + r.height / 2)) / Math.max(r.height * 1.1, 1);
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        const k = Math.min(1, d) / d;
        return { x: dx * k, y: dy * k };
      };
      const running = () => onScreen && !settled && !(typeof document !== "undefined" && document.hidden);
      const tick = () => {
        raf = 0;
        const t = now();
        const dt = Math.min(0.05, (t - last) / 1e3);
        last = t;
        if (t >= runStart + SETTLE_MS) {
          paint(frameOf(rig.rest(), style));
          settled = true;
          return;
        }
        const settling = t >= runStart + SETTLE_MS - LEAD_MS;
        const { pose: pose2, rested } = rig.step(t, dt, settling ? { x: 0, y: 0 } : look(), settling);
        paint(frameOf(pose2, style));
        if (rested) settled = true;
        schedule();
      };
      const schedule = () => {
        if (!raf && running()) {
          last = now();
          raf = requestAnimationFrame(tick);
        }
      };
      const stop = () => {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
      };
      const wake = () => {
        if (settled) {
          runStart = now();
          settled = false;
        }
        schedule();
      };
      ctl.current = {
        setState: (st) => {
          if (st === rig.state) return;
          rig.setState(st, now());
          wake();
        }
      };
      const onMove = (e) => {
        pointer = { x: e.clientX, y: e.clientY };
      };
      const host = svg.parentElement;
      window.addEventListener("pointermove", onMove, { passive: true });
      host?.addEventListener("pointerenter", wake);
      const onVisibility = () => document.hidden ? stop() : schedule();
      document.addEventListener("visibilitychange", onVisibility);
      let io = null;
      if (typeof IntersectionObserver === "function") {
        io = new IntersectionObserver((entries) => {
          onScreen = entries[entries.length - 1]?.isIntersecting ?? true;
          if (onScreen) schedule();
          else stop();
        });
        io.observe(svg);
      }
      schedule();
      return () => {
        stop();
        ctl.current = null;
        window.removeEventListener("pointermove", onMove);
        host?.removeEventListener("pointerenter", wake);
        document.removeEventListener("visibilitychange", onVisibility);
        io?.disconnect();
      };
    }, [reduced, size]);
    (0, import_react2.useEffect)(() => {
      ctl.current?.setState(state);
    }, [state]);
    const [grown, setGrown] = (0, import_react2.useState)(reduced);
    (0, import_react2.useEffect)(() => {
      const set = svgRef.current?.querySelector('[data-p="set"]');
      if (set) void getComputedStyle(set).opacity;
      setGrown(true);
    }, []);
    const p = (name) => ({ "data-p": name, ...jsx4(first[name]) });
    const hand = (side) => /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("g", { ...p(`hand${side}`), children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("rect", { ...p(`hPoint${side}`), x: "2", y: "-4", width: "20", height: "8", rx: "4", fill: CREAM, stroke: INK, strokeLinejoin: "round", ...LN }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("ellipse", { ...p(`hFist${side}`), cx: "0", cy: "0", rx: "10", ry: "9.5", fill: CREAM, stroke: INK, strokeLinejoin: "round", ...LN }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("path", { ...p(`hFistLn${side}`), d: "M4 -5 Q8 0 4 5", fill: "none", stroke: INK, strokeLinecap: "round", ...LN }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("path", { ...p(`hOpen${side}`), fill: CREAM, stroke: INK, strokeLinejoin: "round", ...LN }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("ellipse", { ...p(`hThumb${side}`), cx: "-1", cy: "-9.5", rx: "4.4", ry: "6.6", transform: "rotate(50 -1 -9.5)", fill: CREAM, stroke: INK, strokeLinejoin: "round", ...LN })
    ] });
    const withScene = scene === "office" && !style.tight;
    return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
      "svg",
      {
        ref: svgRef,
        className: [className, withScene ? marlo_default.scene : null].filter(Boolean).join(" ") || void 0,
        viewBox: style.viewBox,
        width: style.width,
        height: style.height,
        overflow: "visible",
        "aria-hidden": "true",
        focusable: "false",
        "data-state": state,
        "data-scene": withScene ? grown ? "b" : "a" : void 0,
        "data-reduced": withScene && reduced ? "" : void 0,
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("defs", { children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("clipPath", { id: clipId, children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("path", { ...p("mClip") }) }) }),
          withScene ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("path", { "data-p": "ground", d: "M40 174 H160", fill: "none", ...OL }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("g", { "data-p": "set", children: [
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("path", { d: "M30 174 H216", fill: "none", ...OL }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("rect", { x: "32", y: "163", width: "40", height: "11", rx: "2", fill: WHITE, ...OL }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("path", { d: "M40 163 V174 M46 167 H66 M46 171 H60", fill: "none", ...OL }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("rect", { x: "180", y: "4", width: "44", height: "46", rx: "1", fill: "none", ...OL }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("path", { d: "M180 15 H224 M188 0 V8 M216 0 V8 M191 15 V50 M202 15 V50 M213 15 V50 M180 27 H224 M180 39 H224", fill: "none", ...OL }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("rect", { x: "190", y: "154", width: "20", height: "20", rx: "2", fill: "none", ...OL }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("path", { d: "M195 154 L191 139 M200 154 V136 M205 154 L210 141", fill: "none", ...OL })
            ] })
          ] }) : null,
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("g", { ...p("rig"), children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("circle", { ...p("head"), cx: "100", cy: "96", r: "70", fill: PURPLE, stroke: INK, ...LN }),
            [0, 1].map((i) => /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("g", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("ellipse", { ...p(`eyeW${i}`), fill: CREAM, stroke: INK, ...LN }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("circle", { ...p(`pupil${i}`), fill: INK }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("circle", { ...p(`catch${i}`), fill: CREAM }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("path", { ...p(`lid${i}`), fill: "none", stroke: INK, strokeLinecap: "round", ...LN }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("path", { ...p(`shut${i}`), fill: "none", stroke: INK, strokeLinecap: "round", ...LN })
            ] }, i)),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("path", { ...p("brow0"), fill: "none", stroke: INK, strokeLinecap: "round", ...LN }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("path", { ...p("brow1"), fill: "none", stroke: INK, strokeLinecap: "round", ...LN }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("path", { ...p("ticks"), fill: "none", stroke: INK, strokeLinecap: "round", ...LN }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("path", { ...p("mLine"), fill: "none", stroke: INK, strokeLinecap: "round", ...LN }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("path", { ...p("mOpen"), fill: INK, stroke: INK, strokeLinejoin: "round", ...LN }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("g", { clipPath: `url(#${clipId})`, children: [
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("path", { ...p("teeth"), fill: CREAM }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("ellipse", { ...p("tongue"), fill: CREAM })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("ellipse", { ...p("gasp"), fill: INK, stroke: INK, ...LN }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("ellipse", { ...p("gaspIn"), fill: CREAM }),
            style.hands ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
              hand("L"),
              hand("R"),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("g", { ...p("lens"), children: [
                /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("g", { "data-p": "lensHandle", transform: "translate(-19.8 19.8) rotate(135)", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("rect", { x: "-2", y: "-5", width: "27", height: "10", rx: "3.5", fill: CREAM, stroke: INK, ...LN }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("path", { d: "M8 -5 V5", fill: "none", stroke: INK, ...LN })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                  "path",
                  {
                    "data-p": "lensRim",
                    fillRule: "evenodd",
                    d: "M-28 0 a28 28 0 1 0 56 0 a28 28 0 1 0 -56 0Z M-22 0 a22 22 0 1 0 44 0 a22 22 0 1 0 -44 0Z",
                    fill: CREAM,
                    stroke: INK,
                    ...LN
                  }
                )
              ] })
            ] }) : null
          ] })
        ]
      }
    );
  }

  // src/app/radar/_components/marlo-panel.tsx
  var import_jsx_runtime4 = __toESM(require_jsx_runtime());
  var MarloContext = (0, import_react3.createContext)(null);
  var MARLO_NAME = "Marlo, your chargeback assistant";
  function useReducedMotion() {
    const query = "(prefers-reduced-motion: reduce)";
    const [reduced, setReduced] = (0, import_react3.useState)(() => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(query).matches);
    (0, import_react3.useEffect)(() => {
      if (typeof window.matchMedia !== "function") return;
      const mq = window.matchMedia(query);
      const on = () => setReduced(mq.matches);
      mq.addEventListener?.("change", on);
      return () => mq.removeEventListener?.("change", on);
    }, []);
    return reduced;
  }
  var CLOSE = "M3 3L13 13M13 3L3 13";
  function MarloPanel({ state, at, onClose, children, label }) {
    const reduced = useReducedMotion();
    const store = (0, import_react3.useContext)(MarloContext);
    const switchId = (0, import_react3.useId)();
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
      "div",
      {
        className: "marlo-panel",
        "data-marlo-panel": "",
        "data-at": at,
        role: at ? "dialog" : "region",
        "aria-label": label ?? MARLO_NAME,
        onKeyDown: (e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            onClose();
          }
        },
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "marlo-ph", children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "marlo-scene", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(MarloFace, { state, size: 106, reduced, scene: "office" }) }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("b", { children: "Marlo" }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { type: "button", className: "marlo-x", "aria-label": `${MARLO_NAME}. Close`, onClick: onClose, children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("svg", { width: "16", height: "16", viewBox: "0 0 16 16", "aria-hidden": "true", focusable: "false", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("path", { d: CLOSE, stroke: "currentColor", strokeWidth: "1.5", fill: "none" }) }) })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "marlo-pb", children }),
          store ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "marlo-pf", children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { id: switchId, children: "Don't open by itself" }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { type: "button", role: "switch", className: "marlo-sw", "aria-checked": store.quiet, "aria-labelledby": switchId, onClick: () => store.setQuiet(!store.quiet) })
          ] }) : null
        ]
      }
    );
  }
  var MarloBoundary = class extends import_react3.Component {
    constructor() {
      super(...arguments);
      __publicField(this, "state", { broke: false });
    }
    static getDerivedStateFromError() {
      return { broke: true };
    }
    componentDidCatch() {
      this.props.onError?.();
    }
    render() {
      return this.state.broke ? this.props.fallback : this.props.children;
    }
  };
  var FAILURE_LINE = { error: FIXED_LINES.error, offline: FIXED_LINES.offline, timeout: FIXED_LINES.timeout };

  // src/app/radar/_components/marlo-card.tsx
  var import_jsx_runtime5 = __toESM(require_jsx_runtime());
  function Pieces({ p }) {
    return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(import_jsx_runtime5.Fragment, { children: p.map((x, i) => "text" in x ? /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { children: x.text }, i) : /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { "data-slot": x.slot, children: x.value }, i)) });
  }
  function ExplainSlot({ section, items, title }) {
    const ctx = (0, import_react4.useContext)(ExplainContext);
    if (!ctx || ctx.open !== section) return null;
    return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "marlo-anchor", children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(ExplainPanel, { section, items, title, onClose: () => {
      ctx.onExplain(section);
      document.querySelector(`button.s16-info[data-section="${section}"]`)?.focus();
    } }) });
  }
  function ExplainPanel({ section, items, title, onClose }) {
    const store = (0, import_react4.useContext)(MarloContext);
    const [failure, setFailure] = (0, import_react4.useState)(() => typeof navigator !== "undefined" && navigator.onLine === false ? "offline" : null);
    const [intro] = (0, import_react4.useState)(() => store !== null && !store.introduced);
    (0, import_react4.useEffect)(() => {
      if (intro) store?.markIntroduced();
    }, []);
    const toFigure = () => {
      onClose();
      const el = document.querySelector(`[data-testid="${section}"]`);
      el?.scrollIntoView?.({ block: "center" });
      el?.querySelector("h2")?.focus?.();
    };
    return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(MarloPanel, { state: failure ? "resting" : "answering", onClose, children: [
      intro && !failure ? /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { className: "marlo-intro", children: FIXED_LINES.introduction }) : null,
      failure ? /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(FailureLines, { failure, title, toFigure }) : /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(MarloBoundary, { onError: () => setFailure("error"), fallback: null, children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(CardFrom, { section, items }) })
    ] });
  }
  function CardFrom({ section, items }) {
    return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(MarloCard, { section, items: items() });
  }
  function FailureLines({ failure, title, toFigure }) {
    return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(import_jsx_runtime5.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { "data-marlo-failure": failure, children: FAILURE_LINE[failure] }),
      title && toFigure ? /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { type: "button", className: "marlo-link", onClick: toFigure, children: title }) : null
    ] });
  }
  function MarloCard({ section, items }) {
    return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "marlo-card", "data-marlo-section": section, role: "region", "aria-label": "Marlo", children: collapse(items).map((it, i) => {
      if (it.kind === "hold") return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { "data-hold": it.holds.join(" "), children: HOLD_LINE }, i);
      const r = render(it);
      return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { "data-card": String(it.card), children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Pieces, { p: r.text }) }),
        r.working ? /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { className: "marlo-working", children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Pieces, { p: r.working }) }) : null
      ] }, i);
    }) });
  }

  // src/lib/marlo/sections.ts
  init_define_process_env();

  // src/lib/marlo/constants.ts
  init_define_process_env();
  var MIN_FIGHT_CENTS = 2500;

  // src/lib/marlo/sections.ts
  function pageHead(g, f2) {
    const items = f2.period === "range" ? [hold("C1R")] : f2.period === "counts" ? [hold("H4")] : [];
    items.push(f2.freshness ? dated(g, card(2, { freshness: f2.freshness })) : hold("H1"));
    return items;
  }
  function fightHead(f2) {
    return [hold("H20"), ...f2.mode ? [card(34, { mode: f2.mode })] : []];
  }
  function overviewTopLine(g, f2) {
    const slots = f2.branch === "none" ? {} : { subject: f2.subject, amount: f2.amount };
    const items = [f2.branch === "none" ? card(3, {}, "main", "none") : money(g, card(3, slots, "main", f2.branch))];
    if (f2.fightButton === "count") items.push(hold("H4"));
    else if (f2.fightButton) items.push(card(18, { ref: f2.fightButton }));
    if (f2.refundRef) items.push(card(18, { ref: f2.refundRef }));
    return items;
  }
  function overviewHero(g, f2) {
    return [
      money(g, card(4, { won: f2.won, count: f2.count })),
      card(5, { count: f2.count }),
      hold("H2"),
      f2.avg === null ? card(6, { avg: "None yet" }, "main", null) : money(g, card(6, { avg: f2.avg, won: f2.won, count: f2.count })),
      hold("H3"),
      hold("H19")
    ];
  }
  function openNow(g, f2) {
    const items = [hold("H4"), money(g, card(8, { value: f2.needs })), hold("H4"), money(g, card(9, { value: f2.due }))];
    if (f2.fight !== null) items.push(hold("H4"), money(g, card(10, { value: f2.fight })), hold("H5"));
    return items;
  }
  function thisPeriod(g, f2) {
    return [hold("H4"), money(g, card(11, { value: f2.opened })), money(g, card(12, { count: f2.wonCount, value: f2.wonValue })), hold("H19"), hold("H2")];
  }
  var stand = (f2) => [hold("H19"), hold("H4"), ...f2.neverFought ? [hold("H6")] : []];
  var winByMonth = () => [hold("H2"), hold("H3")];
  var dueNext2 = () => [hold("H7")];
  function breakdown(g, id, f2) {
    if (f2.unit === "count") return [hold("H4")];
    if (f2.top === null || f2.topValue === null || f2.total === null) return [card(id, {}, "main", null)];
    return [money(g, card(id, { top: f2.top, topValue: f2.topValue, total: f2.total }))];
  }
  function respondBy(g, r) {
    if (!r.dueBy || !r.date || !r.daysLabel || !r.time) return hold("R19");
    return dated(g, card(19, { time: r.time, date: r.date, daysLabel: r.daysLabel }));
  }
  function recommendation(g, r) {
    const amount = { amount: r.amount };
    const under = r.amountCents < MIN_FIGHT_CENTS;
    const c = (working, slots = amount) => money(g, card(20, slots, "main", working));
    if (r.unchecked && r.verdict === null) return c("unchecked");
    if (r.blocked && !r.inquiry && r.verdict === "Accept" && !under) return c("blocked");
    if (r.blocked) return hold("R20");
    if (!r.inquiry) {
      if (r.verdict === "Accept" && under) return c("chargebackUnder");
      if (r.verdict === "Fight" && !under) return c("chargebackOver", { ...amount, yesno: "yes", verdict: "Fight" });
      if (r.verdict === "Accept" && !under) return c("chargebackOver", { ...amount, yesno: "no", verdict: "Accept" });
      return hold("R20");
    }
    if (r.verdict === "Refund" && under) return c("inquiryUnder");
    if (r.verdict === "Fight" && !under) return c("inquiryOver", { ...amount, yesno: "yes", verdict: "Fight" });
    if (r.verdict === "Refund" && !under) return c("inquiryOver", { ...amount, yesno: "no", verdict: "Low chance" });
    return hold("R20");
  }
  var network = (r) => r.network ? card(36, { network: r.network }) : hold("R36");
  function needsResponse2(g, f2) {
    if (!f2.first) return [hold("H4")];
    const r = f2.first;
    return [
      money(g, card(16, { amount: r.amount })),
      card(17, { reason: r.reason }),
      network(r),
      card(18, { ref: r.ref }),
      respondBy(g, r),
      ...f2.playbook ? [recommendation(g, r)] : [],
      hold("H4")
    ];
  }
  var measureTopLine = () => [hold("H8")];
  function card22Releasable(items) {
    const [first] = items;
    if (!first || first.name === "Inquiry" || first.name === "Other") return false;
    return !items.some((g) => g.name === "Other" && g.value > first.value);
  }
  function measureLead(g, f2) {
    return [
      money(g, card(21, { value: f2.value })),
      hold("H4"),
      ...f2.top ? [card22Releasable(f2.items) ? money(g, card(22, { reason: f2.top.reason, share: f2.top.share, topValue: f2.top.topValue, total: f2.top.total })) : hold("R22")] : []
    ];
  }
  var byMonth = () => [hold("H3"), hold("H4")];
  function networks(g, f2) {
    if (f2.unit === "count" || !f2.first) return [hold("H4")];
    return [money(g, card(23, { network: f2.first.network, value: f2.first.value, share: f2.first.share, total: f2.total })), hold("H4")];
  }
  var winByReason = () => [hold("H2")];
  var repeatCustomers = () => [hold("H9")];
  var banks = () => [hold("H10")];
  function upgradeTile(f2) {
    if (f2.plan === "free") {
      return f2.band ? [card(25, { band: f2.band, decide: f2.decide, fight: f2.fight }, "connected")] : [card(25, { decideFrom: f2.decide, fightFrom: f2.fight }, "notConnected", null)];
    }
    return f2.band ? [card(25, { band: f2.band, fight: f2.fight }, "decidePlan", null)] : [hold("R25")];
  }
  function plans(f2) {
    return f2.band ? [card(25, { band: f2.band, decide: f2.decide, fight: f2.fight }, "connected")] : [card(25, { decideFrom: f2.decide, fightFrom: f2.fight }, "notConnected", null)];
  }
  var decideTopLine = () => [hold("H4")];
  function decideLead(f2) {
    const items = [hold(f2.worth ? "H12" : "N1")];
    if (f2.open === 0) return items;
    const s = { fights: String(f2.fights), others: String(f2.others) };
    if (f2.fights > 0 && f2.others > 0) items.push(card(26, s, "both"));
    else if (f2.fights > 0) items.push(card(26, s, f2.unrecommended > 0 ? "noOthersGrey" : "noOthers"));
    else if (f2.others > 0) items.push(card(26, s, "noFights"));
    else items.push(hold("R26"));
    return items;
  }
  function decideTable(g, r) {
    if (!r) return [hold("H4")];
    return [money(g, card(16, { amount: r.amount })), card(17, { reason: r.reason }), respondBy(g, r), hold("H13"), hold("H12"), recommendation(g, r)];
  }
  var focus = () => [hold("H13")];
  function decideDetail(g, r, f2) {
    const tracker = !f2.trackerPending ? hold("R27") : f2.opened ? dated(g, card(27, { opened: f2.opened })) : card(27, {}, "noDate", null);
    return [
      card(18, { ref: r.ref }),
      card(17, { reason: r.reason }),
      network(r),
      respondBy(g, r),
      money(g, card(16, { amount: r.amount })),
      hold("H13"),
      hold("H12"),
      ...f2.why ? [hold("N2")] : [],
      tracker,
      ...f2.refundLine ? [hold("H15")] : []
    ];
  }
  var decideEvidence = () => [hold("H14")];
  var fromFigures = (ok, items) => ok ? items() : [hold("H21")];
  function fightBrief(f2) {
    if (f2.state === "sent") return [hold("H22")];
    if (f2.state === "notFight") return [hold("N3")];
    return fromFigures(f2.figures, () => [card(18, { ref: f2.ref })]);
  }
  function fightStake(g, f2) {
    return fromFigures(f2.figures && f2.amount !== null, () => [
      money(g, card(29, { ref: f2.ref, amount: f2.amount })),
      ...f2.reason ? [card(17, { reason: f2.reason })] : [],
      ...f2.meter ? [hold("H14")] : []
    ]);
  }
  function fightStep(g, f2) {
    return fromFigures(f2.figures, () => {
      const items = [card(31, { n: String(f2.step), stepName: f2.stepName })];
      if (f2.step === 1) {
        const d = f2.deadline;
        if (!d || !d.time || d.inquiry || !d.daysLabel) items.push(hold("R30"));
        else items.push(dated(g, money(g, card(30, { time: d.time, date: d.date, amount: d.amount, daysLabel: d.daysLabel }))));
      }
      if (f2.step === 2) items.push(hold("H14"));
      if (f2.question) items.push(card(32, { i: f2.question.i, m: f2.question.m }));
      if (f2.responseList) items.push(f2.answers ? card(33, { answers: f2.answers }) : hold("R33"));
      if (f2.blocked) items.push(hold("N4"));
      if (f2.notReady === "other") items.push(hold("R35"));
      else if (f2.notReady) items.push(card(35, { open: String(f2.notReady.open) }, f2.notReady.open === 1 ? "one" : "many"));
      if (f2.panel) items.push(hold("H24"));
      if (f2.step === 5) items.push(hold("H23"));
      return items;
    });
  }
  function fightSide(g, r, f2) {
    return fromFigures(f2.figures, () => [
      card(18, { ref: r.ref }),
      card(17, { reason: r.reason }),
      network(r),
      money(g, card(16, { amount: r.amount })),
      respondBy(g, r),
      ...f2.chance ? [hold("H13")] : [],
      hold("H22"),
      ...f2.evidence ? [hold("H14")] : []
    ]);
  }

  // src/lib/marlo/time.ts
  init_define_process_env();
  function marloTime(dueBy, timeZone) {
    if (!dueBy || /^\d{4}-\d{2}-\d{2}$/.test(dueBy)) return null;
    const ms2 = Date.parse(dueBy);
    return Number.isNaN(ms2) ? null : formatInstant(ms2, { hour: "numeric", minute: "2-digit" }, timeZone);
  }

  // src/app/radar/_components/StageAScreens.tsx
  var import_jsx_runtime6 = __toESM(require_jsx_runtime());
  var RAMP = ["#5B00B0", "#7A00E6", "#A55BF0", "#CDA6F7", "#E6D4FB", "#EEE6FA"];
  var RED = "#D92D20";
  var USD22 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var usd = (cents) => USD22.format(cents / 100);
  var usdK = (cents) => {
    const d = cents / 100;
    return d >= 1e3 ? `$${(d / 1e3).toFixed(1)}k` : `$${Math.round(d)}`;
  };
  var pct = (x) => `${(Math.round(x * 1e3) / 10).toLocaleString("en-US")}%`;
  var plural = (n, one, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
  var PLATFORM = { shopify: "Shopify", stripe: "Stripe", woo: "WooCommerce" };
  var REFUND_PLACE = { shopify: "Shopify admin", stripe: "Stripe Dashboard", woo: "WooCommerce admin" };
  function useModel(bundle, channel) {
    return (0, import_react5.useMemo)(() => buildModel(bundle, channel), [bundle, channel]);
  }
  function marloGates(bundle, m) {
    const all = [...bundle.disputes ?? [], ...bundle.openDisputes ?? []];
    return { usd: all.every((d) => d.currency.toUpperCase() === "USD"), zone: m.timeZone !== void 0 };
  }
  function marloRow(r, m, date) {
    return {
      amount: usd(r.amountCents),
      amountCents: r.amountCents,
      reason: r.reason,
      network: r.network || null,
      ref: r.ref,
      inquiry: r.stage === "inquiry",
      date,
      dueBy: r.dueBy,
      daysLabel: r.daysLabel,
      time: marloTime(r.dueBy, m.timeZone),
      verdict: r.verdict,
      blocked: r.blocked != null,
      unchecked: r.unchecked
    };
  }
  function Icon({ d }) {
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("svg", { className: "s16-i", viewBox: "0 0 24 24", "aria-hidden": true, children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("path", { d }) });
  }
  var ALERT = "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7.5v5.5M12 16.5v.01";
  var INFO2 = "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8v.01";
  function Brush() {
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("svg", { className: "s16-brush", viewBox: "0 0 1000 80", preserveAspectRatio: "none", "aria-hidden": true, children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("path", { fill: "#7A00E6", d: dryBrushPath(1) }) });
  }
  function Range({ m, note }) {
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { className: "s16-range", children: [
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("b", { children: m.periodLabel }),
      m.rangeLabel,
      note ? ` \xB7 ${note}` : ""
    ] });
  }
  function Brief({ lead, rest: rest2, urgent, actions, explain }) {
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(import_jsx_runtime6.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: `s16-brief${urgent ? " is-red" : ""}`, "data-testid": "action-line", role: "status", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Icon, { d: urgent ? ALERT : INFO2 }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-tx", children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("b", { children: lead }),
          rest2 ? ` ${rest2}` : ""
        ] }),
        explain ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(ExplainButton, { section: explain.section, title: "this line" }) : null,
        actions ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-acts", children: actions }) : null
      ] }),
      explain ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(ExplainSlot, { section: explain.section, items: explain.items }) : null
    ] });
  }
  function Card({ title, sub, tools, children, testid, marlo: items }) {
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("section", { className: "s16-card", "data-testid": testid, children: [
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-ch", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("h2", { className: "s16-ct", children: title }),
          sub ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-ss", children: sub }) : null
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(ExplainButton, { section: testid, title }),
        tools
      ] }),
      items ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(ExplainSlot, { section: testid, items, title }) : null,
      children
    ] });
  }
  function Toggle({ unit, set }) {
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-tg", role: "group", "aria-label": "Show by", children: [
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", "aria-pressed": unit === "value", onClick: () => set("value"), children: "By value" }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", "aria-pressed": unit === "count", onClick: () => set("count"), children: "By count" })
    ] });
  }
  var AMEX_PATH = "M16.015 14.378c0-.32-.135-.496-.344-.622-.21-.12-.464-.135-.81-.135h-1.543v2.82h.675v-1.027h.72c.24 0 .39.024.478.125.12.13.104.38.104.55v.35h.66v-.555c-.002-.25-.017-.376-.108-.516-.06-.08-.18-.18-.33-.234l.02-.008c.18-.072.48-.297.48-.747zm-.87.407l-.028-.002c-.09.053-.195.058-.33.058h-.81v-.63h.824c.12 0 .24 0 .33.05.098.048.156.147.15.255 0 .12-.045.215-.134.27zM20.297 15.837H19v.6h1.304c.676 0 1.05-.278 1.05-.884 0-.28-.066-.448-.187-.582-.153-.133-.392-.193-.73-.207l-.376-.015c-.104 0-.18 0-.255-.03-.09-.03-.15-.105-.15-.21 0-.09.017-.166.09-.21.083-.046.177-.066.272-.06h1.23v-.602h-1.35c-.704 0-.958.437-.958.84 0 .9.776.855 1.407.87.104 0 .18.015.225.06.046.03.082.106.082.18 0 .077-.035.15-.08.18-.06.053-.15.07-.277.07zM0 0v10.096L.81 8.22h1.75l.225.464V8.22h2.043l.45 1.02.437-1.013h6.502c.295 0 .56.057.756.236v-.23h1.787v.23c.307-.17.686-.23 1.12-.23h2.606l.24.466v-.466h1.918l.254.465v-.466h1.858v3.948H20.87l-.36-.6v.585h-2.353l-.256-.63h-.583l-.27.614h-1.213c-.48 0-.84-.104-1.08-.24v.24h-2.89v-.884c0-.12-.03-.12-.105-.135h-.105v1.036H6.067v-.48l-.21.48H4.69l-.202-.48v.465H2.235l-.256-.624H1.4l-.256.624H0V24h23.786v-7.108c-.27.135-.613.18-.973.18H21.09v-.255c-.21.165-.57.255-.914.255H14.71v-.9c0-.12-.018-.12-.12-.12h-.075v1.022h-1.8v-1.066c-.298.136-.643.15-.928.136h-.214v.915h-2.18l-.54-.617-.57.6H4.742v-3.93h3.61l.518.602.554-.6h2.412c.28 0 .74.03.942.225v-.24h2.177c.202 0 .644.045.903.225v-.24h3.265v.24c.163-.164.508-.24.803-.24h1.89v.24c.194-.15.464-.24.84-.24h1.176V0H0zM21.156 14.955c.004.005.006.012.01.016.01.01.024.01.032.02l-.042-.035zM23.828 13.082h.065v.555h-.065zM23.865 15.03v-.005c-.03-.025-.046-.048-.075-.07-.15-.153-.39-.215-.764-.225l-.36-.012c-.12 0-.194-.007-.27-.03-.09-.03-.15-.105-.15-.21 0-.09.03-.16.09-.204.076-.045.15-.05.27-.05h1.223v-.588h-1.283c-.69 0-.96.437-.96.84 0 .9.78.855 1.41.87.104 0 .18.015.224.06.046.03.076.106.076.18 0 .07-.034.138-.09.18-.045.056-.136.07-.27.07h-1.288v.605h1.287c.42 0 .734-.118.9-.36h.03c.09-.134.135-.3.135-.523 0-.24-.045-.39-.135-.526zM18.597 14.208v-.583h-2.235V16.458h2.235v-.585h-1.57v-.57h1.533v-.584h-1.532v-.51M13.51 8.787h.685V11.6h-.684zM13.126 9.543l-.007.006c0-.314-.13-.5-.34-.624-.217-.125-.47-.135-.81-.135H10.43v2.82h.674v-1.034h.72c.24 0 .39.03.487.12.122.136.107.378.107.548v.354h.677v-.553c0-.25-.016-.375-.11-.516-.09-.107-.202-.19-.33-.237.172-.07.472-.3.472-.75zm-.855.396h-.015c-.09.054-.195.056-.33.056H11.1v-.623h.825c.12 0 .24.004.33.05.09.04.15.128.15.25s-.047.22-.134.266zM15.92 9.373h.632v-.6h-.644c-.464 0-.804.105-1.02.33-.286.3-.362.69-.362 1.11 0 .512.123.833.36 1.074.232.238.645.31.97.31h.78l.255-.627h1.39l.262.627h1.36v-2.11l1.272 2.11h.95l.002.002V8.786h-.684v1.963l-1.18-1.96h-1.02V11.4L18.11 8.744h-1.004l-.943 2.22h-.3c-.177 0-.362-.03-.468-.134-.125-.15-.186-.36-.186-.662 0-.285.08-.51.194-.63.133-.135.272-.165.516-.165zm1.668-.108l.464 1.118v.002h-.93l.466-1.12zM2.38 10.97l.254.628H4V9.393l.972 2.205h.584l.973-2.202.015 2.202h.69v-2.81H6.118l-.807 1.904-.876-1.905H3.343v2.663L2.205 8.787h-.997L.01 11.597h.72l.26-.626h1.39zm-.688-1.705l.46 1.118-.003.002h-.915l.457-1.12zM11.856 13.62H9.714l-.85.923-.825-.922H5.346v2.82H8l.855-.932.824.93h1.302v-.94h.838c.6 0 1.17-.164 1.17-.945l-.006-.003c0-.78-.598-.93-1.128-.93zM7.67 15.853l-.014-.002H6.02v-.557h1.47v-.574H6.02v-.51H7.7l.733.82-.764.824zm2.642.33l-1.03-1.147 1.03-1.108v2.253zm1.553-1.258h-.885v-.717h.885c.24 0 .42.098.42.344 0 .243-.15.372-.42.372zM9.967 9.373v-.586H7.73V11.6h2.237v-.58H8.4v-.564h1.527V9.88H8.4v-.507";
  function Logo({ name }) {
    const art = {
      Visa: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("svg", { width: "26", height: "9", viewBox: "0 0 26 9", "aria-hidden": true, children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("text", { x: "0", y: "8.5", style: { font: "800 10px Geist, sans-serif", fill: "#1A1F71" }, children: "VISA" }) }),
      Mastercard: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("svg", { width: "22", height: "14", "aria-hidden": true, children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("circle", { cx: "8", cy: "7", r: "6", fill: "#EB001B" }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("circle", { cx: "14", cy: "7", r: "6", fill: "#F79E1B", fillOpacity: ".9" })
      ] }),
      Amex: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("svg", { width: "20", height: "20", viewBox: "0 0 24 24", "aria-hidden": true, children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("path", { fill: "#016FD0", d: AMEX_PATH }) }),
      Discover: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("svg", { width: "22", height: "14", "aria-hidden": true, children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("circle", { cx: "11", cy: "7", r: "5", fill: "#F58220" }) })
    };
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { className: "s16-net", children: [
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "s16-logo", children: art[name] ?? null }),
      name
    ] });
  }
  function Bars({ r, unit }) {
    const vals = r.items.map((g) => unit === "value" ? g.value : g.count);
    const p = shares(vals);
    const tot = vals.reduce((a, b) => a + b, 0) || 1;
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-br", children: r.items.map((g, i) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-h", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { children: [
          g.name,
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("em", { children: unit === "value" ? usdK(g.value) : g.count.toLocaleString("en-US") })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { children: [
          p[i],
          "%"
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-t", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("i", { style: { width: `${vals[i] / tot * 100}%`, background: RAMP[i] ?? RAMP[RAMP.length - 1] } }) })
    ] }, g.name)) });
  }
  function Donut({ r, unit }) {
    const vals = r.items.map((g) => unit === "value" ? g.value : g.count);
    const tot = vals.reduce((a, b) => a + b, 0);
    let a0 = -Math.PI / 2;
    const R = 80, W2 = 26, C = 100;
    const pt2 = (a, rr) => `${C + rr * Math.cos(a)} ${C + rr * Math.sin(a)}`;
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("svg", { className: "s16-donut", viewBox: "0 0 200 200", role: "img", "aria-label": `Total ${unit === "value" ? usd(tot) : plural(tot, "chargeback")}`, children: [
      tot > 0 ? vals.map((v, i) => {
        const span = Math.min(v / tot * Math.PI * 2, Math.PI * 2 - 1e-3);
        const a1 = a0 + span - (vals.length > 1 ? 0.02 : 0);
        const lg = a1 - a0 > Math.PI ? 1 : 0;
        const d = `M${pt2(a0, R)}A${R} ${R} 0 ${lg} 1 ${pt2(a1, R)}L${pt2(a1, R - W2)}A${R - W2} ${R - W2} 0 ${lg} 0 ${pt2(a0, R - W2)}Z`;
        a0 = a0 + span;
        return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("path", { d, fill: RAMP[i] ?? RAMP[RAMP.length - 1] }, i);
      }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("text", { x: "100", y: "102", textAnchor: "middle", style: { font: "600 22px Geist, sans-serif", fill: "#101828" }, children: unit === "value" ? usdK(tot) : tot.toLocaleString("en-US") }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("text", { x: "100", y: "122", textAnchor: "middle", children: unit === "value" ? "Total value" : "Total chargebacks" })
    ] });
  }
  function BreakdownCard({ title, sub, data, donut, testid, gates }) {
    const [unit, setUnit] = (0, import_react5.useState)("value");
    const r = data[unit];
    const top = data.value.items[0];
    const items = () => breakdown(gates, testid === "products" ? 24 : 15, {
      unit,
      top: top?.name ?? null,
      topValue: top ? usdK(top.value) : null,
      total: top ? usdK(data.value.items.reduce((n, g) => n + g.value, 0)) : null
    });
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Card, { title, sub, tools: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Toggle, { unit, set: setUnit }), testid, marlo: items, children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-cb", children: donut ? /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-split", children: [
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Bars, { r, unit }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Donut, { r, unit })
    ] }) : /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Bars, { r, unit }) }) });
  }
  function axis(max) {
    if (max <= 0) return [0, 1];
    const raw = max / 3;
    const mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map((s) => s * mag).find((s) => s >= raw) ?? raw;
    return [0, step, step * 2, step * 3];
  }
  function DueChart({ m }) {
    const L = 48, Rr = 552, T = 12, B = 212, bw = (Rr - L) / 14;
    const ticks = axis(Math.max(...m.dueByDay.map((d) => d.value)));
    const mx = ticks[ticks.length - 1];
    const y = (v) => B - v / mx * (B - T);
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("svg", { viewBox: "0 0 560 262", width: "100%", role: "img", "aria-label": "Value due by response deadline over the next 14 days", children: [
      ticks.map((v) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("g", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("line", { x1: L, x2: Rr, y1: y(v), y2: y(v), stroke: "#f0f2f5" }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("text", { x: L - 8, y: y(v) + 4, textAnchor: "end", children: usdK(v) })
      ] }, v)),
      m.dueByDay.map((d, i) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("g", { children: [
        i % 2 === 0 ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("text", { x: L + bw * (i + 0.5), y: B + 20, textAnchor: "middle", children: d.label }) : null,
        d.value > 0 ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("rect", { x: L + bw * i + bw * 0.3, y: y(d.value), width: bw * 0.4, height: B - y(d.value), rx: "3", fill: d.urgent ? RED : "#7A00E6", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("title", { children: `${d.label}: ${usd(d.value)}` }) }) : null
      ] }, d.day)),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("line", { x1: L, x2: Rr, y1: B, y2: B, stroke: "#e4e7ec" }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("rect", { x: L, y: B + 36, width: "10", height: "10", rx: "2", fill: RED }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("text", { x: L + 16, y: B + 45, children: "Due in 5 days or less" }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("rect", { x: L + 170, y: B + 36, width: "10", height: "10", rx: "2", fill: "#7A00E6" }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("text", { x: L + 186, y: B + 45, children: "Due later" })
    ] });
  }
  function LineChart({ points, fmt, avg, label, w = 560, h = 250 }) {
    const L = 52, Rr = w - 20, T = 22, B = h - 50;
    const vals = points.map((p) => p.v).filter((v) => v != null);
    const ticks = axis(Math.max(...vals, avg ?? 0, 0));
    const mx = ticks[ticks.length - 1];
    const x = (i) => L + 20 + i * (Rr - L - 40) / Math.max(1, points.length - 1);
    const y = (v) => B - v / mx * (B - T);
    const pts = points.map((p, i) => p.v == null ? null : [x(i), y(p.v)]).filter(Boolean);
    const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0]} ${p[1]}`).join(" ");
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("svg", { viewBox: `0 0 ${w} ${h}`, width: "100%", role: "img", "aria-label": label, children: [
      ticks.map((v) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("g", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("line", { x1: L, x2: Rr, y1: y(v), y2: y(v), stroke: "#f0f2f5" }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("text", { x: L - 8, y: y(v) + 4, textAnchor: "end", children: fmt(v) })
      ] }, v)),
      avg != null ? /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(import_jsx_runtime6.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("line", { x1: L, x2: Rr, y1: y(avg), y2: y(avg), stroke: "#101828", strokeDasharray: "4 4" }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("text", { x: Rr, y: y(avg) - 6, textAnchor: "end", style: { fill: "#101828" }, children: `Average ${fmt(avg)}` })
      ] }) : null,
      pts.length > 1 ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("path", { d: `${d} L${pts[pts.length - 1][0]} ${B} L${pts[0][0]} ${B}Z`, fill: "rgba(122,0,230,.08)" }) : null,
      pts.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("path", { d, fill: "none", stroke: "#7A00E6", strokeWidth: "2.5" }) : null,
      points.map((p, i) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("g", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("text", { x: x(i), y: B + 22, textAnchor: "middle", children: p.label }),
        p.v == null ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("text", { x: x(i), y: B - 30, textAnchor: "middle", children: "Too early" }) : /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(import_jsx_runtime6.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("circle", { cx: x(i), cy: y(p.v), r: "4.5", fill: "#fff", stroke: "#7A00E6", strokeWidth: "2", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("title", { children: p.tip }) }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("text", { x: x(i), y: y(p.v) - 12, textAnchor: "middle", style: { fill: "#101828", fontWeight: 600 }, children: fmt(p.v) })
        ] })
      ] }, p.label))
    ] });
  }
  function Gauge({ rate }) {
    const len = Math.PI * 80;
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("svg", { className: "s16-gauge", viewBox: "0 0 200 124", role: "img", "aria-label": `Win rate ${pct(rate)}`, children: [
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("path", { d: "M20 100A80 80 0 0 1 180 100", fill: "none", stroke: "#f2f4f7", strokeWidth: "14" }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("path", { d: "M20 100A80 80 0 0 1 180 100", fill: "none", stroke: "#7A00E6", strokeWidth: "14", strokeDasharray: `${len * rate} ${len}` }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("text", { x: "100", y: "86", textAnchor: "middle", style: { font: "600 28px Geist, sans-serif", fill: "#101828" }, children: pct(rate) }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("text", { x: "100", y: "104", textAnchor: "middle", children: "by count" }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("text", { x: "20", y: "122", textAnchor: "middle", children: "0%" }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("text", { x: "180", y: "122", textAnchor: "middle", children: "100%" })
    ] });
  }
  function DaysLeft({ r }) {
    const fill2 = r.days == null ? 0 : Math.max(6, (1 - r.days / 14) * 100);
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { className: `s16-cd${r.urgent ? " is-red" : ""}`, children: [
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "s16-t", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("i", { style: { width: `${fill2}%` } }) }),
      [r.dueDate, r.daysLabel].filter(Boolean).join(" \xB7 ")
    ] });
  }
  var reasonHref = (base, reason) => `${base}${base.endsWith("#") ? "/" : ""}?reason=${encodeURIComponent(reason)}`;
  function useReasonParam() {
    const [reason, setReason] = (0, import_react5.useState)(null);
    (0, import_react5.useEffect)(() => {
      const q = window.location.search || (window.location.hash.split("?")[1] ? `?${window.location.hash.split("?")[1]}` : "");
      setReason(new URLSearchParams(q).get("reason"));
    }, []);
    return reason;
  }
  var OVERVIEW_ROWS = 7;
  var keepWhole = (t) => (t ?? "").replace(/ /g, "\xA0");
  var fightHref = (base, id) => `${base}/fight/${encodeURIComponent(id)}`;
  var decideHref = (base, id) => `${base}/decide?case=${encodeURIComponent(id)}`;
  function RowAction({ r, basePath }) {
    if (r.verdict === "Fight") return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Link, { className: "s16-act", href: fightHref(basePath, r.id), children: "Fight" });
    if (r.verdict) return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Link, { className: "s16-act", href: decideHref(basePath, r.id), children: verdictLabel(r.verdict, r.amountCents) });
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Link, { className: "s16-act", href: decideHref(basePath, r.id), children: "View" });
  }
  function BriefActions({ m, basePath, fightLabel }) {
    const fight = m.open.find((r) => r.verdict === "Fight");
    const refund = m.open.find((r) => r.verdict === "Refund" && !isTooSmall(r.verdict, r.amountCents));
    if (!fight && !refund) return null;
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(import_jsx_runtime6.Fragment, { children: [
      fight ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Link, { className: "s16-pri rr-btn-purple", href: fightHref(basePath, fight.id), children: fightLabel ?? `Fight ${fight.ref}` }) : null,
      refund ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Link, { className: "s16-sec", href: decideHref(basePath, refund.id), children: `Low chance: ${refund.ref}` }) : null
    ] });
  }
  var STAND_COLOURS = { needs: RED, waiting: "#A55BF0", won: "#5B00B0", lost: "#98A2B3", notFought: "#E4E7EC" };
  function StageAPeriod({ bundle, channel, note }) {
    const m = useModel(bundle, channel);
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Range, { m, note });
  }
  function DecidePeriod({ bundle, channel }) {
    const m = useModel(bundle, channel);
    const due = firstDueLine(m.open);
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { className: "s16-range", children: [
      m.open.length.toLocaleString("en-US"),
      " open",
      due ? ` \xB7 ${due}` : ""
    ] });
  }
  function OverviewStageAInner({ bundle, channel, basePath }) {
    const m = useModel(bundle, channel);
    const won = m.stand.won;
    const avgWin = won.count > 0 ? won.value / won.count : null;
    const went = ["won", "lost", "needs"].map((k) => ({ k, ...m.stand[k] }));
    const wentMax = Math.max(1, ...went.map((x) => x.value));
    const fightsDue = m.open.filter((r) => r.urgent);
    const totalOpen = m.open.reduce((n, r) => n + r.amountCents, 0);
    const standKeys = Object.keys(STAND_LABELS);
    const reason = useReasonParam();
    const [showAll, setShowAll] = (0, import_react5.useState)(false);
    const listed = reason ? m.open.filter((r) => r.reason === reason) : m.open;
    const rows = showAll ? listed : listed.slice(0, OVERVIEW_ROWS);
    const gates = marloGates(bundle, m);
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16", "data-testid": "stage-a-overview", children: [
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
        Brief,
        {
          lead: m.action.lead,
          rest: m.action.next,
          urgent: m.action.urgent,
          actions: m.hasPlaybook ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(BriefActions, { m, basePath, fightLabel: fightButtonLabel(m.open) ?? void 0 }) : null,
          explain: { section: "overview-top-line", items: () => overviewTopLine(gates, {
            ...m.actionBasis,
            fightButton: m.hasPlaybook && m.open.some((r) => r.verdict === "Fight") ? fightButtonLabel(m.open) != null ? "count" : m.open.find((r) => r.verdict === "Fight").ref : null,
            refundRef: m.hasPlaybook ? m.open.find((r) => r.verdict === "Refund")?.ref ?? null : null
          }) }
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("section", { className: "s16-hero", "data-testid": "overview-hero", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-lab", children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("i", {}),
            "Won back \xB7 ",
            m.periodLabel.toLowerCase(),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(ExplainButton, { section: "overview-hero", title: `Won back, ${m.periodLabel.toLowerCase()}` })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-big", children: usd(won.value) }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Brush, {}),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-heros", children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("b", { children: won.count.toLocaleString("en-US") }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { children: "chargebacks won" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("b", { children: m.win.rate != null ? pct(m.win.rate) : "Not yet" }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { children: "win rate" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("b", { children: avgWin != null ? usd(avgWin) : "None yet" }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { children: "average win" })
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(ExplainSlot, { section: "overview-hero", items: () => overviewHero(gates, { won: usd(won.value), count: won.count.toLocaleString("en-US"), avg: avgWin != null ? usd(avgWin) : null }) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-lab", children: "Won back by month" }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(LineChart, { label: "Won back by month", w: 520, h: 190, fmt: usdK, points: m.wonBackByMonth.map((p) => ({ label: p.label, v: p.value, tip: `${p.label}: ${usd(p.value)}` })) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-flow", children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-lab", children: [
            "Where the ",
            m.periodLabel.toLowerCase(),
            " went"
          ] }),
          went.map((x) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-h", children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { children: x.k === "won" ? "Won back" : STAND_LABELS[x.k] }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("b", { children: usd(x.value) })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-t", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("i", { style: { width: `${x.value / wentMax * 100}%`, background: x.k === "won" ? "#7A00E6" : x.k === "lost" ? "#98A2B3" : "#CDA6F7" } }) })
          ] }, x.k))
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("section", { className: "s16-secbox", "data-testid": "open-now", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-sech", children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("h2", { className: "s16-st", children: "Open right now" }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-ss", children: "As of today \xB7 not affected by the date range" }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(ExplainButton, { section: "open-now", title: "Open right now" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(ExplainSlot, { section: "open-now", items: () => openNow(gates, { needs: usd(totalOpen), due: usd(m.dueSoon.value), fight: m.hasPlaybook ? usd(m.toFight.value) : null }) }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-kgrid", style: { gridTemplateColumns: `repeat(${m.hasPlaybook ? 3 : 2}, minmax(0, 1fr))` }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Tile, { title: "Needs response", count: m.open.length, value: totalOpen, mini: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(MiniBar, { segs: needSegs(m.open), testid: "mini-need" }) }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Tile, { title: "Due in 5 days", count: fightsDue.length, value: m.dueSoon.value, red: fightsDue.length > 0, mini: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(MiniBar, { segs: dueSegs(fightsDue), testid: "mini-due" }) }),
          m.hasPlaybook ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Tile, { title: "To fight", count: m.toFight.count, value: m.toFight.value, mini: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(MiniBar, { segs: worthSegs(m.open), testid: "mini-worth" }) }) : null
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("section", { className: "s16-secbox", "data-testid": "this-period", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-sech", children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("h2", { className: "s16-st", children: "In this period" }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-ss", children: m.periodLabel }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(ExplainButton, { section: "this-period", title: "In this period" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(ExplainSlot, { section: "this-period", items: () => thisPeriod(gates, { opened: usd(m.opened.value), wonCount: won.count.toLocaleString("en-US"), wonValue: usd(won.value) }) }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-kgrid", style: { gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-k", children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-kh", children: "Opened" }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-kl", children: "Chargebacks" }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-kv", children: m.opened.count.toLocaleString("en-US") }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-kl", children: "Total value" }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-kv", children: usd(m.opened.value) })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-k", children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-kh", children: "Won" }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-kl", children: "Chargebacks" }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-kv", children: won.count.toLocaleString("en-US") }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-kl", children: "Amount recovered" }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-kv", children: usd(won.value) })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-k", children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-kh", children: "Lost" }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-kl", children: "Chargebacks" }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-kv", children: m.stand.lost.count.toLocaleString("en-US") }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-kl", children: "Amount lost" }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-kv", children: usd(m.stand.lost.value) }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-note", children: "A missed deadline counts as lost. Chargeback fees are not included." })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-k", "data-testid": "win-rate-tile", children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-kh", children: "Win rate" }),
            m.win.rate != null ? /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(import_jsx_runtime6.Fragment, { children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Gauge, { rate: m.win.rate }),
              m.win.valueRate != null ? /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(import_jsx_runtime6.Fragment, { children: [
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-kl", children: "By value" }),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-kv", children: pct(m.win.valueRate) })
              ] }) : null,
              /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-note", children: [
                "Based on ",
                plural(m.win.decided, "decided chargeback")
              ] })
            ] }) : /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(import_jsx_runtime6.Fragment, { children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-kv", children: "Not yet" }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-note", children: [
                "Shown once 10 chargebacks are decided. ",
                m.win.decided,
                " so far."
              ] })
            ] })
          ] })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-row2", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Card, { title: "Where your chargebacks stand", sub: `${m.opened.count.toLocaleString("en-US")} opened in the ${m.periodLabel.toLowerCase()}`, testid: "stand", marlo: () => stand({ neverFought: m.stand.notFought.count > 0 }), children: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-cb", children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-stack", "aria-hidden": true, children: standKeys.filter((k) => m.stand[k].count > 0).map((k) => /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("i", { style: { flex: m.stand[k].count, background: STAND_COLOURS[k] } }, k)) }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-leg", children: standKeys.map((k) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "s16-sw", style: { background: STAND_COLOURS[k] } }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { children: STAND_LABELS[k] }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "s16-c", children: m.stand[k].count.toLocaleString("en-US") }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "s16-v", children: usd(m.stand[k].value) })
          ] }, k)) }),
          m.stand.notFought.count > 0 ? /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-insight", children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("b", { children: [
              plural(m.stand.notFought.count, "chargeback"),
              " worth ",
              usd(m.stand.notFought.value),
              " ",
              m.stand.notFought.count === 1 ? "was" : "were",
              " never fought."
            ] }),
            m.notFoughtSmall * 2 > m.stand.notFought.count ? " Most were under $50." : ""
          ] }) : null
        ] }) }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Card, { title: "Win rate by month", sub: "By the month the chargeback opened", testid: "win-by-month", marlo: winByMonth, children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-cb", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(LineChart, { label: "Win rate by month", fmt: pct, avg: m.win.rate, points: m.winByMonth.map((p) => ({ label: p.label, v: p.rate, tip: `${p.label}: ${p.won} of ${p.decided} decided won` })) }) }) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-row2", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(BreakdownCard, { title: "Chargebacks by reason", sub: m.periodLabel, data: m.reasons, donut: true, testid: "reasons", gates }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Card, { title: "Due in the next 14 days", sub: "Value due by response deadline", testid: "due-next", marlo: dueNext2, children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-cb", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(DueChart, { m }) }) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
        Card,
        {
          title: "Needs response",
          sub: reason ? `${reason} \xB7 soonest deadline first` : "Soonest deadline first",
          testid: "needs-response",
          marlo: () => needsResponse2(gates, { first: rows[0] ? marloRow(rows[0], m, rows[0].dueDate) : null, playbook: m.hasPlaybook }),
          children: [
            listed.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-empty", children: "No chargebacks need a response." }) : /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-scroll", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("table", { className: "s16-stack-sm", children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("tr", { children: [
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { className: "s16-n", children: "Amount" }),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { children: "Reason" }),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { children: "Card network" }),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { children: m.orderWord }),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { children: "Respond by" }),
                m.hasPlaybook ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { children: "Recommendation" }) : null,
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { className: "s16-n", children: "Action" })
              ] }) }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("tbody", { children: rows.map((r) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("tr", { children: [
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { className: `s16-n s16-c-amt${r.urgent ? " s16-urg" : ""}`, children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("b", { children: usd(r.amountCents) }) }),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { className: "s16-wrap", children: r.reason }),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Logo, { name: r.network }) }),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { children: r.ref }),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(DaysLeft, { r }) }),
                m.hasPlaybook ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { className: "s16-c-rec", children: r.verdict ? verdictLabel(r.verdict, r.amountCents) : "" }) : null,
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { className: "s16-n s16-c-act", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(RowAction, { r, basePath }) })
              ] }, r.id)) })
            ] }) }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-foot", children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { children: [
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("b", { children: listed.length }),
                " ",
                listed.length === 1 ? "chargeback needs" : "chargebacks need",
                " a response"
              ] }),
              listed.length > rows.length ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", className: "s16-more", onClick: () => setShowAll(true), children: `See all ${listed.length.toLocaleString("en-US")} chargebacks` }) : null
            ] })
          ]
        }
      )
    ] });
  }
  function Tile({ title, count, value, red, mini }) {
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-k", children: [
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-kh", children: title }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-pair", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-kl", children: "Chargebacks" }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: `s16-kv${red ? " is-red" : ""}`, children: count.toLocaleString("en-US") })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-kl", children: "Total value" }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: `s16-kv${red ? " is-red" : ""}`, children: usd(value) })
        ] })
      ] }),
      mini
    ] });
  }
  function MiniBar({ segs, testid }) {
    if (segs.length === 0) return null;
    let x = 0;
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("svg", { className: "s16-kmini", viewBox: "0 0 300 26", preserveAspectRatio: "none", "aria-hidden": true, "data-testid": testid, children: segs.map((g, i) => {
      const r = /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("rect", { x, y: 8, width: Math.max(1, g.w - 2), height: 10, rx: 2, fill: g.fill }, i);
      x += g.w;
      return r;
    }) });
  }
  function needSegs(rows) {
    const tot = rows.reduce((n, r) => n + r.amountCents, 0);
    return tot > 0 ? rows.map((r) => ({ w: r.amountCents / tot * 300, fill: r.urgent ? RED : "#A55BF0" })) : [];
  }
  function dueSegs(rows) {
    return [1, 2, 3, 4, 5].map((d) => ({
      w: 60,
      fill: rows.some((r) => r.days != null && Math.max(1, r.days) === d) ? RED : "#f2f4f7"
    }));
  }
  function worthSegs(rows) {
    const fights = rows.filter((r) => r.verdict === "Fight" && (r.worthCents ?? 0) > 0);
    const tot = fights.reduce((n, r) => n + (r.worthCents ?? 0), 0);
    return tot > 0 ? fights.map((r) => ({ w: (r.worthCents ?? 0) / tot * 300, fill: "#7A00E6" })) : [];
  }
  function MeasureStageAInner({ bundle, channel, basePath }) {
    const m = useModel(bundle, channel);
    const [unit, setUnit] = (0, import_react5.useState)("value");
    const topReason = m.reasons.value.items[0];
    const topNet = m.networks.value.items[0];
    const topShare = topReason && m.opened.value > 0 ? Math.round(topReason.value / m.opened.value * 100) : null;
    const netShares = shares(m.networks[unit].items.map((g) => unit === "value" ? g.value : g.count));
    const reasonNames = m.reasons.value.items.map((g) => g.name);
    const avg = m.win.rate;
    const maxWr = Math.max(0.4, ...m.winByReason.map((r) => r.rate ?? 0));
    const lead = topReason && topNet ? `${topReason.name} claims on ${topNet.name} cards make up most of your chargebacks.` : "No chargebacks in this period.";
    const topOpen = topReason ? m.open.filter((r) => r.reason === topReason.name).length : 0;
    const gates = marloGates(bundle, m);
    const briefAction = topReason && topOpen > 0 ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Link, { className: "s16-pri rr-btn-purple", href: reasonHref(basePath, topReason.name), children: `See ${topReason.name.toLowerCase()} chargebacks` }) : null;
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16", "data-testid": "stage-a-measure", children: [
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
        Brief,
        {
          lead,
          rest: topReason && topOpen > 0 ? `${plural(topOpen, `${topReason.name.toLowerCase()} chargeback`)} ${topOpen === 1 ? "needs" : "need"} a response.` : null,
          actions: briefAction,
          explain: { section: "measure-top-line", items: measureTopLine }
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("section", { className: "s16-lead", "data-testid": "measure-lead", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-lab", children: [
          "Chargebacks in the ",
          m.periodLabel.toLowerCase(),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(ExplainButton, { section: "measure-lead", title: `Chargebacks in the ${m.periodLabel.toLowerCase()}` })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-big", children: usd(m.opened.value) }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Brush, {}),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-lsub", children: [
          plural(m.opened.count, "chargeback"),
          ".",
          topReason && topShare != null ? ` ${topReason.name} claims are ${topShare}% of the value.` : ""
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(ExplainSlot, { section: "measure-lead", items: () => measureLead(gates, {
          value: usd(m.opened.value),
          items: m.reasons.value.items,
          top: topReason && topShare != null ? { reason: topReason.name, share: String(topShare), topValue: usd(topReason.value), total: usd(m.opened.value) } : null
        }) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Card, { title: "Chargebacks by month", sub: `${m.rangeLabel}, split by reason`, tools: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Toggle, { unit, set: setUnit }), testid: "by-month", marlo: byMonth, children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-cb", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(MonthChart, { m, unit, names: reasonNames }) }) }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-row2", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(BreakdownCard, { title: "Chargebacks by reason", sub: m.periodLabel, data: m.reasons, donut: true, testid: "reasons", gates }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
          Card,
          {
            title: "Chargebacks by card network",
            sub: m.periodLabel,
            tools: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Toggle, { unit, set: setUnit }),
            testid: "networks",
            marlo: () => {
              const g0 = m.networks[unit].items[0];
              return networks(gates, { unit, first: g0 ? { network: g0.name, value: usd(g0.value), share: String(netShares[0]) } : null, total: usd(m.networks.value.items.reduce((n, g) => n + g.value, 0)) });
            },
            children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-scroll", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("table", { className: "s16-stack-lab", children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("tr", { children: [
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { children: "Card network" }),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { className: "s16-n", children: "Chargebacks" }),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { className: "s16-n", children: "Value" }),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { className: "s16-n", children: "Share" })
              ] }) }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("tbody", { children: m.networks[unit].items.map((g, i) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("tr", { children: [
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Logo, { name: g.name }) }),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { className: "s16-n", "data-label": "Chargebacks", children: g.count }),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { className: "s16-n", "data-label": "Value", children: usd(g.value) }),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("td", { className: "s16-n", "data-label": "Share", children: [
                  netShares[i],
                  "%"
                ] })
              ] }, g.name)) })
            ] }) })
          }
        )
      ] }),
      m.products ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(BreakdownCard, { title: "Chargebacks by product", sub: m.periodLabel, data: m.products, donut: true, testid: "products", gates }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Card, { title: "Win rate by reason", sub: `Chargebacks the bank has decided \xB7 ${m.periodLabel.toLowerCase()}${avg != null ? ` \xB7 line marks your overall ${pct(avg)}` : ""}`, testid: "win-by-reason", marlo: winByReason, children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-cb", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-wr", children: m.winByReason.map((r) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-h", children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("b", { children: r.rate == null ? "\u2013" : pct(r.rate) }),
            r.name
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { children: r.rate != null ? `${r.won} of ${r.decided}` : r.decided > 0 ? `Shown at ${MIN_DECIDED} decided \xB7 ${r.decided} so far` : "none decided" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-t", children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("i", { style: { width: `${(r.rate ?? 0) / maxWr * 100}%` } }),
          avg != null ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("em", { style: { left: `${avg / maxWr * 100}%` } }) : null
        ] })
      ] }, r.name)) }) }) }),
      m.repeat.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Card, { title: "Customers with more than one chargeback", sub: channel === "woo" ? `${m.periodLabel} \xB7 counts only the chargebacks this app holds` : m.periodLabel, testid: "repeat-customers", marlo: repeatCustomers, children: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("table", { className: "s16-stack-lab", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("tr", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { children: "Customer" }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { children: m.orderWord === "Payment" ? "Payments" : "Orders" }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { className: "s16-n", children: "Chargebacks" }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { className: "s16-n", children: "Value" }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { className: "s16-n", children: "Last one" })
        ] }) }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("tbody", { children: m.repeat.slice(0, 10).map((c) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("tr", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { children: c.label }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("td", { className: "s16-wrap", "data-label": m.orderWord === "Payment" ? "Payments" : "Orders", children: [
            c.refs.slice(0, 3).join(", "),
            c.refs.length > 3 ? ` and ${c.refs.length - 3} more` : ""
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { className: "s16-n", "data-label": "Chargebacks", children: c.count }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { className: "s16-n", "data-label": "Value", children: usd(c.value) }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { className: "s16-n", "data-label": "Last one", children: c.last ?? "" })
        ] }, c.label)) })
      ] }) }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Card, { title: "Chargebacks by bank", sub: m.banks ? `The bank that issued the customer's card \xB7 named on ${m.banks.named} of ${m.banks.total} chargebacks` : "The bank that issued the customer's card", testid: "banks", marlo: banks, children: m.banks ? /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("table", { className: "s16-stack-lab", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("tr", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { children: "Bank" }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { className: "s16-n", children: "Chargebacks" }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { className: "s16-n", children: "%" }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { className: "s16-n", children: "Value" }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { style: { width: "28%" }, children: "Share" })
        ] }) }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("tbody", { children: [
          (() => {
            const b = m.banks;
            const p = shares(b.items.map((g) => g.count));
            const top = Math.max(1, ...b.items.map((g) => g.count));
            return b.items.map((g, i) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("tr", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { className: "s16-wrap", children: g.name }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { className: "s16-n", "data-label": "Chargebacks", children: g.count }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("td", { className: "s16-n", "data-label": "Share", children: [
                p[i],
                "%"
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { className: "s16-n", "data-label": "Value", children: usd(g.value) }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { className: "s16-c-bar", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-t", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("i", { style: { width: `${g.count / top * 100}%`, background: "#7A00E6" } }) }) })
            ] }, g.name));
          })(),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("tr", { className: "s16-tot", children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("b", { children: "All named banks" }) }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { className: "s16-n", "data-label": "Chargebacks", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("b", { children: m.banks.totalCount }) }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { className: "s16-n", "data-label": "Share", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("b", { children: "100%" }) }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { className: "s16-n", "data-label": "Value", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("b", { children: usd(m.banks.totalValue) }) }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { className: "s16-c-bar" })
          ] })
        ] })
      ] }) : /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-empty", children: [
        PLATFORM[channel],
        " does not share the bank that issued the card."
      ] }) })
    ] });
  }
  function MonthChart({ m, unit, names }) {
    const L = 56, Rr = 1090, T = 30, B = 195;
    const tot = (x) => unit === "value" ? x.value : x.count;
    const ticks = axis(Math.max(...m.byMonth.map(tot)));
    const mx = ticks[ticks.length - 1];
    const y = (v) => B - v / mx * (B - T);
    const bw = (Rr - L) / Math.max(1, m.byMonth.length);
    const best = Math.max(...m.byMonth.map(tot));
    const f2 = (v) => unit === "value" ? usdK(v) : v.toLocaleString("en-US");
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("svg", { viewBox: "0 0 1100 250", width: "100%", role: "img", "aria-label": "Chargebacks by month, split by reason", children: [
      ticks.map((v) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("g", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("line", { x1: L, x2: Rr, y1: y(v), y2: y(v), stroke: "#f0f2f5" }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("text", { x: L - 8, y: y(v) + 4, textAnchor: "end", children: f2(v) })
      ] }, v)),
      m.byMonth.map((mo, i) => {
        const x = L + bw * i + bw * 0.39, w = bw * 0.22;
        let acc = 0;
        return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("g", { children: [
          names.map((n, j) => {
            const g = mo.byReason[n];
            const v = g ? unit === "value" ? g.value : g.count : 0;
            if (!v) return null;
            const r = /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("rect", { x, y: y(acc + v), width: w, height: y(acc) - y(acc + v), fill: RAMP[j] ?? RAMP[RAMP.length - 1], children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("title", { children: `${mo.label} \xB7 ${n}: ${unit === "value" ? usd(v) : plural(v, "chargeback")}` }) }, n);
            acc += v;
            return r;
          }),
          tot(mo) > 0 ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("text", { x: x + w / 2, y: y(tot(mo)) - 6, textAnchor: "middle", style: { fill: "#344054", fontWeight: 500 }, children: f2(tot(mo)) }) : null,
          tot(mo) === best && best > 0 && m.byMonth.length > 1 ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("text", { x: x + w / 2, y: y(tot(mo)) - 22, textAnchor: "middle", style: { fill: "#7A00E6", fontWeight: 600 }, children: "Highest month" }) : null,
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("text", { x: x + w / 2, y: B + 20, textAnchor: "middle", children: [
            mo.label,
            i === m.byMonth.length - 1 ? " (to date)" : ""
          ] })
        ] }, mo.label);
      }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("line", { x1: L, x2: Rr, y1: B, y2: B, stroke: "#e4e7ec" }),
      names.map((n, j) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("g", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("rect", { x: L + j * 150, y: B + 30, width: "10", height: "10", rx: "2", fill: RAMP[j] ?? RAMP[RAMP.length - 1] }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("text", { x: L + j * 150 + 16, y: B + 39, children: n })
      ] }, n))
    ] });
  }
  function DecideStageAInner({ bundle, channel, basePath, initialCase }) {
    const m = useModel(bundle, channel);
    const rows = m.open;
    const [selId, setSelId] = (0, import_react5.useState)(initialCase ?? null);
    (0, import_react5.useEffect)(() => {
      if (initialCase) setSelId(initialCase);
    }, [initialCase]);
    const sel = rows.find((r) => r.id === selId) ?? rows[0] ?? null;
    const fights = rows.filter((r) => r.verdict === "Fight");
    const refunds = rows.filter((r) => r.verdict === "Refund" || r.verdict === "Accept");
    const first = fights[0];
    const lead = rows.length === 0 ? "No chargebacks need a decision right now." : `Fight ${fights.length} of your ${plural(rows.length, "open chargeback")}.`;
    const rest2 = first ? `Start with ${first.ref}, ${first.daysLabel ?? "no deadline given"}.` : null;
    const worthTotal = m.toFight.worth;
    const stakeRows = fights.length > 0 ? fights : rows;
    const headline = worthTotal > 0 ? { label: "Worth fighting across your open chargebacks", cents: worthTotal } : { label: fights.length > 0 ? "At stake in the chargebacks to fight" : "At stake across your open chargebacks", cents: stakeRows.reduce((n, r) => n + r.amountCents, 0) };
    const plotted = rows.some((r) => r.chance != null);
    const gates = marloGates(bundle, m);
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16", "data-testid": "stage-a-decide", children: [
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
        Brief,
        {
          lead,
          rest: rest2,
          urgent: m.action.urgent,
          actions: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(BriefActions, { m, basePath }),
          explain: { section: "decide-top-line", items: decideTopLine }
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("section", { className: "s16-lead", "data-testid": "decide-lead", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-lab", children: [
          headline.label,
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(ExplainButton, { section: "decide-lead", title: headline.label })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-big", "data-worth": true, children: usd(headline.cents) }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Brush, {}),
        rows.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(import_jsx_runtime6.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-fsplit", "aria-hidden": true, children: [
            fights.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("i", { style: { flex: fights.length, background: "#7A00E6" } }) : null,
            rows.length - fights.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("i", { style: { flex: rows.length - fights.length, background: "#D0D5DD" } }) : null
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-row3", children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { children: [
              "Fight ",
              fights.length
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { children: refunds.length > 0 ? `The rest ${refunds.length}` : "" })
          ] })
        ] }) : null,
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(ExplainSlot, { section: "decide-lead", items: () => decideLead({ worth: worthTotal > 0, fights: fights.length, others: refunds.length, unrecommended: rows.length - fights.length - refunds.length, open: rows.length }) })
      ] }),
      rows.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("section", { className: "s16-card", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-empty", children: "When a chargeback comes in, it shows up here with what to do and what it is worth." }) }) : /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-dec", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
            Card,
            {
              title: "Open chargebacks",
              sub: "Soonest deadline first",
              testid: "decide-table",
              marlo: () => decideTable(gates, sel ? marloRow(sel, m, sel.dueDate) : null),
              children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-scroll", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("table", { className: "s16-stack-sm", children: [
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("tr", { children: [
                  /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { className: "s16-n", children: "Amount" }),
                  /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { children: "Reason" }),
                  /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { children: "Respond by" }),
                  /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { className: "s16-n", children: "Average chance" }),
                  /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { className: "s16-n", children: "Worth fighting" }),
                  /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { className: "s16-n", children: "Action" })
                ] }) }),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("tbody", { children: rows.map((r) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
                  "tr",
                  {
                    className: `s16-click${r === sel ? " s16-sel" : ""}`,
                    tabIndex: 0,
                    "aria-selected": r === sel,
                    onClick: () => setSelId(r.id),
                    onKeyDown: (e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelId(r.id);
                      }
                    },
                    children: [
                      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { className: "s16-n s16-c-amt", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("b", { children: usd(r.amountCents) }) }),
                      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { className: "s16-wrap", children: r.reason }),
                      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { className: `s16-wrap${r.urgent ? " s16-red" : ""}`, children: [r.dueDate, r.daysLabel].filter(Boolean).map(keepWhole).join(" \xB7 ") }),
                      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { className: "s16-n", "data-label": "Average chance", children: r.chance != null ? /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { className: "s16-mini", children: [
                        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "s16-t", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("i", { style: { width: `${r.chance * 100}%` } }) }),
                        Math.round(r.chance * 100),
                        "%"
                      ] }) : "Not known" }),
                      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { className: "s16-n", "data-label": "Worth fighting", "data-worth": true, children: worthText(r.worthCents) }),
                      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { className: "s16-n s16-c-act", onClick: (e) => e.stopPropagation(), children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(RowAction, { r, basePath }) })
                    ]
                  },
                  r.id
                )) })
              ] }) })
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Card, { title: "Where to focus", sub: "Each dot is an open chargeback. Bigger dots mean more money. Purple means fight, grey means the rest.", testid: "focus", marlo: focus, children: plotted ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-cb", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Focus, { rows, sel, onPick: setSelId }) }) : /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-empty", children: "This chart places each chargeback by the average chance of winning its type. None of your open chargebacks has one yet, so there is nothing to plot." }) })
        ] }),
        sel ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Detail, { r: sel, m, bundle, basePath, gates }) : null
      ] })
    ] });
  }
  function Focus({ rows, sel, onPick }) {
    const L = 56, Rr = 620, T = 14, B = 250;
    const ticks = axis(Math.max(...rows.map((r) => r.amountCents)));
    const mx = ticks[ticks.length - 1];
    const cmax = Math.max(0.5, ...rows.map((r) => r.chance ?? 0));
    const X = (c) => L + c / cmax * (Rr - L);
    const Y = (v) => B - v / mx * (B - T);
    const top = Math.max(...rows.map((r) => r.amountCents));
    const cticks = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1].filter((c) => c <= cmax + 1e-9);
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("svg", { viewBox: "0 0 640 300", width: "100%", role: "img", "aria-label": "Open chargebacks by average chance of winning and amount", children: [
      ticks.map((v) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("g", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("line", { x1: L, x2: Rr, y1: Y(v), y2: Y(v), stroke: "#f0f2f5" }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("text", { x: L - 8, y: Y(v) + 4, textAnchor: "end", children: usdK(v) })
      ] }, v)),
      cticks.map((c) => /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("text", { x: X(c), y: B + 20, textAnchor: "middle", children: `${Math.round(c * 100)}%` }, c)),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("text", { x: (L + Rr) / 2, y: B + 42, textAnchor: "middle", children: "Average chance of winning for the chargeback type" }),
      rows.filter((r) => r.chance != null).map((r) => {
        const rad = 6 + 12 * Math.sqrt(r.amountCents / top);
        return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("g", { style: { cursor: "pointer" }, onClick: () => onPick(r.id), children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("circle", { cx: X(r.chance), cy: Y(r.amountCents), r: rad, fill: r.verdict === "Fight" ? "rgba(122,0,230,.85)" : "#98A2B3", stroke: r === sel ? "#101828" : "#fff", strokeWidth: "2", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("title", { children: `${r.ref} \xB7 ${usd(r.amountCents)} \xB7 ${Math.round(r.chance * 100)}% \xB7 ${r.verdict ? verdictLabel(r.verdict, r.amountCents) : ""}` }) }) }, r.id);
      })
    ] });
  }
  function worthText(cents) {
    return cents == null ? "Not known" : usd(Math.max(0, cents));
  }
  function Detail({ r, m, bundle, basePath, gates }) {
    const steps = trackerSteps({ openedAt: r.openedAt, dueBy: r.dueBy, respondedAt: r.respondedAt, responded: r.respondedAt != null, outcome: null, decidedAt: null }, m.now, m.timeZone);
    const labels = ["Opened", "Responded", "Decided"];
    const carried = bundle.evidence?.[r.id]?.elements ?? [];
    const [read, setRead] = (0, import_react5.useState)(null);
    (0, import_react5.useEffect)(() => {
      if (carried.length > 0 || m.channel !== "stripe") return;
      let live = true;
      (async () => {
        try {
          const res = await fetch(`/radar/api/workspace/dispute-evidence?disputeId=${encodeURIComponent(r.id)}`, { credentials: "include" });
          if (!res.ok) return;
          const body = await res.json();
          if (live && body.readiness?.elements) setRead({ id: r.id, elements: body.readiness.elements, answered: body.answered ?? [] });
        } catch {
        }
      })();
      return () => {
        live = false;
      };
    }, [r.id, carried.length, m.channel]);
    const source = carried.length > 0 ? { elements: carried, answered: [] } : read?.id === r.id ? read : null;
    const ev = source ? markedEvidence(source.elements, new Set(source.answered), { channel: m.channel, deliveredAt: null }) : [];
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("section", { className: "s16-card", "data-testid": "decide-detail", "aria-live": "polite", children: [
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-ch", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("h2", { className: "s16-ct", children: [
            m.orderWord,
            " ",
            r.ref
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-ss", children: [
            r.reason,
            " \xB7 ",
            r.network
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(ExplainButton, { section: "decide-detail", title: `${m.orderWord} ${r.ref}` }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: `s16-dleft${r.urgent ? " is-red" : ""}`, children: r.daysLabel ?? "" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(ExplainSlot, { section: "decide-detail", items: () => decideDetail(gates, marloRow(r, m, r.dueBy ? shortDate(r.dueBy, m.timeZone) : null), {
        why: r.verdict != null || r.unchecked,
        opened: steps[0].state === "done" ? steps[0].date ?? null : null,
        trackerPending: steps[0].state === "done" && [steps[1], steps[2]].every((x) => x.state !== "done" && x.state !== "missed"),
        refundLine: r.verdict === "Fight"
      }) }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-dl", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-kl", children: "Amount" }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-v", children: usd(r.amountCents) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-kl", children: "Respond by" }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: `s16-v${r.urgent ? " s16-late" : ""}`, children: r.dueBy ? shortDate(r.dueBy, m.timeZone) : "Not given" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-kl", "data-testid": "chance-basis", children: "Average chance for this type" }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-v", children: r.chance != null ? `${Math.round(r.chance * 100)}%` : "Not known" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-kl", children: "Worth fighting" }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "s16-v", "data-worth": true, children: worthText(r.worthCents) })
        ] })
      ] }),
      r.verdict ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { className: "s16-plain0", "data-testid": "decide-why", children: r.blocked ?? verdictExplanation(r.verdict, r.chance, r.worthCents, r.amountCents) }) : r.unchecked ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { className: "s16-plain0", "data-testid": "decide-why", children: UNCHECKED_SENTENCE }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("ol", { className: "s16-tl", "aria-label": "Tracker", children: steps.map((s, i) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("li", { className: s.state === "done" ? "is-done" : s.state === "missed" ? "is-missed" : void 0, children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("b", { children: labels[i] }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { children: s.state === "done" ? s.date ?? "Done" : s.state === "missed" ? "Missed" : "Not yet" })
      ] }, i)) }),
      ev.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(import_jsx_runtime6.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-ch", style: { borderTop: "1px solid var(--s16-line)" }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("h3", { className: "s16-ct", children: "Evidence the bank looks for" }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(ExplainButton, { section: "decide-evidence", title: "the evidence the card issuer looks for" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(ExplainSlot, { section: "decide-evidence", items: decideEvidence }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("ul", { className: "s16-ev", "data-testid": "decide-evidence", children: ev.map((e) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("li", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { children: e.label }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: e.state === "found" || e.fromAnswer ? "s16-found" : "s16-red", children: e.mark })
        ] }, e.id)) })
      ] }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "s16-btns", children: [
        r.verdict === "Fight" ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Link, { className: "s16-pri rr-btn-purple", "data-cta": "secondary", href: fightHref(basePath, r.id), children: "Fight this chargeback" }) : /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Link, { className: "s16-sec", href: fightHref(basePath, r.id), children: "Fight it anyway" }),
        r.verdict === "Fight" ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "s16-ss", style: { alignSelf: "center" }, children: r.verdict === "Fight" ? "Or refund it from your " + REFUND_PLACE[m.channel] + "." : "" }) : null
      ] })
    ] });
  }
  var NO_EXPLAIN = () => {
  };
  function Explainable({ channel, onExplain, children }) {
    const outer = (0, import_react5.useContext)(ExplainContext);
    if (channel !== "woo") return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(ExplainContext.Provider, { value: null, children });
    if (outer?.open !== void 0) return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(import_jsx_runtime6.Fragment, { children });
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(ExplainScope, { onExplain: onExplain ?? NO_EXPLAIN, children });
  }
  function OverviewStageA({ onExplain, ...p }) {
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Explainable, { channel: p.channel, onExplain, children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(OverviewStageAInner, { ...p }) });
  }
  function MeasureStageA({ onExplain, ...p }) {
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Explainable, { channel: p.channel, onExplain, children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(MeasureStageAInner, { ...p }) });
  }
  function DecideStageA({ onExplain, ...p }) {
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Explainable, { channel: p.channel, onExplain, children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(DecideStageAInner, { ...p }) });
  }

  // src/app/radar/_components/kit.tsx
  init_define_process_env();

  // src/lib/brand/lockup-motion.ts
  init_define_process_env();
  var BOUNCES = [
    { d: 0.2, h: 1 },
    { d: 0.14, h: 0.5 },
    { d: 0.09, h: 0.2 }
  ];
  var SETTLE = BOUNCES.reduce((a, b) => a + b.d, 0);
  var CONTACT = 0.03;
  var SQUASH = 0.4;
  function timeline(reduced) {
    const k = reduced ? 0.6 : 1;
    const fall = 0.5 * k;
    const settle2 = SETTLE * k;
    const writeAt = fall + settle2 + 0.08 * k;
    const write = 0.75 * k;
    const hopAt = writeAt + write + 0.12 * k;
    const hop = 0.55 * k;
    const landAt = hopAt + hop;
    return { k, fall, writeAt, write, hopAt, hop, landAt, end: landAt + settle2 };
  }
  function settle(t, height, k) {
    let acc = 0;
    for (const b of BOUNCES) {
      const d = b.d * k;
      if (t < acc + d) {
        const u = (t - acc) / d;
        const contact = Math.min(t - acc, acc + d - t);
        if (contact < CONTACT * k) {
          const s = (1 - contact / (CONTACT * k)) * SQUASH * b.h;
          return { lift: 0, sx: 1 + s, sy: 1 - s };
        }
        return { lift: height * b.h * 4 * u * (1 - u), sx: 1, sy: 1 };
      }
      acc += d;
    }
    return { lift: 0, sx: 1, sy: 1 };
  }
  var easeInOut = (u) => u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
  function lockupFrame(t, g, reduced) {
    const T = timeline(reduced);
    const calm = reduced ? 0.25 : 1;
    if (t < 0) return { dot: null, progress: 0, done: false };
    if (t < T.fall) {
      const u = t / T.fall;
      const drop = g.size * 20 * calm;
      return { dot: { x: g.start.x, y: g.start.y - drop * (1 - u * u), sx: 1, sy: 1 }, progress: 0, done: false };
    }
    if (t < T.writeAt) {
      const b2 = settle(t - T.fall, g.size * 3 * calm, T.k);
      return { dot: { x: g.start.x, y: g.start.y - b2.lift, sx: b2.sx, sy: b2.sy }, progress: 0, done: false };
    }
    if (t < T.hopAt) {
      const progress = easeInOut(Math.min((t - T.writeAt) / T.write, 1));
      return { dot: { ...g.along(progress), sx: 1, sy: 1 }, progress, done: false };
    }
    if (t < T.landAt) {
      const u = (t - T.hopAt) / T.hop;
      const height = (g.end.y - g.period.y) * 0.5 + g.size * 9 * (reduced ? 0.5 : 1);
      return {
        dot: { x: g.end.x + (g.period.x - g.end.x) * u, y: g.end.y + (g.period.y - g.end.y) * u - height * 4 * u * (1 - u), sx: 1, sy: 1 },
        progress: 1,
        done: false
      };
    }
    const b = settle(t - T.landAt, g.size * 0.6 * calm, T.k);
    return { dot: { x: g.period.x, y: g.period.y - b.lift, sx: b.sx, sy: b.sy }, progress: 1, done: t >= T.end };
  }

  // src/app/radar/_components/kit.tsx
  var import_react8 = __toESM(require_react());

  // src/app/radar/_skin/CoBrand.tsx
  init_define_process_env();
  var import_react6 = __toESM(require_react());

  // src/components/site/platform-marks.ts
  init_define_process_env();
  var PLATFORM_NAMES = {
    shopify: "Shopify",
    stripe: "Stripe",
    woo: "WooCommerce"
  };
  var PLATFORM_MARKS = {
    shopify: {
      viewBox: "0.3 0.29 446.2 127.21",
      d: "M154.4,70.9c-3.8-2.1-5.8-3.8-5.8-6.2c0-3.1,2.7-5,7-5c5,0,9.4,2.1,9.4,2.1l3.5-10.7 c0,0-3.2-2.5-12.7-2.5c-13.2,0-22.4,7.6-22.4,18.2c0,6,4.3,10.6,10,13.9c4.6,2.6,6.2,4.5,6.2,7.2c0,2.9-2.3,5.2-6.6,5.2 c-6.4,0-12.4-3.3-12.4-3.3l-3.7,10.7c0,0,5.6,3.7,14.9,3.7c13.6,0,23.3-6.7,23.3-18.7C165.3,78.9,160.3,74.3,154.4,70.9zM208.6,48.4c-6.7,0-11.9,3.2-16,8l-0.2-0.1l5.8-30.4H183l-14.7,77.3h15.1l5-26.4 c2-10,7.1-16.1,11.9-16.1c3.4,0,4.7,2.3,4.7,5.6c0,2.1-0.2,4.6-0.7,6.7l-5.7,30.3h15.1l5.9-31.2c0.7-3.3,1.1-7.2,1.1-9.9 C220.9,53.5,216.5,48.4,208.6,48.4zM255.1,48.4c-18.2,0-30.3,16.4-30.3,34.7c0,11.7,7.2,21.2,20.8,21.2c17.9,0,29.9-16,29.9-34.7 C275.6,58.7,269.3,48.4,255.1,48.4z M247.7,92.6c-5.2,0-7.3-4.4-7.3-9.9c0-8.7,4.5-22.8,12.7-22.8c5.4,0,7.1,4.6,7.1,9.1 C260.2,78.4,255.7,92.6,247.7,92.6zM314.3,48.4c-10.2,0-16,9-16,9h-0.2l0.9-8.1h-13.4c-0.7,5.5-1.9,13.8-3.1,20.1L272,124.6h15.1 l4.2-22.4h0.3c0,0,3.1,2,8.9,2c17.8,0,29.4-18.2,29.4-36.6C329.9,57.5,325.4,48.4,314.3,48.4z M299.9,92.9c-3.9,0-6.2-2.2-6.2-2.2 l2.5-14.1c1.8-9.4,6.7-15.7,11.9-15.7c4.6,0,6,4.3,6,8.3C314.1,78.9,308.3,92.9,299.9,92.9zM351.5,26.7c-4.8,0-8.7,3.8-8.7,8.8c0,4.5,2.8,7.6,7.1,7.6h0.2c4.7,0,8.8-3.2,8.9-8.8 C359.1,29.8,356.1,26.7,351.5,26.7zM394.2,49.5h-10.5l0.5-2.5c0.9-5.2,3.9-9.8,9-9.8c2.7,0,4.8,0.8,4.8,0.8l3-11.8 c0,0-2.6-1.3-8.2-1.3c-5.4,0-10.7,1.5-14.8,5c-5.2,4.4-7.6,10.7-8.8,17.1l-0.4,2.5h-7l-2.2,11.4h7l-8,42.3h15.1l8-42.3h10.4 L394.2,49.5zM430.6,49.6c0,0-9.5,23.8-13.7,36.8h-0.2c-0.3-4.2-3.7-36.8-3.7-36.8h-15.9l9.1,49.2 c0.2,1.1,0.1,1.8-0.3,2.5c-1.8,3.4-4.7,6.7-8.2,9.1c-2.8,2.1-6,3.4-8.5,4.3l4.2,12.8c3.1-0.7,9.4-3.2,14.8-8.2 c6.9-6.5,13.3-16.4,19.8-30l18.5-39.7H430.6zM74.8,14.8c0,0-1.4,0.4-3.7,1.1c-0.4-1.3-1-2.8-1.8-4.4c-2.6-5-6.5-7.7-11.1-7.7c0,0,0,0,0,0 c-0.3,0-0.6,0-1,0.1c-0.1-0.2-0.3-0.3-0.4-0.5c-2-2.2-4.6-3.2-7.7-3.1c-6,0.2-12,4.5-16.8,12.2c-3.4,5.4-6,12.2-6.7,17.5 c-6.9,2.1-11.7,3.6-11.8,3.7c-3.5,1.1-3.6,1.2-4,4.5c-0.3,2.5-9.5,72.9-9.5,72.9l75.6,13.1V14.7C75.3,14.7,75,14.8,74.8,14.8z M57.3,20.2c-4,1.2-8.4,2.6-12.7,3.9c1.2-4.7,3.6-9.4,6.4-12.5c1.1-1.1,2.6-2.4,4.3-3.2C57,12,57.4,16.9,57.3,20.2z M49.1,4.4 c1.4,0,2.6,0.3,3.6,0.9c-1.6,0.8-3.2,2.1-4.7,3.6c-3.8,4.1-6.7,10.5-7.9,16.6c-3.6,1.1-7.2,2.2-10.5,3.2 C31.8,19.1,39.9,4.6,49.1,4.4z M37.5,59.4c0.4,6.4,17.3,7.8,18.3,22.9c0.7,11.9-6.3,20-16.4,20.6c-12.2,0.8-18.9-6.4-18.9-6.4 l2.6-11c0,0,6.7,5.1,12.1,4.7c3.5-0.2,4.8-3.1,4.7-5.1c-0.5-8.4-14.3-7.9-15.2-21.7C23.9,51.8,31.5,40.1,48.3,39 c6.5-0.4,9.8,1.2,9.8,1.2l-3.8,14.4c0,0-4.3-2-9.4-1.6C37.5,53.5,37.4,58.2,37.5,59.4z M61.3,19c0-3-0.4-7.3-1.8-10.9 c4.6,0.9,6.8,6,7.8,9.1C65.5,17.7,63.5,18.3,61.3,19zM78.2,124l31.4-7.8c0,0-13.5-91.3-13.6-91.9c-0.1-0.6-0.6-1-1.1-1c-0.5,0-9.3-0.2-9.3-0.2s-5.4-5.2-7.4-7.2 V124zM330.3,103.2L345.5,103.2L355.8,49.6L340.5,49.6Z"
    },
    stripe: {
      viewBox: "0 0.6 360 149.8",
      d: "M360 78.0002C360 52.4002 347.6 32.2002 323.9 32.2002C300.1 32.2002 285.7 52.4002 285.7 77.8002C285.7 107.9 302.7 123.1 327.1 123.1C339 123.1 348 120.4 354.8 116.6V96.6002C348 100 340.2 102.1 330.3 102.1C320.6 102.1 312 98.7002 310.9 86.9002H359.8C359.8 85.6002 360 80.4002 360 78.0002ZM310.6 68.5002C310.6 57.2002 317.5 52.5002 323.8 52.5002C329.9 52.5002 336.4 57.2002 336.4 68.5002H310.6ZM247.1 32.2002C237.3 32.2002 231 36.8002 227.5 40.0002L226.2 33.8002H204.2V150.4L229.2 145.1L229.3 116.8C232.9 119.4 238.2 123.1 247 123.1C264.9 123.1 281.2 108.7 281.2 77.0002C281.1 48.0002 264.6 32.2002 247.1 32.2002ZM241.1 101.1C235.2 101.1 231.7 99.0002 229.3 96.4002L229.2 59.3002C231.8 56.4002 235.4 54.4002 241.1 54.4002C250.2 54.4002 256.5 64.6002 256.5 77.7002C256.5 91.1002 250.3 101.1 241.1 101.1ZM169.8 26.3001L194.9 20.9001V0.600098L169.8 5.9001V26.3001ZM194.9 33.9001H169.8V121.4H194.9V33.9001ZM142.9 41.3001L141.3 33.9001H119.7V121.4H144.7V62.1001C150.6 54.4001 160.6 55.8001 163.7 56.9001V33.9001C160.5 32.7001 148.8 30.5001 142.9 41.3001ZM92.8999 12.2002L68.4999 17.4002L68.3999 97.5002C68.3999 112.3 79.4999 123.2 94.2999 123.2C102.5 123.2 108.5 121.7 111.8 119.9V99.6002C108.6 100.9 92.7999 105.5 92.7999 90.7002V55.2002H111.8V33.9002H92.7999L92.8999 12.2002ZM25.3 59.3002C25.3 55.4002 28.5 53.9002 33.8 53.9002C41.4 53.9002 51 56.2002 58.6 60.3002V36.8002C50.3 33.5002 42.1 32.2002 33.8 32.2002C13.5 32.2002 0 42.8002 0 60.5002C0 88.1002 38 83.7002 38 95.6002C38 100.2 34 101.7 28.4 101.7C20.1 101.7 9.5 98.3002 1.1 93.7002V117.5C10.4 121.5 19.8 123.2 28.4 123.2C49.2 123.2 63.5 112.9 63.5 95.0002C63.4 65.2002 25.3 70.5002 25.3 59.3002Z"
    },
    woo: {
      viewBox: "0 9.3 24 5.6",
      d: "M.754 9.58a.754.754 0 00-.754.758v2.525c0 .42.339.758.758.758h3.135l1.431.799-.326-.799h2.373a.757.757 0 00.758-.758v-2.525a.757.757 0 00-.758-.758H.754zm2.709.445h.03c.065.001.124.023.179.067a.26.26 0 01.103.19.29.29 0 01-.033.16c-.13.239-.236.64-.322 1.199-.083.541-.114.965-.094 1.267a.392.392 0 01-.039.219.213.213 0 01-.176.12c-.086.006-.177-.034-.263-.124-.31-.316-.555-.788-.735-1.416-.216.425-.375.744-.478.957-.196.376-.363.568-.502.578-.09.007-.166-.069-.233-.228-.17-.436-.352-1.277-.548-2.524a.297.297 0 01.054-.222c.047-.064.116-.095.21-.102.169-.013.265.065.288.238.103.695.217 1.284.336 1.766l.727-1.387c.066-.126.15-.192.25-.199.146-.01.237.083.273.28.083.441.188.817.315 1.136.086-.844.233-1.453.44-1.828a.255.255 0 01.218-.147zm1.293.36c.056 0 .116.006.18.02.232.05.411.177.53.386.107.18.161.395.161.654 0 .343-.087.654-.26.94-.2.332-.459.5-.781.5a.88.88 0 01-.18-.022.763.763 0 01-.531-.384 1.287 1.287 0 01-.158-.659c0-.342.085-.655.258-.937.202-.333.462-.498.78-.498zm2.084 0c.056 0 .116.006.18.02.236.05.411.177.53.386.107.18.16.395.16.654 0 .343-.086.654-.259.94-.2.332-.459.5-.781.5a.88.88 0 01-.18-.022.763.763 0 01-.531-.384 1.287 1.287 0 01-.16-.659c0-.342.087-.655.26-.937.202-.333.462-.498.78-.498zm4.437.047c-.305 0-.546.102-.718.304-.173.203-.256.49-.256.856 0 .395.086.697.256.906.17.21.418.316.744.316.315 0 .559-.107.728-.316.17-.21.256-.504.256-.883s-.087-.673-.26-.879c-.176-.202-.424-.304-.75-.304zm-1.466.002a1.13 1.13 0 00-.84.326c-.223.22-.332.499-.332.838 0 .362.108.658.328.88.22.223.505.336.861.336.103 0 .22-.016.346-.052v-.54c-.117.034-.216.051-.303.051a.545.545 0 01-.422-.177c-.106-.12-.16-.278-.16-.48 0-.19.053-.348.156-.468a.498.498 0 01.397-.181c.103 0 .212.015.332.049v-.537a1.394 1.394 0 00-.363-.045zm12.414 0a1.135 1.135 0 00-.84.326c-.223.22-.332.499-.332.838 0 .362.108.658.328.88.22.223.506.336.861.336.103 0 .22-.016.346-.052v-.54c-.116.034-.216.051-.303.051a.545.545 0 01-.422-.177c-.106-.12-.16-.278-.16-.48 0-.19.053-.348.156-.468a.498.498 0 01.397-.181c.103 0 .212.015.332.049v-.537a1.394 1.394 0 00-.363-.045zm-9.598.06l-.29 2.264h.579l.156-1.559.395 1.559h.412l.379-1.555.164 1.555h.603l-.304-2.264h-.791l-.12.508c-.03.13-.06.264-.087.4l-.067.352a29.97 29.97 0 00-.258-1.26h-.771zm2.768 0l-.29 2.264h.579l.156-1.559.396 1.559h.412l.375-1.555.165 1.555h.603l-.305-2.264h-.789l-.119.508c-.03.13-.06.264-.086.4l-.066.352c-.063-.352-.15-.771-.26-1.26h-.771zm3.988 0v2.264h.611v-1.031h.012l.494 1.03h.645l-.489-1.019a.61.61 0 00.37-.552.598.598 0 00-.25-.506c-.167-.123-.394-.186-.68-.186h-.713zm3.377 0v2.264H24v-.483h-.63v-.414h.54v-.468h-.54v-.416h.626v-.483H22.76zm-4.793.004v2.264h1.24v-.483h-.627v-.416h.541v-.468h-.54v-.415h.622v-.482h-1.236zm2.025.432c.146.003.25.025.313.072.063.046.091.12.091.227 0 .156-.135.236-.404.24v-.54zm-15.22.011c-.104 0-.205.069-.301.211a1.078 1.078 0 00-.2.639c0 .096.02.2.06.303.049.13.117.198.196.215.083.016.173-.02.27-.106.123-.11.205-.273.252-.492.016-.077.023-.16.023-.246 0-.097-.02-.2-.06-.303-.05-.13-.116-.198-.196-.215a.246.246 0 00-.045-.006zm2.083 0c-.103 0-.204.069-.3.211a1.078 1.078 0 00-.2.639c0 .096.02.2.06.303.049.13.117.198.196.215.083.016.173-.02.27-.106.123-.11.205-.273.252-.492.013-.077.023-.16.023-.246 0-.097-.02-.2-.06-.303-.05-.13-.116-.198-.196-.215a.246.246 0 00-.045-.006zm4.428.006c.233 0 .354.218.354.66-.004.273-.038.46-.098.553a.293.293 0 01-.262.139.266.266 0 01-.242-.139c-.056-.093-.084-.28-.084-.562 0-.436.11-.65.332-.65Z"
    }
  };

  // src/app/radar/_skin/CoBrand.tsx
  var import_jsx_runtime7 = __toESM(require_jsx_runtime());
  var ChannelContext = (0, import_react6.createContext)(null);
  function ChannelProvider({ channel, children }) {
    return /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(ChannelContext.Provider, { value: channel, children });
  }
  function useChannel() {
    return (0, import_react6.useContext)(ChannelContext);
  }
  var HostNavContext = (0, import_react6.createContext)(false);
  function HostNavProvider({ value, children }) {
    return /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(HostNavContext.Provider, { value, children });
  }
  function useHostNav() {
    return (0, import_react6.useContext)(HostNavContext);
  }
  var MARK_VIEWBOX = {
    shopify: "0.3 0.29 110 127.21",
    stripe: PLATFORM_MARKS.stripe.viewBox,
    woo: "0 9.3 8.4 5.6"
  };
  function CoBrand({ platform }) {
    const { d } = PLATFORM_MARKS[platform];
    const drawn = platform !== "shopify";
    const logo = drawn ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("svg", { className: "rep-cobrand-logo", viewBox: MARK_VIEWBOX[platform], "aria-hidden": true, focusable: "false", children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("path", { d, fill: "currentColor" }) }) : null;
    if (platform === "stripe") {
      return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("span", { className: "rep-cobrand", "data-channel": platform, "data-logo": "word", children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { children: "for" }),
        logo,
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("span", { className: "sr-only", children: [
          " ",
          PLATFORM_NAMES[platform]
        ] })
      ] });
    }
    return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("span", { className: "rep-cobrand", "data-channel": platform, "data-logo": drawn ? "mark" : "none", children: [
      logo,
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("span", { children: [
        "for ",
        PLATFORM_NAMES[platform]
      ] })
    ] });
  }

  // src/app/radar/_components/Explain.tsx
  init_define_process_env();

  // src/lib/ratio-radar/explain.ts
  init_define_process_env();
  var EXPLAIN = {
    // ---------------------------------------------------------------- overview
    winRate: {
      title: "Win rate",
      body: "Chargebacks you won, out of every one that closed as won or lost. Cases still open are left out. A small sample moves a long way on one result."
    },
    restraintCost: {
      title: "What fighting the rest would cost",
      body: "What you would spend fighting the chargebacks we say to leave. It is the cost of the fight-everything habit, and it does not count money you have lost."
    },
    refundReason: {
      title: "Why we sometimes say refund",
      body: "A chargeback counts toward your rate the day it is filed, so winning it does not remove it. Refunding at the inquiry stage does. That is a trade of the sale against your rate, not a free win."
    },
    patterns: {
      title: "Why these keep happening",
      body: "What is causing your recent chargebacks, and the change that fixes each one. Answering chargebacks never fixes this half of the problem."
    },
    backedByHistory: {
      title: "Backed by order history",
      body: "Fraud claims from customers who bought from you before. Visa lets those earlier orders answer the claim, which is the strongest thing you can file. The rule is Visa's alone; Mastercard does not offer it."
    },
    reasonsTracked: {
      title: "Reasons tracked",
      body: "How many chargeback reasons you have decided cases for. A reason with only a few outcomes is not yet a rate, so not all of them show a percentage."
    },
    resolved: {
      title: "Resolved",
      body: "Chargebacks that have closed as won or lost. Open cases are not counted, so this lags what you filed most recently."
    },
    // ------------------------------------------------------------------- ratio
    // `visaRatio` stood here and named a card network's own measure. The Measure
    // screen's Visa stat went with it (operator ruling, 2026-09-06): the brand
    // panel below already rates Visa, and the headline is now the store's own
    // rate, which `yourRatio` covers.
    // ---------------------------------------------------------------- disputes
    verdictSplit: {
      title: "What to do with each chargeback",
      body: "Every chargeback awaiting a decision, sorted into fight, refund and let go. Chargebacks you have already answered are not here."
    },
    // ------------------------------------------------------------------- fraud
    cardTesting: {
      title: "Card testing",
      body: "Runs of orders that look like a script testing stolen cards: several from one buyer in a day, mostly small. We report them and never hold an order ourselves."
    },
    doubleDip: {
      title: "Paid twice",
      body: "An order with both an open return and a chargeback. Pay both and the customer is refunded twice for one purchase. It does not mean they set out to defraud you."
    },
    fraudPrevented: {
      title: "Fraud prevented",
      body: (
        // "Risk we only estimated is excluded" was the closing sentence. The
        // meaning was right and the word was not: nothing here estimates
        // anything, and B3 keeps that word out of the product even in a
        // sentence disclaiming it.
        "The value of flagged orders you then recorded as fraud, plus the fees they would have carried. It counts what you did. Fraud you suspected and did not act on is not in it."
      )
    },
    gatewayExposure: {
      title: "Other payment methods",
      body: "Recent orders taken on payment methods outside the card networks. Chargebacks there never touch the rates on this dashboard."
    },
    // ---------------------------------------------------------------- outcomes
    bankWatchlist: {
      title: "Bank watchlist",
      body: "Your win rate with each bank, worst first. Banks weigh evidence differently, so the one at the top is where a change pays most. A few cases is not yet a pattern."
    },
    winByReason: {
      title: "Win rate by reason",
      body: "How you do on each chargeback reason. These rates sit behind every recommendation, and the spread between them is why you choose rather than fight everything."
    },
    ledger: {
      title: "Recovered",
      body: "Money won back, plus fees avoided by refunding early. Closed cases only, so chargebacks still open are not in it and this lags your most recent work."
    }
  };

  // src/app/radar/_components/Explain.tsx
  var import_jsx_runtime8 = __toESM(require_jsx_runtime());
  function Explain({
    k,
    children,
    className,
    as: Tag = "span"
  }) {
    const copy = EXPLAIN[k];
    const id = `explain-${k}`;
    return /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(
      Tag,
      {
        className: `rr-explain${Tag === "div" ? " rr-explain--block" : ""}${className ? ` ${className}` : ""}`,
        tabIndex: 0,
        "aria-describedby": id,
        children: [
          children,
          /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("span", { role: "tooltip", id, className: "rr-explain-bubble", children: [
            /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("b", { className: "rr-explain-t", children: copy.title }),
            /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { className: "rr-explain-b", children: copy.body })
          ] })
        ]
      }
    );
  }

  // src/app/radar/_components/EvidenceCheck.tsx
  init_define_process_env();
  var import_react7 = __toESM(require_react());
  var import_jsx_runtime9 = __toESM(require_jsx_runtime());

  // src/lib/ratio-radar/payments-core/high-confidence.ts
  init_define_process_env();

  // src/lib/ratio-radar/dashboard-labels.ts
  init_define_process_env();
  var MONTHS = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec"
  ];
  function freshnessLabel(iso2, now, timeZone) {
    if (!iso2) return "";
    const then = new Date(iso2).getTime();
    if (Number.isNaN(then)) return "";
    const secs = Math.max(0, Math.round((now.getTime() - then) / 1e3));
    if (secs < 45) return "just now";
    const mins = Math.round(secs / 60);
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.round(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.round(hours / 24);
    if (days === 1) return "yesterday";
    if (days < 7) return `${days}d ago`;
    const zone = normalizeTimeZone(timeZone);
    return zone ? localDay(then, zone) : iso2.slice(0, 10);
  }
  function formatMonthScope(month, partial) {
    const [y, m] = month.split("-").map(Number);
    const name = MONTHS[(m ?? 1) - 1] ?? month;
    const base = `${name} ${y}`;
    return partial ? `${base} \xB7 month to date` : base;
  }
  function recentRatioPeak(history, currentMonth, aboveBps, window2 = 12) {
    const recent = history.slice(-window2).filter((p) => p.month !== currentMonth);
    let worst = null;
    for (const p of recent) {
      if (p.pointBps < aboveBps) continue;
      if (!worst || p.pointBps > worst.pointBps) worst = p;
    }
    return worst;
  }

  // src/lib/ratio-radar/rates.ts
  init_define_process_env();
  var MIN_RATE_SAMPLE = 10;
  function ratePct(rate, sample) {
    if (rate == null || sample < MIN_RATE_SAMPLE) return null;
    return `${Math.round(rate * 100)}%`;
  }

  // src/app/radar/_components/kit.tsx
  var import_jsx_runtime10 = __toESM(require_jsx_runtime());
  var PURPLE2 = "var(--color-pd-purple)";
  var INK2 = "var(--color-pd-ink)";
  var HUE = {
    ratio: "var(--color-pd-ratio)",
    dispute: "var(--color-pd-dispute)",
    fraud: "var(--color-pd-fraud)",
    outcome: "var(--color-pd-outcome)",
    amber: "var(--pd-warn)",
    ink: INK2
  };
  var PSCALE = ["#7A00E6", "#9A3BF0", "#B36BF4", "#CB98F8", "#E0C4FB"].map((hex, i) => `var(--rr-pscale-${i}, ${hex})`);
  function pct2(bps) {
    return `${(bps / 100).toFixed(2)}%`;
  }
  function cap(s) {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function useCountUp(target, decimals, grouped) {
    const format = (n) => grouped ? Math.round(n).toLocaleString("en-US") : n.toFixed(decimals);
    const [text, setText] = (0, import_react8.useState)(() => format(target));
    const ran = (0, import_react8.useRef)(false);
    (0, import_react8.useEffect)(() => {
      if (ran.current) {
        setText(format(target));
        return;
      }
      ran.current = true;
      if (typeof window.matchMedia !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches || target === 0) {
        setText(format(target));
        return;
      }
      const t0 = performance.now(), dur = 700;
      let raf = 0;
      const tick = (t) => {
        const p = Math.min(1, (t - t0) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        setText(format(target * eased));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(raf);
    }, [target, decimals, grouped]);
    return text;
  }
  function Figure({ value, className, style, still }) {
    const m = value.match(/^([$]?)([\d.,]+)(%?)$/);
    const digitsRaw = m?.[2] ?? "";
    const decimals = digitsRaw.includes(".") ? digitsRaw.split(".")[1].length : 0;
    const grouped = digitsRaw.includes(",") || decimals === 0 && !digitsRaw.includes(".");
    const target = m ? parseFloat(digitsRaw.replace(/,/g, "")) : 0;
    const counted = useCountUp(still ? 0 : target, decimals, grouped);
    const animated = still ? digitsRaw : counted;
    if (!m) return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: `rr-num ${className ?? ""}`, style, children: value });
    const [, pre, , suf] = m;
    return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: `rr-num ${className ?? ""}`, style, children: [
      pre ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { style: { fontSize: "0.5em", verticalAlign: "0.32em" }, children: pre }) : null,
      animated,
      suf ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { style: { fontSize: "0.44em", verticalAlign: "0.5em", marginLeft: "0.04em", color: "var(--color-pd-faint)" }, children: suf }) : null
    ] });
  }
  function Empty({ glyph, title, note, center }) {
    return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: `rr-empty${center ? " rr-empty--center" : ""}`, children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "rr-empty-disc", children: glyph ?? I.pulse }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "rr-empty-t", children: title }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "rr-empty-s", style: { marginTop: 3 }, children: note })
      ] })
    ] });
  }
  var I = {
    home: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("path", { d: "M3 10.5 12 3l9 7.5" }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("path", { d: "M5 9.5V21h14V9.5" })
    ] }),
    gauge: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("circle", { cx: "12", cy: "12", r: "9" }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("path", { d: "M12 7v5l3 2" })
    ] }),
    scale: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("path", { d: "M4 6h16M4 12h16M4 18h10" }) }),
    shield: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("path", { d: "M12 3l8 4v5c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V7z" }) }),
    chart: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("path", { d: "M4 19V5M4 19h16M8 15l3-4 3 2 4-6" }) }),
    target: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("path", { d: "M12 2v4M12 18v4M2 12h4M18 12h4" }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("circle", { cx: "12", cy: "12", r: "4" })
    ] }),
    coins: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("path", { d: "M12 1v22M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6" }) }),
    clock: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("circle", { cx: "12", cy: "12", r: "9" }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("path", { d: "M12 7v5l3 2" })
    ] }),
    pulse: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("path", { d: "M3 12h4l2-6 4 12 2-6h6" }) }),
    trophy: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("path", { d: "M7 4h10v5a5 5 0 0 1-10 0z" }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("path", { d: "M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M9 19h6M12 14v5" })
    ] }),
    card: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("rect", { x: "3", y: "5", width: "18", height: "14", rx: "2" }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("path", { d: "M3 10h18" })
    ] }),
    alert: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("circle", { cx: "12", cy: "12", r: "9" }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("path", { d: "M12 8v5M12 16.5v.5" })
    ] }),
    eye: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("path", { d: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("circle", { cx: "12", cy: "12", r: "3" })
    ] }),
    calendar: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.8", children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("rect", { x: "3", y: "5", width: "18", height: "16", rx: "3" }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("path", { d: "M3 9h18M8 3v4M16 3v4" })
    ] }),
    info: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("circle", { cx: "12", cy: "12", r: "9" }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("path", { d: "M12 11v5M12 8v.5" })
    ] }),
    download: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("path", { d: "M12 3v12M7 10l5 5 5-5M4 21h16" }) })
  };
  var PILLARS = {
    fight: { hue: HUE.dispute, label: "Fight" },
    refund: { hue: HUE.ratio, label: "Low chance or too small" },
    accept: { hue: "var(--color-pd-faint)", label: "Accept" }
  };
  function Wordmark({ height = 20, ink = "var(--color-pd-ink)", period }) {
    return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("svg", { viewBox: "30 -1068 17649 1589", style: { height, display: "block" }, role: "img", "aria-label": "representments.com", children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("path", { fill: ink, d: "M693 -900Q748 -900 774 -871.5Q800 -843 800 -798Q800 -743 768.5 -712Q737 -681 691 -681Q659 -681 631 -688.5Q603 -696 574.5 -703Q546 -710 513 -710Q490 -710 464 -704.5Q438 -699 413.5 -687.5Q389 -676 367 -660L343 -700Q405 -754 456 -792Q507 -830 549.5 -853.5Q592 -877 627.5 -888.5Q663 -900 693 -900ZM399 -712V-98L554 -48V0H56V-48L202 -96V-681Q188 -696 166.5 -709.5Q145 -723 117 -737Q89 -751 54 -765V-798L347 -907H375ZM1320 -907Q1433 -907 1511.5 -859Q1590 -811 1634.5 -719Q1679 -627 1688 -495H1043V-579L1568 -600L1484 -556Q1479 -638 1458 -694.5Q1437 -751 1399 -780.5Q1361 -810 1304 -810Q1238 -810 1188.5 -775.5Q1139 -741 1111.5 -669.5Q1084 -598 1084 -488Q1084 -373 1125.5 -293.5Q1167 -214 1244 -172Q1321 -130 1426 -130Q1470 -130 1510.5 -139.5Q1551 -149 1590 -167.5Q1629 -186 1666 -212L1689 -165Q1634 -105 1575.5 -63Q1517 -21 1454 0.5Q1391 22 1322 22Q1194 22 1097 -35.5Q1000 -93 945.5 -195Q891 -297 891 -429Q891 -563 942.5 -671.5Q994 -780 1090 -843.5Q1186 -907 1320 -907ZM2610 -435Q2610 -600 2536.5 -685Q2463 -770 2341 -770Q2291 -770 2243 -761.5Q2195 -753 2151.5 -736Q2108 -719 2070 -692L2063 -770Q2122 -806 2174 -832Q2226 -858 2271 -874.5Q2316 -891 2355.5 -899Q2395 -907 2430 -907Q2559 -907 2647 -853.5Q2735 -800 2780.5 -706Q2826 -612 2826 -487Q2826 -329 2760 -215Q2694 -101 2585.5 -39.5Q2477 22 2346 22Q2289 22 2237.5 8.5Q2186 -5 2137.5 -30Q2089 -55 2040 -91H2132V400L2297 449V497H1789V449L1935 401V-682Q1921 -697 1900 -710.5Q1879 -724 1850 -738Q1821 -752 1786 -767V-799L2066 -909H2095L2132 -774V-277Q2132 -219 2159.5 -174Q2187 -129 2237.5 -104.5Q2288 -80 2356 -80Q2436 -80 2492.5 -121.5Q2549 -163 2579.5 -242.5Q2610 -322 2610 -435ZM3589 -900Q3644 -900 3670 -871.5Q3696 -843 3696 -798Q3696 -743 3664.5 -712Q3633 -681 3587 -681Q3555 -681 3527 -688.5Q3499 -696 3470.5 -703Q3442 -710 3409 -710Q3386 -710 3360 -704.5Q3334 -699 3309.5 -687.5Q3285 -676 3263 -660L3239 -700Q3301 -754 3352 -792Q3403 -830 3445.5 -853.5Q3488 -877 3523.5 -888.5Q3559 -900 3589 -900ZM3295 -712V-98L3450 -48V0H2952V-48L3098 -96V-681Q3084 -696 3062.5 -709.5Q3041 -723 3013 -737Q2985 -751 2950 -765V-798L3243 -907H3271ZM4216 -907Q4329 -907 4407.5 -859Q4486 -811 4530.5 -719Q4575 -627 4584 -495H3939V-579L4464 -600L4380 -556Q4375 -638 4354 -694.5Q4333 -751 4295 -780.5Q4257 -810 4200 -810Q4134 -810 4084.5 -775.5Q4035 -741 4007.5 -669.5Q3980 -598 3980 -488Q3980 -373 4021.5 -293.5Q4063 -214 4140 -172Q4217 -130 4322 -130Q4366 -130 4406.5 -139.5Q4447 -149 4486 -167.5Q4525 -186 4562 -212L4585 -165Q4530 -105 4471.5 -63Q4413 -21 4350 0.5Q4287 22 4218 22Q4090 22 3993 -35.5Q3896 -93 3841.5 -195Q3787 -297 3787 -429Q3787 -563 3838.5 -671.5Q3890 -780 3986 -843.5Q4082 -907 4216 -907ZM5078 -907Q5144 -907 5197.5 -895.5Q5251 -884 5316 -856L5332 -614H5267L5159 -857L5245 -768Q5202 -795 5162 -808Q5122 -821 5080 -821Q4998 -821 4953.5 -790Q4909 -759 4909 -703Q4909 -655 4935 -626Q4961 -597 5009.5 -576Q5058 -555 5122 -533Q5170 -517 5213.5 -495Q5257 -473 5291 -441.5Q5325 -410 5344.5 -365.5Q5364 -321 5364 -258Q5364 -167 5318.5 -104.5Q5273 -42 5192 -10.5Q5111 21 5004 21Q4937 21 4877.5 11Q4818 1 4768 -19L4727 -272H4793L4931 -16L4802 -100Q4839 -84 4868.5 -76Q4898 -68 4925 -65Q4952 -62 4978 -62Q5080 -62 5136.5 -98.5Q5193 -135 5193 -207Q5193 -248 5173.5 -274.5Q5154 -301 5120 -320Q5086 -339 5043 -354.5Q5000 -370 4953 -387Q4891 -410 4845 -443Q4799 -476 4773.5 -526Q4748 -576 4748 -649Q4748 -732 4790.5 -789Q4833 -846 4908 -876.5Q4983 -907 5078 -907ZM5942 -907Q6055 -907 6133.5 -859Q6212 -811 6256.5 -719Q6301 -627 6310 -495H5665V-579L6190 -600L6106 -556Q6101 -638 6080 -694.5Q6059 -751 6021 -780.5Q5983 -810 5926 -810Q5860 -810 5810.5 -775.5Q5761 -741 5733.5 -669.5Q5706 -598 5706 -488Q5706 -373 5747.5 -293.5Q5789 -214 5866 -172Q5943 -130 6048 -130Q6092 -130 6132.5 -139.5Q6173 -149 6212 -167.5Q6251 -186 6288 -212L6311 -165Q6256 -105 6197.5 -63Q6139 -21 6076 0.5Q6013 22 5944 22Q5816 22 5719 -35.5Q5622 -93 5567.5 -195Q5513 -297 5513 -429Q5513 -563 5564.5 -671.5Q5616 -780 5712 -843.5Q5808 -907 5942 -907ZM6775 -712V-94L6915 -48V0H6432V-48L6578 -96V-681Q6560 -701 6526 -720.5Q6492 -740 6430 -765V-798L6705 -907H6733ZM7040 -48 7180 -94V-574Q7180 -627 7159.5 -663.5Q7139 -700 7096.5 -719Q7054 -738 6991 -738Q6919 -738 6856 -714.5Q6793 -691 6760 -657L6724 -695Q6788 -759 6838.5 -800Q6889 -841 6933.5 -864.5Q6978 -888 7023 -897.5Q7068 -907 7118 -907Q7251 -907 7314.5 -827.5Q7378 -748 7378 -582V-96L7525 -48V0H7040ZM7907 -262Q7907 -195 7948.5 -162Q7990 -129 8069 -129Q8106 -129 8150 -136.5Q8194 -144 8245 -159V-100Q8179 -55 8128 -28.5Q8077 -2 8035.5 8.5Q7994 19 7957 19Q7883 19 7827.5 -6.5Q7772 -32 7741 -84.5Q7710 -137 7710 -215V-731L7581 -813V-847Q7610 -863 7638.5 -881Q7667 -899 7695 -918.5Q7723 -938 7750.5 -958.5Q7778 -979 7804.5 -1000.5Q7831 -1022 7857 -1044H7907V-856ZM7828 -769 7829 -885H8216L8202 -769ZM8656 -712V-94L8787 -48V0H8313V-48L8459 -96V-681Q8441 -701 8407 -720.5Q8373 -740 8311 -765V-798L8586 -907H8614ZM9220 -645V-94L9351 -48V0H8892V-48L9023 -94V-588Q9023 -640 9002.5 -673.5Q8982 -707 8943 -723.5Q8904 -740 8850 -740Q8787 -740 8728 -719Q8669 -698 8639 -666L8605 -708Q8665 -767 8712.5 -806Q8760 -845 8802 -866.5Q8844 -888 8886 -897.5Q8928 -907 8975 -907Q9062 -907 9116 -872.5Q9170 -838 9195 -779Q9220 -720 9220 -645ZM9784 -604V-96L9932 -48V0H9456V-48L9587 -94V-588Q9587 -641 9566 -674Q9545 -707 9506.5 -723.5Q9468 -740 9413 -740Q9350 -740 9291 -719Q9232 -698 9202 -665L9168 -707Q9228 -767 9275.5 -805.5Q9323 -844 9365.5 -866Q9408 -888 9449.5 -897.5Q9491 -907 9539 -907Q9668 -907 9726 -829Q9784 -751 9784 -604ZM10452 -907Q10565 -907 10643.5 -859Q10722 -811 10766.5 -719Q10811 -627 10820 -495H10175V-579L10700 -600L10616 -556Q10611 -638 10590 -694.5Q10569 -751 10531 -780.5Q10493 -810 10436 -810Q10370 -810 10320.5 -775.5Q10271 -741 10243.5 -669.5Q10216 -598 10216 -488Q10216 -373 10257.5 -293.5Q10299 -214 10376 -172Q10453 -130 10558 -130Q10602 -130 10642.5 -139.5Q10683 -149 10722 -167.5Q10761 -186 10798 -212L10821 -165Q10766 -105 10707.5 -63Q10649 -21 10586 0.5Q10523 22 10454 22Q10326 22 10229 -35.5Q10132 -93 10077.5 -195Q10023 -297 10023 -429Q10023 -563 10074.5 -671.5Q10126 -780 10222 -843.5Q10318 -907 10452 -907ZM11285 -712V-94L11425 -48V0H10942V-48L11088 -96V-681Q11070 -701 11036 -720.5Q11002 -740 10940 -765V-798L11215 -907H11243ZM11550 -48 11690 -94V-574Q11690 -627 11669.5 -663.5Q11649 -700 11606.5 -719Q11564 -738 11501 -738Q11429 -738 11366 -714.5Q11303 -691 11270 -657L11234 -695Q11298 -759 11348.5 -800Q11399 -841 11443.5 -864.5Q11488 -888 11533 -897.5Q11578 -907 11628 -907Q11761 -907 11824.5 -827.5Q11888 -748 11888 -582V-96L12035 -48V0H11550ZM12417 -262Q12417 -195 12458.5 -162Q12500 -129 12579 -129Q12616 -129 12660 -136.5Q12704 -144 12755 -159V-100Q12689 -55 12638 -28.5Q12587 -2 12545.5 8.5Q12504 19 12467 19Q12393 19 12337.5 -6.5Q12282 -32 12251 -84.5Q12220 -137 12220 -215V-731L12091 -813V-847Q12120 -863 12148.5 -881Q12177 -899 12205 -918.5Q12233 -938 12260.5 -958.5Q12288 -979 12314.5 -1000.5Q12341 -1022 12367 -1044H12417V-856ZM12338 -769 12339 -885H12726L12712 -769ZM13195 -907Q13261 -907 13314.5 -895.5Q13368 -884 13433 -856L13449 -614H13384L13276 -857L13362 -768Q13319 -795 13279 -808Q13239 -821 13197 -821Q13115 -821 13070.5 -790Q13026 -759 13026 -703Q13026 -655 13052 -626Q13078 -597 13126.5 -576Q13175 -555 13239 -533Q13287 -517 13330.5 -495Q13374 -473 13408 -441.5Q13442 -410 13461.5 -365.5Q13481 -321 13481 -258Q13481 -167 13435.5 -104.5Q13390 -42 13309 -10.5Q13228 21 13121 21Q13054 21 12994.5 11Q12935 1 12885 -19L12844 -272H12910L13048 -16L12919 -100Q12956 -84 12985.5 -76Q13015 -68 13042 -65Q13069 -62 13095 -62Q13197 -62 13253.5 -98.5Q13310 -135 13310 -207Q13310 -248 13290.5 -274.5Q13271 -301 13237 -320Q13203 -339 13160 -354.5Q13117 -370 13070 -387Q13008 -410 12962 -443Q12916 -476 12890.5 -526Q12865 -576 12865 -649Q12865 -732 12907.5 -789Q12950 -846 13025 -876.5Q13100 -907 13195 -907Z" }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("path", { fill: "var(--color-pd-purple)", fillOpacity: period && period !== "rest" ? 0 : void 0, "data-wordmark-period": "", "data-period-state": period, d: "M13794 -262Q13856 -262 13896 -222.5Q13936 -183 13936 -123Q13936 -64 13896 -24Q13856 16 13794 16Q13732 16 13692 -24Q13652 -64 13652 -123Q13652 -183 13692 -222.5Q13732 -262 13794 -262Z" }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("path", { fill: ink, fillOpacity: 0.55, d: "M14612 -907Q14706 -907 14762 -886.5Q14818 -866 14842 -835Q14866 -804 14866 -772Q14866 -740 14852 -715.5Q14838 -691 14813 -677Q14788 -663 14757 -663Q14730 -663 14705.5 -677.5Q14681 -692 14658 -713Q14635 -734 14612 -755Q14589 -776 14564.5 -790.5Q14540 -805 14513 -805Q14456 -805 14405.5 -773.5Q14355 -742 14324 -677Q14293 -612 14293 -510Q14293 -389 14332 -304Q14371 -219 14443 -175Q14515 -131 14615 -131Q14676 -131 14733.5 -151.5Q14791 -172 14848 -213L14871 -165Q14814 -101 14757 -59.5Q14700 -18 14640 2Q14580 22 14515 22Q14392 22 14298.5 -34.5Q14205 -91 14153 -191Q14101 -291 14101 -420Q14101 -522 14135 -610.5Q14169 -699 14234 -765.5Q14299 -832 14394.5 -869.5Q14490 -907 14612 -907ZM15453 -77Q15526 -77 15581 -112Q15636 -147 15667 -221Q15698 -295 15698 -413Q15698 -543 15668 -630.5Q15638 -718 15583 -762.5Q15528 -807 15449 -807Q15377 -807 15322 -772.5Q15267 -738 15236 -663.5Q15205 -589 15205 -471Q15205 -343 15234.5 -255Q15264 -167 15320 -122Q15376 -77 15453 -77ZM15446 22Q15309 22 15206.5 -35.5Q15104 -93 15048 -195.5Q14992 -298 14992 -433Q14992 -572 15051.5 -679Q15111 -786 15215.5 -846.5Q15320 -907 15457 -907Q15595 -907 15696.5 -849.5Q15798 -792 15854.5 -690Q15911 -588 15911 -452Q15911 -313 15851.5 -206Q15792 -99 15687.5 -38.5Q15583 22 15446 22ZM16379 -712V-94L16510 -48V0H16036V-48L16182 -96V-681Q16164 -701 16130 -720.5Q16096 -740 16034 -765V-798L16309 -907H16337ZM16943 -645V-94L17074 -48V0H16615V-48L16746 -94V-588Q16746 -640 16725.5 -673.5Q16705 -707 16666 -723.5Q16627 -740 16573 -740Q16510 -740 16451 -719Q16392 -698 16362 -666L16328 -708Q16388 -767 16435.5 -806Q16483 -845 16525 -866.5Q16567 -888 16609 -897.5Q16651 -907 16698 -907Q16785 -907 16839 -872.5Q16893 -838 16918 -779Q16943 -720 16943 -645ZM17507 -604V-96L17655 -48V0H17179V-48L17310 -94V-588Q17310 -641 17289 -674Q17268 -707 17229.5 -723.5Q17191 -740 17136 -740Q17073 -740 17014 -719Q16955 -698 16925 -665L16891 -707Q16951 -767 16998.5 -805.5Q17046 -844 17088.5 -866Q17131 -888 17172.5 -897.5Q17214 -907 17262 -907Q17391 -907 17449 -829Q17507 -751 17507 -604Z" })
    ] });
  }
  function AndamentoWordmark({ size = 15, color }) {
    return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
      "span",
      {
        style: {
          fontFamily: "var(--font-andamento), 'EB Garamond', ui-serif, Georgia, serif",
          fontWeight: 600,
          fontSize: size,
          lineHeight: 1,
          color: color ?? "var(--color-pd-ink)",
          letterSpacing: "-0.02em",
          textTransform: "none",
          whiteSpace: "nowrap",
          display: "inline-flex",
          alignItems: "baseline"
        },
        children: [
          "andamento",
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
            "span",
            {
              "aria-hidden": true,
              style: {
                display: "inline-block",
                width: "0.4em",
                height: "0.4em",
                borderRadius: "50%",
                background: "#7A00E6",
                marginLeft: "0.14em",
                transform: "translateY(-0.02em)"
              }
            }
          )
        ]
      }
    );
  }
  function AndamentoAttribution({ size = 15, light }) {
    return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { style: { display: "inline-flex", alignItems: "baseline", gap: 8, whiteSpace: "nowrap" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "rr-foot-attr", style: { letterSpacing: ".1em", color: light ? "#8F8B9E" : void 0 }, children: "From" }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(AndamentoWordmark, { size, color: light ? "#F2EFE8" : void 0 })
    ] });
  }
  function NavIcon({ d }) {
    return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("svg", { className: "rep-navicon", viewBox: "0 0 24 24", "aria-hidden": true, focusable: "false", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("path", { d }) });
  }
  var NAV = [
    { key: "overview", label: "Overview", path: "", icon: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(NavIcon, { d: "M3 11l9-7 9 7M5 10v10h14V10" }) },
    { key: "measure", label: "Measure", path: "/measure", icon: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(NavIcon, { d: "M4 20V10M10 20V4M16 20v-7M22 20H2" }) },
    { key: "decide", label: "Decide", path: "/decide", icon: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(NavIcon, { d: "M12 3v18M5 7h14M5 7l-3 6h6zM19 7l-3 6h6zM8 21h8" }), needs: "standard" },
    // The sequence IS the product — visibility, then guidance, then the
    // resources to fight back. Fight is on sale (founder ruling 2026-10-04); a
    // plan below it sees the tier badge here and FightSoon's explanation behind
    // the route, never a dead control.
    { key: "fight", label: "Fight", path: "/fight", icon: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(NavIcon, { d: "M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z" }), needs: "premium" }
  ];
  var REFERENCE_NAV = [
    { key: "method", label: "Calculations", path: "/method", icon: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(NavIcon, { d: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8v.01" }) },
    { key: "help", label: "Help", path: "/help", icon: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(NavIcon, { d: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 16.5v.01" }) }
  ];
  function BrandLockup({ basePath = "/radar", channel }) {
    const every = (0, import_react8.useRef)(null);
    const line = (0, import_react8.useRef)(null);
    const brand = (0, import_react8.useRef)(null);
    const clip = (0, import_react8.useId)();
    const [phase, setPhase] = (0, import_react8.useState)("rest");
    const [frame, setFrame] = (0, import_react8.useState)(null);
    const [dotSize, setDotSize] = (0, import_react8.useState)(0);
    (0, import_react8.useEffect)(() => {
      if (lockupPlayed() || prefersReducedMotion()) return;
      if (typeof IntersectionObserver === "undefined" || !every.current) return;
      setPhase("waiting");
      let raf = 0;
      const io = new IntersectionObserver(
        ([e]) => {
          if (!e.isIntersecting) return;
          io.disconnect();
          markLockupPlayed();
          const geo = measureLockup(every.current, line.current, brand.current);
          setDotSize(geo.size);
          setPhase("playing");
          let t0 = 0;
          const tick = (now) => {
            if (!t0) t0 = now;
            const f2 = lockupFrame((now - t0) / 1e3, geo, false);
            setFrame(f2);
            if (f2.done) setPhase("rest");
            else raf = requestAnimationFrame(tick);
          };
          raf = requestAnimationFrame(tick);
        }
      );
      io.observe(every.current);
      return () => {
        io.disconnect();
        cancelAnimationFrame(raf);
      };
    }, []);
    const progress = phase === "rest" ? 1 : frame?.progress ?? 0;
    const dot = phase === "playing" ? frame?.dot : null;
    return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(import_jsx_runtime10.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Link, { ref: brand, href: basePath, className: "rr-brand", "aria-label": "representments.com", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Wordmark, { height: 15, ink: "#101828", period: phase }) }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "rep-tagline", children: [
        "Chargeback defense for",
        " ",
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "rep-nobr", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { ref: every, className: "rep-every", children: [
            "every",
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("svg", { ref: line, viewBox: "0 0 1000 80", preserveAspectRatio: "none", "aria-hidden": true, focusable: "false", "data-underline-progress": progress, children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("defs", { children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("clipPath", { id: clip, children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("rect", { x: -20, y: -40, width: 20 + progress * 1020, height: 160 }) }) }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("path", { fill: "#7A00E6", d: dryBrushPath(1), clipPath: `url(#${clip})` })
            ] }),
            dot ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              "span",
              {
                className: "rep-dot",
                "data-lockup-dot": "",
                "aria-hidden": "true",
                style: {
                  left: dot.x - dotSize / 2,
                  top: dot.y - dotSize / 2,
                  width: dotSize,
                  height: dotSize,
                  transform: `scale(${dot.sx}, ${dot.sy})`
                }
              }
            ) : null
          ] }),
          " ",
          "business."
        ] })
      ] }),
      channel ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(CoBrand, { platform: channel }) : null
    ] });
  }
  var PLAYED_KEY = "rep-lockup-played";
  var playedThisLoad = false;
  function lockupPlayed() {
    if (playedThisLoad) return true;
    try {
      return window.sessionStorage.getItem(PLAYED_KEY) === "1";
    } catch {
      return false;
    }
  }
  function markLockupPlayed() {
    playedThisLoad = true;
    try {
      window.sessionStorage.setItem(PLAYED_KEY, "1");
    } catch {
    }
  }
  function prefersReducedMotion() {
    try {
      return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      return false;
    }
  }
  function measureLockup(every, line, brand) {
    const o = every.getBoundingClientRect();
    const u = line.getBoundingClientRect();
    const p = brand.querySelector("[data-wordmark-period]")?.getBoundingClientRect();
    const ratio = every.offsetWidth > 0 && o.width > 0 ? o.width / every.offsetWidth : 1;
    const k = Math.abs(ratio - 1) < 0.05 ? 1 : ratio;
    const size = (p?.width || 3 * k) / k;
    const along = (f2) => {
      const [x, y] = dryBrushAt(f2);
      return { x: (u.left - o.left + x / 1e3 * u.width) / k, y: (u.top - o.top + y / 80 * u.height) / k };
    };
    return {
      start: along(0),
      end: along(1),
      period: p ? { x: (p.left - o.left + p.width / 2) / k, y: (p.top - o.top + p.height / 2) / k } : along(1),
      size,
      along
    };
  }
  var TIER_RANK = { free: 0, standard: 1, premium: 2 };
  function tierAllows(tier, needs) {
    return TIER_RANK[tier] >= TIER_RANK[needs];
  }
  function LockedScreen({ needs, what, upgradeUrl }) {
    const tier = RR_TIERS[needs];
    return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("section", { className: "rr-panel p-8", "data-testid": "locked-screen", children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "rr-label", style: { color: PURPLE2 }, children: tier.label }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("h2", { className: "rr-display text-[clamp(20px,2.1vw,26px)] leading-tight mt-2", children: what }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("p", { className: "mt-3 rr-body text-[14px] leading-relaxed text-[var(--color-pd-soft)] max-w-[54ch]", children: [
        tier.job,
        " This screen is part of ",
        tier.label,
        ", so there is nothing here on your current plan."
      ] }),
      upgradeUrl ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("a", { href: upgradeUrl, target: "_top", className: "rr-btn rr-btn-purple mt-6", children: "See plans" }) : null
    ] });
  }
  function SideUpsell({ tier, upgradeUrl, bankIdentityAvailable = true }) {
    void bankIdentityAvailable;
    if (tier === "standard") {
      const fight = RR_TIERS.premium;
      return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "rr-sidecard", children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("h4", { children: [
          fight.label,
          " writes the response"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { children: "Fight drafts a response for each chargeback you choose to fight, from the chargeback type and your own order records, with no limit on how many." }),
        upgradeUrl ? /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("a", { href: upgradeUrl, target: "_top", className: "rr-btn rr-btn-purple rr-btn-block", children: [
          "Upgrade to ",
          fight.label
        ] }) : null
      ] });
    }
    if (tier !== "free") return null;
    const next = RR_TIERS.standard;
    return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "rr-sidecard", children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("h4", { children: [
        next.label,
        " decides every chargeback"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { children: "Your odds on every chargeback, a recommendation with the reasoning, and the evidence that chargeback type turns on. Win a chargeback and you keep every dollar of it." }),
      upgradeUrl ? /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("a", { href: upgradeUrl, target: "_top", className: "rr-btn rr-btn-purple rr-btn-block", children: [
        "Upgrade to ",
        next.label
      ] }) : null
    ] });
  }
  function Sidebar({ active, tier, upgradeUrl, basePath = "/radar", sideUpsell = true, bankIdentityAvailable = true, channel, connected = false, connectionLabel }) {
    const fromContext = useChannel();
    const ch = channel ?? fromContext;
    const connection = connectionLabel ?? (connected && ch ? "Connected" : null);
    return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("aside", { className: "rr-side", children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "rep-lockup", children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(BrandLockup, { basePath, channel: ch }),
        connection ? /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "rep-connection", "data-testid": "connection-label", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "rep-livedot", "aria-hidden": true }),
          connection
        ] }) : null
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("nav", { className: "rep-nav", "aria-label": "Screens", children: NAV.map((n) => {
        const locked = n.needs != null && TIER_RANK[tier] < TIER_RANK[n.needs];
        const tierLabel = n.needs ? RR_TIERS[n.needs].label : null;
        const on = active === n.key;
        const cls = `rr-navi${on ? " active" : ""}`;
        const inner = /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(import_jsx_runtime10.Fragment, { children: [
          n.icon,
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "rep-navlabel", children: n.label }),
          locked && tierLabel ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "rr-tier", children: tierLabel }) : null
        ] });
        return n.path != null ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Link, { href: `${basePath}${n.path}`, className: cls, "aria-current": on ? "page" : void 0, children: inner }, n.key) : /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: cls, "aria-disabled": true, children: inner }, n.key);
      }) }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("nav", { className: "rep-nav rep-nav--ref", "aria-label": "Reference", children: REFERENCE_NAV.map((n) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(Link, { href: `${basePath}${n.path}`, className: "rr-navi rr-navi--ref", children: [
        n.icon,
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "rep-navlabel", children: n.label })
      ] }, n.key)) }),
      sideUpsell ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(SideUpsell, { tier, upgradeUrl, bankIdentityAvailable }) : null
    ] });
  }
  var INTEL = {
    overview: { name: "representments.com Intelligence", hue: "var(--color-pd-purple)" },
    ledger: { name: "Decide Intelligence", hue: HUE.dispute },
    measure: { name: "Measure Intelligence", hue: HUE.ratio },
    decide: { name: "Decide Intelligence", hue: HUE.dispute },
    fight: { name: "Fight Intelligence", hue: HUE.outcome }
  };
  function ShellHead({ pillar, title, subtitle, actions, reference, updated, monthScope, onRefresh, modeLabel: modeLabel2, zoneKnown = false }) {
    const fightHeadOn = modeLabel2 !== void 0;
    const marloSection = fightHeadOn ? "fight-head" : "page-head";
    const marloItems = () => fightHeadOn ? fightHead({ mode: modeLabel2 ?? null }) : pageHead({ usd: true, zone: zoneKnown }, { period: actions ? pillar === "decide" ? "counts" : "range" : null, freshness: updated || null });
    return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("header", { className: "rr-head", "data-pillar": pillar, children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "rep-headrow", children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("h1", { className: "rr-hello", children: title }),
        reference ? monthScope ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "rep-headmeta", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "rep-period", children: monthScope }) }) : null : /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "rep-headmeta", children: [
          actions ?? (monthScope ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "rep-period", children: monthScope }) : null),
          modeLabel2 !== void 0 ? modeLabel2 ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "rep-updated", children: modeLabel2 }) : null : /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "rep-updated", children: updated ? `Updated ${updated}` : "Live" }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(ExplainButton, { section: marloSection, title: fightHeadOn ? "this chargeback's mode" : "the period and when it was updated" }),
          onRefresh ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("button", { type: "button", className: "rep-refresh", onClick: onRefresh, children: "Refresh" }) : null
        ] })
      ] }),
      reference ? null : /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(ExplainSlot, { section: marloSection, items: marloItems }),
      subtitle ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { className: "rr-subtle", children: subtitle }) : null
    ] });
  }
  function ShellFoot() {
    return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("footer", { className: "rr-foot", children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "rr-foot-brand", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Wordmark, { height: 15 }) }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "rr-foot-note", children: "Calculated from your own orders. Your payment provider assesses your account separately." }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "rr-foot-rule" }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(AndamentoAttribution, {})
    ] });
  }
  function useTopNav(channel) {
    const fromContext = useChannel();
    const hostNav = useHostNav();
    return hostNav && (channel ?? fromContext) === "shopify";
  }
  function TopBand({ channel, basePath = "/radar" }) {
    return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "rep-topband", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "rep-lockup", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(BrandLockup, { basePath, channel }) }) });
  }
  function AppShell({ active, tier = "premium", upgradeUrl, title, subtitle, headline, actions, rail, children, basePath = "/radar", band, syncedAt, timeZone, monthScope, reference, onRefresh, sideUpsell, bankIdentityAvailable, channel, connected, connectionLabel, modeLabel: modeLabel2 }) {
    const updated = freshnessLabel(syncedAt, /* @__PURE__ */ new Date(), timeZone);
    const topNav = useTopNav(channel);
    return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(import_jsx_runtime10.Fragment, { children: [
      topNav ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(TopBand, { channel: "shopify", basePath }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: `rr-shell${rail ? " rr-shell--rail" : ""}${topNav ? " rr-shell--topnav" : ""}`, children: [
        topNav ? null : /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Sidebar, { active, tier, upgradeUrl, basePath, sideUpsell, bankIdentityAvailable, channel, connected, connectionLabel }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(ShellHead, { pillar: active, title, subtitle, headline, actions, reference, updated, monthScope, onRefresh, modeLabel: modeLabel2, zoneKnown: normalizeTimeZone(timeZone) !== void 0 }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("main", { className: "rr-main", children: [
          band,
          children
        ] }),
        rail,
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(ShellFoot, {})
      ] })
    ] });
  }

  // src/app/radar/_components/RateMovement.tsx
  init_define_process_env();

  // src/lib/ratio-radar/payments-core/ratio-movement.ts
  init_define_process_env();
  var MOVEMENT_WINDOW = 6;
  var MOVEMENT_MIN_MONTHS = 3;
  function previousMonth(month) {
    const [y, m] = month.split("-").map(Number);
    return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
  }
  function ratioMovement(history, currentMonth, pointBps, window2 = MOVEMENT_WINDOW) {
    const before = history.filter((p) => p.month < currentMonth);
    const recent = before.slice(-window2);
    const last = before.find((p) => p.month === previousMonth(currentMonth));
    const lastMonthBps = last?.pointBps ?? null;
    const versusLastMonth = lastMonthBps === null ? "unknown" : pointBps > lastMonthBps ? "above" : pointBps < lastMonthBps ? "below" : "level";
    if (recent.length < MOVEMENT_MIN_MONTHS) {
      return {
        versusLastMonth,
        lastMonthBps,
        extreme: null,
        lowBps: null,
        highBps: null,
        months: recent.length
      };
    }
    const values = recent.map((p) => p.pointBps);
    const lowBps = Math.min(...values);
    const highBps = Math.max(...values);
    return {
      versusLastMonth,
      lastMonthBps,
      extreme: pointBps > highBps ? "above" : pointBps < lowBps ? "below" : null,
      lowBps,
      highBps,
      months: recent.length
    };
  }

  // src/app/radar/_components/RateMovement.tsx
  function rateMovement(bundle) {
    const rate = bundle.brands.blended;
    if (!rate || rate.thin) return null;
    const m = ratioMovement(bundle.rateHistory, bundle.month, rate.pointBps);
    const record = m.extreme === "above" ? `the highest in ${m.months} months` : m.extreme === "below" ? `the lowest in ${m.months} months` : null;
    if (m.versusLastMonth === "unknown") {
      return record ? { hue: m.extreme === "above" ? HUE.amber : HUE.outcome, words: `${cap(record)}.` } : null;
    }
    const lead = m.versusLastMonth === "above" ? "Higher than last month" : m.versusLastMonth === "below" ? "Lower than last month" : "Unchanged from last month";
    const hue = m.versusLastMonth === "above" ? HUE.amber : m.versusLastMonth === "below" ? HUE.outcome : HUE.ratio;
    return { hue, words: record ? `${lead}, and ${record}.` : `${lead}.` };
  }

  // src/app/radar/_components/BrandRates.tsx
  init_define_process_env();
  var import_jsx_runtime11 = __toESM(require_jsx_runtime());
  var BRAND_NAMES = {
    visa: "Visa",
    mastercard: "Mastercard",
    amex: "American Express",
    discover: "Discover"
  };

  // src/app/radar/_components/dispute-facts.ts
  init_define_process_env();
  var NETWORK_CODE = /^(?:\d{2}\.\d(?:\.\d)?|\d{4}|[A-Z]{1,2}\d{0,2})$/;
  function networkReason(p) {
    const brand = p.network ? BRAND_NAMES[p.network] : null;
    const code = p.reasonCode?.trim() || null;
    if (!brand && !code) return null;
    const isCode = code != null && NETWORK_CODE.test(code);
    const label = code && hasReasonLabel(code) ? reasonLabel(code) : null;
    const head = [brand, isCode ? code : null].filter(Boolean).join(" ");
    const words = label ?? (isCode ? null : code);
    return [head || null, words].filter(Boolean).join(" \xB7 ");
  }
  function stageLabel(p) {
    if (p.stage === "inquiry") return "Inquiry";
    if (p.stage === "open") return "Chargeback";
    return null;
  }
  function isoDate(iso2) {
    if (!iso2) return null;
    const t = new Date(iso2);
    if (Number.isNaN(t.getTime())) return null;
    return t.toISOString().slice(0, 10);
  }

  // src/app/radar/_components/RadarDashboard.tsx
  var import_jsx_runtime12 = __toESM(require_jsx_runtime());
  var OPEN_ROWS = 8;
  function RadarDashboard({ bundle, upgradeUrl, fixtureNote, evidenceFetcher, basePath = "/radar", onRefresh, channel, connectionLabel, onExplain }) {
    void evidenceFetcher;
    const { brands, playbook, ledger, outcome, partialMonth } = bundle;
    const rate = brands.blended;
    const monthScope = formatMonthScope(bundle.month, partialMonth);
    const monthLabel = formatMonthScope(bundle.month, false);
    const isFree = bundle.tier === "free";
    const isDecide = bundle.tier === "standard";
    const mainColumnSellsNextTier = isFree || isDecide;
    const thin = rate == null || rate.thin;
    const settledRead = brands.settled;
    const disputesRead = brands.disputes;
    const thinDetail = `Read from your store so far: ${settledRead.toLocaleString()} settled ${settledRead === 1 ? "transaction" : "transactions"}, ${disputesRead} ${disputesRead === 1 ? "chargeback" : "chargebacks"}. The rate computes once more volume settles.`;
    const peak = thin || !rate ? null : recentRatioPeak(bundle.rateHistory, bundle.month, rate.pointBps);
    const peakLabel = peak ? formatMonthScope(peak.month, false) : "";
    const peakNote = peak ? ` This reads ${monthLabel} on its own, and ${peakLabel} came in at ${pct2(peak.pointBps)}.` : "";
    const movement = thin ? null : rateMovement(bundle);
    const ratioLabel = thin || !rate ? "Not enough data" : pct2(rate.pointBps);
    const worstBrand = brands.brands.filter((b) => b.pointBps != null).sort((a, b) => b.pointBps - a.pointBps)[0];
    const namesWorst = !thin && worstBrand != null && worstBrand.disputes > 0;
    const brandNote = namesWorst ? ` ${BRAND_NAMES[worstBrand.network]} sits highest at ${pct2(worstBrand.pointBps)}.` : "";
    const winRateLabel = ratePct(outcome?.overall.winRate ?? null, outcome?.overall.total ?? 0);
    const fightCount = playbook?.fight.length ?? 0;
    const rows = playbook ? [
      ...playbook.fight.map((p) => ({ p, verdict: "Fight" })),
      ...playbook.refundDeflect.map((p) => ({ p, verdict: "Refund" })),
      ...playbook.accept.map((p) => ({ p, verdict: "Accept" }))
    ].sort((a, b) => b.p.amountCents - a.p.amountCents) : [];
    const shown = rows.slice(0, OPEN_ROWS);
    const cols = {
      reason: shown.some(({ p }) => networkReason(p) != null),
      issuer: shown.some(({ p }) => !!p.issuerName),
      stage: shown.some(({ p }) => stageLabel(p) != null),
      due: shown.some(({ p }) => isoDate(p.evidenceDueBy) != null)
    };
    const worthFightingCents = (playbook?.fight ?? []).reduce((n, p) => n + p.amountCents, 0);
    const reasons = (outcome?.byReason ?? []).filter((r) => r.stat.total >= MIN_RATE_SAMPLE && r.stat.winRate != null).slice(0, 5);
    const banks2 = bundle.bankIdentityAvailable ? (outcome?.byIssuer ?? []).filter((w) => w.issuer && w.stat.winRate != null && w.stat.total >= MIN_RATE_SAMPLE).sort((a, b) => (a.stat.winRate ?? 1) - (b.stat.winRate ?? 1)).slice(0, 6) : [];
    return /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)(
      AppShell,
      {
        bankIdentityAvailable: bundle.bankIdentityAvailable,
        active: "overview",
        tier: bundle.tier,
        upgradeUrl,
        title: "Overview",
        basePath,
        onRefresh,
        sideUpsell: !mainColumnSellsNextTier,
        actions: /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(StageAPeriod, { bundle, channel: channel ?? "shopify", note: fixtureNote }),
        syncedAt: bundle.syncedAt,
        timeZone: bundle.timeZone,
        monthScope: fixtureNote ? `${monthScope} \xB7 ${fixtureNote}` : monthScope,
        channel,
        connected: true,
        connectionLabel,
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(OverviewStageA, { bundle, channel: channel ?? "shopify", basePath, onExplain }),
          isFree ? /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("section", { className: "rr-panel mt-6 p-8 md:p-10", "data-testid": "decide-upsell", children: /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "max-w-[56ch]", children: [
            /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { className: "rr-label", children: "Decide" }),
            /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("h2", { className: "rr-display text-[clamp(21px,2.2vw,28px)] leading-tight mt-2", children: "Decide tells you what to do with every chargeback." }),
            /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("p", { className: "mt-3 rr-body text-[18px] leading-relaxed text-[var(--color-pd-soft)]", children: "When a chargeback arrives, Decide gives you a recommendation and the reasoning for it: fight or drop, a warning when the chance of winning is low, your odds of winning, and the evidence that chargeback type turns on. Win a chargeback and you keep every dollar of it." }),
            upgradeUrl ? /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("a", { href: upgradeUrl, target: "_top", className: "rr-btn rr-btn-purple mt-6", "data-cta": "secondary", children: "See plans" }) : null
          ] }) }) : null,
          isDecide ? /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(FightTeaser, { upgradeUrl }) : null
        ]
      }
    );
  }
  function FightTeaser({ upgradeUrl }) {
    return /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("section", { className: "rr-panel mt-6 p-8 md:p-12", "data-testid": "fight-teaser", children: /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "max-w-[56ch]", children: [
      /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { className: "rr-label", style: { color: PURPLE2 }, children: RR_TIERS.premium.label }),
      /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("h2", { className: "rr-display text-[clamp(21px,2.2vw,28px)] leading-tight mt-2", children: "Your response, written for you." }),
      /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("p", { className: "mt-3 rr-body text-[18px] leading-relaxed text-[var(--color-pd-soft)]", children: "Fight drafts the response for each chargeback you choose to fight, built from the chargeback type and from what your own order records show. You read every response first." }),
      upgradeUrl ? /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("a", { href: upgradeUrl, target: "_top", className: "rr-btn rr-btn-purple mt-6", "data-cta": "secondary", children: "See plans" }) : null
    ] }) });
  }

  // src/app/radar/_components/PillarViews.tsx
  init_define_process_env();
  var import_react12 = __toESM(require_react());

  // src/app/radar/_components/milestones.tsx
  init_define_process_env();
  var import_react9 = __toESM(require_react());
  var Ctx = (0, import_react9.createContext)(() => void 0);
  var MilestoneProvider = Ctx.Provider;
  var useMilestone = () => (0, import_react9.useContext)(Ctx);
  function onceNoter(post) {
    const sent = /* @__PURE__ */ new Set();
    return (name) => {
      if (sent.has(name)) return;
      sent.add(name);
      try {
        void post(name).catch(() => void 0);
      } catch {
      }
    };
  }
  function NoteMilestoneOnMount({ name }) {
    const note = useMilestone();
    (0, import_react9.useEffect)(() => note(name), [note, name]);
    return null;
  }

  // src/app/radar/_components/MeasureView.tsx
  init_define_process_env();
  var import_react10 = __toESM(require_react());

  // src/app/radar/_components/open-rows.ts
  init_define_process_env();
  function openRows(bundle) {
    if (bundle.openDisputes) {
      return bundle.openDisputes.map((d) => ({
        id: d.id,
        network: d.network,
        reasonCode: d.reasonCode,
        amountCents: d.amountCents,
        stage: d.status === "inquiry" ? "inquiry" : "open",
        dueBy: d.evidenceDueBy ?? null,
        openedAt: d.openedAt ?? null
      }));
    }
    const p = bundle.playbook;
    if (!p) return [];
    return [...p.fight, ...p.refundDeflect, ...p.accept, ...p.covered].map((x) => ({
      id: x.disputeId,
      network: x.network ?? null,
      reasonCode: x.reasonCode ?? null,
      amountCents: x.amountCents,
      stage: x.stage === "inquiry" ? "inquiry" : "open",
      dueBy: x.evidenceDueBy ?? null,
      openedAt: x.openedAt ?? null
    }));
  }

  // src/app/radar/_components/MeasureView.tsx
  var import_jsx_runtime13 = __toESM(require_jsx_runtime());
  var OPEN_ROWS2 = 8;
  function bySoonest(a, b) {
    if (a.dueBy && b.dueBy && a.dueBy !== b.dueBy) return a.dueBy < b.dueBy ? -1 : 1;
    if (a.dueBy && !b.dueBy) return -1;
    if (!a.dueBy && b.dueBy) return 1;
    return b.amountCents - a.amountCents;
  }
  var SHOPIFY_PLAN_NAMES = { basic: "Basic", grow: "Grow", advanced: "Advanced", plus: "Plus" };
  var ATV_NAMES = { under_100: "under $100", "100_to_500": "$100 to $500", over_500: "over $500" };
  function UpgradeTile({ tier, channel, band, upgradeUrl }) {
    if (tier === "premium") return null;
    const key = band ? channel === "shopify" ? { channel, band } : { channel, band } : rrDefaultPriceKey(channel);
    const price = (t) => `${band ? "" : "from "}${formatUsd(rrMonthlyPriceUsd(t, key))} a month`;
    const plans2 = tier === "free" ? ["standard", "premium"] : ["premium"];
    const priced = Boolean(band) || channel !== "shopify";
    const basis = band ? channel === "shopify" ? `Your price on Shopify's ${SHOPIFY_PLAN_NAMES[band]} plan.` : `Your price for an average order of ${ATV_NAMES[band]}.` : channel === "shopify" ? "The price rises with your Shopify plan." : "The price rises with your average order.";
    return /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("aside", { className: "rep-uptile", "data-testid": "upgrade-tile", children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { className: "rep-uptile-k", children: tier === "free" ? `${RR_TIERS.standard.label} and ${RR_TIERS.premium.label}` : RR_TIERS.premium.label }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("h2", { className: "rep-uptile-h", children: tier === "free" ? "Know which to fight, and send a response to each." : "Send a response to every chargeback." }),
      channel === "woo" ? /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(ExplainButton, { section: "upgrade-tile", title: "your price" }) : null,
      priced ? /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("dl", { className: "rep-uptile-prices", children: plans2.map((t) => /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("dt", { children: RR_TIERS[t].label }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("dd", { children: price(t) })
      ] }, t)) }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("p", { className: "rep-uptile-note", children: [
        tier === "free" ? `${RR_TIERS.premium.label} includes ${RR_TIERS.standard.label}. ` : "",
        basis
      ] }),
      channel === "woo" ? /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(ExplainSlot, { section: "upgrade-tile", items: () => upgradeTile({
        plan: tier === "free" ? "free" : "standard",
        band: band ? ATV_NAMES[band] : null,
        decide: formatUsd(rrMonthlyPriceUsd("standard", key)),
        fight: formatUsd(rrMonthlyPriceUsd("premium", key))
      }) }) : null,
      upgradeUrl ? /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("a", { href: upgradeUrl, target: "_top", className: "rr-btn rr-btn-purple rep-cta", "data-cta": "secondary", children: "See plans" }) : null
    ] });
  }
  function MeasureView({ bundle, basePath, upgradeUrl, onRefresh, channel, priceBand, onExplain }) {
    const [all, setAll] = (0, import_react10.useState)(false);
    const fromEntry = useChannel();
    const ch = channel ?? fromEntry ?? "shopify";
    const rows = openRows(bundle).sort(bySoonest);
    const shown = all ? rows : rows.slice(0, OPEN_ROWS2);
    const chargebackRows = rows.filter((r) => r.stage !== "inquiry");
    const chargedBack = chargebackRows.reduce((sum2, r) => sum2 + r.amountCents, 0);
    const chargebacks = chargebackRows.length;
    const inquiries = rows.length - chargebacks;
    const now = bundle.asOf ? new Date(bundle.asOf) : /* @__PURE__ */ new Date();
    const rate = bundle.brands.blended;
    const thin = rate == null || rate.thin;
    return /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(
      AppShell,
      {
        channel,
        connected: true,
        bankIdentityAvailable: bundle.bankIdentityAvailable,
        active: "measure",
        tier: bundle.tier,
        basePath,
        syncedAt: bundle.syncedAt,
        timeZone: bundle.timeZone,
        monthScope: formatMonthScope(bundle.month, bundle.partialMonth),
        title: "Measure",
        actions: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(StageAPeriod, { bundle, channel: ch }),
        onRefresh,
        sideUpsell: false,
        upgradeUrl,
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(MeasureStageA, { bundle, channel: ch, basePath: basePath ?? "/radar", onExplain }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "rep-overgrid", children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "rep-overmain" }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(UpgradeTile, { tier: bundle.tier, channel: ch, band: priceBand, upgradeUrl })
          ] })
        ]
      }
    );
  }

  // src/app/radar/_components/case-param.ts
  init_define_process_env();
  var import_react11 = __toESM(require_react());
  function readCaseParam(loc) {
    const fromSearch = new URLSearchParams(loc.search).get("case");
    if (fromSearch) return fromSearch;
    const q = loc.hash.indexOf("?");
    return q === -1 ? null : new URLSearchParams(loc.hash.slice(q + 1)).get("case");
  }
  function useCaseParam() {
    const [value, setValue] = (0, import_react11.useState)(() => typeof window === "undefined" ? null : readCaseParam(window.location));
    (0, import_react11.useEffect)(() => {
      const on = () => setValue(readCaseParam(window.location));
      window.addEventListener("hashchange", on);
      window.addEventListener("popstate", on);
      return () => {
        window.removeEventListener("hashchange", on);
        window.removeEventListener("popstate", on);
      };
    }, []);
    return value;
  }

  // src/app/radar/_components/PillarViews.tsx
  var import_jsx_runtime14 = __toESM(require_jsx_runtime());
  function RatioView(props) {
    return /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(MeasureView, { ...props });
  }
  function DisputeView({ bundle, evidenceFetcher, basePath = "/radar", upgradeUrl, onRefresh, channel, onExplain }) {
    const { playbook } = bundle;
    const channelFromEntry = useChannel();
    const topNav = useTopNav(channel);
    const caseParam = useCaseParam();
    if (!tierAllows(bundle.tier, "standard")) {
      return /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(
        AppShell,
        {
          channel,
          connected: true,
          bankIdentityAvailable: bundle.bankIdentityAvailable,
          active: "decide",
          tier: bundle.tier,
          basePath,
          upgradeUrl,
          syncedAt: bundle.syncedAt,
          timeZone: bundle.timeZone,
          monthScope: formatMonthScope(bundle.month, bundle.partialMonth),
          title: "Decide",
          subtitle: "A recommendation on every open chargeback.",
          onRefresh,
          children: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(LockedScreen, { needs: "standard", what: "Every chargeback gets a recommendation: fight or let go, with a warning when the chance of winning is low.", upgradeUrl })
        }
      );
    }
    const monthScope = formatMonthScope(bundle.month, bundle.partialMonth);
    const now = bundle.asOf ? new Date(bundle.asOf) : /* @__PURE__ */ new Date();
    const [selectedId, setSelectedId] = (0, import_react12.useState)(null);
    const [query, setQuery] = (0, import_react12.useState)("");
    const channelInUse = channel ?? channelFromEntry;
    const rows = (playbook ? [
      ...playbook.fight.map((p) => ({ p, verdict: "Fight" })),
      ...playbook.refundDeflect.map((p) => ({ p, verdict: "Refund" })),
      ...playbook.accept.map((p) => ({ p, verdict: "Accept" })),
      // Shopify Protect covers these; nothing to respond to (see explain.ts "covered").
      ...playbook.covered.map((p) => ({ p, verdict: "Covered" }))
    ] : []).sort((a, b) => b.p.amountCents - a.p.amountCents);
    if (rows.length === 0) {
      return /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)(AppShell, { channel, connected: true, bankIdentityAvailable: bundle.bankIdentityAvailable, active: "decide", tier: bundle.tier, basePath, syncedAt: bundle.syncedAt, timeZone: bundle.timeZone, monthScope, title: "Decide", subtitle: "What to do with each chargeback, and what it is worth.", onRefresh, children: [
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("section", { className: "rr-panel p-8", children: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(
          Empty,
          {
            center: true,
            glyph: I.scale,
            title: "No open chargebacks",
            note: "When a chargeback comes in, it shows up here with our advice, the money at stake, and the evidence you need."
          }
        ) }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(FraudPanels, { bundle })
      ] });
    }
    void query;
    void setQuery;
    void selectedId;
    void setSelectedId;
    void now;
    void evidenceFetcher;
    void channelInUse;
    void topNav;
    const initialCase = caseParam;
    return /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)(
      AppShell,
      {
        channel,
        connected: true,
        bankIdentityAvailable: bundle.bankIdentityAvailable,
        active: "decide",
        tier: bundle.tier,
        basePath,
        syncedAt: bundle.syncedAt,
        timeZone: bundle.timeZone,
        monthScope,
        title: "Decide",
        onRefresh,
        upgradeUrl,
        actions: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(DecidePeriod, { bundle, channel: channelInUse ?? "shopify" }),
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(NoteMilestoneOnMount, { name: "recommendation_viewed" }),
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(DecideStageA, { bundle, channel: channelInUse ?? "shopify", basePath, initialCase, onExplain })
        ]
      }
    );
  }
  function DoubleDipPanel({ detections }) {
    if (!detections?.length) return null;
    const atRiskCents = detections.reduce((n, d) => n + d.dispute.amountCents, 0);
    const shown = detections.slice(0, 4);
    return /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("section", { className: "rr-panel mt-6", "data-testid": "double-dip-panel", children: [
      /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "rr-cardh", children: [
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Explain, { k: "doubleDip", as: "div", children: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("h3", { children: "Double-dip detection" }) }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("span", { className: "rr-num text-[18px]", style: { color: HUE.fraud }, children: detections.length })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("p", { className: "rr-body text-[12.5px] text-[var(--color-pd-faint)] -mt-3 mb-1", children: [
        "The customer has an open return and a chargeback on the same order, so you could end up paying them twice.",
        " ",
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("b", { style: { color: "var(--color-pd-ink)", fontWeight: 600 }, children: [
          formatUsd(Math.round(atRiskCents / 100)),
          " is at risk across ",
          detections.length === 1 ? "this order" : `these ${detections.length} orders`,
          "."
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("ul", { className: "mt-4 space-y-4", children: shown.map((det) => /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("li", { className: "border-t border-[var(--color-pd-rule)] pt-3.5 first:border-t-0 first:pt-0", children: /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "flex flex-wrap items-center gap-2", children: [
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("span", { className: "rr-num text-[13px] text-[var(--color-pd-ink)]", children: [
          "Order ",
          caseRef("OR", det.orderId)
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("span", { className: "rr-tag rr-tag--fraud", children: [
          "Chargeback ",
          caseRef("CB", det.dispute.id),
          " \xB7 ",
          formatUsd(Math.round(det.dispute.amountCents / 100))
        ] }),
        det.returns.map((r) => /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("span", { className: "rr-tag rr-tag--warn", children: [
          "Return ",
          caseRef("RT", r.returnId),
          " \xB7 ",
          r.status.toLowerCase().replace(/_/g, " ")
        ] }, r.returnId))
      ] }) }, det.orderId)) }),
      shown.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("p", { className: "rr-body mt-4 text-[12.5px] leading-relaxed text-[var(--color-pd-soft)] max-w-2xl", children: shown[0].recommendation }) : null,
      detections.length > shown.length ? /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("p", { className: "rr-body mt-4 text-[12px] text-[var(--color-pd-faint)]", children: [
        "Showing ",
        shown.length,
        " of ",
        detections.length,
        ". The total above covers all of them."
      ] }) : null
    ] });
  }
  function CardTestingPanel({ detections, ipIdentityAvailable = true }) {
    if (!detections?.length) return null;
    return /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("section", { className: "rr-panel mt-6", "data-testid": "card-testing-panel", children: [
      /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "rr-cardh", children: [
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("h3", { children: "Card-testing alerts" }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("span", { className: "rr-num text-[18px]", style: { color: HUE.fraud }, children: detections.length })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("p", { className: "rr-body text-[12.5px] text-[var(--color-pd-faint)] -mt-3 mb-1", children: ipIdentityAvailable ? "A run of orders from the same customer, or the same IP address, within a day, which is how stolen cards get tested." : "A run of orders from the same customer within a day, which is how stolen cards get tested." }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("ul", { className: "mt-4 space-y-4", children: detections.slice(0, 4).map((det) => /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("li", { className: "border-t border-[var(--color-pd-rule)] pt-3.5 first:border-t-0 first:pt-0", children: [
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "flex flex-wrap items-center gap-2", children: [
          /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("span", { className: "rr-status", style: { color: HUE.fraud, background: `color-mix(in srgb, ${HUE.fraud} 12%, #fff)` }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("span", { className: "rr-dot", style: { background: HUE.fraud } }),
            "Recommended hold"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("span", { className: "rr-num text-[13px] text-[var(--color-pd-ink)]", children: [
            det.orderIds.length,
            " orders \xB7 ",
            formatUsd(Math.round(det.totalAmountCents / 100))
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("ul", { className: "mt-2 space-y-1", children: det.factors.map((factor) => /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("li", { className: "rr-body text-[12.5px] text-[var(--color-pd-soft)] flex gap-2", children: [
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("span", { "aria-hidden": true, style: { color: HUE.fraud }, children: "\u2022" }),
          factor
        ] }, factor)) })
      ] }, det.key)) }),
      detections.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("p", { className: "rr-body mt-4 text-[12.5px] leading-relaxed text-[var(--color-pd-soft)] max-w-2xl", children: detections[0].recommendation }) : null,
      detections.length > 4 ? /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("p", { className: "rr-body mt-4 text-[12px] text-[var(--color-pd-faint)]", children: [
        "Showing 4 of ",
        detections.length,
        " bursts found."
      ] }) : null
    ] });
  }
  function GatewayExposurePanel({ exposure }) {
    if (!exposure || exposure.length === 0) return null;
    return /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("section", { className: "rr-panel mt-6", "data-testid": "gateway-exposure-panel", children: [
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Explain, { k: "gatewayExposure", as: "div", children: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("h3", { className: "rr-display text-[22px]", children: "Other gateways in the orders we sampled" }) }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("p", { className: "rr-body text-[12.5px] text-[var(--color-pd-faint)] mt-1 max-w-2xl", children: "We read a batch of your most recent orders to look for fraud, and these are the ones that took payment somewhere other than your card processor. The counts below describe that sample, not your volume for the period. These orders do not count toward the chargeback rates above. Their chargebacks are handled by that gateway, and their sales are not among the settled counts we divide by." }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("div", { className: "overflow-x-auto mt-4", children: /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("table", { className: "rr-table", children: [
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("tr", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("th", { children: "Gateway" }),
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("th", { children: "Orders" }),
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("th", { children: "Value" }),
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("th", { children: "Chargebacks" })
        ] }) }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("tbody", { children: exposure.map((g) => /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("tr", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("span", { className: "rr-body text-[13px] text-[var(--color-pd-ink)] capitalize", children: g.gateway.replace(/_/g, " ") }) }),
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("span", { className: "rr-num text-[13px]", children: g.orders }) }),
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("span", { className: "rr-num text-[13px]", children: formatUsd(Math.round(g.amountCents / 100)) }) }),
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("span", { className: "rr-num text-[13px]", style: g.disputed > 0 ? { color: HUE.fraud } : void 0, children: g.disputed }) })
        ] }, g.gateway)) })
      ] }) })
    ] });
  }
  function CardTestingPending() {
    return /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(
      "p",
      {
        className: "rr-body text-[12.5px] text-[var(--color-pd-faint)] mt-4 max-w-2xl leading-relaxed",
        "data-testid": "card-testing-pending",
        children: "Card-testing detection did not run on this sync. It reads the customer and device details on your orders, and they did not come back this time, so a count of zero here would mean nothing. It resumes on the next sync that returns them."
      }
    );
  }
  function FraudPanels({ bundle }) {
    const { doubleDips, cardTesting, fraudPrevented, dataAccess } = bundle;
    const hasFindings = (doubleDips?.length ?? 0) > 0 || (cardTesting?.length ?? 0) > 0 || (bundle.gatewayExposure?.length ?? 0) > 0 || (fraudPrevented?.preventedCents ?? 0) > 0;
    const cardTestingRan = cardTesting != null && !dataAccess.cardTestingBlocked;
    const doubleDipRan = doubleDips != null;
    const head = /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("div", { className: "rr-cardh", style: { marginBottom: "var(--rr-vrhythm)" }, children: /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("h3", { className: "rr-display text-[18px]", children: "Before it becomes a chargeback" }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("p", { className: "rr-body text-[12.5px] text-[var(--color-pd-soft)] mt-1", children: "We check your recent orders for fraud before it turns into a chargeback." })
    ] }) });
    if (!hasFindings) {
      if (!cardTestingRan && !doubleDipRan) {
        return /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("section", { "data-testid": "catch-panels", children: [
          head,
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("section", { className: "rr-panel p-8", children: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(
            Empty,
            {
              center: true,
              glyph: I.shield,
              title: "Checking your orders",
              note: "We have not read your orders for this view yet. Press Refresh now to run it, or it fills in on the next daily read. Anything we find shows up here as a suggestion, and we never touch an order ourselves."
            }
          ) })
        ] });
      }
      const clauses = [
        doubleDipRan ? "orders with both an open return and a chargeback" : null,
        cardTestingRan ? "runs of orders that look like someone testing stolen cards" : null
      ].filter((c) => c != null);
      const scope = doubleDipRan && cardTestingRan ? "your recent orders and open chargebacks" : cardTestingRan ? "your recent orders" : "your open chargebacks";
      return /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("section", { "data-testid": "catch-panels", children: [
        head,
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("section", { className: "rr-panel p-8", children: [
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(
            Empty,
            {
              center: true,
              glyph: I.shield,
              title: "Nothing to flag",
              note: `We checked ${scope} for ${clauses.join(" and ")}. Nothing turned up. Anything we do find shows up here as a suggestion, and we never touch an order ourselves.`
            }
          ),
          !cardTestingRan ? /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(CardTestingPending, {}) : null
        ] })
      ] });
    }
    return /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("section", { "data-testid": "catch-panels", children: [
      head,
      (fraudPrevented?.preventedCents ?? 0) > 0 ? /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("section", { className: "rr-panel", "data-testid": "fraud-prevented", style: { marginBottom: "var(--rr-vrhythm)" }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("div", { className: "rr-cardh", children: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Explain, { k: "fraudPrevented", as: "div", children: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("h3", { children: "Fraud Prevented" }) }) }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "rr-hero-fig", children: [
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Figure, { value: formatUsd(Math.round(fraudPrevented.preventedCents / 100)), style: { color: HUE.outcome } }),
          /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("span", { className: "rr-stat-txt", style: { fontSize: 13 }, children: [
            fraudPrevented.ordersActedOn,
            " ",
            fraudPrevented.ordersActedOn === 1 ? "order" : "orders",
            " acted on"
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("div", { className: "rr-hero-sub", children: "Fraud Prevented counts hard dollars only: the amounts of flagged orders you recorded as fraud, plus the chargeback fees that were never charged." })
      ] }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(DoubleDipPanel, { detections: doubleDips }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(CardTestingPanel, { detections: cardTesting, ipIdentityAvailable: bundle.ipIdentityAvailable }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(GatewayExposurePanel, { exposure: bundle.gatewayExposure }),
      !cardTestingRan ? /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("section", { className: "rr-panel mt-6", children: [
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "rr-cardh", children: [
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Explain, { k: "cardTesting", as: "div", children: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("h3", { children: "Card-testing alerts" }) }),
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("span", { className: "rr-tag rr-tag--muted", children: "not running yet" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(CardTestingPending, {})
      ] }) : null
    ] });
  }

  // src/app/radar/_components/ReferencePages.tsx
  init_define_process_env();
  var import_jsx_runtime15 = __toESM(require_jsx_runtime());
  var FAQ = [
    {
      q: "What does the ratio measure?",
      a: "How many chargebacks you get for every card payment you take. Your payment provider watches how often your customers file chargebacks against you, and a store that runs high can have its money held, a deposit taken off it, or its account closed. We work the figure out from your own store, brand by brand, and the Calculations page sets out the arithmetic."
    },
    {
      q: "Where does this figure come from?",
      a: "We calculate it from your own orders and your own chargebacks, every day. The Calculations page sets out the arithmetic in full, so you can check any figure on any screen against your own records. Your payment provider runs its own assessment of your store on data you never see, and that assessment governs your account."
    },
    {
      q: "Where does the data come from?",
      a: (
        // Approved by the founder, 2026-11-18.
        "Your store. The app reads your chargebacks and the orders behind them. It changes nothing on your store and never stores full card numbers or security codes."
      )
    },
    {
      q: "How often does it refresh?",
      a: "Once a day on its own, or whenever you press Refresh. The date at the top of every screen tells you how fresh the figures are."
    },
    {
      q: "Should I fight every chargeback?",
      a: "No. Fighting one you will probably lose costs you a fee and an afternoon. We work out what each chargeback is worth and tell you which to fight, which have a low chance of winning, and which to let go, with the reason for each. On Fight, it drafts the response for each chargeback you fight."
    },
    {
      q: "What are Recovered Dollars?",
      a: "The money you kept by following the advice: chargebacks you fought and won, plus the fees you saved on chargebacks you let go. Nothing is counted until it actually happens, so it is a record of real money, not a forecast."
    },
    {
      q: "Does representments.com act on my orders?",
      a: "No. It cannot hold an order, cancel one or refund anyone. On Fight, it acts only on a chargeback response you have approved. Everything else is advice, and you decide what to do."
    },
    {
      q: "How do I cancel?",
      a: "In Shopify, open Plans and choose Move to Measure, which stays free. On Stripe, use the billing page. In WooCommerce, open Plans and choose Cancel or change plan. Uninstalling deletes your data."
    }
  ];
  var WOO_ANSWERS = {
    "Does representments.com act on my orders?": "No. It cannot hold an order, cancel one or refund anyone. On Fight, it sends a chargeback response only when you press send. Everything else is advice, and you decide what to do."
  };
  function HelpView({ basePath = "/radar", channel }) {
    const faq = channel === "woo" ? FAQ.map(({ q, a }) => ({ q, a: WOO_ANSWERS[q] ?? a })) : FAQ;
    return /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)(
      AppShell,
      {
        active: "overview",
        title: "Help",
        subtitle: "What the numbers mean and where they come from.",
        basePath,
        reference: true,
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("section", { className: "rr-panel", children: [
            /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "rr-cardh", children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("h3", { children: "Frequently asked" }) }),
            faq.map(({ q, a }, i) => /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "rr-qa", children: [
              /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "rr-qa-q", children: [
                /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "rr-qa-n", children: String(i + 1).padStart(2, "0") }),
                q
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("p", { className: "rr-qa-a", children: a })
            ] }, q))
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("section", { className: "rr-panel mt-4", children: [
            /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "rr-cardh", children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("h3", { children: "Something else" }) }),
            /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("p", { className: "rr-body text-[13.5px] leading-relaxed text-[var(--color-pd-soft)] max-w-[62ch]", children: "Email hello@representments.com with your store name and which screen you are on. A real person replies, usually the same working day." }),
            /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Link, { href: `${basePath}/method`, className: "rr-link mt-4 inline-block", children: "Calculations" })
          ] })
        ]
      }
    );
  }
  function CalcRow({
    subject: subject2,
    disputes,
    settled,
    pointBps,
    reason
  }) {
    const n = (v) => v.toLocaleString("en-US");
    return /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "rr-calc", children: [
      /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "rr-calc-subject", children: subject2 }),
      /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "rr-calc-sum", children: [
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("b", { className: "rr-num", children: n(disputes) }),
        " ",
        disputes === 1 ? "chargeback" : "chargebacks",
        " ",
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "rr-calc-op", children: "\xF7" }),
        " ",
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("b", { className: "rr-num", children: n(settled) }),
        " ",
        settled === 1 ? "settled sale" : "settled sales",
        pointBps !== null ? /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)(import_jsx_runtime15.Fragment, { children: [
          " ",
          /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "rr-calc-op", children: "=" }),
          " ",
          /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("b", { className: "rr-num rr-calc-result", children: pct2(pointBps) })
        ] }) : null
      ] }),
      reason ? /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "rr-calc-why", children: reason }) : null
    ] });
  }
  function brandReason(b) {
    switch (b.status) {
      case "no_settled_sales":
        return "No settled sales on this brand this month, so there is nothing to divide by.";
      case "too_few_settled":
        return `Only ${b.settled.toLocaleString("en-US")} settled ${b.settled === 1 ? "sale" : "sales"} on this brand. On a book that small one chargeback moves the percentage by whole points, so we state no rate.`;
      case "too_few_disputes":
        return `Only ${b.disputes} ${b.disputes === 1 ? "chargeback" : "chargebacks"} on this brand. Below 5, one more case moves the figure by more than a fifth of itself, so we state no rate.`;
      case "rated":
        return b.disputes === 0 ? "No chargebacks on this brand this month, so the rate is a real zero rather than a figure we are holding back." : null;
    }
  }
  function denominatorNote(brands) {
    const without = brands.settledWithoutBrand.toLocaleString("en-US");
    switch (brands.denominatorSource) {
      case "brand_specific":
        return "Every settled sale in the month carried a card brand, so the store figure and the brand figures divide the same sales between them.";
      case "all_card_proxy":
        return `${without} settled ${brands.settledWithoutBrand === 1 ? "sale" : "sales"} in the month reached us with no card brand attached. They are in the store denominator above and in no brand's, so the brand rows will not add up to the store row.`;
      case "all_gateway_proxy":
        return "Your payment provider reported no settled volume of its own this month, so the store figure divides by the card sales that settled across every gateway. That is the least precise of the three denominators we use, and it is the one behind the figure above.";
    }
  }
  function storeReason(brands, blended) {
    const rung = denominatorNote(brands);
    if (!blended.thin) return rung;
    return `Only ${blended.settled.toLocaleString("en-US")} settled ${blended.settled === 1 ? "sale" : "sales"} in the month. On a book that small one chargeback moves the percentage by whole points, so we state no rate. ${rung}`;
  }
  function ArithmeticPanel({ bundle }) {
    const blended = bundle?.brands.blended;
    if (!bundle || !blended) {
      return /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("section", { className: "rr-panel", children: [
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "rr-cardh", children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("h3", { children: "Your arithmetic this month" }) }),
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("p", { className: "rr-body text-[13.5px] leading-relaxed text-[var(--color-pd-soft)] max-w-[64ch]", children: "Your first sync has not finished, so there are no counts to divide yet. Your figures appear here with your first settled sale, and the definitions below hold whether or not there are numbers on this screen." })
      ] });
    }
    const { brands } = bundle;
    const monthLabel = formatMonthScope(bundle.month, bundle.partialMonth);
    return /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("section", { className: "rr-panel", children: [
      /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "rr-cardh", children: [
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("h3", { children: "Your arithmetic this month" }),
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "rr-body text-[12.5px]", children: monthLabel })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("p", { className: "rr-body text-[12.5px] text-[var(--color-pd-faint)] -mt-3 max-w-[64ch]", children: [
        "Every figure the app shows you for ",
        monthLabel,
        " is one of these divisions. Your own order and chargeback records hold both halves of each one."
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "rr-calcs", children: [
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
          CalcRow,
          {
            subject: "Your store",
            disputes: blended.disputes,
            settled: blended.settled,
            pointBps: blended.thin ? null : blended.pointBps,
            reason: storeReason(brands, blended)
          }
        ),
        brands.brands.map((b) => /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
          CalcRow,
          {
            subject: BRAND_NAMES[b.network],
            disputes: b.disputes,
            settled: b.settled,
            pointBps: b.pointBps,
            reason: brandReason(b)
          },
          b.network
        ))
      ] })
    ] });
  }
  var DEFINITIONS = [
    {
      t: "The calculation",
      b: "Every chargeback your store recorded in a calendar month, divided by the card sales that settled in the same month. It runs once for your store as a whole, and once for each of Visa, Mastercard, American Express and Discover, each brand measured against its own settled sales."
    },
    {
      t: "Every card sale counts",
      b: "A sale you took in person sits in the bottom half of the division, and a chargeback on a sale you took in person sits in the top half. That is our definition of what gets counted, and it is the same definition on both halves and for every brand."
    },
    {
      t: "The same month on both halves",
      b: "Both counts come from one calendar month. Nothing on any screen divides this month's chargebacks by an earlier month's sales, so a busy month cannot flatter the one that follows it."
    },
    {
      t: "Which chargebacks count",
      b: "A chargeback counts once it has actually been filed, whether it is open, won, lost or accepted, and it belongs to the month it was opened in whatever happens to it afterwards. An inquiry has not become a chargeback yet, and one you refunded before it became a chargeback never did, so neither is in the top half."
    }
  ];
  function brandSourceDefinition(bundle) {
    const inferred = bundle?.brands.disputesWithInferredBrand ?? 0;
    const base = "Most brands here are read from the card on the chargeback. Some chargebacks reach us with no card attached. For those we work the brand out from the chargeback's own reason. A brand worked out that way can be wrong.";
    return {
      t: "Where the card brand comes from",
      b: inferred > 0 ? `${base} This month that applies to ${inferred.toLocaleString("en-US")} of your chargebacks.` : base
    };
  }
  var ABSENCES = [
    {
      t: "What your store's data does not contain",
      b: "Fraud reports that never turned into a chargeback do not reach your platform's feed, so they are in neither half of any division here. Inquiries settled before a chargeback was filed are absent for the same reason. This is a description of what your own records hold."
    },
    {
      t: "We only see what your platform sees",
      b: "Every figure here comes from your store's payments account. A sale that never reaches it is not in it, and neither is its chargeback. The clearest case is a card you run on your own Amex account. Check this first if a number looks wrong."
    },
    {
      t: "When we state no rate",
      b: "Under 100 settled sales in the month, one chargeback moves the percentage by whole points, so the row carries its two counts and no percentage. The same holds for a brand carrying between 1 and 4 chargebacks, where one more case would move the figure by more than a fifth of itself. A brand with settled sales and no chargebacks at all reads 0.00%, which is a count of none rather than a figure we are holding back."
    }
  ];
  function Definitions({ items }) {
    return /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "rr-defs", children: items.map((d) => /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "rr-def", children: [
      /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "rr-def-t", children: d.t }),
      /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "rr-def-b", children: d.b })
    ] }, d.t)) });
  }
  function MethodView({
    basePath = "/radar",
    bundle
  }) {
    return /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)(
      AppShell,
      {
        active: "measure",
        title: "Calculations",
        subtitle: "Every figure in representments.com, and the arithmetic behind it.",
        basePath,
        reference: true,
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(ArithmeticPanel, { bundle }),
          /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("section", { className: "rr-panel mt-4", children: [
            /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "rr-cardh", children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("h3", { children: "What the calculation counts" }) }),
            /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("p", { className: "rr-body text-[13.5px] leading-relaxed text-[var(--color-pd-soft)] max-w-[64ch]", children: "representments.com publishes one calculation, and every figure on every screen comes out of it. The definitions below say what each half of the division holds, so you can rebuild any number above from your own order and chargeback records." }),
            /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "rr-eq", children: [
              /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { children: "your rate =" }),
              "chargebacks this month",
              /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { children: "\xF7" }),
              "card sales settled this month"
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Definitions, { items: [...DEFINITIONS, brandSourceDefinition(bundle)] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("section", { className: "rr-panel mt-4", children: [
            /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "rr-cardh", children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("h3", { children: "What sits outside it" }) }),
            /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Definitions, { items: ABSENCES }),
            /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Link, { href: `${basePath}/help`, className: "rr-link mt-4 inline-block", children: "More questions" })
          ] })
        ]
      }
    );
  }

  // src/app/radar/_components/fight/FightScreen.tsx
  init_define_process_env();
  var import_react18 = __toESM(require_react());

  // src/app/radar/_components/FightSoon.tsx
  init_define_process_env();
  var import_jsx_runtime16 = __toESM(require_jsx_runtime());
  function FightSoon({ basePath = "/radar" }) {
    return /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
      AppShell,
      {
        active: "fight",
        title: RR_TIERS.premium.label,
        subtitle: "Your response, written for the chargeback in front of you.",
        basePath,
        reference: true,
        children: /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("section", { className: "rr-panel", children: [
          /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("div", { className: "rr-cardh", children: /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("h3", { children: "How Fight works" }) }),
          /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("div", { className: "rr-body", style: { padding: "0 4px 4px", maxWidth: "46rem", lineHeight: 1.65 }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("p", { children: "Decide tells you which chargebacks are worth fighting. Fight writes those responses." }),
            /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("p", { style: { marginTop: 14 }, children: "Each one is built from the chargeback type and from what your own order records show, by drafting logic that is maintained as the networks publish rule changes and as results come back." }),
            /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("p", { style: { marginTop: 14 }, children: "Your responses appear here, one for each chargeback you decide to fight." })
          ] })
        ] })
      }
    );
  }

  // src/app/radar/_components/StripeBoot.tsx
  init_define_process_env();
  var import_react13 = __toESM(require_react());

  // src/app/radar/_skin/StateScreen.tsx
  init_define_process_env();

  // src/app/radar/_skin/SoloFrame.tsx
  init_define_process_env();
  var import_jsx_runtime17 = __toESM(require_jsx_runtime());
  function SoloFrame({ children }) {
    const channel = useChannel();
    return /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "rep-solo", children: [
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("div", { className: "rep-solo-top", children: /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("div", { className: "rep-lockup", children: /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(BrandLockup, { channel }) }) }),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("div", { className: "rep-solo-body", children })
    ] });
  }

  // src/app/radar/_skin/StateScreen.tsx
  var import_jsx_runtime18 = __toESM(require_jsx_runtime());
  function StateScreen({ title, children, actions }) {
    const words = title.replace(/[.\s]+$/, "");
    return /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(SoloFrame, { children: /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("main", { className: "s16 s16-state", children: /* @__PURE__ */ (0, import_jsx_runtime18.jsxs)("section", { className: "s16-statecard", "data-state-screen": "", children: [
      /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("h1", { className: "s16-stateh", children: words }),
      children ? /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("div", { className: "s16-statebody", children }) : null,
      actions ? /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("div", { className: "s16-stateacts", children: actions }) : null
    ] }) }) });
  }
  function LoadingScreen() {
    return /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(StateScreen, { title: "Reading your chargeback history", children: /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("p", { children: "This takes a few seconds." }) });
  }
  function LoadErrorScreen({ message, onRetry }) {
    return /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(
      StateScreen,
      {
        title: "Your figures couldn\u2019t load",
        actions: /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("button", { type: "button", className: "s16-pri", onClick: onRetry, children: "Try again" }),
        children: /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("p", { children: message })
      }
    );
  }

  // src/app/radar/_components/unreadable-payments.tsx
  init_define_process_env();
  var import_jsx_runtime19 = __toESM(require_jsx_runtime());

  // src/app/radar/_components/state-copy.ts
  init_define_process_env();

  // src/app/radar/_components/StripeBoot.tsx
  var import_jsx_runtime20 = __toESM(require_jsx_runtime());
  var noteMilestone = onceNoter(
    (name) => fetch("/radar/api/workspace/milestone", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name }),
      keepalive: true
    })
  );
  function StripeSignIn() {
    return /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)(StateScreen, { title: `Open ${RR_PRODUCT_NAME} from your Stripe dashboard.`, children: [
      /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("p", { children: [
        "This page signs you in through Stripe. In your Stripe dashboard, open any payment and choose ",
        RR_PRODUCT_NAME,
        " in the side panel, then follow the link to your dashboard. You'll land back here with your figures loaded."
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("p", { className: "s16-mutev", children: "Sessions last a day. If yours has lapsed, the same link from Stripe starts a new one." })
    ] });
  }

  // src/app/radar/_components/fight/fight-api.ts
  init_define_process_env();

  // src/app/radar/_components/fight/authed-fetch.ts
  init_define_process_env();
  function appBridge() {
    const w = window;
    if (!w.shopify) {
      throw new Error("App Bridge is not loaded (open the app inside Shopify admin).");
    }
    return w.shopify;
  }
  async function authedFetch(input, init = {}) {
    const token = await appBridge().idToken();
    const isFormData = typeof FormData !== "undefined" && init.body instanceof FormData;
    return fetch(input, {
      ...init,
      headers: {
        ...init.headers ?? {},
        Authorization: `Bearer ${token}`,
        ...isFormData ? {} : { "Content-Type": "application/json" }
      }
    });
  }

  // src/app/radar/_components/fight/fight-api.ts
  async function cookieFetch(input, init = {}) {
    const isFormData = typeof FormData !== "undefined" && init.body instanceof FormData;
    return fetch(input, {
      ...init,
      credentials: "same-origin",
      headers: {
        ...init.headers ?? {},
        ...isFormData ? {} : { "Content-Type": "application/json" }
      }
    });
  }
  function fightApi(channel = "shopify") {
    if (channel === "woo") return { base: `${wooConfig().rest}fight`, fetch: wooFightFetch };
    return channel === "stripe" ? { base: "/radar/api/workspace/fight", fetch: cookieFetch } : { base: "/radar/api/fight", fetch: (u, i) => authedFetch(u, i) };
  }

  // src/app/radar/_components/fight/FightFlow.tsx
  init_define_process_env();
  var import_react17 = __toESM(require_react());

  // src/app/radar/_components/fight/fight-copy.ts
  init_define_process_env();
  var FIGHT_COPY = {
    listTitle: "Your open chargebacks",
    listEmpty: "You have no open chargebacks right now.",
    // Approved by the founder, 2026-11-18.
    notOpen: "This chargeback is closed. There's nothing to send.",
    // Approved by the founder, 2026-11-17.
    submitted: "Sent to Shopify.",
    disagree: "Something you told us doesn't match your chargeback record. We've stopped here before drafting anything.",
    missingDispute: "We're waiting on more details about this chargeback from your platform.",
    invalid: "We couldn't draft this response. We're looking into why.",
    stale: "Your chargeback changed while we built your response. Build it again.",
    gone: "This chargeback is no longer in your account.",
    missingBusinessPrefix: "We need a few details about your business first: ",
    noLetterHeading: "We can't draft a response for this chargeback.",
    noLetterBody: "We don't have enough to build a case here. Check back, or file your own response before the deadline.",
    pendingReview: "Your response is being prepared. It will be ready to download here.",
    rejected: "This response can't be used. Check your answers and build it again, or contact us from the app's support page.",
    updatePending: "Your updated response is being prepared. This version stays ready to download until the new one is ready.",
    answersChanged: "You changed an answer after this response was built. Build it again to make the new version.",
    changedSinceApproval: "This response changed after it was built, so it is being prepared again. It will be ready to download here again once it is done.",
    noneOfThese: "None of these",
    buildButton: "Build my response",
    saveButton: "Save",
    letterHeading: "Your response",
    approvedStatus: "Ready to file.",
    checklistHeading: "Before you file it",
    fileNote: "We put this response on your chargeback in Shopify. Check it there and press Submit. If you leave it, Shopify sends your response on the due date.",
    downloadButton: "Download the response",
    downloading: "Preparing your file\u2026",
    // Approved by the founder, 2026-11-17.
    downloadTooLarge: "Those files are too big together. Remove one and try again.",
    // Approved by the founder, 2026-11-17.
    downloadBadImage: "We can't read one of those files. Use a JPEG or PNG image.",
    // Approved by the founder, 2026-11-17.
    downloadTooManyPages: "Too many pages. Remove a file or two and try again.",
    cardNumber: "Your answers contain what looks like a full card number. Take it out and try again. Nothing was sent.",
    downloadFailed: "We couldn't prepare your file. Try again in a moment.",
    // Approved by the founder, 2026-11-17.
    saveFailed: "We couldn't save that. Try again.",
    // Item 8, the merchant's "don't file" mark. Approved by the founder when PR #1213 was released.
    holdButton: "Don't file this chargeback",
    holdOn: "We won't send a response to this chargeback. You can still send one yourself before the due date.",
    holdUndo: "Undo",
    // Item 8, Decide says to accept. Approved by the founder, 2026-11-25 (PR #1219).
    decideAcceptOn: "Decide says to accept this one, so it won't be sent automatically.",
    // Item 8, Decide says to refund. Approved by the founder, 2026-11-25 (PR #1219).
    decideRefundOn: "Decide says to refund this one, so it won't be sent automatically.",
    // Approved by the founder, 2026-11-17.
    buildFailed: "We couldn't build your response. Try again.",
    // Approved by the founder, 2026-11-17.
    placeButton: "Add to Shopify",
    // Approved by the founder, 2026-11-17.
    placing: "Adding\u2026",
    // Approved by the founder, 2026-11-17.
    placed: "Added in Shopify. Open the order and press Submit. If you don't, Shopify sends it on the due date.",
    // Approved by the founder, 2026-11-17.
    placeAlready: "Already added in Shopify.",
    // Approved by the founder, 2026-11-17.
    placePastDue: "The due date has passed. Download your response and check Shopify.",
    // Approved by the founder, 2026-11-17.
    placeAlreadyFiled: "Already sent. Nothing to add.",
    // Approved by the founder, 2026-11-17.
    placeTestDispute: "This is a test chargeback, so nothing is added. Download it to see an example.",
    // Approved by the founder, 2026-11-17.
    placeFailed: "We couldn't add it. Try again, or download it and file it in Shopify.",
    // Approved by the founder, 2026-11-17.
    placeUnsupportedClaim: "This response mentions a file it doesn't include, so nothing was added to this chargeback. Attach that file and try again.",
    // Under a build button that waits on answers. // Approved by the founder, 2026-11-17.
    buildWaits: "Answer the questions to build it.",
    // Approved by the founder, 2026-11-17.
    listDue: (date) => `Due ${date}`,
    // Approved by the founder, 2026-11-17.
    listSubmitted: "Sent",
    // Approved by the founder, 2026-11-17.
    pendingDue: (date) => `Due ${date}`,
    // Approved by the founder, 2026-11-17.
    openOrder: "Open in Shopify"
  };
  function heldCopy(platform) {
    return {
      // Approved by the founder, 2026-11-17.
      held: `This response is missing what the card network needs, so it wasn't sent. Answer the open questions and build it again, or respond in ${platform} before the due date.`,
      // Held with no question open (2026-11-09). Approved by the founder, 2026-11-18.
      heldNoQuestions: `This response is missing what the card network needs, so it wasn't sent. Respond in ${platform} before the due date.`,
      // Refused when it is sent (Woo) or downloaded (Stripe): the letter stays and Build may not show.
      // Approved by the founder, 2026-11-18.
      heldAtSend: `This response is missing what the card network needs, so it wasn't sent. Respond in ${platform} before the due date.`
    };
  }
  var WOO_HELD = heldCopy("WooPayments");
  var STRIPE_HELD = heldCopy("Stripe");
  var EXHIBIT_UPLOAD_COPY = {
    // Approved by the founder, 2026-11-17.
    prompt: "Add an image for each item your response mentions (JPEG or PNG). They're sent with your response.",
    // Approved by the founder, 2026-11-17.
    sendBadFile: "We can't read one of those files. Use a JPEG or PNG image. Nothing was sent.",
    // Approved by the founder, 2026-11-17.
    sendTooManyPages: "Too many pages. Remove a file or two and try again. Nothing was sent."
  };
  var WOO_DRAFT_COPY = {
    hasDraft: "This chargeback already has a draft saved in WooPayments. If you send, anything in that draft goes to the bank with this response. Nothing was sent.",
    sendAnyway: "Send anyway"
  };
  var WOO_SEND_COPY = {
    button: "Send response",
    confirm: "You can send one response to this chargeback, and you can't change it afterwards. Send it now?",
    confirmYes: "Send it now",
    confirmBack: "Go back",
    // Fight's step 4 (v16, founder "fix first" 2026-11-14): one line, one Send,
    // then one confirm in place.
    flowNote: "You can\u2019t change it after sending.",
    flowButton: "Send",
    flowConfirm: "Send this response to the bank? You can't change it after.",
    flowConfirmYes: "Send to the bank",
    sending: "Sending your response\u2026",
    sent: "Your response has gone to the bank. You'll see the outcome here.",
    held: WOO_HELD.held,
    heldNoQuestions: WOO_HELD.heldNoQuestions,
    heldAtSend: WOO_HELD.heldAtSend,
    // Approved by the founder, 2026-11-17.
    stillBuilding: "Still building. Reload in a minute, or respond in WooPayments before the due date.",
    // Approved by the founder, 2026-11-17.
    sessionExpired: "You've been signed out. Reload and send again. Nothing was sent.",
    // Approved by the founder, 2026-11-18.
    closed: "This chargeback is closed. Nothing was sent.",
    cardNumber: "Your answers contain what looks like a full card number. Take it out and try again. Nothing was sent.",
    alreadySent: "Your response to this chargeback has already been sent.",
    inProgress: "Your response is already on its way. Check back in a few minutes.",
    pastDeadline: "The due date for this chargeback has passed, so nothing was sent.",
    // Approved by the founder, 2026-11-17.
    tooLarge: "Those files are too big together. Remove one and try again. Nothing was sent.",
    // The last check before filing found the response naming a file it does not carry (filed-claim-check.ts).
    // Approved by the founder, 2026-11-17.
    unsupportedClaim: "This response mentions a file it doesn't include, so nothing was sent. Respond to this chargeback in WooPayments before the due date.",
    // An outcome the screen can't know: the plugin may have reached WooPayments
    // before the connection dropped, so it never says nothing went (review fix 2026-11-14).
    failed: "We couldn't confirm your response was sent. Check the chargeback in WooPayments before you send it again.",
    // The submit errored and a fresh read still shows it open with no reason
    // from WooPayments: it may have gone, and it can only go once (Build C, 2026-11-15).
    unconfirmed: "Not confirmed yet. Don't send again."
  };
  var WOO_FIGHT_COPY = {
    ...FIGHT_COPY,
    submitted: "Your response to this chargeback has been sent.",
    fileNote: "Send it from here. WooPayments keeps a copy on the chargeback.",
    pendingDue: (date) => `WooPayments' due date for your response is ${date}.`,
    // A held response is refused (review-policy.ts), so it reaches the screen
    // as `rejected`, which keeps the Build button. A Woo letter is pending
    // only for the moment between being recorded and being cleared.
    pendingReview: WOO_SEND_COPY.stillBuilding,
    rejected: WOO_SEND_COPY.held,
    // "Answer any open questions above" only when there are some.
    rejectedNoQuestions: WOO_SEND_COPY.heldNoQuestions,
    // The download runs the demand check too (approved-letter.ts): its refusal is final.
    refusedAtDownload: WOO_SEND_COPY.heldAtSend,
    openOrder: "Open your chargebacks in WooPayments"
  };
  var STRIPE_SEND_COPY = {
    ...WOO_SEND_COPY,
    held: STRIPE_HELD.held,
    heldNoQuestions: STRIPE_HELD.heldNoQuestions,
    heldAtSend: STRIPE_HELD.heldAtSend,
    stillBuilding: "Your response is still being built. Reload this page in a minute, or respond in Stripe before the due date.",
    sessionExpired: "Your session has ended. Open the app from Stripe again and send. Nothing was sent.",
    notConfirmed: "We couldn't confirm your response reached the bank. Check the chargeback in Stripe before you send again.",
    // The submit may have gone and the chargeback can't be read (review fix 2026-11-14).
    maybeSent: "Your response may have gone to the bank. Check the chargeback in Stripe before you send it again.",
    // Only for the server's own "failed": it stopped before Stripe was asked to submit.
    failed: "We couldn't send your response. Nothing was sent. Try again in a moment.",
    testChargeback: "This is a test chargeback, so nothing was sent.",
    reconnect: "Reconnect the app in Stripe, then send again. Nothing was sent.",
    changed: "Your response changed after you looked at it. Look over it again, then send. Nothing was sent.",
    notReady: "Your response is not ready to send yet. Reload this page in a minute and try again. Nothing was sent.",
    notSendable: "This response can't be sent from here. Respond in Stripe before the due date. Nothing was sent.",
    evidenceInStripe: "There is already evidence on this chargeback in Stripe, so nothing was sent. Finish the response in Stripe before the due date.",
    // Approved by the founder, 2026-11-17. Stripe refused the files
    // (dispute_evidence_page_limit_exceeded, or another 4xx it did not apply).
    tooManyPages: "Stripe says the files have too many pages. Remove one or two and send again. Nothing was sent.",
    stripeRejected: "Stripe didn't accept this response. Nothing was sent. Check your files and try again, or respond in Stripe before the due date.",
    // The last check before filing found the response naming a file it does not carry (filed-claim-check.ts).
    // Approved by the founder, 2026-11-17.
    unsupportedClaim: "This response mentions a file it doesn't include, so nothing was sent. Respond to this chargeback in Stripe before the due date."
  };
  var STRIPE_FIGHT_COPY = {
    ...FIGHT_COPY,
    // Approved by the founder, 2026-11-17.
    submitted: "Sent to Stripe.",
    // Approved by the founder, 2026-11-17.
    fileNote: "Send it from here. Stripe keeps a copy.",
    // Stripe sends at step 4 too (founder, 2026-11-14).
    // Approved by the founder, 2026-11-17.
    pendingReview: "Getting your response ready. You'll send it from here.",
    // Approved by the founder, 2026-11-17.
    pendingDue: (date) => `Due ${date}`,
    // Approved by the founder, 2026-11-17.
    openOrder: "Open in Stripe",
    // A held response is refused (review-policy.ts) and reaches the screen as
    // `rejected`, which keeps the Build button, as on Woo (D1, 2026-11-11).
    rejected: STRIPE_HELD.held,
    rejectedNoQuestions: STRIPE_HELD.heldNoQuestions,
    // The download runs the demand check on Stripe (approved-letter.ts); its
    // refusal is final, so the screen never says "try again" for it.
    refusedAtDownload: STRIPE_HELD.heldAtSend
  };
  function fightCopy(channel = "shopify") {
    if (channel === "woo") return WOO_FIGHT_COPY;
    if (channel === "stripe") return STRIPE_FIGHT_COPY;
    return FIGHT_COPY;
  }
  function formatDueDate(value, withTime = false) {
    if (!value) return null;
    const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
    const ms2 = Date.parse(dateOnly ? `${value}T00:00:00Z` : value);
    if (Number.isNaN(ms2)) return null;
    const opts = { year: "numeric", month: "long", day: "numeric" };
    if (dateOnly || !withTime) opts.timeZone = "UTC";
    else Object.assign(opts, { hour: "numeric", minute: "2-digit", timeZoneName: "short" });
    return new Intl.DateTimeFormat("en-US", opts).format(new Date(ms2));
  }
  var BUSINESS_FIELD_LABELS = {
    companyName: "Company name",
    storeName: "Store name",
    storeCountry: "Country",
    storeCountryCode: "Country code",
    storeDescription: "What your business sells",
    storeUrl: "Store URL",
    statementDescriptor: "Statement descriptor on your customers' cards",
    timeZone: "Time zone"
  };
  function businessFieldLabel(field) {
    return BUSINESS_FIELD_LABELS[field] ?? genericFieldLabel(field);
  }
  var CHOICE_FIELD_LABELS = {
    carrier: "Carrier",
    trackingNumber: "Tracking number",
    ip: "IP address",
    zip: "ZIP or postal code",
    from: "From date",
    to: "To date",
    sent: "Date sent"
  };
  function fightFieldLabel(id) {
    return CHOICE_FIELD_LABELS[id] ?? genericFieldLabel(id);
  }
  function genericFieldLabel(id) {
    const words = id.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
    return words.charAt(0).toUpperCase() + words.slice(1);
  }

  // src/app/radar/_components/fight/QuestionField.tsx
  init_define_process_env();
  var import_react14 = __toESM(require_react());
  var import_jsx_runtime21 = __toESM(require_jsx_runtime());
  function parseTypedDate(raw) {
    const v = raw.trim();
    const us = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(v);
    const iso2 = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v);
    const [y, m, d] = us ? [+us[3], +us[1], +us[2]] : iso2 ? [+iso2[1], +iso2[2], +iso2[3]] : [NaN, NaN, NaN];
    if (!Number.isInteger(y) || m < 1 || m > 12 || d < 1) return null;
    const day = new Date(Date.UTC(y, m - 1, d));
    if (day.getUTCMonth() !== m - 1 || day.getUTCDate() !== d) return null;
    return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }
  function formatTypedDate(prev, next) {
    if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(next.trim())) return next.trim();
    let d = next.replace(/\D/g, "").slice(0, 8);
    if (prev.endsWith("/") && next === prev.slice(0, -1)) d = d.slice(0, -1);
    let out = d.slice(0, 2);
    if (d.length >= 2) out += "/" + d.slice(2, 4);
    if (d.length >= 4) out += "/" + d.slice(4, 8);
    return out;
  }
  function parseTypedTime(raw) {
    const t = /^(\d{1,2}):(\d{2})\s*([ap]\.?m\.?)?$/i.exec(raw.trim());
    if (!t) return null;
    let h = +t[1];
    const min = +t[2];
    const half = t[3]?.[0]?.toLowerCase();
    if (half) {
      if (h < 1 || h > 12) return null;
      h = h % 12 + (half === "p" ? 12 : 0);
    }
    if (h > 23 || min > 59) return null;
    return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
  }
  function QuestionField({
    question,
    invalid,
    initial,
    onSave
  }) {
    const saved = question.saved;
    const savedDate = saved?.date && /^\d{4}-\d{2}-\d{2}$/.test(saved.date) ? `${saved.date.slice(5, 7)}/${saved.date.slice(8, 10)}/${saved.date.slice(0, 4)}` : "";
    const offeredChoice = question.choices?.some((c) => c.id === saved?.choice) ? saved?.choice : void 0;
    const asked = /* @__PURE__ */ new Set([...(question.fields ?? []).map((f2) => f2.id), ...(question.choices ?? []).flatMap((c) => c.fields ?? [])]);
    const savedFields = Object.fromEntries(Object.entries(saved?.fields ?? {}).filter(([id]) => asked.has(id)));
    const savedTicks = (saved?.ticks ?? []).filter((id) => question.ticks?.some((t) => t.id === id));
    const [choiceId, setChoiceId] = (0, import_react14.useState)(offeredChoice);
    const [date, setDate] = (0, import_react14.useState)(savedDate);
    const [time, setTime] = (0, import_react14.useState)(saved?.time ?? "");
    const [fields, setFields] = (0, import_react14.useState)({ ...initial ?? {}, ...savedFields });
    const [ticks, setTicks] = (0, import_react14.useState)(savedTicks);
    const [none, setNone] = (0, import_react14.useState)(question.shape === "ticks" && Array.isArray(saved?.ticks) && saved.ticks.length === 0);
    const selectedChoice = question.choices?.find((c) => c.id === choiceId);
    const choiceNeeds = selectedChoice?.needs ?? [];
    const choiceFields = selectedChoice?.fields ?? [];
    const needs = question.shape === "choice" ? choiceNeeds : question.needs ?? [];
    function setField(id, value) {
      setFields((cur) => ({ ...cur, [id]: value }));
    }
    const filled = (v) => (v ?? "").trim() !== "";
    const askDate = needs.includes("date");
    const askTime = needs.includes("time");
    const dateValue = askDate && filled(date) ? parseTypedDate(date) : "";
    const timeValue = askTime && filled(time) ? parseTypedTime(time) : "";
    const badDate = dateValue === null;
    const badTime = timeValue === null;
    const fieldIds = question.shape === "choice" ? choiceFields : question.fields?.map((f2) => f2.id) ?? [];
    const hasAnswer = question.shape === "choice" ? choiceId !== void 0 : question.shape === "ticks" ? ticks.length > 0 || none : fieldIds.some((id) => filled(fields[id])) || askDate && filled(date) || askTime && filled(time);
    const canSave = hasAnswer && !badDate && !badTime;
    function save() {
      if (question.shape === "choice") {
        const answer = { choice: choiceId };
        if (askDate) answer.date = dateValue ?? "";
        if (askTime) answer.time = timeValue ?? "";
        if (choiceFields.length) answer.fields = { ...fields };
        onSave(answer);
        return;
      }
      if (question.shape === "fields") {
        const answer = { fields: { ...fields } };
        if (askDate) answer.date = dateValue ?? "";
        if (askTime) answer.time = timeValue ?? "";
        onSave(answer);
        return;
      }
      onSave({ ticks });
    }
    return /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: invalid ? "rr-fight-question rr-fight-question-invalid" : "rr-fight-question", children: [
      /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("p", { children: question.text }),
      question.shape === "choice" && question.choices?.map((c) => /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("label", { className: "rr-fight-choice", children: [
        /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
          "input",
          {
            type: "radio",
            name: question.id,
            value: c.id,
            "aria-label": c.label,
            checked: choiceId === c.id,
            onChange: () => setChoiceId(c.id)
          }
        ),
        c.label
      ] }, c.id)),
      question.shape === "choice" && choiceFields.map((id) => /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("label", { className: "rr-fight-field", children: [
        selectedChoice?.fieldLabels?.[id] ?? fightFieldLabel(id),
        /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("input", { type: "text", maxLength: 2e3, value: fields[id] ?? "", onChange: (e) => setField(id, e.target.value) })
      ] }, id)),
      question.shape === "fields" && question.fields?.map((f2) => /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("label", { className: "rr-fight-field", children: [
        f2.label,
        /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("input", { type: "text", maxLength: 2e3, value: fields[f2.id] ?? "", onChange: (e) => setField(f2.id, e.target.value) })
      ] }, f2.id)),
      question.shape === "ticks" && question.ticks?.map((t) => /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("label", { className: "rr-fight-tick", children: [
        /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
          "input",
          {
            type: "checkbox",
            value: t.id,
            "aria-label": t.label,
            checked: ticks.includes(t.id),
            onChange: (e) => {
              if (e.target.checked) setNone(false);
              setTicks((cur) => e.target.checked ? [...cur, t.id] : cur.filter((id) => id !== t.id));
            }
          }
        ),
        t.label
      ] }, t.id)),
      question.shape === "ticks" && /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("label", { className: "rr-fight-tick", children: [
        /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
          "input",
          {
            type: "checkbox",
            value: "none",
            "aria-label": FIGHT_COPY.noneOfThese,
            checked: none,
            onChange: (e) => {
              setNone(e.target.checked);
              if (e.target.checked) setTicks([]);
            }
          }
        ),
        FIGHT_COPY.noneOfThese
      ] }),
      needs.includes("date") && /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("label", { className: "rr-fight-field", children: [
        "Date",
        /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("input", { type: "text", inputMode: "numeric", autoComplete: "off", placeholder: "MM/DD/YYYY", maxLength: 10, value: date, onChange: (e) => {
          const v = e.target.value;
          setDate((cur) => formatTypedDate(cur, v));
        }, "aria-invalid": badDate || void 0 })
      ] }),
      badDate ? /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("p", { className: "rr-fight-note", role: "alert", children: "Enter the date as MM/DD/YYYY." }) : null,
      needs.includes("time") && /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("label", { className: "rr-fight-field", children: [
        "Time",
        /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("input", { type: "text", autoComplete: "off", placeholder: "3:25 PM", maxLength: 8, value: time, onChange: (e) => setTime(e.target.value), "aria-invalid": badTime || void 0 })
      ] }),
      badTime ? /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("p", { className: "rr-fight-note", role: "alert", children: "Enter the time like 3:25 PM." }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("button", { type: "button", className: "rr-btn s16-pri", onClick: save, disabled: !canSave, children: FIGHT_COPY.saveButton })
    ] });
  }

  // src/app/radar/_components/fight/business-questions.ts
  init_define_process_env();
  var BUSINESS_PREFIX = "business:";
  var ASK = {
    companyName: "What is your company\u2019s registered name?",
    storeName: "What do your customers call your store?",
    storeCountry: "Which country is your business in?",
    storeDescription: "In a few words, what does your business sell?",
    storeUrl: "What is your store\u2019s web address?",
    statementDescriptor: "What name shows on your customers\u2019 card statements?",
    timeZone: "Which time zone is your business in?"
  };
  var LABEL = {
    storeCountry: "Country",
    statementDescriptor: "Name on card statements",
    timeZone: "Time zone, for example America/New_York"
  };
  function questionField(field) {
    return field === "storeCountryCode" ? "storeCountry" : field;
  }
  function businessQuestions(asked, missing) {
    const open = new Set(missing.map(questionField));
    const seen = /* @__PURE__ */ new Set();
    const out = [];
    for (const raw of asked) {
      const field = questionField(raw);
      if (seen.has(field)) continue;
      seen.add(field);
      out.push({
        id: `${BUSINESS_PREFIX}${field}`,
        text: ASK[field] ?? `${businessFieldLabel(field)}?`,
        shape: "fields",
        fields: [{ id: field, label: LABEL[field] ?? businessFieldLabel(field) }],
        answered: !open.has(field)
      });
    }
    return out;
  }
  var isBusinessQuestion = (id) => id.startsWith(BUSINESS_PREFIX);
  var REGIONS = null;
  function regions() {
    if (REGIONS) return REGIONS;
    const names = new Intl.DisplayNames(["en"], { type: "region" });
    const map = /* @__PURE__ */ new Map();
    const A = "A".charCodeAt(0);
    for (let i = 0; i < 26; i++) {
      for (let j = 0; j < 26; j++) {
        const code = String.fromCharCode(A + i, A + j);
        let name;
        try {
          name = names.of(code);
        } catch {
          name = void 0;
        }
        if (name && name !== code) map.set(name.toLowerCase(), code);
      }
    }
    for (const [alias, code] of [["usa", "US"], ["us", "US"], ["united states of america", "US"], ["uk", "GB"], ["great britain", "GB"], ["england", "GB"]]) map.set(alias, code);
    REGIONS = map;
    return map;
  }
  function businessFacts(questionId, answer) {
    const field = questionId.slice(BUSINESS_PREFIX.length);
    const value = (answer.fields?.[field] ?? "").trim();
    if (!value) return { ok: false, message: "Type an answer, then save." };
    if (field === "storeCountry") {
      const code = /^[A-Za-z]{2}$/.test(value) && regions().size > 0 && [...regions().values()].includes(value.toUpperCase()) ? value.toUpperCase() : regions().get(value.toLowerCase());
      if (!code) return { ok: false, message: "We couldn\u2019t match that country. Type its full name, for example United States." };
      const name = new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? value;
      return { ok: true, facts: [{ field: "storeCountry", value: /^[A-Za-z]{2}$/.test(value) ? name : value }, { field: "storeCountryCode", value: code }] };
    }
    if (field === "timeZone") {
      try {
        new Intl.DateTimeFormat("en-US", { timeZone: value });
      } catch {
        return { ok: false, message: "We couldn\u2019t read that time zone. Use the form Region/City, for example America/New_York." };
      }
    }
    return { ok: true, facts: [{ field, value }] };
  }

  // src/app/radar/_components/fight/ResultPanel.tsx
  init_define_process_env();
  var import_react16 = __toESM(require_react());

  // src/woo-app/sentry-shim.ts
  init_define_process_env();
  function captureMessage(_message, _context) {
  }
  function captureException(_error, _context) {
  }

  // src/app/radar/_components/fight/ExhibitUploads.tsx
  init_define_process_env();
  var import_jsx_runtime22 = __toESM(require_jsx_runtime());
  var EXHIBIT_ACCEPT = "image/jpeg,image/png";
  function exhibitFiles(checklist) {
    const out = [];
    for (const step of checklist.steps) {
      for (const f2 of step.files) if (f2.kind === "exhibit" && !out.some((o) => o.label === f2.label)) out.push(f2);
    }
    return out;
  }
  function ExhibitUploads({
    exhibits,
    onChange
  }) {
    if (exhibits.length === 0) return null;
    return /* @__PURE__ */ (0, import_jsx_runtime22.jsxs)(import_jsx_runtime22.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime22.jsx)("p", { className: "rr-fight-note", children: EXHIBIT_UPLOAD_COPY.prompt }),
      exhibits.map((exhibit) => {
        const inputId = `rr-fight-exhibit-${exhibit.label.replace(/\s+/g, "-")}`;
        return /* @__PURE__ */ (0, import_jsx_runtime22.jsxs)("div", { className: "rr-fight-exhibit", children: [
          /* @__PURE__ */ (0, import_jsx_runtime22.jsxs)("label", { htmlFor: inputId, children: [
            exhibit.label,
            " \u2014 ",
            exhibit.description
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime22.jsx)("input", { id: inputId, type: "file", accept: EXHIBIT_ACCEPT, onChange: (e) => onChange(exhibit.label, e.target.files?.[0] ?? null) })
        ] }, exhibit.label);
      })
    ] });
  }

  // src/app/radar/_components/fight/WooSend.tsx
  init_define_process_env();
  var import_react15 = __toESM(require_react());
  var import_jsx_runtime23 = __toESM(require_jsx_runtime());
  function messagesFor(copy) {
    const extra = "notConfirmed" in copy ? {
      not_confirmed: copy.notConfirmed,
      maybe_sent: copy.maybeSent,
      failed: copy.failed,
      test_dispute: copy.testChargeback,
      reauth: copy.reconnect,
      changed_since_approval: copy.changed,
      not_open: copy.closed,
      unauthorized: copy.sessionExpired,
      not_ready: copy.notReady,
      not_sendable: copy.notSendable,
      merchant_evidence_staged: copy.evidenceInStripe,
      merchant_answered_inquiry: copy.evidenceInStripe,
      too_many_pages: copy.tooManyPages,
      stripe_rejected: copy.stripeRejected
    } : {};
    const base = {
      already_filed: copy.alreadySent,
      in_progress: copy.inProgress,
      past_deadline: copy.pastDeadline,
      too_large: copy.tooLarge,
      card_number_found: copy.cardNumber,
      unsupported_claim: copy.unsupportedClaim,
      // An attached file we could not read, or files too long to file together
      // (approved-letter.ts). On Woo the route's own too_many_pages is ours; on
      // Stripe that code is Stripe's refusal, so ours arrives as too_many_pages_files.
      bad_image: EXHIBIT_UPLOAD_COPY.sendBadFile,
      too_many_pages_files: EXHIBIT_UPLOAD_COPY.sendTooManyPages,
      too_many_pages: EXHIBIT_UPLOAD_COPY.sendTooManyPages,
      // The plugin's own WP_Error codes, which arrive as `code`, not `error`.
      representments_not_open: copy.closed,
      representments_card_number: copy.cardNumber,
      // A file that is not a JPEG or PNG: the plugin sent nothing.
      representments_file_refused: EXHIBIT_UPLOAD_COPY.sendBadFile,
      rest_cookie_invalid_nonce: copy.sessionExpired
    };
    return { ...base, ...extra };
  }
  function WooSend({ api, buildForm, onProgress, channel = "woo", flow = false }) {
    const copy = channel === "stripe" ? STRIPE_SEND_COPY : WOO_SEND_COPY;
    const MESSAGES = messagesFor(copy);
    const [status, setStatus] = (0, import_react15.useState)({ phase: "idle" });
    const sentWith = (sentAt) => {
      onProgress?.("sent", typeof sentAt === "string" ? sentAt : void 0);
      setStatus({ phase: "sent" });
    };
    async function unknown() {
      if (channel !== "stripe") return setStatus({ phase: "error", message: copy.failed });
      try {
        const form = buildForm();
        const res = await api.fetch(`${api.base}/file/status`, { method: "POST", body: form });
        const body = await res.json().catch(() => ({}));
        if (res.ok) return sentWith(body.sentAt);
        if (body.error === "not_confirmed") return setStatus({ phase: "error", message: MESSAGES.not_confirmed });
      } catch {
      }
      setStatus({ phase: "error", message: MESSAGES.maybe_sent });
    }
    async function send(confirmDraft = false) {
      setStatus({ phase: "sending" });
      let res;
      try {
        const form = buildForm();
        if (confirmDraft) form.set("confirmDraft", "1");
        res = await api.fetch(`${api.base}/file`, { method: "POST", body: form });
      } catch {
        return unknown();
      }
      const body = await res.json().catch(() => null);
      if (res.ok) return sentWith(body?.sentAt);
      if (!body) return unknown();
      const { error, code, reason, message } = body;
      if (channel === "woo" && code === "representments_not_confirmed") return setStatus({ phase: "unconfirmed" });
      if (channel === "woo" && code === "representments_has_draft") return setStatus({ phase: "draft" });
      if (channel === "woo" && code === "representments_submit_refused") {
        return typeof message === "string" && message.trim() ? setStatus({ phase: "error", message: message.trim() }) : setStatus({ phase: "unconfirmed" });
      }
      if (error === "not_approved") {
        onProgress?.("held");
        return setStatus({ phase: "held" });
      }
      const named = error === "card_number_found" && reason ? reason : void 0;
      const known = named ?? MESSAGES[error ?? code ?? ""];
      if (known) return setStatus({ phase: "error", message: known });
      return unknown();
    }
    if (status.phase === "sent") return /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("p", { className: "rr-fight-note", children: copy.sent });
    if (status.phase === "held") return /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("p", { className: "rr-fight-note", children: copy.heldAtSend });
    if (status.phase === "unconfirmed") return /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("p", { className: flow ? "s16-plain" : "rr-fight-note", children: WOO_SEND_COPY.unconfirmed });
    if (status.phase === "sending") return /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("p", { className: "rr-fight-note", children: copy.sending });
    if (status.phase === "draft") {
      return flow ? /* @__PURE__ */ (0, import_jsx_runtime23.jsxs)(import_jsx_runtime23.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("p", { className: "s16-plain", children: WOO_DRAFT_COPY.hasDraft }),
        /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("button", { type: "button", className: "s16-pri s16-wide s16-gap", onClick: () => send(true), children: WOO_DRAFT_COPY.sendAnyway }),
        /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("button", { type: "button", className: "s16-textlink", onClick: () => setStatus({ phase: "idle" }), children: copy.confirmBack })
      ] }) : /* @__PURE__ */ (0, import_jsx_runtime23.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("p", { className: "rr-fight-note", children: WOO_DRAFT_COPY.hasDraft }),
        /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("button", { type: "button", className: "rr-btn rr-btn-purple", onClick: () => send(true), children: WOO_DRAFT_COPY.sendAnyway }),
        /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("button", { type: "button", className: "rr-btn", onClick: () => setStatus({ phase: "idle" }), children: copy.confirmBack })
      ] });
    }
    if (flow && status.phase === "confirming") {
      return /* @__PURE__ */ (0, import_jsx_runtime23.jsxs)(import_jsx_runtime23.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("p", { className: "s16-plain", children: copy.flowConfirm }),
        /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("button", { type: "button", className: "s16-pri s16-wide s16-gap", onClick: () => send(), children: copy.flowConfirmYes }),
        /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("button", { type: "button", className: "s16-textlink", onClick: () => setStatus({ phase: "idle" }), children: copy.confirmBack })
      ] });
    }
    if (flow) {
      return /* @__PURE__ */ (0, import_jsx_runtime23.jsxs)(import_jsx_runtime23.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("p", { className: "s16-plain", children: copy.flowNote }),
        /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("button", { type: "button", className: "s16-pri s16-wide s16-gap", onClick: () => setStatus({ phase: "confirming" }), children: copy.flowButton }),
        status.phase === "error" && /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("p", { className: "s16-plain", children: status.message })
      ] });
    }
    if (status.phase === "confirming") {
      return /* @__PURE__ */ (0, import_jsx_runtime23.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("p", { className: "rr-fight-note", children: copy.confirm }),
        /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("button", { type: "button", className: "rr-btn rr-btn-purple", onClick: () => send(), children: copy.confirmYes }),
        /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("button", { type: "button", className: "rr-btn", onClick: () => setStatus({ phase: "idle" }), children: copy.confirmBack })
      ] });
    }
    return /* @__PURE__ */ (0, import_jsx_runtime23.jsxs)(import_jsx_runtime23.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("button", { type: "button", className: "rr-btn rr-btn-purple", onClick: () => setStatus({ phase: "confirming" }), children: copy.button }),
      status.phase === "error" && /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("p", { className: "rr-fight-note", children: status.message })
    ] });
  }

  // src/app/radar/_components/fight/ResultPanel.tsx
  var import_jsx_runtime24 = __toESM(require_jsx_runtime());
  function LetterDownload({
    disputeId,
    letterId,
    checklist,
    channel = "shopify",
    onProgress,
    placed = false,
    filled = false,
    flow = false
  }) {
    const exhibits = exhibitFiles(checklist);
    const [files, setFiles] = (0, import_react16.useState)({});
    const [status, setStatus] = (0, import_react16.useState)({ phase: "idle" });
    const [placeStatus, setPlaceStatus] = (0, import_react16.useState)({ phase: "idle" });
    const api = { get base() {
      return fightApi(channel).base;
    }, fetch: (u, i) => fightApi(channel).fetch(u, i) };
    const copy = fightCopy(channel);
    function buildForm() {
      const attached = exhibits.flatMap((exhibit) => {
        const file = files[exhibit.label];
        return file ? [{ label: exhibit.label, file }] : [];
      });
      return letterForm({ disputeId: disputeId ?? "", letterId, exhibits: attached });
    }
    const EXPLAINED = /* @__PURE__ */ new Set(["past_due", "already_filed", "test_dispute", "too_large", "too_many_pages", "bad_image", "unsupported_claim", "card_number_found"]);
    function placeErrorCopy(error) {
      switch (error) {
        case "past_due":
          return copy.placePastDue;
        case "already_filed":
          return copy.placeAlreadyFiled;
        case "test_dispute":
          return copy.placeTestDispute;
        case "too_large":
          return copy.downloadTooLarge;
        case "too_many_pages":
          return copy.downloadTooManyPages;
        case "bad_image":
          return copy.downloadBadImage;
        case "unsupported_claim":
          return copy.placeUnsupportedClaim;
        default:
          return copy.placeFailed;
      }
    }
    async function place() {
      setPlaceStatus({ phase: "placing" });
      try {
        const form = buildForm();
        const res = await api.fetch(`${api.base}/place`, { method: "POST", body: form });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          const { error, reason } = body;
          if (!error || !EXPLAINED.has(error)) {
            captureMessage("fight-place-unexplained", {
              level: "warning",
              extra: { status: res.status, error: typeof error === "string" ? error : null, disputeId: disputeId ?? null }
            });
          }
          setPlaceStatus({ phase: "error", message: error === "card_number_found" ? reason ?? copy.cardNumber : placeErrorCopy(error) });
          return;
        }
        if (body.alreadyPlaced) {
          setPlaceStatus({ phase: "already" });
          onProgress?.("placed");
          return;
        }
        setPlaceStatus({ phase: "placed" });
        onProgress?.("placed");
      } catch (err) {
        captureException(err, { tags: { route: "fight-place" }, extra: { disputeId: disputeId ?? null } });
        setPlaceStatus({ phase: "error", message: copy.placeFailed });
      }
    }
    async function download() {
      setStatus({ phase: "downloading" });
      try {
        const form = buildForm();
        const res = await api.fetch(`${api.base}/letter`, { method: "POST", body: form });
        if (!res.ok) {
          if (res.status === 409) {
            setStatus({ phase: "withdrawn" });
          } else if (res.status === 403 && "refusedAtDownload" in copy && (await res.json().catch(() => ({}))).error === "not_approved") {
            setStatus({ phase: "error", message: copy.refusedAtDownload });
            onProgress?.("held");
          } else if (res.status === 413) {
            const body = await res.json().catch(() => ({}));
            setStatus({ phase: "error", message: body.error === "too_many_pages" ? copy.downloadTooManyPages : copy.downloadTooLarge });
          } else if (res.status === 422) {
            const body = await res.json().catch(() => ({}));
            const message = body.error === "card_number_found" ? body.reason ?? copy.cardNumber : copy.downloadBadImage;
            setStatus({ phase: "error", message });
          } else {
            setStatus({ phase: "error", message: copy.downloadFailed });
          }
          return;
        }
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "response.pdf";
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        setStatus({ phase: "idle" });
      } catch {
        setStatus({ phase: "error", message: copy.downloadFailed });
      }
    }
    if (status.phase === "withdrawn") {
      return /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { className: "rr-fight-note", children: copy.changedSinceApproval });
    }
    return /* @__PURE__ */ (0, import_jsx_runtime24.jsxs)("div", { className: "rr-fight-download", children: [
      /* @__PURE__ */ (0, import_jsx_runtime24.jsx)(ExhibitUploads, { exhibits, onChange: (label, file) => setFiles((cur) => ({ ...cur, [label]: file })) }),
      (channel === "woo" || channel === "stripe") && /* @__PURE__ */ (0, import_jsx_runtime24.jsx)(WooSend, { api, buildForm, onProgress, channel, flow }),
      channel === "shopify" && !(placed && placeStatus.phase === "idle") && /* @__PURE__ */ (0, import_jsx_runtime24.jsxs)(import_jsx_runtime24.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime24.jsx)(
          "button",
          {
            type: "button",
            className: "rr-btn rr-btn-purple",
            onClick: place,
            disabled: placeStatus.phase === "placing",
            children: copy.placeButton
          }
        ),
        placeStatus.phase === "placing" && /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { className: "rr-fight-note", children: copy.placing }),
        placeStatus.phase === "placed" && /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { className: "rr-fight-note", children: copy.placed }),
        placeStatus.phase === "already" && /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { className: "rr-fight-note", children: copy.placeAlready }),
        placeStatus.phase === "error" && /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { className: "rr-fight-note", children: placeStatus.message })
      ] }),
      flow ? null : /* @__PURE__ */ (0, import_jsx_runtime24.jsxs)(import_jsx_runtime24.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime24.jsx)(
          "button",
          {
            type: "button",
            className: "rr-btn rr-btn-purple",
            onClick: download,
            disabled: status.phase === "downloading",
            "data-cta": filled ? void 0 : "secondary",
            children: copy.downloadButton
          }
        ),
        status.phase === "downloading" && /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { className: "rr-fight-note", children: copy.downloading }),
        status.phase === "error" && /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { className: "rr-fight-note", children: status.message })
      ] })
    ] });
  }
  function ResultPanel({
    result,
    disputeId,
    dueBy,
    channel = "shopify",
    onProgress,
    placed = false,
    pastDue = false,
    openQuestions = true,
    downloadFilled = false,
    flow = false
  }) {
    const copy = fightCopy(channel);
    switch (result.state) {
      case "not_open":
        return /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { className: "rr-fight-note", children: copy.notOpen });
      case "submitted":
        return /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { className: "rr-fight-note", children: copy.submitted });
      case "disagree":
        return /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { className: "rr-fight-note", children: copy.disagree });
      case "missing_dispute":
        return /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { className: "rr-fight-note", children: copy.missingDispute });
      case "invalid":
        return /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { className: "rr-fight-note", children: copy.invalid });
      case "stale":
        return /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { className: "rr-fight-note", children: copy.stale });
      case "gone":
        return /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { className: "rr-fight-note", children: copy.gone });
      case "missing_business":
        return /* @__PURE__ */ (0, import_jsx_runtime24.jsxs)("p", { className: "rr-fight-note", children: [
          copy.missingBusinessPrefix,
          result.fields.map((f2) => businessFieldLabel(f2)).join(", "),
          "."
        ] });
      case "no_letter":
        return /* @__PURE__ */ (0, import_jsx_runtime24.jsxs)("div", { className: "rr-fight-note", children: [
          /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { children: copy.noLetterHeading }),
          /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { children: copy.noLetterBody })
        ] });
      case "pending_review": {
        const due = formatDueDate(dueBy, true);
        return /* @__PURE__ */ (0, import_jsx_runtime24.jsxs)(import_jsx_runtime24.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { className: "rr-fight-note", children: copy.pendingReview }),
          due ? /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { className: "rr-fight-note", children: copy.pendingDue(due) }) : null
        ] });
      }
      case "rejected":
        return /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { className: "rr-fight-note", children: !openQuestions && "rejectedNoQuestions" in copy ? copy.rejectedNoQuestions : copy.rejected });
      case "letter":
        if (flow && channel !== "shopify") {
          return /* @__PURE__ */ (0, import_jsx_runtime24.jsxs)(import_jsx_runtime24.Fragment, { children: [
            result.updatePending ? /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { className: "s16-plain", children: copy.updatePending }) : null,
            !result.updatePending && result.answersChanged ? /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { className: "s16-plain", children: copy.answersChanged }) : null,
            /* @__PURE__ */ (0, import_jsx_runtime24.jsx)(LetterDownload, { disputeId, letterId: result.letterId, checklist: result.checklist, channel, onProgress, placed, filled: downloadFilled, flow: true })
          ] });
        }
      case "letter":
        return /* @__PURE__ */ (0, import_jsx_runtime24.jsxs)("div", { className: "rr-fight-letter", children: [
          /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("h3", { children: copy.letterHeading }),
          !result.updatePending ? /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { className: "rr-fight-note", children: copy.approvedStatus }) : null,
          result.updatePending ? /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { className: "rr-fight-note", children: copy.updatePending }) : null,
          !result.updatePending && result.answersChanged ? /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { className: "rr-fight-note", children: copy.answersChanged }) : null,
          result.letterText.trim() ? /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("div", { className: "rep-lettertext", children: result.letterText }) : null,
          channel !== "shopify" || placed && !pastDue ? /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { children: copy.fileNote }) : null,
          result.checklist.steps.length > 0 && !(flow && channel === "shopify") && /* @__PURE__ */ (0, import_jsx_runtime24.jsxs)("div", { className: "rr-fight-checklist", children: [
            /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("h4", { children: copy.checklistHeading }),
            result.checklist.intro ? /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { children: result.checklist.intro }) : null,
            /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("h5", { children: result.checklist.uploadHeading }),
            result.checklist.letterPlacement ? /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { children: result.checklist.letterPlacement }) : null,
            /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("ol", { children: result.checklist.steps.map((step, i) => /* @__PURE__ */ (0, import_jsx_runtime24.jsxs)("li", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { children: /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("strong", { children: step.slot }) }),
              /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("ul", { children: step.files.map((f2, j) => /* @__PURE__ */ (0, import_jsx_runtime24.jsxs)("li", { children: [
                /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("strong", { children: f2.label }),
                ": ",
                f2.description,
                f2.why ? /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { children: f2.why }) : null,
                f2.ifHeld ? /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { children: f2.ifHeld }) : null
              ] }, j)) }),
              /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("p", { children: step.instruction })
            ] }, i)) }),
            result.checklist.limits.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("ul", { children: result.checklist.limits.map((limit, i) => /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("li", { children: limit }, i)) })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime24.jsx)(LetterDownload, { disputeId, letterId: result.letterId, checklist: result.checklist, channel, onProgress, placed, filled: downloadFilled })
        ] });
      default: {
        const _exhaustive = result;
        return null;
      }
    }
  }

  // src/app/radar/_components/fight/fight-screen.ts
  init_define_process_env();
  function utcDate(value) {
    if (!value) return null;
    const ms2 = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00Z` : value);
    return Number.isNaN(ms2) ? null : new Date(ms2);
  }
  var iso = (d) => d.toISOString().slice(0, 10);
  function isPastDue(dueBy, now) {
    const due = utcDate(dueBy);
    return !!due && iso(due) < iso(now);
  }

  // src/app/radar/_components/fight/FightFlow.tsx
  var import_jsx_runtime25 = __toESM(require_jsx_runtime());
  var RETRYABLE = /* @__PURE__ */ new Set(["stale", "missing_dispute"]);
  var USD23 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var usd2 = (cents) => USD23.format(cents / 100);
  function marloRow2(c, sent) {
    return {
      amount: usd2(c.amountCents),
      amountCents: c.amountCents,
      reason: c.reason,
      network: c.network,
      ref: c.ref,
      inquiry: c.reason === "Inquiry",
      date: c.dueDate,
      dueBy: c.dueBy,
      daysLabel: sent ? null : c.daysLabel,
      time: marloTime(c.dueBy, c.timeZone),
      verdict: c.verdict,
      blocked: c.blocked != null,
      unchecked: false
    };
  }
  var PLATFORM2 = PLATFORM_NAME;
  var TICK = /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("svg", { className: "s16-tk", viewBox: "0 0 24 24", "aria-hidden": true, children: /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("path", { d: "M5 12.5l4.5 4.5L19 7.5" }) });
  function finishCopy(channel, o) {
    const result = "The result will show here when the bank decides.";
    if (channel !== "shopify") return { big: o.sentAt ? sentLine(o.sentAt, o.timeZone) : "Sent to the bank.", sub: result };
    return { big: "Your response is on the chargeback in Shopify.", sub: `${o.dueDate ? `Shopify sends it to the bank by ${o.dueDate}. ` : ""}${result}` };
  }
  function sendLabel(channel) {
    return channel === "shopify" ? fightCopy("shopify").placeButton : "Send";
  }
  function sendNote(channel) {
    if (channel === "woo") return "This goes to the bank through WooCommerce.";
    if (channel === "shopify") return "This goes on the chargeback in Shopify, and Shopify sends it to the bank.";
    return "This goes to the bank through Stripe.";
  }
  function visiblePrefix(basePath, pathname) {
    const short = basePath.startsWith("/radar/") ? basePath.slice("/radar".length) : null;
    if (short && (pathname === short || pathname.startsWith(`${short}/`))) return short;
    return basePath;
  }
  function browserZone() {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
    } catch {
      return "";
    }
  }
  function notReady(session, asking, platform, dueDate) {
    if (!session) return "Getting this chargeback ready\u2026";
    if (session.blocked.length > 0) {
      return `We can\u2019t read this chargeback\u2019s reason code from ${platform} yet, so we can\u2019t prepare a response. Respond in ${platform}${dueDate ? ` before ${dueDate}` : ""}.`;
    }
    if (session.ready) return null;
    const open = asking.filter((q) => !q.answered && !q.optional).length;
    if (open === 0) return "Some answers changed what we need to ask. Go back to the questions, then prepare your response.";
    return `Answer the ${open} ${open === 1 ? "question" : "questions"} still open, then prepare your response.`;
  }
  var twoChoice = (q) => q.shape === "choice" && (q.choices?.length ?? 0) === 2 && !q.choices.some((c) => c.needs?.length || c.fields?.length);
  function FightFlow({ c, channel, orderWord, next, basePath, now, fixture, startStep = 1, onSent, onHoldChange, gates = { usd: false, zone: false } }) {
    const [step, setStep] = (0, import_react17.useState)(Math.min(5, Math.max(1, startStep)));
    const [qi, setQi] = (0, import_react17.useState)(0);
    const [session, setSession] = (0, import_react17.useState)(fixture ? { blocked: [], missingBusiness: [], questions: fixture.questions, ready: true } : null);
    const [picked, setPicked] = (0, import_react17.useState)(fixture?.answers ?? {});
    const [letter, setLetter] = (0, import_react17.useState)(null);
    const [busy, setBusy] = (0, import_react17.useState)(false);
    const [error, setError] = (0, import_react17.useState)(null);
    const [sentAt, setSentAt] = (0, import_react17.useState)(startStep >= 5 ? now.toISOString() : null);
    const [held, setHeld] = (0, import_react17.useState)(false);
    const [hold2, setHold] = (0, import_react17.useState)(void 0);
    const [holdBusy, setHoldBusy] = (0, import_react17.useState)(false);
    const [holdError, setHoldError] = (0, import_react17.useState)(false);
    const [decideAccept, setDecideAccept] = (0, import_react17.useState)(false);
    const [decideRefund, setDecideRefund] = (0, import_react17.useState)(false);
    const [placed, setPlaced] = (0, import_react17.useState)(false);
    const [bizAsked, setBizAsked] = (0, import_react17.useState)([]);
    const [changed, setChanged] = (0, import_react17.useState)(false);
    const [recheck, setRecheck] = (0, import_react17.useState)(void 0);
    const [prefix, setPrefix] = (0, import_react17.useState)(basePath);
    (0, import_react17.useEffect)(() => {
      if (typeof window !== "undefined") setPrefix(visiblePrefix(basePath, window.location.pathname));
    }, [basePath]);
    const [readEvidence, setReadEvidence] = (0, import_react17.useState)(null);
    const copy = fightCopy(channel);
    const api = { get base() {
      return fightApi(channel).base;
    }, fetch: (u, i) => fightApi(channel).fetch(u, i) };
    (0, import_react17.useEffect)(() => {
      if (fixture) return;
      let cancelled = false;
      (async () => {
        try {
          const res = await api.fetch(disputeUrl(api.base, c.id));
          const body2 = await res.json();
          if (cancelled || !res.ok) {
            if (!cancelled) setError("This chargeback couldn't load. Try again in a moment.");
            return;
          }
          if (body2.state === "submitted") {
            setStep(5);
            setSentAt(null);
            return;
          }
          if (typeof body2.hold === "boolean") {
            setHold(body2.hold);
            onHoldChange?.(c.id, body2.hold);
          }
          setDecideAccept(body2.decideAccept === true);
          setDecideRefund(body2.decideRefund === true);
          setPlaced(body2.placed === true);
          if (body2.recheck !== void 0) setRecheck(body2.recheck);
          if (body2.session) {
            setSession(body2.session);
            const savedChoices = Object.fromEntries((body2.session.questions ?? []).filter((q) => q.answered && q.saved?.choice).map((q) => [q.id, q.saved.choice]));
            setPicked((cur) => ({ ...savedChoices, ...cur }));
            setBizAsked(body2.session.missingBusiness ?? []);
          }
          if (body2.letter) {
            setLetter(body2.letter);
            setStep((s) => s === 1 ? 4 : s);
          }
        } catch {
          if (!cancelled) setError("This chargeback couldn't load. Try again in a moment.");
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [c.id]);
    (0, import_react17.useEffect)(() => {
      if (fixture || c.evidence.length > 0 || channel === "woo") return;
      let cancelled = false;
      const url = `/radar/api/${channel === "stripe" ? "workspace/" : ""}dispute-evidence?disputeId=${encodeURIComponent(c.storedId ?? c.id)}`;
      (async () => {
        try {
          const res = channel === "stripe" ? await fetch(url, { credentials: "include" }) : await authedFetch(url);
          if (!res.ok) return;
          const body2 = await res.json();
          if (!cancelled && body2.readiness) setReadEvidence(body2.readiness.elements);
        } catch {
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [c.id, c.evidence.length, channel, fixture]);
    const questions = session?.questions ?? [];
    const bizQuestions = businessQuestions(bizAsked, session?.missingBusiness ?? []);
    const asking = [...bizQuestions, ...questions];
    const answeredIds = /* @__PURE__ */ new Set([...questions.filter((q) => q.answered).map((q) => q.id), ...fixture ? Object.keys(picked).filter((id) => !isBusinessQuestion(id)) : []]);
    const answered2 = questions.filter((q) => answeredIds.has(q.id)).length;
    const helps = (q) => answeredIds.has(q.id) && answerHelps(q, picked[q.id]);
    const helped = questions.filter(helps).length;
    const rows = (0, import_react17.useMemo)(() => fightEvidence(c.evidence.length > 0 ? c.evidence : readEvidence ?? [], { channel, deliveredAt: c.deliveredAt }), [c, channel, readEvidence]);
    const covers = new Map(questions.filter((q) => q.covers).map((q) => [q.covers, q]));
    const coverMode = covers.size > 0;
    const fromAnswer = (r) => {
      const q = r.state === "missing" ? covers.get(r.id) : void 0;
      if (q) return helps(q) ? "yes" : answeredIds.has(q.id) ? "no" : "open";
      if (!coverMode && r.state === "missing" && questions.some((lq) => (QUESTION_FILLS[lq.id] ?? []).includes(r.id) && answeredIds.has(lq.id) && answerFills(picked[lq.id]))) return "yes";
      return null;
    };
    const meter = coverMode ? { got: rows.filter((r) => r.state === "found" || fromAnswer(r) === "yes").length, total: rows.length } : fightMeter(rows, { asked: questions.length, answered: helped });
    const sent = step === 5;
    const late = !sent && c.urgent;
    async function answer(q, a, label) {
      if (isBusinessQuestion(q.id)) return saveBusiness(q, a);
      if (label) setPicked((cur) => ({ ...cur, [q.id]: label }));
      if (fixture) return;
      try {
        const res = await api.fetch(`${api.base}/answer`, { method: "POST", body: JSON.stringify(answerBody({ disputeId: c.id, questionId: q.id, answer: a })) });
        if (!res.ok) {
          const refused = res.status === 422 ? await res.json().catch(() => null) : null;
          setError(typeof refused?.message === "string" ? refused.message : copy.saveFailed);
          return;
        }
        setSession(await res.json());
        setChanged(true);
        staleLetter();
        setError(null);
      } catch {
        setError(copy.saveFailed);
      }
    }
    async function saveHold(want) {
      if (holdBusy) return;
      setHoldBusy(true);
      setHoldError(false);
      try {
        const res = await api.fetch(`${api.base}/dispute`, { method: "POST", body: JSON.stringify(holdBody({ disputeId: c.id, hold: want })) });
        const saved = res.ok ? (await res.json()).hold : void 0;
        if (typeof saved === "boolean") {
          setHold(saved);
          onHoldChange?.(c.id, saved);
        } else setHoldError(true);
      } catch {
        setHoldError(true);
      } finally {
        setHoldBusy(false);
      }
    }
    function staleLetter() {
      setLetter((cur) => cur?.state === "letter" && !cur.updatePending ? { ...cur, answersChanged: true, canRebuild: true } : cur);
    }
    async function saveBusiness(q, a) {
      const save = businessFacts(q.id, a);
      if (!save.ok) {
        setError(save.message);
        return;
      }
      try {
        let next2 = null;
        for (const f2 of save.facts) {
          const res = await api.fetch(`${api.base}/business-fact`, { method: "POST", body: JSON.stringify(businessFactBody({ disputeId: c.id, field: f2.field, value: f2.value })) });
          if (!res.ok) {
            setError(copy.saveFailed);
            return;
          }
          next2 = await res.json();
        }
        if (next2) setSession(next2);
        setChanged(true);
        setError(null);
      } catch {
        setError(copy.saveFailed);
      }
    }
    async function build() {
      setBusy(true);
      setError(null);
      try {
        const res = await api.fetch(`${api.base}/build`, { method: "POST", body: JSON.stringify(buildBody(c.id)) });
        if (!res.ok) throw new Error(String(res.status));
        const built = await res.json();
        setLetter(built.state === "letter" && built.answersChanged ? { state: "rejected" } : built);
        setChanged(false);
        setHeld(false);
        setRecheck(void 0);
      } catch {
        setError(copy.buildFailed);
      } finally {
        setBusy(false);
      }
    }
    function finish(at) {
      setSentAt(at);
      setStep(5);
      onSent?.(c.id, at);
    }
    const onProgress = (p, serverAt) => {
      if (p === "held") setHeld(true);
      else finish(serverAt ?? null);
    };
    const back = () => {
      if (step === 3 && qi > 0) setQi(qi - 1);
      else if (step === 4 && asking.length > 0) {
        setStep(3);
        setQi(asking.length - 1);
      } else if (step === 4) setStep(2);
      else setStep(step - 1);
    };
    const forward = () => {
      if (step === 2 && asking.length === 0) setStep(4);
      else if (step === 3 && qi < asking.length - 1) setQi(qi + 1);
      else setStep(step + 1);
    };
    let body;
    let nav;
    const stepFacts = {
      figures: c.fromFigures === true,
      step,
      stepName: fightSteps(channel)[step - 1],
      deadline: step === 1 && c.dueDate ? { date: c.dueDate, time: marloTime(c.dueBy, c.timeZone), daysLabel: c.daysLabel ?? "", amount: usd2(c.amountCents), inquiry: c.reason === "Inquiry" } : null,
      question: null,
      answers: null,
      responseList: false,
      notReady: null,
      blocked: false,
      panel: false
    };
    if (step === 1) {
      body = /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)(import_jsx_runtime25.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("div", { className: "s16-fbig", children: whatHappened(c.reason) }),
        c.dueDate ? /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("div", { className: "s16-frow", children: [
          /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("span", { children: [
            "Respond by ",
            c.dueDate
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("b", { className: late ? "s16-late" : void 0, children: c.daysLabel })
        ] }) : null,
        /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("p", { className: "s16-plain", children: c.dueDate ? c.reason === "Inquiry" ? `If you do nothing by ${c.dueDate}, this can turn into a full chargeback.` : `If you do nothing by ${c.dueDate}, the customer keeps the ${c.amountCents > 0 ? usd2(c.amountCents) : "money"}.` : `If you do nothing, the customer keeps the ${c.amountCents > 0 ? usd2(c.amountCents) : "money"}.` })
      ] });
      nav = /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("button", { type: "button", className: "s16-pri s16-wide", onClick: () => setStep(2), children: "Start" });
    } else if (step === 2) {
      const found = rows.filter((r) => r.state === "found");
      body = /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)(import_jsx_runtime25.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("div", { className: "s16-fbig", children: [
          "We found this in your ",
          channel === "stripe" ? "Stripe account" : "store",
          "."
        ] }),
        found.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("ul", { className: "s16-tl2", children: found.map((r) => /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("li", { children: [
          TICK,
          r.label
        ] }, r.id)) }) : /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("p", { className: "s16-plain0", children: "Nothing yet that the bank looks for on this chargeback." }),
        /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("p", { className: "s16-plain", children: [
          "You don\u2019t need to do anything here.",
          asking.length > 0 ? " We\u2019ll ask you about the rest next." : ""
        ] })
      ] });
      nav = /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("button", { type: "button", className: "s16-pri s16-wide", onClick: forward, children: "Next" });
    } else if (step === 3 && asking[qi]) {
      const q = asking[qi];
      const biz = isBusinessQuestion(q.id);
      stepFacts.question = { i: String(qi + 1), m: String(asking.length) };
      body = /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)(import_jsx_runtime25.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("div", { className: "s16-qn", children: [
          "Question ",
          qi + 1,
          " of ",
          asking.length
        ] }),
        twoChoice(q) ? /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)(import_jsx_runtime25.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("div", { className: "s16-fbig", children: q.text }),
          /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("div", { className: "s16-yn", children: q.choices.map((ch) => /* @__PURE__ */ (0, import_jsx_runtime25.jsx)(
            "button",
            {
              type: "button",
              "aria-pressed": picked[q.id] === ch.id,
              className: picked[q.id] === ch.id ? "is-on" : void 0,
              onClick: () => answer(q, { choice: ch.id }, ch.id),
              children: ch.label
            },
            ch.id
          )) })
        ] }) : /* @__PURE__ */ (0, import_jsx_runtime25.jsx)(QuestionField, { question: q, initial: q.id === "business:timeZone" ? { timeZone: browserZone() } : void 0, onSave: (a) => answer(q, a, a.choice ?? (Array.isArray(a.ticks) && a.ticks.length === 0 ? "none" : "saved")) }, q.id),
        /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("p", { className: "s16-plain0", children: biz ? "The bank needs this to know who is answering the chargeback. We ask it once." : "Each answer covers something the bank looks for on this kind of chargeback." })
      ] });
      nav = /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("button", { type: "button", className: "s16-pri s16-wide", onClick: forward, children: "Next" });
    } else if (step === 3 || step === 4) {
      const lines = includedLines(orderWord, rows, answered2, 0);
      const rebuild = !fixture && letter?.state === "letter" && letter.answersChanged && letter.canRebuild && !letter.updatePending;
      const sendsHere = !fixture && letter?.state === "letter" && !rebuild && channel !== "shopify";
      const oldHold = letter?.state === "rejected" && !held && recheck != null;
      const recheckClear = oldHold && recheck.blockers.length === 0;
      const recheckBlocked = oldHold && recheck.blockers.length > 0 ? blockedSentence(recheck.blockers, channel) : null;
      const blockedLine = c.blocked ?? recheckBlocked;
      stepFacts.responseList = true;
      stepFacts.answers = answered2 > 0 ? String(answered2) : null;
      stepFacts.blocked = blockedLine != null;
      stepFacts.panel = !fixture && letter != null && !oldHold && !rebuild;
      body = /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)(import_jsx_runtime25.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("div", { className: "s16-fbig", children: "Your response" }),
        /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("p", { className: "s16-plain0", children: sendNote(channel) }),
        /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("ul", { className: "s16-tl2", "data-testid": "fight-included", children: lines.map((t) => /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("li", { children: [
          TICK,
          t
        ] }, t)) }),
        blockedLine ? /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("p", { className: "s16-plain", "data-testid": "fight-blocked", children: blockedLine }) : null,
        held && answered2 < questions.length ? /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("p", { className: "s16-plain", children: "This response needs more from you before it can go. Answer the questions above, then prepare it again." }) : null,
        rebuild ? /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("p", { className: "s16-plain", "data-testid": "fight-answers-changed", children: copy.answersChanged }) : null,
        !fixture && letter && !oldHold && !rebuild ? /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("div", { className: "s16-panel", children: /* @__PURE__ */ (0, import_jsx_runtime25.jsx)(ResultPanel, { result: letter, disputeId: c.id, dueBy: c.dueBy, channel, onProgress, pastDue: isPastDue(c.dueBy, now), openQuestions: answered2 < questions.length, downloadFilled: false, flow: true }) }) : null,
        sendsHere ? null : /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("p", { className: "s16-plain", children: "You can\u2019t change it after sending." })
      ] });
      const retry = letter != null && RETRYABLE.has(letter.state);
      const canPrepare = !letter || retry || rebuild || (letter.state === "rejected" || held) && (changed || recheckClear);
      const why = canPrepare && !busy ? notReady(session, asking, PLATFORM2[channel], c.dueDate) : null;
      const openCount = asking.filter((q) => !q.answered && !q.optional).length;
      const firstOpen = asking.findIndex((q) => !q.answered && !q.optional);
      const shownWhy = !fixture && !(c.blocked && !letter) && canPrepare ? why : null;
      stepFacts.notReady = shownWhy == null ? null : session && session.blocked.length === 0 && !session.ready && openCount > 0 ? { open: openCount } : "other";
      nav = fixture ? /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("button", { type: "button", className: "s16-pri s16-wide", onClick: () => finish(now.toISOString()), children: sendLabel(channel) }) : c.blocked && !letter ? /* @__PURE__ */ (0, import_jsx_runtime25.jsx)(Link, { className: "s16-sec s16-wide", href: `${prefix}/decide`, children: "Back to all chargebacks" }) : !canPrepare ? letter?.state === "rejected" || held ? /* @__PURE__ */ (0, import_jsx_runtime25.jsx)(Link, { className: "s16-sec s16-wide", href: `${prefix}/decide`, children: "Back to all chargebacks" }) : null : /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)(import_jsx_runtime25.Fragment, { children: [
        why ? /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("p", { className: "s16-plain0", "data-testid": "fight-not-ready", children: why }) : null,
        why && firstOpen >= 0 ? /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("button", { type: "button", className: "s16-textlink", onClick: () => {
          setStep(3);
          setQi(firstOpen);
        }, children: [
          "Go to question ",
          firstOpen + 1
        ] }) : null,
        /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("button", { type: "button", className: "s16-pri s16-wide", onClick: build, disabled: busy || why !== null, children: busy ? "Preparing your response\u2026" : "Prepare my response" })
      ] });
    } else {
      const done = finishCopy(channel, { sentAt, dueDate: c.dueDate, timeZone: c.timeZone });
      body = /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)(import_jsx_runtime25.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("div", { className: "s16-sent", children: [
          /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("div", { className: "s16-dotb", "aria-hidden": true }),
          /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("div", { className: "s16-fbig", "data-testid": "fight-sent", children: done.big }),
          /* @__PURE__ */ (0, import_jsx_runtime25.jsx)(Brush, {})
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("p", { className: "s16-plain0", children: done.sub })
      ] });
      nav = /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)(import_jsx_runtime25.Fragment, { children: [
        next ? /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)(Link, { className: "s16-pri s16-wide", href: `${prefix}/fight/${encodeURIComponent(next.id)}`, children: [
          "Fight ",
          next.ref,
          " next"
        ] }) : null,
        /* @__PURE__ */ (0, import_jsx_runtime25.jsx)(Link, { className: "s16-sec s16-wide", href: `${prefix}/decide`, children: "Back to all chargebacks" })
      ] });
    }
    const shopifyHeld = channel === "shopify";
    const steps = trackerSteps({ openedAt: c.openedAt, dueBy: c.dueBy, respondedAt: shopifyHeld ? null : sentAt, responded: sent && !shopifyHeld, outcome: null, decidedAt: null }, now, c.timeZone);
    return /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("div", { className: "s16-dec", "data-testid": "fight-flow", "data-step": step, children: [
      /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("section", { className: "s16-card s16-fmain", "data-testid": "fight-main", children: [
        /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("div", { className: "s16-flead", children: [
          /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("div", { className: "s16-lab", children: [
            "At stake on ",
            orderWord.toLowerCase(),
            " ",
            c.ref,
            c.amountCents > 0 ? ` \xB7 ${c.reason}` : "",
            /* @__PURE__ */ (0, import_jsx_runtime25.jsx)(ExplainButton, { section: "fight-stake", title: `At stake on ${orderWord.toLowerCase()} ${c.ref}` })
          ] }),
          c.amountCents > 0 ? /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)(import_jsx_runtime25.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("div", { className: "s16-big", "data-testid": "fight-stake", children: usd2(c.amountCents) }),
            /* @__PURE__ */ (0, import_jsx_runtime25.jsx)(Brush, {})
          ] }) : null,
          meter.total > 0 ? /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)(import_jsx_runtime25.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("div", { className: "s16-meter", "aria-hidden": true, children: Array.from({ length: meter.total }, (_, i) => /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("i", { className: i < meter.got ? "is-on" : void 0 }, i)) }),
            /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("div", { className: "s16-mlab", "data-testid": "fight-meter", children: [
              /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("b", { children: [
                meter.got,
                " of ",
                meter.total
              ] }),
              " things the bank looks for",
              !sent && meter.got < meter.total ? ". Your answers can add the rest." : "."
            ] })
          ] }) : null
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime25.jsx)(ExplainSlot, { section: "fight-stake", items: () => fightStake(gates, { figures: c.fromFigures === true, ref: c.ref, amount: c.amountCents > 0 ? usd2(c.amountCents) : null, reason: c.amountCents > 0 ? c.reason : null, meter: meter.total > 0 }) }),
        /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("div", { className: "s16-prog", children: [
          /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("span", { children: [
            "Step ",
            step,
            " of 5"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("span", { children: fightSteps(channel)[step - 1] }),
          /* @__PURE__ */ (0, import_jsx_runtime25.jsx)(ExplainButton, { section: "fight-step", title: `step ${step} of 5` })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime25.jsx)(ExplainSlot, { section: "fight-step", items: () => fightStep(gates, stepFacts) }),
        /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("div", { className: "s16-fw", children: [
          step > 1 && step < 5 ? /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("button", { type: "button", className: "s16-bk", onClick: back, children: "\u2190 Back" }) : /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("span", { className: "s16-bk" }),
          /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("div", { className: "s16-fbody", children: body }, `${step}-${qi}`),
          error ? /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("p", { className: "s16-plain s16-red", role: "alert", children: error }) : null,
          /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("div", { className: "s16-fnav", children: nav })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("section", { className: "s16-card", "data-testid": "fight-side", children: [
        /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("div", { className: "s16-ch", children: [
          /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("h2", { className: "s16-ct", children: [
              orderWord,
              " ",
              c.ref
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("div", { className: "s16-ss", children: [c.reason, c.network].filter(Boolean).join(" \xB7 ") })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime25.jsx)(ExplainButton, { section: "fight-side", title: `${orderWord} ${c.ref}` }),
          /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("span", { className: `s16-dleft${late ? " is-red" : ""}`, children: sent && !shopifyHeld ? "Waiting for the bank" : c.daysLabel ?? "" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime25.jsx)(ExplainSlot, { section: "fight-side", items: () => fightSide(gates, marloRow2(c, sent && !shopifyHeld), { figures: c.fromFigures === true, chance: c.chance != null, evidence: rows.length + (coverMode ? 0 : questions.length) > 0 }) }),
        /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("div", { className: "s16-dl", children: [
          /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("div", { className: "s16-kl", children: "Amount" }),
            /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("div", { className: "s16-v", children: usd2(c.amountCents) })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("div", { className: "s16-kl", children: "Respond by" }),
            /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("div", { className: `s16-v${late ? " s16-late" : ""}`, children: c.dueDate ?? "Not given" })
          ] }),
          c.chance != null ? /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("div", { className: "s16-kl", children: "Average chance for this type" }),
            /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("div", { className: "s16-v", children: [
              Math.round(c.chance * 100),
              "%"
            ] })
          ] }) : null
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("ol", { className: "s16-tl", "aria-label": "Tracker", children: steps.map((s, i) => /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("li", { className: s.state === "done" ? "is-done" : s.state === "missed" ? "is-missed" : void 0, children: [
          /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("b", { children: ["Opened", "Responded", "Decided"][i] }),
          /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("span", { children: s.state === "done" ? s.date ?? "Done" : s.state === "missed" ? "Missed" : "Not yet" })
        ] }, i)) }),
        hold2 !== void 0 && !sent && !placed ? /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("div", { className: "s16-hold", "data-testid": "fight-hold", children: [
          /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("div", { "aria-live": "polite", children: hold2 ? /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("p", { className: "s16-plain0", children: copy.holdOn }) : decideAccept ? /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("p", { className: "s16-plain0", children: copy.decideAcceptOn }) : decideRefund ? /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("p", { className: "s16-plain0", children: copy.decideRefundOn }) : null }),
          /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("button", { type: "button", className: "s16-textlink", onClick: () => saveHold(!hold2), "aria-busy": holdBusy, children: hold2 ? copy.holdUndo : copy.holdButton }),
          holdError ? /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("p", { className: "s16-plain0 s16-red", role: "alert", children: copy.saveFailed }) : null
        ] }) : null,
        rows.length + (coverMode ? 0 : questions.length) > 0 ? /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)(import_jsx_runtime25.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("div", { className: "s16-ch s16-evh", children: /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("h3", { className: "s16-ct", children: "Evidence the bank looks for" }) }),
          /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("ul", { className: "s16-ev", "data-testid": "fight-evidence", children: [
            rows.map((r) => {
              const a = fromAnswer(r);
              if (a === "yes") return /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("li", { children: [
                /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("span", { children: r.label }),
                /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("span", { className: "s16-found", children: "From your answer" })
              ] }, r.id);
              if (a === "open") return /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("li", { children: [
                /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("span", { children: r.label }),
                /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("span", { className: "s16-mutev", children: "Not answered yet" })
              ] }, r.id);
              return /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("li", { children: [
                /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("span", { children: r.label }),
                /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("span", { className: r.state === "found" ? "s16-found" : "s16-red", children: evidenceMark(r.state === "found") })
              ] }, r.id);
            }),
            coverMode ? null : questions.map((q) => /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("li", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("span", { children: q.text }),
              /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("span", { className: helps(q) ? "s16-found" : "s16-mutev", children: !answeredIds.has(q.id) ? "Not answered yet" : helps(q) ? "From your answer" : "Answered" })
            ] }, `q-${q.id}`))
          ] })
        ] }) : null
      ] })
    ] });
  }

  // src/app/radar/_components/fight/fight-cases.ts
  init_define_process_env();
  function fightCases(bundle, channel) {
    const m = buildModel(bundle, channel);
    const all = bundle.disputes ?? bundle.openDisputes ?? [];
    return m.open.map((r) => ({
      id: r.id,
      ref: r.ref,
      amountCents: r.amountCents,
      reason: r.reason,
      network: r.network ?? null,
      dueBy: r.dueBy,
      dueDate: r.dueDate,
      days: r.days,
      daysLabel: r.daysLabel,
      urgent: r.urgent,
      openedAt: r.openedAt,
      chance: r.chance,
      verdict: r.verdict,
      blocked: r.blocked,
      timeZone: m.timeZone,
      fromFigures: true,
      evidence: bundle.evidence?.[r.id]?.elements ?? [],
      deliveredAt: all.find((d) => d.id === r.id)?.deliveredAt ?? null
    }));
  }
  function caseFromListItem(d, now, timeZone) {
    const tz = normalizeTimeZone(timeZone);
    const dl = daysLeft(d.dueBy, now, tz);
    return {
      id: d.id,
      ref: caseRef("CB", d.id),
      amountCents: d.amountMinor,
      reason: reasonGroup({ status: "open", category: /fraud|not authori|unrecogni/i.test(reasonLabel(d.reasonCode)) ? "fraud" : "non_fraud", reasonCode: d.reasonCode }),
      network: null,
      dueBy: d.dueBy,
      dueDate: shortDate(d.dueBy, tz),
      days: dl?.days ?? null,
      daysLabel: dl?.label ?? null,
      urgent: dl?.urgent ?? false,
      openedAt: d.openedAt,
      chance: null,
      verdict: null,
      evidence: [],
      deliveredAt: null,
      ...d.livemode === void 0 ? {} : { livemode: d.livemode },
      ...d.hold === void 0 ? {} : { hold: d.hold },
      ...tz ? { timeZone: tz } : {}
    };
  }

  // src/lib/ratio-radar/fight-ids.ts
  init_define_process_env();
  var SHOPIFY_DISPUTE_GID = /^gid:\/\/shopify\/(?:ShopifyPayments)?Dispute\/(\d+)$/;
  var STRIPE_DISPUTE_ID = /^(?:dp|du)_[A-Za-z0-9]+$/;
  var WOO_DISPUTE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:(?:dp|du)_[A-Za-z0-9]+$/;
  function shopifyFightId(snapshotDisputeId) {
    const match = SHOPIFY_DISPUTE_GID.exec(snapshotDisputeId);
    return match ? match[1] : null;
  }
  function stripeFightId(snapshotDisputeId) {
    return STRIPE_DISPUTE_ID.test(snapshotDisputeId) ? snapshotDisputeId : null;
  }
  function wooFightId(snapshotDisputeId) {
    return WOO_DISPUTE_ID.test(snapshotDisputeId) ? snapshotDisputeId : null;
  }
  function fightIdFor(channel, snapshotDisputeId) {
    if (channel === "shopify") return shopifyFightId(snapshotDisputeId);
    if (channel === "stripe") return stripeFightId(snapshotDisputeId);
    return wooFightId(snapshotDisputeId);
  }

  // src/app/radar/_components/fight/FightScreen.tsx
  var import_jsx_runtime26 = __toESM(require_jsx_runtime());
  var plural2 = (n, one, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
  function doneLead(channel, word2, ref) {
    if (channel === "shopify") return `${word2} ${ref} is on the chargeback in Shopify.`;
    return `${word2} ${ref} was sent to the bank.`;
  }
  function afterSendLine(next, waiting) {
    if (next) return `The next chargeback to fight is ${next.ref}, due ${next.dueDate ?? "soon"}.`;
    if (waiting === 0) return "No other chargeback is waiting for a response.";
    return `${waiting} other ${waiting === 1 ? "chargeback still needs" : "chargebacks still need"} a response. Decide shows what to do with ${waiting === 1 ? "it" : "them"}.`;
  }
  function FightScreen({
    channel = "shopify",
    basePath = "/radar",
    disputeId,
    fixture,
    bundle
  }) {
    const now = fixture?.asOf ? new Date(fixture.asOf) : /* @__PURE__ */ new Date();
    const [state, setState] = (0, import_react18.useState)(() => fixture ? { phase: "ready", cases: fixture.cases } : { phase: "loading" });
    const [sent, setSent] = (0, import_react18.useState)({});
    const [startStep, setStartStep] = (0, import_react18.useState)(1);
    const [pinned, setPinned] = (0, import_react18.useState)(null);
    const [holds, setHolds] = (0, import_react18.useState)({});
    const orderWord = channel === "stripe" ? "Payment" : "Order";
    (0, import_react18.useEffect)(() => {
      if (!fixture) return;
      const s = Number(new URLSearchParams(window.location.search).get("step"));
      if (s >= 1 && s <= 5) setStartStep(s);
    }, [fixture]);
    (0, import_react18.useEffect)(() => {
      if (fixture) return;
      let cancelled = false;
      const api = fightApi(channel);
      (async () => {
        try {
          const res = await api.fetch(`${api.base}/list`);
          if (cancelled) return;
          if (res.status === 402) return setState({ phase: "plan_required" });
          if (channel === "stripe" && (res.status === 401 || res.status === 403)) return setState({ phase: "signin" });
          if (!res.ok) return setState({ phase: "error", message: "Your chargebacks couldn't load. Try again in a moment." });
          const body = await res.json();
          const held2 = bundle ?? await readBundle(channel);
          if (cancelled) return;
          const known = new Map((held2 ? fightCases(held2, channel) : []).map((c) => [fightIdFor(channel, c.id) ?? c.id, c]));
          const zone = held2?.timeZone;
          const cases2 = body.disputes.filter((d) => !d.submitted).map((d) => {
            const held3 = known.get(d.id);
            return held3 ? { ...held3, id: d.id, ...held3.id === d.id ? {} : { storedId: held3.id }, ...d.livemode === void 0 ? {} : { livemode: d.livemode }, ...d.hold === void 0 ? {} : { hold: d.hold } } : caseFromListItem(d, /* @__PURE__ */ new Date(), zone);
          }).sort((a, b) => (Date.parse(a.dueBy ?? "") || Infinity) - (Date.parse(b.dueBy ?? "") || Infinity) || b.amountCents - a.amountCents);
          setState({ phase: "ready", cases: cases2 });
        } catch {
          if (!cancelled) setState({ phase: "error", message: "Your chargebacks couldn't load. Try again in a moment." });
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [channel]);
    if (state.phase === "plan_required") return /* @__PURE__ */ (0, import_jsx_runtime26.jsx)(FightSoon, { basePath });
    if (state.phase === "signin") return /* @__PURE__ */ (0, import_jsx_runtime26.jsx)(StripeSignIn, {});
    const cases = state.phase === "ready" ? state.cases : [];
    const toFight = cases.filter((c) => (c.verdict == null || c.verdict === "Fight") && !sent[c.id] && !(holds[c.id] ?? c.hold === true));
    const wanted = disputeId && !fixture ? fightIdFor(channel, disputeId) ?? disputeId : disputeId;
    const asked = wanted && state.phase === "ready" && !cases.some((c) => c.id === wanted) ? caseFromListItem({ id: wanted, amountMinor: 0, currency: "USD", reasonCode: "", openedAt: null, dueBy: null, submitted: false }, now) : null;
    const sel = asked ?? cases.find((c) => c.id === (pinned ?? wanted)) ?? toFight[0] ?? cases[0] ?? null;
    const next = sel ? toFight.find((c) => c.id !== sel.id) ?? null : null;
    const isSent = sel ? !!sent[sel.id] || startStep === 5 : false;
    const due = firstDueLine(toFight);
    const count = `${plural2(toFight.length, "to fight", "to fight")}${due ? ` \xB7 ${due}` : ""}`;
    const held = bundle ? [...bundle.disputes ?? [], ...bundle.openDisputes ?? []] : null;
    const gates = { usd: held != null && held.every((d) => d.currency.toUpperCase() === "USD"), zone: sel?.timeZone !== void 0 };
    const briefExplain = (state2) => ({
      section: "fight-brief",
      items: () => fightBrief({ figures: sel?.fromFigures === true, state: state2, ref: sel?.ref ?? "" })
    });
    return /* @__PURE__ */ (0, import_jsx_runtime26.jsx)(
      AppShell,
      {
        channel,
        connected: true,
        active: "fight",
        title: "Fight",
        basePath,
        monthScope: fixture?.scope,
        modeLabel: modeLabel(sel),
        actions: state.phase === "ready" ? /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("span", { className: "rep-period", "data-testid": "fight-count", children: count }) : void 0,
        children: /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)("div", { className: "s16", "data-testid": "stage-a-fight", children: [
          state.phase === "loading" ? /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("p", { className: "s16-plain0", children: "Reading your chargebacks\u2026" }) : null,
          state.phase === "error" ? /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("p", { className: "s16-plain0", children: state.message }) : null,
          state.phase === "ready" && !sel ? /* @__PURE__ */ (0, import_jsx_runtime26.jsx)(Brief, { lead: "No open chargebacks need a response." }) : null,
          sel ? /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)(import_jsx_runtime26.Fragment, { children: [
            isSent ? /* @__PURE__ */ (0, import_jsx_runtime26.jsx)(Brief, { lead: doneLead(channel, orderWord, sel.ref), rest: afterSendLine(next, cases.filter((c) => c.id !== sel.id && !sent[c.id]).length), explain: briefExplain("sent") }) : sel.verdict && sel.verdict !== "Fight" ? /* @__PURE__ */ (0, import_jsx_runtime26.jsx)(Brief, { lead: notFightingLead(sel.verdict, sel.ref, sel.amountCents), rest: sel.blocked ?? "You can still send a response if you hold strong evidence.", explain: briefExplain("notFight") }) : /* @__PURE__ */ (0, import_jsx_runtime26.jsx)(Brief, { lead: `${orderWord} ${sel.ref}.`, rest: "Follow the steps below.", urgent: false, explain: briefExplain("fight") }),
            /* @__PURE__ */ (0, import_jsx_runtime26.jsx)(
              FightFlow,
              {
                c: sel,
                channel,
                orderWord,
                next,
                basePath,
                now,
                startStep,
                fixture: fixture ? { questions: fixture.questions[sel.id] ?? [], answers: demoAnswers(fixture.questions[sel.id] ?? [], startStep) } : void 0,
                onSent: (id) => {
                  setPinned(id);
                  setSent((cur) => ({ ...cur, [id]: true }));
                },
                onHoldChange: (id, h) => {
                  setPinned(id);
                  setHolds((cur) => ({ ...cur, [id]: h }));
                },
                gates
              },
              `${sel.id}-${startStep}`
            )
          ] }) : null
        ] })
      }
    );
  }
  function modeLabel(c) {
    if (c?.livemode === false) return "Test mode";
    if (c?.livemode === true) return "Live";
    return null;
  }
  async function readBundle(channel) {
    if (channel === "woo") return null;
    try {
      const res = channel === "stripe" ? await fetch("/radar/api/workspace/dashboard", { credentials: "include" }) : await authedFetch("/radar/api/dashboard");
      if (!res.ok) return null;
      return (await res.json()).bundle ?? null;
    } catch {
      return null;
    }
  }
  function demoAnswers(qs, step) {
    if (step < 3) return {};
    if (step === 3) return qs[0] ? { [qs[0].id]: "yes" } : {};
    return Object.fromEntries(qs.map((q, i) => [q.id, i === 1 ? "no" : "yes"]));
  }

  // src/woo-app/PlansScreen.tsx
  init_define_process_env();
  var import_react21 = __toESM(require_react());

  // src/app/radar/_skin/SkinBand.tsx
  init_define_process_env();
  var import_react19 = __toESM(require_react());
  var import_jsx_runtime27 = __toESM(require_jsx_runtime());
  var Skinned = (0, import_react19.createContext)(false);
  function SkinProvider({ children }) {
    return /* @__PURE__ */ (0, import_jsx_runtime27.jsx)(Skinned.Provider, { value: true, children });
  }
  function useSkinned() {
    return (0, import_react19.useContext)(Skinned);
  }
  function SkinBand({ label, amount, note, facts = [] }) {
    if (!useSkinned()) return null;
    return /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("section", { className: "rep-band", children: [
      amount ? /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { children: [
        label ? /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("p", { className: "rep-band-k", children: label }) : null,
        /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("p", { className: "rep-amount", children: amount })
      ] }) : null,
      facts.map((f2) => /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("p", { className: "rep-band-k", children: f2.label }),
        /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("p", { className: "rep-band-v", children: f2.value })
      ] }, f2.label)),
      note ? /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("p", { className: "rep-band-note", children: note }) : null
    ] });
  }

  // src/woo-app/ConsentScreen.tsx
  init_define_process_env();
  var import_react20 = __toESM(require_react());

  // src/lib/legal/terms-version.ts
  init_define_process_env();
  var TERMS_VERSION = "2026-11-26";

  // src/woo-app/ConsentScreen.tsx
  var import_jsx_runtime28 = __toESM(require_jsx_runtime());
  var SENDS_LINE = "Connecting sends your site address, your email and your WooPayments account id to representments.com, and then your average order value once a day to set your price.";
  var TERMS_URL = "https://representments.com/terms";
  function ConsentScreen({ onConnected, onError }) {
    const [agreed, setAgreed] = (0, import_react20.useState)(false);
    const [code, setCode] = (0, import_react20.useState)("");
    const [busy, setBusy] = (0, import_react20.useState)(false);
    async function connect() {
      if (!agreed || busy) return;
      setBusy(true);
      let res;
      try {
        res = await rest("connect", {
          method: "POST",
          body: JSON.stringify({ referralCode: code, termsVersion: TERMS_VERSION })
        });
      } catch {
        setBusy(false);
        return onError("We could not connect this site. Try again in a moment.");
      }
      setBusy(false);
      if (!res.ok && res.json?.code === "representments_account_changed") {
        return onError("This address is connected under a different WooPayments account. Email hello@representments.com and we will move it for you.");
      }
      if (!res.ok) return onError("We could not connect this site. Try again in a moment.");
      onConnected();
    }
    return /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)("div", { className: "rep-stack", children: [
      /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("p", { className: "rep-mute", children: SENDS_LINE }),
      /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("input", { className: "rep-field", "aria-label": "Partner code", placeholder: "Partner code", value: code, onChange: (e) => setCode(e.target.value) }),
      /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)("label", { className: "rep-consent", children: [
        /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("input", { type: "checkbox", checked: agreed, onChange: (e) => setAgreed(e.target.checked) }),
        " ",
        "I agree to the ",
        /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("a", { href: TERMS_URL, target: "_blank", rel: "noreferrer", children: "terms" }),
        ", and to the result of each chargeback we send a response to being added, without customer details, to the win rates we learn from across stores."
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("button", { type: "button", className: "rep-cta", disabled: !agreed || busy, onClick: connect, children: "Connect this store" })
    ] });
  }

  // src/woo-app/PlansScreen.tsx
  var import_jsx_runtime29 = __toESM(require_jsx_runtime());
  var COPY = {
    headline: "See it. Decide it. Fight it.",
    under: "From the authority on chargeback defense.",
    measure: "A chargeback hygiene check on your store.",
    decide: "We'll tell you when a chargeback isn't worth fighting.",
    fight: "A custom response to every chargeback. Our expertise, built into your store.",
    fairUse: "Fair use applies"
  };
  var STRIPE_HOSTS = /* @__PURE__ */ new Set(["checkout.stripe.com", "billing.stripe.com", "invoice.stripe.com"]);
  function stripeUrlOk(url) {
    if (typeof url !== "string" || !url.startsWith("https://")) return false;
    try {
      const u = new URL(url);
      return u.protocol === "https:" && STRIPE_HOSTS.has(u.hostname) && !u.username && !u.password && !u.port;
    } catch {
      return false;
    }
  }
  var monthly = (n) => `$${n} a month, no commission`;
  function PlansScreen({ quote, read, onChange }) {
    const [annual, setAnnual] = (0, import_react21.useState)(false);
    const [error, setError] = (0, import_react21.useState)(null);
    async function choose(plan) {
      const res = await rest("checkout", {
        method: "POST",
        body: JSON.stringify({ plan, interval: annual ? "annual" : "monthly" })
      });
      if (res.status === 402) return setError("Your card was not charged, so your plan has not changed. Update your card in Cancel or change plan.");
      if (res.ok && res.json.same) return setError("You are already on this plan.");
      if (res.ok && res.json.existing && !res.json.url) return onChange();
      if (!res.ok || !stripeUrlOk(res.json.url)) return setError("We could not open checkout. Try again in a moment.");
      window.location.href = res.json.url;
    }
    async function manage() {
      const res = await rest("portal", { method: "POST", body: "{}" });
      if (!res.ok || !stripeUrlOk(res.json.url)) return setError("We could not open your billing page. Try again in a moment.");
      window.location.href = res.json.url;
    }
    const price = (p) => {
      if (!quote) return `From $${rrMonthlyPriceUsd(p === "decide" ? "standard" : "premium", rrDefaultPriceKey("woo"))} a month, no commission`;
      const q = quote.plans[p];
      return annual ? `$${q.annualUsd} a year, no commission` : monthly(q.monthlyUsd);
    };
    return /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("div", { className: "rep-screen", children: [
      /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("h1", { children: COPY.headline.replace(/\.$/, "") }),
      /* @__PURE__ */ (0, import_jsx_runtime29.jsx)(ExplainButton, { section: "plans", title: "your price" }),
      /* @__PURE__ */ (0, import_jsx_runtime29.jsx)(ExplainSlot, { section: "plans", items: () => quote ? plans({ band: ATV_NAMES[quote.band], decide: `$${quote.plans.decide.monthlyUsd}`, fight: `$${quote.plans.fight.monthlyUsd}` }) : plans({ band: null, decide: `$${rrMonthlyPriceUsd("standard", rrDefaultPriceKey("woo"))}`, fight: `$${rrMonthlyPriceUsd("premium", rrDefaultPriceKey("woo"))}` }) }),
      /* @__PURE__ */ (0, import_jsx_runtime29.jsx)(SkinBand, { note: COPY.under, facts: quote && quote.plan !== "free" ? [{ label: "Your plan", value: quote.plan === "premium" ? "Fight" : "Decide" }] : [] }),
      !read.connected ? /* @__PURE__ */ (0, import_jsx_runtime29.jsx)(ConsentScreen, { onConnected: onChange, onError: setError }) : /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("div", { className: "rep-interval", children: [
        /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("button", { type: "button", "aria-pressed": !annual, onClick: () => setAnnual(false), children: "Monthly" }),
        /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("button", { type: "button", "aria-pressed": annual, onClick: () => setAnnual(true), children: "Annual, 2 months free" })
      ] }),
      read.connected && quote && quote.plan !== "free" ? /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("div", { className: "rep-stack", children: /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("button", { type: "button", className: "rep-ghost", onClick: manage, children: "Cancel or change plan" }) }) : null,
      error ? /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("p", { role: "alert", children: error }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("div", { className: "rep-plan-grid", children: [
        /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("section", { className: "rep-plan", children: [
          /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("h2", { children: "Measure" }),
          /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("p", { className: "rep-price", children: "Free" }),
          /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("p", { children: COPY.measure }),
          /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("p", { children: COPY.fairUse })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("section", { className: "rep-plan", children: [
          /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("h2", { children: "Decide" }),
          /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("p", { className: "rep-price", children: price("decide") }),
          /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("p", { children: COPY.decide }),
          read.connected && quote?.plan !== "standard" ? /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("button", { type: "button", className: quote?.plan === "free" || !quote ? "rep-ghost" : "rep-cta", onClick: () => choose("decide"), children: "Choose Decide" }) : null,
          /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("p", { children: COPY.fairUse })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("section", { className: "rep-plan", children: [
          /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("h2", { children: "Fight" }),
          /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("p", { className: "rep-price", children: price("fight") }),
          /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("p", { children: COPY.fight }),
          read.connected && quote?.plan !== "premium" ? /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("button", { type: "button", className: "rep-cta", onClick: () => choose("fight"), children: "Choose Fight" }) : null,
          /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("p", { children: COPY.fairUse })
        ] })
      ] })
    ] });
  }

  // src/woo-app/SettingsScreen.tsx
  init_define_process_env();
  var import_react22 = __toESM(require_react());
  var import_jsx_runtime30 = __toESM(require_jsx_runtime());
  function SettingsScreen({ read, onChange }) {
    const [error, setError] = (0, import_react22.useState)(null);
    async function disconnect() {
      const res = await rest("disconnect", { method: "POST", body: "{}" });
      if (!res.ok) {
        return setError(
          res.json.code === "representments_plan_active" ? "Cancel your plan first: open Plans and choose Cancel or change plan. Disconnecting now would leave it billing." : "We could not disconnect this store. Try again in a moment."
        );
      }
      onChange();
    }
    return /* @__PURE__ */ (0, import_jsx_runtime30.jsxs)("div", { className: "rep-screen", children: [
      /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("h1", { children: "Settings" }),
      /* @__PURE__ */ (0, import_jsx_runtime30.jsx)(SkinBand, { note: read.paymentsActive ? "Reading chargebacks from WooPayments." : "WooPayments isn't active on this store." }),
      /* @__PURE__ */ (0, import_jsx_runtime30.jsxs)("div", { className: "rep-stack", children: [
        /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("p", { children: read.connected ? "This store is connected to representments.com." : "This store isn't connected. Your free screens work without connecting." }),
        read.connected ? /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("button", { type: "button", className: "rep-ghost", onClick: disconnect, children: "Disconnect" }) : null,
        error && /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("p", { role: "alert", children: error })
      ] })
    ] });
  }

  // src/woo-app/stripe-app-url.ts
  init_define_process_env();
  var STRIPE_APP_URL = "https://marketplace.stripe.com/apps/predispute";

  // src/woo-app/MarloHost.tsx
  init_define_process_env();
  var import_react23 = __toESM(require_react());

  // src/lib/marlo/speak.ts
  init_define_process_env();
  var TOPIC_LINE = { fight: FIXED_LINES.higherFight };
  var DAY_MS2 = 24 * 36e5;
  function marloKey(id) {
    return id.slice(id.lastIndexOf(":") + 1);
  }
  function speakFirst(m, v, o) {
    const out = [];
    if (!v.welcomed) out.push({ kind: "welcome", intro: !v.introduced, ...o.figures === false ? { figures: false } : {} });
    const now = m.now.getTime();
    const toldNow = new Set(o.recall ? v.toldNow ?? [] : []);
    const told = new Set(v.told.filter((id) => !toldNow.has(id)));
    const due = m.open.map((r) => ({ r, at: r.dueBy && !/^\d{4}-\d{2}-\d{2}$/.test(r.dueBy) ? Date.parse(r.dueBy) : NaN })).filter(({ r, at }) => at > now && at - now <= DAY_MS2 && !told.has(marloKey(r.id))).sort((a, b) => a.at - b.at);
    for (const { r } of due) {
      const time = marloTime(r.dueBy, m.timeZone);
      if (m.timeZone === void 0 || time === null || r.dueDate === null) continue;
      const variant = r.stage === "inquiry" ? "dueInquiry" : o.usd ? "dueChargeback" : "dueNotUsd";
      const fight = o.plan === "premium";
      out.push({
        kind: "due",
        id: marloKey(r.id),
        variant,
        slots: { ref: r.ref, time, date: r.dueDate, ...variant === "dueChargeback" ? { amount: o.money(r.amountCents) } : {} },
        button: fight ? FIXED_LINES.dueButtonFight : FIXED_LINES.dueButtonOther,
        // The same links the screen's own row uses (StageAScreens fightHref, decideHref).
        // On Measure Decide is locked, so the chargeback opens in WooPayments.
        href: fight ? `${o.base}/fight/${encodeURIComponent(r.id)}` : o.plan === "free" ? wooPaymentsDisputeUrl(marloKey(r.id)) : `${o.base}/decide?case=${encodeURIComponent(r.id)}`
      });
    }
    if (v.previous !== null && !v.said.includes("new")) {
      const before = new Set(v.previous);
      const fresh = m.open.filter((r) => !before.has(marloKey(r.id)));
      if (fresh.length) {
        const inq = fresh.filter((r) => r.stage === "inquiry").length;
        const cents = fresh.reduce((s, r) => s + r.amountCents, 0);
        out.push({
          kind: "new",
          ids: fresh.map((r) => r.id),
          text: newSinceText(fresh.length - inq, inq, o.usd ? o.money(cents) : null),
          button: FIXED_LINES.newButton,
          href: `${o.base}/`
        });
      }
    }
    if (o.topic && v.topics && !v.topics.includes(o.topic)) out.push({ kind: "plan", topic: o.topic });
    return out;
  }
  function wooPaymentsDisputeUrl(disputeId) {
    return `admin.php?page=wc-admin&path=${encodeURIComponent("/payments/disputes/details")}&id=${encodeURIComponent(disputeId)}`;
  }
  function newSinceText(c, i, amount) {
    const n = (k, one, many) => `${k.toLocaleString("en-US")} new ${k === 1 ? one : many}`;
    const subject2 = [c > 0 ? n(c, "chargeback", "chargebacks") : null, i > 0 ? n(i, "inquiry", "inquiries") : null].filter(Boolean).join(" and ");
    return `Since your last visit, ${subject2} ${c + i === 1 ? "has" : "have"} come in${amount ? `, worth ${amount}` : ""}.`;
  }
  function momentText(m) {
    if (m.kind === "welcome") return [{ text: m.figures === false ? FIXED_LINES.noFigures : FIXED_LINES.firstVisit }];
    if (m.kind === "new") return [{ text: m.text }];
    if (m.kind === "plan") return [{ text: TOPIC_LINE[m.topic] }];
    return fill(FIXED_LINES[m.variant], m.slots);
  }

  // src/woo-app/locked.ts
  init_define_process_env();
  function fightGoesToPlans(route, store) {
    return (route === "/fight" || route.startsWith("/fight/")) && (!store.read.connected || store.quote?.plan !== "premium");
  }
  function fightLineApplies(route, store) {
    return fightGoesToPlans(route, store) && (!store.read.connected || store.quote !== null);
  }

  // src/woo-app/MarloHost.tsx
  var import_jsx_runtime31 = __toESM(require_jsx_runtime());
  var MARLO_RETRY_MS = 6e4;
  var MARLO_TIMEOUT_MS = 8e3;
  function isView(x) {
    const v = x;
    return !!v && typeof v === "object" && (v.previous === null || Array.isArray(v.previous)) && Array.isArray(v.said) && Array.isArray(v.told) && (v.topics === void 0 || Array.isArray(v.topics)) && typeof v.welcomed === "boolean" && typeof v.introduced === "boolean" && typeof v.quiet === "boolean";
  }
  async function call2(path, body, timeoutMs) {
    if (typeof navigator !== "undefined" && navigator.onLine === false) return "offline";
    let timer;
    const late = new Promise((resolve) => {
      timer = setTimeout(() => resolve("timeout"), timeoutMs);
    });
    try {
      const got = await Promise.race([rest(`marlo/${path}`, { method: "POST", body: JSON.stringify(body) }), late]);
      if (got === "timeout") return "timeout";
      return got.ok && isView(got.json) ? got.json : "error";
    } catch {
      return "error";
    } finally {
      clearTimeout(timer);
    }
  }
  var union = (a, b) => a || b ? [.../* @__PURE__ */ new Set([...a ?? [], ...b ?? []])] : void 0;
  function mergePatch(a, b) {
    const out = { ...a, ...b };
    const said = union(a.said, b.said);
    const told = union(a.told, b.told);
    if (said) out.said = said;
    if (told) out.told = told;
    const topics = union(a.topics, b.topics);
    if (topics) out.topics = topics;
    return out;
  }
  function applyPatch(v, p) {
    return {
      ...v,
      said: p.said ? [.../* @__PURE__ */ new Set([...v.said, ...p.said])] : v.said,
      told: p.told ? [.../* @__PURE__ */ new Set([...v.told, ...p.told])] : v.told,
      toldNow: p.told ? [.../* @__PURE__ */ new Set([...v.toldNow ?? [], ...p.told])] : v.toldNow,
      topics: p.topics ? [.../* @__PURE__ */ new Set([...v.topics ?? [], ...p.topics])] : v.topics,
      welcomed: p.welcomed ?? v.welcomed,
      introduced: p.introduced ?? v.introduced,
      quiet: p.quiet ?? v.quiet
    };
  }
  function spoken(moments) {
    return moments.flatMap((x) => [
      ...x.kind === "welcome" && x.intro ? [FIXED_LINES.introduction] : [],
      momentText(x).map((p) => "text" in p ? p.text : p.value).join("")
    ]).join(" ");
  }
  function MarloHost({ loaded, route, children, timeoutMs = MARLO_TIMEOUT_MS, retryMs = MARLO_RETRY_MS }) {
    const ready = loaded.state === "ready" ? loaded : null;
    const m = (0, import_react23.useMemo)(() => ready ? buildModel(ready.bundle, "woo") : null, [ready]);
    const usdOnly = (0, import_react23.useMemo)(() => ready && m ? marloGates(ready.bundle, m).usd : true, [ready, m]);
    const [status, setStatus] = (0, import_react23.useState)({ kind: "loading" });
    const openIds = (0, import_react23.useMemo)(() => m ? m.open.map((r) => marloKey(r.id)) : null, [m]);
    const visited = (0, import_react23.useRef)("none");
    const mounted = (0, import_react23.useRef)(true);
    (0, import_react23.useEffect)(() => {
      mounted.current = true;
      return () => {
        mounted.current = false;
      };
    }, []);
    const unsaved = (0, import_react23.useRef)(null);
    const inFlight = (0, import_react23.useRef)(false);
    const queued = (0, import_react23.useRef)(false);
    const idsNow = (0, import_react23.useRef)(openIds);
    idsNow.current = openIds;
    const again = (0, import_react23.useRef)(() => {
    });
    const visit = (0, import_react23.useCallback)(() => {
      if (inFlight.current) {
        queued.current = true;
        return;
      }
      inFlight.current = true;
      const ids = idsNow.current;
      void call2("visit", ids ? { open: ids } : {}, timeoutMs).then((r) => {
        inFlight.current = false;
        if (!mounted.current) return;
        if (queued.current) {
          queued.current = false;
          again.current();
        }
        if (typeof r === "string") {
          setStatus({ kind: r });
          return;
        }
        setStatus({ kind: "ok", view: unsaved.current ? applyPatch(r, unsaved.current) : r });
        if (unsaved.current) save(unsaved.current);
      });
    }, [timeoutMs]);
    again.current = visit;
    (0, import_react23.useEffect)(() => {
      if (visited.current === "ids" || visited.current === "empty" && !openIds) return;
      visited.current = openIds ? "ids" : "empty";
      visit();
    }, [openIds, visit]);
    const failed = status.kind === "error" || status.kind === "timeout" || status.kind === "offline";
    (0, import_react23.useEffect)(() => {
      if (!failed) return;
      const on = () => visit();
      window.addEventListener("online", on);
      return () => window.removeEventListener("online", on);
    }, [failed, visit]);
    const view = status.kind === "ok" ? status.view : null;
    const plan = loaded.quote?.plan ?? "free";
    const topic = route !== void 0 && fightLineApplies(route, loaded) ? "fight" : null;
    const momentsNow = (0, import_react23.useCallback)((recall = false) => view ? speakFirst({ open: m?.open ?? [], now: /* @__PURE__ */ new Date(), timeZone: m?.timeZone }, view, { plan, usd: usdOnly, money: usd, base: "#", recall, figures: m !== null, topic }) : [], [view, m, plan, usdOnly, topic]);
    const [tick, setTick] = (0, import_react23.useState)(0);
    (0, import_react23.useEffect)(() => {
      const t = setInterval(() => setTick((n) => n + 1), 6e4);
      return () => clearInterval(t);
    }, []);
    const pending = (0, import_react23.useMemo)(() => momentsNow(), [momentsNow, tick]);
    const savedQuiet = (0, import_react23.useRef)(null);
    if (view && savedQuiet.current === null) savedQuiet.current = view.quiet;
    function save(patch) {
      const body = unsaved.current ? mergePatch(unsaved.current, patch) : patch;
      unsaved.current = null;
      void call2("note", body, timeoutMs).then((r) => {
        if (typeof r !== "string") {
          savedQuiet.current = r.quiet;
          return;
        }
        unsaved.current = unsaved.current ? mergePatch(body, unsaved.current) : body;
        if (body.quiet !== void 0 && mounted.current) {
          setStatus((s) => s.kind === "ok" && savedQuiet.current !== null ? { kind: "ok", view: { ...s.view, quiet: savedQuiet.current } } : s);
        }
      });
    }
    const resend = (0, import_react23.useRef)(save);
    resend.current = save;
    (0, import_react23.useEffect)(() => {
      const t = setInterval(() => {
        if (unsaved.current) resend.current({});
      }, retryMs);
      return () => clearInterval(t);
    }, [retryMs]);
    const note = (0, import_react23.useCallback)((patch) => {
      setStatus((s) => s.kind === "ok" ? { kind: "ok", view: applyPatch(s.view, patch) } : s);
      save(patch);
    }, [timeoutMs]);
    const [shown, setShown] = (0, import_react23.useState)(null);
    const [said, setSaid] = (0, import_react23.useState)("");
    const launcher = (0, import_react23.useRef)(null);
    const open = (0, import_react23.useCallback)((moments, byUser) => {
      const offline = typeof navigator !== "undefined" && navigator.onLine === false;
      const failure = offline ? "offline" : status.kind === "ok" || status.kind === "loading" ? null : status.kind;
      setShown({ moments: failure ? [] : moments, failure, byUser });
      if (failure) {
        visit();
        return;
      }
      if (!byUser) setSaid(spoken(moments));
      if (!moments.length) return;
      const welcome = moments.find((x) => x.kind === "welcome");
      note({
        ...welcome ? { welcomed: true, ...welcome.kind === "welcome" && welcome.intro ? { introduced: true } : {} } : {},
        told: moments.flatMap((x) => x.kind === "due" ? [x.id] : []),
        ...moments.some((x) => x.kind === "new") ? { said: ["new"] } : {},
        // Said for good: once per topic, by itself or on a tap (Stage 4).
        ...moments.some((x) => x.kind === "plan") ? { topics: moments.flatMap((x) => x.kind === "plan" ? [x.topic] : []) } : {}
      });
    }, [status.kind, note, visit]);
    const spoke = (0, import_react23.useRef)(false);
    (0, import_react23.useEffect)(() => {
      if (spoke.current || !view || view.quiet || !pending.length) return;
      spoke.current = true;
      open(pending, false);
    }, [view, pending, open]);
    const close = () => {
      setShown(null);
      launcher.current?.focus();
    };
    const [aside, setAside] = (0, import_react23.useState)(false);
    const stepAside = () => {
      setShown(null);
      setAside(true);
      launcher.current?.focus();
    };
    const store = (0, import_react23.useMemo)(() => view ? {
      introduced: view.introduced,
      markIntroduced: () => note({ introduced: true }),
      quiet: view.quiet,
      setQuiet: (quiet) => note({ quiet })
    } : null, [view, note]);
    const reduced = useReducedMotion();
    const isOpen = shown !== null;
    return /* @__PURE__ */ (0, import_jsx_runtime31.jsxs)(MarloContext.Provider, { value: store, children: [
      children,
      /* @__PURE__ */ (0, import_jsx_runtime31.jsx)("div", { className: "marlo-sr", "data-marlo-live": "", "aria-live": "polite", children: said }),
      /* @__PURE__ */ (0, import_jsx_runtime31.jsxs)(MarloBoundary, { fallback: null, children: [
        /* @__PURE__ */ (0, import_jsx_runtime31.jsx)(
          "button",
          {
            ref: launcher,
            type: "button",
            className: "marlo-launch",
            "data-marlo-launcher": "",
            "aria-expanded": isOpen,
            "data-aside": aside ? "" : void 0,
            "aria-label": `${MARLO_NAME}. ${isOpen ? "Close" : "Open"}`,
            onClick: () => {
              setAside(false);
              if (isOpen) close();
              else open(momentsNow(true), true);
            },
            children: /* @__PURE__ */ (0, import_jsx_runtime31.jsx)(MarloFace, { state: pending.length && !isOpen ? "noticing" : "idle", size: 48, reduced, wakeOnMount: false })
          }
        ),
        shown ? /* @__PURE__ */ (0, import_jsx_runtime31.jsx)(CornerPanel, { shown, store, figures: m !== null, onClose: close, onStepAside: stepAside }) : null
      ] })
    ] });
  }
  var FIGURE = "needs-response";
  function figureLink(onClose) {
    const el = typeof document === "undefined" ? null : document.querySelector(`[data-testid="${FIGURE}"]`);
    const h2 = el?.querySelector("h2");
    const title = h2?.textContent;
    if (!el || !h2 || !title) return null;
    return {
      title,
      toFigure: () => {
        onClose();
        el.scrollIntoView?.({ block: "center" });
        if (!h2.hasAttribute("tabindex")) h2.setAttribute("tabindex", "-1");
        h2.focus();
      }
    };
  }
  function CornerPanel({ shown, store, figures, onClose, onStepAside }) {
    const { moments, failure } = shown;
    const [back] = (0, import_react23.useState)(() => failure ? figureLink(onClose) : null);
    const body = (0, import_react23.useRef)(null);
    (0, import_react23.useEffect)(() => {
      if (shown.byUser) body.current?.closest(".marlo-panel")?.querySelector(".marlo-x")?.focus();
    }, []);
    const welcome = moments.find((x) => x.kind === "welcome");
    const idle = !failure && !moments.length;
    const intro = welcome?.kind === "welcome" && welcome.intro || idle && store !== null && !store.introduced;
    const state = failure ? "resting" : moments.some((x) => x.kind === "due" || x.kind === "new") ? "noticing" : "answering";
    const [introNow] = (0, import_react23.useState)(intro);
    (0, import_react23.useEffect)(() => {
      if (introNow && idle) store?.markIntroduced();
    }, []);
    return /* @__PURE__ */ (0, import_jsx_runtime31.jsxs)(MarloPanel, { state, at: "launcher", onClose, children: [
      /* @__PURE__ */ (0, import_jsx_runtime31.jsx)("div", { ref: body, hidden: true }),
      failure ? /* @__PURE__ */ (0, import_jsx_runtime31.jsx)(FailureLines, { failure, title: back?.title, toFigure: back?.toFigure }) : /* @__PURE__ */ (0, import_jsx_runtime31.jsxs)(import_jsx_runtime31.Fragment, { children: [
        introNow ? /* @__PURE__ */ (0, import_jsx_runtime31.jsx)("p", { className: "marlo-intro", children: FIXED_LINES.introduction }) : null,
        idle ? /* @__PURE__ */ (0, import_jsx_runtime31.jsx)("p", { children: figures ? FIXED_LINES.firstVisit : FIXED_LINES.noFigures }) : null,
        moments.map((x, i) => /* @__PURE__ */ (0, import_jsx_runtime31.jsxs)("div", { "data-moment": x.kind, "data-urgent": x.kind === "due" ? "" : void 0, children: [
          /* @__PURE__ */ (0, import_jsx_runtime31.jsx)("p", { children: /* @__PURE__ */ (0, import_jsx_runtime31.jsx)(Pieces, { p: momentText(x) }) }),
          x.kind === "due" || x.kind === "new" ? /* @__PURE__ */ (0, import_jsx_runtime31.jsx)("a", { className: "marlo-btn", href: x.href, onClick: onClose, children: x.button }) : null
        ] }, i)),
        !shown.byUser ? /* @__PURE__ */ (0, import_jsx_runtime31.jsx)("button", { type: "button", className: "marlo-aside", onClick: onStepAside, children: FIXED_LINES.stepAside }) : null
      ] })
    ] });
  }

  // src/woo-app/Screen.tsx
  var import_jsx_runtime32 = __toESM(require_jsx_runtime());
  var BASE2 = "#";
  var UPGRADE = "#/plans";
  function Screen(props) {
    return /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(ExplainScope, { children: /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(MarloHost, { loaded: props.loaded, route: props.route, children: /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(Routes, { ...props }) }) });
  }
  function Routes({ route, loaded, reload, fightFixture }) {
    if (route === "/plans") return /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(SoloFrame, { children: /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(PlansScreen, { quote: loaded.quote, read: loaded.read, onChange: reload }) });
    if (route === "/help") return /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(HelpView, { basePath: BASE2, channel: "woo" });
    if (route === "/settings") return /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(SoloFrame, { children: /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(SettingsScreen, { read: loaded.read, onChange: reload }) });
    if (route === "/fight" || route.startsWith("/fight/")) {
      if (fightGoesToPlans(route, loaded)) {
        return /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(SoloFrame, { children: /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(PlansScreen, { quote: loaded.quote, read: loaded.read, onChange: reload }) });
      }
      const id = readFightPathId(route.slice("/fight/".length));
      return /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(FightScreen, { basePath: BASE2, channel: "woo", disputeId: route === "/fight" ? void 0 : id, fixture: fightFixture, bundle: loaded.state === "ready" ? loaded.bundle : void 0 });
    }
    if (route === "/method") return /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(MethodView, { basePath: BASE2, bundle: loaded.state === "ready" ? loaded.bundle : void 0 });
    if (loaded.state === "no_payments") {
      if (loaded.read.stripeGateway) {
        const note = /* @__PURE__ */ (0, import_jsx_runtime32.jsxs)(import_jsx_runtime32.Fragment, { children: [
          "Your cards go through the Stripe Gateway, so your chargebacks are in your Stripe account. ",
          /* @__PURE__ */ (0, import_jsx_runtime32.jsx)("a", { href: STRIPE_APP_URL, target: "_blank", rel: "noopener noreferrer", children: "representments.com for Stripe" }),
          " works there directly."
        ] });
        return /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(StateScreen, { title: "This store isn't on WooPayments", children: /* @__PURE__ */ (0, import_jsx_runtime32.jsx)("p", { children: note }) });
      }
      return /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(StateScreen, { title: "This store isn't on WooPayments", children: /* @__PURE__ */ (0, import_jsx_runtime32.jsx)("p", { children: "Set up WooPayments in WooCommerce, then come back." }) });
    }
    if (loaded.state === "unreadable_payments") {
      return /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(StateScreen, { title: "We could not read WooPayments", actions: /* @__PURE__ */ (0, import_jsx_runtime32.jsx)("button", { type: "button", className: "s16-pri", onClick: reload, children: "Try again" }), children: /* @__PURE__ */ (0, import_jsx_runtime32.jsx)("p", { children: "Your figures will appear once WooPayments answers." }) });
    }
    if (loaded.state !== "ready") {
      return /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(StateScreen, { title: "Your figures will appear here", children: /* @__PURE__ */ (0, import_jsx_runtime32.jsx)("p", { children: "They start with your first settled card sale." }) });
    }
    const shared = { bundle: loaded.bundle, basePath: BASE2, upgradeUrl: UPGRADE, onRefresh: fightFixture ? void 0 : reload };
    if (route === "/measure") return /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(RatioView, { ...shared, channel: "woo", priceBand: loaded.quote?.band });
    if (route === "/decide") return /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(DisputeView, { ...shared, channel: "woo" });
    return /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(RadarDashboard, { ...shared, channel: "woo" });
  }

  // src/app/radar/_skin/RepSkin.tsx
  init_define_process_env();
  var import_jsx_runtime33 = __toESM(require_jsx_runtime());
  function RepSkin({ channel, hostNav = false, children }) {
    return /* @__PURE__ */ (0, import_jsx_runtime33.jsx)(SkinProvider, { children: /* @__PURE__ */ (0, import_jsx_runtime33.jsx)(ChannelProvider, { channel, children: /* @__PURE__ */ (0, import_jsx_runtime33.jsx)(HostNavProvider, { value: hostNav, children: /* @__PURE__ */ (0, import_jsx_runtime33.jsx)("div", { "data-rep-skin": "", className: "rep-app", children }) }) }) });
  }

  // src/woo-app/main.tsx
  var import_jsx_runtime34 = __toESM(require_jsx_runtime());
  function useRoute() {
    const [hash, setHash] = (0, import_react24.useState)(() => window.location.hash);
    (0, import_react24.useEffect)(() => {
      const on = () => setHash(window.location.hash);
      window.addEventListener("hashchange", on);
      return () => window.removeEventListener("hashchange", on);
    }, []);
    return hash.replace(/^#/, "").split("?")[0] || "/";
  }
  function App() {
    const route = useRoute();
    const [loaded, setLoaded] = (0, import_react24.useState)(null);
    const reload = (0, import_react24.useCallback)(() => {
      setLoaded(null);
      loadStore().then(setLoaded, () => setLoaded({ state: "error", message: "We could not read your store." }));
    }, []);
    (0, import_react24.useEffect)(reload, [reload]);
    if (!loaded) return /* @__PURE__ */ (0, import_jsx_runtime34.jsx)(LoadingScreen, {});
    if (loaded.state === "error") return /* @__PURE__ */ (0, import_jsx_runtime34.jsx)(LoadErrorScreen, { message: `${loaded.message} Check your connection, then try again.`, onRetry: reload });
    return /* @__PURE__ */ (0, import_jsx_runtime34.jsx)(Screen, { route, loaded, reload });
  }
  var mount = document.getElementById("representments-app");
  if (mount) {
    (0, import_client.createRoot)(mount).render(
      /* @__PURE__ */ (0, import_jsx_runtime34.jsx)(RepSkin, { channel: "woo", children: /* @__PURE__ */ (0, import_jsx_runtime34.jsx)(App, {}) })
    );
  }
})();

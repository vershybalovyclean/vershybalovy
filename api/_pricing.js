// Server-side check of a calendar booking's price (underscore prefix: not a Vercel route).
//
// Verdicts:
//   ok          every part of the price follows from the catalogue and the published rules;
//   mismatch    a definite difference: the order is NOT saved, the browser gets the recalculated price (409 price_changed)
//               and the client confirms it;
//   unverified  something cannot be checked (catalogue unreadable, unknown line, data an older page did not send):
//               the order is accepted and marked for the Owner. A booking is never lost because a check could not run;
//   invalid     a negative / non-numeric amount.
//
// Sources: cleaning tariffs = Supabase `services` (read with the anon key); ozonation base price = the public RPC
// get_public_addon_prices; the other add-on prices are not readable anonymously, so ADDON_UNIT repeats the numbers
// written in the service pages (scripts/check-pricing.html fails when the two differ). Window and balustrade lines are
// checked by api/_window_tariffs.js BEFORE this and are taken as given here.
import { isWindowAddonKey, isBalustradeExtraKey } from "./_window_tariffs.js";

const CHEM = { cc1: 10, cc2: 12, cc3: 60, cc4: 25, cc5: 20, cc6: 150, cc7: 200, cc8: 120, cc9: 180, cc10: 250, cc11: 300, cc12: 20, cc13: 50, cc14: 70, cc15: 130, cc16: 150, cc17: 280, cc18: 60 };
const MS = { al1: 20, al2: 20, al3: 50, al4: 20, al5: 50, al6: 50, al7: 30, al8: 30, al9: 50, al10: 45, al11: 45, al12: 45,
  bl1: 25, bl2: 20, bl3: 25, bl4: 15, bl5: 90, bl6: 15, bl7: 25, bl8: 30, bl9: 50, bl10: 25, bl11: 40, bl12: 90,
  kl1: 20, kl2: 30, kl3: 25, kl4: 40, kl5: 60, kl6: 40, kl7: 70, kl8: 50, kl9: 30, kl10: 40, kl11: 25, kl12: 20, kl13: 30, ol1: 60 };
const WP = { balkon: 20, szafy: 50, piekarnik: 70, lodowka: 60, lazienka: 70, fugi: 25, dodatkowa: 60 };
const PR = { ol1: 60 };
const prefixed = (p, o) => Object.entries(o).map(([k, v]) => [p + ":" + k, v]);
export const ADDON_UNIT = Object.fromEntries([...prefixed("ms", { ...MS, ...CHEM }), ...prefixed("wp", { ...WP, ...CHEM }), ...prefixed("pr", { ...PR, ...CHEM })]);

// Ozonation: a fixed price per area band; the first band is the catalogue price (`name`).
export const OZON = {
  "ms:ozon1": { name: "Озонирование (квартира)", bands: [[50, 199], [75, 259], [100, 329], [110, 399], [129, 439], [149, 519], [199, 599], [Infinity, 799]] },
  "wp:ozon": { name: "Озонирование (после выезда)", bands: [[50, 269], [75, 349], [100, 439], [110, 499], [129, 549], [149, 649], [199, 749], [Infinity, 999]] },
  "pr:ozon1": { name: "Озонирование (после ремонта)", bands: [[50, 269], [75, 349], [100, 439], [110, 499], [129, 549], [149, 649], [199, 749], [Infinity, 999]] }
};

const APARTMENT = { "sprzatanie-mieszkan-wspomagajace": null, "sprzatanie-mieszkan-generalne": "generalne", "sprzatanie-mieszkan-szczegolowe": "szczegolowe" };
const MOVE_OUT = ["sprzatanie-po-wyprowadzce", "wyprowadzka-bez-mebli"];
const TURNKEY = "sprzatanie-po-remoncie";
const ZONE_SUFFIX = { "zone-0": "lazienka", "zone-1": "kuchnia", "zone-2": "lazienka-kuchnia" };
export const FREQ_DISCOUNT = { 1: 0, 2: 5, 3: 10, 4: 15 };
export const CATALOG_SLUGS = [...Object.keys(APARTMENT), ...MOVE_OUT, TURNKEY,
  ...["generalne", "szczegolowe"].flatMap((t) => Object.values(ZONE_SUFFIX).map((z) => "mieszkania-" + t + "-" + z))];

const isNum = (v) => typeof v === "number" && isFinite(v);
const same = (a, b) => Math.abs(a - b) < 0.01;

// Price of ONE cleaning of this line by the catalogue, or null when it cannot be determined.
function cleaningPrice(line, services) {
  const slug = line.slug, row = services[slug];
  if (!row) return null;
  const rate = Number(row.price_per_m2), m2 = Number(line.m2) || 0;
  if (slug === TURNKEY) return m2 > 0 && rate > 0 ? Math.round(m2 * rate) : null;
  if (!(slug in APARTMENT) && !MOVE_OUT.includes(slug)) return null;
  const zone = line.zone && typeof line.zone === "object" ? line.zone : null;
  if (zone) {
    const tier = APARTMENT[slug], z = services["mieszkania-" + tier + "-" + ZONE_SUFFIX[zone.key]];
    if (!z || !(Number(zone.m2) > 0)) return null;
    return Math.max(Number(z.base_price), Math.round(Number(zone.m2) * Number(z.price_per_m2)));
  }
  const tiers = Array.isArray(row.area_tiers) && row.area_tiers.length === 6 ? row.area_tiers : null;
  if (!tiers) return null;
  const openFrom = Number(tiers[4].to);
  if (m2 > 0) return m2 > openFrom && rate > 0 ? Number(tiers[5].price) + Math.round((m2 - openFrom) * rate) : null;
  if (Number.isInteger(line.bracket) && line.bracket >= 0 && line.bracket <= 4) return Number(tiers[line.bracket].price);
  // an older page sends no bracket number: accept any fixed bracket price, judge nothing else
  return tiers.slice(0, 5).some((t) => same(Number(t.price), line.price)) ? line.price : null;
}

function addonPrice(a, catalog) {
  const qty = Number(a.qty) || 1;
  const ozon = OZON[a.key];
  if (ozon) {
    if (qty <= 30) { const base = catalog.ozon && catalog.ozon[ozon.name]; return isNum(base) ? base : null; }
    return ozon.bands.find(([max]) => qty <= max)[1];
  }
  return Object.prototype.hasOwnProperty.call(ADDON_UNIT, a.key) ? Math.round(ADDON_UNIT[a.key] * qty) : null;
}

// night surcharge (x2) first, then the promo code — the same order and rounding as assets/js/booking.js
export function finalPrice(base, night, promo) {
  let p = night ? base * 2 : base;
  if (promo) {
    if (promo.discount_type === "percent") p = p * (1 - Number(promo.discount_value) / 100);
    else if (promo.discount_type === "fixed") p = Math.max(0, p - Number(promo.discount_value));
    p = Math.round(p);
  }
  return p;
}

// body      the booking as sent by the browser
// catalog   { services: {slug: row} | null, ozon: {name: price} | null }
// promo     undefined = could not be checked; null = no valid code; otherwise the row of validate_promo_code
// winCheck  result of checkWindowPricing (already known to be ok), or null
export function checkPricing(body, catalog, promo, winCheck) {
  const reasons = [];
  const lines = body.serviceLines == null ? [] : body.serviceLines;
  const addons = body.addons == null ? [] : body.addons;
  const claimed = body.price;
  if (!Array.isArray(lines) || !Array.isArray(addons)) return { status: "unverified", reasons: ["format"] };
  const badAmount = (v) => v != null && !(isNum(v) && v >= 0);
  if (badAmount(claimed) || lines.some((l) => !l || badAmount(l.price) || badAmount(l.qty)) || addons.some((a) => !a || badAmount(a.price) || badAmount(a.qty))) {
    return { status: "invalid", reasons: ["amount"] };
  }
  if (!isNum(claimed)) return { status: "unverified", reasons: ["no price"] };

  const services = (catalog && catalog.services) || {};
  const out = { serviceLines: [], addons: [] };
  let claimedService = 0, expectedService = 0, claimedAddons = 0, expectedAddons = 0, changed = false;

  lines.forEach((l, index) => {
    const qty = l.qty || 1;
    claimedService += (l.price || 0) * qty;
    let unit = cleaningPrice(l, services);
    if (unit === null || !Number.isInteger(qty) || qty > 4) { reasons.push("service " + (l.slug || "?")); unit = l.price || 0; }
    if (!same(unit, l.price || 0)) { changed = true; out.serviceLines.push({ index, price: unit }); }
    expectedService += unit * qty;
  });

  const standalone = winCheck && winCheck.lines.find((l) => l.standalone);
  if (standalone) { claimedService += standalone.price; expectedService += standalone.price; }

  for (const a of addons) {
    if (a.isGift && !a.price) continue;
    const key = String(a.key || "");
    if (/^ok:balustrady-/.test(key)) { const t = (a.price || 0) * (a.qty || 1); claimedAddons += t; expectedAddons += t; continue; } // price per piece
    claimedAddons += a.price || 0;
    if (isWindowAddonKey(key) || isBalustradeExtraKey(key)) { expectedAddons += a.price || 0; continue; }
    let price = addonPrice(a, catalog || {});
    if (price === null) { reasons.push("addon " + key); price = a.price || 0; }
    if (!same(price, a.price || 0)) { changed = true; out.addons.push({ key, price }); }
    expectedAddons += price;
  }

  // Regular-order discount exists only on the apartment page and only on the cleaning itself.
  const apartment = lines.length > 0 && lines.every((l) => l.slug in APARTMENT);
  const plan = body.regularPlan && typeof body.regularPlan === "object" ? body.regularPlan : null;
  let allowed = [0];
  if (apartment && plan) allowed = [FREQ_DISCOUNT[Number(plan.plannedTimes || plan.times)] || 0];
  else if (apartment && lines.length > 1) allowed = [0, 5, 10, 15]; // several kinds, "same format": the page applies the chosen frequency
  const baseOf = (service, extra, d) => service - (d > 0 ? Math.round(service * d / 100) : 0) + extra;

  const night = /^(2[1-3]):/.test(String(body.scheduledTime || ""));
  if (body.promoCode && promo === undefined) return { status: "unverified", reasons: reasons.concat("promo code") };
  const promoFor = (base) => (body.promoCode && promo && !(promo.min_order_amount && base < Number(promo.min_order_amount)) ? promo : null);
  const totalOf = (base) => finalPrice(base, night, promoFor(base));

  // the discount the page evidently used (matches what it sent); otherwise the first allowed one
  const used = allowed.find((d) => same(totalOf(baseOf(claimedService, claimedAddons, d)), claimed));
  const discountPercent = used === undefined ? allowed[0] : used;
  const base = baseOf(expectedService, expectedAddons, discountPercent);
  const total = totalOf(base);
  const applied = promoFor(base);
  const promoAmount = applied ? Math.round(night ? base * 2 : base) - total : 0;

  // An order with no cleaning line at all: a price ABOVE the known parts may stand for something not described.
  if (!lines.length && !standalone && (!addons.length || claimed > total + 0.01)) return { status: "unverified", reasons: reasons.concat("no service line"), promoAmount };

  const planWrong = plan && isNum(Number(plan.baseTotal)) && !changed && !same(Number(plan.baseTotal), base);
  if (!changed && !planWrong && same(total, claimed)) return { status: reasons.length ? "unverified" : "ok", reasons, promoAmount };
  // Totals differ although some part could not be checked: nothing is proven.
  if (reasons.length) return { status: "unverified", reasons, promoAmount };

  const discountAmount = discountPercent > 0 ? Math.round(expectedService * discountPercent / 100) : 0;
  return {
    status: "mismatch", reasons, promoAmount,
    recalculated: {
      serviceLines: out.serviceLines, addons: out.addons,
      serviceBase: expectedService, discountAmount, addonsTotal: expectedAddons, base, total,
      promo: applied ? { discount_type: applied.discount_type, discount_value: Number(applied.discount_value) } : null
    }
  };
}

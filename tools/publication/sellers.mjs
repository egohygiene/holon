import { fields, publicUrl, reviewed } from "./facts.mjs";
import { requireValue } from "./source.mjs";

const domainName = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

function domain(value) {
  return typeof value === "string" && value.length <= 253 && domainName.test(value);
}

// The reviewer checks the authoritative store page and the current public
// suffix list offline. Support only direct links to the reviewed root host.
function appListing(record, generatedAt) {
  const { listing } = record;
  fields(listing, ["url", "storeId", "developerUrl", "approval"]);
  reviewed({ approval: listing.approval, expires: record.expires }, generatedAt);
  const { url, storeId, developerUrl } = listing;
  requireValue(typeof storeId === "string" && storeId.length <= 255 &&
    ((/^[a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(storeId) &&
      url === "https://play.google.com/store/apps/details?id=" + storeId) ||
    (/^[1-9][0-9]{0,18}$/.test(storeId) && url === "https://apps.apple.com/app/id" + storeId)),
    "Expected an app-store listing bound to its store ID");
  const root = "https://" + record.domain + "/";
  requireValue(listing.approval !== record.approval && !/^(?:www|m)\./.test(record.domain) &&
    (developerUrl === root || (publicUrl(developerUrl) && developerUrl.startsWith(root))),
    "Expected independent listing evidence and a matching developer URL");
}

function sellerLine(seller, record, app, generatedAt) {
  const keys = ["system", "account", "relationship"];
  fields(seller, [...keys, "counterpart"], ["certification"]);
  if (Object.hasOwn(seller, "certification")) keys.push("certification");
  const { system, account, relationship, certification, counterpart } = seller;
  requireValue(domain(system) && system !== "placeholder.example.com" &&
    typeof account === "string" && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(account) &&
    ["DIRECT", "RESELLER"].includes(relationship) &&
    (!Object.hasOwn(seller, "certification") ||
      (typeof certification === "string" && /^[0-9a-f]{16}$/.test(certification))),
    "Invalid advertising system, account, relationship or certification");

  fields(counterpart, [...keys, "inventory", "domain", "approval", ...(app ? ["listingUrl"] : [])]);
  reviewed({ approval: counterpart.approval, expires: record.expires }, generatedAt);
  requireValue(counterpart.approval !== record.approval &&
    counterpart.inventory === (app ? "app" : "web") && counterpart.domain === record.domain &&
    (!app || (counterpart.listingUrl === record.listing.url &&
      counterpart.approval !== record.listing.approval)) &&
    keys.every((key) => seller[key] === counterpart[key]),
    "Missing matching independent advertising-system evidence");
  return keys.map((key) => seller[key]).join(", ");
}

// One approval covers the entire selected inventory. Its expiry must be the
// earliest review deadline across publisher, counterparties and app listing.
export function sellerText(record, { origin, generatedAt, app }) {
  fields(record, ["state", "domain", "publicSuffix", "approval", "expires", "sellers",
    ...(app ? ["listing"] : [])]);
  reviewed(record, generatedAt);
  requireValue(record.state === "authorized_sellers" && domain(record.domain) &&
    origin === "https://" + record.domain &&
    record.publicSuffix === record.domain.slice(record.domain.indexOf(".") + 1),
    "Expected a reviewed registrable advertising domain matching the origin");
  if (app) appListing(record, generatedAt);

  const { sellers } = record;
  requireValue(Array.isArray(sellers) && sellers.length > 0 && sellers.length <= 100,
    "Expected 1–100 authorized seller records");
  const accounts = new Set();
  const certifications = new Map();
  const lines = [];
  for (const seller of sellers) {
    const line = sellerLine(seller, record, app, generatedAt);
    const key = seller.system + "," + seller.account;
    requireValue(!accounts.has(key), "Duplicate or contradictory seller account");
    accounts.add(key);
    if (Object.hasOwn(seller, "certification")) {
      const previous = certifications.get(seller.system);
      requireValue(previous === undefined || previous === seller.certification,
        "Contradictory certification for an advertising system");
      certifications.set(seller.system, seller.certification);
    }
    lines.push(line);
  }
  return lines.sort().join("\n") + "\n";
}

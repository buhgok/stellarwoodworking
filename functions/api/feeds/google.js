// GET /api/feeds/google: the product feed for Google Merchant Center (free
// Shopping listings). Built live from WOOD's catalog, so prices and stock stay
// current; Merchant Center fetches it on a schedule. Each item carries the
// shop's shipping price for one piece. Pickup-only products are left out,
// since Google's listings expect delivery.
import { failureReason, photoUrl, wood } from "../../_shared/shop.js";

const xml = (s) => String(s ?? "").replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]);

// Google allows ids of up to 50 characters. Longer listing ids keep their
// start and gain a short fingerprint of the whole id, so each product's id
// never changes between fetches (a new id would look like a new product).
export function feedId(id) {
  const s = String(id);
  if (s.length <= 50) return s;
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return `${s.slice(0, 41)}-${h.toString(16).padStart(8, "0")}`;
}

export function feedXml(catalog, site, env) {
  const currency = catalog.currency || "USD";
  const freeOver = catalog.shipping?.free_over == null ? null : Number(catalog.shipping.free_over);
  const items = catalog.listings
    .filter((l) => l.shippable)
    .map((l) => {
      const images = (l.images || []).map((path) => new URL(photoUrl(env, path), site).href);
      const description = [l.description, l.details].filter(Boolean).join(" ") || l.name;
      // Shipping for one of this product, as the shop charges it.
      const ship = freeOver != null && Number(l.price) >= freeOver ? 0 : Number(l.shipping?.first ?? 0);
      return `    <item>
      <g:id>${xml(feedId(l.listing_id))}</g:id>
      <g:title>${xml(l.name)}</g:title>
      <g:description>${xml(description)}</g:description>
      <g:link>${xml(`${site}/shop.html#p-${l.listing_id}`)}</g:link>
${images[0] ? `      <g:image_link>${xml(images[0])}</g:image_link>\n` : ""}${images.slice(1, 11).map((u) => `      <g:additional_image_link>${xml(u)}</g:additional_image_link>\n`).join("")}      <g:availability>${Number(l.available) > 0 ? "in_stock" : "out_of_stock"}</g:availability>
      <g:price>${Number(l.price).toFixed(2)} ${xml(currency)}</g:price>
      <g:shipping><g:country>US</g:country><g:price>${ship.toFixed(2)} ${xml(currency)}</g:price></g:shipping>
      <g:condition>new</g:condition>
      <g:brand>Stellar Woodworking</g:brand>
      <g:identifier_exists>no</g:identifier_exists>
    </item>`;
    });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>Stellar Woodworking</title>
    <link>${xml(site)}</link>
    <description>Handcrafted cutting boards and woodwork from Stellar Woodworking</description>
${items.join("\n")}
  </channel>
</rss>
`;
}

export async function onRequestGet({ request, env }) {
  try {
    const catalog = await wood(env, "website_catalog");
    if (!catalog.ok) throw new Error(catalog.message);
    const site = new URL(request.url).origin;
    return new Response(feedXml(catalog, site, env), {
      headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=900" },
    });
  } catch (err) {
    console.error(err);
    return new Response(`Feed unavailable (${failureReason(err)})`, { status: 503, headers: { "Content-Type": "text/plain" } });
  }
}

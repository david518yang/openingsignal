#!/usr/bin/env node
// Tell Bing (and other IndexNow engines) which URLs changed. ChatGPT search
// reads Bing's index, so new pages get found sooner.
// Usage: node scripts/indexnow-submit.mjs            # every URL in the live sitemap
//        node scripts/indexnow-submit.mjs /faq /compare/dinetracer
const HOST = "www.openingsignal.com";
const KEY = "61bf3f24fa4cedb8285fb40f9f94920e"; // served at https://www.openingsignal.com/61bf3f24fa4cedb8285fb40f9f94920e.txt

async function sitemapUrls() {
  const res = await fetch(`https://${HOST}/sitemap.xml`);

  if (!res.ok) throw new Error(`sitemap ${res.status}`);
  const xml = await res.text();

  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
}

const args = process.argv.slice(2);
const urlList = args.length ? args.map((p) => new URL(p, `https://${HOST}`).toString()) : await sitemapUrls();

const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList }),
});

console.log(`IndexNow: ${res.status} ${res.statusText} for ${urlList.length} URLs`);

if (res.status >= 400) process.exit(1);

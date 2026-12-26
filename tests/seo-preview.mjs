// Local-only check after npm run build. No real credentials or external requests.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";

const base = "http://127.0.0.1:3978";
const env = { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "", NEXT_TELEMETRY_DISABLED: "1", NODE_ENV: "production" };
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3978"], { env, stdio: "ignore" });
const paths = ["/decouvrir", "/aide", "/logiciel-devis-facture-electricien", "/logiciel-devis-facture-plombier", "/gestion-chantier-artisan"];
const get = (path) => fetch(base + path, { redirect: "manual" });
try {
  let started = false;
  for (let i = 0; i < 80; i++) {
    try { await get("/decouvrir"); started = true; break; }
    catch { await new Promise((resolve) => setTimeout(resolve, 200)); }
  }
  assert.ok(started, "Next.js server started");
  const homeRedirect = await get("/");
  assert.ok([302, 307, 308].includes(homeRedirect.status), "anonymous root redirects");
  assert.match(homeRedirect.headers.get("location") ?? "", /\/decouvrir$/);
  const pages = new Map();
  const titles = new Set();
  for (const path of paths) {
    const response = await get(path);
    assert.equal(response.status, 200, path);
    assert.doesNotMatch(response.headers.get("x-robots-tag") ?? "", /noindex/i);
    const html = await response.text();
    assert.match(html, /<h1(?:\s|>)/, path);
    assert.ok(html.includes('rel="canonical" href="https://dashflash.fr' + path + '"'), path + " canonical");
    const title = html.match(/<title>(.*?)<\/title>/)?.[1];
    assert.ok(title, path + " title");
    assert.ok(!titles.has(title), path + " unique title");
    titles.add(title);
    assert.match(html, /<meta name="description" content="[^"]+"/, path + " description");
    assert.doesNotMatch(html, /<meta name="robots" content="[^"]*noindex/i, path);
    pages.set(path, html);
  }
  const landing = pages.get("/decouvrir");
  const raw = landing.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
  assert.ok(raw, "homepage JSON-LD");
  const graph = JSON.parse(raw)["@graph"];
  assert.ok(graph.find((node) => node["@type"] === "WebSite" && node.name === "DASH FLASH" && node.url === "https://dashflash.fr/"));
  assert.ok(graph.find((node) => node["@type"] === "Organization" && node.name === "DASH FLASH"));
  assert.ok(graph.find((node) => node["@type"] === "WebApplication" && node.offers.price === "19.90"));
  assert.doesNotMatch(raw, /aggregateRating|reviewRating/, "no fabricated ratings");
  const sitemap = await (await get("/sitemap.xml")).text();
  const robots = await (await get("/robots.txt")).text();
  assert.match(robots, /Sitemap: https:\/\/dashflash\.fr\/sitemap\.xml/);
  for (const path of paths) {
    assert.ok(sitemap.includes("<loc>https://dashflash.fr" + path + "</loc>"), path + " sitemap");
    if (path !== "/decouvrir" && path !== "/aide") {
      assert.ok(landing.includes('href="' + path + '"'), path + " internal link");
      assert.ok(pages.get(path).includes('href="/connexion#inscription"'), path + " conversion link");
      assert.ok(pages.get(path).includes('href="/decouvrir"'), path + " back link");
    }
  }
  assert.doesNotMatch(sitemap, /<loc>https:\/\/dashflash\.fr\/(?:connexion|clients|devis|argent|entreprise|abonnement|administration)(?:\/|<)/);
  for (const path of ["/clients", "/devis", "/argent", "/abonnement", "/administration"]) {
    const response = await get(path);
    assert.ok([302, 307, 308].includes(response.status), path + " remains protected");
    assert.match(response.headers.get("x-robots-tag") ?? "", /noindex/);
  }
  for(const path of ["/mentions-legales","/conditions-utilisation","/conditions-vente","/confidentialite","/aide/assistant","/gestion-achats-fournitures-artisans"]){
    const res=await get(path);assert.equal(res.status,200,path);
    const html=await res.text();assert.match(html,/<h1(?:\s|>)/,path);
    if(path==="/conditions-vente")assert.match(html,/19,90/);
    if(path==="/mentions-legales")assert.match(html,/avant ouverture commerciale/);
    if(path==="/aide/assistant"){assert.match(html,/Questions fréquentes/);assert.doesNotMatch(html,/Poser la question à l’IA/);}
    if(path==="/gestion-achats-fournitures-artisans"){assert.match(html,/Rexel/);assert.match(html,/Leroy Merlin/);assert.match(html,/La Plateforme du Bâtiment/);assert.match(html,/aucun partenariat/);assert.ok(sitemap.includes(path));}
  }
  for(const path of ["/conditions-utilisation","/conditions-vente","/confidentialite","/mentions-legales","/gestion-achats-fournitures-artisans"])assert.ok(landing.includes('href="'+path+'"'),"vitrine link "+path);
  const api=await fetch(base+"/api/aide/assistant",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({question:"devis",consent:true})});
  assert.equal(api.status,503,"optional external AI disabled");
  console.log("Juridique, assistant d’aide (FAQ locale), page fournisseurs et API IA inactive : OK.");
  console.log("SEO local OK : 5 pages publiques, titres/canonicals uniques, données structurées, sitemap, liens internes, redirection et 5 accès privés protégés.");
} finally {
  server.kill();
}

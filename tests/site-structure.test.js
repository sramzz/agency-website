const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8").replace(/\r\n?/g, "\n");
const exists = (file) => fs.existsSync(path.join(root, file));

const publicRoutes = [
  "/",
  "/solutions/",
  "/solutions/organic-discovery/",
  "/solutions/paid-ads/",
  "/solutions/ai-automation/",
  "/locations/",
  "/locations/australia/",
  "/locations/netherlands/",
  "/locations/latam/",
  "/case-studies/",
  "/about/",
  "/journey/",
  "/contact/",
  "/privacy/",
  "/cookies/",
  "/legal/",
  "/blog/",
  "/blog/is-seo-still-relevant-ai-search/",
  "/blog/local-seo-google-maps-visibility/",
  "/blog/what-is-seo/",
  "/blog/ai-agents-vs-workflow-automation/",
  "/blog/website-visits-few-enquiries/",
  "/blog/website-not-showing-up-on-google/",
  "/blog/which-business-processes-to-automate-first/",
  "/blog/custom-software-benefits/",
  "/blog/how-to-build-ai-workflow/",
  "/blog/google-ads-for-service-businesses/",
  "/blog/measure-digital-marketing-results/",
];

const routeFile = (route) => route === "/" ? "index.html" : `${route.slice(1)}index.html`;
const supportingFiles = ["blog/how-to-build-ai-workflow/pilot-kit/index.html", "blog/google-ads-for-service-businesses/worksheet/index.html", "blog/measure-digital-marketing-results/scorecard/index.html"];
const publicFiles = [...publicRoutes.map(routeFile), ...supportingFiles];
const crmRoutes = ["/oral-10-crm/", "/oral-10-crm/privacidad/", "/oral-10-crm/condiciones/"];
const proposalFiles = [
  "proposals/titanium-gym-9c42e7/index.html",
  "proposals/titanium-gym-9c42e7/wellness-recommendation/index.html",
  "proposals/whatsapp-booking/index.html",
  "proposals/whatsapp-booking/es/index.html",
  "proposals/winpress/index.html",
  "proposals/winpress/es/index.html",
];

test("public source files are valid UTF-8", () => {
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const files = [...publicFiles, "404.html", "assets/css/styles.css", "assets/js/script.js"];
  for (const file of files) {
    assert.doesNotThrow(() => decoder.decode(fs.readFileSync(path.join(root, file))), `${file} should be valid UTF-8`);
  }
});

const walk = (directory) => fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
  if ([".git", ".kilo", ".cache", "docs", "node_modules", ".wrangler", "coverage", "dist", "build"].includes(entry.name)) return [];
  const absolute = path.join(directory, entry.name);
  return entry.isDirectory() ? walk(absolute) : [absolute];
});

const localTarget = (url) => {
  const clean = url.split(/[?#]/)[0];
  if (!clean || !clean.startsWith("/")) return null;
  if (clean === "/") return "index.html";
  if (clean.endsWith("/")) return `${clean.slice(1)}index.html`;
  return clean.slice(1);
};

const schemas = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .map((match) => JSON.parse(match[1]));

const cssBlocks = (source, marker) => {
  const blocks = [];
  let searchFrom = 0;
  while (searchFrom < source.length) {
    const markerIndex = source.indexOf(marker, searchFrom);
    if (markerIndex === -1) break;
    const openIndex = source.indexOf("{", markerIndex + marker.length);
    let depth = 0;
    for (let index = openIndex; index < source.length; index += 1) {
      if (source[index] === "{") depth += 1;
      if (source[index] === "}") depth -= 1;
      if (depth === 0) {
        blocks.push(source.slice(openIndex + 1, index));
        searchFrom = index + 1;
        break;
      }
    }
  }
  return blocks;
};

test("the public route and sitemap inventories are exact", () => {
  for (const file of publicFiles) assert.equal(exists(file), true, `${file} should exist`);

  const actualPublicIndexFiles = walk(root)
    .filter((file) => file.endsWith(`${path.sep}index.html`))
    .filter((file) => !file.includes(`${path.sep}proposals${path.sep}`))
    .map((file) => path.relative(root, file).replaceAll(path.sep, "/"))
    .sort();
  assert.deepEqual(actualPublicIndexFiles, [...publicFiles, ...crmRoutes.map(routeFile)].sort());

  const sitemapUrls = [...read("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  assert.deepEqual(sitemapUrls, publicRoutes.map((route) => `https://rankingrebels.com${route}`));
  assert.doesNotMatch(read("sitemap.xml"), /proposals|assets|404|onboarding|\/es\//);
});

test("Oral 10 CRM pages are linked and carry the requested crawler directives", () => {
  const robots = read("robots.txt");
  assert.ok(robots.split("\n").includes("Disallow: /oral-10-crm$"));
  assert.ok(robots.split("\n").includes("Disallow: /oral-10-crm/"));
  assert.doesNotMatch(read("sitemap.xml"), /oral-10-crm/);

  for (const route of crmRoutes) {
    const html = read(routeFile(route));
    assert.match(html, /<html lang="es-CO">/);
    assert.match(html, /<meta name="robots" content="noindex, nofollow" \/>/);
    assert.ok(html.includes(`rel="canonical" href="https://rankingrebels.com${route}"`));
    assert.ok(exists("oral-10-crm/styles.css"));
  }

  const home = read(routeFile(crmRoutes[0]));
  assert.ok(home.includes('href="https://vocero-crm.rankingrebels.com/login"'));
  assert.ok(home.includes('href="/oral-10-crm/privacidad/"'));
  assert.ok(home.includes('href="/oral-10-crm/condiciones/"'));
  assert.ok(home.includes('href="/oral-10-crm/condiciones/#soporte"'));
  assert.match(read(routeFile(crmRoutes[2])), /id="soporte"/);
});

test("every public route has complete indexable metadata and shared navigation", () => {
  for (const route of publicRoutes) {
    const file = routeFile(route);
    const html = read(file);
    assert.equal((html.match(/<h1(?:\s|>)/g) || []).length, 1, `${file} needs one H1`);
    assert.match(html, new RegExp(`rel="canonical" href="https://rankingrebels\\.com${route.replaceAll("/", "\\/")}"`));
    assert.match(html, /<meta name="description" content="[^"]+"/);
    assert.doesNotMatch(html, /name="robots" content="noindex/i);
    assert.equal((html.match(/class="desktop-nav"/g) || []).length, 1, `${file} needs one desktop navigation mount`);
    assert.equal((html.match(/id="mobile-nav"/g) || []).length, 1, `${file} needs one mobile navigation mount`);
    assert.equal((html.match(/href="\/assets\/css\/styles\.css/g) || []).length, 1, `${file} needs shared CSS`);
    assert.equal((html.match(/src="\/assets\/js\/script\.js/g) || []).length, 1, `${file} needs shared navigation JS`);
    for (const schema of schemas(html)) {
      if (schema["@type"] !== "FAQPage") continue;
      for (const item of schema.mainEntity) {
        assert.ok(html.includes(item.name), `${file}: FAQ schema question should be visible`);
        assert.ok(html.includes(item.acceptedAnswer.text), `${file}: FAQ schema answer should match visible copy`);
      }
    }
  }
});

test("the solutions picker is indexable, reachable and fully linked", () => {
  const picker = read("solutions/index.html");
  assert.match(picker, /<p class="eyebrow">Growth solutions<\/p>/);
  assert.match(picker, /<h1>Get found\. Create demand\. Remove the work that slows growth\.<\/h1>/);
  assert.equal((picker.match(/class="solution-picker-card"/g) || []).length, 3);

  for (const [route, name] of [
    ["/solutions/organic-discovery/", "Organic Discovery"],
    ["/solutions/paid-ads/", "Paid Ads"],
    ["/solutions/ai-automation/", "AI Automation"],
  ]) {
    assert.match(picker, new RegExp(`<a class="solution-picker-card" href="${route.replaceAll("/", "\\/")}">[\\s\\S]*?<h3>${name}<\\/h3>`));
  }

  const pickerSchema = schemas(picker).find((schema) => schema.mainEntity?.["@type"] === "ItemList");
  assert.ok(pickerSchema, "Solutions should include WebPage/ItemList structured data");
  assert.equal(pickerSchema.mainEntity.itemListElement.length, 3);

  const sharedScript = read("assets/js/script.js");
  assert.match(sharedScript, /Explore all solutions/);
  assert.equal((sharedScript.match(/href: "\/solutions\/"/g) || []).length, 2, "desktop and mobile navigation should link the picker");
});

test("the Australia hero map communicates restrained, interactive nationwide coverage", () => {
  const australia = read("locations/australia/index.html");
  const styles = read("assets/css/styles.css");

  assert.match(australia, /<span>Australia-wide coverage<\/span>/);
  assert.match(australia, /<svg class="australia-map overview-map"[^>]*role="group"[^>]*aria-labelledby="australia-map-title australia-map-desc"/);
  assert.match(australia, /<title id="australia-map-title">Australia-wide service coverage<\/title>/);
  assert.match(australia, /The markers show that Ranking Rebels works across Australia\. They do not represent offices or customer locations\./);
  assert.equal((australia.match(/class="market-marker market-marker-major"/g) || []).length, 5);
  assert.equal((australia.match(/class="market-marker market-marker-secondary"/g) || []).length, 7);
  assert.equal((australia.match(/class="market-marker market-marker-regional"/g) || []).length, 8);
  assert.equal((australia.match(/class="market-hit-area"/g) || []).length, 20);
  assert.equal((australia.match(/class="market-tooltip"/g) || []).length, 15);
  assert.equal((australia.match(/tabindex="0" role="img" aria-label="[^"]+"/g) || []).length, 20);
  assert.match(australia, /Hover or tap a dot to see the city\./);
  assert.match(australia, /src="\/assets\/js\/australia-map\.js/);
  for (const city of ["Sydney", "Melbourne", "Brisbane", "Perth", "Adelaide"]) {
    assert.match(australia, new RegExp(`<text class="market-label"[^>]*>${city}<\\/text>`));
  }
  for (const city of ["Canberra", "Gold Coast", "Hobart", "Darwin", "Newcastle", "Geelong", "Cairns", "Townsville", "Toowoomba", "Rockhampton", "Alice Springs", "Launceston", "Bunbury", "Albany", "Geraldton"]) {
    assert.match(australia, new RegExp(`<text class="market-tooltip"[^>]*>${city}<\\/text>`));
  }
  const reviewedCityCoordinates = {
    Brisbane: [504, 242], Sydney: [481, 338], Melbourne: [403, 401], Adelaide: [322, 355], Perth: [36, 309],
    Canberra: [455, 360], "Gold Coast": [505, 252], Hobart: [432, 487], Darwin: [229, 39], Newcastle: [488, 323], Geelong: [395, 406], Cairns: [413, 99],
    Townsville: [426, 128], Toowoomba: [487, 250], Rockhampton: [472, 184], "Alice Springs": [263, 188], Launceston: [430, 461], Bunbury: [33, 330], Albany: [62, 348], Geraldton: [20, 261],
  };
  for (const [city, [x, y]] of Object.entries(reviewedCityCoordinates)) {
    assert.match(australia, new RegExp(`data-city="${city}"[^>]*>[\\s\\S]*?<circle class="market-hit-area" cx="${x}" cy="${y}"[^>]*>[\\s\\S]*?<circle class="market-dot" cx="${x}" cy="${y}"`), `${city} should stay at its reference-mapped coordinates`);
  }

  const markerGeometry = [...australia.matchAll(/<g class="market-marker [^"]+" data-city="([^"]+)"[^>]*><circle class="market-hit-area" cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)]
    .map((match) => ({ city: match[1], x: Number(match[2]), y: Number(match[3]), radius: Number(match[4]) }));
  for (let markerIndex = 0; markerIndex < markerGeometry.length; markerIndex += 1) {
    for (let overlayIndex = markerIndex + 1; overlayIndex < markerGeometry.length; overlayIndex += 1) {
      const marker = markerGeometry[markerIndex];
      const overlay = markerGeometry[overlayIndex];
      const distance = Math.hypot(marker.x - overlay.x, marker.y - overlay.y);
      assert.ok(distance > overlay.radius, `${overlay.city}'s hit area should not cover ${marker.city}'s dot`);
    }
  }

  assert.doesNotMatch(australia, /map-zoom|East coast focus|market-pulse/);
  assert.doesNotMatch(styles, /\.map-zoom|@keyframes market-pulse/);
  assert.match(styles, /\.market-marker-regional \.market-dot\s*\{[^}]*opacity:\s*0\.52/);
  assert.match(styles, /@media \(max-width: 700px\)[\s\S]*?\.australia-map \.market-label,[\s\S]*?\.australia-map \.market-leader\s*\{[^}]*display:\s*none/);
  assert.match(styles, /\.market-marker\.is-active \.market-tooltip/);
  assert.match(styles, /\.market-marker:focus-visible \.market-tooltip/);
  assert.match(styles, /@media \(hover: hover\) and \(pointer: fine\)[\s\S]*?\.market-marker:hover \.market-tooltip/);
  assert.match(styles, /@media \(hover: hover\) and \(pointer: fine\)[\s\S]*?\.market-marker:hover \.market-dot\s*\{[^}]*filter:\s*url\(#market-glow\)/);
  assert.doesNotMatch(styles, /cursor:\s*help/);
  assert.match(styles, /@media \(max-width: 700px\)[\s\S]*?\.market-marker-major\.is-active \.market-label/);
});

test("the Australia platform ribbon is seamless, accessible and motion-safe", () => {
  const australia = read("locations/australia/index.html");
  const styles = read("assets/css/styles.css");
  const script = read("assets/js/platform-ribbon.js");
  const ribbon = australia.match(/<aside class="platform-ribbon"[\s\S]*?<\/aside>/)?.[0] || "";

  assert.match(australia, /<\/section>\s*<aside class="platform-ribbon"[\s\S]*?<\/aside>\s*<section class="section service-selector-section"/);
  assert.match(ribbon, /aria-label="Channel and platform coverage"/);
  assert.doesNotMatch(ribbon, /platform-ribbon-heading|platform-ribbon-title|Channel &amp; platform coverage/);
  assert.doesNotMatch(ribbon, /platform-ribbon-toggle|Pause animation|Resume animation/);
  assert.equal((ribbon.match(/<li>/g) || []).length, 10);
  for (const platform of ["Google", "Bing", "Google Maps", "Bing Maps", "Apple Maps", "ChatGPT", "Perplexity", "Copilot", "Instagram", "TikTok"]) {
    assert.match(ribbon, new RegExp(`<span>${platform.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}<\\/span>`));
  }

  assert.match(script, /cloneNode\(true\)/);
  assert.match(script, /setAttribute\('aria-hidden', 'true'\)/);
  assert.match(script, /setAttribute\('inert', ''\)/);
  assert.match(script, /matchMedia\('\(prefers-reduced-motion: reduce\)'\)/);
  assert.doesNotMatch(script, /platform-ribbon-toggle|Pause animation|Resume animation|is-paused/);
  assert.match(styles, /animation:\s*platform-ribbon-scroll 40s linear infinite/);
  assert.match(styles, /@keyframes platform-ribbon-scroll\s*\{[\s\S]*?translateX\(-50%\)/);
  assert.match(styles, /@media \(hover: hover\) and \(pointer: fine\)[\s\S]*?animation-play-state:\s*paused/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.platform-ribbon\.is-moving \.platform-ribbon-track\s*\{\s*animation:\s*none/);
  assert.match(styles, /\.platform-ribbon-viewport\s*\{\s*overflow-x:\s*auto/);
});

test("the Australia page targets digital marketing intent without weakening the booking promise", () => {
  const australia = read("locations/australia/index.html");
  const australiaSchemas = schemas(australia);

  assert.match(australia, /<title>Digital Marketing Agency Australia \| Ranking Rebels<\/title>/);
  assert.match(australia, /<meta name="description" content="Grow your Australian business with SEO, Google Maps, AI search visibility, paid ads and practical automation focused on calls, quotes and bookings\."/);
  assert.match(australia, /<h1 id="australia-title">Turn Australian searches into calls, quotes and bookings\.<\/h1>/);
  assert.match(australia, /Ranking Rebels helps businesses show up when customers are ready to act\./);
  assert.match(australia, /Google, Bing, Maps and ChatGPT/);
  assert.doesNotMatch(australia, /service businesses/i);

  const serviceSchema = australiaSchemas.find((schema) => schema["@type"] === "Service");
  assert.equal(serviceSchema.name, "Digital marketing services in Australia");
  assert.deepEqual(serviceSchema.serviceType, [
    "Digital marketing",
    "Search Engine Optimization",
    "Generative Engine Optimization",
    "Local SEO",
    "Paid advertising management",
    "Marketing automation",
  ]);

  const breadcrumbSchema = australiaSchemas.find((schema) => schema["@type"] === "BreadcrumbList");
  assert.deepEqual(breadcrumbSchema.itemListElement.map((item) => item.name), ["Home", "Locations", "Australia"]);

  assert.match(read("index.html"), /<h3>Digital marketing in Australia<\/h3>/);
  assert.match(read("locations/index.html"), />Explore digital marketing in Australia<\/a>/);
});

test("the Australia page links to the Journey without repeating its process", () => {
  const australia = read("locations/australia/index.html");

  assert.doesNotMatch(australia, /australia-process|process-track|australia-journey-bridge|journey-bridge-title/);
  assert.match(australia, /<section class="section final-cta australia-final-cta" aria-labelledby="final-cta-title">[\s\S]*?<a class="button button-secondary" href="\/journey\/">See how we work<\/a>[\s\S]*?<\/section>/);
});

test("the Netherlands and LATAM pages use the search-led market landing structure", () => {
  const pages = [
    {
      file: "locations/netherlands/index.html",
      title: "Digital Marketing Agency Netherlands | Ranking Rebels",
      description: "Reach Dutch and international customers through SEO, local search, AI visibility, paid ads and automation built for the Netherlands market.",
      h1: "Turn Dutch and English search demand into qualified enquiries.",
      canonical: "https://rankingrebels.com/locations/netherlands/",
      market: "Netherlands",
      service: "Digital marketing services in the Netherlands",
      mapAsset: "/assets/images/locations/netherlands/netherlands-svgrepo-com.svg",
      markers: ["Amsterdam", "Rotterdam", "The Hague", "Utrecht", "Eindhoven", "Groningen", "Maastricht"],
      markerPositions: { Amsterdam: [209, 217], Rotterdam: [183, 307], "The Hague": [143, 271], Utrecht: [236, 267], Eindhoven: [286, 349], Groningen: [391, 60], Maastricht: [315, 494] },
    },
    {
      file: "locations/latam/index.html",
      title: "Digital Marketing Agency Latin America | Ranking Rebels",
      description: "SEO, paid ads and practical automation for businesses across Latin America. Bring in more calls, enquiries and sales. Request a search audit.",
      h1: "Get found when customers are ready to book.",
      canonical: "https://rankingrebels.com/locations/latam/",
      market: "Latin America",
      service: "Digital marketing services in Latin America",
      mapAsset: "/assets/images/locations/latam/earth-america-svgrepo-com.svg",
      markers: ["Mexico City", "Bogotá", "Medellín", "Lima", "Santiago", "Buenos Aires", "São Paulo"],
      markerPositions: { "Mexico City": [150, 224], Bogotá: [266, 304], Medellín: [260, 291], Lima: [254, 357], Santiago: [274, 454], "Buenos Aires": [319, 452], "São Paulo": [347, 403] },
    },
  ];

  for (const page of pages) {
    const html = read(page.file);
    const parsedSchemas = schemas(html);
    assert.match(html, new RegExp(`<title>${page.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}<\\/title>`));
    assert.match(html, new RegExp(`<meta name="description" content="${page.description.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`));
    assert.match(html, new RegExp(`<link rel="canonical" href="${page.canonical.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`));
    assert.equal((html.match(/<h1\b/g) || []).length, 1);
    assert.match(html, new RegExp(`<h1[^>]*>${page.h1.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}<\\/h1>`));
    assert.doesNotMatch(html, /service businesses|<section id="plans"|process-track|class="timeline"/i);
    for (const id of ["platform-coverage", "service-selector", "verified-results", "solution-routes", "faq"]) assert.match(html, new RegExp(`id="${id}"`));
    for (const marker of page.markers) assert.match(html, new RegExp(`aria-label="${marker}"`));
    for (const [marker, [x, y]] of Object.entries(page.markerPositions)) {
      assert.match(html, new RegExp(`aria-label="${marker}"[^>]*><circle class="market-hit-area" cx="${x}" cy="${y}"`));
    }
    assert.match(html, new RegExp(`href="${page.mapAsset.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`));
    assert.match(html, /They do not represent offices or customer locations\./);
    assert.match(html, /href="\/journey\/">See how we work<\/a>/);

    const service = parsedSchemas.find((schema) => schema["@type"] === "Service");
    const breadcrumb = parsedSchemas.find((schema) => schema["@type"] === "BreadcrumbList");
    const faq = parsedSchemas.find((schema) => schema["@type"] === "FAQPage");
    assert.equal(service.name, page.service);
    assert.equal(breadcrumb.itemListElement.at(-1).name, page.market);
    assert.equal(faq.mainEntity.length, 6);
    for (const item of faq.mainEntity) {
      assert.ok(html.includes(`<summary>${item.name}</summary><p>${item.acceptedAnswer.text}</p>`), `${page.file} visible FAQ matches schema`);
    }
  }

  const netherlands = read("locations/netherlands/index.html");
  assert.equal((netherlands.match(/Latin America case study/g) || []).length, 3);
  assert.match(read("index.html"), /<h3>Digital marketing in the Netherlands<\/h3>/);
  assert.match(read("index.html"), /<h3>Digital marketing in Latin America<\/h3>/);
  assert.match(read("locations/index.html"), />Explore digital marketing in the Netherlands<\/a>/);
  assert.match(read("locations/index.html"), />Explore digital marketing in Latin America<\/a>/);
});

test("market landing pages share the ribbon fallback and scoped responsive styles", () => {
  const styles = read("assets/css/styles.css");
  const ribbon = read("assets/js/platform-ribbon.js");
  const mapArtwork = [
    read("assets/images/locations/netherlands/netherlands-svgrepo-com.svg"),
    read("assets/images/locations/latam/earth-america-svgrepo-com.svg"),
  ];
  assert.match(ribbon, /document\.querySelector\('\.platform-ribbon'\)/);
  assert.match(styles, /:is\(\.australia-page, \.market-landing-page(?:, \.organic-discovery-page)?\) \.platform-ribbon/);
  assert.match(styles, /:is\(\.australia-page, \.market-landing-page\) \.solution-picker-image/);
  assert.match(styles, /\.market-landing-page \.market-hero/);
  assert.match(styles, /@media \(max-width: 700px\)[\s\S]*?\.coverage-map \.market-tooltip/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?animation: none/);
  assert.doesNotMatch(styles, /\.coverage-land-artwork\s*\{[^}]*filter:/);
  for (const artwork of mapArtwork) {
    assert.match(artwork, /<linearGradient id="map-land-fill"/);
    assert.match(artwork, /stop-color="#210c13"/);
    assert.match(artwork, /stop-color="#0d0508"/);
    assert.match(artwork, /stroke="#f8fafc"|stroke:#f8fafc/);
    assert.match(artwork, /stroke-opacity="0\.26"|stroke-opacity:0\.26/);
  }
});

test("the homepage follows the selected search-led growth structure", () => {
  const home = read("index.html");
  assert.match(home, /<title>International SEO &amp; GEO Agency \| Ranking Rebels<\/title>/);
  assert.match(home, /<meta name="description" content="Grow through SEO, AI search visibility, paid ads and practical automation\. Ranking Rebels serves businesses across Australia, Europe and Latin America\."/);
  assert.match(home, /<h1>Get found <span>wherever<\/span> your customers search and ask\.<\/h1>/);
  assert.match(home, /<\/section>\s*<section class="section service-selector-section" id="service-selector"/, "the selector should immediately follow the hero");
  assert.doesNotMatch(home, /discovery-band|id="ai-automation"|social-proof-section|evidence-title/);
  const sectionIds = [
    'class="hero home-hero"',
    'id="service-selector"',
    'id="customer-results"',
    'id="solution-routes"',
    'id="growth-flywheel"',
    'id="markets-served"',
    'id="faq"',
    'class="section final-cta"',
  ];
  let previousIndex = -1;
  for (const marker of sectionIds) {
    const index = home.indexOf(marker);
    assert.ok(index > previousIndex, `${marker} should appear in the selected order`);
    previousIndex = index;
  }

  assert.equal((home.match(/class="customer-result-card"/g) || []).length, 3);
  for (const [anchor, logo, metric] of [
    ["petrogrease", "petrogrease-logo.webp", "24.8k paid clicks · 4.65k organic clicks"],
    ["terraformados-antioquia", "terraformados-antioquia-logo.png", "7.58k paid · 3.83k organic clicks · position 7"],
    ["tejas-trading", "tejas-trading-logo.webp", "56k active users · 55k new users"],
  ]) {
    assert.match(home, new RegExp(`href="/case-studies/#${anchor}"`));
    assert.ok(home.includes(`/assets/images/case-studies/${logo}`));
    assert.ok(home.includes(metric));
  }

  assert.equal((home.match(/class="solution-picker-card"/g) || []).length, 3);
  for (const [route, image] of [
    ["organic-discovery", "organic-discovery-search.png"],
    ["paid-ads", "paid-ads-platforms.png"],
    ["ai-automation", "ai-automation-workflow.png"],
  ]) {
    assert.match(home, new RegExp(`href="/solutions/${route}/"`));
    assert.ok(home.includes(`/assets/images/home/${image}`));
  }

  assert.equal((home.match(/class="process-flywheel-step"/g) || []).length, 4);
  for (const anchor of ["discovery", "prioritisation-strategy", "launch", "improvement"]) {
    assert.match(home, new RegExp(`href="/journey/#${anchor}"`));
    assert.match(read("journey/index.html"), new RegExp(`id="${anchor}"`));
  }

  assert.equal((home.match(/href="\/locations\/(?:australia|netherlands|latam)\/"/g) || []).length, 3);
  assert.equal((home.match(/<a class="feature-card market-card" href="\/locations\/(?:australia|netherlands|latam)\/">/g) || []).length, 3, "each market card should be one complete link target");
  assert.equal((home.match(/<details>/g) || []).length, 8);
  const faqSchema = schemas(home).find((schema) => schema["@type"] === "FAQPage");
  assert.equal(faqSchema.mainEntity.length, 8);

  const styles = read("assets/css/styles.css");
  const reducedMotionBlocks = cssBlocks(styles, "@media (prefers-reduced-motion: reduce)");
  assert.ok(reducedMotionBlocks.some((block) => /\.process-flywheel::before\s*\{[^}]*animation:\s*none/.test(block)), "the flywheel should stop under reduced motion");
});

test("the homepage keeps the approved direct, humanized messaging", () => {
  const home = read("index.html");
  assert.match(home, /<h2 id="customer-results-title">Real customers\. Results we built together\.<\/h2>/);
  assert.match(home, /<h2 id="solutions-title">Choose where you want to grow first\.<\/h2>/);
  assert.match(home, /<h2 id="growth-flywheel-title">A growth flywheel built around your goals\.<\/h2>/);
  assert.match(home, /<h2 id="markets-title">Local search, shaped for three markets\.<\/h2>/);
  assert.match(home, /<h2 id="faq-title">Questions clients ask before we start\.<\/h2>/);
  assert.equal((home.match(/<span class="process-flywheel-link">See this stage<\/span>/g) || []).length, 4);
  assert.doesNotMatch(home, /growth engine|operational friction|compounding growth system|commercial demand/i);

  const visibleFaq = [...home.matchAll(/<details><summary>([^<]+)<\/summary><p>([^<]+)<\/p><\/details>/g)]
    .map((match) => ({ question: match[1], answer: match[2] }));
  const faqSchema = schemas(home).find((schema) => schema["@type"] === "FAQPage");
  const structuredFaq = faqSchema.mainEntity
    .map((item) => ({ question: item.name, answer: item.acceptedAnswer.text }));
  assert.deepEqual(structuredFaq, visibleFaq, "homepage FAQ schema should exactly match visible questions and answers");
});

test("the homepage uses the dark design system without light section bands", () => {
  const home = read("index.html");
  const styles = read("assets/css/styles.css");

  assert.doesNotMatch(home, /section-theme-(?:paper|warm)/, "the homepage should not opt into light section themes");
  assert.match(styles, /\.editorial-site #home > \.section\s*\{[^}]*background:\s*var\(--primary\)/);
  assert.match(styles, /\.editorial-site \.service-selector-section \.service-selector\s*\{[^}]*background:\s*#f2f0ec[^}]*color:\s*var\(--primary\)/i);
  assert.match(styles, /\.editorial-site \.service-selector-section \.service-option\s*\{[^}]*background:\s*#f2f0ec[^}]*color:\s*var\(--primary\)/i);
  assert.match(styles, /\.editorial-site #home \.customer-result-card\s*\{[^}]*background:\s*var\(--surface-card\)[^}]*color:\s*var\(--neutral\)/);
  assert.match(styles, /\.editorial-site #home \.process-flywheel-step a\s*\{[^}]*background:\s*var\(--surface-card\)[^}]*color:\s*var\(--neutral\)/);
  assert.match(styles, /\.editorial-site #home \.process-flywheel-hub\s*\{[^}]*background:\s*#f2f0ec[^}]*color:\s*var\(--primary\)/i);
  assert.match(styles, /\.editorial-site #home > \.final-cta\s*\{[^}]*background:[^}]*var\(--primary\)/);
  assert.doesNotMatch(styles, /\.editorial-site #home > \.final-cta\s*\{[^}]*var\(--surface\)/);
});

test("the journey page presents the partnership flywheel in a clear, stable order", () => {
  const journey = read("journey/index.html");
  const stageIds = ["discovery", "prioritisation-strategy", "launch", "improvement"];
  let previousIndex = -1;

  for (const id of stageIds) {
    const index = journey.indexOf(`id="${id}"`);
    assert.ok(index > previousIndex, `${id} should appear in journey order`);
    previousIndex = index;
  }

  assert.match(journey, /What we learn after launch shapes the next round of Discovery\./);
  assert.match(journey, /We decide what to keep, change or stop, then choose what goes back into Discovery\./);
  assert.equal((journey.match(/<figure class="journey-photo-placeholder/g) || []).length, 2);
  assert.match(journey, /src="\/assets\/images\/journey\/client-partnership-handshake\.png"[^>]*alt="A Ranking Rebels strategist shaking hands with a client during a partnership meeting"/);
  assert.match(journey, /src="\/assets\/images\/journey\/strategy-presentation-session\.png"[^>]*alt="A Ranking Rebels strategist presenting marketing growth results to a client team"/);
  assert.doesNotMatch(journey, /<figcaption>/);
  assert.ok(journey.includes("We join your team instead of sitting on the sidelines. Every month, we work through priorities together. You can also speak directly with the marketers doing the work whenever a question or shared task comes up."));
  assert.doesNotMatch(journey, /task factory|If it doesn’t serve your goals|journey-rebel-line/);

  const header = journey.match(/<header class="site-header">[\s\S]*?<\/header>/)?.[0];
  assert.equal(
    header,
    '<header class="site-header">\n      <a class="brand" href="/" aria-label="Ranking Rebels home"><span class="brand-mark">RR</span><span>Ranking Rebels</span></a>\n      <nav class="desktop-nav" aria-label="Primary navigation"></nav>\n      <div class="header-actions"><a class="header-cta" href="https://wa.me/61439499441" data-lead-capture target="_blank" rel="noreferrer">Hire us!</a></div>\n      <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="mobile-nav" aria-label="Open navigation"><span></span><span></span><span></span></button>\n    </header>',
  );
});

test("the journey layout is page-scoped, responsive and motion-safe", () => {
  const styles = read("assets/css/styles.css");

  assert.match(styles, /\.journey-page \.journey-hero\s*\{/);
  assert.match(styles, /\.journey-page \.journey-timeline\s*\{/);
  assert.match(styles, /\.journey-page \.journey-stage-card\s*\{/);
  assert.match(styles, /\.journey-page \.journey-photo-placeholder\s*\{/);
  assert.match(styles, /\.journey-page \.journey-photo-placeholder-process > img\s*\{[\s\S]*?aspect-ratio:\s*1672 \/ 941/);
  assert.match(styles, /\.journey-page \.journey-loop:focus-visible/);
  assert.match(styles, /@media \(max-width: 700px\)[\s\S]*?\.journey-page \.journey-stage\s*\{[\s\S]*?grid-template-columns:\s*1fr/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.journey-page \.journey-loop\s*\{[\s\S]*?scroll-behavior:\s*auto/);
});

test("navigation exposes exactly three solutions and three markets", () => {
  const script = read("assets/js/script.js");
  for (const expected of [
    'label: "Organic Discovery"', 'href: "/solutions/organic-discovery/"',
    'label: "Paid Ads"', 'href: "/solutions/paid-ads/"',
    'label: "AI Automation"', 'href: "/solutions/ai-automation/"',
    'name: "Australia"', 'href: "/locations/australia/"',
    'name: "Netherlands"', 'href: "/locations/netherlands/"',
    'name: "LATAM"', 'href: "/locations/latam/"',
  ]) assert.ok(script.includes(expected), `${expected} should be configured`);

  assert.equal((script.match(/const solutionLinks = \[/g) || []).length, 1);
  assert.equal((script.match(/const marketLocations = \[/g) || []).length, 1);
  for (const contract of ["aria-expanded", "aria-controls", "aria-haspopup", "aria-current", "ArrowDown", "Escape"]) {
    assert.ok(script.includes(contract), `navigation should retain ${contract}`);
  }
  assert.match(script, /Explore all solutions/);
  assert.match(script, /Choose a market/);
  assert.match(script, /label: "Contact", href: "\/contact\/"/);
  assert.doesNotMatch(script, /officeLocations|data-office|Medellín|Amsterdam|Melbourne/);
});

test("public links and assets resolve without retired routes", () => {
  const retired = /\/(?:services|onboarding|es|seo-agency|local-seo|technical-seo|seo-content|google-business-profile|google-ads-management|locations\/europe|locations\/latin-america|locations\/australia\/(?:melbourne|sydney|brisbane|gold-coast))(?:\/|["#?])/;

  for (const file of [...publicFiles, "404.html"]) {
    const html = read(file);
    assert.doesNotMatch(html, retired, `${file} should not link a retired route`);
    const urls = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((match) => match[1]);
    for (const url of urls) {
      const target = localTarget(url);
      if (target) assert.equal(exists(target), true, `${file}: ${url} should resolve`);
    }
  }
});

test("production images are organized, SEO-named and have appropriate alt contracts", () => {
  const imageExtensions = /\.(?:avif|gif|jpe?g|png|svg|webp)$/i;
  const imageFiles = walk(root).filter((file) => imageExtensions.test(file));
  const rootIcons = new Set(["apple-touch-icon.png", ...[16, 32, 48, 96, 192, 512].map((size) => `favicon-${size}x${size}.png`)]);
  for (const absolute of imageFiles) {
    const relative = path.relative(root, absolute);
    assert.ok(rootIcons.has(relative) || relative.startsWith(`assets${path.sep}images${path.sep}`) || relative.startsWith(`docs${path.sep}qa${path.sep}`), `${relative} should be under assets/images or docs/qa`);
    if (!relative.startsWith(`assets${path.sep}images${path.sep}`)) continue;
    assert.match(path.basename(relative), /^[a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+$/, `${relative} needs a descriptive lowercase hyphenated filename`);
  }

  for (const file of [...publicFiles, ...proposalFiles]) {
    const html = read(file);
    for (const match of html.matchAll(/<img\b[^>]*>/g)) {
      const tag = match[0];
      const src = tag.match(/src="([^"]+)"/)?.[1];
      if (/data-evidence-image/.test(tag)) {
        assert.match(read("proposals/titanium-gym-9c42e7/script.js"), /image\.alt = thumbnail\?\.alt/);
        continue;
      }
      assert.ok(src?.startsWith("/assets/images/"), `${file}: production image should use /assets/images/`);
      const alt = tag.match(/\balt="([^"]*)"/);
      assert.ok(alt, `${file}: image needs alt text`);
      if (alt[1] === "") assert.match(tag, /aria-hidden="true"/, `${file}: decorative image should be hidden`);
      else assert.doesNotMatch(alt[1], /^(?:image|photo|picture) of\b|\.(?:png|jpe?g|webp|svg)$/i, `${file}: alt text should be natural`);
    }
  }

  const hashes = new Map();
  for (const absolute of imageFiles.filter((file) => file.includes(`${path.sep}assets${path.sep}images${path.sep}`))) {
    const hash = crypto.createHash("sha256").update(fs.readFileSync(absolute)).digest("hex");
    const relative = path.relative(root, absolute).split(path.sep).join("/");
    // Public ribbon assets intentionally retain their private proposal originals.
    const proposalLogo = relative.startsWith("assets/images/proposals/titanium-gym-9c42e7/logo-");
    const sharedCopy = hashes.get(hash) === `assets/images/platforms/${path.basename(relative)}`;
    assert.ok(!hashes.has(hash) || (proposalLogo && sharedCopy), `${relative} duplicates ${hashes.get(hash)}`);
    hashes.set(hash, relative);
  }
});

test("retired URL equivalents have the exact Cloudflare redirects", () => {
  const expected = [
    "/seo-agency/ /solutions/organic-discovery/ 301",
    "/local-seo/ /solutions/organic-discovery/ 301",
    "/technical-seo/ /solutions/organic-discovery/ 301",
    "/seo-content/ /solutions/organic-discovery/ 301",
    "/google-business-profile/ /solutions/organic-discovery/ 301",
    "/google-ads-management/ /solutions/paid-ads/ 301",
    "/locations/australia/melbourne/ /locations/australia/ 301",
    "/locations/australia/sydney/ /locations/australia/ 301",
    "/locations/australia/brisbane/ /locations/australia/ 301",
    "/locations/australia/gold-coast/ /locations/australia/ 301",
    "/locations/europe/ /locations/ 301",
    "/locations/europe/amsterdam/ /locations/netherlands/ 301",
    "/locations/europe/netherlands/ /locations/netherlands/ 301",
    "/locations/latin-america/medellin/ /locations/latam/ 301",
  ];
  assert.deepEqual(read("_redirects").trim().split(/\r?\n/), expected);
});

test("retired content is absent and the normal 404 is noindex", () => {
  for (const removed of ["onboarding", "es", "local-seo", "technical-seo", "seo-content", "google-business-profile", "locations/europe", "locations/latin-america"]) {
    assert.equal(exists(removed), false, `${removed} should be removed`);
  }
  const notFound = read("404.html");
  assert.match(notFound, /name="robots" content="noindex, follow"/);
  assert.equal((notFound.match(/<h1(?:\s|>)/g) || []).length, 1);
});

test("proposals stay unlisted, functional and private-by-directive", () => {
  const sitemap = read("sitemap.xml");
  const robots = read("robots.txt");
  assert.match(robots, /Disallow: \/proposals\//);
  assert.match(robots, /Disallow: \/assets\/images\/proposals\//);

  for (const file of proposalFiles) {
    const html = read(file);
    assert.match(html, /name="robots" content="noindex,nofollow,noarchive,nosnippet(?:,noimageindex)?"/);
    assert.doesNotMatch(sitemap, new RegExp(path.dirname(file).replaceAll("/", "\\/")));
    for (const url of [...html.matchAll(/(?:href|src|data-evidence-src)="([^"]+)"/g)].map((match) => match[1])) {
      const target = localTarget(url);
      if (target) assert.equal(exists(target), true, `${file}: ${url} should resolve`);
    }
  }

  const publicCopy = [...publicFiles, "404.html", "assets/js/script.js"].map(read).join("\n");
  assert.doesNotMatch(publicCopy, /\/proposals\//);
});

test("offering terminology is Solutions while semantic service phrases remain valid", () => {
  const publicText = [...publicFiles, "404.html", "assets/js/script.js"].map(read).join("\n");
  assert.doesNotMatch(publicText, /\/services\//i);
  assert.doesNotMatch(publicText.replace(/"@type"\s*:\s*"Service"/g, ""), />\s*Services\s*</i);
  assert.match(publicText, /service businesses/i, "semantic service-business wording should remain");
  assert.match(publicText, /"@type"\s*:\s*"Service"/, "Schema.org Service types should remain");
});

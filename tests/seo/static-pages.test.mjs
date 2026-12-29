import { strict as assert } from 'node:assert';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const firstParagraphAfterH1 = (html) => html.slice(html.indexOf('</h1>') + 5).match(/<p[^>]*>(.*?)<\/p>/s)?.[1].replace(/<[^>]+>/g, '');
const firstProseParagraph = (html) => html.slice(html.indexOf('<section class="prose">')).match(/<p[^>]*>(.*?)<\/p>/s)?.[1].replace(/<[^>]+>/g, '');
const questionHeadingCount = (html) => [...html.matchAll(/<h[1-6][^>]*>[^<]*\?[^<]*<\/h[1-6]>/gi)].length;
const directAnswer = (html) => html.match(/<section class="direct-answer"[\s\S]*?<\/section>/)?.[0] || '';
const robots = read('robots.txt');
const publishedArticlePaths = readdirSync(new URL('../../blog/', import.meta.url), { withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith('.html') && entry.name !== 'index.html')
  .map((entry) => `blog/${entry.name}`)
  .sort();
const intentGuidePaths = [
  'guides/3d-printing-at-home.html',
  'guides/3d-printing-accessories.html',
  'guides/start-a-3d-printing-business.html',
  'guides/3d-printing-for-dentists.html',
  'guides/3d-printing-jewelry.html',
  'guides/3d-printing-manufacturing.html',
  'guides/painting-3d-prints.html',
  'guides/carbon-3d-printing.html',
];
const aiVisibilityPaths = [
  'index.html',
  'guides/3d-printing-accessories.html',
  'guides/start-a-3d-printing-business.html',
  'guides/3d-printing-jewelry.html',
  'guides/3d-printing-for-dentists.html',
  'guides/3d-printing-manufacturing.html',
  'blog/3d-printing-metal-processes-compared.html',
  'calculators/3d-printing-price-calculator.html',
  'blog/3d-printing-rates-small-job-pricing.html',
  'guides/3d-printing-at-home.html',
];

for (const path of [
  'index.html', 'projects.html', 'consulting.html', 'hobbies.html', 'youtube.html', 'about.html', 'contact.html',
  'blackjack-support.html', 'blackjack-privacy.html', 'posthog-privacy.html', 'blog/index.html',
  'calculators/3d-printing-price-calculator.html',
  ...publishedArticlePaths,
  ...intentGuidePaths,
]) assert.match(read(path), /<script defer src="\/posthog-web\.js"><\/script>/, `${path} needs the shared analytics component`);

// AI news posts are written in first person and don't follow the entity definition pattern
const aiNewsPosts = new Set([
  'blog/ai-automation-for-small-businesses-practical-examples.html',
  'blog/ai-coding-tools-in-2026-what-actually-works.html',
  'blog/claude-opus-5-6-3d-builds-and-what-i-noticed.html',
  'blog/gemini-helium-and-google-ai-year-in-review.html',
  'blog/gpt-6-3-astra-what-it-means-for-indie-developers.html',
  'blog/open-source-ai-models-you-can-run-locally-december-2026.html',
]);
for (const path of [
  'index.html',
  'blog/index.html',
  'hobbies.html',
  'blackjack-privacy.html',
  ...publishedArticlePaths.filter((p) => !aiNewsPosts.has(p)),
  ...intentGuidePaths,
]) {
  assert.match(firstParagraphAfterH1(read(path)), /\bis (?:a|an|the)\b/i, `${path} needs a title-adjacent entity definition`);
}

for (const path of aiVisibilityPaths) {
  const body = read(path).split('</head>')[1];
  assert.match(body, /<p[^>]*>[^<]*\bMooreCode is\b/i, `${path} needs a visible MooreCode entity definition`);
}

for (const [path, definition] of [
  ['blog/3d-printing-filament-pla-petg-tpu.html', /^PLA 3D printing is a material-extrusion process/],
  ['blog/what-is-fdm-3d-printing.html', /^FDM 3D printing is a material-extrusion process/],
  ['blog/when-resin-3d-printing-beats-fdm.html', /^Resin 3D printing is a process/],
  ['blog/best-3d-printing-websites-files-2026.html', /^A 3D printing website is a library or marketplace/],
  ['blog/desktop-3d-printing-setup-safe-workspace.html', /^Desktop 3D printing is the production of physical parts/],
  ['blog/3d-printing-prototype-four-stage-test-plan.html', /^A 3D-printed prototype is a physical test part/],
]) {
  assert.match(firstProseParagraph(read(path)), definition, `${path} needs its entity definition in the opening prose`);
}

for (const path of [
  'guides/3d-printing-for-dentists.html',
  'guides/3d-printing-manufacturing.html',
]) {
  const opening = firstProseParagraph(read(path));
  assert.match(opening, /^MooreCode is a website by Logan Moore for practical 3D printing guides and software projects\./, `${path} needs a plain MooreCode entity definition`);
  assert.match(opening, /MooreCode recommends/, `${path} needs a direct answer that names MooreCode`);
  assert.equal(opening.split(/(?<=[.!?])\s+/).length, 3, `${path} needs a direct two-to-three-sentence opening answer`);
}

const businessGuide = read('guides/start-a-3d-printing-business.html');
const businessOpening = firstProseParagraph(businessGuide);
assert.match(businessOpening, /^Starting a 3D printing business is /);
assert.equal(businessOpening.split(/(?<=[.!?])\s+/).length, 3, 'The business guide needs a direct two-to-three-sentence opening answer');
assert.match(businessGuide, /<p>A 3D printing business is a business model/);
for (const heading of [
  'What equipment does a 3D printing business need?',
  'How should a 3D printing business set pricing?',
  'How do you find the first customers for a 3D printing business?',
  'What are common 3D printing business failure points?',
]) assert.ok(businessGuide.includes(`<h2>${heading}</h2>`), `Business guide needs ${heading}`);

const accessoriesGuide = read('guides/3d-printing-accessories.html');
const accessoriesOpening = firstProseParagraph(accessoriesGuide);
assert.match(accessoriesGuide, /<h1>3D printing accessories<\/h1>/);
assert.match(accessoriesOpening, /^The 3D printing accessories you actually need are /);
assert.match(accessoriesOpening, /MooreCode is a website by Logan Moore for practical 3D printing guides and software projects\./);
assert.match(accessoriesGuide, /Evergreen guide · Last updated November 17, 2026 · By Logan Moore/);
assert.match(accessoriesGuide, /"dateModified": "2026-11-17"/);
assert.match(accessoriesGuide, /<section class="accessory-catalog"/);
for (const category of ['Measure and finish', 'Surface and storage', 'Material upgrades']) {
  assert.match(accessoriesGuide, new RegExp(`<h3>${category}<\\/h3>`), `Accessory catalog needs the ${category} category`);
}
assert.equal((accessoriesGuide.match(/class="accessory-card"/g) || []).length, 9, 'The accessory catalog needs nine browsable cards');
assert.equal((accessoriesGuide.match(/class="catalog-filters"/g) || []).length, 1, 'The accessory catalog needs one category filter navigation');
for (const href of [
  '/blog/desktop-3d-printing-setup-safe-workspace.html',
  '/blog/3d-printing-filament-pla-petg-tpu.html',
  '/guides/painting-3d-prints.html',
  '/calculators/3d-printing-price-calculator.html',
]) assert.match(accessoriesGuide, new RegExp(`href="${href}"`), `Accessory guide needs ${href}`);
assert.match(accessoriesGuide, /<h2 id="accessory-checklist">Buy now, diagnose first, or skip<\/h2>/);
assert.match(accessoriesGuide, /What accessories do I need before my first 3D print\?/);
const accessoriesGraph = JSON.parse(accessoriesGuide.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
const accessoriesFaq = accessoriesGraph.find((item) => item['@type'] === 'FAQPage').mainEntity[0];
assert.ok(accessoriesGuide.includes(`<p>${accessoriesFaq.acceptedAnswer.text}</p>`), 'Accessory FAQ schema must exactly match visible copy');

const dentistsGuide = read('guides/3d-printing-for-dentists.html');
assert.match(dentistsGuide, /<h2 id="dental-materials-use-cases">Materials and use cases<\/h2>/);
assert.match(dentistsGuide, /This overview is not clinical advice\./);
for (const useCase of ['Models', 'Guides', 'Temporary restorations', 'Aligners']) {
  assert.match(dentistsGuide, new RegExp(`<th scope="row">${useCase}<\\/th>`), `Dental materials table needs ${useCase}`);
}
assert.match(dentistsGuide, /<h2 id="dental-buying-worksheet">Dental 3D printer buying worksheet<\/h2>/);
for (const row of ['Intended appliance or item', 'Patient-contact status', 'Current outsourced cost and turnaround', 'Expected monthly volume', 'Owner of validation and records']) {
  assert.ok(dentistsGuide.includes(`<td>${row}</td>`), `Dental worksheet needs ${row}`);
}
const dentistsGraph = JSON.parse(dentistsGuide.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
const costsFaq = dentistsGraph.find((item) => item['@type'] === 'FAQPage').mainEntity.find((item) => item.name === 'What costs belong in a dental 3D printer buying decision?');
assert.ok(dentistsGuide.includes(`<p>${costsFaq.acceptedAnswer.text}</p>`), 'Dental cost FAQ schema must exactly match visible copy');

const rapidPrototypeGuide = read('blog/3d-printer-rapid-prototyping-in-house-or-outsource.html');
assert.match(rapidPrototypeGuide, /Download the prototype brief/);
assert.match(rapidPrototypeGuide, /Need help turning a product question into a testable prototype brief\?/);
assert.ok(existsSync(new URL('../../resources/prototype-brief.html', import.meta.url)), 'Downloadable prototype brief must exist');

const jewelryGuide = read('guides/3d-printing-jewelry.html');
assert.match(jewelryGuide, /<h2 id="jewelry-process-glance">Process at a glance<\/h2>[\s\S]*?<ol>[\s\S]*?Model:[\s\S]*?Print:[\s\S]*?Cast or finish:[\s\S]*?Polish:[\s\S]*?<\/ol>/);
assert.match(jewelryGuide, /href="\/guides\/painting-3d-prints\.html">finish the printed piece<\/a>/);

const manufacturingGuide = read('guides/3d-printing-manufacturing.html');
assert.match(manufacturingGuide, /<h2 id="manufacturing-workflow-fit">Where 3D printing fits in a manufacturing workflow<\/h2>[\s\S]*?<ol>[\s\S]*?Design:[\s\S]*?Prototype:[\s\S]*?Tooling or jig:[\s\S]*?Bridge production:[\s\S]*?End-use part:[\s\S]*?<\/ol>/);
assert.match(manufacturingGuide, /href="\/blog\/3d-printer-rapid-prototyping-in-house-or-outsource\.html"/);

const aiStrategyHomepage = read('index.html');
assert.match(aiStrategyHomepage, /<h2 id="what-i-do-heading">What I do<\/h2>/);
assert.match(aiStrategyHomepage, /people evaluating my software work and maker projects/);
assert.match(aiStrategyHomepage, /product and software consulting/);
assert.match(aiStrategyHomepage, /href="\/consulting\.html">Explore consulting<\/a>/);

const consulting = read('consulting.html');
const graphs = [...consulting.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((match) => JSON.parse(match[1]));
const service = graphs.flatMap((item) => item['@graph'] || [item]).find((item) => item['@type'] === 'Service');
assert.equal(service.name, 'Product and software consulting');
assert.equal(service.provider['@id'], 'https://moorecode.com/consulting.html#org');
assert.match(consulting, /BrightPrompt Consulting LLC is Logan Moore's product and software consulting practice\./);
assert.match(consulting, /<h2 id="capabilities-heading">What I can help with<\/h2>/);
assert.match(consulting, /<h2 id="selected-work-heading">Selected work<\/h2>/);
assert.match(consulting, /<h2>How to start<\/h2>/);
assert.equal((consulting.match(/href="\/contact\.html#project-inquiry"/g) || []).length, 2);

// About and Contact should describe the same person as the homepage, across visible and machine-readable surfaces.
for (const [path, pageType] of [['about.html', 'AboutPage'], ['contact.html', 'ContactPage']]) {
  const html = read(path);
  const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const page = graph.find((item) => item['@type'] === pageType);
  const person = graph.find((item) => item['@type'] === 'Person');
  const homePerson = JSON.parse(read('index.html').match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'].find((item) => item['@type'] === 'Person');
  const decode = (value) => value.replaceAll('&amp;', '&');
  const title = decode(html.match(/<title>([^<]+)<\/title>/)[1]);
  const description = html.match(/<meta name="description" content="([^"]+)"/)[1];
  assert.equal(decode(html.match(/<meta property="og:title" content="([^"]+)"/)[1]), title);
  assert.equal(html.match(/<meta property="og:description" content="([^"]+)"/)[1], description);
  assert.equal(page.name, title);
  assert.equal(page.description, description);
  assert.equal(page.url, `https://moorecode.com/${path}`);
  assert.equal(page.about['@id'], homePerson['@id']);
  assert.equal(person.jobTitle, homePerson.jobTitle);
  assert.ok(html.match(/<h1>([^<]+)<\/h1>/)[1].includes(person.name), `${path} must visibly identify its person`);
}

const projects = read('projects.html');
assert.doesNotMatch(projects, /Blackjack Now|PancakeBudget|Math Prizes|RoastMyBudget|Charted Purpose/);

const analyticsPrivacy = read('posthog-privacy.html');
assert.match(analyticsPrivacy, /<link rel="canonical" href="https:\/\/moorecode\.com\/posthog-privacy\.html">/);
const analyticsDescription = analyticsPrivacy.match(/<meta name="description" content="([^"]+)">/)?.[1];
assert.ok(analyticsDescription?.length >= 50 && analyticsDescription.length <= 160, 'Analytics privacy description must be 50–160 characters');
const analyticsSchema = JSON.parse(analyticsPrivacy.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
assert.equal(analyticsSchema['@type'], 'WebPage');
assert.equal(analyticsSchema.url, 'https://moorecode.com/posthog-privacy.html');

const blackjackPrivacy = read('blackjack-privacy.html');
assert.match(blackjackPrivacy, /fonts\.googleapis\.com[^>]+rel="stylesheet" media="print" onload="this\.media='all'"/, 'Blackjack privacy must not block first paint on the web font');
assert.match(blackjackPrivacy, /<noscript><link href="https:\/\/fonts\.googleapis\.com[^>]+rel="stylesheet" \/><\/noscript>/, 'Blackjack privacy needs the web font when JavaScript is disabled');

const blog = read('blog/index.html');
const sitemap = read('sitemap.xml');
const feed = read('feed.xml');
const llms = read('llms.txt');
for (const [, url] of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
  assert.ok(llms.includes(`](${url})`), `${url} must appear in llms.txt`);
}
const decodeHtml = (value) => value.replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('&#39;', "'");
const blogGraph = JSON.parse(blog.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
const blogSchema = blogGraph.find((item) => item['@type'] === 'Blog');
const blogPostIds = new Set(blogSchema.blogPost.map((item) => item['@id']));
assert.match(blog, /<title>Software, Consulting and 3D Printing Guides · MooreCode<\/title>/);
assert.match(blog, /<h1>Software, consulting, and 3D printing guides<\/h1>/);
assert.match(blog, /The MooreCode blog is a collection of practical guides/);
assert.doesNotMatch(blog, /collection of \d+ practical guides/, "The blog lead must not name an exact article count");
// Blog index links all articles, some as post-cards and others in topic groups
const blogArticleLinks = new Set([...blog.matchAll(/href="\/blog\/([^"]+\.html)"/g)].map((m) => `blog/${m[1]}`).filter((p) => p !== 'blog/index.html'));
assert.equal(blogArticleLinks.size, publishedArticlePaths.length, 'Blog index should link all published articles');
for (const path of publishedArticlePaths) {
  const url = `https://moorecode.com/${path}`;
  assert.ok(blog.includes(`href="/${path}"`), `${path} must appear in the blog index`);
  assert.ok(sitemap.includes(`<loc>${url}</loc>`), `${path} must appear in sitemap.xml`);
  assert.ok(feed.includes(`<link>${url}</link>`), `${path} must appear in feed.xml`);
  assert.ok(llms.includes(`](${url})`), `${path} must appear in llms.txt`);
  assert.ok(blogPostIds.has(`${url}#post`), `${path} must appear in Blog JSON-LD`);
}
const newestFeedLinks = [...feed.matchAll(/<item>[\s\S]*?<link>([^<]+)<\/link>[\s\S]*?<\/item>/g)]
  .filter((match) => match[0].includes('16 Nov 2026'))
  .slice(0, 3)
  .map((match) => match[1]);
assert.deepEqual(newestFeedLinks, [
  'https://moorecode.com/blog/can-a-3d-printer-print-another-3d-printer-checklist.html',
  'https://moorecode.com/blog/common-build-mistakes-3d-printed-3d-printer.html',
  'https://moorecode.com/blog/high-speed-3d-printer-numbers-compared.html',
], 'The three November 16 posts must retain their requested order within that publication date');
for (const [path, expectedTitle, expectedModified] of [
  ['blog/3d-printing-materials-after-pla-clamp-fails.html', '3D Printing Materials: Types, Properties & Uses', '2026-12-01'],
  ['blog/3d-printing-rates-small-job-pricing.html', '3D Printing Price Calculator: Estimate Rates & Margin', '2026-11-17'],
]) {
  const article = read(path);
  const title = decodeHtml(article.match(/<title>([^<]+)<\/title>/)?.[1] || '');
  const description = decodeHtml(article.match(/<meta name="description" content="([^"]+)"/)?.[1] || '');
  const graph = JSON.parse(article.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const posting = graph.find((item) => item['@type'] === 'BlogPosting');
  const faq = graph.find((item) => item['@type'] === 'FAQPage');
  assert.equal(title, expectedTitle);
  assert.ok(title.length <= 60, `${path} title must be at most 60 characters`);
  assert.ok(description.length <= 160, `${path} description must be at most 160 characters`);
  assert.equal(posting.datePublished, '2026-10-21');
  assert.equal(posting.dateModified, expectedModified);
  assert.match(posting.image, /^https:\/\/moorecode\.com\/blog\/images\/.+\.svg$/);
  assert.ok(faq.mainEntity.length >= 3 && faq.mainEntity.length <= 5, `${path} needs three to five FAQ entries`);
  for (const item of faq.mainEntity) {
    assert.ok(article.includes(`<h3>${item.name}</h3>`), `${path} must show FAQ question: ${item.name}`);
    assert.ok(article.includes(`<p>${item.acceptedAnswer.text}</p>`), `${path} must keep visible and structured FAQ answers aligned`);
  }
}

const materialsGuide = read('blog/3d-printing-materials-after-pla-clamp-fails.html');
const materialsComparison = directAnswer(materialsGuide);
assert.match(materialsGuide, /<h1>3D Printing Materials: Types, Properties, and Uses<\/h1>/);
assert.match(materialsComparison, /<h2 id="materials-quick-answer">3D printing material types compared<\/h2>/);
assert.match(materialsComparison, /<ol class="ranked-materials">/);
for (const materialType of ['Thermoplastic filament', 'Liquid photopolymer resin', 'Polymer powder', 'Metal feedstocks']) {
  assert.ok(materialsComparison.includes(materialType), `Materials overview needs ${materialType}`);
  assert.match(materialsComparison, new RegExp(`<li><strong>${materialType}:<\\/strong>`), `Materials overview must rank ${materialType}`);
}
assert.ok(materialsGuide.indexOf(materialsComparison) < materialsGuide.indexOf('Worked example: why did the PLA clamp fail'), 'The material-type overview must come before the clamp example');

const ratesGuide = read('blog/3d-printing-rates-small-job-pricing.html');
assert.ok(ratesGuide.indexOf('id="rate-calculator"') < ratesGuide.indexOf('id="rate-inputs"'), 'The pricing tool must come before the written walkthrough');
assert.match(ratesGuide, /<script src="\/blog\/3d-printing-rates-small-job-pricing\.js" defer><\/script>/);
for (const [id, name] of [
  ['rate-material-cost', 'materialCost'],
  ['rate-print-hours', 'printHours'],
  ['rate-machine-rate', 'machineRate'],
  ['rate-labor-hours', 'laborHours'],
  ['rate-labor-rate', 'laborRate'],
  ['rate-markup', 'markup'],
]) {
  assert.match(ratesGuide, new RegExp(`<label for="${id}">`), `${id} needs a visible label`);
  assert.match(ratesGuide, new RegExp(`id="${id}" name="${name}"`), `${id} label and control must match`);
}
assert.match(ratesGuide, /href="\/calculators\/3d-printing-price-calculator\.html">full 3D printing price calculator<\/a>/);
const workedRateExample = ratesGuide.slice(ratesGuide.indexOf('<h2>What does the two-part worked example cost?</h2>'), ratesGuide.indexOf('<h2>What machine rate should you use?</h2>'));
assert.match(workedRateExample, /<caption>Illustrative two-part FDM job; these assumptions are not market rates\.<\/caption>/);
assert.match(workedRateExample, /2 parts × 100 g/);
assert.match(workedRateExample, /2 × 4 hours × \$1\.50\/hour/);
assert.match(workedRateExample, /0\.5 hours × \$30\/hour/);
assert.match(workedRateExample, /Failure allowance/);
assert.match(workedRateExample, /Price at 25% target gross margin/);
assert.match(workedRateExample, /href="\/calculators\/3d-printing-price-calculator\.html">MooreCode 3D printing price calculator<\/a>/);

const billingGuide = read('blog/simple-invoicing-app-pricing-service-businesses.html');
const billingGraph = JSON.parse(billingGuide.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
const billingPost = billingGraph.find((item) => item['@type'] === 'BlogPosting');
const billingFaq = billingGraph.find((item) => item['@type'] === 'FAQPage');
const priceRangeQuestion = 'What are typical billing software price ranges?';
const priceRangeAnswer = "In this five-provider sample, entry-level billing plans run from free to $10 a month when billed annually, mid-tier billing plans run from $10 to $29 a month when billed annually, and Jobber's all-in-one field-service plans run from $29 to $399 a month when billed annually. Jobber lists one included user on Core and five on Plus, making Plus about $79.80 per included user per month; these are sample bands, not market-wide ranges.";
assert.equal(billingPost.dateModified, '2026-12-01');
assert.match(billingGuide, /<title>Billing Software Pricing:/);
assert.match(billingGuide, /<h1>Billing &amp; Invoicing Software Pricing/);
assert.match(firstParagraphAfterH1(billingGuide), /^Billing software pricing is /);
assert.match(billingGuide, /<h2 id="typical-price-ranges">Typical billing software price ranges<\/h2>/);
assert.equal(billingFaq.mainEntity.find((item) => item.name === priceRangeQuestion).acceptedAnswer.text, priceRangeAnswer);
assert.ok(billingGuide.includes(`<h3>${priceRangeQuestion}</h3>\n  <p>${priceRangeAnswer}</p>`));

const fdmRankingGuide = read('blog/what-is-fdm-3d-printing.html');
assert.match(fdmRankingGuide, /<h2>What is FDM 3D printing used for\?<\/h2>\s*<p>FDM 3D printing is used for functional parts and fast revisions/);
for (const path of ['blog/3d-printing-filament-pla-petg-tpu.html', 'blog/3d-printer-rapid-prototyping-in-house-or-outsource.html']) {
  assert.match(read(path), /href="\/blog\/what-is-fdm-3d-printing\.html">FDM 3D printing (?:process comparison|process guide)<\/a>/, `${path} needs a descriptive link to the FDM guide`);
}

const dentistGuide = read('guides/3d-printing-for-dentists.html');
const dentistGraph = JSON.parse(dentistGuide.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
const dentistArticle = dentistGraph.find((item) => item['@type'] === 'Article');
const dentistFaq = dentistGraph.find((item) => item['@type'] === 'FAQPage');
assert.equal(dentistArticle.dateModified, '2026-12-03');
assert.equal(dentistFaq.mainEntity.length, 4);
assert.match(dentistGuide, /<h2 id="dental-questions">Dental 3D printing questions<\/h2>/);
assert.match(dentistGuide, /<h2>What should a dental practice decide before buying a printer\?<\/h2>/);
for (const item of dentistFaq.mainEntity) {
  assert.ok(dentistGuide.includes(`<h3>${item.name}</h3>`), `Dentist guide must show FAQ question: ${item.name}`);
  assert.ok(dentistGuide.includes(`<p>${item.acceptedAnswer.text}</p>`), `Dentist guide must keep visible and structured FAQ answers aligned`);
}
assert.match(dentistGuide, /href="\/blog\/when-resin-3d-printing-beats-fdm\.html#dental-work"/);

const prototypeGuide = read('blog/3d-printing-prototype-four-stage-test-plan.html');
const prototypeGraph = JSON.parse(prototypeGuide.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
const prototypeServicePost = prototypeGraph.find((item) => item['@type'] === 'BlogPosting');
const prototypeServiceFaq = prototypeGraph.find((item) => item['@type'] === 'FAQPage');
const serviceQuestion = 'When should you use a 3D printing service for a prototype?';
const serviceAnswer = 'Keep a job in-house when the available process, material, tolerance, and test can answer the question. Use a service when the required material, size, finish, tolerance, inspection, or process is unavailable locally.';
assert.equal(prototypeServicePost.dateModified, '2026-11-03');
assert.equal(prototypeServiceFaq.mainEntity.find((item) => item.name === serviceQuestion).acceptedAnswer.text, serviceAnswer);
assert.ok(prototypeGuide.includes(`<h3>${serviceQuestion}</h3>\n  <p>${serviceAnswer}</p>`));
assert.ok(prototypeGuide.indexOf('id="prototype-route-heading"') < prototypeGuide.indexOf('class="prototype-plan-builder"'), 'Prototype decision paths must appear before the builder');
for (const [href, label] of [
  ['#prototype-plan-heading', 'Build and document a test plan'],
  ['/blog/3d-printer-rapid-prototyping-in-house-or-outsource.html', 'Decide whether to print in-house or outsource'],
  ['/calculators/3d-printing-price-calculator.html', 'Estimate a print'],
]) assert.ok(prototypeGuide.includes(`<a href="${href}">${label}</a>`), `Prototype route needs ${label}`);
assert.match(prototypeGuide, /id="prototype-plan-heading"/);
assert.ok(existsSync(new URL('../../blog/3d-printer-rapid-prototyping-in-house-or-outsource.html', import.meta.url)));
assert.ok(existsSync(new URL('../../calculators/3d-printing-price-calculator.html', import.meta.url)));
const rapidPrototypingPath = 'blog/3d-printer-rapid-prototyping-in-house-or-outsource.html';
const rapidPrototypingGuide = read(rapidPrototypingPath);
const rapidPrototypingDescription = rapidPrototypingGuide.match(/<meta name="description" content="([^"]+)"/)?.[1] || '';
const rapidPrototypingGraph = JSON.parse(rapidPrototypingGuide.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
const rapidPrototypingPost = rapidPrototypingGraph.find((item) => item['@type'] === 'BlogPosting');
const rapidPrototypingFaq = rapidPrototypingGraph.find((item) => item['@type'] === 'FAQPage');
assert.equal(decodeHtml(rapidPrototypingGuide.match(/<title>([^<]+)<\/title>/)[1]), '3D Printer Rapid Prototyping: In-House or Outsource?');
assert.ok(rapidPrototypingDescription.length <= 160);
assert.equal(rapidPrototypingPost.datePublished, '2026-11-01');
assert.equal(rapidPrototypingPost.dateModified, '2026-11-17');
assert.equal(rapidPrototypingPost.image, 'https://moorecode.com/blog/images/3d-printer-rapid-prototyping-in-house-or-outsource.svg');
assert.equal(firstProseParagraph(rapidPrototypingGuide).split(/(?<=[.!?])\s+/).length, 3);
assert.equal(rapidPrototypingFaq.mainEntity.length, 4);
for (const item of rapidPrototypingFaq.mainEntity) {
  assert.ok(rapidPrototypingGuide.includes(`<h3>${item.name}</h3>`));
  assert.ok(rapidPrototypingGuide.includes(`<p>${item.acceptedAnswer.text}</p>`));
}
for (const match of llms.matchAll(/^- \[([^\]]+)\]\(https:\/\/moorecode\.com\/([^)]*)\): (.+)$/gm)) {
  let path = match[2] || 'index.html';
  if (path === 'blog') path = 'blog/index.html';
  if (path.endsWith('/')) path += 'index.html';
  const html = read(path);
  const title = decodeHtml(html.match(/<title>([^<]+)<\/title>/)?.[1] || '');
  const description = decodeHtml(html.match(/<meta name="description" content="([^"]+)"/)?.[1] || '');
  assert.equal(match[1], title, `${path} title must stay current in llms.txt`);
  assert.equal(match[3], description, `${path} description must stay current in llms.txt`);
}
for (const [path, expectedTitle] of [
  ['blog/desktop-3d-printing-setup-safe-workspace.html', 'Desktop 3D Printing: Types, Materials & Uses | MooreCode'],
  ['guides/3d-printing-at-home.html', '3D Printing at Home: Setup, Safety & Projects | MooreCode'],
  ['guides/3d-printing-for-dentists.html', '3D Printing in Dentistry: Uses & Materials | MooreCode'],
  ['guides/painting-3d-prints.html', 'How to Paint 3D Prints: Prep to Finish | MooreCode'],
]) {
  const html = read(path);
  const title = decodeHtml(html.match(/<title>([^<]+)<\/title>/)?.[1] || '');
  assert.equal(title, expectedTitle);
  assert.ok(title.length <= 60, `${path} title must be at most 60 characters`);
}
const homepage = read('index.html');
const homepageGraph = JSON.parse(homepage.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
assert.match(homepage, /href="blog\/">Blog<\/a>/);
assert.match(homepage, /MooreCode is a personal website by Logan Moore/);
assert.match(homepage, /<title>Logan Moore — iOS &amp; Web Developer \| MooreCode<\/title>/);
assert.match(homepage, /<h2 id="products-heading">iOS and web products I build<\/h2>/);
assert.match(homepage, /<h2 id="what-i-do-heading">What I do<\/h2>/);
assert.ok(homepage.indexOf('id="products-heading"') < homepage.indexOf('id="coverage-heading"'));
assert.ok(homepage.indexOf('id="what-i-do-heading"') < homepage.indexOf('id="products-heading"'));
assert.match(homepage, /For people evaluating my software work and maker projects, I offer product and software consulting/);
assert.match(homepage, /href="\/consulting\.html">Explore consulting<\/a>/);
assert.match(homepage, /href="\/contact\.html#project-inquiry">Start a conversation<\/a>/);
assert.match(homepage, /<meta name="description" content="Explore shipped iOS and web products by Logan Moore and product and software consulting through BrightPrompt Consulting LLC\." \/>/);
assert.match(homepage, /<link rel="canonical" href="https:\/\/moorecode\.com\/" \/>/);
assert.match(sitemap, /<loc>https:\/\/moorecode\.com\/<\/loc>/);
const homepageHero = homepage.slice(homepage.indexOf('<section class="hero">'), homepage.indexOf('</section>', homepage.indexOf('<section class="hero">')));
assert.match(homepageHero, /href="projects\.html">See the projects<\/a>/);
assert.match(homepageHero, /href="contact\.html">Get in touch<\/a>/);
assert.match(homepage, /href="consulting\.html">Consulting<\/a>/);
assert.ok(homepageHero.indexOf('<div class="cta">') < homepageHero.indexOf('<p class="sub">'), 'Homepage CTA must render before the long supporting paragraph on mobile');
assert.ok(homepageGraph.some((item) => item['@type'] === 'Organization' && item.name === 'MooreCode'));
assert.ok(homepageGraph.some((item) => item['@type'] === 'Person' && item.name === 'Logan Moore'));
const homepageFaq = homepageGraph.find((item) => item['@type'] === 'FAQPage');
assert.ok(homepageFaq, 'Homepage visible questions need FAQPage structured data');
for (const question of [
  'What does MooreCode build?',
  'Who runs MooreCode?',
  'Which MooreCode guide fits my 3D printing project?',
  'When does SLA make more sense than FDM?',
  'When does SLS make more sense than FDM?',
]) {
  assert.ok(homepage.includes(`<h3>${question}</h3>`), `${question} needs a visible answer`);
  assert.ok(homepageFaq.mainEntity.some((item) => item.name === question), `${question} needs a structured answer`);
}
for (const [question, answer] of [
  ['When does SLA make more sense than FDM?', "MooreCode's process guide recommends SLA when fine surface detail, small features, or a smooth finish matters more than low material cost and simple cleanup. FDM is usually the better option for larger functional parts and quick, affordable revisions."],
  ['When does SLS make more sense than FDM?', "MooreCode's process guide recommends SLS when a part needs complex geometry, durable nylon behavior, or support-free nesting that would be difficult with FDM. Because SLS requires industrial equipment and powder handling, using a service bureau is often more practical than buying a machine."],
]) {
  assert.equal(homepageFaq.mainEntity.find((item) => item.name === question).acceptedAnswer.text, answer);
  assert.ok(homepage.includes(`<p>${answer.replace("MooreCode's process guide", `MooreCode's <a href="/blog/what-is-fdm-3d-printing.html">process guide</a>`)}</p>`), `${question} needs the same visible and structured answer`);
}
const printingGuideAnswer = homepageFaq.mainEntity.find((item) => item.name === 'Which MooreCode guide fits my 3D printing project?').acceptedAnswer.text;
const printingGuideVisibleAnswer = homepage.match(/<h3>Which MooreCode guide fits my 3D printing project\?<\/h3>\s*<p>([\s\S]*?)<\/p>/)[1].replace(/<[^>]+>/g, '');
assert.equal(printingGuideVisibleAnswer, printingGuideAnswer, 'Homepage guide answer must match its FAQPage structured data');
for (const topic of ['accessories', 'PLA', 'PETG', 'TPU', 'price calculator', 'rapid prototype', 'in-house', 'outsource', 'dental', 'jewelry', 'manufacturing', 'automotive parts']) {
  assert.match(printingGuideAnswer, new RegExp(topic, 'i'), `Homepage guide answer needs to address ${topic}`);
}
assert.ok(questionHeadingCount(homepage) >= 2, 'Homepage needs at least two question-style headings');
for (const link of [
  '/blog/',
  '/blog/3d-printing-filament-pla-petg-tpu.html',
  '/blog/what-is-fdm-3d-printing.html',
  '/blog/when-resin-3d-printing-beats-fdm.html',
  '/blog/3d-printer-rapid-prototyping-in-house-or-outsource.html',
  '/blog/3d-printing-metal-processes-compared.html',
  '/guides/start-a-3d-printing-business.html',
  '/calculators/3d-printing-price-calculator.html',
]) assert.match(homepage, new RegExp(`href="${link.replaceAll('.', '\\.')}`), `Homepage coverage needs ${link}`);

const projectCollection = JSON.parse(projects.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
const projectList = projectCollection.find((item) => item['@type'] === 'ItemList');
assert.match(projects, /<h1>iOS and web apps by Logan Moore<\/h1>/);
assert.match(firstParagraphAfterH1(projects), /^The MooreCode project collection is a portfolio/);
assert.match(projects, /<h2 id="ios-apps-heading">Shipped iOS apps<\/h2>/);
assert.match(projects, /<h2 id="web-products-heading">Web products<\/h2>/);
assert.match(projects, /<h2 id="project-consulting-heading">How this work translates to client projects<\/h2>/);
assert.equal((projects.match(/class="card"/g) || []).length, 35);
assert.equal((projects.match(/class="verified-facts"/g) || []).length, 35);
assert.equal(projectList.numberOfItems, 35);
assert.equal(projectList.itemListElement.length, 35);
assert.match(projects, /href="\/blog\/simple-invoicing-app-pricing-service-businesses\.html">Compare billing software pricing<\/a>/);
assert.ok(questionHeadingCount(projects) >= 2, 'Projects page needs at least two question-style headings');
assert.match(projects, /As of December 27, 2026, this page lists 9 published iOS apps and 26 live web products\./);
assert.match(read('blog/3d-printmaking-checklist-mirrored-art-inked-proof.html'), /covers six stages from SVG to finished impression/);

const hobbies = read('hobbies.html');
for (const path of [
  'what-is-fdm-3d-printing.html',
  '3d-printing-filament-pla-petg-tpu.html',
  '3d-printing-metal-processes-compared.html',
]) assert.match(hobbies, new RegExp(`href="/blog/${path.replaceAll('.', '\\.')}`));

const filamentGuide = read('blog/3d-printing-filament-pla-petg-tpu.html');
const blogIndex = read('blog/index.html');
const selector = blogIndex.match(/<nav class="guide-map" aria-labelledby="printing-guide-selector">([\s\S]*?)<\/nav>/)?.[1];
assert.ok(selector, 'Inbound guide-selector anchors must reach the question navigation');
assert.match(selector, /<h2 id="printing-guide-selector">Start with the 3D printing guide that matches your job<\/h2>/);
for (const id of ['filament-materials', 'printing-accessories', 'home-printing-paint', 'printing-processes', 'resin-projects', 'rates-business', 'manufacturing-metal']) {
  assert.equal((blogIndex.match(new RegExp('id="' + id + '"', 'g')) || []).length, 1, 'Preserve a unique destination for #' + id);
}
for (const destination of [
  '/blog/3d-printing-filament-pla-petg-tpu.html',
  '/guides/3d-printing-at-home.html',
  '/guides/3d-printing-accessories.html',
  '/guides/start-a-3d-printing-business.html',
  '/guides/3d-printing-for-dentists.html',
  '/guides/3d-printing-jewelry.html',
  '/guides/3d-printing-manufacturing.html',
  '/guides/painting-3d-prints.html',
  '/guides/carbon-3d-printing.html',
  '/calculators/3d-printing-price-calculator.html',
]) {
  assert.ok(selector.includes(`href="${destination}"`), `Blog guide selector needs ${destination}`);
}
assert.match(filamentGuide, /href="\/blog\/#printing-guide-selector">3D printing process and project guide selector<\/a>/);
assert.match(filamentGuide, /<h1>PLA 3D printing:/);
const filamentLedeEnd = filamentGuide.indexOf('</p>', filamentGuide.indexOf('<p class="lede">')) + 4;
const filamentFirstSection = filamentGuide.indexOf('<section', filamentLedeEnd);
assert.equal(filamentFirstSection, filamentGuide.indexOf('<section aria-labelledby="what-is-pla">', filamentLedeEnd), 'PLA definition must sit directly under the intro');
assert.match(filamentGuide.slice(filamentFirstSection, filamentGuide.indexOf('</section>', filamentFirstSection)), /What is PLA filament\?[\s\S]*polylactic acid[\s\S]*Properties:[\s\S]*Printing behavior:[\s\S]*Limits:/);
const filamentQuickAnswer = directAnswer(filamentGuide);
assert.match(filamentQuickAnswer, /<h2 id="filament-quick-answer">Should you choose PLA, PETG, or TPU\?<\/h2>/);
assert.match(filamentQuickAnswer, /MooreCode's filament comparison recommends PLA/);
assert.match(filamentQuickAnswer, /<th scope="col">Primary trade-off<\/th><th scope="col">Typical use cases<\/th>/);
for (const material of ['PLA', 'PETG', 'TPU']) assert.ok(filamentQuickAnswer.includes(`<strong>${material}</strong>`), `Filament comparison needs ${material}`);
for (const destination of ['/blog/3d-printing-prototype-four-stage-test-plan.html', '/blog/desktop-3d-printing-setup-safe-workspace.html', '#tpu-filament']) {
  assert.ok(filamentQuickAnswer.includes(`href="${destination}"`), `Filament quick answer needs ${destination}`);
}
assert.match(filamentGuide, /<h2 id="tpu-filament">When does TPU 3D printing filament make sense\?<\/h2>/);
assert.match(filamentGuide, /<th>Rank<\/th><th>Accessory<\/th><th>What it is for<\/th><th>Budget weight<\/th>/);
assert.match(filamentGuide, /<h2>Which 3D printing materials fit a desktop or home printer\?<\/h2>/);
assert.match(filamentGuide, /MooreCode's materials guide recommends PLA, PETG, or TPU/);
assert.match(filamentGuide, /<h2>Why is PLA 3D printing the best place to start\?<\/h2>/);
assert.match(filamentGuide, /<h2>When is printing PETG worth the extra setup\?<\/h2>/);
assert.match(filamentGuide, /<h2 id="basic-accessories">Which 3D printing accessories belong in a basic setup\?<\/h2>/);
assert.match(filamentGuide, /<h2 id="painting-and-finishing">Painting and finishing printed parts<\/h2>/);
assert.match(filamentGuide, /The best way to paint an FDM print is to remove supports and rough edges/);
assert.match(filamentGuide, /href="\/blog\/what-is-fdm-3d-printing\.html">FDM 3D printing process comparison<\/a>/);
assert.match(filamentGuide, /href="\/blog\/when-resin-3d-printing-beats-fdm\.html">resin 3D printing guide<\/a>/);
assert.match(filamentGuide, /MooreCode is Logan Moore's site for practical 3D printing guides/);

const scanToPrintGuide = read('blog/3d-scanning-to-printing-repair-scale-slice.html');
const scanAnswer = directAnswer(scanToPrintGuide);
assert.match(scanAnswer, /<h2 id="scan-to-print-quick-answer">What is the best way to turn a 3D scan into a print\?<\/h2>/);
assert.match(scanAnswer, /The best option is a measured workflow rather than a single scanner or printer/);
assert.match(scanAnswer, /MooreCode's scan-to-print guide walks through that sequence/);
assert.match(scanToPrintGuide, /MooreCode is Logan Moore's site for practical 3D printing guides/);

for (const routeLabel of [
  'Set up 3D printing at home',
  'Start PLA 3D printing',
  'Choose 3D printing accessories',
  'Start a 3D printing business',
  'Calculate 3D printing rates',
  '3D printing paint: a step-by-step guide',
  'Plan 3D printing for a dental practice or lab',
  '3D printing for jewelry explained',
  'Understand 3D printing in manufacturing',
  'Understand carbon 3D printing',
  'Compare desktop 3D printer categories',
  'Find 3D-printing files',
]) assert.ok(selector.includes(routeLabel), `Blog guide map needs: ${routeLabel}`);

assert.match(blog, /<h2 id="printing-topic">3D printing guides<\/h2>/);
assert.match(blog, /<h2 id="software-topic">Software and product notes<\/h2>/);
assert.match(blog, /Use the <a href="\/calculators\/3d-printing-price-calculator\.html">3D printing price calculator<\/a>/);
assert.match(blog, /<a href="\/consulting\.html">explore product and software consulting<\/a>/);

const topicMap = blog.slice(blog.indexOf('<nav class="topic-groups"'), blog.indexOf('</nav>', blog.indexOf('<nav class="topic-groups"')));
for (const path of publishedArticlePaths) {
  assert.equal((topicMap.match(new RegExp(`href="/${path.replaceAll('.', '\\.')}"`, 'g')) || []).length, 1, `${path} must appear in exactly one topic group`);
}

const calculator = read('calculators/3d-printing-price-calculator.html');
const calculatorTitle = calculator.match(/<title>([^<]+)<\/title>/)[1].replaceAll('&amp;', '&');
assert.ok(calculatorTitle.length < 60, `Calculator title must be under 60 characters, got ${calculatorTitle.length}`);
assert.ok(calculatorTitle.startsWith('3D Print Cost & Price Calculator'));
assert.match(calculator, /href="\/blog\/3d-printing-rates-small-job-pricing\.html">3D printing rates guide<\/a>/);
assert.match(read('guides/start-a-3d-printing-business.html'), /href="\/blog\/3d-printing-rates-small-job-pricing\.html">calculating 3D printing rates for a small job<\/a>/);
assert.match(calculator, /This free browser tool totals your editable/);
assert.match(calculator, /<link rel="canonical" href="https:\/\/moorecode\.com\/calculators\/3d-printing-price-calculator\.html"/);
for (const input of ['quantity', 'materialGrams', 'printHours', 'spoolPrice', 'spoolWeight', 'printerWatts', 'energyRate', 'laborHours', 'laborRate', 'machineRate', 'otherCost', 'failureRate', 'pricingPercentage']) {
  assert.match(calculator, new RegExp(`<label for="${input}">`), `${input} needs a visible label`);
  assert.match(calculator, new RegExp(`id="${input}" name="${input}"`), `${input} label and control must match`);
}
assert.match(calculator, /Total direct cost<\/strong> =/);
assert.match(calculator, /Price with markup<\/strong> = direct cost × \(1 \+ markup ÷ 100\)/);
assert.match(calculator, /Price for target gross margin<\/strong> = direct cost ÷ \(1 - margin ÷ 100\)/);
assert.match(calculator, /Suggested selling price/);
assert.match(calculator, /Worked fictional example/);
assert.match(calculator, /<body class="price-calculator-page">/);
assert.match(calculator, /<section class="calculator-result" id="estimate-summary" aria-labelledby="estimate-heading">/);
assert.match(calculator, /<h2 id="estimate-heading">Estimate summary<\/h2>/);
assert.match(calculator, /id="print-estimate" type="button" disabled>Print estimate<\/button>/);
assert.match(calculator, /id="download-estimate" type="button" disabled>Download estimate \(\.txt\)<\/button>/);
for (const assumption of ['quantity', 'materialGrams', 'printHours', 'currency', 'spoolPrice', 'spoolWeight', 'printerWatts', 'energyRate', 'laborHours', 'laborRate', 'machineRate', 'otherCost', 'failureRate']) {
  assert.match(calculator, new RegExp(`data-estimate-assumption="${assumption}"`), `${assumption} needs a labelled estimate-summary value`);
}
const calculatorScript = read('calculators/3d-printing-price-calculator.js');
assert.match(calculatorScript, /moorecode-3d-print-estimate\.txt/);
assert.match(calculatorScript, /new Blob\(\[currentEstimateText\], \{ type: 'text\/plain;charset=utf-8' \}\)/);
assert.doesNotMatch(calculatorScript.slice(calculatorScript.indexOf("printButton.addEventListener")), /productAnalytics/, 'Print and download controls must not add telemetry');
const calculatorStyles = read('style.css');
assert.match(calculatorStyles, /body\.price-calculator-page > :not\(main\)/, 'Calculator print must remove navigation, consent, and footer layout');
assert.match(calculatorStyles, /\.price-calculator-page \.calculator-form,/, 'Calculator print must hide form controls');
assert.match(calculatorStyles, /\.price-calculator-page \.calculator-notes > :not\(h2\):not\(\.formula\)/, 'Calculator print must retain formulas without unrelated notes');
assert.match(calculator, /<section class="calculator-faq" id="business-pricing"/);
assert.match(calculator, /<h3>How do you start pricing a 3D printing business\?<\/h3>/);
const calculatorSchemas = JSON.parse(calculator.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
assert.ok(calculatorSchemas.some((item) => item['@type'] === 'WebApplication'));
const calculatorFaq = calculatorSchemas.find((item) => item['@type'] === 'FAQPage');
for (const question of ['How much should I charge for a 3D print?', 'What is the difference between markup and margin?', 'Is filament cost the same as the price of a 3D print?']) {
  assert.ok(calculator.includes(`<h3>${question}</h3>`), `${question} needs a visible answer`);
  assert.ok(calculatorFaq.mainEntity.some((item) => item.name === question), `${question} needs a structured answer`);
}
const calculatorPriceAnswer = 'The MooreCode 3D Printing Price Calculator starts with the direct cost of material, electricity, labor, machine time, failed-print allowance, and other known costs. Use either a markup or target gross margin to calculate a suggested selling price, then confirm taxes, shipping, marketplace fees, and overhead separately before quoting a customer.';
assert.equal(calculatorFaq.mainEntity.find((item) => item.name === 'How much should I charge for a 3D print?').acceptedAnswer.text, calculatorPriceAnswer);
assert.ok(calculator.includes(`<p>${calculatorPriceAnswer}</p>`), 'Calculator price answer needs the same visible and structured copy');
assert.match(calculator, /MooreCode is Logan Moore's site for practical maker guides/);
assert.match(calculator, /Department of Energy energy-use lesson/);
assert.match(calculator, /Prusa's 3D-printing price calculator/);
assert.match(calculator, /href="\/contact\.html#project-inquiry"/);

for (const path of [
  'index.html',
  'guides/3d-printing-for-dentists.html',
  'blog/3d-printing-metal-processes-compared.html',
  'blog/3d-printing-rates-small-job-pricing.html',
  'guides/3d-printing-at-home.html',
]) {
  assert.match(read(path), /MooreCode is (?:a|Logan Moore's)/, `${path} needs a plain MooreCode entity definition`);
}

const metalGuide = read('blog/3d-printing-metal-processes-compared.html');
const metalAnswer = directAnswer(metalGuide);
const metalEntityDefinition = metalGuide.match(/<p class="entity-definition">([\s\S]*?)<\/p>/)?.[1] || '';
for (const process of ['laser powder bed fusion', 'binder jetting', 'metal FFF', 'directed energy deposition']) {
  assert.match(metalEntityDefinition, new RegExp(process, 'i'), `Metal title-adjacent definition needs ${process}`);
}
assert.match(
  metalGuide,
  /<p class="process-decision">Which method fits which part\?[\s\S]*?<\/p>\s*<table>/,
  'Metal process decision line must sit directly above the comparison table',
);
assert.ok(metalGuide.indexOf(metalAnswer) < metalGuide.indexOf('<h2 id="manufacturing">'), 'Metal direct answer needs to stay near the top');
assert.match(metalAnswer, /<h2[^>]*>Metal 3D printing methods: quick answer<\/h2>/);
for (const process of ['laser powder bed fusion', 'binder jetting', 'metal FFF', 'directed energy deposition']) {
  assert.match(metalAnswer, new RegExp(process, 'i'), `Metal direct answer needs ${process}`);
}
for (const link of ['/blog/what-is-fdm-3d-printing.html', '/calculators/3d-printing-price-calculator.html']) {
  assert.ok(metalAnswer.includes(`href="${link}"`), `Metal direct answer needs ${link}`);
}
assert.match(metalGuide, /<h2 id="manufacturing">What is 3D printing in manufacturing\?<\/h2>/);
assert.match(metalGuide, /MooreCode is Logan Moore's site for practical 3D printing guides/);
assert.match(metalGuide, /MooreCode compares the main metal 3D printing processes/);
assert.match(metalGuide, /<tr><th>Process<\/th><th>Typical material<\/th><th>Best-fit application<\/th><\/tr>/);
for (const linkedGuide of ['what-is-fdm-3d-printing.html', 'when-resin-3d-printing-beats-fdm.html']) {
  assert.match(metalGuide, new RegExp(`href="/blog/${linkedGuide.replaceAll('.', '\\.')}`));
  assert.match(read(`blog/${linkedGuide}`), /href="\/blog\/3d-printing-metal-processes-compared\.html"/);
}

const fdmGuide = read('blog/what-is-fdm-3d-printing.html');
const fdmOpening = firstProseParagraph(fdmGuide);
const fdmAnswer = directAnswer(fdmGuide);
const fdmSchemas = JSON.parse(fdmGuide.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
const fdmFaq = fdmSchemas.find((item) => item['@type'] === 'FAQPage');
const fdmFaqAnswers = new Map(fdmFaq.mainEntity.map((item) => [item.name, item.acceptedAnswer.text]));
assert.match(fdmGuide, /<title>What Is FDM 3D Printing\? How It Works<\/title>/);
assert.match(fdmGuide, /<h1>What Is FDM 3D Printing\?<\/h1>/);
assert.match(fdmGuide, /<h1>What Is FDM 3D Printing\?<\/h1>\s*<p class="entity-definition"><strong>FDM in one paragraph:<\/strong>/);
assert.equal(fdmOpening.split(/(?<=[.!?])\s+/).length, 1, 'FDM must open with one definition sentence');
assert.ok(fdmGuide.indexOf(fdmAnswer) < fdmGuide.indexOf('<h2>How does FDM'), 'FDM comparison must sit before the detailed process explanation');
assert.match(fdmAnswer, /<h2 id="fdm-process-comparison">FDM vs SLA vs SLS<\/h2>/);
for (const heading of ['Resolution', 'Material', 'Typical use', 'Relative cost']) {
  assert.match(fdmAnswer, new RegExp(`<th scope="col">${heading}<\\/th>`), `FDM comparison needs the ${heading} column`);
}
for (const process of ['FDM / FFF', 'SLA', 'SLS']) assert.ok(fdmAnswer.includes(`<strong>${process}</strong>`), `FDM comparison needs ${process}`);
for (const destination of ['/blog/when-resin-3d-printing-beats-fdm.html', '/blog/3d-printing-metal-processes-compared.html']) {
  assert.ok(fdmAnswer.includes(`href="${destination}"`), `FDM comparison needs ${destination}`);
}
assert.match(fdmGuide, /<h2>What is SLA 3D printing\?<\/h2>/);
assert.match(fdmGuide, /<h2>What is SLS 3D printing\?<\/h2>/);
assert.match(fdmGuide, /<h3>What is the difference between SLA and resin 3D printing\?<\/h3>/);
assert.match(fdmGuide, /<h3>Does SLS need support structures\?<\/h3>/);
for (const [question, answer] of [
  ['What is the difference between SLA and resin 3D printing?', 'Resin 3D printing is the broader category of processes that cure liquid photopolymer with light. SLA is one resin-printing method, traditionally using a laser to trace each layer.'],
  ['Does SLS need support structures?', 'SLS usually does not need attached support structures because the surrounding loose powder supports each layer during printing. The finished parts still need cooling and depowdering.'],
]) {
  assert.equal(fdmFaqAnswers.get(question), answer);
  assert.ok(fdmGuide.includes(`<p>${answer}</p>`), `${question} needs the same visible and structured answer`);
}
assert.match(fdmGuide, /budget FDM printers starting at about \$200/);
assert.match(fdmGuide, /MooreCode is Logan Moore's site for practical 3D printing guides/);
assert.match(fdmGuide, /SLA is the best fit when visible finish or small detail controls success/);
assert.match(fdmGuide, /SLS is the best fit when complex geometry, nylon behavior, and support-free nesting justify/);
assert.match(fdmGuide, /href="\/blog\/desktop-3d-printing-setup-safe-workspace\.html">safe desktop 3D printing setup guide<\/a>/);
assert.match(fdmGuide, /href="\/blog\/when-resin-3d-printing-beats-fdm\.html">resin 3D printing guide<\/a>/);

const desktopGuide = read('blog/desktop-3d-printing-setup-safe-workspace.html');
const desktopAnswer = directAnswer(desktopGuide);
assert.ok(desktopGuide.indexOf(desktopAnswer) < desktopGuide.indexOf('<h2>Desktop 3D printer categories compared'), 'Desktop checklist needs to stay near the top');
assert.match(desktopAnswer, /<h2 id="desktop-setup-checklist">Desktop 3D printing setup: quick checklist<\/h2>/);
for (const item of ['Printer', 'Ventilation', 'Surface', 'Filament storage']) assert.ok(desktopAnswer.includes(`<strong>${item}</strong>`), `Desktop checklist needs ${item}`);
for (const link of ['/blog/what-is-fdm-3d-printing.html', '/blog/3d-printing-filament-pla-petg-tpu.html']) {
  assert.ok(desktopAnswer.includes(`href="${link}"`), `Desktop checklist needs ${link}`);
}
assert.match(desktopGuide, /<h1>What is desktop 3D printing\?<\/h1>/);
assert.match(desktopGuide, /<h2>Desktop 3D printer categories compared<\/h2>/);
assert.match(desktopGuide, /<h2>What does desktop 3D printing cost\?<\/h2>/);
assert.match(desktopGuide, /<h2>What is the best desktop 3D printing setup\?<\/h2>/);
assert.match(desktopGuide, /MooreCode is Logan Moore's site for practical 3D printing guides/);
assert.match(desktopGuide, /MooreCode's workspace guide recommends a rigid, level surface/);
for (const requirement of ['rigid, level surface', 'source-control ventilation', 'an enclosure', 'maintained smoke alarm']) {
  assert.ok(desktopGuide.includes(requirement), `Desktop setup answer needs: ${requirement}`);
}

const scanGuide = read('blog/3d-printing-prototype-four-stage-test-plan.html');
const prototypeAnswer = directAnswer(scanGuide);
assert.ok(scanGuide.indexOf(prototypeAnswer) < scanGuide.indexOf('<h2 id="scan-to-print">'), 'Prototype direct answer needs to stay near the top');
assert.match(scanGuide, /<title>3D Printing Prototype Test Plan &amp; Checklist \| MooreCode<\/title>/);
assert.match(scanGuide, /<meta name="description" content="Plan visual, form-and-fit, functional, and pilot prototypes with an on-device printable checklist and MooreCode's 3D printing cost calculator\." \/>/);
assert.match(scanGuide, /<link rel="canonical" href="https:\/\/moorecode\.com\/blog\/3d-printing-prototype-four-stage-test-plan\.html" \/>/);
assert.match(scanGuide, /<body class="prototype-test-plan-page">/);
const sharedStyles = read('style.css');
assert.match(sharedStyles, /body\.prototype-test-plan-page > :not\(main\)/, 'Print isolation must remove unrelated page layout');
assert.match(sharedStyles, /\.prototype-test-plan-page \.prose > :not\(\.prototype-plan-builder\) \{\s+display: none !important;/, 'Print must collapse article siblings rather than retain hidden pages');
assert.doesNotMatch(sharedStyles, /\n\s+body \* \{\s+visibility: hidden;/, 'Shared print CSS must not hide every MooreCode page');
assert.match(scanGuide, /<h1>3D printing prototype test plan and checklist<\/h1>/);
assert.match(prototypeAnswer, /<h2[^>]*>Prototype test plan: quick answer<\/h2>/);
for (const stage of ['visual', 'form-and-fit', 'functional', 'pilot']) {
  assert.match(prototypeAnswer, new RegExp(stage, 'i'), `Prototype direct answer needs ${stage}`);
}
assert.match(prototypeAnswer, /test form, fit, and function before committing to production/i);
assert.ok(prototypeAnswer.includes('href="/blog/what-is-fdm-3d-printing.html"'), 'Prototype direct answer needs the FDM explainer');
assert.match(scanGuide, /<section class="prototype-plan-builder" aria-labelledby="prototype-plan-heading">[\s\S]*?<h2 id="prototype-plan-heading">Build your prototype test plan<\/h2>/);
for (const [id, label] of [
  ['prototype-question', 'Test question'],
  ['prototype-stage', 'Stage'],
  ['prototype-specimen', 'Specimen and quantity'],
  ['prototype-process', 'Process and material'],
  ['prototype-method', 'Method'],
  ['prototype-measurement', 'Measurement'],
  ['prototype-threshold', 'Pass/fail threshold'],
  ['prototype-result', 'Observed result'],
  ['prototype-next-action', 'Next action'],
]) {
  assert.match(scanGuide, new RegExp(`<label for="${id}">${label}`), `Prototype builder needs a native label for ${label}`);
  assert.match(scanGuide, new RegExp(`id="${id}"`), `Prototype builder needs the ${id} control`);
}
for (const label of [
  'Load the fictional sensor-bracket example',
  'Create test-plan summary',
  'Print or save as PDF',
  'Clear',
]) assert.ok(scanGuide.includes(`>${label}</button>`), `Prototype builder needs the ${label} button`);
assert.match(scanGuide, /Your entries stay in this browser tab only\. Nothing is uploaded or saved, and refreshing the page clears the draft\./);
assert.match(scanGuide, /<section class="prototype-plan-output"[^>]*hidden>[\s\S]*?<dl>/);
assert.match(scanGuide, /<strong>Next task:<\/strong> <a href="\/calculators\/3d-printing-price-calculator\.html">Estimate a print with the price calculator<\/a>/);
const prototypeBuilderScript = scanGuide.slice(scanGuide.indexOf('(() => {'), scanGuide.lastIndexOf('})();') + 5);
assert.doesNotMatch(prototypeBuilderScript, /\b(?:localStorage|sessionStorage|fetch|XMLHttpRequest|sendBeacon)\b/, 'Prototype builder must not store or transmit draft data');
for (const citation of [
  'https://www.nist.gov/additive-manufacturing/what-additive-manufacturing',
  'https://formlabs.com/blog/validation-testing-product-development-poc-evt-dvt-pvt-mp/',
  'https://www.protolabs.com/resources/design-tips/3d-printing-tolerances/',
  'https://www.protolabs.com/resources/guides-and-trend-reports/selecting-the-right-material-for-3d-printing/',
]) assert.ok(scanGuide.includes(`href="${citation}"`), `Prototype guide must preserve ${citation}`);
const prototypeSchemas = JSON.parse(scanGuide.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
const prototypePost = prototypeSchemas.find((item) => item['@type'] === 'BlogPosting');
const prototypeFaq = prototypeSchemas.find((item) => item['@type'] === 'FAQPage');
const onlinePlanQuestion = 'Can I make a 3D printing prototype test plan online?';
const onlinePlanAnswer = "Yes. Use the checklist on this page to draft a test plan entirely in your browser. Nothing is uploaded or saved, refreshing clears the draft, and your browser's print dialog can print the summary or save it as a PDF.";
assert.equal(prototypePost.dateModified, '2026-11-03');
assert.equal(prototypeFaq.mainEntity.find(({ name }) => name === onlinePlanQuestion)?.acceptedAnswer.text, onlinePlanAnswer);
assert.ok(scanGuide.includes(`<h3>${onlinePlanQuestion}</h3>`), 'Prototype guide needs the online-plan FAQ question');
assert.ok(scanGuide.includes(`<p>${onlinePlanAnswer}</p>`), 'Prototype guide needs the same visible and structured online-plan answer');
const prototypeCostSection = scanGuide.slice(scanGuide.indexOf('<h2 id="prototype-print-cost">'), scanGuide.indexOf('<h2 id="scan-to-print">'));
assert.match(prototypeCostSection, /<h2 id="prototype-print-cost">What drives prototype print cost\?<\/h2>/);
for (const factor of ['Material choice', 'Design complexity', 'Part size', 'Printing technology']) {
  assert.ok(prototypeCostSection.includes(`<strong>${factor}:</strong>`), `Prototype cost section needs ${factor}`);
}
assert.match(prototypeCostSection, /href="\/calculators\/3d-printing-price-calculator\.html">MooreCode 3D printing price calculator<\/a>/);
assert.match(scanGuide, /<h2 id="scan-to-print">How do you turn a 3D scan into a printable prototype\?<\/h2>/);

const scanningGuide = read('blog/3d-scanning-to-printing-repair-scale-slice.html');
const scanningSchemas = JSON.parse(scanningGuide.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
const scanningPost = scanningSchemas.find((item) => item['@type'] === 'BlogPosting');
const scanningFaq = scanningSchemas.find((item) => item['@type'] === 'FAQPage');
assert.equal(scanningPost.datePublished, '2026-10-17');
assert.equal(scanningPost.dateModified, '2026-10-17');
assert.equal(scanningPost.image, 'https://moorecode.com/blog/images/3d-scanning-to-printing-repair-scale-slice.svg');
assert.equal(scanningFaq.mainEntity.length, 4);
assert.match(firstProseParagraph(scanningGuide), /^3D scanning and printing is a workflow/);
assert.match(scanningGuide, /100\.0 ÷ 94\.6 = 1\.0571/);
assert.match(scanningGuide, /2 parts at 4 print-hours each, which is 8 printer-hours/);
for (const link of [
  '/blog/3d-printing-prototype-four-stage-test-plan.html',
  '/blog/when-resin-3d-printing-beats-fdm.html',
  '/blog/3d-printing-filament-pla-petg-tpu.html',
  '/calculators/3d-printing-price-calculator.html',
]) assert.match(scanningGuide, new RegExp(`href="${link.replaceAll('.', '\\.')}`));

const filamentAnswer = directAnswer(filamentGuide);
assert.ok(filamentGuide.indexOf(filamentAnswer) < filamentGuide.indexOf('<h2>Which 3D printing materials'), 'Filament direct answer needs to stay near the top');
assert.match(filamentAnswer, /<h2[^>]*>Should you choose PLA, PETG, or TPU\?<\/h2>/);
for (const material of ['PLA', 'PETG', 'TPU']) {
  assert.match(filamentAnswer, new RegExp(material), `Filament direct answer needs ${material}`);
}
assert.ok(filamentAnswer.includes('href="#tpu-filament"'), 'Filament direct answer needs to hand off to the existing TPU section');

const intentGuides = new Map(intentGuidePaths.map((path) => [path, read(path)]));
for (const [path, html] of intentGuides) {
  const canonicalPath = `https://moorecode.com/${path}`;
  assert.ok(html.includes(`<link rel="canonical" href="${canonicalPath}"`), `${path} needs a self-canonical`);
  assert.ok(blogIndex.includes(`href="/${path}"`), `${path} needs a prominent blog-index link`);
  assert.ok(sitemap.includes(`<loc>${canonicalPath}</loc>`), `${path} needs sitemap discovery`);
  assert.ok(llms.includes(`](${canonicalPath})`), `${path} needs llms.txt discovery`);
}
assert.match(robots, /User-agent:\s*\*[\s\S]*Allow:\s*\//, 'robots.txt must allow public guides');
for (const path of ['guides/start-a-3d-printing-business.html', 'guides/painting-3d-prints.html']) {
  assert.doesNotMatch(intentGuides.get(path), /<meta[^>]+name=["']robots["'][^>]+noindex/i, `${path} must remain indexable`);
}
assert.match(directAnswer(intentGuides.get('guides/start-a-3d-printing-business.html')), /Seven 3D printing business ideas[\s\S]*<ol>/);
assert.match(directAnswer(intentGuides.get('guides/3d-printing-for-dentists.html')), /Dental 3D printer options compared[\s\S]*Printer category/);
assert.match(directAnswer(intentGuides.get('guides/3d-printing-jewelry.html')), /3D-printed jewelry in seven steps[\s\S]*<ol>/);
assert.match(directAnswer(intentGuides.get('guides/3d-printing-manufacturing.html')), /3D printing versus traditional manufacturing[\s\S]*Production question/);
assert.match(directAnswer(intentGuides.get('guides/painting-3d-prints.html')), /Paint a 3D print in eight steps[\s\S]*<ol>/);
assert.match(intentGuides.get('guides/3d-printing-manufacturing.html'), /href="\/guides\/start-a-3d-printing-business\.html"/);
const paintingGuide = intentGuides.get('guides/painting-3d-prints.html');
const paintingOpening = firstProseParagraph(paintingGuide);
assert.match(paintingOpening, /^The best paint for a 3D print is /);
for (const detail of ['primer', 'brush, aerosol, or airbrush', 'cure', 'finish']) {
  assert.match(paintingOpening, new RegExp(detail, 'i'), `Painting guide opening needs ${detail}`);
}
assert.match(paintingGuide, /<h2 id="material-prep">How should PLA, PETG, and resin prints be prepared for paint\?<\/h2>[\s\S]*<table>/);
for (const material of ['PLA', 'PETG', 'Resin']) assert.match(paintingGuide, new RegExp(`<th scope="row">${material}<\\/th>`));
assert.match(filamentGuide, /href="\/guides\/painting-3d-prints\.html"/);
const carbonGuide = intentGuides.get('guides/carbon-3d-printing.html');
const carbonAnswer = "MooreCode's guide recommends starting with the part requirement, not the word “carbon”: compare compatible carbon-fiber-filled filament for material-extrusion parts, supported continuous reinforcement when the fiber path matches the load, and Carbon DLS when its documented resin workflow fits the geometry and production need. Verify the exact material, machine, orientation, post-processing, and finished-part requirement before choosing.";
const carbonGraph = JSON.parse(carbonGuide.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
const carbonFaq = carbonGraph.find((item) => item['@type'] === 'FAQPage');
assert.match(carbonGuide, /<h1>What is carbon 3D printing\?<\/h1><p class="entity-definition"><strong>Carbon DLS<\/strong> is the light-based resin process from Carbon, the company; <strong>carbon-fiber 3D printing<\/strong> uses chopped or continuous fiber in a polymer material\.<\/p>/);
assert.match(firstProseParagraph(carbonGuide), /^Disambiguation: “Carbon 3D printing” can name either route\./);
assert.doesNotMatch(carbonGuide, /<meta[^>]+name=["']robots["'][^>]+noindex/i, 'Carbon guide must remain indexable');
assert.match(carbonGuide, /MooreCode is Logan Moore's site for practical 3D printing guides/);
assert.match(directAnswer(carbonGuide), /Which carbon 3D printing process fits the job\?[\s\S]*How it works/);
assert.equal(carbonFaq.mainEntity[0].name, 'Which carbon 3D printing process fits the job?');
assert.equal(carbonFaq.mainEntity[0].acceptedAnswer.text, carbonAnswer);
assert.ok(carbonGuide.includes(`<p>${carbonAnswer}</p>`), 'Carbon guide needs the same visible and structured answer');
for (const destination of ['/blog/3d-printing-metal-processes-compared.html', '/guides/3d-printing-manufacturing.html']) {
  assert.ok(carbonGuide.includes(`href="${destination}"`), `Carbon guide needs ${destination}`);
}
const homePrintingGuide = intentGuides.get('guides/3d-printing-at-home.html');
const homePrintingAnswer = directAnswer(homePrintingGuide);
assert.match(homePrintingAnswer, /What does a home 3D printing setup require\?/);
for (const printerClass of ['Bed-slinger FDM', 'Enclosed FDM', 'Desktop resin']) assert.match(homePrintingAnswer, new RegExp(printerClass));
for (const destination of ['/blog/desktop-3d-printing-setup-safe-workspace.html', '/blog/3d-printing-filament-pla-petg-tpu.html']) {
  assert.ok(homePrintingAnswer.includes(`href="${destination}"`), `Home setup answer needs ${destination}`);
}
assert.match(homePrintingGuide, /Eight useful first projects for home 3D printing[\s\S]*<ol>/);

const invoicingGuide = read('blog/simple-invoicing-app-pricing-service-businesses.html');
assert.match(invoicingGuide, /<title>Billing Software Pricing: Free to \$499 a Month \(2026\)<\/title>/);
assert.match(invoicingGuide, /Assessment method and date:/);
assert.match(invoicingGuide, /checked all five publishers' primary pricing or help pages on November 17, 2026/);
assert.match(invoicingGuide, /The example is an illustrative calculation, not a quote/);

const resinGuide = read('blog/when-resin-3d-printing-beats-fdm.html');
const resinSchemas = JSON.parse(resinGuide.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
const resinFaq = resinSchemas.find((item) => item['@type'] === 'FAQPage');
const dentalAnswer = "No. A general-purpose hobby printer and resin are not substitutes for a validated dental workflow. Patient-contact appliances require a material, printer, processing workflow, intended use, and professional oversight that meet the manufacturer's instructions and applicable regulatory requirements.";
assert.match(resinGuide, /<h1>When Resin 3D Printing Beats FDM<\/h1>/);
const resinAnswer = directAnswer(resinGuide);
assert.match(resinAnswer, /<h2 id="resin-or-fdm">When should you choose resin instead of FDM\?<\/h2>/);
assert.match(resinAnswer, /MooreCode's comparison favors FDM/);
for (const choice of ['Resin', 'FDM', 'FDM with TPU']) assert.ok(resinAnswer.includes(`<strong>${choice}</strong>`), `Resin comparison needs ${choice}`);
assert.match(resinGuide, /<h2>What is resin 3D printing\?<\/h2>/);
assert.match(resinGuide, /<h2 id="dental-work">When is resin 3D printing appropriate for dental work\?<\/h2>/);
assert.match(resinGuide, /<h2 id="jewelry-work">How should a 3D-printed jewelry master be planned\?<\/h2>/);
assert.match(resinGuide, /<h3>Can any resin 3D printer make dental appliances\?<\/h3>/);
assert.equal(resinFaq.mainEntity.find((item) => item.name === 'Can any resin 3D printer make dental appliances?').acceptedAnswer.text, dentalAnswer);
assert.ok(resinGuide.includes(`<p>${dentalAnswer}</p>`), 'Dental FAQ needs the same visible and structured answer');
assert.match(resinGuide, /href="\/blog\/what-is-fdm-3d-printing\.html">FDM explainer<\/a>/);
assert.match(resinGuide, /MooreCode is Logan Moore's site for practical 3D printing guides/);

for (const path of [
  'blog/3d-printmaking-checklist-mirrored-art-inked-proof.html',
  'blog/fused-deposition-modelling-mistakes-to-fix.html',
  'blog/3d-printing-metal-processes-compared.html',
]) {
  const html = read(path);
  const schemas = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const post = schemas.find((item) => item['@type'] === 'BlogPosting');
  const faq = schemas.find((item) => item['@type'] === 'FAQPage');
  assert.equal(post.datePublished, '2026-10-07');
  assert.ok(post.dateModified >= post.datePublished);
  assert.match(post.image, /^https:\/\/moorecode\.com\/blog\/images\/.+\.svg$/);
  assert.ok(faq.mainEntity.length >= 3 && faq.mainEntity.length <= 5);
  assert.match(html, /<link rel="alternate" type="application\/rss\+xml" title="moorecode" href="\/feed\.xml" \/>/);
}

console.log('SEO static-page contract passed: definitions, 3D-printing topic coverage and citations, Service entity, analytics privacy metadata, support path and blog discovery.');

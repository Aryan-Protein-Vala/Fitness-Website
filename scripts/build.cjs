const { mkdirSync, cpSync, writeFileSync } = require("node:fs");
const policies = require("../legal/pages.cjs");

mkdirSync("dist", { recursive: true });
for (const path of ["index.html", "my-guides.html", "admin.html", "robots.txt", "sitemap.xml", "assets"]) {
  cpSync(path, `dist/${path}`, { recursive: true });
}

const pdfLibrary = "node_modules/pdfjs-dist";
const pdfTarget = "dist/assets/vendor/pdfjs";
mkdirSync(pdfTarget, { recursive: true });
for (const path of ["legacy/build/pdf.min.mjs", "legacy/build/pdf.worker.min.mjs", "standard_fonts", "cmaps", "wasm", "iccs", "LICENSE"]) {
  cpSync(`${pdfLibrary}/${path}`, `${pdfTarget}/${path.split("/").at(-1)}`, { recursive: true });
}

for (const [slug, page] of Object.entries(policies)) {
  const sections = page.sections.map(([heading, copy]) => `<section><h2>${heading}</h2><p>${copy}</p></section>`).join("\n");
  const links = Object.entries(policies).map(([key, policy]) =>
    `<a href="/${key}"${key === slug ? ' aria-current="page"' : ""}>${policy.title}</a>`).join("\n");
  writeFileSync(`dist/${slug}.html`, `<!doctype html>
<html lang="en-IN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${page.description}">
  <link rel="canonical" href="https://www.aryanpandit.live/${slug}">
  <link rel="icon" href="/assets/imagery/favicon.png">
  <link rel="stylesheet" href="/assets/site.css">
  <link rel="stylesheet" href="/assets/guides.css">
  <title>${page.title} | Aryan Pandit</title>
  <script type="module">
    import { inject } from 'https://cdn.jsdelivr.net/npm/@vercel/analytics@1/dist/index.js';
    inject();
  </script>
</head>
<body class="guides-page">
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="guides-header">
    <div class="shell">
      <a class="brand" href="/"><span class="brand-mark" aria-hidden="true">AP</span> Aryan Pandit</a>
      <a href="/#programs">Compare tracks <span aria-hidden="true">↗</span></a>
    </div>
  </header>
  <main class="shell policy-main" id="main">
    <h1>${page.title}</h1>
    <div class="policy-copy">${sections}</div>
    <nav class="policy-nav" aria-label="Store policies">${links}</nav>
  </main>
</body>
</html>`);
}

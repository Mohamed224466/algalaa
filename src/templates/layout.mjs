import { SITE } from '../config/site.mjs';
import { renderHead } from './seo.mjs';
import { renderHeader } from './header.mjs';
import { renderFooter } from './footer.mjs';

export function renderLayout({
  title,
  description,
  routePath,
  activeKey,
  content,
  extraSchemas = [],
  pageScripts = [],
  noindex = false,
}) {
  const allScripts = Array.from(
    new Set(['/assets/js/config.js', '/assets/js/main.js', '/assets/js/data-sync.js', ...pageScripts])
  );
  const scriptsHtml = allScripts
    .map((src) => `  <script src="${src}?v=${SITE.assetVersion}" defer></script>`)
    .join('\n');

  return `<!DOCTYPE html>
<html lang="${SITE.lang}" dir="${SITE.dir}">
${renderHead({ title, description, routePath, extraSchemas, noindex })}
<body data-page="${activeKey || 'home'}">
  ${renderHeader(activeKey)}
  <main id="main-content" class="site-main" tabindex="-1">
${content}
  </main>
  ${renderFooter()}
${scriptsHtml}
</body>
</html>
`;
}

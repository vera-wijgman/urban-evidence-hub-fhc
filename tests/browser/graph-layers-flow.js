// Run with Playwright CLI after opening the local website or its hosted /draft/.
async page => {
  const base = `${new URL('./', page.url()).href}?v=domain-layers-${Date.now()}`;
  const checks = [];
  const errors = [];
  const check = (condition, label) => { if (!condition) throw new Error(label); checks.push(label); };
  const visibleCount = selector => page.locator(selector).evaluateAll(elements => elements.filter(element => getComputedStyle(element).display !== 'none').length);
  const positions = () => page.locator('.node').evaluateAll(nodes => nodes.map(node => node.getAttribute('transform')));
  const onError = error => errors.push(error.message);
  const onConsole = message => {
    if (message.type() === 'error' && /transform|Content Security Policy|Refused to/.test(message.text())) errors.push(message.text());
  };
  page.on('pageerror', onError);
  page.on('console', onConsole);
  try {
    await page.setViewportSize({ width: 1600, height: 1100 });
    await page.goto(`${base}#/hub/graph`);
    const knowledge = page.getByRole('button', { name: 'Knowledge domains', exact: true });
    const decision = page.getByRole('button', { name: 'Decision chain', exact: true });
    await knowledge.waitFor();
    check(await knowledge.getAttribute('aria-pressed') === 'true' && await decision.getAttribute('aria-pressed') === 'true', 'Both layers start enabled');
    check(await page.locator('.domain').count() === 6 && await page.locator('.subdomain').count() === 29, 'All main domains and subdomains render');
    check(await page.locator('.node').count() === 434, 'All smaller item groups and standalone files remain accessible');
    check(await page.locator('.domain .cluster-title').evaluateAll(labels => labels.every(label => label.textContent.trim().length > 0)), 'Main-domain names remain visible inside their bubbles');
    check(await page.locator('.domain circle').evaluateAll(circles => new Set(circles.map(circle => getComputedStyle(circle).fill)).size === 1), 'Main domains share one color');
    check(!await page.getByRole('switch', { name: 'Entire decision chain' }).isChecked(), 'Decision hover defaults to direct connections');
    check(await page.locator('.domain').evaluateAll(domains => new Set(domains.map(domain => domain.getAttribute('transform').split(' ')[1])).size > 1), 'Domains surround their topics rather than occupying a top row');
    const [toggleBox, hintBox] = await Promise.all([page.getByRole('group', { name: 'Graph layers' }).boundingBox(), page.locator('.canvas-hint').boundingBox()]);
    check(toggleBox.y + toggleBox.height <= hintBox.y, 'Layer pills do not overlap the hint');
    await page.screenshot({ path: 'output/playwright/graph-domains-both.png', fullPage: true });
    const originalPositions = await positions();
    const domain = page.locator('.domain[data-group="domain:Governance and Participation"]');
    await domain.hover({ force: true });
    const domainLinks = await page.locator('.knowledge-link:not(.unrelated)').evaluateAll(edges => edges.map(edge => edge.dataset));
    check(domainLinks.length === 2 && domainLinks.every(edge => edge.source === 'domain:Governance and Participation' && edge.target.startsWith('subdomain:')), 'Main-domain hover highlights only direct subdomains');
    check(await page.locator('.relationship-arrow:not(.unrelated)').count() === 0, 'Domain hover never traces decision arrows');
    await domain.focus();
    await domain.press('Enter');
    await page.locator('#detail-title').waitFor();
    check(await page.locator('#detail-title').innerText() === 'Governance and Participation', 'Domain opens in the shared drawer');
    await page.locator('#evidence-detail [data-graph-group^="subdomain:"]').first().click();
    check(await page.locator('#evidence-detail .eyebrow').textContent() === 'Knowledge subdomain', 'Main-domain links open their subdomain');
    check(await page.locator('#evidence-detail [data-graph-group^="domain:"]').count() === 1, 'Subdomain drawer links to its parent domain');
    await page.locator('#evidence-detail [data-graph-group]').filter({ hasNotText: 'Governance and Participation' }).first().click();
    const exactFile = page.locator('#evidence-detail [data-evidence]').first();
    if (await exactFile.count()) await exactFile.click();
    check(await page.locator('#evidence-detail .file-open').count() === 1, 'Hierarchy leads to original exact files');
    await page.locator('[data-close]').click();
    await decision.click();
    check(await visibleCount('.relationship-arrow') === 0 && await visibleCount('[data-graph="clusters"] > .cluster') === 0, 'Knowledge-only view hides decision arrows and bubbles');
    check(await visibleCount('.knowledge-link') === 462, 'Knowledge-only view retains parent and topic assignments');
    check(JSON.stringify(await positions()) !== JSON.stringify(originalPositions), 'Turning off the decision layer reflows evidence around subdomains');
    await page.screenshot({ path: 'output/playwright/graph-domains-knowledge-only.png', fullPage: true });
    await knowledge.click();
    check(await visibleCount('.domain-node') === 0 && await visibleCount('.knowledge-link') === 0, 'Knowledge toggle hides hierarchy nodes and links');
    check(await visibleCount('.node') === 434, 'Both layers off retains all smaller evidence nodes');
    await decision.click();
    check(await visibleCount('.relationship-arrow') > 0 && await visibleCount('.domain-node') === 0, 'Decision-only view remains usable');
    await knowledge.click();
    await page.goto(`${base}#/hub/graph?include=Responsive+Neighbourhood+%E2%80%93+2026&bucket=Design`);
    await knowledge.waitFor();
    check(await visibleCount('.node') > 0 && await visibleCount('.node') < 100, 'Partial project and bucket filters repack visible items');
    await page.setViewportSize({ width: 390, height: 844 });
    check(await knowledge.isVisible() && await decision.isVisible(), 'Both layer controls remain available on a phone');
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Mobile page has no horizontal overflow');
    await page.screenshot({ path: 'output/playwright/graph-domains-mobile.png', fullPage: true });
    await page.goto(`${base}#/home`);
    await page.locator('#home-graph-preview svg').waitFor();
    check(await page.locator('#home-graph-preview .domain').count() === 6 && await page.locator('#home-graph-preview .subdomain').count() === 29, 'Homepage preview uses the same hierarchy');
    await page.goto(`${base}#/hub/grid`);
    await page.locator('.evidence-card').first().waitFor();
    check(await page.locator('.evidence-card').count() > 0, 'Grid remains available alongside the graph');
    check(errors.length === 0, `No JavaScript or graph/security errors: ${errors.join('; ')}`);
    return { passed: checks.length, checks };
  } finally {
    page.off('pageerror', onError);
    page.off('console', onConsole);
  }
}

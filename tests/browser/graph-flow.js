async (page) => {
  const base = `http://127.0.0.1:4174/?v=graph-integration-${Date.now()}`;
  const checks = [];
  const check = (value, message) => { if (!value) throw new Error(message); checks.push(message); };
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    if (window.trackingGraphListeners) return;
    window.trackingGraphListeners = true;
    window.graphListeners = 0;
    const original = document.addEventListener.bind(document);
    document.addEventListener = (type, handler, options) => {
      if (options?.signal && ['pointerdown','keydown'].includes(type)) {
        window.graphListeners++;
        options.signal.addEventListener('abort', () => { window.graphListeners--; }, { once: true });
      }
      return original(type, handler, options);
    };
  });
  await page.setViewportSize({ width: 1600, height: 1050 });
  await page.goto(`${base}#/hub/graph`);
  await page.locator('.graph-view .node').last().waitFor({ state: 'attached' });
  const data = await page.evaluate(async () => {
    const data = await fetch('data/evidence.json').then(response => response.json());
    const { prepareEvidence } = await import('./js/studios.js');
    prepareEvidence(data.items);
    return data;
  });
  const files = data.items.flatMap(item => item.files.map(file => ({ ...file.framework, file, item })));
  const byId = new Map(files.map(file => [file.id, file]));
  const groupKey = file => file.group ? `group:${file.projects.length ? file.projects.join('|') + ':' : ''}${file.group}` : file.id;
  const connected = new Set(data.fileLinks.flatMap(link => [groupKey(byId.get(link.source)), groupKey(byId.get(link.target))]));
  const connectedCount = files.filter(file => connected.has(groupKey(file))).length;
  const drawer = page.locator('#evidence-detail');
  const graph = page.locator('.graph-view');
  check(await graph.locator('.node').count() === 660, 'All 660 exact framework files render');
  check(await graph.locator('.cluster').count() === 134, 'The 134 compact project-scoped bubbles render');
  check(await graph.locator('.relationship-arrow').count() === 143, 'All 143 typed group arrows render');
  const legend = graph.getByRole('group', { name: 'Relationship legend' });
  check(await legend.isVisible() && await legend.locator('.relationship-key').count() === 3
    && !(await graph.textContent()).includes('Evidence groups'), 'The three relationship keys are always visible and the canvas has no duplicate title');
  check(await page.locator('#result-count').textContent() === `${connectedCount} pieces of evidence`, 'Graph defaults to connected individual files');
  check(await page.getByRole('heading', { name: 'Show tags in graph' }).count() === 0, 'Graph filters omit tag display controls');
  const buckets = page.locator('summary').filter({ hasText: 'Evidence buckets' });
  const research = page.getByRole('checkbox', { name: 'Research', exact: true });
  await buckets.click();
  check(await research.isHidden(), 'Evidence buckets can collapse');
  await buckets.click();
  check(await research.isVisible() && await research.isChecked(), 'Reopening Evidence buckets preserves checked filters');
  const bubble = graph.locator('.cluster').filter({ hasText: /^Integration/ }).first();
  const bubbleKey = await bubble.getAttribute('data-group');
  const highlightsOnlyDirectArrows = () => graph.locator('.relationship-arrow').evaluateAll((arrows, key) =>
    arrows.every(arrow => arrow.classList.contains('unrelated') === (arrow.dataset.source !== key && arrow.dataset.target !== key)), bubbleKey);
  await bubble.hover({ force: true });
  check(await graph.locator('.cluster.previewed').count() === 1 && await highlightsOnlyDirectArrows(), 'Hover highlights only direct arrows');
  check(await drawer.isHidden(), 'Hover leaves the shared drawer closed');
  await bubble.click({ force: true });
  await drawer.locator('#detail-title').waitFor();
  check(await drawer.locator('#detail-title').textContent() === 'Integration', 'Click pins the bubble and opens the shared drawer');
  check(await highlightsOnlyDirectArrows(), 'Click pins only direct incoming and outgoing arrows');
  check(await drawer.locator('.metadata, #file-preview, .detail-tags').count() === 0, 'Bubble drawer has no file preview, metadata or tags');
  check(await drawer.locator('[data-evidence]').count() > 0, 'Bubble drawer lists its member files');
  const member = drawer.locator('[data-evidence]').first();
  const memberId = await member.getAttribute('data-evidence');
  await member.click();
  await page.waitForFunction(id => location.hash.includes(id), memberId);
  const expected = byId.get(memberId);
  check(await drawer.locator('.file-open').getAttribute('href') === expected.file.fileUrl, 'Member selection opens the exact attachment');
  check(await drawer.locator('.detail-tags .tag').allTextContents().then(tags => JSON.stringify(tags) === JSON.stringify(expected.tags)), 'File drawer shows this file’s own tags');
  check(await drawer.getByRole('heading', { name: /^Buckets?$/ }).count() === 1
    && !/^(Metadata|Project|Evidence group|Content type|Source)$/m.test((await drawer.locator('.detail-section h3').allTextContents()).join('\n')),
  'File drawer displays buckets and omits duplicate metadata fields');
  check(await drawer.getByRole('heading', { name: 'Description', exact: true }).count() === Number(Boolean(expected.description?.trim())), 'Description appears only when present');
  check(!/UEH-|Framework row|No links recorded yet/.test(await drawer.textContent()), 'IDs, row numbers and empty relationship placeholders stay hidden');
  const related = data.fileLinks.filter(link => link.source === memberId || link.target === memberId);
  const actualTargets = await drawer.locator('.linked-items [data-evidence]').evaluateAll(buttons => buttons.map(button => button.dataset.evidence));
  check(actualTargets.length === related.length, 'File relationship lists contain exactly the recorded incoming/outgoing links');
  check(await drawer.locator('.linked-items').evaluateAll(lists => lists.every(list => {
    const titles = Array.from(list.querySelectorAll('button'), button => button.textContent);
    return titles.every((title, i) => !i || titles[i - 1].localeCompare(title, undefined, { numeric: true }) <= 0);
  })), 'Relationship lists use natural title order');
  if (actualTargets.length) {
    const targetId = actualTargets[0];
    await drawer.locator('.linked-items [data-evidence]').first().click();
    await page.waitForFunction(id => location.hash.includes(id), targetId);
    check(await drawer.locator('.file-open').getAttribute('href') === byId.get(targetId).file.fileUrl, 'Following a relationship opens that exact linked file');
  }
  await drawer.locator('[data-close]').click();
  check(await drawer.isHidden() && await graph.locator('.cluster.selected').count() === 0, 'Closing the shared drawer clears the highlight');
  await bubble.focus();
  await bubble.press('Enter');
  await page.keyboard.press('Escape');
  check(await drawer.isHidden() && await graph.locator('.cluster.selected').count() === 0, 'Escape clears keyboard-pinned selection');
  const zoom = page.locator('[data-graph="zoom"]');
  const initialZoom = await zoom.textContent();
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  check(await zoom.textContent() !== initialZoom, 'Zoom controls remain usable');
  await page.getByRole('button', { name: 'Fit all', exact: true }).click();
  const svg = page.locator('[data-graph="knowledge-graph"]');
  const bounds = await svg.boundingBox();
  const beforePan = await page.locator('[data-graph="world"]').getAttribute('transform');
  await page.mouse.move(bounds.x + bounds.width - 14, Math.min(bounds.y + bounds.height - 80, 900));
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width - 50, Math.min(bounds.y + bounds.height - 120, 860));
  await page.mouse.up();
  check(await page.locator('[data-graph="world"]').getAttribute('transform') !== beforePan, 'Dragging the blank canvas pans the graph');
  await page.getByRole('switch', { name: 'Show unconnected evidence' }).uncheck();
  check(await graph.locator('.cluster[style*="display: none"]').count() > 0, 'Unconnected switch hides disconnected bubbles');
  await page.getByRole('switch', { name: 'Show unconnected evidence' }).check();
  check(await graph.locator('.cluster[style*="display: none"]').count() === 0, 'Unconnected switch restores them');
  await page.reload();
  await graph.locator('.node').last().waitFor({ state: 'attached' });
  check(await page.getByRole('switch', { name: 'Show unconnected evidence' }).isChecked()
    && await graph.locator('.cluster[style*="display: none"]').count() === 0,
  'Saved graph URLs restore unconnected evidence after refresh');
  const mobility = page.locator('.tag-option[data-tag="Mobility"]');
  if (await mobility.isHidden()) await page.locator('summary').filter({ hasText: 'Urban categories' }).click();
  await mobility.click();
  const count = Number((await page.locator('#result-count').textContent()).split(' ')[0]);
  check(count === files.filter(file => file.tags.includes('Mobility')).length, 'Shared include filters use exact file metadata');
  await page.getByRole('button', { name: 'Exclude', exact: true }).click();
  await mobility.click();
  check(await mobility.getAttribute('aria-pressed') === 'true'
    && await mobility.locator('.filter-square').evaluate(square => getComputedStyle(square).backgroundImage.includes('repeating-linear-gradient'))
    && await page.evaluate(() => {
      const params = new URLSearchParams(location.hash.split('?')[1]);
      return params.get('exclude') === 'Mobility' && params.get('unconnected') === '1';
    }),
  'Exclude mode moves the same tag from Include to Exclude and hatches the square');
  await page.getByRole('button', { name: 'Clear all filters', exact: true }).click();
  check(await page.locator('#result-count').textContent() === `${connectedCount} pieces of evidence`, 'Clearing filters restores the connected graph');
  check(await page.evaluate(() => graphListeners) === 2, 'One mounted graph owns exactly its two document listeners');
  await page.screenshot({ path: 'output/playwright/integrated-graph-desktop.png', fullPage: true });
  for (const view of ['grid','graph','grid','graph']) {
    await page.locator(`#hub-subnav a[data-view="${view}"]`).click();
    await page.locator(view === 'graph' ? '.graph-view .node' : '.evidence-card').first().waitFor({ state: 'attached' });
    check(await page.evaluate(() => graphListeners) === (view === 'graph' ? 2 : 0), `${view}: route teardown/remount leaves no graph listener duplicates`);
    if (view !== 'graph') {
      await page.locator('.evidence-card').first().click();
      await drawer.locator('#detail-title').waitFor();
      check(await drawer.getByRole('heading', { name: /^Buckets?$/ }).count() === 1, `${view}: catalogue cards use the shared exact-file drawer`);
      await drawer.locator('[data-close]').click();
    }
  }
  await page.goto(`${base}#/projects/health-islands`);
  await page.locator('#project-info h1').waitFor();
  check(await page.locator('#project-info').getAttribute('aria-label') === 'Project information', 'Project opens with its overview');
  check(await page.locator('.project-files .evidence-grid').count() === 1
    && await page.locator('.project-files details').count() === 0, 'Project evidence appears in a single grid');
  await page.locator('[data-project-file]').first().click();
  check(await page.locator('#project-info').getByRole('heading', { name: /^Buckets?$/ }).count() === 1, 'Project file selection reuses the same bucket details');
  const outsideFilter = files.find(file => !file.tags.includes('Mobility'));
  await page.goto(`${base}#/hub/graph?include=Mobility&evidence=${outsideFilter.id}`);
  await drawer.locator('#detail-title').waitFor();
  check(await drawer.locator('.file-open').getAttribute('href') === outsideFilter.file.fileUrl, 'Exact file links can be inspected outside the active filter');
  check(page.url().includes('include=Mobility'), 'Inspecting a linked file preserves the active filters');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${base}#/hub/graph?evidence=${memberId}`);
  await drawer.locator('#detail-title').waitFor();
  check(await page.locator('#main').getAttribute('inert') !== null, 'Mobile graph selection uses the shared modal drawer');
  check(await drawer.locator('.file-open').getAttribute('href') === expected.file.fileUrl, 'Direct file links restore exact mobile selections');
  await drawer.locator('[data-close]').click();
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Mobile Graph has no horizontal page overflow');
  await page.setViewportSize({ width: 320, height: 844 });
  const [legendBox, controlsBox, canvasBox] = await Promise.all([
    legend.boundingBox(), graph.getByRole('group', { name: 'Graph view controls' }).boundingBox(), graph.boundingBox(),
  ]);
  check(legendBox.x + legendBox.width <= canvasBox.x + canvasBox.width
    && (legendBox.x >= controlsBox.x + controlsBox.width || legendBox.y >= controlsBox.y + controlsBox.height),
  'The legend fits the graph without covering zoom controls on a narrow phone');
  await page.screenshot({ path: 'output/playwright/integrated-graph-mobile.png', fullPage: true });
  check(errors.length === 0, `No JavaScript errors: ${errors.join('; ')}`);
  return { passed: checks.length, checks };
}

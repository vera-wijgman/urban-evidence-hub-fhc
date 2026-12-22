// Run with Playwright CLI's run-code --filename after opening a built /draft/ preview.
async (page) => {
  const base = new URL('./', page.url()).href;
  const projectUrl = `${base}#/projects/responsive-neighbourhood`;
  await page.goto('about:blank');
  const checks = [];
  const errors = [];
  const requests = [];
  const statuses = [];
  const check = (condition, message) => {
    if (!condition) throw new Error(message);
    checks.push(message);
  };
  const onError = error => errors.push(error.message);
  const onConsole = message => {
    if (message.type() === 'error' && /Content Security Policy|Refused to|violates.*directive/i.test(message.text())) errors.push(message.text());
  };
  const onRequest = request => requests.push(request.url());
  const onResponse = response => {
    if (/project-osrm\.org|tile\.openstreetmap\.org|basemaps\.cartocdn\.com/.test(response.url())) {
      statuses.push({ url: response.url(), status: response.status() });
    }
  };
  page.on('pageerror', onError);
  page.on('console', onConsole);
  page.on('request', onRequest);
  page.on('response', onResponse);
  try {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(projectUrl);
    await page.getByRole('heading', { name: 'Interactive tools', exact: true }).waitFor();
    check(await page.locator('[data-launch-tool]').count() === 2, 'The project lists both contributed tools');
    check(await page.locator('.tool-frame').count() === 0 && !requests.some(url => url.includes('/tools/')),
      'No tool or its dependencies load before launch');

    await page.locator('[data-launch-tool="who-analysis"]').click();
    const frame = page.frameLocator('.tool-frame');
    await frame.locator('h1').waitFor();
    check((await frame.locator('h1').innerText()).includes('Healthy Cities Analysis'), 'WHO analysis loads inside the project page');
    const separateUrl = await page.getByRole('link', { name: 'Open separately', exact: true }).getAttribute('href');
    check(separateUrl.startsWith(base) && separateUrl.endsWith('/tools/who-analysis/index.html'), 'Open separately uses the studio-hosted copy');
    await frame.getByRole('link', { name: 'Full Simulator', exact: true }).click();
    await frame.locator('input[type="range"]').first().waitFor();
    check(await frame.locator('input[type="range"]').count() === 24, 'WHO simulator renders all twenty-four controls in the imported model');
    const before = await frame.locator('#scores-col').innerText();
    await frame.locator('input[type="range"]').first().focus();
    await frame.locator('input[type="range"]').first().press('End');
    check(await frame.locator('#scores-col').innerText() !== before, 'Changing an intervention slider updates the scores');
    await frame.getByRole('link', { name: 'Location Simulator', exact: true }).click();
    await frame.locator('.leaflet-tile-loaded').first().waitFor();
    await frame.locator('.loc-btn').first().click();
    check(await frame.locator('.loc-btn.active').count() === 1, 'WHO location selection works with the locally packaged map library');
    const locationBefore = await frame.locator('#right-col').innerText();
    await frame.locator('#slide-range').focus();
    await frame.locator('#slide-range').press('End');
    check(await frame.locator('#right-col').innerText() !== locationBefore, 'WHO location interventions update their scores');

    await page.locator('[data-launch-tool="pathfinder"]').click();
    await frame.getByRole('button', { name: 'Plan my route', exact: true }).click();
    await frame.locator('.leaflet-tile-loaded').first().waitFor();
    check(await page.locator('.tool-frame').count() === 1 && (await page.locator('.tool-frame').getAttribute('src')).includes('/tools/pathfinder/'),
      'Launching Pathfinder replaces the previous iframe');
    await frame.getByRole('button', { name: 'Personal', exact: true }).first().click();
    check(await frame.getByText('Wearable', { exact: true }).first().isVisible(), 'Pathfinder route controls reveal the wearable simulation');
    await frame.getByRole('button', { name: 'Walking', exact: true }).first().click();
    await frame.getByRole('combobox').first().click();
    await frame.getByRole('option', { name: 'Park Transwijk', exact: true }).click();
    check((await frame.getByRole('combobox').first().innerText()).includes('Park Transwijk'), 'Pathfinder destination selection works');
    await frame.getByRole('button', { name: 'Scan QR', exact: true }).first().click();
    await frame.getByRole('textbox').fill('52.0937, 5.1182');
    await frame.getByRole('button', { name: 'Set destination', exact: true }).click();
    check((await frame.getByRole('combobox').first().innerText()).includes('Custom map point'), 'The destination dialog works without the Lovable server');
    await page.screenshot({ path: 'output/playwright/project-tools-desktop.png', fullPage: false });
    await page.getByRole('button', { name: 'Close tool', exact: true }).click();
    check(await page.locator('.tool-frame').count() === 0, 'Closing a tool removes its iframe');
    check(await page.locator('[data-launch-tool="pathfinder"]').evaluate(element => element === document.activeElement), 'Closing returns keyboard focus to the launch button');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(projectUrl);
    await page.locator('[data-launch-tool="pathfinder"]').click();
    await frame.getByRole('button', { name: 'Plan my route', exact: true }).click();
    await frame.getByRole('button', { name: 'Expand panel', exact: true }).click();
    check(await frame.getByRole('button', { name: 'Collapse panel', exact: true }).isVisible(), 'Mobile Pathfinder opens its route controls');
    await frame.getByRole('button', { name: 'Walking', exact: true }).last().click();
    await frame.getByRole('button', { name: 'Safe', exact: true }).last().click();
    await frame.getByRole('button', { name: 'Scan QR', exact: true }).last().click();
    await frame.getByRole('textbox').fill('52.0937, 5.1182');
    await frame.getByRole('button', { name: 'Set destination', exact: true }).click();
    check((await frame.getByRole('combobox').last().innerText()).includes('Custom map point'), 'Mobile controls and destination dialog stay usable above the map');
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'The embedded workspace fits the mobile page');
    await page.screenshot({ path: 'output/playwright/project-tools-mobile.png', fullPage: false });
    await page.locator('[data-launch-tool="who-analysis"]').click();
    await frame.getByRole('link', { name: 'Location Simulator', exact: true }).click();
    await frame.locator('.loc-btn').first().click();
    check(await frame.locator('html').evaluate(element => element.scrollWidth <= innerWidth), 'WHO location simulator stacks its columns on mobile');
    await frame.locator('#slide-range').focus();
    await frame.locator('#slide-range').press('End');
    check(await frame.locator('#slide-range').inputValue() === '100', 'Mobile WHO intervention controls remain accessible');
    await page.getByRole('button', { name: 'Close tool', exact: true }).click();
    await page.goto(`${base}#/projects/health-islands`);
    await page.locator('.project-viewer').waitFor();
    check(await page.locator('.project-tools').count() === 0, 'Tools stay associated with their contributing project');
    check(statuses.some(response => response.url.includes('basemaps.cartocdn.com') && response.status === 200), 'WHO basemap tiles load successfully');
    check(statuses.some(response => response.url.includes('tile.openstreetmap.org') && response.status === 200), 'Pathfinder basemap tiles load successfully');
    check(statuses.some(response => response.url.includes('project-osrm.org') && response.status === 200), 'The original routing endpoint returns a successful response');
    check(!errors.length, `No JavaScript or security-policy errors: ${errors.join('; ')}`);
    return { passed: checks.length, checks, services: [...new Set(statuses.map(response => `${new URL(response.url).hostname}: ${response.status}`))] };
  } finally {
    page.off('pageerror', onError);
    page.off('console', onConsole);
    page.off('request', onRequest);
    page.off('response', onResponse);
  }
}

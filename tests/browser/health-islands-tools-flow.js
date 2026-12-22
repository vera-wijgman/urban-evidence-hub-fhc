// Run through Playwright CLI against a built /draft/ preview.
async (page) => {
  const base = new URL('./', page.url()).href;
  const checks = [];
  const errors = [];
  const onError = error => errors.push(error.message);
  const check = (condition, label) => {
    if (!condition) throw new Error(label);
    checks.push(label);
  };
  const open = async id => {
    await page.goto(`${base}#/tools/${id}`);
    await page.locator('.tool-frame').waitFor();
    const frame = page.frameLocator('.tool-frame');
    await frame.locator('.leaflet-container').waitFor();
    await frame.locator('.leaflet-tile-loaded').first().waitFor();
    check((await page.locator('.tool-frame').getAttribute('src')).startsWith(`${base}tools/`), `${id} loads the website-owned copy`);
    return frame;
  };
  page.on('pageerror', onError);
  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    let frame = await open('health-island-planner');
    await frame.locator('[data-ready="true"]').waitFor();
    await frame.locator('.leaflet-container').click({ position: { x: 220, y: 240 } });
    await frame.getByText('No pins yet', { exact: true }).waitFor({ state: 'hidden' });
    check(true, 'Planner map clicks create a pin and distance results');
    await frame.getByRole('button', { name: 'Delete all pins', exact: true }).click();
    await frame.getByText('No pins yet', { exact: true }).waitFor();
    check(true, 'Planner clears its pins');

    frame = await open('daily-routine-simulator');
    await frame.locator('#route-count').focus();
    await frame.locator('#route-count').press('Home');
    check(await frame.locator('#route-count').inputValue() === await frame.locator('#route-number').inputValue(), 'Routine count slider updates the numeric control');
    await frame.getByRole('button', { name: 'Routes on', exact: true }).first().click();
    check(await frame.getByRole('button', { name: 'Routes off', exact: true }).count() === 1, 'Walking routes can be switched off independently');

    frame = await open('intervention-prioritizer');
    await frame.locator('[data-mode-pane="individual"].active').waitFor();
    const layers = frame.locator('input[data-individual-layer-index]');
    await frame.getByRole('button', { name: 'Toggle all layers on/off', exact: true }).first().click();
    check(await frame.locator('input[data-individual-layer-index]:checked').count() === await layers.count(), 'Prioritizer can enable every indicator layer');
    check(await frame.locator('.leaflet-overlay-pane canvas').count() > 0, 'Dense indicator layers render on canvas');
    await frame.getByRole('button', { name: 'Cumulative normalized', exact: true }).click();
    await frame.locator('[data-mode-pane="cumulative"].active').waitFor();
    check(await frame.locator('.leaflet-control-scale-line').count() > 0, 'Prioritizer initializes its scale without a map startup race');
    check(errors.length === 0, `Map tools have no JavaScript errors: ${errors.join('; ')}`);

    // The external WellWay app still has its known token error. Check only its
    // complete viewport and interaction here, not the pending map migration.
    page.off('pageerror', onError);
    await page.goto(`${base}#/tools/wellway`);
    await page.locator('.phone-preview').waitFor();
    await page.locator('.tool-frame').scrollIntoViewIfNeeded();
    frame = page.frameLocator('.tool-frame');
    await frame.getByRole('button', { name: 'Bike', exact: true }).waitFor();
    check(await frame.locator('html').evaluate(() => innerHeight) === 916, 'WellWay receives the full-height phone viewport');
    await frame.getByRole('button', { name: 'Bike', exact: true }).click();
    check(true, 'The scaled phone accepts pointer interaction');
    await page.screenshot({ path: 'output/playwright/wellway-desktop.png', fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('.phone-preview').scrollIntoViewIfNeeded();
    await page.evaluate(() => new Promise(requestAnimationFrame));
    const width = await page.locator('.phone-preview').evaluate(element => element.getBoundingClientRect().width);
    const phone = await page.locator('.tool-frame').boundingBox();
    check(Math.abs(phone.height / phone.width - 916 / 457) < 0.01 && phone.width <= width + 1, 'Phone scales proportionally to mobile width');
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Phone view causes no horizontal page overflow');
    // Playwright's frame locator does not account for a transformed iframe.
    // Exercise a real pointer at the transformed control coordinates instead.
    const point = await frame.getByRole('button', { name: 'Walk', exact: true }).evaluate(element => {
      const rect = element.getBoundingClientRect();
      return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, width: innerWidth, height: innerHeight };
    });
    await page.mouse.click(phone.x + point.x * phone.width / point.width, phone.y + point.y * phone.height / point.height);
    await frame.getByRole('button', { name: 'Walk', exact: true }).and(frame.locator('.active')).waitFor();
    check(true, 'Mobile pointer clicks reach the phone controls');
    await page.screenshot({ path: 'output/playwright/wellway-mobile.png', fullPage: true });
    return { passed: checks.length, checks };
  } finally {
    page.off('pageerror', onError);
  }
}

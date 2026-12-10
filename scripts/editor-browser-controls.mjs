// Exercise the actual menu before accessing an action that moved off the toolbar.
export async function revealControl(page, selector) {
  let control = page.locator(selector);
  if (!await control.isVisible() && /^#[\w-]+$/.test(selector)) {
    const alias = page.locator(`[data-command="${selector.slice(1)}"]`).first();
    const menu = await control.evaluate(element => element.closest(".action-menu")?.id);
    if (!menu && await alias.count()) control = alias;
  }
  const menu = await control.evaluate(element => element.closest(".action-menu")?.id);
  if (menu && !await page.locator(`#${menu}`).evaluate(element => element.open)) await page.locator(`#${menu} > summary`).click();
  return control;
}
export async function clickControl(page, selector) { await (await revealControl(page, selector)).click(); }
export async function selectControl(page, selector, value) { await (await revealControl(page, selector)).selectOption(value); }

// Poll the resolved value: some Chromium/Playwright combinations treat an
// async waitForFunction predicate's Promise as truthy before it resolves.
export async function waitForAsync(page, predicate, argument) {
  const deadline = Date.now() + 30_000;
  while (!await page.evaluate(predicate, argument)) {
    if (Date.now() > deadline) throw new Error("Timed out waiting for stored editor data.");
    await new Promise(resolve => setTimeout(resolve, 50));
  }
}

export async function createNewFile(page, type = "markdown", name) {
  await clickControl(page, "#newDocument");
  await page.waitForSelector("#newDocumentDialog[open]");
  await page.selectOption("#newDocumentType", type);
  if (name !== undefined) await page.fill("#newDocumentName", name);
  await page.locator('#newDocumentForm button[type="submit"]').click();
  await page.waitForSelector("#newDocumentDialog[open]", { state: "hidden" });
  await page.waitForFunction(() => !document.getElementById("newDocument").disabled);
}

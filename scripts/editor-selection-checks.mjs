import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export async function checkEditorSelection(page, content, label, directory) {
  const originalScheme = await page.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const checks = [];
  await mkdir(directory, { recursive: true });
  try {
    for (const scheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme: scheme });
      await content.press("ControlOrMeta+Home");
      for (let i = 0; i < 6; i++) await content.press("Shift+ArrowRight");
      await page.waitForFunction(content => {
        const editor = content.closest(".cm-editor");
        return editor?.classList.contains("cm-focused") && [...editor.querySelectorAll(".cm-selectionBackground")].some(el => el.getBoundingClientRect().width > 0);
      }, await content.elementHandle());
      for (const focused of [true, false]) {
        if (!focused) await content.evaluate(el => el.blur());
        await page.waitForFunction(({ content, focused }) => content.closest(".cm-editor").classList.contains("cm-focused") === focused, { content: await content.elementHandle(), focused });
        const metrics = await content.evaluate(el => {
          const editor = el.closest(".cm-editor"), active = editor.querySelector(".cm-activeLine");
          const range = [...editor.querySelectorAll(".cm-selectionBackground")].find(el => el.getBoundingClientRect().width > 0);
          const rgba = color => { const values = color.match(/[\d.]+/g).map(Number); return [...values.slice(0, 3), values[3] ?? 1]; };
          const over = (top, bottom) => top.slice(0, 3).map((value, i) => value * top[3] + bottom[i] * (1 - top[3]));
          const surface = rgba(getComputedStyle(editor).backgroundColor);
          const line = rgba(getComputedStyle(active).backgroundColor), selected = rgba(getComputedStyle(range).backgroundColor);
          const normal = over(line, surface), highlight = over(line, over(selected, surface));
          const luminance = rgb => rgb.map(value => value / 255).map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4).reduce((sum, value, i) => sum + value * [.2126, .7152, .0722][i], 0);
          const a = luminance(normal), b = luminance(highlight), rect = range.getBoundingClientRect(), activeRect = active.getBoundingClientRect();
          return { focused: editor.classList.contains("cm-focused"), line, selected, contrast: (Math.max(a, b) + .05) / (Math.min(a, b) + .05), overlapsActiveLine: rect.top < activeRect.bottom && rect.bottom > activeRect.top };
        });
        await page.screenshot({ path: path.join(directory, `${label}-${scheme}-${focused ? "focused" : "inactive"}.png`), caret: "initial" });
        assert.equal(metrics.focused, focused, `${label}: selection focus state`);
        assert.equal(metrics.overlapsActiveLine, true, `${label}: select text on the active line`);
        assert.ok(metrics.contrast >= 1.3, `${label}/${scheme}/${focused ? "focused" : "inactive"}: selection must remain visibly distinct on the active line: ${JSON.stringify(metrics)}`);
        checks.push({ scheme, ...metrics });
      }
    }
    await writeFile(path.join(directory, `${label}.json`), JSON.stringify(checks, null, 2) + "\n");
  } finally {
    await page.emulateMedia({ colorScheme: originalScheme });
    await content.press("ControlOrMeta+End");
  }
}

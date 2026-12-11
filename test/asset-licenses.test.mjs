import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { RUNTIME_PATHS } from "../scripts/package-release.mjs";

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
test("every shipped CSS font has its family copyright and OFL notice", () => {
  const fonts = [...read("theme.css").matchAll(/url\("(fonts\/[^"]+)"\)/g)].map(match => match[1]);
  assert.ok(fonts.length >= 5);
  for (const font of fonts) {
    const family = /fonts\/(Roboto|Literata)-/.exec(font)?.[1];
    assert.ok(family, `Review the licence for the new font: ${font}`);
    const notice = `fonts/${family}-OFL.txt`;
    assert.ok(RUNTIME_PATHS.includes("fonts/"), `${notice} must ship with the font`);
    assert.match(read(notice), new RegExp(`Copyright .*${family} Project Authors`));
    assert.match(read(notice), /SIL OPEN FONT LICENSE Version 1\.1/);
  }
});

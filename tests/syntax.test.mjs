import { readFile } from "node:fs/promises";
import { test } from "node:test";
import assert from "node:assert/strict";

const pages = [
  "index.html",
  "admin.html",
  "historial.html",
  "franquicias.html",
  "delivery.html",
  "seguimiento.html"
];

test("all application JavaScript blocks parse without syntax errors", async () => {
  for (const page of pages) {
    const html = await readFile(new URL("../" + page, import.meta.url), "utf8");
    const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
      .map(match => match[1])
      .filter(source => source.trim().length > 0);
    assert.ok(scripts.length > 0, page + " must contain JavaScript");

    for (let index = 0; index < scripts.length; index++) {
      const source = scripts[index].replace(/^\s*import[\s\S]*?from\s*["'][^"']+["'];?\s*$/gm, "");
      assert.doesNotThrow(
        () => new Function(source),
        page + ": script block " + (index + 1)
      );
    }
  }
});

test("every web screen uses the shared Firebase staging configuration", async () => {
  for (const page of pages) {
    const html = await readFile(new URL("../" + page, import.meta.url), "utf8");
    assert.match(html, /firebase-config\.js/, page + " must import the shared config");
    assert.doesNotMatch(html, /aureo-app-3b6f8|AIzaSyCwwYc6J3cKm0iAbtBfWFEjqaQGe9k0v8w/, page + " must not point to production");
  }
});

test("staging config contains the registered web app and rejects production", async () => {
  const config = await readFile(new URL("../firebase-config.js", import.meta.url), "utf8");
  assert.match(config, /projectId: "aureo-staging-52143"/);
  assert.match(config, /apiKey: "AIza/);
  assert.ok(config.includes('authDomain: "aureo-staging-52143.firebaseapp.com"'));
  assert.match(config, /messagingSenderId: "84589951409"/);
  assert.match(config, /appId: "1:84589951409:web:/);
  assert.match(config, /throw new Error/);
  assert.doesNotMatch(config, /aureo-app-3b6f8/);
});

// SPDX-License-Identifier: Apache-2.0
//
// The page's data (design/v0.0.1.md, section 4, APP): About lists every reconstruction, and
// nothing the page loads leaves the site (P10: no fonts or scripts from elsewhere).

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { PACK_URL, RECONSTRUCTIONS, RECONSTRUCTIONS_URL, REFERENCES, SOURCE_URL } from "../js/app/aboutData.js";

const ROOT = new URL("../", import.meta.url);
/** @param {string} dir @param {string[]} ends @returns {string[]} */
const walk = (dir, ends) => readdirSync(new URL(dir, ROOT), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`, ends) : ends.some((x) => e.name.endsWith(x)) ? [`${dir}/${e.name}`] : []));

describe("the page (APP)", () => {
  it("APP-1: design/reconstructions.md's At a glance lists every reconstruction, in order, as the page knows them; About and the README link there (U14)", () => {
    const doc = readFileSync(new URL("design/reconstructions.md", ROOT), "utf8");
    const ids = [...doc.matchAll(/^\*\*(R\d+)\. /gm)].map((m) => m[1]);
    assert.deepEqual(RECONSTRUCTIONS, ids);
    assert.deepEqual([...doc.matchAll(/^- \*\*(R\d+)\.\*\* /gm)].map((m) => m[1]), ids);
    assert.match(doc, /^## At a glance$/m, "the heading About links to");
    assert.equal(RECONSTRUCTIONS_URL, `${SOURCE_URL}/blob/main/design/reconstructions.md#at-a-glance`);
    assert.match(readFileSync(new URL("README.md", ROOT), "utf8"), /\(design\/reconstructions\.md#at-a-glance\)/);
  });

  it("APP-2: nothing the page loads comes from another site (P10); the system pack is the repository's own copy, with its NOTICE (U19)", () => {
    assert.match(PACK_URL, /^\.\/packs\/howard\.disk$/);
    const pack = readFileSync(new URL(PACK_URL, ROOT));
    assert.equal(pack.length, 102336 * 4);
    assert.match(readFileSync(new URL("packs/NOTICE", ROOT), "utf8"), /1b9a60b8efe47a29d772880e159d6c988d6e118070a397ea78fce19d8aa5c56c/);
    const files = [...walk("js", [".js"]), ...walk("css", [".css"]), "index.html"];
    for (const f of files) {
      const src = readFileSync(new URL(f, ROOT), "utf8");
      for (const m of src.matchAll(/(?:\bsrc=|\bhref=|url\(|\bimport\s*\(?|\bfrom\s+|fetch\()\s*["'`]?(https?:)?\/\/[^"'`)\s]+/g)) assert.fail(`${f} loads ${m[0]}`);
    }
  });

  it("APP-3: the outside addresses are the source repository's and the references', in aboutData.js", () => {
    const files = [...walk("js", [".js"]), "index.html"];
    const urls = new Set();
    for (const f of files) {
      if (f.startsWith("js/accept/") || f.startsWith("js/sim/") || f === "js/app/aboutData.js") continue;
      // addresses in strings and attributes, not in comments
      for (const m of readFileSync(new URL(f, ROOT), "utf8").matchAll(/["'`](https?:\/\/[^"'`\s]+)["'`]/g)) urls.add(m[1]);
    }
    assert.deepEqual([...urls].filter((u) => u !== SOURCE_URL && !u.startsWith("http://www.w3.org/")), []);
    for (const [, items] of REFERENCES) for (const [, href] of items) assert.match(href, /^https?:\/\/[^\s]+$/);
  });
});

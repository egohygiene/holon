import assert from "node:assert/strict";
import test from "node:test";

import { negotiate } from "../../tools/publication/negotiate.mjs";

test("missing Accept, wildcards and equal weights prefer HTML", () => {
  for (const value of [
    undefined,
    null,
    "*/*",
    "text/*",
    "text/markdown, text/html",
    "text/markdown, */*",
    "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "text/markdown;q=0.4, text/html;q=0.4, */*;q=1",
    "text/markdown;q=0, text/*",
  ]) {
    assert.equal(negotiate(value).type, "text/html", value);
  }
});

test("select Markdown only when explicitly preferred and available", () => {
  for (const value of [
    "text/markdown",
    "TEXT/MARKDOWN;CHARSET=\"UTF-8\";Q=1.000, text/html;q=0.1",
    "text/markdown;q=0.01, text/*;q=0, */*",
    "text/html;q=0, text/markdown;q=0.1, */*",
    "text/html, text/html;charset=utf-8;q=0, text/markdown",
  ]) {
    assert.equal(negotiate(value).type, "text/markdown", value);
    assert.equal(negotiate(value).status, 200);
  }
  assert.equal(negotiate("text/markdown", "", false).status, 406);
  assert.equal(negotiate("text/markdown, */*;q=0.1", "", false).type, "text/html");
});

test("never serve a rejected format or infer consent to Markdown from a wildcard", () => {
  for (const value of [
    "",
    "application/json",
    "*/*;q=0",
    "text/html;q=0, */*;q=1",
    "text/markdown;q=0, text/html;q=0, text/*",
    "text/*;q=0, */*",
    "text/markdown; charset=iso-8859-1",
    "text/markdown;q=1.001, text/html;q=0.0001",
    "text/markdown;q=0;q=1",
    'application/json;profile="v1, text/markdown, v2"',
  ]) {
    const result = negotiate(value);
    assert.equal(result.status, 406, value);
    assert.equal(result.type, null, value);
    assert.equal(result.vary, "Accept");
  }
  assert.equal(negotiate("text/markdown;q=NaN, text/html").type, "text/html");
});

test("preserve existing Vary fields without duplicating Accept, including on 406", () => {
  assert.equal(negotiate(null, null).vary, "Accept");
  assert.equal(negotiate("text/html", "Origin").vary, "Origin, Accept");
  assert.equal(negotiate("text/markdown", "aCcEpT, Origin, accept").vary, "aCcEpT, Origin");
  assert.equal(negotiate("application/json", "Origin, *").vary, "*");
  assert.equal(negotiate("text/html", "Origin\r\nX-Other: bad").vary, "*");
});

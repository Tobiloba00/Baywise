import { test } from "node:test";
import assert from "node:assert/strict";
import { fillMessage, isIos, messageDefaults, smsHref } from "../src/lib/messages.ts";
import { tidyPhone } from "../src/lib/phone.ts";

test("fills shop, first name, car and link", () => {
  const out = fillMessage(messageDefaults.estimate, { firstName: "Ana", shop: "Demo Auto", shopPhone: "(512) 555-0100", car: "2016 Mercedes-Benz GLE", link: "https://x.test/a/abc" });
  assert.match(out, /^Hi Ana, it's Demo Auto\. The estimate for your 2016 Mercedes-Benz GLE is ready\./);
  assert.match(out, /https:\/\/x\.test\/a\/abc/);
  assert.match(out, /\(512\) 555-0100/);
});

test("a blank with no value stays visible", () => {
  assert.equal(fillMessage("Hi {first name}, see {link}", { firstName: "Ana" }), "Hi Ana, see {link}");
});

test("iPhone links use &body=, others ?body=", () => {
  assert.equal(smsHref("(512) 555-0100", "Hi", true), "sms:5125550100&body=Hi");
  assert.equal(smsHref("(512) 555-0100", "Hi", false), "sms:5125550100?body=Hi");
});

test("the body survives line breaks, ampersands, question marks and links", () => {
  const body = "Brakes & rotors?\nSee https://x.test/a/t?x=1&y=2 #1";
  const href = smsHref("+1 512 555 0100", body, false);
  assert.equal(href.split("?body=")[0], "sms:+15125550100");
  assert.equal(decodeURIComponent(href.split("?body=")[1]), body);
  assert.doesNotMatch(href.split("?body=")[1], /[&?#\n ]/);
});

test("recognises iPhones and iPads that report as a Mac", () => {
  assert.equal(isIos("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)"), true);
  assert.equal(isIos("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5), true);
  assert.equal(isIos("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0), false);
  assert.equal(isIos("Mozilla/5.0 (Linux; Android 15)"), false);
});

test("phones show as (512) 555-0100", () => {
  assert.equal(tidyPhone("512-555-0100"), "(512) 555-0100");
  assert.equal(tidyPhone("+1 512 555 0100"), "(512) 555-0100");
  assert.equal(tidyPhone("5125550100 ext 4"), "5125550100 ext 4");
});

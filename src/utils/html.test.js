import { describe, expect, it } from "vitest";
import { decode_html_entities, NOISE_SELECTORS, sanitize, sanitize_to_fragment } from "./html.js";

describe("sanitize & sanitize_to_fragment", () => {
  it("strips dangerous script tags and event handlers while keeping safe markup", () => {
    const clean = sanitize(`<p onclick="alert(1)">Hello <b>World</b></p><script>evil()</script>`);
    expect(clean).toContain("<p>Hello <b>World</b></p>");
    expect(clean).not.toContain("script");
    expect(clean).not.toContain("onclick");

    const fragment = sanitize_to_fragment(`<span>Safe</span><img src=x onerror=alert(1)>`);
    expect(fragment).toBeInstanceOf(DocumentFragment);
    expect(fragment.textContent).toBe("Safe");
    expect(fragment.querySelector("img")?.getAttribute("onerror")).toBeNull();
  });
});

describe("decode_html_entities", () => {
  it("decodes common named, numeric, and typographic entities", () => {
    expect(decode_html_entities("Tom &amp; Jerry &lt;3 &gt; &quot;hi&quot; &apos;bye&apos;")).toBe("Tom & Jerry <3 > \"hi\" 'bye'");
    expect(decode_html_entities("&#65;&#x42;&#39;")).toBe("AB'");
    expect(decode_html_entities("a&nbsp;b &mdash; c &hellip; d &ndash; e")).toBe("a b - c … d – e");
    expect(decode_html_entities("plain text")).toBe("plain text");
    expect(decode_html_entities("")).toBe("");
    expect(decode_html_entities(null)).toBe("");
  });
});

describe("NOISE_SELECTORS", () => {
  it("exposes NOISE_SELECTORS", () => {
    expect(NOISE_SELECTORS).toContain("script");
  });
});

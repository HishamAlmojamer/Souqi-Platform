import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { escapeHtml } from "./services/email.js";
import { buildObjectKey } from "./services/storage.js";

const organizationId = "11111111-1111-4111-8111-111111111111";

describe("object storage keys", () => {
  it("scopes keys to the organization and purpose", () => {
    const key = buildObjectKey({
      organizationId,
      purpose: "rfq-attachments",
      fileName: "blueprint final.pdf",
      mimeType: "application/pdf",
      sizeBytes: 1024,
    });

    assert.match(key, new RegExp(`^${organizationId}/rfq-attachments/[0-9a-f-]{36}-blueprint-final\\.pdf$`));
  });

  it("strips path traversal and unsafe characters from file names", () => {
    const key = buildObjectKey({
      organizationId,
      purpose: "evidence",
      fileName: "../../etc/passwd<script>.pdf",
      mimeType: "application/pdf",
      sizeBytes: 1024,
    });

    const fileName = key.split("/").at(-1) ?? "";
    assert.ok(!fileName.includes(".."));
    assert.ok(!fileName.includes("/"));
    assert.ok(!fileName.includes("<"));
    assert.ok(fileName.endsWith(".pdf"));
  });

  it("generates unique object keys", () => {
    const input = {
      organizationId,
      purpose: "product-media" as const,
      fileName: "photo.png",
      mimeType: "image/png",
      sizeBytes: 512,
    };
    assert.notEqual(buildObjectKey(input), buildObjectKey(input));
  });
});

describe("email templates", () => {
  it("escapes HTML in user-provided content", () => {
    assert.equal(
      escapeHtml('<img src=x onerror="alert(1)">&'),
      "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;&amp;",
    );
  });
});

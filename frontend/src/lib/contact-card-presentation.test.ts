import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";

import { getContactCardPresentation } from "@/lib/contact-card-presentation";

function ContactCardPreview(contact: Parameters<typeof getContactCardPresentation>[0] & { name: string }) {
  const presentation = getContactCardPresentation(contact);
  return createElement(
    "article",
    { "aria-label": presentation.isOrganization ? "Organization contact" : "Person contact" },
    createElement("span", null, contact.name || ""),
    presentation.isOrganization && createElement("span", null, "Organization"),
    createElement("span", null, presentation.sourceLabel),
    presentation.mayEnrich && createElement("button", null, "Enrich")
  );
}

describe("contact card presentation", () => {
  it("renders a sourced organization label without an Enrich action", () => {
    const html = renderToStaticMarkup(createElement(ContactCardPreview, {
      name: "Picchi Boka Restaurant Group",
      entity_type: "organization",
      contact_name_quality: "organization",
    }));
    assert.match(html, /Organization contact/);
    assert.match(html, /Picchi Boka Restaurant Group/);
    assert.match(html, /Organization source:/);
    assert.doesNotMatch(html, /Enrich/);
  });

  it("retains the Enrich action and person source for a named human", () => {
    const html = renderToStaticMarkup(createElement(ContactCardPreview, {
      name: "Maya Chen",
      contact_name_quality: "person",
    }));
    assert.match(html, /Person contact/);
    assert.match(html, /Person source:/);
    assert.match(html, />Enrich</);
    assert.doesNotMatch(html, />Organization</);
  });
});

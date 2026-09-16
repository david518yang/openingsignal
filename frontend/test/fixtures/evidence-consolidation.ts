import type { Restaurant } from "../../src/lib/api";

export const consolidationFixture = {
  id: "evidence-preview", restaurant_name: "Sample Cafe", city: "Los Angeles",
  instagram_handle: "samplecafe", photos: [],
  evidence: {
    website: [{url: "https://www.samplecafe.example/?utm_source=news"}],
    instagram: {record: {url: "https://instagram.com/samplecafe", note: "Fall opening announced."}},
    web_presence: [
      {recon: {best_website_url: "https://samplecafe.example", social_urls_found: ["https://instagram.com/samplecafe"]}},
      {website_url: "https://samplecafe.example/locations/la", technologies: [{provider: "toast", service_categories: ["pos"]}]},
    ],
    web_research: [
      {summary: "A cafe is preparing to open.", website: "https://samplecafe.example"},
      {raw_data: JSON.stringify({summary: "The patio is under construction.", website: "https://samplecafe.example/locations/la"})},
    ],
    instagram_community_feed: [{source_handle: "cityfood", post_url: "https://instagram.com/reel/AbC/", caption: "Opening this fall."}],
    instagram_analysis: {normalized: {cards: [
      {kind: "ig_community", source: {handle: "cityfood"}, post_url: "https://instagram.com/p/AbC/?igsh=abc", summary: "Operator confirmed."},
      {kind: "ig_community", source: {handle: "cityfood"}, post_url: "https://instagram.com/p/Second/", caption: "Hiring now."},
    ]}},
    ca_sos: {entity_name: "Sample Cafe LLC", initial_filing_date: "2026-08-01", status: "active"},
  },
} as unknown as Restaurant;


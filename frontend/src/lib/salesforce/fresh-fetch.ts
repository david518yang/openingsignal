// Connection state, OAuth state and export receipts must never use a cached read.
// Keep this explicit at the database transport, including inside shared route code.
export const freshSalesforceFetch: typeof fetch = (input, init) =>
  fetch(input, { ...init, cache: "no-store" });

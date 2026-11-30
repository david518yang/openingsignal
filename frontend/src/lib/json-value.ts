/** A value that survives `JSON.stringify` unchanged: request and response bodies. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

/** A JSON object body. */
export type JsonObject = { readonly [key: string]: JsonValue };

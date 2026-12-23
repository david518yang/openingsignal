// Records every Supabase query as { client, table, op, payload, filters } and
// answers it with respond(query). `client` names which client ran it, so tests
// can prove a billing write went through the service role.
export function fakeSupabase(client, log, respond = () => undefined, user = { id: 'user-1', email: 'u@example.com' }) {
  return {
    auth: { getUser: async (token) => ({ data: { user: token === 'valid' ? user : null }, error: null }) },
    rpc: async (name, args) => {
      const query = { client, table: name, op: 'rpc', payload: args, filters: {} };
      log.push(query);

      return respond(query) ?? { data: null, error: null };
    },
    from(table) {
      const query = { client, table, op: 'select', payload: null, filters: {} };

      const run = () => { log.push(query);

 return respond(query) ?? { data: null, error: null }; };

      const builder = {
        select: (columns) => { query.columns = columns;

 return builder; },
        update: (payload) => { query.op = 'update'; query.payload = payload;

 return builder; },
        insert: (payload) => { query.op = 'insert'; query.payload = payload;

 return builder; },
        upsert: (payload) => { query.op = 'upsert'; query.payload = payload;

 return builder; },
        eq: (key, value) => { query.filters[key] = value;

 return builder; },
        neq: (key, value) => { query.filters[`not.${key}`] = value;

 return builder; },
        is: (key, value) => { query.filters[key] = value;

 return builder; },
        in: (key, value) => { query.filters[key] = value;

 return builder; },
        limit: () => builder,
        single: async () => run(),
        maybeSingle: async () => run(),
        then: (resolve, reject) => Promise.resolve(run()).then(resolve, reject),
      };

      return builder;
    },
  };
}

export const writes = (log) => log.filter((q) => q.op !== 'select' && q.op !== 'rpc');

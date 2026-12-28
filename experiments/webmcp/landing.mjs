// A fixed public lookup for a disposable origin. No client-provided callback,
// query text, network address, application state or DOM enters the lookup.
const variants = Object.freeze({
  generic: "site-react-vite",
  launchkit: "landing-launchkit",
});

function choiceSchema(id, key, choices) {
  return Object.freeze({
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: "https://holon.test/contracts/" + id + "/v1",
    type: "object",
    additionalProperties: false,
    required: Object.freeze([key]),
    properties: Object.freeze({
      [key]: Object.freeze({ type: "string", enum: Object.freeze(choices) }),
    }),
  });
}

export const capability = Object.freeze({
  id: "https://holon.test/tools/landing/v1",
  version: "1.0.0",
  origin: "https://holon.test",
  protocol: "16861c67947e1c675eed65e05950ae80bacb11fe",
  name: "holon_demo_landing_v1",
  description: "Look up the public landing capability for one example site variant. No site changes.",
  classification: "read-only",
  inputSchema: choiceSchema("variant", "variant", Object.keys(variants)),
  outputSchema: choiceSchema("landing", "landing", Object.values(variants)),
  inputSha256: "7f1f275208929888f0919c50bcca0467212f653d0b1aad3ced5b2b4f6bf9e66d",
  outputSha256: "d2e5e299a7f7ca73d808104db421b9adbafb45627b2d3e1b6787322aaa9706be",
  maxLeaseMs: 60000,
  deadlineMs: 1500,
});

// Validator for exactly the two closed, one-enum schemas above. Reject getters,
// symbols, inherited input, implicit coercion and hidden extra properties.
function choice(schema, data) {
  const [key] = schema.required;
  if (!data || typeof data !== "object" || Object.getPrototypeOf(data) !== Object.prototype ||
      Reflect.ownKeys(data).length !== 1) return;
  const field = Object.getOwnPropertyDescriptor(data, key);
  if (field?.enumerable && schema.properties[key].enum.includes(field.value)) return field.value;
}

export function lookup(input) {
  const variant = choice(capability.inputSchema, input);
  if (!variant) return null;
  const output = { landing: variants[variant] };
  return choice(capability.outputSchema, output) ? output : null;
}

import assert from "node:assert/strict";
import { test } from "node:test";
import { checkMetroCap, planMetroIds } from "@/lib/metro-limits";
import { metroZips } from "@/lib/metros";

const SIX_METROS = [
  "ma-boston",
  "il-cook-county",
  "wa-king-county",
  "az-phoenix",
  "co-denver-metro",
  "or-portland",
];

const zipOf = (id: string, index = 0) => metroZips(id)[index];
const firstZips = (ids: readonly string[]) => ids.map((id) => zipOf(id));

const check = (
  tier: "local" | "regional" | "national",
  requestedZips: readonly string[],
  held: { current?: readonly string[]; prior?: readonly string[]; capLifted?: boolean } = {}
) =>
  checkMetroCap({
    tier,
    currentZips: held.current ?? [],
    priorTotalZips: held.prior ?? [],
    requestedZips,
    capLifted: held.capLifted,
  });

test("Local rejects a second metro", () => {
  const result = check("local", firstZips(SIX_METROS.slice(0, 2)));

  assert.equal(result.allowed, false);
  assert.equal(result.code, "METRO_LIMIT_REACHED");
  assert.equal(result.metrosAfter.length, 2);
});

test("Local rejects a ZIP outside every metro", () => {
  const result = check("local", [zipOf("ma-boston"), "99999"]);

  assert.equal(result.allowed, false);
  assert.equal(result.code, "ZIP_OUTSIDE_METROS");
  assert.deepEqual(result.outsideZips, ["99999"]);
});

test("Local lifetime blocks a metro swap", () => {
  const boston = metroZips("ma-boston").slice(0, 5);

  const swap = check("local", [zipOf("il-cook-county")], { current: boston, prior: boston });

  assert.equal(swap.allowed, false);
  assert.equal(swap.code, "METRO_LIMIT_REACHED");
  assert.deepEqual(swap.metrosBefore, ["ma-boston"]);

  // A swap is blocked even after the user cleared their ZIPs: total_zips remembers.
  const afterClear = check("local", [zipOf("il-cook-county")], { current: [], prior: boston });

  assert.equal(afterClear.allowed, false);
});

test("Local may drop ZIPs and add back any ZIP of its metro", () => {
  const boston = metroZips("ma-boston");

  assert.equal(check("local", boston).allowed, true);
  assert.equal(check("local", boston.slice(0, 3), { current: boston, prior: boston }).allowed, true);
  assert.equal(check("local", boston.slice(2, 9), { current: boston.slice(0, 3), prior: boston.slice(0, 3) }).allowed, true);
});

test("a Local LA user may add an LA|Orange border ZIP", () => {
  const la = metroZips("ca-los-angeles-county").slice(0, 3);

  assert.equal(check("local", [...la, "90630"], { current: la, prior: la }).allowed, true);
});

test("Regional allows 5 metros and rejects a 6th", () => {
  const five = check("regional", firstZips(SIX_METROS.slice(0, 5)));

  assert.equal(five.allowed, true);
  assert.equal(five.metrosAfter.length, 5);

  const six = check("regional", firstZips(SIX_METROS));

  assert.equal(six.allowed, false);
  assert.equal(six.code, "METRO_LIMIT_REACHED");
});

test("Regional lifetime: a 6th metro is refused after dropping one", () => {
  const five = firstZips(SIX_METROS.slice(0, 5));
  const result = check("regional", [...five.slice(1), zipOf("or-portland")], { current: five, prior: five });

  assert.equal(result.allowed, false);
});

test("National is uncapped and accepts any ZIP", () => {
  const every = SIX_METROS.flatMap((id) => metroZips(id));
  const result = check("national", [...every, "99999"]);

  assert.equal(result.allowed, true);
  assert.equal(result.code, null);
  assert.equal(result.metroLimit, Infinity);
});

test("unlimited_zipcodes lifts the Local cap", () => {
  assert.equal(check("local", firstZips(SIX_METROS), { capLifted: true }).allowed, true);
});

test("an account over its cap chooses once, and only among the metros it held", () => {
  const boston = metroZips("ma-boston").slice(0, 4);
  const cook = metroZips("il-cook-county").slice(0, 2);
  const held = { current: [...boston, ...cook], prior: [...boston, ...cook, "99999"] };

  assert.deepEqual(planMetroIds(1, held.current, held.prior), ["ma-boston"]);

  const choice = check("local", cook.slice(0, 1), held);
  assert.equal(choice.allowed, true);
  assert.deepEqual([...choice.totalZips].sort(), [...cook].sort());

  assert.equal(check("local", boston, { current: cook, prior: choice.totalZips }).allowed, false);
  assert.equal(check("local", [zipOf("wa-king-county")], held).allowed, false);

  // ZIPs outside every metro are no choice: the old metros still count.
  const unknown = check("local", ["99999"], held);
  assert.deepEqual([...unknown.totalZips].sort(), [...held.prior].sort());
});

test("an account over its cap cannot move its plan by dropping some ZIPs", () => {
  const boston = metroZips("ma-boston").slice(0, 4);
  const cook = metroZips("il-cook-county").slice(0, 2);
  const held = { current: [...boston, ...cook], prior: [...boston, ...cook] };

  assert.equal(check("local", [...boston.slice(0, 3), ...cook], held).allowed, true);
  assert.equal(check("local", [boston[0], ...cook], held).allowed, false);
});

test("an account already over its cap can still remove ZIPs outside its plan metro", () => {
  const three = firstZips(SIX_METROS.slice(0, 3));
  const held = { current: three, prior: three };
  const [plan] = planMetroIds(1, three, three);
  const others = SIX_METROS.slice(0, 3).filter((id) => id !== plan);

  assert.equal(check("local", [zipOf(plan), zipOf(others[0])], held).allowed, true);
  // Two metros left and the plan metro gone: the account must pick one.
  assert.equal(check("local", firstZips(others), held).allowed, false);
  assert.equal(check("local", [zipOf(others[0])], held).allowed, true);
});

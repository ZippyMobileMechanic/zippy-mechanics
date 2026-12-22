// Unit tests for VIN cleaning and check-digit validation. Run: node scripts/vin-test.mjs
import { cleanVin, validateVin, checkDigitOk, vehicleMismatch } from "../src/lib/vin.ts";

let failures = 0;
function eq(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok ? "" : ` (got ${JSON.stringify(actual)}, want ${JSON.stringify(expected)})`}`);
}

eq("clean lowercase + spaces", cleanVin(" 1hgcm82633a004352 "), "1HGCM82633A004352");
eq("clean Code 39 asterisks", cleanVin("*1HGCM82633A004352*"), "1HGCM82633A004352");
eq("strip leading I import prefix", cleanVin("I5YJ3E1EA7KF317000"), "5YJ3E1EA7KF317000");
eq("strip dashes", cleanVin("1HG-CM826-33A-004352"), "1HGCM82633A004352");
eq("valid Honda check digit", checkDigitOk("1HGCM82633A004352"), true);
eq("valid X check digit", checkDigitOk("1M8GDM9AXKP042788"), true);
eq("wrong check digit detected", checkDigitOk("1HGCM82643A004352"), false);
const tesla = validateVin("5YJ3E1EA7KF317000");
eq("Tesla VIN format valid", tesla.valid, true);
console.log(`INFO 5YJ3E1EA7KF317000 check digit ok = ${tesla.checkDigitOk} (position 9 is 7; the North American formula gives 2)`);
const bad = validateVin("1HGCM82633A00435");
eq("16 chars invalid", bad.valid, false);
eq("contains O invalid", validateVin("1HGCM82633A00435O").valid, false);
const warn = validateVin("1HGCM82643A004352");
eq("bad check digit still valid format (warning only)", [warn.valid, warn.checkDigitOk], [true, false]);
eq("prefix I then validate", validateVin("I1HGCM82633A004352").vin, "1HGCM82633A004352");
eq("mismatch detected", vehicleMismatch({ year: 2016, make: "Toyota", model: "RAV4" }, { year: "2003", make: "Honda", model: "Accord" }, "1HGCM82633A004352") !== "", true);
eq("no mismatch CR-V vs CRV", vehicleMismatch({ year: 2019, make: "Honda", model: "CR-V" }, { year: "2019", make: "HONDA", model: "CRV" }, "X"), "");
console.log(failures ? `${failures} FAILED` : "ALL PASSED");
process.exit(failures ? 1 : 0);

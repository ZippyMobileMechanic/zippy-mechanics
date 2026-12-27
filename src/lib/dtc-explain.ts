/**
 * Plain-English explanations for OBD-II diagnostic trouble codes, used by the Zippy AI Scanner pages.
 *
 * No outside AI service is configured for this site, so explanations come from Zippy's built-in
 * code library (src/lib/dtc-codes.ts, generic SAE J2012 descriptions) plus the cause and severity
 * rules below. Codes that are not in the library get a rule-based explanation from the code family.
 */

import { dtcInfo, normalizeDtc } from "./dtc-codes";

export type Severity = "Low" | "Moderate" | "High" | "Critical";

export type DtcExplanation = {
  code: string;
  title: string;
  meaning: string;
  causes: string[];
  severity: Severity;
  severityNote: string;
  system: string;
  known: boolean;
};

export const EXPLANATION_SOURCE_LABEL =
  "Explanations come from Zippy's built-in diagnostic code library and plain-English rules. They are a guide, not a diagnosis. A Zippy mechanic can confirm the cause on site.";

type Rule = { match: RegExp; causes: string[]; severity: Severity };

const RULES: Rule[] = [
  { match: /misfire/i, severity: "High", causes: ["Worn spark plugs", "A failing ignition coil or coil boot", "A clogged or faulty fuel injector", "Low compression or a vacuum leak"] },
  { match: /catalyst|catalytic/i, severity: "Moderate", causes: ["A worn-out catalytic converter", "An exhaust leak before or near the oxygen sensors", "A lazy or failed oxygen sensor", "An engine problem (misfire, rich or lean running) that damaged the converter"] },
  { match: /too lean|biased.*lean/i, severity: "Moderate", causes: ["A vacuum or intake air leak", "A dirty or failing mass air flow sensor", "Low fuel pressure (weak fuel pump or clogged filter)", "A dirty or failing upstream oxygen sensor"] },
  { match: /too rich|biased.*rich/i, severity: "Moderate", causes: ["A leaking fuel injector", "High fuel pressure", "A dirty air filter or failing MAF sensor", "A failing upstream oxygen sensor or coolant temperature sensor"] },
  { match: /evaporative|evap|purge|fuel cap/i, severity: "Low", causes: ["A loose, worn or missing gas cap", "A cracked or disconnected EVAP hose", "A stuck purge or vent valve", "A failed EVAP pressure sensor"] },
  { match: /oxygen|o2 sensor|ho2s|air.?fuel ratio/i, severity: "Moderate", causes: ["A worn-out oxygen / air-fuel sensor", "Damaged sensor wiring or a loose connector", "A blown sensor heater fuse", "An exhaust leak"] },
  { match: /camshaft position|crankshaft position|timing/i, severity: "High", causes: ["A failing camshaft or crankshaft position sensor", "A stretched timing chain or jumped timing belt", "Low or dirty engine oil affecting variable valve timing", "A failing VVT solenoid or cam phaser"] },
  { match: /coolant|thermostat|cooling|overheat|over temperature/i, severity: "High", causes: ["A thermostat stuck open or closed", "Low coolant or a coolant leak", "A failing coolant temperature sensor", "A cooling fan that isn't running"] },
  { match: /oil pressure/i, severity: "Critical", causes: ["Low engine oil level", "A clogged oil filter or the wrong oil", "A failing oil pressure sensor", "A worn oil pump or engine bearings"] },
  { match: /system voltage|charging|generator|alternator/i, severity: "Moderate", causes: ["A weak or failing battery", "A failing alternator or voltage regulator", "A loose or worn serpentine belt", "Corroded battery terminals or bad grounds"] },
  { match: /transmission|gear|shift solenoid|torque converter|clutch/i, severity: "High", causes: ["Low, old or burnt transmission fluid", "A failing shift solenoid", "A failing speed sensor in the transmission", "Internal transmission wear"] },
  { match: /throttle|pedal position/i, severity: "High", causes: ["A dirty or failing electronic throttle body", "A failing accelerator pedal sensor", "Damaged wiring or connectors", "A throttle body that needs relearning"] },
  { match: /mass or volume air|maf/i, severity: "Moderate", causes: ["A dirty or failing mass air flow sensor", "A dirty engine air filter", "An air leak between the air filter and the engine", "A loose MAF connector"] },
  { match: /manifold absolute|map sensor|boost/i, severity: "Moderate", causes: ["A failing MAP / boost sensor", "A vacuum or boost hose leak", "A wiring or connector problem"] },
  { match: /injector/i, severity: "Moderate", causes: ["A failed fuel injector", "Damaged injector wiring or connector", "A problem in the injector driver circuit"] },
  { match: /ignition coil/i, severity: "High", causes: ["A failed ignition coil", "A loose or corroded coil connector", "Damaged coil wiring"] },
  { match: /egr|exhaust gas recirculation/i, severity: "Moderate", causes: ["Carbon buildup in the EGR passages", "A stuck or failed EGR valve", "A failed EGR position sensor or solenoid"] },
  { match: /idle/i, severity: "Low", causes: ["A dirty throttle body", "A vacuum leak", "A failing idle air control valve"] },
  { match: /fuel pump|fuel rail|fuel pressure/i, severity: "High", causes: ["A weak fuel pump", "A clogged fuel filter", "A failing fuel pressure regulator or sensor", "A fuel leak"] },
  { match: /knock/i, severity: "Moderate", causes: ["A failing knock sensor", "Low-octane or poor fuel", "Engine mechanical noise", "Knock sensor wiring"] },
  { match: /wheel speed|abs|brake/i, severity: "High", causes: ["A failed wheel speed sensor", "Damaged sensor wiring or a cracked tone ring", "A brake switch problem"] },
  { match: /communication|bus|lost comm/i, severity: "High", causes: ["A weak battery or poor grounds", "Damaged network wiring or connectors", "A failed control module"] },
  { match: /airbag|deployment|restraint/i, severity: "High", causes: ["A fault in the airbag / restraint system", "A loose connector under a seat", "A failed restraint control module"] },
  { match: /turbo|wastegate|supercharger/i, severity: "Moderate", causes: ["A boost leak in a hose or intercooler", "A failing wastegate or boost control solenoid", "A worn turbocharger"] },
  { match: /particulate|dpf/i, severity: "Moderate", causes: ["A clogged diesel particulate filter", "Failed DPF regeneration", "A faulty DPF pressure or temperature sensor"] },
  { match: /glow plug/i, severity: "Moderate", causes: ["Failed glow plugs", "A failed glow plug module or relay"] },
];

const SEVERITY_NOTE: Record<Severity, string> = {
  Low: "Usually not urgent. The car is generally safe to drive, but have it checked so it doesn't get worse or fail an emissions test.",
  Moderate: "Have it checked soon. The car may run poorly, use more fuel, or cause more damage if ignored.",
  High: "Get it checked promptly. Driving with this fault can damage the engine, transmission or other parts, and the car may stall or lose power.",
  Critical: "Stop driving if it is safe to do so and have it checked right away. Continuing to drive can cause serious engine damage.",
};

function familyExplanation(code: string): { meaning: string; causes: string[]; severity: Severity } {
  const sys = code[0];
  const maker = code[1] === "1" || code[1] === "3";
  const makerText = maker ? " This is a manufacturer-specific code, so the exact meaning depends on the vehicle maker." : "";
  if (sys === "P") {
    const sub = code[2];
    const area =
      "0123".includes(sub) ? "fuel, air, or ignition system" :
      sub === "4" ? "emissions control system (such as the catalytic converter, EGR or EVAP system)" :
      sub === "5" ? "idle control, vehicle speed or an auxiliary input" :
      sub === "6" ? "engine computer or one of its output circuits" :
      "789".includes(sub) ? "transmission or drivetrain" : "powertrain";
    return {
      meaning: "The engine computer reported a powertrain fault in the " + area + "." + makerText,
      causes: ["A failed sensor or actuator in that system", "Damaged wiring or a loose connector", "A mechanical problem in that system"],
      severity: "789".includes(sub) ? "High" : "Moderate",
    };
  }
  if (sys === "C") return { meaning: "The vehicle reported a chassis fault, often related to the anti-lock brakes, traction control or steering." + makerText, causes: ["A failed wheel speed or steering sensor", "Damaged wiring", "A fault in the ABS module"], severity: "High" };
  if (sys === "B") return { meaning: "The vehicle reported a body fault, such as airbags, climate control, lighting or other body electronics." + makerText, causes: ["A failed body sensor or switch", "A loose connector", "A body control module fault"], severity: "Moderate" };
  return { meaning: "A control module reported that it lost or has bad communication with another module on the vehicle's network." + makerText, causes: ["A weak battery or poor grounds", "Damaged network wiring", "A failed control module"], severity: "High" };
}

function plainMeaning(description: string, system: string): string {
  const d = description.replace(/"/g, "");
  const bank = d.match(/Bank (\d)/i)?.[1];
  const cyl = d.match(/Cylinder (\d+)/i)?.[1];
  const where = [cyl ? "cylinder " + cyl : "", bank ? "bank " + bank : ""].filter(Boolean).join(", ");
  const tail = where ? " (" + where + ")" : "";
  if (/misfire/i.test(d)) return "The engine is misfiring" + tail + ". One or more cylinders aren't burning fuel properly, which can cause shaking, power loss and a flashing check engine light.";
  if (/catalyst/i.test(d)) return "The catalytic converter" + tail + " isn't cleaning the exhaust as well as it should.";
  if (/too lean/i.test(d)) return "The engine is getting too much air or too little fuel" + tail + ", so the fuel mixture is lean.";
  if (/too rich/i.test(d)) return "The engine is getting too much fuel" + tail + ", so the fuel mixture is rich.";
  if (/fuel cap/i.test(d)) return "The car detected a fuel vapor leak, often because the gas cap is loose or off.";
  if (/evaporative|purge/i.test(d)) return "The system that traps fuel vapors from the gas tank (EVAP) has a leak or isn't working correctly: " + d + ".";
  if (/oxygen|o2|ho2s/i.test(d)) return "An oxygen sensor" + tail + " is sending a bad signal or its heater isn't working: " + d + ".";
  if (/thermostat/i.test(d)) return "The engine isn't reaching normal operating temperature, often because the thermostat is stuck open.";
  if (/coolant temperature/i.test(d)) return "The engine coolant temperature sensor reading is out of range: " + d + ".";
  if (/oil pressure/i.test(d)) return "The engine oil pressure is low or the oil pressure sensor reading is wrong: " + d + ".";
  if (/voltage|charging/i.test(d)) return "The battery or charging system voltage is outside the normal range: " + d + ".";
  if (/camshaft|crankshaft/i.test(d)) return "The engine computer sees a problem with the camshaft or crankshaft position signal, which it uses for timing: " + d + ".";
  if (/transmission|gear|shift|torque converter/i.test(d)) return "The transmission reported a problem: " + d + ".";
  if (/lost communication/i.test(d)) return "One of the car's computers stopped hearing from another: " + d + ".";
  return system + " code: " + d + ".";
}

export function explainDtc(raw: string): DtcExplanation | null {
  const code = normalizeDtc(raw);
  if (!code) return null;
  const info = dtcInfo(code);
  if (!info.known) {
    const f = familyExplanation(code);
    return { code, title: info.description, meaning: f.meaning, causes: f.causes, severity: f.severity, severityNote: SEVERITY_NOTE[f.severity], system: info.system, known: false };
  }
  const rule = RULES.find((r) => r.match.test(info.description));
  const parts = info.parts.filter((p) => !/^diagnose further/i.test(p));
  const causes = rule?.causes ?? (parts.length ? parts.map((p) => "A problem with the " + p.toLowerCase()) : familyExplanation(code).causes);
  let severity: Severity = rule?.severity ?? (code[0] === "C" ? "High" : "Moderate");
  if (/oil pressure too low/i.test(info.description)) severity = "Critical";
  return {
    code,
    title: info.description,
    meaning: plainMeaning(info.description, info.system),
    causes,
    severity,
    severityNote: SEVERITY_NOTE[severity],
    system: info.system,
    known: true,
  };
}

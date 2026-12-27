/**
 * Built-in OBD-II diagnostic trouble code (DTC) descriptions and likely parts.
 * Generic SAE descriptions for the common codes; anything not listed gets generic fallback text
 * based on the code family. Part suggestions are typical starting points, not a diagnosis.
 */

export type DtcInfo = {
  code: string;
  description: string;
  parts: string[];
  /** True when the description comes from the built-in table. */
  known: boolean;
  system: string;
};

const MISFIRE_PARTS = ["Spark plugs", "Ignition coil", "Spark plug wires", "Fuel injector"];
const O2_PARTS = ["Oxygen sensor", "O2 sensor connector / wiring"];
const O2_HEATER_PARTS = ["Oxygen sensor (heater circuit)", "O2 sensor fuse"];

// [description, likely parts]
type Entry = [string, string[]];

const TABLE: Record<string, Entry> = {
  // Fuel and air metering, sensors
  P0010: ["\"A\" Camshaft Position Actuator Circuit (Bank 1)", ["Camshaft position actuator solenoid (VVT solenoid)", "Engine oil (low/dirty oil)"]],
  P0011: ["\"A\" Camshaft Position - Timing Over-Advanced or System Performance (Bank 1)", ["Camshaft position actuator solenoid (VVT solenoid)", "Engine oil and filter", "Camshaft phaser"]],
  P0012: ["\"A\" Camshaft Position - Timing Over-Retarded (Bank 1)", ["Camshaft position actuator solenoid (VVT solenoid)", "Engine oil and filter"]],
  P0013: ["\"B\" Camshaft Position Actuator Circuit (Bank 1)", ["Exhaust camshaft actuator solenoid", "Engine oil"]],
  P0014: ["\"B\" Camshaft Position - Timing Over-Advanced (Bank 1)", ["Exhaust camshaft actuator solenoid", "Engine oil and filter", "Camshaft phaser"]],
  P0016: ["Crankshaft Position - Camshaft Position Correlation (Bank 1 Sensor A)", ["Timing chain / belt", "Crankshaft position sensor", "Camshaft position sensor", "VVT solenoid"]],
  P0017: ["Crankshaft Position - Camshaft Position Correlation (Bank 1 Sensor B)", ["Timing chain / belt", "Camshaft position sensor"]],
  P0020: ["\"A\" Camshaft Position Actuator Circuit (Bank 2)", ["Camshaft position actuator solenoid (Bank 2)"]],
  P0021: ["\"A\" Camshaft Position - Timing Over-Advanced (Bank 2)", ["Camshaft position actuator solenoid (Bank 2)", "Engine oil and filter"]],
  P0030: ["HO2S Heater Control Circuit (Bank 1 Sensor 1)", O2_HEATER_PARTS],
  P0031: ["HO2S Heater Control Circuit Low (Bank 1 Sensor 1)", O2_HEATER_PARTS],
  P0032: ["HO2S Heater Control Circuit High (Bank 1 Sensor 1)", O2_HEATER_PARTS],
  P0036: ["HO2S Heater Control Circuit (Bank 1 Sensor 2)", O2_HEATER_PARTS],
  P0037: ["HO2S Heater Control Circuit Low (Bank 1 Sensor 2)", O2_HEATER_PARTS],
  P0038: ["HO2S Heater Control Circuit High (Bank 1 Sensor 2)", O2_HEATER_PARTS],
  P0050: ["HO2S Heater Control Circuit (Bank 2 Sensor 1)", O2_HEATER_PARTS],
  P0053: ["HO2S Heater Resistance (Bank 1 Sensor 1)", O2_HEATER_PARTS],
  P0054: ["HO2S Heater Resistance (Bank 1 Sensor 2)", O2_HEATER_PARTS],
  P0056: ["HO2S Heater Control Circuit (Bank 2 Sensor 2)", O2_HEATER_PARTS],
  P0068: ["MAP/MAF - Throttle Position Correlation", ["Throttle body", "Mass air flow sensor", "Manifold absolute pressure sensor"]],
  P0087: ["Fuel Rail/System Pressure - Too Low", ["Fuel pump", "Fuel filter", "Fuel pressure regulator", "High-pressure fuel pump"]],
  P0088: ["Fuel Rail/System Pressure - Too High", ["Fuel pressure regulator", "Fuel pressure sensor"]],
  P0089: ["Fuel Pressure Regulator Performance", ["Fuel pressure regulator", "Fuel pump"]],
  P0090: ["Fuel Pressure Regulator Control Circuit", ["Fuel pressure regulator", "Fuel pressure regulator wiring"]],
  P0100: ["Mass or Volume Air Flow Circuit", ["Mass air flow sensor", "MAF sensor connector"]],
  P0101: ["Mass or Volume Air Flow Circuit Range/Performance", ["Mass air flow sensor", "Engine air filter", "Intake air tube / vacuum leak"]],
  P0102: ["Mass or Volume Air Flow Circuit Low Input", ["Mass air flow sensor", "MAF sensor connector"]],
  P0103: ["Mass or Volume Air Flow Circuit High Input", ["Mass air flow sensor"]],
  P0104: ["Mass or Volume Air Flow Circuit Intermittent", ["Mass air flow sensor", "MAF sensor connector"]],
  P0105: ["Manifold Absolute Pressure/Barometric Pressure Circuit", ["Manifold absolute pressure sensor"]],
  P0106: ["Manifold Absolute Pressure/Barometric Pressure Circuit Range/Performance", ["Manifold absolute pressure sensor", "Vacuum leak"]],
  P0107: ["Manifold Absolute Pressure/Barometric Pressure Circuit Low Input", ["Manifold absolute pressure sensor", "MAP sensor connector"]],
  P0108: ["Manifold Absolute Pressure/Barometric Pressure Circuit High Input", ["Manifold absolute pressure sensor"]],
  P0110: ["Intake Air Temperature Sensor Circuit", ["Intake air temperature sensor"]],
  P0111: ["Intake Air Temperature Sensor Circuit Range/Performance", ["Intake air temperature sensor"]],
  P0112: ["Intake Air Temperature Sensor Circuit Low Input", ["Intake air temperature sensor"]],
  P0113: ["Intake Air Temperature Sensor Circuit High Input", ["Intake air temperature sensor", "IAT sensor connector"]],
  P0115: ["Engine Coolant Temperature Circuit", ["Engine coolant temperature sensor"]],
  P0116: ["Engine Coolant Temperature Circuit Range/Performance", ["Engine coolant temperature sensor", "Thermostat"]],
  P0117: ["Engine Coolant Temperature Circuit Low Input", ["Engine coolant temperature sensor"]],
  P0118: ["Engine Coolant Temperature Circuit High Input", ["Engine coolant temperature sensor", "ECT sensor connector"]],
  P0119: ["Engine Coolant Temperature Circuit Intermittent", ["Engine coolant temperature sensor", "ECT sensor connector"]],
  P0120: ["Throttle/Pedal Position Sensor/Switch A Circuit", ["Throttle position sensor", "Throttle body"]],
  P0121: ["Throttle/Pedal Position Sensor/Switch A Circuit Range/Performance", ["Throttle position sensor", "Throttle body"]],
  P0122: ["Throttle/Pedal Position Sensor/Switch A Circuit Low Input", ["Throttle position sensor"]],
  P0123: ["Throttle/Pedal Position Sensor/Switch A Circuit High Input", ["Throttle position sensor"]],
  P0125: ["Insufficient Coolant Temperature for Closed Loop Fuel Control", ["Thermostat", "Engine coolant temperature sensor", "Engine coolant"]],
  P0128: ["Coolant Thermostat (Coolant Temperature Below Thermostat Regulating Temperature)", ["Thermostat", "Engine coolant", "Engine coolant temperature sensor"]],
  P0130: ["O2 Sensor Circuit (Bank 1 Sensor 1)", O2_PARTS],
  P0131: ["O2 Sensor Circuit Low Voltage (Bank 1 Sensor 1)", O2_PARTS],
  P0132: ["O2 Sensor Circuit High Voltage (Bank 1 Sensor 1)", O2_PARTS],
  P0133: ["O2 Sensor Circuit Slow Response (Bank 1 Sensor 1)", ["Upstream oxygen sensor (Bank 1 Sensor 1)", "Exhaust leak"]],
  P0134: ["O2 Sensor Circuit No Activity Detected (Bank 1 Sensor 1)", O2_PARTS],
  P0135: ["O2 Sensor Heater Circuit (Bank 1 Sensor 1)", O2_HEATER_PARTS],
  P0136: ["O2 Sensor Circuit (Bank 1 Sensor 2)", ["Downstream oxygen sensor (Bank 1 Sensor 2)"]],
  P0137: ["O2 Sensor Circuit Low Voltage (Bank 1 Sensor 2)", ["Downstream oxygen sensor (Bank 1 Sensor 2)"]],
  P0138: ["O2 Sensor Circuit High Voltage (Bank 1 Sensor 2)", ["Downstream oxygen sensor (Bank 1 Sensor 2)"]],
  P0139: ["O2 Sensor Circuit Slow Response (Bank 1 Sensor 2)", ["Downstream oxygen sensor (Bank 1 Sensor 2)"]],
  P0140: ["O2 Sensor Circuit No Activity Detected (Bank 1 Sensor 2)", ["Downstream oxygen sensor (Bank 1 Sensor 2)"]],
  P0141: ["O2 Sensor Heater Circuit (Bank 1 Sensor 2)", O2_HEATER_PARTS],
  P0150: ["O2 Sensor Circuit (Bank 2 Sensor 1)", ["Upstream oxygen sensor (Bank 2 Sensor 1)"]],
  P0151: ["O2 Sensor Circuit Low Voltage (Bank 2 Sensor 1)", ["Upstream oxygen sensor (Bank 2 Sensor 1)"]],
  P0152: ["O2 Sensor Circuit High Voltage (Bank 2 Sensor 1)", ["Upstream oxygen sensor (Bank 2 Sensor 1)"]],
  P0153: ["O2 Sensor Circuit Slow Response (Bank 2 Sensor 1)", ["Upstream oxygen sensor (Bank 2 Sensor 1)"]],
  P0154: ["O2 Sensor Circuit No Activity Detected (Bank 2 Sensor 1)", ["Upstream oxygen sensor (Bank 2 Sensor 1)"]],
  P0155: ["O2 Sensor Heater Circuit (Bank 2 Sensor 1)", O2_HEATER_PARTS],
  P0156: ["O2 Sensor Circuit (Bank 2 Sensor 2)", ["Downstream oxygen sensor (Bank 2 Sensor 2)"]],
  P0157: ["O2 Sensor Circuit Low Voltage (Bank 2 Sensor 2)", ["Downstream oxygen sensor (Bank 2 Sensor 2)"]],
  P0158: ["O2 Sensor Circuit High Voltage (Bank 2 Sensor 2)", ["Downstream oxygen sensor (Bank 2 Sensor 2)"]],
  P0161: ["O2 Sensor Heater Circuit (Bank 2 Sensor 2)", O2_HEATER_PARTS],
  P0170: ["Fuel Trim (Bank 1)", ["Mass air flow sensor", "Vacuum leak", "Fuel pressure regulator", "Oxygen sensor"]],
  P0171: ["System Too Lean (Bank 1)", ["Mass air flow sensor", "Vacuum leak repair (vacuum hose)", "Intake manifold gasket", "Fuel filter", "PCV valve"]],
  P0172: ["System Too Rich (Bank 1)", ["Mass air flow sensor", "Fuel injector", "Fuel pressure regulator", "Engine coolant temperature sensor"]],
  P0173: ["Fuel Trim (Bank 2)", ["Mass air flow sensor", "Vacuum leak", "Oxygen sensor"]],
  P0174: ["System Too Lean (Bank 2)", ["Mass air flow sensor", "Vacuum leak repair (vacuum hose)", "Intake manifold gasket", "Fuel filter", "PCV valve"]],
  P0175: ["System Too Rich (Bank 2)", ["Mass air flow sensor", "Fuel injector", "Fuel pressure regulator"]],
  P0180: ["Fuel Temperature Sensor A Circuit", ["Fuel temperature sensor"]],
  P0190: ["Fuel Rail Pressure Sensor Circuit", ["Fuel rail pressure sensor"]],
  P0191: ["Fuel Rail Pressure Sensor Circuit Range/Performance", ["Fuel rail pressure sensor", "Fuel pressure regulator"]],
  P0192: ["Fuel Rail Pressure Sensor Circuit Low Input", ["Fuel rail pressure sensor"]],
  P0193: ["Fuel Rail Pressure Sensor Circuit High Input", ["Fuel rail pressure sensor"]],
  // Injectors, boost, misfire, ignition
  P0200: ["Injector Circuit/Open", ["Fuel injector", "Fuel injector connector / wiring"]],
  P0201: ["Injector Circuit/Open - Cylinder 1", ["Fuel injector (cylinder 1)", "Fuel injector connector"]],
  P0202: ["Injector Circuit/Open - Cylinder 2", ["Fuel injector (cylinder 2)", "Fuel injector connector"]],
  P0203: ["Injector Circuit/Open - Cylinder 3", ["Fuel injector (cylinder 3)", "Fuel injector connector"]],
  P0204: ["Injector Circuit/Open - Cylinder 4", ["Fuel injector (cylinder 4)", "Fuel injector connector"]],
  P0205: ["Injector Circuit/Open - Cylinder 5", ["Fuel injector (cylinder 5)", "Fuel injector connector"]],
  P0206: ["Injector Circuit/Open - Cylinder 6", ["Fuel injector (cylinder 6)", "Fuel injector connector"]],
  P0207: ["Injector Circuit/Open - Cylinder 7", ["Fuel injector (cylinder 7)", "Fuel injector connector"]],
  P0208: ["Injector Circuit/Open - Cylinder 8", ["Fuel injector (cylinder 8)", "Fuel injector connector"]],
  P0217: ["Engine Coolant Over Temperature Condition", ["Thermostat", "Radiator", "Cooling fan", "Water pump", "Engine coolant"]],
  P0218: ["Transmission Fluid Over Temperature Condition", ["Transmission fluid", "Transmission cooler"]],
  P0219: ["Engine Overspeed Condition", []],
  P0220: ["Throttle/Pedal Position Sensor/Switch B Circuit", ["Throttle position sensor", "Accelerator pedal position sensor"]],
  P0222: ["Throttle/Pedal Position Sensor/Switch B Circuit Low Input", ["Throttle position sensor", "Accelerator pedal position sensor"]],
  P0223: ["Throttle/Pedal Position Sensor/Switch B Circuit High Input", ["Throttle position sensor", "Accelerator pedal position sensor"]],
  P0230: ["Fuel Pump Primary Circuit", ["Fuel pump relay", "Fuel pump", "Fuel pump fuse"]],
  P0234: ["Turbocharger/Supercharger Overboost Condition", ["Turbocharger wastegate actuator", "Boost control solenoid"]],
  P0299: ["Turbocharger/Supercharger Underboost", ["Boost leak (charge air hose)", "Turbocharger wastegate actuator", "Boost control solenoid"]],
  P0300: ["Random/Multiple Cylinder Misfire Detected", MISFIRE_PARTS],
  P0301: ["Cylinder 1 Misfire Detected", ["Spark plug (cylinder 1)", "Ignition coil (cylinder 1)", "Spark plug wire", "Fuel injector (cylinder 1)"]],
  P0302: ["Cylinder 2 Misfire Detected", ["Spark plug (cylinder 2)", "Ignition coil (cylinder 2)", "Spark plug wire", "Fuel injector (cylinder 2)"]],
  P0303: ["Cylinder 3 Misfire Detected", ["Spark plug (cylinder 3)", "Ignition coil (cylinder 3)", "Spark plug wire", "Fuel injector (cylinder 3)"]],
  P0304: ["Cylinder 4 Misfire Detected", ["Spark plug (cylinder 4)", "Ignition coil (cylinder 4)", "Spark plug wire", "Fuel injector (cylinder 4)"]],
  P0305: ["Cylinder 5 Misfire Detected", ["Spark plug (cylinder 5)", "Ignition coil (cylinder 5)", "Spark plug wire", "Fuel injector (cylinder 5)"]],
  P0306: ["Cylinder 6 Misfire Detected", ["Spark plug (cylinder 6)", "Ignition coil (cylinder 6)", "Spark plug wire", "Fuel injector (cylinder 6)"]],
  P0307: ["Cylinder 7 Misfire Detected", ["Spark plug (cylinder 7)", "Ignition coil (cylinder 7)", "Spark plug wire", "Fuel injector (cylinder 7)"]],
  P0308: ["Cylinder 8 Misfire Detected", ["Spark plug (cylinder 8)", "Ignition coil (cylinder 8)", "Spark plug wire", "Fuel injector (cylinder 8)"]],
  P0309: ["Cylinder 9 Misfire Detected", ["Spark plug (cylinder 9)", "Ignition coil (cylinder 9)", "Fuel injector (cylinder 9)"]],
  P0310: ["Cylinder 10 Misfire Detected", ["Spark plug (cylinder 10)", "Ignition coil (cylinder 10)", "Fuel injector (cylinder 10)"]],
  P0311: ["Cylinder 11 Misfire Detected", ["Spark plug (cylinder 11)", "Ignition coil (cylinder 11)", "Fuel injector (cylinder 11)"]],
  P0312: ["Cylinder 12 Misfire Detected", ["Spark plug (cylinder 12)", "Ignition coil (cylinder 12)", "Fuel injector (cylinder 12)"]],
  P0316: ["Misfire Detected on Startup (First 1000 Revolutions)", MISFIRE_PARTS],
  P0320: ["Ignition/Distributor Engine Speed Input Circuit", ["Crankshaft position sensor", "Ignition control module"]],
  P0325: ["Knock Sensor 1 Circuit (Bank 1)", ["Knock sensor", "Knock sensor connector"]],
  P0326: ["Knock Sensor 1 Circuit Range/Performance (Bank 1)", ["Knock sensor"]],
  P0327: ["Knock Sensor 1 Circuit Low Input (Bank 1)", ["Knock sensor"]],
  P0328: ["Knock Sensor 1 Circuit High Input (Bank 1)", ["Knock sensor"]],
  P0330: ["Knock Sensor 2 Circuit (Bank 2)", ["Knock sensor (Bank 2)"]],
  P0332: ["Knock Sensor 2 Circuit Low Input (Bank 2)", ["Knock sensor (Bank 2)"]],
  P0335: ["Crankshaft Position Sensor A Circuit", ["Crankshaft position sensor", "Crankshaft position sensor connector"]],
  P0336: ["Crankshaft Position Sensor A Circuit Range/Performance", ["Crankshaft position sensor", "Reluctor ring"]],
  P0339: ["Crankshaft Position Sensor A Circuit Intermittent", ["Crankshaft position sensor", "Crankshaft position sensor connector"]],
  P0340: ["Camshaft Position Sensor A Circuit (Bank 1)", ["Camshaft position sensor", "Camshaft position sensor connector"]],
  P0341: ["Camshaft Position Sensor A Circuit Range/Performance (Bank 1)", ["Camshaft position sensor", "Timing chain / belt"]],
  P0345: ["Camshaft Position Sensor A Circuit (Bank 2)", ["Camshaft position sensor (Bank 2)"]],
  P0350: ["Ignition Coil Primary/Secondary Circuit", ["Ignition coil", "Ignition coil connector"]],
  P0351: ["Ignition Coil A Primary/Secondary Circuit", ["Ignition coil A (cylinder 1)", "Ignition coil connector"]],
  P0352: ["Ignition Coil B Primary/Secondary Circuit", ["Ignition coil B (cylinder 2)", "Ignition coil connector"]],
  P0353: ["Ignition Coil C Primary/Secondary Circuit", ["Ignition coil C (cylinder 3)", "Ignition coil connector"]],
  P0354: ["Ignition Coil D Primary/Secondary Circuit", ["Ignition coil D (cylinder 4)", "Ignition coil connector"]],
  P0355: ["Ignition Coil E Primary/Secondary Circuit", ["Ignition coil E (cylinder 5)", "Ignition coil connector"]],
  P0356: ["Ignition Coil F Primary/Secondary Circuit", ["Ignition coil F (cylinder 6)", "Ignition coil connector"]],
  P0357: ["Ignition Coil G Primary/Secondary Circuit", ["Ignition coil G (cylinder 7)"]],
  P0358: ["Ignition Coil H Primary/Secondary Circuit", ["Ignition coil H (cylinder 8)"]],
  // Emissions
  P0400: ["Exhaust Gas Recirculation Flow", ["EGR valve", "EGR passages (cleaning)"]],
  P0401: ["Exhaust Gas Recirculation Flow Insufficient Detected", ["EGR valve", "EGR passages (cleaning)", "DPFE sensor"]],
  P0402: ["Exhaust Gas Recirculation Flow Excessive Detected", ["EGR valve"]],
  P0403: ["Exhaust Gas Recirculation Control Circuit", ["EGR valve", "EGR solenoid"]],
  P0404: ["Exhaust Gas Recirculation Control Circuit Range/Performance", ["EGR valve"]],
  P0405: ["Exhaust Gas Recirculation Sensor A Circuit Low", ["EGR position sensor", "EGR valve"]],
  P0410: ["Secondary Air Injection System", ["Secondary air injection pump", "Air switching valve"]],
  P0411: ["Secondary Air Injection System Incorrect Flow Detected", ["Secondary air injection pump", "Check valve"]],
  P0420: ["Catalyst System Efficiency Below Threshold (Bank 1)", ["Catalytic converter (Bank 1)", "Oxygen sensor", "Exhaust leak repair"]],
  P0421: ["Warm Up Catalyst Efficiency Below Threshold (Bank 1)", ["Catalytic converter (Bank 1)", "Oxygen sensor"]],
  P0430: ["Catalyst System Efficiency Below Threshold (Bank 2)", ["Catalytic converter (Bank 2)", "Oxygen sensor", "Exhaust leak repair"]],
  P0431: ["Warm Up Catalyst Efficiency Below Threshold (Bank 2)", ["Catalytic converter (Bank 2)", "Oxygen sensor"]],
  P0440: ["Evaporative Emission System", ["Gas cap", "EVAP purge valve", "EVAP vent valve"]],
  P0441: ["Evaporative Emission System Incorrect Purge Flow", ["EVAP purge valve / solenoid", "Purge hose"]],
  P0442: ["Evaporative Emission System Leak Detected (Small Leak)", ["Gas cap", "EVAP purge valve", "EVAP vent valve", "EVAP hose"]],
  P0443: ["Evaporative Emission System Purge Control Valve Circuit", ["EVAP purge valve / solenoid"]],
  P0446: ["Evaporative Emission System Vent Control Circuit", ["EVAP vent valve / solenoid"]],
  P0449: ["Evaporative Emission System Vent Valve/Solenoid Circuit", ["EVAP vent valve / solenoid"]],
  P0451: ["Evaporative Emission System Pressure Sensor Range/Performance", ["Fuel tank pressure sensor", "Gas cap"]],
  P0452: ["Evaporative Emission System Pressure Sensor Low Input", ["Fuel tank pressure sensor"]],
  P0453: ["Evaporative Emission System Pressure Sensor High Input", ["Fuel tank pressure sensor"]],
  P0455: ["Evaporative Emission System Leak Detected (Large Leak)", ["Gas cap", "EVAP vent valve", "EVAP hose", "Charcoal canister"]],
  P0456: ["Evaporative Emission System Leak Detected (Very Small Leak)", ["Gas cap", "EVAP hose", "EVAP purge valve"]],
  P0457: ["Evaporative Emission System Leak Detected (Fuel Cap Loose/Off)", ["Gas cap"]],
  P0460: ["Fuel Level Sensor Circuit", ["Fuel level sensor (fuel pump module)"]],
  P0462: ["Fuel Level Sensor Circuit Low Input", ["Fuel level sensor (fuel pump module)"]],
  P0463: ["Fuel Level Sensor Circuit High Input", ["Fuel level sensor (fuel pump module)"]],
  P0480: ["Fan 1 Control Circuit", ["Cooling fan relay", "Cooling fan motor"]],
  P0481: ["Fan 2 Control Circuit", ["Cooling fan relay", "Cooling fan motor"]],
  // Speed, idle, electrical
  P0500: ["Vehicle Speed Sensor A", ["Vehicle speed sensor", "Wheel speed sensor"]],
  P0501: ["Vehicle Speed Sensor A Range/Performance", ["Vehicle speed sensor"]],
  P0505: ["Idle Air Control System", ["Idle air control valve", "Throttle body (cleaning)"]],
  P0506: ["Idle Air Control System RPM Lower Than Expected", ["Idle air control valve", "Throttle body (cleaning)"]],
  P0507: ["Idle Air Control System RPM Higher Than Expected", ["Idle air control valve", "Throttle body (cleaning)", "Vacuum leak"]],
  P0510: ["Closed Throttle Position Switch", ["Throttle position sensor", "Throttle body"]],
  P0520: ["Engine Oil Pressure Sensor/Switch Circuit", ["Oil pressure sensor / switch"]],
  P0521: ["Engine Oil Pressure Sensor/Switch Range/Performance", ["Oil pressure sensor / switch", "Engine oil and filter"]],
  P0522: ["Engine Oil Pressure Sensor/Switch Low Voltage", ["Oil pressure sensor / switch"]],
  P0523: ["Engine Oil Pressure Sensor/Switch High Voltage", ["Oil pressure sensor / switch"]],
  P0524: ["Engine Oil Pressure Too Low", ["Engine oil and filter", "Oil pressure sensor", "Oil pump"]],
  P0532: ["A/C Refrigerant Pressure Sensor Circuit Low Input", ["A/C pressure sensor", "A/C refrigerant recharge"]],
  P0560: ["System Voltage", ["Battery", "Alternator", "Battery terminals / cables"]],
  P0562: ["System Voltage Low", ["Battery", "Alternator", "Battery terminals / cables", "Serpentine belt"]],
  P0563: ["System Voltage High", ["Alternator (voltage regulator)"]],
  P0571: ["Brake Switch A Circuit", ["Brake light switch"]],
  P0600: ["Serial Communication Link", []],
  P0601: ["Internal Control Module Memory Check Sum Error", ["Engine control module (ECM/PCM)"]],
  P0602: ["Control Module Programming Error", ["Engine control module (ECM/PCM)"]],
  P0603: ["Internal Control Module Keep Alive Memory (KAM) Error", ["Battery", "Engine control module (ECM/PCM)"]],
  P0604: ["Internal Control Module Random Access Memory (RAM) Error", ["Engine control module (ECM/PCM)"]],
  P0605: ["Internal Control Module Read Only Memory (ROM) Error", ["Engine control module (ECM/PCM)"]],
  P0606: ["ECM/PCM Processor", ["Engine control module (ECM/PCM)"]],
  P0607: ["Control Module Performance", ["Engine control module (ECM/PCM)"]],
  P0620: ["Generator Control Circuit", ["Alternator", "Alternator connector"]],
  P0622: ["Generator Field F Control Circuit", ["Alternator"]],
  P0641: ["Sensor Reference Voltage A Circuit/Open", []],
  P0650: ["Malfunction Indicator Lamp (MIL) Control Circuit", ["Check engine light bulb", "Instrument cluster"]],
  // Transmission
  P0700: ["Transmission Control System (MIL Request)", ["Transmission diagnosis (scan transmission module codes)"]],
  P0705: ["Transmission Range Sensor Circuit (PRNDL Input)", ["Transmission range sensor (neutral safety switch)"]],
  P0710: ["Transmission Fluid Temperature Sensor Circuit", ["Transmission fluid temperature sensor"]],
  P0715: ["Input/Turbine Speed Sensor Circuit", ["Transmission input speed sensor"]],
  P0717: ["Input/Turbine Speed Sensor Circuit No Signal", ["Transmission input speed sensor"]],
  P0720: ["Output Speed Sensor Circuit", ["Transmission output speed sensor"]],
  P0722: ["Output Speed Sensor Circuit No Signal", ["Transmission output speed sensor"]],
  P0730: ["Incorrect Gear Ratio", ["Transmission fluid and filter", "Shift solenoid"]],
  P0740: ["Torque Converter Clutch Circuit/Open", ["Torque converter clutch solenoid", "Transmission fluid"]],
  P0741: ["Torque Converter Clutch Circuit Performance or Stuck Off", ["Torque converter clutch solenoid", "Transmission fluid"]],
  P0750: ["Shift Solenoid A", ["Shift solenoid A", "Transmission fluid and filter"]],
  P0753: ["Shift Solenoid A Electrical", ["Shift solenoid A"]],
  P0755: ["Shift Solenoid B", ["Shift solenoid B", "Transmission fluid and filter"]],
  P0758: ["Shift Solenoid B Electrical", ["Shift solenoid B"]],
  P0760: ["Shift Solenoid C", ["Shift solenoid C"]],
  P0770: ["Shift Solenoid E", ["Shift solenoid E"]],
  // P2xxx generic powertrain
  P2002: ["Diesel Particulate Filter Efficiency Below Threshold (Bank 1)", ["Diesel particulate filter", "DPF pressure sensor"]],
  P2004: ["Intake Manifold Runner Control Stuck Open (Bank 1)", ["Intake manifold runner control actuator"]],
  P2015: ["Intake Manifold Runner Position Sensor/Switch Circuit Range/Performance (Bank 1)", ["Intake manifold runner control actuator"]],
  P2096: ["Post Catalyst Fuel Trim System Too Lean (Bank 1)", ["Oxygen sensor", "Exhaust leak repair"]],
  P2097: ["Post Catalyst Fuel Trim System Too Rich (Bank 1)", ["Oxygen sensor"]],
  P2101: ["Throttle Actuator Control Motor Circuit Range/Performance", ["Electronic throttle body"]],
  P2111: ["Throttle Actuator Control System - Stuck Open", ["Electronic throttle body"]],
  P2112: ["Throttle Actuator Control System - Stuck Closed", ["Electronic throttle body"]],
  P2119: ["Throttle Actuator Control Throttle Body Range/Performance", ["Electronic throttle body"]],
  P2122: ["Throttle/Pedal Position Sensor/Switch D Circuit Low Input", ["Accelerator pedal position sensor"]],
  P2127: ["Throttle/Pedal Position Sensor/Switch E Circuit Low Input", ["Accelerator pedal position sensor"]],
  P2135: ["Throttle/Pedal Position Sensor/Switch A/B Voltage Correlation", ["Throttle position sensor", "Electronic throttle body"]],
  P2138: ["Throttle/Pedal Position Sensor/Switch D/E Voltage Correlation", ["Accelerator pedal position sensor"]],
  P2181: ["Cooling System Performance", ["Thermostat", "Engine coolant temperature sensor", "Engine coolant"]],
  P2187: ["System Too Lean at Idle (Bank 1)", ["Vacuum leak repair (vacuum hose)", "PCV valve", "Mass air flow sensor", "Intake manifold gasket"]],
  P2188: ["System Too Rich at Idle (Bank 1)", ["Fuel injector", "Mass air flow sensor"]],
  P2195: ["O2 Sensor Signal Stuck Lean (Bank 1 Sensor 1)", ["Upstream oxygen sensor (Bank 1 Sensor 1)", "Vacuum leak"]],
  P2196: ["O2 Sensor Signal Stuck Rich (Bank 1 Sensor 1)", ["Upstream oxygen sensor (Bank 1 Sensor 1)", "Fuel injector"]],
  P2270: ["O2 Sensor Signal Stuck Lean (Bank 1 Sensor 2)", ["Downstream oxygen sensor (Bank 1 Sensor 2)"]],
  P2271: ["O2 Sensor Signal Stuck Rich (Bank 1 Sensor 2)", ["Downstream oxygen sensor (Bank 1 Sensor 2)"]],
  P2279: ["Intake Air System Leak", ["Intake air tube", "Vacuum hose", "Intake manifold gasket"]],
  P2401: ["Evaporative Emission System Leak Detection Pump Control Circuit Low", ["EVAP leak detection pump"]],
  P2502: ["Charging System Voltage", ["Alternator", "Battery"]],
  P2503: ["Charging System Voltage Low", ["Alternator", "Battery", "Serpentine belt"]],
  P2610: ["ECM/PCM Internal Engine Off Timer Performance", ["Engine control module (ECM/PCM)"]],
  // Body, chassis, network (a few common ones)
  B0001: ["Driver Frontal Stage 1 Deployment Control", ["Diagnose further (airbag system)"]],
  B0028: ["Right Side Airbag Deployment Control", ["Diagnose further (airbag system)"]],
  C0035: ["Left Front Wheel Speed Sensor Circuit", ["Left front wheel speed sensor", "ABS sensor wiring"]],
  C0040: ["Right Front Wheel Speed Sensor Circuit", ["Right front wheel speed sensor", "ABS sensor wiring"]],
  C0045: ["Left Rear Wheel Speed Sensor Circuit", ["Left rear wheel speed sensor", "ABS sensor wiring"]],
  C0050: ["Right Rear Wheel Speed Sensor Circuit", ["Right rear wheel speed sensor", "ABS sensor wiring"]],
  U0073: ["Control Module Communication Bus A Off", ["Diagnose further (network / wiring)", "Battery and grounds"]],
  U0100: ["Lost Communication With ECM/PCM A", ["Diagnose further (network / wiring)", "Battery and grounds", "ECM/PCM connectors"]],
  U0101: ["Lost Communication With TCM", ["Diagnose further (network / wiring)", "Transmission control module connectors"]],
  U0121: ["Lost Communication With Anti-Lock Brake System (ABS) Control Module", ["Diagnose further (network / wiring)", "ABS module connectors"]],
  U0140: ["Lost Communication With Body Control Module", ["Diagnose further (network / wiring)", "Body control module connectors"]],
  U0155: ["Lost Communication With Instrument Panel Cluster (IPC) Control Module", ["Diagnose further (network / wiring)"]],
};

const SYSTEM: Record<string, string> = {
  P: "Powertrain",
  B: "Body",
  C: "Chassis",
  U: "Network",
};

/** Normalize user input: trim, uppercase, drop spaces/dashes. Returns "" if not a valid DTC. */
export function normalizeDtc(raw: string): string {
  const code = String(raw ?? "").toUpperCase().replace(/[\s-]/g, "");
  // First char P/B/C/U, second 0-3, last three hex digits (e.g. P0420, P1A0C, U0100, C0035, B0001).
  return /^[PCBU][0-3][0-9A-F]{3}$/.test(code) ? code : "";
}

function fallback(code: string): Entry {
  const sys = SYSTEM[code[0]] ?? "Unknown";
  const generic = code[1] === "0" || code[1] === "2";
  const maker = code[1] === "1" || code[1] === "3" ? "manufacturer-specific " : "";
  if (code[0] === "P") {
    const sub = code[2];
    const area =
      sub === "0" ? "fuel and air metering" :
      sub === "1" ? "fuel and air metering" :
      sub === "2" ? "fuel injector circuit" :
      sub === "3" ? "ignition system or misfire" :
      sub === "4" ? "auxiliary emissions control" :
      sub === "5" ? "vehicle speed, idle control or auxiliary inputs" :
      sub === "6" ? "computer or output circuit" :
      sub === "7" || sub === "8" || sub === "9" ? "transmission" : "powertrain";
    return [`${sys} code (${maker || (generic ? "generic " : "")}· ${area})`, ["Diagnose further"]];
  }
  return [`${sys} code (${maker || "generic "}${code[0] === "U" ? "communication" : "system"})`, ["Diagnose further"]];
}

export function dtcInfo(code: string): DtcInfo {
  const c = normalizeDtc(code) || String(code).toUpperCase();
  const hit = TABLE[c];
  const system = SYSTEM[c[0]] ?? "Unknown";
  if (hit) return { code: c, description: hit[0], parts: hit[1].length ? hit[1] : ["Diagnose further"], known: true, system };
  const [description, parts] = fallback(c);
  return { code: c, description, parts, known: false, system };
}

export function dtcTableSize(): number {
  return Object.keys(TABLE).length;
}

export function dtcP0Count(): number {
  return Object.keys(TABLE).filter((k) => k.startsWith("P0")).length;
}

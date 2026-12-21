/**
 * Zippy ASE-style skills test: 50 ORIGINAL multiple-choice questions.
 * Not affiliated with, endorsed by, or copied from the National Institute for
 * Automotive Service Excellence (ASE). Correct answers stay on the server.
 */
export type SkillsArea =
  | "Engine Repair"
  | "Automatic Transmission/Transaxle"
  | "Manual Drivetrain and Axles"
  | "Suspension and Steering"
  | "Brakes"
  | "Electrical/Electronic Systems"
  | "Heating and Air Conditioning"
  | "Engine Performance"
  | "Shop Safety";

export type SkillsQuestion = {
  id: string;
  area: SkillsArea;
  prompt: string;
  choices: string[];
  /** Index into choices of the correct answer. Never sent to the client. */
  answer: number;
};

export const SKILLS_QUESTIONS: SkillsQuestion[] = [
  // Engine Repair (A1)
  { id: "er1", area: "Engine Repair", prompt: "A compression test shows low readings on two neighboring cylinders. Adding a little oil to each cylinder does not raise either reading. What is the most likely cause?", choices: ["Worn piston rings", "A leaking head gasket between the two cylinders", "A weak fuel pump", "A slipping timing belt tensioner that is only loose"], answer: 1 },
  { id: "er2", area: "Engine Repair", prompt: "Which tool is normally used to measure crankshaft end play?", choices: ["Dial indicator or feeler gauge at the thrust bearing", "Torque wrench on the crank bolt", "Vacuum gauge on the intake", "Compression gauge in a spark plug hole"], answer: 0 },
  { id: "er3", area: "Engine Repair", prompt: "Coolant is found in the engine oil, and the oil looks milky on the dipstick. Exhaust bubbles are also seen in the radiator while the engine runs. What is the most likely cause?", choices: ["A clogged cabin air filter", "A failed head gasket or cracked head or block", "A stuck-open thermostat", "A loose serpentine belt"], answer: 1 },
  { id: "er4", area: "Engine Repair", prompt: "Why are torque-to-yield head bolts usually replaced rather than reused?", choices: ["They are painted and the paint wears off", "They are stretched past their elastic limit when tightened", "They are made of plastic", "They lose their threads when removed once"], answer: 1 },
  { id: "er5", area: "Engine Repair", prompt: "A timing chain has jumped one tooth. What symptom is most likely?", choices: ["The horn stops working", "The engine runs poorly or may not run because valve timing is off", "The brake pedal goes to the floor", "The tires wear on the outside edges"], answer: 1 },
  { id: "er6", area: "Engine Repair", prompt: "What is the main job of the oil pump pressure relief valve?", choices: ["To cool the oil", "To keep oil pressure from rising too high", "To filter dirt from the oil", "To add oil when the level is low"], answer: 1 },

  // Automatic Transmission (A2)
  { id: "at1", area: "Automatic Transmission/Transaxle", prompt: "An automatic transmission slips in every forward gear and the fluid is low and burnt smelling. What should be checked first?", choices: ["Tire pressure", "Fluid level and condition, and for leaks", "The radio fuse", "Wheel alignment"], answer: 1 },
  { id: "at2", area: "Automatic Transmission/Transaxle", prompt: "What does a torque converter do?", choices: ["It connects the engine to the transmission through fluid and multiplies torque at low speed", "It locks the wheels together during turns", "It charges the battery", "It cools the brake fluid"], answer: 0 },
  { id: "at3", area: "Automatic Transmission/Transaxle", prompt: "On many vehicles, the engine should start only in Park or Neutral. Which component usually controls this?", choices: ["The oxygen sensor", "The transmission range (neutral safety) switch", "The mass air flow sensor", "The fuel pressure regulator"], answer: 1 },
  { id: "at4", area: "Automatic Transmission/Transaxle", prompt: "Harsh or delayed shifts on an electronically controlled automatic transmission can be caused by which of these?", choices: ["A failed shift solenoid or low line pressure", "A burned-out headlight", "Worn wiper blades", "A dirty cabin filter"], answer: 0 },
  { id: "at5", area: "Automatic Transmission/Transaxle", prompt: "Why must the correct type of automatic transmission fluid be used?", choices: ["Fluid type only changes the color", "Friction and viscosity properties affect clutch holding and shift feel", "Any fluid works the same in every transmission", "Fluid type only matters in cold weather"], answer: 1 },
  { id: "at6", area: "Automatic Transmission/Transaxle", prompt: "A shudder at light throttle around 40 to 50 mph that goes away when accelerating harder is often related to what?", choices: ["Torque converter clutch apply", "A flat tire", "A loose gas cap", "A worn blower motor"], answer: 0 },

  // Manual Drivetrain and Axles (A3)
  { id: "md1", area: "Manual Drivetrain and Axles", prompt: "A manual transmission grinds when shifting into one gear. Which part is most likely worn?", choices: ["The synchronizer for that gear", "The radiator cap", "The alternator brushes", "The brake booster"], answer: 0 },
  { id: "md2", area: "Manual Drivetrain and Axles", prompt: "A clutch that slips under load, especially going uphill, is most often caused by what?", choices: ["A worn clutch disc or weak pressure plate", "Overinflated tires", "A bad thermostat", "Low windshield washer fluid"], answer: 0 },
  { id: "md3", area: "Manual Drivetrain and Axles", prompt: "A clicking noise from the front of a front-wheel-drive car while turning is commonly caused by what?", choices: ["A worn outer CV joint", "A loose muffler hanger only", "A dirty air filter", "A weak battery"], answer: 0 },
  { id: "md4", area: "Manual Drivetrain and Axles", prompt: "What is the purpose of the differential?", choices: ["To let the drive wheels turn at different speeds when cornering", "To keep the engine at idle", "To filter the fuel", "To cool the transmission fluid"], answer: 0 },
  { id: "md5", area: "Manual Drivetrain and Axles", prompt: "A vibration that increases with road speed and changes when accelerating or decelerating, with a driveshaft, is often caused by what?", choices: ["A worn U-joint or bad driveshaft angle", "A clogged heater core", "A faulty horn relay", "Low refrigerant"], answer: 0 },
  { id: "md6", area: "Manual Drivetrain and Axles", prompt: "A clutch pedal that feels very light or goes to the floor with little release may point to a problem in what system?", choices: ["Hydraulic clutch master or slave cylinder", "The cooling fan", "The fuel injectors", "The exhaust muffler"], answer: 0 },

  // Suspension and Steering (A4)
  { id: "ss1", area: "Suspension and Steering", prompt: "Which alignment angle, if out of specification, most often causes feathered tire wear?", choices: ["Toe", "Caster only on the rear", "Ride height paint marks", "Wheel bolt torque"], answer: 0 },
  { id: "ss2", area: "Suspension and Steering", prompt: "A car pulls to one side while driving on a level road. Which of these is a likely cause?", choices: ["Unequal tire pressure or an alignment problem", "A burned-out dome light", "A full fuel tank", "A new cabin filter"], answer: 0 },
  { id: "ss3", area: "Suspension and Steering", prompt: "Excessive play in the steering wheel before the wheels respond is most likely caused by what?", choices: ["Worn tie rod ends or steering linkage", "A dirty engine air filter", "Low coolant", "A weak horn"], answer: 0 },
  { id: "ss4", area: "Suspension and Steering", prompt: "What does a wheel bearing that is worn usually sound like?", choices: ["A growling or humming that changes with speed and while turning", "A single click when locking the doors", "A hiss from the glove box", "Silence at all times"], answer: 0 },
  { id: "ss5", area: "Suspension and Steering", prompt: "Why is a four-wheel alignment sometimes needed even if only the front was damaged?", choices: ["Rear alignment affects the thrust angle and front alignment settings", "Rear wheels never affect alignment", "Alignment only matters for looks", "It is only needed on trucks"], answer: 0 },
  { id: "ss6", area: "Suspension and Steering", prompt: "A vehicle sits lower on one corner and bounces more than normal. What is a likely cause?", choices: ["A weak or broken spring or a worn shock or strut", "A clogged fuel filter", "A bad spark plug wire", "A stuck blend door"], answer: 0 },

  // Brakes (A5)
  { id: "br1", area: "Brakes", prompt: "A brake pedal that slowly sinks to the floor while held at a stop, with no visible leak, most likely indicates what?", choices: ["Internal leakage past the master cylinder seals", "Worn wiper blades", "A loose battery cable", "A dirty cabin filter"], answer: 0 },
  { id: "br2", area: "Brakes", prompt: "Brake pulsation felt in the pedal during braking is most often caused by what?", choices: ["Rotor thickness variation or excessive rotor runout", "Low washer fluid", "A worn serpentine belt", "A weak radio antenna"], answer: 0 },
  { id: "br3", area: "Brakes", prompt: "Why should brake fluid be kept in a sealed container?", choices: ["It absorbs moisture from the air, which lowers its boiling point", "It evaporates completely overnight", "Light makes it turn into oil", "It becomes flammable in open air"], answer: 0 },
  { id: "br4", area: "Brakes", prompt: "One brake drags and that wheel gets very hot. Which is a likely cause?", choices: ["A sticking caliper piston or seized slide pins", "A bad oxygen sensor", "Low refrigerant", "A worn CV boot only"], answer: 0 },
  { id: "br5", area: "Brakes", prompt: "The ABS warning light stays on. What is the best first diagnostic step?", choices: ["Scan the ABS module for trouble codes", "Replace all four tires", "Add coolant", "Adjust the parking brake cable only"], answer: 0 },
  { id: "br6", area: "Brakes", prompt: "What is the purpose of a proportioning valve or electronic brake distribution?", choices: ["To limit rear brake pressure so the rear wheels do not lock up before the fronts", "To increase engine power", "To cool the brake fluid", "To keep the tires inflated"], answer: 0 },

  // Electrical (A6)
  { id: "el1", area: "Electrical/Electronic Systems", prompt: "A fully charged 12-volt battery at rest should read about what voltage?", choices: ["About 12.6 volts", "About 9.0 volts", "About 15.5 volts", "About 5.0 volts"], answer: 0 },
  { id: "el2", area: "Electrical/Electronic Systems", prompt: "With the engine running, charging voltage at the battery is usually in what range?", choices: ["About 13.5 to 14.8 volts", "About 8 to 10 volts", "About 18 to 20 volts", "About 2 to 4 volts"], answer: 0 },
  { id: "el3", area: "Electrical/Electronic Systems", prompt: "A starter clicks once but the engine does not crank. Battery voltage is good. What is a likely cause?", choices: ["A faulty starter solenoid or poor starter connections", "A clogged air filter", "Low tire pressure", "A dirty cabin filter"], answer: 0 },
  { id: "el4", area: "Electrical/Electronic Systems", prompt: "What is a parasitic draw test used to find?", choices: ["A circuit that keeps drawing current after the vehicle is shut off", "The amount of fuel in the tank", "Tire balance", "Coolant freezing point"], answer: 0 },
  { id: "el5", area: "Electrical/Electronic Systems", prompt: "High resistance in a ground connection can cause what?", choices: ["Dim lights, slow cranking, or intermittent electrical problems", "Higher fuel octane", "Better tire grip", "Colder air conditioning always"], answer: 0 },
  { id: "el6", area: "Electrical/Electronic Systems", prompt: "Before disconnecting a vehicle battery for electrical work, what is a good practice on many modern vehicles?", choices: ["Follow the service information, since modules may need a memory saver or relearn steps", "Disconnect the battery while the engine is running", "Short the battery terminals together", "Remove all fuses and throw them away"], answer: 0 },

  // HVAC (A7)
  { id: "hv1", area: "Heating and Air Conditioning", prompt: "Warm air from the vents when the heater is on, with the engine at normal temperature, can be caused by what?", choices: ["A clogged heater core or low coolant", "Overinflated tires", "A worn wheel bearing", "A bad brake light switch"], answer: 0 },
  { id: "hv2", area: "Heating and Air Conditioning", prompt: "An A/C system blows warm air and the compressor clutch does not engage. Which is a common cause?", choices: ["Low refrigerant causing the low-pressure switch to keep the compressor off", "A worn timing chain", "A loose lug nut", "A dirty fuel injector"], answer: 0 },
  { id: "hv3", area: "Heating and Air Conditioning", prompt: "Why must refrigerant be recovered with approved equipment instead of released?", choices: ["Refrigerants harm the environment and releasing them is illegal", "Refrigerant is harmless water vapor", "It improves fuel economy to release it", "It cleans the condenser"], answer: 0 },
  { id: "hv4", area: "Heating and Air Conditioning", prompt: "A musty smell from the vents when the blower starts is often caused by what?", choices: ["Moisture and microbial growth on the evaporator or a clogged evaporator drain", "A worn clutch disc", "Low engine oil", "A bad wheel alignment"], answer: 0 },
  { id: "hv5", area: "Heating and Air Conditioning", prompt: "Air blows only from the defrost vents no matter which mode is selected, on a vacuum-controlled system. What is a likely cause?", choices: ["A vacuum leak or failed mode door actuator, since defrost is often the default", "A bad fuel pump", "Low tire pressure", "A worn drive belt"], answer: 0 },

  // Engine Performance (A8)
  { id: "ep1", area: "Engine Performance", prompt: "A flashing check engine light while driving usually means what?", choices: ["A misfire that can damage the catalytic converter", "The oil was just changed", "The tires need rotation", "The washer fluid is low"], answer: 0 },
  { id: "ep2", area: "Engine Performance", prompt: "Code P0171 indicates a lean condition on bank 1. Which is a common cause?", choices: ["A vacuum leak or unmetered air entering the intake", "Overfilled windshield washer fluid", "A new cabin filter", "High tire pressure"], answer: 0 },
  { id: "ep3", area: "Engine Performance", prompt: "What does an upstream oxygen sensor mainly help the engine computer control?", choices: ["The air-fuel mixture", "The brake fluid level", "The tire pressure", "The power window speed"], answer: 0 },
  { id: "ep4", area: "Engine Performance", prompt: "An engine cranks but will not start, and there is no spark at the plugs. Which is a likely cause?", choices: ["A failed crankshaft position sensor", "A worn brake pad", "A leaking strut", "A dirty cabin filter"], answer: 0 },
  { id: "ep5", area: "Engine Performance", prompt: "What is the purpose of the EVAP system?", choices: ["To keep fuel vapors from escaping to the atmosphere and burn them in the engine", "To cool the engine oil", "To charge the battery", "To inflate the tires"], answer: 0 },

  // Shop Safety
  { id: "sf1", area: "Shop Safety", prompt: "Before working under a vehicle raised on a jack, what must be done?", choices: ["Support it with properly rated jack stands on solid points", "Leave it on the jack alone", "Have someone hold the bumper", "Put bricks under the tires only"], answer: 0 },
  { id: "sf2", area: "Shop Safety", prompt: "What should be worn when grinding metal or handling battery acid?", choices: ["Eye protection such as safety glasses or a face shield", "Sunglasses only", "No protection is needed", "Cotton gloves only"], answer: 0 },
  { id: "sf3", area: "Shop Safety", prompt: "On a hybrid or electric vehicle, what color are the high-voltage cables usually marked?", choices: ["Orange", "Green", "White", "Brown"], answer: 0 },
  { id: "sf4", area: "Shop Safety", prompt: "Working roadside, what is the safest way to position yourself when changing a tire?", choices: ["Keep the vehicle as far from traffic as possible, use hazards, and stay clear of traffic lanes", "Stand in the traffic lane to wave cars by", "Work without any lights at night", "Leave the vehicle in neutral without chocks"], answer: 0 },
];

export const SKILLS_QUESTION_BY_ID: Record<string, SkillsQuestion> = Object.fromEntries(
  SKILLS_QUESTIONS.map((q) => [q.id, q]),
);

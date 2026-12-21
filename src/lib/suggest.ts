// Words the app offers while someone types, so common entries take a few keys instead of a sentence.
// Plain lists, no AI: they are ranked by what was typed (starts with, then a word starts with, then contains).

/** Car makes sold in the US, each with the models a shop is likely to see. */
export const carModels: Record<string, string[]> = {
  Acura: ["ILX", "Integra", "MDX", "RDX", "RSX", "TL", "TLX", "TSX", "ZDX"],
  "Alfa Romeo": ["Giulia", "Stelvio", "4C", "Tonale"],
  "Aston Martin": ["DB11", "DBX", "Vantage"],
  Audi: ["A3", "A4", "A5", "A6", "A7", "A8", "Q3", "Q5", "Q7", "Q8", "TT", "e-tron", "S4", "RS5"],
  Bentley: ["Bentayga", "Continental GT", "Flying Spur"],
  BMW: ["228i", "230i", "320i", "328i", "330i", "335i", "340i", "428i", "430i", "528i", "530i", "535i", "540i", "740i", "X1", "X2", "X3", "X4", "X5", "X6", "X7", "Z4", "M3", "M4", "M5", "i3", "i4"],
  Buick: ["Enclave", "Encore", "Encore GX", "Envision", "LaCrosse", "Lucerne", "Regal", "Verano"],
  Cadillac: ["ATS", "CT4", "CT5", "CTS", "DTS", "Escalade", "SRX", "XT4", "XT5", "XT6", "XTS", "Lyriq"],
  Chevrolet: ["Blazer", "Bolt", "Camaro", "Colorado", "Corvette", "Cruze", "Equinox", "Express", "Impala", "Malibu", "Silverado 1500", "Silverado 2500HD", "Sonic", "Spark", "Suburban", "Tahoe", "Traverse", "Trax", "Trailblazer", "Trailblazer EV"],
  Chrysler: ["200", "300", "Pacifica", "Town & Country", "Voyager"],
  Dodge: ["Avenger", "Caliber", "Challenger", "Charger", "Dart", "Durango", "Grand Caravan", "Journey", "Ram 1500", "Viper"],
  Fiat: ["500", "500L", "500X"],
  Ford: ["Bronco", "Bronco Sport", "EcoSport", "Edge", "Escape", "Expedition", "Explorer", "F-150", "F-250", "F-350", "Fiesta", "Flex", "Focus", "Fusion", "Maverick", "Mustang", "Mustang Mach-E", "Ranger", "Taurus", "Transit", "Transit Connect"],
  Genesis: ["G70", "G80", "G90", "GV70", "GV80"],
  GMC: ["Acadia", "Canyon", "Savana", "Sierra 1500", "Sierra 2500HD", "Terrain", "Yukon", "Yukon XL"],
  Honda: ["Accord", "Civic", "Clarity", "CR-V", "CR-Z", "Element", "Fit", "HR-V", "Insight", "Odyssey", "Passport", "Pilot", "Ridgeline", "S2000"],
  Hyundai: ["Accent", "Elantra", "Genesis", "Ioniq", "Kona", "Palisade", "Santa Cruz", "Santa Fe", "Sonata", "Tucson", "Veloster", "Venue"],
  Infiniti: ["G35", "G37", "Q50", "Q60", "Q70", "QX50", "QX55", "QX60", "QX80"],
  Isuzu: ["D-Max", "NPR", "Trooper"],
  Jaguar: ["E-Pace", "F-Pace", "F-Type", "XE", "XF", "XJ"],
  Jeep: ["Cherokee", "Compass", "Gladiator", "Grand Cherokee", "Liberty", "Patriot", "Renegade", "Wagoneer", "Wrangler"],
  Kia: ["Carnival", "Forte", "K5", "Niro", "Optima", "Rio", "Seltos", "Sorento", "Soul", "Sportage", "Stinger", "Telluride"],
  "Land Rover": ["Defender", "Discovery", "Discovery Sport", "Range Rover", "Range Rover Evoque", "Range Rover Sport", "Range Rover Velar"],
  Lexus: ["CT 200h", "ES 350", "GS 350", "GX 460", "IS 250", "IS 350", "LS 460", "LX 570", "NX 300", "NX 350", "RC 350", "RX 350", "RX 450h", "UX 200"],
  Lincoln: ["Aviator", "Continental", "Corsair", "MKC", "MKS", "MKT", "MKX", "MKZ", "Nautilus", "Navigator"],
  Maserati: ["Ghibli", "Levante", "Quattroporte"],
  Mazda: ["CX-3", "CX-30", "CX-5", "CX-50", "CX-9", "Mazda2", "Mazda3", "Mazda5", "Mazda6", "MX-5 Miata"],
  "Mercedes-Benz": ["A-Class", "C-Class", "CLA", "E-Class", "G-Class", "GLA", "GLB", "GLC", "GLE", "GLS", "S-Class", "Sprinter", "SL"],
  Mercury: ["Grand Marquis", "Mariner", "Milan", "Mountaineer", "Sable"],
  Mini: ["Clubman", "Cooper", "Countryman", "Hardtop"],
  Mitsubishi: ["Eclipse Cross", "Lancer", "Mirage", "Outlander", "Outlander Sport"],
  Nissan: ["Altima", "Armada", "Frontier", "Juke", "Kicks", "Leaf", "Maxima", "Murano", "NV200", "Pathfinder", "Rogue", "Sentra", "Titan", "Versa", "370Z", "GT-R"],
  Pontiac: ["Grand Am", "Grand Prix", "G6", "Vibe"],
  Porsche: ["718 Cayman", "911", "Cayenne", "Macan", "Panamera", "Taycan"],
  Ram: ["1500", "2500", "3500", "ProMaster", "ProMaster City"],
  Rivian: ["R1S", "R1T"],
  "Rolls-Royce": ["Cullinan", "Ghost", "Phantom"],
  Saab: ["9-3", "9-5"],
  Saturn: ["Aura", "Ion", "Outlook", "Vue"],
  Scion: ["FR-S", "iA", "tC", "xB"],
  Subaru: ["Ascent", "BRZ", "Crosstrek", "Forester", "Impreza", "Legacy", "Outback", "WRX"],
  Suzuki: ["Grand Vitara", "SX4", "Swift"],
  Tesla: ["Model 3", "Model S", "Model X", "Model Y", "Cybertruck"],
  Toyota: ["4Runner", "86", "Avalon", "Camry", "C-HR", "Corolla", "Corolla Cross", "Crown", "GR86", "Highlander", "Land Cruiser", "Matrix", "Prius", "RAV4", "Sequoia", "Sienna", "Supra", "Tacoma", "Tundra", "Venza", "Yaris"],
  Volkswagen: ["Atlas", "Beetle", "Golf", "GTI", "ID.4", "Jetta", "Passat", "Taos", "Tiguan"],
  Volvo: ["S60", "S90", "V60", "XC40", "XC60", "XC70", "XC90"],
};

export const carMakes = Object.keys(carModels);

const allModels = Array.from(new Set(Object.values(carModels).flat())).sort();

/** Models for a make as typed, ignoring case. With no match, every model is offered. */
export function modelsFor(make: string) {
  const key = Object.keys(carModels).find((m) => m.toLowerCase() === make.trim().toLowerCase());
  return key ? carModels[key] : allModels;
}

export const carYears = Array.from({ length: new Date().getFullYear() + 2 - 1980 }, (_, i) => String(new Date().getFullYear() + 1 - i));

export const concerns = [
  "Oil change", "Check engine light is on", "Brakes grind or squeal", "Brake pedal feels soft", "Car pulls to one side",
  "Steering wheel shakes", "AC is not blowing cold", "Battery keeps dying", "Car will not start", "Noise when turning",
  "Tire is flat or low", "Tire rotation and balance", "Engine is overheating", "Transmission slips or shifts hard",
  "Rough idle or stalls", "Fluid leak under the car", "Suspension clunks or bounces", "Wipers not working", "Vehicle inspection",
  "Alignment", "Coolant flush", "Timing belt due", "Spark plugs due", "Exhaust is loud", "Wheel bearing hum",
];

export const jobTitles = [
  "Oil and filter change", "Front brake pads and rotors", "Rear brake pads and rotors", "Brake fluid flush", "Tire rotation and balance",
  "Four wheel alignment", "Replace battery", "Replace alternator", "Replace starter", "Diagnose check engine light", "AC recharge",
  "AC compressor replacement", "Coolant flush", "Radiator replacement", "Water pump", "Timing belt", "Serpentine belt", "Spark plugs",
  "Transmission fluid service", "Front struts", "Control arm", "Wheel bearing", "CV axle", "Oxygen sensor", "Catalytic converter",
  "Muffler repair", "State inspection", "Wiper blades", "Cabin air filter", "Engine air filter", "Headlight bulb", "Tire replacement",
];

export const laborLines = [
  "Diagnostic labor", "Oil change labor", "Brake service labor", "Tire mount and balance", "Alignment labor", "AC service labor",
  "Battery replacement labor", "Suspension labor", "Engine repair labor", "Transmission service labor", "Electrical diagnosis",
];

export const partLines = [
  "Oil filter", "Engine oil, 5 qt", "Brake pads, front", "Brake pads, rear", "Brake rotor", "Air filter", "Cabin air filter",
  "Spark plug", "Wiper blade", "Battery", "Serpentine belt", "Coolant, 1 gal", "Brake fluid", "Transmission fluid", "Tire",
  "Wheel bearing", "Alternator", "Starter", "Thermostat", "Headlight bulb", "Fuel filter", "Oxygen sensor", "Strut", "Control arm",
];

export const feeLines = ["Shop supplies", "Hazardous waste disposal", "Tire disposal", "Diagnostic fee", "Towing", "Environmental fee"];

export const partNames = partLines;
export const partLocations = ["Shelf A1", "Shelf A2", "Shelf B1", "Shelf B2", "Tire rack", "Fluids", "Back room", "Counter"];
export const visitReasons = concerns;

/** Rank by how well an option matches what was typed: prefix, then a word that starts with it, then anywhere. */
export function rank<T extends { label: string }>(options: T[], typed: string, limit = 8): T[] {
  const q = typed.trim().toLowerCase();
  if (!q) return options.slice(0, limit);
  const scored: [number, T][] = [];
  for (const o of options) {
    const label = o.label.toLowerCase();
    const at = label.indexOf(q);
    if (at < 0) continue;
    const score = at === 0 ? 0 : /[\s\-/(,]/.test(label[at - 1]) ? 1 : 2;
    scored.push([score, o]);
  }
  return scored.sort((a, b) => a[0] - b[0]).slice(0, limit).map(([, o]) => o);
}

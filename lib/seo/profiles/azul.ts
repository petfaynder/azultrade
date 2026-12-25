export interface AzulTopicTaxonomyEntry {
  key: string;
  label: string;
  siloSlug: string;
  catHint: string;
  noun: string;
  isFocus: boolean;
  re: RegExp;
  angles: string[];
}

export const azulProfile = {
  domain: "azulglobaltrade.com",
  brand: "Azul Global Trade",
  memorySchema: "azul_seo",
  adultVolume: false,
  language: "en",
  country: "US",
  locationCode: 2840, // Global English / US B2B default (editable in Admin Site Profile UI)
  sector:
    "Turkish B2B Agricultural Machinery, Industrial Equipment, Construction & Marble Machinery, and Bulk Food Commodities Export Consolidation",
  audience:
    "International agricultural machinery dealers, farm equipment distributors, industrial procurement directors, stone fabrication plants, and bulk food commodity importers sourcing CE & ISO 9001 certified Turkish exports via 40ft High Cube containers",
  tone:
    "Authoritative B2B export engineering and international trade procurement tone. Concrete specs (PTO HP, ST-52 / Boron steel, HS Codes, FOB Mersin/Izmir & CIF port delivery, 40ft High Cube SKD container loading). Zero B2C retail fluff, zero confidential partner factory names.",
  advantages: [
    "CE & ISO 9001:2015 Certified Turkish Manufacturing",
    "40ft High Cube SKD Multi-Machine Container Consolidation",
    "FOB Mersin / Izmir / Ambarli & CIF Global Port Delivery",
    "EUR.1, ATR, Certificate of Origin & Pre-Shipment Conformity (PVoC / SONCAP / SABER)",
    "OEM White-Label Branding & Guaranteed Export Spare Parts Supply",
  ],
  seeds: [
    "agricultural machinery exporter turkey",
    "vertical tmr feed mixer manufacturer turkey",
    "tractor disc harrow manufacturer fob",
    "rotary drum mower wholesale exporter",
    "pneumatic precision planter manufacturer",
    "cnc stone bridge saw machine exporter",
    "hydraulic press brake exporter turkey",
    "bulk turkish olive oil exporter",
  ],
  competitors: [
    {
      domain: "fieldking.com",
      label: "Global Agricultural Implements Exporter",
      estMonthlyTraffic: 68000,
      organicKeywords: 9400,
      source: "B2B Agri Export",
      lastScannedAt: "2026-12-01",
    },
    {
      domain: "maschio.com",
      label: "European Tillage, Seeding & Forage OEM",
      estMonthlyTraffic: 95000,
      organicKeywords: 14200,
      source: "B2B Agri OEM",
      lastScannedAt: "2026-12-01",
    },
    {
      domain: "kuhn.com",
      label: "Livestock TMR Mixers & Forage Machinery",
      estMonthlyTraffic: 210000,
      organicKeywords: 31000,
      source: "B2B Agri OEM",
      lastScannedAt: "2026-12-01",
    },
    {
      domain: "agromaster.com.tr",
      label: "Turkish Agricultural Implements Exporter",
      estMonthlyTraffic: 12500,
      organicKeywords: 1850,
      source: "TR Agri Export",
      lastScannedAt: "2026-12-01",
    },
    {
      domain: "breton.it",
      label: "Stone Processing & CNC Bridge Saw Systems",
      estMonthlyTraffic: 34000,
      organicKeywords: 4200,
      source: "Stone & Marble Machinery",
      lastScannedAt: "2026-12-01",
    },
  ],
  excludedDomains: [
    "alibaba.com",
    "made-in-china.com",
    "indiamart.com",
    "globalsources.com",
    "ec21.com",
    "tradekey.com",
    "kompass.com",
    "europages.co.uk",
    "europages.com",
    "amazon.com",
    "ebay.com",
    "walmart.com",
    "aliexpress.com",
    "tractorhouse.com",
    "machinerytrader.com",
    "ritchiespecs.com",
  ],
  commonRoots: ["agro", "agri", "farm", "machinery", "trade", "export", "global", "turk"],
  excludedQueries:
    /\b(used|second\s*hand|for\s*rent|rental|toy|simulator|farming\s*simulator|fs22|fs25|lawn\s*mower\s*repair|craigslist|ebay|amazon|walmart|home\s*depot|manual\s*pdf\s*free|crack|torrent|amura|erotik|adult|vibrat|sex|casino|betting)\b/i,
  excludedBrands:
    /\b(john\s*deere\s*parts|kubota\s*used|massey\s*ferguson\s*used|new\s*holland\s*used|amura)\b/i,
  relevant:
    /\b(tractor|implement|tillage|harrow|plow|plough|cultivator|subsoiler|rotavator|rotary\s*tiller|tmr|feed\s*mixer|silage|forage|drum\s*mower|baler|rake|planter|seeder|seed\s*drill|sprayer|spreader|trailer|agricultur|farm\s*machin|bridge\s*saw|marble\s*machin|stone\s*cutt|granite\s*polisher|block\s*cutter|concrete\s*batch|press\s*brake|fiber\s*laser|cnc\s*machin|sheet\s*metal|olive\s*oil|sunflower\s*oil|wheat\s*flour|pasta\s*bulk|pulses|lentil|chickpea|fob|cif|container\s*load|hs\s*code|turkish\s*exporter|manufacturer\s*turkey)\b/i,
  boilerplate:
    /\b(in today's fast-paced world|welcome to our comprehensive guide|amura|gizli paketleme|titck)\b/i,
  repetitions: [
    { label: "world-class quality cliché", re: /\bworld-class\s+quality\b/gi },
    { label: "seamless export experience cliché", re: /\bseamless\s+export\s+experience\b/gi },
  ],
  taxonomy: [
    {
      key: "tmr-feed-mixers",
      label: "Livestock TMR Feed Mixers & Silage Equipment",
      siloSlug: "agricultural-machinery",
      catHint: "livestock-feed-machinery",
      noun: "tmr feed mixer",
      isFocus: true,
      re: /\b(tmr|feed\s*mixer|ration\s*mixer|vertical\s*mixer|silage\s*harvester|silage\s*chopper|forage\s*chopper|bale\s*shredder)\b/i,
      angles: [
        "vertical single-auger vs twin-auger TMR mixer PTO horsepower & ST-52 tub thickness sizing guide",
        "40ft High Cube SKD container loading economics & HS Code 8436.10 import checklist",
        "planetary gearbox torque, tungsten-carbide knife wear & dairy herd capacity comparison",
        "FOB Mersin vs CIF port delivery & spare parts provisioning for machinery dealers",
      ],
    },
    {
      key: "tillage-disc-harrows",
      label: "Heavy-Duty Tillage, Disc Harrows & Subsoilers",
      siloSlug: "agricultural-machinery",
      catHint: "soil-tillage-equipment",
      noun: "disc harrow",
      isFocus: true,
      re: /\b(disc\s*harrow|tillage|subsoiler|chisel\s*plow|moldboard\s*plow|plough|cultivator|rotavator|rotary\s*tiller|power\s*harrow)\b/i,
      angles: [
        "boron steel 50-52 HRC notched vs plain disc blades & bearing seal durability in abrasive soils",
        "mounted vs trailed hydraulic offset disc harrow tractor HP matching & working width table",
        "40ft High Cube SKD multi-unit container consolidation & HS Code 8432.21 customs guide",
        "dealer margin & pre-season stocking guide for African, MENA & CIS importers",
      ],
    },
    {
      key: "forage-hay-harvesting",
      label: "Rotary Drum Mowers, Hay Rakes & Balers",
      siloSlug: "agricultural-machinery",
      catHint: "harvesting-forage-equipment",
      noun: "rotary drum mower",
      isFocus: true,
      re: /\b(drum\s*mower|disc\s*mower|hay\s*rake|wheel\s*rake|rotary\s*rake|round\s*baler|square\s*baler|hay\s*tedder)\b/i,
      angles: [
        "165cm vs 185cm vs 210cm rotary drum mower PTO 540 RPM requirement & hectare/hour output",
        "high-capacity 40ft HC SKD container packing (up to 18-24 units) for wholesale distributors",
        "drum mower vs disc mower maintenance cost & stone-guard safety breakaway comparison",
        "HS Code 8433.20 import documentation, EUR.1 / PVoC compliance & spare blade kits",
      ],
    },
    {
      key: "planting-crop-protection",
      label: "Pneumatic Precision Planters, Seed Drills & Sprayers",
      siloSlug: "agricultural-machinery",
      catHint: "planting-crop-care",
      noun: "pneumatic precision planter",
      isFocus: true,
      re: /\b(planter|seeder|seed\s*drill|pneumatic\s*planter|boom\s*sprayer|orchard\s*sprayer|mist\s*blower|fertilizer\s*spreader)\b/i,
      angles: [
        "4-row, 6-row & 8-row vacuum pneumatic planter singulation accuracy & fertilizer hopper options",
        "hydraulic boom sprayer & orchardturbo mist blower tank capacity, diaphragm pump & nozzle specs",
        "HS Code 8432.31 / 8424.49 container consolidation & calibration guide for commercial farms",
      ],
    },
    {
      key: "stone-marble-machinery",
      label: "5-Axis CNC Stone Bridge Saws & Marble Processing Lines",
      siloSlug: "construction-marble-machinery",
      catHint: "marble-stone-processing",
      noun: "cnc stone bridge saw",
      isFocus: true,
      re: /\b(bridge\s*saw|marble\s*machin|stone\s*cutt|granite|slab\s*polisher|block\s*cutter|concrete\s*batch|stone\s*cnc)\b/i,
      angles: [
        "monoblock 5-axis CNC bridge saw vs traditional bridge cutter installation & 40ft HC shipping",
        "spindle power, linear guide accuracy, water recycling & CE electrical cabinet standards",
        "HS Code 8464.10 export crating, sea-freight corrosion protection & commissioning checklist",
      ],
    },
    {
      key: "industrial-metalworking",
      label: "CNC Press Brakes, Fiber Lasers & Industrial Systems",
      siloSlug: "industrial-equipment",
      catHint: "sheet-metal-machinery",
      noun: "hydraulic cnc press brake",
      isFocus: false,
      re: /\b(press\s*brake|fiber\s*laser|shearing\s*machine|plate\s*roll|metalworking|cnc\s*bending|packaging\s*line)\b/i,
      angles: [
        "servo-hydraulic CNC press brake tonnage vs bending length chart & Delem/Cybelec controller guide",
        "HS Code 8462.23 heavy machinery lashing, open-top vs 40ft HC container loading & CE safety",
      ],
    },
    {
      key: "bulk-food-commodities",
      label: "Bulk Olive Oil, Edible Oils, Flour & Pulses Export",
      siloSlug: "food-commodities",
      catHint: "bulk-edible-oils",
      noun: "bulk turkish olive oil",
      isFocus: false,
      re: /\b(olive\s*oil|sunflower\s*oil|edible\s*oil|wheat\s*flour|durum\s*pasta|red\s*lentil|chickpea|flexitank|private\s*label\s*food)\b/i,
      angles: [
        "ISO 22000 & COA acidity specs: 20ft flexitank vs IBC tote vs private-label retail tin container loads",
        "HS Code 1509 / 1101 phytosanitary, health certificate & shelf-life logistics from Mersin Port",
      ],
    },
  ] satisfies AzulTopicTaxonomyEntry[],
};

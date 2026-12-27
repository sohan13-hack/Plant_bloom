// server.ts
import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { createServer as createViteServer } from "vite";

// src/data/plants.ts
var IMG_MONSTERA = "/src/assets/images/monstera_deliciosa_1798371956693.jpg";
var IMG_PINK_PRINCESS = "/src/assets/images/rare_pink_princess_1798371957941.jpg";
var IMG_INDOOR_JUNGLE = "/src/assets/images/indoor_jungle_shelf_1798371957705.jpg";
var IMG_SUCCULENT_DUO = "/src/assets/images/succulent_desert_duo_1798371957833.jpg";
var IMG_ORCHID = "/src/assets/images/flowering_orchid_bloom_1798371958687.jpg";
var IMG_HERBS = "/src/assets/images/herb_medicinal_garden_1798371958791.jpg";
var POT_OPTIONS = [
  { style: "Terracotta", extra: 0, swatch: "#C97B55", note: "Breathable clay" },
  { style: "Cream Ceramic", extra: 199, swatch: "#F0E8D8", note: "Glossy stoneware" },
  { style: "Lavender Stone", extra: 249, swatch: "#C8B6FF", note: "Hand-thrown matte" },
  { style: "Forest Matte", extra: 229, swatch: "#1B4332", note: "Self-watering tray" }
];
var COUPONS = [
  { code: "BLOOM15", desc: "15% off on orders above \u20B9799", type: "percent", value: 15, minCart: 799 },
  { code: "JUNGLE200", desc: "Flat \u20B9200 off above \u20B91,299", type: "flat", value: 200, minCart: 1299 },
  { code: "FIRSTLEAF", desc: "10% off your first green buddy", type: "percent", value: 10, minCart: 0 }
];
var r = (author, city, rating, date, comment, id) => ({
  id,
  author,
  city,
  rating,
  date,
  comment
});
var PLANTS = [
  {
    id: "monstera-deliciosa",
    name: "Monstera Deliciosa",
    scientificName: "Monstera deliciosa",
    category: "Trending Plants",
    tags: ["swiss cheese", "statement", "fenestrated", "instagram fave", "bestseller"],
    regionId: "amazon",
    origin: "Central & South America",
    price: 899,
    originalPrice: 1299,
    discountPct: 31,
    rating: 4.9,
    reviewsCount: 412,
    stock: 18,
    sunlight: "Indirect",
    watering: "Moderate",
    waterEveryDays: 7,
    petSafe: false,
    roomTypes: ["Living Room", "Bedroom"],
    soil: "Chunky aroid mix (coco peat, perlite, pine bark)",
    fertilizer: "Balanced liquid NPK every 3 weeks in summer",
    tempRange: "18\xB0C \u2013 30\xB0C",
    difficulty: "Easy",
    hasFlowers: false,
    funFact: "Its famous leaf splits help rainforest gusts pass right through without tearing the frond.",
    description: "The ultimate main-character houseplant. Arrives with glossy fenestrated leaves, sturdy aerial roots, and fresh nursery moss packing.",
    imageUrl: IMG_MONSTERA,
    artKey: "monstera",
    palette: { bg: "#E6EFE6", bgDark: "#163126", leaf: "#235E3A", leafDark: "#133A22", accent: "#C6FF3D", pot: "#EAE2D3" },
    reviews: [
      r("Aarav Mehta", "Bengaluru", 5, "2 weeks ago", "Arrived with three huge fenestrated leaves and zero transit droop. Obsessed!", "rev-m1"),
      r("Rhea Kapoor", "Mumbai", 5, "1 month ago", "Already unfurling a new baby leaf near my east balcony window.", "rev-m2")
    ]
  },
  {
    id: "pink-princess-philo",
    name: "Pink Princess Philodendron",
    scientificName: "Philodendron erubescens",
    category: "Rare & Exotic",
    tags: ["variegated", "pink", "collector", "rare", "aesthetic"],
    regionId: "amazon",
    origin: "Colombia",
    price: 2199,
    originalPrice: 2999,
    discountPct: 27,
    rating: 4.8,
    reviewsCount: 164,
    stock: 6,
    sunlight: "Bright",
    watering: "Moderate",
    waterEveryDays: 6,
    petSafe: false,
    roomTypes: ["Living Room", "Desk", "Bedroom"],
    soil: "Airy bark + perlite + vermicompost blend",
    fertilizer: "Diluted organic seaweed tonic monthly",
    tempRange: "20\xB0C \u2013 29\xB0C",
    difficulty: "Intermediate",
    hasFlowers: false,
    funFact: "No two Pink Princess leaves ever share the same sunset-pink variegation pattern.",
    description: "A dream collector piece with dark burgundy-emerald foliage splashed in electric bubblegum pink sectors.",
    imageUrl: IMG_PINK_PRINCESS,
    artKey: "pink_princess",
    palette: { bg: "#F2E7F1", bgDark: "#26192C", leaf: "#213D2F", leafDark: "#15241D", accent: "#FF7FA8", pot: "#C8B6FF" },
    reviews: [
      r("Sanya Verma", "Delhi NCR", 5, "9 days ago", "True high variegation, not a reverted stem! Worth every rupee.", "rev-pp1"),
      r("Kabir Nair", "Pune", 4, "3 weeks ago", "Super glossy leaves, shipped in double insulated moss wrap.", "rev-pp2")
    ]
  },
  {
    id: "golden-pothos",
    name: "Golden Money Pothos",
    scientificName: "Epipremnum aureum",
    category: "Indoor Jungle",
    tags: ["trailing", "beginner", "air purifier", "vastu", "money plant"],
    regionId: "sea",
    origin: "Southeast Asia & Moorea",
    price: 349,
    originalPrice: 499,
    discountPct: 30,
    rating: 4.9,
    reviewsCount: 928,
    stock: 54,
    sunlight: "Low",
    watering: "Low",
    waterEveryDays: 8,
    petSafe: false,
    roomTypes: ["Living Room", "Bedroom", "Desk", "Kitchen"],
    soil: "Well-draining indoor potting mix",
    fertilizer: "Light liquid feed every 4 weeks",
    tempRange: "15\xB0C \u2013 32\xB0C",
    difficulty: "Beginner",
    hasFlowers: false,
    funFact: "Can grow happily in water jars or cascading up to 10 feet along bookshelves.",
    description: "Virtually unkillable trailing vines painted with sunlit lime-gold speckles. The classic first green bestie.",
    artKey: "pothos",
    palette: { bg: "#ECF3DF", bgDark: "#182C1E", leaf: "#3B7A3B", leafDark: "#214D24", accent: "#C6FF3D", pot: "#D08159" },
    reviews: [
      r("Neha Joshi", "Jaipur", 5, "5 days ago", "Trailed down my bookshelf in just two months!", "rev-gp1")
    ]
  },
  {
    id: "snake-plant-laurentii",
    name: "Snake Plant Laurentii",
    scientificName: "Dracaena trifasciata",
    category: "Air Purifiers",
    tags: ["oxygen", "night oxygen", "low light", "hardy", "bedroom"],
    regionId: "africa",
    origin: "West & Southern Africa",
    price: 499,
    originalPrice: 699,
    discountPct: 29,
    rating: 4.9,
    reviewsCount: 742,
    stock: 41,
    sunlight: "Low",
    watering: "Low",
    waterEveryDays: 14,
    petSafe: false,
    roomTypes: ["Bedroom", "Living Room", "Desk"],
    soil: "Fast-draining cactus and gritty sand mix",
    fertilizer: "Succulent feed once every 6 weeks",
    tempRange: "14\xB0C \u2013 34\xB0C",
    difficulty: "Beginner",
    hasFlowers: false,
    funFact: "Performs CAM photosynthesis, releasing fresh oxygen even at night while you sleep.",
    description: "Architectural emerald sword leaves rimmed with crisp chartreuse-gold edges. Thrives on gentle neglect.",
    artKey: "snake",
    palette: { bg: "#E6ECE8", bgDark: "#142620", leaf: "#26533C", leafDark: "#153425", accent: "#C6FF3D", pot: "#F1EBDD" },
    reviews: [
      r("Vikram Rao", "Hyderabad", 5, "12 days ago", "Zero drama, looks razor sharp next to my monitor.", "rev-sp1")
    ]
  },
  {
    id: "echeveria-lilacina",
    name: "Ghost Echeveria Duo",
    scientificName: "Echeveria lilacina",
    category: "Succulents",
    tags: ["pastel", "lavender", "desk", "sun lover", "rosette"],
    regionId: "desert",
    origin: "Nuevo Le\xF3n, Mexico",
    price: 449,
    originalPrice: 599,
    discountPct: 25,
    rating: 4.7,
    reviewsCount: 231,
    stock: 22,
    sunlight: "Full Sun",
    watering: "Low",
    waterEveryDays: 12,
    petSafe: true,
    roomTypes: ["Desk", "Balcony"],
    soil: "Gritty mineral succulent mix with pumice",
    fertilizer: "Low-nitrogen cactus feed in spring",
    tempRange: "16\xB0C \u2013 33\xB0C",
    difficulty: "Easy",
    hasFlowers: true,
    funFact: "Its powdery silver-lavender coating acts like natural botanical sunscreen.",
    description: "Sculptural pastel lavender rosette paired with plump emerald jade fingers for effortless sunny shelf vibes.",
    imageUrl: IMG_SUCCULENT_DUO,
    artKey: "echeveria",
    palette: { bg: "#EFEAF6", bgDark: "#231D30", leaf: "#B7A6D4", leafDark: "#7C68A0", accent: "#FF7FA8", pot: "#C97B55" },
    reviews: [
      r("Diya Sen", "Kolkata", 5, "1 week ago", "So plump and powdery lavender! Zero broken petals.", "rev-ec1")
    ]
  },
  {
    id: "sunset-orchid",
    name: "Sunset Moth Orchid",
    scientificName: "Phalaenopsis aphrodite",
    category: "Flowering Plants",
    tags: ["blooms", "gift", "orchid", "pink", "luxury"],
    regionId: "sea",
    origin: "Tropical Southeast Asia",
    price: 1299,
    originalPrice: 1799,
    discountPct: 28,
    rating: 4.9,
    reviewsCount: 196,
    stock: 11,
    sunlight: "Indirect",
    watering: "Low",
    waterEveryDays: 9,
    petSafe: true,
    roomTypes: ["Living Room", "Bedroom", "Desk"],
    soil: "Coarse orchid bark chips & sphagnum moss",
    fertilizer: "Weak orchid mist every 2 weeks",
    tempRange: "18\xB0C \u2013 28\xB0C",
    difficulty: "Easy",
    hasFlowers: true,
    funFact: "Moth orchid petals close slightly in cool evening light and can stay open for 3 months.",
    description: "An arching spray of sunset-coral and cream blooms resting in a minimalist ribbed sage stoneware pot.",
    imageUrl: IMG_ORCHID,
    artKey: "orchid",
    palette: { bg: "#F9E8EC", bgDark: "#2D1A23", leaf: "#2E6340", leafDark: "#1C3F28", accent: "#FF7FA8", pot: "#93AA96" },
    reviews: [
      r("Meera Iyer", "Chennai", 5, "3 days ago", "Gifted this to my mom and it had 7 fresh open blooms!", "rev-or1")
    ]
  },
  {
    id: "tulsi-holy-basil",
    name: "Apothecary Tulsi & Herbs",
    scientificName: "Ocimum tenuiflorum",
    category: "Medicinal Herbs",
    tags: ["ayurveda", "tea", "immunity", "holy basil", "indian native"],
    regionId: "himalaya",
    origin: "Indian Subcontinent",
    price: 299,
    originalPrice: 449,
    discountPct: 33,
    rating: 4.9,
    reviewsCount: 615,
    stock: 60,
    sunlight: "Full Sun",
    watering: "Moderate",
    waterEveryDays: 2,
    petSafe: true,
    roomTypes: ["Balcony", "Kitchen"],
    soil: "Rich organic loam with cocopeat and neem cake",
    fertilizer: "Handful of vermicompost every 3 weeks",
    tempRange: "18\xB0C \u2013 36\xB0C",
    difficulty: "Beginner",
    hasFlowers: true,
    funFact: "Tulsi releases eugenol, giving morning tea its warm, peppery-sweet aroma.",
    description: "A thriving aromatic Indian holy basil star alongside fresh companion medicinal herb care notes for sunny balconies.",
    imageUrl: IMG_HERBS,
    artKey: "tulsi",
    palette: { bg: "#EBF2E4", bgDark: "#1A2B1D", leaf: "#3A723A", leafDark: "#224925", accent: "#C6FF3D", pot: "#C77A52" },
    reviews: [
      r("Rohan Kulkarni", "Nagpur", 5, "4 days ago", "Fragrant as soon as I unboxed it. Great masala chai upgrade.", "rev-tu1")
    ]
  },
  {
    id: "fiddle-leaf-fig",
    name: "Fiddle Leaf Fig",
    scientificName: "Ficus lyrata",
    category: "Trending Plants",
    tags: ["sculptural", "tall", "interior", "designer"],
    regionId: "africa",
    origin: "Western Africa",
    price: 1499,
    originalPrice: 1999,
    discountPct: 25,
    rating: 4.6,
    reviewsCount: 284,
    stock: 9,
    sunlight: "Bright",
    watering: "Moderate",
    waterEveryDays: 7,
    petSafe: false,
    roomTypes: ["Living Room"],
    soil: "Fast-draining loamy peat & bark mix",
    fertilizer: "Ficus liquid feed bi-weekly in growth season",
    tempRange: "18\xB0C \u2013 29\xB0C",
    difficulty: "Intermediate",
    hasFlowers: false,
    funFact: "Named for its violin-shaped glossy leaves that can grow up to 18 inches wide.",
    description: "An editorial indoor tree with bold, deeply veined canopy leaves that instantly elevate empty corners.",
    imageUrl: IMG_INDOOR_JUNGLE,
    artKey: "fiddle",
    palette: { bg: "#EBF0E6", bgDark: "#182921", leaf: "#265E3B", leafDark: "#173A24", accent: "#C6FF3D", pot: "#D6B892" },
    reviews: [
      r("Ananya Das", "Bengaluru", 5, "2 weeks ago", "Healthy thick trunk and bright green new growth.", "rev-fl1")
    ]
  },
  {
    id: "peace-lily",
    name: "Peace Lily Sensation",
    scientificName: "Spathiphyllum wallisii",
    category: "Air Purifiers",
    tags: ["white flower", "air purifier", "shade tolerant", "elegant"],
    regionId: "amazon",
    origin: "Tropical Americas",
    price: 549,
    originalPrice: 799,
    discountPct: 31,
    rating: 4.8,
    reviewsCount: 503,
    stock: 27,
    sunlight: "Low",
    watering: "Frequent",
    waterEveryDays: 4,
    petSafe: false,
    roomTypes: ["Living Room", "Bedroom"],
    soil: "Moist but aerated peat & perlite soil",
    fertilizer: "Gentle flowering feed monthly",
    tempRange: "18\xB0C \u2013 30\xB0C",
    difficulty: "Easy",
    hasFlowers: true,
    funFact: "Dramatically droops when thirsty, then perks right back up hours after a drink.",
    description: "Crisp cream spathes rise above lush emerald foliage while quietly freshening stale indoor air.",
    artKey: "peace_lily",
    palette: { bg: "#EBF1ED", bgDark: "#142721", leaf: "#1E5536", leafDark: "#113320", accent: "#F7F3EA", pot: "#DFD8CC" },
    reviews: [
      r("Pooja Bhatia", "Chandigarh", 5, "10 days ago", "Tells me exactly when it needs water. Two fresh blooms!", "rev-pl1")
    ]
  },
  {
    id: "calathea-orbifolia",
    name: "Calathea Peacock Leaf",
    scientificName: "Goeppertia orbifolia",
    category: "Rare & Exotic",
    tags: ["prayer plant", "striped", "pet safe", "humidity"],
    regionId: "amazon",
    origin: "Bolivia & Brazil",
    price: 799,
    originalPrice: 1099,
    discountPct: 27,
    rating: 4.6,
    reviewsCount: 142,
    stock: 13,
    sunlight: "Indirect",
    watering: "Frequent",
    waterEveryDays: 4,
    petSafe: true,
    roomTypes: ["Bedroom", "Living Room"],
    soil: "Moisture-retentive coco peat + bark",
    fertilizer: "Half-strength organic liquid monthly",
    tempRange: "19\xB0C \u2013 27\xB0C",
    difficulty: "Intermediate",
    hasFlowers: false,
    funFact: "Folds its painted striped leaves upward every evening like praying hands.",
    description: "Silvery-green hand-painted pinstripes on broad satin leaves. Completely pet friendly and mesmerising at dusk.",
    artKey: "calathea",
    palette: { bg: "#E6F0EB", bgDark: "#172C26", leaf: "#2E6A52", leafDark: "#183D2F", accent: "#C8B6FF", pot: "#C8B6FF" },
    reviews: [
      r("Ishaan Malhotra", "Mumbai", 4, "3 weeks ago", "Moves with the sunlight every single evening!", "rev-ca1")
    ]
  },
  {
    id: "boston-fern",
    name: "Fluffy Boston Fern",
    scientificName: "Nephrolepis exaltata",
    category: "Indoor Jungle",
    tags: ["hanging", "pet safe", "humidifier", "fronds"],
    regionId: "amazon",
    origin: "Humid Americas",
    price: 429,
    originalPrice: 599,
    discountPct: 28,
    rating: 4.7,
    reviewsCount: 318,
    stock: 30,
    sunlight: "Indirect",
    watering: "Frequent",
    waterEveryDays: 3,
    petSafe: true,
    roomTypes: ["Balcony", "Living Room", "Kitchen"],
    soil: "Rich damp peat & leaf-mould mix",
    fertilizer: "Light liquid fertilizer every 4 weeks",
    tempRange: "16\xB0C \u2013 28\xB0C",
    difficulty: "Easy",
    hasFlowers: false,
    funFact: "Acts like a living humidity booster, gently releasing cool moisture through feathery fronds.",
    description: "A lush fountain of electric lime-green feathery fronds that bounce in the slightest ceiling-fan breeze.",
    artKey: "fern",
    palette: { bg: "#E6F4E3", bgDark: "#132B1A", leaf: "#459438", leafDark: "#23591E", accent: "#C6FF3D", pot: "#C97B55" },
    reviews: [
      r("Kavya Menon", "Kochi", 5, "6 days ago", "Super fluffy and loves our monsoon humidity.", "rev-bf1")
    ]
  },
  {
    id: "aloe-vera-barbadensis",
    name: "Cooling Aloe Vera",
    scientificName: "Aloe barbadensis miller",
    category: "Medicinal Herbs",
    tags: ["skincare", "gel", "sunburn", "hardy", "medicinal"],
    regionId: "desert",
    origin: "Arabian Peninsula & Arid Tropics",
    price: 279,
    originalPrice: 399,
    discountPct: 30,
    rating: 4.9,
    reviewsCount: 830,
    stock: 72,
    sunlight: "Full Sun",
    watering: "Low",
    waterEveryDays: 12,
    petSafe: false,
    roomTypes: ["Balcony", "Kitchen", "Desk"],
    soil: "Sandy fast-draining succulent blend",
    fertilizer: "Light cactus feed twice a season",
    tempRange: "15\xB0C \u2013 36\xB0C",
    difficulty: "Beginner",
    hasFlowers: false,
    funFact: "Clear gel inside its fleshy spears is 99% water packed with soothing polysaccharides.",
    description: "Every home pharmacy staple. Plump, vibrant green serrated spears ready for sunny kitchen sills.",
    artKey: "aloe",
    palette: { bg: "#EAF3E8", bgDark: "#162C1E", leaf: "#4C8B5C", leafDark: "#275336", accent: "#C6FF3D", pot: "#CF845A" },
    reviews: [
      r("Tanvi Shah", "Ahmedabad", 5, "4 days ago", "Already growing two little baby pups at the base!", "rev-al1")
    ]
  },
  {
    id: "rosemary-herb",
    name: "Mediterranean Rosemary",
    scientificName: "Salvia rosmarinus",
    category: "Medicinal Herbs",
    tags: ["culinary", "aroma", "pet safe", "memory herb"],
    regionId: "med",
    origin: "Mediterranean Coast",
    price: 349,
    originalPrice: 499,
    discountPct: 30,
    rating: 4.7,
    reviewsCount: 204,
    stock: 25,
    sunlight: "Full Sun",
    watering: "Low",
    waterEveryDays: 5,
    petSafe: true,
    roomTypes: ["Balcony", "Kitchen"],
    soil: "Sandy well-aerated herb mix with perlite",
    fertilizer: "Organic compost top-dress every 6 weeks",
    tempRange: "14\xB0C \u2013 34\xB0C",
    difficulty: "Easy",
    hasFlowers: true,
    funFact: "Ancient scholars tucked rosemary sprigs behind their ears to sharpen focus during exams.",
    description: "Pine-scented evergreen needles dusted with tiny lavender blossoms. Perfect for roasted potatoes and hair rinses.",
    artKey: "rosemary",
    palette: { bg: "#EBF1EB", bgDark: "#1A2820", leaf: "#486F50", leafDark: "#2B4732", accent: "#C8B6FF", pot: "#BA724D" },
    reviews: [
      r("Siddharth Roy", "Goa", 5, "1 week ago", "Smells unreal every time I brush past it!", "rev-rm1")
    ]
  },
  {
    id: "peppermint-pot",
    name: "Cool Peppermint Bush",
    scientificName: "Mentha \xD7 piperita",
    category: "Medicinal Herbs",
    tags: ["tea", "mojito", "kitchen", "fresh"],
    regionId: "med",
    origin: "Europe & West Asia",
    price: 229,
    originalPrice: 349,
    discountPct: 34,
    rating: 4.8,
    reviewsCount: 410,
    stock: 48,
    sunlight: "Bright",
    watering: "Frequent",
    waterEveryDays: 2,
    petSafe: false,
    roomTypes: ["Kitchen", "Balcony"],
    soil: "Rich moisture-holding organic soil",
    fertilizer: "Worm castings every month",
    tempRange: "14\xB0C \u2013 30\xB0C",
    difficulty: "Beginner",
    hasFlowers: false,
    funFact: "Trimming top tips regularly makes mint double its bushiness in a single fortnight.",
    description: "Zippy menthol-packed crinkled leaves waiting to turn your iced lemonades into caf\xE9 classics.",
    artKey: "mint",
    palette: { bg: "#E5F4EC", bgDark: "#122B22", leaf: "#2E8A57", leafDark: "#195434", accent: "#C6FF3D", pot: "#B97856" },
    reviews: [
      r("Kriti Jain", "Indore", 5, "3 days ago", "Fresh mint chutney straight off my windowsill now.", "rev-mn1")
    ]
  },
  {
    id: "jade-lucky-crassula",
    name: "Lucky Jade Succulent",
    scientificName: "Crassula ovata",
    category: "Succulents",
    tags: ["vastu", "desk", "good luck", "easy"],
    regionId: "africa",
    origin: "South Africa",
    price: 349,
    originalPrice: 499,
    discountPct: 30,
    rating: 4.8,
    reviewsCount: 562,
    stock: 36,
    sunlight: "Bright",
    watering: "Low",
    waterEveryDays: 10,
    petSafe: false,
    roomTypes: ["Desk", "Living Room", "Balcony"],
    soil: "Gritty well-draining cactus mix",
    fertilizer: "Diluted succulent tonic every 6 weeks",
    tempRange: "15\xB0C \u2013 32\xB0C",
    difficulty: "Beginner",
    hasFlowers: false,
    funFact: "Often lives over 50 years and thickens into a miniature bonsai tree trunk over time.",
    description: "Glossy coin-shaped emerald leaves glowing with subtle sunset-red tips when kissed by morning sunlight.",
    artKey: "jade",
    palette: { bg: "#EBF2E4", bgDark: "#19291E", leaf: "#3D8242", leafDark: "#235027", accent: "#FF7FA8", pot: "#C8B6FF" },
    reviews: [
      r("Arjun Bedi", "Lucknow", 5, "2 weeks ago", "Cute miniature tree shape right out of the box.", "rev-jd1")
    ]
  },
  {
    id: "bunny-ear-cactus",
    name: "Bunny Ear Micro Cactus",
    scientificName: "Opuntia microdasys",
    category: "Succulents",
    tags: ["cute", "desert", "desk", "gift"],
    regionId: "desert",
    origin: "Chihuahuan Desert, Mexico",
    price: 399,
    originalPrice: 549,
    discountPct: 27,
    rating: 4.7,
    reviewsCount: 193,
    stock: 19,
    sunlight: "Full Sun",
    watering: "Low",
    waterEveryDays: 18,
    petSafe: false,
    roomTypes: ["Desk", "Balcony"],
    soil: "Coarse mineral cactus soil with extra perlite",
    fertilizer: "Cactus feed twice a year",
    tempRange: "16\xB0C \u2013 38\xB0C",
    difficulty: "Beginner",
    hasFlowers: true,
    funFact: "Sprouts soft-looking velvet polka-dot glochids in symmetrical bunny-ear pads.",
    description: "Playful twin-ear desert pads dotted with golden tufts. Just admire with your eyes and water barely twice a month!",
    artKey: "cactus",
    palette: { bg: "#F7EFE3", bgDark: "#292219", leaf: "#5B8F4E", leafDark: "#365C2D", accent: "#C6FF3D", pot: "#D27D56" },
    reviews: [
      r("Simran Gill", "Ludhiana", 5, "1 week ago", "Literally shaped like little bunny ears. Obsessed!", "rev-bc1")
    ]
  },
  {
    id: "string-of-pearls",
    name: "String of Pearls",
    scientificName: "Curio rowleyanus",
    category: "Succulents",
    tags: ["hanging", "beads", "aesthetic", "rare"],
    regionId: "africa",
    origin: "Southwest Africa",
    price: 599,
    originalPrice: 849,
    discountPct: 29,
    rating: 4.6,
    reviewsCount: 147,
    stock: 8,
    sunlight: "Bright",
    watering: "Low",
    waterEveryDays: 12,
    petSafe: false,
    roomTypes: ["Desk", "Balcony", "Bedroom"],
    soil: "Ultra-airy succulent grit",
    fertilizer: "Light feed once in spring and monsoon",
    tempRange: "16\xB0C \u2013 28\xB0C",
    difficulty: "Intermediate",
    hasFlowers: false,
    funFact: "Each pea-sized bead has a tiny translucent window strip to drink extra desert sun.",
    description: "Cascading jade necklaces of plump lime-green beads that spill dramatically over ceramic pot rims.",
    artKey: "string_pearls",
    palette: { bg: "#EFF5E9", bgDark: "#172920", leaf: "#5DA644", leafDark: "#356E25", accent: "#C6FF3D", pot: "#F1E8DA" },
    reviews: [
      r("Aisha Khan", "Pune", 4, "2 weeks ago", "Gorgeous trails, keep soil dry on top and it thrives!", "rev-sop1")
    ]
  },
  {
    id: "zz-raven-plant",
    name: "ZZ Emerald Shield",
    scientificName: "Zamioculcas zamiifolia",
    category: "Air Purifiers",
    tags: ["low light", "office", "unbreakable", "shiny"],
    regionId: "africa",
    origin: "Eastern Africa",
    price: 649,
    originalPrice: 899,
    discountPct: 28,
    rating: 4.9,
    reviewsCount: 448,
    stock: 29,
    sunlight: "Low",
    watering: "Low",
    waterEveryDays: 15,
    petSafe: false,
    roomTypes: ["Desk", "Living Room", "Bedroom"],
    soil: "Fast-draining airy soil mix",
    fertilizer: "Slow-release pellets twice a year",
    tempRange: "16\xB0C \u2013 32\xB0C",
    difficulty: "Beginner",
    hasFlowers: false,
    funFact: "Stores months of hydration inside hidden underground potato-like rhizomes.",
    description: "High-gloss waxy leaflet towers that bounce light back into dim corners without asking for weekly fuss.",
    artKey: "zz",
    palette: { bg: "#E5EFE8", bgDark: "#12241D", leaf: "#1D4E32", leafDark: "#102F1E", accent: "#C6FF3D", pot: "#1B3A2C" },
    reviews: [
      r("Nikhil Arora", "Gurugram", 5, "5 days ago", "Lives in my windowless study and still looks plastic-glossy.", "rev-zz1")
    ]
  },
  {
    id: "rubber-plant-burgundy",
    name: "Rubber Plant Burgundy",
    scientificName: "Ficus elastica",
    category: "Air Purifiers",
    tags: ["dark foliage", "modern", "bold", "easy"],
    regionId: "himalaya",
    origin: "Northeast India & Himalayas",
    price: 599,
    originalPrice: 899,
    discountPct: 33,
    rating: 4.8,
    reviewsCount: 382,
    stock: 20,
    sunlight: "Indirect",
    watering: "Low",
    waterEveryDays: 8,
    petSafe: false,
    roomTypes: ["Living Room", "Bedroom"],
    soil: "Well-aerated loam, bark & perlite",
    fertilizer: "Balanced liquid NPK monthly",
    tempRange: "16\xB0C \u2013 32\xB0C",
    difficulty: "Easy",
    hasFlowers: false,
    funFact: "Each brand-new leaf unfurls out of a vivid sunset-coral sheath.",
    description: "Rich espresso-emerald paddle leaves with deep plum undertones, native to the misty foothills of Assam.",
    artKey: "rubber",
    palette: { bg: "#EFE6EA", bgDark: "#26181F", leaf: "#2E2B2E", leafDark: "#1B3325", accent: "#FF7FA8", pot: "#E8E0D1" },
    reviews: [
      r("Tara Deshmukh", "Pune", 5, "1 month ago", "The deep glossy leaves look like velvet in evening light.", "rev-rb1")
    ]
  },
  {
    id: "alocasia-polly",
    name: "Alocasia Amazonica",
    scientificName: "Alocasia \xD7 amazonica",
    category: "Rare & Exotic",
    tags: ["dragon scale", "arrow leaf", "dramatic", "rare"],
    regionId: "sea",
    origin: "Tropical Asia",
    price: 949,
    originalPrice: 1399,
    discountPct: 32,
    rating: 4.6,
    reviewsCount: 118,
    stock: 7,
    sunlight: "Indirect",
    watering: "Moderate",
    waterEveryDays: 5,
    petSafe: false,
    roomTypes: ["Living Room", "Bedroom"],
    soil: "Chunky tropical aroid substrate",
    fertilizer: "Liquid foliage feed every 3 weeks",
    tempRange: "20\xB0C \u2013 30\xB0C",
    difficulty: "Intermediate",
    hasFlowers: false,
    funFact: "Bold electric-white veins trace across scalloped arrowhead shields like fantasy armour.",
    description: "High-contrast botanical drama for collectors who love sculptural silhouettes and glossy textures.",
    artKey: "alocasia",
    palette: { bg: "#E3ECE8", bgDark: "#122621", leaf: "#193C32", leafDark: "#0D221C", accent: "#C6FF3D", pot: "#C8B6FF" },
    reviews: [
      r("Zoya Mirza", "Hyderabad", 5, "8 days ago", "Looks straight out of a Jurassic botanical film set.", "rev-ap1")
    ]
  },
  {
    id: "bird-of-paradise",
    name: "Bird of Paradise",
    scientificName: "Strelitzia nicolai",
    category: "Indoor Jungle",
    tags: ["tall", "tropical", "banana leaf", "statement"],
    regionId: "africa",
    origin: "South Africa",
    price: 1699,
    originalPrice: 2399,
    discountPct: 29,
    rating: 4.8,
    reviewsCount: 175,
    stock: 10,
    sunlight: "Bright",
    watering: "Moderate",
    waterEveryDays: 6,
    petSafe: false,
    roomTypes: ["Living Room", "Balcony"],
    soil: "Rich peat-loam blend with coarse sand",
    fertilizer: "Potash-rich tropical feed monthly",
    tempRange: "18\xB0C \u2013 34\xB0C",
    difficulty: "Easy",
    hasFlowers: true,
    funFact: "Gentle feathered splits along its giant paddles evolve naturally to let wind glide through.",
    description: "Oversized resort-style paddle leaves that transform ordinary apartments into bright coastal lounges.",
    artKey: "bird_paradise",
    palette: { bg: "#EBF3EA", bgDark: "#162C22", leaf: "#2A7341", leafDark: "#174526", accent: "#FF7FA8", pot: "#EAE2D1" },
    reviews: [
      r("Devansh Patel", "Surat", 5, "2 weeks ago", "Tall, upright, and makes my sofa corner look twice as expensive.", "rev-bp1")
    ]
  },
  {
    id: "anthurium-flamingo",
    name: "Anthurium Pink Flame",
    scientificName: "Anthurium andraeanum",
    category: "Flowering Plants",
    tags: ["glossy flower", "heart", "long blooming", "gift"],
    regionId: "amazon",
    origin: "Colombia & Ecuador",
    price: 849,
    originalPrice: 1199,
    discountPct: 29,
    rating: 4.7,
    reviewsCount: 226,
    stock: 15,
    sunlight: "Indirect",
    watering: "Moderate",
    waterEveryDays: 5,
    petSafe: false,
    roomTypes: ["Living Room", "Desk", "Bedroom"],
    soil: "Orchid bark, perlite & coco peat",
    fertilizer: "Flowering liquid tonic every 3 weeks",
    tempRange: "19\xB0C \u2013 29\xB0C",
    difficulty: "Easy",
    hasFlowers: true,
    funFact: "Those lacquer-shiny hearts are modified leaves that stay vibrant for over 8 weeks.",
    description: "Glossy sunset-pink heart blooms hovering above deep green satin foliage year-round.",
    artKey: "anthurium",
    palette: { bg: "#FAE9EE", bgDark: "#2A1822", leaf: "#1F5C38", leafDark: "#133B24", accent: "#FF7FA8", pot: "#F1EBE0" },
    reviews: [
      r("Nandini Rao", "Mysuru", 5, "1 week ago", "Literally looks lacquered by hand. Still blooming after 6 weeks.", "rev-an1")
    ]
  },
  {
    id: "english-lavender",
    name: "English Lavender Pot",
    scientificName: "Lavandula angustifolia",
    category: "Flowering Plants",
    tags: ["lavender", "sleep", "fragrance", "pet safe", "balcony"],
    regionId: "med",
    origin: "Mediterranean Basin",
    price: 499,
    originalPrice: 699,
    discountPct: 29,
    rating: 4.8,
    reviewsCount: 389,
    stock: 21,
    sunlight: "Full Sun",
    watering: "Low",
    waterEveryDays: 5,
    petSafe: true,
    roomTypes: ["Balcony", "Bedroom"],
    soil: "Gritty alkaline herb soil",
    fertilizer: "Minimal\u2014light compost once in spring",
    tempRange: "12\xB0C \u2013 32\xB0C",
    difficulty: "Easy",
    hasFlowers: true,
    funFact: "Its calm essential oils naturally attract pollinators while soothing late-night stress.",
    description: "Velvety violet flower spikes and silvery needles that scent sunny balcony railings like Provence.",
    artKey: "lavender",
    palette: { bg: "#F0EBF9", bgDark: "#211B33", leaf: "#6B8A76", leafDark: "#476150", accent: "#C8B6FF", pot: "#C97B55" },
    reviews: [
      r("Suhani Verma", "Noida", 5, "9 days ago", "Fresh purple buds and calming aroma on my morning balcony.", "rev-lv1")
    ]
  },
  {
    id: "ficus-microcarpa-bonsai",
    name: "Zen Ficus Bonsai",
    scientificName: "Ficus microcarpa",
    category: "Rare & Exotic",
    tags: ["bonsai", "desk", "zen", "gift", "sculptural"],
    regionId: "eastasia",
    origin: "East Asia & Okinawa",
    price: 1799,
    originalPrice: 2499,
    discountPct: 28,
    rating: 4.9,
    reviewsCount: 184,
    stock: 5,
    sunlight: "Bright",
    watering: "Moderate",
    waterEveryDays: 4,
    petSafe: false,
    roomTypes: ["Desk", "Living Room"],
    soil: "Akadama-style gritty bonsai blend",
    fertilizer: "Organic bonsai pellets monthly",
    tempRange: "16\xB0C \u2013 32\xB0C",
    difficulty: "Intermediate",
    hasFlowers: false,
    funFact: "Each curved S-trunk takes over 4 years of gentle training before reaching your desk.",
    description: "Hand-pruned miniature canopy perched atop dramatic exposed roots in a calm ceramic dish.",
    artKey: "bonsai",
    palette: { bg: "#E9EFE6", bgDark: "#172820", leaf: "#2A6337", leafDark: "#173E20", accent: "#C6FF3D", pot: "#2D3A34" },
    reviews: [
      r("Pranav Joshi", "Bengaluru", 5, "1 month ago", "Instant calm on my WFH desk. Came with tiny pruning guide.", "rev-bn1")
    ]
  },
  {
    id: "lucky-bamboo-tower",
    name: "Lucky Bamboo 3-Tier",
    scientificName: "Dracaena sanderiana",
    category: "Trending Plants",
    tags: ["water plant", "desk", "gift", "feng shui", "beginner"],
    regionId: "eastasia",
    origin: "East Asia / Cameroon",
    price: 399,
    originalPrice: 599,
    discountPct: 33,
    rating: 4.8,
    reviewsCount: 688,
    stock: 46,
    sunlight: "Low",
    watering: "Frequent",
    waterEveryDays: 7,
    petSafe: false,
    roomTypes: ["Desk", "Living Room", "Bedroom"],
    soil: "Grows hydroponically in filtered water & pebbles",
    fertilizer: "2 drops bamboo liquid food monthly",
    tempRange: "18\xB0C \u2013 34\xB0C",
    difficulty: "Beginner",
    hasFlowers: false,
    funFact: "A 3-tier arrangement traditionally celebrates happiness, health, and longevity.",
    description: "Zero soil mess! Refreshing lime-green braided stalks nested in smooth river pebbles.",
    artKey: "bamboo",
    palette: { bg: "#EBF4E2", bgDark: "#162B1D", leaf: "#53993E", leafDark: "#2E6222", accent: "#C6FF3D", pot: "#E9E2D4" },
    reviews: [
      r("Shreya Sen", "Kolkata", 5, "4 days ago", "Super neat for office desks with zero soil spills.", "rev-lb1")
    ]
  },
  {
    id: "hibiscus-sunset-bloom",
    name: "Sunset Tropical Hibiscus",
    scientificName: "Hibiscus rosa-sinensis",
    category: "Seasonal Offers",
    tags: ["offer", "balcony", "blooms", "pet safe", "indian fave"],
    regionId: "himalaya",
    origin: "South Asia & Pacific",
    price: 329,
    originalPrice: 549,
    discountPct: 40,
    rating: 4.8,
    reviewsCount: 312,
    stock: 24,
    sunlight: "Full Sun",
    watering: "Frequent",
    waterEveryDays: 2,
    petSafe: true,
    roomTypes: ["Balcony"],
    soil: "Rich garden loam + vermicompost",
    fertilizer: "Banana-peel tea or potash feed bi-weekly",
    tempRange: "18\xB0C \u2013 38\xB0C",
    difficulty: "Easy",
    hasFlowers: true,
    funFact: "Individual petals open wide at sunrise and curl softly asleep after dusk.",
    description: "Vibrant sunset-pink saucer petals bursting non-stop across sunny Indian balconies. Seasonal offer pick!",
    artKey: "hibiscus",
    palette: { bg: "#FCEAEF", bgDark: "#2D1A23", leaf: "#2E6E3B", leafDark: "#194523", accent: "#FF7FA8", pot: "#C97B55" },
    reviews: [
      r("Lakshmi Nair", "Thiruvananthapuram", 5, "1 week ago", "Three huge sunset pink blooms already opened!", "rev-hb1")
    ]
  },
  {
    id: "mogra-jasmine",
    name: "Fragrant Mogra Jasmine",
    scientificName: "Jasminum sambac",
    category: "Seasonal Offers",
    tags: ["offer", "scented", "evening bloom", "pet safe", "balcony"],
    regionId: "himalaya",
    origin: "India & Foothills of Himalayas",
    price: 279,
    originalPrice: 499,
    discountPct: 44,
    rating: 4.9,
    reviewsCount: 519,
    stock: 33,
    sunlight: "Full Sun",
    watering: "Moderate",
    waterEveryDays: 3,
    petSafe: true,
    roomTypes: ["Balcony"],
    soil: "Loamy organic mix with good drainage",
    fertilizer: "Compost feed every 3 weeks",
    tempRange: "18\xB0C \u2013 36\xB0C",
    difficulty: "Easy",
    hasFlowers: true,
    funFact: "Releases its strongest perfume at twilight to invite night-flying moths.",
    description: "Iconic ivory double-petal blossoms that turn warm summer evenings into nostalgic garden memories.",
    artKey: "jasmine",
    palette: { bg: "#EDF3EA", bgDark: "#192B21", leaf: "#2E703E", leafDark: "#184423", accent: "#F7F3EA", pot: "#C8B6FF" },
    reviews: [
      r("Radhika Sharma", "Varanasi", 5, "5 days ago", "Pure nostalgia in a clay pot. Blooms every evening!", "rev-jm1")
    ]
  },
  {
    id: "marigold-genda-bundle",
    name: "Festive Marigold Trio",
    scientificName: "Tagetes erecta",
    category: "Seasonal Offers",
    tags: ["offer", "pest repellent", "pet safe", "balcony", "bright"],
    regionId: "desert",
    origin: "Mexico & Naturalised in India",
    price: 249,
    originalPrice: 449,
    discountPct: 45,
    rating: 4.8,
    reviewsCount: 472,
    stock: 40,
    sunlight: "Full Sun",
    watering: "Moderate",
    waterEveryDays: 3,
    petSafe: true,
    roomTypes: ["Balcony", "Kitchen"],
    soil: "All-purpose sunny potting soil",
    fertilizer: "Light compost every month",
    tempRange: "16\xB0C \u2013 38\xB0C",
    difficulty: "Beginner",
    hasFlowers: true,
    funFact: "Marigolds naturally repel aphids and mosquitoes from neighbouring herbs.",
    description: "Cheerful pom-pom blooms built for balconies, festive corners, and natural companion bug protection.",
    artKey: "marigold",
    palette: { bg: "#FBF1E1", bgDark: "#2B2214", leaf: "#387039", leafDark: "#1E4421", accent: "#FF9B42", pot: "#C97B55" },
    reviews: [
      r("Harsh Verma", "Bhopal", 5, "2 days ago", "So bright and cheerful! Zero aphids near my basil now.", "rev-mg1")
    ]
  },
  {
    id: "supari-areca-palm",
    name: "Supari (Areca Nut Palm)",
    scientificName: "Areca catechu",
    category: "Orchard & Palms",
    tags: ["supari", "betel nut", "palm", "bengal", "orchard", "outdoor"],
    regionId: "himalaya",
    origin: "West Bengal & Coastal India",
    price: 249,
    originalPrice: 399,
    discountPct: 38,
    rating: 4.9,
    reviewsCount: 318,
    stock: 45,
    sunlight: "Full Sun",
    watering: "Moderate",
    waterEveryDays: 3,
    petSafe: true,
    roomTypes: ["Balcony"],
    soil: "Moist loamy alluvial soil with good drainage",
    fertilizer: "Organic cow-dung compost every 6 weeks",
    tempRange: "20\xB0C \u2013 38\xB0C",
    difficulty: "Easy",
    hasFlowers: false,
    funFact: "Supari palms grow tall and graceful in rows, creating cool natural breeze corridors around village homes.",
    description: "Healthy nursery-raised Supari sapling straight from Raghurampur soil. Fast-establishing ringed trunk and bright green feathered fronds.",
    artKey: "palm_supari",
    palette: { bg: "#EBF3E3", bgDark: "#15291C", leaf: "#3A8242", leafDark: "#1F5227", accent: "#F4A236", pot: "#B97856" },
    reviews: [
      r("Subrata Das", "Midnapore", 5, "1 week ago", "Very strong healthy roots and fresh green shoots!", "rev-sup1")
    ]
  },
  {
    id: "assam-supari",
    name: "Assam Supari (Heritage Tall)",
    scientificName: "Areca catechu var. assamica",
    category: "Orchard & Palms",
    tags: ["assam supari", "supari", "tall", "high yield", "palm"],
    regionId: "himalaya",
    origin: "Assam & Northeast India",
    price: 299,
    originalPrice: 449,
    discountPct: 33,
    rating: 4.9,
    reviewsCount: 241,
    stock: 36,
    sunlight: "Full Sun",
    watering: "Frequent",
    waterEveryDays: 2,
    petSafe: true,
    roomTypes: ["Balcony"],
    soil: "Rich acidic-loam mix with vermicompost",
    fertilizer: "Neem cake + balanced organic feed quarterly",
    tempRange: "18\xB0C \u2013 36\xB0C",
    difficulty: "Easy",
    hasFlowers: false,
    funFact: "Assam Supari (Tamul) is prized for its vigorous tall stems and dense hanging nut bunches.",
    description: "Authentic Assam Supari planting sapling celebrated across Eastern India for heavy clusters and monsoon resilience.",
    artKey: "palm_supari",
    palette: { bg: "#E7F2E6", bgDark: "#132B1D", leaf: "#2A7A42", leafDark: "#174A26", accent: "#E88B2E", pot: "#C47D55" },
    reviews: [
      r("Ritu Roy", "Guwahati", 5, "6 days ago", "Pure Assam variety\u2014already pushing a new spear leaf!", "rev-asup1")
    ]
  },
  {
    id: "coconut-tree",
    name: "Coconut Tree (Classic Tall)",
    scientificName: "Cocos nucifera",
    category: "Orchard & Palms",
    tags: ["coconut", "narikel", "palm", "tree", "coastal", "fruit"],
    regionId: "himalaya",
    origin: "Coastal Bengal & South India",
    price: 399,
    originalPrice: 599,
    discountPct: 33,
    rating: 4.8,
    reviewsCount: 410,
    stock: 28,
    sunlight: "Full Sun",
    watering: "Moderate",
    waterEveryDays: 3,
    petSafe: true,
    roomTypes: ["Balcony"],
    soil: "Sandy loam enriched with compost and salt-balanced humus",
    fertilizer: "Organic palm mix twice a season",
    tempRange: "22\xB0C \u2013 38\xB0C",
    difficulty: "Easy",
    hasFlowers: false,
    funFact: "Every single part of the coconut palm\u2014water, kernel, husk, frond, and shell\u2014serves everyday life.",
    description: "Sturdy young coconut tree sapling ready for sunny yards, farm edges, or spacious rooftop planters.",
    artKey: "coconut",
    palette: { bg: "#E9F2E4", bgDark: "#162A1D", leaf: "#337D3B", leafDark: "#1E4F24", accent: "#8CC63F", pot: "#A66F4C" },
    reviews: [
      r("Arindam Pal", "Tamluk", 5, "2 weeks ago", "Thick healthy base nut and crisp upright fronds.", "rev-coc1")
    ]
  },
  {
    id: "govardhan-coconut",
    name: "Govardhan Coconut (Dwarf Sweet)",
    scientificName: "Cocos nucifera (Dwarf)",
    category: "Orchard & Palms",
    tags: ["govardhan coconut", "coconut", "dwarf", "sweet water", "early fruiting"],
    regionId: "himalaya",
    origin: "Eastern & Coastal India",
    price: 549,
    originalPrice: 799,
    discountPct: 31,
    rating: 4.9,
    reviewsCount: 192,
    stock: 19,
    sunlight: "Full Sun",
    watering: "Moderate",
    waterEveryDays: 3,
    petSafe: true,
    roomTypes: ["Balcony"],
    soil: "Well-draining fertile sandy loam + cocopeat",
    fertilizer: "Potash-rich organic manure every 2 months",
    tempRange: "21\xB0C \u2013 38\xB0C",
    difficulty: "Easy",
    hasFlowers: false,
    funFact: "Dwarf sweet coconut varieties begin fruiting much earlier and closer to arm\u2019s reach than tall heritage palms.",
    description: "Compact Govardhan Coconut sapling loved for ultra-sweet tender coconut water and neat courtyard height.",
    artKey: "coconut",
    palette: { bg: "#EEF4DE", bgDark: "#192A19", leaf: "#428A38", leafDark: "#23541E", accent: "#C6FF3D", pot: "#C27A52" },
    reviews: [
      r("Biplab Jana", "Kharagpur", 5, "5 days ago", "Super neat dwarf coconut sapling\u2014packed carefully in moss!", "rev-gvc1")
    ]
  },
  {
    id: "tropical-coconut",
    name: "Tropical Coconut (Coastal Hybrid)",
    scientificName: "Cocos nucifera (Hybrid)",
    category: "Orchard & Palms",
    tags: ["tropical coconut", "coconut", "hybrid", "lush", "sun lover"],
    regionId: "sea",
    origin: "Tropical Coastal Belt",
    price: 499,
    originalPrice: 749,
    discountPct: 33,
    rating: 4.8,
    reviewsCount: 168,
    stock: 22,
    sunlight: "Full Sun",
    watering: "Moderate",
    waterEveryDays: 3,
    petSafe: true,
    roomTypes: ["Balcony"],
    soil: "Aerated sandy soil with organic mulch",
    fertilizer: "Liquid seaweed & compost every 6 weeks",
    tempRange: "22\xB0C \u2013 40\xB0C",
    difficulty: "Easy",
    hasFlowers: false,
    funFact: "Hybrids combine the sweet tender water of dwarf palms with the wind-hardy trunk of coastal giants.",
    description: "Vigorous Tropical Coconut hybrid bursting with sweeping fronds and strong drought tolerance once settled.",
    artKey: "coconut",
    palette: { bg: "#E3F2EE", bgDark: "#122826", leaf: "#2E7D55", leafDark: "#184A32", accent: "#FFD166", pot: "#B5734E" },
    reviews: [
      r("Dipika Sen", "Digha", 5, "10 days ago", "Loves sea breeze and full sun\u2014grew noticeably in 3 weeks!", "rev-trc1")
    ]
  },
  {
    id: "mango-tree",
    name: "Mango Tree (Himsagar Grafted)",
    scientificName: "Mangifera indica",
    category: "Orchard & Palms",
    tags: ["mango", "aam", "himsagar", "grafted", "fruit tree", "bengal"],
    regionId: "himalaya",
    origin: "West Bengal, India",
    price: 449,
    originalPrice: 699,
    discountPct: 36,
    rating: 4.9,
    reviewsCount: 534,
    stock: 30,
    sunlight: "Full Sun",
    watering: "Moderate",
    waterEveryDays: 4,
    petSafe: true,
    roomTypes: ["Balcony"],
    soil: "Deep fertile loam with compost & neem cake",
    fertilizer: "Organic fruit-tree manure pre-monsoon & winter",
    tempRange: "20\xB0C \u2013 40\xB0C",
    difficulty: "Easy",
    hasFlowers: true,
    funFact: "Himsagar mangoes are famously fibre-free and scented with sweet honey notes.",
    description: "Sturdy grafted mango sapling raised for fast flowering and sunny home terraces or courtyard gardens.",
    artKey: "mango",
    palette: { bg: "#FAF2E1", bgDark: "#262114", leaf: "#2E7037", leafDark: "#1A4520", accent: "#FFB703", pot: "#C97B55" },
    reviews: [
      r("Sourav Ghosh", "Kolkata", 5, "4 days ago", "Clean strong graft joint and glossy copper-green baby leaves!", "rev-mgtr1")
    ]
  },
  {
    id: "lemon-tree",
    name: "Lemon Tree (Kagzi Nimbu)",
    scientificName: "Citrus aurantiifolia",
    category: "Orchard & Palms",
    tags: ["lemon", "nimbu", "citrus", "grafted", "fruit tree", "balcony"],
    regionId: "himalaya",
    origin: "India",
    price: 349,
    originalPrice: 549,
    discountPct: 36,
    rating: 4.9,
    reviewsCount: 476,
    stock: 38,
    sunlight: "Full Sun",
    watering: "Moderate",
    waterEveryDays: 3,
    petSafe: false,
    roomTypes: ["Balcony", "Kitchen"],
    soil: "Well-draining citrus loam + bone meal/compost",
    fertilizer: "Citrus micronutrient feed every 4 weeks",
    tempRange: "16\xB0C \u2013 38\xB0C",
    difficulty: "Easy",
    hasFlowers: true,
    funFact: "Citrus leaves smell like fresh lemonade when gently rubbed between your fingers.",
    description: "All-season Kagzi Nimbu sapling bursting with white fragrant blossoms and thin-skinned juicy lemons.",
    artKey: "lemon",
    palette: { bg: "#F8F6DC", bgDark: "#262714", leaf: "#2F7A3E", leafDark: "#1B4B24", accent: "#FFE047", pot: "#C87E56" },
    reviews: [
      r("Priya Mondal", "Howrah", 5, "3 days ago", "Arrived with tiny flower buds and smells incredible!", "rev-lm1")
    ]
  },
  {
    id: "guava-tree",
    name: "Guava Tree (Baruipur Amrud)",
    scientificName: "Psidium guajava",
    category: "Orchard & Palms",
    tags: ["guava", "amrud", "peyara", "fruit tree", "hardy"],
    regionId: "himalaya",
    origin: "West Bengal, India",
    price: 329,
    originalPrice: 499,
    discountPct: 34,
    rating: 4.8,
    reviewsCount: 289,
    stock: 27,
    sunlight: "Full Sun",
    watering: "Moderate",
    waterEveryDays: 3,
    petSafe: true,
    roomTypes: ["Balcony"],
    soil: "Rich loamy soil with vermicompost",
    fertilizer: "Organic compost every 6 weeks",
    tempRange: "16\xB0C \u2013 40\xB0C",
    difficulty: "Easy",
    hasFlowers: true,
    funFact: "A single crisp guava packs more vitamin C than two oranges.",
    description: "Beloved Bengal Peyara sapling that thrives in large rooftop drums or backyard beds with year-round vigour.",
    artKey: "guava",
    palette: { bg: "#EAF4E4", bgDark: "#17291A", leaf: "#3A7B40", leafDark: "#214E26", accent: "#FF9EAA", pot: "#C97B55" },
    reviews: [
      r("Mitali Dey", "Asansol", 5, "2 weeks ago", "Healthy branching plant\u2014already settling great on our roof.", "rev-gv1")
    ]
  },
  {
    id: "mosambi-tree",
    name: "Sweet Lime (Mosambi)",
    scientificName: "Citrus limetta",
    category: "Orchard & Palms",
    tags: ["mosambi", "sweet lime", "citrus", "juice", "fruit tree"],
    regionId: "himalaya",
    origin: "South & Eastern India",
    price: 379,
    originalPrice: 599,
    discountPct: 37,
    rating: 4.8,
    reviewsCount: 194,
    stock: 21,
    sunlight: "Full Sun",
    watering: "Moderate",
    waterEveryDays: 3,
    petSafe: false,
    roomTypes: ["Balcony"],
    soil: "Aerated loamy citrus mix",
    fertilizer: "Citrus feed + compost monthly in summer",
    tempRange: "16\xB0C \u2013 38\xB0C",
    difficulty: "Easy",
    hasFlowers: true,
    funFact: "Mosambi blossoms perfume entire gardens at dusk with crisp neroli sweetness.",
    description: "Grafted sweet lime sapling ready for sunny terraces, producing refreshing low-acid citrus fruit.",
    artKey: "lemon",
    palette: { bg: "#F0F6DF", bgDark: "#1C2916", leaf: "#347A3C", leafDark: "#1D4D23", accent: "#C6FF3D", pot: "#BC7751" },
    reviews: [
      r("Rajesh Kumar", "Siliguri", 5, "8 days ago", "Fresh green leaves and sturdy grafted stem.", "rev-ms1")
    ]
  }
];

// server/catalog.ts
var VALID_POT_STYLES = new Set(POT_OPTIONS.map((p) => p.style));
var PLANT_MAP = new Map(PLANTS.map((p) => [p.id, p]));
var POT_EXTRA_MAP = new Map(POT_OPTIONS.map((p) => [p.style, p.extra]));
var FREE_SHIPPING_THRESHOLD = 999;
var STANDARD_DELIVERY_FEE = 79;
function calculateAuthoritativeQuote(rawItems, rawCoupon) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { ok: false, error: "Cart is empty." };
  }
  if (rawItems.length > 50) {
    return { ok: false, error: "Maximum 50 distinct items allowed per order." };
  }
  const verifiedItems = [];
  let mrpTotal = 0;
  let subtotal = 0;
  for (const entry of rawItems) {
    if (!entry || typeof entry !== "object") {
      return { ok: false, error: "Invalid cart item payload." };
    }
    const { plantId, potStyle, quantity } = entry;
    if (typeof plantId !== "string" || !PLANT_MAP.has(plantId)) {
      return { ok: false, error: "One or more plants were not found in the catalog." };
    }
    if (typeof potStyle !== "string" || !VALID_POT_STYLES.has(potStyle)) {
      return { ok: false, error: "Invalid pot style selected." };
    }
    const qty = typeof quantity === "number" ? Math.floor(quantity) : NaN;
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
      return { ok: false, error: "Item quantity must be an integer between 1 and 50." };
    }
    const plant = PLANT_MAP.get(plantId);
    const potExtra = POT_EXTRA_MAP.get(potStyle) ?? 0;
    if (plant.stock < qty) {
      return {
        ok: false,
        error: plant.stock <= 0 ? `${plant.name} is currently out of stock.` : `Only ${plant.stock} unit(s) of ${plant.name} left in stock.`
      };
    }
    const unitPrice = plant.price + potExtra;
    const mrpUnitPrice = plant.originalPrice + potExtra;
    const lineTotal = unitPrice * qty;
    mrpTotal += mrpUnitPrice * qty;
    subtotal += lineTotal;
    verifiedItems.push({
      plantId: plant.id,
      name: plant.name,
      potStyle,
      quantity: qty,
      unitPrice,
      mrpUnitPrice,
      lineTotal,
      inStock: plant.stock >= qty,
      availableStock: plant.stock
    });
  }
  const productDiscount = Math.max(0, mrpTotal - subtotal);
  let couponCode = null;
  let couponDiscount = 0;
  let couponMessage = null;
  if (typeof rawCoupon === "string" && rawCoupon.trim().length > 0) {
    const normalized = rawCoupon.trim().toUpperCase().slice(0, 32);
    const coupon = COUPONS.find((c) => c.code === normalized);
    if (!coupon) {
      couponMessage = "Unknown coupon code. Try FIRSTLEAF, BLOOM15, or JUNGLE200.";
    } else if (subtotal < coupon.minCart) {
      couponMessage = `Add \u20B9${(coupon.minCart - subtotal).toLocaleString("en-IN")} more to unlock ${coupon.code}.`;
    } else {
      couponCode = coupon.code;
      couponDiscount = coupon.type === "percent" ? Math.round(subtotal * coupon.value / 100) : coupon.value;
      couponDiscount = Math.min(couponDiscount, subtotal);
      couponMessage = `${coupon.code} applied (saved \u20B9${couponDiscount.toLocaleString("en-IN")}).`;
    }
  }
  const deliveryFee = subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_DELIVERY_FEE;
  const grandTotal = Math.max(0, subtotal - couponDiscount + deliveryFee);
  return {
    ok: true,
    quote: {
      items: verifiedItems,
      mrpTotal,
      subtotal,
      productDiscount,
      couponCode,
      couponDiscount,
      couponMessage,
      deliveryFee,
      grandTotal,
      freeShippingThreshold: FREE_SHIPPING_THRESHOLD
    }
  };
}
var PIN_ZONES = {
  "1": { zone: "North India (Delhi NCR, PB, HR, HP, J&K)", etaDays: "3\u20135 days", cod: true },
  "2": { zone: "North-Central India (UP, UK)", etaDays: "3\u20135 days", cod: true },
  "3": { zone: "Western India (RJ, GJ)", etaDays: "4\u20136 days", cod: true },
  "4": { zone: "West-Central India (MH, GA, MP, CG)", etaDays: "3\u20135 days", cod: true },
  "5": { zone: "South-Central India (AP, TS, KA)", etaDays: "3\u20135 days", cod: true },
  "6": { zone: "Southern India (TN, KL, PY)", etaDays: "3\u20135 days", cod: true },
  "7": { zone: "Eastern India (WB, OD, AS, NE)", etaDays: "2\u20134 days", cod: true },
  "8": { zone: "East-Central India (BR, JH)", etaDays: "3\u20134 days", cod: true },
  "9": { zone: "Army Postal Service (APS)", etaDays: "5\u20137 days", cod: false }
};
function lookupIndianPincode(rawPin) {
  const pincode = rawPin.trim();
  if (!/^[1-9]\d{5}$/.test(pincode)) {
    return {
      pincode,
      serviceable: false,
      zone: "Invalid",
      etaDays: "\u2014",
      codAvailable: false,
      message: "Enter a valid 6-digit Indian pincode (e.g. 721101 or 560001)."
    };
  }
  if (pincode.startsWith("721")) {
    return {
      pincode,
      serviceable: true,
      zone: "Local Raghurampur Nursery Zone (West Bengal)",
      etaDays: "1\u20132 days",
      codAvailable: true,
      message: `Express nursery delivery to ${pincode} in 1\u20132 days \xB7 Cash on Delivery available`
    };
  }
  if (pincode.startsWith("700") || pincode.startsWith("711") || pincode.startsWith("712") || pincode.startsWith("713")) {
    return {
      pincode,
      serviceable: true,
      zone: "Kolkata & South Bengal Priority Zone",
      etaDays: "2\u20133 days",
      codAvailable: true,
      message: `Priority moss-wrapped delivery to ${pincode} in 2\u20133 days \xB7 Cash on Delivery available`
    };
  }
  const info = PIN_ZONES[pincode[0]];
  if (!info) {
    return {
      pincode,
      serviceable: false,
      zone: "Unsupported",
      etaDays: "\u2014",
      codAvailable: false,
      message: `Delivery to ${pincode} is not currently available.`
    };
  }
  return {
    pincode,
    serviceable: true,
    zone: info.zone,
    etaDays: info.etaDays,
    codAvailable: info.cod,
    message: `Moss-wrapped delivery to ${pincode} in ${info.etaDays} \xB7 ${info.cod ? "Cash on Delivery available" : "Prepaid orders only"}`
  };
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var PORT = Number(process.env.PORT || 3e3);
var IS_PROD = process.env.NODE_ENV === "production";
var QUOTE_SECRET = process.env.QUOTE_SIGNING_SECRET || crypto.randomBytes(32).toString("hex");
var RAZORPAY_KEY_ID = (process.env.RAZORPAY_KEY_ID || "").trim();
var RAZORPAY_KEY_SECRET = (process.env.RAZORPAY_KEY_SECRET || "").trim();
var RAZORPAY_CONFIGURED = Boolean(RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET);
var QUOTE_TTL_MS = 15 * 60 * 1e3;
function safeStr(val, maxLen) {
  if (typeof val !== "string") return "";
  return val.replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, maxLen);
}
function signQuotePayload(payload) {
  const canonical = JSON.stringify({
    items: payload.items,
    couponCode: payload.couponCode,
    grandTotal: payload.grandTotal,
    expiresAt: payload.expiresAt
  });
  return crypto.createHmac("sha256", QUOTE_SECRET).update(canonical).digest("hex");
}
function timingSafeHexEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length || a.length === 0) {
    return false;
  }
  try {
    return crypto.timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
  } catch {
    return false;
  }
}
function generateServerOrderCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(8);
  const suffix = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
  return `PB-${suffix}`;
}
var rateBuckets = /* @__PURE__ */ new Map();
function rateLimit(maxRequests, windowMs) {
  return (req, res, next) => {
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    const hits = (rateBuckets.get(key) ?? []).filter((t) => now - t < windowMs);
    if (hits.length >= maxRequests) {
      res.setHeader("Retry-After", String(Math.ceil(windowMs / 1e3)));
      res.status(429).json({ error: "Too many requests. Please try again in a moment." });
      return;
    }
    hits.push(now);
    rateBuckets.set(key, hits);
    if (rateBuckets.size > 5e3) {
      for (const [k, arr] of rateBuckets.entries()) {
        if (arr.every((t) => now - t >= windowMs)) rateBuckets.delete(k);
      }
    }
    next();
  };
}
async function startServer() {
  const app = express();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(express.json({ limit: "64kb" }));
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), geolocation=(), microphone=(self), payment=()");
    next();
  });
  app.get("/api/health", rateLimit(60, 6e4), (_req, res) => {
    res.json({
      ok: true,
      razorpayConfigured: RAZORPAY_CONFIGURED,
      paymentMode: RAZORPAY_CONFIGURED ? "razorpay-test" : "demo-test"
    });
  });
  app.get("/api/pincode/:code", rateLimit(60, 6e4), (req, res) => {
    const code = safeStr(String(req.params.code ?? ""), 10);
    const result = lookupIndianPincode(code);
    res.status(result.serviceable || code.length === 6 ? 200 : 400).json(result);
  });
  app.post("/api/pricing/quote", rateLimit(40, 6e4), (req, res) => {
    const { items, couponCode } = req.body ?? {};
    const computed = calculateAuthoritativeQuote(items, couponCode);
    if (!computed.ok) {
      res.status(400).json({ error: computed.error });
      return;
    }
    const expiresAt = Date.now() + QUOTE_TTL_MS;
    const signature = signQuotePayload({
      items: computed.quote.items.map((i) => ({
        plantId: i.plantId,
        potStyle: i.potStyle,
        quantity: i.quantity
      })),
      couponCode: computed.quote.couponCode,
      grandTotal: computed.quote.grandTotal,
      expiresAt
    });
    res.json({
      ...computed.quote,
      quoteExpiresAt: expiresAt,
      quoteSignature: signature
    });
  });
  app.post("/api/orders/verify", rateLimit(15, 6e4), (req, res) => {
    const body = req.body ?? {};
    const computed = calculateAuthoritativeQuote(body.items, body.couponCode);
    if (!computed.ok) {
      res.status(400).json({ error: computed.error });
      return;
    }
    const paymentMethod = safeStr(body.paymentMethod, 10);
    if (!["UPI", "Card", "COD"].includes(paymentMethod)) {
      res.status(400).json({ error: "Invalid payment method." });
      return;
    }
    const rawAddr = body.address ?? {};
    const fullName = safeStr(rawAddr.fullName, 80);
    const phone = safeStr(rawAddr.phone, 20);
    const pincode = safeStr(rawAddr.pincode, 6);
    const city = safeStr(rawAddr.city, 100);
    const street = safeStr(rawAddr.street, 200);
    if (!fullName || phone.length < 6 || !city || !street) {
      res.status(400).json({ error: "Please complete all delivery address fields." });
      return;
    }
    const pinInfo = lookupIndianPincode(pincode);
    if (!pinInfo.serviceable) {
      res.status(400).json({ error: pinInfo.message });
      return;
    }
    if (paymentMethod === "COD" && !pinInfo.codAvailable) {
      res.status(400).json({ error: `Cash on Delivery is unavailable for ${pincode}.` });
      return;
    }
    if (typeof body.quoteSignature === "string" && typeof body.quoteExpiresAt === "number") {
      const expiresAt = body.quoteExpiresAt;
      if (Date.now() > expiresAt) {
        res.status(409).json({ error: "Your price quote expired. Please review totals and try again." });
        return;
      }
      const expected = signQuotePayload({
        items: computed.quote.items.map((i) => ({
          plantId: i.plantId,
          potStyle: i.potStyle,
          quantity: i.quantity
        })),
        couponCode: computed.quote.couponCode,
        grandTotal: computed.quote.grandTotal,
        expiresAt
      });
      if (!timingSafeHexEqual(expected, body.quoteSignature)) {
        res.status(409).json({ error: "Cart pricing mismatch detected. Totals have been refreshed." });
        return;
      }
    }
    const orderId = generateServerOrderCode();
    res.json({
      verified: true,
      mode: RAZORPAY_CONFIGURED ? "razorpay-test" : "demo-test",
      orderId,
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      quote: computed.quote,
      address: { fullName, phone, pincode, city, street },
      paymentMethod,
      deliveryEstimate: pinInfo.etaDays
    });
  });
  app.post("/api/payments/razorpay/order", rateLimit(15, 6e4), async (req, res) => {
    const body = req.body ?? {};
    const computed = calculateAuthoritativeQuote(body.items, body.couponCode);
    if (!computed.ok) {
      res.status(400).json({ error: computed.error });
      return;
    }
    if (!RAZORPAY_CONFIGURED) {
      res.json({
        configured: false,
        mode: "demo-test",
        amountPaise: computed.quote.grandTotal * 100,
        currency: "INR",
        message: "Razorpay test keys are not configured. Continuing in explicit demo/test mode."
      });
      return;
    }
    try {
      const authHeader = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString("base64");
      const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          Authorization: `Basic ${authHeader}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          amount: computed.quote.grandTotal * 100,
          currency: "INR",
          receipt: generateServerOrderCode()
        })
      });
      if (!rzpRes.ok) {
        console.error("[razorpay] order create failed:", rzpRes.status);
        res.status(502).json({ error: "Payment gateway could not create a test order." });
        return;
      }
      const data = await rzpRes.json();
      res.json({
        configured: true,
        mode: "razorpay-test",
        keyId: RAZORPAY_KEY_ID,
        razorpayOrderId: data.id,
        amountPaise: data.amount,
        currency: data.currency
      });
    } catch (err) {
      console.error("[razorpay] order exception:", err instanceof Error ? err.message : "unknown");
      res.status(502).json({ error: "Unable to reach Razorpay test API right now." });
    }
  });
  app.post("/api/payments/razorpay/verify", rateLimit(15, 6e4), (req, res) => {
    if (!RAZORPAY_CONFIGURED) {
      res.status(400).json({ error: "Razorpay keys are not configured on this server." });
      return;
    }
    const body = req.body ?? {};
    const orderId = safeStr(body.razorpay_order_id, 128);
    const paymentId = safeStr(body.razorpay_payment_id, 128);
    const signature = safeStr(body.razorpay_signature, 256);
    if (!orderId || !paymentId || !signature) {
      res.status(400).json({ error: "Missing payment verification fields." });
      return;
    }
    const expected = crypto.createHmac("sha256", RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest("hex");
    if (!timingSafeHexEqual(expected, signature)) {
      res.status(400).json({ verified: false, error: "Payment signature verification failed." });
      return;
    }
    res.json({ verified: true, orderId, paymentId });
  });
  app.post("/api/client-error", rateLimit(20, 6e4), (req, res) => {
    const body = req.body ?? {};
    const event = safeStr(body.event, 80) || "client_error";
    const message = safeStr(body.message, 400);
    if (message) {
      console.warn(
        JSON.stringify({
          level: "warn",
          source: "client",
          event,
          message,
          ts: (/* @__PURE__ */ new Date()).toISOString()
        })
      );
    }
    res.status(204).end();
  });
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API route not found." });
  });
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((_req, res) => {
        res.sendFile(path.resolve(distDir, "index.html"));
      });
    }
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Planet Bloom server listening on http://localhost:${PORT} (${IS_PROD ? "prod" : "dev"})`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start Planet Bloom server:", err);
  process.exit(1);
});

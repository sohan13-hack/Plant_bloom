import { DiagnosisEntry } from '../types';

export const DIAGNOSIS_DB: DiagnosisEntry[] = [
  {
    id: 'yellow-leaves',
    label: 'Yellowing Leaves (Chlorosis)',
    chipLabel: 'Yellow leaves',
    keywords: ['yellow', 'yellowing', 'pale', 'chlorosis', 'overwater', 'soggy'],
    severity: 'Moderate',
    summary: 'Most commonly caused by overwatering, compacted soil suffocating roots, or a gentle nutrient dip.',
    causes: [
      'Watering before the top 2 inches of soil dry out',
      'Blocked drainage hole causing stagnant moisture',
      'Low light slowing evaporation and leaf energy',
      'Nitrogen or iron deficiency in older soil',
    ],
    remedies: [
      'Press your finger 2 inches deep—pause watering if the soil still feels cool or damp.',
      'Check and clear the saucer and drainage hole so excess water escapes freely.',
      'Snip fully yellow leaves cleanly near the stem so energy shifts to new shoots.',
      'Refresh with diluted liquid organic fertilizer once the pot dries halfway.',
    ],
    prevention: [
      'Follow a finger-check habit rather than a strict calendar date.',
      'Switch dense garden clay to an airy mix with 25% perlite or cocopeat.',
      'Rotate your pot a quarter-turn weekly for even light.',
    ],
    recommendedPlantIds: ['snake-plant-laurentii', 'zz-raven-plant'],
    doctorQuote: 'No panic! Nine times out of ten, pausing the watering can saves the day.',
  },
  {
    id: 'brown-tips',
    label: 'Crispy Brown Tips & Edges',
    chipLabel: 'Brown tips',
    keywords: ['brown', 'crispy', 'dry', 'tips', 'edges', 'burnt', 'scorch', 'crunchy'],
    severity: 'Mild',
    summary: 'Usually points to dry indoor air, harsh direct sun rays, or mineral buildup from hard tap water.',
    causes: [
      'Low indoor humidity from AC or ceiling fans',
      'Harsh afternoon sun scorching sensitive leaf tips',
      'Salts/chlorine accumulating in tap water',
      'Underwatering cycles letting the root ball shrink',
    ],
    remedies: [
      'Trim only the dry brown triangle cleanly with sanitised scissors following the leaf curve.',
      'Switch to filtered, RO-blend, or overnight-rested tap water.',
      'Group humidity-loving plants together or rest the pot on a wet pebble tray.',
      'Pull foliage 2 feet back from harsh west-facing glass.',
    ],
    prevention: [
      'Flush potting soil once every 2 months with lukewarm water until it runs clear.',
      'Keep tropical leaves away from direct AC vent drafts.',
    ],
    recommendedPlantIds: ['boston-fern', 'calathea-orbifolia'],
    doctorQuote: 'A pebble tray and a splash of rested water work like spa day mist.',
  },
  {
    id: 'pests',
    label: 'Tiny Pests, Webs or Sticky Spots',
    chipLabel: 'Pests',
    keywords: ['bug', 'bugs', 'pest', 'pests', 'white', 'cotton', 'mealy', 'spider', 'mite', 'aphid', 'gnat', 'web', 'sticky', 'insect'],
    severity: 'Urgent',
    summary: 'Common indoor visitors like mealybugs, spider mites, fungus gnats, or aphids love sheltered undersides.',
    causes: [
      'Dry dusty leaves encouraging spider mites',
      'Damp top soil attracting tiny fungus gnats',
      'New unquarantined plants introducing hitchhikers',
    ],
    remedies: [
      'Move the affected plant away from neighbours immediately for 10–14 days.',
      'Wipe stems and leaf undersides with a soft cloth dipped in mild diluted soap water.',
      'Spray cold-pressed neem oil solution (5 ml neem + 2 drops mild soap in 1L water) at dusk.',
      'Repeat gentle neem spraying every 5 days for 3 rounds to break the cycle.',
    ],
    prevention: [
      'Shower or wipe dusty leaves monthly.',
      'Let the top inch of soil dry completely between drinks to deter gnats.',
    ],
    recommendedPlantIds: ['marigold-genda-bundle', 'rosemary-herb'],
    doctorQuote: 'Neem spray at sunset + a quick quarantine keeps the whole jungle safe!',
  },
  {
    id: 'drooping',
    label: 'Drooping or Wilting Stems',
    chipLabel: 'Drooping',
    keywords: ['droop', 'drooping', 'wilt', 'wilting', 'limp', 'floppy', 'sad', 'hanging down'],
    severity: 'Moderate',
    summary: 'Wilting can mean two opposites: very thirsty dry soil OR soggy waterlogged roots unable to drink.',
    causes: [
      'Bone-dry potting mix pulling away from the pot rim',
      'Root rot preventing water absorption even when wet',
      'Sudden heatwave, AC blast, or repotting shock',
    ],
    remedies: [
      'Feel the soil first: if dusty-dry, give a slow deep soak until water drains below.',
      'If already soaked and limp, slide the root ball out gently to inspect for odour or mush.',
      'Move out of harsh midday heat into gentle bright shade while it recovers.',
      'Hold off on fertilizer until leaves feel turgid and firm again.',
    ],
    prevention: [
      'Use terracotta pots for moisture-sensitive species so roots breathe.',
      'Mist foliage lightly on peak summer afternoons if humidity plunges.',
    ],
    recommendedPlantIds: ['peace-lily', 'golden-pothos'],
    doctorQuote: 'Always check dry vs wet first—droopy leaves speak in two dialects!',
  },
  {
    id: 'root-rot',
    label: 'Root Rot & Musty Soil',
    chipLabel: 'Root rot',
    keywords: ['rot', 'rotting', 'root', 'mushy', 'black stem', 'smell', 'smelly', 'mold', 'mould', 'fungus', 'soft'],
    severity: 'Urgent',
    summary: 'Happens when roots sit in oxygen-starved wet soil, inviting fungal breakdown.',
    causes: [
      'Oversized pots holding too much damp soil',
      'Frequent watering without drainage holes',
      'Heavy, un-aerated soil blends',
    ],
    remedies: [
      'Unpot the plant carefully and rinse old soggy soil off under cool running water.',
      'Trim away brown, mushy, or foul-smelling roots with sterilised shears until only firm cream roots remain.',
      'Dust cut roots lightly with cinnamon powder as a gentle natural barrier.',
      'Repot into a snugger pot with drainage holes using fresh, airy potting mix.',
    ],
    prevention: [
      'Never leave standing water sitting in decorative outer cachepots.',
      'Size pots up only 1–2 inches wider at a time.',
    ],
    recommendedPlantIds: ['zz-raven-plant', 'aloe-vera-barbadensis'],
    doctorQuote: 'Fresh chunky soil and snappy drainage will give your buddy a clean restart.',
  },
  {
    id: 'leggy-growth',
    label: 'Leggy Stems & Small Leaves',
    chipLabel: 'Leggy growth',
    keywords: ['leggy', 'stretch', 'stretching', 'long', 'thin', 'small', 'leaning', 'light', 'slow'],
    severity: 'Mild',
    summary: 'Your plant is reaching across the room trying to find stronger sunlight.',
    causes: [
      'Placed too far from a bright window',
      'Dense curtains or tall buildings blocking sky view',
      'One-sided light causing stems to bend sharply',
    ],
    remedies: [
      'Shift closer to an east-facing window or bright sheer-curtained glass.',
      'Pinch or prune stretched tips right above a leaf node to spark fuller branching.',
      'Propagate healthy snipped stems in a glass jar of water for free bonus plants!',
    ],
    prevention: [
      'Rotate pots 90° every Sunday during watering checks.',
      'Pair low-light corners with shade-loving icons like Pothos or Snake Plant.',
    ],
    recommendedPlantIds: ['golden-pothos', 'lucky-bamboo-tower'],
    doctorQuote: 'Free cuttings! Prune the long tips and grow yourself a baby clone.',
  },
  {
    id: 'powdery-mildew',
    label: 'White Powdery Film on Leaves',
    chipLabel: 'Powdery film',
    keywords: ['powder', 'powdery', 'dust', 'white film', 'mildew', 'spots', 'chalk'],
    severity: 'Moderate',
    summary: 'A surface fungus that thrives in stagnant air when leaves stay damp overnight.',
    causes: [
      'Poor airflow around tightly clustered leaves',
      'Overhead watering in cool evening hours',
    ],
    remedies: [
      'Space pots slightly apart to let gentle airflow through the canopy.',
      'Gently wipe leaves and apply diluted neem spray or a mild baking-soda water mist (1/2 tsp per 1L).',
      'Always water directly at the soil base in morning hours.',
    ],
    prevention: [
      'Keep afternoon breeze moving past dense herb and flowering pots.',
    ],
    recommendedPlantIds: ['english-lavender', 'tulsi-holy-basil'],
    doctorQuote: 'A little elbow room and morning-only watering clears this up neatly.',
  },
  {
    id: 'leaf-drop',
    label: 'Sudden Leaf Drop',
    chipLabel: 'Leaf drop',
    keywords: ['falling', 'drop', 'dropping', 'losing', 'shed', 'shedding', 'bare'],
    severity: 'Moderate',
    summary: 'Ficus and tropical plants often protest sudden environmental changes by shedding older leaves.',
    causes: [
      'Recently moved to a new room or brighter/darker spot',
      'Cold AC draft or sudden monsoon temperature swing',
      'Root-bound pot or inconsistent watering gaps',
    ],
    remedies: [
      'Pick one calm bright spot and leave the plant settled there for 3–4 weeks.',
      'Keep watering steady—never bone-dry followed by flooding.',
      'Wipe healthy remaining leaves so they absorb maximum light for recovery.',
    ],
    prevention: [
      'Acclimate new deliveries gradually over their first week indoors.',
    ],
    recommendedPlantIds: ['fiddle-leaf-fig', 'rubber-plant-burgundy'],
    doctorQuote: 'Plants just hate surprise room makeovers—give it a cozy spot and patience!',
  },
];

export const QUIZ_QUESTIONS = [
  {
    id: 'light',
    question: 'How sunny is your plant spot?',
    options: [
      { value: 'Low', label: 'Cozy & shady corner', hint: 'Far from windows' },
      { value: 'Indirect', label: 'Bright diffused light', hint: 'Sheer curtains / east glow' },
      { value: 'Full Sun', label: 'Sunny balcony sill', hint: '4+ hrs direct rays' },
    ],
  },
  {
    id: 'care',
    question: 'How honest are we about watering?',
    options: [
      { value: 'Low', label: 'I forget for weeks', hint: 'Low-maintenance icons' },
      { value: 'Moderate', label: 'Once a week ritual', hint: 'Balanced Sunday sip' },
      { value: 'Frequent', label: 'I love daily check-ins', hint: 'Loves mist & sips' },
    ],
  },
  {
    id: 'pets',
    question: 'Any curious pets at home?',
    options: [
      { value: 'yes', label: 'Yes — pet safe only', hint: 'Cats & dogs approved' },
      { value: 'no', label: 'No pets / high shelf', hint: 'Show all varieties' },
    ],
  },
  {
    id: 'vibe',
    question: 'Pick your room aesthetic:',
    options: [
      { value: 'jungle', label: 'Lush indoor jungle', hint: 'Big glossy leaves' },
      { value: 'cute', label: 'Minimal desk pastel', hint: 'Compact & sculptural' },
      { value: 'bloom', label: 'Flowers & tea herbs', hint: 'Color & fragrance' },
    ],
  },
];

export const FAQ_ITEMS = [
  {
    q: 'How are plants packed for delivery across India?',
    a: 'Every pot is cocooned in breathable kraft sleeves with damp coco-moss around the root ball and shock-proof collars so stems arrive upright and hydrated.',
  },
  {
    q: 'Do prices include the ceramic pot shown?',
    a: 'Each plant arrives in its classic breathable Terracotta pot included in the listed price. Upgrade to Cream Ceramic, Lavender Stone, or Forest Matte right on the product page.',
  },
  {
    q: 'Is free delivery available?',
    a: 'Yes! Orders above ₹999 qualify for free moss-wrapped delivery across serviceable Indian pincodes. Below ₹999, standard shipping is a flat ₹79.',
  },
  {
    q: 'Which coupon codes are active right now?',
    a: 'Try FIRSTLEAF (10% off any order), BLOOM15 (15% off above ₹799), or JUNGLE200 (flat ₹200 off above ₹1,299) inside the cart drawer.',
  },
  {
    q: 'Are Planet Bloom Plant Doctor tips medical advice?',
    a: 'Nope! All tips in the Plant Doctor hub come from our built-in sample plant care database and are meant as friendly general guidance for home gardeners.',
  },
  {
    q: 'Where is my cart, wishlist, and garden tracker saved?',
    a: 'Sign in with Google to sync your cart, wishlist, orders, and garden tracker with Firebase Cloud Firestore. While browsing as a guest, items stay in your browser using localStorage. Checkout is currently in demo/test mode with no real money charged yet.',
  },
];

export const CHAT_QUICK_REPLIES = [
  { label: 'Best beginner plant?', reply: 'Golden Money Pothos (₹349), Snake Plant Laurentii (₹499), and ZZ Emerald Shield (₹649) forgive almost everything!' },
  { label: 'Pet-safe picks?', reply: 'Try Calathea Peacock Leaf, Boston Fern, Ghost Echeveria Duo, Sunset Moth Orchid, or English Lavender—100% pet friendly.' },
  { label: 'Active coupon codes?', reply: 'Drop FIRSTLEAF (10% off), BLOOM15 (15% off above ₹799), or JUNGLE200 (₹200 off above ₹1,299) in your Cart Drawer!' },
  { label: 'How do I unlock the game?', reply: 'Click START 🌱 on the bottom retro taskbar and pick "Dewdrop Mini-Game" — catch drops, dodge wilting bugs!' },
];

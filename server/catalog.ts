import {
  calculateAuthoritativeQuoteFromDb,
  FREE_SHIPPING_THRESHOLD,
  STANDARD_DELIVERY_FEE,
  type AuthoritativeQuote,
} from '../src/db/commerce.ts';

export { FREE_SHIPPING_THRESHOLD, STANDARD_DELIVERY_FEE };
export type { AuthoritativeQuote };

export interface PincodeLookupResult {
  pincode: string;
  serviceable: boolean;
  zone: string;
  stateName: string;
  etaDays: string;
  codAvailable: boolean;
  seasonalAdvisory: string | null;
  message: string;
}

const PIN_ZONES: Record<string, { zone: string; stateName: string; etaDays: string; cod: boolean; seasonalAdvisory: string | null }> = {
  '1': {
    zone: 'North India (Delhi NCR, PB, HR, HP, J&K)',
    stateName: 'Delhi NCR / North India',
    etaDays: '3–5 days',
    cod: true,
    seasonalAdvisory: 'Insulated cotton-liner + evening dispatch applied during peak summer/winter extremes.',
  },
  '2': {
    zone: 'North-Central India (UP, UK)',
    stateName: 'Uttar Pradesh / Uttarakhand',
    etaDays: '3–5 days',
    cod: true,
    seasonalAdvisory: 'Ventilated moss sleeve + cold/heat shield included free.',
  },
  '3': {
    zone: 'Western India (RJ, GJ)',
    stateName: 'Rajasthan / Gujarat',
    etaDays: '4–6 days',
    cod: true,
    seasonalAdvisory: 'Dry-climate hydrogel + damp coco-moss root cocoon applied automatically.',
  },
  '4': {
    zone: 'West-Central India (MH, GA, MP, CG)',
    stateName: 'Maharashtra / MP / Goa',
    etaDays: '3–5 days',
    cod: true,
    seasonalAdvisory: null,
  },
  '5': {
    zone: 'South-Central India (AP, TS, KA)',
    stateName: 'Karnataka / Telangana / AP',
    etaDays: '3–5 days',
    cod: true,
    seasonalAdvisory: null,
  },
  '6': {
    zone: 'Southern India (TN, KL, PY)',
    stateName: 'Tamil Nadu / Kerala',
    etaDays: '3–5 days',
    cod: true,
    seasonalAdvisory: 'Monsoon moisture-barrier paper wrap included for coastal routes.',
  },
  '7': {
    zone: 'Eastern India (WB, OD, AS, NE)',
    stateName: 'West Bengal / Odisha / East',
    etaDays: '2–4 days',
    cod: true,
    seasonalAdvisory: null,
  },
  '8': {
    zone: 'East-Central India (BR, JH)',
    stateName: 'Bihar / Jharkhand',
    etaDays: '3–4 days',
    cod: true,
    seasonalAdvisory: null,
  },
  '9': {
    zone: 'Army Postal Service (APS)',
    stateName: 'APS',
    etaDays: '5–7 days',
    cod: false,
    seasonalAdvisory: 'Live-plant fragile express recommended for prepaid orders only.',
  },
};

export async function calculateAuthoritativeQuote(rawItems: unknown, rawCoupon?: unknown) {
  return calculateAuthoritativeQuoteFromDb(rawItems, rawCoupon);
}

export function lookupIndianPincode(rawPin: string): PincodeLookupResult {
  const pincode = rawPin.trim();
  if (!/^[1-9]\d{5}$/.test(pincode)) {
    return {
      pincode,
      serviceable: false,
      zone: 'Invalid',
      stateName: 'Unknown',
      etaDays: '—',
      codAvailable: false,
      seasonalAdvisory: null,
      message: 'Enter a valid 6-digit Indian pincode (e.g. 721101 or 560001).',
    };
  }

  // Local fast lane directly from Raghurampur, West Bengal (721xxx)
  if (pincode.startsWith('721')) {
    return {
      pincode,
      serviceable: true,
      zone: 'Local Raghurampur Nursery Zone (West Bengal)',
      stateName: 'West Bengal',
      etaDays: '1–2 days',
      codAvailable: true,
      seasonalAdvisory: 'Direct nursery runner dispatch — open-air hydrated roots.',
      message: `Express nursery delivery to ${pincode} in 1–2 days · Cash on Delivery available`,
    };
  }

  if (pincode.startsWith('700') || pincode.startsWith('711') || pincode.startsWith('712') || pincode.startsWith('713')) {
    return {
      pincode,
      serviceable: true,
      zone: 'Kolkata & South Bengal Priority Zone',
      stateName: 'West Bengal',
      etaDays: '2–3 days',
      codAvailable: true,
      seasonalAdvisory: null,
      message: `Priority moss-wrapped delivery to ${pincode} in 2–3 days · Cash on Delivery available`,
    };
  }

  if (pincode.startsWith('744')) {
    return {
      pincode,
      serviceable: false,
      zone: 'Island Transit Restriction',
      stateName: 'Andaman & Nicobar Islands',
      etaDays: '—',
      codAvailable: false,
      seasonalAdvisory: 'Air-cargo live soil restrictions apply; bare-root orchid orders by special email request only.',
      message: `Live soil plant delivery to ${pincode} is unavailable due to island agricultural quarantine.`,
    };
  }

  const info = PIN_ZONES[pincode[0]];
  if (!info) {
    return {
      pincode,
      serviceable: false,
      zone: 'Unsupported',
      stateName: 'Unknown',
      etaDays: '—',
      codAvailable: false,
      seasonalAdvisory: null,
      message: `Delivery to ${pincode} is not currently available.`,
    };
  }

  return {
    pincode,
    serviceable: true,
    zone: info.zone,
    stateName: info.stateName,
    etaDays: info.etaDays,
    codAvailable: info.cod,
    seasonalAdvisory: info.seasonalAdvisory,
    message: `Moss-wrapped delivery to ${pincode} in ${info.etaDays} · ${
      info.cod ? 'Cash on Delivery available' : 'Prepaid orders only'
    }`,
  };
}

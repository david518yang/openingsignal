import { Restaurant } from './api';

export type SignalStrength = 'strong' | 'moderate' | 'early';

export interface SignalSource {
  id: string;
  name: string;
  icon: string;
  present: boolean;
  score: number;
  status?: string;
  details?: string;
  // Additional data for expandable sections
  rating?: number;
  reviewCount?: number;
  rawData?: any[];
  isOperational?: boolean;
  url?: string;
}

export interface SignalBreakdown {
  overall: SignalStrength;
  score: number;
  signals: SignalSource[];
}

const WEIGHTS = {
  googleMaps: 15,
  caSos: 20,
  abcLicense: 10,
  healthInspection: 15,
  buildingPermit: 15,
  cubEntitlement: 12,
  instagram: 10,
  yelp: 10,
  website: 5,
};

function getWebPresence(restaurant: Restaurant) {
  const evidence = restaurant.evidence as any;
  if (!evidence) return null;
  return evidence.web_presence ?? evidence;
}

function evaluateGoogleMaps(restaurant: Restaurant): SignalSource {
  const gmaps = (restaurant.evidence as any)?.google_maps;

  // Extract closed businesses at address data (handle both singular and plural keys)
  const closedBusinesses = gmaps?.closed_business_at_address || gmaps?.closed_businesses_at_address;
  const hasClosedBusinessData = closedBusinesses?.detected && closedBusinesses?.businesses?.length > 0;

  if (!gmaps) {
    return {
      id: 'googleMaps',
      name: 'Google Maps',
      icon: 'MapPin',
      present: false,
      score: 0,
      status: 'Not found',
    };
  }

  const rating = gmaps.rating;
  const reviewCount = gmaps.user_rating_count;
  const businessStatus = gmaps.business_status;
  const isOperational = businessStatus?.toUpperCase() === 'OPERATIONAL';

  // Only consider it a real listing if there's actual Places API business data
  // (not just a place_id which could be residential)
  const hasRealListing = isOperational || rating || reviewCount;

  // Generate Google Maps URL - prefer direct Maps URL or place_id if available
  let mapsUrl: string | undefined;
  if (gmaps.google_maps_url) {
    mapsUrl = gmaps.google_maps_url;
  } else if (gmaps.place_id) {
    mapsUrl = `https://www.google.com/maps/place/?q=place_id:${gmaps.place_id}`;
  } else if (restaurant.address) {
    mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      restaurant.address
    )}`;
  }

  // If no real listing but has closed predecessor business - still valuable signal
  if (!hasRealListing && hasClosedBusinessData) {
    const closedBiz = closedBusinesses.businesses[0];
    return {
      id: 'googleMaps',
      name: 'Google Maps',
      icon: 'MapPin',
      present: true, // Mark as present since we have useful data
      score: 40, // Lower score since not yet on Maps, but still a signal
      status: 'Prior closure',
      details: closedBiz?.name ? `${closedBiz.name} closed` : 'Previous tenant closed',
      url: mapsUrl,
      rawData: [{
        type: 'closed_businesses',
        ...closedBusinesses,
      }],
    };
  }

  if (!hasRealListing) {
    // No actual business data from Places API
    return {
      id: 'googleMaps',
      name: 'Google Maps',
      icon: 'MapPin',
      present: false,
      score: 0,
      status: 'Not listed',
    };
  }

  let score = 50;
  const details: string[] = [];

  if (rating >= 4.0) {
    score += 25;
    details.push(`${rating}/5`);
  } else if (rating) {
    details.push(`${rating}/5`);
  }

  if (reviewCount > 10) {
    score += 25;
    details.push(`${reviewCount} reviews`);
  } else if (reviewCount) {
    details.push(`${reviewCount} reviews`);
  }

  if (isOperational) {
    score = Math.min(100, score + 10);
  }

  // Determine status
  let status = 'Has reviews';
  if (isOperational) {
    status = 'Operational';
  }

  return {
    id: 'googleMaps',
    name: 'Google Maps',
    icon: 'MapPin',
    present: true,
    score: Math.min(100, score),
    status,
    details: details.length > 0 ? details.join(' | ') : undefined,
    rating: rating,
    reviewCount: reviewCount,
    isOperational: isOperational,
    url: mapsUrl,
    rawData: hasClosedBusinessData ? [{
      type: 'closed_businesses',
      ...closedBusinesses,
    }] : undefined,
  };
}

function evaluateSos(restaurant: Restaurant): SignalSource {
  // Check dedicated columns first, then fall back to evidence.ca_sos
  const evidenceSos = (restaurant.evidence as any)?.ca_sos;
  const status = restaurant.sos_status || evidenceSos?.status;
  const filingDate = restaurant.sos_filing_date || evidenceSos?.initial_filing_date;
  const hasData = filingDate || status;

  if (!hasData) {
    return {
      id: 'caSos',
      name: 'CA SOS',
      icon: 'Building2',
      present: false,
      score: 0,
      status: 'Not found',
    };
  }

  let score = 60;
  const details: string[] = [];

  if (status?.toLowerCase() === 'active') {
    score += 40;
  }

  if (filingDate) {
    const date = new Date(filingDate);
    details.push(`Filed: ${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`);
  }

  // Include raw SOS data for expandable details
  const rawSosData = evidenceSos ? {
    status: evidenceSos.status,
    initial_filing_date: evidenceSos.initial_filing_date,
    filing_agent: evidenceSos.filing_agent,
    principal_address: evidenceSos.principal_address,
    entity_name: evidenceSos.entity_name,
    entity_number: evidenceSos.entity_number,
  } : null;

  return {
    id: 'caSos',
    name: 'CA SOS',
    icon: 'Building2',
    present: true,
    score,
    status: status || 'Filed',
    details: details.length > 0 ? details.join(' | ') : undefined,
    rawData: rawSosData ? [rawSosData] : undefined,
  };
}

function evaluateAbcLicense(restaurant: Restaurant): SignalSource {
  const abc = (restaurant.evidence as any)?.abc_licenses ?? restaurant.alcohol_license_details;

  if (!abc || !Array.isArray(abc) || abc.length === 0) {
    return {
      id: 'abcLicense',
      name: 'ABC License',
      icon: 'Wine',
      present: false,
      score: 0,
      status: 'None found',
    };
  }

  const hasActive = abc.some((l: any) =>
    l.status?.toLowerCase().includes('active') ||
    l.license_status?.toLowerCase().includes('active')
  );

  return {
    id: 'abcLicense',
    name: 'ABC License',
    icon: 'Wine',
    present: true,
    score: hasActive ? 100 : 50,
    status: hasActive ? 'Active' : 'Pending',
    details: `${abc.length} license(s)`,
    rawData: abc,
  };
}

function evaluateHealthInspection(restaurant: Restaurant): SignalSource {
  const health = (restaurant.evidence as any)?.health_inspection?.inspections;

  if (!health || !Array.isArray(health) || health.length === 0) {
    return {
      id: 'healthInspection',
      name: 'Health Inspection',
      icon: 'HeartPulse',
      present: false,
      score: 0,
      status: 'No inspections',
    };
  }

  const latest = health[0];
  const gradeRaw = String(
    latest?.grade ?? latest?.result ?? latest?.status ?? latest?.rating ?? ''
  ).trim().toUpperCase();

  const numericScore = latest?.score ?? latest?.inspection_score ?? latest?.points;
  const grade = gradeRaw ? gradeRaw[0] : '';

  let score: number;
  if (grade === 'A' || gradeRaw.includes('PASS')) {
    score = 100;
  } else if (grade === 'B') {
    score = 75;
  } else if (grade === 'C') {
    score = 50;
  } else if (grade === 'F' || gradeRaw.includes('FAIL')) {
    score = 25;
  } else if (numericScore !== undefined) {
    score = Math.min(100, Math.max(0, Number(numericScore)));
  } else {
    score = 50;
  }

  const details: string[] = [];
  if (numericScore !== undefined) {
    details.push(`Score: ${numericScore}`);
  }
  if (latest?.inspection_date || latest?.date) {
    const date = new Date(latest.inspection_date || latest.date);
    details.push(date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
  }

  return {
    id: 'healthInspection',
    name: 'Health Inspection',
    icon: 'HeartPulse',
    present: true,
    score,
    status: gradeRaw || 'Inspected',
    details: details.length > 0 ? details.join(' | ') : undefined,
    rawData: health,
  };
}

function evaluateBuildingPermit(restaurant: Restaurant): SignalSource {
  const permits = (restaurant.evidence as any)?.building_permits;

  if (!permits || !Array.isArray(permits) || permits.length === 0) {
    return {
      id: 'buildingPermit',
      name: 'Building Permit',
      icon: 'HardHat',
      present: false,
      score: 0,
      status: 'None found',
    };
  }

  const now = Date.now();
  const oneYearAgo = now - 365 * 24 * 60 * 60 * 1000;

  const hasRecent = permits.some((p: any) => {
    const dateStr = p.permit_issue_date ?? p.issue_date ?? p.date ?? p.issued_at;
    if (!dateStr) return false;
    const date = new Date(dateStr);
    return date.getTime() > oneYearAgo;
  });

  const latestPermit = permits[0];
  const valuation = latestPermit?.valuation ?? latestPermit?.project_valuation ?? latestPermit?.estimated_value;

  const details: string[] = [];
  details.push(`${permits.length} permit(s)`);
  if (valuation) {
    const num = Number(String(valuation).replace(/[$,]/g, ''));
    if (!isNaN(num)) {
      details.push(`$${num.toLocaleString()}`);
    }
  }

  return {
    id: 'buildingPermit',
    name: 'Building Permit',
    icon: 'HardHat',
    present: true,
    score: hasRecent ? 100 : 60,
    status: hasRecent ? 'Recent' : 'Older',
    details: details.length > 0 ? details.join(' | ') : undefined,
    rawData: permits,
  };
}

function evaluateInstagram(restaurant: Restaurant): SignalSource {
  const webPresence = getWebPresence(restaurant);
  const social = webPresence?.social_media;
  const instagram = social?.instagram;

  if (!instagram?.url && !instagram?.handle) {
    return {
      id: 'instagram',
      name: 'Instagram',
      icon: 'Instagram',
      present: false,
      score: 0,
      status: 'Not found',
    };
  }

  return {
    id: 'instagram',
    name: 'Instagram',
    icon: 'Instagram',
    present: true,
    score: 100,
    status: instagram.handle || 'Found',
    details: instagram.url ? new URL(instagram.url).pathname.replace(/\//g, '') : undefined,
    rawData: instagram ? [instagram] : undefined,
  };
}

function evaluateYelp(restaurant: Restaurant): SignalSource {
  const webPresence = getWebPresence(restaurant);
  const social = webPresence?.social_media;
  const yelp = social?.yelp;

  if (!yelp?.url && !yelp?.handle) {
    return {
      id: 'yelp',
      name: 'Yelp',
      icon: 'Yelp',
      present: false,
      score: 0,
      status: 'Not listed',
    };
  }

  let score = 60;
  const details: string[] = [];

  // Check for rating/review info if available
  if (yelp.rating) {
    score = Math.min(100, score + 20);
    details.push(`${yelp.rating}/5`);
  }
  if (yelp.review_count) {
    score = Math.min(100, score + 20);
    details.push(`${yelp.review_count} reviews`);
  }

  return {
    id: 'yelp',
    name: 'Yelp',
    icon: 'Yelp',
    present: true,
    score,
    status: 'Listed',
    details: details.length > 0 ? details.join(' | ') : undefined,
    rawData: yelp ? [yelp] : undefined,
  };
}

function evaluateWebsite(restaurant: Restaurant): SignalSource {
  const webPresence = getWebPresence(restaurant);
  const website = webPresence?.official_website;

  if (!website?.url) {
    return {
      id: 'website',
      name: 'Website',
      icon: 'Globe',
      present: false,
      score: 0,
      status: 'Not found',
    };
  }

  let displayUrl = website.url;
  try {
    const url = new URL(website.url);
    displayUrl = url.hostname.replace(/^www\./, '');
  } catch {
    // Keep original if parsing fails
  }

  return {
    id: 'website',
    name: 'Website',
    icon: 'Globe',
    present: true,
    score: 100,
    status: displayUrl,
    details: undefined,
    rawData: website ? [website] : undefined,
  };
}

function evaluateFacebook(restaurant: Restaurant): SignalSource {
  const webPresence = getWebPresence(restaurant);
  const social = webPresence?.social_media;
  const facebook = social?.facebook;

  if (!facebook?.url && !facebook?.handle) {
    return {
      id: 'facebook',
      name: 'Facebook',
      icon: 'Facebook',
      present: false,
      score: 0,
      status: 'Not found',
    };
  }

  return {
    id: 'facebook',
    name: 'Facebook',
    icon: 'Facebook',
    present: true,
    score: 80,
    status: facebook.handle || 'Found',
    details: undefined,
    rawData: facebook ? [facebook] : undefined,
  };
}

function evaluateCubEntitlement(restaurant: Restaurant): SignalSource {
  const cub = (restaurant.evidence as any)?.cub_entitlement;

  if (!cub) {
    return {
      id: 'cubEntitlement',
      name: 'Zoning Filing',
      icon: 'Gavel',
      present: false,
      score: 0,
      status: 'None found',
    };
  }

  let score = 60;
  const details: string[] = [];

  const determination = cub.case_determination?.toUpperCase();
  if (determination === 'AUTHORIZED' || determination?.includes('APPROVED')) {
    score = 100;
  } else if (determination === 'PENDING' || !determination) {
    score = 70;
  }

  if (cub.case_number) {
    details.push(cub.case_number);
  }
  if (cub.case_type) {
    details.push(cub.case_type);
  }

  const statusText = determination || 'Filed';

  return {
    id: 'cubEntitlement',
    name: 'Zoning Filing',
    icon: 'Gavel',
    present: true,
    score,
    status: statusText,
    details: details.length > 0 ? details.join(' | ') : undefined,
    rawData: [cub],
  };
}

function evaluatePhone(restaurant: Restaurant): SignalSource {
  const phoneNumbers = restaurant.phone_numbers;
  const people = Array.isArray(restaurant.people) ? restaurant.people : [];
  
  // Collect all phone numbers from various sources
  const phones: string[] = [];
  
  if (Array.isArray(phoneNumbers) && phoneNumbers.length > 0) {
    phoneNumbers.forEach((p: any) => {
      if (typeof p === 'string' && p.trim()) {
        phones.push(p.trim());
      } else if (p?.number) {
        phones.push(String(p.number));
      }
    });
  }
  
  // Also check people for phones
  for (const person of people) {
    if (person?.phone_number) {
      const num = typeof person.phone_number === 'string' 
        ? person.phone_number 
        : person.phone_number.number;
      if (num && !phones.includes(num)) {
        phones.push(num);
      }
    }
  }

  if (phones.length === 0) {
    return {
      id: 'phone',
      name: 'Phone',
      icon: 'Phone',
      present: false,
      score: 0,
      status: 'Not found',
    };
  }

  return {
    id: 'phone',
    name: 'Phone',
    icon: 'Phone',
    present: true,
    score: 100,
    status: phones[0],
    details: phones.length > 1 ? `+${phones.length - 1} more` : undefined,
    rawData: phones,
  };
}

export function calculateSignalStrength(restaurant: Restaurant): SignalBreakdown {
  const googleMaps = evaluateGoogleMaps(restaurant);
  const caSos = evaluateSos(restaurant);
  const abcLicense = evaluateAbcLicense(restaurant);
  const healthInspection = evaluateHealthInspection(restaurant);
  const buildingPermit = evaluateBuildingPermit(restaurant);
  const cubEntitlement = evaluateCubEntitlement(restaurant);
  const instagram = evaluateInstagram(restaurant);
  const yelp = evaluateYelp(restaurant);
  const website = evaluateWebsite(restaurant);
  const facebook = evaluateFacebook(restaurant);
  const phone = evaluatePhone(restaurant);

  // Core business signals (used for score calculation)
  const coreSignals = [caSos, buildingPermit, abcLicense, healthInspection, cubEntitlement, instagram, yelp, googleMaps];

  // All signals including web presence (for display)
  const signals = [caSos, buildingPermit, cubEntitlement, abcLicense, healthInspection, instagram, yelp, website, facebook, phone, googleMaps];

  const totalScore =
    (googleMaps.score * WEIGHTS.googleMaps +
      caSos.score * WEIGHTS.caSos +
      abcLicense.score * WEIGHTS.abcLicense +
      healthInspection.score * WEIGHTS.healthInspection +
      buildingPermit.score * WEIGHTS.buildingPermit +
      cubEntitlement.score * WEIGHTS.cubEntitlement +
      instagram.score * WEIGHTS.instagram +
      yelp.score * WEIGHTS.yelp +
      website.score * WEIGHTS.website) / 100;

  const roundedScore = Math.round(totalScore);

  let overall: SignalStrength;
  if (roundedScore >= 70) {
    overall = 'strong';
  } else if (roundedScore >= 40) {
    overall = 'moderate';
  } else {
    overall = 'early';
  }

  return {
    overall,
    score: roundedScore,
    signals,
  };
}

export function getSignalStrengthColor(strength: SignalStrength): {
  dot: string;
  text: string;
  bg: string;
} {
  switch (strength) {
    case 'strong':
      return { dot: 'bg-emerald-500', text: 'text-emerald-700', bg: 'bg-emerald-50' };
    case 'moderate':
      return { dot: 'bg-amber-500', text: 'text-amber-700', bg: 'bg-amber-50' };
    case 'early':
      return { dot: 'bg-slate-400', text: 'text-slate-600', bg: 'bg-slate-50' };
  }
}

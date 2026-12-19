import type {
  ApplicantDetails,
  AreaMeasurement,
  ChecklistItem,
  LandRecordExtraction,
  NameMatchTier,
  NamePairComparison,
  OfficeFixStep,
  SchemeAssessment,
  TrilingualText,
} from '../shared/types.js';

const HONORIFIC_REGEX =
  /\b(shri|sri|shree|smt|shrimati|kumari|km|mr|mrs|ms|dr|late|swargiya|sw|mohd|md|mohammad|muhammad|janab|bhai|ben|devi_prefix_unused)\b/gi;

const DEVANAGARI_HONORIFICS = [
  'श्रीमती',
  'श्रीमान',
  'श्री',
  'सुश्री',
  'कुमारी',
  'स्वर्गीय',
  'स्व.',
  'स्व',
  'जनाब',
  'मो.',
  'मोहम्मद',
];

// Canonicalize minor benign regional transliteration/phonetic variants (e.g., Birendra <-> Virender, Bimla <-> Vimla, Chandra <-> Chand)
// while keeping distinct root names like Ramesh vs Rameshwar strictly separate.
const BENIGN_SPELLING_EQUIVALENTS: Record<string, string> = {
  chandra: 'chand',
  chander: 'chand',
  चन्द्र: 'चंद',
  चंद्र: 'चंद',
  birendra: 'virendra',
  birender: 'virendra',
  virender: 'virendra',
  बिरेन्द्र: 'विरेन्द्र',
  बिरेंद्र: 'विरेन्द्र',
  वीरेंद्र: 'विरेन्द्र',
  विरेंद्र: 'विरेन्द्र',
  bimla: 'vimla',
  बिमला: 'विमला',
  sukhvindra: 'sukhwinder',
  sukhwinder: 'sukhwinder',
  ravindra: 'ravinder',
  ravinder: 'ravinder',
  omprakash: 'omprakash',
  औमप्रकाश: 'ओमप्रकाश',
  koomar: 'kumar',
  kumr: 'kumar',
  devi: 'devi',
  dei: 'devi',
  देई: 'देवी',
  bai: 'bai',
};

export function normalizePersonName(raw: string): string {
  if (!raw) return '';
  let cleaned = raw.normalize('NFC').trim();
  for (const h of DEVANAGARI_HONORIFICS) {
    cleaned = cleaned.replace(new RegExp(`(^|\\s)${h.replace('.', '\\.')}(?=\\s|$|\\.)`, 'gu'), ' ');
  }
  cleaned = cleaned
    .toLowerCase()
    .replace(/[.,/\\()\-_'":;]+/g, ' ')
    .replace(HONORIFIC_REGEX, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned;
}

function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const dp: number[][] = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  );
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
    }
  }
  return dp[a.length][b.length];
}

function stringSimilarity(a: string, b: string): number {
  if (!a && !b) return 1;
  if (!a || !b) return 0;
  const maxLen = Math.max(a.length, b.length);
  return maxLen === 0 ? 1 : Number((1 - levenshteinDistance(a, b) / maxLen).toFixed(3));
}

function canonicalToken(token: string): string {
  return BENIGN_SPELLING_EQUIVALENTS[token] ?? token;
}

export function compareTwoNames(
  leftRaw: string,
  rightRaw: string,
  pairId: NamePairComparison['pairId'],
  label: TrilingualText,
): NamePairComparison {
  const normLeft = normalizePersonName(leftRaw);
  const normRight = normalizePersonName(rightRaw);

  if (!normLeft || !normRight) {
    return {
      pairId,
      label,
      leftValue: leftRaw || '—',
      rightValue: rightRaw || '—',
      normalizedLeft: normLeft,
      normalizedRight: normRight,
      similarityScore: 0,
      status: 'not_provided',
      detail: {
        en: 'Name not provided for this check.',
        hi: 'इस मिलान के लिए नाम दर्ज नहीं किया गया है।',
        hinglish: 'Is check ke liye naam enter nahi kiya gaya hai.',
      },
    };
  }

  // Exact match after honorific/whitespace normalization (also handles joined compound names like पवनकुमार vs पवन कुमार)
  if (normLeft === normRight || normLeft.replace(/\s+/g, '') === normRight.replace(/\s+/g, '')) {
    const hadSpacingOrHonorificDiff = leftRaw.trim().toLowerCase() !== rightRaw.trim().toLowerCase();
    return {
      pairId,
      label,
      leftValue: leftRaw,
      rightValue: rightRaw,
      normalizedLeft: normLeft,
      normalizedRight: normRight,
      similarityScore: 1,
      status: 'verified',
      detail: hadSpacingOrHonorificDiff
        ? {
            en: 'Names match cleanly (spacing or honorific difference like Shri/Smt normalized).',
            hi: 'नाम पूरी तरह मेल खाते हैं (स्पेस या श्री/श्रीमती जैसे शब्द समायोजित कर सत्यापित)।',
            hinglish: 'Naam bilkul match karte hain (space ya Shri/Smt jaise title normalize karke verified).',
          }
        : {
            en: 'Exact name match verified.',
            hi: 'नाम हूबहू मेल खाता है — सत्यापित।',
            hinglish: 'Exact naam match verified hai.',
          },
    };
  }

  const tokensL = normLeft.split(' ').filter(Boolean);
  const tokensR = normRight.split(' ').filter(Boolean);

  // Reordered exact multi-token match (e.g., "Murugan S" vs "S Murugan")
  if (
    tokensL.length >= 2 &&
    tokensL.length === tokensR.length &&
    [...tokensL].sort().join(' ') === [...tokensR].sort().join(' ')
  ) {
    const hasInitial = tokensL.some((t) => t.length === 1);
    return {
      pairId,
      label,
      leftValue: leftRaw,
      rightValue: rightRaw,
      normalizedLeft: normLeft,
      normalizedRight: normRight,
      similarityScore: hasInitial ? 0.92 : 0.98,
      status: hasInitial ? 'possible_variation' : 'verified',
      detail: hasInitial
        ? {
            en: 'Word order/initial matches, though some portals flag initial placement — carry supporting ID.',
            hi: 'नाम के शब्द व इनिशियल मेल खाते हैं, पर कुछ पोर्टल क्रम को लेकर टोक सकते हैं।',
            hinglish: 'Naam aur initial ka order alag hai, kuch portals par check maang sakte hain.',
          }
        : {
            en: 'All name tokens match in different order.',
            hi: 'नाम के सभी शब्द सही हैं (केवल क्रम अलग है)।',
            hinglish: 'Naam ke saare words match karte hain (sirf order alag hai).',
          },
    };
  }

  const canonL = tokensL.map(canonicalToken);
  const canonR = tokensR.map(canonicalToken);

  // Benign suffix/transliteration equivalence (e.g., "Suresh Chandra" vs "Suresh Chand")
  if (canonL.join(' ') === canonR.join(' ')) {
    return {
      pairId,
      label,
      leftValue: leftRaw,
      rightValue: rightRaw,
      normalizedLeft: normLeft,
      normalizedRight: normRight,
      similarityScore: 0.88,
      status: 'possible_variation',
      detail: {
        en: `Minor spelling variation ("${leftRaw}" vs "${rightRaw}"). Automated e-KYC may flag this; carry an affidavit or update spelling.`,
        hi: `मामूली वर्तनी अंतर ("${leftRaw}" बनाम "${rightRaw}")। ऑटोमेटेड ई-केवाईसी में अटक सकता है — शपथ-पत्र रखें या स्पेलिंग सुधारें।`,
        hinglish: `Halka spelling variation hai ("${leftRaw}" vs "${rightRaw}"). Portal e-KYC rok sakta hai — affidavit rakhein ya spelling theek karwayein.`,
      },
    };
  }

  // Patronymic / middle-name subset (e.g., "Sumanbai Patil" vs "Sumanbai Dattatraya Patil")
  const shorter = tokensL.length <= tokensR.length ? tokensL : tokensR;
  const longer = tokensL.length <= tokensR.length ? tokensR : tokensL;
  if (
    shorter.length >= 2 &&
    longer.length === shorter.length + 1 &&
    shorter[0] === longer[0] &&
    shorter[shorter.length - 1] === longer[longer.length - 1]
  ) {
    return {
      pairId,
      label,
      leftValue: leftRaw,
      rightValue: rightRaw,
      normalizedLeft: normLeft,
      normalizedRight: normRight,
      similarityScore: 0.86,
      status: 'possible_variation',
      detail: {
        en: 'First and last name match, but one document includes a middle (father/husband) name.',
        hi: 'पहला और अंतिम नाम समान है, लेकिन एक दस्तावेज़ में पिता/पति का मध्य नाम जुड़ा है।',
        hinglish: 'First aur last naam same hai, par ek document mein middle (pita/pati) naam extra hai.',
      },
    };
  }

  // Critical rule: Given-name (first non-initial token) check so distinct names like "Ramesh" vs "Rameshwar" ALWAYS trigger critical_mismatch
  const primaryL = tokensL.find((t) => t.length > 1) ?? tokensL[0];
  const primaryR = tokensR.find((t) => t.length > 1) ?? tokensR[0];
  const primarySim = stringSimilarity(canonicalToken(primaryL), canonicalToken(primaryR));
  const overallSim = stringSimilarity(normLeft, normRight);

  if (primarySim < 0.84 || overallSim < 0.78) {
    return {
      pairId,
      label,
      leftValue: leftRaw,
      rightValue: rightRaw,
      normalizedLeft: normLeft,
      normalizedRight: normRight,
      similarityScore: overallSim,
      status: 'critical_mismatch',
      detail: {
        en: `Critical name mismatch: "${leftRaw}" does NOT match "${rightRaw}". Claims are high-risk for silent rejection until corrected.`,
        hi: `गंभीर नाम अंतर: "${leftRaw}" और "${rightRaw}" मेल नहीं खाते। सुधार किए बिना आवेदन अस्वीकार हो सकता है।`,
        hinglish: `Critical naam mismatch: "${leftRaw}" aur "${rightRaw}" match nahi kar rahe. Bina theek karwaye claim reject ya hold ho sakta hai.`,
      },
    };
  }

  return {
    pairId,
    label,
    leftValue: leftRaw,
    rightValue: rightRaw,
    normalizedLeft: normLeft,
    normalizedRight: normRight,
    similarityScore: overallSim,
    status: 'possible_variation',
    detail: {
      en: `Minor character variation between "${leftRaw}" and "${rightRaw}" — verify spelling at CSC/Tehsil before filing.`,
      hi: `"${leftRaw}" और "${rightRaw}" की स्पेलिंग में हल्का अंतर है — आवेदन से पहले सीएससी/तहसील में जाँच लें।`,
      hinglish: `"${leftRaw}" aur "${rightRaw}" mein chhota spelling farak hai — apply karne se pehle CSC ya Tehsil par check kar lein.`,
    },
  };
}

function hasNonAsciiScript(text: string): boolean {
  return /[^\u0000-\u007F]/.test(text);
}

function pickBestRorOwnerComparison(
  extraction: LandRecordExtraction,
  targetName: string,
  pairId: NamePairComparison['pairId'],
  label: TrilingualText,
): NamePairComparison {
  const safeOwners =
    Array.isArray(extraction.owners) && extraction.owners.length > 0
      ? extraction.owners
      : [
          {
            nameOriginal: extraction.ownerName || '',
            nameLatin: extraction.ownerNameLatin || extraction.ownerName || '',
            fatherOrHusbandName: null,
            shareText: null,
          },
        ];

  if (!targetName.trim()) {
    return compareTwoNames(
      safeOwners[0]?.nameLatin || safeOwners[0]?.nameOriginal || '',
      '',
      pairId,
      label,
    );
  }

  const targetIsIndic = hasNonAsciiScript(targetName);
  let best: NamePairComparison | null = null;

  for (const owner of safeOwners) {
    const candidates = targetIsIndic
      ? [owner.nameOriginal, owner.nameLatin].filter(Boolean)
      : [owner.nameLatin, owner.nameOriginal].filter(Boolean);

    for (const candidate of candidates) {
      const comp = compareTwoNames(candidate, targetName, pairId, label);
      if (!best || comp.similarityScore > best.similarityScore) {
        best = comp;
      }
    }
  }

  return best ?? compareTwoNames('', targetName, pairId, label);
}

export function normalizeAreaMeasurement(area: AreaMeasurement): AreaMeasurement {
  if (area.acres !== null && area.hectares !== null) {
    return {
      ...area,
      acres: Number(area.acres.toFixed(4)),
      hectares: Number(area.hectares.toFixed(4)),
    };
  }

  const unit = (area.originalUnit || '').toLowerCase();
  const val = area.originalValue ?? 0;
  const sec = area.secondaryValue ?? 0;

  let acres: number | null = area.acres;
  let hectares: number | null = area.hectares;
  let isApproximate = area.isApproximate ?? false;
  let note = area.conversionNote;

  if (val > 0 || sec > 0) {
    if (unit.includes('kanal')) {
      const totalKanals = val + sec / 20;
      acres = totalKanals / 8;
      hectares = acres * 0.404686;
      isApproximate = false;
      note = {
        en: 'Converted using 8 Kanal = 1 Acre and 20 Marla = 1 Kanal.',
        hi: '8 कनाल = 1 एकड़ और 20 मरला = 1 कनाल के मानक से परिवर्तित।',
        hinglish: '8 Kanal = 1 Acre aur 20 Marla = 1 Kanal ke hisaab se convert kiya gaya.',
      };
    } else if (unit.includes('hectare') && (unit.includes('are') || unit.includes('r') || sec > 0)) {
      hectares = val + sec / 100;
      acres = hectares * 2.47105;
      isApproximate = false;
    } else if (unit.includes('hectare') || unit === 'ha') {
      hectares = val;
      acres = val * 2.47105;
      isApproximate = false;
    } else if (unit.includes('acre') && (unit.includes('guntha') || unit.includes('gunta'))) {
      acres = val + sec / 40;
      hectares = acres * 0.404686;
      isApproximate = false;
    } else if (unit.includes('acre') && (unit.includes('cent') || unit.includes('decimal') || unit.includes('dismil'))) {
      acres = val + sec / 100;
      hectares = acres * 0.404686;
      isApproximate = false;
    } else if (unit.includes('acre')) {
      acres = val;
      hectares = val * 0.404686;
      isApproximate = false;
    } else if (unit.includes('guntha') || unit.includes('gunta')) {
      acres = val / 40;
      hectares = acres * 0.404686;
      isApproximate = false;
    } else if (unit.includes('cent') || unit.includes('decimal') || unit.includes('dismil')) {
      acres = val / 100;
      hectares = acres * 0.404686;
      isApproximate = false;
    } else if (unit.includes('bigha')) {
      const totalBigha = val + sec / 20;
      acres = totalBigha * 0.625;
      hectares = acres * 0.404686;
      isApproximate = true;
      note = {
        en: 'Approximate conversion (~1 Pucca Bigha ≈ 0.625 Acre). Exact Bigha size varies by state/district.',
        hi: 'अनुमानित रूपांतरण (~1 पक्का बीघा ≈ 0.625 एकड़)। बीघा का सटीक मान राज्य व जिले के अनुसार बदलता है।',
        hinglish: 'Approximate hisaab (~1 Pucca Bigha ≈ 0.625 Acre). Exact Bigha state aur district ke hisaab se alag hota hai.',
      };
    } else if (unit.includes('katha')) {
      acres = val * 0.03125;
      hectares = acres * 0.404686;
      isApproximate = true;
      note = {
        en: 'Approximate conversion — Katha area varies significantly between Bihar, WB, Assam, and Jharkhand.',
        hi: 'अनुमानित रूपांतरण — कट्ठा का माप बिहार, बंगाल, असम व झारखंड में अलग-अलग होता है।',
        hinglish: 'Approximate conversion — Katha ka size Bihar, WB, Assam aur Jharkhand mein alag hota hai.',
      };
    }
  }

  return {
    ...area,
    acres: acres !== null ? Number(acres.toFixed(4)) : null,
    hectares: hectares !== null ? Number(hectares.toFixed(4)) : null,
    isApproximate,
    conversionNote: note || {
      en: 'Original land record unit preserved.',
      hi: 'मूल भूमि रिकॉर्ड इकाई सुरक्षित रखी गई है।',
      hinglish: 'Original land record unit preserve kiya gaya hai.',
    },
  };
}

export function evaluateRecordAndEligibility(
  rawExtraction: LandRecordExtraction,
  applicant: ApplicantDetails,
): {
  extraction: LandRecordExtraction;
  nameMatch: {
    overallStatus: NameMatchTier;
    headline: TrilingualText;
    comparisons: NamePairComparison[];
  };
  schemes: SchemeAssessment[];
  checklist: ChecklistItem[];
  officeFixes: OfficeFixStep[];
} {
  const extraction: LandRecordExtraction = {
    ...rawExtraction,
    owners: Array.isArray(rawExtraction.owners) ? rawExtraction.owners : [],
    plotNumbers: Array.isArray(rawExtraction.plotNumbers) ? rawExtraction.plotNumbers : [],
    cropsRecorded: Array.isArray(rawExtraction.cropsRecorded) ? rawExtraction.cropsRecorded : [],
    legibilityIssues: Array.isArray(rawExtraction.legibilityIssues) ? rawExtraction.legibilityIssues : [],
    missingFields: Array.isArray(rawExtraction.missingFields) ? rawExtraction.missingFields : [],
    jargonGlossary: Array.isArray(rawExtraction.jargonGlossary) ? rawExtraction.jargonGlossary : [],
    area: normalizeAreaMeasurement(
      rawExtraction.area || {
        rawText: '',
        originalValue: null,
        secondaryValue: null,
        originalUnit: 'Hectare',
        acres: null,
        hectares: null,
        isApproximate: false,
        conversionNote: { en: '', hi: '', hinglish: '' },
      },
    ),
  };

  const aadhaarName = (applicant.aadhaarName || '').trim();
  const bankName = (applicant.bankPassbookName || '').trim();

  const comparisons: NamePairComparison[] = [
    pickBestRorOwnerComparison(extraction, aadhaarName, 'ror_vs_aadhaar', {
      en: 'Land Record vs Aadhaar Name',
      hi: 'भूमि रिकॉर्ड बनाम आधार नाम',
      hinglish: 'Land Record vs Aadhaar Naam',
    }),
    pickBestRorOwnerComparison(extraction, bankName, 'ror_vs_bank', {
      en: 'Land Record vs Bank Passbook',
      hi: 'भूमि रिकॉर्ड बनाम बैंक पासबुक',
      hinglish: 'Land Record vs Bank Passbook',
    }),
  ];

  if (aadhaarName && bankName) {
    comparisons.push(
      compareTwoNames(aadhaarName, bankName, 'aadhaar_vs_bank', {
        en: 'Aadhaar vs Bank Passbook',
        hi: 'आधार बनाम बैंक पासबुक',
        hinglish: 'Aadhaar vs Bank Passbook',
      }),
    );
  }

  const activeComps = comparisons.filter((c) => c.status !== 'not_provided');
  let overallStatus: NameMatchTier = 'not_provided';
  if (activeComps.some((c) => c.status === 'critical_mismatch')) {
    overallStatus = 'critical_mismatch';
  } else if (activeComps.some((c) => c.status === 'possible_variation')) {
    overallStatus = 'possible_variation';
  } else if (activeComps.length > 0) {
    overallStatus = 'verified';
  }

  const headlineMap: Record<NameMatchTier, TrilingualText> = {
    verified: {
      en: 'Names match across your checked documents.',
      hi: 'जाँचे गए दस्तावेज़ों में आपका नाम सही तरह मेल खाता है।',
      hinglish: 'Check kiye gaye documents mein aapka naam sahi match kar raha hai.',
    },
    possible_variation: {
      en: 'Minor spelling or middle-name variation detected — review before applying.',
      hi: 'नाम की स्पेलिंग या मध्य-नाम में हल्का अंतर मिला है — आवेदन से पहले देख लें।',
      hinglish: 'Naam ki spelling ya middle-name mein halka variation mila hai — apply karne se pehle check karein.',
    },
    critical_mismatch: {
      en: 'Critical name mismatch found! Fix this first so your claim does not get silently blocked.',
      hi: 'गंभीर नाम अंतर मिला है! आवेदन अटकने से बचाने के लिए पहले इसे ठीक कराएँ।',
      hinglish: 'Aapka land record naam aur ID naam match nahi kar raha hai! Claim hold hone se bachane ke liye pehle ise theek karwayein.',
    },
    not_provided: {
      en: 'Land record extracted. Enter Aadhaar or Bank Passbook name to run mismatch check.',
      hi: 'भूमि रिकॉर्ड पढ़ लिया गया। नाम मिलान के लिए आधार या बैंक पासबुक का नाम लिखें।',
      hinglish: 'Land record padh liya gaya hai. Naam match check karne ke liye Aadhaar ya Bank Passbook naam dalein.',
    },
  };

  const hasPlot = extraction.plotNumbers.length > 0;
  const hasArea = Boolean(extraction.area.rawText) || extraction.area.hectares !== null;
  const hasOwner = extraction.owners.length > 0;
  const isTenantOrSharecropper = applicant.farmerCategory !== 'landowner';
  const nameBlocked = overallStatus === 'critical_mismatch';
  const nameNeedsCare = overallStatus === 'possible_variation' || overallStatus === 'not_provided';

  // Detect real-world Indian revenue blockers: Gair Mumkin (non-cultivable plot) & Pending Intkal/Mutation
  const areaAndRemarksLower = `${extraction.area.rawText} ${extraction.mutationNote || ''}`.toLowerCase();
  const isGairMumkinPlot =
    /गै\.?\s*मु|गैर\s*मुमकिन|gair\s*mumkin|non[-\s]?cultivable/iu.test(extraction.area.rawText);
  const hasPendingMutation =
    /इंतकाल\s*पेंडि[ं]?ग|पेंसिल|intkal\s*pending|mutation\s*pending/iu.test(areaAndRemarksLower);

  // Strictly the 2 Sprint Deck Schemes ONLY:
  // 1. Crop Insurance (PMFBY)
  const pmfbyStatus: SchemeAssessment['status'] =
    nameBlocked || !hasPlot || !hasArea || isGairMumkinPlot || hasPendingMutation
      ? 'action_needed'
      : isTenantOrSharecropper
        ? 'check_tenant_rules'
        : nameNeedsCare
          ? 'action_needed'
          : 'ready';

  const pmfbyScheme: SchemeAssessment = {
    schemeId: 'crop_insurance_pmfby',
    title: {
      en: 'Crop Insurance (PMFBY)',
      hi: 'फसल बीमा (PMFBY)',
      hinglish: 'Crop Insurance (PMFBY)',
    },
    status: pmfbyStatus,
    summary:
      pmfbyStatus === 'ready'
        ? {
            en: 'Paperwork looks ready for seasonal PMFBY enrollment before the cut-off date.',
            hi: 'अंतिम तिथि से पहले PMFBY फसल बीमा पंजीकरण के लिए कागज़ात तैयार दिख रहे हैं।',
            hinglish: 'Last date se pehle PMFBY crop insurance form bharne ke liye paperwork ready lag raha hai.',
          }
        : pmfbyStatus === 'check_tenant_rules'
          ? {
              en: 'As a tenant/sharecropper, carry state-notified cultivation proof alongside this land record.',
              hi: 'बटाईदार/किरायेदार किसान के रूप में भूमि रिकॉर्ड के साथ काश्तकारी प्रमाण-पत्र/करार साथ रखें।',
              hinglish: 'Tenant/bataidar kisan hone ke naate is land record ke saath state-notified cultivation proof/agreement zaroor rakhein.',
            }
          : {
              en: 'Fix the flagged name/record issue below before submitting your PMFBY claim or application.',
              hi: 'PMFBY बीमा आवेदन जमा करने से पहले नीचे बताए गए नाम/रिकॉर्ड अंतर को ठीक कराएँ।',
              hinglish: 'PMFBY insurance form lagane se pehle neeche bataya gaya naam ya record issue theek karwayein.',
            },
    checks: [
      {
        passed: hasPlot && hasArea,
        text: {
          en: hasPlot && hasArea
            ? `Survey/Khasra (${extraction.plotNumbers.join(', ')}) and area (${extraction.area.rawText}) clearly readable.`
            : 'Plot/Khasra number or area is missing or unclear on the uploaded photo.',
          hi: hasPlot && hasArea
            ? `खसरा/सर्वे नंबर (${extraction.plotNumbers.join(', ')}) और रकबा (${extraction.area.rawText}) स्पष्ट है।`
            : 'अपलोड की गई फोटो में खसरा/सर्वे नंबर या क्षेत्रफल स्पष्ट नहीं है।',
          hinglish: hasPlot && hasArea
            ? `Plot/Khasra (${extraction.plotNumbers.join(', ')}) aur area (${extraction.area.rawText}) saaf padha gaya hai.`
            : 'Photo mein Plot/Khasra number ya area missing/blur hai.',
        },
      },
      {
        passed: overallStatus === 'verified',
        text: {
          en:
            overallStatus === 'verified'
              ? 'Applicant name aligns with Aadhaar / Bank Passbook.'
              : overallStatus === 'not_provided'
                ? 'Aadhaar & Bank Passbook names not entered yet — verify they match RoR.'
                : 'Name difference detected across Land Record, Aadhaar, or Bank Passbook.',
          hi:
            overallStatus === 'verified'
              ? 'भूमि रिकॉर्ड का नाम आधार / बैंक पासबुक से मेल खाता है।'
              : overallStatus === 'not_provided'
                ? 'आधार व बैंक पासबुक नाम अभी दर्ज नहीं किए गए — मिलान अवश्य जांचें।'
                : 'भूमि रिकॉर्ड, आधार या बैंक पासबुक के नाम में अंतर पाया गया है।',
          hinglish:
            overallStatus === 'verified'
              ? 'Land record naam Aadhaar aur Bank Passbook se match karta hai.'
              : overallStatus === 'not_provided'
                ? 'Aadhaar aur Bank Passbook naam abhi enter nahi kiye gaye — match zaroor check karein.'
                : 'Land record, Aadhaar ya Bank Passbook ke naam mein farak mila hai.',
        },
      },
      {
        passed: !isGairMumkinPlot && !hasPendingMutation && Boolean(applicant.cropName || extraction.cropsRecorded.length > 0),
        text: isGairMumkinPlot
          ? {
              en: `Land type is recorded as "${extraction.area.rawText}" (Gair Mumkin / non-cultivable plot)${hasPendingMutation ? ' and a mutation (Intkal) is marked pending' : ''}. PMFBY covers agricultural crop plots — verify agricultural Khasra & Girdawari with Patwari.`,
              hi: `रिकॉर्ड में भूमि किस्म "${extraction.area.rawText}" (गैर मुमकिन / अकृषि प्लाट) दर्ज है${hasPendingMutation ? ' तथा इंतकाल पेंडिंग है' : ''}। PMFBY केवल कृषि खसरा पर लागू होता है — पटवारी से कृषि खसरा व गिरदावरी जाँचें।`,
              hinglish: `Record mein zameen "${extraction.area.rawText}" (Gair Mumkin / non-farming plot) likhi hai${hasPendingMutation ? ' aur Intkal pending hai' : ''}. PMFBY kheti wale Khasra par milta hai — Patwari se kheti Khasra aur Girdawari confirm karein.`,
            }
          : hasPendingMutation
            ? {
                en: 'Remarks show a Pending Mutation (Intkal Pending / Pencil entry). Ensure mutation is sanctioned at Tehsil before claim payout.',
                hi: 'अभियुक्ति कॉलम में "इंतकाल पेंडिंग / पेंसिल इंद्राज" दर्ज है। क्लेम अटकने से बचाने के लिए तहसील से इंतकाल मंजूर कराएँ।',
                hinglish: 'Remarks column mein "Intkal Pending / Pencil entry" likha hai. Claim rukne se bachane ke liye Tehsil se Intkal approve karwayein.',
              }
            : {
                en: `Ensure sown crop (${applicant.cropName || extraction.cropsRecorded[0] || 'seasonal crop'}) is entered in current Girdawari / Crop Sowing Certificate.`,
                hi: `सुनिश्चित करें कि बोई गई फसल (${applicant.cropName || extraction.cropsRecorded[0] || 'मौसमी फसल'}) वर्तमान गिरदावरी / बुवाई प्रमाण-पत्र में दर्ज हो।`,
                hinglish: `Check karein ki aapki fasal (${applicant.cropName || extraction.cropsRecorded[0] || 'seasonal crop'}) current Girdawari / Boai certificate mein darj ho.`,
              },
      },
    ],
    portalVerifyNote: {
      en: 'Verify notified crops, insurance unit, and seasonal cut-off date on pmfby.gov.in or your nearest CSC.',
      hi: 'अधिसूचित फसल, बीमा इकाई और अंतिम तिथि की पुष्टि pmfby.gov.in या नजदीकी सीएससी पर करें।',
      hinglish: 'Notified crop aur seasonal last date pmfby.gov.in ya nazdeeki CSC centre par zaroor confirm karein.',
    },
  };

  // 2. Input Support (Transparent illustrative rules — explicitly labeled to verify on official state portal)
  const inputStatus: SchemeAssessment['status'] =
    nameBlocked || !hasOwner || !hasArea || isGairMumkinPlot || hasPendingMutation
      ? 'action_needed'
      : isTenantOrSharecropper
        ? 'check_tenant_rules'
        : nameNeedsCare
          ? 'action_needed'
          : 'ready';

  const inputSupportScheme: SchemeAssessment = {
    schemeId: 'input_support',
    title: {
      en: 'Input Support',
      hi: 'कृषि इनपुट सहायता (Input Support)',
      hinglish: 'Input Support (Beej / Khad Sahayata)',
    },
    badgeNote: {
      en: 'Illustrative Readiness Check — Verify on Official State Portal',
      hi: 'उदाहरणात्मक पात्रता जाँच — आधिकारिक राज्य पोर्टल पर पुष्टि करें',
      hinglish: 'Illustrative Check — Official State Agriculture Portal par confirm karein',
    },
    status: inputStatus,
    summary:
      inputStatus === 'ready'
        ? {
            en: 'Illustrative land & DBT name checks pass. Confirm active state subsidy window on your State Agriculture Portal.',
            hi: 'उदाहरणात्मक भूमि व डीबीटी नाम मिलान सही हैं। अपने राज्य कृषि पोर्टल पर चालू अनुदान योजना जांचें।',
            hinglish: 'Illustrative zameen aur DBT naam checks pass hain. Apne State Agriculture Portal par active scheme window check karein.',
          }
        : inputStatus === 'check_tenant_rules'
          ? {
              en: 'Illustrative check: Many state input-support portals require landowner RoR + registered cultivator/tenant proof.',
              hi: 'उदाहरणात्मक जाँच: कई राज्यों में इनपुट सहायता के लिए मालिक के रिकॉर्ड के साथ पंजीकृत बटाईदार प्रमाण आवश्यक होता है।',
              hinglish: 'Illustrative check: Kai states mein input support ke liye landowner RoR ke saath registered cultivator/bataidar proof chahiye hota hai.',
            }
          : {
              en: 'Illustrative check: Direct Benefit Transfer (DBT) input grants typically pause when Aadhaar, Bank, and RoR names conflict.',
              hi: 'उदाहरणात्मक जाँच: आधार, बैंक और भूमि रिकॉर्ड में नाम अलग होने पर डीबीटी इनपुट सहायता भुगतान रुक सकता है।',
              hinglish: 'Illustrative check: Aadhaar, Bank aur land record mein naam alag hone par DBT paisa ruk sakta hai.',
            },
    checks: [
      {
        passed: hasOwner && hasArea,
        text: {
          en: hasOwner && hasArea
            ? `Cultivable holding (${extraction.area.hectares !== null ? `${extraction.area.hectares} Ha / ${extraction.area.acres} Acre` : extraction.area.rawText}) extracted for acreage-linked calculation.`
            : 'Owner name or cultivable area could not be read clearly from the document.',
          hi: hasOwner && hasArea
            ? `रकबा-आधारित गणना के लिए कृषि भूमि (${extraction.area.hectares !== null ? `${extraction.area.hectares} हेक्टेयर / ${extraction.area.acres} एकड़` : extraction.area.rawText}) स्पष्ट है।`
            : 'दस्तावेज़ से मालिक का नाम या कृषि रकबा स्पष्ट नहीं पढ़ा जा सका।',
          hinglish: hasOwner && hasArea
            ? `Area-based hisaab ke liye zameen (${extraction.area.hectares !== null ? `${extraction.area.hectares} Ha / ${extraction.area.acres} Acre` : extraction.area.rawText}) clear hai.`
            : 'Document se malik ka naam ya area saaf nahi padha ja saka.',
        },
      },
      {
        passed: overallStatus === 'verified',
        text: {
          en:
            overallStatus === 'verified'
              ? 'Aadhaar–Bank–RoR name consistency passes illustrative DBT readiness check.'
              : 'Resolve name mismatch or complete Aadhaar seeding so DBT transfer does not fail.',
          hi:
            overallStatus === 'verified'
              ? 'आधार–बैंक–भूमि रिकॉर्ड नाम एकरूपता डीबीटी जाँच में सही पाई गई।'
              : 'डीबीटी भुगतान विफल होने से बचाने के लिए नाम अंतर सुधारें व आधार सीडिंग जांचें।',
          hinglish:
            overallStatus === 'verified'
              ? 'Aadhaar–Bank–RoR naam consistency DBT check mein sahi hai.'
              : 'DBT payment fail hone se bachane ke liye naam mismatch theek karein.',
        },
      },
      {
        passed: !isTenantOrSharecropper,
        text: {
          en: !isTenantOrSharecropper
            ? 'Recorded as Landowner — check per-hectare ceiling on your state agriculture portal.'
            : 'Tenant/Sharecropper selected — check if your state agriculture portal supports non-owner cultivator registration.',
          hi: !isTenantOrSharecropper
            ? 'भूमि स्वामी चयनित — अपने राज्य कृषि पोर्टल पर अधिकतम हेक्टेयर सीमा देखें।'
            : 'बटाईदार/काश्तकार चयनित — राज्य पोर्टल पर गैर-रैयत/बटाईदार पंजीकरण नियम जांचें।',
          hinglish: !isTenantOrSharecropper
            ? 'Landowner selected — apne state agriculture portal par hectare limit zaroor dekhein.'
            : 'Tenant/Sharecropper selected — state portal par bataidar registration rule confirm karein.',
        },
      },
    ],
    portalVerifyNote: {
      en: 'Illustrative rules only: Input support eligibility, per-acre rates, and tenant rules vary by state. Always verify on your official State Agriculture Department portal or Krishi Vigyan Kendra / CSC.',
      hi: 'केवल उदाहरणात्मक नियम: इनपुट सहायता की शर्तें राज्य अनुसार बदलती हैं। कृपया अपने राज्य के आधिकारिक कृषि विभाग पोर्टल या सीएससी पर पुष्टि करें।',
      hinglish: 'Yeh illustrative rules hain: Input support ke exact rules har state mein alag hote hain. Official State Agriculture Portal ya CSC par zaroor confirm karein.',
    },
  };

  // Document Checklist
  const checklist: ChecklistItem[] = [
    {
      id: 'ror_copy',
      title: {
        en: `Latest Certified ${extraction.documentType || 'Land Record (RoR)'}`,
        hi: `नवीनतम प्रमाणित ${extraction.documentType || 'भूमि रिकॉर्ड (खतौनी/जमाबंदी/7-12)'}`,
        hinglish: `Latest Certified ${extraction.documentType || 'Land Record (Jamabandi/Khatauni/7-12)'}`,
      },
      status: extraction.legibilityIssues.length > 0 || !hasPlot ? 'fix_required' : 'ready',
      note:
        extraction.legibilityIssues.length > 0 || !hasPlot
          ? {
              en: 'Download a fresh digital copy from your state Bhulekh portal or re-capture in bright light.',
              hi: 'राज्य भूलेख पोर्टल से नई डिजिटल प्रति निकालें या अच्छी रोशनी में दोबारा साफ फोटो लें।',
              hinglish: 'State Bhulekh portal se fresh copy nikalein ya achhi roshni mein dobara saaf photo lein.',
            }
          : {
              en: `Plot ${extraction.plotNumbers.join(', ')} and area verified on record.`,
              hi: `प्लॉट ${extraction.plotNumbers.join(', ')} व क्षेत्रफल रिकॉर्ड में स्पष्ट हैं।`,
              hinglish: `Plot ${extraction.plotNumbers.join(', ')} aur area record mein clear hain.`,
            },
    },
    {
      id: 'aadhaar_card',
      title: {
        en: 'Aadhaar Card (Name & Mobile Linked)',
        hi: 'आधार कार्ड (सही नाम व मोबाइल नंबर लिंक)',
        hinglish: 'Aadhaar Card (Sahi Naam aur Mobile Linked)',
      },
      status:
        comparisons[0]?.status === 'critical_mismatch'
          ? 'fix_required'
          : comparisons[0]?.status === 'possible_variation' || !aadhaarName
            ? 'carry_copy'
            : 'ready',
      note:
        comparisons[0]?.status === 'critical_mismatch'
          ? {
              en: `Mismatch between RoR ("${comparisons[0].leftValue}") and Aadhaar ("${comparisons[0].rightValue}").`,
              hi: `भूमि रिकॉर्ड ("${comparisons[0].leftValue}") और आधार ("${comparisons[0].rightValue}") में गंभीर नाम अंतर है।`,
              hinglish: `Land record ("${comparisons[0].leftValue}") aur Aadhaar ("${comparisons[0].rightValue}") ka naam match nahi kar raha.`,
            }
          : {
              en: 'Carry original Aadhaar for biometric/OTP e-KYC at CSC.',
              hi: 'सीएससी पर बायोमेट्रिक/ओटीपी ई-केवाईसी के लिए मूल आधार साथ रखें।',
              hinglish: 'CSC par OTP ya biometric e-KYC ke liye original Aadhaar saath rakhein.',
            },
    },
    {
      id: 'bank_passbook',
      title: {
        en: 'NPCI / DBT-Seeded Bank Passbook',
        hi: 'आधार डीबीटी (NPCI) लिंक बैंक पासबुक',
        hinglish: 'NPCI / Aadhaar DBT-Linked Bank Passbook',
      },
      status:
        comparisons[1]?.status === 'critical_mismatch'
          ? 'fix_required'
          : 'carry_copy',
      note: {
        en: 'Confirm NPCI Aadhaar mapper is active at your bank branch for claim/input payouts.',
        hi: 'बीमा क्लेम व सहायता राशि के लिए बैंक शाखा में NPCI आधार सीडिंग सक्रिय होना जांचें।',
        hinglish: 'Paisa seedhe khate mein aane ke liye bank mein NPCI Aadhaar seeding active hona zaroori hai.',
      },
    },
    {
      id: 'sowing_or_tenant_proof',
      title: isTenantOrSharecropper
        ? {
            en: 'Cultivator / Bataidar Agreement & Crop Sowing Proof',
            hi: 'बटाईदार/काश्तकारी प्रमाण-पत्र एवं फसल बुवाई प्रमाण',
            hinglish: 'Bataidar / Cultivator Proof aur Fasal Boai Certificate',
          }
        : {
            en: 'Seasonal Crop Sowing Certificate / Girdawari / E-Pik Entry',
            hi: 'मौसमी फसल बुवाई प्रमाण-पत्र / गिरदावरी प्रविष्टि',
            hinglish: 'Seasonal Fasal Boai Certificate / Girdawari Entry',
          },
      status: 'carry_copy',
      note: {
        en: 'Required by PMFBY to confirm the insured crop sown in the current season.',
        hi: 'चालू सीजन में बोई गई बीमित फसल की पुष्टि के लिए आवश्यक।',
        hinglish: 'Current season mein kaunsi fasal boyi hai yeh prove karne ke liye zaroori.',
      },
    },
  ];

  // Step-by-Step Revenue Office / CSC Fix Roadmap
  const officeFixes: OfficeFixStep[] = [];
  let stepNo = 1;

  if (overallStatus === 'critical_mismatch') {
    officeFixes.push({
      stepNumber: stepNo++,
      office: {
        en: 'Step 1 — Check Which Document Has Your Correct Legal Name',
        hi: 'चरण 1 — तय करें कि किस दस्तावेज़ में आपका सही नाम लिखा है',
        hinglish: 'Step 1 — Pehle dekhein kis document mein aapka sahi legal naam hai',
      },
      title: {
        en: 'Fix Aadhaar at UIDAI/CSC OR Fix Land Record at Tehsil/Patwari',
        hi: 'आधार केंद्र पर आधार सुधारें या पटवारी/तहसील में भूमि रिकॉर्ड सुधारें',
        hinglish: 'UIDAI/CSC par Aadhaar theek karwayein YA Patwari/Tehsil mein land record',
      },
      instruction: {
        en: 'If Aadhaar has a printing mistake (e.g., "Rameshwar" instead of "Ramesh"), visit an Aadhaar Seva Kendra / CSC with your Voter ID, PAN, or Passbook to correct Aadhaar. If the Land Record has an old/wrong spelling, apply for Fard Badar / Clerical Name Correction at the Tehsil / Patwari / Talathi / Lekhpal office.',
        hi: 'यदि आधार कार्ड में नाम गलत छपा है (जैसे "रमेश" की जगह "रामेश्वर"), तो पासबुक/पहचान पत्र लेकर आधार सेवा केंद्र या सीएससी पर नाम सुधार कराएँ। यदि जमाबंदी/खतौनी में गलती है, तो पटवारी/लेखपाल/तलाठी या तहसील में "फर्द बदर / नाम संशोधन" का आवेदन दें।',
        hinglish: 'Agar Aadhaar mein galti chhapi hai (jaise "Ramesh" ki jagah "Rameshwar"), toh Bank Passbook/Voter ID lekar Aadhaar Kendra ya CSC par Aadhaar update karwayein. Agar Jamabandi/Khatauni/7-12 mein naam galat hai, toh Patwari/Lekhpal/Talathi ya Tehsil mein "Fard Badar / Name Correction" application dein.',
      },
      typicalTimeline: {
        en: 'Aadhaar update: ~5–10 days • Revenue clerical fix: ~7–21 days',
        hi: 'आधार अपडेट: ~5–10 दिन • तहसील नाम सुधार: ~7–21 दिन',
        hinglish: 'Aadhaar update: ~5–10 din • Tehsil record correction: ~7–21 din',
      },
    });
  } else if (overallStatus === 'possible_variation') {
    officeFixes.push({
      stepNumber: stepNo++,
      office: {
        en: 'Tehsil / Notary / CSC Desk',
        hi: 'तहसील / नोटरी / सीएससी केंद्र',
        hinglish: 'Tehsil / Notary / CSC Centre',
      },
      title: {
        en: 'Prepare One-and-Same-Person Affidavit (Shapath Patra) & Align Spelling',
        hi: '"एक ही व्यक्ति" शपथ-पत्र (Affidavit) बनवाएँ व ई-केवाईसी मिलान कराएँ',
        hinglish: '"Ek Hi Vyakti" Shapath Patra (Affidavit) banwayein aur e-KYC check karwayein',
      },
      instruction: {
        en: 'For urgent seasonal PMFBY cut-offs, ask your CSC operator if a notarized "Same Person Affidavit" is accepted alongside e-KYC, and queue permanent spelling alignment on Aadhaar/Bhulekh.',
        hi: 'बीमा की अंतिम तिथि नजदीक होने पर सीएससी ऑपरेटर से पूछें कि क्या "एक ही व्यक्ति का शपथ-पत्र" मान्य होगा, और स्थायी रूप से स्पेलिंग एक जैसी करवा लें।',
        hinglish: 'Agar PMFBY ki last date paas hai toh CSC operator se confirm karein ki notarized "Same Person Affidavit" chalega ya nahi, aur saath hi permanent spelling same karwa lein.',
      },
      typicalTimeline: {
        en: 'Same-day affidavit • 5–15 days permanent update',
        hi: 'शपथ-पत्र: उसी दिन • स्थायी सुधार: 5–15 दिन',
        hinglish: 'Affidavit: same day • Permanent update: 5–15 din',
      },
    });
  }

  if (isGairMumkinPlot || hasPendingMutation) {
    officeFixes.push({
      stepNumber: stepNo++,
      office: {
        en: 'Halqa Patwari / Tehsil Revenue Office',
        hi: 'हल्का पटवारी / तहसील कार्यालय',
        hinglish: 'Halqa Patwari / Tehsil Office',
      },
      title: {
        en: hasPendingMutation
          ? 'Clear Pending Intkal (Mutation) & Verify Cultivable Khasra'
          : 'Verify Cultivable Khasra (Current Plot Marked Gair Mumkin)',
        hi: hasPendingMutation
          ? 'पेंडिंग इंतकाल मंजूर कराएँ व कृषि खसरा नंबर की जाँच करें'
          : 'कृषि खसरा नंबर जांचें (वर्तमान प्लॉट "गैर मुमकिन प्लाट" दर्ज है)',
        hinglish: hasPendingMutation
          ? 'Pending Intkal clear karwayein aur kheti wala Khasra confirm karein'
          : 'Kheti wala Khasra check karein (yeh plot "Gair Mumkin Plot" darj hai)',
      },
      instruction: {
        en: `${
          hasPendingMutation
            ? 'Red remarks show a pending mutation (Intkal Pending) — visit Patwari/Naib Tehsildar to get the sanctioned Intkal updated on Jamabandi. '
            : ''
        }${
          isGairMumkinPlot
            ? 'Because this Khasra is recorded as "Gair Mumkin Plot" (non-agricultural), carry the Fard of your agricultural Killa/Murabba numbers for crop schemes.'
            : ''
        }`.trim(),
        hi: `${
          hasPendingMutation
            ? 'लाल अभियुक्ति में "इंतकाल पेंडिंग" दिख रहा है — पटवारी/नायब तहसीलदार से इंतकाल तस्दीक कराकर नई जमाबंदी नकल लें। '
            : ''
        }${
          isGairMumkinPlot
            ? 'यह खसरा "गैर मुमकिन प्लाट" दर्ज है, इसलिए फसल योजनाओं के लिए अपने कृषि मुरब्बा/किल्ला नंबर की फर्द उपयोग करें।'
            : ''
        }`.trim(),
        hinglish: `${
          hasPendingMutation
            ? 'Red remarks mein "Intkal Pending" likha hai — Patwari/Tehsildar se Intkal sanction karwa kar updated Fard lein. '
            : ''
        }${
          isGairMumkinPlot
            ? 'Yeh Khasra "Gair Mumkin Plot" (non-farming) hai, isliye fasal schemes ke liye apne kheti wale Killa/Khasra ki Jamabandi lagayein.'
            : ''
        }`.trim(),
      },
      typicalTimeline: {
        en: '7–15 working days at Tehsil / E-Disha',
        hi: 'तहसील / ई-दिशा में 7–15 कार्यदिवस',
        hinglish: 'Tehsil / E-Disha mein 7–15 working days',
      },
    });
  }

  if (isTenantOrSharecropper) {
    officeFixes.push({
      stepNumber: stepNo++,
      office: {
        en: 'Gram Panchayat / Patwari / Talathi / VAO',
        hi: 'ग्राम पंचायत / पटवारी / लेखपाल / तलाठी',
        hinglish: 'Gram Panchayat / Patwari / Lekhpal / Talathi',
      },
      title: {
        en: 'Obtain Seasonal Cultivator / Sharecropper Certificate',
        hi: 'मौसमी काश्तकार / बटाईदार प्रमाण-पत्र प्राप्त करें',
        hinglish: 'Seasonal Cultivator / Bataidar Certificate banwayein',
      },
      instruction: {
        en: 'Check your state PMFBY & Agriculture portal rules for tenant farmers and carry the signed landowner consent / sharecropping certificate required in your state.',
        hi: 'बटाईदार किसानों के लिए राज्य के PMFBY व कृषि पोर्टल नियम देखें और आवश्यक सहमति पत्र/काश्तकारी प्रमाण-पत्र साथ रखें।',
        hinglish: 'Tenant/bataidar kisan ke liye apne state ke PMFBY aur Agriculture portal rules check karein aur zaroori cultivation certificate saath le jayein.',
      },
      typicalTimeline: {
        en: '2–5 working days at village revenue office',
        hi: 'ग्राम राजस्व कार्यालय में 2–5 कार्यदिवस',
        hinglish: '2–5 working days gaon revenue office mein',
      },
    });
  }

  officeFixes.push({
    stepNumber: stepNo++,
    office: {
      en: 'Nearest CSC / VLE / Krishi Sakhi / Bank Branch',
      hi: 'नजदीकी सीएससी (CSC) / बैंक शाखा / कृषि सखी',
      hinglish: 'Nazdeeki CSC Centre / Bank Branch / Krishi Sakhi',
    },
    title: {
      en: 'Verify Crop Entry & Submit Before Seasonal Cut-Off',
      hi: 'फसल प्रविष्टि जांचें और अंतिम तिथि से पहले आवेदन जमा करें',
      hinglish: 'Fasal entry confirm karein aur cut-off date se pehle form jama karein',
    },
    instruction: {
      en: 'Carry this 1-page KhetSaathi summary, certified RoR, Aadhaar, and NPCI-linked Bank Passbook to complete enrollment and collect your acknowledgement receipt.',
      hi: 'यह 1-पेज खेतसाथी सारांश, प्रमाणित भूमि रिकॉर्ड, आधार और बैंक पासबुक लेकर पंजीकरण पूरा करें और रसीद अवश्य लें।',
      hinglish: 'Yeh 1-page KhetSaathi summary, certified land record, Aadhaar aur Bank Passbook lekar form pura karwayein aur receipt zaroor lein.',
    },
    typicalTimeline: {
      en: '15–30 minutes at CSC / Bank desk',
      hi: 'सीएससी / बैंक काउंटर पर 15–30 मिनट',
      hinglish: 'CSC ya Bank counter par 15–30 minute',
    },
  });

  return {
    extraction,
    nameMatch: {
      overallStatus,
      headline: headlineMap[overallStatus],
      comparisons,
    },
    schemes: [pmfbyScheme, inputSupportScheme],
    checklist,
    officeFixes,
  };
}

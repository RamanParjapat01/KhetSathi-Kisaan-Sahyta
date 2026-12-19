import type { NameMatchTier, SchemeStatus, SupportedLang, TrilingualText } from '../shared/types';

export function tText(item: TrilingualText, lang: SupportedLang): string {
  return item[lang] || item.en;
}

export const UI_COPY: Record<string, TrilingualText> = {
  appSubtitle: {
    en: 'Scan Land Record • Check Eligibility',
    hi: 'भूमि रिकॉर्ड स्कैन • पात्रता व सुधार',
    hinglish: 'Land Record Scan • Eligibility & Fix',
  },
  navScan: {
    en: 'Scan RoR',
    hi: 'स्कैन करें',
    hinglish: 'Scan RoR',
  },
  navReport: {
    en: 'Report',
    hi: 'रिपोर्ट',
    hinglish: 'Report',
  },
  navFixes: {
    en: 'Fixes & Share',
    hi: 'सुधार व शेयर',
    hinglish: 'Fixes & Share',
  },
  uploadOutlineCta: {
    en: 'UPLOAD LAND RECORD PHOTO',
    hi: 'भूमि रिकॉर्ड फोटो चुनें',
    hinglish: 'UPLOAD LAND RECORD PHOTO',
  },
  cameraTileLabel: {
    en: 'SCAN LAND RECORD',
    hi: 'कैमरा से फोटो लें',
    hinglish: 'CAMERA SE SCAN KAREIN',
  },
  demoSectionTitle: {
    en: 'One-Click Live Sprint Demo (No Photo Needed)',
    hi: 'वन-क्लिक लाइव डेमो (बिना फोटो अपलोड किए जांचें)',
    hinglish: 'One-Click Live Demo (Bina Photo Upload Kiye)',
  },
  tryDefaultDemoBtn: {
    en: 'TRY SAMPLE DEMO RECORD',
    hi: 'सैंपल डेमो रिकॉर्ड चलाएँ',
    hinglish: 'TRY SAMPLE DEMO RECORD',
  },
  stateSelectorLabel: {
    en: 'State / UT Format (All 28 States & 8 UTs)',
    hi: 'राज्य / केंद्र शासित प्रदेश (सभी 28 राज्य व 8 UT)',
    hinglish: 'State / UT Chunein (All 28 States & 8 UTs)',
  },
  autoDetectOption: {
    en: 'Auto-Detect State & Script (Recommended)',
    hi: 'राज्य व लिपि स्वतः पहचानें (Auto-Detect)',
    hinglish: 'Auto-Detect State & Script (Recommended)',
  },
  searchStatePlaceholder: {
    en: 'Filter state or RoR name (e.g., Bihar, 7/12, Patta)...',
    hi: 'राज्य या रिकॉर्ड खोजें (जैसे बिहार, खतौनी, 7/12)...',
    hinglish: 'State ya record search karein (e.g. UP, 7/12, Patta)...',
  },
  applicantDetailsHeader: {
    en: 'Cross-Check Applicant Details (RAM-Only • Never Stored)',
    hi: 'नाम व फसल मिलान विवरण (केवल मेमोरी में • कहीं सेव नहीं होता)',
    hinglish: 'Naam aur Fasal Details (RAM-Only • Kahin Save Nahi Hota)',
  },
  aadhaarNamePlaceholder: {
    en: 'Name on Aadhaar Card (name only, NEVER Aadhaar number)',
    hi: 'आधार कार्ड पर लिखा नाम (केवल नाम लिखें, नंबर नहीं)',
    hinglish: 'Aadhaar Card wala Naam (sirf naam, Aadhaar number nahi)',
  },
  bankNamePlaceholder: {
    en: 'Name on Bank Passbook (name only, NEVER account number)',
    hi: 'बैंक पासबुक पर लिखा नाम (केवल नाम, खाता संख्या नहीं)',
    hinglish: 'Bank Passbook wala Naam (sirf naam, account number nahi)',
  },
  farmerTypeLabel: {
    en: 'Farmer Category',
    hi: 'किसान श्रेणी',
    hinglish: 'Kisan Category',
  },
  catLandowner: {
    en: 'Landowner',
    hi: 'भूमि स्वामी',
    hinglish: 'Landowner (Malik)',
  },
  catTenant: {
    en: 'Tenant',
    hi: 'किरायेदार काश्तकार',
    hinglish: 'Tenant (Kashtkar)',
  },
  catSharecropper: {
    en: 'Sharecropper',
    hi: 'बटाईदार',
    hinglish: 'Bataidar',
  },
  seasonLabel: {
    en: 'Crop Season',
    hi: 'फसल सीजन',
    hinglish: 'Fasal Season',
  },
  cropPlaceholder: {
    en: 'Crop Name (e.g., Wheat, Paddy, Soybean, Cotton)',
    hi: 'फसल का नाम (जैसे गेहूँ, धान, सोयाबीन, सरसों)',
    hinglish: 'Fasal ka naam (jaise Wheat, Gehun, Paddy, Soybean)',
  },
  questionPlaceholder: {
    en: 'Optional: Ask in English, हिन्दी, or Hinglish...',
    hi: 'वैकल्पिक: अपना सवाल बोलें या टाइप करें...',
    hinglish: 'Optional: Apna sawal bolein ya Hinglish/Hindi mein likhein...',
  },
  runCheckBtn: {
    en: 'CHECK ELIGIBILITY & FIXES',
    hi: 'पात्रता और सुधार जांचें',
    hinglish: 'ELIGIBILITY AUR FIXES CHECK KAREIN',
  },
  analyzingBtn: {
    en: 'READING RECORD & CHECKING...',
    hi: 'रिकॉर्ड पढ़ा जा रहा है...',
    hinglish: 'RECORD CHECK HO RAHA HAI...',
  },
  resetFarmerBtn: {
    en: 'Clear / Next Farmer',
    hi: 'साफ़ करें / अगला किसान',
    hinglish: 'Clear / Agla Kisan',
  },
  readAloudBtn: {
    en: 'Read Aloud',
    hi: 'सुनें (Read Aloud)',
    hinglish: 'Read Aloud (Sunein)',
  },
  stopAudioBtn: {
    en: 'Stop Audio',
    hi: 'आवाज़ रोकें',
    hinglish: 'Stop Audio',
  },
  extractedRecordTitle: {
    en: 'Normalized Land Record (RoR)',
    hi: 'सरलीकृत भूमि रिकॉर्ड विवरण',
    hinglish: 'Normalized Land Record Details',
  },
  tapJargonHint: {
    en: 'Tap any revenue term to view plain-language meaning:',
    hi: 'सरल अर्थ जानने के लिए किसी भी राजस्व शब्द को छुएँ:',
    hinglish: 'Simple matlab samajhne ke liye kisi bhi revenue word par tap karein:',
  },
  schemesSectionTitle: {
    en: 'Scheme Readiness (2 Checked)',
    hi: 'योजना पात्रता तत्परता (2 जाँची गईं)',
    hinglish: 'Scheme Readiness Check (2 Schemes)',
  },
  checklistTitle: {
    en: 'Documents to Carry',
    hi: 'साथ ले जाने वाले दस्तावेज़',
    hinglish: 'Saath Le Jaane Wale Documents',
  },
  fixesTitle: {
    en: 'Step-by-Step Revenue Office / CSC Fix Guide',
    hi: 'तहसील / पटवारी / सीएससी सुधार मार्गदर्शिका',
    hinglish: 'Step-by-Step Patwari / Tehsil / CSC Fix Guide',
  },
  qaTitle: {
    en: 'Voice & Text Q&A (Grounded on Your Record)',
    hi: 'आवाज़ व चैट प्रश्नोत्तर (आपके रिकॉर्ड पर आधारित)',
    hinglish: 'Voice & Text Q&A (Aapke Record Par Based)',
  },
  askBtn: {
    en: 'ASK KHETSAATHI',
    hi: 'सवाल पूछें',
    hinglish: 'SAWAL POOCHHEIN',
  },
  exportSummaryBtn: {
    en: 'DOWNLOAD / SHARE 1-PAGE SUMMARY',
    hi: '1-पेज सारांश डाउनलोड / शेयर करें',
    hinglish: '1-PAGE SUMMARY DOWNLOAD / SHARE KAREIN',
  },
  printSummaryBtn: {
    en: 'PRINT / SAVE AS PDF',
    hi: 'प्रिंट / PDF सेव करें',
    hinglish: 'PRINT / PDF SAVE KAREIN',
  },
  emptyReportNotice: {
    en: 'Tap "Try Sample Demo Record" or upload a land record photo on the Scan tab first.',
    hi: 'कृपया पहले "स्कैन करें" टैब पर सैंपल डेमो चुनें या भूमि रिकॉर्ड की फोटो अपलोड करें।',
    hinglish: 'Pehle Scan tab par "Try Sample Demo Record" dabayein ya land record photo upload karein.',
  },
  disclaimerFooter: {
    en: 'Privacy & Disclaimer: Photos and names are processed strictly in RAM and never saved. KhetSaathi is an AI assistive check, not an official government title deed.',
    hi: 'गोपनीयता व अस्वीकरण: फोटो व नाम केवल RAM में प्रोसेस होते हैं, कहीं सेव नहीं होते। खेतसाथी एक सहायक जाँच है, आधिकारिक सरकारी प्रमाण नहीं।',
    hinglish: 'Privacy & Note: Photo aur naam sirf RAM mein process hote hain, kahin save nahi hote. KhetSaathi ek AI helper hai, official sarkari praman nahi.',
  },
};

export const MATCH_TIER_LABELS: Record<NameMatchTier, TrilingualText> = {
  verified: {
    en: 'Verified',
    hi: 'सत्यापित (Verified)',
    hinglish: 'Verified (Match Sahi)',
  },
  possible_variation: {
    en: 'Possible Variation',
    hi: 'संभावित अंतर (Possible Variation)',
    hinglish: 'Possible Variation (Halka Farak)',
  },
  critical_mismatch: {
    en: 'Critical Mismatch',
    hi: 'गंभीर नाम अंतर (Critical Mismatch)',
    hinglish: 'Critical Mismatch (Naam Alag)',
  },
  not_provided: {
    en: 'Not Provided',
    hi: 'दर्ज नहीं (Not Provided)',
    hinglish: 'Not Provided',
  },
};

export const SCHEME_STATUS_LABELS: Record<SchemeStatus, TrilingualText> = {
  ready: {
    en: 'Paperwork Ready',
    hi: 'कागज़ात तैयार',
    hinglish: 'Paperwork Ready',
  },
  action_needed: {
    en: 'Fix Needed First',
    hi: 'पहले सुधार आवश्यक',
    hinglish: 'Pehle Fix Zaroori',
  },
  check_tenant_rules: {
    en: 'Verify Cultivator Proof',
    hi: 'बटाईदार प्रमाण जांचें',
    hinglish: 'Cultivator Proof Check Karein',
  },
};

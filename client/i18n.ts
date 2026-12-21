import type { NameMatchTier, SchemeStatus, SupportedLang, TrilingualText } from '../shared/types';

export function tText(item: TrilingualText, lang: SupportedLang): string {
  return item[lang] || item.en;
}

export const UI_COPY: Record<string, TrilingualText> = {
  appBrand: {
    en: 'KhetSaathi',
    hi: 'खेतसाथी',
    hinglish: 'KhetSaathi',
  },
  appSubtitle: {
    en: 'Photo in, eligibility & fixes out',
    hi: 'फोटो डालें, पात्रता व सुधार जानें',
    hinglish: 'Photo daalein, eligibility aur fixes paayein',
  },
  heroTitle: {
    en: 'Check your land record before schemes get blocked.',
    hi: 'योजना अटकने से पहले अपना भूमि रिकॉर्ड जांचें।',
    hinglish: 'Scheme atakne se pehle apna land record check karein.',
  },
  heroSubtitle: {
    en: 'Spot name mismatches, convert local land units, and check Crop Insurance & Input Support readiness in seconds.',
    hi: 'नाम की गड़बड़ी पकड़ें, क्षेत्रीय रकबा बदलें और फसल बीमा व इनपुट सहायता की तैयारी तुरंत जांचें।',
    hinglish: 'Naam mismatch pakdein, local area convert karein aur Crop Insurance & Input Support readiness turant jaanein.',
  },
  privacyPill: {
    en: 'RAM-only • Nothing saved',
    hi: 'केवल RAM • कुछ सेव नहीं',
    hinglish: 'RAM-only • Kuch save nahi',
  },
  privacyDetail: {
    en: 'Processed strictly in memory. Zero files, Aadhaar names, or reports stored on device.',
    hi: 'केवल अस्थायी मेमोरी में जाँच। डिवाइस या सर्वर पर कोई फ़ाइल, नाम या रिपोर्ट सेव नहीं होती।',
    hinglish: 'Sirf RAM mein process hota hai. Koi file, naam ya report device ya server par save nahi hoti.',
  },
  navScan: {
    en: 'Scan',
    hi: 'स्कैन',
    hinglish: 'Scan',
  },
  navReport: {
    en: 'Report',
    hi: 'रिपोर्ट',
    hinglish: 'Report',
  },
  navFixes: {
    en: 'Fixes',
    hi: 'सुधार',
    hinglish: 'Fixes',
  },
  langSwitcherAria: {
    en: 'Choose language',
    hi: 'भाषा चुनें',
    hinglish: 'Language chunein',
  },
  themeToDarkAria: {
    en: 'Switch to dark mode',
    hi: 'डार्क मोड चालू करें',
    hinglish: 'Dark mode on karein',
  },
  themeToLightAria: {
    en: 'Switch to light mode',
    hi: 'लाइट मोड चालू करें',
    hinglish: 'Light mode on karein',
  },
  uploadModeAria: {
    en: 'Choose upload format',
    hi: 'अपलोड प्रकार चुनें',
    hinglish: 'Upload mode chunein',
  },
  modePhoto: {
    en: 'Upload Photo',
    hi: 'फोटो अपलोड',
    hinglish: 'Upload Photo',
  },
  modePdf: {
    en: 'Upload PDF',
    hi: 'PDF अपलोड',
    hinglish: 'Upload PDF',
  },
  dropPhotoTitle: {
    en: 'Tap to upload or drag photo here',
    hi: 'फोटो चुनने के लिए टैप करें या यहाँ छोड़ें',
    hinglish: 'Photo select karein ya yahan drag karein',
  },
  dropPdfTitle: {
    en: 'Tap to select or drag PDF here',
    hi: 'PDF चुनने के लिए टैप करें या यहाँ छोड़ें',
    hinglish: 'PDF select karein ya yahan drag karein',
  },
  dropActiveTitle: {
    en: 'Drop file to scan in memory',
    hi: 'फ़ाइल स्कैन करने के लिए छोड़ें',
    hinglish: 'File scan karne ke liye chhod dein',
  },
  photoHelperHint: {
    en: 'Max 8 MB • JPG / PNG / WebP',
    hi: 'अधिकतम 8 MB • JPG / PNG / WebP',
    hinglish: 'Max 8 MB • JPG / PNG / WebP',
  },
  pdfHelperHint: {
    en: 'Max 8 MB • Official Jamabandi / Khatauni / 7/12 PDF',
    hi: 'अधिकतम 8 MB • आधिकारिक जमाबंदी / खतौनी / 7/12 PDF',
    hinglish: 'Max 8 MB • Official Jamabandi / Khatauni / 7/12 PDF',
  },
  captureCameraBtn: {
    en: 'Use Rear Camera',
    hi: 'कैमरे से फोटो लें',
    hinglish: 'Camera se Click Karein',
  },
  replaceFileBtn: {
    en: 'Replace',
    hi: 'बदलें',
    hinglish: 'Replace',
  },
  removeFileBtn: {
    en: 'Remove',
    hi: 'हटाएँ',
    hinglish: 'Remove',
  },
  photoReadyStatus: {
    en: 'Photo ready',
    hi: 'फोटो तैयार',
    hinglish: 'Photo ready',
  },
  pdfReadyStatus: {
    en: 'PDF scan-ready',
    hi: 'PDF तैयार',
    hinglish: 'PDF ready',
  },
  pdfDocLabel: {
    en: 'PDF Land Record Document',
    hi: 'PDF भूमि रिकॉर्ड दस्तावेज़',
    hinglish: 'PDF Land Record Document',
  },
  switchModeToPdf: {
    en: 'Switch to PDF',
    hi: 'PDF पर जाएँ',
    hinglish: 'PDF mode',
  },
  switchModeToPhoto: {
    en: 'Switch to Photo',
    hi: 'फोटो पर जाएँ',
    hinglish: 'Photo mode',
  },
  cameraTileLabel: {
    en: 'Scan Land Record',
    hi: 'कैमरे से स्कैन करें',
    hinglish: 'Camera se Scan Karein',
  },
  pdfTileLabel: {
    en: 'Select PDF File',
    hi: 'PDF फ़ाइल चुनें',
    hinglish: 'PDF File Chunein',
  },
  optionalVerifyTitle: {
    en: 'Optional — unlocks mismatch detection',
    hi: 'वैकल्पिक — नाम मिलान जाँच के लिए',
    hinglish: 'Optional — mismatch check unlock karein',
  },
  optionalVerifyHint: {
    en: 'Enter names only. Never type Aadhaar numbers or bank account numbers.',
    hi: 'केवल नाम लिखें। आधार संख्या या बैंक खाता संख्या कभी दर्ज न करें।',
    hinglish: 'Sirf naam likhein. Aadhaar number ya bank account number kabhi mat daalein.',
  },
  aadhaarFieldLabel: {
    en: 'Name on Aadhaar',
    hi: 'आधार पर लिखा नाम',
    hinglish: 'Aadhaar wala Naam',
  },
  bankFieldLabel: {
    en: 'Name on Bank Passbook',
    hi: 'बैंक पासबुक पर लिखा नाम',
    hinglish: 'Bank Passbook wala Naam',
  },
  aadhaarNamePlaceholder: {
    en: 'e.g., Rameshwar Kumar',
    hi: 'जैसे: रामेश्वर कुमार',
    hinglish: 'jaise: Rameshwar Kumar',
  },
  bankNamePlaceholder: {
    en: 'e.g., Ramesh Kumar',
    hi: 'जैसे: रमेश कुमार',
    hinglish: 'jaise: Ramesh Kumar',
  },
  moreOptionsLabel: {
    en: 'State, crop & voice question',
    hi: 'राज्य, फसल व मौखिक प्रश्न',
    hinglish: 'State, fasal aur voice sawal',
  },
  stateSelectorLabel: {
    en: 'State / UT Format (All 28 States & 8 UTs)',
    hi: 'राज्य / केंद्र शासित प्रदेश (28 राज्य व 8 UT)',
    hinglish: 'State / UT Format (All 28 States & 8 UTs)',
  },
  autoDetectOption: {
    en: 'Auto-Detect State & Script (Recommended)',
    hi: 'राज्य व लिपि स्वतः पहचानें (Auto-Detect)',
    hinglish: 'Auto-Detect State & Script (Recommended)',
  },
  searchStatePlaceholder: {
    en: 'Filter state or RoR name (e.g., Bihar, 7/12, Patta)',
    hi: 'राज्य या रिकॉर्ड खोजें (जैसे बिहार, खतौनी, 7/12)',
    hinglish: 'State ya record search karein (e.g. UP, 7/12, Patta)',
  },
  farmerTypeLabel: {
    en: 'Farmer Category',
    hi: 'किसान श्रेणी',
    hinglish: 'Kisan Category',
  },
  catLandowner: {
    en: 'Landowner',
    hi: 'भूमि स्वामी',
    hinglish: 'Landowner',
  },
  catTenant: {
    en: 'Tenant',
    hi: 'किरायेदार',
    hinglish: 'Tenant',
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
  seasonRabi: {
    en: 'Rabi',
    hi: 'रबी',
    hinglish: 'Rabi',
  },
  seasonKharif: {
    en: 'Kharif',
    hi: 'खरीफ',
    hinglish: 'Kharif',
  },
  seasonZaid: {
    en: 'Zaid',
    hi: 'जायद',
    hinglish: 'Zaid',
  },
  cropFieldLabel: {
    en: 'Crop Name',
    hi: 'फसल का नाम',
    hinglish: 'Fasal ka Naam',
  },
  cropPlaceholder: {
    en: 'e.g., Wheat, Paddy, Soybean, Cotton',
    hi: 'जैसे: गेहूँ, धान, सोयाबीन, कपास',
    hinglish: 'jaise: Wheat, Gehun, Paddy, Soybean',
  },
  questionFieldLabel: {
    en: 'Ask a Question (Optional)',
    hi: 'अपना प्रश्न पूछें (वैकल्पिक)',
    hinglish: 'Apna Sawal Poochhein (Optional)',
  },
  questionPlaceholder: {
    en: 'Ask in English, हिन्दी, or Hinglish...',
    hi: 'हिन्दी, English या Hinglish में बोलें या लिखें...',
    hinglish: 'English, Hindi ya Hinglish mein poochhein...',
  },
  runCheckBtn: {
    en: 'Check Eligibility & Fixes',
    hi: 'पात्रता और सुधार जांचें',
    hinglish: 'Eligibility aur Fixes Check Karein',
  },
  analyzingBtn: {
    en: 'Analyzing record...',
    hi: 'रिकॉर्ड की जाँच हो रही है...',
    hinglish: 'Record check ho raha hai...',
  },
  analyzingPdfBtn: {
    en: 'Analyzing PDF...',
    hi: 'PDF की जाँच हो रही है...',
    hinglish: 'PDF check ho rahi hai...',
  },
  scanStep1: {
    en: 'Reading land record',
    hi: 'भूमि रिकॉर्ड पढ़ा जा रहा है',
    hinglish: 'Land record padha ja raha hai',
  },
  scanStep2: {
    en: 'Matching names & converting units',
    hi: 'नाम मिलान और रकबा रूपांतरण',
    hinglish: 'Naam match aur unit conversion',
  },
  scanStep3: {
    en: 'Checking scheme readiness',
    hi: 'योजना पात्रता की जाँच',
    hinglish: 'Scheme readiness check',
  },
  scanProgressCaption: {
    en: 'RAM-only • zero files stored',
    hi: 'केवल RAM में • कोई फ़ाइल सेव नहीं',
    hinglish: 'RAM-only • zero files stored',
  },
  trustTitle: {
    en: 'Built for village paperwork',
    hi: 'किसान और CSC उपयोग के लिए सुरक्षित',
    hinglish: 'Gaon aur CSC paper check ke liye banaya gaya',
  },
  trustItem1Title: {
    en: 'All 28 States & 8 UTs',
    hi: 'सभी 28 राज्य और 8 UT',
    hinglish: 'All 28 States & 8 UTs',
  },
  trustItem1Desc: {
    en: 'Jamabandi, Khatauni, 7/12, RTC, Patta, Khatian & regional scripts.',
    hi: 'जमाबंदी, खतौनी, 7/12, RTC, पट्टा, खतियान और क्षेत्रीय लिपियाँ।',
    hinglish: 'Jamabandi, Khatauni, 7/12, RTC, Patta, Khatian & regional scripts.',
  },
  trustItem2Title: {
    en: 'Safe for shared CSC phones',
    hi: 'साझा CSC फ़ोन के लिए सुरक्षित',
    hinglish: 'Shared CSC phones ke liye safe',
  },
  trustItem2Desc: {
    en: 'No login, no database, no localStorage retention of farmer data.',
    hi: 'न लॉगिन, न डेटाबेस, न ब्राउज़र स्टोरेज में किसी किसान का डेटा।',
    hinglish: 'No login, no database, aur localStorage mein koi farmer data nahi.',
  },
  trustItem3Title: {
    en: 'Deterministic rules + OCR',
    hi: 'सटीक नियम जाँच + AI OCR',
    hinglish: 'Clear rules + AI OCR',
  },
  trustItem3Desc: {
    en: 'Catch spelling mismatches, convert Kanal/Bigha/Guntha & explain jargon.',
    hi: 'वर्तनी अंतर पकड़ें, कनाल/बीघा/गुंठा बदलें और राजस्व शब्द समझें।',
    hinglish: 'Spelling mismatch pakdein, Kanal/Bigha/Guntha badlein aur words samjhein.',
  },
  demoEyebrow: {
    en: 'TRY INSTANT DEMO',
    hi: 'तुरंत डेमो देखें',
    hinglish: 'TRY INSTANT DEMO',
  },
  demoSubnote: {
    en: 'No photo needed — runs a synthetic sample record instantly.',
    hi: 'बिना फोटो अपलोड किए सिंथेटिक सैंपल रिकॉर्ड से तुरंत जाँचें।',
    hinglish: 'Bina photo ke synthetic sample record turant check karein.',
  },
  inputBadgePdf: {
    en: 'PDF',
    hi: 'PDF',
    hinglish: 'PDF',
  },
  inputBadgePhoto: {
    en: 'Photo',
    hi: 'फोटो',
    hinglish: 'Photo',
  },
  sampleBadge: {
    en: 'Demo Sample',
    hi: 'डेमो सैंपल',
    hinglish: 'Demo Sample',
  },
  confidenceLabel: {
    en: 'Confidence',
    hi: 'विश्वसनीयता',
    hinglish: 'Confidence',
  },
  confHigh: {
    en: 'High',
    hi: 'उच्च',
    hinglish: 'High',
  },
  confMedium: {
    en: 'Medium',
    hi: 'मध्यम',
    hinglish: 'Medium',
  },
  confLow: {
    en: 'Low',
    hi: 'कम',
    hinglish: 'Low',
  },
  areaOriginalLabel: {
    en: 'Original Unit',
    hi: 'मूल इकाई',
    hinglish: 'Original Unit',
  },
  areaAcresLabel: {
    en: 'Acres',
    hi: 'एकड़',
    hinglish: 'Acres',
  },
  areaHectaresLabel: {
    en: 'Hectares',
    hi: 'हेक्टेयर',
    hinglish: 'Hectares',
  },
  approxTag: {
    en: 'approx.',
    hi: 'लगभग',
    hinglish: 'approx.',
  },
  nameBreakdownTitle: {
    en: 'Name Match Breakdown',
    hi: 'नाम मिलान विवरण',
    hinglish: 'Name Match Breakdown',
  },
  noNameComparisons: {
    en: 'Add an Aadhaar or Bank Passbook name on the Scan tab to unlock mismatch detection.',
    hi: 'नाम मिलान जाँचने के लिए स्कैन टैब पर आधार या बैंक पासबुक का नाम लिखें।',
    hinglish: 'Mismatch check karne ke liye Scan tab par Aadhaar ya Bank naam daalein.',
  },
  extractedRecordTitle: {
    en: 'Land Record Details',
    hi: 'भूमि रिकॉर्ड विवरण',
    hinglish: 'Land Record Details',
  },
  fieldRecordType: {
    en: 'Record Type',
    hi: 'रिकॉर्ड प्रकार',
    hinglish: 'Record Type',
  },
  fieldPlotNumbers: {
    en: 'Plot / Khasra / Gat',
    hi: 'खसरा / गाटा / प्लॉट',
    hinglish: 'Plot / Khasra / Gat',
  },
  fieldKhata: {
    en: 'Khata / Khewat / Khatauni',
    hi: 'खाता / खेवट / खतौनी',
    hinglish: 'Khata / Khewat / Khatauni',
  },
  fieldLocation: {
    en: 'Location',
    hi: 'स्थान',
    hinglish: 'Location',
  },
  fieldOwners: {
    en: 'Recorded Owner(s)',
    hi: 'दर्ज खातेदार / मालिक',
    hinglish: 'Recorded Owner(s)',
  },
  coOwnerBadge: {
    en: 'Co-owner',
    hi: 'सह-खातेदार',
    hinglish: 'Co-owner',
  },
  guardianLabel: {
    en: 'Guardian',
    hi: 'पिता/पति',
    hinglish: 'Guardian',
  },
  fieldYear: {
    en: 'Year',
    hi: 'वर्ष',
    hinglish: 'Year',
  },
  fieldCrops: {
    en: 'Crops Recorded',
    hi: 'दर्ज फसलें',
    hinglish: 'Recorded Fasal',
  },
  unclearFieldsTitle: {
    en: 'Blurred or unclear fields detected',
    hi: 'कुछ फ़ील्ड धुँधले या अस्पष्ट हैं',
    hinglish: 'Kuch fields blurred ya unclear hain',
  },
  reuploadClearerBtn: {
    en: 'Re-upload clearer photo',
    hi: 'साफ फोटो दोबारा अपलोड करें',
    hinglish: 'Saaf photo dobara upload karein',
  },
  tapJargonHint: {
    en: 'Revenue term explainer',
    hi: 'राजस्व शब्दों का सरल अर्थ',
    hinglish: 'Revenue terms ka simple matlab',
  },
  jargonSubhint: {
    en: 'Tap any term for a plain-language explanation.',
    hi: 'सरल अर्थ जानने के लिए किसी भी शब्द पर टैप करें।',
    hinglish: 'Simple matlab samajhne ke liye kisi bhi word par tap karein.',
  },
  closeLabel: {
    en: 'Close',
    hi: 'बंद करें',
    hinglish: 'Band karein',
  },
  schemesSectionTitle: {
    en: 'Scheme Readiness',
    hi: 'योजना पात्रता तत्परता',
    hinglish: 'Scheme Readiness',
  },
  schemesCountChip: {
    en: '2 checked',
    hi: '2 योजनाएँ',
    hinglish: '2 checked',
  },
  illustrativeBadge: {
    en: 'Illustrative • Verify on State Portal',
    hi: 'उदाहरणात्मक • राज्य पोर्टल पर सत्यापित करें',
    hinglish: 'Illustrative • State Portal par verify karein',
  },
  viewFixesLink: {
    en: 'See fix steps',
    hi: 'सुधार चरण देखें',
    hinglish: 'Fix steps dekhein',
  },
  goToFixesBtn: {
    en: 'Open Fixes, Q&A & Summary',
    hi: 'सुधार, प्रश्नोत्तर व सारांश खोलें',
    hinglish: 'Fixes, Q&A & Summary Kholein',
  },
  rescanBtn: {
    en: 'Scan another',
    hi: 'नया स्कैन',
    hinglish: 'New scan',
  },
  resetFarmerBtn: {
    en: 'Clear',
    hi: 'साफ़ करें',
    hinglish: 'Clear',
  },
  readAloudBtn: {
    en: 'Read aloud',
    hi: 'सुनें',
    hinglish: 'Read aloud',
  },
  stopAudioBtn: {
    en: 'Stop',
    hi: 'रोकें',
    hinglish: 'Stop',
  },
  checklistTitle: {
    en: 'Documents to carry',
    hi: 'साथ ले जाने वाले दस्तावेज़',
    hinglish: 'Saath le jaane wale documents',
  },
  fixesTitle: {
    en: 'Action timeline',
    hi: 'सुधार कार्य चरण',
    hinglish: 'Step-by-step fix timeline',
  },
  fixesSubtitle: {
    en: 'Tap circles to tick off steps while reviewing (kept in memory only).',
    hi: 'समीक्षा के दौरान चरण चिह्नित करने के लिए गोले पर टैप करें (केवल मेमोरी में)।',
    hinglish: 'Review karte waqt steps tick karein (sirf RAM mein rehta hai).',
  },
  stepsDoneSuffix: {
    en: 'done',
    hi: 'पूर्ण',
    hinglish: 'done',
  },
  qaTitle: {
    en: 'Ask about this record',
    hi: 'इस रिकॉर्ड पर सवाल पूछें',
    hinglish: 'Is record par sawal poochhein',
  },
  qaSubtitle: {
    en: 'Grounded strictly on your extracted record and eligibility checks.',
    hi: 'आपके निकाले गए रिकॉर्ड और पात्रता जाँच पर आधारित उत्तर।',
    hinglish: 'Sirf aapke record aur eligibility check par based jawab.',
  },
  qaEmptyHint: {
    en: 'Pick a quick question below or ask using voice or text.',
    hi: 'नीचे से त्वरित प्रश्न चुनें या बोलकर/लिखकर पूछें।',
    hinglish: 'Neeche se quick sawal chunein ya voice/text se poochhein.',
  },
  quickQ1: {
    en: 'Why could my insurance claim be delayed?',
    hi: 'मेरा बीमा दावा क्यों अटक सकता है?',
    hinglish: 'Mera insurance claim kyun delay ho sakta hai?',
  },
  quickQ2: {
    en: 'What documents should I take to Tehsil or CSC?',
    hi: 'तहसील या CSC कौन से कागज़ ले जाऊँ?',
    hinglish: 'Tehsil ya CSC kaun se documents le jaaun?',
  },
  quickQ3: {
    en: 'Explain my land area in Acres and Hectares',
    hi: 'मेरी ज़मीन का रकबा एकड़ व हेक्टेयर में समझाएँ',
    hinglish: 'Mera area Acre aur Hectare mein samjhao',
  },
  askBtn: {
    en: 'Send',
    hi: 'भेजें',
    hinglish: 'Send',
  },
  micAria: {
    en: 'Speak question',
    hi: 'बोलकर प्रश्न पूछें',
    hinglish: 'Bolkar sawal poochhein',
  },
  exportCardTitle: {
    en: '1-page summary',
    hi: '1-पेज सारांश',
    hinglish: '1-page summary',
  },
  exportCardDesc: {
    en: 'Share at a CSC centre or print a crisp black-and-white sheet for the Patwari.',
    hi: 'CSC केंद्र पर शेयर करें या पटवारी के लिए साफ ब्लैक-एंड-व्हाइट शीट प्रिंट करें।',
    hinglish: 'CSC par share karein ya Patwari ke liye clean black-and-white sheet print karein.',
  },
  exportSummaryBtn: {
    en: 'Download / Share',
    hi: 'डाउनलोड / शेयर',
    hinglish: 'Download / Share',
  },
  printSummaryBtn: {
    en: 'Print / Save PDF',
    hi: 'प्रिंट / PDF सेव',
    hinglish: 'Print / Save PDF',
  },
  emptyReportTitle: {
    en: 'No record scanned yet',
    hi: 'अभी कोई रिकॉर्ड स्कैन नहीं हुआ',
    hinglish: 'Abhi koi record scan nahi hua',
  },
  emptyReportNotice: {
    en: 'Upload a land record photo or PDF on the Scan tab, or launch an instant demo record.',
    hi: 'स्कैन टैब पर भूमि रिकॉर्ड फोटो या PDF अपलोड करें, या तुरंत डेमो रिकॉर्ड चलाएँ।',
    hinglish: 'Scan tab par land record photo ya PDF upload karein, ya instant demo try karein.',
  },
  backToScanBtn: {
    en: 'Go to Scan',
    hi: 'स्कैन पर जाएँ',
    hinglish: 'Scan par jaayein',
  },
  tryDefaultDemoBtn: {
    en: 'Try Sample Demo',
    hi: 'सैंपल डेमो चलाएँ',
    hinglish: 'Try Sample Demo',
  },
  errFileTooLarge: {
    en: 'File exceeds the 8 MB limit. Please choose a smaller photo or compressed PDF.',
    hi: 'फ़ाइल 8 MB से बड़ी है। कृपया छोटी फोटो या कॉम्पैक्ट PDF चुनें।',
    hinglish: 'File 8 MB limit se badi hai. Chhoti photo ya compressed PDF select karein.',
  },
  errInvalidPdf: {
    en: 'This does not look like a valid PDF file. Please select a genuine .pdf document or switch to Upload Photo.',
    hi: 'यह सही PDF फ़ाइल नहीं है। कृपया असली .pdf दस्तावेज़ चुनें या "फोटो अपलोड" पर जाएँ।',
    hinglish: 'Yeh valid PDF file nahi lag rahi. Asli .pdf document select karein ya Upload Photo mode chunein.',
  },
  errInvalidPhoto: {
    en: 'Unsupported image format. Please choose a JPG, PNG, or WebP photo.',
    hi: 'अमान्य फोटो फ़ॉर्मेट। कृपया JPG, PNG या WebP फोटो चुनें।',
    hinglish: 'Yeh image format supported nahi hai. JPG, PNG ya WebP photo select karein.',
  },
  errPasswordProtectedPdf: {
    en: 'This PDF appears to be password-protected or corrupted. Unlock the PDF first or upload a clear photo/screenshot.',
    hi: 'यह PDF पासवर्ड-सुरक्षित या खराब है। पहले इसे अनलॉक करें या इसके पन्नों की साफ फोटो/स्क्रीनशॉट अपलोड करें।',
    hinglish: 'Yeh PDF password-protected ya corrupt hai. Pehle unlock karein ya saaf photo/screenshot upload karein.',
  },
  errModelBusy: {
    en: 'AI service is temporarily busy. Your selected photo/PDF is still in memory — tap Retry in a few seconds.',
    hi: 'AI सेवा अस्थायी रूप से व्यस्त है। आपकी चुनी गई फोटो/PDF अभी तैयार है — कुछ सेकंड बाद पुनः प्रयास करें।',
    hinglish: 'AI service abhi temporary busy hai. Aapka selected photo/PDF abhi bhi ready hai — kuch second baad Retry dabayein.',
  },
  errMissingFile: {
    en: 'Upload a land record photo (JPG/PNG/WebP) or PDF, or tap one of the instant demo records.',
    hi: 'कृपया भूमि रिकॉर्ड की फोटो या PDF चुनें, या किसी एक डेमो रिकॉर्ड पर टैप करें।',
    hinglish: 'Land record photo ya PDF upload karein, ya instant demo record par tap karein.',
  },
  errNetwork: {
    en: 'Network connection error. Check internet connectivity and try again.',
    hi: 'नेटवर्क त्रुटि। कृपया इंटरनेट कनेक्शन जाँचकर पुनः प्रयास करें।',
    hinglish: 'Network issue hai. Internet check karke dobara try karein.',
  },
  errGenericAnalyze: {
    en: 'Unable to check record right now.',
    hi: 'अभी रिकॉर्ड जाँचा नहीं जा सका।',
    hinglish: 'Abhi record check nahi ho paya.',
  },
  errQaReach: {
    en: 'Could not reach KhetSaathi Q&A right now.',
    hi: 'अभी प्रश्नोत्तर सेवा से संपर्क नहीं हो सका।',
    hinglish: 'Abhi Q&A server se connect nahi ho paya.',
  },
  retryBtn: {
    en: 'Retry now',
    hi: 'पुनः प्रयास करें',
    hinglish: 'Retry karein',
  },
  dismissAria: {
    en: 'Dismiss message',
    hi: 'संदेश हटाएँ',
    hinglish: 'Message hatayein',
  },
  printBannerTitle: {
    en: 'KhetSaathi — Land Record & Scheme Readiness Sheet',
    hi: 'खेतसाथी — भूमि रिकॉर्ड एवं योजना पात्रता पत्रक',
    hinglish: 'KhetSaathi — Land Record & Scheme Readiness Sheet',
  },
  disclaimerFooter: {
    en: 'Photos, PDFs & names stay in RAM and are never saved. KhetSaathi is an AI assistive check, not an official government title deed.',
    hi: 'फोटो, PDF व नाम केवल RAM में प्रोसेस होते हैं, कभी सेव नहीं होते। खेतसाथी एक सहायक जाँच है, आधिकारिक सरकारी प्रमाण नहीं।',
    hinglish: 'Photo, PDF aur naam sirf RAM mein process hote hain, save nahi hote. KhetSaathi ek AI helper hai, official sarkari praman nahi.',
  },
};

export const MATCH_TIER_LABELS: Record<NameMatchTier, TrilingualText> = {
  verified: {
    en: 'Verified',
    hi: 'सत्यापित',
    hinglish: 'Verified',
  },
  possible_variation: {
    en: 'Possible Variation',
    hi: 'संभावित अंतर',
    hinglish: 'Possible Variation',
  },
  critical_mismatch: {
    en: 'Critical Mismatch',
    hi: 'गंभीर अंतर',
    hinglish: 'Critical Mismatch',
  },
  not_provided: {
    en: 'Not Provided',
    hi: 'दर्ज नहीं',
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
    hi: 'पहले सुधार करें',
    hinglish: 'Pehle Fix Zaroori',
  },
  check_tenant_rules: {
    en: 'Verify Cultivator Proof',
    hi: 'बटाईदार प्रमाण जांचें',
    hinglish: 'Cultivator Proof Check',
  },
};

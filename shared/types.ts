export type SupportedLang = 'en' | 'hi' | 'hinglish';

export type InputFileType = 'image' | 'pdf';

export interface TrilingualText {
  en: string;
  hi: string;
  hinglish: string;
}

export type NameMatchTier =
  | 'verified'
  | 'possible_variation'
  | 'critical_mismatch'
  | 'not_provided';

export type FarmerCategory = 'landowner' | 'tenant' | 'sharecropper';
export type CropSeason = 'rabi' | 'kharif' | 'zaid';

// Strictly the 2 schemes from the sprint deck ONLY
export type SchemeId = 'crop_insurance_pmfby' | 'input_support';
export type SchemeStatus = 'ready' | 'action_needed' | 'check_tenant_rules';

export interface AreaMeasurement {
  rawText: string;
  originalValue: number | null;
  secondaryValue?: number | null; // e.g., Marla in "12 Kanal 4 Marla" or Guntha in "1 Ha 20 R"
  originalUnit: string;
  acres: number | null;
  hectares: number | null;
  isApproximate: boolean;
  conversionNote: TrilingualText;
}

export interface OwnerEntry {
  nameOriginal: string;
  nameLatin: string;
  fatherOrHusbandName: string | null;
  shareText: string | null;
}

export interface JargonItem {
  term: string;
  meaning: TrilingualText;
}

export interface LandRecordExtraction {
  detectedStateCode: string;
  detectedStateName: TrilingualText;
  documentType: string;
  originalScript: string;
  ownerName: string; // Primary / first listed owner (original script)
  ownerNameLatin: string; // Primary / first listed owner (Latin script)
  owners: OwnerEntry[]; // Full list including all co-owners (खातेदार / सह-खातेदार)
  khataNumber: string | null;
  khatauniNumber: string | null;
  plotNumbers: string[];
  area: AreaMeasurement;
  location: {
    village: string | null;
    tehsilOrTaluka: string | null;
    district: string | null;
  };
  cropsRecorded: string[];
  recordYear: string | null;
  mutationNote: string | null;
  jargonGlossary: JargonItem[];
  legibilityIssues: TrilingualText[];
  missingFields: string[];
  confidence: 'high' | 'medium' | 'low';
}

export interface ApplicantDetails {
  selectedState: string; // 'AUTO' or 2-letter Indian State/UT code
  aadhaarName?: string;
  bankPassbookName?: string;
  farmerCategory: FarmerCategory;
  season: CropSeason;
  cropName?: string;
  question?: string;
  lang: SupportedLang;
}

export interface NamePairComparison {
  pairId: 'ror_vs_aadhaar' | 'ror_vs_bank' | 'aadhaar_vs_bank';
  label: TrilingualText;
  leftValue: string;
  rightValue: string;
  normalizedLeft: string;
  normalizedRight: string;
  similarityScore: number; // 0.00 - 1.00
  status: NameMatchTier;
  detail: TrilingualText;
}

export interface SchemeAssessment {
  schemeId: SchemeId;
  title: TrilingualText;
  badgeNote?: TrilingualText; // e.g., illustrative portal verification banner for Input Support
  status: SchemeStatus;
  summary: TrilingualText;
  checks: Array<{
    passed: boolean;
    text: TrilingualText;
  }>;
  portalVerifyNote: TrilingualText;
}

export interface ChecklistItem {
  id: string;
  title: TrilingualText;
  status: 'ready' | 'fix_required' | 'carry_copy';
  note: TrilingualText;
}

export interface OfficeFixStep {
  stepNumber: number;
  office: TrilingualText;
  title: TrilingualText;
  instruction: TrilingualText;
  typicalTimeline: TrilingualText;
}

export interface AnalysisResponse {
  requestId: string;
  analyzedAtIso: string;
  source: 'upload' | 'sample';
  inputType?: InputFileType;
  sampleId?: string;
  extraction: LandRecordExtraction;
  applicantEcho: {
    aadhaarName: string;
    bankPassbookName: string;
    farmerCategory: FarmerCategory;
    season: CropSeason;
    cropName: string;
  };
  nameMatch: {
    overallStatus: NameMatchTier;
    headline: TrilingualText;
    comparisons: NamePairComparison[];
  };
  schemes: SchemeAssessment[];
  checklist: ChecklistItem[];
  officeFixes: OfficeFixStep[];
  initialAnswer?: TrilingualText;
}

export interface SamplePreset {
  id: string;
  badgeColor: 'yellow' | 'sky' | 'mint' | 'lavender';
  label: TrilingualText;
  subtitle: TrilingualText;
  defaultApplicant: Omit<ApplicantDetails, 'lang'>;
  extraction: LandRecordExtraction;
}

export interface StateRecordMeta {
  code: string;
  nameEn: string;
  nameHi: string;
  type: 'state' | 'ut';
  rorNames: string;
  commonUnits: string;
  primaryScripts: string;
}

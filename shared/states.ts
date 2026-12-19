import type { StateRecordMeta } from './types.js';

// Complete catalog of all 28 Indian States and 8 Union Territories (36 total)
export const INDIAN_STATES_AND_UTS: StateRecordMeta[] = [
  // 28 States
  { code: 'AP', nameEn: 'Andhra Pradesh', nameHi: 'आंध्र प्रदेश', type: 'state', rorNames: 'Adangal / Pahani / 1-B (Meebhoomi)', commonUnits: 'Acre, Cent', primaryScripts: 'Telugu, English' },
  { code: 'AR', nameEn: 'Arunachal Pradesh', nameHi: 'अरुणाचल प्रदेश', type: 'state', rorNames: 'Land Possession Certificate (LPC) / RoR', commonUnits: 'Hectare, Acre, Bigha', primaryScripts: 'English' },
  { code: 'AS', nameEn: 'Assam', nameHi: 'असम', type: 'state', rorNames: 'Jamabandi / Chitha (Dharitree)', commonUnits: 'Bigha, Katha, Lessa', primaryScripts: 'Assamese, Bengali, English' },
  { code: 'BR', nameEn: 'Bihar', nameHi: 'बिहार', type: 'state', rorNames: 'Khatiyan / Jamabandi / Khata-Khesra (BiharBhumi)', commonUnits: 'Bigha, Katha, Dhur, Decimal', primaryScripts: 'Hindi (Devanagari), Kaithi' },
  { code: 'CG', nameEn: 'Chhattisgarh', nameHi: 'छत्तीसगढ़', type: 'state', rorNames: 'B-1 Khatauni / Khasra Panshala (Bhuiyan)', commonUnits: 'Hectare, Acre, Dismil', primaryScripts: 'Hindi (Devanagari)' },
  { code: 'GA', nameEn: 'Goa', nameHi: 'गोवा', type: 'state', rorNames: 'Form I & XIV (Dharnakasha)', commonUnits: 'Square Metre, Hectare', primaryScripts: 'English, Konkani, Marathi' },
  { code: 'GJ', nameEn: 'Gujarat', nameHi: 'गुजरात', type: 'state', rorNames: 'VF 7/12, VF 8A, VF 6 (AnyROR)', commonUnits: 'Hectare-Are-Sq.m, Vigha, Guntha', primaryScripts: 'Gujarati' },
  { code: 'HR', nameEn: 'Haryana', nameHi: 'हरियाणा', type: 'state', rorNames: 'Jamabandi / Fard / Nakal (Jamabandi.nic.in)', commonUnits: 'Kanal, Marla, Sarsai, Acre', primaryScripts: 'Hindi (Devanagari), Urdu, English' },
  { code: 'HP', nameEn: 'Himachal Pradesh', nameHi: 'हिमाचल प्रदेश', type: 'state', rorNames: 'Jamabandi / Misal Haqiyat (HimBhoomi)', commonUnits: 'Bigha, Biswa, Kanal, Marla, Hectare', primaryScripts: 'Hindi (Devanagari)' },
  { code: 'JH', nameEn: 'Jharkhand', nameHi: 'झारखंड', type: 'state', rorNames: 'Khatiyan / Register-II (Jharbhoomi)', commonUnits: 'Acre, Decimal, Katha', primaryScripts: 'Hindi (Devanagari)' },
  { code: 'KA', nameEn: 'Karnataka', nameHi: 'कर्नाटक', type: 'state', rorNames: 'RTC / Pahani (Bhoomi)', commonUnits: 'Acre, Gunta', primaryScripts: 'Kannada, English' },
  { code: 'KL', nameEn: 'Kerala', nameHi: 'केरल', type: 'state', rorNames: 'Thandaper Account / Basic Tax Register (BTR)', commonUnits: 'Hectare, Are, Cent', primaryScripts: 'Malayalam, English' },
  { code: 'MP', nameEn: 'Madhya Pradesh', nameHi: 'मध्य प्रदेश', type: 'state', rorNames: 'Khasra / B-1 Khatauni (MP Bhulekh)', commonUnits: 'Hectare, Bigha, Biswa', primaryScripts: 'Hindi (Devanagari)' },
  { code: 'MH', nameEn: 'Maharashtra', nameHi: 'महाराष्ट्र', type: 'state', rorNames: '7/12 Utara (Satbara) & 8A (Mahabhulekh)', commonUnits: 'Hectare, R (Are/Guntha)', primaryScripts: 'Marathi (Devanagari)' },
  { code: 'MN', nameEn: 'Manipur', nameHi: 'मणिपुर', type: 'state', rorNames: 'Jamabandi / Patta / Dag Chitha (Loucha Pathap)', commonUnits: 'Hectare, Acre, Pari, Sangam', primaryScripts: 'Manipuri, Bengali, English' },
  { code: 'ML', nameEn: 'Meghalaya', nameHi: 'मेघालय', type: 'state', rorNames: 'Land Holding Certificate / Patta', commonUnits: 'Hectare, Acre, Sq.m', primaryScripts: 'English, Khasi, Garo' },
  { code: 'MZ', nameEn: 'Mizoram', nameHi: 'मिज़ोरम', type: 'state', rorNames: 'Land Settlement Certificate (LSC) / Periodic Patta', commonUnits: 'Hectare, Bigha, Sq.m', primaryScripts: 'Mizo, English' },
  { code: 'NL', nameEn: 'Nagaland', nameHi: 'नागालैंड', type: 'state', rorNames: 'Patta / Jamabandi / Land Holding Certificate', commonUnits: 'Acre, Hectare, Bigha', primaryScripts: 'English' },
  { code: 'OD', nameEn: 'Odisha', nameHi: 'ओडिशा', type: 'state', rorNames: 'Khatian / RoR / Plot Patta (Bhulekh Odisha)', commonUnits: 'Acre, Decimal, Hectare', primaryScripts: 'Odia, English' },
  { code: 'PB', nameEn: 'Punjab', nameHi: 'पंजाब', type: 'state', rorNames: 'Jamabandi / Fard (PLRS)', commonUnits: 'Kanal, Marla, Sarsai, Killa/Acre', primaryScripts: 'Punjabi (Gurmukhi), Urdu, English' },
  { code: 'RJ', nameEn: 'Rajasthan', nameHi: 'राजस्थान', type: 'state', rorNames: 'Jamabandi / Khatauni / Nakal (Apna Khata)', commonUnits: 'Hectare, Bigha, Biswa', primaryScripts: 'Hindi (Devanagari)' },
  { code: 'SK', nameEn: 'Sikkim', nameHi: 'सिक्किम', type: 'state', rorNames: 'Khatian / Parcha (Sikkim Land Records)', commonUnits: 'Hectare, Acre', primaryScripts: 'English, Nepali' },
  { code: 'TN', nameEn: 'Tamil Nadu', nameHi: 'तमिलनाडु', type: 'state', rorNames: 'Patta / Chitta / A-Register (Tamil Nilam)', commonUnits: 'Hectare, Ares, Acre, Cent', primaryScripts: 'Tamil, English' },
  { code: 'TG', nameEn: 'Telangana', nameHi: 'तेलंगाना', type: 'state', rorNames: 'Pahani / 1-B / Pattadar Passbook (Bhu Bharati / Dharani)', commonUnits: 'Acre, Gunta', primaryScripts: 'Telugu, English' },
  { code: 'TR', nameEn: 'Tripura', nameHi: 'त्रिपुरा', type: 'state', rorNames: 'Khatian / RoR (Jami Tripura)', commonUnits: 'Kani, Ganda, Kara, Acre', primaryScripts: 'Bengali, English' },
  { code: 'UP', nameEn: 'Uttar Pradesh', nameHi: 'उत्तर प्रदेश', type: 'state', rorNames: 'Khatauni / Khasra / Gata (UP Bhulekh)', commonUnits: 'Hectare, Bigha, Biswa', primaryScripts: 'Hindi (Devanagari)' },
  { code: 'UK', nameEn: 'Uttarakhand', nameHi: 'उत्तराखंड', type: 'state', rorNames: 'Khatauni / Khasra (Devbhoomi Bhulekh)', commonUnits: 'Hectare, Nali, Muthi, Bigha', primaryScripts: 'Hindi (Devanagari)' },
  { code: 'WB', nameEn: 'West Bengal', nameHi: 'पश्चिम बंगाल', type: 'state', rorNames: 'Khatian / Porcha / Dag Info (Banglarbhumi)', commonUnits: 'Acre, Decimal (Satak), Bigha, Katha', primaryScripts: 'Bengali, English' },
  // 8 Union Territories
  { code: 'AN', nameEn: 'Andaman & Nicobar Islands', nameHi: 'अंडमान और निकोबार द्वीपसमूह', type: 'ut', rorNames: 'Record of Rights / Khasra (Dweep Bhoomi)', commonUnits: 'Hectare, Sq.m', primaryScripts: 'Hindi, English' },
  { code: 'CH', nameEn: 'Chandigarh', nameHi: 'चंडीगढ़', type: 'ut', rorNames: 'Jamabandi / Khasra Girdawari', commonUnits: 'Kanal, Marla, Acre', primaryScripts: 'English, Hindi, Punjabi' },
  { code: 'DN', nameEn: 'Dadra & Nagar Haveli and Daman & Diu', nameHi: 'दादरा और नगर हवेली तथा दमन और दीव', type: 'ut', rorNames: 'Form I & XIV / VF 7/12 (Avanika)', commonUnits: 'Hectare, Are, Guntha', primaryScripts: 'Gujarati, Hindi, English' },
  { code: 'DL', nameEn: 'Delhi (NCT)', nameHi: 'दिल्ली', type: 'ut', rorNames: 'Khatauni / Khasra Girdawari (DLRC)', commonUnits: 'Bigha, Biswa, Kanal, Marla', primaryScripts: 'Hindi, Urdu, English' },
  { code: 'JK', nameEn: 'Jammu & Kashmir', nameHi: 'जम्मू और कश्मीर', type: 'ut', rorNames: 'Jamabandi / Girdawari / Intikhab (Apni Zameen Apni Nigrani)', commonUnits: 'Kanal, Marla, Sarsai', primaryScripts: 'Urdu, Hindi, English' },
  { code: 'LA', nameEn: 'Ladakh', nameHi: 'लद्दाख', type: 'ut', rorNames: 'Jamabandi / Khasra (Ladakh Land Portal)', commonUnits: 'Kanal, Marla', primaryScripts: 'Urdu, Bodhi, English' },
  { code: 'LD', nameEn: 'Lakshadweep', nameHi: 'लक्षद्वीप', type: 'ut', rorNames: 'Rough Patta / Land Register', commonUnits: 'Hectare, Are, Cent', primaryScripts: 'Malayalam, English' },
  { code: 'PY', nameEn: 'Puducherry', nameHi: 'पुदुच्चेरी', type: 'ut', rorNames: 'Patta / Chitta / Settlement Register (Nilamagal)', commonUnits: 'Hectare, Are, Cent, Kuzhi', primaryScripts: 'Tamil, English, French' },
];

export function findStateMeta(code: string): StateRecordMeta | undefined {
  return INDIAN_STATES_AND_UTS.find((s) => s.code.toUpperCase() === code.toUpperCase());
}

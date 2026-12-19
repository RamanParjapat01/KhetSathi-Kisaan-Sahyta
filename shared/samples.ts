import type { SamplePreset } from './types.js';

export const SAMPLE_PRESETS: SamplePreset[] = [
  {
    id: 'hr-jamabandi',
    badgeColor: 'yellow',
    label: {
      en: 'Haryana Jamabandi (Planted Mismatch)',
      hi: 'हरियाणा जमाबंदी (नाम अंतर डेमो)',
      hinglish: 'Haryana Jamabandi (Naam Mismatch Demo)',
    },
    subtitle: {
      en: 'Ramesh Kumar vs Aadhaar Rameshwar Kumar • Khasra 42//18 • 12 Kanal 4 Marla',
      hi: 'रमेश कुमार बनाम आधार रामेश्वर कुमार • खसरा 42//18 • 12 कनाल 4 मरला',
      hinglish: 'Ramesh Kumar vs Aadhaar Rameshwar Kumar • Khasra 42//18 • 12 Kanal 4 Marla',
    },
    defaultApplicant: {
      selectedState: 'HR',
      aadhaarName: 'Rameshwar Kumar',
      bankPassbookName: 'Ramesh Kumar',
      farmerCategory: 'landowner',
      season: 'rabi',
      cropName: 'Wheat',
      question: '',
    },
    extraction: {
      detectedStateCode: 'HR',
      detectedStateName: {
        en: 'Haryana',
        hi: 'हरियाणा',
        hinglish: 'Haryana',
      },
      documentType: 'Jamabandi / Fard (Nakal)',
      originalScript: 'Devanagari (Hindi)',
      ownerName: 'रमेश कुमार',
      ownerNameLatin: 'Ramesh Kumar',
      owners: [
        {
          nameOriginal: 'रमेश कुमार',
          nameLatin: 'Ramesh Kumar',
          fatherOrHusbandName: 'श्री हरि राम / Shri Hari Ram',
          shareText: '1/1 संपूर्ण हिस्सा (Full Share)',
        },
      ],
      khataNumber: 'Khewat 108',
      khatauniNumber: 'Khatauni 142',
      plotNumbers: ['42//18'],
      area: {
        rawText: '12 Kanal 4 Marla',
        originalValue: 12,
        secondaryValue: 4,
        originalUnit: 'Kanal-Marla',
        acres: 1.525,
        hectares: 0.6171,
        isApproximate: false,
        conversionNote: {
          en: 'Standard North India Jamabandi scale: 8 Kanal = 1 Acre, 20 Marla = 1 Kanal.',
          hi: 'मानक जमाबंदी पैमाना: 8 कनाल = 1 एकड़, 20 मरला = 1 कनाल।',
          hinglish: 'Standard Jamabandi hisaab: 8 Kanal = 1 Acre, 20 Marla = 1 Kanal.',
        },
      },
      location: {
        village: 'Kheri Sadh (खेड़ी साध)',
        tehsilOrTaluka: 'Sampla (सांपला)',
        district: 'Rohtak (रोहतक)',
      },
      cropsRecorded: ['Wheat (गेहूँ)'],
      recordYear: '2023-24',
      mutationNote: 'Intkal No. 894 sanctioned & verified',
      jargonGlossary: [
        {
          term: 'Khewat (खेवट)',
          meaning: {
            en: 'Ownership account number listing landowners who hold shares together.',
            hi: 'मालिकाना खाता संख्या जिसमें जमीन के मालिकों और उनके हिस्से का नाम दर्ज होता है।',
            hinglish: 'Malikana account number jisme zameen ke owners aur unka hissa likha hota hai.',
          },
        },
        {
          term: 'Khatauni (खतौनी)',
          meaning: {
            en: 'Cultivator register number showing who actually farms the plot under a Khewat.',
            hi: 'काश्तकार रजिस्टर संख्या जो बताती है कि उस खेवट की जमीन पर खेती कौन कर रहा है।',
            hinglish: 'Cultivator number jo dikhata hai ki us Khewat par asal mein kheti kaun kar raha hai.',
          },
        },
        {
          term: 'Murabba // Killa (42//18)',
          meaning: {
            en: 'Rectangle 42, Plot (Killa) 18 — standard 1-acre grid survey ID in Haryana & Punjab.',
            hi: 'मुरब्बा 42, किल्ला 18 — हरियाणा व पंजाब में 1-एकड़ ग्रिड प्लॉट की पहचान संख्या।',
            hinglish: 'Murabba 42, Killa 18 — Haryana aur Punjab mein plot pehchanne ka survey number.',
          },
        },
        {
          term: 'Intkal (इंतकाल)',
          meaning: {
            en: 'Mutation entry updating ownership after sale, inheritance, or name correction.',
            hi: 'नामांतरण / म्यूटेशन — खरीद, विरासत या नाम सुधार के बाद रिकॉर्ड अपडेट की प्रविष्टि।',
            hinglish: 'Mutation entry — zameen transfer, virasat ya naam theek hone ka official update.',
          },
        },
      ],
      legibilityIssues: [],
      missingFields: [],
      confidence: 'high',
    },
  },
  {
    id: 'up-khatauni',
    badgeColor: 'sky',
    label: {
      en: 'UP Khatauni (Minor Spelling Variation)',
      hi: 'उ.प्र. खतौनी (मामूली वर्तनी अंतर)',
      hinglish: 'UP Khatauni (Halka Spelling Variation)',
    },
    subtitle: {
      en: 'Shri Suresh Chandra vs Suresh Chand • Gata 114/2 • 0.6320 Ha',
      hi: 'श्री सुरेश चन्द्र बनाम सुरेश चंद • गाटा 114/2 • 0.6320 हेक्टेयर',
      hinglish: 'Shri Suresh Chandra vs Suresh Chand • Gata 114/2 • 0.6320 Ha',
    },
    defaultApplicant: {
      selectedState: 'UP',
      aadhaarName: 'Suresh Chand',
      bankPassbookName: 'Suresh Chandra',
      farmerCategory: 'landowner',
      season: 'kharif',
      cropName: 'Paddy',
      question: '',
    },
    extraction: {
      detectedStateCode: 'UP',
      detectedStateName: {
        en: 'Uttar Pradesh',
        hi: 'उत्तर प्रदेश',
        hinglish: 'Uttar Pradesh',
      },
      documentType: 'Khatauni (अधिकार अभिलेख)',
      originalScript: 'Devanagari (Hindi)',
      ownerName: 'श्री सुरेश चन्द्र',
      ownerNameLatin: 'Shri Suresh Chandra',
      owners: [
        {
          nameOriginal: 'श्री सुरेश चन्द्र',
          nameLatin: 'Shri Suresh Chandra',
          fatherOrHusbandName: 'स्व. राम प्रसाद / Late Ram Prasad',
          shareText: 'संक्रमणीय भूमिधर (1/2 अंश)',
        },
      ],
      khataNumber: 'Khata 00214',
      khatauniNumber: 'Fasli 1429-1434',
      plotNumbers: ['Gata 114/2'],
      area: {
        rawText: '0.6320 Hectare',
        originalValue: 0.632,
        secondaryValue: null,
        originalUnit: 'Hectare',
        acres: 1.5617,
        hectares: 0.632,
        isApproximate: false,
        conversionNote: {
          en: 'UP Bhulekh records exact Hectares (1 Ha = 2.471 Acres; approx. 3.95 UP Pucca Bigha/Ha varies by district).',
          hi: 'उ.प्र. भूलेख में क्षेत्रफल हेक्टेयर में दर्ज होता है (1 हेक्टेयर = 2.471 एकड़)।',
          hinglish: 'UP Bhulekh mein area Hectare mein hota hai (1 Hectare = 2.471 Acre).',
        },
      },
      location: {
        village: 'Banthra (बंथरा)',
        tehsilOrTaluka: 'Sarojini Nagar (सरोजिनी नगर)',
        district: 'Lucknow (लखनऊ)',
      },
      cropsRecorded: ['Paddy (धान)'],
      recordYear: '1431 Fasli (2024)',
      mutationNote: 'Sankramaniya Bhumidhar — Ansh Nirdharan verified',
      jargonGlossary: [
        {
          term: 'Gata / Khasra (गाटा संख्या)',
          meaning: {
            en: 'Individual land parcel / plot survey number on the village map (Shajra).',
            hi: 'गाँव के नक्शे (शजरा) में आपके खेत के प्लॉट की पहचान संख्या।',
            hinglish: 'Gaon ke map par aapke khet plot ka unique number.',
          },
        },
        {
          term: 'Sankramaniya Bhumidhar (संक्रमणीय भूमिधर)',
          meaning: {
            en: 'Full transferable landowner status under the UP Revenue Code.',
            hi: 'पूर्ण मालिकाना हक वाले किसान जिन्हें जमीन बेचने या बंधक रखने का अधिकार है।',
            hinglish: 'Pura malikana haq wala kisan status (transferable ownership).',
          },
        },
        {
          term: 'Fasli Year (फसली वर्ष)',
          meaning: {
            en: 'Agricultural revenue calendar year (add ~593 to Fasli year for Gregorian year).',
            hi: 'कृषि राजस्व कैलेंडर वर्ष (फसली वर्ष में लगभग 593 जोड़ने पर अंग्रेजी साल मिलता है)।',
            hinglish: 'Kheti revenue saal (Fasli saal mein ~593 jodne par normal calendar year aata hai).',
          },
        },
      ],
      legibilityIssues: [],
      missingFields: [],
      confidence: 'high',
    },
  },
  {
    id: 'mh-satbara',
    badgeColor: 'mint',
    label: {
      en: 'Maharashtra 7/12 Utara (Tenant Check)',
      hi: 'महाराष्ट्र 7/12 उतारा (बटाईदार / काश्तकार डेमो)',
      hinglish: 'Maharashtra 7/12 Utara (Tenant / Bataidar Demo)',
    },
    subtitle: {
      en: 'Smt. Sumanbai Patil • Gat No. 89/1A • 1 Ha 20 R (Guntha) • Soybean',
      hi: 'श्रीमती सुमनबाई पाटील • गट क्र. 89/1A • 1 हे. 20 आर • सोयाबीन',
      hinglish: 'Smt. Sumanbai Patil • Gat No. 89/1A • 1 Ha 20 R • Soybean',
    },
    defaultApplicant: {
      selectedState: 'MH',
      aadhaarName: 'Sumanbai Dattatraya Patil',
      bankPassbookName: 'Sumanbai Patil',
      farmerCategory: 'tenant',
      season: 'kharif',
      cropName: 'Soybean',
      question: '',
    },
    extraction: {
      detectedStateCode: 'MH',
      detectedStateName: {
        en: 'Maharashtra',
        hi: 'महाराष्ट्र',
        hinglish: 'Maharashtra',
      },
      documentType: '7/12 Extract (सातबारा उतारा - गाव नमुना ७/१२)',
      originalScript: 'Devanagari (Marathi)',
      ownerName: 'श्रीमती सुमनबाई पाटील',
      ownerNameLatin: 'Smt. Sumanbai Patil',
      owners: [
        {
          nameOriginal: 'श्रीमती सुमनबाई पाटील',
          nameLatin: 'Smt. Sumanbai Patil',
          fatherOrHusbandName: 'दत्तात्रय पाटील / Dattatraya Patil',
          shareText: 'भोगवटादार वर्ग-१ (Class-1 Occupant)',
        },
      ],
      khataNumber: '8A Khata 419',
      khatauniNumber: null,
      plotNumbers: ['Gat No. 89/1A'],
      area: {
        rawText: '1 Hectare 20 R',
        originalValue: 1,
        secondaryValue: 20,
        originalUnit: 'Hectare-Are',
        acres: 2.9653,
        hectares: 1.2,
        isApproximate: false,
        conversionNote: {
          en: 'In Maharashtra 7/12, 1 R (Are) ≈ 1 Guntha = 0.01 Hectare (100 R = 1 Hectare).',
          hi: 'महाराष्ट्र 7/12 में 1 आर (गुंठा) = 0.01 हेक्टेयर (100 आर = 1 हेक्टेयर)।',
          hinglish: 'Maharashtra 7/12 mein 1 R (Guntha) = 0.01 Hectare hota hai (100 R = 1 Hectare).',
        },
      },
      location: {
        village: 'Nighoj (निघोज)',
        tehsilOrTaluka: 'Parner (पारनेर)',
        district: 'Ahilyanagar (अहिल्यानगर)',
      },
      cropsRecorded: ['Soybean (सोयाबीन) — E-Pik Pahani Recorded'],
      recordYear: '2024-25',
      mutationNote: 'Ferfar No. 1622 certified',
      jargonGlossary: [
        {
          term: '7/12 Utara (सातबारा उतारा)',
          meaning: {
            en: 'Village Form VII (ownership & rights) combined with Form XII (crop inspection).',
            hi: 'गाँव नमुना ७ (मालिकाना हक) और नमुना १२ (फसल ब्यौरा) का संयुक्त भूमि रिकॉर्ड।',
            hinglish: 'Village Form 7 (ownership) aur Form 12 (crop details) ka combined land record.',
          },
        },
        {
          term: 'Gat Number (गट क्रमांक)',
          meaning: {
            en: 'Consolidated survey plot number used in Maharashtra revenue villages.',
            hi: 'महाराष्ट्र के राजस्व गाँवों में समेकित खेत सर्वेक्षण संख्या।',
            hinglish: 'Maharashtra gaon mein consolidated khet plot ka survey number.',
          },
        },
        {
          term: 'Ferfar (फेरफार / नमुना ६)',
          meaning: {
            en: 'Mutation register entry (Form 6) recording any ownership or right change.',
            hi: 'म्यूटेशन रजिस्टर (नमुना ६) जिसमें मालिकाना बदलाव दर्ज होता है।',
            hinglish: 'Mutation register (Form 6) jisme ownership ya haq ka badlav likha jata hai.',
          },
        },
      ],
      legibilityIssues: [],
      missingFields: [],
      confidence: 'high',
    },
  },
];

export function findSamplePreset(sampleId: string): SamplePreset | undefined {
  return SAMPLE_PRESETS.find((item) => item.id === sampleId);
}

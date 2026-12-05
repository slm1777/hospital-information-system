type SexName = "FEMALE" | "MALE";
type AgeGroupName = "NEONATE" | "CHILD" | "ADULT";

type Range = { sex: SexName; ageGroup: AgeGroupName; low: number; high: number };

function both(ageGroup: AgeGroupName, low: number, high: number): Range[] {
  return [
    { sex: "FEMALE", ageGroup, low, high },
    { sex: "MALE", ageGroup, low, high },
  ];
}

function adults(female: [number, number], male: [number, number]): Range[] {
  return [
    { sex: "FEMALE", ageGroup: "ADULT", low: female[0], high: female[1] },
    { sex: "MALE", ageGroup: "ADULT", low: male[0], high: male[1] },
  ];
}

export const labCatalog: {
  code: string;
  name: string;
  specimenType: string;
  unit: string;
  price: number;
  ranges: Range[];
}[] = [
  {
    code: "HGB",
    name: "Hemoglobin",
    specimenType: "Whole blood",
    unit: "g/dL",
    price: 15,
    ranges: [
      ...adults([12, 15], [13, 17]),
      ...both("CHILD", 11, 16),
      ...both("NEONATE", 14, 24),
    ],
  },
  {
    code: "WBC",
    name: "White blood cells",
    specimenType: "Whole blood",
    unit: "10^9/L",
    price: 15,
    ranges: [...both("ADULT", 4, 11), ...both("CHILD", 5, 15)],
  },
  {
    code: "PLT",
    name: "Platelets",
    specimenType: "Whole blood",
    unit: "10^9/L",
    price: 15,
    ranges: both("ADULT", 150, 400),
  },
  {
    code: "GLU-F",
    name: "Fasting glucose",
    specimenType: "Plasma",
    unit: "mmol/L",
    price: 12,
    ranges: both("ADULT", 3.9, 5.6),
  },
  {
    code: "HBA1C",
    name: "HbA1c",
    specimenType: "Whole blood",
    unit: "%",
    price: 25,
    ranges: both("ADULT", 4, 5.6),
  },
  {
    code: "CREAT",
    name: "Creatinine",
    specimenType: "Serum",
    unit: "µmol/L",
    price: 12,
    ranges: [...adults([44, 80], [62, 106]), ...both("CHILD", 27, 62)],
  },
  {
    code: "UREA",
    name: "Urea",
    specimenType: "Serum",
    unit: "mmol/L",
    price: 12,
    ranges: both("ADULT", 2.5, 7.1),
  },
  {
    code: "NA",
    name: "Sodium",
    specimenType: "Serum",
    unit: "mmol/L",
    price: 12,
    ranges: both("ADULT", 135, 145),
  },
  {
    code: "K",
    name: "Potassium",
    specimenType: "Serum",
    unit: "mmol/L",
    price: 12,
    ranges: both("ADULT", 3.5, 5.1),
  },
  {
    code: "ALT",
    name: "ALT",
    specimenType: "Serum",
    unit: "U/L",
    price: 14,
    ranges: adults([7, 35], [10, 50]),
  },
  {
    code: "AST",
    name: "AST",
    specimenType: "Serum",
    unit: "U/L",
    price: 14,
    ranges: adults([10, 35], [10, 40]),
  },
  {
    code: "TBIL",
    name: "Total bilirubin",
    specimenType: "Serum",
    unit: "µmol/L",
    price: 14,
    ranges: both("ADULT", 3, 21),
  },
  {
    code: "TSH",
    name: "TSH",
    specimenType: "Serum",
    unit: "mIU/L",
    price: 22,
    ranges: both("ADULT", 0.4, 4),
  },
  {
    code: "TROP",
    name: "Troponin I",
    specimenType: "Serum",
    unit: "ng/L",
    price: 35,
    ranges: both("ADULT", 0, 34),
  },
  {
    code: "CRP",
    name: "C-reactive protein",
    specimenType: "Serum",
    unit: "mg/L",
    price: 18,
    ranges: both("ADULT", 0, 5),
  },
  {
    code: "PT",
    name: "Prothrombin time",
    specimenType: "Plasma",
    unit: "seconds",
    price: 16,
    ranges: both("ADULT", 11, 13.5),
  },
  {
    code: "INR",
    name: "INR",
    specimenType: "Plasma",
    unit: "ratio",
    price: 16,
    ranges: both("ADULT", 0.8, 1.2),
  },
  {
    code: "CHOL",
    name: "Total cholesterol",
    specimenType: "Serum",
    unit: "mmol/L",
    price: 18,
    ranges: both("ADULT", 0, 5.2),
  },
  {
    code: "HDL",
    name: "HDL cholesterol",
    specimenType: "Serum",
    unit: "mmol/L",
    price: 18,
    ranges: adults([1.2, 2.2], [1, 1.8]),
  },
  {
    code: "LAC",
    name: "Lactate",
    specimenType: "Whole blood",
    unit: "mmol/L",
    price: 20,
    ranges: both("ADULT", 0.5, 2.2),
  },
];

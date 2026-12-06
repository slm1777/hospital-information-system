export const drugInteractions: {
  drugA: string;
  drugB: string;
  severity: "warning" | "critical";
  effect: string;
  suggestedAction: string;
}[] = [
  {
    drugA: "warfarin",
    drugB: "aspirin",
    severity: "critical",
    effect: "The combination raises the risk of bleeding.",
    suggestedAction: "Avoid the pair, or monitor bleeding and the INR.",
  },
  {
    drugA: "warfarin",
    drugB: "ibuprofen",
    severity: "critical",
    effect: "Ibuprofen increases bleeding with warfarin.",
    suggestedAction: "Use paracetamol for pain, or monitor the INR.",
  },
  {
    drugA: "warfarin",
    drugB: "ciprofloxacin",
    severity: "warning",
    effect: "Ciprofloxacin can raise the effect of warfarin.",
    suggestedAction: "Check the INR during the antibiotic course.",
  },
  {
    drugA: "simvastatin",
    drugB: "clarithromycin",
    severity: "critical",
    effect: "Clarithromycin raises simvastatin levels and can injure muscle.",
    suggestedAction: "Hold the statin while the antibiotic is given.",
  },
  {
    drugA: "simvastatin",
    drugB: "erythromycin",
    severity: "critical",
    effect: "Erythromycin raises simvastatin levels and can injure muscle.",
    suggestedAction: "Hold the statin while the antibiotic is given.",
  },
  {
    drugA: "atorvastatin",
    drugB: "clarithromycin",
    severity: "warning",
    effect: "Clarithromycin raises atorvastatin levels.",
    suggestedAction: "Lower the statin dose or pause it during the antibiotic.",
  },
  {
    drugA: "enalapril",
    drugB: "spironolactone",
    severity: "warning",
    effect: "The pair can raise the serum potassium.",
    suggestedAction: "Check potassium and kidney function.",
  },
  {
    drugA: "lisinopril",
    drugB: "spironolactone",
    severity: "warning",
    effect: "The pair can raise the serum potassium.",
    suggestedAction: "Check potassium and kidney function.",
  },
  {
    drugA: "methotrexate",
    drugB: "ibuprofen",
    severity: "critical",
    effect: "Ibuprofen reduces methotrexate clearance.",
    suggestedAction: "Avoid the anti-inflammatory drug or monitor the blood count.",
  },
  {
    drugA: "digoxin",
    drugB: "amiodarone",
    severity: "critical",
    effect: "Amiodarone raises the digoxin level.",
    suggestedAction: "Reduce the digoxin dose and check the level.",
  },
  {
    drugA: "sildenafil",
    drugB: "nitroglycerin",
    severity: "critical",
    effect: "The pair can cause a dangerous fall in blood pressure.",
    suggestedAction: "Do not combine sildenafil with a nitrate.",
  },
  {
    drugA: "clopidogrel",
    drugB: "omeprazole",
    severity: "warning",
    effect: "Omeprazole can reduce the effect of clopidogrel.",
    suggestedAction: "Use another acid-reducing medicine if one is required.",
  },
  {
    drugA: "sertraline",
    drugB: "tramadol",
    severity: "warning",
    effect: "The pair can cause serotonin syndrome.",
    suggestedAction: "Choose a different pain medicine and watch for agitation or fever.",
  },
  {
    drugA: "lithium",
    drugB: "ibuprofen",
    severity: "warning",
    effect: "Ibuprofen can raise the lithium level.",
    suggestedAction: "Avoid ibuprofen or check the lithium level.",
  },
  {
    drugA: "ciprofloxacin",
    drugB: "theophylline",
    severity: "warning",
    effect: "Ciprofloxacin raises the theophylline level.",
    suggestedAction: "Reduce the theophylline dose and watch for toxicity.",
  },
];

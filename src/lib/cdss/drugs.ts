const drugClasses: { id: string; names: string[]; members: string[] }[] = [
  {
    id: "penicillin",
    names: ["penicillin", "penicillins"],
    members: ["amoxicillin", "ampicillin", "co-amoxiclav", "flucloxacillin", "piperacillin", "augmentin"],
  },
  {
    id: "cephalosporin",
    names: ["cephalosporin", "cephalosporins"],
    members: ["cephalexin", "ceftriaxone", "cefuroxime", "cefotaxime"],
  },
  {
    id: "nsaid",
    names: ["nsaid", "nsaids"],
    members: ["ibuprofen", "naproxen", "diclofenac", "aspirin", "ketorolac"],
  },
  {
    id: "sulfonamide",
    names: ["sulfa", "sulfonamide", "sulfonamides"],
    members: ["sulfamethoxazole", "co-trimoxazole", "cotrimoxazole"],
  },
  {
    id: "opioid",
    names: ["opioid", "opioids", "opiate", "opiates"],
    members: ["morphine", "codeine", "tramadol", "fentanyl", "oxycodone"],
  },
  {
    id: "macrolide",
    names: ["macrolide", "macrolides"],
    members: ["azithromycin", "erythromycin", "clarithromycin"],
  },
  {
    id: "fluoroquinolone",
    names: ["quinolone", "fluoroquinolone", "quinolones"],
    members: ["ciprofloxacin", "levofloxacin"],
  },
  {
    id: "statin",
    names: ["statin", "statins"],
    members: ["simvastatin", "atorvastatin"],
  },
  {
    id: "ace-inhibitor",
    names: ["ace inhibitor", "ace inhibitors"],
    members: ["enalapril", "lisinopril", "ramipril", "captopril"],
  },
];

const relatedClasses: Record<string, string[]> = {
  penicillin: ["cephalosporin"],
  cephalosporin: ["penicillin"],
};

const aliases: Record<string, string[]> = {
  nitroglycerin: ["glyceryl trinitrate", "nitrate"],
  paracetamol: ["acetaminophen", "tylenol"],
  ibuprofen: ["brufen"],
  amoxicillin: ["amoxil"],
  warfarin: ["coumadin"],
  salbutamol: ["albuterol"],
};

export function normalizeDrug(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function classesFor(value: string) {
  const text = normalizeDrug(value);
  const hits: string[] = [];
  for (const drugClass of drugClasses) {
    const tokens = [...drugClass.names, ...drugClass.members];
    if (tokens.some((token) => text.includes(normalizeDrug(token)))) {
      hits.push(drugClass.id);
    }
  }
  return hits;
}

export function includesDrug(name: string, token: string) {
  const text = normalizeDrug(name);
  const needle = normalizeDrug(token);
  if (needle.length < 4) {
    return false;
  }
  if (text.includes(needle)) {
    return true;
  }
  return (aliases[needle] ?? []).some((alias) => text.includes(normalizeDrug(alias)));
}

export function allergyMatch(allergen: string, drug: string): "class" | "related" | null {
  const allergenClasses = classesFor(allergen);
  const drugClassesForOrder = classesFor(drug);
  if (allergenClasses.some((id) => drugClassesForOrder.includes(id))) {
    return "class";
  }
  for (const id of allergenClasses) {
    if ((relatedClasses[id] ?? []).some((related) => drugClassesForOrder.includes(related))) {
      return "related";
    }
  }
  const left = normalizeDrug(allergen);
  const right = normalizeDrug(drug);
  if (left.length >= 4 && right.includes(left)) {
    return "class";
  }
  return null;
}

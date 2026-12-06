export type AreaSeed = {
  governorate: string;
  city: string;
  district: string;
  latitude: number;
  longitude: number;
};

export const areaCatalog: AreaSeed[] = [
  { governorate: "Cairo", city: "", district: "", latitude: 30.0444, longitude: 31.2357 },
  { governorate: "Cairo", city: "Nasr City", district: "", latitude: 30.0561, longitude: 31.33 },
  { governorate: "Cairo", city: "Maadi", district: "", latitude: 29.9602, longitude: 31.2569 },
  { governorate: "Cairo", city: "Heliopolis", district: "", latitude: 30.091, longitude: 31.323 },
  { governorate: "Giza", city: "", district: "", latitude: 30.0131, longitude: 31.2089 },
  { governorate: "Giza", city: "Dokki", district: "", latitude: 30.0384, longitude: 31.2122 },
  { governorate: "Giza", city: "6th of October", district: "", latitude: 29.9727, longitude: 30.9443 },
  { governorate: "Alexandria", city: "", district: "", latitude: 31.2001, longitude: 29.9187 },
  { governorate: "Alexandria", city: "Montaza", district: "", latitude: 31.2885, longitude: 30.0145 },
  { governorate: "Qalyubia", city: "", district: "", latitude: 30.3292, longitude: 31.2167 },
  { governorate: "Sharqia", city: "", district: "", latitude: 30.7327, longitude: 31.7195 },
  { governorate: "Dakahlia", city: "", district: "", latitude: 31.0364, longitude: 31.3807 },
  { governorate: "Dakahlia", city: "Mansoura", district: "", latitude: 31.0409, longitude: 31.3785 },
  { governorate: "Beheira", city: "", district: "", latitude: 31.0341, longitude: 30.4682 },
  { governorate: "Gharbia", city: "", district: "", latitude: 30.8754, longitude: 31.0335 },
  { governorate: "Gharbia", city: "Tanta", district: "", latitude: 30.7865, longitude: 31.0004 },
  { governorate: "Monufia", city: "", district: "", latitude: 30.4698, longitude: 30.9306 },
  { governorate: "Kafr El Sheikh", city: "", district: "", latitude: 31.1117, longitude: 30.9394 },
  { governorate: "Damietta", city: "", district: "", latitude: 31.4175, longitude: 31.8144 },
  { governorate: "Port Said", city: "", district: "", latitude: 31.2653, longitude: 32.3019 },
  { governorate: "Ismailia", city: "", district: "", latitude: 30.5965, longitude: 32.2715 },
  { governorate: "Suez", city: "", district: "", latitude: 29.9668, longitude: 32.5498 },
  { governorate: "North Sinai", city: "", district: "", latitude: 31.1316, longitude: 33.7984 },
  { governorate: "South Sinai", city: "", district: "", latitude: 28.241, longitude: 33.622 },
  { governorate: "South Sinai", city: "Sharm El Sheikh", district: "", latitude: 27.9158, longitude: 34.33 },
  { governorate: "Red Sea", city: "", district: "", latitude: 27.2579, longitude: 33.8116 },
  { governorate: "Red Sea", city: "Hurghada", district: "", latitude: 27.2579, longitude: 33.8116 },
  { governorate: "Fayoum", city: "", district: "", latitude: 29.3084, longitude: 30.8428 },
  { governorate: "Beni Suef", city: "", district: "", latitude: 29.0661, longitude: 31.0994 },
  { governorate: "Minya", city: "", district: "", latitude: 28.1099, longitude: 30.7503 },
  { governorate: "Asyut", city: "", district: "", latitude: 27.1783, longitude: 31.1859 },
  { governorate: "Sohag", city: "", district: "", latitude: 26.5591, longitude: 31.6956 },
  { governorate: "Qena", city: "", district: "", latitude: 26.1551, longitude: 32.716 },
  { governorate: "Luxor", city: "", district: "", latitude: 25.6872, longitude: 32.6396 },
  { governorate: "Aswan", city: "", district: "", latitude: 24.0889, longitude: 32.8998 },
  { governorate: "New Valley", city: "", district: "", latitude: 25.4514, longitude: 30.5464 },
  { governorate: "Matrouh", city: "", district: "", latitude: 31.3543, longitude: 27.2373 },
];

export const notifiableCatalog: { name: string; prefix: string }[] = [
  { name: "Infectious gastroenteritis", prefix: "A09" },
  { name: "Tuberculosis", prefix: "A15" },
  { name: "Whooping cough", prefix: "A37" },
  { name: "Acute hepatitis B", prefix: "B16" },
  { name: "Chronic viral hepatitis", prefix: "B18" },
  { name: "HIV disease", prefix: "B20" },
  { name: "Malaria", prefix: "B54" },
  { name: "Pneumonia", prefix: "J18" },
];

export function areaKey(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function areaLabel(parts: { governorate: string; city: string; district: string }) {
  const label = [parts.governorate, parts.city, parts.district].map((part) => part.trim()).filter(Boolean).join(" · ");
  return label || "Area not recorded";
}

type ModalityName = "XRAY" | "CT" | "MRI" | "US";

export const radiologyCatalog: {
  name: string;
  modality: ModalityName;
  bodyPart: string;
  price: number;
}[] = [
  { name: "Chest", modality: "XRAY", bodyPart: "Chest", price: 40 },
  { name: "Abdomen", modality: "XRAY", bodyPart: "Abdomen", price: 45 },
  { name: "Pelvis", modality: "XRAY", bodyPart: "Pelvis", price: 45 },
  { name: "Wrist", modality: "XRAY", bodyPart: "Wrist", price: 40 },
  { name: "Ankle", modality: "XRAY", bodyPart: "Ankle", price: 40 },
  { name: "Knee", modality: "XRAY", bodyPart: "Knee", price: 45 },
  { name: "Cervical spine", modality: "XRAY", bodyPart: "Cervical spine", price: 50 },
  { name: "Lumbar spine", modality: "XRAY", bodyPart: "Lumbar spine", price: 50 },
  { name: "Head", modality: "CT", bodyPart: "Head", price: 280 },
  { name: "Chest", modality: "CT", bodyPart: "Chest", price: 320 },
  { name: "Abdomen and pelvis", modality: "CT", bodyPart: "Abdomen and pelvis", price: 360 },
  { name: "Cervical spine", modality: "CT", bodyPart: "Cervical spine", price: 300 },
  { name: "Brain", modality: "MRI", bodyPart: "Brain", price: 650 },
  { name: "Lumbar spine", modality: "MRI", bodyPart: "Lumbar spine", price: 620 },
  { name: "Knee", modality: "MRI", bodyPart: "Knee", price: 580 },
  { name: "Shoulder", modality: "MRI", bodyPart: "Shoulder", price: 580 },
  { name: "Abdomen", modality: "US", bodyPart: "Abdomen", price: 90 },
  { name: "Pelvis", modality: "US", bodyPart: "Pelvis", price: 90 },
  { name: "Thyroid", modality: "US", bodyPart: "Thyroid", price: 80 },
  { name: "Soft tissue", modality: "US", bodyPart: "Soft tissue", price: 80 },
];

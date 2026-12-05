import { modalityLabels, type ModalityName } from "./labels";

export function orderItemLabel(order: {
  type: string;
  medicationName: string;
  dose: string;
  labTest: { name: string; code: string } | null;
  radiologyExam: { name: string; modality: string } | null;
}) {
  if (order.labTest) {
    return `${order.labTest.name} (${order.labTest.code})`;
  }
  if (order.radiologyExam) {
    const modality = modalityLabels[order.radiologyExam.modality as ModalityName] ?? order.radiologyExam.modality;
    return `${modality} ${order.radiologyExam.name}`;
  }
  if (order.medicationName) {
    return `${order.medicationName} ${order.dose}`.trim();
  }
  return order.type;
}

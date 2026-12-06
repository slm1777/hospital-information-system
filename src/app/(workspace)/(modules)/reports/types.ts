import type { ReportSection } from "./access";

export type ReportColumn = { key: string; label: string };

export type ReportTable = {
  id: string;
  title: string;
  columns: ReportColumn[];
  rows: Record<string, string | number>[];
};

export type ReportChart = {
  title: string;
  kind: "bar" | "line";
  points: { name: string; value: number }[];
};

export type ReportCard = { label: string; value: string };

export type ReportGroup = {
  id: ReportSection;
  title: string;
  note: string;
  cards: ReportCard[];
  charts: ReportChart[];
  tables: ReportTable[];
};

export type Dashboard = {
  from: string;
  to: string;
  groups: ReportGroup[];
};

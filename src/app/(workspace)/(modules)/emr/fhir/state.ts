export type ImportPreview = {
  resourceType: string;
  externalId: string;
  summary: string;
  date: string;
  stored: boolean;
};

export type ImportState = {
  error?: string;
  rows?: ImportPreview[];
  saved?: number;
  skipped?: number;
};

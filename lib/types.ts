export type FindingCategory =
  | "Data Value Parity"
  | "Icon / Layout"
  | "Chart Difference"
  | "Casing / Text"
  | "Filter Sync"
  | "Other";

export type FindingSeverity = "Critical" | "High" | "Medium" | "Low";

export interface Finding {
  id: string;
  category: FindingCategory;
  severity: FindingSeverity;
  title: string;
  legacyBehavior: string;
  newUiBehavior: string;
  description: string;
  jiraMarkdown: string;
}

export interface CompareResponse {
  summary: string;
  matchScore: number;
  findings: Finding[];
}

export interface CompareRequestBody {
  legacyImage: string; // base64 data URL
  newImage: string; // base64 data URL
  context?: string;
}

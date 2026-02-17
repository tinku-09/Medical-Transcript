export type SectionMap = Record<string, string>;
export type SimplifiedSectionsMap = Record<string, string>;

export type UmlsMention = {
  cui?: string;
  name?: string;
  score?: number;
  [key: string]: unknown;
};

export type GuidanceItem = {
  meaning?: string;
  overview?: string;
  why_it_matters?: string;
  common_symptoms?: string[];
  when_to_seek_help?: string[];
  [key: string]: unknown;
};

export type DiseaseExplanation = {
  meaning: string;
  why_it_matters: string;
  common_symptoms: string[];
  when_to_seek_help: string[];
};

export type ApiResponse = {
  filename: string;
  stored_path: string;
  text_length: number;
  report_type: string;
  sections: SectionMap;
  simplified_sections: SimplifiedSectionsMap;
  umls_mentions: UmlsMention[];
  detected_conditions: string[];
  radiology_findings: unknown[];
  guidance: Record<string, GuidanceItem>;
  disease_explanations: Record<string, DiseaseExplanation>;
  extracted_text_preview: string;
  disclaimer: string;
};

export type ApiError = {
  error: string;
  details?: string;
};

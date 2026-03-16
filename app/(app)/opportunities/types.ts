/**
 * Types for GHL opportunities and pipelines (API response shapes).
 */

export interface GHLPipelineStage {
  id: string;
  name: string;
  [key: string]: unknown;
}

export interface GHLPipeline {
  id: string;
  name: string;
  stages?: GHLPipelineStage[];
  pipelineStages?: GHLPipelineStage[];
  [key: string]: unknown;
}

export interface GHLOpportunity {
  id: string;
  name: string;
  pipelineId?: string;
  stageId?: string;
  contactId?: string;
  monetaryValue?: number;
  status?: string;
  assignedTo?: string;
  note?: string;
  [key: string]: unknown;
}

export interface GHLContact {
  id: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  email?: string;
  phone?: string;
  [key: string]: unknown;
}

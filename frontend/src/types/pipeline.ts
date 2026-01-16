export type PipelineStage = 'new' | 'contacted' | 'engaged' | 'meeting_set' | 'won' | 'lost';

export interface PipelineStageConfig {
  value: PipelineStage;
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
}

export const PIPELINE_STAGES: PipelineStageConfig[] = [
  {
    value: 'new',
    label: 'New',
    color: 'text-slate-700',
    bgColor: 'bg-slate-100',
    borderColor: 'border-slate-200'
  },
  {
    value: 'contacted',
    label: 'Contacted',
    color: 'text-blue-700',
    bgColor: 'bg-blue-100',
    borderColor: 'border-blue-200'
  },
  {
    value: 'engaged',
    label: 'Engaged',
    color: 'text-purple-700',
    bgColor: 'bg-purple-100',
    borderColor: 'border-purple-200'
  },
  {
    value: 'meeting_set',
    label: 'Meeting Set',
    color: 'text-amber-700',
    bgColor: 'bg-amber-100',
    borderColor: 'border-amber-200'
  },
  {
    value: 'won',
    label: 'Won',
    color: 'text-emerald-700',
    bgColor: 'bg-emerald-100',
    borderColor: 'border-emerald-200'
  },
  {
    value: 'lost',
    label: 'Lost',
    color: 'text-rose-700',
    bgColor: 'bg-rose-100',
    borderColor: 'border-rose-200'
  },
];

export function getPipelineStageConfig(stage: PipelineStage | undefined | null): PipelineStageConfig {
  return PIPELINE_STAGES.find(s => s.value === stage) || PIPELINE_STAGES[0];
}

export function isValidPipelineStage(stage: string): stage is PipelineStage {
  return PIPELINE_STAGES.some(s => s.value === stage);
}

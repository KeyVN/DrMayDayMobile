import React, { type ReactNode } from 'react';
import type { MediaAttachment } from '../../../contracts/media.contract';
import type {
  DynamicFormAnswerValue,
  TemplateQuestion,
  TemplateSection,
} from '../../../contracts/template.contract';

export interface ChronicSlideSectionRendererProps {
  section: TemplateSection;
  questions: TemplateQuestion[];
  answers: Record<string, DynamicFormAnswerValue>;
  readOnly: boolean;
  isOffline: boolean;
  medicalRecordId?: string;
  errors: Record<string, string>;
  onTextChange: (qId: string, val: string) => void;
  onRadioSelect: (qId: string, optId: string | null, optVal: string) => void;
  onCheckboxToggle: (qId: string, optVal: string) => void;
  onAttachmentsChange: (qId: string, attachments: MediaAttachment[]) => void;
  onRedAlertTrigger?: (reason: string) => void;
  fallbackRender: () => ReactNode;
}

/**
 * Seam for Chronic Branch B slide-exact custom section layouts (Slides 9–14).
 * Wave 1 defaults to `fallbackRender()` so existing wizard behavior remains green.
 */
export function ChronicSlideSectionRenderer({
  fallbackRender,
}: ChronicSlideSectionRendererProps): React.JSX.Element {
  return <>{fallbackRender()}</>;
}

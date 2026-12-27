import React, { type ReactNode } from 'react';
import type { MediaAttachment } from '../../../contracts/media.contract';
import type {
  DynamicFormAnswerValue,
  TemplateQuestion,
  TemplateSection,
} from '../../../contracts/template.contract';

export interface AcuteSlideSectionRendererProps {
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
 * Seam for Acute Branch A slide-exact custom section layouts (Slides 7–8).
 * Wave 1 defaults to `fallbackRender()` so existing wizard behavior remains green.
 */
export function AcuteSlideSectionRenderer({
  fallbackRender,
}: AcuteSlideSectionRendererProps): React.JSX.Element {
  return <>{fallbackRender()}</>;
}

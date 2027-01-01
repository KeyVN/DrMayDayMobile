import type {
  ConditionRule,
  DynamicFormAnswerValue,
  TemplateQuestion,
  TemplateSection,
} from '../../../contracts/template.contract';

export type DynamicFormRole = 'patient' | 'doctor';

/**
 * Filters and sorts sections visible to the active role (ADR-0005).
 * - `patient`: sees `patient` and `patdoc` sections.
 * - `doctor`: sees `patient` (read-only), `patdoc`, and `doctor` sections.
 */
export function filterSectionsByRole(
  sections: readonly TemplateSection[],
  role: DynamicFormRole,
): TemplateSection[] {
  const filtered =
    role === 'patient'
      ? sections.filter(
          section =>
            section.filled_by === 'patient' || section.filled_by === 'patdoc',
        )
      : [...sections];

  return filtered.sort((a, b) => a.order - b.order);
}

/**
 * Determines whether a section is read-only for the current role.
 * Doctors view `patient`-owned sections in read-only mode.
 */
export function isSectionReadOnlyForRole(
  section: TemplateSection,
  role: DynamicFormRole,
  formReadOnly = false,
  allowEditPatientSections = false,
): boolean {
  if (formReadOnly) {
    return true;
  }
  return (
    role === 'doctor' &&
    section.filled_by === 'patient' &&
    !allowEditPatientSections
  );
}

export function extractAnswerValues(answer?: DynamicFormAnswerValue): string[] {
  const raw = answer?.answer_value ?? answer?.answer_text;
  if (raw === undefined || raw === null) {
    return [];
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return [];
  }
  if (trimmed.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map(item => String(item));
      }
    } catch {
      // Fallback to raw string when not valid JSON array
    }
  }
  return [trimmed];
}

export function evaluateConditionRule(
  rule: ConditionRule,
  answersMap: Record<string, DynamicFormAnswerValue>,
): boolean {
  if (!rule.question_id) {
    return true;
  }

  const values = extractAnswerValues(answersMap[rule.question_id]);
  const operator = rule.operator ?? 'eq';
  const expected = rule.value;

  if (expected === undefined) {
    return values.length > 0;
  }

  const expectedList = Array.isArray(expected) ? expected : [expected];

  switch (operator) {
    case 'eq':
      return (
        values.length > 0 && expectedList.some(exp => values.includes(exp))
      );
    case 'neq':
      return !expectedList.some(exp => values.includes(exp));
    case 'in':
      return values.some(val => expectedList.includes(val));
    case 'contains':
      return values.some(val => expectedList.some(exp => val.includes(exp)));
  }
}

function normalizeConditionRules(
  rawRules:
    | TemplateQuestion['condition_rules']
    | TemplateSection['condition_rules'],
): ConditionRule[] {
  if (!rawRules) {
    return [];
  }
  if (Array.isArray(rawRules)) {
    return rawRules;
  }
  if (typeof rawRules === 'object' && 'question_id' in rawRules) {
    return [rawRules as ConditionRule];
  }
  return [];
}

export function buildQuestionsMap(
  sections: readonly TemplateSection[],
): Map<string, TemplateQuestion> {
  const map = new Map<string, TemplateQuestion>();
  for (const section of sections) {
    for (const question of section.questions) {
      map.set(question.id, question);
    }
  }
  return map;
}

export function buildQuestionToSectionMap(
  sections: readonly TemplateSection[],
): Map<string, TemplateSection> {
  const map = new Map<string, TemplateSection>();
  for (const section of sections) {
    for (const question of section.questions) {
      map.set(question.id, section);
    }
  }
  return map;
}

/**
 * Evaluates section-level `condition_rules` with cycle protection.
 * Sections without `condition_rules` remain visible (100% backward compatible).
 */
export function isSectionVisible(
  section: TemplateSection,
  questionsById: ReadonlyMap<string, TemplateQuestion>,
  answersMap: Record<string, DynamicFormAnswerValue>,
  sectionByQuestionId?: ReadonlyMap<string, TemplateSection>,
  visitedSections: Set<string> = new Set(),
): boolean {
  const rules = normalizeConditionRules(section.condition_rules);
  if (rules.length === 0) {
    return true;
  }

  if (visitedSections.has(section.id)) {
    return false;
  }

  const nextVisitedSections = new Set(visitedSections);
  nextVisitedSections.add(section.id);

  for (const rule of rules) {
    if (rule.question_id) {
      const sourceQuestion = questionsById.get(rule.question_id);
      if (sourceQuestion) {
        const sourceSection = sectionByQuestionId?.get(sourceQuestion.id);
        if (
          sourceSection &&
          !isSectionVisible(
            sourceSection,
            questionsById,
            answersMap,
            sectionByQuestionId,
            nextVisitedSections,
          )
        ) {
          return false;
        }
        if (!isQuestionVisible(sourceQuestion, questionsById, answersMap)) {
          return false;
        }
      }
    }
    if (!evaluateConditionRule(rule, answersMap)) {
      return false;
    }
  }

  return true;
}

export interface FilterVisibleSectionsOptions {
  excludeRedundantAppScreening?: boolean;
}

export function isRedundantAppScreeningSection(section: {
  title: string;
  questions: ReadonlyArray<{ id: string }>;
}): boolean {
  const title = section.title.trim();
  if (!/^S(?:\.|\s|$)/i.test(title)) {
    return false;
  }
  if (/sàng lọc|từ app/i.test(title)) {
    return true;
  }
  return (
    section.questions.length > 0 &&
    section.questions.every(q => /^(?:MAN|CAP)_S\d+/i.test(q.id))
  );
}

/**
 * Filters sections by active role and section-level visibility conditions.
 */
export function filterVisibleSections(
  sections: readonly TemplateSection[],
  role: DynamicFormRole,
  answersMap: Record<string, DynamicFormAnswerValue>,
  options?: FilterVisibleSectionsOptions,
): TemplateSection[] {
  const roleSections = filterSectionsByRole(sections, role);
  const questionsById = buildQuestionsMap(roleSections);
  const sectionByQuestionId = buildQuestionToSectionMap(roleSections);

  const visible = roleSections.filter(section => {
    if (
      !isSectionVisible(section, questionsById, answersMap, sectionByQuestionId)
    ) {
      return false;
    }
    if (section.questions.length > 0) {
      return (
        getVisibleQuestionsForSection(section, questionsById, answersMap)
          .length > 0
      );
    }
    return true;
  });

  if (options?.excludeRedundantAppScreening) {
    const withoutAppScreening = visible.filter(
      section => !isRedundantAppScreeningSection(section),
    );
    if (withoutAppScreening.length > 0) {
      return withoutAppScreening;
    }
  }

  return visible;
}

/**
 * Recursively evaluates multi-level branching (`A -> B -> C`) with cycle protection.
 */
export function isQuestionVisible(
  question: TemplateQuestion,
  questionsById: ReadonlyMap<string, TemplateQuestion>,
  answersMap: Record<string, DynamicFormAnswerValue>,
  visited: Set<string> = new Set(),
): boolean {
  if (visited.has(question.id)) {
    return false;
  }

  const nextVisited = new Set(visited);
  nextVisited.add(question.id);

  if (question.parent_question_id) {
    const parent = questionsById.get(question.parent_question_id);
    if (!parent) {
      return false;
    }
    if (!isQuestionVisible(parent, questionsById, answersMap, nextVisited)) {
      return false;
    }
    if (
      question.show_if_answer !== undefined &&
      question.show_if_answer !== null
    ) {
      const parentRule: ConditionRule = {
        question_id: question.parent_question_id,
        operator: Array.isArray(question.show_if_answer) ? 'in' : 'eq',
        value: question.show_if_answer,
      };
      if (!evaluateConditionRule(parentRule, answersMap)) {
        return false;
      }
    }
  }

  const extraRules = normalizeConditionRules(question.condition_rules);
  for (const rule of extraRules) {
    if (rule.question_id) {
      const targetParent = questionsById.get(rule.question_id);
      if (
        targetParent &&
        !isQuestionVisible(targetParent, questionsById, answersMap, nextVisited)
      ) {
        return false;
      }
    }
    if (!evaluateConditionRule(rule, answersMap)) {
      return false;
    }
  }

  return true;
}

export function getVisibleQuestionIds(
  sections: readonly TemplateSection[],
  answersMap: Record<string, DynamicFormAnswerValue>,
): Set<string> {
  const questionsById = buildQuestionsMap(sections);
  const sectionByQuestionId = buildQuestionToSectionMap(sections);
  const visible = new Set<string>();

  for (const section of sections) {
    if (
      !isSectionVisible(section, questionsById, answersMap, sectionByQuestionId)
    ) {
      continue;
    }
    for (const question of section.questions) {
      if (isQuestionVisible(question, questionsById, answersMap)) {
        visible.add(question.id);
      }
    }
  }

  return visible;
}

export function getVisibleQuestionsForSection(
  section: TemplateSection,
  questionsById: ReadonlyMap<string, TemplateQuestion>,
  answersMap: Record<string, DynamicFormAnswerValue>,
): TemplateQuestion[] {
  return [...section.questions]
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .filter(question => isQuestionVisible(question, questionsById, answersMap));
}

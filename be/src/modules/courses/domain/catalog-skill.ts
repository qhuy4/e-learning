export const CATALOG_SKILLS = [
  'listening',
  'reading',
  'writing',
  'speaking',
  'vocabulary',
  'grammar',
  'pronunciation',
] as const;
export type CatalogSkill = (typeof CATALOG_SKILLS)[number];

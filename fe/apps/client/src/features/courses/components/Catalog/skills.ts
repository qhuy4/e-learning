export const catalogSkills = {
    listening: "Nghe",
    reading: "Đọc",
    writing: "Viết",
    speaking: "Nói",
    vocabulary: "Từ vựng",
    grammar: "Ngữ pháp",
    pronunciation: "Phát âm",
} as const;

export type CatalogSkill = keyof typeof catalogSkills;

export function isCatalogSkill(value: string | null): value is CatalogSkill {
    return value !== null && Object.hasOwn(catalogSkills, value);
}

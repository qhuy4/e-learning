import { isAxiosError } from "axios";
import type { CreateExamFormatSectionDto } from "../types/exam";

export interface ExamDetails {
  title: string;
  description: string;
  isPremium: boolean;
  durationSeconds: number | "";
}

export interface ExamFormatDetails {
  examTypeId: string;
  name: string;
  version: string;
  description: string;
  durationSeconds: number | "";
  isActive: boolean;
  effectiveFrom: string;
  effectiveTo: string;
}

export const emptyExamFormat: ExamFormatDetails = {
  examTypeId: "",
  name: "",
  version: "",
  description: "",
  durationSeconds: "",
  isActive: true,
  effectiveFrom: "",
  effectiveTo: "",
};

export function getExamDetailsPayload(form: ExamDetails) {
  return {
    title: form.title.trim(),
    description: form.description.trim() || undefined,
    isPremium: form.isPremium,
    durationSeconds: form.durationSeconds === "" ? undefined : form.durationSeconds,
  };
}

export function validateExamFormat(form: ExamFormatDetails) {
  const errors: Partial<Record<keyof ExamFormatDetails, string>> = {};
  if (!form.name.trim()) errors.name = "Tên định dạng không được để trống";
  if (form.effectiveFrom && form.effectiveTo && new Date(form.effectiveFrom) > new Date(form.effectiveTo)) {
    errors.effectiveTo = "Ngày kết thúc phải sau ngày bắt đầu";
  }
  return errors;
}

export function getExamFormatPayload(form: ExamFormatDetails) {
  return {
    name: form.name.trim(),
    version: form.version.trim() || undefined,
    description: form.description.trim() || undefined,
    durationSeconds: form.durationSeconds === "" ? undefined : form.durationSeconds,
    isActive: form.isActive,
    effectiveFrom: form.effectiveFrom || undefined,
    effectiveTo: form.effectiveTo || undefined,
  };
}

export function emptyFormatSection(position: number): CreateExamFormatSectionDto {
  return { name: "", position, description: "", instructions: "" };
}

export function getFormatSectionNameError(name: string) {
  return name.trim() ? undefined : "Tên phần thi không được để trống";
}

export function getFormatSectionPayload(form: CreateExamFormatSectionDto): CreateExamFormatSectionDto {
  return {
    ...form,
    name: form.name.trim(),
    description: form.description?.trim() || undefined,
    instructions: form.instructions?.trim() || undefined,
    sectionType: form.sectionType || null,
  };
}

export function getExamFormError(error: unknown) {
  const responseMessage = isAxiosError<{ message?: string }>(error)
    ? error.response?.data?.message
    : undefined;
  return responseMessage || (error instanceof Error && error.message) || "Có lỗi xảy ra";
}

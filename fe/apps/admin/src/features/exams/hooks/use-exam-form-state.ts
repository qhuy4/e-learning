import { useState } from "react";

export function useExamFormState<T extends object>(initialValues: T) {
  const [form, setForm] = useState(initialValues);
  const [errors, setErrors] = useState<Partial<Record<keyof T, string>>>({});

  function setField<K extends keyof T>(key: K, value: T[K]) {
    setForm((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => ({ ...previous, [key]: undefined }));
  }

  return { form, setForm, errors, setErrors, setField };
}

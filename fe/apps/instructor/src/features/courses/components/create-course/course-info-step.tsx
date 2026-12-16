import { useState } from "react";
import { CheckCircle2, ChevronDown, ChevronRight, Tag, X } from "lucide-react";
import { Label } from "@fe/components/ui/label";
import { CourseInfoFields } from "@fe/components/course-editor/course-info-fields";
import { COURSE_PRICE_MESSAGE, isValidCoursePrice } from "@fe/lib/vnd-pricing";
import { useGetCategories } from "../../hook/use-courses";
import type { Category } from "../../services/course.service";
import type { Course } from "../../types/course.types";

interface CourseInfoStepProps {
  data: Course;
  updateData: (data: Partial<Course>) => void;
  readOnly?: boolean;
}

export function CourseInfoStep({ data, updateData, readOnly = false }: CourseInfoStepProps) {
  const { data: categoriesData } = useGetCategories();
  const selectedCategories = data.categories || [];
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const skillOptions = [
    ["grammar", "Ngữ pháp"],
    ["vocabulary", "Từ vựng"],
    ["speaking", "Nói"],
    ["listening", "Nghe"],
    ["reading", "Đọc"],
    ["writing", "Viết"],
    ["pronunciation", "Phát âm"],
  ] as const;

  const allCategories: Category[] = categoriesData?.data?.data ?? [];

  const toggleCategory = (cat: { id: string; name: string; slug: string }) => {
    const isSelected = selectedCategories.some((c) => c.id === cat.id);
    if (isSelected) {
      updateData({
        categories: selectedCategories.filter((c) => c.id !== cat.id),
      });
    } else {
      updateData({
        categories: [...selectedCategories, cat],
      });
    }
  };

  return (
    <CourseInfoFields
      data={data}
      updateData={updateData}
      readOnly={readOnly}
      priceHelp={{
        invalid: !isValidCoursePrice(Number(data.price ?? 0)),
        message: COURSE_PRICE_MESSAGE + " Giá tính theo số đồng nguyên.",
      }}
      classification={
        <fieldset disabled={readOnly} className="contents">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="cefr-start">CEFR đầu vào</Label>
              <select
                id="cefr-start"
                value={data.cefrLevelStart ?? "A1"}
                onChange={(event) => updateData({ cefrLevelStart: event.target.value })}
                className="flex h-11 w-full rounded-sm border border-input bg-background px-3 text-sm"
              >
                {['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((level) => (
                  <option key={level} value={level}>{level}</option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="cefr-end">CEFR đầu ra</Label>
              <select
                id="cefr-end"
                value={data.cefrLevelEnd ?? "A2"}
                onChange={(event) => updateData({ cefrLevelEnd: event.target.value })}
                className="flex h-11 w-full rounded-sm border border-input bg-background px-3 text-sm"
              >
                {['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((level) => (
                  <option key={level} value={level}>{level}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Kỹ năng trọng tâm</Label>
            <div className="grid gap-2 sm:grid-cols-2">
              {skillOptions.map(([code, label]) => (
                <label key={code} className="flex items-center gap-2 rounded-sm border border-input px-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    checked={(data.skillCodes ?? []).includes(code)}
                    onChange={(event) => updateData({
                      skillCodes: event.target.checked
                        ? [...(data.skillCodes ?? []), code]
                        : (data.skillCodes ?? []).filter((item) => item !== code),
                    })}
                  />
                  {label}
                </label>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Dùng để đề xuất khóa học theo những kỹ năng học viên còn yếu.
            </p>
          </div>

          <div className="space-y-2">
            <Label className="font-medium flex items-center gap-2">
              <Tag className="w-4 h-4 text-emerald-600 dark:text-emerald-500" />
              Danh mục
            </Label>

            {selectedCategories.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selectedCategories.map((cat) => (
                  <span
                    key={cat.id}
                    className="inline-flex items-center gap-1 rounded-sm bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 px-2 py-1 text-xs"
                  >
                    {cat.name}
                    <button
                      type="button"
                      onClick={() => toggleCategory(cat)}
                      className="hover:text-emerald-900 dark:hover:text-emerald-200"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowCategoryPicker(!showCategoryPicker)}
                className="flex h-11 w-full items-center justify-between rounded-sm border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <span className="text-muted-foreground">
                  {selectedCategories.length > 0
                    ? `Đã chọn ${selectedCategories.length} danh mục`
                    : "Chọn danh mục..."}
                </span>
                {showCategoryPicker ? (
                  <ChevronDown className="h-4 w-4 opacity-50" />
                ) : (
                  <ChevronRight className="h-4 w-4 opacity-50" />
                )}
              </button>

              {showCategoryPicker && (
                <div className="absolute z-50 mt-1 w-full rounded-sm border border-border bg-background shadow-md max-h-60 overflow-auto">
                  {allCategories.map((parent) => (
                    <div key={parent.id}>
                      <button
                        type="button"
                        onClick={() =>
                          toggleCategory({ id: parent.id, name: parent.name, slug: parent.slug })
                        }
                        className={`w-full text-left px-3 py-2 text-sm hover:bg-muted flex items-center justify-between ${
                          selectedCategories.some((c) => c.id === parent.id)
                            ? "bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400"
                            : ""
                        }`}
                      >
                        <span className="font-medium">{parent.name}</span>
                        {selectedCategories.some((c) => c.id === parent.id) && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        )}
                      </button>
                      {parent.children?.map((child) => (
                        <button
                          key={child.id}
                          type="button"
                          onClick={() =>
                            toggleCategory({ id: child.id, name: child.name, slug: child.slug })
                          }
                          className={`w-full text-left pl-8 pr-3 py-2 text-sm hover:bg-muted flex items-center justify-between ${
                            selectedCategories.some((c) => c.id === child.id)
                              ? "bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400"
                              : ""
                          }`}
                        >
                          <span>{child.name}</span>
                          {selectedCategories.some((c) => c.id === child.id) && (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          )}
                        </button>
                      ))}
                    </div>
                  ))}
                  {allCategories.length === 0 && (
                    <div className="px-3 py-4 text-sm text-muted-foreground text-center">
                      Không có danh mục nào
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </fieldset>
      }
    />
  );
}

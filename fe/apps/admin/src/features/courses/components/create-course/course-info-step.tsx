import { CourseInfoFields } from "@fe/components/course-editor/course-info-fields";
import { Label } from "@fe/components/ui/label";
import type { Course } from "../../types/course.types";

interface CourseInfoStepProps {
  data: Course;
  updateData: (data: Partial<Course>) => void;
  readOnly?: boolean;
}

export function CourseInfoStep({ data, updateData, readOnly = false }: CourseInfoStepProps) {
  return (
    <CourseInfoFields
      data={data}
      updateData={updateData}
      readOnly={readOnly}
      classification={
        <div className="space-y-2">
          <Label htmlFor="categoryId" className="font-medium">
            Danh mục
          </Label>

          <select
            id="categoryId"
            value={data.categoryId ?? 1}
            disabled={readOnly}
            onChange={(e) =>
              updateData({
                categoryId: Number(e.target.value),
              })
            }
            className="flex h-11 w-full rounded-sm border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
          >
            <option value={1}>Mặc định</option>
          </select>
        </div>
      }
    />
  );
}

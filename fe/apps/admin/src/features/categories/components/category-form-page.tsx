import { Skeleton } from "@fe/components/ui/skeleton";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { isAxiosError } from "axios";
import { toast } from "sonner";

import { Button } from "@fe/components/ui/button";
import { Input } from "@fe/components/ui/input";
import { Separator } from "@fe/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@fe/components/ui/select";
import { useCreateCategory, useUpdateCategory, useCategory, useCategories } from "@/features/categories/hooks/use-category";

function slugify(str: string) {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-card">
      <div className="px-6 py-4 border-b">
        <h3 className="font-semibold">{title}</h3>
      </div>
      <div className="p-6 space-y-4">{children}</div>
    </div>
  );
}

function PageSkeleton() {
  return (
    <div className="p-6 mx-auto space-y-6">
      <Skeleton className="h-8 w-32" />
      <div className="rounded-xl border bg-card">
        <div className="px-6 py-4 border-b">
          <Skeleton className="h-6 w-48" />
        </div>
        <div className="p-6 space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="space-y-1.5">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-10 w-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function CategoryFormPage({ edit = false }: { edit?: boolean }) {
  const { id } = useParams<{ id: string }>();
  const categoryId = edit ? id : undefined;
  const { data: category, isLoading } = useCategory(categoryId ?? "");
  const navigate = useNavigate();
  if (edit && isLoading) return <PageSkeleton />;
  if (edit && !category) return <div className="p-6"><p>Không tìm thấy danh mục</p></div>;

  return <CategoryEditor key={categoryId ?? "new"} categoryId={categoryId} initialValues={category} onClose={() => navigate(categoryId ? "/categories/" + categoryId : "/categories")} />;
}

interface FormValues {
  name: string;
  slug: string;
  parentId: number | null;
}

function CategoryEditor({ categoryId, initialValues, onClose }: {
  categoryId?: string;
  initialValues?: FormValues;
  onClose: () => void;
}) {
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();
  const mutation = categoryId ? updateCategory : createCategory;
  const { data: parentData } = useCategories(1, 100, undefined, null, true);
  const parents = (parentData?.data ?? []).filter((p) => String(p.id) !== categoryId);

  const [form, setForm] = useState<FormValues>(initialValues ?? {
    name: "",
    slug: "",
    parentId: null as number | null,
  });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  const setField = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const handleNameChange = (name: string) => {
    setForm((prev) => ({
      ...prev,
      name,
      slug: prev.slug === slugify(prev.name) || prev.slug === "" ? slugify(name) : prev.slug,
    }));
    setErrors((prev) => ({ ...prev, name: undefined, slug: undefined }));
  };

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!form.name.trim()) errs.name = "Tên danh mục không được để trống";
    if (!form.slug.trim()) errs.slug = "Đường dẫn không được để trống";
    return errs;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    const tid = toast.loading(categoryId ? "Đang cập nhật danh mục..." : "Đang tạo danh mục...");
    const data = { name: form.name.trim(), slug: form.slug.trim(), parentId: form.parentId };
    try {
      if (categoryId) {
        await updateCategory.mutateAsync({ id: categoryId, data });
      } else {
        await createCategory.mutateAsync(data);
      }
      toast.success(categoryId ? "Cập nhật danh mục thành công!" : "Tạo danh mục thành công!", { id: tid });
      onClose();
    } catch (error) {
      const message = isAxiosError<{ message?: string }>(error) ? error.response?.data?.message : undefined;
      toast.error(message || (error instanceof Error && error.message) || "Có lỗi xảy ra", { id: tid });
    }
  };

  return (
    <div className="p-6 mx-auto space-y-6">
      <Button variant="ghost" size="sm" onClick={onClose} className="-ml-2">
        <ArrowLeft className="size-4" />
        {categoryId ? "Quay lại chi tiết" : "Quay lại danh sách"}
      </Button>

      <Section title={categoryId ? "Chỉnh sửa danh mục" : "Tạo danh mục mới"}>
        <p className="text-sm text-muted-foreground -mt-2">{categoryId ? <>Cập nhật thông tin danh mục <span className="font-medium">{initialValues?.name}</span>.</> : "Nhập thông tin để tạo danh mục mới."}</p>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium" htmlFor="cat-name">
              Tên danh mục <span className="text-destructive">*</span>
            </label>
            <Input
              id="cat-name"
              value={form.name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="VD: Tiếng Anh giao tiếp"
              aria-invalid={!!errors.name}
            />
            {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium" htmlFor="cat-slug">
              Đường dẫn <span className="text-destructive">*</span>
            </label>
            <Input
              id="cat-slug"
              value={form.slug}
              onChange={(e) => setField("slug", e.target.value)}
              placeholder="VD: lap-trinh-web"
              className="font-mono"
              aria-invalid={!!errors.slug}
            />
            {errors.slug && <p className="text-xs text-destructive">{errors.slug}</p>}
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium">Danh mục cha</label>
            <Select
              value={form.parentId != null ? String(form.parentId) : "__none__"}
              onValueChange={(v) => setField("parentId", v === "__none__" ? null : Number(v))}
            >
              <SelectTrigger className="w-full">
                <SelectValue>
                  {form.parentId != null
                    ? parents.find((p) => String(p.id) === String(form.parentId))?.name ?? "Không xác định"
                    : "Không có danh mục cha (danh mục gốc)"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">Không có danh mục cha (danh mục gốc)</SelectItem>
                {parents.map((p) => (
                  <SelectItem key={p.id} value={String(p.id)}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Separator />

          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={mutation.isPending}
            >
              Hủy
            </Button>
            <Button type="submit" variant="outline" disabled={mutation.isPending}>
              {categoryId ? (mutation.isPending ? "Đang lưu..." : "Cập nhật") : (mutation.isPending ? "Đang tạo..." : "Tạo danh mục")}
            </Button>
          </div>
        </form>
      </Section>
    </div>
  );
}

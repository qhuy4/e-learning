import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Input } from "../ui/input";
import { BlogButton as Button, BlogSelect } from "./studio-controls";
import { BlogTagPicker } from "./studio-tag-picker";
import {
  blogError,
  safeWebUrl,
  type BlogApi,
  type Course,
  type PostContent,
  type Term,
} from "./model";

export function BlogPostSettings({
  api,
  value,
  patch,
  terms,
  initialCourses,
}: {
  api: BlogApi;
  value: PostContent;
  patch: (fields: Partial<PostContent>) => void;
  terms: Term[];
  initialCourses: Course[];
}) {
  const cover = safeWebUrl(value.coverUrl);
  const file = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(initialCourses);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const courses = useQuery({
    queryKey: ["blog", "courses", query],
    queryFn: () => api.courses(query.trim()),
    enabled: query.trim().length >= 2,
  });
  const categoryOptions = [
    { value: "none", label: "Chưa phân loại" },
    ...terms
      .filter((term) => term.kind === "category")
      .map((term) => ({
        value: String(term.id),
        label: term.name,
      })),
  ];

  async function uploadCover(image: File) {
    setUploading(true);
    setError("");
    try {
      patch({ coverUrl: await api.upload(image) });
    } catch (error) {
      setError(blogError(error));
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="grid gap-5">
      <section className="grid gap-3 rounded-xl border bg-card p-4">
        <h2 className="font-semibold">Ảnh bìa</h2>
        {cover ? (
          <img
            src={cover}
            alt="Ảnh bìa bài viết"
            className="aspect-[16/9] w-full rounded-lg object-cover"
          />
        ) : (
          <div className="grid aspect-[16/9] place-items-center rounded-lg border border-dashed bg-muted/40 text-sm text-muted-foreground">
            PNG, JPEG, WebP
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={uploading}
            onClick={() => file.current?.click()}
          >
            {uploading ? "Đang tải…" : cover ? "Đổi ảnh" : "Tải ảnh lên"}
          </Button>
          {cover && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => patch({ coverUrl: null })}
            >
              Gỡ ảnh
            </Button>
          )}
        </div>
        <input
          type="file"
          hidden
          ref={file}
          accept="image/png,image/jpeg,image/webp"
          onChange={(event) => {
            const image = event.target.files?.[0];
            if (image) void uploadCover(image);
            event.target.value = "";
          }}
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </section>
      <section className="grid gap-3 rounded-xl border bg-card p-4">
        <h2 className="font-semibold">Phân loại</h2>
        <div className="grid min-w-0 gap-1.5">
          <span className="text-sm font-medium" aria-hidden>
            Danh mục
          </span>
          <BlogSelect
            label="Danh mục bài viết"
            value={
              value.categoryId === null ? "none" : String(value.categoryId)
            }
            onChange={(id) =>
              patch({ categoryId: id === "none" ? null : Number(id) })
            }
            options={categoryOptions}
            className="w-full"
          />
        </div>
        <BlogTagPicker
          tags={terms.filter((term) => term.kind === "tag")}
          selected={value.tagIds}
          onChange={(tagIds) => patch({ tagIds })}
        />
      </section>
      <section className="grid gap-3 rounded-xl border bg-card p-4">
        <h2 className="font-semibold">Khóa học liên quan</h2>
        <Input
          value={query}
          maxLength={120}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Nhập tên khóa học"
          aria-label="Tìm khóa học liên quan"
        />
        {courses.isError && (
          <button
            type="button"
            className="text-left text-sm text-destructive underline"
            onClick={() => void courses.refetch()}
          >
            Không tải được khóa học. Thử lại
          </button>
        )}
        {query.trim().length >= 2 && (
          <ul className="max-h-44 overflow-auto rounded-md border text-sm">
            {courses.isFetching && (
              <li className="p-2 text-muted-foreground">Đang tìm…</li>
            )}
            {courses.data?.map((course) => (
              <li key={course.id}>
                <button
                  type="button"
                  className="w-full px-2 py-2 text-left hover:bg-muted disabled:opacity-50"
                  disabled={
                    value.courseIds.includes(Number(course.id)) ||
                    value.courseIds.length >= 8
                  }
                  onClick={() => {
                    patch({
                      courseIds: [...value.courseIds, Number(course.id)],
                    });
                    setSelected([...selected, course]);
                    setQuery("");
                  }}
                >
                  {course.title}
                </button>
              </li>
            ))}
            {!courses.isFetching && courses.data?.length === 0 && (
              <li className="p-2 text-muted-foreground">
                Không tìm thấy khóa học.
              </li>
            )}
          </ul>
        )}
        {value.courseIds.map((id) => (
          <div
            key={id}
            className="flex items-center justify-between gap-2 rounded-md bg-muted/65 px-2 text-sm"
          >
            <span>
              {selected.find((course) => Number(course.id) === id)?.title ??
                "Khóa học #" + id}
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() =>
                patch({
                  courseIds: value.courseIds.filter(
                    (courseId) => courseId !== id,
                  ),
                })
              }
            >
              Gỡ
            </Button>
          </div>
        ))}
      </section>
      <section className="grid gap-3 rounded-xl border bg-card p-4">
        <h2 className="font-semibold">Thông tin SEO</h2>
        <label className="grid gap-1 text-sm">
          Tiêu đề SEO
          <Input
            maxLength={120}
            value={value.seoTitle}
            onChange={(event) => patch({ seoTitle: event.target.value })}
          />
        </label>
        <label className="grid gap-1 text-sm">
          Mô tả SEO
          <textarea
            className="min-h-20 rounded-md border bg-background p-2"
            maxLength={240}
            value={value.seoDescription}
            onChange={(event) => patch({ seoDescription: event.target.value })}
          />
        </label>
      </section>
    </div>
  );
}

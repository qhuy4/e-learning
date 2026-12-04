import { useState } from "react";
import { FolderOpen, Pencil, Plus, Search, Tag, Trash2, X } from "lucide-react";
import { Input } from "../ui/input";
import { matchesBlogTerm, type AdminTerm, type BlogApi } from "./model";
import { BlogButton, BlogSelect } from "./studio-controls";
import { BlogTermDialog, type TermAction } from "./studio-term-dialog";

const sortOptions = [
  { value: "name", label: "Tên A–Z" },
  { value: "name-desc", label: "Tên Z–A" },
  { value: "usage", label: "Nhiều bài viết nhất" },
];
const collator = new Intl.Collator("vi");

function TermSearch({
  label,
  query,
  onChange,
}: {
  label: string;
  query: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="relative min-w-0 flex-1">
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        value={query}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label}
        placeholder={label + "…"}
        className="w-full pl-9"
      />
    </div>
  );
}

export function BlogTaxonomy({
  api,
  terms,
}: {
  api: BlogApi;
  terms: AdminTerm[];
}) {
  const [categoryQuery, setCategoryQuery] = useState("");
  const [tagQuery, setTagQuery] = useState("");
  const [sort, setSort] = useState("name");
  const [action, setAction] = useState<TermAction | null>(null);
  const categories = terms.filter((term) => term.kind === "category");
  const tags = terms.filter((term) => term.kind === "tag");
  const hasCounts = categories.some((term) => term.postCount !== null);
  const activeSort = !hasCounts && sort === "usage" ? "name" : sort;
  const availableSorts = hasCounts
    ? sortOptions
    : sortOptions.filter((option) => option.value !== "usage");
  const visibleCategories = categories
    .filter((term) => matchesBlogTerm(term.name, categoryQuery))
    .sort((a, b) => {
      const byName = collator.compare(a.name, b.name);
      if (activeSort === "usage")
        return (b.postCount ?? 0) - (a.postCount ?? 0) || byName;
      return activeSort === "name-desc" ? -byName : byName;
    });
  const visibleTags = tags.filter((term) =>
    matchesBlogTerm(term.name, tagQuery),
  );

  return (
    <section
      className="grid min-w-0 gap-4"
      aria-label="Quản lý danh mục và thẻ"
    >
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {[
          { label: "Danh mục", count: categories.length, Icon: FolderOpen },
          { label: "Thẻ", count: tags.length, Icon: Tag },
        ].map(({ label, count, Icon }) => (
          <div
            key={label}
            className="flex items-center gap-3 rounded-2xl border bg-card p-3 sm:p-4"
          >
            <span className="blog-studio-icon grid size-9 shrink-0 place-items-center rounded-xl sm:size-10">
              <Icon className="size-4.5" aria-hidden />
            </span>
            <div>
              <p className="text-lg leading-tight font-bold tabular-nums">
                {count}
              </p>
              <p className="text-sm text-muted-foreground">{label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section
          className="min-w-0 overflow-hidden rounded-2xl border bg-card"
          aria-labelledby="blog-categories-title"
        >
          <div className="grid gap-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <span className="blog-studio-icon grid size-8 shrink-0 place-items-center rounded-lg">
                  <FolderOpen className="size-4" aria-hidden />
                </span>
                <div>
                  <h2
                    id="blog-categories-title"
                    className="text-base font-bold"
                  >
                    Danh mục
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Sắp xếp bài viết theo chủ đề.
                  </p>
                </div>
              </div>
              <BlogButton
                onClick={() => setAction({ type: "add", kind: "category" })}
              >
                <Plus className="size-4" aria-hidden /> Thêm danh mục
              </BlogButton>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <TermSearch
                label="Tìm danh mục"
                query={categoryQuery}
                onChange={setCategoryQuery}
              />
              <BlogSelect
                label="Sắp xếp danh mục"
                value={activeSort}
                onChange={setSort}
                options={availableSorts}
                className="w-full sm:min-w-40 sm:w-auto"
              />
            </div>
          </div>
          {visibleCategories.length > 0 ? (
            <table className="w-full table-fixed text-sm">
              <thead className="border-y bg-muted/45 text-left text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-semibold sm:pl-5">
                    Tên danh mục
                  </th>
                  <th
                    scope="col"
                    className="w-20 py-2.5 text-center font-semibold sm:w-24"
                  >
                    Số bài viết
                  </th>
                  <th scope="col" className="w-22">
                    <span className="sr-only">Thao tác</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {visibleCategories.map((category) => (
                  <tr
                    key={category.id}
                    className="transition-colors hover:bg-muted/35"
                  >
                    <td className="px-4 py-2.5 sm:pl-5">
                      <div className="flex items-center gap-2.5">
                        <span className="blog-studio-icon hidden size-8 shrink-0 place-items-center rounded-lg sm:grid">
                          <FolderOpen className="size-4" aria-hidden />
                        </span>
                        <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">
                          {category.name}
                        </span>
                      </div>
                    </td>
                    <td className="text-center tabular-nums">
                      {category.postCount ?? (
                        <span aria-label="Chưa có số liệu">—</span>
                      )}
                    </td>
                    <td className="pr-3">
                      <div className="flex justify-end gap-1.5">
                        <BlogButton
                          variant="outline"
                          size="icon-sm"
                          aria-label={"Sửa danh mục " + category.name}
                          onClick={() =>
                            setAction({ type: "edit", term: category })
                          }
                        >
                          <Pencil aria-hidden />
                        </BlogButton>
                        <BlogButton
                          variant="destructive"
                          size="icon-sm"
                          aria-label={"Xóa danh mục " + category.name}
                          onClick={() =>
                            setAction({ type: "delete", term: category })
                          }
                        >
                          <Trash2 aria-hidden />
                        </BlogButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="border-t px-5 py-9 text-center text-sm text-muted-foreground">
              {categories.length
                ? "Không tìm thấy danh mục phù hợp."
                : "Chưa có danh mục."}
            </p>
          )}
        </section>

        <section
          className="grid min-w-0 gap-4 rounded-2xl border bg-card p-4 sm:p-5"
          aria-labelledby="blog-tags-title"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <span className="blog-studio-icon grid size-8 shrink-0 place-items-center rounded-lg">
                <Tag className="size-4" aria-hidden />
              </span>
              <div>
                <h2 id="blog-tags-title" className="text-base font-bold">
                  Thẻ
                </h2>
                <p className="text-xs text-muted-foreground">
                  Quản lý từ khóa gắn với bài viết.
                </p>
              </div>
            </div>
            <BlogButton onClick={() => setAction({ type: "add", kind: "tag" })}>
              <Plus className="size-4" aria-hidden /> Thêm thẻ
            </BlogButton>
          </div>
          <TermSearch label="Tìm thẻ" query={tagQuery} onChange={setTagQuery} />
          {visibleTags.length > 0 ? (
            <ul className="flex flex-wrap gap-2">
              {visibleTags.map((tag) => (
                <li
                  key={tag.id}
                  className="inline-flex min-w-0 max-w-full items-center gap-0.5 rounded-full border bg-muted/40 p-0.5"
                >
                  <BlogButton
                    variant="ghost"
                    size="sm"
                    className="h-auto min-h-7 min-w-0 shrink rounded-full py-1 text-left whitespace-normal"
                    aria-label={"Sửa thẻ " + tag.name}
                    title="Sửa tên thẻ"
                    onClick={() => setAction({ type: "edit", term: tag })}
                  >
                    <span className="[overflow-wrap:anywhere]">{tag.name}</span>
                    <Pencil
                      className="size-3 text-muted-foreground"
                      aria-hidden
                    />
                  </BlogButton>
                  <BlogButton
                    variant="destructive"
                    size="icon-xs"
                    className="rounded-full"
                    aria-label={"Xóa thẻ " + tag.name}
                    onClick={() => setAction({ type: "delete", term: tag })}
                  >
                    <X aria-hidden />
                  </BlogButton>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
              {tags.length ? "Không tìm thấy thẻ phù hợp." : "Chưa có thẻ."}
            </p>
          )}
        </section>
      </div>

      {action && (
        <BlogTermDialog
          api={api}
          action={action}
          onClose={() => setAction(null)}
        />
      )}
    </section>
  );
}

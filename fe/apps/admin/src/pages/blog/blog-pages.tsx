import { BlogStudio } from "@fe/components/blog/studio";
import { lazy, Suspense } from "react";
import { BlogSkeleton } from "@fe/components/blog/ui";
import { blogApi } from "@fe/components/blog/model";
import { adminRootApi } from "@/shared/lib/axios";

const api = blogApi(adminRootApi);
const client = import.meta.env.VITE_CLIENT_URL ?? "http://localhost:5173";
const BlogStudioEditor = lazy(async () => ({
  default: (await import("@fe/components/blog/studio-editor")).BlogStudioEditor,
}));

export function BlogAdminPage() {
  return <BlogStudio api={api} admin />;
}
export function BlogAdminEditorPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6">
          <BlogSkeleton />
        </div>
      }
    >
      <BlogStudioEditor api={api} admin publicUrl={client} />
    </Suspense>
  );
}

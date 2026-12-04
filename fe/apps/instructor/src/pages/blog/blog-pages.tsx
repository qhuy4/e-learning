import { BlogStudio } from "@fe/components/blog/studio";
import { lazy, Suspense } from "react";
import { BlogSkeleton } from "@fe/components/blog/ui";
import { blogApi } from "@fe/components/blog/model";
import { instructorRootApi } from "@/shared/lib/axios";
import { useAuth } from "@/features/auth/hook/useAuth";

const api = blogApi(instructorRootApi);
const client = import.meta.env.VITE_CLIENT_URL ?? "http://localhost:5173";
const BlogStudioEditor = lazy(async () => ({
  default: (await import("@fe/components/blog/studio-editor")).BlogStudioEditor,
}));

export function BlogInstructorPage() {
  const { user } = useAuth();
  return <BlogStudio api={api} admin={false} userId={user?.id} />;
}
export function BlogInstructorEditorPage() {
  const { user } = useAuth();
  return (
    <Suspense
      fallback={
        <div className="p-6">
          <BlogSkeleton />
        </div>
      }
    >
      <BlogStudioEditor
        api={api}
        admin={false}
        publicUrl={client}
        userId={user?.id}
      />
    </Suspense>
  );
}

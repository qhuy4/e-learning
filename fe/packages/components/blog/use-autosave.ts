import { useCallback, useEffect, useRef, useState } from "react";
import type { AdminEdit, BlogApi, PostContent, Work } from "./model";
import { blogError } from "./model";

export function useBlogAutosave(
  api: BlogApi,
  post: Work,
  initial: PostContent,
  {
    manual = false,
    onAdminEdit,
  }: { manual?: boolean; onAdminEdit?: (edit: AdminEdit) => void } = {},
) {
  const [document, setDocument] = useState(initial);
  const [saveState, setSaveState] = useState<
    "saved" | "dirty" | "saving" | "error"
  >("saved");
  const [error, setError] = useState("");
  const [hasSaved, setHasSaved] = useState(false);
  const state = useRef({
    latest: initial,
    persisted: initial,
    version: post.version,
    pending: null as Promise<number> | null,
  });

  const patch = useCallback((fields: Partial<PostContent>) => {
    const current = state.current;
    current.latest = { ...current.latest, ...fields };
    setDocument(current.latest);
    setSaveState("dirty");
  }, []);

  const flush = useCallback(
    async (editReason?: string) => {
      const current = state.current;
      if (current.pending) return current.pending;
      if (current.latest === current.persisted) return current.version;
      if (manual && !editReason?.trim())
        throw new Error("Nhập lý do chỉnh sửa trước khi lưu.");
      setSaveState("saving");
      setError("");
      const task = (async () => {
        try {
          while (current.latest !== current.persisted) {
            const snapshot = current.latest;
            const result = await api.save(post.id, {
              ...snapshot,
              revisionId: Number(post.revisionId),
              version: current.version,
              editReason,
            });
            current.persisted = snapshot;
            if (current.version !== result.version) setHasSaved(true);
            current.version = result.version;
            if (result.adminEdit) onAdminEdit?.(result.adminEdit);
            if (manual) break;
          }
          setSaveState(
            current.latest === current.persisted ? "saved" : "dirty",
          );
          return current.version;
        } catch (error) {
          setError(blogError(error));
          setSaveState("error");
          throw error;
        } finally {
          current.pending = null;
        }
      })();
      current.pending = task;
      return task;
    },
    [api, post.id, post.revisionId, manual, onAdminEdit],
  );

  useEffect(() => {
    if (manual || state.current.latest === state.current.persisted) return;
    const timer = window.setTimeout(() => {
      void flush().catch(() => undefined);
    }, 900);
    return () => clearTimeout(timer);
  }, [document, flush, manual]);

  const unsaved = saveState !== "saved";
  useEffect(() => {
    if (!unsaved) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [unsaved]);

  return { document, patch, flush, saveState, error, hasSaved };
}

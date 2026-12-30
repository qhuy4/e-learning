import { FileText } from "lucide-react";

export interface ReadOnlyLessonMaterial {
  id: number | string;
  title: string;
  description?: string | null;
  downloadUrl: string | null;
}

export function LessonMediaPreview({ title, type, source, poster }: {
  title: string;
  type: string;
  source?: string | null;
  poster?: string | null;
}) {
  if (!source) return <p className="text-sm text-muted-foreground">Bài học chưa có tệp phát.</p>;
  const youtubeId = source.match(
    /^https?:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([\w-]{11})(?:$|[?&/])/,
  )?.[1];

  if (type === "audio") return <audio controls preload="metadata" src={source} className="w-full" />;
  if (youtubeId) return (
    <iframe title={title} className="aspect-video w-full rounded-lg"
      src={`https://www.youtube.com/embed/${youtubeId}`} allowFullScreen />
  );
  return (
    <video controls preload="metadata" src={source} poster={poster ?? undefined}
      className="max-h-[28rem] w-full rounded-lg bg-black" />
  );
}

export function LessonMaterialsPreview({ materials, loading, failed }: {
  materials?: ReadOnlyLessonMaterial[];
  loading: boolean;
  failed: boolean;
}) {
  if (loading) return <p role="status" className="text-sm text-muted-foreground">Đang tải tài liệu…</p>;
  if (failed) return <p role="alert" className="text-sm text-destructive">Không tải được tài liệu đính kèm.</p>;
  if (!materials?.length) return <p className="text-sm text-muted-foreground">Chưa có tài liệu đính kèm.</p>;
  return (
    <ul className="divide-y">
      {materials.map((material) => (
        <li key={material.id} className="flex items-start gap-3 py-2 text-sm">
          <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          <div className="min-w-0">
            {material.downloadUrl ? (
              <a className="break-words font-medium underline" href={material.downloadUrl} target="_blank" rel="noreferrer">
                {material.title}
              </a>
            ) : <span className="break-words">{material.title}</span>}
            {material.description && <p className="break-words text-muted-foreground">{material.description}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}

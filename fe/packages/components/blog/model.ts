import type { JSONContent } from "@tiptap/core";
import type { AxiosInstance } from "axios";
import { isAxiosError } from "axios";

export const statusLabels = {
  DRAFT: "Bản nháp",
  PENDING_REVIEW: "Chờ duyệt",
  REJECTED: "Cần chỉnh sửa",
  PUBLISHED: "Đã xuất bản",
  ARCHIVED: "Đã lưu trữ",
};
export type Status = keyof typeof statusLabels;
export type TermKind = "category" | "tag";
export type Term = {
  id: string | number;
  slug: string;
  name: string;
  kind?: TermKind;
};
export type AdminTerm = Term & { kind: TermKind; postCount: number | null };

export function matchesBlogTerm(name: string, query: string) {
  const searchText = (value: string) =>
    value
      .toLocaleLowerCase("vi-VN")
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .replace(/đ/g, "d");
  return searchText(name).includes(searchText(query.trim()));
}
export type Course = {
  id: string;
  title: string;
  slug: string;
  thumbnail: string | null;
};
export type PostSummary = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  coverUrl: string | null;
  publishedAt: string | null;
  updatedAt: string;
  featured: boolean;
  views: string;
  readingMinutes: number;
  author: { id: number; name: string };
  category: Term | null;
  tags: Term[];
};
export type StudioPost = PostSummary & {
  status: Status;
  revision: number;
  rejectionReason: string | null;
  isPublic: boolean;
};
export type PostContent = {
  title: string;
  excerpt: string;
  coverUrl: string | null;
  seoTitle: string;
  seoDescription: string;
  categoryId: number | null;
  tagIds: number[];
  courseIds: number[];
  content: JSONContent;
};
export type Work = StudioPost &
  Omit<PostContent, "categoryId" | "tagIds" | "courseIds"> & {
    categoryId: string | null;
    tagIds: string[];
    courseIds: string[];
    revisionId: string;
    version: number;
    canPublish: boolean;
    relatedCourses: Course[];
    revisions: {
      id: string;
      revision: number;
      title: string;
      status: Status;
      rejectionReason: string | null;
      updatedAt: string;
    }[];
  };
export type Article = PostSummary & {
  content: JSONContent;
  seoTitle: string;
  seoDescription: string;
  relatedPosts: PostSummary[];
  relatedCourses: Course[];
};
export type Page<T> = {
  items: T[];
  page: number;
  limit: number;
  total: number;
};
export type Action =
  | "draft"
  | "submit"
  | "publish"
  | "reject"
  | "archive"
  | "restore"
  | "feature"
  | "unfeature"
  | "deleteDraft"
  | "delete";

export function isDeletableBlogDraft(
  post: Pick<StudioPost, "status" | "isPublic">,
) {
  return post.status === "DRAFT" && !post.isPublic;
}
export type InboxNote = {
  id: string;
  type: string;
  title: string;
  body: string;
  actionUrl: string;
  createdAt: string;
  isRead: boolean;
};
export function blogApi(api: AxiosInstance) {
  const terms = () =>
    api.get<{ data: Term[] }>("/blog/terms").then((resp) => resp.data.data);
  return {
    list: <T extends PostSummary>(
      studio: boolean,
      params: Record<string, unknown>,
    ) =>
      api
        .get<{ data: Page<T> }>(studio ? "/blog/studio/posts" : "/blog/posts", {
          params,
        })
        .then((resp) => resp.data.data),
    featured: () =>
      api
        .get<{ data: PostSummary[] }>("/blog/featured")
        .then((resp) => resp.data.data),
    terms,
    async adminTerms(): Promise<AdminTerm[]> {
      try {
        const response = await api.get<{ data: AdminTerm[] }>(
          "/blog/admin/terms",
        );
        return response.data.data;
      } catch (error) {
        if (!isAxiosError(error) || error.response?.status !== 404) throw error;
        // An older API can still serve the terms while the admin endpoint rolls out.
        return (await terms()).flatMap((term) =>
          term.kind ? [{ ...term, kind: term.kind, postCount: null }] : [],
        );
      }
    },
    article: (slug: string) =>
      api
        .get<{ data: Article }>("/blog/posts/" + encodeURIComponent(slug))
        .then((resp) => resp.data.data),
    view: (slug: string) =>
      api
        .post<{ data: { counted: boolean; views?: string } }>(
          "/blog/posts/" + encodeURIComponent(slug) + "/view",
        )
        .then((resp) => resp.data.data),
    work: (id: string) =>
      api
        .get<{ data: Work }>("/blog/studio/posts/" + id)
        .then((resp) => resp.data.data),
    create: () =>
      api
        .post<{ data: { id: number } }>("/blog/studio/posts", {})
        .then((resp) => resp.data.data),
    save: (
      id: string,
      data: PostContent & {
        revisionId: number;
        version: number;
      },
    ) =>
      api
        .put<{ data: { version: number } }>(
          "/blog/studio/posts/" + id,
          data,
        )
        .then((resp) => resp.data.data),
    action: (
      id: string,
      action: Action,
      extra?: { revisionId: number; version: number; reason?: string },
    ) =>
      api.post("/blog/studio/posts/" + id + "/actions", { action, ...extra }),
    inbox: () =>
      api
        .get<{ data: InboxNote[] }>("/blog/studio/inbox")
        .then((resp) => resp.data.data),
    readNotice: (id: string) => api.patch("/blog/studio/inbox/" + id + "/read"),

    upload: (file: File) => {
      const payload = new FormData();
      payload.append("file", file);
      return api
        .post<{ data: { url: string } }>("/blog/studio/media", payload)
        .then((resp) => resp.data.data.url);
    },
  };
}
export type BlogApi = ReturnType<typeof blogApi>;

export function blogError(error: unknown) {
  if (isAxiosError(error)) {
    const message =
      error.response?.data?.error?.message ?? error.response?.data?.message;
    if (Array.isArray(message)) return message.join(". ");
    if (typeof message === "string") return message;
  }
  return error instanceof Error
    ? error.message
    : "Không xử lý được yêu cầu. Vui lòng thử lại.";
}

export function blogDate(date: string | null) {
  return date
    ? new Intl.DateTimeFormat("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh",
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date(date))
    : "";
}

export function blogDateTime(date: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(date));
}

export function safeWebUrl(value: unknown) {
  if (typeof value !== "string") return;
  try {
    const url = new URL(value);
    if (
      ["https:", "http:"].includes(url.protocol) &&
      !url.username &&
      !url.password
    )
      return url.href;
  } catch {
    return;
  }
}

export function youtubeId(value: unknown) {
  const safe = safeWebUrl(value);
  if (!safe) return;
  const url = new URL(safe);
  const path = url.pathname.split("/").filter(Boolean);
  const id =
    url.hostname === "youtu.be"
      ? path[0]
      : [
            "youtube.com",
            "www.youtube.com",
            "m.youtube.com",
            "www.youtube-nocookie.com",
          ].includes(url.hostname)
        ? (url.searchParams.get("v") ??
          (["embed", "shorts"].includes(path[0]) ? path[1] : undefined))
        : undefined;
  if (id && /^[a-zA-Z0-9_-]{11}$/.test(id)) return id;
}

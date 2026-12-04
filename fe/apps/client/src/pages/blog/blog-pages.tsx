import { PublicBlog } from "@fe/components/blog/public-blog";
import { PublicBlogArticle } from "@fe/components/blog/public-article";
import { blogApi } from "@fe/components/blog/model";
import { api as clientApi } from "@/shared/lib/axios";

const api = blogApi(clientApi);

export function BlogPage() {
    return <PublicBlog api={api} />;
}
export function BlogArticlePage() {
    return <PublicBlogArticle api={api} />;
}

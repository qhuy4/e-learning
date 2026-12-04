import { ArrowLeft, BookOpen, MapPinOff } from "lucide-react";
import { Link } from "react-router";
import { buttonVariants } from "@fe/components/ui/button";

export function NotFoundPage() {
    return (
        <section className="client-page py-10 sm:py-16">
            <div className="grid min-h-[24rem] place-items-center rounded-3xl border bg-gradient-to-br from-primary/12 via-card to-card px-5 py-12 text-center">
                <div className="grid max-w-md justify-items-center gap-4">
                    <div className="flex items-center gap-2 text-muted-foreground">
                        <MapPinOff className="size-5" aria-hidden />
                        <span className="text-sm font-bold tracking-widest">
                            404
                        </span>
                    </div>
                    <h1 className="text-balance text-4xl font-extrabold tracking-tight sm:text-5xl">
                        Không tìm thấy trang
                    </h1>
                    <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                        Đường dẫn có thể đã thay đổi hoặc nhập chưa đúng. Bạn có
                        thể về trang chủ hoặc tiếp tục khám phá các khóa học.
                    </p>
                    <div className="flex flex-wrap justify-center gap-2">
                        <Link
                            to="/"
                            className={buttonVariants() + " rounded-xl"}
                        >
                            <ArrowLeft className="size-4" aria-hidden />
                            Về trang chủ
                        </Link>
                        <Link
                            to="/courses"
                            className={
                                buttonVariants({ variant: "outline" }) +
                                " rounded-xl"
                            }
                        >
                            <BookOpen className="size-4" aria-hidden />
                            Xem khóa học
                        </Link>
                    </div>
                    <Link
                        className="text-sm font-semibold text-muted-foreground underline underline-offset-4"
                        to="/help"
                    >
                        Trung tâm trợ giúp
                    </Link>
                </div>
            </div>
        </section>
    );
}

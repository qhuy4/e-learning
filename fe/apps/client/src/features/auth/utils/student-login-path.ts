import type { Location } from "react-router";

export function studentLoginPath({ pathname, search, hash }: Pick<Location, "pathname" | "search" | "hash">) {
    return `/student/login?${new URLSearchParams({ redirect: pathname + search + hash })}`;
}

import { api } from "@/shared/lib/axios";
import type { CatalogCourse } from "../components/Catalog/types";
import { catalogSkills, type CatalogSkill } from "../components/Catalog/skills";

export interface CatalogMeta {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    skill?: CatalogSkill;
}

export interface CatalogResponse {
    data: CatalogCourse[];
    meta: CatalogMeta;
}

export interface CatalogParams {
    page?: number;
    limit?: number;
    keyword?: string;
    levels?: number[];
    price?: "all" | "free" | "paid";
    minPrice?: number;
    maxPrice?: number;
    minRating?: number;
    sort?: string;
    skill?: CatalogSkill;
}

export const courseCatalogService = {
    getCatalog: async (
        params: CatalogParams = {},
    ): Promise<CatalogResponse> => {
        const query: Record<string, string | number> = {};
        if (params.page) query.page = params.page;
        if (params.limit) query.limit = params.limit;
        if (params.keyword) query.keyword = params.keyword;
        if (params.levels && params.levels.length > 0)
            query.levels = params.levels.join(",");
        if (params.price && params.price !== "all") query.price = params.price;
        if (params.minPrice !== undefined) query.minPrice = params.minPrice;
        if (params.maxPrice !== undefined) query.maxPrice = params.maxPrice;
        if (params.minRating) query.minRating = params.minRating;
        if (params.sort) query.sort = params.sort;
        if (params.skill) query.skill = params.skill;

        const { data: res } = await api.get("/courses/catalog", {
            params: query,
        });
        // Older API instances ignore the skill parameter. Use the public keyword filter until updated.
        if (
            params.skill &&
            res.meta?.skill !== params.skill &&
            !params.keyword
        ) {
            return courseCatalogService.getCatalog({
                ...params,
                skill: undefined,
                keyword: catalogSkills[params.skill],
            });
        }
        return { data: res.data, meta: res.meta } as CatalogResponse;
    },
};

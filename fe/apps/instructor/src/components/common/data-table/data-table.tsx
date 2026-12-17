import type { RowData } from "@tanstack/react-table";
import { DataTable as SharedDataTable, type DataTableProps } from "@fe/components/data-table/data-table";

const vietnameseText = {
    searchPlaceholder: "Tìm kiếm...",
    reload: "Tải lại",
    rowsPerPage: "Hàng mỗi trang",
    noResults: "Không có kết quả.",
    pageOf: (page: number, totalPages: number) => "Trang " + page + " của " + (totalPages || 1),
    previous: "Trước",
    next: "Tiếp",
};

export function DataTable<TData extends RowData>({ text, ...props }: DataTableProps<TData>) {
    return <SharedDataTable {...props} text={{ ...vietnameseText, ...Object.fromEntries(Object.entries(text ?? {}).filter(([, value]) => value != null)) }} />;
}

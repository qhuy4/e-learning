"use client"

import { SortHeader } from "@fe/components/data-table/sort-header";
import { formatTableDate } from "@fe/components/data-table/table-date";
import {createColumnHelper} from "@tanstack/react-table"

import {type DataTableFeatures} from "@/components/common/data-table/data-table-features.ts"
import {Badge} from "@fe/components/ui/badge.tsx"
import type {Student} from "@/features/students/types/student.ts";
import {Avatar, AvatarFallback, AvatarImage} from "@fe/components/ui/avatar.tsx";
import {
    userStatusLabel,
    statusClassName,
} from "@/features/users/constants/users.constants.ts";

const columnHelper = createColumnHelper<DataTableFeatures, Student>()

export function createStudentColumns() {
    return columnHelper.columns([
        columnHelper.accessor("name", {
            header: (info) => <SortHeader label="Học viên" columnId="name" info={info}/>,
            cell: (info) => {
                const student = info.row.original
                return (
                    <div className="flex items-center gap-3 min-w-40">
                        <Avatar size="sm">
                            {student.profile?.avatarUrl ? (
                                <AvatarImage src={student.profile.avatarUrl} alt=""/>
                            ) : null}
                            <AvatarFallback>{student.name.slice(0, 2).toUpperCase()}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                            <div className="truncate font-medium">{student.name}</div>
                            <div className="truncate text-xs text-muted-foreground">
                                {student.email}
                            </div>
                        </div>
                    </div>
                )
            },
        }),
        columnHelper.accessor("status", {
            header: (info) => <SortHeader label="Trạng thái" columnId="status" info={info}/>,
            cell: (info) => {
                const status = info.getValue()
                return (
                    <Badge className={statusClassName[status]}>
                        {userStatusLabel[status]}
                    </Badge>
                )
            },
        }),
        columnHelper.accessor("createdAt", {
            header: (info) => <SortHeader label="Ngày tạo" columnId="createdAt" info={info}/>,
            cell: (info) => {
                const createdAt = info.getValue()
                return (
                    <span className="text-sm text-muted-foreground">
                        {formatTableDate(createdAt)}
                    </span>
                )
            },
        }),
    ])
}

"use client"

import { SortHeader } from "@fe/components/data-table/sort-header";
import {createColumnHelper} from "@tanstack/react-table"
import type {
    ColumnDef,
    RowData,
} from "@tanstack/react-table"
import type {DataTableFeatures} from "@/components/common/data-table/data-table-features.ts"
import { MoreHorizontal } from "lucide-react";

import {Badge} from "@fe/components/ui/badge.tsx"
import {Button} from "@fe/components/ui/button.tsx"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@fe/components/ui/dropdown-menu.tsx"

import {
    roleClassName,
    statusClassName,
    userRoleLabel,
    userStatusLabel,
} from "@/features/users/constants/users.constants.ts"

import type {User} from "@/features/users/types/user.type.ts"

import {
    Avatar,
    AvatarFallback,
    AvatarImage,
} from "@fe/components/ui/avatar.tsx"

import type {RowAction} from "@/shared/types/row-action.ts"
import {initials} from "@/features/users/utils/ultis.ts"

const columnHelper = createColumnHelper<DataTableFeatures, User>()

function createActionsColumn<T extends RowData>(
    getActions: (item: T) => RowAction<T>[]
): ColumnDef<DataTableFeatures, T> {
    return {
        id: "actions",

        header: () => (
                <span className="sr-only">
                Thao tác
            </span>
        ),

        cell: ({row}) => {
            const item = row.original

            const actions = getActions(item).filter(
                (action) =>
                    !action.hidden?.(item)
            )

            if (actions.length === 0) {
                return null
            }

            return (
                <div
                    className="flex justify-end"
                    onClick={(e) =>
                        e.stopPropagation()
                    }
                    onPointerDown={(e) =>
                        e.stopPropagation()
                    }
                >
                    <DropdownMenu>
                        <DropdownMenuTrigger
                            render={
                                <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label="Open actions"
                                />
                            }
                        >
                            <MoreHorizontal className="size-4"/>
                        </DropdownMenuTrigger>

                        <DropdownMenuContent align="end">
                            {actions.map((action) => {
                                const Icon = action.icon

                                return (
                                    <DropdownMenuItem
                                        key={action.label}
                                        variant={action.variant}
                                        disabled={action.disabled?.(
                                            item
                                        )}
                                        onClick={() =>
                                            action.onClick(item)
                                        }
                                    >
                                        {Icon && (
                                            <Icon className="mr-2 size-4"/>
                                        )}

                                        {action.label}
                                    </DropdownMenuItem>
                                )
                            })}
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            )
        },
    }
}

export function createUserColumns(
    getActions: (
        user: User
    ) => RowAction<User>[]
) {
    return columnHelper.columns([
        columnHelper.accessor("name", {
            header: (info) => (
                <SortHeader
                    label="Người dùng"
                    columnId="name"
                    info={info}
                />
            ),

            cell: (info) => {
                const user = info.row.original

                return (
                    <div className="flex items-center gap-3 min-w-40">
                        <Avatar size="sm">
                            {user.profile?.avatarUrl ? (
                                <AvatarImage
                                    src={user.profile.avatarUrl}
                                    alt=""
                                />
                            ) : null}

                            <AvatarFallback>
                                {initials(user)}
                            </AvatarFallback>
                        </Avatar>

                        <div className="min-w-0">
                            <div className="truncate font-medium">
                                {user.name}
                            </div>

                            <div className="truncate text-xs text-muted-foreground">
                                {user.profile?.occupation ?? "—"}
                            </div>
                        </div>
                    </div>
                )
            },
        }),

        columnHelper.accessor("email", {
            header: (info) => (
                <SortHeader
                    label="Email"
                    columnId="email"
                    info={info}
                />
            ),
        }),

        columnHelper.accessor("role", {
            header: (info) => (
                <SortHeader
                    label="Vai trò"
                    columnId="role"
                    info={info}
                />
            ),

            cell: (info) => {
                const role = info.getValue()

                return (
                    <Badge className={roleClassName[role]}>
                        {userRoleLabel[role]}
                    </Badge>
                )
            },
        }),

        columnHelper.accessor("status", {
            header: (info) => (
                <SortHeader
                    label="Trạng thái"
                    columnId="status"
                    info={info}
                />
            ),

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
            header: (info) => (
                <SortHeader
                    label="Ngày tạo"
                    columnId="createdAt"
                    info={info}
                />
            ),

            cell: (info) => {
                const value = info.getValue()

                return new Date(value).toLocaleDateString(
                    "vi-VN",
                    {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                    }
                )
            },
        }),

        createActionsColumn(getActions),
    ])
}

import { accountFieldErrors, buildAccountWriteInput } from "@/features/users/utils/account-form";
import { AccountIdentityFields } from "./account-identity-fields";
import { AccountProfileFields } from "./account-profile-fields";
import {useEffect, useState} from "react"
import {useParams, useNavigate} from "react-router"
import {ArrowLeft} from "lucide-react"

import {Button} from "@fe/components/ui/button"
import {Input} from "@fe/components/ui/input"
import {Separator} from "@fe/components/ui/separator"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@fe/components/ui/select"
import {type Gender, UserRole, userRoleLabel, UserStatus} from "@/features/users/constants/users.constants.ts";
import {useUpdateUser, useUser} from "@/features/users/hook/use-user.ts";
import {updateUserSchema} from "@/features/users/schema/user.schema.ts";
import type {User} from "@/features/users/types/user.type.ts";
import {formatDate, parseDate} from "@/features/users/utils/ultis.ts";
import {Field, FieldLabel} from "@fe/components/ui/field.tsx";
import {Popover, PopoverContent, PopoverTrigger} from "@fe/components/ui/popover.tsx";
import {PageSkeleton} from "@/features/users/components/skeleton.tsx";
import {Calendar} from "@fe/components/ui/calendar.tsx";
import {AvatarUpload} from "@/features/users/components/avatar-upload.tsx";


interface FormState {
    name: string
    email: string
    password: string
    status: UserStatus
    role: UserRole
    block_reason: string
    firstName: string
    lastName: string
    gender: Gender | ""
    phone: string
    dateOfBirth: string
    occupation: string
    bio: string
    address: string
    city: string
    country: string
    avatarUrl: string
    avatarFile: File | null
}

function userToForm(user: User, isStudent: boolean): FormState {
    const p = user.profile
    return {
        name: user.name,
        email: user.email,
        password: "",
        status: user.status,
        role: isStudent ? UserRole.STUDENT : user.role,
        block_reason: user.blockReason ?? "",
        firstName: p?.firstName ?? "",
        lastName: p?.lastName ?? "",
        gender: p?.gender ?? "",
        phone: p?.phone ?? "",
        dateOfBirth: formatDate(p?.dateOfBirth),
        occupation: p?.occupation ?? "",
        bio: p?.bio ?? "",
        address: p?.address ?? "",
        city: p?.city ?? "",
        country: p?.country ?? "",
        avatarUrl: p?.avatarUrl ?? "",
        avatarFile: null,
    }
}

function validate(form: FormState) {
    const result = updateUserSchema.safeParse(form)
    if (result.success) return {}
    return accountFieldErrors(result.error.issues)
}


export function AccountEditPage({ scope }: { scope: "students" | "users" }) {
    const isStudent = scope === "students"
    const listUrl = "/" + scope
    const accountLabel = isStudent ? "học viên" : "người dùng"
    const {id} = useParams<{ id: string }>()
    const navigate = useNavigate()

    const userId = id ? Number(id) : 0
    const {data: user, isLoading, isError} = useUser(userId)
    const updateUser = useUpdateUser()

    const [form, setForm] = useState<FormState | null>(null)
    const [errors, setErrors] = useState<Record<string, string | undefined>>({})

    const [open, setOpen] = useState(false)
    useEffect(() => {
        // Query data initializes this controlled form after the loading state.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (user) setForm(userToForm(user, isStudent))
    }, [user, isStudent])

    function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
        setForm((prev) => (prev ? {...prev, [key]: value} : prev))
        if (key in errors) {
            setErrors((prev) => ({...prev, [key]: undefined}))
        }
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault()

        if (!form || !user) return

        const validationErrors = validate(form)

        if (Object.keys(validationErrors).length > 0) {
            setErrors(validationErrors)
            return
        }

        setErrors({})

        try {
            const input = buildAccountWriteInput(form)

            await updateUser.mutateAsync({
                id: user.id,
                data: {
                    ...input,
                    avatarFile: form.avatarFile,
                },
            })

            navigate(listUrl + "/" + user.id)
        } catch (err) {
            setErrors({
                submit:
                    err instanceof Error
                        ? err.message
                        : "Đã xảy ra lỗi không mong muốn",
            })
        }
    }

    if (isLoading) return <PageSkeleton rows={10}/>

    if (isError || !user || !form) {
        return (
            <div className="p-6 max-w-3xl mx-auto">
                <Button variant="ghost" size="sm" onClick={() => navigate(listUrl)} className="mb-6 -ml-2">
                    <ArrowLeft className="size-4"/>
                    Quay lại danh sách
                </Button>
                <div className="flex flex-col items-center justify-center py-24 text-center">
                    <h2 className="text-lg font-semibold">Không tìm thấy {accountLabel}</h2>
                    <p className="text-sm text-muted-foreground mt-1">
                        {isStudent ? "Học viên" : "Người dùng"} bạn đang chỉnh sửa không tồn tại.
                    </p>
                    <Button className="mt-6" onClick={() => navigate(listUrl)}>
                        Quay lại danh sách
                    </Button>
                </div>
            </div>
        )
    }

    const submitting = updateUser.isPending
    const selectedDate = parseDate(form.dateOfBirth)
    return (
        <div className="p-6 mx-auto space-y-6 ">
            <Button variant="ghost" size="sm" onClick={() => navigate(listUrl + "/" + user.id)} className="-ml-2">
                <ArrowLeft className="size-4"/>
                Quay lại {accountLabel}
            </Button>

            <div className="rounded-xl border bg-card">
                <div className="px-6 py-4 border-b">
                    <h1 className="text-xl font-bold">Chỉnh sửa {accountLabel}</h1>
                    <p className="text-sm text-muted-foreground mt-1">
                        Cập nhật thông tin tài khoản và hồ sơ {accountLabel}.
                    </p>
                </div>

                <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-6">
                    <div className="flex justify-between gap-10">

                        {/* Account Section */}
                        <div className="space-y-4 grow-1">
                            <div className="flex items-center gap-3">
                                <h3 className="text-sm font-semibold text-foreground">Tài khoản</h3>
                                <Separator className="flex-1"/>
                            </div>

                            <div className="grid grid-cols-1 gap-3">
                                <AccountIdentityFields form={form} errors={errors} setField={setField} editing />

                                <div className={isStudent ? undefined : "grid grid-cols-2 gap-3"}>
                                    <div className="space-y-1.5">
                                        <label className="text-sm font-medium">Trạng thái</label>
                                        <Select
                                            disabled
                                            value={form.status}
                                            onValueChange={(val) => setField("status", val as UserStatus)}
                                        >
                                            <SelectTrigger className="w-full">
                                                <SelectValue/>
                                            </SelectTrigger>
                                            <SelectContent>
                                                {Object.values(UserStatus).map((s) => (
                                                    <SelectItem key={s} value={s}>
                                                        {s}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    {!isStudent && (
                                        <div className="space-y-1.5">
                                            <label className="text-sm font-medium">Vai trò</label>
                                            <Select
                                                disabled={user.role === UserRole.ADMIN}
                                                value={form.role}
                                                onValueChange={(val) => setField("role", val as UserRole)}
                                            >
                                                <SelectTrigger className="w-full">
                                                    <SelectValue/>
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {Object.values(UserRole)
                                                        .filter((role) => role !== UserRole.ADMIN || user.role === UserRole.ADMIN)
                                                        .map((r) => (
                                                        <SelectItem key={r} value={r}>
                                                            {userRoleLabel[r]}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    )}
                                </div>

                                {form.status === UserStatus.BLOCKED && (
                                    <div className="space-y-1.5">
                                        <label className="text-sm font-medium" htmlFor="user-block-reason">
                                            Lý do chặn
                                        </label>
                                        <Input
                                            id="user-block-reason"
                                            value={form.block_reason}
                                            disabled
                                            onChange={(e) => setField("block_reason", e.target.value)}
                                            placeholder={"Lý do chặn " + accountLabel + " này"}
                                            aria-invalid={!!errors.block_reason}
                                        />
                                        {errors.block_reason && (
                                            <p className="text-xs text-destructive">{errors.block_reason}</p>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                        {/* Profile Section */}
                        <AccountProfileFields
                            form={form}
                            setField={setField}
                            birthDate={
                                <div className="space-y-1.5">
                                    <Field>
                                        <FieldLabel htmlFor="date">Ngày sinh</FieldLabel>

                                        <Popover open={open} onOpenChange={setOpen}>
                                            <PopoverTrigger
                                                render={
                                                    <Button
                                                        variant="outline"
                                                        id="date"
                                                        className="justify-start font-normal"
                                                    >
                                                        {selectedDate
                                                            ? selectedDate.toLocaleDateString()
                                                            : "Chọn ngày"}
                                                    </Button>
                                                }
                                            />

                                            <PopoverContent
                                                className="w-auto overflow-hidden p-0"
                                                align="start"
                                            >
                                                <Calendar
                                                    mode="single"
                                                    selected={selectedDate}
                                                    defaultMonth={selectedDate ?? new Date()}
                                                    captionLayout="dropdown"
                                                    onSelect={(date) => {
                                                        setField(
                                                            "dateOfBirth",
                                                            date ? date.toISOString().split("T")[0] : ""
                                                        )
                                                        setOpen(false)
                                                    }}
                                                />
                                            </PopoverContent>
                                        </Popover>
                                    </Field>
                                </div>
                            }
                            avatar={
                                <div className="space-y-1.5">
                                    <label className="text-sm font-medium" htmlFor="user-avatarUrl">
                                        Ảnh đại diện
                                    </label>
                                    <AvatarUpload
                                        value={form.avatarUrl}
                                        onChange={(value) => typeof value === "string"
                                            ? setField("avatarUrl", value)
                                            : setField("avatarFile", value)}
                                        disabled={submitting}
                                    />
                                </div>
                            }
                        />

                    </div>

                    {errors.submit && (
                        <p className="text-sm text-destructive rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2">
                            {errors.submit}
                        </p>
                    )}

                    <div className="flex justify-end gap-3 pt-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => navigate(listUrl + "/" + user.id)}
                            disabled={submitting}
                        >
                            Hủy
                        </Button>
                        <Button type="submit" disabled={submitting}>
                            {submitting ? "Đang lưu..." : "Lưu thay đổi"}
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    )
}

import { accountFieldErrors, buildAccountWriteInput } from "@/features/users/utils/account-form";
import { AccountIdentityFields } from "@/features/users/components/account-identity-fields";
import { useLocation, useNavigate } from "react-router"
import { ArrowLeft } from "lucide-react"

import { Button } from "@fe/components/ui/button"
import { Input } from "@fe/components/ui/input"
import { Separator } from "@fe/components/ui/separator"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@fe/components/ui/select"
import {type Gender, type UserRole, UserRole as UserRoles, userRoleLabel, type UserStatus, UserStatus as UserStatuses} from "@/features/users/constants/users.constants.ts";
import {createUserSchema} from "@/features/users/schema/user.schema.ts";
import {useCreateUser} from "@/features/users/hook/use-user.ts";
import {useCreateForm} from "@/features/users/hook/use-create-form.ts";

interface UserCreateFormState {
    name: string; email: string; password: string; status: UserStatus; role: UserRole;
    block_reason: string; firstName: string; lastName: string; gender: Gender | "";
    phone: string; dateOfBirth: string; occupation: string; bio: string; address: string;
    city: string; country: string; avatarUrl: string;
}

function emptyForm(role: UserRole = UserRoles.STUDENT): UserCreateFormState {
    return {
        name: "",
        email: "",
        password: "",
        status: UserStatuses.PENDING,
        role,
        block_reason: "",
        firstName: "",
        lastName: "",
        gender: "",
        phone: "",
        dateOfBirth: "",
        occupation: "",
        bio: "",
        address: "",
        city: "",
        country: "",
        avatarUrl: "",
    }
}

function validate(form: ReturnType<typeof emptyForm>) {
    const result = createUserSchema.safeParse(form)
    if (result.success) return {}
    return accountFieldErrors(result.error.issues)
}

export function UserCreatePage() {
    const navigate = useNavigate()
    const {pathname} = useLocation()
    const isInstructorCreate = pathname.startsWith("/instructors/")
    const listUrl = isInstructorCreate ? "/instructors" : "/users"
    const createUser = useCreateUser()
    const { form, errors, setField, handleSubmit } = useCreateForm({
        emptyForm: emptyForm(isInstructorCreate ? UserRoles.INSTRUCTOR : UserRoles.STUDENT),
        validate,
        buildOutput: buildAccountWriteInput,
        create: (data) => createUser.mutateAsync(data),
        successMessage: isInstructorCreate ? "Tạo giảng viên thành công" : "Tạo người dùng thành công",
        redirectTo: listUrl,
    })
    return (
        <div className="p-6  mx-auto space-y-6">
            <Button variant="ghost" size="sm" onClick={() => navigate(listUrl)} className="-ml-2">
                <ArrowLeft className="size-4" />
                Quay lại danh sách
            </Button>

            <div className="rounded-xl border bg-card">
                <div className="px-6 py-4 border-b">
                    <h1 className="text-xl font-bold">
                        {isInstructorCreate ? "Tạo giảng viên mới" : "Tạo người dùng mới"}
                    </h1>
                    <p className="text-sm text-muted-foreground mt-1">
                        Nhập thông tin để tạo tài khoản người dùng mới.
                    </p>
                </div>

                <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-6">
                    <div className="flex justify-between gap-10">
                        {/* Account Section */}
                        <div className="space-y-4 grow-1">
                            <div className="flex items-center gap-3">
                                <h3 className="text-sm font-semibold text-foreground">Tài khoản</h3>
                                <Separator className="flex-1" />
                            </div>

                            <div className="grid grid-cols-1 gap-3">
                                <AccountIdentityFields form={form} errors={errors} setField={setField} />

                                <div className="grid grid-cols-2 gap-3">
                                    <div className="space-y-1.5">
                                        <label className="text-sm font-medium">Trạng thái</label>
                                        <Select
                                            disabled
                                            value={form.status}
                                            onValueChange={(val) => setField("status", val as UserStatus)}
                                        >
                                            <SelectTrigger className="w-full">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {Object.values(UserStatuses).map((s) => (
                                                    <SelectItem key={s} value={s}>
                                                        {s}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-sm font-medium">Vai trò</label>
                                        <Select
                                            disabled={isInstructorCreate}
                                            value={form.role}
                                            onValueChange={(val) => setField("role", val as UserRole)}
                                        >
                                            <SelectTrigger className="w-full">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {Object.values(UserRoles)
                                                    .filter((role) => role !== UserRoles.ADMIN)
                                                    .map((r) => (
                                                    <SelectItem key={r} value={r}>
                                                        {userRoleLabel[r]}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>

                                {form.status === UserStatuses.BLOCKED && (
                                    <div className="space-y-1.5">
                                        <label className="text-sm font-medium" htmlFor="user-block-reason">
                                            Lý do chặn <span className="text-destructive">*</span>
                                        </label>
                                        <Input
                                            id="user-block-reason"
                                            value={form.block_reason}
                                            onChange={(e) => setField("block_reason", e.target.value)}
                                            placeholder="Lý do chặn người dùng này"
                                            aria-invalid={!!errors.block_reason}
                                        />
                                        {errors.block_reason && (
                                            <p className="text-xs text-destructive">{errors.block_reason}</p>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Profile Section (commented out in original) */}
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
                            onClick={() => navigate(listUrl)}
                            disabled={createUser.isPending}
                        >
                            Hủy
                        </Button>
                        <Button type="submit" disabled={createUser.isPending}>
                            {createUser.isPending ? "Đang tạo..." : "Tạo người dùng"}
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    )
}

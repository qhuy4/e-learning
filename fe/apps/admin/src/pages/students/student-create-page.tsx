import { accountFieldErrors, buildAccountWriteInput } from "@/features/users/utils/account-form";
import { AccountProfileFields } from "@/features/users/components/account-profile-fields";
import { AccountIdentityFields } from "@/features/users/components/account-identity-fields";
import {useNavigate} from "react-router"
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
import {type Gender, type UserStatus, UserStatus as UserStatuses} from "@/features/users/constants/users.constants.ts";
import {createUserSchema} from "@/features/users/schema/user.schema.ts";
import {useCreateUser} from "@/features/users/hook/use-user.ts";
import {useCreateForm} from "@/features/users/hook/use-create-form.ts";

const STUDENT_ROLE = "STUDENT" as const;

interface StudentCreateFormState {
    name: string; email: string; password: string; status: UserStatus; block_reason: string;
    firstName: string; lastName: string; gender: Gender | ""; phone: string; dateOfBirth: string;
    occupation: string; bio: string; address: string; city: string; country: string; avatarUrl: string;
}

function emptyForm(): StudentCreateFormState {
    return {
        name: "",
        email: "",
        password: "",
        status: UserStatuses.PENDING,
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
    const result = createUserSchema.safeParse({
        ...form,
        role: STUDENT_ROLE,
    })
    if (result.success) return {}
    return accountFieldErrors(result.error.issues)
}

export function StudentCreatePage() {
    const navigate = useNavigate()
    const createUser = useCreateUser()

    const {form, errors, setField, handleSubmit} = useCreateForm({
        emptyForm: emptyForm(),
        validate,
        buildOutput: (form: StudentCreateFormState) => buildAccountWriteInput({ ...form, role: STUDENT_ROLE }),
        create: (data) => createUser.mutateAsync(data),
        successMessage: "Tạo học viên thành công",
        redirectTo: "/students",
    })


    return (
        <div className="p-6 mx-auto space-y-6">
            <Button variant="ghost" size="sm" onClick={() => navigate("/students")} className="-ml-2">
                <ArrowLeft className="size-4"/>
                Quay lại danh sách
            </Button>

            <div className="rounded-xl border bg-card">
                <div className="px-6 py-4 border-b">
                    <h1 className="text-xl font-bold">Tạo học viên mới</h1>
                    <p className="text-sm text-muted-foreground mt-1">
                        Nhập thông tin để tạo tài khoản học viên mới.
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
                                <AccountIdentityFields form={form} errors={errors} setField={setField} idPrefix="student" />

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
                                            {Object.values(UserStatuses).map((s) => (
                                                <SelectItem key={s} value={s}>
                                                    {s}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                {form.status === UserStatuses.BLOCKED && (
                                    <div className="space-y-1.5">
                                        <label className="text-sm font-medium" htmlFor="student-block-reason">
                                            Lý do chặn <span className="text-destructive">*</span>
                                        </label>
                                        <Input
                                            id="student-block-reason"
                                            value={form.block_reason}
                                            onChange={(e) => setField("block_reason", e.target.value)}
                                            placeholder="Lý do chặn học viên này"
                                            aria-invalid={!!errors.block_reason}
                                        />
                                        {errors.block_reason && (
                                            <p className="text-xs text-destructive">{errors.block_reason}</p>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        <AccountProfileFields form={form} setField={setField} idPrefix="student" occupationPlaceholder="VD: Sinh viên" />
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
                            onClick={() => navigate("/students")}
                            disabled={createUser.isPending}
                        >
                            Hủy
                        </Button>
                        <Button type="submit" disabled={createUser.isPending}>
                            {createUser.isPending ? "Đang tạo..." : "Tạo học viên"}
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    )
}

import { Input } from "@fe/components/ui/input";

interface IdentityFields {
    name: string;
    email: string;
    password: string;
}

export function AccountIdentityFields({
    form, errors, setField, idPrefix = "user", editing = false,
}: {
    form: IdentityFields;
    errors: Partial<Record<keyof IdentityFields, string>>;
    setField: (key: keyof IdentityFields, value: string) => void;
    idPrefix?: "user" | "student";
    editing?: boolean;
}) {
    const requiredMarker = editing ? null : <span className="text-destructive">*</span>;
    return (
        <>
        <div className="space-y-1.5">
            <label className="text-sm font-medium" htmlFor={idPrefix + "-name"}>
                Họ và tên {requiredMarker}
            </label>
            <Input
                id={idPrefix + "-name"}
                value={form.name}
                onChange={(e) => setField("name", e.target.value)}
                placeholder="Họ và tên đầy đủ"
                disabled={editing}
                aria-invalid={!!errors.name}
            />
            {errors.name && (
                <p className="text-xs text-destructive">{errors.name}</p>
            )}
        </div>

        <div className="space-y-1.5">
            <label className="text-sm font-medium" htmlFor={idPrefix + "-email"}>
                Email {requiredMarker}
            </label>
            <Input
                id={idPrefix + "-email"}
                type="email"
                disabled={editing}
                value={form.email}
                onChange={(e) => setField("email", e.target.value)}
                placeholder="user@example.com"
                aria-invalid={!!errors.email}
            />
            {errors.email && (
                <p className="text-xs text-destructive">{errors.email}</p>
            )}
        </div>

        <div className="space-y-1.5">
            <label className="text-sm font-medium" htmlFor={idPrefix + "-password"}>
                Mật khẩu {requiredMarker}
            </label>
            <Input
                id={idPrefix + "-password"}
                type="password"
                value={form.password}
                onChange={(e) => setField("password", e.target.value)}
                placeholder={editing ? "Để trống nếu giữ nguyên" : "Nhập mật khẩu"}
                aria-invalid={!!errors.password}
            />
            {errors.password && (
                <p className="text-xs text-destructive">{errors.password}</p>
            )}
        </div>
        </>
    );
}

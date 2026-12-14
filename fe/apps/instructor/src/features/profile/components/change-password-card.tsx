import { useState, type FormEvent } from "react";
import { Eye, EyeOff, KeyRound } from "lucide-react";
import { toast } from "sonner";

import { useChangePassword } from "@/features/profile/hook/use-change-password";
import { changePasswordErrorMessage } from "@fe/lib/auth-error";
import { isStrongPassword, passwordHint } from "@fe/lib/password-rule";
import { Button } from "@fe/components/ui/button";
import { Input } from "@fe/components/ui/input";
import { Label } from "@fe/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@fe/components/ui/card";

function PasswordInput({
  id,
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoComplete: string;
}) {
  const [shown, setShown] = useState(false);
  const ToggleIcon = shown ? EyeOff : Eye;

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type={shown ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          className="pe-10"
        />
        <button
          type="button"
          onClick={() => setShown((prev) => !prev)}
          aria-label={shown ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          aria-controls={id}
          className="absolute inset-y-0 end-0 grid w-9 place-items-center text-muted-foreground hover:text-foreground"
        >
          <ToggleIcon className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}

export function ChangePasswordCard() {
  const { mutate: changePassword, isPending } = useChangePassword();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError("Vui lòng nhập đầy đủ cả 3 ô mật khẩu.");
      return;
    }
    if (!isStrongPassword(newPassword)) {
      setError(`Mật khẩu mới không đạt yêu cầu. ${passwordHint}`);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Mật khẩu nhập lại chưa khớp.");
      return;
    }

    setError("");
    changePassword(
      { currentPassword, newPassword },
      {
        onSuccess: () => {
          toast.success("Đã cập nhật mật khẩu mới.");
          setCurrentPassword("");
          setNewPassword("");
          setConfirmPassword("");
        },
        onError: (err) => setError(changePasswordErrorMessage(err)),
      },
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Đổi mật khẩu</CardTitle>
        <CardDescription>{passwordHint}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-4">
          <PasswordInput
            id="current-password"
            label="Mật khẩu hiện tại"
            value={currentPassword}
            onChange={setCurrentPassword}
            placeholder="Nhập mật khẩu hiện tại"
            autoComplete="current-password"
          />
          <PasswordInput
            id="new-password"
            label="Mật khẩu mới"
            value={newPassword}
            onChange={setNewPassword}
            placeholder="Nhập mật khẩu mới"
            autoComplete="new-password"
          />
          <PasswordInput
            id="confirm-password"
            label="Nhập lại mật khẩu mới"
            value={confirmPassword}
            onChange={setConfirmPassword}
            placeholder="Nhập lại mật khẩu mới"
            autoComplete="new-password"
          />

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <div className="flex justify-end">
            <Button type="submit" disabled={isPending} className="px-6">
              <KeyRound className="mr-2 h-4 w-4" />
              {isPending ? "Đang lưu…" : "Cập nhật mật khẩu"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

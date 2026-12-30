import { useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { ChevronLeft, ScanLine } from "lucide-react";
import { useCreateCertificate } from "@/features/certificates/hook/use-certificates";
import { getErrorMessage } from "@/shared/utils/error";
import { Button } from "@fe/components/ui/button";
import { Input } from "@fe/components/ui/input";
import { Label } from "@fe/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@fe/components/ui/card";

const MAX_FILE_SIZE = 1024 * 1024;

export default function CertificateCreatePage() {
  const navigate = useNavigate();
  const createMutation = useCreateCertificate();
  const [file, setFile] = useState<File | null>(null);

  return (
    <div className="space-y-6 mx-auto p-6">
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Quay lại danh sách chứng chỉ"
          onClick={() => navigate("/certificates")}
          className="rounded-md hover:bg-muted shrink-0 h-8 w-8"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <h1 className="text-xl font-semibold tracking-tight">Thêm chứng chỉ mới</h1>
      </div>

      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!file || createMutation.isPending) return;
          createMutation.mutate(file, {
            onSuccess: ({ data }) => {
              toast.success("Đã gửi chứng chỉ để xét duyệt.");
              navigate(`/certificates/${data.id}`);
            },
            onError: (error) => toast.error(getErrorMessage(error)),
          });
        }}
      >
        <Card>
          <CardHeader>
            <CardTitle>Tải tệp chứng chỉ</CardTitle>
            <CardDescription>
              OCR.space đọc tên chứng chỉ, đơn vị cấp, ngày cấp và ngày hết hạn từ tệp bạn tải lên.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <Label htmlFor="certificate-file">Tệp chứng chỉ</Label>
            <Input
              id="certificate-file"
              type="file"
              required
              accept=".jpg,.jpeg,.png,.pdf"
              aria-describedby="certificate-file-help"
              disabled={createMutation.isPending}
              onChange={(event) => {
                const selected = event.currentTarget.files?.[0] ?? null;
                if (selected && selected.size > MAX_FILE_SIZE) {
                  event.currentTarget.value = "";
                  setFile(null);
                  toast.error("Tệp chứng chỉ vượt quá 1 MiB.");
                  return;
                }
                setFile(selected);
              }}
            />
            <p id="certificate-file-help" className="text-xs text-muted-foreground">
              Chọn ảnh JPG, PNG hoặc PDF rõ nét, tối đa 1 MiB.
            </p>
          </CardContent>
        </Card>

        <div className="flex items-center gap-3">
          <Button type="submit" disabled={!file || createMutation.isPending}>
            <ScanLine className="h-4 w-4" />
            {createMutation.isPending ? "Đang quét chứng chỉ…" : "Quét và gửi duyệt"}
          </Button>
          <Button type="button" variant="outline" onClick={() => navigate("/certificates")}>
            Hủy
          </Button>
        </div>
      </form>
    </div>
  );
}

import { Card, CardContent, CardHeader } from "@fe/components/ui/card";

export interface CertificateOcrSummaryData {
  documentType: "TOEIC" | "IELTS_TRF";
  candidateName: string | null;
  testDate: string | null;
  credentialNumber: string | null;
  cefrLevel: string | null;
  scores: Record<"overall" | "listening" | "reading" | "speaking" | "writing", number | null>;
  inconsistentScores: boolean;
}

const scoreLabels = [
  ["overall", "Điểm tổng"],
  ["listening", "Nghe"],
  ["reading", "Đọc"],
  ["writing", "Viết"],
  ["speaking", "Nói"],
] as const;

export function CertificateOcrSummary({ result }: { result?: CertificateOcrSummaryData | null }) {
  const labels = result?.documentType === "TOEIC" ? scoreLabels.slice(0, 3) : scoreLabels;

  return (
    <Card>
      <CardHeader>
        <h2 className="text-base font-semibold">Thông tin đọc từ chứng chỉ</h2>
      </CardHeader>
      <CardContent className="space-y-4">
        {result ? (
          <>
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {labels.map(([key, label]) => {
                const value = result.scores?.[key];
                return (
                  <div key={key} className={`rounded-lg border px-3 py-2.5 ${key === "overall" ? "bg-muted" : ""}`}>
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="mt-1 font-semibold tabular-nums">
                      {value == null ? <span className="text-xs font-normal text-muted-foreground">Chưa đọc được</span> : value}
                    </dd>
                  </div>
                );
              })}
            </dl>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                ["Họ tên trên chứng chỉ", result.candidateName],
                ["Ngày thi", result.testDate?.split("-").reverse().join("/")],
                ["Mã chứng chỉ", result.credentialNumber],
                ["Trình độ CEFR", result.cefrLevel],
              ].filter(([, value]) => value).map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="mt-0.5 break-words font-medium">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="text-xs text-muted-foreground">
              {result.inconsistentScores
                ? "Điểm tổng và điểm thành phần chưa khớp. Hãy đối chiếu với file gốc."
                : "Điểm do OCR đọc từ ảnh. Hãy đối chiếu với file gốc khi xét duyệt."}
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Chưa có dữ liệu điểm OCR được lưu cho chứng chỉ này.</p>
        )}
      </CardContent>
    </Card>
  );
}

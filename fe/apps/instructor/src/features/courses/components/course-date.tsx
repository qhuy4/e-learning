const formatter = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function CourseDate({
  value,
  estimated = false,
}: {
  value?: string | null;
  estimated?: boolean;
}) {
  const date = value ? new Date(value) : null;

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-muted-foreground">
      {date && !Number.isNaN(date.getTime()) ? (
        <>
          <time
            dateTime={date.toISOString()}
            className="whitespace-nowrap tabular-nums"
          >
            {formatter.format(date)}
          </time>
          {estimated && (
            <span
              className="text-xs"
              title="Dựa trên mốc hoạt động sớm nhất được lưu"
            >
              Ước tính
            </span>
          )}
        </>
      ) : (
        <span className="text-xs">Chưa ghi nhận</span>
      )}
    </div>
  );
}

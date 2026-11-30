import type { DiffToken } from "../utils";

export function DiffView({
  tokens,
  size = "lg",
}: {
  tokens: DiffToken[];
  size?: "lg" | "sm";
}) {
  const sizeClass = size === "lg" ? "text-lg sm:text-xl" : "text-sm sm:text-base";
  return (
    <div className={`flex flex-wrap gap-x-1.5 gap-y-2 font-bold leading-relaxed ${sizeClass}`}>
      {tokens.map((token, idx) => (
        <span
          key={`${token.kind}-${idx}`}
          className={
            token.kind === "correct"
              ? "rounded bg-emerald-100 px-1.5 py-0.5 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
              : token.kind === "wrong"
                ? "rounded bg-rose-100 px-1.5 py-0.5 font-black text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                : "rounded bg-amber-100 px-1.5 py-0.5 font-bold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
          }
          title={
            token.kind === "correct"
              ? "Từ đúng"
              : token.kind === "wrong"
                ? "Từ bỏ sót hoặc nghe sai"
                : "Từ thừa (viết sai thêm)"
          }
        >
          {token.text}
        </span>
      ))}
    </div>
  );
}

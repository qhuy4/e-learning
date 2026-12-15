import { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import type { Editor, JSONContent } from "@tiptap/core";
import { StarterKit } from "@tiptap/starter-kit";
import { Image } from "@tiptap/extension-image";
import { Highlight } from "@tiptap/extension-highlight";
import { Color, TextStyle } from "@tiptap/extension-text-style";
import { TableKit } from "@tiptap/extension-table";
import { Youtube } from "@tiptap/extension-youtube";
import { BlogButton as Button, BlogSelect } from "./studio-controls";
import { Input } from "../ui/input";
import { blogError, safeWebUrl, youtubeId } from "./model";
import "./blog.css";

const extensions = [
  StarterKit.configure({ link: { openOnClick: false } }),
  Image,
  TextStyle,
  Color,
  Highlight.configure({ multicolor: true }),
  TableKit.configure({ table: { resizable: true } }),
  Youtube.configure({ nocookie: true }),
];

const paragraphOptions = [
  { value: "0", label: "Đoạn văn" },
  ...[1, 2, 3, 4, 5, 6].map((level) => ({
    value: String(level),
    label: `Tiêu đề ${level}`,
  })),
];

function Tool({
  label,
  text,
  active,
  disabled,
  onClick,
}: {
  label: string;
  text: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      variant={active ? "secondary" : "ghost"}
      type="button"
      size="sm"
      aria-label={label}
      aria-pressed={active}
      title={label}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className="px-2"
    >
      {text}
    </Button>
  );
}

export function BlogEditor({
  initial,
  onChange,
  upload,
  disabled,
}: {
  initial: JSONContent;
  onChange: (value: JSONContent) => void;
  upload: (file: File) => Promise<string>;
  disabled?: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  const [uploading, setUploading] = useState(false);
  const [entry, setEntry] = useState<"link" | "youtube" | null>(null);
  const [url, setUrl] = useState("");

  async function uploadImages(view: Editor, files: File[], pos?: number) {
    if (!view.isEditable || uploading || !files.length) return;
    setUploading(true);
    setMessage("");
    try {
      const images = await Promise.all(
        files.map(async (file) => ({
          type: "image",
          attrs: {
            src: await upload(file),
            alt: file.name.replace(/\.[^.]+$/, ""),
          },
        })),
      );
      if (view.isDestroyed || !view.isEditable) return;
      const position = Math.min(
        pos ?? view.state.selection.from,
        view.state.doc.content.size,
      );
      view.chain().focus().insertContentAt(position, images).run();
    } catch (error) {
      setMessage(blogError(error));
    } finally {
      setUploading(false);
    }
  }

  const editor = useEditor({
    extensions,
    content: initial,
    editable: !disabled,
    immediatelyRender: false,
    editorProps: {
      attributes: { class: "blog-prose", "aria-label": "Nội dung bài viết" },
      handleDrop(view, event, _slice, moved) {
        const files = Array.from(event.dataTransfer?.files ?? []);
        if (moved || !files.length || !editor) return false;
        const pos = view.posAtCoords({
          left: event.clientX,
          top: event.clientY,
        })?.pos;
        void uploadImages(editor, files, pos);
        return true;
      },
      handlePaste(view, event) {
        const files = Array.from(event.clipboardData?.files ?? []);
        if (!files.length || !editor) return false;
        void uploadImages(editor, files, view.state.selection.from);
        return true;
      },
    },
    onUpdate: ({ editor: instance }) => onChange(instance.getJSON()),
  });
  const selection = useEditorState({
    editor,
    selector: ({ editor: view }) => ({
      bold: view?.isActive("bold"),
      italic: view?.isActive("italic"),
      underline: view?.isActive("underline"),
      strike: view?.isActive("strike"),
      link: view?.isActive("link"),
      table: view?.isActive("table"),
      bullet: view?.isActive("bulletList"),
      ordered: view?.isActive("orderedList"),
      quote: view?.isActive("blockquote"),
      code: view?.isActive("codeBlock"),
      heading:
        [1, 2, 3, 4, 5, 6].find((level) =>
          view?.isActive("heading", { level }),
        ) ?? 0,
    }),
  });

  useEffect(() => {
    editor?.setEditable(!disabled, false);
  }, [editor, disabled]);

  if (!editor)
    return <div className="h-72 animate-pulse rounded-xl bg-muted" />;
  const chain = () => editor.chain().focus();
  const blocked = disabled || uploading;

  function insertUrl() {
    const value = safeWebUrl(url.trim());
    if (!value || (entry === "youtube" && !youtubeId(value))) {
      setMessage(
        entry === "youtube"
          ? "Nhập URL video YouTube hợp lệ."
          : "Nhập URL bắt đầu bằng https:// hoặc http://.",
      );
      return;
    }
    if (entry === "link") {
      if (editor?.state.selection.empty && !editor.isActive("link")) {
        editor
          .chain()
          .focus()
          .insertContent({
            type: "text",
            text: value,
            marks: [{ type: "link", attrs: { href: value } }],
          })
          .run();
      } else chain().extendMarkRange("link").setLink({ href: value }).run();
    } else chain().setYoutubeVideo({ src: value }).run();
    setEntry(null);
    setUrl("");
    setMessage("");
  }

  return (
    <div className="blog-editor overflow-hidden rounded-xl border bg-card">
      <div
        className="flex flex-wrap items-center gap-1 border-b bg-muted/45 p-2"
        role="group"
        aria-label="Công cụ định dạng"
      >
        <BlogSelect
          label="Kiểu đoạn"
          value={String(selection?.heading ?? 0)}
          disabled={disabled}
          className="min-w-30 text-xs"
          options={paragraphOptions}
          onChange={(value) => {
            const level = Number(value);
            if (level)
              chain()
                .setHeading({ level: level as 1 | 2 | 3 | 4 | 5 | 6 })
                .run();
            else chain().setParagraph().run();
          }}
        />
        <Tool
          label="Đậm"
          text="B"
          active={selection?.bold}
          disabled={disabled}
          onClick={() => chain().toggleBold().run()}
        />
        <Tool
          label="Nghiêng"
          text="I"
          active={selection?.italic}
          disabled={disabled}
          onClick={() => chain().toggleItalic().run()}
        />
        <Tool
          label="Gạch chân"
          text="U"
          active={selection?.underline}
          disabled={disabled}
          onClick={() => chain().toggleUnderline().run()}
        />
        <Tool
          label="Gạch ngang"
          text="S"
          active={selection?.strike}
          disabled={disabled}
          onClick={() => chain().toggleStrike().run()}
        />
        <label className="flex items-center gap-1 px-1 text-xs">
          <span>Chữ</span>
          <input
            type="color"
            aria-label="Màu chữ"
            className="size-6 cursor-pointer"
            disabled={disabled}
            onChange={(event) => chain().setColor(event.target.value).run()}
          />
        </label>
        <label className="flex items-center gap-1 px-1 text-xs">
          <span>Tô</span>
          <input
            type="color"
            aria-label="Màu tô"
            defaultValue="#fde68a"
            className="size-6 cursor-pointer"
            disabled={disabled}
            onChange={(event) =>
              chain().setHighlight({ color: event.target.value }).run()
            }
          />
        </label>
        <Tool
          label="Bỏ màu và tô sáng"
          text="Bỏ màu"
          disabled={disabled}
          onClick={() => chain().unsetColor().unsetHighlight().run()}
        />
        <Tool
          label="Danh sách gạch đầu dòng"
          text="• Danh sách"
          active={selection?.bullet}
          disabled={disabled}
          onClick={() => chain().toggleBulletList().run()}
        />
        <Tool
          label="Danh sách đánh số"
          text="1. Danh sách"
          active={selection?.ordered}
          disabled={disabled}
          onClick={() => chain().toggleOrderedList().run()}
        />
        <Tool
          label="Trích dẫn"
          text="Trích dẫn"
          active={selection?.quote}
          disabled={disabled}
          onClick={() => chain().toggleBlockquote().run()}
        />
        <Tool
          label="Khối mã"
          text="Mã"
          active={selection?.code}
          disabled={disabled}
          onClick={() => chain().toggleCodeBlock().run()}
        />
        <Tool
          label="Thêm liên kết"
          text="Liên kết"
          active={selection?.link}
          disabled={disabled}
          onClick={() => {
            setEntry("link");
            setUrl(editor.getAttributes("link").href ?? "");
          }}
        />
        {selection?.link && (
          <Tool
            label="Bỏ liên kết"
            text="Gỡ link"
            disabled={disabled}
            onClick={() => chain().extendMarkRange("link").unsetLink().run()}
          />
        )}
        <Tool
          label="Tải ảnh lên"
          text="Ảnh"
          disabled={blocked}
          onClick={() => fileRef.current?.click()}
        />
        <Tool
          label="Thêm video YouTube"
          text="Video"
          disabled={disabled}
          onClick={() => {
            setEntry("youtube");
            setUrl("");
          }}
        />
        <Tool
          label="Tạo bảng"
          text="Bảng"
          disabled={disabled}
          onClick={() =>
            chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
          }
        />
        {selection?.table && (
          <>
            <Tool
              label="Thêm hàng"
              text="+ Hàng"
              disabled={disabled}
              onClick={() => chain().addRowAfter().run()}
            />
            <Tool
              label="Thêm cột"
              text="+ Cột"
              disabled={disabled}
              onClick={() => chain().addColumnAfter().run()}
            />
            <Tool
              label="Xóa hàng"
              text="− Hàng"
              disabled={disabled}
              onClick={() => chain().deleteRow().run()}
            />
            <Tool
              label="Xóa cột"
              text="− Cột"
              disabled={disabled}
              onClick={() => chain().deleteColumn().run()}
            />
            <Tool
              label="Gộp ô"
              text="Gộp ô"
              disabled={disabled}
              onClick={() => chain().mergeOrSplit().run()}
            />
            <Tool
              label="Xóa bảng"
              text="Xóa bảng"
              disabled={disabled}
              onClick={() => chain().deleteTable().run()}
            />
          </>
        )}
        <Tool
          label="Hoàn tác"
          text="↶"
          disabled={disabled}
          onClick={() => chain().undo().run()}
        />
        <Tool
          label="Làm lại"
          text="↷"
          disabled={disabled}
          onClick={() => chain().redo().run()}
        />
        <input
          type="file"
          hidden
          ref={fileRef}
          multiple
          accept="image/png,image/jpeg,image/webp"
          onChange={(event) => {
            void uploadImages(editor, Array.from(event.target.files ?? []));
            event.target.value = "";
          }}
        />
      </div>
      {entry && (
        <div className="flex flex-wrap gap-2 border-b p-3">
          <Input
            aria-label={entry === "youtube" ? "URL YouTube" : "URL liên kết"}
            placeholder="https://"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            className="min-w-36 flex-1"
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                insertUrl();
              }
            }}
          />
          <Button type="button" size="sm" onClick={insertUrl}>
            Chèn
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setEntry(null)}
          >
            Hủy
          </Button>
        </div>
      )}
      {(message || uploading) && (
        <p
          role="status"
          className="border-b px-4 py-2 text-sm text-muted-foreground"
        >
          {uploading ? "Đang tải ảnh…" : message}
        </p>
      )}
      <EditorContent editor={editor} />
    </div>
  );
}

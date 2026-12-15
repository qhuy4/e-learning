import { createElement, Fragment, type ReactNode } from "react";
import type { JSONContent } from "@tiptap/core";
import { safeWebUrl, youtubeId } from "./model";
import "./blog.css";

function nodeText(node: JSONContent): string {
  return node.text ?? node.content?.map(nodeText).join("") ?? "";
}

export function blogHeadings(doc: JSONContent) {
  const headings: { id: string; text: string; level: number }[] = [];
  function walk(node: JSONContent, path: string) {
    if (node.type === "heading") {
      const text = nodeText(node).trim();
      if (text)
        headings.push({
          id: "heading-" + path,
          text,
          level: Number(node.attrs?.level ?? 2),
        });
    }
    node.content?.forEach((child, index) => walk(child, path + "-" + index));
  }
  walk(doc, "0");
  return headings;
}

function markText(node: JSONContent) {
  return (
    node.marks?.reduce<ReactNode>((text, mark) => {
      const color =
        typeof mark.attrs?.color === "string" &&
        /^#[\da-f]{6}$/i.test(mark.attrs.color)
          ? mark.attrs.color
          : undefined;
      switch (mark.type) {
        case "bold":
          return <strong>{text}</strong>;
        case "italic":
          return <em>{text}</em>;
        case "strike":
          return <s>{text}</s>;
        case "underline":
          return <u>{text}</u>;
        case "code":
          return <code>{text}</code>;
        case "highlight":
          return <mark style={{ backgroundColor: color }}>{text}</mark>;
        case "textStyle":
          return <span style={{ color }}>{text}</span>;
        case "link": {
          const href = safeWebUrl(mark.attrs?.href);
          return href ? (
            <a href={href} rel="noopener noreferrer" target="_blank">
              {text}
            </a>
          ) : (
            text
          );
        }
        default:
          return text;
      }
    }, node.text) ?? node.text
  );
}

function renderNode(node: JSONContent, path: string): ReactNode {
  const children = node.content?.map((child, index) => (
    <Fragment key={index}>{renderNode(child, path + "-" + index)}</Fragment>
  ));
  const attrs = node.attrs;
  switch (node.type) {
    case "doc":
      return children;
    case "text":
      return markText(node);
    case "paragraph":
      return <p>{children?.length ? children : <br />}</p>;
    case "heading": {
      const level = Math.min(6, Math.max(1, Number(attrs?.level) || 2));
      return createElement("h" + level, { id: "heading-" + path }, children);
    }
    case "bulletList":
      return <ul>{children}</ul>;
    case "orderedList":
      return <ol start={Number(attrs?.start) || 1}>{children}</ol>;
    case "listItem":
      return <li>{children}</li>;
    case "blockquote":
      return <blockquote>{children}</blockquote>;
    case "hardBreak":
      return <br />;
    case "horizontalRule":
      return <hr />;
    case "codeBlock":
      return (
        <pre>
          <code>{nodeText(node)}</code>
        </pre>
      );
    case "image": {
      const src = safeWebUrl(attrs?.src);
      return (
        src && (
          <figure>
            <img
              src={src}
              alt={String(attrs?.alt ?? "")}
              loading="lazy"
              referrerPolicy="no-referrer"
            />
          </figure>
        )
      );
    }
    case "youtube": {
      const id = youtubeId(attrs?.src);
      return (
        id && (
          <iframe
            title="Video YouTube"
            src={"https://www.youtube-nocookie.com/embed/" + id}
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            allow="fullscreen; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        )
      );
    }
    case "table":
      return (
        <div className="blog-table-scroll">
          <table>
            <tbody>{children}</tbody>
          </table>
        </div>
      );
    case "tableRow":
      return <tr>{children}</tr>;
    case "tableCell":
      return (
        <td
          colSpan={Number(attrs?.colspan) || 1}
          rowSpan={Number(attrs?.rowspan) || 1}
        >
          {children}
        </td>
      );
    case "tableHeader":
      return (
        <th
          colSpan={Number(attrs?.colspan) || 1}
          rowSpan={Number(attrs?.rowspan) || 1}
        >
          {children}
        </th>
      );
    default:
      return null;
  }
}

export function BlogArticleContent({ content }: { content: JSONContent }) {
  return <div className="blog-prose">{renderNode(content, "0")}</div>;
}

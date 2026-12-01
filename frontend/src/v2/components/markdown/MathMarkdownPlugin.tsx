import { useLayoutEffect } from "react";
import type { Components } from "react-markdown";
import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import "katex/dist/katex.min.css";

/**
 * Lazy-loaded KaTeX renderer chunk.
 * Dynamically imported by MarkdownView ONLY when `hasMathSyntax(content)` is true,
 * adding 0 KiB to the first-load entry JS & CSS bundles.
 */
export default function MathMarkdownPlugin({
  content,
  components,
  onRendered,
}: {
  content: string;
  components: Components;
  onRendered?: () => void;
}) {
  useLayoutEffect(() => {
    onRendered?.();
  }, [content, onRendered]);

  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkMath]}
      rehypePlugins={[[rehypeKatex, { strict: "ignore", throwOnError: false }]]}
      components={components}
    >
      {content}
    </ReactMarkdown>
  );
}

"use client";

import { Fragment, useMemo } from "react";
import { cn } from "cn";
import { CodeBlock, CodeBlockActions, CodeBlockContent, CodeBlockCopyButton, CodeBlockHeader, CodeBlockLine, CodeBlockTitle } from "@/components/ui/code-block";
import { useHighlightedCode } from "@/hooks/use-highlighted-code";
import { ChatTable } from "./chat-table";
import { parseMarkdown, type Block, type Inline } from "./chat.markdown";

// Draws a Markdown reply the way Claude does: plain prose, headings, lists, quotes, tables and code
// blocks with a copy button. The text is parsed to data first (chat.markdown.ts) and drawn with React, so
// there is no HTML injection.

type Labels = { copy: string; copied: string };

export function Markdown({ source, labels }: { source: string; labels: { copy: string; copied: string } }) {
  const blocks = useMemo(() => parseMarkdown(source), [source]);
  return (
    <div className="flex flex-col gap-3 break-words [&>:first-child]:mt-0">
      <Blocks blocks={blocks} labels={labels} />
    </div>
  );
}

function Blocks({ blocks, labels }: { blocks: Block[]; labels: Labels }) {
  return (
    <>
      {blocks.map((block, n) => (
        <BlockView key={n} block={block} labels={labels} />
      ))}
    </>
  );
}

const HEADING = ["text-xl font-semibold", "text-lg font-semibold", "text-base font-semibold", "text-base font-medium", "text-sm font-medium", "text-sm font-medium"];

function BlockView({ block, labels }: { block: Block; labels: Labels }) {
  switch (block.t) {
    case "p":
      return (
        <p className="whitespace-pre-line">
          <Inlines nodes={block.c} />
        </p>
      );
    case "h": {
      const Tag = `h${Math.min(block.level + 1, 6)}` as "h2";
      return (
        <Tag className={cn("mt-2", HEADING[block.level - 1])}>
          <Inlines nodes={block.c} />
        </Tag>
      );
    }
    case "code":
      return <ChatCode lang={block.lang} code={block.v} labels={labels} />;
    case "list": {
      const Tag = block.ordered ? "ol" : "ul";
      return (
        <Tag start={block.ordered ? block.start : undefined} className={cn("flex flex-col gap-1 pl-6", block.ordered ? "list-decimal" : "list-disc")}>
          {block.items.map((item, n) => (
            <li key={n} className="pl-1 marker:text-muted-foreground">
              <Inlines nodes={item.c} />
              {item.sub && (
                <div className="mt-1">
                  <BlockView block={item.sub} labels={labels} />
                </div>
              )}
            </li>
          ))}
        </Tag>
      );
    }
    case "table":
      return (
        <ChatTable
          head={block.head.map((cell, n) => <Inlines key={n} nodes={cell} />)}
          align={block.align}
          rows={block.rows.map((row, r) => ({ key: String(r), cells: row.map((cell, n) => <Inlines key={n} nodes={cell} />) }))}
        />
      );
    case "quote":
      return (
        <blockquote className="flex flex-col gap-2 border-l-2 pl-4 text-muted-foreground">
          <Blocks blocks={block.c} labels={labels} />
        </blockquote>
      );
    case "hr":
      return <hr className="my-1 border-border" />;
  }
}

function Inlines({ nodes }: { nodes: Inline[] }) {
  return (
    <>
      {nodes.map((node, n) => (
        <Fragment key={n}>
          <InlineView node={node} />
        </Fragment>
      ))}
    </>
  );
}

function InlineView({ node }: { node: Inline }) {
  switch (node.t) {
    case "text":
      return node.v;
    case "code":
      return <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.85em]">{node.v}</code>;
    case "strong":
      return (
        <strong className="font-semibold">
          <Inlines nodes={node.c} />
        </strong>
      );
    case "em":
      return (
        <em>
          <Inlines nodes={node.c} />
        </em>
      );
    case "del":
      return (
        <del className="text-muted-foreground">
          <Inlines nodes={node.c} />
        </del>
      );
    case "link": {
      const outside = /^https?:/i.test(node.href);
      return (
        <a href={node.href} {...(outside ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="text-primary underline underline-offset-2">
          <Inlines nodes={node.c} />
        </a>
      );
    }
  }
}

// shadcn's CodeBlock with Shiki colours (lib/highlighter.tsx loads a language the first time it is used). A
// language it does not know stays plain.
function ChatCode({ lang, code, labels }: { lang: string; code: string; labels: Labels }) {
  const lines = useHighlightedCode(code, lang);
  return (
    <CodeBlock size="sm" className="my-1">
      <CodeBlockHeader>
        <CodeBlockTitle className="font-mono text-muted-foreground">{lang || "text"}</CodeBlockTitle>
        <CodeBlockActions>
          <CodeBlockCopyButton value={code} copyLabel={labels.copy} copiedLabel={labels.copied} />
        </CodeBlockActions>
      </CodeBlockHeader>
      <CodeBlockContent>
        {lines.map((line, n) => (
          <CodeBlockLine key={n}>{line}</CodeBlockLine>
        ))}
      </CodeBlockContent>
    </CodeBlock>
  );
}

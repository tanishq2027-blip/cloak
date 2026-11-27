import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';

interface ChatMessageContentProps {
  content: string;
  isUser?: boolean;
}

export const ChatMessageContent: React.FC<ChatMessageContentProps> = ({ content, isUser }) => {
  if (isUser) {
    return (
      <div className="font-sans text-[13px] text-white leading-relaxed font-normal whitespace-pre-wrap">
        {content}
      </div>
    );
  }

  // Helper to render inline formatting (bold, inline code, normal text)
  const renderInline = (text: string) => {
    const parts: React.ReactNode[] = [];
    const regex = /(`[^`]+`|\*\*[^*]+\*\*)/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parts.push(text.slice(lastIndex, match.index));
      }
      const token = match[0];
      if (token.startsWith('`') && token.endsWith('`')) {
        parts.push(
          <code
            key={match.index}
            className="font-mono text-[11px] bg-[#F3F1EC] text-[#C85A32] px-1.5 py-0.5 rounded border border-[#E5E2DC]"
          >
            {token.slice(1, -1)}
          </code>
        );
      } else if (token.startsWith('**') && token.endsWith('**')) {
        parts.push(
          <strong key={match.index} className="font-semibold text-[#1C1917]">
            {token.slice(2, -2)}
          </strong>
        );
      }
      lastIndex = regex.lastIndex;
    }

    if (lastIndex < text.length) {
      parts.push(text.slice(lastIndex));
    }

    return parts;
  };

  const lines = content.split('\n');
  const blocks: React.ReactNode[] = [];
  let currentList: string[] = [];
  let inCodeBlock = false;
  let codeBlockLang = '';
  let codeBlockLines: string[] = [];

  const flushList = (key: number) => {
    if (currentList.length > 0) {
      blocks.push(
        <ul key={`list-${key}`} className="space-y-1.5 my-2 pl-2">
          {currentList.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2 text-[#1C1917] text-[13px] leading-relaxed">
              <span className="text-[#C85A32] mt-1 text-xs shrink-0">•</span>
              <div>{renderInline(item)}</div>
            </li>
          ))}
        </ul>
      );
      currentList = [];
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (line.trim().startsWith('```')) {
      if (inCodeBlock) {
        const codeText = codeBlockLines.join('\n');
        blocks.push(
          <CodeBlockView key={`code-${i}`} code={codeText} lang={codeBlockLang} />
        );
        codeBlockLines = [];
        inCodeBlock = false;
        codeBlockLang = '';
      } else {
        flushList(i);
        inCodeBlock = true;
        codeBlockLang = line.trim().slice(3).trim();
      }
      continue;
    }

    if (inCodeBlock) {
      codeBlockLines.push(line);
      continue;
    }

    const listMatch = line.match(/^(\s*)[-*]\s+(.+)$/);
    if (listMatch) {
      currentList.push(listMatch[2]);
      continue;
    } else {
      flushList(i);
    }

    if (line.startsWith('### ')) {
      blocks.push(
        <h4 key={`h-${i}`} className="font-sans font-semibold text-[#1C1917] text-sm mt-3 mb-1">
          {renderInline(line.slice(4))}
        </h4>
      );
      continue;
    }

    if (line.includes('🔒') || line.includes('🛡️')) {
      blocks.push(
        <div
          key={`callout-${i}`}
          className="my-2.5 p-3 rounded-md bg-[#EDF5F0] border border-[#3D7A5A]/20 text-[#1C1917] text-[12.5px] leading-relaxed flex items-start gap-2"
        >
          <div>{renderInline(line)}</div>
        </div>
      );
      continue;
    }

    if (!line.trim()) {
      continue;
    }

    blocks.push(
      <p key={`p-${i}`} className="text-[#1C1917] text-[13px] leading-relaxed font-sans my-1.5">
        {renderInline(line)}
      </p>
    );
  }

  flushList(lines.length);

  return <div className="space-y-1">{blocks}</div>;
};

interface CodeBlockViewProps {
  code: string;
  lang?: string;
}

const CodeBlockView: React.FC<CodeBlockViewProps> = ({ code, lang }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="my-3 rounded-md overflow-hidden border border-[#E5E2DC] bg-[#F3F1EC]">
      <div className="px-3.5 py-1.5 bg-[#EAE7E0] border-b border-[#E5E2DC] flex items-center justify-between text-[11px] font-mono text-[#57534E]">
        <span>{lang || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-2 py-0.5 rounded hover:bg-white text-[#57534E] hover:text-[#1C1917] transition-colors"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-[#3D7A5A]" />
              <span className="text-[#3D7A5A]">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-xs font-mono leading-relaxed text-[#1C1917]">
        <code>{code}</code>
      </pre>
    </div>
  );
};

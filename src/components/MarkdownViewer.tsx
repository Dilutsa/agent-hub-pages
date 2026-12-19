import React, { useMemo } from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';

interface MarkdownViewerProps {
  content: string;
  className?: string;
}

export const MarkdownViewer: React.FC<MarkdownViewerProps> = ({ content, className = '' }) => {
  const safeHtml = useMemo(() => {
    const raw = marked.parse(content || '', { async: false, breaks: true, gfm: true }) as string;
    return DOMPurify.sanitize(raw);
  }, [content]);

  return (
    <div
      className={`hub-prose ${className}`}
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
};

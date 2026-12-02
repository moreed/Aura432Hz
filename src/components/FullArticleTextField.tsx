import React, { useEffect, useRef } from 'react';

interface FullArticleTextFieldProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
}

const MIN_TEXTAREA_HEIGHT_PX = 240;

export const FullArticleTextField: React.FC<FullArticleTextFieldProps> = ({
  id,
  value,
  onChange,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, MIN_TEXTAREA_HEIGHT_PX)}px`;
  }, [value]);

  const charCount = value.length;

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider"
        >
          Full article text (optional)
        </label>
        <span className="text-[11px] font-mono text-slate-400 tabular-nums">
          {charCount.toLocaleString()} {charCount === 1 ? 'character' : 'characters'}
        </span>
      </div>
      <textarea
        ref={textareaRef}
        id={id}
        rows={12}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Paste or write the full article text here..."
        className="w-full min-h-[15rem] text-xs text-slate-200 bg-slate-950/80 border border-slate-700/80 rounded-xl p-3 leading-relaxed placeholder:text-slate-600 focus:border-sky-400 focus:outline-none resize-y overflow-hidden"
      />
      <p className="text-[11px] text-slate-400 leading-relaxed">
        Paste or write the full article. Blank line = new paragraph. Only add text we have the right to publish.
      </p>
    </div>
  );
};

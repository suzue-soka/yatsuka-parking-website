'use client';

// A title with a (?) button: the long explanation under a title opens only when asked (owner, 2026-12-21).
// Click or tap opens the box under the title; a second click, Esc or a click outside closes it.
// Renders the heading and the box as siblings, so card rules such as `.card > h2` still apply.
import { useEffect, useId, useRef, useState } from 'react';
import { CircleHelp } from 'lucide-react';
import { useLang } from '@/components/LangProvider';

const LABEL = { ja: '説明', en: 'Help', zh: '说明' };

export default function HelpTitle({ as: H = 'h2', help, className, style, children }) {
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const id = useId();
  const btn = useRef(null);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        btn.current?.focus();
      }
    };
    const onDown = (e) => {
      if (btn.current?.contains(e.target) || box.current?.contains(e.target)) return;
      setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open]);

  const texts = (Array.isArray(help) ? help : [help]).filter(Boolean);
  return (
    <>
      <H className={className} style={style}>
        {children}
        <button
          ref={btn}
          type="button"
          className="help-btn"
          aria-expanded={open}
          aria-controls={id}
          aria-label={LABEL[lang] || LABEL.ja}
          onClick={() => setOpen((v) => !v)}
        >
          <CircleHelp size={18} aria-hidden="true" />
        </button>
      </H>
      <div ref={box} id={id} className="help-box" hidden={!open}>
        {texts.map((t, i) => (
          <p key={i}>{t}</p>
        ))}
      </div>
    </>
  );
}

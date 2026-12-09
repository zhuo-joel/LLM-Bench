// 底部运行日志

import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Terminal, Trash2 } from 'lucide-react';
import { useT } from '../i18n';
import type { LogEntry } from '../types';

export function LogPanel({
  logs,
  onClear,
}: {
  logs: LogEntry[];
  onClear: () => void;
}) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && boxRef.current) {
      boxRef.current.scrollTop = boxRef.current.scrollHeight;
    }
  }, [logs, open]);

  const last = logs[logs.length - 1];

  return (
    <div className="no-print shrink-0 border-t border-slate-200 bg-white">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 px-4 py-2 text-left text-xs text-slate-500 hover:bg-slate-50 cursor-pointer"
      >
        <Terminal className="h-3.5 w-3.5" />
        <span className="font-medium text-slate-600">{t('log.title')}</span>
        <span className="text-slate-400">（{logs.length}）</span>
        <span className="ml-2 flex-1 truncate text-slate-400">{last ? last.msg : t('log.empty')}</span>
        <span
          role="button"
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation();
            onClear();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.stopPropagation();
              onClear();
            }
          }}
          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          title={t('log.clear')}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </span>
        {open ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
      </button>
      {open && (
        <div ref={boxRef} className="h-48 overflow-y-auto bg-slate-900 px-4 py-2 font-mono text-[11px] leading-5">
          {logs.length === 0 && <div className="text-slate-500">{t('log.empty')}</div>}
          {logs.map((l) => {
            const color =
              l.level === 'error'
                ? 'text-rose-400'
                : l.level === 'warn'
                  ? 'text-amber-300'
                  : l.level === 'success'
                    ? 'text-emerald-400'
                    : 'text-slate-300';
            const t = new Date(l.at);
            const pad = (n: number) => String(n).padStart(2, '0');
            return (
              <div key={l.id} className={color}>
                <span className="text-slate-500">
                  {pad(t.getHours())}:{pad(t.getMinutes())}:{pad(t.getSeconds())}{' '}
                </span>
                {l.msg}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

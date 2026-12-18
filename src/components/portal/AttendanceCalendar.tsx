import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { AttendanceRecord } from '../../types/portal';

interface AttendanceCalendarProps {
  records: AttendanceRecord[];
}

export const AttendanceCalendar: React.FC<AttendanceCalendarProps> = ({ records }) => {
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const recordByDate = useMemo(() => {
    const map = new Map<string, 'present' | 'absent'>();
    records.forEach((r) => map.set(r.date, r.status));
    return map;
  }, [records]);

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startWeekday = new Date(year, month, 1).getDay();

  const monthLabel = currentMonth.toLocaleString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const cells: (number | null)[] = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  return (
    <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5 sm:p-6">
      <div className="flex items-center justify-between gap-4 mb-5">
        <h3 className="font-display text-lg font-bold text-[#0F172A]">{monthLabel}</h3>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => setCurrentMonth(new Date(year, month - 1, 1))}
            className="p-2 rounded-lg border border-[#D8D2C5] text-[#475569] hover:bg-[#FAF8F5] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => setCurrentMonth(new Date(year, month + 1, 1))}
            className="p-2 rounded-lg border border-[#D8D2C5] text-[#475569] hover:bg-[#FAF8F5] cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-[#64748B] mb-2">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
          <div key={d} className="py-1">
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-2">
        {cells.map((day, idx) => {
          if (day === null) return <div key={`empty-${idx}`} className="h-11" />;
          const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const status = recordByDate.get(dateStr);

          let cellStyle = 'bg-[#FAF8F5] text-[#334155] border-[#E5E1D8]';
          let marker = '';
          if (status === 'present') {
            cellStyle = 'bg-emerald-50 text-emerald-900 border-emerald-300 font-bold';
            marker = 'P';
          } else if (status === 'absent') {
            cellStyle = 'bg-rose-50 text-rose-900 border-rose-300 font-bold';
            marker = 'A';
          }

          return (
            <div
              key={dateStr}
              className={`h-11 rounded-xl border flex flex-col items-center justify-center text-xs tabular-nums ${cellStyle}`}
            >
              <span>{day}</span>
              {marker && <span className="text-[10px] leading-none mt-0.5">{marker}</span>}
            </div>
          );
        })}
      </div>

      <div className="mt-5 pt-4 border-t border-[#E5E1D8] flex flex-wrap items-center gap-5 text-xs text-[#475569]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-emerald-100 border border-emerald-400 inline-block" />
          P · Present
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-rose-100 border border-rose-400 inline-block" />
          A · Absent
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-[#FAF8F5] border border-[#D8D2C5] inline-block" />
          No Class / Unmarked
        </span>
      </div>
    </div>
  );
};

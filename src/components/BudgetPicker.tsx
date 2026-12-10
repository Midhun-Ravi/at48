import React, { useState, useEffect } from 'react';
import { Lightbulb } from 'lucide-react';

interface BudgetPickerProps {
  budgetINR: number;
  onChange: (val: number) => void;
}

const PRESETS = [
  { val: 3000, label: '₹3,000' },
  { val: 6000, label: '₹6,000' },
  { val: 10000, label: '₹10,000' },
  { val: 15000, label: '₹15,000' },
  { val: 25000, label: '₹25,000' },
] as const;

export default function BudgetPicker({ budgetINR, onChange }: BudgetPickerProps) {
  const [inputVal, setInputVal] = useState(String(budgetINR));

  useEffect(() => {
    setInputVal(String(budgetINR));
  }, [budgetINR]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/[^0-9]/g, '');
    setInputVal(raw);
    if (raw !== '') {
      const num = parseInt(raw, 10);
      if (!Number.isNaN(num) && num >= 0) {
        onChange(num);
      }
    }
  };

  const handleInputBlur = () => {
    if (!inputVal || inputVal.trim() === '') {
      onChange(0);
      setInputVal('0');
      return;
    }
    const num = parseInt(inputVal, 10);
    if (Number.isNaN(num) || num < 0) {
      onChange(0);
      setInputVal('0');
    } else {
      onChange(num);
      setInputVal(String(num));
    }
  };

  return (
    <div className="space-y-3.5 rounded-2xl border border-border bg-surface-peach p-4 sm:p-5 text-ink shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-black uppercase tracking-wider text-muted">
            Budget Cap (Per Person)
          </span>
          <div className="flex items-baseline gap-1 mt-0.5">
            <span className="text-xl font-bold text-brand-strong">₹</span>
            <span className="text-2xl sm:text-3xl font-black text-ink">
              {budgetINR.toLocaleString('en-IN')}
            </span>
            <span className="text-xs font-semibold text-muted">/ traveler</span>
          </div>
        </div>

        {/* Custom amount direct input */}
        <div className="flex items-center gap-1.5">
          <label htmlFor="budget-input" className="text-xs font-bold text-muted">
            Custom: ₹
          </label>
          <input
            id="budget-input"
            type="text"
            inputMode="numeric"
            value={inputVal}
            onChange={handleInputChange}
            onBlur={handleInputBlur}
            placeholder="0"
            aria-label="Custom per-person budget in rupees"
            className="w-28 rounded-xl border border-border-strong bg-white px-3 py-1.5 text-right text-sm font-semibold text-ink focus:border-brand-strong shadow-2xs"
          />
        </div>
      </div>

      {/* Quick Budget Presets */}
      <div className="flex flex-wrap gap-1.5 pt-1">
        {PRESETS.map(preset => (
          <button
            key={preset.val}
            type="button"
            onClick={() => onChange(preset.val)}
            className={`min-h-[44px] min-w-[44px] rounded-lg px-2.5 py-1 text-xs font-bold transition-all cursor-pointer ${
              budgetINR === preset.val
                ? 'bg-brand-strong text-white shadow-xs'
                : 'bg-white border border-border-strong text-muted hover:bg-surface-peach-strong/60'
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Advisory explanation */}
      <div className="rounded-xl bg-white border border-border p-3 text-xs text-muted leading-relaxed shadow-2xs flex items-start gap-2">
        <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
        <span>
          <strong>Soft Reality Check:</strong> Budget caps are non-blocking advisory limits.
          If estimated fuel, tolls, stays, and entry tickets exceed your target, @48 shows a clear
          budget breakdown and advisory warning instead of preventing trip planning.
        </span>
      </div>
    </div>
  );
}

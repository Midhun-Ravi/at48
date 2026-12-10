interface ProgressBarProps {
  currentStep: 1 | 2 | 3 | 4;
}

const STEPS = [
  { step: 1, label: 'Dates & Group' },
  { step: 2, label: 'Destinations' },
  { step: 3, label: 'Stops & Route' },
  { step: 4, label: 'Review & Share' },
] as const;

export default function ProgressBar({ currentStep }: ProgressBarProps) {
  return (
    <div className="w-full space-y-2 mb-6" aria-label={`Step ${currentStep} of 4`}>
      <div className="flex items-center justify-between type-label font-semibold tracking-wider uppercase text-muted">
        <span className="text-brand-strong">
          Step <span className="type-num">{currentStep}</span> of <span className="type-num">4</span>: <span className="text-ink font-semibold">{STEPS[currentStep - 1].label}</span>
        </span>
        <span className="text-muted hidden sm:inline">
          <span className="type-num">{Math.round((currentStep / 4) * 100)}%</span> Complete
        </span>
      </div>

      {/* 4-part segmented bar */}
      <div className="grid grid-cols-4 gap-2">
        {STEPS.map(s => {
          const isDone = s.step < currentStep;
          const isCurrent = s.step === currentStep;

          return (
            <div
              key={s.step}
              className={`h-2 rounded-full transition-all duration-300 ${
                isCurrent
                  ? 'bg-brand shadow-xs shadow-brand/40 ring-2 ring-brand/20'
                  : isDone
                  ? 'bg-sage-strong'
                  : 'bg-border'
              }`}
            />
          );
        })}
      </div>
    </div>
  );
}

import { BOX_INTERVALS } from '../logic/leitner';
import type { AppData, BoxNumber } from '../types/leitner';

interface SettingsPageProps {
  data: AppData;
  onUpdateData: (updater: (prev: AppData) => AppData) => void;
}

const BOXES: BoxNumber[] = [1, 2, 3, 4, 5];

export function SettingsPage({ data, onUpdateData }: SettingsPageProps) {
  const { testModeMinutes } = data.settings;
  const unitLabel = testModeMinutes ? 'دقیقه' : 'روز';

  const handleToggleTestMode = () => {
    onUpdateData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        testModeMinutes: !prev.settings.testModeMinutes,
      },
    }));
  };

  return (
    <div className="stack">
      <div className="page-header">
        <h1 className="page-title">تنظیمات</h1>
      </div>

      <section className="card stack">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 'var(--text-lg)' }}>
              حالت آزمایشی (فاصله مرور بر حسب دقیقه)
            </h2>
            <p className="muted" style={{ margin: 'var(--space-1) 0 0' }}>
              با فعال کردن این گزینه، فاصله مرور جعبه‌ها به جای روز بر حسب دقیقه محاسبه
              می‌شود تا بتوانید رفتار سیستم را سریع‌تر آزمایش کنید.
            </p>
          </div>
          <label className="row" style={{ cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={testModeMinutes}
              onChange={handleToggleTestMode}
            />
            <span>{testModeMinutes ? 'فعال' : 'غیرفعال'}</span>
          </label>
        </div>
      </section>

      <section className="card stack">
        <h2 style={{ margin: 0, fontSize: 'var(--text-lg)' }}>
          جدول زمان‌بندی جعبه‌های لایتنر
        </h2>
        <div className="row">
          {BOXES.map((box) => (
            <div key={box} className="card" style={{ flex: '1 1 130px' }}>
              <div className="muted">جعبه {box}</div>
              <strong>
                {BOX_INTERVALS[box]} {unitLabel}
              </strong>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

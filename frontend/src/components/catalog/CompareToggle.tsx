import { Check, Plus } from 'lucide-react';
import { tr } from '@/lib/i18n';

/** "Compare" / "Picked" toggle of a catalogue card or table row; the picks live in the page URL. */
export default function CompareToggle({ picked, full, onToggle }: { picked: boolean; full: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={picked}
      disabled={!picked && full}
      onClick={onToggle}
      title={!picked && full ? tr('Three bikes are already picked', 'Đã chọn đủ 3 xe') : undefined}
      className={
        'inline-flex items-center gap-1 text-xs shrink-0 whitespace-nowrap py-1 -my-1 ' +
        (picked ? 'text-accent font-semibold' : 'text-on-surface-variant hover:text-accent disabled:opacity-40 disabled:hover:text-on-surface-variant')
      }
    >
      {picked ? <Check size={13} aria-hidden="true" /> : <Plus size={13} aria-hidden="true" />}
      {picked ? tr('Picked', 'Đã chọn') : tr('Compare', 'So sánh')}
    </button>
  );
}

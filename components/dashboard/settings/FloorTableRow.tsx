'use client';

type FloorTableRowProps = {
  label: string;
  seats: number;
  isBookable: boolean;
  isQrEnabled: boolean;
  isSaved: boolean;
  /** Opens the table's QR code; null while the row isn't saved yet. */
  onViewQr: (() => void) | null;
  onChangeLabel: (next: string) => void;
  onChangeSeats: (next: number) => void;
  onChangeBookable: (next: boolean) => void;
  onChangeQrEnabled: (next: boolean) => void;
  onDelete: () => void;
  disabled: boolean;
  error?: string | null;
  testIdPrefix: string;
  draggable: boolean;
  dragging: boolean;
  dragOver: boolean;
  onDragStart: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDragEnd: () => void;
  onDrop: () => void;
  deleteConfirmMessage: string;
  nameLabel: string;
  namePlaceholder: string;
  capacityLabel: string;
  bookableLabel: string;
  qrLabel: string;
  qrViewLabel: string;
  deleteLabel: string;
};

const labelClass = 'block text-[14px] text-muted mb-1';

const inputClass =
  'w-full rounded-field border-[1.5px] border-hairline px-4 py-2.5 text-[15px] text-ink bg-paper outline-none transition-colors focus:border-ink disabled:opacity-50';


export default function FloorTableRow({
  label,
  seats,
  isBookable,
  isQrEnabled,
  isSaved,
  onViewQr,
  onChangeLabel,
  onChangeSeats,
  onChangeBookable,
  onChangeQrEnabled,
  onDelete,
  disabled,
  error,
  testIdPrefix,
  draggable,
  dragging,
  dragOver,
  onDragStart,
  onDragOver,
  onDragEnd,
  onDrop,
  deleteConfirmMessage,
  nameLabel,
  namePlaceholder,
  capacityLabel,
  bookableLabel,
  qrLabel,
  qrViewLabel,
  deleteLabel,
}: FloorTableRowProps) {
  function handleDelete() {
    if (window.confirm(deleteConfirmMessage)) onDelete();
  }

  return (
    <div
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDrop={(e) => {
        e.preventDefault();
        onDrop();
      }}
      data-testid={testIdPrefix}
      className={
        'py-3 border-b border-hairline last:border-b-0 rounded-row px-1 transition-colors' +
        (dragging ? ' opacity-40' : '') +
        (dragOver ? ' ring-2 ring-tf-orange' : '')
      }
    >
      <div className="flex items-end gap-3 flex-wrap">
        <div className="w-[140px]">
          <label className={`${labelClass} font-semibold`}>
            {nameLabel}
          </label>
          <input
            type="text"
            value={label}
            placeholder={namePlaceholder}
            onChange={(e) => onChangeLabel(e.target.value)}
            disabled={disabled}
            data-testid={`${testIdPrefix}-label`}
            className={`${inputClass} font-normal`}
          />
        </div>
        <div className="w-[90px]">
          <label className={`${labelClass} font-semibold`}>
            {capacityLabel}
          </label>
          <input
            type="number"
            min={1}
            max={30}
            value={seats}
            onChange={(e) => onChangeSeats(Number(e.target.value))}
            disabled={disabled}
            data-testid={`${testIdPrefix}-seats`}
            className={`${inputClass} font-normal`}
          />
        </div>

        <label className="flex items-center gap-1.5 tafel-tap pb-2">
          <input
            type="checkbox"
            checked={isBookable}
            onChange={(e) => onChangeBookable(e.target.checked)}
            disabled={disabled}
            data-testid={`${testIdPrefix}-bookable`}
            className="w-4 h-4 accent-tf-orange"
          />
          <span className="text-[13px] text-muted font-normal">
            {bookableLabel}
          </span>
        </label>

        <div className="pb-2">
          <label className="flex items-center gap-1.5 tafel-tap">
            <input
              type="checkbox"
              checked={isQrEnabled}
              onChange={(e) => onChangeQrEnabled(e.target.checked)}
              // A new table is always saved with QR ordering off (see the floor
              // route), so the box only works once the table exists.
              disabled={disabled || !isSaved}
              data-testid={`${testIdPrefix}-qr-enabled`}
              className="w-4 h-4 accent-tf-orange"
            />
            <span className="text-[13px] text-muted font-normal">
              {qrLabel}
            </span>
          </label>
          {onViewQr && (
            <button
              type="button"
              onClick={onViewQr}
              data-testid={`${testIdPrefix}-qr-view`}
              className="tafel-tap mt-0.5 text-[12px] font-semibold text-ink underline decoration-ink/30 underline-offset-2 hover:decoration-ink"
            >
              {qrViewLabel}
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={handleDelete}
          disabled={disabled}
          data-testid={`${testIdPrefix}-delete`}
          className="tafel-tap ml-auto mb-2 px-3 py-1.5 rounded-full text-[13px] bg-transparent text-danger ring-[1.5px] ring-inset ring-danger hover:bg-danger-bg disabled:opacity-50 font-semibold"
        >
          {deleteLabel}
        </button>
      </div>
      {error && (
        <p className="mt-1 text-[12px] text-danger" data-testid={`${testIdPrefix}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

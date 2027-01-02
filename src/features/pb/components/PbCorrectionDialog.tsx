import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { SelectInput, TextInput } from '@/components/ui/form-controls';
import { correctRow, type LocalRow } from '../lib/pb-checks';

export function PbCorrectionDialog({ row, onSave, onClose }: {
  row: LocalRow;
  onSave: (row: LocalRow) => void;
  onClose: () => void;
}) {
  return (
    <Dialog open onClose={onClose} title="Correct transaction" description="Your changes stay in the review until you save to an account.">
      <form className="grid gap-4 text-sm" onSubmit={event => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        onSave(correctRow({ ...row, chequeNo: String(data.get('reference')).trim() },
          String(data.get('date')), String(data.get('description')).trim(),
          data.get('direction') === 'CR' ? 'CR' : 'DR', Number(data.get('amount')),
          data.get('balance') === '' ? null : Number(data.get('balance'))));
      }}>
        <label>Date<TextInput type="date" name="date" required defaultValue={row.date} /></label>
        <label>Description<TextInput name="description" required maxLength={240} pattern=".*\S.*" defaultValue={row.particulars} /></label>
        <label>Cheque / reference<TextInput name="reference" maxLength={40} defaultValue={row.chequeNo} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label>Direction
            <SelectInput name="direction" defaultValue={row.drCr} className="h-9 w-full rounded-md border border-border bg-surface px-2">
              <option value="DR">Money out</option><option value="CR">Money in</option>
            </SelectInput>
          </label>
          <label>Amount<TextInput name="amount" type="number" required min="0.01" step="0.01" defaultValue={row.amount} /></label>
        </div>
        <label>Balance after transaction
          <TextInput name="balance" type="number" step="0.01" defaultValue={row.missingBalance ? '' : row.balance} />
        </label>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit">Apply correction</Button>
        </div>
      </form>
    </Dialog>
  );
}

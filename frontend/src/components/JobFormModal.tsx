import { type SubmitEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { api, type Job, type JobStatus } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export interface JobFormValues {
  title: string;
  department: string;
  description: string;
  requirements: string;
  status: JobStatus;
}

interface JobFormModalProps {
  open: boolean;
  mode: 'create' | 'edit' | 'view';
  job?: Job | null;
  token?: string;
  onClose: () => void;
  onSaved: () => void;
}

const emptyForm: JobFormValues = {
  title: '',
  department: '',
  description: '',
  requirements: '',
  status: 'active',
};

export function JobFormModal({
  open,
  mode,
  job,
  token,
  onClose,
  onSaved,
}: JobFormModalProps) {
  const [form, setForm] = useState<JobFormValues>(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isReadOnly = mode === 'view';

  useEffect(() => {
    if (!open) return;

    if (job && (mode === 'edit' || mode === 'view')) {
      setForm({
        title: job.title,
        department: job.department,
        description: job.description,
        requirements: job.requirements,
        status: job.status,
      });
    } else {
      setForm(emptyForm);
    }
    setError(null);
  }, [open, job, mode]);

  if (!open) return null;

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (isReadOnly) return;

    setSubmitting(true);
    setError(null);

    try {
      if (mode === 'create') {
        await api.createJob(form, token);
      } else if (job) {
        await api.updateJob(job._id, form, token);
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save job');
    } finally {
      setSubmitting(false);
    }
  }

  const title =
    mode === 'create' ? 'Create Job' : mode === 'edit' ? 'Edit Job' : 'View Job';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-border bg-card shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 className="text-xl font-semibold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="title">Job Title</Label>
              <Input
                id="title"
                value={form.title}
                onChange={(e) => setForm((current) => ({ ...current, title: e.target.value }))}
                required
                readOnly={isReadOnly}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="department">Department</Label>
              <Input
                id="department"
                value={form.department}
                onChange={(e) => setForm((current) => ({ ...current, department: e.target.value }))}
                required
                readOnly={isReadOnly}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="status">Status</Label>
            <select
              id="status"
              value={form.status}
              onChange={(e) =>
                setForm((current) => ({
                  ...current,
                  status: e.target.value as JobStatus,
                }))
              }
              disabled={isReadOnly}
              className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={form.description}
              onChange={(e) => setForm((current) => ({ ...current, description: e.target.value }))}
              rows={4}
              required
              readOnly={isReadOnly}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="requirements">Requirements</Label>
            <Textarea
              id="requirements"
              value={form.requirements}
              onChange={(e) => setForm((current) => ({ ...current, requirements: e.target.value }))}
              rows={4}
              required
              readOnly={isReadOnly}
            />
          </div>

          {error && (
            <div className="rounded-md border border-destructive/50 bg-red-50 p-3 text-sm text-destructive">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              {isReadOnly ? 'Close' : 'Cancel'}
            </Button>
            {!isReadOnly && (
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Saving...' : mode === 'create' ? 'Create Job' : 'Save Changes'}
              </Button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

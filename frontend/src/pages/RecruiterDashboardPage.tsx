import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, CheckCircle, Eye, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { api, type DashboardMetrics, type Job, type JobWithMetrics } from '@/lib/api';
import { JobFormModal } from '@/components/JobFormModal';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

type ModalMode = 'create' | 'edit' | 'view' | null;

function MetricCard({
  title,
  value,
  description,
  icon: Icon,
}: {
  title: string;
  value: number;
  description: string;
  icon: typeof Users;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        <p className="text-xs text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  );
}

export function RecruiterDashboardPage() {
  const { token } = useAuth();
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [jobs, setJobs] = useState<JobWithMetrics[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const [dashboardMetrics, recruiterJobs] = await Promise.all([
        api.getDashboardMetrics(token ?? undefined),
        api.getRecruiterJobs(token ?? undefined),
      ]);
      setMetrics(dashboardMetrics);
      setJobs(recruiterJobs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  function openCreateModal(): void {
    setSelectedJob(null);
    setModalMode('create');
  }

  function openEditModal(job: JobWithMetrics): void {
    setSelectedJob(job);
    setModalMode('edit');
  }

  function openViewModal(job: JobWithMetrics): void {
    setSelectedJob(job);
    setModalMode('view');
  }

  function closeModal(): void {
    setModalMode(null);
    setSelectedJob(null);
  }

  async function handleDelete(job: JobWithMetrics): Promise<void> {
    const confirmed = window.confirm(
      `Delete "${job.title}"? This cannot be undone.`,
    );
    if (!confirmed) return;

    setDeletingId(job._id);
    try {
      await api.deleteJob(job._id, token ?? undefined);
      await loadDashboard();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Failed to delete job');
    } finally {
      setDeletingId(null);
    }
  }

  if (loading) {
    return <p className="text-muted-foreground">Loading dashboard...</p>;
  }

  if (error) {
    return (
      <div className="rounded-md border border-destructive/50 bg-red-50 p-4 text-destructive">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Recruiter Dashboard</h1>
          <p className="mt-2 text-muted-foreground">
            Manage jobs and review applicant pipeline metrics.
          </p>
        </div>
        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          Create Job
        </Button>
      </div>

      {metrics && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            title="Total Jobs"
            value={metrics.totalJobs}
            description="All positions in the system"
            icon={Briefcase}
          />
          <MetricCard
            title="Active Jobs"
            value={metrics.activeJobs}
            description="Currently accepting applications"
            icon={Briefcase}
          />
          <MetricCard
            title="Total Applicants"
            value={metrics.totalApplicants}
            description="Across all positions"
            icon={Users}
          />
          <MetricCard
            title="Matched"
            value={metrics.matchedApplicants}
            description="AI-qualified candidates"
            icon={CheckCircle}
          />
        </div>
      )}

      <div className="space-y-4">
        <h2 className="text-xl font-semibold">Jobs</h2>
        {jobs.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-muted-foreground">
              No jobs yet. Create your first position to get started.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {jobs.map((job) => (
              <Card key={job._id}>
                <CardHeader className="flex flex-row items-start justify-between gap-4">
                  <div>
                    <CardTitle className="text-lg">{job.title}</CardTitle>
                    <CardDescription>{job.department}</CardDescription>
                  </div>
                  <Badge variant={job.status === 'active' ? 'success' : 'secondary'}>
                    {job.status}
                  </Badge>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap gap-6 text-sm">
                    <span>
                      <strong>{job.metrics.totalApplicants}</strong> applicants
                    </span>
                    <span className="text-emerald-600">
                      <strong>{job.metrics.matched}</strong> matched
                    </span>
                    <span className="text-amber-600">
                      <strong>{job.metrics.reviewing}</strong> reviewing
                    </span>
                    <span className="text-red-600">
                      <strong>{job.metrics.rejected}</strong> rejected
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" onClick={() => openViewModal(job)}>
                      <Eye className="h-4 w-4" />
                      View
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => openEditModal(job)}>
                      <Pencil className="h-4 w-4" />
                      Edit
                    </Button>
                    <Button variant="outline" size="sm" asChild>
                      <Link to={`/recruiter/jobs/${job._id}`}>View Applicants</Link>
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      disabled={deletingId === job._id}
                      onClick={() => void handleDelete(job)}
                    >
                      <Trash2 className="h-4 w-4" />
                      {deletingId === job._id ? 'Deleting...' : 'Delete'}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <JobFormModal
        open={modalMode !== null}
        mode={modalMode === null ? 'create' : modalMode}
        job={selectedJob}
        token={token ?? undefined}
        onClose={closeModal}
        onSaved={() => void loadDashboard()}
      />
    </div>
  );
}

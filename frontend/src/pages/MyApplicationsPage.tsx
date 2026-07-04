import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { api, type CandidateApplication } from '@/lib/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function MyApplicationsPage() {
  const { token } = useAuth();
  const [applications, setApplications] = useState<CandidateApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getMyApplications(token ?? undefined)
      .then(setApplications)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) {
    return <p className="text-muted-foreground">Loading your applications...</p>;
  }

  if (error) {
    return (
      <div className="rounded-md border border-destructive/50 bg-red-50 p-4 text-destructive">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">My Applications</h1>
          <p className="mt-2 text-muted-foreground">
            Track the status and AI evaluation results for every role you have applied to.
          </p>
        </div>
        <Button asChild>
          <Link to="/">Browse jobs</Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Application history</CardTitle>
          <CardDescription>
            {applications.length === 0
              ? 'You have not submitted any applications yet.'
              : `${applications.length} application${applications.length === 1 ? '' : 's'} found`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {applications.length === 0 ? (
            <div className="py-8 text-center">
              <p className="mb-4 text-muted-foreground">Start by exploring open positions.</p>
              <Button asChild>
                <Link to="/">View job board</Link>
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left">
                    <th className="pb-3 pr-4 font-medium">Job</th>
                    <th className="pb-3 pr-4 font-medium">Department</th>
                    <th className="pb-3 pr-4 font-medium">Applied</th>
                    <th className="pb-3 pr-4 font-medium">Status</th>
                    <th className="pb-3 pr-4 font-medium">AI Score</th>
                    <th className="pb-3 pr-4 font-medium">AI Feedback</th>
                    <th className="pb-3 font-medium">Resume</th>
                  </tr>
                </thead>
                <tbody>
                  {applications.map((application) => (
                    <tr key={application._id} className="border-b border-border align-top last:border-0">
                      <td className="py-4 pr-4 font-medium">
                        <Link
                          to={`/jobs/${application.job._id}`}
                          className="text-primary hover:underline"
                        >
                          {application.job.title}
                        </Link>
                      </td>
                      <td className="py-4 pr-4 text-muted-foreground">{application.job.department}</td>
                      <td className="py-4 pr-4 text-muted-foreground">
                        {formatDate(application.createdAt)}
                      </td>
                      <td className="py-4 pr-4">
                        <StatusBadge status={application.status} />
                      </td>
                      <td className="py-4 pr-4">
                        {application.aiScore !== undefined ? (
                          <span
                            className={
                              application.aiScore >= 70
                                ? 'font-semibold text-emerald-600'
                                : application.aiScore >= 40
                                  ? 'font-semibold text-amber-600'
                                  : 'font-semibold text-red-600'
                            }
                          >
                            {application.aiScore}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">Pending</span>
                        )}
                      </td>
                      <td className="max-w-xs py-4 pr-4 text-muted-foreground">
                        {application.aiReason ?? 'Evaluation in progress...'}
                      </td>
                      <td className="py-4">
                        <a
                          href={application.resumeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-primary hover:underline"
                        >
                          <FileText className="h-4 w-4" />
                          View
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

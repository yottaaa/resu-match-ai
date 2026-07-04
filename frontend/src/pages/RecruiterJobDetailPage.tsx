import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { api, type Applicant, type RecruiterJobDetail } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/badge';

export function RecruiterJobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { token } = useAuth();
  const [data, setData] = useState<RecruiterJobDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    api
      .getRecruiterJobDetail(id, token ?? undefined)
      .then(setData)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id, token]);

  if (loading) {
    return <p className="text-muted-foreground">Loading applicants...</p>;
  }

  if (error || !data) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" asChild>
          <Link to="/recruiter">
            <ArrowLeft className="h-4 w-4" />
            Back to dashboard
          </Link>
        </Button>
        <div className="rounded-md border border-destructive/50 bg-red-50 p-4 text-destructive">
          {error ?? 'Job not found'}
        </div>
      </div>
    );
  }

  const { job, metrics, applicants } = data;

  return (
    <div className="space-y-6">
      <Button variant="ghost" asChild>
        <Link to="/recruiter">
          <ArrowLeft className="h-4 w-4" />
          Back to dashboard
        </Link>
      </Button>

      <div>
        <h1 className="text-3xl font-bold tracking-tight">{job.title}</h1>
        <p className="mt-1 text-muted-foreground">{job.department}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total</CardDescription>
            <CardTitle className="text-2xl">{metrics.totalApplicants}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-emerald-600">Matched</CardDescription>
            <CardTitle className="text-2xl text-emerald-600">{metrics.matched}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-amber-600">Reviewing</CardDescription>
            <CardTitle className="text-2xl text-amber-600">{metrics.reviewing}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-red-600">Rejected</CardDescription>
            <CardTitle className="text-2xl text-red-600">{metrics.rejected}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Applicants</CardTitle>
          <CardDescription>Sorted by AI score (highest first)</CardDescription>
        </CardHeader>
        <CardContent>
          {applicants.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">No applicants yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left">
                    <th className="pb-3 pr-4 font-medium">Name</th>
                    <th className="pb-3 pr-4 font-medium">Email</th>
                    <th className="pb-3 pr-4 font-medium">AI Score</th>
                    <th className="pb-3 pr-4 font-medium">Status</th>
                    <th className="pb-3 pr-4 font-medium">AI Feedback</th>
                    <th className="pb-3 font-medium">Resume</th>
                  </tr>
                </thead>
                <tbody>
                  {applicants.map((applicant: Applicant) => (
                    <tr key={applicant._id} className="border-b border-border last:border-0">
                      <td className="py-3 pr-4 font-medium">
                        {applicant.firstName} {applicant.lastName}
                      </td>
                      <td className="py-3 pr-4 text-muted-foreground">{applicant.email}</td>
                      <td className="py-3 pr-4">
                        {applicant.aiScore !== undefined ? (
                          <span
                            className={
                              applicant.aiScore >= 70
                                ? 'font-semibold text-emerald-600'
                                : applicant.aiScore >= 40
                                  ? 'font-semibold text-amber-600'
                                  : 'font-semibold text-red-600'
                            }
                          >
                            {applicant.aiScore}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        <StatusBadge status={applicant.status} />
                      </td>
                      <td className="max-w-xs py-3 pr-4 text-muted-foreground">
                        {applicant.aiReason ?? '—'}
                      </td>
                      <td className="py-3">
                        <a
                          href={applicant.resumeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-primary hover:underline"
                        >
                          View
                          <ExternalLink className="h-3 w-3" />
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

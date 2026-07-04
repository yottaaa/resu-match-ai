import { type SubmitEvent, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, FileText, Upload } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { api, type Job } from '@/lib/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, token, loading: authLoading } = useAuth();
  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [resume, setResume] = useState<File | null>(null);

  useEffect(() => {
    if (!id) return;
    api
      .getJob(id)
      .then(setJob)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (user?.role === 'candidate') {
      setFirstName(user.firstName);
      setLastName(user.lastName);
      setEmail(user.email);
    }
  }, [user]);

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    if (!id || !resume) {
      setFormError('Please upload a PDF resume.');
      return;
    }

    setSubmitting(true);
    setFormError(null);

    try {
      await api.apply({ firstName, lastName, email, jobId: id, resume }, token ?? undefined);
      setSuccess(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <p className="text-muted-foreground">Loading job details...</p>;
  }

  if (error || !job) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" asChild>
          <Link to="/">
            <ArrowLeft className="h-4 w-4" />
            Back to jobs
          </Link>
        </Button>
        <div className="rounded-md border border-destructive/50 bg-red-50 p-4 text-destructive">
          {error ?? 'Job not found'}
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="mx-auto max-w-lg space-y-6 text-center">
        <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-600" />
        <h1 className="text-2xl font-bold">Application Submitted!</h1>
        <p className="text-muted-foreground">
          Your application for <strong>{job.title}</strong> has been received.
          AI evaluation is running in the background — check <strong>My Applications</strong> for
          your score and decision once it is ready.
        </p>
        <Button asChild>
          <Link to="/my-applications">View my applications</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link to="/">Browse more jobs</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Button variant="ghost" asChild>
        <Link to="/">
          <ArrowLeft className="h-4 w-4" />
          Back to jobs
        </Link>
      </Button>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{job.title}</CardTitle>
            <CardDescription>{job.department}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <h3 className="mb-2 font-semibold">Description</h3>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{job.description}</p>
            </div>
            <div>
              <h3 className="mb-2 font-semibold">Requirements</h3>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{job.requirements}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Apply Now</CardTitle>
            <CardDescription>Upload your resume (PDF only) to apply for this role.</CardDescription>
          </CardHeader>
          <CardContent>
            {authLoading ? (
              <p className="text-muted-foreground">Checking authentication...</p>
            ) : !user || user.role !== 'candidate' ? (
              <div className="space-y-4 text-center">
                <p className="text-sm text-muted-foreground">
                  Sign in as a candidate to submit your application.
                </p>
                <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
                  <Button asChild>
                    <Link to="/login?role=candidate" state={{ from: `/jobs/${id}` }}>
                      Sign In
                    </Link>
                  </Button>
                  <Button variant="outline" asChild>
                    <Link to="/register?role=candidate">Sign Up</Link>
                  </Button>
                </div>
              </div>
            ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="firstName">First Name</Label>
                  <Input
                    id="firstName"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lastName">Last Name</Label>
                  <Input
                    id="lastName"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="resume">Resume (PDF)</Label>
                <div className="relative">
                  <Input
                    id="resume"
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(e) => setResume(e.target.files?.[0] ?? null)}
                    required
                    className="cursor-pointer"
                  />
                </div>
                {resume && (
                  <p className="flex items-center gap-1 text-xs text-muted-foreground">
                    <FileText className="h-3 w-3" />
                    {resume.name}
                  </p>
                )}
              </div>

              {formError && (
                <div className="rounded-md border border-destructive/50 bg-red-50 p-3 text-sm text-destructive">
                  {formError}
                </div>
              )}

              <Button type="submit" className="w-full" disabled={submitting}>
                <Upload className="h-4 w-4" />
                {submitting ? 'Submitting...' : 'Submit Application'}
              </Button>
            </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

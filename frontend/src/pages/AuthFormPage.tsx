import { type SubmitEvent, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import type { UserRole } from '@/lib/api';

interface AuthFormPageProps {
  mode: 'login' | 'register';
}

type AuthTab = 'candidate' | 'recruiter';

const tabs: { id: AuthTab; label: string; role: UserRole }[] = [
  { id: 'candidate', label: 'Applicant', role: 'candidate' },
  { id: 'recruiter', label: 'Recruiter', role: 'recruiter' },
];

function resolveInitialTab(searchParams: URLSearchParams, stateRole?: UserRole): AuthTab {
  const queryRole = searchParams.get('role');
  if (queryRole === 'recruiter') return 'recruiter';
  if (queryRole === 'candidate') return 'candidate';
  if (stateRole === 'recruiter') return 'recruiter';
  return 'candidate';
}

export function AuthFormPage({ mode }: AuthFormPageProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { login, register } = useAuth();

  const stateRole = (location.state as { role?: UserRole } | null)?.role;
  const [activeTab, setActiveTab] = useState<AuthTab>(() =>
    resolveInitialTab(searchParams, stateRole),
  );

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const role = activeTab === 'recruiter' ? 'recruiter' : 'candidate';
  const from = (location.state as { from?: string } | null)?.from;
  const redirectPath = from ?? (role === 'recruiter' ? '/recruiter' : '/');

  useEffect(() => {
    setActiveTab(resolveInitialTab(searchParams, stateRole));
  }, [searchParams, stateRole]);

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      if (mode === 'login') {
        const result = await login(email, password);
        if (result.user.role !== role) {
          setError(
            role === 'recruiter'
              ? 'This account is not a recruiter. Switch to the Applicant tab to sign in.'
              : 'This account is not an applicant. Switch to the Recruiter tab to sign in.',
          );
          return;
        }
      } else {
        await register({ firstName, lastName, email, password, role });
      }
      navigate(redirectPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <Card>
        <CardHeader>
          <CardTitle>{mode === 'login' ? 'Sign In' : 'Sign Up'}</CardTitle>
          <CardDescription>
            {mode === 'login'
              ? 'Welcome back. Choose your account type below.'
              : 'Create an account to get started.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-6 grid grid-cols-2 rounded-lg bg-muted p-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'rounded-md px-3 py-2 text-sm font-medium transition-colors',
                  activeTab === tab.id
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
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
            )}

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
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                required
              />
            </div>

            {error && (
              <div className="rounded-md border border-destructive/50 bg-red-50 p-3 text-sm text-destructive">
                {error}
              </div>
            )}

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                  ? `Sign in as ${activeTab === 'recruiter' ? 'Recruiter' : 'Applicant'}`
                  : `Create ${activeTab === 'recruiter' ? 'Recruiter' : 'Applicant'} account`}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {mode === 'login' ? (
              <>
                Don&apos;t have an account?{' '}
                <Link
                  to={`/register?role=${role}`}
                  className="font-medium text-primary hover:underline"
                >
                  Sign up
                </Link>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <Link
                  to={`/login?role=${role}`}
                  className="font-medium text-primary hover:underline"
                >
                  Sign in
                </Link>
              </>
            )}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

const API_BASE = import.meta.env.VITE_API_URL ?? '';
const TOKEN_KEY = 'resu_match_token';

export type JobStatus = 'active' | 'inactive';
export type ApplicantStatus = 'applied' | 'reviewing' | 'matched' | 'rejected';
export type UserRole = 'candidate' | 'recruiter';

export interface PublicUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
}

export interface AuthResponse {
  token: string;
  user: PublicUser;
}

export interface Job {
  _id: string;
  title: string;
  department: string;
  description: string;
  requirements: string;
  status: JobStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Applicant {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  resumeUrl: string;
  jobId: string;
  status: ApplicantStatus;
  aiScore?: number;
  aiReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CandidateApplication {
  _id: string;
  status: ApplicantStatus;
  aiScore?: number;
  aiReason?: string;
  resumeUrl: string;
  createdAt: string;
  updatedAt: string;
  job: {
    _id: string;
    title: string;
    department: string;
    status: JobStatus;
  };
}

export interface JobMetrics {
  totalApplicants: number;
  matched: number;
  reviewing: number;
  rejected: number;
  applied: number;
}

export interface JobWithMetrics extends Job {
  metrics: JobMetrics;
}

export interface DashboardMetrics {
  totalJobs: number;
  activeJobs: number;
  totalApplicants: number;
  matchedApplicants: number;
}

export interface RecruiterJobDetail {
  job: Job;
  metrics: JobMetrics;
  applicants: Applicant[];
}

export interface JobFormData {
  title: string;
  department: string;
  description: string;
  requirements: string;
  status: JobStatus;
}

export interface ApplyFormData {
  firstName: string;
  lastName: string;
  email: string;
  jobId: string;
  resume: File;
}

export interface ChatMessageRequest {
  message: string;
  sessionId: string;
}

export interface ChatMessageResponse {
  text: string;
  sessionId: string;
}

function getAuthHeaders(token?: string | null): HeadersInit {
  const authToken = token ?? localStorage.getItem(TOKEN_KEY);
  return authToken ? { Authorization: `Bearer ${authToken}` } : {};
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const error = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(error?.error ?? `Request failed: ${response.status}`);
  }
  return response.json() as Promise<T>;
}

function authFetch(url: string, options: RequestInit = {}, token?: string | null): Promise<Response> {
  const headers = new Headers(options.headers);
  const authHeaders = getAuthHeaders(token);
  Object.entries(authHeaders).forEach(([key, value]) => headers.set(key, value));

  return fetch(url, { ...options, headers });
}

export const api = {
  register(data: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    role: UserRole;
  }): Promise<AuthResponse> {
    return fetch(`${API_BASE}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }).then(handleResponse<AuthResponse>);
  },

  login(email: string, password: string): Promise<AuthResponse> {
    return fetch(`${API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    }).then(handleResponse<AuthResponse>);
  },

  getMe(token?: string): Promise<{ user: PublicUser }> {
    return authFetch(`${API_BASE}/api/auth/me`, {}, token).then(handleResponse<{ user: PublicUser }>);
  },

  getActiveJobs(): Promise<Job[]> {
    return fetch(`${API_BASE}/api/jobs`).then(handleResponse<Job[]>);
  },

  getJob(id: string): Promise<Job> {
    return fetch(`${API_BASE}/api/jobs/${id}`).then(handleResponse<Job>);
  },

  getRecruiterJobs(token?: string): Promise<JobWithMetrics[]> {
    return authFetch(`${API_BASE}/api/jobs/recruiter`, {}, token).then(handleResponse<JobWithMetrics[]>);
  },

  getRecruiterJobDetail(id: string, token?: string): Promise<RecruiterJobDetail> {
    return authFetch(`${API_BASE}/api/jobs/recruiter/${id}`, {}, token).then(handleResponse<RecruiterJobDetail>);
  },

  createJob(data: JobFormData, token?: string): Promise<Job> {
    return authFetch(
      `${API_BASE}/api/jobs/recruiter`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      },
      token,
    ).then(handleResponse<Job>);
  },

  updateJob(id: string, data: JobFormData, token?: string): Promise<Job> {
    return authFetch(
      `${API_BASE}/api/jobs/recruiter/${id}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      },
      token,
    ).then(handleResponse<Job>);
  },

  deleteJob(id: string, token?: string): Promise<{ message: string }> {
    return authFetch(
      `${API_BASE}/api/jobs/recruiter/${id}`,
      { method: 'DELETE' },
      token,
    ).then(handleResponse<{ message: string }>);
  },

  getDashboardMetrics(token?: string): Promise<DashboardMetrics> {
    return authFetch(`${API_BASE}/api/applicants/dashboard/metrics`, {}, token).then(
      handleResponse<DashboardMetrics>,
    );
  },

  getMyApplications(token?: string): Promise<CandidateApplication[]> {
    return authFetch(`${API_BASE}/api/applicants/my-applications`, {}, token).then(
      handleResponse<CandidateApplication[]>,
    );
  },

  apply(data: ApplyFormData, token?: string): Promise<{ message: string }> {
    const formData = new FormData();
    formData.append('firstName', data.firstName);
    formData.append('lastName', data.lastName);
    formData.append('email', data.email);
    formData.append('jobId', data.jobId);
    formData.append('resume', data.resume);

    return authFetch(
      `${API_BASE}/api/applicants/apply`,
      { method: 'POST', body: formData },
      token,
    ).then(handleResponse<{ message: string }>);
  },

  sendChatMessage(message: string, sessionId: string): Promise<ChatMessageResponse> {
    const body: ChatMessageRequest = { message, sessionId };

    return fetch(`${API_BASE}/api/chat/message`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).then(handleResponse<ChatMessageResponse>);
  },
};

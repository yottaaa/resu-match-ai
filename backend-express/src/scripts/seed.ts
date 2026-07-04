import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../shared/database/connection';
import { Job } from '../modules/jobs/jobs.model';
import { User } from '../modules/auth/users.model';

const seedJobs = [
  {
    title: 'Senior Full-Stack Developer',
    department: 'Engineering',
    description:
      'We are looking for an experienced full-stack developer to build scalable web applications using React, Node.js, and MongoDB.',
    requirements:
      '5+ years experience, TypeScript, React, Node.js, MongoDB, REST APIs, CI/CD',
    status: 'active' as const,
  },
  {
    title: 'Product Designer',
    department: 'Design',
    description:
      'Join our design team to create intuitive user experiences for our ATS platform and related products.',
    requirements:
      '3+ years UX/UI design, Figma, design systems, user research, prototyping',
    status: 'active' as const,
  },
  {
    title: 'DevOps Engineer',
    department: 'Infrastructure',
    description:
      'Help us build and maintain cloud infrastructure, CI/CD pipelines, and monitoring for our automation platform.',
    requirements:
      'AWS/GCP, Docker, Kubernetes, Terraform, n8n, monitoring tools',
    status: 'active' as const,
  },
  {
    title: 'Data Analyst',
    department: 'Analytics',
    description:
      'Analyze hiring funnel metrics and candidate data to drive recruiting decisions.',
    requirements: 'SQL, Python, data visualization, statistics, MongoDB aggregation',
    status: 'inactive' as const,
  },
];

const seedUsers = [
  {
    firstName: 'Jane',
    lastName: 'Candidate',
    email: 'candidate@example.com',
    password: 'please-change-this-password',
    role: 'candidate' as const,
  },
  {
    firstName: 'John',
    lastName: 'Recruiter',
    email: 'recruiter@example.com',
    password: 'pleasechangethispassword',
    role: 'recruiter' as const,
  },
];

async function seed(): Promise<void> {
  await connectDatabase();

  const jobCount = await Job.countDocuments();
  if (jobCount === 0) {
    await Job.insertMany(seedJobs);
    console.log(`Seeded ${seedJobs.length} jobs.`);
  } else {
    console.log(`Database already has ${jobCount} jobs. Skipping job seed.`);
  }

  const userCount = await User.countDocuments();
  if (userCount === 0) {
    const hashedUsers = await Promise.all(
      seedUsers.map(async (user) => ({
        ...user,
        password: await bcrypt.hash(user.password, 10),
      })),
    );
    await User.insertMany(hashedUsers);
    console.log(`Seeded ${seedUsers.length} users.`);
    console.log('  Candidate: candidate@example.com / password123');
    console.log('  Recruiter: recruiter@example.com / password123');
  } else {
    console.log(`Database already has ${userCount} users. Skipping user seed.`);
  }

  await disconnectDatabase();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Shield, Lock, Mail, User as UserIcon, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/services/api';

const AuthShell: React.FC<{ title: string; subtitle: string; children: React.ReactNode }> = ({
  title,
  subtitle,
  children,
}) => (
  <div className="min-h-screen bg-[#080B16] flex items-center justify-center p-4 relative overflow-hidden">
    <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(139,92,246,0.12),transparent_45%),radial-gradient(circle_at_bottom_left,rgba(6,182,212,0.10),transparent_45%)] pointer-events-none" />
    <div className="w-full max-w-md relative z-10">
      <div className="text-center mb-8">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#06B6D4] flex items-center justify-center mx-auto shadow-glow mb-4">
          <Shield className="w-6 h-6 text-white" />
        </div>
        <h1 className="text-2xl font-bold text-[#F8FAFC] tracking-tight">
          Digital Crime Scene Analyzer
        </h1>
        <p className="text-xs tracking-widest text-[#06B6D4] font-semibold mt-1">
          TRACE · TRIAGE · REPORT
        </p>
      </div>

      <div className="dca-card p-6 sm:p-8 shadow-xl">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">{title}</h2>
        <p className="text-sm text-[#94A3B8] mt-1 mb-6">{subtitle}</p>
        {children}
      </div>
    </div>
  </div>
);

const loginSchema = z.object({
  identifier: z.string().min(2, 'Enter your username or email'),
  password: z.string().min(1, 'Password is required'),
});

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: z.infer<typeof loginSchema>) => {
    setServerError(null);
    try {
      await login(values.identifier, values.password);
      navigate('/dashboard');
    } catch (err: any) {
      setServerError(err.response?.data?.message || 'Authentication failed.');
    }
  };

  return (
    <AuthShell title="Investigator Sign In" subtitle="Authorized forensic personnel only.">
      {serverError && (
        <div className="mb-4 p-3 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-xs text-[#F87171] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{serverError}</span>
        </div>
      )}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
            Username or Email
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input {...register('identifier')} className="dca-input pl-10" placeholder="investigator@dca.local" />
          </div>
          {errors.identifier && (
            <p className="mt-1 text-xs text-[#F87171]">{errors.identifier.message}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Password</label>
          <div className="relative">
            <Lock className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input type="password" {...register('password')} className="dca-input pl-10" placeholder="••••••••" />
          </div>
          {errors.password && (
            <p className="mt-1 text-xs text-[#F87171]">{errors.password.message}</p>
          )}
        </div>

        <div className="flex items-center justify-between text-xs">
          <Link to="/forgot-password" className="text-[#06B6D4] hover:underline">
            Forgot password?
          </Link>
          <Link to="/register" className="text-[#A78BFA] hover:underline">
            Create investigator account
          </Link>
        </div>

        <button type="submit" disabled={isSubmitting} className="dca-btn-primary w-full">
          {isSubmitting ? 'Authenticating...' : 'Sign In'}
        </button>
      </form>
    </AuthShell>
  );
};

const registerSchema = z.object({
  full_name: z.string().min(2, 'Full name is required'),
  username: z.string().min(3, 'Username must be at least 3 characters'),
  email: z.string().email('Valid email required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export const RegisterPage: React.FC = () => {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof registerSchema>>({ resolver: zodResolver(registerSchema) });

  const onSubmit = async (values: z.infer<typeof registerSchema>) => {
    setServerError(null);
    try {
      await registerUser(values);
      navigate('/dashboard');
    } catch (err: any) {
      setServerError(err.response?.data?.message || 'Registration failed.');
    }
  };

  return (
    <AuthShell title="Register Investigator" subtitle="Create an authorized workspace account.">
      {serverError && (
        <div className="mb-4 p-3 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-xs text-[#F87171] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{serverError}</span>
        </div>
      )}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Full Name</label>
          <div className="relative">
            <UserIcon className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input {...register('full_name')} className="dca-input pl-10" placeholder="Jane Doe" />
          </div>
          {errors.full_name && <p className="mt-1 text-xs text-[#F87171]">{errors.full_name.message}</p>}
        </div>

        <div>
          <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Username</label>
          <input {...register('username')} className="dca-input" placeholder="jdoe_forensics" />
          {errors.username && <p className="mt-1 text-xs text-[#F87171]">{errors.username.message}</p>}
        </div>

        <div>
          <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Email</label>
          <input {...register('email')} className="dca-input" placeholder="jdoe@agency.gov" />
          {errors.email && <p className="mt-1 text-xs text-[#F87171]">{errors.email.message}</p>}
        </div>

        <div>
          <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Password</label>
          <input type="password" {...register('password')} className="dca-input" placeholder="Min. 8 characters" />
          {errors.password && <p className="mt-1 text-xs text-[#F87171]">{errors.password.message}</p>}
        </div>

        <button type="submit" disabled={isSubmitting} className="dca-btn-primary w-full">
          {isSubmitting ? 'Creating Account...' : 'Create Account'}
        </button>

        <p className="text-center text-xs text-[#94A3B8]">
          Already registered?{' '}
          <Link to="/login" className="text-[#06B6D4] hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      setMessage(res.data.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Forgot Password" subtitle="Request a secure password reset token.">
      {message && (
        <div className="mb-4 p-3 rounded-lg bg-[#10B981]/10 border border-[#10B981]/30 text-xs text-[#34D399] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Email Address</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="dca-input"
            placeholder="investigator@agency.gov"
          />
        </div>
        <button type="submit" disabled={loading} className="dca-btn-primary w-full">
          {loading ? 'Sending...' : 'Request Reset Token'}
        </button>
        <div className="flex justify-between text-xs text-[#94A3B8]">
          <Link to="/login" className="text-[#06B6D4] hover:underline">
            Back to sign in
          </Link>
          <Link to="/reset-password" className="text-[#A78BFA] hover:underline">
            Have a reset token?
          </Link>
        </div>
      </form>
    </AuthShell>
  );
};

export const ResetPasswordPage: React.FC = () => {
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatus(null);
    try {
      const res = await api.post('/auth/reset-password', { token, new_password: newPassword });
      setStatus({ type: 'ok', text: res.data.message });
    } catch (err: any) {
      setStatus({ type: 'err', text: err.response?.data?.message || 'Reset failed.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Reset Password" subtitle="Enter your reset token and new password.">
      {status && (
        <div
          className={`mb-4 p-3 rounded-lg border text-xs ${
            status.type === 'ok'
              ? 'bg-[#10B981]/10 border-[#10B981]/30 text-[#34D399]'
              : 'bg-[#EF4444]/10 border-[#EF4444]/30 text-[#F87171]'
          }`}
        >
          {status.text}
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Reset Token</label>
          <input
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
            className="dca-input font-mono"
            placeholder="Paste token"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">New Password</label>
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="dca-input"
            placeholder="Min. 8 characters"
          />
        </div>
        <button type="submit" disabled={loading} className="dca-btn-primary w-full">
          {loading ? 'Updating...' : 'Reset Password'}
        </button>
        <p className="text-center text-xs">
          <Link to="/login" className="text-[#06B6D4] hover:underline">
            Return to sign in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
};

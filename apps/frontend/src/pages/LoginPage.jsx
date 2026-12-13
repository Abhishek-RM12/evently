import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, CheckCircle2, Loader2, LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { FormField, PasswordInput } from '../components/ui/FormField';

const loginFormSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email is required.')
    .email('Please enter a valid email address.')
    .transform((val) => val.toLowerCase()),
  password: z.string().min(1, 'Password is required.'),
});

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState(null);

  const registeredEmail = location.state?.registeredEmail || '';
  const redirectTarget = location.state?.from || '/dashboard';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginFormSchema),
    defaultValues: {
      email: registeredEmail,
      password: '',
    },
  });

  if (isAuthenticated) {
    return <Navigate to={redirectTarget} replace />;
  }

  const onSubmit = async (values) => {
    setServerError(null);
    try {
      const user = await login(values);
      const destination =
        location.state?.from || (user?.role === 'ADMIN' ? '/admin' : '/dashboard');
      navigate(destination, { replace: true });
    } catch (error) {
      setServerError(error?.message || 'Invalid email or password.');
    }
  };

  return (
    <div className="py-4 sm:py-8">
      <div className="max-w-md mx-auto">
        <Card className="p-6 sm:p-8 shadow-elevated">
          <div className="mb-6 space-y-2">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700 border border-brand-100">
              <LogIn className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-ink">
              Sign in to Evently
            </h1>
            <p className="text-sm text-ink-muted">
              Access your tickets, reservations, and event dashboard.
            </p>
          </div>

          {registeredEmail ? (
            <div
              role="status"
              className="mb-5 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-800"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>Account created successfully. Please sign in to continue.</span>
            </div>
          ) : null}

          {serverError ? (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          ) : null}

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <FormField
              id="login-email"
              label="Email address"
              type="email"
              autoComplete="email"
              placeholder="alex@example.com"
              error={errors.email?.message}
              {...register('email')}
            />

            <PasswordInput
              id="login-password"
              label="Password"
              autoComplete="current-password"
              placeholder="Enter your password"
              error={errors.password?.message}
              {...register('password')}
            />

            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 mt-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Signing in...
                </>
              ) : (
                'Sign in'
              )}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-ink-muted">
            New to Evently?{' '}
            <Link
              to="/register"
              className="font-semibold text-brand-700 hover:text-brand-800"
            >
              Create an account
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}

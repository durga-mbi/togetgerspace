import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User, Mail, Lock, AtSign } from 'lucide-react';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { authApi } from '@/features/auth/authApi';
import { useAuthStore } from '@/features/auth/authStore';
import {
  validateEmail,
  validateName,
  validatePassword,
  validateUsername,
} from '@/utils/validation';

interface FormData {
  name: string;
  username: string;
  email: string;
  password: string;
}

interface FormErrors {
  name?: string;
  username?: string;
  email?: string;
  password?: string;
  general?: string;
}

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);

  const [form, setForm] = useState<FormData>({
    name: '',
    username: '',
    email: '',
    password: '',
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [loading, setLoading] = useState(false);

  const validate = (): boolean => {
    const newErrors: FormErrors = {};
    const nameErr = validateName(form.name);
    const usernameErr = validateUsername(form.username);
    const emailErr = validateEmail(form.email);
    const passwordErr = validatePassword(form.password, true);

    if (nameErr) newErrors.name = nameErr;
    if (usernameErr) newErrors.username = usernameErr;
    if (emailErr) newErrors.email = emailErr;
    if (passwordErr) newErrors.password = passwordErr;

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    let fieldError: string | undefined;
    if (name === 'name') fieldError = validateName(value);
    else if (name === 'username') fieldError = validateUsername(value);
    else if (name === 'email') fieldError = validateEmail(value);
    else if (name === 'password') fieldError = validatePassword(value, true);

    if (fieldError) {
      setErrors((prev) => ({ ...prev, [name]: fieldError }));
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    // Clear error on change
    if (errors[name as keyof FormErrors]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    try {
      const data = await authApi.register({
        name: form.name.trim(),
        username: form.username.toLowerCase().trim(),
        email: form.email.toLowerCase().trim(),
        password: form.password,
      });
      setAuth(data.user, data.accessToken);
      navigate('/dashboard');
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string; code?: string } } };
      const code = axiosErr?.response?.data?.code;
      const message = axiosErr?.response?.data?.error ?? 'Something went wrong. Please try again.';

      if (code === 'EMAIL_TAKEN') {
        setErrors({ email: 'An account with this email already exists' });
      } else if (code === 'USERNAME_TAKEN') {
        setErrors({ username: 'This username is already taken' });
      } else if (code === 'VALIDATION_ERROR') {
        setErrors({ general: message });
      } else {
        setErrors({ general: message });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <div className="animate-fade-up">
        {/* Header */}
        <div style={{ marginBottom: 36 }}>
          <h2
            style={{
              fontFamily: 'Outfit, sans-serif',
              fontSize: 30,
              fontWeight: 700,
              color: 'var(--color-text-primary)',
              marginBottom: 8,
            }}
          >
            Create your account
          </h2>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: 15 }}>
            Create an account to set up your private room.
          </p>
        </div>

        {/* Error banner */}
        {errors.general && (
          <div
            role="alert"
            style={{
              padding: '12px 16px',
              background: 'rgba(239,68,68,0.1)',
              border: '1px solid rgba(239,68,68,0.25)',
              borderRadius: 'var(--radius-md)',
              color: '#FCA5A5',
              fontSize: 13,
              marginBottom: 20,
            }}
          >
            {errors.general}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <Input
            id="name"
            name="name"
            label="Full name"
            type="text"
            placeholder="Your name"
            autoComplete="name"
            value={form.name}
            onChange={handleChange}
            onBlur={handleBlur}
            error={errors.name}
            icon={<User size={16} />}
            autoFocus
          />

          <Input
            id="username"
            name="username"
            label="Username"
            type="text"
            placeholder="yourname"
            autoComplete="username"
            value={form.username}
            onChange={handleChange}
            error={errors.username}
            icon={<AtSign size={16} />}
            hint="Letters, numbers, underscores only"
          />

          <Input
            id="email"
            name="email"
            label="Email address"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            value={form.email}
            onChange={handleChange}
            error={errors.email}
            icon={<Mail size={16} />}
          />

          <Input
            id="password"
            name="password"
            label="Password"
            type="password"
            placeholder="Min. 8 characters"
            autoComplete="new-password"
            value={form.password}
            onChange={handleChange}
            error={errors.password}
            icon={<Lock size={16} />}
            hint="Must include uppercase, lowercase, and a number"
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={loading}
            style={{ marginTop: 8, width: '100%' }}
          >
            {loading ? 'Creating account...' : 'Create account'}
          </Button>
        </form>

        {/* Footer */}
        <div
          style={{
            marginTop: 28,
            textAlign: 'center',
            color: 'var(--color-text-muted)',
            fontSize: 14,
          }}
        >
          Already have an account?{' '}
          <Link
            to="/login"
            style={{
              color: 'var(--color-pink)',
              textDecoration: 'none',
              fontWeight: 600,
            }}
          >
            Sign in
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
};

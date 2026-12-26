import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Eye, EyeOff, ArrowRight, ArrowLeft } from 'lucide-react';
import { LoginRequest, ApiError, apiService } from '@/services/api';
import { useAppDispatch } from "@/store/hooks";
import { loginThunk } from "@/store/authSlice";

interface LoginFormProps {
  onLoginSuccess?: () => void;
}

type FormMode = 'login' | 'change-password';

export function LoginForm({ onLoginSuccess }: LoginFormProps) {
  const dispatch = useAppDispatch();
  const [mode, setMode] = useState<FormMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const rememberedEmail = localStorage.getItem('rememberedEmail');
    if (rememberedEmail) {
      setEmail(rememberedEmail);
      setRememberMe(true);
    }
  }, []);

  const switchMode = (next: FormMode) => {
    setMode(next);
    setPassword('');
    setOldPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowOldPassword(false);
    setShowNewPassword(false);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      if (!email || !password) {
        toast.error('Login Failed', {
          description: 'Please enter both email and password',
        });
        return;
      }

      if (!email.includes('@')) {
        toast.error('Invalid Email', {
          description: 'Please enter a valid email address',
        });
        return;
      }

      const loginRequest: LoginRequest = {
        email: email.trim(),
        password: password,
      };

      const authSnapshot = await dispatch(loginThunk(loginRequest)).unwrap();

      if (rememberMe) {
        localStorage.setItem('rememberedEmail', email);
      } else {
        localStorage.removeItem('rememberedEmail');
      }

      const userName = authSnapshot.user.userName;
      const userRole = authSnapshot.user.role;

      toast.success('Login Successful', {
        description: `Welcome back, ${userName}! (${userRole})`,
      });

      setTimeout(() => {
        onLoginSuccess?.();
      }, 1500);
    } catch (err: unknown) {
      console.error('Login error', err);

      let errorMessage = 'Login failed. Please try again.';
      let errorDetails = '';

      if (err instanceof ApiError) {
        errorMessage = err.message;
        if (err.errors && Array.isArray(err.errors) && err.errors.length > 0) {
          errorDetails = err.errors.join(', ');
        }
      } else if (err instanceof Error && err.message) {
        errorMessage = err.message;
      }

      const fullErrorMessage = errorDetails ? `${errorMessage}: ${errorDetails}` : errorMessage;

      toast.error('Login Failed', {
        description: fullErrorMessage,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      if (!email || !oldPassword || !newPassword || !confirmPassword) {
        toast.error('Change Password Failed', {
          description: 'Please fill in all fields',
        });
        return;
      }

      if (!email.includes('@')) {
        toast.error('Invalid Email', {
          description: 'Please enter a valid email address',
        });
        return;
      }

      if (newPassword.length < 6) {
        toast.error('Weak Password', {
          description: 'New password must be at least 6 characters',
        });
        return;
      }

      if (newPassword !== confirmPassword) {
        toast.error('Passwords Do Not Match', {
          description: 'New password and confirmation must match',
        });
        return;
      }

      if (oldPassword === newPassword) {
        toast.error('Invalid Password', {
          description: 'New password must be different from the current password',
        });
        return;
      }

      const response = await apiService.changePassword({
        email: email.trim(),
        oldPassword,
        newPassword,
      });

      toast.success('Password Changed', {
        description: response?.message || 'Your password has been updated. Sign in with your new password.',
      });

      switchMode('login');
      setPassword('');
    } catch (err: unknown) {
      console.error('Change password error', err);

      let errorMessage = 'Failed to change password. Please try again.';
      let errorDetails = '';

      if (err instanceof ApiError) {
        errorMessage = err.message;
        if (err.errors && Array.isArray(err.errors) && err.errors.length > 0) {
          errorDetails = err.errors.join(', ');
        }
      } else if (err instanceof Error && err.message) {
        errorMessage = err.message;
      }

      const fullErrorMessage = errorDetails ? `${errorMessage}: ${errorDetails}` : errorMessage;

      toast.error('Change Password Failed', {
        description: fullErrorMessage,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const inputClassName =
    'h-12 rounded-xl border-slate-200 bg-white px-4 text-sm text-slate-900 shadow-none transition-all placeholder:text-slate-400 focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/10 dark:border-white/15 dark:bg-white/5 dark:text-slate-100 dark:placeholder:text-slate-500';

  if (mode === 'change-password') {
    return (
      <div className="w-full space-y-8">
        <div className="space-y-2 text-left">
          <h2 className="text-[1.65rem] font-semibold tracking-tight text-slate-900 dark:text-white sm:text-[1.85rem]">
            Change password
          </h2>
          <p className="text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            Enter your email, current password, and a new password to update your account.
          </p>
        </div>

        <form onSubmit={handleChangePassword} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-[13px] font-medium text-slate-800 dark:text-slate-200">
              Email address
            </Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClassName}
              disabled={isLoading}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="oldPassword" className="text-[13px] font-medium text-slate-800 dark:text-slate-200">
              Current password
            </Label>
            <div className="relative">
              <Input
                id="oldPassword"
                type={showOldPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter current password"
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                className={`${inputClassName} pr-11`}
                disabled={isLoading}
                required
              />
              <button
                type="button"
                onClick={() => setShowOldPassword(!showOldPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 transition-colors hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200"
                disabled={isLoading}
                aria-label={showOldPassword ? 'Hide password' : 'Show password'}
              >
                {showOldPassword ? (
                  <EyeOff className="h-[18px] w-[18px]" />
                ) : (
                  <Eye className="h-[18px] w-[18px]" />
                )}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="newPassword" className="text-[13px] font-medium text-slate-800 dark:text-slate-200">
              New password
            </Label>
            <div className="relative">
              <Input
                id="newPassword"
                type={showNewPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Enter new password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className={`${inputClassName} pr-11`}
                disabled={isLoading}
                required
              />
              <button
                type="button"
                onClick={() => setShowNewPassword(!showNewPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 transition-colors hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200"
                disabled={isLoading}
                aria-label={showNewPassword ? 'Hide password' : 'Show password'}
              >
                {showNewPassword ? (
                  <EyeOff className="h-[18px] w-[18px]" />
                ) : (
                  <Eye className="h-[18px] w-[18px]" />
                )}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirmPassword" className="text-[13px] font-medium text-slate-800 dark:text-slate-200">
              Confirm new password
            </Label>
            <Input
              id="confirmPassword"
              type={showNewPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Confirm new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={inputClassName}
              disabled={isLoading}
              required
            />
          </div>

          <Button
            type="submit"
            className="group mt-1 h-12 w-full rounded-xl bg-primary text-[15px] font-semibold text-primary-foreground transition-all hover:bg-primary/90 active:scale-[0.985]"
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
                Updating…
              </>
            ) : (
              'Update password'
            )}
          </Button>

          <button
            type="button"
            onClick={() => switchMode('login')}
            disabled={isLoading}
            className="flex w-full items-center justify-center gap-1.5 text-[13px] font-medium text-slate-500 transition-colors hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to sign in
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="w-full space-y-8">
      <div className="space-y-2 text-left">
        <h2 className="text-[1.65rem] font-semibold tracking-tight text-slate-900 dark:text-white sm:text-[1.85rem]">
          Welcome back
        </h2>
        <p className="text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          Enter your work email and password to continue to TimeDesk.
        </p>
      </div>

      <form onSubmit={handleLogin} className="space-y-5">
        <div className="space-y-2">
          <Label
            htmlFor="email"
            className="text-[13px] font-medium text-slate-800 dark:text-slate-200"
          >
            Email address
          </Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClassName}
            disabled={isLoading}
            required
          />
        </div>

        <div className="space-y-2">
          <Label
            htmlFor="password"
            className="text-[13px] font-medium text-slate-800 dark:text-slate-200"
          >
            Password
          </Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`${inputClassName} pr-11`}
              disabled={isLoading}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 transition-colors hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200"
              disabled={isLoading}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? (
                <EyeOff className="h-[18px] w-[18px]" />
              ) : (
                <Eye className="h-[18px] w-[18px]" />
              )}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between pt-0.5 gap-3">
          <div className="flex items-center gap-2.5">
            <Checkbox
              id="remember"
              checked={rememberMe}
              onCheckedChange={(checked) => setRememberMe(checked as boolean)}
              disabled={isLoading}
              className="h-[18px] w-[18px] rounded-[5px] border-slate-300 data-[state=checked]:border-primary data-[state=checked]:bg-primary dark:border-white/25"
            />
            <Label
              htmlFor="remember"
              className="cursor-pointer select-none text-[13px] font-medium leading-none text-slate-500 dark:text-slate-400"
            >
              Remember me on this device
            </Label>
          </div>
          <button
            type="button"
            onClick={() => switchMode('change-password')}
            disabled={isLoading}
            className="shrink-0 text-[13px] font-semibold text-indigo-600 transition-colors hover:text-indigo-500 dark:text-indigo-300 dark:hover:text-indigo-200"
          >
            Change password
          </button>
        </div>

        <Button
          type="submit"
          className="group mt-1 h-12 w-full rounded-xl bg-primary text-[15px] font-semibold text-primary-foreground transition-all hover:bg-primary/90 active:scale-[0.985]"
          disabled={isLoading}
        >
          {isLoading ? (
            <>
              <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
              Signing in…
            </>
          ) : (
            <>
              Sign in
              <ArrowRight className="ml-1.5 h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </>
          )}
        </Button>
      </form>
    </div>
  );
}

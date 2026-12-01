import { useState, type FormEvent } from 'react';
import { ArrowLeft, KeyRound, ShieldAlert, UserPlus, LogIn } from 'lucide-react';
import { apiFetch, setAuthToken } from '../api';
import type { PublicUser, UserRole } from '../types';

interface AuthViewProps {
  onSuccess: (user: PublicUser, isDemo: boolean) => void;
  onBackToLanding: () => void;
}

type AuthTab = 'login' | 'register' | 'recover';

export function AuthView({ onSuccess, onBackToLanding }: AuthViewProps) {
  const [tab, setTab] = useState<AuthTab>('login');
  const [demoRole, setDemoRole] = useState<UserRole>('officer');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register fields
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regRole, setRegRole] = useState<UserRole>('officer');
  const [regOrg, setRegOrg] = useState('');

  // Recovery fields
  const [recEmail, setRecEmail] = useState('');
  const [recToken, setRecToken] = useState('');
  const [recNewPassword, setRecNewPassword] = useState('');
  const [recStep, setRecStep] = useState<'request' | 'reset'>('request');

  async function handleDemoAccess() {
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: PublicUser; isDemo: boolean }>('/api/auth/demo', {
        method: 'POST',
        body: JSON.stringify({ role: demoRole }),
      });
      setAuthToken(res.token);
      onSuccess(res.user, true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start demonstration session.');
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: PublicUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      setAuthToken(res.token);
      onSuccess(res.user, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: PublicUser }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: regName,
          email: regEmail,
          password: regPassword,
          role: regRole,
          organization: regOrg,
        }),
      });
      setAuthToken(res.token);
      onSuccess(res.user, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRecoverRequest(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string; previewRecoveryToken?: string }>(
        '/api/auth/recover-request',
        {
          method: 'POST',
          body: JSON.stringify({ email: recEmail }),
        }
      );
      if (res.previewRecoveryToken) {
        setRecToken(res.previewRecoveryToken);
      }
      setInfo(res.message);
      setRecStep('reset');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Recovery request failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRecoverReset(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/recover-reset', {
        method: 'POST',
        body: JSON.stringify({
          email: recEmail,
          token: recToken,
          newPassword: recNewPassword,
        }),
      });
      setInfo(res.message);
      setTab('login');
      setLoginEmail(recEmail);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0A1628] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl w-full mx-auto">
        <button
          type="button"
          onClick={onBackToLanding}
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-300 hover:text-white mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Overview
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12 bg-white rounded-lg border border-slate-200 overflow-hidden shadow-xl">
          {/* Left Command Access & Demo Panel */}
          <div className="lg:col-span-5 bg-[#0F1F38] text-white p-8 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-800">
            <div className="space-y-4">
              <h1 className="font-display text-xl font-bold tracking-tight">
                AegisGeo Command Access
              </h1>
              <p className="text-xs text-slate-300 leading-relaxed">
                Role-based access separates command approvals, imagery analysis, and field response
                coordination.
              </p>

              <div className="pt-4 space-y-2 text-xs text-slate-300">
                <p className="font-semibold text-white">Supported Operational Roles</p>
                <p>Administrator · Full system configuration, backups &amp; approvals</p>
                <p>Disaster Management Officer · AI orchestration, verification &amp; dispatch approval</p>
                <p>Emergency Response Team · Field uploads, live map &amp; route access</p>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-700/80 space-y-3">
              <p className="text-xs font-semibold text-blue-300">
                Demonstration Mode (Simulated Telemetry)
              </p>
              <label className="block text-xs text-slate-300">
                Select Demo Role
                <select
                  value={demoRole}
                  onChange={(e) => setDemoRole(e.target.value as UserRole)}
                  className="mt-1.5 w-full bg-[#152847] border border-slate-600 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="officer">Disaster Management Officer</option>
                  <option value="administrator">System Administrator</option>
                  <option value="responder">Emergency Response Team</option>
                </select>
              </label>
              <button
                type="button"
                disabled={loading}
                onClick={handleDemoAccess}
                className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold rounded-md transition-colors cursor-pointer"
              >
                {loading ? 'Starting Session...' : 'Enter Demonstration Mode'}
              </button>
            </div>
          </div>

          {/* Right Auth Forms */}
          <div className="lg:col-span-7 p-8">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-4 mb-6">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setError(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  tab === 'login' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('register');
                  setError(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  tab === 'register' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                Register
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('recover');
                  setError(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  tab === 'recover' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                Recover Password
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-md bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {info && (
              <div className="mb-4 p-3 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
                {info}
              </div>
            )}

            {tab === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="commander@agency.gov"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 bg-[#0A1628] hover:bg-slate-800 disabled:opacity-50 text-white text-sm font-semibold rounded-md transition-colors cursor-pointer"
                >
                  {loading ? 'Authenticating...' : 'Sign In to Command Centre'}
                </button>
              </form>
            )}

            {tab === 'register' && (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Alex Rivera"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
                    <select
                      value={regRole}
                      onChange={(e) => setRegRole(e.target.value as UserRole)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      <option value="officer">Disaster Management Officer</option>
                      <option value="responder">Emergency Response Team</option>
                      <option value="administrator">Administrator</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Organization</label>
                  <input
                    type="text"
                    value={regOrg}
                    onChange={(e) => setRegOrg(e.target.value)}
                    placeholder="National Emergency Operations Center"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="officer@agency.gov"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Password (min 8 characters)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 bg-[#0A1628] hover:bg-slate-800 disabled:opacity-50 text-white text-sm font-semibold rounded-md transition-colors cursor-pointer"
                >
                  {loading ? 'Creating Account...' : 'Create Account'}
                </button>
              </form>
            )}

            {tab === 'recover' && (
              <div className="space-y-4">
                {recStep === 'request' ? (
                  <form onSubmit={handleRecoverRequest} className="space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Registered Email Address
                      </label>
                      <input
                        type="email"
                        required
                        value={recEmail}
                        onChange={(e) => setRecEmail(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-2.5 px-4 bg-[#0A1628] text-white text-sm font-semibold rounded-md cursor-pointer"
                    >
                      Generate Recovery Token
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleRecoverReset} className="space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        One-Time Recovery Token
                      </label>
                      <input
                        type="text"
                        required
                        value={recToken}
                        onChange={(e) => setRecToken(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        New Password (min 8 chars)
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={recNewPassword}
                        onChange={(e) => setRecNewPassword(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-2.5 px-4 bg-[#0A1628] text-white text-sm font-semibold rounded-md cursor-pointer"
                    >
                      Reset Password
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

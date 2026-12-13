import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Register() {
  const { register, login } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name || !email || !password) {
      setError('Please fill in all fields');
      return;
    }

    if (password.length < 6) {
      setError('Password must contain at least 6 characters');
      return;
    }

    try {
      setLoading(true);
      setError('');
      await register(name, email, password);
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0d0e12] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 font-sans text-sm text-[#d4d7e3]">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="w-10 h-10 rounded-md bg-[#8b5cf6]/20 border border-[#8b5cf6]/50 flex items-center justify-center text-[#a78bfa] mx-auto mb-3.5 font-mono font-semibold text-base">
          M
        </div>
        <h1 className="text-xl font-semibold tracking-tight text-[#e6e8f0]">
          Create Account
        </h1>
        <p className="mt-1.5 text-[13px] text-[#9499ad]">
          Start monitoring API performance and anomalies
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-[#161820] p-7 border border-[#262936] rounded-md shadow-2xl space-y-5">
          {error && (
            <div className="p-3 rounded-md border border-[#f87171]/40 bg-[#f87171]/10 text-[#f87171] text-[13px]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[13px] font-medium text-[#d4d7e3] mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Kumar"
                required
                className="w-full px-3.5 py-2.5 rounded-md bg-[#0a0b0f] border border-[#262936] text-[#e6e8f0] placeholder-[#666b80] text-sm focus:outline-hidden focus:border-[#8b5cf6] transition-colors"
              />
            </div>

            <div>
              <label className="block text-[13px] font-medium text-[#d4d7e3] mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="engineer@domain.com"
                required
                className="w-full px-3.5 py-2.5 rounded-md bg-[#0a0b0f] border border-[#262936] text-[#e6e8f0] placeholder-[#666b80] text-sm focus:outline-hidden focus:border-[#8b5cf6] transition-colors"
              />
            </div>

            <div>
              <label className="block text-[13px] font-medium text-[#d4d7e3] mb-1.5">
                Password (6+ characters)
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full px-3.5 py-2.5 rounded-md bg-[#0a0b0f] border border-[#262936] text-[#e6e8f0] placeholder-[#666b80] text-sm focus:outline-hidden focus:border-[#8b5cf6] transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-md bg-[#8b5cf6] hover:bg-[#7c3aed] text-white font-medium text-sm transition-colors disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Creating account...' : 'Create Account'}
            </button>
          </form>

          <div className="pt-4 border-t border-[#262936] text-center text-[13px] text-[#9499ad]">
            Already have an account?{' '}
            <Link to="/login" className="text-[#a78bfa] hover:underline font-medium">
              Sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

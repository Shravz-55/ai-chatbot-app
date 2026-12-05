// Login / Sign-up page
import { useState } from 'react';
import { useRouter } from 'next/router';
import { api } from '../utils/api';

export default function Home() {
  const router = useRouter();
  const [mode, setMode] = useState('login');            // "login" or "signup"
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');

  // Update one form field
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError('');
    try {
      const data = await api(`/api/auth/${mode}`, { method: 'POST', body: form });
      localStorage.setItem('token', data.token);        // remember the login
      router.push('/chat');
    } catch (err) { setError(err.message); }
  }

  const input = 'w-full border rounded-lg px-3 py-2 mb-3 focus:outline-none focus:ring-2 focus:ring-indigo-400';
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-100 to-purple-100">
      <form onSubmit={submit} className="bg-white p-8 rounded-2xl shadow-lg w-96">
        <h1 className="text-2xl font-bold mb-1">🤖 AI Chatbot</h1>
        <p className="text-gray-500 mb-5">{mode === 'login' ? 'Welcome back' : 'Create your account'}</p>
        {mode === 'signup' && <input className={input} placeholder="Name" value={form.name} onChange={set('name')} />}
        <input className={input} type="email" placeholder="Email" value={form.email} onChange={set('email')} />
        <input className={input} type="password" placeholder="Password (6+ chars)" value={form.password} onChange={set('password')} />
        {error && <p className="text-red-500 text-sm mb-3">{error}</p>}
        <button className="w-full bg-indigo-600 text-white py-2 rounded-lg hover:bg-indigo-700">
          {mode === 'login' ? 'Log in' : 'Sign up'}
        </button>
        <p className="text-sm text-center mt-4 text-gray-500">
          {mode === 'login' ? 'No account?' : 'Have an account?'}{' '}
          <button type="button" className="text-indigo-600 underline" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>
            {mode === 'login' ? 'Sign up' : 'Log in'}
          </button>
        </p>
      </form>
    </div>
  );
}

// Admin dashboard: usage + feedback stats (only works for users with role "admin")
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '../utils/api';

export default function Admin() {
  const [s, setS] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => { api('/api/admin/stats').then(setS).catch((e) => setError(e.message)); }, []);

  if (error) return <div className="p-8 text-red-500">{error} — <Link href="/chat" className="underline">back</Link></div>;
  if (!s) return <div className="p-8">Loading…</div>;

  // Small card for a single number
  const Card = ({ label, value }) => (
    <div className="bg-white rounded-xl shadow p-4"><div className="text-gray-500 text-sm">{label}</div><div className="text-3xl font-bold">{value}</div></div>
  );
  const max = Math.max(1, ...s.perDay.map((d) => d.count)); // for scaling the bars

  return (
    <div className="p-8 bg-gray-50 min-h-screen">
      <div className="flex justify-between mb-6"><h1 className="text-2xl font-bold">Admin Dashboard</h1><Link href="/chat" className="underline">← Back to chat</Link></div>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
        <Card label="Users" value={s.users} /><Card label="Conversations" value={s.conversations} /><Card label="Messages" value={s.messages} />
        <Card label="👍 Ratings" value={s.up} /><Card label="👎 Ratings" value={s.down} />
      </div>
      <h2 className="font-semibold mb-2">Messages (last 7 days)</h2>
      <div className="bg-white rounded-xl shadow p-4 mb-8 space-y-2">
        {s.perDay.length === 0 && <p className="text-gray-400">No activity yet</p>}
        {s.perDay.map((d) => (
          <div key={d._id} className="flex items-center gap-2 text-sm">
            <span className="w-24">{d._id}</span>
            <div className="bg-indigo-500 h-4 rounded" style={{ width: `${(d.count / max) * 100}%` }} />
            <span>{d.count}</span>
          </div>
        ))}
      </div>
      <h2 className="font-semibold mb-2">Recent users</h2>
      <table className="bg-white rounded-xl shadow w-full text-left text-sm">
        <thead><tr className="border-b"><th className="p-2">Name</th><th>Email</th><th>Role</th></tr></thead>
        <tbody>{s.recentUsers.map((u) => <tr key={u._id} className="border-b"><td className="p-2">{u.name}</td><td>{u.email}</td><td>{u.role}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

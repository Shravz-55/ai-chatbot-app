// Main chat page: sidebar with history, live messages, ratings, settings
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { io } from 'socket.io-client';
import { api, API, getToken } from '../utils/api';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
// Syntax highlighting for code examples
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/cjs/styles/prism';

export default function Chat() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [convos, setConvos] = useState([]);       // sidebar list
  const [activeId, setActiveId] = useState(null); // currently open conversation (null = new chat)
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [category, setCategory] = useState('casual');
  const [loading, setLoading] = useState(false);  // true while waiting for the AI
  const [error, setError] = useState('');
  const socketRef = useRef(null);
  const activeRef = useRef(null);                 // lets socket callbacks see the latest activeId
  const bottomRef = useRef(null);

  activeRef.current = activeId;

  // On first load: check login, load user + history, open the socket
  useEffect(() => {
    if (!getToken()) return void router.replace('/');
    api('/api/auth/me').then((d) => setUser(d.user)).catch(() => router.replace('/'));
    loadConvos();

    const socket = io(API, { auth: { token: getToken() } });
    socketRef.current = socket;

    // AI has started generating its response.
    socket.on('chat:stream:start', ({ conversationId }) => {
      // Assign the new conversation ID if this is a new chat.
      if (!activeRef.current) {
        activeRef.current = conversationId;
        setActiveId(conversationId);
      }

      // Create an empty assistant message to display incoming text.
      const streamId = `stream-${conversationId}`;

      setMessages((current) => [
        ...current.filter((m) => m._id !== streamId),
        {
          _id: streamId,
          role: 'assistant',
          content: '',
        },
      ]);
    });

    // 2. Receive each piece of AI-generated text.
    socket.on('chat:stream:chunk', ({ conversationId, token }) => {
      const streamId = `stream-${conversationId}`;

      setMessages((current) =>
        current.map((m) =>
          m._id === streamId
            ? { ...m, content: m.content + token }
            : m
        )
      );
    });

    // 3. AI has finished. Replace the temporary message with the saved MongoDB message.
    socket.on('chat:reply', ({ conversationId, message }) => {
      setLoading(false);

      const streamId = `stream-${conversationId}`;

      setMessages((current) => {
        const hasStream = current.some((m) => m._id === streamId);

        if (hasStream) {
          return current.map((m) =>
            m._id === streamId ? message : m
          );
        }

        return [...current, message];
      });

      loadConvos();
    });

    // 4. Handle errors.
    socket.on('chat:error', (msg) => {
      setLoading(false);
      setError(msg);

      // Remove an unfinished streaming message.
      setMessages((current) =>
        current.filter(
          (m) => !(typeof m._id === 'string' && m._id.startsWith('stream-'))
        )
      );
    });

    // Cleanup: disconnect the socket when leaving the chat page.
    // The cleanup function must not return the socket object.
    return () => {
      socket.disconnect();
    };
  }, []);

  // Apply dark/light theme to the whole page
  useEffect(() => {
    if (user) document.documentElement.classList.toggle('dark', user.settings.theme === 'dark');
  }, [user]);

  // Auto-scroll to newest message
  // Automatically scroll to the latest message
useEffect(() => {
  bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
}, [messages, loading]);

  const loadConvos = () => api('/api/chat/conversations').then(setConvos).catch(() => {});

  // Open an old conversation
  async function openConvo(id) {
    setActiveId(id);
    setMessages(await api(`/api/chat/conversations/${id}/messages`));
  }

  function newChat() { setActiveId(null); setMessages([]); }

  async function deleteConvo(id) {
    await api(`/api/chat/conversations/${id}`, { method: 'DELETE' });
    if (id === activeId) newChat();
    loadConvos();
  }

  // Send a message through the socket
  function send(e) {
    e.preventDefault();
    if (!text.trim() || loading) return;
    setError('');
    setMessages((m) => [...m, { _id: 'tmp' + Date.now(), role: 'user', content: text }]); // show instantly
    socketRef.current.emit('chat:send', { conversationId: activeId, text, category });
    setText('');
    setLoading(true);
  }

  // Thumbs up/down (click again to clear)
  async function rate(msg, value) {
    const rating = msg.rating === value ? 0 : value;
    await api(`/api/chat/messages/${msg._id}/rating`, { method: 'PATCH', body: { rating } });
    setMessages((ms) => ms.map((m) => (m._id === msg._id ? { ...m, rating } : m)));
  }

  // Save settings (theme / bot name)
  async function saveSettings(patch) {
    const d = await api('/api/auth/settings', { method: 'PUT', body: patch });
    setUser(d.user);
  }

  function logout() { localStorage.removeItem('token'); router.push('/'); }

  if (!user) return <div className="p-8">Loading…</div>;

  return (
    <div className="flex h-screen bg-gray-50 text-gray-900 dark:bg-gray-900 dark:text-gray-100">
      {/* ---------- Sidebar ---------- */}
      <aside className="w-64 border-r dark:border-gray-700 p-3 flex flex-col">
        <button onClick={newChat} className="bg-indigo-600 text-white rounded-lg py-2 mb-3">+ New chat</button>
        <div className="flex-1 overflow-y-auto space-y-1">
          {convos.map((c) => (
            <div key={c._id} className={`flex items-center rounded px-2 py-1 cursor-pointer text-sm ${c._id === activeId ? 'bg-indigo-100 dark:bg-gray-700' : 'hover:bg-gray-200 dark:hover:bg-gray-800'}`}>
              <span className="flex-1 truncate" onClick={() => openConvo(c._id)}>{c.title}</span>
              <button onClick={() => deleteConvo(c._id)} className="text-gray-400 hover:text-red-500">✕</button>
            </div>
          ))}
        </div>
        {/* Personalization settings */}
        <div className="border-t dark:border-gray-700 pt-3 text-sm space-y-2">
          <label className="block">Bot name
            <input defaultValue={user.settings.botName} onBlur={(e) => saveSettings({ botName: e.target.value })}
              className="w-full border rounded px-2 py-1 dark:bg-gray-800 dark:border-gray-600" />
          </label>
          <button onClick={() => saveSettings({ theme: user.settings.theme === 'dark' ? 'light' : 'dark' })} className="underline">
            {user.settings.theme === 'dark' ? '☀️ Light mode' : '🌙 Dark mode'}
          </button>
          <div className="flex justify-between">
            {user.role === 'admin' && <Link href="/admin" className="underline">Admin</Link>}
            <button onClick={logout} className="underline">Log out</button>
          </div>
        </div>
      </aside>

      {/* ---------- Chat area ---------- */}
      <main className="flex-1 flex flex-col">
        <header className="p-3 border-b dark:border-gray-700 flex items-center gap-3">
          <span className="font-semibold">{user.settings.botName}</span>
          {/* Category only matters when starting a new chat */}
          <select value={category} onChange={(e) => setCategory(e.target.value)} disabled={!!activeId}
            className="border rounded px-2 py-1 text-sm dark:bg-gray-800 dark:border-gray-600">
            <option value="casual">Casual</option>
            <option value="professional">Professional</option>
            <option value="creative">Creative</option>
          </select>
        </header>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.length === 0 && <p className="text-center text-gray-400 mt-20">Say hello to {user.settings.botName} 👋</p>}
          {messages.map((m) => (
            <div key={m._id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-xl rounded-2xl px-4 py-2 whitespace-pre-wrap ${m.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-gray-800 border dark:border-gray-700'}`}>
                {m.role === 'assistant' ? (
 <div className="markdown-content">
  <ReactMarkdown
    remarkPlugins={[remarkGfm]}
    components={{
      code({ inline, className, children, ...props }) {
        // Identify the programming language from Markdown
        const match = /language-(\w+)/.exec(className || '');
        const code = String(children).replace(/\n$/, '');

        // Render inline code normally
        if (inline) {
          return (
            <code className={className} {...props}>
              {children}
            </code>
          );
        }

        // Render a formatted code block
        return (
          <div className="code-container">
            <div className="code-header">
              <span>{match ? match[1] : 'Code'}</span>

              <button
                type="button"
                onClick={() => navigator.clipboard.writeText(code)}
                className="copy-button"
              >
                Copy
              </button>
            </div>

            <SyntaxHighlighter
              language={match ? match[1] : 'text'}
              style={oneDark}
              PreTag="div"
              customStyle={{
                margin: 0,
                borderRadius: '0 0 8px 8px',
              }}
            >
              {code}
            </SyntaxHighlighter>
          </div>
        );
      },
    }}
  >
    {m.content}
  </ReactMarkdown>
</div>
) : (
  m.content
)}
                {m.role === 'assistant' && (
                  <div className="mt-1 text-sm space-x-2">
                    <button onClick={() => rate(m, 1)} className={m.rating === 1 ? '' : 'opacity-40'}>👍</button>
                    <button onClick={() => rate(m, -1)} className={m.rating === -1 ? '' : 'opacity-40'}>👎</button>
                  </div>
                )}
              </div>
            </div>
          ))}
          {loading && <div className="text-gray-400 animate-pulse">{user.settings.botName} is typing…</div>}
          {error && <div className="text-red-500">{error}</div>}
          <div ref={bottomRef} />
        </div>

        <form onSubmit={send} className="p-3 border-t dark:border-gray-700 flex gap-2">
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a message…" maxLength={2000}
            className="flex-1 border rounded-lg px-3 py-2 dark:bg-gray-800 dark:border-gray-600" />
          <button disabled={loading} className="bg-indigo-600 text-white px-5 rounded-lg disabled:opacity-50">Send</button>
        </form>
      </main>
    </div>
  );
}

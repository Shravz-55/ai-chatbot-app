// Sign up, log in, and personalization settings
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');

// Creates a 7-day login token containing the user's id
const makeToken = (user) => jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });

// Hides the password hash before sending a user to the browser
const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role, settings: u.settings });

// POST /api/auth/signup
router.post('/signup', async (req, res) => {
  const { name, email, password } = req.body;
  // Basic input validation
  if (!name || !email || !password || password.length < 6)
    return res.status(400).json({ error: 'Name, email and a password of 6+ characters are required' });
  if (await User.findOne({ email: email.toLowerCase() }))
    return res.status(409).json({ error: 'Email already registered' });

  const user = await User.create({
    name, email,
    password: await bcrypt.hash(password, 10),                       // hash the password
    role: email.toLowerCase() === (process.env.ADMIN_EMAIL || '').toLowerCase() ? 'admin' : 'user',
  });
  res.json({ token: makeToken(user), user: publicUser(user) });
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const user = await User.findOne({ email: (req.body.email || '').toLowerCase() });
  if (!user || !(await bcrypt.compare(req.body.password || '', user.password)))
    return res.status(401).json({ error: 'Wrong email or password' });
  res.json({ token: makeToken(user), user: publicUser(user) });
});

// GET /api/auth/me  -> current user (used to restore a session)
router.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

// PUT /api/auth/settings  -> save chatbot name / theme
router.put('/settings', requireAuth, async (req, res) => {
  const { botName, theme } = req.body;
  if (botName) req.user.settings.botName = botName.slice(0, 30);
  if (['light', 'dark'].includes(theme)) req.user.settings.theme = theme;
  await req.user.save();
  res.json({ user: publicUser(req.user) });
});

module.exports = router;

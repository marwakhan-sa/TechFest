const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const env = require('./config/env');

const app = express();

app.set('trust proxy', 1); // Render/Vercel sit behind a proxy
app.use(helmet());
app.use(
  cors({
    origin(origin, cb) {
      // allow same-origin / curl (no Origin header) and the configured frontends
      if (!origin || env.clientOrigins.includes(origin)) return cb(null, true);
      cb(null, false);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '50kb' }));
app.use(cookieParser());
app.use('/api', (req,res,next) => {
  res.set('Cache-Control', 'no-store');
  // Cookie-backed mutations must not accept requests from untrusted browser origins.
  const origin = req.get('Origin');
  if (!['GET','HEAD','OPTIONS'].includes(req.method) && origin && !env.clientOrigins.includes(origin)) {
    return res.status(403).json({ message: 'Untrusted request origin.' });
  }
  next();
});

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api', require('./routes/finalRoutes'));
app.use('/api', require('./routes/registrationRoutes'));
app.use('/api', require('./routes/festivalRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));

app.use('/api', (_req, res) => res.status(404).json({ message: 'Endpoint not found.' }));

// In production, optionally serve the built React app on the same HTTPS origin.
const path = require('path');
const fs = require('fs');
const dist = path.resolve(__dirname, '../client/dist');
if (fs.existsSync(path.join(dist, 'index.html'))) {
  app.use(express.static(dist));
  app.get('*', (_req,res) => res.sendFile(path.join(dist,'index.html')));
}

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Malformed JSON body.' });
  if (err.name === 'ValidationError') {
    const fields = {};
    for (const [k, e] of Object.entries(err.errors)) fields[k] = e.message;
    return res.status(400).json({ message: 'Validation failed.', fields });
  }
  if (err.code === 11000) return res.status(409).json({message:'A record with that unique identifier already exists.'});
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    message: status >= 500 ? 'Something went wrong on the server.' : err.message,
    ...(err.fields && { fields: err.fields }),
  });
});

module.exports = app;

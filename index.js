const express = require('express');
const mongoose = require('mongoose');

const app = express();
app.use(express.json());

const MONGODB_URI = 'mongodb+srv://20225172:20225172@cluster0.0yzk1rw.mongodb.net/?appName=Cluster0';

mongoose
  .connect(MONGODB_URI)
  .then(() => console.log('MongoDB connected'))
  .catch((err) => {
    console.error('MongoDB connect error:', err.message);
    process.exit(1);
  });

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true },
  },
  { timestamps: true, collection: "cuong.dm225172"}
);
const User = mongoose.model('User', userSchema);

const isObjectId = (id) => /^[0-9a-fA-F]{24}$/.test(id);

//create
app.post('/api/users', async (req, res, next) => {
  try {
    const { name, email } = req.body || {};
    if (!name || !email) return res.status(400).json({ error: 'BAD_REQUEST', message: 'name & email are required' });

    const user = await User.create({ name, email });
    res.status(201).json({ data: user });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({ error: 'DUPLICATE_EMAIL', message: 'Email already exists' });
    }
    next(err);
  }
});

// read
app.get('/api/users', async (req, res, next) => {
  try {
    const users = await User.find().sort('-createdAt').lean();
    res.json({ data: users });
  } catch (err) {
    next(err);
  }
});

//read one through user id
app.get('/api/users/:id', async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return res.status(400).json({ error: 'INVALID_ID' });
    const user = await User.findById(req.params.id).lean();
    if (!user) return res.status(404).json({ error: 'NOT_FOUND', message: 'User not found' });
    res.json({ data: user });
  } catch (err) {
    next(err);
  }
});

// update
app.patch('/api/users/:id', async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return res.status(400).json({ error: 'INVALID_ID' });
    const { name, email } = req.body || {};
    if (!name && !email) return res.status(400).json({ error: 'BAD_REQUEST', message: 'Nothing to update' });

    const user = await User.findOneAndUpdate(
      { _id: req.params.id },
      { $set: { ...(name && { name }), ...(email && { email }) } },
      { new: true, runValidators: true }
    ).lean();

    if (!user) return res.status(404).json({ error: 'NOT_FOUND', message: 'User not found' });
    res.json({ data: user });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({ error: 'DUPLICATE_EMAIL', message: 'Email already exists' });
    }
    next(err);
  }
});

// delete
app.delete('/api/users/:id', async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return res.status(400).json({ error: 'INVALID_ID' });
    const del = await User.findByIdAndDelete(req.params.id).lean();
    if (!del) return res.status(404).json({ error: 'NOT_FOUND', message: 'User not found' });
    res.json({ message: 'Deleted' });
  } catch (err) {
    next(err);
  }
});

app.use((req, res) => res.status(404).json({ error: 'NOT_FOUND', path: req.originalUrl }));

app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({ error: 'INTERNAL_ERROR', message: err.message || 'Something went wrong' });
});

const PORT = 5000;
app.listen(PORT, () => console.log(`http://localhost:${PORT}`));

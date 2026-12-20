import mongoose from 'mongoose';
import { Application, STATUSES } from '../models/Application.js';
import { AppError } from '../utils/AppError.js';

const SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  company: { company: 1, createdAt: -1 },
  followUp: { followUpDate: 1, createdAt: -1 },
};

// Escape user input before putting it in a RegExp (prevents regex injection / ReDoS)
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Every query is scoped to the logged-in user, so users can't see each other's data. */
async function findOwned(id, userId) {
  if (!mongoose.isValidObjectId(id)) throw new AppError(400, 'Invalid application id');
  const app = await Application.findOne({ _id: id, user: userId });
  // 404 (not 403) for other users' records, so ids can't be probed
  if (!app) throw new AppError(404, 'Application not found');
  return app;
}

export async function listApplications(req, res) {
  const { status, search, sort, page, limit } = req.validated.query;

  const filter = { user: req.userId };
  if (status) filter.status = status;
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ company: rx }, { role: rx }, { location: rx }];
  }

  const [items, total] = await Promise.all([
    Application.find(filter)
      .sort(SORTS[sort])
      .skip((page - 1) * limit)
      .limit(limit),
    Application.countDocuments(filter),
  ]);

  res.json({
    items,
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
  });
}

export async function getApplication(req, res) {
  const app = await findOwned(req.params.id, req.userId);
  res.json(app);
}

export async function createApplication(req, res) {
  const app = await Application.create({ ...req.validated.body, user: req.userId });
  res.status(201).json(app);
}

export async function updateApplication(req, res) {
  const app = await findOwned(req.params.id, req.userId);
  Object.assign(app, req.validated.body);
  await app.save();
  res.json(app);
}

export async function deleteApplication(req, res) {
  const app = await findOwned(req.params.id, req.userId);
  await app.deleteOne();
  res.status(204).end();
}

export async function getStats(req, res) {
  const userId = new mongoose.Types.ObjectId(req.userId);
  // Date inputs are stored as UTC midnight, so compare from the start of
  // today (UTC); otherwise a follow-up due today would already be "past"
  const now = new Date();
  const startOfToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const inAWeek = new Date(startOfToday.getTime() + 8 * 24 * 60 * 60 * 1000);

  const [byStatus, upcomingFollowUps] = await Promise.all([
    Application.aggregate([
      { $match: { user: userId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Application.find({
      user: userId,
      followUpDate: { $gte: startOfToday, $lt: inAWeek },
      status: { $nin: ['rejected', 'offer'] },
    })
      .sort({ followUpDate: 1 })
      .limit(5)
      .select('company role followUpDate status'),
  ]);

  // Always return every status, including zeros, so the UI doesn't have to fill gaps
  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  for (const { _id, count } of byStatus) counts[_id] = count;
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  res.json({ total, counts, upcomingFollowUps });
}

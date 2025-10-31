const { DailyActivity } = require("../models");

function normalizeDate(d) {
  const dt = d ? new Date(d) : new Date();
  return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
}

module.exports = {
  async upsertActivity(req, res) {
    try {
      const userId = req.user?._id;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const date = normalizeDate(req.body.date);
      const { steps, caloriesBurned, workoutMinutes, waterMl } = req.body;
      const set = { user: userId, date };
      if (steps != null) set.steps = steps;
      if (caloriesBurned != null) set.caloriesBurned = caloriesBurned;
      if (workoutMinutes != null) set.workoutMinutes = workoutMinutes;
      if (waterMl != null) set.waterMl = waterMl;
      const doc = await DailyActivity.findOneAndUpdate(
        { user: userId, date },
        { $set: set },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      res.json(doc);
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  },

  async getToday(req, res) {
    try {
      const userId = req.user?._id;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const date = normalizeDate();
      const doc = await DailyActivity.findOne({ user: userId, date });
      res.json(doc || { user: userId, date, steps: 0, caloriesBurned: 0, workoutMinutes: 0, waterMl: 0 });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  },

  async getRange(req, res) {
    try {
      const userId = req.user?._id;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const from = normalizeDate(req.query.from);
      const to = normalizeDate(req.query.to);
      const docs = await DailyActivity.find({ user: userId, date: { $gte: from, $lte: to } }).sort({ date: 1 });
      res.json(docs);
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  },
};

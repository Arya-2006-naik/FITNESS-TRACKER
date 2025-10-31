const { Schema, model } = require("mongoose");

const DailyActivitySchema = new Schema({
  user: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  date: {
    type: Date,
    required: true,
  },
  steps: { type: Number, default: 0, min: 0 },
  caloriesBurned: { type: Number, default: 0, min: 0 },
  caloriesActive: { type: Number, default: 0, min: 0 },
  workoutMinutes: { type: Number, default: 0, min: 0 },
  waterMl: { type: Number, default: 0, min: 0 },
}, { timestamps: true });

DailyActivitySchema.index({ user: 1, date: 1 }, { unique: true });

const DailyActivity = model("DailyActivity", DailyActivitySchema);
module.exports = DailyActivity;

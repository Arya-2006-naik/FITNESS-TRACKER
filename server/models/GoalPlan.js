const { Schema, model } = require("mongoose");

const GoalPlanSchema = new Schema({
  user: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  goal: {
    type: String,
    enum: ["lose", "gain", "maintain"],
    required: true,
  },
  durationDays: {
    type: Number,
    required: true,
    min: 1,
    max: 365,
  },
  startDate: {
    type: Date,
    default: Date.now,
  },
  targetWeightKg: {
    type: Number,
  },
}, { timestamps: true });

GoalPlanSchema.index({ user: 1, startDate: -1 });

const GoalPlan = model("GoalPlan", GoalPlanSchema);
module.exports = GoalPlan;

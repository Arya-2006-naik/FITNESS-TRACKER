const { GoalPlan, User } = require("../models");

function bmr({ sex = "male", weightKg = 70, heightCm = 170, age = 30 }) {
  if (sex === "female") return 10 * weightKg + 6.25 * heightCm - 5 * age - 161;
  return 10 * weightKg + 6.25 * heightCm - 5 * age + 5;
}

function tdee(bmrValue, activityLevel = "sedentary") {
  const mult = {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    active: 1.725,
    very_active: 1.9,
  }[activityLevel] || 1.2;
  return bmrValue * mult;
}

function calorieTarget(goal, tdeeValue) {
  if (goal === "lose") return Math.max(1200, Math.round(tdeeValue - 500));
  if (goal === "gain") return Math.round(tdeeValue + 300);
  return Math.round(tdeeValue);
}

function waterTargetMl(weightKg, workoutMinutes) {
  const base = Math.round((weightKg || 70) * 35);
  const extra = Math.floor((workoutMinutes || 0) / 30) * 500;
  return base + extra;
}

function splitMeals(totalCalories) {
  const parts = [0.25, 0.1, 0.35, 0.1, 0.2];
  return parts.map(p => Math.round(totalCalories * p));
}

function foodsForGoal(goal) {
  if (goal === "lose") {
    return {
      eat: ["lean protein", "vegetables", "whole grains", "legumes", "healthy fats"],
      avoid: ["sugary drinks", "fried foods", "ultra-processed snacks", "excess refined carbs"],
    };
  }
  if (goal === "gain") {
    return {
      eat: ["rice/whole grains", "potatoes", "dairy", "nuts", "nut butters", "oily fish", "eggs"],
      avoid: ["low-calorie junk", "excess sugar without protein"],
    };
  }
  return {
    eat: ["balanced plate", "protein", "veggies", "whole grains", "healthy fats"],
    avoid: ["excess sugar", "ultra-processed foods"],
  };
}

function generateDailySchedule(goal, totalCalories) {
  const [breakfastKcal, snack1Kcal, lunchKcal, snack2Kcal, dinnerKcal] = splitMeals(totalCalories);
  const f = foodsForGoal(goal);
  return [
    { name: "breakfast", kcal: breakfastKcal, suggestions: f.eat },
    { name: "snack_am", kcal: snack1Kcal, suggestions: f.eat },
    { name: "lunch", kcal: lunchKcal, suggestions: f.eat },
    { name: "snack_pm", kcal: snack2Kcal, suggestions: f.eat },
    { name: "dinner", kcal: dinnerKcal, suggestions: f.eat },
    { name: "avoid", items: f.avoid },
  ];
}

module.exports = {
  async upsertGoal(req, res) {
    try {
      const userId = req.user?._id;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const { goal, durationDays, startDate, targetWeightKg, profile } = req.body;
      if (!goal || !durationDays) return res.status(400).json({ message: "goal and durationDays required" });
      // Optionally persist profile details to the User document
      if (profile && typeof profile === 'object') {
        const patch = {};
        if (profile.age != null) patch.age = profile.age;
        if (profile.sex) patch.sex = profile.sex;
        if (profile.heightCm != null) patch.heightCm = profile.heightCm;
        if (profile.weightKg != null) patch.weightKg = profile.weightKg;
        if (profile.activityLevel) patch.activityLevel = profile.activityLevel;
        if (Object.keys(patch).length) await User.updateOne({ _id: userId }, { $set: patch });
      }
      const plan = await GoalPlan.findOneAndUpdate(
        { user: userId, startDate: startDate ? new Date(startDate) : { $lte: new Date() } },
        { user: userId, goal, durationDays, startDate: startDate ? new Date(startDate) : new Date(), targetWeightKg },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      res.json(plan);
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  },

  async getCurrentGoal(req, res) {
    try {
      const userId = req.user?._id;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const plan = await GoalPlan.findOne({ user: userId }).sort({ startDate: -1 });
      if (!plan) return res.status(404).json({ message: "No active goal" });
      res.json(plan);
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  },

  async getDietPlan(req, res) {
    try {
      const userId = req.user?._id;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const plan = await GoalPlan.findOne({ user: userId }).sort({ startDate: -1 });
      if (!plan) return res.status(404).json({ message: "No active goal" });
      const user = await User.findById(userId).lean();
      const b = bmr(user || {});
      const td = tdee(b, user?.activityLevel);
      const target = calorieTarget(plan.goal, td);
      const days = plan.durationDays;
      const start = new Date(plan.startDate);
      const schedule = [];
      const foods = foodsForGoal(plan.goal);
      const timeMap = {
        breakfast: '08:00',
        snack_am: '11:00',
        lunch: '13:30',
        snack_pm: '16:30',
        dinner: '20:00',
      };
      // Template day (same meals/times applied across days)
      const templateDefs = generateDailySchedule(plan.goal, target);
      const templateMeals = templateDefs
        .filter(m => m.name !== 'avoid')
        .map(m => ({ time: timeMap[m.name] || '', name: m.name, calories: m.kcal }));
      const templateWater = waterTargetMl(user?.weightKg, 30);
      for (let i = 0; i < days; i++) {
        const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
        const mealDefs = generateDailySchedule(plan.goal, target);
        const meals = mealDefs
          .filter(m => m.name !== 'avoid')
          .map(m => ({ time: timeMap[m.name] || '', name: m.name, calories: m.kcal }));
        const waterMl = waterTargetMl(user?.weightKg, 30);
        schedule.push({ date, waterMl, meals });
      }
      res.json({
        goal: plan.goal,
        durationDays: days,
        startDate: plan.startDate,
        kcalTarget: target,
        eat: foods.eat,
        avoid: foods.avoid,
        templateDay: { waterMl: templateWater, meals: templateMeals },
        days: schedule,
      });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  },
};

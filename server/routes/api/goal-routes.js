const router = require("express").Router();
const { upsertGoal, getCurrentGoal, getDietPlan } = require("../../controllers/goal-controller");
const { authMiddleware } = require("../../utils/auth");

router.post("/", authMiddleware, upsertGoal);
router.get("/current", authMiddleware, getCurrentGoal);
router.get("/diet-plan", authMiddleware, getDietPlan);

module.exports = router;

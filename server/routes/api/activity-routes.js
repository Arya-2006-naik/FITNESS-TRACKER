const router = require("express").Router();
const { upsertActivity, getToday, getRange } = require("../../controllers/activity-controller");
const { authMiddleware } = require("../../utils/auth");

router.post("/", authMiddleware, upsertActivity);
router.get("/today", authMiddleware, getToday);
router.get("/range", authMiddleware, getRange);

module.exports = router;

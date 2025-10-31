const router = require("express").Router();
const userRoutes = require("./user-routes");
const goalRoutes = require("./goal-routes");
const activityRoutes = require("./activity-routes");
const fitRoutes = require("./fit-routes");

router.use("/user", userRoutes);
router.use("/goal", goalRoutes);
router.use("/activity", activityRoutes);
router.use("/fit", fitRoutes);

module.exports = router;

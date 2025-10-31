const router = require("express").Router();
const { authMiddleware } = require("../../utils/auth");
const { authUrl, callback, sync } = require("../../controllers/fit-controller");

router.get("/auth-url", authMiddleware, authUrl);
router.get("/callback", callback);
router.post("/sync", authMiddleware, sync);

module.exports = router;

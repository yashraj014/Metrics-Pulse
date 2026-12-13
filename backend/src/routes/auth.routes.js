const express = require("express");
const authController = require("../controllers/auth.controller");
const { authenticateUser } = require("../middleware/auth.middleware");
const router = express.Router();

router.post("/register", authController.registerUser);
router.post("/login", authController.loginUser);
router.get("/me", authenticateUser, authController.getCurrentUser);
router.put("/profile", authenticateUser, authController.updateProfile);

module.exports = router;

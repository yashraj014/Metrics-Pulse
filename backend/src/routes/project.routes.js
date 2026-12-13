const express = require("express");
const projectController = require("../controllers/project.controller");
const { authenticateUser } = require('../middleware/auth.middleware');

const router = express.Router();

router.post("/", authenticateUser, projectController.createProject);
router.get("/", authenticateUser, projectController.getProjects);
router.get("/:projectId", authenticateUser, projectController.getProjectById);
router.patch("/:projectId", authenticateUser, projectController.updateProject);
router.put("/:projectId", authenticateUser, projectController.updateProject);
router.delete("/:projectId", authenticateUser, projectController.deleteProject);

module.exports = router;

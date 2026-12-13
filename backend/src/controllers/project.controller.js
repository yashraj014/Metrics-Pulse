const projectService = require("../services/project.service");

async function createProject(req, res) {
    try {
        const { name, description } = req.body;
        const userId = req.user.userId;

        const project = await projectService.createProject(
            userId,
            name,
            description
        );

        return res.status(201).json({
            message: "Successfully created project",
            project,
        });
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || "Something went wrong",
        });
    }
}

async function getProjectById(req, res) {
    try {
        const { projectId } = req.params;
        const userId = req.user.userId;

        const project = await projectService.getProjectById(projectId, userId);
        return res.status(200).json({
            project,
        });
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || "Something went wrong",
        });
    }
}

async function getProjects(req, res) {
    try {
        const userId = req.user.userId;
        const projects = await projectService.getProjectsByUserId(userId);

        return res.status(200).json({
            projects,
        });
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || "Something went wrong",
        });
    }
}

async function updateProject(req, res) {
    try {
        const { projectId } = req.params;
        const userId = req.user.userId;
        const { name, description } = req.body;

        const project = await projectService.updateProject(
            projectId,
            userId,
            name,
            description
        );

        return res.status(200).json({
            message: "Project updated successfully",
            project,
        });
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || "Something went wrong",
        });
    }
}

async function deleteProject(req, res) {
    try {
        const { projectId } = req.params;
        const userId = req.user.userId;

        await projectService.deleteProject(projectId, userId);

        return res.status(200).json({
            message: "Project deleted successfully",
        });
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || "Something went wrong",
        });
    }
}

module.exports = {
    createProject,
    getProjectById,
    getProjects,
    updateProject,
    deleteProject,
};

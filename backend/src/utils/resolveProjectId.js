const projectService = require("../services/project.service");

/**
 * Resolves projectId from either URL params (:projectId or :id)
 * or API key middleware (req.projectId), and enforces user ownership
 * when authenticated via JWT.
 */
async function resolveProjectId(req) {
    const projectId = req.params.projectId || req.params.id || req.projectId;
    if (!projectId) {
        const error = new Error("Project ID is required");
        error.statusCode = 400;
        throw error;
    }

    if (req.user?.userId) {
        await projectService.getProjectById(projectId, req.user.userId);
    }

    return projectId;
}

module.exports = { resolveProjectId };

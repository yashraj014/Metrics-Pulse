const projectRepository = require("../repositories/project.repository");

async function createProject(userId, name, description) {
    if (!name || name.trim().length === 0) {
        const error = new Error("Project name is required");
        error.statusCode = 400;
        throw error;
    }

    const project = await projectRepository.createProject(
        userId,
        name.trim(),
        description ? description.trim() : null
    );

    return project;
}

async function getProjectById(projectId, userId) {
    const project = await projectRepository.getProjectById(projectId, userId);

    if (!project) {
        const error = new Error("Project not found");
        error.statusCode = 404;
        throw error;
    }

    return project;
}

async function getProjectsByUserId(userId) {
    const projects = await projectRepository.getProjectsByUserId(userId);
    return projects;
}

async function updateProject(projectId, userId, name, description) {
    // First verify project exists and is owned by user
    await getProjectById(projectId, userId);

    if (name !== undefined && name.trim().length === 0) {
        const error = new Error("Project name cannot be empty");
        error.statusCode = 400;
        throw error;
    }

    const updated = await projectRepository.updateProject(
        projectId,
        userId,
        name ? name.trim() : null,
        description !== undefined ? (description ? description.trim() : null) : null
    );

    return updated;
}

async function deleteProject(projectId, userId) {
    // Verify ownership
    await getProjectById(projectId, userId);

    const deleted = await projectRepository.deleteProject(projectId, userId);
    return deleted;
}

module.exports = {
    createProject,
    getProjectById,
    getProjectsByUserId,
    updateProject,
    deleteProject,
};

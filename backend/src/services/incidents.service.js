const {
    createIncident,
    getOpenIncident,
    getOpenIncidentForAnomaly,
    acknowledgeIncident,
    resolveIncident,
    resolveIncidentById,
    getIncidentById,
    getIncidentsByProjectId
} = require('../repositories/incidents.repository');
const {
    getProjectById
} = require('./project.service');

async function createIncidentService(projectId, alertIdOrData) {
    const incident = await createIncident(
        projectId,
        alertIdOrData
    );

    return incident;
}

async function createIncidentIfNeeded(projectId, alertIdOrData) {
    let existingIncident = null;

    if (typeof alertIdOrData === 'object' && alertIdOrData !== null) {
        if (alertIdOrData.alertId) {
            existingIncident = await getOpenIncident(projectId, alertIdOrData.alertId);
        } else if (alertIdOrData.metric) {
            existingIncident = await getOpenIncidentForAnomaly(
                projectId,
                alertIdOrData.metric,
                alertIdOrData.endpoint
            );
        }
    } else {
        existingIncident = await getOpenIncident(projectId, alertIdOrData);
    }

    if (existingIncident) {
        return existingIncident;
    }

    const incident = await createIncident(
        projectId,
        alertIdOrData
    );

    return incident;
}

async function resolveIncidentIfNeeded(projectId, alertId) {
    const existingIncident = await getOpenIncident(
        projectId,
        alertId
    );

    if (!existingIncident) {
        return null;
    }

    return await resolveIncident(
        projectId,
        alertId
    );
}

async function acknowledgeIncidentService(projectId, incidentId, userId) {
    await getProjectById(projectId, userId);

    const incident = await getIncidentById(projectId, incidentId);
    if (!incident) {
        const error = new Error('Incident not found');
        error.statusCode = 404;
        throw error;
    }

    if (incident.status === 'resolved') {
        const error = new Error('Cannot acknowledge a resolved incident');
        error.statusCode = 400;
        throw error;
    }

    const acknowledged = await acknowledgeIncident(projectId, incidentId);
    return acknowledged || incident;
}

async function resolveIncidentByIdService(projectId, incidentId, userId) {
    await getProjectById(projectId, userId);

    const incident = await getIncidentById(projectId, incidentId);
    if (!incident) {
        const error = new Error('Incident not found');
        error.statusCode = 404;
        throw error;
    }

    const resolved = await resolveIncidentById(projectId, incidentId);
    return resolved || incident;
}

async function getIncidentsByProjectIdService(
    projectId,
    userId,
    options = {}
) {
    await getProjectById(projectId, userId);

    const status = typeof options === 'string' ? options : options.status;
    const severity = typeof options === 'object' ? options.severity : undefined;
    const limit = typeof options === 'object' ? options.limit : undefined;
    const offset = typeof options === 'object' ? options.offset : undefined;

    const validStatuses = ['open', 'acknowledged', 'resolved'];
    if (status !== undefined && status !== null && !validStatuses.includes(status)) {
        const error = new Error(
            `Invalid status. Status must be one of: ${validStatuses.join(', ')}.`
        );
        error.statusCode = 400;
        throw error;
    }

    return await getIncidentsByProjectId(projectId, { status, severity, limit, offset });
}

async function getIncidentByIdService(
    projectId,
    incidentId,
    userId
) {
    await getProjectById(projectId, userId);

    const incident = await getIncidentById(
        projectId,
        incidentId
    );

    if (!incident) {
        const error = new Error('Incident not found');
        error.statusCode = 404;
        throw error;
    }

    return incident;
}

module.exports = {
    createIncidentService,
    createIncidentIfNeeded,
    resolveIncidentIfNeeded,
    acknowledgeIncidentService,
    resolveIncidentByIdService,
    getIncidentsByProjectIdService,
    getIncidentByIdService,
};

const ingestService = require("../services/ingest.service");
const { touchApiKeyUsage } = require("../services/apiKey.service");

async function ingestEvent(req, res) {
    try {
        const event = await ingestService.ingestEvent(
            req.projectId,
            req.body
        );

        // Asynchronously update last_used_at on the API key
        if (req.apiKey?.id) {
            touchApiKeyUsage(req.apiKey.id);
        }

        return res.status(201).json({
            message: "Event ingested successfully",
            event,
        });
    } catch (error) {
        console.error("Ingest event error:", error);

        return res.status(error.statusCode || 500).json({
            message: error.message || "Something went wrong",
        });
    }
}

module.exports = {
    ingestEvent,
};

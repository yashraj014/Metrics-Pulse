const express = require("express");

const ingestController = require("../controllers/ingest.controller");
const {
    authenticateApiKey,
} = require("../middleware/apiKey.middleware");

const router = express.Router();

router.post(
    "/ingest",
    authenticateApiKey,
    ingestController.ingestEvent
);

module.exports = router;
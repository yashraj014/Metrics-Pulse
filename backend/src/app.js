const express = require("express");
const authRoutes = require('./routes/auth.routes')
const projectRoutes = require('./routes/project.routes')
const apiKeyRoutes = require('./routes/apiKey.routes');
const ingestRoutes = require("./routes/ingest.routes");
const eventRoutes = require('./routes/event.routes')
const app = express();

app.use(express.json());
app.use('/api/auth',authRoutes);
app.use('/api/projects',projectRoutes);
app.use('/api/',apiKeyRoutes);
app.use("/api/v1", ingestRoutes);
app.use('/api/v1',eventRoutes);

app.get("/health",(req,res)=>{
    res.status(200).json({
        status: "OK"
    });
});

module.exports = app;
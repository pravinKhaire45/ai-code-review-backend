import "dotenv/config";
import express, { Request, Response } from "express";
import cors from "cors";
import { connectDB } from "./config/db.js";
import webhookRoutes from "./routes/webhookRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import repoRoutes from "./routes/repoRoutes.js";
import prRoutes from "./routes/prRoutes.js";
import reviewRoutes from "./routes/reviewRoutes.js";
import historyRoutes from "./routes/historyRoutes.js";

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());
app.use("/api/webhook", webhookRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/repos", repoRoutes);
app.use("/api/pulls", prRoutes);
app.use("/api/review", reviewRoutes);
app.use("/api/history", historyRoutes);
// Health Route
app.get("/api/health", (req: Request, res: Response) => {
    res.status(200).json({
        success: true,
        message: "AI Code Review Assistant Backend Running"
    });
});

const PORT = process.env.PORT || 5000;

// Start Server
connectDB().then(() => {
    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
});
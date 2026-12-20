import "dotenv/config";
import express from "express";
import cors from "cors";
import connectDB from "./config/connectDb.js";
import { createCorsOptions } from "./config/cors.js";
import cookieParser from "cookie-parser";
import authRouter from "./routes/auth.routes.js";
import platformRouter from "./routes/platform.routes.js";
import predictionRouter from "./routes/prediction.routes.js";
import contestReminderRouter from "./routes/contest-reminder.routes.js";
import { startContestReminderScheduler } from "./services/contest-reminder-scheduler.service.js";

const app = express();

// Middleware
app.use(cookieParser());
app.use(cors(createCorsOptions()));
app.use(express.json());

// Routes
app.use('/api/auth', authRouter);
app.use('/api/platforms', platformRouter);
app.use('/api/predictions', predictionRouter);
app.use('/api/contest-reminders', contestReminderRouter);

// Health check
app.get('/api/health', (req, res) => {
  res.status(200).json({ success: true, message: "Server is running" });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({
    success: false,
    message: "Internal server error",
    error: process.env.NODE_ENV === "development" ? err.message : undefined,
  });
});

const PORT = process.env.PORT || 5000;

// Connect to database before accepting requests.
connectDB()
  .then(() => {
    startContestReminderScheduler();
    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  })
  .catch(() => {
    process.exitCode = 1;
  });
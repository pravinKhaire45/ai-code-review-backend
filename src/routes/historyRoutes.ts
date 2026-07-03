import express from "express";
import { getReviewHistory } from "../controllers/historyController.js";

const router = express.Router();

router.get("/", getReviewHistory);

export default router;
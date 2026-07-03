import express from "express";
import { fetchPRDiff, commitSuggestion, fetchCommitReview } from "../controllers/reviewController.js";

const router = express.Router();

router.get("/:githubId/:owner/:repo/:pullNumber", fetchPRDiff);
router.post("/commit", commitSuggestion);
router.get("/commit/:githubId/:owner/:repo/:sha", fetchCommitReview);


export default router;
import express from "express";
import { fetchPullRequests, mergePullRequest, fetchPRCommits, fetchRepoContents } from "../controllers/prController.js";

const router = express.Router();

router.get("/:githubId/:owner/:repo", fetchPullRequests);
router.post("/merge", mergePullRequest);
router.get("/:githubId/:owner/:repo/:pullNumber/commits", fetchPRCommits);
router.get("/:githubId/:owner/:repo/contents", fetchRepoContents);


export default router;
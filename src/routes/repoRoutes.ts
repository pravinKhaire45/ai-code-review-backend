import express from "express";
import { fetchRepositories } from "../controllers/repoController.js";

const router = express.Router();

router.get("/:githubId", fetchRepositories);

export default router;
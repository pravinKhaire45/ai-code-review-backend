import { Request, Response } from "express";
import Repository from "../models/Repository.js";
import PullRequest from "../models/PullRequest.js";

export const githubWebhookHandler = async (req: Request, res: Response) => {
    try {
        const payload = req.body;

        const action = payload.action;

        if (action !== "opened") {
            return res.status(200).json({
                message: `Ignored action: ${action}`
            });
        }

        const repoData = payload.repository;
        const prData = payload.pull_request;

        let repo = await Repository.findOne({
            githubRepoId: repoData.id.toString()
        });

        if (!repo) {
            repo = await Repository.create({
                name: repoData.name,
                owner: repoData.owner.login,
                githubRepoId: repoData.id.toString()
            });
        }

        const pullRequest = await PullRequest.create({
            repositoryId: repo._id,
            prNumber: prData.number,
            title: prData.title,
            author: prData.user.login,
            status: "OPEN"
        });

        return res.status(200).json({
            success: true,
            message: "PR received successfully",
            pullRequest
        });
    } catch (error) {
        console.error("Webhook Error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error"
        });
    }
};
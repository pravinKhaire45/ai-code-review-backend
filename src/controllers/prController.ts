import { Request, Response } from "express";
import axios from "axios";
import User from "../models/User.js";

export const fetchPullRequests = async (req: Request, res: Response) => {
    try {
        const { githubId, owner, repo } = req.params;

        const user = await User.findOne({ githubId });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        const response = await axios.get(
            `https://api.github.com/repos/${owner}/${repo}/pulls`,
            {
                headers: {
                    Authorization: `Bearer ${user.githubToken}`,
                    Accept: "application/vnd.github+json"
                }
            }
        );

        res.status(200).json({
            success: true,
            pullRequests: response.data
        });

    } catch (error: any) {
        console.error("PR Fetch Error:", error.response?.data || error.message);

        res.status(500).json({
            success: false,
            message: "Failed to fetch pull requests"
        });
    }
};

export const mergePullRequest = async (req: Request, res: Response) => {
    try {
        const { githubId, owner, repo, pullNumber } = req.body;

        if (!githubId || !owner || !repo || !pullNumber) {
            return res.status(400).json({
                success: false,
                message: "Missing parameters: githubId, owner, repo, and pullNumber are required."
            });
        }

        const user = await User.findOne({ githubId });
        if (!user || !user.githubToken) {
            return res.status(404).json({
                success: false,
                message: "User or GitHub token not found"
            });
        }

        const response = await axios.put(
            `https://api.github.com/repos/${owner}/${repo}/pulls/${pullNumber}/merge`,
            {
                commit_title: `Merge pull request #${pullNumber} from AI Review Assistant`,
                commit_message: "Automated merging after successful AI Code Review verification."
            },
            {
                headers: {
                    Authorization: `Bearer ${user.githubToken}`,
                    Accept: "application/vnd.github+json"
                }
            }
        );

        return res.status(200).json({
            success: true,
            message: "Pull request merged successfully",
            mergeDetails: response.data
        });

    } catch (error: any) {
        console.error("Merge PR Error:", error.response?.data || error.message);
        return res.status(500).json({
            success: false,
            message: error.response?.data?.message || "Failed to merge pull request."
        });
    }
};

export const fetchPRCommits = async (req: Request, res: Response) => {
    try {
        const { githubId, owner, repo, pullNumber } = req.params;

        const user = await User.findOne({ githubId });
        if (!user || !user.githubToken) {
            return res.status(404).json({
                success: false,
                message: "User or GitHub token not found"
            });
        }

        const response = await axios.get(
            `https://api.github.com/repos/${owner}/${repo}/pulls/${pullNumber}/commits`,
            {
                headers: {
                    Authorization: `Bearer ${user.githubToken}`,
                    Accept: "application/vnd.github+json"
                }
            }
        );

        return res.status(200).json({
            success: true,
            commits: response.data
        });

    } catch (error: any) {
        console.error("Fetch PR Commits Error:", error.response?.data || error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch PR commits"
        });
    }
};

export const fetchRepoContents = async (req: Request, res: Response) => {
    try {
        const { githubId, owner, repo } = req.params;
        const path = req.query.path as string || "";

        const user = await User.findOne({ githubId });
        if (!user || !user.githubToken) {
            return res.status(404).json({
                success: false,
                message: "User or GitHub token not found"
            });
        }

        // Fetch directory contents from GitHub REST API
        const response = await axios.get(
            `https://api.github.com/repos/${owner}/${repo}/contents/${path}`,
            {
                headers: {
                    Authorization: `Bearer ${user.githubToken}`,
                    Accept: "application/vnd.github+json"
                }
            }
        );

        let resultData = response.data;
        // If it is a file contents, decode it!
        if (resultData && typeof resultData === "object" && !Array.isArray(resultData) && resultData.type === "file" && resultData.content) {
            const decoded = Buffer.from(resultData.content, "base64").toString("utf-8");
            return res.status(200).json({
                success: true,
                type: "file",
                name: resultData.name,
                path: resultData.path,
                size: resultData.size,
                content: decoded
            });
        }

        return res.status(200).json({
            success: true,
            type: "dir",
            contents: resultData
        });

    } catch (error: any) {
        console.error("Fetch Repo Contents Error:", error.response?.data || error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch repository contents"
        });
    }
};
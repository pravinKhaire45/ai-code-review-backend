import { Request, Response } from "express";
import axios from "axios";
import User from "../models/User.js";

export const fetchRepositories = async (req: Request, res: Response) => {
    try {
        const githubId = req.params.githubId;

        const user = await User.findOne({ githubId });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        const response = await axios.get("https://api.github.com/user/repos", {
            headers: {
                Authorization: `Bearer ${user.githubToken}`,
                Accept: "application/vnd.github+json"
            }
        });

        res.status(200).json({
            success: true,
            repositories: response.data
        });

    } catch (error: any) {
        console.error("Repo Fetch Error:", error.response?.data || error.message);

        res.status(500).json({
            success: false,
            message: "Failed to fetch repositories"
        });
    }
};
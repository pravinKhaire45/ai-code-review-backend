import { Request, Response } from "express";
import axios from "axios";
import User from "../models/User.js";

export const githubLogin = async (req: Request, res: Response) => {
    try {
        const clientId = process.env.GITHUB_CLIENT_ID;

        if (!clientId) {
            return res.status(500).json({
                success: false,
                message: "GitHub Client ID missing"
            });
        }

        const redirectUrl = `https://github.com/login/oauth/authorize?client_id=${clientId}&scope=repo`;

        res.redirect(redirectUrl);
    } catch (error) {
        console.error("GitHub Login Error:", error);

        res.status(500).json({
            success: false,
            message: "GitHub login failed"
        });
    }
};

export const githubCallback = async (req: Request, res: Response) => {
    try {
        const code = req.query.code;

        if (!code) {
            return res.status(400).json({
                success: false,
                message: "Authorization code missing"
            });
        }

        // Step 1: Exchange code for access token
        const tokenResponse = await axios.post(
            "https://github.com/login/oauth/access_token",
            {
                client_id: process.env.GITHUB_CLIENT_ID,
                client_secret: process.env.GITHUB_CLIENT_SECRET,
                code
            },
            {
                headers: {
                    Accept: "application/json"
                }
            }
        );

        const accessToken = tokenResponse.data.access_token;

        if (!accessToken) {
            return res.status(400).json({
                success: false,
                message: "Failed to get access token"
            });
        }

        // Step 2: Fetch GitHub user profile
        const userResponse = await axios.get("https://api.github.com/user", {
            headers: {
                Authorization: `Bearer ${accessToken}`,
                Accept: "application/vnd.github+json"
            }
        });

        const githubUser = userResponse.data;

        // Step 3: Check if user exists
        let user = await User.findOne({
            githubId: githubUser.id.toString()
        });

        if (!user) {
            user = await User.create({
                name: githubUser.name || githubUser.login,
                email: githubUser.email || `${githubUser.login}@github.com`,
                githubId: githubUser.id.toString(),
                avatarUrl: githubUser.avatar_url,
                githubToken: accessToken
            });
        } else {
            user.githubToken = accessToken;
            user.name = githubUser.name || githubUser.login;
            user.avatarUrl = githubUser.avatar_url;
            await user.save();
        }

        // Step 4: Redirect to the React App dashboard with session info in query parameters
        const frontendUrl = "http://localhost:5173";
        res.redirect(`${frontendUrl}/dashboard?githubId=${user.githubId}&username=${encodeURIComponent(user.name)}&avatarUrl=${encodeURIComponent(user.avatarUrl || '')}&email=${encodeURIComponent(user.email || '')}`);


    } catch (error: any) {
        console.error("GitHub Callback Error:", error.response?.data || error.message);

        res.status(500).json({
            success: false,
            message: "GitHub authentication failed"
        });
    }
};
import { Request, Response } from "express";
import axios from "axios";
import ts from "typescript";
import User from "../models/User.js";
import { analyzeCodeWithAI } from "../services/aiReviewService.js";
import Review from "../models/Review.js";

const isTextFile = (filename: string) => {
    const ext = filename.split(".").pop()?.toLowerCase();
    return ["js", "jsx", "ts", "tsx", "json", "html", "css", "md"].includes(ext || "");
};
export const fetchPRDiff = async (
    req: Request<{ githubId: string; owner: string; repo: string; pullNumber: string }>,
    res: Response
) => {
    try {
        const { githubId, owner, repo, pullNumber } = req.params;

        if (!githubId || !owner || !repo || !pullNumber) {
            return res.status(400).json({
                success: false,
                message: "Missing required parameters"
            });
        }

        const user = await User.findOne({ githubId });

        if (!user || !user.githubToken) {
            return res.status(404).json({
                success: false,
                message: "User or GitHub token not found"
            });
        }

        // Fetch PR Meta Details from GitHub
        const prDetailsResponse = await axios.get(
            `https://api.github.com/repos/${owner}/${repo}/pulls/${pullNumber}`,
            {
                headers: {
                    Authorization: `Bearer ${user.githubToken}`,
                    Accept: "application/vnd.github+json"
                }
            }
        );
        const prDetails = prDetailsResponse.data;
        const branch = prDetails.head.ref;
        const author = prDetails.user.login;
        const avatarUrl = prDetails.user.avatar_url;

        const githubResponse = await axios.get(
            `https://api.github.com/repos/${owner}/${repo}/pulls/${pullNumber}/files`,
            {
                headers: {
                    Authorization: `Bearer ${user.githubToken}`,
                    Accept: "application/vnd.github+json"
                }
            }
        );

        const files = githubResponse.data;

        if (!files || files.length === 0) {
            return res.status(200).json({
                success: true,
                message: "No changed files found",
                files: [],
                review: null
            });
        }

        // Programmatically parse and scan Javascript/Typescript files for syntax errors
        const syntaxErrors: any[] = [];
        for (const file of files) {
            if (file.status === "removed") continue;
            if (!isTextFile(file.filename)) continue;

            try {
                const fileContentRes = await axios.get(file.raw_url, {
                    headers: {
                        Authorization: `Bearer ${user.githubToken}`
                    },
                    responseType: "text"
                });
                const fileContent = typeof fileContentRes.data === "string"
                    ? fileContentRes.data
                    : JSON.stringify(fileContentRes.data);

                const ext = file.filename.split(".").pop()?.toLowerCase();
                if (["js", "jsx", "ts", "tsx"].includes(ext || "")) {
                    const sourceFile = ts.createSourceFile(
                        file.filename,
                        fileContent,
                        ts.ScriptTarget.Latest,
                        true
                    );
                    const diagnostics = (sourceFile as any).parseDiagnostics || [];
                    if (diagnostics.length > 0) {
                        diagnostics.forEach((diag: any) => {
                            const { line } = ts.getLineAndCharacterOfPosition(sourceFile, diag.start);
                            syntaxErrors.push({
                                id: `syntax-${file.filename}-${diag.start}`,
                                file: file.filename,
                                line: line + 1,
                                message: `[Syntax Error] ${ts.flattenDiagnosticMessageText(diag.messageText, "\n")}`,
                                severity: "high",
                                diffBefore: "",
                                diffAfter: ""
                            });
                        });
                    }
                }
            } catch (err: any) {
                console.error(`Failed to perform syntax check on ${file.filename}:`, err.message);
            }
        }

        const review = await analyzeCodeWithAI(
            `PR-${pullNumber}`,
            files
        );

        if (syntaxErrors.length > 0) {
            if (!review.qualityIssues) {
                review.qualityIssues = [];
            }
            review.qualityIssues = [...syntaxErrors, ...review.qualityIssues];
            review.score = Math.max(1, review.score - (syntaxErrors.length * 1.5));
        }

        const savedReview = await Review.create({
            githubId,
            repo,
            owner,
            prNumber: Number(pullNumber),
            review,
            score: review.score,
            branch,
            author,
            avatarUrl
        });

        return res.status(200).json({
            success: true,
            filesCount: files.length,
            review,
            savedReview
        });

    } catch (error: any) {
        console.error("Review Controller Error:", error.response?.data || error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to analyze pull request"
        });
    }
};

export const commitSuggestion = async (req: Request, res: Response) => {
    try {
        const { githubId, owner, repo, path, diffBefore, diffAfter, branch, line: targetLineNum } = req.body;

        if (!githubId || !owner || !repo || !path || !branch) {
            return res.status(400).json({
                success: false,
                message: "Missing parameters: githubId, owner, repo, path, and branch are required."
            });
        }

        const user = await User.findOne({ githubId });
        if (!user || !user.githubToken) {
            return res.status(404).json({
                success: false,
                message: "User or GitHub token not found"
            });
        }

        // Sanitize path parameter
        const sanitizedPath = path.trim().replace(/^["']|["']$/g, "").replace(/\\/g, "/");

        // 1. Fetch file content and SHA from GitHub
        const getFileRes = await axios.get(
            `https://api.github.com/repos/${owner}/${repo}/contents/${sanitizedPath}?ref=${branch}`,
            {
                headers: {
                    Authorization: `Bearer ${user.githubToken}`,
                    Accept: "application/vnd.github+json"
                }
            }
        );

        const { sha, content: encodedContent } = getFileRes.data;
        const currentContent = Buffer.from(encodedContent, "base64").toString("utf-8");

        // 2. Perform search-and-replace
        let updatedContent = currentContent;
        if (diffBefore) {
            const normalizedContent = currentContent.replace(/\r\n/g, "\n");
            const normalizedBefore = diffBefore.replace(/\r\n/g, "\n");
            const normalizedAfter = diffAfter ? diffAfter.replace(/\r\n/g, "\n") : "";

            if (normalizedContent.includes(normalizedBefore)) {
                updatedContent = normalizedContent.replace(normalizedBefore, normalizedAfter);
            } else {
                // FALLBACK: Try a line-based replacement if we have a line number
                const targetLine = targetLineNum ? Number(targetLineNum) : undefined;
                let fallbackSuccess = false;

                if (targetLine && targetLine > 0) {
                    const lines = normalizedContent.split("\n");
                    const zeroIndexedLine = targetLine - 1;

                    // Scan +/- 2 lines window to locate matching line
                    for (let offset = -2; offset <= 2; offset++) {
                        const checkIndex = zeroIndexedLine + offset;
                        if (checkIndex >= 0 && checkIndex < lines.length) {
                            const firstLineOfBefore = normalizedBefore.split("\n")[0].trim();
                            if (lines[checkIndex].trim().includes(firstLineOfBefore) || firstLineOfBefore.includes(lines[checkIndex].trim())) {
                                const linesToReplace = normalizedBefore.split("\n").length;
                                lines.splice(checkIndex, linesToReplace, normalizedAfter);
                                updatedContent = lines.join("\n");
                                fallbackSuccess = true;
                                break;
                            }
                        }
                    }
                }

                if (!fallbackSuccess) {
                    return res.status(400).json({
                        success: false,
                        message: "Target code block could not be matched in the file source. Tried exact string match and line-based fallback."
                    });
                }
            }
        } else {
            updatedContent = diffAfter || "";
        }

        // 3. Put back to GitHub
        const putFileRes = await axios.put(
            `https://api.github.com/repos/${owner}/${repo}/contents/${sanitizedPath}`,
            {
                message: `refactor(ai): apply code review suggestion for ${sanitizedPath}`,
                content: Buffer.from(updatedContent, "utf-8").toString("base64"),
                sha,
                branch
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
            message: "Suggestion committed successfully",
            commit: putFileRes.data.commit
        });

    } catch (error: any) {
        console.error("Commit Suggestion Error:", error.response?.data || error.message);
        return res.status(500).json({
            success: false,
            message: error.response?.data?.message || "Failed to commit suggestion back to GitHub."
        });
    }
};

export const fetchCommitReview = async (req: Request, res: Response) => {
    try {
        const { githubId, owner, repo, sha } = req.params;

        if (!githubId || !owner || !repo || !sha || typeof sha !== "string") {
            return res.status(400).json({
                success: false,
                message: "Missing parameters: githubId, owner, repo, and sha are required and must be strings."
            });
        }

        const commitSha = sha;
        const ownerStr = owner as string;
        const repoStr = repo as string;
        const githubIdStr = githubId as string;

        const user = await User.findOne({ githubId: githubIdStr });
        if (!user || !user.githubToken) {
            return res.status(404).json({
                success: false,
                message: "User or GitHub token not found"
            });
        }

        // Fetch commit details (includes list of files and patches)
        const commitResponse = await axios.get(
            `https://api.github.com/repos/${ownerStr}/${repoStr}/commits/${commitSha}`,
            {
                headers: {
                    Authorization: `Bearer ${user.githubToken}`,
                    Accept: "application/vnd.github+json"
                }
            }
        );

        const commitDetails = commitResponse.data;
        const files = commitDetails.files;

        if (!files || files.length === 0) {
            return res.status(200).json({
                success: true,
                message: "No changed files found in this commit",
                files: [],
                review: null
            });
        }

        // Programmatically parse for syntax errors using TS compiler
        const syntaxErrors: any[] = [];
        for (const file of files) {
            if (file.status === "removed") continue;
            if (!isTextFile(file.filename)) continue;

            try {
                const fileContentRes = await axios.get(file.raw_url, {
                    headers: {
                        Authorization: `Bearer ${user.githubToken}`
                    },
                    responseType: "text"
                });
                const fileContent = typeof fileContentRes.data === "string"
                    ? fileContentRes.data
                    : JSON.stringify(fileContentRes.data);

                const ext = file.filename.split(".").pop()?.toLowerCase();
                if (["js", "jsx", "ts", "tsx"].includes(ext || "")) {
                    const sourceFile = ts.createSourceFile(
                        file.filename,
                        fileContent,
                        ts.ScriptTarget.Latest,
                        true
                    );
                    const diagnostics = (sourceFile as any).parseDiagnostics || [];
                    if (diagnostics.length > 0) {
                        diagnostics.forEach((diag: any) => {
                            const { line } = ts.getLineAndCharacterOfPosition(sourceFile, diag.start);
                            syntaxErrors.push({
                                id: `syntax-${file.filename}-${diag.start}`,
                                file: file.filename,
                                line: line + 1,
                                message: `[Syntax Error] ${ts.flattenDiagnosticMessageText(diag.messageText, "\n")}`,
                                severity: "high",
                                diffBefore: "",
                                diffAfter: ""
                            });
                        });
                    }
                }
            } catch (err: any) {
                console.error(`Failed to perform syntax check on ${file.filename}:`, err.message);
            }
        }

        const review = await analyzeCodeWithAI(
            `Commit-${commitSha.substring(0, 7)}`,
            files
        );

        if (syntaxErrors.length > 0) {
            if (!review.qualityIssues) {
                review.qualityIssues = [];
            }
            review.qualityIssues = [...syntaxErrors, ...review.qualityIssues];
            review.score = Math.max(1, review.score - (syntaxErrors.length * 1.5));
        }

        // Save review to DB
        const savedReview = await Review.create({
            githubId: githubIdStr,
            repo: `${ownerStr}/${repoStr}`,
            owner: ownerStr,
            prNumber: 0, // commit level review has 0 prNumber or special reference
            review,
            score: review.score,
            branch: commitSha.substring(0, 7), // Use short SHA as branch reference
            author: commitDetails.commit.author.name,
            avatarUrl: commitDetails.author?.avatar_url || "https://avatars.githubusercontent.com/u/9919?v=4"
        });

        return res.status(200).json({
            success: true,
            commitMessage: commitDetails.commit.message,
            filesCount: files.length,
            review,
            savedReview
        });

    } catch (error: any) {
        console.error("Commit Review Error:", error.response?.data || error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to review commit"
        });
    }
};
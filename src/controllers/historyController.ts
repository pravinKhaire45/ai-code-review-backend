import { Request, Response } from "express";
import Review from "../models/Review.js";

export const getReviewHistory = async (req: Request, res: Response) => {
    try {
        const reviews = await Review.find().sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            reviews
        });
    } catch (error) {
        res.status(500).json({
            success: false
        });
    }
};
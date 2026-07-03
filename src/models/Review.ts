import mongoose, { Schema, Document } from "mongoose";

export interface IReview extends Document {
    githubId: string;
    repo: string;
    owner: string;
    prNumber: number;
    review: object;
    score: number;
    branch?: string;
    author?: string;
    avatarUrl?: string;
    createdAt: Date;
}

const reviewSchema = new Schema<IReview>(
    {
        githubId: {
            type: String,
            required: true
        },
        repo: {
            type: String,
            required: true
        },
        owner: {
            type: String,
            required: true
        },
        prNumber: {
            type: Number,
            required: true
        },
        review: {
            type: Object,
            required: true
        },
        score: {
            type: Number,
            required: true
        },
        branch: {
            type: String
        },
        author: {
            type: String
        },
        avatarUrl: {
            type: String
        }
    },
    {
        timestamps: true
    }
);

export default mongoose.model<IReview>("Review", reviewSchema);
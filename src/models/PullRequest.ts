import mongoose, { Schema, Document } from "mongoose";

export interface IPullRequest extends Document {
    repositoryId: mongoose.Types.ObjectId;
    prNumber: number;
    title: string;
    author: string;
    status: string;
}

const pullRequestSchema = new Schema<IPullRequest>(
    {
        repositoryId: {
            type: Schema.Types.ObjectId,
            ref: "Repository",
            required: true
        },
        prNumber: {
            type: Number,
            required: true
        },
        title: {
            type: String,
            required: true
        },
        author: {
            type: String,
            required: true
        },
        status: {
            type: String,
            default: "OPEN"
        }
    },
    {
        timestamps: true
    }
);

export default mongoose.model<IPullRequest>("PullRequest", pullRequestSchema);
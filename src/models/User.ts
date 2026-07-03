import mongoose, { Schema, Document } from "mongoose";

export interface IUser extends Document {
    name: string;
    email: string;
    githubId: string;
    avatarUrl?: string;
    githubToken?: string;
}

const userSchema = new Schema<IUser>(
    {
        name: {
            type: String,
            required: true
        },
        email: {
            type: String,
            required: true,
            unique: true
        },
        githubId: {
            type: String,
            required: true,
            unique: true
        },
        avatarUrl: {
            type: String
        },
        githubToken: {
            type: String
        }
    },
    {
        timestamps: true
    }
);

export default mongoose.model<IUser>("User", userSchema);
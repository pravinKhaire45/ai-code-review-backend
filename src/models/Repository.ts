import mongoose, { Schema, Document } from "mongoose";

export interface IRepository extends Document {
    name: string;
    owner: string;
    githubRepoId: string;
}

const repositorySchema = new Schema<IRepository>(
    {
        name: {
            type: String,
            required: true
        },
        owner: {
            type: String,
            required: true
        },
        githubRepoId: {
            type: String,
            required: true
        }
    },
    {
        timestamps: true
    }
);

export default mongoose.model<IRepository>("Repository", repositorySchema);
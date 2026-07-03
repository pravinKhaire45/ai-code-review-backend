import mongoose from "mongoose";
import dns from "node:dns";

// Force IPv4 first and configure stable DNS resolvers to prevent ECONNREFUSED/SRV lookup issues
dns.setDefaultResultOrder("ipv4first");
try {
    dns.setServers(["8.8.8.8", "8.8.4.4"]);
} catch (err) {
    console.warn("Could not set custom DNS servers, using system default:", err);
}

export const connectDB = async (): Promise<void> => {
    try {
        const mongoURI = process.env.MONGO_URI;

        if (!mongoURI) {
            throw new Error("MONGO_URI is missing in .env file");
        }

        await mongoose.connect(mongoURI);

        console.log("MongoDB Connected Successfully");
    } catch (error) {
        console.error("MongoDB Connection Error:", error);
        process.exit(1);
    }
};
import OpenAI from "openai";

const client = new OpenAI({
    apiKey: process.env.GROQ_API_KEY,
    baseURL: "https://api.groq.com/openai/v1"
});

export const analyzeCodeWithAI = async (
    prTitle: string,
    files: any[]
) => {
    try {
        const filteredFiles = files.slice(0, 5);

        const codeDiff = filteredFiles
            .map((file) => {
                return `
FILE: ${file.filename}
STATUS: ${file.status}
ADDITIONS: ${file.additions}
DELETIONS: ${file.deletions}

PATCH:
${file.patch || "No patch available"}
`;
            })
            .join("\n---------------------------------\n");

        const prompt = `
You are an expert senior code reviewer.

IMPORTANT RULES:
- Analyze ONLY changed lines from the patch diffs.
- DO NOT assume unseen code.
- DO NOT hallucinate.
- Report only visible issues.
- If no issue exists in a category, return an empty array.
- For each issue, specify:
  1. "file": The file path.
  2. "line": The approximate line number where the issue occurs in the file.
  3. "issue": Description of the issue and suggested fix.
  4. "severity": "low", "medium", or "high".
  5. "diffBefore": A snippet of the problematic code from the diff patch.
  6. "diffAfter": The recommended refactored code replacing the diffBefore snippet.

Review categories:
1. Code Quality
2. Security
3. Performance

Scoring:
10 = excellent
1 = very poor

PR TITLE:
${prTitle}

CODE DIFF:
${codeDiff}

Return ONLY valid JSON in this exact structure:
{
  "code_quality": [
    {
      "severity": "low",
      "file": "src/App.tsx",
      "line": 42,
      "issue": "Detailed issue description",
      "diffBefore": "code line with issue",
      "diffAfter": "code line with fix"
    }
  ],
  "security": [],
  "performance": [],
  "score": 8.5
}
`;


        const response = await client.chat.completions.create({
            model: "llama-3.3-70b-versatile",
            messages: [
                {
                    role: "system",
                    content: "You are an expert code reviewer. Always return strict JSON."
                },
                {
                    role: "user",
                    content: prompt
                }
            ],
            temperature: 0.1
        });

        const result = response.choices[0].message.content || "";

        const cleanedResult = result
            .replace(/```json/g, "")
            .replace(/```/g, "")
            .trim();

        try {
            return JSON.parse(cleanedResult);
        } catch {
            return {
                rawReview: cleanedResult
            };
        }

    } catch (error) {
        console.error("Groq AI Service Error:", error);
        throw error;
    }
};
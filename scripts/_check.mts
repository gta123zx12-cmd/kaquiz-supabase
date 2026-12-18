// Temporary validator for a real /api/ai/generate-questions response.
import { readFileSync } from "node:fs";
import { normalizeQuestionText, dedupeQuestions } from "../src/lib/ai/question-dedupe";

interface TestQuestion {
    questionText: string;
    answers: Array<{ answerText: string; isCorrect: boolean }>;
}

interface TestResponse {
    success?: boolean;
    error?: string;
    data?: {
        model?: string;
        provider?: string;
        fallbacksUsed?: number;
        topic?: string;
        generatedCount?: number;
        questions?: TestQuestion[];
    };
}

const body = JSON.parse(
    readFileSync(new URL("../.resp.json", import.meta.url), "utf8")
) as TestResponse;

console.log(`success      : ${body.success}`);
console.log(`error        : ${body.error ?? "-"}`);
console.log(`model        : ${body.data?.model ?? "-"}`);
console.log(`provider     : ${body.data?.provider ?? "-"}`);
console.log(`fallbacksUsed: ${body.data?.fallbacksUsed ?? "-"}`);
console.log(`topic        : ${body.data?.topic ?? "-"}`);
console.log(`topic intact : ${body.data?.topic === "ประวัติศาสตร์ไทยสมัยสุโขทัย"}`);

const questions: TestQuestion[] = body.data?.questions || [];
console.log(`generatedCount: ${body.data?.generatedCount} (list length ${questions.length})`);

const normalized = questions.map((q) => normalizeQuestionText(q.questionText));
console.log(`normalized unique: ${new Set(normalized).size} of ${normalized.length}`);
console.log(`kept by dedupe   : ${dedupeQuestions(questions).length} of ${questions.length}`);

for (const q of questions) {
    const correct = q.answers.find((a) => a.isCorrect);
    console.log(`\n- ${q.questionText}`);
    console.log(`  ตอบ: ${correct?.answerText} | 4 choices: ${q.answers.length === 4} | 1 correct: ${q.answers.filter((a) => a.isCorrect).length === 1}`);
}

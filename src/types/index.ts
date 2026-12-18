// Re-export all types from Prisma
export type {
    User,
    Quiz,
    Question,
    Answer,
    GameSession,
    Player,
    PlayerAnswer,
    QuestionType,
    GameStatus,
} from "@/generated/prisma";

// API Response types
export interface ApiResponse<T = unknown> {
    success: boolean;
    data?: T;
    error?: string;
    message?: string;
}

// Auth types
export interface AuthUser {
    id: string;
    email: string;
    name: string;
    avatar?: string | null;
    isAdmin?: boolean;
}

export interface SessionUser extends AuthUser {
    accessToken?: string;
}

// Quiz types with relations
export interface QuizWithQuestions {
    id: string;
    title: string;
    description: string | null;
    coverImage: string | null;
    isPublished: boolean;
    createdAt: Date;
    updatedAt: Date;
    userId: string;
    questions: QuestionWithAnswers[];
}

export interface QuestionWithAnswers {
    id: string;
    questionText: string;
    type: "MULTIPLE_CHOICE" | "TRUE_FALSE" | "TYPE_ANSWER";
    timeLimit: number;
    points: number;
    imageUrl: string | null;
    order: number;
    quizId: string;
    answers: AnswerOption[];
}

export interface AnswerOption {
    id: string;
    answerText: string;
    isCorrect: boolean;
    color: "red" | "blue" | "green" | "yellow";
    order: number;
    questionId: string;
}

// Game types
export interface GameState {
    pin: string;
    status: "LOBBY" | "PLAYING" | "QUESTION" | "SHOWING_ANSWER" | "LEADERBOARD" | "FINISHED";
    currentQuestionIndex: number;
    players: PlayerState[];
    quiz?: QuizWithQuestions;
    currentQuestion?: QuestionWithAnswers;
    timeRemaining?: number;
}

export interface PlayerState {
    id: string;
    nickname: string;
    score: number;
    rank: number;
    hasAnswered?: boolean;
    lastAnswerCorrect?: boolean;
    lastPointsEarned?: number;
}

export interface LeaderboardEntry {
    rank: number;
    playerId: string;
    nickname: string;
    score: number;
    correctAnswers: number;
    totalQuestions: number;
}

// Component prop types
export interface AnswerButtonProps {
    label: string;
    color: "red" | "blue" | "green" | "yellow";
    onClick: () => void;
    disabled?: boolean;
    selected?: boolean;
    showResult?: boolean;
    isCorrect?: boolean;
}

import { findCompleteSurvey } from './survey.js';
import { getSurveyAttempts, findAttemptResponses } from './surveyResponse.js';
function percentage(count, total) {
    if (total === 0) {
        return 0;
    }
    return Number(((count / total) * 100).toFixed(2));
}
export async function getSurveyAnalytics(surveyId) {
    const survey = await findCompleteSurvey(surveyId);
    if (!survey) {
        return null;
    }
    const attempts = await getSurveyAttempts(surveyId);
    const attemptData = await Promise.all(attempts.map(async (attempt) => {
        const responses = await findAttemptResponses(attempt.id, attempt.userId);
        return {
            ...attempt,
            responses: [...(responses ?? [])].sort((a, b) => a.sequence - b.sequence),
        };
    }));
    const totalParticipants = attempts.length;
    const completedAttempts = attemptData.filter((attempt) => attempt.status === 'completed');
    const inProgressAttempts = attemptData.filter((attempt) => attempt.status === 'in_progress');
    const completed = completedAttempts.length;
    const inProgress = inProgressAttempts.length;
    const completionRate = percentage(completed, totalParticipants);
    const allResponses = attemptData.flatMap((attempt) => attempt.responses);
    const totalResponses = allResponses.length;
    const averageQuestionsAnswered = totalParticipants === 0
        ? 0
        : Number((totalResponses / totalParticipants).toFixed(2));
    const completionTimes = completedAttempts
        .filter((attempt) => attempt.completedAt !== null)
        .map((attempt) => {
        const start = new Date(attempt.startedAt).getTime();
        const end = new Date(attempt.completedAt).getTime();
        return (end - start) / 1000;
    });
    const averageCompletionTime = completionTimes.length === 0
        ? 0
        : Number((completionTimes.reduce((sum, time) => sum + time, 0) /
            completionTimes.length).toFixed(2));
    const questionAnalytics = survey.questions.map((question) => {
        const responses = allResponses.filter((response) => response.questionId === question.id);
        const answered = responses.length;
        const currentParticipants = inProgressAttempts.filter((attempt) => attempt.currentQuestionId === question.id).length;
        const reached = attemptData.filter((attempt) => attempt.responses.some((response) => response.questionId === question.id) || attempt.currentQuestionId === question.id).length;
        const reachRate = percentage(reached, totalParticipants);
        const answerRate = percentage(answered, reached);
        const choices = question.choices.map((choice) => {
            const count = responses.filter((response) => response.answerId === choice.id).length;
            return {
                answerId: choice.id,
                description: choice.description,
                count,
                percentage: percentage(count, answered),
            };
        });
        return {
            questionId: question.id,
            question: question.question,
            position: question.position,
            reached,
            answered,
            currentParticipants,
            reachRate,
            answerRate,
            choices,
        };
    });
    const branchMap = new Map();
    for (const attempt of attemptData) {
        const responses = attempt.responses;
        for (let i = 0; i < responses.length; i++) {
            const response = responses[i];
            const question = survey.questions.find((q) => q.id === response.questionId);
            const answer = question?.choices.find((choice) => choice.id === response.answerId);
            if (!question || !answer) {
                continue;
            }
            let nextQuestionId;
            if (i + 1 < responses.length) {
                nextQuestionId = responses[i + 1].questionId;
            }
            else if (attempt.status === 'completed') {
                nextQuestionId = null;
            }
            else {
                nextQuestionId = attempt.currentQuestionId;
            }
            const nextQuestion = nextQuestionId === null
                ? 'End Survey'
                : (survey.questions.find((q) => q.id === nextQuestionId)?.question ??
                    'Unknown Question');
            const key = [question.id, answer.id, nextQuestionId].join('-');
            const existing = branchMap.get(key);
            if (existing) {
                existing.count++;
            }
            else {
                branchMap.set(key, {
                    questionId: question.id,
                    question: question.question,
                    answerId: answer.id,
                    answer: answer.description,
                    nextQuestionId,
                    nextQuestion,
                    count: 1,
                });
            }
        }
    }
    const branches = Array.from(branchMap.values())
        .map((branch) => {
        const sourceResponses = allResponses.filter((response) => response.questionId === branch.questionId).length;
        return {
            ...branch,
            percentage: percentage(branch.count, sourceResponses),
        };
    })
        .sort((a, b) => b.count - a.count);
    const pathMap = new Map();
    for (const attempt of completedAttempts) {
        const questionIds = attempt.responses.map((response) => response.questionId);
        const key = questionIds.join('->');
        const existing = pathMap.get(key);
        if (existing) {
            existing.count++;
        }
        else {
            const questions = questionIds.map((questionId) => survey.questions.find((question) => question.id === questionId)
                ?.question ?? 'Unknown Question');
            pathMap.set(key, {
                questionIds,
                questions,
                count: 1,
            });
        }
    }
    const paths = Array.from(pathMap.values())
        .map((path) => ({
        ...path,
        percentage: percentage(path.count, completed),
    }))
        .sort((a, b) => b.count - a.count);
    const dropOff = questionAnalytics
        .map((question) => ({
        questionId: question.questionId,
        question: question.question,
        currentParticipants: question.currentParticipants,
        percentage: percentage(question.currentParticipants, inProgress),
    }))
        .sort((a, b) => b.currentParticipants - a.currentParticipants);
    return {
        surveyId: survey.id,
        title: survey.title,
        status: survey.status,
        summary: {
            totalParticipants,
            completed,
            inProgress,
            completionRate,
            totalResponses,
            averageCompletionTime,
            averageQuestionsAnswered,
        },
        questions: questionAnalytics,
        branches,
        paths,
        dropOff,
    };
}
//# sourceMappingURL=surveyAnalytics.js.map
export function getOrderedQuestions(survey) {
    return [...survey.questions].sort((a, b) => a.position - b.position);
}
export function getFirstQuestion(survey) {
    const questions = getOrderedQuestions(survey);
    return questions[0] ?? null;
}
export function getQuestionById(survey, questionId) {
    return survey.questions.find((question) => question.id === questionId);
}
export function getDefaultNextQuestion(survey, currentQuestionId) {
    const questions = getOrderedQuestions(survey);
    const currentIndex = questions.findIndex((question) => question.id === currentQuestionId);
    if (currentIndex === -1) {
        throw new Error('Current question does not exist');
    }
    return questions[currentIndex + 1] ?? null;
}
export function getNextQuestion(survey, currentQuestionId, selectedAnswerId) {
    const currentQuestion = getQuestionById(survey, currentQuestionId);
    if (!currentQuestion) {
        throw new Error('Current question does not exist');
    }
    const selectedAnswer = currentQuestion.choices.find((answer) => answer.id === selectedAnswerId);
    if (!selectedAnswer) {
        throw new Error('Selected answer does not belong to this question');
    }
    if (selectedAnswer.branch) {
        const nextQuestionId = selectedAnswer.branch.nextQuestionId;
        if (nextQuestionId === null) {
            return null;
        }
        const nextQuestion = getQuestionById(survey, nextQuestionId);
        if (!nextQuestion) {
            throw new Error('Invalid branching destination');
        }
        if (nextQuestion.id === currentQuestionId) {
            throw new Error('Question cannot branch to itself');
        }
        return nextQuestion;
    }
    return getDefaultNextQuestion(survey, currentQuestionId);
}
export function isSurveyComplete(survey, currentQuestionId, selectedAnswerId) {
    return getNextQuestion(survey, currentQuestionId, selectedAnswerId) === null;
}
//# sourceMappingURL=branching.js.map
import { getFirstQuestion, getNextQuestion } from './branching.js';
export function buildSurveyGraph(survey) {
    const graph = new Map();
    for (const question of survey.questions) {
        const destinations = new Set();
        for (const answer of question.choices) {
            const nextQuestion = getNextQuestion(survey, question.id, answer.id);
            if (nextQuestion !== null) {
                destinations.add(nextQuestion.id);
            }
        }
        graph.set(question.id, [...destinations]);
    }
    return graph;
}
export function hasCycle(graph) {
    const visited = new Set();
    const recursionStack = new Set();
    function dfs(questionId) {
        if (recursionStack.has(questionId)) {
            return true;
        }
        if (visited.has(questionId)) {
            return false;
        }
        visited.add(questionId);
        recursionStack.add(questionId);
        const neighbors = graph.get(questionId) ?? [];
        for (const neighbor of neighbors) {
            if (dfs(neighbor)) {
                return true;
            }
        }
        recursionStack.delete(questionId);
        return false;
    }
    for (const questionId of graph.keys()) {
        if (dfs(questionId)) {
            return true;
        }
    }
    return false;
}
export function findReachableQuestions(graph, startQuestionId) {
    const visited = new Set();
    function dfs(questionId) {
        if (visited.has(questionId)) {
            return;
        }
        visited.add(questionId);
        const neighbors = graph.get(questionId) ?? [];
        for (const neighbor of neighbors) {
            dfs(neighbor);
        }
    }
    dfs(startQuestionId);
    return visited;
}
export function validateSurvey(survey) {
    const errors = [];
    if (survey.questions.length === 0) {
        return {
            valid: false,
            errors: ['Survey must contain at least one question'],
        };
    }
    const questionIds = new Set(survey.questions.map((question) => question.id));
    for (const question of survey.questions) {
        if (question.question.trim().length === 0) {
            errors.push(`Question ${question.id} cannot be empty`);
        }
        if (question.choices.length < 2) {
            errors.push(`Question ${question.id} must have at least two answers`);
        }
        for (const answer of question.choices) {
            if (answer.description.trim().length === 0) {
                errors.push(`Answer ${answer.id} cannot be empty`);
            }
            if (answer.branch) {
                const destination = answer.branch.nextQuestionId;
                if (destination !== null) {
                    if (!questionIds.has(destination)) {
                        errors.push(`Answer ${answer.id} has an invalid branching destination`);
                    }
                    if (destination === question.id) {
                        errors.push(`Question ${question.id} cannot branch to itself`);
                    }
                }
            }
        }
    }
    if (errors.length > 0) {
        return {
            valid: false,
            errors,
        };
    }
    const firstQuestion = getFirstQuestion(survey);
    if (!firstQuestion) {
        return {
            valid: false,
            errors: ['Survey has no starting question'],
        };
    }
    const graph = buildSurveyGraph(survey);
    if (hasCycle(graph)) {
        errors.push('Survey contains a circular branching path');
    }
    const reachable = findReachableQuestions(graph, firstQuestion.id);
    for (const question of survey.questions) {
        if (!reachable.has(question.id)) {
            errors.push(`Question ${question.id} is unreachable`);
        }
    }
    return {
        valid: errors.length === 0,
        errors,
    };
}
//# sourceMappingURL=surveyValidation.js.map
import { STATUS_CODES } from 'node:http';
function isObject(value) {
    return typeof value === 'object' && value !== null;
}
function isFastifyError(value) {
    return (isObject(value) &&
        typeof value.message === 'string' &&
        ('statusCode' in value || 'code' in value || 'validation' in value));
}
function asStringRecord(value) {
    if (!isObject(value))
        return undefined;
    const headers = {};
    for (const [key, entry] of Object.entries(value)) {
        if (typeof entry !== 'string')
            return undefined;
        headers[key] = entry;
    }
    return headers;
}
function getProblemStatus(error) {
    if (isFastifyError(error) && typeof error.statusCode === 'number') {
        return error.statusCode;
    }
    if (isObject(error) && typeof error.statusCode === 'number') {
        return error.statusCode;
    }
    if (isObject(error) && typeof error.status === 'number') {
        return error.status;
    }
    return 500;
}
function getProblemDetail(error, status, fallbackTitle) {
    if (status >= 500)
        return 'Internal Server Error';
    if (isFastifyError(error) && error.message)
        return error.message;
    if (isObject(error) &&
        typeof error.message === 'string' &&
        error.message.length > 0) {
        return error.message;
    }
    return fallbackTitle;
}
export function normalizeProblemDetailsError(error, instance) {
    const status = getProblemStatus(error);
    const title = STATUS_CODES[status] ?? 'Internal Server Error';
    const detail = getProblemDetail(error, status, title);
    const headers = isFastifyError(error)
        ? asStringRecord(error.headers)
        : undefined;
    return {
        problem: {
            type: 'about:blank',
            title,
            status,
            detail,
            ...(instance ? { instance } : {}),
        },
        ...(headers ? { headers } : {}),
    };
}
//# sourceMappingURL=problem_details.js.map
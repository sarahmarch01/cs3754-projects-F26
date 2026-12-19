export function Ok(value) {
    return { isOk: true, isErr: false, value };
}
export function Err(error) {
    return { isOk: false, isErr: true, error };
}
//# sourceMappingURL=result.js.map
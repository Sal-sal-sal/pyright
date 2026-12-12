/*
 * tupleAnnotationCodeAction.test.ts
 * Copyright (c) Microsoft Corporation.
 * Licensed under the MIT license.
 */

import { getTupleAnnotationCodeAction } from '../languageService/tupleAnnotationCodeAction';
import { parseAndGetTestState } from './harness/fourslash/testState';

test('tuple quick fix before the foreground evaluator has checked the signature', () => {
    const { state } = parseAndGetTestState(`
// @filename: test.py
//// from typing import TypeVar
//// T = TypeVar("T")
//// def f(x: T) -> [|/*result*/(T, str)|]: ...
`);
    try {
        const uri = state.getMarkerByName('result').fileUri;
        const range = state.getPositionRange('result');
        // Background analysis can supply a diagnostic before the first foreground request.
        const action = getTupleAnnotationCodeAction(state.program, uri, range);
        expect(action?.edit?.changes?.[uri.toString()]).toEqual([{ range, newText: 'tuple[T, str]' }]);
    } finally {
        state.dispose();
    }
});

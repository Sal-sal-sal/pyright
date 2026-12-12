/// <reference path="typings/fourslash.d.ts" />

// @filename: pyrightconfig.json
//// {
////   "executionEnvironments": [{"root": "legacy", "pythonVersion": "3.8"}]
//// }

// @filename: test.py
//// dtype: int = 3
//// def f() -> int | [|/*union*/(str, bytes)|]: ...
//// def multiline() -> [|/*multiline*/(
////     str,  # preserve this comment
////     list[int],
//// )|]: ...
//// def invalid() -> int | [|/*value*/(str, dtype)|]: ...
//// def invalid_generic() -> [|/*invalidGeneric*/(list[3], str)|]: ...
//// def valid() -> int | [|/*valid*/tuple[str, bytes]|]: ...
//// value = [|/*runtime*/(str, bytes)|]

// @filename: shadowed.py
//// tuple = None
//// def f() -> [|/*shadowed*/(str, bytes)|]: ...

// @filename: legacy/test.py
//// def f() -> [|/*legacy*/(str, bytes)|]: ...

// @filename: limited.py
//// # pyright: reportGeneralTypeIssues=none
//// def f() -> [|/*limited*/(str, bytes)|]: ...
//// def invalid() -> [|/*limitedGeneric*/(list[3], str)|]: ...

// @filename: generic.py
//// from typing import TypeVar
//// T = TypeVar("T")
//// def f(x: T) -> [|/*generic*/(T, str)|]: ...
//// def nested(x: T) -> int | [|/*nested*/(list[T], bytes)|]: ...
//// def param(x: [|/*param*/(T, str)|]) -> T: ...
//// unbound: [|/*unbound*/(T, str)|]

// @filename: unchecked.py
//// # pyright: reportInvalidTypeArguments=none
//// from typing import TypeVar
//// T = TypeVar("T")
//// def bad() -> [|/*invalidArgs*/(int[str], bytes)|]: ...
//// def wrong_arity() -> [|/*arity*/(list[str, int], bytes)|]: ...
//// def f(x: T) -> [|/*checkedNames*/(T, bytes)|]: ...

// @ts-ignore
await helper.verifyCodeActions('exact', {
    union: {
        codeActions: [
            {
                title: 'Convert to tuple type',
                kind: Consts.CodeActionKind.QuickFix,
                edit: {
                    changes: {
                        'file:///test.py': [{ range: helper.getPositionRange('union'), newText: 'tuple[str, bytes]' }],
                    },
                },
            },
        ],
    },
    multiline: {
        codeActions: [
            {
                title: 'Convert to tuple type',
                kind: Consts.CodeActionKind.QuickFix,
                edit: {
                    changes: {
                        'file:///test.py': [
                            {
                                range: helper.getPositionRange('multiline'),
                                newText: 'tuple[\n    str,  # preserve this comment\n    list[int],\n]',
                            },
                        ],
                    },
                },
            },
        ],
    },
    value: { codeActions: [] },
    invalidGeneric: { codeActions: [] },
    valid: { codeActions: [] },
    runtime: { codeActions: [] },
    shadowed: { codeActions: [] },
    legacy: { codeActions: [] },
    limited: {
        codeActions: [{ title: 'Convert to tuple type', kind: Consts.CodeActionKind.QuickFix }],
    },
    limitedGeneric: { codeActions: [] },
    invalidArgs: { codeActions: [] },
    arity: { codeActions: [] },
    unbound: { codeActions: [] },
    generic: {
        codeActions: [
            {
                title: 'Convert to tuple type',
                kind: Consts.CodeActionKind.QuickFix,
                edit: {
                    changes: {
                        'file:///generic.py': [{ range: helper.getPositionRange('generic'), newText: 'tuple[T, str]' }],
                    },
                },
            },
        ],
    },
    nested: { codeActions: [{ title: 'Convert to tuple type', kind: Consts.CodeActionKind.QuickFix }] },
    param: { codeActions: [{ title: 'Convert to tuple type', kind: Consts.CodeActionKind.QuickFix }] },
    checkedNames: { codeActions: [{ title: 'Convert to tuple type', kind: Consts.CodeActionKind.QuickFix }] },
});

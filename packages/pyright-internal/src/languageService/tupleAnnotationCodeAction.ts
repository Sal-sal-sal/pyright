/*
 * tupleAnnotationCodeAction.ts
 * Copyright (c) Microsoft Corporation.
 * Licensed under the MIT license.
 */

import { CodeAction, CodeActionKind, TextEdit } from 'vscode-languageserver';

import { getFileInfo } from '../analyzer/analyzerNodeInfo';
import { findNodeByPosition, getParentAnnotationNode, isWithinTypeAnnotation } from '../analyzer/parseTreeUtils';
import { ScopeType } from '../analyzer/scope';
import { isPartlyUnknown } from '../analyzer/typeUtils';
import { TypeBase } from '../analyzer/types';
import { ProgramView } from '../common/extensibility';
import { convertPositionToOffset } from '../common/positionUtils';
import { PythonVersion, pythonVersion3_9 } from '../common/pythonVersion';
import { Range, TextRange } from '../common/textRange';
import { Uri } from '../common/uri/uri';
import { Localizer } from '../localization/localize';
import { ParseNodeType } from '../parser/parseNodes';

export function getTupleAnnotationCodeAction(program: ProgramView, fileUri: Uri, range: Range): CodeAction | undefined {
    const { evaluator } = program;
    const results = program.getParseResults(fileUri);
    const { pythonVersion } = program.configOptions.findExecEnvironment(fileUri);
    if (!evaluator || !results || PythonVersion.isLessThan(pythonVersion, pythonVersion3_9)) {
        return undefined;
    }

    const { lines } = results.tokenizerOutput;
    const tuple = findNodeByPosition(results.parserOutput.parseTree, range.start, lines);
    if (
        tuple?.nodeType !== ParseNodeType.Tuple ||
        !tuple.d.hasParens ||
        tuple.d.items.length === 0 ||
        isWithinTypeAnnotation(tuple, /* requireQuotedAnnotation */ true) ||
        tuple.start !== convertPositionToOffset(range.start, lines) ||
        TextRange.getEnd(tuple) !== convertPositionToOffset(range.end, lines) ||
        evaluator.lookUpSymbolRecursive(tuple, 'tuple', /* honorCodeFlow */ false)?.scope.type !== ScopeType.Builtin
    ) {
        return undefined;
    }

    const owner = getParentAnnotationNode(tuple)?.parent;
    if (!owner) {
        return undefined;
    }

    // Match the evaluator's handling of function signatures without binding free type variables elsewhere.
    const typeVarGetsCurScope = owner.nodeType === ParseNodeType.Function || owner.nodeType === ParseNodeType.Parameter;
    const { diagnosticRuleSet } = getFileInfo(tuple, program.analyzerNodeInfoReader);
    const checksTypeArguments =
        diagnosticRuleSet.reportGeneralTypeIssues !== 'none' && diagnosticRuleSet.reportInvalidTypeArguments !== 'none';
    const hasValidItems = tuple.d.items.every((item) => {
        if (
            !checksTypeArguments &&
            item.nodeType !== ParseNodeType.Name &&
            item.nodeType !== ParseNodeType.MemberAccess &&
            item.nodeType !== ParseNodeType.Constant
        ) {
            return false;
        }

        // Resolving a TypeVar can evaluate the enclosing signature on a cold cache.
        // Only collect errors within this item, not the original tuple diagnostic.
        let hasDiagnostics = false;
        const result = evaluator.useSpeculativeMode(
            item,
            () =>
                evaluator.suppressDiagnostics(
                    item,
                    () =>
                        evaluator.getTypeOfExpressionExpectingType(item, {
                            typeExpression: true,
                            noNonTypeSpecialForms: true,
                            typeVarGetsCurScope,
                        }),
                    (diagnostics) => {
                        hasDiagnostics = diagnostics.length > 0;
                    }
                ),
            { allowDiagnostics: true }
        );
        return (
            !hasDiagnostics &&
            !result.typeErrors &&
            !result.isIncomplete &&
            TypeBase.isInstantiable(result.type) &&
            !isPartlyUnknown(result.type)
        );
    });
    if (!hasValidItems) {
        return undefined;
    }

    const text = results.text.slice(tuple.start, TextRange.getEnd(tuple));
    if (!text.startsWith('(') || !text.endsWith(')')) {
        return undefined;
    }

    return CodeAction.create(
        Localizer.CodeAction.convertToTupleType(),
        { changes: { [fileUri.toString()]: [TextEdit.replace(range, `tuple[${text.slice(1, -1)}]`)] } },
        CodeActionKind.QuickFix
    );
}

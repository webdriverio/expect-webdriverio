import type { AssertionError } from 'node:assert'

import { expect } from 'expect'
import { stripSnapshotIndentation } from '@vitest/snapshot'
import { SnapshotService } from '../snapshot.js'
import { awaitElementOrArray, isElementOrArrayOrMultiRemoteElementLike, isMultiRemoteElementArray, isStrictlyElementArray } from '../util/elementsUtil.js'
import { enhanceErrorBe } from '../util/formatMessage.js'
import { getElementsPerInstance, getInstanceOrUndefined } from '../util/multiRemoteUtils.js'
import { filterInlineSnapshotStack } from '../util/stackUtil.js'
import type { WdioMatcherContext } from '../types.js'

interface InlineSnapshotOptions {
    inlineSnapshot: string
    error: Error
}

/**
 * Vitest snapshot client returns a snapshot error with an `actual` and `expected`
 * property containing strings of the compared snapshots. In case these don't match
 * we use this helper method to return a proper assertion message that contains
 * nice color highlighting etc. For that we just re-assert the two strings.
 * @param snapshotError error message from snapshot client
 * @returns matcher result
 */
function returnSnapshotError (snapshotError: AssertionError) {
    /**
     * wrap into another try catch block so we can get a better
     * assertion message
     */
    try {
        expect(snapshotError.actual).toBe(snapshotError.expected)
    } catch (e) {
        return {
            pass: false,
            message: () => (e as Error).message
        }
    }

    /**
     * this should never happen but in case it does we want to
     */
    throw snapshotError
}

/**
 * Helper method to assert snapshots
 * @param received element to snapshot
 * @param message  optional message on failure
 * @returns matcher results
 */
function toMatchSnapshotAssert (received: unknown, message: string, inlineOptions?: InlineSnapshotOptions) {
    const snapshotService = SnapshotService.initiate()
    try {
        snapshotService.client.assert({
            received,
            message,
            filepath: snapshotService.currentFilePath as string,
            name: snapshotService.currentTestName as string,
            // Vitest finds the inline snapshot to write by this matcher name
            assertionName: inlineOptions ? 'toMatchInlineSnapshot' : 'toMatchSnapshot',
            /**
             * apply inline options if needed
             */
            ...(inlineOptions ? {
                ...inlineOptions,
                isInline: true
            } : {
                isInline: false
            })
        })
        return {
            pass: true,
            message: () => 'Snapshot matches'
        }
    } catch (e: unknown) {
        return returnSnapshotError(e as AssertionError)
    }
}

/**
 * Elements to snapshot as their outerHTML, the same ones as element matchers, except an empty plain array: holding no
 * element to recognize, it stays a regular value, so that it keeps being snapshotted synchronously.
 */
const isElementsToSnapshot = (received: unknown): boolean => {
    const isEmptyPlainArray = Array.isArray(received) && received.length === 0 && !isStrictlyElementArray(received) && !isMultiRemoteElementArray(received)
    return isElementOrArrayOrMultiRemoteElementLike(received) && !isEmptyPlainArray
}

const getOuterHTML = (element: WebdriverIO.Element) => element.getHTML({ includeSelectorTag: true })

/**
 * The outerHTML shared by every instance, like without multi-remote, else one outerHTML per instance, keyed by instance
 * name (sorted, whatever the instances order or the snapshotFormat).
 */
const getMultiRemoteOuterHTML = async (
    elementsPerInstance: Record<string, WebdriverIO.Element | WebdriverIO.Element[]>,
    instances: string[]
) => {
    const sortedInstances = [...instances].sort()
    const htmlPerInstance: Record<string, unknown> = Object.fromEntries(await Promise.all(sortedInstances.map(async (instance) => {
        const entry = elementsPerInstance[instance]
        return [
            instance,
            Array.isArray(entry)
                ? await Promise.all(entry.map(getOuterHTML))
                : await getOuterHTML(entry)
        ]
    })))
    const htmls = Object.values(htmlPerInstance)
    return htmls.every((html) => JSON.stringify(html) === JSON.stringify(htmls[0])) ? htmls[0] : htmlPerInstance
}

/**
 * Asynchronous version of `toMatchSnapshot` that works with WebdriverIO elements.
 * @param elem    a WebdriverIO element
 * @param message optional message on failure
 * @returns matcher results
 */
async function toMatchSnapshotAsync (asyncReceived: unknown, message: string, inlineOptions?: InlineSnapshotOptions, isNot?: boolean) {
    // Awaited first to also support any other thenable, e.g. an element command result
    const { element, elements, multiRemoteSelector, other } = await awaitElementOrArray(await asyncReceived)

    let received: unknown = other
    if (multiRemoteSelector) {
        const elementPerInstance = Object.fromEntries(
            multiRemoteSelector.instances.map((instance) => [instance, getInstanceOrUndefined(multiRemoteSelector, instance)])
        )
        if (Object.values(elementPerInstance).some((el) => !el)) {
            const existencePerInstance = Object.fromEntries(
                Object.entries(elementPerInstance).map(([instance, el]) => [instance, Boolean(el)])
            )
            const errorMessage = enhanceErrorBe(
                multiRemoteSelector,
                existencePerInstance,
                { isNot: false, isSome: false, verb: '', expectation: 'exist' },
                {}
            )
            // Missing an element on an instance must fail even with `.not`, without writing a snapshot
            return {
                pass: Boolean(isNot),
                message: () => errorMessage
            }
        }
        received = await getMultiRemoteOuterHTML(
            elementPerInstance as Record<string, WebdriverIO.Element>,
            multiRemoteSelector.instances
        )
    } else if (elements && isMultiRemoteElementArray(elements)) {
        // An empty `MultiRemoteElementArray`, found on no instance
        received = elements.length === 0
            ? []
            : await getMultiRemoteOuterHTML(
                getElementsPerInstance(elements, elements.parent.instances),
                elements.parent.instances
            )
    } else if (elements) {
        // Array.from() to also snapshot an `ElementArray` as a plain array
        received = await Promise.all(Array.from(elements as WebdriverIO.Element[]).map(getOuterHTML))
    } else if (element) {
        received = await getOuterHTML(element)
    }
    return toMatchSnapshotAssert(received, message, inlineOptions)
}

/**
 * We want to keep this method synchronous so that doing snapshots for basic
 * elements doesn't require an `await` and matches other framework behavior.
 * @param received element to snapshot
 * @param message  optional message on failure
 * @returns matcher results
 */
function toMatchSnapshotHelper(received: unknown, message: string, inlineOptions?: InlineSnapshotOptions, isNot?: boolean) {
    const snapshotService = SnapshotService.initiate()
    if (!snapshotService.currentFilePath || !snapshotService.currentTestName) {
        throw new Error('Snapshot service is not initialized')
    }

    /**
     * allow to match DOM snapshots
     */
    if (
        received && typeof received === 'object' &&
        (
            'then' in received ||
            isElementsToSnapshot(received)
        )
    ) {
        return toMatchSnapshotAsync(received, message, inlineOptions, isNot)
    }

    return toMatchSnapshotAssert(received, message, inlineOptions)
}

export function toMatchSnapshot(this: WdioMatcherContext, received: unknown, message: string) {
    return toMatchSnapshotHelper(received, message, undefined, this?.isNot)
}

export function toMatchInlineSnapshot(this: WdioMatcherContext, received: unknown, inlineSnapshot: string, message: string) {
    /**
     * When running component/unit tests in the browser we receive a stack trace
     * through the `this` scope.
     */
    const browserErrorLine = this.errorStack
    const isNot = this.isNot

    function __INLINE_SNAPSHOT__(inlineSnapshot: string, message: string) {
        /**
         * create a error object to pass along that helps Vitest's snapshot manager
         * to infer the stack trace and locate the inline snapshot
         */
        const error = new Error('inline snapshot')

        /**
         * merge stack traces from browser and node and push the error of the test
         * into the stack trace
         */
        if (browserErrorLine && error.stack) {
            const stack = error.stack.split('\n')
            error.stack = [
                ...stack.slice(0, 4),
                browserErrorLine,
                ...stack.slice(3)
            ].join('\n')
        }
        const trace = error.stack ? filterInlineSnapshotStack(error.stack) : []

        /**
         * tweak the stack trace to enable inline snapshot testing within this projects
         * unit tests
         */
        if (process.env.WDIO_INTERNAL_TEST) {
            trace.splice(2, 1)
        }

        if (inlineSnapshot) {
            inlineSnapshot = stripSnapshotIndentation(inlineSnapshot)
        }

        error.stack = trace.join('\n')
        return toMatchSnapshotHelper(received, message, {
            inlineSnapshot,
            error
        }, isNot)
    }
    return __INLINE_SNAPSHOT__(inlineSnapshot, message)
}

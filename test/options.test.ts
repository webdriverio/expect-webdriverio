import { test, expect, describe, afterEach, beforeEach, vi } from 'vitest'
import { browser } from '@wdio/globals'
import { expect as wdioExpect, setDefaultOptions } from '../src/index.js'
import { DEFAULT_OPTIONS, DEFAULT_OPTIONS_TO_BE_DISPLAYED } from '../src/constants.js'
import { toHaveTitle } from '../src/matchers/browser/toHaveTitle.js'
import { elementArrayFactory, elementFactory, setWdioKind } from './__mocks__/@wdio/globals.js'

vi.mock('@wdio/globals')

describe('Default Options', () => {
    const defaultOptions = { ...DEFAULT_OPTIONS }
    afterEach(() => {
        setDefaultOptions(defaultOptions)
    })

    describe(setDefaultOptions, () => {

        test('setDefaultOptions should update both DEFAULT_OPTIONS_TO_BE_DISPLAYED and DEFAULT_OPTIONS', () => {
            expect(DEFAULT_OPTIONS_TO_BE_DISPLAYED.wait).not.toBe(1234)
            expect(DEFAULT_OPTIONS.wait).not.toBe(1234)

            setDefaultOptions({ wait: 1234 })

            expect(DEFAULT_OPTIONS_TO_BE_DISPLAYED.wait).toBe(1234)
            expect(DEFAULT_OPTIONS.wait).toBe(1234)
        })
    })

    // Fake timers: the test does not depend on the speed of the runner. `waitUntil()` runs the condition, then waits
    // `interval`, until more than `wait` ms passed: with `{ wait: 500, interval: 100 }`, at 0, 100, ..., 500 ms
    // (6 times), and the matcher fails at 600 ms
    describe('a failing matcher with no options waits with the global options', () => {
        const matchers: ExpectWebdriverIO.MatcherContext & { toHaveTitle: typeof toHaveTitle } = { toHaveTitle }

        beforeEach(() => {
            vi.useFakeTimers()
            vi.mocked(browser.getTitle).mockResolvedValue('Other title')
        })

        afterEach(() => {
            vi.useRealTimers()
            vi.mocked(browser.getTitle).mockReset()
        })

        // Starts the matcher and moves the fake clock: check `isSettled()` before awaiting `result`, which never settles
        // when the matcher waits longer
        const runFor = async (ms: number, options?: ExpectWebdriverIO.StringOptions) => {
            let settled = false
            const result = matchers.toHaveTitle(browser, 'Expected title', options).finally(() => { settled = true })
            await vi.advanceTimersByTimeAsync(ms)
            return { isSettled: () => settled, result }
        }

        test('retries at each global interval, and fails after the global wait', async () => {
            setDefaultOptions({ wait: 500, interval: 100 })

            const { isSettled, result } = await runFor(599)
            expect(isSettled()).toBe(false)

            await vi.advanceTimersByTimeAsync(1)
            expect(isSettled()).toBe(true)
            expect((await result).pass).toBe(false)
            expect(browser.getTitle).toHaveBeenCalledTimes(6)
        })

        test('tries once with a global wait of 1 ms', async () => {
            setDefaultOptions({ wait: 1, interval: 100 })

            const { isSettled, result } = await runFor(100)

            expect(isSettled()).toBe(true)
            expect((await result).pass).toBe(false)
            expect(browser.getTitle).toHaveBeenCalledTimes(1)
        })

        test('uses the options of the call before the global options', async () => {
            setDefaultOptions({ wait: 500, interval: 100 })

            const { isSettled, result } = await runFor(100, { wait: 1 })

            expect(isSettled()).toBe(true)
            expect((await result).pass).toBe(false)
            expect(browser.getTitle).toHaveBeenCalledTimes(1)
        })
    })

    // A runner sets the hooks globally: a matcher given its own options, e.g. `{ wait: 0 }`, must still call them
    describe('a matcher with its own options calls the global hooks', () => {
        const beforeAssertion = vi.fn()
        const afterAssertion = vi.fn()
        const networkMock = () => setWdioKind({ calls: [] }, 'mock') as unknown as WebdriverIO.Mock

        beforeEach(() => {
            setDefaultOptions({ beforeAssertion, afterAssertion })
        })

        afterEach(() => {
            beforeAssertion.mockReset()
            afterAssertion.mockReset()
        })

        test.each([
            { matcherName: 'toHaveTitle', subject: () => browser, args: ['Example Domain'] },
            { matcherName: 'toHaveWindowCount', subject: () => browser, args: [1] },
            { matcherName: 'toHaveText', subject: () => elementFactory('sel'), args: ['Valid Text'] },
            { matcherName: 'toHaveAttribute', subject: () => elementFactory('sel'), args: ['title', 'x'] },
            { matcherName: 'toBeDisplayed', subject: () => elementFactory('sel'), args: [] },
            { matcherName: 'toExist', subject: () => elementFactory('sel'), args: [] },
            { matcherName: 'toHaveWidth', subject: () => elementFactory('sel'), args: [50] },
            { matcherName: 'toHaveStyle', subject: () => elementFactory('sel'), args: [{ color: 'colorValue' }] },
            { matcherName: 'toHaveChildren', subject: () => elementFactory('sel'), args: [1] },
            { matcherName: 'toBeElementsArrayOfSize', subject: () => elementArrayFactory('sel', 2), args: [2] },
            { matcherName: 'toBeRequested', subject: networkMock, args: [] },
            { matcherName: 'toBeRequestedTimes', subject: networkMock, args: [0] },
            { matcherName: 'toBeRequestedWith', subject: networkMock, args: [{ method: 'GET' }] },
        ])('$matcherName', async ({ matcherName, subject, args }) => {
            const assertion = wdioExpect(subject()) as unknown as Record<string, (...args: unknown[]) => Promise<void>>

            await assertion[matcherName](...args, { wait: 0 }).catch(() => {})

            expect(beforeAssertion).toHaveBeenCalledOnce()
            expect(beforeAssertion.mock.calls[0][0]).toMatchObject({ matcherName, options: { wait: 0 } })
            expect(afterAssertion).toHaveBeenCalledOnce()
            expect(afterAssertion.mock.calls[0][0]).toMatchObject({ matcherName, options: { wait: 0 } })
        })
    })

})

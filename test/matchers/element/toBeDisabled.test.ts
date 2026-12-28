import { vi, test, describe, expect, beforeEach } from 'vitest'
import { $, $$ } from '@wdio/globals'
import { toBeDisabled } from '../../../src/matchers/element/toBeDisabled.js'
import stripAnsi from 'strip-ansi'
import { executeCommandBe, waitUntil } from '../../../src/utils.js'
import { browserFactory, createMultiRemoteElementArrayMock, createMultiRemoteElementMock } from '../../__mocks__/@wdio/globals.js'
import { mockMultiRemoteInstanceCommand } from '../../__fixtures__/utils.js'
import { DEFAULT_OPTIONS } from '../../../src/constants.js'

vi.mock('@wdio/globals')

describe(toBeDisabled, () => {
    let thisContext: { toBeDisabled: typeof toBeDisabled }
    let thisNotContext: { isNot: true; toBeDisabled: typeof toBeDisabled }

    /**
     * result is inverted for toBeDisabled because it inverts isEnabled result
     * `!await el.isEnabled()`
     */
    beforeEach(async () => {
        thisContext = { toBeDisabled }
        thisNotContext = { isNot: true, toBeDisabled }
    })

    describe('given single element', () => {
        let el: WebdriverIO.Element

        beforeEach(async () => {
            thisContext = { toBeDisabled }
            thisNotContext = { isNot: true, toBeDisabled }

            el = await $('sel')
            vi.mocked(el.isEnabled).mockResolvedValue(false)
        })

        test('wait for success', async () => {
            vi.mocked(el.isEnabled).mockResolvedValueOnce(true).mockResolvedValueOnce(false)
            const beforeAssertion = vi.fn()
            const afterAssertion = vi.fn()

            const result = await thisContext.toBeDisabled(el, { beforeAssertion, afterAssertion, wait: 500 })

            expect(waitUntil).toHaveBeenCalledWith(expect.any(Function), undefined, { wait: 500, interval: DEFAULT_OPTIONS.interval })
            expect(result.pass).toBe(true)
            expect(el.isEnabled).toHaveBeenCalledTimes(2)
            expect(beforeAssertion).toHaveBeenCalledWith({
                matcherName: 'toBeDisabled',
                options: { ...DEFAULT_OPTIONS, beforeAssertion, afterAssertion, wait: 500 }
            })
            expect(afterAssertion).toHaveBeenCalledWith({
                matcherName: 'toBeDisabled',
                options: { ...DEFAULT_OPTIONS, beforeAssertion, afterAssertion, wait: 500 },
                result
            })
        })

        test('wait but error', async () => {
            vi.mocked(el.isEnabled).mockRejectedValue(new Error('some error'))

            await expect(() => thisContext.toBeDisabled(el))
                .rejects.toThrow('some error')
        })

        test('success on the first attempt', async () => {
            const result = await thisContext.toBeDisabled(el)

            expect(result.pass).toBe(true)
            expect(el.isEnabled).toHaveBeenCalledTimes(1)
        })

        test('no wait - failure', async () => {
            vi.mocked(el.isEnabled).mockResolvedValue(true)

            const result = await thisContext.toBeDisabled(el, { wait: 0 })

            expect(result.pass).toBe(false)
            expect(stripAnsi(result.message())).toEqual(`\
Expect $(\`sel\`) to be disabled

Expected: "disabled"
Received: "not disabled"`)
            expect(el.isEnabled).toHaveBeenCalledTimes(1)
        })

        test('no wait - success', async () => {
            const result = await thisContext.toBeDisabled(el, { wait: 0 })

            expect(result.pass).toBe(true)
            expect(el.isEnabled).toHaveBeenCalledTimes(1)
        })

        test('not - failure - pass should be true', async () => {
            const result = await thisNotContext.toBeDisabled(el)

            expect(result.pass).toBe(true) // failure, boolean is inverted later because of `.not`
            expect(stripAnsi(result.message())).toEqual(`\
Expect $(\`sel\`) not to be disabled

Expected: "not disabled"
Received: "disabled"`)
        })

        test('not - success - pass should be false', async () => {
            const el = await $('sel')
            vi.mocked(el.isEnabled).mockResolvedValue(true)

            const result = await thisNotContext.toBeDisabled(el)

            expect(result.pass).toBe(false) // success, boolean is inverted later because of `.not`
        })

        test('not - failure (with wait) - pass should be true', async () => {
            const el = await $('sel')
            vi.mocked(el.isEnabled).mockResolvedValue(false)

            const result = await thisNotContext.toBeDisabled(el)

            expect(result.pass).toBe(true) // failure, boolean is inverted later because of `.not`
        })

        test('not - success (with wait) - pass should be false', async () => {
            const el = await $('sel')
            vi.mocked(el.isEnabled).mockResolvedValue(true)

            const result = await thisNotContext.toBeDisabled(el)

            expect(result.pass).toBe(false) // success, boolean is inverted later because of `.not`
        })
    })

    describe('given multiple elements', () => {
        let elements: WebdriverIO.ElementArray

        beforeEach(async () => {
            elements = await $$('sel')

            elements.forEach(element => {
                vi.mocked(element.isEnabled).mockResolvedValue(false)
            })
            expect(elements).toHaveLength(2)
        })

        test('wait for success', async () => {
            const beforeAssertion = vi.fn()
            const afterAssertion = vi.fn()

            const result = await thisContext.toBeDisabled(elements, { beforeAssertion, afterAssertion, wait: 30 })

            for (const element of elements) {
                expect(element.isEnabled).toHaveBeenCalledExactlyOnceWith()
            }

            expect(executeCommandBe).toHaveBeenCalledExactlyOnceWith(elements, expect.any(Function),
                {
                    ...DEFAULT_OPTIONS,
                    afterAssertion,
                    beforeAssertion,
                    wait: 30,
                },
            )
            expect(waitUntil).toHaveBeenCalledExactlyOnceWith(expect.any(Function), undefined, { wait: 30, interval: DEFAULT_OPTIONS.interval })

            expect(result.pass).toBe(true)
            expect(beforeAssertion).toHaveBeenCalledWith({
                matcherName: 'toBeDisabled',
                options: { ...DEFAULT_OPTIONS, beforeAssertion, afterAssertion, wait: 30 }
            })
            expect(afterAssertion).toHaveBeenCalledWith({
                matcherName: 'toBeDisabled',
                options: { ...DEFAULT_OPTIONS, beforeAssertion, afterAssertion, wait: 30 },
                result
            })
        })

        test('success with toBeDisabled and command options', async () => {
            const result = await thisContext.toBeDisabled(elements)

            elements.forEach(element => {
                expect(element.isEnabled).toHaveBeenCalledExactlyOnceWith()
            })
            expect(waitUntil).toHaveBeenCalledExactlyOnceWith(expect.any(Function), undefined, { wait: 20, interval: 1 })
            expect(result.pass).toBe(true)
        })

        test('wait but failure', async () => {
            vi.mocked(elements[0].isEnabled).mockRejectedValue(new Error('some error'))

            await expect(() => thisContext.toBeDisabled(elements))
                .rejects.toThrow('some error')
        })

        test('success on the first attempt', async () => {
            const result = await thisContext.toBeDisabled(elements)

            expect(result.pass).toBe(true)
            elements.forEach(element => {
                expect(element.isEnabled).toHaveBeenCalledTimes(1)
            })
        })

        test('no wait - failure', async () => {
            vi.mocked(elements[0].isEnabled).mockResolvedValue(true)

            const result = await thisContext.toBeDisabled(elements, { wait: 0 })

            expect(result.pass).toBe(false)
            expect(elements[0].isEnabled).toHaveBeenCalledTimes(1)
            expect(elements[1].isEnabled).toHaveBeenCalledTimes(1)
        })

        test('no wait - success', async () => {
            const result = await thisContext.toBeDisabled(elements)

            expect(waitUntil).toHaveBeenCalledExactlyOnceWith(expect.any(Function), undefined, {
                wait: 20,
                interval: 1,
            })
            elements.forEach(element => {
                expect(element.isEnabled).toHaveBeenCalledExactlyOnceWith()
            })
            expect(result.pass).toBe(true)
        })

        test('not - failure - pass should be true', async () => {
            const result = await thisNotContext.toBeDisabled(elements)

            expect(result.pass).toBe(true) // failure, boolean is inverted later because of `.not`
            expect(stripAnsi(result.message())).toEqual(`\
Expect $$(\`sel\`) not to be disabled

- Expected  - 2
+ Received  + 2

  Array [
-   "not disabled",
-   "not disabled",
+   "disabled",
+   "disabled",
  ]`
            )
        })

        test('not - success - pass should be false', async () => {
            elements.forEach(element => {
                vi.mocked(element.isEnabled).mockResolvedValue(true)
            })

            const result = await thisNotContext.toBeDisabled(elements)

            expect(result.pass).toBe(false) // success, boolean is inverted later because of `.not`
        })

        test('not - failure (with wait) - pass should be true', async () => {
            const result = await thisNotContext.toBeDisabled(elements)

            expect(result.pass).toBe(true) // failure, boolean is inverted later because of `.not`
        })

        test('not - success (with wait) - pass should be false', async () => {
            elements.forEach(element => {
                vi.mocked(element.isEnabled).mockResolvedValueOnce(false)
                vi.mocked(element.isEnabled).mockResolvedValueOnce(false)
                vi.mocked(element.isEnabled).mockResolvedValue(true)
            })

            const result = await thisNotContext.toBeDisabled(elements, { wait: 500 })

            expect(waitUntil).toHaveBeenCalledExactlyOnceWith(expect.any(Function), true, {
                wait: 500,
                interval: DEFAULT_OPTIONS.interval,
            })
            expect(elements[0].isEnabled).toHaveBeenCalledTimes(3)
            expect(elements[1].isEnabled).toHaveBeenCalledTimes(3)
            expect(result.pass).toBe(false) // success, boolean is inverted later because of `.not`
        })

        test('message when both elements fail', async () => {
            const elements = await $$('sel')

            elements.forEach(element => {
                vi.mocked(element.isEnabled).mockResolvedValue(true)
            })

            const result = await thisContext.toBeDisabled(elements)
            expect(stripAnsi(result.message())).toEqual(`\
Expect $$(\`sel\`) to be disabled

- Expected  - 2
+ Received  + 2

  Array [
-   "disabled",
-   "disabled",
+   "not disabled",
+   "not disabled",
  ]`)
        })

        test('message when a single element fails', async () => {
            vi.mocked(elements[0].isEnabled).mockResolvedValue(true)

            const result = await thisContext.toBeDisabled(elements)
            expect(stripAnsi(result.message())).toEqual(`\
Expect $$(\`sel\`) to be disabled

- Expected  - 1
+ Received  + 1

  Array [
-   "disabled",
+   "not disabled",
    "disabled",
  ]`)
        })
    })

    describe('given multi-remote elements', () => {
        const browsers = () => ({ chrome: browserFactory(), firefox: browserFactory() })

        test.each([
            { name: '$()', subject: () => createMultiRemoteElementMock(browsers(), 'sel'), message: `\
Expect multi-remote<chrome, firefox>.$(\`sel\`) to be disabled

- Expected  - 1
+ Received  + 1

  Multi-remote values {
    "chrome": "disabled",
-   "firefox": "disabled",
+   "firefox": "not disabled",
  }`, notMessage: `\
Expect multi-remote<chrome, firefox>.$(\`sel\`) not to be disabled

- Expected  - 1
+ Received  + 1

  Multi-remote values {
-   "chrome": "not disabled",
+   "chrome": "disabled",
    "firefox": "not disabled",
  }` },
            { name: '$$()', subject: () => createMultiRemoteElementArrayMock(browsers(), 'sel', 2), message: `\
Expect multi-remote<chrome, firefox>.$$(\`sel\`) to be disabled

- Expected  - 2
+ Received  + 2

  Multi-remote values {
    "chrome": Array [
      "disabled",
      "disabled",
    ],
    "firefox": Array [
-     "disabled",
-     "disabled",
+     "not disabled",
+     "not disabled",
    ],
  }`, notMessage: `\
Expect multi-remote<chrome, firefox>.$$(\`sel\`) not to be disabled

- Expected  - 2
+ Received  + 2

  Multi-remote values {
    "chrome": Array [
-     "not disabled",
-     "not disabled",
+     "disabled",
+     "disabled",
    ],
    "firefox": Array [
      "not disabled",
      "not disabled",
    ],
  }` },
        ])('passes when every instance is, and fails with the value of each instance when one is not, on $name', async ({ subject, message, notMessage }) => {
            const element = subject()
            mockMultiRemoteInstanceCommand(element, 'chrome', 'isEnabled', false)
            mockMultiRemoteInstanceCommand(element, 'firefox', 'isEnabled', false)

            const pass = await thisContext.toBeDisabled(element, { wait: 0 })
            mockMultiRemoteInstanceCommand(element, 'firefox', 'isEnabled', true)
            const fail = await thisContext.toBeDisabled(element, { wait: 0 })
            const notFail = await thisNotContext.toBeDisabled(element, { wait: 0 })

            expect(pass.pass).toBe(true)
            expect(fail.pass).toBe(false)
            expect(stripAnsi(fail.message())).toEqual(message)
            expect(notFail.pass).toBe(true) // failure, boolean is inverted later because of `.not`: chrome still is
            expect(stripAnsi(notFail.message())).toEqual(notMessage)
        })
    })
})

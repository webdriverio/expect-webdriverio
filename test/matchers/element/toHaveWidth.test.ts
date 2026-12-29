import { vi, test, describe, expect, beforeEach } from 'vitest'
import { $, $$ } from '@wdio/globals'
import { toHaveWidth } from '../../../src/matchers/element/toHaveWidth.js'
import type { Size } from '../../../src/matchers/element/toHaveSize.js'
import stripAnsi from 'strip-ansi'
import { multiRemote } from '../../../src/api/index.js'
import { browserFactory, createMultiRemoteElementArrayMock, createMultiRemoteElementMock } from '../../__mocks__/@wdio/globals.js'
import { DEFAULT_OPTIONS } from '../../../src/constants.js'

vi.mock('@wdio/globals')

describe(toHaveWidth, () => {

    let thisContext: { toHaveWidth: typeof toHaveWidth }
    let thisNotContext: { toHaveWidth: typeof toHaveWidth, isNot: boolean }

    beforeEach(() => {
        thisContext = { toHaveWidth }
        thisNotContext = { toHaveWidth, isNot: true }
    })

    describe('given single element', () => {
        let el: WebdriverIO.Element

        beforeEach(async () => {
            el = await $('sel')
            vi.mocked(el.getSize).mockResolvedValue(50 as unknown as Size & number) // vitest does not support overloads function well
        })

        test('success', async () => {
            const beforeAssertion = vi.fn()
            const afterAssertion = vi.fn()

            const result = await thisContext.toHaveWidth(el, 50, { beforeAssertion, afterAssertion })

            expect(result.pass).toBe(true)
            expect(el.getSize).toHaveBeenCalledTimes(1)
            expect(beforeAssertion).toHaveBeenCalledWith({
                matcherName: 'toHaveWidth',
                expectedValue: 50,
                options: { ...DEFAULT_OPTIONS, beforeAssertion, afterAssertion }
            })
            expect(afterAssertion).toHaveBeenCalledWith({
                matcherName: 'toHaveWidth',
                expectedValue: 50,
                options: { ...DEFAULT_OPTIONS, beforeAssertion, afterAssertion },
                result
            })
        })

        test('error', async () => {
            vi.mocked(el.getSize).mockRejectedValue(new Error('some error'))

            await expect(() => thisContext.toHaveWidth(el, 10))
                .rejects.toThrow('some error')
        })

        test('success on the first attempt', async () => {
            const result = await thisContext.toHaveWidth(el, 50)

            expect(result.pass).toBe(true)
            expect(el.getSize).toHaveBeenCalledTimes(1)
        })

        test('no wait - failure', async () => {
            const result = await thisContext.toHaveWidth(el, 10, { wait: 0 })

            expect(stripAnsi(result.message())).toEqual(`\
Expect $(\`sel\`) to have width

Expected: 10
Received: 50`)
            expect(result.pass).toBe(false)
            expect(el.getSize).toHaveBeenCalledTimes(1)
        })

        test('no wait - success', async () => {
            const result = await thisContext.toHaveWidth(el, 50, { wait: 0 })

            expect(result.pass).toBe(true)
            expect(el.getSize).toHaveBeenCalledTimes(1)
        })

        test('gte and lte', async () => {
            const result = await thisContext.toHaveWidth(el, { gte: 49, lte: 51 })

            expect(result.pass).toBe(true)
            expect(el.getSize).toHaveBeenCalledTimes(1)
        })

        test('not - failure - pass should be true', async () => {
            const result = await thisNotContext.toHaveWidth(el, 50)

            expect(result.pass).toBe(true) // failure, boolean is inverted later because of `.not`
            expect(stripAnsi(result.message())).toEqual(`\
Expect $(\`sel\`) not to have width

Expected [not]: 50
Received      : 50`
            )
        })

        test('not - success - pass should be false', async () => {
            const result = await thisNotContext.toHaveWidth(el, 100)

            expect(result.pass).toBe(false) // success, boolean is inverted later because of `.not`
        })

        test('message', async () => {
            el.getSize = vi.fn().mockResolvedValue(0)

            const result = await thisContext.toHaveWidth(el, 50)

            expect(stripAnsi(result.message())).toEqual(`\
Expect $(\`sel\`) to have width

Expected: 50
Received: 0`
            )
        })
    })

    describe('given multiple elements', () => {
        let elements: WebdriverIO.ElementArray
        beforeEach(async () => {
            elements = await $$('sel')
        })

        test('wait for success', async () => {
            elements.forEach(el => vi.mocked(el.getSize).mockResolvedValue(50))
            const beforeAssertion = vi.fn()
            const afterAssertion = vi.fn()

            const result = await thisContext.toHaveWidth(elements, 50, { beforeAssertion, afterAssertion, wait: 500 } )

            expect(result.pass).toBe(true)
            elements.forEach(el => expect(el.getSize).toHaveBeenCalledTimes(1))
            expect(beforeAssertion).toHaveBeenCalledWith({
                matcherName: 'toHaveWidth',
                expectedValue: 50,
                options: { ...DEFAULT_OPTIONS, beforeAssertion, afterAssertion, wait: 500 }
            })
            expect(afterAssertion).toHaveBeenCalledWith({
                matcherName: 'toHaveWidth',
                expectedValue: 50,
                options: { ...DEFAULT_OPTIONS, beforeAssertion, afterAssertion, wait: 500 },
                result
            })
        })

        test('wait but failure', async () => {
            elements.forEach(el => vi.mocked(el.getSize).mockRejectedValue(new Error('some error')))

            await expect(() => thisContext.toHaveWidth(elements, 10))
                .rejects.toThrow('some error')
        })

        test('success on the first attempt', async () => {
            elements.forEach(el => vi.mocked(el.getSize).mockResolvedValue(50))

            const result = await thisContext.toHaveWidth(elements, 50)

            expect(result.pass).toBe(true)
            elements.forEach(el => expect(el.getSize).toHaveBeenCalledTimes(1))
        })

        test('no wait - failure', async () => {
            elements.forEach(el => vi.mocked(el.getSize).mockResolvedValue(50))

            const result = await thisContext.toHaveWidth(elements, 10, { wait: 0 })

            expect(stripAnsi(result.message())).toEqual(`\
Expect $$(\`sel\`) to have width

- Expected  - 2
+ Received  + 2

  Array [
-   10,
-   10,
+   50,
+   50,
  ]`
            )
            expect(result.pass).toBe(false)
            elements.forEach(el => expect(el.getSize).toHaveBeenCalledTimes(1))
        })

        test('no wait - success', async () => {
            elements.forEach(el => vi.mocked(el.getSize).mockResolvedValue(50))

            const result = await thisContext.toHaveWidth(elements, 50, { wait: 0 })

            expect(result.pass).toBe(true)
            elements.forEach(el => expect(el.getSize).toHaveBeenCalledTimes(1))
        })

        test('gte and lte', async () => {
            elements.forEach(el => vi.mocked(el.getSize).mockResolvedValue(50))

            const result = await thisContext.toHaveWidth(elements, { gte: 49, lte: 51 })

            expect(result.pass).toBe(true)
            elements.forEach(el => expect(el.getSize).toHaveBeenCalledTimes(1))
        })

        test('not - failure - pass should be true', async () => {
            elements.forEach(el => vi.mocked(el.getSize).mockResolvedValue(50))

            const result = await thisNotContext.toHaveWidth(elements, 50)

            expect(result.pass).toBe(true) // failure, boolean is inverted later because of `.not`
            expect(stripAnsi(result.message())).toEqual(`\
Expect $$(\`sel\`) not to have width

Expected [not]: [50, 50]
Received      : [50, 50]`
            )
        })

        test('not - failure lte - pass should be true', async () => {
            elements.forEach(el => vi.mocked(el.getSize).mockResolvedValue(50))

            const result = await thisNotContext.toHaveWidth(elements, { lte: 51 })

            expect(result.pass).toBe(true) // failure, boolean is inverted later because of `.not`
            expect(stripAnsi(result.message())).toEqual(`\
Expect $$(\`sel\`) not to have width

Expected [not]: [<= 51, <= 51]
Received      : [50, 50]`
            )
        })

        test('not - failure lte only first element - pass should be true', async () => {
            elements.forEach(el => vi.mocked(el.getSize).mockResolvedValue(50))

            const result = await thisNotContext.toHaveWidth(elements, [{ lte: 51 }, 51])

            expect(result.pass).toBe(true) // failure, boolean is inverted later because of `.not`
            expect(stripAnsi(result.message())).toEqual(`\
Expect $$(\`sel\`) not to have width

Expected [not]: [<= 51, 51]
Received      : [50, 50]`
            )
        })

        test('not - failure gte - pass should be true', async () => {
            elements.forEach(el => vi.mocked(el.getSize).mockResolvedValue(50))

            const result = await thisNotContext.toHaveWidth(elements, { gte: 49 })

            expect(result.pass).toBe(true) // failure, boolean is inverted later because of `.not`
            expect(stripAnsi(result.message())).toEqual(`\
Expect $$(\`sel\`) not to have width

Expected [not]: [>= 49, >= 49]
Received      : [50, 50]`
            )
        })

        test('not - success - pass should be false', async () => {
            const result = await thisNotContext.toHaveWidth(elements, 10)

            expect(result.pass).toBe(false) // success, boolean is inverted later because of `.not`
        })

        test('message', async () => {
            elements.forEach(el => vi.mocked(el.getSize).mockResolvedValue(0))

            const result = await thisContext.toHaveWidth(elements, 50)

            expect(stripAnsi(result.message())).toEqual(`\
Expect $$(\`sel\`) to have width

- Expected  - 2
+ Received  + 2

  Array [
-   50,
-   50,
+   0,
+   0,
  ]`)
        })
    })

    describe('given multi-remote elements', () => {
        const browsers = () => ({ chrome: browserFactory(), firefox: browserFactory() })

        test.each([
            { name: '$()', subject: () => createMultiRemoteElementMock(browsers(), 'sel') },
            { name: '$$()', subject: () => createMultiRemoteElementArrayMock(browsers(), 'sel', 2) },
        ])('rejects a plain object, per-instance values require expect.multiRemote(), on $name', async ({ subject }) => {
            // A plain object is a NumberMatcher, not per-instance values: the public types reject it (test-types/)
            await expect(thisContext.toHaveWidth(subject(), { chrome: { gte: 1 }, firefox: { gte: 1 } }, { wait: 0 })).rejects.toThrow('Invalid NumberMatcher')
        })

        test.each([
            { name: '$()', subject: () => createMultiRemoteElementMock(browsers(), 'sel'), message: `\
Expect multi-remote<chrome, firefox>.$(\`sel\`) to have width

- Expected  - 1
+ Received  + 1

  Multi-remote values {
    "chrome": >= 1,
-   "firefox": <= 0,
+   "firefox": 100,
  }` },
            { name: '$$()', subject: () => createMultiRemoteElementArrayMock(browsers(), 'sel', 2), message: `\
Expect multi-remote<chrome, firefox>.$$(\`sel\`) to have width

- Expected  - 2
+ Received  + 2

  Multi-remote values {
    "chrome": Array [
      >= 1,
      >= 1,
    ],
    "firefox": Array [
-     <= 0,
-     <= 0,
+     100,
+     100,
    ],
  }` },
        ])('checks one NumberMatcher per instance with expect.multiRemote() on $name', async ({ subject, message }) => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

            const pass = await thisContext.toHaveWidth(subject(), multiRemote({ chrome: { gte: 1 }, firefox: { gte: 1 } }), { wait: 0 })
            const fail = await thisContext.toHaveWidth(subject(), multiRemote({ chrome: { gte: 1 }, firefox: { lte: 0 } }), { wait: 0 })

            expect(pass.pass).toBe(true)
            expect(fail.pass).toBe(false)
            expect(stripAnsi(fail.message())).toEqual(message)
            expect(warn).not.toHaveBeenCalled()
        })

        test('fails expect.multiRemote() on a non multi-remote element', async () => {
            // Per-instance values are only for multi-remote elements. The public types accept it (any asymmetric matcher fits
            // `PartialMatcher`), so this runtime check is the guard
            const result = await thisContext.toHaveWidth(await $('sel'), multiRemote({ chrome: { gte: 1 }, firefox: { gte: 1 } }), { wait: 0 })

            expect(result.pass).toBe(false)
            expect(stripAnsi(result.message())).toEqual(`\
Expect $(\`sel\`) to have width

Expected: {"chrome": >= 1, "firefox": >= 1}
Received: 100`)
        })
    })
})

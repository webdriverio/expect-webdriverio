import { vi, test, describe, expect, beforeEach } from 'vitest'
import { $, $$ } from '@wdio/globals'
import { toHaveStyle } from '../../../src/matchers/element/toHaveStyle.js'
import type { ParsedCSSValue } from 'webdriverio'
import stripAnsi from 'strip-ansi'
import { browserFactory, createMultiRemoteElementArrayMock, createMultiRemoteElementMock } from '../../__mocks__/@wdio/globals.js'
import { multiRemote } from '../../../src/api/index.js'
import { expect as wdioExpect } from '../../../src/index.js'
import { DEFAULT_OPTIONS } from '../../../src/constants.js'

vi.mock('@wdio/globals')

describe(toHaveStyle, () => {

    let thisContext: { toHaveStyle: typeof toHaveStyle }
    let thisNotContext: { isNot: true; toHaveStyle: typeof toHaveStyle }

    beforeEach(() => {
        thisContext = { toHaveStyle }
        thisNotContext = { isNot: true, toHaveStyle }
    })

    describe('given a single element', () => {
        let el: WebdriverIO.Element

        const mockStyle: { [key: string]: string; } = {
            'font-family': 'Faktum',
            'font-size': '26px',
            'color': '#000'
        }

        beforeEach(async () => {
            el = await $('sel')
            vi.mocked(el.getCSSProperty).mockImplementation(async (property: string) =>
                ({ value: mockStyle[property], parsed: {} } satisfies ParsedCSSValue)
            )
        })

        test('wait for success', async () => {
            vi.mocked(el.getCSSProperty).mockResolvedValueOnce({ value: 'Wrong Value', parsed: {} })
                .mockImplementation(async (property: string) => {
                    return { value: mockStyle[property], parsed: {} }
                })
            const beforeAssertion = vi.fn()
            const afterAssertion = vi.fn()

            const result = await thisContext.toHaveStyle(el, mockStyle, { ignoreCase: true, beforeAssertion, afterAssertion, wait: 500 })

            expect(result.pass).toBe(true)
            expect(el.getCSSProperty).toHaveBeenCalledTimes(6)
            expect(beforeAssertion).toHaveBeenCalledWith({
                matcherName: 'toHaveStyle',
                expectedValue: mockStyle,
                options: { ...DEFAULT_OPTIONS, ignoreCase: true, beforeAssertion, afterAssertion, wait: 500 }
            })
            expect(afterAssertion).toHaveBeenCalledWith({
                matcherName: 'toHaveStyle',
                expectedValue: mockStyle,
                options: { ...DEFAULT_OPTIONS, ignoreCase: true, beforeAssertion, afterAssertion, wait: 500 },
                result
            })
        })

        test('wait but failure', async () => {
            vi.mocked(el.getCSSProperty).mockRejectedValue(new Error('some error'))

            await expect(() => thisContext.toHaveStyle(el, mockStyle, { ignoreCase: true, wait: 1 }))
                .rejects.toThrow('some error')
        })

        test('success on the first attempt', async () => {
            const result = await thisContext.toHaveStyle(el, mockStyle, { wait: 1, ignoreCase: true })

            expect(result.pass).toBe(true)
            expect(el.getCSSProperty).toHaveBeenCalledTimes(3)
        })

        test('no wait - failure', async () => {
            vi.mocked(el.getCSSProperty).mockResolvedValue({ value: 'Wrong Value', parsed: {} })

            const result = await thisContext.toHaveStyle(el, mockStyle, { wait: 0 })

            expect(result.pass).toBe(false)
            expect(el.getCSSProperty).toHaveBeenCalledTimes(3)
        })

        test('no wait - success', async () => {
            const result = await thisContext.toHaveStyle(el, mockStyle, { wait: 0 })

            expect(result.pass).toBe(true)
            expect(el.getCSSProperty).toHaveBeenCalledTimes(3)
        })

        test('not - failure - pass should be true', async () => {
            const result = await thisNotContext.toHaveStyle(el, mockStyle)

            expect(result.pass).toBe(true) // failure, boolean is inverted later because of `.not`
            expect(stripAnsi(result.message())).toEqual(`\
Expect $(\`sel\`) not to have style

Expected [not]: {"color": "#000", "font-family": "Faktum", "font-size": "26px"}
Received      : {"color": "#000", "font-family": "Faktum", "font-size": "26px"}`
            )
        })

        test('not - success - pass should be false', async () => {
            const wrongStyle: { [key: string]: string; } = {
                'font-family': 'Incorrect Font',
                'font-size': '100px',
                'color': '#fff'
            }

            const result = await thisNotContext.toHaveStyle(el, wrongStyle)

            expect(result.pass).toBe(false) // success, boolean is inverted later because of `.not`
        })

        test('message shows correctly', async () => {
            vi.mocked(el.getCSSProperty).mockResolvedValue({ value: 'Wrong Value', parsed: {} })

            const result = await thisContext.toHaveStyle(el, 'WebdriverIO' as any)

            expect(stripAnsi(result.message())).toEqual(`\
Expect $(\`sel\`) to have style

Expected: "WebdriverIO"
Received: {"0": "Wrong Value", "1": "Wrong Value", "10": "Wrong Value", "2": "Wrong Value", "3": "Wrong Value", "4": "Wrong Value", "5": "Wrong Value", "6": "Wrong Value", "7": "Wrong Value", "8": "Wrong Value", "9": "Wrong Value"}`
            )
        })

        test('success if style matches with ignoreCase', async () => {
            const actualStyle: { [key: string]: string; } = {
                'font-family': 'Faktum',
                'font-size': '26px',
                'color': '#fff'
            }

            vi.mocked(el.getCSSProperty).mockImplementation(async (property: string) =>({ value: actualStyle[property], parsed: {} }))

            const alteredCaseStyle: { [key: string]: string; } = {
                'font-family': 'FaKtum',
                'font-size': '26px',
                'color': '#FFF'
            }

            const result = await thisContext.toHaveStyle(el, alteredCaseStyle, { wait: 0, ignoreCase: true })

            expect(result.pass).toBe(true)
            expect(el.getCSSProperty).toHaveBeenCalledTimes(3)
        })

        test('success if style matches with trim', async () => {
            const actualStyle: { [key: string]: string; } = {
                'font-family': '   Faktum   ',
                'font-size': '   26px   ',
                'color': '    #fff     '
            }

            vi.mocked(el.getCSSProperty).mockImplementation(async (property: string) => ({ value: actualStyle[property], parsed: {} }))

            const alteredSpaceStyle: { [key: string]: string; } = {
                'font-family': 'Faktum',
                'font-size': '26px',
                'color': '#fff'
            }

            const result = await thisContext.toHaveStyle(el, alteredSpaceStyle, { wait: 0, trim: true })
            expect(result.pass).toBe(true)
            expect(el.getCSSProperty).toHaveBeenCalledTimes(3)
        })

        // As in `toHaveText`: the options change the actual value, and the expected value is compared as written
        test.each([
            { name: 'an exact value', expected: ' red ', options: {} },
            { name: 'containing', expected: ' re', options: { containing: true } },
        ])('fails when the expected value has spaces: trim applies to the actual value only, with $name', async ({ expected, options }) => {
            vi.mocked(el.getCSSProperty).mockResolvedValue({ value: 'red', parsed: {} })

            const result = await thisContext.toHaveStyle(el, { color: expected }, { wait: 0, ...options })

            expect(result.pass).toBe(false)
        })

        test('success if style matches with containing', async () => {
            const result = await thisContext.toHaveStyle(
                el,
                {
                    'font-family': 'Faktum',
                    'font-size': '26',
                    color: '000',
                },
                { wait: 1, containing: true }
            )
            expect(result.pass).toBe(true)
            expect(el.getCSSProperty).toHaveBeenCalledTimes(3)
        })

        test('failure if an earlier property mismatches with containing', async () => {
            // regression: each property's result used to overwrite the previous one, so a
            // mismatch on any but the last property was silently discarded
            const result = await thisContext.toHaveStyle(
                el,
                {
                    color: 'totally-wrong',
                    'font-family': 'Faktum',
                },
                { wait: 0, containing: true }
            )
            expect(result.pass).toBe(false)
        })

        test('failure if an earlier property mismatches with atStart', async () => {
            const result = await thisContext.toHaveStyle(
                el,
                {
                    color: 'totally-wrong',
                    'font-family': 'Faktum',
                },
                { wait: 0, atStart: true }
            )
            expect(result.pass).toBe(false)
        })

        test('failure if an earlier property mismatches with atEnd', async () => {
            const result = await thisContext.toHaveStyle(
                el,
                {
                    'font-family': 'totally-wrong',
                    color: '000',
                },
                { wait: 0, atEnd: true }
            )
            expect(result.pass).toBe(false)
        })

        test('success if style matches with atStart', async () => {
            const actualStyle: { [key: string]: string } = {
                'font-family': 'Faktum Lorem ipsum dolor sit amet',
                'text-rendering': 'optimizeLegibility',
                'overflow-wrap': 'break-word',
            }
            vi.mocked(el.getCSSProperty).mockImplementation(async (property: string) => ({ value: actualStyle[property], parsed: {} }))

            const result = await thisContext.toHaveStyle(
                el,
                {
                    'font-family': 'Faktum',
                    'text-rendering': 'optimize',
                    'overflow-wrap': 'break',
                },
                { atStart: true }
            )
            expect(result.pass).toBe(true)
            expect(el.getCSSProperty).toHaveBeenCalledTimes(3)
        })

        test('success if style matches with atEnd', async () => {
            const actualStyle: { [key: string]: string } = {
                'font-family': 'Faktum Lorem ipsum dolor sit amet',
                'text-rendering': 'optimizeLegibility',
                'overflow-wrap': 'break-word',
            }
            vi.mocked(el.getCSSProperty).mockImplementation(async (property: string) => ({ value: actualStyle[property], parsed: {} }))

            const result = await thisContext.toHaveStyle(
                el,
                {
                    'font-family': 'sit amet',
                    'text-rendering': 'Legibility',
                    'overflow-wrap': '-word',
                },
                { atEnd: true }
            )
            expect(result.pass).toBe(true)
            expect(el.getCSSProperty).toHaveBeenCalledTimes(3)
        })

        test('success if style matches with atIndex', async () => {
            const actualStyle: { [key: string]: string } = {
                'font-family': 'Faktum Lorem ipsum dolor sit amet',
                'text-rendering': 'optimizeLegibility',
                'overflow-wrap': 'break-word',
            }
            vi.mocked(el.getCSSProperty).mockImplementation(async (property: string) => ({ value: actualStyle[property], parsed: {} }))

            const result = await thisContext.toHaveStyle(el,
                {
                    'font-family': 'tum Lorem ipsum dolor sit amet',
                    'text-rendering': 'imizeLegibility',
                    'overflow-wrap': 'ak-word',
                },
                { atIndex: 3 })

            expect(result.pass).toBe(true)
            expect(el.getCSSProperty).toHaveBeenCalledTimes(3)
        })

        test('failure if an earlier property mismatches with atIndex', async () => {
            const actualStyle: { [key: string]: string } = {
                'font-family': 'Faktum Lorem ipsum dolor sit amet',
                'text-rendering': 'optimizeLegibility',
            }
            vi.mocked(el.getCSSProperty).mockImplementation(async (property: string) => ({ value: actualStyle[property], parsed: {} }))

            const result = await thisContext.toHaveStyle(el,
                {
                    'font-family': 'totally-wrong',
                    'text-rendering': 'imizeLegibility',
                },
                { wait: 0, atIndex: 3 })

            expect(result.pass).toBe(false)
        })

        test('failure if an earlier property mismatches with replace', async () => {
            const result = await thisContext.toHaveStyle(el,
                {
                    color: 'totally-wrong',
                    'font-family': 'Faktum',
                },
                { wait: 0, replace: [/-/g, ''] })

            expect(result.pass).toBe(false)
        })

        test('success if style matches with atIndex 0', async () => {
            // regression: `atIndex` was checked with a plain truthy test, so `atIndex: 0` was
            // silently ignored and fell through to a strict equality check instead. Using a
            // prefix of the actual value ('Fak' of 'Faktum') means the strict-equality fallback
            // would fail, so this only passes with atIndex actually applied.
            const result = await thisContext.toHaveStyle(el,
                {
                    'font-family': 'Fak',
                },
                { atIndex: 0 })

            expect(result.pass).toBe(true)
        })

        test('fails with an array as expected', async () => {

            // @ts-expect-error testing invalid input
            const result = await thisContext.toHaveStyle(el, [])

            expect(result.pass).toBe(false)
            expect(stripAnsi(result.message())).toEqual(`\
Expect $(\`sel\`) to have style

Expected: []
Received: undefined`
            )
        })
    })

    describe('given multiple elements', () => {
        let elements: WebdriverIO.ElementArray

        const mockStyle: { [key: string]: string; } = {
            'font-family': 'Faktum',
            'font-size': '26px',
            'color': '#000'
        }

        beforeEach(async () => {
            elements = await $$('elements')
            elements.forEach(el => {
                vi.mocked(el.getCSSProperty).mockImplementation(async (property: string) =>
                    ({ value: mockStyle[property], parsed: {} } satisfies ParsedCSSValue)
                )
            })
        })

        test('wait for success - single expected value', async () => {
            elements.forEach(el => {
                vi.mocked(el.getCSSProperty).mockResolvedValueOnce({ value: 'Wrong Value', parsed: {} })
                    .mockImplementation(async (property: string) => {
                        return { value: mockStyle[property], parsed: {} }
                    })
            })

            const result = await thisContext.toHaveStyle(elements, mockStyle)

            expect(result.pass).toBe(true)
        })

        test('wait for success - multiple expected values', async () => {
            elements.forEach(el => {
                vi.mocked(el.getCSSProperty).mockResolvedValueOnce({ value: 'Wrong Value', parsed: {} })
                    .mockImplementation(async (property: string) => {
                        return { value: mockStyle[property], parsed: {} }
                    })
            })

            const result = await thisContext.toHaveStyle(elements, [mockStyle, mockStyle])

            expect(result.pass).toBe(true)
        })

        test('fails - not enough expected values', async () => {
            elements.forEach(el => {
                vi.mocked(el.getCSSProperty).mockResolvedValueOnce({ value: 'Wrong Value', parsed: {} })
                    .mockImplementation(async (property: string) => {
                        return { value: mockStyle[property], parsed: {} }
                    })
            })

            const result = await thisContext.toHaveStyle(elements, [mockStyle])

            expect(result.pass).toBe(false)
            expect(stripAnsi(result.message())).toEqual(`\
Expect $$(\`elements\`) to have style

- Expected  - 0
+ Received  + 1

  Array [
    Object {
      "color": "#000",
      "font-family": "Faktum",
      "font-size": "26px",
    },
+   undefined,
  ]`
            )
        })

        test('fails - too many expected values', async () => {
            elements.forEach(el => {
                vi.mocked(el.getCSSProperty).mockResolvedValueOnce({ value: 'Wrong Value', parsed: {} })
                    .mockImplementation(async (property: string) => {
                        return { value: mockStyle[property], parsed: {} }
                    })
            })

            const result = await thisContext.toHaveStyle(elements, [mockStyle, mockStyle, mockStyle])

            expect(result.pass).toBe(false)
            expect(stripAnsi(result.message())).toEqual(`\
Expect $$(\`elements\`) to have style

- Expected  - 5
+ Received  + 1

  Array [
    Object {
      "color": "#000",
      "font-family": "Faktum",
      "font-size": "26px",
    },
    Object {
      "color": "#000",
      "font-family": "Faktum",
      "font-size": "26px",
    },
-   Object {
-     "color": "#000",
-     "font-family": "Faktum",
-     "font-size": "26px",
-   },
+   undefined,
  ]`
            )
        })

        test('fails - empty expected values', async () => {
            elements.forEach(el => {
                vi.mocked(el.getCSSProperty).mockResolvedValueOnce({ value: 'Wrong Value', parsed: {} })
                    .mockImplementation(async (property: string) => {
                        return { value: mockStyle[property], parsed: {} }
                    })
            })

            const result = await thisContext.toHaveStyle(elements, [])

            expect(result.pass).toBe(false)
            expect(stripAnsi(result.message())).toEqual(`\
Expect $$(\`elements\`) to have style

- Expected  - 1
+ Received  + 4

- Array []
+ Array [
+   undefined,
+   undefined,
+ ]`
            )
        })

        test('fails - empty array for first expected values - edge case crashing flagged by Greptile', async () => {
            elements.forEach(el => {
                vi.mocked(el.getCSSProperty).mockResolvedValueOnce({ value: 'Wrong Value', parsed: {} })
                    .mockImplementation(async (property: string) => {
                        return { value: mockStyle[property], parsed: {} }
                    })
            })

            // @ts-expect-error testing invalid input
            const result = await thisContext.toHaveStyle(elements, [[]])

            expect(result.pass).toBe(false)
        })
    })

    describe('given multi-remote elements', () => {
        const style = { color: 'colorValue' }

        test.each([
            { name: '$()', subject: () => createMultiRemoteElementMock({ chrome: browserFactory(), firefox: browserFactory() }, 'sel'), message: `\
Expect multi-remote<chrome, firefox>.$(\`sel\`) to have style

- Expected  - 1
+ Received  + 1

  Multi-remote values {
    "chrome": Object {
      "color": "colorValue",
    },
    "firefox": Object {
-     "color": "other",
+     "color": "colorValue",
    },
  }` },
            { name: '$$()', subject: () => createMultiRemoteElementArrayMock({ chrome: browserFactory(), firefox: browserFactory() }, 'sel', 2), message: `\
Expect multi-remote<chrome, firefox>.$$(\`sel\`) to have style

- Expected  - 2
+ Received  + 2

  Multi-remote values {
    "chrome": Array [
      Object {
        "color": "colorValue",
      },
      Object {
        "color": "colorValue",
      },
    ],
    "firefox": Array [
      Object {
-       "color": "other",
+       "color": "colorValue",
      },
      Object {
-       "color": "other",
+       "color": "colorValue",
      },
    ],
  }` },
        ])('checks the same style or one style per instance with expect.multiRemote() on $name', async ({ subject, message }) => {
            const same = await thisContext.toHaveStyle(subject(), style, { wait: 0 })
            const perInstance = await thisContext.toHaveStyle(subject(), multiRemote({ chrome: style, firefox: style }), { wait: 0 })
            const fail = await thisContext.toHaveStyle(subject(), multiRemote({ chrome: style, firefox: { color: 'other' } }), { wait: 0 })

            expect(same.pass).toBe(true)
            expect(perInstance.pass).toBe(true)
            expect(fail.pass).toBe(false)
            expect(stripAnsi(fail.message())).toEqual(message)
        })

        test('does not treat a plain object as per-instance styles', async () => {
            const element = createMultiRemoteElementMock({ chrome: browserFactory(), firefox: browserFactory() }, 'sel')

            // @ts-expect-error per-instance styles require expect.multiRemote()
            const result = await thisContext.toHaveStyle(element, { chrome: style, firefox: style }, { wait: 0 })

            expect(result.pass).toBe(false)
            expect(stripAnsi(result.message())).toEqual(`\
Expect multi-remote<chrome, firefox>.$(\`sel\`) to have style

- Expected  - 12
+ Received  +  4

  Multi-remote values {
    "chrome": Object {
-     "chrome": Object {
-       "color": "colorValue",
+     "chrome": "colorValue",
+     "firefox": "colorValue",
    },
    "firefox": Object {
-       "color": "colorValue",
-     },
-   },
-   "firefox": Object {
-     "chrome": Object {
-       "color": "colorValue",
-     },
-     "firefox": Object {
-       "color": "colorValue",
-     },
+     "chrome": "colorValue",
+     "firefox": "colorValue",
    },
  }`)
        })
    })

    // Each value is a string value: the same compare and the same message as `toHaveText`
    describe('each value as in toHaveText', () => {
        let el: WebdriverIO.Element
        const css: Record<string, string> = { 'color': '  RED  ', 'font-size': '12px' }

        beforeEach(async () => {
            el = await $('sel')
            vi.mocked(el.getCSSProperty).mockImplementation(async (property: string) => ({ value: css[property], parsed: {} }))
        })

        test('applies the string options to expect.oneOf() in the styles of $$() and of expect.multiRemote()', async () => {
            const elements = await $$('sel')
            elements.forEach((element) => vi.mocked(element.getCSSProperty).mockResolvedValue({ value: 'block', parsed: {} }))
            const multiRemoteElements = createMultiRemoteElementArrayMock({ chrome: browserFactory(), firefox: browserFactory() }, 'sel', 1)
            multiRemoteElements.forEach((element) => ['chrome', 'firefox'].forEach((name) =>
                vi.mocked(element.getInstance(name).getCSSProperty).mockResolvedValue({ value: 'block', parsed: {} })))

            const result = await thisContext.toHaveStyle(elements, elements.map(() => ({ display: wdioExpect.oneOf('BLOCK') })) as never, { wait: 0, ignoreCase: true })
            const perInstance = await thisContext.toHaveStyle(multiRemoteElements, multiRemote({ chrome: [{ display: wdioExpect.oneOf('BLOCK') }], firefox: [{ display: 'block' }] }), { wait: 0, ignoreCase: true })

            expect(result.pass).toBe(true)
            expect(perInstance.pass).toBe(true)
        })

        test.each([
            { name: 'a CSS value 0 without unit, which WebdriverIO gives as a number', css: 0, expected: '0', pass: true },
            { name: 'a CSS value 700 without unit', css: 700, expected: '700', pass: true },
            { name: 'replace before ignoreCase: BLOCK becomes XLOCK, then xlock', css: 'BLOCK', expected: 'xlock', options: { replace: ['B', 'X'] as [string, string], ignoreCase: true }, pass: true },
            { name: 'replace before ignoreCase: not block', css: 'BLOCK', expected: 'block', options: { replace: ['B', 'X'] as [string, string], ignoreCase: true }, pass: false },
        ])('compares $name', async ({ css, expected, options, pass }) => {
            vi.mocked(el.getCSSProperty).mockResolvedValue({ value: css, parsed: {} } as never)

            const result = await thisContext.toHaveStyle(el, { display: expected }, { wait: 0, ...options })

            expect(result.pass).toBe(pass)
        })

        test('applies replace before a position option', async () => {
            const result = await thisContext.toHaveStyle(el, { color: 'GRE' }, { wait: 0, containing: true, replace: ['RED', 'GREEN'] })

            expect(result.pass).toBe(true)
        })

        test.each([
            { name: 'a RegExp', value: /re/i },
            { name: 'expect.stringContaining()', value: wdioExpect.stringContaining('RE') },
            { name: 'expect.oneOf()', value: wdioExpect.oneOf('blue', 'red') },
        ])('accepts $name as a value', async ({ value }) => {
            const result = await thisContext.toHaveStyle(el, { color: value as never }, { wait: 0, ignoreCase: true })
            const negated = await thisNotContext.toHaveStyle(el, { color: value as never }, { wait: 0, ignoreCase: true })

            expect(result.pass).toBe(true)
            expect(negated.pass).toBe(true) // failure, inverted later because of `.not`
        })

        test('shows the value as is, the compared value, and the options on the expected value', async () => {
            const result = await thisContext.toHaveStyle(el, { 'color': 'blue', 'font-size': '12px' }, { wait: 0, ignoreCase: true })

            expect(stripAnsi(result.message())).toEqual(`\
Expect $(\`sel\`) to have style

- Expected  - 1
+ Received  + 1

  Object {
-   "color": trimmedIgnoringCase<"blue">,
+   "color": "  RED  ", (compared as "red")
    "font-size": ignoringCase<"12px">,
  }`)
        })

        test.each([
            { name: 'containing', options: { containing: true }, compared: 'RED', expected: 'containingTrimmed<"blue">' },
            { name: 'ignoreCase and atStart', options: { ignoreCase: true, atStart: true }, compared: 'red', expected: 'startingWithTrimmedIgnoringCase<"blue">' },
            { name: 'replace', options: { replace: ['RED', 'GREEN'] as [string, string] }, compared: 'GREEN', expected: 'trimmedReplacing<"blue">' },
        ])('shows the value as is with $name, not the changed value', async ({ options, compared, expected }) => {
            const result = await thisContext.toHaveStyle(el, { color: 'blue' }, { wait: 0, ...options })

            expect(stripAnsi(result.message())).toContain(`\
-   "color": ${expected},
+   "color": "  RED  ", (compared as "${compared}")`)
        })
    })
})

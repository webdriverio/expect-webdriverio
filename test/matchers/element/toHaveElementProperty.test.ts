import { vi, test, describe, expect, beforeEach } from 'vitest'
import { $, $$ } from '@wdio/globals'

import { toHaveElementProperty } from '../../../src/matchers/element/toHaveElementProperty.js'
import stripAnsi from 'strip-ansi'
import { jasmine } from '../../__fixtures__/jasmine.js'
import { waitUntil } from '../../../src/utils.js'
import { expect as wdioExpect } from '../../../src/index.js'

import { multiRemote } from '../../../src/api/index.js'
import { browserFactory, createMultiRemoteElementArrayMock, createMultiRemoteElementMock } from '../../__mocks__/@wdio/globals.js'
import { mockMultiRemoteElementsCommand, mockMultiRemoteInstanceCommand } from '../../__fixtures__/utils.js'
import { DEFAULT_OPTIONS } from '../../../src/constants.js'
vi.mock('@wdio/globals')

describe(toHaveElementProperty, () => {
    const thisContext = { toHaveElementProperty }
    const thisIsNotContext = { isNot: true, toHaveElementProperty }

    describe('given a single element', () => {
        let el: ChainablePromiseElement

        beforeEach(() => {
            el = $('sel')
            vi.mocked(el.getProperty).mockResolvedValue('iphone')
        })

        test('ignore case of stringified value', async () => {
            const beforeAssertion = vi.fn()
            const afterAssertion = vi.fn()

            const result = await thisContext.toHaveElementProperty(el, 'myPropertyName', 'iPhone', { wait: 0, ignoreCase: true, beforeAssertion, afterAssertion })

            expect(waitUntil).toHaveBeenCalledWith(expect.any(Function), undefined, { wait: 0, interval: DEFAULT_OPTIONS.interval })
            expect(result.pass).toBe(true)
            expect(el.getProperty).toHaveBeenCalledTimes(1)
            expect(beforeAssertion).toHaveBeenCalledWith({
                matcherName: 'toHaveElementProperty',
                expectedValue: ['myPropertyName', 'iPhone'],
                options: { ...DEFAULT_OPTIONS, wait: 0, ignoreCase: true, beforeAssertion, afterAssertion }
            })
            expect(afterAssertion).toHaveBeenCalledWith({
                matcherName: 'toHaveElementProperty',
                expectedValue: ['myPropertyName', 'iPhone'],
                options: { ...DEFAULT_OPTIONS, wait: 0, ignoreCase: true, beforeAssertion, afterAssertion },
                result
            })
        })

        test('success with when property value is number and expected is the same number', async () => {
            vi.mocked(el.getProperty).mockResolvedValue(5)

            const result = await thisContext.toHaveElementProperty(el, 'myPropertyName', 5)

            expect(result.pass).toBe(true)
        })

        test('fail with when property value is number and expected is the not same number', async () => {
            vi.mocked(el.getProperty).mockResolvedValue(5)

            const result = await thisContext.toHaveElementProperty(el, 'myPropertyName', 10)

            expect(result.pass).toBe(false)
            expect(stripAnsi(result.message())).toEqual(`\
Expect $(\`sel\`) to have property myPropertyName

Expected: 10
Received: 5`
            )
        })

        test('fail with when property value is number and expected is a string without asString option', async () => {
            vi.mocked(el.getProperty).mockResolvedValue(5)

            const result = await thisContext.toHaveElementProperty(el, 'myPropertyName', '5')

            expect(result.pass).toBe(false)
            expect(stripAnsi(result.message())).toEqual(`\
Expect $(\`sel\`) to have property myPropertyName

Expected: "5"
Received: 5`
            )
        })

        test('success with when property value is number and expected is a string with asString option', async () => {
            vi.mocked(el.getProperty).mockResolvedValue(5)

            const result = await thisContext.toHaveElementProperty(el, 'myPropertyName', '5', { asString: true })

            expect(result.pass).toBe(true)
        })

        test('success when the property value is an equal plain object', async () => {
            vi.mocked(el.getProperty).mockResolvedValue( { foo: 'bar' } )

            const result = await thisContext.toHaveElementProperty(el, 'myPropertyName', { foo: 'bar' } )

            expect(result.pass).toBe(true)
        })

        test('failure and unsupported type when property value is an array', async () => {
            vi.mocked(el.getProperty).mockResolvedValue( { foo: 'bar' } )

            // An array on $() is rejected by the public types (test-types/)
            const result = await thisContext.toHaveElementProperty(el, 'myPropertyName', [{ foo: 'bar' }] as never)
            expect(result.pass).toBe(false)
            expect(stripAnsi(result.message())).toEqual(`\
Expect $(\`sel\`) to have property myPropertyName

Expected: [{"foo": "bar"}]
Received: {"foo": "bar"}`
            )
        })

        test('assymeric match with vitest asymmetrics matcher', async () => {
            const result = await thisContext.toHaveElementProperty(el, 'myPropertyName', expect.stringContaining('phone'))
            expect(result.pass).toBe(true)
        })

        test('assymeric match with jasmine matcher', async () => {
            const result = await thisContext.toHaveElementProperty(el, 'myPropertyName', jasmine.stringContaining('phone'))
            expect(result.pass).toBe(true)
        })

        test('not - success - should return pass=false if values dont match', async () => {
            const result = await thisIsNotContext.toHaveElementProperty(el, 'myPropertyName', 'foobar')

            expect(result.pass).toBe(false) // success, boolean is inverted later because of `.not`
        })

        test('not - failure - should return true if values match', async () => {
            const result = await thisIsNotContext.toHaveElementProperty(el, 'myPropertyName', 'iphone')

            expect(result.pass).toBe(true) // failure, boolean is inverted later because of `.not`
            expect(stripAnsi(result.message())).toEqual(`\
Expect $(\`sel\`) not to have property myPropertyName

Expected [not]: "iphone"
Received      : "iphone"`)
        })

        test('with RegExp should return true if values match', async () => {
            const result = await thisContext.toHaveElementProperty(el, 'myPropertyName', /iPhOnE/i)

            expect(result.pass).toBe(true)
        })

        describe('when using any/anything asymmetric matchers', () => {
            test('should return true when property does exist by passing the anything() asymmetric matcher', async () => {
                const result = await thisContext.toHaveElementProperty(el, 'myPropertyName', wdioExpect.anything(), { wait: 0 })

                expect(result.pass).toBe(true)
            })

            test('should return true when property does exist by passing the jasmine anything() asymmetric matcher', async () => {
                const result = await thisContext.toHaveElementProperty(el, 'myPropertyName', jasmine.anything(), { wait: 0 })

                expect(result.pass).toBe(true)
            })

            test('should return false when property does not exist by passing the jasmine anything() asymmetric matcher', async () => {
                vi.mocked(el.getProperty).mockResolvedValue(null)
                const result = await thisContext.toHaveElementProperty(el, 'myPropertyName', jasmine.anything(), { wait: 0 })

                expect(result.pass).toBe(false)
                expect(stripAnsi(result.message())).toEqual(`\
Expect $(\`sel\`) to have property myPropertyName

Expected: <jasmine.anything>
Received: no property`
                )
            })

            test.for([
                { actualValue: null },
                { actualValue: undefined }
            ]
            )('should return false when property does not exist by passing the anything() asymmetric matcher', async ({ actualValue }) => {
                vi.mocked(el.getProperty).mockResolvedValue(actualValue)

                const result = await thisContext.toHaveElementProperty(el, 'myPropertyName', wdioExpect.anything(), { wait: 0 })

                expect(result.pass).toBe(false)
                expect(stripAnsi(result.message())).toEqual(`\
Expect $(\`sel\`) to have property myPropertyName

Expected: Anything
Received: no property`
                )
            })

            test('should return true when property does exist by passing the any(String) asymmetric matcher', async () => {
                const result = await thisContext.toHaveElementProperty(el, 'myPropertyName', wdioExpect.any(String), { wait: 0 })

                expect(result.pass).toBe(true)
            })

            test('should return be false when property does exist but not a number and by passing the any(Number) asymmetric matcher', async () => {
                const result = await thisContext.toHaveElementProperty(el, 'myPropertyName', wdioExpect.any(Number), { wait: 0 })

                expect(result.pass).toBe(false)
                expect(stripAnsi(result.message())).toEqual(`\
Expect $(\`sel\`) to have property myPropertyName

Expected: Any<Number>
Received: "iphone"`)
            })

            test('should return be true when property does exist but not a number and by passing the any(Number) asymmetric matcher', async () => {
                vi.mocked(el.getProperty).mockResolvedValue(5)

                const result = await thisContext.toHaveElementProperty(el, 'myPropertyName', wdioExpect.any(Number), { wait: 0 })

                expect(result.pass).toBe(true)
            })

            test('not - should succeed (pass=false) when property does not exists and using .not', async () => {
                vi.mocked(el.getProperty).mockResolvedValue(null)

                const result = await thisIsNotContext.toHaveElementProperty(el, 'myPropertyName')

                expect(result.pass).toBe(false) // success, boolean is inverted later because of `.not`
            })
        })

        test('should return true when property does exist', async () => {
            const result = await thisContext.toHaveElementProperty(el, 'myPropertyName')

            expect(result.pass).toBe(true)
        })

        test.for([
            { propertyValue: null },
            { propertyValue: undefined }
        ]
        )('should return false when property does not exist', async ({ propertyValue }) => {
            vi.mocked(el.getProperty).mockResolvedValue(propertyValue)

            const result = await thisContext.toHaveElementProperty(el, 'myPropertyName')

            expect(result.pass).toBe(false)
            expect(stripAnsi(result.message())).toEqual(`\
Expect $(\`sel\`) to have property myPropertyName

Expected: Anything
Received: no property`
            )
        })

        test('not - should return failure (true) if property exists', async () => {
            const result = await thisIsNotContext.toHaveElementProperty(el, 'myPropertyName')

            expect(result.pass).toBe(true) // failure, boolean is inverted later because of `.not`
            expect(stripAnsi(result.message())).toEqual(`\
Expect $(\`sel\`) not to have property myPropertyName

Expected [not]: Anything
Received      : "iphone"`)
        })

        test.for([
            { propertyValue: null },
            { propertyValue: undefined }
        ]
        )('not - should return success (false) when property does not exist', async ({ propertyValue }) => {
            vi.mocked(el.getProperty).mockResolvedValue(propertyValue)

            const result = await thisIsNotContext.toHaveElementProperty(el, 'myPropertyName')

            expect(result.pass).toBe(false) // success, boolean is inverted later because of `.not`
        })

        test('should return false for undefined input', async () => {
            vi.mocked(el.getProperty).mockResolvedValue(undefined)

            const result = await thisContext.toHaveElementProperty(el, 'myPropertyName', 'iphone')

            expect(result.pass).toBe(false)
        })

        test('should return false for null input', async () => {
            vi.mocked(el.getProperty).mockResolvedValue(null)

            const result = await thisContext.toHaveElementProperty(el, 'myPropertyName', 'iphone')

            expect(result.pass).toBe(false)
        })

        test('should return false if value is non-string', async () => {
            vi.mocked(el.getProperty).mockResolvedValue(5)

            const result = await thisContext.toHaveElementProperty(el, 'myPropertyName', 'Test Value')

            expect(result.pass).toBe(false)
        })

        test('not - success - should return pass=false if value is non-string', async () => {
            vi.mocked(el.getProperty).mockResolvedValue(5)

            const result = await thisIsNotContext.toHaveElementProperty(el, 'myPropertyName', 'Test Value')

            expect(result.pass).toBe(false) // success, boolean is inverted later because of `.not`
        })

        describe('failure with RegExp when value does not match', () => {
            test('failure', async () => {
                const result = await thisContext.toHaveElementProperty(el, 'myPropertyName', /WDIO/)

                expect(result.pass).toBe(false)
                expect(stripAnsi(result.message())).toEqual(`\
Expect $(\`sel\`) to have property myPropertyName

Expected: /WDIO/
Received: "iphone"`)
            })
        })

        test('should return false if value is an array of strings - tsc failure, not supported', async () => {
            vi.mocked(el.getProperty).mockResolvedValue('Test Value')

            // An array on $() is rejected by the public types (test-types/)
            const result = await thisContext.toHaveElementProperty(el, 'myPropertyName', ['Test Value'] as never)
            expect(result.pass).toBe(false)
            expect(stripAnsi(result.message())).toEqual(`\
Expect $(\`sel\`) to have property myPropertyName

Expected: ["Test Value"]
Received: "Test Value"`)
        })

        test('not - should fails (pass=true) if value is an array of strings - tsc failure, not supported', async () => {
            vi.mocked(el.getProperty).mockResolvedValue('Test Value')

            // An array on $() is rejected by the public types (test-types/)
            const result = await thisIsNotContext.toHaveElementProperty(el, 'myPropertyName', ['Test Value'] as never)
            expect(result.pass).toBe(true) // failure, boolean is inverted later because of `.not`
            expect(stripAnsi(result.message())).toEqual(`\
Expect $(\`sel\`) not to have property myPropertyName

Expected [not]: ["Test Value"]
Received      : "Test Value"`)
        })

    })

    describe('given multiple elements', () => {
        let els: WebdriverIO.ElementArray

        beforeEach(async () => {
            els = await $$('sel')
            els.forEach(element =>
                vi.mocked(element.getProperty).mockResolvedValue('iphone')
            )
            expect(els).toHaveLength(2)
        })

        describe('given a single expected value', () => {
            test('ignore case of stringified value', async () => {
                const beforeAssertion = vi.fn()
                const afterAssertion = vi.fn()

                const result = await thisContext.toHaveElementProperty(els, 'property', 'iPhone', { wait: 0, ignoreCase: true, beforeAssertion, afterAssertion })

                expect(result.pass).toBe(true)
                els.forEach(el =>
                    expect(el.getProperty).toHaveBeenCalledTimes(1)
                )
                expect(beforeAssertion).toHaveBeenCalledWith({
                    matcherName: 'toHaveElementProperty',
                    expectedValue: ['property', 'iPhone'],
                    options: { ...DEFAULT_OPTIONS, wait: 0, ignoreCase: true, beforeAssertion, afterAssertion }
                })
                expect(afterAssertion).toHaveBeenCalledWith({
                    matcherName: 'toHaveElementProperty',
                    expectedValue: ['property', 'iPhone'],
                    options: { ...DEFAULT_OPTIONS, wait: 0, ignoreCase: true, beforeAssertion, afterAssertion },
                    result
                })
            })

            test('asymeric match', async () => {
                const result = await thisContext.toHaveElementProperty(els, 'property', expect.stringContaining('phone'))
                expect(result.pass).toBe(true)
            })

            test('not - success - should return pass=false if values dont match', async () => {
                const result = await thisIsNotContext.toHaveElementProperty(els, 'property', 'foobar')

                expect(result.pass).toBe(false) // success, boolean is inverted later because of `.not`
            })

            test('not - failure - should return pass=true if values match', async () => {
                const result = await thisIsNotContext.toHaveElementProperty(els, 'property', 'iphone')

                expect(result.pass).toBe(true) // failure, boolean is inverted later because of `.not`
                expect(stripAnsi(result.message())).toEqual(`\
Expect $$(\`sel\`) not to have property property

Expected [not]: ["iphone", "iphone"]
Received      : ["iphone", "iphone"]`
                )
            })

            test('with RegExp should return true if values match', async () => {
                const result = await thisContext.toHaveElementProperty(els, 'property', /iPhOnE/i)

                expect(result.pass).toBe(true)
            })

            test('should return false for null input', async () => {
                els.forEach(el =>
                    vi.mocked(el.getProperty).mockResolvedValue(undefined)
                )

                const result = await thisContext.toHaveElementProperty(els, 'property', 'iphone')

                expect(result.pass).toBe(false)
            })

            test('should return false if expected is string and actual is non-string', async () => {
                els.forEach(el =>
                    vi.mocked(el.getProperty).mockResolvedValue(5)
                )

                const result = await thisContext.toHaveElementProperty(els, 'property', 'Test Value')

                expect(result.pass).toBe(false)
            })

            test('should return true if equal values but with type number', async () => {
                els.forEach(el =>
                    vi.mocked(el.getProperty).mockResolvedValue(5)
                )

                const result = await thisContext.toHaveElementProperty(els, 'property', 5)

                expect(result.pass).toBe(true)
            })

            describe('failure with RegExp when value does not match', () => {
                test('failure', async () => {
                    const result = await thisContext.toHaveElementProperty(els, 'property', /WDIO/)

                    expect(result.pass).toBe(false)
                    expect(stripAnsi(result.message())).toEqual(`\
Expect $$(\`sel\`) to have property property

- Expected  - 2
+ Received  + 2

  Array [
-   /WDIO/,
-   /WDIO/,
+   "iphone",
+   "iphone",
  ]`)
                })
            })

            describe('when using any/anything asymmetric matchers', () => {
                test('should return true when property does exist by passing the anything() asymmetric matcher', async () => {
                    const result = await thisContext.toHaveElementProperty(els, 'myPropertyName', wdioExpect.anything(), { wait: 0 })

                    expect(result.pass).toBe(true)
                })

                test('should return false when property does not exist by passing the anything() asymmetric matcher', async () => {
                    vi.mocked(els[1].getProperty).mockResolvedValue(null)

                    const result = await thisContext.toHaveElementProperty(els, 'myPropertyName', wdioExpect.anything(), { wait: 0 })

                    expect(result.pass).toBe(false)
                    expect(stripAnsi(result.message())).toEqual(`\
Expect $$(\`sel\`) to have property myPropertyName

- Expected  - 1
+ Received  + 1

  Array [
    Anything,
-   Anything,
+   no property,
  ]`
                    )
                })

                test('should return true when property does exist by passing the any(String) asymmetric matcher', async () => {
                    const result = await thisContext.toHaveElementProperty(els, 'myPropertyName', wdioExpect.any(String), { wait: 0 })

                    expect(waitUntil).toHaveBeenCalledWith(expect.any(Function), undefined, { wait: 0, interval: DEFAULT_OPTIONS.interval })
                    expect(result.pass).toBe(true)
                })

                test('should return be false when property does exist but not a number and by passing the any(Number) asymmetric matcher', async () => {
                    const result = await thisContext.toHaveElementProperty(els, 'myPropertyName', wdioExpect.any(Number), { wait: 0 })

                    expect(waitUntil).toHaveBeenCalledWith(expect.any(Function), undefined, { wait: 0, interval: DEFAULT_OPTIONS.interval })
                    expect(result.pass).toBe(false)
                    expect(stripAnsi(result.message())).toEqual(`\
Expect $$(\`sel\`) to have property myPropertyName

- Expected  - 2
+ Received  + 2

  Array [
-   Any<Number>,
-   Any<Number>,
+   "iphone",
+   "iphone",
  ]`)
                })

                test('should return be true when property does exist but not a number and by passing the any(Number) asymmetric matcher', async () => {
                    els.forEach(el =>
                        vi.mocked(el.getProperty).mockResolvedValue(5)
                    )

                    const result = await thisContext.toHaveElementProperty(els, 'myPropertyName', wdioExpect.any(Number), { wait: 0 })

                    expect(waitUntil).toHaveBeenCalledWith(expect.any(Function), undefined, { wait: 0, interval: DEFAULT_OPTIONS.interval })
                    expect(result.pass).toBe(true)
                })
            })
        })

        describe('given a multiple expected values', () => {
            test('ignore case of stringified value', async () => {
                const beforeAssertion = vi.fn()
                const afterAssertion = vi.fn()

                const result = await thisContext.toHaveElementProperty(els, 'property', ['iPhone', 'iPhone'], { wait: 0, ignoreCase: true, beforeAssertion, afterAssertion })

                expect(result.pass).toBe(true)
                els.forEach(el =>
                    expect(el.getProperty).toHaveBeenCalledTimes(1)
                )
                expect(beforeAssertion).toHaveBeenCalledWith({
                    matcherName: 'toHaveElementProperty',
                    expectedValue: ['property', ['iPhone', 'iPhone']],
                    options: { ...DEFAULT_OPTIONS, wait: 0, ignoreCase: true, beforeAssertion, afterAssertion }
                })
                expect(afterAssertion).toHaveBeenCalledWith({
                    matcherName: 'toHaveElementProperty',
                    expectedValue: ['property', ['iPhone', 'iPhone']],
                    options: { ...DEFAULT_OPTIONS, wait: 0, ignoreCase: true, beforeAssertion, afterAssertion },
                    result
                })
            })

            test('assymeric match', async () => {
                const result = await thisContext.toHaveElementProperty(els, 'property', [expect.stringContaining('phone'), expect.stringContaining('phone')])
                expect(result.pass).toBe(true)
            })

            test('not - success - should return false if values dont match', async () => {
                const result = await thisIsNotContext.toHaveElementProperty(els, 'property', ['foobar', 'foobar'])

                expect(result.pass).toBe(false) // success, boolean is inverted later because of `.not`
            })

            test('not - failure - should return true if values match', async () => {
                const result = await thisIsNotContext.toHaveElementProperty(els, 'property', ['iphone', 'iphone'])

                expect(result.pass).toBe(true) // failure, boolean is inverted later because of `.not`
                expect(stripAnsi(result.message())).toEqual(`\
Expect $$(\`sel\`) not to have property property

Expected [not]: ["iphone", "iphone"]
Received      : ["iphone", "iphone"]`
                )
            })

            test('with RegExp should return true if values match', async () => {
                els.forEach(el =>
                    vi.mocked(el.getProperty).mockResolvedValue('iPhone')
                )
                const result = await thisContext.toHaveElementProperty(els, 'property', [/iPhOnE/i, /iPhOnE/i])

                expect(result.pass).toBe(true)
            })

            test('should return false for null input and expected value not null', async () => {
                els.forEach(el =>
                    vi.mocked(el.getProperty).mockResolvedValue(null)
                )

                const result = await thisContext.toHaveElementProperty(els, 'property', ['iphone', 'iphone'])

                expect(result.pass).toBe(false)
                expect(stripAnsi(result.message())).toContain(`\
Expect $$(\`sel\`) to have property property

- Expected  - 2
+ Received  + 2

  Array [
-   "iphone",
-   "iphone",
+   no property,
+   no property,
  ]`
                )
            })

            test('should return true if value is null and expected existance', async () => {
                els.forEach(el =>
                    vi.mocked(el.getProperty).mockResolvedValue(null)
                )

                const result = await thisContext.toHaveElementProperty(els, 'property')

                expect(result.pass).toBe(false)
                expect(stripAnsi(result.message())).toContain(`\
Expect $$(\`sel\`) to have property property

- Expected  - 2
+ Received  + 2

  Array [
-   Anything,
-   Anything,
+   no property,
+   no property,
  ]`
                )
            })

            test('not - should succeed (pass=false) if value is null and not expecting existance', async () => {
                els.forEach(el =>
                    vi.mocked(el.getProperty).mockResolvedValue(null)
                )

                const result = await thisIsNotContext.toHaveElementProperty(els, 'property')

                expect(result.pass).toBe(false) // success, boolean is inverted later because of `.not`
            })

            test('not - success - should return false if actual value is null and expected is not null', async () => {
                els.forEach(el =>
                    vi.mocked(el.getProperty).mockResolvedValue(null)
                )

                const result = await thisIsNotContext.toHaveElementProperty(els, 'property', ['yo', 'yo'])

                expect(result.pass).toBe(false) // success, boolean is inverted later because of `.not`
            })

            test('not - success - should return false if actual value are not expected', async () => {
                vi.mocked(els[0].getProperty).mockResolvedValue('no1')
                vi.mocked(els[1].getProperty).mockResolvedValue('no2')

                const result = await thisIsNotContext.toHaveElementProperty(els, 'property', ['yo1', 'yo2'])

                expect(result.pass).toBe(false) // success, boolean is inverted later because of `.not`
            })

            test('should return false if actual value is non-string and expected is string', async () => {
                els.forEach(el =>
                    vi.mocked(el.getProperty).mockResolvedValue(5)
                )

                const result = await thisContext.toHaveElementProperty(els, 'property', ['Test Value', 'Test Value'])

                expect(result.pass).toBe(false)
            })

            test('should return true if all are equal number types', async () => {
                els.forEach(el =>
                    vi.mocked(el.getProperty).mockResolvedValue(5)
                )

                const result = await thisContext.toHaveElementProperty(els, 'property', [5, 5])

                expect(result.pass).toBe(true)
            })

            describe('failure with RegExp when value does not match', () => {
                test('failure', async () => {
                    const result = await thisContext.toHaveElementProperty(els, 'property', /WDIO/)

                    expect(result.pass).toBe(false)
                    expect(stripAnsi(result.message())).toEqual(`\
Expect $$(\`sel\`) to have property property

- Expected  - 2
+ Received  + 2

  Array [
-   /WDIO/,
-   /WDIO/,
+   "iphone",
+   "iphone",
  ]`)
                })
            })

            describe('should fail if there is less expected values than elements', () => {
                test('failure', async () => {
                    const result = await thisContext.toHaveElementProperty(els, 'property', ['iphone'])

                    expect(result.pass).toBe(false)
                    expect(stripAnsi(result.message())).toEqual(`\
Expect $$(\`sel\`) to have property property

- Expected  - 0
+ Received  + 1

  Array [
    "iphone",
+   "iphone",
  ]`)
                })
            })

            describe('should fail if there is less expected values than elements and a property is missing', () => {
                test('shows the missing property of an element with no expected value as no property', async () => {
                    vi.mocked(els[1].getProperty).mockResolvedValue(undefined)

                    const result = await thisContext.toHaveElementProperty(els, 'property', ['iphone'])

                    expect(result.pass).toBe(false)
                    expect(stripAnsi(result.message())).toEqual(`\
Expect $$(\`sel\`) to have property property

- Expected  - 0
+ Received  + 1

  Array [
    "iphone",
+   no property,
  ]`)
                })
            })

            describe('should fail if there is more expected values than elements', () => {
                test('failure', async () => {
                    const result = await thisContext.toHaveElementProperty(els, 'property', ['iphone', 'iphone', 'iphone'])

                    expect(result.pass).toBe(false)
                    expect(stripAnsi(result.message())).toEqual(`\
Expect $$(\`sel\`) to have property property

- Expected  - 1
+ Received  + 1

  Array [
    "iphone",
    "iphone",
-   "iphone",
+   undefined,
  ]`)
                })
            })

            describe('when using any/anything asymmetric matchers', () => {
                test('should return true when property does exist by passing the anything() asymmetric matcher with options', async () => {
                    const result = await thisContext.toHaveElementProperty(els, 'myPropertyName', wdioExpect.anything(), { wait: 0 })

                    expect(result.pass).toBe(true)
                })

                test('should return true when property does exist by passing nothing', async () => {
                    const result = await thisContext.toHaveElementProperty(els, 'myPropertyName')

                    expect(result.pass).toBe(true)
                })

                test('should return true when property does exist by passing the anything() asymmetric matcher', async () => {
                    const result = await thisContext.toHaveElementProperty(els, 'myPropertyName', [wdioExpect.anything(), wdioExpect.any(String)], { wait: 0 })

                    expect(result.pass).toBe(true)
                })

                test('should return false when property does not exist by passing the anything() asymmetric matcher', async () => {
                    vi.mocked(els[0].getProperty).mockResolvedValue(undefined)
                    vi.mocked(els[1].getProperty).mockResolvedValue(null)

                    const result = await thisContext.toHaveElementProperty(els, 'myPropertyName', [wdioExpect.anything(), wdioExpect.any(String)], { wait: 0 })

                    expect(result.pass).toBe(false)
                    expect(stripAnsi(result.message())).toEqual(`\
Expect $$(\`sel\`) to have property myPropertyName

- Expected  - 2
+ Received  + 2

  Array [
-   Anything,
-   Any<String>,
+   no property,
+   no property,
  ]`
                    )
                })

                test('should return true when one property exists but not the other', async () => {
                    vi.mocked(els[0].getProperty).mockResolvedValue('iphone')
                    vi.mocked(els[1].getProperty).mockResolvedValue(null)

                    const result = await thisContext.toHaveElementProperty(els, 'myPropertyName', ['iphone', null], { wait: 0 })

                    expect(result.pass).toBe(true)
                })

                test('not - should succeed (pass=false) when property does not exist by using not', async () => {
                    vi.mocked(els[0].getProperty).mockResolvedValue(undefined)
                    vi.mocked(els[1].getProperty).mockResolvedValue(null)

                    const result = await thisIsNotContext.toHaveElementProperty(els, 'myPropertyName')

                    expect(result.pass).toBe(false) // success, boolean is inverted later because of `.not`
                })

                test('not - should succeed (pass=false) when property does not exist by using not but with options', async () => {
                    vi.mocked(els[0].getProperty).mockResolvedValue(undefined)
                    vi.mocked(els[1].getProperty).mockResolvedValue(null)

                    const result = await thisIsNotContext.toHaveElementProperty(els, 'myPropertyName', wdioExpect.anything(), { wait: 0 })

                    expect(result.pass).toBe(false) // success, boolean is inverted later because of `.not`
                })

                test('not - should fails (pass=true) when property does exist by using not but with options', async () => {
                    vi.mocked(els[1].getProperty).mockResolvedValue(null)

                    const result = await thisIsNotContext.toHaveElementProperty(els, 'myPropertyName', wdioExpect.anything(), { wait: 0 })

                    expect(result.pass).toBe(true) // failure, boolean is inverted later because of `.not`
                    expect(stripAnsi(result.message())).toEqual(`\
Expect $$(\`sel\`) not to have property myPropertyName

Expected [not]: [Anything, Anything]
Received      : ["iphone", no property]`)
                })

                test('not - should fails (pass=true) when property does exist by using not but with options and jasmine.anything()', async () => {
                    vi.mocked(els[1].getProperty).mockResolvedValue(null)

                    const result = await thisIsNotContext.toHaveElementProperty(els, 'myPropertyName', jasmine.anything(), { wait: 0 })

                    expect(result.pass).toBe(true) // failure, boolean is inverted later because of `.not`
                    expect(stripAnsi(result.message())).toEqual(`\
Expect $$(\`sel\`) not to have property myPropertyName

Expected [not]: [<jasmine.anything>, <jasmine.anything>]
Received      : ["iphone", no property]`)
                })
            })
        })
    })

    describe('given multi-remote elements', () => {
        const browsers = () => ({ chrome: browserFactory(), firefox: browserFactory() })

        test.each([
            { name: '$()', subject: () => createMultiRemoteElementMock(browsers(), 'sel'), message: `\
Expect multi-remote<chrome, firefox>.$(\`sel\`) to have property prop

- Expected  - 1
+ Received  + 1

  Multi-remote values {
    "chrome": "1",
-   "firefox": "1",
+   "firefox": "2",
  }` },
            { name: '$$()', subject: () => createMultiRemoteElementArrayMock(browsers(), 'sel', 2), message: `\
Expect multi-remote<chrome, firefox>.$$(\`sel\`) to have property prop

- Expected  - 2
+ Received  + 2

  Multi-remote values {
    "chrome": Array [
      "1",
      "1",
    ],
    "firefox": Array [
-     "1",
-     "1",
+     "2",
+     "2",
    ],
  }` },
        ])('checks the same property or one property per instance with expect.multiRemote() on $name', async ({ subject, message }) => {
            const element = subject()
            mockMultiRemoteInstanceCommand(element, 'firefox', 'getProperty', '2')

            const same = await thisContext.toHaveElementProperty(element, 'prop', '1', { wait: 0 })
            const perInstance = await thisContext.toHaveElementProperty(element, 'prop', multiRemote({ chrome: '1', firefox: '2' }), { wait: 0 })

            expect(same.pass).toBe(false)
            expect(stripAnsi(same.message())).toEqual(message)
            expect(perInstance.pass).toBe(true)
        })

        test('checks one array per instance, with expect.multiRemote(), element by element on $$()', async () => {
            const elements = createMultiRemoteElementArrayMock(browsers(), 'sel', 2)
            mockMultiRemoteElementsCommand(elements, 'getProperty', { chrome: ['1', '3'], firefox: ['2', '4'] })

            const result = await thisContext.toHaveElementProperty(elements, 'prop', multiRemote({ chrome: ['1', '3'], firefox: ['2', '4'] }), { wait: 0 })
            const swapped = await thisContext.toHaveElementProperty(elements, 'prop', multiRemote({ chrome: ['3', '1'], firefox: ['4', '2'] }), { wait: 0 })

            expect(result.pass).toBe(true)
            expect(swapped.pass).toBe(false)
        })
    })

    // A property that is not a string is compared with `equals()`, as the other matchers: an object, deeply
    describe('a property that is not a string', () => {
        let el: WebdriverIO.Element

        beforeEach(async () => {
            el = await $('sel')
        })

        // The copy of the expected value keeps each own key, also `__proto__`, and has no size limit
        test.each([
            { name: 'an own __proto__ key', value: () => JSON.parse('{"__proto__":{"id":1},"a":1}') },
            { name: 'a very large array', value: () => ({ rows: Array(500_000).fill(1) }) },
        ])('compares an object with $name as the property', async ({ value }) => {
            vi.mocked(el.getProperty).mockResolvedValue(value() as never)

            const result = await { toHaveElementProperty }.toHaveElementProperty(el, 'data', value() as never, { wait: 0 })

            expect(result.pass).toBe(true)
        })

        // `equals()` handles a value that refers back to itself: the options are applied to it without an endless walk
        test('compares an object that refers back to itself, on $() and on $$()', async () => {
            const circular: Record<string, unknown> = { id: '1' }
            circular.self = circular
            const elements = await $$('sel')
            for (const element of [el, ...elements]) {
                vi.mocked(element.getProperty).mockResolvedValue(circular as never)
            }

            const result = await { toHaveElementProperty }.toHaveElementProperty(el, 'data', circular as never, { wait: 0 })
            const listResult = await { toHaveElementProperty }.toHaveElementProperty(elements, 'data', elements.map(() => circular) as never, { wait: 0 })

            expect(result.pass).toBe(true)
            expect(listResult.pass).toBe(true)
        })

        test.each([
            { name: 'an equal object', property: { a: 1, b: [2] }, expected: { a: 1, b: [2] }, pass: true },
            { name: 'an object with an asymmetric matcher in it', property: { a: 1, b: 'x' }, expected: { a: wdioExpect.any(Number), b: 'x' }, pass: true },
            { name: 'another object', property: { a: 1 }, expected: { a: 2 }, pass: false },
            { name: 'an object with a property that is undefined, ignored as in toEqual', property: { a: 1, b: undefined }, expected: { a: 1 }, pass: true },
            { name: 'a class instance and a plain object with the same properties', property: new (class Dataset { id = '1' })(), expected: { id: '1' }, pass: true },
            { name: 'a boolean', property: true, expected: true, pass: true },
            { name: 'NaN, equal to NaN as in toEqual', property: NaN, expected: NaN, pass: true },
            { name: '0 and -0, not equal as in toEqual', property: -0, expected: 0, pass: false },
            { name: 'another boolean', property: false, expected: true, pass: false },
        ])('compares $name', async ({ property, expected, pass }) => {
            vi.mocked(el.getProperty).mockResolvedValue(property as never)

            const result = await { toHaveElementProperty }.toHaveElementProperty(el, 'p', expected as never, { wait: 0 })
            const negated = await { isNot: true, toHaveElementProperty }.toHaveElementProperty(el, 'p', expected as never, { wait: 0 })

            expect(result.pass).toBe(pass)
            expect(negated.pass).toBe(pass) // inverted later because of `.not`
        })
    })
})
